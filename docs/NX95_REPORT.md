# NX95 / NXWe — dịch vụ tour miễn phí cho khách

Chức năng NX95 và 57 kiểm thử riêng đã đạt; bàn giao PARTIAL vì lượt test-select hết deadline, ba Requires-log không có trong snapshot, và hai tệp kiểm thử NXWg chỉ đọc xung đột với provider tour mới. Không đổi gate, fixture của chủ khác hoặc lịch sử để nhận GO.

Nguồn yêu cầu: `be619be7265ce107524cb4ee895279c330269e7e`. BASE/snapshot đã lưu trước sửa: `6b7acff339efb4aa9d64892f350fdbe054e4d76a` (`/work/evidence/nxwe/base.txt`). Commit mã và kiểm thử: `53cdcd70886026fa65a6157e1d039b6922f6b5df`. Bắt đầu 2026-11-11 12:14:25 UTC; hoàn tất feature trước T+210, không chạm hard timeout T+240. Bằng chứng ở `/work/evidence/nxwe/`; `commands.jsonl` giữ argv, cwd, thời điểm và exit của các lệnh kiểm chứng.

Đầu vào SHA256SUMS được xác minh trước sửa bằng `verify-contracts.mjs inputs`: 9/9. Lượt `sha256sum -c SHA256SUMS` cũng đạt. Mười hash production trong `source-hashes.json` khớp nguồn. Riêng `server/test/i1b_boot.test.js` trong snapshot đã khác hash nguồn: expected `ffd7d9a5274cdc9720023119f5260938cbcc939b2fe629db3ad107b8699a8773`, admitted `68f5dea3d56ac7cd06ff357c61db314430bf9f515624b88255f9fd11e8a4d5b9`; bản nhận có kỳ vọng provider động, không sửa tệp này. Chi tiết: `inputs.txt`, `sha256sum.txt`, `source-hashes.txt`.

## Hành vi đã triển khai

`features/svc_tour.js` xuất `SERVICE_KIND='tour'`, dùng `registerServiceProvider`, `createServiceWork` và `registerServiceWorkRoutes` của NXWg. Reservation là `svc_tour`, nghề trả lương là `huong_dan`. Đăng ký chỉ await I1 jobs; early-return khi `ctx.enabled===false` xảy ra trước mọi host access. Session và các service khác được resolve trong từng lời gọi. Prose Sổ gốc đọc lazy khi prepare; unlocks/context/seed do kernel và `jobs4Service.serviceCtx(q, seller)` cấp, không lấy từ client. Không gọi bộ điều khiển tour_photo có trả tiền.

Luồng thật: prepare → quote/start với `target.task_id` → work submit bind đúng một order G11 mở → complete. Provider dùng đủ bốn port nhận q: `readForQuote`, `bindOpenOrder`, `readVerified`, `consume`; không mở transaction lồng. Kernel giữ inner task G6 và immutable proof. Chỉ deliver mới consume dưới q của G11; G11 là nơi duy nhất ghi tiền. G2 finish không thể trả thêm tiền cho reservation; sau consume, wage/xp/job_xp/active_seconds của task đều bằng 0.

available lấy buyer từ reservation mang tên trong `target.task_id` rồi dùng đúng SQL same-device của G11: identities, refresh token kể cả revoked, và thiếu/không rõ identity. quote đối chiếu reserved buyer với buyer thật của G11. Cùng hoặc không rõ thiết bị trả `blocked:'seller_busy'`; verify kiểm lại trước effects/payment. Các ca thành công seed device identities riêng biệt. Device subject không được đưa vào details, response hoặc observation; không sửa chính sách G11 toàn cục.

Observer 1 Hz chỉ lấy vị trí server đã accept khi order tour đang mở. Nó bind session object, session ID và channel của cả hai người từ quote trong start. Presence radius 40 m theo G6g; freshness/gap 2.500 ms theo accepted-state gate; tốc độ/stop/ring/dwell/duration theo task G6 và log guide thật. Fixture nguồn dùng ring 6 m, dwell 18 giây. G11 vẫn yêu cầu 6 m khi đặt và submit. Khách có thể đi sau trong 40 m nhưng phải tập hợp trong ring trước khi xong từng stop.

