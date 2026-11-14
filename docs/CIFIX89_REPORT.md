# CIFIX89 — khôi phục ca hồi quy chiều cao NQOD5FU trong CI

Base ghim: `efcdc6b6ad5201ea861eec36a984c4438bb143a7`; nhánh: `mac/CIFIX89`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX89`. Đã đọc `CLAUDE.md`, phần N1/test fixture của `KNOWLEDGE.md` và toàn bộ tư liệu text qua MAC_ATTACH. Không dùng ref `noibo` cục bộ.

## Nguyên nhân gốc và cách sửa

Đúng lệnh CI trên base ghim, `node --test --test-concurrency=1 tests/nq/nqod5_ride.test.mjs`, cho **0 đạt / 0 hỏng / 9 skip** (`before-ride.log`). Tệp chưa xanh ở dispatch. `failures.txt` xác nhận cả chín skip vì `NQOD5_MESHY unset: staged Meshy bodies required`; không có skip do Chromium, Playwright hay esbuild.

`culprit.diff` cho thấy merge `29e4500` thêm ca `NQOD5FU regression: short overrides gain reach; adult and cleared overrides retain the complete original ride pose`, nhưng sao chép điều kiện skip của tám ca đo thân Meshy. Ca mới chỉ kiểm identity/scale qua API rig; nó đã dùng cùng một skeleton được scale thành các control chiều cao, không chứng nhận asset người lớn. Gắn ca này vào staging ngoài repo làm CI tăng từ tám lên chín skip mà không chạy assertion nào. Không có bằng chứng lỗi runtime IK trong lần báo CI này.

- `tests/nq/nqod5_ride.test.mjs:100`: thêm control skinned 24 xương, có đầy đủ cột sống, hai tay, hai chân và skin weights. Control cao 1.75 m rồi dùng chính bước scale có sẵn của test.
- `tests/nq/nqod5_ride.test.mjs:134`: bỏ điều kiện skip sai của riêng ca identity/scale. Dòng 146 vẫn tải skeleton Meshy thật khi có staging; chỉ dùng control khi không có input ngoài. Năm chiều cao và toàn bộ API pose/override/clear, assertion và ngưỡng cũ giữ nguyên.
- `tests/nq/cifix89_ride_ci.test.mjs:1`: regression mới tự nạp register trước mọi import khác, chạy child Node plain và preload với `NQOD5_MESHY` bị loại khỏi env. Đòi ca gốc thực sự chạy, không skip, kết thúc đủ năm chiều cao và giữ đúng tám skip asset cũ.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và phân biệt ca identity/scale tự chứa với phép đo thân Meshy thật.

Không đổi mã sản phẩm, asset, `ASSETS_SHA`, `tools/ai` hoặc test selector. Tám ca đo tiếp xúc/palm/foot/regalia thật giữ nguyên từng byte; không thay bằng thân thủ tục để báo đạt giả.

## Test oracles updated

Không thay kỳ vọng hay ngưỡng số nào: cả **17 dòng chứa assertion cũ giống hệt base ghim**, đúng thứ tự. Ngoại lệ “test sai” áp dụng cho điều kiện đầu vào của ca mới:

| Vị trí | Trước → sau | Bằng chứng yêu cầu |
|---|---|---|
| `tests/nq/nqod5_ride.test.mjs`, base dòng 101 → dòng 134 | Ca identity/scale chỉ được chạy khi có `NQOD5_MESHY` → luôn chạy | Đặc tả NQOD5FU TASK 1: “ratio must be 1 when no costume override and for adult bodies, so adult ride results stay identical”. Đây là hợp đồng runtime độc lập của staging; `CIFIX89` yêu cầu sửa điều kiện khiến test bị bỏ qua. |
| Cùng tệp, base dòng 113 → dòng 146 | Luôn gọi `fixture.load(entry)` → vẫn dùng dữ liệu thật nếu có, nếu không tạo control skinned | Comment của chính test ở base gọi đây là “identity/scale fixtures, not adult asset claims”. Không có yêu cầu geometry Meshy cho assertion identity/scale; tám phép đo Meshy riêng vẫn yêu cầu asset thật. |

Các kỳ vọng giữ nguyên: pelvis control 0.86 m (sai số <1e-10); short override hạ >0.08 m nhưng vẫn >0.75 m; tall override không nâng pelvis; adult/clear giữ mọi ma trận xương với delta <1e-6. Mốc adult vẫn 1.75 m, năm chiều cao vẫn 1.55/1.58/1.75/1.80/1.90 m. Không xóa test, thêm skip, nới gate hoặc đổi kết quả mong đợi để che lỗi.

## Kiểm chứng trước và sau

Mọi lệnh chạy từ worktree; lệnh test ngắn bọc `timeout 180` hoặc `timeout 300`; mỗi child regression có timeout 60 giây. Log trong E.

| Lệnh | Trước (đạt/hỏng/skip) | Sau (đạt/hỏng/skip) | Evidence |
|---|---:|---:|---|
| `node --test --test-concurrency=1 tests/nq/nqod5_ride.test.mjs` | 0/0/9 | 1/0/8 | `before-ride.log`, `after-ride.log` |
| `node --test --test-concurrency=1 tests/nq/cifix89_ride_ci.test.mjs` | 0/2/0 | 2/0/0 | `regression-before.log`, `regression-after.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqod5_ride.test.mjs tests/nq/cifix89_ride_ci.test.mjs tests/nq/nqod5_extras.test.mjs tests/net/fixride.test.mjs tests/net/helmets_n1.test.mjs tests/net/helmets_rig.test.mjs` | — | 25/0/12 | `area-preloaded.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` sau khi stage tệp mới | — | 3/0/0 | `staged-census.log` |

Regression mới được chạy khi các tệp tracked vẫn chính là byte base ghim, trước khi sửa test đích. Cả hai mode đỏ tại assertion `the height regression must execute without staged bodies`; mã thoát 1, không phải lỗi loader hay fixture.

Ca gốc sau sửa ghi pelvis override lần lượt 0.751714/0.766457/0.86/0.86/0.86 m; control và clear đều 0.86 m, delta khôi phục tối đa 8.89e-16. Các số này là control tổng hợp, không phải phép đo Meshy thật.

Bốn probe dùng loader hook ngoài repo chỉ đổi source trong bộ nhớ, không sửa runtime trên đĩa. Tất cả bị assertion gốc bắt, mã thoát 1 (`mutation-short.log`, `mutation-control.log`, `mutation-adult.log`, `mutation-clear.log`):

1. Bỏ hạ pelvis → `short override lowers the pelvis enough to recover hand reach`.
2. Áp ratio cả khi không có override → `no override keeps the 86 cm pelvis even on a short control`.
3. Bỏ clamp cho adult → `height ratio clamps to one: tall overrides never raise the pelvis`.
4. Không reset ratio khi clear → `clearing the override restores every bone matrix pelvis`.

`verification.json` ghi đủ bốn probe, 17 dòng assertion giống hệt, tám ca thân thật giống hệt từng byte và SHA256 runtime bằng base.

Đối chứng base dùng checkout detached tại `E/base-check`, HEAD đúng base ghim và các symlink tới dependency đã cài của worktree; không cài/fetch gì. Hai lệnh đầu có `timeout 300`, lệnh Pages có `timeout 600`:

| Lệnh base | Đạt/hỏng/skip | Evidence |
|---|---:|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 5/10/0 | `base-linux-env.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'I1e smoke timeout cleans a real detached grandchild before returning' tests/v2/i1e_activation.test.mjs` | 0/1/0 | `base-i1e.log` |
| `node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi\|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs` (timeout 600 giây) | 0/2/0 | `base-pages.log` |

Mười một lỗi này khớp cùng ca và lỗi gốc trong selector: NX86 bốn ca thiếu `prctl`; I1e một ca `ENOENT scandir /proc`; NX07 hai ca từ chối host `darwin`; NX75 ba ca từ chối supervisor Linux và một ca đợi startup 35 giây thất bại (`real migration 220 startup must be held`). Phân loại **base/env**, không thay code hoặc assertion của các tệp đó. Lượt base đầu chưa có symlink PGlite ghi riêng trong `base-linux-env-unlinked.log`; không dùng lỗi thiếu dependency tạm thời ấy làm bằng chứng.

Hai ca Pages ở dòng 175 và 449 cùng hỏng trên base vì **43 diagnostic source-text có sẵn**, đúng thứ tự và nội dung như candidate. Ca thứ hai chỉ gọi `--dry-run` với `tests/pages/stub_wrangler.mjs`, không đăng nhập hoặc dùng Wrangler thật; build guard trả 1 trước kỳ vọng 2 của stub. `base-comparison.json` xác nhận đủ **13/13 tên ca hỏng khớp base** và 43 finding giống hệt; cả hai lỗi Pages cũng ghi **base/env**. Không sửa classifier/build gate hay source ngoài phạm vi để che finding.

## Test selector

Lệnh bắt buộc đã chạy hoàn tất, mã thoát 1 vì 13 lỗi base/env đã đối chứng:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run
```

