await import('../../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const {BENCHES,benchSeatWorld} = await import('../../../js/shared/benches.js');
const {createBenches} = await import('../../../js/benches.js');
const bench = await import('../../../js/ui/bench.js');
const hooks = await import('../../../js/gamehooks.js');
const {serveTourTea} = await import('../../../js/ui/tour_tea.js');
const {breakfast} = await import('../../../js/ui/story30_breakfast.js');
const opera = BENCHES.findIndex(b=>b.id==='opera-tea');
const topAt = (mesh,p) => new THREE.Raycaster(new THREE.Vector3(p.x,20,p.z),new THREE.Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
const closeTo = (actual,expected,tolerance=.00001) => assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
const dispose = mesh => {mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();};
function context(){
  const p=benchSeatWorld(opera,0);
  return {scene:new THREE.Scene(),surfaceY:()=>2,world:{footSurfaceY:()=>2.25},
    pState:{pos:new THREE.Vector3(p.x,2,p.z),sit:false},tourQuest:'story.6.3',ui:{toast(){}}};
}

test('LINHSEATFU: worldReady props and all four opera poses share the visible pavement',async()=>{
  const ctx=context();hooks.emit('worldReady',ctx);bench.init(ctx);
  const mesh=ctx.scene.getObjectByName('benches');assert.ok(mesh);
  try{
    closeTo(topAt(mesh,BENCHES[opera]),2.85);
    for(let k=0;k<4;k++){
      await bench.sitAt(ctx,opera,k);
      const p=hooks.pose(ctx),w=benchSeatWorld(opera,k);
      closeTo(topAt(mesh,w),2.67);closeTo(p.y,1.81);
      closeTo(p.y+.86,topAt(mesh,w));assert.equal(p.seatTop,.42);
      assert.deepEqual([p.x,p.z],[w.x,w.z]);
    }
  }finally{bench.standUp(ctx);dispose(mesh);}
});

test('LINHSEATFU: every tea/stone bench stays within .01 m when surfaceY equals footSurfaceY',async()=>{
  const surfaceY=(x,z)=>2+x*.001+z*.0001,ctx=context();ctx.surfaceY=surfaceY;ctx.world.footSurfaceY=surfaceY;
  const old=createBenches(new THREE.Scene(),{surfaceY}),current=createBenches(ctx.scene,{surfaceY,footSurfaceY:surfaceY});
  bench.init(ctx);
  try{
    assert.deepEqual(current.geometry.attributes.position.array,old.geometry.attributes.position.array,'all rendered vertices unchanged');
    for(let i=0;i<BENCHES.length;i++)for(let k=0;k<BENCHES[i].seats.length;k++){
      const w=benchSeatWorld(i,k),previous=bench.seatPose(i,k,surfaceY(w.x,w.z));
      await bench.sitAt(ctx,i,k);const p=hooks.pose(ctx);
      closeTo(p.y,previous.y,.01);closeTo(topAt(current,w),topAt(old,w),.01);
      closeTo(p.y+.86,topAt(current,w),.01);
    }
  }finally{bench.standUp(ctx);dispose(old);dispose(current);}
});

test('LINHSEATFU: tour cups and breakfast props rest on the raised rendered table',async()=>{
  const ctx=context();serveTourTea(ctx);
  try{
    const cups=ctx.scene.children[0].children.filter(m=>m.geometry.parameters.height===.13);
    assert.equal(cups.length,2);for(const cup of cups)closeTo(cup.position.y-.065,2.85);
  }finally{ctx.tourTea.dispose();}
  const previous=globalThis.document,ids=new Map();
  class Element{
    constructor(){this.children=[];this.dataset={};this.style={};}
    set id(id){this._id=id;ids.set(id,this);}get id(){return this._id;}
    append(...nodes){this.children.push(...nodes);}setAttribute(){}remove(){ids.delete(this.id);}
  }
  globalThis.document={createElement:()=>new Element(),getElementById:id=>ids.get(id),body:new Element(),addEventListener(){},removeEventListener(){}};
  let cleanup;
  try{
    bench.init(ctx);cleanup=breakfast(ctx);assert.ok(cleanup);
    closeTo(ctx.scene.children[0].position.y,2.85);
    await ids.get('story30-breakfast').children.find(e=>e.dataset.storyMeal==='sit').onclick();
    closeTo(hooks.pose(ctx).y,1.81);
  }finally{cleanup?.();bench.standUp(ctx);globalThis.document=previous;}
});

test('LINHSEATFU: applyPose derives the seat from pavement before writing the lowered player root',()=>{
  const source=fs.readFileSync(new URL('../../../js/main.js',import.meta.url),'utf8'),from=source.indexOf('function applyPose(p) {'),to=source.indexOf('\nfunction clearPose()',from);
  assert.ok(from>=0&&to>from);
  const pState={pos:new THREE.Vector3(8,9,10)},player={group:new THREE.Group(),sit(on,seat){assert.equal(on,true);assert.deepEqual(seat,{seatTop:.42});},ride(){}},queries=[];
  const apply=new Function('surfaceY','footSurfaceY','pState','player','seatFromPose',`let _poseOwnY=false,_poseActive=false;${source.slice(from,to)};return applyPose;`)(
    ()=>2,(x,z,ref)=>{assert.deepEqual(pState.pos.toArray(),[8,9,10]);closeTo(ref,2.67);queries.push([x,z]);return 2.25;},pState,player,bench.seatFromPose);
  const p=bench.seatPose(opera,0,2.25);apply({...p,sit:true});
  assert.deepEqual(queries,[[p.x,p.z]]);closeTo(player.group.position.y,1.81);
});

test('life-cafe cups stay on the table: y above root ground 0.60-0.70 (root is on footSurfaceY)', () => {
  const src = fs.readFileSync(new URL('../../../js/life.js', import.meta.url), 'utf8');
  const m = /const tabletop=([^;]+);/.exec(src);
  assert.ok(m, 'tabletop line exists');
  assert.ok(/^\.\d+$/.test(m[1]), 'tabletop is a constant offset from root (no surfaceY mix)');
  const v = Number(m[1]);
  assert.ok(v >= .6 && v <= .7, 'cup height ' + v);
});
