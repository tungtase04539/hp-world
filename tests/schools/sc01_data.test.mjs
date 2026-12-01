await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dataURL = new URL('../../js/schools/data.js', import.meta.url);
const data = await import(dataURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === dataURL.href) return {};
  throw error;
});
const { BUILDINGS, ROADS_DT, LM_FACE } = await import('../../js/mapdata.js');
const { LM_POLY } = await import('../../js/landmark_polys.js');
const { facadeLine } = await import('../../js/xsection.js');
const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
const { BRAND_WATCH } = await import('../../js/brands.js');
const { ShapeUtils, Vector2 } = await import('../../lib/three.module.js');
const schools = () => { assert.ok(Array.isArray(data.SCHOOLS), 'SCHOOLS exists'); return data.SCHOOLS; };
const read = file => readFileSync(path.join(root, file), 'utf8');
const pairs = flat => Array.from({ length: flat.length / 2 }, (_, i) => flat.slice(i * 2, i * 2 + 2));
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const signed = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
function inside(p, P) {
  let result = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}
function project(p, a, b) {
  const u = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1)));
  const q = [a[0] + t * u[0], a[1] + t * u[1]];
  return { q, d: Math.hypot(q[0] - p[0], q[1] - p[1]) };
}
const edgeDist = (p, P) => Math.min(...P.map((a, i) => project(p, a, P[(i + 1) % P.length]).d));
const polyDist = (p, P) => inside(p, P) ? 0 : edgeDist(p, P);
function centroid(P) {
  let x = 0, z = 0, area = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], c = a[0] * b[1] - b[0] * a[1];
    area += c; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c;
  }
  return [x / (3 * area), z / (3 * area)];
}
function intersects(a, b, c, d) {
  const on = (p, q, r) => Math.abs(cross(p, q, r)) < 1e-7 && r[0] >= Math.min(p[0], q[0]) - 1e-7 && r[0] <= Math.max(p[0], q[0]) + 1e-7 && r[1] >= Math.min(p[1], q[1]) - 1e-7 && r[1] <= Math.max(p[1], q[1]) + 1e-7;
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0 || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
}
// Earcut in the committed Three library is independent of the generator's ear clipping.
function triangles(P) {
  return ShapeUtils.triangulateShape(P.map(p => new Vector2(...p)), []).map(t => {
    const T = t.map(i => P[i]); return signed(T) > 0 ? T : T.reverse();
  });
}
function intersectionArea(P, Q) {
  let sum = 0;
  for (const T of triangles(P)) for (const U of triangles(Q)) {
    let clipped = T;
    for (let i = 0; i < 3; i++) {
      const a = U[i], b = U[(i + 1) % 3], before = clipped; clipped = [];
      for (let j = 0; j < before.length; j++) {
        const p = before[j], q = before[(j + 1) % before.length], cp = cross(a, b, p), cq = cross(a, b, q);
        if (cp >= 0) clipped.push(p);
        if ((cp >= 0) !== (cq >= 0)) {
          const t = cp / (cp - cq); clipped.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
        }
      }
    }
    sum += Math.abs(signed(clipped));
  }
  return sum;
}
const ranks = { p: 5, s: 4, t: 3, r: 2, w: 1, h: 0 };
const segments = ROADS_DT.flatMap(way => way.pts.slice(1).map((b, i) => ({ a: way.pts[i], b, fl: facadeLine(way), rank: ranks[way.c] })));
function segmentDist(a, b, c, d) {
  return intersects(a, b, c, d) ? 0 : Math.min(project(a, c, d).d, project(b, c, d).d, project(c, a, b).d, project(d, a, b).d);
}
const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// This must stay first and fail as an assertion when the generated module is absent.
test('SC01 core school count', () => {
  const n=(data.SCHOOLS??[]).filter(s=>s.zone==='core').length;
  assert.ok(n>=38,'SC01 core schools '+n+' < 38');
});

test('SC01FU at most eight core schools remain gate-only', () => {
  const only=schools().filter(s=>s.zone==='core'&&s.synth===2);
  assert.ok(only.length<=8, 'SC01FU gate-only '+only.length+' > 8: '+only.map(s=>s.id).join(', '));
});

