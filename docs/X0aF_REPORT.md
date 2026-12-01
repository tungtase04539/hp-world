# X0aF — vòng sửa X0a (2026-11-05)

Trạng thái phiên X0aF ban đầu (lịch sử): PARTIAL — đã đo và sửa nguyên nhân lệch sáng; đang hoàn tất ma trận96cặp, test toàn bộ cây cuối và kiểm điện thoại/tour. Kết luận lần đo sau merge nằm cuối báo cáo.

Ghi chú X0aFFUFUFU: **không dùng ảnh box T3 trong báo cáo này làm bằng chứng thẩm mỹ**: có alias full→lite và 404 body N1, `assets/horizon/land.png`, audio. Các ảnh chỉ là chẩn đoán lịch sử; không chứng minh cảnh full đủ asset. GPU first-parent r160 và phone noise trên host vẫn **NOT RUN trong lượt hộp X0aFFUFUFU**; xem [báo cáo kiểm khô](X0aFFUFUFU_REPORT.md) và [bàn giao host](gfx/X0aFFUFUFU_HANDOFF.md). Không thay số đo hoặc kết luận lịch sử bên dưới.

## Đầu vào và giới hạn

Đã đọc `docs/X0a_REPORT.md`, `docs/gfx/X0a_HANDOFF.md`, `CLAUDE.md` và các ghi chú liên quan trong `KNOWLEDGE.md`. Snapshot đầu vào của hộp là `f063d0e` (history làm phẳng), theo đề bài tương ứng rv/X0a / da2f13c5. Cây đầu vào sạch. Không push/deploy; không sửa các vùng cấm ACT/hobby/LM/traffic/device/mapdata hoặc file cấu hình bảo vệ. Giữ API host bàn cờ v1 và ba nhãn Hoạt động.

Bằng chứng mới ghi dần dưới `/work/evidence/x0af/`; không dùng số đo FPS/thời gian khung SwiftShader để kết luận hiệu năng. Không dùng lại gate trừ noise T1 cho T3 của phiên 1.

## Gate còn phải đóng

1. Chụp tất định: giờ/thời tiết/seed/exposure, streaming ổn định, MSAA0 cả T1/T3; base-vs-base ΔE mean <1 riêng mỗi tier.
2. Ablation đo tone mapping/output, OutputPass, hệ số π và envmap/Lambert trước khi sửa nguyên nhân. Không bù ánh sáng theo cảm tính.
3. Đủ 96 cặp r160/candidate (24 views × 2 tier × 2 giờ), raw ΔE mean ≤1 / p95 ≤3; công bố mọi cặp vượt.
4. **Đã đạt:** A6 mock đúng copyTexture r186, 8/8 assertion nguyên vẹn; REL1 5/5, giải import tương đối trong HTTP module mà không sửa worker production.
5. Whole suite trên cây cuối và base, so tên lỗi; diag, waterbfs, tour; ảnh phone ngang 844×390 ban đêm.
6. README vendor ghi ba geometry patches, SkeletonUtils chỉ dependency; cập nhật manifest và commit theo owner.

## Tiến độ

- Báo cáo được commit trước sửa mã. Nguồn r160 đã tái dựng và kiểm áp xuôi khớp byte; các checkpoint bên dưới giữ lịch sử chẩn đoán trước khi sửa.

### Chẩn đoán nguồn / checkpoint 1

- r160 được tái dựng ở `/work/base-r160` từ input và đảo 90 hunk ứng dụng. Hai after-anchor không duy nhất được xác định bằng baseLine đã điều chỉnh: X0a-005 dòng271, X0a-036 dòng2053, sai lệch0; áp xuôi toàn bộ trả đúng byte input. SHA-256 và cách dựng: `r160-reconstruction.json`. Vendor r160 từ attach pristine; patch compileAsync lịch sử không được cấp, không tự nhận là snapshot Git r160 nguyên gốc.
- r160 mặc định `_useLegacyLights=false`, hệ số WebGLLights =1. Không có game setter bật legacy. Lambert/Phong direct BRDF không đổi; ACES đang dùng không đổi. r186 tự kế thừa `scene.environment` cho Lambert/Phong và thêm `iblIrradiance += getIBLIrradiance(normal)`. Đây là giả thuyết có nguồn rõ ràng; đang đo ablation trước sửa runtime.
- `game-shot` smoke đêm21h vào game, 0 pageerror/console error/GLB thất bại; bằng chứng `/work/evidence/shots/x0af-smoke/`.
- A6 đã port mock và đạt **8/8**. Chữ ký thực tế của bộ vendor0.186.1 có **6** tham số `(src,dst,srcRegion,dstPosition,srcLevel,dstLevel)`; khác dạng5tham số ghi trong đề. Giữ toàn bộ assertion mip/offset/size/residency, thêm kiểm `srcRegion=null,srcLevel=0` và mip đích hợp lệ. Không sửa production upload.
- README vendor đã ghi ba patch geometry theo manifest và SkeletonUtils chỉ dependency.
- Công cụ compare đã bỏ cách trừ noise; kiểm noise từ fresh reboot CÙNG tier và raw gate1/3. Thiếu view/noise, khác camera/exposure/weather/MSAA hoặc boot không hoàn chỉnh đều không pass. `source-diagnosis.json` lưu chunk trước/sau và legacy scale để truy vết giả thuyết.
- Probe chụp đầu bị loại: atlas biển chưa streaming xong (`resident73/required97,pending1`), nên không xuất ảnh/gate. Đã tăng quan sát và cho QA bơm `atlas.update` tới đủ residency mà không cần vẽ lại toàn cảnh mỗi job; không sửa ngân sách hay shader atlas sản phẩm. Raw boot lỗi được giữ ở `probe-base-t1/boot.json`.
- REL1: test input4/5, lỗi cụ thể `http://.../lib/three.module.js: unresolved ./three.core.js`. Resolver test nay cho HTTP-parent giải relative theo URL, vẫn từ chối relative trong Blob/bare/foreign imports và bắt buộc duyệt split core. Không sửa worker production. Target cuối **5/5**.
- Whole-suite input đã hoàn tất259tệp (`node --import ./tests/net/register.mjs --test --test-concurrency=1` cho từng `tests/*.test.mjs`, cùng thứ tự/tiền nạp, mỗi tệp một process). Bộ đếm do runner Node xuất:1640tests/1540pass/87fail/12skip/1todo. Hai child `ld_queue_frontage`/`ld_queue_server` bị timeout240s sau lỗi DB và được giữ là failure, không xem các case sau treo là đã kiểm. Log gzip + từng exit/timeouts +89tên lỗi phân biệt trong `suite-input*`. Hai test port chỉ sửa sau khi tệp gốc đã chạy xong trong input suite.

