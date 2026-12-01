# NX57 / NXKc — thứ tự đọc và intent dịch vụ/két

BASE: `51d64219d6332bd8c781a9c9e2676ff8ecb6c6e2` (checkout sạch, bắt đầu 2026-11-10 17:37:15 UTC).

Đã sửa orchestration trong `js/v2/services_ui.js`: read cũ không ghi đè kết quả mới; retry giữ đúng intent ban đầu; receipt collect kết thúc mutation. Bộ NX57 hiện có 321 ca mounted, không skip/todo. Nghiệm thu toàn bộ còn PARTIAL do lỗi có sẵn trên BASE trong các tệp ngoài WRITE_SET, gồm queue G8 của `i1d_online`; bảng đối chứng và handoff ở dưới.

Chỉ một production file đổi. Test dùng mount thật, DOM I1d/G14 thật, port I1 với transport deferred, G11/PGlite và passive solo đồng bộ. Controller vẫn đồng bộ, có ready/refresh/complete/destroy như trước. Không đổi endpoint, schema, luật tiền/receipt, server, CSS, phone lifecycle, adapters hay hợp đồng package khác.

## Thứ tự và retry

- Mỗi mount sở hữu action `{kind, requestId, body, phase}`, bản sao sâu được freeze của body/quote, read sequence và tối đa một Promise đọc lại được gom. Bắt đầu action vô hiệu mọi read cũ.
- Chỉ latest read trong mount/account hiện tại, không có action sending, được publish. Catch/finally cũ không sửa busy, error hay message. Mọi state read đều được await, kể cả passive solo đồng bộ.
- Refresh khi sending trả cùng Promise đọc được gom; chỉ settle sau read hiện hành render hoặc dispose. Rejection mơ hồ vẫn là intent chưa rõ kết quả. Sau receipt, refresh chạy ngay và supersede follow-up đang chờ.
- Lỗi dứt khoát đúng khi status nguyên 400–499 và message khác `idempotency_conflict`. Lỗi khác giữ nguyên frozen body/ID để retry chủ ý; không gửi đồng thời hai bản intent. Refresh không xóa intent chưa rõ kết quả. Lỗi dứt khoát tiêu thụ ID cũ.
- Start giữ sellerId/target và quote lúc tạo intent. Complete giữ orderId và quote của order đã start; order khác không thay unresolved completion. Order mới có ID mới; cache receipt trong mount chặn callback/toast lặp.
- Collect receipt được ghi amount một lần, tiêu thụ ID và yêu cầu state read thành công trước collect mới. Lỗi follow-up chỉ retry state, kể cả đã có thu nhập mới. UI không tự cộng tiền.
- Dispose giải phóng waiters; continuation vẫn qua I1 `view.current()`. Success/rejection/finally sau destroy, account swap hoặc abort không vẽ, gọi callback hay khởi động API mới. Callback tự đóng/đổi account cũng không kéo theo read mới.

## Regression và kết quả mounted

Regression được thêm và chạy trước sửa production, commit `4449bc1`. Chuỗi đúng: két đã tải → collect nhận receipt → giữ state follow-up → public refresh hiện `8.000 đ` → thả follow-up cũ → BASE hiện sai `0 đ`. `red.tap`, exit 1, lỗi assertion stale visible state; không phải thiếu export/setup. Sau sửa cùng assertion đạt và refresh không chờ follow-up cũ.

Focused final: **321/321 PASS, 0 fail/cancel/skip/todo**, exit 0, `final.tap` trên test commit `c58b684` (8,413 s). Ma trận kiểm cả hai thứ tự read/action cho collect/start/complete, read/read success/error/finally, Promise refresh được gom và settle sau render, refresh ngay sau commit, click/callback lặp, lỗi status-less/500/503/409 conflict và definite 400/403/409 pair_cap/429, target/quote bị sửa sâu, order khác, nút stale, initial readiness, destroy/account/abort tại mọi phase. Direct/integrated/online/synchronous solo đều đi qua mounts production. Không dùng sleep.

Nhóm G11/I1d cũ: candidate 32/33, pinned BASE 32/33; cùng ca `I1d online queue: real G8 position and leave command use QueueCard and preserve the UUID` lỗi `assert.ok(row)` tại dòng 16. G11 service/collect (một collect), lost completion reply, lifecycle và swap đều đạt. Bằng chứng `legacy-final.tap`, `legacy-base.tap`.