test('SC01 levels reject ambiguity and names retain school types and qualifiers', async () => {
  schools();
  const { levelOf, namesFor, nonSchool } = await import('../../tools/gen_schools.mjs');
  for (const name of ['Viện nghiên cứu','Học viện nghiên cứu','Trường Chính trị','KTX A','Ký túc xá A','Sân trường A','Đường A','Phố A','Ton Duc Thang Street']) assert.equal(nonSchool(name),true,name);
  assert.equal(nonSchool('Trường THCS Nguyễn Viện'),false,'a type word in a proper name is retained');
  for (const [name, lv] of [
    ['Mâm non tư thục Thanh Xuân','mn'], ['Mẫu giáo Kim Đồng','mn'], ['Nhà trẻ Hoa Lan','mn'],
    ['MN Kim Đồng','mn'], ['TH Nguyễn Du','th'], ['THCS Trương Công Định','thcs'],
    ['THPT Lương Thế Vinh','thpt'], ['Trường chuyên Trần Phú','thpt'], ['Trường năng khiếu Trần Phú','thpt'],
    ['Trường liên cấp A','lc'], ['Trung cấp du lịch','voc'], ['Cao đẳng Y tế','voc'],
    ['Trung tâm dạy nghề','voc'], ['Trung tâm GDTX','voc'],
  ]) assert.equal(levelOf(name,'school'),lv,name);
  assert.equal(levelOf('', 'kindergarten'), 'mn');
  assert.equal(levelOf('', 'college'), 'voc'); assert.equal(levelOf('', 'university'), 'voc');
  assert.equal(levelOf('Unknown', 'school', 'lc'), 'lc');
  assert.throws(()=>levelOf('Unknown','school'), /Unresolved school level/);
  assert.throws(()=>levelOf('TH A','school','unknown'), /Invalid level override/);
  assert.equal(namesFor('Trường Trường THCS THCS Ngô Quyền','thcs').vi,'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN');
  assert.equal(namesFor('Trường mẫu giáo Thượng Lý','mn').vi,'TRƯỜNG MẪU GIÁO THƯỢNG LÝ');
  assert.equal(namesFor('Nhà trẻ hoa lan','mn').vi,'TRƯỜNG NHÀ TRẺ HOA LAN');
  assert.equal(namesFor('Trường chuyên Trần Phú','thpt').vi,'TRƯỜNG TRUNG HỌC PHỔ THÔNG CHUYÊN TRẦN PHÚ');
  assert.equal(namesFor('Trung cấp du lịch Hải Phòng','voc').vi,'TRƯỜNG TRUNG CẤP DU LỊCH HẢI PHÒNG');
  assert.equal(namesFor('Trung tâm dạy nghề Ngô Quyền','voc').vi,'TRUNG TÂM DẠY NGHỀ NGÔ QUYỀN');
  assert.deepEqual(namesFor('Private trade name','mn',true), {vi:'TRƯỜNG MẦM NON',en:'KINDERGARTEN'});
});

test('SC01 inferred campuses pull sides and refuse impossible road clearance', async () => {
  schools();
  const { synthCampus } = await import('../../tools/gen_schools.mjs');
  const building={P:[[5000,5000],[5010,5000],[5010,5020],[5000,5020]],center:[5005,5010]};
  const neighbour={center:[5013,5010]};
  const road={a:[4993,4990],b:[4993,5030],fl:3,bounds:[4993,4990,4993,5030]};
  const result=synthCampus(building,{roads:[road],buildings:[building,neighbour]});
  assert.ok(result, 'safe building envelope exists');
  assert.equal(inside(neighbour.center,result),false,'neighbour centroid excluded');
  for (const p of building.P) assert.ok(inside(p,result)&&edgeDist(p,result)>=.5-1e-7,'building buffer retained');
  for(let i=0;i<result.length;i++) assert.ok(segmentDist(result[i],result[(i+1)%result.length],road.a,road.b)>=3.3-1e-7,'road clearance retained');
  const tight={a:[4996.35,4990],b:[4996.35,5030],fl:3,bounds:[4996.35,4990,4996.35,5030]};
  const reduced=synthCampus(building,{roads:[tight],buildings:[building]});
  assert.ok(reduced,'a reduced building buffer recovers a campus');
  for (const p of building.P) assert.ok(inside(p,reduced)&&edgeDist(p,reduced)>=.25-1e-7,'at least 0.25 m from the building');
  for(let i=0;i<reduced.length;i++) assert.ok(segmentDist(reduced[i],reduced[(i+1)%reduced.length],tight.a,tight.b)>=3.3-1e-7,'reduced buffer keeps full road clearance');
  const blocked={a:[4998,4990],b:[4998,5030],fl:3,bounds:[4998,4990,4998,5030]};
  assert.equal(synthCampus(building,{roads:[blocked],buildings:[building]}),null,'road closer than building buffer refuses envelope');
});

