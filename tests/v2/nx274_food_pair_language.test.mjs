import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {foodEnvironment} from './fixtures/nx274/environment.mjs';
import {createFoodPresentation} from '../../js/jobs4/food/presentation.js';
import {mountPhuBep} from '../../js/jobs4/food/phu_bep.js';
import {mountTraDa} from '../../js/jobs4/food/tra_da.js';
import {createPhuBepPlugin} from '../../js/shared/v2/jobs/food/phu_bep.js';
import {createTraDaPlugin} from '../../js/shared/v2/jobs/food/tra_da.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {scanJsLiterals} from '../../tools/check_i18n_js.mjs';
import {loadTables,replayLog} from './harness.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
const look=read('content/v2/jobs_food_look.json');
const tables=loadTables(undefined,['economy','jobs','foods','recipes','shops']);
const tuning={...read('content/v2/jobs_food.json'),talk:read('content/v2/jobs_food_talk.json')};
const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('content/v2/so/am_thuc.json')});
const jobs={phu_bep:[createPhuBepPlugin,mountPhuBep],tra_da:[createTraDaPlugin,mountTraDa]};
const plugins=Object.fromEntries(Object.entries(jobs).map(([id,[factory]])=>[id,factory({tables,catalog,tuning})]));
const fixtures=Object.fromEntries(Object.keys(jobs).map(id=>[id,read(`tests/v2/fixtures/g4c_${id}.json`)]));
const perfect=id=>fixtures[id].cases.find(c=>c.name==='perfect');
const control=(e,id='R1')=>e.root.querySelector(`[data-food-control="${id}"]`);
const key=(e,type,code,target=e.root,extra={})=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{code,key:code==='Space'?' ':code,repeat:false,...extra});
  Object.defineProperty(event,'target',{value:target});e.root.dispatchEvent(event);return event;
};
const pointer=(e,type,x=.5,y=.5)=>control(e,'work').dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:1,button:0,isPrimary:true,clientX:x*390,clientY:y*844}));
function mount(id,task,lang,accessibility={},docLang){
  const e=foodEnvironment(),events=[],feedback=[],oldFocus=e.doc.createElement('button');oldFocus.focus();
  if(lang!==undefined)e.root.lang=lang;
  e.doc.documentElement={lang:docLang};e.root.setAttribute('tabindex','7');e.setTime(0);
  const p=createFoodPresentation({...e,look,profile:'T1',feedback:f=>feedback.push(f)});
  assert.equal(p.ok,true);p.setState({accessibility});let model,exits=0;
  const setState=p.setState;p.setState=value=>{model=structuredClone(value);return setState(value);};
  const m=jobs[id][1]({root:e.root,task,catalog,presentation:p,clock:e.clock,emit:v=>events.push(v),onExit:()=>exits++});
  assert.notEqual(m.ok,false,JSON.stringify(m));
  return {...e,p,m,events,feedback,oldFocus,get model(){return model;},exits:()=>exits};
}
function close(e){
  e.m.dispose();e.m.dispose();e.cleanup();
  assert.equal(e.counts.listeners,0);assert.equal(e.p.liveCount,0);assert.equal(e.root.children.length,0);
  assert.equal(e.doc.head.children.length,0);assert.equal(e.root.getAttribute('tabindex'),'7');
}
const at=(e,time)=>{e.setTime(time);e.m.update(time);};
function drive(e,events){for(const ev of events){at(e,ev.atMs);e.onAction({kind:ev.kind,...ev.payload});}}
const event=(s,kind,atMs,value)=>({atMs,reactionMs:atMs-s.visibleAtMs,kind,payload:{cueId:s.cueId,orderId:s.orderId,stationId:s.stationId,...(value===undefined?{}:{value})}});
const sort=events=>events.sort((a,b)=>a.atMs-b.atMs);
const secondary={scrub:{vi:'Rửa',en:'Wash'},prepare:{vi:'Sơ chế',en:'Prepare'},leaf:{vi:'Nhặt',en:'Sort'},ingredient:{vi:'Thêm',en:'Add'},cut:{vi:'Thái',en:'Cut'},cook:{vi:'Nhấc bếp',en:'Lift pan'},plate:{vi:'Bày',en:'Plate'},bell:{vi:'Chuông',en:'Bell'},tray:{vi:'Khay',en:'Tray'},table:{vi:'Bàn ',en:'Table '},serve:{vi:'Đưa',en:'Serve'},prep_done:{vi:'Xong',en:'Done'},brew:{vi:'Ủ trà',en:'Steep'},pour:{vi:'Rót',en:'Pour'},ice:{vi:'Chốt đá',en:'Finish ice'},reply:{vi:'Đáp',en:'Reply'},collect:{vi:'Thu',en:'Collect'}};
const text=(lang,pair)=>pair[lang||'vi'];
function boundedHint(e,full){
  const h=e.root.querySelector('.food-hint');
  assert.equal(h.getAttribute('aria-label'),full);assert.equal(h.textContent,full.slice(0,40));assert.ok(h.textContent.length<=40);
}
function solution(task){
  // Copied constructive performance from g4c_rules; use saved task instructions.
  const out=[],add=(s,k,t,v)=>out.push(event(s,k,t,v));
  for(const s of task.params.plan){
    if(s.op==='scrub'||s.op==='prepare'){
      add(s,'hold',s.startAtMs);
      for(let i=0;i<task.params.zones;i++)add(s,'stroke',s.startAtMs+(i+1)*(s.targetAtMs-s.startAtMs)/(task.params.zones+1),i);
      add(s,'release',s.targetAtMs);
    }else if(s.op==='cook'){
      add(s,'heat',s.startAtMs,task.params.heatLevels[1]);add(s,s.turn,s.startAtMs+(s.targetAtMs-s.startAtMs)/2);add(s,'lift',s.targetAtMs);
    }else if(s.op==='pour'||s.op==='brew'){
      add(s,'hold',s.startAtMs);add(s,'release',s.targetAtMs);
    }else if(s.op==='ice'){
      for(let i=0;i<s.count;i++)add(s,'ice',s.targetAtMs-(s.count-i)*task.params.leadMs/2);
      add(s,'ice_done',s.targetAtMs);
    }else add(s,s.op,s.targetAtMs,s.value);
  }
  sort(out);
  for(let i=1;i<out.length;i++)if(out[i].atMs<=out[i-1].atMs){out[i].atMs=out[i-1].atMs+1;out[i].reactionMs=out[i].atMs-task.cues.find(c=>c.id===out[i].payload.cueId).visibleAtMs;}
  return out;
}
function mechanics(model){
  const m=structuredClone(model);
  for(const c of m.controls)delete c.label;
  for(const g of m.gauges)delete g.word;
  for(const c of m.detail.bep_nau?.hobs||[])delete c.word;
  return m;
}
function parity(id,task,events){
  const before=structuredClone({task,events}),runs=[];
  for(const lang of [undefined,'vi','en']){
    const e=mount(id,task,lang),models=[];
    try{
      for(const ev of events){at(e,ev.atMs);e.onAction({kind:ev.kind,...ev.payload});models.push(mechanics(e.model));}
      assert.deepEqual(e.events,events,`${id}/${lang}: every event, timestamp and payload`);
      const score=plugins[id].score(e.events,task);assert.equal(score.valid,true,JSON.stringify(score));
      runs.push({events:e.events,score,models,feedback:e.feedback});
    }finally{close(e);}
  }
  assert.deepEqual(runs[1],runs[0]);assert.deepEqual(runs[2],runs[0]);assert.deepEqual({task,events},before);
  return runs[0].score;
}

