import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOME_GRID,FURNITURE,validLayout,HOME_LEVELS,validLayoutV2,legacyLayoutToV2,homeCostHolding,homeShortTarget,furnitureQtyLimit,applyHomeAction,initialHomeV2,homeMoveV2,validateHomeIntent} from '../../js/shared/home.js';
import {loadTables,seededRandom} from './harness.mjs';
const {houses,economy}=loadTables();
// Tiny injected table exercises the rule boundary without a runtime content loader.
const cells=Object.fromEntries(houses.rows.flatMap((r,i)=>(i===3?['test_lower','test_upper','test_roof']:['test_'+r.id]).map(id=>[id,{id,houseId:r.id,W:12,D:10,H:3,grid:i?{x:0,z:0,w:12,d:10}:null,reserved:[[0,0]],rects:[],walls:[['band','slot:wall','B',0,12,.1,3,{}]],ceiling:[['c1','slot:ceiling',3,3]],rooms:[{id:'main'}]}])));
const parts=[{t:'b',p:[.25,.25,.01],s:[.5,.5,.02],m:'wood',c:'paper'}];
const rows=[{id:'chair',minHome:'room',mount:'floor',footprint:{w:1,d:1},flags:{seat:[{}]},parts},
 {id:'table',minHome:'room',mount:'floor',footprint:{w:1,d:1},flags:{surface:[{slots:2}]},parts},
 {id:'photo',minHome:'apartment',mount:'wall',flags:{photo:1},parts},
 {id:'board',minHome:'apartment',mount:'wall',flags:{photo:4},parts},
 {id:'cabinet',minHome:'apartment',mount:'floor',footprint:{w:1,d:1},flags:{displaySlots:10},parts},
 {id:'cup',minHome:'room',mount:'surface',flags:{},parts},
 {id:'lamp',minHome:'room',mount:'ceiling',flags:{},parts},
 {id:'finish',minHome:'room',mount:'finish',flags:{finish:'floor'},parts},
 {id:'premium',minHome:'townhouse',mount:'floor',footprint:{w:1,d:1},flags:{},parts}];
