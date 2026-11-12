await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

async function loadModule(spec) {
  const url=new URL(spec,import.meta.url);
  try{return await import(url.href);}
  catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return null;throw error;}
}
const room=await loadModule('../../js/nq/rooms/truyen_thong.js');
const {validateCell}=await import('../../js/nq/contract.js');
const {measure}=await import('../../js/nq/kit.js');
const {ROOM_BUDGETS}=await import('../../js/shared/interior.js');
const {contentTable}=await import('../../js/shared/ui_text.js');
const THREE=await import('three');
const fixture=file=>JSON.parse(readFileSync(new URL('./fixtures/nq03/'+file+'.json',import.meta.url),'utf8'));
const history=contentTable(fixture('history'),'content/nq/history.json');
const plaques=contentTable(fixture('plaques'),'content/nq/plaques.json');
const data=room?.cellData();
// Independent copy of the special walk semantics: no NQ01 or special imports.
function reachablePoints(cell) {
  if(!cell)return [];
  const step=.25,radius=.3,cols=Math.round(cell.W/step),rows=Math.round(cell.D/step);
  const blocks=cell.rects.filter(r=>!['zone','decor'].includes(r.o?.kind));
  const blocked=Array.from({length:rows*cols},(_,n)=>{
    const x=(n%cols+.5)*step,z=(Math.floor(n/cols)+.5)*step;
    return x<radius||z<radius||x>cell.W-radius||z>cell.D-radius||blocks.some(r=>x>r.x-radius&&x<r.x+r.w+radius&&z>r.z-radius&&z<r.z+r.d+radius);
  });
  const index=p=>Math.floor(p.z/step)*cols+Math.floor(p.x/step);
  const start=index(cell.pointsOut.find(p=>p.id==='to_hanh_lang'));
  const seen=new Set(blocked[start]?[]:[start]),queue=[...seen];
  for(let i=0;i<queue.length;i++) {
    const n=queue[i],x=n%cols,z=Math.floor(n/cols);
    for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const a=x+dx,b=z+dz,m=b*cols+a;
      if(a<0||a>=cols||b<0||b>=rows||blocked[m]||seen.has(m))continue;
      seen.add(m);queue.push(m);
    }
  }
  return cell.pointsOut.filter(p=>seen.has(index(p)));
}
function reachableViews(id) {return id===data?.id?reachablePoints(data).filter(p=>/^view_\d\d$/.test(p.id)):[];}

test('NQ03 all twelve exhibit views are reachable from the corridor',()=>{
  assert.equal(reachableViews('nq_truyen_thong').length,12);
});

test('NQ03 frozen cell validates, labels all actions, reserves panels, cabinets and dedication',()=>{
  assert.equal(room?.CELL_ID,'nq_truyen_thong');
  assert.deepEqual(validateCell(data),{ok:true,errors:[]});
  assert.deepEqual([data.W,data.D,data.H],[12,7.5,4.2]);
  const frozen=value=>{if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));Object.values(value).forEach(frozen);}};frozen(data);
  assert.equal(data.palette.wall,'#edd9a1');
  assert.equal(data.rects.filter(r=>/^panel_\d\d$/.test(r.id)).length,12);
  assert.equal(data.rects.filter(r=>r.prop==='cabinet').length,2);
  assert.equal(data.rects.find(r=>r.id==='dedication_slot').o.kind,'decor');
  assert.equal(reachablePoints(data).length,data.pointsOut.length);
  const link=data.pointsOut.find(p=>p.id==='to_hanh_lang');assert.equal(link.act,'cell_link');assert.equal(link.o.to,'nq_hanh_lang');
  const teacher=data.pointsOut.find(p=>p.id==='teacher');assert.equal(teacher.act,'teacher');assert.equal(teacher.o.teacherRole,'history');
  for(const point of data.pointsOut)for(const lang of ['vi','en'])assert.ok(point.o.label[lang].trim());
  for(const point of data.pointsOut.filter(p=>/^view_\d\d$/.test(p.id))) {
    assert.equal(point.act,'view_exhibit');
    const rect=data.rects.find(r=>r.id===point.o.panel);
    assert.ok(rect);
    assert.ok(Math.abs(Math.hypot(point.x-rect.x-rect.w/2,point.z-rect.z-rect.d/2)-.9)<.12);
  }
});

test('NQ03 every tier has one shared exhibit material and reserves room for integration',()=>{
  assert.equal(typeof room?.buildCell,'function');
  for(const tier of [0,1,2,3]) {
    const built=room.buildCell({tier,history,plaques});
    try {
      const stats=measure(built.group),limit=ROOM_BUDGETS[tier];
      assert.ok(stats.calls<=limit.calls-12,JSON.stringify({tier,stats}));
      assert.ok(stats.triangles<=.8*limit.triangles,JSON.stringify({tier,stats}));
      assert.deepEqual(built.stats(),stats);
      const materials=new Set(),maps=new Set();
      built.group.traverse(o=>{if(o.isMesh){assert.equal(o.castShadow,false);assert.equal(o.receiveShadow,false);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.map){materials.add(m);maps.add(m.map);}assert.equal(Boolean(m.envMap),tier>=2);}}});
      assert.equal(materials.size,1);assert.equal(maps.size,1);
      assert.equal([...maps][0].image.width,tier<2?1024:2048);
      const list=data.pointsOut.filter(p=>p.act==='view_exhibit').flatMap(p=>built.entriesFor(p.id));
      assert.equal(list.length,12);assert.equal(new Set(list.map(e=>e.id)).size,12);
      assert.deepEqual(built.entriesFor('unknown'),[]);
      console.log('NQ03_BUDGET '+JSON.stringify({tier,...stats}));
    } finally {built.dispose();built.dispose();}
  }
});

