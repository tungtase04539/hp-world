# D13 — culling: thí nghiệm, chưa đạt cổng D13

Mặc định demo giữ nguyên. Các cờ mới đều tắt: `d13cells=1`, `d13occ=1`, `d13horizon=1`. Không push/phát hành.

## Kết luận số đo cuối

**Giữ cả ba cờ mới tắt. D13 chưa đạt và chưa hoàn thành toàn bộ phạm vi.** Ở5 góc phố TIER1 trên cả hai GPU, draw call tăng 9.48–33.33%, tam giác giảm 5.24–17.24%. Hai GPU cho cùng số call/tri ở bộ này; không đạt giảm25%call/30%tri.

|góc phố|call A→B|tam giác A→B|
|---|---:|---:|
|street_extra_0|246→280|737424→642737|
|street_extra_1|116→127|603278→528148|
|street_extra_2|243→267|1290078→1222490|
|street_extra_3|259→301|854313→794408|
|street_extra_4|132→176|581544→481267|

Ma trận chính936mẫu +8mẫu horizon +20mẫu memory =964bản ghi/ảnh; sourceUniform=true, sourceMatchesCheckout=true. Diag full/lite và tour0lỗi JS;27ảnh tour,11unit test đạt, waterbfs5/5. Query tĩnh đạt trên cả hai GPU nhưng trong game fail-open khi có vật động, chưa là occlusion hiệu quả.

Đã xem contact sheets24góc chuẩn×6cấu hình,5góc phố×6 và27tour: không thấy mất khối rõ rệt ở phép chia ô. Tám ảnh horizon cho thấy lõi thành phố bị cắt thành đĩa giữa nền rộng; **không đạt nhìn toàn thành phố**. Chưa nghiệm thu zoom liên tục, z-fighting xa và đối chiếu vệ tinh toàn vùng.

## Kết luận kỹ thuật

Đã có frustum culling theo object, mesh tĩnh chia ô 220/450 m, cull instance theo khoảng cách, bộ LOD/cull riêng cho props và cây, GLB twin lite. Không áp dụng thêm một bộ nén instance chung: sẽ làm sai iVar/aOpt/aPath/aInst và chuyển động.

Thử chia ô 192 m (TIER1), 256 m (TIER2/3) cho mesh gộp tĩnh và parcel_walls/rails. Chỉ chia index theo tâm tam giác, giữ nguyên mọi đỉnh/UV/màu/normal; bounding sphere dùng các đỉnh thật, kể cả tam giác vượt biên ô. Shadow tự cull theo từng ô, không ẩn theo khoảng cách. Buffer đỉnh được dùng chung để không nhân bộ nhớ. Không sửa mapdata/asset/ASSETS_SHA.

Occlusion WebGL2 có mẫu bounding box phồng 0,5 m, ANY_SAMPLES_PASSED_CONSERVATIVE, đọc bất đồng bộ, hai lần zero mới che; đổi camera/projection/viewport trả visible ngay. DrawRange chỉ đổi trong main-pass, phục hồi ngay, giữ shadow pass. Tắt khi orthographic, cao >=80 m hoặc có root dyn/skinned có thể làm sai depth cũ. Trong game hiện có vật động nên phép thử bảo thủ này thường không chạy query; không được coi là đã có occlusion hiệu quả. Chưa có PVS offline được xác minh; không dựng PVS từ vài tia mẫu rồi coi là culling chính xác.

Cờ horizon mở far tới mọi góc WORLD, tăng near theo độ cao để giữ precision tương thích AO, giảm haze dần và giữ cây xa bằng impostor 6 tam giác. Đây chỉ là phép thử cho nội dung hiện có, chưa là HLOD phủ toàn Hải Phòng. BUILD_RADIUS=1600; footprint RB44.032 nhà chỉ phủ x≈[-1755,1775], z≈[-1743,1754] m, trong khi WORLD 55×32 km. Nhiều đối tượng đã bị loại lúc build. Kéo far hoặc che sương không khôi phục được chúng. Chưa có atlas mặt tiền HLOD nướng theo ô cho toàn vùng. Các góc xa baseline gần trắng là lỗi phạm vi nhìn hiện hữu, không phải một ngân sách hợp lệ để giữ nguyên.

## Phương pháp và giới hạn

- 39 góc = 24 chuẩn + 5 tầm mắt + 2 cao + 8 xa/đêm. 1280×720, seed314159, khóa autoQuality/time; giao thông off để so ảnh. Ép QA TIER1/2/3 chỉ trên localhost với qa=1; luôn ghi renderer vật lý. Chưa thay thế kiểm tra trên điện thoại thật.
- Mỗi GPU có gpulock; chạy .sh, HTTP9666–9669, finally đóng Chrome, trap tắt server. dGPU phải chờ job REL-SOLO của tác tử khác; không cướp khóa. Có tải nền CPU/job trên GPU còn lại: thời gian tuyệt đối có nhiễu.
- Chuỗi before1/after1/before2/after2. CPU = thời gian submit render cảnh; GPU = EXT_disjoint_timer_query_webgl2, 8 mẫu/góc, loại disjoint; đây là phép đo thăm dò main pass không bóng/hậu kỳ, KHÔNG phải CPU/GPU toàn game hoặc p95 ổn định. Cần lượt full pipeline yên máy trước khi nghiệm thu.
- Đọc draw/tri ngay sau render đồng bộ; đọc sau await có thể nhầm pass hậu kỳ 1 triangle. Lượt trước (phase before không số) có lỗi này ở TIER2, và lượt lite ban đầu thiếu GLB: loại khỏi bảng kết luận. GLB N1 bổ sung cho QA khớp git blob tại SHA ghim; không commit GLB.
- schema2 đo ngoài hook profile và khử trùng BufferAttribute dùng chung khi ước tính geometry. Không so timing/memory schema1 với schema2. Ước lượng texture RGBA8+mipmap/geometry KHÔNG là VRAM thực: không gồm RT/MSAA/driver/PMREM/instance buffers. GPU memory thực trình duyệt không cung cấp ở đây.

## Ma trận đo

