# F2 — port bằng chứng chống gian lận, mặc định TẮT

Bản port đã qua kiểm thử tập trung, đối chứng hồi quy, đo Node và admin Chromium. **PARTIAL: hai whole-suite chưa hoàn tất, acceptance2 chưa đạt.** Collector vẫn `ANTICHEAT_LOG_ENABLED=false`; GO port cũng không có nghĩa được bật collector.

Ngày báo cáo theo nhiệm vụ: 2026-11-05; đồng hồ hộp UTC: 2026-11-04. Base root `5730035c68f132064dd4ba12fb15ccb84b10b7d7` là snapshot noibo `3c347219`; không có các ref/lịch sử upstream. SHA256 toàn bộ sáu đầu vào đều OK trước mọi sửa đổi (`environment.json`). Không push/deploy, không đọc khoá thật, không mạng dịch vụ ngoài, không cài dependency, không tác tử con. Mọi DB chạy PGlite memory. Bằng chứng ở `/work/evidence/f2/`, dưới 40 MB.

## Port và phạm vi

| Commit nguồn | Commit hộp | Tệp / cách port |
|---|---|---|
| df65d6fb200214bc13083afa5b972231fa02daeb | 5a4896bacda76ef2fc5daf7207018caf86883dc9 | 14 tệp: config, collector, migration210, gateway/router/main, erase, hai adapter Storage, env example, test log, consent VI/EN, hai tài liệu. Catalog giữ lại. |
| 64a284de77d24d5dd1a52cd7ca4f1588c7533dd9 | 89b01da24c44c577d9586d69d8228a2b9cf21008 | 16 tệp: admin CSS/JS/HTML/API, collector/retention, migration210 BRIN, router, bench, test log, năm QA, hai tài liệu. |
| b54e7e526e511c4a4ad22814530562920e383556 | 7509eb83a8ad604a0c80e60b2b0122116bde6f9a | 10 tệp: homes/interiors/TOUR, collector, test review, admin/compose/preload QA, hai tài liệu. |

Đây là SHA local để đối chiếu; host nhập squash nên không dùng chúng làm SHA upstream. Ba patch được đọc và áp tuần tự bằng `git apply --index --whitespace=nowarn` với bốn exclude được chỉ định, không dùng three-way vì thiếu blob gốc. Không có conflict trong 25 tệp áp tự động. Những đoạn gateway/config/main/router chỉ dịch offset; đối chiếu gateway từng hook xong và phép đảo đúng hunk reviewed cho byte-identical base (`port_audit.json`). Decode/rate-limit, resume/takeover, pose sau ACCEPTED STATE, violation trước CHEAT/correction và action result async giữ nguyên giá trị/nhánh/encoding cũ. Không đổi luật xác thực, kick, correction, rate hay wire byte.

Consent thêm đúng bốn đoạn reviewed; bỏ chúng thì toàn bộ file khớp byte base, gồm nguyên hai câu Cloudflare. KNOWLEDGE chỉ nối `## F2 (2026-11-05)` cuối file, các hunk lịch sử dời vào đó. VAN_HANH gộp hunk giữa file và các đoạn cuối thành một mục chống gian lận nối cuối; prefix base nguyên byte. Migration210 cuối cùng khớp nguyên SQL reviewed (162 dòng, gồm BRIN của patch2); 209/211 và mọi test có sẵn khác không sửa. Hai test nhánh cũng khớp byte cuối branch.

Sai khác port có chủ đích: export ba alert thay catalog OPS1; bỏ đúng một dòng trống EOF collector; fixture Compose dùng `https://anticheat-fixture.invalid`, bench guard đọc hostname cấu hình Supabase fixture; QA thêm flags Linux chỉ khi CHROME_PATH không phải Windows/ANTICHEAT_BOX, giữ launch/viewport mặc định Windows. `anticheat_compose.mjs` ngoài hostname giả và override output reviewed không đổi.

