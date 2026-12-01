import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.env.AO1_REPO||process.cwd());
test('AO1a: real baker, geometric occlusion and portable worker/order bytes',{timeout:30000},async()=>{
 const rel='tools/gfx/bake_kit_ao.mjs',file=path.join(root,rel);
 const source=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 assert.ok(source&&/export async function bakeKitAO\(/.test(source),'AO1a baker is absent on the base: expected new bakeKitAO contract');
 const {bakeKitAO}=await import(pathToFileURL(file).href);
 const {canonicalAOModule}=await import(pathToFileURL(path.join(root,'js/gfx/kits/ao_geometry.js')).href);
 const {buildAOBVH,traceAORay}=await import(pathToFileURL(path.join(root,'js/gfx/kits/ao_bvh.js')).href);
 const abi=fs.readFileSync(path.join(root,'docs/gfx/AO1_ABI.md'),'utf8');
 const choices=[...abi.matchAll(/^AO_REPRESENTATION:\s*(atlas-r8|vertex-u8)[ \t]*\r?$/gm)];
 assert.equal(choices.length,1,'one measured AO_REPRESENTATION decision is committed');
 const representation=choices[0][1];
 const receiver={id:'face',positions:[[-.1,-.1,0],[.1,-.1,0],[.1,.1,0],[-.1,.1,0]],normal:[0,0,1]};
 const triangles=[[[-10,-10,.05],[10,-10,.05],[10,10,.05]],[[-10,-10,.05],[10,10,.05],[-10,10,.05]]];
 const open={family:'fixture',module:'open',profile:'T3',state:'closed',receiverFaces:[receiver],occluderTriangles:[]};
 const covered={...open,module:'covered',occluderTriangles:triangles};
 assert.equal(canonicalAOModule(open),canonicalAOModule(structuredClone(open)));
 assert.notEqual(canonicalAOModule(open),canonicalAOModule(covered));
 const bvh=buildAOBVH(triangles),ray={origin:[0,0,0],direction:[0,0,1],maxDistanceM:1,epsilonM:1e-5};
 assert.equal(traceAORay(bvh,{...ray,direction:[0,0,-1]}),null);
 const hit=traceAORay(bvh,ray);
 assert.ok(hit&&Number.isFinite(hit.distance)&&Math.abs(hit.distance-.05)<1e-9);
 assert.equal(traceAORay(bvh,{...ray,maxDistanceM:.01}),null);
 const options={modules:[open,covered],kitGeometry:'1'.repeat(64),config:{rays:64,maxDistanceM:1,epsilonM:1e-5,seed:17,chartSize:4,representation}};
 const one=await bakeKitAO({...options,workers:1});
 assert.equal(one.schema,'hp.kit-ao/1');
 assert.equal(one.representation,representation);
 assert.match(one.payloadSha256,/^[a-f0-9]{64}$/);
 const mean=(data,id)=>{
  const module=data.modules.find(m=>m.module===id);assert.ok(module,'module metadata preserved');
  const received=module.receivers.find(r=>r.id==='face');assert.ok(received);
  if(data.representation==='vertex-u8'){
   assert.equal(data.atlas,undefined,'vertex representation allocates no atlas');
   const bytes=Buffer.from(received.values,'base64');assert.equal(bytes.length,receiver.positions.length);
   return bytes.reduce((sum,b)=>sum+b,0)/bytes.length;
  }
  const rect=received.rect;assert.equal(rect.length,4);
  const bytes=Buffer.from(data.atlas.data,'base64'),[x,y,w,h]=rect;
  assert.equal(bytes.length,data.atlas.width*data.atlas.height);let sum=0;
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)sum+=bytes[j*data.atlas.width+i];
  return sum/(w*h);
 };
 assert.equal(mean(one,'open'),255,'open outward receiver is white');
 assert.ok(mean(one,'covered')<mean(one,'open'),'module-local cover occludes receiver');
 for(const workers of [2,4])assert.equal(JSON.stringify(await bakeKitAO({...options,modules:[covered,open],workers})),JSON.stringify(one),'whole serialized bytes independent of order/workers');
 const changed=await bakeKitAO({...options,config:{...options.config,maxDistanceM:.01},workers:1});
 assert.notEqual(changed.payloadSha256,one.payloadSha256);
 assert.equal(mean(changed,'covered'),255,'occluder outside max distance cannot darken');
 const self={...open,occluderTriangles:[[[.1,.1,0],[-.1,-.1,0],[.1,-.1,0]],[[-.1,-.1,0],[.1,.1,0],[-.1,.1,0]]]};
 assert.equal(mean(await bakeKitAO({...options,modules:[self]}),'open'),255,'positive normal offset prevents self-acne');
 // Generate this fixture once alongside the implementation, commit it, and never
 // rewrite expected bytes in a test. It must contain genuine partial occlusion.
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/gfx_ao1a/portable.json'),'utf8'));
 assert.equal(fixture.options.config.representation,representation);
 const expected=fixture.expected;
 assert.ok(expected&&expected.modules?.length,'committed portable expected data required');
 const byteValues=expected.representation==='atlas-r8'
  ? Buffer.from(expected.atlas.data,'base64')
  : Buffer.concat(expected.modules.flatMap(m=>m.receivers.map(r=>Buffer.from(r.values,'base64'))));
 assert.ok(new Set(byteValues).size>=3&&byteValues.some(b=>b>0&&b<255),'portable fixture exercises partial occlusion and rounding');
 const actual=await bakeKitAO({...fixture.options,workers:1});
 assert.equal(JSON.stringify(actual),JSON.stringify(expected),'tiny committed bytes survive Node/V8 builds');
});

