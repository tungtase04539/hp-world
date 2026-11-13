await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root));
const json=p=>JSON.parse(read(p));
const sha=b=>createHash('sha256').update(b).digest('hex');
const quadrants=['nw','ne','sw','se'];
const sectors=json('tools/data/ring/sectors.json');
const own=new Set(sectors.sectors.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000).map(s=>s.key));
const seams=Object.fromEntries(quadrants.map(q=>[q,json(`content/cityx/ring_a/${q}/seams.json`)]));
const owned=Object.fromEntries(quadrants.map(q=>[q,json(`content/cityx/ring_a/${q}/sector.json`).ownedKeys]));
const ports=q=>(seams[q].ports??seams[q].crossings).filter(p=>p.toQuadrant==='ringB');
const facing=q=>ports(q).filter(p=>own.has(p.fromKey)||own.has(p.toKey));
function sidecar(q){try{return json(`content/cityx/ring_seam/${q}.json`);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
const moduleUrl=new URL('../tools/data/ring_seam_heights.mjs',import.meta.url);
const m=await import(moduleUrl.href).catch(e=>{if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===moduleUrl.href)return {};throw e;});
const surface=await import('../tools/gfx/ring_lib/surface.mjs');
const hasHeight=p=>Number.isFinite(p?.dy)&&p.dy<=surface.RING_SEAM_TOLERANCE.heightM&&
  [p.a,p.b].every(s=>s&&Number.isFinite(s.y)&&['road','alley','deck'].includes(s.ySource)&&
    Number.isFinite(s.dxz)&&s.dxz<=surface.RING_SEAM_TOLERANCE.endpointM);

test('RSEAM records seam heights for all 558 ports facing ring-B OWN cells',()=>{
  const missing=quadrants.flatMap(q=>{
    const side=sidecar(q);
    return facing(q).map(p=>p.id).filter(id=>!hasHeight(side?.ports?.[id]));
  });
  assert.equal(missing.length, 0, 'RSEAM missing ' + missing.length + ' of 558 ring-B port heights');
});

test('RSEAM recomputes all 950 ring-B ports and both side roles',()=>{
  assert.equal(typeof m.ringBPorts,'function');
  assert.deepEqual(quadrants.map(q=>facing(q).length),[142,120,116,180]);
  const all=m.ringBPorts(seams,sectors,owned);
  assert.equal(all.length,950);assert.equal(all.filter(p=>p.facing).length,558);
  for(const q of quadrants){
    const list=all.filter(p=>p.quadrant===q);
    assert.deepEqual(list.map(p=>p.id).sort(),ports(q).map(p=>p.id).sort());
    for(const p of list){
      assert.equal(p.a.key,p.fromKey);assert.equal(p.b?.key??p.fromKey,p.toKey);
      for(const s of [p.a,p.b].filter(Boolean)){
        const r1=Object.entries(owned).find(([,keys])=>keys.includes(s.key));
        assert.equal(s.role,own.has(s.key)?'r2:'+((Number(s.key.split(',')[1])<0?'n':'s')+(Number(s.key.split(',')[0])<0?'w':'e')):r1?'r1:'+r1[0]:'none');
      }
    }
  }
});

test('RSEAM pins inventories, RSURF and its unmodified tolerance',()=>{
  assert.equal(m.SEAM_HEIGHTS_SCHEMA,'hp.ring.seam-heights/1');
  for(const q of quadrants){
    const side=sidecar(q);assert.ok(side);
    assert.equal(side.schema,m.SEAM_HEIGHTS_SCHEMA);assert.equal(side.quadrant,q);
    assert.match(side.base,/^[a-f0-9]{40}$/);
    assert.equal(side.sources.seamsPath,`content/cityx/ring_a/${q}/seams.json`);
    assert.equal(side.sources.seamsSha256,sha(read(side.sources.seamsPath)));
    assert.equal(side.sources.seamsSha256,json(`content/cityx/ring_a/${q}/sector.json`).inventories['seams.json']);
    assert.equal(side.sources.sectorsSha256,sha(read('tools/data/ring/sectors.json')));
    assert.equal(side.sources.surfaceSha256,sha(read('tools/gfx/ring_lib/surface.mjs')));
    assert.deepEqual(side.tolerance,{endpointM:surface.RING_SEAM_TOLERANCE.endpointM,heightM:surface.RING_SEAM_TOLERANCE.heightM,source:'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE'});
    assert.ok(read(`content/cityx/ring_seam/${q}.json`).length<=1024**2);
  }
});

test('RSEAM sidecar BASE and per-cell surface provenance pin the current RSURF source',()=>{
  const digest=sha(read('tools/gfx/ring_lib/surface.mjs'));
  for(const q of quadrants){
    const side=sidecar(q);assert.ok(side);
    assert.match(side.base,/^[a-f0-9]{40}$/);assert.equal(side.sources.surfaceSha256,digest);
    for(const cell of Object.values(side.cells))assert.equal(cell.surfaceSha256,digest);
  }
});

test('RSEAM tolerance block retains the exact RSURF endpoint and height exports',()=>{
  for(const q of quadrants){
    const side=sidecar(q);assert.ok(side);
    assert.deepEqual(side.tolerance,{
      endpointM:surface.RING_SEAM_TOLERANCE.endpointM,
      heightM:surface.RING_SEAM_TOLERANCE.heightM,
      source:'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE'
    });
  }
});

test('RSEAM gates real surface heights and preserves every original port',()=>{
  let total=0;
  for(const q of quadrants){
    const side=sidecar(q);assert.ok(side);assert.deepEqual(side.host,[]);
    assert.deepEqual(Object.keys(side.ports).sort(),ports(q).map(p=>p.id).sort());
    assert.equal(side.counts.ringB,ports(q).length);assert.equal(side.counts.facing,facing(q).length);
    let gated=0;
    for(const original of ports(q)){
      const p=side.ports[original.id];assert.deepEqual(p.point,original.point.map(v=>Math.round(v*1000)/1000||0));
      assert.equal(p.a.key,original.fromKey);assert.equal(p.b===null,original.fromKey===original.toKey);
      for(const s of [p.a,p.b].filter(Boolean))if(s.role!=='none'){assert.ok(side.cells[s.key]);assert.equal(side.cells[s.key].surfaceSha256,sha(read('tools/gfx/ring_lib/surface.mjs')));}
      if(p.facing){assert.ok(p.ok);assert.ok(hasHeight(p),original.id);}
      if(p.b&&p.a.role!=='none'&&p.b.role!=='none'){
        gated++;assert.ok(p.ok,original.id);assert.ok(p.dy<=surface.RING_SEAM_TOLERANCE.heightM,original.id);
        for(const s of [p.a,p.b])assert.ok(s.dxz<=surface.RING_SEAM_TOLERANCE.endpointM,original.id);
        assert.ok(Math.abs(p.dy-Math.abs(p.a.y-p.b.y))<=.001001);
      }
    }
    assert.equal(side.counts.gated,gated);assert.equal(side.counts.pass,gated);assert.equal(side.counts.host,0);total+=side.counts.facing;
  }
  assert.equal(total,558);
});

test('RSEAM remains offline without js or server consumers',()=>{
  for(const dir of ['js','server']){
    const visit=url=>{for(const e of fs.readdirSync(url,{withFileTypes:true})){
      if(['node_modules','.git'].includes(e.name))continue;
      const file=new URL(e.name+(e.isDirectory()?'/':''),url);
      if(e.isDirectory())visit(file);else if(/\.[cm]?js$/.test(e.name))assert.doesNotMatch(fs.readFileSync(file,'utf8'),/ring_seam|seam-heights/,String(file));
    }};visit(new URL(dir+'/',root));
  }
});

function packedMesh(positions,indices,fac){
  const pack=(type,size,values)=>({type,size,data:Buffer.from(new globalThis[type](values).buffer).toString('base64')});
  return {position:pack('Float32Array',3,positions),index:pack('Uint32Array',1,indices),...(fac?{aFac:pack('Uint8Array',4,fac)}:{})};
}

test('RSEAM sampler uses RSURF top-most road triangles after the inward nudge',async()=>{
  assert.equal(typeof m.samplePortSide,'function');
  const positions=[440,2,0,450,2,0,450,2,10,440,5,0,450,5,0,450,5,10];
  const cell={meshes:{roads:packedMesh(positions,[0,1,2,3,4,5])}};
  for(const source of ['graph','road','roads']){
    const s=await m.samplePortSide({side:{key:'0,0',role:'r1:se'},port:{point:[450,5],source,layer:0,bridge:false},cell,terrain:{height:()=>99}});
    assert.equal(s.y,5);assert.equal(s.ySource,'road');assert.equal(s.dxz,0);
  }
});

test('RSEAM alley class excludes the terrain grid and other ground materials',async()=>{
  assert.equal(typeof m.samplePortSide,'function');
  const positions=Array(3600*3).fill(0),fac=Array(3600*4).fill(0);
  positions.push(90,4,90,110,4,90,90,4,110,90,9,90,110,9,90,90,9,110);
  fac.push(0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,2,0,0,0,2,0);
  const cell={meshes:{ground:packedMesh(positions,[3600,3601,3602,3603,3604,3605],fac)}};
  for(const source of ['alley','alleys']){
    const s=await m.samplePortSide({side:{key:'0,0',role:'r1:se'},port:{point:[100,100],source,bridge:false},cell,terrain:{height:()=>99}});
    assert.equal(s.y,4);assert.equal(s.ySource,'alley');assert.equal(s.dxz,0);
  }
});

test('RSEAM missing class stays an explicit fallback with measured triangle distance',async()=>{
  assert.equal(typeof m.samplePortSide,'function');
  const cell={meshes:{roads:packedMesh([102,4,100,112,4,100,102,4,110],[0,1,2])}};
  const input={side:{key:'0,0',role:'r2:se'},port:{point:[100,100],source:'road',bridge:false},cell,terrain:{height:()=>2}};
  const s=await m.samplePortSide(input);
  assert.equal(s.y,2);assert.equal(s.ySource,'terrain-fallback');assert.equal(s.dxz,2);
  assert.deepEqual(await m.samplePortSide({...input,side:{key:'0,0',role:'none'}}),{key:'0,0',role:'none',y:null,ySource:'none',dxz:null});
});

test('RSEAM fallback pairs have null dy and forged surface measurements are rejected',async()=>{
  for(const name of ['samplePortSide','seamHeightDelta','validateSidecar','hasSeamHeight'])assert.equal(typeof m[name],'function',name);
  const cell={meshes:{roads:packedMesh([102,4,100,112,4,100,102,4,110],[0,1,2])}};
  const a=await m.samplePortSide({side:{key:'0,0',role:'r1:se'},port:{point:[100,100],source:'road'},cell,terrain:{height:()=>2}});
  const b={key:'1,0',role:'r2:se',y:2,ySource:'road',dxz:0},digest='a'.repeat(64);
  const raw=structuredClone(a),dy=m.seamHeightDelta(a,b);
  assert.equal(dy,null);assert.deepEqual(a,raw);
  const side={schema:m.SEAM_HEIGHTS_SCHEMA,quadrant:'se',base:'b'.repeat(40),
    sources:{seamsPath:'content/cityx/ring_a/se/seams.json',seamsSha256:digest,sectorsSha256:digest,surfaceSha256:digest},
    tolerance:{endpointM:surface.RING_SEAM_TOLERANCE.endpointM,heightM:surface.RING_SEAM_TOLERANCE.heightM,source:'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE'},
    cells:{'0,0':{role:a.role,surfaceSha256:digest},'1,0':{role:b.role,surfaceSha256:digest}},
    ports:{fixture:{point:[100,100],yTerrain:2,facing:true,a,b,dy,ok:false}},
    counts:{ringB:1,facing:1,gated:1,pass:0,host:1},host:[{id:'fixture',owner:'RSURF'}]};
  assert.equal(m.validateSidecar(side,'se'),true);
  assert.equal(m.hasSeamHeight(side.ports.fixture,surface.RING_SEAM_TOLERANCE),false);
  for(const change of [
    s=>s.ports.fixture.dy=0,
    s=>{s.ports.fixture.ok=true;s.counts.pass=1;},
    s=>{s.ports.fixture.a.ySource='road';s.ports.fixture.a.dxz=0;s.ports.fixture.ok=true;s.counts.pass=1;},
    s=>{s.ports.fixture.a.ySource='none';s.ports.fixture.dy=0;},
    s=>{s.ports.fixture.a.ySource='road';s.ports.fixture.a.dxz=null;s.ports.fixture.dy=0;},
    s=>{s.ports.fixture.a.ySource='road';s.ports.fixture.dy=0;s.ports.fixture.ok=true;s.counts.pass=1;}
  ]){const forged=structuredClone(side);change(forged);assert.throws(()=>m.validateSidecar(forged,'se'),/mismatch/);}
  assert.equal(m.seamHeightDelta({...a,ySource:'road',dxz:null},b),null);
});

test('RSEAM both RSURFR reject ports have real two-sided heights and pass',()=>{
  for(const [q,id] of [['nw','seam:00087504a170b1f6ac264595'],['sw','01301338ef24aedfbafb628b']]){
    const p=sidecar(q)?.ports[id];assert.ok(hasHeight(p),id);assert.equal(p.ok,true,id);
    if(q==='nw')assert.equal(surface.portSurfaceKind(ports(q).find(p=>p.id===id)),'alley');
  }
});

test('RSEAM builds the two reject ports end-to-end from working-tree inputs',async t=>{
  const out=fs.mkdtempSync(path.join(tmpdir(),'ring-seam-heights-'));
  t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const selected=[['nw','seam:00087504a170b1f6ac264595'],['sw','01301338ef24aedfbafb628b']];
  const result=await m.buildSeamHeights({quadrants:['nw','sw'],out,ports:selected.map(([,id])=>id)});
  assert.deepEqual(result.host,[]);
  assert.equal(result.metrics.length,4);
  assert.equal(new Set(result.metrics.map(c=>c.key)).size,4);
  for(const [q,id] of selected){
    const generated=result.sidecars[q],committed=sidecar(q);
    assert.equal(m.validateSidecar(generated,q),true);
    assert.deepEqual(generated.counts,{ringB:1,facing:1,gated:1,pass:1,host:0});
    assert.equal(generated.base,committed.base);
    assert.deepEqual(generated.sources,committed.sources);
    assert.deepEqual(generated.ports[id],committed.ports[id]);
    assert.ok(hasHeight(generated.ports[id]),id);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out,q+'.json'))),generated);
  }
});

