import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {wireMaterial} from '../js/gfx/street/wire_material.js';
import {buildWireMeshes} from '../js/gfx/street/meshes.js';
import {colour} from '../js/gfx/street/parts.js';
import {wires,trimWires} from '../js/gfx/street/wires.js';
import {placeStreet} from '../js/gfx/street/place.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
import {SESSION_LIMITS,itemLod,wireCellVisible,planCosts} from '../js/gfx/street/cull.js';

const fixtureURL=new URL('./fixtures/gfx_xb5b9/',import.meta.url);
const json=name=>JSON.parse(fs.readFileSync(new URL(name,fixtureURL),'utf8'));
const zipped=name=>JSON.parse(gunzipSync(fs.readFileSync(new URL(name,fixtureURL))));
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function realInput(){
 const record=zipped('input.json.gz'),sides=record.sides.map(s=>({...s}));
 for(const s of sides)if(typeof s.opp==='number')s.opp=sides[s.opp];
 const poles=record.poles.map(p=>({...p,S:sides[p.S]}));
 const input={sides,poleI:poles.filter(p=>p.kind===0),poleLampI:poles.filter(p=>p.kind===1),trafoI:poles.filter(p=>p.kind===2),spans:record.spans.map(s=>s.map(i=>poles[i]))};
 for(const [name,values]of Object.entries(record.calls))input[name]=(...args)=>{
  const key=JSON.stringify(args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a));
  assert.ok(Object.hasOwn(values,key),'unrecorded real '+name+' '+key);
  return values[key];
 };
 return input;
}
function freeze(value,seen=new Set()){
 if(!value||typeof value!=='object'||seen.has(value))return value;
 seen.add(value);for(const v of Object.values(value))freeze(v,seen);return Object.freeze(value);
}
if(!isMainThread)parentPort.postMessage(sha(placeStreet(realInput(),{profile:'T3'})));
else {

test('Provides are callable and the far wire batch keeps a darker black silhouette',()=>{
 assert.equal(wires.id,2);assert.equal(typeof wires.run,'function');
 const material=wireMaterial();assert.equal(material,wireMaterial());
 assert.equal(material.depthWrite,false);assert.equal(material.transparent,true);
 assert.equal(material.forceSinglePass,true,'r186 shader ribbons submit once per visible cell');
 const input={wires:[
  {id:'near',cell:'0:0',d:.01,pts:[0,6,0,20,6,0]},
  {id:'far',cell:'0:0',d:.18,far:true,pts:[0,6,0,20,6,0]},
 ]};
 const before=structuredClone(input),batches=buildWireMeshes(input);
 assert.deepEqual(input,before);assert.equal(batches.length,1);
 const b=batches[0],g=b.mesh.geometry,black=colour('s.cable');
 assert.equal(b.triangles,4);assert.equal(g.attributes.position.count/3,b.triangles);
 assert.equal(b.mesh.castShadow,false);
 assert.ok(g.attributes.aEdge,'ribbon carries signed edge coordinates');
 assert.deepEqual([...g.attributes.aEdge.array],[-1,1,-1,-1,1,1,-1,1,-1,-1,1,1]);
 for(let i=6;i<12;i++){
  assert.equal(g.attributes.aFar.getX(i),1);
  for(const [j,c]of [black.r,black.g,black.b].entries())
   assert.ok(g.attributes.color.array[i*3+j]<=c*.35+1e-9,'far linear colour <= 0.35 of the near cable');
 }
 g.dispose();
});

test('near width and stronger coverage floor survive, with a wider far bundle',()=>{
 const m=wireMaterial(),source=m.vertexShader;
 const width=source.match(/float width=max\(aDiameter,pixelWorld\*\(aFar>\.5\?([\d.]+):([\d.]+)\)\)/);
 assert.ok(width,'explicit physical/screen minimum');
 assert.ok(Number(width[1])>=3,'far minimum >= 3 drawing-buffer pixels');
 assert.ok(Number(width[2])>=1.5,'near minimum >= 1.5 drawing-buffer pixels');
 const coverage=source.match(/vCoverage=clamp\(aDiameter\/width,([\d.]+),1\.0\)/);
 assert.ok(coverage);assert.ok(Number(coverage[1])>=.85,'retain the stronger inherited alpha floor');
 assert.equal(m.uniforms.uViewport.value,360);
});

test('screen fringe keeps near core alpha and integrates both ribbon edges',()=>{
 const material=wireMaterial(),vertex=material.vertexShader,fragment=material.fragmentShader;
 const max=Math.max,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const expression=(source,pattern)=>{const match=source.match(pattern);assert.ok(match,'required ribbon expression '+pattern);return match[1];};
 const widthExpression=expression(vertex,/float width=([^;]+);/);
 const fringeExpression=expression(vertex,/float ribbonWidth=([^;]+);/);
 const coverageExpression=expression(vertex,/vCoverage=([^;]+);/);
 const edgeExpression=expression(fragment,/alpha\*=([^;]+);/);
 const widthAt=new Function('aDiameter','pixelWorld','aFar','max','return '+widthExpression);
 const fringeAt=new Function('width','pixelWorld','return '+fringeExpression);
 const coverageAt=new Function('aDiameter','width','clamp','return '+coverageExpression);
 const edgeAt=new Function('vHalfWidth','vEdge','max','smoothstep','return '+edgeExpression.replace('abs(','Math.abs('));
 for(const pixelWorld of [.01,.1,1]){
  const width=widthAt(.006,pixelWorld,0,max),half=width/pixelWorld*.5;
  assert.ok(width/pixelWorld>=1.5);
  const coverage=coverageAt(.006,width,clamp);
  assert.ok(coverage>=.85);
  assert.ok(coverage*edgeAt(half,0,max,smoothstep)>=.85);
  assert.ok(coverage*edgeAt(half,.75,max,smoothstep)>=.55);
  const extent=fringeAt(width,pixelWorld)/pixelWorld*.5;
  assert.equal(edgeAt(half,extent,max,smoothstep),0);
  assert.ok(edgeAt(half,half,max,smoothstep)>0&&edgeAt(half,half,max,smoothstep)<1);
 }
});

test('recorded real streets retain every existing ID, pose, item and seeded stream',()=>{
 const pins=json('pins.json'),rulesBefore=sha(STREET_RULES);
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const input=freeze(realInput()),p=placeStreet(input,{profile}),old=p.wires.filter(w=>!w.restored);
  assert.equal(old.length,pins.profiles[profile].baseWireCount);
  assert.equal(sha(old),pins.profiles[profile].baseWireHash,profile+' old wires');
  assert.equal(sha(p.items),pins.profiles[profile].baseItemHash,profile+' poles/meters');
  assert.equal(sha(p.colliders),pins.profiles[profile].baseColliderHash);
  assert.equal(sha(p),pins.profiles[profile].candidateHash,profile+' deterministic replay');
  if(profile==='T1'||profile==='T0')assert.deepEqual(p.wires,old,profile+' adds no submitted wire work');
  for(const w of p.wires.filter(w=>w.restored)){
   assert.ok(w.strand!==undefined||w.cross,'only new strands/spans');
   assert.ok(!w.mv&&!w.far);
   for(let i=0;i<w.pts.length;i+=3){
    const [x,y,z]=w.pts.slice(i,i+3),minimum=w.cross?(input.onCarriage(x,z)?6:5.5):2.65;
    assert.ok(y-input.groundY(x,z)>=minimum-1e-6,profile+' '+w.id+' transformed clearance');
   }
  }
  const before=sha(p),batches=buildWireMeshes(p);
  assert.equal(batches.reduce((s,b)=>s+b.triangles,0),p.wires.reduce((s,w)=>s+2*(w.pts.length/3-1),0));
  assert.equal(batches.length,new Set(p.wires.map(w=>w.cell)).size);
  for(const b of batches){assert.equal(b.triangles,b.mesh.geometry.attributes.position.count/3);b.mesh.geometry.dispose();}
  assert.equal(sha(p),before,'mesh construction does not mutate caller plan');
 }
 assert.equal(sha(STREET_RULES),rulesBefore,'authored rule data is never mutated');
 // Actual added cross/strand records captured on the full world, including
 // a restored strand below the T1 cap. These exposed the original regression.
 const additions=zipped('restored_weak.json.gz');
 assert.ok(additions.some(w=>w.cross));
 assert.ok(additions.some(w=>w.strand<STREET_RULES.caps.instances.T1.wire_strands_near&&!w.droop));
 assert.equal(trimWires(additions,'T3').length,additions.length);
 for(const profile of ['T1','T0'])assert.deepEqual(trimWires(additions,profile),[]);
});

