await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';

const moduleUrl=new URL('../tools/gfx/ring_lib/surface.mjs',import.meta.url);
const m=await import(moduleUrl.href).catch(e=>{
  if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===moduleUrl.href)return {};
  throw e;
});
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/ring_surface/r0.json',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex');
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const required=name=>assert.equal(typeof m[name],'function','RSURF missing '+name);
let result;
const bridge=async()=>result??=await m.ringSurfaceCell({key:'-14,10',r0:fixture});
const unpack=a=>{const b=Buffer.from(a.data,'base64');return new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const mesh=g=>Object.fromEntries(Object.entries(g).map(([k,a])=>[k,unpack(a)]));
const canonical=value=>JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);

test('RSURF -14,10 bridge cell has roads',async()=>{
  const r = await m.ringSurfaceCell?.({key:'-14,10', r0: fixture});
  assert.ok(r?.cell?.meshes?.roads, 'RSURF -14,10 has no roads mesh');
  result=r;
});

test('RSURF ground starts with the legacy 3600-vertex grid',async()=>{
  required('ringSurfaceCell');const r=await bridge();assert.deepEqual(r.unsupported,[]);
  const g=mesh(r.cell.meshes.ground);assert.ok(g.position.length/3>=3600);
  for(let i=0;i<900;i++){
    const x=-6300+Math.floor(i/30)*15,z=4500+i%30*15;
    assert.deepEqual([0,1,2,3].map(j=>[g.position[(i*4+j)*3],g.position[(i*4+j)*3+2]]),[[x,z],[x,z+15],[x+15,z+15],[x+15,z]]);
  }
  for(let i=0;i<3600;i++)assert.equal(g.aFp[i*4+3],1);
  assert.deepEqual(r.cell.buildings,[]);assert.deepEqual(r.cell.props,[]);assert.deepEqual(r.cell.fronts,[]);
  assert.ok(r.cell.alleys.length>0);assert.ok(r.cell.nav.length>0);
  assert.ok(!('water' in r.cell.meshes));assert.equal(r.diagnostics.roadOverWater,0);
  for(const k of ['terrainWetShare','osmWetShare','outsideWorldShare'])assert.ok(r.diagnostics[k]>=0&&r.diagnostics[k]<=1,k);
});

test('RSURF terrain env identities and flags match partition/makeRecord',async()=>{
  required('ringTerrain');
  const {groundHeightNoDeck,isWater}=await import('../js/terrain.js');
  const {WORLD,ROADS_DT}=await import('../js/mapdata.js');const {LM_POLY}=await import('../js/landmark_polys.js');
  const {roadIndex}=await import('../js/gfx/kits/signature.js');
  const {makeRecord,joinIndex}=await import('../tools/data/ring_buildings.mjs');
  const terrain=m.ringTerrain({r0:fixture});
  assert.equal(terrain.height,groundHeightNoDeck);assert.equal(terrain.env.height,groundHeightNoDeck);
  assert.equal(terrain.env.world,WORLD);assert.equal(terrain.env.landmarks,LM_POLY);assert.equal(terrain.isWater,isWater);
  const env={roads:roadIndex([...ROADS_DT,...fixture.roads.roads,...fixture.roads.alleys.map(a=>({...a,c:'h'}))]),joins:joinIndex(fixture.features,fixture.water.polygons),height:groundHeightNoDeck,landmarks:LM_POLY,world:WORLD};
  for(const [x,z]of [[-6050,4700],[-6100,4500],[10900,10900],[0,0],[-1000,300]]){
    const row={id:'flags',seed16:1,footprint:[[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1]],tags:{}};
    const a=makeRecord(row,{key:'-14,10',ring:'B'},terrain.env),b=makeRecord(row,{key:'-14,10',ring:'B'},env);
    assert.deepEqual(a,b);assert.equal(terrain.terrainWet(x,z),b.flags.terrainWet);assert.equal(terrain.osmWet(x,z),b.flags.osmWet);assert.equal(terrain.outsideWorld(x,z),b.flags.outsideWorld);
  }
  assert.ok(terrain.sources);
});

