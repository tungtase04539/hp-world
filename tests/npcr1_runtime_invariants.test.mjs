import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import './net/register.mjs';
import * as THREE from '../lib/three.module.js';
import {npc4Budget} from '../js/npc4_policy.js';

const {buildNPCs}=await import('../js/npcs.js');
// Placement tests do not fetch/decode GLBs or start browser-only workers.
register('./net/stubs/npc4_assets_loader.mjs',import.meta.url);
const {createNpc4}=await import('../js/npc4.js');

const radius = 1588;
const sprite = () => new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}));

// Execute the diagnostic's actual reachability predicate, including its probe
// radii, collision resolution, height limits and playable disc. No copied or
// weakened version of the browser assertion can drift away from main.js.
const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const from = main.indexOf('  diag() {'), to = main.indexOf('\n  teleport(', from);
assert.ok(from >= 0 && to > from);
const diagnose = new Function('npcs', 'world', 'resolveAll', `
  const signs = [], vehicles = [];
  const groundHeight = world.groundHeight, groundHeightNoDeck = groundHeight;
  const inPlayArea = (x,z) => x*x + z*z <= (${radius}-2)**2;
  return ({${main.slice(from,to)}}).diag();
`);

for (const tier of [0,1,2,3]) test(`NPCR1 tier ${tier}: every NPC80 slot, including padding, passes the unchanged diagnostic`, () => {
  // Minimal obstructed world: the two padding coordinates from the release
  // failure are occupied. A hidden pool must use the validated guide anchor
  // instead of inventing a line of physical placements across the world.
  const blockers = [{x:58,z:14,r:4.1},{x:100,z:14,r:4.1}];
  const resolve = (p,r) => {
    for (const c of blockers) {
      const dx=p.x-c.x, dz=p.z-c.z, d=Math.hypot(dx,dz);
      if (d<c.r+r && d>1e-3) { p.x=c.x+dx/d*(c.r+r); p.z=c.z+dz/d*(c.r+r); }
    }
  };
  const world = {npcSpots:{guide:[26,120]}, groundHeight:()=>2,
    footSurfaceY:()=>2, makeTextSprite:sprite, flowerPickups:[],
    resolveCollisions:resolve, findFree:()=>[26,120]};
  const result=buildNPCs(new THREE.Scene(),world,radius,[],{v2Requested:true,tier});
  try {
    const budget=npc4Budget(tier);
    assert.equal(result.npcs.length,budget.near+budget.mid,'do not remove slots to evade diagnostics');
    assert.ok(result.npcs.some(n=>n.data.id.startsWith('npc80_slot_')));
    assert.ok(result.npcs.every(n=>n.data.npc80 && !n.rig.group.visible && !n.sprite.visible));
    assert.deepEqual(diagnose(result.npcs,world,(p,r)=>{resolve(p,r);result.pushOut(p,r);}),[]);
  } finally { result.npcs.npc80.dispose(); }
});

const authoredPoint={x:108.71980363271584,z:18.07023191678817};
const poolPoint={x:106,z:14}, snappedPoint={x:106+6/Math.SQRT2,z:14+6/Math.SQRT2};
const catalog={roles:[{id:'01',base:'P1',anchors:[],loop:'stand',schedule:[[0,24]]}],
  presets:[0,1,2,3].map(outfit=>({archetypeId:'01',base:'P1',outfit})),assets:{}};

for (const tier of [0,1,2,3]) for (const v2 of [false,true]) test(`NPCR1 NPC4 tier ${tier}/v2=${+v2}: authored street assignments retain valid placements`, async () => {
  // street:1134 was an authored-prop index, not a ROADS_DT index. Its home was
  // valid until NPC4 moved an unrelated, invisible pool reservation beside it.
  // Preserve that geometry with one prop so this regression needs no browser.
  const scene=new THREE.Scene();scene.userData.npc4PropsPeople=[{...authoredPoint,npc4Kind:'stand'}];
  const slot={data:{id:v2?'npc80_slot_48':'guide',...(v2?poolPoint:{x:26,z:120}),
    npc80:v2,active:!v2,storySceneHidden:v2,lines:[],name:{vi:'',en:''}},
    rig:{group:new THREE.Group()},sprite:sprite(),baseFace:0};
  slot.rig.group.position.y=2;
  const world={groundHeight:()=>2,footSurfaceY:()=>2,resolveCollisions() {}};
  const near=(x,z,p)=>Math.hypot(x-p.x,z-p.z)<1e-6;
  const footprints={blocked:(x,z)=>Math.hypot(x-poolPoint.x,z-poolPoint.z)<6.01 && !near(x,z,authoredPoint) && !near(x,z,snappedPoint)};
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async url=>{assert.equal(url,'./content/npc4/expand.json');return {ok:true,json:async()=>structuredClone(catalog)};};
  let controller;
  try {
    controller=await createNpc4({scene,world,footprints,points:{},named:[slot],tier,radius});
    const streets=controller.actors.filter(a=>a.id.startsWith('street:'));
    assert.equal(streets.length,1,'retain the authored resident');
    for (const a of streets) assert.ok(scene.userData.npc4PropsPeople[Number(a.id.slice(7))],`${a.id}: valid authored index`);
    assert.deepEqual(controller.check().invalid,[],'authored residents must stay safe after all named reservations are finalized');
    assert.equal(controller.actors.some(a=>a.namedRef===slot),!v2,'NPC80 owns its reusable pool; legacy named actors still belong to NPC4');
    assert.deepEqual({x:slot.data.x,z:slot.data.z},v2?poolPoint:{x:26,z:120});
  } finally { globalThis.fetch=oldFetch;controller?.dispose(); }
});