test('SC01FU synthetic yards clip roads before rounding and avoid occupied land', async () => {
  const { yardCampuses } = await import('../../tools/gen_schools.mjs');
  assert.equal(typeof yardCampuses,'function','point schools can receive a courtyard');
  const gate={x:5000,z:5000,th:0,w:4};
  const roads=[
    {a:[4990,5003],b:[5010,5003],fl:3,bounds:[4990,5003,5010,5003]},
    // A finite segment's endpoint, rather than its infinite supporting line,
    // is the closest road feature to the yard's center.
    {a:[5007,4994],b:[5010,4994],fl:3,bounds:[5007,4994,5010,4994]},
  ];
  const yards=[...yardCampuses(gate,{roads,buildings:[]})];
  assert.ok(yards.length,'clipping retains a usable courtyard');
  assert.ok(signed(yards[0])<144,'the initial 12 x 12 rectangle was clipped');
  for(const P of yards) {
    assert.ok(signed(P)>=50,'CCW courtyard area');
    for(const p of P) for(const v of p) assert.ok(Math.abs(v*10-Math.round(v*10))<1e-7,'0.1 m coordinates');
    for(const road of roads) {
      assert.equal(inside(road.a,P)||inside(road.b,P),false,'road cannot cross or lie inside the courtyard');
      for(let i=0;i<P.length;i++) assert.ok(segmentDist(P[i],P[(i+1)%P.length],road.a,road.b)>=road.fl+.3-1e-7,'full clearance after rounding');
    }
  }
  const occupied={P:[[4980,4980],[5020,4980],[5020,5010],[4980,5010]]};
  assert.deepEqual([...yardCampuses(gate,{roads,buildings:[occupied]})],[],'a surrounding building cannot become an empty yard');
  const blocked={a:[4980,5000],b:[5020,5000],fl:30,bounds:[4980,5000,5020,5000]};
  assert.deepEqual([...yardCampuses(gate,{roads:[blocked],buildings:[]})],[],'insufficient road-free area keeps the gate-only fallback');
});