### Noise pilot T1 (fresh browser, không trừ noise)

Bốn cặp cùng protocol tất định đã qua: pano001/cam_spawn lúc10h và pano001 lúc21h có ΔEmean/p95=0/0; cam_spawn21h=0,004849449/0. `probe-noise-t1.json` và hai thư mục `probe3-base-t1`/`probe3-noise-t1` giữ PNG/boot thô. Đây mới là pilot4cặp, chưa thay thế noise48view của ma trận. T3 đo riêng, MSAA0 ngay từ trước compile.

### Ablation đã đo trước sửa runtime

T1/pano001_h270/10h, cùng state/exposure1,0634356594, viewport640×360. Raw ΔE so r160:

| Thay đổi duy nhất | Mean | p95 |
|---|---:|---:|
| Candidate nguyên trạng | 5,706952 | 9,082509 |
| Tắt tone mapping | 4,491746 | 8,405746 |
| Output tuyến tính | 16,599791 | 22,857800 |
| Tắt FinalPass (T1 không có composer) | 5,706952 | 9,082509 |
| Đèn ×π | 21,151949 | 33,544514 |
| Đèn ÷π | 11,272033 | 19,710396 |
| Bỏ toàn bộ environment | 0,001673 | 0 |
| Bỏ riêng diffuse IBL Lambert/Phong | **0,000056** | **0** |

MeanRGB r160127,144/123,228/106,421; candidate140,307/139,125/123,228; bỏ riêng IBL Lambert/Phong127,144/123,228/106,421. Chẩn đoán nguồn và ablation đồng thuận: r186 cộng thêm sky fill vào Lambert/Phong. Đã sửa đúng nhánh đó trong game `js/post.js`, giữ Standard IBL và đèn/exposure/tone nguyên giá trị. Công thức `ΔL=albedo/π×π×Lenv×Ienv` được ghi KNOWLEDGE cùng commit. Các ablation khác/góc spawn/21h/T3 tiếp tục lưu độc lập; chưa nhận pilot là96cặp.
- T1 ablation đã đủ32ảnh (8biến thể×2góc×2giờ), compile sạch; shader đang nạp trong browser được chụp qua inspector để chứng minh vẫn là X0a nguyên trạng trong lúc bản sửa được commit. `ablation-t1-loaded-source.json`, `ablation-t1-metrics.json` giữ nguồn/metric đầy đủ. Bốn phép bỏ riêng diffuse IBL cho rawmean ≤0,005223 và p95=0 ở pilot (xem JSON cho giá trị chính xác); tiếp tục gate toàn tour.

### Noise pilot T3 độc lập

Cả4cặp T3 (2góc×10h/21h) từ fresh browser **khớp điểm ảnh**, ΔEmean/p95=0/0. MSAA0 trên canvas/sceneRT; AO bật;21h bloom strength0,6, threshold0,265. `probe-noise-t3.json`, `probe3-base-t3` và `probe3-noise-t3` giữ raw. Không dùng noiseT1 choT3. AblationT3 dùng `/work/x0a-input` (git archive f063d0e) riêng để giữ nguyên candidate trước sửa.
- Pilot T3/pano00110h: candidate nguyên trạng9,001274/17,232355; bỏ riêng diffuse IBL Lambert/Phong0,270251/1,871760, qua1/3. Tắt toàn env0,272553/1,877840; output tuyến tính/tone-off ở renderer không đổi FinalPass (đúng đường composer riêng). Còn residualT3 phải kiểm đủ ma trận, chưa gán tất cả cho shadow khi chưa đo cô lập.
- Bắt đầu chạy whole-suite cuối ngay sau khi runtime/QA đã chốt; không đợi ảnh tour cuối. Nếu có thay đổi runtime hoặc test tiếp theo, sẽ kiểm lại phần bị ảnh hưởng và cập nhật thời điểm cây cuối.

### Whole-suite cuối (đã hoàn tất)

Cây cuối260tệp,1642tests/1543pass/86fail/12skip/1todo. Không mất tệp; không có tệp mới chuyển pass→fail. Theo tên sau khi chuẩn hóa spec/TAP (kể cả nested subtests, không tính TODO thành fail):87tên lỗi kế thừa, A6 và REL1 đã sửa, **1tên lỗi mới**: `200 legal self-play plies per level from varied legal positions` tại assert elapsedMs≤timeCap+16. Đang chạy đối chứng lại trên snapshot input và cây cuối; không che lỗi hoặc nới assert. Hai queue test vẫn timeout240s sau lỗi DB như input. Raw và diff: `suite-comparison.json`, `suite-input.tap.gz`, `suite-final.tap.gz`.

WaterBFS cuối5/5; audit shader181found/0missing/6dynamic/4self. Protected74tệp không đổi; không import trực tiếp SkeletonUtils. T1 full base và full noise đã đủ48ảnh mỗi lượt; chưa kết luận96cặp khi candidate/T3 chưa xong.
- Đối chứng self-play bổ sung: cả snapshot X0ainput và cây cuối đều fail cùng `assert.ok(r.elapsedMs<=r.timeCap+16)`; source test khớp byte. `chess-input-recheck.tap`/`chess-final-recheck.tap` giữ log. **0regression mới tái hiện riêng candidate**, nhưng bảng raw whole-suite vẫn có1tên lỗi mới; không xóa hoặc đổi số đếm.
- Full noiseT1 đủ48cặp: maxmean0,265917, maxp95=0, tất cả mean<1. T3 đã có pilot4cặp độc lập0/0; lượt noiseT3 mở rộng được chuyển sau96rawpairs/phone/tour để ưu tiên phủ hết view trước giới hạn lượt hộp.

## Bổ sung sau merge — việc 4: đối chứng GPU thật

Hộp chỉ có Chromium 156/SwiftShader trên CPU. Số ΔE trong lần bổ sung này kiểm màu/chức năng; không phải số tuyệt đối của GPU thật, không dùng thời gian khung, FPS hay draw-call trong hộp làm kết luận hiệu năng.

