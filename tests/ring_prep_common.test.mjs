import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LON0,LAT0,UX,UZ,R,TILE,sectorKey,toXZ,writeJSON,writeGz,contentSha,readRing } from '../tools/data/ring_common.mjs';
import { buildSectors,coreExcludedCount } from '../tools/data/ring_sectors.mjs';
import { CITYX_BOUNDS } from '../js/cityx_policy.js';
import { WORLD } from '../js/mapdata.js';
import { dedupeSources } from '../tools/data/ring_lib/osm.mjs';
const dir='tools/data/ring';
test('projection constants match both generator source expressions',()=>{
  const p=fs.readFileSync('tools/process_osm.mjs','utf8'),g=fs.readFileSync('tools/gen_cityx.mjs','utf8');
  const origin=p.match(/const LON0\s*=\s*([\d.]+),\s*LAT0\s*=\s*([\d.]+)/);
  assert.deepEqual([LON0,LAT0],[+origin[1],+origin[2]]);
  const scale=p.match(/const UX = ([\d.]+) \* Math.cos\(LAT0 \* Math.PI \/ 180\)/),uz=p.match(/const UZ = ([\d.]+)/);
  assert.equal(UX,+scale[1]*Math.cos(LAT0*Math.PI/180));assert.equal(UZ,+uz[1]);
  const gx=g.match(/const ux=([\d.]+)\*Math.cos\(([\d.]+)\*Math.PI\/180\)/);
  const origin2=g.match(/lo-([\d.]+)\)\*ux.*la-([\d.]+)\)\*([\d.]+)/);
  assert.deepEqual([LON0,LAT0,UZ],[+origin2[1],+origin2[2],+origin2[3]]);assert.equal(UX,+gx[1]*Math.cos(+gx[2]*Math.PI/180));
  assert.equal(toXZ(LON0,LAT0)[0],0);assert.equal(Math.abs(toXZ(LON0,LAT0)[1]),0);assert.ok(toXZ(LON0+.01,LAT0-.01).every(v=>v>0));
});
test('sector geometry pins and exact square radii',()=>{
  const s=buildSectors();assert.equal(TILE,450);assert.equal(s.length,1632);assert.equal(coreExcludedCount(),24);
  assert.equal(s.filter(s=>s.ring==='A').length,532);assert.equal(s.filter(s=>s.ring==='B').length,1100);
  for(const [r,n] of [[1600,28],[6000,108],[10000,180]])assert.equal(s.filter(s=>s.crosses.includes(r)).length,n);
  for(const axis of ['x','z']){assert.equal(Math.min(...s.map(s=>s[axis]))*TILE,-10350);assert.equal((Math.max(...s.map(s=>s[axis]))+1)*TILE,10350);}
  for(let i=1;i<s.length;i++)assert.ok(s[i-1].z<s[i].z||s[i-1].z===s[i].z&&s[i-1].x<s[i].x);
  assert.equal(sectorKey(-.1,-.1),'-1,-1');assert.deepEqual(R,{CORE:1600,BAND:1750,ALLEY:1760,ROAD:1850,AB:6000,OUTER:10000});
});
test('conditional CITYX sector count and tile keys',t=>{
  const m=JSON.parse(fs.readFileSync(dir+'/MANIFEST.json')),pins=m.runs.R0a.pins;
  if(JSON.stringify(CITYX_BOUNDS)!==JSON.stringify(pins.cityxBounds)||contentSha('content/cityx/manifest.json')!==pins.cityxManifestSha256){t.todo('CITYX bounds or manifest changed since R0a: rerun node tools/data/ring_build_osm.mjs');return;}
  const s=buildSectors().filter(s=>s.cityx),v=readRing(dir,'validation_osm');assert.equal(s.length,v.sectors.cityx);
  assert.deepEqual(s.map(s=>s.key).sort(),JSON.parse(fs.readFileSync('content/cityx/manifest.json')).tiles.map(t=>t.key).sort());
});
test('conditional WORLD sector count',t=>{
  const pins=JSON.parse(fs.readFileSync(dir+'/MANIFEST.json')).runs.R0a.pins;
  if(JSON.stringify(WORLD)!==JSON.stringify(pins.world)){t.todo('WORLD changed since R0a: rerun node tools/data/ring_build_osm.mjs');return;}
  assert.equal(buildSectors().filter(s=>s.world!=='in').length,readRing(dir,'validation_osm').sectors.reachesOutsideWorld);
});
test('canonical writers, CRLF hashing, ordered parts and graph node dedupe',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ring-prep-'));
  try{
    const a=path.join(temp,'a.json'),b=path.join(temp,'b.json.gz');assert.equal(writeJSON(a,{b:2,a:1}),writeGz(b,{b:2,a:1}));assert.equal(contentSha(a),contentSha(b));
    fs.writeFileSync(path.join(temp,'lf.txt'),'a\nb\n');fs.writeFileSync(path.join(temp,'crlf.txt'),'a\r\nb\r\n');assert.equal(contentSha(path.join(temp,'lf.txt')),contentSha(path.join(temp,'crlf.txt')));
    writeGz(path.join(temp,'graph_A.json.gz'),{schema:'hp.ring.graph/1',nodes:[{id:1}],edges:[{w:1}]});writeGz(path.join(temp,'graph_B.json.gz'),{schema:'hp.ring.graph/1',nodes:[{id:1},{id:2}],edges:[{w:2}]});
    writeJSON(path.join(temp,'MANIFEST.json'),{files:[{path:'graph_A.json.gz',logical:'graph',part:'A',owner:'R0a',location:'repo'},{path:'graph_B.json.gz',logical:'graph',part:'B',owner:'R0b',location:'repo'}]});
    assert.deepEqual(readRing(temp,'graph'),{schema:'hp.ring.graph/1',nodes:[{id:1},{id:2}],edges:[{w:1},{w:2}]});
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('OSM duplicate policy uses timestamp then filename; object key order is irrelevant',()=>{
  const a={type:'way',id:1,tags:{highway:'primary'},geometry:[]},b={...a,tags:{highway:'secondary'}};
  const r=dedupeSources([{name:'a',time:'2026-11-01',elements:[a]},{name:'c',time:'2026-11-02',elements:[b]},{name:'b',time:'2026-11-02',elements:[{...b,tags:{highway:'tertiary'}}]}]);
  assert.equal(r.elements[0].tags.highway,'tertiary');assert.equal(r.duplicate.differing,2);
  assert.equal(dedupeSources([{name:'a',time:'1',elements:[a]},{name:'b',time:'1',elements:[{geometry:[],tags:a.tags,id:1,type:'way'}]}]).duplicate.identical,1);
});
test('oversized graph splits in ring and sector order and readRing merges it',async()=>{
  const {splitPayload}=await import('../tools/data/ring_lib/payload.mjs'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'ring-parts-'));
  try{
    const nodes=Array.from({length:80},(_,id)=>({id,x:2000+id*100,z:0})),edges=nodes.slice(1).map((n,i)=>({w:i,s:0,a:i,b:i+1,c:'p',hw:'primary',len:100,ow:0,br:0,tn:0,layer:0,name:null,pts:[[nodes[i].x,0],[n.x,0]]}));
    writeJSON(path.join(temp,'graph.json'),{schema:'hp.ring.graph/1',nodes,edges});
    const parts=splitPayload(temp,{path:'graph.json',logical:'graph',part:null,owner:'R0a',location:'repo',schema:'hp.ring.graph/1'},buildSectors(),1500);
    assert.ok(parts.some(p=>p.part.startsWith('A')));assert.ok(parts.some(p=>p.part.startsWith('B')));assert.ok(parts.every(p=>p.bytes<=1500));
    writeJSON(path.join(temp,'MANIFEST.json'),{files:parts});const result=readRing(temp,'graph');assert.equal(result.nodes.length,nodes.length);assert.deepEqual(result.edges.map(e=>e.w).sort((a,b)=>a-b),edges.map(e=>e.w));
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
