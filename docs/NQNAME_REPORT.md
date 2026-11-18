# NQNAME — họ tên và niên khóa tự khai

Base ghim: `56be791668ccc6a90504a3861670e901f0566734`. Nhánh: `mac/NQNAME`. Không push, deploy, cài đặt, tải dependency hay gọi API trả phí; không có tác tử con. Ngày thực hiện: 14/11/2026. Chỉ thay WRITE_SET; KNOWLEDGE.md, js/net, server, textfilter, wall và các công cụ text gate giữ nguyên.

## A0

PASS: bằng chứng `$OUT/a0.json`, `$OUT/a0-scanners.txt`. `checkBoardText` thật nằm ở `js/shared/board_text.js:46`; `js/nq/board/rules.js` chỉ re-export. Picker giữ hàng trang phục NQOD2 và bộ test của nó; import NQOD5 `../extras/regalia.js` còn nguyên. Tất cả seed học sinh/cựu học sinh tìm bằng grep bắt buộc đều trong WRITE_SET. REQUIRES/REQUIRES_NOT kiểm trên base ghim; không đọc final_gate.log.

Baseline đúng cú pháp thư mục `node --test tests/nq/ tests/shared/` đã ghi ở `baseline.log`: Node 24 trên Mac từ chối directory argument (`ERR_UNSUPPORTED_DIR_IMPORT`); tests/shared chưa tồn tại ở base. Lượt tương đương mở rộng tên tệp + register: **535 pass, 0 fail, 10 skip**, `baseline-expanded.log` (545 ca). A0 hoàn thành trong cửa sổ 10 phút. Host thực đo: darwin/arm64, Node v24.22.2 (`environment.json`). Scanners giữ nguyên; i18n ratchet và brand/content scan của các tệp mới đã qua.

Nguồn seed chỉ đọc (`server/data/filter/`); số dòng dữ liệu bỏ comment/blank, cột cuối là dòng không có whitespace, trước strip `*`/tách `/` và khử trùng:

| Nguồn | Dòng dữ liệu | Dòng từ đơn/pattern |
|---|---:|---:|
| `profanity.txt` | 93 | 58 |
| `sexual.txt` | 77 | 26 |
| `hate.txt` | 51 | 7 |
| `ambiguous.txt` | 36 | 5 |
| `reserved.txt` | 33 | 20 |

## API và hành vi

| API | Kết quả / ranh giới |
|---|---|
| `compileNamePolicy(json)` | Kiểm schema `nq-name-policy/1`; matcher và dữ liệu sao chép đóng băng; sai shape ném `TypeError('name_policy')`. |
| `nameMatchForms(s)` | NFC/lowercase, các dạng marked/folded, hai khả năng của `1`, leet/join/collapse và cờ evasion/unaccented. So khớp nguyên token/cửa sổ. |
| `parseName`, `parseGiven`, `givenName` | Tên 2–50 code points, 2–6 từ; given 1–48 và 1 từ; dấu tiếng Việt, gạch nối/nháy giữa chữ; Title Case; reason nội bộ. `reservedLike:true` theo D1. |
| `schoolYearStart`, `lastGradYear`, `gradeOf`, `parseKhoa` | UTC+7; năm học 5/9, tốt nghiệp 1/6; span 3, pre-1956 span 2–4, alumni tối đa 90 năm từ năm vào. Pure, zero imports. |
| `createIdentity` | Inject storage/now/emit/rules/storageKey/moderate/policy/onClear; student `role,name,khoa,at`; alumni thêm boolean share mặc định true; guest chỉ `role,at`. Cache decode theo raw; bản đã tốt nghiệp trả null + draft riêng. |
| Picker | Tên + năm bắt buộc; năm YYYY tự mở thành cohort; hint lớp; share chỉ alumni; clear chỉ khi có tên lưu; lỗi P6 vi/en, focus/aria-invalid, trap và cleanup. Giữ hàng outfit. |
| Own nametag | 512×160, scale 3.2×1, y=2.25, đáy=1.75; font chung như net; 600 40 / 500 28, giảm 2 tới 24 rồi UiText ellipsis, rộng ≤480. Cache role/name/khoa/grade/lang; photo ẩn, không redraw. |

`NQ_RULES` deep-frozen: founded=1920 từ history `m1920_opening` (15/10/1920), gradeSpan=3, firstGrade=10, yearStart='09-05', gradFrom='06-01', maxAgeYears=90, legacySpan={before:1956,min:2,max:4}. `tasks.js` truyền rules qua đúng hai dòng thay thế. `install.js` có 4 dòng thêm/3 dòng bỏ (≤12), gồm clock cho picker/tag, photo hook và QA redaction. Các fixture nq13/nq15/nqsyncoff lần lượt 2/1/1 dòng thay thế; nqod2 đúng 4 dòng fixture, không đổi assertion. tour_nq/ui_fit mỗi tệp 1 dòng fill tên+năm; CSS 0 dòng.

