import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const root=fileURLToPath(new URL('../',import.meta.url));
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/ring_a_ne/sector_input.json',import.meta.url)));
const dir=path.join(root,'content/cityx/ring_a/ne');
const driverUrl=new URL('../tools/data/ring_a_ne.mjs',import.meta.url);
const driver=await import(driverUrl.href).catch(e=>{
  if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===driverUrl.href)return {};
  throw e;
});
const readIndex=()=>{try{return JSON.parse(fs.readFileSync(path.join(dir,'sector.json')));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const sha=b=>createHash('sha256').update(b).digest('hex');
const sectorsBytes=fs.readFileSync(path.join(root,'tools/data/ring/sectors.json'));
const sectors=JSON.parse(sectorsBytes);
const csvSha256='32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const noIndex=readIndex()?'':'R1b NO-GO: no sector.json committed (R1bFU)';
const valid=()=>({sector:structuredClone(fixture),sectors,sectorsSha256:sha(sectorsBytes),csvSha256,sourceCsvSha256:csvSha256,pinnedCsvSha256:csvSha256});

test('R1b covers all owned keys',{skip:noIndex},()=>{
  const s = readIndex() ?? {ownedKeys:[]};
  const missing = fixture.ownedKeys.filter(k => !s.ownedKeys.includes(k));
  assert.equal(missing.length, 0, 'R1b missing ' + missing.length + ' owned keys');
});

test('R1b quadrant rule preserves exactly the fixture, including B-border keys',()=>{
  assert.equal(typeof driver.quadrantKeys,'function');
  assert.deepEqual(driver.quadrantKeys(sectors),[...fixture.ownedKeys].sort());
  assert.equal(fixture.ownedKeys.length,146);
  assert.equal(Object.values(fixture.sourceRingByKey).filter(r=>r==='B').length,13);
  const s=readIndex();if(!s)return;
  assert.deepEqual(s.ownedKeys,[...fixture.ownedKeys].sort());
  assert.deepEqual(s.sourceRingByKey,fixture.sourceRingByKey);
  assert.deepEqual(Object.keys(s.cells).sort(),s.ownedKeys);
  assert.equal(new Set(s.ownedKeys).size,146);
});

test('R1b index pins committed inventories and every payload descriptor',{skip:noIndex},()=>{
  const s=readIndex();assert.ok(s);
  assert.equal(s.schema,'hp.ring-a.sector/1');assert.equal(s.quadrant,'ne');
  assert.equal(s.tile,450);assert.equal(s.playableRadius,6000);
  assert.equal(s.sources.csvSha256,csvSha256);assert.equal(s.sources.sectorsSha256,sha(sectorsBytes));
  assert.ok(Object.keys(s.sources.toolShas).length>=9);
  for(const [file,digest]of Object.entries(s.sources.toolShas))assert.equal(sha(fs.readFileSync(path.join(root,file))),digest,file);
  for(const file of ['seams.json','graph.json.gz','water.json.gz','rows.proposed.json']){
    assert.equal(sha(fs.readFileSync(path.join(dir,file))),s.inventories[file],file);
  }
  for(const [key,c]of Object.entries(s.cells)){
    assert.equal(c.records,c.sourceRecords,key);assert.ok(c.files.length>=3,key);
    assert.ok(c.files.some(f=>f.path==='ring-cell.json.gz'),key);
    for(const f of c.files){assert.match(f.sha256Raw,/^[a-f0-9]{64}$/);assert.match(f.sha256Semantic,/^[a-f0-9]{64}$/);assert.ok(Number.isInteger(f.bytes)&&f.bytes>0);assert.ok(!f.path.includes('..')&&!path.isAbsolute(f.path));}
    for(const tier of ['T3','T2','T2M','T1','T0'])for(const metric of ['calls','tris','geometryBytes'])assert.ok(Number.isFinite(c.profiles[tier][metric])&&c.profiles[tier][metric]>=0);
  }
  assert.equal(s.determinism.verified,true);assert.equal(s.status,'measured');
  assert.ok(fs.readdirSync(dir).reduce((n,f)=>n+fs.statSync(path.join(dir,f)).size,0)<=4*1024**2);
});

test('R1b seam endpoints are reciprocal fields and inventories are candidates only',{skip:noIndex},()=>{
  const seams=JSON.parse(fs.readFileSync(path.join(dir,'seams.json')));
  assert.ok(seams.ports.length>0);
  const owned=new Set(fixture.ownedKeys),ids=new Set();
  for(const p of seams.ports){
    assert.ok(p.id&&!ids.has(p.id));ids.add(p.id);
    assert.equal(p.fromQuadrant,'ne');assert.ok(owned.has(p.fromKey));
    assert.ok(p.toKey);if(!p.radius)assert.notEqual(p.toKey,p.fromKey);
    assert.ok(p.toQuadrant&&p.toQuadrant!=='ne');
    assert.equal(p.pairKeys.join('|'),[p.fromKey,p.toKey].sort().join('|'));
    assert.ok(p.ownerKey);assert.equal(p.point.length,2);assert.ok(p.point.every(Number.isFinite));
    assert.ok(p.nodeIds.length===2||p.source==='road'||p.source==='alley');
    assert.ok(p.layer===null||Number.isFinite(p.layer));assert.ok('oneway' in p&&'bridge' in p);
  }
  const graph=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,'graph.json.gz'))));
  const nodeIds=new Set(graph.nodes.map(n=>n.id));
  for(const e of graph.edges){assert.ok(nodeIds.has(e.a)&&nodeIds.has(e.b));assert.ok(e.pts.length>=2);}
  const water=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,'water.json.gz'))));
  for(const p of water.polygons){assert.ok(Array.isArray(p.holes));assert.ok(p.outer.length>=3);}
  for(const b of water.bridges)assert.equal(b.rendered,false);
  const rows=JSON.parse(fs.readFileSync(path.join(dir,'rows.proposed.json')));
  assert.equal(rows.candidatesOnly,true);
  for(const r of rows.entries){assert.ok(owned.has(r.key));assert.equal(r.sourceRing,fixture.sourceRingByKey[r.key]);assert.equal(typeof r.eligible,'boolean');assert.ok(r.reason);}
  for(const file of ['seams.json','graph.json.gz','water.json.gz','rows.proposed.json']){
    const b=fs.readFileSync(path.join(dir,file)),text=(file.endsWith('.gz')?gunzipSync(b):b).toString();
    assert.doesNotMatch(text,/"(?:name|streetName|streetKey|tags|operator|brand)"\s*:/,file);
  }
});

