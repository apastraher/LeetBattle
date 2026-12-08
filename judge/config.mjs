export const limits = Object.freeze({
  sourceBytes: 32 * 1024,
  compileMs: 12_000,
  executionMs: 2_000,
  memoryMb: 256,
  processes: 64,
  outputBytes: 64 * 1024,
  diagnosticsBytes: 16 * 1024,
});

export const image = 'leetbattle-java:21';

// No hay montajes por defecto. Solo la ejecución recibe las clases compiladas.
export function isolationArgs(name) {
  return [
    '--name',
    name,
    '--network',
    'none',
    '--user',
    '10001:10001',
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges=true',
    '--memory',
    `${limits.memoryMb}m`,
    '--memory-swap',
    `${limits.memoryMb}m`,
    '--cpus',
    '1',
    '--pids-limit',
    String(limits.processes),
    '--ulimit',
    'nofile=128:128',
    '--ulimit',
    'fsize=16777216:16777216',
    '--log-driver',
    'none',
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777',
    '--tmpfs',
    '/work:rw,noexec,nosuid,nodev,size=32m,uid=10001,gid=10001,mode=700',
    '--workdir',
    '/work',
  ];
}
