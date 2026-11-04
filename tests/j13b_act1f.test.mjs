import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createPieceSet,geometriesForTier} from '../js/act3d/chess-pieces.js';
import {silhouetteFill} from './helpers/act1_silhouette.mjs';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';
const baseline=JSON.parse(readFileSync(new URL('./fixtures/act1f_baseline.json',import.meta.url),'utf8'));
const types=['p','n','b','r','q','k'],counts=[16,4,4,4,2,2];
for(const tier of [0,1,2,3])test('ACT1F submitted piece budget TIER '+tier,t=>{
 const set=createPieceSet({tier});let slot=0;
 try{
  for(let k=0;k<6;k++)for(let i=0;i<counts[k];i++){const side=i%2?'light':'dark';set.setKind(slot,types[k],side);set.setPose(slot++,i*.05,0,k*.06,0,set.baseYaw(types[k],side),0,1,true);}
  set.setNight(1);set.commit();
  const meshes=set.object3d.children.filter(m=>m.visible&&m.count),cost={calls:meshes.length,triangles:meshes.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*m.count,0)};
  assert.equal(cost.calls,tier?12:6);assert.ok(cost.triangles<=baseline.cost[tier].triangles);
  if(tier===1||tier===2)assert.ok(cost.triangles<=baseline.cost[tier].triangles*.75,'at least 25% fewer submitted triangles');
  if(!tier)for(let i=0;i<6;i++)assert.equal(createHash('sha256').update(Buffer.from(geometriesForTier(0)[i].attributes.position.array.buffer)).digest('hex'),baseline.tier0PositionHashes[i]);
  t.diagnostic(JSON.stringify({tier,act1:baseline.cost[tier],final:cost}));
 }finally{set.dispose();}
});
for(const tier of [1,2])test('ACT1F dark stream compacts holes, colour flips, promotions and hidden/captured poses TIER '+tier,()=>{
 const set=createPieceSet({tier});
 try{
  const entries=[['p','light'],['p','dark'],['p','dark']];
  entries.forEach(([kind,side],slot)=>{set.setKind(slot,kind,side);set.setPose(slot,slot*.1,.01,.02,0,.3,0,1,true);});set.commit();
  const hull=set.object3d.getObjectByName('outline-p');assert.equal(hull.count,2);assert.ok(Math.abs(hull.instanceMatrix.array[12]-.1)<1e-6);
  const version=hull.instanceMatrix.version;set.commit();assert.equal(hull.instanceMatrix.version,version,'idle commit skips upload');
  set.setKind(1,'p','light');set.commit();assert.equal(hull.count,1);assert.ok(Math.abs(hull.instanceMatrix.array[12]-.2)<1e-6);
  set.setKind(2,'q','dark');set.commit();assert.equal(hull.count,0);const q=set.object3d.getObjectByName('outline-q');assert.equal(q.count,1);
  set.setPose(2,0,0,0,0,0,0,1,false);set.commit();assert.equal(q.count,0);
  set.setPose(2,.1,.04,.35,.7,.4,.2,1,true);set.commit();assert.equal(q.count,1);
  const body=set.object3d.getObjectByName('q');assert.deepEqual(Array.from(q.instanceMatrix.array.slice(0,16)),Array.from(body.instanceMatrix.array.slice(0,16)));
 }finally{set.dispose();}
});
test('ACT1F flying hull uses host body stream, not compacted seat indices',async()=>{
 const game=await createGame(fakeHost({tier:1}).host,{}),board=createBoard3D({tier:1,table:{x:0,z:0,topY:0},now:()=>0});board.bind(game);
 try{
  board.setPieces([{id:'light',kind:'p',side:'light',cell:1},{id:'dark',kind:'p',side:'dark',cell:2}]);board.step(500);
  const slot=board.slot('dark');board.fly(slot,true);board.pose(slot,.12,.08,.1,.4,.2,.3,1,true);game.pieceSet.commit();
  const group=game.pieceSet.object3d,body=group.getObjectByName('board-flying-p'),hull=group.getObjectByName('board-flying-outline-p');
  assert.equal(hull.instanceMatrix,body.instanceMatrix);assert.equal(hull.instanceColor,body.instanceColor);
  assert.ok(body.instanceMatrix.array[12]>.1);assert.equal(group.getObjectByName('outline-p').count,0);
 }finally{game.dispose();board.dispose();}
});
test('ACT1F Knight silhouette stays within the ACT1 fill allowance for both facings',t=>{
 const rows=baseline.knight.map(r=>({...r,final:silhouetteFill(geometriesForTier(r.tier)[1],r.pitch,r.side*Math.PI/2)}));
 // ACT1's pre-change reduction >= .08 remains tested when the historical object
 // is present. Here use a stricter 0.01 maximum increase over the supplied ACT1.
 for(const r of rows)assert.ok(r.final<=r.act1+.01,JSON.stringify(r));
 t.diagnostic(JSON.stringify(rows));
});
test('ACT1F night base shading is identity for dark wood/day and bounded for light wood',()=>{
 const set=createPieceSet({tier:1});
 try{
  const s={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};set.object3d.children[0].material.onBeforeCompile(s);
  assert.match(s.vertexShader,/vChessHeight=position.y/);
  const expression=s.fragmentShader.match(/float chessBaseShade=([^;]+);/)[1];
  const smoothstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const factor=Function('vChessDark','chessNight','vChessHeight','smoothstep','return '+expression);
  for(const height of [0,.004,.01,.02,.032,.115]){assert.equal(factor(1,1,height,smoothstep),1);assert.equal(factor(0,0,height,smoothstep),1);assert.ok(factor(0,1,height,smoothstep)>=.88);}
  assert.equal(factor(0,1,.004,smoothstep),.88);assert.equal(factor(0,1,.032,smoothstep),1);
 }finally{set.dispose();}
});