| GPU | tier | phase | góc trong bộ | lỗi console/JS | CPU/GPU nguồn |
|---|---:|---|---:|---:|---|
| dgpu | 2 | after1 | 34 | 0 | schema 4 |
| dgpu | 2 | after2 | 34 | 0 | schema 4 |
| dgpu | 2 | afterExtra1 | 5 | 0 | schema 4 |
| dgpu | 2 | afterExtra2 | 5 | 0 | schema 4 |
| dgpu | 2 | before1 | 34 | 0 | schema 4 |
| dgpu | 2 | before2 | 34 | 0 | schema 4 |
| dgpu | 2 | beforeExtra1 | 5 | 0 | schema 4 |
| dgpu | 2 | beforeExtra2 | 5 | 0 | schema 4 |
| dgpu | 3 | after1 | 34 | 0 | schema 4 |
| dgpu | 3 | after2 | 34 | 0 | schema 4 |
| dgpu | 3 | afterExtra1 | 5 | 0 | schema 4 |
| dgpu | 3 | afterExtra2 | 5 | 0 | schema 4 |
| dgpu | 3 | before1 | 34 | 0 | schema 4 |
| dgpu | 3 | before2 | 34 | 0 | schema 4 |
| dgpu | 3 | beforeExtra1 | 5 | 0 | schema 4 |
| dgpu | 3 | beforeExtra2 | 5 | 0 | schema 4 |
| dgpu | 1 | after1 | 34 | 0 | schema 4 |
| dgpu | 1 | after2 | 34 | 0 | schema 4 |
| dgpu | 1 | afterExtra1 | 5 | 0 | schema 4 |
| dgpu | 1 | afterExtra2 | 5 | 0 | schema 4 |
| dgpu | 1 | afterMemory | 5 | 0 | schema 4 |
| dgpu | 1 | before1 | 34 | 0 | schema 4 |
| dgpu | 1 | before2 | 34 | 0 | schema 4 |
| dgpu | 1 | beforeExtra1 | 5 | 0 | schema 4 |
| dgpu | 1 | beforeExtra2 | 5 | 0 | schema 4 |
| dgpu | 1 | beforeMemory | 5 | 0 | schema 4 |
| igpu | 2 | after1 | 34 | 0 | schema 4 |
| igpu | 2 | after2 | 34 | 0 | schema 4 |
| igpu | 2 | afterExtra1 | 5 | 0 | schema 4 |
| igpu | 2 | afterExtra2 | 5 | 0 | schema 4 |
| igpu | 2 | before1 | 34 | 0 | schema 4 |
| igpu | 2 | before2 | 34 | 0 | schema 4 |
| igpu | 2 | beforeExtra1 | 5 | 0 | schema 4 |
| igpu | 2 | beforeExtra2 | 5 | 0 | schema 4 |
| igpu | 3 | after1 | 34 | 0 | schema 4 |
| igpu | 3 | after2 | 34 | 0 | schema 4 |
| igpu | 3 | afterExtra1 | 5 | 0 | schema 4 |
| igpu | 3 | afterExtra2 | 5 | 0 | schema 4 |
| igpu | 3 | before1 | 34 | 0 | schema 4 |
| igpu | 3 | before2 | 34 | 0 | schema 4 |
| igpu | 3 | beforeExtra1 | 5 | 0 | schema 4 |
| igpu | 3 | beforeExtra2 | 5 | 0 | schema 4 |
| igpu | 1 | after1 | 34 | 0 | schema 4 |
| igpu | 1 | after2 | 34 | 0 | schema 4 |
| igpu | 1 | afterExtra1 | 5 | 0 | schema 4 |
| igpu | 1 | afterExtra2 | 5 | 0 | schema 4 |
| igpu | 1 | afterH | 8 | 0 | schema 4 |
| igpu | 1 | afterMemory | 5 | 0 | schema 4 |
| igpu | 1 | before1 | 34 | 0 | schema 4 |
| igpu | 1 | before2 | 34 | 0 | schema 4 |
| igpu | 1 | beforeExtra1 | 5 | 0 | schema 4 |
| igpu | 1 | beforeExtra2 | 5 | 0 | schema 4 |
| igpu | 1 | beforeMemory | 5 | 0 | schema 4 |

Lô cuối bắt đầu sau khi cố định code và lưu toàn bộ thăm dò vào C:/Users/Admin/hp-world-work/phaseD/d13-preliminary-20261025-1944/. Mỗi GPU giữ khóa cha xuyên suốt lô; Chrome từng lượt lấy khóa con và đóng trước lượt tiếp. Mỗi cấu hình có34 góc core (24 chuẩn +2 cao +8 xa) và5 góc phố riêng, chạy A/B/A/B cho từng bộ:39 góc khác nhau, không tính lặp các street_* cũ. sourceHashes trong JSON kiểm tra cùng mã giữa các lượt. Builder dùng entropy UUID riêng để không làm lệch chuỗi random của NPC.

Schema3 còn đo toàn chuỗi render (scene + hậu kỳ + ép cập nhật bóng mỗi mẫu), riêng CPU submit và GPU query; xem các cột full_* trong CSV. Chi phí update/gameplay ngoài render chưa được quy trách nhiệm ở đây. Tám mẫu không đủ kết luận p95 ổn định. Các schema>=2 có thể so main pass, không trộn schema1 vào timing/memory.

### A/B theo góc (median giữa các lượt đã có)

