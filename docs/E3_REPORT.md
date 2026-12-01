# E3 — dữ liệu đường lõi và stop ref 42 (2026-11-04)


**STATUS: NO-GO: cả b9, b7 và ref 42 đều trượt floor; đã revert mọi thay đổi sản phẩm.**

Không có phần sửa runtime được giữ. Kết quả cuối là runtime nền, cùng QA, bảng pin, test TODO có lý do và báo cáo. Mỗi phần đã đo riêng và composition đã đo trước khi loại. Theo quy tắc “If nothing passed its probes, revert, finish NO-GO, stop”, không chọn composition cho ma trận 66 job; không trình bày số CD11 như một lần chạy E3 mới.

Báo cáo sinh bằng `python3 tools/qa/cd12c/report.py`; raw và log tại `/work/evidence/e3/`. Không có npm dependencies, không tải mạng, không sửa mô phỏng/nhà/asset, không push.


## Reproducibility


Git trong hộp chỉ có snapshot `fe88e71`; không có object host `3c347219` hoặc ref `noibo`. Mọi kiểm diff dùng `fe88e71` và ghi rõ giới hạn này. Input được copy từ thư mục đính kèm chỉ đọc; hash lưu trong `reproducibility.json`.

`cd tools && node process_osm.mjs` trên nền sinh đúng SHA `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`; không thay đổi tracked runtime. Bảng trước sửa có 23 export, 1427 road slot, 63 tile, 772 control stop.

`base_tables.mjs` chèn phép quan sát ngay sau phép gán si thật trong một module ở bộ nhớ, giữ nguyên mọi phép dựng hình. Hash export là SHA-256(JSON.stringify(value)); per-tile hash dùng đúng byte typed arrays và thứ tự trường của displayHashes. Stop ghép bằng tâm junction làm tròn 0,1 m, heading và OSM ID; ref chỉ là nhãn.

| Replay file | Deterministic identity |
| --- | --- |
| harness/t3-b7.json.gz | True |
| harness/t3-b9.json.gz | True |
| harness/t1-b7.json.gz | True |
| harness/t1-b9.json.gz | True |
| harness/t1-b10.json.gz | True |
| harness/t1-b22.json.gz | True |
| harness/t3-b10.json.gz | True |
| harness/t3-b22.json.gz | True |
| matrix-15/t1-s1.json.gz | True |
| matrix-15/t1-s1.diag.json.gz | True |
| matrix-15/t3-s3.json.gz | True |
| matrix-15/t3-s3.diag.json.gz | True |

Chỉ bỏ provenance (`root`, `revision`, `sourceHashes`, `source`) và wall timing (`wallS`, `results[].fleet.ms`). Không bỏ trường traffic nào. `base-reproduction.json` ghi cả SHA raw; mọi tệp yêu cầu khớp.


## Diagnosis


**b9:** OSM 1529540425 và 1529540428 có hai node đầu/cuối chung; 1529540426/427 nối ngang, 427 có `motorcar=no`. Tags đều residential: không chứng minh được một way là bản sao lịch sử chỉ từ tag. Kết luận là hai thân đường 5,5 m không thể cùng tồn tại ở khoảng cách hiện tại. Giữ ngõ có tên trên đất và loại thân phía nước là giả thuyết dữ liệu đã thử, không phải chứng nhận bản đồ thực địa.

**b7:** OSM 240456236 là viaduct layer=1; 1113398658 là phố mặt đất, đi tới điểm phía tây khác. Không có căn cứ xoá trọn một way. Hai miệng đông cách nhau 11 m; chuỗi chặn thân xảy ra trước admission. Phép thử snap miệng phố vào đầu cầu giữ nguyên BRIDGE_WAYS nhưng vẫn làm đổi mesh xa và làm xấu floor; không giữ.

**T1 b10:** chuỗi đầu của episode dài nhất: van 380 trên cạnh 629 chờ leader scooter 273; scooter trên cùng cạnh chờ rollback từ van. Overlap scan không phát hiện cặp đường hai chiều không kề nhau bị chồng trong buffer. E1a (`traffic.js`) sở hữu leader/rollback recovery. ExitStorage xuất hiện sau, không phải first cause.

**T1 b22:** scooter 157 trên cạnh 411 dir 1 đã được control, xin quay đầu trên chính cạnh 411 dir 0; sedan 187 trên cạnh 111 chặn thân và hai xe chờ rollback. Scan không phát hiện cặp thân song song ngoài disc. E1a sở hữu quay đầu/rollback; E2a đối chiếu release của admission. Không sửa hai cell này trong E3.

| Way index | OSM ID | Water samples / all (spacing ≤2 m) |
| --- | --- | --- |
| 104 | 240456236 | 44/233 |
| 406 | 1113398658 | 0/70 |
| 407 | 1113398659 | 0/17 |
| 590 | 1529540425 | 30/62 |
| 591 | 1529540426 | 1/4 |
| 592 | 1529540427 | 1/4 |
| 593 | 1529540428 | 0/97 |

| Chain | Edges | Minimum separation m | hwA+hwB m |
| --- | --- | --- | --- |
| b7 | [199,505] | 3.73185 | 11.05 |
| b9 | [662,668] | 2.03321 | 5.5 |

`diagnosis.json.gz` giữ tags/nodes/raw geometry, terrain samples, first chains và mọi cặp quét. Khoảng cách dùng segment clipping giải tích theo capsule 60 m, trừ local/enclosing control discs; không lấy mẫu thưa để che overlap. `classify_targets.py` đọc frozen CD9/CD8, sau đó replay mới được chứng minh identical với floor. Chiều rộng graph fixture b7 là 5+6,05=11,05 m; deck render rộng 13 m nên tổng nửa bề rộng nhìn thấy là 12,55 m. Không đánh đồng hai hệ đo.