Các commit bổ sung: `d0e566c` test port/cadence; `d63fd0a` bench p95 và số liệu; `9dc2e21` tài liệu. Benchmark sửa hai lỗi đo: chốt CCU trước `app.stop()` (nếu không in 0), drain số batch theo N thay 30 batch cố định để không thiếu byte ở 300 tài khoản. Không sửa runtime tick. Lượt thử dở trước sửa nằm `bench_pre_ccu_fix/`, không đưa vào median.

## Tái hiện base và regression

`f2_anticheat_port.test.js` được tạo và chạy **trước patch1**, base 1 PASS / 5 FAIL (`f2_base.tap`):

```text
not ok 1 - F2: collector factory and reserved alert exports exist
error: Cannot find module '/work/repo/server/src/game/anticheat.js'
not ok 3 - F2: migration 209/210/211 is contiguous and fresh PGlite cascades evidence
error: assert.ok(fs.existsSync(...210_anticheat_log.sql...))
not ok 4 - F2: empty env defaults OFF; HELLO READY STATE HTTP keep zero evidence and zero account RAM
error: Cannot read properties of undefined (reading 'enabled')
not ok 5 - F2: poll-period defence and active bot cadence calibration
error: Cannot find module '/work/repo/server/src/game/anticheat.js'
not ok 6 - F2: real HOME 1000ms and Interior 1500ms passive polls never enter actions
error: Cannot find module '/work/repo/server/src/game/anticheat.js'
# pass 1
# fail 5
```

Patch1 có 7 test log và chưa có review: 7/7; patch2 thêm test thứ8: 8/8; patch3 có đủ log8 + review5: 13/13. Chưa tồn tại review ở patch1/2 nên không thể chạy tệp đó trước patch3. Nghiệm thu bốn tệp F2/log/review/alert_admin: **29 PASS, 0 FAIL**, `acceptance1.tap`; test F2 cuối sau cập nhật output calibration: **6/6**, `f2_final.tap`. Không sửa/giảm assertion của hai test nhánh hoặc alert_admin.

| Finding | Tên test trong anticheat_review.test.js | Khi bỏ fix | Cây cuối |
|---|---|---|---|
| HIGH-1 | real Interior/HOME polls do not score idle players; verified active cadence still scores bots | FAIL, actionCount tăng vì bỏ `!passive` | PASS |
| HIGH-2 | forged privacy labels cannot hide invalid payloads, rate limits or real party commands | FAIL khi khôi phục loại trừ theo nhãn kind/action client | PASS |
| NOTE TOUR | real TOUR stamp router records verified stamp IDs and rejected payloads | FAIL khi đổi regex về `tour-stamps` | PASS |
| HIGH-3 | direct account deletion, Auth cascade and inactive status clear all RAM with old sessions alive | FAIL khi bỏ reconcile/active-read/forget của patch3 | PASS |
| HIGH-3 signed fetch | deletion during a signed history fetch never returns already fetched evidence | FAIL cùng đối chứng HIGH-3 | PASS |

Một scratch worktree detach từ `7509eb8`, dependency symlink dùng chung read-only. Bỏ một nhóm fix tương ứng, chạy test tên tương ứng, `git checkout -- .` trước lần tiếp theo; không commit trong scratch. Cả bốn lượt exit1, đủ5 assertion lỗi; không phải lỗi import/fixture. Script `revert_regressions.py`, `revert_{HIGH1,HIGH2,HIGH3,NOTE}.tap`, `revert_results.json`. Đã `git worktree remove --force /work/scratch`.

OFF proof: `loadConfig({env:{},envFile:null}).anticheat.enabled` in **false** (`default_off.txt`). Phiên in-process có ticket thật, HELLO/WELCOME/READY, bốn STATE và HOME HTTP leave thành công; cả5bảng có0hàng. Test-only closure inspection thấy states/samples/events/jobs/httpSessions/erased đều0; không thêm API production để soi RAM. Fresh migrate xác nhận209/210/211 duy nhất, FK cascade xoá events/features/traces/upload queue; anonymous Storage deletion outbox sống tới ACK theo thiết kế.

