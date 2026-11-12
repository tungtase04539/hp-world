import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gzipSync} from 'node:zlib';

const root=new URL('../../',import.meta.url);
const placement=new URL('../cityx_placement.test.mjs',import.meta.url);
const probe=new URL('./fixtures/nx255/import_probe.mjs',import.meta.url);

async function runPlacementChild(pattern,{dataDir,expectedExit=0}={}){
  const args=['--import',fileURLToPath(new URL('../net/register.mjs',import.meta.url)),
    '--import',fileURLToPath(probe),'--test','--test-concurrency=1','--test-reporter=tap',
    ...(pattern?['--test-name-pattern',pattern]:[]),fileURLToPath(placement)];
  const child=spawn(process.execPath,args,{cwd:fileURLToPath(root),detached:process.platform!=='win32',
    env:{...process.env,NODE_TEST_CONTEXT:undefined,CITYX_DATA_DIR:dataDir},stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='',timedOut=false;
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',data=>{stdout+=data;});child.stderr.on('data',data=>{stderr+=data;});
  const stop=()=>{
    if(!child.pid)return;
    try{
      if(process.platform==='win32')child.kill('SIGKILL');
      else process.kill(-child.pid,'SIGKILL');
    }catch(error){if(error.code!=='ESRCH')throw error;}
  };
  const closed=new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.once('close',(code,signal)=>resolve({code,signal}));
  });
  const timer=setTimeout(()=>{timedOut=true;stop();},120000);
  try{
    const result=await closed;
    assert.equal(timedOut,false,`placement child timed out\n${stderr}`);
    assert.equal(result.signal,null,stderr);
    assert.equal(result.code,expectedExit,`${stdout}\n${stderr}`);
    const reports=[...stdout.matchAll(/NX255_IMPORT_READS (\{[^\n]+\})/g)].map(match=>JSON.parse(match[1]));
    assert.ok(reports.length>0,`owned preload must report its read count\n${stdout}\n${stderr}`);
    return {stdout,reports,reads:reports.reduce((sum,row)=>sum+row.reads,0)};
  }finally{
    clearTimeout(timer);
    stop();
    await closed.catch(()=>{});
  }
}

test('eager tile reads stay zero when the existing placement file has no matching test',async t=>{
  const result=await runPlacementChild('^NX255_DELIBERATELY_UNMATCHED_IMPORT_ONLY$');
  t.diagnostic(`NX255_EAGER ${JSON.stringify({reads:result.reads,reports:result.reports})}`);
  assert.equal(result.reads,0,'no eager tile .json.gz reads when no placement test runs');
  assert.doesNotMatch(result.stdout,/NX255_PLACEMENT_AUDIT|ok [0-9]+ - no shipped prop|ok [0-9]+ - actual widened/);
});

