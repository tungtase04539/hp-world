/** Shadow allocation: GFX_BUILD_PLAN.md §3, "shadows" row.
 * Call ceilings remain owned by budgetFor(profile).callsTotal, never this table.
 * All distances are world metres. No browser or renderer dependency. */
import { budgetFor } from '../budget.js';

export function cascadeLayout(profile) {
  const id=typeof profile==='string'?profile:profile?.id;
  budgetFor(id); // also rejects an unknown profile
  // PROVISIONAL (XB10/XH1): split distances, T2 1024, far 1024, 5 m blend band.
  const rows={
    T3:{live:[{near:0,far:50,mapSize:2048},{near:50,far:120,mapSize:2048}],far:{near:120,far:250,mapSize:1024,static:true},dynamicPass:true,contact:true,samplers:4},
    T2:{live:[{near:0,far:50,mapSize:1024},{near:50,far:150,mapSize:1024}],far:null,dynamicPass:true,contact:true,samplers:3},
    T2M:{live:[{near:0,far:60,mapSize:1024}],far:null,dynamicPass:false,contact:true,samplers:1},
    T1:{live:[],far:null,dynamicPass:false,contact:true,samplers:0},
    T0:{live:[],far:null,dynamicPass:false,contact:false,samplers:0},
  };
  return {profile:id,...rows[id],blendM:5,
    // PROVISIONAL (XB10/XH1): movement reserve, caster height, sun steps, blocker distance.
    moveFrac:.15,casterHeight:80,sunStepDeg:.5,farSunStepDeg:1,teleportM:50,blockerM:8};
}

/** Camera-centred enclosing sphere, not an oriented frustum fit. A rotation
 * cannot change it. Reserve covers movement allowed by refreshPolicy. Pass a
 * retained out object to avoid allocations; all three light axes are snapped. */
export function fitCascade(i,camera,sunDir,layout,out={}) {
  const row=layout.live[i]??(i===layout.live.length?layout.far:null);
  if(!row)throw new RangeError('xb4b: missing cascade '+i);
  const e=camera.matrixWorld?.elements;
  const p=layout.aerial?.center??(e?{x:e[12],y:e[13],z:e[14]}:camera.position);
  if(!p)throw Error('xb4b: missing camera position');
  // PROVISIONAL (XB10/XH1): camera-like inputs without projection metadata
  // use 55 degrees/aspect 1; actual PerspectiveCamera supplies both values.
  const fov=(camera.fov??55)*Math.PI/360,aspect=camera.aspect??1;
  const v=Math.tan(fov),sphere=row.far*Math.sqrt(1+v*v*(1+aspect*aspect));
  const aerial=typeof layout.aerial==='number'?layout.aerial:layout.aerial?.halfSize;
  const halfSize=Math.ceil(aerial==null?sphere/(1-layout.moveFrac):Math.max(1,aerial));
  const texelM=2*halfSize/row.mapSize;
  let dx=sunDir.x,dy=sunDir.y,dz=sunDir.z,n=Math.hypot(dx,dy,dz);
  if(!(n>0))throw Error('xb4b: missing nonzero sunDir');
  dx/=n;dy/=n;dz/=n;
  let rx=dz,ry=0,rz=-dx;n=Math.hypot(rx,rz);
  if(n<.001){rx=1;ry=0;rz=0;}else{rx/=n;rz/=n;}
  const ux=dy*rz-dz*ry,uy=dz*rx-dx*rz,uz=dx*ry-dy*rx;
  const lx=Math.round((p.x*rx+p.y*ry+p.z*rz)/texelM)*texelM||0;
  const ly=Math.round((p.x*ux+p.y*uy+p.z*uz)/texelM)*texelM||0;
  const lz=Math.round((p.x*dx+p.y*dy+p.z*dz)/texelM)*texelM||0;
  const cx=lx*rx+ly*ux+lz*dx,cy=lx*ry+ly*uy+lz*dy,cz=lx*rz+ly*uz+lz*dz;
  // PROVISIONAL (XB10/XH1): reserve the upstream ray to 80 m above ground,
  // including grazing light. A 0.01 elevation floor bounds the depth range;
  // near=1 m and the extra 1 m depth margin are provisional as well.
  const distance=halfSize+layout.casterHeight/Math.max(.01,Math.abs(dy))+1;
  out.center??={};out.eye??={};out.up??={};out.lightCenter??={};
  Object.assign(out.center,{x:cx,y:cy,z:cz});
  Object.assign(out.eye,{x:cx+dx*distance,y:cy+dy*distance,z:cz+dz*distance});
  Object.assign(out.up,{x:ux,y:uy,z:uz});Object.assign(out.lightCenter,{x:lx,y:ly,z:lz});
  out.left=-halfSize;out.right=halfSize;out.top=halfSize;out.bottom=-halfSize;
  out.near=1;out.far=2*distance;out.halfSize=halfSize;out.texelM=texelM;
  out.mapSize=row.mapSize;out.casterHeight=layout.casterHeight;out.rangeNear=row.near;out.rangeFar=row.far;
  return out;
}

/** Mutates only the caller's state. No clock, no rotation, no periodic refresh.
 * Far static stays anchored until sun-step/teleport/invalidate; live fits have
 * an explicit movement reserve. Results and saved state are reused. */
export function refreshPolicy(state,input) {
  const {layout,fits,sunDir,position}=input,n=fits.length;
  state.rows??=Array.from({length:n},()=>({ready:false,x:0,y:0,z:0,sx:0,sy:0,sz:0}));
  state.result??={static:Array(n).fill(false),reasons:Array(n).fill(''),teleported:false};
  const previous=state.position;
  const teleported=!!input.teleported||!!previous&&Math.hypot(position.x-previous.x,position.y-previous.y,position.z-previous.z)>layout.teleportM;
  state.position??={};Object.assign(state.position,position);
  const length=Math.hypot(sunDir.x,sunDir.y,sunDir.z)||1,sx=sunDir.x/length,sy=sunDir.y/length,sz=sunDir.z/length;
  for(let i=0;i<n;i++){
    const row=state.rows[i],fit=fits[i],far=i>=layout.live.length;
    const step=(far?layout.farSunStepDeg:layout.sunStepDeg)*Math.PI/180;
    const moved=!far&&Math.hypot(fit.center.x-row.x,fit.center.y-row.y,fit.center.z-row.z)>layout.moveFrac*fit.halfSize;
    const sunMoved=sx*row.sx+sy*row.sy+sz*row.sz<Math.cos(step)-1e-12;
    const reason=!row.ready?'initial':input.invalidated?'invalidate':teleported?'teleport':sunMoved?'sun':moved?'move':'';
    state.result.static[i]=!!reason;state.result.reasons[i]=reason;
    if(reason)Object.assign(row,{ready:true,x:fit.center.x,y:fit.center.y,z:fit.center.z,sx,sy,sz});
  }
  state.result.teleported=teleported;return state.result;
}

export function softKernel(softDeg,fit,profile,out={}) {
  const id=typeof profile==='string'?profile:profile?.id;
  // PROVISIONAL (XB10/XH1): 8 m blockers, 1–4 texels, 12/8/4 taps.
  out.radiusM=8*Math.tan(Math.max(0,Math.min(89,Number(softDeg)||0))*Math.PI/180);
  out.radiusTexels=Math.max(1,Math.min(4,out.radiusM/fit.texelM));
  out.taps=({T3:12,T2:8,T2M:4})[id]??0;return out;
}
