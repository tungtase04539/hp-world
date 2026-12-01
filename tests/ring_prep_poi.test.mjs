import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {clusterPoints,candidateId,selectFronts,gapStops,motorNetwork,directedDistances,publicName,locateCandidate,unionArea} from '../tools/data/ring_poi.mjs';
const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
test('clusters are transitive and ids independent of source order',()=>{
 const pts=[{id:'a',x:0,z:0},{id:'b',x:70,z:0},{id:'c',x:140,z:0},{id:'d',x:240,z:0}];assert.deepEqual(clusterPoints(pts,80).map(a=>a.map(p=>p.id)),[['a','b','c'],['d']]);
 assert.equal(candidateId('market',['b','a']),candidateId('market',['a','b']));assert.match(candidateId('market',['a']),/^market:[a-f0-9]{12}$/);assert.equal(candidateId('market',['b','a']),'market:'+createHash('sha256').update('a,b').digest('hex').slice(0,12));
});
test('polygon union does not double-count nested and overlapping market footprints',()=>{
 assert.ok(Math.abs(unionArea([rect(0,0,10,10),rect(5,0,10,10),rect(2,2,2,2)])-150)<1e-7);
});
test('front greedy selection respects score, id, sector cap and 60 metre spacing',()=>{
 const p=Array.from({length:40},(_,i)=>({id:String(i).padStart(2,'0'),sector:'4,0',x:i*30,z:0,score:i===1?5:1}));const out=selectFronts(p);assert.equal(out.length,8);assert.equal(out[0].id,'01');for(let i=0;i<out.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(out[i].x-out[j].x,out[i].z-out[j].z)>=60);
});
test('gap stops sample each primary/secondary edge at 500 metres and exclude OSM neighbours',()=>{
 const e={w:1,s:0,a:1,b:2,c:'p',len:1600,ow:0,pts:[[0,0],[1600,0]]};
 assert.deepEqual(gapStops({edges:[e]},[]).map(p=>p.x),[500,1000,1500]);assert.deepEqual(gapStops({edges:[e]},[{x:1000,z:0}]).map(p=>p.x),[500,1500]);
 assert.equal(gapStops({edges:[{...e,c:'r'}]},[]).length,0);
});
test('largest motor component ranks length then node id; Dijkstra respects both one-way encodings',()=>{
 const g={nodes:[1,2,3,4,5].map(id=>({id,x:id,z:0})),edges:[{a:1,b:2,c:'p',len:10,ow:1},{a:2,b:3,c:'s',len:12,ow:2},{a:4,b:5,c:'r',len:22,ow:0}]};
 const n=motorNetwork(g);assert.deepEqual([...n.largest].sort(),[1,2,3]);assert.equal(n.share,.5);
 const a=directedDistances(g,1);assert.equal(a.get(2),10);assert.equal(a.has(3),false);const b=directedDistances(g,3);assert.equal(b.get(2),12);assert.equal(b.has(1),false);
});
test('zone and public-kind names use the R0a vocabulary',()=>{
 const m=new Map([['4,0',{key:'4,0',ring:'A'}],['14,0',{key:'14,0',ring:'B'}]]);
 assert.equal(locateCandidate({x:1900,z:2},m).zone,'ring_a');assert.equal(locateCandidate({x:6400,z:2},m).zone,'ring_b');assert.equal(locateCandidate({x:0,z:0},m),null);
 for(const kind of ['industrial','port','works','harbour','pier'])assert.equal(publicName({kind,name:'Tên riêng'}),null);
 for(const kind of ['market','bus_stop','university','hospital'])assert.equal(publicName({kind,name:'Tên công cộng'}),'Tên công cộng');
});