G11 thật: 1 delivery, 1 buyer debit, callback start/done mỗi loại 1; collect 1 request/1 durable receipt, số thu và wallet delta cùng 19.500. Lỗi read rồi retry giữ 7.000 thu nhập mới; earned 19.500 → 26.500. Lost collect reply retry 2 request cùng body/ID, replay amount 7.000 và wallet chỉ +7.000, giữ 2.000 thu nhập mới; lần click chủ ý kế tiếp dùng ID mới. `receipt-evidence.json` và dòng `NX57_RECEIPT` / `NX57_COLLECT_REPLAY` trong TAP giữ số đo và assertions; receipt/pay authority G11 giữ nguyên.

## Lệnh và bằng chứng

Chạy từ `/work/repo`, BASE đọc từ `/work/evidence/nxkc/BASE`. Tất cả bằng chứng dưới `/work/evidence/nxkc/`.

| Lệnh chính xác | Exit / kết quả | Bằng chứng |
| --- | --- | --- |
| `timeout 300s node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx57_service_refresh_races.test.mjs` | RED 1; GREEN 0, 321/321 | `red.tap`, `red.exit`, `final.tap`, `final.exit` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | 1; 1993 pass / 20 fail / 23 skip | `test-select-isolated.log`, `test-select-isolated.exit` |
| `timeout 60s node /work/attach/NXKc-in/check.mjs contracts --phase candidate --repo .` | 0 | `contracts-candidate.json`, `.exit` |
| `timeout 60s node /work/attach/NXKc-in/check.mjs scope --repo . --base "$BASE"` | 0 | `scope.txt`, `scope.exit` |
| `timeout 120s node /work/attach/NXKc-in/check.mjs brands --repo . --base "$BASE"` | 0 | `brands.json`, `brands.exit` |
| `timeout 30s git diff --check "$BASE"` | 0 | `diff-check.txt`, `diff-check.exit` |

Literal TEST_SELECT cuối:

```text
TEST_SELECT pass=1993 fail=20 files=158 ms=1127356 skip=23
```

Selection 158/1261 files, `full=no`; không chạy full suite. Lượt chạy riêng cuối có đúng 18 tên lỗi BASE / 20 failure events, 0 tên lỗi mới; đối chiếu pinned BASE theo tên ở `base-failures.json` và `isolated-comparison.json`.

Hai lượt trước đã vô tình chạy chồng: `TEST_SELECT pass=1971 fail=21 files=158 ms=1201714 skip=23` và `TEST_SELECT pass=1992 fail=21 files=158 ms=1235977 skip=23`. Lượt đầu có lỗi module REL2 (BASE 18/18 đạt; lượt sau pages 68/68 đạt); lượt sau có timeout click G9 (BASE và candidate chạy riêng đều 4/4 đạt). Hai lỗi này không được gọi là kế thừa; giữ toàn bộ raw logs và `previous-run-comparison.json`. Lượt cuối chạy một mình. Cgroup từng ghi OOM, chưa đủ bằng chứng quy nguyên nhân cho từng lỗi thoáng qua.

## Đối chứng BASE và handoff ngoài phạm vi

BASE được chạy trong detached checkout sạch đúng SHA, không repin/nới test; identity ở `pinned-base-identity.json` và `pinned-base-final-identity.json`. 18 tên lỗi duy nhất / 20 failure events trong 8 file đã tái hiện trên BASE; NX21 in thêm TAP con nên không đếm thô dòng `not ok`. Các nhóm BASE: root 11/14 pass; port 2/4 pass; legacy 32/33 pass; NX 83/97 pass. Mọi tên lỗi và evidence ghép trong `base-failures.json`.

