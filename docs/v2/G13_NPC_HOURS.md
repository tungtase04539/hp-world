# Giờ gặp và câu thoại của 80 NPC

Dùng bảng để chọn câu theo giờ game. Mỗi khoảng bắt đầu ở giờ mở và kết thúc ngay trước giờ đóng. Ví dụ, Tiến còn làm lúc 03h và hết ca lúc 04h. Sáu buổi trong đề G13a2 dòng 229 là sáng sớm 04–07 (`sang_som`), sáng 07–11 (`sang`), trưa 11–14 (`trua`), chiều 14–18 (`chieu`), tối 18–22 (`toi`) và đêm 22–04 (`dem`).

Cột giờ ghi các khối làm việc trong hồ sơ. Cột thoại ghi phần giao giữa buổi của câu và giờ NPC có mặt ở địa điểm phù hợp. Ghép ID nhân vật với hậu tố để tra bản thu, chẳng hạn `n30_thu` và `.d02` thành `n30_thu.d02`. Các câu mặc định là lời chào. Loại câu khác, thời tiết và mức quan hệ cần thiết ghi ngay cạnh ID.

## Mười người có hai buổi làm và một lời chào ở nhà

Cả hai buổi làm đều có thoại. Buổi thứ ba cần `ctx.place=home` và ít nhất một giờ NPC đang thức ở nhà ngoài ca. Bà Sen và Cô Đào ăn ở nhà lúc 11–12 rồi ngủ, nên lời chào trưa của họ chỉ có cửa sổ một giờ trong lịch.