test('NX274 EN real initial kitchen R1 is enabled and says Wash',()=>{
  const f=perfect('phu_bep'),e=mount('phu_bep',f.task,'en');
  try{at(e,f.task.params.plan[0].startAtMs);assert.equal(control(e).disabled,false);assert.equal(control(e).textContent,'Wash');assert.equal(control(e).getAttribute('aria-label'),'Wash');assert.equal(e.model.controls.find(c=>c.id==='R1').label,'Wash');}finally{close(e);}
});
test('NX274 EN real tea Pour and Collect secondary controls',()=>{
  const f=perfect('tra_da'),e=mount('tra_da',f.task,'en'),pour=f.task.params.plan.find(s=>s.op==='pour');
  try{
    drive(e,f.events.filter(ev=>ev.atMs<pour.startAtMs));at(e,pour.startAtMs);
    assert.equal(control(e).disabled,false);assert.equal(control(e).textContent,'Pour');
    drive(e,f.events.filter(ev=>ev.atMs>=pour.startAtMs&&ev.payload.orderId===pour.orderId&&ev.kind!=='collect'));
    const collect=f.task.params.plan.find(s=>s.orderId===pour.orderId&&s.op==='collect');at(e,collect.targetAtMs);
    assert.equal(control(e).textContent,'Collect');assert.equal(control(e,'R2').textContent,'Collect payment');
  }finally{close(e);}
});
test('NX274 VI/unset retain original secondary labels, root overrides document and document EN is read',()=>{
  const f=perfect('phu_bep');
  for(const [rootLang,docLang,wash] of [[undefined,undefined,secondary.scrub.vi],['vi','en',secondary.scrub.vi],['vi-VN',undefined,secondary.scrub.vi],[undefined,'en-GB',secondary.scrub.en],['en-US','vi',secondary.scrub.en]]){
    const e=mount('phu_bep',f.task,rootLang,{},docLang);
    try{at(e,f.task.params.plan[0].startAtMs);assert.equal(control(e).textContent,wash);}finally{close(e);}
  }
});
test('NX274 bridge source inventory has only finite bilingual Vietnamese leaves',()=>{
  const file='js/jobs4/food/phu_bep.js',source=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
  assert.deepEqual(scanJsLiterals(source,{file}),[]);
  assert.match(source,/export function mountFoodControls\b/m);assert.match(source,/export const mountPhuBep\b/m);
  assert.doesNotMatch(source,/\blocalStorage\b|\bsessionStorage\b|\p{Extended_Pictographic}|<(?:text|tspan)\b/u);
});

