await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const surface=await import('../tools/gfx/ring_lib/surface.mjs');
const {readRing}=await import('../tools/data/ring_common.mjs');
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const quadrants=['nw','ne','sw','se'];
const own=new Set(read('tools/data/ring/sectors.json').sectors.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000).map(s=>s.key));
// The four R1 inventories use ports/crossings, wayId/roadId and both forms of edgeId.
const allPorts=quadrants.flatMap(q=>{const seams=read(`content/cityx/ring_a/${q}/seams.json`);return (seams.ports??seams.crossings).map(p=>({...p,quadrant:q}));});
const ports=allPorts.filter(p=>p.toQuadrant==='ringB'&&(own.has(p.fromKey)||own.has(p.toKey)));
const rejectIds=['seam:00087504a170b1f6ac264595','01301338ef24aedfbafb628b'];
const deckCases=[
  ['12,-8','alley:241072786:65ddf588376fa31a1ef1:grid:11,-8|12,-8:5400,-3441.18',761247278],
  ['1,-14','alley:424035119:2e936ab85c422a07c4d6:grid:1,-14|1,-15:558.327184,-6300',945319039],
  ['10,-10','alley:604696961:fd26e9599115b519083d:grid:10,-10|10,-9:4706.386957,-4050',957789981],
  ['-13,-6','seam:5056601802acee4f97b2cbba',945371807],
  ['-14,-6','seam:8ea52940e38e8be23400cee2',945371808],
  ['12,5','alley:1298049985:144eb5259eb38af8:cell::46.011261032',934385898],
  ['12,4','alley:242334661:537d9d58e2bc548a:cell::55.324074635',240893755],
  ['-14,5','21147208843e068d81c4daf7',1415383932]
];
const terrain=surface.ringTerrain(),cells=new Map();
const cell=async key=>{if(!cells.has(key))cells.set(key,await surface.ringSurfaceCell({key,terrain}));return cells.get(key).cell;};
const nudge=(key,point)=>point.map((v,i)=>{const p=Number(key.split(',')[i])*450;return Math.max(p+.02,Math.min(p+450-.02,v));});
async function heights(port){
  if(typeof surface.portSurfaceKind!=='function')return [null,null];
  try{const kind=surface.portSurfaceKind(port);return await Promise.all([port.fromKey,port.toKey].map(async key=>surface.sampleSurfaceY(await cell(key),...nudge(key,port.point),{kind})));}
  catch{return [null,null];} // A sampler exception is a missing class, never a crashed census.
}

test('RSURFR reject ports and deck cells have two-sided surface',async()=>{
  const ids=[...rejectIds,...deckCases.map(([,id])=>id)],missing=[];
  for(const [key,id]of deckCases){const p=ports.find(p=>p.id===id);assert.ok(p&&[p.fromKey,p.toKey].includes(key),key+' regression port');}
  for(const id of ids){const p=ports.find(p=>p.id===id);if(!p||(await heights(p)).some(y=>!Number.isFinite(y)))missing.push(id);}
  assert.deepEqual(missing, [], 'RSURFR missing two-sided surface: ' + missing.join(','));
});

test('RSURFR all 558 FACING ports have class surface on both sides within heightM',{timeout:120000},async()=>{
  assert.equal(ports.length,558);assert.equal(own.size,732);
  assert.deepEqual([...new Set(ports.map(p=>p.quadrant))].sort(),['ne','nw','se','sw']);
  const missing=[],dy=[];
  for(const p of ports){assert.notEqual(p.fromKey,p.toKey,p.id);const ys=await heights(p);if(ys.some(y=>!Number.isFinite(y)))missing.push(p.id);else if(Math.abs(ys[0]-ys[1])>surface.RING_SEAM_TOLERANCE.heightM)dy.push({id:p.id,ys});}
  assert.deepEqual(missing,[],'RSURFR missing FACING surface: '+missing.join(','));assert.deepEqual(dy,[],'RSURFR seam height exceeds heightM');
});

test('RSURFR portSurfaceKind follows R0 across all four inventory shapes and is pure',()=>{
  assert.equal(typeof surface.portSurfaceKind,'function');
  for(const [p,kind]of [[ports.find(p=>p.id===rejectIds[0]),'alley'],[ports.find(p=>p.id===rejectIds[1]),'road'],[allPorts.find(p=>p.bridge),'deck']]){assert.ok(p);assert.equal(surface.portSurfaceKind(p),kind);}
  const r0={roads:{alleys:[{id:11}],roads:[],areas:[]},graph:{edges:[{w:12,c:'h4'},{w:13,c:'r'}]}};
  const rows=[
    [{source:'graph',edgeId:'graph:11:0'},'alley'],[{source:'road',edgeId:'road:12:1'},'alley'],
    [{source:'graph',edgeId:'12:0:3:4'},'alley'],[{source:'graph',wayId:12,roadId:13},'alley'],
    [{source:'roads',roadId:11},'alley'],[{source:'alleys',edgeId:'alley:13:0'},'alley'],
    [{source:'alley',wayId:13},'alley'],[{source:'road',roadId:13},'road'],
    [{source:'graph',edgeId:'13:0'},'road'],[{source:'alleys',wayId:11,bridge:true},'deck']
  ];
  const before=JSON.stringify({r0,rows});for(const [p,kind]of rows)assert.equal(surface.portSurfaceKind(p,{r0}),kind,JSON.stringify(p));assert.equal(JSON.stringify({r0,rows}),before);
  // A preloaded subset must not accidentally consult cached default R0 classes.
  assert.equal(surface.portSurfaceKind(ports.find(p=>p.id===rejectIds[0]),{r0:{}}),'road');
});