test('real class strands, overlay ranges, weak caps and nested IDs use authored data',()=>{
 const plans=['T3','T2','T2M','T1','T0'].map(profile=>placeStreet(realInput(),{profile}));
 assert.deepEqual([...new Set(plans[0].stats.spans.map(s=>s.class))].sort(),['P','R','S','T']);
 assert.deepEqual(Object.keys(STREET_RULES.classes).sort(),['H','P','R','S','T','W']);
 for(const [index,p]of plans.entries()){
  const counts=new Map();for(const w of p.wires)if(w.strand!==undefined)counts.set(w.span,(counts.get(w.span)||0)+1);
  for(const s of p.stats.spans){
   const scale=s.landmark?STREET_RULES.overlays.LANDMARK.mult.wires:1,range=STREET_RULES.classes[s.class].wires.strands;
   const n=counts.get(s.id)||0,cap=STREET_RULES.caps.instances[p.profile].wire_strands_near;
   assert.ok(n<=Math.min(cap,Math.round(range[1]*scale)),JSON.stringify({profile:p.profile,span:s.id,n,range,scale}));
   if(index===0)assert.ok(n>=Math.max(1,Math.round(range[0]*scale)),s.id);
   if(index===0&&s.tangle===1)assert.equal(n,Math.min(cap,Math.round(range[1]*scale)),s.id+' restored tangle-1 target');
  }
  if(index){
   const ids=new Set(plans[index-1].wires.map(w=>w.id));
   for(const w of p.wires)assert.ok(ids.has(w.id),p.profile+' '+w.id);
  }
  if(p.profile==='T1'||p.profile==='T0')assert.ok(p.wires.every(w=>!w.droop&&!w.tangle));
 }
 const mass=json('mass.json');
 const recorded=zipped('world.json.gz');
 const wireHash=createHash('sha256').update(fs.readFileSync(new URL('../js/gfx/street/wires.js',import.meta.url))).digest('hex');
 const massArm=wireHash===recorded.base.sourceHashes['js/gfx/street/wires.js']?'base':'candidate';
 assert.equal(wireHash,recorded[massArm].sourceHashes['js/gfx/street/wires.js'],'mass evidence must match the executing wire stream');
 assert.deepEqual(mass.unrepresentedWorldClasses,['H','W']);
 assert.equal(mass.familyFacts,'unknown in dispatch input');
 for(const row of mass.classes){
  assert.ok(row.runMetres>0&&row.spans>0,row.class);
  assert.ok(row.rangeFailures.length===0,row.class+' effective strand range');
  const crossings=row[massArm==='base'?'crossBefore':'crossAfter'];
  assert.ok(crossings>=Math.round(row.expectedCross),massArm+' '+row.class+' cross-street deficit: '+JSON.stringify(row));
  assert.equal(row.crossPer100mAfter,100*row.crossAfter/row.runMetres);
 }
});

