# TAL-BAL — báo cáo kiểm cân bằng và gate tích hợp

Ngày26/10/2026. Nhánh riêng `d-tal-bal`, nền tonghop `5f4ac3b5`; không sửa worktree tonghop. **Chưa nghiệm thu tích hợp TAL.** Commit chứa bản báo cáo: resolve bằng `git log -1 --format=%H -- phaseD/talent/TAL_BAL_REPORT.md`; SHA cụ thể được ghi ở bản bàn giao ngoài worktree sau commit duy nhất.

## Phần đã xây và chạy

- Harness riêng `tools/econ/talent/{model,run,audit,catalog-audit,service-audit,dispatch-probe}.mjs`; không chạy CLI ECON cũ/không ghi đè ECON_BAL lịch sử. Giá/recipe/jobWage/jobLevel/spin thật import từ tonghop nền, không đổi hệ số/cap A/B/CORE.
- 24 tổ hợp30/120/240 phút ×8 vai ×14 ngày; mỗi tổ hợp có6 mức cây0/đầu/giữa/cuối/đỉnh/hai đỉnh và2 làn chi thật/tiết kiệm (288 lượt). Độ nhạy108 lượt: seed1/25/891, đi lại5/20/30 phút, vai10/20 phút thay nghề, hợp đồng floor1phút/lịch10phút. Bảng24 hàng và mốc xe/trang phục: [RESULTS.md](impl/BAL/RESULTS.md).
- Mỗi khoản có sourceId riêng, modelSource truy nguyên và source ledger chuẩn nếu đã tồn tại. Source−sink=wallet kiểm từng ngày và độc lập qua audit. Tổng phút TUT/truyện/trial/vai/nghề/cá/quán/đi lại/idle không vượt buổi và không chồng. Đối chứng cùng lịch không nhận tiền thưởng thiên phú; vai không lương làm giảm phút nghề, không tự đẻ nguồn mới.
- TUT60 phút chỉ cộng15k khi hoàn tất nếu bật; người30 phút hoàn tất ngày2, không ép60 phút vào ngày1. Truyện18 đơn vị10 phút theo thứ tự, thưởng catalog một lần, không cộng nhiệm vụ ngày/tuần khi chưa có lịch riêng. Không cộng lương TUT lần hai.
- Respec30k khi đã học nút (ngày2/đủ168h ngày9 trong lịch chuẩn; cây0 không thu phí), rerun quyết định chi; bữa craft4 suất trừ4 đơn vị vật tư theo giá QUAN. Cấp tối đa20/XP5800/ngày720, chi điểm theo1/2/2/2/3 và gate truyện. Lương giữ giảm150/240 phút. Quán18k và cá12k gom theo account, quán NPC/P2P không tách limiter theo quán.
- Module audit đọc40 nút A/B thật (WIP), kiểm ID/cost/gate cơ bản và duplicate không stack. Service audit đọc CORE migrations/service + A/B thật vào PGlite isolated:6 nhóm đã pass, gồm race1điểm/receipt trước revision-catalog/reuse payload; recreate service; respec debit1lần/168h; XP overlap720/rollback/forged fact; mốc719→720 và cut00:00VN; missing module; FORCE RLS/client deny/erase. Authority fixtures có allowlist, không chứng nhận gameplay.

## Kết quả mô hình có giới hạn

Seed25, TUT bật, đi lại5 phút/ngày, respec bật: hồ sơ30 phút đạt1725 XP/cấp9 trong14 ngày, chưa có đỉnh; hồ sơ120/240 đạt5800 XP/20 điểm. Không ép nhẹ đạt đỉnh hoặc ép mua xe Đại gia bằng sửa bảng. p50 ví của24 kịch bản chi thật ở mức đỉnh là939.700đ — **trung vị kịch bản do harness chọn, không phải phân vị người chơi thật**.

Nguồn gồm150k ban đầu,15k TUT có điều kiện, quest một lần, job_wage, cá/quán và wheel_duplicate thật. Sink gồm vật tư/cần/ghế/lô stock/xe/nâng xe/quay/respec. JSON chi tiết nguồn/sink/từng ngày/mốc của6 mức trong `tal-bal-matrix.json` và ba `tal-bal-ledger-*.json` ngoài Git. Làn tiết kiệm không trừ mốc mua giả; làn chi thật mua xe tuần tự và chỉ quay trả phí nếu còn đủ tiền. Trang phục là mốc đủ tiền, không đồng thời giả mua trong ví xe.

## Lệnh và bằng chứng

Thư mục bằng chứng ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/tal-bal-evidence/`.

| Kiểm | Lệnh/kết quả |
|---|---|
| BAL unit/contract | `node --test "tests/talent/balance/*.test.mjs"` —11/11 pass; unit.log; gồm ví0/không TUT/truyện vẫn có lương nghề miễn phí cho8 vai |
| Mô phỏng | `node tools/econ/talent/run.mjs <evidence-dir>` —24 tổ hợp/108 sensitivity, integrationAccepted=false |
| Shared catalog thật WIP | `node tools/econ/talent/catalog-audit.mjs <A> <B> <out>` —40 nút, không duplicate-stack; catalog-wip.json |
| CORE/A/B SQL thật WIP | `node tools/econ/talent/service-audit.mjs <CORE> <A> <B> <out>` —6 nhóm pass; services-wip.json |
| Net | `node --import ./tests/net/register.mjs --test --test-concurrency=1 "tests/net/*.test.mjs"` —439 tests:436pass,1skip,2fail; net.log |
| Pages/wave7 | `node --test "tests/pages/*.test.mjs" "tests/wave7*.test.mjs"` —80 tests:79pass/1skip/0fail; pages-wave7-fixed-env.log. Lượt đầu thiếu dependency esbuild:72pass/7fail/1skip, đã nối dependency QA hiện có rồi chạy lại |
| Server | `npm test` với `NODE_OPTIONS=--import=file:///C:/Users/Admin/hp-world-work/phaseD/d-tal-bal/tools/qa/tal_bal_ports.mjs` —760 tests:746pass/3skip/11fail; server.log và server-failures.txt |
| Browser/diag | `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_bal.sh`, TAL_BAL_GAME_ROOT trỏ tal-core-merge; diag lite/full0JS và gameplay/app solo errors=[]/5nút craft. Ảnh baseline/tree lite/full + quick_review.html, tal-bal-browser.json; không performance claim |
| Syntax/whitespace | node --check toàn bộ JS mới, bash -n và git diff --check pass |

