PHONEACTF — báo cáo nghiệm thu vòng sửa

F1–F6 đạt trong phạm vi PHONEACTF. Phím M trong pilot jobs4 trên T2 và T1 touch đều ghi 0 Map, không preventDefault; các kiểm tra sở hữu trên code cuối đều xanh. Báo cáo này thay kết luận NO-GO của PHONEACT cho các phát hiện được giao; không nhận toàn bộ repository xanh.

- BASE ghim: `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6`; nhánh `mac/PHONEACTF`.
- Code cuối: `4c8ee635ce38d42ab08329e26dee9cbfd8adda69`. Báo cáo được commit sau code.
- E: `/Users/macstudio/hp-world-work/jobs-out/PHONEACTF`. Thời điểm lập: `2026-11-13T17:49:32.474904+00:00`.
- `git merge --no-ff fix/PHONEACT` trả Already up to date vì ref này còn ở nền cũ. Hai commit PHONEACT thật `2a8ce2501` / `69cc71f2d` nằm trên `mac/PHONEACT`, được merge bằng `df6422b19`. Ba xung đột giữ API `shouldShowExperienceLabel`, alias cũ và `identity(cache.place)` của BASE.
- `phaseD/jobs/PHONEACT.md` không có trong các cây Git được giao; MAC_ATTACH rỗng. Đã đọc báo cáo gốc `docs/PHONEACT_REPORT.md`, dùng yêu cầu PHONEACTF cùng diff gốc để giới hạn phạm vi. Không dùng ref noibo làm diff target.

| Phát hiện | Thay đổi và kết quả cuối | Bằng chứng trong E |
|---|---|---|
| F1 | `js/ui/phone_key_guard.js` là predicate chung cho registry và HUD. Nhường B/P/M trước khi tiêu thụ phím cho modal, act-overlay, Photo4, cinema và bốn marker jobs4. Pilot thật T2/T1: phoneApps rỗng, prevented=false, 0 Map. | `sweep-final-t2.json`, `sweep-final-t1-touch.json` |
| F2 | Bỏ qua root disconnected/hidden/không có layout rect. Test giả lập root transport/service biến mất hoặc bị ẩn, rồi M/P/B mở lại maps/home/wardrobe. | `phoneact-plain-final.log`, `regression-release-final.log` |
| F3 | Desk cũ resolve lại tagged activity tại lúc E chạy; hoạt động gần được thực thi trước nhánh quests. Shuttle near-E ở cả hai tier mở overlay Đá cầu, 0 quests-app records. | hai sweep cuối; `shots/shuttle-near-E-t1.png` |
| F4 | Chặn material của nameplate trong `body.d4-photograph`, giữ visibility/LOD gốc. Cả 24 nameplate đều không vẽ ink trong camera; ảnh viewfinder đã xem sạch nameplate. Adapter không có material được giữ tương thích. | hai sweep cuối; `shots/photo-job-opera-t1.png`; `own-regression-corrected.log` |
| F5 | Notice được nâng từ bottom 160 lên 240 px. T1 touch 390×844/DPR2/day: contrast 15,7097:1; cách joystick 52 px, nút xe 30 px; không chồng điều khiển. | `sweep-final-t1-touch.json`; `shots/approach-notice-t1.png` |
| F6 | Đúng 3 lần gọi selector --run, mỗi lần giới hạn 1200 s; chia thêm phần server còn thiếu bằng Node trực tiếp. Phủ đủ 672/672 file của selection gốc; không chạy full suite 1715 file. Online browser UNMEASURED vì không có boot online local được cấp. | `selector-results.json`, `selector-batches.json`, `coverage-final.json` |

Registry chỉ thêm import helper và guard của listener phím. Các tab vẫn là **Đời sống phố / Câu cá & diều / Bàn cờ**; Board host API v1 và nhánh giữ câu cá/diều được giữ. Provider chỉ bổ sung metadata như PHONEACT gốc.

| Kiểm tra | Kết quả |
|---|---|
| Regression mới trên BASE ghim | 29 ca PHONEACTF: 3 đạt / 26 assertion hỏng; lỗi do hành vi, không phải thiếu module hoặc skip (`base-red.log`). |
| PHONEACT cuối | 91/91 plain; cùng 91 ca xanh trong lượt preload cuối. 0 fail/skip. |
| Bộ hồi quy cuối | 17 file bắt buộc/registry ngoài NX21, cộng adapter NPC hiện có: **241/241**, 0 fail/skip (`regression-release-final.log`). |
| NX21 trong bộ đầy đủ ban đầu | Bộ 18 file ban đầu: 250 đạt / 36 hỏng / 0 skip. Cùng 36 lỗi NX21 được đối chứng trên BASE: unknown edge ở `js/lm/index.js`. Controls hợp lệ cuối nằm trong `base-valid-v2.log`; không sửa test này. |
| Gate UiText | **25/25**, 0 fail/skip (`ui-text-full-final.log`). Hai tham chiếu typeof tới mint trong discovery đã đổi sang kiểm tra khả năng vẽ; mint chỉ xuất hiện ở lời gọi trực tiếp. |
| Syntax / whitespace | 15 JS/mjs qua node --check; git diff --check đạt. |

