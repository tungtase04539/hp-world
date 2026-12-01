await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {createChosatScene,stallPlate}=await import('../../js/interior/special/chosat.js');
const {createNhahatScene,HALL_READABILITY}=await import('../../js/interior/special/nhahat.js');
const {DATA:MARKET}=await import('../../js/interior/special/data_chosat.js');
const {DATA:THEATRE}=await import('../../js/interior/special/data_nhahat.js');
const {brandWatchHit}=await import('../../js/brands.js');
const {stallSlots}=await import('../../js/interior/special/layout.js');
const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
const day=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3;
const levels=[0,1,2,3];
const budgets=(place,t)=>place==='market'?MARKET.budgets.market[`T${t}`]:THEATRE.budgets.theatre[`T${t}`];
function resources(scene){const out=new Set();scene.traverse(o=>{for(const r of [o.geometry,o.material,o.customDepthMaterial,o.material?.map])if(r)out.add(r);});return out;}
function metrics(view){let calls=0,triangles=0,lights=0;view.scene.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}if(o.isPointLight||o.isSpotLight)lights++;});return {calls,triangles,lights};}
test('all six market cells and both theatre cells stay inside D3 budgets at every TIER',()=>{
  const table=[];
  for(const tier of levels){for(const cell of MARKET.market.cells){const lots=new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:true,tempClosed:false,level:3}]));const v=createChosatScene({tier,cell:cell.id,lots,now:day});const m=metrics(v),b=budgets('market',tier),stat=v.stats();assert.ok(Object.values(stat.stalls).every(s=>s==='open'));
      // Reserve 25 additional three-box NPC sellers on top of 25 held/open L3
      // stalls. Held stalls themselves never receive an NPC substitute.
      const worst={calls:m.calls+1,triangles:m.triangles+25*36};
      assert.ok(worst.calls<=b.calls,`${cell.id} T${tier} calls ${worst.calls}`);assert.ok(worst.triangles<=b.tris,`${cell.id} T${tier} tris ${worst.triangles}`);assert.ok(stat.static.calls<=b.calls*.75&&stat.static.triangles<=b.tris*.75,`${cell.id} static target`);assert.equal(m.lights,tier<2?0:tier===2?2:4);assert.equal(stat.cell,cell.id);
      table.push({tier,cell:cell.id,...worst,staticCalls:stat.static.calls,staticTriangles:stat.static.triangles,budgetCalls:b.calls,budgetTriangles:b.tris});
      v.scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('d3:c:'))assert.equal(o.geometry.parameters.radialSegments,MARKET.budgets.cyl['T'+tier]);});v.dispose();v.dispose();}
    for(const cell of [THEATRE.theatre.lobby,THEATRE.theatre.hall]){const v=createNhahatScene({tier,cell:cell.id,showState:cell.id==='nhahat_khan_phong'?'show':'idle'});const m=metrics(v),b=budgets('theatre',tier),stat=v.stats();assert.ok(m.calls<=b.calls,`${cell.id} T${tier} calls ${m.calls}`);assert.ok(m.triangles<=b.tris,`${cell.id} T${tier} tris ${m.triangles}`);assert.ok(stat.static.calls<=b.calls*.75&&stat.static.triangles<=b.tris*.75,`${cell.id} static target`);assert.equal(m.lights,tier<2?0:tier===2?2:4);table.push({tier,cell:cell.id,calls:m.calls,triangles:m.triangles,staticCalls:stat.static.calls,staticTriangles:stat.static.triangles,budgetCalls:b.calls,budgetTriangles:b.tris});
      v.scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('d3:c:'))assert.equal(o.geometry.parameters.radialSegments,THEATRE.budgets.cyl['T'+tier]);});v.dispose();v.dispose();}
  }
  console.log('G23_BUDGET_TABLE '+JSON.stringify(table));
});
test('scene lifecycle releases all owned resources and keeps one visible cell',()=>{
  const market=createChosatScene({tier:3});const theatre=createNhahatScene({tier:3,cell:'nhahat_khan_phong',showState:'show'});
  for(const view of [market,theatre]){const cellGroups=()=>view.scene.children.filter(x=>x.name?.startsWith('special-cell:'));assert.equal(cellGroups().length,1);view.setCell(view.cell.id==='nhahat_khan_phong'?'nhahat_sanh':'chosat_1C');assert.equal(cellGroups().length,1);const owned=resources(view.scene);let disposed=0;for(const r of owned)r.addEventListener?.('dispose',()=>disposed++);view.dispose();assert.equal(view.scene.children.length,0);assert.equal(disposed,owned.size);view.dispose();}
});
test('D3 show levels, 2.5 second curtain movement and restrained 120-second colour cadence',()=>{
  const v=createNhahatScene({tier:3,cell:'nhahat_khan_phong',showState:'idle'});assert.equal(v.stats().curtain,0);assert.equal(v.stats().house,1);v.setShowState('show');assert.equal(v.stats().curtain,0);v.update({dt:1.25});assert.equal(v.stats().curtain,.5);v.update({dt:1.25});assert.equal(v.stats().curtain,1);assert.equal(v.stats().stage,1);assert.equal(v.stats().battenColour,'l.stage');
  let previous=v.stats().battenColour,last=0;
  for(let now=0;now<=120000;now+=125){v.update({now,dt:.125});const s=v.stats();if(s.battenColour!==previous){assert.ok(now-last>=8000);last=now;previous=s.battenColour;}}assert.equal(v.stats().colourChanges,15);
  for(const [state,expected]of Object.entries(THEATRE.theatre.hall.showStates)){v.setShowState(state);v.update({dt:2.5});assert.equal(v.stats().house,expected.house);assert.equal(v.stats().stage,expected.stage);assert.equal(v.stats().curtain,expected.curtain==='open'?1:0);
    assert.equal(v.hemi.intensity,Math.max(HALL_READABILITY.hemi,THEATRE.lights.day.hemi[2]*expected.house));assert.equal(v.scene.getObjectByName('d3:b:emit').material.color.r,expected.house);
    const backdrop=v.scene.getObjectByName('special-harbour-backdrop').material.color;assert.equal(backdrop.r,expected.stage);assert.equal(backdrop.g,expected.stage);assert.equal(backdrop.b,expected.stage);
  }v.dispose();
  const c=createChosatScene({tier:0});const cylinderCalls=[];c.scene.traverse(o=>{if(o.isMesh&&o.geometry?.parameters?.radialSegments)cylinderCalls.push(o.geometry.parameters.radialSegments);});assert.ok(cylinderCalls.every(n=>n===6));c.dispose();
  const source=fs.readFileSync(new URL('../../js/brands.js',import.meta.url),'utf8');const brand=[...source.matchAll(/'([^'\n]+)'/g)].map(m=>m[1]).find(s=>s.length<30&&brandWatchHit(s)===s);assert.ok(brand);assert.equal(stallPlate('cs-1A-07',brand),'1A-07');assert.equal(stallPlate('cs-1A-07','Anh Nam'),'1A-07\nAnh Nam');
});
test('seated player thigh joints rest on the D3 seat surface',()=>{
  const v=createNhahatScene({tier:1,cell:'nhahat_khan_phong'});
  try{v.update({player:{x:4.9,z:11,y:0,seatY:.46}});v.scene.updateMatrixWorld(true);
    const actor=v.scene.getObjectByName('special-player'),mesh=actor.getObjectByName('humanoid'),hip=mesh.skeleton.bones.find(b=>b.name==='legL');
    assert.ok(Math.abs(hip.matrixWorld.elements[13]-.46)<1e-6);assert.equal(actor.children.find(o=>o!==mesh).visible,false);
    v.update({player:{x:4.15,z:11,y:0}});v.scene.updateMatrixWorld(true);assert.ok(Math.abs(hip.matrixWorld.elements[13]-.9)<1e-6);assert.equal(actor.children.find(o=>o!==mesh).visible,true);
  }finally{v.dispose();}
});
