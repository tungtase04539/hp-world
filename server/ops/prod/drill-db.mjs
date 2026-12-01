// Local-only SQL adapter. The production URL file is never read by this module.
import crypto from 'node:crypto';
export function localConnection(port) {
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid local drill port');
 return {host:'127.0.0.1',port,user:'postgres',database:'postgres',connectionTimeoutMillis:5000,statement_timeout:120000};
}
export async function openLocal(port) {
 const {Client}=await import('pg');const c=new Client(localConnection(port));try{await c.connect();return c;}catch{await c.end().catch(()=>{});throw new Error('Local PostgreSQL not ready');}
}
export const INIT_SQL='CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; CREATE SCHEMA auth;';
export const QUERIES={
 migrations:'SELECT version, checksum FROM game.schema_migrations ORDER BY version',
 tables:"SELECT tablename FROM pg_tables WHERE schemaname='game' ORDER BY tablename",
 rls:"SELECT c.relname AS name, c.relrowsecurity AS enabled, c.relforcerowsecurity AS forced FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND c.relkind IN ('r','p') ORDER BY c.relname",
 accounts:'SELECT count(*)::int AS count FROM game.accounts',
};
export function validateMigrations(rows){
 if(!Array.isArray(rows)||rows.length===0||rows.some(r=>!Number.isInteger(Number(r.version))||Number(r.version)<1||!/^[a-f0-9]{64}$/.test(r.checksum))||new Set(rows.map(r=>Number(r.version))).size!==rows.length)throw new Error('Invalid restored migrations');
 return rows.map(r=>({version:Number(r.version),checksum:r.checksum})).sort((a,b)=>a.version-b.version);
}
export async function snapshot(db){
 const tables=(await db.query(QUERIES.tables)).rows,out={};
 for(const {tablename}of tables){
  const quoted='"'+tablename.replaceAll('"','""')+'"';
  const rows=(await db.query(`SELECT row_to_json(t)::text AS row FROM game.${quoted} t`)).rows.map(r=>r.row).sort();
  out[tablename]={count:rows.length,sha256:crypto.createHash('sha256').update(rows.join('\n')).digest('hex')};
 }return out;
}
export async function checkRestored(db){
 const migrations=validateMigrations((await db.query(QUERIES.migrations)).rows),tables=await snapshot(db),rls=(await db.query(QUERIES.rls)).rows;
 if(!rls.length||rls.some(r=>!r.enabled||!r.forced)||Object.keys(tables).some(name=>!rls.some(r=>r.name===name)))throw new Error('Every game table must FORCE RLS');
 if(Number((await db.query(QUERIES.accounts)).rows[0]?.count)<1)throw new Error('Restored game.accounts must be non-empty');
 return {migrations,tables,forceRls:true,accountsNonEmpty:true};
}
