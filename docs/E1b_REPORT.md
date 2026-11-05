# E1b — quay đầu của người đi bộ qua replan xe

Kết luận: **NO-GO**. V1 và V2 đều trượt sàn CD9; runtime đã hoàn nguyên.

V1: harness (1,25) max 1209.1→1582.55; harness (3,13) max 69.15→70.35.

V2: headline (15,3,3,2) lock.max 74.5→98.4.

## Baseline replay và chứng minh chỉ đọc

BASE hộp `2bacf66337cf` là bản nhập phẳng noibo `2d566f62`; không dùng lịch sử host để suy số đo. Replay bắt buộc: 4/4 tệp bằng nhau. So CD9 trên probe: 0 thay đổi, 0 gateWorse.

Sidecar proof: 8/8 raw bằng nhau, gồm headline, `.diag.json.gz` và harness. Chỉ loại root/revision/sourceHashes/source/wallS và results[].fleet.ms đúng `reproduce.py`; không bỏ trường quan sát. SHA-256 `reversal.mjs`: `701542e8949077db59f6a2a3980b0dff42918c9d5b0ae08040125790971d8707`. Đây là proof mới sau lần sửa attribution; bản đo trước được giữ ở `e1b/initial-marker/`. Raw và bản sao floor đều dưới `/work/evidence/`; `tools/qa/e1b/report.py` đọc lại raw, gọi bộ phân tích/gate hiện có và sinh các bảng này.

## Cơ chế và số đếm sidecar

Các anchor runtime đã khớp BASE: traffic.js 1349 dòng, 33 lần `rnd()` trên 26 dòng. Chi tiết từng anchor: `e1b/anchors.json`. Walker dùng tuổi làm stationary do progressAt chỉ được làm mới cho xe. Replan loại nhánh hiện tại; khi hết nhánh hợp lệ cùng vỉa, fallback có thể là quay đầu cùng cạnh. Chờ crossing trả về trước replan; chờ dài không thuộc sửa này. Vehicle storage vẫn được hỏi theo BASE.

Provenance chỉ ghi ngoài agent: replanAt tăng và next đổi identity trong cùng update, đồng thời quan sát lời gọi release sẵn có trong khối nhận replan; giữ nguồn tới lúc đổi hướng cùng cạnh. Có prev: replan hoặc firstChoice; prev null: other (nhà/court). Node passThrough đòi đúng hai out và không control/walkControl trên approach; deadEnd có một out; còn lại junctionCorner. Pacing đếm walker duy nhất có ít nhất hai lần trong cửa sổ 120 s; replan pacing đòi hai sự kiện replan. Số triple luôn theo thứ tự passThrough / junctionCorner / deadEnd.

Bản observer đầu chỉ dùng dấu replanAt/identity nên nhận nhầm một số lựa chọn đầu do prepare cùng update với replan bị từ chối. Bản cuối bọc lời gọi release hiện có, gọi delegate đúng một lần với cùng receiver/args, không gọi thêm hàm điều khiển hay ghi agent. Sau sửa đã chạy lại proof BASE và replay đúng snapshot/seed V1/V2; mọi raw gate được so với bản đầu bằng same.py. Đây là sửa phép đo, không phải biến thể runtime hoặc đổi pha RNG.

