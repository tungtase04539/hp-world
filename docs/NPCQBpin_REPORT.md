# NPCQBpin — ứng viên ghim lite NPC4 từ FULL

BASE: `6dcafab2858787129359bef6e88e5fcb3623bca7`; nhánh riêng `mac/NPCQBpin`.
Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NPCQBpin` (E).

**NO-GO bắt buộc tại A1.** `tests/pages/nx300_static_pin.test.mjs:219`, test `NX300: actual client pin and part size remain unchanged without importing client modules`, assert pin thật phải bằng BASE pin `0120be106238e95d8db230ce960061a1defa15ec`. Spec quy định chính trường hợp này phải NO-GO. Tệp này ngoài WRITE_SET; không sửa, bỏ assertion hoặc thêm ngoại lệ. Chỉ bàn giao ứng viên cùng regression và bằng chứng; chưa đủ điều kiện merge.

## A0–A3: pin và kiểm chứng blob

- ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec` → `23545943032b3dbdb0c66c1fcd4019b8ca086d08`; `js/assets.js` chỉ đổi literal này (1 dòng).
- PUBLISHED schema `hp.npcqb-published/1`, 48 tệp; parent `29f55cf8c9503df4a52d5a077bcf6a0fbc598787`; parent của parent đúng pin BASE. Chỉ đọc object local, không fetch hoặc sửa assets-storage.
- Manifest SHA-256 `3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6` khớp attachment. Bundle SHA-256 `38e86c1e9c21ad4846aafba172a7a0f0fbf079d86948c3b5faca38be7cd47da7` khớp `NPCQBFU_REPORT.md`, báo cáo phụ thuộc có STATUS GO. Không có tar trong attachment để băm lại.
- 12 REQUIRES nguồn trên BASE đạt. Không có upstream publish log riêng trong MAC_ATTACH; PUBLISHED và chuỗi commit được kiểm độc lập. Không đọc hoặc tạo `final_gate.log`.
- NEW^→NEW đúng 48 `M assets_lite/npc4_*.glb`. BASE pin→NEW đúng 48 M cộng 12 A KTX2 `assets{,_lite}/gfx/tex/xd3d/` của GBDC. `git grep 'gfx/tex/xd3d' BASE -- js content` rỗng: 12 tệp đi kèm chưa dùng trong runtime của BASE.
- 48 lite: **34.656.720 → 54.755.068 byte**, tăng 20.098.348 byte. Lưới 6.496–6.778 tris/tệp bằng FULL, components 1–2; openEdges giữ số của FULL theo manifest. Map theo slot là 512/256/256 hoặc 512/512/512, giữ MIME PNG/JPEG và kích thước OLD; không suy một kích thước chung cho cả họ.

| Gate | Kết quả | Lệnh / bằng chứng E |
|---|---|---|
| A0 | PASS nguồn, manifest, 48 hash/bytes và lineage | `node E/a0.mjs`; `requires.json`, `attachment-checks.json` |
| A1 | FAIL bắt buộc, live-pin assertion ngoài WRITE_SET | `git grep` trên BASE; `census.txt`; NX300 dòng 219–222 |
| A2 base-red | exit 1; 0 pass / 4 fail / 0 skip, đúng assertion geometry đầu tiên | `HP_TEST_STRICT=1 dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcqbpin_publish.test.mjs`; `base-red.tap` |
| A2 final | exit 0; 4 pass / 0 fail / 0 skip, cả preload và plain Node | cùng lệnh và `node --test --test-concurrency=1 tests/npcqbpin_publish.test.mjs`; `final.tap`, `final-plain.tap` |
| A3 | exit 0, toàn bộ full/lite + audio/horizon/KTX2 đủ | `dl 600 node tools/check_assets.mjs`; `check_assets.log` |

Base-red đầu tiên: `NPCQBpin npc4_P1_l0_f0.glb lite=1850 full=6746`, không phải lỗi import, timeout hay thiếu object. Test mới chứa 48 hàng `{path,bytes,sha256,tris,openEdges,components,maps}` literal từ attachment đã qua A0; không đọc E/attachment lúc chạy. Dùng decoder/topology repo và đọc PNG/JPEG header, không gọi sharp/gltfpack. Chỉ envSkip `NPCQBPIN_STORAGE` qua gitHas khi thiếu object; strict chạy thật. Gate lineage vẫn cho pin là hậu duệ NEW, nhưng 48 hash lite phải giữ đúng bản đã công bố.

## A4–A6: chưa đo vì A1 đã FAIL bắt buộc

Không khởi chạy cổng GPU của job sau hard gate A1. Không tạo số đo hay ảnh thay thế, không sử dụng evidence NPCQBFU như số FPS của ứng viên.