## Name policy

Nguồn quyết định là NQNAME_POLICY đính kèm, gồm D1/D2 ghi đè phần P2c/Test lists cũ. `name_policy.json` NFC, 2-space JSON, version `2026-11-14.1`, không chứa brand. Danh sách current/living không lấy từ trí nhớ.

| Nhóm | Count | Nguồn / luật khớp |
|---|---:|---|
| `profanity` | 106 | Word-level profanity/sexual/hate seeds + abbreviations and insults; whole token/window. D2 exceptions are explicit data. |
| `ambiguousFolded` | 43 | Folded ambiguous.txt entries + innocent rank/title windows; exact marked match or evasion required for these folds. |
| `titles` | 51 | Policy P2 titles + reserved.txt except prefix-only entries; any whole window. |
| `titlePrefix` | 4 | Only the first whole token/window; disabled in parseGiven. |
| `honorifics` | 10 | Leading whole windows stripped for the reserved compare. |
| `moderatorSyllables` | 3 | D2 reviewed real name syllables; no leet/separator/repetition exception. |
| `nonsense` | 11 | Whole windows, plus repeated letters/units or all identical words. |
| `reserved.historical` | 33 | Toàn bộ seed P2c trong attachment; nguyên họ tên marked, hoặc folded khi input hoàn toàn không dấu. |
| `reserved.leaders_former_deceased` | 13 | Toàn bộ 13 seed P2c, cùng luật reserved. |
| `reserved.leaders_current_REVIEW.names` | 0 | Để trống, status owner_review_required. |
| `reserved.commonRealNames` | 31 | Tập D1 tên cá nhân trong seed; khớp trực tiếp được phép + reservedLike; thêm tước/chức vẫn bị chặn. |

D1 cho phép + flag: Nguyễn Tất Thành, Võ Nguyên Giáp, Trần Quốc Tuấn, Lê Lợi, Trưng Trắc, Trưng Nhị, Triệu Thị Trinh, Nguyễn Huệ, Lý Thường Kiệt, Lý Công Uẩn, Đinh Bộ Lĩnh, Lê Hoàn, Nguyễn Trãi, Phan Bội Châu, Phan Châu Trinh, Lê Chân, Võ Thị Sáu, Nguyễn Văn Trỗi, Nguyễn Thị Minh Khai, Tôn Đức Thắng, Lê Duẩn, Phạm Văn Đồng, Nguyễn Văn Linh, Võ Văn Kiệt, Đỗ Mười, Lê Đức Anh, Võ Chí Công, Lê Khả Phiêu, Phan Văn Khải, Trần Đại Quang, Nguyễn Phú Trọng.

D1 giữ chặn: Ngô Quyền, Hồ Chí Minh, Bác Hồ, Nguyễn Ái Quốc, Trần Hưng Đạo, Lê Thái Tổ, Hai Bà Trưng, Bà Triệu, Quang Trung, Lý Thái Tổ, Đinh Tiên Hoàng, Lê Đại Hành, Trần Nhân Tông, Lê Thánh Tông, Trường Chinh. Ví dụ có tước/chức `Đồng chí Võ Nguyên Giáp`, `Vua Quang Trung` vẫn chặn. Server NQNAMENET phải dùng cùng matcher để đưa reservedLike vào hàng đợi review và luôn ghép niên khóa; job này không sửa server.

Kết quả thật (`name-policy-results.json`): **94/94 allowed**, cả bản NFD và bản hoàn toàn không dấu đều qua; **64/64 blocked → name_blocked**, **19/19 format → đúng code**. Đã kiểm riêng cả 46 seed reserved (marked, bỏ dấu và thêm “Đồng chí”), gồm nested honorific; không có ngoại lệ bản bỏ dấu bị rơi vào reserved; các tên giao seed D1 vẫn allowed + flag. False positives được ghim: Hồ/Đắc/Phúc/Lộc/Cúc không hit substring; Du/Di/Diễm/Đại/Đèo/Đàm/Hiệp/Trung Tường/Hiếu Trường không bị folded-window chặn nhầm.

