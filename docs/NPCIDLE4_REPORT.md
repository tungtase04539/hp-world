# NPCIDLE4 — căn rest chân M1/M2 và đo dáng nguồn

Base/diff duy nhất: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh `mac/NPCIDLE4`.
Code: `e5f83b8f4321418d9122f323a0c17cfe185e1edb`. E = `/Users/macstudio/hp-world-work/jobs-out/NPCIDLE4`.

## Kết quả và cổng chưa đạt

**NO-GO cho yêu cầu dáng tuyệt đối.** Đã sửa sai lệch retarget chân trên mọi rig nam full/lite, giữ chuyển động nguồn. Hồi quy khớp carrier đạt 43/43; tuy nhiên nguồn GLB thật tự nó không nằm trong các dải tay 6–12°, khuỷu 8–20°, gối ≤8°. Không thể đồng thời giữ gối M1 nguồn 24–32° trong ±4° và yêu cầu gối ≤8°. M2 còn có tay trên tới 20,09°, gối trái 16–18° và khuỷu phải xuống 4,70°.

Base dispatch **đã chứa NPCIDLE3F** (`811ae2d42 merge(NPCIDLE3F)`), nên lỗi tay mở 20–25° của NPCIDLE3 đã được sửa trước khi job này bắt đầu. Đo trên base xác nhận tay/khuỷu đã gần carrier. Không ghi nhận thay đổi tay của NPCIDLE3F là thành quả mới của NPCIDLE4. Sai lệch còn lại lớn nhất là gối phải P3: bind rest 25,2068°, so với carrier 5,0239°; M1 runtime base lên tới 49,79°.

Đã gửi câu hỏi chủ dự án về xung đột giữa bảo toàn nguồn và dáng thẳng. Chưa có quyết định đổi dáng nguồn khi chốt báo cáo. Giữ gate tuyệt đối đỏ công khai, không ép pose, không nới dải và không đổi mặc định `MALE_IDLE_VARIANT = 'C3'`. Cần quyết định ưu tiên bảo toàn nguồn hoặc cho phép hiệu chỉnh dáng nguồn trước khi có thể xác nhận GO. Hai lựa chọn này đòi thay đổi tiêu chí khớp raw carrier hoặc dải tuyệt đối; phép retarget đơn thuần không giải được mâu thuẫn số học.

## Đo độc lập trên nguồn

Chỉ đọc GLB `idle_b/result_animation_glb_url-4724538fa9.glb` từ MAC_ATTACH. SHA-256 `1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0`; M1 = Idle_11, M2 = Idle_12. Không gọi URL trong task.json, mạng hay Meshy.

FK/mixer thật 60 Hz trong ≥16 s, qua các lần wrap. Tay trên = góc giữa Arm→ForeArm và trục thân hướng xuống neck→Hips; khuỷu = góc giữa Arm→ForeArm và ForeArm→Hand; gối = góc giữa UpLeg→Leg và Leg→Foot. Thẳng tương ứng 0°. Không dùng Euler local hoặc góc ảnh. P3 giữ cosmetic width x=0,93 khi đo.

Các khoảng min–max dưới đây là **raw carrier**, trước khi retarget hoặc đóng đuôi:

| Clip | Tay trên L/R | Khuỷu L/R | Gối L/R |
|---|---|---|---|
| M1 | 10.73–14.76 / 10.79–12.86 | 15.22–17.25 / 16.48–21.19 | 28.21–32.18 / 24.07–30.67 |
| M2 | 16.82–20.09 / 14.05–19.22 | 12.86–19.38 / 4.70–17.23 | 16.02–17.78 / 7.25–9.02 |

Fixture `tests/npcidle4_source.json` lưu raw summary và 60 Hz sample của carrier với đúng blend đuôi 0,6 s. Nó được tạo từ clip GLB trực tiếp, không lấy output của hàm retarget làm oracle. Generator ở `E/source-oracle.mjs`. Test hình học độc lập kiểm gối thẳng 0° và gối xoay 30°. Đối chứng trước sửa lấy đúng module/JSON từ base ghim; `E/diagnose-base.mjs` tái đo và deep-compare **trùng toàn bộ** với `E/angles-before.json`, không dùng ref noibo cục bộ.

