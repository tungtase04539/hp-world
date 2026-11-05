# X0aF — vòng sửa X0a (2026-11-05)

STATUS: PARTIAL — đã đo và sửa nguyên nhân lệch sáng; đang hoàn tất ma trận96cặp, test toàn bộ cây cuối và kiểm điện thoại/tour.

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