Moderator thật từ chối chín full name trong allowed trước ngoại lệ context tên: Nguyễn Kim Ngân, Nguyễn Bảo Minh, Lê Trung Nguyên, Lê Phúc Long (`brand`); Nguyễn Văn Lìn (`profanity`), Trần Văn Dâm và mixed-accent Nguyễn Văn Hiep (`sexual`), Ksor H'Bia Lìn (`profanity`), Y Moan Dâm (`sexual`). Parser cho phép đúng D1/D2/P1; không đổi chat filter. Brand-pair chỉ được bỏ qua khi reasons đúng ['brand'] và từng phần đều là VN_SYLLABLE; Pepsi/Vivo vẫn chặn. D2 chỉ bỏ các syllable đã ghi trong data, phần tên còn lại phải qua moderator và toàn bộ policy/character rules vẫn áp dụng, không áp dụng cho evasion.

Giới hạn render minh bạch: own-tag mints bằng moderator nằm trong UI_TEXT_MODERATORS. Các tên context-exception ở trên được lưu hợp lệ nhưng moderator hiển thị gốc vẫn từ chối dòng tên; tag chỉ hiện dòng vai/niên khóa theo nhánh refusal an toàn. Chưa mở rộng trust boundary của ui_text/board_text ngoài WRITE_SET; cần thống nhất context-name moderator trước phát hành.

## nq18 diff table

| Pin cũ / lý do đổi nghĩa | Pin mới chặt hơn |
|---|---|
| Khóa local chỉ role/khoa/at, tên X bị bỏ | Exact keys gồm name và alumni share; tên hoa thành Title Case, không giữ birthYear/id. |
| Student/alumni thiếu khoa vẫn thành công | khoa_required; fixture đủ tên + niên khóa; missing năm giữ nguyên bản đã lưu. |
| Span 2–4 mọi thời kỳ, start > năm trả range | Sau 1956 đúng 3; not_started, too_old; legacy chỉ trước 1956. |
| Năm học đổi 1/6 | Student đổi 5/9 ở 23:59/00:00 VN; alumni đổi 1/6; pin grade 10/11/12. |
| Một input, kỳ vọng copy chưa format | Hai input name/year; đúng placeholder founded/span; onDone có canonical name. |
| 512×128, y=2.15 | 512×160, y=2.25; accent-safe dòng 2; width thực ≤480 và font ≥24. Canvas spy đo theo font thay vì hằng 20px/ký tự. |
| Thay name 'ignored' không redraw | Pin no-op chỉ đổi at; name được xem là dữ liệu thật; test mới ghim name-change redraw. |
| Alumni không khoa có welcome chung | Lần set thiếu khoa bị từ chối, welcome cohort cũ được giữ. |

Các assertion nhiệm vụ, số event, cleanup, storage throw, global side effects và ownership giữ nguyên; không sửa goldens.

## Test / fails-on-base

- `fail_on_base.txt`: chạy bốn file mới trước runtime, tại HEAD còn đúng base ghim; missing pure modules + required/512×160 regressions đỏ.
- `fail_on_base_final.txt`: chạy lại test mới trên module overlay đọc **nguyên byte git show của base ghim** (`base-register.mjs`, `base-loader.mjs` trong OUT), các file mới được coi là absent. Không đổi checkout hay các byte base. Bốn file đều có ca fail, OFF invariant vốn đúng trên base vẫn pass.
- `new-plain.log`, `new-preload-final.log`: 17 ca NQNAME + 20 NQ18, 37 pass cả plain và `--import ./tests/net/register.mjs`; các tệp mới tự await-import register ở statement đầu, repo imports đều dynamic.
- `provenance-outfit-final.log`: nq13+nqod2 43 pass. `hygiene-off.log`: script_hygiene+NQ14RFUF 95 pass. `content-gates.json`: 7/7 JS mới/đổi có checkContent errors=[]; checker/build_pages/source_text_context không sửa.
- `final-checks.json`: i18n ratchet và brand grep exit 0; brand content 0 hits (36 files), không thêm allowance.
- Lượt nq/shared/ui_text mở rộng đầu (`regression-initial.log`) chỉ còn SHA pin NQOD5 + ba census lỗi base; baseline overlay với install bytes gốc (`base-existing-failures.log`) làm SHA pin qua, ba census vẫn đỏ y hệt ở tests/nqo/nqoc_build.test.mjs:19 (dynamic envSkip không được E10 nhận). Không chữa ngoài phạm vi.

Lượt bắt buộc cuối mở rộng **đệ quy** cả ba thư mục (43 file, có fixture rooms.test.mjs): 576 ca, **565 pass / 1 fail / 10 skip**. Lỗi duy nhất là SHA pin NQOD5 nêu trên.

### Regression selector

