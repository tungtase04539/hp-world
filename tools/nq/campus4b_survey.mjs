// Private-photo measurements are evidence only; this module never ships.
// Run before changing the campus. Projection and bounded fitting are CPU-only.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {NQ_PLAN} from '../../js/lm/thptnq_plan.js';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const D=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/nq/data/nq_plan_v2b.min.json')));
const E=Object.fromEntries(D.elements.map(q=>[q.id,q]));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>mul(a,1/Math.hypot(...a));
const at=(id,d,h)=>{const [a,b]=E[id].line,t=unit(sub(b,a)),p=add(a,mul(t,d));return [p[0],2+h,p[1]];};
const tie=(name,world,pixel)=>({name,world,pixel});
export function project(world,c,W=1448,H=W*.75){
  const rad=Math.PI/180,yaw=c.dir*rad,pitch=c.pitch*rad,roll=c.roll*rad;
  const front=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)],right=[Math.cos(yaw),0,Math.sin(yaw)],up=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch)];
  const d=sub(world,[c.camera[0],2+c.eyeHeight,c.camera[1]]),z=dot(d,front),x=dot(d,right),y=dot(d,up),f=W/2/Math.tan(c.hFOV*rad/2);
  return [W/2+f*(x*Math.cos(roll)+y*Math.sin(roll))/z,H/2-f*(-x*Math.sin(roll)+y*Math.cos(roll))/z];
}
export function fit(row){
  const seed=row.seed,lower=[seed[0]-4,seed[1]-4,row.dir-65,15,-30,-12,1.4],upper=[seed[0]+4,seed[1]+4,row.dir+65,145,35,12,1.8];
  const camera=p=>({camera:p.slice(0,2),dir:p[2],hFOV:p[3],pitch:p[4],roll:p[5],eyeHeight:p[6]});
  const clamp=p=>{p=p.map((v,i)=>Math.max(lower[i],Math.min(upper[i],v)));const constrainCircle=()=>{const d=sub(p.slice(0,2),seed),l=Math.hypot(...d);if(l>4){p[0]=seed[0]+d[0]*4/l;p[1]=seed[1]+d[1]*4/l;}};constrainCircle();
    if(row.cameraHalfPlane){const {point,normal,minimum}=row.cameraHalfPlane,d=dot(sub(p.slice(0,2),point),normal);if(d<minimum){
      p[0]+=normal[0]*(minimum-d);p[1]+=normal[1]*(minimum-d);
      if(Math.hypot(...sub(p.slice(0,2),seed))>4){const k=minimum-dot(sub(seed,point),normal);if(Math.abs(k)>4)throw Error('camera half-plane misses the 4 m seed circle');const t=[-normal[1],normal[0]],limit=Math.sqrt(16-k*k),s=Math.max(-limit,Math.min(limit,dot(sub(p.slice(0,2),seed),t)));p[0]=seed[0]+normal[0]*k+t[0]*s;p[1]=seed[1]+normal[1]*k+t[1]*s;}
    }}return p;};
  const loss=p=>row.ties.reduce((s,t)=>{const q=project(t.world,camera(p),row.width,row.height);return s+q.reduce((s,v,i)=>s+(v-t.pixel[i])**2,0);},0);
  let best=null;
  for(const fov of [60,85,110,135]){
    let p=clamp([...seed,row.dir,fov,3,0,1.6]),v=loss(p),steps=[1,1,3,3,2,1,.06];
    for(let iter=0;iter<1600;iter++){
      let improved=false;
      for(let i=0;i<p.length;i++)for(const sign of [-1,1]){const q=clamp(p.map((x,j)=>x+(i===j?sign*steps[i]:0))),w=loss(q);if(w<v){p=q;v=w;improved=true;}}
      if(!improved){steps=steps.map(x=>x*.65);if(Math.max(...steps)<.00005)break;}
    }
    if(!best||v<best.v)best={p,v};
  }
  const c=camera(best.p),rms=Math.sqrt(best.v/row.ties.length);
  return {...row,...c,rmsPixels:rms,rmsWidth:rms/row.width,positionDelta:Math.hypot(...sub(c.camera,seed)),targetMet:rms<=row.width*.02,ties:row.ties.map(t=>({...t,projected:project(t.world,c,row.width,row.height)}))};
}
export function annotations(){
  const W3=Math.hypot(...sub(...E.W3.line)),W2=Math.hypot(...sub(...E.W2.line));
  const fenceTies=(id,rows)=>rows.flatMap(([d,x,y0,y1])=>[tie(id+' foot '+d,at(id,d,0),[x,y0]),tie(id+' coping '+d,at(id,d,2.6),[x,y1])]);
  const g=E.G1.point,t=[Math.cos(E.G1.facing_deg*Math.PI/180),Math.sin(E.G1.facing_deg*Math.PI/180)],gate=(u,h)=>{const p=add(g,mul(t,u));return [p[0],2+h,p[1]];};
  return [
    {id:'N139',width:1448,height:1086,seed:[-225,223.5],dir:80,ties:fenceTies('W3',[[0,943,621,526],[W3*.5,693,646,520],[W3,535,688,504]])},
    {id:'N028',width:1448,height:1086,seed:[-195.5,224],dir:264,ties:fenceTies('W1',[[2.52,1150,974,470],[5.04,755,911,479],[7.56,445,866,494],[10.08,218,835,507]])},
    {id:'N027',width:1448,height:1086,seed:[-193,211],dir:245,ties:fenceTies('W3',[[0,281,941,487],[2.6,625,915,533],[5.2,824,892,564],[7.8,1017,860,605]])},
    {id:'N141',width:1448,height:1086,seed:[-235,216.5],dir:120,ties:[tie('G2 west foot',[-225.067,2,221.887],[765,688]),tie('G2 east foot',[-230.553,2,223.013],[1080,738]),tie('G2 west arch spring',[-225.067,4.9,221.887],[765,452]),tie('G2 east arch spring',[-230.553,4.9,223.013],[1080,470])]},
    {id:'N187',width:1600,height:1200,seed:[-188.4,288.6],dir:264,ties:fenceTies('W2',[[W2/15,1464,923,433],[W2*2/15,960,908,441],[W2*3/15,535,888,455],[W2*4/15,168,870,478]])},
    {id:'N031',width:1448,height:1086,seed:[-190.5,274.4],dir:264,ties:[tie('south inner foot',gate(2.1,0),[451,752]),tie('north inner foot',gate(-2.1,0),[1038,791]),tie('south inner spring',gate(2.1,2.8),[451,334]),tie('north inner spring',gate(-2.1,2.8),[1038,343]),tie('crown',gate(0,3.5),[747,240])]},
  ];
}
export function detailAnnotations(){
  const E=NQ_PLAN.elements,c=E.C1.point,n=unit(sub(E.G1.point,c)),t=[n[1],-n[0]],wall=add(c,mul(n,E.D6.projection-E.C1.frontOffset));
  const clock=(u,h,v=E.C2.vergeForward)=>{const p=add(wall,add(mul(t,u),mul(n,v)));return [p[0],2+h,p[1]];};
  const a=E.D8.yard_face[0],d=sub(E.D8.yard_face[1],a),wing=(bay,h)=>{const p=add(a,mul(d,bay/13));return [p[0],2+h,p[1]];};
  return [
    {id:'N073',width:1448,height:1086,seed:[-219,260],dir:170,ties:[tie('D8 east pier foot',wing(13,0),[363,663]),tie('east pier upper floor',wing(13,4.05),[363,450]),tie('next pier foot',wing(12,0),[575,666]),tie('next pier upper floor',wing(12,4.05),[575,450]),tie('third pier upper floor',wing(11,4.05),[783,458])]},
    {id:'PEDIMENT_N041',photo:'N041',width:1600,height:1200,seed:[-247,294],dir:293,ties:[tie('outer verge apex',clock(0,E.C2.top),[617,81]),tie('left verge toe',clock(-E.C2.span/2,E.C2.base),[374,143]),tie('right verge toe',clock(E.C2.span/2,E.C2.base),[823,272]),tie('dial centre',[c[0],2+E.C1.centre,c[1]],[590,234]),tie('flag base',[E.F1.point[0],2+E.F1.base,E.F1.point[1]],[420,818])]},
  ];
}
export function northStripAnnotation(){
  const row=annotations()[0],[a,b]=E.W3.line,L=Math.hypot(...sub(b,a)),pixels=[[598,667,519],[655,653,532],[702,642,542],[741,631,551]],d2=NQ_PLAN.elements.D2,p=d2.poly[0],q=d2.poly[1],t=unit(sub(q,p));
  // The near visible post is not the gate junction: that junction is hidden
  // behind the open gate leaf. Keep the original weak solve as survey evidence.
  row.ties=pixels.flatMap(([x,y0,y1],i)=>[0,1].map(h=>tie('visible W3 post '+i+(h?' coping':' foot'),[a[0]+(b[0]-a[0])*(10.4-i*2.6)/L,2+h*2.6,a[1]+(b[1]-a[1])*(10.4-i*2.6)/L],[x,h?y1:y0])));
  row.ties.push(tie('D2 east end foot',[p[0],2,p[1]],[1040,627]));
  row.cameraHalfPlane={point:p,normal:[-t[1],t[0]],minimum:.5};
  row.note='Re-identified visible fence posts after inspection; constrain camera to the north side of the closed D2 wall. Setback decision and original uncertain survey are unchanged.';
  return row;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
  const details=process.argv.includes('--details'),rows=(details?detailAnnotations():annotations()).map(fit);
  fs.writeFileSync(path.join(out,details?'camera-detail-solves.json':'camera-fence-solves.json'),JSON.stringify({method:'Manually annotated ties; bounded least-squares pinhole fit, no rendering. Fence scale used only at fence depth. Position within 4 m of photo_links; 1.4–1.8 m eye height.',rows},null,2)+'\n');
  console.log(rows.map(r=>({id:r.id,camera:r.camera,hFOV:r.hFOV,pitch:r.pitch,roll:r.roll,dir:r.dir,rms:r.rmsPixels,delta:r.positionDelta})));
}
