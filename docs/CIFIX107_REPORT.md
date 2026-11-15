# CIFIX107 — sửa oracle đăng ký NX142 sau HOANBIENF

Ngày: 2026-11-15. Nhánh: `mac/CIFIX107`. Base duy nhất: `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`.
E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX107`.

## Nguyên nhân gốc và quyết định

Tái hiện đúng lệnh CI trên base ghim: `tests/lm/nx142_wave3_register.test.mjs` có 24 test, 9 đạt / 15 hỏng / 0 skip. Mọi lỗi activation dừng tại inventory assertion do actual thêm `hoanbien`. Không phải lỗi loader hay môi trường của tệp CI này.

`culprit.diff:624-635` cho thấy merge `b43fb259f08e75624c0c6b56b0e64adbfb545c6e` thêm `hoanbien: 'hoanbien.js'` và allocation 14000/5000/6, cùng TARGETS ở `culprit.diff:613`. Nó cập nhật các oracle A11/NX142 budget/ben_nghieng nhưng bỏ sót hai oracle activation trong NX142 wave3.

Nguồn quyết định đã duyệt: MAC_ATTACH `orig_spec.md:85`, mục **2. Build**, khoản **2**:
> Register default module/budget/TARGETS; ... exactly once in default/all/only:hoanbien, zero in off/only:other.

Vì vậy runtime bật `hoanbien` mặc định/all là đúng yêu cầu. Áp dụng ngoại lệ test sai tại mục 3 của CIFIX107: sửa chính xác hai kỳ vọng ghim inventory cũ. Gỡ module hoặc chuyển nó sang opt-in sẽ vi phạm yêu cầu trên. Không cần sửa mã chạy.

## Thay đổi

- `tests/lm/nx142_wave3_register.test.mjs:237`: thêm đúng `hoanbien` đầu inventory độc lập, giữ nguyên OLD/KEYS/thứ tự còn lại.
- `tests/lm/nx142_wave3_register.test.mjs:244`: thêm đúng `hoanbien` vào tập active mặc định/all/dummy. Giữ deepEqual chính xác; không đổi logic assertion hoặc nhánh off/only/dummy/opt-in/freeze/hook/suppression.
- `tests/lm/cifix107_registry_oracle.test.mjs:1`: regression tự nạp register ở statement đầu và chỉ import động sau đó. Trích AST callback `flagsProbe` thật, giữ toàn bộ assertion; thay import boundary để chạy registry thật và các negative controls mà không sửa file production.
- `tests/lm/cifix107_registry_oracle.test.mjs:41`: chạy đủ 15 flag đang được tệp CI kiểm tra.
- `tests/lm/cifix107_registry_oracle.test.mjs:47`: 36 đối chứng thiếu/thừa registration, thiếu/trùng active, rò cả năm opt-in, off/only sai, đổi/tháo freeze opt-in, sai exhibition dummy. Mỗi nhóm kiểm baseline hợp lệ trước khi thử mutation để tránh false positive.
- `KNOWLEDGE.md:1`: ghi bài học oracle inventory sau merge module mới.

## Test oracles updated

| File:dòng hiện tại (base) | Kỳ vọng cũ → mới | Bằng chứng |
|---|---|---|
| `tests/lm/nx142_wave3_register.test.mjs:237` (base:236) | `[...OLD,...KEYS,'nhaken']` → `['hoanbien',...OLD,...KEYS,'nhaken']`; 21 → 22 registrations | `orig_spec.md:85` bắt buộc đăng ký module default; vị trí đầu đúng row được merge tại `culprit.diff:624-625` |
| `tests/lm/nx142_wave3_register.test.mjs:244` (base:243) | `OLD.concat('nhaken').sort()` → `OLD.concat('nhaken','hoanbien').sort()`; 16 → 17 active | Cùng quyết định tại `orig_spec.md:85`: exactly once ở default/all, không đưa năm opt-in vào mặc định |

15 ca CI dùng hai oracle trên: `default`, `all`, `off`, `dummy`, `only:ubnd,rap78,thcsnq,thcstp,bvviettiep,unknown`, `dummy:<key>` và `dummy2:<key>` cho từng key trong `{ubnd,rap78,thcsnq,thcstp,bvviettiep}`. Cả 15 cần inventory 22 thay vì 21. Chỉ 13 ca default/all/dummy cần active 17 thay vì 16; `off` vẫn `[]`, `only:` vẫn chính xác năm key. Không đổi kỳ vọng nào của 9 ca hook/suppression.

## Kiểm thử trước/sau

Mọi lệnh chạy từ worktree CIFIX107, không cài dependency, không network fetch. Các file bằng chứng mang đuôi `.tap` chứa output Node reporter mặc định (spec).

| Lệnh (timeout ngoài) | Trước: đạt/hỏng/skip, exit | Sau: đạt/hỏng/skip, exit | Bằng chứng E |
|---|---|---|---|
| `timeout 600 node --test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs` | 9/15/0, 1 | 24/0/0, 0 | `before-nx142.tap`, `after-nx142.tap` |
| `timeout 180 node --test --test-concurrency=1 tests/lm/cifix107_registry_oracle.test.mjs` | 0/20/0, 1 | 20/0/0, 0 | `before-regression-plain.tap`, `after-regression-plain.tap` |
| `timeout 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/cifix107_registry_oracle.test.mjs` | 0/20/0, 1 | 20/0/0, 0 | `before-regression-preload.tap`, `after-regression-preload.tap` |
| `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/hoanbien_geometry.test.mjs tests/hoanbien_integration.test.mjs tests/nx142_lm_budget.test.mjs tests/a11_lm_budget.test.mjs` | 35/0/0, 0 | 35/0/0, 0 | `before-area.tap`, `after-area.tap` |

Fails-on-base: regression mới đã tồn tại và được chạy cả plain/preload khi hai file tracked còn nguyên base; cả 20 ca đỏ đúng assertion `hoanbien` thiếu trong expected. Sau đúng hai cập nhật oracle, cùng regression xanh 20/20 ở cả hai chế độ. Runtime/geometry/budgets giữ nguyên; area tests bao gồm default/all/only:hoanbien/off/only:ga, worker/cache/fallback, T1/T3 và ngân sách.

## Selector

Lệnh preview: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json`.
Lệnh chạy: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --run`.

Preview: `full=false`, 80/1883 tệp; selector chờ slot 4 giây. Không chạy full suite.

Kết quả --run **exit 1**, nguyên văn:

```text
TEST_SELECT_INFO base=eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 changed=3 selected=80/1883 full=no graph_ms=592 parsed=5367 reparsed=0
TEST_SELECT pass=1040 fail=20 files=79 ms=672682 skip=18
```

Có một `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` theo quarantine của runner vì `/proc` và fixture detached (base/env, Linux CI chạy lại); 79 tệp thực chạy. 18 case skip/todo là quyết định sẵn có của các test được chọn. Hai tệp NX142/CIFIX107 đã sửa đều chạy đầy đủ và xanh; không thêm skip, threshold hoặc waiver vào test. Không chạy full suite hay tự bỏ selected browser test; lượt selector dùng đúng runner hiện có. Bản sửa không thực hiện một lượt browser/GPU riêng.

### Đối chiếu base/env và lỗi nền

Sau khi selector kết thúc, lưu bản sửa trong E/candidate cùng SHA-256 (`candidate-state.json`), phục hồi hai file tracked về Git blob base và gỡ tạm đúng regression mới. Xác nhận HEAD vẫn là base ghim, nhánh vẫn `mac/CIFIX107`, `git status --porcelain --untracked-files=all` rỗng cả trước và sau đối chiếu; xem `base-recheck-state.json`. Chạy lại riêng đủ 11 tệp bị selector báo lỗi trên worktree sạch, rồi phục hồi ba file bằng đúng byte/SHA-256 của candidate đã test. Không đổi nhánh, index hay file của job khác.

`base-comparison.json` đối chiếu đủ tên 20 ca và cùng assertion/lỗi cụ thể ở cả hai log: **identical=20, files=11, candidate_only=0**. Các lỗi Darwin dưới đây ghi **base/env** theo Mac rule; các snapshot/census/replay cũ cũng đã tồn tại trên base, ghi riêng nguyên nhân và không sửa ngoài phạm vi.

| Tệp | Base sạch đạt/hỏng/skip | Lỗi selector trùng base | Bằng chứng E |
|---|---|---|---|
| `tests/lm/nhaken2g_caps.test.mjs` | 0/2/0 (exit 1) | `one queued flame tree per school`: actual 1, expected 2 ở T1/T3; oracle cây cũ đã tồn tại trên base. | `base-nhaken2g_caps.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 (exit 1) | Darwin không có `prctl`: `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` (4 ca). | `base-nx86_mackit_negative_fixture.log` |
| `tests/pages/build_pages.test.mjs` | 33/1/0 (exit 1) | `AssertionError: js/net/session.js` trong kế hoạch dựng. | `base-build_pages.log` |
| `tests/pages/cifix102_school_metadata.test.mjs` | 2/1/0 (exit 1) | Đối chứng metadata: `0 !== 1`. | `base-cifix102_school_metadata.log` |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 3/1/0 (exit 1) | `exercise surviving diagnostics, including duplicate facade occurrences` vì census rỗng. | `base-cifix99_rgclean3g_oracle.log` |
| `tests/pages/rgclean3b_slice.test.mjs` | 9/2/0 (exit 1) | `0 !== 33`; pin `tools/pages_manifest.json` actual `f4d6f321...`, expected `3a7f4dbf...`. | `base-rgclean3b_slice.log` |
| `tests/pages/rgclean3c_slice.test.mjs` | 5/1/0 (exit 1) | `0 !== 4` trong census. | `base-rgclean3c_slice.log` |
| `tests/pages/rgclean3h_slice.test.mjs` | 6/1/0 (exit 1) | `ReferenceError: G1 is not defined` trong replay builder. | `base-rgclean3h_slice.log` |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 (exit 1) | `ENOENT scandir /proc`; test đã báo hỏng nhưng giữ fixture detached sống. | `base-i1e_activation.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 (exit 1) | Supervisor yêu cầu Linux `/proc`/`prctl`, từ chối `unsupported platform: darwin` (2 ca). | `base-nx07_migration_scope.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 (exit 1) | Cùng supervisor Linux; ca đầu chờ startup không bao giờ được supervisor khởi chạy (4 ca). | `base-nx75_migration_fixture_lifetime.log` |