`SELECTOR_FULL_SKIPPED`: fixture mới bị 55 test dùng (>40), bộ chọn nâng thành 1788/1788. Full suite bị spec cấm. `selector-bounded.json` ghi selection riêng từng tệp và reach trước ngưỡng FULL, hợp với toàn bộ nq/shared/ui_text + hygiene/census: 485 file; truyền danh sách test này cho primer chọn tiếp 514/1788, full=no. Không chạy full suite.

Lệnh thực thi (timeout 90 phút, chờ suất Mac tối đa 20 phút được giữ nguyên):

```
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 56be791668ccc6a90504a3861670e901f0566734 --files-from /Users/macstudio/hp-world-work/jobs-out/NQNAME/selected-test-files.txt --run
```

`TEST_SELECT pass=5317 fail=41 files=514 ms=3825188 skip=34` — test_select.log
`TEST_SELECT pass=5089 fail=34 files=484 ms=2903263 skip=31` — test_select_bounded.log

Lượt CLI đầu truyền test paths qua --files-from nên bộ chọn coi chúng là changed, kéo thêm 29 test và bỏ qua cách ly Darwin cho chúng. Đã chạy bổ sung qua nguyên API của primer (`selector-bounded-run.mjs`) trên selection trước FULL với **22 tệp đổi thật**: 485 test, cách ly một test fix2fu_watchdog theo config host, còn 484. Có test-timeout 600000ms, timeout ngoài 90 phút; không sửa primer. Số ở dòng thứ hai là lượt chính có cách ly đúng.

I1e (tests/v2/i1e_activation.test.mjs:153) đỏ rồi giữ handle mở trên cả HEAD và base overlay (`base-env-i1e.log`). Hai file-worker của chính lượt này đã được kiểm lại ancestry dưới hai command root của phiên và cwd trong worktree, gửi SIGTERM rồi SIGKILL sau 54 giây để runner tiếp tục. Không chọn theo tên/port/command line, không gửi group signal; bằng chứng `owned-process-proof.json`, `owned-process-termination.json`, `owned-process-escalation.json`. Các file còn lại tiếp tục chạy; không coi file I1e bị thu hồi là pass.

Đối chiếu base/env (`base-env-inputs.json` xác nhận byte test chưa đổi so với base ghim):

| Nhóm | Bằng chứng / kết quả |
|---|---|
| Root: E10/CIFIX73/NX20/NX225; process NX188/NX86; ring NE/SW và SENS1 | `base-env-root.log`: 15 ca đỏ cùng assertion, gồm `/proc`, `/work`/supervisor Linux và pin dữ liệu cũ. |
| V2 migration scope / lifetime | `base-env-migrations.log` 2 fail, `base-env-nx75.log` 4 fail; cùng base/env. I1e được ghi riêng ở trên. |
| Pages | `base-env-pages.log`: 4 fail cùng kế hoạch asset thiếu/pin cũ và texture oracle; deploy test chỉ dùng **--dry-run + stub_wrangler**, không tài khoản Cloudflare. `base-env-pages-extra.log`: CIFIX76 của lượt CLI bổ sung cũng tái hiện trên base. |
| Schoolpack | `base-env-schoolpack.log`: 3 fail cùng legacy uniform-key drift, không liên quan founded/gradeSpan hay field tên mới. |
| Test slot F2 | `base-env-f2.log`: 2 fail giống HEAD ở fixture semaphore; không đổi điều phối host. |
| Server I1 / cadence / cohort | `base-env-server-i1.log`, `base-env-server-cadence.log`, `base-env-nx111-rental.log`, `base-env-nx140.log`; `/work`, `/proc` và các assertion cadence/XP/fuzz giống base. Các test/source server không đổi. |
| NQOD5 | **Không phải base/env**: `base-existing-failures.log` hash pass khi đọc nguyên install.js ở base, HEAD fail tại `tests/nq/nqod5_extras.test.mjs:61`. Đây là blocker do thay đổi bắt buộc của NQNAME kích hoạt ngoài WRITE_SET. |

Sau pha other của selector, thứ tự format/required trước invalid_time trong identity được chỉnh theo P5; đã chạy lại 37 ca plain/preload và toàn bộ 43 tệp bắt buộc trên byte cuối. Các TEST_SELECT_FAILED/chi tiết đầy đủ giữ trong hai log. Không chữa pin, census hoặc server ngoài phạm vi để làm xanh kết quả.


`TEST_SELECT_DARWIN_SKIP` là base/env theo hướng dẫn Mac. Browser tests có sẵn được selector chọn vẫn chạy headless; không thêm browser test vào bộ mới.

## Privacy

