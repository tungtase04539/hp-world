import { stageModel } from './stages.js';

const hudWords={frame:{vi:'Bàn bếp',en:'Kitchen counter'},work:{vi:'Mặt bếp',en:'Work surface'},rail:{vi:'Phiếu món',en:'Dish tickets'},gauges:{vi:'Trạng thái nấu',en:'Cooking status'},tabs:{vi:'Trạm bếp',en:'Kitchen stations'},estimate:{vi:'Ước tính',en:'Estimate'}};
// Only the authored captions below belong to the HUD. Unknown labels and
// proper dish names keep the caller's text, including on an English host.
const stationNames={
  gia_cua:{vi:'Giã',en:'Pound'},noi_rieu:{vi:'Nồi riêu',en:'Crab broth'},chan_bat:{vi:'Chan bát',en:'Fill bowl'},
  chon_hai_san:{vi:'Chọn cua',en:'Choose crab'},cuon_nem:{vi:'Cuốn',en:'Roll'},ran_nem:{vi:'Rán',en:'Fry'},
  nuong_que:{vi:'Nướng',en:'Grill'},quet_pate:{vi:'Pa-tê',en:'Pate'},rot_tra:{vi:'rot tra',en:'Pour tea'},pha_tra:{vi:'pha tra',en:'Brew tea'},
  pha_phin:{vi:'Phin 1',en:'Filter 1'},rua:{vi:'Rửa',en:'Wash'},nhat_rau:{vi:'Nhặt',en:'Sort'},so_che:{vi:'Thái',en:'Slice'},bep_nau:{vi:'Nấu',en:'Cook'},bay_mon:{vi:'Bày',en:'Plate'}
};
const jobNames={phu_bep:{vi:'Phụ bếp',en:'Kitchen assistant'},tra_da:{vi:'Trà đá',en:'Iced tea'},ca_phe:{vi:'Cà phê phin',en:'Phin coffee'}};
const dishNames={tra_da:jobNames.tra_da,ca_phe:jobNames.ca_phe,ca_phe_muoi:{vi:'Cà phê muối',en:'Salt coffee'}};
const phinNames={'phin-0':{vi:'Phin 1',en:'Filter 1'},'phin-1':{vi:'Phin 2',en:'Filter 2'},'phin-2':{vi:'Phin 3',en:'Filter 3'},'phin-3':{vi:'Phin 4',en:'Filter 4'}};
const beatWords={
  perfect:{vi:'Chuẩn!',en:'Perfect!'},good:{vi:'Khá',en:'Good'},ok:{vi:'Được',en:'OK'},miss:{vi:'Lệch',en:'Miss'},
  soft_fail:{vi:'Hỏng một chút',en:'Small mistake'},streak:{vi:'Liền tay ×{n}',en:'Streak x{n}'},step_done:{vi:'Xong {step}',en:'Done {step}'},task_done:{vi:'Xong ca!',en:'Shift done!'}
};

const cssLeases=new WeakMap();
const text=(v,max=80)=>typeof v==='string'?v.normalize('NFC').slice(0,max):'';
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,64}$/.test(v)?v:null;
const finite=n=>Number.isFinite(n);
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
function detailCopy(value,depth=0){
  if(depth>4)return null;
  if(value===null||typeof value==='boolean'||finite(value))return value;
  if(typeof value==='string')return text(value);
  if(Array.isArray(value))return value.slice(0,32).map(v=>detailCopy(v,depth+1));
  if(plain(value))return Object.fromEntries(Object.entries(value).filter(([k])=>id(k)&&!['__proto__','constructor','prototype'].includes(k)).slice(0,32).map(([k,v])=>[k,detailCopy(v,depth+1)]));
  return null;
}

