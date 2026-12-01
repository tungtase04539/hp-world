await import('./net/register.mjs');
const {default:test,before}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {nativeProbe}=await import('./fixtures/gfx2fixc/native.mjs');
const native=process.env.GFX2FIXC_NATIVE==='1';
let probe;
before(async(t)=>{
 probe=await nativeProbe({native});
 t.diagnostic(`GFX2FIXc backend=${probe.backend} renderer=${probe.identity.renderer}`);
},{timeout:1320000});
test('GFX2FIXc composed bloom preserves the authored r160 alpha energy at unchanged strengths',()=>{
 for(const r of probe.result.rows.filter(r=>!r.edge&&!r.dark&&r.strength>0))assert.ok(r.maxDifference<.006&&Math.abs(r.ratio-1)<.015,'r186 bloom composition must retain the recipe boundary: '+JSON.stringify(r));
});
test('GFX2FIXc bounded source footprint survives non-square resize and edge bloom sampling',()=>{
 for(const r of probe.result.rows){assert.equal(r.actual.finite,true);assert.equal(r.input.finite,true);assert.ok(r.input.max<=.5);if(!r.dark)assert.ok(r.input.nonzero>0);for(let i=0;i<5;i++){const rt=r.targets[1+i];assert.deepEqual(r.inverseSizes[i],[1/rt.width,1/rt.height]);assert.deepEqual(rt.viewport,[0,0,rt.width,rt.height]);}assert.ok(r.maxDifference<.006,'resized/edge composition: '+JSON.stringify(r));}
 for(const r of probe.result.rows.filter(r=>r.requestedScale!==undefined))assert.equal(r.scale,Math.max(.75,r.requestedScale));
});
test('GFX2FIXc empty and zero-strength frames stay dark and exposure is applied once',()=>{
 for(const r of probe.result.rows.filter(r=>r.dark||r.strength===0)){assert.equal(r.added,0);assert.equal(r.expectedAdded,0);}
 for(const r of probe.result.finals){assert.equal(r.actual.finite,true);assert.ok(r.maxDifference<.006,JSON.stringify(r));}
});
test('GFX2FIXc bloom integration restores context without changing gain or producing GL errors',()=>{
 const r=probe.result.restored;assert.ok(r.maxDifference<.006&&Math.abs(r.ratio-1)<.015,JSON.stringify(r));assert.equal(probe.result.glError,0);assert.deepEqual(probe.errors,[]);assert.equal(probe.identity.floatColor,true);
});
test('GFX2FIXc bloom installation is idempotent and restores caller state after a failed draw',()=>{
 const r=probe.result.reinstalled;assert.ok(r.maxDifference<.006&&Math.abs(r.ratio-1)<.015,JSON.stringify(r));
 assert.equal(probe.result.failure.rejected,true);assert.equal(probe.result.failure.after,probe.result.failure.before);
});
