# V2DEF — báo cáo 13/11/2026

V2_DEFAULT vẫn **false** trên nhánh `mac/V2DEF`. Resolver và các cổng được gom lại; bản vá cắt nhánh chỉ đổi đúng hai dòng. **Chưa được lật mặc định phát hành**: fixture OFF ngoài WRITE_SET làm rehearsal đỏ và public manifest còn blocker. **Server image còn thiếu dependency mới flag.js**, kể cả khi V2_DEFAULT=false; đây là lỗi mới của deliverable và không được phân loại BASE/env. Không push, deploy, khởi động dịch vụ sản phẩm, cài đặt, tải phụ thuộc hay dùng agent con.

## Phiên bản và đầu vào

- BASE ghim: `d05b30ab25d4f1cdb481c4381459d480289bbbba`; code HEAD: `4fe74724dd22313ad204be691c10116b7addd531`. Không dùng ref noibo cục bộ làm đích diff.
- Chuỗi commit code: `a9f1d8de8`, `4cabcdc01`, `19f6c7347`, `4fe74724d`; commit báo cáo được tạo sau khi chốt bằng chứng.
- Đã đọc CLAUDE.md, các mục G0a/G0b, manifest và kiểm thử của KNOWLEDGE.md; CUT_REL1711.md §0.1/§2.3 qua MAC_ATTACH.
- Node 24.22.2, darwin arm64. `deadline.mjs` và TMPDIR riêng nằm trong OUT; mọi lần dọn tiến trình có hồ sơ sở hữu/ancestry/cwd. Không lấy PID theo tên, cổng hoặc SHA.
- Hai bản test_select đính kèm và đường dẫn primer yêu cầu giống byte; SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

## Resolver và thứ tự cổng

| Site | Trước | Sau / thứ tự giữ lại |
|---|---|---|
| js/v2/flag.js | chưa có | V2_DEFAULT=false; v2From thuần; v2Requested lấy location khi gọi |
| registry.isV2Enabled | tự đọc query | buildFlag===true ưu tiên; opts không phải object hoặc search không phải string vẫn false; còn lại v2Requested |
| main.js | params.get('v2')==='1' | import tĩnh flag.js; guard v2Requested(location.search); import được đặt vào dòng trống 83, giữ các mốc nguồn 125/945 |
| dot3q.clientV2Enabled | cache rồi parser riêng | cache trước, rồi buildFlag / resolver |
| gameClockRequested | kiểm string rồi parser | kiểm string rồi resolver; non-string vẫn false |
| npcs.requested | feature true hoặc parser | features.v2Requested===true hoặc v2Requested() |
| boot.isI1V2Enabled | cache true / buildFlag / parser | cùng thứ tự, thay parser bằng resolver |
| street_help_ui.enabled | cache function hoặc buildFlag / parser | giữ ưu tiên cache, thay parser bằng resolver |

`v2=1` → true; `v2=0` → false; absent/rỗng/giá trị khác/non-string → defaultOn===true trong v2From. Lần xuất hiện đầu thắng. Chỉ flag.js còn `get('v2')` trong js/**/*.js. Các consumer getV2Enabled và server không đổi.

## Census và phạm vi

- Census gốc trước sửa: 254 dòng (`census.raw.txt`); census phân loại/bổ sung: 291 dòng: {'OTHER-FLAG': 65, 'PIN': 27, 'ON-EXPLICIT': 125, 'OFF-BY-OMISSION': 74}.
- Các ca tìm qua rehearsal có `source=flip`; pin số dòng shader tìm qua selector có `source=selector` và được giữ bằng bố trí import, không sửa test ngoài phạm vi.
- **OFF-BY-OMISSION ngoài WRITE_SET**: `tests/fixtures/nx21/probe.mjs:19` và `:38`. Loop ở :38 coi query rỗng/`v2=false` là OFF; assertion :43 đỏ khi default=true. Giữ nguyên file này theo phạm vi được giao.
- Selector flip còn tìm OFF ngầm ở `tests/net/dot3q_review.test.mjs:67` (ctx không có v2, ba trạng thái story), `tests/net/nx34a_session_lifecycle.test.mjs:337` (search rỗng; boot giữ phép OR), `tests/npc4_adapter.test.mjs:20` (buildNPCs không chọn mode). Cả ba file ngoài WRITE_SET được giữ nguyên; đối chiếu file trên BASE nằm trong base_selected_remaining.txt.
- `scope.json` kiểm từng hunk test/tool với census; test mới được phép riêng bởi TASK 4/6. Không đổi assertion logic để làm xanh. Incidental: **không có**.

## A0–A7

