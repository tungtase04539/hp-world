import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateCatalog,eligibility,spent,commandBody,createSoloAdapter,SOLO_KEY,newSolo} from '../../../js/talent/ui/model.js';
import {i18n} from '../../../js/talent/ui/strings.js';
import {effectCopy} from '../../../js/talent/ui/effects.js';
import {fixture} from '../../../phaseD/talent/impl/UI/fixtures.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/UI/catalog.fixture.json',import.meta.url)));
test('frozen v1 fixture has forty unique nodes, fixed gates and effects',()=>{
 validateCatalog(catalog);assert.equal(new Set(catalog.nodes.map(n=>n.id)).size,40);
 for(const n of catalog.nodes){assert.equal(n.cost,[1,2,2,2,3][n.tier-1]);assert.equal(n.minLevel,[1,3,5,8,10][n.tier-1]);assert.ok(effectCopy[n.effects[0].key]);}
 const bad=structuredClone(catalog);bad.nodes[39]=bad.nodes[0];assert.throws(()=>validateCatalog(bad));
});
test('level zero, gate, one point and learned status; preview cannot mutate snapshot',()=>{
 const n=catalog.nodes[0];assert.equal(eligibility(n,fixture('level0'),catalog.nodes),'locked');
 const s=fixture();const before=JSON.stringify(s);assert.equal(eligibility(n,s,catalog.nodes),'available');
 assert.equal(eligibility(catalog.nodes[1],fixture('missingGate'),catalog.nodes,['trade.t1']),'gated');
 assert.equal(eligibility(catalog.nodes[1],fixture('onePoint'),catalog.nodes,['trade.t1']),'gated');
 assert.equal(eligibility(n,s,catalog.nodes,['trade.t1']),'learned');assert.equal(JSON.stringify(s),before);
 assert.equal(spent(catalog.nodes.filter(n=>['trade','drive'].includes(n.branchId)).map(n=>n.id),catalog.nodes),20);
});
test('intent contains only API v1 keys and UUID',()=>{
 const body=commandBody(fixture(),'learn',{nodeId:'craft.t1'});assert.match(body.reqId,/^[0-9a-f-]{36}$/);assert.deepEqual(Object.keys(body).sort(),['apiVersion','expectedRevision','kind','nodeId','reqId'].sort());
});
test('solo namespace, initial zero, explicit practice and no online transport',async()=>{
 const data=new Map([['online','DO NOT CHANGE']]);const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const a=createSoloAdapter(storage,catalog);assert.equal((await a.state()).level,0);await a.practice();
 const s=await a.state();const ack=await a.command(commandBody(s,'learn',{nodeId:'trade.t1'}));assert.equal(ack.ok,true);assert.deepEqual(ack.snapshot.nodes,['trade.t1']);
 assert.equal(data.get('online'),'DO NOT CHANGE');assert.equal(data.size,2);assert.equal(JSON.parse(data.get(SOLO_KEY)).spentPoints,1);
 const reload=createSoloAdapter(storage,catalog);assert.equal((await reload.state()).spentPoints,1);
 assert.equal((await a.command(commandBody(ack.snapshot,'respec_request'))).code,'service_unavailable');
});
test('storage failure never ACKs a local mutation',async()=>{
 const a=createSoloAdapter({getItem:()=>null,setItem:()=>{throw Error('quota');}},catalog,fixture());
 assert.equal((await a.command(commandBody(await a.state(),'learn',{nodeId:'trade.t1'}))).ok,false);
 assert.deepEqual((await a.state()).nodes,[]);
});
test('UI strings are bilingual, namespaced, Vietnamese intact',()=>{
 assert.deepEqual(Object.keys(i18n.vi).sort(),Object.keys(i18n.en).sort());assert.equal(i18n.vi['talent.ui.title'],'Thiên phú');
 for(const k of Object.keys(i18n.vi))assert.ok(k.startsWith('talent.ui.'));
 assert.equal(newSolo().earnedPoints,0);
});

test('story-unlocked tier one does not require the introductory choice fact',()=>{
 const s=fixture();s.milestones=['story.1.3.claimed'];assert.equal(eligibility(catalog.nodes[0],s,catalog.nodes),'available');
});
