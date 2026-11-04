# E1a — người đi bộ ở đèn một pha và sân quay đầu

Kết quả: không giữ sửa runtime. Hai phương án mới của item 1 đều bị revert vì trượt sàn; item 2 chưa tái hiện được lần đứng 85 giây. Các bảng được sinh bằng `python3 tools/qa/cd10/cd12a_report.py`, đọc raw dưới `/work/evidence/`. Không có ảnh, GPU, push hoặc deploy.

## Nghiệm thu

| Gate | Kết quả | Giới hạn |
| --- | --- | --- |
| Item 1: test đỏ và repair giữ lại | False | Các test đỏ/xanh có trong evidence; cả hai repair đã revert |
| Đèn mục tiêu ≤61 giây | False | Final max 889.90 giây |
| Item 2: tái hiện >1 chu kỳ | False | Chưa tái hiện; không có repair |
| Flow cuối | True | Runtime phục hồi BASE |
| Whole suite không lỗi mới | True | So đúng cùng container |
| Strict traffic | True | Không sửa test cũ |
| CPU pooled | True | Tạm thời trong hộp; host đo lại |
| Kỷ luật slot toàn lượt | False | Một lần BASE đầu chồng 5 job; đã ghi raw và khắc phục |

## Baseline replay

| Replay | Khớp CD9 | Số trường khác |
| --- | --- | --- |
| matrix-15/t1-s1.json.gz | True | 0 |
| matrix-15/t1-s1.diag.json.gz | True | 0 |
| harness/t1-b13.json.gz | True | 0 |
| harness/t3-b25.json.gz | True | 0 |

BASE local `752d07b` là root đã làm phẳng của input được giao. CPU và test dùng chính BASE này; không tái dựng runtime CD9 lịch sử. Chỉ loại provenance/thời gian chạy theo reproduce.py: ["revision","root","source","sourceHashes","wallS","results[].fleet.ms"].

## Nguyên nhân từng item

| Junction | Signal | Turnback court | OSM arm | Heading | C | W | Zebra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [-211,116] | True | False | 37859174 | 1.77 | 60 | [[48,60]] | True |
| [-211,116] | True | False | 633704430 | -2.98 | 60 | [[48,60]] | True |
| [-211,116] | True | False | 1414670492 | -1.36 | 60 | [[48,60]] | True |
| [670.0823529411765,24.929411764705883] | False | True | 1529542321 | 0.79 | — | — | False |
| [670.0823529411765,24.929411764705883] | False | True | 1529542322 | -0.86 | — | — | False |
| [670.0823529411765,24.929411764705883] | False | True | 1529542322 | 2.28 | — | — | False |

Item 1: `need=2*abs(latCur)/walkV+1` cho zebra, `need=2*margin/walkV+1` cho miệng đường. Cửa sổ lấy từ plan bằng `W=((end-start)%C+C)%C`. Khi need vượt W, điều kiện cũ không thể đúng, và courtWait ngoài turnback box không khởi động đồng hồ. Mỗi lượt dài dưới đây phân biệt cửa sổ bất khả thi, chủ xe giữ quyền, đồng hồ court, và nhánh khác. Một lượt có thể đổi nguyên nhân theo thời gian; bảng chi tiết mọi lượt >60 giây ở `analysis/e1a-base-long-waits.json.gz`.

| Nguyên nhân | Lượt có nguyên nhân | Thời gian gán nguyên nhân (s) | Max cả lượt (s) |
| --- | --- | --- | --- |
| court clock | 3 | 180.15 | 60.05 |
| other | 307 | 115512.80 | 1731.10 |
| ownersTowards | 72 | 16661.40 | 889.90 |
| signal phase | 9 | 917.50 | 746.40 |
| window infeasible | 145 | 80714.35 | 889.90 |

| Ô có chờ dài tại đèn mục tiêu | Walker | Chờ (s) | need lúc đầu (s) | Phân loại |
| --- | --- | --- | --- | --- |
| matrix-15-t3-s1.json.gz | 225 | 854 | 12.15 | window infeasible+ownersTowards |
| matrix-15-t3-s1.json.gz | 204 | 848.10 | 12.04 | window infeasible |
| matrix-15-t3-s1.json.gz | 324 | 802.20 | 12.61 | window infeasible+ownersTowards |
| matrix-15-t3-s1.json.gz | 616 | 671.80 | 13.02 | window infeasible+ownersTowards |
| matrix-15-t3-s1.json.gz | 610 | 660.65 | 12.06 | window infeasible |
| matrix-15-t3-s1.json.gz | 780 | 577.95 | 12.35 | window infeasible+ownersTowards |
| matrix-15-t3-s1.json.gz | 320 | 532.70 | 16.56 | window infeasible+ownersTowards |
| matrix-15-t3-s1.json.gz | 1103 | 416.40 | 20.94 | ownersTowards+window infeasible |
| matrix-15-t3-s2.json.gz | 187 | 889.90 | 16.22 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 227 | 864.90 | 22.24 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 212 | 864.60 | 21.11 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 182 | 861.45 | 20.37 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 247 | 833.30 | 12.61 | window infeasible |
| matrix-15-t3-s2.json.gz | 548 | 641.10 | 13.80 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 726 | 614.65 | 18.42 | window infeasible+ownersTowards |
| matrix-15-t3-s2.json.gz | 1037 | 119.65 | 13.10 | window infeasible |
| matrix-15-t3-s3.json.gz | 585 | 682 | 22.79 | window infeasible+ownersTowards |
| matrix-15-t3-s3.json.gz | 1014 | 482.20 | 12.92 | window infeasible+ownersTowards |
| matrix-15-t3-s3.json.gz | 1250 | 349.70 | 21.14 | window infeasible+ownersTowards |
| matrix-15-t3-s3.json.gz | 1202 | 202.40 | 16.63 | window infeasible+ownersTowards |