|GPU/tier|Góc|call A→B|Δcall|tri A→B|Δtri|CPU A→B ms|GPU A→B ms|
|---|---|---:|---:|---:|---:|---:|---:|
|igpu/1|pano_001_h270|326→369|13.2%|1055467→990401|-6.2%|4.70→4.45|6.52→6.37|
|igpu/1|pano_001_h090|461→535|16.1%|1307070→1262735|-3.4%|5.90→4.90|4.69→5.60|
|igpu/1|pano_007_h090|627→720|14.8%|1554745→1519369|-2.3%|6.20→6.55|5.36→4.91|
|igpu/1|pano_014_h180|622→719|15.6%|1684598→1651750|-1.9%|6.60→7.25|6.49→5.68|
|igpu/1|pano_021_h270|592→694|17.2%|1644518→1590535|-3.3%|5.20→8.15|4.94→5.52|
|igpu/1|pano_055_h000|484→576|19.0%|1447470→1399084|-3.3%|5.00→7.75|4.15→5.68|
|igpu/1|pano_062_h090|430→511|18.8%|1108498→1058820|-4.5%|5.70→6.00|3.53→3.91|
|igpu/1|pano_085_h180|235→266|13.2%|922920→859948|-6.8%|3.40→4.15|4.42→4.06|
|igpu/1|pano_089_h270|858→1027|19.7%|1880554→1857648|-1.2%|8.85→9.70|6.50→6.81|
|igpu/1|pano_092_h000|216→280|29.6%|873019→809177|-7.3%|3.15→4.40|2.83→2.41|
|igpu/1|pano_102_h090|514→606|17.9%|1247276→1201295|-3.7%|6.45→7.60|6.62→4.49|
|igpu/1|pano_141_h000|686→817|19.1%|1469289→1443408|-1.8%|6.05→8.00|5.91→5.33|
|igpu/1|pano_150_h090|526→610|16.0%|1493570→1448542|-3.0%|4.95→6.20|5.28→4.62|
|igpu/1|pano_190_h180|68→70|2.9%|468060→394986|-15.6%|1.85→2.35|1.33→1.30|
|igpu/1|pano_457_h270|297→337|13.5%|1092119→1023849|-6.3%|4.60→4.05|6.43→4.16|
|igpu/1|pano_071_h180|769→894|16.3%|1835261→1787658|-2.6%|9.15→10.05|6.17→7.21|
|igpu/1|cam_spawn|463→552|19.2%|1384503→1331922|-3.8%|7.65→8.65|4.28→5.79|
|igpu/1|cam_high_center|480→591|23.1%|1428070→1385075|-3.0%|7.70→8.35|6.55→5.47|
|igpu/1|cam_high_lake|239→258|7.9%|987076→916828|-7.1%|3.85→5.00|5.42→6.03|
|igpu/1|cam_street_low|302→343|13.6%|1060546→994701|-6.2%|4.20→4.65|5.78→4.42|
|igpu/1|game_1|322→362|12.4%|1193736→1124062|-5.8%|4.75→6.50|4.51→5.34|
|igpu/1|game_3|389→441|13.4%|1378685→1318433|-4.4%|4.75→7.20|4.33→4.70|
|igpu/1|game_6|382→453|18.6%|1207248→1203649|-0.3%|5.50→6.40|5.32→5.39|
|igpu/1|game_8|233→295|26.6%|680927→634626|-6.8%|3.20→4.40|4.58→4.24|
|igpu/1|high_0|1004→1200|19.5%|2091383→2081771|-0.5%|9.65→11.40|8.14→8.10|
|igpu/1|high_1|967→1160|20.0%|1868454→1861596|-0.4%|10.05→12.60|7.68→9.30|
|igpu/1|far_0|8→8|0.0%|194494→120404|-38.1%|0.95→1.25|0.41→0.37|
|igpu/1|far_1|54→54|0.0%|449778→375688|-16.5%|1.00→1.60|0.81→0.79|
|igpu/1|far_2|43→47|9.3%|361544→288284|-20.3%|1.00→1.70|0.66→0.73|
|igpu/1|far_3|7→7|0.0%|117554→117554|0.0%|0.75→1.00|0.35→0.44|
|igpu/1|far_4|6→6|0.0%|117518→117518|0.0%|1.15→1.55|0.35→0.59|
|igpu/1|far_5|9→9|0.0%|118202→118202|0.0%|0.95→1.50|0.35→0.61|
|igpu/1|far_6|12→12|0.0%|118586→118586|0.0%|1.30→1.60|0.36→0.64|
|igpu/1|far_7|193→224|16.1%|840819→770157|-8.4%|2.80→3.60|1.99→3.15|
|igpu/1|street_extra_0|246→280|13.8%|737424→642737|-12.8%|4.10→4.25|3.87→2.32|
|igpu/1|street_extra_1|116→127|9.5%|603278→528148|-12.5%|2.00→2.60|1.88→2.43|
|igpu/1|street_extra_2|243→267|9.9%|1290078→1222490|-5.2%|2.95→3.65|3.86→3.69|
|igpu/1|street_extra_3|259→301|16.2%|854313→794408|-7.0%|3.85→3.60|3.14→3.17|
|igpu/1|street_extra_4|132→176|33.3%|581544→481267|-17.2%|2.80→2.60|3.05→2.28|
|igpu/2|pano_001_h270|261→335|28.4%|1993545→1862891|-6.6%|7.15→7.90|3.62→7.02|
|igpu/2|pano_001_h090|363→444|22.3%|2434772→2326278|-4.5%|7.65→7.95|6.41→5.27|
|igpu/2|pano_007_h090|469→588|25.4%|2653108→2600160|-2.0%|8.80→10.80|5.51→6.82|
|igpu/2|pano_014_h180|479→598|24.8%|2463006→2391134|-2.9%|10.30→10.95|6.68→6.48|
|igpu/2|pano_021_h270|465→605|30.1%|3062623→2894117|-5.5%|11.80→11.90|7.08→8.08|
|igpu/2|pano_055_h000|381→475|24.7%|2501593→2436693|-2.6%|7.10→10.70|4.52→5.97|
|igpu/2|pano_062_h090|332→426|28.3%|2050084→2003153|-2.3%|9.10→8.05|5.45→6.49|
|igpu/2|pano_085_h180|205→242|18.0%|1787600→1695970|-5.1%|6.05→7.30|3.35→4.56|
|igpu/2|pano_089_h270|632→837|32.4%|2787208→2748712|-1.4%|11.90→13.00|7.61→8.98|
|igpu/2|pano_092_h000|186→242|30.1%|1544883→1463730|-5.3%|5.05→5.45|2.99→3.18|
|igpu/2|pano_102_h090|397→499|25.7%|2165642→2022346|-6.6%|8.35→9.90|5.48→5.41|
|igpu/2|pano_141_h000|509→655|28.7%|2519665→2469255|-2.0%|10.90→14.50|7.26→9.89|
|igpu/2|pano_150_h090|408→510|25.0%|2321432→2247836|-3.2%|11.50→12.00|6.70→7.81|
|igpu/2|pano_190_h180|82→83|1.2%|825350→752276|-8.9%|4.85→3.25|2.92→1.65|
|igpu/2|pano_457_h270|252→317|25.8%|1821984→1745572|-4.2%|7.65→6.45|4.42→5.92|
|igpu/2|pano_071_h180|585→755|29.1%|2867640→2712336|-5.4%|10.45→13.00|7.15→7.84|
|igpu/2|cam_spawn|374→468|25.1%|2518070→2453260|-2.6%|10.30→9.95|5.38→6.00|
|igpu/2|cam_high_center|369→496|34.4%|2750958→2680579|-2.6%|9.65→10.85|5.26→6.79|
|igpu/2|cam_high_lake|212→248|17.0%|1854031→1743583|-6.0%|6.60→6.50|4.30→4.73|
|igpu/2|cam_street_low|249→316|26.9%|2069013→1950497|-5.7%|6.85→8.00|5.21→5.62|
|igpu/2|game_1|277→345|24.5%|2760639→2633653|-4.6%|7.80→9.65|5.17→4.43|
|igpu/2|game_3|311→393|26.4%|2934770→2878331|-1.9%|9.45→11.45|4.62→6.56|
|igpu/2|game_6|293→378|29.0%|2718323→2666273|-1.9%|8.80→7.30|4.76→4.05|
|igpu/2|game_8|192→240|25.0%|1351263→1256412|-7.0%|7.25→8.90|3.52→4.86|
|igpu/2|high_0|706→932|32.0%|2849445→2843527|-0.2%|12.70→16.45|7.74→10.39|
|igpu/2|high_1|674→897|33.1%|2722707→2715592|-0.3%|10.05→14.50|6.67→9.42|
|igpu/2|far_0|47→49|4.3%|648852→576262|-11.2%|1.55→2.45|1.02→1.02|
|igpu/2|far_1|193→242|25.4%|1303972→1221276|-6.3%|3.90→5.25|3.66→2.79|
|igpu/2|far_2|168→203|20.8%|816698→729734|-10.6%|3.35→5.50|2.42→3.54|
|igpu/2|far_3|8→8|0.0%|283172→283172|0.0%|1.10→0.90|0.45→0.45|
|igpu/2|far_4|56→66|17.9%|532586→371489|-30.2%|1.95→3.10|0.84→1.12|
|igpu/2|far_5|12→12|0.0%|287035→287035|0.0%|1.00→1.95|0.53→0.84|
|igpu/2|far_6|23→23|0.0%|383602→309512|-19.3%|1.70→1.95|0.67→0.56|
|igpu/2|far_7|421→563|33.7%|1687559→1627773|-3.5%|9.40→8.30|5.94→5.37|
|igpu/2|street_extra_0|204→248|21.6%|1447295→1359583|-6.1%|6.20→4.30|7.49→3.03|
|igpu/2|street_extra_1|115→132|14.8%|1164264→1084639|-6.8%|5.80→2.95|5.24→1.56|
|igpu/2|street_extra_2|210→250|19.0%|2280329→2180457|-4.4%|6.55→5.25|6.72→3.82|
|igpu/2|street_extra_3|212→257|21.2%|2003301→1931572|-3.6%|5.60→4.90|5.76→3.45|
|igpu/2|street_extra_4|133→162|21.8%|1232266→1099315|-10.8%|4.40→3.95|2.74→3.34|
|igpu/3|pano_001_h270|261→335|28.4%|1998822→1866594|-6.6%|6.35→10.65|3.78→7.99|
|igpu/3|pano_001_h090|363→444|22.3%|2442140→2330776|-4.6%|6.20→12.45|4.66→7.88|
|igpu/3|pano_007_h090|469→588|25.4%|2661416→2608468|-2.0%|8.20→11.95|4.91→8.66|
|igpu/3|pano_014_h180|479→598|24.8%|2487408→2415504|-2.9%|9.70→13.05|6.57→9.55|
|igpu/3|pano_021_h270|465→605|30.1%|3073579→2905073|-5.5%|8.20→13.10|4.86→9.04|
|igpu/3|pano_055_h000|381→475|24.7%|2505398→2440642|-2.6%|8.30→11.10|5.47→6.82|
|igpu/3|pano_062_h090|332→426|28.3%|2053739→2006676|-2.3%|6.35→8.95|5.40→5.27|
|igpu/3|pano_085_h180|205→242|18.0%|1792178→1700548|-5.1%|5.70→7.25|4.82→5.67|
|igpu/3|pano_089_h270|632→837|32.4%|2811434→2772938|-1.4%|12.75→17.05|8.22→11.67|
|igpu/3|pano_092_h000|186→242|30.1%|1546258→1465105|-5.2%|5.20→6.45|4.34→4.34|
|igpu/3|pano_102_h090|397→499|25.7%|2169625→2026197|-6.6%|8.15→12.25|4.62→8.08|
|igpu/3|pano_141_h000|509→655|28.7%|2530248→2479838|-2.0%|11.25→14.55|7.49→10.06|
|igpu/3|pano_150_h090|408→510|25.0%|2333416→2259496|-3.2%|10.35→13.00|6.83→7.86|
|igpu/3|pano_190_h180|82→83|1.2%|829750→756676|-8.8%|3.80→4.05|5.15→2.94|
|igpu/3|pano_457_h270|252→317|25.8%|1835473→1759061|-4.2%|8.55→8.05|7.41→6.93|
|igpu/3|pano_071_h180|585→755|29.1%|2896252→2740948|-5.4%|13.55→15.30|11.03→9.85|
|igpu/3|cam_spawn|374→468|25.1%|2521875→2457209|-2.6%|11.45→11.25|6.18→7.97|
|igpu/3|cam_high_center|369→496|34.4%|2760852→2689498|-2.6%|11.45→13.75|7.36→8.04|
|igpu/3|cam_high_lake|212→248|17.0%|1869206→1757072|-6.0%|7.45→9.00|5.61→5.84|
|igpu/3|cam_street_low|249→316|26.9%|2071834→1951744|-5.8%|7.45→8.70|7.74→6.86|
|igpu/3|game_1|277→345|24.5%|2767748→2639870|-4.6%|9.10→10.45|5.67→4.44|
|igpu/3|game_3|311→393|26.4%|2942086→2885647|-1.9%|9.40→13.70|4.88→7.10|
|igpu/3|game_6|293→378|29.0%|2721800→2669750|-1.9%|9.10→11.70|5.91→5.07|
|igpu/3|game_8|192→240|25.0%|1352976→1258125|-7.0%|9.55→8.30|5.44→4.53|
|igpu/3|high_0|706→932|32.0%|2873695→2867777|-0.2%|22.15→19.55|13.67→13.99|
|igpu/3|high_1|674→897|33.1%|2746933→2739818|-0.3%|20.60→18.70|13.62→11.63|
|igpu/3|far_0|47→49|4.3%|653252→580662|-11.1%|2.20→2.60|2.06→1.65|
|igpu/3|far_1|193→242|25.4%|1320936→1238240|-6.3%|3.60→5.45|3.37→4.74|
|igpu/3|far_2|168→203|20.8%|816876→729912|-10.6%|4.65→4.30|4.35→3.27|
|igpu/3|far_3|8→8|0.0%|283172→283172|0.0%|1.40→1.85|0.76→0.77|
|igpu/3|far_4|56→66|17.9%|532586→371489|-30.2%|2.15→3.05|1.38→1.04|
|igpu/3|far_5|12→12|0.0%|287035→287035|0.0%|1.10→2.20|0.77→1.12|
|igpu/3|far_6|23→23|0.0%|383602→309512|-19.3%|1.50→2.30|1.10→1.35|
|igpu/3|far_7|421→563|33.7%|1700263→1640474|-3.5%|9.75→12.05|7.17→7.18|
|igpu/3|street_extra_0|204→248|21.6%|1447619→1359583|-6.1%|7.65→7.50|5.47→5.81|
|igpu/3|street_extra_1|115→132|14.8%|1165367→1085742|-6.8%|5.15→5.05|3.91→4.89|
|igpu/3|street_extra_2|210→250|19.0%|2298801→2198785|-4.4%|7.20→7.40|6.33→7.33|
|igpu/3|street_extra_3|212→257|21.2%|2003723→1931994|-3.6%|5.75→6.75|4.07→5.31|
|igpu/3|street_extra_4|133→162|21.8%|1233965→1100558|-10.8%|5.00→5.95|3.62→4.77|
|dgpu/1|pano_001_h270|326→369|13.2%|1055467→990401|-6.2%|3.65→6.15|4.00→4.10|
|dgpu/1|pano_001_h090|461→535|16.1%|1307070→1262735|-3.4%|4.90→4.70|5.02→4.33|
|dgpu/1|pano_007_h090|627→720|14.8%|1554745→1519369|-2.3%|5.50→6.35|5.67→5.05|
|dgpu/1|pano_014_h180|622→719|15.6%|1684598→1651750|-1.9%|4.80→8.40|5.73→4.69|
|dgpu/1|pano_021_h270|592→694|17.2%|1644518→1590535|-3.3%|4.90→6.20|5.52→5.53|
|dgpu/1|pano_055_h000|484→576|19.0%|1447470→1399084|-3.3%|3.45→6.50|4.65→4.59|
|dgpu/1|pano_062_h090|430→511|18.8%|1108498→1058820|-4.5%|4.55→5.45|4.22→4.56|
|dgpu/1|pano_085_h180|235→266|13.2%|922920→859948|-6.8%|2.65→4.15|4.60→3.69|
|dgpu/1|pano_089_h270|858→1027|19.7%|1880554→1857648|-1.2%|8.30→11.15|5.43→6.19|
|dgpu/1|pano_092_h000|216→280|29.6%|873019→809177|-7.3%|2.70→4.05|4.65→4.35|
|dgpu/1|pano_102_h090|514→606|17.9%|1247276→1201295|-3.7%|5.30→6.30|4.98→5.09|
|dgpu/1|pano_141_h000|686→817|19.1%|1469289→1443408|-1.8%|9.00→7.55|6.12→5.48|
|dgpu/1|pano_150_h090|526→610|16.0%|1493570→1448542|-3.0%|4.95→5.65|4.53→5.42|
|dgpu/1|pano_190_h180|68→70|2.9%|468060→394986|-15.6%|1.75→2.25|3.05→2.69|
|dgpu/1|pano_457_h270|297→337|13.5%|1092119→1023849|-6.3%|4.45→4.20|5.00→5.11|
|dgpu/1|pano_071_h180|769→894|16.3%|1835261→1787658|-2.6%|5.55→10.40|5.10→6.72|
|dgpu/1|cam_spawn|463→552|19.2%|1384503→1331922|-3.8%|6.25→7.35|5.26→5.19|
|dgpu/1|cam_high_center|480→591|23.1%|1428070→1385075|-3.0%|5.20→6.40|4.29→4.92|
|dgpu/1|cam_high_lake|239→258|7.9%|987076→916828|-7.1%|4.10→4.25|4.11→3.65|
|dgpu/1|cam_street_low|302→343|13.6%|1060546→994701|-6.2%|3.20→4.05|4.04→4.34|
|dgpu/1|game_1|322→362|12.4%|1193736→1124062|-5.8%|4.35→4.20|4.25→4.27|
|dgpu/1|game_3|389→441|13.4%|1378685→1318433|-4.4%|4.45→5.40|4.19→5.34|
|dgpu/1|game_6|382→453|18.6%|1207248→1203649|-0.3%|4.80→5.75|4.88→4.65|
|dgpu/1|game_8|233→295|26.6%|680927→634626|-6.8%|4.45→4.00|3.21→4.15|
|dgpu/1|high_0|1004→1200|19.5%|2091383→2081771|-0.5%|7.30→10.75|5.27→7.12|
|dgpu/1|high_1|967→1160|20.0%|1868454→1861596|-0.4%|7.10→8.15|4.73→6.02|
|dgpu/1|far_0|8→8|0.0%|194494→120404|-38.1%|0.90→1.35|0.95→0.79|
|dgpu/1|far_1|54→54|0.0%|449778→375688|-16.5%|1.40→1.95|3.38→3.06|
|dgpu/1|far_2|43→47|9.3%|361544→288284|-20.3%|1.60→2.05|2.88→2.37|
|dgpu/1|far_3|7→7|0.0%|117554→117554|0.0%|1.20→1.20|1.27→1.37|
|dgpu/1|far_4|6→6|0.0%|117518→117518|0.0%|1.45→1.05|1.39→1.38|
|dgpu/1|far_5|9→9|0.0%|118202→118202|0.0%|1.40→1.35|1.40→1.39|
|dgpu/1|far_6|12→12|0.0%|118586→118586|0.0%|1.45→1.55|1.40→1.39|
|dgpu/1|far_7|193→224|16.1%|840819→770157|-8.4%|3.15→3.50|3.31→3.15|
|dgpu/1|street_extra_0|246→280|13.8%|737424→642737|-12.8%|4.20→5.35|3.49→3.93|
|dgpu/1|street_extra_1|116→127|9.5%|603278→528148|-12.5%|2.10→2.15|2.40→3.54|
|dgpu/1|street_extra_2|243→267|9.9%|1290078→1222490|-5.2%|2.90→3.60|4.51→4.36|
|dgpu/1|street_extra_3|259→301|16.2%|854313→794408|-7.0%|3.05→3.80|3.24→3.27|
|dgpu/1|street_extra_4|132→176|33.3%|581544→481267|-17.2%|2.20→2.60|2.68→2.50|
|dgpu/2|pano_001_h270|261→335|28.4%|1993545→1862891|-6.6%|7.60→8.75|5.87→2.90|
|dgpu/2|pano_001_h090|363→444|22.3%|2434772→2326278|-4.5%|8.20→9.60|4.18→6.28|
|dgpu/2|pano_007_h090|469→588|25.4%|2653108→2600160|-2.0%|8.60→7.75|5.91→5.96|
|dgpu/2|pano_014_h180|479→598|24.8%|2463006→2391134|-2.9%|8.30→9.70|5.90→6.45|
|dgpu/2|pano_021_h270|465→605|30.1%|3062623→2894117|-5.5%|8.00→9.95|4.35→6.89|
|dgpu/2|pano_055_h000|381→475|24.7%|2501593→2436693|-2.6%|7.85→11.40|4.74→6.02|
|dgpu/2|pano_062_h090|332→426|28.3%|2050084→2003153|-2.3%|8.60→8.00|3.88→4.86|
|dgpu/2|pano_085_h180|205→242|18.0%|1787600→1695970|-5.1%|6.00→5.75|3.87→3.79|
|dgpu/2|pano_089_h270|632→837|32.4%|2787208→2748712|-1.4%|15.10→14.80|8.96→9.75|
|dgpu/2|pano_092_h000|186→242|30.1%|1544883→1463730|-5.3%|6.55→7.05|3.55→3.35|
|dgpu/2|pano_102_h090|397→499|25.7%|2165642→2022346|-6.6%|7.15→9.30|4.48→4.24|
|dgpu/2|pano_141_h000|509→655|28.7%|2519665→2469255|-2.0%|11.95→13.55|7.00→7.87|
|dgpu/2|pano_150_h090|408→510|25.0%|2321432→2247836|-3.2%|8.05→10.35|5.63→5.94|
|dgpu/2|pano_190_h180|82→83|1.2%|825350→752276|-8.9%|3.40→3.65|2.40→2.32|
|dgpu/2|pano_457_h270|252→317|25.8%|1821984→1745572|-4.2%|5.85→6.85|4.51→2.22|
|dgpu/2|pano_071_h180|585→755|29.1%|2867640→2712336|-5.4%|13.30→13.30|9.45→8.34|
|dgpu/2|cam_spawn|374→468|25.1%|2518070→2453260|-2.6%|10.35→8.90|5.01→4.93|
|dgpu/2|cam_high_center|369→496|34.4%|2750958→2680579|-2.6%|9.90→8.95|4.76→5.89|
|dgpu/2|cam_high_lake|212→248|17.0%|1854031→1743583|-6.0%|5.40→7.30|3.49→3.90|
|dgpu/2|cam_street_low|249→316|26.9%|2069013→1950497|-5.7%|6.80→6.25|4.95→3.83|
|dgpu/2|game_1|277→345|24.5%|2760639→2633653|-4.6%|6.00→8.00|4.14→3.95|
|dgpu/2|game_3|311→393|26.4%|2934770→2878331|-1.9%|8.15→10.05|3.98→5.10|
|dgpu/2|game_6|293→378|29.0%|2718323→2666273|-1.9%|5.95→7.45|3.86→4.38|
|dgpu/2|game_8|192→240|25.0%|1351263→1256412|-7.0%|5.85→6.95|2.97→3.17|
|dgpu/2|high_0|706→932|32.0%|2849445→2843527|-0.2%|12.30→18.55|8.48→13.65|
|dgpu/2|high_1|674→897|33.1%|2722707→2715592|-0.3%|11.10→16.35|7.36→11.70|
|dgpu/2|far_0|47→49|4.3%|648852→576262|-11.2%|2.55→2.40|1.16→1.16|
|dgpu/2|far_1|193→242|25.4%|1303972→1221276|-6.3%|5.00→6.10|3.29→3.27|
|dgpu/2|far_2|168→203|20.8%|816698→729734|-10.6%|4.60→6.15|3.31→3.10|
|dgpu/2|far_3|8→8|0.0%|283172→283172|0.0%|1.05→1.00|0.84→0.93|
|dgpu/2|far_4|56→66|17.9%|532586→371489|-30.2%|2.45→2.70|2.36→1.53|
|dgpu/2|far_5|12→12|0.0%|287035→287035|0.0%|1.90→0.95|1.45→0.59|
|dgpu/2|far_6|23→23|0.0%|383602→309512|-19.3%|1.60→1.55|0.22→1.20|
|dgpu/2|far_7|421→563|33.7%|1687559→1627773|-3.5%|9.90→7.65|6.47→5.71|
|dgpu/2|street_extra_0|204→248|21.6%|1447295→1359583|-6.1%|5.55→6.85|3.87→4.13|
|dgpu/2|street_extra_1|115→132|14.8%|1164264→1084639|-6.8%|3.35→4.45|0.77→0.74|
|dgpu/2|street_extra_2|210→250|19.0%|2280329→2180457|-4.4%|5.45→4.55|3.69→4.09|
|dgpu/2|street_extra_3|212→257|21.2%|2003301→1931572|-3.6%|6.00→5.35|3.54→3.53|
|dgpu/2|street_extra_4|133→162|21.8%|1232266→1099315|-10.8%|4.35→5.80|4.53→2.06|
|dgpu/3|pano_001_h270|261→335|28.4%|1998822→1866594|-6.6%|4.90→5.95|4.69→3.23|
|dgpu/3|pano_001_h090|363→444|22.3%|2442140→2330776|-4.6%|7.30→6.00|4.52→6.00|
|dgpu/3|pano_007_h090|469→588|25.4%|2661416→2608468|-2.0%|12.25→7.40|8.20→5.54|
|dgpu/3|pano_014_h180|479→598|24.8%|2487408→2415504|-2.9%|9.25→9.70|5.11→6.39|
|dgpu/3|pano_021_h270|465→605|30.1%|3073579→2905073|-5.5%|10.35→7.85|5.98→5.79|
|dgpu/3|pano_055_h000|381→475|24.7%|2505398→2440642|-2.6%|8.20→9.90|5.29→5.60|
|dgpu/3|pano_062_h090|332→426|28.3%|2053739→2006676|-2.3%|6.55→6.85|4.32→4.80|
|dgpu/3|pano_085_h180|205→242|18.0%|1792178→1700548|-5.1%|4.85→5.30|3.67→3.99|
|dgpu/3|pano_089_h270|632→837|32.4%|2811434→2772938|-1.4%|11.00→13.20|7.00→9.93|
|dgpu/3|pano_092_h000|186→242|30.1%|1546258→1465105|-5.2%|5.25→5.20|3.34→3.39|
|dgpu/3|pano_102_h090|397→499|25.7%|2169625→2026197|-6.6%|9.65→7.00|4.09→4.85|
|dgpu/3|pano_141_h000|509→655|28.7%|2530248→2479838|-2.0%|12.40→12.85|6.35→7.57|
|dgpu/3|pano_150_h090|408→510|25.0%|2333416→2259496|-3.2%|8.80→10.85|5.27→6.77|
|dgpu/3|pano_190_h180|82→83|1.2%|829750→756676|-8.8%|4.40→4.00|2.33→2.16|
|dgpu/3|pano_457_h270|252→317|25.8%|1835473→1759061|-4.2%|7.20→7.35|4.44→3.09|
|dgpu/3|pano_071_h180|585→755|29.1%|2896252→2740948|-5.4%|10.00→16.25|7.32→10.58|
|dgpu/3|cam_spawn|374→468|25.1%|2521875→2457209|-2.6%|10.80→11.00|5.68→6.05|
|dgpu/3|cam_high_center|369→496|34.4%|2760852→2689498|-2.6%|8.10→13.15|4.33→8.50|
|dgpu/3|cam_high_lake|212→248|17.0%|1869206→1757072|-6.0%|5.50→8.65|3.59→4.21|
|dgpu/3|cam_street_low|249→316|26.9%|2071834→1951744|-5.8%|6.10→7.55|4.71→3.68|
|dgpu/3|game_1|277→345|24.5%|2767748→2639870|-4.6%|6.60→9.85|3.63→3.89|
|dgpu/3|game_3|311→393|26.4%|2942086→2885647|-1.9%|8.80→10.40|3.86→5.30|
|dgpu/3|game_6|293→378|29.0%|2721800→2669750|-1.9%|6.75→9.20|3.90→4.08|
|dgpu/3|game_8|192→240|25.0%|1352976→1258125|-7.0%|6.65→6.30|2.80→3.95|
|dgpu/3|high_0|706→932|32.0%|2873695→2867777|-0.2%|13.35→20.80|9.11→15.69|
|dgpu/3|high_1|674→897|33.1%|2746933→2739818|-0.3%|15.95→20.15|10.02→13.71|
|dgpu/3|far_0|47→49|4.3%|653252→580662|-11.1%|2.25→2.40|1.24→1.28|
|dgpu/3|far_1|193→242|25.4%|1320936→1238240|-6.3%|4.25→4.90|3.52→4.88|
|dgpu/3|far_2|168→203|20.8%|816876→729912|-10.6%|4.20→5.60|2.98→2.17|
|dgpu/3|far_3|8→8|0.0%|283172→283172|0.0%|1.05→1.65|0.97→1.23|
|dgpu/3|far_4|56→66|17.9%|532586→371489|-30.2%|1.95→2.40|1.26→2.34|
|dgpu/3|far_5|12→12|0.0%|287035→287035|0.0%|1.65→1.65|1.07→1.46|
|dgpu/3|far_6|23→23|0.0%|383602→309512|-19.3%|2.00→1.95|1.40→0.20|
|dgpu/3|far_7|421→563|33.7%|1700263→1640474|-3.5%|7.95→10.45|6.34→6.34|
|dgpu/3|street_extra_0|204→248|21.6%|1447619→1359583|-6.1%|5.45→6.20|3.66→3.11|
|dgpu/3|street_extra_1|115→132|14.8%|1165367→1085742|-6.8%|3.90→5.45|0.77→1.32|
|dgpu/3|street_extra_2|210→250|19.0%|2298801→2198785|-4.4%|6.85→6.45|4.14→3.89|
|dgpu/3|street_extra_3|212→257|21.2%|2003723→1931994|-3.6%|5.70→6.95|3.56→4.33|
|dgpu/3|street_extra_4|133→162|21.8%|1233965→1100558|-10.8%|4.45→7.05|3.82→2.69|

