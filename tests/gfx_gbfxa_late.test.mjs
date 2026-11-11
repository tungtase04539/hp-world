import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import * as warm from '../js/gfx/warmup.js';
import {lateVerdict,creationInit,compareOff} from '../tools/qa/gfx/gbfxa_late.mjs';
import {probeChecks} from './fixtures/gbfxa/probe_checks.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),sha=s=>createHash('sha256').update(s).digest('hex');
const fixture=()=>({info:{programs:[],render:{frame:17}}});
const program=(id,key='fish-fx-v1')=>({id,name:'MeshBasicMaterial',cacheKey:key});

test('GBFXa programJournal export is present (missing export on dispatch base)',()=>assert.equal(typeof warm.programJournal,'function','missing export: programJournal'));
test('GBFXa journal records transient creation/release, exact SHA/frame/count, marks and time filters',()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const r=fixture(),push=r.info.programs.push,pop=r.info.programs.pop;let at=10;
  const j=warm.programJournal(r,{now:()=>at});r.info.programs.push(program(0));j.mark('ready');
  at=20;r.info.render.frame=18;r.info.programs.push(program(1));at=30;r.info.programs.pop();
  const events=j.events('ready');assert.equal(events.length,2);
  assert.deepEqual(events,[{at:20,frame:18,id:1,name:'MeshBasicMaterial',cacheKeySha256:sha('fish-fx-v1'),phase:'create',count:2},{at:30,frame:18,id:1,name:'MeshBasicMaterial',cacheKeySha256:sha('fish-fx-v1'),phase:'release',count:1}]);
  assert.deepEqual(j.events({sinceMs:30}),[events[1]]);assert.deepEqual(j.events({sinceMs:31}),[]);
  assert.throws(()=>j.events('unknown'),/mark/i,'missing marks must not silently look empty');
  assert.equal(warm.programJournal(r),j);events.length=0;assert.equal(j.events('ready').length,2);
  j.dispose();assert.equal(r.info.programs.push,push);assert.equal(r.info.programs.pop,pop);assert.equal(Object.hasOwn(r.info.programs,'push'),false);
  at=40;r.info.programs.push(program(2));assert.equal(j.events('ready').length,2);
});
test('GBFXa journal identifies the actual swap-pop victim in Three r186',()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const r=fixture(),a=program(1),b=program(2),c=program(3,'Việt Nam');r.info.programs.push(a,b,c);
  const j=warm.programJournal(r,{now:()=>50});j.mark('ready');r.info.programs[0]=c;r.info.programs.pop();
  assert.deepEqual(j.events('ready').map(e=>[e.id,e.phase,e.count]),[[1,'release',2]]);
  r.info.programs.pop();assert.equal(j.events('ready')[1].cacheKeySha256,sha('fish-fx-v1'));
  r.info.programs.push(c);assert.equal(j.events('ready').at(-1).cacheKeySha256,sha('Việt Nam'));j.dispose();
});
test('GBFXa marks exclude previous events even at the same timestamp; disposal permits a fresh observer',()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const r=fixture(),j=warm.programJournal(r,{now:()=>0});r.info.programs.push(program(1));j.mark('ready');r.info.programs.push(program(2));
  assert.deepEqual(j.events('ready').map(e=>e.id),[2]);j.dispose();const next=warm.programJournal(r);assert.notEqual(next,j);next.dispose();
});
const samples=()=>Array.from({length:61},(_,i)=>({at:i*1000,count:98}));
test('GBFXa lateVerdict fails closed on missing/short/invalid evidence and catches transient events',()=>{
  const good={events:[],samples:samples(),windowMs:60000};assert.equal(lateVerdict(good).status,'PASS');
  for(const input of [undefined,{},null])assert.equal(lateVerdict(input).status,'FAIL');
  for(const patch of [{events:null},{samples:null},{windowMs:null},{windowMs:59999},{samples:samples().slice(1)},{samples:samples().slice(0,59)},
    {events:[{phase:'create'},{phase:'release'}]},{samples:samples().map((s,i)=>({...s,count:i===20?99:98}))},{samples:[...samples().reverse()]},
    {samples:samples().map((s,i)=>i===10?{...s,at:null}:s)},{samples:samples().map((s,i)=>i===10?{...s,count:null}:s)}])assert.equal(lateVerdict({...good,...patch}).status,'FAIL',JSON.stringify(patch));
});
test('GBFXa static import graph from main does not import programJournal; off guard dominates warmupAPI',()=>{
  const visited=new Set();function walk(file){if(visited.has(file)||!fs.existsSync(file))return;visited.add(file);const text=fs.readFileSync(file,'utf8');
    for(const m of text.matchAll(/(?:import|export)\s+(?!\()([^;'"\n]*?)\s+from\s*['"]([^'"]+)['"]/g)){
      assert.ok(!/\bprogramJournal\b/.test(m[1]),`eager programJournal binding in ${path.relative(root,file)}`);
      if(m[2].startsWith('.'))walk(path.resolve(path.dirname(file),m[2]));
    }
  }walk(path.join(root,'js/main.js'));assert.ok(visited.has(path.join(root,'js/gfx/warmup.js')));
  const index=fs.readFileSync(path.join(root,'js/gfx/index.js'),'utf8');assert.ok(index.indexOf('if(!flags.on)return')<index.indexOf('warmup:warmupAPI(options.renderer)'));
  const source=fs.readFileSync(path.join(root,'js/gfx/warmup.js'),'utf8');assert.ok(!/programJournal\([^)]*\)/.test(source.split('export function warmupAPI')[0].replace(/export function programJournal\([^\n]+/g,'')));
});
test('GBFXa boot journal instruments WebGL creates/deletes and instance array only; probe fails closed',async()=>{
  assert.match(creationInit.toString(),/p\.createProgram=function/);assert.match(creationInit.toString(),/p\.deleteProgram=function/);
  const page={evaluate:async()=>({available:false,events:null})};const result=await probeChecks({page,profile:'T1'});
  assert.equal(result.schema,'hp-xb10-probe-checks/1');assert.equal(result.checks.length,1);assert.equal(result.checks[0].id,'programsFlat');assert.equal(result.checks[0].pass,false);
});

test('GBFXa WebGL harness retains a transient program before hp and resolves a real owner after link',()=>{
  let at=1;const sources=new WeakMap();
  class GL {createProgram(){return {};}linkProgram(p){sources.set(p,{vertex:['vertex'],fragment:['fragment']});}deleteProgram(){}getShaderSource(){return 'source';}}
  const sandbox={WebGL2RenderingContext:GL,performance:{now:()=>at},setInterval:()=>0,clearInterval(){},__xb10LinkedSources:sources};sandbox.window=sandbox;
  vm.runInNewContext('('+creationInit.toString()+')()',sandbox);
  const gl=new GL(),transient=gl.createProgram();gl.linkProgram(transient);at=2;gl.deleteProgram(transient);
  assert.deepEqual(Array.from(sandbox.__gbfxa.events,e=>e.phase),['create','release']);
  assert.equal(sandbox.__gbfxa.records[0].sources.vertex[0],'vertex');
  const r=fixture();r.renderBufferDirect=()=>{};r.properties={get:()=>({currentProgram:r.info.programs.at(-1)})};r.getContext=()=>gl;
  sandbox.__hp={renderer:r,hooks:{on:()=>()=>{}}};sandbox.__gbfxa.observe();
  at=3;const linked=gl.createProgram();gl.linkProgram(linked);const p={...program(7),program:linked};r.info.programs.push(p);
  r.renderBufferDirect(null,null,null,{name:'fixture',type:'MeshBasicMaterial',customProgramCacheKey:()=>p.cacheKey},{name:'real-object',type:'Mesh'});
  assert.equal(sandbox.__gbfxa.records[1].id,7);assert.equal(sandbox.__gbfxa.records[1].owners[0].object,'real-object');
  sandbox.__gbfxa.begin('ready');at=4;r.info.programs.pop();gl.deleteProgram(linked);at=60005;
  const result=sandbox.__gbfxa.finish('ready');assert.equal(result.events.length,1);assert.equal(result.events[0].id,7);assert.equal(result.events[0].phase,'release');
});

test('GBFXa SHA journal agrees with standard vectors across UTF-8 and padding boundaries',()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const r=fixture(),j=warm.programJournal(r);let id=0;
  for(const key of ['', 'abc','Việt Nam',...Array.from({length:12},(_,i)=>'x'.repeat([55,56,57,63,64,65,119,120,127,128,1024,10000][i]))]){
    r.info.programs.push(program(++id,key));assert.equal(j.events().at(-1).cacheKeySha256,sha(key));
  }
  j.dispose();
});
test('GBFXa warmup API exposes the reused journal and preserves existing array descriptors',()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const r=fixture();Object.defineProperty(r.info.programs,'push',{value:Array.prototype.push,enumerable:true,writable:true,configurable:true});
  const original=Object.getOwnPropertyDescriptors(r.info.programs),api=warm.warmupAPI(r);
  assert.equal(api.journal,warm.programJournal(r));api.journal.mark('ready');r.info.programs.push(program(1));
  assert.equal(api.journal.events('ready').length,1);assert.equal(api.snapshot().count,1);
  r.info.programs.pop();api.journal.dispose();assert.deepEqual(Object.getOwnPropertyDescriptors(r.info.programs),original);
});

test('GBFXa detached late owners retain the live actor/icon and the caller entropy stream',async()=>{
  assert.equal(typeof warm.programJournal,'function','missing export: programJournal');
  const T=await import('three'),{installLateWarm}=await import('../js/gfx/late_warm.js');
  const scene=new T.Scene(),group=new T.Group(),material=new T.MeshBasicMaterial(),geometry=new T.BoxGeometry();
  const body=new T.Mesh(geometry,material);group.add(body);
  const iconMaterial=new T.MeshBasicMaterial({map:new T.Texture(),transparent:true,depthTest:false,side:T.DoubleSide,toneMapped:false});
  const icons=new T.InstancedMesh(new T.PlaneGeometry(),iconMaterial,1);icons.renderOrder=1000;icons.count=0;scene.add(icons);
  const original=Math.random,player={group,gender:'male',ready:Promise.resolve()};let callerCalls=0;
  Math.random=()=>{callerCalls++;return .25;};let late;
  try{
    late=installLateWarm({hp:{scene,player,tier:1},profile:'T1'});await late.ready;
    assert.equal(callerCalls,0);assert.equal(icons.instanceColor,null);assert.equal(icons.count,0);assert.equal(icons.parent,scene);
    assert.equal(body.geometry,geometry);assert.equal(body.material,material);assert.deepEqual(group.children,[body]);
    assert.equal(late.owners.at(-1).isInstancedMesh,true);assert.notEqual(late.owners.at(-1).instanceColor,null);
    let target='saved',compiled=0;
    await warm.warmAll({getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},async compileAsync(){compiled++;}},new T.PerspectiveCamera(),{profile:'T1',lightingScene:scene});
    assert.ok(compiled>0);assert.equal(target,'saved');assert.equal(callerCalls,4,'only caller-created PerspectiveCamera consumes its four UUID words');
  }finally{Math.random=original;late?.dispose();}
});

