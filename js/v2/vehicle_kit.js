// Opt-in player transport kit. Installation is explicit and receives I1's spawn/register ports.
import * as THREE from 'three';
import { Kit, box, beam, loft, slab, person, riderJoints, kitMaterial, CH, OPT, triCount } from '../models_kit.js';
import { SPEED, ACCEL } from '../shared/constants.js';
import { stepTrailer, predictTrailerPath } from '../shared/v2/jobs/transport/trailer.js';
import { VEHICLE_KIT_DATA as DATA } from './vehicle_kit_data.js';

export const V2_VEHICLE_KINDS = Object.freeze(['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor','skeletal_trailer_40']);
export const TRANSPORT_VEHICLE_LEASE_VERSION = 1;
const PROFILES=Object.freeze(['T3','T2','T2M','T1','T0','far']);
const G=DATA.defaults.geometry;
// Kit's c accepts numeric sRGB hex or linear RGB arrays; D7 colours arrive as CSS hex strings.
class PaintKit extends Kit {
  add(geometry,options={}){return super.add(geometry,typeof options.c==='string'?{...options,c:Number.parseInt(options.c.slice(1),16)}:options);}
}
const freeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const finite=Number.isFinite;
const canonical=kind=>kind.startsWith('small_truck')?'small_truck':kind;
const rowOf=kind=>{if(!V2_VEHICLE_KINDS.includes(kind))throw new RangeError('Unsupported vehicle kind: '+kind);return DATA.vehicles[kind];};
const profileOf=profile=>{if(!PROFILES.includes(profile))throw new RangeError('Explicit D7 profile required');return profile;};
const white=0xffffff;

