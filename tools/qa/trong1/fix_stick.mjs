// Constrained endpoint-to-ray residuals. No drum placement or camera is fitted.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),path=await import('node:path');
const {NQ_PLAN}=await import('../../../js/lm/thptnq_plan.js'),{drumPose,r1Frame,r1UV}=await import('../../../js/lm/thptnq_r1_pose.js');
const E=path.resolve(process.argv[2]),fits=JSON.parse(fs.readFileSync(path.join(E,'fits.json'))),pose=drumPose(NQ_PLAN),frame=r1Frame(NQ_PLAN.elements.D8);
const norm=v=>Math.hypot(...v),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),rows=[];
for(const [photo,q]of Object.entries(fits.photos))for(const observation of q.stick){
  const P=observation.name==='knob'?pose.stick.foot:pose.stick.top,[u,n]=r1UV(frame,[P.x,P.z]),point=[u,P.y-pose.floorY,n];
  const [x,y]=observation.observed,v=[(x-q.width/2)/q.focalPx,(y-q.height/2)/q.focalPx,1],ray=q.rotation[0].map((_,i)=>q.rotation.reduce((s,r,j)=>s+r[i]*v[j],0)),length=norm(ray),direction=ray.map(v=>v/length),offset=point.map((v,i)=>v-q.cameraLocal[i]),along=dot(offset,direction),residual=norm(offset.map((v,i)=>v-along*direction[i]));
  rows.push({photo,endpoint:observation.name,pointLocal:point,pixel:observation.observed,residualMetres:residual,reprojectionPixels:observation.error,pass:residual<=.05});
}
const a=pose.stick.foot,b=pose.stick.top,A=r1UV(frame,[a.x,a.z]),B=r1UV(frame,[b.x,b.z]),angle=14*Math.PI/180,scale=37;
const predictedDx=scale*(-Math.cos(angle)*(A[0]-B[0])+Math.sin(angle)*(A[1]-B[1])),predictedDy=scale*(b.y-a.y);
const data={method:'N086 absolute endpoint-to-ray fit, constrained by .75 m length, knob centre .020 m above floor, rail contact .755 m and east rail face. N081 architecture-only camera remains frozen.',pose:pose.stick,length:norm([b.x-a.x,b.y-a.y,b.z-a.z]),rows,
  N073:{method:'Weak orthographic check of foot-minus-top vector, not an absolute camera solve. SUV/depth scale from owner survey, 37 px/m, approximate NE viewing offset 14 degrees. Tiny shaft endpoints have ±2 px uncertainty each.',topPixel:[464,625],footPixel:[460,651],observedVector:[-4,26],predictedVector:[predictedDx,predictedDy],vectorResidualPx:norm([predictedDx+4,predictedDy-26]),horizontalTolerancePx:4,metricUncertaintyMetres:4/scale,absoluteRayResidualMetres:null},
  limitation:'N081 camera fit is weak (f=3096 px versus survey 2640–2680, mostly coplanar tiles). Fixed east-rail contact gives a best possible top-ray distance about 8.84 cm; moving the accepted drum cannot be justified. N073 cannot certify a 5 cm absolute endpoint residual at its resolution.'};
fs.writeFileSync(path.join(E,'stick_fit.json'),JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify(data,null,2));
