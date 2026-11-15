# CIFIX118 — đầu vào của oracle lite NQ khi CI hydrate asset

Base ghim `8918d13a78b72236dfc75e01c774a026a4e5dd3e`; nhánh `mac/CIFIX118`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX118`.

## Nguyên nhân gốc

Đúng lệnh CI trên checkout Mac sạch đạt **15/0/0** trước sửa. Tuy nhiên, cả bốn SHA-256 actual trong attachment đều trùng chính xác blob lite rel1 ở `ASSETS_SHA=9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, khác bốn rebake đã commit vào source. `E/asset-input-proof.json` chứng minh đủ bốn cặp bằng Git local và SHA-256, không suy luận từ tên asset hay decoder.

Đặt chính bốn blob published ấy vào bản sao cô lập của test tại base, giữ nguyên runtime, test và donor, rồi chạy đúng `node --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs`: **7 đạt / 8 hỏng / 0 skip**. Cả bốn lỗi hash và bốn lỗi `protected source triangle 0` khớp attachment. Không sửa asset trong worktree. Bằng chứng: `E/before-ci-layout.tap`, `E/ci-layout-base`. Đã đọc `phaseD/noibo_ci.mjs:421`: runner checkout/clean cây volume, không có bước hydrate NQ tường minh ở đó. Attachment không có trace ghi file; chứng minh ở đây là byte CI actual đúng byte published, không khẳng định lệnh nào đã ghi chúng.

NQOE3FFU thêm bốn rebake vào cây source, nhưng oracle đọc cùng đường dẫn filesystem mà CI có thể hydrate từ asset pin. Nó đang áp hợp đồng rebake lên lite phát hành cũ. CIFIX115 chỉ replay predicate tam giác với fixture; không chạy qua bước chọn đầu vào nên không bắt được lỗi này. T3 slot policy không tham gia các phép so byte/triangle; không có lý do đổi mã gameplay hay asset/pin.

## Thay đổi và căn cứ sửa test

`orig_spec.md`, Task 3: **“re-bake lite from the full mesh with a hand/face protect mask and a clean 1024 px texture”**. `docs/NQOE3F_REPORT.md`, mục “Asset publication boundary” của NQOE3FFUFU, ghi rõ **“The four rebaked lite GLBs below are NOT on the rel1 asset branch”**, **“Players continue to receive the rel1 versions through the unchanged pin”**, và giao commit asset + bump pin cho RGBUILD2. Không được ép pin/asset phát hành thay đổi để chữa oracle source.

Native Mac xanh không có nghĩa lỗi CI đã được sửa: cùng source base với đúng byte published tái hiện đủ tám lỗi. Vì vậy đây không phải trường hợp một tệp đã được người khác sửa xanh; sửa boundary đọc đầu vào, giữ mọi kỳ vọng. Không lặp lại kết luận “đã xanh ⇒ chỉ thêm predicate test” của CIFIX115.

- `tests/nq/nqoe3f_lite.test.mjs:220`: thêm `readRebakedLite`. File đúng hash rebake vẫn được đọc trực tiếp, kể cả archive không có Git. Chỉ khi byte trên đĩa giống **nguyên byte** asset ở pin published, reader mới lấy blob cùng path từ **HEAD hiện tại** của code. Không dùng commit rebake lịch sử làm fallback; source mới sai/mất vẫn đỏ. Byte hỏng tùy ý trên đĩa vẫn đi vào assertion cũ và bị từ chối.
- Cùng tệp: hai điểm đọc lite (hash/schema và donor/triangle) cùng dùng reader. Toàn bộ SHA-256, 14.9k, meshopt, PNG1024, skin, tám clip, mask, từng chữ ký POSITION/UV/NORMAL/JOINTS/WEIGHTS, extras và so clip/bind gốc được giữ nguyên.
- `tests/nq/cifix115_lite_oracle.test.mjs:23`, `:85`: truyền fixture lite qua boundary reader mới; cả 11 ca/negative control giữ nguyên. Reader fixture kiểm cả tên asset và URL gốc.
- `tests/nq/cifix118_lite_source.test.mjs:1`, `:114`: regression tự nạp register đầu tiên, thực thi callback/assertion thật và reader thật bằng GLB + Git repo fixture tự chứa. Kiểm source sạch, overlay published, corruption, source hash/geometry drift, thiếu blob và archive. Không browser, network, production donor/history hay skip.
- `KNOWLEDGE.md`: ghi nguyên nhân và guard đầu vào, bốn dòng thêm.

## Test oracles updated