const unpack=a=>{const b=Buffer.from(a.data,'base64');return new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
test('RSURFR alley kind equals the RSEAM authored-ground class view on two cells',async()=>{
  for(const key of ['-3,-14','-11,8']){
    const c=await cell(key),g=Object.fromEntries(Object.entries(c.meshes.ground).map(([k,v])=>[k,unpack(v)])),ids=[];
    for(let i=0;i<g.index.length;i+=3){const tri=[g.index[i],g.index[i+1],g.index[i+2]];if(tri.every(v=>v>=3600&&g.aFac[v*4+2]===0))ids.push(...tri);}
    assert.ok(ids.length,key+' authored alleys');const index=new Uint32Array(ids),view={meshes:{ground:{...c.meshes.ground,index:{type:'Uint32Array',size:1,data:Buffer.from(index.buffer).toString('base64')}}}};
    for(let i=0;i<ids.length;i+=Math.max(3,Math.floor(ids.length/30/3)*3)){
      const tri=ids.slice(i,i+3),x=tri.reduce((n,v)=>n+g.position[v*3],0)/3,z=tri.reduce((n,v)=>n+g.position[v*3+2],0)/3;
      assert.equal(surface.sampleSurfaceY(c,x,z,{kind:'alley'}),surface.sampleSurfaceY(view,x,z,{kind:'ground'}),key);
    }
    const [x,z]=key.split(',').map(Number);assert.equal(surface.sampleSurfaceY(c,x*450+1,z*450+1,{kind:'alley'}),surface.sampleSurfaceY(view,x*450+1,z*450+1,{kind:'ground'}));
  }
});

test('RSURFR roads and sidewalks are clipped to the exact cell square',async()=>{
  for(const key of new Set(['-14,10','-12,7','-13,7',...ports.flatMap(p=>[p.fromKey,p.toKey])])){
    const c=await cell(key);assert.ok(c,key);const [x,z]=key.split(',').map(v=>Number(v)*450);
    for(const kind of ['roads','sidewalk'])if(c.meshes[kind]){
      const p=unpack(c.meshes[kind].position);for(let i=0;i<p.length;i+=3)assert.ok(p[i]>=x-1e-6&&p[i]<=x+450+1e-6&&p[i+2]>=z-1e-6&&p[i+2]<=z+450+1e-6,`${key} ${kind} vertex ${i/3}: ${p[i]},${p[i+2]}`);
      const ids=unpack(c.meshes[kind].index);assert.equal(cells.get(key).diagnostics.meshTriangles[kind],ids.length/3,key+' clipped diagnostic');
      for(let i=0;i<ids.length;i+=3){const a=ids[i]*3,b=ids[i+1]*3,d=ids[i+2]*3,u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[d]-p[a],p[d+1]-p[a+1],p[d+2]-p[a+2]];assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>0,`${key} ${kind} zero-area triangle ${i/3}`);}
    }
  }
});

test('RSURFR every C3 deck emits a sampleable bridge profile',async()=>{
  const graph=readRing('tools/data/ring','graph');
  for(const [key,,wayId]of deckCases){const r=cells.get(key)??await surface.ringSurfaceCell({key,terrain});assert.ok(r.cell,key);assert.deepEqual(r.unsupported,[]);
    assert.ok(graph.edges.some(e=>e.w===wayId&&e.br==='yes'&&(e.layer??0)<=1));const d=r.diagnostics.decks.find(d=>d.wayId===wayId);assert.ok(d,key+' supported deck '+wayId);let sampled=0;
    for(const [x,z,y]of d.pts){const [cx,cz]=key.split(',').map(Number);if(x>cx*450&&x<(cx+1)*450&&z>cz*450&&z<(cz+1)*450){sampled++;const hit=surface.sampleSurfaceY(r.cell,x,z,{kind:'deck'});assert.ok(Number.isFinite(hit),key+' deck '+wayId);assert.ok(Math.abs(hit-y)<=surface.RING_SEAM_TOLERANCE.heightM);}}assert.ok(sampled,key+' deck samples');
  }
});

test('RSURFR R0 graph corroborates dry-OSM corridors without changing terrain or deck class',async()=>{
  const edge={w:917,c:'r',br:0,pts:[[-6200,4600],[-5950,4800]]},r0={roads:{roads:[{id:917,c:'r',pts:edge.pts}],alleys:[],areas:[]},graph:{edges:[edge]},water:{polygons:[]},features:{landuse:[],poi:[]}};
  const terrain={height:()=>-3,isWater:()=>true,terrainWet:()=>true,osmWet:()=>false,outsideWorld:()=>false};
  const dry=await surface.ringSurfaceCell({key:'-14,10',r0,terrain});assert.ok(dry.cell.meshes.roads);assert.ok(Number.isFinite(surface.sampleSurfaceY(dry.cell,-6100,4680)));assert.equal(dry.diagnostics.roadOverWater,0);assert.ok(dry.diagnostics.terrainWaterRoadTriangles>0);assert.equal(dry.diagnostics.terrainWetShare,1);assert.deepEqual(dry.diagnostics.decks,[]);
  assert.equal(surface.sampleSurfaceY(dry.cell,-6100,4680,{kind:'deck'}),null);assert.equal(terrain.height(-6100,4680),-3);assert.equal(terrain.isWater(-6100,4680),true);
  const wet=await surface.ringSurfaceCell({key:'-14,10',r0,terrain:{...terrain,osmWet:()=>true}});assert.equal(wet.cell.meshes.roads,undefined);assert.equal(wet.diagnostics.roadOverWater,0);
});