| Dòng GDD §9.5 | Nhân vật | Mở–đóng | Câu trong ca | Câu ngoài ca ở nhà |
|---:|---|---|---|---|
| 395 | Thu · `n30_thu` | 15–20 | Chiều 15–18 `.d01`, `.d04`<br>Tối 18–20 `.d02` | Sáng 07–11 `n30_thu.d03` |
| 399 | Tiến · `n34_tien` | 18–04 | Tối 18–22 `.d01`, `.d04`<br>Đêm 22–04 `.d02` | Chiều 14–17 `n34_tien.d03` |
| 403 | Ngọc · `n38_ngoc` | 15–20 | Chiều 15–18 `.d01`, `.d04`<br>Tối 18–20 `.d02` | Sáng 07–11 `n38_ngoc.d03` |
| 412 | Kiên · `n47_kien` | 16–22 | Chiều 16–18 `.d01`<br>Tối 18–22 `.d02` | Sáng 07–11 `n47_kien.d03` |
| 413 | Cô Oanh · `n48_co_oanh` | 05–11 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02` | Chiều 14–18 `n48_co_oanh.d03` |
| 425 | Sang · `n60_sang` | 22–06 | Đêm 22–04 `.d01`<br>Sáng sớm 04–06 `.d02` | Chiều 14–18 `n60_sang.d03` |
| 433 | Hùng · `n68_hung` | 15–22 | Chiều 15–18 `.d02`, `.d04`<br>Tối 18–22 `.d03` | Sáng 07–11 `n68_hung.d01` (Thân trở lên) |
| 434 | Bà Sen · `n69_ba_sen` | 04–09 | Sáng sớm 04–07 `.d01`, `.d04`<br>Sáng 07–09 `.d02` | Trưa 11–12 `n69_ba_sen.d03` (Thân trở lên) |
| 435 | Cụ Thịnh · `n70_cu_thinh` | 05–07, 16–18 | Sáng sớm 05–07 `.d01`, `.d04`<br>Chiều 16–18 `.d02` | Trưa 11–14 `n70_cu_thinh.d03` (Thân trở lên) |
| 440 | Cô Đào · `n75_co_dao` | 04–09 | Sáng sớm 04–07 `.d01`, `.d04`<br>Sáng 07–09 `.d02` | Trưa 11–12 `n75_co_dao.d03` (Thân trở lên) |

## Bảy mươi người có ít nhất ba buổi thoại trong ca

GDD dòng 411, 417 và 419 ghi lần lượt `0–24`, `0–24 theo ca` và `theo ca`. G13a2 dòng 424–427 cho ba NPC này lịch cá nhân từ tám giờ làm trở lên. Cột mở–đóng ghi ca của Chị Huệ, Bác Bảy và Chị Trang. Ông Bổn làm việc tại nhà ở cả hai ca. Khoa học ở trường từ 07–15 và làm việc tại nhà từ 15–23.

| Dòng GDD §9.5 | Nhân vật | Mở–đóng | Câu trong ca |
|---:|---|---|---|
| 366 | Linh · `n01_linh` | 07–21 | Sáng 07–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–21 `.d04` |
| 367 | Chị Thảo · `n02_chi_thao` | 06–20 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 368 | Bác Trực · `n03_bac_truc` | 08–20 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 369 | Chị Mai · `n04_chi_mai` | 17–23 | Chiều 17–18 `.d01`, `.d17` (thời tiết, nắng)<br>Tối 18–22 `.d02`, `.d03`<br>Đêm 22–23 `.d04` |
| 370 | Cô Ba · `n05_co_ba` | 05–14 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`, `.d03`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d04` |
| 371 | Anh Phúc · `n06_anh_phuc` | 08–22 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 372 | Bác Toàn · `n07_bac_toan` | 06–22 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`, `.d17` (thời tiết, nắng)<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 373 | Minh · `n08_minh` | 07–22 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`, `.d17` (thời tiết, nắng)<br>Tối 18–22 `.d04` |
| 374 | Cô Nụ · `n09_co_nu` | 05–13 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`, `.d03`, `.d17` (thời tiết, nắng)<br>Trưa 11–13 `.d04` |
| 375 | Bác Tư · `n10_bac_tu` | 06–20 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 376 | Bác Nghiêm · `n11_bac_nghiem` | 07–17 | Sáng 07–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–17 `.d03`, `.d04` |
| 377 | Chị Hồng · `n12_chi_hong` | 06–22 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`, `.d17` (thời tiết, nắng)<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 378 | Anh Quang · `n13_anh_quang` | 07–18 | Sáng 07–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`, `.d04` |
| 379 | Cô Diệu · `n14_co_dieu` | 08–17 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–17 `.d03`, `.d04` |
| 380 | Ông Sơn · `n15_ong_son` | 08–19 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–19 `.d04` |
| 381 | Hiếu · `n16_hieu` | 07–22 | Sáng 07–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 382 | Chị Lan · `n17_chi_lan` | 08–20 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 383 | Chú Tâm · `n18_chu_tam` | 05–22 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`, `.d17` (thời tiết, nắng)<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 384 | Vy · `n19_vy` | 07–19 | Sáng 07–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–19 `.d04` |
| 385 | Bà Quỳnh · `n20_ba_quynh` | 08–20 | Sáng 08–11 `.d01`, `.d17` (thời tiết, nắng)<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 386 | Chị Yến · `n21_chi_yen` | 06–23 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |
| 387 | Chú Lộc · `n22_chu_loc` | 04–10, 16–21 | Sáng sớm 04–07 `.d01`<br>Sáng 07–10 `.d02`<br>Chiều 16–18 `.d03`<br>Tối 18–21 `.d04` |
| 388 | Cô Thoa · `n23_co_thoa` | 05–17 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–17 `.d04` |
| 389 | Cô Ngân · `n24_co_ngan` | 04–14 | Sáng sớm 04–07 `.d01`<br>Sáng 07–11 `.d02`, `.d04`<br>Trưa 11–14 `.d03` |
| 390 | Bảo · `n25_bao` | 04–12 | Sáng sớm 04–07 `.d01`<br>Sáng 07–11 `.d02`, `.d04`<br>Trưa 11–12 `.d03` |
| 391 | Dì Hạnh · `n26_di_hanh` | 05–18 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 392 | Chú Dũng · `n27_chu_dung` | 06–20 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 393 | Chị Nga · `n28_chi_nga` | 15–23 | Chiều 15–18 `.d01`, `.d04`<br>Tối 18–22 `.d02`<br>Đêm 22–23 `.d03` |
| 394 | Ông Mùi · `n29_ong_mui` | 07–11, 15–19 | Sáng 07–11 `.d01`, `.d04`<br>Chiều 15–18 `.d02`<br>Tối 18–19 `.d03` |
| 396 | Bác Hải · `n31_bac_hai` | 05–20 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 397 | Anh Cường · `n32_anh_cuong` | 06–18 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 398 | Cô Hoà · `n33_co_hoa` | 06–16 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–16 `.d04` |
| 400 | Bà Liễu · `n35_ba_lieu` | 05–14 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`, `.d04`<br>Trưa 11–14 `.d03` |
| 401 | Chú Phong · `n36_chu_phong` | 07–17 | Sáng 07–11 `.d01`, `.d04`<br>Trưa 11–14 `.d02`<br>Chiều 14–17 `.d03` |
| 402 | Ông Khải · `n37_ong_khai` | 06–18 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 404 | Chú Thọ · `n39_chu_tho` | 05–14 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`, `.d04`<br>Trưa 11–14 `.d03` |
| 405 | Bà Năm · `n40_ba_nam` | 06–17 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–17 `.d04` |
| 406 | Cô Mận · `n41_co_man` | 05–14 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03` |
| 407 | Anh Hiền · `n42_anh_hien` | 06–22 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Chiều 14–18 `.d03` |
| 408 | Chị Bình · `n43_chi_binh` | 06–22 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Tối 18–22 `.d03` |
| 409 | Chú Lâm · `n44_chu_lam` | 05–22 | Sáng sớm 05–07 `.d01`<br>Sáng 07–11 `.d02`<br>Tối 18–22 `.d03` |
| 410 | Anh Đạt · `n45_anh_dat` | 18–06 | Tối 18–22 `.d01`<br>Đêm 22–04 `.d02`<br>Sáng sớm 04–06 `.d03` |
| 411 | Chị Huệ · `n46_chi_hue` | 08–16 | Sáng 08–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–16 `.d03` |
| 414 | Ông Luận · `n49_ong_luan` | 07–18 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03` |
| 415 | Xuân · `n50_xuan` | 06–10, 16–20 | Sáng sớm 06–07 `.d01`<br>Chiều 16–18 `.d02`<br>Tối 18–20 `.d03` |
| 416 | Chú Thắng · `n51_chu_thang` | 06–14, 14–22 | Sáng sớm 06–07 `.d01`<br>Trưa 11–14 `.d02`<br>Tối 18–22 `.d03` |
| 417 | Bác Bảy · `n52_bac_bay` | 06–14 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03` |
| 418 | Anh Mạnh · `n53_anh_manh` | 06–22 | Sáng sớm 06–07 `.d01`<br>Trưa 11–14 `.d02`<br>Tối 18–22 `.d03` |
| 419 | Chị Trang · `n54_chi_trang` | 06–14 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03` |
| 420 | Anh Vinh · `n55_anh_vinh` | 07–17 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–17 `.d03` |
| 421 | Chị Duyên · `n56_chi_duyen` | 05–21 | Sáng sớm 05–07 `.d01`<br>Trưa 11–14 `.d02`<br>Tối 18–21 `.d03` |
| 422 | Tùng · `n57_tung` | 06–22 | Sáng sớm 06–07 `.d01`<br>Trưa 11–14 `.d02`<br>Tối 18–22 `.d03` |
| 423 | Cô Bích · `n58_co_bich` | 06–22 | Sáng sớm 06–07 `.d01`<br>Trưa 11–14 `.d02`<br>Tối 18–22 `.d03` |
| 424 | Ông Long · `n59_ong_long` | 05–09, 16–19 | Sáng sớm 05–07 `.d01`<br>Sáng 07–09 `.d02`<br>Chiều 16–18 `.d03` |
| 426 | Cô Kim · `n61_co_kim` | 09–21 | Sáng 09–11 `.d01`, `.d27` (trò chuyện)<br>Trưa 11–14 `.d02`, `.d07` (tin phố)<br>Chiều 14–18 `.d03`, `.d09` (tin phố), `.d30` (trò chuyện)<br>Tối 18–21 `.d04`, `.d06` (tạm biệt) |
| 427 | Ông Năm Đình · `n62_ong_nam_dinh` | 06–18 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Chiều 14–18 `.d04` |
| 428 | Hà · `n63_ha` | 08–18 | Sáng 08–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`, `.d04` |
| 429 | Bác Bằng · `n64_bac_bang` | 06–22 | Sáng sớm 06–07 `.d01`<br>Sáng 07–11 `.d02`<br>Trưa 11–14 `.d03`<br>Tối 18–22 `.d04` |
| 430 | Mỹ · `n65_my` | 05–08, 16–19 | Sáng sớm 05–07 `.d01`<br>Sáng 07–08 `.d02`<br>Chiều 16–18 `.d03`<br>Tối 18–19 `.d04` |
| 431 | Anh Quốc · `n66_anh_quoc` | 07–19 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–19 `.d04` |
| 432 | Chị Trà · `n67_chi_tra` | 06–07, 17–21 | Sáng sớm 06–07 `.d01`<br>Chiều 17–18 `.d02`<br>Tối 18–21 `.d03`, `.d04` |
| 436 | Chị Phương · `n71_chi_phuong` | 10–14, 17–21 | Sáng 10–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 17–18 `.d03`<br>Tối 18–21 `.d04` |
| 437 | Hoàng · `n72_hoang` | 18–06 | Tối 18–22 `.d01`, `.d04`<br>Đêm 22–04 `.d02`<br>Sáng sớm 04–06 `.d03` |
| 438 | Ông Trung · `n73_ong_trung` | 07–20 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 439 | Hậu · `n74_hau` | 07–19 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–19 `.d04` |
| 441 | Khang · `n76_khang` | 05–08, 17–20 | Sáng sớm 05–07 `.d01`<br>Sáng 07–08 `.d02`<br>Chiều 17–18 `.d03`<br>Tối 18–20 `.d04` |
| 442 | Chị Loan · `n77_chi_loan` | 09–21 | Sáng 09–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–21 `.d04` |
| 443 | Trí · `n78_tri` | 07–20 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–20 `.d04` |
| 444 | Ông Bổn · `n79_ong_bon` | 06–10, 15–18 | Sáng sớm 06–07 `.d01`<br>Sáng 07–10 `.d02`<br>Chiều 15–18 `.d03`, `.d04` |
| 445 | Khoa · `n80_khoa` | 07–15, 15–23 | Sáng 07–11 `.d01`<br>Trưa 11–14 `.d02`<br>Chiều 14–18 `.d03`<br>Tối 18–22 `.d04` |

