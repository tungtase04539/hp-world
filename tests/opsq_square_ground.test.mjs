await import('./net/register.mjs');
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('OPSQ single square paving', () => {
  const src = fs.readFileSync('js/world.js', 'utf8');
  assert.ok(!/CircleGeometry\(55\b/.test(src) && !src.includes("'opera_sq_stone'"), 'OPSQ legacy disc/quad still present');
});

const { checkGround } = await import('../tools/qa/opsq_ground_check.mjs');
const {checkStripGround}=await import('../tools/qa/centralstrip/ground_check.mjs');
const {beforeCvhFlagWorld}=await import('./cvhflag1_oracles.mjs');
const {beforeGfxN2World}=await import('./gfxn2_oracles.mjs');
const { OPERA_PLAZA_RING: ring, OPERA_PLAZA_DY, inOperaPlaza, footSurfaceLevel } = await import('../js/foot_surface.js');

const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area = P => P.reduce((s,a,i) => { const b=P[(i+1)%P.length];return s+a[0]*b[1]-a[1]*b[0]; },0)/2;
const distance = (P,p) => Math.min(...P.map((a,i) => {const b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);}));

test('OPSQ ring is frozen, simple, CCW and covers the open square', () => {
  assert.ok(Object.isFrozen(ring) && ring.every(Object.isFrozen));
  assert.ok(ring.length >= 3 && ring.length <= 64);
  assert.ok(area(ring) > 8000 && area(ring) <= 24000, `area ${area(ring)}`);
  for(let i=0;i<ring.length;i++)for(let j=i+2;j<ring.length;j++){
    if(i===0&&j===ring.length-1)continue;
    const a=ring[i],b=ring[(i+1)%ring.length],c=ring[j],d=ring[(j+1)%ring.length];
    const boxes=Math.max(Math.min(a[0],b[0]),Math.min(c[0],d[0]))<=Math.min(Math.max(a[0],b[0]),Math.max(c[0],d[0]))&&Math.max(Math.min(a[1],b[1]),Math.min(c[1],d[1]))<=Math.min(Math.max(a[1],b[1]),Math.max(c[1],d[1]));
    assert.ok(!(boxes&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0),`intersecting edges ${i}/${j}`);
  }
  for(const [x,z] of [[17,115],[-7,45],[0,100],[-10,140],[40,120]])assert.ok(inOperaPlaza(x,z),`${x},${z}`);
  assert.ok(distance(ring,[17,115])>=8);
  assert.equal(inOperaPlaza(-65,10),false,'do not overlap the 2.050 m lake ground');
  assert.ok(inOperaPlaza(-64,20),'cover the former NW free edge');
  assert.equal(inOperaPlaza(50,38),false,'NE edge stays under the road');
  for(const [x,z] of [[-120,130],[120,60],[0,-30]])assert.equal(inOperaPlaza(x,z),false);
  assert.equal(OPERA_PLAZA_DY,.045);
  assert.equal(footSurfaceLevel({ground:2,deck:-Infinity,terrain:2,plaza:true}),2.045);
});

function clean() {
  const cells=Array.from({length:441},(_,i)=>i%21===0||i%21===20||i<21||i>=420?1:0);
  return {schema:1,landH:2,tier:3,grid:[7,105,21,21],states:[[3,0,2045,0,-1],[3,250,2250,1,-1]],cells,hits:[{y:2045,mesh:'lm_opera_square_paving',material:'opera_plaza_stone',group:0,near:false,polygonOffset:[1,1]},{y:2250,mesh:'sidewalk',material:'sidewalk',group:0,near:false,polygonOffset:null}],paving:[{mesh:'lm_opera_square_paving',castShadow:false,groups:2}],fountain:{waterTop:2920,copingTop:3080,copingSource:'ring',rim:{waterR:4.36,innerR:4.4,waterBottom:2.05,wallBottom:2},down:[{x:17,z:115,y:2920,mesh:'opera_fountain_water'}]}};
}
function change(c,x,z,patch) {const [mx,mz,w]=c.grid;const i=(z-mz)*w+x-mx;const s=c.states[c.cells[i]].slice();Object.assign(s,patch);c.cells[i]=c.states.push(s)-1;return s;}
function hit(c,record) {return c.hits.push({...c.hits[0],...record})-1;}
const catches=(c,rule,opts)=>assert.ok(checkGround(c,opts).fails.some(f=>f.rule===rule),`${rule}: ${JSON.stringify(checkGround(c,opts).stats)}`);