| Cell/area | Nguồn | Replan P/J/D | First P/J/D | Other P/J/D | Pacing | Pacing replan | Pacing replan P | Zebra start | Mouth start | Marker-only choice |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| harness/t1-b13/684,13 | BASE | 1 / 65 / 9 | 1 / 0 / 4 | 0 / 1 / 0 | 6 | 4 | 0 | 35 | 65 | 1 |
| harness/t1-b13/684,13 | V1 | 0 / 0 / 0 | 5 / 0 / 29 | 0 / 2 / 0 | 12 | 0 | 0 | 36 | 64 | 24 |
| harness/t1-b13/684,13 | V2 | 0 / 65 / 9 | 2 / 0 / 4 | 0 / 1 / 0 | 6 | 4 | 0 | 35 | 65 | 1 |
| harness/t1-b25/-615,-353 | BASE | 0 / 114 / 44 | 0 / 0 / 1 | 0 / 0 / 0 | 10 | 10 | 0 | 0 | 48 | 0 |
| harness/t1-b25/-615,-353 | V1 | 0 / 0 / 0 | 0 / 0 / 2 | 0 / 0 / 0 | 0 | 0 | 0 | 0 | 30 | 7 |
| harness/t1-b25/-615,-353 | V2 | 0 / 114 / 44 | 0 / 0 / 1 | 0 / 0 / 0 | 10 | 10 | 0 | 0 | 48 | 0 |
| harness/t3-b13/684,13 | BASE | 2 / 190 / 69 | 2 / 1 / 8 | 0 / 2 / 0 | 11 | 10 | 0 | 35 | 75 | 3 |
| harness/t3-b13/684,13 | V1 | 0 / 0 / 0 | 10 / 14 / 46 | 0 / 2 / 0 | 19 | 0 | 0 | 51 | 69 | 40 |
| harness/t3-b13/684,13 | V2 | 0 / 190 / 69 | 4 / 1 / 8 | 0 / 2 / 0 | 11 | 10 | 0 | 35 | 75 | 3 |
| harness/t3-b25/-615,-353 | BASE | 0 / 228 / 40 | 0 / 0 / 0 | 0 / 0 / 0 | 19 | 19 | 0 | 0 | 149 | 3 |
| harness/t3-b25/-615,-353 | V1 | 0 / 0 / 0 | 0 / 0 / 9 | 0 / 0 / 0 | 0 | 0 | 0 | 0 | 203 | 26 |
| harness/t3-b25/-615,-353 | V2 | 0 / 228 / 40 | 0 / 0 / 0 | 0 / 0 / 0 | 19 | 19 | 0 | 0 | 149 | 3 |
| matrix-15/t1-s1/-5,72 | BASE | 0 / 1 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 5 | 19 | 0 |
| matrix-15/t1-s1/-5,72 | V1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 3 | 20 | 0 |
| matrix-15/t1-s1/-5,72 | V2 | 0 / 1 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 5 | 19 | 0 |
| matrix-15/t1-s1/150,-455 | BASE | 0 / 11 / 7 | 0 / 0 / 694 | 0 / 0 / 0 | 4 | 3 | 0 | 41 | 89 | 0 |
| matrix-15/t1-s1/150,-455 | V1 | 0 / 0 / 0 | 0 / 0 / 695 | 0 / 0 / 0 | 1 | 0 | 0 | 40 | 82 | 2 |
| matrix-15/t1-s1/150,-455 | V2 | 0 / 11 / 7 | 0 / 0 / 694 | 0 / 0 / 0 | 4 | 3 | 0 | 41 | 89 | 0 |
| matrix-15/t1-s1/260,450 | BASE | 11 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 29 | 34 | 0 |
| matrix-15/t1-s1/260,450 | V1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 29 | 42 | 0 |
| matrix-15/t1-s1/260,450 | V2 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 29 | 41 | 0 |
| matrix-15/t3-s3/-5,72 | BASE | 0 / 11 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 17 | 62 | 0 |
| matrix-15/t3-s3/-5,72 | V1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 11 | 58 | 0 |
| matrix-15/t3-s3/-5,72 | V2 | 0 / 11 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 17 | 62 | 0 |
| matrix-15/t3-s3/150,-455 | BASE | 0 / 105 / 69 | 0 / 0 / 1277 | 0 / 0 / 0 | 18 | 16 | 0 | 71 | 151 | 3 |
| matrix-15/t3-s3/150,-455 | V1 | 0 / 0 / 0 | 0 / 0 / 1289 | 0 / 0 / 0 | 2 | 0 | 0 | 96 | 172 | 19 |
| matrix-15/t3-s3/150,-455 | V2 | 0 / 105 / 69 | 0 / 0 / 1277 | 0 / 0 / 0 | 18 | 16 | 0 | 71 | 151 | 3 |
| matrix-15/t3-s3/260,450 | BASE | 7 / 6 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 32 | 56 | 0 |
| matrix-15/t3-s3/260,450 | V1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 24 | 56 | 4 |
| matrix-15/t3-s3/260,450 | V2 | 0 / 6 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 | 0 | 0 | 27 | 52 | 0 |

Chờ crossing: thời gian quan sát của cả episode kết thúc và episode bị cắt ở cuối; không gọi đó là thời gian chờ cuối cùng.

