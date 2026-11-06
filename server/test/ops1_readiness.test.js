import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loadConfig } from '../ops/prod/lib.mjs';
import { audit } from '../ops/prod/readiness.mjs';
import { verifySet } from '../ops/prod/archive.mjs';
import { copyTextFixtures } from './fixtures/ops1/helpers.mjs';
const fixture = (t,name) => path.join(copyTextFixtures(t,new URL(`./fixtures/ops1/${name}/`,import.meta.url)),'config.json');
test('OPS1 readiness reproduces all six host gaps with exact reasons', async t => {
 const report = await audit(loadConfig(fixture(t,'host-2026-11-04'), { fixture: true }), { now: Date.parse('2026-11-04T12:00:00Z') });
 assert.deepEqual(Object.keys(report), ['offsiteBackup','schedule','restoreDrill','watchdog','rollbackImage','authSnapshot']);
 assert.deepEqual(report,JSON.parse(fs.readFileSync(new URL('./fixtures/ops1/host-2026-11-04/expected.json',import.meta.url))));
});
test('OPS1 readiness after host checklist has six ready areas', async t => {
 const report = await audit(loadConfig(fixture(t,'after-host-checklist'), { fixture: true }), { now: Date.parse('2026-11-04T12:00:00Z') });
 for (const [area, row] of Object.entries(report)) assert.equal(row.status, 'ready', area + ': ' + row.reasons.join('; '));
});
test('OPS1 readiness marks stale after thresholds and when ciphertext goes missing',async t=>{
 const c=loadConfig(fixture(t,'after-host-checklist'),{fixture:true});const r=await audit(c,{now:Date.parse('2026-11-14T12:00:00Z')});for(const name of ['offsiteBackup','restoreDrill','watchdog','rollbackImage','authSnapshot'])assert.equal(r[name].status,'stale',name);assert.equal(r.schedule.status,'ready');
 const changed={...c,targets:c.targets.map(t=>({...t,path:t.path+'/missing'}))};const missing=await audit(changed,{now:Date.parse('2026-11-04T12:00:00Z')});assert.equal(missing.offsiteBackup.status,'stale');assert.equal(missing.rollbackImage.status,'stale');
});
test('OPS1 readiness accepts CRLF text fixtures, preserves BOM and still rejects changed archives',async t=>{
 const source=fs.mkdtempSync(path.join(os.tmpdir(),'hp-ops1-crlf-'));t.after(()=>fs.rmSync(source,{recursive:true,force:true}));
 fs.cpSync(new URL('./fixtures/ops1/after-host-checklist/',import.meta.url),source,{recursive:true});
 for(const name of fs.readdirSync(source,{recursive:true})){
  const file=path.join(source,name);if(!fs.statSync(file).isFile())continue;
  const bytes=fs.readFileSync(file),text=bytes.toString('utf8');assert.deepEqual(Buffer.from(text),bytes,'snapshot contains text placeholders only');
  fs.writeFileSync(file,text.replace(/\r?\n/g,'\r\n'));
 }
 const rawConfig=loadConfig(path.join(source,'config.json'),{fixture:true});
 const receipt=JSON.parse(fs.readFileSync(path.join(source,'state/backup-status.json')));
 const rawSet=path.join(rawConfig.targets[0].path,'set-'+receipt.set);
 await assert.rejects(verifySet(rawSet,receipt.manifestSha256),/Manifest hash mismatch/,'production hashes stay byte-exact');
 // A binary sentinel must survive the test-only text normalization unchanged.
 const binary=Buffer.from([0,13,10,255,13,10]);fs.writeFileSync(path.join(source,'binary.bin'),binary);
 const dir=copyTextFixtures(t,source),c=loadConfig(path.join(dir,'config.json'),{fixture:true});
 assert.deepEqual(fs.readFileSync(path.join(dir,'binary.bin')),binary);
 for(const folder of [source,dir])assert.deepEqual(fs.readFileSync(path.join(folder,'release-state.json')).subarray(0,3),Buffer.from([0xef,0xbb,0xbf]));
 const now=Date.parse('2026-11-04T12:00:00Z'),report=await audit(c,{now});
 assert.equal(Object.keys(report).length,6);for(const [area,row]of Object.entries(report))assert.equal(row.status,'ready',area);
 const set=path.join(c.targets[0].path,'set-'+receipt.set);
 fs.appendFileSync(path.join(set,`manifest-${receipt.set}.json`),' ');
 const changedManifest=await audit(c,{now});assert.equal(changedManifest.offsiteBackup.status,'stale');assert.equal(changedManifest.authSnapshot.status,'stale');
 const artifact=fs.readdirSync(c.targets[0].path).find(name=>name.endsWith('.tar.gz'));
 fs.appendFileSync(path.join(c.targets[0].path,artifact),'changed');assert.equal((await audit(c,{now})).rollbackImage.status,'stale');
});
