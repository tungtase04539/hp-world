# NPCQBpin — ứng viên ghim lite NPC4 từ FULL

BASE: `6dcafab2858787129359bef6e88e5fcb3623bca7`; nhánh riêng `mac/NPCQBpin`.
Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NPCQBpin` (E).

**NO-GO bắt buộc tại A1.** `tests/pages/nx300_static_pin.test.mjs:219`, test `NX300: actual client pin and part size remain unchanged without importing client modules`, assert pin thật phải bằng BASE pin `0120be106238e95d8db230ce960061a1defa15ec`. Spec quy định chính trường hợp này phải NO-GO. Tệp này ngoài WRITE_SET; không sửa, bỏ assertion hoặc thêm ngoại lệ. Chỉ bàn giao ứng viên cùng regression và bằng chứng; chưa đủ điều kiện merge.

**Blocker thứ hai do đổi pin:** `tests/net/firstload.test.mjs:36`, test `gen_assetsizes: tệp js/assetsizes.js đã commit khớp đầu ra generator (chạy lại = cùng byte)`, xanh trên BASE nhưng đỏ ở ứng viên: `js/assetsizes.js` còn lite/mobile **285 MB**, generator ở pin mới cho **304 MB** (full vẫn 916 MB). Tệp sinh này ngoài WRITE_SET; không sửa như incidental vì đây là thay dung lượng GLB, không phải count phát sinh chỉ do test mới tồn tại.

## A0–A3: pin và kiểm chứng blob

- ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec` → `23545943032b3dbdb0c66c1fcd4019b8ca086d08`; `js/assets.js` chỉ đổi literal này (1 dòng).
- PUBLISHED schema `hp.npcqb-published/1`, 48 tệp; parent `29f55cf8c9503df4a52d5a077bcf6a0fbc598787`; parent của parent đúng pin BASE. Chỉ đọc object local, không fetch hoặc sửa assets-storage.
- Manifest SHA-256 `3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6` khớp attachment. Bundle SHA-256 `38e86c1e9c21ad4846aafba172a7a0f0fbf079d86948c3b5faca38be7cd47da7` khớp `NPCQBFU_REPORT.md`, báo cáo phụ thuộc có STATUS GO. Không có tar trong attachment để băm lại.
- 12 REQUIRES nguồn trên BASE đạt. Không có upstream publish log riêng trong MAC_ATTACH; PUBLISHED và chuỗi commit được kiểm độc lập. Không đọc hoặc tạo `final_gate.log`.
- NEW^→NEW đúng 48 `M assets_lite/npc4_*.glb`. BASE pin→NEW đúng 48 M cộng 12 A KTX2 `assets{,_lite}/gfx/tex/xd3d/` của GBDC. `git grep 'gfx/tex/xd3d' BASE -- js content` rỗng: 12 tệp đi kèm chưa dùng trong runtime của BASE.
- 48 lite: **34.656.720 → 54.755.068 byte**, tăng 20.098.348 byte. Lưới 6.496–6.778 tris/tệp bằng FULL, components 1–2; openEdges giữ số của FULL theo manifest. Map theo slot là 512/256/256 hoặc 512/512/512, giữ MIME PNG/JPEG và kích thước OLD; không suy một kích thước chung cho cả họ.

| Họ | Tệp | Byte OLD | Byte NEW | Tris/tệp | Components |
|---|---:|---:|---:|---:|---:|
| P1 | 6 | 3733456 | 6444692 | 6746 | 1 |
| P2 | 6 | 5295512 | 7935084 | 6606 | 1 |
| P3 | 6 | 4014560 | 6061008 | 6778 | 1 |
| P4 | 6 | 3776624 | 6138704 | 6700 | 1 |
| P5 | 6 | 3879764 | 6218296 | 6750 | 1 |
| P6 | 6 | 4582904 | 7338652 | 6742 | 1 |
| P7 | 6 | 4730460 | 7432776 | 6629 | 1 |
| P8 | 6 | 4643440 | 7185856 | 6496 | 2 |
| TOTAL | 48 | 34656720 | 54755068 | theo biến thể | 1–2 |

Mỗi họ gồm l0/l1/l2 × f0/f1; 48 hàng đầy đủ và SHA ở `attachment-checks.json` và literal trong test.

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

Chủ dự án còn kiểm iPhone thật qua `https://phocang.app/?bench=1` sau khi có bản ứng viên được cho phép. Job không triển khai pin này; URL dành cho lượt owner kiểm sau quy trình triển khai được phép. Apple GPU T1 cũng không chứng nhận iPhone; Chrome emulation không phải iOS. T0 chỉ smoke, T3 chỉ crowd; job không nhận thay duyệt hình ảnh hoặc owner approval.