test('NQ03 table refresh twice reuses the atlas; invalid data becomes plain panels',()=>{
  const built=room.buildCell({tier:1,history,plaques});
  try {
    let texture;built.group.traverse(o=>{if(o.material?.map)texture=o.material.map;});
    const image=texture.image;
    built.setHistory(history,plaques);built.setHistory(history,plaques);
    assert.equal(texture.image,image);
    built.setHistory(fixture('history'),fixture('plaques'));
    assert.equal(data.pointsOut.flatMap(p=>built.entriesFor(p.id)).length,0);
    built.setHistory(contentTable({milestones:'bad'},'content/nq/history.json'),null);
    assert.equal(built.entriesFor('view_01').length,0);
    built.setHistory(history,plaques);
    assert.equal(built.entriesFor('view_01').length,1);
  }finally{built.dispose();}
  for(const options of [{},{history:null,plaques:null},{history:{milestones:[]},plaques:{}},{history:'bad',plaques:'bad'}]) {
    const empty=room.buildCell({tier:0,...options});assert.deepEqual(empty.entriesFor('view_01'),[]);empty.dispose();
  }
  for(const tier of [-1,4,1.5,NaN,'1',null])assert.throws(()=>room.buildCell({tier}),TypeError);
});

test('NQ03 disposes every retained geometry, material and texture once',()=>{
  for(const tier of [0,1,2,3]) {
    const built=room.buildCell({tier,history,plaques}),resources=new Set();
    function collect(resource) {
      if(!resource||resources.has(resource))return;resources.add(resource);
      if(resource.isMaterial){collect(resource.map);collect(resource.envMap);}
      if(resource.isCubeTexture)for(const face of resource.images??[])if(face?.isTexture)collect(face);
    }
    built.group.traverse(o=>{if(o.isMesh){collect(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])collect(m);if(o.isInstancedMesh)collect(o);}});
    const counts=new Map();for(const resource of resources){counts.set(resource,0);resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1));}
    built.dispose();built.dispose();
    assert.equal(built.group.children.length,0);
    assert.ok(resources.size>10);
    assert.deepEqual([...counts.values()],Array(resources.size).fill(1));
  }
});

test('NQ03 counts temporary and retained allocations through construction and disposal',()=>{
  const setAttribute=THREE.BufferGeometry.prototype.setAttribute,setValues=THREE.Material.prototype.setValues;
  const created=new Map();
  const watch=resource=>{
    if(!resource||created.has(resource))return;
    created.set(resource,0);resource.addEventListener('dispose',()=>created.set(resource,created.get(resource)+1));
  };
  THREE.BufferGeometry.prototype.setAttribute=function(...args){watch(this);return setAttribute.apply(this,args);};
  THREE.Material.prototype.setValues=function(...args){watch(this);return setValues.apply(this,args);};
  let built;
  try {
    built=room.buildCell({tier:3,history,plaques});
    const textures=new Set();
    built.group.traverse(o=>{if(o.material){for(const texture of [o.material.map,o.material.envMap])if(texture){textures.add(texture);if(texture.isCubeTexture)for(const face of texture.images)textures.add(face);}}});
    for(const texture of textures)watch(texture);
    assert.ok(created.size>200,'includes the temporary kit primitives and merged copies');
    built.dispose();built.dispose();
    assert.equal([...created.values()].filter(n=>n===1).length,created.size,'dispose count equals created count');
    assert.ok([...textures].filter(t=>t.isCanvasTexture).every(t=>t.image.width===0&&t.image.height===0));
  }finally{
    built?.dispose();
    THREE.BufferGeometry.prototype.setAttribute=setAttribute;
    THREE.Material.prototype.setValues=setValues;
  }
});

test('atlas paper frame keeps the aspect of each exhibit quad',()=>{
  const cell=room.buildCell({tier:1,history,plaques});
  const mesh=cell.group.getObjectByName('nq_exhibit_surfaces'),pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
  assert.equal(pos.count%6,0);
  for(let q=0;q<pos.count;q+=6){
    const xs=[],ys=[],zs=[],us=[],vs=[];
    for(let k=0;k<6;k++){xs.push(pos.getX(q+k));ys.push(pos.getY(q+k));zs.push(pos.getZ(q+k));us.push(uv.getX(q+k));vs.push(uv.getY(q+k));}
    const span=a=>Math.max(...a)-Math.min(...a),w=Math.hypot(span(xs),span(zs)),h=span(ys);
    assert.ok(Math.abs(span(us)/span(vs)-w/h)<.02,'quad '+q/6+' uv aspect '+span(us)/span(vs)+' vs '+w/h);
  }
  cell.dispose();
});