test('SC01 schema, seeds and source fingerprints', () => {
  const all = schools(), ids = all.map(s => s.id);
  assert.deepEqual(ids, [...new Set(ids)].sort());
  assert.deepEqual(Object.keys(data.SCHOOLS_SRC).sort(), ['curated', 'features', 'mapdata']);
  for (const [key, file] of Object.entries({ features: 'tools/data/ring/features.json.gz', mapdata: 'js/mapdata.js', curated: 'tools/data/schools_curated.json' })) {
    const bytes = key === 'features' ? readFileSync(path.join(root, file)) : read(file).replace(/\r\n/g, '\n');
    assert.equal(data.SCHOOLS_SRC[key], createHash('sha256').update(bytes).digest('hex').slice(0, 16), key);
  }
  for (const s of all) {
    assert.deepEqual(Object.keys(s).sort(), ['id','lv','zone','synth','seed','poly','blocks','gate','flag','road','roads'].sort(), s.id);
    assert.match(s.id, /^[nwr]\d+$/); assert.equal(s.zone, 'core'); assert.ok(['mn','th','thcs','thpt','lc','voc'].includes(s.lv), s.id);
    assert.ok([0,1,2].includes(s.synth));
    let seed = 2166136261; for (const c of s.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
    assert.equal(s.seed, seed, s.id);
    for (const k of ['x','z','th','w','d']) assert.ok(Number.isFinite(s.gate[k]), s.id + ' gate.' + k);
    assert.ok(Number.isFinite(s.flag.x) && Number.isFinite(s.flag.z));
    assert.equal(s.gate.w, { mn:4, th:5, thcs:6, thpt:7, lc:7, voc:7 }[s.lv]);
    assert.equal(s.road.length, 2); assert.ok(s.roads.length > 0, s.id + ' local roads');
    assert.ok(s.gate.far === undefined || s.gate.far === true);
    if (s.synth === 2) { assert.deepEqual(s.poly, []); assert.deepEqual(s.blocks, []); }
  }
});

test('SC01 campus rings and real building blocks', () => {
  for (const s of schools().filter(s => s.synth !== 2)) {
    const P = pairs(s.poly);
    assert.ok(P.length >= 3 && signed(P) >= 50, s.id + ' positive area >= 50');
    assert.notDeepEqual(P[0], P.at(-1), s.id + ' no closing duplicate');
    for (const n of s.poly) assert.ok(Math.abs(n * 10 - Math.round(n * 10)) < 1e-7, s.id + ' 0.1 m');
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      if (j === i + 1 || i === 0 && j === P.length - 1) continue;
      assert.equal(intersects(P[i], P[(i + 1) % P.length], P[j], P[(j + 1) % P.length]), false, s.id + ' simple');
    }
    for (const [id, Q] of Object.entries(LM_POLY)) assert.ok(intersectionArea(P, Q) <= signed(P) * .01 + 1e-4, s.id + ' landmark overlap ' + id);
    const expected = BUILDINGS.filter(b => inside(centroid(b.p), P));
    assert.equal(s.blocks.length, expected.length, s.id + ' every building centroid inside');
    for (const block of s.blocks) {
      const B = pairs(block.ring);
      assert.ok(signed(B) > 0 && inside(centroid(B), P), s.id + ' block centroid');
      assert.ok(expected.some(b => Math.hypot(...centroid(b.p).map((x, i) => x - centroid(B)[i])) < .15), s.id + ' real footprint');
      const [lo, hi] = { mn:[1,2], th:[2,3], thcs:[3,3], thpt:[3,4], lc:[3,4], voc:[3,4] }[s.lv];
      assert.ok(Number.isInteger(block.fl) && block.fl >= lo && block.fl <= hi, s.id + ' floors');
    }
    if (s.synth === 1) for (const segment of segments) {
      assert.equal(inside(segment.a,P)||inside(segment.b,P),false,s.id+' no road inside synthetic campus');
      for (let i = 0; i < P.length; i++) assert.ok(segmentDist(P[i], P[(i + 1) % P.length], segment.a, segment.b) >= segment.fl + .3-1e-7, s.id + ' synthetic road clearance');
    }
  }
});

