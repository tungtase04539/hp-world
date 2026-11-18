await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const F=await import('../tools/qa/centralstrip/fixture.mjs');
const strip=await F.production('js/lm/centralstrip.js');
const plan=strip.centralstripPlan(),park=plan.park;
const present=()=>assert.ok(park,'PARK1: the mapped rear park must have a furnishing plan');
const inside=(x,z,P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};

test('PARK1 owns the existing park west of the exhibition footprint, not its forecourt',async()=>{
 present();
 assert.deepEqual(park.ring,[[-368,162],[-314,151],[-301,207],[-355,218]]);
 assert.ok(inside(-334,185,park.ring));assert.ok(!inside(-270,175,park.ring));
 const {LM_POLY}=await F.production('js/landmark_polys.js');
 for(const [x,z]of park.ring)assert.ok(!inside(x,z,LM_POLY.trienlam));
 assert.equal(park.lawns.length,4);assert.equal(park.shrubs.length,4);
 assert.ok(park.width>54&&park.width<56&&park.depth>57&&park.depth<59);
});

test('PARK1 keeps substantial shade and open routes at both quality tiers',()=>{
 present();assert.equal(park.trees.length,12);
 for(const t of park.trees){assert.ok(inside(t.x,t.z,park.ring));assert.ok(['phuong','xacu'].includes(t.kind));assert.ok(t.o.h>=15&&t.o.r>=7.5);assert.equal(t.o.full,1);}
 const queued=[],colliders=[];
 strip.queueStripTrees(plan,{trunkNear:()=>false,plant:(kind,x,z,o)=>queued.push({kind,x,z,o})},(x,z,r)=>colliders.push({x,z,r}));
 assert.equal(queued.filter(t=>t.o.src===1911).length,12);
 for(const t of park.trees)assert.equal(strip.stripDropPlant(plan,t.x,t.z),false,'new exact tree survives installation');
 assert.equal(strip.stripDropPlant(plan,-351.2517,179.2381),true,'replace the old small interior tree');
 assert.equal(strip.stripDropPlant(plan,-362.107,152.2302),false,'retain the street tree outside the parcel');
 assert.ok(colliders.every(c=>c.r<=.55));
 assert.deepEqual(park.entries.map(e=>e.roadId),[37859174,37859884,174415360]);
 assert.ok(park.paths.every(p=>p.width>=4));
});

test('PARK1 static surfaces conserve terrain area; furniture has thin solids and shared night globes',async()=>{
 present();
 const T=await F.production('lib/three.module.js'),scene=new T.Scene();
 const ground=new T.Mesh(new T.PlaneGeometry(200,200,20,20).rotateX(-Math.PI/2).translate(-340,2,180),new T.MeshLambertMaterial());
 ground.name='ground_lake';scene.add(ground);
 const LG=new T.MeshLambertMaterial({color:0xffffff}),world={sharedMats:{lampGlow:LG}},colliders=[];
 strip.buildCentralStrip(scene,{world,plan,groundHeightNoDeck:()=>2,addCollider:(x,z,r)=>colliders.push({x,z,r}),v2:false});
 const p=world.trienlamPark;assert.ok(p);assert.equal(p.lamps.length,10);assert.equal(p.benches,6);assert.equal(p.bins,3);
 assert.ok(p.solids.every(c=>c.r<=.31),'no broad park/building collision disc');
 assert.equal(p.addedUpdaters,0);assert.equal(p.addedDynamicLights,0);
 const globes=scene.getObjectByName('park1_globes');assert.ok(globes);assert.equal(globes.material,LG);assert.equal(globes.isInstancedMesh,undefined,'existing night registry reads non-instanced lamp geometry');
 const body=scene.getObjectByName('park1_stucco').geometry;body.computeBoundingBox();
 assert.ok(Math.abs(body.boundingBox.min.y-2)<1e-5,'furniture starts on terrain, without a second frame-height offset');
 assert.ok(body.boundingBox.max.y<6,'post arms meet the globes at their authored height');
 const area=g=>{const P=g.attributes.position,I=g.index?.array||Array.from({length:P.count},(_,i)=>i);let n=0;for(let i=0;i<I.length;i+=3){const a=new T.Vector3().fromBufferAttribute(P,I[i]),b=new T.Vector3().fromBufferAttribute(P,I[i+1]),c=new T.Vector3().fromBufferAttribute(P,I[i+2]);n+=b.sub(a).cross(c.sub(a)).length()/2;}return n;};
 const surfaces=scene.children.filter(m=>['ground_lake','centralstrip_forecourt','park1_paths','park1_lawns'].includes(m.name));
 assert.ok(Math.abs(surfaces.reduce((n,m)=>n+area(m.geometry),0)-40000)<.1,'same terrain area, no cut or overlay');
 for(const name of ['park1_paths','park1_lawns']){const m=scene.getObjectByName(name);assert.ok(m);const P=m.geometry.attributes.position;for(let i=0;i<P.count;i++)assert.equal(P.getY(i),2,'retain source surface height');}
 for(const m of scene.children.filter(m=>m.name.startsWith('park1')))assert.deepEqual(F.badGeometry(T,m.geometry),{nan:0,badNormals:0,degenerate:0},m.name);
 assert.ok(p.calls<=5);assert.ok(p.triangles<=18000);
 assert.equal(p.plaza.height,.7);assert.equal(p.plaza.depth,.42);
});
