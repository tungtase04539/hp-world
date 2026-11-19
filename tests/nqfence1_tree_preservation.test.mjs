await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs'),{spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
if(!process.env.NQFENCE_TREE_CHILD){
 for(const tier of [1,3])test('NQFENCE1 boundary tree-fit provenance T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),NQFENCE_TREE_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:120000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
 });
}else{
 const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs'),{outsideTreeHash}=await import('../tools/qa/centralstrip/tree_hash.mjs'),{NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
 const pins=JSON.parse(fs.readFileSync(new URL('./nqfence1_tree_preservation.json',import.meta.url))),pin=pins.tiers[process.env.HP_TIER];
 const log=console.log;let f;try{console.log=()=>{};f=await fullWorld();}finally{console.log=log;}
 test('only six boundary-adjacent canopy fits change; restoring their fields recovers every base tree byte',()=>{
  assert.equal(pins.base,'32ef7417e4f04e4e05337fb98557b674cb937056');
  const records=f.world.trees.recs,restored=structuredClone(records),allowed=new Set(['cs','ox','oz','tiltX','tiltZ','sq','snx','snz','zx','zz','fd','Rf','wox','woz','amp','wallTilt']);
  assert.equal(records.length,pin.count);assert.equal(pin.edits.length,6);assert.equal(outsideTreeHash(records),pin.finalAll,'reviewed final canopy fits');
  for(const edit of pin.edits){
   const matches=restored.filter(r=>r.x===edit.x&&r.z===edit.z&&r.src===edit.src);assert.equal(matches.length,1,'same trunk coordinate and publication identity');
   let distance=Infinity;
   for(let i=0;i<NQ_PLAN.lot.length;i++){const a=NQ_PLAN.lot[i],b=NQ_PLAN.lot[(i+1)%NQ_PLAN.lot.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((edit.x-a[0])*dx+(edit.z-a[1])*dz)/(dx*dx+dz*dz)));distance=Math.min(distance,Math.hypot(edit.x-a[0]-dx*t,edit.z-a[1]-dz*t));}
   assert.ok(distance<8,'tree fit stays along the school boundary');
   for(const key of [...Object.keys(edit.before),...edit.beforeAbsent])assert.ok(allowed.has(key),'positions/species/heights cannot be repinned');
   Object.assign(matches[0],edit.before);for(const key of edit.beforeAbsent)delete matches[0][key];
  }
  assert.equal(outsideTreeHash(restored),pin.baseAll,'all 8,480 other records and every unchanged field retain immutable base order/shape');
  const outside=r=>r.x< -340||r.x>560||r.z< -240||r.z>260;
  assert.equal(outsideTreeHash(restored.filter(outside)),pin.baseOutside);assert.equal(outsideTreeHash(records.filter(outside)),pin.finalOutside);
 });
}
