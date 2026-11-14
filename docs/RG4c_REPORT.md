# RG4c — chữ hiệu ứng cờ từ bảng UiText

BASE: `ab17d672584da1864bf8b96cc1fec941e94fa69c` (snapshot noibo một commit). Commit mã candidate: `8324053636c447e3b3d34ec62d6d74fd18392494`. Bằng chứng: `/work/evidence/`. Linux x64, Node-only cho cổng riêng. Không cài gói, tạo tác tử con, push hoặc deploy.

RG4c chuyển chữ hiệu ứng sang UiText từ JSON đã đăng ký. Các caller vẫn giữ điều kiện có/không matingWord; bảng chọn chữ chiếu hết theo style standing/disc. HUD DOM nhận lại chuỗi qua uiPlain; stop và DOM win giữ nguyên. Không sửa policy, allowance, shared API hoặc board-hud.js.

## Điều kiện và phạm vi

A0: 11 REQUIRES có mặt và hai REQUIRES_NOT đều đúng trên blob BASE (requires.json). REQUIRES_LOG thuộc gate tích hợp máy chủ; nhật ký đó không được đưa vào snapshot một commit, nên không tuyên bố đã đọc/xác minh lại log tại hộp. Không đọc hoặc tạo final_gate.log. Đã đọc primer, CLAUDE.md, phần liên quan của KNOWLEDGE.md, TEXT_RULE, MAC_RULES và ba báo cáo tiền nhiệm.

A1: census.txt ghi trước sửa nguồn. BASE plan không có include khớp would-be path. Manifest thêm đúng một row: glob = `content/act3d/effect_words.json`, why = `RG4c chess effect words, UiText table`. Toàn bộ row/thuộc tính khác giữ nguyên; không thêm glob rộng.

| Hàng refusal gốc | Site BASE hiện hành | Candidate |
| --- | --- | --- |
| textures.js:126:105 — fillText(word) | textures.js:130:105 | textures.js:130 — drawUiText(ctx, t, 0, 0, Infinity) |
| textures.js:173:55 — forwarder | textures.js:177:55 | textures.js:178 — drawEffectWord(t,style,scale) |
| textures.js:174:466 — banner fillText | textures.js:178:466 | textures.js:179 — drawUiText(ctx, t, 0, 0, W-70*scale) |

Đo chữ tại textures.js:129 dùng uiPlain(t); khóa cache tại :177 giữ giá trị chuỗi như BASE. chess-fx đăng ký WORDS tại :8, fxText tại :25; showWord tại :100 chuyển uiPlain cho HUD. Bảng có đúng bốn COPY key và hai mate key; tests so byte/NFC với COPY và source của chess-game/xq-game/seat.

Incidental: F11 chỉ đổi import và đối số sang UiText `drawn`; phép đảo diff chứng minh assertions/toàn bộ phần khác trùng byte BASE. Chú thích không chứa giấy phép được rút gọn trong hai nguồn để giữ ngân sách act3d `225263 < 225280` byte và giữ shader chess-fx.js:21. Các chú thích giấy phép giữ nguyên. Không có incidental ngoài WRITE_SET. board-hud.js SHA-256 `3c60457aa6fca9d0707b68682d6c2e5db89b7534564808d1d5194195ddeebbca` trùng BASE.

## Lệnh vẽ và gate phát hành

Harness giống nguyên source giữa runner BASE và test candidate; Proxy ghi mọi lệnh cùng fillStyle/strokeStyle/font/lineWidth/textAlign/textBaseline/transform. Có 216 trường hợp: 12 chữ/ngôn ngữ × 4 style × 2 scale cho drawEffectWord, cộng 12 × 5 style (gồm banner) × tier 2/1 cho wordTexture, gồm cả cache trùng chữ. measureText = 41 × số code point.

BASE và candidate đều 829425 byte, SHA-256 `2569f71855c09d81f20aafa3eeb6d3048f8634c7a9d25982030742297fdf4d4c`; cmp bằng hệt. Chứng cứ: oplog_base.json, oplog_cand.json, oplog_compare.json; BASE chạy plain strings trên worktree ghim. Ca đỏ đầu tiên có đúng ba Unresolved binding word, thất bại bằng assertion, không SyntaxError/missing export/skip (base-red.tap). Bản test cuối đầy đủ cũng được chép sang worktree BASE để kiểm assertion-red (base-red-expanded.log), rồi xóa bản chép. Lượt candidate có nhãn ban đầu base-red-final được đặt nhầm từ cwd /work/repo: nó đạt 8/0/0 và chỉ được dùng làm a2-final4, tuyệt đối không làm bằng chứng BASE; argv/cwd và alias được giữ tại final-guard-run-alias.json.

