import assert from 'node:assert/strict';
// The original checker remains authoritative for every outside view (0.5 px).
export const inside=(a,b)=>a.left>=b.left-.5&&a.top>=b.top-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
export const overlap=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
export function assertContainerClear(l,name){
  for(const r of [...l.brackets,l.offset,l.predictor].filter(r=>r.visible))assert.ok(!overlap(r,l.box),name+' label covers container: '+r.text);
}
export function assertTransientClear(l,name){
  if(l.feedback.visible)for(const r of [...l.brackets,l.offset,l.predictor].filter(r=>r.visible))assert.ok(!overlap(r,l.feedback),name+' feedback covers label: '+r.text);
}
export async function sample(page){
  return page.evaluate(async()=>{
    const THREE=await import('/lib/three.module.js');
    const {PORT_DESIGN:design}=await import('/js/shared/v2/jobs/port/design.js');
    const snapshot=g3cQA.snapshot(),layout=g3cQA.layoutSnapshot(),task=g3cQA.task(),s=snapshot.state,o=task.orders[Math.min(s.orderIndex,task.orders.length-1)];
    const raw=el=>{if(!el)return null;const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {rect:r.toJSON(),client:{width:el.clientWidth,height:el.clientHeight,left:el.clientLeft,top:el.clientTop},offset:{width:el.offsetWidth,height:el.offsetHeight,left:el.offsetLeft,top:el.offsetTop},scroll:{left:el.scrollLeft,top:el.scrollTop,width:el.scrollWidth,height:el.scrollHeight},style:{position:c.position,display:c.display,visibility:c.visibility,transform:c.transform,transformOrigin:c.transformOrigin,boxSizing:c.boxSizing,left:c.left,top:c.top,width:c.width,height:c.height,padding:c.padding,border:c.border,zoom:c.zoom},hidden:el.hidden,blocked:el.dataset.layoutBlocked,text:el.textContent,aria:el.getAttribute('aria-label')};};
    const stage=document.querySelector('[data-port-slot="stage"]'),canvas=stage.querySelector('canvas');
    const pose=snapshot.camera==='outside'?design.frame.cameras['cam.crane_ext']:design.frame.cameras['cam.crane_cab'];
    const camera=new THREE.PerspectiveCamera(pose.fovV,canvas.width/canvas.height,.1,300);
    if(snapshot.camera==='outside'){camera.position.set(s.x+pose.distM*.6,s.y+pose.heightM,s.z+pose.distM*.8);camera.lookAt(s.x,s.y,s.z);}
    else{const h=task.crane.kind==='rtg_trainer'?2:design.props.props.sts_crane.dims.cab[1];camera.position.set(s.trolleyX+pose.eye[0],task.crane.pivotY-h/2+pose.eye[1],s.gantryZ+pose.eye[2]);camera.rotation.set(pose.pitchDeg*Math.PI/180,(pose.yawDeg??0)*Math.PI/180,0,'YXZ');}
    camera.updateMatrixWorld();camera.updateProjectionMatrix();
    const placed=s.locked||['clear','complete'].includes(s.phase),floor=placed?o.to:o.from,yaw=placed?o.targetYaw:o.yaw,d=task.rules.iso[o.size],p=[];
    const [length,width]=d.castings;
    for(const z of [-length/2,length/2])for(const x of [-width/2,width/2]){
      const world=[floor[0]+x*Math.cos(yaw)+z*Math.sin(yaw),floor[1]+(placed?0:d.H),floor[2]-x*Math.sin(yaw)+z*Math.cos(yaw)],v=new THREE.Vector3(...world).project(camera);
      p.push({world,ndc:v.toArray(),normalized:{x:(v.x+1)/2,y:(1-v.y)/2},visible:v.z>=-1&&v.z<=1});
    }
    return {snapshot,layout,raw:{viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,scrollX,scrollY},stage:raw(stage),overlay:raw(stage.querySelector('[data-crane="overlay"]')),brackets:raw(stage.querySelector('[data-crane="brackets"]')),labels:[...stage.querySelectorAll('[data-crane="corner"],[data-crane="offset"],[data-crane="predictor"]')].map(raw),blockers:[...document.querySelectorAll('[data-port-slot="gauges"],[data-port-slot="controls"],[data-port-slot="hint"],[data-port-slot="feedback"],[data-crane="signal"],[data-crane="status"]')].map(raw),canvas:{...raw(canvas),buffer:{width:canvas.width,height:canvas.height}},box:layout.box,projection:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),aspect:camera.aspect,fov:camera.fov,points:p}}};
  });
}
export async function switchCamera(page,expected){
  await page.evaluate(()=>{const atMs=g3cQA.snapshot().state.atMs+1;g3cQA.control({atMs,kind:'tap',payload:{c:'camera',id:'toggle'}});g3cQA.pump(atMs+10);});
  assert.equal(await page.evaluate(()=>g3cQA.snapshot().camera),expected,'real camera toggle to '+expected);
  return sample(page);
}
export function assertCab(result,name){
  const {layout:l,raw,snapshot}=result;assert.equal(snapshot.camera,'cab');
  // Cab may legitimately look past/off the target. Match actual clip-depth
  // visibility, then apply the original stage/obstacle bounds to visible labels.
  l.brackets.forEach((r,i)=>{
    const p=raw.projection.points[i],onScreen=p.visible&&Math.abs(p.ndc[0])<=1&&Math.abs(p.ndc[1])<=1;
    if(!p.visible||onScreen)assert.equal(r.visible,onScreen,name+' corner-'+(i+1)+' actual projection visibility');
    // Existing edge guides may clamp a target outside XY. Cab checks never
    // demand that all four off-camera targets be brought into the camera view.
  });
  const labels=[...l.brackets,l.offset,l.predictor].filter(r=>r.visible);
  for(const r of labels){assert.equal(r.blocked,false,name+' free placement');assert.ok(inside(r,l.stage),name+' visible label clipped outside stage');}
  const rects=[l.gauges,l.controls,...labels];
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)assert.ok(!overlap(rects[i],rects[j]),name+' HUD overlap '+i+'/'+j);
  if(l.predictor.visible)assert.ok(!overlap(l.predictor,l.box),name+' predictor covers container');
  if(l.hint.visible){assert.ok(inside(l.hint,l.controls),name+' hint row');assert.ok(!overlap(l.hint,l.finish),name+' hint covers finish');}
}
