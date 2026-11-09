import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {wireMaterial,updateWireMaterial,WIRE_FILTER} from '../js/gfx/street/wire_material.js';
import {buildWireMeshes} from '../js/gfx/street/meshes.js';
import {colour,poleContacts} from '../js/gfx/street/parts.js';
import {wires} from '../js/gfx/street/wires.js';
import {placeStreet} from '../js/gfx/street/place.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
import {SESSION_LIMITS,itemLod,wireCellVisible,planCosts} from '../js/gfx/street/cull.js';

// Frozen dispatch pass-1/2 projection; the eight-pass plan adds independent fields.
const dispatchStream=p=>({items:p.items.filter(r=>!r.pass||r.pass<=2),wires:p.wires,colliders:p.colliders});
const dispatchHashes={T3:'878292b374f7276e9482dc0f0fe8a43ed2e7b1e1d679b254c28da785e2f96e9b',T2:'5f309ab1f93c325c1fbf33a3bffcba7382549a74f88965cd11c439b02811c06d',T2M:'3a072ff1ac6f4d39f213ade45216fed223fa1b7a71e62ba3680910dd965b7e9e',T1:'c8403cc9ae708a38e901a678171489fa1e947a82a24ed82bfe9df971a52fa649',T0:'255ce1a7f8fc61f4ece13d1c758abcb0693f7a5d756f2dd8ce1416c645c8539b'};
const fixtureURL=new URL('./fixtures/gfx_xb5b9/',import.meta.url);
const json=name=>JSON.parse(fs.readFileSync(new URL(name,fixtureURL),'utf8'));
const zipped=name=>{
 const value=JSON.parse(gunzipSync(fs.readFileSync(new URL(name,fixtureURL))));
 if(name==='world.json.gz'&&value.itemTable)for(const arm of ['base','candidate'])Object.assign(value[arm],value.itemTable);
 return value;
};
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
if(!isMainThread)parentPort.postMessage(sha(dispatchStream(placeStreet(realInput(),{profile:'T3'}))));
else {

test('shared wire ribbons keep legacy tone and open attachment loops',()=>{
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
 const legacy=[29,29,31].map(c=>{const s=c/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
 for(let i=6;i<12;i++){
  assert.equal(g.attributes.aFar.getX(i),1);
  for(const [j,c]of legacy.entries())
   assert.ok(Math.abs(g.attributes.color.array[i*3+j]-c)<1e-9,'far colour matches the legacy cable tone');
 }
 g.dispose();
 const joined=buildWireMeshes({wires:[{id:'bend',cell:'0:0',d:.01,pts:[0,6,-5,4,7,-10,1,6,-20]}]})[0].mesh.geometry;
 const at=i=>({p:[0,1,2].map(k=>joined.attributes.position.array[i*3+k]),q:[0,1,2].map(k=>joined.attributes.aOther.array[i*3+k])});
 const jointEnd=at(2),jointStart=at(6);assert.deepEqual(jointEnd.p,jointStart.p,'the adjoining quads retain the authored joint');
 const projected=({p,q})=>[q[0]*p[2]-p[0]*q[2],q[1]*p[2]-p[1]*q[2]];
 const u=projected(jointEnd),v=projected(jointStart);
 assert.ok(Math.abs(u[0]*v[1]-u[1]*v[0])<1e-6,'one projected tangent at a bend with unequal endpoint depths');
 assert.ok(u[0]*v[0]+u[1]*v[1]<0,'end reversal preserves the same two ribbon edges');
 joined.dispose();
 // The old coil wrapped the same ellipse two or three times and closed near
 // its first point. Render one open lead between distinct authored insulators,
 // while leaving every deterministic placement record untouched.
 {const pole={id:'p',kind:'pole',item:'pole_round_10',x:0,y:0,z:0,yaw:.6};
 const points=[];for(let i=0;i<=32;i++){const a=i/32*4*Math.PI;points.push(Math.cos(a)*.3,5.4-Math.sin(a)*.3,.025*i/32);}
 const coilPlan={items:[pole],wires:[{id:'p/coil/0',pole:'p',kind:'coil',cell:'0:0',d:.01,pts:points}]},original=structuredClone(coilPlan);
 const coil=buildWireMeshes(coilPlan)[0],positions=coil.mesh.geometry.attributes.position;
 const world=p=>[pole.x+Math.cos(pole.yaw)*p[0]+Math.sin(pole.yaw)*p[2],pole.y+p[1],pole.z-Math.sin(pole.yaw)*p[0]+Math.cos(pole.yaw)*p[2]];
 const contacts=poleContacts(pole.item),a=world(contacts[0]),b=world(contacts.at(-1));
 const atPoint=i=>[positions.getX(i),positions.getY(i),positions.getZ(i)];
 const close=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<1e-5);
 assert.ok(close(atPoint(0),a),'first endpoint at the first insulator');
 assert.ok(close(atPoint(positions.count-1),b),'other endpoint at a different insulator');
 assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))>1,'open contact separation');
 const dx=b[0]-a[0],dz=b[2]-a[2];let previous=-Infinity;
 for(let i=0;i<positions.count;i+=6){const p=atPoint(i),t=((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz);assert.ok(t>previous+1e-7,'no repeated/reversed chord or closed ellipse');previous=t;}
 assert.equal(coil.triangles,64);assert.deepEqual(coilPlan,original);
 const xs=points.filter((_,i)=>i%3===0).map(Math.fround),zs=points.filter((_,i)=>i%3===2).map(Math.fround);
 assert.deepEqual(coil.bounds,[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],'cell submission follows the unchanged authored placement');
 for(let i=0;i<positions.count;i++)for(let axis=0;axis<3;axis++){
  const value=positions.array[i*3+axis],box=coil.mesh.geometry.boundingBox;
  assert.ok(value>=box.min.getComponent(axis)&&value<=box.max.getComponent(axis),'actual mesh bounds still contain every rendered contact and lead');
 }
 coil.mesh.geometry.dispose();
 const pair=structuredClone(coilPlan);pair.wires.push({...pair.wires[0],id:'p/tangle/0',kind:'tangle',pts:points.map((v,i)=>i%3===1?v-.4:v)});
 const pairBefore=structuredClone(pair),paired=buildWireMeshes(pair)[0],pp=paired.mesh.geometry.attributes.position;
 let duplicateLength=0;
 for(let i=positions.count;i<pp.count;i+=6)duplicateLength+=Math.hypot(pp.getX(i+2)-pp.getX(i),pp.getY(i+2)-pp.getY(i),pp.getZ(i+2)-pp.getZ(i));
 assert.equal(duplicateLength,0,'coil and tangle on one pole must not close a second path');
 assert.equal(paired.triangles,128,'duplicate retains submitted count');assert.deepEqual(pair,pairBefore);paired.mesh.geometry.dispose();}
});

