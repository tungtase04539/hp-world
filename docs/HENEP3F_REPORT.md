# HENEP3F · Đồng hồ Bưu điện

Bản hình dọc dài 147,200 giây. Cả 24 nhịp có hình đều có cảnh tới mép dưới. Cú toàn ở f3941 có một Nhà hát Lớn, một quảng trường và nhiều chùm pháo phía trên mái. Hến cắn bánh ở f2687, ba kim chạm XII ở f3873 và quả pháo đầu tiên bung ở f3891. Các số khung trong báo cáo tính từ 0.

## Bản dựng

Nhánh `fix/HENEP3F` bắt đầu tại `432bb45f1819809dcbaa1fda86a3c39254cd3784`. Thành phố lấy từ `e575d408f2437135ca8c08ccea98d34ef5f4a406`. Máy quay dùng canvas 1080 × 1920, tier 3, Metal trên Apple M5 Ultra. Các lượt quay GPU chạy nối tiếp qua `mac_gpulock`.

Ở cận đồng hồ, mặt số nằm phía trên và tường tháp cùng vòm cửa tiếp xuống mép dưới. Ở phố và bàn cờ, vỉa hè, chân bàn, các quân cờ và mặt đường đi vào vùng đặt phụ đề. Ở quảng trường, vùng đó chứa thân người, chân và sân lát. Các khuôn mặt chính, động tác cắn bánh và mặt số nằm phía trên vùng phụ đề. Bảng ảnh có 24 hình dọc nguyên khung. Ảnh đối chiếu dùng đúng sáu cặp f56, f1317, f2922, f3941, f4070 và f4221.

Bản dựng dùng 26 lượt dựng trực tiếp từ thành phố và 16 lượt có Hến từ bản hình HENEP3 đã duyệt. Với các lượt có Hến, hình diễn và thời điểm của cậu đến từ đúng từng khung nguồn. Các cận dùng lại khẩu hình, tay và biểu cảm gốc. Các góc rộng ghép phần lộ thêm từ máy quay cùng phối cảnh. Hai cận ở nhịp 13 dùng mẫu trang phục của chính Hến ở f2810 để nối phần thân. Ở nhịp 22, ông được đặt gần Hến hơn, với lớp che khuất theo từng khung. Bốn đoạn hồi tưởng tái sử dụng lượt quay tương ứng. SHA-256 của bản diễn nguồn là `fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0`.

## Tệp bàn giao

| Tệp | Kích thước hình | Byte | SHA-256 |
| --- | --- | ---: | --- |
| `hen_tap3_picture_1080x1920.mp4` | 1080 × 1920 | 178.005.887 | `2b221638be61f9a3b417f66d15e7f3c8dccfb3dc1d78f34eeb91eda574f673c8` |
| `hen_tap3_contact.jpg` | 1424 × 1907 | 895.587 | `0a0dc5cd80d66c8ad812f9a729b91c713f82462c1b661253ed70c5eb0e203cee` |
| `before_after.jpg` | 1846 × 1234 | 753.482 | `8af7a25ce976ca2f68675d0657bbfbad881077af72fea268bfa4dd308bd23276` |

MP4 có một luồng hình H.264 High, BT.709, yuv420p 8 bit. `ffprobe` đếm 4.416 khung ở 30/1 fps. Tất cả PTS nằm đúng `512 × f` trên thang 15.360 Hz. Cả 46 bản ghi SEI của x264 đều ghi CRF 15,0. Mỗi ảnh trên contact sheet giữ trọn khung 9:16 ở 216 × 384. Mỗi nửa cặp trước/sau giữ trọn khung ở 288 × 512. So lại 36 ô JPEG với đúng khung MP4 thu nhỏ nguyên ảnh, PSNR độ sáng thấp nhất là 41,31 dB trên contact sheet và 42,78 dB trên ảnh trước/sau.

## Độ sáng của 30% dưới

