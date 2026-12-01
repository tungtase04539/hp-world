# CD12Rb — chẩn đoán trình bày walker khi replan

CD12R_P_DECIDED: NO_CANDIDATE

Quyết định P tại T+42 (2026-11-06 19:23 UTC): không có runtime candidate.
P-y quyết định riêng: **PROOF_ONLY_NO_CHANGE**, không clamp và không repair.
`js/traffic.js` ở BASE và cây cuối cùng có SHA-256
`ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`.
Số runtime delta bàn giao Rc: **0**, bao gồm P-y.

Lý do chọn NO_CANDIDATE:

- B không có giả thuyết heading giật được xác nhận: 1300 update qua chính
  stepAgent/chooseNext của fixture E1b có một reversal thật, nhưng max heading
  chỉ 0,0664180595 rad/update 50 ms (khoảng 3,81 độ), tại t=41,95 s.
  Reversal ở t=41,90 s đã đi qua cung êm. Assertion chẩn đoán `>0.5 rad`
  thất bại trên BASE; giữ nguyên assertion dưới TODO/skip giải thích rõ,
  cùng cả hai TAP lỗi và toàn trace. Không hạ ngưỡng để biến lỗi thành pass.
  Heading smoothing không sửa pacing do tuyến quay lại trong quan sát này.
- Trên đủ probe, các release dẫn tới reversal có cửa sổ dịch chuyển <0,2 m
  tối đa 0,25 s. 106 release sau cửa sổ đứng yên >60 s đều đã đăng ký
  crossing/mouthCross trước release, nên không đủ I-P2. Mốc 60 s là phép
  sàng lọc chẩn đoán theo đuôi phân bố BASE và trần đề bài, không phải một
  timer mới; không chọn T_p runtime để nhận các pause ngắn khi bo cua.
- A/C chưa có seam đáp ứng đồng thời pose trình bày khác và eligibility
  NPC4 đọc x/z authoritative: filter/sort và render của NPC4 cùng đọc agent
  x/z, trong khi riderSkin bỏ instance walker. Không sửa npc4/main, không
  getter theo ngữ cảnh và không nhận cải thiện chỉ của renderer fallback
  làm nghiệm thu đường mặc định. Không tuyên bố đây là chứng minh mọi thiết
  kế tương lai bất khả thi; đây là không tìm được candidate hợp lệ trong
  vòng review và các ràng buộc này.

P-y: test mới chạy retirement thật, ba vòng instance buffer, cleanup NPC4,
setWalkCap(0→1) tạo identity mới với y hữu hạn, và producer STATE thật cùng
encodeState/decodeC2S thật. 3/3 P-y test đạt. Không có consumer gameplay
serialization của population traffic; audit net/main/audio ghi tại
`traffic-consumers.txt`, `serialization-consumers.txt`, `net-position-source.txt`
và `audio-position-consumer.txt`. Audio giữ vị trí cục bộ; dormant bị skip
trước avoidPlayer nên không sinh lời nói mới. Offline QA có thể lưu pose
chẩn đoán, không phải payload vị trí gameplay. Sentinel là `undefined`,
không phải numerical NaN.

Không seal runtime candidate, không có repair/revert patch. Các gate giữ
runtime (red/green cải thiện, activation, 16 lockstep, drawn sweep, candidate
full66, CPU8, software diag cho rendering đổi) chưa được chạy và không được
ghi PASS. Marker đóng quyết định, không tuyên bố sửa được P0-4.

BASE nhập phẳng: `9347ce26d4a0cf8bd63285577ed20215edabb6a1`.
Floor bất biến: noibo `cc18e55e7df7c9a00fbac78012363709991bf24f`, tại
`/work/attach/CD12Rb-in/floor`. Không áp dụng prototype E1c.

Đã đọc primer, README, GATES, REJECTED, APPROACH_CD12R §3/§5, các ghi chú
E1b/E1c và E1c-FOLLOWUP. 24 REQUIRES đạt; SHA256SUMS của attachment đạt.
BASE full66 bắt đầu ngay sau setup, 3 worker, timeout 3600 s; bằng chứng:
`/work/evidence/cd12rb/{start-time.txt,requires.txt,attach-sha.txt,base-full.log}`.

Định nghĩa chẩn đoán đóng băng trước thay đổi runtime:

- Đứng yên nhìn thấy: vị trí trình bày còn trong bán kính 0,2 m của vị trí
  đầu episode; chỉ đếm walker chưa dormant, trong bán kính ghi instance.
  Episode kết thúc khi vượt bán kính, ra khỏi vùng vẽ, retire dormant hoặc
  tái sinh. Báo max và số episode >90 s, kể cả episode bị cắt ở cuối run.
- Quay đầu: đổi chiều trên cùng cạnh thực sự qua update. Replan chỉ được
  gán nguồn nếu quan sát cả chooseNext trong nhánh replan và release đã chạy;
  thay next hoặc tăng replanAt riêng lẻ không đủ.
- Pacing: ít nhất hai quay đầu do replan trong 120 s của cùng walker.
- Tuổi stationary của mô phỏng, đứng yên trình bày và thời gian sở hữu nút
  là các đại lượng khác nhau; không thay progressAt hoặc trigger.

Checkpoint trước chẩn đoán: chưa chọn repertoire/T_p; P-y lúc đó chờ proof.
Quyết định cuối ở đầu báo cáo và phần validation bên dưới thay checkpoint này.

Checkpoint T+12: headline 15/T1/seed1 hoàn tất, cả 2 tệp raw/diag bằng BASE
sau đúng normalization E1b (chỉ metadata và fleet.ms). Centre có max đứng
yên nhìn thấy 887,35 s, 22 episode >90 s. Bộ đếm sơ bộ ghi 14 đổi chiều có
route replan cũ, nhưng 13 là retirement E1c: `summarize.py` kiểm after.retired
và route thực sự thi hành, còn **1 quay đầu do replan, 0 pacing**. Giữ nguyên
mọi sự kiện gốc; đây là sửa phân loại từ raw, không phải reroll mô phỏng.

