# NPCLOOK1 · Bỏ dáng đứng nhìn trái, nhìn phải của NPC

Bản gốc `a83588af3768ff11d6dad5cbdcebfac778f8439c` trên `hotfix/rel2-live`. Nhánh sửa `fix/NPCLOOK1`. Ngày 22/11/2026, chủ dự án chốt quy tắc sau.

> “Cái dáng đứng quay trái quay phải chỉ dành cho trộm thôi, bỏ dáng đó ở các nhân vật không phải thể hiện cảnh trộm nhìn xung quanh”

**Sau sửa, 0/352 trường hợp đứng có hơn một lần đảo chiều vượt 6°.** Trên bản gốc có 271/496 trường hợp. Đơn vị đếm là một clip thực sự được chọn trên một tệp mô hình, hoặc một lớp chuyển động thủ tục. Một số nằm trong tổ hợp thử vai–thân, biến thể tùy chọn và hàm dự phòng. Nhiều trạng thái nay dùng chung một clip nên tổng số trường hợp khác nhau giảm. `facePlayer` vẫn theo người chơi trong 8 m.

## Những chuyển động đã sửa

Số đo là biên độ ngang cực đại trừ cực tiểu. Con số trong ngoặc là số lần đảo chiều với hành trình lớn hơn 6°, tính cả mối nối nếu clip lặp.

| Nhân vật và tình huống | Đại lượng | Trước | Sau |
|---|---|---:|---:|
| Người bán P1 trong cửa hàng, `Idle` | Đầu so với hông | 152.80° (4) | 1.65° (0) |
| Khách P2 trong cửa hàng, `Idle` | Đầu so với hông | 152.87° (4) | 1.32° (0) |
| Khách P4 trong cửa hàng, `Rest` → `Idle` | Đầu so với hông | 13.56° (2) | 0.96° (0) |
| P1 rót nước, `Serve` | Hông | 18.01° (2) | 1.20° (0) |
| P2 đứng giao hàng, `Deliver` | Hông | 13.20° (2) | 1.23° (0) |
| P3 đứng mang hàng, `Carry` | Hông | 20.20° (6) | 1.23° (0) |
| Hướng dẫn viên Minh, P5 look 2 mặt riêng, `StudentWalk` → `Idle` | Đầu so với hông | 91.77° (4) | 2.18° (0) |
| P3 chào khách, `Wave` | Hông | 16.40° (4) | 1.23° (0) |
| P7 nghỉ giữa ca, `Rest` → `Idle` | Đầu so với hông | 13.49° (2) | 0.98° (0) |
| P7 tập thể dục, `Exercise` | Đầu so với hông | 8.69° (2) | 0.98° (0) |
| Giáo viên áo dài đang trò chuyện, `Talk` | Đầu so với hông | 6.61° (2) | 2.58° (0) |
| Người đứng ngắm diều | Đầu so với hông | 13.75° (2) | 0.00° (0) |
| Một học sinh trong tiết mục hội trường dài 60 s | Gốc và hông | 11.23° (65) | 8.02° (1) |
| Biến thể C3 trên P3, gồm cả lớp liếc nhìn | Đầu so với hông | 6.34° (8) | 1.66° (0) |
| `facePlayer` với một người đứng cách 3 m | Gốc và hông | 38.00° (0) | 38.00° (0) |

NPC4 chuẩn bị bộ clip đứng một lần trên mỗi template full/lite. Chuyển động N1 hoặc M2 cung cấp bàn chân, hông, cột sống, cổ và đầu. Sáu cử chỉ công việc hoặc chào hỏi dùng các track vai, tay, cẳng tay và bàn tay gốc ở đúng nhịp. Người giao hàng đang đi vẫn phát clip mang hàng gốc. Trong cửa hàng, người bán và hai khách dùng chuyển động thở N1 có 24 kênh quay. Giáo viên áo dài giữ động tác tay khi nói và toàn bộ động tác nhận hoa.

Việc dùng chung chuyển động thân còn xử lý đoạn chuyển tiếp. Ví dụ, `Guitar` của P6 chỉ có biên độ đầu/hông 3.60° khi phát riêng. Khi thử đặt lại thân gốc của `Guitar` vào chuỗi làm việc → chào → nghỉ, biên độ lên khoảng 8.3° và đảo chiều sáu lần. Bài kiểm tra phát qua mixer cả ba trạng thái bảo vệ trường hợp này.