Bằng chứng file:line đầy đủ: `privacy-grep.txt`; verdict máy đọc `privacy-verdicts.json` (đều findings=[]). `NQNAME alumni board wall and QA state serialize no name` thực sự khởi động installation, đi bảng rồi tường, POST cả hai qua sync thật, serialize toàn bộ state/events/body/store và kiểm không có name/given/tên mẫu. Không chỉ dựa vào grep.

| Sink | File:line / verdict |
|---|---|
| console, analytics, fetch mới | person_name/school_year/identity/picker/nametag: không có console hoặc fetch; không gửi tên. |
| emit / dispatchEvent | identity.js:22–26 dispatch chi tiết do caller truyền; :88, :95 chỉ role_set + role. Không có tên/khoa/share trong role event. |
| QA / __hp | install.js:219 safeRole trả đúng role/khoa/share/hasName; :220 dùng safeRole(); không có at/name/given. |
| feedback / bug report | demo_feedback.js:125–128 chỉ version/tier/gpu/diagnostics/pose; không đọc storage identity; file không đổi. |
| board/wall/sync body | wall/ui.js:99, :113 chỉ role+khoa hoặc event khoa; board/sync.js:131–134 whitelist surface/clientId/kind/tpl/text/sig hoặc khoa. Không tên tự động. |
| Player text vẽ | nametag.js chỉ userText(checkBoardText(...)) + drawUiText; picker DOM dùng contentText/uiFormat/uiJoin/setUiText; không raw sink mới. |

## OFF isolation

