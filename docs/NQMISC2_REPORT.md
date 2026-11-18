# NQMISC2 — các lỗi nhỏ Ngô Quyền trước lễ 20/11

**GO cho phần giao.** Hoàn tất các mục 2–7 và 9; mục 1 bỏ được ngưỡng bật đèn lúc chạng vạng nhưng **chưa tái hiện hiện vật mảng xám/dây chấm ban ngày**; mục 8 **not reproduced**. Không coi hai phát hiện chưa tái hiện là đã sửa.

- Nhánh `mac/NQMISC2`; base ghim `cebe77f81901141eff417876f2d059bac93a0ebd` trên hotfix line. Không dùng ref noibo, không rebase.
- Bắt đầu 14:55 UTC ngày 18/11/2026; hoàn thành trong khoảng 32 phút, dưới giới hạn 140 phút. Đã đọc CLAUDE.md, phần NQ/GFX liên quan trong KNOWLEDGE.md và primer đính kèm.
- Client only; không child agent, push, deploy, release, Docker, dịch vụ production hoặc đọc auth homes. Mọi server QA dùng loopback/cổng tự cấp. GPU thật chỉ chạy qua gpulock, từng browser một.
- Report này được chép nguyên byte tới `E/NQMISC2_REPORT.md` (ignored, không commit) và `jobs-out/NQMISC2/NQMISC2_REPORT.md`. Danh sách SHA-256 runtime/test: [source-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/source-hashes.json).

## Từng mục

