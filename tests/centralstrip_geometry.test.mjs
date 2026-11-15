await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const F=await import('../tools/qa/centralstrip/fixture.mjs');
if(!process.env.CENTRALSTRIP_GEOMETRY_CHILD){
 for(const tier of [0,1,2,3])test('CENTRALSTRIP production geometry T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),CENTRALSTRIP_GEOMETRY_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:100000,maxBuffer:4<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
 });
}else{
 const c=await F.landmarks(),f=await F.environment(false),tier=+process.env.HP_TIER;
 test('K1 deliberate broad crowns: six trees, real metre dimensions and whitewash intent',()=>{
  const trees=c.quanhoa.pend.plants;
  if(process.env.CENTRALSTRIP_MUTATION==='crown-shrunk')for(const t of trees)t[3].r=1;
  assert.ok(trees.length>=6,'K1 six deliberate shade trees');
  for(const [kind,x,z,o]of trees){assert.ok(o.r>=7&&o.r<=11,'K1 crown radius >=7 m');assert.ok(o.h>=14&&o.h<=20);assert.equal(o.exact,1);assert.equal(o.wash,1);assert.ok(Number.isFinite(x+z));}
 });
 test('K2 checker cells keep .45 m pitch and open kiosk approaches',()=>{
  const b=F.buffers(c.quanhoa).find(b=>b.mk==='qh_pave');assert.ok(b);
  const uv=b.u,dx=Math.abs(b.p[3]-b.p[0]),dz=Math.abs(b.p[5]-b.p[2]),length=Math.hypot(dx,dz);
  assert.ok(Math.abs(length/Math.abs(uv[2]-uv[0])-.9)<1e-5,'K2 two adjacent .45 m cells');
  for(const s of c.quanhoa.pend.solids)assert.ok(s.h<=1.25,'K2 open sides must not have a full pavilion-shaped collider');
 });
 test('K3 actual parts: four ornamental posts, five white globes each, four tall lamps',()=>{
  assert.equal(F.parts(f,'ornamental_post').length,4);assert.equal(F.parts(f,'white_globe').length,20);assert.equal(F.parts(f,'tall_post').length,4);
  assert.ok(!f.scene.children.some(m=>m.isLight));
  for(const p of F.parts(f,'tall_post'))assert.ok(F.bounds(p.points).size[1]>=8&&F.bounds(p.points).size[1]<=12);
  for(const p of F.parts(f,'white_globe')){const E=p.mesh.geometry.attributes.lmNight;assert.ok(E);for(let i=p.span.start;i<p.span.start+p.span.count;i++)assert.equal(E.getX(p.mesh.geometry.index.array[i]),1);}
 });
 test('K4 five actual open flower kiosks, roof geometry and no hiding umbrellas',()=>{
  assert.equal(c.quanhoa.info.kiosks,5);assert.equal(c.quanhoa.info.umbrellas,0,'K4 umbrellas must be zero');
  assert.equal(c.quanhoa.info.goods,0);assert.equal(c.quanhoa.info.fans,0);
  assert.equal(c.quanhoa.info.flowerKiosks?.length,5);
  for(const k of c.quanhoa.info.flowerKiosks||[])assert.ok(k.kind==='flowers'&&k.buckets>=3);
  const roofs=F.buffers(c.quanhoa).filter(b=>b.mk==='tileVN');
  const kiosks=c.quanhoa.info.flowerKiosks||[];
  const local=b=>Array.from({length:b.p.length/3},(_,i)=>{const [x,z]=c.quanhoa.k.toLocal(b.p[i*3],b.p[i*3+2]);return [x,b.p[i*3+1]-c.quanhoa.k.F.y0,z];});
  if(process.env.CENTRALSTRIP_MUTATION==='roof-missing')for(const b of roofs){const p=local(b),K=kiosks[0],keep=[];for(let i=0;i<b.i.length;i+=3){const tri=b.i.slice(i,i+3),x=tri.reduce((n,j)=>n+p[j][0]/3,0);if(Math.abs(x-K.x)>K.L/2+.8)keep.push(...tri);}b.i=keep;}
  for(const K of kiosks){let roofArea=0;for(const b of roofs){const p=local(b);for(let i=0;i<b.i.length;i+=3){const tri=b.i.slice(i,i+3).map(j=>p[j]),x=tri.reduce((n,v)=>n+v[0]/3,0);if(Math.abs(x-K.x)>K.L/2+.8)continue;const [a,bp,cp]=tri.map(v=>new c.T.Vector3(...v));roofArea+=new c.T.Vector3().subVectors(bp,a).cross(new c.T.Vector3().subVectors(cp,a)).length()/2;}}assert.ok(roofArea>=K.L*K.D,'K4 individual tiled roof missing at '+K.x);}
  for(let i=1;i<kiosks.length;i++)assert.ok(Math.abs(kiosks[i].x-kiosks[i-1].x)-(kiosks[i].L+kiosks[i-1].L)/2>=1.5,'K4 clear kiosk gap');
 });
 test('K5 original two-storey 16-bay row and at least eight static star flags',()=>{
  const q=c.trienlam;assert.equal(q.info.bays,16);assert.equal(q.info.storeys,2);
  const count=hex=>{const colour=c.kit.rgb(hex);let n=0;for(const b of F.buffers(q))for(let i=0;i<b.i.length;i+=3)if(b.i.slice(i,i+3).every(j=>colour.every((v,k)=>Math.abs(v-b.c[j*3+k])<1e-7)&&b.p[j*3+1]-q.k.F.y0>10.7))n++;return n;};
  const red=count(0xbc242a),gold=count(0xf6d65e);
  assert.ok(red>=8*4,'K5 actual red flag faces');assert.equal(red,10*4);assert.equal(gold,10*16,'K5 triangulated five-point stars on both sides');
 });
 test('K6 actual single canopy, twelve supports and twelve pumps; clear driveways',()=>{
  F.mutate(f,'canopy-doubled');F.mutate(f,'path-blocked');
  assert.equal(F.parts(f,'fuel_canopy').length,1,'K6 exactly one canopy');assert.equal(F.parts(f,'fuel_support').length,12,'K6 twelve supports');assert.equal(F.parts(f,'fuel_pump').length,12,'K6 twelve pumps');
  const b=F.bounds(F.parts(f,'fuel_canopy')[0].points);assert.ok(F.close(b.size[0],12)&&F.close(b.size[2],25));
  assert.ok(Math.abs(b.min[1]-2-4.55)<.01,'K6 frozen survey soffit height');
  for(const post of F.parts(f,'fuel_support'))assert.ok(Math.abs(F.bounds(post.points).max[1]-b.min[1])<.01,'K6 supports meet the soffit');
  for(const z of [20.1,50.1])for(let x=207.5;x<=220;x+=.25)for(let iz=0;iz<=20;iz++)assert.ok(F.capsuleFree(f.colliders,x,z-2+iz*.2),'K6 blocked 4 m driveway at '+[x,z-2+iz*.2]);
 });
 test('K7 one opera builder retains the approved portrait and facade proportions',()=>{assert.deepEqual(c.nhahat.info.portrait,[2.8,3.92]);assert.equal(c.nhahat.info.frontage,29);assert.equal(c.nhahat.info.columns,4);assert.ok(F.buffers(c.nhahat).some(b=>b.mk==='nh_banners'));});
 test('K8 circular hedge geometry, identity and outward-facing clipped surfaces',()=>{
  const q=c.lechan,r=q.info.circularRing;assert.ok(r,'K8 clipped circular ring');assert.ok(1-Math.cos(Math.PI/r.segments)<=.05);assert.ok(q.info.statueTop>q.info.statueBase+7);
  const centre=q.k.toWorld(r.x,r.z),counts={outer:0,inner:0,top:0};
  for(const b of F.buffers(q).filter(b=>/hedge/.test(b.mk)))for(let i=0;i<b.i.length;i+=3){
   const v=b.i.slice(i,i+3).map(j=>({p:b.p.slice(j*3,j*3+3),n:b.n.slice(j*3,j*3+3)})),radius=v.map(v=>Math.hypot(v.p[0]-centre[0],v.p[2]-centre[1]));
   const isOuter=radius.every(d=>Math.abs(d-r.r)<1e-5),isInner=radius.every(d=>Math.abs(d-(r.r-r.width))<1e-5);
   if(isOuter||isInner){for(const a of v){const dot=a.n[0]*(a.p[0]-centre[0])+a.n[2]*(a.p[2]-centre[1]);assert.ok(isOuter?dot>0:dot<0,'K8 wall normal points into its hedge volume');}counts[isOuter?'outer':'inner']++;}
   else if(radius.every(d=>Math.abs(d-r.r)<1e-5||Math.abs(d-(r.r-r.width))<1e-5)&&v.every(a=>a.n[1]>.99))counts.top++;
  }
  assert.deepEqual(counts,{outer:r.segments*2,inner:r.segments*2,top:r.segments*2},'K8 actual closed clipped ring');
 });
 test('K9 passive shelter OFF once, ON defers to V2; exact transit pose and envelope',async()=>{
  assert.equal(F.parts(f,'shelter_roof').length,1);assert.equal(F.parts(f,'shelter_post').length,2);assert.equal(F.parts(f,'shelter_bench').length,1);
  const on=await F.environment(true);assert.equal(F.parts(on,'shelter_roof').length,0);
  assert.deepEqual([f.plan.shelter.x,f.plan.shelter.z,f.plan.shelter.yaw],[-31.74,19.58,-1.52]);
  const p=F.parts(f,'shelter_roof')[0].points.map(p=>{const x=p[0]+31.74,z=p[2]-19.58,a=-1.52;return [x*Math.cos(a)-z*Math.sin(a),p[1],x*Math.sin(a)+z*Math.cos(a)];});
  const b=F.bounds(p);assert.ok(F.close(b.size[0],4)&&F.close(b.size[2],1.6));
 });
 test('actual mesh budgets include flat/near and all environment parts',()=>{
  const limits={nhahat:[9000,24000,9],trienlam:[7775,22460,7],lechan:[6048,24583,7],quanhoa:[4000,10000,6]};
  for(const name of F.names){const b=F.budget(c[name]),banners=name==='nhahat'?F.buffers(c[name]).filter(b=>b.mk==='nh_banners').reduce((n,b)=>n+b.i.length/3,0):0;assert.ok(b.tris-banners<=limits[name][tier<=1?0:1],name+' actual triangles');assert.ok(b.calls<=limits[name][2],name+' actual calls');}
  assert.ok(f.info.environment.triangles<=(tier<=1?6000:14000));assert.ok(f.info.environment.calls<=6);
  for(const m of f.scene.children)assert.deepEqual(F.badGeometry(f.T,m.geometry),{nan:0,badNormals:0,degenerate:0},m.name);
 });
}