for(const id of Object.keys(jobs)){
  test(`NX274 ${id}: shipped perfect/average/sloppy preserve all events, replay, scores and detail in VI/unset/EN`,()=>{
    for(const f of fixtures[id].cases.filter(c=>c.name!=='bot')){
      parity(id,f.task,f.events);
      assert.equal(replayLog(tables,plugins[id],f.task,f.events).valid,true);
    }
  });
  test(`NX274 ${id}: keyboard/touch holds, repeat keys, tap, cancel, blur, focus return and disposal`,()=>{
    for(const mode of ['keyboard','touch','tap','blur','cancel','dispose']){
      const logs=[];
      for(const lang of [undefined,'vi','en']){
        const task=plugins[id].makeTask('nx274-hold','hoc_viec'),s=task.params.plan[0];
        const e=mount(id,task,lang,{tapToHold:mode==='tap',leftHanded:true,reducedMotion:true});
        try{
          at(e,s.startAtMs);assert.equal(e.p.state.accessibility.leftHanded,true);assert.equal(e.p.state.accessibility.reducedMotion,true);
          if(['touch','tap','cancel'].includes(mode)){pointer(e,'pointerdown');if(mode==='tap')pointer(e,'pointerup');}
          else {key(e,'keydown','Space');key(e,'keydown','Space',e.root,{repeat:true});key(e,'keydown','Space');}
          assert.equal(e.events.filter(v=>v.kind==='hold').length,1);
          e.setTime(s.targetAtMs);
          if(mode==='keyboard')key(e,'keyup','Space');
          else if(mode==='touch')pointer(e,'pointerup');
          else if(mode==='tap'){assert.equal(e.events.length,1);pointer(e,'pointerdown');pointer(e,'pointerup');}
          else if(mode==='cancel')pointer(e,'pointercancel');
          else if(mode==='blur')e.win.dispatchEvent(new Event('blur'));
          else e.m.dispose();
          assert.equal(e.events.at(-1).kind,['keyboard','touch','tap'].includes(mode)?'release':'cancel');
          const score=plugins[id].score(e.events,task);assert.equal(score.valid,true,JSON.stringify(score));logs.push({events:structuredClone(e.events),score});
          e.m.dispose();assert.equal(e.doc.activeElement,e.oldFocus);
          const count=e.events.length;key(e,'keydown','Space');e.win.dispatchEvent(new Event('blur'));assert.equal(e.events.length,count);
        }finally{close(e);}
      }
      assert.deepEqual(logs[1],logs[0]);assert.deepEqual(logs[2],logs[0]);
    }
  });
  test(`NX274 ${id}: native secondary buttons retain Enter/Space and Escape exits once`,()=>{
    for(const lang of [undefined,'vi','en']){
      const task=plugins[id].makeTask('nx274-native','tho_ca'),e=mount(id,task,lang);
      try{
        at(e,task.params.plan[0].startAtMs);const b=control(e,id==='phu_bep'?'R2':'R1');b.focus();
        for(const code of ['Enter','Space'])for(const type of ['keydown','keyup'])assert.equal(key(e,type,code,b).defaultPrevented,false);
        assert.equal(e.events.length,0);b.click();assert.equal(e.events[0].kind,id==='phu_bep'?'assign':'hold');
        e.setTime(e.clock.now()+task.params.leadMs);key(e,'keydown','Escape');key(e,'keydown','Escape');
        assert.equal(e.exits(),1);assert.equal(e.doc.activeElement,e.oldFocus);
      }finally{close(e);}
    }
  });
}