| Gate | Kết quả | Lệnh / bằng chứng |
|---|---|---|
| A0 | PASS, 10/10 | git show BASE + regex, requires.json |
| A1 | FAIL phạm vi | census.tsv, census-summary.json; hai site NX21 nêu trên |
| A2 | PASS | plain Node và preload: 5/0/0; base-red.tap có assertion V2DEF flag.js missing; final.tap, final_preload.tap |
| A3 final v2 | 5166/23/11 đạt/hỏng/skip | a3_final_v2.tap; lỗi kế thừa được đối chiếu bằng các file đỏ trên detached BASE |
| A3 flip v2 | 5136/53/11 đạt/hỏng/skip | a3_flip_v2.tap; 30 lỗi thêm quy về fixture NX21 ngoài WRITE_SET |
| A3 named | PASS, 107/0/0 mỗi cây | a3_final_named.tap, a3_flip_named.tap |
| A3 lint/index | PASS, exit 0 cả hai cây | i18n_*, brand_*, npc_*; cảnh báo có sẵn không được sửa |
| A3 selector | FAIL mới: server image thiếu flag.js; tập đã phủ đủ 822 file mỗi cây | selection*.json, test_select*.txt; chi tiết bên dưới |
| A4 | PASS | 15/15 guard, graph 676→677; chỉ thêm js/v2/flag.js, không có import; offgraph.json |
| A5 | PASS | 40 search × 9 giá trị cổng = 360 so sánh giống BASE; inert.json |
| A6 | PASS phần code | scope.json, diff --check với cr-at-eol, provides match; tất cả file đổi thuộc WRITE_SET |
| A7 | PASS nhánh ghi blocker; public chưa sẵn sàng | public_v2.json, public_v2_blockers.tsv; không sửa manifest |

A3 chạy đúng bộ v2 và chín file nêu trong task; thêm `--test-reporter=tap` để lưu bằng chứng. Test browser có sẵn được selector chọn đã chạy headless; đây là hồi quy, không phải chứng nhận GPU. Không chạy full suite.

Các lỗi BASE/env được tái hiện: sai số hình học số thực; /proc và supervisor chỉ hỗ trợ Linux; thiếu fixture /opt/box; SVG 0×0 trong cả hai góc night của G17; các probe cache/world cũ. Xem base_v2_*.tap, base_g17.tap, base_selected_initial.tap và base_fix2fu.tap. Các lỗi này không tự nó là lý do NO-GO của deliverable. NX140 tái hiện async/seeded ở lượt BASE đầu và sync ở lượt BASE thứ hai; RSS gate trên Mac thay đổi case lỗi giữa các lượt. NX102 không phải lỗi sản phẩm: một thư mục tmp của chính lượt bị timeout còn lại; dọn theo bằng chứng thời điểm/path sở hữu rồi giữ nguyên test, kiểm lại 16/0/0 (server_tail_recheck_final.tap). Xem failure_classification.json và owned-nx102-temp-cleanup.json.

Lỗi OWN-FIXED: pin producer/activation ở tests/gfx_patch_audit.test.mjs từng lệch khi thêm dòng import. Đã giữ dòng nguồn trong main.js; kiểm lại 27/0/0 ở cả hai cây (`gfx_patch_*_fixed.tap`). Rehearsal tìm các ca OFF ngầm còn lại và sửa trong phạm vi; nhóm kiểm lại 180/0/0 ở cây flip. Lượt proof chồng với chốt HEAD được giữ trong main_layout_*.tap, không dùng làm chứng nhận; chạy trên HEAD cố định đạt 3/0/0 cả hai cây (`i1e_stable_*.tap`, heap bound 6144 MiB).

## Selector

`SELECTOR_FULL_SKIPPED`: helper NX150 có 43 reader, vượt ngưỡng 40; task cấm full suite. Đã lấy tập test cho từng file đổi: 794 test trực tiếp, CLI mở rộng thành 822/1661, `full=false` ở cả hai cây. JSON nguyên bản FULL vẫn được giữ, không sửa selector.

Lượt gốc final/flip dùng `--base d05b30ab25d4f1cdb481c4381459d480289bbbba --run --no-cache --files-from selected-tests.txt` và bị giới hạn 2400 s; không dựng footer giả. Các nhóm đã xong/đang dở được ghi từ log; tiếp tục bằng selected-resume-*.txt (331 file đầu vào, có reader bổ sung), không chạy full.

- Final tiếp tục: exit 124; `Chưa có footer TEST_SELECT; xem log/exit của lượt này.`
- Flip tiếp tục: exit 124; `Chưa có footer TEST_SELECT; xem log/exit của lượt này.`

Footer chính thức của API runTests cho **riêng regression mới, một file** (không thay thế tập 822):

```text
TEST_SELECT pass=5 fail=0 files=1 ms=1344
TEST_SELECT pass=5 fail=0 files=1 ms=1346
```

Các lượt tiếp tục cũng chạm giới hạn 2400 s trong nhóm server. Đã hoàn tất từ chính file bị ngắt, không chọn thêm full suite; coverage.json xác nhận đủ **822/822 file mỗi cây**. Footer thật của các phần cuối:

```text
TEST_SELECT pass=1209 fail=6 files=119 ms=1484194 skip=4
TEST_SELECT pass=1157 fail=4 files=112 ms=923415 skip=4
```

