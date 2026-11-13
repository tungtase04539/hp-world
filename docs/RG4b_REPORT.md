# RG4b — đổi tên API bị heuristic biển hiệu bắt

BASE: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`. Nhánh `mac/RG4b`. Host macOS arm64. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/RG4b` (`E`). Không push/deploy/cài gói/tác tử con; không dùng local noibo hoặc final_gate.log.

NO-GO: các đổi tên và chuyển material đã thực hiện trong WRITE_SET, nhưng lời gọi `k.sign` với object options toàn literal mà TASK 7 yêu cầu vẫn tạo hai lỗi source-context mới. Việc tách các literal cũng tạo bốn finding i18n mới ở hai trường. Literal bệnh viện được thử rồi hoàn nguyên đúng điều kiện TASK 8 vì thêm một finding i18n; hàng source-context cũ chuyển RG4a. Không sửa classifier, manifest, allowlist, baseline hoặc scanner để che lỗi. Selector còn phát hiện pin export chỉ đọc tại tests/v2/i1a_offgraph.test.mjs:22: BASE xanh, candidate đỏ vì đổi tên bắt buộc; không thuộc incidental do thêm file mới.

## Kết quả theo hàng log

Các số log bên dưới tham chiếu attachment build_pre1311a.err; phép đo quyết định dùng BASE ghim. `source_compare.json` lưu mọi lỗi trước/sau, kể cả tệp debug không phát hành.

| Hàng log / nguồn BASE | Sửa / vị trí candidate | Kết quả |
| --- | --- | --- |
| log 176–203; trust:66,73,76,83,88,96,97,112,129 (28 lỗi) | safety:12 `isAgeGroup`, safety:16 alias identity cho server; trust:9 và caller; teaInviteAllowed:108 `toGroup` | 28 → 0; không cần ageOf |
| log 207–209; shop_sim:207 (3 lỗi) | shop_sim:33,207 `priceInRange`; mã lỗi wire giữ nguyên | 3 → 0 |
| log 165–170; rep:324 và refresh callers (6 lỗi) | rep:141,261,324 `leaderboard`; URL `/board?` và query `board` giữ nguyên | 6 → 0 |
| log 164; rep:179 (1 lỗi) | chỉ dùng defaultPlaces đã đăng ký từ JSON import | 1 → 0; delta TASK 4 bên dưới |
| log 87–90; jobs4/board:25,27,30,37 | board:21 `renderJobOffers`, caller test đổi tên | 4 → 0 |
| log 121–122; school_kit:175 | school_kit:147 guard TypeError; :176 B.use nhận options.signMaterial | 2 → 0 |
| log 105,109,116; _dummy2/bvviettiep/quanhoa core/near | Builder:337 `lodTier`; toàn bộ caller, kể cả builder chain ở ds_chua_hang_doson:237 | các finding core/near biến mất; bk và PROFILE.band giữ nguyên |
| log 108; bvviettiep:118:309 | thử literal uppercase NFC, rồi hoàn nguyên khi i18n thêm finding | còn 1 → RG4a; task8-fallback.json |
| log 112–115; kit:288,289,1337,1338 | không sửa sink của sibling | còn đúng 4 Unresolved binding text/sub/title → RG4a |
| log 123–124; hai tên trường EN | literal sign factory đưa về caller, title vẫn literal | hai finding EN cũ → RG2; thêm hai lỗi object options tại thcsnq:6:49, thcstp:6:48 |

Census `E/census.txt` có 1394 dòng. Hai provider sản phẩm ở rep:141/261; fake provider g17a:64/77 đổi tên, fake solo boards-only :54 không gọi ranking. Không có provider cần sửa ngoài WRITE_SET. Các caller transport HTTP khác chỉ dùng player/goals/boards và giữ nguyên. `buildSchool` chỉ được gọi tại hai module trường; nx125 không tự xây options nên file đó nguyên byte. Comment renderBoard trong tools/qa/mac/l10n_overflow:858 không phải caller và không sửa. Xem census-analysis.json.

## Equality và delta TASK 4

