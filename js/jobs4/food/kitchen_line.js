import * as THREE from 'three';
import { FOOD_PROFILES, foodSegments, foodBatch, foodColour, ownFoodObject, foodError } from './servings.js';

// D5 local module: x along the wall; positive z faces the cook. No placement,
// shell, collider or room light is installed by this builder.
const segments=Object.freeze([
  {id:'rua',x:[0,0.8],stand:[0.4,1.15]},
  {id:'nhat_rau',x:[0.8,1.4],stand:[1.1,1.15]},
  {id:'so_che',x:[1.4,2.6],stand:[2,1.15]},
  {id:'bep_nau',x:[2.6,3.8],stand:[3.2,1.15]},
  {id:'bay_mon',x:[3.8,4.8],stand:[4.3,1.15]}
].map(s=>Object.freeze({...s,x:Object.freeze(s.x),stand:Object.freeze(s.stand)})));

function transform(object,anchor={}) {
  const {x=0,y=0,z=0,yaw=0}=anchor;
  if(![x,y,z,yaw].every(Number.isFinite))return false;
  object.position.set(x,y,z);object.rotation.y=yaw;return true;
}
function finishClasses(batches,profile,anchor,extra={}) {
  const object=new THREE.Group(),geometries=[],materials=[];
  for(const [kind,batch] of Object.entries(batches)){
    const geometry=batch.finish();
    if(!geometry.attributes.position.count){geometry.dispose();continue;}
    const material=kind==='emit'?new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}):kind==='metal'?new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.42,metalness:0.55,envMapIntensity:0.35}):kind==='wood'?new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.72}):new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);mesh.name='food-class:'+kind;object.add(mesh);geometries.push(geometry);materials.push(material);
  }
  transform(object,anchor);
  return ownFoodObject(object,{geometries,materials,textures:[]},{profile,...extra});
}

