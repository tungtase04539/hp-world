import fs from 'node:fs';
import * as THREE from 'three';
import {createI1Content} from '../../../../js/v2/integration/ports.js';
import {prepareI1JobTables,createI1ClientJobs} from '../../../../js/v2/integration/jobs.js';
import {createLocalSoloStore} from '../../../../js/v2/solo/store.js';
import {createSoloWallet} from '../../../../js/v2/solo/wallet.js';
import {createSoloNeeds} from '../../../../js/v2/solo/needs.js';
import {startSo} from '../../../../js/v2/so_boot.js';
import {createV2Registry} from '../../../../js/v2/registry.js';
import {loadGameClock} from '../../../../js/game_time.js';
import {npcStateAt} from '../../../../js/shared/v2/npc_schedule.js';
import {gameTime,gameHourFloat,V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../../../js/shared/v2/clock.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../../../js/weather.js';
import {seededRandom} from '../../harness.mjs';

let cached,sequence=0;
export async function realContent(){
 await loadGameClock('?v2=1');
 return cached??=(async()=>{
  const content=createI1Content({fetch:async url=>new Response(fs.readFileSync(url,'utf8'))});
  const preflight=await content.preflight();
  return {content,preflight,prepared:await prepareI1JobTables(preflight.tables,content,preflight.soContent)};
 })();
}
export function memoryStorage(initial={}){
 const data=new Map(Object.entries(initial).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]));
 let denied=false;
 return {data,writes:[],getItem:k=>data.get(k)??null,
  setItem(k,v){if(denied)throw Error('quota');this.writes.push(k);data.set(k,String(v));},
  removeItem:k=>data.delete(k),deny(value=true){denied=value;}};
}
export async function setup({doc,storage=memoryStorage(),foodId='tra_da',control={},flag=true,online=false,jobOptions={},atMs}={}){
 const {content,preflight,prepared}=await realContent();
 const raw=createLocalSoloStore({storage});
 let depth=0,current=true,txSerial=0,txId=null,at=atMs??Math.round(V2_CLOCK_EPOCH_MS+16*GAME_DAY_S*1000/24);
 const calls=[];
 const store={get(k){const v=raw.get(k);calls.push({op:'get',key:k,depth,txId});return control.get?control.get(k,v):v;},
  set(k,v){calls.push({op:'set',key:k,depth,txId,value:structuredClone(v)});control.beforeSet?.(k,v);const r=raw.set(k,v);return control.set?control.set(k,v,r):r;},
  tx(fn){const previous=txId,own=++txSerial,start=calls.length;txId=own;
   try{const result=raw.tx(()=>{depth++;try{const r=fn(store);control.beforeCommit?.(r);return r;}finally{depth--;}});
    control.afterCommit?.(result,calls.slice(start).filter(c=>c.op==='set'));return result;
   }finally{txId=previous;}},status:raw.status};
 const now=()=>at,events=doc?.defaultView??new EventTarget(),modals=new Set();
 if(doc)doc.defaultView.CustomEvent=class extends Event{constructor(type,init={}){super(type,init);this.detail=init.detail;}};
 const game={v2:{getV2Enabled:()=>flag},net:{online},pState:{pos:{x:0,y:0,z:0}},tier:0,
  dayNight:{mode:'pho'},scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(60,16/9,.1,6000),renderer:{info:{render:{calls:0,triangles:0}}},
  ui:{registerModal(m){modals.add(m);return ()=>modals.delete(m);},isAnyModalOpen:()=>[...modals].some(m=>m.isOpen())}};
 const wallet=createSoloWallet({store,tables:prepared.tables,now});
 const needs=createSoloNeeds({store,tables:prepared.tables,now});
 const solo={store,wallet,adapters:{needs},current:()=>current};
 game.soOptions={store,storage,now,registry:createV2Registry().init({v2:{buildFlag:true}}),
  content:preflight.soContent,eventTarget:events,overlay:false,setInterval:()=>1,clearInterval(){},identity:()=>online?'fixture-account':'solo'};
 const so=startSo(game);await so.ready;
 const jobs=await createI1ClientJobs(game,{prepared,content,solo:online?null:solo,so,now,rng:seededRandom(28+sequence++),
  ports:online?{account:'fixture-account',current:()=>current,request:async()=>({ok:false,error:'unavailable'})}:undefined,...jobOptions});
 game.jobs4=jobs;if(jobs.foodLearning)await jobs.foodLearning.ready;
 const weather=createWeatherSchedule(weatherScheduleOptions(false,'pho'));
 const raining=t=>['drizzle','showers','thunderstorm'].includes(weather.sample(t).state);
 const npcAt=(id,t=at,wet=raining(t))=>npcStateAt(preflight.npc.records.find(r=>r.id==='npc.'+id),preflight.npc.anchors,preflight.npc.paths,{...gameTime(t),hourFloat:gameHourFloat(t)},{raining:wet});
 function place(id,{after=at,wet}={}){
  const record=preflight.npc.records.find(r=>r.id==='npc.'+id);
  const day=Math.floor((after-V2_CLOCK_EPOCH_MS)/(GAME_DAY_S*1000));
  for(let d=day;d<day+10;d++)for(const block of record.schedule){
   if(block.activity!=='work')continue;
   const t=Math.max(after,Math.round(V2_CLOCK_EPOCH_MS+(d+(block.from+block.to)/48)*GAME_DAY_S*1000));
   const end=V2_CLOCK_EPOCH_MS+(d+block.to/24)*GAME_DAY_S*1000;
   if(t+160000>=end)continue;
   const state=npcAt(id,t,wet??raining(t));
   if(state.atWork&&state.talkable&&!state.moving){at=t;Object.assign(game.pState.pos,{x:state.x,z:state.z});return state;}
  }
  throw Error('fixture_work_unavailable:'+id);
 }
 const food=prepared.catalog.byFood[foodId];place(food.seller??food.teacher);
 return {game,jobs,so,solo,store,raw,storage,needs,wallet,prepared,preflight,content,now,calls,food,foodId,modals,npcAt,raining,place,
  setTime(t){at=t;},advance(ms){at+=ms;},switchAccount(){current=false;game.net.online=!online;},
  dispose(){jobs.dispose();so.dispose();}};
}
