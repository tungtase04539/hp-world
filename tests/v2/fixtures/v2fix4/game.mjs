import fs from 'node:fs';
import {fixture} from '../v2fix1/game.mjs';
import {createQuest3Solo} from '../../../../js/quest3_solo.js';
import {createSoloOrigin} from '../../../../js/v2/solo/origin.js';
import {whenV2Ready} from '../../../../js/v2/registry.js';

export function registrationFixture(account='solo',{storage=null}={}){
  const f=fixture();let hud=account,resets=0,rebinds=0;
  f.game.v2.search='?v2=1';
  f.deps.storage=storage;
  f.game.net.hudIdentity=()=>({playerId:hud});
  f.game.npc80.rebind=()=>{rebinds++;};
  f.deps.registry={...f.registry,resetSolo(){resets++;f.registry.resetSolo();}};
  f.game.v2.whenV2Ready=whenV2Ready;
  const read=name=>JSON.parse(fs.readFileSync(new URL('../../../../content/v2/'+name+'.json',import.meta.url)));
  const quest=createQuest3Solo({storage});
  const origin=createSoloOrigin({getState:()=>quest.state,save:quest.save,
    tables:{origins:read('origin/origins'),economy:read('economy'),jobs:read('jobs')},registry:f.registry});
  quest.useV2(origin);f.game.v2Origin=origin;
  return {...f,setHud(value){hud=value;},join(id='guest-x',{declared=false,emit=true}={}){
    f.game.net.cfg.v2=declared;f.mode('online',id,{emit});
  },generationCounts:()=>({...f.counts(),resets,rebinds})};
}
