# PROMOD — phần trường phiên bản 2

Base `62abb0fe66eaec19bb3ef9f0f0dde450ec7e9f24`, nhánh `mac/PROMOD`, ngày 19/11/2026. Đã bàn giao **16:06:32 +07**, khoảng 16 phút sau khi bắt đầu:

- `PROMO_SHARED/schoolA_master_v2.mp4` + JSON: **2160×2880, 60 fps, H.264 High CRF12, yuv420p, 1.200 frame / 20,000 s**.
- `PROMO_SHARED/schoolA_C1_master_v2.mp4` + JSON: cùng chuẩn, **180 frame / 3,000 s**. Không âm thanh; PROMOC ghép phim chung.
- `PROMO_SHARED/stills_D/`: sáu ảnh kiểm biển tên ngày/đêm; **6 PNG native mỗi cảnh f01/f02/f05/f06b/C1**, contact sheet và sidecar. Biển tên được đưa lên lúc 15:57:34; các mẫu sân lúc 15:59:03 trước master, cập nhật mẫu cuối lúc 16:05:07. Dòng `PROMOD SCHOOL V2 READY` đã ghi trong `PROMOD_NOTE.txt`.

## Thay đổi và xem lại

Áp dụng nguyên bản `gatesign.patch`; chốt **day=0.42 / night=0.30**. Biển chính sáng ngà, chữ đỏ sâu, đọc rõ trên băng rôn xanh; không thấy bloom ở biển. Cổng phụ có dải tên hẹp theo hình học hiện có. Frame200 trên đường máy đã vào sân nên không còn thấy biển chính; vẫn bàn giao đúng ảnh yêu cầu. Quay trên **packaged dist**, commit sản phẩm `cf11eb83252a3736d0ebc2f55fabe5d22fb11108`. Lệnh deploy dry-run với Wrangler=false dừng trước build; dùng trực tiếp `build_pages.mjs`, không đăng nhập/deploy.

**128 người** qua fixture production-mode PGlite memory, WebSocket và API identity/look thật; tất cả tên hư cấu qua chính sách game. Giữ 64 người đầu, thêm 64, cân đối nam/nữ và trang phục. Hàng sâu, cụm đón cổng, nhóm hai bên sân; **10 người đi**, chỉ **12 nhãn gần**, tránh chồng nhau/phông. Nâng AOI fixture và trần capture lên140, bán kính rig400m; không thay trần multiplayer phát hành. f05 thêm bốn người đi phía sau, camera/clock giữ nguyên. f04 và f06 giữ nguồn đã duyệt; nền kín bảng/phông, không cần thêm người.

V1 nội bộ: ảnh sân đủ đông nhưng phát hiện bảy người đổi sang hình thế thân khi kết thúc vẫy tay. Đã sửa riêng response capture để giữ rig trong đoạn hồi động tác; quay lại f01/f06b/C1 và kiểm `n1 == drawn == 128` **từng frame**. V2 cuối: reveal có18 silhouette cao ít nhất12% khung, 12 nhãn đọc được; C1 giữ đủ128 rig đến frame cuối. Cùng browser/rig/clock xuyên1199→1200, chênh đồng hồ **16,6666667 ms**, night=0 hai phía. Đường máy, clock và timeline JSON trùng base. Bản xem810×1080/60fps/CRF16 và nhận xét ở `owner/` trong evidence.

**Drum pending:** không có `drum.patch`/`drum.READY` khi hoàn tất các master nguồn lúc16:04:29. Giữ f03 theo chỉ thị không chờ. Lỗi gậy chưa chạm đúng tâm của bản cũ vẫn còn. f03/f04/f06, tổng **450 frame**, trùng hash ảnh giải mã và hash packet nén với nguồn V1. Hai phiên độc lập chụp cùng frame60 của f02 lệch nhẹ (**PSNR58,383dB**); chỉ chia nguyên cảnh, không nối hai range độc lập trong một cảnh. Không đổi hướng mỹ thuật ngoài yêu cầu chủ sở hữu; không làm thêm phiên bản để xin chọn.

## Kiểm chứng

TIER3, Metal Apple M5 Ultra, MSAA4x, canvas2160×2880, weather clear, HUD ẩn, `aq=0&dynres=off`; sidecar ghi tier/GPU/canvas/quality. Hai master qua ffprobe, kiểm từng PTS đúng `i/60`, giải mã hết không lỗi; các capture không page/clock error hoặc context loss. Đã soi ảnh native/contact mỗi cảnh, không khẳng định kiểm thủ công từng pixel của video.