## Piece ledger và probe


| Piece | Commit | State | Revert | Raw label | Reason |
| --- | --- | --- | --- | --- | --- |
| b9 | ad451f3 | reverted | 8045e7e | e3-b9 | max giảm nhưng episode tăng |
| b7 | 555cd3d + c4fc8df | reverted | 6663958 + 03d1960 | e3-b7 | floor + r>1550 + STREETS scope |
| ref 42 | 3051ad8 | reverted | ee1b77b | e3-ref42 | harness + headline floor |
| composition | 3051ad8 snapshot | rejected | các revert ở trên | e3-all-attempt | không có phần được giữ |

Commit output b7 `c4fc8df` bổ sung kết quả sau khi generator bất đồng bộ kết thúc; lịch sử được giữ nguyên, không amend/squash. Các capture quá sớm bị loại khỏi chứng nhận và được liệt kê trong `artifact-notes.json`. Nguồn b7 riêng là counterfactual lấy các entry b9 từ output nền; sau đó chạy lại generator riêng chỉ có b7 để chứng minh từng byte của nguồn đã đo (b7-generator-identity.json). Source manifest và source patch giữ phép dựng này. File repo mapdata luôn chỉ do generator ghi.

B9: episode >120 s theo cạnh {'146': 352, '141': 1}, gần biên graph, không có blocker trong chuỗi dài nhất: mở được nút thắt làm lộ spur/recovery thuộc E1a. Không đổi timer hay observer để giảm số đếm. B7 đổi 492 primitive ngoài r=1550, tới r=1611.589014 m; STREETS đổi các entry [21, 22] xa vùng sửa. Không gửi dữ liệu ấy cho E6 vì đã revert.

Các delta buộc loại đều vượt 10%; không dùng noise waiver. Delta headline ref42 3,62% vẫn được báo, không được coi đạt và không cần seed bổ sung để cứu phần đã trượt các gate lớn hơn.

| Piece | Cell | Base max / episodes / cycles | Probe max / episodes / cycles | Safety |
| --- | --- | --- | --- | --- |
| e3-b9 | T1 b10 | [1332.25,123,27983] | [1332.25,123,27983] | 0 |
| e3-b9 | T1 b22 | [1763.75,28,35557] | [1763.75,28,35557] | 0 |
| e3-b9 | T1 b7 | [46.75,0,0] | [46.75,0,0] | 0 |
| e3-b9 | T1 b9 | [21.15000000000009,0,0] | [20.950000000000045,0,0] | 0 |
| e3-b9 | T3 b7 | [581.95,93,49871] | [581.95,93,49871] | 0 |
| e3-b9 | T3 b9 | [1782.65,300,79019] | [145.39999999999998,353,0] | 0 |
| e3-b7 | T1 b10 | [1332.25,123,27983] | [1332.25,123,27983] | 0 |
| e3-b7 | T1 b22 | [1763.75,28,35557] | [1763.75,28,35557] | 0 |
| e3-b7 | T1 b7 | [46.75,0,0] | [46.150000000000006,0,0] | 0 |
| e3-b7 | T1 b9 | [21.15000000000009,0,0] | [21.15000000000009,0,0] | 0 |
| e3-b7 | T3 b7 | [581.95,93,49871] | [715.75,246,54311] | 0 |
| e3-b7 | T3 b9 | [1782.65,300,79019] | [1782.65,300,79019] | 0 |
| e3-ref42 | T1 b10 | [1332.25,123,27983] | [1332.25,123,27983] | 0 |
| e3-ref42 | T1 b22 | [1763.75,28,35557] | [1763.75,28,35557] | 0 |
| e3-ref42 | T1 b7 | [46.75,0,0] | [46.75,0,0] | 0 |
| e3-ref42 | T1 b9 | [21.15000000000009,0,0] | [21.15000000000009,0,0] | 0 |
| e3-ref42 | T3 b7 | [581.95,93,49871] | [1161.15,62,77116] | 0 |
| e3-ref42 | T3 b9 | [1782.65,300,79019] | [809.95,407,24125] | 0 |
| e3-all-attempt | T1 b10 | [1332.25,123,27983] | [1332.25,123,27983] | 0 |
| e3-all-attempt | T1 b22 | [1763.75,28,35557] | [1763.75,28,35557] | 0 |
| e3-all-attempt | T1 b7 | [46.75,0,0] | [46.150000000000006,0,0] | 0 |
| e3-all-attempt | T1 b9 | [21.15000000000009,0,0] | [20.950000000000045,0,0] | 0 |
| e3-all-attempt | T3 b7 | [581.95,93,49871] | [419.15000000000003,191,73133] | 0 |
| e3-all-attempt | T3 b9 | [1782.65,300,79019] | [1275.45,367,25498] | 0 |

| Raw label | Harness cells | Headline cells | Maximum safety observation |
| --- | --- | --- | --- |
| e3-b9 | 6 | 6 | 0 |
| e3-b7 | 6 | 6 | 0 |
| e3-ref42 | 6 | 6 | 0 |
| e3-all-attempt | 6 | 6 | 0 |


### e3-b9 gateWorse


| Kind | Cell | Metric | Before | After | Delta % |
| --- | --- | --- | --- | --- | --- |
| harness | [3,9] | episodes | 300 | 353 | 17.66667 |


### e3-b7 gateWorse


| Kind | Cell | Metric | Before | After | Delta % |
| --- | --- | --- | --- | --- | --- |
| harness | [3,7] | max | 581.95 | 715.75 | 22.99167 |
| harness | [3,7] | episodes | 93 | 246 | 164.51613 |