test('R1b records all tier aggregates and makes no budget fit claim',{skip:noIndex},()=>{
  const s=readIndex();assert.ok(s);assert.equal(s.budget.claim,'none');assert.equal(s.budget.fits,null);
  assert.equal(s.budget.basis,'hp.gfx.ring-options/1');
  for(const tier of ['T3','T2','T2M','T1','T0'])for(const metric of ['calls','tris','geometryBytes']){
    const values=Object.values(s.cells).map(c=>c.profiles[tier][metric]).sort((a,b)=>a-b);
    const stat=s.budget.profiles[tier][metric];
    assert.equal(stat.sum,values.reduce((a,b)=>a+b,0));assert.equal(stat.max,values.at(-1));
    assert.equal(stat.p95,values[Math.ceil(values.length*.95)-1]);
    assert.ok(stat.ratios.ringOptions.p95>=0&&stat.ratios.ringBudget.p95>=0);
  }
  assert.deepEqual(s.hostItems.filter(i=>i.kind==='mix-over-cap').map(i=>i.key).sort(),Object.entries(s.cells).filter(([,c])=>c.mix.some(m=>m.overCap&&!m.waived)).map(([k])=>k).sort());
});

test('R1b verifyInputs accepts pinned inputs and rejects missing, extra and duplicate keys',()=>{
  assert.equal(typeof driver.verifyInputs,'function');assert.doesNotThrow(()=>driver.verifyInputs(valid()));
  for(const change of [s=>s.ownedKeys.pop(),s=>s.ownedKeys.push('99,-99'),s=>s.ownedKeys.push(s.ownedKeys[0])]){
    const input=valid();change(input.sector);assert.throws(()=>driver.verifyInputs(input),/key drift/i);
  }
  const input=valid();input.sector.sourceRingByKey['0,-14']='A';assert.throws(()=>driver.verifyInputs(input),/sourceRing/i);
});

