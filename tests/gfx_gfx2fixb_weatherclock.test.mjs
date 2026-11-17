await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createWeather}=await import('../js/weatherfx.js');
const {WEATHER_EPOCH,WEATHER_SURFACE_U}=await import('../js/weather.js');
const {setTrafficClock,trafficNow}=await import('../js/traffic_rules.js');

// Exercise the production weather owner. Only this fixture supplies wall time;
// native GPU captures leave Date, performance and RAF untouched.
function clockCase(hostname,search,visit){
 const saved={location:globalThis.location,now:Date.now,dispatch:window.dispatchEvent,CustomEvent:globalThis.CustomEvent};
 let ms=WEATHER_EPOCH+1234567;
 globalThis.location={hostname,search};Date.now=()=>ms;
 window.dispatchEvent=()=>true;globalThis.CustomEvent??=class {constructor(type,options){this.type=type;this.detail=options?.detail;}};
 setTrafficClock(()=>Date.now());
 const scene=new T.Scene(),dayNight={mode:'vietnam',hours:20.5,night:1,setWeather(){},syncTo(){}};
 let weather;
 try{
  weather=createWeather(scene,{},dayNight,null);weather.force('showers',true);
  const read=()=>{weather.update();return {rain:scene.getObjectByName('weather_rain').material.uniforms.uTime.value,wet:WEATHER_SURFACE_U.time.value,traffic:trafficNow()};};
  visit({read,advance:dt=>{ms+=dt;},weather,scene});
 }finally{
  weather?.dispose();globalThis.location=saved.location;Date.now=saved.now;window.dispatchEvent=saved.dispatch;
  if(saved.CustomEvent===undefined)delete globalThis.CustomEvent;else globalThis.CustomEvent=saved.CustomEvent;
  setTrafficClock(()=>Date.now());
 }
}

for(const host of ['127.0.0.1','localhost','192.168.1.7']){
 test(`GFX2FIXbRFUFU ${host} freezes rain, splash and wet phase under explicit QA timefreeze`,()=>{
  clockCase(host,'?qa=1&timefreeze=1',({read,advance})=>{
   const first=read();
   for(const dt of [17,2222,3600123]){advance(dt);const next=read();assert.equal(next.rain,first.rain,'Rain/splash phase cannot consume native milliseconds');assert.equal(next.wet,first.wet,'Wet surface phase must use the same frozen clock');}
  });
 });
 test(`GFX2FIXbRFUFU ${host} freezes the existing traffic clock only in explicit QA timefreeze`,()=>{
  clockCase(host,'?qa=1&timefreeze=1',({read,advance})=>{const first=read();advance(45000);assert.equal(read().traffic,first.traffic,'Signal aspects cannot drift between frozen captures');});
 });
}

for(const [hostname,search]of [['example.com','?qa=1&timefreeze=1'],['localhost','?timefreeze=1'],['localhost','?qa=1'],['localhost','?qa=1&timefreeze=0'],['192.168.1.7','?timefreeze=1']]){
 test(`GFX2FIXbRFUFU live clocks remain native on ${hostname}${search}`,()=>{
  clockCase(hostname,search,({read,advance})=>{
   const first=read();advance(2222);const next=read();
   assert.ok(Math.abs(next.rain-first.rain-2.222)<1e-9);assert.equal(next.wet,next.rain);assert.ok(Math.abs(next.traffic-first.traffic-2.222)<1e-6);
  });
 });
}

test('GFX2FIXbRFUFU frozen animation still applies explicit weather edits',()=>{
 clockCase('localhost','?qa=1&timefreeze=1',({read,advance,weather,scene})=>{
  const before=read(),rain=scene.getObjectByName('weather_rain');assert.equal(rain.visible,true);
  advance(30000);weather.force('clear',true);read();assert.equal(rain.visible,false);
  weather.force('showers',true);assert.deepEqual(read(),before);assert.equal(rain.visible,true);
 });
});