test('GBFXaFU timer sampling survives zero rendered frames without backfilling a stall',()=>{
  let at=0,tick;
  class GL {createProgram(){return {};}linkProgram(){}deleteProgram(){}}
  const sandbox={WebGL2RenderingContext:GL,performance:{now:()=>at},setInterval:fn=>{tick=fn;return 1;},clearInterval(){}};sandbox.window=sandbox;
  sandbox.__hp={renderer:{...fixture(),getContext:()=>new GL(),renderBufferDirect(){}},hooks:{on:()=>()=>{}}};
  vm.runInNewContext('('+creationInit.toString()+')()',sandbox);
  const state=sandbox.__gbfxa;state.begin('stall');at=20000;tick();
  assert.equal(state.samples.length,2,'one delayed callback is one observation');
  assert.equal(state.coverage().coverageMs,20000);
  assert.equal(lateVerdict(state.finish('stall')).pass,false,'wall time alone cannot replace missing samples');
  state.begin('longer');for(let i=1;i<=61;i++){at+=2000;tick();}
  at++;const result=state.finish('longer');assert.equal(result.frames,0);assert.equal(lateVerdict(result).pass,true);
});

test('GBFXaFU off comparison requires both flags, a settled capture and identical linked SHA sets',()=>{
  const result=()=>({sessions:['T3','T1'].flatMap(profile=>[null,'0'].map(flag=>({profile,flag,closed:true,pageerrors:[],consoleErrors:[],settle:{pass:true},rows:{off:{inert:true,sourceSet:['a','b']}}})))});
  assert.ok(compareOff(result(),result()).every(r=>r.pass));
  for(const change of [r=>r.sessions.pop(),r=>r.sessions[0].settle.pass=false,r=>r.sessions[0].rows.off.sourceSet.push('c'),r=>r.sessions[0].rows.off.inert=false]){
    const final=result();change(final);assert.ok(compareOff(result(),final).some(r=>!r.pass));
  }
});