### e3-ref42 gateWorse


| Kind | Cell | Metric | Before | After | Delta % |
| --- | --- | --- | --- | --- | --- |
| harness | [3,7] | max | 581.95 | 1161.15 | 99.52745 |
| harness | [3,9] | episodes | 300 | 407 | 35.66667 |
| headline | [15,1,1,0] | lock.max | 40.1 | 41.55 | 3.61596 |
| headline | [15,3,3,0] | lock.max | 45.8 | 53.8 | 17.46725 |


### e3-all-attempt gateWorse


| Kind | Cell | Metric | Before | After | Delta % |
| --- | --- | --- | --- | --- | --- |
| harness | [3,7] | episodes | 93 | 191 | 105.37634 |
| harness | [3,9] | episodes | 300 | 367 | 22.33333 |
| headline | [15,1,1,0] | lock.max | 40.1 | 41.55 | 3.61596 |
| headline | [15,3,3,0] | lock.max | 45.8 | 53.8 | 17.46725 |


## Target table và trạng thái cuối


Final runtime khớp toàn bộ source manifest của base-repro. Cột final dưới đây là giá trị nền đã replay trước sửa, được bảo toàn bằng exact source identity; **không phải e3-final full matrix**.

| Cell | Centre | Base max / episodes / cycles | Final restored | Live max / episode target | Met |
| --- | --- | --- | --- | --- | --- |
| T3 b7 | [-1274,635] | [581.95,93,49871] | [581.95,93,49871] | [305.95,293] | no repair |
| T3 b9 | [1376,77] | [1782.65,300,79019] | [1782.65,300,79019] | [171.75,236] | no repair |
| T1 b10 | [1002,-636] | [1332.25,123,27983] | [1332.25,123,27983] | [147.15,41] | no repair |
| T1 b22 | [1084.4618831413593,-998.5290905022151] | [1763.75,28,35557] | [1763.75,28,35557] | [933.05,29] | no repair |
| T1 b7 | [-1274,635] | [46.75,0,0] | [46.75,0,0] | guard / diagnostic | guard unchanged |
| T1 b9 | [1376,77] | [21.15000000000009,0,0] | [21.15000000000009,0,0] | guard / diagnostic | guard unchanged |
| T3 b10 | [1002,-636] | [165.15,29,24663] | [165.15,29,24663] | guard / diagnostic | no repair |
| T3 b22 | [1084.4618831413593,-998.5290905022151] | [1707.6000000000001,45,33230] | [1707.6000000000001,45,33230] | guard / diagnostic | no repair |


## 54 harness cells — frozen CD11 floor


Đọc lại raw 30-minute cells, không copy số từ tài liệu. “Final mới” không đo vì mọi piece đã bị loại ở probe; các hàng ngoài 8 replay chỉ là floor tham chiếu.

| Cell | Centre | Floor max s | Episodes >120 s | Cycles | Safety | Fresh E3 baseline replay |
| --- | --- | --- | --- | --- | --- | --- |
| T1 b0 | [1338,375] | 145.45 | 265 | 0 | 0 | False |
| T1 b1 | [1586,-31] | 1772.75 | 508 | 3024 | 0 | False |
| T1 b10 | [1002,-636] | 1332.25 | 123 | 27983 | 0 | True |
| T1 b11 | [385.04817584591046,-1533.9973419040257] | 8.45 | 0 | 0 | 0 | False |
| T1 b12 | [-891,400] | 14.15 | 0 | 0 | 0 | False |
| T1 b13 | [684,13] | 49.35 | 0 | 0 | 0 | False |
| T1 b14 | [1271,-489] | 1797.15 | 78 | 68662 | 0 | False |
| T1 b15 | [-1039,751] | 15.25 | 0 | 0 | 0 | False |
| T1 b16 | [430,1471] | 8.1 | 0 | 0 | 0 | False |
| T1 b17 | [24,789] | 581.55 | 48 | 0 | 0 | False |
| T1 b18 | [-838,1305] | 6.9 | 0 | 0 | 0 | False |
| T1 b19 | [-1475.1,-242.7] | 12.85 | 0 | 0 | 0 | False |
| T1 b2 | [-433,845] | 19.45 | 0 | 0 | 0 | False |
| T1 b20 | [119,1363] | 39.25 | 0 | 0 | 0 | False |
| T1 b21 | [308.1073825503356,181.9248322147651] | 90.8 | 0 | 0 | 0 | False |
| T1 b22 | [1084.4618831413593,-998.5290905022151] | 1763.75 | 28 | 35557 | 0 | True |
| T1 b23 | [-80,563] | 75.05 | 0 | 0 | 0 | False |
| T1 b24 | [-315,589] | 56.15 | 0 | 0 | 0 | False |
| T1 b25 | [-615,-353] | 1209.1 | 29 | 24342 | 0 | False |
| T1 b26 | [-179,-344] | 50.35 | 0 | 0 | 0 | False |
| T1 b3 | [-892,1039] | 10.55 | 0 | 0 | 0 | False |
| T1 b4 | [249,-395] | 64.85 | 0 | 0 | 0 | False |
| T1 b5 | [-587,1413] | 9.15 | 0 | 0 | 0 | False |
| T1 b6 | [5,-511] | 63.6 | 0 | 0 | 0 | False |
| T1 b7 | [-1274,635] | 46.75 | 0 | 0 | 0 | True |
| T1 b8 | [-271,-47] | 50.45 | 0 | 0 | 0 | False |
| T1 b9 | [1376,77] | 21.15 | 0 | 0 | 0 | True |
| T3 b0 | [1338,375] | 155.15 | 564 | 0 | 0 | False |
| T3 b1 | [1586,-31] | 1758.75 | 1107 | 372 | 0 | False |
| T3 b10 | [1002,-636] | 165.15 | 29 | 24663 | 0 | True |
| T3 b11 | [385.04817584591046,-1533.9973419040257] | 1077.3 | 35 | 0 | 0 | False |
| T3 b12 | [-891,400] | 69 | 0 | 1267 | 0 | False |
| T3 b13 | [684,13] | 69.15 | 0 | 0 | 0 | False |
| T3 b14 | [1271,-489] | 1799.95 | 304 | 143800 | 0 | False |
| T3 b15 | [-1039,751] | 27.95 | 0 | 0 | 0 | False |
| T3 b16 | [430,1471] | 4.55 | 0 | 0 | 0 | False |
| T3 b17 | [24,789] | 451.95 | 92 | 17439 | 0 | False |
| T3 b18 | [-838,1305] | 8.55 | 0 | 0 | 0 | False |
| T3 b19 | [-1475.1,-242.7] | 422.75 | 660 | 31631 | 0 | False |
| T3 b2 | [-433,845] | 48.35 | 0 | 0 | 0 | False |
| T3 b20 | [119,1363] | 47.75 | 0 | 0 | 0 | False |
| T3 b21 | [308.1073825503356,181.9248322147651] | 90.75 | 0 | 1 | 0 | False |
| T3 b22 | [1084.4618831413593,-998.5290905022151] | 1707.6 | 45 | 33230 | 0 | True |
| T3 b23 | [-80,563] | 131.25 | 8 | 285 | 0 | False |
| T3 b24 | [-315,589] | 145.15 | 44 | 11511 | 0 | False |
| T3 b25 | [-615,-353] | 1705.95 | 185 | 69625 | 0 | False |
| T3 b26 | [-179,-344] | 1148.05 | 388 | 75148 | 0 | False |
| T3 b3 | [-892,1039] | 21.65 | 0 | 0 | 0 | False |
| T3 b4 | [249,-395] | 145.55 | 481 | 14255 | 0 | False |
| T3 b5 | [-587,1413] | 5.6 | 0 | 0 | 0 | False |
| T3 b6 | [5,-511] | 898.5 | 105 | 18026 | 0 | False |
| T3 b7 | [-1274,635] | 581.95 | 93 | 49871 | 0 | True |
| T3 b8 | [-271,-47] | 52.75 | 0 | 0 | 0 | False |
| T3 b9 | [1376,77] | 1782.65 | 300 | 79019 | 0 | True |