`base_matrix.json`/`candidate_matrix.json` khớp byte: đủ 11 export trust, bảy nhóm tuổi, level 0–2, via none/code, 882 trường hợp DM, 336 trustFor với now cố định, 200 điểm giá. `base_lm.json` và hai cặp tệp theo tier ghi SHA-256 từng buffer theo material × bk (positions, normals, UV, colors, indices, night attributes), metadata/solid/collider/plant và canvas school_sign. Năm module: bvviettiep, quanhoa, ds_chua_hang_doson, thcsnq, thcstp; cả TIER 1/3 khớp byte. Chi tiết và SHA trong equal.txt/equality.json. Đây là kiểm CPU và tính tất định, không phải claim GPU/perf.

Product lifecycle:84/96 có thể nhận bảng khác qua params.tables, ctx.tables, readyClient.content.tables hoặc game.jobs4.tables. Rep nay luôn lấy nhãn từ content/v2/places.json đã đăng ký. Fixture CHO_SAT/EN injected không còn thay tên cho cho_sat_hall; nhãn VI của fixture vốn bằng nhãn phát hành nên assertion phân biệt chỉ áp dụng EN. Model/wire key, thứ tự request, thứ tự panel và no-mutation assertions giữ nguyên. Đây là delta hành vi được TASK 4 yêu cầu.

## Cổng và lệnh

Mọi lệnh dài qua `node E/deadline.mjs <giây> ...`; `E/run.mjs` ghi nguyên argv/cwd/tier/exit vào *.result.json. Helper ghi audit ancestry/cwd trước khi gửi tín hiệu. Regression dùng test-timeout 120000 ms, pages concurrency 1, other 2, server 4; danh sách file giữ nguyên selector. Các test browser có sẵn được chạy headless khi được chọn.

| Cổng | Kết quả / bằng chứng |
| --- | --- |
| A0 | 14/14 REQUIRES/REQUIRES_NOT; requires.json. Đã đọc CLAUDE, KNOWLEDGE §5b/§8, TEXT_RULE, TXP1/TXP2/CZP1 reports. |
| A1 | Census và snapshot hoàn tất. FAIL phạm vi: selector phát hiện export-source SHA pin tại tests/v2/i1a_offgraph.test.mjs:22 ngoài WRITE_SET; offgraph-comparison.json. |
| A2 BASE | exit 1, 0/1/0; base-red.tap liệt kê 42 lỗi source-context ở trust/shop/rep/jobs; không SyntaxError/export thiếu/skip. |
| A2 final ×3 | mỗi lượt exit 1, 6/3/0; a2-final1–3.log. Preload cũng 6/3/0, a2-preload.log. Ba assertion fail là release bvviettiep, chỉ-EN ở trường, và literal bệnh viện sau fallback. |
| A3 | FAIL: planBuild thực, cùng ngày 2026-11-13T00:00:00Z: 838 → 792; +2 / −48; source-context 650 → 608. 48 hàng mục tiêu được xóa; 790 lỗi còn lại giống hệt sau khi hạch toán riêng hai options refusals mới. Cổng zero-added không đạt; bvviettiep còn một hàng theo fallback. plan_compare.json. |
| A4 client/pages | lượt đầu 602/3/0; hai refusal build_pages có đối chứng BASE; assertion nx200 VI mới thêm đã sửa và rerun xanh cả plain/preload, 3/0/0 mỗi lượt. |
| A4 LM T1/T3 | mỗi tier 267/1/0; lỗi a10_lm_night:50 trên BASE giống candidate. Lượt T1 đầu chỉ timeout GPU lease; retry đã chạy đầy đủ qua gpulock. |
| A4 server | 23 file import trực tiếp từ census, 364/0/0; a4-server.log. |
| Brand | exit 0; a4-brand-final.log (0 hits, 77 allowed, 0 stale; content 0 hits/22 files). |
| i18n | BASE 9071, candidate cuối 9075 finding, cùng 1005 owner; exit 1. Thêm hai literal VI mỗi trường; i18n-compare.json và i18n-final.json ghi mã cuối; i18n-candidate.json/task8-trial.json giữ trial trước hoàn nguyên bệnh viện. |
| A5 | FAIL do test RG4b mới, i18n inventory và export pin; toàn bộ 723/1694 file chọn đã được thực thi, full=false. Lượt đầu exit 124; continuation đủ 340 file còn thiếu, exit 1. regression-coverage.json. |
| A6 | syntax 23/23, diff-check exit 0; đủ sáu Provides; không edit ngoài WRITE_SET; scope.json. |