const furniture={rows,cells};
const place=(item,x,z=1)=>({item,x,z,rotation:0});
const owns=Object.fromEntries(rows.map(i=>[i.id,300]));
const valid=(id,layout,qty=owns)=>validLayoutV2(houses,furniture,id,layout,qty);
test('G7 level rows are frozen table projections; legacy exports remain unchanged',()=>{
 assert.ok(Object.isFrozen(HOME_LEVELS(houses)));assert.deepEqual(HOME_LEVELS(houses).map(r=>r.slots),houses.rows.map(r=>r.slots));
 const rand=seededRandom(7026),owned=FURNITURE.map(i=>i.id),actual=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));let accepted=0;
 while(accepted<2000){const layout=[],n=1+Math.floor(rand()*FURNITURE.length);
  for(const item of FURNITURE.slice(0,n)){const p={item:item.id,x:Math.floor(rand()*12),z:Math.floor(rand()*10),rotation:Math.floor(rand()*4)};if(validLayout([...layout,p],owned))layout.push(p);}
  assert.ok(validLayout(layout,owned));assert.deepEqual(legacyLayoutToV2(layout),layout);assert.ok(validLayoutV2(houses,actual,'apartment',legacyLayoutToV2(layout),Object.fromEntries(owned.map(id=>[id,1]))));assert.ok(!validLayout([...layout,...layout],owned)||!layout.length);accepted++;
 }
 assert.deepEqual(HOME_GRID,{width:12,depth:10,maxItems:32,maxGuests:8});
});
test('G7 five placement kinds, quantities, snaps, hosts, finite input and caps',()=>{
 const layout=[place('table',1),place('chair',2),{item:'photo',wall:'B',u:1,y:1},{item:'cup',host:0,slot:0},{item:'lamp',ceiling:'c1'},{item:'finish',room:'main'}];
 assert.ok(valid('apartment',layout));
 for(const p of [{item:'photo',wall:'B',u:1.1,y:1},{item:'photo',wall:'B',u:1,y:1.01},{item:'cup',host:90,slot:0},{item:'cup',host:0,slot:2},{item:'lamp',ceiling:'unknown'},{item:'finish',room:'unknown'}])assert.equal(valid('apartment',[place('table',1),p]),false,JSON.stringify(p));
 assert.equal(valid('room',[{item:'photo',wall:'B',u:1,y:1}]),false);
 assert.equal(valid('room',[place('premium',1)]),false);assert.equal(valid('ward_bed',[place('chair',1)]),false);
 const five=Array.from({length:5},(_,i)=>place('chair',i+1));assert.ok(valid('apartment',five,{chair:5}));assert.equal(valid('apartment',[...five,place('chair',6)],{chair:5}),false);
 assert.equal(valid('apartment',[place('chair',1),place('chair',1)]),false);
 assert.equal(valid('apartment',[place('chair',NaN)]),false);assert.equal(valid('apartment',[{...place('chair',1),extra:true}]),false);
 for(const c of Object.values(cells)){const id=c.houseId;assert.equal(valid(id,[{...place('chair',0,0),cell:c.id}]),false);}
 for(const h of houses.rows.filter(h=>h.slots)){
  const choices=Object.values(cells).filter(c=>c.houseId===h.id),full=Array.from({length:h.slots},(_,i)=>({...place('chair',1+i%10,1+Math.floor(i/10)%8),cell:choices[0].id}));
  assert.ok(valid(h.id,full));assert.equal(valid(h.id,[...full,{...place('chair',11,9),cell:choices[0].id}]),false);
 }
 assert.ok(valid('apartment',[{item:'board',wall:'B',u:1,y:1},{item:'photo',wall:'B',u:2,y:1},{item:'photo',wall:'B',u:3,y:1}]));
 assert.equal(valid('apartment',[{item:'board',wall:'B',u:1,y:1},{item:'board',wall:'B',u:2,y:1}]),false);
 assert.ok(valid('apartment',[place('cabinet',1)]));assert.equal(valid('apartment',[place('cabinet',1),place('cabinet',2)]),false);
 assert.ok(valid('townhouse',[place('cabinet',1),place('cabinet',2),place('cabinet',3)]));assert.equal(valid('townhouse',[place('cabinet',1),place('cabinet',2),place('cabinet',3),place('cabinet',4)]),false);
 assert.equal(valid('apartment',[...layout,{item:'cup',host:0,slot:0}]),false);assert.equal(valid('apartment',[...layout,{item:'finish',room:'main'}]),false);
});
test('G7 full-price fallback, active holding and per-debit quantity use G0 helpers',()=>{
 const balances=[0,14999,15000,44999,45000],expected={ward_bed:['ward_bed','ward_bed','ward_bed','ward_bed','ward_bed'],room:['ward_bed','ward_bed','room','room','room'],apartment:['ward_bed','ward_bed','room','room','apartment']};
 for(const [houseId,ids] of Object.entries(expected))assert.deepEqual(balances.map(balance=>homeShortTarget(houses,{houseId,balance})),ids);
 assert.deepEqual(homeCostHolding('account',null),[]);assert.deepEqual(homeCostHolding('account',{houseId:'apartment',hold:'legacy_free'}),[{ref:'account:home',id:'apartment',hold:'buy'}]);
 assert.equal(furnitureQtyLimit(economy,2000000),1);assert.equal(furnitureQtyLimit(economy,10000),200);assert.equal(furnitureQtyLimit(economy,0),0);
});
test('G7 added rules are host-independent; homes do not enter G0 lot paths',()=>{
 const s=fs.readFileSync(new URL('../../js/shared/home.js',import.meta.url),'utf8').split('// G7:')[1];
 assert.doesNotMatch(s,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/);
 assert.doesNotMatch(s,/\b(?:claimLot|releaseLot|queueJoin|createOwnershipState)\b/);
 assert.equal(houses.homesExclusive,false);assert.ok(Object.isFrozen(initialHomeV2(0)));assert.ok(Object.isFrozen(applyHomeAction));
});