| Cell/area | Nguồn | Episode | Mean s | Max s | Max queue |
| --- | --- | --- | --- | --- | --- |
| harness/t1-b13/684,13 | BASE | 91 | 40.444 | 141.45 | 8 |
| harness/t1-b13/684,13 | V1 | 89 | 47.749 | 281.9 | 8 |
| harness/t1-b13/684,13 | V2 | 91 | 40.444 | 141.45 | 8 |
| harness/t1-b25/-615,-353 | BASE | 52 | 227.637 | 1764.65 | 10 |
| harness/t1-b25/-615,-353 | V1 | 37 | 548.199 | 1764.65 | 15 |
| harness/t1-b25/-615,-353 | V2 | 52 | 227.637 | 1764.65 | 10 |
| harness/t3-b13/684,13 | BASE | 113 | 207.28 | 1731.1 | 21 |
| harness/t3-b13/684,13 | V1 | 128 | 203.825 | 1731.1 | 24 |
| harness/t3-b13/684,13 | V2 | 113 | 207.28 | 1731.1 | 21 |
| harness/t3-b25/-615,-353 | BASE | 120 | 217.808 | 1787.95 | 22 |
| harness/t3-b25/-615,-353 | V1 | 159 | 140.379 | 1787.95 | 18 |
| harness/t3-b25/-615,-353 | V2 | 120 | 217.808 | 1787.95 | 22 |
| matrix-15/t1-s1/-5,72 | BASE | 60 | 466.667 | 887.2 | 36 |
| matrix-15/t1-s1/-5,72 | V1 | 59 | 455.431 | 885.35 | 36 |
| matrix-15/t1-s1/-5,72 | V2 | 60 | 466.667 | 887.2 | 36 |
| matrix-15/t1-s1/150,-455 | BASE | 99 | 31.179 | 115.35 | 7 |
| matrix-15/t1-s1/150,-455 | V1 | 90 | 31.463 | 157.6 | 7 |
| matrix-15/t1-s1/150,-455 | V2 | 99 | 31.179 | 115.35 | 7 |
| matrix-15/t1-s1/260,450 | BASE | 55 | 26.948 | 70.85 | 5 |
| matrix-15/t1-s1/260,450 | V1 | 61 | 27.381 | 67.15 | 7 |
| matrix-15/t1-s1/260,450 | V2 | 53 | 26.977 | 86.2 | 6 |
| matrix-15/t3-s3/-5,72 | BASE | 135 | 292.795 | 891.6 | 60 |
| matrix-15/t3-s3/-5,72 | V1 | 130 | 321.133 | 893 | 64 |
| matrix-15/t3-s3/-5,72 | V2 | 135 | 292.795 | 891.6 | 60 |
| matrix-15/t3-s3/150,-455 | BASE | 184 | 58.528 | 501.85 | 24 |
| matrix-15/t3-s3/150,-455 | V1 | 237 | 48.312 | 545.7 | 25 |
| matrix-15/t3-s3/150,-455 | V2 | 184 | 58.528 | 501.85 | 24 |
| matrix-15/t3-s3/260,450 | BASE | 101 | 119.226 | 858.05 | 24 |
| matrix-15/t3-s3/260,450 | V1 | 104 | 147.621 | 858.05 | 28 |
| matrix-15/t3-s3/260,450 | V2 | 102 | 154.231 | 858.05 | 31 |

| Fixture | Replan P/J/D | First P/J/D |
| --- | --- | --- |
| BASE | 1 / 1 / 2 | 0 / 0 / 0 |
| V1 | 0 / 0 / 0 | 0 / 0 / 2 |
| V2 | 0 / 1 / 2 | 0 / 0 / 0 |

## Sổ ứng viên

| Ứng viên | Commit | Trạng thái | Revert | GateWorse |
| --- | --- | --- | --- | --- |
| V1 | 44f614bcb531a1f2f02c564857b7b55aa04ab3f1 | reverted | 255a761da8a20bcc5340e4bc8c2b534356193d3e | 2 |
| V2 | 9c7539ec04299d90a499b714b248b6b513ac2f6c | reverted | 4a85c93707654f9d36fdd30944d921233c099962 | 1 |

V1 chỉ thêm guard walk && next.e===a.e vào điều kiện nhận replan. V2 thêm phạm vi passThrough như định nghĩa bên trên. Trigger, chooseNext, bookkeeping, field và số draw giữ nguyên; không thêm bù draw. Mỗi ứng viên dùng đúng một snapshot/seed cohort. Patch ứng viên bị loại nằm `e1b/rejected/`, patch giữ lại nằm `pieces/`.

## Null-control và delta probe