Item 2: hai nhánh Phố Ga được tìm qua tọa độ junction, osmId và hướng, không ghim ref. Không tái hiện 85 giây ở b13: lượt dài nhất đạt đúng một chu kỳ cộng một mẫu quan sát. Hai test hình học thật kiểm 59,95 chưa quay / 60 đã quay đều đạt ngay BASE; không coi đây là test đỏ hoặc sửa lỗi. Kiểm cả tổng các lượt dừng của cùng walker trong court cũng không thấy vượt giới hạn nghiệm thu. Không rút ngắn timeout và không sửa đồng hồ cạnh cũ.

| Court BASE | Max liên tục (s) | Max cộng dồn cùng walker (s) |
| --- | --- | --- |
| harness-t1-b13.json.gz | 60.05 | 60.05 |
| harness-t3-b13.json.gz | 60.05 | 60.05 |

## Piece ledger và locality

| Piece | Commit | Trạng thái | Revert | Bằng chứng |
| --- | --- | --- | --- | --- |
| Đầu cửa sổ, tốc độ thường | e3b9d4b | reverted | 15499ec | pieces/01-signal-window.patch.gz; pieces/02-revert-signal-window.patch.gz |
| Bỏ zebra / đi góc vỉa cùng phía | 3af6b14 | reverted | 188ac93 | pieces/03-signal-corner.patch.gz; pieces/04-revert-signal-corner.patch.gz |

Bất biến tĩnh từ analysis/e1a-runtime-invariants.json: [{"label":"e1a-signal-v1","sameRndLines":true,"beforeLines":26,"afterLines":26,"replanBlockEqual":true},{"label":"e1a-signal-v2","sameRndLines":true,"beforeLines":26,"afterLines":26,"replanBlockEqual":true}].

Phương án đầu chỉ chạy ở đèn đơn một pha khi need>W, hoặc bỏ lượt sau C nếu vẫn bị từ chối. Đăng ký người qua đường vẫn chặn xe. Phương án thứ hai chỉ nút T đơn, chọn góc vỉa có turn*side>0,5 khi need>W hoặc đã chờ C; không quay đầu kiểu CD10b, không tăng tốc kiểu CD11. Không phương án nào thêm, xóa hay đổi vị trí lời gọi rnd. Chỉ việc walker đã được sửa tiếp tục đi mới có thể đổi lịch gọi RNG về sau; chưa đo riêng chuỗi RNG để khẳng định quan hệ nhân quả của từng regression.

### e1a-signal-v1

| Số ô headline | Số ô harness | Số metric gate xấu | D mean trượt |
| --- | --- | --- | --- |
| 18 | 6 | 4 | 1 |

| Loại | Ô | Metric | CD9 | Probe |
| --- | --- | --- | --- | --- |
| harness | [1,25] | max | 1209.10 | 1676.85 |
| harness | [1,25] | episodes | 29 | 34 |
| harness | [3,8] | max | 52.75 | 97.95 |
| headline | [15,3,1,0] | lock.max | 46.80 | 52.80 |

| D mean trượt | Tier | Vùng | CD9 | Probe |
| --- | --- | --- | --- | --- |
| D3s | 3 | 0 | 2.30 | 3.40 |

| Loại | Ô | Metric bằng BASE | Raw quan sát bằng BASE | Trace vật lý bằng BASE | Phân kỳ đầu (s) | Loại agent | Vị trí | Junction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| harness | [1,13] | True | True | True | — | — | — | — |
| harness | [1,25] | False | False | False | 75.50 | walk | [-543.7961139865217,-458.9506703927268] | [-541,-470] |
| harness | [1,8] | False | False | False | 227.20 | walk | [-225.51809542139554,111.1823166831009] | [-211,116] |
| harness | [3,13] | True | True | True | — | — | — | — |
| harness | [3,25] | False | False | False | 72.05 | walk | [-509.25649910062674,-501.1139443451506] | [-541,-470] |
| harness | [3,8] | False | False | False | 47.20 | walk | [-221.4043167152289,125.12988626209554] | [-211,116] |
| headline | [15,1,1,0] | True | True | True | — | — | — | — |
| headline | [15,1,1,1] | True | True | True | — | — | — | — |
| headline | [15,1,1,2] | True | True | True | — | — | — | — |
| headline | [15,1,2,0] | True | True | True | — | — | — | — |
| headline | [15,1,2,1] | True | True | True | — | — | — | — |
| headline | [15,1,2,2] | True | True | True | — | — | — | — |
| headline | [15,1,3,0] | True | True | True | — | — | — | — |
| headline | [15,1,3,1] | True | True | True | — | — | — | — |
| headline | [15,1,3,2] | True | True | True | — | — | — | — |
| headline | [15,3,1,0] | False | False | False | 47.20 | walk | [-201.78867049556442,128.21097989369977] | [-211,116] |
| headline | [15,3,1,1] | True | True | True | — | — | — | — |
| headline | [15,3,1,2] | True | True | True | — | — | — | — |
| headline | [15,3,2,0] | False | False | False | 47.20 | walk | [-198.39072868589827,119.92790078242368] | [-211,116] |
| headline | [15,3,2,1] | True | True | True | — | — | — | — |
| headline | [15,3,2,2] | True | True | True | — | — | — | — |
| headline | [15,3,3,0] | False | False | False | 227.20 | walk | [-197.28108167352403,120.5642717322139] | [-211,116] |
| headline | [15,3,3,1] | True | True | True | — | — | — | — |
| headline | [15,3,3,2] | True | True | True | — | — | — | — |

