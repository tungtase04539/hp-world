# NQOE — kiểm hợp đồng và pin tám trang phục

Ngày 14/11/2026; nhánh `mac/NQOE`; BASE duy nhất `8f2a989c1b618695685b94a1c1a5320251f414dc`. E = `/Users/macstudio/hp-world-work/jobs-out/NQOE`.

**Chưa thể đăng ký, pin hoặc chứng nhận bộ trang phục cuối:** thiếu manifest/receipt publish Q2, dispatch S và log bắt buộc. Giữ nguyên mã sản phẩm/pin. Quyết định chủ dự án trong tác vụ cho phép bộ Q2 không thay các SHA, receipt và phép kiểm ancestry còn thiếu.

NQO_PUBLISHED: NQOCQ2=UNKNOWN NPCQBpin3=none pin=0120be106238e95d8db230ce960061a1defa15ec
NQO_ASSETS_SHA: UNKNOWN
NQO_PERF_T1: FAIL
NQO_PERF_T2M: FAIL
NQO_PERF_T3: FAIL
NQO_ANIM: FAIL
NQO_MAPWIDE: FAIL
DRAPE: BODY_ONLY_NEEDED nq_cn_male nq_cn_female nq_le_female (NQOCQ2 DRAPE_FAIL; chưa có byte body-only được chứng nhận)
VISUAL_REVIEW: CLAUDE_PENDING
IPHONE_CHECK: OWNER_PENDING

## A0 — đầu vào và hợp đồng

Đã đọc CLAUDE.md, KNOWLEDGE.md §§5.4/5.7/8 và báo cáo NQOCQ2, NPCQBpin3, NQOD1–5, các tài liệu routeM/prompts/tham chiếu nữ/quyền logo qua MAC_ATTACH. `E/inputs.json` lưu hash cả năm tệp thực sự đính kèm. Không có publish/ hoặc dispatch log trong các tệp đó.

`E/requires.json`: 14/14 hợp đồng nguồn tại BASE đạt, gồm ba REQUIRES_NOT. Mười mẫu REQUIRES_LOG chưa có bằng chứng: OWNER_DECISION, hai ASSETS_PUBLISHED và bảy NOIBO_MERGED. `phaseD/final_gate.log` cũng không tồn tại trong worktree. Không dựng lại log từ subject commit hoặc coi lời dẫn trong tác vụ là SHA publish.

Những đường dẫn đầu vào được yêu cầu nhưng không tồn tại được liệt kê trong `E/pin.json`, gồm publish/NQOCQ2_MANIFEST.json, publish/PUBLISHED.json qua MAC_ATTACH, publish/ ở jobs-out/NQOCQ2 và jobs-out/NQOCQ2F, và `jobs-out/NQOCQ2F/OWNER_APPROVAL.json`. Đã hỏi đường dẫn local/S trong phiên làm việc; chưa có dữ liệu bổ sung khi lập báo cáo.

P0 = `0120be106238e95d8db230ce960061a1defa15ec`; NPCQBpin3=none nên B=P0 đúng chỉ thị owner giữ pin A. P0 tồn tại local, nhưng **0/16** đường dẫn NQO có ở P0. `check_assets_A.log` exit 0, báo ĐỦ cho registry hiện hành. Không fetch, chuyển ref dùng chung hoặc dùng pin2/route-F.

`jobs-out/NQOCQ2F/dry_1.json` có commit thử `b73d6f3bf3fa286f660df4fa64b540f8afba3757`, parent `23545943032b3dbdb0c66c1fcd4019b8ca086d08`, `published:false`. Nó không được nhận làm C_Q2 hay S. Báo cáo Q2 ghi không phát accepted bundle/receipt; tác vụ dẫn một quyết định owner mới nhưng các tệp/log tương ứng chưa được đưa vào job.

Vì C_Q2/S không xác định, chưa thể chứng minh ancestry P0/C_Q2/B→S, hash/byte của 16 blob, receipt agreement hoặc diff P0..S. Không có pin/registration acceptance RED→GREEN; không tạo số hash giả, không dùng đứng hộ và không thay pin bằng commit dry. A0 T3 local+remote `probe.json`/PNG cũng chưa đạt.

## Phần hoàn tất trong WRITE_SET

