# HENFILM3 · Còi tàu nói thật

Bản A dùng quyết định diễn xuất ngày 22/11 của chủ dự án. Ở 7 và 7b, Hến đứng sau mẹ, mắt hơi cúi về phía bà. Mẹ nhìn ra sông. Góc ngang của đầu so với hông giữ nguyên ở cả hai người suốt 168 khung của hai cảnh.

## Các động tác đã sửa

Đường dẫn trong bảng tính từ `tools/promo/hen/`. Số dòng ở cột trái tính trên base `09f825417`, cột phải ở bản giao. Những nhánh ghi “bản trước” dùng chung bộ diễn viên với bản A.

| Vị trí cũ và chuyển động | Vị trí mới và động tác trên hình |
| --- | --- |
| `handoff.mjs:5`, `hero.mjs:97`, `edition_a.mjs:36`, `cast.mjs:165` và `cast_a.mjs:101` · Vai `startled` phát `Look_Around_Dumbfounded` ở 7, 7b. Hông Hến đi qua 30,79° rồi 44,51° trong hai cảnh. | `handoff.mjs:5`, `edition_a.mjs:36`, `cast.mjs:171`, `cast.mjs:315`, `cast_a.mjs:119` · Bỏ vai và nhánh thời gian riêng. Giữ đúng giây 0,42 của `breath` ở cả hai góc máy, hướng mặt 3,07 rad, cúi 0,15 rad. |
| `cast.mjs:276` · Đôi bạn trên ghế đá cộng `0.07*sin(t+i)` vào góc đầu, biên độ toàn cảnh tới 8,27°. | `cast.mjs:283` · Mỗi người giữ một hướng về người đối diện. |
| `cast_a.mjs:55` · Ba bạn trên kè đảo đầu theo `0.22*sin(0.84*t+i)`. | `cast_a.mjs:63` · Nhìn vào nhóm. Tay phải vẫn cử động khi nói chuyện. |
| `cast_a.mjs:43`, `cast_a.mjs:47` · Ba em trên boong cùng lắc đầu theo `0.38*sin(0.62*t+i)`, thân còn xoay riêng so với thuyền. | `cast_a.mjs:51`, `cast_a.mjs:56` · Giữ ba hướng cố định trong hệ tọa độ boong. Một em vẫn giơ tay. |
| `resident.mjs:28`, `resident.mjs:30`, `cast_a.mjs:32` · Hông và ngực trong clip `Idle` của NPC4 xoay dưới cái đầu đang được nhắm lại. | `resident.mjs:26`, `resident.mjs:31`, `cast_a.mjs:38` · Ba em giữ giây 1,60 của chính bộ da. Mẹ giữ giây 0,10 của `Serve`, trước động tác đưa tay, hai chân đặt ngang nhau. Từng khung phục hồi tư thế này trước khi đặt tay. |
| `cast_a.mjs:18`, `cast_a.mjs:20` · Ông ngước lên rồi quay xuống, đầu còn nhấp theo nhịp khi nhìn trời. | `cast_a.mjs:25` · Ngước một lần từ giây 1,8 đến 3,2 trong cảnh 5 rồi giữ. Cần câu vẫn gắn trên tay. |
| `cast.mjs:123` · Rig thành phố thêm yaw theo `sin(0.37*t)` bên dưới các động tác của cô bán hàng, công nhân và ông. | `cast.mjs:126` · Bỏ lớp yaw tuần hoàn khi đặt diễn viên phim. Cô bán hàng và hai công nhân vẫn xoay một lần theo mục tiêu. Hai công nhân phản ứng ở 21,7 giây. |
| `cast.mjs:124`, `cast.mjs:283` · Hông của người hô ở cảnh 4 đổi hướng một lần trên 6° trong khi đầu hướng theo tiếng hô. | `cast.mjs:136`, `blocking.mjs:17` · Giữ hông và ngực trong ±1,25° quanh hướng diễn. Hông vẫn xoay 10,56° trong cú xoay chính, số lần đảo chiều giảm từ 1 xuống 0. |
| `cast_a.mjs:58`, `cast_a.mjs:114` · Trong bước đi của Hến, hông xoay ngược đầu 7 lần vượt ngưỡng ở 6. Ở 14, đầu đổi hướng so với ngực hai lần. | `cast_a.mjs:67`, `cast_a.mjs:133`, `hero.mjs:119`, `blocking.mjs:108` · Giới hạn yaw hông và ngực trong ±1,25° quanh hướng diễn. Chân vẫn bước, ở 14 cả người xoay một lần khi tới cạnh mẹ. |
| `cast_a.mjs:65`, `cast_a.mjs:66` · Clip hít hơi ở 10 xoắn đầu so với ngực 23,20°. Khi hét ở 11, thân làm góc tương đối đổi 13,28°. | `cast_a.mjs:76` · Giữ hướng nhìn trên cầu và giới hạn xoắn ngang của thân. Ngực vẫn nâng khi lấy hơi, bàn tay lên miệng và hàm tiếp tục theo tiếng hét. |
| `stage.mjs:27` · Một số người đi đường xuất hiện trong hậu cảnh. Ở các take thử của 2, 7b và 10, dáng đi làm đầu đổi hướng nhiều lần so với hông. | `blocking.mjs:23`, `stage.mjs:25` · Khi người đi bộ NPC4 lọt vào khung, đặt hông, ngực và đầu theo hướng di chuyển. Phục hồi khớp trước bước tiếp theo của mixer. |
| `cast.mjs:254`, `cast.mjs:296`, `cast.mjs:300`, `cast.mjs:316`, `cast.mjs:337` · Bản trước thêm yaw tuần hoàn cho trẻ trên thuyền, bạn đứng và ngồi trong lớp, Hến lấy hơi, nhóm cuối bến. | `cast.mjs:261`, `cast.mjs:303`, `cast.mjs:307`, `cast.mjs:323`, `cast.mjs:344` · Bỏ cả năm dao động. Các hướng đứng, gật đầu và cử chỉ tay vẫn diễn theo cảnh. |

