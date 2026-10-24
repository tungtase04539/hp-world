import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate,listMigrations,MIGRATIONS_DIR} from '../src/db/migrate.js';
test('D10 migration range merges with original platform range and relocates applied receipts safely',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'club-migrations-'));
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});
 try{
  for(const m of listMigrations())fs.copyFileSync(path.join(MIGRATIONS_DIR,m.name),path.join(dir,m.name));
  for(const v of [90,91,92])fs.writeFileSync(path.join(dir,`${String(v).padStart(3,'0')}_platform_probe.sql`),`CREATE TABLE platform_probe_${v}(id int);`);
  assert.equal(new Set(listMigrations(dir).map(m=>m.version)).size,listMigrations(dir).length);
  await migrate(db);await db.query("INSERT INTO game.clubs(id,name,badge,fund) VALUES('00000000-0000-0000-0000-000000000001','Preserved','{}',1234)");
  for(const m of listMigrations().filter(m=>m.version>=120&&m.version<=123))await db.query('UPDATE schema_migrations SET version=$1,name=$2 WHERE version=$3',[m.version-30,String(m.version-30).padStart(3,'0')+m.name.slice(3),m.version]);
  const stamp=await db.one('SELECT applied_at FROM schema_migrations WHERE version=90');
  await migrate(db,{dir});assert.equal((await db.one('SELECT fund FROM game.clubs')).fund,1234);
  assert.equal(+new Date((await db.one('SELECT applied_at FROM schema_migrations WHERE version=120')).applied_at),+new Date(stamp.applied_at));
  assert.deepEqual((await migrate(db,{dir})).applied,[]);
  await db.query("UPDATE schema_migrations SET version=93,name='093_club_private.sql',checksum='changed' WHERE version=123");
  await assert.rejects(migrate(db,{dir}),/legacy checksum mismatch/);
 }finally{await db.close();fs.rmSync(dir,{recursive:true,force:true});}
});
