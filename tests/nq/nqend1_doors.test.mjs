await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {resolve}=await import('node:path');
const {pathToFileURL,fileURLToPath}=await import('node:url');
const {spawnSync}=await import('node:child_process');
if(!process.env.NQEND1_DOOR_CHILD){
 for(const tier of [1,3])test('NQEND1 B seven modeled portals T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),NQEND1_DOOR_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});console.log(r.stdout);assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
 });
}else{
 const root=resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../../',import.meta.url)));
 const {buildTarget,triangles}=await import('../../tools/qa/nqcampus/probe.mjs');
 const {doorSpecs}=await import(pathToFileURL(resolve(root,'js/nq/world/door_signs.js')));
 const b=await buildTarget(),entries=JSON.parse(readFileSync(resolve(root,'content/nq/entries.json'))).rooms;
 const wanted=['gym','P24','P25','P26','P27','A2-1','A2-2'];
 test('all seven entries have a real recessed frame and visible glass in the wall',()=>{
  const stucco=[...b.buffers].filter(([key])=>!key.startsWith('nq_opening_frames')).flatMap(([,buf])=>{
   const rows=[];for(let i=0;i<buf.i.length;i+=3)rows.push(buf.i.slice(i,i+3).map(j=>new b.T.Vector3(...buf.p.slice(j*3,j*3+3))));return rows;
  });
  for(const id of wanted){
   const e=entries.find(e=>e.id===id),os=b.info.campus.openings.filter(o=>o.door&&Math.abs(o.floor+2.08-e.door.y)<.01&&Math.hypot(o.frame.a[0]+o.frame.u[0]*(o.u0+o.u1)/2-e.door.x,o.frame.a[1]+o.frame.u[1]*(o.u0+o.u1)/2-e.door.z)<.002);
   assert.equal(os.length,1,id+' has a modeled door at the entry anchor');const o=os[0];
   for(const part of ['frame','glass','backing'])assert.ok(triangles(b,b.info.campus.features.find(f=>f.id===o.id+'_'+part)).length,id+' '+part);
   assert.ok(Math.abs(o.v0-o.floor-.08)<.001,id+' aperture reaches the floor');
   if(id.startsWith('P')){assert.equal(o.facade,'upper-corridor');assert.equal(o.grille,true);assert.equal(o.type,'rect-door');assert.equal(o.arch,undefined);} // owner 20/11: D6 corridor section and central stair; proper double-leaf door type.
   const u=(o.u0+o.u1)/2,eye=new b.T.Vector3(o.frame.a[0]+o.frame.u[0]*u+o.frame.n[0]*.04,e.door.y+1.2,o.frame.a[1]+o.frame.u[1]*u+o.frame.n[1]*.04);
   const ray=new b.T.Ray(eye,new b.T.Vector3(-o.frame.n[0],0,-o.frame.n[1])),hit=new b.T.Vector3();
   assert.ok(!stucco.some(t=>ray.intersectTriangle(...t,false,hit)&&hit.distanceTo(eye)<.04-o.planeZ-1e-5),id+' wall has an actual aperture in front of its glazing');
  }
 });
 test('no cream card remains and all 47 entry chevrons remain',()=>{
  const rows=doorSpecs({}, {allRooms:true}).filter(r=>entries.some(e=>e.id===r.id));
  assert.equal(rows.length,47);assert.ok(rows.every(r=>!r.leaf&&r.mat));
 });
}
