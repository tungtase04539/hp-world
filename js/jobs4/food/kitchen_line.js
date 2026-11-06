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

export function buildStationDressing(input) {
  const {stationId,lookTable,profile,anchor={}}=input||{};
  const station=lookTable?.stations?.[stationId];
  if(!station||!Array.isArray(station.workRect)||station.workRect.length!==2||!station.workRect.every(n=>Number.isFinite(n)&&n>0)||!Number.isFinite(station.surfaceH)||!Array.isArray(station.dynamic)||!lookTable.cookware||!lookTable.vessels||!lookTable.materials?.colours||!lookTable.tokens||!FOOD_PROFILES.includes(profile)||!anchor||!['x','y','z','yaw'].every(k=>anchor[k]===undefined||Number.isFinite(anchor[k]))||station.dynamic.some(id=>!lookTable.cookware[id]&&!lookTable.vessels[id]))return foodError('invalid_station_dressing');
  const b={metal:foodBatch(),matte:foodBatch()},n=foodSegments(profile);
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