## 36 headline cells — floor và toàn bộ probe


Mỗi ô ghi max / episodes >120 s / cycleSamples. — là không chạy; không thay bằng 0. Safety của từng raw probe được giữ trong summary và AB.

| Minutes/Tier/Seed/Area | CD11 floor | e3-b9 | e3-b7 | e3-ref42 | e3-all-attempt |
| --- | --- | --- | --- | --- | --- |
| [15,1,1,"Centre"] | [40.1,0,0] | [40.1,0,0] | [40.1,0,0] | [41.55,0,0] | [41.55,0,0] |
| [15,1,1,"ĐBP"] | [64.95,0,0] | [64.95,0,0] | [64.95,0,0] | [64.95,0,0] | [64.95,0,0] |
| [15,1,1,"Cầu Đất"] | [71.2,0,0] | [71.2,0,0] | [71.2,0,0] | [69.5,0,0] | [69.5,0,0] |
| [15,1,2,"Centre"] | [38.95,0,0] | — | — | — | — |
| [15,1,2,"ĐBP"] | [52.8,0,0] | — | — | — | — |
| [15,1,2,"Cầu Đất"] | [60.55,0,0] | — | — | — | — |
| [15,1,3,"Centre"] | [41.2,0,0] | — | — | — | — |
| [15,1,3,"ĐBP"] | [66.6,0,0] | — | — | — | — |
| [15,1,3,"Cầu Đất"] | [58.55,0,0] | — | — | — | — |
| [15,3,1,"Centre"] | [46.8,0,0] | — | — | — | — |
| [15,3,1,"ĐBP"] | [65.6,0,0] | — | — | — | — |
| [15,3,1,"Cầu Đất"] | [55,0,0] | — | — | — | — |
| [15,3,2,"Centre"] | [53.6,0,0] | — | — | — | — |
| [15,3,2,"ĐBP"] | [64.95,0,0] | — | — | — | — |
| [15,3,2,"Cầu Đất"] | [52.1,0,0] | — | — | — | — |
| [15,3,3,"Centre"] | [45.8,0,0] | [45.8,0,0] | [45.8,0,0] | [53.8,0,0] | [53.8,0,0] |
| [15,3,3,"ĐBP"] | [148.7,16,3053] | [148.7,16,3053] | [148.7,16,3053] | [148.7,16,3053] | [148.7,16,3053] |
| [15,3,3,"Cầu Đất"] | [74.5,0,0] | [74.5,0,0] | [74.5,0,0] | [74.5,0,0] | [74.5,0,0] |
| [30,1,1,"Centre"] | [42.5,0,0] | — | — | — | — |
| [30,1,1,"ĐBP"] | [64.95,0,1] | — | — | — | — |
| [30,1,1,"Cầu Đất"] | [71.2,0,0] | — | — | — | — |
| [30,1,2,"Centre"] | [38.95,0,0] | — | — | — | — |
| [30,1,2,"ĐBP"] | [52.8,0,0] | — | — | — | — |
| [30,1,2,"Cầu Đất"] | [62.9,0,0] | — | — | — | — |
| [30,1,3,"Centre"] | [41.2,0,0] | — | — | — | — |
| [30,1,3,"ĐBP"] | [66.6,0,0] | — | — | — | — |
| [30,1,3,"Cầu Đất"] | [58.55,0,0] | — | — | — | — |
| [30,3,1,"Centre"] | [47,0,0] | — | — | — | — |
| [30,3,1,"ĐBP"] | [68.5,0,0] | — | — | — | — |
| [30,3,1,"Cầu Đất"] | [55,0,0] | — | — | — | — |
| [30,3,2,"Centre"] | [53.6,0,0] | — | — | — | — |
| [30,3,2,"ĐBP"] | [64.95,0,0] | — | — | — | — |
| [30,3,2,"Cầu Đất"] | [68.85,0,0] | — | — | — | — |
| [30,3,3,"Centre"] | [48.8,0,0] | — | — | — | — |
| [30,3,3,"ĐBP"] | [148.7,16,3053] | — | — | — | — |
| [30,3,3,"Cầu Đất"] | [80.3,0,0] | — | — | — | — |


