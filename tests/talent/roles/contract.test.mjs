import {isDefinitiveRoleFailure} from '../../../js/talent/roles/view.js';
import {roleStrings} from '../../../js/talent/roles/strings.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roleDefinitions,createRoleModule} from '../../../server/src/game/talent/roles/index.js';
import {createRolePractice} from '../../../js/talent/roles/practice.js';
const root=new URL('../../../',import.meta.url);
test('manifest v1 paths exist and never ship testOnly fixtures',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('phaseD/talent/impl/ROLES/manifest.json',root)));
 assert.equal(m.apiVersion,1);assert.equal(m.package,'ROLES');
 for(const key of ['imports','catalogFiles','i18nFiles','pagesFiles','dockerFiles']) for(const p of m[key]) {
  assert.ok(fs.existsSync(new URL(p,root)),p);assert.ok(!/fixture|tests|tools\/qa/.test(p),p);
 }
 assert.equal(roleDefinitions.length,8);
 for(const d of roleDefinitions) {assert.equal(d.nodeId,d.id+'.t5');assert.equal(d.effectKey,'role.'+d.id);assert.equal(d.catalogVersion,'talent-1');}
});
test('all frozen snapshot cases are explicit testOnly with point consistency',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('phaseD/talent/impl/ROLES/fixtures.json',root)));
 assert.equal(f.testOnly,true);assert.equal(f.cases.length,16);
 for(const c of f.cases) {assert.equal(c.testOnly,true);assert.equal(c.snapshot.earnedPoints,c.snapshot.level);assert.ok(c.snapshot.spentPoints<=c.snapshot.earnedPoints);assert.equal(c.snapshot.catalogVersion,'talent-1');}
});
for(const d of roleDefinitions) test(d.id+': free local practice never issues rank, merit, money or XP',()=>{
 const p=createRolePractice(d,{now:()=>1000});p.start();
 assert.equal(p.perform('wrong').ok,false);
 for(const step of d.steps) assert.equal(p.perform(step.id).ok,true);
 const s=p.state();assert.equal(s.ended,true);assert.equal(s.ranked,false);for(const k of ['merit','money','xp']) assert.equal(s[k],0);
 assert.equal(p.perform(d.steps[0].id).ok,false);
});
test('CORE positional dispatch retains validation',()=>{
 const m=createRoleModule();assert.throws(()=>m.validate({},'id',{actionId:'perform',payload:{completed:true}},{}),{code:'bad_payload'});
});

test('VI catalog remains UTF-8/NFC and matches all eight authoritative titles',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('content/talent/roles/strings.json',root)));
 assert.deepEqual(roleStrings,catalog);
 for(const d of roleDefinitions) assert.equal(catalog['talent.roles.'+d.id+'.title'].vi,d.title.vi);
 for(const [key,value] of Object.entries(catalog)) {
  assert.equal(value.vi,value.vi.normalize('NFC'),key);
  assert.ok(!/\p{L}\?\p{L}|(?:^|\s)\?+\p{L}|\uFFFD/u.test(value.vi),key);
 }
});

test('unknown server failures retain the same request identity just like a lost response',()=>{
 for(const code of ['service_unavailable','internal_error','unknown']) assert.equal(isDefinitiveRoleFailure({ok:false,code,retryable:false}),false);
 for(const code of ['bad_payload','revision_conflict','req_reused','not_eligible']) assert.equal(isDefinitiveRoleFailure({ok:false,code}),true);
});
