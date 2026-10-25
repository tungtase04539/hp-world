import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groupStrings,missionDefinitions} from '../../../content/talent/group/catalog.js';
import {fixtureV1} from '../../../phaseD/talent/impl/GROUP/fixtures.mjs';
test('manifest v1 resolves every product import and excludes fixtures from runtime',()=>{
  const root=new URL('../../../',import.meta.url);
  const m=JSON.parse(fs.readFileSync(new URL('phaseD/talent/impl/GROUP/manifest.json',root),'utf8'));
  assert.equal(m.apiVersion,1);assert.equal(m.package,'GROUP');
  for(const key of ['imports','catalogFiles','i18nFiles','pagesFiles','dockerFiles'])for(const file of m[key]){
    assert.ok(fs.existsSync(new URL(file,root)),file);assert.ok(!/fixtures|tests|impl/.test(file),file);
  }
  assert.ok(m.dockerFiles.includes('server/src/game/talent/group/evidence.js'));
  for(const file of m.pagesFiles)assert.ok(!file.startsWith('server/'));
});
test('v1 account fixtures preserve XP/level/point constraints and frozen retry identity',()=>{
  for(const name of ['zero','trial','craft','dual','unspent','missingGate','xp719','pending','ready']){
    const s=fixtureV1[name];assert.equal(s.apiVersion,1);assert.equal(s.catalogVersion,'talent-1');
    assert.equal(s.earnedPoints,s.level);assert.equal(s.xp,100*s.level+10*s.level*(s.level-1));
    assert.ok(s.spentPoints<=s.earnedPoints);assert.equal(s.spentPoints,s.nodes.reduce((sum,id)=>sum+[1,2,2,2,3][Number(id.at(-1))-1],0));
  }
  assert.equal(fixtureV1.roster.members.length,4);
  assert.deepEqual(fixtureV1.retry.first,fixtureV1.retry.same);
  assert.equal(fixtureV1.retry.first.reqId,fixtureV1.retry.changed.reqId);
  assert.notDeepEqual(fixtureV1.retry.first,fixtureV1.retry.changed);
});
test('all original product copy has Vietnamese and English without broken Unicode',()=>{
  const translations=[...Object.values(groupStrings),...missionDefinitions.flatMap(m=>[m.name,...m.steps.map(s=>s.text)])];
  assert.ok(Object.keys(groupStrings).every(k=>k.startsWith('talent.group.')));
  for(const entry of translations)for(const lang of ['vi','en']){
    assert.equal(typeof entry[lang],'string');assert.ok(entry[lang].length>0);assert.ok(!/[\uFFFD]|Ã|Ä‘/.test(entry[lang]));
    assert.equal(entry[lang],entry[lang].normalize('NFC'));
  }
});