Sự kiện đã ghim: walker 78, nút (67,142), release ở t=98,45 s,
RNG count=16876/seed=1165851117, nhu cầu crossing=3. Lúc release walker đang
đi 1,28098 m/s, cửa sổ dịch chuyển <0,2 m mới dài 0,15 s. Đổi chiều cùng
cạnh thực sự ở t=109,60 s, RNG count=18114/seed=431147163, demand=2,
vị trí (63,81134;150,24564), thuộc đoạn bo nút. Heading tại đúng tick đổi
edge-dir chưa đổi; vì vậy test mới ghi cả chuỗi heading quanh cusp, không
dùng đổi tuyến làm bằng chứng heading giật.

Danh mục pose đã rà trước mọi runtime edit (`pose-accesses.json`,
`external-pose-readers.txt`, `traffic-consumers.txt`):

| Nhóm | Reader/writer cần giữ authority |
| --- | --- |
| Khởi tạo/tái sinh | newAgent shape; spawnAgent x/z/h/e/dir/s/lat/y; removeAgent và grp.list; fill; update bubble/cull; setWalkCap anchor |
| Tuyến/hình học | latFor, dirOK, vmaxFor, chooseNext, offsetPoint, place; prev/next/rb/side/latCur |
| Băm/vật lý | rebuildHash, rebuildHashLite, hashFree, hashBodyFree, pathThreat, followLimit, walkerLimit (E1c anchor), avoidPlayer, parkedHit, pushOut |
| Bước mô phỏng | savePose/restorePose, courtWait, retireWait/retireDormant/stepRetired, stepCrossing, recoverStopped, stepAgent; controller prepare/limit/release/reservations |
| Trình bày | writeInstances đọc x/z/h, ghi y/yx/yz và wph/wamp, instance + shadow; vehicle advanceTrafficPose giữ riêng |
| Ngoài module | NPC4 filter đọc finite y và x/z, render đọc x/y/z/h/v; main và golden_hook truyền nguyên agents; check và stats đọc population/pose |

Chưa sửa reader nào. NPC4 đang đọc trực tiếp agent pose và riderSkin bỏ
instance walker; một sửa chỉ vào ma trận instance không chứng minh cải thiện
đường render mặc định. Danh mục serialization được lưu riêng; P-y sau đó được chốt proof-only.

Checkpoint T+24: cả hai headline probe (6 area row) có raw hoàn tất. Với
phân loại từ route được thi hành, số replan reversal lần lượt là
T1 seed1: 1/18/11, T3 seed3: 11/174/13 (Centre/ĐBP/Cầu Đất).
Tại cả ba điểm E1b đã có sự kiện thật; các release dẫn tới reversal xảy ra
khi cửa sổ dịch chuyển <0,2 m chỉ dài tối đa 0,25 s trên 6 area row.
Ngược lại, tất cả 55 release có cửa sổ đứng yên >60 s đều có crossing hoặc
mouthCross đang hoạt động ngay trước release. Những sự kiện này bị I-P2
loại trực tiếp, độc lập với phép ước lượng hình học. Chưa quyết định P cho
đến khi harness diagnosis và test heading hoàn tất.

Giới hạn sidecar được công khai: `zone.curve` chỉ là phân loại bảo thủ;
`zone.mouth` bản đầu dùng spec.left/right không có trong hợp đồng và không
phải oracle eligibility. Không dùng `pavementMax/allPavement` để duyệt một
runtime. Geometry bổ sung đọc roadNet.surfaceAt tại vị trí đã ghi, không
gọi cache controller. Các số displacement, lời gọi choose/release,
RNG, demand và cờ crossing/mouthCross không phụ thuộc phân loại đó.

Harness sidecar bản đầu lỗi xuất kết quả trên instance enumeration không
có update (`r.open` chưa tồn tại), sau khi raw gốc đã ghi đủ 36000 frame.
Giữ nguyên các exit=1 và raw. Bản công cụ mới chỉ bảo vệ danh sách open rỗng,
niêm phong sidecar trong QA source, chạy harness bằng label mới
`cd12rb-symptom-harness-02`; không ghi đè prefix đã lỗi, không coi raw
exit=1 là pass. Đây là sửa hạ tầng chẩn đoán, không phải sửa mô phỏng.

Lỗi fixture P-y lần đầu: cap=1 chưa tạo walker khi dịch bubble; assertion
`assert.ok(a)` thất bại trước retirement, không phải consumer lỗi. Giữ TAP;
fixture chuyển sang tạo population thật rồi setWalkCap(1). Lượt này chạy thêm
một tiến trình test ngắn (~9 s) lúc BASE3 + symptom1 đang chạy: vi phạm giới
hạn slot của GATES, không dùng số timing đó. Các bước sau chờ trống slot.

Các hạng mục đang chờ tại checkpoint này được cập nhật trong phần kết quả cuối.

## Symptom cohort hoàn tất (số mới đo)

