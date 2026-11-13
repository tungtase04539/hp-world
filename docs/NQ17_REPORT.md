NQ17 — Soát độc lập nq2011, một lượt, chỉ đọc

Đã hoàn tất lượt soát trên **BASE 6462888a78e4f2336a371416ebb2d7610a226f81**, nhánh `mac/NQ17`: **4 blocker, 3 high, 5 medium, 4 low**. Có **14 CONFIRMED** với witness đỏ và **2 PLAUSIBLE** về chứng cứ base-red lịch sử. Sáu hộp sửa được giao bên dưới. **STATUS: GO ở đây chỉ xác nhận hoàn tất lượt review; bốn blocker vẫn còn trong sản phẩm và chưa được sửa.** Không suy ra quyền phát hành hay phê duyệt của chủ dự án. NQ17 không soát lại các hộp R sau sửa.

E = `/Users/macstudio/hp-world-work/jobs-out/NQ17`. Bản báo cáo này trùng byte với `E/NQ17_REPORT.md`. Checkout chỉ thêm `docs/NQ17_REPORT.md`; toàn bộ script, regression và log mới nằm trong E/repro hoặc E. Không sửa sản phẩm/test/census/scanner/baseline/manifest/KNOWLEDGE. Incidental: **none**.

Đã đọc CLAUDE.md, mục nq2011 và hướng dẫn liên quan trong KNOWLEDGE.md, toàn bộ DESIGN_1211 qua MAC_ATTACH (466 dòng), đặc biệt §7 và §8. Attachment: `/Users/macstudio/hp-world-work/macq/jobs/NQ17/incoming/inputs/jobs-out/NQ2011/DESIGN_1211.md`. Review bắt đầu 2026-11-13 11:05:52 UTC, kết thúc phần tìm lỗi trước T+120; giờ thực tế và hash đầu vào trong [review-stop.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/review-stop.json). Mục bài học ngày 14/11 giữ đúng nhãn được yêu cầu, không đổi ngày chạy thực tế.

**Phạm vi và hợp đồng A0–A1.** `git merge-base --is-ancestor fa731d551 HEAD` exit 0. HEAD trước báo cáo đúng BASE ghim; không dùng ref noibo cục bộ. `fa731d551` là mốc pre-feature để dựng scope, không phải base so sánh selector. Mọi REQUIRES dùng `git show BASE:path` và RegExp m: **11 REQUIRES + 1 REQUIRES_NOT = 12/12 PASS** ([requires.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/requires.json)). NQ13 `42951fb555be832e0113f86e459b4616b6af240d`, NQ15 `fcfceecdf2ff6e93d58dfa6e1137716461986da7` và NQ15FU chính BASE đều đã ở lịch sử. Không đọc hoặc tạo final_gate.log, không bịa dòng NOIBO_MERGED; log admission thuộc phía dispatch. Bằng chứng cục bộ là SHA/subject merge thật trong requires.json và first-parent.log.

Lệnh scope đúng TASK 1:

~~~sh
git log --first-parent --format='%H %s' fa731d551..HEAD
git diff fa731d551 HEAD -- js/nq content/nq css/nq.css tests/nq tools/nq tools/qa/nq docs/nq js/main.js js/net/net.js KNOWLEDGE.md tools/pages_manifest.json server docs/NX102_REPORT.md
~~~

[scope.txt](/Users/macstudio/hp-world-work/jobs-out/NQ17/scope.txt) giữ nguyên combined diff (~2,04 MB); [merge-table.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/merge-table.json) giữ từng merge, file và numstat. Có **34 dòng khớp regex nguyên văn** /\bNQ\d{2}[A-Z0-9]*\b/ và một supplement `NQ18c` (chữ c thường không khớp regex). CIFIX66 có nhắc NQ20 nhưng owner tag vẫn là CIFIX66. Một merge đảo chiều `noibo vào rev/NQ01` kéo theo 62 tệp và che NQ04/NQ07 khỏi first-parent: đã đối chiếu thêm nguồn gốc NQ07 `6d1ce9d7…`, NQ04 `1863f754…`, NQ01 code `38bd8a33…`, không gán rules.js cho NQ01 chỉ vì merge đảo chiều ([origin-ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/origin-ownership.json)).

Đọc phạm vi NQ và ngữ cảnh hợp đồng: **158 tệp**, gồm 55 JS runtime, 19 JSON content, 35 test/fixture, 23 báo cáo NQ và các seam/tool/server. [review-inventory.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/review-inventory.json) ghi đường dẫn, dòng, SHA-256 và mức phạm vi; fixture hash lớn được giải mã và kiểm toàn bộ schema/cửa sổ bằng oracle. [scope-unreviewed.txt](/Users/macstudio/hp-world-work/jobs-out/NQ17/scope-unreviewed.txt) liệt kê **61 tệp ngoài NQ** trong combined diff; hunk không thuộc NQ ở main/net/KNOWLEDGE/manifest/NX102 chỉ ghi nhận, không nhận là đã review. NQ14/NQ16 chưa có ở BASE nên không suy đoán kết quả tour/chỉnh ảnh tương lai.