Null chèn đúng một draw bỏ ở mốc 300 hoặc 450 s mỗi instance. Không phải ngoại lệ cho gate. Các hàng so cùng sáu job (sáu cell headline và bốn cell harness); D một seed chỉ thông tin.

| Nguồn | Headline cells | Harness cells | gateWorse | D một seed >10% |
| --- | --- | --- | --- | --- |
| null-300 | 6 | 4 | 2 | 1 |
| null-450 | 6 | 4 | 1 | 3 |
| V1 | 6 | 4 | 2 | 3 |
| V2 | 6 | 4 | 1 | 5 |

Mọi delta khác không của các chỉ số hard gate (các chỉ số còn lại bằng nhau):

| Nguồn | Kind | Cell | Chỉ số | CD9 | Probe | Delta | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| null-300 | harness | 1,13 | max | 49.35 | 53.95 | 4.6 | TRƯỢT |
| null-300 | harness | 1,25 | max | 1209.1 | 1343.15 | 134.05 | TRƯỢT |
| null-300 | harness | 1,25 | episodes | 29 | 27 | -2 | tốt hơn |
| null-300 | harness | 3,25 | episodes | 185 | 184 | -1 | tốt hơn |
| null-300 | headline | 15,1,1,0 | lock.max | 40.1 | 39.55 | -0.55 | tốt hơn |
| null-300 | headline | 15,1,1,1 | lock.max | 64.95 | 57.5 | -7.45 | tốt hơn |
| null-300 | headline | 15,3,3,1 | lock.max | 148.7 | 62.1 | -86.6 | tốt hơn |
| null-300 | headline | 15,3,3,1 | lock.episodes | 16 | 0 | -16 | tốt hơn |
| null-300 | headline | 15,3,3,1 | lock.cycleSamples | 3053 | 0 | -3053 | tốt hơn |
| null-450 | harness | 1,25 | max | 1209.1 | 1167.7 | -41.4 | tốt hơn |
| null-450 | harness | 1,25 | episodes | 29 | 24 | -5 | tốt hơn |
| null-450 | harness | 3,25 | episodes | 185 | 187 | 2 | TRƯỢT |
| null-450 | headline | 15,1,1,0 | lock.max | 40.1 | 37.2 | -2.9 | tốt hơn |
| null-450 | headline | 15,1,1,1 | lock.max | 64.95 | 61.35 | -3.6 | tốt hơn |
| null-450 | headline | 15,1,1,2 | lock.max | 71.2 | 57.1 | -14.1 | tốt hơn |
| null-450 | headline | 15,3,3,1 | lock.episodes | 16 | 13 | -3 | tốt hơn |
| V1 | harness | 1,13 | max | 49.35 | 48.95 | -0.4 | tốt hơn |
| V1 | harness | 1,25 | max | 1209.1 | 1582.55 | 373.45 | TRƯỢT |
| V1 | harness | 1,25 | episodes | 29 | 23 | -6 | tốt hơn |
| V1 | harness | 3,13 | max | 69.15 | 70.35 | 1.2 | TRƯỢT |
| V1 | harness | 3,25 | episodes | 185 | 158 | -27 | tốt hơn |
| V1 | headline | 15,1,1,0 | lock.max | 40.1 | 36.35 | -3.75 | tốt hơn |
| V1 | headline | 15,1,1,1 | lock.max | 64.95 | 61.05 | -3.9 | tốt hơn |
| V1 | headline | 15,1,1,2 | lock.max | 71.2 | 47.7 | -23.5 | tốt hơn |
| V1 | headline | 15,3,3,0 | lock.max | 45.8 | 45.6 | -0.2 | tốt hơn |
| V1 | headline | 15,3,3,1 | lock.max | 148.7 | 66.4 | -82.3 | tốt hơn |
| V1 | headline | 15,3,3,1 | lock.episodes | 16 | 0 | -16 | tốt hơn |
| V1 | headline | 15,3,3,1 | lock.cycleSamples | 3053 | 0 | -3053 | tốt hơn |
| V1 | headline | 15,3,3,2 | lock.max | 74.5 | 72.7 | -1.8 | tốt hơn |
| V2 | headline | 15,1,1,2 | lock.max | 71.2 | 69.5 | -1.7 | tốt hơn |
| V2 | headline | 15,3,3,2 | lock.max | 74.5 | 98.4 | 23.9 | TRƯỢT |

## Bảng headline CD9 / E1b

