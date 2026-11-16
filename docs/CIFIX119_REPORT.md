# CIFIX119 — oracle đèn sân sau tinh chỉnh cuối NQCAMPUS4M

## Kết quả và phạm vi

- Base ghim và HEAD lúc bắt đầu: `00baed9b88d69f541abf23464b90cc874381d3b1`; nhánh riêng `mac/CIFIX119`, worktree sạch lúc nhận việc.
- Đã tái hiện đúng lỗi CI của `tests/nqcampus4c_detail.test.mjs` ở cả T1/T3. Nguyên nhân là oracle sót sau tinh chỉnh ánh sáng có chủ đích, thuộc ngoại lệ sửa test của CIFIX119 §3.
- Chỉ sửa một assertion cũ, thêm regression Node và ghi kiến thức/báo cáo. Runtime, geometry, atlas, asset và ASSETS_SHA giữ nguyên byte trên base ghim; không push/deploy/install/fetch, không child agent.
- Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX119`. Báo cáo này được chép nguyên byte tới `E/CIFIX119_REPORT.md` khi hoàn tất.

## Nguyên nhân gốc

`culprit.diff` xác nhận merge `f580e59986a6411a9c7cb44f66ee86c076f966cd` đưa `lightCampusPaving()` vào `js/lm/thptnq_campus_materials.js:172`. Hàm đặt `emissive=[1.75,1.4,0.9]`, nhưng assertion tại `tests/nqcampus4c_detail.test.mjs:65` vẫn yêu cầu `0 < emissive.r <= 1.25`. Vì thế hai child T1/T3 đều hỏng duy nhất ca sân; sáu ca còn lại mỗi tier đều đạt. Đây không phải sai số float hoặc lỗi môi trường Mac.

Lịch sử Git làm rõ trình tự bên trong merge: `ffe06ac54` triển khai đèn sân; sau bản chốt texture `f22337c1f`, commit **`c7c0ec7b877cf719e1bb3b495560efdf5ff98cf4`** có tiêu đề **“NQCAMPUS4M: tăng độ sáng vệt đèn sân đêm T1 (~1,4×) và bán kính vệt”** đổi đúng hai dòng runtime, không cập nhật test:

| Thuộc tính | Trước tinh chỉnh cuối | Sau tinh chỉnh đã gộp |
|---|---|---|
| RGB emissive | `[1.25,1.0,0.65]` | `[1.75,1.4,0.9]` |
| Bán kính Q1–Q3 / T7 | `3.8 / 4.0 m` | `4.4 / 4.6 m` |
| Oracle 4C | `0 < r <= 1.25` | Bị bỏ sót, vẫn là khoảng cũ |

## Test oracles updated

Chỉ có **`tests/nqcampus4c_detail.test.mjs:65`** đổi kỳ vọng cũ:

```js
// Trước
assert.ok(paving.emissive.r>0&&paving.emissive.r<=1.25,'4M task 1b: visible globes and local pools use the existing night switch');
// Sau
assert.deepEqual(paving.emissive.toArray(),[1.75,1.4,.9],'4M task 1b: final night tuning from c7c0ec7b8 uses the existing night switch');
```

Bằng chứng cho ngoại lệ CIFIX119 §3:

1. Đặc tả gốc qua MAC_ATTACH, `orig_spec.md`, task **1b(a)**, yêu cầu: **“Make the lamp heads clearly glow at night and give the yard visible light pools around Q1–Q3 + the T7 string lights (existing day/night switch, no per-frame JS loops)”**; mục tiêu là D6, bục và dải đỏ đọc được ban đêm. Spec không đặt trần emissive `1.25`.
2. Commit `c7c0ec7b8` nêu rõ chủ đích tăng độ sáng và thay chính xác RGB/bán kính ở bảng trên, rồi được tích hợp vào merge thủ phạm `f580e59`, có trong base ghim hiện tại. Vì vậy `1.25` là giá trị thử trước tinh chỉnh, không phải giới hạn được spec yêu cầu. Không viện báo cáo B3 cũ để tuyên bố owner đã duyệt hình ảnh.
3. Kỳ vọng mới **ghim chính xác cả ba kênh**, không mở trần hoặc chấp nhận mọi mức sáng lớn hơn. Nó từ chối cả mức cũ, mức quá tối, mức quá sáng và drift từng kênh. Mọi assertion geometry, khoảng hở, map, số call, tuyến đi và đăng ký `facadeMats` cũ giữ nguyên.
4. Runtime giữ nguyên ánh sáng cuối đã tích hợp. Test integration hiện có vẫn đạt: map 256×256, bốn pool bám kế hoạch, diffuser UV/winding, không phát sáng ban ngày, hydrate material và sáu draw groups.

## Thay đổi

- `tests/nqcampus4c_detail.test.mjs:65`: thay khoảng đỏ cũ bằng RGB chính xác như trên.
- `tests/cifix119_campus_night_oracle.test.mjs:1`: tự nạp register ở statement đầu; repo modules chỉ import động sau đó. Hai child độc lập T1/T3 dựng layout production, AST lấy **toàn callback sân hiện có** để replay. Mỗi tier có control chấp nhận live material và **11 đối chứng hỏng**: RGB cũ, nền cũ, tắt emission, sáu drift ± từng kênh, sai map và mất đăng ký ngày/đêm. Mọi mutation chỉ trong bộ nhớ và được hoàn nguyên bằng `finally`.
- `KNOWLEDGE.md:1`: ghi bẫy tinh chỉnh cuối không đồng bộ oracle và cách kiểm chứng. `docs/CIFIX119_REPORT.md`: báo cáo này.

## Kiểm thử trước / sau

Các số dưới là số test top-level đúng như CI wrapper; tất cả đều không cancel/skip. Child detail có bảy ca/tier; child integration và regression có hai ca/tier.

| Lệnh / phạm vi | Trước: pass/fail/skip | Sau: pass/fail/skip | Log trong E |
|---|---:|---:|---|
| Lệnh CI chính xác, 4C detail T1/T3 | `0/2/0` | `2/0/0` | `before-nqcampus4c-detail.log`, `after-nqcampus4c-detail.log` |
| Child detail tổng hai tier | `12/2/0` | `14/0/0` | Cùng log detail |
| Integration 4M T1/T3 hiện có | `2/0/0` | `2/0/0` | `before-nqcampus4m-integration.log`, `after-nqcampus4m-integration.log` |
| Regression mới, plain | `0/2/0` | `2/0/0` | `regression-base-plain.log`, `regression-after-plain.log` |
| Regression mới, preload | `0/2/0` | `2/0/0` | `regression-base-preload.log`, `regression-after-preload.log` |

Lệnh đã chạy từ gốc worktree, mỗi lệnh có timeout 10 phút:

```sh
timeout 10m node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nqcampus4c_detail.test.mjs
timeout 10m node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nqcampus4m_integration.test.mjs
timeout 10m node --test tests/cifix119_campus_night_oracle.test.mjs
timeout 10m node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix119_campus_night_oracle.test.mjs
```

Hai lượt fails-on-base chạy khi HEAD còn là base ghim và **trước** mọi sửa đổi tệp tracked; chỉ tệp regression mới tồn tại. Cùng byte regression chạy lại sau sửa assertion. Cả hai lượt base hỏng đúng thông báo `4M task 1b: visible globes and local pools use the existing night switch`, không hỏng setup/import. Sau sửa, mỗi mode chạy đủ 11 đối chứng/tier.

Đây là kiểm Node hình học/material và oracle, không chứng nhận ảnh/perf GPU mới. Không cần render lại vì không sửa runtime hoặc tài sản.

## Regression selector

Selector chọn **82/1.915 tệp, `full=no`**, bỏ một tệp theo danh sách Darwin cung cấp, còn 81 tệp chạy. `TEST_SELECT_WAIT 2 slot=2/6` lấy suất bình thường; chờ suất không phải lý do NO-GO. Không chạy full suite; `SELECTOR_FULL_SKIPPED` không áp dụng.

Test trình duyệt được chọn `tests/e9_xq_labels.test.mjs` đã chạy **headless** theo helper sẵn có và đạt ca raster font với đủ 112 hàng. Đây là regression browser hiện có do selector yêu cầu; gate CIFIX119 mới vẫn chỉ dùng Node và không đưa ra claim GPU.

Lệnh nguyên bản đã chạy với timeout 100 phút nhưng mắc handle sau lỗi I1e `/proc` trên Mac. Log `test-select-initial-stalled.log` giữ nguyên, exit 143 khi dừng lượt này. Chỉ dừng các PID do chính lượt này tạo; trước **mỗi** signal đều kiểm ancestry tới shell timeout sở hữu log riêng, cwd nằm trong worktree và thời điểm khởi tạo PID. Receipt: `selector-stall-ownership.json`. Không signal tiến trình job khác.

Lượt hoàn tất dùng cùng selector/base và một preload chỉ trong E để thêm cờ Node chính thức `--test-force-exit` vào các child `--test`, giống cách NQCAMPUS4M đã chạy trên Mac. Helper không đổi tệp, selection, assertion, ngưỡng hoặc skip của test:

```sh
timeout 95m node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX119/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 00baed9b88d69f541abf23464b90cc874381d3b1 --run
```

Lượt selector hoàn tất, exit **1**; `test-select.log` giữ kết quả thật. `test-select-plan-final.json` ghi danh sách chọn cuối. Dòng tổng:

```text
TEST_SELECT_INFO base=00baed9b88d69f541abf23464b90cc874381d3b1 changed=4 selected=82/1915 full=no graph_ms=637 parsed=5447 reparsed=0
TEST_SELECT pass=1033 fail=14 files=81 ms=514551 skip=14
```

`fail=14` gồm **12 fail + 2 cancel**, trên sáu tệp, toàn bộ khớp đối chứng base dưới đây; `selector-classification.json` ghi đủ **14/14** case name/vị trí/log đối chứng, `unmatchedCases=[]`. Có 14 ca skip sẵn có (input opt-in, thiếu Pillow/gltfpack); không thêm skip. Bản sửa và regression mới đều đạt, không có lỗi mới của deliverable.

### Base/env

`E/base` lấy tệp nguyên bản bằng `git archive` từ đúng SHA ghim, có Git metadata độc lập/HEAD detached tại SHA đó; object store dùng read-only qua alternates. Chỉ `audit/` không đổi và dependencies đã cài được liên kết tới checkout. Không cài hay fetch. Lượt snapshot ban đầu thiếu vài root/Git metadata chỉ là chẩn đoán; **`base-env-supervisors-complete.log` sau khi hoàn thiện snapshot** mới là đối chứng đầy đủ: 26 ca, **15 pass / 11 fail / 0 skip / 0 cancel**.

```sh
# cwd: /Users/macstudio/hp-world-work/jobs-out/CIFIX119/base
timeout 10m node --import ./tests/net/register.mjs --test --test-force-exit --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

