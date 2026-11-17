# STREETBAKE2 — báo cáo 17/11/2026

Kết quả: **NO-GO**. Lệnh bake Chromium bắt buộc trên BASE thất bại sau 8/48 entry với lỗi `Browser refresh did not accept the requested facts`. Đây là điều kiện STOP riêng của đặc tả, không phải lỗi thiếu nguồn và không phải GAP do full bake quá hạn. Không sửa sản phẩm, không chạy bake cuối hoặc full bake, không công bố plan set chưa hoàn tất.

## Cây mã và hợp đồng

- BASE ghim: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`; nhánh riêng `mac/STREETBAKE2`, ban đầu sạch và HEAD đúng BASE.
- SHA mã runtime cuối: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa` (runtime không đổi). SHA HEAD được dùng cho planBuild: `5364eb0afcc948cf8904324d8c28765b98dc57af`. SHA commit báo cáo bàn giao được ghi bằng `git rev-parse HEAD` trong `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/final-head.txt` sau commit cuối, tránh tự tham chiếu SHA của chính báo cáo.
- Đọc CLAUDE.md, các mục KNOWLEDGE về LTOVAL1/LTOVAL2, GBRb/GBRbF và primer. Năm REQUIRES đạt; Git xác nhận các commit LTOVAL1, CIFIX125 và LTOVAL2 là tổ tiên BASE; xem `contracts.log`.
- Không dùng ref noibo cục bộ. Không push/deploy/release/restart, không tác tử con, không đọc thông tin xác thực; Chromium chạy CPU với GPU và software rasterization bị tắt bởi baker.

## Capture và kiểm tra tái sử dụng

- Capture đính kèm: `/Users/macstudio/hp-world-work/macq/jobs/STREETBAKE2/incoming/inputs/jobs-out/GBRbF/mac/evidence/capture.json`.
- SHA-256 capture: `5affb94a16d28238c8cc1c80d839fd05319c1a480c250ca87db56d3b012ed156` — đúng giá trị bắt buộc.
- `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/capture-probe.json`: chỉ giữ session `tool === "probe"`, giữ schema/complete; SHA-256 `061f840a7ba34796dafd58f9bd597b0733b81217315136715b9c8069bc78e59b`.
- Capture full/probe có 3/1 session; số tác vụ deduplicate tương ứng 116/48.
- Step 0: `/Users/macstudio/hp-world-work/macq/street-plans` không tồn tại lúc kiểm tra; không có set để dùng lại. `prerequisites.json` lưu bằng chứng; không phát dòng STREETBAKE2_SKIP.

## A1 — bake BASE và finding phải dừng

Lệnh thực tế (`set -o pipefail`, `HPW_NO_DEPLOY=1`):

`timeout --signal=TERM --kill-after=5s 1800s node tools/gfx/street_bake.mjs --engine browser --workers 6 --profiles T3,T2M,T1 --capture "/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/capture-probe.json" --out "/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/plans-base"`

Bắt đầu 05:02:12 UTC, kết thúc 05:06:26 UTC; 254 giây, exit 1. Môi trường: macOS arm64, Node `v24.22.2`, Chromium `157.0.8103.79`, 6 worker CPU. Log `base-bake.log`, thời gian `base-bake-timing.txt`, kiểm hash độc lập `base-bake-summary.json`. Guard ở **tools/gfx/street_bake.mjs:165**, caller :147; owner **GBRbF / offline street baker**, commit nguồn `716127f54c29b68e43bac8fb8164ed20cf8014a4`. Đây là lỗi hợp đồng refresh/facts của baker với street owner; log hiện không chỉ ra đủ dữ liệu để kết luận task nào hay căn nguyên. Không suy lỗi Math.atan2, scheduler hoặc môi trường khi chưa có bằng chứng.

| Profile | Entry đã lưu | Byte gzip | Tổng ms tác vụ đã lưu | Min–max ms |
|---|---:|---:|---:|---:|
| T3 | 1 | 20027794 | 69665 | 69665–69665 |
| T2M | 1 | 13638189 | 91437 | 91437–91437 |
| T1 | 6 | 63972905 | 960848 | 95084–187247 |

