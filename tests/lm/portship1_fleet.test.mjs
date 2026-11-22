await import('../net/register.mjs');
const { default:test }=await import('node:test');
const { default:assert }=await import('node:assert/strict');
const { readFileSync }=await import('node:fs');
const { createHash }=await import('node:crypto');
const THREE=await import('three');
const { groundHeightNoDeck:ground, waterLevelAt:level, BRIDGE_WAYS }=await import('../../js/terrain.js');
const { PLAY_RADIUS }=await import('../../js/shared/constants.js');
const { segDist }=await import('../../js/shared/move.js');
const { PORT_FLEET, SHIP_TYPES, FLEET_SECTORS, hullParts, hullRing, shipPoint, berthDepth, QUAY_CRANES, BEN_BINH_PASSAGE }=await import('../../js/lm/port_fleet_layout.js');
const { makeShipPaint, TILE }=await import('../../js/lm/port_fleet_paint.js');
const { shipBuilder, drawPortShip, finishShipBatch }=await import('../../js/lm/port_ship_kit.js');
const { buildPortFleet }=await import('../../js/lm/port_fleet.js');
const { beforePortFleet }=await import('../../tools/qa/portship1/world_delta.mjs');
const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const rings=PORT_FLEET.flatMap(s=>hullParts(s).map(p=>({s,r:hullRing(s,p,1.85)})));
function distanceToRing([x,z],ring){
  let inside=false,dist=Infinity;
  for(let j=0;j<ring.length;j++){
    const [ax,az]=ring[j],[bx,bz]=ring[(j+1)%ring.length];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    dist=Math.min(dist,segDist(x,z,ax,az,bx,bz));
  }
  return inside?-dist:dist;
}
function sampleLine(a,b,visit){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5);
  for(let i=0;i<=n;i++)visit([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);
}