Đo riêng một chu kỳ 4,042 giây của `Idle` gốc ở 30 Hz cho biên độ đầu so với ngực lần lượt 150,00° ở mẹ `P1_l0_f0`, 147,26° ở `P8_l2_f1`, 146,96° ở `P5_l1_f0` và 146,96° ở `P5_l2_f1`. Cả bốn vượt ngưỡng 8°.

## Kiểm góc theo từng khung

`yaw.mjs` lấy hướng mặt của xương đầu, hướng hông và ngực trong không gian thế giới sau mixer, IK và đặt chân. Với rig Meshy, trục mặt đi qua mốc `headfront` và vuông góc với trục đỉnh đầu. Rig thành phố dùng trục +Z. Phép đo chiếu các hướng xuống mặt ngang rồi trừ góc. Góc đi qua ±180° được nối liên tục.

Mỗi ô góc ghi **biên độ đỉnh–đỉnh tính bằng độ / số lần đảo chiều vượt 6°**. Bộ đếm cộng các bước nhỏ cho đến khi lệch quá 6° khỏi cực trị. Hai lần đảo chiều làm cảnh trượt. Chuyển động quay qua rồi quay lại so với ngực với biên độ trên 8° cũng trượt. Góc thế giới phát hiện cả trường hợp hông và đầu cùng đảo hướng. Một lần xoay đến mục tiêu rồi giữ có 0 lần đảo chiều.