test('NX274 kitchen helper assignments and cooking preserve full logs and scores',()=>{
  const task=plugins.phu_bep.makeTask('nx274-helpers','tho_ca',{foodIds:['bun_ca_cay'],gameHour:12});
  let events=solution(task);
  for(const [i,o] of task.orders.slice(0,2).entries()){
    const prep=task.params.plan.filter(s=>s.orderId===o.id&&['scrub','prepare','ingredient','cut','leaf'].includes(s.op));
    events=events.filter(ev=>!prep.some(s=>s.cueId===ev.payload.cueId));events.push(event(prep[0],'assign',prep[0].startAtMs,i+1));
  }
  const score=parity('phu_bep',task,sort(events));assert.ok(score.orders.slice(0,2).every(o=>o.served&&!o.completeRecipe));
});
test('NX274 kitchen burned cook and restart keep misses and elapsed work in every language',()=>{
  const task=plugins.phu_bep.makeTask('restart-work','hoc_viec',{mode:'lesson',foodIds:['bun_dau']}),events=solution(task);
  const cook=task.params.plan.find(s=>s.op==='cook'),lead=task.params.leadMs,delay=cook.spanMs+2*lead;
  const retry=events.filter(ev=>ev.atMs<=cook.targetAtMs).map(ev=>ev.payload.cueId===cook.cueId&&ev.kind==='heat'?{...ev,payload:{...ev.payload,value:task.params.heatLevels.at(-1)}}:ev);
  retry.push(event(cook,'restart',cook.targetAtMs+lead),event(cook,'heat',cook.targetAtMs+2*lead,task.params.heatLevels[1]),event(cook,cook.turn,cook.targetAtMs+2*lead+cook.spanMs/2),event(cook,'lift',cook.targetAtMs+delay));
  for(const ev of events.filter(ev=>ev.atMs>cook.targetAtMs))retry.push({...ev,atMs:ev.atMs+delay,reactionMs:ev.reactionMs+delay});
  const score=parity('phu_bep',task,sort(retry));assert.ok(score.orders[0].served);assert.ok(score.quality<plugins.phu_bep.score(events,task).quality);
});
test('NX274 tea spill, timed retry and final replay are identical in VI/unset/EN',()=>{
  const f=perfect('tra_da'),task=f.task,pour=task.params.plan.find(s=>s.op==='pour'),p=task.params;
  const retry=f.events.filter(ev=>ev.payload.orderId!==pour.orderId||ev.atMs<pour.startAtMs);
  const shift=p.pourFullMs+2*p.leadMs;
  retry.push(event(pour,'hold',pour.startAtMs),event(pour,'release',pour.startAtMs+p.pourFullMs),event(pour,'retry',pour.startAtMs+p.pourFullMs+p.leadMs),event(pour,'hold',pour.startAtMs+shift),event(pour,'release',pour.startAtMs+shift+pour.spanMs));
  for(const ev of f.events.filter(ev=>ev.payload.orderId===pour.orderId&&ev.atMs>pour.targetAtMs))retry.push({...ev,atMs:ev.atMs+shift,reactionMs:ev.reactionMs+shift});
  const score=parity('tra_da',task,sort(retry));assert.ok(score.orders[0].served);assert.ok(score.quality<plugins.tra_da.score(f.events,task).quality);
});