```text
TEST_SELECT_INFO base=efcdc6b6ad5201ea861eec36a984c4438bb143a7 changed=4 selected=61/1800 full=no graph_ms=798 parsed=5185 reparsed=0
TEST_SELECT pass=875 fail=13 files=60 ms=719696 skip=23
```

Log: `test-select.log`; kế hoạch: `test-select-plan.json`. Suất test thật được cấp sau 2 ms (`slot=2/6`). Một tệp `tests/fix2fu_watchdog.test.mjs` được primer ghi `TEST_SELECT_DARWIN_SKIP` do rò fixture `/proc` trên Mac: **base/env**, laptop CI chạy lại trên Linux. Vì vậy 61 tệp được chọn, 60 tệp thực chạy. Không gặp FULL, không chạy full suite. Giữ nguyên harness của các test được chọn; gate mới chỉ dùng Node. Hai ca regression CIFIX89 và ca NQOD5FU đều đạt trong lượt selector.

## Incidental và giới hạn

Incidental: không có. Các input Meshy không nằm trong MAC_ATTACH của CIFIX89; tám ca thân thật giữ skip vốn có trước merge thủ phạm. Ở lượt vùng sửa, bốn skip còn lại là hai binary N1/N2 thiếu sẵn và hai ca extras Meshy; không nhận đây là kết quả đo asset. Không chạy GPU/browser cho gate mới, không đọc dữ liệu xác thực, không cài dependency, không fetch mạng, không push/deploy/release, không dùng child agents.

Fixture I1e Linux để lại hai process interval giữ worker Node mở ở cả candidate và base. Chỉ dừng PID 11014/11013 (candidate) và 13626/13625 (base) sau khi kiểm tra live ancestry về đúng shell do phiên này tạo và cwd trong worktree hoặc E/base-check. `selector-process-audit.json`, `base-process-audit.json` và `owned-cleanup.jsonl` giữ bằng chứng trước mỗi SIGTERM. Không signal process ngoài job, không kill theo tên/port/base SHA; log test gốc và verdict hỏng được giữ nguyên.

STATUS: GO