## A7–A8 và phạm vi

Regression strict 11 tệp đúng danh sách: **67 pass / 18 fail / 5 skip**. BASE 10 tệp cũ: **64 pass / 17 fail / 5 skip**. 17 tên/cause khớp: 14 ca NPCQB thiếu encoder không có trong MAC_ATTACH (strict buộc chạy; base/env), E10 và hai NX225 còn census TXP2c cũ (base-code). Một lỗi mới của danh sách này là NX300. Năm skip A2 integration đều khai báo thiếu bundle texture96 cũ; test mới 4/4, không skip/todo.

Raw: `regression.tap`, `base-regression-matched.tap`, `regression-comparison.json`. BASE dùng symlink đến cùng dependency đã có; không cài gói. Lượt BASE ban đầu chưa liên kết sharp được giữ ở `base-regression.tap`, không dùng làm matched proof. Census sau track test mới vẫn chỉ có ba lỗi cũ (`final-census-tracked.tap`).

Selector lượt đầu ghim BASE: **682/1724 tệp, full=false**, 681 sau quarantine Darwin. Lệnh thật: `dl 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6dcafab2858787129359bef6e88e5fcb3623bca7 --run --no-cache`. Hai bản primer có cùng SHA-256 (`selector-sources.json`). Chờ suất 264682 ms (~4,4 phút); việc chờ không phải lý do NO-GO. Wrapper dừng đúng deadline 5400 s, exit 124, khi server đến `workers.test.js`; **không có dòng TEST_SELECT tổng kết của toàn lượt đầu**. Không tạo hoặc suy diễn một dòng tổng kết thay nó.

Bốn nhóm đã chốt: root/net 1526/16/5, v2 2583/62/2, pages 446/9/0, other 1115/2/8 (pass/fail/skip). Tổng bốn nhóm là 5670 pass / 89 fail / 15 skip; server còn dở và đã ghi sáu lỗi khác. Bảng dưới chỉ phân loại **95 lỗi đã quan sát**, không phải kết quả tổng đầy đủ của 681 tệp.

| Phân loại lỗi đã quan sát | Số | Đối chứng |
|---|---:|---|
| Khớp BASE theo tên/cause | 85 | Raw A/B TAP + `selector-*-comparison.json`; bao gồm base-code và base/env, không gọi mọi lỗi cũ là lỗi macOS. |
| Chỉ khớp tên BASE; trace gốc chưa chốt | 5 | Năm ca server có failing BASE cùng tên. Lượt đầu bị ngắt trước phần diagnostics; không gọi là identical-cause proof. NX140 seeded-sequence còn xanh ở final replay riêng. |
| Lỗi mới do pin | 2 | NX300 live-pin lock và gen_assetsizes 285→304 MB; cả hai ngoài WRITE_SET. |
| GPU wait chưa khớp BASE | 2 | NXJc/NXJcc: selector và final replay lỗi acquireGpu 180 s trước launch; BASE replay 2/2 xanh. Không gọi là inherited hay PASS. |
| Lỗi mức tệp chưa tái hiện | 1 | dm.test.js: selector lỗi mức tệp; standalone BASE/final đều 10/10 xanh. Giữ nguyên lỗi gốc. |
| Chưa phân loại | 0 | Không bỏ hoặc đổi fail thành skip. |

Để không bỏ các tệp còn lại, dùng cùng primer với `--files-from E/continuation-files.txt --run --no-cache`, deadline 5400 s, cho workers và bốn world_v2 cuối. Selector kéo theo kiểm liên quan: **58/1724, full=false**; mọi tệp đều thuộc danh sách chọn ban đầu (`continuation-plan.json`, `continuation-selection.json`). Primer ghi base=files vì dùng danh sách tiếp nối; đây không phải lượt --base đầy đủ. Dòng thực của **lượt tiếp nối**:

TEST_SELECT pass=726 fail=43 files=57 ms=1231647 skip=1

Đối chứng tiếp nối: 43 lỗi khớp BASE, 0 lỗi mới đã xác nhận, 0 chưa phân loại. Không trừ lượt replay xanh khỏi lỗi gốc. A7 vẫn **FAIL/UNMEASURED cho tổng lượt ghim BASE** vì timeout, hai lỗi do pin và các kết quả chưa có failing BASE tương ứng. Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env của runner; Linux CI chạy lại.

