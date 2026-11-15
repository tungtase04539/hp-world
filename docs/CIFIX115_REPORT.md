# CIFIX115 — kiểm lại hồi quy NQOE3FFU

Base ghim: `f149054c69d00037de9f374526259c9c7db48eb6`; nhánh `mac/CIFIX115`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX115`; Mac native arm64, không có gate GPU mới.

## Kết quả trên base hiện tại

**Đã xanh trên `f149054c69d00037de9f374526259c9c7db48eb6`.** Trước chỉnh sửa, đúng lệnh CI dưới đây đạt **15 đạt / 0 hỏng / 0 skip**, exit 0 (`E/before-nqoe3f-lite.tap`). Chạy lại cuối việc vẫn **15/0/0**, exit 0 (`E/after-nqoe3f-lite.tap`). Cả bốn donor object đều có và cả bốn phép so sánh bảo vệ tam giác thực sự chạy; kết quả không dựa vào envSkip.

```sh
timeout 300s node --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs
```

Áp dụng bước 1 của CIFIX115: “Tệp nào đã xanh … không đụng”. Giữ nguyên byte test đích, mã chạy, bốn binary rebake và `ASSETS_SHA`; không tạo một thay đổi runtime khi lỗi không tái hiện. `E/scope-audit.json` đối chiếu 12 tệp bảo vệ với đúng base ghim. Đã đọc CLAUDE.md, KNOWLEDGE §5.8 và tư liệu MAC_ATTACH; không dùng ref noibo cục bộ làm base/diff.

## Nguyên nhân quan sát được và giới hạn bằng chứng

Attachment ghi **6/1/0** ở `8870591`: phép so sánh thuần dữ liệu không tìm thấy chữ ký của tam giác donor `nq_cn_female` số 0 trong lite. Chữ ký bao gồm POSITION, UV, NORMAL, JOINTS và WEIGHTS; lịch tải hay ưu tiên slot T3 không tham gia phép so sánh này.

`orig_spec.md:10`, Task 3 yêu cầu “re-bake lite from the full mesh with a hand/face protect mask and a clean 1024 px texture”. Giữ tam giác/skin/clip là đúng ý định đó; không có căn cứ đổi kỳ vọng sang chấp nhận mất tam giác, nới sai số hoặc bỏ assertion. Task 1 tại `:8` vẫn yêu cầu local được full ở T3 và tổng full template ≤4; các probe hiện hữu của cả chính sách tier, chia sẻ, eviction, pending loads và release đều đạt.

Sau merge thủ phạm, commit `9d8427390` (merge `2042d1ad8`, NQOE3FFUFU) đã tách kiểm tra hash/meshopt/PNG/skin/clip của bốn lite khỏi bốn phép so donor, đồng thời làm local role tường minh. Diff tới base ghim **không đổi** điều kiện bảo vệ, chữ ký tam giác, decoder, donor pin hoặc bốn binary lite. Vì vậy không gán cho follow-up này công sửa lỗi tam giác khi chưa có bằng chứng.

Đối chứng trực tiếp trong E:

| Đối chứng | Đạt/hỏng/skip | Ý nghĩa |
| --- | --- | --- |
| Callback asset nguyên bản từ `8870591`, đọc binary hiện có | **1/0/0** | Oracle lịch sử cũng xanh trên Mac với đúng rebake. |
| Cùng callback, ép dùng decoder WASM scalar | **1/0/0** | Cả hai đường scalar/SIMD trên Mac đều qua; không kết luận thay cho Linux. |
| Cùng callback, chỉ thay đầu vào lite bằng blob lite tại pin rel1 | **0/1/0**, exit 1 dự kiến | Tái tạo đúng `nq_cn_female: protected source triangle 0 and its skin/UV/normal must survive`. |

Lệnh: `timeout 300s node --test --test-concurrency=1 E/culprit-asset-oracle.test.mjs`; lượt scalar thêm `--import E/scalar-decoder.mjs`; đối chứng đầu vào chạy cùng cờ trên `E/published-lite-control.test.mjs`. Các script chỉ nằm trong E; callback gốc chỉ được đổi URL import để đọc module thật, còn đối chứng rel1 chỉ thay boundary đọc lite bằng `git show` offline.

`E/asset-history-proof.json` ghi SHA-256, schema accessors và chứng minh từng rebake trong cây trùng byte `8870591`, đồng thời khác blob lite tại `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Đây là biên xuất bản đã ghi trong docs/NQOE3F_REPORT.md:340, không phải bằng chứng CI lịch sử đã đọc nhầm asset. **Chưa xác định được byte đầu vào thực tế gây lỗi CI từ attachment; không gọi đối chứng này là nguyên nhân CI đã được chứng minh hoặc một lỗi runtime đã sửa.** Pin và biên xuất bản được giữ nguyên.

