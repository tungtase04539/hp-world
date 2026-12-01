# X0a → X0aF / host (2026-11-05)

STATUS: PARTIAL: vendor r186.1 và migration đã commit; parity chưa đạt/thiếu views, REL1 và mock A6 còn lỗi, chưa đóng compile-clean đủ tour và diag cuối

X0aFFUFUFU: [bàn giao host mới](X0aFFUFUFU_HANDOFF.md) ghi GPU first-parent/phone noise **NOT RUN** trong hộp và bổ sung kế hoạch phone844×390 ẩn NPC. **Không dùng box T3 screenshots làm aesthetics evidence** vì alias full→lite, 404 body N1/horizon land.png/audio. Sáu góc market/port/thcsnq/thcstp/rap78/bvviettiep chỉ re-aim khi dùng tour làm visual evidence. Checkout hộp thiếu runner/tài liệu X0aFFUFU gốc; các mục lịch sử bên dưới được giữ nguyên.

Điểm bắt đầu: vendor r186.1 và các owner commits trên snapshot hộp 4b71b373fe959889c6d2b0e5e2a3195b19636719. Không sửa protected files. Áp vendor trước, rồi manifest từng owner. Không merge như GO trước khi đóng các mục dưới.

## Parity còn mở

6 cặp đã đo, 5 vượt gate, 90 thiếu. Đơn vị ΔE2000; raw/noise/excess nằm trong parity.json. HUD DOM không có trong canvas.

| View | Tier | Giờ | Mean/p95 | Noise mean/p95 | Crop | Giả thuyết / bước tiếp |
|---|---:|---:|---|---|---|---|
| pano_001_h270 | 1 | 10 | 32.992/47.885 | 16.936/28.953 | /work/evidence/quality/x0a/t1-h10-pano_001_h270.png | brightness: khóa time/exposure, kiểm toneMapping/colourspace rồi Lambert/envmap |
| pano_001_h090 | 1 | 10 | 29.300/46.598 | 14.541/28.523 | /work/evidence/quality/x0a/t1-h10-pano_001_h090.png | brightness: khóa time/exposure, kiểm toneMapping/colourspace rồi Lambert/envmap |
| pano_007_h090 | 1 | 10 | 29.772/48.228 | 15.247/27.956 | /work/evidence/quality/x0a/t1-h10-pano_007_h090.png | brightness: khóa time/exposure, kiểm toneMapping/colourspace rồi Lambert/envmap |
| pano_014_h180 | 1 | 10 | 17.581/25.875 | 3.692/7.232 | /work/evidence/quality/x0a/t1-h10-pano_014_h180.png | brightness: khóa time/exposure, kiểm toneMapping/colourspace rồi Lambert/envmap |
| pano_021_h270 | 1 | 10 | 15.561/21.979 | 11.249/17.544 | /work/evidence/quality/x0a/t1-h10-pano_021_h270.png | brightness: khóa time/exposure, kiểm toneMapping/colourspace rồi Lambert/envmap |

Các cặp chưa đo (tier/hour/view):