export function buildKitchenLine(input) {
  const {profile,anchor={}}=input||{};
  if(!FOOD_PROFILES.includes(profile)||!anchor||!['x','y','z','yaw'].every(k=>anchor[k]===undefined||Number.isFinite(anchor[k])))return foodError('invalid_kitchen_line');
  const b={metal:foodBatch(),wood:foodBatch(),matte:foodBatch(),emit:foodBatch()},n=foodSegments(profile);
  b.metal.box([4.8,0.035,0.7],[2.4,0.8325,0.35],'#C9CED1');
  b.wood.box([4.76,0.68,0.58],[2.4,0.46,0.35],'#9A6A42');
  for(const segment of segments){
    const w=segment.x[1]-segment.x[0],x=(segment.x[0]+segment.x[1])/2;
    b.wood.box([w-0.025,0.60,0.015],[x,0.45,0.65],'#9A6A42');
    b.metal.box([0.10,0.012,0.016],[x+w*0.3,0.67,0.664],'#BFC4C6');
  }
  for(const x of [0.06,1.4,2.6,3.8,4.74])for(const z of [0.08,0.62])b.metal.box([0.035,0.12,0.035],[x,0.06,z],'#A7AEB2');
  b.matte.box([4.8,0.6,0.016],[2.4,1.15,0.016],'#F4F1EA');
  // Tile joints are geometry within the matte batch, never extra calls.
  const tilePitch=profile==='T0'?0.4:profile==='T1'?0.2:0.1;
  for(let x=tilePitch;x<4.8;x+=tilePitch)b.matte.box([0.002,0.6,0.001],[x,1.15,0.025],'#C9CED1');
  for(let y=0.85+tilePitch;y<1.45;y+=tilePitch)b.matte.box([4.8,0.002,0.001],[2.4,y,0.025],'#C9CED1');
  b.metal.box([4.8,0.025,0.25],[2.4,1.6,0.14],'#C9CED1');
  b.emit.box([0.96,0.012,0.018],[4.3,1.584,0.24],'#FFD9A0');
  // Rửa basin rim and hollow interior.
  b.metal.box([0.60,0.018,0.45],[0.4,0.86,0.35],'#8FA7A4');
  for(const x of [0.10,0.70])b.metal.box([0.015,0.022,0.45],[x,0.871,0.35],'#DDE3E3');
  for(const z of [0.125,0.575])b.metal.box([0.60,0.022,0.015],[0.4,0.871,z],'#DDE3E3');
  b.metal.box([0.025,0.24,0.025],[0.4,0.98,0.10],'#BFC4C6');b.metal.box([0.025,0.025,0.18],[0.4,1.09,0.18],'#BFC4C6');
  b.matte.blob([0.12,0.035,0.12],[1.1,0.887,0.35],'#D2B072',Math.min(n,10));
  for(let j=0;j<(profile==='T0'?2:5);j++)b.matte.blob([0.04,0.006,0.017],[1.06+j*0.018,0.92,0.35+(j%2)*0.03],'#5E9A44',6);
  b.wood.add(new THREE.CylinderGeometry(0.18,0.18,0.05,n),'#C99A66',[1.9,0.876,0.35]);
  b.metal.box([0.19,0.006,0.04],[2.0,0.907,0.35],'#C9CED1');b.wood.box([0.10,0.015,0.025],[2.14,0.91,0.35],'#5E3B26');
  b.matte.box([0.7,0.12,0.4],[3.2,0.91,0.35],'#2B2B2B');
  for(const x of [3.0,3.4])b.metal.add(new THREE.TorusGeometry(0.11,0.012,4,Math.min(n,10)),'#2B2B2B',[x,0.98,0.35],[1,1,1],[Math.PI/2,0,0]);
  b.metal.add(new THREE.CylinderGeometry(0.18,0.13,0.10,n,1,true),'#2B2B2B',[3.0,1.03,0.35]);
  b.metal.add(new THREE.CylinderGeometry(0.20,0.20,0.36,n,1,true),'#BFC4C6',[3.4,1.16,0.35]);
  b.matte.disc(0.188,1.335,'#C9B88A',n,3.4,0.35);
  // Keep the pass at the D5 0.85m work plane; a raised plate would hide
  // servings placed by the station contract on that same plane.
  b.metal.box([1,0.018,0.3],[4.3,0.844,0.32],'#C9CED1');
  b.metal.blob([0.04,0.018,0.04],[4.64,0.87,0.56],'#C9CED1',Math.min(n,10));
  return finishClasses(b,profile,anchor,{segments,clearFront:Object.freeze({x:0,z:0.7,width:4.8,depth:1.2}),dims:Object.freeze({w:4.8,d:0.7,h:0.85,splash:0.6,shelfAt:1.6})});
}

