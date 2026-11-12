import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createFoodHud, foodLayout } from '../../js/jobs4/food/hud.js';
import { stageModel, rampState } from '../../js/jobs4/food/stages.js';
import { foodEnvironment } from './fixtures/nx275/environment.mjs';

const look=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json',import.meta.url)));
const authoredBytes=JSON.stringify(look);
const languages=['unset','vi','en'];
const chrome={
  frame:{vi:'Bàn bếp',en:'Kitchen counter'},work:{vi:'Mặt bếp',en:'Work surface'},
  rail:{vi:'Phiếu món',en:'Dish tickets'},gauges:{vi:'Trạng thái nấu',en:'Cooking status'},
  tabs:{vi:'Trạm bếp',en:'Kitchen stations'},estimate:{vi:'Ước tính',en:'Estimate'}
};
const stationEnglish={gia_cua:'Pound',noi_rieu:'Crab broth',chan_bat:'Fill bowl',chon_hai_san:'Choose crab',cuon_nem:'Roll',ran_nem:'Fry',nuong_que:'Grill',quet_pate:'Pate',rot_tra:'Pour tea',pha_tra:'Brew tea',pha_phin:'Filter 1',rua:'Wash',nhat_rau:'Sort',so_che:'Slice',bep_nau:'Cook',bay_mon:'Plate'};
const jobEnglish={phu_bep:'Kitchen assistant',tra_da:'Iced tea',ca_phe:'Phin coffee'};
const dishEnglish={tra_da:'Iced tea',ca_phe:'Phin coffee',ca_phe_muoi:'Salt coffee'};
const stageEnglish={
  rieu:{duc:'Cloudy',sui:'Bubbling',ket:'Curdling',noi_tang:'Floating curds',vo_tang:'Broken curds'},
  phin:{kho:'Dry',u:'Blooming',no:'Swollen',che:'Fill',giot:'Dripping',xong:'Done'}
};
const beatEnglish={perfect:'Perfect!',good:'Good',ok:'OK',miss:'Miss',soft_fail:'Small mistake',streak:'Streak x{n}',step_done:'Done {step}',task_done:'Shift done!'};
const rampEnglish={FRY:['White','Pale gold','Golden','Dark','Burnt'],GRILL:['Raw','Golden','Crisp','Burnt']};
const timerWords={cooking:{vi:'Đang nấu',en:'Cooking'},done:{vi:'Vừa chín',en:'Just cooked'},over:{vi:'Quá lửa',en:'Overcooked'}};
const event=(type,props={})=>Object.assign(new Event(type,{cancelable:true}),props);
const select=(hud,cls)=>cls==='frame'?hud.element:hud.element.querySelector('.food-'+cls);
const activeRow=hud=>hud.element.querySelectorAll('.food-stage').find(r=>r.dataset.active==='true');
const noWord=({word,...rest})=>rest;
function model(jobId='banh_da_cua',overrides={}) {
  const j=look.jobs[jobId];
  return {jobId,stationId:jobId==='banh_da_cua'?'noi_rieu':j.stations[0],orderId:'o1',cueId:'c1',stageId:jobId==='ca_phe'?'giot':'noi_tang',quality:1.12,remainingMs:61000,
    controls:Object.entries(j.controls.touch.elements).map(([id,c])=>({id,kind:c.kind,label:'Caller '+id,enabled:true})),
    gauges:j.gauges.map(g=>({id:g.id,kind:g.kind,value:2,min:0,max:4,target:2,word:'Caller '+g.id})),
    accessibility:{leftHanded:false,tapToHold:false,reducedMotion:false},detail:{},feedback:null,...overrides};
}
function setup(t,language='unset',{rootLang='',table=look,...overrides}={}) {
  const e=foodEnvironment();e.doc.documentElement.lang=language==='unset'?'':language;e.root.lang=rootLang;
  const callbacks=[],callbackBytes=[];
  const hud=createFoodHud({...e,look:table,profile:'T1',feedback:p=>{callbacks.push(p);callbackBytes.push(Buffer.from(JSON.stringify(p)));},...overrides});
  t.after(()=>{hud.dispose();e.cleanup();assert.equal(e.counts.listeners,0,'cleanup removes every listener');assert.equal(e.doc.head.querySelectorAll('[data-food-css]').length,0,'cleanup releases CSS');});
  assert.equal(hud.ok,true);return {e,hud,callbacks,callbackBytes};
}

