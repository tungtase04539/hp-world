# NQTT1 — Dòng thời gian 100 năm

Đã thêm trò xếp mốc lịch sử vào nút của thầy dạy Sử `nq_t02` trong phòng truyền thống. Ba vòng 4/5/6 thẻ, mỗi vòng 60 giây; hỗ trợ kéo chuột/cảm ứng, chạm hai vị trí để đổi và phím ↑/↓. Qua vòng hiện năm từ dữ liệu lịch sử và cộng mốc vào hộ chiếu; sai/hết giờ dẫn về reader hiện có.

Base duy nhất: `5e0a5302f2735328ba269df72c8c4bc7554b2af2`. Nhánh riêng: `mac/NQTT1`. Các commit triển khai/kiểm thử: `c97f3dabf`, `4cf3efce7`, `851521d30`, `b7d492081`, `2c3b8d230` (tiếng Việt, local). E = `/Users/macstudio/hp-world-work/jobs-out/NQTT1`. Không push, deploy, release, đổi ASSETS_SHA, cài gói, gọi dịch vụ ngoài hay dùng tác tử con.

## Trước và sau

- Trước: thầy Sử chỉ có hội thoại/tặng hoa; không có bộ chơi hay hook nút bổ sung. Kiểm thử ban đầu đỏ **0 đạt / 2 lỗi** ở đối chiếu pool H/M và hook extraActions (`base-red-initial.log`). Đã chép bản test cuối cùng vào worktree đối chứng ở đúng base: **1 đạt / 11 lỗi** cả plain/preload (`base-red.log`, `base-red-register.log`); hai assertion chính báo đúng pool rỗng và hook chưa có, không bị chặn bởi lỗi import. Ca migration duy nhất đạt trên base vì không thuộc hành vi timeline.
- Sau: **12/12** ca riêng xanh cả plain lẫn preload. Bộ riêng kiểm 2.000 seed mỗi vòng (6.000 bộ chia, mỗi bộ được chia lại để so tính tất định), loại năm trùng, khoảng cách, cặp gần, pool/nhãn, thứ tự sai, ánh xạ đủ mọi mốc, DOM, lưu trữ bị từ chối, thời gian, hộ chiếu, lifecycle và bộ điều khiển phòng thật. Log `timeline-test.log`, `timeline-register.log`.
- Pool thực tế là **14 mốc H/M trên 15 mốc**, tính tại runtime, không danh sách id trong JS; mốc 1929 mức L bị loại. Hai mốc cùng năm 2005 đều có nhãn nhưng không bao giờ ở cùng một bộ chia.
- Không đổi history/plaques/captions/teachers, phòng, texture, event contract hoặc glue/content. Timeline tự đăng ký JSON qua contentTable. Nội dung DOM đi qua contentText/uiFormat/setUiText; hook của talk nhận cặp vi/en thô qua L() theo R16.
- Kết quả `{v:1,best}` chỉ ở `hp3d.nq.timeline.v1`, bắt lỗi đọc/ghi. Không nhập tên, chat, bảng xếp hạng hay server. Qua mỗi vòng phát đúng một exhibit_view cho từng thẻ; tracker tự bỏ trùng, đủ 5 id sau vòng 1+2.

## Hồi quy và cổng kiểm tra

Các lệnh dài đều có timeout; selector dùng **5.400 giây**, đủ quy định chờ suất Mac. Không chạy full suite. Node 24/mac_compat không nhận đường dẫn thư mục `node --test tests/nq/` (ERR_UNSUPPORTED_DIR_IMPORT), vì vậy hai lượt được mở rộng đúng toàn bộ `tests/nq/*.test.mjs`, concurrency=2.

