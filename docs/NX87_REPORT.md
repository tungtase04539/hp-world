NXTd / NX87 — Hermetic overlap-parser contract tests (PLAN_NEXT5 NX87)

Báo cáo NXTd ban đầu được giữ làm lịch sử; kết quả vòng sửa NXTdF được ghi ở cuối tệp.

Kết quả kiểm thử mục tiêu đạt; toàn bộ nghiệm thu còn PARTIAL vì test chọn lọc, quét nhãn hiệu và kiểm tra khoảng trắng chưa xanh. Bằng chứng nằm trong `/work/evidence/nxtd/` (ký hiệu E bên dưới).

Dispatch HEAD / root BASE: `a2105f80c5c69456a9cd2996c92960ba346e1fa6`. Nguồn lịch sử: `befe55662fe198a2a87de5d15e347495db5896dc`. Node `v24.21.0`; Linux, hạn ngạch 4 CPU / 6656 MiB. Bắt đầu 2026-11-10 20:02:40 UTC. Commit mã: `2f2e0de`; báo cáo được commit riêng, không viết lại lịch sử. `dispatch.json` ghi HEAD trước sửa; `box-limits.json` ghi hạn ngạch thực thay vì số CPU mà hệ điều hành liệt kê.

Đã đọc primer, facts.md, ci.json, source_pins.json và upstream.json. `manifest-verification.json` xác minh đủ 45 tệp đính kèm; `source-pin-verification.json` khớp cả 23 nguồn tại dispatch. Bản sao các đầu vào này nằm trong E. Nhật ký CI lịch sử chỉ giúp chẩn đoán; các trường telemetry thiếu vẫn là chưa biết. `upstream.json` giữ nguyên hai dấu tích hợp lịch sử, không có bằng chứng CI mới hay cổng phụ thuộc phải chờ.

Chẩn đoán đã tái hiện: consumer gốc lấy mẫu và kiểm kê từ kho jobs ngoài repo. Trước mọi sửa đổi tệp hiện hữu, regression mới đã chạy nguyên consumer, đủ 68 test: 34 pass / 34 fail. Ca `real spec: A1.md` báo ENOENT; ca coverage cũng thất bại vì kho ngoài không đủ. Kho giả có dữ liệu đánh lạc hướng khiến các khẳng định quyền sai. Đây là lỗi hành vi thực, không phải lỗi export hay thất bại được ép trong helper. `base-red.tap`, `base-red.command.json`, `base-reproduction.json` và `base-children/` giữ lệnh, hash consumer chưa đổi, tên lỗi, stdout/stderr, trạng thái fixture, exit 1 / signal null. Regression ngoài có 7 test, 3 pass / 4 fail vì lỗi consumer chặn các vòng con. Sau khi hoàn thiện regression, một bản BASE niêm phong cũng chạy lại đúng hợp đồng cuối và vẫn đỏ: `base-final-contract.tap` cùng `base-final-contract/snapshot.json`. Các lần dựng harness ban đầu lỗi ngữ cảnh test hoặc trace được giữ riêng; chúng không được tính làm bằng chứng lỗi BASE.

Consumer đã dùng URL tương đối `import.meta.url` cho đủ 34 mẫu giữ nguyên byte: 29 dạng chính, G5a/G5b/G6a, mẫu unknown và cha XB5. Tên mẫu bị giới hạn basename; quyền kế thừa vẫn do parser sản xuất giải quyết. Coverage dựng thư mục scratch gồm đúng 320 spec cấp trên: 33 mẫu có quyền + 167 quyền đơn giản, một mẫu chỉ tham chiếu + 119 mẫu chỉ tham chiếu. Kỳ vọng độc lập là 200 parsed / 120 unknown; không suy số kỳ vọng từ đầu ra parser. Có bẫy `.md` dưới worktree lồng và các tệp `.txt`/`.json` ngang hàng. Các khẳng định `c.total >= 300`, `c.parsed >= 170`, tổng parsed/unknown và không đệ quy đều giữ nguyên, rồi bổ sung số đếm/tập tên chính xác.

Các API vốn nhận root dùng scratch rõ ràng; snapshot lỗi nhận log rỗng tường minh. Các callback scan/collect/write và hàng đợi giả vẫn giữ nguyên. Bash/grep chỉ thêm timeout 5000 ms, giữ nguyên output và exit kỳ vọng. Parser, daemon, scanner và chính sách sản xuất không đổi.