| Cell | Centre | Visible max s | Episodes >90 | Replan reversals | Pacing | Choose / release | RNG / demand ticks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| matrix-15-t1-s1.json.gz | [-5, 72] | 887.35 | 22 | 1 | 0 | 835 / 828 | 18000 / 18000 |
| matrix-15-t1-s1.json.gz | [150, -455] | 115.6 | 1 | 18 | 3 | 3678 / 3638 | 18000 / 18000 |
| matrix-15-t1-s1.json.gz | [260, 450] | 71.25 | 0 | 11 | 0 | 1354 / 1350 | 18000 / 18000 |
| matrix-15-t3-s3.json.gz | [-5, 72] | 891.75 | 55 | 11 | 0 | 4750 / 4663 | 18000 / 18000 |
| matrix-15-t3-s3.json.gz | [150, -455] | 488.75 | 27 | 174 | 16 | 13759 / 13438 | 18000 / 18000 |
| matrix-15-t3-s3.json.gz | [260, 450] | 135.15 | 2 | 13 | 0 | 3284 / 3195 | 18000 / 18000 |
| harness-t1-b10.json.gz | [1002, -636] | 37.65 | 0 | 23 | 0 | 1435 / 1413 | 36000 / 36000 |
| harness-t1-b22.json.gz | [1084.4618831413593, -998.5290905022151] | 3.5 | 0 | 25 | 0 | 1916 / 1906 | 36000 / 36000 |
| harness-t1-b25.json.gz | [-615, -353] | 625.55 | 16 | 158 | 10 | 8886 / 8245 | 36000 / 36000 |
| harness-t3-b10.json.gz | [1002, -636] | 1777.65 | 8 | 149 | 4 | 10246 / 9714 | 36000 / 36000 |
| harness-t3-b25.json.gz | [-615, -353] | 844.55 | 23 | 268 | 19 | 21924 / 21220 | 36000 / 36000 |

11 area row gồm 6 headline + 5 harness, 851 reversal do replan và 52 walker pacing theo định nghĩa 2 reversal/120 s. 154 episode đứng yên nhìn thấy >90 s. Không cộng các số này với census E1b lịch sử. Các số không thay đổi vì runtime không đổi.

Bằng chứng: `symptom/{matrix-15-*.json.gz,derived.json.gz}`, `symptom-harness-fixed/{harness-*.json.gz,derived.json.gz}`. Mỗi update có RNG count + seed, crossing demand và danh sách ID; mỗi sự kiện có choose/release provenance. Hai headline exit0; năm harness exit0 dưới label hạ tầng sửa, các exit1 cũ vẫn giữ. Non-interference cuối đã đạt trên đủ các cell; xem phần validation.

P-y proof: `proof-tests.tap` có 3/3 P-y pass; test heading giả thuyết thất bại có chủ đích chẩn đoán, chưa phải focused cuối. `heading-hypothesis-confirm.tap` giữ lần ghi trace đầy đủ. `fixture-heading.json.gz` ghi 1300 update.

## Giới hạn phép đo và quy trình

- Max heading của toàn population trong headline vẫn tới π rad/update, gồm retirement E1c và các nguyên nhân khác. Kết quả 0,066418 chỉ là fixture E1b cụ thể; không suy rằng mọi walker của thành phố quay êm. Sidecar không giữ toàn chuỗi heading của từng sự kiện tự nhiên, vì vậy B không có red/green heading-continuity hợp lệ cho một candidate.
- Geometry tĩnh tại anchor thấy phần lớn wait dài nằm trên mặt vỉa (surfaceAt=0,25); điều đó không làm cờ crossing/mouthCross đã đăng ký biến mất. Không dùng riêng `s`/pavement progress để suy heading, và không nói mọi wait dài đều nằm trong lòng đường.
- Đã có một lượt test P-y 9 s vượt ngân sách 4 slot (đã ghi ở checkpoint), cùng một lượt dựng geometry chỉ đọc ngắn khi BASE3 + symptom1 đang chạy. Đây là FAIL quy trình slot của lượt diagnostic; không dùng chúng làm CPU/perf gate. Không có runtime candidate được giữ dưới số đo này.
- `symptom.py` bản đầu và bản sửa chỉ khác xử lý xuất empty enumeration và niêm phong đường sidecar. Bộ phân loại dẫn xuất tách E1c retirement từ raw, không thay các samples. Báo cáo không biến các exit1 cũ thành pass.
- Không thực hiện safety.py/run_piece.py/identity vì không có piece để seal/activate; các deliverable/gate giữ P đó vẫn thiếu và sẽ được ghi FAIL/not attempted trong self_review, không ngụy tạo zero-activation coverage.

## Handoff ảnh E13 (host, không phải BOX acceptance)

Chụp TIER1 và TIER3 ở **10:00 và 21:00**, weather=clear, timefreeze=1; ghim cùng camera/seed/frame state. Đây là giờ QA được chọn, không phải số gameplay chủ dự án. Host dùng gpulock, PC TIER3 RTX4060 và phone TIER1 portrait; ghi traffic.stats().ms, __hp.tier, __hp.gpu (mục tiêu host 60 fps). Touch chỉ là input UI. Hộp không kết luận FPS hay chất lượng GPU.

Các đích giữ nguyên: (-211,116), (684,13), compound ref42 (-33,579864;165,156401); bubble b25 (-615,-353) và owner-site (-541,-470); bubble b10 (1002,-636) và reported owner-site (1104,-456). Không gọi bubble centre là junction centre.

Hình học ref42 đo mới từ BASE (`host-geometry.json`): local arm origin (-47,159727;168,312801), mouth **(-52,615392;169,580875)**; stripe **(-63,620921;172,138920)**, stopS=133,809213, mouthS=145,108116, gap=11,298903 m. Không thay R; Rc có phép đo riêng.

Sự kiện P, cùng seed của frozen headline, chụp ngay trước/sau thời gian mô phỏng nêu dưới và nhìn vỉa không bị tán cây che:

| Seed/tier | Site | Walker | Release s | Reversal s | Body x,z khi reversal | RNG count tại reversal | Demand |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1/T1 | (67,142) | 78 | 98,45 | 109,60 | (63,811336;150,245643) | 18114 | 2 |
| 3/T3 | (-64,938228;85,293832) | 182 | 96,35 | 104,75 | (-67,950449;89,993684) | 20190 | 6 |
| 3/T3 | (-39,200436;-4,240347) | 171 | 129,95 | 140,35 | (-44,839515;-8,595358) | 24207 | 0 |
| 3/T3 | (67,142) | 175 | 625,05 | 634,85 | (63,764448;150,507560) | 68101 | 0 |

Retire E1c đo mới: Centre seed3/T3 walker585 tại t=278,00 s, anchor (-197,281082;120,564272), gần (-211,116); chụp 277,95/278,05 s từ góc thoáng. Đây là retirement đã có của E1c, không phải thay đổi CD12Rb. Bằng chứng `host-retire-cues.json`.

Committed body từ raw harness (không suy thời gian membership s.owners từ stationary): T1 b25 walker/xe ID286 là **bike**, tại t=767 s, body (-509,509336;-474,316018), edge123 dir0 s=106,671487, next edge648 dir0; blocker leader780/merge800. T1 b10 bike413 t=588 s, body (1106,171066;-471,360571), edge315 dir1 s=87,609613, slotBlocker380. Đây là cờ controlPassed của raw, không phải đo ownership membership trực tiếp. Ra/Rc cung cấp owner/binding-claim census. Nếu J-c được giữ, host chụp exit edge648 dir0 ở (-541,-470), stream crossing đang đi khi queue giữ. R nếu được giữ: stripe ở mouth đo của Rc.

Report-only, không sửa: P0-3 pedestrian exclusion; M2 **Phố Ga** giữ timeout gốc theo docs/TRAFFIC-CD10_REPORT.md:1186; M4 bridge lamp gần (-487,-481) thuộc geometry host; T3 b7/b9 road-data và T1 b22. Không có đánh đổi regression được tự duyệt, không release/push/deploy.

## Checkpoint hoàn tất BASE và proof trước bàn giao

BASE full66 hoàn tất 19:37:28 UTC, exit0, 66/66 run metadata exit0,
54 harness và 12 headline job (36 area row), 78 tệp raw/diag. Wall 3316,78 s.
Chi phí cell min/median/max: harness 11,58/61,66/285,86 s; headline15
200,63/323,07/467,35 s; headline30 405,87/535,22/665,11 s. Đây là chi phí
chạy QA trong hộp, không phải hiệu năng game. `base-completion.json` giữ
số dẫn xuất; `base-analyze.log` có counts54/36, changes0 trên self-compare.

Floor closure hoàn tất 19:47 UTC, exit0: 8/8 job, hai root, traced/plain,
đúng harness1,25 và headline15,1,1. Closure + spot và cả hai non-interference
PASS; chưa thay kết quả này bằng giả định chỉ traffic.js giống nhau.
Sẽ tạo alias floor từ raw BASE với manifest gốc và certificate riêng;
không chạy ma trận thứ ba.

Focused trên BASE có hai test mới và trên cây cuối đều exit0: 20 tests,
17 pass, 0 fail/cancel, 3 skip (hai E1b bị loại đã có và một giả thuyết B
không được xác nhận). P-y 3/3 PASS cả hai cây; không cần red giả.
Strict BASE39/39 và final41/41 file hoàn tất. Cùng một lỗi
`tests/net/traffic_cd12c_mapdata_scope.test.mjs :: E3 scope: export and road-index contracts remain local`;
đối chiếu theo tên còn chờ lệnh analyzer cuối.

P đã chốt T+42, runtime luôn bằng BASE. Không dự báo/chạy candidate mới
sau T+60; phần còn lại chỉ là chứng từ, gate no-change và báo cáo.
Checkpoint BASE này được commit muộn tại khoảng T+123; không ghi giả thời
gian commit T+60. Chi phí cell lấy nguyên run metadata.

## Checkpoint số liệu và timeout phân tích

Strict compare exit0, complete=true, new=[], missingBaseFiles=[]; lỗi E3
buildingsFileSHA256 là lỗi kế thừa giống hệt BASE (expected4d801ecb...,
actual6bdec776...). BASE158 tests:142 pass/1 fail/9 skip/6 TODO; final164:
147 pass/1 fail/10 skip/6 TODO; không cancelled. Đây là PASS không hồi quy,
không phải tuyên bố toàn suite xanh.

Symptom non-interference hoàn tất: 4 raw/diag headline +5 raw harness đều
khớp BASE. Cả5 raw từ harness export lỗi cũng khớp bản sửa; exit1 cũ vẫn
giữ. Evidence: `symptom-noninterference-final.json`.

`evidence.py reuse` hết120s (exit124) trong lần analyzer thứ hai, sau copy
215 file và self-gate BASE đạt. Analyzer riêng120s sau đó exit0:54 harness,
36 headline, changes0, gateWorse0, DMeanFailures0. Lệnh check_gate30s riêng
hết hạn (exit124); không biến timeout thành pass. Certificate trong alias
là record copy-time, KHÔNG đủ chứng nhận reuse cuối. Raw/run metadata vẫn
nguyên byte; chỉ derived summary được analyzer gốc tính lại.
`floor-reuse-timeout-diagnosis.json` ghi assertion hash ban đầu thiếu phân
biệt summary dẫn xuất; `floor-alias-status.json` ghi giới hạn certification.
Không rerun simulation hoặc xoá samples.

## Correction và certification alias cuối

Lệnh `check_gate.py base-repro cd12r-floor --full` theo timeout 30 s đầu
hết hạn exit124. Giữ log đó như timeout gốc. Lượt độc lập với cùng raw,
không rerun mô phỏng, timeout120 s hoàn tất exit0 và ghi
`/work/evidence/analysis/gate-base-repro-cd12r-floor.json`: pass=true,
errors=[], counts54/36, đủ 12 nhóm D ba seed và centre T3 s3=45,80. Vì vậy P6
closure + spot + alias BASE/floor được chứng nhận; không có ma trận thứ ba.
`floor-alias-status.json` ghi cả hai lần chạy.

