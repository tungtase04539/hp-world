await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
// The dispatched source pin is mandatory: a missing object fails, never skips.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {makeCtx,TARGETS}=await import('../js/lm/index.js');
const {initKit}=await import('../js/lm/kit.js');
const {groundHeightNoDeck}=await import('../js/terrain.js');

// Build the real landmarks, rather than accepting a list of invented sign
// coordinates. Every edited builder must expose a finite, unit entrance anchor.
for(const name of ['nhahat','buudien','ga','baotang','nhatho','dennghe','dentamky','dinhhk','chuahang','nhnn','quanhoa','nhaken','trienlam','lechan']){
  test(`LMSIGN1 regression: real ${name} builder publishes its public entrance`,async()=>{
    const world={lmMasses:[],facadeMats:[],roadNet:null};initKit(world);
    const {k,pend}=makeCtx(name,TARGETS[name],{world,LAND_H:2,groundHeightNoDeck},null);
    const mod=(await import('../js/lm/'+name+'.js')).default,info=await mod.build(k),a=info.entrance;
    assert.ok(a,`${name} has no entrance metadata on the pinned base`);
    assert.equal(a.point.length,2);assert.ok(a.point.every(Number.isFinite));assert.equal(a.normal.length,2);
    assert.ok(Math.abs(Math.hypot(...a.normal)-1)<1e-8,name);
    assert.ok(Math.hypot(a.point[0]-k.F.ox,a.point[1]-k.F.oz)<120,name+' anchor stays at its building');
    assert.ok(pend.solids.length,'the original collision plan remains');
    assert.ok(pend.builders.some(b=>[...b.bufs.values()].some(v=>v.i.length>0)),'the original model remains');
    if(name==='nhahat')assert.ok(a.approachClearance>6*.38,'the sign clears the whole stair flight');
  });
}

// Literal provenance: only the declared metadata is added to each builder.
const additions={
  "nhahat": "entrance: { point: k.toWorld(0, 9.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 0.1 + 6 * 0.38 + 0.8 }, /* LMSIGN1: main doors; clear the six-step flight */ ",
  "buudien": "    inf.entrance = { point: k.toWorld(0, -zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }; // LMSIGN1: corner tower portal\n",
  "ga": "entrance: { point: k.toWorld((P0 + P1) / 2, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central hall */ ",
  "baotang": "entrance: { point: k.toWorld(cX, zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: Dien Bien Phu gate */ ",
  "nhatho": "entrance: { point: k.toWorld(TX0, 0), normal: [-Math.cos(k.F.th), Math.sin(k.F.th)] }, /* LMSIGN1: tower portal */ ",
  "dennghe": "entrance: { point: k.toWorld(27.5, -.05), normal: [-Math.sin(k.F.th), -Math.cos(k.F.th)] }, /* LMSIGN1: public Le Chan gate */ ",
  "dentamky": "entrance: { point: k.toWorld(XM, FZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 1.15 + 2 * 0.34 + 0.8 }, /* LMSIGN1: main gate, beyond its two steps */ ",
  "dinhhk": "entrance: { point: k.toWorld(0, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: west-facing main steps */ ",
  "chuahang": "entrance: { point: k.toWorld(0, GD + 0.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 3 * 0.32 + 0.8 }, /* LMSIGN1: public bell gate and its stair flight */ ",
  "nhnn": "entrance: { point: k.toWorld(xE - 1.2, zF - 1.2), normal: [Math.sin((fit?.th ?? k.F.th) + Math.PI / 4), Math.cos((fit?.th ?? k.F.th) + Math.PI / 4)] }, /* LMSIGN1: opening between the two corner gate piers */ ",
  "quanhoa": "entrance: { point: k.toWorld(0, KZ + KIOSKS[2].D / 2), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central kiosk frontage */ ",
  "nhaken": "entrance: { point: k.toWorld(0, 6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: main pavilion approach */ ",
  "trienlam": "entrance: { point: k.toWorld(bayC(ENT), zf), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 1.4 }, /* LMSIGN1: recessed public door bay */ ",
  "lechan": "entrance: { point: k.toWorld(0, PZ1), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: plaza's public arrival edge, beyond statue steps */ "
};
test('LMSIGN1 entrance metadata preserves every pre-existing builder byte',async()=>{
  const {readFileSync}=await import('node:fs'),{execFileSync}=await import('node:child_process');
  assert.ok(gitHas('57cb59fe3c602c21d1eb1fe8c75a18487340520d'),'required LMSIGN1 dispatch pin');
  for(const [name,addition] of Object.entries(additions)){
    const file='js/lm/'+name+'.js',current=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    const base=execFileSync('git',['show','57cb59fe3c602c21d1eb1fe8c75a18487340520d:'+file],{encoding:'utf8',timeout:10000});
    assert.equal(current.split(addition).length,2,name+' one literal addition');assert.equal(current.replace(addition,''),base,name+' unchanged geometry, copy and collision source');
  }
});