Regression chạy nguyên tệp consumer được sao chép cùng đúng các nguồn cần thiết, từ cwd không liên quan. Các biến đường dẫn công việc, thư mục cá nhân và thư mục tạm trỏ vào cây mới với kho jobs vắng hoặc giả. Preload trace/chặn đọc ghi ngoài root sở hữu, theo dõi truy cập kho giả, cấm tiến trình bất ngờ và SSH. Mẫu được xử lý như dữ liệu parser. Mỗi lượt consumer có deadline 10000 ms; regression có deadline 120000 ms. Supervisor Linux dùng subreaper, tín hiệu tới nhóm/descendant và wait4; kiểm tra deadline/abort thực tạo rồi thu hồi cả tiến trình cháu.

32 mutation thay đúng một đoạn quyền, ranh giới hoặc kế thừa trong mẫu thực, chỉ ở bản scratch. Mỗi mutation chạy đủ 68 test gốc và phải làm đúng assertion liên quan trượt; khôi phục được kiểm bằng hash và lượt pristine cuối. Ba dạng G5a/G5b/G6a bắt lỗi ở vòng service/transport cuối. `mutation-matrix.json` giữ đoạn thay, lỗi TAP đúng tên và cleanup. Thiếu A1 hoặc thiếu cha XB5 vẫn lỗi ENOENT qua consumer; đầu vào thiếu và cha không tìm thấy vẫn unknown, không bị bỏ qua.

Bảo toàn: đủ 68 tên test gốc (băm và so theo thứ tự), bảng 29 ca chính giữ nguyên hash, toàn bộ 148 dòng assertion ban đầu vẫn có mặt; hiện có 160 dòng assertion. Chỉ chuẩn hóa các đối số root mới và timeout được yêu cầu để so nguồn. `assertion-preservation.json`, fixture `original_inventory.json` và TAP giữ bằng chứng. Các phủ định đường dẫn, unknown/known, brace expansion, chu kỳ và đồ thị phụ thuộc, serial holds, release cursors, từ chối shell injection, lane routing, thay thế atomic và scan tranh chấp đều còn chạy. Không thêm skip/todo hay điều kiện né assertion.

Các lệnh nghiệm thu chạy từ `/work/repo`, không dùng pipe che exit; BASE là SHA dispatch ở trên, E là `/work/evidence/nxtd`. Mỗi dòng có tệp `.exit` và `.command.json` tương ứng ghi argv thực, thời gian, exit/signal và RSS tối đa được wait.