## Thay đổi giao nộp

- `tests/nq/cifix115_lite_oracle.test.mjs:1`: tự nạp register ở statement đầu; mọi module repo được import động sau đó, chạy được plain/preload.
- `:9`: AST lấy nguyên callback donor hiện hữu; chạy decoder GLB và `anatomyRegions` thật. Chỉ hai boundary đọc file/Git nhận fixture tự chứa, không cần donor/history/network và không có skip.
- `:26`: fixture chứa các vùng tay, hai dải mặt và panel áo nữ; POSITION/UV/NORMAL, joint/weight và indices được ghi thành GLB thật.
- `:87`: một ca dương; năm ca đổi riêng POSITION/UV/NORMAL/JOINTS/WEIGHTS; ba ca bỏ riêng tam giác tay/midface/robe; hai ca đổi tên clip hoặc thứ tự joint binding. Mọi ca âm phải bị assertion gốc từ chối, đúng thông báo bảo vệ hoặc hợp đồng clip/skin.
- `KNOWLEDGE.md:1`: ghi bẫy phân biệt rebake trong cây với lite ở pin, kết quả base xanh và giới hạn đối chứng.
- Báo cáo này và hai bản đồng nhất `E/CIFIX115_REPORT.md`, `E/docs/CIFIX115_REPORT.md`.

Chỉ ba tệp giao nộp. Không đổi runtime, asset, pin, checker, tools/ai hay assertion/test hiện hữu.

## Test oracles updated

**Không có.** Không đổi kỳ vọng, assertion, ngưỡng hoặc skip của test hiện hữu; không dùng ngoại lệ sửa oracle ngoài WRITE_SET. Test mới kiểm tính đầy đủ của chính assertion đang có.

## Kiểm thử trực tiếp

Các số theo thứ tự **đạt/hỏng/skip**. Mọi lệnh dài có timeout; mọi Git donor read dùng object local, không fetch/install.

```sh
timeout 300s node --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs tests/nq/cifix115_lite_oracle.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs tests/nq/cifix115_lite_oracle.test.mjs
timeout 300s node tools/check_assets.mjs
```

| Kiểm tra | Trước/sau | Evidence trong E |
| --- | --- | --- |
| Đúng lệnh CI đích | Trước **15/0/0**; sau **15/0/0** | `before-nqoe3f-lite.tap`, `after-nqoe3f-lite.tap` |
| Bốn tệp nghiệm thu gốc + regression mới | Plain **57/0/0**; preload **57/0/0** | `acceptance-final-{plain,preload}.tap` |
| Riêng regression cuối | Plain **11/0/0**; preload **11/0/0** | `regression-{plain,preload}.tap` |
| Cùng nguyên byte regression trong checkout base ghim | Plain **11/0/0**; preload **11/0/0** | `base-regression-{plain,preload}.tap`, `test-results.json` |
| Mutation oracle: chỉ bỏ assertion bảo vệ trong bản đọc E-only | **3/8/0**, exit 1 dự kiến | `oracle-negative.mjs`, `regression-oracle-negative.tap` |
| check_assets | Exit **0**, đủ 108 cặp full/lite tại pin không đổi | `check-assets.log` |