| motion.py T3 Centre seed | Mẫu hash | Bằng BASE | Hash lệch đầu (s) |
| --- | --- | --- | --- |
| 1 | 1200 | False | 47.20 |
| 2 | 1200 | False | 47.20 |
| 3 | 1200 | True | — |

Trace so cặp chạy đủ thời lượng mỗi ô hoặc dừng ở quyết định vật lý khác đầu tiên; bỏ qua riêng bookkeeping đồng hồ mới. Hash motion.py là phép đo Centre 120 giây riêng, 1.200 mẫu/seed; không gọi đó là hash cho b13/b25. Raw quan sát so với lượt final có runtime nguyên BASE, chỉ loại provenance và thời gian chạy giống reproduce.py, gồm cả diagnostic. Chi tiết: analysis/e1a-raw-equality.json.gz.

| Sidecar biến thể đã loại | Max đèn mục tiêu (s) | Mẫu chồng lúc crossing/mouthCross |
| --- | --- | --- |
| matrix-15-t3-s1.json.gz | 55.90 | 0 |
| matrix-15-t3-s2.json.gz | 55.30 | 0 |
| matrix-15-t3-s3.json.gz | 56.10 | 0 |

### e1a-signal-v2

| Số ô headline | Số ô harness | Số metric gate xấu | D mean trượt |
| --- | --- | --- | --- |
| 18 | 6 | 5 | 0 |

| Loại | Ô | Metric | CD9 | Probe |
| --- | --- | --- | --- | --- |
| harness | [3,8] | max | 52.75 | 145.55 |
| harness | [3,8] | episodes | 0 | 12 |
| headline | [15,3,1,0] | lock.max | 46.80 | 48.10 |
| headline | [15,3,2,0] | lock.max | 53.60 | 55.70 |
| headline | [15,3,3,0] | lock.max | 45.80 | 46.60 |

| D mean trượt | Tier | Vùng | CD9 | Probe |
| --- | --- | --- | --- | --- |

| Loại | Ô | Metric bằng BASE | Raw quan sát bằng BASE | Trace vật lý bằng BASE | Phân kỳ đầu (s) | Loại agent | Vị trí | Junction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| harness | [1,13] | True | True | True | — | — | — | — |
| harness | [1,25] | True | True | True | — | — | — | — |
| harness | [1,8] | False | False | False | 206.60 | walk | [-225.51809542139554,111.1823166831009] | [-211,116] |
| harness | [3,13] | True | True | True | — | — | — | — |
| harness | [3,25] | True | True | True | — | — | — | — |
| harness | [3,8] | False | False | False | 23.80 | walk | [-221.4043167152289,125.12988626209554] | [-211,116] |
| headline | [15,1,1,0] | True | True | True | — | — | — | — |
| headline | [15,1,1,1] | True | True | True | — | — | — | — |
| headline | [15,1,1,2] | True | True | True | — | — | — | — |
| headline | [15,1,2,0] | True | True | True | — | — | — | — |
| headline | [15,1,2,1] | True | True | True | — | — | — | — |
| headline | [15,1,2,2] | True | True | True | — | — | — | — |
| headline | [15,1,3,0] | True | True | True | — | — | — | — |
| headline | [15,1,3,1] | True | True | True | — | — | — | — |
| headline | [15,1,3,2] | True | True | True | — | — | — | — |
| headline | [15,3,1,0] | False | False | False | 46 | walk | [-201.78867049556442,128.21097989369977] | [-211,116] |
| headline | [15,3,1,1] | True | True | True | — | — | — | — |
| headline | [15,3,1,2] | True | True | True | — | — | — | — |
| headline | [15,3,2,0] | False | False | False | 10.10 | walk | [-198.39072868589827,119.92790078242368] | [-211,116] |
| headline | [15,3,2,1] | True | True | True | — | — | — | — |
| headline | [15,3,2,2] | True | True | True | — | — | — | — |
| headline | [15,3,3,0] | False | False | False | 218 | walk | [-197.28108167352403,120.5642717322139] | [-211,116] |
| headline | [15,3,3,1] | True | True | True | — | — | — | — |
| headline | [15,3,3,2] | True | True | True | — | — | — | — |

| motion.py T3 Centre seed | Mẫu hash | Bằng BASE | Hash lệch đầu (s) |
| --- | --- | --- | --- |
| 1 | 1200 | False | 46.00 |
| 2 | 1200 | False | 10.10 |
| 3 | 1200 | True | — |

Trace so cặp chạy đủ thời lượng mỗi ô hoặc dừng ở quyết định vật lý khác đầu tiên; bỏ qua riêng bookkeeping đồng hồ mới. Hash motion.py là phép đo Centre 120 giây riêng, 1.200 mẫu/seed; không gọi đó là hash cho b13/b25. Raw quan sát so với lượt final có runtime nguyên BASE, chỉ loại provenance và thời gian chạy giống reproduce.py, gồm cả diagnostic. Chi tiết: analysis/e1a-raw-equality.json.gz.

| Sidecar biến thể đã loại | Max đèn mục tiêu (s) | Mẫu chồng lúc crossing/mouthCross |
| --- | --- | --- |
| matrix-15-t3-s1.json.gz | 33.90 | 0 |
| matrix-15-t3-s2.json.gz | 51.00 | 0 |
| matrix-15-t3-s3.json.gz | 35.70 | 0 |

## BASE và final: walker waits, bàn giao E1b