const PHIN_PLACES={phin_set:[-0.24,0.12],kettle_gooseneck:[-0.43,-0.05],coffee_tin:[-0.23,-0.14],milk_tin:[-0.085,-0.14],fresh_milk_jug:[0.43,-0.14],whisk_bowl:[0.20,-0.14],'vs.ly_thap':[0.18,0.125],'vs.ly_cao':[0.30,0.125],ice_box:[0.49,0.12]};
function phinDressing(b,station,look,n) {
  const trayH=0.008,y=station.surfaceH+trayH,[w,d]=station.workRect;
  // The removable tray rests on the host counter; props and the live serving
  // share its top. Avoid a coplanar face with the host's existing work surface.
  b.matte.box([w,trayH,d],[0,y-trayH/2,0],'#C99A66');
  b.matte.box([w,0.004,0.012],[0,y-0.002,d/2-0.006],'#9A6A42');
  const cup=(batch,x,z,r,h,colour)=>{
    // Complete exterior, rim, inner wall and bottom: no culled back-face wedges.
    const points=[[0,0],[r*0.76,0],[r,h],[r*0.90,h],[r*0.66,0.005],[0,0.005]].map(p=>new THREE.Vector2(...p));
    batch.add(new THREE.LatheGeometry(points,n),colour,[x,y,z]);
  };
  const cylinder=(batch,x,z,r,h,colour,base=y)=>batch.add(new THREE.CylinderGeometry(r,r,h,n),colour,[x,base+h/2,z]);
  const tube=(a,c,r)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...c),delta=to.clone().sub(from);
    const rotation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));
    b.metal.add(new THREE.CylinderGeometry(r,r,delta.length(),6,1,true),'#C9CED1',from.add(to).multiplyScalar(0.5).toArray(),[1,1,1],[rotation.x,rotation.y,rotation.z]);
  };
  const places=PHIN_PLACES;
  for(const id of station.dynamic){
    const prop=look.cookware[id]||look.vessels[id],dims=prop.dims||{},[x,z]=places[id],r=(dims.dia||0.14)/2,h=dims.h||0.025;
    const colour=foodColour(prop.colour||prop.colours?.[0],look);
    // Contact patches stay on the tray, in the existing matte batch.
    b.matte.disc(r*0.87,y+0.0003,'#9A6A42',n,x,z);
    if(id==='phin_set'){
      cylinder(b.metal,x,z,r*1.28,0.004,colour);
      cylinder(b.metal,x,z,r*0.95,h-0.008,colour,y+0.004);
      cylinder(b.metal,x,z,r*1.05,0.004,'#C9CED1',y+h-0.004);
      cylinder(b.matte,x,z,0.008,0.008,'#5E3B26',y+h);
    }else if(id==='kettle_gooseneck'){
      cup(b.metal,x,z,r,h,colour);
      cylinder(b.metal,x,z,r*0.91,0.006,'#BFC4C6',y+h);
      cylinder(b.matte,x,z,0.012,0.012,'#5E3B26',y+h);
      const points=[[x-r*0.72,y+h*0.30,z],[x-r*1.55,y+h*0.52,z],[x-r*1.70,y+h*0.84,z],[x-r*2.20,y+h*0.96,z]];
      for(let j=0;j<points.length-1;j++)tube(points[j],points[j+1],0.006);
      b.metal.add(new THREE.TorusGeometry(0.035,0.006,3,Math.min(n,12)),colour,[x+r+0.02,y+h*0.53,z],[0.8,1,1]);
    }else if(id==='coffee_tin'||id==='milk_tin'){
      cylinder(b.matte,x,z,r,h,colour);
      cylinder(b.metal,x,z,r*1.02,0.006,'#BFC4C6',y+h);
    }else if(id==='ice_box'){
      b.matte.box([0.14,h,0.08],[x,y+h/2,z],'#FFF6E6');
      b.matte.box([0.128,0.003,0.068],[x,y+h+0.0015,z],'#9FC3C8');
      for(const offset of [-0.036,0,0.036])b.matte.box([0.024,0.014,0.025],[x+offset,y+h+0.010,z],'#DDEFF2',[0,offset*6,0]);
    }else{
      const glass=id.startsWith('vs.ly_'),batch=glass?b.matte:b.metal;
      cup(batch,x,z,r,h,glass?'#B8D0D0':colour);
      if(id==='fresh_milk_jug'){
        b.matte.disc(r*0.8,y+h*0.74,'#FFF6E6',n,x,z);
        b.metal.add(new THREE.TorusGeometry(0.025,0.004,3,Math.min(n,12)),colour,[x+r+0.014,y+h*0.53,z],[0.8,1,1]);
      }
      if(id==='whisk_bowl')b.matte.disc(r*0.72,y+h*0.65,'#FFF6E6',n,x,z);
    }
  }
  return trayH;
}