## Sửa rest và giữ motion

Mở rộng world-rest alignment có sẵn của Shoulder/Arm/ForeArm/Hand sang **UpLeg/Leg/Foot**. `tools/npc/meshy_idle.mjs` xuất thêm sáu `legWorld` track (world rotation, rest world, trục segment carrier). `retargetMaleIdleClip` tính swing riêng từ hướng rest của mỗi target sang carrier, giữ bone roll và chiều dài/vị trí segment của target:

```text
alignedRest = swing(targetRestDirection, carrierRestDirection) × targetRestWorld
posedWorld = carrierPoseWorld × inverse(carrierRestWorld) × alignedRest
localPose = inverse(targetParentPoseWorld) × posedWorld
```

Bake parent trước con tại 60 Hz và các knot gốc, một lần khi chuẩn bị template. Loại cosmetic width khỏi clone dùng để bake rồi để runtime áp width như trước. Không sửa bind skeleton, không clamp góc từng frame, không thêm IK, procedural arms hay head glances. Nữ, ghế, các clip khác, legacy C1–C3 và runtime phase policy giữ byte dispatch; các test tương ứng đạt.

Giữ nguyên từng giá trị của **25 local source tracks**, `armWorld`, duration, provenance và loop blend 0,6 s so với base. Không thêm breathing layer hoặc thay pha hiện có. Hai JSON ship 32.006 / 37.583 byte, dưới 80 KB. `E/deliverable-provenance.json` ghi hash và xác nhận candidate dùng trong FK trùng numeric JSON ship; tái trích cuối **trùng byte** (`E/extraction-repro.json`).

Lệnh tái tạo offline:

```text
timeout 180s node --import ./tests/net/register.mjs tools/npc/align_idle_legs.mjs <MAC_ATTACH meshy_idle_1611> E/reproduced [--ship]
```

Sai số pointwise lớn nhất sau sửa so với carrier đã đóng vòng, qua mọi rig/tier và wrap:

| Clip | Tay trên | Khuỷu | Gối |
|---|---:|---:|---:|
| M1 | 3,6941° | 0,1189° | 0,5612° |
| M2 | 3,6500° | 0,2620° | 0,1403° |

Đạt cổng **khớp nguồn ±4°**. So trực tiếp cả tám NPC4 full/lite với player đồng phục học sinh tương ứng tier, pointwise 60 Hz/16 s: M1 max tay/khuỷu/gối = 1,8265° / 0,0610° / 0,4763°; M2 = 2,1526° / 0,2049° / 0,0675°, đều ≤4° (`E/npc-player-parity.json`). Không biến các kết quả khớp rig này thành tuyên bố đạt dải dáng tuyệt đối.

## Trước/sau từng rig

Đơn vị độ, mean L/R trên ≥16 s, 60 Hz. Bảng gồm cả hai P3, P4, P5 và sáu body/player outfit, mỗi loại full/lite. Min/max từng bên nằm trong `E/before-after-per-rig.json`; raw summary trước/đo sau ở `E/angles-before.json`, `angles-after.json`. Tay/khuỷu giữ nguyên vì base đã có căn tay NPCIDLE3F.

