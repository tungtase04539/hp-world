import fs from 'node:fs/promises';
import {createV2Registry} from '../../../../js/v2/registry.js';

export function fixture() {
  let online=false, account=null, starts=0, stops=0, npcStops=0;
  const listeners=new Set(),timers=new Set(),events=new EventTarget(),requests=[];
  const registry=createV2Registry();
  const game={v2:{search:'?v2=1',getV2Enabled:()=>true},scene:{isScene:true},camera:{isCamera:true},renderer:{},tier:1,
    pState:{pos:{x:0,z:0}},ui:{},surfaceY:()=>0,
    npc80:{slots:[{assigned:true}],dispose(){npcStops++;this.slots[0].assigned=false;}},
    net:{get online(){return online;},economyAccountId:()=>account,hudIdentity:()=>({playerId:account??'device-character'}),cfg:{http:'http://127.0.0.1:1',origin:'http://127.0.0.1:1'},
      social:{on(name,fn){if(name==='enabled')listeners.add(fn);return()=>listeners.delete(fn);}}}};
  registry.init(game);
  game.v2.solo=registry.solo;
  game.soOptions={setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn),import:false};
  const deps={registry,eventTarget:events,storage:null,warn(){},
    fetch:async url=>{
      if(String(url).startsWith('http:')){requests.push(new URL(url).pathname);return Response.json({ok:true,places:[],entries:{},needs:{},state:{npcs:{},completions:{}}});}
      return new Response(await fs.readFile(new URL(url)));
    },
    ports:{session:{get account(){return {id:account};},accessToken:async()=>({token:'fixture-only'})}},
    setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn),
    startWorld:async()=>{starts++;return {enabled:true,dispose(){stops++;}};},
    mountNeeds:()=>({refresh(){},update(){},dispose(){}}),installSpecial:()=>({setLotStates(){},dispose(){}}),installVehicles:()=>null};
  return {game,deps,registry,events,requests,timers,
    mode(value,id=null,{emit=true}={}){online=value==='online';account=id;if(emit)for(const fn of [...listeners])fn();},
    counts:()=>({starts,stops,npcStops}),close(){events.dispatchEvent(new Event('hp-game-teardown'));}};
}