| Tag | SHA | Files | Added / removed |
|---|---|---:|---:|
| NQ15FU | 6462888a78e4f2336a371416ebb2d7610a226f81 | 5 | 201 / 21 |
| NQ15 | fcfceecdf2ff6e93d58dfa6e1137716461986da7 | 21 | 931 / 11 |
| NQ13FUFU | f56af371be8c3129f0898988fb273e704083fed3 | 3 | 7 / 6 |
| CIFIX66 | fb1e2243d455cf594b917acc3ac222c140a55f92 | 5 | 218 / 7 |
| NQ13FU | b7366279fc067076f41cdee6c7567629ae7ad28f | 4 | 196 / 9 |
| NQ13 | 42951fb555be832e0113f86e459b4616b6af240d | 23 | 942 / 24 |
| NQ20FUFU | 571a136a608c531120db700b98eb9e76dc676f65 | 3 | 254 / 479 |
| NQ11FUFU | c9cd6c624449f89b4644b9c9576a2c50aea53eb7 | 2 | 32 / 2 |
| NQ02FUFU | fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887 | 5 | 214 / 11 |
| NQ20FU | 079a7d6b7b106f66647e370bc1d227f7f7a529a4 | 4 | 296 / 15 |
| NQ11FU | e115e4096ab47738acfeb6a1217cecf9de4ecd54 | 3 | 121 / 16 |
| NQ02FU | 81800ba0faae96cd92ac3bc3a06b5063344173fd | 8 | 376 / 249 |
| NQ03FUFU | 530cf85caee0023322e20f66eb84b68ab7031729 | 4 | 180 / 9 |
| NQ09FFU | 3c42dda93c6ed5fc58afc57a413eaf64f44091d8 | 4 | 49 / 3 |
| NQ20 | ee52bbcc1ba3e54df0cd866bc85a5446a46c4004 | 8 | 1076 / 0 |
| NQ11 | 30ed7506276a2fe0f24f6cb40f697b064830766e | 8 | 824 / 0 |
| NQ02 | 2526ecf1badfff354b5b5c76946c8933dbd46dd5 | 8 | 1269 / 0 |
| NQ03FU | 4b4090a3ff20918129aa6a8735dcc98bc2853db7 | 2 | 366 / 42 |
| NQ19F | a1a105b0f4b0b004b1fadf191804ee044777aa45 | 6 | 784 / 0 |
| NQ09F | 7496297740f63e8a795d87b3a770dacbc114ab66 | 7 | 972 / 0 |
| NQ03 | 1aa0c2629f1b0c727f3f810a8ad5045aa57296ac | 8 | 2503 / 0 |
| NQ04FU | 9193482d7162591084656711041468b6e8c23509 | 2 | 143 / 8 |
| NQ01FU | fe2bfb2520ce3c7e9d661bb7e466178b21450450 | 3 | 108 / 3 |
| NQ07FU | 0eb7e7b99fa936ca32894e280f833bc62f74802b | 4 | 448 / 44 |
| NQ12 | ac252036be1ef0f10cd41ce78538cd14a162294b | 6 | 674 / 0 |
| NQ01 | 55d9df88f55790f7ab57b5f421b84182815708bb | 4 | 9 / 6 |
| NQ01 | 7d9663dab8f729a67aa5eeae65eb449ae543f96d | 62 | 8962 / 79 |
| NQ01 | 14a6db9009d40b3588a08b666d20cb17b2da514f | 1 | 92 / 0 |
| NQ00 | 026e8bd6c2edf72d2386e6338be7576a45e7be80 | 11 | 1916 / 0 |
| NQ05FU | 5511a4cd1c0fb5fb68297d80b06f0aabbca02b21 | 4 | 44 / 4 |
| NQ08 | 915d7905160314fd978124f9bce2d90363a40167 | 6 | 885 / 0 |
| NQ06 | 98f914a18e7729e8d111d676951d66a78bd0715e | 4 | 700 / 0 |
| NQ10 | b3da91be14bffcee6ad1021541ef45209243c1e4 | 3 | 888 / 0 |
| NQ05 | 4797246897086308888c7bbba16811f8073a7897 | 8 | 1161 / 0 |
| NQ18c | 0d28de902e54a1c1edc4fb6a5bb4b157d599e00b | 8 | 1020 / 0 |

**Kết quả R1–R10.** FINDINGS nghĩa là chuẩn sản phẩm có sai lệch đã ghi; các cổng hoàn tất công việc review được kiểm riêng ở self_review.md.

| Area | Verdict | Tệp/đường đọc chính | Lệnh và bằng chứng | Finding ids |
|---|---|---|---|---|
| R1 bản quyền/brand | FINDINGS low | toàn js/nq + content/nq; server API/migration; audio/sfx; SOURCES; shingle tool/test/fixture | static-audit-final, brand CLI, NQ05 trong nq.tap; raw-brand plain/preload; anti-copy-control.json | 14 |
| R2 riêng tư | FINDINGS | board/store+ui, flowers, visit/tracker, role/identity+tasks+uniform, wall, sync; server project/SQL/log boundary | runtime-final, budget-storage-clock, safety HTTP và server-nq15; storage-keys/unsafe-board-dom | 02,12 |
| R3 an toàn trẻ em | FINDINGS | board/rules+ui; wall store/ui; glue pendingPosts; shared textfilter/trust/brands; server validate/freeSay | safety 53 ca × 2 mode; 25 biến thể client + 25 HTTP; sync-permission; server-nq15 | 01,04 |
| R4 cờ | FINDINGS | flag/index/main guarded line; ceremony overrides; sync và server config/API | NQ13 spy import OFF; runtime-final flags; server-nq15 OFF/0-write, sync no-throw/dispose | 03 |
| R5 tích hợp | FINDINGS | tất cả producer/listener, glue/world/visit/role/teachers, pages manifest + builder selection, KNOWLEDGE | event-contract.md; NQ13 full-trip/BFS; static manifest include/deny; runtime-final photo | 10 |
| R6 vòng đời/perf | FINDINGS | toàn js/nq; shared ROOM_BUDGETS và ownership humanoid | lifecycle-audit.md; NQ room/resource tests; runtime-final far/leave; whole-yard budget witness | 08,09,11 |
| R7 i18n/text | FINDINGS | toàn js/nq/content/nq; shared ui_text; UI panel/board/talk; proper-names fixture | hai scanner CI, focused scans, shared-sink spies, NFC/SVG/hash checks | 05,06,07 |
| R8 thời gian | FINDINGS low; lịch lễ PASS | shared/ceremony, stores, flowers, role tasks, wall/groupByKhoa, server vnDay | nq06 + other NQ boundaries trong nq.tap; ambient-clock witness | 13 |
| R9 máy chủ | FINDINGS bộ lọc; các kiểm còn lại PASS | nq_board API; migration245/runner/security; main/config/env example/Docker; NX102 route/adapters/report | server-nq15 28/0; server-census-evidence 16/0; server regress 65/0/2 skip; safety real HTTP | 01 |
| R10 chất lượng test | FINDINGS | mọi tests/nq + fixture + docs/NQ*_REPORT; server NQ15/census test | 409 test hiện có không skip/todo; code/report base-red cross-check; base-red-review.md | 05,09,15,16 |

