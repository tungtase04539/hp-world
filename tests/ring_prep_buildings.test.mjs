import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readCSV,loadKits,prepare,rowContexts} from '../tools/gfx/xb1_lib/data.mjs';
import {variantSeed,compareId,roadIndex} from '../js/gfx/kits/signature.js';
import {shape} from '../tools/gfx/xb1_lib/geometry.mjs';
import {streamCSV,ownership,makeRecord,joinIndex,addCivicRanks,computeContexts,footprintWidth,bundleRecord} from '../tools/data/ring_buildings.mjs';
const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
function repoFunction(file,name){const s=fs.readFileSync(file,'utf8'),start=s.indexOf('function '+name+'('),body=s.indexOf('{',start);let depth=1,end=body+1;for(;depth;end++){if(s[end]==='{')depth++;if(s[end]==='}')depth--;}return s.slice(start,end);}
const env=()=>({roads:roadIndex([]),joins:joinIndex({landuse:[],poi:[]},[]),height:()=>2,landmarks:{},world:{minX:-10000,maxX:10000,minZ:-10000,maxZ:10000}});
const row=(id,P)=>({id,seed16:1,footprint:P,...shape(P),height:null,floors:null,tags:{class:null,subtype:null,amenity:null,building:null,name:null}});
const sector={key:'4,0',ring:'A',x:4,z:0};
test('stream CSV rows equal XB1 readCSV including quotes, multipolygon and closing points',async()=>{
 const f='tests/fixtures/ring_prep/b_csv.csv',rows=[];for await(const r of streamCSV(f))rows.push(r);
 assert.deepEqual(rows,readCSV(f).rows);assert.equal(rows.length,4);
});
test('centroid ownership is unique, excludes the complete core band',()=>{
 const m=new Map([['3,0',{key:'3,0',ring:'A'}],['4,0',sector]]);
 for(const cx of [0,1600,1750])assert.equal(ownership({cx,cz:0},m).reason,'coreOwned');
 assert.equal(ownership({cx:1750.01,cz:0},m).sector.key,'3,0');
 assert.equal(ownership({cx:1800,cz:0},m).sector.key,'4,0');
 assert.equal(ownership({cx:7000,cz:0},m).reason,'outside');
});
test('full XB1 authoring contract and synthetic bundle strips all name keys',()=>{
 const r=makeRecord(row('contract',rect(1900,0,10,12)),sector,env(),{});
 for(const k of ['src','id','area','width','rectFill','longSide','cx','cz','ring','floors','height','tags','rb','streetClass','streetName','frenchQuarter','lm','landuse','rowInfo','footprint','edgeRoles','front','frontEdge','frontage','frontDistance','along','streetKey','civicGuessAllowed'])assert.ok(k in r,k);
 r.tags.name='Nhà thử nghiệm';const b=bundleRecord(prepare([r],loadKits())[0]);
 const visit=o=>{if(o&&typeof o==='object'){assert.ok(!Object.hasOwn(o,'name'));Object.values(o).forEach(visit);}};visit(b);assert.equal(b.zone,'ring_a');
});
test('XB1 ring fixtures retain the specified families and subtypes',()=>{
 const base=makeRecord(row('fixture',rect(1900,0,10,12)),sector,env(),{});
 const fixtures=[
  [{...base,ring:'ringB'},'f10_suburban'],
  [{...base,area:150,landuse:'residential-village'},'f10_suburban'],
  [{...base,tags:{class:'school',building:'school',amenity:'school'}},'civic','civic.school'],
  [{...base,tags:{amenity:'fuel'}},'f12_roadside','f12_roadside.petrol'],
  [{...base,area:240,width:12,longSide:20,landuse:'residential',rowInfo:{count:4,widthSD:0,depth:20}},'f11_estate']
 ];
 for(const [r,f,s]of fixtures){const t=prepare([r],loadKits())[0].type;assert.equal(t.family,f);if(s)assert.equal(t.sub,s);}
});
test('smallest containing landuse wins; amenity polygon wins over footprint node',()=>{
 const features={landuse:[{id:'large',kind:'industrial',outer:rect(1800,-50,300,300),area:90000,holes:[]},{id:'small',kind:'residential',outer:rect(1890,-10,100,100),area:10000,holes:[]}],poi:[{id:'school',cat:'school',poly:rect(1890,-10,100,100),area:10000,x:1940,z:40},{id:'fuel',cat:'fuel',poly:null,x:1905,z:5}]};
 const e={...env(),joins:joinIndex(features,[])};
 const r=makeRecord(row('join',rect(1900,0,10,12)),sector,e,{});assert.equal(r.landuse,'residential');assert.equal(r.tags.amenity,'school');
 features.poi.shift();assert.equal(makeRecord(row('join',rect(1900,0,10,12)),sector,{...e,joins:joinIndex(features,[])},{}).tags.amenity,'fuel');
});
test('civic rank port matches extracted repository implementation',()=>{
 const original=new Function('variantSeed','compareId',repoFunction('tools/gfx/xb1_lib/data.mjs','addCivicRanks')+';return addCivicRanks;')(variantSeed,compareId);
 const a=Array.from({length:120},(_,i)=>({id:'rank-'+i,cx:i%2?5999:6001,cz:5,area:i%3?950:100,rectFill:.9,longSide:32,frontDistance:10})),b=structuredClone(a);addCivicRanks(a);original(b);assert.deepEqual(a,b);
});
test('minimum caliper port and XB1 shape agree with CITYX on 2000 seeded polygons',()=>{
 const original=new Function(repoFunction('tools/gen_cityx.mjs','footprintWidth')+';return footprintWidth;')();let seed=12345;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let k=0;k<2000;k++){const x=rand()*20000-10000,z=rand()*20000-10000,P=Array.from({length:3+k%12},()=>[x+rand()*80,z+rand()*80]);assert.ok(Math.abs(footprintWidth(P)-original(P))<=1e-9);assert.ok(Math.abs(shape(P).width-original(P))<=1e-9);}
});
test('both rings share one street context and one civic-cell ranking before split',()=>{
 const rs=Array.from({length:70},(_,i)=>({id:'union-'+i,ring:5800+3*i<5850?'ringA':'ringB',cx:5800+3*i,cz:10,area:i<6?950:120,rectFill:.9,longSide:i<6?32:20,width:10,frontDistance:8,streetKey:'way:1',streetName:'',along:i*10,front:[5900+i*10,10],frontage:10}));
 assert.ok(rs.some(r=>r.ring==='ringA')&&rs.some(r=>r.ring==='ringB'));
 const all=computeContexts(rs),ref=structuredClone(rs);addCivicRanks(ref);const rows=rowContexts(ref);
 for(const r of ref)assert.deepEqual(all.get(r.id),{civicGuessAllowed:!!r.civicGuessAllowed,rowInfo:rows.get(r.id)||null});
 assert.ok([...all.values()].every(c=>c.rowInfo?.count===70));
 assert.notDeepEqual(computeContexts(rs.filter(r=>r.ring==='ringA')),new Map([...all].filter(([id])=>rs.find(r=>r.id===id).ring==='ringA')));
});