Tám file đã lưu đều qua kiểm kích thước, gzip SHA-256 và decoded SHA-256. Manifest có `complete:false`, tổng 48, mới có 8 entry. `streetPlanManifestIssues(manifest, streetPlanIdentity(.)) = []` chỉ chứng minh các trường/identity hợp lệ; **không biến bộ chưa hoàn tất thành plan set hợp lệ để publish**. Thời gian trên là các tác vụ thành công trong một lượt thất bại, không phải thời gian hoàn tất mỗi profile.

## Nguồn còn thiếu — bằng chứng riêng, chưa áp dụng

Audit trực tiếp `streetPlanWorld('T3', origin)` và T1 trên cùng BASE đều ném `Undeclared world sources` tại tools/gfx/street_bake.mjs:86, cùng **60 đường dẫn**. Xem `base-world-source-audit.log`, `base-world-source-audit-t1.log`, `source-additions.json`. Nhánh bake browser không gọi audit Node này; không ghi sai rằng lệnh browser đã từ chối vì thiếu nguồn. Điều kiện STOP của lệnh browser được ưu tiên, nên không áp thay đổi vào STREET_PLAN_SOURCE_PATHS.

Guard đề xuất `tests/streetbake2_sources.test.mjs` đọc AST bao đóng tĩnh từ world/index/place/clearance, theo import map của index.html, gồm import phụ và re-export; JSON là nút lá. Nó kiểm **187 file**, phát hiện **18 nguồn** thiếu và đỏ đúng assertion ở cả plain/preload trên detached BASE. Cùng byte guard SHA-256 `6546806d129adbdca7f37daafccfa725c06883d7cccbd06674ae083b02ac645b` được giữ tại `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/streetbake2_sources.test.mjs.proposed` và `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/base/tests/streetbake2_sources.test.mjs`; log `sources-detached-base-{plain,preload}.log`. Không commit một test đang đỏ khi điều kiện STOP cấm tiếp tục sửa sản phẩm. Chưa có bằng chứng xanh sau sửa; gate hồi quy này còn thiếu.

Mỗi đường dẫn audit báo thiếu có nơi tham chiếu sau; đây là danh sách đề xuất, **không phải các file đã thêm**. `source-references.json` giữ toàn bộ 111 tham chiếu.

