import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {capturedSlot,solveFraming} from '../js/act3d/board-math.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createXqPieces} from '../js/act3d/xq-pieces.js';
import {createChessFX} from '../js/act3d/chess-fx.js';
import {XQ_GRID} from '../js/act3d/xq-game.js';
document.fonts={load:async()=>[],addEventListener(){}};

test('G1 every captured slot clears both home ranks by at least 6 mm',()=>{
  const R=.034;
  for(const side of ['red','black'])for(let n=0;n<16;n++){
    const p=capturedSlot(n,side,{});
    assert.ok(Math.abs(p.z)-R>=.36+R+.006,`${side} ${n}: clearance ${(Math.abs(p.z)-.36-2*R)*1000} mm`);
  }
});
test('G1 zero captured discs leave the 390×844 portrait frame, including upper layers and either seat',()=>{
  const f=solveFraming({width:390,height:844}),c=new THREE.PerspectiveCamera(f.fov,390/844,.3,100),v=new THREE.Vector3();
  c.position.set(0,Math.sin(f.pitch)*f.distance,Math.cos(f.pitch)*f.distance);c.lookAt(0,0,0);c.setViewOffset(390,844,f.offsetX,f.offsetY,390,844);c.updateMatrixWorld();
  const outside=[];
  for(const flip of [1,-1])for(const side of ['red','black'])for(let n=0;n<16;n++){
    const p=capturedSlot(n,side,{});let clipped=false;
    for(const y of [p.y,p.y+.026])for(let j=0;j<64;j++){
      const a=j*Math.PI/32;v.set(flip*(p.x+.034*Math.cos(a)),y,flip*(p.z+.034*Math.sin(a))).project(c);
      clipped ||= Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1;
    }
    if(clipped)outside.push({flip,side,n});
  }
  assert.deepEqual(outside,[]);
});
for(const reduce of [false,true])test(`G1 capture animation and settled pose retain the ninth piece stack height (reduced=${reduce})`,async()=>{
  const board=createBoard3D({tier:3,table:{x:0,z:0,topY:.76},now:()=>0,reducedMotion:()=>reduce}),pieceSet=await createXqPieces({tier:3});
  board.bind({grid:XQ_GRID,pieceSet});
  board.setPieces([{id:'m',kind:'r',side:'red',cell:81},...Array.from({length:9},(_,i)=>({id:'v'+i,kind:'p',side:'black',cell:i}))]);board.step(0);
  const fx=createChessFX({board,pieceSet,camera:new THREE.PerspectiveCamera(),tier:3,lang:'vi',sound:{play(){}},hud:{},reducedMotion:()=>reduce,now:()=>0});
  try{
    for(let n=0;n<9;n++){
      fx.run('capture',{pieceId:'m',from:n?n-1:81,to:n,capture:{pieceId:'v'+n,cell:n}});
      fx.freeze(reduce?150:899);board.step(0);
      const i=board.slot('v'+n),expected=n<8?0:.022;
      assert.ok(Math.abs(board.poses[i*9+1]-expected)<1e-6,`landing ${n} y=${board.poses[i*9+1]}`);
      fx.freeze(901);board.step(901);
      assert.ok(Math.abs(board.poses[i*9+1]-expected)<1e-6,`rest ${n}`);
    }
    fx.stop();board.step(1000);assert.ok(Math.abs(board.poses[board.slot('v8')*9+1]-.022)<1e-6);
  }finally{fx.dispose();pieceSet.dispose();board.dispose();}
});