Các diễn viên phân vai được đo cả khi che nhau. Các dòng `bg/` là nhân vật có xương trong vùng nhìn của máy, kể cả người khuất sau cảnh vật. Cột Frames đếm các khung có mặt trong vùng này, từng quãng ra rồi vào được đo riêng. Hình người nền ở dạng billboard có đầu và thân trên cùng một hình phẳng. Bốn cảnh sao chép dùng phép phát lại xương trên cùng gói game, cùng kịch bản và cùng mốc khung. MP4 nguồn không lưu xương hay ID giao thông nền. Các cảnh quay lại lấy số đo ngay lúc ghi từng hình. Trên 3.615 khung, bảng có 6.348 mẫu diễn viên phân vai và 1.485 mẫu người nền. Cả 20 cảnh đạt, với 0 lần đảo chiều quá 6° trên cả bốn cột góc. Một lượt phát lại toàn phim độc lập cũng đạt đủ 20 cảnh.

| Beat | Actor | Frames | Head − hips ° | Head − torso ° | Head world ° | Hips world ° | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | — | 168 | — | — | — | — | PASS |
| 2 | vendor | 138 | 29.25 / 0 | 29.25 / 0 | 53.31 / 0 | 24.06 / 0 | PASS |
| 2 | bg/rider:228 | 10 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 2 | bg/street:2543 | 138 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 2 | bg/traffic:379 | 138 | 5.00 / 0 | 3.50 / 0 | 2.50 / 0 | 2.50 / 0 | PASS |
| 2 | bg/rider:267 | 65 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 2 | bg/rider:310 | 48 | 0.52 / 0 | 0.52 / 0 | 0.55 / 0 | 0.50 / 0 | PASS |
| 3 | girl | 180 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 3 | boy | 180 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 3 | bg/street:81 | 96 | 3.92 / 0 | 3.05 / 0 | 2.15 / 0 | 4.49 / 0 | PASS |
| 4 | caller | 264 | 23.15 / 0 | 22.76 / 0 | 31.03 / 0 | 10.56 / 0 | PASS |
| 4 | worker | 264 | 12.03 / 0 | 12.03 / 0 | 45.80 / 0 | 33.77 / 0 | PASS |
| 4 | worker2 | 264 | 12.03 / 0 | 12.03 / 0 | 159.74 / 0 | 147.70 / 0 | PASS |
| 5 | elder | 264 | 17.31 / 0 | 17.31 / 0 | 17.31 / 0 | 0.00 / 0 | PASS |
| 6 | hen | 264 | 3.11 / 0 | 2.69 / 0 | 0.69 / 0 | 2.50 / 0 | PASS |
| 6 | kidA | 264 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 6 | kidB | 264 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 6 | kidC | 264 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7 | hen | 90 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7 | mother | 90 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7b | hen | 78 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7b | mother | 78 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7b | bg/captain | 78 | 0.65 / 0 | 0.49 / 0 | 0.95 / 0 | 0.36 / 0 | PASS |
| 7b | bg/rider:247 | 31 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7b | bg/rider:242 | 5 | 0.93 / 0 | 0.93 / 0 | 2.66 / 0 | 1.73 / 0 | PASS |
| 7b | bg/rider:242:p | 7 | 0.18 / 0 | 0.18 / 0 | 0.51 / 0 | 0.34 / 0 | PASS |
| 7b | bg/rider:246 | 12 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 7c | — | 210 | — | — | — | — | PASS |
| 8 | kidA | 264 | 0.00 / 0 | 0.00 / 0 | 6.30 / 0 | 6.30 / 0 | PASS |
| 8 | kidB | 264 | 0.00 / 0 | 0.00 / 0 | 6.30 / 0 | 6.30 / 0 | PASS |
| 8 | kidC | 264 | 0.00 / 0 | 0.00 / 0 | 6.30 / 0 | 6.30 / 0 | PASS |
| 9 | hen | 162 | 4.09 / 0 | 2.50 / 0 | 0.75 / 0 | 4.50 / 0 | PASS |
| 10 | hen | 72 | 7.12 / 0 | 5.16 / 0 | 5.16 / 0 | 2.50 / 0 | PASS |
| 10 | bg/traffic:615 | 72 | 5.00 / 0 | 2.50 / 0 | 2.50 / 0 | 2.50 / 0 | PASS |
| 10 | bg/rider:437 | 72 | 0.43 / 0 | 0.43 / 0 | 1.14 / 0 | 0.71 / 0 | PASS |
| 10 | bg/rider:425 | 35 | 2.38 / 0 | 2.38 / 0 | 7.09 / 0 | 5.38 / 0 | PASS |
| 10 | bg/rider:442 | 55 | 0.05 / 0 | 0.05 / 0 | 0.16 / 0 | 0.11 / 0 | PASS |
| 10 | bg/rider:488 | 26 | 0.42 / 0 | 0.42 / 0 | 1.09 / 0 | 0.68 / 0 | PASS |
| 10 | bg/rider:452 | 5 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 10 | bg/rider:452:p | 5 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 11 | hen | 78 | 1.11 / 0 | 2.50 / 0 | 0.00 / 0 | 1.11 / 0 | PASS |
| 11 | bg/rider:563 | 62 | 0.07 / 0 | 0.07 / 0 | 0.59 / 0 | 0.53 / 0 | PASS |
| 11 | bg/rider:563:p | 64 | 0.28 / 0 | 0.28 / 0 | 0.21 / 0 | 0.18 / 0 | PASS |
| 11 | bg/rider:675 | 78 | 0.07 / 0 | 0.07 / 0 | 0.61 / 0 | 0.54 / 0 | PASS |
| 11 | bg/rider:675:p | 78 | 0.38 / 0 | 0.38 / 0 | 0.54 / 0 | 0.18 / 0 | PASS |
| 11 | bg/rider:523 | 51 | 0.18 / 0 | 0.18 / 0 | 0.39 / 0 | 0.26 / 0 | PASS |
| 11 | bg/rider:464 | 1 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 12 | bg/rider:362:p | 54 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 12 | bg/rider:362 | 49 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 12 | bg/rider:399:p | 76 | 1.19 / 0 | 1.19 / 0 | 1.83 / 0 | 3.02 / 0 | PASS |
| 12 | bg/rider:399 | 74 | 0.22 / 0 | 0.22 / 0 | 1.63 / 0 | 1.79 / 0 | PASS |
| 13 | hen | 366 | 20.25 / 0 | 11.60 / 0 | 21.91 / 0 | 7.46 / 0 | PASS |
| 13 | elder | 366 | 30.43 / 0 | 30.43 / 0 | 30.43 / 0 | 0.00 / 0 | PASS |
| 13b | hen | 228 | 36.27 / 0 | 36.63 / 0 | 68.27 / 0 | 32.65 / 0 | PASS |
| 13b | elder | 228 | 0.95 / 0 | 0.95 / 0 | 0.95 / 0 | 0.00 / 0 | PASS |
| 13b | mother | 228 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 14 | hen | 126 | 13.13 / 0 | 11.52 / 0 | 48.70 / 0 | 61.83 / 0 | PASS |
| 14 | mother | 126 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 14b | hen | 126 | 79.76 / 0 | 79.76 / 0 | 79.76 / 0 | 0.00 / 0 | PASS |
| 14b | mother | 126 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | hen | 69 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15 | mother | 69 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15b | hen | 120 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |
| 15b | mother | 120 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | 0.00 / 0 | PASS |