| Mục | Tái hiện / nguyên nhân | Phần giao, test và bằng chứng |
|---|---|---|
| 1 — mảng xám ban ngày / dây đèn | **Mảng xám: NOT DONE — chưa tái hiện**, không sửa đoán vào hình học. Sweep base T3 và qaTier=1 ở 10:00, 15:00: `night=0`, `night_place_bulbs.visible=false`; không thấy quads/dây đèn bị vẽ bằng màu xám. Có ngưỡng CPU 3% và shader alpha .004 làm bóng đèn bật theo nấc lúc chạng vạng. | Bỏ hai cutoff dương, chỉ ẩn khi factor bằng 0; alpha dùng cùng NIGHT_U tới 0. Không đổi cường độ/màu/facade emission, không làm đêm tối hơn. `nqmisc2_night`: base 1 fail/1 pass → nhánh 2 pass, cả hai mode. [D7 10:00 trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/before/t3_D7_10.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/t3_D7_10.png); [19:30 trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/before/t3_D7_19.5.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/t3_D7_19.5.png). |
| 2 — hộ chiếu 0/7 | **Có** trên game thật và Node: teleport vào giữa sân vẫn 0/7; tracker bỏ fact trước gate_enter. | `tracker.enter(inside)` idempotent, xét bounds hoặc room active khi cài/tick và trước fact đầu. Fresh arrival được toast; state đã lưu không báo lại. Kiểm spawn, restore, teleport, side-gate, room exit và fact đến trước frame. Base 4 ca liên quan đỏ; nhánh xanh. [0/7 trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_passport.png) / [1/7 sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_passport.png). |
| 3 — mất toast trong hội thoại | **Có**: toast nhiệm vụ phát lúc teacher dialog mở, `visibility:hidden`, mất trước khi người chơi đọc. Queue cũ chỉ giữ step. | Một FIFO NQ cho step/task/badge/stall/salute/ảnh đã giữ/lỗi keepsake và nội thất/notice trống; chờ modal, dịch khi xả, tối thiểu 5200 ms, dispose xoá. Adapter không sửa game.ui của host và hỗ trợ namespace ESM thật. Kiểm tiến độ ngay, handoff, spacing, locale, disposal, host non-NQ độc lập. GPU task→bouquet sau đóng dialog đều hiện EN, cách **5215 ms T3 / 5205 ms T1**. [trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_notices_blocked.png), [sau thông báo 1](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_notice_first.png), [sau thông báo 2](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_notice_second.png). Overlay milestone bình hoa online riêng không dùng #toast và giữ nguyên. |
| 4 — lời thầy cô quá ít | **Có**: guard lặp câu 1 sau hai lần “Trò chuyện tiếp”; mỗi greet/alumni chỉ hai dòng. | Thêm **44 cặp VI/EN tự viết**: cả 4 nhân vật × student/alumni/guest có ít nhất 5 câu/role. Không tên thật, lịch sử tự dựng, thương hiệu hoặc lời trích. Guest có bộ riêng; câu ở sân nối vào bộ đúng role; next vòng tròn không lặp ngay. 12 ca teacher×role đỏ base/xanh nhánh; đổi locale không nhảy cursor. [câu thứ ba trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_teacher_third_line.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_teacher_third_line.png); [English](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_teacher_en.png). |
| 5 — caption ngang đè joystick | **Có** ở 932×430: caption bắt đầu x=168, joystick phải x=208, chồng **40 px**. | Block CSS NQMISC2 cuối file: trái 220 + safe area, phải 180 + safe area; gap joystick **12 px**, test cả action columns và VI/EN, PC cao thông thường giữ layout cũ. Browser test đỏ base/xanh nhánh. [trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/before/t1_caption.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/t1_caption.png). |
| 6 — stall A thua greeter | **Có**: trước quầy 2,7 m, greeter 1,05 m nên prompt chọn bác bảo vệ. | Khi trong radius và nhìn về quầy (cos ≥ .5), offer quầy có priority d=-1; ngoài radius/quay đi giữ distance cũ. Test đỏ base/xanh nhánh; game thật đổi sang “Nhận hoa tri ân” trên cả hai tier. [trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_stall.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_stall.png). |
| 7 — thẻ tên lóe đêm | **Có**: white sprite trước có peak .295, trên bloom .2175 ở exposure 4; ảnh camera gần thấy halo che chữ. | Smoothstep màu 1→.70 trong night 0→.04, hoàn tất trước lúc bloom bật. Peak đêm **.2065 < .2175**, chữ vẫn rõ; về ngày trả đúng 1, không vẽ lại canvas theo ánh sáng. Không sửa post.js/main.js. Test cả dawn/dusk, cache texture, locale và exposure-independent bound; đỏ base/xanh nhánh. [trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/before/t3_nametag.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/t3_nametag.png); [phone sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/t1_nametag.png). |
| 8 — Esc đôi lúc cần hai lần | **Not reproduced**. Đọc teacher capture listener, escapePanels ở window và modal registry. Không thấy race tái hiện được trong luồng teacher thật. | Không sửa listener theo phỏng đoán. **50 automated open/Esc cycles mỗi cấu hình T3/T1, trên base và nhánh = 200 chu kỳ**, thay focus body/first/second button: 0 thất bại. Fixture DOM còn chạy 50 chu kỳ qua 4 teacher/3 role ở từng plain/preload, base/nhánh; đều xanh. [kết quả base](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/capture.json) / [nhánh](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/capture.json). |
| 9 — đổi ngôn ngữ trực tiếp | **Có** với activities đang mở, lời teacher, atlas cửa/biển sân, header bảng phấn và keepsake (chữ + PNG). `setLang` của settings nằm ở js/i18n.js, đổi html.lang. Yard-act, clock, thẻ tên và chữ panel ảnh lớp vốn repaint; aria-label ảnh lớp còn VI. | Glue gọi renderer của từng surface khi locale đổi; rebuild/dispose atlas trang trí sân qua owner, repaint atlas cửa tại chỗ, header chalk truyền UiText đúng locale, activities giữ scroll, teacher giữ câu/focus, keepsake có generation guard và revoke URL cũ, bổ sung aria-label ảnh lớp. Một lần vẽ chalk, 100 frame không vẽ lại. Các ca #9 đỏ base/xanh nhánh. [activities trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_activities_en.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_activities_en.png); [biển trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/locale/before/t3_stall_signs_en.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/locale/after/t3_stall_signs_en.png); [keepsake trước](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/t3_keepsake_en.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/t3_keepsake_en.png). |

Phạm vi item 9 là các surface được nêu trong spec, cộng teacher dialog. Không chỉnh board/wall/classphoto implementation, interior controller, yard gestures, main/post, server, hình học landmark hoặc pin files.

## Đối chứng base và kiểm thử

Từng test mới có statement đầu `await import('../net/register.mjs')`; repo imports sau đó đều dynamic. Chạy plain và `--import ./tests/net/register.mjs`.

Đối chứng dùng loader và fs-read overlay lấy **nguyên byte từ SHA base ghim** của mọi file đã sửa, trong tiến trình con riêng; các file runtime còn lại vẫn là byte base vì worktree bắt đầu đúng SHA. Giữ nguyên test mới để có cùng oracle. Browser base phục vụ byte base của đúng danh sách runtime/CSS/JSON đã thay đổi. Không sửa qua lại worktree, không stash, không checkout branch khác. [base manifest](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/base-manifest.json), [base loader](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/base-loader.mjs), [fs preload](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/base-preload.mjs), [driver](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/regress.py).

| Test mới | Base plain / preload (pass, fail) | Nhánh plain / preload |
|---|---|---|
| nqmisc2_behaviour | 1,24 / 1,24 | 25/25 / 25/25 |
| nqmisc2_layout | 1,1 / 1,1 | 2/2 / 2/2 |
| nqmisc2_night | 1,1 / 1,1 | 2/2 / 2/2 |

