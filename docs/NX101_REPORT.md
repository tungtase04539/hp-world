# NX101 / NXYa — trạng thái tài khoản tại ranh giới access token

Nguồn hộp trước mọi chỉnh sửa: `b9c9d4508b0c22f7499125f3ebf4156d725cb799` (cũng là `BASE_SHA`, root commit được làm phẳng từ noibo). Facts đính kèm ghim `ad37da55eb9216e1214e1d3bed643e2f106bee81`; SHA-256 auth base khớp `d2f1e30144b6796cd36f76182d180b5d9bd7f36489a0304bedbe04918a9614ad`. Tuân theo APPROACH_NXY trong đề bài, không theo exploit economy cũ trong plan-stub. Bắt đầu 2026-11-11 10:18 UTC; dừng feature trước 13:48, hạn cứng 14:18 UTC.

Bằng chứng ngoài Git: `/work/evidence/nxya/`. Mỗi lệnh lưu riêng `.stdout.log`, `.stderr.log`, `.run.json` (lệnh nguyên văn, mã thoát, giờ, thời lượng); không lưu khoá/token. `session.json`, `red-source-hashes.json`, `red-production-diff.log` và `base-regression.js` ghi thứ tự red trước sửa production. Không cài gói, truy cập mạng, Chromium/GPU, full suite, tác tử con, deploy hoặc push.

## Hành vi và hợp đồng

`createAuth` kiểm đầy đủ chữ ký EdDSA, thuật toán, kid, issuer, audience, hạn JWT và subject như base trước khi chạm DB. JWT sai dạng/quá 2048 ký tự/sai kiểm định không truy vấn DB. Claims trả về giữ nguyên hình dạng; không cache token/claims.

| Đầu vào/trạng thái | verifyAccess | verifyActive / upload |
| --- | --- | --- |
| JWT sai, row không tồn tại, deleted | null | 401 unauthorized |
| active | claims gốc | claims gốc / 200 |
| banned | claims gốc | 403 banned |
| DB lookup lỗi | throw lỗi gốc | throw lỗi gốc |

Map active riêng cho mỗi `createAuth`, TTL cố định 1000 ms từ lúc lookup hoàn tất, đồng hồ mặc định `performance.now()`, clock tiêm trong kiểm thử. Không gia hạn theo hit; chỉ cache active; tối đa 4096 entry. Lazy expiry theo thứ tự hoàn tất và eviction entry cũ nhất; không timer. Pending cũng tối đa 4096 subject, đọc trùng đang bay được gộp. Khi đầy, subject mới fail closed 503 `service_unavailable`, không phát truy vấn phụ. Entry pending giữ generation và số reader cho tới reader cuối cùng hoàn tất; `revoke(id)` đồng bộ xoá cache và đổi generation của slot đang bay. Reader gặp generation cũ đọc lại, không công bố hoặc trả claims active cũ. Không giữ bảng tombstone vô hạn; revoke subject không có trong hai Map không cấp phát entry.

Status đọc qua `db.one` của pool, trước transaction của caller; không dùng `db.tx` để xác minh (PGlite chỉ có một connection). Lỗi DB nằm ngoài catch JWT, không dùng active đã hết hạn để chữa lỗi. Cache còn hạn vẫn theo TTL đã công bố. Cả `createAuth` và service `auth` cung cấp `revoke`/`verifyActive`; chính tả Provides là `revoke: auth.revoke` và `verifyActive: auth.verifyActive`. Register nghe `account:deleted` và tháo listener của auth khi stop. Đã kiểm cả producer erase thật và reconciliation thật.

Chỉ một thay đổi ở upload: `verifyAccess(token)` thành `verifyActive(token)`; guard limiter, busy, decoder, storage/quota giữ nguyên. Banned vẫn có quyền delete-request và recovery rotate (200). Deleted sau revoke/expiry trả 401. Tuổi, playtime, sanctions có hạn và các cổng eligibility riêng không chuyển vào verifyAccess. Demo/interiors tombstone có thể đổi 403 thành 401 nhưng vẫn từ chối. Chỉ sửa test cũ demo_feedback: revoke sau UPDATE deleted và mong 401.