async function loadAO() {
 const file=path.join(root,'tools/gfx/bake_kit_ao.mjs');
 assert.ok(fs.existsSync(file),'AO1a baker is absent on the base: expected new bakeKitAO contract');
 return {bake:await import(pathToFileURL(file)),geometry:await import(pathToFileURL(path.join(root,'js/gfx/kits/ao_geometry.js'))),bvh:await import(pathToFileURL(path.join(root,'js/gfx/kits/ao_bvh.js')))};
}
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Independent plane+barycentric brute reference; it shares no BVH/slab/shear code.
function brute(triangles,ray) {
 const length=Math.sqrt(dot(ray.direction,ray.direction)),d=ray.direction.map(x=>x/length);let result=null;
 for(let id=0;id<triangles.length;id++) {
  const [a,b,c]=triangles[id],u=sub(b,a),v=sub(c,a),n=cross(u,v),den=dot(n,d);if(den===0)continue;
  const distance=dot(n,sub(a,ray.origin))/den;
  if(!Number.isFinite(distance)||distance<ray.epsilonM||distance>ray.maxDistanceM||result&&distance>result.distance)continue;
  const p=sub(ray.origin.map((x,i)=>x+distance*d[i]),a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),pu=dot(p,u),pv=dot(p,v),det=uu*vv-uv*uv;
  if(!(det>0))continue;const y=(vv*pu-uv*pv)/det,z=(uu*pv-uv*pu)/det;
  if(y<0||z<0||y+z>1)continue;
  if(!result||distance<result.distance||distance===result.distance&&id<result.triangleId)result={distance,triangleId:id};
 }
 return result;
}
test('AO1a: BVH agrees with independent brute force, closed boundaries and degenerate rays',{timeout:30000},async()=>{
 const {bvh:{buildAOBVH,traceAORay}}=await loadAO();
 let state=1234567;const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 const triangles=Array.from({length:40},()=>Array.from({length:3},()=>Array.from({length:3},()=>random()*4-2)));
 triangles.push([[0,0,0],[0,0,0],[0,0,0]],[[0,0,0],[1,1,1],[2,2,2]]);
 const tree=buildAOBVH(triangles),before=JSON.stringify(triangles);
 assert.ok(Object.isFrozen(tree)&&Object.isFrozen(tree.nodes)&&Object.isFrozen(tree.triangles[0][0]));
 assert.equal(JSON.stringify(tree),JSON.stringify(buildAOBVH(triangles)));
 for(let i=0;i<1500;i++) {
  const origin=Array.from({length:3},()=>random()*6-3),direction=Array.from({length:3},()=>random()*2-1);
  if(i%7===0)direction[i%3]=0;if(i%19===0)direction[(i+1)%3]=-0;
  const ray={origin,direction,maxDistanceM:.01+random()*5,epsilonM:1e-5},a=traceAORay(tree,ray),b=brute(triangles,ray);
  assert.equal(!!a,!!b,'seeded hit '+i);if(a){assert.ok(Math.abs(a.distance-b.distance)<1e-10);assert.equal(a.triangleId,b.triangleId);}
 }
 assert.equal(before,JSON.stringify(triangles),'builder does not mutate inputs');
 const square=[[[0,0,1],[1,0,1],[1,1,1]],[[0,0,1],[1,1,1],[0,1,1]],[[0,0,1],[1,0,1],[1,1,1]]],boundary=buildAOBVH(square);
 const ray={origin:[.5,.5,0],direction:[0,0,1],maxDistanceM:1,epsilonM:1e-5};
 for(const p of [[0,0,0],[1,1,0],[1,.5,0],[.5,.5,0]])assert.deepEqual(traceAORay(boundary,{...ray,origin:p}),brute(square,{...ray,origin:p}));
 assert.equal(traceAORay(boundary,ray).triangleId,0,'shared diagonal and duplicate tie choose original lowest ID');
 assert.equal(traceAORay(boundary,{...ray,direction:[0,0,2]}).distance,1,'distance is in metres');
 assert.equal(traceAORay(boundary,{...ray,maxDistanceM:1-1e-12}),null,'maximum distance is closed, with no fuzzy reach');
 assert.equal(traceAORay(boundary,{...ray,epsilonM:1}).distance,1,'minimum boundary is included');
 assert.equal(traceAORay(boundary,{...ray,origin:[.5,.5,2],direction:[0,0,-1]}).distance,1,'two sided');
 assert.equal(traceAORay(boundary,{...ray,origin:[.5,.5,1],direction:[1,0,0]}),null,'coplanar');
 assert.equal(traceAORay(boundary,{...ray,origin:[1+1e-12,.5,0]}),null,'parallel slab outside');
 assert.ok(traceAORay(boundary,{...ray,origin:[1-1e-12,.5,0]}),'grazing slab inside');
 assert.equal(traceAORay(buildAOBVH([[[0,0,0],[1,1,1],[2,2,2]]]),ray),null,'collinear triangle');
 assert.equal(traceAORay(buildAOBVH([]),ray),null);
 const cube=[];for(const z of [-1,1])cube.push([[-1,-1,z],[1,-1,z],[1,1,z]],[[-1,-1,z],[1,1,z],[-1,1,z]]);
 assert.equal(traceAORay(buildAOBVH(cube),{...ray,origin:[0,0,0]}).distance,1,'origin inside bounds');
 for(const change of [{direction:[0,0,0]},{direction:[NaN,0,1]},{epsilonM:0},{maxDistanceM:Infinity}])assert.throws(()=>traceAORay(boundary,{...ray,...change}),/Invalid/);
});