| Clip | Rig | Tay trên L/R trước → sau | Khuỷu L/R trước → sau | Gối L/R trước → sau |
|---|---|---|---|---|
| M1 | `assets/npc4_P3_l0_f0.glb` | 10.59/11.30 → 10.59/11.30 | 15.99/18.99 → 15.99/18.99 | 31.27/46.98 → 30.11/27.23 |
| M2 | `assets/npc4_P3_l0_f0.glb` | 15.05/13.73 → 15.05/13.73 | 15.77/11.23 → 15.77/11.23 | 18.25/28.05 → 17.06/8.08 |
| M1 | `assets/npc4_P3_l0_f1.glb` | 10.59/11.30 → 10.59/11.30 | 15.99/18.99 → 15.99/18.99 | 31.27/46.98 → 30.11/27.23 |
| M2 | `assets/npc4_P3_l0_f1.glb` | 15.05/13.73 → 15.05/13.73 | 15.77/11.23 → 15.77/11.23 | 18.25/28.05 → 17.06/8.08 |
| M1 | `assets/npc4_P4_l0_f0.glb` | 11.20/11.90 → 11.20/11.90 | 15.96/18.96 → 15.96/18.96 | 25.24/22.71 → 30.16/27.65 |
| M2 | `assets/npc4_P4_l0_f0.glb` | 16.15/15.23 → 16.15/15.23 | 15.95/11.34 → 15.95/11.34 | 12.21/3.63 → 17.07/8.14 |
| M1 | `assets/npc4_P5_l0_f0.glb` | 11.74/12.02 → 11.74/12.02 | 15.96/18.96 → 15.96/18.96 | 24.47/38.87 → 30.16/27.65 |
| M2 | `assets/npc4_P5_l0_f0.glb` | 16.38/13.97 → 16.38/13.97 | 15.95/11.34 → 15.95/11.34 | 11.44/19.37 → 17.07/8.14 |
| M1 | `assets/N1_Nam.glb` | 12.27/10.79 → 12.27/10.79 | 15.96/18.96 → 15.96/18.96 | 36.18/31.46 → 30.16/27.65 |
| M2 | `assets/N1_Nam.glb` | 17.49/14.09 → 17.49/14.09 | 15.95/11.34 → 15.95/11.34 | 23.10/11.97 → 17.07/8.14 |
| M1 | `assets/n2s/N1_body_male.glb` | 12.27/10.79 → 12.27/10.79 | 15.96/18.96 → 15.96/18.96 | 36.18/31.46 → 30.16/27.65 |
| M2 | `assets/n2s/N1_body_male.glb` | 17.49/14.09 → 17.49/14.09 | 15.95/11.34 → 15.95/11.34 | 23.10/11.97 → 17.07/8.14 |
| M1 | `assets/n2/nq_hs_male.glb` | 11.50/11.64 → 11.50/11.64 | 15.96/18.96 → 15.96/18.96 | 26.13/23.82 → 30.16/27.65 |
| M2 | `assets/n2/nq_hs_male.glb` | 16.79/15.55 → 16.79/15.55 | 15.95/11.34 → 15.95/11.34 | 13.05/4.62 → 17.07/8.14 |
| M1 | `assets/n2/nq_hsw_male.glb` | 12.63/11.63 → 12.63/11.63 | 15.96/18.96 → 15.96/18.96 | 30.16/27.65 → 30.16/27.65 |
| M2 | `assets/n2/nq_hsw_male.glb` | 18.22/16.72 → 18.22/16.72 | 15.95/11.34 → 15.95/11.34 | 17.07/8.14 → 17.07/8.14 |
| M1 | `assets/n2/nq_cn_male.glb` | 11.98/11.15 → 11.98/11.15 | 15.96/18.96 → 15.96/18.96 | 69.61/59.41 → 30.16/27.65 |
| M2 | `assets/n2/nq_cn_male.glb` | 17.07/14.11 → 17.07/14.11 | 15.95/11.34 → 15.95/11.34 | 56.53/39.91 → 17.07/8.14 |
| M1 | `assets/n2/nq_le_male.glb` | 11.61/11.51 → 11.61/11.51 | 15.96/18.96 → 15.96/18.96 | 35.77/40.59 → 30.16/27.65 |
| M2 | `assets/n2/nq_le_male.glb` | 16.66/14.62 → 16.66/14.62 | 15.95/11.34 → 15.95/11.34 | 22.74/21.09 → 17.07/8.14 |
| M1 | `assets_lite/npc4_P3_l0_f0.glb` | 10.59/11.30 → 10.59/11.30 | 15.99/18.99 → 15.99/18.99 | 31.27/46.98 → 30.11/27.23 |
| M2 | `assets_lite/npc4_P3_l0_f0.glb` | 15.05/13.73 → 15.05/13.73 | 15.77/11.23 → 15.77/11.23 | 18.25/28.05 → 17.06/8.08 |
| M1 | `assets_lite/npc4_P3_l0_f1.glb` | 10.59/11.30 → 10.59/11.30 | 15.99/18.99 → 15.99/18.99 | 31.27/46.98 → 30.11/27.23 |
| M2 | `assets_lite/npc4_P3_l0_f1.glb` | 15.05/13.73 → 15.05/13.73 | 15.77/11.23 → 15.77/11.23 | 18.25/28.05 → 17.06/8.08 |
| M1 | `assets_lite/npc4_P4_l0_f0.glb` | 11.20/11.90 → 11.20/11.90 | 15.96/18.96 → 15.96/18.96 | 25.24/22.71 → 30.16/27.65 |
| M2 | `assets_lite/npc4_P4_l0_f0.glb` | 16.15/15.23 → 16.15/15.23 | 15.95/11.34 → 15.95/11.34 | 12.21/3.63 → 17.07/8.14 |
| M1 | `assets_lite/npc4_P5_l0_f0.glb` | 11.74/12.02 → 11.74/12.02 | 15.96/18.96 → 15.96/18.96 | 24.47/38.87 → 30.16/27.65 |
| M2 | `assets_lite/npc4_P5_l0_f0.glb` | 16.38/13.97 → 16.38/13.97 | 15.95/11.34 → 15.95/11.34 | 11.44/19.37 → 17.07/8.14 |
| M1 | `assets_lite/N1_Nam.glb` | 12.27/10.79 → 12.27/10.79 | 15.96/18.96 → 15.96/18.96 | 36.18/31.46 → 30.16/27.65 |
| M2 | `assets_lite/N1_Nam.glb` | 17.49/14.09 → 17.49/14.09 | 15.95/11.34 → 15.95/11.34 | 23.10/11.97 → 17.07/8.14 |
| M1 | `assets_lite/n2s/N1_body_male.glb` | 12.27/10.79 → 12.27/10.79 | 15.96/18.96 → 15.96/18.96 | 36.18/31.46 → 30.16/27.65 |
| M2 | `assets_lite/n2s/N1_body_male.glb` | 17.49/14.09 → 17.49/14.09 | 15.95/11.34 → 15.95/11.34 | 23.10/11.97 → 17.07/8.14 |
| M1 | `assets_lite/n2/nq_hs_male.glb` | 11.50/11.64 → 11.50/11.64 | 15.96/18.96 → 15.96/18.96 | 26.13/23.82 → 30.16/27.65 |
| M2 | `assets_lite/n2/nq_hs_male.glb` | 16.79/15.55 → 16.79/15.55 | 15.95/11.34 → 15.95/11.34 | 13.05/4.62 → 17.07/8.14 |
| M1 | `assets_lite/n2/nq_hsw_male.glb` | 12.63/11.63 → 12.63/11.63 | 15.96/18.96 → 15.96/18.96 | 30.16/27.65 → 30.16/27.65 |
| M2 | `assets_lite/n2/nq_hsw_male.glb` | 18.22/16.72 → 18.22/16.72 | 15.95/11.34 → 15.95/11.34 | 17.07/8.14 → 17.07/8.14 |
| M1 | `assets_lite/n2/nq_cn_male.glb` | 11.98/11.15 → 11.98/11.15 | 15.96/18.96 → 15.96/18.96 | 69.61/59.41 → 30.16/27.65 |
| M2 | `assets_lite/n2/nq_cn_male.glb` | 17.07/14.11 → 17.07/14.11 | 15.95/11.34 → 15.95/11.34 | 56.53/39.91 → 17.07/8.14 |
| M1 | `assets_lite/n2/nq_le_male.glb` | 11.61/11.51 → 11.61/11.51 | 15.96/18.96 → 15.96/18.96 | 35.77/40.59 → 30.16/27.65 |
| M2 | `assets_lite/n2/nq_le_male.glb` | 16.66/14.62 → 16.66/14.62 | 15.95/11.34 → 15.95/11.34 | 22.74/21.09 → 17.07/8.14 |