Không thay đổi giá trị kỳ vọng hoặc điều kiện assertion. Ngoại lệ “chính test sai” của CIFIX118 §3 áp dụng cho hai boundary đang đọc nhầm asset published làm rebake:

| Vị trí | Trước → sau | Bằng chứng |
| --- | --- | --- |
| `tests/nq/nqoe3f_lite.test.mjs:237` (base :222), callback hash/schema | `readFileSync(new URL(...))` → `readRebakedLite(name)`, chỉ chọn blob source với exact published overlay | Task 3 đòi kiểm rebake; NQOE3FFUFU ghi rõ chưa published. Bốn hash kỳ vọng giữ nguyên. |
| Cùng tệp `:269` (base :254), callback donor | `readGlb(readFileSync(new URL(...)))` → `readGlb(readRebakedLite(name))` | Cùng căn cứ; phải kiểm tam giác của rebake, không áp hợp đồng đó lên lite rel1 cũ. |
| `tests/nq/cifix115_lite_oracle.test.mjs:23`, `:85` | thêm tham số `readRebakedLite` vào replay, kiểm tên asset rồi gọi reader URL gốc và trả cùng lite fixture | Chỉ thích ứng boundary; URL assertion cũ vẫn chạy, 11 ca, mutation và diagnostic giữ nguyên. |

`E/oracle-scope-proof.json`: AST xác nhận nguyên văn cả **23 lời gọi assertion** của test đích giống base. Bốn binary, `js/assets.js` và `js/n1_character.js` cũng giống base. Bảng hash không đổi (published actual → expected rebake):

| Asset | Published rel1 | Rebake source |
| --- | --- | --- |
| nq_cn_female | `ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642` | `c5ec24de11ae88ab73f0a9c81793626d4b70fe70ea2def44e098cf3ef7440db6` |
| nq_cn_male | `1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6` | `35e5b09142857ccb6d80f20e712a2051bf33d51b97d643e51030b332926c3cf8` |
| nq_hsw_female | `da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e` | `974a5df947191cff034e2a093d2b33290ea9dfc8e13d351e979d2a03ecec227e` |
| nq_hsw_male | `e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40` | `999ea408c7296c6c5badf52956b3c34984ec34fa55f5b2063d410436f723d6ec` |

## Kiểm thử

Số liệu theo thứ tự đạt/hỏng/skip; mọi lệnh dài có timeout, temp fixture thuộc E/tmp. `E/test-results.json` ghi counts/hash log; `E/regression-source-proof.json` và `E/oracle-scope-proof.json` ghim byte source/test.

| Kiểm tra | Trước | Sau |
| --- | --- | --- |
| Đúng lệnh CI, checkout Mac sạch | **15/0/0** | **15/0/0** trong acceptance |
| Đúng lệnh CI, exact published overlay | **7/8/0** | **15/0/0** plain và preload |
| Regression mới, plain/preload trên source base ghim | **7/2/0** cả hai | **9/0/0** cả hai trong acceptance |
| Test đích + CIFIX115 + regression mới | — | **35/0/0** plain; toàn bộ 35 ca cũng đạt trong selector |
| Bốn acceptance gốc + hai regression | — | **66/0/0** preload; plain thêm E10 = **69/0/0** |
| check_assets | không đổi pin | Exit **0**, đủ mọi cặp; `E/check-assets.log` |

Lệnh trực tiếp (E là đường dẫn evidence ở đầu báo cáo):

```sh
timeout 300s node --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs
TMPDIR=E/tmp timeout 300s node --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs tests/nq/cifix115_lite_oracle.test.mjs tests/nq/cifix118_lite_source.test.mjs tests/e10_hermetic_census.test.mjs
TMPDIR=E/tmp timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqoe3f_lite.test.mjs tests/nq/nq14_tour.test.mjs tests/net/nqod1_costume.test.mjs tests/net/economy_review.test.mjs tests/nq/cifix115_lite_oracle.test.mjs tests/nq/cifix118_lite_source.test.mjs
timeout 300s node tools/check_assets.mjs
```

Lệnh đầu chạy trước sửa tại worktree; đúng lệnh đó chạy trước/sau tại hai cây `E/ci-layout-{base,candidate}`, sau thêm một lượt có preload. Đây là fixture layout chỉ thay bốn byte đầu vào published; `js/lib/tools` giữ cùng runtime và Git donor read offline. Nó tái hiện **đủ tám** diagnostic CI và sau sửa đạt đủ 15 ca, không dựa vào skip.

