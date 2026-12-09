import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export const problemsDirectory = fileURLToPath(new URL('../judge/problems/', import.meta.url));
export async function latestMigration() {
  const directory=fileURLToPath(new URL('../db/migraciones/',import.meta.url));
  const names=(await readdir(directory)).filter(n=>/^\d{3}_baterias_.*\.sql$/.test(n)).sort();
  return resolve(directory,names.at(-1)||'011_baterias_catalogo.sql');
}
export async function loadBatteries() {
  const entries = await readdir(problemsDirectory, { withFileTypes: true });
  const batteries = [];
  for (const entry of entries.filter(e => e.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))) {
    if (!/^[1-9]\d*$/.test(entry.name)) throw new Error(`ID no válido: ${entry.name}`);
    const { default: generate } = await import(pathToFileURL(resolve(problemsDirectory, entry.name, 'generate.mjs')));
    const tests = generate();
    if (!tests.length) throw new Error(`Batería vacía: ${entry.name}`);
    for (const t of tests) {
      if (!t.name || typeof t.input !== 'string' || typeof t.expected !== 'string'
        || Buffer.byteLength(t.input)>1024*1024 || Buffer.byteLength(t.expected)>60*1024) throw new Error(`Caso no válido en ${entry.name}`);
    }
    if (new Set(tests.map(t=>t.name)).size!==tests.length) throw new Error(`Nombres repetidos: ${entry.name}`);
    const metadata = JSON.parse(await readFile(resolve(problemsDirectory,entry.name,'problem.json'),'utf8'));
    if (typeof metadata.source!=='string' || !metadata.source.trim() || typeof metadata.sourceId!=='string' || !metadata.sourceId.trim()) throw new Error(`Origen no válido: ${entry.name}`);
    if(batteries.some(b=>b.source===metadata.source&&b.sourceId===metadata.sourceId))throw new Error(`Origen repetido: ${entry.name}`);
    batteries.push({ id: entry.name, source:metadata.source, sourceId:metadata.sourceId, tests });
  }
  return batteries;
}
export function migrationSQL(batteries) {
  const payload = JSON.stringify(batteries);
  if (payload.includes('$bateria$')) throw new Error('Delimitador SQL reservado en la batería.');
  const hash = createHash('sha256').update(payload).digest('hex');
  return `-- Generado con scripts/generar-pruebas.mjs. No modificar tras aplicar.\n-- SHA-256: ${hash}\n` +
  `-- Conserva los ejemplos públicos y sustituye solo las baterías privadas indicadas.\n` +
  `CREATE TEMP TABLE nueva_bateria ON COMMIT DROP AS\nSELECT * FROM jsonb_to_recordset($bateria$${payload}$bateria$::jsonb) AS b(id text, source text, "sourceId" text, tests jsonb);\n` +
  `DO $$ BEGIN IF (SELECT count(*) FROM nueva_bateria) <> (SELECT count(*) FROM public.ejercicios e JOIN nueva_bateria b ON e.fuente=b.source AND e.id_en_fuente=b."sourceId") THEN RAISE EXCEPTION 'Faltan ejercicios de la batería'; END IF; END $$;\n` +
  `DELETE FROM public.casos_prueba c USING public.ejercicios e, nueva_bateria b WHERE c.ejercicio_id=e.id AND NOT c.es_ejemplo AND e.fuente=b.source AND e.id_en_fuente=b."sourceId";\n` +
  `INSERT INTO public.casos_prueba(ejercicio_id, entrada, salida_esperada, es_ejemplo)\nSELECT e.id, t->>'input', t->>'expected', false FROM nueva_bateria b JOIN public.ejercicios e ON e.fuente=b.source AND e.id_en_fuente=b."sourceId" CROSS JOIN LATERAL jsonb_array_elements(b.tests) AS t;\n` +
  `UPDATE public.ejercicios e SET evaluacion_habilitada=true FROM nueva_bateria b WHERE e.fuente=b.source AND e.id_en_fuente=b."sourceId";\nDROP TABLE pg_temp.nueva_bateria;\n`;
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const path = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : await latestMigration();
  const sql = migrationSQL(await loadBatteries());
  if (process.argv.includes('--check')) {
    if (await readFile(path,'utf8')!==sql) throw new Error('La migración no coincide con los generadores. Crea una nueva migración si la anterior ya se aplicó.');
    console.log('Baterías reproducibles: correctas.');
  } else {
    // Nunca sobrescribir una migración distinta, que podría estar aplicada.
    let previous;try { previous=await readFile(path,'utf8'); } catch(e) { if(e.code!=='ENOENT')throw e; }
    if(previous!==undefined && previous!==sql) throw new Error('Elige el nombre de una nueva migración.');
    await writeFile(path,sql);console.log(`Generada: ${path}`);
  }
}