function jobColours(kind,index=0){
  const jobs=DATA.liveries.jobDefaults,i=Math.abs(index|0),key=canonical(kind);
  const choices=key==='small_truck'?jobs.small_truck.cab:key==='ba_gac'?jobs.ba_gac:jobs.container_tractor?.cab;
  const a=choices?.[i%choices.length]||'#5C6166';
  const b=kind==='small_truck'?jobs.small_truck.thung_kin[i%jobs.small_truck.thung_kin.length]:kind==='small_truck_thung_bat'?jobs.small_truck.thung_bat[i%jobs.small_truck.thung_bat.length]:a;
  return {a,b:DATA.colourTokens[b]||b};
}
function colour(part,kind,options){
  const jobs=jobColours(kind,options.jobColour??0);
  if(part.ch==='PAINT')return white;
  if(part.ch==='PAINT2'||part.c==='cargo_box'||part.c?.startsWith('v.tarp_'))return jobs.b;
  if(part.ch==='RIM')return options.tier?G.rimTierColours[options.tier]:DATA.colourTokens[part.c]||G.rimTierColours[0];
  return DATA.colourTokens[part.c]||'#5C6166';
}
function attributes(part,kind,options){
  const metal=/^metal\./.test(part.m||'')&&!/painted/.test(part.m);
  // The cab paint stays neutral white; use a broad highlight instead of a glossy dark edge.
  const cab=(canonical(kind)==='small_truck'||kind==='container_tractor')&&part.id.startsWith('cab_');
  return {c:colour(part,kind,options),ch:part.ch==='PAINT'?CH.PAINT:part.ch==='CARGO'?CH.CARGO:CH.FIX,
    gate:part.ch==='CARGO'?OPT.CARGO+1:0,r:cab?.65:part.m==='veh.glass'?G.glassRoughness:part.ch==='PAINT'?G.paintRoughness:G.steelRoughness,m:metal?1:0};
}
function baGacSupport(K,p,row){
  const bar=row.parts.find(p=>p.id==='handlebar').p;
  // Retain the D7 mirror/lamp positions, with slender mounts back to the handlebar.
  const a=p.id.startsWith('mirror_')?[p.p[0],bar[1],bar[2]]:p.id==='headlamp'?bar:p.id.startsWith('ind_f')?[0,p.p[1],p.p[2]]:null;
  if(a)K.add(beam(a,p.p,.018,.018),{c:DATA.colourTokens['v.chassis'],r:G.steelRoughness});
}
function quad(a,b,c,d){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...d],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return g;
}
function lamp(K,p,{far=false}={}){
  const head=p.lamp===1,tail=p.lamp===2;
  if(!head&&!tail){K.add(box(...p.s,...p.p),{c:DATA.colourTokens['v.lamp_amber'],ch:CH.AMBER,r:.2});return;}
  const sign=head?1:-1,[w,h,d]=p.s,[x,y,z]=p.p;
  const add=(scale,depth,ch,c)=>{
    if(far){
      const xx=w*scale*.5,yy=h*scale*.5,zz=z+sign*depth;
      const g=sign>0?quad([x-xx,y-yy,zz],[x+xx,y-yy,zz],[x+xx,y+yy,zz],[x-xx,y+yy,zz]):quad([x+xx,y-yy,zz],[x-xx,y-yy,zz],[x-xx,y+yy,zz],[x+xx,y+yy,zz]);
      K.add(g,{ch,c,r:G.lensRoughness});
    }else K.add(box(w*scale,h*scale,d*.25,x,y,z+sign*depth),{ch,c,r:ch===CH.HEAD_LENS||ch===CH.TAIL_LENS?G.lensRoughness:.2});
  };
  add(1,0,head?CH.HEAD:CH.TAIL,head?'#B4BABD':'#75231F');
  add(G.lampRimScale,G.lampLensDepthM,head?CH.HEAD_LENS:CH.TAIL_LENS,head?G.headLens:G.tailLens);
  add(G.lampCoreScale,G.lampCoreDepthM+.008,head?CH.HEAD_CORE:CH.TAIL_CORE,head?G.headReflector:G.tailReflector);
}
function shell(p){
  // Cross-sections wind clockwise looking along +Z. The same shell has a softened upper shoulder.
  const [w,h,d]=p.s,[x,y,z]=p.p,cut=Math.min(w,h)*.08;
  const ring=zz=>[[x-w/2,y-h/2,zz],[x-w/2,y+h/2-cut,zz],[x-w/2+cut,y+h/2,zz],[x+w/2-cut,y+h/2,zz],[x+w/2,y+h/2-cut,zz],[x+w/2,y-h/2,zz]];
  const g=loft([ring(z-d/2),ring(z+d/2)]);
  g.deleteAttribute('color'); // Let Kit bake this part's D7 colour, rather than loft's default white.
  return g;
}
function partGeometry(p,profile){
  if(p.t==='c'){
    const segments=Math.min(p.seg||12,G.wheelSegments[profile]||8),[ra,rb,depth]=p.s;
    const g=new THREE.CylinderGeometry(ra,rb,depth,segments,1);
    if(p.ax==='x')g.rotateZ(Math.PI/2);else if(p.ax==='z')g.rotateX(Math.PI/2);
    return g.translate(...p.p);
  }
  if(['cab_lower','cab_upper','body_under_seat','roof_fairing','tarp'].includes(p.id))return shell(p);
  if(p.id==='legshield'){
    const [w,h,d]=p.s,[x,y,z]=p.p;
    return slab([[z-d/2,y-h/2],[z+d/2,y-h/2],[z+d/2,y+h/2],[z-d/2,y+h/2]],w,x,0);
  }
  const rad=Math.PI/180;return box(...p.s,...p.p,(p.rx||0)*rad,(p.ry||0)*rad,(p.rz||0)*rad);
}
function wheelPart(p){return /^wheel_/.test(p.id)&&!/_rim$/.test(p.id);}
function add(K,g,o,records,id){
  const start=K.parts.reduce((n,p)=>n+p.getAttribute('position').count,0),count=g.getAttribute('position').count;
  K.add(g,o);if(id)records.push({id,start,count});
}
function farGeometry(kind,row,options,records){
  const K=new PaintKit(),d=row.dims,trailer=kind==='skeletal_trailer_40',ba=kind==='ba_gac',tractor=kind==='container_tractor';
  const body={ch:CH.PAINT,c:white,r:G.paintRoughness},fixed={c:DATA.colourTokens['v.chassis']};
  if(trailer){
    for(const x of [-.5,.5])K.add(box(.16,.4,12.5,x,1.1,-5.35),fixed);
    for(const z of [.75,-11.48])K.add(quad([-1.24,1.33,z-.07],[1.24,1.33,z-.07],[1.24,1.33,z+.07],[-1.24,1.33,z+.07]),fixed);
  }else if(ba){
    K.add(box(1.36,.3,1.8,0,.79,-.7),body);K.add(box(.44,.62,.1,0,.72,1.02),body);K.add(box(.7,.04,.04,0,1.22,1.12),fixed);
  }else{
    const cab=tractor?{w:2.5,h:2.5,l:2.2,y:2.3,z:2.35}:{w:1.95,h:1.65,l:1.55,y:1.375,z:1.93};
    K.add(box(cab.w,cab.h,cab.l,0,cab.y,cab.z),body);
    const roof=tractor?3.82:d.H;
    if(tractor)K.add(box(2.3,roof-3.5,1.6,0,(roof+3.5)/2,2.1),body);
    else{
      const h=kind==='small_truck_thung_lung'?.45:roof-.96;
      K.add(box(1.95,h,3.75,0,.96+h/2,-.83),{ch:kind==='small_truck_thung_lung'?CH.PAINT:CH.FIX,c:kind==='small_truck_thung_lung'?white:jobColours(kind,options.jobColour).b});
    }
    K.add(box(tractor?.95:.84,.3,d.L,0,tractor?.95:.62,0),fixed);
    const front=tractor?3.46:2.62;
    K.add(quad([-cab.w*.44,cab.y+.05,front],[cab.w*.44,cab.y+.05,front],[cab.w*.44,cab.y+.65,front],[-cab.w*.44,cab.y+.65,front]),{c:DATA.colourTokens['v.glass'],r:G.glassRoughness});
  }
  // Two triangles per wheel silhouette; circumference extrema still touch y=0.
  for(const p of row.parts.filter(wheelPart)){
    const r=p.s[0],[x,y,z]=p.p,xx=x===0?0:Math.sign(x)*(Math.abs(x)+p.s[2]/2);
    const g=quad([xx,y-r,z],[xx,y,z+r],[xx,y+r,z],[xx,y,z-r]);
    add(K,g,{c:DATA.colourTokens['v.tyre']},records,p.id);
  }
  // Keep all six driving lamp layers in powered far profiles; trailer has tails and clearance markers.
  for(const p of row.parts.filter(p=>p.lamp===1||p.lamp===2))lamp(K,p,{far:true});
  const marks=row.parts.filter(p=>p.lamp===4||p.lamp===5);
  for(const p of marks.slice(0,trailer?2:1)){
    const [x,y,z]=p.p;K.add(quad([x-.015,y-.02,z-.015],[x+.015,y-.02,z-.015],[x+.015,y+.02,z-.015],[x-.015,y+.02,z-.015]),{ch:CH.AMBER,c:DATA.colourTokens['v.lamp_amber']});
  }
  return K.build();
}
function fitRigid(g,row){
  // Keep in-tolerance lamp protrusions: clipping every face to nominal L flattens E15 core/lens layers.
  const d=row.dims,p=g.getAttribute('position'),w=d.W,h=d.Hfairing||d.H,loZ=row.id==='skeletal_trailer_40'?d.kingPinFromFront-d.L:-d.L/2,hiZ=row.id==='skeletal_trailer_40'?d.kingPinFromFront:d.L/2;
  g.computeBoundingBox();const b=g.boundingBox,clipX=b.max.x-b.min.x>w*1.03,clipY=h&&b.max.y>h*1.03,clipZ=b.max.z-b.min.z>d.L*1.03;
  for(let i=0;i<p.count;i++)p.setXYZ(i,clipX?Math.max(-w/2,Math.min(w/2,p.getX(i))):p.getX(i),Math.max(0,clipY?Math.min(h,p.getY(i)):p.getY(i)),clipZ?Math.max(loZ,Math.min(hiZ,p.getZ(i))):p.getZ(i));
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}
function tierTrim(K,row,tier){
  if(!tier)return;
  const d=row.dims,y=d.deckY||d.H*.46,z=row.id==='ba_gac'?-.7:row.id==='container_tractor'?2.3:1.93,len=row.id==='ba_gac'?1.7:row.id==='container_tractor'?2:1.35;
  for(const side of [-1,1]){
    const count=tier===1?2:1;
    for(let i=0;i<count;i++)K.add(box(.008,G.tierBandHeightM,len,side*(d.W/2-.012),y+i*G.tierBandGapM,z),{c:G.trimTierColours[tier],m:1,r:.3});
  }
}