## Red / green và control

Regression mới được viết và chạy trước khi sửa auth/upload. Dùng `bootTestServer`, PGlite memory, `process.env.V2_ENABLED=true`, signed JWT thật, PNG 12×12 tự tạo bằng sharp. Mỗi deleted/banned/missing/active có DATA_DIR từ mkdtemp khác nhau; finally chỉ xoá thư mục mình sở hữu sau khi stop. Các adult control có phiên WebSocket thật, economy/services đều đạt 200 trước UPDATE. Sau mỗi UPDATE gọi `auth.revoke?.(id)` nên test vẫn chạy được trên base.

| Trường hợp | Base upload / số tệp | Final upload / số tệp | Base economy/services | Final economy/services |
| --- | --- | --- | --- | --- |
| deleted | 200 / 1 PNG | 401 / 0 | 403 / 403 | 401 / 401 |
| banned | 200 / 1 PNG | 403 / 0 | 403 / 403 | 403 / 403 |
| missing row | 200 / 1 PNG | 401 / 0 | 403 / 403 | 401 / 401 |
| active riêng | 200 / 1 PNG | 200 / 1 PNG | 200 / 200 | 200 / 200 |

Base red đúng: `base-red-status` exit 1, 31.714 s; diagnostic `NX101_HTTP` ghi đủ cả bốn kết quả trước assertion. Production diff tại thời điểm red rỗng. Không nhận economy/services là exploit: chúng đã chặn trên base. Final đầu tiên `final-http-first` exit 0; toàn bộ 15 test mới ban đầu trong `new-full-first` exit 0, 80.010 s, không skip/todo. Bổ sung test race tại microtask giữa publication và return, `publication-race` exit 0; tổng cuối là 16 test chức năng. `targeted-final` exit 0, 141.890 s, 16/16, không skip/todo; lượt này trùng lúc selector dùng CPU nên không dùng thời gian test làm benchmark.

Kiểm định xác định bằng clock tiêm: cold/warm/đúng biên expiry, completion clock, claims khác trên cùng subject, revoke sau UPDATE, revoke khi DB đọc đang bay, 4097 subject, 4096 pending + overflow, unknown subject, DB error/recovery, 64 concurrent request gộp, hai app thật dùng cùng key/subject nhưng DB và cache riêng, inactive không cache/unban thấy ngay, JWT tamper/expired/sai key/kid/issuer/audience/algorithm/subject. Không ngủ chờ TTL. Kiểm HTTP sau revoke/expiry dùng ảnh hỏng để chứng minh auth chặn trước decoder, economy command và các bảng ledger/free-spin/spins/receipts không ghi; directory gốc vẫn rỗng. Banned delete-request/rotate đạt 200 trong cả hai cách invalidation; deleted 401. Xoá qua admin và reconcile đều vô hiệu hoá warm cache ngay.

Các thử nghiệm fixture chưa hoàn chỉnh được giữ, không tính là red yêu cầu: `base-red` gặp 404 services vì truyền V2 qua config override không bật env; `base-red-http` đăng ký services trùng sau khi env đã bật khiến `v2passive already provided`. Sửa fixture để dùng registry thật qua env. `integration-first` có 3/4 đạt, phần listener mong mọi module tháo hết listener nhưng ba listener base khác vẫn còn; sửa assertion kiểm listener auth trên hai app tối thiểu, giữ kiểm producer thật. Không sửa module ngoài scope để làm xanh. Rà soát caller register thấy fixture D14b tối thiểu thiếu onStop; cleanup auth dùng optional hook, còn app thật vẫn tháo listener. `stub-compat-d14b` exit 0 (11.149 s), không sửa test cũ này.

## Caller inventory và lỗi DB

Census thực tế: 44 call site trong 42 tệp production, bằng chứng `callers.json` (vị trí + ngữ cảnh; không lấy con số từ plan). 43 gọi verifyAccess, một upload gọi verifyActive. Bảng dưới nói về lỗi phát sinh tại status lookup của auth; lỗi ở các truy vấn downstream sau một cache hit có đường xử lý riêng.