test('SC01 road selection, gate clearance and far exceptions', () => {
  let far = 0;
  assert.equal(schools().find(s=>s.id==='w242019416')?.synth,0,'a long edge with a near-road end retains its OSM campus');
  for (const s of schools()) {
    const P = pairs(s.poly), g = [s.gate.x, s.gate.z];
    const chosen = segments.find(r => JSON.stringify([r.a.slice(0,2), r.b.slice(0,2)]) === JSON.stringify(s.road));
    assert.ok(chosen, s.id + ' actual road segment');
    const { q, d } = project(g, ...s.road);
    assert.ok(Math.abs(d - s.gate.d) < .011, s.id + ' gate distance');
    assert.ok(d >= chosen.fl + .29, s.id + ' facade clearance');
    assert.ok(angleDiff(s.gate.th, Math.atan2(q[0] - g[0], q[1] - g[1])) <= 1e-3, s.id + ' outward rotation');
    assert.ok(d <= 12 || s.gate.far === true, s.id + ' far marker');
    if (s.synth !== 2) {
      assert.ok(inside(g, P) && edgeDist(g, P) >= .3 - 1e-9, s.id + ' inward gate');
      if (s.gate.far) {
        far++;
        for (const a of P) for (const r of segments) assert.ok(project(a, r.a, r.b).d > 11.5 - .01, s.id + ' far vertices');
        for (let i=0; i<P.length; i++) for (const r of segments) assert.ok(segmentDist(P[i],P[(i+1)%P.length],r.a,r.b) > 11.5 - .01, s.id + ' far edges');
      }
    }
    const nearby = segments.filter(r => s.synth === 2 ? project(g,r.a,r.b).d <= 30 : inside(r.a,P) || inside(r.b,P) || P.some((a,i) => segmentDist(a,P[(i+1)%P.length],r.a,r.b) <= 30));
    assert.deepEqual(s.roads, nearby.map(r => [...r.a.slice(0,2),...r.b.slice(0,2),r.fl,r.rank]), s.id + ' complete local way widths/ranks');
  }
  assert.ok(far <= 2, 'at most two far gates');
});

test('SC01 flags have courtyard and block clearance', () => {
  for (const s of schools()) {
    const p = [s.flag.x, s.flag.z];
    if (s.synth === 2) {
      const n = [Math.sin(s.gate.th), Math.cos(s.gate.th)], u = [n[1], -n[0]];
      assert.ok(Math.hypot(p[0] - (s.gate.x + u[0] * (s.gate.w/2+1) - n[0]*.6), p[1] - (s.gate.z + u[1] * (s.gate.w/2+1) - n[1]*.6)) < .02, s.id);
    } else {
      assert.ok(inside(p, pairs(s.poly)) && edgeDist(p,pairs(s.poly)) >= .999, s.id + ' flag inside');
      for (const b of s.blocks) assert.ok(polyDist(p, pairs(b.ring)) >= 2.999, s.id + ' flag away from blocks');
    }
  }
});

test('SC01 bilingual names and ASCII runtime data', () => {
  const all = schools(), names = JSON.parse(read('content/schools/names.json'));
  assert.deepEqual(Object.keys(names), all.map(s=>s.id));
  for (const [id, entry] of Object.entries(names)) for (const lang of ['vi','en']) {
    assert.equal(typeof entry[lang], 'string', id); assert.ok(entry[lang].trim(), id);
    assert.equal(entry[lang], entry[lang].normalize('NFC'), id);
    assert.equal(entry[lang], entry[lang].toLocaleUpperCase('vi'), id);
    assert.deepEqual(brandHits(entry[lang]), [], id);
  }
  const exact = {
    w242055607:'TRƯỜNG TIỂU HỌC ĐINH TIÊN HOÀNG', w240463782:'TRƯỜNG MẦM NON KIM ĐỒNG',
    n2497017032:'TRƯỜNG MẦM NON TƯ THỤC THANH XUÂN', n2496861315:'TRƯỜNG TRUNG HỌC PHỔ THÔNG NĂNG KHIẾU TRẦN PHÚ',
    w242019416:'TRƯỜNG CAO ĐẲNG Y TẾ HẢI PHÒNG', n6362887562:'TRƯỜNG MẦM NON', n2495948281:'TRƯỜNG MẦM NON',
  };
  for (const [id, vi] of Object.entries(exact)) assert.equal(names[id]?.vi, vi, id);
  const source = read('js/schools/data.js');
  assert.match(source, /^\/\/ GENERATED/m); assert.doesNotMatch(source, /[^\x00-\x7f]/);
  assert.doesNotMatch(source, /[À-ỹ]/u); assert.doesNotMatch(source, /\bimport\b/);
  assert.deepEqual(brandHits(source), []);
  for (const token of BRAND_WATCH) assert.equal(source.toLowerCase().includes(token.toLowerCase()), false, token);
});