Lệnh base recheck chính xác (mỗi tệp một tiến trình, Node-only; danh sách có cấu trúc ở `base-rechecks.json` và `base-i1e-summary.json`):

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout 600 node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/build_pages.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/cifix102_school_metadata.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/cifix99_rgclean3g_oracle.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/rgclean3b_slice.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/rgclean3c_slice.test.mjs
timeout 600 node --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
```

I1e để lại hai fixture ở cả lượt selector và base. Chỉ dọn cặp fixture do chính lượt chạy này sinh ra, từ lá lên cha: trước mỗi SIGTERM kiểm lại PID/start time, chuỗi ancestry tới shell/timeout của đúng session và cwd trong worktree, có FD `child.log` của fixture làm witness. Không dừng worker/runner hay process khác. Chứng cứ: `cleanup-selector-i1e.json` (66724/66723, root session 59697), `cleanup-base-i1e.json` (45529/45524, root session 44379). Các assertion hỏng đã được giữ nguyên trong kết quả trước khi dọn.

Final preview sau khi thêm báo cáo (`test-select-final-preview.json`, cùng lệnh --base/--json timeout 5400): `full=false`, **81/1883**, đúng bốn file thay đổi. Giữ nguyên toàn bộ 80 tệp của lượt --run; thêm duy nhất `tests/v2/nx48_asset_manifest.test.mjs` vì test này đọc báo cáo. Đã chạy bổ sung đúng tệp đó theo cách runner v2:

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs
```

Kết quả **54 đạt / 0 hỏng / 0 skip**, exit 0; `final-additional-nx48.log`. Toàn bộ selection cuối đã được thực thi hoặc có `TEST_SELECT_DARWIN_SKIP` từ runner; không chạy lại 80 tệp đã có kết quả và không chạy full suite.


## Phạm vi và giới hạn

Không đổi runtime, asset/ASSETS_SHA hoặc tools/ai. Không push/deploy/release/restart, không child agents. Chỉ commit trên nhánh job. Không đo GPU/perf vì bản sửa chỉ là oracle Node.

Incidental: không có. Chỉ bốn tệp giao nộp: hai test, `KNOWLEDGE.md`, báo cáo này. Không sửa census fixture hay oracle nào khác.

`git diff --check` sạch. Commit SHA được lưu ở E/commit.txt sau commit; hai bản báo cáo trong docs và E giống byte, đã kiểm SHA-256.

STATUS: GO