| Cổng | Candidate | BASE / phân loại | Bằng chứng ở E |
| --- | --- | --- | --- |
| `node --test tests/nq/*.test.mjs` | 702 đạt, 0 lỗi, 10 bỏ qua | Bỏ qua do NQOD5_MESHY chưa được staging; không sửa các test đó | nq-plain.log |
| Cùng nhóm với `--import ./tests/net/register.mjs` | 702 đạt, 0 lỗi, 10 bỏ qua | Như trên; test mới tự nạp register ở câu lệnh đầu | nq-register.log |
| NQTT1 + nq08 + nq13, plain/preload sau sửa cuối UI | 49 đạt, 0 lỗi ở mỗi lượt | nq08+nq13 không sửa: 37/37 xanh trên base | targeted-plain.log, targeted-register.log, base-targeted.log |
| Test riêng NQTT1 cuối cùng, plain/preload | 12 đạt, 0 lỗi mỗi lượt | Cùng bản test trên base: 1 đạt, 11 lỗi mỗi lượt; primary assertions đỏ đúng hành vi thiếu | timeline-test.log, timeline-register.log, base-red.log, base-red-register.log |
| `tests/nq*.test.mjs` với register | 24 đạt, 0 lỗi | Không có lỗi cần đối chứng | nq-root.log |
| Ba tệp selector bổ sung do KNOWLEDGE/report | 24 đạt, 0 lỗi | e9_xq_labels, gfx_gbrhffu_handoff, solo_public | selector-delta.log |
| `check_i18n_content.mjs --ci` | exit 0; 411 tệp, 167 finding cũ được CI chấp nhận | Base: 410 tệp, cùng 167 finding; bảng mới không finding | i18n-content.log, base-i18n-content.log |
| `check_i18n_js.mjs --ci` | exit 0; 9.036 finding cũ được ratchet chấp nhận; newFindings=[], growth=[] | Base cũng exit 0, cùng 9.036 finding; chỉ số tệp tăng 1056→1058 do hai module mới | i18n-js.log, i18n-js.json, base-i18n-js.json |
| `ci_brand_grep.mjs` | exit 0; 0 hit, 0 stale; content 0 hit | Base cũng exit 0 | brand.log, base-brand.log |
| checkContent/releaseText cho JSON và hai module mới | errors=[] | Qua test riêng và cổng NQ13 không đổi | timeline-test.log, targeted-plain.log |
| `tools/waterbfs.mjs` | exit 0; đủ 5 nơi tới được | Thuật toán/địa hình không sửa | waterbfs.log, water_debug.png |
| `tools/diag.mjs`, headless native Metal | Game ready, invariants đạt; exit 1 do tài nguyên local 404 | **base/env**: cùng danh sách HTTP lỗi và cùng các dòng JS 404; không lỗi thực thể mới | diag.log, base-diag.log |
| planBuild default + phocang, trên commit mã | Cả hai errors=[]; 4.466 tệp mỗi target | Không build/publish/deploy output | plan-build.json |
| listMigrations trên cây hiện tại | Không trùng version | Test mới đọc live migrations; không thêm/sửa migration | timeline-test.log |

Cổng diag được chạy nguyên logic qua local server cổng 0; wrapper ở E dùng beforeNavigate của launcher để chặn request ngoài loopback và ghi pathname HTTP lỗi (không query/header/body). Launcher giữ gpulock, ANGLE Metal. Lần đầu chưa có server nên connection refused; lượt hợp lệ có server riêng và đối chứng base. waterbfs được chạy với `HPW_DEBUG_DIR=E` để giữ ảnh debug trong phạm vi job; lần đầu công cụ dùng thư mục tạm mặc định, không dọn tệp tạm chung.

## TEST_SELECT

