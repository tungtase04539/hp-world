import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {CITYX_GFX_ERROR_CODES,validateCityxGfx,validateCityxCell,cityxPacker,decodeCityxDocument,decodeCityxBuffer} from '../tools/gfx/cityx_schema.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const typed=(type,size,values)=>({type,size,data:Buffer.from(new globalThis[type](values).buffer).toString('base64')});
const point=()=>typed('Float32Array',3,[0,0,0,1,0,0,0,0,1]);
const cell=()=>({key:'0,0',x:0,z:0,buildings:[],props:[],junctions:[],fronts:[],alleys:[],nav:[],meshes:{ground:{position:point(),index:typed('Uint16Array',1,[0,1,2])}},kit:{plan:[],cardKeys:[],lod1:{profile:'T1',entries:[]},lod2:{profile:'T1',entries:[]}}});
const cost={triangles:1,bytes:42,calls:1},catalog={schema:'hp.gfx.kitcards/1',sets:[]};
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cityx-schema-')),write=(f,v)=>{const b=gzipSync(JSON.stringify(v));fs.writeFileSync(path.join(dir,f),b);return {sha256:sha(b),downloadBytes:b.length};},c=cell(),file='0_0.json.gz',meta=write(file,c),cardMeta=write('cards.json.gz',catalog),manifest={schema:'hp.gfx.cityx/1',region:{},sources:{csvSha256:'0'.repeat(64)},histograms:{},e6:{},sharedCards:{file:'cards.json.gz',...cardMeta},tiles:[{key:'0,0',x:0,z:0,file,...meta,tierCosts:Array(4).fill(cost),profileCosts:Object.fromEntries(['T0','T1','T2','T2M','T3'].map(k=>[k,cost]))}]};return {dir,c,manifest,write};}
const codes=new Set();
function reject(code,edit){const f=fixture();try{edit(f);const r=validateCityxGfx(f.manifest,{dir:f.dir});assert.equal(r.ok,false,code);assert.ok(r.errors.some(e=>e.includes(code+':')),`${code}: ${r.errors.join('\n')}`);codes.add(code);}finally{fs.rmSync(f.dir,{recursive:true,force:true});}}
test('XB8b1 schema decodes actual byte buffers, finite values and every rejection class',()=>{
  const f=fixture();try{assert.equal(validateCityxGfx(f.manifest,{dir:f.dir}).ok,true);}finally{fs.rmSync(f.dir,{recursive:true,force:true});}
  reject('ROOT',f=>f.manifest=null);reject('SCHEMA',f=>f.manifest.schema='wrong');reject('MANIFEST',f=>f.manifest.tiles={});
  reject('TILE',f=>f.manifest.tiles[0].x=.5);reject('FILE',f=>f.manifest.tiles[0].file='../escape.json.gz');
  reject('HASH',f=>f.manifest.tiles[0].sha256='f'.repeat(64));reject('BYTES',f=>f.manifest.tiles[0].downloadBytes++);
  reject('COST',f=>f.manifest.tiles[0].tierCosts=[]);reject('DUPLICATE',f=>f.manifest.tiles.push({...f.manifest.tiles[0]}));
  reject('MISSING',f=>fs.unlinkSync(path.join(f.dir,'0_0.json.gz')));reject('GZIP',f=>fs.writeFileSync(path.join(f.dir,'0_0.json.gz'),'bad gzip'));
  const mutate=(code,fn)=>reject(code,f=>{fn(f.c);Object.assign(f.manifest.tiles[0],f.write('0_0.json.gz',f.c));});
  mutate('CELL',c=>delete c.meshes);mutate('TUPLE',c=>c.props=[[0,1,2]]);mutate('BUFFER',c=>c.meshes.ground.position.data='!');
  mutate('INDEX',c=>c.meshes.ground.index=typed('Uint16Array',1,[0,1,99]));
  mutate('FINITE',c=>c.meshes.ground.position=typed('Float32Array',3,[NaN,0,0,1,0,0,0,0,1]));
  mutate('MATERIAL',c=>{c.meshes.ground.kind='roof';c.meshes.ground.uids=['unknown'];});
  mutate('CARD',c=>c.kit.cardKeys=['missing']);mutate('PLAN',c=>c.kit.plan=[{id:'bad',fadeIndex:-1}]);mutate('FULL',c=>c.kit.lod1={});mutate('NAME',c=>c.kit.businessName='private label');
  reject('PACKING',f=>{const p=cityxPacker().document(f.c);p.data.meshes.ground.position={$buffer:999};Object.assign(f.manifest.tiles[0],f.write('0_0.json.gz',p));});
  assert.deepEqual([...codes].sort(),[...CITYX_GFX_ERROR_CODES].sort());
});
test('XB8b1 FULL shares equal arrays with LITE and rejects malformed decoded payloads',()=>{
  const p=cityxPacker(),input={lod1:{positions:point(),other:typed('Float32Array',1,[-0,0,1.5])}},main=p.document(input),count=p.counts(),full=p.document({lod1:{positions:point(),other:typed('Float32Array',1,[-0,0,2.5])}},count);
  assert.equal(full.buffers.length,1,'equal positions stored once');assert.deepEqual(decodeCityxDocument(main),input);
  const expanded=decodeCityxDocument(full,main);assert.equal(expanded.lod1.positions.data,input.lod1.positions.data);assert.equal(Object.is(decodeCityxBuffer(expanded.lod1.other)[0],-0),true);
  assert.throws(()=>decodeCityxDocument(full),/base dictionary/);
  for(const mutate of [d=>d.base.faces++,d=>d.buffers[0].codec='unknown',d=>d.buffers[0].data='!',d=>d.data.lod1.positions={$buffer:-1},d=>d.data.lod1.positions={$faces:100},d=>d.base.buffers=-1]){const broken=structuredClone(full);mutate(broken);assert.throws(()=>decodeCityxDocument(broken,main));}
  const c=cell(),r=validateCityxCell(c,{cards:{sets:new Map(),keys:new Set()},full:{lod1:{profile:'T3',entries:[]}}});assert.ok(r.errors.some(e=>e.includes('redundant')));
});