## Three-seed D means


Ba seed chỉ đầy đủ trong floor đính kèm. Probe có một seed mỗi tier; DMeanFailures=[] trong probe không chứng minh full D gate. Không có mean E3 mới và không có tuyên bố pass full A/B.

| Minutes | Tier | Area | Metric | Floor mean (3 seeds) | E3 chosen composition mean |
| --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | D1 | 32 | — |
| 15 | 1 | Centre | D2 | 0 | — |
| 15 | 1 | Centre | D3 | 0 | — |
| 15 | 1 | Centre | D3s | 1.2 | — |
| 15 | 1 | Centre | D4 | 11.03644 | — |
| 15 | 1 | Centre | D5mean | 20.2 | — |
| 15 | 1 | Centre | D5p90 | 41.46667 | — |
| 15 | 1 | Centre | D5max | 98.03333 | — |
| 15 | 1 | Centre | D6 | 720.66667 | — |
| 15 | 1 | Centre | D8 | 0 | — |
| 15 | 1 | ĐBP | D1 | 48 | — |
| 15 | 1 | ĐBP | D2 | 1.33333 | — |
| 15 | 1 | ĐBP | D3 | 0 | — |
| 15 | 1 | ĐBP | D3s | 5.26667 | — |
| 15 | 1 | ĐBP | D4 | 7.5656 | — |
| 15 | 1 | ĐBP | D5mean | 21.33333 | — |
| 15 | 1 | ĐBP | D5p90 | 38.9 | — |
| 15 | 1 | ĐBP | D5max | 61.76667 | — |
| 15 | 1 | ĐBP | D6 | 922 | — |
| 15 | 1 | ĐBP | D8 | 0 | — |
| 15 | 1 | Cầu Đất | D1 | 48 | — |
| 15 | 1 | Cầu Đất | D2 | 0.33333 | — |
| 15 | 1 | Cầu Đất | D3 | 0 | — |
| 15 | 1 | Cầu Đất | D3s | 79.6 | — |
| 15 | 1 | Cầu Đất | D4 | 15.73492 | — |
| 15 | 1 | Cầu Đất | D5mean | 24.26667 | — |
| 15 | 1 | Cầu Đất | D5p90 | 50.23333 | — |
| 15 | 1 | Cầu Đất | D5max | 117.16667 | — |
| 15 | 1 | Cầu Đất | D6 | 724 | — |
| 15 | 1 | Cầu Đất | D8 | 0 | — |
| 15 | 3 | Centre | D1 | 32 | — |
| 15 | 3 | Centre | D2 | 0 | — |
| 15 | 3 | Centre | D3 | 0 | — |
| 15 | 3 | Centre | D3s | 2.3 | — |
| 15 | 3 | Centre | D4 | 10.88533 | — |
| 15 | 3 | Centre | D5mean | 17.7 | — |
| 15 | 3 | Centre | D5p90 | 32.76667 | — |
| 15 | 3 | Centre | D5max | 64.13333 | — |
| 15 | 3 | Centre | D6 | 1170.33333 | — |
| 15 | 3 | Centre | D8 | 0 | — |
| 15 | 3 | ĐBP | D1 | 48 | — |
| 15 | 3 | ĐBP | D2 | 13.33333 | — |
| 15 | 3 | ĐBP | D3 | 19.66667 | — |
| 15 | 3 | ĐBP | D3s | 715.8 | — |
| 15 | 3 | ĐBP | D4 | 10.80957 | — |
| 15 | 3 | ĐBP | D5mean | 25.3 | — |
| 15 | 3 | ĐBP | D5p90 | 46.3 | — |
| 15 | 3 | ĐBP | D5max | 123.56667 | — |
| 15 | 3 | ĐBP | D6 | 1877.66667 | — |
| 15 | 3 | ĐBP | D8 | 0.66667 | — |
| 15 | 3 | Cầu Đất | D1 | 48 | — |
| 15 | 3 | Cầu Đất | D2 | 1.33333 | — |
| 15 | 3 | Cầu Đất | D3 | 6.33333 | — |
| 15 | 3 | Cầu Đất | D3s | 104.06667 | — |
| 15 | 3 | Cầu Đất | D4 | 17.17959 | — |
| 15 | 3 | Cầu Đất | D5mean | 24.76667 | — |
| 15 | 3 | Cầu Đất | D5p90 | 46.53333 | — |
| 15 | 3 | Cầu Đất | D5max | 114.36667 | — |
| 15 | 3 | Cầu Đất | D6 | 1076.66667 | — |
| 15 | 3 | Cầu Đất | D8 | 0 | — |
| 30 | 1 | Centre | D1 | 32 | — |
| 30 | 1 | Centre | D2 | 0 | — |
| 30 | 1 | Centre | D3 | 0 | — |
| 30 | 1 | Centre | D3s | 1.26667 | — |
| 30 | 1 | Centre | D4 | 10.55733 | — |
| 30 | 1 | Centre | D5mean | 18.26667 | — |
| 30 | 1 | Centre | D5p90 | 35.66667 | — |
| 30 | 1 | Centre | D5max | 98.03333 | — |
| 30 | 1 | Centre | D6 | 1468.33333 | — |
| 30 | 1 | Centre | D8 | 0 | — |
| 30 | 1 | Centre | D7late | 49.55556 | — |
| 30 | 1 | Centre | D7stopped29 | 0 | — |
| 30 | 1 | ĐBP | D1 | 48 | — |
| 30 | 1 | ĐBP | D2 | 2 | — |
| 30 | 1 | ĐBP | D3 | 0 | — |
| 30 | 1 | ĐBP | D3s | 8.06667 | — |
| 30 | 1 | ĐBP | D4 | 7.07812 | — |
| 30 | 1 | ĐBP | D5mean | 21.4 | — |
| 30 | 1 | ĐBP | D5p90 | 39.06667 | — |
| 30 | 1 | ĐBP | D5max | 62.23333 | — |
| 30 | 1 | ĐBP | D6 | 1814.66667 | — |
| 30 | 1 | ĐBP | D8 | 0 | — |
| 30 | 1 | ĐBP | D7late | 59.61111 | — |
| 30 | 1 | ĐBP | D7stopped29 | 0 | — |
| 30 | 1 | Cầu Đất | D1 | 48 | — |
| 30 | 1 | Cầu Đất | D2 | 1.66667 | — |
| 30 | 1 | Cầu Đất | D3 | 1.33333 | — |
| 30 | 1 | Cầu Đất | D3s | 177.8 | — |
| 30 | 1 | Cầu Đất | D4 | 16.19314 | — |
| 30 | 1 | Cầu Đất | D5mean | 24.86667 | — |
| 30 | 1 | Cầu Đất | D5p90 | 49.8 | — |
| 30 | 1 | Cầu Đất | D5max | 129.63333 | — |
| 30 | 1 | Cầu Đất | D6 | 1453.33333 | — |
| 30 | 1 | Cầu Đất | D8 | 0 | — |
| 30 | 1 | Cầu Đất | D7late | 49.5 | — |
| 30 | 1 | Cầu Đất | D7stopped29 | 0 | — |
| 30 | 3 | Centre | D1 | 32 | — |
| 30 | 3 | Centre | D2 | 0 | — |
| 30 | 3 | Centre | D3 | 0 | — |
| 30 | 3 | Centre | D3s | 8.06667 | — |
| 30 | 3 | Centre | D4 | 10.82489 | — |
| 30 | 3 | Centre | D5mean | 17.36667 | — |
| 30 | 3 | Centre | D5p90 | 32.06667 | — |
| 30 | 3 | Centre | D5max | 65.5 | — |
| 30 | 3 | Centre | D6 | 2366 | — |
| 30 | 3 | Centre | D8 | 0 | — |
| 30 | 3 | Centre | D7late | 82.11111 | — |
| 30 | 3 | Centre | D7stopped29 | 0 | — |
| 30 | 3 | ĐBP | D1 | 48 | — |
| 30 | 3 | ĐBP | D2 | 13.66667 | — |
| 30 | 3 | ĐBP | D3 | 19.66667 | — |
| 30 | 3 | ĐBP | D3s | 775.06667 | — |
| 30 | 3 | ĐBP | D4 | 10.40524 | — |
| 30 | 3 | ĐBP | D5mean | 25 | — |
| 30 | 3 | ĐBP | D5p90 | 45.83333 | — |
| 30 | 3 | ĐBP | D5max | 123.56667 | — |
| 30 | 3 | ĐBP | D6 | 3810.33333 | — |
| 30 | 3 | ĐBP | D8 | 0.66667 | — |
| 30 | 3 | ĐBP | D7late | 129.72222 | — |
| 30 | 3 | ĐBP | D7stopped29 | 0 | — |
| 30 | 3 | Cầu Đất | D1 | 48 | — |
| 30 | 3 | Cầu Đất | D2 | 2.33333 | — |
| 30 | 3 | Cầu Đất | D3 | 11.66667 | — |
| 30 | 3 | Cầu Đất | D3s | 185.43333 | — |
| 30 | 3 | Cầu Đất | D4 | 16.78372 | — |
| 30 | 3 | Cầu Đất | D5mean | 25.7 | — |
| 30 | 3 | Cầu Đất | D5p90 | 48.16667 | — |
| 30 | 3 | Cầu Đất | D5max | 124.06667 | — |
| 30 | 3 | Cầu Đất | D6 | 2152.66667 | — |
| 30 | 3 | Cầu Đất | D8 | 0 | — |
| 30 | 3 | Cầu Đất | D7late | 73.72222 | — |
| 30 | 3 | Cầu Đất | D7stopped29 | 0 | — |


