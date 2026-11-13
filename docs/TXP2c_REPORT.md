# TXP2c — bảng literal liên module theo commit

BASE: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`. Nhánh: `mac/TXP2c`.
Host macOS arm64, Node 24.22.2. E = `/Users/macstudio/hp-world-work/jobs-out/TXP2c`.
SHA-256 classifier: `d10c084900d9a6026478b40d4f706a8375d1f72eba4f81ba8b763c5fca15b5f3`.
Không push, deploy, cài dependency hoặc dùng tác tử con. Worktree đối chứng BASE trong E đã được gỡ sau kiểm tra; chỉ giữ log và artifacts của lượt này.

## Thay đổi

- `createSourceModules({read,list})` chốt danh sách module, memo source/parse/binding và chứng cứ theo provider. Chỉ dùng AST; không import hoặc thực thi module nguồn.
- Named/default/namespace import, query/hash, đường dẫn POSIX, const cấp module và tối đa bốn re-export hop. Mỗi root/nested container được kiểm qua mọi importer được phát hành, gồm module thứ ba, re-export và script HTML. Mutation, delete, destructuring-write, mutator, alias, store, return, spread, call escape hoặc dynamic namespace escape đều mất chứng cứ. Dynamic target không xác định và mã động từ chối proof; intrinsic bị thay/escape cũng không cấp authority.
- FLS của TXP2 giữ ngân sách 2048 member phân biệt / 65536 member evaluations, NFC, emission và policy từng literal. Origin từ module xuất có path/dòng/cột. Chỉ kích hoạt thêm nhánh FLS khi provider có giá trị literal; graph mở dừng index sớm và vẫn từ chối mọi root. Không có provider giữ hành vi TXP2. Trạng thái provider nằm trong private field, method chung ổn định để toàn bộ plan lặp lại vẫn deep-equal.
- `planBuild` tạo `rules.sourceModules` từ đúng `files` đã chọn của cây commit. Provider và bộ inspect dùng chung raw blob cache theo OID, qua git helper/readBlobBatches; cùng object chỉ đọc một lần. UTF-8/content scan, inspect, refs, sign policy, catalogue, allowlist, baseline và manifest giữ nguyên. `signFindings` và `checkContent` chỉ thêm đối số modules cho classifier. Diff đầy đủ: `wiring.patch`; 65 khai báo top-level khác nguyên byte.

## Chứng cứ A0–A6

`dl N ...` = `node E/deadline.mjs N ...`. Lệnh dài đều có timeout.

| Cổng / lệnh | Kết quả / bằng chứng |
|---|---|
| A0: đọc CLAUDE.md, phần KNOWLEDGE liên quan và docs/TXP2_REPORT.md; git show BASE:path | 6/6 hợp đồng đạt; requires.json. HEAD khởi đầu đúng BASE ghim. |
| A1: git grep -n -E 'checkContent\|signFindings\|classifySourceText' BASE -- tests tools | Exit 0; census.txt, trước sửa code. |
| A2 base: dl 900 node --test --test-concurrency=1 tests/pages/txp2c_modules.test.mjs | Exit 1 đúng assertion `TXP2c cross-module table refused`, source-context tại js/use.js; base-red.tap. Không SyntaxError, thiếu export hoặc skip. |
| A2 final cùng lệnh, ba lần | Exit 0, 16 pass / 0 fail / 0 skip cả ba; a2-final1.log–a2-final3.log. |
| A2 --import ./tests/net/register.mjs | Exit 0, 16/0/0; a2-preload.log. |
| A3: dl 1800 node E/paired_bench.mjs; ba lượt mỗi builder luân phiên, ngày cố định | PASS; paired-bench-meta.json, paired-bench.log, base-times.json, candidate-times.json; bảng dưới. |
| A3: dl 900 node E/residual_probe.mjs | Exit 0; plan_compare.json, residual_after.json. Probe dùng cùng nguồn commit và provider cùng snapshot; API thật và instrumentation trùng trên mọi module. |
| A4: dl 1800 node --test --test-concurrency=1 tests/pages/{nx17_text_context,nx17f_text_context,czp1_source_context,txp1_ui_text,txp2_finite_set,build_pages,glb_parts,rel2_brand_gate,rel2_release_blockers,rel1_headers}.test.mjs | Candidate và BASE đều 294 pass / 3 fail / 0 skip, exit 1; a4-candidate-final.log, a4-base.log. Ba tên lỗi cùng là hai public-plan assertions và deploy guard public-plan assertion; kế hoạch BASE có cùng 838 lỗi ở cả hai builder. |
| A4: dl 300 node tools/ci_brand_grep.mjs; thêm --json | Exit 0; 0 hits / 77 allowed / 0 stale. brand.json trùng byte BASE; SHA-256 `0f9d5cf1afa8f699c2e15cd2b5a201217ea9baf159c0075a32bf4caf5b03da06`; brand-compare.json. |
| A5: dl 180 node MAC_ATTACH/test_select.mjs --base BASE --json --no-cache | Selector yêu cầu FULL: tests/pages/fixtures/txp2c/.gitignore được 44 test dùng (> 40). Lưu selection.json; không chạy full suite. |
| A5: dl 2700 node E/selected_regression.mjs run | Exit 124 sau khi hoàn tất root/net và v2 (153 tệp), trong lượt pages; các fixture Linux đã giữ loop. Hai nhóm hoàn tất có summary trong selector-completed.json. |
| A5: dl 2700 node E/selected_regression.mjs resume | Exit 128 do checkpoint có chủ đích: hoàn tất pages/other và 126 tệp server, rồi dừng trước timeout. TMPDIR=E/tmp; ancestry/cwd của từng PID được xác minh trước tín hiệu. |
| A5: dl 2700 node E/selected_regression.mjs server_tail | Exit 1; chạy riêng 112 tệp server còn lại, từ file đang dở để giữ đủ case; API selector nguyên bản, concurrency=1, full=false. Dòng tổng kết bên dưới; ba lỗi NX140 khớp BASE. |
| A6: dl 60 node E/a6_review.mjs; node --check; git diff --check | PASS ở lần kiểm hiện tại; a6.json, wiring.patch, diff-stat.txt. Provides đủ; test tự nạp register đầu tệp. |

Các ca mới kiểm generic reads (for-of, forEach, index loop, member), default/namespace, bốn hop và red twin năm hop, non-shipped target, brand token chọn lúc chạy, mutation/escape ở mọi importer/nested container, dynamic/HTML, intrinsic, budgets, source origins và cache độc lập. Git fixture A/B/C/D kiểm dirty data, ref khác và thứ tự gọi; plan A generic đạt, B có token bị từ chối tại use.js và raw brand scan; C importer mutator bị từ chối; D loại data.js khỏi ship bị từ chối. Ca đo Git thật kiểm mỗi OID đúng một lần, kể cả hai path chung OID.

## So sánh kế hoạch cùng BASE

| Chỉ số | BASE builder | Candidate builder |
|---|---:|---:|
| Module JS/MJS/HTML được chọn | 1028 | 1028 |
| Source-context errors | 650 | 650 |
| Lỗi khác | 188 | 188 |
| Tổng lỗi | 838 | 838 |

ADDED = 0; REMOVED = 0. Non-source added/removed = 0/0. Removed theo class/tệp: không có. Relieved = 0; removed-without-proof = 0; relieved-without-removal = 0; instrumentation parity mismatches = 0. Cả hai chiều yêu cầu A3 đạt.

Residual: 646 non-literal, 4 needs-provider. Bốn dòng còn lại:

| Site | Giải thích |
|---|---|
| js/interior/scene.js:65:269 | Dynamic import target is not a literal: js/gfx/lm/index.js |
| js/interior/scene.js:69:195 | Dynamic import target is not a literal: js/gfx/lm/index.js |
| js/life.js:409:537 | Dynamic import target is not a literal: js/gfx/lm/index.js |
| js/life.js:410:109 | Dynamic import target is not a literal: js/gfx/lm/index.js |

Provider không thể chứng minh mọi importer read-only khi đích dynamic import chưa xác định. Các fixture hữu hạn có graph đóng đạt đầy đủ; BASE giữ nguyên 650 source-context errors.

| Builder | Run 1 (s) | Run 2 (s) | Run 3 (s) | Median (s) |
|---|---:|---:|---:|---:|
| BASE | 68.377 | 73.999 | 63.146 | 68.377 |
| Candidate | 67.816 | 62.655 | 55.426 | 62.655 |

Ratio 0.916×; delta -5.722 s. Đạt cả giới hạn 1.5× và +30 s.

Cửa sổ trước tối ưu có BASE median 47.969 s và candidate median 85.040 s, không đạt khi so hai thời điểm. Giữ nguyên số liệu trong before-optimization-base-times.json / before-optimization-candidate-times.json. Sau thay đổi loại lượt FLS vô ích và dừng index khi đã không thể cấp authority, đo lại cả hai builder luân phiên trên cùng host; BASE ở cửa sổ cuối là 63–74 s. Bảng cuối dùng đủ ba lượt mới của mỗi builder, không dùng chênh lệch giữa các cửa sổ để quy riêng mức tăng tốc cho tối ưu.

## Regression và base/env

SELECTOR_FULL_SKIPPED: tests/pages/fixtures/txp2c/.gitignore được 44 test dùng (> 40). Đặc tả cấm full suite; chọn riêng từng changed file rồi hợp lại, đối chiếu selectedBeforeFull của selector; 459 tệp. Danh sách và count theo tệp: selection-reduced.json. selection-coverage.json xác nhận thêm báo cáo/.gitignore không thêm hoặc mất test so với lựa chọn đầu. Dùng nguyên planRuns/runTests của attachment, đặt concurrency=1 và timeout từng test 180 s.

Hai nhóm hoàn tất trước timeout: root/net 625 pass / 13 fail / 3 skip (79 tệp), v2 800 pass / 8 fail / 1 skip (74 tệp). Lượt resume hoàn tất pages (16), other (52) và 126 file đầu của nhóm server. final-server-selection.json ghi checkpoint tại PID worker và file nx111_social theo thứ tự Node --test-concurrency=1: 347 tệp đã hoàn tất + 112 tệp chạy tiếp, hai tập không giao nhau và hợp đúng 459 tệp. File đang dở được chạy lại đầy đủ. Dòng TEST_SELECT dưới là lượt server cuối; số liệu các nhóm trước được giữ riêng, không tạo dòng selector giả.

```text
TEST_SELECT pass=1198 fail=3 files=112 ms=1398987 skip=3
```

Các lỗi môi trường được tái hiện trên BASE cùng Mac, không đổi test chỉ đọc:

- FIX2FU: ba lỗi scandir /proc và giữ fixture loop; base-watchdog.log / base-watchdog-controller.log.
- I1e detached-grandchild: /proc ENOENT; base-i1e.log / base-i1e-controller.log.
- CITYX deck: lệch 1 ULP ở phép strictEqual, lặp qua hai context import; base-root-failures.log.
- NX78: thiếu /usr/bin/prlimit; NX86: thiếu prctl; base-root-failures.log.
- NX07 migration scope (2) và NX75 lifetime (4): Linux /proc/prctl supervisor; base-v2-failures.log. NX83 lifetime (3): delayed-Git/owned-process fixtures cũng thất bại trên BASE; base-nx83.log.
- I1a durable reopen / I1e startup timeout: đối chứng riêng hai file trong server-prefix-failures.log và base-server-prefix.log.
- NX140: cả ba assertion khớp BASE; resource-baseline cùng child-rss-ceiling. nx140-compare.json giữ source line, actual/expected và failure code.
- Ba assertion public-plan của A4: cùng lỗi trên BASE, được đối chứng bằng plan_compare.json.

E9 real-font browser check được selector chạy headless theo MAC RULES; không có claim GPU/perf từ lượt này. Node preload dùng gpulock chung / ANGLE Metal. Fixture watchdog cần dọn PID của chính lượt test; mỗi tín hiệu có kiểm ancestry/cwd trong owned-signals.jsonl. Một lượt selector dự phòng bị dừng vì trùng lượt đang tiếp tục; selector-final.log không dùng làm kết quả cuối.

Lỗi A14 EISDIR đầu lượt do Git repo tạm của test mới xuất hiện đúng lúc census quét; đã thêm .gitignore riêng fixture, giữ cleanup t.after. Chạy đồng thời A2/A14 sau sửa: 16/0/0 và 9/0/0; a14-fixed.log. Các lỗi pin nguồn NE/SW xanh BASE 17/0/0, cần cập nhật đúng hai dòng SHA trong snapshot; proposed-incidental.patch.

NX48 phát hiện provider có closure method enumerable làm hai public plan khác identity. Đã chuyển trạng thái sang private field và dùng method chung; deep-equal toàn bộ plan A/B trong test mới đạt, NX48 riêng đạt 54/0/0 (nx48-fixed.log); BASE của NX48 cũng đạt. Các red cases của test mới vẫn bắt source-context + unknown với reason; nonLiteral có kiểm vị trí khi nhánh FLS đã được thử.

Validation bổ sung ba dạng export của namespace từ await import. Trước sửa, dynamic-namespace-before.log đỏ 15 pass / 1 fail vì namespace export chưa bị coi là escape; guard hiện từ chối exported binding trước khi dùng namespace. Đây là sửa nhánh đã có trong validation, không mở thêm dạng relief. A2 sau sửa đạt 16/0/0 ba lần và preload; A3/elapsed/A4 được chạy lại trên source SHA cuối.

Phân loại toàn bộ lỗi thô theo các nhóm đã hoàn tất và prefix server: `{"resolved-own":2,"base/env":25,"pending-pin":2,"base/inherited":3}`; regression-normalization.json ghi từng tên test và đối chứng. Các lỗi A14/NX48 đã sửa có lượt xanh riêng. Hai lỗi pin SHA là lỗi mới chưa được phép sửa; không gán base/env cho chúng.

## Incidental

Chưa sửa ngoài WRITE_SET. Hai pin SHA của snapshot NE/SW cần làm rõ phạm vi vì ngoại lệ Incidental chỉ nói rõ các thay đổi do tệp mới tồn tại; đây là đổi byte của nguồn hiện hữu. Câu hỏi cùng diff hai dòng đã gửi; vẫn chờ trả lời.

## TXP2c (2026-11-13)

Authority liên module cần cả nguồn bất biến theo commit lẫn kiểm identity của container qua mọi importer. Object.freeze không thay thế được chứng minh nested container/escape. Không xác định được dynamic import target thì graph chưa đóng và chứng cứ vẫn unknown.

Cache provider phải dùng raw blob theo OID cùng bộ inspect; cache source riêng rồi đọc lại khi inspect vừa tăng chi phí Git vừa dễ trộn byte trước/sau transform. Snapshot pin SHA kiểm tính hiện tại phải được cập nhật trong phạm vi được duyệt; không nới assertion hoặc bỏ pin.

STATUS: NO-GO: hai pin SHA ngoài WRITE_SET chưa được cho phép cập nhật
