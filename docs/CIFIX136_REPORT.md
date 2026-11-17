# CIFIX136 — sửa fixture refill của auth refresh sau NX315b

## Mốc nguồn và nguyên nhân gốc

Base ghim và HEAD dispatch: `4837a6a80792f1c88b2f5a8e0c675e529c535062`; nhánh `mac/CIFIX136`. Node `v24.22.2`, native Apple Silicon/macOS. Bằng chứng ở `/Users/macstudio/hp-world-work/jobs-out/CIFIX136` (E).

Chạy đúng lệnh CI trên base tái hiện lỗi tại `server/test/fix_auth_refresh_growth_own.test.js:69`: 3 test, 2 đạt/1 hỏng/0 skip, `false !== true`, exit 1. Không có tệp nào đã xanh trước sửa.

Merge thủ phạm `b3f2fc8f9eb2f3d5e6f2d32c8e5f27f0fef7d06a` thêm guard `n <= 0` trước refill của `createKeyedLimiter.take`. Test growth còn dùng `take(key, futureNow, 0)` để đẩy clock và refill. Đây là xung đột fixture với hợp đồng đầu vào mới; chấp nhận lại cost 0 hoặc refill trước guard sẽ vi phạm yêu cầu NX315b.

## Test oracles updated

Ngoại lệ sửa test được CIFIX136 TASK 3 cho phép khi kỳ vọng cũ trái thay đổi có chủ đích. Chứng cứ trực tiếp từ attachment `orig_spec.md`, TASK 1:

> For TokenBucket.take and keyed.take, validate now as a finite primitive number and n as a finite primitive number >0 before refill, lookup allocation, eviction or debit. Invalid inputs return false with no state change or coercion.

TASK 2 đồng thời yêu cầu retry hợp lệ giữ đơn vị và cách làm tròn hiện hữu. `culprit.diff:203-214` còn ghi chính merge NX315b đã đổi fixture NX302 từ `limiter.take(key, now + 31000, 0)` sang `limiter.retryAfterS(key, now + 31000)` vì cùng nguyên nhân. Vì vậy không thể giữ kỳ vọng `take(..., 0) === true` mà vẫn đáp ứng quyết định đã duyệt.

| Tệp:dòng sau sửa (dòng base) | Trước → sau | Vì sao kỳ vọng mới đúng |
|---|---|---|
| `server/test/fix_auth_refresh_growth_own.test.js:70` (69) | `take(key, advance(31), 0) === true` → `retryAfterS(key, advance(31)) === 0` | Sau ≥31 s, bucket account rate 1/30 s có ít nhất 1 token; truy vấn retry với cost mặc định 1 refill không debit và trả 0 giây. |
| `server/test/fix_auth_refresh_growth_own.test.js:71` (70) | `refreshToken.take(hash, advance(6), 0)` không kiểm kết quả → `refreshToken.retryAfterS(hash, advance(6)) === 0` | Bucket token rate 1/s được refill, không debit; bổ sung kiểm sẵn sàng trước HTTP retry. |
| `server/test/fix_auth_refresh_growth_own.test.js:79` (78) | `take(key, advance(30), 0) === true` → `retryAfterS(key, advance(30)) === 0` | Mỗi chu kỳ ≥30 s lấy lại 1 token; HTTP refresh tiếp theo vẫn phải trả 200. |

Giữ nguyên toàn bộ assertion burst 5/15 lần 429, retryAfterS ≥1, tổng 6 hàng/1 token live, token bị 429 dùng lại được, ba vòng refresh cách nhau ≥30 s, reuse/race không bị limiter che và purge 14 ngày. Không sửa mã chạy, policy, guard, fixture DB, ngưỡng, skip hoặc test NX315b/NX302.

## Thay đổi và regression mới

- `server/test/fix_auth_refresh_growth_own.test.js:68`: ba lời gọi refill hợp lệ ở trên và comment giải thích hợp đồng.
- `server/test/cifix136_refresh_refill.test.js:16`: replay nguyên callback growth với HTTP localhost/PGlite và helper production; chặn mọi cost không dương, kiểm retry không cấp/đuổi key và đủ 4 refill account + 1 refill token. Chỉ thay binding import khi nạp callback; không bỏ/sửa assertion trong callback. `finally` gốc dừng server cả khi lỗi. Phiên bản đầu được viết và chạy đỏ trước khi sửa fixture. Bản cuối tự nạp register ở câu đầu, import động các module repo và được kiểm riêng ở cả chế độ plain/preload trên source base phục hồi và candidate.
- `KNOWLEDGE.md:1`: bài học về clock fixture sau NX315b; giữ nguyên byte toàn bộ phần cũ.