test('berths fit the navigable depth, play disc, bridge, ferry crossing and Bến Bính fairway',t=>{
  assert.equal(Object.keys(SHIP_TYPES).length,7);
  assert.equal(PORT_FLEET.length,35);
  assert.equal(PORT_FLEET.filter(s=>s.length>=100).length,11);
  assert.equal(PORT_FLEET.filter(s=>s.length<100).length,24);
  assert.equal(PORT_FLEET.filter(s=>s.type==='fishing').length,5);
  const names=JSON.parse(read('content/v2/ui/port_ship_names.json'));
  assert.deepEqual(Object.keys(names),PORT_FLEET.map(s=>s.id));
  assert.equal(new Set(Object.values(names)).size,PORT_FLEET.length);
  assert.ok(TILE.name+PORT_FLEET.length-1<TILE.red,'name tiles clear the navigation lamps');
  assert.deepEqual(PORT_FLEET.filter(s=>s.atQuay).map(s=>s.id),['C01','C02','C03','C31','C32']);
  const keel=Math.min(...PORT_FLEET.map(s=>berthDepth(s,ground,level)));
  assert.ok(keel>=.44,'clearance under the keel');
  const outerRadius=Math.max(...rings.flatMap(({r})=>r.map(p=>Math.hypot(...p))));
  assert.ok(outerRadius<PLAY_RADIUS,'all padded hulls inside the play radius');
  for(const [x,z] of QUAY_CRANES)assert.ok(ground(x,z)>1.8);
  const ferry=JSON.parse(read('content/v2/transit.json')).ferry.route;
  function routeClearance(path){
    let closest=Infinity;
    for(let i=1;i<path.length;i++)sampleLine(path[i-1],path[i],p=>{
      for(const {r} of rings)closest=Math.min(closest,distanceToRing(p,r));
    });
    return closest;
  }
  const crossing=routeClearance(ferry), channel=routeClearance(BEN_BINH_PASSAGE);
  assert.ok(crossing>8 && channel>8,'scheduled ferry and player route clear of the fleet');
  const bridgeSegments=BRIDGE_WAYS.filter(w=>w.kind==='span'||w.kind==='ramp').flatMap(w=>
    w.pts.slice(1).map(([x,z],i)=>[w.pts[i][0],w.pts[i][1],x,z,w.w/2]));
  let bridge=Infinity,between=Infinity;
  for(const {s,r} of rings)for(let i=0;i<r.length;i++)sampleLine(r[i],r[(i+1)%r.length],p=>{
    for(const [ax,az,bx,bz,halfWidth] of bridgeSegments)bridge=Math.min(bridge,segDist(...p,ax,az,bx,bz)-halfWidth);
    for(const other of rings)if(s!==other.s)between=Math.min(between,distanceToRing(p,other.r));
  });
  assert.ok(bridge>8 && between>2,'clearance from the bridge and between vessels');
  t.diagnostic('Metres '+JSON.stringify({keel,radius:outerRadius,bridge,crossing,channel,between}));
});
test('all seven meshes have both sidelights, a high masthead, a separate white stern light and night glazing',()=>{
  const night={value:0},paint=makeShipPaint(3,night);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <uv_vertex>',fragmentShader:'#include <common>\n#include <emissivemap_fragment>'};
  paint.onBeforeCompile(shader);assert.equal(shader.uniforms.portNight,night);
  assert.ok(paint.emissiveMap.isCanvasTexture && paint.map.isCanvasTexture);
  for(const type of Object.keys(SHIP_TYPES)){
    const s=PORT_FLEET.find(s=>s.type===type);
    for(const detail of [0,1,2]){
      const b=shipBuilder(paint);drawPortShip(b,s,detail);const m=finishShipBatch(b,paint,'sample');
      const p=m.geometry.attributes.position,uv=m.geometry.attributes.uv;
      const lenses=new Map();
      for(let j=0;j<uv.count;j++){
        const tile=Math.floor(uv.getX(j)*4)+4*Math.floor((1-uv.getY(j))*16);
        if(!lenses.has(tile))lenses.set(tile,[]);
        lenses.get(tile).push([p.getX(j),p.getY(j),p.getZ(j)]);
      }
      assert.ok(lenses.get(TILE.red).every(p=>p[2]<0),type+' port');
      assert.ok(lenses.get(TILE.green).every(p=>p[2]>0),type+' starboard');
      const white=lenses.get(TILE.white);
      assert.ok(white.some(p=>p[0]<-.43*s.length),type+' stern');
      assert.ok(white.some(p=>p[1]>Math.max(...lenses.get(TILE.red).map(p=>p[1]))+2),type+' mast');
      assert.ok(lenses.has(TILE.glass)||lenses.has(TILE.cabin),type+' windows');
      if(detail)assert.ok(lenses.has(TILE.name+s.index),type+' hull lettering');
      m.geometry.computeBoundingBox();const bounds=m.geometry.boundingBox;
      assert.ok(bounds.min.y<0 && bounds.max.y>s.freeboard && bounds.max.x-bounds.min.x>=s.length-.001);
      m.geometry.dispose();
    }
  }
});
test('near and silhouette batches share one material and obey the full-field call budgets',()=>{
  for(const tier of [1,3]){
    const col=[],scene=new THREE.Scene();
    const fleet=buildPortFleet(scene,{tier,ground,level,night:{value:0},solid:(r,key)=>col.push({r,key})});
    assert.equal(col.filter(c=>c.key.startsWith('port_ship_')).length,rings.length);
    assert.equal(new Set(fleet.children.map(m=>m.material)).size,1);
    assert.equal(col.filter(c=>c.key==='port_quay_foot').length,4*QUAY_CRANES.length);
    const crane=fleet.getObjectByName('port_quay_cranes');
    assert.ok(crane.isInstancedMesh);
    assert.equal(crane.count,5);
    const sectors=fleet.children.filter(m=>m.userData.farHide);
    const near=sectors.filter(m=>!m.userData.farHide.far),far=sectors.filter(m=>m.userData.farHide.far);
    assert.equal(near.length,5);assert.equal(far.length,near.length);
    assert.equal(near.length,FLEET_SECTORS.length);
    const calls=1+near.reduce((n,m,i)=>n+1+Number(m.castShadow||far[i].castShadow),0);
    assert.ok(calls<=(tier===3?30:10));
    assert.ok(calls-4<=(tier===3?10:5),'increment over the original four sector draws');
    for(let i=0;i<near.length;i++){
      assert.equal(near[i].userData.farHide.r,far[i].userData.farHide.r);
      assert.ok(far[i].geometry.index.count<near[i].geometry.index.count*.5);
      assert.ok(near[i].userData.noMerge && far[i].userData.noMerge);
    }
    const dry=buildPortFleet(new THREE.Scene(),{tier,ground:()=>2,level,night:{value:0},solid:(_r,key)=>assert.ok(!key.startsWith('port_ship_'))});
    assert.ok(dry.children.length<fleet.children.length);
  }
});
test('the production boat stops at every port hull and can sail the full Bến Bính passage',async()=>{
  const {fullWorld}=await import('../../tools/qa/centralstrip/world_fixture.mjs');
  const {createVehicles}=await import('../../js/vehicles.js');
  const {log,info,warn}=console;let f;
  try{console.log=console.info=console.warn=()=>{};f=await fullWorld();}
  finally{Object.assign(console,{log,info,warn});}
  const {world}=f, start=world.vehicleSpawns.find(v=>v.type==='boat');
  assert.deepEqual([start.x,start.z],[-24,-1019]);
  const rig=createVehicles(new THREE.Scene(),ground,ground,[start],(p,r)=>world.resolveCollisions(p,r),{playRadius:PLAY_RADIUS});
  const boat=rig.vehicles[0];boat.mounted=true;
  function launch(x,z,heading){boat.pos.set(x,0,z);boat.heading=heading;boat.vel=boat.speed;}
  function drive(n){for(let j=0;j<n;j++)rig.update(boat,1/30,1,0,j/30);}
  assert.deepEqual(BEN_BINH_PASSAGE[0],[start.x,start.z]);
  launch(start.x,start.z,Math.PI);
  let tick=0;
  for(const [x,z] of BEN_BINH_PASSAGE.slice(1)){
    const distance=()=>Math.hypot(x-boat.pos.x,z-boat.pos.z);
    const limit=tick+Math.ceil(30*distance()/boat.speed)+600;
    while(distance()>3 && tick<limit){
      const aim=Math.atan2(x-boat.pos.x,z-boat.pos.z)-boat.heading;
      const turn=Math.max(-1,Math.min(1,-2*Math.atan2(Math.sin(aim),Math.cos(aim))));
      rig.update(boat,1/30,1,turn,tick++/30);
    }
    assert.ok(distance()<=3,'boat could not reach waypoint '+x+', '+z);
  }
  for(const s of PORT_FLEET){
    // Come in from open water. Both the broadside and the bow must stop the production sub-stepped boat.
    const side=Math.cos(s.yaw)>0?-1:1;
    for(const [lx,lz,yaw] of [[0,side*(s.beam/2+8),s.yaw+(side>0?Math.PI:0)],[s.length/2+8,0,s.yaw-Math.PI/2]]){
      const [x,z]=shipPoint(s,lx,lz);launch(x,z,yaw);drive(120);
      const p=[boat.pos.x,boat.pos.z],dist=Math.min(...hullParts(s).map(part=>distanceToRing(p,hullRing(s,part))));
      assert.ok(dist>=3.36 && dist<5.6,s.id+' reached fender; distance '+dist);
      assert.ok(Math.abs(boat.vel)<.5,s.id+' boat slowed');
    }
  }
});
test('replacing the two obsolete cargo placements preserves the original offshore ship and its orbit',()=>{
  const src=read('js/world.js'),old=beforePortFleet(src);
  const ships=old.slice(old.indexOf('  // ---------- Tàu thủy ----------'),old.indexOf('  // ---------- Bến tàu (tự dò bờ) ----------'));
  assert.equal(createHash('sha256').update(ships).digest('hex'),'736a20861956b76fbed37625b6a29dbe077ef52e713ab2c061d05dcc23089253');
  assert.throws(()=>beforePortFleet(src.replace('solid: lmSolid','solid: null')));
  assert.equal(read('js/main.js').split('\n').length-1,1798);
});