- `nqoe_lib.mjs`: hàm thuần kiểm GLB byte thật, receipt/ancestry/diff proof, registry, ngân sách perf/ABBA/fresh boot, slide/gap/seam/pop/sit/stretch, phạm vi logo/bảng tên/màu CIEDE2000 và diag delta. Đọc meshopt qua decoder sẵn có; không gọi dịch vụ.
- `nqoe_cert.mjs`: biên I/O kiểm lại local objects, ancestry, parent và blob thay vì tin booleans trong pin.json; từ chối registry/pin/served tree sai. Bốn mode kiểm bản ghi đo đã thu và artifact hash. CLI này **không thu GPU/input/sheets mới**; thiếu receipt hoặc bản ghi native luôn trả BLOCKED/FAIL. Vì vậy chưa hoàn thành yêu cầu bộ thu ở TASK 3–8.
- `tests/nq/nqoe_cert.test.mjs`: kiểm ± bằng dữ liệu sinh tại chỗ; tự load register ở statement đầu, repo imports dynamic. Không coi dữ liệu giả lập là chứng nhận GLB thật/GPU. Chưa có test pin với S/C_X/16 hash literal A0-verified vì chưa có đầu vào hợp lệ.
- Checklist tiếng Việt `docs/NQOE_IPHONE_CHECKLIST.md`: HS/Cựu HS, tám bộ/giới, mùa đông, toàn chuỗi thao tác, hai máy và 10 phút Safari; URL riêng theo iphone15promax-lan, cột T1 riêng.
- KNOWLEDGE §5.8 thêm trước §5b, không xóa dòng; ghi công thức và các cổng chứng nhận cùng giới hạn lượt này.

`js/assets.js`, `js/assetsizes.js`, NX300 và glb_parts giữ nguyên. Không chạy generator với pin thiếu GLB. Không thêm NQ_FILES trước khi có pin S hợp lệ vì sẽ biến registry đang qua check_assets thành registry thiếu tài sản.

## A1 — census và các oracle

Lệnh git grep đúng BASE/P0 và các mẫu yêu cầu tạo `E/census.txt`: 391 hit. `E/census-decisions.json` có quyết định cho từng hit: giữ pin lịch sử, chỉ sửa live NX300 sau xác minh S, N2 vẫn 16, chỉ mở OVERSIZE theo receipt, API/harness NQ thuộc dependency. Không có test khác hỏng do đổi pin/NQ_FILES vì hai phần đó chưa thay đổi.

## A2 — kiểm mới và đối chứng BASE

Node 24.22.2: test mới đạt **18 pass / 0 fail / 0 skip / 0 todo** cả plain và preload (`own_plain.tap`, `own_preload.tap`). Lệnh preload: `dl 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nq/nqoe_cert.test.mjs`; plain bỏ `--import`. TMPDIR riêng nằm trong E. Các fixture ± bắt đúng 31k tris, bảy clip, logo tay trái, +17 calls, trượt45mm, seam5°, stretch1,7; ca I/O còn bắt proof booleans giả và served blob bị đổi.

Đối chứng BASE chép nguyên test cuối vào worktree detached, chỉ chọn tên `^NQOE registration gate`: **0 pass / 1 fail / 0 skip**, ERR_ASSERTION thiếu checker. `base_red_source.json` xác nhận test hai phía cùng SHA256 và không đếm lỗi import/timeout/skip. Đây là RED của checker đăng ký; **không phải** RED→GREEN pin/registration sản phẩm mà A2 yêu cầu. Đã xóa đúng bản test chép tạm trước các đối chứng BASE khác.

## A3 — perf → anim → drape → wear → pre-push

Các lần gọi CLI preflight được chạy tuần tự theo thứ tự TASK 4–7, ghi cert.json ở từng mode/tier và status BLOCKED trước khi mở Chrome. Những FAIL ở các dòng tổng kết nghĩa là **chưa chứng nhận**, không phải số đo GPU cho thấy vượt ngưỡng.

| Stage | Bằng chứng lượt này | Còn thiếu |
| --- | --- | --- |
| Perf T1/T2M/T3 | Preflight từ chối thiếu S/receipt | Cây A/B dùng chung S, Metal/lease, tám remote thật, fresh boots, ≥400s, ABBA×5×3 view, perf.csv |
| Anim T3/T1 | Preflight bị chặn | 8×8 clip input thật, joints/frame, hai loại ghế, sheet 24 pha/front+side, 16 GLB offline tại S |
| Drape T3/T1 | Preflight bị chặn; Q2 báo DRAPE_FAIL lịch sử | Stretch/penetration của byte cuối; receipt body-only nếu thay thế |
| Wear T3/T1 | Preflight bị chặn | Local/remote toàn bản đồ, cưỡi xe, 40m/instanced, T3 scope L/R và crop 2× |
| Diag A/B và tour B | Chưa chạy vì thiếu cây tài sản S được chứng nhận | diagDelta, mọi shot tour được xem; không nhận ảnh dependency làm ảnh NQOE |
| waterbfs A/B | PASS: 5/5 tuyến tới được; log và PNG byte-identical | `waterbfs_A.txt`, `waterbfs_B.txt`, `waterbfs_comparison.json`; không thay các gate hình/GPU |