**Claude phải chụp trên host dưới `tools/qa/gpulock.mjs`**: r160 so với cây noibo đã merge X0aF, T2 và T3, cả **10:00 và 21:00**, cùng GPU trong từng cặp. Ghi model GPU và `__hp.tier`/`__hp.gpu`; 4060 và 890M là hai bộ đối chứng riêng. Không mượn ảnh/noise giữa các GPU hoặc tier. Dùng **seed game 160 và seed engine 160**, clear weather, timefreeze, exposure theo daynight, viewport **640×360**, DPR1, MSAA0 và cùng tuyến asset; reboot r160 riêng từng tier để đo noise. Giữ raw mean≤1/p95≤3 và noise mean<1, không trừ noise.

Danh sách chính xác là toàn bộ 24 id trong `tools/qa/views_std.json` (cùng camera/heading/pitch/distance trong tệp), mỗi id chụp ở cả hai tier và hai giờ, thành **96 cặp GPU thật cho mỗi GPU**:

```text
pano_001_h270
pano_001_h090
pano_007_h090
pano_014_h180
pano_021_h270
pano_055_h000
pano_062_h090
pano_085_h180
pano_089_h270
pano_092_h000
pano_102_h090
pano_141_h000
pano_150_h090
pano_190_h180
pano_457_h270
pano_071_h180
cam_spawn
cam_high_center
cam_high_lake
cam_street_low
game_1
game_3
game_6
game_8
```

`pano_001_h270`/10:00 là góc pilot T3 cần đối chiếu đặc biệt. `x0a_shots.mjs` hiện ép SwiftShader và chỉ nhận tier1/3; **không coi một lần chạy nguyên công cụ này trên host là real-GPU T2/T3**. Claude cần runner GPU thật tương đương protocol X0aF-2, hỗ trợ qaTier2/3, giữ gpulock tới khi đóng browser. Không thay launcher, hook hoặc API trong lượt chỉ đo này.

## Bổ sung sau merge — việc 3: chạy riêng chess self-play

Chạy tuần tự, trước khi mở Chromium hoặc chạy test khác, đúng **một tệp mỗi process**, không preload hay đổi assert:

```sh
cd /work/x0af-noibo
node --test --test-concurrency=1 tests/j13b_ai.test.mjs
cd /work/repo
node --test --test-concurrency=1 tests/j13b_ai.test.mjs
```

| Cây | Tệp | Self-play | Kết quả tệp | Thời gian tệp do Node ghi |
|---|---|---|---|---:|
| noibo đầu vào, snapshot `a2dce9b3264fa631075f13dfbff001bb99442922` | `tests/j13b_ai.test.mjs` | 200 ply × 3 level, đạt | 11 pass / 0 fail / exit0 | 30.406,441 ms |
| merged, cùng runtime đầu vào | `tests/j13b_ai.test.mjs` | 200 ply × 3 level, đạt | 11 pass / 0 fail / exit0 | 30.457,265 ms |

Case `200 legal self-play plies per level from varied legal positions` mất lần lượt 25.583,681 và 25.787,854 ms. Đây là thời gian **cả case**, không phải max elapsedMs của một nước đi. Assert tại dòng46 vẫn là `assert.ok(r.elapsedMs<=r.timeCap+16)`; 600 nước mỗi cây đều vượt qua assert. Không nới budget, không retry tới khi pass, không sửa AI/test/fixture. SHA-256 tệp test ở cả hai cây: `5cae59176c76291ff7ab4d30e743ac0c79b8407d7bcf7754d23dc0cd753a4014`; AI/rules/fixture cũng khớp byte.

**Phân loại: lỗi nền/flaky theo hai lần fail input/final đã ghi trong phiên X0aF trước; chưa tái hiện khi chạy riêng lần này.** Giữ nguyên hàng lỗi mới của whole-suite lịch sử, không biến hai lượt pass này thành bằng chứng whole-suite sạch. Hộp chỉ cấp một commit làm phẳng trên nhánh `main`; tên base `noibo`/X0aF merged lấy từ đề bài. Snapshot noibo ở đây là bản sao bất biến của chính cây đầu vào, không phải ancestor độc lập trước merge; không có object `eef4ef7…` hoặc baseline chưa merge để đối chứng lịch sử khác.

Bằng chứng: `/work/evidence/x0af-followup/chess-noibo-snapshot.tap`, `chess-merged.tap`, `chess-runs.json` (lệnh, exit, thời gian và bốn hash), `input-inventory.json`. Không chạy lại whole-suite vì lượt này chỉ đo/chụp/báo cáo và không đổi runtime/test.

## Bổ sung sau merge — việc 1: ma trận CPU đủ 96 cặp

Cây merged đầu vào là `a2dce9b3264fa631075f13dfbff001bb99442922` (nhánh hộp `main`, đề bài ghi noibo/X0aF merged). Chỉ sửa báo cáo/manifest đo và append sai lầm mới ở KNOWLEDGE §8e; toàn bộ runtime, API, hook, test và công cụ QA trong repo giữ nguyên byte.

**Giới hạn baseline:** hộp không cấp các ảnh r160 cũ, thư mục evidence X0aF cũ, ancestor Git r160/noibo chưa merge hoặc bản vá compileAsync lịch sử. Baseline CPU mới là `/work/x0af-r160`: đảo đúng 91 hunk ứng dụng X0a/X0aF từ manifest rồi đặt vendor pristine r160/0.160.1 được cấp. 89 anchor đảo là duy nhất; hai anchor X0a-005/X0a-036 chỉ được chọn ở đúng baseLine sau khi đảo các hunk duy nhất. Áp xuôi cả 91 hunk khớp byte mọi tệp ứng dụng. SHA vendor kiểm theo MANIFEST của attach. **96 cặp dưới đây là số đo trực tiếp so baseline tái dựng này; không tự nhận là phép so lại ảnh base gốc đã mất.** Script và provenance: `prepare_baseline.py`, `r160-reconstruction.json`, `input-inventory.json` trong evidence.

Protocol `X0aF-2` nguyên công cụ `tools/qa/gfx/x0a_shots.mjs`: 24 camera của `views_std.json` × T1/T3 × 10:00/21:00; viewport640×360/DPR1; MSAA0 trước warm compile và trên sceneRT; game seed160, engine seed160 tách riêng; Date cố định 2026-11-05T03:00:00Z, giờ frozen, clear weather, perfstatic, `hp.traffic` tắt và nhân vật chính ẩn (không có bước ẩn riêng NPC4), quality pin, camera occlusion tắt, exposure theo daynight. Mỗi ảnh đợi asset/landmark/atlas ổn định rồi vẽ rõ ràng trước đọc canvas. Canvas không chứa DOM HUD: masked=raw, không có mặt nạ làm giảm sai lệch.

