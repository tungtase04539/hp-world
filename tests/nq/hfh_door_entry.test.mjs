await import('../net/register.mjs');
// HFH (owner 18/11/2026 "lên phòng không thấy gì"): NQ room doors must be easy to
// find and enter — 6 m prompts on the right floor, walk-in entry at the classroom
// doors, and in-world plaques/doorway hints built from existing content strings.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const THREE=await import('three');
const site=await import('../../js/nq/site.js');
const {anchorsFrom}=await import('../../js/nq/world/entrances.js');
const W=await import('../../js/nq/world/interactions.js');
const {CELL_IDS}=await import('../../js/nq/contract.js');
const {NAMED_CORRIDOR_ID}=await import('../../js/nq/rooms/registry.js');
const {measure}=await import('../../js/nq/kit.js');
const signs=await import('../../js/nq/world/door_signs.js').catch(e=>{if(e?.code==='ERR_MODULE_NOT_FOUND')return {};throw e;});

const root=new URL('../../',import.meta.url);
const strings=JSON.parse(fs.readFileSync(new URL('content/nq/world.json',root),'utf8'));
const anchors=()=>anchorsFrom(site);
const L2=()=>anchors().namesakeClassrooms, L1=()=>anchors().classroom;
const inward=a=>{const r=a.yaw*Math.PI/180;return {x:-Math.sin(r),z:-Math.cos(r)};};
// Point d metres out of the door (along the exit direction), at height y.
const out=(a,d,y=a.y)=>{const i=inward(a);return {x:a.x-i.x*d,z:a.z-i.z*d,...(Number.isFinite(y)?{y}:{})};};
const along=(a,d,y=a.y)=>{const i=inward(a);return {x:a.x-i.z*d,z:a.z+i.x*d,...(Number.isFinite(y)?{y}:{})};};
const facingIn=a=>{const i=inward(a);return Math.atan2(i.x,i.z);};
function world(extra={}) {
  const entered=[];
  const controller={enter(id){entered.push(id);return Promise.resolve(true);}};
  const w=W.createNqInteractions({enabled:true,anchors:anchors(),strings,controller,...extra});
  return {w,entered};
}
const kinds=(w,p)=>w.provider(p,{}).map(i=>i.kind);

test('HFH door prompts reach 6 m on their own floor (stage D1 keeps 4 m)',()=>{
  const {w}=world(),l2=L2(),l1=L1();
  assert.ok(kinds(w,out(l2,5.9)).includes('nq:l2'),'L2 prompt at 5.9 m on the upper deck');
  assert.ok(!kinds(w,out(l2,6.1)).includes('nq:l2'));
  assert.ok(!kinds(w,{...out(l2,1),y:site.SITE.groundY}).includes('nq:l2'),'not from the yard below');
  assert.ok(kinds(w,out(l1,5.9,2.08)).includes('nq:l1'),'L1 prompt at 5.9 m');
  assert.ok(!kinds(w,out(l1,1,6.13)).includes('nq:l1'),'no ground-floor prompt from the deck above');
  assert.ok(kinds(w,out(l1,3)).includes('nq:l1'),'positions without y keep working');
  const d1=anchors().d1;
  assert.ok(kinds(w,{x:d1.x+4,z:d1.z}).includes('nq:d1'));assert.ok(!kinds(w,{x:d1.x+4.01,z:d1.z}).includes('nq:d1'));
  const item=w.provider(out(l2,2),{}).find(i=>i.kind==='nq:l2');
  assert.match(item.label,/Phòng học danh nhân|Namesake classrooms/);w.dispose();
});

test('HFH walking into a classroom doorway enters the furnished room once per approach',()=>{
  for(const [a,cell] of [[L2(),NAMED_CORRIDOR_ID],[L1(),CELL_IDS.HANH_LANG]]) {
    const y=a.y??2.08,{w,entered}=world();
    const pState={yaw:facingIn(a)};
    // Approach from 5 m, walking in.
    for(const d of [5,4,3,2,1.5,1,.6])w.step(.1,out(a,d,y),pState);
    assert.deepEqual(entered,[cell],'one entry at the doorway');
    for(let k=0;k<20;k++)w.step(.1,out(a,.5,y),pState);
    assert.equal(entered.length,1,'standing in the doorway does not re-enter');
    for(const d of [2,4.5,3,1])w.step(.1,out(a,d,y),pState);
    assert.equal(entered.length,2,'re-armed after walking 4 m away');
    w.dispose();
  }
});