Regression mới chạy riêng bằng `TMPDIR=E/tmp timeout 300s node [--import ./tests/net/register.mjs] --test --test-concurrency=1 tests/nq/cifix118_lite_source.test.mjs`: trước sửa tại worktree, rồi cùng byte test cuối tại cả bản sao source base và checkout detached `E/pinned-base`. Plain/preload đều đỏ đúng **hai ERR_ASSERTION**: hash published ≠ rebake và protected triangle 0; không lỗi import. Cùng byte test sau sửa xanh. Log: `regression-before-{plain,preload}.tap`, `base-final-regression-{plain,preload}.tap`, `pinned-base-regression-{plain,preload}.tap`, `acceptance-{plain,preload}.tap`.

Negative controls vẫn bắt byte hỏng tùy ý, blob HEAD sai hash/geometry, thiếu blob và archive sai byte; archive sạch không cần Git. CIFIX115 vẫn bắt đủ năm mutation POSITION/UV/NORMAL/JOINTS/WEIGHTS, ba vùng bảo vệ mất tam giác và hai lỗi clip/skin.

Sau selector, fixture CIFIX115 được chốt để URL assertion gốc cũng luôn thực thi qua reader mới, ngoài kiểm tên asset. Chạy riêng lại đúng file cuối bằng `TMPDIR=E/tmp timeout 300s node [--import ./tests/net/register.mjs] --test --test-concurrency=1 tests/nq/cifix115_lite_oracle.test.mjs`: **11/0/0** cả hai mode (`cifix115-final-{plain,preload}.tap`). Tập chọn sau báo cáo cuối vẫn 98, không thêm/bớt tệp; không chạy lại toàn bộ selector khi chỉ chốt boundary fixture này.

## Regression selector

Lượt bắt buộc dùng đúng SHA ghim, timeout **5700 s (95 phút)**, qua `E/run-selector.py` để giữ argv/log và cleanup riêng:

```sh
timeout 5700s python3 E/run-selector.py
# argv trong wrapper:
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8918d13a78b72236dfc75e01c774a026a4e5dd3e --run --concurrency 2 --test-timeout 180000
```

Nguyên văn (`E/selector-run.{stdout,stderr,exit}`), exit **1**:

```text
TEST_SELECT_INFO base=8918d13a78b72236dfc75e01c774a026a4e5dd3e changed=6 selected=98/1901 full=no graph_ms=1462 parsed=5406 reparsed=5406
TEST_SELECT pass=1250 fail=24 files=97 ms=505864 skip=18
```

Nhận slot `TEST_SELECT_WAIT 1 slot=2/6`. Một tệp `tests/fix2fu_watchdog.test.mjs` có `TEST_SELECT_DARWIN_SKIP` do `/proc`/detached leak, là base/env; vì vậy 98 được chọn, 97 chạy. Footer skip=18 gồm 17 skip + một TODO hiện hữu. Không cancelled. Chạy nguyên các tệp/mode được chọn, không lọc browser; đường browser hiện hữu giữ launcher headless mặc định. Không có gate GPU mới và không chạy full suite; không cần SELECTOR_FULL_SKIPPED vì full=no. `selector-final-plan.json` ghi tập chọn.

| Nhóm | Tệp | Đạt | Hỏng | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root+net, register | 23 | 216 | 6 | 2 | 1 |
| v2, register | 13 | 154 | 7 | 0 | 0 |
| pages, plain | 22 | 229 | 9 | 0 | 0 |
| other, plain | 38 | 623 | 2 | 15 | 0 |
| server, plain | 1 | 28 | 0 | 0 | 0 |

## Đối chứng toàn bộ lỗi selector

Checkout detached `E/pinned-base` đúng SHA ghim, tracked status sạch; sparse chỉ loại audit, liên kết lại hai dependency đã cài, không fetch/install. `E/replay-failures.py` chạy tối đa hai child, timeout 240 s/child; wrapper `timeout 900s python3 E/replay-failures.py <files>` chạy ba nhóm: bốn tệp Linux; NX20+TSPORT; năm tệp Pages. Plain/register giữ đúng mode selector, `TMPDIR=E/tmp`, `HPW_TEST_SEM_HELD=1` giữ giống selector.