## Scope, stop stripe và renumbering


| Source | Changed exports | Changed entry indices | Changed tiles | si identical | Buildings file identical |
| --- | --- | --- | --- | --- | --- |
| b9 | ["ROADS_DT"] | {"ROADS_DT":[590,591,592],"BRIDGE_WAYS":[],"STREETS":[],"INTERSECTIONS":[],"MEDIANS":[]} | ["3,0","2,0"] | True | True |
| data-composition | ["ROADS_DT","STREETS"] | {"ROADS_DT":[406,590,591,592],"BRIDGE_WAYS":[],"STREETS":[21,22],"INTERSECTIONS":[],"MEDIANS":[]} | ["-4,0","-4,1","3,0","2,0"] | True | True |

Một điểm được graph/roadnet bỏ, street_fit không tạo giá trị nonfinite. b9 không primitive đổi ngoài r=1550. B7 giữ BRIDGE_WAYS/ROADS_DT[104] nhưng primitive ngoài lõi đổi nên trượt scope.

Ref42 riêng: số đo chuẩn nằm trong ref42-measured.json và bảng dưới; mọi stop khác khớp geometry key. tests/ref42-isolated.tap.gz đạt trước revert. Hiện line đã trở lại vị trí nền. Không có roadtex stripe thứ hai trong phương án.