Các lệnh regression riêng dùng cùng `--test --test-concurrency=1` trên `tests/nq/cifix115_lite_oracle.test.mjs`, với/không `--import ./tests/net/register.mjs`. Mutation thêm `--import E/oracle-negative.mjs`; không ghi đè source oracle. Tám ca đỏ chứng minh test mới phát hiện bỏ kiểm geometry/UV/skin và các vùng bảo vệ, trong khi ca dương và hai kiểm clip/skin vẫn chạy bình thường.

**Không có fails-on-base dispatch.** Base đã xanh trước mọi thay đổi; cùng regression cuối cũng xanh trên checkout detached đúng base. Áp dụng ngoại lệ “đã xanh ⇒ không đụng” của bước 1, không tạo lỗi giả hoặc nhận đối chứng mutation/published-lite là regression đỏ trên base ghim. Artifact `test-results.json` ghi hash trùng nhau của regression candidate/base. Đây là giới hạn của yêu cầu fails-on-base trong một job mà test đích đã xanh, được báo rõ thay vì tuyên bố đạt một kiểm chứng không xảy ra.

## Regression selector

Preview và run đều dùng SHA ghim, timeout 95 phút; không full suite:

```sh
timeout 5700s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f149054c69d00037de9f374526259c9c7db48eb6 --json
timeout 5700s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f149054c69d00037de9f374526259c9c7db48eb6 --run --concurrency 2 --test-timeout 180000
```

Run được thực thi qua `E/run-selector.py`, giữ đúng argv trên, `TMPDIR=E/tmp` và preload cleanup E-only mô tả dưới đây. Evidence: `selector-plan.json`, `selector-plan.stderr`, `selector-run.stdout`, `selector-run.stderr`, `selector-run.exit`, `selector-command.json`. Preview: **changed=3, selected=81/1895, full=no**; nhận slot sau **2 ms**, slot 2/6. Selector tự ghi `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env, CI laptop chạy lại Linux; không sửa/quên chạy một test được yêu cầu.

Kết quả nguyên văn, exit **1**:

```text
TEST_SELECT_INFO base=f149054c69d00037de9f374526259c9c7db48eb6 changed=3 selected=81/1895 full=no graph_ms=1435 parsed=5380 reparsed=5380
TEST_SELECT pass=1094 fail=14 files=80 ms=579876 skip=18
```

| Nhóm | Tệp | Đạt | Hỏng | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root+net, register | 18 | 178 | 4 | 2 | 1 |
| v2, register | 13 | 154 | 7 | 0 | 0 |
| pages, plain | 22 | 237 | 1 | 0 | 0 |
| other, plain | 26 | 497 | 2 | 15 | 0 |
| server, plain | 1 | 28 | 0 | 0 | 0 |

Không có cancelled. Footer `skip=18` gồm 17 skip + một TODO hiện hữu; không gồm tệp Darwin quarantine. Cả **11/11** ca CIFIX115 đạt ngay trong selector. Chạy nguyên các test/mode được chọn; không tạo bộ lọc browser hay chạy full suite. Sáu tệp có lỗi được đối chứng dưới đây; không có lỗi mới của deliverable.

## Đối chứng lỗi selector và an toàn tiến trình

Checkout detached `E/pinned-base` ghim đúng SHA; chỉ liên kết dependency đã cài từ worktree, không cài/fetch. Lần dựng snapshot đầu với `--no-checkout` chưa có index/files, nên đối chứng base ban đầu lỗi setup; đã nạp HEAD/index, áp lại cùng sparse exclusion audit và xác nhận tracked status sạch trước các đối chứng hợp lệ. Log setup đầu lưu riêng trong `E/base-setup-failed/`, không tính là lỗi base/env.

`E/replay-pairs.py` chạy riêng từng tệp lỗi, giữ plain/register đúng nhóm selector, mỗi child timeout 240 giây, cặp tối đa hai child. Các wrapper `timeout 1500s python3 E/replay-pairs.py` chạy bốn tệp Linux dưới đây; hai wrapper `timeout 900s` chạy Pages và TSPORT riêng. JSON `base-tests_*.json`, `candidate-tests_*.json` và `replay-*.json` ghi argv/cwd/hash/case/error. `E/compare-failures.py` và `base-failure-comparison.json` xác nhận cùng source, counts, tên ca lỗi và diagnostic; chỉ chuẩn hóa đường dẫn checkout và timestamp/PID/thời gian lease của TSPORT. Log gốc không bị sửa.

| Tệp | Base đạt/hỏng/skip | Candidate | Phân loại |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | **2/4/0** | **2/4/0** | base/env: supervisor Python cần Linux `prctl`. |
| `tests/v2/nx07_migration_scope.test.mjs` | **1/2/0** | **1/2/0** | base/env: từ chối Darwin, cần `/proc` và subreaper. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | **2/4/0** | **2/4/0** | base/env: cùng supervisor refusal; ca startup chờ 35 giây rồi cùng lỗi assertion. |
| `tests/v2/i1e_activation.test.mjs` | **10/1/0** | **10/1/0** | base/env: cùng `ENOENT`, `scandir '/proc'`. |
| `tests/tools/tsport_test_select.test.mjs` | **14/2/0** | **14/2/0** | base/env: fixture đòi `job=-`, thực tế là `job=CIFIX115`; inherited `HPW_TEST_SEM_HELD=1` làm lease null. |
| `tests/pages/build_pages.test.mjs`, đúng ca lỗi qua name-pattern | **0/1/0** | **0/1/0** | base/pre-existing: `assets/art/cde/D_portrait_man_ga.webp`, actual 10650 byte ≠ expected 42648 tại test dòng 263. Không đổi asset/test. |

Đối chứng Pages chỉ chạy ca selector đã báo hỏng bằng `--test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi,'`; cả tệp đã chạy đầy đủ trong selector. Đối chứng TSPORT giữ `HPW_TEST_SEM_HELD=1` như selector, không bỏ biến ấy để đổi kết quả. Bốn tệp Linux lỗi tổng 11 ca, TSPORT hai và Pages một: khớp đủ **14** lỗi của footer. Không sửa các lỗi nền ngoài phạm vi.