Lệnh bắt buộc: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e0a5302f2735328ba269df72c8c4bc7554b2af2 --run`.

Lượt đầu chọn 469/1919 tệp, full=no. Kế hoạch cuối gồm đủ 8 tệp WRITE_SET chọn 472/1919, full=no. Ba tệp chênh lệch đã chạy riêng (24/24 xanh), xem selector-delta.json. Sau Darwin skip, lượt --run thực thi 468 tệp; cộng 3 tệp delta là 471/472 tệp đã chọn, một watchdog được miễn riêng trên Mac. TEST_SELECT_WAIT_QUEUED là chờ semaphore Mac, không NO-GO. `tests/fix2fu_watchdog.test.mjs` được TEST_SELECT_DARWIN_SKIP vì /proc trên macOS; không chạy lại watchdog có rủi ro với tiến trình khác.

Dòng tổng kết nguyên văn (lượt bắt buộc đã kết thúc):

```text
TEST_SELECT pass=4801 fail=16 files=468 ms=3608856 skip=26
```

Exit 1 gồm **16 ca lỗi có sẵn: 15 base/env + 1 base**, không có lỗi mới của NQTT1. Tên mọi ca lỗi khớp đối chứng, xem selector-summary.json và các comparison.json ở E. Các nhóm root/v2/pages/other/server đều được chạy theo selector; không chạy full suite. Ba tệp tăng thêm ở kế hoạch cuối đã được chạy riêng 24/24 xanh.

| Tệp lỗi được chọn | Số ca | Candidate và base cùng lỗi | Bằng chứng base ở E |
| --- | --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Python không có prctl trên Darwin | base-nx86.log, base-nx86-comparison.json |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: scandir /proc không tồn tại; fixture giữ interval sau lỗi | base-i1e.log, base-i1e-comparison.json |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: NX75 supervisor đòi Linux /proc + prctl | base-nx07-nx75.log, base-nx07-nx75-comparison.json |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: cùng guard Linux; ca đợi startup cùng lỗi “real migration 220 startup must be held” | base-nx07-nx75.log, base-nx07-nx75-comparison.json |
| tests/pages/build_pages.test.mjs:263 | 1 | base: pin ảnh assets/art/cde/D_portrait_man_ga.webp đòi 42.648 byte, blob là 10.650 byte ở cả hai cây | base-build-pages-head.log, base-build-pages-comparison.json |
| server/test/i1a_economy.test.js:51 | 1 | base/env: mkdtemp /work/i1a-restart-XXXXXX, Mac không có /work | base-server-i1.log |
| server/test/i1e_internal.test.js:31 | 1 | base/env: /proc/self/task/PID/children không tồn tại trên Mac | base-server-i1.log |
| server/test/nx140_gateway_seq_fuzz.test.js:18,44 | 2 | base/env: cùng minimizedReplay.verified=false và resource-baseline / child-rss-ceiling trên native arm64 | base-nx140.log |

I1e candidate đã được dọn đúng hai fixture tự tạo (40661/40662), sau khi kiểm lại chuỗi cha thuộc timeout/selector của job và cwd nằm trong worktree; bằng chứng owned-i1e-cleanup.json. Thao tác dọn này không signal theo tên, cổng hay process group. Lượt base tái hiện lỗi /proc rồi timeout 180 giây (exit 124); khi guard dọn tới hai fixture base 46302/46312, chúng đã reparent nên guard từ chối signal. Job không gửi thêm signal. Trong lần kiểm cuối, hai PID này không còn tồn tại (owned-i1e-final.json). Đây là fixture đối chứng Linux bị lỗi, không phải tiến trình sản phẩm hay job khác.


## Gói chủ dự án

Chỉ một gói tại `E/owner/`:

- `NQTT1_5_vong_mau.png` + `vong_mau.json`: năm bộ chia bằng mã giao, seed cố định; nhãn tiếng Việt, thứ tự đúng, năm đọc từ history và số tấm mốc qua exhibitEntries/panelGroups.
- `NQTT1_pc.jpg` **1280×720**, `NQTT1_dt.jpg` **390×844**: bài sai giữa vòng với lời nhắc và nút mở reader. Hai ảnh `_thay.jpg` cùng kích thước chứng minh nút mới ở hội thoại thầy Sử.
- `capture.json`: `__hp.tier=1`, `__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, renderer phần cứng, không request ngoài origin, errors=[]; cả ba vòng 4/5/6 đều qua trong Chrome thật trên hai viewport, không cuộn ngang, vùng bấm nhỏ nhất 52 px. Native cũng kiểm kéo→chạm và Esc không rời phòng.
- `tom_tat.txt`: 8 dòng tiếng Việt hướng dẫn chơi và hộ chiếu.

Ảnh dùng harness offline với **createInstallation + createNqInterior thật**, cell/teacher roster thật và WebGLRenderer; không phải mock DOM hay ảnh ghép. Mọi Chrome dưới `tools/qa/gpulock.mjs` (Mac preload dùng chung lease Apple GPU, ANGLE Metal). Chữ trên ảnh mẫu dựng bằng HTML + UiText, không SVG text. Không thay hay chụp lại nội dung lịch sử thành asset phát hành.

| Mẫu / vòng | Seed cố định | Đáp án từ sớm đến muộn, kèm bảng đối chiếu |
| --- | --- | --- |
| 1 / vòng 1 | `NQTT1-mau-a` | 1920 — Bonnal đón học trò vào buổi khai trường (tấm mốc 1)<br>1945 — Học trò hòa vào Cách mạng tháng Tám (tấm mốc 2)<br>1972 — Từ lớp học, học sinh đi ra mặt trận (tấm mốc 3)<br>2000 — Đón huân chương hạng nhất về lao động (tấm mốc 7) |
| 2 / vòng 1 | `NQTT1-mau-b` | 1920 — Bonnal đón học trò vào buổi khai trường (tấm mốc 1)<br>1946 — Mái trường đổi sang tên Bình Chuẩn (tấm mốc 2)<br>1972 — Từ lớp học, học sinh đi ra mặt trận (tấm mốc 3)<br>2005 — Trường đạt chuẩn giáo dục cấp quốc gia (tấm mốc 9) |
| 3 / vòng 2 | `NQTT1-mau-c` | 1945 — Học trò hòa vào Cách mạng tháng Tám (tấm mốc 2)<br>1972 — Từ lớp học, học sinh đi ra mặt trận (tấm mốc 3)<br>1979 — Trường nhận lẵng hoa của Chủ tịch nước (tấm mốc 4)<br>2000 — Đón huân chương hạng nhất về lao động (tấm mốc 7)<br>2021 — Danh nhân hiện diện qua tên các phòng học (tấm mốc 12) |
| 4 / vòng 2 | `NQTT1-mau-d` | 1920 — Bonnal đón học trò vào buổi khai trường (tấm mốc 1)<br>1972 — Từ lớp học, học sinh đi ra mặt trận (tấm mốc 3)<br>1980 — Đón huân chương hạng ba về lao động (tấm mốc 5)<br>2015 — Thêm huân chương hạng nhì về Độc lập (tấm mốc 10)<br>2021 — Danh nhân hiện diện qua tên các phòng học (tấm mốc 12) |
| 5 / vòng 3 | `NQTT1-mau-e` | 1920 — Bonnal đón học trò vào buổi khai trường (tấm mốc 1)<br>1946 — Mái trường đổi sang tên Bình Chuẩn (tấm mốc 2)<br>1972 — Từ lớp học, học sinh đi ra mặt trận (tấm mốc 3)<br>1979 — Trường nhận lẵng hoa của Chủ tịch nước (tấm mốc 4)<br>1980 — Đón huân chương hạng ba về lao động (tấm mốc 5)<br>1985 — Hai lần ghi nhận lao động ở hạng nhì (tấm mốc 6) |