`proof-coverage.json` giữ từng tên/file/proof và đánh dấu năm ca server chỉ khớp tên khi trace gốc chưa flush. Riêng NX140 seeded-sequence đỏ ở BASE nhưng xanh ở final replay; không gọi là identical-cause proof. `continuation-proof-coverage.json` đối chiếu các lỗi tiếp nối với đúng tổng fail của lượt đó. Metadata khác run (root tạm, PID/TID, timestamp và duration) được chuẩn hóa chỉ để so cause. Hai TAP con NX83 còn đủ raw SHA và giống byte sau chuẩn hóa duration (`nx83-child-tap-comparison.json`); checksum TAP phụ thuộc timing không dùng làm cause. Không sửa test hoặc log để tạo PASS.

Browser test hiện hữu chạy headless theo harness: worker/world-cache là software smoke, không phải bằng chứng GPU/FPS. T1/T3 world-cache cùng 404 horizon land.png trên A/B. Native NXJc dùng gpulock: selector không mở Chrome vì acquireGpu timeout (`selector-original-nxjc.json`); BASE replay 2/2 xanh, final replay 0/2, nên giữ hai lỗi wait chưa khớp BASE. Không thay A5/A6 hoặc iPhone bằng những lượt này. Pages chỉ gọi stub_wrangler/--dry-run, không truy cập tài khoản hoặc deploy thật.

Fixture I1e cũ đọc /proc rồi để con sống trên Mac. Chỉ SIGTERM 8 PID fixture đã kiểm ancestry về runner sở hữu, cwd trong checkout/E và FD trỏ log riêng, kiểm lại trước từng tín hiệu. Deadline lượt đầu cũng chỉ SIGTERM nhóm ba PID đã xác minh sở hữu. Không SIGKILL, không đụng PID/port/lease job khác. Proof: `owned-fixture-audit-*.json`, `owned-fixture-cleanup.jsonl`, `owned-fixture-final.json`, `owned-fixture-cleanup-summary*.json`, `deadline-signals.jsonl`. Kết quả test vẫn FAIL sau cleanup.

A8: chỉ ba đường dẫn WRITE_SET; js/assets.js đúng một dòng thêm/một dòng bỏ. `readonly-shas.json` và `scope.json` kiểm nguồn chỉ đọc. BASE worktree CPU đã dọn; không tạo shared/final GPU roots. `cleanup.json`, `worktrees-final.txt`, `self_review.md` giữ kiểm cuối. Commit code `5a93f97a3d39c5ce55260fc2951e5548d0986c8f` lúc 2026-11-14 01:12:38 +07 (T+8m57s), báo cáo chốt bằng commit tài liệu sau regression.

WRITE_SET: `js/assets.js`, `tests/npcqbpin_publish.test.mjs`, `docs/NPCQBpin_REPORT.md`. Incidental: không có. Không sửa runtime NPC4, budgets, công cụ hay KNOWLEDGE.md; không binary/asset được thêm vào nhánh code. Không child agents, push, deploy, restart, fetch, cài gói hay paid API.

Rollback: revert commit báo cáo cuối trước, rồi revert commit ghim `5a93f97a3d39c5ce55260fc2951e5548d0986c8f` để đưa pin về `0120be106238e95d8db230ce960061a1defa15ec`; chưa có thay đổi trên dịch vụ.

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** NX300 và bảng dung lượng sinh ngoài WRITE_SET chặn pin; A4–A6 chưa đo, hai lỗi GPU wait và lỗi mức tệp DM trong selector chưa có failing BASE tương ứng.
- **Tính gì:** giữ nguyên 48 blob công bố, kiểm hash/lineage/topology/map sizes độc lập; hoàn tất regression CPU để chủ dự án có một commit cụ thể kiểm lại. Không nới assertion hoặc scope để lấy GO.
- **Cần quyết gì:** xử lý NX300 và tái sinh js/assetsizes.js bằng job có quyền sở hữu các tệp hoặc cập nhật WRITE_SET; sau đó phải chạy đủ roots, ảnh và GPU performance gates, rồi owner kiểm iPhone thật.

## NPCQBpin (2026-11-14)

Census phải đọc assertion cuối tệp, không chỉ fixture pin dummy ở đầu. NX300 có dummy parser cases nhưng vẫn có một ca kiểm pin thật bằng SHA cũ. Hash/geometry đầy đủ và check_assets xanh không chứng nhận thay đổi pin an toàn khi regression cấm live pin đổi; cũng không thay thế đo FPS/crowd. KNOWLEDGE.md chỉ đọc nên bài học nằm tại đây.

STATUS: NO-GO: NX300 live-pin lock and stale js/assetsizes.js outside WRITE_SET; A4–A6 UNMEASURED; A7 new/unmatched failures