| Caller (server/src/) | Số call site | Hành vi lỗi tại auth boundary |
| --- | --- | --- |
| api/auth.js: rotate, age, delete-request | 3 | propagate; HTTP router trả 500 |
| api/feedback_image.js, api/join.js, api/google.js, api/demo_feedback.js, api/supabase.js | mỗi tệp 1 | await trực tiếp; propagate 5xx (lỗi DB thường thành 500) |
| api/badges.js, clubs.js, cups.js, economy.js, fleet.js, homes.js, interiors.js, jobs3.js, jobs4.js, kite_feats.js, life.js, life2.js, moderation.js, needs.js, npc.js, platform.js, quan.js, quest3.js, rare_items.js, rep.js, resident.js, services.js, shop4.js, so.js, talents.js, tour_stamps.js, world_v2.js | mỗi tệp 1 | .catch(() => null), identity từ chối 401 |
| game/jobs4/port.js, game/jobs4/service.js, game/jobs4/service_tour.js, game/origin.js | mỗi tệp 1 | catch về null, identity từ chối 401 |
| social/friends.js, social/map_pins.js, social/meet.js | mỗi tệp 1 | catch về null, identity từ chối 401 |
| game/ratelimit.js:183 | 1 | middleware catch về null: bỏ account bucket; downstream identity quyết định HTTP |
| game/anticheat.js:416 | 1 | observer sau response catch/ignore, tăng dropped; không đổi HTTP |

Không tuyên bố mọi lỗi DB đều thành 401. Test HTTP tiêm lỗi riêng SELECT status ở auth: economy/services/resident 401; upload/join/demo/rotate/age/delete 500; khôi phục DB thì active thành công. Các lỗi này là injected, không phải lỗi base quan sát được. Quá tải pending 4096 subject là lỗi HTTP 503 của auth; caller catch-null cũng có thể đổi nó thành 401 theo cùng cơ chế. Không hứa mã 503 thống nhất qua mọi endpoint. Google/supabase được phân loại bằng caller thực tế; compatibility Google phải xanh riêng. Middleware ratelimit có thể tra auth trước identity nên lỗi bị catch ở middleware không tự quyết định response. Các feature bị tắt, limiter hoặc validation chạy trước auth có thể trả mã riêng.

## Thí nghiệm chi phí có giới hạn

Lệnh: `timeout 300s env NX101_BENCH=1 NX101_BENCH_OUT=/work/evidence/nxya/benchmark-final.json node --expose-gc --test --test-concurrency=1 server/test/nx101_revocation.test.js` (`benchmark-final`, exit 0, 52.761 s; chạy riêng sau các test khác). Lượt đầu `benchmark-first` exit 0, 38.653 s vẫn giữ trong bằng chứng nhưng dùng hash trước thay cleanup; bảng dưới dùng hash mã cuối `2d31ad7254439b2d37832dfaaf8e62f7258f6c2e0d4a629319ac508568ba5910`. Test benchmark là chế độ tường minh của tệp mình sở hữu; mặc định chạy 16 test chức năng. Load đúng auth base bằng git show rồi import trong RAM với import path tuyệt đối; production base không bị sửa để đo. Khoá/token cùng workload giữ trong RAM, không in ra bằng chứng.

Máy: Linux x64, Node v24.21.0, CPU AMD EPYC 7J13, visible 24 CPU nhưng quota `400000 100000`, availableParallelism 4; memory cgroup 6,656 MiB. PGlite 0.5.10 memory; jose 6.2.12. Cùng DB/migrations, cùng 1000 synthetic active subject và signed token, cùng endpoint HTTP tối thiểu trên router thật; endpoint chỉ gọi verifier, không gameplay/ratelimit. Concurrency 16, 64 warmup request mỗi run rồi tạo auth mới để cold rỗng. Thứ tự base/final/final/base (ABBA); mỗi run cold/warm/expiry lần lượt 1000 request tại clock 0/999/1000 ms. Clock cố định trong wave, không phải trace thời gian đời thực. Tổng 12,000 request đo + 256 warmup; GC tường minh trước wave, không tính vào latency. JWT luôn xác minh lại.