## Ma trận BASE/floor mới đo

BASE full66 được đo trong lượt này. `cd12r-floor` là alias có closure + spot proof, không phải lượt full thứ ba. Runtime cuối không đổi byte; không có candidate AFTER hay cải thiện được tuyên bố. Mọi delta floor→BASE trong các bảng dưới bằng 0.


| Tier | Bubble | Tâm x,z | Max s | Episodes >120 | Cycle samples | Safety | Recovered |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 1338,375 | 145.45 | 265 | 0 | 0 | 55 |
| 1 | 1 | 1586,-31 | 1772.75 | 508 | 3024 | 0 | 91 |
| 1 | 2 | -433,845 | 19.45 | 0 | 0 | 0 | 0 |
| 1 | 3 | -892,1039 | 10.55 | 0 | 0 | 0 | 0 |
| 1 | 4 | 249,-395 | 64.85 | 0 | 0 | 0 | 0 |
| 1 | 5 | -587,1413 | 9.15 | 0 | 0 | 0 | 0 |
| 1 | 6 | 5,-511 | 63.6 | 0 | 0 | 0 | 0 |
| 1 | 7 | -1274,635 | 46.75 | 0 | 0 | 0 | 0 |
| 1 | 8 | -271,-47 | 50.45 | 0 | 0 | 0 | 0 |
| 1 | 9 | 1376,77 | 21.15 | 0 | 0 | 0 | 0 |
| 1 | 10 | 1002,-636 | 1332.25 | 123 | 27983 | 0 | 23 |
| 1 | 11 | 385.048,-1533.997 | 8.45 | 0 | 0 | 0 | 0 |
| 1 | 12 | -891,400 | 14.15 | 0 | 0 | 0 | 0 |
| 1 | 13 | 684,13 | 49.35 | 0 | 0 | 0 | 0 |
| 1 | 14 | 1271,-489 | 1797.15 | 78 | 68662 | 0 | 2 |
| 1 | 15 | -1039,751 | 15.25 | 0 | 0 | 0 | 0 |
| 1 | 16 | 430,1471 | 8.1 | 0 | 0 | 0 | 0 |
| 1 | 17 | 24,789 | 581.55 | 48 | 0 | 0 | 0 |
| 1 | 18 | -838,1305 | 6.9 | 0 | 0 | 0 | 0 |
| 1 | 19 | -1475.1,-242.7 | 12.85 | 0 | 0 | 0 | 0 |
| 1 | 20 | 119,1363 | 39.25 | 0 | 0 | 0 | 0 |
| 1 | 21 | 308.107,181.925 | 90.8 | 0 | 0 | 0 | 0 |
| 1 | 22 | 1084.462,-998.529 | 1763.75 | 28 | 35557 | 0 | 0 |
| 1 | 23 | -80,563 | 75.05 | 0 | 0 | 0 | 0 |
| 1 | 24 | -315,589 | 56.15 | 0 | 0 | 0 | 0 |
| 1 | 25 | -615,-353 | 1209.1 | 29 | 24342 | 0 | 0 |
| 1 | 26 | -179,-344 | 50.35 | 0 | 0 | 0 | 0 |
| 3 | 0 | 1338,375 | 155.15 | 564 | 0 | 0 | 56 |
| 3 | 1 | 1586,-31 | 1758.75 | 1107 | 372 | 0 | 152 |
| 3 | 2 | -433,845 | 48.35 | 0 | 0 | 0 | 0 |
| 3 | 3 | -892,1039 | 21.65 | 0 | 0 | 0 | 0 |
| 3 | 4 | 249,-395 | 145.55 | 481 | 14255 | 0 | 49 |
| 3 | 5 | -587,1413 | 5.6 | 0 | 0 | 0 | 0 |
| 3 | 6 | 5,-511 | 898.5 | 105 | 18026 | 0 | 5 |
| 3 | 7 | -1274,635 | 581.95 | 93 | 49871 | 0 | 35 |
| 3 | 8 | -271,-47 | 52.75 | 0 | 0 | 0 | 0 |
| 3 | 9 | 1376,77 | 1782.65 | 300 | 79019 | 0 | 107 |
| 3 | 10 | 1002,-636 | 165.15 | 29 | 24663 | 0 | 11 |
| 3 | 11 | 385.048,-1533.997 | 1077.3 | 35 | 0 | 0 | 0 |
| 3 | 12 | -891,400 | 69 | 0 | 1267 | 0 | 0 |
| 3 | 13 | 684,13 | 69.15 | 0 | 0 | 0 | 0 |
| 3 | 14 | 1271,-489 | 1799.95 | 304 | 143800 | 0 | 101 |
| 3 | 15 | -1039,751 | 27.95 | 0 | 0 | 0 | 0 |
| 3 | 16 | 430,1471 | 4.55 | 0 | 0 | 0 | 0 |
| 3 | 17 | 24,789 | 451.95 | 92 | 17439 | 0 | 0 |
| 3 | 18 | -838,1305 | 8.55 | 0 | 0 | 0 | 0 |
| 3 | 19 | -1475.1,-242.7 | 422.75 | 660 | 31631 | 0 | 131 |
| 3 | 20 | 119,1363 | 47.75 | 0 | 0 | 0 | 0 |
| 3 | 21 | 308.107,181.925 | 90.75 | 0 | 1 | 0 | 0 |
| 3 | 22 | 1084.462,-998.529 | 1707.6 | 45 | 33230 | 0 | 0 |
| 3 | 23 | -80,563 | 131.25 | 8 | 285 | 0 | 0 |
| 3 | 24 | -315,589 | 145.15 | 44 | 11511 | 0 | 9 |
| 3 | 25 | -615,-353 | 1705.95 | 185 | 69625 | 0 | 55 |
| 3 | 26 | -179,-344 | 1148.05 | 388 | 75148 | 0 | 126 |