Cell headline = phút,tier,seed,area; area Centre/ĐBP/Cầu Đất theo thứ tự 0/1/2. Triplet = max s / episode >120 s / cycleSamples. Dấu — là chưa đo, không suy bằng nhau từ những cell khác.

Runtime cuối nguyên byte BASE. Các cột V1/V2 là số đo ứng viên đã hoàn nguyên; không có bản sửa cuối để đưa vào ma trận đầy đủ.

| Cell | CD9 | BASE | V1 | V2 |
| --- | --- | --- | --- | --- |
| 15,1,1,0 | 40.1 / 0 / 0 | 40.1 / 0 / 0 | 36.35 / 0 / 0 | 40.1 / 0 / 0 |
| 15,1,1,1 | 64.95 / 0 / 0 | 64.95 / 0 / 0 | 61.05 / 0 / 0 | 64.95 / 0 / 0 |
| 15,1,1,2 | 71.2 / 0 / 0 | 71.2 / 0 / 0 | 47.7 / 0 / 0 | 69.5 / 0 / 0 |
| 15,1,2,0 | 38.95 / 0 / 0 | — | — | — |
| 15,1,2,1 | 52.8 / 0 / 0 | — | — | — |
| 15,1,2,2 | 60.55 / 0 / 0 | — | — | — |
| 15,1,3,0 | 41.2 / 0 / 0 | — | — | — |
| 15,1,3,1 | 66.6 / 0 / 0 | — | — | — |
| 15,1,3,2 | 58.55 / 0 / 0 | — | — | — |
| 15,3,1,0 | 46.8 / 0 / 0 | — | — | — |
| 15,3,1,1 | 65.6 / 0 / 0 | — | — | — |
| 15,3,1,2 | 55 / 0 / 0 | — | — | — |
| 15,3,2,0 | 53.6 / 0 / 0 | — | — | — |
| 15,3,2,1 | 64.95 / 0 / 0 | — | — | — |
| 15,3,2,2 | 52.1 / 0 / 0 | — | — | — |
| 15,3,3,0 | 45.8 / 0 / 0 | 45.8 / 0 / 0 | 45.6 / 0 / 0 | 45.8 / 0 / 0 |
| 15,3,3,1 | 148.7 / 16 / 3053 | 148.7 / 16 / 3053 | 66.4 / 0 / 0 | 148.7 / 16 / 3053 |
| 15,3,3,2 | 74.5 / 0 / 0 | 74.5 / 0 / 0 | 72.7 / 0 / 0 | 98.4 / 0 / 0 |
| 30,1,1,0 | 42.5 / 0 / 0 | — | — | — |
| 30,1,1,1 | 64.95 / 0 / 1 | — | — | — |
| 30,1,1,2 | 71.2 / 0 / 0 | — | — | — |
| 30,1,2,0 | 38.95 / 0 / 0 | — | — | — |
| 30,1,2,1 | 52.8 / 0 / 0 | — | — | — |
| 30,1,2,2 | 62.9 / 0 / 0 | — | — | — |
| 30,1,3,0 | 41.2 / 0 / 0 | — | — | — |
| 30,1,3,1 | 66.6 / 0 / 0 | — | — | — |
| 30,1,3,2 | 58.55 / 0 / 0 | — | — | — |
| 30,3,1,0 | 47 / 0 / 0 | — | — | — |
| 30,3,1,1 | 68.5 / 0 / 0 | — | — | — |
| 30,3,1,2 | 55 / 0 / 0 | — | — | — |
| 30,3,2,0 | 53.6 / 0 / 0 | — | — | — |
| 30,3,2,1 | 64.95 / 0 / 0 | — | — | — |
| 30,3,2,2 | 68.85 / 0 / 0 | — | — | — |
| 30,3,3,0 | 48.8 / 0 / 0 | — | — | — |
| 30,3,3,1 | 148.7 / 16 / 3053 | — | — | — |
| 30,3,3,2 | 80.3 / 0 / 0 | — | — | — |

## Bảng harness CD9 / E1b

Cell harness = tier,index. Triplet = max s / episode >120 s / safety.