## Giới hạn NPCIDLE1–3

Focused giữ nguyên các assertion hiện hữu. Cả 40 tổ hợp 20 rig × M1/M2 đạt FK và 680 pose samples kiểm skinned hand/body với ngưỡng xuyên >2 mm; 0 mẫu lỗi. Những số dưới đây là maxima qua các rig, từ `E/source-aligned-metrics.json`; input của phép đo trùng numeric JSON ship:

| Clip | Head yaw | Hips yaw | Head speed °/s | Ankle slide cm | Seam ° |
|---|---:|---:|---:|---:|---:|
| M1 | 1,6562 | 1,3787 | 23,0162 | 0,5126 | 0,00001364 |
| M2 | 3,2961 | 1,3567 | 5,6271 | 0,3248 | 0,00000951 |

Head ≤25°, ≤2 đảo >5°/4 s, speed ≤45°/s, ankle ≤2 cm, seam ≤1° đều đạt. Đây là giới hạn M của NPCIDLE3; các gate C1–C3 cũ vẫn chạy nguyên trong npcidle1/2. Không áp cổng yaw chân 2° của C3 thành cổng mới của M, đúng quyết định NPCIDLE3 đã ghi ở báo cáo tiền nhiệm.

## Gói owner đã kiểm

- `E/owner/nam_tu_nhien/00000.jpg` … `00239.jpg`: đúng **240 JPEG, 1280×720, q85, 15 fps, 16 s**. Grid 2×2: M1 hàng trên/M2 hàng dưới, Anh Hiển bên trái/nam sinh Ngô Quyền bên phải; camera trước 3/4.
- `E/owner/nam_tu_nhien_ben.jpg`: 1280×1440, tám ô M1/M2 × trước/sau × chính diện/bên. Cùng baseline ghim, rig, vật liệu, camera và thời điểm 0,8 s. Tay giữ dáng base đã căn; thấy rõ thay đổi gối.
- `E/owner/tom_tat.txt`: tiếng Việt, **6 dòng**.
- `E/owner/frames-manifest.json`: hash từng ảnh; **240 frame khác hash**, tổng cả still 11,132,882 byte. `E/owner-validation.json` xác minh tên/số lượng/kích thước/hash/time/summary và các gate capture.