| Nguồn thiếu | Vì sao được đọc |
|---|---|
| `content/dot3q/npcs.json` | `js/world_labels.js:3`, import tĩnh |
| `content/lm/cvhkhu2_signs.json` | `js/lm/viettiep.js:5`, import tĩnh |
| `content/lm/thptnq_signs.json` | `js/lm/thptnq_detail.js:2`, import tĩnh |
| `content/nq/ceremony.json` | `js/world.js:21440`, dữ liệu dựng world |
| `content/schools/decor.json` | `js/world.js:21439`, dữ liệu dựng world |
| `content/schools/names.json` | `js/world.js:21438`, dữ liệu dựng world |
| `content/v2/npc_index.json` | `js/world_labels.js:4`, import tĩnh |
| `content/v2/ui/cell_labels.json` | `js/cellsink.js:27`, import tĩnh |
| `content/v2/ui/general_compound_labels.json` | `js/lm/general_compound.js:2`, import tĩnh |
| `content/v2/ui/landmark_labels.json` | `js/cellsink.js:28`, import tĩnh |
| `content/v2/ui/nametags.json` | `js/cellsink.js:29`, import tĩnh |
| `content/v2/ui/npc_labels.json` | `js/world_labels.js:2`, import tĩnh |
| `content/v2/ui/opera_banners.json` | `js/opera_banners.js:17`, import tĩnh |
| `content/v2/ui/post_office_labels.json` | `js/lm/buudien.js:18`, import tĩnh |
| `content/v2/ui/shop_sign_words.json` | `js/shopsign_atlas.js:4`, import tĩnh |
| `content/v2/ui/world_labels.json` | `js/world_labels.js:1`, import tĩnh |
| `js/gfx/caps.js` | `js/gfx/kits/runtime.js:31`, import động |
| `js/gfx/kits/fade.js` | `js/gfx/kits/runtime.js:31`, import động |
| `js/gfx/look.js` | `js/gfx/materials/library.js:10`, import tĩnh |
| `js/gfx/look_data.js` | `js/gfx/look.js:1`, import tĩnh |
| `js/gfx/sampler_budget.json` | `js/gfx/caps.js:3`, import tĩnh |
| `js/gfx/street/residency.js` | `js/gfx/street/index.js:17`, import tĩnh |
| `js/gfx/veg/tree_batch.js` | `js/gfx/veg/install.js:8`, import tĩnh |
| `js/lm/centralstrip.js` | `js/world.js:46`, import tĩnh |
| `js/lm/cvhkhu.js` | `js/lm/registry.js:36`, registry địa danh |
| `js/lm/cvhkhu_site.js` | `js/lm/index.js:20`, import tĩnh |
| `js/lm/hoanbien.js` | `js/lm/registry.js:12`, registry địa danh |
| `js/lm/hoanbien_materials.js` | `js/lm/hoanbien.js:3`, import tĩnh |
| `js/lm/hoanbien_site.js` | `js/lm/index.js:19`, import tĩnh |
| `js/lm/lachtray_exterior.js` | `js/lm/svd_lachtray.js:5`, import tĩnh |
| `js/lm/lachtray_materials.js` | `js/lm/svd_lachtray.js:6`, import tĩnh |
| `js/lm/lathe_profile.js` | `js/lm/nhahat.js:20`, import tĩnh |
| `js/lm/nhaken.js` | `js/lm/registry.js:34`, registry địa danh |
| `js/lm/nhaken_floor.js` | `js/lm/nhaken_materials.js:3`, import tĩnh |
| `js/lm/nhaken_materials.js` | `js/lm/nhaken.js:3`, import tĩnh |
| `js/lm/svd_lachtray.js` | `js/lm/registry.js:28`, registry địa danh |
| `js/lm/thptnq_campus.js` | `js/lm/thptnq.js:17`, import tĩnh |
| `js/lm/thptnq_campus_materials.js` | `js/lm/thptnq.js:18`, import tĩnh |
| `js/lm/thptnq_detail.js` | `js/lm/thptnq_campus.js:2`, import tĩnh |
| `js/lm/thptnq_geometry.js` | `js/lm/thptnq_campus.js:8`, import tĩnh |
| `js/lm/thptnq_mesh.js` | `js/lm/thptnq_campus.js:4`, import tĩnh |
| `js/lm/thptnq_plan.js` | `js/lm/thptnq_campus.js:5`, import tĩnh |
| `js/lm/thptnq_r1.js` | `js/lm/thptnq_campus.js:3`, import tĩnh |
| `js/lm/thptnq_r1_pose.js` | `js/lm/thptnq_r1.js:2`, import tĩnh |
| `js/lm/viettiep.js` | `js/lm/registry.js:35`, registry địa danh |
| `js/nq/shared/ceremony.js` | `js/world.js:21437`, import động |
| `js/schools/build.js` | `js/schools/index.js:4`, import tĩnh |
| `js/schools/data.js` | `js/world.js:4`, import tĩnh |
| `js/schools/decor.js` | `js/schools/index.js:8`, import tĩnh |
| `js/schools/flag.js` | `js/world.js:3`, import tĩnh |
| `js/schools/flags.js` | `js/schools/index.js:7`, import tĩnh |
| `js/schools/index.js` | `js/world.js:21436`, import động |
| `js/schools/plan.js` | `js/schools/build.js:2`, import tĩnh |
| `js/schools/signs.js` | `js/schools/index.js:6`, import tĩnh |
| `js/schools/styles.js` | `js/schools/build.js:3`, import tĩnh |
| `js/schools/tex.js` | `js/schools/build.js:4`, import tĩnh |
| `js/schools/window.js` | `js/schools/index.js:9`, import tĩnh |
| `js/shared/stand_zones.js` | `js/lm/svd_lachtray.js:3`, import tĩnh |
| `js/shared/ui_text.js` | `js/cellsink.js:30`, import tĩnh |
| `js/v2/flag.js` | `js/game_time.js:1`, import tĩnh |

## A2 — plan set cuối và publish

Identity cây hiện tại có 290 nguồn, id12 `3fa422321249`. Probe cuối 48 entry và full 116 entry không chạy sau STOP; không tạo thư mục publish hoặc IDENTITY.json. `plans-base` là bằng chứng lỗi, không phải set bàn giao. Không có lệnh resume được thực hiện hoặc đề nghị chạy trước khi owner xử lý finding refresh. Các giá trị GAP dưới đây biểu thị chưa có đầu ra, không phải ngoại lệ GO cho full bake hết 3600 giây.