test('AO1a: both representations map real cleaned receivers, clipped vertices and rigid frames',{timeout:30000},async()=>{
 const {bake,geometry:g}=await loadAO(),samples=bake.sampleThreeModules();
 const {buildBuildingChunks}=await import(pathToFileURL(path.join(root,'js/gfx/kits/lod0.js')));
 const geometryBefore=JSON.stringify(samples.modules),kitGeometry='3'.repeat(64);
 assert.deepEqual(samples.modules.map(m=>m.family+'/'+m.module),['tube_old/loggia','fr_villa/arch_window','port_warehouse/DOCK']);
 assert.deepEqual(samples.modules.map(m=>m.receiverFaces.length),[12,26,24],'actual post-assembly receivers, with real reveals and cleanup');
 for(const sample of samples.prepared)for(const angle of [0,Math.PI/2,.731]) {
  const input={...sample.input,rec:{...sample.input.rec,footprint:sample.input.rec.footprint.map(([x,z])=>[13+x*Math.cos(angle)-z*Math.sin(angle),17+x*Math.sin(angle)+z*Math.cos(angle)])}};
  const route=sample.family==='tube_old'?'door_upper':sample.family==='port_warehouse'?'DOOR_BAY':'arch_window';
  const shifted=g.extractAOModules(input,{moduleAliases:{[route]:sample.module},onlyModules:[sample.module]});
  assert.ok(shifted.occurrences.some(o=>o.signature===sample.occurrence.signature),'actual assembly reuses rigid local geometry '+sample.family);
 }
 const low=bake.sampleThreeModules({profiles:['T1']});
 for(let i=0;i<3;i++)assert.notEqual(g.canonicalAOModule(samples.modules[i]),g.canonicalAOModule(low.modules[i]),'profile identity is explicit');
 for(const representation of ['vertex-u8','atlas-r8']) {
  const config={rays:8,maxDistanceM:1,epsilonM:1e-5,seed:17,chartSize:4,representation};
  const data=await bake.bakeKitAO({modules:samples.modules,kitGeometry,config}),catalog=await g.validateAOCatalog(data,{kitGeometry,config,modules:samples.modules});
  assert.equal(JSON.stringify(await bake.bakeKitAO({modules:[...samples.modules].reverse(),kitGeometry,config,workers:4,taskOrder:'reverse'})),JSON.stringify(data),'actual reverse shard execution and four workers preserve packed bytes');
  assert.ok(Object.isFrozen(catalog)&&Object.isFrozen(catalog.modules[0]));
  await assert.rejects(g.validateAOCatalog(data,{kitGeometry:'4'.repeat(64)}),/Stale AO kitGeometry/);
  await assert.rejects(g.validateAOCatalog(data,{config:{...config,rays:16}}),/Stale AO config/);
  const shape=structuredClone(samples.modules[0]);for(const f of shape.receiverFaces)for(const p of f.positions)p[0]*=1.1;for(const t of shape.occluderTriangles)for(const p of t)p[0]*=1.1;
  await assert.rejects(g.validateAOCatalog(data,{modules:[shape]}),/Stale AO geometry/);
  const altered=structuredClone(data);altered.modules[0].state='open';await assert.rejects(g.validateAOCatalog(altered),/payload digest/);
  const reseal=async value=>{delete value.payloadSha256;value.payloadSha256=await g.aoSHA256(g.canonicalAOJSON(value));return value;};
  if(representation==='atlas-r8') {
   const damaged=structuredClone(data),bytes=Buffer.from(damaged.atlas.data,'base64'),[x,y]=damaged.modules[0].receivers[0].rect;
   bytes[y*damaged.atlas.width+x-1]^=1;damaged.atlas.data=bytes.toString('base64');
   await assert.rejects(g.validateAOCatalog(await reseal(damaged)),/gutter/);
   const overlap=structuredClone(data);overlap.modules[0].receivers[1].rect=[...overlap.modules[0].receivers[0].rect];
   await assert.rejects(g.validateAOCatalog(await reseal(overlap)),/overlap/);
  }
  await assert.rejects(g.validateAOCatalog(data,{sources:{kind:'wrong'}}),/Stale AO sources/);
  for(const sample of samples.prepared) {
   const built=buildBuildingChunks({...sample.input,assembly:sample.result.assembly},{profile:sample.profile,catalog:sample.input.catalog,budget:{residency:null,capacities:64}}),chunks=[...built.chunks,built.emit],before=JSON.stringify(chunks);
   assert.throws(()=>g.mapAOVertices({assembly:sample.result,chunks,catalog:data,profile:sample.profile}),/validated/);
   const result=g.mapAOVertices({assembly:sample.result,chunks,catalog,profile:sample.profile});
   assert.ok(result.matched>0,'real receiver map '+sample.family);assert.equal(result.ambiguous,0);assert.equal(before,JSON.stringify(chunks));
   const emit=result.chunks.at(-1),bytes=Object.values(emit)[0];
   if(representation==='vertex-u8')assert.ok(bytes.every(v=>v===255),'emit neutral');
   else {const neutral=catalog.atlas.neutralUV.map(v=>Math.floor(v*65535+.5));assert.ok(bytes.every((v,i)=>v===neutral[i%2]));}
   const pose={origin:[8,0,16],u:[0,0,1],out:[-1,0,0]},placed=g.placeAOAssembly(sample.result,pose);
   assert.equal(placed.occurrences.find(o=>o.id===sample.occurrence.id).signature,sample.occurrence.signature,'rigid transform reuses exact canonical bytes');
   const moved=chunks.map(c=>{
    const positions=new Float32Array(c.positions.length),normals=new Float32Array(c.normals.length);
    for(let i=0;i<c.positions.length;i+=3){positions.set([8-c.positions[i+2],c.positions[i+1],16+c.positions[i]],i);normals.set([-c.normals[i+2],c.normals[i+1],c.normals[i]],i);}return {...c,positions,normals};
   });
   const mapped=g.mapAOVertices({assembly:placed,chunks:moved,catalog,profile:sample.profile});
   assert.equal(mapped.matched,result.matched,'rigid placement preserves receiver coverage');
   const disabled=g.mapAOVertices({assembly:{...sample.result,profile:'T0'},chunks,catalog,profile:'T0'});assert.equal(disabled.matched,0);assert.equal(disabled.neutral,chunks.reduce((n,c)=>n+c.positions.length/3,0));
   assert.throws(()=>g.placeAOAssembly(sample.result,{...pose,u:[0,0,2]}),/rigid/);
  }
 }
 assert.equal(JSON.stringify(samples.modules),geometryBefore,'bakes and mapping never mutate geometry');
 const open=structuredClone(samples.modules[0]);open.state='open';assert.notEqual(g.canonicalAOModule(open),g.canonicalAOModule(samples.modules[0]));
 const flipped=structuredClone(samples.modules[0]);flipped.receiverFaces[0].normal=flipped.receiverFaces[0].normal.map(x=>-x);assert.notEqual(g.canonicalAOModule(flipped),g.canonicalAOModule(samples.modules[0]));
 assert.equal(g.canonicalAOModule({...samples.modules[0],worldFrame:{origin:[100,0,-400],rotation:90}}),g.canonicalAOModule(samples.modules[0]));
 assert.throws(()=>g.canonicalAOModule({...samples.modules[0],receiverFaces:[{...samples.modules[0].receiverFaces[0],normal:[0,0,NaN]}]}),/Invalid/);
});