for(const id of Object.keys(jobs))test(`NX274 ${id}: secondary inventory, gauges, ticket ARIA and finished copy`,()=>{
  const f=perfect(id),seen=new Set();
  for(const lang of [undefined,'vi','en']){
    const language=lang||'vi',e=mount(id,f.task,lang);
    try{
      for(const ev of f.events){
        at(e,ev.atMs);e.onAction({kind:ev.kind,...ev.payload});
        const s=f.task.params.plan.find(s=>s.cueId===e.model.cueId);
        if(s){
          seen.add(s.op);assert.equal(control(e).textContent,secondary[s.op][language]+(s.op==='table'?f.task.orders.find(o=>o.id===s.orderId).seat:''));
          assert.equal(control(e).getAttribute('aria-label'),control(e).textContent);
        }
        assert.equal(control(e,'work').getAttribute('aria-label'),e.model.controls.find(c=>c.id==='work').label);
        const h=e.root.querySelector('.food-hint');boundedHint(e,h.getAttribute('aria-label'));
        for(const g of e.model.gauges){
          const group=e.root.querySelector(`[data-gauge-id="${g.id}"]`);assert.ok(group);
          assert.equal(group.querySelector('.food-gauge-word').textContent,g.word);
          assert.equal(group.querySelector('.food-gauge-track').getAttribute('aria-label'),g.word);
        }
        for(const t of e.root.querySelectorAll('[data-order-id]')){
          const seat=f.task.orders.find(o=>o.id===t.dataset.orderId).seat;
          assert.equal(t.getAttribute('aria-label'),secondary.table[language]+seat);
        }
        if(id==='phu_bep'){
          assert.equal(e.model.controls.find(c=>c.id==='tabs').label,text(lang,{vi:'Trạm bếp',en:'Kitchen stations'}));
          for(const [i,c] of e.model.controls.filter(c=>['R2','R3'].includes(c.id)).entries()){
            if(e.model.stageId==='scrub')assert.equal(c.label,text(lang,{vi:'Phụ ',en:'Helper '})+(i+1));
          }
          for(const row of e.root.querySelectorAll('.food-hob'))assert.match(row.textContent,language==='en'?/^Hob [12] · (Raw|Almost done|Just cooked|Overcooked|Burnt)$/:/^Bếp [12] · (Sống|Gần chín|Vừa chín|Quá lửa|Khét)$/);
        }
      }
      assert.equal(e.model.stageId,null);assert.equal(control(e).textContent,language==='en'?'Finished':'Xong');boundedHint(e,language==='en'?'Finished':'Xong');
    }finally{close(e);}
  }
  for(const s of f.task.params.plan)assert.ok(seen.has(s.op),`${id}: ${s.op}`);
});