Sáu browser hoàn chỉnh mới độc lập, không resume: `base-t1`, `noise-t1`, `candidate-t1`, `base-t3`, `noise-t3`, `candidate-t3`, mỗi lượt48 ảnh. Lượt candidate T3 đầu bị ngắt sau4ảnh khi phiên model-API dừng, không còn process và không có exit status; đã giữ nguyên ở `candidate-t3-interrupted/`, `candidate-t3-interrupted.log` và `matrix-interrupted-runs.json`. Toàn bộ T3 candidate được chụp lại bằng browser mới attempt2, không nối/chọn lại riêng cặp lỗi. `recover_matrix.py` ghi command/exit mới trong `matrix-runs.json`. Chỉ một Chromium mỗi lúc. Metadata đọc riêng bằng wrapper `capture-gpu.mjs`, không thay công cụ hoặc game. Renderer thực: ANGLE/Vulkan SwiftShader Device (Subzero); tier được ép và ghi riêng. Hộp có92 GLB lite, không có GLB full: mọi boot dùng cùng `--assets-tree /work/repo`, tuyến full GLB được alias sang lite ngay request đầu theo công cụ. Không coi T3 này là chứng nhận asset full/GPU thật.

Lệnh chính (wrapper chỉ đọc tier/GPU; argv chuyển nguyên cho x0a_shots):

```sh
python3 /work/evidence/x0af-followup/prepare_baseline.py
python3 /work/evidence/x0af-followup/run_matrix.py
# Mỗi dòng job tương đương:
node /work/evidence/x0af-followup/capture-gpu.mjs --tree <r160-hoặc-merged> --assets-tree /work/repo --tier <1-hoặc-3> --views tools/qa/views_std.json --times 10,21 --seed 160 --w 640 --h 360 --port 8178 --out <thư-mục-mới> [--audit]
# Sau gián đoạn phiên, giữ attempt cũ rồi chụp lại đủ boot cuối:
python3 /work/evidence/x0af-followup/recover_matrix.py
node /work/evidence/x0af-followup/compare_matrix.mjs
```

`compare_matrix.mjs` gọi nguyên `compare()` của `tools/qa/gfx/x0a_compare.mjs`: sRGB→Lab D65/CIEDE2000, raw mean≤1 và p95≤3; noise là r160 so một fresh reboot **cùng tier**, mean<1. Không trừ noise, không mượn T1 cho T3. Các lệnh/exit/boot/PNG được giữ đầy đủ, không ngoại suy pilot. PASS trong bảng là cổng raw/noise/conditions của đúng comparator, không thay cho kiểm đầy đủ tài nguyên: T3 của hộp thiếu `assets/n2s/N1_body_male.glb`, `assets/horizon/land.png` và audio; HTTP404/console error được giữ riêng trong boot và manifest. Không coi scene có fallback này là T3 full đủ asset.

| Tier | Cặp đủ dữ liệu | Đạt toàn gate | Max raw mean | Max raw p95 | Max noise mean | Max noise p95 |
|---|---:|---:|---:|---:|---:|---:|
| T1 | 48/48 | 46/48 | 2.114724 | 11.305353 | 2.862138 | 15.791241 |
| T3 | 48/48 | 46/48 | 1.527345 | 4.957049 | 1.127167 | 3.409045 |

Đã đo **96/96**, thiếu **0**; đạt toàn gate **92/96**. Noise T3 đo đủ **48/48**, độc lập với48cặp noiseT1. Thống kê max chỉ giúp tìm biên; quyết định từng cặp nằm trong bảng đầy đủ bên dưới.

**Phát hiện mới của full noise T1:** `cam_high_lake`/10:00 và21:00 không cùng camera giữa hai fresh browser dù cùng số mẫu streaming7. Chỉ phần tử Y tịnh tiến của matrixWorld khác: +0,181931793028m lúc10h và −0,250254847658m lúc21h; hướng/X/Z, giờ, exposure, tone/output và weather được comparator kiểm đều khớp. Noise mean/p95 tương ứng2,862137832/15,791240692 và1,832022864/9,738644600; cả hai bị loại bởi `camera differs` và noiseMean≥1. Không dùng các cặp đó làm bằng chứng hồi quy màu do r186, không trừ noise hoặc sửa camera/hook để làm pass. `full-noise-t1.json`, `noise-camera-t1.json` giữ đủ48hàng và hai snapshot. Bảng96vẫn ghi nguyên số raw và FAIL; ghi chú mới được append ở KNOWLEDGE §8e.

**Full noise T3:** đo đủ48cặp,47/48 đạt. `cam_high_lake`/10:00 có mean1,1271666815040469/p953,4090449810028076 và `camera differs`; chỉ Y matrixWorld lệch−0,045133763362m, cùng7mẫu streaming. `full-noise-t3.json`, `noise-camera-t3.json` giữ số gốc; không dùng noiseT1 thay thế.

Pilot T3 `pano_001_h270`/10:00 lần này: **mean 0.270250744 / p95 1.871760488**, noise 0.000000000/0.000000000; pilot cũ ghi0,270251/1,871760. Toàn T3 đạt **46/48** theo gate từng cặp; kết luận này dựa trên48cặp thực đo, không suy từ pano001.

Pilot T3 được xác nhận lại đúng mức0,27/1,87, nhưng **toàn ma trận T3 không qua**: `cam_high_lake`/10h vượt raw; `cam_high_lake`/21h raw vẫn trong1/3 nhưng camera khác nên cũng FAIL. Tổng96cặp có **3 raw outlier và4 gate FAIL**, cả4cặp lỗi điều kiện đều chỉ khác phần tử Y của camera giữa base/candidate. `parity-camera-failures.json` giữ snapshot/delta; không suy đây là hồi quy shader khi điều kiện camera chưa khớp.

### Mọi cặp vượt ngưỡng raw mean1 / p95 3

| Tên cặp (tier/giờ/view) | Raw mean | Raw p95 |
|---|---:|---:|
| T1/10:00/cam_high_lake | 1.430453172784039 | 3.81321120262146 |
| T1/21:00/cam_high_lake | 2.1147237876324216 | 11.305353164672852 |
| T3/10:00/cam_high_lake | 1.5273449646090327 | 4.957049369812012 |

Lỗi điều kiện/noise (tách khỏi ngưỡng raw): xem từng tên bên dưới.