Đo trực tiếp kênh Y′ 8 bit của cả hai MP4 trên mọi khung, mọi cột x = 0…1079 và mọi hàng y = 1344…1919. Mỗi khung đóng góp 622.080 mẫu. μ là trung bình, σ là độ lệch chuẩn tổng thể của toàn bộ mẫu trong nhịp. σ ngang là căn trung bình phương của độ lệch so với trung bình **từng hàng, từng khung**. Phép đo này giữ lại vân lát, bậc thềm, quần áo và đường phố kể cả khi nền cảnh tối. Nó cũng tách được dải chuyển sắc dọc có thể thay đổi độ sáng giữa các cú cắt.

| Nhịp | Khung đầu–cuối | μ trước | σ trước | μ sau | σ sau | σ ngang trước → sau |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0–244 | 50,30 | 4,98 | 128,41 | 26,21 | 0,18 → 10,46 |
| 2 | 245–376 | 41,36 | 3,10 | 104,81 | 5,24 | 0,18 → 5,15 |
| 3 | 377–678 | 48,38 | 7,36 | 111,43 | 33,02 | 0,17 → 27,48 |
| 4 | 679–931 | 50,45 | 10,46 | 141,54 | 36,13 | 0,19 → 21,97 |
| 5 | 932–1132 | 36,55 | 5,72 | 110,01 | 34,55 | 0,20 → 10,30 |
| 5b | 1133–1231 | 37,02 | 5,31 | 108,39 | 35,70 | 0,20 → 13,13 |
| 6 | 1232–1396 | 39,18 | 2,80 | 90,74 | 4,83 | 0,19 → 4,72 |
| 7 | 1397–1506 | 56,16 | 5,80 | 145,19 | 28,70 | 0,19 → 24,39 |
| 8 | 1507–1643 | 21,53 | 0,96 | 68,86 | 64,36 | 0,23 → 63,40 |
| 9 | 1644–1867 | 38,34 | 16,20 | 71,18 | 47,67 | 0,20 → 39,20 |
| 10 | 1868–2122 | 31,60 | 10,33 | 90,75 | 53,54 | 0,18 → 7,22 |
| 11 | 2123–2213 | 36,59 | 10,00 | 74,37 | 51,38 | 0,15 → 48,79 |
| 12 | 2214–2449 | 31,26 | 9,86 | 93,01 | 54,46 | 0,23 → 25,73 |
| 13 | 2450–2639 | 22,58 | 0,87 | 63,16 | 42,84 | 0,24 → 39,12 |
| 14 | 2640–2768 | 24,51 | 0,51 | 81,12 | 62,60 | 0,23 → 59,11 |
| 15 | 2769–2964 | 22,15 | 0,59 | 50,42 | 30,99 | 0,20 → 28,84 |
| 16 | 2965–3127 | 42,45 | 3,37 | 147,73 | 9,33 | 0,20 → 7,57 |
| 17 | 3128–3292 | 22,26 | 0,44 | 83,80 | 68,45 | 0,16 → 67,32 |
| 18 | 3293–3589 | 33,65 | 10,03 | 82,86 | 36,73 | 0,17 → 25,68 |
| 19 | 3590–3781 | 40,05 | 8,05 | 84,94 | 30,54 | 0,18 → 16,77 |
| 20 | 3782–3872 | 34,69 | 10,17 | 107,46 | 51,90 | 0,19 → 8,62 |
| 21 | 3873–4017 | 26,24 | 5,21 | 96,54 | 34,30 | 0,22 → 25,47 |
| 22 | 4018–4139 | 23,03 | 0,72 | 105,40 | 54,52 | 0,24 → 53,58 |
| 23 | 4140–4415 | 22,89 | 0,86 | 43,32 | 18,13 | 0,23 → 16,91 |

Mốc 24 ở f4416 có thời lượng 0 khung. Trong 24 nhịp có hình, σ ngang của bản trước nằm trong khoảng 0,15–0,24. Ở bản sửa, ngay cả khung có ít biến thiên ngang nhất, f511, vẫn đạt 4,22. Đã xem hình toàn khung của từng đoạn trong 46 đoạn dựng, gồm cả bốn đoạn hồi tưởng.

## Nhà hát, quảng trường và ánh pháo