test('NX274 kitchen: authored prepare/prep_done, every leaf colour, slots, ingredient word(), and mirrored gestures',()=>{
  const prepare=plugins.phu_bep.makeTask('nx274-prepare','hoc_viec',{role:'phu_bep',foodIds:['bun_dau']});
  // The partial role and the prepare operation come from real factory tasks.
  const prepared=parity('phu_bep',prepare,solution(prepare));assert.equal(prepared.valid,true);
  const prepareTask=catalog.foods.filter(f=>f.jobId==='phu_bep').map(f=>plugins.phu_bep.makeTask('nx274-prepare','hoc_viec',{mode:'lesson',foodIds:[f.id]})).find(t=>t.params?.plan.some(s=>s.op==='prepare'));
  assert.ok(prepareTask,'a shipped recipe has a prepare step');
  for(const task of [prepare,prepareTask])for(const lang of [undefined,'vi','en']){
    const e=mount('phu_bep',task,lang),seen=new Set();
    try{for(const ev of solution(task)){at(e,ev.atMs);const s=task.params.plan.find(s=>s.cueId===e.model.cueId);if(['prepare','prep_done'].includes(s?.op)){seen.add(s.op);assert.equal(control(e).textContent,secondary[s.op][lang||'vi']);}e.onAction({kind:ev.kind,...ev.payload});}}finally{close(e);}
    assert.ok(seen.has(task===prepare?'prep_done':'prepare'));
  }
  const leafNames={green:{vi:'Lá xanh',en:'Green leaf'},yellow:{vi:'Lá vàng',en:'Yellow leaf'},torn:{vi:'Lá rách',en:'Torn leaf'}};
  const leaves=new Set(),directions=[];
  for(const lang of [undefined,'vi','en']){
    const language=lang||'vi',task=perfect('phu_bep').task,e=mount('phu_bep',task,lang,{leftHanded:true});
    try{
      const first=task.params.plan[0];at(e,first.startAtMs);pointer(e,'pointerdown');e.setTime(first.startAtMs+task.params.reactionFloorMs);pointer(e,'pointermove',.1,.1);e.m.update(e.clock.now());
      directions.push(e.events.at(-1).payload.value);assert.equal(e.events.at(-1).kind,'stroke');
    }finally{close(e);}
    for(let seed=0;seed<12;seed++){
      const task=plugins.phu_bep.makeTask(`nx274-leaf-${seed}`,'hoc_viec',{mode:'lesson',foodIds:['bun_dau']}),events=solution(task),e=mount('phu_bep',task,lang);
      try{
        for(const ev of events){
          at(e,ev.atMs);const s=task.params.plan.find(s=>s.cueId===e.model.cueId);
          if(s?.op==='leaf'){
            leaves.add(s.leafState);const name=leafNames[s.leafState][language];assert.equal(e.model.gauges.find(g=>g.id==='cutlane').word,name);
            boundedHint(e,name+text(lang,{vi:' · vuốt lên / xuống',en:' · swipe up / down'}));
          }
          if(s?.op==='plate'){
            const ingredient=task.params.ui.ingredients.find(i=>i.id===s.value.ingredientId);
            boundedHint(e,ingredient.name[language]+text(lang,{vi:' · ô ',en:' · slot '})+s.value.slot);
            assert.equal(e.model.gauges.find(g=>g.id==='plate').word,text(lang,{vi:'Ô ',en:'Slot '})+'1 / '+task.params.slotCount);
          }
          e.onAction({kind:ev.kind,...ev.payload});
        }
      }finally{close(e);}
    }
  }
  assert.deepEqual([...leaves].sort(),['green','torn','yellow']);assert.deepEqual(directions,[1,1,1]);
});

