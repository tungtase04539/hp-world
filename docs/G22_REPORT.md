# G22 — bằng chứng chống gian lận v2, chỉ quan sát

Ngày chạy: 2026-11-06. Base thực tế: `e12d563fee694d07074bf34eb92680a8b7bee34c` (`base`, không có lịch sử noibo cũ). Primer được đọc trước mọi thăm dò; các anchor được định vị lại theo tên trên base, không dùng số dòng của 44e739d9. Đầu vào chỉ đọc: `/work/attach/G22-in/`; GDD phần phối hợp §4.1, §8, §13.2, §16, §17; BUILD_PLAN §0/G22 và các quyết định #7/#11/#23/Q1 đã đối chiếu; checksum đã lưu trong `inputs_sha256.txt`. Bằng chứng: `/work/evidence/g22/`, trần 20 MB.

G22 hoàn tất: 36/36 kiểm mới đạt; full client và server đã hoàn tất, mọi lỗi đều tái hiện trên base sạch theo tệp và tên test. Không dùng lượt dở dang làm bằng chứng hoàn tất. Không bật cờ, không push/deploy, không sửa luật trả tiền hoặc phản hồi người chơi. Không có migration, client change hay tác tử con.

## Hợp đồng và Step 0

`contracts_used.txt` liệt kê symbol, bảng/cột với `file:line` **trên base**, gồm F2, parseBool, G0 tables/functions, G2 normalizer/hash/host, G11, G17a, boot và các journal. Đã đọc CONTRACTS (units/authority, bus/composition, G0b hooks), F2, OPS1/OPS1F, G2, G11, G17a reports, toàn collector/alerts/catalog, mọi tệp jobs4/API, migrations 221/226/229, harness và dummy plugin. Phần §8e trong KNOWLEDGE base mang tên thời tiết; không có heading “Sổ sai lầm”; các trap PGlite/J15/F2 liên quan đã đối chiếu với primer và knowledge.

Core đều có: `recordViolation`, collector `enabled`, `app.provide('anticheat', service)`, `endSession`, `flush`, `v2_jobs4_task.events_hash/group_id`, `v2_service_log`, `v2_rep_vote`, `parseBool`, `normalizeLog`, `eventsHash`. Không vá upstream để bù hợp đồng.

**Observer seam:** không có observer nhận submitted events + elapsedS trong `createJobs4`, group finish, verify hoặc API register. `v2.shift.done` chỉ chứa sáu field của catalog, không chứa log/elapsedS. Vì vậy `observeShift` chưa nối; đây là nhánh bàn giao I1 được task cho phép. `observer_seam.txt` ghi kết quả.

`normalizeLog` giữ `atMs`/`reactionMs`, sắp theo thời điểm, kiểm bytes và giới hạn qua `logLimits`; không cần guard thay envelope. Nó bỏ precision key ở top level, nên chỉ chọn precision key số đã được original-byte validation xác nhận; cũng đọc key trực tiếp trong payload. Không giữ raw log trong bằng chứng.

Khác facts cũ: `js/shared/v2/jobs/host.js:41` trên base đã thêm `future_event` khi atMs vượt elapsedS. Test khóa hành vi này: B1–B4 vẫn hợp lệ qua G2, B5 đã bị G2 chặn. Giữ `clock_skew` đúng nhiệm vụ, nhưng không gọi nó là phát hiện mới vượt G2.

## Catalog pins

`catalog_pins_base.txt` giữ nguyên output `git grep -n -E "alert-catalog|ALERT_CATALOG" -- server/test tests`:

- (a) `alert_admin.test.js`: iterate/count động theo catalog; giữ nguyên.
- (b) `f2_anticheat_port.test.js`: chỉ đổi hash literal. Ba kind F2 vẫn vắng và vẫn fold về `ops`; assertion khác giữ nguyên.
- (b) `ops1_catalog.test.js`: chỉ thêm bốn key vào literal expected-added. Mọi entry cũ giữ nguyên giá trị/thứ tự.

Hai test pin và các test G22 đều đạt sau catalog; không cần fallback PARTIAL. Diff đầy đủ phần được phép:

```diff
diff --git a/server/test/f2_anticheat_port.test.js b/server/test/f2_anticheat_port.test.js
index 84d2baa..f2c6fd9 100644
--- a/server/test/f2_anticheat_port.test.js
+++ b/server/test/f2_anticheat_port.test.js
@@ -33,7 +33,7 @@ test('F2: collector factory and reserved alert exports exist', async () => {
 });
 test('F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops', async () => {
   const bytes=fs.readFileSync(new URL('../src/alert-catalog.js',import.meta.url));
-  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'a5ec1a75be901c96bf88cba8a4008d1a303b0dde0f63bc1812af75258bb23aeb');
+  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'e1d00e9e1126a2f7e77bb0749f77c3112b854b5f737a4444d50e4753cdcdc196');
   const { ALERT_CATALOG, alertDefinition }=await import('../src/alert-catalog.js');
   for(const kind of kinds){assert.ok(!Object.hasOwn(ALERT_CATALOG,kind));assert.equal(alertDefinition(kind),ALERT_CATALOG.ops);}
 });
diff --git a/server/test/ops1_catalog.test.js b/server/test/ops1_catalog.test.js
index 171f85c..1f9cf8d 100644
--- a/server/test/ops1_catalog.test.js
+++ b/server/test/ops1_catalog.test.js
@@ -3,5 +3,5 @@ import { ALERT_CATALOG } from '../src/alert-catalog.js';
 test('OPS1 catalog preserves every base entry byte-for-value and adds five Vietnamese kinds',()=>{
  const base=JSON.parse(fs.readFileSync(new URL('./fixtures/ops1/base-catalog.json',import.meta.url)));
  for(const [kind,value]of Object.entries(base))assert.deepEqual(ALERT_CATALOG[kind],value);
- const added=['docker_down','restore_drill','restore_drill_ok','watchdog_stale','rollback_missing'];assert.deepEqual(Object.keys(ALERT_CATALOG).filter(k=>!Object.hasOwn(base,k)).sort(),added.sort());for(const k of added)assert.equal(ALERT_CATALOG[k].length,3);
+ const added=['docker_down','restore_drill','restore_drill_ok','watchdog_stale','rollback_missing','v2_plausibility','v2_service_abuse','v2_vote_abuse','v2_group_abuse'];assert.deepEqual(Object.keys(ALERT_CATALOG).filter(k=>!Object.hasOwn(base,k)).sort(),added.sort());for(const k of added)assert.equal(ALERT_CATALOG[k].length,3);
 });
```

## Test đỏ trên base và test tập trung

Viết cả năm tệp test mới trước mã production, chạy đúng hai lệnh trên cây còn ở base:

```sh
node --test tests/v2/g22_*.test.mjs
cd server && node --test test/g22_*.test.js
```

`base_fail.txt`: client exit 1 với `g22_detectors` thiếu `v2/abuse.js`, `g22_plausibility` thiếu `jobs4/plausibility.js`; server exit 1, cả `g22_abuse`, `g22_catalog`, `g22_flag` thiếu `v2/abuse.js`. Mỗi tệp mới đều đỏ vì contract G22 chưa tồn tại.

```text
FAIL tests/v2/g22_detectors.test.mjs — ERR_MODULE_NOT_FOUND: server/src/game/v2/abuse.js
FAIL tests/v2/g22_plausibility.test.mjs — ERR_MODULE_NOT_FOUND: server/src/game/jobs4/plausibility.js
client exit: 1; tests 2; pass 0; fail 2
FAIL test/g22_abuse.test.js — ERR_MODULE_NOT_FOUND: server/src/game/v2/abuse.js
FAIL test/g22_catalog.test.js — ERR_MODULE_NOT_FOUND: server/src/game/v2/abuse.js
FAIL test/g22_flag.test.js — ERR_MODULE_NOT_FOUND: server/src/game/v2/abuse.js
server exit: 1; tests 3; pass 0; fail 3
```


Final focused: **17/17** pure/client (`new_client_final.txt`); **19/19** server mới qua kiểm kết hợp (`new_server_final.txt`; phần monitor sau hard-bound drain cuối **11/11** trong `collector_backlog_green.txt`). Catalog + pins ban đầu 21/21, sau đó thêm hai kiểm journal trực tiếp. Một lần bổ sung test biên bị lỗi cú pháp đã được giữ raw và sửa bằng commit mới, không rewrite; cây cuối đã xanh.

