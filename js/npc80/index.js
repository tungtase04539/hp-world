import {v2Online,v2NpcAccount} from '../v2/net_binding.js';
import {fromInterim} from '../shared/v2/npc80/convert.js';
import {npc4Budget,chooseLOD} from '../npc4_policy.js';
import {npcStateAt} from '../shared/v2/npc_schedule.js';
import {createStreetShelter} from '../shared/v2/npc80/shelter.js';
import {relLevel,unlocks} from '../shared/v2/npc80/rel.js';
import {npcTime,npcRain,npcInstant} from './schedule.js';
import {walkNpc,disposeSlot} from './walk.js';
import {selectNpc80Line} from '../npc_talk.js';
import {legacyNpcId,REMOVED_NPC80} from './legacy.js';
import {npcContacts} from './contacts.js';
import {createNpcTalkView} from './talk_ui.js';
import {addInteraction,emit} from '../gamehooks.js';

/** Called by the npcs.js first-render listener, never by the client registry. */
export function startNpc80({game,npcs,scene,world,questEntries=[],options={}}){
 const abort=new AbortController(),listeners=new Set(),states=new Array(80),working=[],slots=npcs,noticeBoards=[];
 const base=npc4Budget(game.tier??0),cap=base.near+base.mid,recent=new Map();
 const npcm=options.npcm===true||new URLSearchParams(globalThis.location?.search??'').get('npcm')==='1';let bridge;
 let records=[],profiles=[],anchors,paths,shelter,backend,status='loading',relationshipStatus='loading',relationship={npcs:{},completions:{}},disposed=false,lastUpdate=-Infinity,lastInstant=NaN,currentAccount,currentOnline,backendAbort,backendGeneration=0,nearWanted=0,midWanted=0,currentTalk=null;
 const snapshot=()=>({status,relationshipStatus,records,profiles,states,relationship,giftAvailable:false,contacts:npcContacts(records,relationship,profiles),stats:{...stats}});
 const notify=()=>{for(const fn of listeners)fn(snapshot());};
 const stats={data:0,pool:slots.length,visible:0,near:0,mid:0,updates:0,updateCpuMs:0,selectionCpuMs:0,cap,totalCap:base.total,unavailable:null};
 const talk=createNpcTalkView({onClose:()=>{currentTalk=null;}});
 const offModal=game.ui?.registerModal?.({blocking:true,isOpen:()=>!!talk.root,close:()=>talk.close()});
 const identity=()=>v2NpcAccount(game);
 const bindingMatches=()=>identity()===currentAccount&&!!v2Online(game)===currentOnline;
 const now=()=>npcInstant(game,options),raining=()=>npcRain(game,options);
 const stateFor=record=>npcStateAt(record,anchors,paths,npcTime(game,options),{raining:raining(),shelter});
 const readRelationship=async generation=>{
  try{const result=await backend?.state({signal:backendAbort?.signal});if(disposed||generation!==backendGeneration||!bindingMatches())return;relationshipStatus=result?.ok?'ready':'unavailable';if(result?.ok)relationship=result.state;}
  catch{if(!disposed&&generation===backendGeneration&&bindingMatches())relationshipStatus='unavailable';}
  notify();
 };
 async function bindAccount(){
  const account=identity(),online=!!v2Online(game),generation=++backendGeneration;currentAccount=account;currentOnline=online;backendAbort?.abort();backend?.dispose?.();backendAbort=new AbortController();backend=null;relationship={npcs:{},completions:{}};recent.clear();talk.close();relationshipStatus='loading';
  try {
   if(online){
    backend=options.api??game.npc80Options?.api;
    const port=game.npc80Options?.http??options.http??game.npc80Http;
    if(!backend&&typeof port?.request==='function'){
     const call=async(method,path,body)=>{
      const result=await port.request({method,path,...(body?{body}:{}),signal:backendAbort.signal,expectedAccount:account});
      if(identity()!==account||!!v2Online(game)!==online||generation!==backendGeneration||backendAbort.signal.aborted)return {ok:false,code:'ACCOUNT_CHANGED'};
      return result?.data??result;
     };
     backend={state:()=>call('GET','/v1/npc'),talk:i=>call('POST','/v1/npc/talk',i),gift:i=>call('POST','/v1/npc/gift',i)};
    }
    if(!backend)throw Error('NPC_HTTP_PORT_UNAVAILABLE');
   }
   else {
    const [{initSolo},{createNpcSolo}]=await Promise.all([import('../v2/solo/index.js'),import('../v2/solo/npc.js')]);
    const store=game.npc80Options?.store??options.store;
    const shared=store?{ok:true,store}:await initSolo({registry:game.v2?.init?.(game)});
    if(!shared.ok)throw Error('SOLO_STORE_UNAVAILABLE');
    if(disposed||generation!==backendGeneration||!bindingMatches())return;
    backend=createNpcSolo({store:shared.store,records,anchors,paths,shelter,accountId:account??'solo',now,position:()=>game.pState.pos,weather:raining});
   }
   if(disposed||generation!==backendGeneration||!bindingMatches())return;
   await readRelationship(generation);
  }catch{if(disposed||generation!==backendGeneration||!bindingMatches())return;relationshipStatus='unavailable';notify();}
 }
 const updateLine=(record,kind='smalltalk')=>{
  const profile=profiles[record.row-1],time=npcTime(game,options),points=relationship.npcs?.[record.id]?.points??0,level=relLevel(points),flags=unlocks(level);
  const lastJob=typeof options.lastJob==='function'?options.lastJob():game.lastJob;
  const line=selectNpc80Line(profile,{hour:time.hourFloat,weather:raining()?'rain':game.weather?.current?.state??'clear',kind:lastJob&&flags.usesName?'after_job':kind,after:lastJob,level,recent:recent.get(record.id)??[],seed:time.day});
  if(line.history)recent.set(record.id,line.history);
  if(line.fallbackReason)stats.textFallbacks=(stats.textFallbacks??0)+1;
  talk.show({record,line,level,state:stateFor(record),usesName:flags.usesName,playerName:game.net?.hudIdentity?.().playerName??game.playerName,lastJob,giftAvailable:false,onNext:()=>updateLine(record)});
 };
 async function openTalk(record){
  if(disposed||status!=='ready'||!stateFor(record).talkable)return;
  if(!bindingMatches())await bindAccount();
  if(disposed||!bindingMatches()||status!=='ready'||!stateFor(record).talkable)return;
  currentTalk=record.id;updateLine(record,'greet');
  // Text remains available if a missing authority/storage adapter refuses a gain.
  const generation=backendGeneration,requestId=globalThis.crypto?.randomUUID?.();
  if(!requestId||!backend?.talk)return;
  try {await backend.talk({npcId:record.id,requestId},{signal:backendAbort?.signal});if(disposed||generation!==backendGeneration||!bindingMatches())return;await readRelationship(generation);if(currentTalk===record.id&&bindingMatches())updateLine(record,'rel');}catch{if(!disposed&&generation===backendGeneration&&bindingMatches()){relationshipStatus='unavailable';notify();}}
 }
 const offInteraction=addInteraction((pos,ctx)=>{
  if(disposed||ctx!==game||status!=='ready'||game.pState.mounted)return [];
  let best=null,distance=4;
  for(let i=0;i<records.length;i++){const s=states[i];if(!s?.talkable)continue;const d=Math.hypot(s.x-pos.x,s.z-pos.z);if(d<=distance){distance=d;best=records[i];}}
  const result=best?[{kind:'npc80',label:'E · '+best.name.vi,d:Math.max(0,distance-1e-6),run:()=>openTalk(best)}]:[];
  // Fixed quest targets remain at their server-authored locations. This notice
  // action only emits the existing talk observation; quest3 still validates it.
  for(const entry of questEntries){
   const id=legacyNpcId(entry.id,records);if(!id)continue;
   const d=Math.hypot(pos.x-entry.x,pos.z-entry.z);if(d>4)continue;
   result.push({kind:'npc80-board',label:'E · Bảng tin / Notice board',d:d+.001,run:()=>{
    const record=records.find(r=>r.id===id);emit('questTalk',{...entry,id:entry.id});
    const line={vi:record.offHoursSign.vi,en:record.offHoursSign.en};talk.show({record,line,state:stateFor(record),onNext:()=>openTalk(record)});
   }});
  }
  return result;
 });
 function reserve(){
  const b=game.npc4?.budget;if(!b)return;
  b.total=base.total-nearWanted-midWanted;b.near=base.near-nearWanted;b.mid=base.mid-midWanted;
 }
 function update(dt,time){
  if(disposed||status!=='ready')return;
  const instant=now(),tick=options.monotonic?.()??performance.now();
  if(!bindingMatches())void bindAccount();
  if(tick-lastUpdate>=250||instant<lastInstant){
   const begin=performance.now(),t=npcTime(game,options),rain=raining();lastUpdate=tick;lastInstant=instant;working.length=0;
   const pos=game.camera?.position??game.pState.pos;
   for(let i=0;i<records.length;i++){
    const r=records[i],s=npcStateAt(r,anchors,paths,t,{raining:rain,shelter});states[i]=s;
    if(s.ok===false||s.activity==='sleep')continue;
    const distance=Math.hypot(s.x-pos.x,s.z-pos.z),lod=chooseLOD(distance,null,game.tier??0);
    if(lod==='near'||lod==='mid')working.push({record:r,state:s,distance,lod});
   }
   working.sort((a,b)=>a.distance-b.distance||a.record.row-b.record.row);nearWanted=0;midWanted=0;let n=0;
   for(const candidate of working){
    let lod=candidate.lod;
    if(lod==='near'&&nearWanted>=base.near)lod='mid';
    if(lod==='mid'&&midWanted>=base.mid)continue;
    if(n>=cap)break;const slot=slots[n++];
    if(lod==='near')nearWanted++;else midWanted++;
    if(slot.npc80Record!==candidate.record){
     slot.npc80Record=candidate.record;const old=slot.sprite,ns=world.makeTextSprite(candidate.record.name.vi,{color:'#bfe8ff',size:31});ns.scale.set(3.6,.9,1);scene.remove(old);old.material?.map?.dispose();old.material?.dispose();scene.add(ns);slot.sprite=ns;
    }
    slot.npc80State=candidate.state;slot.npc80Lod=lod;
    Object.assign(slot.data,{id:candidate.record.id,npc80:true,active:false,quest3:false,name:candidate.record.name,x:candidate.state.x,z:candidate.state.z,face:candidate.state.face,storySceneHidden:true});
    slot.data.storyAnchor.x=candidate.state.x;slot.data.storyAnchor.z=candidate.state.z;
   }
   for(let i=n;i<slots.length;i++){slots[i].npc80Record=null;slots[i].rig.group.visible=false;slots[i].sprite.visible=false;slots[i].data.storySceneHidden=true;bridge?.hide(slots[i]);}
   reserve();stats.updates++;stats.data=records.length;stats.updateCpuMs=performance.now()-begin;notify();
   for(const notice of noticeBoards){const record=records.find(r=>r.id===notice.id);notice.sprite.visible=record?stateFor(record).offHours:false;}
  }
  // NPC4 owns its anonymous crowd. Its public mutable budget reserves the
  // neutral pool's LOD/total share; the old named refs remain hidden in NPC4.
  const n4=game.npc4?.isEnabled?.()?game.npc4.stats():{near:0,mid:0};let near=0,mid=0;
  const availableNear=Math.max(0,base.near-(n4.near??0)-(n4.trafficWalkNear??0)),availableMid=Math.max(0,base.mid-(n4.mid??0)-(n4.trafficWalkMid??0));
  const availableTotal=Math.max(0,base.total-(n4.active??n4.total??0));
  const frameTime=npcTime(game,options),frameRain=raining();
  for(const slot of slots){
   if(!slot.npc80Record)continue;
   let lod=slot.npc80Lod;if(lod==='near'&&near>=availableNear)lod='mid';
   const visible=near+mid<availableTotal&&(lod==='near'?near<availableNear:mid<availableMid);
   slot.rig.group.visible=visible;slot.sprite.visible=visible;
   if(!visible){bridge?.hide(slot);continue;}
   const s=npcStateAt(slot.npc80Record,anchors,paths,frameTime,{raining:frameRain,shelter});
   if(s.ok===false){slot.rig.group.visible=false;slot.sprite.visible=false;bridge?.hide(slot);continue;}
   if(lod==='near')near++;else mid++;
   walkNpc(slot,s,world,dt,time);slot.sprite.visible=slot.npc80Lod==='near';
   bridge?.frame(slot,s,lod,dt,time,{talking:currentTalk===slot.npc80Record.id});
  }
  bridge?.endFrame(slots);
  stats.visible=near+mid;stats.near=near;stats.mid=mid;stats.selectionCpuMs=performance.now()-tick;
 }
 async function readNpcContent(){
   const read=async f=>{const res=await (options.fetch??globalThis.fetch)(new URL('../../'+f,import.meta.url),{signal:abort.signal});if(!res.ok)throw Error('NPC80_CONTENT_UNAVAILABLE');return res.json();};
   const [index,a,p,events,world_v2]=await Promise.all([read('content/v2/npc_index.json'),read('content/v2/npc80/anchors.json'),read('content/v2/npc80/paths.json'),read('content/v2/events.json'),read('content/v2/world_v2.json')]);
   const author=await Promise.all(index.rows.map(row=>read(row.interimFile)));
   const converted=author.map((profile,i)=>fromInterim(profile,index.rows[i]));
   if(converted.length!==80||converted.some(r=>r.error))throw Error('NPC80_CONVERSION_UNAVAILABLE');
   return {npc:{records:converted,profiles:author,anchors:a,paths:p},tables:{events,world_v2}};
 }
 const ready=(async()=>{
  try {
   const {npc,tables}=await (options.loadNpcContent?.()??readNpcContent());
   if(disposed)return;
   records=npc.records.slice();profiles=npc.profiles.slice();anchors=npc.anchors;paths=npc.paths;
   shelter=createStreetShelter(tables);status='ready';
   if(npcm){
    void Promise.resolve().then(()=> (options.npcmImport??(()=>import('./npcm_bridge.js')))()).then(m=>{
     if(disposed)return;const created=m.createNpcmBridge({game,scene,slots,options});bridge=created;
     return Promise.resolve(created.ready).catch(()=>{created.dispose();if(bridge===created)bridge=null;});
    }).catch(()=>{bridge?.dispose();bridge=null;});
   }
   for(const entry of questEntries){
    const id=legacyNpcId(entry.id,records);if(!id||!Number.isFinite(entry.x)||!Number.isFinite(entry.z))continue;
    const sprite=world.makeTextSprite('Bảng tin / Notice board',{color:'#ffe0a0',size:31});sprite.scale.set(6,1.5,1);
    sprite.position.set(entry.x,world.footSurfaceY(entry.x,entry.z,world.groundHeight(entry.x,entry.z))+2,entry.z);sprite.visible=false;scene.add(sprite);noticeBoards.push({id,sprite});
   }
   await bindAccount();update(0,0);notify();
  }catch(error){if(disposed)return;status='unavailable';stats.unavailable=error.name==='AbortError'?'aborted':error.message;notify();}
 })();
 const service={ready,snapshot,update,rebind:()=>status==='ready'?bindAccount():undefined,refresh:()=>readRelationship(backendGeneration),subscribe(fn){listeners.add(fn);fn(snapshot());return ()=>listeners.delete(fn);},
  resolveLegacy:id=>legacyNpcId(id,records),removed:REMOVED_NPC80,streetShelter:()=>status==='ready'?shelter:undefined,
  dispose(){if(disposed)return;disposed=true;bridge?.dispose();abort.abort();backendAbort?.abort();backendGeneration++;offInteraction();offModal?.();talk.dispose();backend?.dispose?.();listeners.clear();const b=game.npc4?.budget;if(b){b.total=base.total;b.near=base.near;b.mid=base.mid;}for(const slot of slots)disposeSlot(slot,scene);for(const {sprite}of noticeBoards){scene.remove(sprite);sprite.material?.map?.dispose();sprite.material?.dispose();}noticeBoards.length=0;status='disposed';},
 };
 game.npc80=service;return Object.freeze(service);
}