Riêng I1e có fixture detached sống khi census Linux ném lỗi trên Mac. Preload E-only `i1e-error-cleanup.mjs` chỉ quan sát `uncaughtExceptionMonitor` của đúng worker I1e, không bắt/nuốt exception hoặc đổi test. Trước từng SIGTERM, nó kiểm lại PID/start identity, chuỗi ancestry còn tới chính shell của lần chạy và cwd thuộc worktree/E; chỉ signal từng PID đủ điều kiện. Không dùng kill nhóm, tên/port/base SHA. `i1e-cleanup.jsonl` giữ receipt đầy đủ của selector và hai đối chứng; `cleanup-identity-check.json` xác nhận **9 identity đã signal đều thoát**, không signal process ngoài cây job.

Không chạy full suite, push/deploy/release, restart server đang phục vụ, sudo, child agents, network fetch/install hoặc đọc auth homes/credentials. Các test selector có tên deploy/server dùng fixture/stub của chúng; không phải phát hành sản phẩm. Không có claim hình ảnh, perf hay GPU mới.

## Incidental

Không có; không sửa census/registry/count fixture ngoài ba tệp giao nộp.

Kiểm syntax của regression và `git diff --check` đạt. Test đích đã xanh trước job và vẫn xanh; regression mới cùng nghiệm thu liên quan đạt ở cả hai chế độ. Giữ nguyên runtime/asset/oracle hiện hữu theo bước 1. Giới hạn fails-on-base và CI lịch sử được nêu rõ ở trên; không tuyên bố đã sửa hay tái hiện một lỗi không xảy ra trên base Mac hiện tại. Commit trên nhánh riêng được ghi trong `E/COMMIT.txt`.

STATUS: GO