test('profile uniforms retain the near core with narrower weak-tier fill',()=>{
 const m=wireMaterial(),camera={isOrthographicCamera:false};
 assert.equal(m.uniforms.uViewport.value,360);
 assert.match(m.vertexShader,/float width=max\(aDiameter,pixelWorld\*\(aFar>\.5\?uFarWidth:uNearWidth\)\)/);
 assert.match(m.vertexShader,/vCoverage=clamp\(aDiameter\/width,\.85,1\.0\)/);
 for(const profile of ['T3','T2','T2M','T1','T0']){
  updateWireMaterial(profile,camera,360);const f=WIRE_FILTER[profile];
  assert.ok(f.near>=1.5&&f.far>=3);assert.equal(m.uniforms.uNearWidth.value,f.near);assert.equal(m.uniforms.uFarWidth.value,f.far);assert.equal(m.uniforms.uFringe.value,f.fringe);assert.equal(m.uniforms.uSigma.value,f.sigma);
  if(profile==='T1'||profile==='T0'){
   assert.ok(f.fringe<=1.25,'weak-tier filter support');
   for(const physical of [0,.5,1.5,3,5,20])for(const far of [false,true])assert.ok(Math.max(physical,far?f.far:f.near)+2*f.fringe<=Math.max(physical,far?5:1.8)+9,'ribbon width cannot increase weak-tier fill');
  }
 }
 updateWireMaterial('T3',camera,360);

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
 const widthAt=new Function('aDiameter','pixelWorld','aFar','uFarWidth','uNearWidth','max','return '+widthExpression);
 const fringeAt=new Function('width','pixelWorld','uFringe','return '+fringeExpression);
 const coverageAt=new Function('aDiameter','width','clamp','return '+coverageExpression);
 const edgeAt=new Function('halfWidth','edge','uFringe','uSigma','max','smoothstep','return '+edgeExpression.replace(/\bexp\b/g,'Math.exp').replace(/\bpow\b/g,'Math.pow'));
 for(const f of Object.values(WIRE_FILTER))for(const pixelWorld of [.01,.1,1]){
  const width=widthAt(.006,pixelWorld,0,f.far,f.near,max),half=width/pixelWorld*.5;
  assert.ok(width/pixelWorld>=1.5);
  const coverage=coverageAt(.006,width,clamp);
  assert.ok(coverage>=.85);
  assert.ok(coverage*edgeAt(half,0,f.fringe,f.sigma,max,smoothstep)>=.85);
  for(let radius=0;radius<=.75;radius+=.025)assert.ok(coverage*edgeAt(half,radius,f.fringe,f.sigma,max,smoothstep)>=.55,'near core alpha throughout the central 1.5 pixels');
  assert.ok(coverage*edgeAt(half,.75,f.fringe,f.sigma,max,smoothstep)>=.55);
  const extent=fringeAt(width,pixelWorld,f.fringe)/pixelWorld*.5;
  assert.equal(edgeAt(half,extent,f.fringe,f.sigma,max,smoothstep),0);
  assert.ok(edgeAt(half,half,f.fringe,f.sigma,max,smoothstep)>0&&edgeAt(half,half,f.fringe,f.sigma,max,smoothstep)<1);
 }
 const fadeExpression=expression(fragment,/alpha\*=\s*(mix\([^;]+);/);
 const mix=(a,b,t)=>a+(b-a)*t;
 const fadeAt=new Function('vDist','mix','smoothstep','return '+fadeExpression);
 for(const distance of [0,.5,1,1.5])assert.equal(fadeAt(distance,mix,smoothstep),1,'close strand core retains full alpha');
 let previous=1;
 for(let distance=1.5;distance<=30;distance+=.25){const alpha=fadeAt(distance,mix,smoothstep);assert.ok(alpha>=.4-1e-12&&alpha<=previous+1e-12,'finite monotonic contrast fade');previous=alpha;}
 assert.ok(Math.abs(fadeAt(4,mix,smoothstep)-.4)<1e-12,'distant strands remain visible');
});

test('recorded real streets retain every existing ID, pose, item and seeded stream',()=>{
 const pins=json('pins.json'),rulesBefore=sha(STREET_RULES);
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const input=freeze(realInput()),p=placeStreet(input,{profile}),old=p.wires.filter(w=>!w.restored);
  assert.equal(old.length,pins.profiles[profile].baseWireCount);
  assert.equal(sha(old),pins.profiles[profile].baseWireHash,profile+' old wires');
  assert.equal(sha(dispatchStream(p).items),pins.profiles[profile].baseItemHash,profile+' poles/meters');
  assert.equal(sha(p.colliders),pins.profiles[profile].baseColliderHash);
  assert.equal(sha(dispatchStream(p)),dispatchHashes[profile],profile+' deterministic replay');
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
  }
  if(index){
   const ids=new Set(plans[index-1].wires.map(w=>w.id));
   for(const w of p.wires)assert.ok(ids.has(w.id),p.profile+' '+w.id);
  }
  if(p.profile==='T1'||p.profile==='T0')assert.ok(p.wires.every(w=>!w.droop&&!w.tangle&&!w.restored),'weak profiles submit only the original wire selection');
 }
 const mass=json('mass.json');
 const wireHash=createHash('sha256').update(fs.readFileSync(new URL('../js/gfx/street/wires.js',import.meta.url))).digest('hex');
 assert.equal(wireHash,mass.sourceHashes['js/gfx/street/wires.js'],'mass evidence must match the executing wire stream');
 assert.deepEqual(mass.unrepresentedWorldClasses,['H','W']);
 assert.equal(mass.familyFacts,'unknown in dispatch input');
 for(const row of mass.classes){
  assert.ok(row.runMetres>0&&row.spans>0,row.class);
  assert.ok(row.rangeFailures.length===0,row.class+' effective strand range');
  const crossings=row.crossAfter;
  assert.ok(crossings>=Math.round(row.expectedCross),'candidate '+row.class+' cross-street deficit: '+JSON.stringify(row));
  assert.equal(row.crossPer100mAfter,100*row.crossAfter/row.runMetres);
 }
});