test('GBFXaFU persistent character depth uses the live cache layout and survives caster removal',async()=>{
  const T=await import('three'),{createShadowCache,createDepthProxy}=await import('../js/gfx/shadow/cache.js');
  assert.equal(typeof createDepthProxy,'function','cache must provide the retained warm proxy factory');
  const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera();sun.castShadow=true;scene.add(sun);
  const material=new T.MeshStandardMaterial({map:new T.Texture(),alphaTest:.5}),geometry=new T.BoxGeometry();
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(geometry.attributes.position.count*4),4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*4),4));
  const source=new T.SkinnedMesh(geometry,material),bone=new T.Bone();source.add(bone);source.bind(new T.Skeleton([bone]));source.name='char1';source.castShadow=true;source.userData.gfxSys='actors';scene.add(source);
  let target=null,live,liveDisposals=0,retainedDisposals=0;
  const renderer={info:{render:{calls:0},autoReset:true},autoClear:true,getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    getClearColor:c=>c.set(0),getClearAlpha:()=>1,setClearColor(){},clear(){},getViewport:v=>v.set(0,0,1,1),setViewport(){},
    getScissor:v=>v.set(0,0,1,1),setScissor(){},getScissorTest:()=>false,setScissorTest(){},render(root){live??=root.children.find(o=>o.name==='gfx4b_depth_char1');},
    async compileAsync(root,_camera,lighting){assert.equal(lighting,undefined,'depth must inherit the empty cache lighting scene');const proxy=root.children[0];assert.equal(proxy.isSkinnedMesh,true);assert.equal(proxy.skeleton,source.skeleton);assert.equal(proxy.geometry,geometry);assert.equal(proxy.material,retained.depths);}};
  const cache=createShadowCache({renderer,scene,sun,camera,profile:'T3'}),retained=createDepthProxy(source);
  retained.depths.addEventListener('dispose',()=>retainedDisposals++);
  const unregister=warm.registerWarm({id:'gbfxafu.depth.test',object:retained.proxy,profiles:['T3']});
  try{
    await warm.warmAll(renderer,camera,{profile:'T3',lightingScene:scene});cache.update({sunDir:{x:0,y:1,z:0}});
    assert.ok(live);assert.notEqual(live.material,retained.depths);live.material.addEventListener('dispose',()=>liveDisposals++);
    for(const key of ['depthPacking','side','map','alphaMap','alphaTest','toneMapped','blending'])assert.equal(retained.depths[key],live.material[key],key);
    assert.equal(retained.depths.customProgramCacheKey(),live.material.customProgramCacheKey());
    assert.equal(retained.proxy.parent,null);source.removeFromParent();cache.update({sunDir:{x:0,y:1,z:0}});
    assert.equal(liveDisposals,1);assert.equal(retainedDisposals,0,'warm owner retains its material when the live owner leaves');
    cache.dispose();assert.equal(retainedDisposals,0);assert.equal(source.material,material);assert.equal(source.geometry,geometry);
  }finally{unregister();retained.dispose();retained.dispose();cache.dispose();source.skeleton.dispose();geometry.dispose();material.map.dispose();material.dispose();}
  assert.equal(retainedDisposals,1,'teardown releases the retained program owner exactly once');
});