| Ô | Đèn BASE | Đèn final | Court BASE | Court final | Replan BASE | Replan final |
| --- | --- | --- | --- | --- | --- | --- |
| harness-t1-b13.json.gz | 0 | 0 | 60.05 | 60.05 | 109.90 | 109.90 |
| harness-t3-b13.json.gz | 0 | 0 | 60.05 | 60.05 | 1290.45 | 1290.45 |
| matrix-15-t1-s1.json.gz | 0 | 0 | 0 | 0 | 789.95 | 789.95 |
| matrix-15-t1-s2.json.gz | 0 | 0 | 0 | 0 | 806.85 | 806.85 |
| matrix-15-t1-s3.json.gz | 0 | 0 | 0 | 0 | 804.65 | 804.65 |
| matrix-15-t3-s1.json.gz | 854 | 854 | 0 | 0 | 802.35 | 802.35 |
| matrix-15-t3-s2.json.gz | 889.90 | 889.90 | 0 | 0 | 733.45 | 733.45 |
| matrix-15-t3-s3.json.gz | 682 | 682 | 0 | 0 | 793.50 | 793.50 |

Replan là max cả đợt đứng yên (v≤0,05, không crossing) có quan sát entry vào block replan hoặc request/deadline replan còn hiệu lực. Không chỉ đo deadline retry. Sidecar ghi thêm `replanMax` cho deadline và `replanStationaryExample` để E1b tra vị trí/OSM/route. Replan runtime không đổi. Max ở đây bị chặn bởi thời lượng ô; lượt đang mở vẫn ghi là đang chờ.

Sidecar lấy mẫu mỗi update 0,05 giây và tính cả mẫu đầu/cuối: quay đúng mốc 60 giây có thể báo 60,05 giây. Các lượt đầu tham chiếu file QA dùng chung; bản lịch sử được giữ trong sources/sidecar-versions. Lượt final dùng bản sidecar đóng băng riêng trong snapshot; BASE-r2 và final cùng định nghĩa cả đợt đứng yên có replan.

## Ma trận cuối: CD9 / E1a

Runtime cuối trùng BASE sau hai revert. Đây là xác nhận cây phục hồi, không phải bằng chứng chữa item 1.

### Headline

| Phút/Tier/seed/vùng | Max CD9/E1a | Episodes CD9/E1a | Cycle samples CD9/E1a |
| --- | --- | --- | --- |
| [15,1,1,0] | 40.10/40.10 | 0.00/0.00 | 0.00/0.00 |
| [15,1,1,1] | 64.95/64.95 | 0.00/0.00 | 0.00/0.00 |
| [15,1,1,2] | 71.20/71.20 | 0.00/0.00 | 0.00/0.00 |
| [15,1,2,0] | 38.95/38.95 | 0.00/0.00 | 0.00/0.00 |
| [15,1,2,1] | 52.80/52.80 | 0.00/0.00 | 0.00/0.00 |
| [15,1,2,2] | 60.55/60.55 | 0.00/0.00 | 0.00/0.00 |
| [15,1,3,0] | 41.20/41.20 | 0.00/0.00 | 0.00/0.00 |
| [15,1,3,1] | 66.60/66.60 | 0.00/0.00 | 0.00/0.00 |
| [15,1,3,2] | 58.55/58.55 | 0.00/0.00 | 0.00/0.00 |
| [15,3,1,0] | 46.80/46.80 | 0.00/0.00 | 0.00/0.00 |
| [15,3,1,1] | 65.60/65.60 | 0.00/0.00 | 0.00/0.00 |
| [15,3,1,2] | 55.00/55.00 | 0.00/0.00 | 0.00/0.00 |
| [15,3,2,0] | 53.60/53.60 | 0.00/0.00 | 0.00/0.00 |
| [15,3,2,1] | 64.95/64.95 | 0.00/0.00 | 0.00/0.00 |
| [15,3,2,2] | 52.10/52.10 | 0.00/0.00 | 0.00/0.00 |
| [15,3,3,0] | 45.80/45.80 | 0.00/0.00 | 0.00/0.00 |
| [15,3,3,1] | 148.70/148.70 | 16.00/16.00 | 3053.00/3053.00 |
| [15,3,3,2] | 74.50/74.50 | 0.00/0.00 | 0.00/0.00 |
| [30,1,1,0] | 42.50/42.50 | 0.00/0.00 | 0.00/0.00 |
| [30,1,1,1] | 64.95/64.95 | 0.00/0.00 | 1.00/1.00 |
| [30,1,1,2] | 71.20/71.20 | 0.00/0.00 | 0.00/0.00 |
| [30,1,2,0] | 38.95/38.95 | 0.00/0.00 | 0.00/0.00 |
| [30,1,2,1] | 52.80/52.80 | 0.00/0.00 | 0.00/0.00 |
| [30,1,2,2] | 62.90/62.90 | 0.00/0.00 | 0.00/0.00 |
| [30,1,3,0] | 41.20/41.20 | 0.00/0.00 | 0.00/0.00 |
| [30,1,3,1] | 66.60/66.60 | 0.00/0.00 | 0.00/0.00 |
| [30,1,3,2] | 58.55/58.55 | 0.00/0.00 | 0.00/0.00 |
| [30,3,1,0] | 47.00/47.00 | 0.00/0.00 | 0.00/0.00 |
| [30,3,1,1] | 68.50/68.50 | 0.00/0.00 | 0.00/0.00 |
| [30,3,1,2] | 55.00/55.00 | 0.00/0.00 | 0.00/0.00 |
| [30,3,2,0] | 53.60/53.60 | 0.00/0.00 | 0.00/0.00 |
| [30,3,2,1] | 64.95/64.95 | 0.00/0.00 | 0.00/0.00 |
| [30,3,2,2] | 68.85/68.85 | 0.00/0.00 | 0.00/0.00 |
| [30,3,3,0] | 48.80/48.80 | 0.00/0.00 | 0.00/0.00 |
| [30,3,3,1] | 148.70/148.70 | 16.00/16.00 | 3053.00/3053.00 |
| [30,3,3,2] | 80.30/80.30 | 0.00/0.00 | 0.00/0.00 |

