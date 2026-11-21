await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const classroom=await import('../../js/nq/rooms/lop_hoc.js');
const corridor=await import('../../js/nq/rooms/hanh_lang.js');
const {createBlackboard}=await import('../../js/nq/tex/blackboard.js');
const {userText}=await import('../../js/shared/ui_text.js');
const {checkBoardText}=await import('../../js/nq/board/rules.js');
const {validateCell}=await import('../../js/nq/contract.js');
const {createWalkGrid,entryPoint,validateLinks}=await import('../../js/nq/interior/layout.js');
const {cellData:heritage}=await import('../../js/nq/rooms/truyen_thong.js');
const {cellData:assembly}=await import('../../js/nq/rooms/hoi_truong.js');
const {host}=await import('./fixtures/nq01/rooms.test.mjs');

async function canvases(run){
 const create=document.createElement,fonts=document.fonts,all=[];
 document.fonts={load:async()=>[],ready:Promise.resolve()};
 document.createElement=tag=>{
  if(tag!=='canvas')return create(tag);
  const ops=[],drawn=[];
  const ctx=new Proxy({font:'400 16px sans-serif',fillStyle:'#000000',
   measureText(s){return {width:[...s].length*Number(/([\d.]+)px/.exec(this.font)[1])*.58};},
   fillText(s,x,y,maxWidth){drawn.push({s,x,y,maxWidth,font:this.font,colour:this.fillStyle});},
  },{get(t,k){if(k in t)return t[k];if(k==='createLinearGradient')return ()=>({addColorStop(){}});return (...args)=>ops.push({kind:k,args,colour:t.fillStyle});},set(t,k,v){t[k]=v;return true;}});
  const canvas={width:0,height:0,getContext:()=>ctx,ops,drawn};all.push(canvas);return canvas;
 };
 try{await run(all);}finally{document.createElement=create;if(fonts===undefined)delete document.fonts;else document.fonts=fonts;}
}
const luminance=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const colourDistance=(a,b)=>Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b);

test('NQCLASS1F ceiling has neutral diffuse colour at T1/T3 without changing the lit walls or floor',async()=>{
 for(const tier of [1,3]){
  const b=classroom.buildCell({tier});await b.ready;
  try{
   const ceiling=b.group.children.find(o=>o.userData.nqCeiling);assert.ok(ceiling);
   ceiling.traverse(o=>{if(o.isMesh){assert.ok(o.material.isMeshBasicMaterial,'downward normals must not receive teal hemisphere tint');assert.equal(o.material.toneMapped,false);assert.equal(o.material.reflectivity,0,'the kit cube must not multiply the ceiling colour');}});
   const expected=new THREE.Color('#e6e5e2'),colour=ceiling.children[0].geometry.attributes.color;
   assert.ok(colourDistance(new THREE.Color().fromBufferAttribute(colour,0),expected)<1e-6);
   const floors=[];b.group.traverse(o=>{if(o.material?.userData.nqMaterialClass==='floor')floors.push(o.material);});
   assert.ok(floors.length);assert.ok(floors.every(m=>tier<2?m.isMeshLambertMaterial:m.isMeshStandardMaterial));
   assert.equal(b.cell.palette.wall,'#d3b070');assert.equal(b.cell.palette.floor,'#d6d2ca');
  }finally{b.dispose();}
 }
});

test('NQCLASS1F corridor dedication is a cutout navy/gold book, red bilingual copy and a top-right centenary ring',async()=>{
 for(const lang of ['vi','en'])await canvases(async all=>{
  const b=corridor.buildCell({tier:3,lang});await b.ready;
  try{
   const mesh=b.group.children.find(o=>o.userData.nqRoom11Marker);assert.ok(mesh);assert.equal(mesh.material.alphaTest,.5);
   const canvas=mesh.material.map.image;assert.deepEqual([canvas.width,canvas.height],[1024,512]);
   assert.ok(canvas.ops.filter(o=>o.kind==='quadraticCurveTo').length>=8,'curled book/banner contour');
   assert.equal(canvas.ops.some(o=>o.kind==='fillRect'&&o.args[0]<512),false,'no rectangular plaque backing');
   assert.ok(canvas.ops.some(o=>o.kind==='fill'&&o.colour==='#18245b'));assert.ok(canvas.ops.some(o=>o.kind==='fill'&&o.colour==='#e4bb61'));
   for(const key of ['line1','line2','line3']){
    const lines=canvas.drawn.filter(d=>d.s===b.cell.strings.room11[key][lang]);assert.ok(lines.length);
    for(const line of lines){assert.equal(line.colour,'#861820');assert.ok(contrast(line.colour,'#e4bb61')>=4.5);}
   }
   const ring=canvas.ops.find(o=>o.kind==='arc'&&o.args[2]===57);assert.ok(ring.args[0]>256&&ring.args[1]<256);
   const hundred=canvas.drawn.find(d=>d.s===b.cell.strings.room11.centenary[lang]);assert.ok(hundred.x>256&&hundred.y<256);assert.ok(contrast(hundred.colour,'#18245b')>=4.5);
   assert.ok(mesh.geometry.boundingBox.max.y>=2.89,'mounted high beside the door');
  }finally{b.dispose();}
 });
});

