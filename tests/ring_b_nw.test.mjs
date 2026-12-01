await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root)));
const optional=p=>fs.existsSync(new URL(p,root))?read(p):null;
const sha=b=>createHash('sha256').update(b).digest('hex');
const sectors=read('tools/data/ring/sectors.json');
const own=sectors.sectors.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000&&s.x<0&&s.z<0)
  .sort((a,b)=>a.z-b.z||a.x-b.x).map(s=>s.key);
const sector=optional('content/cityx/ring_b/nw/sector.json');
const seams=optional('content/cityx/ring_b/nw/seams.json');
const rows=optional('content/cityx/ring_b/nw/rows.proposed.json');
const sidecar=read('content/cityx/ring_seam/nw.json');
const driverUrl=new URL('../tools/data/ring_b_nw.mjs',import.meta.url);
const driver=await import(driverUrl.href).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===driverUrl.href)return {};
  throw error;
});

test('R2a owns all 104 NW ring-B keys',()=>{
  const missing=own.filter(k=>!new Set(sector?.ownedKeys??[]).has(k));
  assert.equal(missing.length,0,'R2a missing '+missing.length+' of 104 owned keys');
});

test('R2a exact ownership SHA and R1 disjointness',()=>{
  assert.equal(own.length,104);
  assert.equal(new Set(own).size,104);
  assert.equal(sha(own.join('\n')+'\n'),'b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19');
  assert.equal(sectors.sectors.filter(s=>own.includes(s.key)&&s.world==='partial').length,31);
  for(const q of ['nw','ne','sw','se'])assert.deepEqual(read(`content/cityx/ring_a/${q}/sector.json`).ownedKeys.filter(k=>own.includes(k)),[]);
});

test('R2a inventory has 104 real cells, FULL declarations, pinned sources and bounded index bytes',()=>{
  assert.ok(sector,'missing hp.ring-b.sector/1 index');
  assert.equal(sector.schema,'hp.ring-b.sector/1');
  assert.equal(sector.quadrant,'nw');assert.equal(sector.tile,450);assert.equal(sector.playableRadius,10000);
  assert.deepEqual(sector.ownedKeys,own);assert.equal(sector.status,'measured');
  assert.deepEqual(Object.keys(sector.cells).sort(),[...own].sort());
  const inventory=sector.inventory;
  assert.ok(Array.isArray(inventory)&&inventory.length>104);
  assert.equal(new Set(inventory.map(f=>f.path)).size,inventory.length);
  for(const f of inventory){
    assert.match(f.path,/^[\x20-\x7e]+$/);assert.ok(!f.path.startsWith('/')&&!f.path.split('/').some(s=>s==='..'||!s));
    assert.ok(Number.isSafeInteger(f.bytes)&&f.bytes>0);assert.match(f.sha256Raw,/^[a-f0-9]{64}$/);
  }
  assert.equal(sector.manifest.sha256Raw,inventory.find(f=>f.path==='manifest.json').sha256Raw);
  for(const key of own){
    const c=sector.cells[key],file=key.replace(',','_')+'.json.gz';
    assert.ok(inventory.some(f=>f.path===file));
    assert.equal(sector.sourceRingByKey[key],'B');
    assert.equal(sector.worldByKey[key],sectors.sectors.find(s=>s.key===key).world);
    assert.ok(c.groundTriangles>0);assert.ok(c.roadTriangles>0||c.emptyRoadReason);
    assert.equal(c.roadOverWater,0);assert.deepEqual(c.unsupported,[]);
    assert.ok(c.outsideWorldShare>=0&&c.outsideWorldShare<=1);assert.ok(Array.isArray(c.fallbacks));
    if(c.fullFile)assert.ok(inventory.some(f=>f.path===c.fullFile));
  }
  for(const [name,value] of [['seams.json',seams],['rows.proposed.json',rows]]){
    assert.ok(value);const bytes=fs.readFileSync(new URL('content/cityx/ring_b/nw/'+name,root));
    const f=inventory.find(f=>f.path===name);assert.equal(f.bytes,bytes.length);assert.equal(f.sha256Raw,sha(bytes.toString().replaceAll('\r\n','\n')));
  }
  for(const [name,pin] of Object.entries(sector.sources.files))assert.equal(sha(fs.readFileSync(new URL(name,root)).toString().replaceAll('\r\n','\n')),pin,name);
  assert.equal(sector.sources.csvSha256,'32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11');
  const indexBytes=['sector.json','seams.json','rows.proposed.json'].reduce((n,f)=>n+fs.statSync(new URL('content/cityx/ring_b/nw/'+f,root)).size,0);
  assert.ok(indexBytes<=4*1024**2);
});

test('R2a records 104 x 5 finite surface-inclusive cost rows with claim none',()=>{
  assert.ok(sector?.costs,'missing surface-inclusive costs');assert.equal(sector.costs.claim,'none');assert.equal(sector.costs.budgetChoice,'O0');
  assert.equal(sector.costs.rows.length,520);
  const ids=new Set();for(const r of sector.costs.rows){
    assert.ok(own.includes(r.key));assert.ok(['T3','T2','T2M','T1','T0'].includes(r.profile));ids.add(r.key+'/'+r.profile);
    for(const k of ['calls','tris','geometryBytes','gzipFullBytes','gzipLiteBytes','decodeMs','wallMs'])assert.ok(Number.isFinite(r[k])&&r[k]>=0,r.key+' '+k);
    assert.ok(r.calls>=1&&r.tris>=1800,'ground must be included');
  }
  assert.equal(ids.size,520);
  for(const p of ['T3','T2','T2M','T1','T0'])for(const v of Object.values(sector.costs.p95[p].ratio))assert.ok(Number.isFinite(v)&&v>=0);
});

