# NX02 — bộ ghi cá sông độc lập trên engine/store G2

Ngày 2026-11-08. BASE thật của hộp: `f92545f2fd48094c16b4995de75b59ab266a3165` (archive root); commit triển khai `9821ca4`. Chỉ đọc primer trước, sau đó CLAUDE.md, các mục G2/G6/G16/G20/I1 liên quan trong KNOWLEDGE.md, docs/v2/I1_CLIENT.md:70, JOBS4_POLICIES.md, G6_SERVICE_CONTRACTS.md, G6_INTEGRATION.md và hợp đồng Sổ hiện hành. KNOWLEDGE.md giữ nguyên; ghi chú sẵn để nối nằm cuối báo cáo.

## Phạm vi và API

Chỉ sửa `js/v2/solo/service.js`. Tạo `js/v2/solo/service_records.js`, `tests/v2/nx02_service_records.test.mjs`, các fixture/QA riêng dưới `tests/v2/fixtures/nx02/`, `docs/v2/NX02_SERVICE_RECORDS.md` và báo cáo này. Không sửa G2/store/shared/G16/so.js, I1, server, economy, asset, manifest, dependency hoặc test cũ.

`SERVICE_RECORDS_VERSION=1`; `createSoloServiceRecorder({jobs,store,now,so,soUnlocked=[]})` trả frozen `{repair,state,taskView,syncSo,dispose}`. Nhận đúng engine đã có và `jobs.store===store`; kiểm đủ methods, giao dịch đồng bộ, clock. Không dựng engine/store/wallet mới. Re-export recorder và `serviceTaskView` từ service.js. Wrapper cũ vẫn tạo một engine với nguyên servicePlugins/policies; offers/state/finish đồng bộ. `syncSo` và `dispose` là bổ sung, không có xác nhận Sổ ngầm trong finish/state.

Wrapper giữ cả lỗi account của G2: `Error('bad_request')`, `status:400`. Tự rà soát tìm thấy khác biệt TypeError ở state(account lỗi), đã có đối chứng BASE/candidate, bài hồi quy đỏ riêng rồi sửa; recorder độc lập vẫn dùng `service_records_account` như giao thức công bố. Bằng chứng `wrapper-errors-before.json`, `wrapper-exception-red.tap` và final-green.

Giữ namespace `v2.service.fishRecords` version 1 và `accounts[account].records/tasks`, chỉ thêm tùy chọn `soAcks[taskId][idx]=true`. Metadata không biết và tài khoản khác được giữ; shape/version hỏng báo lỗi thay vì xóa. Catch duy nhất theo account/taskId/idx, kiểm toàn bộ bảy trường canonical khi replay; identity đổi gây conflict. Account map an toàn với own properties.

Repair chỉ lấy snapshot từ `jobs.state(account,ctx)`, kiểm receipt done/valid/identity/flags/timing, gọi nguyên isFishingTask/rollCatches với offer, pool, seed và final verified quality đã lưu. Ghi cá/maxima trong một tx; lỗi q.set rollback phần recorder nhưng giữ done/tiền/XP G2 để repair sau. Không finish/pay/emit lần nữa. todayCatches theo vnDay và thứ tự atMs/taskId/idx; maxima all-time riêng account; soUnlocked array/function kiểm catalogue.

Sổ có thể dùng store chung hoặc standalone. Sync: repair bền vững → await confirm ngoài tx bằng recorded soId/finishedAt/weightG → ack trong tx riêng. Confirm thành công nhưng crash trước ack sẽ phát lại cùng proof; G16 giữ entry/max weight. Coalesce mỗi account; abort/dispose/failure giữ pending recoverable. Resolver `so: account => backend` dành cho nhiều backend bound account; backend không được tái dùng giữa account trong một recorder.

Giới hạn phục hồi: G20 có thể giữ bản ghi lỗi storage trong RAM; recorder kiểm persistence trước/sau, báo unavailable, không nhận đó là catch/ack đã lưu. Sau khi storage phục hồi cần dựng lại G20 store từ bản bền vững. Recorder không khôi phục một G2 receipt chưa từng persist; không thêm khóa cross-tab hoặc khóa giữa nhiều recorder. Dữ liệu v1 cũ vẫn hiển thị nếu G2 history bị lược bỏ, nhưng catch pending thiếu receipt G2 không được nâng thành proof Sổ mới (`service_records_source_unavailable`). Không có giao dịch atomic chung hai store.

Giao thức đầy đủ, kết quả/lỗi chính xác và ví dụ dùng engine đã có: `docs/v2/NX02_SERVICE_RECORDS.md` (marker `NX02_SERVICE_RECORDS_V1`).

## Kiểm chứng

Bằng chứng ngoài repo: `/work/evidence/nx02/`. Mọi lệnh dài có timeout; bash dùng pipefail; Node heap ≤1536 MB; test chạy tuần tự, không cài dependency, không mạng, không tác tử con. Không có test mới skip/todo hoặc nới assertion cũ.