const {readFile}=await import('node:fs/promises');
const {runInNewContext}=await import('node:vm');
const {qaAllowed}=await import('../js/qagate.js');
const {createTrafficSignals}=await import('../js/traffic_signals.js');
const {createShopSignAtlas}=await import('../js/shopsign_atlas.js');
const {resetSignSlots}=await import('../js/gfx/golden_hook.js');
const mainSource=await readFile(new URL('../js/main.js',import.meta.url),'utf8');
const supplier=mainSource.match(/^setTrafficClock\([^\n]+;$/m)?.[0];
assert.ok(supplier,'Exercise the startup supplier before world/signal construction');

function initialSignals(hostname,search,ms){
 const saved=globalThis.location;globalThis.location={hostname,search};
 let batch;
 try{
  runInNewContext(supplier,{setTrafficClock,qaAllowed,params:new URLSearchParams(search),trafficClockMs:ms});
  const initial=trafficNow();
  batch=createTrafficSignals([{x:0,y:0,z:0,dx:0,dz:1,jx:0,jz:0,phase:0}]);
  // Weather's existing freeze used to arrive after the first signal write.
  // Include hidden slots: their old native matrices/colours must not survive.
  if(qaAllowed()&&new URLSearchParams(search).get('qa')==='1'&&new URLSearchParams(search).get('timefreeze')==='1')setTrafficClock(()=>0);
  batch.update();
  return {initial,matrix:Buffer.from(batch.lamps.instanceMatrix.array.buffer),color:Buffer.from(batch.lamps.instanceColor.array.buffer)};
 }finally{
  for(const mesh of [batch?.poles,batch?.lamps]){mesh?.geometry.dispose();mesh?.material.dispose();mesh?.dispose();}
  globalThis.location=saved;setTrafficClock(()=>Date.now());
 }
}

// Worker protocol is the boundary: no browser, canvas raster or GPU claim.
// Real production residency/install/update still writes every atlas buffer.
async function atlasClock(hostname,search,bootMs,streamMs,{churn=false,reset=false}={}){
 const saved={location:globalThis.location,Worker:globalThis.Worker,OffscreenCanvas:globalThis.OffscreenCanvas};
 globalThis.location={hostname,search};let layout,ms=bootMs,atlas;
 globalThis.OffscreenCanvas=class {};
 globalThis.Worker=class {
  postMessage(job){
   if(job.type==='init'){layout=job.layout;return;}
   const packet={cell:job.cell,id:job.id,version:job.version,ms:0,mips:Array.from({length:layout.maxMip+1},(_,level)=>new Uint8Array((layout.cellW>>level)*(layout.cellH>>level)*4).fill(job.id+1))};
   queueMicrotask(()=>this.onmessage?.({data:packet}));
  }
  terminate(){}
 };
 try{
  const scene=new T.Scene();
  atlas=await createShopSignAtlas({THREE:T,scene,tier:1,gpu:'Node worker boundary, no GPU',night:{value:1},signGlow:.35,
   rows:[[0,0,0,'CÀ PHÊ'],[600,0,0,'CÀ PHÊ']],anchors:null,photoBackground:()=>null,allowProc:()=>true,groundHeight:()=>0,initialX:0,initialZ:0,clock:{now:()=>ms}});
  ms=streamMs;const camera=new T.PerspectiveCamera();
  const settle=async x=>{camera.position.set(x,5,0);
  for(let frame=0;frame<30;frame++){
   atlas.update(null,camera);
   if(atlas.stats.resident===1&&atlas.stats.pending===0&&atlas.lru.slot[x===0?0:1]>=0)break;
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  assert.equal(atlas.stats.pending,0);assert.equal(atlas.stats.resident,1);};
  if(churn)await settle(600);
  if(reset)assert.equal(resetSignSlots(atlas),true);
  await settle(reset?0:600);
  const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader};atlas.mesh.material.onBeforeCompile(shader);
  const born=atlas.mesh.geometry.getAttribute('aSignBorn').array;
  return {born:Buffer.from(born.buffer),values:[born[atlas.lru.slot[0]],born[atlas.lru.slot[1]]],now:shader.uniforms.uSignNow.value,
   matrix:Buffer.from(atlas.mesh.instanceMatrix.array.buffer),pixels:Buffer.from(atlas.texture.image.data),jobs:atlas.stats.drawn};
 }finally{
  atlas?.dispose();
  for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;
 }
}

for(const hostname of ['127.0.0.1','localhost','192.168.1.7']){
 test(`GFX2FIXbS ${hostname} seeds signals before their first instance write`,()=>{
  const a=initialSignals(hostname,'?qa=1&timefreeze=1',11000),b=initialSignals(hostname,'?qa=1&timefreeze=1',47000);
  assert.equal(a.initial,0,'Freeze must be installed before buildWorld, not by later weather creation');assert.equal(b.initial,0);
  assert.deepEqual(a.matrix,b.matrix,'All signal slots, including hidden digits, use the equalized startup clock');assert.deepEqual(a.color,b.color);
 });
 test(`GFX2FIXbS ${hostname} freezes warmed and newly streamed sign birth buffers`,async()=>{
  const a=await atlasClock(hostname,'?qa=1&timefreeze=1',1000,2000),b=await atlasClock(hostname,'?qa=1&timefreeze=1',31000,51000);
  assert.equal(a.now,0);assert.equal(b.now,0);assert.deepEqual(a.born,b.born,'aSignBorn cannot encode native atlas install time');
  assert.ok(a.values.every(born=>a.now-born>=.349),'Required signs arriving after warmup must remain visible while frozen');
  assert.deepEqual(a.matrix,b.matrix);assert.deepEqual(a.pixels,b.pixels);assert.equal(a.jobs,2);assert.equal(b.jobs,2);
 });
}

for(const hostname of ['example.com','localhost','192.168.1.7'])for(const search of ['','?qa=1','?timefreeze=1','?qa=0&timefreeze=1','?qa=1&timefreeze=0',...(hostname==='example.com'?['?qa=1&timefreeze=1']:[])]){
 test(`GFX2FIXbS byte-exact native sign/signal control ${hostname}${search}`,async()=>{
  const signal=initialSignals(hostname,search,47000);assert.equal(signal.initial,47);
  const atlas=await atlasClock(hostname,search,31000,51000);
  const expected=new Float32Array(atlas.born.length/4);expected[0]=31-.35;expected[1]=51;
  assert.deepEqual(atlas.born,Buffer.from(expected.buffer),'Every aSignBorn byte retains the native warmed/streamed contract');
  assert.equal(atlas.now,51);assert.equal(atlas.jobs,2);
 });
}


let trafficCaseId=0;
async function trafficHistory(hostname,search,history){
 const saved=globalThis.location;globalThis.location={hostname,search};setTrafficClock(()=>0);
 try{
  // Fresh factory PRNG per boot; dependencies and real graph/model owners stay real.
  const {createTraffic}=await import(new URL('../js/traffic.js?gfx2fixbs='+trafficCaseId++,import.meta.url));
  const scene=new T.Scene(),roads=[{c:'s',pts:[[-100,72],[100,72]],traffic:{lanes:4}},{c:'s',pts:[[0,-28],[0,172]],traffic:{lanes:4}}];
  const traffic=createTraffic(scene,{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads},{frozen:true});
  for(const [x,z]of history)for(let i=0;i<6;i++)traffic.update(0,0,{x:-5,z:72,y:2},{x,z,y:5});
  const rows=[];scene.traverse(o=>{if(o.isInstancedMesh){const arr=o.instanceMatrix.array,used=o.count*(o.instanceMatrix.data?.stride??16);rows.push({name:o.name,count:o.count,live:Buffer.from(arr.slice(0,used).buffer),tail:Buffer.from(arr.slice(used).buffer)});}});
  return rows;
 }finally{globalThis.location=saved;setTrafficClock(()=>Date.now());}
}

for(const hostname of ['127.0.0.1','localhost','192.168.1.7']){
 test(`GFX2FIXbS ${hostname} seeds inactive traffic buffers independently of native boot/LOD history`,async()=>{
  const a=await trafficHistory(hostname,'?qa=1&timefreeze=1',[[-5,72],[800,800]]),b=await trafficHistory(hostname,'?qa=1&timefreeze=1',[[400,400],[800,800]]);
  assert.ok(a.some(o=>o.count>0),'Keep the seeded population');assert.deepEqual(a,b,'All buffer bytes, including zero-count batches and unused tails, must be repeatable');
 });
 test(`GFX2FIXbS ${hostname} seeds recycled sign slots without previous stream history`,async()=>{
  const a=await atlasClock(hostname,'?qa=1&timefreeze=1',1000,2000,{churn:true,reset:true}),b=await atlasClock(hostname,'?qa=1&timefreeze=1',31000,51000,{reset:true});
  assert.deepEqual(a.born,b.born);assert.deepEqual(a.matrix,b.matrix);assert.deepEqual(a.pixels,b.pixels);
 });
}

for(const [hostname,search]of [['example.com','?qa=1&timefreeze=1'],['localhost','?timefreeze=1'],['localhost','?qa=1'],['192.168.1.7','?timefreeze=1'],['192.168.1.7','?qa=1']]){
 test(`GFX2FIXbS native traffic buffer history stays unchanged on ${hostname}${search}`,async()=>{
  const a=await trafficHistory(hostname,search,[[-5,72],[800,800]]),b=await trafficHistory(hostname,search,[[400,400],[800,800]]);
  assert.deepEqual(a.map(({name,count,live})=>({name,count,live})),b.map(({name,count,live})=>({name,count,live})));
  assert.ok(a.some((o,i)=>!o.tail.equals(b[i].tail)),'The QA seed must not alter native buffer reuse');
 });
}