## Gate đỏ, repro và giới hạn

1. Có worktree ghép **WIP** `C:/Users/Admin/hp-world-work/phaseD/tal-core-merge`, chưa phải dependency commit cuối. Đã chạy lại6 nhóm SQL/service và provenanceStable=true tại đó (`services-merged-wip.json`). HTTP/WS online4 người4 vai+bảng đấu, solo TAL đầy đủ, cây/vai/nhóm/rank lite/full0JS, restart process/outbox bền và Auth erasure vẫn phải nghiệm thu. CORE ghi rolePlan/action/routes/inventory/seats/D1 pay/D10 và transport trial còn thiếu →503; không thể bắt đầu đầy đủ vai/rank bằng service thật. Không tuyên bố hoàn tất bằng fixture. `runIntegration()` khi thiếu adapter trả service_unavailable/all gates blocked.
2. A trả absolute modifier, B trả delta percent; CORE đang merge map trực tiếp. Với baseline1000: craft.t2→1200, river.t2→25. CORE cần consumer thật normalize theo op/baseline, chứng minh không stack>30%. Repro/lệnh đã bàn giao ở [INTEGRATION.md](impl/BAL/INTEGRATION.md), không sửa mã chủ gói.
3. Tour/thuyền/diễn chưa có wage/workSlot adapter trong nền BAL: mô hình dùng bao dưới không trả tiền cho phần thay nghề. Chưa chứng minh đầy đủ thu nhập của8 vai trên service thật. Mọi lịch giữ đường nghề shipper miễn phí theo policy; E2E thoát kẹt tiền vẫn đỏ.
4. Truyện10phút/quest và thời gian đủ điều kiện TUT là giả định lịch; chưa đo authority từng bước. Không giả định toàn bộ nhiệm vụ đè nghề. Floor1phút là bound, không phải tuyến thực hoàn thành đều1phút; `baselineDue` giữ60s/distance17.6. Chưa tính thất bại, ùn xe, P2P, thông đồng, tồn kho dài hạn hay độ trễ thật. Catalog cố định không chứng minh lạm phát0.
5. Net roadprobe:3.707µs >2µs; traffic16_sim:40 xe không tiến1m quá150s (expected0). Không hạ assertion, không gộp vào SO-9, không sửa tệp giao thông ngoài quyền BAL. Lệnh tái hiện chính là runner net trên; stack cuối net.log.
6. Server11 lỗi đỏ, không xoá assertion hoặc mượn cổng:8 test bị chặn listener cố định ngoài dải (c1b_resume9743; economy_http9708; homes_http10013; life2_http10061; life_http10053; platform_http/platform_party_http9760; pre_c2b_ops10222). Repro `npm test` với preload trên; từng stack ở server-failures.txt. Cần chủ runner hỗ trợ port injection/URL đồng bộ; BAL không sửa helper legacy.
7. SO-9 tái hiện đúng `test/fix1_regress.test.js:458`: `bao-ve-bi-mat.ps1` thiếu Exit-Ops/Wait-Dong/Read-Host. Đây là ngoại lệ đã biết duy nhất, không bao trùm10 lỗi còn lại.
8. Server ngoài SO-9/cổng: `fix2_regress.test.js:185` idle event-loop p50=60.9267ms vượt assertion; `workers.test.js:213` mọi player mất socket khi một worker chết, expected còn scope khác. Giữ gate đỏ, không sửa timer/worker ngoài quyền BAL. Tải máy đang có nhiều gói cùng test là giới hạn môi trường, chưa chứng minh nguyên nhân duy nhất.

GPU bằng chứng: lite __hp.tier=1, full=3; __hp.gpu=`ANGLE (AMD, AMD Radeon(TM) 890M Graphics (0x0000150E) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Street/TAL solo chức năng0JS, không đo SLA/phố. 404 horizon tiles được renderer xử lý, diag vẫn0JS; không suy asset đầy đủ hoặc hiệu năng từ fixture UI. Có app thật/cây5nút; không có ảnh vai/nhóm/rank được vận hành thật vì adapter thiếu. Không browser ngoài gpulock; trap đóng server/Chrome descendants, kiểm cuối không listener10470–10479.

Tệp đổi:5 module mô hình/audit +1 dispatch probe trong tools/econ/talent;2test balance;3QA scripts;manifest/fixture/INTEGRATION/RESULTS; báo cáo này và nhật ký §10 riêng. Không legacy/i18n/spec/API/giá/lương/cap gói khác bị sửa. Không production DB, push, phát hành, deploy, khoá hoặc asset mới. Thời gian khoảng42phút từ00:58 đến01:40 ngày26/10, có thời gian chờ suite/GPU; không coi là5–8giờ đã thực hiện. Không có số liệu token/chi phí API thực từ runner nên ghi **không được cung cấp**, không ước đoán.