test('NX275 decisive EN: actual rieu HUD cooking ARIA and active caption are English',t=>{
  const {hud}=setup(t,'en');hud.setState(model());
  assert.deepEqual({aria:select(hud,'gauges').getAttribute('aria-label'),caption:activeRow(hud).querySelector('.food-stage-word').textContent},
    {aria:'Cooking status',caption:'Floating curds'});
});

for(const language of languages)test(`NX275 ${language}: all six jobs retain data and localize every HUD caption`,t=>{
  const {e,hud}=setup(t,language),lang=language==='en'?'en':'vi';
  assert.deepEqual(Object.keys(look.jobs).sort(),['banh_da_cua','banh_mi_que','ca_phe','nem_cua_be','phu_bep','tra_da']);
  for(const jobId of Object.keys(look.jobs)) {
    const input=model(jobId),before=structuredClone(input);hud.setState(input);
    for(const key of ['frame','rail','gauges','tabs'])assert.equal(select(hud,key).getAttribute('aria-label'),chrome[key][lang],jobId+'/'+key);
    assert.equal(select(hud,'quality').querySelector('.v2k-title').textContent,chrome.estimate[lang]);
    assert.equal(select(hud,'job-word').textContent,lang==='en'?jobEnglish[jobId]??look.jobs[jobId].name:look.jobs[jobId].name);
    assert.equal(select(hud,'quality').props.value,input.quality);assert.equal(select(hud,'timer').props.remainingMs,input.remainingMs);
    assert.deepEqual(hud.state.controls,input.controls);assert.deepEqual(hud.state.gauges,input.gauges);
    assert.equal(hud.work.getAttribute('aria-label'),'Caller work');
    for(const c of input.controls.filter(c=>c.id.startsWith('R'))) {
      const b=hud.element.querySelector(`[data-food-control="${c.id}"]`);
      assert.equal(b.textContent,c.label);assert.equal(b.getAttribute('aria-label'),c.label);assert.equal(b.disabled,false);
    }
    for(const g of hud.element.querySelectorAll('.food-gauge')) {
      assert.equal(g.querySelector('.food-gauge-word').textContent,'Caller '+g.dataset.gaugeId);
      assert.equal(g.querySelector('.food-gauge-track').getAttribute('aria-label'),'Caller '+g.dataset.gaugeId);
    }
    const tabs=hud.element.querySelectorAll('.food-tab');
    if(jobId==='ca_phe')assert.deepEqual(tabs.map(b=>b.textContent),[1,2,3,4].map(n=>(lang==='en'?'Filter ':'Phin ')+n));
    else if(input.controls.some(c=>c.id==='tabs'))assert.deepEqual(tabs.map(b=>b.textContent),look.jobs[jobId].stations.map(id=>lang==='en'?stationEnglish[id]:look.stations[id].name));
    else assert.equal(tabs.length,0);
    // The HUD-owned fallback is localized; a caller-supplied work label wins.
    hud.setState(model(jobId,{controls:[]}));assert.equal(hud.work.getAttribute('aria-label'),chrome.work[lang]);
    assert.deepEqual(input,before,'setState never mutates task data');
  }
  assert.equal(e.counts.frames,1);assert.equal(e.counts.quality,1);assert.equal(e.counts.timers,1);
  assert.equal(JSON.stringify(look),authoredBytes,'authored look table is immutable');
});

