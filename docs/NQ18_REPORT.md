# NQ18 — Danh tính và hoạt động theo vai

Base ghim: `bcfc73bb71fc83e4126dd3aafa8943546865122d`. Nhánh: `mac/NQ18`.
Môi trường: macOS arm64; bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NQ18`.

## Kết quả admission

A0 không đạt: `git show bcfc73bb71fc83e4126dd3aafa8943546865122d:js/shared/ui_text.js`
báo đường dẫn không tồn tại. REQUIRES `export function drawUiText\(` không khớp.
Theo quy tắc A0 «a miss is NO-GO», chưa triển khai runtime NQ18. Không sửa
phụ thuộc TXP1a nằm ngoài WRITE_SET và không giả UiText để thay phụ thuộc này.

`requires.json` ghi từng biểu thức và kết quả trên BASE. Hợp đồng NQ00 có sẵn;
record `NOIBO_MERGED NQ00…` không được cung cấp trong đầu vào. Không đọc
`final_gate.log`; kiểm tra commit body chỉ là chẩn đoán, không thay admission log.

## TASK và phạm vi giao nộp

Commit chỉ có báo cáo này. Chưa tạo roles.json hoặc bốn module runtime.
Probe đỏ được giữ tại evidence `nq18_role.test.mjs`, đã tháo khỏi checkout
trước khi chạy selector. Không đưa test cố ý đỏ vào commit.

| Yêu cầu | Kết quả | Bằng chứng / phần còn thiếu |
| --- | --- | --- |
| TASK 1: nội dung vi/en | FAIL — dừng tại A0 | Chưa tạo roles.json |
| TASK 2: parseKhoa và identity | FAIL — dừng tại A0 | Chỉ có probe đỏ; chưa xuất API |
| TASK 3: picker | FAIL — dừng tại A0 | Chưa triển khai DOM, focus hoặc dispose |
| TASK 4: nametag | FAIL — thiếu TXP1a | Chưa dựng Sprite hoặc vẽ UiText |
| TASK 5: hoạt động theo vai | FAIL — dừng tại A0 | Chưa triển khai tiến độ, bus hoặc UiText welcome |
| TASK 6: kiểm thử đầy đủ | FAIL — chưa triển khai runtime | Probe chỉ chứng minh hai lỗi đầu, không thay coverage toàn TASK |

Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan, DESIGN §2/§6 qua đúng attachment,
và `/Users/macstudio/hp-world-work/jobs-out/TXP1/TEXT_RULE.md`. KNOWLEDGE.md
giữ nguyên; bài học ghi cuối báo cáo theo yêu cầu công việc.

## Hợp đồng đã xác minh, chưa phải API giao nộp

NQ00 dùng `CustomEvent('hp3d:nq', {detail:{type,...}})`; trường authoritative
là `seat {cell,seatId}`, `ceremony_phase {phase}`, `badge_earned {badgeId}`.
EVENT_TYPES đóng và chưa có `role_set`/`role_task`: khi triển khai, NQ18 cần
xuất phần mở rộng riêng cho NQ13, không sửa contract.js.

Anchor có sẵn trong SITE: flagpole `{x:-241.235,z:246.688}`, plant
`{x:-229.131,z:273.754}` là điểm cây trong sân được NQ00 ghi nhận. Anchor
trong lớp và seat lấy từ injection của NQ13/NQ02 khi triển khai.

Các chữ ký yêu cầu còn thiếu: `parseKhoa(input,nowMs,role)`,
`createIdentity({storage,now,emit})`,
`createRolePicker({doc,L,strings,identity,onDone})`,
`shouldPromptOnEnter(identity)`, `createNqNametag({THREE,parent,lang,makeCanvas})`,
và `createRoleTasks({identity,now,emit,storage,getPos,anchors,seats,events})`.
Schema dự kiến vẫn phải đúng `{role,khoa?,at}` và `{day,done}`; nhãn nametag
và `classroomWelcome()` phải dùng UiText từ contentTable/contentText/uiFormat;
`alumniLinesFor(id)` trả chuỗi DOM qua L. Không có API nào trong danh sách này
được tuyên bố đã triển khai hoặc đã nghiệm thu.

## A0–A5 và lệnh kiểm tra

Các lệnh dùng `dl` với helper giới hạn thời gian `E/deadline.mjs`.
Mỗi lượt chạy có argv, cwd, thời điểm và exit trong `<tên>.run.json`.

| Gate | Kết quả | Lệnh / bằng chứng |
| --- | --- | --- |
| A0 | FAIL | `git show "$BASE":<path>` + RegExp m; `requires.json`: 8/9 REQUIRES đạt, REQUIRES_NOT đạt, thiếu ui_text.js; merge log chưa xác minh |
| A1 | PASS | `git grep -n -E 'js/nq\|content/nq\|tests/nq\|readdir\|walkSync\|function walk\|CENSUS_ALLOW\|check_i18n\|nx131\|sensitive_sites\|asset1\|nx218\|a14\|rel1' "$BASE" -- 'tests/**' 'tools/**'`; exit 0, 1.047 hit và quyết định ở census.txt |
| A2 đỏ | PASS | `dl 600 node --test --test-concurrency=1 --test-timeout=540000 tests/nq/nq18_role.test.mjs`; exit 1, 0 đạt / 2 assertion đỏ / 0 skip / 0 todo; base-red.tap |
| A2 xanh | FAIL — chưa chạy | Không có runtime; final-not-run.json, không tạo final.tap giả |
| A3 | FAIL — chưa chạy | role_matrix.json ghi NOT_RUN; không bịa bảng kết quả hoặc số event |
| A4 tests | base/env | Lệnh đầy đủ dưới đây: 90 đạt / 1 hỏng / 0 skip / 0 todo; regression.log và base-regression.log |
| A4 content | base/env | `dl 300 node tools/check_i18n_content.mjs`; exit 1; 167 finding có sẵn; output BASE trùng byte |
| A4 brand | PASS | `dl 300 node tools/ci_brand_grep.mjs`; exit 0; brand.log |
| A4 JS | base/env | `dl 300 node tools/check_i18n_js.mjs --ci`; exit 1; 9.149 finding / 935 tệp có sẵn; output BASE trùng byte |
| A5 phạm vi | PASS | Chỉ báo cáo thuộc WRITE_SET; audit.json, diffstat.txt; scanBrandText trên báo cáo 0 hit; không có incidental hoặc thay đổi assertion cũ |
| A5 TEXT RULE | FAIL — chưa chạy | Không có module role để quét; text_gate.json ghi NOT_RUN, không coi tập rỗng là nghiệm thu |

Lệnh A4 giữ nguyên assertion và danh sách yêu cầu:

```sh
dl 900 node --test --test-concurrency=1 tests/nq/nq00_*.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/sensitive_sites.test.mjs tests/asset1_brand_grep.test.mjs
```

Probe bắt đầu đúng `import '../net/register.mjs';`. loadOrStub chỉ stub khi
chính identity.js chưa tồn tại, không nuốt lỗi dependency bắc cầu. Assertion
đầu đúng thông điệp `NQ18: years length 7 must be rejected`; assertion thứ
hai đúng `NQ18: stored keys`. Storage giả ban đầu chứa object sai schema
`{}` để stub không ghi gì vẫn đỏ bằng AssertionError. Không có lỗi import,
cú pháp, timeout hoặc skip. Chạy lại trên detached BASE bằng cả lệnh plain
và thêm `--import ./tests/net/register.mjs` đều cùng hai assertion đỏ:
base-probe-plain.log và base-probe-preload.log. Không có đường dẫn host, Git
hoặc mạng trong source test. Runtime không đổi khi chạy đỏ; base-red-check.json.

## Selector và đối chiếu BASE

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bcfc73bb71fc83e4126dd3aafa8943546865122d --json
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bcfc73bb71fc83e4126dd3aafa8943546865122d --run
```

Selector chọn 28/1.609 tệp, full=false, trên diff chỉ có báo cáo. Lệnh --run
exit 1, kết thúc bình thường trước deadline, không chạy full suite:

```text
TEST_SELECT pass=489 fail=6 files=28 ms=663321 skip=1
```

Một skip thuộc test có sẵn; probe mới không có skip/todo. Selector chạy
nguyên nhóm đã chọn. Không chạy browser/GPU gate riêng. Bằng chứng:
selection.json, selector-run.log, selector-run.run.json và selector-summary.json.

Các đối chiếu dùng detached worktree đúng BASE, cwd riêng, assertions nguyên
byte và node_modules đã có. A4 nx131 lỗi đúng `false !== true` tại dòng 238
trên cả hai checkout. Hai log scanner i18n trùng SHA-256 từng byte.
Sáu lỗi selector đều đã đối chiếu trùng trên BASE; chỉ chuẩn hóa đường dẫn
checkout và thời lượng, giữ nguyên tên test, error, actual, expected và stack:

| Tệp selected bị lỗi | Candidate / BASE | Phân loại | Bằng chứng |
| --- | --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 / 3 | base/env: ENOENT scandir /proc | base-fix2fu.log, base-fix2fu.run.json |
| tests/v2/nx48_asset_manifest.test.mjs | 1 / 1 | base/env: i1_manifest_pin_invalid, false !== true | base-nx48.log, base-nx48.run.json |
| tests/pages/build_pages.test.mjs | 2 / 2 | base/env: lỗi plan HEAD và dry-run 1 !== 2 | base-pages.log, base-pages.run.json |

Chi tiết và các block lỗi đã chuẩn hóa ở base-comparisons.json. Lượt đối
chiếu chạy đúng nhóm Node/preload của selector; BASE cũng dừng cùng lỗi.
Các lỗi base/env không phải lý do riêng để kết luận NO-GO. Detached worktree
đã được gỡ sau đối chiếu; remove-base.run.json và temporary-worktree-cleanup.json.

FIX2FU để lại fixture và timer sau ba lỗi /proc. Lượt selector và lượt BASE
đều dọn đúng descendant của shell đã khởi chạy, xác minh lại PPID và cwd
trong worktree riêng trước mỗi tín hiệu. Chỉ worker còn kẹt sau SIGTERM mới
nhận SIGKILL; giữ nguyên cả ba kết quả lỗi. Bằng chứng:
selector-process-audit.json, selector-owned-cleanup.json,
selector-worker-cleanup.json, selector-worker-escalation.json và
base-fix2fu.cleanup.json. Không signal tiến trình của công việc khác.

## Gaps và Incidental

Gaps: toàn bộ runtime NQ18, nội dung, coverage toàn TASK, matrix và TEXT RULE
gate chưa được thực hiện vì admission thất bại. Chưa có wiring NQ13. Thiết kế
nametag vẫn chỉ dành cho local player; chưa có tag nào được dựng và không có
thay đổi mạng để remote player thấy tag. Không có tuyên bố GPU hoặc hình ảnh.

Tự soát lại TASK/A0–A5 ghi tại evidence self_review.md. Các FAIL bắt buộc
vẫn còn ở admission và phần runtime/coverage, nên không được chốt GO.
Bản báo cáo trong docs và bản evidence được kiểm cùng SHA-256 tại audit.json.
Commit chỉ đưa báo cáo vào nhánh hiện tại mac/NQ18; commit.json ghi SHA sau commit.

Incidental: không có. Không sửa các file chỉ đọc, registry, baseline i18n,
nametag chung, main.js hoặc KNOWLEDGE.md. Không cài đặt, dùng child agent,
push, deploy, release hoặc đọc thông tin xác thực.

## NQ18 (2026-11-13)

NQ00 và TXP1a là hai hợp đồng độc lập. Có contract.js chưa đủ để triển khai
nhãn UiText. Cần gộp TXP1a vào một base mới rồi dispatch lại, chạy A0 trước
khi viết mã phụ thuộc vào drawUiText.

STATUS: NO-GO: BASE thiếu js/shared/ui_text.js của TXP1a; A0 bắt buộc không đạt
