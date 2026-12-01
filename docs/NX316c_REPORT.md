# NX316c — Giữ phần kéo CORRECT qua khung có delta lỗi

Phần sửa trong corrector đạt các kiểm thử delta. Toàn bộ hợp đồng chưa đạt: trên BASE thực nhận, `net.preFrame` chỉ giữ STATE khi `pulled` là true. Delta lỗi bắt buộc trả false theo TASK nên caller vẫn có thể gửi STATE trong lúc pending. Giữ `net.js` chỉ đọc theo phân quyền; không tuyên bố sẵn sàng nhập runtime.

## Mốc nguồn và môi trường

- BASE bất biến của hộp: `ca604c0c8f67acdba8dea63c1c850cc003665f27`, ghi trước mọi sửa đổi bằng `git rev-list --max-parents=0 HEAD`. HEAD ban đầu trùng BASE; cây sạch.
- Final mã runtime và test: `c9cc46a98a0985cd14e5ab723fcd7a7ca9e49b70`. Commit bàn giao sau đó chỉ thêm báo cáo; HEAD bàn giao được ghi trong `final-git.txt` ngoài repo để tránh tự tham chiếu hash của chính báo cáo.
- Nhánh cục bộ: `nx316c-correct-dt`; bắt đầu `2026-11-17T09:03:35Z`. Không push, merge, deploy hoặc chờ REL2_CUT; điều phối giữ quyền nhập runtime.
- Node `v24.21.0`, npm `11.19.0`; gói server `0.1.0`, PGlite `0.5.10`, ws `8.22.0`. Chi tiết trong `start.txt`. Chỉ dùng phụ thuộc đã cấp, không cài gì; test mới không cần gói ngoài.
- Đã đọc primer trước, `CLAUDE.md`, các đoạn KNOWLEDGE về MP-2/NC-1 quanh dòng 2466–2517 và 5951–5958. KNOWLEDGE giữ nguyên; bài học chờ chép nằm cuối báo cáo.
- Bằng chứng: `/work/evidence/NX316c/`; mọi lệnh kiểm dùng bash với `set -o pipefail` và timeout có `-k 5s`. Các tệp `.command`, `.exit`, `.log` ghi lệnh, mã thoát và đầu ra tương ứng.

## Vấn đề và phần sửa đã hoàn thành

BASE chỉ kiểm có pending rồi chia delta cho thời gian còn lại. `step(NaN)` trả true, làm cả x/z thành NaN và không thể hoàn tất phần kéo. Delta âm đi ngược; vô cực hoặc giá trị ép kiểu có thể tiêu hết phần kéo.

Tại `js/net/correct.js:57`, thêm điều kiện `!Number.isFinite(dt) || dt <= 0` cùng nhánh không có pending. Delta phải là số nguyên thủy hữu hạn và dương mới được chạm đến vị trí, xe/mesh hoặc phần kéo. Không ép kiểu, không hủy pending, không cập nhật stats khi từ chối khung.

Toàn bộ phần còn lại của tệp runtime được so byte với BASE sau khi thay đúng guard và một dòng chú thích. `apply`, `wrapPI`, ownership của target/mount, `SNAP_M = 6`, `PULL_S = 0.15`, hoàn tất bằng delta lớn hữu hạn và giá trị true ở khung kéo cuối đều giữ nguyên. Không sửa epoch hay nhịp STATE.

Test mới `server/test/nx316c_correct_dt.test.js` có 53 ca, dùng vector giả và kiểm đúng hành vi. Bao gồm 19 loại delta lỗi; đi bộ/đang cưỡi; pending một phần/không pending; xe không mesh; số lần copy mesh; stats; snap; và bốn chuỗi 30/60 Hz × đi bộ/xe. Mỗi khung lỗi chụp đầy đủ trạng thái ngay trước/sau và so bằng nhau. Mỗi bước hợp lệ đối chiếu với quỹ đạo chỉ dùng delta dương, sai số tọa độ tối đa 1e-9, đồng thời so chính xác snapshot, pending, stats và số lần copy. Chuỗi có di chuyển thường trong lúc kéo; hoàn tất sau đó chứng minh vector/thời gian pending chưa bị tiêu. Không Three, DOM, GPU hoặc dịch vụ trong test mới.

## A1 — BASE-red và green

Đã viết test trước khi sửa production. Hai lệnh dưới chạy nguyên dạng trên nguồn BASE chưa sửa, rồi chạy lại sau sửa:

```sh
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx316c_correct_dt.test.js
timeout -k 5s 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/nx316c_correct_dt.test.js
```