Không có PNG/sheet/perf.csv hợp lệ và không có bằng chứng “0 lỗi NQ” hay “T1 0 full requests” trên bộ cuối. Không mở Chrome thật hoặc giả SwiftShader để bù đầu vào thiếu; không suy arithmetic/mocked fixtures thành chứng nhận GPU. Thời gian chờ test slot không phải lý do NO-GO.

## A4 — hồi quy chọn lọc

Danh sách hồi quy nguyên văn A4 chạy ở nguồn cuối: **781 pass / 1 fail / 10 skip**, tổng 792 (`regression_final.tap`), timeout900s, preload/concurrency1. Failure duy nhất là `tests/pages/glb_parts.test.mjs:156`: 43 source-context findings và thiếu `docs/gfx/sampler_budget.json` trong build plan. Đối chứng BASE toàn file đạt9/fail1/skip0; **44 diagnostic khớp đúng thứ tự và giá trị**, `base_glb_parts.tap`, `glb_parts_comparison.json`. Đây là base/pre-existing, không sửa oracle hoặc scanner. Mười skip asset NQOD5 đã có từ dependency; 18 test mới không skip. Brand gate exit0 (`brand.log`).

Selector theo BASE ghim chọn70/1810, full=false; không full suite. Canonical primer và bản MAC_ATTACH cùng SHA256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Cả JSON selection và --run có deadline6000s (100 phút, ≥90 phút); --run thêm concurrency1. `TEST_SELECT_WAIT 341051 slot=3/6` là chờ suất bình thường. Lượt cuối nhận suất ngay (`TEST_SELECT_WAIT 1 slot=3/6`).

Lượt đầu: `TEST_SELECT pass=968 fail=15 files=69 ms=989516 skip=18`. Lượt cuối được chạy lại sau khi khóa source của hai tool và test (`source-freeze.json`), vì đã bổ sung kiểm pin JSON sai kiểu và served blob bị thay. `selection-final.json` vẫn70/1810, full=false; không dùng FULL fallback. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer, file này laptop CI sẽ chạy trên Linux; 70 file chọn nhưng69 file thực thi. Các test browser có sẵn do selector chọn đều chạy headless; không dùng kết quả của chúng để chứng nhận GPU NQO.

Lệnh cuối: `dl 6000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8f2a989c1b618695685b94a1c1a5320251f414dc --run --no-cache --concurrency 1`.

```text
TEST_SELECT pass=966 fail=17 files=69 ms=700391 skip=18
```

| File selector hỏng | Số ca | Đối chứng BASE ghim |
| --- | ---: | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python trên Darwin không có prctl |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc trong cleanup fixture |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor yêu cầu Linux /proc/prctl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Cùng assertion “real migration 220 startup must be held” và ba lỗi supervisor Linux |
| tests/pages/build_pages.test.mjs | 2 | Cùng source-context/missing include và build refusal trước exit2 của stub |
| tests/tools/tsport_test_select.test.mjs | 2 | Parser đòi job=-; cả worktree và BASE đều được nhận diện job=NQOE, rồi đọc slot từ null |
| tests/qa/nx265_d13_evidence.test.mjs | 2 | Một child Node giả lập bị ETIMEDOUT20s ở “missing GPU” và test cha bị tính fail; chạy riêng toàn file sau đó64/64 trên cả BASE và final |

`base_platform.tap`:15 pass/11 fail/0 skip. `base_pages_tsport.tap`:46 pass/4 fail/0 skip. `base-env-classification.json` so đủ tên/file/cause của15 ca nền. Hai fail NX265 được ghi riêng là timeout đã khép qua replay (`base_nx265.tap`, `final_nx265.tap`: mỗi file64 pass/0 fail/0 skip), **không gán base/env** vì không tái hiện ở BASE cô lập. Source của test và reporter không đổi; không sửa timeout/assertion. Không còn failure mới chưa phân loại hoặc chưa xử lý trong kiểm tra mã của lượt này.

Hai lượt setup BASE trước đó dùng TMPDIR chưa tạo nên không được tính đối chứng; giữ riêng `base_build_pages-setup-attempt.tap`, `base_tsport-setup-attempt.tap`, sau đó tạo thư mục và chạy lại đầy đủ. Test Pages chỉ dùng stub/dry-run, không gọi Wrangler thật hay tài khoản/deploy.