## Khác biệt với đề bài cũ và các sửa đổi ưu tiên

- R5: toàn bộ control focus trong trò là input (radio cho thẻ, input[type=button] cho hành động); chữ visible nằm trong label qua setUiText. Vì controller bỏ qua INPUT, ArrowUp/Down và Esc đến được trò. Thêm getCell trong đúng statement install; interval 100 ms dọn dialog/timer khi rời cell, vẫn cho mở lại ở lần ghé sau.
- R13: factory không kéo getPhase/getCell/cellData/teacherRig lúc khởi tạo; test kiểm 0 callback trước open và createInstallation có storage timeline/vase được seed sẵn vẫn ready.
- R15: sửa số pool 15/16 thành 14/15 theo dữ liệu thật; lời nhắc “Em xem lại tấm mốc thầy đang chỉ nhé” không dùng số bảng. Số n chỉ có trong báo cáo/vong_mau.json. Giữ 15 mốc lên 12 bảng, kể cả mốc L đã được duyệt trong phần triển lãm.
- R16: label extraActions là raw vi/en, không UiText; khi gather/flag dùng locked label và disabled=true, bấm không đóng hộp thoại thầy.
- X1: thêm ca listMigrations không trùng version, không đụng số migration của job khác. X2/R4: install chỉ ba thay đổi quy định: import ngay sau createTeacherTalk, một statement tạo timeline + disposer trước talk, và extraActions trong talk. Không sửa các anchor khác. Thứ tự merge quy định: TRONG1 → NQTT1 → NQTT2 → NQTT3; mỗi job sau rebase và chạy lại nq13_integration.
- Bổ sung hai label song ngữ `next` và `slot` cho chuyển vòng và vị trí hỗ trợ tiếp cận; giữ schema nq.timeline/1 và đủ mọi label bắt buộc. Năm kết quả không bị lặp vào nhãn thẻ.
- Một lỗi thao tác kéo→chạm được phát hiện qua kiểm native/flow: bỏ cờ chặn click còn sót khi trình duyệt không sinh click sau kéo; thêm assertion chạm tiếp để ngừa tái phát. Có thêm guard loại nhãn rỗng khỏi pool.
- Sau khi selector đã chạy test mới, bổ sung guard import cho trường hợp module UI chưa có trên base; các assertion giữ nguyên. Chạy lại bản test cuối cùng: candidate 12/12 xanh và base 1/12 xanh, cả plain/preload. Không đổi mã sản phẩm ở lần này.
- Kiểm thêm R5 phát hiện chạm phần chữ có thể làm focus rời INPUT. Ca real-interior đỏ 11 đạt/1 lỗi (`focus-red.log`), rồi thêm pointerdown giữ focus trong INPUT. Chạy lại toàn NQ plain/preload và các ca 12/49 đều xanh; Chrome thật kiểm click tiêu đề PC và tap tiêu đề điện thoại rồi Esc, cả hai giữ phòng và dọn dialog. Gói ảnh được chụp lại bằng bản sửa này, metadata copyFocus=INPUT trên cả hai viewport.
- Không có thay đổi hành vi, DOM, listener hoặc thứ tự focus mặc định của các thầy khác; nq08 và nq13 giữ nguyên và xanh. Không sửa tệp deny/tools/rooms/content nguồn.

## Test oracles updated

Không có. Không đổi assertion ngoài WRITE_SET, không nới gate.

## Incidental

Không có tệp tracked ngoài WRITE_SET. KNOWLEDGE chỉ thêm đúng một section ngay trước lần xuất hiện đầu của NQCLASS1; base worktree đối chứng ở E/base, không commit/push ở đó. Không đổi credential, môi trường phát hành hay tiến trình của job khác.

STATUS: GO
