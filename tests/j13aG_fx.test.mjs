import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createXqPieces} from '../js/act3d/xq-pieces.js';
import {createChessFX} from '../js/act3d/chess-fx.js';
import {createBoardHUD} from '../js/act3d/board-hud.js';
import {XQ_GRID} from '../js/act3d/xq-game.js';
import {fakeDOM} from './fixtures/j13a_dom.mjs';
document.fonts={load:async()=>[],addEventListener(){}};
async function setup(tier=3,reduce=false){
  const scene={style:{filter:'contrast(1.02)',transition:'opacity 1s'}},old=document.getElementById;document.getElementById=id=>id==='scene'?scene:null;
  const board=createBoard3D({tier,table:{x:0,z:0,topY:.76},now:()=>0}),pieceSet=await createXqPieces({tier}),camera=new THREE.PerspectiveCamera(),vignettes=[];
  board.bind({grid:XQ_GRID,pieceSet});board.setPieces([{id:'m',kind:'c',side:'red',cell:64},{id:'v',kind:'h',side:'black',cell:1},{id:'k',kind:'k',side:'red',cell:85}]);board.step(0);
  const fx=createChessFX({board,camera,tier,lang:'vi',sound:{play(){}},hud:{vignette:on=>vignettes.push(on)},reducedMotion:()=>reduce,now:()=>0});
  return {board,pieceSet,fx,scene,vignettes,root:board.root.getObjectByName('board3d_fx'),capture(){fx.run('capture',{pieceId:'m',from:64,to:1,capture:{pieceId:'v',cell:1}});},done(){fx.dispose();pieceSet.dispose();board.dispose();document.getElementById=old;}};
}
test('G3 dust starts outside the disc footprint and rises from 6 mm with warm brown ink',async()=>{
  const f=await setup(),m=new THREE.Matrix4(),p=new THREE.Vector3(),center=f.board.point(1,{}),c=new THREE.Color();
  try{f.capture();f.fx.freeze(300);const dust=f.root.children.find(o=>o.instanceMatrix?.count===16);assert.ok(dust.visible);
    for(let i=0;i<dust.count;i++){
      dust.getMatrixAt(i,m);p.setFromMatrixPosition(m);assert.ok(Math.hypot(p.x-center.x,p.z-center.z)>=.034+.006-1e-7,`particle ${i} under rim`);assert.ok(Math.abs(p.y-.006)<1e-7);
      dust.getColorAt(i,c);assert.ok(c.r>c.g&&c.g>c.b);assert.ok(c.r*.2126+c.g*.7152+c.b*.0722<.3,`particle ${i} too pale`);
    }
  }finally{f.done();}
});
test('G3 dust stays at .9 through 380 ms then fades linearly over 480 ms',async()=>{
  const f=await setup();try{f.capture();const dust=f.root.children.find(o=>o.instanceMatrix?.count===16);
    for(const [t,alpha]of [[300,.9],[350,.9],[380,.9],[620,.45],[859,.9/480]]){f.fx.freeze(t);assert.ok(dust.visible);assert.ok(Math.abs(dust.material.opacity-alpha)<1e-8,`${t}: ${dust.material.opacity}`);}
    f.fx.freeze(860);assert.equal(dust.visible,false);
  }finally{f.done();}
});
test('G3 reduced motion never emits dust',async()=>{const f=await setup(3,true);try{f.capture();for(const t of [0,75,150,300,380,620,859]){f.fx.freeze(t);assert.equal(f.root.children.find(o=>o.instanceMatrix?.count===16).visible,false);}}finally{f.done();}});
test('G6 check plate sits 70 mm above the river at 90 percent settled size',async()=>{const f=await setup();try{f.fx.run('check',{check:{kingCell:4,path:[22,4]}});f.fx.freeze(400);const word=f.root.children.find(o=>o.isMesh&&!o.isInstancedMesh&&o.visible);assert.ok(word);assert.equal(word.position.y,.07);assert.equal(word.position.z,0);assert.ok(Math.abs(word.scale.x-.2816*.9)<1e-7);assert.ok(Math.abs(word.scale.y-.11*.9)<1e-7);}finally{f.done();}});
for(const tier of [0,1,3])test(`G6 chained lose→check/draw/win restores grade at tier ${tier}`,async()=>{const f=await setup(tier);try{for(const next of ['check','draw','win']){
  f.fx.run('lose',{kingCell:{near:85,far:4}});f.fx.freeze(1300);
  if(tier===3)assert.equal(f.scene.style.filter,'saturate(.35) brightness(.9)');if(tier===1)assert.equal(f.board.stone.material.userData.boardMute.value,.65);if(tier===0)assert.equal(f.vignettes.at(-1),true);
  f.fx.run(next,{check:{kingCell:4,path:[]},kingCell:{near:85,far:4}});f.fx.freeze(400);
  assert.equal(f.scene.style.filter,'contrast(1.02)');assert.equal(f.board.stone.material.userData.boardMute.value,0);assert.equal(f.vignettes.at(-1),false);
}}finally{f.done();}});
test('G6 only the check chip carries the warning triangle',()=>{
  const old=globalThis.document,doc=fakeDOM();const make=doc.createElement;doc.createElement=tag=>{const el=make(tag);el.replaceChildren=(...nodes)=>{el.children=nodes;};return el;};globalThis.document=doc;
  try{const hud=createBoardHUD({isTouch:()=>true}),word=hud.root.children.find(e=>e.className==='b3-effect-word');hud.effectWord('Chiếu!','check',true);const alert=word.children[0].children[0].attributes.d;
    for(const style of ['draw','lose','win']){hud.effectWord(style,style,true);assert.notEqual(word.children[0].children[0].attributes.d,alert,style);}
  }finally{globalThis.document=old;}
});
test('G7 captured rest yaw plus baseYaw faces the capturer in both label modes, at every tier and under reduced motion',async()=>{
  for(const [tier,reduce] of [[3,false],[1,false],[0,false],[3,true]])for(const mode of ['han','viet'])for(const near of [true,false]){
    const f=await setup(tier,reduce),m=new THREE.Matrix4();
    try{
      f.pieceSet.setLabels(mode);
      f.board.setPieces(near?[{id:'m',kind:'c',side:'red',cell:64},{id:'v',kind:'h',side:'black',cell:1}]:[{id:'m',kind:'c',side:'black',cell:1},{id:'v',kind:'h',side:'red',cell:64}]);
      f.fx.run('capture',near?{pieceId:'m',from:64,to:1,capture:{pieceId:'v',cell:1}}:{pieceId:'m',from:1,to:64,capture:{pieceId:'v',cell:64}});
      f.fx.freeze(4000);f.board.step(0);
      const faces=f.pieceSet.object3d.getObjectByName('xq-faces');faces.getMatrixAt(f.board.slot('v'),m);
      const label=`${tier}/${reduce}/${mode}/${near?'near':'far'}`;
      assert.ok(Math.abs(m.elements[14]-(near?.44:-.44))<1e-6,'row '+label+' '+m.elements[14]);
      assert.ok(Math.abs(m.elements[0]-(near?1:-1))<1e-6,'yaw '+label+' '+m.elements[0]);
    }finally{f.done();}
  }
});