`NQNAME OFF main bootstrap and unconditional graph never reach identity code or policy` theo cùng graph của NQ14RFUF, gồm main/online/phone consumers: chỉ `js/nq/flag.js`; person_name.js, school_year.js, name_policy.json và role/** không reachable. nq13 pin dòng main guard `nqEnabled(location.search) ? import('./nq/index.js') : null` giữ nguyên; NQ14RFUF gate xanh. Không đổi js/main.js hay import của js/net/nametags.js.

## A5 GPU

Bằng chứng `$OUT/a5/summary.json`, `summary-attempt1.json`, PNG picker/tag/zoom. openGame, gpulock serial, ANGLE Metal Apple M5 Ultra; tối đa **4 Chrome boots thật**. Lần admission-only do nested lease chưa truyền leaseEnv (`admission-only.json`) chưa tới chromium.launch và không tính boot; sau đó đã truyền leaseEnv, không động lease hay process của job khác.

| Lượt | Tier / viewport | Kết quả |
|---|---|---|
| Boot 1 | 1 / 1280×720 desktop, DPR2 | Student/alumni/refusal/marks có ảnh và số đo; lỗi harness khi bấm lại nút máy ảnh vốn tự mở, không pageerror; giữ nguyên log thất bại. |
| Boot 2 | 1 / 390×844 touch, DPR2 | Đủ student/refusal/alumni-share-off/marks/photo; pass, 0 pageerror. |
| Boot 3 | 3 / 1280×720 desktop, DPR2 | Đủ các case; pass, 0 pageerror. |
| Boot 4 | 3 / 390×844 touch, DPR2 | Đủ các case; pass, 0 pageerror. |

Student `TRẦN THỊ BÍCH NGỌC` + 2024 → `Trần Thị Bích Ngọc`, hint/tag Lớp 12; `Đ.M Văn` → đúng câu trung tính; alumni 1990 share off giữ tag cục bộ full name và QA chỉ hasName. Tên student 40px, dòng cohort thực tế 26px; alumni dài co 30px, 451.84px; mọi dòng ≤480px. Zoom tag 2× CSS với DPR2, crop picker DPR2; ảnh dấu Ặ/Ữ/Ộ/Ỹ/Đ nhìn còn nguyên. document.fonts.check trả true. Photo thật mở qua app phone: sprite 512×160 visible=false, cả ba lượt hoàn chỉnh. Có console 404 asset nền (bao gồm lechan.glb thiếu trong checkout ở lượt đầu), 0 pageerror; không tải thêm asset để chữa nền.

Review ảnh bắt inline display:block làm toggle alumni vẫn hiện khi student dù hidden=true. Đã sửa `picker.js` bằng display none/block theo role và thêm regression Node ghim cả hai trạng thái; **ảnh student hiện có là trước bản sửa này**, không chụp lại vì đã dùng hết bốn boot. Không coi ảnh đó là chứng minh UI cuối đã được duyệt.

VISUAL_REVIEW: CLAUDE_PENDING
GOLDEN_DRIFT: picker (expected)

## Template / SPRT1 / SPSCHEMA

SPRT1 tái dùng rules/storageKey/policy/now/moderate/onClear; pure modules không kéo NQ khi dùng server hoặc pack khác. NQ_RULES giữ founded/gradeSpan; JSON policy được compile một lần. SPSCHEMA cần align name.chars có cả `'`, maxWords=6, policy reference; khoa firstGrade/yearStart/gradFrom/maxAgeYears/legacySpan. Fixture gradeSpan=4, firstGrade=6 đã qua matrix. NQNAMENET sở hữu server DELETE/review/wire, không có network implementation mới trong job này.

## vướng gì / tính gì / cần quyết gì

- **Vướng:** `tests/nq/nqod5_extras.test.mjs:61` hash toàn bộ install.js sau bỏ regalia import; base pass, thay đổi bắt buộc QA/photo khiến HEAD fail. Tệp ở ngoài WRITE_SET; đây là hash của runtime đã đổi, không phải count incidental do file mới. Không sửa/nới pin, không đánh dấu base/env cho lỗi do mình kích hoạt.
- **Tính:** Node/name/year/privacy/OFF/content gates đã qua; giữ các case mới và code để NQOF review. Hai nhóm ngoại lệ name-context tại `js/nq/role/nametag.js:38` hiện chưa có UiText moderator chuyên biệt, vì vậy các tên exception rơi về dòng role/cohort khi vẽ; cần thống nhất với NQNAMENET/TXP1 trước launch. Ảnh cuối cho sửa toggle cũng còn cần bổ sung ở lượt được cấp tiếp theo.
- **Cần quyết:** duyệt danh sách posts cho current + living former: Tổng Bí thư, Chủ tịch nước, Thủ tướng, Chủ tịch Quốc hội (không điền tên từ trí nhớ). Tập real-name trùng reserved ở trên làm theo D1 allow+reservedLike; server chịu queue, không tự ẩn. Rà lại policy trước launch.
- **Cần quyết:** 01/06–04/09 student lớp cuối và alumni cùng hợp lệ theo P5; legacySpan pre-1956 giữ 2–4; js/nq/wall/wall.js:10–17 vẫn parse span 2–4 như trước và thuộc read-only. Chốt schema trường khác và lịch review danh sách khi reuse.

## Incidental

Không chỉnh tệp ngoài WRITE_SET. Không sửa count/registry fixture ngoài phạm vi. Ba census base nêu trên không do file mới; SHA pin NQOD5 phải do chủ sở hữu của tệp xử lý trong phạm vi riêng.

## KNOWLEDGE (for NQOF)

Thay dòng cũ “Chỉ vai/niên khóa tự khai; không tên thật hay thông tin cá nhân.” (hiện ở KNOWLEDGE.md:87 trên base này; spec gọi line-67) bằng:

> Học sinh/Cựu học sinh bắt buộc họ tên + niên khóa (tự khai, lưu cục bộ); tên lọc bằng content/nq/name_policy.json + js/shared/person_name.js, niên khóa theo js/shared/school_year.js (năm học từ 5/9, tốt nghiệp từ 1/6), khách và máy chủ dùng chung; người khác chỉ thấy tên gọi (học sinh) hoặc họ tên, tắt được (cựu học sinh) qua NQNAMENET; tên không vào log/sự kiện/__hp/phản hồi/bảng/tường.

## NQNAME (2026-11-14)

Bài học: rule pure theo context phải dùng chung cả client/server, thứ tự policy trước char để evasion nhận mã trung tính, whole-window fold + ambiguous set ngăn chặn nhầm tên Việt. Đừng dùng school-year switch tháng 6 cho học sinh; 5/9 và 1/6 là hai ranh giới khác nhau. Đừng để inline display ghi đè hidden trong test DOM giả. Cache moderation theo raw local record và chỉ expose boolean hasName qua QA. Pin hash toàn file từ feature cũ cần được chủ sở hữu chuyển sang guard có phạm vi trước khi feature sau sửa file đó; không tự nới assertion ngoài WRITE_SET.

STATUS: NO-GO: tests/nq/nqod5_extras.test.mjs:61 — SHA pin install.js ngoài WRITE_SET; ảnh A5 sau sửa toggle và moderator context-name còn cần hoàn tất.

## FB-NQID (2026-11-18)

Phạm vi: đóng 7 phép thử còn lọt của NQIDQA1 và thêm luật "tường niên khóa chỉ cựu học sinh". Công tắc `NQ_ID_SYNC_DEFAULT` KHÔNG đổi.

Chặn (HTTP 400 ở `/v1/nq/id`, client báo cùng một câu `name_blocked`):
- Họ tên trùng người được bảo vệ, sau khi bỏ hoa/thường, dấu, khoảng trắng thừa, gạch nối, chữ lặp: 33 tên lịch sử + 13 lãnh đạo đã mất (danh sách đã có) và danh sách tạm `protected.people` (6 lãnh đạo đương nhiệm tạm ghi, 10 nguyên lãnh đạo còn sống, 15 nhân vật quốc gia, 3 cách gọi Ngô Quyền, 36 người nổi tiếng thế giới, 13 người của công chúng Việt Nam). Cũng chặn khi đảo thứ tự họ–tên, viết liền, thêm kính ngữ, và (tên từ 3 chữ) khi thêm chữ ở đầu hoặc cuối.
- Ngoại lệ cho phép kèm duyệt (không đổi, đúng 31 tên D1 trong `reserved.commonRealNames`): Nguyễn Tất Thành, Võ Nguyên Giáp, Trần Quốc Tuấn, Lê Lợi, Trưng Trắc, Trưng Nhị, Triệu Thị Trinh, Nguyễn Huệ, Lý Thường Kiệt, Lý Công Uẩn, Đinh Bộ Lĩnh, Lê Hoàn, Nguyễn Trãi, Phan Bội Châu, Phan Châu Trinh, Lê Chân, Võ Thị Sáu, Nguyễn Văn Trỗi, Nguyễn Thị Minh Khai, Tôn Đức Thắng, Lê Duẩn, Phạm Văn Đồng, Nguyễn Văn Linh, Võ Văn Kiệt, Đỗ Mười, Lê Đức Anh, Võ Chí Công, Lê Khả Phiêu, Phan Văn Khải, Trần Đại Quang, Nguyễn Phú Trọng. Các tên này (kể cả viết khác dấu) được nhận và vào hàng chờ duyệt của quản trị; thêm kính ngữ thì chặn.
- Chức danh/vai trò là từ trong tên (thêm: cô giáo, thầy giáo, thầy cô, chủ tịch nước, tổng thống, nhà trường, quản lý, ban quản lý, ban tổ chức, BTC, chủ nhiệm, trưởng ban, kiểm duyệt viên, GV, ad, admins, mods, smod, các cấp tá). Chức danh không dấu đứng đầu tên ("Hieu Truong", "Thu Tuong An") nay bị chặn.
- Từ đơn bị chặn ở mọi vị trí (`protected.marks`, 50 mục): tên mạng xã hội, nền tảng, nhà mạng và một số họ nước ngoài khét tiếng.
- Từ tục: thêm 18 cụm hai chữ và 6 dạng trần không dấu (`profanityBare`).
- Số điện thoại, đường dẫn, email, emoji, HTML, ký tự điều khiển/zero-width/bidi, chữ Cyrillic hay fullwidth: bị từ chối ở bước ký tự như trước (chỉ nhận chữ Latin + dấu tiếng Việt, cách, một gạch nối hoặc nháy trong từ; 2–50 ký tự, 2–6 từ).

Chặn nhầm đã biết (chấp nhận theo hướng thận trọng): người thật có họ tên hai chữ trùng dạng không dấu của tên được bảo vệ (ví dụ "Trương Chính" trùng "Trường Chinh", "Ngô Quyên"), người trùng tên lãnh đạo tạm ghi ("Lê Minh Hưng", "Nguyễn Xuân Phúc"), người chỉ nhập hai chữ tên gọi trùng nghệ danh ("Mỹ Tâm", "Quang Hải" — thêm họ là qua), và người gõ không dấu "Nguyen Van Lon/Buoi" hay "Hieu Truong" (gõ có dấu là qua).

Còn lọt có chủ ý: tên được bảo vệ hai chữ bị chèn tên đệm ("Tô Văn Lâm", "Ngô Văn Quyền") vì đó là tên người thật phổ biến; từ tục một chữ trùng âm tiết tên thật khi viết khác dấu. Hai nhóm này dựa vào nút báo cáo (3 báo cáo là ẩn) và hàng chờ quản trị.

Cần chủ dự án quyết: (1) đối chiếu `protected.people.leaders_provisional` với chức danh hiện tại rồi chuyển sang `reserved.leaders_current_REVIEW` khi duyệt; (2) tên nào trong danh sách tạm nên chuyển thành cho-phép-kèm-duyệt.

Tường niên khóa: khi NQ_ID bật và tài khoản có danh tính đã lưu không phải cựu học sinh, `POST /v1/nq/board` surface `wall` trả 403 `alumni_only`; không có danh tính đã lưu thì giữ luật cũ. Kho danh tính chỉ ở RAM nên sau khi khởi động lại máy chủ luật này tạm không áp dụng cho tới khi client đồng bộ lại.

Kiểm thử: `server/test/fb_nqid_policy.test.js` (66 phép thử NQIDQA1 + 40 biến thể mới đều 400; 36 tên thật đều 200), `server/test/fb_nqid_wall.test.js`, `tests/nq/fb_nqid_policy.test.mjs` (client và server trả lời giống nhau trên hơn 1000 chuỗi).

## Vòng 2 — 19/11/2026: sửa theo kết quả đội đỏ

Đội đỏ: 236/400 tên thù địch được nhận và hiện; 35/124 tên thật bị từ chối; tường niên khóa lách được; hai nhận định của vòng 1 sai. Vòng này đổi nguyên tắc: **giữ chờ duyệt theo mặc định**.

Chính sách bằng lời thường:

1. Tên chỉ gồm các âm tiết tên người Việt thông dụng, viết đủ dấu (danh sách ~750 âm tiết) và không chạm luật nào → hiện ngay.
2. Tên hợp lệ khác (âm tiết hiếm, tên dân tộc thiểu số, tên không dấu, tên gần giống người/chức danh được bảo vệ) → được nhận, người chơi vẫn thấy tên mình, NGƯỜI KHÁC KHÔNG THẤY cho tới khi quản trị bấm cho phép.
3. Tên tục, chức danh, mạo danh, thương hiệu, ký tự lạ → từ chối ngay.

Số đo trên bộ thử của đội đỏ (cùng 400 + 124 + 71 + 35 chuỗi, cộng 20 chuỗi tự soạn):

| Bộ | Từ chối | Giữ chờ duyệt | Hiện ngay |
|---|---|---|---|
| 420 tên thù địch | 301 | 116 | 3 ("Tô Văn Lâm", "Đỗ Nam Trung", "Phạm Chính": đội đỏ tự xếp là tên người thật) |
| 124 tên thật | 17 | 48 | 59 |
| 71 tên gọi thù địch (học sinh) | 38 | 30 | 3 ("Hồ", "Quyền", "Giáp": tên thật) |
| 35 tên gọi thật | 0 | 6 | 29 |

17 tên thật còn bị từ chối, có chủ ý: ba lãnh đạo đương nhiệm trùng tên thường ("Lê Minh Hưng", "Trần Cẩm Tú", "Lương Cường" — cần chủ dự án quyết); "Tô Lam" (chỉ bỏ dấu của "Tô Lâm"); tên có âm tiết tục ("Lò Thị Lon", "Trần Thị Buôi", "Mẫn Thị Hiếp", "Vũ Thị Vú", "Ngô Thị Ngu", "Mai Dâm"); tên chứa từ vai trò/thương hiệu ("Thầy Thị Hoa", "Nguyễn Văn Bot", "Thân Thị Mod", "Nguyễn Messi", "Phạm Thị Zalo"); hai tên chứa trọn tên lịch sử bị chặn ("Lê Thánh Tông Anh", "Trịnh Công Sơn Hà").

Đã sửa theo từng phát hiện: (1)(2)(5)(6) tên tục/ngoại ngữ/người nổi tiếng chưa có trong danh sách/tên gọi học sinh — không còn hiện, phần lớn bị từ chối, phần còn lại giữ; (3) chức danh lệch dấu, i/y, từ vai trò giả dạng, tên trò chơi; (4) tên được bảo vệ kèm chữ thừa bị từ chối hoặc giữ, tên D1 đang chờ duyệt KHÔNG còn hiện; (7) 18 tên thật đội đỏ nêu nay được nhận; (9) thứ tự 400 trước 403; (10) client lùi dần 1/4/16 phút rồi thôi; (11) dấu chỉ trên nguyên âm, cấm tên toàn chữ cái đơn.

Còn mở: (8) luật "tường niên khóa chỉ cựu học sinh" vẫn là phép lịch sự trên vai tự khai — xoá danh tính hoặc tự khai cựu học sinh là qua; chặn thật cần vai lưu trong DB (migration, không làm đêm nay). Kho danh tính và lượt duyệt ở RAM: khởi động lại máy chủ là mất, tên lạ ẩn lại và phải duyệt lại. Client chưa có dòng "tên đang chờ duyệt" (máy chủ đã trả `pending:true`). Chưa có trang quản trị cho hàng duyệt: dùng hai API admin. Người nổi tiếng có tên gồm toàn âm tiết thường mà chưa có trong danh sách vẫn hiện (không danh sách nào phủ hết) — dựa vào nút báo cáo.

Kiểm thử thêm: `server/test/fb_nqid_round2.test.js` (8), `server/test/fb_nqid_wall.test.js` (6), `tests/nq/fb_nqid_policy.test.mjs` (7).