**29 case mới mỗi mode; 26 case đỏ trên base mỗi mode.** Ba control vốn xanh: restore không báo lại, điều tra Esc, daylight zero/full-night emission invariant.

Bộ regression cuối: **35 file, 70 lượt file/mode; 780 pass, 4 skip, 0 fail/cancelled**, tổng thời gian tiến trình khoảng 319.63 s. Chạy mỗi lần một file; browser regression hiện hữu chạy headless. Bao gồm toàn bộ nhóm yêu cầu (`nqa12_passport`, `nqa12_clock`, `nqa34_world`, `nqa34_keepsake`, `nqa5_yard_acts`, `nqfix3_glue`, `nqfix3_layout`, `nq08_teachers`, `nq09_visit`, `nq13_integration`, `nqqa1_solo`, `nqclass1`, `nqclass1f`, `nqpolish2_rooms`), hf1811 repin provenance, gfx_n5_night_glow, test tham chiếu trực tiếp từng product/content file đổi, test mới và hygiene E/.

- [Kết quả cuối từng file/mode](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/test-results-final.json); [tổng hợp](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/test-summary.json); [danh sách tham chiếu trực tiếp](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/references-final.txt).
- Bốn skip là hai case rig Meshy tùy chọn của `nqod5_extras` ở mỗi mode (`NQOD5_MESHY` không đặt). Các case stand-in xanh. Không còn test đỏ cần phân loại base/env.
- Bốn oracle cũ đỏ trên nhánh/đạt trên base vì pin đúng hành vi được task yêu cầu đổi; cập nhật tối thiểu bên dưới. Không xoá test hoặc bỏ assertion chức năng khác.
- `node --input-type=module --check < file` đạt cho mọi JS/MJS thay đổi; JSON parse đạt; git diff --check đạt; js/main.js vẫn **1798 dòng** và nguyên byte base.
- Source UI-text/release audit dùng đúng `compileRules`, `checkContent`, `releaseText`, `createSourceModules` của repo: **0 finding base / 0 finding nhánh** trên các file product/content đổi. [kết quả](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/text-audit.json). Không chỉnh công cụ để qua gate.

## Selector

