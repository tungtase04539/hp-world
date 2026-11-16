await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const T=await import('three');
const {validPoint}=await import('../js/map2/core.js');
const {CITYX_BOUNDS}=await import('../js/cityx_policy.js');
const ref=process.env.ACTGEAR2_SOURCE_REF;
const source=file=>ref?execFileSync('git',['show',ref+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const fn=(s,name)=>{const a=s.indexOf('export function '+name+'('),b=s.indexOf('\nexport function ',a+10);return s.slice(a,b<0?undefined:b).replace('export function','function');};

test('ACTGEAR2 primary: reusable guide destination stores its flag, identity and cityx policy',()=>{
 const s=source('js/map2/index.js'),state={world:{cityx:true}},events=[];
 const ports={state,CITYX_BOUNDS,validPoint,local:vi=>vi,reroutePolicy:{reset(){}},makeRoute(){state.route=validPoint(state.destination)?{points:[]}:null;},drawLarge(){},updateRouteUi(){},coachEvent:(event,extra)=>events.push({event,...extra})};
 const set=Function(...Object.keys(ports),fn(s,'setDestination')+';return setDestination;')(...Object.values(ports));
 assert.equal(set({x:200,z:50,id:'gearshop:test',kind:'gearshop',label:'Chợ Sắt',guide:true}),true);
 assert.equal(state.destination.guide,true);assert.equal(state.destination.id,'gearshop:test');
 assert.deepEqual(events.at(-1),{event:'map:destination',id:'gearshop:test',kind:'gearshop'});
 assert.equal(set({x:2400,z:400,guide:true}),true);assert.equal(state.route,null);
 assert.equal(set({x:2400,z:400}),false);state.world.cityx=false;
 assert.equal(set({x:2400,z:400,guide:true}),false);state.world.cityx=true;
 for(const p of [{x:Infinity,z:0},{x:4051,z:0},{x:0,z:3151},{x:-2251,z:0}])assert.equal(set({...p,guide:true}),false);
 assert.equal(set({x:100,z:20,guide:1}),true);assert.equal(state.destination.guide,false);
});

test('ACTGEAR2 primary: rod selection is a safe public API before and after start',async()=>{
 const src=source('js/hobby/fish_mesh.js').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
 const sim=await import('../js/hobby/fish_sim.js'),looks=await import('../js/hobby/rod_looks.js'),{mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
 const deps={THREE:T,mergeGeometries,...sim,...looks,waterLevelAt:()=>0};
 const create=Function(...Object.keys(deps),src+';return createFishMeshes;')(...Object.values(deps));
 const game={scene:new T.Scene(),player:{group:new T.Group(),setHold(){}},tier:1},m=create(game);
 try{assert.equal(typeof m.setRod,'function');m.setRod('life2_rod_son');m.start({cx:0,cz:0});m.setRod('life2_rod_xacu');m.setRod(undefined);assert.equal(m.rod.material.roughness,.73);}finally{m.destroy();}
});

test('ACTGEAR2 primary: all six dedicated painted kite designs replace the star fallback',()=>{
 const src=source('js/hobby/kite_design.js').replace(/\bexport /g,''),designs=Function(src+';return KITE_DESIGNS;')();
 for(const suffix of ['giay','dk04','dk05','dk06','dk07','dk08']){const d=designs['life2_kite_'+suffix];assert.ok(d?.paint,suffix+' dedicated painter');assert.ok(d.outline.length>=24);}
});