/** One owned BufferGeometry for a rigid kind, profile explicit. No touch/device inference.
 * options: {profile, tier=0, jobColour=0, rider=false}. Metadata sockets are frozen D7 values.
 * Caller owns/disposes geometry. Material returned by kitMaterial is shared and must not be disposed.
 */
export const buildVehicleGeometry = (kind,options={}) => {
  const row=rowOf(kind),profile=profileOf(options.profile),tier=options.tier??0;
  if(!Number.isInteger(tier)||tier<0||tier>3)throw new RangeError('Invalid vehicle tier');
  const records=[];let g;
  if(profile==='far')g=farGeometry(kind,row,options,records);
  else{
    const K=new PaintKit(),low=profile==='T1'||profile==='T0';
    const firstMarker=row.parts.find(p=>p.lamp===4||p.lamp===5)?.id;
    for(const p of row.parts){
      if(p.ch==='SIGN')continue; // D7 name/emblem requires the I1/G9 canvas port; no blank decal mesh.
      if(kind==='skeletal_trailer_40'&&profile==='T2M'&&/_rim$/.test(p.id))continue;
      if(low&&p.lod===0&&!wheelPart(p)&&!p.id.startsWith('mirror')&&p.id!==firstMarker)continue;
      if(kind==='ba_gac')baGacSupport(K,p,row);
      if(p.lamp){lamp(K,p);continue;}
      add(K,partGeometry(p,profile),attributes(p,kind,{...options,tier}),records,wheelPart(p)?p.id:null);
    }
    tierTrim(K,row,tier);
    g=K.build();
  }
  fitRigid(g,row);
  // Rigid bounds do not include a person. A correctly scaled optional near actor is merged afterwards.
  if(options.rider&&row.sockets?.driver&&G.riderProfiles.includes(profile)){
    const s=row.sockets.driver,seat=s.seat,grip=s.grip||s.wheel||[seat[0],seat[1]+.25,seat[2]+.35],foot=s.foot||[seat[0],Math.max(.2,seat[1]-.65),seat[2]+.35];
    const J=riderJoints({seat:[seat[1],seat[2]],grip:[G.driverGripHalfWidthM,grip[1],grip[2]],foot:[G.driverFootHalfWidthM,foot[1],foot[2]],lean:.05});
    for(const key of Object.keys(J))if(Array.isArray(J[key])&&J[key].length===3&&!['up','fwd'].includes(key))J[key][0]+=seat[0];
    const P=new PaintKit();person(P,J,{rider:true,lo:true,helmet:false});
    const p=P.build(),K=new PaintKit();
    // Both already tagged: keep channels rather than retagging through Kit.add.
    K.parts.push(g,p);g=K.build();
  }
  const triangles=triCount(g);if(triangles>row.budgets.tris[profile]){g.dispose();throw new RangeError(`${kind}/${profile} triangle budget ${triangles}/${row.budgets.tris[profile]}`);}
  g.userData={kind,profile,tier,sockets:row.sockets||Object.freeze({}),containerSlots:row.containerSlots||Object.freeze([]),hitch:row.hitch||null,wheels:records,
    triangles,budget:row.budgets.tris[profile],jobColours:jobColours(kind,options.jobColour),rigidHeight:row.dims.Hfairing||row.dims.H||null};
  return g;
};