Lệnh đọc graph đã chạy với timeout 5400 s:

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --json
TEST_SELECT_INFO base=cebe77f81901141eff417876f2d059bac93a0ebd changed=20 selected=786/2114 full=no graph_ms=625 parsed=5863 reparsed=10
```

Theo phần **ORCHESTRATOR NQMISC2** đến sau chỉ dẫn host chung — “Do NOT run the 53-minute test selector or the full suite … run the tests named in the task plus every test that references a file you change” — **không chạy --run rộng 786 file hoặc full suite**. Dòng quyết định sau **không phải kết quả pass/fail của một lượt selector --run**:

```text
TEST_SELECT SKIPPED reason=NQMISC2_ORCHESTRATOR_2026-11-18 targeted_files=35 full=no
```

[Graph nguyên bản](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/selector-final.json), [stderr nguyên bản](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/selector-final-info.log). Selector không quyết định FULL nên không gán SELECTOR_FULL_SKIPPED. Không coi bỏ lượt rộng theo spec là NO-GO.

## GPU / ảnh / giới hạn bằng chứng

Renderer mọi lượt: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. PC **1280×720 TIER 3** và phone layout **932×430 qaTier=1**, DPR=1, Chromium headless/Metal. Đây là mô phỏng viewport cảm ứng trên GPU Mac, không phải điện thoại vật lý hoặc Safari. Không SwiftShader/D3D11. Mọi lượt hoàn tất có **0 page errors, 0 HTTP errors**; chỉ có warning geometry/canvas/budget sẵn có.

```text
timeout 5400 env TMPDIR=/Users/macstudio/hp-world-work/tmp/NQMISC2 HPW_NO_DEPLOY=1 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQMISC2/capture.mjs before|after
# Cùng lệnh cho surfaces.mjs và locale-details.mjs, mỗi phase chạy riêng.
```

- Sweep 8 điểm × 3 giờ × 2 tier: **D6/D7/D8** (tất cả yard_face arcade trong NQ_PLAN), **Nhà hát, Bưu điện, Ga, Chợ Sắt, NHNN**. Mỗi điểm cùng camera ở 10:00, 15:00, 19:30 trước/sau. [before state](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/before/capture.json) / [after state](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/after/capture.json). Night factor ngày đúng 0, đêm 1; bóng đèn invisible ngày, visible đêm. Các daylight shader contribution bằng 0; tham số ánh sáng full night giữ nguyên, bỏ cutoff chỉ có thể thêm đóng góp dương rất nhỏ.
- [UI base](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/before/capture.json) / [UI nhánh](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/ui/after/capture.json): passport, prompts, teacher decks, 50 Esc cycles, notice timestamps, keepsake blob đổi, peak/threshold thẻ tên. Hai ảnh thẻ tên trong thư mục sweep được thay bằng ảnh .70 cuối từ lượt UI; metadata ghi source.
- [Locale base](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/locale/before/capture.json) / [locale nhánh](/Users/macstudio/hp-world-work/jobs-out/NQMISC2/locale/after/capture.json): panel ảnh lớp thật đang mở, biển quầy/L1, bảng phấn, thẻ tên EN; kèm PNG atlas lấy từ canvas thật để soi chữ. Chữ panel ảnh lớp đã đổi trước fix, chỉ aria-label cần sửa. Lượt UI sơ bộ có panel ảnh lớp hidden nên không dùng ảnh đó để kết luận; lượt locale bổ sung xác nhận hidden=false.
- Đã mở xem ảnh D7/D8 ngày/đêm, caption ngang, thẻ tên trước/sau và biển quầy EN sau sửa. Ảnh chỉ dùng asset repo đã ghim tại ASSETS_SHA, không lấy ảnh thương hiệu/bên ngoài.
- Mục 1 chưa tìm được vật thể gây mảng xám; cần một góc/camera tái hiện cụ thể nếu hiện tượng còn xuất hiện. Mục 8 không có sửa Esc để giao vì 200 chu kỳ game thật không tái hiện. Không tuyên bố đã chữa hai hiện tượng này.

## Test oracles updated

Quyền cập nhật tối thiểu theo MAC HOST RULES “TEST ORACLES OUTSIDE WRITE_SET”; quyết định chức năng trực tiếp từ NQMISC2 mục 2/3/4/9. Vị trí dưới là line của bản giao.

| File:line | Trước → sau | Quyết định |
|---|---|---|
| tests/nq/nq08_teachers.test.mjs:167 | greet ≥2 → ≥5 | Mục 4 ít nhất năm câu/role. |
| tests/nq/nq08_teachers.test.mjs:169 | alumni ==2 → alumni ≥5, guest ≥5 | Mục 4 bộ riêng từng role. |
| tests/nq/nq08_teachers.test.mjs:332 | next từ index 1 quay về greet[0] → greet[2] | Mục 4 bộ dài hơn, vẫn đúng thứ tự. |
| tests/nq/nq08_teachers.test.mjs:337 | guest/undefined dùng greet[1] → guest[1] | Mục 4 guest deck. |
| tests/nq/nqa12_passport.test.mjs:220 | 0/7, 0 toast/bell khi vào giữa sân → 1/7, đúng một gate toast/bell | Mục 2 mọi đường vào đều bắt đầu hộ chiếu. |
| tests/nq/nqa12_passport.test.mjs:226 | các fact sau phát toast ngay → advance 5200 ms trước flag/exhibit/board/show/photo | Mục 3 giãn FIFO; giữ nguyên toàn bộ text/count/bell asserts (các dòng 226,229–232). |
| tests/nq/nqa12_passport.test.mjs:237 | badge+task xuất hiện ngay → còn rỗng trong card; sau đóng lần lượt xả ở dòng 241–243 | Mục 3 không mất toast dưới dialog. |
| tests/nq/nqclass1.test.mjs:134 | clock const → mutable để tiến 5200 ms | Mục 3 kiểm FIFO theo clock tiêm. |
| tests/nq/nqclass1.test.mjs:150 | chỉ seat-task → đóng reader, xả hai lần, so chính xác gate/exhibits/seat-task | Mục 2 tính tiến độ phòng khi chưa qua gate; mục 3 queue. Vẫn cấm mọi toast unavailable/handler error khác. |
| tests/nq/nqfix3_glue.test.mjs:89 | texture version +1/+1/+2 → +2/+2/+4 (dòng 89,92,93) | Mục 9 rebuild atlas sân qua owner, sampler chalk bind lại thêm một version cùng frame. Test mới đếm **đúng một lần vẽ header trên chính canvas chalk**, 100 frame không vẽ lại; không nới assertion tránh repaint mỗi frame. |

## Incidental

Không có chỉnh census/registry/snapshot ngoài WRITE_SET. Không đổi file hash-pinned hoặc repin; hf1811_repin_provenance đạt cả hai mode. Chỉ thêm cuối KNOWLEDGE.md, xác minh mọi byte cũ còn nguyên. CSS NQMISC2 nằm cuối file. Báo cáo docs là đầu ra task yêu cầu; E/ không tracked.

STATUS: GO