## Nguồn hình học nặng (baseline, xếp theo số tam giác được submit)

Đây là profile workload, chưa là thời gian GPU quy trách nhiệm cho từng mesh.

- Mesh: 346,010 tam giác.
- mesh_0: 329,734 tam giác.
- ground_local: 180,000 tam giác.
- props_bikes_far: 178,020 tam giác.
- props_furniture_far: 166,428 tam giác.
- props_market_over: 149,328 tam giác.
- props_clutter: 149,000 tam giác.
- props_lamp_glow: 105,768 tam giác.
- trees_xacu0: 94,620 tam giác.
- trees_xacu1: 91,956 tam giác.

## Cổng và phần còn lại

CHƯA ĐẠT D13. Chỉ giữ bộ đo, unit test và thí nghiệm tắt mặc định; không bật tối ưu từ một góc lợi. Phải đạt >=25% giảm call, >=30% giảm tri ở cả năm góc phố TIER1, không góc nào chậm hơn, cùng toàn bộ kiểm tra hình ảnh, rồi mới bật.

Chưa thực hiện/đạt: HLOD toàn bản đồ + texture mặt tiền nướng theo ô; chia cell cho các bộ instance có ownership riêng; screen-size LOD/fade cho đạo cụ theo ngưỡng pixel thực; PVS/query hữu ích trong cảnh động; giải phóng tài nguyên streaming có fallback nhìn xa; 8 góc xa đủ nội dung + zoom liên tục + đối chiếu vệ tinh/pano nội bộ toàn vùng; ngân sách toàn pipeline/TIER. Không giả lập số hoặc nhận đạt từ ảnh trống.

