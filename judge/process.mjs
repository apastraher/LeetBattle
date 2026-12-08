import { spawn } from 'node:child_process';

// No se usa shell. Matar el cliente Docker no mata el contenedor:
// el llamador debe eliminarlo en finally antes de liberar la cola.
export function docker(args, { input, timeoutMs = 15_000, maxBytes = 64 * 1024 } = {}) {
  return new Promise((resolve) => {
    const child = spawn('docker', args, {
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '',
      stderr = '',
      bytes = 0,
      failure;
    const stop = (reason) => {
      failure ??= reason;
      child.kill();
    };
    const timer = setTimeout(() => stop('timeout'), timeoutMs);
    for (const [stream, target] of [
      [child.stdout, 'out'],
      [child.stderr, 'err'],
    ]) {
      stream.on('data', (chunk) => {
        const captured = chunk.subarray(0, Math.max(0, maxBytes - bytes)).toString('utf8');
        bytes += chunk.length;
        if (target === 'out') stdout += captured;
        else stderr += captured;
        if (bytes > maxBytes) stop('output');
      });
    }
    child.on('error', () => {
      failure = 'unavailable';
    });
    child.stdin.on('error', () => {}); // EPIPE si el programa termina sin leer stdin.
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, failure });
    });
    child.stdin.end(input);
  });
}
