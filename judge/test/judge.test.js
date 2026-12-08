import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge, normalizeOutput } from '../judge.mjs';
import { docker } from '../process.mjs';
import { isolationArgs, image } from '../config.mjs';
import { randomUUID } from 'node:crypto';

const problem = { tests: Array.from({ length: 6 }, (_, n) => ({ input: `${n}\n`, expected: 'Hola mundo.\n'.repeat(n) })) };
const correct = 'import java.util.Scanner; public class Main { public static void main(String[] args) { int n = new Scanner(System.in).nextInt(); for(int i=0;i<n;i++) System.out.println("Hola mundo."); } }';

test('comparación de salida: saltos Windows y espacios finales, sin ocultar diferencias', () => {
  assert.equal(normalizeOutput('Hola mundo.\r\n'), 'Hola mundo.');
  assert.equal(normalizeOutput(''), '');
  assert.notEqual(normalizeOutput(' Hola mundo.\n'), 'Hola mundo.');
  assert.notEqual(normalizeOutput('Hola mundo.\nextra'), 'Hola mundo.');
});

test('juez Docker real: veredictos, pruebas privadas, recuperación y limpieza', { timeout: 240_000 }, async (t) => {
  const cases = [
    ['correcta, incluidos cero saludos', correct, 'ACCEPTED'],
    ['solo supera el ejemplo', 'public class Main { public static void main(String[] a) { System.out.print("Hola mundo.\\n".repeat(3)); } }', 'WRONG_ANSWER'],
    ['error de compilación', 'public class Main { error }', 'COMPILATION_ERROR'],
    ['error de ejecución', 'public class Main { public static void main(String[] a) { throw new RuntimeException("privado"); } }', 'RUNTIME_ERROR'],
    ['bucle infinito', 'public class Main { public static void main(String[] a) { while(true) {} } }', 'TIME_LIMIT_EXCEEDED'],
    ['recuperación después del timeout', correct, 'ACCEPTED'],
  ];
  for (const [name, source, expected] of cases) await t.test(name, async () => {
    const result = await judge(source, problem);
    assert.equal(result.verdict, expected, JSON.stringify(result));
    if (expected === 'COMPILATION_ERROR') assert.match(result.diagnostics, /Main.java/);
    else { assert.equal(result.diagnostics, undefined); assert.equal(result.stdout, undefined); assert.equal(result.stderr, undefined); }
  });
  const remaining = await docker(['ps', '-a', '--filter', 'name=leetbattle-practice-', '--format', '{{.Names}}']);
  assert.equal(remaining.code, 0);
  assert.equal(remaining.stdout.trim(), '');
});

test('aislamiento Docker: sin red, sin root, recursos limitados y sin secretos montados', { timeout: 30_000 }, async () => {
  const name = `leetbattle-practice-${randomUUID()}`;
  try {
    const created = await docker(['create', ...isolationArgs(name), image, 'sleep', '20']);
    assert.equal(created.code, 0, created.stderr);
    const result = await docker(['inspect', name], { maxBytes: 256 * 1024 });
    const [container] = JSON.parse(result.stdout);
    assert.equal(container.Config.User, '10001:10001');
    assert.equal(container.HostConfig.NetworkMode, 'none');
    assert.equal(container.HostConfig.ReadonlyRootfs, true);
    assert.equal(container.HostConfig.Memory, 256 * 1024 * 1024);
    assert.equal(container.HostConfig.PidsLimit, 64);
    assert.deepEqual(container.HostConfig.CapDrop, ['ALL']);
    assert.ok(container.HostConfig.SecurityOpt.includes('no-new-privileges=true'));
    assert.ok(container.Mounts.every((mount) => mount.Type === 'tmpfs'));
    assert.ok(!container.Config.Env.some((value) => /DB_PASSWORD|DATABASE_URL|SESSION_SECRET/.test(value)));
  } finally { await docker(['rm', '--force', name]); }
});