Raw JSON/PNG: C:/Users/Admin/hp-world-work/phaseD/d13-results/. CSV và tóm tắt được commit cùng báo cáo này: d13.csv, d13-summary.json.

Kiểm tra tự động: diag full=true, diag lite=true, tour 0 JS=true, query GPU tĩnh=true. Ma trận đủ=true; mục tiêu phố lite=false; không tăng call mọi góc=false; HLOD toàn vùng=false. Ảnh phải xem thủ công, không nhận đạt hình ảnh từ các boolean này.

Hash nguồn thống nhất=true; khớp checkout hiện tại=true. Nếu đổi nguồn, phải lưu riêng kết quả cũ/đo lại; D13_RESUME chỉ dùng trong cùng bản nguồn.

Các giới hạn bổ sung: CPU chỉ đo submit render, không gồm toàn bộ update/AI; fabfree=0 giữ buffer CPU cho kiểm kê nên không dùng số heap này để kết luận bộ nhớ điện thoại. WebGL không phân rã VRAM thật theo mesh; cấp phát tiến trình WDDM xem bảng dưới. Camera chơi thường CAM_MAX=36m; tám góc4200m là stress qua API QA/camera, chưa là kiểm tra thao tác zoom liên tục. Overture CSV thô hiện có ở checkout chính chỉ là hộp8×6km; pipeline RB cắt R_MAX1750. Muốn đủ WORLD55×32km cần dữ liệu/kiểm tra vùng rộng và HLOD bổ sung, không chỉ tăng far plane.

