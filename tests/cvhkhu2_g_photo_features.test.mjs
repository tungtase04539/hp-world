await import('./net/register.mjs');
location.search = '?cvh2=1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {build,partTriangles,bounds,capsuleFree,production}=await import('../tools/qa/cvhkhu2/fixture.mjs');
const SELF=fileURLToPath(import.meta.url),ROOT=fileURLToPath(new URL('../',import.meta.url));
if(process.argv.includes('--probe')){
 const c=await build('cvhkhu'),parts={};
 for(const id of ['flower-gateway','night-plinth','shelter','shelter-sidewalk']){
  const t=partTriangles(c,id);parts[id]={local:bounds(t),world:bounds(t.map(q=>({...q,p:q.world})))};
 }
 console.log('CVHKHU2G '+JSON.stringify({parts,exclusions:c.info.plantExclusions,paths:[capsuleFree(c,962,773),capsuleFree(c,954,762)]}));
}else {
 test('CVHKHU2G: late publication preserves exclusive far replacements in the live distance scheduler',async()=>{
  const {publishLandmark}=await production('js/lm/idle_build.js');
  const {Mesh,BoxGeometry,MeshBasicMaterial,Scene}=await production('lib/three.module.js');
  const world={farHideList:[],facadeMats:[]},scene=new Scene();
  const meshes=[false,true].map(far=>{const m=new Mesh(new BoxGeometry(),new MeshBasicMaterial());m.userData.farHide={x:1022.2,z:1042.65,r:220,far};return m;});
  publishLandmark(scene,meshes,world,{late:true,reduced:true});
  assert.equal(world.farHideList.length,2);
  assert.deepEqual(world.farHideList.map(e=>e[4]),[false,true],'late palace must not render its far cuboid over the near glazing');
  for(const distance of [80,300]){
   const visible=world.farHideList.map(e=>e[4]?distance*distance>e[3]:distance*distance<=e[3]);
   assert.equal(visible.filter(Boolean).length,1,'one representation at '+distance+'m');
  }
  for(const m of meshes){m.geometry.dispose();m.material.dispose();}
 });
 for(const tier of [1,3]){
 const p=spawnSync(process.execPath,[SELF,'--probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
 assert.equal(p.status,0,p.stdout+'\n'+p.stderr);
 const {parts,exclusions,paths}=JSON.parse(p.stdout.split('\n').find(s=>s.startsWith('CVHKHU2G ')).slice(9));
 test(`CVHKHU2G T${tier}: photo83 shelter restores full coverage and stands on sidewalk`,()=>{
  const s=parts.shelter.local;
  assert.ok(s.size[0]>=6.3&&s.size[0]<=6.6,'GFU finding 6: restore canopy coverage after the 5.6m regression');
  assert.ok(s.size[2]<=1.8,'retain a shallow canopy while restoring coverage');
  const pavement=parts['shelter-sidewalk'].local;
  assert.ok(pavement.size[0]>=10&&pavement.size[2]>=3,'retain sidewalk context beyond both posts');
  assert.ok(pavement.max[1]<s.min[1]+.1,'pavement stays at the foot, not at canopy height');
 });
 test(`CVHKHU2G T${tier}: photo89 display clears the tower and faces the east approach`,()=>{
  const s=parts['night-plinth'];
  assert.ok(s.world.centre[0]>945&&s.world.centre[0]<965&&s.world.centre[2]>755&&s.world.centre[2]<780,'display at photo-relative east entrance, outside tower footprint');
  assert.ok(s.local.size[2]>10&&s.local.size[0]<2,'low display faces across the east approach');
  assert.ok(s.local.size[1]<4.5,'no second tall entrance arch');
 });
 test(`CVHKHU2G T${tier}: gateway and monument sightline keep their independent orientation and clear passage`,()=>{
  const g=parts['flower-gateway'].local;
  assert.ok(g.size[2]>=16&&g.size[0]<2,'gateway crosses the east approach perpendicular to the tower frontage');
  assert.equal(paths[0],true,'gateway central capsule passage');
  assert.ok(exclusions.length>=6,'square and named frontage have explicit parcel-clipped tree exclusions');
 });
}
}