export function normalizeFoodState(model,look) {
  const m=plain(model)?model:{},job=Object.hasOwn(look.jobs||{},m.jobId)?look.jobs[m.jobId]:null;
  const gauges=[];
  for(const g of Array.isArray(m.gauges)?m.gauges.slice(0,8):[]){
    if(!plain(g)||!job?.gauges.some(s=>s.id===g.id&&s.kind===g.kind)||!finite(g.value)||!finite(g.min)||!finite(g.max)||g.max<=g.min||gauges.some(s=>s.id===g.id))continue;
    const min=g.min,max=g.max,entry={id:g.id,kind:g.kind,value:Math.max(min,Math.min(max,g.value)),min,max};
    if(finite(g.target))entry.target=Math.max(min,Math.min(max,g.target));entry.word=text(g.word);gauges.push(entry);
  }
  const elements=job?.controls.touch.elements||{},controls=[];
  for(const c of Array.isArray(m.controls)?m.controls.slice(0,8):[]){
    if(!plain(c)||!Object.hasOwn(elements,c.id)||elements[c.id].kind!==c.kind||controls.some(s=>s.id===c.id))continue;
    controls.push({id:c.id,kind:c.kind,label:text(c.label)||text(elements[c.id].action),enabled:c.enabled===true});
  }
  const a=plain(m.accessibility)?m.accessibility:{};
  const feedbackId=typeof m.feedback==='string'?m.feedback:plain(m.feedback)?m.feedback.kind:null;
  return freeze({jobId:job?m.jobId:null,stationId:Object.hasOwn(look.stations||{},m.stationId)?m.stationId:null,
    orderId:id(m.orderId),cueId:id(m.cueId),stageId:id(m.stageId),quality:finite(m.quality)?m.quality:null,remainingMs:finite(m.remainingMs)&&m.remainingMs>=0?m.remainingMs:null,
    gauges,controls,accessibility:{leftHanded:a.leftHanded===true,tapToHold:a.tapToHold===true,reducedMotion:a.reducedMotion===true},
    feedback:feedbackId&&Object.hasOwn(look.frame.feedback.beats,feedbackId)?{kind:feedbackId,id:id(m.feedback?.id)}:null,
    detail:plain(m.detail)?detailCopy(m.detail):{}});
}

const rect=(x,y,w,h)=>({x,y,w,h});
export function foodLayout({width,height,leftHanded=false,look,jobId}={}) {
  if(!finite(width)||!finite(height)||width<=0||height<=0)return null;
  const mode=width>=1000&&height>=600?'pc':width>height?'land':'port',ref=look.frame.hud.ref[mode],sx=width/ref[0],sy=height/ref[1];
  const resolve=(v,autoWidth=160)=>{
    const w=typeof v[2]==='number'?v[2]:autoWidth,h=v[3],x=v[0]==='center'?(ref[0]-w)/2:v[0]<0?ref[0]+v[0]-w:v[0],y=v[1]<0?ref[1]+v[1]-h:v[1];
    return rect(x*sx,y*sy,w*sx,h*sy);
  };
  const slots=look.frame.hud.slots,work=look.frame.layouts['T-WORK'];
  const result={mode,
    rail:mode==='pc'?resolve(['center',24,560,56]):resolve(work.hud.stepFood[mode]),
    gauges:resolve((mode==='pc'?slots.gaugeSide.pc:work.hud.gaugeSide[mode])),
    work:mode==='pc'?resolve([220,130,800,450]):resolve(work.elements.work[mode]),
    tabs:mode==='pc'?resolve([220,636,800,56]):resolve(work.elements.tabs[mode]),
    hint:mode==='pc'?resolve(['center',-92,300,40]):resolve(work.hud.hint[mode]),
    job:mode==='pc'?resolve([24,24,240,40]):resolve([12,mode==='port'?12:10,mode==='port'?240:180,36]),
    timer:resolve(slots.timer[mode]),
    quality:mode==='pc'?resolve([-24,76,176,44]):resolve([-12,mode==='port'?56:52,112,mode==='port'?44:38]),
    leave:resolve(slots.leave[mode],mode==='pc'?132:44),controls:{}};
  const definitions=look.jobs[jobId]?.controls.touch.elements||work.elements;
  for(const key of ['R1','R2','R3'])if(definitions[key]){
    if(mode==='pc')result.controls[key]=resolve([1040+(['R1','R2','R3'].indexOf(key)%2)*76,548+Math.floor(['R1','R2','R3'].indexOf(key)/2)*68,64,56]);
    else {const [cx,cy,r]=definitions[key][mode];result.controls[key]=rect((cx-r)*sx,(cy-r)*sy,Math.max(44,r*2*sx),Math.max(44,r*2*sy));}
  }
  if(mode==='port'&&jobId==='banh_mi_que'&&
      result.leave.y+Math.max(44,result.leave.h)>result.rail.y)
    result.leave.y=result.controls.R1.y;
  if(jobId==='banh_mi_que'){
    result.leave.w=Math.max(64,result.leave.w);
    result.tabs.h=Math.max(44,result.tabs.h);
  }
  if(leftHanded){for(const [key,r] of Object.entries(result))if(key!=='rail'&&r&&typeof r.x==='number')r.x=width-r.x-r.w;for(const r of Object.values(result.controls))r.x=width-r.x-r.w;}
  return result;
}

