await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
if(!process.env.NQWIN_CLOCK_CHILD){
 for(const tier of [1,3])test('NQWIN1 N037 clock facade T'+tier,()=>{const env={...process.env,HP_TIER:String(tier),NQWIN_CLOCK_CHILD:'1'};delete env.NODE_TEST_CONTEXT;const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);});
}else{
 const b=await buildTarget(),F=b.info.campus.features,O=(b.info.campus.openings||[]).filter(o=>o.host==='D6'&&o.facade==='yard');
 test('nine genuine tall arches and six rectangular lower screens retain the centre stage',()=>{
  assert.equal(O.length,15);const upper=O.filter(o=>o.row===1),lower=O.filter(o=>o.row===0);assert.equal(upper.length,9);assert.equal(lower.length,6);
  assert.deepEqual(lower.map(o=>o.bay),[0,1,2,6,7,8]);assert.ok(upper.every(o=>o.type==='tall-arch'&&o.v1-o.v0>3.3&&o.depth>=.2));
  for(const o of upper){const P=triangles(b,F.find(f=>f.id===o.id+'_surround')).flat();assert.ok(P.some(p=>p[1]>b.k.F.y0+o.v1+.15),'real keystone');assert.ok(o.rise/(o.u1-o.u0)>.12&&o.rise/(o.u1-o.u0)<.18);}
  assert.equal(b.info.campus.elements.D6.stageWidth,6);assert.equal(F.find(f=>f.id==='D6_stage_canopy').opening,6);
  assert.equal(collisionHash(b),'b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c'); // NQPASS1 (WC Nam passage): D6CORE1-only digest 5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4 ⇒ b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c; verified by undoing NQPASS1 on a temp copy (digest returned to the old value).
 });
 test('clock glazing and room backing pass both-sided ray audit',()=>{assert.equal(O.length,15);assert.deepEqual(openingAudit(b).failures.filter(f=>f.id.startsWith('D6_opening_')),[]);});
 test('white arcade archivolt band follows the open arch on both tiers',()=>{
  const f=F.find(f=>f.id==='D7_arcade'),a=f.face[0],c=f.face[1],L=Math.hypot(c[0]-a[0],c[1]-a[1]),u=[(c[0]-a[0])/L,(c[1]-a[1])/L],n=[-u[1],u[0]],bw=L/f.bays;
  let white=0;for(const r of f.ranges.filter(r=>r.key==='stucco|core')){const q=b.buffers.get(r.key);for(let j=r.start;j<r.start+r.count;j+=3){const ii=q.i.slice(j,j+3),P=ii.map(i=>q.p.slice(i*3,i*3+3)),v=P.map(p=>(p[0]-a[0])*n[0]+(p[2]-a[1])*n[1]);if(v.every(x=>Math.abs(x-.016)<1e-5)&&ii.every(i=>q.c[i*3]>.8))white++;}}
  assert.ok(white>=f.bays*8,'white curved strip is geometry, not yellow spandrel');
 });
}