## Regression và đối chứng

Lượt đầu hoàn tất 383 file; continuation qua runTests gốc hoàn tất 340 file còn thiếu, không có file ngoài selection. Literal continuation: `TEST_SELECT pass=4166 fail=15 files=340 ms=1544498 skip=14`. NX112 từ chối worktree bẩn tại assertion nguồn bằng HEAD; sau commit, hai file NX112/NX11 đạt 7/0/0 (postcommit-source-http.log). Các lỗi watchdog /proc trên candidate và BASE đều giữ assertion lỗi; chỉ fixture/worker thuộc cây tiến trình của chính lượt này, có cwd dưới worktree/E, mới được dừng. owned-signals.jsonl và *-tree-*.json giữ kiểm chứng. Không tín hiệu theo tên/port/SHA, không dọn process của job khác. Các PID fixture được ghi nhận trước timeout đều đã thoát (post-timeout-pids.json).

## Chi tiết hồi quy và giới hạn đối chứng

Dòng nguyên bản do runTests của attachment in ra, không tự tổng hợp thành dòng 723-file:

```text
TEST_SELECT pass=4166 fail=15 files=340 ms=1544498 skip=14
```

Lượt đầu `--base 11122f1d4be9bf832e9c150bca0ff5c97d86fc29 --run --no-cache --serial E/selector-serial.json --test-timeout 120000` bị deadline 2700 s ngắt tại NX83. Root/net đã hoàn tất 1438/12/9; v2 2985/18/2 (pass/fail/skip), cùng năm file Pages trước NX83. Tổng 383 file riêng biệt hoàn tất. Bỏ NX83 dở; chạy tiếp đúng bốn file Pages còn lại, 56 other, 280 server bằng runTests gốc, timeout 600000 ms/test và deadline 2700 s. Ba nhóm continuation lần lượt 106/6/0, 1092/1/8, 2968/8/6. Hợp file đủ 723, không file ngoài selection; một mapdata được runner gốc chạy cả register/plain như thiết kế. Không chạy full suite. Pages concurrency 1, other 2, server 4; các ca server nghi ngờ còn được chạy riêng với concurrency 1.

- Mới/do RG4b: ba assertion trong rg4b_renames; nx131_js_scan (bốn literal trường mới); i1a_offgraph:22 (BASE xanh, candidate đỏ). Không chỉnh pin ngoài WRITE_SET.
- base/env với diagnostic đối chiếu: a10 geometry hash; FIX2FU /proc watchdog; XB5bSL dispatch tape; NX86 Linux supervisor; world1 ridge hash; I1e /proc, NX07/NX75 supervisor; NX76 thiếu /opt/box/game-shot.mjs. lm-base-comparison.json và regression-failure-comparison.json giữ dữ liệu.
- Hai world-cache headless có cùng cổng từ chối vì thiếu horizon/land.png 404 trên hai tree, trong khi mọi phase/profile pass. browser-health-comparison.json so sánh failure fields và đường dẫn asset sau bỏ port lặp; không gọi các stream/timing khác nhau là byte-equal.
- NXJc/NXJcc native Start/focus đều xanh. Các test browser có sẵn chạy headless như selector; own test/gates mới là Node, không có claim GPU/perf.
- build_pages:175/:449 có diagnostic đầy đủ giống BASE, pages-base-comparison.json. glb_parts và NX83 giữ refusal kế hoạch phát hành cũ trên BASE. NX83 đã có lượt hoàn tất với giới hạn dài hơn, không dùng timeout ban đầu làm bằng chứng BASE.
- I1a restart /work và I1e /proc/self/task/.../children giống BASE, server-env-comparison.json. NX140 canary/RSS cũng đỏ trên BASE. NX112 và NX11 rerun trên HEAD sạch đạt 7/0/0; hai lỗi source-identity trước commit không bị gán base/env.
- G17b DOM có CSS parity assertion tại :164 trên cả hai tree nhưng viewport thất bại thay đổi giữa các lượt (selection 1280/day; rerun candidate 1280/night; BASE 390/night và 1280/night). Không có chứng cứ diagnostic BASE giống hệt cho đúng viewport selection, nên giữ phép đối chứng này chưa khép; không sửa file/CSS chỉ đọc và không dùng riêng nó làm lý do NO-GO.