Raw `benchmark-final.json` có từng request duration, counters, CPU, heap/RSS, cấu hình và source hash; `benchmark-final-summary.json` gộp hai lần mỗi mode/wave. Hits/misses final được suy ra từ 1000 subject khác nhau và số SELECT thực; base chỉ xác minh chữ ký nên hits/misses là N/A, không gọi là cache hit.

| Mode / wave (2000 request gộp) | DB reads | Hits / misses | request p50 / p95 ms | CPU ms/request | peak heap / RSS MiB |
| --- | --- | --- | --- | --- | --- |
| base cold | 0 | N/A | 30.27 / 81.07 | 2.27 | 112.32 / 707.89 |
| base warm | 0 | N/A | 29.62 / 61.88 | 2.12 | 111.81 / 706.31 |
| base expiry | 0 | N/A | 24.92 / 62.57 | 1.84 | 111.10 / 706.40 |
| final cold | 2000 | 0 / 2000 | 57.04 / 147.49 | 4.31 | 138.72 / 720.52 |
| final warm | 0 | 2000 / 0 | 33.75 / 95.28 | 2.16 | 110.43 / 704.56 |
| final expiry | 2000 | 0 / 2000 | 63.06 / 130.37 | 4.13 | 134.92 / 719.53 |

Đây là engineering estimate: loopback client, server, JSON, scheduling và PGlite cùng process, không đo thuần mật mã hay PostgreSQL production. Peak process gồm startup/migrations là 1,244.07 MiB (maxRSS); snapshot wave không phải dung lượng cache riêng. Warm vẫn chịu chi phí JWT/HTTP; độ phân tán và thứ tự/JIT/host scheduling không cho phép kết luận SLA từ các mẫu này.

Ví dụ 1000 CCU, giả định mỗi người gọi một HTTP endpoint được xác thực mỗi 5 giây, đều nhau: 200 request/s, khoảng 200 status SELECT/s vì khoảng cách vượt TTL; JWT vẫn 200 lần/s. Chi phí CPU tăng quan sát cold/expiry khoảng 2.04–2.30 ms/request, ngoại suy cơ học ~0.41–0.46 CPU-second/second, chưa gồm gameplay và hạ tầng thực. Nếu mỗi người gửi 5 request/s đều nhau, cache cố định 1 giây cho khoảng 1000 lookup/s và 5000 verify JWT/s, trừ coalescing. Phân bố, burst, revoke, eviction, banned/missing và pool production thay đổi các con số. TTL/4096 là lựa chọn kỹ thuật, không bảo đảm sức chứa 1000 CCU; PGlite không chứng nhận tải hay concurrent row locks PostgreSQL.

## Lệnh, chọn test, scope và review

`BASE_SHA="$(git rev-list --max-parents=0 HEAD)"` được giải thành SHA ở đầu báo cáo. Đã chạy base audit 60 s exit 0 (`base-audit`): input checksums và tất cả REQUIRES đạt. Audit final `final-audit` exit 0 (2.480 s), đủ Provides/allowlist/brand source; audit chốt sau cập nhật báo cáo lưu riêng `final-audit-complete.*`; stderr `git show` báo hai tệp mới không có trong base là phép so brand được audit catch, không phải import/test failure. Target regression/test giữ timeout 300 s theo lệnh đề bài: lượt đầy đủ đo 80.010 s, lượt cuối 141.890 s khi selector cùng dùng CPU, nên cần khoảng dự phòng trên hộp 4 CPU; không bỏ deadline. Mọi lệnh dài đều có deadline. `git diff --check` đạt.

Selector JSON đầu (`selector-json`, timeout 1800 s, exit 0) chọn 159/1314 tệp. Sau khi thêm báo cáo, `selector-json-final-scope` exit 0: `full=false`, 160/1314 tệp; cả tám compatibility đều được chọn. Đã đọc JSON trước --run; không chạy full suite.