## Bộ nhớ WDDM đọc từ Windows

Mỗi15s đọc GPU-process, chọn adapter có TotalCommitted lớn nhất (GPU render), giữ counter gốc trong d13-gpu-memory.json. Số dưới là max **đã lấy mẫu**, gồm driver/RT và shared RAM; không phải tổng texture, không là peak chính xác theo từng góc, không so trực tiếp với ngân sách texture90MiB. Các đỉnh dedicated/shared độc lập, không cộng hai đỉnh. Monitor bắt đầu từ TIER2; beforeMemory/afterMemory bổ sung spot-check5 góc phố cho TIER1, không gộp vào A/B chính.

|GPU|quality|phase|mẫu|max dedicated MiB|max shared MiB|max committed MiB|
|---|---|---|---:|---:|---:|---:|
|dgpu|auto|after1|3|1836.36|860.13|2706.19|
|igpu|auto|before1|4|52.11|2932.59|2984.70|
|dgpu|auto|before2|8|1840.73|855.45|2706.66|
|igpu|auto|after1|8|52.61|2962.95|3015.56|
|dgpu|auto|after2|8|1845.32|905.21|2759.29|
|igpu|auto|before2|8|51.62|2789.33|2840.95|
|dgpu|auto|beforeExtra1|3|1632.94|843.20|2488.79|
|igpu|auto|after2|8|52.89|2789.35|2842.27|
|dgpu|auto|afterExtra1|2|1536.75|752.81|2301.86|
|dgpu|auto|beforeExtra2|2|1539.62|752.36|2304.19|
|igpu|auto|beforeExtra1|3|46.21|2502.52|2548.73|
|dgpu|auto|afterExtra2|4|1638.32|849.44|2502.35|
|igpu|auto|afterExtra1|2|43.23|2570.55|2612.32|
|dgpu|full|before1|7|1832.74|885.71|2700.52|
|igpu|auto|beforeExtra2|3|45.82|2675.73|2721.55|
|igpu|auto|afterExtra2|3|35.82|2516.93|2552.75|
|dgpu|full|after1|7|1839.89|885.36|2711.62|
|igpu|full|before1|7|50.23|2937.90|2988.13|
|dgpu|full|before2|8|1842.80|903.01|2755.34|
|igpu|full|after1|8|41.57|2970.91|3012.48|
|dgpu|full|after2|7|1728.10|899.48|2639.86|
|igpu|full|before2|7|41.15|2825.77|2866.92|
|igpu|full|after2|10|47.84|2958.41|3006.95|
|dgpu|full|beforeExtra1|3|1664.64|804.34|2482.96|
|dgpu|full|afterExtra1|4|1562.54|706.86|2274.61|
|dgpu|full|beforeExtra2|3|1595.31|780.85|2392.54|
|igpu|full|beforeExtra1|3|32.61|2608.75|2640.54|
|dgpu|full|afterExtra2|4|1669.52|850.16|2534.21|
|igpu|full|afterExtra1|3|30.91|2613.88|2644.79|
|dgpu|lite|beforeMemory|2|623.05|259.22|895.02|
|dgpu|lite|afterMemory|3|365.87|206.84|582.21|
|igpu|full|beforeExtra2|4|27.73|2727.30|2755.03|
|igpu|full|afterExtra2|3|25.80|2619.00|2644.80|
|igpu|lite|afterH|3|22.98|857.74|880.71|
|igpu|lite|beforeMemory|2|17.54|697.90|715.44|
|igpu|lite|afterMemory|2|24.98|799.32|824.30|

Không suy ra phần trăm tiết kiệm VRAM từ các mẫu WDDM thưa/cold-start này.