function leaseCss(doc){
  let record=cssLeases.get(doc);
  if(!record){let link=doc.querySelector?.('link[data-food-css]'),owned=!link;if(!link){link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/food.css',import.meta.url).href;link.dataset.foodCss='';doc.head.append(link);}record={link,refs:0,owned};cssLeases.set(doc,record);}
  record.refs++;let released=false;
  return ()=>{if(released)return;released=true;if(--record.refs===0){if(record.owned)record.link.remove();cssLeases.delete(doc);}};
}

export function createFoodHud({root,look,profile,kit,clock,onAction,feedback}={}) {
  const doc=root?.ownerDocument,win=doc?.defaultView;
  if(!doc||!win?.addEventListener||!kit?.render?.MiniGameFrame||!kit?.update||!kit?.glyph||!kit?.ensureCss||!clock||typeof clock.now!=='function')return {ok:false,code:'food_hud_ports_required'};
  const lang=(root.lang||doc.documentElement?.lang||'vi').startsWith('en')?'en':'vi';
  const caption=(map,key,value)=>lang==='en'&&Object.hasOwn(map,key)&&value===map[key].vi?map[key].en:value;
  // EN beat words carry {n}/{step}: fill from state.detail, else drop the unfilled slot.
  const beatText=beat=>{const word=caption(beatWords,state.feedback.kind,beat.word);if(word===beat.word)return word;const d=state.detail||{},n=d.streak??d.n,step=d.step;return word.replace(/\s*x\{n\}/,finite(n)?' x'+n:'').replace(/\s*\{step\}/,typeof step==='string'&&step?' '+step:'');};
  const node=(tag,cls,value)=>{const e=doc.createElement(tag);e.className=cls;if(value!==undefined)e.textContent=value;return e;};
  const svg=(id,source='assets/v2/food/food-glyphs.svg')=>{const e=doc.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('aria-hidden','true');e.setAttribute('class','food-glyph');const u=doc.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href',new URL('../../../'+source,import.meta.url).href+'#'+id);e.append(u);return e;};
  const shape=(name)=>{const e=node('span','food-shape');e.dataset.shape=name;e.setAttribute('aria-hidden','true');return e;};
  const body=node('div','food-body'),frame=kit.render.MiniGameFrame({title:'',quality:null,remainingMs:null,bodyElement:body});
  const quality=frame.querySelector('.v2k-quality-meter'),timer=frame.querySelector('.v2k-shift-timer'),leave=frame.querySelector('[data-action="abandon"]');
  if(!quality||!timer||!leave)return {ok:false,code:'food_kit_frame_incompatible'};
  kit.ensureCss();const releaseCss=leaseCss(doc);
  frame.classList.add('food-frame');frame.dataset.profile=profile;frame.dataset.tier0Drop=String(profile==='T0');
  frame.setAttribute('aria-label',hudWords.frame[lang]);
  // Reuse the pair and leave action already created inside MiniGameFrame.
  quality.classList.add('food-quality');timer.classList.add('food-timer');leave.classList.add('food-leave');
  const rail=node('ol','food-rail'),gauges=node('div','food-gauges'),work=node('button','food-work'),tabs=node('div','food-tabs'),hint=node('div','food-hint'),job=node('div','food-job');
  work.type='button';work.setAttribute('aria-label',hudWords.work[lang]);work.dataset.foodControl='work';
  rail.setAttribute('aria-label',hudWords.rail[lang]);gauges.setAttribute('aria-label',hudWords.gauges[lang]);tabs.setAttribute('aria-label',hudWords.tabs[lang]);hint.setAttribute('role','status');
  body.append(rail,gauges,work,tabs,hint,job,quality,timer,leave);root.append(frame);
  let state=normalizeFoodState({},look),dead=false,held=null,pending=null,layout=null,appliedKey=null,orders=[],lastFeedback=null,feedbackAt=0;
  const listeners=[],buttons=new Map(),tabButtons=new Map();
  const listen=(el,type,fn)=>{el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));};
  const ids=s=>({cueId:s.cueId,orderId:s.orderId,stationId:s.stationId});
  const emit=(kind,value,s=state)=>{if(!dead&&typeof onAction==='function')onAction(Object.freeze({kind,...ids(s),...(value===undefined?{}:{value})}));};
  const normalizedPoint=e=>{const b=work.getBoundingClientRect();return {x:Math.max(0,Math.min(1,finite(e.clientX)?(e.clientX-b.left)/Math.max(1,b.width):0.5)),y:Math.max(0,Math.min(1,finite(e.clientY)?(e.clientY-b.top)/Math.max(1,b.height):0.5))};};
  function stop(phase='cancel',e){
    if(!held)return;const h=held;held=null;pending=null;work.setAttribute('aria-pressed','false');
    try{if(work.hasPointerCapture?.(h.pointerId))work.releasePointerCapture(h.pointerId);}catch{}
    emit('work',{phase,...(e?normalizedPoint(e):h.point)},h.state);
  }
  listen(work,'pointerdown',e=>{
    const control=state.controls.find(c=>c.id==='work');
    if(!control?.enabled||!state.cueId||!state.orderId||!state.stationId||e.isPrimary===false||(e.button!==undefined&&e.button!==0))return;
    e.preventDefault();work.focus();
    if(held){if(state.accessibility.tapToHold)stop('end',e);return;}
    const point=normalizedPoint(e);held={pointerId:e.pointerId,state,point};work.setAttribute('aria-pressed','true');
    try{work.setPointerCapture(e.pointerId);}catch{}
    emit('work',{phase:'start',...point});
  });
  listen(work,'pointermove',e=>{if(held&&held.pointerId===e.pointerId)pending=normalizedPoint(e);});
  listen(work,'pointerup',e=>{if(held&&held.pointerId===e.pointerId&&!state.accessibility.tapToHold)stop('end',e);});
  listen(work,'pointercancel',e=>{if(held&&held.pointerId===e.pointerId)stop('cancel',e);});
  listen(work,'lostpointercapture',e=>{if(held&&held.pointerId===e.pointerId&&!state.accessibility.tapToHold)stop('cancel',e);});
  listen(win,'blur',()=>stop());
  listen(leave,'click',()=>emit('leave'));
  // Quality is content-height; its layout rectangle reserves space for the
  // longest band word without stretching the kit's progress bar vertically.
  function position(el,r){if(!r)return;el.style.left=r.x+'px';el.style.top=r.y+'px';el.style.width=r.w+'px';el.style.height=el===quality?'auto':r.h+'px';}
  function resize(bounds){
    if(dead)return;bounds??=root.getBoundingClientRect();
    appliedKey={width:bounds.width,height:bounds.height,leftHanded:state.accessibility.leftHanded,jobId:state.jobId};
    // Remember null layouts too, so a collapsed host stays idle until it changes.
    layout=foodLayout({...appliedKey,look});
    if(!layout)return;
    frame.dataset.layout=layout.mode;frame.dataset.hand=state.accessibility.leftHanded?'left':'right';
    frame.dataset.job=state.jobId||'';frame.dataset.compact=String(layout.mode==='port'&&layout.gauges.h<44);
    for(const [e,key] of [[rail,'rail'],[gauges,'gauges'],[work,'work'],[tabs,'tabs'],[hint,'hint'],[job,'job'],[quality,'quality'],[timer,'timer'],[leave,'leave']])position(e,layout[key]);
    for(const [id,record] of buttons)position(record.el,layout.controls[id]);
  }
  listen(win,'resize',()=>resize());
  function paintOrders(){
    rail.replaceChildren();
    for(const order of orders.slice(0,5)){
      const f=look.foods.find(f=>f.id===order.foodId);if(!f)continue;
      const ticket=node('li','food-ticket');ticket.dataset.orderId=order.id;
      const [source,symbol]=f.iconHref.split('#');ticket.append(svg(symbol,source),node('span','food-seat',order.seat||order.id));
      const ring=node('span','food-wait');ring.style.setProperty('--food-wait',String(finite(order.wait)?Math.max(0,Math.min(1,order.wait)):1));ring.setAttribute('aria-label',caption(dishNames,f.id,f.vi));ticket.append(ring);rail.append(ticket);
    }
    if(orders.length>5)rail.append(node('li','food-overflow','+'+(orders.length-5)));
  }
  function paintGauges(){
    gauges.replaceChildren();
    const kind=state.stationId==='noi_rieu'?'rieu':state.stationId==='pha_phin'?'phin':null;
    const stage=stageModel({kind,stageId:state.stageId,look,lang});
    if(stage.ok){
      const strip=node('div','food-stage-strip');strip.dataset.stageKind=kind;
      const stageWord=stageId=>stageModel({kind,stageId,look,lang}).word;
      const rows=kind==='rieu'?look.rieu.stages.map(s=>[s.id,stageWord(s.id),s.glyph]):look.phin.stages.map(s=>[s[0],stageWord(s[0]),'fd-drip-drop']);
      for(const [stageId,word,glyph] of rows){
        const s=node('div','food-stage');s.dataset.active=String(stageId===stage.id);s.dataset.stageId=stageId;
        s.append(svg(glyph),node('span','food-stage-word',word),shape(stageId===stage.id?stage.shape:'ring'));
        if(kind==='phin'){const cup=node('span','food-phin');cup.dataset.stage=stageId;cup.setAttribute('aria-hidden','true');s.append(cup);}
        strip.append(s);
      }
      gauges.append(strip);
    }
    for(const g of state.gauges){
      if((kind==='rieu'&&g.id==='rieu')||(kind==='phin'&&g.id==='phin'))continue;
      const group=node('div','food-gauge');group.dataset.gaugeId=g.id;group.dataset.kind=g.kind;const ratio=(g.value-g.min)/(g.max-g.min);
      const visual=node('span','food-gauge-track');visual.setAttribute('role','meter');visual.setAttribute('aria-valuemin',g.min);visual.setAttribute('aria-valuemax',g.max);visual.setAttribute('aria-valuenow',g.value);visual.setAttribute('aria-label',g.word||g.id);visual.style.setProperty('--food-value',ratio);
      if(g.target!==undefined)visual.style.setProperty('--food-target',(g.target-g.min)/(g.max-g.min));
      group.append(shape(g.target!==undefined&&g.value===g.target?'check-disc':'ring'),node('span','food-gauge-word',g.word||g.id),visual);
      if(g.id==='heat'||g.id==='drip'){const icons=node('span','food-gauge-icons');for(let i=0;i<Math.max(1,Math.min(3,Math.round(g.value)));i++)icons.append(svg(g.id==='heat'?'fd-heat-flame':'fd-drip-drop'));group.append(icons);}
      gauges.append(group);
    }
  }
  function paintControls(){
    const active=new Set(state.controls.filter(c=>c.id.startsWith('R')).map(c=>c.id));
    for(const [id,r] of buttons)if(!active.has(id)){r.off();r.el.remove();buttons.delete(id);}
    for(const c of state.controls.filter(c=>c.id.startsWith('R'))){
      let record=buttons.get(c.id);
      if(!record){const el=node('button','food-control');el.type='button';el.dataset.foodControl=c.id;const action=()=>{const current=state.controls.find(v=>v.id===c.id);if(current?.enabled&&state.cueId&&state.orderId&&state.stationId)emit(current.kind,current.id);};el.addEventListener('click',action);record={el,off:()=>el.removeEventListener('click',action)};buttons.set(c.id,record);body.append(el);}
      record.el.textContent=c.label;record.el.disabled=!c.enabled||!state.cueId||!state.orderId||!state.stationId;record.el.setAttribute('aria-label',c.label);
    }
    const wc=state.controls.find(c=>c.id==='work');work.disabled=!wc?.enabled;work.hidden=!wc;work.setAttribute('aria-label',wc?.label||hudWords.work[lang]);
    const job=look.jobs[state.jobId],stations=job?.stations||[],show=state.controls.find(c=>c.id==='tabs');tabs.hidden=!show;
    const options=state.jobId==='ca_phe'?(job.controls.touch.map.tabs||'').split(' · ').slice(0,5).map((label,index)=>({key:'phin-'+index,stationId:'pha_phin',label:caption(phinNames,'phin-'+index,label),value:index})):stations.slice(0,5).map(stationId=>({key:stationId,stationId,label:caption(stationNames,stationId,look.stations[stationId]?.name||stationId.replaceAll('_',' ')),value:stationId}));
    for(const [id,r] of tabButtons)if(!show||!options.some(o=>o.key===id)){r.off();r.el.remove();tabButtons.delete(id);}
    for(const option of show?options:[]){
      if(!tabButtons.has(option.key)){
        const el=node('button','food-tab',option.label);el.type='button';el.dataset.stationId=option.stationId;
        const action=()=>emit('tabs',option.value);el.addEventListener('click',action);tabButtons.set(option.key,{el,off:()=>el.removeEventListener('click',action)});tabs.append(el);
      }
      const el=tabButtons.get(option.key).el;el.disabled=!show.enabled;el.setAttribute('aria-pressed',String(state.jobId==='ca_phe'?option.value===(state.detail.pha_phin?.activePhin??0):state.stationId===option.stationId));
    }
  }
  function setState(model){
    if(dead)return;let next=normalizeFoodState(model,look);
    if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true&&!next.accessibility.reducedMotion)next=normalizeFoodState({...next,accessibility:{...next.accessibility,reducedMotion:true}},look);
    if(held&&(next.cueId!==state.cueId||next.orderId!==state.orderId||next.stationId!==state.stationId||!next.controls.some(c=>c.id==='work'&&c.enabled)))stop();
    state=next;
    const reduced=state.accessibility.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
    frame.dataset.motion=reduced?'reduced':'full';frame.dataset.hold=state.accessibility.tapToHold?'tap':'press';
    kit.update(timer,{remainingMs:state.remainingMs});timer.classList.add('food-timer');
    kit.update(quality,{value:state.quality});quality.classList.add('food-quality');
    quality.style.setProperty('--food-quality-fill',quality.querySelector('.v2k-bar-fill')?.style.width||'0%');
    const word=quality.querySelector('.v2k-state')?.textContent;
    const band=Object.values(look.looks).find(v=>v.word===word);for(const s of quality.querySelectorAll('.food-shape'))s.remove();quality.append(shape(band?.shape||'dash'));
    const title=quality.querySelector('.v2k-title');if(title)title.textContent=hudWords.estimate[lang];
    job.replaceChildren();if(state.jobId){const row=look.jobs[state.jobId],[source,symbol]=row.iconHref.split('#');job.append(svg(symbol,source),node('span','food-job-word',caption(jobNames,state.jobId,row.name)));}
    paintGauges();paintControls();resize();
    const signature=state.feedback?JSON.stringify([state.feedback,state.cueId]):null;
    if(signature!==lastFeedback){lastFeedback=signature;hint.replaceChildren();if(signature){const beat=look.frame.feedback.beats[state.feedback.kind];hint.append(shape(beat.shape),node('span','food-feedback-word',beatText(beat)));feedbackAt=clock.now();feedback?.({word:beat.word,shape:beat.shape,sfx:beat.sfx,hapticMs:[...beat.hapticMs||[]]});}}
  }
  resize();
  return {ok:true,element:frame,work,
    setState,setOrders(value){if(dead)return;orders=(Array.isArray(value)?value:[]).slice(0,160).filter(o=>plain(o)&&id(o.id)&&look.foods.some(f=>f.id===o.foodId)).map(o=>({id:o.id,foodId:o.foodId,seat:text(o.seat,8),wait:o.wait}));paintOrders();},
    get state(){return state;},get layout(){return layout;},
    update(nowMs){if(dead||!finite(nowMs))return;if(pending&&held){const value={phase:'move',...pending};held.point=pending;pending=null;emit('work',value,held.state);}if(lastFeedback&&nowMs-feedbackAt>look.frame.feedback.beatWord.durationMs)hint.replaceChildren();
      const b=root.getBoundingClientRect();
      if(!appliedKey||['width','height'].some(key=>{
        const value=b[key],applied=appliedKey[key];
        // Object.is keeps unchanged NaN/infinities idle; validity changes recover
        // even when a zero-to-positive dimension is below the pixel tolerance.
        return finite(value)&&finite(applied)?Math.abs(value-applied)>0.1||(value>0)!==(applied>0):!Object.is(value,applied);
      })||state.accessibility.leftHanded!==appliedKey.leftHanded||state.jobId!==appliedKey.jobId)resize(b);},
    dispose(){if(dead)return;stop();dead=true;for(const off of listeners)off();for(const r of [...buttons.values(),...tabButtons.values()])r.off();buttons.clear();tabButtons.clear();releaseCss();frame.remove();}
  };
}