test('G7 generated D3 catalog: exact 166 IDs/parts, six legacy footprints, G0 home IDs, starter sets and reserved cells',async t=>{
 const {scanBrandText}=await import('../../tools/ci_brand_grep.mjs');
 const table=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
 const sourceRoot=process.env.G7_D3_DATA??'/work/attach/G7-in/D3/data';
 assert.equal(table.rows.length,166);assert.equal(new Set(table.rows.map(r=>r.id)).size,166);
 assert.equal(table.owner,'G7');assert.equal(table.version,1);
 const text=JSON.stringify(table);assert.deepEqual(scanBrandText('content/v2/furniture.json',JSON.stringify(table,null,2)).hits,[]);assert.doesNotMatch(text,/\p{Extended_Pictographic}/u);
 for(const r of [...table.rows,...table.categories]){assert.ok(r.name.vi.trim());assert.ok(r.name.en.trim());}
 for(const r of table.rows){assert.ok(houses.rows.some(h=>h.id===r.minHome));assert.ok(r.parts.every(p=>table.materials.colours[p.c]&&table.materials.classes[p.m]));}
 for(const i of FURNITURE){const r=table.rows.find(r=>r.id===i.id);assert.ok(r.legacy);assert.deepEqual(r.footprint,{w:i.w,d:i.d});assert.equal(r.price,i.price);}
 function check(value,inCells=false){if(!value||typeof value!=='object')return;for(const [k,v] of Object.entries(value)){if(['houseId','minHome'].includes(k))assert.ok(houses.rows.some(h=>h.id===v));check(v,inCells||k==='cells');}}check(table);
 const {homeStarterLayout}=await import('../../js/shared/home.js');
 for(const h of houses.rows){const starter=homeStarterLayout(table,h.id),owned={};for(const p of starter)owned[p.item]=(owned[p.item]??0)+1;assert.ok(validLayoutV2(houses,table,h.id,starter,owned),h.id);}
 for(const c of Object.values(table.cells))for(const [x,z] of c.reserved??[]){assert.equal(validLayoutV2(houses,table,c.houseId,[{item:'home_chair',cell:c.id,x,z,rotation:0}],{home_chair:1}),false,c.id);}
 if(!fs.existsSync(sourceRoot+'/furniture.json')){t.diagnostic('D3 exact-source comparison unavailable outside the supplied attachment');return;}
 const source=JSON.parse(fs.readFileSync(sourceRoot+'/furniture.json','utf8'));
 assert.deepEqual(table.rows.map(r=>r.id),source.items.map(r=>r.id));
 for(const i of source.items){const r=table.rows.find(r=>r.id===i.id);assert.deepEqual(r.parts,i.parts);assert.deepEqual(r.flags,i.flags);assert.deepEqual(r.tris,i.tris);assert.equal(r.price,i.price);}
 const layouts=JSON.parse(fs.readFileSync(sourceRoot+'/layouts.json','utf8'));
 for(const h of Object.values(layouts.houses))for(const c of h.cells){const {houseId,camera,...copy}=table.cells[c.id];assert.deepEqual(copy,c);}
});

test('G7 rotated part bounds and window replacement fit the exact D3 opening at snapped selectors',async()=>{
 const {homeItemBounds}=await import('../../js/shared/home.js');
 const b=homeItemBounds({parts:[{t:'b',p:[0,0,0],s:[2,1,.2],rz:90}]});assert.ok(Math.abs(b.w-1)<1e-6);assert.ok(Math.abs(b.h-2)<1e-6);
 const table=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
 for(const c of Object.values(table.cells))for(const band of c.walls.filter(w=>w[1]==='slot:cua_so')){
  const p={item:'cua_kinh_nhom',wall:band[2],u:Math.ceil(band[3]*2)/2,y:band[5],cell:c.id};
  assert.ok(validLayoutV2(houses,table,c.houseId,[p],{cua_kinh_nhom:1}),c.id);
  assert.equal(validLayoutV2(houses,table,c.houseId,[p,p],{cua_kinh_nhom:2}),false);
 }
});

