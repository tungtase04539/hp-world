// P-y is proof-only: run existing production retirement and instance writing.
// NPC4's complete walker consumer is sliced unchanged; only model allocation
// is replaced with a recording sink, after the real eligibility filter.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {setTrafficClock} from '../../js/traffic_rules.js';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {site,approach,walker} from './traffic_cd12e_fixture.mjs';
import {MODE,SFLAG,STATE_HZ_MOVING,STATE_HZ_IDLE,wireKindOf} from '../../js/shared/constants.js';
import {packState} from '../../js/shared/quant.js';
import {attentionFlag} from '../../js/shared/nq_attention.js'; // FBSALUTE: sendState ORs the salute bit (closure state lastSalute)
import {Writer,encodeState,decodeC2S} from '../../js/shared/codec.js';

function npcConsumer(){
  const code=fs.readFileSync(new URL('../../js/npc4.js',import.meta.url),'utf8');
  const start=code.indexOf('  function updateTrafficWalkers('),end=code.indexOf('\n  function update(',start);
  assert.ok(start>0&&end>start);
  const rendered=[],released=[],actors=new Map();
  const context={enabled:true,walkerReserve:10,trafficWalkers:actors,roles:[{base:'P1'}],
    tier:1,budget:{near:10,mid:10,far:10},stats:{near:0,mid:0,far:0,total:0},root:{},sessionFallback:false,
    chooseLOD:()=> 'near',renderMeshyActor:a=>{rendered.push({id:a.id,x:a.x,y:a.y,z:a.z});return true;},
    releaseActor:a=>released.push(a.id)};
  const consume=new Function(...Object.keys(context),code.slice(start,end)+'\nreturn updateTrafficWalkers;')(...Object.values(context));
  return {actors,rendered,released,consume};
}

test('P-y: real dormant update writes no instance or NPC4 actor; cap recycling restores finite height',()=>{
  const {net}=setup();let blocked=false,now=10;
  const scene=new Scene(),t=createTraffic(scene,{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net},
    {footprints:{blocked:()=>blocked}});
  const player={x:-211,z:116,y:100},camera={position:{x:-211,y:8,z:128}};
  const npc=npcConsumer();setTrafficClock(()=>now*1000);
  try{
    t.update(.05,now,player);t.setWalkCap(1);
    const a=t.agents.find(a=>a.type==='walk');assert.ok(a);
    const id=a.audioId,group=a.grp,j=site(t.junctionControl,-211,116);
    const {ref,c}=approach(t.graph,t.junctionControl,j,37859174,1.7691);
    Object.assign(a,walker(t.graph,ref,c),{audioId:id,grp:group,retire:undefined,prev:null,lim:1.1,kill:false});
    t.update(.05,now,player);
    assert.equal(a.retire.since,now);assert.equal(a.retire.anchor,null);
    assert.equal(group.mesh.count,1,'the same real instance batch draws the live walker');
    assert.ok(Number.isFinite(a.y));npc.consume(t.agents,camera,.05,now,player);
    assert.equal(npc.actors.has(a),true);assert.equal(npc.rendered.length,1);
    now=70.05;t.update(.05,now,player);
    assert.ok(a.retire.anchor,'real stepAgent/stepCrossing reached retirement');
    blocked=true;now+=.05;t.update(.05,now,player);blocked=false;
    assert.equal(a.retire.end,-1);assert.equal(a.y,undefined);
    assert.equal(Number.isNaN(a.y),false,'undefined is the established recompute sentinel, not numerical NaN');
    const anchor={...a.retire.anchor},startWrites=npc.rendered.length;
    for(let i=0;i<6;i++){
      now+=.05;t.update(.05,now,player);npc.consume(t.agents,camera,.05,now,player);
      assert.equal(group.mesh.count,0,'all three rotating instance buffers remain inactive');
      assert.equal(group.n,0);assert.equal(a.y,undefined);
      const drawnVehicles=scene.children.filter(m=>m.name.startsWith('traffic_')&&m.name!=='traffic_shadow'&&!m.name.startsWith('traffic_walk')).reduce((n,m)=>n+m.count,0);
      assert.equal(scene.getObjectByName('traffic_shadow').count,drawnVehicles,'dormant walker contributes no contact shadow');
      assert.equal(npc.actors.has(a),false);assert.equal(npc.rendered.length,startWrites);
      assert.deepEqual(a.retire.anchor,anchor);assert.ok(t.agents.includes(a));
    }
    assert.ok(npc.released.includes(`traffic:${id}`),'the previously visible NPC4 actor is actually released');
    t.setWalkCap(0);assert.equal(t.agents.includes(a),false);assert.equal(group.list.includes(a),false);
    t.setWalkCap(1);
    for(let i=0;i<40&&!t.agents.some(b=>b.type==='walk');i++){now+=.05;t.update(.05,now,player);}
    now+=.05;t.update(.05,now,player);
    const replacement=t.agents.find(b=>b.type==='walk');assert.ok(replacement);
    assert.notEqual(replacement,a);assert.notEqual(replacement.audioId,id);
    assert.equal(replacement.retire,undefined);assert.ok(Number.isFinite(replacement.y));
    assert.equal(replacement.grp.mesh.count,1);
    npc.consume(t.agents,{position:replacement},.05,now,replacement);assert.equal(npc.actors.has(replacement),true);
    assert.ok(npc.rendered.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));
  }finally{setTrafficClock(()=>Date.now());}
});