Cú máy chúc xuống **29,21°**, lệch 3° so với trục chính diện. Phông thành phố dùng màu và độ sâu tại cùng tọa độ màn hình. Mỗi lượt ở quảng trường ghi được một mặt tiền `lmp_nhahat_nh_portrait` và một nền `lm_opera_square_paving`. Những đường pháo và ánh hắt dùng cùng vị trí, màu và tuổi của từng chùm. Màu hắt lên cả kiến trúc lẫn diễn viên. Ở f3954, thành phần xanh lam trên mặt tiền tăng 47,4 mức so với cùng góc khi tắt pháo.

Ở f3941, so với ảnh đối chứng cùng máy, cùng diễn viên, đã tắt pháo và đèn pháo, cửa sổ đo trên mặt tiền (x350, y830, 380 × 165) tăng RGB trung bình **(+46,8, +31,5, +26,5)**. Vùng đám đông (x158, y1145, 760 × 352) tăng **(+49,9, +29,1, +16,4)**. Trong phần trên mái (1080 × 830 pixel trên cùng), **43,7%** số pixel tăng ít nhất 22 mức ở một kênh. Các chùm vàng, xanh và hồng hiện đồng thời ở nửa trên khung.

Đã so cạnh ngang/dọc trên 91 ảnh của các cú có quần chúng, gồm đầu, giữa, cuối cú và các khung QA nằm trong những cú đó. Thử độ dịch 20–60% bề ngang ở ba hàng lân cận. Tương quan cạnh cao nhất của toàn bộ mẫu là 0,310. Trên ảnh f3941 là 0,029. Khi sao nửa trái f3941 sang nửa phải làm đối chứng, cùng bộ dò tìm đúng độ dịch nửa bề ngang với tương quan 1,000.

| Nhịp rộng | Ảnh đã đo | Tương quan cao nhất |
| --- | ---: | ---: |
| 9 | 6 | 0,058 |
| 12 | 3 | 0,044 |
| 15 | 7 | 0,060 |
| 18 | 12 | 0,255 |
| 21 | 4 | 0,056 |
| 23 | 10 | 0,310 |

## Đồng hồ, diễn xuất và chữ trong cảnh

| Kiểm tra | Kết quả trên bản bàn giao |
| --- | --- |
| Đồng hồ | Ba góc kim đều là 0° ở f3873. Trên MP4, trục kim giây đo được −6,15° ở f3872 và −0,15° ở cả f3873 lẫn f3874. Bề rộng mặt số trong các cảnh cận đạt ít nhất 54,99% bề ngang hình. |
| Bánh mì | Một đỉnh động tác ở f2687, cũng là khung đổi vết cắn. Điểm thấp nhất đo được trên đầu ngón cầm bánh là y1318, cao hơn mép phụ đề y1344 đúng 26 pixel. |
| Pháo đầu tiên | f3891 tương ứng 129,70 giây, sau mốc `sfx.midnight` đúng 18 khung (0,60 giây). |
| Mặt và sắc da | Kiểm mặt ông ở nhịp 7, Hến ở 8, 13, 17 và cả hai ở 22 trên toàn khoảng hình. Theo dõi vùng má, mắt kính và chân tóc của Hến qua 614 khung đối chiếu bản diễn gốc. Tương quan thấp nhất 0,989. Tâm má Hến nằm trong 22,0–56,6% chiều cao ảnh. Trong các mẫu má đo được của hai vai, R − B thấp nhất là 22. |
| Hướng nhìn và chân | `check_yaw --post` đạt 24/24 nhịp. Với các vai dựng lại, kiểm hướng đầu/ngực/hông và ma trận của cư dân theo từng khung. Với Hến, kiểm mã băm, khung gốc, hướng ảnh và kết quả yaw của bản diễn HENEP3. f2858 có 431/902 cư dân nhìn về Hến, f2964 có 902/902. Sai số đế lớn nhất ở diễn viên dựng lại là 3,89 × 10⁻⁹ m, ở quần chúng là 1,19 × 10⁻⁷ m. |
| Băng rôn và nhãn hiệu | Quét vùng đỏ trên đủ 4.416 khung của bản giao, thu được 9.174 vệt theo thời gian và 6.883 mẫu phân biệt. Đã xem 96 ô ưu tiên, bốn ô mỗi nhịp, cùng hình của 46 đoạn dựng. Các chi tiết có chữ đọc được ở cảnh kiểm gồm bảng địa điểm Bưu điện và biển loại hình “NGÂN HÀNG”. Các lớp băng rôn và biển quảng cáo bị loại khỏi máy quay. |