Bài mới được viết trước runtime. Cây detached `/work/nx02-base` dùng production nguyên BASE; chỉ overlay cùng test và fixture riêng NX02. BASE đỏ ở assertion rõ ràng `service.js must export a recorder for an already-created mixed-plugin G2 engine`, trước import service_records.js. Không dùng missing-import làm bằng chứng.

Đối chứng wrapper lấy từ BASE trước runtime edit: ba lượt offer/accept/finish/replay/reload với nghe_si, ngu_dan_song, sua_xe; 18 return snapshots, ba lỗi nhận finish quá sớm nguyên message/status, ba post-commit shift events; pendingWallet `48911`. Candidate deep-equal toàn bộ returns, lỗi, store keys/values (chỉ cho phép bỏ ack metadata), pendingWallet và event payload/count. Golden gzip được sinh từ BASE thật; loader QA chỉ quan sát callback G2 onEvent, không thay task/scorer/settlement. Test wrapper G6 cũ giữ nguyên byte và chạy trong selector.

Các nhóm NX02 bao phủ: mixed engine có plugin port riêng; G2 commit rồi bỏ sự kiện; q.set throw; finish wrapper ném lỗi sau G2 commit; reload/replay; crash confirm→ack trên store chung và riêng; kết quả Sổ/catch giống nhau; concurrent sync; partial backend failure/rejection; abort/dispose; persistence failure repair/ack/Sổ; invalid/AFK/short/abandoned/foreign/NaN/Infinity; arbitrary DTO bị bỏ; account isolation; VN midnight/order/maxima; v1 metadata/corruption/conflict; thời tiết/giờ/RNG sau offer; night_net roles.

Lệnh chính:

```sh
set -o pipefail
BASE=$(git rev-list --max-parents=0 HEAD)
timeout 480s env NODE_OPTIONS=--max-old-space-size=1536 node --test --test-concurrency=1 tests/v2/nx02_service_records.test.mjs
timeout 120s env NODE_OPTIONS=--max-old-space-size=1536 node /work/attach/primer/test_select.mjs --base "$BASE" --json
timeout 1800s env NODE_OPTIONS=--max-old-space-size=1536 node /work/attach/primer/test_select.mjs --base "$BASE" --run --concurrency 1
```

Thêm `--concurrency 1` giữ đúng giới hạn một test process cho cả nhóm pages/other của selector. Preflight không full fallback: chọn 61/1204 tệp. Một lần khởi chạy trước đó dùng nhầm `--test-concurrency` trong NODE_OPTIONS bị Node từ chối, exit 9, chưa chạy test; đã sửa cách truyền cờ, giữ log gốc `selected-launch-error.*`.

BASE cuối: exit 1, đúng assertion export/composition trước import tệp mới (`base-red.tap`, `base-red-exact.log`, `base-red.exit`). Candidate cuối: **34/34**, 0 fail/cancel/skip/todo, exit 0 (`final-green.tap`, `final-green-exact.log`, `final-green.exit`). Hai tệp .tap dùng thêm `--test-reporter=tap`; các .log giữ nguyên lệnh nghiệm thu không thêm reporter. `base-overlay-audit.json` xác nhận production BASE không đổi và SHA256 cả sáu tệp overlay NX02 khớp candidate (một test và năm fixture).

Dòng selector đã hoàn tất trước bổ sung hồi quy exception cuối:

```text
TEST_SELECT pass=542 fail=2 files=61 ms=1035470 skip=16
```

Exit 1 được giữ nguyên trong `selected-tests.exit`; 16 skip là của test có sẵn, không được tính là đã kiểm. Preflight cuối vẫn chọn đúng 61/1204 tệp, `full:false`, không thêm/bớt tệp (`test-select-final-preflight.json`, `selection-comparison.json`). Bài NX02 cuối tăng từ 33 lên 34 test, đã chạy xanh riêng sau sửa. Cổng sau commit bên dưới chạy lại toàn bộ selection cuối; kết quả/dòng TEST_SELECT cuối lưu trong `accept-check.json` và self_review.

Hai lỗi selector không thuộc NX02, đều được chạy cùng lệnh trên BASE và candidate:

```sh
timeout 180s env NODE_OPTIONS=--max-old-space-size=1536 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs
```

Cả hai cây cùng 3 pass/2 fail, exit 1. `tests/e10_hermetic_census.test.mjs` báo cùng 12 external-input entry chưa gated; `tests/gfx_xb2a_provides.test.mjs` báo cùng cạnh có sẵn `js/gfx/street/input.js -> js/gfx/kits/plan.js`. Log `preexisting-base.log`, `preexisting-candidate.log` giống nhau sau chuẩn hóa đường dẫn/duration; `preexisting-comparison.json` ghi lệnh nguyên và kết quả so sánh. Không sửa hai test hoặc file owner khác để che lỗi.

Đối chứng wrapper cuối: `wrapper-equivalence.json` xác nhận BASE = fixture gzip = candidate, 18 return snapshots, 3 lỗi `not_eligible`/403, 3 shift events, pendingWallet 48911; raw `base-wrapper.json`, `candidate-wrapper.json`. Không đổi test G6 cũ; selector đã chạy các test wrapper/import liên quan.