test('AO1a: generated default data imports inertly and validates against current real inputs',{timeout:30000},async()=>{
 const {bake,geometry:g}=await loadAO(),file=path.join(root,'js/gfx/kits/ao_sample_data.js'),source=fs.readFileSync(file,'utf8');
 assert.match(source,/^\/\/ GENERATED by tools\/gfx\/bake_kit_ao\.mjs;/);assert.ok(!/\bimport\b/.test(source));
 const data=(await import(pathToFileURL(file))).default,samples=bake.sampleThreeModules(),identity=bake.aoSourceIdentity();
 assert.deepEqual(data.modules.map(m=>m.family+'/'+m.module).sort(),['fr_villa/arch_window','port_warehouse/DOCK','tube_old/loggia']);
 assert.ok(data.modules.every(m=>m.profile==='T3'&&m.state==='closed'));
 assert.equal(source,bake.aoModuleText(data));
 const catalog=await g.validateAOCatalog(data,{kitGeometry:identity.kitGeometry,sources:identity,modules:samples.modules});
 assert.equal(catalog.representation,data.config.representation);assert.equal(data.sampleInputs.length,3);
});

test('AO1a: real coplanar clipping keeps source charts; unknown and ambiguous owners stay neutral',{timeout:30000},async()=>{
 const {bake,geometry:g}=await loadAO(),sample=bake.sampleThreeModules().prepared[2];
 const {buildBuildingChunks}=await import(pathToFileURL(path.join(root,'js/gfx/kits/lod0.js')));
 const part=sample.occurrence.parts[0],sign={...part,key:'foreign:sign:0',module:'foreign',matRef:'sign',shape:'plane',centre:[3,3.7,-3],size:[1.33,.5],priority:0};
 const input={...sample.input,assembly:{...sample.result.assembly,parts:[...sample.result.assembly.parts,sign]}};
 const prepared=g.extractAOModules(input,{moduleAliases:{DOOR_BAY:'DOCK'},onlyModules:['DOCK']});
 assert.equal(prepared.occurrences.find(o=>o.id===sample.occurrence.id).signature,sample.occurrence.signature,'foreign sign clips receivers without entering blockers');
 const clipped=prepared.cleanWorld.filter(f=>f.aoPartKey===part.key&&f.aoPrimitive===0);
 assert.ok(clipped.length>1,'actual disjointFaces cuts the source into pieces');
 const built=buildBuildingChunks(input,{profile:'T3',catalog:sample.input.catalog,budget:{residency:null,capacities:64}});
 const data=await bake.bakeKitAO({modules:[sample.occurrence.module],kitGeometry:'6'.repeat(64),config:{rays:16,chartSize:4,representation:'atlas-r8'}}),catalog=await g.validateAOCatalog(data);
 const mapped=g.mapAOVertices({assembly:prepared,chunks:built,catalog,profile:'T3'});assert.ok(mapped.matched>0);assert.equal(mapped.ambiguous,0);
 const face=sample.occurrence.module.receiverFaces.find(f=>f.id==='DOCK:0:0/face:0/piece:0'),entry=catalog.modules[0],receiver=entry.receivers.find(r=>r.id===face.id);
 let clippedVertices=0;
 for(let c=0;c<built.chunks.length;c++)for(let i=0;i<built.chunks[c].positions.length;i+=3) {
  const p=Array.from(built.chunks[c].positions.slice(i,i+3)),local=g.aoToLocal(p,sample.occurrence.frame);
  if(!clipped.some(f=>g.aoFaceWeights({positions:f.vertices,normal:f.normal},p,2e-5))||!g.aoFaceWeights(face,local,2e-5)||face.positions.some(v=>Math.hypot(...sub(v,local))<1e-5))continue;
  const chunk=built.chunks[c];let sourceTriangle=false;
  for(let t=0;t<chunk.index.length;t+=3) {
   const indices=Array.from(chunk.index.slice(t,t+3));if(!indices.includes(i/3))continue;
   const centre=[0,1,2].map(k=>indices.reduce((sum,index)=>sum+chunk.positions[index*3+k],0)/3);
   if(clipped.some(f=>g.aoFaceWeights({positions:f.vertices,normal:f.normal},centre,2e-5)))sourceTriangle=true;
  }
  if(!sourceTriangle)continue; // The foreign sign has separate vertices at the SAME boundary positions.
  const normal=Array.from(built.chunks[c].normals.slice(i,i+3));if(dot(normal,[0,0,-1])<.99)continue;
  assert.deepEqual(Array.from(mapped.chunks[c].kitAOUV.slice(i/3*2,i/3*2+2)),g.aoReceiverUV(catalog,receiver,local),'new clipped vertex maps its source chart');clippedVertices++;
 }
 assert.ok(clippedVertices>0,'checks uploaded vertices introduced by clipping');
 const doubled={...prepared,cleanWorld:prepared.cleanWorld.flatMap(f=>f.aoPartKey===part.key?[f,{...f}]:[f])},ambiguous=g.mapAOVertices({assembly:doubled,chunks:built,catalog,profile:'T3'});
 assert.ok(ambiguous.ambiguous>0);assert.ok(ambiguous.matched<mapped.matched);
 const unknown=g.mapAOVertices({assembly:{...prepared,occurrences:[]},chunks:built,catalog,profile:'T3'});assert.equal(unknown.matched,0);assert.ok(unknown.neutral>0);
});