## Alert bàn giao OPS1

`server/src/alert-catalog.js` giữ SHA256 `a5ec1a75be901c96bf88cba8a4008d1a303b0dde0f63bc1812af75258bb23aeb`; diff rỗng. Cả ba kind đang fold về `ops`, không mất đường cảnh báo. Claude thêm nguyên ba triple dưới đây sau OPS1; đã export qua `ANTICHEAT_ALERT_KINDS`:

```js
export const ANTICHEAT_ALERT_KINDS = Object.freeze({
  anticheat_db_quota: ['warning', 'DB chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Xem dung lượng toàn DB, hạn giữ 30/180 ngày và hàng đợi Storage; kiểm tra trước khi tăng hạn mức.'],
  anticheat_storage_quota: ['warning', 'Storage chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Kiểm tra tệp hết hạn và hàng đợi xoá; đối chiếu tổng dung lượng dự án trong Supabase.'],
  anticheat_backlog: ['warning', 'Hàng đợi chống gian lận bị đầy hoặc chưa ghi đủ dữ liệu.', 'Kiểm tra DB/Storage và metric anticheat_queue_dropped_total; không dùng dữ liệu thiếu để kết luận gian lận.'],
});
```

## Đo Node overhead

Lệnh mỗi lượt: `node src/game/bench.mjs --n 300 --dur 30 --action-ms 4000 --out …json`, thêm `--anticheat 1` cho ON. Seed12345, PGlite memory, fake connections nhưng gateway/validation/AOI/snapshot thật. OFF/ON xen kẽ ba lần; không Compose/GPU. Suite base được SIGSTOP trong đúng khoảng đo rồi SIGCONT; không workload nặng khác của tác vụ khi đo. Cả sáu JSON ghi300CCU, >500tick; ON mỗi lượt >4.000mẫu và >2.400sự kiện. CPU gồm cả driver, ghi trong một lõi; RSS MiB. Snapshot B là p50/p95/max. DB logical là events+features, physical là tổng relation gồm queue/index; OFF physical0 là sentinel của bench khi không đo evidence, không khẳng định schema trống chiếm0byte.

| Lượt | Tick p50/p95/p99 ms | CPU % lõi | RSS MiB | Snapshot B | DB logical/physical B | Trace gzip B |
|---|---|---:|---:|---|---|---:|
| OFF 1 | 1.286/3.314/5.143 | 27.2 | 942 | 62/134/473 | 0/0 | 0 |
| ON 1 | 1.405/3.443/5.098 | 72.6 | 732 | 35/53/473 | 551044/1646592 | 70864 |
| OFF 2 | 1.230/2.676/4.434 | 24.1 | 943 | 62/134/473 | 0/0 | 0 |
| ON 2 | 1.189/2.333/3.362 | 68.1 | 736 | 62/143/473 | 550576/1654784 | 70485 |
| OFF 3 | 1.249/3.609/4.770 | 26.5 | 919 | 62/134/473 | 0/0 | 0 |
| ON 3 | 1.297/2.625/6.820 | 66.5 | 731 | 62/152/454 | 547267/1638400 | 70266 |
| Median OFF | 1.249/3.314/4.770 | 26.5 | 942 | 62/134/473 | 0/0 | 0 |
| Median ON | 1.297/2.625/5.098 | 68.1 | 732 | 62/143/473 | 550576/1646592 | 70485 |

p95 ON−OFF = **−0,689 ms**, ratio **0,792**: đạt ≤OFF+1,0ms và ≤1,25×OFF. CPU26,5→68,1% tăng rõ. Xeon E5-2695v2 cũ, quota4CPU/6GiB, tải host chia sẻ; số tương đối, không certification, không suy ON nhanh hơn hoặc tiết kiệm RAM từ median ngắn nhiễu. Tick max và từng run có trong JSON. Không dùng SwiftShader để đo perf. Gate hiệu năng cho bật collector vẫn cần xác minh thật.