for(const language of languages)test(`NX275 ${language}: every row and active state in both stage strips`,t=>{
  const {hud}=setup(t,language);
  for(const [kind,jobId,stationId] of [['rieu','banh_da_cua','noi_rieu'],['phin','ca_phe','pha_phin']]) {
    const stages=kind==='rieu'?look.rieu.stages.map(s=>({id:s.id,word:s.vi})):look.phin.stages.map(s=>({id:s[0],word:s[1]}));
    for(const stage of stages) {
      hud.setState(model(jobId,{stationId,stageId:stage.id}));
      const rows=hud.element.querySelectorAll('.food-stage');assert.equal(rows.length,stages.length);
      assert.deepEqual(rows.map(r=>r.dataset.stageId),stages.map(s=>s.id));
      assert.deepEqual(rows.map(r=>r.querySelector('.food-stage-word').textContent),stages.map(s=>language==='en'?stageEnglish[kind][s.id]:s.word));
      assert.equal(rows.filter(r=>r.dataset.active==='true').length,1);assert.equal(activeRow(hud).dataset.stageId,stage.id);
      const helper=stageModel({kind,stageId:stage.id,look,lang:language==='unset'?undefined:language});
      assert.equal(activeRow(hud).querySelector('.food-shape').dataset.shape,helper.shape);
      assert.equal(activeRow(hud).querySelector('use').getAttribute('href').split('#')[1],helper.glyph);
      if(kind==='phin')assert.deepEqual(rows.map(r=>r.querySelector('.food-phin').dataset.stage),stages.map(s=>s.id));
    }
  }
});

for(const language of languages)test(`NX275 ${language}: all dish labels and overflow retain proper names`,t=>{
  const {hud}=setup(t,language);
  for(let i=0;i<look.foods.length;i+=5) {
    const foods=look.foods.slice(i,i+5);hud.setOrders(foods.map((f,n)=>({id:'o'+n,foodId:f.id,seat:'A'+n,wait:0.5})));
    assert.deepEqual(hud.element.querySelectorAll('.food-wait').map(e=>e.getAttribute('aria-label')),foods.map(f=>language==='en'?dishEnglish[f.id]??f.vi:f.vi));
  }
  hud.setOrders(Array.from({length:8},(_,i)=>({id:'o'+i,foodId:look.foods[i].id})));
  assert.equal(hud.element.querySelectorAll('.food-ticket').length,5);assert.equal(select(hud,'overflow').textContent,'+3');
});

test('NX275 language resolution matches pair bridge precedence and VI fallback',t=>{
  for(const [documentLang,rootLang,en] of [['en','',true],['vi','en-US',true],['en-GB','',true],['en','vi',false],['en','fr',false],['fr','',false],['unset','',false]]) {
    const {hud}=setup(t,documentLang,{rootLang});hud.setState(model());
    assert.equal(select(hud,'gauges').getAttribute('aria-label'),chrome.gauges[en?'en':'vi'],documentLang+'/'+rootLang);
    assert.equal(activeRow(hud).querySelector('.food-stage-word').textContent,en?stageEnglish.rieu.noi_tang:look.rieu.stages.find(s=>s.id==='noi_tang').vi);
  }
});

test('NX275 every built-in station caption, including optional tea station tabs',t=>{
  const table=structuredClone(look);
  // Tea's bridge can supply tabs; reuse the authored common tab definition.
  table.jobs.tra_da.controls.touch.elements.tabs=structuredClone(look.jobs.banh_da_cua.controls.touch.elements.tabs);
  for(const language of languages) {
    const {hud}=setup(t,language,{table});const seen=new Set();
    for(const jobId of Object.keys(table.jobs)) {
      const input=model(jobId);
      if(jobId==='tra_da')input.controls.push({id:'tabs',kind:'tabs',label:'Caller tabs',enabled:true});
      hud.setState(input);
      if(jobId==='ca_phe'){seen.add('pha_phin');continue;}
      const tabs=hud.element.querySelectorAll('.food-tab');
      assert.deepEqual(tabs.map(b=>b.textContent),table.jobs[jobId].stations.map(id=>language==='en'?stationEnglish[id]:table.stations[id].name));
      tabs.forEach(b=>seen.add(b.dataset.stationId));
    }
    assert.deepEqual([...seen].sort(),Object.keys(look.stations).sort());
  }
});