| Release plan | BASE | Candidate |
| --- | ---: | ---: |
| Planned paths | 2081 | 2082 |
| Tổng errors | 2781 | 2778 |
| source-context | 50 | 47 |
| Ngoài source-context | 2731 | 2731 |
| ADDED errors | — | 0 |
| REMOVED errors | — | 3 |

A3 chạy planBuild trên blob của từng commit, cùng ngày cố định và provider plan.rules.sourceModules; probe cũng gọi checkContent/releaseText trên toàn bộ code có OID. Raw multiset của toàn release plan chỉ mất ba hàng word, không thêm hàng nào trong bất kỳ tệp nào; không cần chuẩn hóa dòng để đạt kết quả đó. JSON mới được ship, không có missing-ref/error cho bảng. ASSETS_SHA không có local là cùng một lỗi môi trường trên hai commit.

Các hàng textures.js còn lại, giữ nguyên cả dòng/cột/nội dung/multiplicity:

| Candidate diagnostic | Đối chiếu |
| --- | --- |
| `js/act3d/textures.js:50:20: source-context: Computed member in text flow` | trùng BASE |
| `js/act3d/textures.js:51:18: source-context: Computed member in text flow` | trùng BASE |
| `js/act3d/textures.js:155:105: source-context: Computed member in text flow` | trùng BASE |
| `js/act3d/textures.js:155:105: source-context: Computed member in text flow` | trùng BASE |

## Kiểm thử

Tất cả lệnh dài chạy qua GNU `timeout -k 2` (runner run.py ghi argv/cwd/exit/thời gian vào commands.jsonl). a4.mjs chỉ bung đúng 20 tệp A4 của đặc tả; không tệp nào thiếu trên BASE.

| Lệnh / bằng chứng | Kết quả |
| --- | --- |
| oplog_base.mjs, BASE/candidate, dl180; cmp | exit 0; byte-identical |
| BASE failing-first / expanded full-file test, dl900 | exit 1 theo assertion; 1 fail / 8 fail; 0 skip/load error |
| plan_probe.mjs, BASE và commit candidate, dl900; gate_compare.py | cả ba exit 0; plan có lỗi kế thừa, delta -3/+0 |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rg4c_effect_word.test.mjs, dl900, ba lượt | 8 pass / 0 fail / 0 skip mỗi lượt; a2-final4/5/6.log |
| Cùng test, plain node --test, dl900 | 8/0/0; a2-plain-final.log |
| F11 + allocation smoke, dl180 | 12/0/0; runtime-smoke.log |
| node /work/evidence/a4.mjs, dl1800, BASE và candidate | Cả hai exit 1; cùng 396 pass / 5 fail / 4 skip; a4-base.log, a4-candidate.log |
| ci_brand_grep.mjs, dl300, hai cây | 0; 0 hits; content 34 → 35 tệp |
| check_i18n_js.mjs --ci, dl300, hai cây | 0; byte-identical; 9050 finding kế thừa |
| check_i18n_content.mjs --ci, dl300, hai cây | 0; cùng 167 finding, 374 → 375 tệp; 0 mới |
| node --check trên bốn JS/MJS; git diff --check; scope/Provides | 0; a6.json; diff-stat.txt |

Năm lỗi A4 kế thừa: hai assertion gfx_patch_audit (X0a/NX227), CZP2 HEAD thiếu module edge, TXP2b textures còn bốn GLYPHS refusal, và TXP2b legacy alias. Bốn chẩn đoán trùng sau chuẩn hóa đường dẫn/timing/RSS; textures chỉ mất ba hàng RG4c được yêu cầu (a4_compare.json, a4-textures-delta.txt). Bốn skip trùng BASE: ba ASSETS_SHA và một REL1 deploy-input/history thiếu. Không sửa/nới assertions để xanh.

## Hồi quy được chọn

| Nhóm | Tệp trực tiếp | Pass | Fail kế thừa | Skip | Todo kế thừa |
| --- | ---: | ---: | ---: | ---: | ---: |
| root | 98 | 696 | 24 | 13 | 1 |
| v2 | 62 | 618 | 31 | 2 | 0 |
| pages | 28 | 453 | 4 | 6 | 0 |
| other | 49 | 723 | 7 | 14 | 0 |
| server | 238 | 106 | 741 | 2 | 0 |