| Cell | CD9 | BASE | V1 | V2 |
| --- | --- | --- | --- | --- |
| 1,0 | 145.45 / 265 / 0 | — | — | — |
| 1,1 | 1772.75 / 508 / 0 | — | — | — |
| 1,2 | 19.45 / 0 / 0 | — | — | — |
| 1,3 | 10.55 / 0 / 0 | — | — | — |
| 1,4 | 64.85 / 0 / 0 | — | — | — |
| 1,5 | 9.15 / 0 / 0 | — | — | — |
| 1,6 | 63.6 / 0 / 0 | — | — | — |
| 1,7 | 46.75 / 0 / 0 | — | — | — |
| 1,8 | 50.45 / 0 / 0 | — | — | — |
| 1,9 | 21.15 / 0 / 0 | — | — | — |
| 1,10 | 1332.25 / 123 / 0 | — | — | — |
| 1,11 | 8.45 / 0 / 0 | — | — | — |
| 1,12 | 14.15 / 0 / 0 | — | — | — |
| 1,13 | 49.35 / 0 / 0 | 49.35 / 0 / 0 | 48.95 / 0 / 0 | 49.35 / 0 / 0 |
| 1,14 | 1797.15 / 78 / 0 | — | — | — |
| 1,15 | 15.25 / 0 / 0 | — | — | — |
| 1,16 | 8.1 / 0 / 0 | — | — | — |
| 1,17 | 581.55 / 48 / 0 | — | — | — |
| 1,18 | 6.9 / 0 / 0 | — | — | — |
| 1,19 | 12.85 / 0 / 0 | — | — | — |
| 1,20 | 39.25 / 0 / 0 | — | — | — |
| 1,21 | 90.8 / 0 / 0 | — | — | — |
| 1,22 | 1763.75 / 28 / 0 | — | — | — |
| 1,23 | 75.05 / 0 / 0 | — | — | — |
| 1,24 | 56.15 / 0 / 0 | — | — | — |
| 1,25 | 1209.1 / 29 / 0 | 1209.1 / 29 / 0 | 1582.55 / 23 / 0 | 1209.1 / 29 / 0 |
| 1,26 | 50.35 / 0 / 0 | — | — | — |
| 3,0 | 155.15 / 564 / 0 | — | — | — |
| 3,1 | 1758.75 / 1107 / 0 | — | — | — |
| 3,2 | 48.35 / 0 / 0 | — | — | — |
| 3,3 | 21.65 / 0 / 0 | — | — | — |
| 3,4 | 145.55 / 481 / 0 | — | — | — |
| 3,5 | 5.6 / 0 / 0 | — | — | — |
| 3,6 | 898.5 / 105 / 0 | — | — | — |
| 3,7 | 581.95 / 93 / 0 | — | — | — |
| 3,8 | 52.75 / 0 / 0 | — | — | — |
| 3,9 | 1782.65 / 300 / 0 | — | — | — |
| 3,10 | 165.15 / 29 / 0 | — | — | — |
| 3,11 | 1077.3 / 35 / 0 | — | — | — |
| 3,12 | 69 / 0 / 0 | — | — | — |
| 3,13 | 69.15 / 0 / 0 | 69.15 / 0 / 0 | 70.35 / 0 / 0 | 69.15 / 0 / 0 |
| 3,14 | 1799.95 / 304 / 0 | — | — | — |
| 3,15 | 27.95 / 0 / 0 | — | — | — |
| 3,16 | 4.55 / 0 / 0 | — | — | — |
| 3,17 | 451.95 / 92 / 0 | — | — | — |
| 3,18 | 8.55 / 0 / 0 | — | — | — |
| 3,19 | 422.75 / 660 / 0 | — | — | — |
| 3,20 | 47.75 / 0 / 0 | — | — | — |
| 3,21 | 90.75 / 0 / 0 | — | — | — |
| 3,22 | 1707.6 / 45 / 0 | — | — | — |
| 3,23 | 131.25 / 8 / 0 | — | — | — |
| 3,24 | 145.15 / 44 / 0 | — | — | — |
| 3,25 | 1705.95 / 185 / 0 | 1705.95 / 185 / 0 | 1705.95 / 158 / 0 | 1705.95 / 185 / 0 |
| 3,26 | 1148.05 / 388 / 0 | — | — | — |

## Trung bình D ba seed

Không chạy ma trận cuối vì probe bị loại; không có trung bình ba seed của E1b. Một seed không thay thế gate trung bình.

## Tốt hơn / bằng / xấu hơn so live, CD8, CD9

Đếm theo scalar hard gate trên các cell đã đo, không coi các cell chưa đo là bằng. Harness dùng max/episodes/safety; headline dùng lock và toàn bộ safety.

