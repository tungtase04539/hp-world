// Metres in the D8 survey frame. No renderer, device, DOM or module side effects.
export const R1_SURVEY = Object.freeze({headDiameter:1.02,bulgeDiameter:1.22,length:.88,axisHeight:1.45,
  legEW:.53,legNS:.80,legSize:.08,yokeNS:.75,yokeThickness:.05,stickLength:.75,
  storeyMeasured:5.0,storeyError:.4,bayFloor:.08});
export function r1Frame(host) {
  const [a,b]=host.yard_face,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),u=[dx/length,dz/length];
  return {origin:a,u,n:[-u[1],u[0]],length};
}
export function r1At(f,u,n) {return [f.origin[0]+f.u[0]*u+f.n[0]*n,f.origin[1]+f.u[1]*u+f.n[1]*n];}
export function r1UV(f,p) {const x=p[0]-f.origin[0],z=p[1]-f.origin[1];return [x*f.u[0]+z*f.u[1],x*f.n[0]+z*f.n[1]];}
export function s9Layout(host,q,{floorY=host.floorY??R1_SURVEY.bayFloor}={}) {
  const frame=r1Frame(host),P=q.poly.map(p=>r1UV(frame,p));
  const u0=Math.min(...P.map(p=>p[0])),u1=Math.max(...P.map(p=>p[0])),n0=Math.min(...P.map(p=>p[1])),n1=Math.max(...P.map(p=>p[1]));
  const mid=(u0+u1)/2,half=(host.upperFloor+floorY)/2;
  // R7: measured storey >=4.30 m: retain BASE pitch until the plan owner raises D8.
  const steps=12,landingStart=n1-1.4;
  const lower=[[mid+.12,n0],[u1-.12,n0],[u1-.12,landingStart],[mid+.12,landingStart]].map(p=>r1At(frame,...p));
  const upper=[[mid-.12,landingStart],[u0+.12,landingStart],[u0+.12,n0],[mid-.12,n0]].map(p=>r1At(frame,...p));
  const landing=[[u1-.12,n1],[u0+.12,n1],[u0+.12,landingStart],[u1-.12,landingStart]].map(p=>r1At(frame,...p));
  return {a:lower,c:upper,lower,upper,landing,half,steps,floorY,frame,westFlight:mid+.12,firstRiser:n0,
    u0,u1,n0,n1,landingStart,landingDepth:1.4,riser:(half-floorY)/steps,tread:(landingStart-n0)/steps,deferred:true};
}
export function drumPose(plan) {
  const E=plan.elements??plan,host=E.D8;
  const floorY=plan.surfaces?.find(s=>s.id==='ground_D8')?.y??host.floorY??R1_SURVEY.bayFloor;
  const layout=s9Layout(host,E.S9,{floorY}),f=layout.frame,u=layout.westFlight-.66;
  const frontN=layout.firstRiser+.15,n=frontN+R1_SURVEY.length/2;
  const obj=p=>({x:p[0],z:p[1]}),centre=obj(r1At(f,u,n)),frontHead=obj(r1At(f,u,frontN));
  const restU=u+R1_SURVEY.legEW/2+.04+.015;
  const topY=.755,footY=.020,lean=Math.sqrt(R1_SURVEY.stickLength**2-(topY-footY)**2);
  // N086 ray fit; N073's small, blurred shaft constrains the apparent lean.
  const top2=r1At(f,restU,n-.372),foot2=r1At(f,restU+lean*Math.sin(14*Math.PI/180),n-.372+lean*Math.cos(14*Math.PI/180));
  // The knob radius seats on the tiles. 0.755 m is the rail's mid-height.
  return {centre,floorY,axisY:floorY+R1_SURVEY.axisHeight,axis:[...f.n],frontHead,yaw:Math.atan2(f.n[0],f.n[1]),
    facingDeg:E.R1.facing_deg,standPoint:obj(r1At(f,u,frontN-.75)),local:{u,n,frontN},
    stick:{foot:{...obj(foot2),y:floorY+footY},top:{...obj(top2),y:floorY+topY}}};
}