R1: Không có new Image/TextureLoader/ImageLoader, URL tệp ảnh/âm thanh/font mới hoặc fetch trong js/nq theo mẫu yêu cầu; nội dung dùng import JSON/canvas. fontReady/document.fonts.load chỉ chờ các font UI3 đã có, không thêm font asset. Không thấy logo/motto/anthem, bản ghi âm hay bảng nốt chép từ tác phẩm; sfx tự sinh theo seed và quy tắc. Đây là kiểm mã/nguồn, không phải phê duyệt nghe nhạc hay nhận dạng mọi giai điệu đã tồn tại. brandHits content/server NQ = 0, JS NQ có đúng hai hit kỹ thuật của một font fallback (14); scanBrandText theo context = 0. Anti-copy là phép thử thật: **9/9 nguồn metadata, 15.500 hash/17.008 cửa sổ, 233.993 byte; control chín từ bị bắt, tám từ không bị bắt**, mọi copy VI/EN không trùng cửa sổ chín từ. Không tải lại nguồn/mạng ngoài.

R2: Role chỉ {role,khoa?,at}; board chỉ id/kind/tpl hoặc text/sig/day/at và counter; flowers chỉ version/claimDay/held/given; visit chỉ tiến độ/id exhibit/badge timestamp; wall chỉ id/khoa/kind/tpl hoặc text/day/at và counter; sync chỉ pushed local-id → public remote-id. Ngoại lệ khóa ở 12, và nội dung phone khôi phục ở 02. Không thấy tên thật, năm sinh, lớp, IP hay device id trong các DTO/local schema. account_id ở bảng SQL là FK nội bộ cần cho quota/xóa tài khoản; không được trả về. Phản hồi công khai đúng chín trường id/surface/kind/tpl/text/sig/khoa/day/at, không account_id/client_id. NQ handler không log message text; router lỗi không copy request/response body vào observer. Chứng cứ PII dùng số tổng hợp, không người thật.

R3: free UI kiểm caps.freeSay mới khi submit; dưới 16 không có ô free và server không cho ghi/đọc free. Tên trường hợp lệ được token-swap rồi trả lại, khác pass bị từ chối tại máy, không có hàng duyệt; cap 140. Ma trận phone/URL/address/brand/profanity gồm nguyên dạng, bỏ dấu, NFD, zero-width, fullwidth: **24/25 biến thể bị chặn ở mỗi phía; brand/fullwidth được nhận** (01). Server thật trả 200 và lưu một hàng cho biến thể đó. Queue sau thu hồi freeSay còn gửi (04), nhưng server hiện có kiểm quyền mới và witness queue nhận 403; không gọi đó là bằng chứng server công bố lời của trẻ.

R4: NQ_DEFAULT=false; feature OFF chỉ import flag.js, overrides ngày/pha/sync không đánh thức feature; __hp.nq chỉ qua qaAllowed. Một dòng main nằm ngay sau initInteriors và có catch. Server default false, GET authenticated trả {enabled:false,entries:[]}, POST503 nq_board_off, 0 entry writes; client offline/error không throw, sync không tạo timer, late response sau dispose bị bỏ. Tuy nhiên **NQ_SYNC_DEFAULT=true** trái R4/DESIGN A1 (03); server OFF không làm mặc định client này thành đúng hợp đồng.

R5: [event-contract.md](/Users/macstudio/hp-world-work/jobs-out/NQ17/event-contract.md) truy vết đầy đủ 10 base event + role_set/role_task, đúng id, cell/seatId và adapter object/(type,detail). Test full-trip dùng gamehooks và phòng/store/tracker thật; BFS đến được điểm/ghế. Bước ảnh chỉ được thưởng qua shortcut (10), nên 7/7 xanh chưa chứng minh chụp thật. Thoại alumni live chỉ từ teachers.json teachers[].alumni[]; helper alumniLinesFor không được glue dùng. Actual compileRules/selectFiles chấp nhận **toàn bộ 55 js/nq + 19 content/nq + css/nq.css**, 0 missing/refused. Test build_pages cũng đã chạy trong selector nhưng đỏ inherited ngoài NQ; kiểm include/deny tĩnh là bằng chứng ship NQ, không tuyên bố toàn bộ bản dựng Pages xanh. KNOWLEDGE có mục nq2011; docs/schools/KNOWLEDGE_SCHOOLS.md tồn tại trước khi pointer được dùng.

R6: [lifecycle-audit.md](/Users/macstudio/hp-world-work/jobs-out/NQ17/lifecycle-audit.md) ghi pairing từng nhóm listener/timer/rAF và tài nguyên. Không setInterval/Math.random trong js/nq; không shadow maps, không dispose shared hp_humanoid/depth; resource identity/100 uniform cycles/late async được test thật trên Three CPU. Các phòng qua ROOM_BUDGETS T0..T3. Yard riêng cull150m/evict30s và confetti80m/life8s đúng, nhưng glue vẫn làm việc nặng khi xa (08); modal không đóng khi leave (11). Tổng yard có board+confetti: **T1 5 calls/2444 tris >4 calls; T3 5/10004 >10000 tris** (09). Không dùng số props riêng để chứng minh tổng đạt.

R7: 0 literal tiếng Việt trong scan JS NQ; các cặp vi/en, placeholder và NFC của 19 JSON đều đạt; không SVG text/tspan tiếng Việt. Proper-names fixture không đổi từ pre-feature qua BASE và checkout: SHA-256 **2b3dccdd707f3c59d37e50356107b08b792efd1bf564654a41ea4858afd9fd8c**. Tên thực giới hạn trường/địa danh và ba nhân vật §7; nhân vật giáo viên/học sinh chỉ theo vai. Ba đường DOM giữ string thô dù scanner sạch (05–07): cần shared contentText/userText + setUiText, không helper trùng tên hay nới scanner.