test('G7 shared movement: shell bounds, D3 seats, occupancy and adjacent stair links',()=>{
 const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8')),person={account_id:'me',x:1,z:1,cell:'canho'},snapshot={houseId:'apartment',cell:'canho',layout:[{item:'home_chair',x:2,z:1,rotation:0}],people:[person]};
 const seat=homeMoveV2(furniture,snapshot,person,{x:2,z:1});assert.ok(seat.ok);assert.equal(seat.seat,'canho:0:0');
 assert.equal(homeMoveV2(furniture,{...snapshot,people:[{account_id:'other',seat:seat.seat}]},person,{x:2,z:1}).code,'seat_taken');
 assert.equal(homeMoveV2(furniture,snapshot,person,{x:13,z:9}).code,'too_far');assert.equal(homeMoveV2(furniture,snapshot,person,{x:15,z:1}).code,'bad_position');
 const town={houseId:'townhouse',cell:'nhapho_t1',layout:[],people:[]},p={account_id:'me',cell:'nhapho_t1',x:10,z:0};
 assert.equal(homeMoveV2(furniture,town,p,{cell:'nhapho_t2'}).cell,'nhapho_t2');assert.equal(homeMoveV2(furniture,town,{...p,x:0},{cell:'nhapho_t2'}).code,'bad_cell');assert.equal(homeMoveV2(furniture,town,p,{cell:'nhapho_roof'}).code,'bad_cell');
});

test('G7 request identity rejects trailing newlines and extra fields',()=>{const b={action:'rent',houseId:'room',requestId:'00000000-0000-0000-0000-000000000001'};assert.equal(validateHomeIntent(b).action,'rent');for(const extra of [{requestId:b.requestId+'\n'},{requestId:b.requestId.toUpperCase()+'x'},{cell:'tro'},{qty:1}])assert.equal(validateHomeIntent({...b,...extra}).code,'bad_request');});
test('G7 actual D3 display-slot arrays enforce collection caps; room photo cap rejects surface frames',()=>{
 const table=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
 const p=(item,x,cell)=>({item,x,z:2,rotation:0,...(cell?{cell}:{})});
 assert.ok(validLayoutV2(houses,table,'apartment',[p('tu_trung_10',1)],{tu_trung_10:2}));
 assert.equal(validLayoutV2(houses,table,'apartment',[p('tu_trung_10',1),p('tu_trung_10',3)],{tu_trung_10:2}),false);
 assert.ok(validLayoutV2(houses,table,'townhouse',[p('tu_trung_30',1,'nhapho_t1')],{tu_trung_30:2}));
 assert.equal(validLayoutV2(houses,table,'townhouse',[p('tu_trung_30',1,'nhapho_t1'),p('tu_trung_30',1,'nhapho_t2')],{tu_trung_30:2}),false);
 const relaxed=structuredClone(houses);relaxed.rows.find(h=>h.id==='room').photos=1;assert.ok(validLayoutV2(relaxed,table,'room',[{item:'home_table',x:1,z:1,rotation:0},{item:'khung_ban_go',host:0,slot:0}],{home_table:1,khung_ban_go:1}));
 assert.equal(validLayoutV2(houses,table,'room',[{item:'home_table',x:1,z:1,rotation:0},{item:'khung_ban_go',host:0,slot:0}],{home_table:1,khung_ban_go:1}),false);
 for(const r of table.rows)if(Array.isArray(r.flags.displaySlots))assert.equal(r.flags.displaySlots.length,r.flags.display);
});
