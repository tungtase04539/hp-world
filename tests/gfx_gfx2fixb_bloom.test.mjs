await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFile}=await import('node:fs/promises');
const {runInNewContext}=await import('node:vm');
const THREE=await import('three');

// Execute the production parameter assignment at its composer boundary. Full
// C3 native frames separately prove its effect before FinalPass, height OFF.
const source=await readFile(new URL('../js/gfx/xb4_install.js',import.meta.url),'utf8');
const start=source.indexOf("if(sky&&bloom&&['T3','T2'].includes(id))");
const end=source.indexOf('hidePools();materialPatches.sweep(scene);draws++;',start);
assert.ok(start>=0&&end>start,'The actual prepareRender bloom boundary must exist');
const assign=source.slice(start,end);
function sample(sunEl,{id='T3',sky=true,exposure=2,keys={bloom:9,bloomThr:1.1}}={}){
 const bloom={enabled:false,strength:17,threshold:19,radius:.5};
 runInNewContext(assign,{THREE,current:{sunEl},sky,bloom,id,keys,renderer:{toneMappingExposure:exposure}});
 return bloom;
}

for(const id of ['T3','T2'])test(`GFX2FIXbRFUFU ${id} daylight bloom cannot amplify its authored strength ninefold`,()=>{
 for(const elevation of [15,15.938649871065957,30,64]){
  const bloom=sample(elevation,{id});assert.equal(bloom.strength*9,9,'Threefold composite × mip-weight sum 3 must be normalized');
  assert.equal(bloom.enabled,true);assert.equal(bloom.threshold,.55);assert.equal(bloom.radius,.5);
 }
});

test('GFX2FIXbRFUFU approved low-sun sunset/dawn and night keep authored bloom exactly',()=>{
 for(const sunEl of [-12,-1.4336828195365807,0,4.385097995051859,6]){
  const bloom=sample(sunEl,{exposure:4});assert.equal(bloom.strength,9);assert.equal(bloom.threshold,1.1/4);assert.equal(bloom.radius,.5);
 }
});

test('GFX2FIXbRFUFU bloom transitions continuously across morning daylight without disabling it',()=>{
 let previous=sample(6).strength;
 for(let i=1;i<=900;i++){
  const b=sample(6+i/100);assert.ok(b.strength<=previous);assert.ok(previous-b.strength<.02);assert.equal(b.enabled,true);assert.equal(b.threshold,.55);previous=b.strength;
 }
 assert.equal(previous,1);
});

test('GFX2FIXbRFUFU bloom remains inert without sky and outside bloom profiles',()=>{
 for(const options of [{sky:false},{id:'T1'},{id:'T2M'},{id:'T0'}])assert.deepEqual(sample(40,options),{enabled:false,strength:17,threshold:19,radius:.5});
});