R8: Test thuần dùng UTC+7 ở 19/11 23:59:59.999 → 20/11 00:00, cửa sổ 13–21/11, mọi biên nửa mở của năm buổi và năm 2027; đồng hồ factory được tiêm. Lỗi thấp 13 là đọc Date.now trong grouping tường, không phải lỗi biên lễ đã chứng minh.

R9: Migration245 sau244, checksum/transaction/advisory-lock runner làm rerun no-op; RLS và REVOKE bảng/sequence; account FK ON DELETE CASCADE. Bearer → account limiter → gateActor → flag trước body/DB business work. POST whitelist khóa, body4096 byte, SQL parameterized, board5/wall1 một transaction khóa account và ngày VN; retry trước quota. GET lọc hidden/free theo readsFree và cap120/240; admin token + IP/Host/origin/JSON guard; xóa tài khoản dọn rows. .env.example chỉ comment false, Docker không default ON và có import closure Node-inert của wall parser. Census bốn route và hai adapters khớp, NX102 addendum nhất quán, không sửa gaps. Không chạy Docker/PostgreSQL thật hoặc chứng nhận lock-performance; các test dùng PGlite. Lỗi moderation server được ghi cùng 01, không nhân đôi finding.

**Lệnh và kết quả A2.** Mọi lệnh dài qua E/deadline.mjs (spawn detached, SIGTERM group và SIGKILL sau 2s chỉ khi xác minh ancestry hiện tại + cwd sở hữu, exit124 khi timeout). E/repro/run.mjs giữ argv/cwd/start/end/exit trong *.run.json và *.exit, stdout+stderr trong *.tap. Không có command nào timeout. Thiết lập:

~~~sh
export E=/Users/macstudio/hp-world-work/jobs-out/NQ17
mkdir -p "$E/repro" "$E/tmp" "$E/nx102"
set -o pipefail
dl(){ node "$E/deadline.mjs" "$@"; }
~~~