test('NQCLASS1F corridor uses plain 0.6m cream tiles and two tall green glazed arches by room 11',async()=>{
 await canvases(async()=>{
  const b=corridor.buildCell({tier:1});await b.ready;
  try{
   let floor;b.group.traverse(o=>{if(o.material?.userData.nqMaterialClass==='floor')floor=o;});assert.ok(floor);
   assert.deepEqual(floor.material.map.repeat.toArray(),[b.cell.W/.6,b.cell.D/.6]);
   assert.equal(b.cell.palette.floor,'#eee7d5');
   const rects=floor.material.map.image.ops.filter(o=>o.kind==='fillRect');assert.equal(rects.length,3);assert.deepEqual(rects[0].args,[0,0,128,128]);
   assert.ok(rects.slice(1).every(o=>o.args[2]<=1.5||o.args[3]<=1.5),'only grout along the tile edges');
   const doors=b.cell.rects.filter(r=>r.prop==='room11_door');assert.equal(doors.length,2);
   const parts=b.cell.parts.room11_door;assert.ok(parts.some(p=>p.m==='glass'));assert.ok(parts.some(p=>p.c==='#37989c'));
   assert.ok(parts.some(p=>p.rz&&p.p[1]>2.6));assert.ok(Math.max(...parts.map(p=>p.p[1]))>3);
   const ray=new THREE.Raycaster(new THREE.Vector3(2.2,2.85,1),new THREE.Vector3(0,0,-1));
   const hit=ray.intersectObject(b.group,true)[0];assert.ok(hit,'arched transom has actual kit geometry');
   const colours=hit.object.geometry.attributes.color,colour=new THREE.Color().fromBufferAttribute(colours,hit.face.a);
   assert.ok(colourDistance(colour,new THREE.Color(b.cell.palette.wall))>.1,'the door is no longer a plain cream opening');
  }finally{b.dispose();}
 });
});

test('NQCLASS1F water appliance is opaque white/black with red and blue taps and no bottle or labels',async()=>{
 for(const tier of [1,3]){
  const h=host(),b=classroom.buildCell({tier,doc:h.doc,win:h.win});await b.ready;
  try{
   const appliance=b.group.children.find(g=>g.userData.nqPart==='dispenser');assert.ok(appliance);
   appliance.traverse(o=>{if(o.isMesh){assert.ok(o.material.isMeshBasicMaterial);assert.equal(o.material.reflectivity,0);assert.equal(o.material.transparent,false);assert.equal(o.material.opacity,1);assert.equal(o.material.map,null);}});
   const parts=b.cell.parts.dispenser;assert.ok(parts.some(p=>p.c==='#f3f3ee'&&p.s[1]>=1));assert.ok(parts.some(p=>p.c==='#171b1c'&&p.p[1]>1));
   for(const c of ['#b51f29','#1667b5'])assert.ok(parts.some(p=>p.c===c));assert.ok(parts.every(p=>p.m!=='glass'));
   const before=appliance.children[0].material.color.getHex();b.handleAction(b.cell.pointsOut.find(p=>p.id==='lights'));b.tick(0,[]);assert.equal(appliance.children[0].material.color.getHex(),before,'light switch only changes battens');
  }finally{b.dispose();}
 }
});

