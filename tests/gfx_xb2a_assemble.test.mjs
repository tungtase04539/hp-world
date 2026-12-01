import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {assembleBuilding} from '../js/gfx/kits/assemble.js';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {variantOf} from '../js/gfx/kits/variant.js';
import {normalizeKit,resolveMaterial,expandModule} from '../js/gfx/kits/dialects.js';
import {fixture,families,profiles,catalog,json} from './fixtures/gfx_xb2a/inputs.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const polys=[[[0,0],[8,0],[8,10],[0,10]],[[0,0],[10,0],[10,4],[5,4],[5,10],[0,10]],[[0,0],[9,0],[7,10],[1,10]],[[0,0],[8,0],[10,5],[6,10],[0,8]]];
test('XB2a thick wall rings meet at rectangle/L/trapezoid/pentagon corners within 1mm',()=>{
 for(const P of polys){const input=fixture('tube_old',1,P);input.rec.edgeRoles=P.map((_,i)=>i?'side':'front');const a=assembleBuilding(input);assert.ok(a.walls.length>=P.length);
  for(const w of a.walls.filter(w=>w.bottom===0)){assert.ok(w.thickness>0);assert.ok(Math.abs(w.bays.reduce((s,b)=>s+b.w,0)-Math.hypot(P[(w.edge+1)%P.length][0]-P[w.edge][0],P[(w.edge+1)%P.length][1]-P[w.edge][1]))<1e-6);const next=a.walls.find(n=>n.edge===(w.edge+1)%P.length&&n.bottom===0);assert.ok(Math.hypot(...w.outerEnd.map((x,i)=>x-next.outerStart[i]))<=.001);assert.ok(Math.hypot(...w.innerEnd.map((x,i)=>x-next.innerStart[i]))<=.001);}
 }
});
test('XB2a wall opening strips do not overlap; party walls show only exposed height',()=>{
 const f=fixture('tube_old');f.rec.edgeRoles[1]='party';f.lay.edges[1].role='party';f.lay.edges[1].bays=[];
 for(const neighbourEave of [0,5,100]){const a=assembleBuilding({...f,neighbours:{1:neighbourEave}}),w=a.walls.filter(w=>w.edge===1);if(neighbourEave>=f.lay.eave)assert.equal(w.length,0);else{assert.equal(Math.min(...w.map(w=>w.bottom)),neighbourEave);assert.ok(w.every(w=>w.openings.length===0));}}
 const a=assembleBuilding(f);for(const wall of a.walls)for(const opening of wall.openings){assert.ok(opening.x0>=-1e-6&&opening.x1<=wall.length+1e-6);assert.ok(opening.y0>=wall.bottom&&opening.y1<=wall.top);}
 for(const w of a.walls){const panels=w.panels;for(let i=0;i<panels.length;i++)for(let j=i+1;j<panels.length;j++){const A=panels[i],B=panels[j];assert.ok(Math.min(A.x1,B.x1)-Math.max(A.x0,B.x0)<=.001||Math.min(A.y1,B.y1)-Math.max(A.y0,B.y0)<=.001,'overlapping wall strips');}}
});
test('XB2a roof forms close over arbitrary footprints; surface normals point up',()=>{
 for(const P of polys)for(const form of ['flat','hip_tile','gable','shed','mansard','sawtooth','monitor','vnRoof']){
  const f=fixture('tube_old',1,P);f.lay.roof={form,pitch:27};const a=assembleBuilding(f),edges=new Map();assert.ok(a.roof.faces.length);
  for(const face of a.roof.faces){if(face.surface){const [A,B,C]=face.vertices;const ny=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]);assert.ok(ny>=-1e-6,'downward roof '+form);}
   for(let i=0;i<face.vertices.length;i++){const key=[face.vertices[i],face.vertices[(i+1)%face.vertices.length]].map(p=>p.map(x=>x.toFixed(5)).join(',')).sort().join('|');edges.set(key,(edges.get(key)||0)+1);}
  }for(const [edge,n]of edges)assert.equal(n,2,form+':'+edge);
 }
});
test('XB2a nested profile part sets, 14 kits x 5 seeds caps, and roof clutter bounds',()=>{
 for(const family of families)for(let seed=1;seed<=5;seed++){
  const input=fixture(family,seed);let prev=new Set();for(const profile of profiles){const a=assembleBuilding({...input,profile});const ids=new Set(a.parts.map(p=>p.key));for(const id of prev)assert.ok(ids.has(id),family+' removed '+id+' at '+profile);prev=ids;assert.ok(a.capTris<=a.cap+1e-6,family+' '+profile+':'+a.capTris+'>'+a.cap);for(const p of a.parts.filter(p=>p.clutter))assert.ok(p.centre[1]>=input.lay.eave);}
 }
});
test('XB2a material resolution covers every normalized module and every D3-K module',()=>{
 for(const family of families){const f=fixture(family),n=normalizeKit(f.kitRaw);for(const m of Object.values(n.modules))for(const p of m.parts){const r=resolveMaterial(p,f.kitRaw,f.params,catalog);assert.ok(r.uid,family+'/'+m.id);assert.ok(r.uid.startsWith('flat:')||catalog.materials.some(row=>row.uid===r.uid));}}
 const data=json('content/gfx/shopfront/shopfront_plugins.json');for(const m of Object.values(data.modules))for(const p of m.parts)assert.ok(resolveMaterial({matRef:p.m,texRef:p.tex},data,{},catalog).uid);
});
test('XB2a named and wildcard atlas cells remain explicit source identifiers',()=>{
 const f=fixture('market'),norm=normalizeKit(f.kitRaw),r=resolveMaterial(norm.modules.kiosk_bay.parts[1],f.kitRaw,f.params,catalog);assert.equal(r.cell,'*');
 for(const cell of ['sheet#3','sheet#arch','sheet#*']){const part={matRef:'metal',cell},resolved=resolveMaterial(part,f.kitRaw,{},catalog);assert.equal(resolved.cell,cell.endsWith('#3')?3:cell.split('#')[1]);}
 const b=buildBuildingChunks(f,{profile:'T3',catalog});assert.ok(b.missingAtlasCells.length);assert.ok(b.missingAtlasCells.every(s=>!s.includes('NaN')));
});
test('XB2a pure assembler deterministic across calls and worker_thread',async()=>{
 const input=fixture('fr_shop',7),expected=digest(assembleBuilding(input));assert.equal(digest(assembleBuilding(input)),expected);
 const target=new URL('../js/gfx/kits/assemble.js',import.meta.url).href;
 const value=await new Promise((resolve,reject)=>{const w=new Worker('const {parentPort,workerData}=require("node:worker_threads");import(workerData.target).then(m=>parentPort.postMessage(m.assembleBuilding(workerData.input)));',{eval:true,workerData:{target,input}});w.once('message',resolve);w.once('error',reject);});assert.equal(digest(value),expected);
});
test('XB2a chunk buffers match worker_thread bytes and preserve a frozen assembly input',async()=>{
 const input=fixture('fr_shop',7),assembly=assembleBuilding(input),before=digest(assembly),freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v);}return o;};freeze(assembly);
 const expected=buildBuildingChunks({...input,assembly},{profile:'T3',catalog});assert.equal(digest(assembly),before);assert.equal(digest(buildBuildingChunks({...input,assembly},{profile:'T3',catalog})),digest(expected));
 const target=new URL('../js/gfx/kits/lod0.js',import.meta.url).href,actual=await new Promise((resolve,reject)=>{const w=new Worker('const {parentPort,workerData}=require("node:worker_threads");import(workerData.target).then(m=>parentPort.postMessage(m.buildBuildingChunks(workerData.input,workerData.options)));',{eval:true,workerData:{target,input:{...input,assembly},options:{profile:'T3',catalog}}});w.once('message',resolve);w.once('error',reject);});assert.equal(digest(actual),digest(expected));
 for(const [i,chunk]of [...actual.chunks,actual.emit].entries())for(const [name,value]of Object.entries(chunk))if(ArrayBuffer.isView(value)){const ref=[...expected.chunks,expected.emit][i][name];assert.equal(value.constructor,ref.constructor);assert.deepEqual(new Uint8Array(value.buffer,value.byteOffset,value.byteLength),new Uint8Array(ref.buffer,ref.byteOffset,ref.byteLength));}
});
test('XB2a podium and rear steps use surveyed outlines with independent floor frames',()=>{
 let tower;for(let seed=1;seed<30;seed++){const f=fixture('highrise_new',seed,[[0,0],[36,0],[36,32],[0,32]]);f.rec.area=36*32;f.rec.floors=15;f.params.podium=2;f.lay.storeys.upper=Array(14).fill(3.3);f.lay.eave=f.lay.storeys.ground+14*3.3;const a=assembleBuilding(f);if(a.massing){tower=a;break;}}
 assert.equal(tower?.massing.kind,'podium-setback');assert.equal(tower.massing.splitFloor,2);for(const p of tower.massing.upperFootprint)assert.ok(p[0]>0&&p[0]<36&&p[1]>0&&p[1]<32);
 const f=fixture('tube_old',3,[[0,0],[5,0],[5,20],[0,20]]),a=assembleBuilding(f);assert.equal(a.massing.kind,'rear-step');assert.equal(Math.max(...a.massing.upperFootprint.map(p=>p[1])),14);assert.ok(a.parts.some(p=>p.key.startsWith('rear-step:upper:')));
});
test('XB2a all committed F12 subkits build data-driven geometry and resolve classes',()=>{
 const v=json('content/gfx/kits/variant/f12_roadside.json');for(const subkit of ['petrol','kiosk','temporary','site'])for(const profile of ['T3','T1']){
  const f=fixture('f12_roadside',2,[[0,0],[20,0],[20,20],[0,20]]);f.params=variantOf(v,1,0,{subkit});const a=assembleBuilding({...f,profile}),b=buildBuildingChunks(f,{profile,catalog});assert.ok(a.parts.length+a.faces.length);assert.ok(b.tris>0);assert.ok(Number.isFinite(b.cap));assert.ok(b.chunks.every(c=>c.uids.length));
 }
});
test('XB2a pinned family fixtures inspected by the probe',()=>{
 const pinned=json('tests/fixtures/gfx_xb2a/building_hashes.json');for(const family of families)for(const profile of ['T3','T1'])assert.equal(digest(assembleBuilding({...fixture(family),profile})),pinned[family][profile]);
});
