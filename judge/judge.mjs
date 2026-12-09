import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { docker } from './process.mjs';
import { image, limits, isolationArgs } from './config.mjs';

export const SYSTEM_ERROR = Object.freeze({
  verdict: 'SYSTEM_ERROR',
  message:
    'No se ha podido evaluar la solución. Tu código se conserva; vuelve a enviarlo en unos instantes.',
});

export function normalizeOutput(output) {
  // Se toleran CRLF y espacios/saltos al final, pero no texto adicional.
  return output.replace(/\r\n/g, '\n').trimEnd();
}

export function inputFor(test) {
  return test.repeat ? Array(test.count).fill(test.repeat).join(' ') + '\n' : test.input;
}

let cleanupFailed = false;

function mustSucceed(result) {
  if (result.failure || result.code !== 0) throw new Error('Fallo al controlar Docker.');
  return result;
}

function diagnostics(output) {
  return output
    .replace(/\x1b\[[0-9;]*m/g, '')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
    .slice(0, limits.diagnosticsBytes);
}

// Contrato compartible por Práctica y el futuro servicio de duelos.
// Solo recibe código y un problema; no conoce HTTP, usuarios ni puntuaciones.
export async function judge(source, problem, { runDocker = docker } = {}) {
  if (cleanupFailed) throw new Error('El juez necesita reiniciarse tras un fallo de limpieza.');
  const containers = new Set();
  let directory;
  async function create(args, command) {
    const name = `leetbattle-practice-${randomUUID()}`;
    containers.add(name); // Incluso un create interrumpido necesita limpieza.
    mustSucceed(await runDocker(['create', '-i', ...isolationArgs(name), ...args, image, ...command]));
    return name;
  }
  async function remove(name) {
    const result = await runDocker(['rm', '--force', name]);
    // No liberar recursos ni aceptar otro trabajo si no pudimos confirmar limpieza.
    if (result.failure || (result.code !== 0 && !result.stderr.includes('No such container'))) {
      throw new Error(`No se pudo limpiar ${name}. Revisa docker ps -a.`);
    }
    containers.delete(name);
  }

  let result = SYSTEM_ERROR;
  try {
    mustSucceed(await runDocker(['image', 'inspect', image], { maxBytes: 256 * 1024 }));
    directory = await mkdtemp(join(tmpdir(), 'leetbattle-'));
    // El compilador permanece activo mientras copiamos sus clases desde tmpfs.
    // La vida máxima de este contenedor es 60 s aunque el backend se cierre.
    const compiler = await create([], ['sleep', '60']);
    mustSucceed(await runDocker(['start', compiler]));
    mustSucceed(
      await runDocker(
        ['exec', '-i', compiler, 'sh', '-c', 'mkdir -p /work/classes && cat > /work/Main.java'],
        {
          input: source,
        },
      ),
    );
    const compiled = await runDocker(
      [
        'exec',
        compiler,
        'timeout',
        '--kill-after=1s',
        `${limits.compileMs / 1000}s`,
        'javac',
        '-J-Xmx128m',
        '-J-XX:ActiveProcessorCount=1',
        '-encoding',
        'UTF-8',
        '-proc:none',
        '-d',
        '/work/classes',
        '/work/Main.java',
      ],
      { timeoutMs: limits.compileMs + 5_000, maxBytes: limits.diagnosticsBytes },
    );
    if (compiled.failure === 'output') {
      result = {
        verdict: 'COMPILATION_ERROR',
        message:
          'La compilación ha generado demasiados mensajes. Revisa los primeros errores de tu código.',
        diagnostics: diagnostics(compiled.stderr + compiled.stdout),
      };
    } else if (compiled.failure) {
      throw new Error('Fallo del proceso de compilación.');
    } else if ([124, 137].includes(compiled.code)) {
      result = {
        verdict: 'TIME_LIMIT_EXCEEDED',
        message: 'La compilación ha superado su límite de tiempo o recursos.',
      };
    } else if (compiled.code !== 0) {
      if ([125, 126, 127].includes(compiled.code)) throw new Error('No se pudo iniciar javac.');
      result = {
        verdict: 'COMPILATION_ERROR',
        message: 'Java no ha podido compilar tu solución. Revisa los mensajes del compilador.',
        diagnostics: diagnostics(compiled.stderr + compiled.stdout),
      };
    } else {
      // Docker cp no garantiza copiar desde tmpfs. Exportamos un JAR como
      // base64 por stdout, con tamaño acotado y sin ejecutar ninguna clase.
      mustSucceed(
        await runDocker([
          'exec',
          compiler,
          'jar',
          '-J-Xmx64m',
          '-J-XX:ActiveProcessorCount=1',
          '--create',
          '--file',
          '/work/solution.jar',
          '-C',
          '/work/classes',
          '.',
        ]),
      );
      const archive = mustSucceed(
        await runDocker(['exec', compiler, 'base64', '/work/solution.jar'], {
          maxBytes: 4 * 1024 * 1024,
        }),
      );
      await writeFile(join(directory, 'solution.jar'), Buffer.from(archive.stdout, 'base64'));
      await remove(compiler);
      result = {
        verdict: 'ACCEPTED',
        message: '¡Correcto! Tu solución supera todas las pruebas. Buen trabajo.',
      };
      if (!problem.tests?.length) throw new Error('El ejercicio no tiene pruebas.');
      for (const test of problem.tests) {
        // Un contenedor nuevo por caso impide conservar estado o modificar clases.
        const runner = await create(
          [
            '--mount',
            `type=bind,source=${join(directory, 'solution.jar')},target=/solution.jar,readonly`,
          ],
          [
            'timeout',
            '--kill-after=1s',
            `${limits.executionMs / 1000}s`,
            '/usr/local/bin/leetbattle-run',
          ],
        );
        const run = await runDocker(['start', '--attach', '--interactive', runner], {
          input: inputFor(test),
          timeoutMs: limits.executionMs + 15_000,
          maxBytes: limits.outputBytes,
        });
        if (run.failure === 'output') {
          result = {
            verdict: 'RUNTIME_ERROR',
            message:
              'Tu programa ha superado el límite de salida. Comprueba si imprime dentro de un bucle.',
          };
        } else if (run.failure) {
          throw new Error('Fallo al ejecutar el contenedor.');
        } else {
          const state = JSON.parse(
            mustSucceed(await runDocker(['inspect', '--format', '{{json .State}}', runner])).stdout,
          );
          if (state.Error || [125, 126, 127].includes(state.ExitCode)) {
            throw new Error('El contenedor no pudo ejecutar Java.');
          }
          if (state.OOMKilled) {
            result = {
              verdict: 'MEMORY_LIMIT_EXCEEDED',
              message: 'Tu programa ha superado el límite de memoria.',
            };
          } else if ([124, 137].includes(state.ExitCode)) {
            result = {
              verdict: 'TIME_LIMIT_EXCEEDED',
              message:
                'Tu programa ha superado los 2 segundos permitidos para una prueba. Revisa sus bucles.',
            };
          } else if (state.ExitCode !== 0) {
            result = {
              verdict: 'RUNTIME_ERROR',
              message:
                'Tu programa ha terminado con un error. Revisa la lectura de datos, los índices y las operaciones.',
            };
          } else if (normalizeOutput(run.stdout) !== normalizeOutput(test.expected)) {
            result = {
              verdict: 'WRONG_ANSWER',
              message:
                'Tu programa compila, pero su respuesta no es correcta en todas las pruebas. Revisa también los casos extremos.',
            };
          }
        }
        // Ni stdout ni stderr de las pruebas se devuelven: pueden revelar entradas.
        await remove(runner);
        if (result.verdict !== 'ACCEPTED') break;
      }
    }
  } catch (error) {
    console.error('[juez]', error.message);
    result = SYSTEM_ERROR;
  } finally {
    for (const name of containers) {
      try {
        await remove(name);
      } catch (error) {
        console.error('[limpieza]', error.message);
        cleanupFailed = true;
        result = SYSTEM_ERROR;
      }
    }
    if (directory) {
      try {
        await rm(directory, { recursive: true, force: true });
      } catch {
        console.error('[limpieza] No se pudo borrar el directorio temporal del juez.');
        result = SYSTEM_ERROR;
      }
    }
  }
  if (cleanupFailed) throw new Error('No se pudo confirmar la limpieza de Docker. Revisa los contenedores y reinicia el juez.');
  return result;
}