test('AO1a: helper-expanded shop occurrence, conservative cutout policy and sibling isolation',{timeout:30000},async()=>{
 const {bake,geometry:g}=await loadAO(),sample=bake.sampleThreeModules().prepared[0];
 const {layout}=await import(pathToFileURL(path.join(root,'js/gfx/kits/grammar.js')));
 const rec={...sample.input.rec,rb:{useName:'shop'},type:{pins:{groundUse:'shop'}}},params={...sample.input.params,front:'shop',wall:'wall',door:'door',railing:'railing'},lay=layout(rec,sample.input.kitRaw,params);
 const prepared=g.extractAOModules({...sample.input,rec,params,lay,kitNorm:undefined});
 const shop=prepared.occurrences.find(o=>o.module.family==='D3-K');assert.ok(shop,'real assembleBuilding helper-expanded shopfront is captured');
 assert.ok(shop.parts.length>4&&shop.module.occluderTriangles.length>0&&shop.module.receiverFaces.length>0);
 assert.ok(prepared.diagnostics.some(d=>/cutout|glass|emissive/.test(d.reason)),'unavailable opacity/emission is diagnosed');
 const before=shop.signature;
 const extra={key:'unrelated:0',module:'unrelated',shape:'box',centre:[1000,1000,1000],size:[1,1,1],rot:[0,0,0],matRef:'wall',frame:{origin:[0,0,0],u:[1,0,0],out:[0,0,1]},material:shop.parts[0].material};
 const changed=g.extractAOModules({...sample.input,rec,params,lay,assembly:{...prepared.assembly,parts:[...prepared.assembly.parts,extra]}});
 assert.equal(changed.occurrences.find(o=>o.id===shop.id).signature,before,'other modules never enter local occluders');
 const data=await bake.bakeKitAO({modules:[shop.module],kitGeometry:'5'.repeat(64),config:{rays:4,chartSize:4,representation:'vertex-u8'}});
 assert.equal(data.modules.length,1);assert.equal(data.atlas,undefined);
 const key=bake.aoSourceIdentity();assert.match(key.kitGeometry,/^[a-f0-9]{64}$/);assert.ok(key.kitGeometryFiles['js/gfx/kits/assemble.js']);assert.ok(key.consumed['js/gfx/kits/ao_geometry.js']);
 for(const file of ['js/gfx/kits/ao_bvh.js','js/gfx/kits/ao_geometry.js','js/gfx/kits/runtime.js','js/gfx/kits/worker.js','js/gfx/flags.js'])assert.equal(key.kitGeometryFiles[file],undefined,'outgoing kit closure excludes AO/runtime');
});