test('NX275 unknown labels and caller words survive EN without phrase replacement',t=>{
  const table=structuredClone(look);table.stations.gia_cua.name='Caller counter';table.jobs.phu_bep.name='Caller job';
  table.foods.find(f=>f.id==='ca_phe').vi='Caller drink';table.frame.feedback.beats.perfect.word='Caller beat';
  table.jobs.ca_phe.controls.touch.map.tabs='Caller filter · Phin 2';
  const {hud,callbacks}=setup(t,'en',{table});
  hud.setState(model('phu_bep'));assert.equal(select(hud,'job-word').textContent,'Caller job');
  hud.setState(model('banh_da_cua'));assert.equal(hud.element.querySelectorAll('.food-tab')[0].textContent,'Caller counter');
  const input=model('ca_phe',{feedback:'perfect'});input.controls.forEach(c=>{c.label=look.frame.feedback.beats.good.word;});input.gauges.forEach(g=>{g.word=look.rieu.stages[0].vi;});
  hud.setState(input);assert.equal(select(hud,'feedback-word').textContent,'Caller beat');assert.equal(callbacks[0].word,'Caller beat');
  assert.deepEqual(hud.state.controls,input.controls);assert.deepEqual(hud.state.gauges,input.gauges);
  assert.deepEqual(hud.element.querySelectorAll('.food-tab').map(b=>b.textContent),['Caller filter','Filter 2']);
  assert.equal(hud.work.getAttribute('aria-label'),look.frame.feedback.beats.good.word);
  for(const row of hud.element.querySelectorAll('.food-gauge'))assert.equal(row.querySelector('.food-gauge-word').textContent,look.rieu.stages[0].vi);
  hud.setOrders([{id:'o1',foodId:'ca_phe'}]);assert.equal(select(hud,'wait').getAttribute('aria-label'),'Caller drink');
});

test('NX275 all feedback words translate only on screen; observer bytes are identical',t=>{
  const observed=[];
  for(const language of languages) {
    const {hud,callbacks,callbackBytes}=setup(t,language);
    for(const [kind,beat] of Object.entries(look.frame.feedback.beats)) {
      const input=model('banh_da_cua',{feedback:{kind,id:'beat-'+kind}});hud.setState(input);
      assert.equal(select(hud,'feedback-word').textContent,language==='en'?beatEnglish[kind]:beat.word);
      assert.equal(select(hud,'hint').querySelector('.food-shape').dataset.shape,beat.shape);
      assert.deepEqual(callbacks.at(-1),{word:beat.word,shape:beat.shape,sfx:beat.sfx,hapticMs:[...beat.hapticMs||[]]});
      hud.setState(input);assert.equal(callbacks.length,Object.keys(look.frame.feedback.beats).indexOf(kind)+1,'stable feedback emits once');
    }
    hud.update(1601);assert.equal(select(hud,'hint').textContent,'');
    observed.push(callbackBytes);
  }
  assert.deepEqual(observed[1],observed[0]);assert.deepEqual(observed[2],observed[0]);
});

test('NX275 stage helpers: VI default, EN words and identical non-language results and errors',()=>{
  for(const [kind,stages] of [['rieu',look.rieu.stages.map(s=>[s.id,s.vi])],['phin',look.phin.stages]])for(const [stageId,word] of stages) {
    const input={kind,stageId,look},base=stageModel(input);assert.equal(base.word,word);assert.ok(Object.isFrozen(base));
    for(const lang of ['vi','en','fr']) {
      const value=stageModel({...input,lang});assert.equal(value.word,lang==='en'?stageEnglish[kind][stageId]:word);
      assert.deepEqual(noWord(value),noWord(base));assert.ok(Object.isFrozen(value));
    }
  }
  for(const input of [undefined,null,{}, {kind:'rieu',stageId:'bad',look},{kind:'phin',stageId:'constructor',look},{kind:'bad',stageId:'kho',look},{kind:'rieu',stageId:'duc'}])for(const lang of languages)assert.deepEqual(stageModel({...input,lang}),stageModel(input));
  const custom={...look,rieu:{stages:[{id:'custom',vi:'Caller stage',glyph:'fd-custom'}]},phin:{stages:[['custom','Caller phin','Caller description']]}};
  for(const kind of ['rieu','phin'])assert.deepEqual(stageModel({kind,stageId:'custom',look:custom,lang:'en'}),stageModel({kind,stageId:'custom',look:custom}));
});