test('RSEAM requires regeneration when the surface source or a committed cell pin drifts',async t=>{
  const scratch=fs.mkdtempSync(path.join(tmpdir(),'ring-seam-pins-'));
  t.after(()=>fs.rmSync(scratch,{recursive:true,force:true}));
  const surfacePath=fileURLToPath(new URL('tools/gfx/ring_lib/surface.mjs',root));
  const committedPath=fileURLToPath(new URL('content/cityx/ring_seam/se.json',root));
  for(const drift of ['source','cell'])await t.test(drift,async sub=>{
    const original=fs.readFileSync,out=path.join(scratch,drift);
    sub.mock.method(fs,'readFileSync',(file,...args)=>{
      const bytes=original(file,...args);
      if(drift==='source'&&file===surfacePath)return Buffer.concat([bytes,Buffer.from('\n// changed source\n')]);
      if(drift==='cell'&&file===committedPath){
        const side=JSON.parse(bytes);
        Object.values(side.cells).find(c=>c.surfaceSha256!==null).surfaceSha256='0'.repeat(64);
        return Buffer.from(JSON.stringify(side));
      }
      return bytes;
    });
    await assert.rejects(m.buildSeamHeights({quadrants:['nw'],out,ports:['seam:00087504a170b1f6ac264595']}),/regenerate sidecars/);
    assert.equal(fs.existsSync(out),false,'reject stale provenance before writing output or building cells');
  });
});