## Headline từng seed: BASE = floor

| Phút | Tier | Seed | Khu | Lock max | Ep >120 | Cycles | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | D7late | D7stopped29 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 40.1 | 0 | 0 | 32 | 0 | 0 | 0.3 | 9.061 | 22.4 | 50.2 | 95.1 | 670 | 0 | — | — |
| 15 | 1 | 1 | ĐBP | 64.95 | 0 | 0 | 48 | 3 | 0 | 8.9 | 7.758 | 21.2 | 39.6 | 64 | 921 | 0 | — | — |
| 15 | 1 | 1 | Cầu Đất | 71.2 | 0 | 0 | 48 | 1 | 0 | 75.5 | 14.223 | 24.9 | 49.6 | 135.5 | 706 | 0 | — | — |
| 15 | 1 | 2 | Centre | 38.95 | 0 | 0 | 32 | 0 | 0 | 1.2 | 12 | 20.6 | 38.8 | 127.8 | 719 | 0 | — | — |
| 15 | 1 | 2 | ĐBP | 52.8 | 0 | 0 | 48 | 0 | 0 | 1.4 | 7.955 | 21.5 | 38.7 | 55.5 | 943 | 0 | — | — |
| 15 | 1 | 2 | Cầu Đất | 60.55 | 0 | 0 | 48 | 0 | 0 | 76 | 19.304 | 27.1 | 63.1 | 136.8 | 700 | 0 | — | — |
| 15 | 1 | 3 | Centre | 41.2 | 0 | 0 | 32 | 0 | 0 | 2.1 | 12.048 | 17.6 | 35.4 | 71.2 | 773 | 0 | — | — |
| 15 | 1 | 3 | ĐBP | 66.6 | 0 | 0 | 48 | 1 | 0 | 5.5 | 6.983 | 21.3 | 38.4 | 65.8 | 902 | 0 | — | — |
| 15 | 1 | 3 | Cầu Đất | 58.55 | 0 | 0 | 48 | 0 | 0 | 87.3 | 13.678 | 20.8 | 38 | 79.2 | 766 | 0 | — | — |
| 15 | 3 | 1 | Centre | 46.8 | 0 | 0 | 32 | 0 | 0 | 2.6 | 12.955 | 18.3 | 34.8 | 71.7 | 1177 | 0 | — | — |
| 15 | 3 | 1 | ĐBP | 65.6 | 0 | 0 | 48 | 1 | 0 | 69.9 | 9.491 | 24.9 | 44.8 | 104.5 | 1950 | 0 | — | — |
| 15 | 3 | 1 | Cầu Đất | 55 | 0 | 0 | 48 | 0 | 5 | 101.9 | 14.6 | 24.4 | 45.4 | 106.1 | 1071 | 0 | — | — |
| 15 | 3 | 2 | Centre | 53.6 | 0 | 0 | 32 | 0 | 0 | 0.9 | 9.968 | 17.8 | 32.5 | 60.4 | 1206 | 0 | — | — |
| 15 | 3 | 2 | ĐBP | 64.95 | 0 | 0 | 48 | 3 | 0 | 67.6 | 10.829 | 25.6 | 47.6 | 103 | 1876 | 0 | — | — |
| 15 | 3 | 2 | Cầu Đất | 52.1 | 0 | 0 | 48 | 0 | 8 | 84.2 | 20.815 | 22.7 | 41.9 | 85.2 | 1085 | 0 | — | — |
| 15 | 3 | 3 | Centre | 45.8 | 0 | 0 | 32 | 0 | 0 | 3.4 | 9.733 | 17 | 31 | 60.3 | 1128 | 0 | — | — |
| 15 | 3 | 3 | ĐBP | 148.7 | 16 | 3053 | 48 | 36 | 59 | 2009.9 | 12.108 | 25.4 | 46.5 | 163.2 | 1807 | 2 | — | — |
| 15 | 3 | 3 | Cầu Đất | 74.5 | 0 | 0 | 48 | 4 | 6 | 126.1 | 16.123 | 27.2 | 52.3 | 151.8 | 1074 | 0 | — | — |
| 30 | 1 | 1 | Centre | 42.5 | 0 | 0 | 32 | 0 | 0 | 0.5 | 9.152 | 19.4 | 38.8 | 95.1 | 1395 | 0 | 49.167 | 0 |
| 30 | 1 | 1 | ĐBP | 64.95 | 0 | 1 | 48 | 3 | 0 | 13.3 | 6.893 | 21 | 38.9 | 64 | 1814 | 0 | 60.667 | 0 |
| 30 | 1 | 1 | Cầu Đất | 71.2 | 0 | 0 | 48 | 1 | 1 | 200.8 | 15.423 | 25.7 | 51.3 | 135.5 | 1442 | 0 | 51.167 | 0 |
| 30 | 1 | 2 | Centre | 38.95 | 0 | 0 | 32 | 0 | 0 | 1.2 | 10.984 | 17.6 | 32.8 | 127.8 | 1487 | 0 | 51.5 | 0 |
| 30 | 1 | 2 | ĐBP | 52.8 | 0 | 0 | 48 | 0 | 0 | 2.9 | 6.717 | 21.6 | 39.5 | 56.9 | 1822 | 0 | 56 | 0 |
| 30 | 1 | 2 | Cầu Đất | 62.9 | 0 | 0 | 48 | 4 | 1 | 165.3 | 17.997 | 26.1 | 56.7 | 136.8 | 1426 | 0 | 47.167 | 0 |
| 30 | 1 | 3 | Centre | 41.2 | 0 | 0 | 32 | 0 | 0 | 2.1 | 11.536 | 17.8 | 35.4 | 71.2 | 1523 | 0 | 48 | 0 |
| 30 | 1 | 3 | ĐBP | 66.6 | 0 | 0 | 48 | 3 | 0 | 8 | 7.625 | 21.6 | 38.8 | 65.8 | 1808 | 0 | 62.167 | 0 |
| 30 | 1 | 3 | Cầu Đất | 58.55 | 0 | 0 | 48 | 0 | 2 | 167.3 | 15.16 | 22.8 | 41.4 | 116.6 | 1492 | 0 | 50.167 | 0 |
| 30 | 3 | 1 | Centre | 47 | 0 | 0 | 32 | 0 | 0 | 8.9 | 11.333 | 17.3 | 32.6 | 71.7 | 2404 | 0 | 85.167 | 0 |
| 30 | 3 | 1 | ĐBP | 68.5 | 0 | 0 | 48 | 2 | 0 | 133.3 | 9.522 | 24.6 | 44.8 | 104.5 | 3892 | 0 | 131 | 0 |
| 30 | 3 | 1 | Cầu Đất | 55 | 0 | 0 | 48 | 0 | 8 | 146.2 | 15.07 | 25.4 | 48.4 | 106.1 | 2140 | 0 | 73 | 0 |
| 30 | 3 | 2 | Centre | 53.6 | 0 | 0 | 32 | 0 | 0 | 5.1 | 10.949 | 17.5 | 32 | 60.6 | 2409 | 0 | 82.333 | 0 |
| 30 | 3 | 2 | ĐBP | 64.95 | 0 | 0 | 48 | 3 | 0 | 111.5 | 11.07 | 25.9 | 49.1 | 103 | 3743 | 0 | 123.667 | 0 |
| 30 | 3 | 2 | Cầu Đất | 68.85 | 0 | 0 | 48 | 1 | 13 | 167.5 | 19.649 | 24.9 | 47 | 114.3 | 2164 | 0 | 75.5 | 0 |
| 30 | 3 | 3 | Centre | 48.8 | 0 | 0 | 32 | 0 | 0 | 10.2 | 10.192 | 17.3 | 31.6 | 64.2 | 2285 | 0 | 78.833 | 0 |
| 30 | 3 | 3 | ĐBP | 148.7 | 16 | 3053 | 48 | 36 | 59 | 2080.4 | 10.624 | 24.5 | 43.6 | 163.2 | 3796 | 2 | 134.5 | 0 |
| 30 | 3 | 3 | Cầu Đất | 80.3 | 0 | 0 | 48 | 6 | 14 | 242.6 | 15.632 | 26.8 | 49.1 | 151.8 | 2154 | 0 | 72.667 | 0 |


