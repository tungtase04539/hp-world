import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {loadTables} from '../../harness.mjs';
import {createFoodCatalog} from '../../../../js/shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../../../js/shared/v2/jobs/food/index.js';
import {buildSoCatalog} from '../../../../js/shared/v2/so16/catalog.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S,gameHourFloat,gameTime} from '../../../../js/shared/v2/clock.js';
import {npcStateAt} from '../../../../js/shared/v2/npc_schedule.js';
import {createLocalSoloStore} from '../../../../js/v2/solo/store.js';
import {createSoloSo} from '../../../../js/v2/solo/so.js';
import {createSoloNeeds} from '../../../../js/v2/solo/needs.js';
import {records,content} from '../g12_content.mjs';
import {solution} from '../../g4f_fixtures.test.mjs';

const read=path=>JSON.parse(fs.readFileSync(new URL('../../../../'+path,import.meta.url),'utf8'));

export function memoryStorage(initial={}){
  const data=new Map(Object.entries(initial).map(([key,value])=>[key,typeof value==='string'?value:JSON.stringify(value)]));
  let denied=false;
  return {data,writes:[],getItem(key){return data.get(key)??null;},setItem(key,value){if(denied)throw Error('storage_denied');this.writes.push(key);data.set(key,value);},deny(){denied=true;}};
}

// Exercise actual serialized G0 bytes across independent storage/store handles,
// without a browser or a replacement implementation of SoloStore transactions.
export function fileStorage(directory){
  const file=key=>path.join(directory,createHash('sha256').update(key).digest('hex')+'.json');
  return {
    getItem(key){const target=file(key);return fs.existsSync(target)?fs.readFileSync(target,'utf8'):null;},
    setItem(key,value){fs.writeFileSync(file(key),value,'utf8');},
  };
}

// Wrap the real durable G0 store without replacing its transaction/savepoints.
// The real callback still runs inside base.tx; ports receive this exact q.
export function observeStore(base,control={}){
  const calls=[];let depth=0;
  const q={
    get(key){calls.push({op:'get',q,key,depth});const value=base.get(key);return control.get?control.get(key,value):value;},
    set(key,value){
      calls.push({op:'set',q,key,value:structuredClone(value),depth});
      const result=base.set(key,value);
      return control.set?control.set(key,value,result,q):result;
    },
    tx(fn){
      if(depth)throw Error('unexpected_nested_transaction');
      return base.tx(()=>{
        depth++;calls.push({op:'begin',q,depth});
        try{
          const result=fn(q);
          if(typeof result?.then==='function')throw Error('synchronous_transaction_required');
          control.beforeCommit?.(result,q);calls.push({op:'end',q,depth});return result;
        }finally{depth--;}
      });
    },
    status(){return control.status?control.status(base.status()):base.status();},
  };
  return {store:Object.freeze(q),calls};
}

export function npcAt(f,npcId,at=f.now(),raining=false){
  const record=f.npcs.find(row=>row.id===`npc.${npcId}`);
  return npcStateAt(record,f.anchors,f.paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining});
}

export function placeAtWork(f,npcId,{raining=false,after=f.now()}={}){
  const record=f.npcs.find(row=>row.id===`npc.${npcId}`),day=Math.floor((after-V2_CLOCK_EPOCH_MS)/(GAME_DAY_S*1000));
  for(let d=day;d<day+3;d++)for(const block of record.schedule){
    if(block.activity!=='work')continue;
    const at=Math.max(after,Math.round(V2_CLOCK_EPOCH_MS+(d+(block.from+block.to)/48)*GAME_DAY_S*1000));
    const end=V2_CLOCK_EPOCH_MS+(d+block.to/24)*GAME_DAY_S*1000;
    if(at+150000>=end)continue;
    const state=npcAt(f,npcId,at,raining);
    if(state.atWork&&state.talkable&&!state.moving){
      f.setNow(at);f.position.x=state.x;f.position.z=state.z;return state;
    }
  }
  throw Error('fixture_work_unavailable');
}

function soCatalog(){
  const get=name=>read(`content/v2/so16/${name}.json`);
  return buildSoCatalog({index:read('content/v2/so_index.json'),rows16:get('rows'),overlay:get('overlay'),missions:get('missions_src'),kites:get('kites_extra'),art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')}});
}

export function realFixture({foodId='banh_mi_que',storage=memoryStorage()}={}){
  const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','jobs_food','needs']);
  const tuning={...tables.jobs_food,talk:read('content/v2/jobs_food_talk.json')};
  const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('content/v2/so/am_thuc.json')});
  const plugins=createFoodPlugins({tables,catalog,tuning});
  const npcContent=content(),food=catalog.byFood[foodId];
  const at=Math.round(V2_CLOCK_EPOCH_MS+16*GAME_DAY_S*1000/24);
  const schedule=npcStateAt(records.find(row=>row.id===`npc.${food.seller??food.teacher}`),npcContent.anchors,npcContent.paths,
    {...gameTime(at),hourFloat:gameHourFloat(at)},{raining:false});
  if(schedule.ok===false)throw Error('fixture_npc_unavailable');
  const store=createLocalSoloStore({storage});
  let now=at,position={x:schedule.x,z:schedule.z};
  const time=()=>now, player=()=>({...position}), raining=()=>false;
  const catalog16=soCatalog();
  const so=createSoloSo({store,catalog:catalog16,now:time,position:player,hour:()=>gameHourFloat(now),
    weather:()=>({state:'clear',precipitation:0})});
  const needs=createSoloNeeds({store,tables,now:time});
  return {tables,tuning,catalog,plugins,npcs:records,anchors:npcContent.anchors,paths:npcContent.paths,
    catalog16,storage,store,so,needs,foodId,food,now:time,setNow(value){now=value;},
    advance(ms){now+=ms;},position,player,raining,solution};
}
