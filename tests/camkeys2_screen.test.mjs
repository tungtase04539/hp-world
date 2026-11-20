await import('./net/register.mjs');
if(process.env.CAMKEYS2_BASE==='1')await import('../tools/qa/camkeys/camkeys2_base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {continuousInputs}=await import('../tools/qa/camkeys/continuity.mjs');

for(const phone of [false,true])test('CAMKEYS2 actual projected '+(phone?'touch axes and diagonals':'keyboard')+' movement stays within 30 degrees',async()=>{
  const inputs=phone?Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*.7,Math.sin(i*Math.PI/4)*.7]):[[1,0],[0,-1],[-1,0],[0,1]];
  // Match the packaged capture's idle placement before pressing a real control.
  const r=await continuousInputs(inputs,{warmup:8,aspect:phone?932/430:16/9,checkGeometry:true});
  console.log('CAMKEYS2_SCREEN '+JSON.stringify({device:phone?'phone':'pc',...r}));
  assert.equal(r.samples,phone?4608:2304); // +NQPASS1 WC passage volume (owner 20/11).
  assert.ok(r.moving>r.samples*.8,'alignment must not be obtained by disabling movement');
  assert.equal(r.screenOver30,0,JSON.stringify(r.screenFailures));
  assert.equal(r.flips,0,JSON.stringify(r.flipExamples));
  assert.equal(r.hidden,0);
  assert.equal(r.occluded,0,JSON.stringify(r.geometryFailures));assert.equal(r.clip,0,JSON.stringify(r.geometryFailures));
});