## Hình, tiếp xúc và vùng phụ đề

Đã xem hình đầu, hình diễn chính và hình cuối của cả 20 cảnh từ MP4 giao. Ở 10 thấy mắt và kính khi máy tiến gần. Ở 11 thấy miệng giữa hai bàn tay. Ở 13 đọc được cả mặt ông lẫn mặt Hến. Ở 15 đọc được hai gương mặt nghiêng và cái nắm tay trong cùng khung. Mẹ dùng bộ da `npc4_P1_l0_f0`, tạp dề và áo mận xuyên suốt. Trong 7b hai bàn tay xuôi dọc thân.

Điểm đứng của Hến ở cuối đường đi chuyển từ `(−23.98, −1009.26)` sang `(−23.91, −1009.16)`. Khoảng cách ngang hai mẹ con tăng từ 64,4 cm lên 76,6 cm. Ở 15 và 15b, hai bàn tay được xoay theo mặt da rồi đưa đến hai phía của điểm tiếp xúc. Khi đã nắm, khoảng cách lớn nhất giữa tâm bàn tay là **4,37 cm**, giữa hai tập đỉnh da gần nhất là **3,08 mm**. Phép thử cạnh–tam giác trên hai bộ da sau biến dạng và uốn ngón ghi **0 khung xuyên nhau trong 69 khung đưa tay và 120 khung giữ tay**.