test('P-y: NPC4 finite-y filter rejects the sentinel before reading a dormant position',()=>{
  const npc=npcConsumer();let reads=0;
  const dormant={type:'walk',y:undefined,get x(){reads++;throw Error('dormant x consumed');},get z(){reads++;throw Error('dormant z consumed');}};
  npc.consume([dormant],{position:{x:0,z:0}},.05,0,{x:0,z:0});
  assert.equal(reads,0);assert.equal(npc.actors.size,0);assert.equal(npc.rendered.length,0);
});

test('P-y: actual outgoing STATE producer serializes only the player or mounted-player pose',()=>{
  const code=fs.readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
  const start=code.indexOf('  function curMode()'),end=code.indexOf('\n  // ---',code.indexOf('  function sendState(',start));
  assert.ok(start>0&&end>start);
  const posted=[],wire=[],G={pState:{pos:{x:11,y:2,z:17},yaw:.4,onGround:true},vehicles:[],sharedCount:0,
    get traffic(){throw Error('local traffic was read by outgoing STATE');}};
  const context={G,MODE,SFLAG,deps:{input:{input:{run:false,forward:0,right:0}}},
    ui:{},chat:null,packState,wireKindOf,attentionFlag,
    wpost:value=>{posted.push(JSON.parse(JSON.stringify(value)));wire.push(decodeC2S(encodeState(new Writer(),value.s)));},tel:{inc(){}},
    STATE_HZ_MOVING,STATE_HZ_IDLE};
  const send=new Function(...Object.keys(context),
    'let seq=0,vx=0,vz=0,corrEpoch=0,lastSentAt=0,lastMode=0,nextStateAt=0,lastSalute=false;\n'+code.slice(start,end)+'\nreturn sendState;')(...Object.values(context));
  send(1000);assert.deepEqual([posted[0].s.x,posted[0].s.y,posted[0].s.z],[11,2,17]);
  G.pState.mounted={type:'bike',pos:{x:23,y:3,z:29},heading:.8};
  send(1100);assert.deepEqual([posted[1].s.x,posted[1].s.y,posted[1].s.z],[23,3,29]);
  assert.ok(posted.every(v=>[v.s.x,v.s.y,v.s.z].every(Number.isFinite)));
  assert.ok(posted.every(v=>!('agents' in v.s)&&!('traffic' in v.s)));
  assert.equal(wire.length,2);assert.ok(wire.every(v=>v&&[v.x,v.y,v.z].every(Number.isFinite)));
});
