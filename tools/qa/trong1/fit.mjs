// Architecture-only calibration. Drum/stand/stick observations never enter the solve.
import fs from 'node:fs';
import path from 'node:path';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
import {drumPose,r1Frame,r1At,r1UV,s9Layout,R1_SURVEY} from '../../../js/lm/thptnq_r1_pose.js';
const E=path.resolve(process.argv[2]),F=r1Frame(NQ_PLAN.elements.D8),pose=drumPose(NQ_PLAN),S=s9Layout(NQ_PLAN.elements.D8,NQ_PLAN.elements.S9);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>Math.hypot(...a),unit=a=>a.map(v=>v/norm(a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],trans=A=>A[0].map((_,i)=>A.map(r=>r[i])),mv=(A,v)=>A.map(r=>dot(r,v));
function solve(A,b){A=A.map((r,i)=>[...r,b[i]]);const n=b.length;for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;[A[i],A[k]]=[A[k],A[i]];if(Math.abs(A[i][i])<1e-14)throw Error('singular solve');const a=A[i][i];for(let j=i;j<=n;j++)A[i][j]/=a;for(let j=0;j<n;j++)if(j!==i){const d=A[j][i];for(let k=i;k<=n;k++)A[j][k]-=d*A[i][k];}}return A.map(r=>r[n]);}
function least(A,b){const At=trans(A);return solve(At.map(r=>At.map(c=>dot(r,c))),At.map(r=>dot(r,b)));}
function rodrigues(a,v){const angle=norm(a);if(angle<1e-14)return v;const u=a.map(v=>v/angle),c=Math.cos(angle),s=Math.sin(angle),q=cross(u,v),d=dot(u,v)*(1-c);return v.map((v,i)=>v*c+q[i]*s+u[i]*d);}
function lm(initial,residual,{iterations=150,bounds={}}={}){
  let p=[...initial],r=residual(p),cost=dot(r,r),lambda=.001;
  for(let iter=0;iter<iterations;iter++){
    const J=p.map((v,i)=>{const q=[...p],eps=Math.max(1e-6,Math.abs(v)*1e-6);q[i]+=eps;const s=residual(q);return s.map((v,j)=>(v-r[j])/eps);});
    const A=J.map(a=>J.map(b=>dot(a,b))),b=J.map(a=>-dot(a,r));for(let i=0;i<A.length;i++)A[i][i]+=lambda*Math.max(1e-6,A[i][i]);
    let dp;try{dp=solve(A,b);}catch{lambda*=10;continue;}
    const q=p.map((v,i)=>Math.max(bounds[i]?.[0]??-Infinity,Math.min(bounds[i]?.[1]??Infinity,v+dp[i]))),s=residual(q),next=dot(s,s);
    if(next<cost){p=q;r=s;if(Math.abs(cost-next)<1e-10)break;cost=next;lambda=Math.max(1e-10,lambda*.3);}else lambda=Math.min(1e12,lambda*5);
  }return {p,r,cost};
}
const calibration={
  N081:{width:1086,height:1448,f:2660,rows:[[-.146,1577],[-.124,1467],[-.098,1372]],cols:[[.318,1019],[.380,1066],[.456,1148],[.570,1274]],anchor:{name:'S9 newel base on tread 1',pixel:[431,1151],height:.30,u:S.westFlight+.05,n:S.firstRiser+.08},limit:6},
  N086:{width:1448,height:1086,f:720,rows:[[.536,618],[.408,592],[.338,572],[.280,568]],cols:[[-1.042,1677],[-.692,1301],[-.508,1107]],anchor:{name:'same S9 newel base on tread 1',pixel:[416,828],height:.30,u:S.westFlight+.05,n:S.firstRiser+.08},limit:10},
};
const fits={method:'Pinhole least squares from 0.60 m architectural tile-joint crossings only. The newel anchors translation. No drum, stand or stick pixels are solve inputs.',photos:{}};
for(const [id,q]of Object.entries(calibration)){
  const landmarks=[];
  q.rows.forEach(([a,b],row)=>q.cols.forEach(([c,d],col)=>{const x=(d-b)/(a-c),y=a*x+b;if(x>55&&x<q.width-8&&y>0&&y<q.height-3)landmarks.push({name:'tile_'+row+'_'+col,grid:id==='N086'?[-row*.60,0,col*.60]:[col*.60,0,row*.60],pixel:[x,y]});}));
  const A=[],v=[];for(const {grid:[u,,n],pixel:[x,y]}of landmarks){A.push([u,n,1,0,0,0,-x*u,-x*n]);v.push(x);A.push([0,0,0,u,n,1,-y*u,-y*n]);v.push(y);}
  const h=least(A,v);h.push(1);const cx=q.width/2,cy=q.height/2,kinv=([x,y,z])=>[(x-cx*z)/q.f,(y-cy*z)/q.f,z];
  let X=kinv([h[0],h[3],h[6]]),Z=kinv([h[1],h[4],h[7]]),scale=2/(norm(X)+norm(Z)),t=kinv([h[2],h[5],1]).map(v=>v*scale);
  X=unit(X);Z=unit(Z.map((v,i)=>v-dot(Z,X)*X[i]));let Y=cross(Z,X),R=trans([X,Y,Z]),C=mv(trans(R),t).map(v=>-v);
  if(C[1]<0){X=X.map(v=>-v);Z=Z.map(v=>-v);t=t.map(v=>-v);Y=cross(Z,X);R=trans([X,Y,Z]);C=mv(trans(R),t).map(v=>-v);}
  const project=(p,P)=>{const a=rodrigues(p.slice(3,6),mv(R,P.map((v,i)=>v-p[i])));return [cx+p[6]*a[0]/a[2],cy+p[6]*a[1]/a[2]];};
  const residual=p=>landmarks.flatMap(l=>project(p,l.grid).map((v,i)=>v-l.pixel[i]));
  const result=lm([...C,0,0,0,q.f],residual,{bounds:{1:[.7,2.1],6:id==='N081'?[1000,6000]:[400,1200]}}),p=result.p;
  const fittedR=trans(trans(R).map(v=>rodrigues(p.slice(3,6),v))),Rt=trans(fittedR);
  const ray=pixel=>mv(Rt,[(pixel[0]-cx)/p[6],(pixel[1]-cy)/p[6],1]);
  const d=ray(q.anchor.pixel),k=(q.anchor.height-p[1])/d[1],anchorPoint=[p[0]+d[0]*k,q.anchor.height,p[2]+d[2]*k],offset=[q.anchor.u-anchorPoint[0],q.anchor.n-anchorPoint[2]];
  const cameraLocal=[p[0]+offset[0],p[1],p[2]+offset[1]],toWorld=([u,y,n])=>{const a=r1At(F,u,n);return [a[0],NQ_PLAN.Y0+pose.floorY+y,a[1]];};
  const vectorWorld=([u,y,n])=>[F.u[0]*u+F.n[0]*n,y,F.u[1]*u+F.n[1]*n];
  const cameraWorld=toWorld(cameraLocal),forward=vectorWorld(fittedR[2]),up=vectorWorld(fittedR[1].map(v=>-v));
  const reprojection=landmarks.map(l=>({...l,world:toWorld([l.grid[0]+offset[0],0,l.grid[2]+offset[1]]),predicted:project(p,l.grid),error:Math.hypot(...project(p,l.grid).map((v,i)=>v-l.pixel[i]))}));
  const rms=Math.sqrt(reprojection.reduce((s,l)=>s+l.error**2,0)/landmarks.length);
  const projectLocal=P=>project(p,[P[0]-offset[0],P[1],P[2]-offset[1]]);
  const headCentre=projectLocal([pose.local.u,1.45,pose.local.frontN]),observed=id==='N081'?[663,698]:[538,568];
  const validation=[{name:'front-head centre (not fitted)',observed,predicted:headCentre,error:Math.hypot(headCentre[0]-observed[0],headCentre[1]-observed[1])}];
  const outline=Array.from({length:360},(_,i)=>{const a=i*Math.PI/180;return projectLocal([pose.local.u+.51*Math.cos(a),1.45+.51*Math.sin(a),pose.local.frontN]);});
  const predictedExtent=[Math.min(...outline.map(p=>p[0])),Math.max(...outline.map(p=>p[0])),Math.min(...outline.map(p=>p[1])),Math.max(...outline.map(p=>p[1]))],observedExtent=id==='N081'?[486,832,503,895]:[457,618,477,663];
  const silhouette={method:'Independent manually observed front-head rim extrema, left/right/top/bottom, uncertainty about 3 px. Not used in camera solve.',observedExtent,predictedExtent,outline,rms:Math.sqrt(predictedExtent.reduce((s,v,i)=>s+(v-observedExtent[i])**2,0)/4)};
  const atFront=pixel=>{const d=ray(pixel),t=(pose.local.frontN-cameraLocal[2])/d[2];return d.map((v,i)=>cameraLocal[i]+v*t);};
  const top=atFront([observed[0],observedExtent[2]]),bottom=atFront([observed[0],observedExtent[3]]);
  const independentDimensions={headDiameterVertical:Math.hypot(...top.map((v,i)=>v-bottom[i])),axisHeight:atFront(observed)[1],errorMetres:.03};
  for(const [name,u,n,pixel]of id==='N081'?[
    ['stand front east',pose.local.u+.265,pose.local.n-.4,[554,1247]],['stand front west',pose.local.u-.265,pose.local.n-.4,[741,1232]],['stand rear west (partly occluded)',pose.local.u-.265,pose.local.n+.4,[597,1188]]
  ]:[['stand front east',pose.local.u+.265,pose.local.n-.4,[483,840]],['stand front west',pose.local.u-.265,pose.local.n-.4,[572,807]],['stand rear west (partly occluded)',pose.local.u-.265,pose.local.n+.4,[503,796]]]){const predicted=projectLocal([u,0,n]);validation.push({name,observed:pixel,predicted,error:Math.hypot(predicted[0]-pixel[0],predicted[1]-pixel[1]),observationErrorPx:name.includes('occluded')?12:4});}
  const stick=[];for(const [name,P,pixel]of id==='N081'?[
    ['knob',pose.stick.foot,[498,1204]],['ring',pose.stick.top,[539,982]]
  ]:[['knob',pose.stick.foot,[454,829]],['ring',pose.stick.top,[478,710]]]){const a=r1UV(F,[P.x,P.z]),height=P.y-pose.floorY,builtLocal=[a[0],height,a[1]],predicted=projectLocal(builtLocal),direction=unit(ray(pixel)),along=dot(builtLocal.map((v,i)=>v-cameraLocal[i]),direction),closestPointOnObservedRay=cameraLocal.map((v,i)=>v+along*direction[i]),perpendicularMetres=norm(builtLocal.map((v,i)=>v-closestPointOnObservedRay[i]));stick.push({name,observed:pixel,builtLocal,closestPointOnObservedRay,perpendicularMetres,predicted,error:Math.hypot(predicted[0]-pixel[0],predicted[1]-pixel[1])});}
  fits.photos[id]={width:q.width,height:q.height,focalPx:p[6],cameraLocal,cameraWorld,forward,up,rotation:fittedR,gridOffset:offset,
    fov:2*Math.atan(q.height/(2*p[6]))*180/Math.PI,rms,limit:q.limit,pass:rms<=q.limit,landmarks:reprojection,anchor:q.anchor,validation,silhouette,independentDimensions,stick};
  console.log(id,JSON.stringify({f:p[6],cameraLocal,rms,validation,stick}));
}
fs.writeFileSync(path.join(E,'fits.json'),JSON.stringify(fits,null,2)+'\n');
const stickRows=Object.entries(fits.photos).flatMap(([photo,q])=>q.stick.map(p=>({photo,endpoint:p.name,builtLocal:p.builtLocal,observedPixel:p.observed,predictedPixel:p.predicted,errorPx:p.error,perpendicularMetres:p.perpendicularMetres,closestPointOnObservedRay:p.closestPointOnObservedRay,pass:p.perpendicularMetres<=.05})));
const stickLength=norm([pose.stick.top.x-pose.stick.foot.x,pose.stick.top.y-pose.stick.foot.y,pose.stick.top.z-pose.stick.foot.z]);
fs.writeFileSync(path.join(E,'stick_fit.json'),JSON.stringify({method:'Actual built pose. Distance is perpendicular from each endpoint to its independently observed image ray using the architecture-only fitted camera; it does not infer unstable floor-plane intersections. The 5 cm criterion is applied without claiming that the pixel fit passed.',length:stickLength,railHeight:pose.stick.top.y-pose.floorY,footHeight:pose.stick.foot.y-pose.floorY,angleFromHorizontalDeg:Math.asin((pose.stick.top.y-pose.stick.foot.y)/stickLength)*180/Math.PI,local:Object.fromEntries(stickRows.filter(p=>p.photo==='N081').map(p=>[p.endpoint,p.builtLocal])),rows:stickRows,pass:stickRows.every(p=>p.pass)},null,2)+'\n');
const contactLog=path.join(E,'qa/contact-final.log');
const actualEmittedLOD=fs.existsSync(contactLog)?[...fs.readFileSync(contactLog,'utf8').matchAll(/TRONG1_CONTACT (\{[^\n]*\})/g)].map(match=>{
  const {tier,contacts}=JSON.parse(match[1]);return {tier,maxGapOrPenetration:Math.max(...contacts.map(p=>Math.abs(p.delta))),samples:contacts};
}):[];
fs.writeFileSync(path.join(E,'fit_drum.json'),JSON.stringify({choice:R1_SURVEY,lengthRange:[.83,.92],reason:'L .88 m, leg centres .80 m, yoke boards at s ±.375 m with 5 cm thickness occupy the inner halves of the legs. Each complete board spans |s| .35–.40 < L/2−.01=.43 m.',contact:{seatRadius:.5370402892561983,barrelRadiusInner:.5467252066115703,barrelRadiusOuter:.5273553719008264,idealSurveyProfileMaxGapOrPenetration:.009684917355372,actualEmittedLOD,verification:'Actual LOD values come from independent emitted-triangle rays in tests/trong1_drum.test.mjs, captured in qa/contact-final.log.'},headDiameter:1.02,bulgeDiameter:1.22,axisHeight:1.45,validation:fits.photos},null,2)+'\n');
const old=r1UV(F,NQ_PLAN.elements.R1.point);
fs.writeFileSync(path.join(E,'placement.json'),JSON.stringify({base:{local:{u:old[0],n:old[1]},world:NQ_PLAN.elements.R1.point},new:pose,lowerFlightWest:S.westFlight,firstRiser:S.firstRiser,barrelEastGap:S.westFlight-pose.local.u-.61,westClearance:pose.local.u-.61-S.u0-.12},null,2)+'\n');
