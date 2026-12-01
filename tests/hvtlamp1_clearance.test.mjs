await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {bridgeScene,survey,BRIDGE_WAYS,hits,nearest}=await import('../tools/qa/hvtlamp/audit.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const fixture=await bridgeScene(),ways=BRIDGE_WAYS.filter(w=>['span','ramp'].includes(w.kind));
const owner=p=>ways.map(w=>({w,h:nearest(p,w)})).sort((a,b)=>Math.hypot(a.h.d,5*(a.h.y+.95-p.y))-Math.hypot(b.h.d,5*(b.h.y+.95-p.y)))[0];
test('HVTLAMP1: rendered pole bodies clear every stacked lane including radius and 0.3 m margin',()=>{
 const bad=fixture.lamps.flatMap(p=>hits(p,.43).map(h=>({id:p.id,x:p.x,z:p.z,y:p.y,way:h.way,edge:h.edge})));
 assert.deepEqual(bad,[],'lower parapet poles must not pierce the upper roadway');
});
test('HVTLAMP1: actual road, utility, signal and landmark posts clear every city bridge lane',async()=>{
 const log=console.log;let inventory;
 try{console.log=()=>{};inventory=await survey(true);}finally{console.log=log;}
 assert.equal(inventory.ways.length,12,'all six HVT sections and six other city bridges');
 assert.ok(inventory.rows.length>=382,'includes the 150 m approach inventory, with no bulk deletion');
 assert.deepEqual(inventory.violations.map(p=>({id:p.id,system:p.system,hits:p.hits})),[]);
});
test('HVTLAMP1: every ribbon retains lamps, regular spacing and the specified shaft height',()=>{
 const rows=ways.map(w=>({w,lamps:fixture.lamps.filter(p=>owner(p).w.id===w.id)}));
 for(const {w,lamps}of rows){
  const length=w.pts.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-w.pts[i][0],b[1]-w.pts[i][1]),0);
  assert.ok(lamps.length>=Math.ceil(length/36)*.9,'count retained on '+w.id);
  const sorted=lamps.map(p=>({p,s:nearest(p,w).s})).sort((a,b)=>a.s-b.s);
  for(let i=1;i<sorted.length;i++){const d=sorted[i].s-sorted[i-1].s;assert.ok(d>=27.7&&d<=36.3,'28–36 m arc stations, with <=0.3 m projection error on curved parapets: '+[w.id,d]);}
  for(const p of lamps){assert.ok(Math.abs(p.height-(w.kind==='ramp'?7.5:9))<.00001,'consistent height on '+w.id);assert.ok(Math.abs(nearest(p,w).parapet)<.16,'base remains on parapet');}
 }
 assert.ok(fixture.lamps.length>=94*.9);
 // Existing continuous parapets remain the collision surfaces; no stale discs.
 assert.deepEqual(fixture.colliders,[{x:-33.5,z:-995,r:3}],'only the pre-existing lift collider');
});
test('HVTLAMP1: both tiers put every HVT night halo at the rendered lantern and preserve rail/arch lighting',async()=>{
 const {collectPlaceBulbs}=await production('js/lm/night_glow.js');
 const a=fixture.scene.getObjectByName('bridge_group_lamps').geometry.attributes.position;
 const heads=[];
 for(let i=0;i<a.count;i+=64){let x=0,z=0,y=Infinity;for(let k=44;k<64;k++){x+=a.getX(i+k);z+=a.getZ(i+k);y=Math.min(y,a.getY(i+k));}heads.push({x:x/20,z:z/20,y:y+.09});}
 for(const tier of [1,3]){
  const d=collectPlaceBulbs({tier,bridgeWays:ways,bridgeArch:{z0:-1018,z1:-1200,h:40},built:{}});
  const positions=Array.from({length:d.n},(_,i)=>({x:d.position[i*3],y:d.position[i*3+1],z:d.position[i*3+2],size:d.size[i]}));
  const halos=positions.filter(p=>p.size>3);
  assert.equal(halos.length,heads.length,'one halo per real lamp, tier '+tier);
  for(const p of heads)assert.ok(halos.some(q=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<.0002),'halo follows head '+JSON.stringify(p));
  assert.ok(d.counts.arch>0&&d.counts.bridge>0,'arch and rail illumination retained');
 }
});
