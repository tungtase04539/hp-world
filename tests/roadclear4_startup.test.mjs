await import('./net/register.mjs');
if(process.env.ROADCLEAR4_BASE==='1')await import('../tools/qa/roadclear/roadclear4_base_register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {makeCtx,TARGETS}=await import('../js/lm/index.js');
const {default:stadium}=await import('../js/lm/svd_lachtray.js');
const {groundHeightNoDeck}=await import('../js/terrain.js');
const {roadFreeKerbRuns}=await import('../js/road_clearance.js');
const exterior=await import('../js/lm/lachtray_exterior.js');
const log=console.log;console.log=console.warn=console.info=()=>{};
const {world}=await fullWorld();

test('ROADCLEAR4: the stadium produces the same kerbs without thousands of startup road queries',()=>{
 const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world,LAND_H:2,groundHeightNoDeck},null);
 let queries=0;const roadAt=k.roadAt;k.roadAt=(...p)=>{queries++;return roadAt(...p);};
 stadium.build(k);
 const triangles=pend.builders.reduce((sum,b)=>sum+[...b.bufs.values()].reduce((n,g)=>n+g.i.length/3,0),0);
 log('ROADCLEAR4_STARTUP_GATE '+JSON.stringify({tier:+(process.env.HP_TIER||3),queries,triangles}));
 assert.equal(triangles,+(process.env.HP_TIER||3)===3?14725:3413,'keep every reviewed stadium triangle');
 assert.equal(queries,0,'fixed service kerbs must not consume 6120 queries / 96 idle slices at boot');
});

test('ROADCLEAR4: baked kerb stations equal the complete current road queries at both tiers',()=>{
 assert.equal(typeof exterior.serviceKerbPaths,'function','current production bake contract');
 const paths=exterior.serviceKerbPaths(exterior.exteriorPlan());
 assert.equal(paths.length,2);assert.equal(exterior.ROADCLEAR4_SERVICE_KERBS.length,2);
 paths.forEach(({a,b,halfWidth},i)=>{
  const row=exterior.ROADCLEAR4_SERVICE_KERBS[i],round=v=>Math.round(v*1e5)/1e5;
  assert.deepEqual(row.a,a.map(round));assert.deepEqual(row.b,b.map(round));assert.equal(row.halfWidth,halfWidth);
  assert.equal(row.stations,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));
  const actual=roadFreeKerbRuns(a,b,halfWidth,world.roadNet.surfaceAt);
  assert.deepEqual(row.runs.map(pair=>pair.map(n=>n/row.stations)),actual,'regenerate when the production road geometry or query changes');
  assert.notDeepEqual([[0,1]],actual,'negative control: the uncut kerbs really cross a public road');
 });
});

test('ROADCLEAR4: an independent no-road builder keeps its complete authored kerbs',()=>{
 const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
 stadium.build(k);
 const triangles=pend.builders.reduce((sum,b)=>sum+[...b.bufs.values()].reduce((n,g)=>n+g.i.length/3,0),0);
 assert.equal(triangles,+(process.env.HP_TIER||3)===3?14715:3409);
});

test('ROADCLEAR4: a standalone worker road proxy retains live road queries',()=>{
 for(const road of [0,.13]){
  let queries=0;
  const preview={lmMasses:[],facadeMats:[],roadNet:{surfaceAt(){queries++;return road;}}};
  const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:preview,LAND_H:2,groundHeightNoDeck},null);
  stadium.build(k);
  const triangles=pend.builders.reduce((sum,b)=>sum+[...b.bufs.values()].reduce((n,g)=>n+g.i.length/3,0),0);
  assert.equal(queries,6120,'a road proxy without the city context must not select the city bake');
  const hi=+(process.env.HP_TIER||3)===3;
  assert.equal(triangles,road?(hi?14695:3401):(hi?14715:3409));
 }
});