## Lệnh và kết quả

Các lệnh server trong bảng chạy từ `server/`; dòng ghi “gốc” chạy từ gốc repo. Fixture dùng PGlite memory và port 0. Các lệnh tái hiện/regression có `timeout -k 5s 240s`, nhóm khu vực dùng 600 s; `TMPDIR` trỏ thư mục riêng dưới `/Users/macstudio/hp-world-work/tmp/CIFIX136.*`, dọn sau kiểm tra.

| Lệnh | Trước (đạt/hỏng/skip; exit) | Sau (đạt/hỏng/skip; exit) | Bằng chứng E |
|---|---|---|---|
| `node --test --test-concurrency=1 test/fix_auth_refresh_growth_own.test.js` | 2/1/0; 1 | 3/0/0; 0 | `before.log`, `after.log`, các `.exit` |
| (gốc) `node --test --test-concurrency=1 server/test/cifix136_refresh_refill.test.js` | 0/1/0; 1 | 1/0/0; 0 | `regression-final-base-plain.log`, `post-base-plain.log`, các `.exit` |
| (gốc) `node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/cifix136_refresh_refill.test.js` | 0/1/0; 1 | 1/0/0; 0 | `regression-final-base-preload.log`, `post-base-preload.log`, các `.exit` |
| `node --test --test-concurrency=1 test/nx315b_limiter_inputs.test.js test/nx302_refresh_atomic.test.js test/fix_auth_refresh_growth.test.js test/c2b_rate.test.js` | Nguồn của cả bốn tệp và runtime không đổi | 204/0/0; 0 | `area.log`, `area.exit` (timeout 600 s) |

Ba đối chứng âm chạy bằng `timeout -k 5s 300s node E/negative_controls.mjs`: lần lượt khôi phục riêng từng lời gọi zero-cost trong bộ nhớ, rồi replay toàn bộ kịch bản HTTP/DB thật. Cả ba đều bị bắt đúng assertion: refill account đầu tiên `false !== true` dòng 70; không refill token làm HTTP nhận `429 !== 200` dòng 73; refill account định kỳ `false !== true` dòng 79. `NEGATIVE_CONTROLS pass=3 fail=0`, exit 0 (`negative-controls.log`). Không ghi các mutation vào repo.

Sau replay base, chạy thêm `cd server && timeout -k 5s 240s node --test --test-concurrency=1 test/fix_auth_refresh_growth_own.test.js test/cifix136_refresh_refill.test.js`: 4 đạt/0 hỏng/0 skip, exit 0 (`post-base-green.log`). Hash Git bản regression cuối giống hệt giữa BASE-red và candidate-green: `cd35feebd3b51d5507e492adaa90b2076b88b672` (`regression-final-base.hash`). Bản đầu trước khi bổ sung bootstrap cũng đỏ/xanh, lưu riêng ở `regression-base.log`/`regression-green.log`.

Kiểm cú pháp hai JS đổi bằng `timeout -k 5s 60s node --input-type=module --check < <file>` và `git diff --check 4837a6a80792f1c88b2f5a8e0c675e529c535062`: exit 0. Scanner brand hiện hữu trên hai JS: 0 finding, allowlist không đổi. Kiểm cuối `timeout -k 5s 120s node E/final_checks.mjs` xác nhận runtime limiter giống hệt base; KNOWLEDGE chỉ thêm bài học; hoàn nguyên đúng ba lời gọi refill và comment tái tạo toàn bộ test cũ byte-for-byte; regression cuối khớp hash BASE-red; báo cáo repo/E giống nhau (`final-checks.log`).

## Selector bắt buộc