### Harness

| Tier/bubble | Max CD9/E1a | Episodes CD9/E1a |
| --- | --- | --- |
| [1,0] | 145.45/145.45 | 265/265 |
| [1,1] | 1772.75/1772.75 | 508/508 |
| [1,10] | 1332.25/1332.25 | 123/123 |
| [1,11] | 8.45/8.45 | 0/0 |
| [1,12] | 14.15/14.15 | 0/0 |
| [1,13] | 49.35/49.35 | 0/0 |
| [1,14] | 1797.15/1797.15 | 78/78 |
| [1,15] | 15.25/15.25 | 0/0 |
| [1,16] | 8.10/8.10 | 0/0 |
| [1,17] | 581.55/581.55 | 48/48 |
| [1,18] | 6.90/6.90 | 0/0 |
| [1,19] | 12.85/12.85 | 0/0 |
| [1,2] | 19.45/19.45 | 0/0 |
| [1,20] | 39.25/39.25 | 0/0 |
| [1,21] | 90.80/90.80 | 0/0 |
| [1,22] | 1763.75/1763.75 | 28/28 |
| [1,23] | 75.05/75.05 | 0/0 |
| [1,24] | 56.15/56.15 | 0/0 |
| [1,25] | 1209.10/1209.10 | 29/29 |
| [1,26] | 50.35/50.35 | 0/0 |
| [1,3] | 10.55/10.55 | 0/0 |
| [1,4] | 64.85/64.85 | 0/0 |
| [1,5] | 9.15/9.15 | 0/0 |
| [1,6] | 63.60/63.60 | 0/0 |
| [1,7] | 46.75/46.75 | 0/0 |
| [1,8] | 50.45/50.45 | 0/0 |
| [1,9] | 21.15/21.15 | 0/0 |
| [3,0] | 155.15/155.15 | 564/564 |
| [3,1] | 1758.75/1758.75 | 1107/1107 |
| [3,10] | 165.15/165.15 | 29/29 |
| [3,11] | 1077.30/1077.30 | 35/35 |
| [3,12] | 69.00/69.00 | 0/0 |
| [3,13] | 69.15/69.15 | 0/0 |
| [3,14] | 1799.95/1799.95 | 304/304 |
| [3,15] | 27.95/27.95 | 0/0 |
| [3,16] | 4.55/4.55 | 0/0 |
| [3,17] | 451.95/451.95 | 92/92 |
| [3,18] | 8.55/8.55 | 0/0 |
| [3,19] | 422.75/422.75 | 660/660 |
| [3,2] | 48.35/48.35 | 0/0 |
| [3,20] | 47.75/47.75 | 0/0 |
| [3,21] | 90.75/90.75 | 0/0 |
| [3,22] | 1707.60/1707.60 | 45/45 |
| [3,23] | 131.25/131.25 | 8/8 |
| [3,24] | 145.15/145.15 | 44/44 |
| [3,25] | 1705.95/1705.95 | 185/185 |
| [3,26] | 1148.05/1148.05 | 388/388 |
| [3,3] | 21.65/21.65 | 0/0 |
| [3,4] | 145.55/145.55 | 481/481 |
| [3,5] | 5.60/5.60 | 0/0 |
| [3,6] | 898.50/898.50 | 105/105 |
| [3,7] | 581.95/581.95 | 93/93 |
| [3,8] | 52.75/52.75 | 0/0 |
| [3,9] | 1782.65/1782.65 | 300/300 |

### D means ba seed

