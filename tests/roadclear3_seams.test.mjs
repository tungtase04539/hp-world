await import('./net/register.mjs');
// Optional base control: git show 'ff5fc93b148387af7e0b5af52a9be27516d7a7b7:js/roadnet.js' (bounded loader; E10 CENSUS_ALLOW).
if(process.env.ROADCLEAR3_BASE==='1')await import('../tools/qa/roadclear/roadclear3_base_register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildRoadNet}=await import('../js/roadnet.js');
const {clipRoadnetPaving,markJunctionPaving,roadFreeKerbRuns}=await import('../js/road_clearance.js');

test('ROADCLEAR3: landmark kerb metadata stays bounded and makes the same queries before road answers arrive',()=>{
 assert.equal(typeof roadFreeKerbRuns,'function');
 const missing=[],known=[];
 assert.deepEqual(roadFreeKerbRuns([0,0],[100,0],.09,(x,z)=>{missing.push([x,z]);return 0;}),[[0,1]]);
 const runs=roadFreeKerbRuns([0,0],[100,0],.09,(x,z)=>{known.push([x,z]);return x>=40&&x<=45?.13:.25;});
 assert.deepEqual(known,missing,'worker discovery and replay never short-circuit their queries');
 assert.ok(known.length<=2500,'100 m kerb must not occupy hundreds of 64-query idle slices');
 assert.equal(runs.length,2);assert.equal(runs[0][0],0);assert.equal(runs[1][1],1);
 assert.ok(runs[0][1]*100>=39&&runs[0][1]*100<39.9);
 assert.ok(runs[1][0]*100>45.1&&runs[1][0]*100<=46);
});

function covers(g,x,z,carriageway){
 if(!g)return false;
 for(let i=0;i<g.index.length;i+=3){
  const ids=Array.from(g.index.subarray(i,i+3));
  if(g.normal[ids[0]*3+1]<.9||carriageway&&g.aSurf[ids[0]*4]>1)continue;
  const p=ids.map(id=>[g.position[id*3],g.position[id*3+2]]);
  const signs=p.map((a,j)=>{const b=p[(j+1)%3];return (b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);});
  if(signs.every(s=>s<=1e-6)||signs.every(s=>s>=-1e-6))return true;
 }
 return false;
}
function probe(net,x,z){
 return {road:[...net.tiles.values()].some(t=>covers(t.roads,x,z,true)),sidewalk:[...net.tiles.values()].some(t=>covers(t.sidewalk,x,z,false))};
}
test('ROADCLEAR3: every narrow parallel ribbon seam has real asphalt and no paving island',()=>{
 for(const gap of [.02,.04,.06,.15,.4,1,2.4])for(const angle of [0,.61,Math.PI/2]){
  const point=(x,z)=>[x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)];
  const roads=[{c:'s',pts:[point(-50,0),point(50,0)]},{c:'s',pts:[point(-50,10+gap),point(50,10+gap)]}];
  const net=buildRoadNet(roads,{groundHeightNoDeck:()=>2,isWater:()=>false});clipRoadnetPaving(net);
  for(const x of [-36,-19,0,17,38])for(const fraction of [.1,.5,.9]){
   const p=point(x,5+gap*fraction),actual=probe(net,...p);
   assert.deepEqual(actual,{road:true,sidewalk:false},JSON.stringify({gap,angle,p,actual}));
  }
 }
});
test('ROADCLEAR3: a taper to zero width keeps its last wedge, while wide gaps retain their sidewalks',()=>{
 const net=buildRoadNet([{c:'s',pts:[[-60,0],[60,0]]},{c:'s',pts:[[-60,9.7],[60,12]]}],{groundHeightNoDeck:()=>2,isWater:()=>false});clipRoadnetPaving(net);
 // Points lie between the first edge z=5 and the second tilted ribbon edge.
 for(let x=-42;x<35;x+=.5){const edge=9.7+(x+60)/120*2.3-5*Math.sqrt(1+(2.3/120)**2),gap=edge-5;if(gap<.002)continue;
  assert.deepEqual(probe(net,x,5+gap*.5),{road:true,sidewalk:false},'taper at '+x);
 }
 const wide=buildRoadNet([{c:'s',pts:[[-50,0],[50,0]]},{c:'s',pts:[[-50,18],[50,18]]}],{groundHeightNoDeck:()=>2,isWater:()=>false});clipRoadnetPaving(wide);
 assert.deepEqual(probe(wide,0,6.5),{road:false,sidewalk:true},'a real sidewalk between separate streets is retained');
});

function rectangles(rects,y){
 const position=[],normal=[],uv=[],aSurf=[],aZeb=[],index=[];
 for(const [x0,z0,x1,z1] of rects){
  const start=position.length/3;
  for(const [x,z] of [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){position.push(x,y,z);normal.push(0,1,0);uv.push(x,z);aSurf.push(0,128,0,0);aZeb.push(-1e4,1e4);}
  index.push(start,start+1,start+2,start,start+2,start+3);
 }
 return {position:Float32Array.from(position),normal:Float32Array.from(normal),uv:Float32Array.from(uv),aSurf:Float32Array.from(aSurf),aZeb:Float32Array.from(aZeb),index:Uint16Array.from(index)};
}
test('ROADCLEAR3: close cut fragments enclosed by asphalt, retaining authored refuges and land-facing pavement',()=>{
 const ring=[[-3,-3,-.5,3],[.5,-3,3,3],[-.5,-3,.5,-.5],[-.5,.5,.5,3]];
 for(const kind of ['cut','refuge','open']){
  const surfaceAt=()=>.25;surfaceAt.ref=surfaceAt;surfaceAt.trim=()=>{};
  const net={tiles:new Map([['0,0',{roads:rectangles(kind==='open'?ring.slice(0,2):ring,2.12),sidewalk:rectangles(kind==='refuge'?[[-.5,-.5,.5,.5]]:[[-1,-1,1,1]],2.25)}]]),surfaceAt};
  if(markJunctionPaving)markJunctionPaving(net.tiles.get('0,0').sidewalk,[0,1]);
  clipRoadnetPaving(net);
  assert.deepEqual(probe(net,0,0),kind==='cut'?{road:true,sidewalk:false}:{road:false,sidewalk:true},kind);
  assert.equal(net.surfaceAt(0,0)<.2,kind==='cut','surface query agrees with '+kind);
  assert.equal(net.surfaceAt.ref(0,0),net.surfaceAt(0,0));net.surfaceAt.trim();
  assert.equal(net.surfaceAt.ref(0,0),net.surfaceAt(0,0),'retained after query cache trim');
 }
});

test('ROADCLEAR3: a broad median remains a refuge even when road clipping touches its original faces',()=>{
 const surfaceAt=()=>.25;surfaceAt.ref=surfaceAt;
 const ring=[[-5,-5,-2,5],[2,-5,5,5],[-2,-5,2,-2],[-2,2,2,5]];
 const net={tiles:new Map([['0,0',{roads:rectangles(ring,2.12),sidewalk:rectangles([[-3,-3,3,3]],2.25)}]]),surfaceAt};
 if(markJunctionPaving)markJunctionPaving(net.tiles.get('0,0').sidewalk,[0,1]); // Also protects a broad clipped corner/refuge.
 clipRoadnetPaving(net);assert.deepEqual(probe(net,0,0),{road:false,sidewalk:true});assert.equal(net.surfaceAt(0,0),.25);
});