test('GBFXaFU late character actually registers persistent packed depth only for mapped-shadow profiles',async()=>{
  const T=await import('three'),{installLateWarm}=await import('../js/gfx/late_warm.js');
  for(const [profile,tier]of [['T3',3],['T1',1]]){
    const scene=new T.Scene(),group=new T.Group(),geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial();
    const body=new T.Mesh(geometry,material);body.name='char1';group.add(body);
    const late=installLateWarm({hp:{scene,tier,player:{group,gender:'male',ready:Promise.resolve()}},profile});
    try{
      await late.ready;const depths=warm.listWarm().filter(e=>e.material?.isMeshDepthMaterial);
      assert.equal(depths.length,profile==='T3'?1:0);assert.equal(body.parent,group);assert.equal(group.parent,null);
      if(depths.length){assert.equal(depths[0].material.depthPacking,T.RGBADepthPacking);assert.deepEqual(depths[0].targets,['scene']);}
    }finally{late.dispose();geometry.dispose();material.dispose();}
    assert.equal(warm.listWarm().filter(e=>e.material?.isMeshDepthMaterial).length,0);
  }
});

test('GBFXaFU importing the late module touches no browser globals or caller entropy',()=>{
  const code=`import {register} from 'node:module';register('./tests/net/loader.mjs',import.meta.url);await import('three');for(const key of ['window','document','navigator','location','localStorage'])Object.defineProperty(globalThis,key,{configurable:true,get(){throw Error('browser global during import: '+key);}});Math.random=()=>{throw Error('caller entropy during import');};await import('./js/gfx/late_warm.js');`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:root,encoding:'utf8',timeout:15000});
  assert.equal(result.status,0,result.stderr);
});

