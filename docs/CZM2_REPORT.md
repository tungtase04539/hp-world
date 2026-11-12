# CZM2 — Làm mới bảng vật cản diều sau E3bF

BASE: 68a64a1c6281361cc10f8b5d96b53d89cf637d4e. Nhánh: mac/CZM2.
Evidence: /Users/macstudio/hp-world-work/jobs-out/CZM2.

Bảng được ghi duy nhất bằng `node tools/gen_kite_spots.mjs`. Chỉ một dòng dữ liệu base64 trong `js/hobby/kite_obst.js` thay đổi; không sửa generator, input, test, fixture hay baseline. Không push, deploy, cài đặt hoặc tải asset.

## Phạm vi và SHA-256

| Tệp | Trước | Sau |
| --- | --- | --- |
| js/hobby/kite_obst.js | cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e | e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb |
| js/shared/kite_spots.js | bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389 | bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389 |

Hai lượt private `--out-dir /Users/macstudio/hp-world-work/jobs-out/CZM2/gen1` và `gen2` bằng byte; spots bằng canonical. Toàn bộ 65 id/thứ tự/tọa độ/bán kính và metadata giữ nguyên. Giải mã đủ 18.720 ô qua `kiteObstacles(id)`; chỉ hai ô sau khác. Bin/ring/index bắt đầu từ 0, ring 11 là 55–60 m.

| Spot | Cell | Bin | Ring | Cũ (m) | Mới (m) | Tác động |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| vuon_hoa_kim_dong_1 | 23 | 1 | 11 | 15 | 18 | Sửa bỏ sót 3 m đỉnh nhà |
| vuon_hoa_kim_dong_1 | 47 | 3 | 11 | 15 | 11.5 | Sửa báo vướng giả |

`inputs-before.json` và `inputs-after.json` chứa SHA-256 và kích thước của toàn bộ closure do `inputFiles()` trả về, cùng hai output. Closure thực tế của BASE ghim là **29 tệp**, thay vì 28 trong dispatch; cả 29 được bảo vệ và giữ nguyên SHA. Generator cũng giữ nguyên. Chi tiết: `determinism.json`, `cells-diff.json`, `base-contracts.txt` (5/5 hợp đồng source trên BASE). Không đọc hay tạo `final_gate.log`.

## Chứng minh nguyên nhân

Git có merge E3bF `9f3b0e41c58f93ac26a0dd563b9188085fb67473`, cha thứ nhất `03160d730599365f212e21bfb19959357ed5a425`. Trong bản sao bỏ đi tại `$E/attribution/source`, chỉ thay `js/buildings_real.js` bằng `git show 9f3b0e41c^1:js/buildings_real.js`; mọi input còn lại và generator đều bằng BASE. Sinh lại cho đúng cả hai output checked-in cũ, bao gồm obstacle SHA `cf047380…b3a09e`. Với input BASE hiện tại, hai lượt độc lập cho SHA `e6838525…8f6dcb`. Input buildings_real.js tại merge E3bF cũng bằng byte với BASE hiện tại (SHA 6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec). Đây là phép đối chứng một input giải thích trọn vẹn cả hai ô; không có sai khác spot cần dừng. Bằng chứng đầy đủ: `attribution-proof.json`, `attribution-generated.json`.

## Kiểm tra bắt buộc

Mọi lệnh dài dùng `dl SECONDS …` = `node $E/deadline.mjs SECONDS …`; helper chỉ được phát tín hiệu sau khi xác minh PID thuộc cây con tự khởi chạy và cwd thuộc worktree/evidence. `TMPDIR=$E/tmp`. Không GPU.