Số liệu replay thật từ QA riêng:

| Sổ store | Money / pendingWallet | XP | Shift đầu / reload | Catch / ack / pending cuối | Replay confirm |
| --- | --- | --- | --- | --- | --- |
| Chung G2 | 16331 / 16331 | 12 | 1 / 0 | 4 / 4 / 0 | 4 |
| Standalone | 16331 / 16331 | 12 | 1 / 0 | 4 / 4 / 0 | 4 |

Hai chế độ cùng quality 1.25, fishMaxG `so.ca.ca09:1046`, `so.ca.ca03:988`, không tăng tiền/XP/task/event sau reload. Confirm đầu đã persist rồi crash trước ack; replay dùng cùng bốn proof, sync tiếp trả confirmed 0. Sổ SHA256 cùng `f4b7143c929af45262055cb63d0d35ac199e83cc4e113b6710bf059710b072ea`; records SHA256 cùng `0425e02d1b4571abfcec071643c8707ec094bb97831756af91511b92c9ed8bab`. Chi tiết `recovery-summary.json`, `shared-replay.json.gz`, `standalone-replay.json.gz`; lệnh exit 0:

```sh
timeout 180s env NODE_OPTIONS=--max-old-space-size=1536 node tests/v2/fixtures/nx02/evidence_run.mjs /work/evidence/nx02
```

Self-review bắt buộc: `/work/evidence/nx02/self_review.md`, từng yêu cầu → PASS/FAIL, lệnh và bằng chứng. Audit `timeout 30s env NODE_OPTIONS=--max-old-space-size=1536 node /work/evidence/nx02/audit.mjs` kiểm 10 REQUIRES + 5 Provides bằng JavaScript RegExp m; scanBrandText trên hai runtime với allowlist thật: 0 hit; 10 tệp thay đổi đều regular/đúng allowlist, test cũ không đổi, 0 skip/todo mới. `final-audit.json`, `final-audit.log`, `diff-stat.txt` ghi kết quả; `git diff --check` sạch.

Cổng nghiệm thu sau commit chạy bằng lệnh sau, lưu exit/log/JSON tại cùng evidence. Adapter ngoài repo chỉ ép concurrency 1, re-export đúng selector gốc và cùng graph/assertion/runTests; không đổi selection hay loại test:

```sh
timeout 2100s env NODE_OPTIONS=--max-old-space-size=1536 node /work/attach/primer/accept_check.mjs --tag NX02 --spec /in/task.md --report docs/NX02_REPORT.md --test-select /work/evidence/nx02/serial_test_select.mjs --tests-timeout-sec 1800 --out /work/evidence/nx02/accept-check.json
```

## Bàn giao I1

Producer only. I1 tạo đúng một mixed G2 engine/store/wallet, cấp policies và backend G16 bound account, dùng projection nếu cần, rồi gọi repair/state và syncSo rõ ràng sau commit hoặc reload/reconnect. Không sửa boot/soOptions/phone/manifest trong NX02. G17 Hội competitions/registration/rewards vẫn online-only theo GDD section 16; recorder không cấp API cup, registration hoặc entitlement solo.

## NX02 (2026-11-08)

Ghi chú sẵn để integrator nối KNOWLEDGE.md (read-only trong hộp này):

- `js/v2/solo/service_records.js` xuất `SERVICE_RECORDS_VERSION=1`, `serviceTaskView`, `createSoloServiceRecorder({jobs,store,now,so,soUnlocked=[]})`; service.js re-export hai factory/view. Dùng engine G2 hiện có với đúng store; không tạo engine/wallet mới. Wrapper G6 giữ offers/accept/finish/state đồng bộ, thêm explicit syncSo/dispose.
- Giữ `v2.service.fishRecords` version1 records/tasks; catch duy nhất account/taskId/idx, maxima all-time và ngày VN theo G0. Repair từ jobs.state, stored offer/seed/pool/final quality; không trả tiền/XP/phát shift event. Lỗi recorder giữ receipt done G2 để repair không finish lại. Shape hỏng/conflict không bị xóa.
- Sổ async confirm ngoài tx, ack `soAcks[taskId][idx]=true` trong tx riêng sau thành công và persistence check. Store chung hoặc standalone đều hỗ trợ; crash confirm→ack phát lại G16 idempotent/max weight. Coalesce theo account; resolver cấp backend riêng account; abort/dispose/failure giữ pending. G20 mất persistence phải reload durable store; thiếu receipt G2 giữ v1 view nhưng không nâng proof Sổ.
- Producer only; I1 wiring deferred. G17 Hội/registration/rewards online-only, không solo cup entitlement. Kiểm và giới hạn đầy đủ ở `docs/NX02_REPORT.md`, giao thức `docs/v2/NX02_SERVICE_RECORDS.md`, bằng chứng `/work/evidence/nx02/self_review.md`.

STATUS: GO
