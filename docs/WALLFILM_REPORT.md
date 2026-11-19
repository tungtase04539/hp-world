# WALLFILM — tường phòng thang và film_v3h

**Đã giao film_v3h, nền v3g: 3.060 khung / 51,000 giây / 60 fps.** Chỉ thay khung 450–599; 2.910 packet hình còn lại giống hệt v3g. F03 kín, giữ nguyên camera, ánh sáng, nhịp và dữ liệu chuyển động của cả 150 khung DRUM3.

Bắt đầu 20:14:09; ảnh đối chiếu đầu 20:21:11, patch + `wall.READY` đầu 20:21:54; `WALL FILM V3H READY` lúc **20:34:00 +07, 19/11/2026**. Base ghim `9d135adb5322d47ea0ebef9660dc52c97fddb9de`; không rebase/push/deploy.

## Bàn giao

Tại `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`:

- `wall.patch` chỉ chứa `js/lm`; `wall.READY` ghi sau patch. Game commit `797d508b3b0f71b7dc971f629cd9be7023977c77`; patch kiểm thử riêng ở `jobs-out/WALLFILM/wall-tests.patch`.
- `film_v3h_master_2160x2880.mp4` (737.427.937 byte), `film_v3h_master_2160x2880_female.mp4` (739.099.345 byte), `film_v3h_1080x1440_female.mp4` (92.659.257 byte), `film_v3h_web_810x1080.mp4` (**12.998.722 byte < 14 MB**).
- `film_v3h_poster.jpg`, `film_v3h_contact.png/.jpg`, `film_v3h.json`; âm thanh đúng `audio/mix_female_v2.wav`.
- `stills_E/f03_wall_before_after.jpg`, `wall_S9_views.jpg`; sáu PNG native `f03_wall_00000/00030/00060/00090/00120/00149.png` và sidecar từng ảnh.

Nháp v1/v2/v3 đều 810×1080, 150 khung, 60 fps, H.264 CRF16, kèm contact/nhận xét trong `E/owner/`. Bản sao bằng chứng nằm ở `jobs-out/WALLFILM/`.

## Nguyên nhân và kiểm từng mặt

Khe trông như mất vách sau thực ra nhìn ra ngoài qua **hai vách bên không được dựng**. Vách sau/trần đã có; không gán sai chúng là mặt thiếu. S2/S8 còn soffit và cổ bậc quay ngược; mặt trong vách cửa hiên bị cull. Dựng masonry theo frame/biên phòng thang, vàng cùng vật liệu host, chân/phào trắng; đóng cạnh bậc, nối trần và mặt trong cửa đúng reveal từng TIER. Giữ hai cửa hiên và lối xuyên S2; không thêm cửa sổ giả vào vách giáp phòng. Cửa chớp lớp phía bên ngoài phòng thang vẫn tồn tại, nay bị vách thật che đúng góc nhìn.

Mỗi ô dưới có ảnh TRƯỚC | SAU tại `stills_E/wall_<S2|S8|S9>_<mặt>_crop_before_after.jpg`:

| Mặt / hậu tố ảnh | S2, S8, S9 trên base → sau |
| --- | --- |
| Sau — `back` | Đã có; nối lại chân/phào, đủ chiều cao hai tầng; tia lọt 0 → 0 |
| Trái — `left` | Thiếu; số tia T3 lọt 849 / 861 / 865 → 0 |
| Phải — `right` | Thiếu; 729 / 694 / 691 → 0 |
| Chân vách — `plinth` | Thiếu cùng hai vách bên; 92 / 108 / 103 → 0 |
| Mặt trong cửa hiên — `front-return` | Thiếu; 141 / 137 / 138 → 0 |
| Gầm thang/chiếu nghỉ — `soffit` | S2/S8 ngược hướng: 22 / 21 tia lọt → 0; S9 đã đúng; đóng thêm cạnh bậc |
| Trần — `ceiling` | Đã có; nối kín biên phòng, 0 → 0 |

Harness dùng tam giác phát ra và culling thật, 37 điểm mắt/phòng: sân, từng bậc, chiếu nghỉ, hiên trên. Phân biệt cửa thật tại giao điểm mặt đứng. **16.785 tia/TIER; T0/T1/T2/T3 đều 0 lọt**. Base T1/T3: 6.035 / 5.451 tia lọt; test mới đỏ 5/6, sau xanh 6/6 cả plain và preload. Ba phần tử `kind=stair` của plan đều được bao kín; các bậc ngoài trời giữ tính chất ngoài trời.

Toàn bộ solids/colliders/terraces/surfaces/stairs trùng base ở cả bốn TIER, SHA256 `338bf27efc46d3f7da9eb8a544f4917ebdef2800453f7397b79c3c66f506da12`. Không đổi dữ liệu NQCOLLIDE3/7/8. Tam giác campus T0/T1/T2/T3: **9.790 / 9.844 / 21.099 / 24.587**, tăng **997 / 997 / 1.002 / 1.002**; vẫn 6 call.