test('XB8b1 FULL shares identical LOD entries and rejects cyclic dictionary references',()=>{
  const p=cityxPacker(),entry={id:'shared',ids:['a'],chunks:[{positions:point()}]},main=p.document({lod1:{entries:[entry]},lod2:{entries:[entry]}}),counts=p.counts(),full=p.document({lod1:{entries:[entry,{...entry,id:'different'}]}},counts);
  assert.equal(main.entries.length,1);assert.equal(full.entries.length,1);
  assert.deepEqual(decodeCityxDocument(full,main).lod1.entries,[entry,{...entry,id:'different'}]);
  for(const edit of [d=>d.entries[0]={$entry:1},d=>d.data.lod1.entries[0]={$entry:999},d=>d.base.entries=-1]){const broken=structuredClone(full);edit(broken);assert.throws(()=>decodeCityxDocument(broken,main),/entry/);}
});

test('XB8b1 schema rejects malformed tuple widths, entry counts and all FULL metadata paths',()=>{
  const mutate=(code,fn)=>reject(code,f=>{fn(f.c);Object.assign(f.manifest.tiles[0],f.write('0_0.json.gz',f.c));});
  for(const edit of [c=>c.meshes.ground.position.size=1,c=>c.buildings=[[[[0,0],[1,0],[0,1]],3.9,0]],c=>c.fronts=[[0,0,0]],c=>c.meshes.ground.normal=typed('Int8Array',3,[0,127,0])])mutate('TUPLE',edit);
  for(const edit of [c=>delete c.meshes.ground.position,c=>c.meshes.ground.position.type='Float64Array',c=>c.meshes.ground.position.data='AA==',c=>c.meshes.ground.position.size=0])mutate('BUFFER',edit);
  mutate('INDEX',c=>c.meshes.ground.index=typed('Uint16Array',1,[0,1]));
  for(const edit of [c=>c.nav=[[1,2,3]],c=>c.alleys=[{id:1,kind:0,w:3,a:[0],b:[1,2]}],c=>c.junctions=[{x:1,z:2,h:2,rad:4,arms:[{}]}],c=>c.junctions=[{}]])mutate('TUPLE',edit);
  mutate('COST',c=>c.meshes.ground.tris=17);mutate('COST',c=>c.meshes.ground.bytes=17);
  mutate('PLAN',c=>c.kit.lod1.entries=[{id:'x',ids:['missing'],chunks:[],tris:0,bytes:0}]);
  mutate('CARD',c=>{c.meshes.ground={...c.meshes.ground,positions:c.meshes.ground.position,kind:'card',uids:['KITCARD/missing'],cardSets:['missing'],cardFaces:[]};});
  reject('FULL',f=>Object.assign(f.manifest.tiles[0],{fullFile:'../escape.full.json.gz',fullSha256:'0'.repeat(64),fullBytes:0}));
  reject('MISSING',f=>Object.assign(f.manifest.tiles[0],{fullFile:'0_0.full.json.gz',fullSha256:'0'.repeat(64),fullBytes:0}));
  reject('FULL',f=>{const meta=f.write('0_0.full.json.gz',{lod1:{profile:'T1',entries:[]}});Object.assign(f.manifest.tiles[0],{fullFile:'0_0.full.json.gz',fullSha256:meta.sha256,fullBytes:meta.downloadBytes});});
  reject('CARD',f=>{const meta=f.write('cards.json.gz',{});Object.assign(f.manifest.sharedCards,meta);});
  reject('CARD',f=>f.manifest.sharedCards.file='other.json.gz');
  reject('CARD',f=>Object.assign(f.manifest.sharedCards,f.write('cards.json.gz',{schema:'hp.gfx.kitcards/1',sets:[null]})));
  reject('CARD',f=>Object.assign(f.manifest.sharedCards,f.write('cards.json.gz',{schema:'hp.gfx.kitcards/1',sets:[],runtime:{sets:{broken:{albedoA:{depth:-1}}}}})));
});