test('NQCLASS1F high-tier board keeps only eight newest cards and an empty lower third with unchanged 48px body',async()=>{
 await canvases(async()=>{
  const b=createBlackboard({tier:3});await b.ready;
  try{
   const mint=s=>userText(checkBoardText(s,{freeSay:true}));
   const messages=Array.from({length:14},(_,i)=>({text:mint('Cảm ơn thầy cô '+i+'.'),sig:mint('Học sinh '+i)}));
   b.canvas.drawn.length=0;b.update(messages);
   const lines=b.canvas.drawn.filter(d=>d.s.startsWith('Học sinh '));assert.equal(lines.length,8);
   assert.deepEqual(lines.map(d=>d.s),messages.slice(-8).map((_,i)=>'Học sinh '+(i+6)));
   const bodies=b.canvas.drawn.filter(d=>d.s.startsWith('Cảm ơn'));assert.equal(bodies.length,8);assert.ok(bodies.every(d=>Number(/([\d.]+)px/.exec(d.font)[1])>=48));
   assert.ok(Math.max(...b.canvas.drawn.map(d=>d.y+Number(/([\d.]+)px/.exec(d.font)[1])*1.3))<b.canvas.height*.70,'green board stays visible below the cards');
  }finally{b.dispose();}
 });
});

test('NQDESK1 every pair has a clear worktop and every seat meets its floor-standing bench',async()=>{
 const {loadCampusRoom}=await import('../../js/nq/rooms/campus.js');
 const {CAMPUS_ENTRIES}=await import('../../js/nq/world/interactions.js');
 const p13=CAMPUS_ENTRIES.find(e=>e.id==='P13');
 for(const tier of [0,1,2,3])for(const entry of [null,p13]){
  const room=entry ? await loadCampusRoom(entry,{tier,rooms:{live:new Map()}}) : classroom;
  const b=await room.buildCell({tier});await b.ready;
  try{
   const furniture=key=>b.group.children.find(g=>g.userData.nqPart===key).children;
   const desks=furniture('desk'),benches=furniture('bench');
   for(const [batch,count] of [[desks,entry ? 12 : 24],[benches,12]]){
    assert.equal(batch.length,1);assert.ok(batch[0].isInstancedMesh);assert.equal(batch[0].count,count);
    assert.ok(Math.abs(batch[0].boundingBox.min.y)<1e-6,'feet meet the floor');
   }
   assert.ok(desks[0].boundingBox.max.y<=.88,'nothing rises more than 8 cm above the 0.80 m top');
   const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
   function surface(batch,x,z){
    ray.ray.origin.set(x,1.5,z);
    return ray.intersectObject(batch[0])[0]?.point.y;
   }
   for(const r of b.cell.rects.filter(r=>r.prop==='desk')){
    const z=r.z+r.d/2;
    for(const fraction of [.25,.75])assert.ok(Math.abs(surface(desks,r.x+fraction*r.w,z)-.80)<1e-6,r.id);
    const centre=surface(desks,r.x+r.w/2,z);
    if(entry)assert.ok(Math.abs(centre-.80)<1e-6,r.id+' has one two-seat top');
    else assert.equal(centre,undefined,r.id+' has two separate tops');
   }
   for(const seat of b.cell.seats)assert.ok(Math.abs(surface(benches,seat.x,seat.z)-seat.y)<1e-6,seat.id);
  }finally{b.dispose();}
 }
});

test('NQCLASS1F keeps cell validation, reciprocal classroom link and every corridor walk route',async()=>{
 const c=classroom.cellData(),h=corridor.cellData();for(const cell of [c,h])assert.deepEqual(validateCell(cell),{ok:true,errors:[]});
 const grid=createWalkGrid(h),entry=entryPoint(h);for(const p of h.pointsOut)assert.ok(grid.reachable(entry,p),p.id);
 assert.deepEqual(h.pointsOut.find(p=>p.id==='to_lop_hoc'),{id:'to_lop_hoc',act:'cell_link',x:2.2,z:.625,yaw:180,o:{label:{vi:'Vào lớp học',en:'Enter the classroom'},to:'nq_lop_hoc'}});
 const {ROOM_LOADERS}=await import('../../js/nq/rooms/registry.js');const extra=await Promise.all(['nq_hanh_lang_a2','nq_lop_van_cao','nq_lop_nguyen_van_linh','nq_lop_hoang_ngoc_phach'].map(async id=>(await ROOM_LOADERS[id]()).cellData()));
 const errors=validateLinks([c,h,heritage(),assembly(),...extra]);assert.ok(errors.every(e=>e==='nq_hoi_truong:mc_spot: unreachable point'),JSON.stringify(errors));
});
