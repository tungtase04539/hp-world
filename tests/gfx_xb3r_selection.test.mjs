import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {cardsBeforeNqlow1} from './nqlow1_card_provenance.test.mjs';
import {budgetFor} from '../js/gfx/budget.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import {stable} from '../tools/gfx/build_materials.mjs';
import {kitUids} from '../tools/gfx/kit_use.mjs';
import {selectRows,selectUsedRows,selectResidencyRows,residentCells,cellBlocks,measureUsedProfile,countPools,compareResidencyBytes,replanResidency} from '../tools/gfx/material_budget.mjs';

const serial=x=>JSON.stringify(stable(x),null,2)+'\n',uids=rows=>rows.map(r=>r.uid).sort();
const material=(id,extra={})=>({uid:'fixture/'+id,id,pkg:'fixture',family:'alpha',kind:'tile',renderClass:'wall',alphaMeaning:'none',srcW:64,srcH:64,...extra});
const decal=(id,extra={})=>material(id,{kind:'rgba',renderClass:'decal',alphaMeaning:'coverage',...extra});
function catalog(){return {
 families:['alpha','beta'],familyClasses:{alpha:[],beta:[]},classMap:{xd2:{},xd5:{}},render:{tableRows:8,texturePolicy:{}},
 materials:[material('road_asphalt_test',{pkg:'XD5',family:'shared',renderClass:'ground'}),material('roof',{srcW:128,srcH:128}),material('unused_alpha')],
 decals:[decal('mask',{kind:'mask',renderClass:'mask'}),decal('facade_alpha'),decal('facade_beta',{family:'beta'}),decal('shared',{family:'shared'}),
  decal('poster',{kind:'poster'}),decal('xd5_facade',{pkg:'XD5'}),decal('xd5_ground',{pkg:'XD5',use:'ground.test'})]
};}
const building=(index,cell,near,family='alpha')=>({index,id:'b'+index,family,cell,near,far:['fixture/roof']});
function noRowIdentities(o){if(o&&typeof o==='object')for(const [k,v]of Object.entries(o)){assert.notEqual(k,'rowIds');noRowIdentities(v);}}

