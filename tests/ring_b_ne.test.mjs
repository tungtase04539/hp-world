await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {default:os}=await import('node:os');
const {createHash}=await import('node:crypto');
const {fileURLToPath}=await import('node:url');
const {gunzipSync}=await import('node:zlib');
const root=new URL('../',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const sectors=read('tools/data/ring/sectors.json').sectors;
const own=sectors.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000&&s.x>=0&&s.z<0)
  .sort((a,b)=>a.z-b.z||a.x-b.x).map(s=>s.key);
const sectorFile=new URL('content/cityx/ring_b/ne/sector.json',root);
const sector=fs.existsSync(sectorFile)?JSON.parse(fs.readFileSync(sectorFile,'utf8')):null;
const moduleUrl=new URL('../tools/data/ring_b_ne.mjs',import.meta.url);
const m=await import(moduleUrl.href).catch(e=>{
  if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===moduleUrl.href)return {};
  throw e;
});
const required=name=>assert.equal(typeof m[name],'function','R2b missing '+name);

test('R2b owns all 183 NE ring-B keys',()=>{
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2b missing ' + missing.length + ' of 183 owned keys');
});

test('R2b ownership SHA, WORLD shares and every ring-A owner are pinned',()=>{
  assert.equal(own.length,183);
  assert.equal(hash(own.join('\n')+'\n'),'ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41');
  for(const q of ['nw','ne','sw','se']){
    const file=new URL(`content/cityx/ring_a/${q}/sector.json`,root);
    if(fs.existsSync(file))assert.deepEqual(JSON.parse(fs.readFileSync(file)).ownedKeys.filter(k=>own.includes(k)),[],q);
  }
  assert.equal(sectors.filter(s=>own.includes(s.key)&&s.world==='in').length,166);
  assert.equal(sectors.filter(s=>own.includes(s.key)&&s.world==='partial').length,17);
});

test('R2b rejects bad key SHA, foreign keys and CSV before generation',async()=>{
  required('ownedKeys');required('verifyInputs');required('buildRingBSector');
  assert.deepEqual(m.ownedKeys(),own);
  assert.throws(()=>m.ownedKeys(sectors,'0'.repeat(64)),/key-sha/);
  assert.throws(()=>m.ownedKeys(sectors.filter(s=>s.key!==own[0])),/key-sha/);
  assert.throws(()=>m.verifyInputs({csv:fileURLToPath(new URL('CLAUDE.md',root))}),/CSV SHA/);
  await assert.rejects(m.buildRingBSector({out:fileURLToPath(root),csv:'not-read'}),/outside repo/);
  await assert.rejects(m.buildRingBSector({out:'/unused',workers:0}),/workers/);
});

test('R2b index schema and decompressed-LF inventory are complete',()=>{
  assert.ok(sector,'R2b missing hp.ring-b.sector/1 index');
  assert.equal(sector.schema,'hp.ring-b.sector/1');assert.equal(sector.quadrant,'ne');
  assert.equal(sector.tile,450);assert.equal(sector.playableRadius,10000);
  assert.deepEqual(sector.ownedKeys,own);assert.deepEqual(Object.keys(sector.cells).sort(),[...own].sort());
  assert.equal(new Set(sector.inventory.map(e=>e.path)).size,sector.inventory.length);
  assert.ok(sector.inventory.some(e=>e.path==='manifest.json'));
  for(const file of ['graph.json.gz','water.json.gz','cards.json.gz'])assert.ok(sector.inventory.some(e=>e.path===file),file);
  for(const e of sector.inventory){assert.match(e.path,/^[A-Za-z0-9_.,/\-]+$/);assert.ok(!e.path.includes('..'));assert.ok(Number.isSafeInteger(e.bytes)&&e.bytes>0);assert.match(e.sha256Raw,/^[0-9a-f]{64}$/);}
  for(const key of own){const cell=sector.cells[key];assert.equal(cell.key,key);assert.equal(sector.sourceRingByKey[key],'B');assert.equal(sector.worldByKey[key],sectors.find(s=>s.key===key).world);assert.equal(cell.diagnostics.roadOverWater,0);assert.ok(Number.isFinite(cell.diagnostics.outsideWorldShare));assert.equal(new Set(cell.ids).size,cell.ids.length);}
  assert.equal(sector.costs.claim,'none');assert.match(sector.costs.ringBudgetChoice,/O0/);
});

let fixture;
async function surfaceFixture(){
  return fixture??=(async()=>{
    const a=await import('../tools/gfx/ring_lib/surface.mjs');
    const terrain=a.ringTerrain({ringData:fileURLToPath(new URL('tools/data/ring/',root))});
    const result=await a.ringSurfaceCell({key:'0,-15',terrain});
    assert.ok(result.cell,'RSURF missing fixture cell 0,-15');return {a,terrain,...result};
  })();
}