test('NX274 kitchen: all live heat/doneness labels, hob words and real cut/burn retry text',()=>{
  for(const lang of [undefined,'vi','en']){
    const language=lang||'vi',task=plugins.phu_bep.makeTask('nx274-gauges','hoc_viec',{mode:'lesson',foodIds:['bun_dau']}),events=solution(task),cook=task.params.plan.find(s=>s.op==='cook');
    const e=mount('phu_bep',task,lang);
    try{
      drive(e,events.filter(ev=>ev.atMs<cook.startAtMs));at(e,cook.startAtMs);
      const heat=[{vi:'Nhỏ',en:'Low'},{vi:'Vừa',en:'Medium'},{vi:'To',en:'High'}],heatLabel=[{vi:'Lửa nhỏ',en:'Low heat'},{vi:'Lửa vừa',en:'Medium heat'},{vi:'Lửa to',en:'High heat'}];
      for(const [i,value] of task.params.heatLevels.entries()){
        at(e,cook.startAtMs+i*task.params.reactionFloorMs);e.onAction({kind:'heat',cueId:cook.cueId,orderId:cook.orderId,stationId:cook.stationId,value});
        assert.equal(e.model.gauges.find(g=>g.id==='heat').word,heat[i][language]);assert.equal(e.root.querySelector('.food-heat-label').textContent,heatLabel[i][language]);
      }
      assert.equal(control(e,'R2').textContent,text(lang,{vi:'Lửa to',en:'High heat'}));assert.equal(control(e,'R3').textContent,text(lang,{vi:'Lửa nhỏ',en:'Low heat'}));
    }finally{close(e);}
    const d=mount('phu_bep',task,lang);
    try{
      drive(d,events.filter(ev=>ev.atMs<cook.startAtMs));at(d,cook.startAtMs);d.onAction({kind:'heat',cueId:cook.cueId,orderId:cook.orderId,stationId:cook.stationId,value:task.params.heatLevels.at(-1)});
      const middle=task.params.heatLevels[1],high=task.params.heatLevels.at(-1),rate=high/middle/cook.cookMs*cook.targetDose;
      const [lo,hi]=cook.targetBand,near=task.params.leadMs/cook.cookMs;
      for(const [dose,words] of [[0,{vi:'Sống',en:'Raw'}],[lo-near/2,{vi:'Gần chín',en:'Almost done'}],[(lo+hi)/2,{vi:'Vừa chín',en:'Just cooked'}],[(hi+cook.burnDose)/2,{vi:'Quá lửa',en:'Overcooked'}],[cook.burnDose+.01,{vi:'Khét',en:'Burnt'}]]){
        at(d,cook.startAtMs+dose/rate);assert.equal(d.model.gauges.find(g=>g.id==='doneness').word,words[language]);assert.equal(d.model.detail.bep_nau.hobs[0].word,words[language]);
      }
      d.onAction({kind:'lift',cueId:cook.cueId,orderId:cook.orderId,stationId:cook.stationId});
      assert.equal(control(d).textContent,text(lang,{vi:'Làm lại',en:'Retry'}));
    }finally{close(d);}
    const cut=task.params.plan.find(s=>s.op==='cut'),c=mount('phu_bep',task,lang);
    try{
      drive(c,events.filter(ev=>ev.atMs<cut.targetAtMs));at(c,cut.targetAtMs+cut.tol.good+task.params.leadMs);
      c.onAction({kind:'cut',cueId:cut.cueId,orderId:cut.orderId,stationId:cut.stationId});
      assert.equal(control(c).textContent,text(lang,{vi:'Thái lại',en:'Cut again'}));
      assert.equal(c.model.gauges.find(g=>g.id==='cutlane').word,text(lang,{vi:'Thái lại',en:'Cut again'}));boundedHint(c,text(lang,{vi:'Thái lại sau nhát lệch',en:'Cut again after a missed cut'}));
    }finally{close(c);}
  }
});