`dedupe_limit_red.txt` tái hiện lỗi thêm bằng chứng trùng khi ép durable dedupe LIMIT=1, LRU=1 (23 thay vì 12). Fix bỏ ghi phần chưa xác định khi kết quả chạm LIMIT; kiểm lại đạt. Kiểm observer chặn hàng chờ >64 và TTL nhóm 30 phút; budget cảnh báo vẫn ít nhất một giờ dù injected policy yêu cầu nhanh hơn.

## Phát hiện và margins

Chỉ fixture tổng hợp, **không có log người chơi thật**. 300 human-like logs dùng seededRandom, ex-Gaussian μ200–300 ms, σ20–45, τ50–150; redraw dưới floor+5; cue gaps dựa task/stage 3–25 s với log-normal noise và 5% pauses 30–60 s. 64 event/log, span ≥ dummy minDurationS, elapsed=span+1–8 s. B1–B5 có 50 log/family. Snapshot chứa 40 human +10/family, tái tạo đúng byte.

| Pattern | Flagged / total logs or affected rows | Flagged accounts | G0 valid | Current G2 valid |
|---|---:|---:|---:|---:|
| human | 0/300 | — | 300/300 | 300/300 |
| B1 | 50/50 | — | 50/50 | 50/50 |
| B2 | 50/50 | — | 50/50 | 50/50 |
| B3 | 50/50 | — | 50/50 | 50/50 |
| B4 | 50/50 | 150 | 50/50 | 50/50 |
| B5 | 50/50 | — | 50/50 | 0/50 |
| svc_pair_saturation | 10/10 | 2 | N/A | N/A |
| svc_reciprocal | 8/8 | 2 | N/A | N/A |
| svc_concentration | 30/30 | 3 | N/A | N/A |
| vote_reciprocal | 4/4 | 2 | N/A | N/A |
| vote_clique | 6/6 | 3 | N/A | N/A |
| vote_fresh_accounts | 8/8 | 1 | N/A | N/A |
| vote_burst | 8/8 | 1 | N/A | N/A |
| group_clone_log | 2/3 | 2 | N/A | N/A |
| group_lockstep | 2/2 | 2 | N/A | N/A |
| precision_streak | 1/1 | 1 | N/A | N/A |
| zero_error | 14/14 | — | N/A | N/A |


B4 tương ứng 150 account/task submissions trên 50 log gốc. Cột affected rows đếm hàng có ít nhất một đầu mút được gắn đúng code; riêng group_clone chỉ 2/3 thành viên. 300 human hashes xét chung cho 0 replay signals. Friends dùng đến cap trong 2 ngày, one-way/old/spaced votes có dữ liệu, nhóm 3 người khác log và khác nhịp đều yên lặng.

```text
Synthetic calibration; not real-player false-positive evidence.
reaction_floor: threshold=0.8; closest human=0.0625; closest bot=1; human margin=0.921875
reaction_flat: threshold=0.09; closest human=0.12626718988332641; closest bot=0.025483104087964312; human margin=0.40296877648140467
interval_periodic: threshold=0.1; closest human=0.49328708209899125; closest bot=0.0008992333225579228; human margin=3.932870820989912
clock_skew: threshold=5; closest human=-1.0026729999999588; closest bot=160; human margin=1.2005345999999917
zero_error: threshold=16; closest human=0; closest bot=64; human margin=1
precision_streak: threshold=10; closest human=1; closest bot=10; human margin=0.9
replayed_log: threshold=2; closest human=1; closest bot=3; human margin=0.5
zero_error margin measures sample eligibility: humans have no precision metrics. This does not calibrate errors in real recordings.
```

Các assertion kiểm khoảng cách human ≥25% threshold cho bốn statistic liên tục và ba ngưỡng rời rạc. Với zero_error, margin chỉ đo số mẫu đủ điều kiện: fixture human chưa có precision metric; không phải hiệu chuẩn lỗi thao tác của người thật.

## Tín hiệu → family → nguồn → ngưỡng

Mọi hàng là dấu hiệu cho quản trị, không tự loại ca/phiếu hoặc đổi quality/XP/rank/counting. Các signal chỉ có accountId của chính tài khoản + code/value/limit/n.