Chuẩn hóa diagnostic chỉ gồm checkout path, temporary IDs, thời gian chạy, timestamp thoát owner, PID trong đường dẫn /proc và các frame giao callback pipe/onexit cuối của Node. Giữ assertion values, source/hash pin và application frames. Hai NX83 payload chứa transcript/timing thay đổi vẫn được lưu nguyên; không giả lập byte-equality. Các dòng so sánh chưa khép giữ rõ trong regression-failure-comparison.json.

Lượt base-server-env-invalid-cwd chạy nhầm từ base thay vì base/server bị loại khỏi mọi kết luận; đã chạy lại đúng cwd. Hai chẩn đoán BASE-only sớm (cityx và NX78) không thuộc số file hồi quy được tuyên bố. Mọi argv/cwd/exit, kể cả thử nghiệm không hợp lệ, giữ ở *.result.json.

Lệnh trọng yếu: `node --test --test-concurrency=1 tests/pages/rg4b_renames.test.mjs` (ba lượt + preload); `node E/plan_probe.mjs REPO COMMIT OUTPUT`; A4 giữ nguyên các danh sách được yêu cầu trong a4-client-pages/a4-lm-t1-retry/a4-lm-t3/a4-server.result.json; `node tools/ci_brand_grep.mjs`; `node tools/check_i18n_js.mjs --ci`. Tất cả có wrapper deadline; chỉ list test được chọn hoặc regression A4 được yêu cầu được tính vào acceptance.

## Incidental

Rename-only: g8_sim:43; g17a_client:64,77,86; ba nx128 jobs EN; pol1_ui; nx132_l10n_overflow. Kiểm nguyên byte sau phép thay tên trong scope.json đều đạt. Một thay đổi assertion được phép: nx200 test đầu (hai locale), chỉ kỳ vọng nhãn và kiểm injected label không override. Không sửa nx125, không sửa fixture census/registry ngoài WRITE_SET.

Worktree BASE đã được xác minh sạch ở SHA ghim và gỡ sau toàn bộ đối chứng (base-clean-status/base-removal.result.json, exit 0). Source commit giữ trailer Co-Authored-By theo yêu cầu; self_review.md ghi bảy mục FAIL và quyết định NO-GO.

## KNOWLEDGE đề nghị cập nhật

KNOWLEDGE.md chỉ đọc: §5b:1016 và :1019 nên minh họa selector gần bằng B.lodTier('near'), phân biệt với PROFILE.band cho moulding. BASE không có chuỗi B.band theo grep trực tiếp; không tự thêm bản sửa tài liệu ngoài phạm vi.

## RG4b (2026-11-13)

Tên API có thể khiến cổng chữ coi policy/LOD/transport là biển hiệu; đổi tên mọi caller và giữ alias identity cho server khép được các false positive mà không đổi policy. Object toàn literal vẫn là object ở named sign sink: phải kiểm bằng đúng rules của planBuild, không suy từ giá trị literal rằng classifier chấp nhận. Tách literal khỏi cặp vi/en còn có thể làm i18n ratchet tăng. Giữ test chứng minh cổng chưa đạt và báo delta; không sửa baseline/classifier ngoài quyền. Hash toàn bộ định nghĩa export là một hợp đồng riêng: đổi tên API làm pin I1a đổi dù ma trận runtime bằng hệt; WRITE_SET cần có owner của pin để khép được regression.

STATUS: NO-GO: TASK 7 thêm source-context/i18n; TASK 8 fallback; export pin tests/v2/i1a_offgraph.test.mjs:22 ngoài WRITE_SET đỏ