Selector dùng helper được giao tại `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. Selection gốc lấy từ diff BASE ghim: 17 file đổi, **672/1715, full=false**. Các batch chạy với `--base d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6 --run --files-from E/selector-N-files.txt --no-cache --test-timeout 90000`; files mode khiến INFO ghi `base=files`, còn danh sách đầu vào được tạo từ selection ghim. Batch 3 được thu hẹp về 120 file client chưa phủ, còn server chuyển sang Node recovery. Không có lần gọi selector thứ tư.

| Lượt | Kết quả thực tế |
|---|---|
| Selector 1 | 295 file chọn; exit 124 ở 1200 s. Hoàn tất root/net, v2, Pages, other; server bị ngắt ở bench. Không có footer tổng. |
| Selector 2 | 274 file chọn; exit 124 ở 1200 s. Hoàn tất các nhóm ngoài server; server bị ngắt ở fleet_v2_tier. Không có footer tổng. |
| Selector 3 | 176 file chọn; helper Mac bỏ riêng watchdog Linux, chạy 175 file và có footer bên dưới. |
| Node recovery 74 file | 710 đạt / 1 hỏng G19 / 1 skip; G19 được đối chứng theo clock bên dưới. |
| Node server shard 1, 80 file | 755 đạt / 1 hỏng /proc I1e / 2 skip. |
| Node server shard 2, 80 file | Exit 124 sau 1050 s; 69 file prefix hoàn tất, ngắt ở shop4_boot. Không có footer tổng. |
| Node tail 11 file | **70/70**, 0 fail/skip; hoàn tất phần thiếu của shard 2. |

Footer thật, giữ nguyên số đo của lượt selector 3:

```text
TEST_SELECT pass=2208 fail=70 files=175 ms=689382 skip=11
```

70 lỗi của snapshot selector gồm hai lỗi sở hữu đã sửa: adapter NPC không có material và gate UiText discovery. Sau sửa, adapter + PHONEACT đạt 93/93, các kiểm tra tập trung đạt 117/117, gate RG4d đầy đủ đạt 25/25, bộ hồi quy cuối 241/241; Metal T2/T1 cũng được chạy lại trên commit code cuối. Không sửa classifier, assertion hay baseline để làm xanh. Những assertion trong các file còn lại có control BASE hợp lệ; xem `base-env-valid-comparison.json`.

Coverage được xác nhận từ các nhóm hoàn tất, prefix trước file đang chạy và các Node tail có footer, không suy pass từ tiến trình còn sống. `coverage-final.json`: **672/672** file selection gốc, thiếu 0; **694** file duy nhất kể cả phụ thuộc phát sinh do batch. Không cộng các footer trùng nhau thành một kết quả suite. FULL không được chọn; SELECTOR_FULL_SKIPPED không áp dụng.

Các lỗi có sẵn được giữ đỏ: float/hash CITYX, pin ring và main boot; E10/NX20; offGraph G3/G4/I1/NQ13; `/usr/bin/prlimit`, `prctl`, `/proc`, `/work/i1a-restart-*`, owner `/opt/box/game-shot.mjs`; các refusal source-context của Pages. Các test browser được chọn vẫn chạy headless: club form, UI3 integration, consent glyph/layout; fixture NX76 thử khởi động rồi ghi lỗi thiếu owner Linux, không được tính là online browser đạt. Riêng watchdog được helper Mac bỏ ở lượt 1/3, còn lượt 2 đã chạy và ghi lỗi /proc; cleanup chỉ tác động PID thuộc cây phiên này, có ancestry/cwd proof trong `owned-*.json`, `selector-owned-cleanup.json` và các `base-*-cleanup.json`.

Đối chứng cuối dùng cây BASE detached có link dependency đã xác minh (`base-dependency-links.json`). Hai link tự trỏ ở lượt đối chứng sớm đã được sửa; các log cũ giữ lại, JSON so sánh sớm được đánh dấu superseded. Kết luận dùng các log `base-valid-*`, không lấy lỗi setup sớm làm bằng chứng trùng BASE.

G19 là lỗi fixture theo ngày: run recovery qua nửa đêm ghi XP 50 thay vì 51; mọi file server, js/shared và content/v2 đều giống BASE. Chạy thường riêng trên BASE và nhánh đều 10/10; thêm 5 lượt mỗi bên cũng xanh. Giữ clock ở **00:05:03 giờ Việt Nam** tái hiện đúng assertion `50 !== 51` trên cả hai cây (`g19-midnight-control.json`), khi 51 khoảng 12 giây bị chia qua hai ngày. Giữ nguyên failure ban đầu; không sửa G19 ngoài WRITE_SET.

Ba ảnh nghiệm thu đã xem:

- Photo4 T1: `/Users/macstudio/hp-world-work/jobs-out/PHONEACTF/shots/photo-job-opera-t1.png`.
- Notice T1: `/Users/macstudio/hp-world-work/jobs-out/PHONEACTF/shots/approach-notice-t1.png`.
- Shuttle near-E: `/Users/macstudio/hp-world-work/jobs-out/PHONEACTF/shots/shuttle-near-E-t1.png`.

Tổng **5 ảnh GPU**, gồm cả notice chồng joystick ban đầu và notice trước sửa adapter. Các lượt xác nhận cuối dùng --no-shots. `reviewed-shots.json` lưu hash ảnh đã xem. GPU thật: **ANGLE Metal / Apple M5 Ultra**, tier đọc từ __hp, boot gpulock nối tiếp. Các 404 asset local đều thiếu cả BASE/final (`asset-404-control.json`); không có pageerror trong sweep. Đây là bằng chứng hành vi/UI được giao; online browser vẫn UNMEASURED.

Self-review: Changed ⊆ WRITE_SET gốc đã merge, cộng registry listener, file nameplate `js/npcs.js`, helper nhỏ được yêu cầu và báo cáo này. 225 dòng test PHONEACT gốc còn nguyên, chỉ thêm 29 ca; không sửa test hiện có khác. `js/mapdata.js`, content và ba công cụ source-text/build bị đóng băng đều giữ nguyên. Incidental: **không có**. Không push/deploy/release, cài dependency hay dùng child agent. Commit trên nhánh của job, tiếng Việt và trailer Co-Authored-By theo yêu cầu.

STATUS: GO