RAM có giới hạn 1.000 binding/order, tối đa 1.802 mẫu/order theo TTL G11 30 phút. Thiếu mẫu/stop, stale hoặc session thay/reconnect, pending teleport, thời gian lùi, chuyển động phi lý, đổi channel, rời đoàn/điểm cuối hay disconnect đều từ chối. Log mô phỏng người dẫn không thay bằng chứng khách đi theo. Restart mất RAM thì refuse, không dựng lại success từ log. app.timers và app.onStop sở hữu observer; dispose chờ lượt đang chạy, timers.count về 0 sau stop. Giữ RAM proof tới khi observer thấy order đóng đã commit, để lỗi ledger sau consume có thể rollback rồi retry.

## Trace tài chính và parity

`finance-traces.json` trích trực tiếp từ diagnostic trong `regression.txt`; các số sau là kết quả fixture đã assert, không phải giá/quy tắc mới:

| Ca | Quality | Seconds G11 | Buyer debit / svc_buy rows | svc_wage |
|---|---:|---:|---|---:|
| HTTP normal discovery, khách đi hết tuyến | 1,25 | 240 | 0 / 0 | 16.250 |
| Start chậm 250 ms so với prepare | 1,25 | 239 | 0 / 0 | 16.182 |
| Quality thấp vẫn hợp lệ, cùng delay | 0,8 | 239 | 0 / 0 | 10.356 |
| Hai tour cùng cặp trong ngày VN | 1,25 | 480 tổng | 0 / 0 | 32.500 tổng |

Tour thứ ba bị `pair_cap`. Mỗi hoàn tất thành công có một svc_wage nghề huong_dan, không có svc_buy kể cả dòng amount=0. Seconds lấy `min(verifiedMinutes*60,(submitted_at-order.created_at)/1000)` từ kernel rồi G11 floor; idle sau submit không tăng lương. Một proof, một log dịch vụ và một wage; replay không ghi thêm. Ba lời gọi complete đồng thời trong PGlite trả một kết quả mới và hai replay. Fault sau consume/ledger rollback có 0 thay đổi đã commit, task vẫn accepted và retry được. Không thêm ledger kind, Sổ, quest hoặc thưởng khách du lịch.

Solo twin giữ nguyên `guidePlugin`, `tourSim` và `js/v2/solo/service_tour.js`. Fixture inline so sánh task/seed, valid/quality/verifiedMinutes cho full, low, short, future, thiếu stop và vượt duration nguồn. Hai mức hợp lệ khớp quality 1,25/0,8 và 4 phút. Không biến adapter solo tour_photo thành nguồn trả thêm lương online.

## Kiểm thử yêu cầu

- A1: `nx95_tour.test.js` viết và chạy trước production. `regression-base.txt`, exit 1: normal V2 discovery thật, prepare 404, HTTP quote tour 503 `service_unavailable`, assertion 503 ≠ 200. Final HTTP flow đạt, debit 0, svc_buy rows 0, một genuine G11 svc_wage.
- A2: `nx95_boot.test.js` dùng các module thật từ directory discovery, chạy sorted/reversed/shuffled; shuffled đặt svc_tour trước cả services và service_tour. Tour được đăng ký đúng một lần trước listen. Disabled proxy có 0 host/DB/route/timer access; normal disabled boot không thêm provider/route/observer; mọi app.stop đều đưa timers.count về 0.
- A3: `nx95_work.test.js` kiểm cùng/thiếu device, revoked tokens, link device hoặc mất identity sau start, reservation buyer substitution; verify từ chối trước consume/payment và không lộ device IDs.
- A4: tuyến khách thật đi theo, low quality, hai tour rồi cap, missing/foreign/reused/paid/ordinary/mixed task, G2/G3/G6g/talent/legacy conflict, seller-only/static/ring-miss, session/freshness/channel/teleport/departure/disconnect, observer gap/restart, forged/short/future/AFK log, ngoài order, replay/concurrent/rollback đều được kiểm. Final `regression.txt`: **57 pass, 0 fail, 0 cancelled, 0 skip, 0 todo**, exit 0.

Các lượt thử hỏng ban đầu vẫn giữ ở `regression-first.txt`, `regression-work-first.txt`, `regression-second.txt`. Chúng phát hiện cả giả định fixture sai về schema ledger/shape shiftPay/quote trả blocked và gate presence, cùng kiểm tra arrival quá chặt với khách đi sau; đã sửa trong phạm vi sở hữu. Không xoá log cũ hoặc nới gate source. `regression-work-third.txt` đạt 51/51 trước lượt final.

