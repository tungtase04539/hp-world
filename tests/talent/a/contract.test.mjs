import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {nodesA,stringsA,applyA,baselineA,valuesA} from '../../../js/shared/talent/branches-a.js';
const all=nodesA.map(n=>n.id);
const run=(activity,nodes=all,base=baselineA)=>{const effects=applyA({nodes,context:{catalogVersion:'talent-1',activity},base});return {...effects,modifiers:valuesA(effects,base)};};
test('20 canonical definitions, gates, bilingual namespace and ten points per branch',()=>{
 assert.equal(new Set(all).size,20);
 for(const b of ['trade','drive','craft','social']) {
  const ns=nodesA.filter(n=>n.branchId===b); assert.equal(ns.reduce((s,n)=>s+n.cost,0),10);
  ns.forEach((n,i)=>{assert.equal(n.id,`${b}.t${i+1}`);assert.equal(n.minLevel,[1,3,5,8,10][i]);assert.deepEqual(n.requires,i?[`${b}.t${i}`]:[]);assert.equal(n.milestone,['talent.trial.chosen','story.2.3.claimed','story.3.3.claimed','story.4.3.claimed','story.6.3.claimed'][i]);for(const lang of ['vi','en']) {assert.ok(n.name[lang]);assert.ok(n.description[lang]);assert.equal(stringsA[lang][`talent.node.${n.id}.name`],n.name[lang]);}});
 }
 assert.ok(Object.isFrozen(nodesA[0].effects[0]));
});
test('specified values and baseline scaling, without percentage composition',()=>{
 assert.equal(run('trade').modifiers['trade.pack_seconds'],3.2);
 assert.equal(run('npc_order').modifiers['trade.order_hold_seconds'],50);
 assert.equal(run('pickup').modifiers['drive.pickup_radius_m'],2.5);
 assert.equal(run('cooking').modifiers['craft.cook_window_pct'],240);
 assert.equal(run('cooking').modifiers['craft.batch_size'],5);
 const base={...baselineA,version:'trusted-recipe-2',values:{...baselineA.values,'craft.cook_window_pct':350}};
 assert.equal(run('cooking',all,base).modifiers['craft.cook_window_pct'],420);
 assert.deepEqual(run('cooking',[...all,...all],base),run('cooking',all,base));
 assert.equal(run('cooking').modifiers['craft.tolerance_pct'],undefined);
 assert.equal(run('street').modifiers['drive.closed_course_stability_pct'],undefined);
 assert.equal(run('closed_course').modifiers['drive.closed_course_stability_pct'],1.2);
 assert.deepEqual(run('street',[]),{modifiers:{},capabilities:{}});
 assert.equal(run('street').capabilities['role.trade'],'trade');
 assert.throws(()=>applyA({nodes:all,context:{catalogVersion:'wrong'}}),/catalog_version/);
 assert.throws(()=>run('cooking',all,{catalogVersion:'talent-1',version:'bad',values:{}}),/baseline_missing/);
});
test('all modifiers preserve monetary and physical baseline boundaries',()=>{
 for(const n of nodesA) {
  const e=n.effects[0];assert.ok(!/wage|price|cap$|collision|speed|traffic/.test(e.key));
  if(e.op==='add_pct')assert.ok(Math.abs(e.value)<=30);
 }
 for(const activity of ['trade','npc_order','pickup','closed_course','cargo','recipe','cooking','handcraft','appointment','timed_dialogue','invitation']) {
  const input={nodes:all,context:{catalogVersion:'talent-1',activity},base:baselineA};
  const before=JSON.stringify(input);assert.deepEqual(applyA(input),applyA(JSON.parse(before)));assert.equal(JSON.stringify(input),before);
 }
});

test('all twenty frozen effect keys and outcomes',()=>{
 const expected={trade:[['cost_preview_count',8],['pack_seconds',3.2],['plan_portions',10],['order_hold_seconds',50]],drive:[['preview_stops',3],['pickup_radius_m',2.5],['closed_course_stability_pct',1.2],['cargo_threshold_pct',1.25]],craft:[['preview_steps',3],['cook_window_pct',240],['tolerance_pct',10],['batch_size',5]],social:[['appointment_count',4],['choice_window_pct',25],['invitation_count',5],['retry_per_task',1]]};
 for(const [branch,entries] of Object.entries(expected)) {
  for(const [i,[suffix,value]] of entries.entries()) {
   const node=nodesA.find(n=>n.id===`${branch}.t${i+1}`);
   assert.equal(node.effects[0].key,`${branch}.${suffix}`);
   assert.equal(run(node.effects[0].scope,[node.id]).modifiers[`${branch}.${suffix}`],value);
  }
  const node=nodesA.find(n=>n.id===`${branch}.t5`);assert.equal(node.effects[0].key,`role.${branch}`);assert.equal(node.roleId,branch);
 }
});

test('fixture snapshots remain legal and static manifest includes every shipped export',()=>{
 const fixture=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/A/fixture-v1.json',import.meta.url)));
 assert.equal(fixture.fixtureOnly,true);assert.equal(fixture.catalogVersion,'talent-1');
 for(const field of ['accountId','reqId','instanceId'])assert.match(fixture[field],/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
 for(const s of fixture.snapshots)assert.equal(s.nodes.reduce((sum,id)=>sum+nodesA.find(n=>n.id===id).cost,0),s.spentPoints);
 const manifest=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/A/manifest.json',import.meta.url)));
 assert.equal(manifest.apiVersion,1);assert.equal(manifest.package,'A');assert.ok(manifest.hooks.every(h=>h.transactional));
 for(const field of ['imports','catalogFiles','i18nFiles','pagesFiles','dockerFiles'])for(const file of manifest[field])assert.ok(fs.existsSync(new URL('../../../'+file,import.meta.url)));
});

test('API modifiers keep percent deltas for CORE ranking; resolution uses max advantage once',()=>{
 const effects=applyA({nodes:all,context:{catalogVersion:'talent-1',activity:'cooking'}});
 assert.equal(effects.modifiers['craft.cook_window_pct'],20);
 assert.equal(effects.modifiers['craft.batch_size'],5);
 assert.equal(valuesA({modifiers:{'craft.cook_window_pct':45}})['craft.cook_window_pct'],260);
 assert.equal(valuesA({modifiers:{'trade.pack_seconds':-45}})['trade.pack_seconds'],2.8);
});

test('ranked disciplines apply full relevant effects while street retains physical baseline',()=>{
 const rank=discipline=>applyA({nodes:all,context:{catalogVersion:'talent-1',discipline,ranked:true}}).modifiers;
 assert.equal(rank('closed_race')['drive.closed_course_stability_pct'],20);
 assert.equal(rank('closed_race')['drive.cargo_threshold_pct'],25);
 assert.equal(rank('cooking')['craft.cook_window_pct'],20);
 assert.equal(rank('crafting')['craft.tolerance_pct'],25);
 assert.equal(rank('quiz')['social.choice_window_pct'],25);
 assert.equal(rank('tour')['social.choice_window_pct'],25);
 assert.equal(rank('relay')['drive.cargo_threshold_pct'],25);
 assert.equal(applyA({nodes:all,context:{catalogVersion:'talent-1',activity:'street',discipline:'closed_race'}}).modifiers['drive.closed_course_stability_pct'],undefined);
});
