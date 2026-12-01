import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// Vị trí đo độc lập trong khung NHNN: mặt hiên +X, mặt dài -X, hai cánh
// Bến Bính và hai cạnh hồi 1 m. Đã lùi 15 cm; bỏ phần bị attic 10 m che.
const visible = new Map([
  [2, [[-15.5, 17.55], [15.5, 17.55]]],
  [7, [[24.15, 9.5], [24.15, -12]]],
  [10, [[15.5, -21.85], [7, -21.85]]],
  [11, [[6.85, -22], [6.85, -23]]],
  [12, [[7, -22.85], [-7, -22.85]]],
  [13, [[-6.85, -23], [-6.85, -22]]],
  [14, [[-7, -21.85], [-15.5, -21.85]]],
  [15, [[-25.35, -12], [-25.35, 9.5]]],
]);
const probe = `
  await import('./tests/net/register.mjs');
  const { Builder } = await import('./js/lm/kit.js');
  const nhnn = await import('./js/lm/nhnn.js');
  const B = new Builder({ox:0,oz:0,th:0,y0:0}), solids=[], plants=[];
  const k = {world:{lmFit:{nhnn:{cx:0,cz:0,th:0}}},frame(){},builder:()=>B,
    toWorld:(x,z)=>[x,z],roadAt:()=>0,solid:(...v)=>solids.push(v),plant:(...v)=>plants.push(v)};
  const info = nhnn.default.build(k), cards=[], masonry=[];
  for (const [key,b] of B.bufs) for(let t=0;t<b.i.length;t+=3) {
    const ids=b.i.slice(t,t+3), p=ids.map(i=>b.p.slice(i*3,i*3+3));
    if(key==='nn_detail|core' && ids.every(i=>b.u[i*2]>=0 && b.u[i*2]<=.125) &&
       p.every(v=>v[1]>=16.98-1e-6 && v[1]<=17.72+1e-6)) cards.push(p);
    const c=[0,1,2].map(j=>p.reduce((n,v)=>n+v[j],0)/3);
    if(key==='nn_ashlar|core' && c[1]>17 && c[1]<17.6) masonry.push(c);
  }
  const buffers=[...B.bufs].filter(([,b])=>b.i.length);
  console.log(JSON.stringify({plan:nhnn.roofEdgePlan?.()??null,info,solids,plants,cards,masonry,
    tris:buffers.reduce((n,[,b])=>n+b.i.length/3,0),keys:buffers.map(([k])=>k).sort(),
    finite:buffers.every(([,b])=>[b.p,b.n,b.c,b.u].every(a=>a.every(Number.isFinite)))}));
`;
function project(p, a, b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  return { along:((p[0]-a[0])*dx+(p[2]-a[1])*dz)/length,
    across:Math.abs((p[0]-a[0])*dz-(p[2]-a[1])*dx)/length, length };
}
for (const tier of [1,3]) {
  const r=spawnSync(process.execPath,['--input-type=module','-e',probe],{cwd:root,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:30000});
  assert.equal(r.status,0,r.stdout+r.stderr);
  const built=JSON.parse(r.stdout.trim());
  test(`E8 TIER ${tier}: roofEdgePlan công khai đủ mép, cắt lan can tại attic`,()=>{
    assert.ok(Array.isArray(built.plan),'thiếu roofEdgePlan()');
    const rails=built.plan.filter(e=>e.type==='balustrade');
    assert.deepEqual(rails.map(e=>e.idx),[...visible.keys()]);
    assert.equal(rails.find(e=>e.idx===15).length,21.5);
    assert.equal(rails.find(e=>e.idx===7).length,21.5);
    for(const idx of [10,14])assert.equal(rails.find(e=>e.idx===idx).length,8.5);
    for(const idx of [11,13])assert.equal(rails.find(e=>e.idx===idx).length,1);
    assert.deepEqual([...new Set(built.plan.map(e=>e.idx))],[...Array(16).keys()]);
  });
  for(const [idx,[a,b]] of visible) test(`E8 TIER ${tier}: cạnh ${idx} có con tiện thật suốt phần mái lộ, không còn tường đặc`,()=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const spans=built.cards.map(tri=>tri.map(p=>project(p,a,b)))
      .filter(ps=>ps.every(p=>p.across<1e-6))
      .map(ps=>[Math.min(...ps.map(p=>p.along)),Math.max(...ps.map(p=>p.along))])
      .filter(([lo,hi])=>hi>0 && lo<length).sort((a,b)=>a[0]-b[0]);
    let end=0;
    for(const [lo,hi] of spans){assert.ok(lo<=end+1e-6,`khe lan can ${idx}: ${end}..${lo}`);end=Math.max(end,hi);}
    assert.ok(end>=length-1e-6,`thiếu con tiện cạnh ${idx}: chỉ phủ ${end}/${length} m`);
    assert.equal(built.masonry.filter(p=>{const q=project(p,a,b);return q.across<.31&&q.along>.2&&q.along<length-.2;}).length,0,'tường đặc che mất khe con tiện');
  });
  test(`E8 TIER ${tier}: tăng trong trần riêng, giữ 5 bucket và va chạm`,()=>{
    const baseline=tier===1?11333:15409, delta=tier===1?1200:3000;
    assert.ok(built.tris<=baseline+delta,`${built.tris} > ${baseline}+${delta}`);
    assert.ok(built.tris<=(tier===1?16000:45000));
    assert.deepEqual(built.keys,['flat|core','glass|core','nn_ashlar|core','nn_detail|core','stucco|core']);
    assert.equal(built.finite,true);
    assert.deepEqual(built.info.body,[51,41.5]);assert.equal(built.info.top,18.5);
    assert.equal(built.solids.length,2);assert.equal(built.solids[0][1],17.74);
    assert.equal(built.plants.length,2);
  });
}
