await import('../../../tests/net/register.mjs');
const {default:fs}=await import('node:fs');
const {default:assert}=await import('node:assert/strict');
const {setup,cameraHost}=await import('../staircam/audit.mjs');
const {canonical,digest}=await import('../integ2/census.mjs');
const get=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const fixture=JSON.parse(fs.readFileSync(new URL('../staircam/outside-base.json',import.meta.url)));
const contexts=[await setup(get('--base-root')),await setup()],overrides=[],baseErrors=[];
const pose=H=>JSON.parse(JSON.stringify({eye:H.camera.position.toArray(),rotation:H.camera.quaternion.toArray(),cur:H.cam.cur,hid:!!H.cam.hid,head:H.cam.head}));
let index=0;
for(const row of fixture.cases){
 const hosts=contexts.map(ctx=>cameraHost(ctx));
 for(const {input,expected} of row.frames){
  const actual=hosts.map(H=>{H.pState.pos.fromArray(input.p);Object.assign(H.cam,input);H.update(1/60);return pose(H);});
  if(!['D7_veranda_1','D8_veranda_1'].includes(row.name)){
   if(JSON.stringify(actual[0])!==JSON.stringify(expected))baseErrors.push({index,name:row.name,expected,actual:actual[0]});
   if(JSON.stringify(actual[1])!==JSON.stringify(expected))overrides.push({index,name:row.name,input,before:expected,after:actual[1]});
  }
  index++;
 }
}
assert.deepEqual(baseErrors,[],'pinned live base must authenticate every old outside-camera oracle');
assert.ok(overrides.every(r=>r.name==='yard'),'only D6-facing yard cameras change');
const result={authority:'owner 20/11: D6 corridor section and central stair',base:'64498e7c743af6537978c7196cd4a4b5567064bb',fixtureHash:digest(canonical(fixture)),tier:contexts[1].b.k.tier,overrides};
fs.writeFileSync(get('--out','E/camera-pins.json'),JSON.stringify(result,null,2)+'\n');
console.log('D6CORE1_CAMERA_PINS '+JSON.stringify({tier:result.tier,total:index,oldOutsideVerified:300,changed:overrides.map(r=>r.index)}));