| Gate | Lệnh / bằng chứng | Kết quả |
| --- | --- | --- |
| Failing-first | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j12b_spots.test.mjs` → base-red.tap | exit 1; 3 pass / 1 fail, 0 skip/TODO; đúng assertion dòng 50 và cặp hash yêu cầu |
| Hồi quy mới ngoài WRITE_SET | `dl 120 node --test $E/czm2_cells.test.mjs`; cũng chạy với `--import ./tests/net/register.mjs` | BASE đỏ 0/1, chỉ hai ô trên; final xanh 1/1 ở cả hai chế độ, 0 skip/TODO. Test self-load register ở câu đầu, không ghim hash; lưu ngoài repo để giữ tests read-only |
| A1 | `git grep -n -e kite_obst -e cf0473806efdfd77 -e e6838525bde08b6f -- 'tests/**' 'tools/**'` → census.txt | exit 0; baseline count 0; fixture NX159/NX38 chỉ tham chiếu path, hash cũ chỉ trong lịch sử NX167; không pin nào cần cập nhật |
| A2 | 3 × `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j12b_spots.test.mjs` → final-{1,2,3}.tap | exit 0 cả 3 lượt; mỗi lượt 4 pass / 0 fail / 0 skip / 0 TODO |
| A3 generator | `dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx38_generator_output.test.mjs` → nx38.tap | exit 0; 10 pass / 0 fail / 0 skip / 0 TODO |
| A3 consumers | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j12bH_tangles.test.mjs tests/j12b_kite_sim.test.mjs tests/j12b_kite_session.test.mjs tests/j12bG_pose.test.mjs tests/j12bH_pose.test.mjs` → consumers.tap | exit 0; 34 pass, 0 fail, 2 skip (thiếu GLB N1), 0 TODO |
| A3 survey | BASE và final: `dl 600 node --import ./tests/net/register.mjs $E/run-tangle-survey.mjs base` / `final` trong cwd tương ứng | exit 0/0; 390 hàng mỗi bên cho 65 spots, 3 seed × 2 giờ, 180 s/hàng, production collision; diff rỗng |
| A3 session survey | Kiểm tra assets_lite/N1_Nam.glb và N1_Nu.glb → session-assets.json, session-survey.txt | N/A: cả hai vắng; không download |
| A4 | `dl 300 node tools/check_i18n_js.mjs --ci` → i18n.tap; đối chứng detached BASE → base-i18n.tap | FAIL exit 1 trên cả BASE/final, output bằng byte; 20 findings mới so baseline và 3 owner tăng count đã tồn tại trên BASE. kite_obst actual/baseline count 0. Chi tiết i18n-comparison.json |
| A5 | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache` → selection.json; `dl 2700 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --no-cache` → selector.tap | selection exit 0, full=false, 351/1592 tệp. Run **FAIL exit 124**, chạm 2700 s tại server/test/nx140_gateway_seq_fuzz.test.js; không phát footer TEST_SELECT pass/fail. Không chạy full suite |
| A6 | `git diff --stat "$BASE"`; scope + hashes + parity + staged/commit scope | PASS: đúng 1 data file + report; 29 input SHA và spots nguyên byte; hai bản report bằng nhau. Scope/commit bằng chứng scope-final.json, diff-stat.txt, commit.txt, self_review.md |

Survey CLI gốc hardcode `/work/evidence/j12bH` và `/work/j12bh-base`; harness evidence gọi chính `surveyFlights` export nguyên bản trong từng checkout, với fixture committed `tests/fixtures/j12bH_square_trees.json` (146 cây), giữ default wind/clocks/seeds/hours/radius và mở rộng sang mọi spot để bao phủ Kim Đồng. Không sửa helper. `survey-diff.txt` rỗng; `survey-comparison.json` xác nhận không spot nào đổi kết quả. Detached BASE trong evidence đã được gỡ sau khi hoàn tất đối chứng; chỉ gỡ symlink dependency do job này tạo trước khi xóa worktree. A4 là gate scanner yêu cầu exit 0; output BASE/final bằng byte xác nhận lỗi có sẵn ngoài WRITE_SET. Không đổi baseline hoặc mã ngoài phạm vi để làm xanh.

Dòng INFO nguyên văn của selector (footer tổng pass/fail **không được phát** do timeout; không tổng hợp hay dựng lại số):

```text
TEST_SELECT_INFO base=68a64a1c6281361cc10f8b5d96b53d89cf637d4e changed=2 selected=351/1592 full=no graph_ms=1528 parsed=4728 reparsed=4728
```

A5 giữ FAIL vì lượt chọn bị dừng sau 2700 s; không suy rằng các tệp chưa chạy đã đạt. Xem selector-summary.json và selector.exit (124).

## Đối chứng lỗi selector trên BASE

Mười lăm assertion đã quan sát của mười một tệp dưới đây đã được so tự động với log BASE bằng `$E/compare-selector-failures.mjs`: cùng file/dòng, tên ca, error heading và errno/code/syscall/path/actual/expected/operator. So thêm SHA-256 của toàn bộ diagnostic không chứa stack sau khi chuẩn hóa prefix checkout/thời lượng và PID hiện tại trong /proc/self/task/PID/children. Với JSON NX83, so các trường lifecycle ổn định (file/mode/ok/issues/code/signal/forced/abortReason/gateSeen/splitSeen), bỏ timestamp/PID/scratch path ngẫu nhiên; giữ log gốc. Chi tiết: `selector-failure-comparison.json`. Phân loại **base/env**, không phải lý do riêng để NO-GO cho thay đổi này.

| Tệp | Lệnh BASE (cwd detached BASE) | Exit; pass/fail/skip/TODO | Chẩn đoán giống final |
| --- | --- | --- | --- |
| tests/v2/g16a_ingestion.test.mjs | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs` → base-g16a.tap | 1; 2/1/0/0 | content/v2/so16/art.json khác output generator có sẵn |
| tests/v2/i1e_activation.test.mjs | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` → base-i1e.tap | 1; 10/1/0/0 | ENOENT scandir /proc |
| tests/v2/nx07_migration_scope.test.mjs | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs` → base-nx07-with-deps.tap | 1; 1/2/0/0 | NX75 supervisor yêu cầu Linux /proc/prctl |
| tests/v2/nx46_so_release_metadata.test.mjs | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs` → base-nx46.tap | 1; 6/1/0/0 | current output: content/v2/so16/art.json |
| tests/v2/nx48_asset_manifest.test.mjs | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` → base-nx48.tap | 1; 53/1/0/0 | i1_manifest_pin_invalid trong ca Git SHA-256 |
| tests/i18n/nx131_js_scan.test.mjs | `dl 600 node --test tests/i18n/nx131_js_scan.test.mjs` → base-nx131.tap | 1; 12/1/0/0 | ratchet.pass false, cùng A4; obstacle count 0 |
| tests/pages/build_pages.test.mjs; glb_parts.test.mjs; nx83_release_fixture_lifetime.test.mjs | `dl 1500 node --test tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs` → base-pages.tap | 1; tổng 42/6/0/0, cùng 6 failure (2 + 1 + 3) | source-context errors từ mã hiện có và NX83 lifecycle; full non-stack diagnostic/lifecycle signature bằng nhau |
| server/test/i1a_economy.test.js | Cwd BASE/server: `dl 600 node --test --test-concurrency=1 test/i1a_economy.test.js` → base-i1a.tap | 1; 6/1/0/0 | ENOENT mkdtemp /work/i1a-restart-XXXXXX |
| server/test/i1e_internal.test.js | Cwd BASE/server: `dl 600 node --test --test-concurrency=1 test/i1e_internal.test.js` → base-i1e-server.tap | 1; 6/1/0/0 | ENOENT /proc/self/task/PID/children |