`data-renumbering.json.gz` ghi đầy đủ old key → new key và geometry cho thử b7+b9: 170 edge đổi số, 13 edge bị thay/loại và 5 edge thêm. Sau revert `final-renumbering.json.gz`: mọi số đếm đổi bằng0; E1a/E2a không cần repin cho kết quả cuối.

| Old controls | Attempt controls | OSM | Geometry |
| --- | --- | --- | --- |
| [1242,1243] | [1244,1245] | 1414670492 | [[-64.93822479248047,85.29383087158203],[-211,116]] |
| [1342,1343] | [1326,1327] | 1529542321 | [[643.0211181640625,-1.9774242639541626],[670.0823364257812,24.929410934448242]] |
| [1344,1345] | [1328,1329] | 1529542322 | [[684,13],[670.0823364257812,24.929410934448242]] |
| [1346,1347] | [1330,1331] | 1529542322 | [[670.0823364257812,24.929410934448242],[656,37]] |

Test overlap/ref42 đã đỏ trên base (4 và 2 failure); sau revert 6 assertion chưa giải quyết được đánh TODO có nguyên nhân/số đo, chạy lại assertion đỏ bằng `E3_REJECTED_TESTS=1`. Test scope và mọi stop khác vẫn chạy bình thường. `tests/final-focused.tap.gz` ghi 5 pass,0 fail,6 TODO; đây không phải nghiệm thu sửa lỗi.

Kiểm bổ sung cặp kề nhau của b7 sau phép snap: [{"edges":[199,505],"separation":0.5759216760902298,"halfWidths":11.05}]. Việc test loại non-adjacent xanh sau snap không chứng minh hết chồng vật lý. Hai cặp kề nhau b9 chỉ tiếp xúc ngay node chung, không phải bằng chứng thân song song còn trùng. Raw trong attempt-overlaps.json.gz.

| Focused raw TAP | Tests | Pass | Fail | TODO |
| --- | --- | --- | --- | --- |
| overlap-base | 5 | 1 | 4 | 0 |
| ref42-base | 3 | 1 | 2 | 0 |
| b9-verified | 5 | 5 | 0 | 0 |
| b7-generated | 9 | 7 | 2 | 0 |
| ref42-isolated | 3 | 3 | 0 | 0 |
| final-focused | 11 | 5 | 0 | 6 |

| Stop base s | Stop attempt s | Stripe XZ | STOP vertices | Changed controls |
| --- | --- | --- | --- | --- |
| 133.80921 | 140.20812 | [-57.38816539689756,170.69022550934355] | 4 | 1 |

| Isolated piece | Renumbered edges | Removed/replaced edges | New edges | Full geometry mapping |
| --- | --- | --- | --- | --- |
| b7 | 180 | 3 | 4 | b7-renumbering.json.gz |
| b9 | 17 | 10 | 1 | b9-renumbering.json.gz |

Final changed tiles: []; export/line/pole identity: {"exports":true,"signalLines":true,"poles":true}


## CITYX regeneration và audit


| Run | Files | Byte identical | Cell payload identity | Different files |
| --- | --- | --- | --- | --- |
| base | 105 | True | 104 | [] |

| Run | Files | Byte identical | Cell payload identity | Different files |
| --- | --- | --- | --- | --- |
| candidate | 105 | True | 104 | [] |

| Verified meshes | Missing core triangles | Core retained |
| --- | --- | --- |
| 223 | 0 | 148693 |

| Junction cells | Stale |
| --- | --- |
| 104 | 0 |

Candidate ở phép tái sinh cuối là runtime đã revert. Không copy manifest/payload nào; không có handoff E6. Nếu gzip khác, payload và mọi trường manifest khác được liệt kê trong JSON reproduction; không coi khác compression là thay geometry.


## Waterbfs


Số dòng `TỚI ĐƯỢC`: 5; exit: 0. Log đầy đủ: `logs/waterbfs.log`. Không commit water_debug.png.


## CPU per tier và area


| Tier | Pairs | Pooled mean paired delta % | Gate ≤5% |
| --- | --- | --- | --- |
| 1 | 4 | 7.29034 | False |
| 2 | 4 | -5.8345 | True |

| Tier | Area | Base CPU ms/step | Restored CPU ms/step | Mean paired delta % | State hashes equal |
| --- | --- | --- | --- | --- | --- |
| 1 | Centre | 2.06092 | 2.35665 | 11.56528 | True |
| 1 | ĐBP | 1.34266 | 1.37422 | 2.79918 | True |
| 1 | Cầu Đất | 1.23258 | 1.31722 | 8.42908 | True |
| 2 | Centre | 3.09483 | 3.36851 | 9.32105 | True |
| 2 | ĐBP | 3.11788 | 2.53018 | -14.81243 | True |
| 2 | Cầu Đất | 2.39517 | 2.12382 | -10.48661 | True |