Tổng footer: 2596 pass / 807 fail / 37 skip / 1 todo, 0 cancelled. Trong 741 fail server có 740 diagnostic chi tiết và một parent G8 N3 tổng hợp lỗi của hai subtest; raw prefix/children và số lần xuất hiện đều khớp BASE (regression-server-compare.json). Không bỏ parent khi đối chiếu số đếm.

`test_select --base ab17d672584da1864bf8b96cc1fec941e94fa69c --json --no-cache`: 475 tệp, full=false. Không chạy FULL. Biến HPW_TEST_CONC giới hạn các nhóm cần thiết theo RAM; root/v2/server giữ serial. Lệnh yêu cầu dl2700 --run đã chạy trước commit mã; lượt này exit 124. Continuation chỉ chạy 315 tệp còn lại, exit 1 do các lỗi kế thừa; kết quả ghi nguyên trong regression_summary.json.

```text
TEST_SELECT pass=1282 fail=752 files=315 ms=2331605 skip=22
```

Tất cả 475 tệp đã hoàn tất theo coverage trong regression_summary.json; mọi ca lỗi đều có đối chứng BASE, 0 ca lỗi mới. Lệnh bắt buộc dl2700 hết hạn124 khi đang ở Pages; root98 và v262 đã hoàn tất. Toàn bộ Pages28 được chạy lại từ đầu trong continuation, rồi Other49 và Server238; không dùng kết quả Pages bị ngắt để tính coverage. Dòng TEST_SELECT của continuation là tổng315 tệp còn lại, không phải một dòng tổng475 tự dựng. Tổng475 được đối chiếu bằng danh sách đường dẫn, footer từng nhóm và BASE failure replays. BASE rerun chỉ chọn các tệp lỗi, dùng runTests nguyên bản, không chỉnh selector. Chẩn đoán chỉ chuẩn hóa root/temp path, thời gian kiểm thử/boot elapsedMs, PID cảnh báo Node/subprocess và RSS; giữ actual/expected của assertion. Raw delta riêng tại server-diagnostic-delta.txt cho hai ca I1g chỉ khác elapsedMs/PID; 740 diagnostic server và parent tổng hợp đều có đối chứng, multiset không thêm lần xuất hiện nào. Các khác biệt do ba refusal RG4c bị xóa được ghi riêng. Root có một todo có sẵn; test RG4c/F11 không thêm todo/skip. Các thiếu dependency/history/data và fixture GPU đều được giữ trong log, không tự cài hoặc bù dữ liệu môi trường đang thiếu. Fixture browser do selector chọn đã thử headless theo runner sẵn có; không dùng làm phép đo GPU/perf hay cổng riêng.

Cgroup đã ghi nhận oom=2, oom_kill=2 ở thời điểm kiểm tra có nhiều plan đồng thời (resource-events.json); không xác định được tiến trình nào từ bộ đếm đó. Các lượt plan sau đó được hạn chế chạy đồng thời; đối chiếu các ca lỗi và trạng thái tiến trình trong regression_summary.json không bỏ qua hoặc gán lỗi mới cho BASE theo giả định. Số liệu này không được dùng để suy ra hiệu năng render.

## Tự duyệt và bàn giao

self_review.md kiểm đủ TASK 1–6, A0–A6 bằng PASS/FAIL + lệnh + evidence. Sáu tệp mã/nội dung/test khớp feature_freeze.json (runtime hoàn tất 02:16:59 UTC; guard assertion BASE cuối được ghi trong feature_freeze.json trước T+70); mọi thay đổi nằm trong bảy đường dẫn WRITE_SET. Báo cáo docs và OUT bằng hệt byte. accept_check được chạy sau commit bằng --no-tests: chỉ kiểm điều kiện tĩnh, không tuyên bố nó chạy lại 475 tệp; toàn bộ cohort đã chạy và đối chiếu trước commit theo A5. Kết quả lệnh được ghi trong accept-check.log / accept-check.json. Giữ các lỗi phát hành kế thừa hiển thị, không tuyên bố release plan toàn dự án đã xanh.

## RG4c (2026-11-13)

Giữ UiText xuyên qua forwarder và cache; đo bằng uiPlain, vẽ bằng drawUiText, chỉ mở chuỗi tại biên HUD DOM được hợp đồng cho phép. So op-log cần ghi trạng thái bút/font/transform tại từng lệnh và cache trùng chữ, vì cùng nội dung chưa đủ chứng minh cùng hình vẽ. Khi sửa module gần trần byte hoặc có oracle dòng nguồn, rút chú thích không chứa giấy phép và giữ site shader trước khi chạy lại A4. Giữ nguyên refusal ngoài phạm vi và đối chiếu chúng bằng multiset, không dùng allowance hoặc sửa checker.

STATUS: GO