test('SC01 four anchors independently follow world symbols', () => {
  schools();
  const world = read('js/world.js');
  const expected = [];
  // Recompute the front edge without importing any generator helper.
  for (const id of ['thcsnq','thcstp']) {
    const P = LM_POLY[id], F = LM_FACE[id]; let chosen, best = -1;
    for (let i=0;i<P.length;i++) {
      const a=P[i],b=P[(i+1)%P.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      let n=[(b[1]-a[1])/len,-(b[0]-a[0])/len]; const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if (inside([mid[0]+n[0]*.05,mid[1]+n[1]*.05],P)) n=n.map(v=>-v);
      const score=len*Math.max(0,n[0]*F[0]+n[1]*F[1]);
      if (score>best) { best=score;chosen={mid,n}; }
    }
    const inset=Number(/UV\(0,\s*([\d.]+)\)\), th = Math\.atan2\(F\[0\], F\[1\]\)/.exec(world)?.[1]);
    const w=Number(/new THREE\.BoxGeometry\(([\d.]+), 1\.2, 1\)/.exec(world.slice(world.indexOf('function schoolCompound(')))?.[1]);
    expected.push({id,x:chosen.mid[0]-chosen.n[0]*inset,z:chosen.mid[1]-chosen.n[1]*inset,th:Math.atan2(F[0],F[1]),w});
  }
  // The task independently identifies the school gates at s=40 / s=42. TX233
  // also has a temple gate at s=120, which must never satisfy this oracle.
  for (const [id,symbol,along] of [['saomai','TX207',40],['nvt','TX233',42]]) {
    const frame=/A:[ \t]*\[([^\]]+)\], U:[ \t]*\[([^\]]+)\], N:[ \t]*\[([^\]]+)\]/.exec(world.split('const '+symbol+' = ')[1]);
    assert.ok(frame, symbol); const [A,U,N]=frame.slice(1).map(t=>t.split(',').map(Number));
    const gate=new RegExp('const \\[gx, gz\\] = txPt\\('+symbol+', ('+along+'), ([\\d.-]+)\\); txGate\\(gx, gz, txRy\\('+symbol+', [\\d.-]+\\), ([\\d.]+),').exec(world);
    assert.ok(gate, symbol); const [s,off,w]=gate.slice(1).map(Number),sign=off>=0?-1:1;
    expected.push({id,x:A[0]+U[0]*s+N[0]*off,z:A[1]+U[1]*s+N[1]*off,th:Math.atan2(sign*N[0],sign*N[1]),w});
  }
  assert.deepEqual(data.SCHOOL_ANCHORS.map(a=>a.id).sort(),expected.map(a=>a.id).sort());
  for (const e of expected) {
    const a=data.SCHOOL_ANCHORS.find(a=>a.id===e.id);
    assert.ok(!/:\d/.test(a.src) && a.src.startsWith('js/world.js#'),e.id+' symbol locator');
    assert.ok(Math.hypot(a.gate.x-e.x,a.gate.z-e.z)<=.05,e.id+' anchor position');
    assert.ok(angleDiff(a.gate.th,e.th)<=1e-3,e.id+' anchor rotation'); assert.equal(a.gate.w,e.w);
  }
});

test('SC01 anchor generation ignores line shifts and observes symbol changes', async () => {
  schools();
  const { anchorsFrom } = await import('../../tools/gen_schools.mjs');
  const curated=JSON.parse(read('tools/data/schools_curated.json')),world=read('js/world.js');
  assert.deepEqual(anchorsFrom('\n\n// source lines shifted\n'+world,curated),data.SCHOOL_ANCHORS);
  const changed=world.replace('const TX207 = { A: [-534, 556]', 'const TX207 = { A: [-533, 556]');
  assert.notEqual(changed,world,'symbol change fixture applied');
  const anchor=anchorsFrom(changed,curated).find(a=>a.id==='saomai');
  assert.equal(anchor.gate.x,data.SCHOOL_ANCHORS.find(a=>a.id==='saomai').gate.x+1);
  const templeChanged=world.replace('txPt(TX233, 120, 7); txGate','txPt(TX233, 121, 7); txGate');
  assert.notEqual(templeChanged,world,'temple decoy changed');
  assert.deepEqual(anchorsFrom(templeChanged,curated),data.SCHOOL_ANCHORS,'an unrelated TX233 temple gate cannot move NVT');
});