test('the full shipped placement file validates the unchanged tile, prop and curb inventory',async t=>{
  const result=await runPlacementChild();
  const coverage=JSON.parse(result.stdout.match(/NX255_PLACEMENT_AUDIT (\{[^\n]+\})/)?.[1]||'null');
  assert.ok(coverage,'the shipped audit must actually run');
  assert.deepEqual(coverage.checked,{tiles:104,props:30991,curbs:128329});
  assert.deepEqual(coverage.violations,{props:0,curbs:0});
  assert.deepEqual(coverage.samples,[]);
  assert.equal(result.reads,208,'both complete passes must decode all 104 shipped tiles');
  assert.match(result.stdout,/ok [0-9]+ - no shipped prop or horizontal kerb cap/);
  assert.match(result.stdout,/ok [0-9]+ - actual widened and foreign carriageways/);
  assert.match(result.stdout,/# pass 2\n/);
  assert.match(result.stdout,/# skipped 0\n/);
  t.diagnostic(`NX255_SHIPPED ${JSON.stringify({reads:result.reads,...coverage})}`);
});

function encodedMesh(triangles,kinds=triangles.map(()=>6)){
  const attribute=values=>({type:values.constructor.name,data:Buffer.from(values.buffer).toString('base64')});
  return {
    position:attribute(Float32Array.from(triangles.flat(2))),
    index:attribute(Uint16Array.from(triangles.flatMap((_,i)=>[i*3,i*3+1,i*3+2]))),
    aFac:attribute(Uint8Array.from(kinds.flatMap(kind=>[0,0,kind,0,0,0,kind,0,0,0,kind,0]))),
  };
}

function fixture(rows,roadSeam=10){
  return {manifest:{tileSize:16,roadAudit:{roadSeam},tiles:rows.map(([key],x)=>({key,x,z:0,file:`${key}.json.gz`}))},
    tiles:Object.fromEntries(rows)};
}

// Frozen independent oracle for SMALL self-made fixtures only. This retains
// the original audit's all-payload traversal, barycentric math, normal filter,
// spatial bins and seam predicate. Never use it to load the shipped inventory.
function frozenOracle({manifest,tiles}){
  const cells=new Map(),C=16,curbs=[],props=[];
  const unpack=g=>Object.fromEntries(Object.entries(g).map(([k,a])=>{
    const b=Uint8Array.from(Buffer.from(a.data,'base64'));return [k,new globalThis[a.type](b.buffer)];
  }));
  const height=(v,x,z)=>{
    const [a,b,c]=v,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-10)return null;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
    return u>=-1e-7&&w>=-1e-7&&u+w<=1+1e-7?u*a[1]+w*b[1]+(1-u-w)*c[1]:null;
  };
  for(const [ordinal,row] of manifest.tiles.entries()){
    const t=tiles[row.key];
    t.props.forEach((p,index)=>props.push({p,index,row,ordinal}));
    for(const [kind,encoded] of Object.entries(t.meshes)){
      if(!/^(roads|roadsBand|ground)$/.test(kind))continue;const g=unpack(encoded);
      for(let k=0;k<g.index.length;k+=3){
        const ids=Array.from(g.index.slice(k,k+3)),v=ids.map(i=>Array.from(g.position.slice(i*3,i*3+3)));
        const a=v[0],b=v[1],c=v[2],nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        if(Math.abs(ny)/Math.hypot(nx,ny,nz)<.95)continue;
        if(kind==='ground'){if(g.aFac[ids[0]*4+2]===6)curbs.push({v,index:k/3,row,ordinal});continue;}
        const r={v,band:kind==='roadsBand'};
        for(let x=Math.floor(Math.min(...v.map(p=>p[0]))/C);x<=Math.floor(Math.max(...v.map(p=>p[0]))/C);x++)
          for(let z=Math.floor(Math.min(...v.map(p=>p[2]))/C);z<=Math.floor(Math.max(...v.map(p=>p[2]))/C);z++){
            const key=`${x},${z}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(r);
          }
      }
    }
  }
  const roadAt=(x,z)=>{
    for(const r of cells.get(`${Math.floor(x/C)},${Math.floor(z/C)}`)||[]){
      if(r.band?Math.hypot(x,z)>manifest.roadAudit.roadSeam:Math.hypot(x,z)<=manifest.roadAudit.roadSeam)continue;
      if(height(r.v,x,z)!==null)return true;
    }return false;
  };
  const failures=[];
  const badProps=props.filter(({p})=>roadAt(p[0],p[1]));
  for(const {p,index,row,ordinal} of badProps)failures.push({ordinal,kind:'prop',tile:row.key,index,point:[p[0],p[1]]});
  let badCurbs=0;
  for(const {v,index,row,ordinal} of curbs){
    const hit=[...v,[0,1,2].map(i=>v.reduce((s,p)=>s+p[i],0)/3)].find(p=>roadAt(p[0],p[2]));
    if(hit){badCurbs++;failures.push({ordinal,kind:'curb',tile:row.key,index,point:[hit[0],hit[2]]});}
  }
  failures.sort((a,b)=>a.ordinal-b.ordinal||(a.kind===b.kind?a.index-b.index:a.kind==='prop'?-1:1));
  return Object.freeze({violations:{props:badProps.length,curbs:badCurbs},
    samples:failures.slice(0,8).map(({ordinal,...sample})=>sample),
    checked:{tiles:manifest.tiles.length,props:props.length,curbs:curbs.length}});
}

function revocableTile(value,onProps){
  const revokers=[],seen=new WeakMap();
  function wrap(target){
    if(!target||typeof target!=='object')return target;
    if(seen.has(target))return seen.get(target);
    const {proxy,revoke}=Proxy.revocable(target,{get(object,key,receiver){
      if(object===value&&key==='props')onProps();
      return wrap(Reflect.get(object,key,receiver));
    }});
    seen.set(target,proxy);revokers.push(revoke);return proxy;
  }
  return {tile:wrap(value),revoke:()=>revokers.forEach(revoke=>revoke())};
}

async function auditFixture(input){
  const {auditCityxPlacement}=await import('../../tools/qa/cityx_placement_audit.mjs');
  const before=structuredClone(input),expected=frozenOracle(input),calls=[];
  let revoke=()=>{};
  try{
    const actual=auditCityxPlacement({manifest:input.manifest,readTile:row=>{
      revoke();
      const ordinal=calls.length,pass=Math.floor(ordinal/input.manifest.tiles.length);
      assert.strictEqual(row,input.manifest.tiles[ordinal%input.manifest.tiles.length],'read the original manifest row in order');
      calls.push(row.key);
      const lease=revocableTile(structuredClone(input.tiles[row.key]),()=>assert.equal(pass,1,'props are examined only after the road pass'));
      revoke=lease.revoke;return lease.tile;
    }});
    revoke();
    assert.deepEqual(calls,[...input.manifest.tiles,...input.manifest.tiles].map(row=>row.key),'exactly two complete ordered passes without missing or duplicate rows');
    assert.deepEqual(actual,expected,'counts and first samples equal the frozen independent oracle');
    assert.deepEqual(input,before,'audit must not mutate its inputs');
    return actual;
  }finally{revoke();}
}

test('a prop and curb corner are detected across tile and spatial-bin boundaries',async()=>{
  const actual=await auditFixture(fixture([
    ['west',{props:[[15.5,17],[30,30]],meshes:{ground:encodedMesh([[[15.5,0,17],[13,0,17],[13,0,13]]])}}],
    ['east',{props:[],meshes:{roads:encodedMesh([[[15,2,16],[24,2,16],[15,2,24]]])}}],
  ]));
  assert.deepEqual(actual,{violations:{props:1,curbs:1},checked:{tiles:2,props:2,curbs:1},samples:[
    {kind:'prop',tile:'west',index:0,point:[15.5,17]},
    {kind:'curb',tile:'west',index:0,point:[15.5,17]},
  ]});
});

test('every curb corner and a centroid-only intersection are independently checked',async()=>{
  const corner=[[15.5,0,17],[13,0,17],[13,0,13]];
  for(let i=0;i<3;i++){
    const v=[...corner.slice(i),...corner.slice(0,i)];
    const actual=await auditFixture(fixture([
      ['cap',{props:[],meshes:{ground:encodedMesh([v])}}],
      ['road',{props:[],meshes:{roads:encodedMesh([[[15,2,16],[24,2,16],[15,2,24]]])}}],
    ]));
    assert.equal(actual.violations.curbs,1,`corner rotation ${i}`);
    assert.deepEqual(actual.samples[0].point,[15.5,17]);
  }
  const actual=await auditFixture(fixture([
    ['cap',{props:[],meshes:{ground:encodedMesh([[[12,0,12],[24,0,12],[12,0,24]]])}}],
    ['road',{props:[],meshes:{roads:encodedMesh([[[15,2,15],[18,2,15],[15,2,18]]])}}],
  ]));
  assert.equal(actual.violations.curbs,1);
  assert.deepEqual(actual.samples[0].point,[16,16]);
});

test('degenerate and nearly degenerate triangles cannot become carriageway hits',async()=>{
  const actual=await auditFixture(fixture([
    ['empty',{props:[],meshes:{}}],
    ['thin',{props:[[36,0],[40.25,1e-12]],meshes:{roads:encodedMesh([
      [[32,2,0],[36,2,0],[40,2,0]],[[40,2,0],[41,2,0],[40,2,1e-11]],
    ])}}],
  ]));
  assert.deepEqual(actual.violations,{props:0,curbs:0});
  assert.deepEqual(actual.checked,{tiles:2,props:2,curbs:0});
});

test('roadsBand owns the seam itself and its interior while roads owns the exterior',async()=>{
  const actual=await auditFixture(fixture([
    ['placements',{props:[[9,-1],[11,-1],[10,0],[-9,-1],[-11,-1],[-10,0]],meshes:{}}],
    ['surfaces',{props:[],meshes:{
      roads:encodedMesh([[[8,2,-2],[12,2,-2],[12,2,2]]]),
      roadsBand:encodedMesh([[[-12,2,-2],[-8,2,-2],[-12,2,2]]]),
    }}],
  ]));
  assert.deepEqual(actual.violations,{props:3,curbs:0});
  assert.deepEqual(actual.samples.map(sample=>sample.index),[1,3,5]);
});

test('normal threshold, first-vertex curb category and negative bins retain original semantics',async()=>{
  const actual=await auditFixture(fixture([
    ['placements',{props:[[66,2],[82,2],[-16,-17]],meshes:{ground:encodedMesh([
      [[50,0,0],[60,3.2,0],[50,0,10]],[[80,0,0],[90,3.4,0],[80,0,10]],
      [[100,0,0],[110,0,0],[100,0,10]],
    ],[6,6,5])}}],
    ['roads',{props:[],meshes:{roads:encodedMesh([
      [[64,0,0],[74,3.2,0],[64,0,10]],[[80,0,0],[90,3.4,0],[80,0,10]],
      [[-20,2,-20],[-12,2,-20],[-20,2,-12]],
    ])}}],
  ]));
  assert.deepEqual(actual.violations,{props:2,curbs:0});
  assert.deepEqual(actual.checked,{tiles:2,props:3,curbs:1});
  assert.deepEqual(actual.samples.map(sample=>sample.index),[0,2]);
});

test('elevated foreign carriageways block their footprint and leave off-road placements safe',async()=>{
  const actual=await auditFixture(fixture([
    ['placements',{props:[[105,105],[90,90]],meshes:{ground:encodedMesh([
      [[105,80,105],[106,80,105],[105,80,106]],[[90,80,90],[91,80,90],[90,80,91]],
    ])}}],
    ['foreign',{props:[],meshes:{roads:encodedMesh([[[100,40,100],[120,42,100],[100,40,120]]])}}],
  ]));
  assert.deepEqual(actual.violations,{props:1,curbs:1});
  assert.deepEqual(actual.checked,{tiles:2,props:2,curbs:2});
  assert.deepEqual(actual.samples.map(sample=>sample.index),[0,0]);
});

test('violation totals remain complete after the first eight compact samples',async()=>{
  const input=fixture([
    ['first',{props:[[101,101]],meshes:{ground:encodedMesh([[[101,0,101],[102,0,101],[101,0,102]]])}}],
    ['many',{props:Array.from({length:12},(_,i)=>[101+i/8,101]),meshes:{ground:encodedMesh(
      Array.from({length:12},()=>[[101,0,101],[102,0,101],[101,0,102]]))}}],
    ['road',{props:[],meshes:{roads:encodedMesh([[[100,2,100],[120,2,100],[100,2,120]]])}}],
  ]);
  const actual=await auditFixture(input);
  assert.deepEqual(actual.violations,{props:13,curbs:13});
  assert.equal(actual.samples.length,8);
  assert.deepEqual(actual.samples.slice(0,3),[
    {kind:'prop',tile:'first',index:0,point:[101,101]},
    {kind:'curb',tile:'first',index:0,point:[101,101]},
    {kind:'prop',tile:'many',index:0,point:[101,101]},
  ]);
  assert.deepEqual(actual.samples.at(-1),{kind:'prop',tile:'many',index:5,point:[101.625,101]});
  const safe=await auditFixture(fixture([['safe',{props:[[101,101]],meshes:{}}]]));
  assert.deepEqual(safe.violations,{props:0,curbs:0},'independent calls must not retain a previous road index');
});

test('the existing safe-curb lower bound rejects 100 and accepts 101 caps',async t=>{
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx255-placement-'));
  try{
    for(const count of [100,101]){
      const input=fixture([['safe',{props:[],meshes:{ground:encodedMesh(
        Array.from({length:count},()=>[[40,0,40],[41,0,40],[40,0,41]]))}}]]);
      fs.writeFileSync(path.join(scratch,'manifest.json'),JSON.stringify(input.manifest));
      fs.writeFileSync(path.join(scratch,'safe.json.gz'),gzipSync(JSON.stringify(input.tiles.safe)));
      const result=await runPlacementChild(undefined,{dataDir:scratch,expectedExit:count===100?1:0});
      assert.equal(result.reads,2);
      if(count===100){
        assert.match(result.stdout,/retain safe kerbs/);
        t.diagnostic(`NX255_SAFE_CURBS_RED\n${result.stdout}`);
      }
      const coverage=JSON.parse(result.stdout.match(/NX255_PLACEMENT_AUDIT (\{[^\n]+\})/)[1]);
      assert.deepEqual(coverage.checked,{tiles:1,props:0,curbs:count});
      assert.deepEqual(coverage.violations,{props:0,curbs:0});
      t.diagnostic(`NX255_SAFE_CURBS count=${count} childExit=${count===100?1:0} reads=${result.reads}`);
    }
  }finally{fs.rmSync(scratch,{recursive:true,force:true});}
});