Người nhìn diều ngẩng đầu nhẹ. Học sinh hội trường quay vào đội hình, giữ hướng khi múa và quay ra một lần lúc kết thúc. Hình nhân thủ tục giữ nhịp gật đầu cũ, bỏ dao động yaw 3.44°. C3 bỏ `glanceTime`. Chuyển trọng lượng và M2 mặc định tiếp tục hoạt động. Hàm dự phòng `workPose` cũng chuyển động tác quay đầu hoặc xoay thân sang gật hay cúi nhẹ.

## Phạm vi kiểm kê

- Đã mở 96 GLB dân phố (P1–P8, đủ ba diện mạo, hai khuôn mặt và hai mức chi tiết), hai GLB giáo viên và 88 tệp N1/N2. Có 988 clip nguồn mang 24 tên khác nhau trong 170 tệp có chuyển động. 16 tệp còn lại chỉ chứa trang phục. Dữ liệu phố lấy từ pin `76247b71f3fe1efbebd1c60a36cace698ab9333a`. Không tên clip nào khớp mẫu look around, scan hoặc search.
- Các đường phát được lần từ NPC4 gần/xa, NPC80, NPCM, CityX/v2, nội thất thành phố, học sinh và giáo viên NQ, đá cầu, thể dục, ngắm diều đến hình nhân dự phòng. NPCM có 14 thân ở trạng thái `pending-export`, bridge trả `no-assets`. NPC80 lúc dừng dùng hướng của điểm hẹn. Mẫu xa chọn hình theo góc máy. Bảng kiểm kê ghi riêng các nhánh này, các instance dự phòng và sân 4v4.
- Trên rig NPC, M2 đạt tối đa 2.20° đầu/hông. C2 dùng dữ liệu nữ với giới hạn hông hiện hành, đạt tối đa 1.84° ở hông và 3.73° đầu/hông. Idle nữ trên avatar N1 có thể vượt ngưỡng (hông 7.91° trên thân N1 nữ cơ bản). Avatar người chơi ở phòng NQ được dựng từ `game.player`. Phụ lục ghi cả các bộ đồng phục và chuyển động người chơi để xác định chính xác nơi dùng chung dữ liệu.
- Tái dựng rig từ các node, kênh và keyframe thật. Đo hướng trước từng khớp sau biến đổi thế giới, hiệu chỉnh bằng thế nghỉ. Ghi gốc, hông, cổ/hông và đầu/hông ở mọi key và ít nhất 60 Hz. Tháo cuộn góc qua ±180°, tính mối nối và phát xuôi rồi ngược theo đúng chế độ của giáo viên. Với động tác một lượt, chỉ đếm đảo chiều trong lượt ấy. C3 được đo trong 308 giây để phủ cả hai chu kỳ 22 và 28 giây. `facePlayer` cho 23.50° đầu/hông, không đảo chiều ở mục tiêu cố định.

## Kiểm thử

**526/526 test đạt trong 27 tệp NPC liên quan**, mỗi lệnh chạy một tệp. Năm bài mới trong `tests/npclook1.test.mjs` đạt ở cả hai chế độ bên dưới. Khi chọn đường phát của bản gốc bằng `NPCLOOK1_BASE=1`, đúng bài kiểm kê đứng thất bại với 271 trường hợp. Các bài mới kiểm tra ngưỡng, mối nối, sự độc lập của gốc và hông, bộ chọn clip trên cả hai mức chi tiết, chuyển tiếp giữa làm việc/chào/nghỉ, clip mang hàng đang đi và mixer thật của phòng.

```sh
node --test tests/npclook1.test.mjs
node --import ./tests/net/register.mjs --test tests/npclook1.test.mjs
node --import ./tests/net/register.mjs tools/qa/npclook1/audit.mjs before "$TMPDIR/npclook1-before.json"
node --import ./tests/net/register.mjs tools/qa/npclook1/audit.mjs after "$TMPDIR/npclook1-after.json"
```

Trong các lệnh này, `TMPDIR` trỏ tới thư mục riêng của job bên dưới `~/hp-world-work/tmp`. Bản ghi từng tệp, số test, chế độ chạy và đối chứng đỏ nằm trong `test_results.txt`.

## FPS trên phố đông