Ngoại suy tuyến tính median logical550.576B/30s ≈1.512MiB/ngày, ≈44,3GiB/30ngày, **vượt6GiB** (chưa tính180ngày features/index/TOAST, cũng gồm chi phí khởi tạo300phiên). Gzip70.485B/30s ≈193,6MiB/ngày. Đây không phải quan sát30ngày; không coi lượt này giải quyết ngân sách dài hạn.

## Calibration cadence

HOME thật `js/home.js`1000ms, Interior `js/interior/index.js`1500ms. Kite `js/hobby/kite_session.js`3500ms gọi `game.net.life2({action:'kite',…})` → POST `/v1/life2` → `createLife2.command`, vốn tới recordAction. F2 bỏ lease **chỉ sau response thành công của đúng route/action**; rejection vẫn recordViolation, nhãn giả ở route khác không được tắt collector. Không chỉnh handler LIFE2 ngoài phạm vi.

Trace mỗi timer40poll: jitter0,uniform±5/±30ms; netem dùng trực tiếp `NetemQueue._delay()` của harness80±30ms với2% retransmission stall. Handler/authority HOME/Interior/LIFE2 chạy thật trên PGlite, đồng hồ giả; không giả success response. Passive polls tạo0actions; HOME/Interior có1action join riêng. Defence trong `anticheat.js`: nếu mean gap gần1000/1500ms±2% thì không cộng40 cadence; CV threshold0,02 và mọi điểm khác giữ nguyên. Bot active1370/2000ms jitter0/5/10 đều40bot. Tín hiệu chỉ cadence có blind spot ở đúng timer client, được ghi rõ; không tự cấm.

`actions` trong bảng là action từ trace (poll=0, không tính join); CV là feature scoring. Với <4actions, scorer dùng gap vị trí; idle không vị trí cho CV1. `gapMean` poll là mean input timer, để đối chiếu cadence dù poll bị loại; `inputCv` thô có trong JSON. Defence traces cố tình đưa40timestamp vào scoreSession để kiểm lớp dự phòng. Harness có1action/phiên nên gapMean/CV dùng mẫu vị trí như scorer.

| Trace | Actions | Gap mean ms | CV scoring | Score | Category |
|---|---:|---:|---:|---:|---|
| defence-1000-jitter0 | 40 | 1000.000 | 0.000 | 0 | normal |
| defence-1000-jitter5 | 40 | 1000.010 | 0.004 | 0 | normal |
| defence-1000-jitter30 | 40 | 1000.060 | 0.025 | 0 | normal |
| defence-1500-jitter0 | 40 | 1500.000 | 0.000 | 0 | normal |
| defence-1500-jitter5 | 40 | 1500.010 | 0.003 | 0 | normal |
| defence-1500-jitter30 | 40 | 1500.060 | 0.017 | 0 | normal |
| active-1370-jitter0 | 40 | 1370.000 | 0.000 | 40 | bot |
| active-1370-jitter5 | 40 | 1370.010 | 0.003 | 40 | bot |
| active-1370-jitter10 | 40 | 1370.020 | 0.006 | 40 | bot |
| active-2000-jitter0 | 40 | 2000.000 | 0.000 | 40 | bot |
| active-2000-jitter5 | 40 | 2000.010 | 0.002 | 40 | bot |
| active-2000-jitter10 | 40 | 2000.020 | 0.004 | 40 | bot |
| HOME-perfect | 0 | 1000.000 | 1.000 | 0 | normal |
| HOME-jitter5 | 0 | 1000.010 | 1.000 | 0 | normal |
| HOME-jitter30 | 0 | 1000.060 | 1.000 | 0 | normal |
| HOME-netem80_30 | 0 | 999.886 | 1.000 | 0 | normal |
| Interior-perfect | 0 | 1500.000 | 1.000 | 0 | normal |
| Interior-jitter5 | 0 | 1500.010 | 1.000 | 0 | normal |
| Interior-jitter30 | 0 | 1500.060 | 1.000 | 0 | normal |
| Interior-netem80_30 | 0 | 1499.886 | 1.000 | 0 | normal |
| Kite-perfect | 0 | 3500.000 | 1.000 | 0 | normal |
| Kite-jitter5 | 0 | 3500.010 | 1.000 | 0 | normal |
| Kite-jitter30 | 0 | 3500.060 | 1.000 | 0 | normal |
| Kite-netem80_30 | 0 | 3499.886 | 1.000 | 0 | normal |
| smoke-0 | 1 | 2028.973 | 0.009 | 0 | normal |
| smoke-1 | 1 | 2029.953 | 0.014 | 0 | normal |
| smoke-2 | 1 | 2026.004 | 0.011 | 0 | normal |
| smoke-3 | 1 | 2028.884 | 0.015 | 0 | normal |
| netem-lite-4 | 1 | 2070.759 | 0.022 | 0 | normal |
| netem-lite-5 | 1 | 2020.483 | 0.005 | 0 | normal |
| netem-lite-6 | 1 | 2019.368 | 0.005 | 0 | normal |
| netem-lite-7 | 1 | 2110.819 | 0.075 | 0 | normal |