Preview `--json --no-cache` (timeout 6000 s) chọn 94/2065 tệp, `full=false`, đủ bốn đường dẫn đổi. Sau khi test mới tự nạp register, preview cuối (timeout 5400 s) chọn 98/2065: giữ đủ 94 tệp cũ, thêm đúng bốn tệp. Lệnh chính chạy, từ gốc worktree, timeout 5400 s (90 phút), giới hạn concurrency 1:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4837a6a80792f1c88b2f5a8e0c675e529c535062 --run --no-cache --concurrency 1
```

`TEST_SELECT_WAIT 3 slot=2/6` rồi chạy được. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env theo manifest Mac, fixture đọc `/proc`; CI Linux chạy lại. Selector không quyết định FULL; không chạy full suite.

Lượt chính exit 1 với footer nguyên văn (`selector-run.log`):

```text
TEST_SELECT pass=1194 fail=2 files=93 ms=1710764 skip=8
```

| Nhóm selector | Đạt | Hỏng | Skip |
|---|---:|---:|---:|
| root/net, 22 tệp | 218 | 0 | 1 |
| V2, 13 tệp | 198 | 1 | 0 |
| Pages, 22 tệp | 237 | 1 | 0 |
| other, 23 tệp | 453 | 0 | 7 |
| server, 13 tệp | 88 | 0 | 0 |

Bổ sung đúng delta bốn tệp qua hàm `runTests` xuất từ primer, `timeout -k 5s 5400s node E/selector_supplement.mjs`: `tests/gfx_gbdc_decal_gen.test.mjs`, `tests/gfx_gbdcc_catalog.test.mjs`, `tests/gfx_x0es2_publication.test.mjs`, `tests/gfx_x0es3_repairs.test.mjs`. Exit 0, 34 đạt/0 hỏng/0 skip. Footer thật (`selector-supplement.log`):

```text
TEST_SELECT pass=34 fail=0 files=4 ms=4733
```

Tổng coverage cuối: đủ 98 tệp selector chọn, trong đó 97 tệp đã chạy, một tệp bị manifest Darwin quarantine. Hai lượt thực chạy có 1228 đạt/2 hỏng/8 skip; không gộp với các gate trực tiếp vì có test trùng. Không có lỗi NEW trong deliverable; hai lỗi selector đều base/env như đối chứng dưới. Các skip TAP hiện hữu không được sửa/thêm.

## Đối chứng base/env của selector

Replay bằng `timeout -k 5s 1800s python3 E/replay_base.py <PID shell phiên này>`. Script lưu bốn tệp candidate vào E, phục hồi hai tệp tracked từ base ghim, chạy regression mới đỏ cả plain/preload, tạm bỏ hai tệp mới để `git status --porcelain` rỗng và `git diff --exit-code <base>` đạt; rồi chạy hai tệp hỏng. `finally` phục hồi đủ bốn tệp byte-for-byte. Không đổi nhánh hoặc ref. Receipt: `base-replay.status`, `base-replay.commands.json`, `base-replay.restored.json`; script exit 0.

| Lệnh trên base, từ gốc repo | Đạt/hỏng/skip; exit | Witness trùng candidate | Phân loại |
|---|---|---|---|
| `timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | 10/1/0; 1 | `ENOENT: scandir '/proc'`, `tools/qa/i1_boot_smoke.mjs:300:16`, ca test dòng 153 | base/env, Mac thiếu `/proc` |
| `timeout -k 5s 900s node --test --test-concurrency=1 tests/pages/build_pages.test.mjs` | 33/1/0; 1 | `assets/art/cde/D_portrait_man_ga.webp`: actual `10650`, expected `42648`, assertion dòng 263 | base/env theo MAC TEST RULE, cùng assertion trên base; không quy nguyên nhân codec khi chưa điều tra |

Log đối chứng: `base-registered.log`, `base-plain.log`, `.exit`; script so witness/stack: `base-classification.json`, exit 0. I1e replay dùng wrapper `E/replay_owned.mjs` để chạy đúng argv bảng trên và dọn fixture khi lỗi `/proc` giữ tiến trình sống.

Trong lượt selector và replay I1e, đã dọn đúng hai fixture node mỗi lượt theo thứ tự cháu rồi con. Ngay trước từng SIGTERM đều kiểm cây PPID dẫn tới shell do phiên này tạo và cwd đúng worktree; giữ nguyên kết quả hỏng của test. Receipt: `selector-i1e-cleanup.jsonl` và `base-registered.log.ownership.jsonl`. Không signal tiến trình của job khác. Các fixture HTTP/DB của deliverable được dọn trong `finally`.

Các test Pages về deploy chạy `stub_wrangler.mjs`/dry-run nội bộ; không triển khai, đăng nhập hay tải dependency. Không chạy full suite, không dùng browser/GPU cho gate mới, không sửa asset/ASSETS_SHA/tools/ai, không push/deploy/release. Commit local cuối được ghi ở `E/commit.txt`.

## Incidental

Không có.

STATUS: GO