/** D7 uint16: colourway+1 bits0..3; pattern4..5; emblem6..8; nameplate9; 10..15 reserved.
 * Only colour a changes. D7 jobDefaults b is baked; trims/wheels/lamps retain tier colours.
 * Pattern/emblem/nameplate metadata is decoded for I1/G9; no second paint attribute or texture here.
 */
export const applyLivery = (v,code) => {
  if(!v?.mesh||!Number.isInteger(code)||code<0||code>65535||(code&0xfc00))return Object.freeze({ok:false,code:'livery'});
  const index=(code&15)-1;
  if(code!==0&&(index<0||index>=DATA.liveries.fleet.colourways.length))return Object.freeze({ok:false,code:'colourway'});
  const mesh=v.mesh;
  if(!mesh.isInstancedMesh)return Object.freeze({ok:false,code:'mesh'});
  const meta=mesh.userData;
  if(!meta.g5bBasePaint){const c=new THREE.Color();if(mesh.instanceColor)mesh.getColorAt(0,c);else c.set(jobColours(v.visualKind||v.type).a);meta.g5bBasePaint=c.toArray();}
  const color=code===0?new THREE.Color().fromArray(meta.g5bBasePaint):new THREE.Color(DATA.liveries.fleet.colourways[index].a);
  mesh.setColorAt(0,color);mesh.instanceColor.needsUpdate=true;
  const result=Object.freeze({ok:true,code,colourway:index,pattern:code===0?null:(code>>4)&3,emblem:code===0?null:(code>>6)&7,nameplate:!!(code&512)});
  v.vehLivery=code;v.livery=result;return result;
};