test('R2b RSURF full square retains finite ground and source roads through deep schema',async t=>{
  const {a,terrain,cell,...result}=await surfaceFixture();
  const {resolveRingRegion}=await import('../tools/gfx/ring_regions.mjs');
  const {validateCityxGfx,decodeCityxDocument}=await import('../tools/gfx/cityx_schema.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'r2b-surface-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const base=resolveRingRegion({ring:'B'}),region={...base,owns([x,z]){return Math.floor(x/450)===0&&Math.floor(z/450)===-15;}};
  await a.measureRingCell({key:'0,-15',rows:[],region,out:dir,retain:true,surface:{...result,cell}});
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.deepEqual(validateCityxGfx(manifest,{dir,deep:true}).errors,[]);
  const decoded=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,manifest.tiles[0].file)))));
  assert.ok(decoded.meshes.ground,'RSURF missing full-square ground');
  if(cell.meshes.roads)assert.ok(decoded.meshes.roads,'RSURF dropped R0 roads');
  else assert.ok(decoded.alleys.length>0,'RSURF missing source alley surfaces');
  assert.deepEqual(decoded.buildings,[]);
  assert.equal(result.diagnostics.roadOverWater,0);
  for(const g of Object.values(decoded.meshes))for(const v of Object.values(g))if(ArrayBuffer.isView(v))assert.ok(v.every(Number.isFinite));
  assert.ok(Number.isFinite(terrain.height(225,-6525)));
});

test('R2b compares the OWN RSEAM side and rejects a shifted height',async()=>{
  required('checkCellSeams');const {cell,terrain}=await surfaceFixture();
  const sidecar=read('content/cityx/ring_seam/ne.json');
  const ports=await m.checkCellSeams({key:'0,-15',cell,terrain,sidecar});assert.ok(ports.length>0);assert.ok(ports.every(p=>p.ok));
  const forged=structuredClone(sidecar),id=ports[0].id;
  const side=[forged.ports[id].a,forged.ports[id].b].find(s=>s?.key==='0,-15');
  side.y+=1; // Leave RSEAM's pair summary unchanged: the consumer must sample.
  await assert.rejects(m.checkCellSeams({key:'0,-15',cell,terrain,sidecar:forged}),/seam mismatch/);
});

test('R2b reverse obligations retain all 120 R1b seam IDs and edge IDs',()=>{
  assert.ok(sector,'R2b missing sector');
  const raw=read('content/cityx/ring_a/ne/seams.json'),heights=read('content/cityx/ring_seam/ne.json');
  assert.equal(heights.sources.seamsSha256,hash(fs.readFileSync(new URL('content/cityx/ring_a/ne/seams.json',root))));
  const seam=read('content/cityx/ring_b/ne/seams.json');
  const expected=raw.ports.filter(p=>own.includes(p.fromKey)||own.includes(p.toKey));assert.equal(expected.length,120);
  assert.deepEqual(seam.reverseObligations.map(p=>p.id).sort(),expected.map(p=>p.id).sort());
  for(const p of seam.reverseObligations){assert.equal(p.edgeId,heights.ports[p.id].edgeId);assert.ok(own.includes(p.fromKey));assert.equal(p.ok,true);assert.ok(p.dy<=seam.tolerance.heightM);assert.ok(p.dxz<=seam.tolerance.endpointM);}
});

test('R2b stable source IDs include geometry and preserve changed geometry identity',async()=>{
  const {sourceIdentity}=await import('../tools/gfx/ring_regions.mjs');
  const r={id:'fixture',footprint:[[6500,-500],[6505,-500],[6505,-490],[6500,-490]]};
  assert.equal(sourceIdentity(r).id,sourceIdentity(structuredClone(r)).id);
  assert.notEqual(sourceIdentity(r).id,sourceIdentity({...r,footprint:[[6501,-500],...r.footprint.slice(1)]}).id);
});

test('R2b keeps proposed rows inactive and does not add a runtime reference',()=>{
  assert.ok(sector,'R2b missing sector');const rows=read('content/cityx/ring_b/ne/rows.proposed.json');
  assert.equal(rows.candidatesOnly,true);assert.equal(rows.active,false);assert.ok(rows.entries.every(e=>e.active===false&&own.includes(e.key)));
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name==='node_modules'?[]:e.isDirectory()?walk(path.join(dir,e.name)):e.isFile()&&/\.(?:[cm]?js|json)$/.test(e.name)?[path.join(dir,e.name)]:[]);
  // Existing zone enums and hp.gfx.ring-budget are not payload consumers.
  // Reject a reference to the generated directory or this owned NE sector.
  const payloadRef=/(?:content\/cityx\/ring_b(?:\/|['"`])|(?:^|[/'"`])ring_b\/ne(?:\/|['"`]))/m;
  for(const dir of ['js','server'])for(const file of walk(fileURLToPath(new URL(dir+'/',root))))assert.equal(payloadRef.test(fs.readFileSync(file,'utf8')),false,path.relative(fileURLToPath(root),file));
});