Lệnh bắt buộc `timeout 1800s node /work/attach/primer/test_select.mjs --base b9c9d4508b0c22f7499125f3ebf4156d725cb799 --run` (`selected-tests`) exit 124 sau 1800.105 s, bị ngắt ở demo_feedback. Không có dòng tổng TEST_SELECT của lượt này và không tuyên bố lượt đó xanh. Nó hoàn tất 35 tệp ngoài server và 24 tệp server: root/net 39 pass/1 skip, v2 192 pass/1 skip, pages 46 pass/4 skip, other 17 pass/6 skip; các assertions server trước ngắt đều đạt. Chẩn đoán child lỗi trong NX79/NX81 là negative-control injected của test có sẵn, không phải lỗi NX101. Các skip có sẵn do host/tool/input không khả dụng; không thêm skip/todo vào test NX101.

Tiếp tục đúng 96 tệp server còn lại trong `resume-plan.json` bằng hàm `runTests`/`loadSerial` xuất từ selector đính kèm: `timeout 1800s node /work/evidence/nxya/continue-selected.mjs <1..4>`, mỗi nhóm 24 tệp, mặc định concurrency=1. Năm compatibility chưa hoàn tất chạy riêng theo yêu cầu. Đây là continuation có log riêng, không thay thế hoặc giấu mã 124 của lệnh gốc. Dòng literal đã hoàn tất: `TEST_SELECT pass=113 fail=0 files=24 ms=687703` (nhóm 1, exit 0, 687.888 s) và `TEST_SELECT pass=128 fail=0 files=24 ms=930352 skip=1` (nhóm 2, exit 0, 930.506 s). Skip của J2F cần PostgreSQL disposable để kiểm concurrent row lock; PGlite không thay thế được. Nhóm 3: `TEST_SELECT pass=130 fail=0 files=24 ms=553879 skip=3` (exit 0, 554.002 s). Ba skip là ACL Windows, parse PowerShell và boot PostgreSQL khi TEST_DB_URL không có. Nhóm 4: `TEST_SELECT pass=171 fail=0 files=24 ms=1006344 skip=7` (exit 0, 1006.476 s). Bảy skip: một bài HTTPS thật và sáu bài worker cần native uWS không khả dụng trong hộp. `selected-coverage.json` đối chiếu union chính xác 160/160, không thiếu/thừa tệp. Continuation đạt 542 assertions, 0 fail, 11 skip có sẵn; cùng 35 tệp ngoài server, 24 server trước ngắt và năm compatibility riêng phủ hết lựa chọn. Không cộng log child injected thành lỗi thật.

| Compatibility | Kết quả | Lệnh / bằng chứng |
| --- | --- | --- |
| core_auth | 5/5 pass | lệnh selector gốc ở trên; `selected-tests.stdout.log`, đối chiếu từng tên trong `compatibility-completed-in-selector.json` |
| age_band | 7/7 pass | selector gốc, cùng bằng chứng |
| account_delete | 8/8 pass | selector gốc, cùng bằng chứng |
| demo_feedback | 7/7 pass, exit 0 | `timeout 180s node --test server/test/demo_feedback.test.js`; `compat-demo_feedback.*`, 45.779 s |
| google | 13/13 pass, exit 0 | `timeout 180s node --test server/test/google.test.js`; `compat-google.*`, 92.455 s |
| meet | 6/6 pass, exit 0 | `timeout 180s node --test server/test/meet.test.js`; `compat-meet.*`, 50.009 s |
| nx49_shop_occupancy | 20/20 pass, exit 0 | `timeout 180s node --test server/test/nx49_shop_occupancy.test.js`; `compat-nx49_shop_occupancy.*`, 54.374 s |
| resident_http | 2/2 pass, exit 0 | `timeout 180s node --test server/test/resident_http.test.js`; `compat-resident_http.*`, 21.008 s |

Tổng compatibility 68 assertions đạt, không skip/todo. Commit mã và tests đã kiểm: `086e6bb`; báo cáo tiến độ `756b044`, báo cáo chốt được commit tiếp, không amend/rewrite.