function instanceGeometry(kind,profile,options){
  const geometry=buildVehicleGeometry(kind,{...options,profile});
  geometry.setAttribute('aOpt',new THREE.InstancedBufferAttribute(new Float32Array([1<<OPT.PARKED]),1));
  return geometry;
}
function ownInstanceBuffers(mesh){
  const geometry=mesh.geometry,release=()=>{mesh.dispose();geometry.removeEventListener('dispose',release);};
  // Legacy remove() owns geometry disposal. Release this instance's GPU buffers there too.
  geometry.addEventListener('dispose',release);
}
function makeMesh(kind,profile,options){
  const geometry=instanceGeometry(kind,profile,options),std=profile==='T3'||profile==='T2'||profile==='T2M';
  // Cab loft caps share rim normals with the underside. Flat material shading keeps each
  // planar painted panel even in Lambert/T1, without recolouring D7 or touching legacy materials.
  const truck=canonical(kind)==='small_truck'||kind==='container_tractor',material=kitMaterial({name:truck?'g5b_truck':'veh',std});
  if(truck)material.flatShading=true;
  const mesh=new THREE.InstancedMesh(geometry,material,1);
  mesh.name='v2_'+kind;mesh.setMatrixAt(0,new THREE.Matrix4());mesh.setColorAt(0,new THREE.Color(jobColours(kind,options.jobColour).a));
  mesh.instanceColor.needsUpdate=true;mesh.userData.noCull=true;mesh.userData.economyGeometryOwned=true;
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=material.userData.depth;
  ownInstanceBuffers(mesh);
  return mesh;
}
function setParked(mesh,parked){const a=mesh.geometry.getAttribute('aOpt'),word=a.getX(0)|0;a.setX(0,parked?word|1<<OPT.PARKED:word&~(1<<OPT.PARKED));a.needsUpdate=true;}
function detachedTrailer(v){
  const tr=v.transport?.trailer;if(!tr)return false;
  tr.mesh.removeFromParent();tr.mesh.geometry.dispose();v.transport.trailer=null;return true;
}
function placeTrailer(v,tr){
  // Cancel the tractor's pitch/roll at the hitch; the pure solver supplies ground-frame yaw.
  v.mesh.updateWorldMatrix(true,false);
  tr.mesh.position.copy(v.mesh.worldToLocal(new THREE.Vector3(tr.pose.x,v.pos.y-v.heave,tr.pose.z)));
  const parent=v.mesh.getWorldQuaternion(new THREE.Quaternion()).invert();
  tr.mesh.quaternion.copy(parent.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),tr.pose.heading)));
}
function after(v,dt){
  const state=v.transport;if(!state)return;
  setParked(v.mesh,!v.mounted);
  const end={x:v.pos.x,z:v.pos.z,heading:v.heading},tr=state.trailer;
  state.previous??=end;
  if(tr){
    // Distance and sign come from the actual accepted tractor movement, including collision damping.
    const moved=Math.hypot(end.x-state.previous.x,end.z-state.previous.z),speed=dt>0?Math.sign(v.vel)*moved/dt:0;
    const r=stepTrailer(tr.pose,{tractorStart:state.previous,tractorEnd:end,speed},dt);
    if(r.ok){
      state.guard=r.guard;state.theta=r.theta;state.controlLimited=r.controlLimited;
      if(r.fraction<1){v.pos.x=r.tractor.x;v.pos.z=r.tractor.z;v.heading=r.tractor.heading;v.vel=0;v.mesh.position.copy(v.pos);v.mesh.rotation.y=v.heading;}
      tr.pose=r.trailer;
      // Child transform expressed in tractor frame; this keeps remove(v) and rendering ownership together.
      placeTrailer(v,tr);
      setParked(tr.mesh,!v.mounted);
      state.ribbon=v.vel<0?predictTrailerPath({tractor:r.tractor,trailer:r.trailer},{speed:v.vel,yawRate:-v.feel.yawRate,turn:0}):null;
    }else {state.solverError=r.code;v.vel=0;}
  }
  state.previous={x:v.pos.x,z:v.pos.z,heading:v.heading};
  state.onAfter?.(v,dt);
}
function bump(speed){this.transport.lastImpact=speed;this.transport.onBump?.(speed);}