| Nguồn | Sàn | Kind | Cells | Tốt hơn | Bằng | Xấu hơn |
| --- | --- | --- | --- | --- | --- | --- |
| BASE | live | headline | 6 | 40 | 55 | 1 |
| BASE | live | harness | 4 | 8 | 4 | 0 |
| BASE | cd8 | headline | 6 | 0 | 96 | 0 |
| BASE | cd8 | harness | 4 | 4 | 8 | 0 |
| BASE | cd9 | headline | 6 | 0 | 96 | 0 |
| BASE | cd9 | harness | 4 | 0 | 12 | 0 |
| null-300 | live | headline | 6 | 40 | 56 | 0 |
| null-300 | live | harness | 4 | 8 | 4 | 0 |
| null-300 | cd8 | headline | 6 | 5 | 91 | 0 |
| null-300 | cd8 | harness | 4 | 6 | 5 | 1 |
| null-300 | cd9 | headline | 6 | 5 | 91 | 0 |
| null-300 | cd9 | harness | 4 | 2 | 8 | 2 |
| null-450 | live | headline | 6 | 40 | 55 | 1 |
| null-450 | live | harness | 4 | 8 | 4 | 0 |
| null-450 | cd8 | headline | 6 | 4 | 92 | 0 |
| null-450 | cd8 | harness | 4 | 6 | 5 | 1 |
| null-450 | cd9 | headline | 6 | 4 | 92 | 0 |
| null-450 | cd9 | harness | 4 | 2 | 9 | 1 |
| V1 | live | headline | 6 | 40 | 56 | 0 |
| V1 | live | harness | 4 | 8 | 4 | 0 |
| V1 | cd8 | headline | 6 | 8 | 88 | 0 |
| V1 | cd8 | harness | 4 | 6 | 5 | 1 |
| V1 | cd9 | headline | 6 | 8 | 88 | 0 |
| V1 | cd9 | harness | 4 | 3 | 7 | 2 |
| V2 | live | headline | 6 | 40 | 55 | 1 |
| V2 | live | harness | 4 | 8 | 4 | 0 |
| V2 | cd8 | headline | 6 | 1 | 94 | 1 |
| V2 | cd8 | harness | 4 | 4 | 8 | 0 |
| V2 | cd9 | headline | 6 | 1 | 94 | 1 |
| V2 | cd9 | harness | 4 | 0 | 12 | 0 |

Tách riêng chỉ số flow; mỗi ô là tốt hơn / bằng / xấu hơn. Cycle của harness chỉ thông tin.

| Nguồn | Sàn | Kind | Max | Episode | Cycle samples |
| --- | --- | --- | --- | --- | --- |
| BASE | live | headline | 6 / 0 / 0 | 6 / 0 / 0 | 0 / 5 / 1 |
| BASE | live | harness | 4 / 0 / 0 | 4 / 0 / 0 | 0 / 2 / 2 |
| BASE | cd8 | headline | 0 / 6 / 0 | 0 / 6 / 0 | 0 / 6 / 0 |
| BASE | cd8 | harness | 2 / 2 / 0 | 2 / 2 / 0 | 2 / 2 / 0 |
| BASE | cd9 | headline | 0 / 6 / 0 | 0 / 6 / 0 | 0 / 6 / 0 |
| BASE | cd9 | harness | 0 / 4 / 0 | 0 / 4 / 0 | 0 / 4 / 0 |
| V1 | live | headline | 6 / 0 / 0 | 6 / 0 / 0 | 0 / 6 / 0 |
| V1 | live | harness | 4 / 0 / 0 | 4 / 0 / 0 | 0 / 2 / 2 |
| V1 | cd8 | headline | 6 / 0 / 0 | 1 / 5 / 0 | 1 / 5 / 0 |
| V1 | cd8 | harness | 2 / 1 / 1 | 4 / 0 / 0 | 3 / 0 / 1 |
| V1 | cd9 | headline | 6 / 0 / 0 | 1 / 5 / 0 | 1 / 5 / 0 |
| V1 | cd9 | harness | 1 / 1 / 2 | 2 / 2 / 0 | 1 / 2 / 1 |
| V2 | live | headline | 6 / 0 / 0 | 6 / 0 / 0 | 0 / 5 / 1 |
| V2 | live | harness | 4 / 0 / 0 | 4 / 0 / 0 | 0 / 2 / 2 |
| V2 | cd8 | headline | 1 / 4 / 1 | 0 / 6 / 0 | 0 / 6 / 0 |
| V2 | cd8 | harness | 2 / 2 / 0 | 2 / 2 / 0 | 2 / 2 / 0 |
| V2 | cd9 | headline | 1 / 4 / 1 | 0 / 6 / 0 | 0 / 6 / 0 |
| V2 | cd9 | harness | 0 / 4 / 0 | 0 / 4 / 0 | 0 / 4 / 0 |