| Giai đoạn | Lệnh thực (BASE/E thay bằng đường dẫn đã định) | Exit / kết quả | Bằng chứng trong E |
| --- | --- | --- | --- |
| BASE trước sửa consumer | `timeout -k 10s 120s node --test --test-concurrency=1 --test-reporter=tap tests/nx87_overlap_fixture_contract.test.mjs` | 1, lỗi hành vi ở consumer; 6528 ms | base-red.tap, base-red.command.json |
| Regression cuối | Cùng argv như BASE | 0; 39/39, 0 skip/todo; 72787 ms | regression.tap, regression.command.json |
| Nguyên file gốc cuối | `timeout -k 10s 120s node --test --test-concurrency=1 --test-reporter=tap phaseD/tests/overlap.test.mjs` | 0; 68/68, 0 skip/todo; 1275 ms | original-1.tap, original-1.command.json |
| Lặp độc lập | `timeout -k 10s 2400s node tests/fixtures/nx87/repeat.mjs --runs 20 --out "$E/repeats.json"` | 0; original 20/20, regression 20/20 | repeats.json, repeat.log, repeats.command.json |
| Chọn test trước khi chạy | `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json` | 0; full=false, 89/1275 tệp | selection.json, selection.stderr |
| Test được chọn | `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 1 / signal null; 1609573 ms | test_select.log, test_select.command.json |
| Kiểm khoảng trắng | `timeout -k 10s 30s git diff --check "$BASE"` | 2; một dòng trống cuối mẫu lịch sử | diff-check.txt, diff-check.exit |
| Diff / trạng thái | `timeout -k 10s 30s git diff --stat "$BASE"`; tương tự `--name-status` và `git status --short --untracked-files=all` | 0 cho từng lệnh | diff-stat.txt, changed.txt, status.txt và các exit |
| Hợp đồng và nhãn hiệu | `timeout -k 10s 60s node /work/attach/NXTd-in/audit.mjs "$BASE"` | 1; bốn phát hiện giữ nguyên từ BASE | audit.json, audit.command.json |

Lặp mất 1412 giây, tuần tự, không thử lại để lấy xanh. Hai loại tiến trình đều có 20 lượt mới, luân phiên absent/misleading và cwd khác repo. Phân tích tất cả artifact trong `repeat-analysis.json`: 780 lượt consumer gồm 100 pristine đạt, 640 mutation lỗi đúng kỳ vọng và 40 lượt thiếu đầu vào lỗi đúng kỳ vọng. Mỗi lượt đủ tên/count gốc, không skip/todo, không đọc kho host, không vi phạm guard, không request còn chờ, không tiến trình hay root scratch còn lại. Mỗi consumer giữ riêng stdout.tap, stderr.txt, result.json và fs-trace.jsonl dưới `repeat-children/`. Fingerprint 46 nguồn/fixture không đổi trong phép lặp.

Thời gian consumer lớn nhất 3060 ms; regression lớn nhất 82955 ms, trong deadline. Đỉnh tổng RSS descendant quan sát được của regression là 274356 KiB (khoảng 268 MiB), consumer là 137400 KiB. Lấy mẫu 25 ms có thể bỏ lỡ đỉnh ngắn; wait4 maxRSS là cực đại từng tiến trình được đợi, không phải tổng RAM đồng thời của cả cây. Hai Socket khi consumer thoát là các pipe stdout/stderr; không còn active request. Selector ghi waited maxRSS 1449408 KiB; không có số đo đỉnh toàn hệ thống. `final-owned-roots.json` và `post-selected-processes.txt` xác nhận không còn root/tiến trình sở hữu sau các lượt cuối. Không suy ra hiệu năng game/GPU từ các số này; render/world diag không áp dụng.

Dòng tổng hợp nguyên văn:

```text
TEST_SELECT pass=881 fail=18 files=89 ms=1607391 skip=28
```

Không chạy full suite hoặc npm test. 28 skip thuộc các test được chọn ngoài NX87, được giữ nguyên trong log; cả hai file mục tiêu không skip. `selected-comparison.json`, `selected-failure-blocks.json` và các log BASE phân biệt:

| File lỗi được chọn | Kết luận và lỗi có tên | Bằng chứng BASE trong E |
| --- | --- | --- |
| tests/a14_phone_icons.test.mjs | Lỗi mới ở `A14: no remaining old icon folder or sprite references outside documentation history`: duy nhất mẫu A1.md dòng 8 giữ đường dẫn lịch sử. BASE sạch đạt 9/9, exit 0. | a14-base-plain.log / .command.json |
| tests/e10_hermetic_census.test.mjs | Lỗi kế thừa `E10 every pinned Git, host or box input declares its environment contract`: tests/npc5/nk1b.test.mjs thiếu khai báo host path. | selected-base-02.log, exit 1 |
| tests/gfx_xb5b5_contract.test.mjs | Lỗi kế thừa `immutable authored provenance, pass1/2 bytes, source words and no caller mutation`: hash js/gfx/street/wires.js khác pin bất biến. | selected-base-03.log, exit 1 |
| tests/j12b_spots.test.mjs | Lỗi kế thừa `two generator runs produce byte-identical checked-in outputs`: cùng cặp hash lệch trên BASE và cây cuối. | selected-base-04.log, exit 1 |
| tests/v2/g3a_isolation.test.mjs | Lỗi kế thừa `G3a current port integration boundary: default graph, flag, inert imports and contracts`: NX21_CRANE_LAYOUT tại 390x844. | selected-base-05.log, exit 1 |
| tests/v2/g3c_isolation.test.mjs | Lỗi kế thừa `G3c current port integration boundary: default graph, flag, inert imports and contracts`: cùng NX21_CRANE_LAYOUT. | selected-base-06.log, exit 1 |
| tests/v2/nx21_port_isolation.test.mjs | Cây cuối lỗi ordinary consumers, positive controls, source export và proof matrix; mọi tên/chi tiết giữ trong log. BASE hết deadline 120 giây, exit 124, không đủ đầu ra để phân loại toàn file; vẫn UNKNOWN. | selected-base-07.log / .stderr / .command.json |

Replay BASE dùng cùng exported runTests của selector và preload đúng nhóm; argv con lưu ở các tệp child-commands.jsonl. Lượt A14 đầu với liên kết thư mục dữ liệu gặp EISDIR do môi trường replay; bằng chứng đó vẫn giữ nhưng đã bị thay thế bằng BASE sạch không liên kết. Không dùng lỗi môi trường này để tuyên bố A14 kế thừa. Các worktree replay đều được gỡ và không còn descendant. Không sửa các test hay producer ngoài WRITE_SET.

Audit sau báo cáo kiểm 10 REQUIRES tại BASE và Provides của báo cáo tại cây cuối; tất cả khớp. REQUIRES_LOG được tách trong E để đối chiếu. WRITE_SET đủ 45 đường dẫn, chỉ một tệp hiện hữu thay đổi; không có đường dẫn lạ, production edit, asset hay phụ thuộc được thêm. Diff đầy đủ ở diff-stat.txt / changed.txt; scanner và allowlist giữ hash từ dispatch. Báo cáo kết thúc bằng Provides `STATUS: PARTIAL` và không phải cổng phát hành tự động.

Quét mọi tệp đổi dùng nguyên `scanBrandText` với `validateAllowlist` cho mã/JSON/HTML, `brandHits` cho prose; lỗi lexer đóng cổng. Bốn phát hiện chỉ ở các dòng kỹ thuật gốc 282, 335, 349, 358 của consumer, khớp byte với BASE; `brand-baseline-comparison.json` lưu cả raw hit và hash dòng. Tên test/assertion được yêu cầu bảo toàn nên không đổi. Các raw hit trong hai mẫu lịch sử vẫn hiện trong audit, chỉ được chấp nhận khi cả hash và index/token khớp đúng chứng cứ đính kèm; thay byte hoặc có hit mới sẽ mất chứng cứ. Không thêm ngoại lệ scanner.

`git diff --check` phát hiện dòng trống EOF tại tests/fixtures/nx87/samples/INFRA_OVERLAP.md:28. Mẫu khớp byte đầu vào và checksum; `input-whitespace.json` giữ hash và đuôi byte. Xén dòng sẽ phá hợp đồng mẫu. `brand-admission-proposal.json`, `a14-compatibility-proposal.json` và `input-whitespace.json` ghi phạm vi cần chủ sở hữu xử lý chính xác; chưa có trusted admission hay đầu vào được cấp lại. Các cổng còn đỏ không được tuyên bố đã qua.

Bài học sẵn để bổ sung KNOWLEDGE.md (tệp đó giữ chỉ đọc):

- Test parser đọc dữ liệu lịch sử cần resolve theo URL module và giữ provenance/checksum; biến môi trường host hoặc cwd không phải nguồn fixture.
- Kiểm kê deterministic cần thiết kế số known/unknown từ nội dung dự định, rồi kiểm cả tổng, tập tên và bẫy đệ quy; không lấy parser output làm expected.
- Khi lồng `node --test`, bỏ NODE_TEST_CONTEXT của tiến trình cha; guard ghi trace cần giữ hàm ghi gốc để tránh tự đệ quy.
- Negative control phải chạy consumer đầy đủ trên bản dữ liệu scratch; giữ tên test, stdout/stderr và cleanup ngay cả khi mutation hoặc timeout gây lỗi.
- Mẫu byte bất biến có thể xung đột scanner toàn repo. Giữ raw finding và phân biệt lỗi mới/kế thừa; chỉ chủ sở hữu mới xử lý hợp đồng ngoài phạm vi.

Báo cáo và mọi thay đổi được commit tại nhánh box. Kiểm tra sau commit bằng `node /work/attach/primer/accept_check.mjs --tag NX87 --report docs/NX87_REPORT.md`; kết quả lưu accept-check.log / .exit. Tự rà soát nghiệm thu cuối ở E/self_review.md. Với PARTIAL, checker cấu trúc không thay thế bằng chứng selected test còn đỏ.

Trạng thái bàn giao NXTd ban đầu: PARTIAL; test chọn lọc còn lỗi mới A14 và lỗi kế thừa; BASE NX21 chưa phân loại đủ; bốn raw brand hit gốc và EOF mẫu bất biến chưa được trusted admission.

## NXTdF — sửa tương thích A14 (2026-11-11)

BASE của vòng sửa: `a413c12104816a97f883296e30a2d5324fb8b9a5` (snapshot NXTd được giao, lịch sử Git đã làm phẳng). Node `v24.21.0`. Bằng chứng mới: `/work/evidence/NXTdF/`; các bằng chứng E của NXTd ở phần trên là lịch sử, không phải kết quả chạy lại của vòng này.

`phaseD/jobs/NXTd.md` và `phaseD/jobs/APPROACH_NXT.md` không có trong repo hoặc bộ đính kèm. WRITE_SET xác minh từ `/work/attach/NXTd-in/contracts.json`: `phaseD/tests/overlap.test.mjs`, `tests/nx87_overlap_fixture_contract.test.mjs`, `tests/fixtures/nx87/**`, `docs/NX87_REPORT.md`. Yêu cầu NXTdF hiện tại cho phép cụ thể việc thay đường dẫn lịch sử, cập nhật checksum đoạn trích và báo cáo. Vòng này chỉ đổi mẫu A1, metadata của mẫu và báo cáo này.

Đã đọc primer rồi chạy đúng `node --test tests/a14_phone_icons.test.mjs` trước khi sửa: **8 pass / 1 fail**, exit 1. Danh sách đầy đủ các hit từ assertion (chỉ một vị trí):

```text
tests/fixtures/nx87/samples/A1.md:8
```

Log đầy đủ: `a14-before.log`. Thay riêng đường dẫn trong dòng 8 bằng `assets/uikit/<old-icon-dir>/**`; dòng này vẫn là phần tiếp của bullet `Must NOT touch` bắt đầu tại dòng 7. Giữ nguyên tám dòng và danh sách quyền parse kỳ vọng. Regression hiện hữu kiểm checksum và độ dài đoạn trích nên `samples.json` cập nhật `excerptSha256` thành `7c75ff8eaf497d15b65dad35b11720c8eb282a966c647b119b4d446689515084`, `excerptBytes` từ 863 thành 872 và ghi rõ `excerptEdits`. Hash/độ dài spec nguồn, `sourceLines`, bảng includes/excludes và mọi assertion giữ nguyên; không tuyên bố đoạn trích còn trùng byte với spec nguồn.

Kết quả đã có:

| Kiểm tra | Lệnh từ gốc repo | Kết quả | Bằng chứng trong `/work/evidence/NXTdF/` |
| --- | --- | --- | --- |
| A14 sau sửa | `node --test tests/a14_phone_icons.test.mjs` | 9/9, không fail/skip/todo, exit 0; không còn hit | `a14-after.log` |
| Consumer gốc + toàn bộ regression NXTd mới | `NX87_EVIDENCE_DIR=/work/evidence/NXTdF/targeted-children node --test --test-concurrency=1 --test-reporter=tap phaseD/tests/overlap.test.mjs tests/nx87_overlap_fixture_contract.test.mjs` | 107/107 = 68 consumer + 39 regression, không fail/skip/todo, exit 0 | `targeted.tap`, `targeted.exit`, `targeted-children/` |
| Lặp độc lập | `node tests/fixtures/nx87/repeat.mjs --runs 20 --out /work/evidence/NXTdF/repeats.json` | original 20/20 và regression 20/20; exit 0; 698,140 giây | `repeat.log`, `repeat.exit`, `repeats.json.gz`, `repeat-analysis.json`, `repeat-children/` |
| Test chọn lọc | `node /work/attach/primer/test_select.mjs --base a413c12104816a97f883296e30a2d5324fb8b9a5 --run` | exit 1; 248 pass / 16 fail / 20 skip, 24 tệp; các lỗi đều có trên BASE | `test-select.log`, `test-select.exit`, `selected-comparison.json` |
| Đối chiếu năm tệp lỗi trên BASE | `runTests(worktree, files, {serialRes, groupConc})` và `loadSerial` từ chính `test_select.mjs`; worktree tách rời tại SHA BASE, không liên kết dữ liệu bị ignore | exit 1; 42 pass / 16 fail, 0 skip; cùng tên và số lần xuất hiện của tất cả ca lỗi | `base-failures.log`, `base-failures.exit`, `base-worktree.json`, `base-worktree-cleanup.log` |
| Hợp đồng / WRITE_SET / nhãn hiệu | `node /work/attach/NXTd-in/audit.mjs a413c12104816a97f883296e30a2d5324fb8b9a5` | exit 0; mọi REQUIRES/Provides khớp, 3 tệp hợp lệ, outside=[], 0 brand hit | `audit.json`, `scope.json` |
| Secscan | `node phaseD/jobs/secscan.mjs --branch HEAD --base a413c12104816a97f883296e30a2d5324fb8b9a5 --repo /work/repo` | exit 0; pass=true, hard=0, soft=0 | `secscan.json` |
| Khoảng trắng | `git diff --check a413c12104816a97f883296e30a2d5324fb8b9a5` | exit 0 | `diff-check.log` |

Phép lặp bắt đầu 00:58:20 UTC, kết thúc 01:09:58 UTC ngày 11/11; mỗi bộ chạy 20 tiến trình mới, luân phiên absent/misleading. Đủ 2140 test ở hai bộ ngoài, không skip/todo hay lỗi bất ngờ. 780 lượt consumer bên trong gồm 100 pristine xanh, 640 mutation trượt đúng kỳ vọng và 40 lượt thiếu đầu vào trượt đúng kỳ vọng; mỗi lượt đủ 68 ca gốc. Không đọc kho host, không vi phạm guard, không còn root scratch hoặc tiến trình sở hữu. Fingerprint 46 nguồn/fixture giữ nguyên suốt phép lặp. `repeat-analysis.json` kiểm lại toàn bộ kết quả con; `preservation.json` xác nhận toàn bộ bảng includes/excludes, 33 mẫu khác và các tệp test/parser không đổi. Không sửa assertion hoặc giảm yêu cầu kiểm thử.

Dòng selector nguyên văn của vòng sửa:

```text
TEST_SELECT pass=248 fail=16 files=24 ms=768631 skip=20
```

Năm tệp lỗi đều được chạy lại trên snapshot BASE bằng cùng bộ chạy và cách phân nhóm/preload của selector:

- `tests/e10_hermetic_census.test.mjs`: khai báo host path của `tests/npc5/nk1b.test.mjs`.
- `tests/j12b_spots.test.mjs`: output bộ sinh không khớp byte đã commit.
- `tests/v2/g3a_isolation.test.mjs` và `tests/v2/g3c_isolation.test.mjs`: hợp đồng `NX21_CRANE_LAYOUT`.
- `tests/v2/nx21_port_isolation.test.mjs`: cùng lỗi consumer, positive control, source export và proof matrix; lần này đã có đối chiếu BASE hoàn chỉnh.

Lượt BASE ghi `TEST_SELECT pass=42 fail=16 files=5 ms=199763`. `selected-comparison.json` xác nhận tập tệp lỗi và tên/số lần xuất hiện ca lỗi giống hệt; newFailedFiles=[], unknownFailedFiles=[]. 20 skip nằm ở các test khác do selector chọn, không thuộc A14/NXTd. Các log gốc được giữ đầy đủ. Không sửa lỗi kế thừa ngoài phạm vi và không dùng kết quả này để tuyên bố toàn repo xanh.

Không đổi A14 test, các test NXTd, parser sản xuất, Activities tabs, chess Board host API v1, fishing/kite hold split hoặc `js/mapdata.js`. Toàn bộ diff của vòng sửa chỉ có `tests/fixtures/nx87/samples/A1.md`, `tests/fixtures/nx87/samples.json`, `docs/NX87_REPORT.md`. Secscan chỉ chứng nhận diff NXTdF so với snapshot NXTd, không chạy lại chứng nhận gói NXTd ban đầu. Các hạn chế NXTd lịch sử ngoài finding A14 vẫn được giữ ở phần trên.

Commit sửa và báo cáo tạm: `a1ac1b7`; báo cáo hoàn tất được commit tiếp. Cổng nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag NXTdF --report docs/NX87_REPORT.md --out /work/evidence/NXTdF/accept-check.json`; log và exit nằm tại `accept-check.log`, `accept-check.exit`. STATUS dưới đây chỉ áp dụng cho vòng sửa NXTdF.

STATUS: GO: NXTdF đạt A14 9/9, NXTd 107/107, 20/20 lượt cho mỗi bộ, đúng WRITE_SET và secscan sạch; lỗi selector kế thừa đã đối chiếu BASE, không có lỗi mới.