Chỉ năm tệp allowlist: auth.js, feedback_image.js, demo_feedback.test.js, nx101_revocation.test.js, báo cáo này. Bảy test compatibility còn lại giữ nguyên hash base; không sửa helper/schema/package/KNOWLEDGE/đồ hoạ/tài sản. Fixtures tự tạo trong RAM, không tệp fixture mới; test source dưới 256 KiB. Raw evidence khoảng 1.3 MiB trước tổng kiểm cuối, dưới 32 MiB; kích thước chốt nằm trong scope-contract-check.json. Brand source được kiểm bằng scanBrandText, văn bản báo cáo bằng raw brandHits; mọi BRAND_REVIEW cần giải thích kỹ thuật trong self_review.md, không chỉ dựa exit audit.

Lệnh kiểm nghiệm thu sau commit `0d0d7b0`: `timeout 6720s node /work/attach/primer/accept_check.mjs --tag NXYa --spec /in/task.md --report docs/NX101_REPORT.md --tests-timeout-sec 6600 --out /work/evidence/nxya/accept-final.json` (`accept-final`, exit 0, 5292.830 s, 12:12:11–13:40:24 UTC). Dành 6300 s cho selector và 300 s reserve theo công cụ, dựa trên các nhóm đã đo khoảng 86 phút; lượt thực tế khoảng 88 phút. Chạy đúng selected set, không dùng --full, không đổi concurrency: `full=false`, 160/1314 tệp, 1022 pass, 0 fail, 26 skip có sẵn, 0 todo mới. Dòng literal: `TEST_SELECT pass=1022 fail=0 files=160 ms=5288571 skip=26`. `ACCEPT_SUMMARY ok=1 status=GO fails=-`, không warning; hai Provides đạt, evidence không rỗng và working tree sạch. Mã nguồn không thay sau benchmark cuối.

`accept-final.json`, `accept-final.stdout.log`, `accept-final.stderr.log` và `accept-final.run.json` giữ kết quả/lệnh/exit; `accept-select-tail.log` giữ đuôi selector do công cụ trả. `accept-confirmation.json` đối chiếu đủ 125/125 tệp server, không thiếu/thừa, và cả tám compatibility được chọn/quan sát thực sự trong `accept-progress.jsonl`. Sau timeout ban đầu, cả coverage continuation và lượt nghiệm thu trọn tập chọn đều đạt. Tổng 26 skip gồm root/net 1, v2 1, Pages 4, other 6 và server 14; các bài có sẵn cần input/source Git/asset pin, shell/host tương ứng, Docker Compose, native uWS, PostgreSQL, Windows hoặc HTTPS thật. Không coi chúng là kiểm chứng môi trường production đã đạt và không thêm skip/todo vào test được sở hữu.

Sau cập nhật báo cáo này, kiểm cấu trúc sau commit dùng `timeout 120s node /work/attach/primer/accept_check.mjs --tag NXYa --spec /in/task.md --report docs/NX101_REPORT.md --no-tests --out /work/evidence/nxya/accept-report-final.json`. Lệnh này chỉ kiểm báo cáo/Provides/evidence/clean commit, có cảnh báo `tests_skipped` theo thiết kế; kết quả test là lượt `accept-final` đầy đủ ở trên. Chỉ báo cáo được sửa sau lượt đó; không lặp thêm 88 phút test không đổi. Kết quả kiểm cấu trúc được lưu riêng trong `accept-report-final.*` và self_review.md.

Bài học: V2_ENABLED của fixture phải bật env thật để registry nạp services; GET economy/services vốn đã bảo vệ inactive, cần control live adult để không báo exploit giả. Invalidation phải giữ generation cho reader còn chờ kể cả sau cache eviction; catch JWT không được nuốt lỗi DB. Chỉ kiểm listener thuộc auth khi chứng minh cleanup, vì các module base có lifetime khác. KNOWLEDGE.md giữ read-only theo allowlist.

Câu hỏi/handoff cho owner: chưa cần quyết định để hoàn thành NX101. Nếu cần con số mở demo, đo lại trên PostgreSQL/pool/network và phân bố request thực; timed sanctions và thông báo cập nhật status ngoài event/revoke vẫn thuộc module sở hữu. Không âm thầm mở scope để sửa chúng.

STATUS: GO