test('R2a has all 142 reverse height obligations with the RSEAM pin and exact tolerance',()=>{
  assert.ok(seams?.obligations,'R2a missing 142 seam obligations');
  assert.equal(typeof driver.verifySeamObligations,'function');
  const checked=driver.verifySeamObligations({seams,sidecar,ownedKeys:own});
  assert.equal(checked.ok,true,JSON.stringify(checked.host));assert.equal(checked.count,142);
  assert.equal(seams.sources.sidecarSha256,sha(fs.readFileSync(new URL('content/cityx/ring_seam/nw.json',root)).toString().replaceAll('\r\n','\n')));
  assert.equal(seams.sources.r1SeamsSha256,sha(fs.readFileSync(new URL('content/cityx/ring_a/nw/seams.json',root)).toString().replaceAll('\r\n','\n')));
  assert.equal(sidecar.host.length,0);
  for(const o of seams.obligations){
    const p=sidecar.ports[o.seamId],s=[p.a,p.b].find(s=>s?.key===o.ownKey);
    assert.ok(p.facing);assert.equal(o.edgeId,p.edgeId);assert.deepEqual(o.point,p.point);
    assert.ok(Math.abs(o.y-s.y)<=o.tol.heightM);assert.ok(o.dxz<=o.tol.endpointM);
    assert.equal(o.tol.heightM,sidecar.tolerance.heightM);assert.equal(o.tol.endpointM,sidecar.tolerance.endpointM);
  }
});

test('R2a rejects a shifted-y port and a missing/foreign reverse obligation',()=>{
  assert.ok(seams?.obligations?.length,'missing accepted seam fixture');
  const shifted=structuredClone(seams);shifted.obligations[0].y+=sidecar.tolerance.heightM*3;
  assert.equal(driver.verifySeamObligations({seams:shifted,sidecar,ownedKeys:own}).ok,false);
  const missing=structuredClone(seams);missing.obligations.pop();
  assert.equal(driver.verifySeamObligations({seams:missing,sidecar,ownedKeys:own}).ok,false);
  const foreign=structuredClone(seams);foreign.obligations[0].ownKey='0,0';
  assert.equal(driver.verifySeamObligations({seams:foreign,sidecar,ownedKeys:own}).ok,false);
});

test('R2a uses the read-only RSURF bridge fixture with non-empty ground and roads',async()=>{
  const {ringSurfaceCell,ringTerrain}=await import('../tools/gfx/ring_lib/surface.mjs');
  const {decodeCityxBuffer}=await import('../tools/gfx/cityx_schema.mjs');
  const r0=read('tests/fixtures/ring_surface/r0.json');
  const result=await ringSurfaceCell({key:'-14,10',r0,terrain:ringTerrain({r0}),haloM:60});
  assert.deepEqual(result.unsupported,[]);assert.ok(result.cell);
  for(const kind of ['ground','roads'])assert.ok(decodeCityxBuffer(result.cell.meshes[kind].index).length>0);
  assert.ok(result.diagnostics.decks.length>0);assert.equal(result.diagnostics.roadOverWater,0);
});

test('R2a rejects bad key SHA, foreign keys, CSV pins and malformed rows',()=>{
  assert.equal(typeof driver.buildRingBSector,'function');assert.equal(typeof driver.verifyRingBInputs,'function');
  const options={sectors,ownedKeys:own,ownedKeySha256:'b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19',csvSha256:'32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11',sourceCsvSha256:'32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11'};
  assert.deepEqual(driver.verifyRingBInputs(options).ownedKeys,own);
  assert.throws(()=>driver.verifyRingBInputs({...options,ownedKeySha256:'0'.repeat(64)}),/key.sha/i);
  assert.throws(()=>driver.verifyRingBInputs({...options,ownedKeys:[...own.slice(1),'0,0']}),/owned key/i);
  assert.throws(()=>driver.verifyRingBInputs({...options,csvSha256:'0'.repeat(64)}),/CSV sha256/);
  assert.throws(()=>driver.validateCsvRow(['invalid']),/CSV row/);
  const fields=['fixture','','10.5','3','residential','','','','','','','ring','POLYGON ((106.61 20.91,106.611 20.91,106.611 20.911,106.61 20.91))'];
  assert.equal(driver.validateCsvRow(fields).id,'fixture');
  assert.throws(()=>driver.validateCsvRow(fields.with(12,'POLYGON ((NaN 20.91,106.611 20.91,106.611 20.911,NaN 20.91))')),/CSV row/);
});

test('R2a has no runtime js/server reference',()=>{
  const re=/ring_b\/|hp[.]ring-b[.]sector/;
  const hits=[];
  const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){
    if(e.name==='node_modules'||e.name==='.git')continue;
    const p=d+'/'+e.name;
    if(e.isDirectory())walk(p);
    else if(re.test(fs.readFileSync(p,'utf8')))hits.push(p);
  }};
  for(const d of ['js','server']){const p=fileURLToPath(new URL(d,root));if(fs.existsSync(p))walk(p);}
  assert.deepEqual(hits,[]);
});