test('XB3R 4x4 block bounds both cell residence readings at every metre (T3 and T1)',()=>{
 const cellM=KIT_RENDER.cellM;let checked=0;
 // Independent fixed candidate grid, rather than the production helper's search
 // bounds: outside this grid even the expanded disc cannot meet a rectangle.
 const candidates=[];for(let tx=-3;tx<=3;tx++)for(let tz=-3;tz<=3;tz++)candidates.push([tx,tz]);
 for(const profile of ['T3','T1']){
  const radius=budgetFor(profile).kitLodRadiusM[0],r=radius*1.08;assert.ok(r<cellM/2);
  for(let x=0;x<=cellM;x++)for(let z=0;z<=cellM;z++){
   const i=Math.round(x/cellM),j=Math.round(z/cellM),sample=x%25===0&&z%25===0,ring=new Set(),expanded=new Set();
   const inside=(tx,tz)=>{
    if(tx<i-2||tx>i+1||tz<j-2||tz>j+1)assert.fail(profile+' at '+[x,z]+' escapes '+[i,j]+' with '+[tx,tz]);
    checked++;
   };
   for(const [tx,tz]of candidates){
    const dx=x<tx*cellM?tx*cellM-x:x>(tx+1)*cellM?x-(tx+1)*cellM:0,dz=z<tz*cellM?tz*cellM-z:z>(tz+1)*cellM?z-(tz+1)*cellM:0,d2=dx*dx+dz*dz;
    if(d2<=(r+cellM)**2){inside(tx,tz);if(sample)expanded.add(tx+','+tz);}
    if(d2<=r*r)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){inside(tx+a,tz+b);if(sample)ring.add((tx+a)+','+(tz+b));}
   }
   if(sample)for(const [reading,expected]of [['ring',ring],['expanded_disc',expanded]])assert.deepEqual(new Set(residentCells(x,z,radius,{reading}).map(c=>c.join(','))),expected);
  }
 }
 assert.ok(checked>1000000);
 // The proof is translation invariant; exercise negative floor/corner boundaries too.
 for(const x of [0,149,150,151,300])for(const z of [0,149,150,151,300])for(const reading of ['ring','expanded_disc']){
  const a=residentCells(x,z,90,{reading}).map(([a,b])=>[a-2,b-3]);
  assert.deepEqual(residentCells(x-600,z-900,90,{reading}),a);
 }
});
test('XB3R block rows use only its 16 cells, global far, ground/masks and the family decal reserve',()=>{
 const c=catalog(),buildings=[];
 for(let tx=-2;tx<=1;tx++)for(let tz=-2;tz<=1;tz++){
  const id='near'+buildings.length;c.materials.push(material(id));buildings.push(building(buildings.length,[tx,tz],['fixture/'+id]));
 }
 for(const [i,cell]of [[16,[2,0]],[17,[-3,0]]]){c.materials.push(material('outside'+i,{family:'beta'}));buildings.push(building(i,cell,['fixture/outside'+i],'beta'));}
 const blocks=cellBlocks(buildings),block=blocks.find(b=>b.id==='block:0,0');
 assert.equal(block.buildings,16);assert.deepEqual(block.families,['alpha']);assert.equal(block.near.length,16);
 const context={...block,far:['fixture/roof']},selected=uids(selectUsedRows(c,context,'T3'));
 const expected=['fixture/road_asphalt_test','fixture/mask','fixture/roof','fixture/facade_alpha','fixture/shared','fixture/poster','fixture/xd5_facade',...block.near].sort();
 assert.deepEqual(selected,expected);assert.ok(!selected.includes('fixture/unused_alpha'));
 assert.ok(!uids(selectUsedRows(c,context,'T1')).includes('fixture/poster'));
 assert.deepEqual(uids(selectUsedRows(c,context,'T0')),['fixture/mask','fixture/road_asphalt_test','fixture/roof']);
 const empty=blocks.filter(b=>b.buildings===0);assert.equal(empty.length,1);
 const corners=new Set();for(const b of buildings)for(let i=b.cell[0]-1;i<=b.cell[0]+2;i++)for(let j=b.cell[1]-1;j<=b.cell[1]+2;j++)corners.add(i+','+j);
 assert.equal(blocks.length,corners.size+1);
 const emptyRows=uids(selectUsedRows(c,{...empty[0],far:['fixture/roof']},'T3'));
 assert.ok(emptyRows.includes('fixture/roof')&&emptyRows.includes('fixture/mask')&&emptyRows.includes('fixture/road_asphalt_test'));
 assert.ok(!emptyRows.includes('fixture/facade_alpha'));
});
test('XB3R kit uid filtering ignores only flat glass/metal, emit and KITCARD addresses',()=>{
 const c=catalog();
 assert.deepEqual(kitUids([{uids:['fixture/roof','flat:glass','flat:metal','emit','KITCARD/test','fixture/roof']}],c),['fixture/roof']);
 for(const uid of ['flat:other','emitx','kitcard/test','fixture/unknown'])assert.throws(()=>kitUids([{uids:[uid]}],c),{message:'XB3R unknown kit uid '+uid});
 assert.throws(()=>selectUsedRows(c,{near:['fixture/unknown']},'T3'),/XB3R unknown kit uid fixture\/unknown/);
});
test('XB3R reserves independent pool maxima across all blocks and records the counted rowUids',()=>{
 const c=catalog(),a=[],b=[];
 for(let i=0;i<9;i++){const row=material('a'+i);c.materials.push(row);a.push(row.uid);}
 for(let i=0;i<13;i++){const row=material('b'+i,{alphaMeaning:'coverage',srcW:32,srcH:32,family:'beta'});c.materials.push(row);b.push(row.uid);}
 const index={buildings:[building(0,[0,0],a),building(1,[10,10],b,'beta')],far:['fixture/roof'],states:['closed','open']};
 const views=[{id:'near_a',x:150,z:150},{id:'near_b',x:3150,z:3150},{id:'outside',x:-9000,z:9000}];
 const measured=measureUsedProfile({catalog:c,index,profile:'T3',views,option:'reduced'});
 for(const [caps,s]of Object.entries(measured.sets)){
  assert.equal(s.headroom,1.25);assert.equal(s.fits,true);assert.equal(measured.checks[caps].every(v=>v.pass),true);
  for(const pool of s.pools){
   const maximum=Math.max(...measured.raw.blocks[caps].map(v=>v.pools.find(p=>p.key===pool.key)?.layers??0));
   assert.equal(pool.layers,maximum,pool.key);assert.ok(pool.capacity>=maximum);
   assert.equal(pool.capacity,Math.ceil(maximum*1.25/4)*4);
  }
  const counted=countPools(s.worst.rowUids.map(uid=>[...c.materials,...c.decals].find(r=>r.uid===uid)), 'T3',s.caps,c,s.extraMipSkip);
  assert.deepEqual(counted.pools,s.worst.pools);assert.equal(counted.usedBytes,s.worst.usedBytes);
  assert.deepEqual(s.worst.rowUids,[...s.worst.rowUids].sort((a,b)=>a.localeCompare(b)));
  assert.ok(!s.worst.rowUids.includes(a[0])||!s.worst.rowUids.includes(b[0]));
 }
 noRowIdentities(measured);
 const reduced={profiles:{T3:measured.sets}},full=replanResidency(reduced,{option:'default'});
 assert.deepEqual(replanResidency(full,{option:'reduced'}).profiles,reduced.profiles);
 assert.notEqual(full.profiles.T3.desktop.worstView.usedBytes,reduced.profiles.T3.desktop.worstView.usedBytes);
});
test('XB3R --selection family dispatch equals the old selectRows path on synthetic rows',()=>{
 const c=catalog(),context={families:['alpha'],near:[],far:[]};
 for(const profile of ['T3','T2','T2M','T1','T0'])assert.deepEqual(selectResidencyRows(c,'family',context,profile),selectRows(c,context.families,profile));
 assert.notDeepEqual(selectResidencyRows(c,'used',context,'T3'),selectRows(c,context.families,'T3'));
 assert.throws(()=>selectResidencyRows(c,'typo',context,'T3'),/Unknown residency selection/);
});
test('XB3R --check comparison permits only the typing-container SHA and reports stale pools/sources',()=>{
 const before={sources:[{file:'XB1/types_core.json.gz',sha256:'a'.repeat(64)},{file:'content/gfx/materials.json',sha256:'b'.repeat(64)}],
  profiles:{T3:{desktop:{allocatedBytes:100,fits:true,pools:[{key:'albedo:8x8',layers:2,capacity:4}]}}}};
 assert.equal(compareResidencyBytes(serial(before),serial(before)).equal,true);
 const noise=structuredClone(before);noise.sources[0].sha256='c'.repeat(64);
 const comparison=compareResidencyBytes(serial(before),serial(noise));assert.equal(comparison.equal,true);assert.equal(comparison.typingOnly,true);
 assert.deepEqual(comparison.typingHashes,{recorded:'a'.repeat(64),generated:'c'.repeat(64)});
 const stale=structuredClone(noise);stale.sources[1].sha256='d'.repeat(64);
 assert.equal(compareResidencyBytes(serial(before),serial(stale)).equal,false);
 stale.profiles.T3.desktop.allocatedBytes=200;stale.profiles.T3.desktop.fits=false;stale.profiles.T3.desktop.pools[0].capacity=8;
 const changed=compareResidencyBytes(serial(before),serial(stale));assert.equal(changed.equal,false);
 assert.deepEqual(changed.changes,[{profile:'T3',caps:'desktop',allocatedBytes:'100 -> 200',fits:'true -> false',changedPools:'albedo:8x8'}]);
 assert.equal(compareResidencyBytes(serial(before),serial(noise)+'\n').equal,false);
});
test('XB3R committed residency selects used rows, cites the committed catalogue and has no rowIds',()=>{
 const bytes=fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)),r=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url)));
 assert.equal(r.selection,'used');assert.equal(r.residencyOption,'reduced');
 assert.equal(r.sources.find(s=>s.file==='content/gfx/materials.json').sha256,createHash('sha256').update(bytes).digest('hex'));
 noRowIdentities(r);
});