test('XB8b1 schema rejects individual decoded material and card address failures',()=>{
  const cards={sets:new Map([['fixture',{layers:[{key:'fixture-key'}]}]]),keys:new Set(['fixture-key'])},c=cell();
  const pane={fullRect:[0,0,1,1],night:[0,0,0,0],glow:[0,0,0,0],tint:[1,1,1],fx:[0,0,0,0]},patch={bank:0,layer:0,rect:[0,0,1,1],repeat:[1,1],wet:[0,0,0,0],surface:[0,0,0,0],lum:[0,0,0,0]},flat={fullRect:[0,0,1,1],albedo:[1,1,1],wet:[0,0,0,0],surface:[0,0,0,0]};
  const chunk={...c.meshes.ground,kind:'card',uids:['KITCARD/fixture'],gfxMat:typed('Uint16Array',1,[0,0,0]),cardSets:['fixture'],cardFaces:[{metric:[1,1,0,0],cells:[pane],patches:[patch],materials:[flat]}],cardMetric:typed('Float32Array',4,[-1,0,0,0,-1,0,0,0,-1,0,0,0]),tris:1,bytes:96};
  c.buildings=[[[[0,0],[1,0],[0,1]],3.9,0,0,0,1]];c.fronts=[[0,0,0,-1,-1]];c.kit.plan=[{id:'p',fadeIndex:1,buildingIndex:0,height:3.9,floors:1,sourceGeometrySha256:'0'.repeat(64)}];c.kit.lod1.entries=[{id:'entry',ids:['p'],chunks:[chunk],tris:1,bytes:96}];
  const initial=validateCityxCell(c,{cards});assert.equal(initial.ok,true,initial.errors.join('\n'));
  const bad=(code,fn)=>{const copy=structuredClone(c);fn(copy.kit.lod1.entries[0].chunks[0]);const r=validateCityxCell(copy,{cards});assert.equal(r.ok,false);assert.ok(r.errors.some(e=>e.startsWith(code+':')),r.errors.join('\n'));};
  bad('MATERIAL',m=>delete m.uids);bad('MATERIAL',m=>m.gfxMat=typed('Uint16Array',1,[1,1,1]));
  bad('CARD',m=>m.cardSets=[]);bad('CARD',m=>delete m.cardFaces);bad('CARD',m=>m.cardFaces=[null]);
  bad('CARD',m=>m.cardFaces[0].patches[0].bank=1);bad('CARD',m=>m.cardFaces[0].patches[0].layer=1);
  bad('CARD',m=>m.cardMetric=typed('Float32Array',4,[-2,0,0,0,-2,0,0,0,-2,0,0,0]));
  for(const k of ['rect','wet','surface','lum','repeat'])bad('TUPLE',m=>m.cardFaces[0].patches[0][k]=[]);
  for(const k of ['fullRect','night','glow','tint','fx'])bad('TUPLE',m=>m.cardFaces[0].cells[0][k]=[]);
  for(const k of ['fullRect','albedo','wet','surface'])bad('TUPLE',m=>m.cardFaces[0].materials[0][k]=[]);
  bad('FINITE',m=>m.cardFaces[0].cells[0].tint[0]=Infinity);
  bad('NAME',m=>m.cardFaces[0].operator='private label');
});