test('GBFXaFU retains the real NPC depth when the player warmer only has a procedural fallback',async()=>{
  const T=await import('three'),{installLateWarm}=await import('../js/gfx/late_warm.js');
  for(const [profile,tier]of [['T3',3],['T1',1]]){
    const scene=new T.Scene(),group=new T.Group(),geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial();
    const fallback=new T.Mesh(geometry,material);fallback.customDepthMaterial=new T.MeshDepthMaterial();group.add(fallback);
    let requested=0,released=0,disposals=0;
    const characters=new T.Group(),body=new T.SkinnedMesh(geometry,material);body.name='char1';body.castShadow=true;characters.add(body);
    let done=false;characters.userData.hpWarmReleaseGeometry=()=>{if(!done){done=true;released++;}};
    const npc4={async warmupVariants({sync}){requested++;assert.equal(typeof sync,'function');return [characters];}};
    const late=installLateWarm({hp:{scene,tier,player:{group,ready:Promise.resolve()},npc4},profile});
    try{
      await late.ready;
      const depth=warm.listWarm().find(e=>e.material?.isMeshDepthMaterial&&e.material.customProgramCacheKey()===T.Material.prototype.onBeforeCompile.toString());
      assert.equal(requested,profile==='T3'?1:0,'use the NPC factory only for mapped shadows');
      assert.equal(!!depth,profile==='T3','NPC char1 keeps its default depth key, unlike the fallback custom packed suffix');
      if(depth)depth.material.addEventListener('dispose',()=>disposals++);
      assert.equal(released,0);assert.equal(characters.parent,null);assert.equal(body.parent,characters);
    }finally{late.dispose();late.dispose();fallback.customDepthMaterial.dispose();geometry.dispose();material.dispose();}
    assert.equal(released,profile==='T3'?1:0);assert.equal(disposals,profile==='T3'?1:0);
    assert.equal(warm.listWarm().filter(e=>e.material?.isMeshDepthMaterial).length,0);
  }
});
test('GBFXa late_warm.js is not statically imported by gfx/index.js (gfx2 off never fetches it)',()=>{
  const src=fs.readFileSync(path.join(root,'js/gfx/index.js'),'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
  assert.equal(/^\s*import\b[^;]*late_warm/m.test(src),false,'static import of late_warm.js');
  assert.match(src,/import\(\s*['"]\.\/late_warm\.js['"]\s*\)/);
});