BASE chỉ chạy lại các file đỏ, gồm 14 file bổ sung (`TEST_SELECT pass=266 fail=20 files=14 ms=448648`) và ba file server (`TEST_SELECT pass=25 fail=2 files=3 ms=102308 skip=2`). BASE pass cho cả ba file legacy OFF nêu ở census. Các chỉ số footer là từng phần chạy riêng, không cộng giả thành một footer toàn tập.

### Server image — blocker mới, không phải BASE/env

`server/src/game/worldclock.js:11` import vnHour từ game_time.js; game_time.js nay import flag.js. Image chỉ COPY/allow game_time.js và các shared file, không có js/v2/flag.js. `server/test/ops_static.test.js:124` pass trên BASE, fail trên final và flip. Thiếu dependency static này ảnh hưởng image cả khi default=false. `server/Dockerfile` và `server/Dockerfile.dockerignore` đều read-only/ngoài WRITE_SET: không sửa hoặc nới assertion. Xem server_image.json. Cần scope tiếp nối trước khi merge/deploy; không dùng ngoại lệ incidental fixture cho cấu hình sản phẩm.

## Rehearsal cắt nhánh và lưu tiến độ

`rel1711_v2default.patch`: đúng js/v2/flag.js và tests/v2/v2def_flag.test.mjs, mỗi file 1 dòng bỏ + 1 dòng thêm. Flag regression trên cây flip đạt 5/0/0. Flag true chỉ tồn tại trong worktree diễn tập; không commit flip. Không coi patch này đủ điều kiện cắt khi blocker còn mở. Worktree BASE/flip được gỡ sau khi hoàn tất các lệnh đang chạy.

Ca save dùng createTutorialSolo, createSoloOrigin, createI1Solo và bảng nội dung thật đọc qua fs/Response trong Node. Giữ wallet 213500, quest/claim, entitlements/outfit, vị trí và job; origin v2/store được thêm. Bộ đọc legacy trên cùng storage giữ mọi trường cũ; hp3d.rp và hp3d.lastPos giữ nguyên byte. Các module reader/solo và fixture NX04 khớp blob BASE (`save_compat.json`). Fixture NX04 là chữ ký hình học/vật liệu, không giả làm fixture save. V2DEFb vẫn phải chứng nhận luồng chơi/lưu/reload bằng browser thật.

## Public build

Plan công khai dùng planBuild({repo,commit:'HEAD',date:new Date(0),targetProject:'phocang'}). BASE có 3778 file, mã mới thêm flag.js thành 3779; tập file không đổi khi flip. Hợp nhất thử include của overlay có 4276 file, đủ tập required/client closure 512 đường dẫn; 497 đường dẫn còn thiếu trong manifest công khai hiện tại.

- BASE errors=1085; final errors=1085, bằng BASE sau chuẩn hóa số dòng trong WRITE_SET.
- Candidate errors=1008; thêm 0, bớt 77. Điều kiện task yêu cầu **bằng BASE**, nên candidate không đủ điều kiện ghi include dù số lỗi giảm. Không nới checker, tolerance, nội dung hay asset.
- Rows added: **0**. Đủ 497 hàng `PUBLIC_V2_BLOCKER <path> plan_errors_changed` trong [public_v2_blockers.tsv](/Users/macstudio/hp-world-work/jobs-out/V2DEF/public_v2_blockers.tsv), và public_v2.json. Các nhóm gồm content/v2, assets/v2, content/gfx/street_kit.json và companion decoder; cần gỡ blocker trước cut theo CUT §2.3.

## V2DEFb: bề mặt cần kiểm GPU/thiết bị

- NPC80 pool theo TIER 0/1/2/3: 8/24/48/80 slot; budget NPC4 far 16/32/64/96. Cảm ứng không đổi TIER.
- Bench registry legacy 16, v2 82; active lease do world v2 giữ và trả khi dispose.
- Vật liệu I1 và các seam shared library; v2 không tự bật cờ gfx2=materials. Kiểm texture/program/residency theo từng TIER.
- Hai nội thất đặc biệt, lot/stall trạng thái và lịch; clock phố 7175 giây thật/ngày, đồng bộ online và solo, weather/needs.
- Các luồng máy chủ tắt/không tới, tiến độ/reload và ngân sách thực tế còn thuộc V2DEFb. Job này không cấp chứng nhận GPU, ảnh hay hiệu năng.

## V2DEF (2026-11-13)

OFF ngầm còn ở ternary, global location, buildFlag:false và import sớm; census chuỗi một mình không đủ, rehearsal mới lộ đủ. Giữ HEAD cố định trong hai lần planBuild determinism, tránh chốt commit giữa hai lần. Pin số dòng có thể giữ bằng dùng dòng trống sẵn có, không sửa test ngoài phạm vi. Public closure đủ file vẫn cần qua đúng điều kiện lỗi của manifest.

STATUS: NO-GO: server image thiếu js/v2/flag.js (packaging ngoài WRITE_SET); 5 site OFF ngoài phạm vi làm flip thất bại; public_v2 còn 497 blocker.