- T1/10:00/cam_high_lake: noiseMean=2.8621378317347266, noisePass=False; conditions=["camera differs", "noise: camera differs"]
- T1/21:00/cam_high_lake: noiseMean=1.8320228641625744, noisePass=False; conditions=["camera differs", "noise: camera differs"]
- T3/10:00/cam_high_lake: noiseMean=1.1271666815040469, noisePass=False; conditions=["camera differs", "noise: camera differs"]
- T3/21:00/cam_high_lake: noiseMean=9.716965636746474e-05, noisePass=True; conditions=["camera differs"]

### Toàn bộ 96 cặp, không gộp hoặc bỏ outlier

Số hiển thị làm tròn6chữ số; JSON giữ đủ precision và gate dùng số gốc.

| Tier | Giờ | View | Raw mean | Raw p95 | Noise mean | Noise p95 | Gate |
|---|---|---|---:|---:|---:|---:|---|
| T1 | 10:00 | pano_001_h270 | 0.000153 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_001_h090 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_007_h090 | 0.016951 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_014_h180 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_021_h270 | 0.000385 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_055_h000 | 0.007639 | 0.000000 | 0.000121 | 0.000000 | PASS |
| T1 | 10:00 | pano_062_h090 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_085_h180 | 0.000013 | 0.000000 | 0.000023 | 0.000000 | PASS |
| T1 | 10:00 | pano_089_h270 | 0.000198 | 0.000000 | 0.000198 | 0.000000 | PASS |
| T1 | 10:00 | pano_092_h000 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_102_h090 | 0.000007 | 0.000000 | 0.000021 | 0.000000 | PASS |
| T1 | 10:00 | pano_141_h000 | 0.002883 | 0.000000 | 0.000018 | 0.000000 | PASS |
| T1 | 10:00 | pano_150_h090 | 0.000095 | 0.000000 | 0.000097 | 0.000000 | PASS |
| T1 | 10:00 | pano_190_h180 | 0.000002 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | pano_457_h270 | 0.069412 | 0.000000 | 0.000961 | 0.000000 | PASS |
| T1 | 10:00 | pano_071_h180 | 0.001020 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | cam_spawn | 0.004725 | 0.000000 | 0.000189 | 0.000000 | PASS |
| T1 | 10:00 | cam_high_center | 0.018996 | 0.000000 | 0.000155 | 0.000000 | PASS |
| T1 | 10:00 | cam_high_lake | 1.430453 | 3.813211 | 2.862138 | 15.791241 | FAIL |
| T1 | 10:00 | cam_street_low | 0.000389 | 0.000000 | 0.000045 | 0.000000 | PASS |
| T1 | 10:00 | game_1 | 0.077303 | 0.598407 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | game_3 | 0.033220 | 0.327264 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | game_6 | 0.031171 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 10:00 | game_8 | 0.207553 | 0.846783 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | pano_001_h270 | 0.000157 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | pano_001_h090 | 0.000572 | 0.000000 | 0.060214 | 0.000000 | PASS |
| T1 | 21:00 | pano_007_h090 | 0.014010 | 0.000000 | 0.100793 | 0.000000 | PASS |
| T1 | 21:00 | pano_014_h180 | 0.000014 | 0.000000 | 0.000016 | 0.000000 | PASS |
| T1 | 21:00 | pano_021_h270 | 0.000151 | 0.000000 | 0.000040 | 0.000000 | PASS |
| T1 | 21:00 | pano_055_h000 | 0.000617 | 0.000000 | 0.000394 | 0.000000 | PASS |
| T1 | 21:00 | pano_062_h090 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | pano_085_h180 | 0.000013 | 0.000000 | 0.000055 | 0.000000 | PASS |
| T1 | 21:00 | pano_089_h270 | 0.000617 | 0.000000 | 0.000244 | 0.000000 | PASS |
| T1 | 21:00 | pano_092_h000 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | pano_102_h090 | 0.000033 | 0.000000 | 0.000046 | 0.000000 | PASS |
| T1 | 21:00 | pano_141_h000 | 0.000377 | 0.000000 | 0.000007 | 0.000000 | PASS |
| T1 | 21:00 | pano_150_h090 | 0.000094 | 0.000000 | 0.000104 | 0.000000 | PASS |
| T1 | 21:00 | pano_190_h180 | 0.000013 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | pano_457_h270 | 0.010297 | 0.000000 | 0.007769 | 0.000000 | PASS |
| T1 | 21:00 | pano_071_h180 | 0.000092 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | cam_spawn | 0.001390 | 0.000000 | 0.000240 | 0.000000 | PASS |
| T1 | 21:00 | cam_high_center | 0.009652 | 0.000000 | 0.000173 | 0.000000 | PASS |
| T1 | 21:00 | cam_high_lake | 2.114724 | 11.305353 | 1.832023 | 9.738645 | FAIL |
| T1 | 21:00 | cam_street_low | 0.000358 | 0.000000 | 0.000044 | 0.000000 | PASS |
| T1 | 21:00 | game_1 | 0.036191 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | game_3 | 0.010725 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | game_6 | 0.014106 | 0.000000 | 0.000000 | 0.000000 | PASS |
| T1 | 21:00 | game_8 | 0.259943 | 0.782695 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_001_h270 | 0.270251 | 1.871760 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_001_h090 | 0.240949 | 1.595856 | 0.004692 | 0.000000 | PASS |
| T3 | 10:00 | pano_007_h090 | 0.199769 | 1.351906 | 0.000138 | 0.000000 | PASS |
| T3 | 10:00 | pano_014_h180 | 0.297319 | 1.972611 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_021_h270 | 0.155887 | 1.125758 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_055_h000 | 0.277468 | 1.917364 | 0.001828 | 0.000000 | PASS |
| T3 | 10:00 | pano_062_h090 | 0.161613 | 1.152054 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_085_h180 | 0.147435 | 1.110610 | 0.000030 | 0.000000 | PASS |
| T3 | 10:00 | pano_089_h270 | 0.293860 | 2.055790 | 0.000140 | 0.000000 | PASS |
| T3 | 10:00 | pano_092_h000 | 0.153355 | 1.087105 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_102_h090 | 0.058305 | 0.000000 | 0.000016 | 0.000000 | PASS |
| T3 | 10:00 | pano_141_h000 | 0.372284 | 2.139121 | 0.000009 | 0.000000 | PASS |
| T3 | 10:00 | pano_150_h090 | 0.268507 | 1.768896 | 0.000046 | 0.000000 | PASS |
| T3 | 10:00 | pano_190_h180 | 0.242929 | 1.666456 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | pano_457_h270 | 0.172082 | 1.175874 | 0.000004 | 0.000000 | PASS |
| T3 | 10:00 | pano_071_h180 | 0.217626 | 1.537286 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | cam_spawn | 0.151138 | 1.116267 | 0.000202 | 0.000000 | PASS |
| T3 | 10:00 | cam_high_center | 0.160045 | 1.175720 | 0.001427 | 0.000000 | PASS |
| T3 | 10:00 | cam_high_lake | 1.527345 | 4.957049 | 1.127167 | 3.409045 | FAIL |
| T3 | 10:00 | cam_street_low | 0.335175 | 2.162192 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | game_1 | 0.303854 | 1.619786 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | game_3 | 0.258954 | 1.626383 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | game_6 | 0.234177 | 1.500309 | 0.000000 | 0.000000 | PASS |
| T3 | 10:00 | game_8 | 0.359140 | 0.950556 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | pano_001_h270 | 0.183076 | 0.977487 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | pano_001_h090 | 0.226260 | 0.990623 | 0.037641 | 0.000000 | PASS |
| T3 | 21:00 | pano_007_h090 | 0.331677 | 1.066222 | 0.000484 | 0.000000 | PASS |
| T3 | 21:00 | pano_014_h180 | 0.052741 | 0.623475 | 0.000053 | 0.000000 | PASS |
| T3 | 21:00 | pano_021_h270 | 0.078183 | 0.721247 | 0.000012 | 0.000000 | PASS |
| T3 | 21:00 | pano_055_h000 | 0.781360 | 2.547692 | 0.000230 | 0.000000 | PASS |
| T3 | 21:00 | pano_062_h090 | 0.078211 | 0.730567 | 0.000168 | 0.000000 | PASS |
| T3 | 21:00 | pano_085_h180 | 0.135288 | 0.797599 | 0.000029 | 0.000000 | PASS |
| T3 | 21:00 | pano_089_h270 | 0.345279 | 1.085514 | 0.000445 | 0.000000 | PASS |
| T3 | 21:00 | pano_092_h000 | 0.827906 | 2.399312 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | pano_102_h090 | 0.011639 | 0.000000 | 0.000035 | 0.000000 | PASS |
| T3 | 21:00 | pano_141_h000 | 0.096984 | 0.752544 | 0.000012 | 0.000000 | PASS |
| T3 | 21:00 | pano_150_h090 | 0.035993 | 0.000000 | 0.000006 | 0.000000 | PASS |
| T3 | 21:00 | pano_190_h180 | 0.700968 | 1.666263 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | pano_457_h270 | 0.153791 | 0.934511 | 0.006705 | 0.000000 | PASS |
| T3 | 21:00 | pano_071_h180 | 0.060547 | 0.677773 | 0.000018 | 0.000000 | PASS |
| T3 | 21:00 | cam_spawn | 0.043886 | 0.524302 | 0.000214 | 0.000000 | PASS |
| T3 | 21:00 | cam_high_center | 0.067742 | 0.670495 | 0.001352 | 0.000000 | PASS |
| T3 | 21:00 | cam_high_lake | 0.748360 | 1.944604 | 0.000097 | 0.000000 | FAIL |
| T3 | 21:00 | cam_street_low | 0.424867 | 1.170224 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | game_1 | 0.080901 | 0.751678 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | game_3 | 0.062188 | 0.716256 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | game_6 | 0.056557 | 0.706374 | 0.000000 | 0.000000 | PASS |
| T3 | 21:00 | game_8 | 0.137331 | 0.782695 | 0.000000 | 0.000000 | PASS |

