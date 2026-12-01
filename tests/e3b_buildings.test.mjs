// E3b: các hợp đồng dữ liệu/geometry; chạy trực tiếp với Node, không browser hay mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodeRB, ROOF } from '../js/buildings_data.js';
import * as RB from '../js/buildings_real.js';
import { HERO, HERO_META } from '../js/herokit_data.js';
import { ROADS_DT } from '../js/mapdata.js';
import * as anchors from '../js/anchorwalls.js';
import { facadeLine } from '../js/xsection.js';
import { centroid, absArea, clipStrip, pointInPoly, segDist } from '../tools/bgeom.mjs';
import { keepFates } from '../tools/qa/e3b/keep_fates.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), D = decodeRB(RB.RB_B64);
const buildings = Array.from({ length: D.nB }, (_, b) => {
  const pts = []; for (let v=D.vStart[b];v<D.vStart[b+1];v++) pts.push([D.x[v],D.z[v]]);
  return { b, pts, c: centroid(pts), area: absArea(pts), floors: D.floors[b], roof: D.roof[b] & 15 };
});
const nearest = c => buildings.reduce((a,b) => Math.hypot(...a.c.map((v,i)=>v-c[i])) < Math.hypot(...b.c.map((v,i)=>v-c[i])) ? a : b);
test('E3b #8: ba footprint bệnh viện giữ nền, đúng tầng chủ dự án và mái bằng', () => {
  // Tâm DIỆN TÍCH tính từ geometry OSM; 1019670902 khác trung bình đỉnh trong probe cũ.
  for (const [id,c,area,lo,hi] of [[1019670903,[-945.427,469.058],2043.484,15,18],[1019670902,[-944.632,523.379],1072.484,6,8],[1019670905,[-982.790,402.913],741.203,9,11]]) {
    const b=nearest(c); assert.ok(Math.hypot(b.c[0]-c[0],b.c[1]-c[1])<=3, `${id}: tâm sai`);
    assert.ok(Math.abs(b.area/area-1)<=0.1, `${id}: diện tích sai`);
    assert.ok(b.floors>=lo&&b.floors<=hi, `${id}: ${b.floors} tầng, cần ${lo}–${hi}`);
    assert.ok([ROOF.FLAT,ROOF.FLAT_PARAPET].includes(b.roof), `${id}: mái ${b.roof}`);
  }
});
test('E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích', async () => {
  const f=await keepFates(root);
  assert.equal(f.count,HERO_META.keepN); assert.equal(f.counts.unexplained || 0,0, JSON.stringify(f.rows.filter(r=>r.fate==='unexplained')));
  assert.equal(HERO_META.keepGone,f.retired.length);
  assert.equal(HERO_META.keepRetired,f.retired.length);
  for (const r of f.retired) assert.ok(r.reason.length>=30 && f.rows.some(q=>q.fate==='retired'&&q.centroid[0]===r.x&&q.centroid[1]===r.z));
});
test('E3b B: cổng pano_153 khớp tường, mở đủ bề rộng và world dùng helper', () => {
  const g=RB.RB_PARCELS.gates.find(g=>g[4]===4); assert.ok(g);
  const segments=anchors.cbWallSegments(ROADS_DT);
  const s=segments.reduce((a,b)=>segDist(g[0],g[1],a.ax,a.az,a.bx,a.bz)<segDist(g[0],g[1],b.ax,b.az,b.bx,b.bz)?a:b);
  assert.ok(segDist(g[0],g[1],s.ax,s.az,s.bx,s.bz)<=0.15);
  assert.ok(Math.acos(Math.min(1,Math.abs(Math.cos(g[2])*s.ux+Math.sin(g[2])*s.uz)))<=2*Math.PI/180);
  assert.equal(typeof anchors.cbWallPieces,'function','chưa có helper mở khe tường mỏ neo');
  const pieces=anchors.cbWallPieces(ROADS_DT,RB.RB_PARCELS.gates).filter(p=>p.name==='cb_wall_dbp');
  const project=(x,z)=>(x-g[0])*s.ux+(z-g[1])*s.uz, gap=g[3]/2+0.6;
  for (const p of pieces) {
    const a=project(p.ax,p.az),b=project(p.bx,p.bz);
    assert.ok(Math.max(a,b)<=-gap+0.02||Math.min(a,b)>=gap-0.02,`tường xuyên khe: ${a},${b}`);
  }
  // Cổng loại 4 có trụ rộng 1 m, nên khe thực tế còn ôm cả trụ + 2 cm tránh cap trùng mặt.
  const pillarGap=g[3]/2+1.02;
  assert.ok(pieces.some(p=>p.gateEnd&&Math.abs(project(p.bx,p.bz)+pillarGap)<0.03));
  assert.ok(pieces.some(p=>p.gateStart&&Math.abs(project(p.ax,p.az)-pillarGap)<0.03));
  const world=fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8'), fn=world.slice(world.indexOf('const cbWallRun ='),world.indexOf('// === cb1:',world.indexOf('const cbWallRun =')));
  assert.match(fn,/cbWallPieces\(/); assert.match(fn,/addCollider/);
  assert.match(world,/import \* as [A-Za-z_]+ from '\.\/buildings_real\.js'/);
});
// Phần mặt Trần Phú trong polygon gốc, 12 m sau facadeLine; giới hạn bằng đoạn đường đối diện chính footprint.
function frontageArea(P) {
  let sum=0;
  for (const road of ROADS_DT.filter(r=>r.name==='Phố Trần Phú'||r.n==='Phố Trần Phú')) for(let i=0;i+1<road.pts.length;i++) {
    const a=road.pts[i],b=road.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if (Math.hypot((a[0]+b[0])/2-660,(a[1]+b[1])/2+260)>85)continue;
    const u=[(b[0]-a[0])/L,(b[1]-a[1])/L], n=[-u[1],u[0]], sign=(690-a[0])*n[0]+(-245-a[1])*n[1]>=0?1:-1;
    const local=P.map(p=>[(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],sign*((p[0]-a[0])*n[0]+(p[1]-a[1])*n[1])]);
    for(const q of clipStrip(local,1,0,0,L).flatMap(p=>clipStrip(p,0,1,facadeLine(road),facadeLine(road)+12))) if(q.length>=3)sum+=absArea(q);
  }
  return sum;
}
test('E3b C: dãy lô nhỏ Trần Phú ở mặt phố, thân khách sạn còn phía sau', () => {
  const local=buildings.filter(b=>Math.hypot(b.c[0]-690,b.c[1]+245)<110), front=local.filter(b=>frontageArea(b.pts)>1);
  assert.ok(front.length>0,'không tìm thấy dải mặt tiền theo tên phố');
  assert.ok(!front.some(b=>b.area>=1500), JSON.stringify(front.filter(b=>b.area>=1500).map(b=>({c:b.c,area:b.area}))));
  assert.ok(front.filter(b=>b.floors>=2&&b.floors<=5).length>=5,'chưa đủ năm lô nhà ống');
  const hotel=local.find(b=>b.area>=3000&&frontageArea(b.pts)<1);assert.ok(hotel,'mất thân khách sạn phía sau');
  assert.ok(hotel.floors>=5); const fp=D.fpE[hotel.b]; assert.ok(fp>=0);assert.equal(D.fp.style[fp],7,'hotel_tower để runtime chọn RS.HOTEL');
  assert.ok(HERO.some(h=>h[2]===6&&Math.hypot(h[0]/10-hotel.c[0],h[1]/10-hotel.c[1])<=0.6),'keep hotel phải theo thân còn sống');
  assert.equal(HERO_META.keepGone,2); assert.equal(HERO_META.keepRetired,2);
});
test('E3bFFU C: hotel hero chỉ thuộc thân Trần Phú hotel block / OSM 737465374', () => {
  const target=RB.RB_HERO_CARRY_OSM['737465374:hotel'].to;
  const body=nearest(target.map(v=>v/10));
  assert.ok(body.area>=3000&&body.floors>=5,'khóa carry phải trỏ vào thân');
  const hotels=HERO.filter(h=>h[2]===6&&Math.hypot(h[0]/10-690,h[1]/10+245)<=110);
  assert.equal(hotels.length,1,'hotel trên lô nhỏ phải bỏ hoặc đổi thành store');
  for(const h of hotels)assert.equal(nearest([h[0]/10,h[1]/10]).b,body.b,'hotel gán nhầm lô mặt phố');
});
test('E3bFFU C: mọi điểm tiêu hero trong đĩa bám mép footprint của chính nó', () => {
  const local=HERO.filter(h=>Math.hypot(h[0]/10-690,h[1]/10+245)<=110);
  assert.ok(local.length>0);
  for(const h of local) {
    const b=nearest([h[0]/10,h[1]/10]);
    assert.ok(Math.hypot(b.c[0]-h[0]/10,b.c[1]-h[1]/10)<=0.6,'hero không khớp footprint');
    const d=Math.min(...b.pts.map((p,i)=>segDist(h[6]/10,h[7]/10,...p,...b.pts[(i+1)%b.pts.length])));
    assert.ok(d<=1,`hero ${h.slice(0,3)}: điểm tiêu cách mép ${d} m`);
    // Carry hotel cũng phải snap thật, sai số chỉ còn lượng tử dm (tối đa √2 × 0,05 m).
    if(h[2]===6)assert.ok(d<=Math.SQRT2/20+1e-5,`carry hotel chưa snap vào thân: ${d} m`);
  }
});
test('E3bF C: cổng kind-1 Trần Phú và tường còn nguyên, lô mới không đè cổng', () => {
  const gate=[651.26,-263.68,-0.9648,4.58,1,0,0,1],wall=[1,1,642.58,-251.15,659.95,-276.22];
  assert.deepEqual(RB.RB_PARCELS.gates.find(g=>g[4]===1&&Math.hypot(g[0]-gate[0],g[1]-gate[1])<0.1),gate);
  assert.ok(RB.RB_PARCELS.walls.some(w=>JSON.stringify(w)===JSON.stringify(wall)),'mất tường sở hữu cổng');
  for(let s=-gate[3]/2-0.5;s<=gate[3]/2+0.5;s+=0.25) {
    const x=gate[0]+Math.cos(gate[2])*s,z=gate[1]+Math.sin(gate[2])*s;
    assert.ok(!buildings.some(b=>Math.hypot(b.c[0]-x,b.c[1]-z)<110&&pointInPoly(b.pts,x,z)),'footprint đè ô cổng');
  }
});
test('E3b D: footprint Hoàng Diệu được giữ, lỗ vùng giải toả ôm cả nhà cộng 1,5 m', async () => {
  const zone=await import('../js/hdzone.js').catch(()=>null);assert.ok(zone,'chưa có vùng giải toả dùng chung');
  const candidates=JSON.parse(fs.readFileSync(new URL('./e3b_hd_candidates.json',import.meta.url)));
  const kept=candidates.filter(c=>c.status==='restore'); assert.ok(kept.length>0,'chưa quyết định nhà có ảnh ủng hộ');
  assert.equal(zone.HD_KEEP.length,kept.length);
  for(const c of kept) {
    const b=nearest(c.c);assert.ok(Math.hypot(b.c[0]-c.c[0],b.c[1]-c.c[1])<=2,c.id+': mất footprint');
    assert.equal(b.floors,c.floors,c.id+': tầng không theo ảnh');
    for(const [x,z] of b.pts)for(let j=0;j<32;j++){const a=j*Math.PI/16;assert.equal(zone.clearedZone(x+1.5*Math.cos(a),z+1.5*Math.sin(a)),false,c.id+': lỗ thiếu lề');}
  }
  const old=(x,z)=>{const dx=x-315,dz=z+809.5,a=dx*0.9795-dz*0.2012,c=-dx*0.2012-dz*0.9795;return a>=-10&&a<=360&&c>=7&&c<=140&&(x-636.5)**2+(z+894.7)**2>=400;};
  const inHole=(x,z)=>zone.HD_KEEP.some(k=>pointInPoly(k.pts,x,z)||k.pts.some((p,i)=>{const q=k.pts[(i+1)%k.pts.length];return segDist(x,z,...p,...q)<=1.5+1e-7;}));
  for(let x=260;x<=690;x+=2)for(let z=-1030;z<=-800;z+=2)if(!inHole(x,z))assert.equal(zone.clearedZone(x,z),old(x,z),`đổi ngoài lỗ ${x},${z}`);
  const world=fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8'), gen=fs.readFileSync(new URL('../tools/process_buildings.mjs',import.meta.url),'utf8');
  assert.match(world,/from '\.\/hdzone\.js'/);assert.match(gen,/from '\.\.\/js\/hdzone\.js'/);
  assert.doesNotMatch(world,/const clearedZone\s*=/);assert.doesNotMatch(gen,/function clearedZone\(/);
});