## Hồi quy

`test_select` chọn 74/2.340 tệp, chế độ chọn theo thay đổi. Qua các lượt kiểm theo môi trường hỗ trợ, tổng cộng 954 ca đạt, 6 ca lỗi và 8 ca tự bỏ qua. Bộ 14 tệp `promo1_*.test.mjs` đạt 94/94. Hai ca NXJc/NXJcc dùng Chrome headless qua khóa GPU, đạt 2/2. Sáu ca yaw ở tệp được selector bổ sung cũng đạt. Các ca vòng đời Linux chạy trong container `rev-henep3f-*` tạm của tác vụ. Nhóm SRVMAC đạt 28/28 sau khi cấp đúng thư mục fixture có quyền ghi. Ca I1e dọn tiến trình con đạt trên Linux, mười ca I1e còn lại đạt trên Mac với esbuild của worktree.

Cả sáu lỗi sau đều đã có trong báo cáo HENEP3 tại base `432bb45f1`. Tệp sản phẩm và các assertion tương ứng có cùng nội dung với base.

| Tệp | Ca lỗi | Kết quả trùng với base |
| --- | ---: | --- |
| `tests/nqo/nqoc_build.test.mjs` | 1 | `remoteSoleMatrices` chưa được định nghĩa trong NQOCFU. |
| `tests/pages/build_pages.test.mjs` | 1 | Tệp chân dung có 10.650 byte, fixture chờ 42.648 byte. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | 2 | Hai chế độ plain và preload cùng gặp sai biệt băm của bộ trường học. |
| `tests/pages/cifix76_rg4a_oracles.test.mjs` | 1 | Băm bằng chứng OPSQ khác giá trị đã ghim. |
| `tests/pages/rgclean3b_slice.test.mjs` | 1 | Băm `tools/build_pages.mjs` khác giá trị fixture đã ghim. |

## Tái lập bản hình

Chạy từ worktree có bản dựng HENEP3 và bốn tệp đầu vào đã ghi dưới đây. Các lệnh dựng chỉ dùng bản diễn Hến trong MP4 đã duyệt.

```sh
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --commit e575d408f2437135ca8c08ccea98d34ef5f4a406 --out E/live
native=dial,facade,rush,fastDial,late,cafe,slowDial,sip,penalty,ball,stopDial,goal,restart,establish,festival,count,spinDial,horn,mc,alarm,panicDial,syncDial,countdown,midnightDial,strike
hen=arrival,children,grand,scratch,trapped,bread,stepBite,turn,wave,realize,wait,smile,together,lane,watch,farewell
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_shoot.mjs --master --shots="$native"
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_shoot.mjs --master --set-plate --shots="$hen"
node mac-kit/mac_gpulock.mjs run --timeout-sec 7200 -- node tools/promo/hen/post_shoot.mjs --master --light-reference --shots=fireworks
node tools/promo/hen/post_conform.mjs --shots="$hen"
node tools/promo/hen/post_finish.mjs
node tools/promo/hen/post_luma.mjs --before
node tools/promo/hen/post_luma.mjs
node tools/promo/hen/post_performance.mjs
node tools/promo/hen/post_verify.mjs
node tools/promo/hen/check_yaw.mjs --post
node tools/promo/hen/post_square_review.mjs
node tools/promo/hen/audit_b.mjs --post-repair
```

| Đầu vào `promo/hen/ep3/` | SHA-256 đã đối chiếu |
| --- | --- |
| `timeline.json` | `cd9118d7fb3e90ea5edae3c82eddbfc0599264e093ae714da20c4d4b65389e40` |
| `mix.wav` | `d16bd15b4a42b8c873240ed6ab72d78fe9dca3df9bd7b44bbecb11a2f387a471` |
| `caps.ass` | `e0cbfcf8baece771d053fb8f6b495c7433914f539db5ad27bf466fa922798d69` |
| `lines.json` | `9ae633e4d760f9e36911ec9ee07dc820762208570af8e99a41a415ac268de678` |