test('RSURF deck top samples the emitted road top and dense points',async()=>{
  required('ringTerrain');required('sampleSurfaceY');const terrain=m.ringTerrain({r0:fixture});
  const r=await m.ringSurfaceCell({key:'-14,10',r0:fixture,terrain});
  const decks=r.diagnostics.decks;assert.ok(decks.some(d=>d.wayId===425523898));
  for(const d of decks){assert.equal(d.kind,'deck');assert.ok(d.pts.length>1);
    for(let i=1;i<d.pts.length;i++)assert.ok(Math.hypot(d.pts[i][0]-d.pts[i-1][0],d.pts[i][1]-d.pts[i-1][1])<=3+1e-8);
    for(const [x,z,y]of d.pts){const top=terrain.deckTop(x,z);assert.ok(Number.isFinite(top));assert.ok(Math.abs(top-y)<=m.RING_SEAM_TOLERANCE.heightM);if(x>=-6300&&x<-5850&&z>=4500&&z<4950){const road=m.sampleSurfaceY(r.cell,x,z);assert.notEqual(road,null,'deck center has no emitted road at '+x+','+z);assert.ok(Math.abs(top-road)<=m.RING_SEAM_TOLERANCE.heightM);}}
  }
  const point=decks.flatMap(d=>d.pts).find(([x,z])=>x>-6300&&x<-5850&&z>4500&&z<4950);assert.ok(point);
  const [x,z]=point,road=m.sampleSurfaceY(r.cell,x,z),deck=m.sampleSurfaceY(r.cell,x,z,{kind:'deck'});
  assert.ok(Number.isFinite(road));assert.ok(Math.abs(terrain.deckTop(x,z)-road)<=m.RING_SEAM_TOLERANCE.heightM);assert.equal(deck,road);
  assert.equal(m.sampleSurfaceY(r.cell,1e8,1e8),null);assert.equal(m.sampleSurfaceY(r.cell,1e8,1e8,{kind:'deck'}),null);
  for(const kind of ['ground','sidewalk'])assert.ok(Number.isFinite(m.sampleSurfaceY(r.cell,x,z,{kind}))||m.sampleSurfaceY(r.cell,x,z,{kind})===null);
  assert.throws(()=>m.sampleSurfaceY(r.cell,x,z,{kind:'unknown'}),/kind/);
});

test('RSURF viaduct and layer 2 emit elevated decks only where touched; supported decks emit',async()=>{
  required('ringSurfaceCell');const r=await m.ringSurfaceCell({key:fixture.viaduct.key,r0:fixture});
  assert.ok(r.cell?.meshes.roads);assert.deepEqual(r.unsupported,[]);
  assert.ok(r.diagnostics.decks.some(d=>d.wayId===fixture.viaduct.wayId&&d.kind==='elevated'));
  const synthetic=(edge)=>({roads:{roads:[],alleys:[],areas:[]},water:{polygons:[]},features:{landuse:[],poi:[]},graph:{edges:[edge]}});
  for(const edge of [
    {w:9001,br:'yes',layer:2,c:'r',pts:[[-6100,4600],[-6000,4700]]}
  ]){const got=await m.ringSurfaceCell({key:'-14,10',r0:synthetic(edge)});assert.ok(got.cell?.meshes.roads);assert.deepEqual(got.unsupported,[]);assert.ok(Number.isFinite(m.sampleSurfaceY(got.cell,-6050,4650,{kind:'deck'})));const far=await m.ringSurfaceCell({key:'10,10',r0:synthetic(edge)});assert.ok(far.cell);assert.deepEqual(far.unsupported,[]);assert.equal(far.cell.meshes.roads,undefined);}
  const supported=await m.ringSurfaceCell({key:'-14,10',r0:synthetic({w:9002,br:'yes',layer:1,c:'h4',pts:[[-6100,4600],[-6096,4601]]})});
  assert.ok(supported.cell?.meshes.roads);assert.deepEqual(supported.unsupported,[]);assert.ok(Number.isFinite(m.sampleSurfaceY(supported.cell,-6098,4600.5,{kind:'deck'})));
  const collapsed=await m.ringSurfaceCell({key:'-14,10',r0:synthetic({w:9004,br:'yes',layer:1,c:'r',pts:[[-6100,4600],[-6100,4600]]})});
  assert.ok(collapsed.cell?.meshes.roads);assert.deepEqual(collapsed.unsupported,[]);assert.ok(Number.isFinite(m.sampleSurfaceY(collapsed.cell,-6100,4600,{kind:'deck'})));
  const haloOnly=synthetic({w:9003,br:'viaduct',layer:1,c:'r',pts:[[-6340,4600],[-6340,4700]]});
  assert.ok((await m.ringSurfaceCell({key:'-14,10',r0:haloOnly})).cell);
});

