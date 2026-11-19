// One cubic Bezier, with an analytically integrated, C2 speed envelope.
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => {const u=clamp(x);return u*u*u*(10+u*(-15+6*u));};
const integral = x => {const u=clamp(x);return 2.5*u**4-3*u**5+u**6;};
export const OPENING = Object.freeze({frames:300, gateX:-198.25, gateZ:274.6,
  startX:-185.8, endX:-211.5, slope:(288.5-274.6)/(-265+198.25), fadeStart:170, fadeFrames:30});
const distance = f => {
  f=Math.max(0,Math.min(299,f));
  const enter=.2*Math.min(f,45)+.8*45*integral(f/45);
  const cruise=Math.max(0,Math.min(f,210)-45);
  const exit=Math.max(0,Math.min(f-210,87));
  return enter+cruise+exit-87*integral(exit/87);
};
export function openingPose(frame) {
  const u=distance(frame)/distance(299),x=OPENING.startX+(OPENING.endX-OPENING.startX)*u;
  // Cubic controls have equal horizontal spacing and level endpoint tangents.
  const y=3.7+.9*u*u*(3-2*u),z=OPENING.gateZ+(x-OPENING.gateX)*OPENING.slope;
  const targetU=smooth(frame/210),lookX=-198.25+(-265+198.25)*targetU;
  const horizontal=Math.abs(lookX-x)*Math.hypot(1,OPENING.slope);
  const startPitch=Math.atan2(6-3.7,Math.abs(-198.25-OPENING.startX)*Math.hypot(1,OPENING.slope));
  const endPitch=Math.atan2(10.7-4.6,Math.abs(-265-OPENING.endX)*Math.hypot(1,OPENING.slope));
  const pitch=startPitch+(endPitch-startPitch)*smooth(frame/285),lookY=y+Math.tan(pitch)*horizontal;
  return {pos:[x,y,z],look:[lookX,lookY,OPENING.gateZ+(lookX-OPENING.gateX)*OPENING.slope],
    fov:2*Math.atan(18/32)*180/Math.PI,roll:0,u:frame/300,e:u};
}
export function openingSpec() {
  const p=openingPose(0),q=openingPose(299);
  return {move:'dolly',y:'abs',path:[p.pos,[p.pos[0]+(q.pos[0]-p.pos[0])/3,p.pos[1],p.pos[2]+(q.pos[2]-p.pos[2])/3],
    [p.pos[0]+2*(q.pos[0]-p.pos[0])/3,q.pos[1],p.pos[2]+2*(q.pos[2]-p.pos[2])/3],q.pos],
    look:{from:p.look,to:q.look},lens:{mm:32},openingSmooth:true};
}
export function openingProfile() {
  const rows=Array.from({length:300},(_,frame)=>{
    const p=openingPose(frame),d=p.look.map((v,i)=>v-p.pos[i]),n=Math.hypot(...d);
    return {frame,...p,direction:d.map(v=>v/n),yaw:Math.atan2(d[0],d[2])*180/Math.PI};
  });
  for(let i=0;i<rows.length;i++) {
    const a=rows[Math.max(0,i-1)],b=rows[i];
    b.displacement=Math.hypot(...b.pos.map((v,k)=>v-a.pos[k]));
    b.angularDegrees=i?Math.acos(Math.min(1,Math.max(-1,b.direction.reduce((s,v,k)=>s+v*a.direction[k],0))))*180/Math.PI:0;
  }
  rows[0].displacement=rows[1].displacement;rows[0].angularDegrees=rows[1].angularDegrees;
  const cruise=Math.max(...rows.map(r=>r.displacement));
  return {path:'single cubic Bezier, four controls, straight ground projection',controls:openingSpec().path,
    derivativeConvention:'frame 0 uses the first forward interval; frames 1-299 use the preceding interval',
    cruiseMetresPerFrame:cruise,cruiseMetresPerSecond:cruise*60,
    maxSpeedStepFraction:Math.max(...rows.slice(2).map((r,i)=>Math.abs(r.displacement-rows[i+1].displacement)/cruise)),
    frame285CruiseFraction:rows[285].displacement/cruise,
    maxAngularStepDegrees:Math.max(...rows.slice(2).map((r,i)=>Math.abs(r.angularDegrees-rows[i+1].angularDegrees))),
    gateFrame:rows.find(r=>r.pos[0]<OPENING.gateX).frame,rows};
}