| Tệp/nhóm BASE | Nguyên nhân quan sát và handoff |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | Chủ NK1b/E10 cần khai hợp đồng môi trường cho host input ở `tests/npc5/nk1b.test.mjs`; `selected-root-base.tap`. |
| `tests/gfx_xb2a_provides.test.mjs` | Chủ XB2a kiểm import `ao_geometry.js → dialects.js` ngoài boundary được chấp nhận; `selected-root-base.tap`. |
| `tests/sensitive_sites.test.mjs` | Chủ port/SENS1 đối chiếu `crane.js` digest hiện có `c48dd612…` với approved `1464f6d5…`, dùng quy trình duyệt nguồn gốc; `selected-root-base.tap`. |
| `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation.test.mjs`, `nx21_port_isolation.test.mjs` | Chủ G3/NX21 sửa predictor rectangles bị clip tại 390×844; lỗi này kéo theo ordinary consumers, positive controls, source export và proof matrix. `selected-port-base.tap`, `selected-nx-base.tap`. |
| `tests/v2/i1d_online.test.mjs` | Chủ G8/I1d kiểm row queue không xuất hiện (`assert.ok(row)`, dòng 16). Nhánh service/collect trong cùng file đạt. `legacy-base.tap`, `legacy-final.tap`. |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | Chủ NX34b/host cung cấp lịch sử thật `60351fe1b63ffe550d243cd8e40ca925f8bc1599` với `vehicle_kit.js`/`vehicles.js` để chạy hai phép equality; checkout làm phẳng thiếu nguồn pin. `selected-nx-base.tap`. |

## Contracts, phạm vi và mốc chốt

9 REQUIRES export anchors + 2 Provides đều đạt cả regex lẫn mounts thật; 8 hash nguồn BASE khớp facts. Ba REQUIRES_LOG khớp `facts.json#mergeMarkers`: `NOIBO_MERGED G11 3ae91485 03:45`, `NOIBO_MERGED I1d 72705ff3 11:09`, `NOIBO_MERGED NX34a 84e15ae708 18:10`. Git checkout được làm phẳng thành commit BASE; các marker lấy từ attachment đã kiểm chứng. `contract-evidence.json`: 22/22 đạt.

Production freeze tại `a6588c2`, 18:11:27 UTC (T+34m12s); test freeze tại `c58b684`, 18:34:17 UTC (T+57m02s). Cả hai trước T+110 = 19:27:15 UTC. `code-freeze.json` giữ SHA256; chỉ checks/report sau chốt.

Contracts, scope, brands và diff-check đều exit 0; bốn file có 0 brand hit mới. Inventory cuối (diff/stat và staged/unstaged/untracked) lưu `final-scope.json` và `self_review.md`. Bốn đường dẫn WRITE_SET: `js/v2/services_ui.js`, `tests/v2/nx57_service_refresh_races.test.mjs`, `tests/v2/fixtures/nx57/support.mjs`, `docs/NX57_REPORT.md`. KNOWLEDGE.md vẫn read-only. CPU DOM/DB dùng để chứng minh chức năng orchestration; không world/render edit, diag không áp dụng, không có tuyên bố screenshot/GPU/hiệu năng.

Tự rà soát bắt buộc: `/work/evidence/nxkc/self_review.md`; lệnh hậu commit `timeout 120s node /work/attach/primer/accept_check.mjs --tag NXKc --report docs/NX57_REPORT.md --spec /in/task.md --out /work/evidence/nxkc/accept.json` lưu `accept.log`, `accept.exit`, `accept.json`. Với STATUS PARTIAL, checker chỉ kiểm cấu trúc báo cáo; các lệnh test/contracts/scope/brands và tự rà soát ở trên mới là bằng chứng chức năng đầy đủ.

## Ghi chú để chủ repo nối vào KNOWLEDGE.md

- NX57: I1 current/account bảo vệ ownership; thứ tự read/action bên trong service/till do mountOperations quản. Chỉ latest read ngoài unresolved send được publish. Refresh khi gửi gom một read; sau receipt chạy ngay.
- Collect receipt đã commit không được retry collect để chữa state read; ambiguous transport/5xx/`idempotency_conflict` giữ đúng ID/body, definite 4xx mới bỏ intent. Complete giữ order/quote lúc intent được tạo, callback một lần trong lifetime.
- Hồi quy `tests/v2/nx57_service_refresh_races.test.mjs` dùng deferred/DOM thật, port I1, G11/PGlite và passive solo đồng bộ. Lỗi suite cũ phải so đúng tên trên pinned BASE, không sửa test ngoài scope. Các handoff BASE nêu trên cần chủ package xử lý độc lập.

STATUS: PARTIAL: chức năng NX57 đạt; bộ chọn lọc còn lỗi BASE ngoài WRITE_SET, gồm queue G8 trong i1d_online và nguồn lịch sử NX34b thiếu.
