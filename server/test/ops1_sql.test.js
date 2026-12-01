import test from 'node:test';import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { checkRestored } from '../ops/prod/drill-db.mjs';
import { compareArchiveTables, insertCopies } from '../ops/prod/restore-drill.mjs';
test('OPS1 real SQL validates RLS, migrations, COPY typing and generated columns entirely offline',async()=>{
 const db=new PGlite();try{
 await db.exec(`CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);CREATE SCHEMA game;CREATE TABLE game.accounts(id uuid PRIMARY KEY REFERENCES auth.users(id), balance numeric(20,2), flags jsonb, note text, normalized text GENERATED ALWAYS AS (lower(note)) STORED);CREATE TABLE game.schema_migrations(version integer PRIMARY KEY,checksum text NOT NULL);ALTER TABLE game.accounts ENABLE ROW LEVEL SECURITY;ALTER TABLE game.accounts FORCE ROW LEVEL SECURITY;ALTER TABLE game.schema_migrations ENABLE ROW LEVEL SECURITY;ALTER TABLE game.schema_migrations FORCE ROW LEVEL SECURITY;`);
 const uid='00000000-0000-4000-8000-000000000001';await insertCopies(db,`COPY auth.users (id, email) FROM stdin;\n${uid}\tlocal\\tprivate\n\\.\n`,'auth',new Set(['users']));
 await db.query('INSERT INTO game.accounts(id,balance,flags,note) VALUES ($1,$2,$3,$4)',[uid,'12.34','{"b":2,"a":1}','Test\nName']);await db.query('INSERT INTO game.schema_migrations VALUES ($1,$2)',[1,'a'.repeat(64)]);
 const checks=await checkRestored(db);const blocks=[{table:'accounts',columns:['id','balance','flags','note'],rows:[[uid,'12.34','{"a":1,"b":2}','Test\\nName']]},{table:'schema_migrations',columns:['version','checksum'],rows:[['1','a'.repeat(64)]]}];
 const result=await compareArchiveTables(db,blocks,checks.tables);assert.deepEqual(result,checks.tables);
 blocks[0].rows[0][1]='12.35';await assert.rejects(compareArchiveTables(db,blocks,checks.tables),/hash mismatch/);
 await db.exec('ALTER TABLE game.accounts NO FORCE ROW LEVEL SECURITY');await assert.rejects(checkRestored(db),/FORCE RLS/);
 }finally{await db.close();}
});
