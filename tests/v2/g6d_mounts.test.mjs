import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountMechanic, mount as mechanicMount } from '../../js/jobs4/service/mechanic.js';
import { mountMarket, mount as marketMount } from '../../js/jobs4/service/market.js';
import { mechanicPlugin } from '../../js/shared/v2/jobs/service/mechanic.js';
import { marketPlugin } from '../../js/shared/v2/jobs/service/market.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { structuralDoc, publishedKitDouble } from './g6a_client.test.mjs';
import { loadTables, replayLog } from './harness.mjs';

function host(plugin,mount,rank='tho',ctx={}){
 const doc=structuralDoc(), root=doc.createElement('main'), input=doc.createElement('aside'), calls=[], log=[];
 let now=0,finished=0,live=0,cancelled=0;
 const task=plugin.makeTask('g6d:client',rank,ctx), port=()=>{live++;return{update(){},dispose(){live--;}};};
 const options={root,task,kit:publishedKitDouble(doc,calls),clock:{now:()=>now},runner:{record:e=>log.push(structuredClone(e)),finish:()=>finished++,cancel:()=>cancelled++},input:{target:input},camera:{enter:port},scene:{mount:port,set(){}},assets:{acquire:port},sfx:{play(){},stopAll(){}}};
 const mounted=mount(options);
 return {doc,root,input,task,mounted,options,log,calls,get finished(){return finished;},get live(){return live;},get cancelled(){return cancelled;},at(ms){now=ms;mounted.update();}};
}
function drive(h,a){
 h.at(a.atMs);
 const node=a.selector?h.root.querySelector(a.selector):null;
 if(a.type==='key'||a.type==='keyDown'||a.type==='keyUp'){
  h.input.dispatchEvent({type:a.type==='keyUp'?'keyup':'keydown',code:a.code});
  if(a.type==='key')h.input.dispatchEvent({type:'keyup',code:a.code});
 }else if(a.type==='select'||a.type==='input') {assert.ok(node,a.selector);node.value=String(a.value);node.dispatchEvent({type:a.type==='select'?'change':'input'});}
 else if(['pointerDown','pointerUp','pointerMove'].includes(a.type)){assert.ok(node);node.dispatchEvent({type:a.type==='pointerDown'?'pointerdown':a.type==='pointerUp'?'pointerup':'pointermove',pointerId:1});}
 else {assert.ok(node,a.selector);node.dispatchEvent({type:'click'});}
}

test('G6d mounts: aliases, real input logs score and dispose twice without resources',()=>{
 assert.equal(mechanicMount,mountMechanic);assert.equal(marketMount,mountMarket);
 for(const [plugin,mount] of [[mechanicPlugin,mountMechanic],[marketPlugin,mountMarket]])for(const input of ['keyboard','touch']){
  const h=host(plugin,mount), plan=h.mounted.qaPlan({input});
  for(const a of plan)drive(h,a);
  assert.equal(h.finished,1,plugin.id+'/'+input+' '+JSON.stringify(h.mounted.inspect()));assert.equal(replayLog(loadTables(),plugin,h.task,h.log).valid,true);
  assert.equal(replayLog(loadTables(),plugin,h.task,h.log).quality,1.25);
  assert.ok(h.calls.some(c=>c.kind==='MiniGameFrame'));
  const n=h.log.length; h.mounted.dispose();h.mounted.dispose();assert.equal(h.root.children.length,0);assert.equal(h.live,0);
  h.input.dispatchEvent({type:'keydown',code:'Space'});assert.equal(h.log.length,n);
  assert.ok([...h.input.listeners.values()].every(s=>s.size===0));
 }
});

test('G6d mounts: cloned design tolerances reach HUD and scorer',()=>{
 for(const [plugin,mount,job,beat,value] of [[mechanicPlugin,mountMechanic,'sua_xe','torque',12],[marketPlugin,mountMarket,'ban_hang_cho','weigh',.045]]){
  const design=structuredClone(SERVICE_DESIGN);design.rows.find(r=>r.id===job).beats.find(b=>b.id===beat).tolerances.perfect.predicates[0].value=value;
  const h=host(plugin,mount,'tho',{design});
  assert.ok(h.root.textContent.includes(beat==='torque'?'12°':'4.5%'),h.root.textContent);
  if(beat==='weigh'){
   const half=90*h.task.scaleCueG/h.task.customers[0].targetG, dial=h.root.querySelector('.g6-market-dial');
   assert.equal(dial.style['--scale-low'],String(90-half)+'deg');assert.equal(dial.style['--scale-high'],String(90+half)+'deg');
  }
  h.mounted.dispose();
 }
});