test('NX275 ramp helpers: every authored key, target/smoke boundaries and timer words preserve values',()=>{
  for(const [ramp,r] of Object.entries(look.ramps)) {
    const samples=[-1,0,0.1,0.5,0.99,1,1.01,2,...(r.keys?.flatMap(k=>[k[0]-0.0001,k[0],k[0]+0.0001])??[]),...(Array.isArray(r.target)?r.target.flatMap(p=>[p-0.0001,p,p+0.0001]):[]),...(Number.isFinite(r.smokeFrom)?[r.smokeFrom-0.0001,r.smokeFrom,r.smokeFrom+0.0001]:[])];
    for(const progress of samples) {
      const input={ramp,progress,look},base=rampState(input);assert.equal(base.ok,true);
      const index=r.keys?.findLastIndex(k=>base.progress>=k[0]);
      const timer=progress<1?timerWords.cooking:progress===1?timerWords.done:timerWords.over;
      const vi=r.keys?r.keys[index][2]:timer.vi;
      const en=r.keys?rampEnglish[ramp][index]:timer.en;
      assert.equal(base.word,vi);assert.ok(Object.isFrozen(base));
      for(const lang of ['vi','en','fr']) {
        const value=rampState({...input,lang});assert.equal(value.word,lang==='en'?en:vi);
        assert.deepEqual(noWord(value),noWord(base),'colour, shape, target, smoke, roughness and progress are unchanged');assert.ok(Object.isFrozen(value));
      }
    }
  }
  for(const input of [undefined,null,{},...['FRY','bad','__proto__'].flatMap(ramp=>[NaN,Infinity,undefined,'1'].map(progress=>({ramp,progress,look}))),{ramp:'FRY',progress:0}])for(const lang of languages)assert.deepEqual(rampState({...input,lang}),rampState(input));
  const custom={...look,ramps:{custom:{...look.ramps.FRY,keys:[[0,'fd.nem_song','Caller ramp'],[1,'fd.nem_vang','Caller done']]}}};
  assert.deepEqual(rampState({ramp:'custom',progress:0.5,look:custom,lang:'en'}),rampState({ramp:'custom',progress:0.5,look:custom}));
});

test('NX275 same actions across all six jobs emit identical IDs and bytes in VI/unset/EN',t=>{
  const results=[];
  for(const language of languages) {
    const {e,hud}=setup(t,language),states=[];
    for(const jobId of Object.keys(look.jobs)) {
      const input=model(jobId),start=e.intents.length;hud.setState(input);states.push(hud.state);
      for(const b of hud.element.querySelectorAll('.food-tab'))b.click();
      for(const b of hud.element.querySelectorAll('.food-control'))b.click();
      hud.work.dispatchEvent(event('pointerdown',{pointerId:7,clientX:60,clientY:300}));
      hud.work.dispatchEvent(event('pointermove',{pointerId:7,clientX:70,clientY:310}));hud.update(1001);
      hud.work.dispatchEvent(event('pointerup',{pointerId:7,clientX:80,clientY:320}));
      select(hud,'leave').click();
      const actions=e.intents.slice(start);
      const tabs=input.controls.some(c=>c.id==='tabs')?(jobId==='ca_phe'?[0,1,2,3]:look.jobs[jobId].stations):[];
      assert.deepEqual(actions.map(i=>[i.kind,i.value?.phase??i.value]),[
        ...tabs.map(value=>['tabs',value]),...input.controls.filter(c=>c.id.startsWith('R')).map(c=>[c.kind,c.id]),
        ['work','start'],['work','move'],['work','end'],['leave',undefined]
      ]);
      for(const intent of actions) {
        assert.deepEqual([intent.cueId,intent.orderId,intent.stationId],[input.cueId,input.orderId,input.stationId]);
        assert.deepEqual(Object.keys(intent).sort(),['kind','cueId','orderId','stationId',...(intent.kind==='leave'?[]:['value'])].sort());
        assert.ok(Object.isFrozen(intent));
      }
    }
    results.push({states,bytes:Buffer.from(JSON.stringify(e.intents))});
  }
  assert.deepEqual(results[1],results[0]);assert.deepEqual(results[2],results[0]);
});