```text
1/10/pano_055_h000
1/10/pano_062_h090
1/10/pano_085_h180
1/10/pano_089_h270
1/10/pano_092_h000
1/10/pano_102_h090
1/10/pano_141_h000
1/10/pano_150_h090
1/10/pano_190_h180
1/10/pano_457_h270
1/10/pano_071_h180
1/10/cam_spawn
1/10/cam_high_center
1/10/cam_high_lake
1/10/cam_street_low
1/10/game_1
1/10/game_3
1/10/game_6
1/10/game_8
1/21/pano_001_h270
1/21/pano_001_h090
1/21/pano_007_h090
1/21/pano_014_h180
1/21/pano_021_h270
1/21/pano_055_h000
1/21/pano_062_h090
1/21/pano_085_h180
1/21/pano_089_h270
1/21/pano_092_h000
1/21/pano_102_h090
1/21/pano_141_h000
1/21/pano_150_h090
1/21/pano_190_h180
1/21/pano_457_h270
1/21/pano_071_h180
1/21/cam_spawn
1/21/cam_high_center
1/21/cam_high_lake
1/21/cam_street_low
1/21/game_1
1/21/game_3
1/21/game_6
1/21/game_8
3/10/pano_001_h090
3/10/pano_007_h090
3/10/pano_014_h180
3/10/pano_021_h270
3/10/pano_055_h000
3/10/pano_062_h090
3/10/pano_085_h180
3/10/pano_089_h270
3/10/pano_092_h000
3/10/pano_102_h090
3/10/pano_141_h000
3/10/pano_150_h090
3/10/pano_190_h180
3/10/pano_457_h270
3/10/pano_071_h180
3/10/cam_spawn
3/10/cam_high_center
3/10/cam_high_lake
3/10/cam_street_low
3/10/game_1
3/10/game_3
3/10/game_6
3/10/game_8
3/21/pano_001_h270
3/21/pano_001_h090
3/21/pano_007_h090
3/21/pano_014_h180
3/21/pano_021_h270
3/21/pano_055_h000
3/21/pano_062_h090
3/21/pano_085_h180
3/21/pano_089_h270
3/21/pano_092_h000
3/21/pano_102_h090
3/21/pano_141_h000
3/21/pano_150_h090
3/21/pano_190_h180
3/21/pano_457_h270
3/21/pano_071_h180
3/21/cam_spawn
3/21/cam_high_center
3/21/cam_high_lake
3/21/cam_street_low
3/21/game_1
3/21/game_3
3/21/game_6
3/21/game_8
```

Đo lại base/noise/candidate liên tục, cùng asset route và MSAA. Base T3/noise đã resume sau ngắt; candidate có hai run lỗi bị hủy. T3 MSAA4 trái yêu cầu MSAA0, alias full→lite sau ảnh đầu và trạng thái resume không hoàn toàn đồng nhất. Noise T1 lớn; cần khóa state/animation/capture cùng thời điểm trước khi chỉnh shader. Không dùng các black PNG đã invalidated.

## Runtime, test và API còn mở

- Partial T1 compile/audit sạch chỉ cho views đã đi; T3 xem boot.json/report. Cần đủ tour, đêm, phong cảnh còn thiếu và Activities runtime. Warning base-identical toNonIndexed/KHR_parallel_compile/NPC budget/SW giữ raw; không nới deprecation gate.
- REL1 `worker moduleURL rewrites transitive Three.js addon imports`: test walker đòi mọi import absolute/blob, không phân biệt HTTP module chứa `./three.core.js`. Worker thật tải được. Owner port resolver/test theo URL nền, giữ kiểm blob imports.
- A6 `actual update + fake canvas: full walk draws exactly the base text set, one mesh and dirty mips only`: mock copyTextureToTexture ở tests/a6_shopsign_atlas.test.mjs:170 còn order cũ. Hunk production 090/091 dùng `(src,dst,null,offset,0,dstMip)`. Port mock/parameter assertions dưới quyền X0aF; giữ pin upload size, mip, offset, resident/drawn. Log file-level failure vì assertion in texture lớn; test chưa sửa.
- Chạy whole-suite cuối sau copy fix; suite đã hoàn tất hiện tại là trước 090/091. Base fail names ở test_comparison.json. Final diag chưa chạy; base chỉ thiếu committed audit/herokit_keep_v1.json.
- Kiểm thêm method API WebGLRenderer: export-only matrix đã bỏ sót copyTexture signature. vColor vec4 đã sửa trees/streetlife/models_kit/props/citygen, không còn lỗi fabric ở run cuối.
- SkeletonUtils là dependency trực tiếp của GLTFLoader được cấp, dù task nói không thêm; cần host quyết định scope. Ba vendor compatibility patches Sphere/Extrude/Earcut cần giữ hoặc thay bằng cách bảo toàn pin geometry.
- Xác nhận tuổi r187.0: attach thiếu timestamp, lựa chọn r186.1 là latest patch nhưng chưa chứng minh điều kiện dưới ba tuần.

