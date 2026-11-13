import test from 'node:test';
import assert from 'node:assert/strict';
let lib;
try { lib=await import('../tools/gfx/ring_frame_lib.mjs'); }
catch(error) { if(error.code!=='ERR_MODULE_NOT_FOUND'||!error.url?.endsWith('/tools/gfx/ring_frame_lib.mjs'))throw error;lib={}; }
const MiB=1048576;
const cells=Array.from({length:12},(_,i)=>({key:`${i},0`,d:i,calls:5,tris:8000,bytes:3*MiB}));
test('RFRAME admit replica T3',()=>{
  assert.equal(typeof lib.xb8b2AdmitReplica,'function','RFRAME xb8b2AdmitReplica missing');
  const r=lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:0,tris:0,bytes:0},cells});
  assert.equal(r.budget.calls,32);assert.equal(r.budget.triangles,300000);assert.equal(r.admittedBudgetOnly,6);assert.equal(r.admittedCombined,6);
  const full=lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:22,tris:1773459,bytes:395*MiB},cells});
  assert.equal(full.admittedCombined,0);assert.ok(full.binding.includes('combined.bytes'));
});
test('RFRAME T2, combined accounting, skip misfits, deterministic order and caps',()=>{
  const r=lib.xb8b2AdmitReplica({profile:'T2',envUsed:{calls:0,tris:0,bytes:0},cells});assert.equal(r.budget.calls,25);assert.equal(r.budget.triangles,200000);assert.equal(r.admittedBudgetOnly,5);
  const sample=[{key:'0,0',d:0,calls:99,tris:1,bytes:1},{key:'2,0',d:2,calls:2,tris:3,bytes:4},{key:'1,0',d:1,calls:2,tris:3,bytes:4},{key:'3,0',d:900,calls:1,tris:1,bytes:1}];
  const a=lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:64,tris:0,bytes:0},cells:sample});assert.equal(a.admittedBudgetOnly,2);assert.equal(a.admittedCombined,0);assert.deepEqual(a.keys.budgetOnly,['1,0','2,0']);
  assert.deepEqual(a,lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:64,tris:0,bytes:0},cells:sample.toReversed()}));
  const free=Array.from({length:25},(_,i)=>({key:`${i},1`,d:i,calls:0,tris:0,bytes:0}));assert.equal(lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:0,tris:0,bytes:0},cells:free}).admittedBudgetOnly,20);
  assert.equal(lib.xb8b2AdmitReplica({profile:'T0',envUsed:{calls:0,tris:0,bytes:0},cells:[]}).budget.calls,6);
  assert.throws(()=>lib.xb8b2AdmitReplica({profile:'bad',envUsed:{calls:0,tris:0,bytes:0},cells:[]}),RangeError);
  assert.throws(()=>lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:NaN,tris:0,bytes:0},cells}),/finite/);
  assert.throws(()=>lib.xb8b2AdmitReplica({profile:'T3',envUsed:{calls:0,tris:0,bytes:0},cells:[...cells,cells[0]]}),/duplicate/);
});
function poseFixture(){const sectors=[...Array.from({length:5},(_,i)=>({key:`${i+4},3`,x:i+4,z:3,ring:'A',world:'in',cityx:false})),...Array.from({length:4},(_,i)=>({key:i===0?'14,-15':`${i+15},-15`,x:i===0?14:i+15,z:-15,ring:'B',world:'in',cityx:false})),{key:'99,99',x:99,z:99,ring:'A',world:'out',cityx:false},{key:'100,100',x:100,z:100,ring:'A',world:'in',cityx:true}];
const ledger=sectors.map((s,i)=>({key:s.key,profiles:{T3:{tris:100+i}}}));const rows=sectors.map(s=>({cells:[s.key],footprint:[[s.x*450+219,s.z*450+219],[s.x*450+231,s.z*450+219],[s.x*450+231,s.z*450+231],[s.x*450+219,s.z*450+231]]}));return {sectors,ledger,rows};}
test('RFRAME poses: four densest in each ring, mandatory 14,-15, clear grid and yaw',()=>{
  const {sectors,ledger,rows}=poseFixture(),a=lib.selectInRingPoses(sectors,ledger,rows);assert.equal(a.length,8);assert.equal(a.filter(p=>p.ring==='A').length,4);assert.ok(a.some(p=>p.key==='14,-15'));assert.ok(!a.some(p=>p.key==='4,3'||p.key==='99,99'||p.key==='100,100'));
  assert.deepEqual(a,lib.selectInRingPoses(sectors.toReversed(),ledger.toReversed(),rows.toReversed()));
  const far={footprint:[[1e6,1e6],[1e6+10,1e6],[1e6+10,1e6+10],[1e6,1e6+10]]};assert.deepEqual(a,lib.selectInRingPoses(sectors,ledger,[...rows,...Array(150000).fill(far)]));
  for(const p of a){const s=sectors.find(s=>s.key===p.key);assert.equal(p.x%15,0);assert.equal(Math.abs(p.z%15),0);assert.ok(p.clearanceM>=3);assert.ok(Number.isFinite(p.yaw));assert.ok(p.x>=s.x*450&&p.x<(s.x+1)*450);assert.ok(p.z>=s.z*450&&p.z<(s.z+1)*450);}
  assert.throws(()=>lib.selectInRingPoses([],[],[]),/eight|8|four/);
});
test('RFRAME HLOD centroid-in-square indexed and unindexed triangles; dedup masks',()=>{
  const positions=[0,0,0,3,0,0,0,0,3, 12,0,0,15,0,0,12,0,3];
  assert.equal(lib.hlodUnderCells(positions,[0,1,2,3,4,5],['0,0','0,0'],10),1);assert.equal(lib.hlodUnderCells(positions,null,['1,0'],10),1);assert.equal(lib.hlodUnderCells(positions,null,[],10),0);
  assert.throws(()=>lib.hlodUnderCells(positions,[0,1,99],['0,0'],10),/index/);assert.throws(()=>lib.hlodUnderCells([NaN,0,0,1,0,0,0,0,1],null,['0,0'],10),/nonfinite/);
});
test('RFRAME post_ui reconciliation by pass, gfxSys, family and material',()=>{
 const draws=[{pass:'main',gfxSys:'other',family:'Mesh',materialType:'MeshBasicMaterial',calls:2,tris:3},{pass:'shadow',gfxSys:'ui',family:'Sprite',materialType:'SpriteMaterial',calls:1,tris:2},{pass:'post',gfxSys:'post',family:'FullScreenQuad',materialType:'ShaderMaterial',calls:3,tris:6},{pass:'main',gfxSys:'buildings',family:'Mesh',materialType:'MeshStandardMaterial',calls:90,tris:100}];
 const r=lib.postUiBreakdown(draws);assert.equal(r.calls,6);assert.equal(r.tris,11);assert.equal(Object.values(r.byPass).reduce((s,x)=>s+x.calls,0),6);assert.equal(r.byGfxSys.other.calls,2);assert.equal(r.byMaterialType.ShaderMaterial.calls,3);
});
test('RFRAME unsized texture classification: natural image, cube, GL allocation, unresolved',()=>{
 assert.equal(lib.classifyUnsizedTexture({estimatedBytes:0,image:{kind:'HTMLImageElement',naturalWidth:64,naturalHeight:32},format:1023,type:1009,generateMipmaps:false}).bytes,8192);
 assert.equal(lib.classifyUnsizedTexture({estimatedBytes:0,flags:{Cube:true},image:{faces:Array.from({length:6},()=>({width:8,height:8}))},format:1023,type:1009}).bytes,1536);
 const gl=lib.classifyUnsizedTexture({estimatedBytes:0,gl:{width:16,height:8,depth:1,levels:2,internalFormat:32856}});assert.equal(gl.bytes,640);assert.equal(gl.method,'observed-gl');
 assert.equal(lib.classifyUnsizedTexture({estimatedBytes:0,image:{kind:'undefined'}}).classification,'unresolved');
 assert.equal(lib.classifyUnsizedTexture({estimatedBytes:500}).classification,'sized');
 assert.equal(lib.classifyUnsizedTexture({gl:{target:34067,width:8,height:8,depth:1,levels:1,internalFormat:32856}}).bytes,1536);
 assert.equal(lib.classifyUnsizedTexture({gl:{width:16,height:8,depth:1,levels:1,internalFormat:999999}}).classification,'unresolved');
});
test('RFRAME mem-left is allowance minus environment, independent of cards',()=>{
 const a=lib.explainMemLeft({profile:'T3',residentMiB:-241.34838523864744,cardsMiB:1100},{allocatedBytes:394.94838523864744*MiB});assert.ok(Math.abs(a.residentMiB+241.34838523864744)<1e-8);assert.equal(a.binding,'combined environment bytes');assert.equal(a.cardsSubtracted,false);
 assert.equal(lib.explainMemLeft({profile:'T2',cardsMiB:0},{allocatedBytes:290*MiB}).residentMiB,102.4-290);
});