## Trung bình D ba seed: BASE = floor

| Phút | Tier | Khu | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | D7late | D7stopped29 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | 32 | 0 | 0 | 1.2 | 11.036 | 20.2 | 41.467 | 98.033 | 720.667 | 0 | — | — |
| 15 | 1 | ĐBP | 48 | 1.333 | 0 | 5.267 | 7.566 | 21.333 | 38.9 | 61.767 | 922 | 0 | — | — |
| 15 | 1 | Cầu Đất | 48 | 0.333 | 0 | 79.6 | 15.735 | 24.267 | 50.233 | 117.167 | 724 | 0 | — | — |
| 15 | 3 | Centre | 32 | 0 | 0 | 2.3 | 10.885 | 17.7 | 32.767 | 64.133 | 1170.333 | 0 | — | — |
| 15 | 3 | ĐBP | 48 | 13.333 | 19.667 | 715.8 | 10.81 | 25.3 | 46.3 | 123.567 | 1877.667 | 0.667 | — | — |
| 15 | 3 | Cầu Đất | 48 | 1.333 | 6.333 | 104.067 | 17.18 | 24.767 | 46.533 | 114.367 | 1076.667 | 0 | — | — |
| 30 | 1 | Centre | 32 | 0 | 0 | 1.267 | 10.557 | 18.267 | 35.667 | 98.033 | 1468.333 | 0 | 49.556 | 0 |
| 30 | 1 | ĐBP | 48 | 2 | 0 | 8.067 | 7.078 | 21.4 | 39.067 | 62.233 | 1814.667 | 0 | 59.611 | 0 |
| 30 | 1 | Cầu Đất | 48 | 1.667 | 1.333 | 177.8 | 16.193 | 24.867 | 49.8 | 129.633 | 1453.333 | 0 | 49.5 | 0 |
| 30 | 3 | Centre | 32 | 0 | 0 | 8.067 | 10.825 | 17.367 | 32.067 | 65.5 | 2366 | 0 | 82.111 | 0 |
| 30 | 3 | ĐBP | 48 | 13.667 | 19.667 | 775.067 | 10.405 | 25 | 45.833 | 123.567 | 3810.333 | 0.667 | 129.722 | 0 |
| 30 | 3 | Cầu Đất | 48 | 2.333 | 11.667 | 185.433 | 16.784 | 25.7 | 48.167 | 124.067 | 2152.667 | 0 | 73.722 | 0 |


Không bù cell xấu bằng cell tốt. Tất cả 54 harness/36 headline scalars bằng floor; Centre (15,3,3,0) phải được check_gate xác nhận ≤45,80 s. Đây là chứng nhận BASE và no-change, không phải nghiệm thu một sửa P.

## Lệnh kiểm và kết quả cuối

Mọi đường evidence ngắn dưới đây nằm trong `/work/evidence/cd12rb/`;
raw chung ở `/work/evidence/`. Source và manifest được lưu trước khi
kết thúc container. Tất cả số ma trận là đo mới trong lượt này; bảng floor
là alias đã chứng minh, không phải số CD9/CD11 lịch sử.