| Tệp / vị trí trên base | Số ca hỏng | Nguyên nhân giống candidate |
|---|---:|---|
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` | 4 | Supervisor Linux/prctl không hoạt động trên Darwin |
| `tests/v2/i1e_activation.test.mjs:153` | 1 | `ENOENT: scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | 2 | `NX75 supervisor requires Linux ... /proc ... prctl ... Python 3` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | 4 | Cùng startup không được giữ / supervisor Linux bị từ chối |
| `tests/pages/build_pages.test.mjs:175` (assertion tại dòng 263) | 1 | `assets/art/cde/D_portrait_man_ga.webp`: `10650 !== 42648`, cùng lỗi trên base |
| `tests/pages/rgclean3g_slice.test.mjs:193,243` | 2 cancel | Cùng `Promise resolution is still pending but the event loop has already resolved` |
| `tests/fix2fu_watchdog.test.mjs` | Darwin skip | `TEST_SELECT_DARWIN_SKIP`, laptop CI chạy lại trên Linux |

Đối chứng Pages riêng trên `E/base`: `timeout 15m node --test --test-force-exit --test-name-pattern='^kế hoạch dựng từ HEAD:' tests/pages/build_pages.test.mjs` → **1 pass / 1 fail / 0 skip**, log `base-env-build-pages.log`; regex khớp cả ca payload và ca chép bin nên vẫn kiểm đủ assertion của cả hai ca ấy.

Đối chứng RGCLEAN3g trên `E/base`: `timeout 15m node --test --test-force-exit tests/pages/rgclean3g_slice.test.mjs` → **4 pass / 0 fail / 2 cancel / 0 skip**, log `base-env-rgclean3g.log`, hai case name và thông báo hủy khớp candidate.

Các lỗi base/env không phải deliverable CIFIX119; không sửa test/runtime của chúng.

## Incidental

Không có.

STATUS: GO