test('RSURF tolerance is computed from source quantisation and band lift',()=>{
  assert.ok(m.RING_SEAM_TOLERANCE,'RSURF missing tolerance');const t=m.RING_SEAM_TOLERANCE;
  assert.ok(Object.isFrozen(t));assert.equal(t.heightM,.03+2**(Math.floor(Math.log2(10900))-23));assert.equal(t.endpointM,1/20+.1);
  assert.ok(t.heightM>=.03&&t.heightM<=.05);assert.ok(t.endpointM>=.05&&t.endpointM<=.25);assert.match(t.derivation,/10900|10,900/);
  assert.match(read('tools/gen_cityx.mjs'),/B\.position\[i\]\+=0\.03/);assert.match(read('js/roadnet.js'),/Math\.round\(x \* 20\)/);
});

test('RSURF packing is verbatim and roundtrips the real 5_5 legacy buffers',()=>{
  const surface=fs.existsSync(moduleUrl)?fs.readFileSync(moduleUrl,'utf8'):'';
  assert.match(surface,/function pack\(g\)/,'RSURF missing pack');
  const generator=read('tools/gen_cityx.mjs'),extract=s=>s.match(/const types=\{[^\n]+\nfunction pack\(g\)\{[^\n]+/)[0];
  assert.equal(extract(surface),extract(generator));
  const expected=JSON.parse(read('tests/fixtures/ring_surface/expected.json'));
  assert.equal(sha(generator),expected.genCityxSha256);
  const source=extract(surface)+'\npack';const pack=vm.runInNewContext(source,{Buffer,round:v=>Math.round(v*100)/100});
  const cell=JSON.parse(gunzipSync(fs.readFileSync(new URL('../content/cityx/5_5.json.gz',import.meta.url))));
  for(const g of Object.values(cell.meshes)){const input=Object.fromEntries(Object.entries(mesh(g)).map(([k,a])=>[k,k==='normal'?Array.from(a,v=>v/127):Array.from(a)]));assert.equal(JSON.stringify(pack(input)),JSON.stringify(g));}
});

test('RSURF fixture is re-derived from committed whole R0 polylines',async()=>{
  const {readRing}=await import('../tools/data/ring_common.mjs');
  const bounds=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
  const selected=rows=>rows.filter(r=>fixture.keys.some(key=>{const[x,z]=key.split(',').map(Number),b=[x*450-60,z*450-60,(x+1)*450+60,(z+1)*450+60],P=r.pts||r.outer||r.poly||(Number.isFinite(r.x)?[[r.x,r.z]]:null);if(!P?.length)return false;const a=bounds(P);return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}));
  for(const group of ['roads','features']){const full=readRing('tools/data/ring',group);for(const [k,rows]of Object.entries(fixture[group]))assert.deepEqual(rows,selected(full[k]),group+'.'+k);}
  assert.deepEqual(fixture.graph.edges,selected(readRing('tools/data/ring','graph').edges.filter(e=>e.br==='yes'||e.br==='viaduct')));
  assert.deepEqual(fixture.water.polygons,selected(readRing('tools/data/ring','water').polygons));
  assert.deepEqual(fixture.sectors.sectors,readRing('tools/data/ring','sectors').sectors.filter(s=>fixture.keys.includes(s.key)));
  const bytes=fs.readdirSync(new URL('./fixtures/ring_surface/',import.meta.url)).reduce((n,f)=>n+fs.statSync(new URL('./fixtures/ring_surface/'+f,import.meta.url)).size,0);assert.ok(bytes<=1024**2);
});

test('RSURF same surface sha twice matches its fixture',async()=>{
  required('ringSurfaceCell');const a=await bridge(),b=await m.ringSurfaceCell({key:'-14,10',r0:fixture});
  assert.equal(sha(canonical(a.cell)),sha(canonical(b.cell)));const expected=JSON.parse(read('tests/fixtures/ring_surface/expected.json'));assert.equal(sha(canonical(a.cell)),expected.surfaceSha256);
});

test('RSURF halo preserves whole input geometry, normal continuity and gray-box flags',async()=>{
  required('ringSurfaceCell');const before=JSON.stringify(fixture),a=await bridge(),b=await m.ringSurfaceCell({key:'-14,9',r0:fixture});
  assert.equal(JSON.stringify(fixture),before);assert.ok(b.cell);assert.deepEqual(b.unsupported,[]);
  const ga=mesh(a.cell.meshes.ground),gb=mesh(b.cell.meshes.ground),edge=new Map();
  for(let i=0;i<3600;i++)if(gb.position[i*3+2]===4500)edge.set(gb.position[i*3],{y:gb.position[i*3+1],normal:Array.from(gb.normal.slice(i*3,i*3+3))});
  for(let i=0;i<3600;i++)if(ga.position[i*3+2]===4500){const other=edge.get(ga.position[i*3]);assert.ok(other);assert.equal(ga.position[i*3+1],other.y);assert.deepEqual(Array.from(ga.normal.slice(i*3,i*3+3)),other.normal);}
  const {MK}=await import('../js/roadnet.js');
  for(const cell of [a.cell,b.cell])for(const name of ['roads','sidewalk'])if(cell.meshes[name]){const g=mesh(cell.meshes[name]);for(let i=1;i<g.aSurf.length;i+=4)assert.equal(g.aSurf[i]&~(MK.WUV|MK.FACE|MK.BACK),0);}
  await assert.rejects(()=>m.ringSurfaceCell({key:'-14,10',r0:fixture,haloM:59}),/haloM/);
});

test('RSURF ordinary wet roads are audited and omitted without a new water mesh',async()=>{
  required('ringSurfaceCell');
  const terrain={height:()=>-3,isWater:()=>true,terrainWet:()=>true,osmWet:()=>false,outsideWorld:()=>false};
  const r0={roads:{roads:[{id:17,c:'r',pts:[[-6200,4600],[-5950,4800]]}],alleys:[],areas:[]},graph:{edges:[]},water:{polygons:[]},features:{landuse:[],poi:[]}};
  const r=await m.ringSurfaceCell({key:'-14,10',terrain,r0});assert.ok(r.cell);assert.deepEqual(r.unsupported,[]);
  assert.equal(r.cell.meshes.roads,undefined);assert.equal(r.cell.meshes.water,undefined);assert.equal(r.diagnostics.roadOverWater,0);
  assert.ok(r.diagnostics.fallbacks.some(f=>f.reason==='wet-triangle-omitted'&&f.triangles>0));assert.equal(r.diagnostics.terrainWetShare,1);
  const g=mesh(r.cell.meshes.ground);for(let i=0;i<3600;i++)assert.equal(g.aFac[i*4+2],3);
});

test('RSURF samples top-most triangle and handles absent buffers',()=>{
  required('sampleSurfaceY');const p=[0,1,0,0,1,10,10,1,0,0,3,0,0,3,10,10,3,0],typed={position:{type:'Float32Array',size:3,data:Buffer.from(new Float32Array(p).buffer).toString('base64')},index:{type:'Uint32Array',size:1,data:Buffer.from(new Uint32Array([0,1,2,3,4,5]).buffer).toString('base64')}};
  assert.equal(m.sampleSurfaceY({meshes:{roads:typed}},2,2),3);assert.equal(m.sampleSurfaceY({meshes:{}},2,2),null);assert.equal(m.sampleSurfaceY(null,2,2),null);
});

test('RSURF measure/process preserve original tuples, contexts, delegation and deep schema',async t=>{
  required('measureRingCell');required('processRingCell');
  const {measureCell,processCell}=await import('../tools/gfx/ring_lib/cell.mjs');
  const {resolveRingRegion}=await import('../tools/gfx/ring_regions.mjs');
  const {shape}=await import('../tools/gfx/xb1_lib/geometry.mjs');
  const {decodeCityxDocument,validateCityxGfx}=await import('../tools/gfx/cityx_schema.mjs');
  const temp=fs.mkdtempSync(new URL('../tests/fixtures/ring_surface/.run-',import.meta.url));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const {frontage,roadIndex}=await import('../js/gfx/kits/signature.js');
  const rowsDir=path.join(temp,'rows'),contextDir=path.join(temp,'contexts');fs.mkdirSync(rowsDir);fs.mkdirSync(contextDir);
  const key='-14,10',P=[[-6000,4700],[-5994,4700],[-5994,4712],[-6000,4712]],rows=[{id:'rsurf-dimensions',src:'ring',footprint:P,...shape(P),floors:null,height:null,tags:{class:'residential'},rb:null,lm:false,ring:'ringB',cells:[key],seed16:13,frontEdge:0,frontDistance:3,eligibleRing:true}];
  for(const row of rows){Object.assign(row,frontage(row,roadIndex(fixture.roads.roads)));row.edgeRoles=row.footprint.map((_,i)=>i===row.frontEdge?'front':'side');}
  fs.writeFileSync(path.join(rowsDir,key+'.ndjson'),rows.map(r=>JSON.stringify(r)+'\n').join(''));fs.writeFileSync(path.join(contextDir,key+'.ndjson'),JSON.stringify({id:rows[0].id,frontDistance:null})+'\n');
  const region=resolveRingRegion({roads:fixture.roads,water:fixture.water.polygons,features:fixture.features});
  const baseline=await measureCell({key,rows,region,out:path.join(temp,'base'),retain:true});
  const original=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(temp,'base','-14_10.json.gz')))));
  const surface=await bridge(),measured=await m.measureRingCell({key,rows,region,out:path.join(temp,'surface'),retain:true,surface});
  const changed=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(temp,'surface','-14_10.json.gz')))));
  assert.equal(measured.records,baseline.records);assert.deepEqual(changed.buildings,original.buildings);assert.deepEqual(changed.fronts,original.fronts);
  assert.deepEqual(changed.meshes,surface.cell.meshes);assert.deepEqual(changed.junctions,surface.cell.junctions);assert.deepEqual(changed.alleys,surface.cell.alleys);assert.deepEqual(changed.nav,surface.cell.nav);
  const manifest=JSON.parse(fs.readFileSync(path.join(temp,'surface','manifest.json')));assert.deepEqual(validateCityxGfx(manifest,{dir:path.join(temp,'surface'),deep:true}).errors,[]);
  const stable=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['ms','heapBytes','rssBytes','peakRSSKiB'].includes(k)));
  for(const key of ['-14,10','-8,-8']){const a=await processCell({key,rowsDir,contextDir,workDir:path.join(temp,'pbase'),retain:true}),b=await m.processRingCell({key,rowsDir,contextDir,workDir:path.join(temp,'pdelegated'),retain:true});assert.deepEqual(stable(a),stable(b));}
  await m.processRingCell({key,rowsDir,contextDir,workDir:path.join(temp,'pfull'),retain:true,surface});
  const full=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(temp,'pfull','-14_10.json.gz')))));
  const pbase=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(temp,'pbase','-8_-8.json.gz')))));
  assert.equal(pbase.key,'-8,-8');assert.deepEqual(full.buildings,original.buildings);assert.equal(full.fronts[0][3],-1);
  const source=fs.readFileSync(moduleUrl,'utf8'),cellSource=read('tools/gfx/ring_lib/cell.mjs'),dimensions=s=>s.match(/function dimensions\(row,kits\)\{[\s\S]*?\n\}/)?.[0];
  if(dimensions(source)){assert.equal(dimensions(source),dimensions(cellSource));assert.equal(sha(dimensions(source)),JSON.parse(read('tests/fixtures/ring_surface/expected.json')).dimensionsSha256);}
  assert.match(source,/readHalo\(rowsDir,key\)/);assert.match(source,/readRows\(path\.join\(contextDir,k\+'\.ndjson'\)\)/);
});

test('RSURF stays offline with no runtime importer',()=>{
  const files=[];for(const dir of ['js','server']){const visit=url=>{for(const e of fs.readdirSync(url,{withFileTypes:true})){if(['node_modules','.git'].includes(e.name))continue;const next=new URL(e.name+(e.isDirectory()?'/':''),url);if(e.isDirectory())visit(next);else if(/\.[cm]?js$/.test(e.name))files.push(next);}};visit(new URL(dir+'/',root));}
  for(const file of files)assert.doesNotMatch(fs.readFileSync(file,'utf8'),/ring_lib\/surface|ringSurfaceCell/,String(file));
});
