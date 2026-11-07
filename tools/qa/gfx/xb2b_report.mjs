// Reproduce XB2bcFU report tables from saved raw evidence; no browser or game mutation.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const profiles=['T3','T2','T2M','T1','T0'];
const num=(value,digits=3)=>value==null?'—':Number(value).toFixed(digits);
const table=(heads,rows)=>['| '+heads.join(' | ')+' |','| '+heads.map(()=> '---').join(' | ')+' |',...rows.map(row=>'| '+row.map(value=>String(value).replaceAll('|','\\|')).join(' | ')+' |')].join('\n');
const pass=value=>value?'PASS':'FAIL';
export async function summarizeXb2bcFU({evidence,out}={}){
 const read=async name=>JSON.parse(await fs.readFile(path.join(evidence,name),'utf8'));
 const [probe,baseline,bakeA,bakeB,determinism,compact,format,geometry,memory,suite,audit,targeted,baseBake,art,budgetProof,visual,baseStats]=await Promise.all([
  read('probe-final/probe.json'),read('base-baked-probe/probe.json'),read('cards-final-a/catalog.json'),read('cards-final-b/catalog.json'),
  read('bakes-determinism-final.json'),read('compact-final.json'),read('format-replay-final.json'),read('geometry-audit.json'),read('memory-options.json'),
  read('suite-compare-final.json'),read('path-audit-final.json'),read('targeted-final.json'),read('base-bake/catalog.json'),read('art-input-final.json'),
  read('budget-default-equivalence.json'),read('visual-review-final.json'),read('stats-base-equivalence.json')
 ]);
 const costs=await Promise.all(profiles.map(profile=>read('candidate-final-'+profile+'-summary.json')));
 const baseCosts=await Promise.all(profiles.map(profile=>read('base-cost-'+profile+'-summary.json')));
 const deltaRows=[],nightRows=[],programRows=[];
 for(const p of probe.profiles){
  const before=baseline.profiles.find(row=>row.profile===p.profile);
  for(const d of p.deltaE.filter(row=>row.phase==='near')){
   const b=before.deltaE.find(row=>row.phase==='near'&&row.condition===d.condition&&row.angle===d.angle);
   deltaRows.push({profile:p.profile,condition:d.condition,angle:d.angle,baselineMean:b.mean,mean:d.mean,p95:d.p95,pass:d.pass,heat:d.heat});
  }
  for(const f of p.frames.filter(row=>row.phase==='near'&&row.condition==='night'&&row.nightCells)){
   const n=f.nightCells;
   nightRows.push({profile:p.profile,angle:f.angle,lod0:n.lod0,lod1:n.lod1,missing:n.missing.length,extra:n.extra.length,
    maxDx:Math.max(0,...n.positions.map(v=>v.dxCells)),maxDy:Math.max(0,...n.positions.map(v=>v.dyCells)),pass:n.pass});
  }
  programRows.push({profile:p.profile,programs:p.programs,limit:p.programsOverBase,over:Math.max(0,p.programs-p.programsOverBase),afterWarm:p.programDeltaAfterWarm,countsPass:p.countsPass});
 }
 const encodeRows=bakeA.bake.encode.map(row=>({set:row.set,map:row.map,variant:row.variant,original:row.qc.pass,extra:row.codes?.pass??row.qc.pass,
  flatMismatches:row.codes?.rows.reduce((n,r)=>n+r.mismatch,0)??0,deterministic:row.deterministic,
  normalMeanMax:Math.max(0,...row.qc.metrics.map(m=>m.normalMean??0)),normalP99Max:Math.max(0,...row.qc.metrics.map(m=>m.normalP99??0))}));
 const callRows=costs.map((r,i)=>({profile:r.profile,base:baseCosts[i].worstCalls.callsTotal,candidate:r.worstCalls.callsTotal,limit:r.limits.calls,
  over:r.worstCalls.callsTotal-r.limits.calls,lod0Equal:JSON.stringify(r.lod0.views)===JSON.stringify(baseCosts[i].lod0.views),view:r.worstCalls.id,
  main:r.worstCalls.callsMain,shadow:r.worstCalls.callsShadow,lod1:r.worstCalls.lod1,lod2:r.worstCalls.lod2,triangles:r.worstTris.trisTotal,baseTriangles:baseCosts[i].worstTris.trisTotal,triangleLimit:r.limits.tris,upperBound:r.worstCalls.upperBound}));
 const allEncode=encodeRows.length===52&&bakeB.bake.encode.length===52&&determinism.pass&&encodeRows.every(r=>r.original&&r.extra&&r.deterministic)&&bakeA.bake.encode.every(r=>r.pass)&&bakeB.bake.encode.every(r=>r.pass);
 const encodingSummary=[['Base bake mới',baseBake],['Final A',bakeA],['Final B',bakeB]].map(([name,bake])=>({name,files:bake.bake.encode.length,original:bake.bake.encode.filter(r=>r.qc.pass).length,extra:bake.bake.encode.filter(r=>r.pass).length,flatMismatches:bake.bake.encode.reduce((n,r)=>n+(r.codes?.rows.reduce((sum,row)=>sum+row.mismatch,0)??0),0)}));
 const browserErrors=Object.fromEntries(['pageErrors','shaderErrors','glErrors','requestFailures','httpErrors','consoleErrors'].map(key=>[key,probe[key]?.length??0]));
 const summary={status:'PARTIAL',deltaRows,nightRows,programRows,encodeRows,encodingSummary,browserErrors,callRows,compact,determinism,budgetProof,visual,baseStats,
  checks:{deltaE:deltaRows.length===36&&deltaRows.every(r=>r.pass),visibleNight:nightRows.length===12&&nightRows.every(r=>r.pass),hashBits:probe.parity.nightHashBits.mismatches===0,
   encoding:allEncode,geometryAllOldTubes:costs.every(r=>!r.geometry.tube_old.over16.length),calls:callRows.every(r=>r.candidate<=r.limit),programs:programRows.every(r=>r.over===0),
   catalog:compact.afterBytes<=256*1024&&compact.twoGenerationsEqual&&Object.values(compact.profiles).every(p=>p.equal&&p.addressesEqual)&&baseStats.pass,format:format.pass,targeted:targeted.fail===0&&targeted.durationMs<=120000,
   suite:suite.newFinalFailures.length===0,water:audit.water.pass,paths:audit.pass,composition:Object.values(browserErrors).every(n=>n===0)&&probe.profiles.every(p=>p.countsPass)},sourceShas:probe.sourceShas};
 await fs.writeFile(path.join(evidence,'report-data-final.json'),JSON.stringify(summary,null,2)+'\n');
 const lines=[
 '# XB2bcFU — kết quả sửa tiếp XB2b',
 '',
 'STATUS: PARTIAL',
 '',
 'Giữ standalone, `published:false`, không có game consumer mới. Base là snapshot đầu lượt ở `/work/base`; preconditions theo nội dung đều đạt (`preconditions.json`). Không dùng lịch sử/ancestry. Các bảng dưới được tạo bởi `tools/qa/gfx/xb2b_report.mjs` từ raw trong `/work/evidence/xb2bcfu/`; `report-data-final.json` giữ số chưa làm tròn.',
 '',
 table(['Task','Kết quả','Bằng chứng'],[
  ['1 — ΔE',pass(summary.checks.deltaE),'Baked path cải thiện; các hàng còn vượt ngưỡng được giữ bên dưới.'],
  ['2 — night','PARTIAL','Canonical positions/lit sets của fixtures đạt; hash bit-exact đạt; visible street còn lệch.'],
  ['3 — KTX2',pass(allEncode),`${encodeRows.filter(r=>r.original).length}/${encodeRows.length} gốc; ${encodeRows.filter(r=>r.extra).length}/${encodeRows.length} thêm; hai bake độc lập ${pass(determinism.pass)}.`],
  ['4 — family geometry','PARTIAL','Đã bổ sung topology; footprint tube_old phức tạp còn vượt trần.'],
  ['5 — calls / programs','PARTIAL','Giảm calls, vẫn vượt; giữ nguyên radii/budget và báo lựa chọn.'],
  ['6 — catalogue',pass(summary.checks.catalog),`${compact.beforeBytes.toLocaleString('en-US')} → ${compact.afterBytes.toLocaleString('en-US')} byte; ${compact.sets} sets / ${compact.layers} layers; allocation stats giữ nguyên.`],
  ['7 — formatting',pass(format.pass),'Factory/adapter được định dạng trong commit riêng; snapshot proof trước các sửa shader chức năng.']
 ]),
 '',
 '## Catalogue runtime',
 '',
 `Compiler giữ header, export default và mọi top-level key. ${compact.sets} sets / ${compact.layers} layers được dictionary+gzip/base64; bảng kích thước từng layer/representative/area chỉ còn tool-side. Hai CLI generation độc lập byte-equal ${pass(compact.twoGenerationsEqual)}, profile allocations bằng nhau ${pass(compact.profileAllocationsEqual)}. `+'`compact-final.json` đối chiếu bản unpacked với shipped; `stats-base-equivalence.json` còn so cả loader và module của snapshot đầu lượt với bản cuối.',
 '',
 table(['Profile','Fallback bytes base / cuối','Arrays base / cuối','Stats bằng base','Địa chỉ bằng unpacked'],baseStats.rows.map(r=>[r.profile,r.before.bytes+' / '+r.after.bytes,r.before.arrays+' / '+r.after.arrays,pass(r.equal),pass(compact.profiles[r.profile].addressesEqual)])),
 '',
 'Các stats trên đo nhánh unpublished fallback; bộ nhớ resident của catalogue đầy đủ nằm trong bảng phương án riêng, không được coi là đã giảm theo kích thước module.',
 '',
 '## ΔE và cửa sổ đêm',
 '',
 'Probe dùng cùng street được chọn từ core, cùng camera/condition giữa hai LOD. Raw baseline: `base-baked-probe/probe.json`; candidate: `probe-final/probe.json`. Mỗi contact có LOD0 / LOD1 / heat; đã kiểm ảnh. SwiftShader chỉ chứng minh composition/path consistency, không chứng minh màu vật lý hoặc timing. Đường dẫn manifest KTX2 mặc định chưa có nên bake/probe dùng token substitutions; hash manifest rỗng được đối chiếu trong `art-input-final.json`. Các sample PNG trong attachment chưa được ingest ở lượt này và không UID nào của chúng thuộc acquired UIDs của các thẻ được chọn. Đây không phải full-art bake.',
 '',
 table(['Attachment','Sample UID có sẵn','UID được thẻ chọn dùng'],art.attachments.map(r=>[r.name,r.samples,r.usedUids.length])),
 '',
 table(['Profile','Điều kiện','Góc','Mean base','Mean cuối','p95 cuối','≤ 3'],deltaRows.map(r=>[r.profile,r.condition,r.angle,num(r.baselineMean),num(r.mean),num(r.p95),pass(r.pass)])),
 '',
 'Các nguyên nhân đã sửa: cửa cuốn kim loại bị shade như tường; bảng night dùng cell/ID của layer đại diện; các display/sign và tint/gain/FX không theo instance; mái hiên tôn bị bỏ; màu neutral dạng tuple không được nhánh paint fallback nhận; ID QA bị sRGB encode làm mất bit. Canonical cửa/kính/kim loại và token parts giữ PBR, depth, tint và trạng thái từ encoder LOD0. Bitmap vẫn qua KTX2 và shader card; token overrides chỉ áp cho row được xác định là không có art trong manifest.',
 '',
 'Lỗi còn lại nhìn thấy trên heat: card đại diện theo key không giữ hết hình học reveal/trim/ban công và che khuất theo góc; card storey bị kéo theo kích thước instance khác đại diện; các phần mái/terrace và trim tối giản khác LOD0; D3-K có mặt ngang/projecting không thể biểu diễn đầy đủ bằng một face card. T1 thiếu normal/parallax theo contract nên sai khác camera gần lớn hơn. Không hạ mật độ, không đổi mask đo, không loại vùng lỗi khỏi union.',
 '',
 table(['Profile','Mean min','Mean max','Đạt / hàng'],profiles.filter(p=>p!=='T0').map(p=>{const rows=deltaRows.filter(r=>r.profile===p);return [p,num(Math.min(...rows.map(r=>r.mean))),num(Math.max(...rows.map(r=>r.mean))),rows.filter(r=>r.pass).length+' / '+rows.length];})),
 '',
 table(['Profile','Nguyên nhân còn lại trên ảnh'],visual.profiles.map(r=>[r.profile,r.cause])),
 '',
 'Heat grids giữ thứ tự hàng day/night/wet và cột camera 0/30/60; inventory và quan sát ảnh ở `visual-final-inventory.json`, `visual-review-final.json`. Các vùng sáng còn tập trung ở mép mái/terrace, ban công/reveal và shopfront có phần nhô khỏi mặt đứng. LOD0 bỏ ground-light pool trong encoder; không thêm các plane đó vào LOD1 để giảm sai số đo.',
 '',
 table(['Profile','Góc','Lit L0','Lit L1','Thiếu','Thừa','max dx/cell','max dy/cell','Visible'],nightRows.map(r=>[r.profile,r.angle,r.lod0,r.lod1,r.missing,r.extra,num(r.maxDx),num(r.maxDy),pass(r.pass)])),
 '',
 `Hash GLSL: ${probe.parity.night.comparisons} phép so lit-state / ${probe.parity.night.mismatches} mismatch. Kiểm nguyên ${probe.parity.nightHashBits.bits} bit: ${probe.parity.nightHashBits.comparisons} / ${probe.parity.nightHashBits.mismatches} mismatch. LOD2 unequal rows: ${probe.parity.lod2Rows.comparisons} / ${probe.parity.lod2Rows.mismatches} mismatch. Đây là các gate riêng; không thay thế visible lit-set equality. Tests per-family so full LOD0 upload với mapping LOD1 và lit sets theo từng giờ. Raw IDs trong probe giữ đầy đủ missing/extra và centroid, không lọc kết quả.`,
 '',
 '## KTX2 và tất định',
 '',
 'Albedo giữ ETC1S, alpha v2 là 128/192/240; numeric giữ UASTC với alpha 255. Numeric mip được resize theo reference X0e rồi encode riêng và ghép các payload UASTC/Zstd độc lập. Albedo dùng bounded deterministic feedback trên encoder input; reference PNG và cả hai verifier không đổi. Không đổi tolerance hay verifier X0e. Alpha boundary errors vẫn nằm trong raw, gate flat-interior không bị bỏ.',
 '',
 table(['Lượt','Files','X0e pass','Thêm pass','Flat mismatch'],encodingSummary.map(r=>[r.name,r.files,r.original,r.extra,r.flatMismatches])),
 '',
 'Hàng base là bake mới của snapshot đầu lượt, không chép số lịch sử trong XB2b_REPORT. Các sai khác nhỏ giữa lần đo base này và báo cáo cũ được giữ nguyên trong raw `base-bake/catalog.json`.',
 '',
 table(['Set','Map','Biến thể','X0e','Thêm','Flat mismatch','Byte deterministic'],encodeRows.map(r=>[r.set,r.map,r.variant,pass(r.original),pass(r.extra),r.flatMismatches,pass(r.deterministic)])),
 '',
 `Hai lượt độc lập: ${determinism.pngs} PNG và ${determinism.ktx2} KTX2, byte-equal ${pass(determinism.pass)}, source dictionary bằng nhau ${pass(determinism.sourcesEqual)}. `+'Raw: `cards-final-a/`, `cards-final-b/`, `bakes-determinism-final.json`; source hashes đi cùng từng bake. Catalogue module được sinh bằng tool từ bake cuối, không sửa tay.',
 '',
 `Audit giữ ${audit.acceptedSourceDifferences.length} khác biệt hash được giải thích (hai QA file × hai bake). Sau bake, mỗi file chỉ thay một lời gọi build LOD1 để truyền residency/capacity của QA. Snapshot cũ khớp hash thật của cả hai bake, toàn bộ thân window.runBake và bakeSample byte-equal với bản cuối; audit tự kiểm lại phép thay thế duy nhất. `+'`bake-source-equivalence.json` và các snapshot `before-budget-*` giữ bằng chứng; không đổi các hash nguồn bake đã ghi. Top-level sources của module sinh cuối là nguồn hiện tại; sampleBake.sources giữ nguồn thực tế của bake.',
 '',
 '## Hình học, party và mái',
 '',
 table(['Họ','L1 T3 base','L1 T3 cuối','L2 T3','Roof tris','Silhouette tris'],geometry.rows.filter(r=>r.profile==='T3').map(r=>[r.family,r.baseLod1Tris,r.lod1Tris,r.lod2Tris,r.roofTris,r.silhouetteTris])),
 '',
 'Fixture tests kiểm mọi family/profile, party eave, pinned roof vertices và UID/layer của mái. Đã thêm balcony rows, cornice prism, setback/terrace, collective face cards, tower bands/crown, warehouse wall cards và row containers, civic plinth, villa parcel boundary, F12 petrol/site masses. Containers/boundaries chỉ xuất hiện khi supplied yard/parcel polygon có thật. Mái villa giữ toàn bộ canonical geometry; temple dùng mái cong reduced T1 canonical. Số fixture không phải chứng nhận toàn core.',
 '',
 `Probe cuối đầu tiên gặp pool mismatch cho flat:metal khi mái hiên dùng capacity khác library. Đã giữ log/exit trong probe-final-pool-failed*, truyền input.budget tùy chọn qua các lời gọi LOD0 bên trong LOD1 và thêm regression với thin metal awning. ${budgetProof.rows.length} trường hợp family/profile mặc định có buffers, metadata, pool keys và counts byte-equal ${pass(budgetProof.pass)} với source cost trước sửa; raw budget-default-equivalence.json. Probe sửa xong chạy đủ profile và đối chiếu GL/model.`,
 '',
 table(['Profile','tube_old trong tập core tính cost','Vượt 16','Max tris'],costs.map(r=>[r.profile,r.geometry.tube_old.count,r.geometry.tube_old.over16.length,r.geometry.tube_old.max])),
 '',
 'Quy tắc f123 tính cả front/back/sides và roof prism. Basic tube_old đạt; nhiều footprint lõm/nhiều cạnh hoặc rear-step vẫn cần nhiều hơn để giữ party và mái canonical. Raw từng ngoại lệ nằm trong `candidate-final-<profile>-summary.json` và raw gzip; không đổi trần 16 hoặc làm mất mái để nhận PASS. Numeric ceilings khác được kiểm theo XD2 hiện có; family chỉ có topology prose không được gán trần LOD1 mới.',
 '',
 'Missing authored surfaces: cage/parallax imagery collective; tower subtype crown art; kiosk/vent/temple prop atlas crops; civic curved/corner pavilions và compound/gallery đầy đủ; warehouse yard lane/gate/mast art; villa/estate parcel/row context; roof clutter item crops. Coverage trong planner vẫn là enumerator-only; không xác nhận authored coverage ≥99%, không tạo art/crop giả.',
 '',
 '## Calls, programs và bộ nhớ',
 '',
 table(['Profile','Calls base','Calls cuối','Limit','Vượt','View','Main / shadow','LOD0 bằng base'],callRows.map(r=>[r.profile,r.base,r.candidate,num(r.limit,1),num(r.over,1),r.view+(r.upperBound?' (upper bound)':''),r.main+' / '+r.shadow,pass(r.lod0Equal)])),
 '',
 `${baseCosts[0].worstCalls.callsMain} trong báo cáo cũ là callsMain combined của worst view T3, không phải LOD0-only. Các bảng raw mới tách LOD0, LOD1, LOD2 và shadow. `+'`packLod1Entries` dùng tối đa bốn cặp array/cell, remap bank metadata, không copy pixels. QA upload và cost dùng cùng helper. Cost là model submit/cull, không phải phép đo GPU.',
 '',
 'Các cost job giữ hash nguồn tại lúc khởi động. Khác biệt trước/sau sửa input.budget được kiểm bằng phép bỏ đúng argument tùy chọn và hash buffers của fixtures. Hai bản catalogue cũ được lấy từ commit riêng hoặc tái sinh đúng hash; mọi set ID, key/layer và inset dùng trong LOD1 bằng bản cuối, các buffers/metadata trên mẫu core và mọi profile cũng bằng nhau. Raw `cost-source-equivalence.json` giữ từng trường hợp; audit ghi rõ các khác biệt được chấp nhận trong acceptedCostSourceDifferences, không thay hash raw.',
 '',
 table(['Profile','LOD1 calls / shadow','LOD2 calls','Worst tris base / cuối / limit'],callRows.map(r=>[r.profile,r.lod1.calls+' / '+r.lod1.callsShadow,r.lod2.calls,r.baseTriangles+' / '+r.triangles+' / '+r.triangleLimit])),
 '',
 'T1/T0 còn vượt cả triangle limit; giảm radius LOD1 không tự giải quyết phần lớn triangles ở LOD2. T0 chưa có SHARES trong policy nên CLI kế thừa có thể trả exit 0 dù các số combined vượt limit; báo cáo đánh gate trực tiếp từ calls/tris, không dùng exit đó làm PASS. Phương án chưa đo: giảm độ phức tạp LOD2 theo family và chia/material sharing sâu hơn; cần owner quyết định ngoài các thay đổi đã thực hiện.',
 '',
 table(['Profile','Programs','Limit','Vượt','Sau warm','GL = model'],programRows.map(r=>[r.profile,r.programs,r.limit,r.over,r.afterWarm,pass(r.countsPass)])),
 '',
 table(['Probe errors','Số'],Object.entries(browserErrors)),
 '',
 'Không có XB3 depth factory xuất dùng chung trên base. Đổi tên cache key không tái sử dụng được program có shader khác. Lựa chọn owner: cung cấp base depth/fade factory dùng chung; hoặc tách warm theo variant thực dùng khi tích hợp. Các lựa chọn này chưa đo và không được áp vào XB3/budget trong lượt này.',
 '',
 table(['Profile','Cell m','LOD1 radius m','Max calls','Max tris','Fits'],costs.flatMap(r=>(r.fitOption?.ownerOptions??[]).map(o=>[r.profile,o.cellM,o.lod1RadiusM??r.radius1,o.maxCalls,o.maxTris,o.fits==null?'—':pass(o.fits)]))),
 '',
 'Bộ nhớ ngoài scope sửa. Các số dưới là model từ `memory-options.mjs` và chainBytes/predictFormat, không phải kết quả publish. Sharing across buildings đã có theo semantic key; phương án sharing thêm bỏ style/storey chỉ là giả định art-equality chưa chứng minh. Grouping dùng kích thước chính xác mỗi layer. Atlas dùng shelf packing/gutters, oversized motif riêng; chưa kiểm full-mip bleed hoặc số calls.',
 '',
 table(['Profile','Hiện tại MiB / limit','px/m lựa chọn','MiB px/m','Share style/storey MiB','Exact set MiB','Bay atlas MiB'],memory.rows.map(r=>[r.profile,num(r.currentMiB,2)+' / '+r.limitMiB,r.reducedDensity,num(r.reducedMiB,2),num(r.shareStyleStoreyMiB,2),num(r.exactGroupsMiB,2),num(r.atlas.MiB,2)])),
 '',
 '## Kiểm thử và phạm vi giao',
 '',
 table(['Kiểm','Kết quả'],[
  ['XB2b targeted',`${targeted.pass}/${targeted.tests}, fail ${targeted.fail}, ${num(targeted.durationMs/1000,2)} s (limit 120 s).`],
  ['Whole suite base',`${suite.base.tests} tests; ${suite.base.pass} pass; ${suite.base.fail} fail; ${suite.base.skipped} skip; ${suite.base.todo} todo.`],
  ['Whole suite candidate',`${suite.candidate.tests} tests; ${suite.candidate.pass} pass; ${suite.candidate.fail} fail; ${suite.candidate.skipped} skip; ${suite.candidate.todo} todo.`],
  ['New failure names cuối',suite.newFinalFailures.length],
  ['waterbfs',audit.water.reached+' / '+audit.water.total],
  ['Allowed paths / no binary / game imports',pass(audit.pass)],
  ['Evidence regular files MiB',num(audit.evidenceBytes/1048576,2)]
 ]),
 '',
 'Command targeted: `node --import ./tests/net/register.mjs --test tests/gfx_xb2b_*.test.mjs`. Whole suite: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Water: `node tools/waterbfs.mjs`. Base chạy trong worktree snapshot đầu lượt. Những failure kế thừa và replay do môi trường/thời gian giữ theo tên trong `suite-compare-final.json`; không sửa các test ngoài scope.',
 '',
 `Formatting được replay riêng từ source của commit ${format.snapshotCommit}, so với base trước các sửa shader chức năng; ${format.rows.length} trường hợp đều bằng nhau. Raw: `+'`format.json`, `format-replay-final.json`; script `format-replay-final.mjs` giữ hash snapshot, không so nhầm shader cuối đã đổi chức năng với shader base.',
 '',
 table(['Failure name','Base cuối','Candidate cuối'],[...new Set([...suite.baseFailures,...suite.candidateFailures])].map(name=>[name,suite.baseFailures.includes(name)?'FAIL':'—',suite.candidateFailures.includes(name)?'FAIL':'—'])),
 '',
 `Lượt whole suite đầu: base ${suite.initialBase.stats.tests} tests / ${suite.initialBase.stats.fail} fail; candidate ${suite.initialCandidate.stats.tests} tests / ${suite.initialCandidate.stats.fail} fail. Lượt candidate đầu có failure mới theo tên: ${suite.initialNewFailureNames.join('; ')||'không'}. Các log gốc vẫn giữ nguyên. Replay file timing không đổi: base ${suite.replays['base-j13b-replay.log'].stats.pass}/${suite.replays['base-j13b-replay.log'].stats.tests}, candidate ${suite.replays['candidate-j13b-replay.log'].stats.pass}/${suite.replays['candidate-j13b-replay.log'].stats.tests}; replay các file thiếu dependency trên base: ${suite.replays['base-env-replay.log'].stats.fail} fail, ${suite.replays['base-env-replay.log'].stats.skipped} skip. Hai whole suite cuối chạy tuần tự sau các job bake/probe/cost, cùng dependency hiện có.`,
 '',
 'Một lượt đọc JSON chi phí quá lớn chạm trần RAM, dừng bake/cost diagnostic. `oom-recovery.json` ghi tiến trình và cách khôi phục; những lần hỏng giữ lại. Sau đó cost chạy từng profile trong process mới, raw lớn được gzip. Hai final bakes là hai lượt fresh, độc lập với recovery diagnostic. Không dùng thời gian/FPS SwiftShader để kết luận hiệu năng.',
 '',
 'Rủi ro còn mở: ΔE, visible window parity, family exceptions, calls và programs như bảng; full-art/full-core bake, OCR authored art, GPU review và publish chưa đạt. Không publish, không push, không đổi game/density/budget. Commits tách theo task, thông điệp tiếng Việt và co-author đúng yêu cầu.',
 '',
 'STATUS: PARTIAL',
 ''
 ];
 await fs.writeFile(out,lines.join('\n'));
 return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
 const result=await summarizeXb2bcFU({evidence:get('--evidence','/work/evidence/xb2bcfu'),out:get('--out','docs/XB2bcFU_REPORT.md')});
 console.log(JSON.stringify({status:result.status,checks:result.checks}));
}