/** installTransportVehicles({acquireVehicleTemplate,registerVehicleTemplate,unregisterVehicleTemplate,spawn,profile}) -> frozen control port.
 * I1 calls only after v2 opt-in. No widened legacy createVehicles return and no boot import.
 * spawn(visualKind,x,z,heading,{tier,jobColour,livery}) registers three canonical wire kinds only.
 * attachTrailer(v,{heading}) takes the initial trailer heading; thereafter only v2after moves it.
 * release() returns registrations only. dispose(v) remains the vehicle owner's
 * geometry operation; shared kit materials are always borrowed.
 */
export const installTransportVehicles = vehiclesApi => {
  const leased=typeof vehiclesApi?.acquireVehicleTemplate==='function';
  if((!leased&&typeof vehiclesApi?.registerVehicleTemplate!=='function')||typeof vehiclesApi?.spawn!=='function')throw new TypeError('acquireVehicleTemplate or registerVehicleTemplate, and spawn API required');
  const profile=profileOf(vehiclesApi.profile),registered=[],releases=[];
  const registrationLifetime=leased?'lease':typeof vehiclesApi.unregisterVehicleTemplate==='function'?'identity-unregister':'borrowed';
  let released=false;
  function release(){
    if(released)return;released=true;
    const errors=[];
    for(const relinquish of releases.splice(0).reverse())try{relinquish();}catch(error){errors.push(error);}
    if(errors.length)throw new AggregateError(errors,'Transport vehicle registration release failed');
  }
  try{for(const kind of ['ba_gac','small_truck','container_tractor']){
    const row=rowOf(kind),h=row.handling;
    const template=Object.freeze({maker:()=>{
      const mesh=makeMesh(kind,profile,{}),s=row.sockets.driver.seat;
      return {mesh,visualKind:kind,seatX:s[0],seatY:s[1],seatZ:s[2],transport:{previous:null,trailer:null,theta:0,guard:false,loaded:false,lastImpact:0}};
    },v2kind:kind,feel:'car',v2after:after,v2onBump:bump,speed:SPEED[kind],accel:ACCEL[kind],brake:h.brake,rev:DATA.defaults.driving.reverseSpeedMs,wb:row.dims.wheelbase,
      steer:Math.atan(row.dims.wheelbase/h.turnRadiusM),yawCap:SPEED[kind]/h.turnRadiusM,land:true,r:row.dims.W/2,loadedSpeedMul:h.loadedSpeedMul,nameKey:kind==='ba_gac'?'vMotorbike':'vCar'});
    if(leased){
      const lease=vehiclesApi.acquireVehicleTemplate(kind,template);
      if(!lease)throw new Error('Vehicle template already registered: '+kind);
      releases.push(()=>lease.release());
    }else{
      if(!vehiclesApi.registerVehicleTemplate(kind,template))throw new Error('Vehicle template already registered: '+kind);
      if(registrationLifetime==='identity-unregister')releases.push(()=>vehiclesApi.unregisterVehicleTemplate(kind,template));
    }
    registered.push(kind);
  }}catch(error){
    try{release();}catch(cleanup){throw new AggregateError([error,...cleanup.errors],'Transport vehicle installation failed',{cause:error});}
    throw error;
  }
  const api={
    registered:Object.freeze(registered),profile,registrationLifetime,
    limitations:Object.freeze(registrationLifetime==='borrowed'?['registry_has_no_release']:[]),release,
    spawn(kind,x,z,heading=0,options={}){
      if(released)throw new Error('Transport vehicle installer released');
      rowOf(kind);if(kind==='skeletal_trailer_40')throw new RangeError('Trailer is attached, not powered');
      if(![x,z,heading].every(finite))throw new RangeError('Finite spawn pose required');
      const v=vehiclesApi.spawn(canonical(kind),x,z,heading);if(!v)return null;
      if(kind!==v.visualKind||options.tier||options.jobColour){
        const old=v.mesh.geometry;old.dispose();v.mesh.geometry=instanceGeometry(kind,profile,options);ownInstanceBuffers(v.mesh);
        v.mesh.setColorAt(0,new THREE.Color(jobColours(kind,options.jobColour).a));v.mesh.instanceColor.needsUpdate=true;
      }
      v.visualKind=kind;v.transport.previous={x,z,heading};v.transport.baseSpeed=v.speed;v.tier=options.tier??0;
      if(options.livery!=null)applyLivery(v,options.livery);
      return v;
    },
    setLoaded(v,loaded){if(!v?.transport)return false;v.transport.baseSpeed??=SPEED[v.type];v.transport.loaded=!!loaded;v.speed=v.transport.baseSpeed*(loaded?v.loadedSpeedMul:1);return true;},
    attachTrailer(v,{heading=v?.heading}={}){
      if(v?.type!=='container_tractor'||!v.transport||!finite(heading)||Math.abs(wrap(v.heading-heading))>85*Math.PI/180)return false;
      detachedTrailer(v);const h=v.heading,pose=Object.freeze({x:v.pos.x-1.5*Math.sin(h),z:v.pos.z-1.5*Math.cos(h),heading:wrap(heading)}),mesh=makeMesh('skeletal_trailer_40',profile,{});
      v.mesh.add(mesh);v.transport.trailer={mesh,pose};placeTrailer(v,v.transport.trailer);v.transport.previous={x:v.pos.x,z:v.pos.z,heading:v.heading};v.transport.theta=wrap(v.heading-heading);return true;
    },
    detachTrailer:detachedTrailer,
    observe(v,{onBump,onAfter}={}){if(!v?.transport)return false;v.transport.onBump=onBump;v.transport.onAfter=onAfter;return true;},
    dispose(v){if(!v?.transport)return false;detachedTrailer(v);v.mesh.geometry.dispose();v.mesh.removeFromParent();v.transport.onAfter=v.transport.onBump=null;return true;},
  };
  return Object.freeze(api);
};