test('HFH walk-in ignores spawn/exit at a door, strolling past, the wrong floor, riding and indoor',()=>{
  const a=L2(),y=a.y;
  {const {w,entered}=world();const p={yaw:facingIn(a)};for(let k=0;k<10;k++)w.step(.1,out(a,.5,y),p);assert.equal(entered.length,0,'spawned at the door');w.dispose();}
  {const {w,entered}=world();const i=inward(a),p={yaw:Math.atan2(-i.z,i.x)};for(const d of [-6,-3,-1,0,1,3,6])w.step(.1,along(out(a,.3,y),d,y),p);assert.equal(entered.length,0,'walking along the veranda');w.dispose();}
  {const {w,entered}=world();const p={yaw:facingIn(a)};for(const d of [5,3,1,.5])w.step(.1,out(a,d,site.SITE.groundY),p);assert.equal(entered.length,0,'yard below');w.dispose();}
  {const {w,entered}=world();const p={yaw:facingIn(a),mounted:{}};for(const d of [5,3,1,.5])w.step(.1,out(a,d,y),p);assert.equal(entered.length,0,'mounted');w.dispose();}
  {let indoor=false;const {w,entered}=world({isIndoor:()=>indoor});const p={yaw:facingIn(a)};
    for(const d of [5,3,1])w.step(.1,out(a,d,y),p);assert.equal(entered.length,1);
    indoor=true;w.step(.1,out(a,1,y),p);indoor=false;
    for(let k=0;k<5;k++)w.step(.1,out(a,.8,y),p);assert.equal(entered.length,1,'back outside at the door: no loop');
    for(const d of [5,2,1])w.step(.1,out(a,d,y),p);assert.equal(entered.length,2);w.dispose();}
  {const {w,entered}=world({enabled:false});const p={yaw:facingIn(a)};for(const d of [5,3,1])w.step(.1,out(a,d,y),p);assert.equal(entered.length,0,'disabled');}
});

test('HFH door signs: one draw call of plaques, doorway leaves and floor chevrons from content strings',async()=>{
  assert.equal(typeof signs.createDoorSigns,'function','door_signs.js missing');
  const specs=signs.doorSpecs(anchors());
  assert.deepEqual(specs.map(s=>s.id),['L2','L1'],'stage D1 keeps its backdrop: no plaque');
  const l2=specs[0];assert.ok(Math.abs(l2.wall-1.1)<.01,'L2 leaf on the D8 veranda back wall (2.2 m deck, 1.1 m inset)');
  assert.ok(Math.abs(specs[1].wall)<.01,'L1 anchor is in the D7 bay opening');
  // Fake 2D canvas: records nothing, enough for CanvasTexture in Node.
  const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?s=>({width:String(s).length*10}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
  const texts=[];ctx.fillText=s=>texts.push(s);
  const made=signs.createDoorSigns({anchors:anchors(),surfaceY:()=>2.08,createCanvas:()=>({width:0,height:0,getContext:()=>ctx})});
  await made.ready;
  // NQWIN2 task C: numbered opening tiles replace 8 overlay triangles; 4 chevron + 4 x 22 wayfinding triangles remain.
  const m=measure(made.group);assert.deepEqual(m,{calls:1,triangles:92});assert.equal(made.mesh.geometry.userData.nqSignRanges.doors,12);
  assert.ok(texts.includes('Phòng học danh nhân · Tầng 2 dãy A2')&&texts.includes('Văn Cao · Nguyễn Văn Linh · Hoàng Ngọc Phách')&&texts.includes('Hành lang lớp học'));
  const pos=made.mesh.geometry.attributes.position;let maxY=-Infinity,minY=Infinity;
  for(let i=0;i<4;i++){maxY=Math.max(maxY,pos.getY(i));minY=Math.min(minY,pos.getY(i));}
  assert.ok(Math.abs(minY-l2.y-.05)<1e-5&&Math.abs(maxY-minY)<1e-5,'NQWIN2 task C: only the floor chevron remains at L2');
  // The retained chevron faces upward; no over-door picture remains.
  const v=i=>new THREE.Vector3(pos.getX(i),pos.getY(i),pos.getZ(i)),n=new THREE.Vector3().crossVectors(v(1).sub(v(0)),v(2).sub(v(0))).normalize();
  assert.ok(n.y>.99);
  made.dispose();made.dispose();assert.equal(made.group.parent,null);
  texts.length=0;const en=signs.createDoorSigns({anchors:anchors(),lang:'en',createCanvas:()=>({width:0,height:0,getContext:()=>ctx})});
  assert.deepEqual(texts.slice(0,4),['Namesake classrooms · A2 upper floor','Văn Cao · Nguyễn Văn Linh · Hoàng Ngọc Phách','Classroom corridor','CLASSROOM DEDICATED TO HOÀNG THẾ THIỆN']);en.dispose();
  const install=fs.readFileSync(new URL('js/nq/glue/install.js',root),'utf8');
  assert.match(install,/createDoorSigns\(\{anchors,.*?\}\);worldRoot\.add\(doorSigns\.group\);removers\.push\(\(\)=>doorSigns\.dispose\(\)\)/);
});

test('HFH the L2 walk-in zone lies on the emitted upper D8 deck',async()=>{
  const {buildTarget}=await import('../../tools/qa/nqcampus/probe.mjs'),built=await buildTarget(),a=L2(),i=inward(a);
  for(const d of [-1,-.5,0,.5,.9])assert.ok(Math.abs(built.decks.yAt(a.x+i.x*d,a.z+i.z*d,a.y)-a.y)<.01,'deck at '+d);
});
