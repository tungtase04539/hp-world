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
const {LMSIGN1_BUILDER_ADDITIONS:additions}=await import('./lmsign1_oracles.mjs'); // INT-NIGHT: shared with tests/park1_world
test('LMSIGN1 entrance metadata preserves every pre-existing builder byte',async()=>{
  const {readFileSync}=await import('node:fs'),{execFileSync}=await import('node:child_process');
  assert.ok(gitHas('57cb59fe3c602c21d1eb1fe8c75a18487340520d'),'required LMSIGN1 dispatch pin');
  for(const [name,addition] of Object.entries(additions)){
    const file='js/lm/'+name+'.js',current=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    const base=execFileSync('git',['show','57cb59fe3c602c21d1eb1fe8c75a18487340520d:'+file],{encoding:'utf8',timeout:10000});
    assert.equal(current.split(addition).length,2,name+' one literal addition');assert.equal(current.replace(addition,''),base,name+' unchanged geometry, copy and collision source');
  }
});