| Phút | Tier | Vùng | Metric | CD9 | E1a | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 0 | D1 | 32 | 32 | True |
| 15 | 1 | 0 | D2 | 0 | 0 | True |
| 15 | 1 | 0 | D3 | 0 | 0 | True |
| 15 | 1 | 0 | D3s | 1.20 | 1.20 | True |
| 15 | 1 | 0 | D4 | 11.04 | 11.04 | True |
| 15 | 1 | 0 | D5mean | 20.20 | 20.20 | True |
| 15 | 1 | 0 | D5p90 | 41.47 | 41.47 | True |
| 15 | 1 | 0 | D5max | 98.03 | 98.03 | True |
| 15 | 1 | 0 | D6 | 720.67 | 720.67 | True |
| 15 | 1 | 0 | D8 | 0 | 0 | True |
| 15 | 1 | 1 | D1 | 48 | 48 | True |
| 15 | 1 | 1 | D2 | 1.33 | 1.33 | True |
| 15 | 1 | 1 | D3 | 0 | 0 | True |
| 15 | 1 | 1 | D3s | 5.27 | 5.27 | True |
| 15 | 1 | 1 | D4 | 7.57 | 7.57 | True |
| 15 | 1 | 1 | D5mean | 21.33 | 21.33 | True |
| 15 | 1 | 1 | D5p90 | 38.90 | 38.90 | True |
| 15 | 1 | 1 | D5max | 61.77 | 61.77 | True |
| 15 | 1 | 1 | D6 | 922 | 922 | True |
| 15 | 1 | 1 | D8 | 0 | 0 | True |
| 15 | 1 | 2 | D1 | 48 | 48 | True |
| 15 | 1 | 2 | D2 | 0.33 | 0.33 | True |
| 15 | 1 | 2 | D3 | 0 | 0 | True |
| 15 | 1 | 2 | D3s | 79.60 | 79.60 | True |
| 15 | 1 | 2 | D4 | 15.73 | 15.73 | True |
| 15 | 1 | 2 | D5mean | 24.27 | 24.27 | True |
| 15 | 1 | 2 | D5p90 | 50.23 | 50.23 | True |
| 15 | 1 | 2 | D5max | 117.17 | 117.17 | True |
| 15 | 1 | 2 | D6 | 724 | 724 | True |
| 15 | 1 | 2 | D8 | 0 | 0 | True |
| 15 | 3 | 0 | D1 | 32 | 32 | True |
| 15 | 3 | 0 | D2 | 0 | 0 | True |
| 15 | 3 | 0 | D3 | 0 | 0 | True |
| 15 | 3 | 0 | D3s | 2.30 | 2.30 | True |
| 15 | 3 | 0 | D4 | 10.89 | 10.89 | True |
| 15 | 3 | 0 | D5mean | 17.70 | 17.70 | True |
| 15 | 3 | 0 | D5p90 | 32.77 | 32.77 | True |
| 15 | 3 | 0 | D5max | 64.13 | 64.13 | True |
| 15 | 3 | 0 | D6 | 1170.33 | 1170.33 | True |
| 15 | 3 | 0 | D8 | 0 | 0 | True |
| 15 | 3 | 1 | D1 | 48 | 48 | True |
| 15 | 3 | 1 | D2 | 13.33 | 13.33 | True |
| 15 | 3 | 1 | D3 | 19.67 | 19.67 | True |
| 15 | 3 | 1 | D3s | 715.80 | 715.80 | True |
| 15 | 3 | 1 | D4 | 10.81 | 10.81 | True |
| 15 | 3 | 1 | D5mean | 25.30 | 25.30 | True |
| 15 | 3 | 1 | D5p90 | 46.30 | 46.30 | True |
| 15 | 3 | 1 | D5max | 123.57 | 123.57 | True |
| 15 | 3 | 1 | D6 | 1877.67 | 1877.67 | True |
| 15 | 3 | 1 | D8 | 0.67 | 0.67 | True |
| 15 | 3 | 2 | D1 | 48 | 48 | True |
| 15 | 3 | 2 | D2 | 1.33 | 1.33 | True |
| 15 | 3 | 2 | D3 | 6.33 | 6.33 | True |
| 15 | 3 | 2 | D3s | 104.07 | 104.07 | True |
| 15 | 3 | 2 | D4 | 17.18 | 17.18 | True |
| 15 | 3 | 2 | D5mean | 24.77 | 24.77 | True |
| 15 | 3 | 2 | D5p90 | 46.53 | 46.53 | True |
| 15 | 3 | 2 | D5max | 114.37 | 114.37 | True |
| 15 | 3 | 2 | D6 | 1076.67 | 1076.67 | True |
| 15 | 3 | 2 | D8 | 0 | 0 | True |
| 30 | 1 | 0 | D1 | 32 | 32 | True |
| 30 | 1 | 0 | D2 | 0 | 0 | True |
| 30 | 1 | 0 | D3 | 0 | 0 | True |
| 30 | 1 | 0 | D3s | 1.27 | 1.27 | True |
| 30 | 1 | 0 | D4 | 10.56 | 10.56 | True |
| 30 | 1 | 0 | D5mean | 18.27 | 18.27 | True |
| 30 | 1 | 0 | D5p90 | 35.67 | 35.67 | True |
| 30 | 1 | 0 | D5max | 98.03 | 98.03 | True |
| 30 | 1 | 0 | D6 | 1468.33 | 1468.33 | True |
| 30 | 1 | 0 | D8 | 0 | 0 | True |
| 30 | 1 | 0 | D7late | 49.56 | 49.56 | True |
| 30 | 1 | 0 | D7stopped29 | 0 | 0 | True |
| 30 | 1 | 1 | D1 | 48 | 48 | True |
| 30 | 1 | 1 | D2 | 2 | 2 | True |
| 30 | 1 | 1 | D3 | 0 | 0 | True |
| 30 | 1 | 1 | D3s | 8.07 | 8.07 | True |
| 30 | 1 | 1 | D4 | 7.08 | 7.08 | True |
| 30 | 1 | 1 | D5mean | 21.40 | 21.40 | True |
| 30 | 1 | 1 | D5p90 | 39.07 | 39.07 | True |
| 30 | 1 | 1 | D5max | 62.23 | 62.23 | True |
| 30 | 1 | 1 | D6 | 1814.67 | 1814.67 | True |
| 30 | 1 | 1 | D8 | 0 | 0 | True |
| 30 | 1 | 1 | D7late | 59.61 | 59.61 | True |
| 30 | 1 | 1 | D7stopped29 | 0 | 0 | True |
| 30 | 1 | 2 | D1 | 48 | 48 | True |
| 30 | 1 | 2 | D2 | 1.67 | 1.67 | True |
| 30 | 1 | 2 | D3 | 1.33 | 1.33 | True |
| 30 | 1 | 2 | D3s | 177.80 | 177.80 | True |
| 30 | 1 | 2 | D4 | 16.19 | 16.19 | True |
| 30 | 1 | 2 | D5mean | 24.87 | 24.87 | True |
| 30 | 1 | 2 | D5p90 | 49.80 | 49.80 | True |
| 30 | 1 | 2 | D5max | 129.63 | 129.63 | True |
| 30 | 1 | 2 | D6 | 1453.33 | 1453.33 | True |
| 30 | 1 | 2 | D8 | 0 | 0 | True |
| 30 | 1 | 2 | D7late | 49.50 | 49.50 | True |
| 30 | 1 | 2 | D7stopped29 | 0 | 0 | True |
| 30 | 3 | 0 | D1 | 32 | 32 | True |
| 30 | 3 | 0 | D2 | 0 | 0 | True |
| 30 | 3 | 0 | D3 | 0 | 0 | True |
| 30 | 3 | 0 | D3s | 8.07 | 8.07 | True |
| 30 | 3 | 0 | D4 | 10.82 | 10.82 | True |
| 30 | 3 | 0 | D5mean | 17.37 | 17.37 | True |
| 30 | 3 | 0 | D5p90 | 32.07 | 32.07 | True |
| 30 | 3 | 0 | D5max | 65.50 | 65.50 | True |
| 30 | 3 | 0 | D6 | 2366 | 2366 | True |
| 30 | 3 | 0 | D8 | 0 | 0 | True |
| 30 | 3 | 0 | D7late | 82.11 | 82.11 | True |
| 30 | 3 | 0 | D7stopped29 | 0 | 0 | True |
| 30 | 3 | 1 | D1 | 48 | 48 | True |
| 30 | 3 | 1 | D2 | 13.67 | 13.67 | True |
| 30 | 3 | 1 | D3 | 19.67 | 19.67 | True |
| 30 | 3 | 1 | D3s | 775.07 | 775.07 | True |
| 30 | 3 | 1 | D4 | 10.41 | 10.41 | True |
| 30 | 3 | 1 | D5mean | 25.00 | 25.00 | True |
| 30 | 3 | 1 | D5p90 | 45.83 | 45.83 | True |
| 30 | 3 | 1 | D5max | 123.57 | 123.57 | True |
| 30 | 3 | 1 | D6 | 3810.33 | 3810.33 | True |
| 30 | 3 | 1 | D8 | 0.67 | 0.67 | True |
| 30 | 3 | 1 | D7late | 129.72 | 129.72 | True |
| 30 | 3 | 1 | D7stopped29 | 0 | 0 | True |
| 30 | 3 | 2 | D1 | 48 | 48 | True |
| 30 | 3 | 2 | D2 | 2.33 | 2.33 | True |
| 30 | 3 | 2 | D3 | 11.67 | 11.67 | True |
| 30 | 3 | 2 | D3s | 185.43 | 185.43 | True |
| 30 | 3 | 2 | D4 | 16.78 | 16.78 | True |
| 30 | 3 | 2 | D5mean | 25.70 | 25.70 | True |
| 30 | 3 | 2 | D5p90 | 48.17 | 48.17 | True |
| 30 | 3 | 2 | D5max | 124.07 | 124.07 | True |
| 30 | 3 | 2 | D6 | 2152.67 | 2152.67 | True |
| 30 | 3 | 2 | D8 | 0 | 0 | True |
| 30 | 3 | 2 | D7late | 73.72 | 73.72 | True |
| 30 | 3 | 2 | D7stopped29 | 0 | 0 | True |