Tâm đầu các diễn viên chính nằm trong 22,12–77,57% chiều ngang và 22,37–63,89% chiều cao. Ở cận cảnh 15, tâm chỗ nắm ở 64,68–64,99% ngang, 59,65–59,86% dọc. Phần dưới dành cho phụ đề còn trống các nét diễn chính. Canvas WebGL được ghi trực tiếp, HUD và nhãn nổi đều vắng mặt trên hình. Sai số đế giày chịu lực lớn nhất là 0,187 mm. Với các tư thế ngồi, sai số kiểm trên hai đế và chỗ tựa lớn nhất là 0,353 mm. Ở 9 hai lòng bàn tay bám được lan can trong cả 162 hình. Thuyền cảnh 8 ở trên vùng đáy sông −3 m. Cảnh 12 giữ đủ 19 vỏ tàu trong cả 348 hình.

## Kết xuất và đối chiếu

Dùng gói game cục bộ `a83588af3768ff11d6dad5cbdcebfac778f8439c` và khóa `tools/qa/gpulock.mjs`. Cộng thời gian chuẩn bị cảnh, vẽ và mã hóa của **16 take chính thức là 246,447 giây** (4 phút 6,447 giây), tổng cộng **2.727 hình**. Ghép phim, trích contact sheet và kiểm bản giao mất 71,84 giây.

| Chỉ số của các take | Giá trị |
| --- | --- |
| `__hp.tier` | `3` |
| `__hp.gpu` | `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` |
| Canvas vật lý | 1080 × 1920, DPR 1 |
| Lỗi trang | 0 |

| Beats | Nguồn hình | Số khung |
| --- | --- | ---: |
| 2, 3, 4, 5, 6, 7, 7b, 8, 10, 11, 13, 13b, 14, 14b, 15, 15b | Quay lại | 2.727 |
| 1 (0–167), 7c (1446–1655), 9 (1920–2081), 12 (2232–2579) | Chép luồng H.264 từ HENFILM2, đối chiếu SHA-256 từng gói theo PTS với bản giao | 888 |

Cả 20 điểm cắt đều là hình khóa, sai lệch 0 khung. Các điểm vào, tính từ khung 0, là `0, 168, 306, 486, 750, 1014, 1278, 1368, 1446, 1656, 1920, 2082, 2154, 2232, 2580, 2946, 3174, 3300, 3426, 3495`. Phần hình kết thúc ngay trước khung 3615, theo `promo/hen/ep1b/timeline.json` và ba nhịp phụ đã duyệt ở HENFILM2.

Bản hình và preview đều có 3.615 khung H.264 High, CRF 15, yuv420p BT.709 ở 30 fps, dài 120,500 giây. Bản hình và preview có cùng SHA-256 cho chuỗi khung giải mã, `d9a688ad05fab6689d94837a86124106f02896bf1d837ece65ed6a6ea8fc012d`. Cả 3.615 khung đều khớp từng khung với take tương ứng. PTS liên tục, cách nhau 512 đơn vị ở time base 1/15360. Khung 3585 bắt đầu tối dần, khung 3614 đen toàn màn hình (YUV 16, 128, 128). Preview có ALAC stereo 48 kHz. Đã so sánh đủ 5.784.000 mẫu stereo với đoạn cùng độ dài từ đầu `mix.wav`.

