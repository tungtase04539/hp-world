import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('OPSQ single square paving', () => {
  const src = fs.readFileSync('js/world.js', 'utf8');
  assert.ok(!/CircleGeometry\(55\b/.test(src) && !src.includes("'opera_sq_stone'"), 'OPSQ legacy disc/quad still present');
});

const { checkGround } = await import('../tools/qa/opsq_ground_check.mjs');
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
  for(const [x,z] of [[-120,130],[120,60],[0,-30]])assert.equal(inOperaPlaza(x,z),false);
  assert.equal(OPERA_PLAZA_DY,.045);
  assert.equal(footSurfaceLevel({ground:2,deck:-Infinity,terrain:2,plaza:true}),2.045);
});

function clean() {
  const cells=Array.from({length:441},(_,i)=>i%21===0||i%21===20||i<21||i>=420?1:0);
  return {schema:1,landH:2,tier:3,grid:[7,105,21,21],states:[[3,0,2045,0,-1],[3,250,2250,1,-1]],cells,hits:[{y:2045,mesh:'lm_opera_square_paving',material:'opera_plaza_stone',group:0,near:false,polygonOffset:[1,1]},{y:2250,mesh:'sidewalk',material:'sidewalk',group:0,near:false,polygonOffset:null}],paving:[{mesh:'lm_opera_square_paving',castShadow:false,groups:2}],fountain:{waterTop:2920,copingTop:3080,down:[{x:17,z:115,y:2920,mesh:'opera_fountain_water'}]}};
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
  const base=fixture('base_t3'),a=fixture('after_t3'),b=fixture('after_t1');
  const hash=createHash('sha256').update(['js/world.js','js/foot_surface.js','js/lm/quanhoa.js'].map(f=>fs.readFileSync(f)).join('\n')).digest('hex');
  assert.equal(a.sourceHash,hash);assert.equal(b.sourceHash,hash);
  for(const c of [a,b]) {const result=checkGround(c,{base});assert.ok(result.ok,JSON.stringify(result.fails.slice(0,12)));assert.deepEqual(c.scan.missing,[]);assert.equal(c.paving.length,1);assert.equal(c.paving[0].groups,2);assert.equal(c.fountain.waterTop,2920);assert.equal(c.fountain.copingTop,3080);}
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
  assert.match(block,/PY = 0\.065/);assert.match(block,/band\('core'\)/);assert.match(block,/B\.use\('qh_pave_near', paving\(\)\)/);
  assert.doesNotMatch(block,/band\('near'\)/);
});
