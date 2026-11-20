await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {continuousInputs}=await import('../tools/qa/camkeys/continuity.mjs');
test('CAMKEYS1 joystick_diagonals: sustained movement stays aligned and never reverses',async()=>{
  const r=await continuousInputs([1,3,5,7].map(i=>[Math.cos(i*Math.PI/4)*.7,Math.sin(i*Math.PI/4)*.7]));
  console.log('CAMKEYS1_CONTINUITY '+JSON.stringify(r));
  assert.equal(r.samples,8448);assert.equal(r.hidden,0);assert.equal(r.flips,0);assert.deepEqual(r.failures,[]);
});