for(const language of languages)test(`NX275 ${language}: focus, resize, stable updates, rectangles and held pointers`,t=>{
  const {e,hud}=setup(t,language);hud.setState(model());const button=hud.element.querySelector('[data-food-control="R1"]');button.focus();
  const listeners=e.counts.listeners;
  for(const [width,height] of [[390,600],[844,390],[1280,720],[1280,740],[0,0],[390,844]]) {
    e.setBounds(width,height);hud.update(1001);
    assert.deepEqual(hud.layout,foodLayout({width,height,jobId:'banh_da_cua',look}));
    if(hud.layout)for(const key of ['work','rail','gauges','tabs','hint','job','timer','leave']) {
      const r=hud.layout[key],b=select(hud,key).getBoundingClientRect();assert.deepEqual([b.left,b.top,b.width,b.height],[r.x,r.y,r.w,r.h],key);
    }
    const before=hud.layout,writes=e.counts.styleWrites,reads=e.counts.hostReads;
    for(let i=0;i<10;i++){hud.update(1100+i);assert.strictEqual(hud.layout,before);}
    assert.equal(e.counts.styleWrites,writes);assert.equal(e.counts.hostReads-reads,10);assert.equal(e.doc.activeElement,button);
  }
  hud.setState(model());assert.equal(e.doc.activeElement,button);assert.equal(e.counts.listeners,listeners);
  const layout=hud.layout;e.win.dispatchEvent(new Event('resize'));assert.notStrictEqual(hud.layout,layout);
  button.click();assert.equal(e.intents.at(-1).value,'R1');
  for(const reason of ['pointercancel','lostpointercapture','blur','cue','order','station','disabled','dispose']) {
    hud.setState(model());const start=e.intents.length;
    hud.work.dispatchEvent(event('pointerdown',{pointerId:9,clientX:60,clientY:300}));
    hud.work.dispatchEvent(event('pointermove',{pointerId:9,clientX:70,clientY:310}));
    e.setBounds(390,600);hud.update(1200);assert.equal(e.intents.at(-1).value.phase,'move');
    if(reason==='blur')e.win.dispatchEvent(new Event('blur'));
    else if(reason==='dispose')hud.dispose();
    else if(reason==='pointercancel'||reason==='lostpointercapture')hud.work.dispatchEvent(event(reason,{pointerId:9}));
    else {const next=model();if(reason==='cue')next.cueId='c2';if(reason==='order')next.orderId='o2';if(reason==='station')next.stationId='chan_bat';if(reason==='disabled')next.controls.find(c=>c.id==='work').enabled=false;hud.setState(next);}
    hud.work.dispatchEvent(event('pointerup',{pointerId:9}));e.win.dispatchEvent(new Event('blur'));hud.update(1201);
    assert.deepEqual(e.intents.slice(start).map(i=>i.value.phase),['start','move','cancel'],reason);
    assert.deepEqual([e.intents.at(-1).cueId,e.intents.at(-1).orderId,e.intents.at(-1).stationId],['c1','o1','noi_rieu']);
  }
  const length=e.intents.length;hud.setState(model());hud.update(1300);hud.dispose();hud.dispose();button.click();assert.equal(e.intents.length,length);
});

test('NX275 tap-to-hold and shared CSS leases remain compatible in both languages',t=>{
  const {e,hud}=setup(t,'en');hud.setState(model('ca_phe',{accessibility:{leftHanded:true,tapToHold:true,reducedMotion:true},detail:{pha_phin:{activePhin:2}}}));
  assert.equal(hud.element.dataset.hand,'left');assert.equal(hud.element.dataset.motion,'reduced');
  assert.equal(hud.element.querySelectorAll('.food-tab')[2].getAttribute('aria-pressed'),'true');
  hud.work.dispatchEvent(event('pointerdown',{pointerId:2,clientX:30,clientY:300}));hud.work.dispatchEvent(event('pointerup',{pointerId:2}));
  assert.equal(e.intents.length,1);hud.work.dispatchEvent(event('pointerdown',{pointerId:3}));
  assert.deepEqual(e.intents.map(i=>i.value.phase),['start','end']);
  const root=e.doc.createElement('main');root.lang='vi';const other=createFoodHud({...e,root,look,profile:'T0'});
  try {assert.equal(other.ok,true);other.setState(model());assert.equal(select(other,'gauges').getAttribute('aria-label'),chrome.gauges.vi);
    assert.equal(e.doc.head.querySelectorAll('[data-food-css]').length,1);hud.dispose();assert.equal(e.doc.head.querySelectorAll('[data-food-css]').length,1);other.update(1500);
  } finally {other.dispose();}
  assert.equal(e.doc.head.querySelectorAll('[data-food-css]').length,0);
});