### Tốt / bằng / xấu so live, CD8, CD9

| Mốc | Loại | Tốt | Bằng | Xấu |
| --- | --- | --- | --- | --- |
| live | headline | 26 | 0 | 10 |
| live | harness | 30 | 0 | 24 |
| cd8 | headline | 0 | 36 | 0 |
| cd8 | harness | 7 | 47 | 0 |
| cd9 | headline | 0 | 36 | 0 |
| cd9 | harness | 0 | 54 | 0 |

Đếm theo ô: có bất kỳ metric xấu thì xấu; có thay đổi và không metric xấu thì tốt; còn lại bằng. Đây là phân loại mọi metric analyzer, độc lập hard gate và ngưỡng D mean.

Safety final: {"headlineNonzero":[],"harnessNonzero":[]}.

## CPU theo tier và vùng

| Tier | Pairs | Pooled delta % | Gate |
| --- | --- | --- | --- |
| 1 | 4 | 2.56 | True |
| 2 | 4 | 0.48 | True |

| Tier | Vùng | BASE ms/step | Final ms/step | Delta % | State hashes bằng |
| --- | --- | --- | --- | --- | --- |
| 1 | [-5,72] | 0.48 | 0.46 | -3.05 | True |
| 1 | [150,-455] | 0.34 | 0.38 | 10.08 | True |
| 1 | [260,450] | 0.33 | 0.34 | 3.36 | True |
| 2 | [-5,72] | 0.68 | 0.73 | 7.47 | True |
| 2 | [150,-455] | 0.60 | 0.59 | -1.50 | True |
| 2 | [260,450] | 0.53 | 0.49 | -6.22 | True |

Mỗi tỷ lệ pooled cộng CPU mean của các vùng trong cặp rồi chia; bảng lấy trung bình tỷ lệ các cặp AB/BA kề nhau. Không bỏ cặp. Gate CPU hộp là tạm thời; host đo lại trên máy rảnh quyết định. Không suy FPS/GPU từ số này.

## Tests BASE / final

| Suite | Hoàn tất | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| BASE whole | True | 2327 | 59 | 30 |
| final whole | True | 2329 | 59 | 30 |
| final strict | True | 126 | 0 | 0 |

Tên lỗi mới: [].

Lỗi kế thừa (không chặn theo quy tắc same-container BASE):