test('SC01 generator repeats byte-for-byte and check rejects changed outputs', () => {
  schools();
  const temporary = ['a','b'].map(()=>mkdtempSync(path.join(root, '.sc01-')));
  try {
    for (const directory of temporary) {
      const result=spawnSync(process.execPath,['tools/gen_schools.mjs','--out-js',path.join(directory,'data.js'),'--out-names',path.join(directory,'names.json')],{cwd:root,encoding:'utf8',timeout:120_000});
      assert.equal(result.status,0,result.stderr); assert.equal(result.signal,null);
    }
    for (const [name,committed] of [['data.js','js/schools/data.js'],['names.json','content/schools/names.json']]) {
      assert.equal(readFileSync(path.join(temporary[0],name),'utf8'),readFileSync(path.join(temporary[1],name),'utf8'));
      assert.equal(readFileSync(path.join(temporary[0],name),'utf8'),read(committed));
    }
    const js=path.join(temporary[0],'data.js'),names=path.join(temporary[0],'names.json');
    const args=['tools/gen_schools.mjs','--check','--out-js',js,'--out-names',names];
    const check=()=>spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:120_000});
    assert.equal(check().status,0); const originalNames=readFileSync(names,'utf8');writeFileSync(names,'{}\n');
    assert.equal(check().status,1,'stale names detected'); assert.equal(readFileSync(names,'utf8'),'{}\n','check is read-only');
    writeFileSync(names,originalNames);writeFileSync(js,'// stale\n');
    assert.equal(check().status,1,'stale runtime data detected'); assert.equal(readFileSync(js,'utf8'),'// stale\n','check is read-only');
    // Exercise refusal in a disposable compiler copy; even a broken guard must
    // never mutate the checkout's read-only mapdata input.
    const fixture=path.join(temporary[1],'readonly');
    for(const [file,source] of Object.entries({
      'tools/gen_schools.mjs':read('tools/gen_schools.mjs'),
      'js/mapdata.js':'export const BUILDINGS=[]; export const ROADS_DT=[]; export const LM_FACE={};\n',
      'js/landmark_polys.js':'export const LM_POLY={};\n',
      'js/xsection.js':'export const facadeLine=()=>1;\n',
      'tools/ci_brand_grep.mjs':'export const brandHits=()=>[];\n',
      'tools/gfx/xb1_lib/geometry.mjs':'export const overlapArea=()=>0;\n',
    })) {
      const target=path.join(fixture,file);mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,source);
    }
    const mockMap=path.join(fixture,'js/mapdata.js'),originalMap=readFileSync(mockMap,'utf8');
    const unsafe=spawnSync(process.execPath,[path.join(fixture,'tools/gen_schools.mjs'),'--out-js','js/mapdata.js','--out-names','names.json'],{cwd:fixture,encoding:'utf8',timeout:120_000});
    assert.equal(unsafe.status,1,'an output cannot overwrite an input');
    assert.match(unsafe.stderr,/read-only inputs/);assert.equal(readFileSync(mockMap,'utf8'),originalMap);
    const collision=spawnSync(process.execPath,['tools/gen_schools.mjs','--out-js',js,'--out-names',js],{cwd:root,encoding:'utf8',timeout:120_000});
    assert.equal(collision.status,1,'outputs cannot alias each other');assert.match(collision.stderr,/distinct paths/);
  } finally { for(const directory of temporary) rmSync(directory,{recursive:true,force:true}); }
});

test('SC01 rows satisfy SC02 plan.js checkSchool and name level words', async () => {
  const { checkSchool, plan } = await import('../../js/schools/plan.js');
  for (const s of schools()) { checkSchool(s); plan(s, 1); }
  const names = JSON.parse(read('content/schools/names.json'));
  const rows = Array.isArray(names) ? names : Object.values(names.schools ?? names);
  const nursery = rows.find(r => r && r.vi === 'TRƯỜNG NHÀ TRẺ HOA LAN');
  assert.equal(nursery?.en, 'HOA LAN NURSERY');
});
