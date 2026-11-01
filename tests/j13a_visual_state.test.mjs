import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createXqPieces} from '../js/act3d/xq-pieces.js';
import {createChessFX} from '../js/act3d/chess-fx.js';
import {XQ_GRID} from '../js/act3d/xq-game.js';
import {autoRegisterInstances} from '../js/instcull.js';
import {initialBoard,side} from '../js/shared/xiangqi.js';
import {englishXqMove} from '../js/act3d/board-copy.js';
document.fonts={load:async()=>[],addEventListener(){}};
document.getElementById=()=>null;
async function setup(reduce=false){
 const board=createBoard3D({tier:3,table:{x:-933,z:345,topY:.76},now:()=>0,reducedMotion:()=>reduce}),pieceSet=await createXqPieces({tier:3}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.3,100);
 const pieces=initialBoard().flatMap((p,cell)=>p?[{id:'p'+cell,kind:p.toLowerCase(),side:side(p),cell}]:[]);
 board.bind({pieceSet,grid:XQ_GRID});board.setPieces(pieces);board.updateMarks({last:null,check:null});scene.add(board.root);board.step(0);
 const cues=[],fx=createChessFX({board,camera,tier:3,lang:'vi',sound:{play:id=>cues.push(id)},hud:{},reducedMotion:()=>reduce,now:()=>0});
 return {board,pieceSet,scene,fx,cues,dispose(){fx.dispose();pieceSet.dispose();board.dispose();}};
}
test('session at Tam Bạc is excluded from static instance culling, including effect meshes',async()=>{
 const f=await setup();f.fx.run('win',{kingCell:{near:85,far:4},matingWord:{vi:'Chiếu bí!'}});f.fx.freeze(1200);f.board.step(1200);
 assert.equal(autoRegisterInstances(f.scene),0);
 let meshes=0;f.board.root.traverse(o=>{if(o.isInstancedMesh){meshes++;assert.ok(o.userData.noCull);assert.equal(o.castShadow,false);}});assert.ok(meshes>=8);
 const p=new THREE.Vector3();f.pieceSet.object3d.getWorldPosition(p);assert.equal(p.x,-933);assert.equal(p.z,345);f.dispose();
});
test('QA check installs a ring even when the current position is not in check',async()=>{
 const f=await setup(),marks=f.board.boardGroup.children.find(o=>o.isInstancedMesh&&o.instanceMatrix.count===128);assert.equal(marks.count,32);
 f.fx.run('check',{check:{kingCell:4,path:[22,4]}});f.fx.freeze(400);f.board.step(400);assert.equal(marks.count,33);
 f.board.updateMarks({last:null,check:null});assert.equal(marks.count,33);f.fx.stop();assert.equal(marks.count,32);f.dispose();
});
test('reduced capture cross-fades slots without lift, slide or dust',async()=>{
 const f=await setup(true),m=f.board.slot('p64'),v=f.board.slot('p1'),faces=f.pieceSet.object3d.getObjectByName('xq-faces'),opacity=faces.geometry.attributes.pieceOpacity;
 f.fx.run('capture',{pieceId:'p64',from:64,to:1,capture:{pieceId:'p1',cell:1},also:[]});f.fx.freeze(75);f.board.step(75);
 assert.ok(Math.abs(opacity.getX(m)-.5)<1e-6);assert.ok(Math.abs(opacity.getX(v)-.5)<1e-6);assert.equal(f.board.poses[m*9+1],0);assert.equal(f.board.poses[v*9+1],0);
 assert.ok(Math.abs(f.board.poses[m*9+2]+.36)<1e-6);assert.ok(Math.abs(f.board.poses[32*9+2]-.2)<1e-6);assert.equal(opacity.getX(32),.5);
 f.fx.freeze(150);f.board.step(150);assert.equal(opacity.getX(v),1);assert.ok(Math.abs(f.board.poses[v*9+2]-.405)<1e-6);f.dispose();
});
test('reduced illegal move blinks opacity and selection never lifts',async()=>{
 const f=await setup(true),slot=f.board.slot('p64'),faces=f.pieceSet.object3d.getObjectByName('xq-faces');f.board.select(64);f.board.wiggle(64);f.board.step(75);
 assert.equal(f.board.poses[slot*9+1],0);assert.equal(f.board.poses[slot*9+5],0);assert.equal(faces.geometry.attributes.pieceOpacity.getX(slot),.25);f.board.step(160);assert.equal(faces.geometry.attributes.pieceOpacity.getX(slot),1);f.dispose();
});
test('reduced loss keeps the quiet music cue; English announcements contain English piece names',async()=>{
 const f=await setup(true);f.fx.run('lose',{kingCell:{near:85,far:4}});f.fx.freeze(900);assert.ok(f.cues.includes('music-lose-soft'));f.dispose();
 assert.equal(englishXqMove('C',64,1,'h'),'Red cannon b3 to b10, captures horse.');
});
test('captureCell owns victim position, and captured orientation does not snap at the end',async()=>{
 const f=await setup(),v=f.board.slot('p1');f.fx.run('capture',{pieceId:'p64',from:64,to:55,capture:{pieceId:'p1',cell:1},also:[]});f.fx.freeze(300);f.board.step(300);
 assert.ok(Math.abs(f.board.poses[v*9+2]+.36)<1e-6);f.fx.freeze(899);f.board.step(899);const before=f.board.poses[v*9+4];f.fx.freeze(901);f.board.step(901);assert.ok(Math.abs(f.board.poses[v*9+4]-before)<1e-6);f.dispose();
});

test('raised folding edges stay inside portrait width throughout the opening',async()=>{
 const {createGame}=await import('./fixtures/j13a_standing_adapter.mjs'),{solveFraming}=await import('../js/act3d/board-math.js');const b=createBoard3D({tier:3,table:{x:0,z:0,topY:.76},now:()=>0}),g=await createGame({THREE,setPieces:p=>b.setPieces(p)},{tableId:'x'});b.bind(g);await g.resume();const f=solveFraming({width:390,height:844,game:'chess'}),c=new THREE.PerspectiveCamera(f.fov,390/844,.3,100);c.position.set(0,b.surfaceY+Math.sin(f.pitch)*f.distance,Math.cos(f.pitch)*f.distance);c.lookAt(0,b.surfaceY,0);c.setViewOffset(390,844,0,f.offsetY,390,844);c.updateMatrixWorld();const m=new THREE.Matrix4(),v=new THREE.Vector3();for(let t=0;t<=400;t+=10){b.step(t,t);for(let i=0;i<2;i++){b.fold.getMatrixAt(i,m);for(let j=0;j<b.fold.geometry.attributes.position.count;j++){v.fromBufferAttribute(b.fold.geometry.attributes.position,j).applyMatrix4(m).applyMatrix4(b.fold.matrixWorld);assert.ok(Math.abs(v.z)<=.475+1e-6,'fold left the stone table');v.project(c);assert.ok(Math.abs(v.x)<=1,'fold clipped at '+t+' ms: '+v.x);}}}g.dispose();b.dispose();
});