Detached BASE tái dùng server/node_modules đã có qua symlink riêng trong $E, không cài hay tải gì. Log base-nx07.tap ban đầu thiếu PGlite được giữ làm chẩn đoán setup; phép so dùng base-nx07-with-deps.tap sau khi thiết lập đúng dependency.

Vì A5 bị ngắt trước phần diagnostic cuối nhóm server, hai ca server được chạy lại trực tiếp ở final bằng `dl 600 node --test --test-concurrency=1 test/i1a_economy.test.js test/i1e_internal.test.js` (cwd server). Kết quả final-server-env.tap: exit 1, 12 pass / 2 fail / 0 skip / 0 TODO, cùng hai ENOENT trên; toàn bộ signature khớp BASE. 13 ca trước lấy trực tiếp từ selector.tap. Không có kết luận về những test chưa hoàn tất trong selector.

I1e phát sinh interval lỗi /proc và giữ hai tiến trình fixture sống sau khi tất cả assertion của tệp đã báo. Trong cả selector và BASE, rescue chỉ gửi SIGTERM tới đúng child/grandchild fixture do phiên này sinh; trước từng tín hiệu kiểm tra PID/PPID/PGID, thời điểm khởi tạo, ancestry tới đúng shell và cwd trong worktree/evidence. Không dừng test worker/selector hoặc tiến trình khác. Log lỗi gốc được giữ; sau cleanup hai lượt trả cùng failure chứ không biến thành PASS. Bốn PID đều đã biến mất. Bằng chứng: selector-rescue-audit.json, selector-rescue-signals.json, base-i1e-rescue-audit.json, base-i1e-rescue-signals.json và i1e-rescue-postcheck.json.

## CZM2 (2026-11-13)

Bất kỳ thay đổi nào vào input của `gen_kite_spots` phải chạy lại generator trong cùng commit. KNOWLEDGE.md giữ read-only theo WRITE_SET; bài học được ghi ở đây.

E3c2: sau thay đổi RB của nhánh đó, chạy lại generator từ base/input riêng của E3c2 trước commit; không tái dùng bảng này nếu input đã đổi.

STATUS: NO-GO: A4 exit 1 (inherited i18n baseline drift); A5 timeout 2700 s (no TEST_SELECT footer)