test('XB8b1 schema rejects manifest, runtime texture and decoded LOD entry inconsistencies',()=>{
  reject('HASH',f=>f.manifest.sources.csvSha256='bad');reject('TILE',f=>f.manifest.tiles=[null]);
  reject('BYTES',f=>f.manifest.tiles[0].downloadBytes=-1);reject('COST',f=>delete f.manifest.tiles[0].profileCosts.T2M);
  reject('COST',f=>f.manifest.tiles[0].tierCosts=[null,null,null,null]);
  reject('CARD',f=>{const v={schema:'hp.gfx.kitcards/1',sets:[],runtime:{sets:{fixture:{albedoA:{width:2,height:2,depth:1,data:typed('Uint8Array',1,[0,0,0,0])}}},addresses:[]}};Object.assign(f.manifest.sharedCards,f.write('cards.json.gz',v));});
  reject('CARD',f=>{const v={schema:'hp.gfx.kitcards/1',sets:[],runtime:{sets:{},addresses:[['missing','missing',0]]}};Object.assign(f.manifest.sharedCards,f.write('cards.json.gz',v));});
  const bad=(code,fn)=>{const c=cell();fn(c);const r=validateCityxCell(c);assert.equal(r.ok,false);assert.ok(r.errors.some(e=>e.startsWith(code+':')),r.errors.join('\n'));};
  bad('CELL',c=>c.extra=true);bad('CELL',c=>c.props={});bad('CELL',c=>c.meshes.ground=null);bad('TILE',c=>c.key='1,0');
  bad('PLAN',c=>delete c.kit.cardKeys);bad('TUPLE',c=>c.buildings=[[[[0,0],[1,0],[0]],3.9,0,0,0,1]]);
  const c=cell();c.buildings=[[[[0,0],[1,0],[0,1]],3.9,0,0,0,1]];c.fronts=[[0,0,0,-1,-1]];c.kit.plan=[{id:'p',fadeIndex:1,buildingIndex:0,height:3.9,floors:1,sourceGeometrySha256:'0'.repeat(64)}];
  c.kit.lod1.entries=[{id:'entry',ids:['p'],chunks:[{...c.meshes.ground,tris:1,bytes:42}],tris:1,bytes:42}];
  assert.equal(validateCityxCell(c).ok,true);c.kit.lod1.entries[0].bytes++;
  assert.ok(validateCityxCell(c).errors.some(e=>e.startsWith('COST: lod1 entry count')));
  const packed=cityxPacker().document(cell());for(const mutate of [p=>p.buffers={},p=>p.faces={},p=>p.base=null,p=>p.buffers[0].data='AA==',p=>p.data.meshes.ground.position={$buffer:0,extra:1}]){const copy=structuredClone(packed);mutate(copy);assert.throws(()=>decodeCityxDocument(copy));}
});