STREET_PLANS: id12=3fa422321249 probe=GAP entries=0 full=GAP entries=0
STREET_SOURCES_ADDED: 0 none

## A3 — planBuild hai đích

Lệnh: `timeout --signal=TERM --kill-after=5s 1200s node /Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/plan-build.mjs /Users/macstudio/hp-world-work/jobs-out/STREETBAKE2/plan-build-final.json`; script gọi đúng `planBuild({repo:'.',commit:'HEAD'})` và thêm `targetProject:'phocang'` cho lượt thứ hai. Không tạo/deploy artifact. Bằng chứng `plan-build-final.json` (hoặc đối chứng ban đầu `plan-build-base.json` khi lượt cuối còn chạy).

| Đích | Số file | ms | errors |
|---|---:|---:|---|
| default | 4542 | 56688.934 | [] |
| phocang | 4542 | 57078.745 | [] |

## A4 — street tests và selector

Danh sách bắt buộc (12 tệp), chạy tuần tự bằng Node với timeout 1800 giây cho mỗi chế độ:

- `tests/gfx_gbre_world.test.mjs`
- `tests/gfx_street_data.test.mjs`
- `tests/gfx_street_flag.test.mjs`
- `tests/gfx_street_hook.test.mjs`
- `tests/gfx_street_parts.test.mjs`
- `tests/gfx_street_place.test.mjs`
- `tests/gfx_street_qa.test.mjs`
- `tests/gfx_gbg3_street.test.mjs`
- `tests/gfx_xb10ardy_street.test.mjs`
- `tests/gfx_xb5bpln_contract.test.mjs`
- `tests/gfx_xb5bpln_injection.test.mjs`
- `tests/ltoval1_track.test.mjs`

| Chế độ | Pass | Fail | Skip |
|---|---:|---:|---:|
| plain node --test | 57 | 2 | 0 |
| --import ./tests/net/register.mjs | 109 | 0 | 0 |

Logs: `street-plain.log`, `street-preload.log`, `street-status.txt`. Hai lỗi plain là thiếu package `three` ở gfx_xb10ardy_street (qua js/gfx/warmup.js) và gfx_xb5bpln_injection; chạy lại đúng hai file trên detached BASE cho cùng hai thông báo sau chuẩn hóa gốc checkout. Phân loại **base/env**, xem `street-classification.md`, `street-classification.json`, `street-base-plain-failures.log`. Không sửa loader/test kế thừa. Lượt preload đạt 109/109. Đây là test chức năng có sẵn, không chứng nhận GPU hoặc Gate B.

Selector dùng đúng BASE ghim. Bản host primer và bản MAC_ATTACH có cùng SHA-256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Mọi lệnh selector có timeout **5400 giây** theo TEST SLOT RULE (ghi đè ví dụ bound 180); không chạy full suite. Preview theo bốn file dự định ban đầu chọn 619/1991, nhưng không dùng preview đó làm kết quả cây bàn giao sau STOP. JSON cuối chọn 66/1990; FULL=false.

`timeout --signal=TERM --kill-after=5s 5400s node /Users/macstudio/hp-world-work/macq/jobs/STREETBAKE2/incoming/inputs/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json --no-cache`

`timeout --signal=TERM --kill-after=5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run`

TEST_SELECT pass=910 fail=4 files=65 ms=723001 skip=8

Selector logs/JSON: `selector-final.json`, `selector-final.log`, `selector-run.log`. Các dòng TEST_SELECT_DARWIN_SKIP được giữ nguyên là base/env, không coi là lỗi deliverable. Phân loại đỏ được bổ sung trong `selector-classification.md` nếu phát sinh; không suy lỗi kế thừa chỉ từ tên.