test('OPSQ checker accepts a clean slab and rejects a synthetic violation of every C1–C8 rule', () => {
  assert.ok(checkGround(clean()).ok);
  let c=clean();change(c,17,115,{3:hit(c,{material:'dirt'})});catches(c,'C1');
  c=clean();change(c,17,115,{3:hit(c,{y:2055})});catches(c,'C2');
  c=clean();change(c,17,115,{4:hit(c,{mesh:'duplicate',y:2038})});catches(c,'C3');
  c=clean();change(c,17,115,{2:2000});catches(c,'C4');
  c=clean();const base=clean();change(base,17,115,{3:hit(base,{mesh:'protected_paving',material:'protected_stone'})});catches(c,'C5',{base});
  c=clean();c.paving[0].castShadow=true;catches(c,'C6');
  c=clean();c.fountain.waterTop=3100;catches(c,'C7');
  c=clean();c.fountain.down[0].mesh='closed_pool_cap';catches(c,'C7');
  c=clean();change(c,23,115,{3:hit(c,{material:'dirt'})});catches(c,'C7');
  c=clean();change(c,17,115,{0:0,3:hit(c,{material:'grass'})});catches(c,'C8');
});

test('OPSQFU fountain rim and merged column', () => {
  const source=fs.readFileSync('js/world.js','utf8');
  assert.ok(!source.includes('opera_fountain_jet_stone'),'column and bowls share the statically merged basin');
  assert.ok(!/CylinderGeometry\(4\.4, 4\.4, 0\.9/.test(source),'water is inset and lifted above the wall bottom');
  let c=clean();c.fountain.down=[{x:17,z:115,y:4000,mesh:'merged_bucket',opaque:true}];
  assert.ok(checkGround(c).ok,'opaque central column above water passes regardless of merged name');
  c.fountain.down[0].x=19;catches(c,'C7');
  c=clean();c.fountain.down=[{x:17,z:115,y:2900,mesh:'merged_bucket',opaque:true}];catches(c,'C7');
  c=clean();c.fountain.down=[{x:17,z:115,y:4000,mesh:'transparent_cap',opaque:false}];catches(c,'C7');
  c=clean();c.fountain.rim.waterR=c.fountain.rim.innerR;catches(c,'C7');
  c.fountain.rim.waterR=c.fountain.rim.innerR-.04;assert.ok(checkGround(c).ok,'four centimetres of inset passes');
  c.fountain.rim.waterBottom=c.fountain.rim.wallBottom-.001;catches(c,'C7');
});

test('OPSQ checker exemptions retain kerbs, occupancy and the separated local ground', () => {
  const c=clean(),id=hit(c,{y:2012,mesh:'ground_local',material:'landuse'});
  change(c,17,115,{4:id});assert.ok(checkGround(c).ok);
  change(c,17,115,{0:11,1:250,3:hit(c,{y:2250,mesh:'sidewalk',material:'sidewalk'}),4:-1});assert.ok(checkGround(c).ok);
  const q=clean();change(q,17,115,{0:19,3:hit(q,{y:2065,mesh:'lm_quanhoa_qh_pave',material:'qh_pave'}),2:2045});assert.ok(checkGround(q).ok);
  change(q,17,115,{0:3});catches(q,'C1');
});

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/opsq/${name}.json`,import.meta.url),'utf8'));
test('OPSQ actual BASE capture exposes both missing granite and overlapping surfaces', () => {
  const base=fixture('base_t3');const result=checkGround(base);
  assert.ok(result.fails.some(f=>f.rule==='C1'));
  assert.ok(result.fails.some(f=>f.rule==='C3'));
  assert.equal(base.tier,3);assert.ok(base.sourceSha);
});
test('OPSQ actual T3/T1 captures pass C1–C8 and preserve the same open paving tops', () => {
  const base=fixture('base_t3'),historical=[fixture('after_t3'),fixture('after_t1')],a=fixture('centralstripf_t3'),b=fixture('centralstripf_t1');
  const source=f=>{
    let s=String(fs.readFileSync(f));
    // GFX-N2: exact restoration of the reviewed paving texture/UV/emissive hunks (no geometry, height, name or group change).
    if(f==='js/world.js')s=beforeCvhFlagWorld(beforeGfxN2World(s)); // BACKLOG_Q4: exact CVH-only restoration, all other bytes pinned.
    // NQCAMPUS4A task 4 mandates only this NQ import/legacy-tree guard.
    // Preserve the OPSQ capture hash for every other source byte.
    const guard="if (!lmActiveList().some(([name]) => name === 'thptnq')) ";
    if(f==='js/world.js'&&s.includes(guard)){
      const added="import { lmReplaced, lmActiveList } from './lm/registry.js';";
      assert.equal(s.split(guard).length,2,'one exact NQ legacy-tree guard');
      assert.equal(s.split(added).length,2,'one exact NQ registry import');
      s=s.replace(added,"import { lmReplaced } from './lm/registry.js';").replace(guard,'');
    }
    // LMSIGN1 Part B requires entrance metadata; restore this exact return-field
    // addition only. All paving, geometry and every other source byte stay pinned.
    if(f==='js/lm/quanhoa.js'){
      const anchor='entrance: { point: k.toWorld(0, KZ + KIOSKS[2].D / 2), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central kiosk frontage */ ';
      assert.equal(s.split(anchor).length,2,'one exact metadata-only entrance addition');s=s.replace(anchor,'');
    }
    return s;
  };
  const hash=createHash('sha256').update(['js/world.js','js/foot_surface.js','js/lm/quanhoa.js'].map(source).join('\n')).digest('hex');
  // Preserve RG4a's historical receipts. CENTRALSTRIPF separately captures the
  // current merged geometry, including authorised K2/K4 replacements and exact
  // cut-edge triangles; a subsequent source change still needs fresh evidence.
  const capturedHash='d16ea80eaaa099ac64feac0f59703bed24d6f466913c1e2ed9f74706f9c2c2eb';
  const validate=(c,result)=>{assert.ok(result.ok,JSON.stringify(result.fails.slice(0,12)));assert.deepEqual(c.scan.missing,[]);assert.equal(c.paving.length,1);assert.equal(c.paving[0].groups,2);assert.equal(c.fountain.waterTop,2920);assert.equal(c.fountain.copingTop,3080);assert.equal(c.fountain.copingSource,'ring');assert.ok(c.fountain.rim.waterR<=c.fountain.rim.innerR-.02);assert.ok(c.fountain.rim.waterBottom>=c.fountain.rim.wallBottom+.03);};
  for(const c of historical){assert.equal(c.sourceHash,capturedHash);validate(c,checkGround(c,{base}));}
  assert.equal(a.sourceHash,hash,'fresh T3 evidence from the complete current source');assert.equal(b.sourceHash,hash,'fresh T1 evidence from the complete current source');
  for(const c of [a,b])validate(c,checkStripGround(c,{base}));
  assert.equal(a.tier,3);assert.equal(b.tier,1);assert.deepEqual(a.grid,b.grid);
  let compared=0;
  for(let i=0;i<a.cells.length;i++) {
    const u=a.states[a.cells[i]],v=b.states[b.cells[i]],x=a.hits[u[3]],y=b.hits[v[3]];
    if(!(u[0]&3)||u[0]&12||v[0]&12||u[1]||v[1]||x?.near||y?.near)continue;
    assert.equal(x?.material,y?.material,`material at cell ${i}`);assert.equal(x?.y,y?.y,`height at cell ${i}`);compared++;
  }
  assert.ok(compared>5000);
});

test('OPSQ Quán Hoa keeps one textured core floor above the granite', () => {
  const src=fs.readFileSync('js/lm/quanhoa.js','utf8'),block=src.split('// ---------- NỀN LÁT:')[1].split('// ---------- 5 KI-ỐT')[0];
  assert.equal((block.match(/B\.quad\(/g)||[]).length,1);
  assert.ok(!block.includes('PY + .008'));
  assert.match(block,/PY = 0\.065/);assert.match(block,/lodTier\('core'\)/);assert.match(block,/B\.use\('qh_pave', paving\(\)\)/);
  assert.doesNotMatch(block,/lodTier\('near'\)/);
});

test('OPSQF C5 uses canonical surface keys while still catching replaced protected surfaces', () => {
  const base=clean(),c=clean();
  change(base,17,115,{0:19,3:hit(base,{mesh:'lmp_quanhoa_qh_pave_near',material:'qh_pave',y:2038})});
  change(c,17,115,{0:19,3:hit(c,{mesh:'lmp_quanhoa_qh_pave',material:'qh_pave',y:2065})});
  assert.equal(checkGround(c,{base}).stats.counts.C5,0);
  change(c,17,115,{3:hit(c,{mesh:'lmp_other_qh_pave',material:'qh_pave',y:2065})});
  catches(c,'C5',{base});
});

test('OPSQF preserved Opera steps bound the paving, but new coplanar overlaps still fail', () => {
  const base=clean(),c=clean();
  for(const f of [base,c])change(f,17,115,{3:hit(f,{mesh:'lmp_nhahat_stone',material:'lm_stone',y:2300})});
  const r=checkGround(c,{base});
  assert.equal(r.stats.counts.C1,0);assert.equal(r.stats.counts.C8,0);
  change(c,16,115,{4:hit(c,{mesh:'new_overlap',y:2045})});catches(c,'C3',{base});
  change(c,17,115,{3:hit(c,{mesh:'lmp_nhahat_stone',material:'lm_stone',y:2310})});
  catches(c,'C5',{base});
});

// GFX-N2 (owner-approved art fix, 18/11/2026): real 52.5 cm slabs with thin joints replace the 4.2 m slabs
// and 6 px/.7 joints, which read as a giant dark grid. Neutral independent tones and sampling stay pinned.
test('OPSQF granite painter has distinct neutral slabs, thin joints and anisotropic sampling', async () => {
  const {runInNewContext}=await import('node:vm');
  const {localRandom}=await import('../js/rng_local.js');
  const root=process.env.OPSQF_SOURCE_ROOT||'.';
  const source=fs.readFileSync(`${root}/js/world.js`,'utf8');
  const anchor='const sqTex = makeTex(512, 512,',at=source.indexOf(anchor);
  assert.ok(at>=0,'granite painter exists');
  const tail=source.slice(at+anchor.length),end=/\n\s*\}\);/.exec(tail);
  const commands=[],g=new Proxy({}, {set(o,k,v){o[k]=v;commands.push([k,v]);return true;},get(o,k){return o[k]??((...args)=>commands.push([k,...args]));}});
  runInNewContext('const paint='+tail.slice(0,end.index+end[0].lastIndexOf('}')+1)+';paint(g,512,512)',{g,localRandom,Math});
  assert.ok(commands.some(c=>c[0]==='fillStyle'&&c[1]==='#a8a8a4'),'neutral granite ground');
  const tones=commands.filter(c=>c[0]==='fillStyle'&&/^rgb\(/.test(c[1])).map(c=>c[1]);
  assert.ok(new Set(tones).size>=8,'slabs vary independently');
  const field=[],course=[];
  for(const tone of tones){const [r,green,b]=tone.match(/\d+/g).map(Number);assert.deepEqual([r-green,green-b],[1,2],'brightness-only variation: '+tone);(green<150?course:field).push(green);}
  assert.equal(field.length,240);assert.equal(course.length,16,'one darker accent course per repeat');
  for(const v of field)assert.ok(Math.abs(v/168-1)<=.05,'field slab '+v);
  for(const v of course)assert.ok(Math.abs(v/132-1)<=.04,'accent course slab '+v);
  const rects=commands.filter(c=>c[0]==='fillRect'),slabs=rects.filter(c=>c[3]===32&&c[4]===32);
  assert.equal(slabs.length,264,'16 x 16 slabs plus eight wrapped half slabs of the running bond');
  const uvMetres=Number(/\(pos\.getX\(i\) - ftX\) \/ ([0-9.]+)/.exec(source)?.[1]);
  assert.equal(uvMetres*slabs[0][3]/512,.525,'one slab spans 0.525 world metres');
  assert.ok(!commands.some(c=>['lineWidth','strokeStyle','stroke','rect'].includes(c[0])),'no stroked grid lines');
  const joints=rects.filter(c=>Math.min(c[3],c[4])===1&&Math.max(c[3],c[4])>=31);
  assert.equal(joints.length,272,'one-pixel joints: 16 courses and 256 slab ends');
  const jointStyle=commands.filter(c=>c[0]==='fillStyle').at(-1)[1],jointAlpha=Number(/^rgba\(\d+,\d+,\d+,([\d.]+)\)$/.exec(jointStyle)?.[1]);
  assert.ok(jointAlpha>0&&jointAlpha<=.5,'thin joints stay subtle: '+jointStyle);
  assert.ok(commands.indexOf(joints[0])>commands.lastIndexOf(slabs.at(-1)),'joints are drawn over the slabs');
  const sampling=/sqTex\.anisotropy\s*=\s*TIER\s*>=\s*2\s*\?\s*(\d+)\s*:\s*(\d+)/.exec(source);
  assert.ok(sampling,'tier-specific anisotropy is explicit');
  assert.ok(+sampling[1]>=8&&+sampling[1]<=16,'full tiers use anisotropy 8–16');
  assert.ok(+sampling[2]>=4,'every lower tier keeps at least anisotropy 4');
});

test('OPSQFUF slab atlas keeps a stable far-mip tone without shared RNG', async () => {
  const {runInNewContext}=await import('node:vm');
  const {localRandom}=await import('../js/rng_local.js');
  const source=fs.readFileSync(`${process.env.OPSQF_SOURCE_ROOT||'.'}/js/world.js`,'utf8');
  const match=/const sqTex = makeTex\((\d+), (\d+),/.exec(source);
  assert.ok(match,'production slab painter exists');
  assert.deepEqual(match.slice(1).map(Number),[512,512],'512 px atlas: same texture memory as before GFX-N2');
  const tail=source.slice(match.index+match[0].length),end=/\n\s*\}\);/.exec(tail);
  const code='const paint='+tail.slice(0,end.index+end[0].lastIndexOf('}')+1)+';paint(g,512,512)';
  const draw=()=>{
    const commands=[],g=new Proxy({}, {set(o,k,v){o[k]=v;commands.push([k,v]);return true;},get(o,k){return o[k]??((...args)=>commands.push([k,...args]));}});
    const math=Object.create(Math);math.random=()=>{throw Error('shared RNG consumed');};
    runInNewContext(code,{g,localRandom,Math:math});return commands;
  };
  const commands=draw();assert.deepEqual(draw(),commands);
  const tones=commands.filter(c=>c[0]==='fillStyle'&&/^rgb\(/.test(c[1])).map(c=>c[1].match(/\d+/g).map(Number));
  assert.equal(tones.length,256);
  // GFX-N2: slabs are 32 px, so far mips average them. The fully minified tone must stay near the field
  // tone (no darkening or brightening with distance); only the accent course differs from the field.
  const lumas=tones.map(([r,g,b])=>.2126*r+.7152*g+.0722*b),neutral=.2126*169+.7152*168+.0722*166;
  const fieldLumas=lumas.filter(y=>y>150),mean=lumas.reduce((a,b)=>a+b,0)/lumas.length;
  assert.equal(fieldLumas.length,240);
  assert.ok(Math.max(...fieldLumas)-Math.min(...fieldLumas)>=neutral*.05,'independent slab tones remain visible up close');
  for(const y of fieldLumas)assert.ok(Math.abs(y/neutral-1)<=.05);
  assert.ok(Math.abs(mean/neutral-1)<=.03,'far-mip average stays within 3% of the field tone');
  assert.ok(!commands.some(c=>c[0]==='lineWidth'||c[0]==='stroke'),'no stroked grid survives into the mips');
  assert.doesNotMatch(code,/Math\.random/);
});

test('OPSQFUF basin keeps one white merged mesh with smooth stem normals and fewer triangles', async () => {
  await import('./net/register.mjs');
  const THREE=await import('../lib/three.module.js');
  const {mergeGeometries}=await import('../lib/jsm/utils/BufferGeometryUtils.js');
  const {runInNewContext}=await import('node:vm');
  const source=fs.readFileSync(`${process.env.OPSQF_SOURCE_ROOT||'.'}/js/world.js`,'utf8');
  const block=source.slice(source.indexOf('    const white2 = mat(0xfdf6e0);'),source.indexOf('    const poolWater =',source.indexOf('const sqTex = makeTex(')));
  const meshes=[],context={THREE,mergeGeometries,mat:c=>new THREE.MeshLambertMaterial({color:c}),scene:{add:o=>meshes.push(o)},ftX:17,ftZ:115,LAND_H:2};
  runInNewContext(block+';globalThis.stemGeometry=stem;globalThis.innerGeometry=inner;',context);
  assert.equal(meshes.length,1,'column and bowls share the basin draw');
  const pool=meshes[0],g=pool.geometry;
  assert.equal(pool.name,'opera_fountain_basin');assert.equal(pool.material.color.getHex(),0xfdf6e0);
  assert.ok(!pool.userData.noMerge&&!pool.userData.dyn);assert.ok(!g.attributes.color);
  assert.ok(g.index.count/3<=704,`basin triangle budget: ${g.index.count/3}`);
  const sg=context.stemGeometry,p=sg.attributes.position,n=sg.attributes.normal;
  assert.equal(sg.parameters.radialSegments,16);
  let stem=0;
  for(let i=0;i<(sg.parameters.radialSegments+1)*(sg.parameters.heightSegments+1);i++)if(p.getY(i)<1.39){
    assert.ok(n.getY(i)>=.35,'stem normals blend upward below the lower bowl');
    assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);stem++;
  }
  assert.ok(stem>0,'probe the real lower stem vertices');
  const wall=context.innerGeometry.parameters;
  const water=Number(/const poolWater = new THREE.Mesh\(new THREE.CylinderGeometry\(([\d.]+)/.exec(source)?.[1]);
  assert.ok(water>=4.32&&water<=4.38);
  assert.ok(water<=wall.radiusTop*Math.cos(Math.PI/wall.radialSegments)-.02,'water clears wall faces by 2 cm, including polygon midpoints');
});

test('GFX-N2 plaza stone is lit only by scene lights and its byte restoration is exact', () => {
  const source=fs.readFileSync('js/world.js','utf8'),lines=source.split('\n');
  const at=lines.findIndex(line=>line.includes("stone.name = 'opera_plaza_stone';"));
  assert.ok(at>0&&lines.filter(line=>line.includes('opera_plaza_stone')).length===1,'one plaza stone material');
  const material=lines.slice(at-1,at+2).join('\n');
  assert.ok(material.includes('new THREE.MeshLambertMaterial({ map: sqTex, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });'));
  assert.ok(material.includes("border.name = 'opera_plaza_border';"),'border is the adjacent clone');
  assert.doesNotMatch(material.replace(/\/\/.*/g,''),/emissive/i,'no self-illumination: night follows lamps and ambient like the sidewalks');
  const prior=beforeGfxN2World(source);
  assert.notEqual(prior,source);assert.equal(prior.split('\n').length,lines.length,'line pins below the plaza do not move');
  assert.ok(prior.includes('emissive: 0x56524c, emissiveIntensity: 1.28')&&prior.includes('pos.getX(i) / 16.8;'));
  assert.throws(()=>beforeGfxN2World(prior),{code:'ERR_ASSERTION'},'restoration applies exactly once');
  assert.throws(()=>beforeGfxN2World(source.replace('/ 8.4;','/ 8.5;')),{code:'ERR_ASSERTION'},'a further paving edit needs fresh review');
});