test('XB3R residency pins every local source even when CITYX is absent',()=>{
 const r=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url)));
 assert.ok(r.sources.some(s=>s.file==='js/gfx/kits/cards_data.js'),'card catalogue must be pinned');
 for(const source of r.sources){
  // XB1 typing is an external generated input, verified by material_budget --check.
  if(source.file==='XB1/types_core.json.gz')continue;
  assert.ok(!source.file.startsWith('/')&&!source.file.split(/[\\/]/).includes('..'),'repo-relative source');
  let bytes=fs.readFileSync(new URL('../'+source.file,import.meta.url));
  if(source.file==='js/gfx/kits/cards_data.js')bytes=cardsBeforeNqlow1(bytes); // NQLOW1: metadata-only migration, exact base-byte provenance.
  assert.equal(source.sha256,createHash('sha256').update(bytes).digest('hex'),source.file);
 }
});

// Independent witnesses prevent an earlier stale local source from masking the
// facade -> residency -> all four RING provenance edges.
test('RGCLEAN2b residency has exactly one current facade source pin',()=>{
 const file='js/facade_atlas.js';
 const r=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url)));
 const rows=r.sources.filter(s=>s.file===file);
 assert.equal(rows.length,1,'one existing facade source record');
 assert.equal(rows[0].sha256,createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex'),file);
});
for(const quadrant of ['nw','ne','se','sw'])for(const file of ['js/facade_atlas.js','content/gfx/material_residency.json']){
 test(`RGCLEAN2b ${quadrant} independently pins ${file}`,()=>{
  const pins=JSON.parse(fs.readFileSync(new URL(`../content/cityx/ring_a/${quadrant}/sector.json`,import.meta.url))).sources.toolShas;
  assert.ok(Object.hasOwn(pins,file),quadrant+': existing source pin');
  assert.equal(pins[file],createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex'),quadrant+': '+file);
 });
}
