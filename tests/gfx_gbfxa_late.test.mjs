import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as warm from '../js/gfx/warmup.js';
import {lateVerdict,creationInit} from '../tools/qa/gfx/gbfxa_late.mjs';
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