Harness thật: `server/bots/run.mjs --scenario smoke` và `netem-lite`, mỗi4bot/30s/seed217, một worker, server in-process PGlite với port loopback ephemeral. Không cần fallback mô hình trực tiếp. Có lặp lần2 để lưu per-session gaps/scenario (`bots_calibrate.mjs`); cả8phiên đều normal0,4/4vào server mỗi scenario,0decode,0correction. Smoke báo event-loop p99 FAIL182,13ms khi suite cùng chạy; giữ nguyên `report.json`, không coi run này là perf gate. Netem-lite đạt các functional gates. Đây là trace ngắn, ít active actions, không thay labelled-player calibration. JSON cuối `cadence_calibration.json` có32trace, đầy đủ bảng trên.

## Admin và kiểm tra phạm vi

`CHROME_PATH=/usr/bin/chromium ANTICHEAT_ADMIN_OUT=/work/evidence/f2/admin node tools/qa/anticheat_admin.mjs` (PW_PATH tuyệt đối). **11/11 PASS, errors=[]**, một phiên Chromium CPU, serviceWorkers block, chặn URL ngoài127.0.0.1. Linux-only flags `--no-sandbox`, `--disable-dev-shm-usage`, chromiumSandbox:false; viewport960×540, Windows mặc định giữ1440×1100 và args cũ. Không gpulock.

Đã tự xem `admin/admin-trail.png`: trang Nghi gian lận có score hack90 với speed40; nền đường tối, vệt xanh dương uốn hai nhịp, chấm đầu xanh lá và cuối cam. Chú thích40mẫu/0tệp không đọc được; đặc trưng và timeline ngay bên dưới có quest3:claim→story.1.1 và40speed; nút khoá/cấm ở cuối. Kiểm E2E còn xác nhận401 không auth,400 range quá24h, ban7ngày và admin_audit, lịch sử khi OFF. Đây là ảnh chức năng synthetic, không ảnh game/perf.

Node --check tất cả22JS/MJS thay đổi/mới, bash -n wrapper và git diff --check đều đạt (`syntax.json`); sau sửa bench kiểm lại. Secret scan diff regex yêu cầu:0matches (`secret_scan.json`). `.env.example` chỉ placeholder/default reviewed. Không chạm catalog/ops/scripts/package/client khác/asset/209/211; danh sách diff nằm `scope.json`. Hai đường hostname thật trong patch đã thay trước commit. Không commit symlink/dependency/evidence.

## Whole server suite

Base worktree detach root, source không đổi, symlink dependency dùng chung; chạy `cd /work/base-copy/server && npm test` nền trước patch. Final `cd /work/repo/server && npm test`, cùng Node24/container và PGlite memory; cả hai không preload cổng vì chưa thấy collision. uWS thiếu GLIBC_2.38 dùng fallback ws theo base. Giữ output đầy đủ `server_base.tap`, `server_final.tap` (Node default reporter thực tế spec), so **tên test**, không ghim số tổng.