| Code | Family | Input và G22 threshold | Quan hệ với hard rules |
|---|---|---|---|
| reaction_floor | v2_plausibility | ≥16 reactions; share trong [table floor, floor+45 ms) ≥.8 | Tất cả reaction vẫn ≥floor G0 |
| reaction_flat | v2_plausibility | ≥16 reactions; CV <.09 | G0 kiểm floor, không kiểm reaction CV |
| interval_periodic | v2_plausibility | ≥16 intervals; CV <.1; sd vẫn ≥table jitter | Timer ±10 ms qua jitter floor G0 |
| clock_skew | v2_plausibility | last log time−server elapsed >5 s | G0 không có server elapsed; G2 base đã chặn future_event |
| zero_error | v2_plausibility | Một precision key có ≥16 số, tất cả đúng 0 | Precision hoàn hảo có thể hợp lệ; chỉ dấu hiệu |
| precision_streak | v2_plausibility | 10 ca valid gần nhất cùng nghề đều bằng economy.quality.max | Các ca riêng vẫn hợp lệ/chất lượng cao |
| replayed_log | v2_plausibility | Hash không null trên ≥2 task khác nhau; mỗi account signal riêng | G2 lưu fingerprint, không coi hash là quyền hay receipt |
| svc_pair_saturation | v2_service_abuse | Directed pair+kind chạm SERVICE_PAIR_CAPS trên ≥5/7 ngày VN | Không vượt cap từng ngày G11 |
| svc_reciprocal | v2_service_abuse | Hai chiều cùng ngày trên ≥4/7 ngày | Từng receipt vẫn hợp lệ dưới cap |
| svc_concentration | v2_service_abuse | ≥30 dịch vụ của seller; top≤2 buyers chiếm ≥.9 | G11 không cấm tập trung dưới cap; seller và top buyers có signal riêng |
| vote_reciprocal | v2_vote_abuse | Phiếu counted hai chiều ở ≥2/4 tuần | Mỗi voter vẫn ≤3/tuần, đủ trust, không self-vote |
| vote_clique | v2_vote_abuse | Triangle ≥3 account, mọi cặp đều có phiếu hai chiều cùng tuần | Mỗi người trong nhóm 3 dùng 2 phiếu |
| vote_fresh_accounts | v2_vote_abuse | Target có ≥8 phiếu/tuần; ≥.8 từ account tuổi <3 ngày lúc bỏ phiếu | G17a không loại theo tuổi nếu các điều kiện khác đủ |
| vote_burst | v2_vote_abuse | ≥6 phiếu tới target trong 5 phút | Nhiều voter khác nhau vẫn hợp lệ |
| group_clone_log | v2_group_abuse | ≥2 thành viên group có cùng hash không null | Thiết bị đã biết riêng vẫn có thể phối hợp log; G22 không đọc thiết bị |
| group_lockstep | v2_group_abuse | Cùng số event ≥16; ≥.9 có abs ΔatMs≤20 ms | G2 hard duration/group-count không kiểm tương quan thời điểm |

## G22 proposals

Tất cả số dưới đây là **G22 proposals**, không phải số owner mới. Floor/jitter, quality max, service caps, VN day/week đều lấy từ G0/G2; không chép lại constants vào production.