test('RSEAM OWN on the from side and R1 quadrant ownership remain independent',()=>{
  assert.equal(typeof m.ringBPorts,'function');
  const input={sw:{crossings:[{id:'fixture',source:'roads',point:[-450,450],fromKey:'-2,1',toKey:'-1,1',toQuadrant:'ringB'}]}};
  const rows={sectors:[{key:'-2,1',ring:'B',world:'in',rMin:6001}]};
  const p=m.ringBPorts(input,rows,{sw:['-1,1']})[0];
  assert.equal(p.a.role,'r2:sw');assert.equal(p.b.role,'r1:sw');assert.equal(p.r2Owner,'R2c');assert.equal(p.facing,true);
  assert.throws(()=>m.ringBPorts(input,rows,{sw:['-1,1'],nw:['-1,1']}),/Duplicate R1/);
  assert.throws(()=>m.ringBPorts({sw:{crossings:[...input.sw.crossings,...input.sw.crossings]}},rows,{sw:['-1,1']}),/Duplicate/);
});

test('RSEAM validator rejects malformed counts, measurements and source pins',()=>{
  assert.equal(typeof m.validateSidecar,'function');
  const digest='a'.repeat(64),side={schema:'hp.ring.seam-heights/1',quadrant:'nw',base:'b'.repeat(40),
    sources:{seamsPath:'content/cityx/ring_a/nw/seams.json',seamsSha256:digest,sectorsSha256:digest,surfaceSha256:digest},
    tolerance:{endpointM:surface.RING_SEAM_TOLERANCE.endpointM,heightM:surface.RING_SEAM_TOLERANCE.heightM,source:'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE'},
    counts:{ringB:1,facing:false,gated:0,pass:0,host:0},cells:{'-1,-1':{role:'r1:nw',surfaceSha256:digest}},
    ports:{fixture:{point:[-1,-1],yTerrain:2,facing:false,ok:true,a:{key:'-1,-1',role:'r1:nw',y:2.1,ySource:'road',dxz:0},b:null,dy:null}},host:[]};
  side.counts.facing=0;assert.equal(m.validateSidecar(side,'nw'),true);
  for(const change of [s=>s.counts.ringB++,s=>s.ports.fixture.a.dxz=-1,s=>s.sources.surfaceSha256='bad',s=>s.cells['-1,-1'].surfaceSha256='c'.repeat(64),s=>s.ports.fixture.dy=0]){
    const bad=structuredClone(side);change(bad);assert.throws(()=>m.validateSidecar(bad,'nw'),/mismatch/);
  }
  assert.equal(m.surfaceCellSha256({b:1,a:2}),m.surfaceCellSha256({a:2,b:1}));
});
