await import('./net/register.mjs');
process.env.HP_TIER='1';
if(process.env.CAMKEYS2_BASE==='1')await import('../tools/qa/camkeys/camkeys2_base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {continuousInputs}=await import('../tools/qa/camkeys/continuity.mjs');
const {TIER}=await import('../js/device.js');
test('CAMKEYS2 all touch directions also clear the actual tier-one campus mesh',async()=>{
  assert.equal(TIER,1,'phone geometry must not reuse the PC device module');
  const inputs=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*.7,Math.sin(i*Math.PI/4)*.7]);
  const r=await continuousInputs(inputs,{warmup:8,aspect:932/430,checkGeometry:true});
  console.log('CAMKEYS2_PHONE '+JSON.stringify(r));
  assert.equal(r.samples,4608); // 4224 + 384: NQPASS1 (owner 20/11) WC passage volume, same matrix.
  assert.ok(r.moving>r.samples*.8);
  assert.equal(r.screenOver30,0,JSON.stringify(r.screenFailures));
  assert.equal(r.flips,0);assert.equal(r.hidden,0);
  assert.equal(r.occluded,0,JSON.stringify(r.geometryFailures));assert.equal(r.clip,0,JSON.stringify(r.geometryFailures));
});