## Chi phí CPU theo tier và area

Không chạy CPU sau khi probe trượt và runtime đã hoàn nguyên, đúng nhánh fail-fast. Không có kết luận FPS, GPU hoặc hình ảnh.

## So sánh test

| TAP | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- |
| base | 4 | 2 | 2 | 0 | 0 |
| v1 | 4 | 4 | 0 | 0 | 0 |
| v2 | 4 | 3 | 0 | 0 | 1 |
| final | 4 | 2 | 0 | 2 | 0 |

| Suite | Xong | Files xong | Tổng files | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| e1b-base-all | True | 441 | 441 | 2778 | 2669 | 61 | 42 | 6 |
| e1b-final-strict | True | 36 | 36 | 146 | 131 | 0 | 9 | 6 |

| Test bắt buộc nguyên byte | Exit | Pass | Fail |
| --- | --- | --- | --- |
| tests/net/traffic_cd10_wait_clock.test.mjs | 0 | 1 | 0 |
| tests/net/traffic_cd11_shape.test.mjs | 0 | 1 | 0 |
| tests/net/traffic_cd9_court.test.mjs | 0 | 3 | 0 |
| tests/net/traffic_cd9_signals.test.mjs | 0 | 4 | 0 |

Strict so theo tên với đúng phần traffic trong whole BASE: 0 lỗi mới, 0 tệp BASE thiếu, pass=True.

| Nguồn | Cell | Replan reversal | Replan P | Pacing replan | Pacing replan P | Marker-only choice |
| --- | --- | --- | --- | --- | --- | --- |
| base-repro | 10 | 990 | 21 | 62 | 0 | 10 |
| e1b-v1 | 10 | 0 | 0 | 0 | 0 | 122 |
| e1b-v2 | 10 | 969 | 0 | 62 | 0 | 10 |

Lỗi dựng null ban đầu được lưu riêng ở `e1b/null-300-setup-error`: 1 job vừa mở bị dừng, 0 raw hoàn tất; không dùng để so gate. Hai null chính thức đều có manifest chỉ đổi traffic.js và đủ cùng cohort. Không loại hoặc chạy lại cell đã hoàn tất của null chính thức.

Không chạy lại whole suite trên runtime đã hoàn nguyên; không tuyên bố so sánh whole final. Strict và test E1b là kiểm cuối của nhánh NO-GO.

## Điểm kiểm ảnh trên host

| x | z | Replan reversal BASE Centre |
| --- | --- | --- |
| 67 | 142 | 4 |
| -39.2 | -4.24 | 3 |
| -64.938 | 85.294 | 2 |

Các điểm trên lấy từ sidecar; Claude kiểm trên host. Không chụp ảnh trong hộp.

## Còn lại

- Đã thử V1, hoàn nguyên vì harness (1,25) max 1209.1→1582.55; harness (3,13) max 69.15→70.35. Không thử thêm biến thể hay đổi seed/pha RNG.
- Đã thử V2, hoàn nguyên vì headline (15,3,3,2) lock.max 74.5→98.4. Không thử thêm biến thể hay đổi seed/pha RNG.
- Còn thiếu nghiệm thu cho một bản sửa giữ được sàn: full A/B, D trung bình ba seed và CPU. Các bước này không chạy sau probe trượt; không lấy cải thiện nơi khác bù cell xấu.
- Runtime cuối đúng BASE; giữ test đỏ, test hành vi còn đúng, sidecar đã chứng minh chỉ đọc và toàn bộ raw/patch của hai lần thử.
- Hướng tiếp theo cần giao riêng: tách việc chọn tuyến vỉa khỏi nguồn ngẫu nhiên toàn cục, đồng thời đo nhu cầu crossing và giữ nguyên gate. Không thực hiện hướng này trong E1b.

STATUS: NO-GO: V1 và V2 đều trượt sàn CD9; runtime đã hoàn nguyên.