| Tệp trong `~/hp-world-work/jobs-out/HENFILM3/` | Byte | SHA-256 |
| --- | ---: | --- |
| `hen_tap1A_picture_1080x1920.mp4` | 116.787.017 | `1521408f11bd55dd418bd8bd5bef4934049f8a5a8b68b4cf23033ba75d92dff3` |
| `hen_tap1A_picture_1080x1920_preview_with_audio.mp4` | 123.108.251 | `79cdd5c1cc248f9d98ff662f3346da10c5f8077ac905266d548d1d6a8e1250e8` |
| `hen_tap1A_contact.jpg` (5 × 4, 1100 × 1632) | 409.243 | `30694c139257a52e90081b32e3fc5c9912bd8a4bc68510df8d808ae5810757fe` |

SHA-256 của bản hình HENFILM2 dùng để chép là `037896b8638ff21b50ba69160a07303d2867e1b3005eb12e06daeeb2f3a7bf44`. Bản phối gốc có SHA-256 `a9d6a69944aa2c4a6eb5730ccc461e5d1ff95d09ff7086e67a76e9122c6c1f9b`. PCM giải mã tới khi hết hình có SHA-256 `d5d372a77534f357ed3a2687aa7dc84015cede8b035cea0f708485056c8d2f01`.

## Chạy lại phép đo

Bộ quay dùng `E/live` ở đúng SHA nêu trên. Lệnh đầu đọc các mẫu đã lưu của chính lần ghép. Lệnh sau lấy một phép đo mới trên toàn bộ diễn viên, chạy đồng hồ mà không xuất khung phim. Cả hai trả mã lỗi nếu phát hiện quay qua lại hoặc thiếu khung.

```sh
node tools/promo/hen/check_yaw.mjs --input E/takes
HPW_NO_DEPLOY=1 HPW_GPU_SLOTS=1 node tools/qa/gpulock.mjs run -- node tools/promo/hen/check_yaw.mjs
```

## Kiểm thử

Cả 14 tệp `tests/promo1_*.test.mjs` đạt **93/93**, và `promo1_hen_yaw.test.mjs` đạt **6/6** khi chạy thêm với `--import ./tests/net/register.mjs`. Các phép thử mới kiểm bước góc qua ±180°, nhiễu ở pha giữ, quay cả thân, thiếu diễn viên/khung, phục hồi xương người đi đường và phát hiện tam giác xuyên nhau.

Bộ chọn hồi quy lấy 119 trong 2.334 tệp ở base `09f825417`. Lượt chạy gộp chạm giới hạn 300 giây của host nên các nhóm còn lại chạy theo từng tệp với cùng chế độ nạp. Hai tệp NX125/NX142 dùng lệnh Node do bộ chọn đưa ra, dưới khóa GPU. Toàn bộ quá trình quay và lượt kiểm chuyển động độc lập dùng Chromium headless dưới cùng loại khóa.

Các ca dùng `/proc` hoặc `prctl` đã chạy trong container Linux cô lập. Sáu ca NX86 và ca timeout I1e đạt 7/7. NX07 và NX75 đạt 9/9. Hai tệp QA về tiến trình và bằng chứng D13 đạt 70/70.

Đã chạy đủ cả 119 tệp. Sáu ca trong năm tệp dưới đây còn lỗi trên hệ điều hành phù hợp. Cả sáu cho cùng lỗi trên checkout sạch của `09f825417`.

| Tệp hồi quy | Kết quả giống ở hai bản |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | Bốn tệp promo trường học đã có ở base dùng Git pin ngoài hợp đồng môi trường của census. |
| `tests/nqo/nqoc_build.test.mjs` | Ca kiểm đế giày của NQO gặp `remoteSoleMatrices is not defined`. |
| `tests/pages/build_pages.test.mjs` | Ảnh `D_portrait_man_ga.webp` dài 10.650 byte, oracle cố định 42.648 byte. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs` | Cả hai dùng SHA-256 cũ của `tools/build_pages.mjs` (`8ddb4c53…`). SHA ở base và bản này là `18909a43…`. |