test('G6d mounts: pointer cancellation, blur, toggle hold and cancel clean up',()=>{
 const h=host(mechanicPlugin,mountMechanic), plan=h.mounted.qaPlan({input:'touch'});
 const first=plan.findIndex(a=>a.type==='pointerDown');
 for(const a of plan.slice(0,first))drive(h,a);
 drive(h,plan[first]); h.at(plan[first].atMs+300);
 h.input.dispatchEvent({type:'blur'});
 assert.equal(h.mounted.inspect().holding,false);
 h.mounted.setSettings({tapToHold:true,leftHanded:true,reducedMotion:true});
 assert.equal(h.root.querySelector('[data-service-job="sua_xe"]').getAttribute('data-left-handed'),'true');
 h.input.dispatchEvent({type:'keydown',code:'Escape'});assert.equal(h.cancelled,1);assert.equal(h.live,0);
 h.mounted.dispose();assert.equal(h.root.children.length,0);
 const other=host(mechanicPlugin,mountMechanic), keys=other.mounted.qaPlan({input:'keyboard'}), press=keys.findIndex(a=>a.type==='keyDown');
 for(const a of keys.slice(0,press+1))drive(other,a);
 assert.equal(other.root.querySelector('[data-service-action="torque"]').disabled,false,'holding must not re-arm the retry cooldown');
 other.at(keys[press].atMs+300);other.root.querySelector('[data-service-action="torque"]').dispatchEvent({type:'blur'});
 assert.equal(other.mounted.inspect().holding,false);other.mounted.dispose();assert.equal(other.live,0);
});

test('G6d mounts: toggle hold records paired actions; drag cancel clears pending goods',()=>{
 const h=host(mechanicPlugin,mountMechanic), plan=h.mounted.qaPlan({input:'touch'}), first=plan.findIndex(a=>a.type==='pointerDown');
 for(const a of plan.slice(0,first))drive(h,a);
 h.mounted.setSettings({tapToHold:true});
 const press=plan[first], release=plan.find((a,i)=>i>first && a.atMs>press.atMs);
 drive(h,press); h.root.querySelector(press.selector).dispatchEvent({type:'pointerup',pointerId:1});
 assert.equal(h.mounted.inspect().holding,true);
 h.at(release.atMs);h.root.querySelector(press.selector).dispatchEvent({type:'pointerdown',pointerId:1});
 assert.equal(h.mounted.inspect().holding,false);assert.deepEqual(h.log.slice(-2).map(e=>e.kind),['press','release']);h.mounted.dispose();
 const m=host(marketPlugin,mountMarket), card=m.root.querySelector('[data-good="rau"]');
 m.at(1000);card.dispatchEvent({type:'pointerdown',pointerId:1});assert.equal(m.mounted.inspect().dragging,true);
 m.root.querySelector('.g6-market-work').dispatchEvent({type:'pointercancel',pointerId:1});assert.equal(m.mounted.inspect().dragging,false);m.mounted.dispose();assert.equal(m.live,0);
});

test('G6d mounts: all ranks and NPC role tracks finish; same root remount has no leaks or repeated CSS',()=>{
 for(const [plugin,mount] of [[mechanicPlugin,mountMechanic],[marketPlugin,mountMarket]]){
  for(const rank of ['hoc_viec','tho','tho_ca','chu']){
   const h=host(plugin,mount,rank);for(const a of h.mounted.qaPlan({input:'keyboard'}))drive(h,a);
   assert.equal(h.finished,1,plugin.id+'/'+rank);assert.equal(replayLog(loadTables(),plugin,h.task,h.log).valid,true);h.mounted.dispose();
   const links=h.doc.head.children.length, second=mount(h.options);second.dispose();second.dispose();
   assert.equal(h.doc.head.children.length,links);assert.equal(h.root.children.length,0);assert.equal(h.live,0);
   assert.ok([...h.input.listeners.values()].every(s=>s.size===0));
  }
 }
 for(const role of ['bay','chao']){
  const h=host(marketPlugin,mountMarket,'tho',{groupTask:'stall_pair',role});for(const a of h.mounted.qaPlan({input:'keyboard'}))drive(h,a);
  assert.equal(h.finished,1,role);assert.equal(replayLog(loadTables(),marketPlugin,h.task,h.log).valid,true);h.mounted.dispose();assert.equal(h.live,0);
 }
});

test('G6d market UI: phase cues disable early offers and reading the scale',()=>{
 const h=host(marketPlugin,mountMarket), plan=h.mounted.qaPlan({input:'keyboard'});
 for(const a of plan){drive(h,a);if(a.code==='Space')break;}
 const c=h.task.customers[0];h.at(c.arrivalMs+1700);
 assert.equal(h.root.querySelector('[data-service-action="offer"]').disabled,true);
 assert.equal(h.root.querySelector('[data-service-action="weigh"]').disabled,true);
 h.at(c.offerMs+h.task.validation.minReactionMs+1);
 assert.equal(h.root.querySelector('[data-service-action="offer"]').disabled,false);
 h.mounted.dispose();assert.equal(h.live,0);
});

test('G6d mounts: CSS scoped to root and pure modules contain no ambient or economic rules',()=>{
 for(const job of ['mechanic','market']){
  const css=fs.readFileSync(new URL('../../css/v2/service_'+job+'.css',import.meta.url),'utf8');
  assert.ok(css.includes('[data-service-job="'+(job==='mechanic'?'sua_xe':'ban_hang_cho')+'"]'));
 }
 const root=new URL('../../js/shared/v2/jobs/service/',import.meta.url);
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.js'))){
  const text=fs.readFileSync(new URL(name,root),'utf8');
  assert.doesNotMatch(text,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/,name);
  if(name!=='design.js')assert.doesNotMatch(text,/\b(?:1500000|3500000|350000|12000|7175|1500000000)\b|\b(?:wallet|ledger|shiftPay|dailyCap)\s*\(/,name);
 }
});