## Tên hiển thị và phụ đề

`name.vi` theo GDD §9.5, gồm cả cách xưng hô. `name.en` giữ nguyên chính tả tên Việt, kể cả tên ghép như Năm Đình và cách xưng hô đã biên tập như Uncle Lộc. Ở n21, người chơi đọc **Chị Yến** trong tiếng Việt và **Yến** trong tiếng Anh. Chữ ế chiếm 1/3 số chữ của Yến. Áp ngưỡng 15% cho tên này sẽ báo sai.

Dòng 167 trong báo cáo G13a2 ghi 13 tên hiển thị cần đối chiếu riêng. Đó là n21 Yến, n24 Ngân, n25 Bảo, n26 Hạnh, n29 Mùi, n31 Hải, n32 Cường, n33 Hoà, n34 Tiến, n35 Liễu, n37 Khải, n38 Ngọc và n40 Năm. Quy tắc cho phụ đề của mỗi câu thu giọng yêu cầu EN khác VI, có ít nhất hai chữ cái và tối đa 15% chữ mang dấu Việt. Quy tắc tên riêng nằm ở `content/v2/npc/_schema.json`, trường `name`, và đề G13a2 dòng 471.

## Phạm vi đối chiếu

Bảng dùng lịch và ID thoại trong 80 tệp `content/v2/npc/n??_*.json`, đối chiếu GDD §9.2, §9.4, §9.5 và đề G13a2 dòng 438–442. Bản GDD đi cùng kho ở `tests/fixtures/nx20/g5a/GDD.md.gz`. Khi tính giờ ở quầy, hoạt động phải là `work`. Tag `work` theo nơi làm thực tế của NPC, tag `street` cần địa điểm loại `street`. Giờ đi đường và giờ ngủ không tạo cửa sổ thoại ở nhà.

## Khác biệt với bộ chọn thoại G12

Bộ chọn G12 chuyển sang sáng lúc 06h và sang chiều lúc 13h. Nếu lọc cùng các câu bằng giờ G12, 11 hồ sơ trong nhóm 70 chỉ còn hai buổi thoại trong ca. Các ID kèm dòng GDD §9.5 là `n42_anh_hien` (407), `n43_chi_binh` (408), `n50_xuan` (415), `n51_chu_thang` (416), `n52_bac_bay` (417), `n53_anh_manh` (418), `n54_chi_trang` (419), `n57_tung` (422), `n58_co_bich` (423), `n67_chi_tra` (432), `n79_ong_bon` (444).

Luồng chào hiện chưa truyền `place`, nên mười câu có điều kiện `home` đều bị loại khỏi lượt chọn. Ví dụ, lúc 15h với cùng lượt chọn đầu tiên, Tiến trả câu `n34_tien.d05`. Khi truyền `place=home`, bộ chọn trả đúng `n34_tien.d03`. Phép đối chiếu chạy trên bộ chọn chữ của game. Tham chiếu `js/npc_talk.js:58` và `js/npc80/index.js:66`.