`tests/npcqbpin_publish.test.mjs` được task dẫn nhưng không có ở BASE: NPCQBpin3 đã rollback toàn bộ test/pin mới, như báo cáo dependency. Không tạo file ngoài WRITE_SET để giả chứng minh pin B. Node24 không báo lỗi cho literal không khớp file này trong lệnh A4 và vẫn chạy các file hiện có; **file publish đó chưa được chạy**, không tính nó là PASS.

## Findings / vướng gì, tính gì, cần quyết gì

- **NQOCQ2R / đầu vào publish:** `docs/NQOCQ2_REPORT.md:7` và `:64` ghi chưa có accepted root/receipt. Cần đúng manifest, PUBLISHED receipt, log publish/merge và S; tái hiện bằng `dl 180 node E/a0.mjs`, xem `pin.json`. Không tự publish tài sản trong NQOE.
- **NQOCQ2R / drape:** `docs/NQOCQ2_REPORT.md:120`–`:125` báo cn m/f và le nữ DRAPE_FAIL full/lite. Đây là finding dependency, chưa đo lại ở NQOE. Tác vụ dẫn quyết định cho phép dùng bộ Q2; chưa có tệp/log tại đây để gắn quyết định đó với SHA. Không suy thành body-only hoặc stretch/penetration đạt. Đo lại byte cuối; nếu chốt body-only phải có receipt mới.
- **NQOD4R:** chỉ tạo finding perf thực tế nếu remote lite/ABBA đo được vượt gate. Lượt này không có số đo để kết luận lỗi perf mới. Map-wide cần server ON và `NQ_LOOK_ENABLED=true`, do owner quyết khi thử/phát hành.
- D4 báo câu hỏi chính sách under-18 còn thuộc owner; không sửa endpoint, tuổi, dữ liệu hay server trong job này. Không tuyên bố đã được duyệt.
- Bộ thu native, clip sheets, probe T3, diag/tour và test live pin còn thiếu. Giữ NO-GO dù toàn bộ unit của verifier qua.

## Test oracles updated

Không có. Không đổi assertion ngoài WRITE_SET hoặc sửa scanner/build để làm text finding qua.

## Incidental

Không có. Không sửa census/registry fixture hoặc assertion nào ngoài WRITE_SET.

## A5 — phạm vi, rollback và cleanup

Mã sản phẩm không đổi; rollback pin là P0 và hiện đã ở P0. Commit gồm sáu tệp WRITE_SET trên nhánh riêng, thông điệp tiếng Việt và trailer yêu cầu. Không evidence thô vào Git, không sửa server/content/css, không push/deploy/release/install/download/API trả phí/child agent/đọc credential/auth home/sudo hoặc signal tiến trình job khác. Đã gỡ đúng base worktree do phiên này tạo trước commit; `E/cleanup.json` xác nhận, `E/self_review.md` ghi PASS/FAIL cho TASK và A0–A5. Không còn worktree đối chứng của NQOE.

Lượt waterbfs đầu A/B dùng mặc định `os.tmpdir()` cho `water_debug.png`, ngoài thư mục output riêng. Đây là sơ suất đường dẫn output của phiên này. Đã chạy lại cả hai với `HPW_DEBUG_DIR=E/water/a|b`; chỉ ảnh hai thư mục riêng được giữ làm bằng chứng. Không đọc/copy/xóa pathname tạm dùng chung vì không thể chứng minh nó còn thuộc phiên này.

I1e hỏng cleanup Linux sau khi test đã xóa PID-file tạm. Chỉ dừng đúng cặp fixture sâu nhất thuộc lệnh do phiên này khởi tạo; trước mỗi signal kiểm live ancestry về shell/controller của phiên, thời điểm sinh PID và cwd trong worktree NQOE/E. `i1e-cleanup.jsonl` giữ đủ cây và xác minh của sáu PID qua BASE và hai lượt selector. Không chọn PID bằng tên, command line, port hay base SHA; không signal tiến trình job khác. Các PID fixture đều đã thoát sau cleanup.

## NQOE (2026-11-14)

Quyết định cho phép hình ảnh không đủ để xác định commit tài sản. Kiểm byte manifest, receipt, parent, ancestry và toàn bộ diff trước khi đưa đường dẫn mới vào scanner; `published:false` chỉ là đối chứng dry. Verifier thuần và unit xanh chứng minh các ngưỡng được thực thi với dữ liệu đầu vào, không chứng minh outfit đang chạy trên Safari hay Metal. Báo BLOCKED rõ ở gate đầu vào và giữ nguyên pin an toàn.

STATUS: NO-GO: thiếu receipt/manifest Q2, log publish/merge và S; chưa pin/đăng ký hoặc chứng nhận native tám trang phục