- PLAUSIBILITY_POLICY: floorBandMs=45, floorShare=.8, minN=16, reactionCvMin=.09, intervalCvMin=.1, skewToleranceS=5, precisionRun=10, replayTasks=2, maxRows=20000; guard maxTimeMs=86400000, maxReactionMs=600000.
- PRECISION_KEYS (14): errorMs, timingErrorMs, offsetCm, yawDeg, offsetM, headingDeg, lateralM, longitudinalM, angleDeg, offsetMm, speedErrorFraction, accuracyMs, relativeWeightError, torqueErrorDeg. Các plugin tính metric trên server nhưng không gửi key thì G22 không suy diễn thêm.
- ABUSE_POLICY: serviceWindowDays=7, saturationDays=5, reciprocalDays=4, concentrationShare=.9, concentrationMinN=30, concentrationBuyers=2; servicePairCaps tham chiếu SERVICE_PAIR_CAPS.
- voteWindowWeeks=4, reciprocalWeeks=2, cliqueMinN=3, freshShare=.8, freshMinN=8, freshAgeDays=3, burstN=6, burstWindowMin=5.
- shiftWindowDays=7, groupCloneMinN=2, minN=16, lockstepMs=20, lockstepShare=.9, groupTtlMs≤1800000, maxGroupEntries≤5000, maxDedupeKeys≤20000, maxPendingObservations≤64.
- queryLimit≤20000 mỗi source, accountLimit≤40000, dedupeQueryLimit≤20000, scanEveryMs=600000, alertEveryMs≥3600000, advisoryLock=72420222, collectorBatch=50 (ngưỡng flush sau khi đóng account, có thể vượt ở account cuối), collectorDrainPasses=102 (hard bound). listSignals hard limit≤500; số precision/replay input tối đa 20000 hàng. ID guard 1–160 ký tự, chỉ dữ liệu số hữu hạn.

## Monitor, RAM và giới hạn truy vấn

`scan` chia hai pha: một transaction READ ONLY với try-advisory xact lock, mọi SELECT có LIMIT; detector/history/replay và **một** batched durable dedupe query nằm trong transaction. Không lấy được lock thì bỏ tick. Watermark chỉ tiến sau pha 2 thành công; khoảng đọc từ watermark−window tới injected now, vote/day boundaries qua G0. Sau commit mới queue record/endSession/flush. Overlap trên một monitor nhận đúng cùng promise.

Dedupe dùng (account,code,**ngày VN thật**) vì F2 đóng timestamp bằng Date.now. LRU đúng nghĩa, tối đa 20000 key, cộng một query DISTINCT theo batch candidate accounts từ đầu ngày VN thật. Query chạm LIMIT thì không ghi những candidate chưa xác định, tránh duplicate khi seed bị cắt. Có thể thiếu coverage ở quy mô vượt bound, được để owner/I1 cân chỉnh; không đánh đổi bằng sửa gameplay. `observeShift` không mở transaction, dùng một batched dedupe query ngoài transaction cho lượt có signal mới.

Nhóm giữ tối đa 5000 bản ghi, TTL so sánh≤30 phút (dọn lazy ở observation kế tiếp, stop xóa toàn bộ), chỉ timestamp Float64Array và IDs/metadata; không giữ payload hay hash trong buffer. Ở event limit G2 base 2000: tối đa 80.000.000 byte timestamp (~76,3 MiB), cộng overhead Map/IDs và bảng đọc bounded. Tối đa 64 observer chờ; quá bound bỏ observation, không ảnh hưởng finish. Một scan và pha record được serialize; phase-1 tối đa 60000 source rows +40000 account rows +20000 dedupe rows, thực tế account IDs chỉ từ bounded votes. Bộ nhớ còn phụ thuộc object overhead và dữ liệu caller; không gọi đây là quota RSS cứng.

Mỗi account của một lượt dùng cùng object `{accountId,sessionKey:'v2-abuse'}`, record xong mới endSession bằng Date.now. RAM pseudo-session F2 được đóng lần lượt, không giữ theo ngày; mỗi state vẫn dưới cap 4000 violations của F2. Record detail chỉ reason/points/limit/sequence/dtS; không text tự do, partner IDs, thiết bị hoặc hash. dtS là window dịch vụ/phiếu/lịch sử/nhóm, hoặc elapsedS server cho single-log signals. Chỉ collector được ghi anticheat tables; G22 chỉ SELECT.

F2 có hàng đợi tối đa 10000 event và drain tối đa 100 event/call; flush khi bộ đếm đạt 50 violations sau khi đóng account (có thể vượt 50 trong account cuối), rồi tối đa 102 flush cuối để bao phủ backlog, snapshot drain đang chạy và batch cuối. Đây là bound theo hợp đồng F2 hiện tại, không phải số owner; collector tự bỏ qua việc ghi khi queue rỗng. `collector_backlog_red.txt` chứng minh hai flush cũ trả về khi evidence vẫn chưa lưu (0 thay vì 1); regression với 3000 action nền nay đạt và restart không thêm hàng. Scan chỉ resolve sau record/close/flush. F2 vẫn có thể bỏ sự kiện khi queue tràn, DB outage hoặc process loss; G22 không thay collector để tự hứa durability tuyệt đối. Cửa sổ nhiều instance vẫn tồn tại: instance thứ hai có thể đọc trước instance thứ nhất drain, sau read-transaction commit; mỗi instance dedupe một lần/account/code/day trong bound. Không có migration hay khóa được giữ qua collector work để tự nhận bảo đảm exactly-once giữa instance.