test('R1b verifyInputs rejects CSV and sector provenance drift before partitioning',()=>{
  assert.equal(typeof driver.verifyInputs,'function');
  for(const field of ['csvSha256','sourceCsvSha256','pinnedCsvSha256','sectorsSha256']){
    const input=valid();input[field]='0'.repeat(64);assert.throws(()=>driver.verifyInputs(input),/sha|pin/i);
  }
  const input=valid();input.sector.source.sha256='0'.repeat(64);assert.throws(()=>driver.verifyInputs(input),/sha|pin/i);
});

test('R1b inventories retain crossing edges, endpoint IDs, water holes and radial road ports',()=>{
  assert.equal(typeof driver.sectorInventories,'function');
  const square=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  const graph={schema:'hp.ring.graph/1',nodes:[{id:1,x:-100,z:-2000},{id:2,x:1000,z:-2000},{id:3,x:100,z:-1500},{id:4,x:100,z:-2100}],edges:[
    {w:20,s:0,a:1,b:2,pts:[[-100,-2000],[1000,-2000]],layer:1,ow:1,br:1,name:'discard'},
    {w:21,s:0,a:3,b:4,pts:[[100,-1500],[100,-2100]],layer:0,ow:0,br:0}
  ]};
  const output=driver.sectorInventories({ownedKeys:['0,-5','0,-4'],sourceRingByKey:{'0,-5':'B','0,-4':'A'},graph,
    roads:{roads:[],alleys:[]},bridges:{bridges:[{id:20,sectors:['0,-5'],layer:1,name:'discard'}]},
    water:{schema:'hp.ring.water/1',polygons:[
      {id:'contains',kind:'river',outer:square(-100,-2400,600,-1200),holes:[]},
      {id:'hole-only',kind:'lake',outer:square(-500,-3000,1000,-500),holes:[square(-100,-2400,600,-1200)]},
      {id:'wetland',kind:'wetland',outer:square(50,-2200,60,-2190),holes:[]},
      {id:'thin',kind:'canal',outer:square(-100,-2005,1000,-2000),holes:[]}
    ]},poi:{schema:'hp.ring.poi/1',rules:{},markets:[],fronts:[{id:'f',x:100,z:-2000,name:'discard'}],busStops:[{id:'b',x:100,z:-2000,snap:null}],destinations:[]}});
  assert.deepEqual(output['graph.json.gz'].edges.map(e=>[e.w,e.a,e.b]),[[20,1,2],[21,3,4]]);
  assert.deepEqual(output['graph.json.gz'].nodes.map(n=>n.id),[1,2,3,4]);
  assert.deepEqual(output['water.json.gz'].polygons.map(p=>p.id),['contains','wetland','thin']);
  assert.equal(output['water.json.gz'].bridges[0].rendered,false);
  const ports=output['seams.json'].ports;
  assert.deepEqual([...new Set(ports.filter(p=>p.radius).map(p=>p.radius))].sort((a,b)=>a-b),[1600,1750,1850]);
  assert.ok(ports.some(p=>p.fromKey==='0,-5'&&p.toKey==='-1,-5'&&p.toQuadrant==='nw'));
  for(const p of ports.filter(p=>p.wayId===20)){assert.equal(p.layer,1);assert.equal(p.oneway,1);assert.equal(p.bridge,true);assert.deepEqual(p.nodeIds,[1,2]);assert.equal(p.ownerKey,'1,-5');}
  const rows=output['rows.proposed.json'].entries;
  assert.equal(rows.find(r=>r.id==='f').sourceRing,'B');assert.equal(rows.find(r=>r.id==='b').eligible,false);
  assert.equal(rows.find(r=>r.id==='b').reason,'r0-unsnapped-stop');
  assert.doesNotMatch(JSON.stringify(output),/"name"\s*:/);
});