| Tier | GPU / profile resolved | A5 ảnh 3 m và crowd ABBA | A6 frame/FPS/caps |
|---|---|---|---|
| T0 | UNMEASURED | UNMEASURED; smoke vẫn còn thiếu | Không phải cổng hiệu năng chấp nhận |
| T1 | UNMEASURED | UNMEASURED | UNMEASURED |
| T2 | UNMEASURED | UNMEASURED | UNMEASURED |
| T3 | UNMEASURED | UNMEASURED; crowd-only vẫn còn thiếu | UNMEASURED; không tuyên bố inherited caps |

A4 served-root hashes, A5 ảnh frontal/3⁄4 3 m + crop 200%, URL unnamed/named, resident texture/model-less/programs/bytes, A6 top-3 d13 crowd views, diag/waterbfs/tour và perf_gate 5 pairs T1/T2 đều còn thiếu. Không có căn cứ PASS hình ảnh, FPS hoặc cap. Worktree BASE chỉ phục vụ đối chứng CPU A7 và được dọn cuối việc; không tạo shared asset tree hoặc final GPU root.

NPC_LITE_T1: FAIL
NPC_LITE_T2: FAIL
IPHONE_CHECK: OWNER_PENDING

Chủ dự án còn kiểm iPhone thật qua `https://phocang.app/?bench=1` sau khi có bản ứng viên được cho phép. URL hiện hành chưa được deploy pin này. Apple GPU T1 cũng không chứng nhận iPhone; Chrome emulation không phải iOS. T0 chỉ smoke, T3 chỉ crowd; job không nhận thay duyệt hình ảnh hoặc owner approval.

## A7–A8 và phạm vi

Regression strict 11 tệp: **67 pass / 18 fail / 5 skip**; BASE đối chứng 10 tệp cũ: **64 pass / 17 fail / 5 skip**. 17 tên/cause trùng BASE: 14 test NPCQB thiếu encoder `/work/attach/A2G-in/gltfpack/library.js` (strict buộc chạy, base/env), E10 census còn `tests/pages/txp2c_modules.test.mjs` ungated và hai NX225 bọc census (base-code). **Một lỗi mới duy nhất: NX300 live-pin assertion nêu ở A1**. Năm skip A2 integration khai báo thiếu bundle texture96 cũ; không phải test mới.

Raw: `regression.tap`, `base-regression-matched.tap`. Worktree BASE dùng symlink tới cùng dependency đã có của checkout, không cài gói. Lượt BASE đầu chưa liên kết dependency có thêm lỗi thiếu sharp, được giữ ở `base-regression.tap` nhưng không dùng để phân loại matched. Census cũng được chạy sau khi test mới đã được track (`final-census-tracked.tap`): vẫn đúng ba lỗi cũ, không thêm miss cho NPCQBpin.

Selector ghim BASE, `--json --no-cache`: **682/1724 tệp, full=false** (`selection.json`). Lệnh `dl 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6dcafab2858787129359bef6e88e5fcb3623bca7 --run --no-cache` đang chờ suất test toàn Mac ở checkpoint này; đây không phải lý do NO-GO. Chưa có TEST_SELECT kết thúc; không gọi trạng thái đang chạy là PASS. Không chạy full suite. Các browser test sẵn có do selector chọn vẫn chạy headless theo MAC REGRESSION SCOPE; chúng không thay thế A5/A6.

WRITE_SET: `js/assets.js`, `tests/npcqbpin_publish.test.mjs`, `docs/NPCQBpin_REPORT.md`. Incidental: không có. Không sửa runtime NPC4, budgets, công cụ hay KNOWLEDGE.md; không binary/asset được thêm vào nhánh code. Không child agents, push, deploy, restart, fetch, cài gói hay paid API.

Rollback: revert commit NPCQBpin này để đưa pin về `0120be106238e95d8db230ce960061a1defa15ec`; chưa có thay đổi trên dịch vụ.

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** A1 phát hiện NX300 khóa live pin vào BASE, đúng nhánh NO-GO spec. A5/A6 chưa đo nên yêu cầu FPS của owner chưa đạt.
- **Tính gì:** giữ nguyên 48 blob công bố, kiểm hash/lineage/topology/map sizes độc lập; hoàn tất regression CPU để chủ dự án có một commit cụ thể kiểm lại. Không nới assertion hoặc scope để lấy GO.
- **Cần quyết gì:** xử lý assertion NX300 bằng job có quyền sở hữu tệp hoặc cập nhật WRITE_SET; sau đó phải chạy đủ roots, ảnh và GPU performance gates, rồi owner kiểm iPhone thật.

## NPCQBpin (2026-11-14)

Census phải đọc assertion cuối tệp, không chỉ fixture pin dummy ở đầu. NX300 có dummy parser cases nhưng vẫn có một ca kiểm pin thật bằng SHA cũ. Hash/geometry đầy đủ và check_assets xanh không chứng nhận thay đổi pin an toàn khi regression cấm live pin đổi; cũng không thay thế đo FPS/crowd. KNOWLEDGE.md chỉ đọc nên bài học nằm tại đây.

STATUS: NO-GO: A1 NX300 live-pin assertion locks BASE outside WRITE_SET; required A4–A6 UNMEASURED