test('same seeded real input is deterministic with 1, 2 and 4 workers',async()=>{
 const expected=sha(dispatchStream(placeStreet(realInput(),{profile:'T3'})));
 for(const workers of [1,2,4]){
  const hashes=await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
   const worker=new Worker(new URL(import.meta.url));worker.once('message',resolve);worker.once('error',reject);
   worker.once('exit',code=>{if(code)reject(Error('worker exit '+code));});
  })));
  assert.ok(hashes.every(hash=>hash===expected),workers+' workers');
 }
});

test('all real wire batches and collapsed kit geometry fit immutable submitted reservations',()=>{
 const arms=zipped('world.json.gz');assert.equal(arms.schema,'xb5b9-world-arms/1');
 const comparison=json('budget_comparison.json');
 assert.equal(comparison.schema,'xb5b9fu-budget-comparison/1');
 const matched=['base','candidate'].filter(arm=>Object.entries(arms[arm].sourceHashes).every(([file,expected])=>createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex')===expected));
 assert.equal(matched.length,1,'measured inventory must match the executing runtime');
 const inventory=arms[matched[0]];
 assert.deepEqual(inventory.sourceHashes,comparison.sourceHashes,'budget comparison uses the measured runtime');
 const excess=[];
 assert.equal(inventory.schema,'xb5b9-world-inventory/1');
 assert.equal(inventory.fullItemCount,3071);
 assert.equal(inventory.fullItemHash,'69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7','entire old pole/item stream');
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
  const weak=profile==='T1'||profile==='T0';
  if(weak){
   const base=arms.base.profiles[profile],row=comparison.profiles[profile];
   assert.equal(row.base.excessCorners,profile==='T0'?461:3,'recorded inherited excess count');
   assert.equal(row.base.worstSubmittedTriangles,profile==='T0'?42068:59080,'recorded base submitted maximum');
   // Exact equality of the full cell geometry and culling bounds covers every
   // camera, including all inherited corner ids, rather than selected maxima.
   assert.deepEqual(p.cells,base.cells,profile+' all wire batch triangle counts');
   assert.equal(p.cellBounds32,base.cellBounds32,profile+' all wire culling bounds');
   assert.deepEqual(p.costs,base.costs,profile+' unchanged kit submission costs');
   const selected=(inv,view)=>{const b=Buffer.from(inv.itemXZ64,'base64');return view.items.map(i=>JSON.stringify([inv.itemTypes[inv.itemTypeIndices[i]],b.readDoubleLE(i*16),b.readDoubleLE(i*16+8)])).sort();};
   assert.deepEqual(selected(inventory,p),selected(arms.base,base),profile+' unchanged selected pole/item poses');
   assert.equal(inventory.streamHashes[profile],row.base.wireHash,profile+' entire wire stream equals the recorded base');
   assert.equal(row.candidate.wireHash,row.base.wireHash);
   assert.ok(row.candidate.excessCorners<=row.base.excessCorners,profile+' no net excess over base');
   assert.ok(row.candidate.worstSubmittedTriangles<=row.base.worstSubmittedTriangles,profile+' no higher submitted maximum');
   assert.deepEqual(row.candidate.newExcessCornerIds,[],profile+' no new corner ids over base');
   assert.ok(row.measuredSweep.views>=p.views,'independent broader sweep includes at least the original camera count');
   assert.equal(row.measuredSweep.baseExcessCorners,row.base.excessCorners,'measured base excess matches the recorded count');
   assert.ok(row.measuredSweep.candidateExcessCorners<=row.base.excessCorners,profile+' measured no net excess over base');
   assert.ok(row.measuredSweep.worstSubmittedTriangles<=row.base.worstSubmittedTriangles,profile+' measured maximum does not regress');
   assert.deepEqual(row.measuredSweep.newExcessCornerIds,[],profile+' every measured excess corner existed on base');
  }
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
   if(weak)assert.ok(submitted<=comparison.profiles[profile].base.worstSubmittedTriangles,profile+' submitted work does not regress');
   else {
    if(groups.size+wireCalls>SESSION_LIMITS[profile].calls)excess.push({profile,kind:'calls',row:expected});
    if(submitted>SESSION_LIMITS[profile].triangles)excess.push({profile,kind:'submittedTriangles',row:expected});
   }
  }
 }
 assert.deepEqual(excess,[],'T3/T2/T2M must fit every immutable reservation; T1/T0 must have no net excess over base');
});