## Deferred, REL2, GPU

- X0a-071, js/device.js, **F4F**: bỏ `|| c.getContext('webgl', …)` trong GPU-name probe, chỉ giữ webgl2. Không áp trên cây này; exact before được manifest cover. Traffic untouched.
- REL2 thêm `{ "glob": "lib/jsm/libs/basis/*.wasm", "why": "basis transcoder Apache-2.0 for KTX2Loader" }` vào tools/pages_manifest.json; JS/core đã được lib/**/*.js cover. Xuất Apache LICENSE cạnh basis theo chính sách license REL2. Không sửa file REL2 trong X0a.
- XH0b: 4060 + 890M, cùng 24 views × T1/T3 × 10h/21h; ΔE mean≤1/p95≤3 trên noise. CPU submit p50 paired không tệ hơn +3%; calls/triangles ±1%; hpReady không tệ hơn +5%; 0 program mới sau Start. Kiểm split-upload hitch (SPLIT_OK_REV186), A2C cây T3/MSAA, shadow, skinning/pose. iPhone qua LAN sau. CPU box không chứng minh perf.

## Lệnh chạy lại

Đặt `/work/base` về snapshot r160 được host xác nhận. Không install. Một Chromium mỗi lúc; tours ghi thư mục mới để không ghi đè chứng cứ.

```sh
node tools/gfx/patch_audit.mjs --three lib/three.module.js --json /work/evidence/x0a/audit_final.json
node --test tests/gfx_patch_audit.test.mjs
X0A_TEST_TREE=/work/base node --test tests/gfx_patch_audit.test.mjs
node tools/gfx/apply_migration.mjs --tree /work/base --check
node tools/gfx/apply_migration.mjs --tree <new-unmigrated-tree> --group PERF1F --check
node tools/gfx/apply_migration.mjs --tree <new-unmigrated-tree> --group PERF1F --apply
(cd /work/base && node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs)
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node --test tests/a6_shopsign_atlas.test.mjs tests/rel1_worker_imports.test.mjs
node tools/waterbfs.mjs
python3 -m http.server 8177 --bind 127.0.0.1
CHROME_PATH=/usr/bin/chromium timeout 1200 node tools/diag.mjs --software --quality lite --port 8177
J12BH_OUT=/work/evidence/x0a/activities node tests/j12bH_material_probe.mjs after
J12BI_OUT=/work/evidence/x0a/activities node tests/j12bI_lantern_probe.mjs
```

Năm tour, không dùng --resume/--deadline cho gate đầy đủ:

```sh
node tools/qa/gfx/x0a_shots.mjs --tree /work/base --port 8178 --tier 1 --views tools/qa/views_std.json --times 10,21 --out /work/evidence/x0a/base-t1
node tools/qa/gfx/x0a_shots.mjs --tree /work/base --port 8178 --tier 3 --views tools/qa/views_std.json --times 10,21 --out /work/evidence/x0a/base-t3
node tools/qa/gfx/x0a_shots.mjs --tree /work/base --port 8178 --tier 1 --views tools/qa/views_std.json --times 10,21 --out /work/evidence/x0a/base-noise-t1
node tools/qa/gfx/x0a_shots.mjs --tree /work/repo --port 8178 --tier 1 --views tools/qa/views_std.json --times 10,21 --out /work/evidence/x0a/candidate-t1 --audit
node tools/qa/gfx/x0a_shots.mjs --tree /work/repo --port 8178 --tier 3 --views tools/qa/views_std.json --times 10,21 --out /work/evidence/x0a/candidate-t3 --audit
node tools/qa/gfx/x0a_compare.mjs
```

CLI apply bỏ qua lib/deferred; vendor phải chuyển trước. --check đòi before trên cây chưa migrate, không coi already-applied là pass. Sau rebase chạy X0a test để kiểm after/before, audit static/runtime rồi toàn bộ gate. Input checksum/matrix generator nằm trong evidence; không cần attach để chạy test X0a.