| Lượt | Exit | Đạt / hỏng / skip / TODO | Bằng chứng |
| --- | --- | --- | --- |
| BASE plain | 1 | 9 / 44 / 0 / 0 | `base-red-plain.log` |
| BASE register | 1 | 9 / 44 / 0 / 0 | `base-red-register.log` |
| Pinned BASE replay plain | 1 | 9 / 44 / 0 / 0 | `pinned-base-red-plain.log` |
| Pinned BASE replay register | 1 | 9 / 44 / 0 / 0 | `pinned-base-red-register.log` |
| Final plain | 0 | 53 / 0 / 0 / 0 | `green-plain.log` |
| Final register | 0 | 53 / 0 / 0 / 0 | `green-register.log` |

Primary đỏ đúng assertion `step(NaN) must return false for an existing correction`: actual true, expected false; không phải lỗi import/setup/timeout. `base-primary-witness.txt` còn ghi trực tiếp x/z NaN. Green kiểm vị trí 0, pending true sau NaN; ba bước hợp lệ tổng đúng PULL_S lần lượt đến x0.75, x1.5, x3, rồi xóa pending và trả true ở khung cuối.

Pinned replay lấy đúng blob BASE cho corrector, package server và loader, với cùng byte test và cùng Node; không cần phụ thuộc/fixture ngoài. SHA-256 test từ trước sửa đến cuối: `e2b516d041d8169ae689a655198d2d27d41322f541c5e2a32966a751f988e04e`. `failure-classification.json` đối chiếu từng tên trong 44 lỗi ở mỗi chế độ với pinned BASE và green; không nới oracle hay thêm skip.

## A2 — Consumer được chỉ định và đối chứng

```sh
timeout -k 5s 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/net/correct_cascade.test.mjs
timeout -k 5s 60s node --input-type=module --check < tools/qa/mp2_c1_unit.mjs
```

Exit lần lượt 0 và 0. Cascade 3 đạt, 0 hỏng/skip/TODO: 36 tổ hợp 30/60 Hz × RTT 5/50/150 ms × sáu độ lệch nhỏ đều đúng một CORRECT, không kick; hai tình huống snap lớn cũng đúng một CORRECT. Đối chứng bỏ gate STATE vẫn phải phát sinh hơn một CORRECT và đã qua. Dùng Validator thật của server. `cascade.log`, `syntax-diff-initial.log` lưu kết quả; các tệp oracle/parser giữ nguyên.

Không gọi trực tiếp helper QA vào browser/network. Mã helper được đọc và syntax-check; các consumer khác do selector chọn chạy entry test offline với fixture riêng.

## A3 — Selector và phạm vi kiểm có giới hạn

Lệnh JSON bắt buộc chạy trước mọi lượt selector thực thi:

```sh
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base ca604c0c8f67acdba8dea63c1c850cc003665f27 --json --no-cache
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files server/test/nx316c_correct_dt.test.js --json --no-cache
```

Cả hai exit 0, FULL=false; lượt BASE chọn 460/2031 tệp, lượt tệp mới chọn 89/2031. Đã kiểm I/O: đường GPU trong NX125/NX142 chỉ chạy với cờ riêng không được truyền; các entry test dùng vector/DOM/transport giả, fixture tạm hoặc loopback do test sở hữu. Không dùng browser thật, Internet, tài khoản hay dịch vụ thật.

Áp dụng ngoại lệ scanner fanout được TASK cho phép, không chạy cả 460 tệp hoặc full suite. `runtime_selection.mjs` ngoài repo dùng API read-only của selector, giữ toàn bộ cạnh import/run và bỏ cạnh read/scan; tính lại đồ thị để không bỏ sót đường chạy thay thế bị lý do quét ngắn hơn che khuất. Kết quả là 30 consumer runtime/tên liên quan; 430 tệp còn lại được ghi từng đường dẫn/cạnh/lý do trong `selector-bounded-coverage.json`, và cả 430 đã syntax-check exit 0 (`scanner-syntax.json`). Brand/i18n chạy scanner thật trên thay đổi. Lệnh fallback:

```sh
timeout -k 5s 600s node /work/evidence/NX316c/runtime_selection.mjs --run
timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx316c_correct_dt.test.js --run --no-cache
```

Lượt 30 consumer exit 1, ghi nguyên văn:

```text
TEST_SELECT pass=319 fail=1 files=30 ms=518099
```