Cặp AB/BA liên tiếp, mọi cặp được giữ; CPU chỉ update(), quiet-start giữ đủ5slot. Hai phía runtime identical sau revert: chênh lệch là quan sát của hộp, không tuyên bố tối ưu. CPU gate provisional; Claude chạy lại4+4pairs trên host yên tĩnh khi merge, lần đó quyết định gate. Không dùng SwiftShader để đo perf.


## Base-vs-final tests


| Run | Complete | Files | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base-e3-all | True | 396 | 2416 | 2328 | 59 | 29 | 0 |
| e3-final-all | True | 399 | 2427 | 2335 | 59 | 27 | 6 |
| e3-final-strict | True | 33 | 135 | 129 | 0 | 0 | 6 |

| New failures | Inherited | Resolved | Missing base files | Pass comparison |
| --- | --- | --- | --- | --- |
| 0 | 59 | 0 | 0 | True |

| New failure name |
| --- |

| Inherited failure name |
| --- |
| tests/a12_n2_split.test.mjs :: tests/a12_n2_split.test.mjs |
| tests/a13_2d.test.mjs :: tests/a13_2d.test.mjs |
| tests/a16a_facade.test.mjs :: tests/a16a_facade.test.mjs |
| tests/a2_npc4_textures.test.mjs :: resize uses premultiplied alpha and dilation does not grow cutout coverage |
| tests/a3_n1_shoes.test.mjs :: full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| tests/a3_n1_shoes.test.mjs :: full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| tests/a3_n1_shoes.test.mjs :: lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| tests/a3_n1_shoes.test.mjs :: lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| tests/a4_cde_art.test.mjs :: tests/a4_cde_art.test.mjs |
| tests/a7_audio.test.mjs :: A7 serializer is byte-identical to the supplied base package output |
| tests/act_compact.test.mjs :: activities retain actual state counts and every authored coach key |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 pinned local assets commit contains every exact full/lite blob |
| tests/char/n2_b2.test.mjs :: B2 protects any triangle corner strictly above .30 joint weight |
| tests/char/n2_b2.test.mjs :: B2 repack removes dead bytes and retains strided accessor values |
| tests/j5_fidelity.test.mjs :: tests/j5_fidelity.test.mjs |
| tests/ld_invite.test.mjs :: first page code transfer delta stays under 10 KiB and art references have provenance |
| tests/ld_queue_frontage.test.mjs :: tests/ld_queue_frontage.test.mjs |
| tests/ld_queue_server.test.mjs :: tests/ld_queue_server.test.mjs |
| tests/net/economy_review.test.mjs :: all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole |
| tests/net/helmet_relb_regression.test.mjs :: shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent |
| tests/net/helmet_relb_regression.test.mjs :: shipped actor spawn timing sample (owned geometry, 30 fresh clones) |
| tests/net/helmet_remote_relb.test.mjs :: local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset |
| tests/net/icons.test.mjs :: manifest and favicon reference exact approved F3 branded derivatives |
| tests/pages/build_pages.test.mjs :: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| tests/preship_fixset.test.mjs :: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice |
| tests/tour_overlay_policy.test.mjs :: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock |
| tests/ui3_brand.test.mjs :: tests/ui3_brand.test.mjs |

Chênh số pass/skip ở test cũ (asset lite đã có trong final copy): [{"file":"tests/j12bH_pose.test.mjs","base":{"tests":4,"pass":2,"fail":0,"cancelled":0,"skipped":2,"todo":0},"final":{"tests":4,"pass":4,"fail":0,"cancelled":0,"skipped":0,"todo":0}}]

Fresh `tests/mapdata_repro.test.mjs` with all attached inputs: exit 0; raw TAP in `logs/mapdata-repro.log`.


## Shots


| Shot | Entered / pass | JS errors | Failed JS | Failed GLB | PNG |
| --- | --- | --- | --- | --- | --- |
| e3-base-b7 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-base-b7/01.png"] |
| e3-base-b9 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-base-b9/01.png"] |
| e3-base-ref42 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-base-ref42/01.png"] |
| e3-final-b7 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-final-b7/01.png"] |
| e3-final-b9 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-final-b9/01.png"] |
| e3-final-ref42 | True | 0 | 0 | 0 | ["evidence/e3/shots/e3-final-ref42/01.png"] |

Cùng camera,640×360,time10; final là runtime nền đã revert. UI, xe động và trạng thái ánh sáng/bóng sau tải không được ghim identical từng pixel; cặp ảnh có độ sáng khác dù cùng time10 và runtime. Góc ref42 thấp bị tán cây che nhiều: ảnh chỉ xác nhận vào game, không chứng nhận nhìn thấy stripe; tọa độ/số stripe được kiểm bằng geometry node. Ghép trái base/phải final ở `evidence/quality/e3/{b7,b9,ref42}.png`. Không có visual/performance claim cho repair đã bị loại.


## Host handoff


Claude re-records `tools/qa/cityx_flagoff_expected.json` on the host at merge (RTX 4060 needed; whichever of WORLD1/E3 merges second re-records it); node-side hashes in `evidence/e3/geometry_hash.json`.

host still runs `tools/tour.mjs` and real-GPU shots at b7, b9 and ref 42 (−33.6,165.2).

Không chạy tools/diag.mjs trong hộp. Các tệp js/traffic.js, js/traffic_control.js, js/buildings_real.js, js/roadgraph.js và toàn bộ runtime khớp snapshot input. Không còn renumbering ở kết quả cuối.

**STATUS: NO-GO: không phần sửa nào sống sót floor; toàn bộ runtime đã revert.**