test('CPU fixed-state alias and coverage both pass at the same source camera',()=>{
 const metric=zipped('metric.json.gz'),arm='candidate';
 const failures=[];
 for(const [file,hash]of Object.entries(metric.sourceHashes[arm]))assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex'),hash,'CPU evidence must match the executing runtime: '+file);
 assert.equal(metric.runnerHashes.wire_alias,createHash('sha256').update(fs.readFileSync(new URL('../tools/qa/gfx/wire_alias.mjs',import.meta.url))).digest('hex'),'unchanged measureWireAlias');
 assert.equal(metric.cameraHash,'ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e','unchanged historical source poses');
 assert.equal(metric.legacyPropsHash,'22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a','unchanged legacy arm');
 assert.equal(metric.runnerHashes.runner,'ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8','same frozen recovered runner for fresh baseline and candidate');
 assert.equal(metric.rows.length,5);
 assert.deepEqual(metric.rows.map(r=>r.tier+':'+r.id).sort(),['1:c2_walk','3:c2_walk','3:tangle_1','3:tangle_2','3:tangle_3']);
 assert.equal(metric.extraContexts.length,1);
 const pc=metric.extraContexts[0];assert.equal(pc.tier,3);assert.equal(pc.id,'c2_walk');
 for(const row of [...metric.rows,pc]){
  const width=row===pc?1280:640,height=row===pc?720:360;
  assert.equal(row.valid,true,'complete CPU capture without runtime or asset errors');
  assert.equal(row.viewport.width,width);assert.equal(row.viewport.height,height);assert.equal(row.viewport.dpr,1);
  assert.ok(row.legacy.coverage>0&&row.legacy.alias>0,'nonzero measured legacy denominator');
  assert.equal(row[arm+'CameraMatches'],true,'same camera/projection matrices');
  assert.equal(row.cameraHashes[arm],row.cameraHashes.legacy,'hash of both camera/projection matrices');
  for(const sample of [row.legacy,row[arm]]){
   assert.ok(Number.isFinite(sample.alias)&&sample.alias>=0&&sample.alias<=sample.withVariance+1e-8,'finite raw alias numerator');
   assert.ok(Number.isFinite(sample.backgroundVariance)&&sample.backgroundVariance>=0,'finite raw background variance');
   assert.ok(Number.isSafeInteger(sample.coverage)&&sample.coverage>0&&sample.coverage<=width*height,'nonempty measured coverage');
   assert.equal(sample.frames,32);assert.equal(sample.seconds,10);
   assert.equal(sample.width,width);assert.equal(sample.height,height);assert.equal(sample.post,false);
  }
  const alias=row[arm].alias/row.legacy.alias,coverage=row[arm].coverage/row.legacy.coverage;
  if(row!==pc&&row.id==='c2_walk'){
   assert.ok(row.baseline&&row.baseline.alias>0,'fresh supplied-snapshot baseline at C2');
   assert.equal(row.baseline.frames,32);assert.equal(row.cameraHashes.baseline,row.cameraHashes.legacy,'baseline at identical camera');
   assert.ok(alias<=row.baseline.alias/row.legacy.alias+.1,'C2 no worse than freshly measured baseline +0.1');
  }
  if(row!==pc&&alias>.5)failures.push({tier:row.tier,id:row.id,kind:'alias',ratio:alias});
  if(coverage<1)failures.push({tier:row.tier,id:row.id,kind:'coverage',ratio:coverage});
 }
 assert.deepEqual(failures,[],arm+' CPU alias AND coverage at identical poses');
});
}