Tệp hỏng trong lượt nhóm là `tests/pages/rel2_release_blockers.test.mjs`, lỗi tiến trình trước khi có assertion riêng. Replay riêng trên pinned BASE và final đều qua 17/17, exit 0 (`consumer-rel2-base.log`, `consumer-rel2-final.log`): lỗi lượt nhóm thuộc môi trường, đã loại trừ hồi quy assertion bằng replay riêng. Không sửa oracle. `tests/v2/nx21_port_isolation.test.mjs` đã qua toàn bộ mutation/positive control trong lượt 30 consumer; replay BASE riêng cũng qua 47/47, exit 0 (`consumer-nx21-base.log`). Lệnh replay dùng đúng chế độ của selector: REL2 chạy plain; NX21 chạy register; cả hai dùng `timeout -k 5s 600s node [--import ./tests/net/register.mjs] --test --test-concurrency=1 --test-timeout=180000 --test-reporter=tap <tệp>`. Tệp `.command` tương ứng ghi argv đầy đủ; worktree BASE riêng và liên kết tới deps chỉ đọc được dọn trong finally.

Lượt chính xác chọn 89 tệp exit 124 ở timeout 600 s, không có dòng TEST_SELECT tổng kết; giữ nguyên `selector-new-run.log`. Tiến trình NX21 trượt trong lượt đó và NX46 bị ngắt khi hết giờ; NX21 đã được phủ đầy đủ bằng lượt runtime xanh và replay BASE ở trên. Lượt rộng này phân loại ENV-unresolved vì chưa hoàn tất trong giới hạn; không dựng số pass/fail hoặc biến skip cũ thành pass. Dùng tiếp fallback scanner được giao: preview `runtime_selection.mjs --new-only` chọn đúng một consumer runtime và 88 cạnh quét; các cạnh được ghi trong `selector-new-bounded-coverage.json`. Lệnh:

```sh
timeout -k 5s 180s node /work/evidence/NX316c/runtime_selection.mjs --new-only --run
```

Exit 0, ghi nguyên văn:

```text
TEST_SELECT pass=53 fail=0 files=1 ms=1431
```

Cả 88 tệp quét đều đã syntax-check exit 0 (`scanner-new-syntax.json`, tái dùng 78 kết quả đã qua và chạy mới 10). Không bỏ consumer runtime: lựa chọn 30 từ nguồn corrector đã bao gồm toàn bộ đường import/run thay thế. Preview cuối sau khi thêm báo cáo vẫn FULL=false, cùng 460/2031 tệp, không phát sinh tệp được chọn mới. Lượt rộng 89 không được báo là xanh; named coverage và fallback được ghi tách biệt.

## Lỗi hợp đồng caller — lý do NO-GO

`net.js:1658` giữ pending trong `stateNowAfterMount`, không phải guard chung cho gửi STATE mỗi khung. Trong `preFrame`, dòng 2165 là `if (pulled) { ... if (corr.pending) return; }`; sau đó dòng 2173 gọi `sendState` khi đến nhịp. `sendState` tại dòng 1685 không tự kiểm pending. Vì delta lỗi bắt buộc trả false, giữ pending một mình không ngăn lần gửi này.

Probe ngoài repo lấy nguyên phương thức preFrame từ nguồn, chạy với corrector thật và môi trường khung/STATE sink giả; đây là kiểm biên hàm, không phải chạy toàn bộ game. Có hai đối chứng: kéo hợp lệ chưa xong không gửi, khung hợp lệ hoàn tất gửi một STATE. Cùng probe chạy nguồn pinned BASE và final:

```sh
timeout -k 5s 60s node /work/evidence/NX316c/net-caller-probe.mjs --base
timeout -k 5s 60s node /work/evidence/NX316c/net-caller-probe.mjs
```

BASE exit 0 đối với assertion giữ STATE, số gửi 0 nhưng vị trí đã NaN. Final exit 1 đúng assertion yêu cầu giữ STATE: pending true, vị trí 0 hữu hạn, số gửi 1 thay vì 0. Phân loại **NEW** đối với hợp đồng caller trong TASK 1. Hash net.js và hash phương thức giống nhau ở cả hai lượt; `caller-base.log`, `caller-final.log`, `failure-classification.json` lưu toàn bộ bằng chứng.

Do `net.js` được giao chỉ đọc rõ ràng, không sửa lén caller và không đổi false thành true để né assertion. Để đạt hợp đồng tích hợp, owner của net.js cần đặt guard pending độc lập với pulled trước đường gửi STATE. Cascade hiện có mô phỏng gate pending vô điều kiện nên xanh không chứng minh được nhánh invalid của caller này.

## A4 — Contracts, census và ownership