- tests/a12_n2_split.test.mjs :: tests/a12_n2_split.test.mjs
- tests/a13_2d.test.mjs :: tests/a13_2d.test.mjs
- tests/a16a_facade.test.mjs :: tests/a16a_facade.test.mjs
- tests/a2_npc4_textures.test.mjs :: resize uses premultiplied alpha and dilation does not grow cutout coverage
- tests/a3_n1_shoes.test.mjs :: full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- tests/a3_n1_shoes.test.mjs :: full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- tests/a3_n1_shoes.test.mjs :: lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- tests/a3_n1_shoes.test.mjs :: lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- tests/a4_cde_art.test.mjs :: tests/a4_cde_art.test.mjs
- tests/a7_audio.test.mjs :: A7 serializer is byte-identical to the supplied base package output
- tests/act_compact.test.mjs :: activities retain actual state counts and every authored coach key
- tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets
- tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets_lite
- tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets
- tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets_lite
- tests/char/n2_b2.test.mjs :: B2 pinned local assets commit contains every exact full/lite blob
- tests/char/n2_b2.test.mjs :: B2 protects any triangle corner strictly above .30 joint weight
- tests/char/n2_b2.test.mjs :: B2 repack removes dead bytes and retains strided accessor values
- tests/j5_fidelity.test.mjs :: tests/j5_fidelity.test.mjs
- tests/ld_invite.test.mjs :: first page code transfer delta stays under 10 KiB and art references have provenance
- tests/ld_queue_frontage.test.mjs :: tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs :: tests/ld_queue_server.test.mjs
- tests/net/economy_review.test.mjs :: all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole
- tests/net/helmet_relb_regression.test.mjs :: shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent
- tests/net/helmet_relb_regression.test.mjs :: shipped actor spawn timing sample (owned geometry, 30 fresh clones)
- tests/net/helmet_remote_relb.test.mjs :: local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset
- tests/net/icons.test.mjs :: manifest and favicon reference exact approved F3 branded derivatives
- tests/pages/build_pages.test.mjs :: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản
- tests/preship_fixset.test.mjs :: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- tests/tour_overlay_policy.test.mjs :: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/ui3_brand.test.mjs :: tests/ui3_brand.test.mjs

| Focused TAP | Pass | Fail |
| --- | --- | --- |
| court-base.tap.gz | 2 | 0 |
| final-court-existing.tap.gz | 11 | 0 |
| signal-base.tap.gz | 1 | 4 |
| signal-v1.tap.gz | 9 | 0 |
| signal-v2-base.tap.gz | 1 | 4 |
| signal-v2.tap.gz | 11 | 0 |

Test tín hiệu đỏ trên BASE và xanh trong từng repair đã bị revert cùng repair; bản test/TAP nằm evidence/focused và lịch sử commit. Final chỉ giữ test court đạt BASE. Vì thế final không đáp ứng failing-first + repair-kept của item 1. Không sửa bất kỳ test cũ nào.

## Phạm vi, bằng chứng và chụp ảnh host

Kiểm phạm vi: {"changed":["KNOWLEDGE.md","docs/E1a_REPORT.md","tests/net/traffic_cd12a_court_wait.test.mjs","tools/qa/cd10/cd12a_fixture.mjs","tools/qa/cd10/cd12a_geometry.mjs","tools/qa/cd10/cd12a_locality.mjs","tools/qa/cd10/cd12a_locality.py","tools/qa/cd10/cd12a_raw_equal.py","tools/qa/cd10/cd12a_report.py","tools/qa/cd10/cd12a_walk_wait.mjs","tools/qa/cd10/cd12a_walk_wait.py"],"runtimeEqual":true,"protectedEqual":true,"knowledgeAppendOnly":true,"evidenceBytes":78783519}.

Sai lệch quy trình: metadata ghi nhận concurrency tối đa 5 ở lần BASE đầu (hai b13 + ba motion); sau đó khóa slot thứ năm để các lượt sau tối đa bốn. Không có CPU timing trong khoảng này. Xem analysis/e1a-slot-audit.json; không che hoặc loại raw.

Evidence có raw từng probe/final, locality, sidecar, TAP, CPU pairs, source manifest và patch từng repair/revert. Không có asset hoặc dependency được đưa vào patch.

Claude chụp (-211,116) và Phố Ga (684,13), ban ngày 10h để thấy vỉa. Đèn mục tiêu bắt đầu walk ở giây mô phỏng `48-off` modulo C; giữ camera từ trước pha walk tới sau một chu kỳ. Ban đêm có thể chụp thêm 21h. Phố Ga không có signal: giữ cùng camera/seed và theo walker tới mốc court timeout. Runtime cuối là BASE nên không tuyên bố ảnh before/after cải thiện.

## Còn lại

- Item 1 chưa sửa: hai ý tưởng mới đều đạt focused behavior và điểm phân kỳ cục bộ nhưng trượt sàn. Không thử biến thể thứ ba trong lượt này.
- Ý tưởng tiếp theo: ghi thời điểm và caller của từng rnd sau quyết định walker đầu tiên, để xác định phần regression do đổi lịch chọn đường/spawn. Nếu cần RNG theo agent, đó là thay đổi phạm vi mới, không lén thực hiện trong E1a.
- Item 2 chưa tái hiện 85 giây. Cần trace host gồm walker identity, v, crossing/mouthCross, roundWaitAt, vị trí và edge osmId xuyên qua cả hai lần dừng; không thể suy từ ảnh đứng hoặc animation.
- TRAFFIC-CD9#4 → E1b: dùng bảng replan-wait và ví dụ raw; không sửa replanDue/block trong E1a. P0-2/E2a, P0-3/E2b, stop-line/E3 vẫn thuộc owner khác.
- Kiểm ảnh host và CPU khi máy rảnh vẫn thuộc lượt merge; không có waiver noise hoặc claim visual trong hộp.

STATUS: NO-GO: cả hai biến thể item 1 trượt sàn và đã revert; item 2 chưa tái hiện