Bằng chứng: `/work/evidence/x0af-followup/` chứa PNG288ảnh, boot và renderer của sáu lượt, `matrix-runs.json`, `parity.json`, `parity-summary.json`, log bảng và crop200% từng cặp không đạt. Raw boot giữ cả warning/request abort/retry; không đổi một abort có retry thành mất GLB cuối. Compile/asset/audit được tổng hợp riêng trong manifest cuối. Không sửa ánh sáng, shadow, hook hay API nếu có cặp không đạt.

Đối chiếu ảnh r160 gốc vẫn chưa đóng vì đầu vào đó không có trong hộp; không đổi giới hạn này thành PASS dù toàn bộ số CPU tái dựng có thể đạt.

## Bổ sung sau merge — việc 2: phone, diag, tour và manifest

### Phone ngang 844×390, 21:00

Hai fresh browser, `cam_spawn`, T1, seed160, viewport844×390/DPR1, touch/mobile context, clear/timefreeze, MSAA0, cùng tuyến lite ngay từ đầu. Baseline r160 tái dựng như việc1, không phải ảnh base cũ. Lệnh:

```sh
python3 /work/evidence/x0af-followup/run_task2.py
# Hai job phone gọi x0a_shots qua wrapper đọc renderer:
node /work/evidence/x0af-followup/capture-gpu.mjs --tree <r160-hoặc-merged> --assets-tree /work/repo --tier 1 --views /work/evidence/x0af-followup/phone-views.json --times 21 --seed 160 --w 844 --h 390 --phone --port 8178 --out <phone-base-hoặc-phone-merged>
node /work/evidence/x0af-followup/compare_phone.mjs
```

Cặp canvas raw: **mean 0.043689547 / p95 0.000000000**, điều kiện khác nhau: `[]`. Không có lượt noise phone844×390 riêng nên chỉ ghi số raw; không mượn noise640×360 để gán gate phone. Có cả `phone-base/phone-ui.png`, `phone-merged/phone-ui.png` và PNG canvas; `phone-contact.png` ghép hai ảnh UI. Max pixelΔE=31.037714099; đã kiểm hai ảnh thật và metadata boot, không nhận ảnh màn tiêu đề làm ảnh gameplay.

Hai ảnh UI vẫn có người đi bộ khác vị trí. Công cụ chỉ ẩn nhân vật chính và tắt hp.traffic, không có bước ẩn riêng NPC4; không mô tả scene đã khóa mọi nhân vật. `phone-visual-review.json` ghi nhận riêng từng ảnh. Giữ nguyên công cụ/ảnh/số raw, không sửa hook để làm giống nhau.

### Chạy nguyên diag/tour trên merged trong hộp CPU

Node loader **ngoài repo** chỉ bọc `tools/qa/launch.mjs:openGame` để dùng SwiftShader, --no-sandbox/--disable-dev-shm-usage, viewport640×360/DPR1, chặn service worker và vào game qua chọn nam/solo. `tools/diag.mjs`, `tools/tour.mjs`, các check/camera selector và game nạp nguyên byte; không sửa công cụ, hook hoặc API. T1 thực và renderer được ghi ở start/session.json. Server8180 alias full GLB sang lite theo đúng chính sách của x0a_shots từ request đầu. Lệnh thực:

