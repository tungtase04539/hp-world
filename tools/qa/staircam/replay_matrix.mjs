// STAIRCAM1: fixed-yaw/pitch replay of real input positions, including stateful turns.
import fs from 'node:fs';
import {setup,cameraHost,geometryIssues} from './audit.mjs';
export function replayMatrix(ctx,{quick=false,distance=13}={}){
  const recorded=JSON.parse(fs.readFileSync(new URL('./walks-base.json',import.meta.url))),rows=[];
  for(const route of recorded.routes)for(const pitch of quick?[.34]:[-.15,.34,.8,1.25])for(let yaw=0;yaw<8;yaw++){
    const H=cameraHost(ctx);H.camera.aspect=ctx.b.k.tier===1?932/430:16/9;H.camera.updateProjectionMatrix();Object.assign(H.cam,{pitch,yaw:yaw*Math.PI/4,dist:distance,cur:distance,snap:true});
    const row={id:route.id,pitch,yaw,frames:0,hidden:0,blocked:0,clip:0,short:0,outside:0,maxStep:0};let prev=null;
    for(const f of route.frames){H.pState.pos.fromArray(f.p);H.update(1/60);const issue=geometryIssues(ctx,H,route.id.split('_')[0]);row.frames++;row.hidden+=!!H.cam.hid;row.blocked+=issue.blocked;row.clip+=issue.clip;row.outside+=issue.outside;row.short+=H.camera.position.distanceTo(H.tgt)<1.1-1e-8;if(prev)row.maxStep=Math.max(row.maxStep,H.camera.position.distanceTo(prev));prev=H.camera.position.clone();}
    rows.push(row);
  }
  return {tier:ctx.b.k.tier,distance,frames:rows.reduce((s,r)=>s+r.frames,0),failures:rows.filter(r=>r.hidden||r.blocked||r.clip||r.short||r.outside),maxStep:Math.max(...rows.map(r=>r.maxStep)),rows};
}
if(process.argv[1]&&import.meta.url.endsWith('/'+process.argv[1].split('/').slice(-1)[0])){
 const r=replayMatrix(await setup());const out=process.argv[2];if(out)fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({...r,rows:undefined}));
}
