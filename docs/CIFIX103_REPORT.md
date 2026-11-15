# CIFIX103 — hồi quy oracle RGCLEAN3j sau merge trường học

Base ghim: `3429b3f85713bef69d4329381a35f82af81fdac1`; nhánh `mac/CIFIX103`.
Code commit: `f6aa429e2506efab03cb62a948cd7b2ad1863471`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX103`.

## Nguyên nhân và phạm vi sửa

Đúng hai lệnh CI đã chạy trên base. `cifix70_nx83_inventory.test.mjs` đã xanh trên base ghim: 2 đạt / 0 hỏng / 0 skip, giữ nguyên. `rgclean3j_slice.test.mjs` hoàn tất 10 ca: 8 đạt / 2 hỏng / 0 skip. Không tái hiện SIGKILL trên Mac; không khẳng định nguyên nhân RAM của log Linux đã được chứng minh hoặc sửa. Các ca UBND T1/T3, cả hai ngôn ngữ, paint/buffer/cache/RNG, VM và đăng ký bảng đều đã đạt trước sửa.

Merge gốc RGCLEAN3j chỉ chuyển tên UBND cố định sang `contentText` và `signMaterial`, giữ kiểu vẽ và API. Test mới đóng băng cả trường học ngoài slice. Các merge sau chủ đích thay trường nhưng test vẫn đòi hash cũ và hai diagnostic đã dọn. Census còn cấm mọi hàng không có ở dispatch UBND, nên nhận refusal metadata độc lập của THCSNQ2 là lỗi của UBND. Đây là oracle sai ở cây hiện tại; không khôi phục sink thô hoặc mã trường cũ để làm test xanh.

Sửa chỉ ở test đích, regression mới, KNOWLEDGE và báo cáo. Mã chạy UBND, trường, UiText, checker/build/release, bảng JSON, baseline, asset/ASSETS_SHA, flags và tools/ai giữ nguyên byte. Không sửa CIFIX70, không thêm skip/allowlist, không đổi ngưỡng hay xóa ca.

## Sửa gì

- `tests/pages/rgclean3j_slice.test.mjs:82`: hai hash trường khớp đúng blob owner đã gộp; giữ hash kit và Trần Phú cùng mọi assertion bảng song ngữ.
- `tests/pages/rgclean3j_slice.test.mjs:127`: `sameCensus` đòi đúng một occurrence UBND ở nguồn lịch sử, trừ đúng occurrence đó rồi so **toàn bộ multiset chính xác**. Không bỏ tọa độ, lý do, duplicate hay diagnostic không thuộc slice.
- `tests/pages/rgclean3j_slice.test.mjs:134`: cả corpus lịch sử và hiện tại dùng hai child tuần tự có timeout 120000 ms; mỗi graph parser được nhả trước scan tiếp theo và các kiểm runtime. Child bỏ `NODE_TEST_CONTEXT`, tự nạp register và dùng checker/provider thật như parent.
- `tests/pages/rgclean3j_slice.test.mjs:212`: so cây hiện tại với nguồn UBND gzip bất biến SHA-256 `61c60fb4fe56ce47205c2585149efa6a7892b64e9e9670cd4793dba78a617760` trên cùng sibling/shipped corpus; không dùng candidate UBND làm expected.
- `tests/pages/rgclean3j_slice.test.mjs:279`: hai input campus đã đăng ký phải tiếp tục không có diagnostic.
- `tests/pages/cifix103_rgclean3j_oracle.test.mjs:1`: regression Node tự nạp register ở statement đầu tiên; parse và thực thi chính callback census/guard nguồn của test đích. Kiểm giữ refusal sibling, duplicate, thiếu/thừa/đổi/dịch hàng, witness UBND thiếu/trùng, bốn hash và tái nhập từng campus finding.
- `KNOWLEDGE.md:1`: ghi bẫy snapshot dispatch, cách kiểm delta sở hữu và phạm vi chứng cứ SIGKILL.

## Test oracles updated

Chỉ đổi oracle của test đích `tests/pages/rgclean3j_slice.test.mjs`, theo ngoại lệ mục 3 của CIFIX103. Bằng chứng gốc: `MAC_ATTACH/orig_spec.md`, TASK “Preserve k.sign's legacy public API, fixed bilingual sign, geometry/buffers/flags/poles/cache/RNG” và A1 “exactly 1 owned source removals and ZERO new rows”. Các ca runtime/restore/VM/brand/i18n và nguồn UBND lịch sử giữ nguyên. `culprit.diff` xác nhận đúng thay đổi title/subtitle này.

| Vị trí base → mới | Trước → sau | Quyết định và chứng minh |
| --- | --- | --- |
| `:82` → `:83` | Hash school kit `929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d` → `794826a93d3c594accd74447854a6d26f0597a2a1ce2c579d0efe02478ae3ace` | `docs/RGCLEAN3hF_REPORT.md:14`: APPROACH cho phép gọi cùng `signMaterial` đã được checker chấp nhận; `:22` ghi hai occurrence sở hữu cần xóa. Nguồn hiện tại bằng nguyên byte blob `2757dcbaabaab22aa0a61a49808471fc900ece51:js/lm/school_kit.js`. |
| `:83` → `:84` | Hash THCS Ngô Quyền `e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a` → `2386e42d55cc6d31cdf29f9e8483e6969df263927001dc9338245349f9442d08` | `docs/THCSNQ2_REPORT.md:3` mô tả thay cổng/frontage; `:33` yêu cầu metadata deterministic và `:35` ghi tên chính thức qua bảng UiText. Nguồn hiện tại bằng nguyên byte blob `ae657d60b18cec68c370cc7f199ac144a89af736:js/lm/thcsnq.js`. Đây là candidate opt-in đã gộp, không chứng nhận release hay xóa refusal của nó. |
| `:192` → `:212` | Tập con dispatch lịch sử, tối đa 36 hàng → toàn bộ multiset của cùng sibling và UBND lịch sử trừ đúng 1 occurrence | Điều kiện delta một hàng đúng ý định A1 của RGCLEAN3j; mẫu so self-relative cũng được dùng ở `tests/pages/rgclean3h_slice.test.mjs:116`. Refusal sibling tồn tại ở cả hai phía phải còn nguyên. Các đối chứng bắt cả mất hàng, điều comparator tập con cũ chưa bắt. |
| `:259` → `:279` | Hai diagnostic `school_kit.js:175:23`, `175:38` → `[]` | RGCLEAN3hF chủ đích xóa đúng hai hàng này qua registered title/subtitle; yêu cầu giữ chúng sẽ bắt khôi phục lỗi đã được owner dọn. Mỗi hàng tái nhập riêng đều bị regression từ chối. |

Hash đầy đủ và equality với blob owner: `E/sibling-source-proof.json`. Không dựa vào stale local noibo, không sửa checker/manifest/baseline để hợp thức hóa metadata THCSNQ2.

## Test trước/sau

Mọi lệnh chạy từ worktree CIFIX103, có timeout; không chạy full suite. Bảng dùng T = `tests/pages/rgclean3j_slice.test.mjs`, R = `tests/pages/cifix103_rgclean3j_oracle.test.mjs` để dễ đọc.

| Lệnh | Trước đạt/hỏng/skip; exit | Sau đạt/hỏng/skip; exit | Evidence |
| --- | --- | --- | --- |
| `timeout -k 5s 900s node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` | 2/0/0; 0 | Giữ nguyên vì đã xanh | `before-cifix70.tap` |
| `timeout -k 5s 900s node --test --test-concurrency=1 T` | 8/2/0; 1 | 10/0/0; 0 | `before-rgclean3j.tap`, `final-exact-rgclean3j.tap` |
| `timeout -k 5s 120s node --test --test-concurrency=1 R` | 0/3/0; 1 trên checkout base ghim | 3/0/0; 0 | `pinned-base-new-regression-plain.tap`, `final-new-regression-plain.tap` |
| Cùng R với `--import ./tests/net/register.mjs` | 0/3/0; 1 trên checkout base ghim | 3/0/0; 0 (trong nhóm 18 ca) | `pinned-base-new-regression-preload.tap`, `final-owned-preload.tap` |

Regression cuối cùng được chép nguyên byte vào `E/pinned-base`, checkout độc lập đúng SHA `3429b3f85713bef69d4329381a35f82af81fdac1`. Git metadata nằm riêng trong E, object chỉ đọc qua alternate local, dependency preinstalled được link từ worktree; không fetch/install. HEAD và tracked status được xác minh trước overlay (`pinned-base-proof.json`); overlay mới là duy nhất và test đích giữ hash base `e1cb5080787f48b26c5d1cd1e09298523058891ea2c30b6a4734dd8acadac11e`. Cả plain/preload đỏ 0/3/0 vì assertion census/hash, không phải import/setup (`pinned-base-regression-proof.json`). Lượt read-view ban đầu cũng đỏ giống vậy; bằng chứng checkout ghim là chứng cứ base chính.

Kết quả cuối với `--import ./tests/net/register.mjs --test --test-concurrency=1 T R tests/lm/nx122_ubnd.test.mjs`: **18/0/0**, exit 0 (`final-owned-preload.tap`). R và NX122 chạy plain riêng: **8/0/0**, exit 0 (`final-owned-plain.tap`). Lượt focused có thêm `tests/pages/rg4b_renames.test.mjs tests/a10_lm_night.test.mjs`: **29/2/0**, exit 1 (`after-focused-preload.tap`); chỉ hai lỗi ngoài thay đổi. Replay hai tệp đó trên base và candidate đều **11/2/0**, payload assertion/actual/expected giống hệt (`focused-base-comparison.json`). A10 là snapshot số thực arm64; RG4b gặp cùng refusal metadata THCSNQ2. Không sửa hai test này.

Witness checker thật trên **1.066** nguồn ở cả hai phía có **6 → 5 total**, **5 → 4 source-context**: trừ duy nhất `js/lm/ubnd.js:204:37: source-context: Non-string sign input`, **0 hàng thêm**. Cả bốn occurrence facade (gồm hai bản `1207:26`) và refusal metadata THCSNQ2 được giữ nguyên. `census-{legacy,current}.json` lưu toàn bộ đường dẫn/hàng; `census-comparison.json` so exact multiset. Không biến refusal THCSNQ2 thành kết quả release xanh.

Kiểm tài nguyên exact plain command ở byte cuối: 10/0/0, exit 0, 52,80 giây; tổng RSS đỉnh toàn cây riêng **3.369.488 KiB ≈ 3,21 GiB** (`final-resource-tree.json`). Witness trước khi cô lập cả hai scan báo max RSS từng process 3.116.253.184 byte (`final-resource-rgclean3j.stats`). Hai số là hai đại lượng khác nhau, không dùng làm tuyên bố giảm RAM định lượng hay chứng nhận nguyên nhân SIGKILL Linux. Child census luôn được đóng trước scan/runtime kế tiếp; không giữ đồng thời hai full graph trong parent.

## Regression selector

Lệnh cuối trên byte code đã commit:

```sh
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3429b3f85713bef69d4329381a35f82af81fdac1 --run --no-cache --concurrency 2 --test-timeout 180000
```

```text
TEST_SELECT_INFO base=3429b3f85713bef69d4329381a35f82af81fdac1 changed=4 selected=79/1873 full=no graph_ms=1888 parsed=5351 reparsed=5351
TEST_SELECT pass=1063 fail=37 files=78 ms=843097 skip=18
```

Exit 1. Selector chờ suất đủ 20 phút rồi fail-open theo chính tool; `TEST_SELECT_WAIT_OVERFLOW 1200007 slots=5/6`. Không coi thời gian chờ là lỗi. Một tệp `tests/fix2fu_watchdog.test.mjs` bị quarantine Darwin đã có (`TEST_SELECT_DARWIN_SKIP`, base/env); 78/79 tệp được chạy. Full=false, không full fallback và không chạy full suite. Hai test thay đổi/thêm mới đạt đủ 13 ca trong chính selector.

Selector giữ nguyên mode: root/net/v2 có register; pages/other chạy plain; server chạy từ server/. NX125/NX142 được chọn ở mode Node mặc định, không có `--gpu`; không có kết quả native GPU hay browser mới nào được tuyên bố. Test build/deploy hiện có dùng `stub_wrangler.mjs` và `--dry-run` (`tests/pages/build_pages.test.mjs:449`), không đăng nhập, đọc tài khoản hay deploy thật.

Các tệp đỏ được replay riêng, không chạy thêm toàn bộ selection trên base. Lệnh mỗi tệp: `node [--import ./tests/net/register.mjs cho root/net/v2] --test --test-concurrency=2 --test-timeout=180000 --test-reporter=E/case-reporter.mjs FILE`, từ checkout `E/pinned-base` và worktree candidate; mỗi process timeout 900 giây, wrapper 300/1800/2400 giây tùy nhóm. `E/replay-pinned-base.py`, `E/replay-pinned-i1e.py` và các `*.meta.json` lưu argv/cwd/exit/thời lượng đầy đủ. Các lượt read-view trước đó chỉ là kiểm phụ, không thay chứng cứ checkout ghim.

| Tệp dưới tests/ | Base đạt/hỏng/skip | Candidate đạt/hỏng/skip | Phân loại |
| --- | --- | --- | --- |
| `nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env: Darwin không có libc prctl |
| `v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env: scandir /proc ENOENT |
| `v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env: supervisor chỉ hỗ trợ Linux |
| `v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env: supervisor Linux và không có startup witness |
| `lm/nx142_wave3_register.test.mjs` | 9/15/0 | 9/15/0 | base/inherited: snapshot registry chưa có hoanbien |
| `pages/build_pages.test.mjs` | 32/2/0 | 32/2/0 | base/inherited: facade + metadata/tệp content THCS bị release từ chối |
| `pages/rgclean3b_slice.test.mjs` | 9/2/0 | 9/2/0 | base/inherited: count 4≠33; c189e81c chưa có cifix93_baseline.mjs |
| `pages/rgclean3c_slice.test.mjs` | 5/1/0 | 5/1/0 | base/inherited: count 5≠4 |
| `pages/rgclean3e_slice.test.mjs` | 9/1/0 | 9/1/0 | base/inherited: refusal metadata THCSNQ2 |
| `pages/rgclean3h_slice.test.mjs` | 6/1/0 | 6/1/0 | base/inherited: VM cắt build THCS mới thiếu G1 |
| `pages/rgclean3i_slice.test.mjs` | 8/1/0 | 8/1/0 | base/inherited: refusal metadata THCSNQ2 |
| `pages/rgclean3l_slice.test.mjs` | 8/1/0 | 8/1/0 | base/inherited: refusal metadata THCSNQ2 |
| `pages/rgclean3n_slice.test.mjs` | 9/2/0 | 9/2/0 | base/inherited: refusal metadata THCSNQ2 ở hai project |

Toàn bộ **147 ca của 13 tệp đỏ** khớp: base và candidate đều **110/37/0**, exit 1 từng tệp. `selector-replay-verdict.json` đối chiếu mọi case và summary, toàn bộ error/cause/assertion/actual/expected; chỉ bỏ duration, map đúng prefix checkout, chuẩn hóa PID của process-error ở RGCLEAN3b/RGCLEAN3h. Không chuẩn hóa lý do, tọa độ, duplicate hay giá trị assertion; raw log giữ nguyên. **Cả 37 ca hỏng của selector đều tồn tại trên base**, gồm 11 base/env và 26 base/inherited; không có lỗi mới của deliverable. Preview sau báo cáo vẫn đúng 79 tệp, không thêm/bớt coverage (`selector-final-coverage-check.json`). Raw selector: `selector-run.stdout`, `selector-run.stderr`, `selector-run.exit`; danh sách đỏ: `selector-failed-files.json`.

17 ca skip đã có gồm 2 input-gated, 8 thiếu Python/Pillow và 7 thiếu GLTFPACK attachment; reporter gộp thêm 1 todo của root thành skip=18. `selector-skip-lines.txt` giữ lý do. Không thêm/sửa skip; cả T và R có 0 skip.

Fixture I1e hỏng trên Darwin còn giữ interval child. Chỉ sau khi assertion đã hỏng mới dọn hai PID fixture, leaf trước parent; mỗi lần signal xác minh mới start identity, ancestry tới shell chính phiên đó và cwd trong CIFIX103/E. Không signal test worker/selector, không đổi kết quả assertion. Receipt: `selector-owned-i1e-cleanup.json`, `i1e-replay-cleanup.json`, `pinned-i1e-replay-cleanup.json`; các PID đó đã đóng. Lần dựng checkout evidence đầu thiếu link dependency server nên ca âm NX07 có lỗi setup phụ; giữ riêng `initial-incomplete-base-*`, bổ sung link preinstalled và replay lại đủ 1/2/0, không dùng lượt setup đó để kết luận base. Không install/fetch.

## Git metadata của worktree trên host chung

Trong lúc selector còn chờ slot, common `core.worktree` bị đổi sang một checkout job khác; lệnh add bị từ chối pathspec, chưa có staged change hay commit sai. Chỉ pin `core.worktree` ở **config.worktree riêng của CIFIX103** (extensions.worktreeConfig đã bật), rồi khôi phục 12.441 bit skip-worktree của các path `audit/` vốn bị sparse pattern riêng `!/audit/` loại và đang không tồn tại. Không checkout/reset/delete dữ liệu hay sửa common config. Index trước repair được lưu riêng; `own-git-metadata-repair.json` chứng minh scope, không staged change trước repair và bốn path đúng sau repair. Mã/test và graph selection không đổi; selector chưa bắt đầu chạy test trong giai đoạn này. Không signal process hay restart selector.

## Incidental và xác minh phạm vi

Không có incidental edit. Final diff chỉ có 4 path đã nêu; 18 pin runtime/checker/content/asset/flag và CIFIX70 nguyên byte base. Toàn bộ phần KNOWLEDGE cũ còn nguyên byte; frozen dispatch/runtime fixtures và hai test JS giữ đúng byte đã chạy (`scope-audit.json`, `final-precommit-scope-audit.json`, `code-freeze.json`). Syntax hai test và `git diff --check` đều exit 0. Báo cáo repo và `E/CIFIX103_REPORT.md` giống từng byte. Code commit ở đầu báo cáo; HEAD cuối và clean status được ghi sau commit tại `E/final-git-state.json`.

Không push/deploy/release, install/fetch, child agent, đọc credentials/auth homes, sudo, giải phóng port hay can thiệp process job khác. Commit chỉ trên nhánh `mac/CIFIX103`. GO áp dụng cho deliverable CIFIX103 và các test sở hữu; các refusal release và ràng buộc Linux nêu trên vẫn được giữ nguyên cho CI noibo.

STATUS: GO