```text
TEST_SELECT pass=87 fail=0 files=11 scope=promo1-plus-gatesign-one-file-at-a-time
TEST_SELECT_INFO base=62abb0fe66eaec19bb3ef9f0f0dde450ec7e9f24 changed=17 selected=789/2184 full=no
```

Chạy8 tệp `promo1_*.test.mjs`, test biển tên mới và2 oracle đi kèm patch qua API `runTests`/test-slot chính thức, từng tệp. Regression `promo1_school_v2.test.mjs` qua plain Node và preload; nạp dữ liệu/mã base bằng `PROMOD_BASE_REF` cho **5 fail / 1 pass**. Hai oracle qua plain và preload; `nqgate1` có kiểm canvas bằng Chrome headless dưới gpulock, đã chạy. Không có lỗi base/env. ESM syntax check bằng `node --input-type=module --check < file`, `git diff --check` qua; `js/main.js` vẫn1798 dòng. Không có Incidental.

Header yêu cầu CLI selector `--run`, nhưng phần đặc tả cụ thể cấm selector rộng53phút và chỉ cho tập promo. Đã chạy CLI chính thức ở chế độ preview với base ghim, timeout5400s; **không chạy CLI broad `--run` hay full suite**. Dòng TEST_SELECT trên cộng các kết quả API chính thức cho tập giới hạn, không phải kết quả toàn bộ tập selector. Hai oracle bổ sung vì chính patch giao kèm sửa chúng.

## Test oracles updated

Các thay đổi đã có trong `gatesign.patch`, theo quyết định15:55 và bước1 PROMOD:

- `tests/nq/nqgate1.test.mjs:126`: ba màu chữ `#2e5550/#7a3a4c/#2e5550` → `#1f4a45/#7a1a2a/#1f4a45`.
- `tests/nq/nqgate1.test.mjs:128`: màu khung `#2e5550` → `#1f4a45`, số khung vẫn2.
- `tests/nq/nqgate1fufu.test.mjs:59`: lọc mực tên `#7a3a4c` → `#7a1a2a`; giữ nguyên kiểm nguyên văn và font/dấu tiếng Việt.

## Xuất lại

Đo dưới **gpulock**,35 frame native của f02 với128 rig: **187,1ms/frame** (render+PNG, không phải FPS game). Dự trù khoảng0,2–0,3s/frame, thêm khởi động/encode; khoảng4–7phút với hai browser chia nguyên cảnh trên tải tương tự. C1 phải đi liền f06b trong cùng browser. Không có nhánh giảm còn110 người.

```sh
HPW_NO_DEPLOY=1 timeout 1800 node tools/build_pages.mjs \
  --project phocang --commit cf11eb83252a3736d0ebc2f55fabe5d22fb11108 --out E/dist
# Sao nguồn V1 đã duyệt trước khi ghép, không ghi đè nó.
timeout 60 cp /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/schoolA_master.mp4 E/base-schoolA_master.mp4
timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs \
  --build E/dist --size 2160x2880 --crf 12 --version v2-final \
  --only f01_cong_mo,f02_chao_co,f05_tang_hoa,f06b_san_hoang_hon \
  --continue-rise /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/cityB_rise_provisional.json \
  --out E/master-final --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
timeout 1800 node tools/promo/school/replace_school.mjs \
  --source E/base-schoolA_master.mp4 --input E/master-final \
  --only f01_cong_mo,f02_chao_co,f05_tang_hoa,f06b_san_hoang_hon \
  --version PROMOD-v2 --out E/owner/schoolA_master_v2.mp4
```

C1 nguồn là `E/master-final/f07_vuon_len.mp4`; thêm `--samples --measure --only f02_chao_co` vào lệnh capture để đo35 frame. Thêm `--gatesign-stills --only f01_cong_mo` để kiểm hai cổng. Để chạy hai Chrome, chia danh sách `--only` vào hai thư mục, luôn giữ f06b+C1 cùng lượt; gom MP4/JSON về một thư mục trước remux.

SHA-256 master trường: `2e3fd0e3b3e6bde2a52300100cd475de7e1bc34884800ac09494f5ad1ba6059f`.
SHA-256 C1: `4e4241c245f0a18e06e7267a928edb82114dea2ef2d18816d02997f5a39f1cd3`.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/PROMOD/`; báo cáo này đồng nhất với `E/PROMOD_REPORT.md` và bản tại jobs-out. Không push/deploy/release, không Docker/production, không child agents; không commit ảnh/video/E. Commit cuối ghi trong `COMMIT.txt` của evidence.

STATUS: GO