GPU thật dưới `tools/qa/gpulock.mjs`: tier 3, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. `E/capture-natural-idle.json` có `errors=[]`, source hashes và pinned asset hashes. Caption canvas là tiếng Việt tự soạn, không lấy từ content JSON/player input. Studio dùng rig, material/texture gốc, camera cố định, root grounding đều cho trước/sau; đây là xem chuyển động, không phải đo FPS thời gian thực. Không tạo MP4; laptop mã hóa theo yêu cầu. Đã xem frame đầu, frame giữa và still trước/bên; bản cuối giữ đầu/chân trong ô.

Lượt thử capture đầu lỗi chuẩn hóa path server; lượt tiếp theo diag chờ lease con khi studio còn mở. Đã sửa `path.resolve` và đóng browser/nhả lease studio trước khi chạy diag. Metadata lỗi được giữ ở `E/capture-attempt1-path-error.json`, `capture-attempt2-lease-error.json`; lượt cuối `capture-final-v3.log` đạt 241 ảnh, `errors=[]`, diag/waterbfs exit 0. Không thu hồi lease hoặc dừng tiến trình của job khác.

## Kiểm thử và cổng tuyệt đối

- `tests/npcidle4.test.mjs`: **43/43**, cả plain và preload (nằm trong focused). Đo pointwise tay/khuỷu/gối toàn clip/qua wrap trên đủ 20 rig; không skip/todo.
- Fails-on-base: cùng byte test, `NPCIDLE4_BASE=1` nạp đúng module và JSON base ghim qua bounded offline Git reads: **7 pass / 36 fail**, cả hai mode. Tất cả 36 lỗi là assertion góc thật; không dựa vào export mới bị thiếu. Bốn tổ hợp outfit carrier-rest vốn đã gần nguồn và ba control vẫn đạt. Logs `E/fails-on-base-plain.log`, `fails-on-base-register.log`.
- Focused functional/fidelity **402 tests, 401 pass, 0 fail/cancel, 1 skip cũ** do thiếu gltfpack library.js/WASM, cả plain và `--import ./tests/net/register.mjs`: npcidle1/2/3/3f/4, linh_seat, net/economy_review, npc4_seated, npc4_lod_regression, npc4_npcqfix, a2g_npc4_geom. Logs `E/focused-plain.log`, `focused-register.log`.
- `tests/npcidle4_bands.test.mjs`: cổng đúng dải tuyệt đối được yêu cầu, **0 pass / 42 fail**, cả hai mode: 2 raw carrier + 40 rig/clip. Không skip, không nới ngưỡng, không đổi assertion sang khớp nguồn để làm xanh. Logs `E/required-bands-plain.log`, `required-bands-register.log`. Gộp focused và cổng này là **444 tests: 401 pass, 42 fail, 1 skip**. Đây là lý do NO-GO của deliverable, không gán các lỗi này thành base/env.
- Test mới đều self-load register ở statement đầu, repo modules import động sau; chạy plain và preload. Oracle JSON chỉ số, không phụ thuộc attachment path khi CI chạy.
- Census E10/CIFIX73/84/94 **12/12**, `E/census-final.log`. Syntax và whitespace check đạt; `E/extraction-repro.json` xác nhận tái tạo đúng byte.
- `tools/diag.mjs`: tier 3 Apple Metal, mọi thực thể OK, 0 lỗi JS, các counter vi phạm traffic bằng 0 (`E/diag.log`).
- `tools/waterbfs.mjs`: **5/5** đích tới được, `E/waterbfs.log`, `water_debug.png`.
- `planBuild` tại code commit `e5f83b8f4`: default/phocang đều **errors=[]**, đều có hai JSON M và module variant (`E/plan-build.json`, `plan-build.log`). Chỉ plan, không build/publish/deploy.