| Lệnh đã chạy từ worktree | Exit | Pass / fail / skip | Log cuối |
|---|---:|---|---|
| dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/*.test.mjs | 0 | 409 / 0 / 0 | nq.tap |
| dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/d5_brand.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/v2/g23_client.test.mjs | 0 | 42 / 0 / 0 | census.tap |
| dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs | 0 | 29 / 0 / 0 | design-regress.tap |
| dl 300 node tools/check_i18n_content.mjs --ci | 0 | 358 files; 167 findings cũ được CI cho phép; NQ=0 | i18n-content.tap |
| dl 300 node tools/check_i18n_js.mjs --ci | 0 | 9071 findings cũ; NQ=0 | i18n-js.tap |
| dl 300 node tools/ci_brand_grep.mjs | 0 | CLI sạch theo context, raw ngoại lệ 14 ghi riêng | brand.tap |
| dl 900 node --test --test-concurrency=1 server/test/nq15_board.test.js | 0 | 28 / 0 / 0 | server-nq15.tap |
| NX102_EVIDENCE_DIR="$E/nx102" dl 1500 node --test --test-concurrency=1 server/test/nx102_route_census.test.js | 0 | 16 / 0 / 0 | server-census-evidence.tap; nx102/test-production-census.json |
| dl 1800 node --test --test-concurrency=1 server/test/{ops_static,core,db,boot,nx169_player_rep,tour_stamps,v2_migrate}.test.js | 0 | 65 / 0 / 2 | server-regress.tap |

Argv thực tế có trong *.run.json. Hai skip server là kiểm ACL Windows và Windows PowerShell 5.1 trên Mac (không phải test NQ, không phải chứng cứ Docker). NQ15 report cũ gọi chúng là Docker-dependent; lần này ghi theo tên skip thực tế. Một lượt census đầu lỗi ENOENT vì thư mục evidence chưa tạo; đây là lỗi setup của lượt soát, được sửa bằng mkdir rồi chạy lại đúng lệnh. Chỉ server-census-evidence 16/0/0 dùng để kết luận, log đầu vẫn giữ và không gán thành lỗi sản phẩm.

Selector bắt buộc đã chạy nguyên lệnh, **full=no, changed=1, selected=31/1690**, exit1:

~~~sh
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6462888a78e4f2336a371416ebb2d7610a226f81 --run
~~~

~~~text
TEST_SELECT pass=539 fail=5 files=31 ms=958425 skip=1
~~~

[selector.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/selector.tap) và [selection.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/selection.tap) giữ nguyên lựa chọn/footer. **Không chạy full suite.** SELECTOR_FULL_SKIPPED không áp dụng vì selector không yêu cầu FULL. Không lọc test browser khỏi danh sách. Các lane NX125/NX142 được selector gọi ở mode Node mặc định; browser chỉ là cờ GPU tùy chọn không được chọn. XB10 functional boundary là stub; CIFIX66 trong NQ suite dùng HTTP loopback thật và stub browser. Không mở browser/GPU cho lượt soát này. Một skip selector là fixture đầu vào R0_OV không được bật, nguyên trạng test có sẵn.

| Failed selected file | Số ca | BASE replay | Phân loại |
|---|---:|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 | base-env-root.tap; cùng ENOENT scandir /proc | base/env (Linux-only) |
| tests/pages/build_pages.test.mjs | 2 | base-pages.tap; cùng toàn bộ release-error diff và exit 1 vs 2 | base/inherited; ngoài NQ |

Đối chứng dùng detached checkout **đúng BASE ghim**, đã gỡ sau kiểm tra (base-worktree-remove exit0). [base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/base-comparison.json) xác nhận cả 5 error block giống nhau sau chỉ chuẩn hóa root, thời lượng và stack nội bộ Node do name-pattern; giữ nguyên tên test, mã lỗi, repo frame, diff và actual/expected. BASE pages chạy `node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs`; FIX2FU dùng preload/serial. Probe BASE phụ còn chạy NX86 và có bốn lỗi prctl; NX86 **không** nằm trong selector lần này, không cộng vào fail5.

FIX2FU bỏ lại fixture bận sau lỗi /proc: chỉ các PID do chính session tạo được thu hồi, sau ancestry/cwd mới trước từng signal. Giữ nguyên ba assertion đỏ và selector tiếp tục đến footer. Receipt: selector-cleanup-1/2/3.json, base-root-cleanup-1/2/3.json và owned-tree JSON. Audit cuối [completed-process-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/completed-process-audit.json) thấy một số PID đã được tái sử dụng ở job khác: không gửi signal nào trong audit đó. Không giải phóng port, không kill theo tên/port/SHA, không đụng tiến trình hay temp của job khác.

**Regression fails-on-BASE mới.** Mọi regression test dưới E/repro self-load register ở statement đầu và chỉ dynamic-import repo sau đó. Mã được probe vẫn nguyên byte của BASE (validation.json:158/158). Năm test file chạy cả plain và preload, tổng mỗi mode **68 tests = 50 pass + 18 expected red, 0 skip/todo**. Đây là witness cho lỗi review, không phải thay đổi test/sản phẩm được bàn giao.

| File dưới E/repro | Plain / preload logs | Pass / red mỗi mode |
|---|---|---:|
| safety-regression.test.mjs | safety-plain.tap / safety-preload.tap | 50 / 3 |
| runtime-regression.test.mjs | runtime-final-plain.tap / runtime-final-preload.tap | 0 / 9 |
| sync-permission.test.mjs | sync-permission-plain.tap / sync-permission-preload.tap | 0 / 1 |
| budget-storage-clock.test.mjs | budget-storage-clock-plain.tap / budget-storage-clock-preload.tap | 0 / 4 |
| raw-brand.test.mjs | raw-brand-plain.tap / raw-brand-preload.tap | 0 / 1 |

Mẫu lệnh tái hiện (script khác thay đúng tên bảng; mỗi lệnh exit1 dự kiến):

~~~sh
dl 300 node --test --test-concurrency=1 "$E/repro/safety-regression.test.mjs"
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 "$E/repro/safety-regression.test.mjs"
~~~

**Phát hiện theo độ nghiêm trọng.** JSON nguồn có đủ schema TASK 3, không mất scenario/fix/witness: [findings.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/findings.json). Dòng nguồn dưới đây lấy từ git show BASE, không phải số dòng ước lượng.

**NQ17-01 — blocker / R3 / CONFIRMED / NQ07 → NQ07R**

Tên thương hiệu fullwidth lọt bộ lọc dùng chung ở client, tường và server. [js/nq/board/rules.js:62](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/board/rules.js:62)

Tài khoản có freeSay gửi “Ｃảm ơn Ａｐｐｌｅ”. hasBrand chỉ xét NFC/word tokens, không gấp ký tự tương thích. Client trả ok:true; POST thật trả 200 và DB có 1 hàng; wall store cũng lưu. Đối chứng tên trường hợp lệ và 24 tổ hợp nguy hiểm khác mỗi phía đạt.

Witness: [safety-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/safety-plain.tap), [safety-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/safety-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 SAFETY server accepted brand/fullwidth`. Thông báo bổ sung: `NQ17 SAFETY client accepted brand/fullwidth`; `NQ17 SAFETY wall persisted fullwidth brand`. Quan sát: [server-filter-probes.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/server-filter-probes.json), [filter-probes.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/filter-probes.json).

Sửa tối thiểu: Trong rules.js, so thương hiệu trên dạng NFKC đã chuẩn hóa cho cả đầu vào và đầu ra, giữ nguyên spelling hợp lệ khi trả tên trường. Thêm ca fullwidth client/wall; kiểm lại HTTP NQ15 bằng chứng dùng chung. Không nới textfilter hay scanner.

**NQ17-02 — blocker / R2 / CONFIRMED / NQ07 → NQ07R**

Bảng DOM hiển thị số điện thoại từ entry khôi phục chưa được lọc lại. [js/nq/board/ui.js:95](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/board/ui.js:95)

Khôi phục hp3d.nq.board.v1 hợp lệ schema với free text “Gọi em 0912345678”, mở bảng bằng interaction thật: DOM hiện cả số và chữ ký. Canvas đã từ chối cùng record. Đây là dữ liệu tổng hợp trong fixture localStorage, không phải thông tin người thật hay chứng cứ rò qua mạng.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 PRIVACY restored phone rendered in board DOM`. Quan sát: [unsafe-board-dom.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/unsafe-board-dom.json).

Sửa tối thiểu: Trong store.js/ui.js, loại free record không qua checkBoardText khi khôi phục/đọc; mint userText từ verdict hợp lệ và dùng shared setUiText. Giữ quyền đọc readFree độc lập quyền viết freeSay.

**NQ17-03 — blocker / R4 / CONFIRMED / NQ15 → NQ15R**

NQ_SYNC_DEFAULT đang true, trái yêu cầu đồng bộ tắt mặc định. [js/nq/flag.js:2](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/flag.js:2)

Chỉ ?nq2011=1 đã khiến nqSyncEnabled trả true và nạp sync khi có net callable, dù không có ?nq2011sync=1. NQ_DEFAULT vẫn false và server default false; phát hiện không khẳng định server đã bật vận hành.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 FLAG sync enabled without explicit opt-in`.

Sửa tối thiểu: Đổi NQ_SYNC_DEFAULT=false trong flag.js; test sync chủ động dùng ?nq2011sync=1, giữ kill switch và feature-OFF inert; sửa mô tả NQ15/KNOWLEDGE thuộc gói để không gọi mặc định ON là opt-in.

**NQ17-04 — blocker / R3 / CONFIRMED / NQ13 → NQ13R**

Queue sync gửi free text sau khi trust.caps.freeSay đã bị thu hồi. [js/nq/glue/install.js:62](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/glue/install.js:62)

Đăng free text hợp lệ khi loader sync đang chờ, sau đó freeSay=false/readFree=true rồi cho loader hoàn tất: có một POST kind:free. Kiểm UI chỉ diễn ra lúc submit; flush chỉ kiểm đọc. Server giả lập trả 403 và server thật đã có kiểm quyền mới; lỗi xác nhận ở cổng client/queue, không khẳng định server nhận lời của trẻ.

Witness: [sync-permission-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/sync-permission-plain.tap), [sync-permission-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/sync-permission-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 SAFETY queued free text sent after freeSay revoked`. Quan sát: [sync-permission.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/sync-permission.json).

Sửa tối thiểu: Ở facade sync.post và trước flush pendingPosts trong glue/install.js, kiểm canFreeSay() mới cho kind:free; bỏ entry mất quyền trước khi gọi push. Giữ câu mẫu, offline memory và kiểm quyền server. Đây là hợp đồng NQ13/NQ15 nên giao NQ13R.

**NQ17-05 — high / R7 / CONFIRMED / NQ07 → NQ07R**

Board UI dùng helper trùng tên setUiText để ghi string trực tiếp. [js/nq/board/ui.js:4](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/board/ui.js:4)

Mở bảng qua installNq thật: tiêu đề, câu mẫu, preview và entry viết textContent từ ui.js:4, không qua js/shared/ui_text.js. Test NQ07FU cuối tệp hiện chỉ khẳng định helper giả này tồn tại. Scanner tĩnh vẫn báo sạch; spy sink runtime ghi được bypass.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 UITEXT board content bypassed shared setUiText`. Quan sát: [ui-board-writes.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/ui-board-writes.json).

Sửa tối thiểu: Bỏ helper cục bộ; import shared setUiText/contentText/uiFormat. Nội dung mẫu dùng các fragment đã đăng ký, free dùng userText(checkBoardText(...)). Thay assertion tên helper bằng spy shared sink và từ chối bảng/raw string chưa đăng ký trong tests/nq/nq07_board.test.mjs.

**NQ17-06 — high / R7 / CONFIRMED / NQ01 → NQ01R**

HUD nội thất ghi nội dung JSON và nhãn hành động trực tiếp vào DOM. [js/nq/interior/panel.js:7](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/interior/panel.js:7)

Vào hành lang thật: help, Thêm, Rời và title viết textContent trong panel.js; controller cũng truyền nhãn đã chuyển thành string. Các mũi tên kỹ thuật bị loại khỏi phép kiểm. Ba sink node/setTitle/setActions đều cần giữ provenance.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 UITEXT interior content bypassed shared setUiText`. Quan sát: [ui-interior-writes.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/ui-interior-writes.json).

Sửa tối thiểu: Giữ UiText từ các bảng phòng/interior đã đăng ký qua controller tới panel; tạo nhãn bằng contentText/uiFormat/uiJoin và gọi shared setUiText ở node/setTitle/setActions. Cập nhật fixture NQ01 đăng ký content, không đăng ký string tùy ý trong sink.

**NQ17-07 — high / R7 / CONFIRMED / NQ08 → NQ08R**

Panel thầy cô đưa role và lời thoại JSON thẳng vào textContent. [js/nq/teachers/talk.js:20](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/teachers/talk.js:20)

Mở talk trong lớp qua game action: heading, câu chào/cựu học sinh, next/close và dòng cảm ơn đều qua helper DOM thô. Các câu hiện là hư cấu/an toàn nhưng đường chữ vi phạm hợp đồng UiText bắt buộc.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 UITEXT teacher content bypassed shared setUiText`. Quan sát: [ui-teacher-writes.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/ui-teacher-writes.json).

Sửa tối thiểu: Trong talk.js giữ bảng teachers đã đăng ký; chọn chỉ số câu và mint contentText tại đúng đường dẫn rồi shared setUiText. L chỉ chọn ngôn ngữ; cập nhật fixture/spy trong nq08_teachers.test.mjs.

**NQ17-08 — medium / R6 / CONFIRMED / NQ13 → NQ13R**

Tick ngoài 150 m vẫn animate NPC và cập nhật toàn bộ matrix runtime ẩn. [js/nq/glue/install.js:167](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/glue/install.js:167)

Đặt người chơi cách tâm sân 200 m, frame thật gọi worldRoot.updateMatrixWorld(true) một lần và đổi pose bảo vệ dù worldRoot.visible=false. Yard riêng đã cull/evict đúng; lỗi nằm ở glue tick.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 PERF distant frame still animates hidden runtime`. Quan sát: [far-work.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/far-work.json).

Sửa tối thiểu: Chặn update roster/matrix/UI ngoài 150 m khi không trong phòng; giữ một nhánh kiểm khoảng cách và chuyển trạng thái để dừng âm thanh, tháo uniform/nametag, xử lý yard eviction. Không tạo timer mới.

**NQ17-09 — medium / R6 / CONFIRMED / NQ11 → NQ11R**

Ngân sách sân chỉ kiểm props, bỏ board + confetti trong tổng nhóm. [js/nq/yard/props.js:53](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/yard/props.js:53)

Pha confetti, texture bảng do NQ13 truyền: đo group thật T1=5 calls/2444 tris (giới hạn 4/3500), T3=5 calls/10004 tris (8/10000). Test hiện chỉ áp trần vào stats.props và báo confetti riêng, nên vẫn xanh.

Witness: [budget-storage-clock-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-plain.tap), [budget-storage-clock-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 BUDGET T1 total calls=5/4 triangles=2444/3500`. Thông báo bổ sung: `NQ17 BUDGET T3 total calls=5/8 triangles=10004/10000`. Quan sát: [yard-total-budget.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/yard-total-budget.json).

Sửa tối thiểu: Trong yard/decor/props giảm/gộp một batch ở T1 và tối thiểu 4 tris props ở T3 khi có board; đo cả yard.group gồm confetti ở nq11_yard.test.mjs. Giữ số hạt và trần owner, không nâng ngân sách hay tách confetti khỏi tổng.

**NQ17-10 — medium / R5 / CONFIRMED / NQ13 → NQ13R**

Interaction góc ảnh cấp photo_taken trước khi có ảnh chụp. [js/nq/glue/install.js:119](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/glue/install.js:119)

Prompt nq:photo nhận thẳng createPhotoSpot, world/interactions.js gọi photo.shoot(pos); hàm này chỉ phát fact. Một lần bấm đã hoàn tất bước ảnh, không mở/chụp camera và không có hp-photo-shot. Event thật ở photo4 hiện chỉ phát khi v2 bật.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 EVENT photo_taken emitted without any hp-photo-shot or capture`.

Sửa tối thiểu: Nối một adapter chụp ảnh thật trong glue: chỉ gọi photo.shoot với vị trí lúc chụp sau callback tạo ảnh thành công của renderer/camera; hủy/lỗi không phát fact. Giữ listener hp-photo-shot cho capture thật, tránh phát hai lần. Sửa hợp đồng nối NQ12/NQ09 ở NQ13R, không sửa so16/art.json.

**NQ17-11 — medium / R6 / CONFIRMED / NQ13 → NQ13R**

Rời phòng không đóng modal bảng hoặc tường và listener của modal. [js/nq/glue/install.js:93](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/glue/install.js:93)

Mở bảng trong lớp hoặc tường trong hành lang rồi gọi leave thật qua controller: FORM còn 1, listener document còn 2 so với baseline 1. dispose toàn bộ cuối cùng vẫn dọn được. Nhánh adopt(null) chỉ đóng talk/view/audio.

Witness: [runtime-final-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-plain.tap), [runtime-final-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/runtime-final-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 LIFECYCLE board modal survives room leave`. Thông báo bổ sung: `NQ17 LIFECYCLE wall modal survives room leave`.

Sửa tối thiểu: Đóng boardUI và wallUI tại nhánh rời/chuyển phòng trong glue/install.js trước adopt(null), kèm ca mở→leave→vào lại cho cả hai modal. Giữ dispose hiện có.

**NQ17-12 — medium / R2 / CONFIRMED / NQ13 → NQ13R**

Tích hợp ghi thêm hai khóa localStorage ngoài sáu khóa cho phép. [js/nq/glue/install.js:79](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/glue/install.js:79)

tasks.start ghi hp3d.nq.roletasks.v1={day,done}; nút uniform ghi hp3d.nq.uniform.v1={on:false}. Cả hai đã được KNOWLEDGE mô tả nhưng R2 chỉ cho board/flowers/visit/role/wall/sync. Không tìm thấy PII trong hai record; đây là lệch allowlist, không phải rò danh tính.

Witness: [budget-storage-clock-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-plain.tap), [budget-storage-clock-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 STORAGE unlisted persistent keys`. Quan sát: [storage-keys.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/storage-keys.json).

Sửa tối thiểu: Trong glue/install.js truyền storage:null cho tasks/uniform để hai tùy chọn dùng memory và không phát sinh khóa ngoài hợp đồng; giữ role đúng {role,khoa?,at}. Đồng bộ mô tả KNOWLEDGE thuộc NQ13. Không tự suy ra owner đã mở rộng allowlist.

**NQ17-13 — low / R8 / CONFIRMED / NQ20; batch low, không hộp**

groupByKhoa đọc đồng hồ môi trường thay vì nhận clock đã tiêm. [js/nq/wall/wall.js:104](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/wall/wall.js:104)

Trap Date.now rồi nhóm entry hợp lệ với mốc 2027: hàm ném lỗi do đọc ambient clock. Runtime hiện dùng năm an toàn nên chưa thấy sai ranh giới lễ; vấn đề là tính tất định/API clock của nhóm tường.

Witness: [budget-storage-clock-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-plain.tap), [budget-storage-clock-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/budget-storage-clock-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 CLOCK unexpected ambient Date.now in wall grouping`.

Sửa tối thiểu: Cho groupByKhoa nhận nowMs/now qua tham số và truyền clock từ caller; dùng nó cho parseKhoa. Batch low cho owner, không mở hộp.

**NQ17-14 — low / R1 / CONFIRMED / NQ19F; batch low, không hộp**

brandHits thô có hai hit kỹ thuật từ font fallback -apple-system. [js/nq/tex/uniform_badge.js:30](/Users/macstudio/hp-world-work/macq/wt/NQ17/js/nq/tex/uniform_badge.js:30)

brandHits trên uniform_badge.js trả hai hit; scanBrandText theo context trả 0. Đây là tên nền tảng trong CSS font, không phải thương hiệu hiển thị hay chứng cứ vi phạm bản quyền; chỉ làm hỏng yêu cầu literal brandHits=0 của lượt soát.

Witness: [raw-brand-plain.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/raw-brand-plain.tap), [raw-brand-preload.tap](/Users/macstudio/hp-world-work/jobs-out/NQ17/raw-brand-preload.tap); exit 1 ở cả plain/preload. Thông báo chính xác: `NQ17 BRAND raw scan matches platform font fallback`.

Sửa tối thiểu: Bỏ fallback -apple-system dư sau system-ui trong uniform_badge.js nếu owner giữ gate raw=0; không sửa BRAND_WATCH/scanner. Batch low, không hộp.

**NQ17-15 — low / R10 / PLAUSIBLE / NQ10; batch low, không hộp**

Chứng cứ base-red NQ10 được ghi nhận là kiểm export tồn tại. [docs/NQ10_REPORT.md:43](/Users/macstudio/hp-world-work/macq/wt/NQ17/docs/NQ10_REPORT.md:43)

Báo cáo A2 ghi NQ10: drumSchedule missing. Assertion đầu ở nq10_sfx.test.mjs:123 kiểm typeof trước mọi kiểm lịch trống. Mã kiểm lịch phía sau có ý nghĩa và hiện xanh; báo cáo cũ chưa chứng minh đỏ theo hành vi như R10 yêu cầu.

Nguồn đối chiếu: `tests/nq/nq10_sfx.test.mjs:123`; Không chạy lại artifact base-red lịch sử và không gọi kiểm đọc nguồn là witness runtime. Chưa có red witness nên giữ PLAUSIBLE.

Sửa tối thiểu: Bổ sung fallback inert và một assertion đầu so lịch trống thực tế; lưu đối chứng đỏ theo hành vi trong test/report NQ10. Batch low, không hộp.

**NQ17-16 — low / R10 / PLAUSIBLE / NQ12; batch low, không hộp**

Chứng cứ base-red NQ12 dừng ở kiểm factory tồn tại. [docs/NQ12_REPORT.md:64](/Users/macstudio/hp-world-work/macq/wt/NQ17/docs/NQ12_REPORT.md:64)

Báo cáo A2 ghi NQ12: createNqInteractions missing; nq12_world.test.mjs:36 kiểm typeof trước assertion prompt 3.9/4.1 m. Test khoảng cách hiện có là thật nhưng named first red được ghi chỉ xác nhận module/factory xuất hiện.

Nguồn đối chiếu: `tests/nq/nq12_world.test.mjs:36`; Chỉ có source/report tại BASE; không xác nhận lại log base-red lịch sử. Chưa có red witness nên giữ PLAUSIBLE.

Sửa tối thiểu: Dùng provider inert làm fallback và cho assertion khoảng cách 3.9/4.1 m fail trước; ghi lại đối chứng hành vi trong phạm vi NQ12. Batch low, không hộp.

**Hộp sửa một vòng.** File list là phạm vi sửa tối thiểu đề xuất trên các file đã có ở các merge nguồn; không phải quyền thay scanner/shared infrastructure. NQ13R gom seam xuyên gói. Các gói sửa tự chạy acceptance của chúng; NQ17 không review lại.

| Box | Package | Finding ids | Files | Est. phút |
|---|---|---|---|---:|
| NQ07R | NQ07 | NQ17-01, NQ17-02, NQ17-05 | `js/nq/board/rules.js`, `js/nq/board/store.js`, `js/nq/board/ui.js`, `tests/nq/nq07_board.test.mjs` | 75 |
| NQ15R | NQ15 | NQ17-03 | `js/nq/flag.js`, `tests/nq/nq15_sync.test.mjs`, `tests/nq/nq13_integration.test.mjs`, `KNOWLEDGE.md`, `docs/NQ15_REPORT.md` | 20 |
| NQ13R | NQ13 / NQ15FU / các seam NQ09–12,18–20 | NQ17-04, NQ17-08, NQ17-10, NQ17-11, NQ17-12 | `js/nq/glue/install.js`, `tests/nq/nq13_integration.test.mjs`, `KNOWLEDGE.md` | 110 |
| NQ01R | NQ01 | NQ17-06 | `js/nq/interior/panel.js`, `js/nq/interior/controller.js`, `tests/nq/nq01_panel.test.mjs`, `tests/nq/nq01_controller.test.mjs`, `tests/nq/fixtures/nq01/rooms.test.mjs` | 45 |
| NQ08R | NQ08 | NQ17-07 | `js/nq/teachers/talk.js`, `tests/nq/nq08_teachers.test.mjs` | 35 |
| NQ11R | NQ11 | NQ17-09 | `js/nq/yard/props.js`, `js/nq/yard/decor.js`, `tests/nq/nq11_yard.test.mjs` | 40 |

Batch low cho owner: **13** clock tường (CONFIRMED), **14** raw brand trong tên font kỹ thuật (CONFIRMED), **15–16** chứng cứ đỏ lịch sử chỉ kiểm export (PLAUSIBLE). Không mở hộp cho low, không tự gọi hai nhận xét lịch sử là bug runtime hay red witness.

**Tự kiểm A3–A4 và giới hạn.** [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NQ17/self_review.md) reread TASK1–3/A0–A4; [validation.json](/Users/macstudio/hp-world-work/jobs-out/NQ17/validation.json) kiểm id duy nhất, mọi field/enum, thứ tự severity, box↔pkg, file tồn tại ở BASE, dòng trong range, thông báo đỏ/exit1 ở cả hai mode của mọi CONFIRMED và 158 file read-only nguyên byte. Git status trước commit chỉ có docs/NQ17_REPORT.md, diff-check sạch; report E/repo trùng byte. Không còn required completion FAIL. Không sửa lỗi sản phẩm trong lượt read-only này; các FINDINGS là phần bàn giao cần sửa trước mục tiêu ZERO bugs của §8. Không install/download, dùng paid API, child agent, browser/GPU, push/deploy/release hoặc restart máy chủ. Các phép đếm chỉ là CPU/Three/PGlite; không suy ra FPS, raster, PostgreSQL lock benchmark hay owner approval.

## NQ17 (2026-11-14)

Một suite xanh vẫn có thể bỏ sót nhánh Unicode tương thích, đọc lại dữ liệu đã lưu và quyền bị đổi trong lúc chờ loader. Dùng cùng input nguy hiểm trên client, store và HTTP thật, đồng thời giữ đối chứng hợp lệ cho tên trường và trẻ dưới 16. Kiểm sink runtime thay vì tên helper; đo cả group có đủ board/confetti thay vì một phần stats. Fact photo_taken chỉ được phát sau kết quả chụp thật. Tách GO hoàn tất review khỏi trạng thái sửa blocker và quyền phát hành; findings đi đúng hộp một vòng, không kéo NQ17 vào re-review. KNOWLEDGE.md giữ read-only; đây là bài học chờ chủ sở hữu tài liệu ghép vào.

FINDINGS: blocker=4 high=3 medium=5 low=4
STATUS: GO