```sh
X0AF_TOOL_OUT=/work/evidence/x0af-followup/diag HPW_QA_EXTRA="&weather=clear&aq=0" node --import /work/evidence/x0af-followup/register-cpu.mjs tools/diag.mjs --quality lite --port 8180 --software --settle 4000
X0AF_TOOL_OUT=/work/evidence/x0af-followup/tour HPW_QA_EXTRA="&weather=clear&aq=0" node --import /work/evidence/x0af-followup/register-cpu.mjs tools/tour.mjs --quality lite --port 8180 --out /work/evidence/x0af-followup/tour --wait 5000
# Lượt tour sạch: khởi động browser mới, bấm nút Đóng gợi ý sẵn có qua UI rồi giữ nguyên tour:
X0AF_TOOL_OUT=/work/evidence/x0af-followup/tour HPW_QA_EXTRA="&weather=clear&aq=0" node --import /work/evidence/x0af-followup/register-cpu-dismiss.mjs tools/tour.mjs --quality lite --port 8180 --out /work/evidence/x0af-followup/tour --wait 5000
```

Tour đầu exit0, 27 ảnh giữ ở `tour-overlay-attempt/`, log `tour-overlay-attempt.log`, record `tour-initial-run.json`. Bốn ảnh đầu đã xem có banner coach che giữa công trình dù đã gọi cleanUI; không coi exit0 là ảnh sạch. Chụp lại nguyên tour bằng fresh browser, chỉ bấm nút UI sẵn có `[data-coach='resident.later']:visible` (Làm sau, hiển thị dấu×) một lần sau khi vào game, không sửa CSS, hook, API, game hoặc tools. `tour/entry-ui.json`, `entry-before-dismiss.png`/`entry-after-dismiss.png` giữ bằng chứng thao tác và overlay hidden; camera selector/checks và23địa danh giữ nguyên.

**Diag: exit1**, 0 pageerror, 0 console error; 1 vấn đề chính (3 dòng log): thiếu keep herokit đã cam kết `audit/herokit_keep_v1.json`. Các bất biến giao thông được công cụ báo đều0lỗi (74xe/10người đi bộ). Full output: `diag.log`; invariant/GLB/tier/GPU: `diag/session.json`.

- herokit: không đọc được tệp keep audit/herokit_keep_v1.json (keep phải là tệp cam kết trong audit/): Command failed: git show HEAD:audit/herokit_keep_v1.json
- fatal: path 'audit/herokit_keep_v1.json' does not exist in 'HEAD'
-  → chạy: node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json

**Tour: exit0**, 27 ảnh đã kiểm trực quan, 0 pageerror, 0 console error. `tour.log` giữ từng camera/tầm nhìn/điểm bị che; `tour-contact.png`, toàn bộ `tour/tour-*.png` và `image-review.json` giữ bằng chứng kiểm ảnh. Nhận xét trực quan: Đã xem từng ảnh27/27 và hai ảnh UI phone. Lượt tour cuối không còn banner coach; đủ23địa danh cùng4góc phụ, không ảnh trống. Sáu góc không cho thấy rõ địa danh cần kiểm lại trên host: market, port, thcsnq, thcstp, rap78, bvviettiep. Còn cây/vật gần/nhãn lớn che một phần ở các góc khác; station có dải sọc lớn ở tiền cảnh, cathedral bị dây điện và cắt đỉnh tháp. Các ảnh night_opera và aerial_center tải/có chi tiết. Đây là kiểm chức năng/ảnh CPU/lite từ một cây merged, không phải phép so r160-vs-merged tour hoặc chứng nhận T3 full/GPU thật.

Tour bao phủ **23/23 địa danh** trong PLAY_RADIUS theo metadata của chính phiên; thiếu `[]`. Góc thêm: `["aerial_center", "night_opera", "traffic_junction", "traffic_square"]`. Không suy tour đầy đủ chỉ từ exit code hoặc số ảnh khác0.

Một fresh entry trung gian exit1 trước khi chụp tour vì locator trỏ tới nút trong popover coach đã bị HUD ẩn; giữ `tour-dismiss-timeout/`, `tour-dismiss-timeout.log`/`.json` và bản adapter đúng thời điểm đó. Lượt cuối dùng nút Làm sau đang thấy trong card Cư dân mới, không force click nút ẩn hoặc đổi style. `entry-ui.json` ghi selector và trạng thái trước/sau.

Tour có 3 requestfailed, tất cả net::ERR_ABORTED ở `/assets_lite/npc4_P1_l0_f0.glb`, `/assets_lite/npc4_P4_l0_f0.glb`, `/assets_lite/npc4_P2_l0_f0.glb`; không có HTTP≥400 hoặc console/pageerror. Giữ log abort và assetFetch cuối trong session.json, không đổi abort thành lỗi404 hoặc suy bỏ qua hoàn toàn tải tài nguyên.

### Kiểm tải/compile và nguồn

| Boot | r | Tier | Ảnh | Complete | Compile sạch | Pageerror | Console error | assets.js GLB lần cuối lỗi | HTTP GLB/JS lỗi (URL riêng) |
|---|---:|---:|---:|---|---|---:|---:|---:|---:|
| base-t1 | 160 | T1 | 48 | True | True | 0 | 0 | 0 | 0 |
| noise-t1 | 160 | T1 | 48 | True | True | 0 | 0 | 0 | 0 |
| candidate-t1 | 186 | T1 | 48 | True | True | 0 | 0 | 0 | 0 |
| base-t3 | 160 | T3 | 48 | True | True | 0 | 56 | 1 | 1 |
| noise-t3 | 160 | T3 | 48 | True | True | 0 | 58 | 1 | 1 |
| candidate-t3 | 186 | T3 | 48 | True | True | 0 | 62 | 1 | 1 |
| phone-base | 160 | T1 | 1 | True | True | 0 | 0 | 0 | 0 |
| phone-merged | 186 | T1 | 1 | True | True | 0 | 0 | 0 | 0 |

**Coverage tài nguyên là giới hạn riêng, không bị xóa bởi compileClean hoặc PASS của comparator.** `assetFetchLog` ghi worker và fetch fallback của assets.js, không phủ mọi loader/tài nguyên. Ba boot T3 đều có1lỗi cuối bodyN1 trong log này (HTTP404), khớp bảng; không có căn cứ gọi chúng là0lỗi. Dù log assets.js có0lỗi cũng phải kiểm HTTP ở mọi đường tải. Full HTTP được kiểm riêng: ở T3 có thiếu bodyN1/horizon và audio do hộp chỉ cấp lite. Không dựng hoặc alias đoán tệp thiếu; các ảnh T3 đo scene có fallback này, không phải chứng nhận scene full có đủ asset. Các URL/status dưới đây được giữ nguyên cùng số lần mỗi boot:

- base-t3: `/assets/audio/ambience/ambience-street.ogg` HTTP404 ×34; `/assets/audio/sfx/sfx-impact-car.ogg` HTTP404 ×1; `/assets/audio/voice/hp_voice_069.ogg` HTTP404 ×2; `/assets/audio/voice/hp_voice_070.ogg` HTTP404 ×6; `/assets/audio/voice/hp_voice_073.ogg` HTTP404 ×2; `/assets/audio/voice/hp_voice_074.ogg` HTTP404 ×8; `/assets/horizon/land.png` HTTP404 ×3; `/assets/n2s/N1_body_male.glb` HTTP404 ×1.
- noise-t3: `/assets/audio/ambience/ambience-street.ogg` HTTP404 ×36; `/assets/audio/sfx/sfx-impact-car.ogg` HTTP404 ×1; `/assets/audio/voice/hp_voice_069.ogg` HTTP404 ×6; `/assets/audio/voice/hp_voice_070.ogg` HTTP404 ×4; `/assets/audio/voice/hp_voice_073.ogg` HTTP404 ×2; `/assets/audio/voice/hp_voice_074.ogg` HTTP404 ×6; `/assets/horizon/land.png` HTTP404 ×3; `/assets/n2s/N1_body_male.glb` HTTP404 ×1.
- candidate-t3: `/assets/audio/ambience/ambience-street.ogg` HTTP404 ×34; `/assets/audio/sfx/sfx-impact-car.ogg` HTTP404 ×1; `/assets/audio/voice/hp_voice_069.ogg` HTTP404 ×12; `/assets/audio/voice/hp_voice_070.ogg` HTTP404 ×2; `/assets/audio/voice/hp_voice_073.ogg` HTTP404 ×4; `/assets/audio/voice/hp_voice_074.ogg` HTTP404 ×6; `/assets/horizon/land.png` HTTP404 ×3; `/assets/n2s/N1_body_male.glb` HTTP404 ×1.

Manifest mới `docs/gfx/X0aF_measurements.json` chứa nguồn/hashes, provenance r160,24camera, seed/tier/giờ,96hàng raw/noise, mọi boot, phone/diag/tour/chess và các giới hạn. **Không sửa `docs/gfx/X0a_migration.json`** hoặc file của X0d/X0e/XB3. Manifest đo chỉ ghi kết quả; không đánh dấu một migration/API mới. `artifacts-sha256.json` ngoài repo lập chỉ mục SHA-256/bytes toàn bộ chứng cứ; JSON lớn được gzip nếu cần. Tool-session orchestration trả143 sau khi stage compare/report/task2/phone đều đã ghi exit riêng; `orchestration-session.json` giữ output và giới hạn chưa biết nguyên nhân. Không dùng wrapper exit để ghi đè exit thực từng boot/tool.

Source fence xác nhận runtime/API/hook/test/vendor/QA không đổi so input; khác biệt repo chỉ là report này, manifest đo mới và ghi chú append KNOWLEDGE §8e. Không nới assert, không sửa cặp ΔE trượt, không cài gói, không push. Ghi chú mới nêu sai lầm coi stable streaming/timefreeze là đã khóa camera: full noise T1 phát hiện Y camera cam_high_lake khác nhau; giữ nguyên các cặp lỗi điều kiện, không quy cho shader.

### Kết luận lần bổ sung

Đã thu đủ **96/96 cặp CPU so r160 tái dựng**, cùng đủ **48 cặp noise T1 (46 đạt) và48 cặp noise T3 (47 đạt)**; gate CPU đạt **92/96**. Mọi raw outlier được gọi tên ở việc1, không sửa hoặc gộp trung bình. Phone có đủ cặp844×390/21:00; diag và tour đã chạy và được ghi đúng exit/ảnh. Chess chạy riêng hai cây đều11/11, lỗi elapsed cũ/flaky chưa tái hiện. Note GPU thật T2/T3 đã có đủ24view/seed160 cho Claude trên host.

**Giữ PARTIAL**: không có ảnh r160 gốc/ancestor độc lập để xác nhận phép đối chứng gốc; 3 raw outlier,4 gateFAIL do camera và diag thiếu herokit keep vẫn giữ nguyên. Tour đủ ảnh nhưng6góc không rõ địa danh, chưa đạt visual toàn bộ. CPU/lite không thay cho real-GPU absolutes. Không sửa lại trạng thái hoặc số đếm của whole-suite lịch sử.

### Theo dõi X0aFFUFU (05/11/2026)

Diag exit1 vì thiếu committed `audit/herokit_keep_v1.json` là **lỗi nền có sẵn trước X0aF**, đã ghi ở baseline trong `docs/X0a_REPORT.md` và `docs/gfx/X0a_HANDOFF.md`; vẫn giữ exit1. Sáu tour view id chưa rõ là **market, port, thcsnq, thcstp, rap78, bvviettiep**. Không dùng các góc đó làm visual acceptance; chỉ re-aim nếu host dùng tour làm bằng chứng hình ảnh.

Lượt đo/QA tiếp theo được ghi riêng tại `docs/X0aFFUFU_REPORT.md`; `docs/gfx/X0aFFUFU_HANDOFF.md` và `tools/qa/gfx/x0a_pairs.mjs` chuẩn bị đo first parent X0a thật trên host dưới gpulock. Ma trận96cặp và phone trên đây vẫn là kết quả lịch sử protocolX0aF-2/r160 tái dựng, phone vẫn **raw-only** vì chưa có noise cùng protocol/ẩn NPC; không đổi số hoặc gán lại PASS bằng ảnh của protocol mới.

X0aFFUFU đã đo noise mới cùng r186/r186: **4/4lake T1/T3×10h/21h và1/1phone844×390/NPCẩn đềuΔEmean/p95=0/0**, cùng camera/projection. Nguồn drift là gravity vẫn chạy khi perfstatic và camera nội suy; protocolQA mới khóa pose/projection, giữ số trước/sau. Đây là noise calibration CPU của protocolX0aFFUFU-3; real r160/GPU vẫn **NOT RUN**, không thay kết luận96cặp ở trên. Manifest mới: `docs/gfx/X0aFFUFU_measurements.json`.

STATUS: PARTIAL
