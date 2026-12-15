import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { config } from '../../backend/src/config.js';

// El matchmaking debe probarse sin poder emparejar cuentas de desarrollo.
export function temporaryDatabase() {
  if(config.production)throw new Error('No ejecutar en producción.');
  const name='leetbattle_test_'+randomUUID().replaceAll('-','');
  const base=process.env.TEST_DATABASE_URL?{connectionString:process.env.TEST_DATABASE_URL}:config.database;
  const database={...base};
  if(database.connectionString){const url=new URL(database.connectionString);url.pathname='/'+name;database.connectionString=url.href;}
  else database.database=name;
  const pool=new pg.Pool(database);
  let created=false;
  async function admin(sql){const client=new pg.Client(base);try{await client.connect();await client.query(sql);}finally{await client.end();}}
  return {pool,async prepare(){
    await admin(`CREATE DATABASE "${name}"`);created=true;
    const directory=new URL('../../db/migraciones/',import.meta.url);
    const files=(await readdir(directory)).filter(file=>/^\d{3}_.*\.sql$/.test(file)).sort();
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      for(const file of files)await client.query(await readFile(new URL(file,directory),'utf8'));
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  },async close(){
    await pool.end();
    if(created)await admin(`DROP DATABASE "${name}" WITH (FORCE)`);
  }};
}