| Tệp | Base = candidate đạt/hỏng/skip | Lỗi giống nhau |
| --- | --- | --- |
| tests/nx20_hermetic_inputs.test.mjs | **24/2/0** | base/env arm64: child g5b và parent; deepEqual float `-0.7253087079993067` ≠ `-0.7253087079993069`. |
| tests/nx86_mackit_negative_fixture.test.mjs | **2/4/0** | base/env: Python `prctl`, dlsym symbol not found. |
| tests/v2/nx07_migration_scope.test.mjs | **1/2/0** | base/env: supervisor cần Linux `/proc`/prctl, từ chối Darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | **2/4/0** | base/env: cùng supervisor refusal và startup 220 không được giữ sau 35 s. |
| tests/v2/i1e_activation.test.mjs | **10/1/0** | base/env: ENOENT `scandir '/proc'`. |
| tests/tools/tsport_test_select.test.mjs | **14/2/0** | base/env: fixture đòi job=- nhưng TMPDIR thuộc CIFIX118; inherited HELD=1 cho lease null. |
| tests/pages/build_pages.test.mjs:263 | **0/1/0**, ca lỗi | base/pre-existing: portrait 10650 byte ≠ 42648. |
| tests/pages/cifix112_registered_school_oracles.test.mjs:61 | **0/2/0**, hai ca lỗi | base/pre-existing: child protected manifest guard thấy hash `1b0d9adf…` ≠ `3a7f4dbf…`, cả plain/preload; không phải vượt heap. |
| tests/pages/rgclean3b_slice.test.mjs:338 | **0/1/0**, ca lỗi | base/pre-existing: cùng hai hash manifest trên. |
| tests/pages/rgclean3h_slice.test.mjs:182 | **0/1/0**, ca lỗi | base/pre-existing: NQ_DEFAULT=true, oracle còn đòi false. |
| tests/pages/rgclean3m_slice.test.mjs:247 | **0/4/0**, bốn ca lỗi | base/pre-existing: cùng NQ_DEFAULT=true ≠ false ở committed/release × hai host. |

Năm tệp Pages đã chạy đầy đủ trong selector; đối chứng chỉ dùng `--test-name-pattern` cho đúng các ca đã lỗi, pattern/argv lưu trong từng `E/replay-tests_*.json`. Ba tệp v2 được đối chứng cuối có register đúng selector; lượt plain đầu lưu riêng `supplemental-plain-*`, không dùng làm bằng chứng duy nhất. Tất cả source test có SHA-256 trùng base/candidate. `E/compare-failures.py` xác nhận đủ **24 lỗi / 11 tệp** có cùng counts, tên ca, diagnostic và giá trị assertion; chỉ chuẩn hóa đường dẫn checkout, thời gian/PID/lease và đuôi async stack nội bộ Node. Mọi frame repo được giữ. Log thô không sửa; `E/base-failure-comparison.json` đối chiếu đủ tập `TEST_SELECT_FAILED`. Không sửa các oracle/feature ngoài nhiệm vụ.

Riêng fixture I1e ném lỗi `/proc` trước teardown trên Mac. Preload E-only quan sát `uncaughtExceptionMonitor`, không bắt/nuốt exception hay đổi TAP. Lượt selector đầu gặp race khi `ps` của chính snapshot đã thoát; ba fixture còn sống được dọn bằng đúng PID sau khi kiểm lại start identity, ancestry tới controller của session và cwd trong worktree/E. Observer được sửa để bỏ qua PID đã thoát; các lượt base/candidate plain/register dọn 12 identity khác. `manual-owned-cleanup.jsonl`, `replay-i1e-cleanup.jsonl`, `cleanup-identity-proof.json` xác nhận **cả 15 identity đã signal đều thoát**, không kill nhóm/tên/port và không signal job khác.

## Incidental

Một dòng registry trong `tests/e10_hermetic_census.test.mjs:28`: trước không có entry cho test đích; sau khai hợp đồng đọc Git offline có timeout cho reader mới. Scanner chỉ nhận static import env_gate trong khi nested test bắt buộc nạp register trước rồi dynamic import. Không đổi rule, assertion hay logic census; E10 đạt **3/0/0** trong acceptance và selector. Tổng một dòng incidental.

Không đổi asset, ASSETS_SHA, gameplay runtime, tools/ai, source-text checker hay package. Không push/deploy/release/restart, sudo, cài dependency, fetch network, child agent hoặc đọc auth home/credential.

Test đích từ layout lỗi CI **7/8/0 → 15/0/0**; regression cuối đỏ trên base rồi xanh cả hai mode; toàn bộ lỗi selector được đối chứng như trên. Syntax, `git diff --check` và audit asset/pin/runtime đạt. Sáu tệp giao nộp, commit trên nhánh riêng ghi ở `E/COMMIT.txt`. Bản báo cáo tại repo, `E/docs/CIFIX118_REPORT.md` và `E/CIFIX118_REPORT.md` có cùng nội dung.

STATUS: GO