test('AO1a: committed partial bytes use integer sampling without clock or transcendental functions',{timeout:30000},async()=>{
 const {bake,geometry:g}=await loadAO(),fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/gfx_ao1a/portable.json')));
 const saved=new Map();for(const name of ['random','sin','cos','pow','exp']){saved.set(name,Math[name]);Math[name]=()=>{throw Error('Forbidden sampling function '+name);};}
 let actual;try{actual=await bake.bakeKitAO({...fixture.options,workers:1});}finally{for(const [name,fn]of saved)Math[name]=fn;}
 assert.equal(JSON.stringify(actual),JSON.stringify(fixture.expected));
 const module=actual.modules[0],shape=JSON.parse(module.signature);shape.receiverFaces[0].positions[0][0]=-0;
 const neutral={family:'fixture',module:'zero',profile:'T3',state:'closed',receiverFaces:[{id:'zero',positions:[[-0,-1,0],[1,-1,0],[1,1,0],[0,1,0]],normal:[0,-0,1]}],occluderTriangles:[]};
 assert.equal(g.canonicalAOModule(neutral),g.canonicalAOModule(JSON.parse(JSON.stringify(neutral))));
 const text=bake.aoModuleText(actual);assert.match(text,/^\/\/ GENERATED/);assert.match(text,/\nexport default /);assert.ok(!/\bimport\b/.test(text));
 for(const workers of [0,3,5])await assert.rejects(bake.bakeKitAO({...fixture.options,workers}),/workers/);
 await assert.rejects(bake.bakeKitAO({...fixture.options,kitGeometry:'bad'}),/sources/);
 await assert.rejects(bake.bakeKitAO({...fixture.options,config:{...fixture.options.config,rays:0}}),/config/);
});