export function buildStationDressing(input) {
  const {stationId,lookTable,profile,anchor={}}=input||{};
  const station=lookTable?.stations?.[stationId];
  if(!station||!Array.isArray(station.workRect)||station.workRect.length!==2||!station.workRect.every(n=>Number.isFinite(n)&&n>0)||!Number.isFinite(station.surfaceH)||!Array.isArray(station.dynamic)||!lookTable.cookware||!lookTable.vessels||!lookTable.materials?.colours||!lookTable.tokens||!FOOD_PROFILES.includes(profile)||!anchor||!['x','y','z','yaw'].every(k=>anchor[k]===undefined||Number.isFinite(anchor[k]))||station.dynamic.some(id=>!lookTable.cookware[id]&&!lookTable.vessels[id])||(stationId==='pha_phin'&&station.dynamic.some(id=>!Object.hasOwn(PHIN_PLACES,id))))return foodError('invalid_station_dressing');
  const b={metal:foodBatch(),matte:foodBatch()},n=foodSegments(profile);
  if(stationId==='pha_phin'){
    const surfaceOffset=phinDressing(b,station,lookTable,n);
    return finishClasses(b,profile,anchor,{stationId,surfaceOffset});
  }
  const count=station.dynamic.length,cols=Math.ceil(Math.sqrt(count*station.workRect[0]/station.workRect[1])),rows=Math.ceil(count/cols);
  const cw=station.workRect[0]/cols,cd=station.workRect[1]/rows;
  for(const [i,id] of station.dynamic.entries()){
    const prop=lookTable.cookware[id]||lookTable.vessels[id],d=prop.dims||{};
    const w=d.w||d.dia||d.l||0.14,depth=d.d||d.dia||0.08,h=d.h||0.025;
    const scale=id==='crab_pot'?1:Math.min(1,cw*0.84/w,cd*0.84/depth),x=id==='crab_pot'?0:id==='ladle'&&stationId==='noi_rieu'?0.33:(i%cols-(cols-1)/2)*cw,z=id==='crab_pot'?0:(Math.floor(i/cols)-(rows-1)/2)*cd,y=station.surfaceH-(id==='crab_pot'?h*scale:0);
    const colour=foodColour(prop.colour||prop.colours?.[0]||'m.inox',lookTable),batch=(prop.colour||'').startsWith('m.')?b.metal:b.matte;
    if(d.dia){
      batch.add(new THREE.CylinderGeometry(d.dia/2,d.dia*0.40,h,n,1,true),colour,[x,y+h*scale/2,z],[scale,scale,scale]);
      batch.disc(d.dia/2*scale*0.90,y+0.004,prop.fill?foodColour(prop.fill,lookTable):'#8E8B84',n,x,z);
    }else batch.box([w*scale,h*scale,depth*scale],[x,y+h*scale/2,z],colour);
    if(id==='charcoal_trough'){
      for(let j=0;j<8;j++)b.matte.box([0.075,0.015,0.025],[x+(j-3.5)*w*scale/8,y+h*scale+0.012,z],lookTable.tokens['fd.bm_vang']);
    }
  }
  return finishClasses(b,profile,anchor,{stationId});
}

// Static frame plus food must leave the D3 25% room reserve for actors. The
// independently supplied actor usage is also included in the actual total.
export function checkFoodBudget(input) {
  const {look,profile,delta,base={calls:0,triangles:0},actors={calls:0,triangles:0}}=input||{};
  const room=look?.budgets?.room?.[profile],limits=look?.budgets?.interior;
  if(!FOOD_PROFILES.includes(profile)||!room||!limits||!delta||!base||!actors)return foodError('invalid_budget');
  const values={calls:delta.calls,triangles:delta.triangles,textureBytes:delta.textureBytes??0,particles:delta.particles??0,lights:delta.lights??0};
  const keys=Object.keys(values);
  if(![...Object.values(values),base.calls,base.triangles,actors.calls,actors.triangles].every(n=>Number.isFinite(n)&&n>=0))return foodError('invalid_budget');
  const cap={calls:limits.calls[profile],triangles:limits.tris[profile],textureBytes:limits.texMiB[profile]*1024*1024,particles:limits.particles[profile],lights:limits.lights[profile]};
  if(![...Object.values(cap),room.calls,room.triangles,look.budgets.roomDesignTarget].every(n=>Number.isFinite(n)&&n>=0)||look.budgets.roomDesignTarget>1)return foodError('invalid_budget');
  const failures=keys.filter(k=>values[k]>cap[k]).map(k=>'delta_'+k);
  for(const k of ['calls','triangles']){
    if(base[k]+values[k]>Math.floor(room[k]*look.budgets.roomDesignTarget))failures.push('actor_headroom_'+k);
    if(base[k]+actors[k]+values[k]>room[k])failures.push('room_'+k);
  }
  return Object.freeze({ok:failures.length===0,code:failures.length?'food_budget_exceeded':null,failures:Object.freeze(failures),delta:Object.freeze(values),limit:Object.freeze(cap),
    total:Object.freeze({calls:base.calls+actors.calls+values.calls,triangles:base.triangles+actors.triangles+values.triangles}),room,actorReserve:Object.freeze({calls:room.calls-Math.floor(room.calls*look.budgets.roomDesignTarget),triangles:room.triangles-Math.floor(room.triangles*look.budgets.roomDesignTarget)})});
}