test('same seeded real input is deterministic with 1, 2 and 4 workers',async()=>{
 const expected=sha(placeStreet(realInput(),{profile:'T3'}));
 for(const workers of [1,2,4]){
  const hashes=await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
   const worker=new Worker(new URL(import.meta.url));worker.once('message',resolve);worker.once('error',reject);
   worker.once('exit',code=>{if(code)reject(Error('worker exit '+code));});
  })));
  assert.ok(hashes.every(hash=>hash===expected),workers+' workers');
 }
});

test('all real wire batches and collapsed kit geometry fit immutable submitted reservations',()=>{
 const arms=zipped('world.json.gz');assert.equal(arms.schema,'xb5b9-world-arms/2');
 const matched=['base','candidate'].filter(arm=>Object.entries(arms[arm].sourceHashes).every(([file,expected])=>createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex')===expected));
 assert.equal(matched.length,1,'measured inventory must match the executing runtime');
 const inventory={...arms.itemTable,...arms[matched[0]]};
 const comparison=json('budget_comparison.json');
 assert.equal(comparison.schema,'xb5b9fu-budget-comparison/1');
 assert.deepEqual(comparison.sourceHashes,arms.candidate.sourceHashes,'budget counts have the same runtime provenance');
 assert.deepEqual(comparison.recordedBase,{T0:{excess:461,worstSubmitted:42068},T1:{excess:3,worstSubmitted:59080}});
 const excess=[];
 assert.equal(inventory.schema,'xb5b9-world-inventory/1');
 assert.equal(inventory.fullItemCount,3071);
 const positions=Buffer.from(inventory.itemXZ64,'base64');
 assert.equal(positions.length,inventory.itemTypeIndices.length*16);
 const allItems=inventory.itemTypeIndices.map((type,id)=>({id,item:inventory.itemTypes[type],x:positions.readDoubleLE(id*16),z:positions.readDoubleLE(id*16+8)}));
 for(const [file,expected]of Object.entries(inventory.sourceHashes)){
  assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex'),expected,file+' measured inventory provenance');
 }
 for(const [i,profile]of ['T3','T2','T2M','T1','T0'].entries()){
  assert.equal(SESSION_LIMITS[profile].calls,[28,24,13,10,6][i]);
  assert.equal(SESSION_LIMITS[profile].triangles,[480000,320000,144000,80000,32000][i]);
  const p=inventory.profiles[profile],items=p.items.map(i=>allItems[i]),bounds=Buffer.from(p.cellBounds32,'base64');
  assert.equal(p.fullItemCount,3071);
  assert.equal(bounds.length,p.cells.length*16);
  const costs=planCosts({items});assert.deepEqual(costs,p.costs);
  assert.ok(p.views>100&&p.cells.length>1,'nonempty real world');
  for(const expected of Object.values(p.worst)){
   const camera=expected.camera,groups=new Set();let active=0,submitted=0,wireCalls=0,wireTriangles=0,shadow=0,shadowSubmitted=0;
   for(const item of items){
    const lod=itemLod(item,camera,profile);if(lod<0)continue;
    for(const key of ['opaque','emit']){
     const tri=costs[item.item][lod][key];if(!tri)continue;
     groups.add(key+':'+lod);active+=tri;submitted+=costs.variants[lod][key];
     if(lod===0&&key==='opaque'){shadow+=tri;shadowSubmitted+=costs.variants[lod][key];}
    }
   }
   for(const [i,[cell,tri]]of p.cells.entries()){
    const box=Array.from({length:4},(_,k)=>bounds.readFloatLE(i*16+k*4));
    if(wireCellVisible(cell,camera,profile,box)){wireCalls++;wireTriangles+=tri;active+=tri;submitted+=tri;}
   }
   assert.equal(groups.size+wireCalls,expected.calls);
   assert.equal(wireTriangles,expected.wireTriangles);
   assert.equal(active,expected.activeTriangles);
   assert.equal(submitted,expected.submittedTriangles);
   assert.equal(shadow,expected.shadowTriangles);
   assert.equal(shadowSubmitted,expected.shadowSubmittedTriangles);
   if(profile==='T1'||profile==='T0'){
    assert.ok(submitted<=comparison.recordedBase[profile].worstSubmitted,profile+' no net submitted excess over base');
    assert.ok(groups.size+wireCalls<=arms.base.profiles[profile].worst.calls.calls,profile+' no new call maximum');
   }else{
    if(groups.size+wireCalls>SESSION_LIMITS[profile].calls)excess.push({profile,kind:'calls',row:expected});
    if(submitted>SESSION_LIMITS[profile].triangles)excess.push({profile,kind:'submittedTriangles',row:expected});
   }
  }
  const measured=comparison.profiles[profile];
  assert.ok(measured.views>=13928,'all real corner/heading rows were measured');
  if(profile==='T1'||profile==='T0'){
   const inherited=arms.base.profiles[profile];
   assert.deepEqual(p.cells,inherited.cells,profile+' identical submitted work in every wire cell');
   assert.equal(p.cellBounds32,inherited.cellBounds32,profile+' unchanged visibility bounds');
   assert.equal(measured.baseExcess,comparison.recordedBase[profile].excess);
   assert.ok(measured.candidateExcess<=measured.baseExcess,profile+' no net excess over base');
   assert.ok(measured.candidateWorstSubmitted<=comparison.recordedBase[profile].worstSubmitted);
   const baseIds=new Set(inherited.excessIds);
   assert.equal(baseIds.size,measured.baseExcess);
   assert.equal(p.excessIds.length,measured.candidateExcess);
   assert.deepEqual(p.excessIds.filter(id=>!baseIds.has(id)),[],profile+' no new corner ids over base');
  }else assert.equal(measured.candidateExcess,0,profile+' strictly within reservations');
 }
 assert.deepEqual(excess,[],'T3/T2/T2M fit immutable reservations; T0/T1 add no excess over base');
});

test('CPU fixed-state alias and coverage both pass at the same source camera',()=>{
 const metric=zipped('metric.json.gz'),hashes={};
 assert.equal(metric.schema,'xb5b9-cpu-metric/2');
 assert.equal(metric.protocol.cameraFileHash,'ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e');
 assert.equal(metric.protocol.legacyPropsHash,'22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a');
 const metricHash=createHash('sha256').update(fs.readFileSync(new URL('../tools/qa/gfx/wire_alias.mjs',import.meta.url))).digest('hex');
 assert.equal(metricHash,'bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf');
 assert.equal(metric.protocol.wireAliasHash,metricHash,'unmodified measureWireAlias');
 for(const file of Object.keys(metric.sourceHashes.base))hashes[file]=createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex');
 const same=arm=>Object.entries(metric.sourceHashes[arm]).every(([file,hash])=>hashes[file]===hash);
 const arm=same('base')?'base':'candidate';
 const failures=[];
 assert.ok(same(arm),'CPU evidence must match the executing runtime');
 assert.equal(metric.rows.length,5);
 assert.deepEqual(metric.rows.map(row=>[row.tier,row.id]),[[3,'c2_walk'],[3,'tangle_1'],[3,'tangle_2'],[3,'tangle_3'],[1,'c2_walk']]);
 for(const row of metric.rows){
  const legacyArm=arm==='base'?'legacy':'replayLegacy',legacy=row[legacyArm];
  assert.ok(legacy.coverage>0&&legacy.alias>0,'nonzero measured legacy denominator');
  assert.equal(row[arm+'CameraMatches'],true,'same camera/projection matrices');
  assert.equal(row.cameraHashes[arm],row.cameraHashes[legacyArm],'hash of both camera/projection matrices');
  for(const sample of [legacy,row[arm]]){
   assert.equal(sample.frames,32);assert.equal(sample.seconds,10);
   assert.equal(sample.width,640);assert.equal(sample.height,360);assert.equal(sample.post,false);
  }
  // Also keep the historical denominator: a small replay/noise difference
  // in legacy coverage or variance cannot make this gate easier to pass.
  const alias=row[arm].alias/Math.min(legacy.alias,row.legacy.alias),coverage=row[arm].coverage/Math.max(legacy.coverage,row.legacy.coverage);
  if(alias>.5)failures.push({tier:row.tier,id:row.id,kind:'alias',ratio:alias});
  if(coverage<1)failures.push({tier:row.tier,id:row.id,kind:'coverage',ratio:coverage});
 }
 const pc=metric.pc;
 assert.ok(pc,'PC 1280x720 DPR1 context is measured');
 assert.equal(pc.tier,3);assert.equal(pc.id,'c2_walk');assert.equal(pc.dpr,1);
 assert.equal(pc.cameraHashes.candidate,pc.cameraHashes.legacy);
 for(const sample of [pc.legacy,pc.candidate]){
  assert.equal(sample.width,1280);assert.equal(sample.height,720);
  assert.equal(sample.frames,32);assert.equal(sample.seconds,10);assert.equal(sample.post,false);
 }
 assert.ok(pc.legacy.coverage>0&&pc.legacy.alias>0);
 if(pc.candidate.coverage<pc.legacy.coverage)failures.push({tier:3,id:'c2_walk_pc',kind:'coverage',ratio:pc.candidate.coverage/pc.legacy.coverage});
 assert.deepEqual(failures,[],arm+' CPU alias AND coverage at identical poses');
});
}