`scan_perf.json` ghi 5000 task+5000 service+2000 vote rows, **7 query của G22 pha đọc**, 378,946 ms (<10 s) trong lượt full-server G22 cuối. Truy vấn của real collector ở pha 2 (finalize/drain/reconcile) không nằm trong bảy query này, phụ thuộc số account bị gắn dấu hiệu và backlog F2. LIMIT chặn số hàng trả về, không bảo đảm tổng I/O trên bảng lớn. Đây là guard Node/DB của task, không phải đo FPS/GPU. PGlite kiểm transaction/dữ liệu, không chứng minh lịch khóa đa kết nối PostgreSQL thật.

## Whole suites và đối chứng base

Hai suite đã khởi động nền ngay sau code commit đầu (09:48 UTC). Sau sửa fixture, giới hạn hàng chờ và dedupe, lượt đầu được dừng có chủ đích, giữ `*_initial.txt`/`suite_initial.json`; không dùng nó làm lượt hoàn tất. Full-server canonical bắt đầu 10:06 UTC; collector backlog fix 6ea3fd1 được thêm trước khi runner tới G22 và case backlog mới đã đạt trong chính log này. Client canonical sau chốt bắt đầu 2026-11-06T10:34:09.081707+00:00; `client_frozen_run.json` giữ provenance. Mọi module/test G22 cuối còn được chạy tập trung riêng. `suite_processes.json` lưu PID, lệnh, SHA, thời gian và NODE_OPTIONS=--max-old-space-size=512. Không cài dependency. Server deps có sẵn; root/tool node_modules không được cấp thực tế, dù job ghi --deps both.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/v2/*.test.mjs > /work/evidence/g22/tests_final.txt
cd server && npm test > /work/evidence/g22/server_final.txt
```

Client canonical hoàn tất sau chốt mã:3196 tests,3069pass/13fail/113skip/1TODO, exit1,978558.264ms (`tests_final.txt`). Rerun đủ12tệp lỗi trên `/work/base` nguyên trạng, dùng server/node_modules theo chế độ chỉ đọc:84 tests,71pass/13fail, exit1 (`client_base_failed_files.txt`). Cả13tên lỗi khớp,0lỗi mới (`client_comparison.json`); prefix đường dẫn tuyệt đối của runner đã chuẩn hóa về đường dẫn repo trước khi so tên. `gfx_xb1_gate` hết heap ở cùng512MB trên cả hai cây; không gán lỗi môi trường đó cho mã G22. TODO facade memory cũng tái hiện trên base (7tests,6pass/1TODO, exit0, `client_base_todo.txt`). Không xem skip/TODO là pass. uWS fallback ws do GLIBC là môi trường base. Lượt client hoàn tất trước chốt cùng kết quả được giữ trong `tests_pre_freeze.txt`, các lượt đầu dở dang vẫn tách riêng.

| Tệp / tên test lỗi | Final | Base sạch |
|---|---|---|
| `tests/a9_trees.test.mjs` / J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL | FAIL |
| `tests/d5_brand.test.mjs` / all shipped VI/EN keys and text are complete and intact | FAIL | FAIL |
| `tests/e10_hermetic_census.test.mjs` / E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL |
| `tests/e15_vehicle_lamps.test.mjs` / E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL | FAIL |
| `tests/e3b_buildings.test.mjs` / E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL | FAIL |
| `tests/gfx_capture_gate.test.mjs` / X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL | FAIL |
| `tests/gfx_patch_audit.test.mjs` / X0a all static shader targets exist | FAIL | FAIL |
| `tests/gfx_xb1_gate.test.mjs` / tests/gfx_xb1_gate.test.mjs | FAIL | FAIL |
| `tests/j11_phone_fit.test.mjs` / every J11 CSS rule excludes the desktop HUD | FAIL | FAIL |
| `tests/j12b_spots.test.mjs` / two generator runs produce byte-identical checked-in outputs | FAIL | FAIL |
| `tests/v2/g3c_layout.test.mjs` / G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | FAIL | FAIL |
| `tests/v2/migration_220.test.mjs` / migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | FAIL | FAIL |
| `tests/v2/migration_220.test.mjs` / migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | FAIL | FAIL |


Server canonical hoàn tất: 1716 tests, 1699 pass / 1 fail / 16 skip / 0 TODO, exit 1; 3513454.750 ms (`server_final.txt`). Một lỗi duy nhất đã tái hiện trên base, **0 lỗi mới** (`server_comparison.json`). Rerun nguyên tệp trên base: 6 tests / 5 pass / 1 fail, exit 1 (`server_base_ops_netprobe.txt`). Cả hai cùng assertion `1 !== 0` ở dòng 62:

| Tệp / tên test lỗi | Final | Base sạch |
|---|---|---|
| `server/test/ops_netprobe.test.js` / /probe answers PING, closes on anything else, enforces the per-socket limits | FAIL | FAIL |

Các lệnh đối chứng (NODE_OPTIONS=--max-old-space-size=512 cho hai bộ canonical và các tệp lỗi):

```sh
git worktree add /work/base e12d563fee694d07074bf34eb92680a8b7bee34c
# server/node_modules của base liên kết tới deps đã cấp, chỉ dùng để đọc
# cwd=/work/base: đúng 12 tệp trong base_client_command.json
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a9_trees.test.mjs tests/d5_brand.test.mjs tests/e10_hermetic_census.test.mjs tests/e15_vehicle_lamps.test.mjs tests/e3b_buildings.test.mjs tests/gfx_capture_gate.test.mjs tests/gfx_patch_audit.test.mjs tests/gfx_xb1_gate.test.mjs tests/j11_phone_fit.test.mjs tests/j12b_spots.test.mjs tests/v2/g3c_layout.test.mjs tests/v2/migration_220.test.mjs
# cwd=/work/base/server
node --test --test-concurrency=1 test/ops_netprobe.test.js
```

Tổng kết stdout (bỏ marker terminal; output nguyên bản ở các tệp đã nêu):

```text
client final: tests 3196; pass 3069; fail 13; cancelled 0; skipped 113; todo 1; exit 1
client base rerun: tests 84; pass 71; fail 13; cancelled 0; skipped 0; todo 0; exit 1
server final: tests 1716; pass 1699; fail 1; cancelled 0; skipped 16; todo 0; exit 1
server base rerun: tests 6; pass 5; fail 1; cancelled 0; skipped 0; todo 0; exit 1
new client tests: tests 17; pass 17; fail 0; exit 0
new server tests: tests 19; pass 19; fail 0; exit 0
```

Kết quả các kiểm được yêu cầu riêng (`named_checks.json`; số đếm dưới đây là top-level test, mọi subtest cũng đạt):

| Check | Full-server final | Ghi chú |
|---|---|---|
| alert_admin | PASS 1/1 | Có trong suite cuối |
| anticheat_log | PASS 8/8 | Có trong suite cuối |
| anticheat_review | PASS 5/5 | Có trong suite cuối |
| f2_anticheat_port | PASS 6/6 | Có trong suite cuối |
| ops1_catalog | PASS 1/1 | Có trong suite cuối |
| alert_journal | PASS 1/1 | Base không có test file riêng; case roundtrip/import trực tiếp trong g22_catalog |
| ops_journal | PASS 1/1 | Base không có test file riêng; case roundtrip/import trực tiếp trong g22_catalog |

## Observe-only, dormant, Provides và phạm vi

`observe_only.txt`: grep external imports trong js/server/src không có match (exit 1); diff các engine/G11/G17a/F2 chỉ có `jobs4/plausibility.js`. Register theo đúng precedence của registry, V2 off không gọi app; V2 on + F2 OFF không DB/timer/provide. Collector được lấy lười ở start; khi ON mới provide v2abuse, timer v2_abuse_scan và shutdown cleanup. Full boot với env V2=1 + config mặc định OFF giữ cả năm anticheat tables bằng 0.

`spec_provides.txt` giữ 15 dòng nguyên spec; script new RegExp(re,'m') kiểm file cuối: `provides.txt` **15/15**. `scope_audit.json` kiểm allowlist, không symlink, hai test upstream chỉ đổi đúng literal. `node tools/ci_brand_grep.mjs` base/final cùng exit 1, output trùng byte (các hit cũ giữ nguyên); content audit 14 tệp mới có 0 brand hit, 0 emoji/SVG. `check_provides.mjs` dùng new RegExp và ghi `15 checks, 0 failed`. Client/world/assets không đổi: tools/diag.mjs, tools/waterbfs.mjs và screenshot **N/A**, không có Chromium trong job.

Output `git diff --name-status <base>` (18 đường dẫn, đều trong allowlist):

```text
M	KNOWLEDGE.md
A	docs/G22_REPORT.md
M	server/src/alert-catalog.js
A	server/src/game/jobs4/plausibility.js
A	server/src/game/v2/abuse.js
M	server/test/f2_anticheat_port.test.js
A	server/test/fixtures/g22/catalog_base.json
A	server/test/fixtures/g22/catalog_base_keys.json
A	server/test/fixtures/g22/harness.mjs
A	server/test/g22_abuse.test.js
A	server/test/g22_catalog.test.js
A	server/test/g22_flag.test.js
M	server/test/ops1_catalog.test.js
A	tests/v2/fixtures/g22_logs.mjs
A	tests/v2/fixtures/g22_patterns.mjs
A	tests/v2/fixtures/g22_snapshot.json
A	tests/v2/g22_detectors.test.mjs
A	tests/v2/g22_plausibility.test.mjs
```

## Left for I1

- FEATURES/discovery adapter gọi `register` của `server/src/game/v2/abuse.js` sau F2 và registry, ví dụ `['game/v2/abuse', v2abuse]`; G22 không sửa main.js hay tạo adapter ngoài allowlist.
- Nối observer sau commit ca cá nhân/nhóm; capture accountId/taskId/jobId/groupId/events và elapsedS server từ task accepted_at. Chỉ khi `app.has('v2abuse')` mới lấy `monitor = app.get('v2abuse')`. Dòng wiring sau commit, observer detached để không chặn/deadlock G2:

```js
setImmediate(() => monitor.observeShift({accountId, taskId, jobId, groupId, events, elapsedS}).catch(() => {}));
```

- Admin chỉ đọc các row v2_* qua `app.get('v2abuse').listSignals(q, {sinceMs,limit})` (q là query handle; limit≤500), giữ auth/CSRF/admin permission hiện có. Không thêm route/UI trong G22.

## F2 follow-up

Unknown violation kind chỉ đóng góp 0,5 điểm/violation, tối đa 20: evidence v2 nằm trong account view, không được diễn giải là bộ xếp hạng bot/hack mới. G22 không sửa scoreSession hay tăng trọng số.

`v2-abuse` upsert anticheat_features thường category normal, zero speed/cadence/income. `account()` lấy baseline normal 30 ngày của account khác, nên các hàng pseudo-session này có thể kéo trung bình xuống/tăng session count. Ngoài ra upsert F2 không đổi started_at cũ dù mỗi RAM session mới rất ngắn. Đề nghị chủ F2 review loại pseudo-session khỏi baseline/hiển thị thời lượng trong follow-up riêng. Không sửa F2 ở đây. Account erasure/retention và các failure queues tiếp tục do F2 quản lý; DB outage/process loss vẫn theo giới hạn F2.

## Owner review

Hiệu chuẩn các G22 proposals với log thật từ H3 trước khi bật collector: reaction distribution theo mini-game và thiết bị đầu vào, interval periodicity theo cue bắt buộc, streak quality của người giỏi, zero metrics có thể hợp lệ (đặc biệt trường orientation), nhịp nhóm có thể được thiết kế đồng bộ, bạn bè dùng dịch vụ đều đặn, chiến dịch bình chọn hợp lệ và account mới. Hash là fingerprint chẩn đoán không phải chứng minh gian lận. Kết quả tổng hợp không ước lượng được false-positive rate của người thật. Quyết định xử lý vẫn ở chủ dự án.

STATUS: GO