Đã dừng theo checkpoint165phút (21:27UTC, tiến trình hộp khởi động18:43UTC), **cả hai suite chưa hoàn tất**. Reporter Node sau SIGTERM: base **1167 PASS / 2 FAIL / 8 SKIP / 40 cancelled**; final **356 PASS / 0 FAIL / 3 SKIP / 126 cancelled**. Hai lỗi base: `/probe answers PING, closes on anything else, enforces the per-socket limits` và `speed: < 1 ms per message (p99), deterministic`. Final chưa tới hai test này nên chưa thể phân loại inherited. Các test đã hoàn thành ở cả hai không có lỗi mới, nhưng **không chứng minh toàn suite không có lỗi mới**. `suite_compare.json` giữ tên→base/final, `cancelled` tách riêng khỏi fail, `absent` là chưa có kết quả; `suite_summary.json` ghi `complete:false`, newFailures=[], inheritedFailures=[] (chưa kết luận các tên thiếu). Cả hai `.exit` ghi INTERRUPTED_AT_165_MINUTE_CHECKPOINT. Sau SIGTERM Node in file đang chạy `sec_audit`/`fix_server_quota` và các file chưa chạy với “Promise resolution is still pending…”: đây là cancellation do checkpoint, không phải assertion failure. Bản so sánh đầu đã phân loại nhầm file đang chạy; bản hiện tại đã sửa theo chẩn đoán cùng log, không thay test. Không ghép test riêng thành whole-suite PASS. Cần chạy lại đủ hai lượt cùng container để đạt acceptance2. Không cần preload cổng trong phần đã chạy; không thấy EADDRINUSE/OOM.

## Tiến độ thực tế so với lịch

SHA kiểm lúc18:58UTC; khâu đọc/chuẩn bị kéo dài, suite base thực tế bắt đầu20:30UTC, trước mọi patch nhưng **muộn hơn yêu cầu phút~5**. Ba port commit20:49–20:50UTC; test/calibration commit20:54UTC, vì vậy **không đạt checkpoint90phút**. Bench đầy đủ20:56–21:01UTC; suite cuối bắt đầu21:01UTC. Không che độ trễ này bằng cách thay lệnh/test hoặc ghép các lượt riêng thành whole-suite. Lần đầu tính mốc từ tool18:58 là sai: kiểm `ps` lúc21:27 cho thấy PID1/agent khởi động18:43, mốc165phút là21:28UTC. Đã dừng suite và chốt PARTIAL ngay21:27; không chờ tới185phút.

## Chưa chạy và còn mở

- `anticheat_compose.mjs`: host-only, not run; cần Docker/PostgreSQL thật. Wrapper gpulock host-only, not run. Không Supabase thật, Storage/private policy/RLS provider thật hay credentials.
- Collector phải giữ OFF: công bố VI/EN và đồng ý phù hợp cho dữ liệu chi tiết; Supabase staging/private bucket PUT/retry/signed GET/DELETE; scoring với labelled players/reaction cues; network load/soak24h; ngân sách DB30ngày so6GiB. CPU ngắn không thay các gate này.
- OPS1 chưa gộp: Claude chép ba triple vào catalog sau OPS1; hiện fold ops có test.
- Ngưỡng cadence loại cả lệnh chủ động có mean trùng1000/1500ms chỉ từ cadence; cần các tín hiệu khác và người trực xem. Mẫu bot thường ngắn không đủ calibration người thật. DB outage có thể mất phần RAM chưa checkpoint theo thiết kế reviewed.
- Whole-suite comparison chưa hoàn tất: cần chạy đủ base/final và phân loại theo tên; hai lỗi `/probe` và p99 filter base chưa có đối chứng final. Acceptance2 là phần còn thiếu, port chưa merged-ready theo bộ tiêu chí đầy đủ.

STATUS: PARTIAL: port, review, test tập trung, bench, calibration và admin đạt / chưa hoàn tất whole-suite base-vs-final (acceptance2)