## Selector bắt buộc

```text
timeout 5400s node --import E/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run --test-timeout 180000
```

Lượt cuối dùng wrapper E thêm `--test-force-exit` vào **spawnSync** Node test con, không thay lựa chọn, mã test hay assertion. `E/selector-child-argv.jsonl` ghi argv thực tế; timeout 90 phút, chấp nhận chờ Mac-wide slot. Không chạy full suite; kế hoạch cuối full=no. Lượt đầu wrapper chỉ patch spawn nên fixture I1e `/proc` giữ event loop. Đã dừng riêng sáu PID của lượt đầu sau khi đối chiếu generation, ancestry về shell launch của session này và cwd trong worktree ngay trước mỗi tín hiệu; `E/original-selector-stop.json`, `original-selector-owned-tree.json`, `original-selector-stopped-verification.json` có bằng chứng. Không dùng kill theo tên/command/port/SHA, không dừng job khác. Log lượt đầu giữ nguyên `E/test-select-run.log`; chỉ lượt hoàn tất sau dùng làm kết quả selector.

```text
TEST_SELECT_INFO base=811ae2d423b0199280664dc7951da234d2abab72 changed=14 selected=547/1919 full=no graph_ms=617 parsed=5457 reparsed=0
TEST_SELECT pass=5443 fail=64 files=546 ms=3371860 skip=55
```

Kết quả thô giữ nguyên, không gọi selector xanh: cổng tuyệt đối NPCIDLE4 vẫn đỏ; các lỗi còn lại được đối chứng tại detached `E/base` đúng SHA ghim. Base/root/V2 có preload; Pages/NQ plain; server chạy cwd server. Không sửa assertion hoặc tăng ngưỡng.

