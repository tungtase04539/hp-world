await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {pathToFileURL}=await import('node:url');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {production,ROOT}=await import('../tools/qa/centralstrip/fixture.mjs');
const {BRIDGE_WAYS}=await production('js/mapdata.js');
const ways=BRIDGE_WAYS.filter(w=>w.kind==='span'||w.kind==='ramp');
const log=console.log;let f;
try{console.log=()=>{};f=await fullWorld();}finally{console.log=log;}
const wm=await import(pathToFileURL(ROOT+'/js/world.js').href+'?centralstrip-world');
const world=f.world;
const {footprintIndex}=await production('js/footprints.js');footprintIndex(world);
const source=fs.readFileSync(ROOT+'/js/main.js','utf8');
const resolveCode=source.slice(source.indexOf('const onHighDeck ='),source.indexOf('let _vehRefY ='));
const resolve=Function('world','groundHeight','pushOutNPCs','_trafficRef',resolveCode+';return resolveAll;')(world,wm.groundHeight,()=>{},null);
const state={pos:{x:0,z:0,y:2}};
const tryCode=source.slice(source.indexOf('function tryMove('),source.indexOf('function updatePlayerOnFoot('));
const can=Function('world','surfaceY','pState','WORLD_BOUNDS',tryCode+';return tryMove;')(world,wm.surfaceY,state,wm.WORLD_BOUNDS);
function insideRibbon(x,z){
  return ways.some(w=>w.pts.slice(1).some((b,i)=>{
    const a=w.pts[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<=w.w/2+1;
  }));
}
test('HVT1: trees and static prop origins stay outside every elevated ribbon, including low stacked ramps',()=>{
  assert.equal(ways.length,6,'two spans and four city approach sections');
  assert.deepEqual(world.trees.recs.filter(r=>insideRibbon(r.x,r.z)).map(r=>[r.x,r.z]),[]);
  for(const [name,rows]of Object.entries(globalThis.__hpProps?.lists||{})){
    if(/sit|stand|people/.test(name))continue;
    assert.deepEqual(rows.filter(r=>insideRibbon(r.x,r.z)).map(r=>[r.x,r.z]),[],name);
  }
});
test('HVT1: production foot and vehicle collision guards allow both directions of every lane and sidewalk',()=>{
  let samples=0,guarded=0;const blocked=[];
  // HVTTURN2 owner requires solid parapets/end caps. These old injected poses
  // sometimes start inside that newly solid volume; keep testing every free pose.
  const inRail=(p,r)=>(world.decks.hvtEnd?.walls??[]).some(w=>{const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,t=Math.max(0,Math.min(1,((p.x-w.a.x)*dx+(p.z-w.a.z)*dz)/(dx*dx+dz*dz||1))),y=w.a.y+(w.b.y-w.a.y)*t;return Math.abs(p.y-y)<1.2&&Math.hypot(p.x-w.a.x-dx*t,p.z-w.a.z-dz*t)<w.half+(r>=1.2?2.35:r)+.005;});
  for(const radius of [.45,.8,1.25])for(const way of ways)for(const direction of [1,-1]){
    // HVTTURN2 owner: sample outside solid 0.42 m parapet + 0.45 m body, not 7 cm inside it.
    const edge=way.kind==='span'?.95:.8;
    const offsets=radius===.45?[-way.w/2+edge,-way.w/4,0,way.w/4,way.w/2-edge]:[-way.w/4,0,way.w/4];
    for(const offset of offsets){
      const points=[];
      for(let i=1;i<way.pts.length;i++){
        const a=way.pts[i-1],b=way.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),n=Math.ceil(length/.4);
        for(let j=0;j<n;j++){const t=j/n;points.push({x:a[0]+dx*t-dz/length*offset,z:a[1]+dz*t+dx/length*offset,y:a[2]+(b[2]-a[2])*t+.02});}
      }
      if(direction<0)points.reverse();
      for(let i=1;i<points.length;i++){
        const p=points[i-1],q=points[i];if(Math.hypot(q.x,q.z)>1584||(world.decks.hvtEnd&&q.z<world.decks.hvtEnd.barrier+Math.max(2,(radius>=1.2?2.35:radius)+.4)))continue;
        state.pos={...p};samples++;const allowed=can(q.x,q.z),actual={...q};resolve(actual,radius);
        const drift=Math.hypot(actual.x-q.x,actual.z-q.z);
        if((!allowed||drift>.04)&&(inRail(p,radius)||inRail(q,radius))){guarded++;continue;}
        if(!allowed||drift>.04)blocked.push({way:way.id,direction,offset,radius,x:q.x,z:q.z,allowed,drift});
      }
    }
  }
  console.log('HVT1_BRIDGE_SWEEP '+JSON.stringify({samples,guarded,blocked:blocked.length,tier:+(process.env.HP_TIER||3)}));
  assert.ok(samples>150000,'complete independent surface sampling');
  assert.equal(blocked.length,0,JSON.stringify({examples:blocked.slice(0,8),byRadius:blocked.reduce((a,p)=>(a[p.radius]=(a[p.radius]||0)+1,a),{})})); // HVTTURN2: same zero-block assertion, bounded diagnostics.
});
test('HVT1: actual span parapets remain solid across the median and outer drop',()=>{
  const spans=ways.filter(w=>w.kind==='span');let checks=0;
  for(const w of spans)for(let i=25;i<w.pts.length-25;i+=25){
    const a=w.pts[i],b=w.pts[i+1];if(Math.hypot(a[0],a[1])>1540||a[2]<5)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    for(const side of [-1,1]){
      state.pos={x:a[0],z:a[1],y:a[2]+.02};
      assert.equal(can(a[0]-dz/l*(w.w/2+1)*side,a[1]+dx/l*(w.w/2+1)*side),false,'solid deck edge');checks++;
    }
  }
  assert.ok(checks>=12);
});