- `tests/v2/i1e_activation.test.mjs:153`, `I1e smoke timeout cleans a real detached grandchild before returning`: **base/env: macOS lacks /proc**. Thông báo và stack lỗi chính giống hệt sau chuẩn hóa đường dẫn. Xem `selector-classification.json`.
- `tests/pages/build_pages.test.mjs:175`, `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`: **base/env: pin provenance ảnh đã lệch trên BASE**. Cùng assertion assets/art/cde/D_portrait_man_ga.webp: 10650 !== 42648, cùng blob ảnh/provenance/test. Xem `selector-classification.json`.
- `tests/tools/tsport_test_select.test.mjs:136`, `F2: HPW_TEST_SLOTS=1 ⇒ waiter overflow sau wait max; holder SIGKILL ⇒ waiter lấy được trong < 5 s`: **base/env: fixture dưới jobs-out nhận jobId STREETBAKE2**. Cùng lỗi/oracle và dòng assertion; chỉ PID/timestamp/timing chẩn đoán khác: expected job=-; actual job=STREETBAKE2. Xem `selector-classification.json`.
- `tests/tools/tsport_test_select.test.mjs:157`, `F2: hai lượt giữ cùng lúc tuần tự hoá; override chỉnh nóng N; 1 suất dành cho găng`: **base/env: fixture dưới jobs-out nhận jobId STREETBAKE2**. Cùng lỗi/oracle và dòng assertion; chỉ PID/timestamp/timing chẩn đoán khác: Cannot read properties of null (reading 'slot'). Xem `selector-classification.json`.

Selector chọn 66 tệp, chạy 65 sau một quarantine Darwin; 8 skip trong footer được giữ nguyên. Đủ 4 ca đỏ trong 3 file có đối chứng BASE, không có lỗi selector chưa phân loại. Lượt này chờ 1.200.012 ms rồi primer phát TEST_SELECT_WAIT_OVERFLOW và chạy theo cơ chế fail-open có sẵn; tổng thời gian shell 05:11:52–05:43:57 UTC, thời gian test trong footer 723.001 ms. Không đổi giới hạn slot hoặc chế độ chạy.

Đối chứng I1e dùng `timeout 120s node --import ./tests/net/register.mjs --test --test-name-pattern 'I1e smoke timeout cleans a real detached grandchild before returning' tests/v2/i1e_activation.test.mjs`. Ca chính đã đỏ với ENOENT tại tools/qa/i1_boot_smoke.mjs:285/300 trước khi lượt BASE chạm outer deadline; exit 124 và file cancellation cũng được giữ nguyên, không gọi hai termination khác nhau là giống hệt. Helper không dọn được bốn Node fixture của chính hai lượt này trên Mac. Chỉ SIGTERM đúng các PID đã ghi nhận, sau xác minh ancestry/cwd; hai PID BASE bị reparent sau timeout còn được đối chiếu PID start time, lệnh và ancestry đã chụp trước timeout. `owned-fixture-process-audit.json`, `owned-fixture-cleanup.jsonl`, `owned-fixture-cleanup.json` ghi bằng chứng trước mỗi signal và xác nhận cả bốn đã thoát. Không sửa oracle/helper, không đổi lỗi cleanup thành PASS.

## A5 — phạm vi, brand và commit

Chỉ sửa `docs/STREETBAKE2_REPORT.md` và nối đúng 4 dòng cuối KNOWLEDGE.md. Runtime, planner, world, landuse và mảng STREET_PLAN_SOURCE_PATHS giữ nguyên. `git diff --stat d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`, trạng thái untracked, diff-check và so byte runtime được lưu trong `scope-final.log` / `final-checks.json`. Evidence E không commit.

Brand scan `timeout --signal=TERM --kill-after=5s 300s node tools/ci_brand_grep.mjs` trên đúng byte runtime bàn giao: **0 hit, 77 allowed, 0 stale; content 0 hit/59 file** (`brand-base.log`). Không có byte js/content thay đổi nên 0 finding mới.

## Ngoài WRITE_SET (cần thiết)

Không có.

## Incidental

Không có.

## Test oracles updated

Không có.

## Bàn giao và tự duyệt

E: `/Users/macstudio/hp-world-work/jobs-out/STREETBAKE2`. `self_review.md` ánh xạ từng gate sang lệnh và bằng chứng. Commit tiếng Việt trên nhánh riêng, trailer Co-Authored-By đúng yêu cầu. A1 có bằng chứng thất bại sản phẩm; A2 và bằng chứng hồi quy xanh sau sửa chưa đạt. Vì vậy không đủ điều kiện GO dù build/street tests có thể xanh.

STATUS: NO-GO: bake BASE lỗi Browser refresh did not accept the requested facts; chưa có probe plan set hợp lệ để publish