| File | Phân loại / nguyên nhân | Log đối chứng trong E |
|---|---|---|
| `server/test/i1a_economy.test.js` | base/env: 1 fail: identical ENOENT mkdtemp /work/i1a-restart-XXXXXX. | `base-server-env.log` |
| `server/test/i1e_internal.test.js` | base/env: 1 fail: identical ENOENT /proc/self/task/<pid>/children. | `base-server-env.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: 2 fail: same async replay false at :33 and child-rss-ceiling/resource-baseline at :44. Base full-file replay has these two plus a sync replay failure; head sync passes. No threshold changed. | `base-server-env.log` |
| `tests/npcidle4_bands.test.mjs` | deliverable / NO-GO: 42 fail: 2 raw carrier + 40 target combinations violate absolute bands; source fidelity is a separate passing gate. | `required-bands-plain.log, required-bands-register.log` |
| `tests/nq/nqname_identity.test.mjs` | base/env: 2 cancel: same pending Promise / event loop resolved, lines 151 and 176. | `base-pages-nq-env.log` |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env: 2 fail (G5b + parent): identical ulp difference −0.7253087079993067 / −0.7253087079993069. | `base-root-env.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: 4 fail: identical dlsym prctl symbol missing on Darwin. | `base-root-env.log` |
| `tests/pages/build_pages.test.mjs` | base/env: 1 fail: portrait WebP actual 10650 B vs expected 42648 B; plan errors=[] before this unrelated asset assertion. | `base-pages-nq-env.log` |
| `tests/pages/rgclean3g_slice.test.mjs` | base/env: 2 cancel: same pending Promise / event loop resolved, lines 193 and 243. | `base-pages-nq-env.log` |
| `tests/v2/i1e_activation.test.mjs` | base/env: 1 fail: identical ENOENT scandir /proc. | `base-v2-env.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: 2 fail: Linux /proc/prctl supervisor required for migration targets. | `base-v2-env.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: 4 fail: same held-startup assertion and unsupported Darwin supervisor failures. | `base-v2-env.log` |

`E/selector-classification.json`: **unmatched=[]**. Các lỗi absolute bands là lỗi cổng của deliverable, không phân loại thành base/env.


Plan JSON sau báo cáo vẫn full=no và cùng tập selected: **547 selected = 546 executed + 1 Darwin skip**. Không thiếu, không thêm file; `E/selector-coverage.json` đối chiếu từng argv con với plan của lượt chạy và `E/selector-report-plan.json`. Chỉ lập kế hoạch lại, không chạy full suite.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env do fixture /proc của Mac, laptop CI chạy lại Linux. Các test browser sẵn có được selector chọn vẫn chạy headless: E9 real-font atlas, GFX2FIXa packed shadows và G9 phone shell/contrast đều đạt (trích `E/selected-browser.log`). GFX2FIXa ghi rõ SwiftShader T3/T2/T1 để kiểm chức năng; không dùng các ảnh đó chứng nhận GPU/look. Gate mới NPCIDLE4 là Node/FK; gói owner/diag dùng Metal thật như trên.

## Test oracles updated

Không sửa assertion/oracle hiện hữu. Cổng dáng tuyệt đối mới vẫn đỏ, không bỏ test hoặc hạ yêu cầu.

## Incidental

`tests/e10_hermetic_census.test.mjs:35`: thêm đúng **một dòng** CENSUS_ALLOW cho bounded offline Git đọc immutable asset pin 9073cf7f và base 811ae2d4 của test npcidle4 mới. Lý do: file mới làm census phát sinh input đã khai báo; thiếu input phải fail, không skip. Không đổi assertion logic; nằm trong ngoại lệ CENSUS INCIDENTAL 13/11 được chủ dự án cung cấp. Các tệp còn lại nằm trong WRITE_SET kế thừa NPCIDLE3 + tests/npcidle4* và docs báo cáo được yêu cầu.

Không push, deploy, release, restart server sản phẩm, đổi ASSETS_SHA, thêm GLB, đọc auth homes, cài package hay gọi Meshy/network ngoài loopback phục vụ QA. Không dùng child agent. Code commit trên nhánh riêng; docs/E report cùng byte. Mặc định C3 giữ nguyên. Cổng dáng tuyệt đối chưa đạt và chưa có quyết định thay thế tiêu chí; không đề nghị merge candidate này khi gate còn đỏ.

STATUS: NO-GO: raw M1/M2 source conflicts with the required absolute stance bands
