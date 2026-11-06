import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../net/register.mjs');
const {configureHomeScenes,createHomeScene}=await import('../../js/interior/home.js');
const {ROOM_BUDGETS}=await import('../../js/shared/interior.js');
const {Matrix4}=await import('three');
import {homeStarterLayout,validLayoutV2} from '../../js/shared/home.js';
import {loadTables} from './harness.mjs';
const {houses}=loadTables(),furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
const noop=()=>{},context=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),measureText:()=>({width:10})},{get:(t,k)=>t[k]??noop});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
configureHomeScenes(furniture);
function count(view){let objects=0,calls=0,triangles=0;view.scene.traverseVisible(o=>{objects++;if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});return{objects,calls,triangles};}
function fullLayout(id,n,item='home_chair',spread=false){
 const result=[],cells=Object.values(furniture.cells).filter(c=>c.houseId===id),candidates=cells.map(cell=>{
  const options=[];for(let z=0;z<(cell.grid?.d??0);z++)for(let x=0;x<cell.grid.w;x++)options.push({item,x,z,rotation:0,...(id==='townhouse'?{cell:cell.id}:{})});return options;
 });
 const take=i=>{while(candidates[i].length){const p=candidates[i].shift();if(validLayoutV2(houses,furniture,id,[...result,p],{[item]:n})){result.push(p);return true;}}return false;};
 if(spread){let progress=true;while(result.length<n&&progress){progress=false;for(let i=0;i<cells.length&&result.length<n;i++)progress=take(i)||progress;}}
 else for(let i=0;i<cells.length&&result.length<n;i++)while(result.length<n&&take(i)){}
 return result;
}
const evidence=[];
test('G7 scene all TIER / cells, starter and full home budgets including maximum guests',()=>{
 const layouts=[['ward_bed','ward',[]],['room','tro',homeStarterLayout(furniture,'room')],['apartment','canho',homeStarterLayout(furniture,'apartment')],['apartment','canho',fullLayout('apartment',32)]];
 const town=fullLayout('townhouse',80);assert.equal(town.length,80);assert.ok(validLayoutV2(houses,furniture,'townhouse',town,{home_chair:80}));
 for(const cell of ['nhapho_t1','nhapho_t2','nhapho_roof'])layouts.push(['townhouse',cell,town]);
 const spread=fullLayout('townhouse',80,'home_chair',true);assert.equal(spread.length,80);assert.equal(new Set(spread.map(p=>p.cell)).size,3);
 for(const tier of [0,1,2,3])for(const [houseId,cell,layout0] of layouts){
  const layout=houseId==='townhouse'?spread:layout0,view=createHomeScene({tier,cell,houseId});
  const guests=houses.rows.find(r=>r.id===houseId).guests;
  view.update({layout,cell,hour:21,people:Array.from({length:guests+1},(_,i)=>({x:1+i%5,z:1+Math.floor(i/5),cell,seat:null}))});
  const actual=count(view),budget=ROOM_BUDGETS[tier];assert.ok(actual.calls<=budget.calls,JSON.stringify({tier,cell,actual,budget}));assert.ok(actual.triangles<=budget.triangles);
  assert.ok(actual.calls<=budget.calls*.75);assert.ok(actual.triangles<=budget.triangles*.75);
  view.scene.traverse(o=>{if(o.isInstancedMesh){const m=new Matrix4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);assert.ok(m.determinant()>0,'InstancedMesh requires positive scales: '+o.name);}}});
  const points=view.scene.children.filter(o=>o.isPointLight);assert.ok(points.length<=furniture.lights.points['T'+tier]);if(tier<=1)assert.equal(points.length,0);
  view.scene.traverse(o=>{if(tier<=1&&o.name?.includes(':glass'))assert.equal(o.material.transparent,false);});
  assert.equal(view.scene.children.filter(o=>o.isGroup).length,2);
  evidence.push({tier,houseId,cell,items:layout.length,actors:guests+1,calls:actual.calls,triangles:actual.triangles,budget,target:.75,pointLights:points.length});
  const seen=new Set(view.resources()),canvases=view.canvases();let disposed=0;for(const r of seen)r.addEventListener('dispose',()=>disposed++);view.dispose();view.dispose();assert.equal(disposed,seen.size);assert.ok(canvases.every(c=>c.width===0&&c.height===0));assert.equal(view.scene.children.length,0);
 }
 if(process.env.G7_EVIDENCE)fs.writeFileSync(process.env.G7_EVIDENCE+'/scene_budgets.json',JSON.stringify(evidence,null,2)+'\n');
});
test('G7 no-argument scene equals captured base object/call/triangle counts',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g7_legacy_scene.json',import.meta.url),'utf8'));
 for(const {snapshot,objects,calls,triangles} of fixtures){const view=createHomeScene();view.update(snapshot);assert.deepEqual(count(view),{objects,calls,triangles});view.dispose();}
});
test('G7 cell changes release resources; only the current townhouse floor is built',()=>{
 const view=createHomeScene({tier:3,houseId:'townhouse',cell:'nhapho_t1'});const first=new Set(view.resources());let disposed=0;for(const r of first)r.addEventListener('dispose',()=>disposed++);
 view.update({layout:[],people:[],cell:'nhapho_t2'});assert.equal(disposed,first.size);assert.equal(view.cell,'nhapho_t2');assert.ok(view.points.some(p=>p.act==='floor_up'));assert.ok(!view.resources().some(r=>first.has(r)));
 view.update({layout:[],people:[],cell:'nhapho_roof'});assert.equal(view.cell,'nhapho_roof');assert.ok(view.points.some(p=>p.act==='floor_down'));view.dispose();
});
test('G7 heavier valid full layouts stay within budgets; metre textures and hour-only updates keep resources',()=>{
 for(const houseId of ['apartment','townhouse'])for(const tier of [0,1,2,3]){
  const n=houses.rows.find(h=>h.id===houseId).slots,layout=fullLayout(houseId,n,'phuong_bonsai',houseId==='townhouse'),qty={phuong_bonsai:n};
  assert.ok(validLayoutV2(houses,furniture,houseId,layout,qty));
  for(const cell of Object.values(furniture.cells).filter(c=>c.houseId===houseId)){
   const view=createHomeScene({tier,cell});view.update({layout,people:[],hour:12});const actual=count(view),limit=ROOM_BUDGETS[tier];assert.ok(actual.calls<=limit.calls*.75);assert.ok(actual.triangles<=limit.triangles*.75,JSON.stringify({houseId,tier,cell:cell.id,actual,limit}));
   const before=view.resources();view.update({hour:21});assert.deepEqual(view.resources(),before,'clock-only update retains geometry and materials');
   for(const mesh of view.scene.children[0].children){const shader={vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <map_fragment>'};mesh.material.onBeforeCompile(shader);assert.match(shader.vertexShader,/g7Radii/);if(mesh.material.map&&!mesh.name.includes(':decal'))assert.match(shader.fragmentShader,/texture2D\(map, g7Uv\)/);}
   view.dispose();
  }
 }
});

test('G7 concentrated 80-item house remains under the hard budget; record additional 75% target evidence',()=>{
 const result=[],layout=fullLayout('townhouse',80,'phuong_bonsai');assert.equal(layout.length,80);
 for(const tier of [0,1,2,3])for(const cell of Object.values(furniture.cells).filter(c=>c.houseId==='townhouse')){
  const view=createHomeScene({tier,cell});view.update({layout,people:Array.from({length:houses.rows.at(-1).guests+1},(_,i)=>({x:i%5,z:4,cell:cell.id}))});
  const actual=count(view),budget=ROOM_BUDGETS[tier];assert.ok(actual.calls<=budget.calls);assert.ok(actual.triangles<=budget.triangles,JSON.stringify({tier,cell:cell.id,actual,budget}));result.push({tier,cell:cell.id,itemsInCell:layout.filter(p=>p.cell===cell.id).length,...actual,budget,target75:actual.calls<=budget.calls*.75&&actual.triangles<=budget.triangles*.75});view.dispose();
 }
 if(process.env.G7_EVIDENCE)fs.writeFileSync(process.env.G7_EVIDENCE+'/scene_stress.json',JSON.stringify(result,null,2)+'\n');
});
test('G7 actors use D3 cell centres and authored seat offsets; changed layout invalidates a seat pose',async()=>{
 const {Matrix4,Vector3}=await import('three');
 const view=createHomeScene({tier:1,houseId:'apartment'}),layout=[{item:'home_chair',x:2,z:3,rotation:0}];
 view.update({layout,people:[{account_id:'me',x:0,z:0,seat:null}]});let mesh=view.scene.children[1].children[0],m=new Matrix4();mesh.getMatrixAt(0,m);let p=new Vector3().setFromMatrixPosition(m);assert.equal(p.x,.5);assert.equal(p.z,.5);
 view.update({people:[{account_id:'me',x:2,z:3,seat:'canho:0:0'}]});mesh=view.scene.children[1].children[0];mesh.getMatrixAt(0,m);p.setFromMatrixPosition(m);const flag=furniture.rows.find(i=>i.id==='home_chair').flags.seat[0];assert.ok(Math.abs(p.x-(2+flag.x))<1e-6);assert.ok(Math.abs(p.z-(3+flag.z))<1e-6);
 view.update({layout:[{...layout[0],x:4}]});view.scene.children[1].children[0].getMatrixAt(0,m);p.setFromMatrixPosition(m);assert.ok(Math.abs(p.x-(4+flag.x))<1e-6);view.dispose();
});
