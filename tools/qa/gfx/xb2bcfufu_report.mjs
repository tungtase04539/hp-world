// Rebuild the follow-up tables from immutable box evidence, without rendering.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const profiles=['T3','T2','T2M','T1','T0'];
const fmt=(n,digits=3)=>n==null?'—':Number(n).toFixed(digits);
const verdict=value=>value?'PASS':'FAIL';
const table=(heads,rows)=>['| '+heads.join(' | ')+' |','| '+heads.map(()=> '---').join(' | ')+' |',
 ...rows.map(row=>'| '+row.map(v=>String(v).replaceAll('|','\\|')).join(' | ')+' |')].join('\n');

export function testSummary(text){
 const stats={};
 for(const [,key,value]of text.matchAll(/^[ℹ#] (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) ([\d.]+)$/gm))stats[key]=Number(value);
 const main=text.split('✖ failing tests:')[0],failures=[...new Set([...main.matchAll(/^\s*✖ (.+) \([\d.]+(?:m?s|µs|μs)\)$/gm)].map(m=>m[1]))];
 assert.ok(Number.isInteger(stats.tests),'missing test summary');
 return {stats,failures};
}

export async function summarizeXb2bcFUFU({evidence,out}={}){
 const read=async name=>JSON.parse(await fs.readFile(path.join(evidence,name),'utf8'));
 const test=async name=>testSummary(await fs.readFile(path.join(evidence,name),'utf8'));
 const [probe,baseline,baselineNight,ground,roof,flat,bake,baseBake,bakes,sourceProof,compact,generation,audit,details]=await Promise.all([
  read('probe-current-source/probe.json'),read('probe-base-baked/probe.json'),read('probe-base-idfix/probe.json'),
  read('ablations-final/ground/probe.json'),read('roof-ablation-final/probe.json'),read('flat-tint/flat.json'),
  read('bake-a/catalog.json'),read('bake-base/catalog.json'),read('bakes-final-compare.json'),read('bake-source-equivalence.json'),
  read('compact-final.json'),read('catalog-generation-final.json'),read('path-audit-final.json'),read('detail-crops-final/review.json')
 ]);
 const costs=await Promise.all(profiles.map(p=>read('cost-'+p+'-summary.json')));
 const coverage=await Promise.all(profiles.map(p=>read('core-lod1-'+p+'.json')));
 const [baseSuite,candidateSuite,targeted,coreTests,nightTests,initialSuite,isolationTests,t0Tests,costSourceProof,emptyBaseline]=await Promise.all([
  test('suite-base-git.tap'),test('suite-candidate-final.tap'),test('targeted-final.tap'),test('core-coverage-final.tap'),test('night-test-final.tap'),
  test('suite-candidate-initial.tap'),test('isolation-fix-tests.tap'),test('t0-roadside-fixture.tap'),read('cost-source-equivalence-final.json'),read('core-empty-baseline.json')
 ]);
 const newFailures=candidateSuite.failures.filter(name=>!baseSuite.failures.includes(name));
 const probeSourceComparison=await read('probe-source-final-comparison.json');
 const tubeCauses=await read('core-tube-causes.json');
 for(const [file,sha]of Object.entries(probe.sourceShas))assert.equal(createHash('sha256').update(await fs.readFile(file)).digest('hex'),sha,file+' final probe source');
 assert.equal(costSourceProof.pass,true);assert.equal(emptyBaseline.inherited,true);
 for(const cost of costs){
  if(cost.profile==='T0')for(const [file,sha]of Object.entries(cost.sources))assert.equal(createHash('sha256').update(await fs.readFile(file)).digest('hex'),sha,file+' T0 cost source');
  else assert.deepEqual(cost.sources,costSourceProof.profiles.find(p=>p.profile===cost.profile).recordedSources);
 }
 for(const row of tubeCauses.profiles){
  const measured=coverage.find(p=>p.profile===row.profile).families.tube_old;
  assert.equal(row.count,measured.count);assert.equal(row.over16,measured.over16.length);
 }
 assert.equal(compact.sha256,generation.sha256);
 assert.equal(createHash('sha256').update(await fs.readFile('js/gfx/kits/cards_data.js')).digest('hex'),generation.sha256);
 const water=await fs.readFile(path.join(evidence,'water-final.tap'),'utf8');
 const deltaRows=probe.profiles.flatMap(p=>p.deltaE.map(row=>{
  const before=baseline.profiles.find(b=>b.profile===p.profile).deltaE.find(b=>b.phase===row.phase&&b.condition===row.condition&&b.angle===row.angle);
  return {profile:p.profile,...row,beforeMean:before.mean,beforeP95:before.p95};
 }));
 const nightRows=probe.profiles.flatMap(p=>p.frames.filter(f=>f.nightCells).map(f=>{
  const n=f.nightCells,before=baselineNight.profiles.find(b=>b.profile===p.profile).frames.find(b=>b.phase===f.phase&&b.condition===f.condition&&b.angle===f.angle).nightCells;
  return {profile:p.profile,angle:f.angle,...n,beforePass:before.pass,setPass:!n.missing.length&&!n.extra.length,
   maxDx:Math.max(0,...n.positions.map(p=>p.dxCells)),maxDy:Math.max(0,...n.positions.map(p=>p.dyCells))};
 }));
 const rects=new Map();
 for(const profile of probe.profiles)for(const frame of profile.frames)for(const cell of frame.nightCells?.trace??[]){
  const key=JSON.stringify([cell.code,cell.building,cell.key,cell.rect,cell.fullRect,cell.depth,cell.planeDepth]);
  if(!rects.has(key))rects.set(key,{...cell,views:[]});
  rects.get(key).views.push(profile.profile+'/'+frame.angle+'°');
 }
 const rectRows=[...rects.values()].sort((a,b)=>a.code-b.code||a.key.localeCompare(b.key));
 assert.equal(deltaRows.length,36);assert.equal(nightRows.length,12);
 assert.equal(bake.bake.encode.length,52);assert.equal(baseBake.bake.encode.length,52);
 assert.equal(roof.colourControlGeometry.length,64);assert.ok(roof.colourControlGeometry.every(r=>r.equal));
 const causeRows=profiles.filter(p=>p!=='T0').flatMap(profile=>[0,60].map(angle=>{
  const pick=result=>result.profiles.find(p=>p.profile===profile).deltaE.find(d=>d.condition==='day'&&d.angle===angle);
  return {profile,angle,current:pick(probe),ground:pick(ground),roof:pick(roof)};
 }));
 const programRows=probe.profiles.map(p=>({profile:p.profile,programs:p.programs,limit:p.programsOverBase,
  over:Math.max(0,p.programs-p.programsOverBase),warmDelta:p.programDeltaAfterWarm,countsPass:p.countsPass}));
 const oldCalls={T3:593,T2:582,T2M:323,T1:254,T0:200};
 const callRows=costs.map(c=>({profile:c.profile,before:oldCalls[c.profile],calls:c.worstCalls.callsTotal,limit:c.limits.calls,
  tris:c.worstTris.trisTotal,triangleLimit:c.limits.tris,view:c.worstCalls.id,upperBound:c.worstCalls.upperBound,
  main:c.worstCalls.callsMain,shadow:c.worstCalls.callsShadow,lod1:c.worstCalls.lod1,lod2:c.worstCalls.lod2}));
 const errors=Object.fromEntries(['pageErrors','shaderErrors','glErrors','requestFailures','httpErrors','consoleErrors'].map(k=>[k,probe[k]?.length??0]));
 const detailRows={};
 for(const row of bake.bake.records.flatMap(r=>r.detailRows??[])){
  const total=detailRows[row.kind]??={rows:0,painted:0,pixels:0};total.rows++;total.painted+=row.pixels>0;total.pixels+=row.pixels;
 }
 const emptyManifest=createHash('sha256').update(JSON.stringify({version:1,files:[],rows:[]})).digest('hex');
 const summary={status:'PARTIAL',deltaRows,causeRows,nightRows,rectRows,programRows,callRows,detailRows,baseSuite,candidateSuite,newFailures,
  targeted,coreTests,nightTests,initialSuite,isolationTests,t0Tests,costSourceProof,probeSourceComparison,tubeCauses,emptyBaseline,errors,bakes,sourceProof,compact,generation,audit,
  emptyArtManifest:bake.bake.sourceManifest===emptyManifest,sourceShas:probe.sourceShas,
  checks:{colour:deltaRows.every(r=>r.pass),visibleNight:nightRows.every(r=>r.pass),bakes:bakes.pass&&sourceProof.pass,
   flat:flat.pass,coreCoverage:coverage.every(c=>c.coveragePass),tubeTriangles:coverage.every(c=>c.trianglePass),
   calls:callRows.every(r=>r.calls<=r.limit&&r.tris<=r.triangleLimit),programs:programRows.every(r=>!r.over),
   composition:Object.values(errors).every(n=>!n)&&programRows.every(r=>r.countsPass&&!r.warmDelta),
   noNewSuiteFailures:!newFailures.length,costSources:costSourceProof.pass,catalog:compact.pass&&generation.pass,paths:audit.pass}};
 await fs.writeFile(path.join(evidence,'report-data-final.json'),JSON.stringify(summary,null,2)+'\n');
 const lines=[
  '# XB2bcFUFU — follow-up 07/11/2026','',
  'Kết quả: **PARTIAL**. ΔE đạt '+deltaRows.filter(r=>r.pass).length+'/36 hàng; visible night đạt '+nightRows.filter(r=>r.pass).length+'/12 hàng. Calls giảm ở cả5 profile nhưng còn quá trần; tube_old còn vượt16 triangles/toàn nhà. Full-core coverage đạt '+coreTests.stats.pass+'/'+coreTests.stats.tests+' tests. Whole suite có '+newFailures.length+' tên failure mới so base; hai bake byte-equal và KTX2 vẫn52/52 qua cả hai verifier. Left-over list ở cuối.','',
  'Giữ standalone, `published:false`, không nối game; không sửa `js/gfx/budget.js`. Primer và `docs/XB2bcFU_REPORT.md` đã đọc trước khi sửa. Ba precondition nội dung đạt (`preconditions.json`). Base là snapshot một commit được cung cấp, SHA `c7d334b36f4fdc13e831a467a9d0218674882bf5`, source tại `/work/base`; không chạy git log/ancestry. Không push.','',
  '`jobs/XB2bc-FOLLOWUP.md` không có trong repo hoặc attachments, nên không thể xác minh nguyên văn Binding rules/co-author của tệp đó. Áp dụng đề và các quy tắc hộp đã cung cấp; không tự dựng nội dung bị thiếu.','',
  'Raw, ảnh, source snapshots, failed attempts và các script hồi phục ở `/work/evidence/xb2bcfufu/`. Các bảng được sinh bởi `tools/qa/gfx/xb2bcfufu_report.mjs`; số chưa làm tròn ở `report-data-final.json`. Chromium/SwiftShader chỉ xác nhận composition/chức năng và đối chiếu submit model, không chứng nhận FPS, timing GPU hoặc màu vật lý.','',
  table(['Task / commit chính','Kết quả','Kiểm và số'],[
   ['1 / 0f6108b, 5de3119, d6ac5aa','PARTIAL','11/11 tests bước màu; flat16/16; street '+deltaRows.filter(r=>r.pass).length+'/36 ≤3. Ablation đủ bốn profile.'],
   ['2 / 3d2826d, 702c09a','PASS','4/4 tests chi tiết/encoding; awning riêng, rail1row, interior theo màu canonical; crops dưới đây.'],
   ['3 / ecd740d, f1d95da, 7d13adc','PARTIAL','33/33 tests mapping/night bước đầu; 14 family edge fixtures; real street metadata16×4×5 giờ. Visible '+nightRows.filter(r=>r.pass).length+'/12, test explicit FAIL.'],
   ['4 / e08f702, a00ad47, 27b1413','PARTIAL','3/3 roof-merge tests; full-core coverage '+coreTests.stats.pass+'/'+coreTests.stats.tests+' tests. Whole-building triangle ceiling vẫn trượt.'],
   ['5 / e57c22a, 72ee8f1','PARTIAL','9/9 materials/packing;7/7 cost/LOD0/T0 bước đầu. Merge thật theo material/cell; calls/programs còn quá trần.'],
   ['6 / 0fcf475','PASS','Runbook ghi await expandCardCatalog và tool-only regeneration; Provides/compact trong targeted suite.']
  ]),'',
  '## 1. ΔE LOD0 ↔ LOD1','',
  'Bake chỉ neutralise UID tường đã encode bởi LOD0, giữ màu awning/sign/closure canonical và chiều cao band; mái giữ texRef/colourRef do roofSource giải. Union mask, camera, density, exposure và ngưỡng mean≤3 không đổi. Baseline được bake/probe mới và tái hiện 36 mean của báo cáo trước; không dùng fallback để nhận pass cho baked path.','',
  table(['Profile','Điều kiện','Góc','Mean base','Mean cuối','p95 cuối','≤3'],deltaRows.map(r=>[r.profile,r.condition,r.angle,fmt(r.beforeMean),fmt(r.mean),fmt(r.p95),verdict(r.pass)])),'',
  'Ablation day0/day60 tách riêng. Ground control bỏ cả màu/band đã nằm trong bitmap và live ground overrides; roof control chỉ đổi material UID/tint sang tường. 64/64 building/profile roof checks giữ nguyên positions/normals/UV/AO/kitBld/index, kể cả gable ends và terrace. Raw: `ablations-final/ground/`, `roof-ablation-final/`. Các ảnh ablation thử trước khi giữ nguyên roof buffers được lưu riêng, không dùng cho bảng cuối.','',
  table(['Profile','Góc','Đủ màu mean / p95','Bỏ ground mean / p95','Roof-as-wall mean / p95'],causeRows.map(r=>[r.profile,r.angle,fmt(r.current.mean)+' / '+fmt(r.current.p95),fmt(r.ground.mean)+' / '+fmt(r.ground.p95),fmt(r.roof.mean)+' / '+fmt(r.roof.p95)])),'',
  'Flat card dùng thật hai material paths với sRGB render target: untinted rustic và tinted `XD5/wall_plaster_rough_a`, paint `#a27357`. Đây là control riêng; không thay thế street.','',
  table(['Profile','Control','day0 mean / p95','day60 mean / p95'],profiles.filter(p=>p!=='T0').flatMap(profile=>['untinted','tinted'].map(control=>{const rows=flat.rows.filter(r=>r.profile===profile&&r.control===control);return [profile,control,...[0,60].map(angle=>{const r=rows.find(r=>r.angle===angle);return fmt(r.mean,4)+' / '+fmt(r.p95,4);})];}))),'',
  table(['Profile','Mean min–max / đạt','Nguyên nhân còn lại'],profiles.filter(p=>p!=='T0').map(profile=>{const rows=deltaRows.filter(r=>r.profile===profile);const causes={T3:'Mép roof/terrace, inward shell và reveal/trim/shopfront nhô khác hình học card phẳng; tint control đạt.',T2:'Cùng nhóm silhouette/occlusion; projecting sign/awning và representative cell không giữ mọi giao nhau ở góc xiên.',T2M:'Camera gần hơn và không có parallax theo contract; roof/awning/balcony/reveal thiếu chiều sâu thật. Tint/sRGB không giải thích phần lỗi lớn.',T1:'Camera near25m, bỏ normal/parallax; heat lớn ở steps, awning, projecting trim và viền cửa. Finite-resolution band/representative crop không tái tạo silhouette.'};return [profile,fmt(Math.min(...rows.map(r=>r.mean)))+'–'+fmt(Math.max(...rows.map(r=>r.mean)))+' / '+rows.filter(r=>r.pass).length+'/9',causes[profile]];})),'',
  'Các ablation không cộng tuyến tính thành phần trăm nguyên nhân. Cả bốn profile chưa đạt toàn bộ mean≤3. Đã xem contact/heat cuối, gồm `probe-final/T1_day_0_contact.png`; vùng lỗi không bị loại khỏi phép đo.','',
  'Probe cuối được chạy mới trên đúng source sau isolation/T0 fixes (`probe-current-source/`); giữ probe trước ở `probe-final/`. Đối chiếu mean/p95 '+verdict(probeSourceComparison.colourEqual)+', toàn night metadata '+verdict(probeSourceComparison.nightEqual)+', programs '+verdict(probeSourceComparison.programsEqual)+' (`probe-source-final-comparison.json`). Đây là equality giữa hai lượt, không đổi verdict acceptance của colour/night.','',
  '## 2. Shopfront và balcony','',
  'Awning được bake thành row riêng lấy đúng colour/bounds LOD0. Rail tối đúng một hàng pixel trong cell. Interior dùng `KIT_RENDER.interiorDark=#808182`: màu thực của LOD0 là xám gần trung tính, dù đề gọi là warm grey. Giữ opaque closure/occluders trước khi paint emit.','',
  table(['Chi tiết','Rows trong64 records','Rows có pixel paint','Pixel paint'],Object.entries(detailRows).map(([kind,r])=>[kind,r.rows,r.painted,r.pixels])),'',
  table(['Crop (before trái / after phải)','RGB đích','Pixel khớp / đổi'],details.map(r=>[r.kind+'.png',r.rgb.join('/'),r.matchedPixels+' / '+r.changedPixels])),'',
  'Crops ở `detail-crops-final/` đã kiểm ảnh. Awning mẫu:322 pixel đổi thành143/166/181; rail:304 pixel từ128/129/130 xuống108/109/110. Slit interior mẫu trong supplied base đã là128/129/130,258 pixel giữ đúng đích,0 đổi; không báo giả một chuyển đổi black→grey. Surrounding closure panels trong crop thay đổi theo canonical bake tint. Row counts có records của các surface giao nhau; inventory theo instance45/208/60 là quần thể khác.','',
  '## 3. Visible night lit set','',
  'LOD0 ID pass cũ discard pane không sáng/không đếm, mặc dù material thật vẫn ghi depth. Sửa QA ghi ID0 và giữ occlusion, giữ nguyên occupancy/hash/mask/tolerance; browser regression visible12958049 / blocked0 PASS. Baseline được chạy với đúng sửa instrumentation qua external page substitution, source base không đổi (`id-pass-correction.json`, `base-idfix-runner.mjs`). Các raw ID cũ được giữ; không so số cũ với số mới mà không nêu thay đổi phép đo.','',
  table(['Profile','Góc','L0 / L1','Thiếu IDs','Thừa IDs','max dx / dy cell','Set / toàn gate'],nightRows.map(r=>[r.profile,r.angle,r.lod0+' / '+r.lod1,r.missing.join(',')||'—',r.extra.join(',')||'—',fmt(r.maxDx)+' / '+fmt(r.maxDy),verdict(r.setPass)+' / '+verdict(r.pass)])),'',
  'Baseline sau sửa ID instrumentation: '+nightRows.filter(r=>r.beforePass).length+'/12 toàn gate; candidate: '+nightRows.filter(r=>r.pass).length+'/12 toàn gate, '+nightRows.filter(r=>r.setPass).length+'/12 chỉ set equality. Gate centroid vẫn là≤1cell; dù chỉ1pixel missing/extra cũng FAIL. Test Chromium bật explicit: '+nightTests.stats.pass+' pass / '+nightTests.stats.fail+' fail, '+fmt(nightTests.stats.duration_ms/1000,2)+'s (`night-test-final.tap`). Default whole suite đánh ENV skip cho browser test; skip không phải bằng chứng visible pass.','',
  table(['ID / card source','Rect/cell và nguyên nhân'],[
   ['5040119,6517511 / rb:54452:-130:2020','Rear-step edge0: floor2/bay1 và floor1/bay1. Canonical inward foreground walls che trong LOD0; LOD1 thiếu inward occluder.'],
   ['11606329,16243371 / rb:54452:-130:2020','Rear-step edge0: floor1/bay0 và floor2/bay0. Foreground occluders gồm rb:7593:78:1758, rb:3629:122:1685 và rb:28723:263:1663.'],
   ['4445641 / rb:54452:-130:2020','Rear-step upper edge0 floor3 bay1; roof/inner-shell projection khác ở60°.'],
   ['4072163 / rb:54452:-130:2020','Ground shop0 edge0, display32/56; lộ dưới/qua shell và projecting parts ở T1/30°.'],
   ['3370013 / rb:42563:-74:2048','Edge0/3 floor3 bay0; roof underside của rb:35968:7:1705 chặn trong LOD0.'],
   ['9349441 / rb:63027:112:1846','Edge2 floor0 bay0, sign/edge slit1pixel rộng ở T1/0°, nằm ngoài coverage của card.'],
   ['4605973 / rb:61133:172:1669','Edge2 display192, depth≈.01m; một pixel sau trim, phụ thuộc tie1–2mm.'],
   ['213585 / rb:35968:7:1705','Edge2 shop1/display và edge3 ground bay1 dùng cùng identity; sign/awning overlap và occlusion làm centroid/set sai theo góc.']
  ]),'',
  'Các rect nguồn của missing/extra IDs dưới đây được lấy trực tiếp từ trace, không chọn một đại diện để giấu nhiều display plane có chung identity. Rect là [u,v,w,h] theo face; fullRect giữ nguyên cell trước clipping. Bảng làm tròn6 chữ số, raw giữ đủ precision.','',
  table(['ID / source key','Building','Profile/góc','Edge / floor / bay','rect → fullRect','Depth / face m'],rectRows.map(r=>[
   r.code+' / '+r.key,r.building,[...new Set(r.views)].join(', '),[r.edge,r.floor,r.bay].join(' / '),
   '['+r.rect.map(v=>fmt(v,6)).join(',')+'] → ['+(r.fullRect??r.rect).map(v=>fmt(v,6)).join(',')+']',fmt(r.depth,6)+' / '+fmt(r.planeDepth,6)
  ])),'',
  'Exact fullRect/rect, edge/floor/bay, source keys, depth và candidate occluders ở `probe-current-source/probe.json` nightCells.trace; ID PNGs đi cùng. CPU traces/geometry ở `night-ray-causes.json`, `night-ray-lod1-causes.json`, `occluder-inputs.json`. Hai sign/metal cases có tie GPU1–2mm không được CPU ray chứng minh hoàn toàn. Không lọc các case này.','',
  'Per-family fixtures giữ fullRect của edge cell, canonical emit position và depth; street test so16 core buildings×4 profile×5 giờ với full LOD0 upload. Hash GLSL50000/0 mismatch; uint32 hash10000/0; LOD2 rows6144/0. Thử DoubleSide và inner-panel metadata không tái tạo đủ physical edge/roof coverage, gây thêm leaks/centroid failures; đã loại khỏi candidate, giữ source và raw ở `rejected-inner-final/`, `inner-probe/`, `inner-backface/`.','',
  '## 4. Core geometry','',
  'Merge các roof faces coplanar loại tessellation thừa nhưng giữ concave boundaries, party clipping và canonical roof form/material. Chưa triển khai được hull+roof-prism giữ các parity đó trên toàn core. Contract whole-house không cho phép đổi ceiling16 thành per-edge; mọi ngoại lệ tiếp tục FAIL.','',
  table(['Profile','Core tube_old','Vượt16','Max trước / sau','Đủ core coverage'],coverage.map(r=>[r.profile,r.families.tube_old.count,r.families.tube_old.over16.length,(r.profile==='T0'?'281':'285')+' / '+r.families.tube_old.max,verdict(r.coveragePass)])),'',
  table(['Profile','Nhóm mái','Core count','Vượt16','Max'],tubeCauses.profiles.flatMap(p=>Object.entries(p.byRoof).map(([roof,r])=>[p.profile,roof,r.count,r.over16,r.max]))),'',
  'Không chỉ footprint lõm/nhiều cạnh: T3 có4.809/17.220 footprint4 cạnh vượt16;4.284/4.351 nhà mái gable vượt16 và2.065/2.630 nhà có rear-step được cấu hình vượt16. Đây là các nhóm giao nhau, không cộng thành nguyên nhân độc lập. Counts theo footprint/roof/rear-step ở `core-tube-causes.json` dùng đúng19.983 core entries, không lấy mẫu toàn plan. T2/T2M/T1 có cùng count/max cuối như T3; T0 được báo riêng.','',
  table(['Family','Core count',...profiles.map(p=>p+' mean / max')],Object.keys(coverage[0].families).sort().map(family=>[family,coverage[0].families[family].count,...coverage.map(r=>fmt(r.families[family].mean,2)+' / '+r.families[family].max)])),'',
  'Coverage test kiểm mọi expected ID/family, chunk-triangle sum và roof form trên đúng build-radius population của kit_cost, không chỉ fixture; không gán ceiling16 cho family khác. Tập whole-plan audit22.267 tube_old /7.459 over16 lớn hơn tập core cost19.983, không trộn mẫu. Raw failures theo ID ở `core-lod1-<profile>.json`; `trianglePass:false` không bị đổi tên thành coverage PASS.','',
  'Audit phát hiện '+emptyBaseline.count+' construction sites T0 có0 tris, đều tái hiện trên supplied base (`core-empty-baseline.json`). Site/petrol không dùng generic wall cards, còn LOD0 T0 trả assembly rỗng. LOD1 nay lấy minimum assembly T1 chỉ cho hai subkit đó, rồi encode theo T0; giữ cleared/foundation không có mái giả. Regression so positions/normals/index với T1 cho petrol và cả5 construction stages: '+t0Tests.stats.pass+'/'+t0Tests.stats.tests+' PASS. T0 cost được đo lại sau sửa; coverage cuối giữ mọi ID và báo số empty theo family, không loại19 trường hợp khỏi mẫu.','',
  '## 5. Calls, triangles, programs','',
  '`mergeLod1Cells` gom typed buffers thật theo material/cell, remap gfxMat/face/param groups và giữ kitBld. Mỗi face chỉ bind array thực dùng; tối đa4 cặp array mỗi group. QA upload và cost dùng cùng grouping. Các giá trị sau là model submit/cull/geometry; GL/model đối chiếu chức năng đều PASS, không phải đo hiệu năng GPU. Calls trước lấy từ XB2bcFU/the supplied review, không nhận là một full-core baseline cost chạy lại trong lượt này.','',
  table(['Profile','Calls trước → cuối / limit','Main / shadow','Worst tris / limit','View'],callRows.map(r=>[r.profile,r.before+' → '+r.calls+' / '+fmt(r.limit,1),r.main+' / '+r.shadow,r.tris+' / '+r.triangleLimit,r.view+(r.upperBound?' (upper bound)':'')])),'',
  table(['Profile','LOD1 calls / shadow','LOD2 calls','Programs / limit','Sau warm'],callRows.map((r,i)=>[r.profile,r.lod1.calls+' / '+r.lod1.callsShadow,r.lod2.calls,programRows[i].programs+' / '+programRows[i].limit,programRows[i].warmDelta])),'',
  'Depth key nay độc lập colour chunk hash vì depth shader không đọc chunks đó; source/key equality test đạt. Tuy vậy, base XB3 không export một depth/fade factory tương thích: stock MeshDepthMaterial không có kitFade discard. Chưa reuse được stock program; đổi cache-key không được tính là reuse. Cần factory depth/fade chung do owner tích hợp rồi đo lại programs; không bỏ fade để làm đẹp số. T2M/T1/T0 vẫn vượt program limit.','',
  table(['Profile','LOD1 radius m','Cell m','Max calls','Max tris','Fits'],costs.flatMap(c=>(c.fitOption?.ownerOptions??[]).map(o=>[c.profile,o.lod1RadiusM??c.radius1,o.cellM,o.maxCalls,o.maxTris,o.fits==null?'—':verdict(o.fits)]))),'',
  'Các radius/cell options chỉ là lựa chọn cho owner, chưa áp vào game hoặc budget. T1/T0 có thể còn vượt triangle limit cả khi giảm mạnh LOD1 radius vì lượng LOD2 toàn core; cần simplification LOD2/roof hoặc radius hiển thị do owner quyết định và đo lại. T0 combined gate đã kiểm total-scene ceiling dù SHARES không có T0; đường LOD0 riêng giữ nguyên và có regression.','',
  'Cost giữ SHA nguồn lúc khởi động. Sau checkpoint `cost-final-ready.json`, chỉ sửa assembly guard cho T0 roadside; T0 được đo lại, bản trước giữ tên `cost-T0-before-roadside-*`. T3/T2/T2M/T1 giữ số đo gốc: audit exact full-source transformation chứng minh guard luôn trả profile gốc với mọi input ở bốn profile đó. Mọi set/layer metadata, coverage và profile allocations của cả3 catalogue nguồn bằng bản cuối; sampleBake files/source records khác không được cost model đọc. Sửa ok-gate T0 cũng tương đương trên4 profile có SHARES. `cost-source-equivalence-final.json` giữ từng SHA gốc, snapshot và khác biệt được chấp nhận; không nhận là cả5 profile đã build bằng SHA cuối.','',
  'Một orchestrator được nối từ lượt trước biến mất giữa T2M mà không ghi summary; cgroup không có OOM event. Log cũ và cách restart serial ở `cost-recovery-note.json`; không gán nguyên nhân chưa xác minh.','',
  '## 6. Catalogue, bakes và regression','',
  'Runbook nói rõ consumer nhận full catalogue sau `await expandCardCatalog`; regenerate cards_data.js chỉ qua tool. Header và mọi chữ ký công khai yêu cầu giữ đều bằng base. Hai CLI runs từ bakeA byte-equal, module '+compact.bytes+' byte (base '+compact.beforeBytes+'),108 sets/4.989 layers. Cả năm profile: fallback327.680 byte/10 arrays và4.989 địa chỉ bằng base; unpublished fallback không phải full resident-memory pass. Planner vẫn exit2 vì resident budget, publication vẫn false.','',
  table(['Bake','Cards / PNG / KTX2','X0e / thêm','Flat mismatch','Boundary mismatch'],[
   ['Base mới',baseBake.bake.records.length+' / '+baseBake.bake.records.length*2+' / '+baseBake.bake.encode.length,baseBake.bake.encode.filter(r=>r.qc.pass).length+' / '+baseBake.bake.encode.filter(r=>r.pass).length,'xem raw','xem raw'],
   ...[['A',bakes.qualityA],['B',bakes.qualityB]].map(([name,r])=>[name,r.cards+' / '+r.cards*2+' / 52',r.x0e+' / '+r.extra,r.flatMismatches,r.boundaryMismatches])
  ]),'',
  'A/B:128/128 PNG và52/52 KTX2 byte-equal; mỗi raster render lặp PNG, mỗi encoder encode lặp KTX2. X0e verifier/tolerance và density không đổi. 5.740 boundary-code mismatches vẫn được giữ; gate flat-interior mismatch=0 không có nghĩa toàn alpha boundary bằng nhau. Bakes dùng sample token-substitution manifest, chưa phải full-art/full-core bake. Source-manifest khớp manifest rỗng: '+verdict(summary.emptyArtManifest)+'.','',
  'A hồi phục bằng kiểm lại hash128 PNG và chỉ reuse encode đã có proof deterministic; một encoder watchdog180s hết hạn dưới tải, evidence-only retry nâng600s. B dùng fresh Chrome/readbacks và child encoders mới. Snapshot audit xác minh SHA đã ghi và byte-equal toàn thân window.runBake/bakeSample so source cuối (`bake-source-equivalence.json`); không thay các SHA cũ bằng SHA cuối. Top-level generated sources dùng source hiện tại; sampleBake.sources giữ nguồn bake thật.','',
  table(['Kiểm','Tests / pass / fail / skip / todo','Thời gian s'],[
   ['Base targeted đầu','68 / 68 / 0 / 0 / 0','40.17'],
   ['Targeted cuối',[targeted.stats.tests,targeted.stats.pass,targeted.stats.fail,targeted.stats.skipped,targeted.stats.todo].join(' / '),fmt(targeted.stats.duration_ms/1000,2)],
   ['Full-core explicit',[coreTests.stats.tests,coreTests.stats.pass,coreTests.stats.fail,coreTests.stats.skipped,coreTests.stats.todo].join(' / '),fmt(coreTests.stats.duration_ms/1000,2)],
   ['Whole base',[baseSuite.stats.tests,baseSuite.stats.pass,baseSuite.stats.fail,baseSuite.stats.skipped,baseSuite.stats.todo].join(' / '),fmt(baseSuite.stats.duration_ms/1000,2)],
   ['Whole candidate đầu',[initialSuite.stats.tests,initialSuite.stats.pass,initialSuite.stats.fail,initialSuite.stats.skipped,initialSuite.stats.todo].join(' / '),fmt(initialSuite.stats.duration_ms/1000,2)],
   ['Whole candidate',[candidateSuite.stats.tests,candidateSuite.stats.pass,candidateSuite.stats.fail,candidateSuite.stats.skipped,candidateSuite.stats.todo].join(' / '),fmt(candidateSuite.stats.duration_ms/1000,2)],
   ['Visible explicit',[nightTests.stats.tests,nightTests.stats.pass,nightTests.stats.fail,nightTests.stats.skipped,nightTests.stats.todo].join(' / '),fmt(nightTests.stats.duration_ms/1000,2)]
  ]),'',
  'Whole-suite new failure names: '+newFailures.length+'. Default ENV skips của full-core/browser được chạy explicit ở trên; không đổi thành pass trong số whole suite. Lượt baseline archive không có Git gây lỗi nhân tạo, giữ `suite-base.tap` nhưng không dùng để so cuối. `/work/base` có external-only Git metadata trỏ đúng supplied snapshot/index để tests dùng Git có cùng điều kiện; không đổi source base và không hỏi ancestry.','',
  'Whole candidate đầu có một failure mới: XB3 isolation vì static import helper màu ở card_details.js. Đã dùng cùng URL-import convention như XB2a, không sửa guard/allowlist. Isolation/details/encoding replay '+isolationTests.stats.pass+'/'+isolationTests.stats.tests+' PASS; catalogue sinh lại bằng tool, audit exact import transformation giữ toàn bộ thân bake helper. Log đầu giữ nguyên ở `suite-candidate-initial.tap`; whole candidate cuối chạy lại sau sửa.','',
  table(['Failure name base/candidate'],[...new Set([...baseSuite.failures,...candidateSuite.failures])].map(name=>[name+' — '+(baseSuite.failures.includes(name)?'base FAIL':'base PASS')+' / '+(candidateSuite.failures.includes(name)?'candidate FAIL':'candidate PASS')])),'',
  'Commands:','',
  '```sh',
  'node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2b_*.test.mjs',
  'XB2B_CORE_COST_DIR=/work/evidence/xb2bcfufu node --import ./tests/net/register.mjs --test tests/gfx_xb2b_core_coverage.test.mjs',
  'XB2B_STREET_NIGHT_OUT=/work/evidence/xb2bcfufu/night-test-final XB2B_STREET_CATALOG=/work/evidence/xb2bcfufu/bake-a/catalog.json node --import ./tests/net/register.mjs --test tests/gfx_xb2b_street_night.test.mjs',
  'node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs',
  'node tools/waterbfs.mjs',
  'node tools/qa/gfx/xb2bcfufu_report.mjs --evidence /work/evidence/xb2bcfufu --out docs/XB2bcFUFU_REPORT.md',
  '```','',
  'Water output:','',
  '```text',water.trim(),'```','',
  'Path/budget/header/signature/game-import audit '+verdict(audit.pass)+' (`path-audit-final.json`):0 game importers, budget byte-equal, không binary/assets mới, không forbidden-path/symlink changes. Browser errors: '+Object.entries(errors).map(([k,v])=>k+'='+v).join(', ')+'.','',
  'Left-over list:','',
  '- '+deltaRows.filter(r=>!r.pass).length+'/36 street colour rows vẫn mean>3; cần giải geometry/silhouette/representative projection trên mọi profile.',
  '- Visible night còn missing/extra hoặc centroid failures như bảng; canonical inward walls, roof undersides và projecting/sub-pixel trim chưa được LOD1 biểu diễn đủ.',
  '- Core tube_old vẫn vượt whole-building16 triangles:6.735/19.983 ởT3/T2/T2M/T1 và6.075/19.983 ởT0; hull+roof-prism giữ party/roof parity chưa hoàn tất.',
  '- Calls/tris còn vượt ở các profile trong bảng; radius options chỉ là handoff. T2M/T1/T0 programs còn quá base; stock XB3 depth reuse chưa đạt.',
  '- Full-art/full-core bake, resident-memory publish gate và real-GPU review chưa được chứng nhận; published:false tiếp tục giữ.',
  ...(newFailures.length?['- Whole-suite có tên lỗi mới cần giải: '+newFailures.join('; ')+'.']:[]),'',
  'STATUS: PARTIAL',''
 ];
 await fs.writeFile(out,lines.join('\n'));
 return summary;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
 const result=await summarizeXb2bcFUFU({evidence:get('--evidence','/work/evidence/xb2bcfufu'),out:get('--out','docs/XB2bcFUFU_REPORT.md')});
 console.log(JSON.stringify({status:result.status,checks:result.checks,newFailures:result.newFailures}));
}