| Hạng mục | Lệnh chính / evidence | Kết quả |
| --- | --- | --- |
| BASE | `timeout 3600s python3 tools/qa/cd10/run.py base-repro --revision 9347ce26d4a0cf8bd63285577ed20215edabb6a1 --workers 3` | exit0; 66/66 |
| Symptom | `timeout 1500s python3 tools/qa/cd12r/b/symptom.py --source /work/base-wt --harness '1,25;3,25;1,10;3,10;1,22' --headline '15,1,1;15,3,3' --sites '67,142;-39.2,-4.24;-64.938,85.294' --workers 1 --out /work/evidence/cd12rb/symptom` | 2 headline exit0; 5 harness export exit1, giữ nguyên |
| Harness export sửa | Cùng CLI, `--headline '' --label cd12rb-symptom-harness-02 --out /work/evidence/cd12rb/symptom-harness-fixed`; `queue.json` giữ exact argv | 5/5 exit0; raw không đổi |
| Floor | `timeout 900s python3 tools/qa/cd12r/b/evidence.py closure --before /work/attach/CD12Rb-in/floor --after /work/base-wt --harness '1,25' --headline '15,1,1' --workers 1 --out /work/evidence/cd12rb/floor-proof` | exit0, 8/8 job; closure32 harness/44 headline entry, union24 JS runtime |
| Alias | `timeout 120s python3 tools/qa/cd12r/b/evidence.py reuse --from /work/evidence/base-repro --label cd12r-floor --closure /work/evidence/cd12rb/floor-proof/closure.json --out /work/evidence` | exit124; copy/raw metadata đúng, analyzer cuối chưa xong |
| Alias phân tích tiếp | `timeout 120s python3 tools/qa/cd10/analyze.py compare base-repro cd12r-floor` | exit0; 54/36, changes0, DMeanFailures0 |
| Alias gate | `timeout 30s python3 /work/attach/CD12Rb-in/check_gate.py base-repro cd12r-floor --full`, sau đó cùng lệnh với timeout120s | exit124 ban đầu; exit0 mở rộng, PASS coverage/scalars |
| Strict BASE | `timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12rb-base-strict --root /work/base-wt --strict` | complete39/39; lỗi kế thừa1 |
| Strict final | `timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12rb-final-strict --strict` | complete41/41; lỗi kế thừa1 |
| Strict compare | `timeout 120s python3 tools/qa/cd10/analyze.py tests cd12rb-base-strict cd12rb-final-strict` | PASS, new0, missing0 |
| Focused BASE/final | Lệnh dưới, lần lượt cwd `/work/base-wt`, `/work/repo` | exit0/0, 17 pass +3 skip mỗi cây |
| Water | `timeout 60s node tools/waterbfs.mjs` | exit0, waterbfs.txt |

```sh
timeout 180s node --max-old-space-size=512 --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_cd12r_b_*.test.mjs tests/net/traffic_cd12e_integration.test.mjs tests/net/traffic_cd12e_signal_retire.test.mjs tests/net/traffic_e1b_replan_reversal.test.mjs
```

Không có piece runtime được seal: parent của toàn bộ diagnostics là BASE;
P=NO_CANDIDATE, P-y=PROOF_ONLY_NO_CHANGE, runtime delta0. Không repair/revert
patch; patch bàn giao chỉ gồm tests/QA/report và append KNOWLEDGE. Không
newOverlaps=0 hay 16-row I-P1 certificate được tuyên bố. CPU8, candidate
probe/full/activation/safety và software diag không chạy vì không có thay
đổi runtime/rendering. Đây là các gate thiếu cho một sửa P, không phải PASS.

Boundary player/footprint/mouth/zebra/resumption của candidate P chưa có
candidate để kiểm. Test E1c đã có vẫn chạy nguyên byte; test mới P-y kiểm
retire/instance/NPC4/payload và cap/recycle. Constructor declaration và
14 returned keys đúng BASE. Không đổi clock/progressAt/replan/seed, không
đọc thêm controller trong production, không sửa NPC4/main/traffic_pose.

Closure dùng Node v24.21.0, giữ dynamic load trace và 10 pin công cụ;
`floor-proof/closure.json` SHA256
`ab98c8d69538f89f04f81a20407c816e88414c6b0e598d5c7631ab7dc79bd792`.
Các file công cụ frozen không đổi; `final-scope.json` và
`final-source-manifest.json` ghi hash cụ thể. Alias certificate là copy-time
record; final alias validation tách summary dẫn xuất khỏi raw/run metadata.

## Kết luận và phần còn lại

P0-4 vẫn chưa sửa. Không có red/green cải thiện hợp lệ trong repertoire được
phép; không đổi mô phỏng để lấy cải thiện hình ảnh. P-y không phát hiện
consumer lỗi và giữ sentinel `undefined`. Rc phải đếm runtime hash: Rb đóng
góp **0 delta**, dù có tests và báo cáo mới. Không tự mở vòng fix tiếp.

Self-review ở `/work/evidence/cd12rb/self_review.md` ghi PASS/FAIL từng yêu
cầu và các lỗi quy trình: slot diagnostic vượt4 ngắn, checkpoint BASE
commit muộn, reuse120s/check_gate30s hết hạn ban đầu. Các lỗi/log vẫn giữ.
Không có CPU/performance/GPU acceptance và không có cải thiện runtime
được nghiệm thu. Không release/push/deploy; host E13/Rc tiếp nhận giới hạn
và các tọa độ sự kiện đã ghi.

STATUS: NO-GO: P NO_CANDIDATE; P-y proof-only, runtime giữ nguyên BASE.