- REQUIRES/PROVIDES `export function createCorrector(`, `step(dt)`, `export const PULL_S = 0.15` đều khớp; SNAP_M vẫn 6. Script `check_scope.mjs` kiểm nguồn production chỉ khác đúng guard/chú thích.
- Lặp scoped git grep cho `createCorrector`, `PULL_S`, `SNAP_M`, `js/net/correct.js`: consumer hiện có đúng `tests/net/correct_cascade.test.mjs` (Read-only/test), `tools/qa/mp2_c1_unit.mjs` (Read-only/helper), `tools/i18n_js_baseline.json` (Read-only/data). Hit mới trong test riêng là ownership NX316c, không có incidental. Census ghi trong `consumer_census_exact_base.txt` và `source-diff-census-final.txt`.
- WRITE_SET cuối đúng ba tệp: `js/net/correct.js`, `server/test/nx316c_correct_dt.test.js`, `docs/NX316c_REPORT.md`. Không sửa `tests/**`, registry, fixture, cấu hình, thư viện, assets, symlink hay denylist. Test .js mới tự được server discover; không cần hàng census .mjs E10.
- Syntax changed JS và helper: mỗi lệnh `timeout -k 5s 60s node --input-type=module --check < <file>` exit 0. `git diff --check "$BASE"` exit 0. Diff/stat và kiểm tệp thường được lưu ngoài repo.
- Brand dùng đúng `scanBrandText` và `validateAllowlist` từ `tools/ci_brand_grep.mjs`, allowlist hiện có giữ nguyên; kiểm cả ba tệp thay đổi trước bàn giao. Kết quả cuối trong `scope-contract-brand.json`.
- `timeout -k 5s 180s node tools/check_i18n_js.mjs --ci --json`: BASE và final đều exit 0, cùng 9031 finding cũ toàn kho, ratchet pass; own path corrector 0 → 0, không finding mới. `i18n-comparison.json` ghi so sánh; baseline giữ nguyên.
- Hash chín tệp chỉ đọc, gồm net.js, cascade, helper, KNOWLEDGE, CLAUDE, allowlist, i18n baseline, protocol và route census, đều trùng BASE. Không đổi route/opcode; census consumer được chỉ định không có route regression cần chạy. Không kích hoạt route census live chỉ vì cạnh quét brand lan tới server; parser/syntax nằm trong fallback đã lưu.
- Lượt kiểm scope đầu gặp ENOBUFS do buffer mặc định nhỏ khi băm KNOWLEDGE; sửa riêng script bằng chứng lên 32 MiB rồi qua. Lexer JS của brand cũng từ chối glob Markdown chưa bọc backtick trong bản nháp; sửa cách trình bày glob rồi kiểm lại cả ba tệp qua, không thay scanner/allowlist. Các log ban đầu giữ nguyên, không phải lỗi runtime/test.

## A5 — Bàn giao và giới hạn

Báo cáo trong repo và bản `/work/evidence/NX316c/NX316c_REPORT.md` phải giống từng byte. `self_review.md` ngoài repo ghi từng TASK/A1–A5 → PASS/FAIL, lệnh, exit và bằng chứng; hợp đồng giữ STATE đánh FAIL, không tính màu xanh của test đơn vị thành GO. Primer accept-check chạy sau commit bàn giao và được lưu riêng; với báo cáo NO-GO, công cụ không chứng nhận nhánh kiểm dành cho GO.

```sh
timeout -k 5s 60s node /work/attach/primer/accept_check.mjs --tag NX316c --spec /in/task.md --out /work/evidence/NX316c/accept-check.json
```

Kết quả structural check và trạng thái Git cuối được ghi trong `accept-check.log`, `final-git.txt` và tự kiểm cuối. JSON thô lớn của hai lượt i18n được gzip sau khi đã so sánh; `i18n-comparison.json` giữ số đếm và own findings để đọc nhanh.

Không sửa tệp ngoài WRITE_SET. Không có thay đổi renderer/world nên không yêu cầu diag hoặc GPU. Chỉ có bằng chứng CPU xác định; không kết luận hiệu năng. Cần xử lý hợp đồng caller trước khi điều phối cho nhập runtime sau REL2_CUT.

## NX316c (2026-11-17)

Delta khung dùng để tiêu một phần CORRECT phải là số nguyên thủy hữu hạn và dương; delta lỗi cần trả false mà giữ nguyên vị trí, mesh, pending và stats. Kiểm no-op phải có bước hoàn tất hợp lệ sau đó để bắt lỗi tiêu vector/thời gian ngầm. Khi bool trả về diễn tả có chuyển động, caller phải kiểm pending độc lập nếu dùng pending để giữ STATE: false không đồng nghĩa phần kéo đã hết. Luôn đối chiếu guard đúng caller, không suy từ guard của một đường gửi khác hoặc từ mô phỏng cascade dùng gate mạnh hơn.

STATUS: NO-GO: preFrame vẫn gửi STATE khi dt lỗi trả false và pending=true; net.js được phân quyền chỉ đọc.
