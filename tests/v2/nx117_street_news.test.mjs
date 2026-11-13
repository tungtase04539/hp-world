import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withTestDOM} from '../../tools/qa/i1d_test_support.mjs';
import {read,records,content} from './fixtures/g12_content.mjs';
import {startNpc80} from '../../js/npc80/index.js';
import * as gamehooks from '../../js/gamehooks.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameHourFloat} from '../../js/shared/v2/clock.js';
import {streetScheduleForDay} from '../../js/shared/v2/world/street.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';

const tables=Object.fromEntries(['events','world_v2'].map(name=>[name,read('content/v2/'+name+'.json')]));
// An actual G15 occurrence, at an exactly representable game hour: two GAME
// hours away, not two real hours. Keep this regression runnable on dispatch.
const at=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*(2+18/24);
const record=records.find(r=>r.id==='npc.n21_chi_yen');
const occurrence=streetScheduleForDay(tables,'K3',2).find(e=>e.startHour===20);
const title=tables.events.rows.find(row=>row.id===occurrence.type).title;
const {anchors,paths}=content();

for(const points of [0,59,60,140,260])test(`NX117 real NPC caller, frame bus and default view at ${points} points`,()=>withTestDOM(async({doc})=>{
  assert.equal(record.zone,'K3');assert.equal(occurrence.startHour-gameHourFloat(at),2);
  const state=npcStateAt(record,anchors,paths,{day:2,hour:18,hourFloat:18},{raining:false});
  assert.equal(state.talkable,true);
  const game={tier:0,pState:{pos:{x:state.x,z:state.z}},camera:{position:{x:1e6,z:1e6}},
    weather:{current:{state:'clear',precipitation:0}},v2:{getV2Enabled:()=>true},
    net:{online:true,cfg:{v2:true},economyAccountId:()=> 'nx117-account',hudIdentity:()=>({playerName:'Người chơi'}),weatherClock:()=>({now:at})},
    i1Client:{current:()=>true,content:{tables}}};
  const service=startNpc80({game,npcs:[],questEntries:[],options:{
    api:{state:async()=>({ok:true,state:{npcs:{[record.id]:{points}},completions:{}}})},
    fetch:async url=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL(url),'utf8'))}),
  }});
  try{
    await service.ready;assert.equal(service.snapshot().status,'ready');
    const interaction=gamehooks.interactions(game.pState.pos,game).find(i=>i.kind==='npc80');
    assert.ok(interaction);await interaction.run();
    const root=doc.querySelector('[data-npc80-talk]');assert.ok(root);
    assert.equal(root.dataset.npcId,record.id,'unmodified index.js must choose the intended K3 NPC');
    gamehooks.emit('frame',.016,1,game);
    const actual=root.textContent.includes(title.vi)?title.vi:null;
    assert.equal(actual,points>=60?title.vi:null,'authored future title must reach the existing talk consumer');
    assert.equal(root.textContent.includes(title.en),points>=60);
    assert.equal(root.querySelectorAll('button').length,2,'existing gift gate stays closed');
  }finally{service.dispose();service.dispose();}
}));
