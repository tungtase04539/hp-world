# NPCQBpin3FUF — pin B và geometry dùng chung (2026-11-14)

Đã áp lại nguyên byte ứng viên NPCQBpin3 trên base ghim `efcdc6b6ad5201ea861eec36a984c4438bb143a7`; pin sống là B `23545943032b3dbdb0c66c1fcd4019b8ca086d08`. Vòng này giữ các commit theo yêu cầu owner. A6 T1/pano_055_h000 FAIL tris +5,364899% vượt +5%; A5 T1/opera còn sai khác roster A/C được chứng minh do pin, không do sharing. Báo cáo NPCQBpin3 cũ là lịch sử NO-GO, được cung cấp qua MAC_ATTACH; không dùng trạng thái rollback cũ làm trạng thái vòng này.

Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NPCQBpin3FUF`, `mac/NPCQBpin3FUF`. Bằng chứng ngoài Git: `/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3FUF/evidence`.

## Checkpoint 1 — mã và NQ14

Chín file của `candidate.patch` khớp SHA256 attachment, gồm `js/npc4.js`, ba harness, hai test mới, pin sống, NX300 và sizes. `tools/gen_assetsizes.mjs` sinh lại sizes từ B. Giữ fixes seated; historical pins ngoài golden NQ14 được phép ghi lại không đổi. Hàm chia sẻ giữ attribute/index/morph bất biến dùng chung, cloth/tóc/bounds riêng; renderer owner chỉ được free sau zero users và eviction. Không sửa Three, policy, shader/material, API Activities/chess/fishing/kite.

- 15 test mới: 15/0/0 plain và preload; ba harness: 112/0/0.
- Chọn phương án owner cho phép: ghi lại đủ 48 PNG NQ14 trên B bằng runner hiện có, bốn batch t1/t2/t3/m1, mỗi batch deadline 900 s; 16 boot tuần tự qua gpulock, ANGLE Metal Apple M5 Ultra, đúng tier, 0 lỗi JavaScript. `nq14-rerecord-summary.json` giữ identity từng boot và audit đầy đủ.
- Không sửa test NQ14 hay `manifestCheck`: vẫn so exact live SHA, kiểm byte/hash/kích thước đủ 48 PNG, bắt `bootErrors:1` và SHA giả. Không dùng pinChain hay đổi metadata A thành B trên ảnh cũ.
- NQ14 và 15 test mới: 26/0/0 ở cả plain và preload. Ảnh và manifest mới cùng B; các bản ghi pin lịch sử khác giữ nguyên.
- Runner recording có audit FAIL ngoài hợp đồng pin/JS: GLB đồng phục `n2/nq_hs_male.glb` không có tại B; bộ đếm cờ nhận nhiều thành phần đỏ; một số focus/layout chưa đạt. Lưu nguyên các lần exit 1, không gọi các audit này PASS. Đối chứng base và phân loại được bổ sung ở checkpoint sau.

Checkpoint này được commit trước A5/A6 và selector. Bằng chứng: `candidate-provenance.json`, `new-{plain,preload}.log`, `harness.log`, `checkpoint-{plain,preload}.log`, `nq14-{t1,t2,t3,m1}/`.

## A5/A6 — kết quả GPU cuối

Native ANGLE Metal Apple M5 Ultra, một browser qua gpulock; A5 có 16 boot/32 row, A6 mỗi tier 20 boot/80 row trên bốn view có toạ độ. Hai camera `a22g_ledger_1/2` được waive theo task: attachment và checkout không có ledger/toạ độ, facts chỉ có ID. Mỗi row A6 giữ đủ 60 frame thật; FPS tính từ chính các frame đó. Bộ đếm draw lấy `onBeforeRender`, shadow riêng, lọc đúng timestamp của cửa sổ FPS; không dùng frustum proxy hay chuẩn hoá số actor thiếu.

A5 dùng `perfstatic=1` để giữ roster. Pilot traffic chuyển động và lượt bị Mac wrapper cắt ở 300 s được lưu riêng, không thay thế dữ liệu hợp lệ. Mỗi boot sau được giới hạn riêng; mọi cửa sổ hợp lệ trong ABBA đều được giữ. Cả 56 boot A5/A6 có 0 lỗi JS/HTTP.

| A5 tier/view | NPC tex A/B MiB | Programs A/B | Verdict |
| --- | ---: | ---: | --- |
| T1 opera_crowd | 28.667/28.667 | 105/105 | FAIL roster; numeric budgets PASS |
| T1 traffic_street | 28.667/28.667 | 110/110 | PASS |
| T2 opera_crowd | 26.667/26.667 | 222/221 | PASS |
| T2 traffic_street | 26.667/26.667 | 227/226 | PASS |
| T3 opera_crowd | 26.667/26.667 | 220/220 | PASS |
| T3 traffic_street | 26.667/26.667 | 225/225 | PASS |

T1/opera có `ambient:31:1@P3:1:0:1` chỉ được draw ở A. Native control U=code BASE+asset B và C=sharing+B có roster, toàn bộ shader cache keys và dữ liệu actor đó giống hệt. A dùng index count 5547, B dùng 20334 cùng bounds/posed sphere khác; do đó sai khác được cô lập ở chuyển pin A→B, không phải sharing. Giữ FAIL của kiểm roster A/C; không waive hoặc điều chỉnh bộ đếm. Chứng cứ `roster-control{,-comparison}.json`.

| A6 tier/view | p95 ratio | FPS drop % | GPU delta MiB | Tris A/B | Tris delta % | Programs A/B | Verdict |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| T1 opera_crowd | 0.969620 | 0.054968 | 4.070837 | 1242935/1299704 | 4.567335 | 105/105 | PASS |
| T1 pano_055_h000 | 1.000000 | 0.064911 | 4.172581 | 1238029/1304448 | 5.364899 | 105/105 | FAIL tris |
| T1 pano_007_h090 | 0.953659 | -0.059991 | 1.062586 | 1464750/1469678 | 0.336440 | 115/115 | PASS |
| T1 cam_spawn | 0.986807 | -0.010015 | 4.058439 | 1231558/1271611 | 3.252222 | 115/115 | PASS |
| T2 opera_crowd | 0.950649 | -0.009993 | 2.752012 | 2589160/2662226 | 2.821996 | 221/221 | PASS |
| T2 pano_055_h000 | 0.987080 | -0.169727 | 2.673946 | 2589646/2691879 | 3.947760 | 221/221 | PASS |
| T2 pano_007_h090 | 1.042056 | 0.168016 | 2.192244 | 2893235/2907678 | 0.499199 | 236/236 | PASS |
| T2 cam_spawn | 0.984615 | -0.129964 | 4.238058 | 2568629/2602816 | 1.330943 | 236/236 | PASS |

T1/pano_055: median A=1.238.029, B=1.304.448, delta=66.419; allowance 5%×A=61.901,45. Vượt 4.517,55 triangle: **FAIL**, không làm tròn thành PASS. Các nhánh GPU và tris được kiểm độc lập; retained private geometry đã cộng vào estimate. Đây là allocation estimate trên browser native, không phải driver VRAM hay Metal eviction trace. T1 frame/FPS/GPU/program đều PASS; T2 toàn bộ bốn view PASS. Hai waiver không được tính là row đã đo.

`NPCQBPIN3_ROUTE: SHARED`

`NPCQBPIN3_STORAGE none pin=23545943032b3dbdb0c66c1fcd4019b8ca086d08`

`NPC_LITE_T1: FAIL`

`NPC_LITE_T2: PASS`

Strict differential, selector có cap, check_assets và brand scan được ghi ở phần regression cuối. M/S2/S3/A8 của spec cũ không được đo mới trong vòng FU này; không nhận PASS/SSIM/VRAM từ chứng cứ CPU.

## Regression cuối

Commit code: bb80f5efd; commit GPU: d8d1c1704; registry/lesson: 17ece686c. Pin B và SHARED được giữ dù NO-GO, theo hard rule của vòng sửa; không rollback A. Kiểm cuối 1774 runtime/content/lib/css files của cây đã đo so với worktree: không khác byte. Chín file candidate vẫn khớp SHA256 attachment.

Strict explicit NPC/net/helmet/NX300/firstload/textures/censuses/publish/glb_parts + NQ14, concurrency1 và HP_TEST_STRICT=1:

| Cây | PASS | FAIL | SKIP |
| --- | ---: | ---: | ---: |
| BASE ghim | 219 | 16 | 5 |
| Candidate cuối | 234 | 16 | 5 |

Cả 16 tên và cause khớp BASE sau khi chỉ thay prefix checkout, bỏ stack; không chuẩn hoá số assertion. 0 lỗi mới, +15 test PASS, không test mới skip. Candidate đầy đủ lúc đầu 231/19/5; ba failure event trong hai file census được supersede bằng replay đầy đủ 8/0/0 sau registry row. Không tái dùng lượt BASE thiếu Sharp: mirror đã nối đúng dependency preinstalled và chạy lại đầy đủ 240 case. Chi tiết từng cause: evidence/strict-comparison.json; nguyên log invalid vẫn giữ ở strict-base-missing-sharp.*. Không sửa các findings source-text cũ trong glb_parts hoặc các công cụ text.

Selector cuối: full=false, 755/1801 file, base efcdc6b6ad5201ea861eec36a984c4438bb143a7. Không chạy full suite. Lệnh CLI đúng base đã chạy có deadline 60s; một shard CLI NQ14 chọn55 file có deadline120s. Cả hai kết thúc cap trước summary: **PARTIAL**, không nhận là toàn selector PASS. Cap mới FUF (<=900s/command, selector <=1200s) thay allowance90phút của preamble/spec cũ. Slot wait được giữ, không phải lý do NO-GO. TEST_SELECT_DARWIN_SKIP fix2fu_watchdog là base/env theo Mac rule. Không ép browser fixtures được chọn sang Node-only; giữ runner headless hiện có; không dùng selector làm chứng nhận GPU. Các failure/timeout của phần CLI chưa được replay/định loại đầy đủ, không gọi chúng là base/env.

Để hoàn tất phần file đã đổi trong cap, gọi exported runTests của chính primer với tám file được xác nhận thuộc selection JSON; không đổi selector, không tạo summary giả. Đây là shard chọn trực tiếp, không phải 755 file hoàn tất:

```text
TEST_SELECT pass=175 fail=0 files=8 ms=3019
```

Lệnh CLI bắt buộc và raw log: `HP_TEST_STRICT=1 node E/deadline.mjs 60 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run --no-cache --test-timeout 15000` (selector-auto.log). Shard đầy đủ: `HP_TEST_STRICT=1 node E/selected-files.mjs` (selector-direct.log; danh sách selector-direct-files.json). E là thư mục kết quả nêu đầu báo cáo. SELECTOR_FULL_SKIPPED không áp dụng vì full=false; 747 file ngoài shard đã hoàn chưa được certify đầy đủ.

check_assets: ĐỦ tại B, ref origin/assets-storage còn A chỉ được ghi cảnh báo, không fetch/update-ref. Sizes hai lượt byte-identical, 916/304/304MB,91GLB. Brand BASE/candidate hits=0/0, waiting=0/0. Hai base RED controls vẫn là assertion identity và A!=B, không import/ReferenceError/timeout. Final-source-review.json giữ hash/scope.

KNOWLEDGE §8e có đúng bài học live-pin/golden WRITE_SET (grep assetsSha), cap selector và commit tăng dần. Các tab Activities "Đời sống phố / Câu cá & diều / Bàn cờ", chess Board host API v1, fishing/kite split và seated fixes được giữ. Host publish/deploy/push/release: NONE; không agent con, install, fetch, sudo hay đọc credentials. Các server Native đã close; timeout selector chỉ signal descendant được xác minh cwd ROOT/E (cleanup.jsonl), không kill theo tên/port/SHA.

## Test oracles updated

Không có assertion ngoài WRITE_SET được sửa. 48 PNG và manifest NQ14 được ghi mới theo WRITE_SET mở rộng; test và library giữ nguyên.

## Incidental

`tests/e10_hermetic_census.test.mjs:26`: thêm một registry row cho `tests/npcqbpin3_publish.test.mjs`, do file mới dùng B Git objects bắt buộc với gitHas assertions. Một dòng, không đổi assertion logic; được phép theo CENSUS INCIDENTAL 13/11.

Host publish/deploy/push/release: NONE. Không child agent, cài gói, fetch, sudo hay đọc auth homes. Chỉ server loopback port 0, một browser GPU tại một thời điểm. Mọi command dài có deadline <=900 s; selector sẽ áp cap của vòng sửa mới, không chạy full suite.

`IPHONE_CHECK: OWNER_PENDING`; chưa có chứng nhận iPhone. URL nghiệm thu khi owner mở server riêng: `http://<LAN-IP>:<ephemeral-port>/?bench=1`; không để server phục vụ sau job.

STATUS: NO-GO: A6 T1 pano_055_h000 tris +5.364899% > +5%; A5 T1 opera A/C roster mismatch.
