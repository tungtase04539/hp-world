# NPCQFIX — báo cáo bàn giao

**NO-GO.** Mode N còn regression native T2: rider mất model và memoryDeferred tăng. Chưa đủ A6 paired performance; A4 có crop không đủ quan sát. Không đề nghị merge/freeze với trạng thái này.

## Phạm vi và SHA

- Branch: `mac/NPCQFIX`; BASE: `194f5a7b33163f27693f21fbf68795b3a9a66194`. Không dùng local noibo.
- ASSETS_SHA chỉ đọc: `0120be106238e95d8db230ce960061a1defa15ec`; audio pin: `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. Asset thiếu được phục vụ từ local Git blob qua QA preload, không download/đổi pin/ghi asset.
- Production SHA256: `fce92c20576d564d202296b5e4926034fa7ef82e4cf77c8987c918f7aeda474d`; đóng băng lúc 2026-11-13 12:19:15.812 UTC, trước T+100; không sửa production sau đó.
- OUT: `/Users/macstudio/hp-world-work/jobs-out/NPCQFIX`. Không push/deploy/install/child agent; chỉ ba file thuộc WRITE_SET. Incidental: không có.

## A/C/T: thay đổi và giới hạn

Đã thử Mode F trước. `a5-mode-F-first.json`: T3 Nhà hát BASE thiếu near/mid=0, rider=0, memoryDeferred=0; F tăng thành 2/8/5. Phố giao thông: 0/0/0 → 1/10/6. Đây là bằng chứng cho phép chuyển Mode N và sửa requestBase. F không được giữ làm phương án cuối.

Mode N dùng helper thuần npc4WantsLite: T0/T1 lite; named theo BASE; unnamed T2/T3 full trong vòng near giới hạn theo nearMeshCap, rider theo khoảng cách cùng cap và hysteresis 4 m. Đổi skin chỉ sau template mới resident, dựng model mới trước khi release model cũ; giữ identity/preset/transform, reset rider pose. Có giữ lite twin và kiểm tra headroom. **Các cơ chế này đạt harness nhưng chưa bảo đảm native T2; không tuyên bố hoàn tất gate N.**

Chỉ unnamed full nhận head scale đồng nhất (±1,6%, deterministic theo face/identitySeed), hair smoothstep(.5,.9), cloth smoothstep(.4,.8) nhân soft bands Y .07→.10/.68→.71 và X .21→.24. Named/lite giữ công thức BASE; harness so sánh head/mask/hair chính xác. Không sửa alignSoles, poseRider, playWorkClip, if(a.sit), warmup/prefetch, memoryLimits/cacheCap/nearMeshCap/bikeNear, pools/policy/budget, assets/content/KNOWLEDGE.

## A0–A3: contract và failing-first

`requires.json`: 16/16 REQUIRES trên git show BASE, trước khi sửa. Đã đọc CLAUDE.md, các KNOWLEDGE liên quan, DIAGNOSIS R1/R5 và A/C, A22G camera recipe. `census.txt` ghi git grep tests/tools; không sửa test cũ.

Test mới self-load `./net/register.mjs` ở statement đầu, import động repo modules; real THREE, sliced production, catalog L/F, fixture Head/Spine graded + texture footprints. Hermetic, không GPU.

- `base-red-first.tap`: 7 assertion failures, 3 pass, 0 skip; case đầu đúng tên bắt buộc báo `NPCQFIX T3 unnamed url=L/P6`, tạo trước production edit (T+~4 phút). Không tính SyntaxError/timeout là red.
- `base-red.tap` hiện tại: 13 tests, 3 pass, 10 assertion failures, 0 skip. Bao gồm T2/crowd/walker/rider, deformation và swap.
- `final.tap` và `final-preload.tap`: **13 pass / 0 fail / 0 skip**, plain Node và với `--import ./tests/net/register.mjs`.
- `regression-final-N.tap`: own13 + regression list A7 = **101 pass / 0 fail / 5 inherited skips**, 106 tests. `base-regression.tap`: list A7 riêng =88 pass /0 fail /5 skips giống BASE. Các skip cũ được giữ nguyên, không coi là test mới đạt.

## A4: ảnh và metadata

27 before/after pairs (24 T3/T2 gồm named controls +3 T1), thêm3 BASE repeat controls; `shots/metadata-gates.json` xác nhận27/27 camera/time đồng nhất, full map và T1 visible URL lists; `shots/index.md`, `shots/rows.json`, `shots/comparisons.json`, từng actor JSON và crop200%. Mỗi record có root A/B, URL, tier thực assert, GPU, camera matrix/FOV, time=10/timefreeze=1/weather=clear. Một số pose đang làm việc/di chuyển không bảo đảm frontal chest-height toàn bộ; crop sai/occlusion khiến A4 **FAIL**, dù số lượng ảnh đủ.

| Tier / actor | BASE URL | Final URL | Tris A → B | Map A → B | Pieces A → B |
|---|---|---|---|---|---|
| T3 P6crowd0 | assets_lite/npc4_P6_l0_f0.glb | assets/npc4_P6_l0_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T3 P6crowd2 | assets_lite/npc4_P6_l2_f0.glb | assets/npc4_P6_l2_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T3 P6walker | assets_lite/npc4_P6_l1_f0.glb | assets/npc4_P6_l1_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T3 P3walker | assets_lite/npc4_P3_l2_f0.glb | assets/npc4_P3_l2_f0.glb | 1849 → 6778 | 512² → 1024² | 284 → 1 |
| T3 rider | assets_lite/npc4_P2_l0_f0.glb | assets/npc4_P2_l0_f0.glb | 1849 → 6606 | 512² → 1024² | 240 → 1 |
| T3 named | assets/npc4_P2_l0_f1.glb | assets/npc4_P2_l0_f1.glb | 6606 → 6606 | 1024² → 1024² | 1 → 1 |
| T2 P6crowd0 | assets_lite/npc4_P6_l0_f0.glb | assets/npc4_P6_l0_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T2 P6crowd2 | assets_lite/npc4_P6_l2_f0.glb | assets/npc4_P6_l2_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T2 P6walker | assets_lite/npc4_P6_l1_f0.glb | assets/npc4_P6_l1_f0.glb | 1850 → 6742 | 512² → 1024² | 236 → 1 |
| T2 P3walker | assets_lite/npc4_P3_l2_f0.glb | assets/npc4_P3_l2_f0.glb | 1849 → 6778 | 512² → 1024² | 284 → 1 |
| T2 rider | assets_lite/npc4_P3_l0_f0.glb | assets/npc4_P3_l0_f0.glb | 1849 → 6778 | 512² → 1024² | 284 → 1 |
| T2 named | assets/npc4_P2_l0_f1.glb | assets/npc4_P2_l0_f1.glb | 6606 → 6606 | 1024² → 1024² | 1 → 1 |
| T1 P6crowd0 | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850 → 1850 | 512² → 512² | 236 → 236 |
| T1 P3walker | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849 → 1849 | 512² → 512² | 284 → 284 |
| T1 rider | assets_lite/npc4_P3_l0_f0.glb | assets_lite/npc4_P3_l0_f0.glb | 1849 → 1849 | 512² → 512² | 284 → 284 |

Pieces đo bằng connected components sau weld1e-5 trên asset local pinned (`asset-metadata.json`); khác count lịch sử của DIAGNOSIS do phương pháp. Full unnamed trong ảnh dùng1024², thường1piece; metadata không thay thế visual approval.

T1 URL list của các actor trong view trùng BASE. Raw crop MAD (0..1):

| Actor | A/B MAD | BASE repeat MAD | Gate max(2/255, repeat) |
|---|---|---|---|
| P6crowd0 | 0.005365 | 0.002234 | PASS |
| P3walker | 0.001044 | 0.000503 | PASS |
| rider | 0.002589 | 0.035338 | PASS |

Rider lần đầu FAIL MAD.07691 so với repeat.033647. QA sau đó cố định vehicle kind/audio role/lean/velocity, không mixer.setTime cho ride, rồi chụp lại cả A/B/repeat bằng cùng metric/rectangle; lần đầu được lưu `shots_rider_original/`. Đây là sửa fixture QA, không sửa production hoặc bỏ ảnh fail. Named4 controls qua MAD≤2/255 (3m T3 .006356/T2 .006468;10m .001561/.001229).

Đã tự xem80 crop qua5 review sheets và full P6 frame; chi tiết PASS/FAIL từng crop trong `self_review_images.md`. P6 full frame liền khối hơn, nhưng có crop mặt/tóc lạc vùng, P6crowd2 bị thân cây che và rider bị mũ/xe che; không ký PASS “no shard/gap” toàn bộ. Không có owner visual approval.

## A5: native ABBA3, 30 s/view

GPU thực: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; Metal, gpulock, một Chrome của job tại một thời điểm. T3 `quality=full`, T2 `qa=1&qaTier=2`, T1 `qa=1&qaTier=1&quality=lite`; actual __hp.tier được assert. Mỗi tier12 boots ABBA×3, hai view/boot,24 measurements; JSON giữ raw snapshots. Bảng là median của sáu runs mỗi side/view, texture là max.

| Tier/view | FPS mean A/B | FPS p1 A/B | Near/mid thiếu A/B | Rider thiếu A/B | memoryDeferred A/B | Texture max MiB A/B / limit |
|---|---|---|---|---|---|---|
| T3/opera | 59.961 / 59.967 | 36.232 / 37.807 | 0/0 | 0/0 | 0/0 | 84.667/94.667 / 96 |
| T3/traffic | 60.008 / 59.980 | 35.276 / 35.908 | 0/0 | 0/0 | 0/0 | 88.667/92.667 / 96 |
| T2/opera | 59.935 / 59.975 | 36.700 / 38.388 | 0/0 | 0/1 | 2.5/4 | 62.667/62.667 / 64 |
| T2/traffic | 59.989 / 59.981 | 36.298 / 36.431 | 0/0 | 0/0 | 2.5/4 | 56.667/62.667 / 64 |

T3 PASS A5. T2 **FAIL** memoryDeferred2.5→4 ở cả hai view; Nhà hát rider thiếu0→1. Không loại trừ các deferral này như full-upgrade giữ lite vì raw telemetry không chứng minh trường hợp đó. Một T2 B boot có modelLoads431 (opera),443 (traffic), so với BASE khoảng9: reload churn thực, chưa được fixture pressure tái hiện. Suy luận cần kiểm tra: npc4FullRoom có thể evict lite template đang chờ first clone, gây tải lại; chưa xác nhận causal trace. Đây là regression của deliverable, không phải base/env.

Program witness first-full: T3 B tất cả delta0; T2 traffic B tất cả delta0 (215/218/216 tùy boot). T2 opera không ghi witness (null), không suy thành0. F qualification từng ghi delta0 ở T3/T2. Không sửa warm sources vì chưa có bằng chứng new program. `crowd_T3.json`, `crowd_T2.json`, `a5-mode-F-first.json`.

## A6: perf và diagnostics

`crowd_views.json` gồm d13Views(std)=39 + Nhà hát +2 A22G ledger points. Đã gọi perf_gate final mỗi tier với `--pairs 5 --tier T --a-root OUT/base --b-root . --views OUT/crowd_views.json --out OUT/perf_tT`. Không hạ pairs/views để tạo kết quả PASS. Do hết thời gian, deadline thực của lượt cuối giới hạn phần thời gian còn lại trước13:28 UTC (277s T3,373s T2), ngắn hơn ceiling2400s trong spec.

T3 kết thúc exit1 do GPU lock timeout (3 slots busy), chưa boot được A; T2 exit124 do deadline, mới ghi các view của A pair0; chưa có paired A/B. `perf_t2.log` giữ partial rows và browser-close khi wrapper dọn child. **UNMEASURED** cả d13/crowd: paired frame_p95 B/A, fps-drop gate, gpuMemMiB và trisTotal. Không dùng A5 FPS60cap để thay thế A6. Partial F qualification trước chọn N được tách `perf_F_qualification_T3`, không tính A6 final.

`diag.log`: exit0, tier3/Metal M5 Ultra, 0 JS errors và tất cả thực thể OK. `waterbfs.log`: exit0, các đích reachable, ảnh water_debug.png. `tour.log`: exit0,27 ảnh và NO JS ERRORS; đã xem27 ảnh qua3 contact sheets, aerial gần trắng và vài view có che khuất nên không khẳng định toàn bộ visual sạch. Runtime diagnostic không xóa lỗi rider thấy trong A5.

## A7: selector và lỗi kế thừa

Selector attached: `/Users/macstudio/hp-world-work/macq/jobs/NPCQFIX/incoming/inputs/box-attach/primer/test_select.mjs`; base pin như trên, `selection.json`: full=false, selected=406/1691. Không chạy full suite.

Lệnh yêu cầu `dl 2400 node <attached>/test_select.mjs --base 194f5a7b33163f27693f21fbf68795b3a9a66194 --run --no-cache` đã chạy (`test-select.log`), exit124 khi hết deadline. Các group hoàn tất: root526pass/8fail/8skip; v2 646/7/2; pages172/6/0; other807/0/8. Resume đúng danh sách selected server qua runTests export không đổi của selector (`test-select-resume.log`) cũng hết deadline. 21 file bị interruption ở cuối được rerun riêng qua cùng runTests; footer thực:

```text
TEST_SELECT pass=137 fail=0 files=21 ms=209862
```

Footer trên **chỉ dành21 file retry**, không phải toàn bộ406. Không có footer sạch tổng hợp toàn selection; không dựng số TEST_SELECT giả. Selector completion gate chưa sạch; log giữ cả timeout/interruption và retry. `selection.json` vẫn full=false. Rerun JSON cuối trong `selection-final.json` xác nhận cùng406 file, full=false. SELECTOR_FULL_SKIPPED: không áp dụng.

Các lỗi assertion/runtime đã gặp và tái hiện trên BASE (base/env, không dùng làm lý do riêng cho NO-GO):

| Nhóm | Lỗi BASE tương ứng | Evidence |
|---|---|---|
| Linux process/watchdog | fix2fu3; NX86 4; gpulock default timeout1 | base-fix2fu.tap; base-env-root.tap |
| Supervisor v2 | NX07 2; NX75 4 | base-env-v2.tap |
| Pages/supervisor | build_pages2; glb_parts1; NX83 lifetime3 | base-env-pages.tap |
| Linux /proc | I1e process option rejection1 | base-env-i1e.tap |
| Server/host runtime | I1a durable reopen VN midnight1; I1e startup1; NX140 supervisor3 | base-env-server.tap |

Tổng26 lỗi genuine đã tái hiện trên BASE cùng tên; Linux /proc, Python prctl và supervisor fixtures không tương thích Mac. Timeout/cancellation do deadline riêng không được gộp làm base/env hoặc fails-on-base. Không sửa assertion của test cũ. Selector có chọn browser tests thì chạy headless như selected; restriction Node-only áp dụng harness mới, không chặn selector.

## A8: phạm vi, hàm và bàn giao

`scope-audit.json`:15 checks PASS, Provides match, frozen source SHA match. requestBase thay đổi chỉ cho N sau F proof; các function/constant frozen được so sánh với BASE. `git diff --check` và syntax check được ghi ở final-checks.log. Chỉ docs/NPCQFIX_REPORT.md, js/npc4.js, tests/npc4_npcqfix.test.mjs; không incidental.

```text
npc4WantsLite: js/npc4.js:325-329
npc4HeadScale: js/npc4.js:330-333
npc4People: js/npc4.js:335-338
npc4SelectNearSkin: js/npc4.js:339-359
npc4PendingPerson: js/npc4.js:360-363
npc4LiteShadow: js/npc4.js:364-367
npc4YieldFullSkins: js/npc4.js:368-375
npc4FullRoom: js/npc4.js:376-393
npc4SwapSkin: js/npc4.js:394-404
requestBase: js/npc4.js:414-493
setModel: js/npc4.js:510-618
renderMeshyActor: js/npc4.js:622-656
updateRiders → nearPerson (variant line): js/npc4.js:752-778
```

Detached BASE worktree ở OUT/base còn giữ cho evidence/QA và cleanup bị chặn bởi orphan test fixtures. Bảy PID41634,56412,56413,56414,56417,56420,56421 đã mất live ancestry sau Linux test parent kết thúc. Theo host rule không signal khi không chứng minh descendant hiện tại; đã hỏi ngoại lệ cho đúng7 PID nhưng chưa có trả lời, nên không tự dọn/kill. `orphan-audit.json` và process audits ghi identity/cwd; không signal process job khác. Recheck lúc13:29:25 UTC (`orphan-final-audit.json`) còn PID56412 (worktree) và56413 (OUT/base);5 PID còn lại đã kết thúc, không signal từ job này trong lần recheck. Không xóa base khi còn process cwd ở đó. Đây là cleanup chưa hoàn tất, cần host owner xử lý/cho phép cụ thể.

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** N native T2 mất rider và deferral/reload tăng; A4 có crop che/khoảng lấy sai; A6 thiếu số liệu vì chờ GPU và thời hạn180 phút.
- **Tính gì:** lần sửa tiếp bảo vệ resident pending lite trước first clone, tái hiện boot T2 với nhiều template/look và riders; rerun A5 trước A4/A6. Giữ nguyên budgets/pools/assets và các hàm NPCSEAT. Không merge bản NO-GO để chạy freeze.
- **Cần quyết gì:** cấp tiếp thời gian/GPU đo sau sửa; nếu chọn B rebuild lite thì owner phải duyệt và repin assets trong job khác. Task này không có quyền tự làm B.

Mac Apple GPU không đại diện Radeon890M T2 của owner: phải re-measure trên máy owner sau bản sửa/merge được chấp thuận. Không có owner/visual approval trong báo cáo này.

## NPCQFIX (2026-11-14)

Lesson: full source có texture footprint khoảng4×lite; atomic swap đúng trong unit fixture chưa đủ chứng minh không mất model khi nhiều nguồn/look tranh headroom ở native. Phải test cả pending first clone, rider membership và cold/warm cache bằng A/B trước khi chốt Mode N. Không nới budget để che deferral; không lấy FPS60cap thay paired p95 và GPU-memory gate.

STATUS: NO-GO: Mode N gây mất rider và tăng memoryDeferred ở T2; A4 visual chưa đủ và A6 paired perf UNMEASURED.