## Các phiên bản và nghiệm thu

V1 đóng khe f03 và giao sớm; góc thang còn AO đậm. V2 kiểm native, đối chiếu toàn bộ động tác; ảnh S8 phát hiện cổ bậc hở và audit mở rộng tìm mặt trong cửa hiên. V3 sửa hai điểm này, kiểm cả TIER thấp, quay lại và ghép v3g. Overlap khung 60 giữa hai browser PSNR 83,802623 dB, chưa đồng nhất từng pixel: giữ cả cảnh trong một browser.

Quay trên **packaged `E/dist-final`, bb2fcb7b6**, không quay source. Toàn bộ buffer T3 trùng commit game cuối 797d508b3; khác biệt cuối chỉ là độ sâu mặt trong cửa ở T0/T1. TIER3, Metal Apple M5 Ultra, MSAA4, weather clear, dynres off, HUD gameplay ẩn, giữ nhãn tên đã duyệt. Sidecar có GPU/TIER/canvas. Sáu PNG native sạch; khung 0/60/120/149 không nhìn xuyên ra trời/nhà ngoài trường. Bóng góc/AO còn đậm, không đổi đèn để che lỗi.

Giải mã đủ 3.060 khung: 0 đen, 0 trùng; PTS = i/60. Audio dài 51 giây; so WAV tại 2/25/48 giây: lag 0 mẫu, tương quan ≥ 0,999659. Không kiểm âm bằng loa.

```text
TEST_SELECT pass=87 fail=0 files=12 ms=3573
ESM_STDIN_CHECK=8; js/main.js=1798 dòng, không đổi
```

Đã gọi CLI primer với `--base 9d135adb5 --run --files <promo1 files> --concurrency 1`, timeout 5.400 s. Nó mở rộng thành 89 test ngoài phạm vi; đã dừng đúng cây tiến trình của phiên sau khi kiểm ancestry/cwd. Theo lệnh cấm selector 53 phút, dùng API `runTests` cùng primer/lease, chỉ 12 tệp `tests/promo1_*.test.mjs`, từng tệp một. Không chạy full suite; không dùng kết quả lượt dở để nghiệm thu. Không sửa oracle ngoài phạm vi, không incidental; không có lỗi base/env trong phạm vi cuối.

## Các cảnh trường khác và giới hạn

Đã xem đầu/giữa/cuối f01 (0/149/299), f02 (300/374/449), f04 (600/674/749), f05 (750/824/899, thêm crop 810), f06 (900/974/1049), f06b (1050/1124/1199), f07 (1200/1289/1379); ảnh `E/owner/review_*.png`. Ngoài f05 không thấy khe xuyên khối nhà rõ ở các mẫu này.

**F05 vẫn có S9 cũ trong hậu cảnh**, thấy khe bên/nhà xám ở 750/810/824/899. Patch game sửa đúng quy tắc đó, nhưng clip hoa v3g giữ nguyên: base ghim không chứa toàn bộ lượt trao hoa mới, nên quay lại không còn là sửa rẻ chỉ bằng patch tường và có nguy cơ thay động tác đã duyệt. Film_v3h chỉ thay f03 như yêu cầu ghép chính; không tuyên bố mọi cảnh cũ đều đã quay lại. Ảnh kiểm nhìn ra qua cửa thật còn thấy mặt sau vòm hiên tổng thể bị cull; đây là phần arcade ngoài phòng thang, không xuất hiện trong khung f03 và chưa sửa.

## Xuất lại

Trong worktree này, dùng thư mục mới:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 900 node tools/deploy_pages.mjs --project phocang --commit 797d508b3b0f71b7dc971f629cd9be7023977c77 --dry-run --out E/reproduce-dist
TMPDIR=/Users/macstudio/hp-world-work/tmp/WALLFILM HPW_NO_DEPLOY=1 timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs --build E/reproduce-dist --out E/reproduce-native --only f03_trong --version WALLFILM-reproduce --size 2160x2880 --crf 12 --measure --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
timeout 1800 node tools/promo/school/compose_wallfilm.mjs --base v3g --shot E/reproduce-native/f03_trong.mp4 --out E/reproduce-film
timeout 900 node tools/promo/school/verify_final.mjs E/reproduce-film/film_v3h_master_2160x2880_female.mp4 E/reproduce-verify
```

Dry-run dựng xong nhưng trả 2 do Wrangler bị chặn bằng `/usr/bin/false`; kiểm `version.json`, không đăng nhập. Đo có gpulock **150 khung: 181,15 ms/khung render+PNG**; dự trù 0,18–0,25 s/khung, cộng boot/encode khoảng một phút cho f03; không phải FPS game. Compositor dùng IDR 450/600, `-auto_convert 0` giữ packet; chuẩn hóa offset segment với `-copyts -itsoffset` để tránh trừ thời gian hai lần. Công cụ thêm góc kiểm/crop, không đổi camera phim.

STATUS: GO