test('NX274 tea: fill/ice/spill cues and timed touch retry retain text and full ARIA',()=>{
  const f=perfect('tra_da'),p=f.task.params,pour=p.plan.find(s=>s.op==='pour');
  const logs=[];
  for(const lang of [undefined,'vi','en']){
    const language=lang||'vi',e=mount('tra_da',f.task,lang);
    try{
      const brew=p.plan[0];at(e,brew.startAtMs);assert.equal(e.model.gauges.find(g=>g.id==='fill').word,secondary.brew[language]);
      drive(e,f.events.filter(ev=>ev.atMs<pour.startAtMs));at(e,pour.startAtMs);
      assert.equal(e.model.gauges.find(g=>g.id==='fill').word,text(lang,{vi:'Mức trà',en:'Tea level'}));
      assert.equal(e.model.gauges.find(g=>g.id==='ice').word,text(lang,{vi:'Đá ',en:'Ice '})+'0 / '+p.iceTarget.join('–'));
      pointer(e,'pointerdown');at(e,pour.startAtMs+p.pourFullMs);
      assert.equal(e.model.gauges.find(g=>g.id==='fill').word,text(lang,{vi:'Tràn · làm lại',en:'Spill · retry'}));pointer(e,'pointerup');
      boundedHint(e,text(lang,{vi:'Tràn trà · bấm để làm lại',en:'Tea spilled · press to retry'}));assert.equal(control(e).textContent,text(lang,{vi:'Làm lại',en:'Retry'}));
      at(e,pour.startAtMs+p.pourFullMs+p.leadMs);pointer(e,'pointerdown');pointer(e,'pointerup');assert.equal(e.events.at(-1).kind,'retry');
      at(e,pour.startAtMs+p.pourFullMs+2*p.leadMs);pointer(e,'pointerdown');e.setTime(e.clock.now()+pour.spanMs);pointer(e,'pointerup');
      assert.equal(e.p.state.detail.rot_tra.spill,false);logs.push(e.events);
    }finally{close(e);}
  }
  assert.deepEqual(logs[1],logs[0]);assert.deepEqual(logs[2],logs[0]);
});

test('NX274 tea: authored question/replies use word(), full hints stay bounded and reply focus survives updates',()=>{
  const talk=structuredClone(tuning.talk),question={vi:'Sau buổi đi bộ dài, ngồi uống chậm bên Bến Bính thật dễ chịu.',en:'A slow sip by Bến Bính after a long walk feels refreshing.'};
  for(const line of talk.lines)line.text=question;
  const plugin=createTraDaPlugin({tables,catalog,tuning:{...tuning,talk}}),task=plugin.makeTask(173,'tho_ca'),f={task,events:solution(task)},reply=task.params.plan.find(s=>s.op==='reply'),logs=[];
  assert.ok(reply.text.en.length>40,'authored English question exercises truncation');
  for(const lang of [undefined,'vi','en']){
    const language=lang||'vi',e=mount('tra_da',f.task,lang);
    try{
      drive(e,f.events.filter(ev=>ev.atMs<reply.targetAtMs));at(e,reply.targetAtMs);boundedHint(e,reply.text[language]);
      const n=e.events.length;control(e).click();assert.equal(e.events.length,n);
      const choices=e.root.querySelectorAll('[data-food-reply]');assert.equal(choices.length,3);
      for(const [i,b] of choices.entries()){assert.equal(b.dataset.foodReply,reply.replies[i].id);assert.equal(b.textContent,(i+1)+'. '+reply.replies[i].text[language]);assert.equal(b.getAttribute('aria-label'),reply.replies[i].text[language]);}
      choices[1].focus();at(e,reply.targetAtMs+1);assert.equal(e.doc.activeElement.dataset.foodReply,reply.replies[1].id);boundedHint(e,reply.text[language]);
      for(const code of ['Enter','Space'])assert.equal(key(e,'keydown',code,e.doc.activeElement).defaultPrevented,false);
      const click=new Event('click');Object.defineProperty(click,'target',{value:e.doc.activeElement});e.root.dispatchEvent(click);
      assert.equal(e.events.at(-1).payload.value,reply.replies[1].id);assert.equal(e.doc.activeElement,e.root);logs.push(e.events);
    }finally{close(e);}
  }
  assert.deepEqual(logs[1],logs[0]);assert.deepEqual(logs[2],logs[0]);
});