## Lệnh acceptance và kết quả

Các lệnh chạy từ `/work/repo`, trừ `sha256sum` chạy trong INPUT. Biến dùng trong bảng: `BASE=6b7acff339efb4aa9d64892f350fdbe054e4d76a`, `INPUT=/work/attach/NXWe-in`, `EVIDENCE=/work/evidence/nxwe`. Mỗi lệnh có wrapper `node "$INPUT/run-deadline.mjs" <giây>` đúng giới hạn; argv đầy đủ và exit lưu trong `commands.jsonl`.

| Lệnh sau wrapper | Deadline | Evidence | Exit / kết quả |
|---|---:|---|---|
| `node "$INPUT/verify-contracts.mjs" inputs` | 60 | inputs.txt | 0; 9/9 trước sửa |
| `node "$INPUT/verify-contracts.mjs" requires` | 60 | requires.txt | 0; 17/17 trước sửa |
| `node --test --test-concurrency=1 server/test/nx95_tour.test.js` trên production base | 600 | regression-base.txt | 1; fail-first đúng 503 |
| `node /work/attach/primer/test_select.mjs --base "$BASE" --json` | 120 | selection.json | 0; full=false, 247/1.336 |
| `node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 1800 | test_select.txt | 124; SIGKILL khi hết deadline |
| `node --test --test-concurrency=1 server/test/nx95_*.test.js` | 600 | regression.txt | 0; 57/57 |
| `node --test --test-concurrency=1 server/test/i1b_boot.test.js server/test/i1a_coordinator.test.js` | 600 | boot-orders.txt | 0; 6/6, không skip |
| `node "$INPUT/verify-contracts.mjs" provides` | 60 | provides.txt | 0; 4/4 |
| `node "$INPUT/brand-changed.mjs" "$BASE"` | 60 | brand.txt | 0; CHANGED_BRAND files=6 hits=0 |
| `git diff --name-status "$BASE"` | 60 | diff-name-status.txt | 0; sáu tệp allowlist |
| `git diff --stat "$BASE"` | 60 | diff-stat.txt | 0 |
| `node /work/evidence/nxwe/check-scope.mjs` | 60 | allowlist.txt | 0; sáu tệp, diff --check sạch |
| `node /work/evidence/nxwe/check-history.mjs` | 60 | history-contracts.txt | 1; ba Requires-log vắng |

Literal selector đã in:

```text
TEST_SELECT_INFO base=6b7acff339efb4aa9d64892f350fdbe054e4d76a changed=6 selected=247/1336 full=no graph_ms=2225 parsed=4189 reparsed=0
```

Không có dòng tổng kết literal `TEST_SELECT pass=… fail=… files=…`: helper dừng 13:12:55 UTC sau 1.800 giây, chưa tới nhóm server. Root/net hoàn tất 45 pass / 0 fail / 1 skip (`R0_OV` không có); V2 hoàn tất 299 pass / 0 fail / 1 skip (`G5G_BASE` không có). Nhóm pages đang chạy, có skip thiếu ASSETS_SHA/storage history và chưa có tổng kết. Không coi những phần chưa chạy là đạt; không chạy full suite, không sửa bộ chọn hay bỏ tệp để lấy dòng xanh.

## Gate còn thiếu và chuyển chủ sở hữu

Ba regex Requires-log `^NOIBO_MERGED G6g(?:c|F|B)*\s`, `^NOIBO_MERGED G11FUFU(?:c|F|B)*\s`, `^NOIBO_MERGED NXWg(?:c|F|B)*\s` đều không khớp: snapshot ban đầu chỉ có commit `base` (`admitted-history.txt`, `history-contracts.txt`). Các symbol production tương ứng có đủ và đúng hash; việc xác minh lịch sử phải thực hiện tại lane nhập có lịch sử noibo, không tạo commit marker giả trong hộp.

Vì selector chưa tới server, chạy bổ sung đúng hai tệp NXWg liên quan, deadline 600: `node --test --test-concurrency=1 server/test/nxwg_boot.test.js server/test/nxwg_work.test.js`. `nxwg-impact.txt`: exit 1, **27 pass / 4 fail / 0 skip**. Ba ca sorted/reversed/shuffled của `nxwg_boot.test.js:58` đòi `['eat','fleet_rental','repair','ride']`, thực tế đúng có thêm `tour`. Ca HTTP `nxwg_work.test.js:390` đăng ký fixture tour sau discovery thật, nhận `v2_feature_failed:svc_fixture`, cause `service_provider_registered`. Đây là lỗi tích hợp kiểm thử phải báo, không bỏ qua như gate đã đạt; tệp do NXWg sở hữu, ngoài allowlist, nên dừng đường sửa này. `nxwg-base.json` xác nhận cả hai tệp PASS trên BASE, không unknown/error: bốn ca hỏng là mới khi thêm provider thật, không gán thành lỗi có sẵn. Đối chiếu dùng `baseRerun` của primer, cùng runner/serial flags trên worktree BASE riêng; wrapper deadline 600, exit 0. Worktree tạm đã được gỡ.

Không có câu hỏi giá hoặc nội dung cần quyết định mới: tour 0 đ và cap 2 lấy từ nguồn đã duyệt. Handoff cần chủ NXWg cập nhật các giả định discovery/fixture bị trùng, lane nhập kiểm ba marker lịch sử, và hoàn tất bộ test được chọn trên môi trường có đủ thời gian/đầu vào. Không sửa i1b_boot hoặc service kernel trong NX95.

## Phạm vi, giới hạn và bàn giao

Chỉ sáu tệp mới: `server/src/game/v2/features/svc_tour.js`, `server/src/game/v2/service_tour_g11.js`, `server/test/nx95_boot.test.js`, `server/test/nx95_tour.test.js`, `server/test/nx95_work.test.js`, báo cáo này. Không thay bất kỳ production/test hiện hữu, integration, registry, API, migration, shared/content, package/lock, asset, flags hoặc pin nào. Không tạo ledger kind, cài dependency, sub-agent, push hay deploy.

Các tiến trình PGlite chạy tuần tự; Promise.all hoàn tất trong cùng fixture không chứng minh PostgreSQL row-lock nhiều connection. HTTP boot và accepted-position fixtures kiểm authority/finance; không chứng nhận thao tác người chơi trên trình duyệt. Không thay world/render: diag, waterbfs, screenshots và GPU N/A. Không dùng số CPU trong hộp làm kết luận hiệu năng.

Rà soát từng A1–A4 và mọi lệnh acceptance: `/work/evidence/nxwe/self_review.md`. Lệnh handoff sau commit: `node /work/attach/primer/accept_check.mjs --tag NX95 --spec /in/task.md --report docs/NX95_REPORT.md --out /work/evidence/nxwe/accept-check.json`; self-review ghi kết quả. Với STATUS PARTIAL, helper này không chạy lại test-select và không thay thế các gate chưa đạt.

## Bài học sẵn để append vào KNOWLEDGE.md

- G11 giá 0 không ghi svc_buy: kiểm số dòng ledger thay vì đòi amount=0. Nghề nằm ở order/economy_daily; wallet_ledger không có cột job_id.
- Tour thật không thể suy khách đi theo từ tourSim/log hướng dẫn. Quan sát RAM phải thuộc order mở, bind session/channel, giữ lỗi giữa tuyến và từ chối khi restart mất chứng cứ.
- Kernel service_work giữ reservation/proof/consume; G11 giữ payment/caps. Không dùng tour_photo đã trả tiền làm nguồn công G11; không xoá RAM proof trong deliver trước khi transaction G11 commit.
- Gate đặt/submit G11 là 6 m, quan sát đoàn G6g là 40 m; tại stop dùng ring/dwell của task. Khách đi sau được tới trễ trong radius rồi tập hợp đủ ring.
- Test discovery phải tính provider từ feature thật; fixture không thể đăng ký lại cùng kind sau discovery. Việc chỉnh test của chủ khác cần nằm trong lane sở hữu, không special-case production để qua kỳ vọng cũ.

STATUS: PARTIAL: chức năng NX95 và 57 kiểm thử riêng, 6 kiểm thử I1 đạt; còn selector timeout, ba Requires-log thiếu và bốn ca NXWg cần sửa ngoài write-set