Đo bằng Chrome trên GPU Apple M5 Ultra qua gpulock, đọc trực tiếp `__hp.tier` và `__hp.gpu`. Cùng điểm `street:747` (x = 57.893, z = 253.667), seed, máy quay, trời quang và 10 giờ sáng. Mỗi lần đợi 10 giây cho đám đông vào vị trí, bỏ 120 khung đã vẽ, đo 600 khung tiếp theo. Giới hạn 60 FPS, DPR 1. TIER 1 dùng cấu hình điện thoại mô phỏng trên cùng GPU Metal.

| Tier | Kích thước vẽ | NPC gần / vừa / xa · đang hoạt động | FPS trước | FPS sau | Chênh lệch |
|---|---|---|---:|---:|---:|
| 3 | 1280 × 720 | 6 / 6 / 11 · 29 | 59.00 | 59.00 | 0.00 |
| 1 | 932 × 430 | 2 / 1 / 5 · 15 | 58.88 | 59.29 | +0.41 |

Cả hai cấu hình duy trì khoảng 59 FPS trong phép đo. Hai tệp JSON giữ chuỗi GPU, số NPC và năm khoảng đo liên tiếp, mỗi khoảng 120 khung.

## Test oracles updated

Quyết định áp dụng cho từng dòng dưới đây là quy tắc của chủ dự án ngày 22/11/2026 trích nguyên văn ở đầu báo cáo. Các oracle cũ khóa chuyển động ngang hoặc toàn bộ byte của tệp chứa chuyển động đó.

| Tệp và dòng sau sửa | Trước | Sau |
|---|---|---|
| `tests/npcidle1.test.mjs:193` | Bắt buộc đầu dao động `sin(time × 0.37) × 0.03`. | Bắt buộc yaw bằng 0. Dòng 194 vẫn buộc nhịp gật pitch 0.01. |
| `tests/npcidle3.test.mjs:126` | So byte toàn bộ `character.js` với nguồn lịch sử có dáng liếc. | Áp đúng phép thay một dòng yaw về 0 lên nguồn kỳ vọng trước khi kiểm toàn bộ byte. |
| `tests/npcidle3.test.mjs:133` và `:134` | So byte trực tiếp với NPC4 lịch sử sau chuỗi shader, SHA-256 `f71db8f8…0c3e644e`. | Xác nhận lại SHA-256 lịch sử, rồi khóa toàn bộ NPC4 mới ở `4dcc396e…227a5d3`. |
| `tests/npcidle4.test.mjs:67` | Khóa toàn bộ `character.js` có dao động ngang dự phòng. | Áp đúng dòng yaw về 0 trên nguồn kỳ vọng rồi kiểm toàn bộ tệp. |
| `tests/npcidle4.test.mjs:74` và `:75` | So byte NPC4 với chuỗi shader lịch sử, `f71db8f8…0c3e644e`. | Xác nhận nguồn lịch sử và khóa toàn bộ nguồn mới ở `4dcc396e…227a5d3`. |
| `tests/npcidle4.test.mjs:77` và `:78` | Buộc phần từ `const D =` khớp byte, bao gồm `glanceTime`. | Bỏ chính xác hai dòng phủ liếc C3 khỏi nguồn kỳ vọng rồi kiểm toàn bộ phần còn lại. |
| `tests/nq/nq04_hall.test.mjs:242` | Hash toàn bộ các mẫu sáu vũ công `fb1353fd…ac0edc1`, gồm yaw đảo theo nhịp. | Cùng mẫu và toàn bộ trường pose, hash `ce753a47…002c1dc` sau khi bỏ thành phần lắc yaw. |

## Bằng chứng bàn giao

Thư mục `~/hp-world-work/jobs-out/NPCLOOK1/` chứa `audit.md` (bảng đo theo từng tài nguyên, clip, trạng thái và track), `before_after.jpg` (15 dải ảnh đối chiếu, cùng mô hình, hướng máy, ống kính và thời điểm), `test_results.txt`, `before_fps.json` và `after_fps.json`. Ảnh 1376 × 3544 được dựng bằng GLTFLoader và WebGL trên GPU thật. Góc dưới từng khung lấy trực tiếp từ rig tại thời điểm chụp.

`js/main.js` giữ 1798 dòng. `KNOWLEDGE.md` được nối đúng một dòng §8e. Tệp sinh `js/mapdata.js` và `js/world.js` không có thay đổi.
