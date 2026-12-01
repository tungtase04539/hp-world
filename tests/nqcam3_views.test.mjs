await import('./net/register.mjs');
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict'),path=await import('node:path'),{pathToFileURL}=await import('node:url');
const A=await import('../tools/qa/nqcampus/cam_audit.mjs'),ctx=await A.setup(),url=p=>pathToFileURL(path.join(ctx.root,p)).href;
const {host,fixtureRooms}=await import('./nq/fixtures/nq01/rooms.test.mjs'),{createNqInterior}=await import(url('js/nq/interior/controller.js'));
const {createNqDrum,drumViewPose}=await import(url('js/nq/world/drum.js')),{drumPose}=await import(url('js/lm/thptnq_r1_pose.js')),{NQ_PLAN}=await import(url('js/lm/thptnq_plan.js'));
const strings=(await import('../content/nq/interior.json',{with:{type:'json'}})).default;

test('NQCAM3 seated eye clears the avatar head, keeps heading and returns to standing in both phone orientations',async()=>{
 for(const [w,h]of [[932,430],[430,932]]){
  const f=host(),c=createNqInterior(f.game,{...f.options,rooms:fixtureRooms().rooms,strings});f.renderer.getSize=v=>v.set(w,h);
  assert.equal(await c.enter('nq_lop_hoc'),true);c.setPosition({x:6,z:5});assert.equal(await c.act('sit:seat_a'),true);f.render();
  const camera=f.renders.at(-1).camera,p=c.snapshot.player,head=new ctx.THREE.Vector3(p.x,p.y+1.15,p.z),forward=new ctx.THREE.Vector3();camera.getWorldDirection(forward);
  assert.ok(camera.position.distanceTo(head)>.5,'camera must clear the head, not start inside it');
  assert.ok(camera.position.y>=head.y+.3);assert.ok(forward.z>.99&&Math.abs(forward.x)<1e-9,'seat direction preserved');
  assert.equal(camera.aspect,w/h);assert.equal(camera.fov,55);assert.equal(f.actors[0].group.visible,true,'no persistent actor hiding');
  await c.act('stand');f.render();assert.equal(camera.fov,43);assert.equal(f.actors[0].group.visible,true);await c.dispose();
 }
});

test('NQCAM3 L2 exit resolves the restored upper-floor camera synchronously before the world is shown',async()=>{
 const f=host(),H=A.cameraHost(ctx),L2=ctx.SITE.doors.L2;
 Object.assign(f.game,{pState:H.pState,cam:H.cam,camera:H.camera,surfaceY:ctx.surfaceY});
 H.pState.pos.set(L2.x,L2.y,L2.z);Object.assign(H.cam,{yaw:0,dist:13,snap:true});H.update(1/60);
 const from={x:L2.x,z:L2.z,y:L2.y,yaw:L2.yaw};
 f.game.place=(x,z,yaw)=>{H.pState.pos.set(x,2,z);H.cam.yaw=yaw+Math.PI;H.cam.snap=true;};
 const c=createNqInterior(f.game,{...f.options,rooms:fixtureRooms().rooms,strings});await c.enter('nq_hanh_lang',{exit:from});
 // A pending outdoor orbit/zoom input must not appear for a frame with the old boom when the room closes.
 H.cam.dist=40;H.camera.position.set(L2.x,L2.y+2,L2.z+6);
 await c.leave();const eye=H.camera.position;
 assert.ok(!ctx.solids.some(s=>!s.thin&&eye.y<s.top-.02&&A.pointIn(s.ring,eye.x,eye.z)),'exit frame is inside the classroom wall');
 const expected=A.cameraHost(ctx);expected.pState.pos.copy(H.pState.pos);Object.assign(expected.cam,{yaw:0,dist:40,snap:true});expected.update(0);
 assert.deepEqual(eye.toArray(),expected.camera.position.toArray(),'the first visible pose already satisfies the live camera solver');
 assert.equal(H.pState.pos.y,L2.y);await c.dispose();
});

test('NQCAM3 opening the drum selects a visible view immediately and closing restores orbit preferences',()=>{
 const H=A.cameraHost(ctx),pose=drumPose(NQ_PLAN),p={x:pose.standPoint.x-1,z:pose.standPoint.z+.4,y:2+pose.floorY};H.pState.pos.set(p.x,p.y,p.z);H.pState.yaw=Math.atan2(pose.centre.x-p.x,pose.centre.z-p.z);
 assert.equal(ctx.block(p.x,p.z,.42),false,'a reachable approach inside the 1.2 m drum prompt');
 Object.assign(H.cam,{yaw:H.pState.yaw+Math.PI,pitch:.34,dist:13});H.update(1/60);
 const saved={yaw:H.cam.yaw,pitch:H.cam.pitch,dist:H.cam.dist};
 const game={...H,world:ctx.world,tier:1,interior:{active:false},hooks:{on:()=>()=>{}},input:{claimContextActions:()=>()=>{}},player:{},camera:H.camera};
 game.place=(x,z,yaw)=>{H.pState.pos.set(x,ctx.surfaceY(x,z,2),z);H.pState.yaw=yaw;H.cam.yaw=yaw+Math.PI;H.cam.snap=true;}; // real placePlayer orbit rule
 const uiFactory=()=>({menu(){},close(){},toast(){},dispose(){},session(){},update(){}});
 const d=createNqDrum({game,doc:{hidden:false,addEventListener(){},removeEventListener(){}},win:{addEventListener(){},removeEventListener(){}},uiFactory,plan:NQ_PLAN});
 assert.equal(d.open(),true);const eye=H.camera.position;
 assert.equal(ctx.tri.seg(eye.x,eye.y,eye.z,pose.frontHead.x,p.y+1.45,pose.frontHead.z,.3,.2),-1,'no column between the eye and the drum head');
 assert.ok(eye.distanceTo(H.pState.pos)<5,'play view must use a short clear shoulder');
 assert.ok(H.cam.cur>=2,'view does not collapse onto the avatar');d.stop(null);
 assert.deepEqual({yaw:H.cam.yaw,pitch:H.cam.pitch,dist:H.cam.dist},saved);d.dispose();
 let approaches=0;for(let dx=-1.1;dx<=1.11;dx+=.1)for(let dz=-1.1;dz<=1.11;dz+=.1){
  const p={x:pose.standPoint.x+dx,y:2+pose.floorY,z:pose.standPoint.z+dz};if(Math.hypot(dx,dz)>1.19||ctx.block(p.x,p.z,.42))continue;
  const G=A.cameraHost(ctx);G.pState.pos.set(p.x,p.y,p.z);Object.assign(G.cam,drumViewPose(pose,p,ctx.fp));G.update(0);const e=G.camera.position;
  assert.equal(ctx.tri.seg(e.x,e.y,e.z,pose.frontHead.x,p.y+1.45,pose.frontHead.z,.3,.2),-1,'clear drum face from reachable approach '+dx+','+dz);approaches++;
 }assert.ok(approaches>=200);console.log('NQCAM3_DRUM_APPROACHES '+approaches);

});
