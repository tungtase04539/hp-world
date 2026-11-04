# E1aB — người đi bộ kẹt ở đèn và sân quay đầu

Báo cáo sinh bởi `tools/qa/cd10/cd12a_report.py`; số liệu lấy từ raw trong `/work/evidence/`. BASE thực của hộp là `4782861c`, bản gộp được cung cấp. Không dựng runtime CD9 lịch sử, không có ảnh GPU trong lượt này.

Bảng cuối dùng các output frozen observer từ `E1aB-final-waits`: 18 headline và 6 harness cell thực đo. Đây là độ phủ hiện có, không phải full 66-job.

## Ba hướng sửa, đã ghi trước khi sửa runtime

1. Nhận người đi bộ ở đầu cửa sổ không đủ dài và giữ reservation tới khi ra vỉa: có rủi ro tương tác exitArm thuộc E2b, nên không chọn đầu tiên.
2. Bỏ ý định băng đường sau đủ chu kỳ và đi tiếp quanh góc cùng vỉa: hướng thay thế E1aB chọn; không tăng tốc, không cấp reservation qua đường, không quay đầu như biến thể bị loại.
3. Ngân sách chờ theo sân thay vì theo cạnh, chỉ nếu đo được reset chia một lần đứng. Không giảm timeout court; không sửa replan.

## Baseline replay

| Replay | Khớp mọi quan sát |
| --- | --- |
| matrix-15/t1-s1.json.gz | đạt |
| matrix-15/t1-s1.diag.json.gz | đạt |
| harness/t1-b13.json.gz | đạt |
| harness/t3-b25.json.gz | đạt |

Chỉ bỏ provenance và timing theo reproduce.py; mọi số quan sát giao thông giữ nguyên. Bộ fixture tìm junction theo tọa độ, arm theo heading và osmId, không khóa ref/edge.

## Nguyên nhân và phân loại chờ BASE

| Nguyên nhân chính | Episode >60 s | Max s | Có owner đồng thời |
| --- | --- | --- | --- |
| other | 613 | 1798.70 | 0 |
| ownersTowards | 42 | 923.35 | 42 |
| window infeasible | 264 | 1788.05 | 158 |

Bảng từng episode: `E1aB/cause-classification.json.gz`; raw giữ toàn bộ đổi cờ owner và đồng hồ. `window infeasible` vẫn là nguyên nhân đủ để kẹt khi owner cũng có lúc chặn. Những episode `other` không bị gán nhầm cho hai mục tiêu.

| Cell/area | Walker | Chờ s | Need ban đầu | W | Owner từng chặn |
| --- | --- | --- | --- | --- | --- |
| E1aB-base-waits-r2/harness/t1-b8.walk.json.gz | 278 | 1593.35 | 13.22 | 12 | đạt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 375 | 1776.15 | 16.28 | 12 | đạt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 411 | 1753.70 | 14.13 | 12 | đạt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 181 | 1753.70 | 13.68 | 12 | trượt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 190 | 1727.10 | 13.62 | 12 | trượt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 1268 | 1418.15 | 19.29 | 12 | đạt |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | 4113 | 489.45 | 14.09 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 225 | 853.95 | 12.15 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 204 | 848.05 | 12.04 | 12 | trượt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 324 | 802.15 | 12.61 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 616 | 671.75 | 13.02 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 610 | 660.60 | 12.06 | 12 | trượt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 780 | 577.90 | 12.35 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 320 | 532.65 | 16.56 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | 1103 | 416.35 | 20.94 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 187 | 889.85 | 16.22 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 227 | 864.85 | 22.24 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 212 | 864.55 | 21.11 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 182 | 861.40 | 20.37 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 247 | 833.25 | 12.61 | 12 | trượt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 548 | 641.05 | 13.80 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 726 | 614.60 | 18.42 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | 1037 | 119.60 | 13.10 | 12 | trượt |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | 585 | 681.95 | 22.79 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | 1014 | 482.15 | 12.92 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | 1250 | 349.65 | 21.14 | 12 | đạt |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | 1202 | 202.35 | 16.63 | 12 | đạt |

Phố Ga: đo đúng box (670,1;24,9), tách khỏi các junction lân cận. Chưa tái hiện được một lần đứng >một chu kỳ tại đúng sân; test court là đối chứng, không phải bằng chứng red/green. Item 2 PARTIAL và runtime court giữ nguyên.

## Piece ledger

### signal-corner — `fcdcc2d4` — reverted

Revert: `df388440510d5b419b62cd113aef14d792806781`. Patch: `pieces/01-signal-corner.patch.gz`.

| Loại | Cell | Metric | CD9 | Probe |
| --- | --- | --- | --- | --- |
| headline | (15, 3, 1, 0) | lock.max | 46.80 | 47 |

| Cell | Kết quả bằng BASE | Hash cả lượt bằng | Mẫu motion | Hash motion bằng | Khác đầu s | Quyết định đầu walker tại crossing |
| --- | --- | --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 1, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 1, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 0) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 3, 0) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 3, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 3, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 3, 1, 0) | trượt | trượt | 1200 | trượt | 106.00 | đạt |
| (15, 3, 1, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 3, 1, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |

| Cell | Khác đầu s | Agent | Loại | Vị trí | Junction |
| --- | --- | --- | --- | --- | --- |
| (15, 3, 1, 0) | 106.00 | 225 | walk | [-201.78867049556442, 128.21097989369977] | [-211, 116] |

Projection SHA-256 giống pose_motion.mjs; giữ hash từng tick và 1.200 mẫu đầu mỗi cell. Lượt motion.py riêng (nếu hoàn tất) nằm `motion/`. Khác về sau do hệ quả đổi quyết định không được miễn gate.

| Cell/area | Đèn max walker s | Court max walker s |
| --- | --- | --- |
| E1aB-signal-corner-local-r2/matrix-15/t3-s1.walk.json.gz / [-5, 72] | 59.95 | chưa đo |

### signal-impossible — `478a9b4d` — reverted

Revert: `fe3eb390af9291362e08322d9c4159ac7ac3d822`. Patch: `pieces/03-signal-impossible.patch.gz`.

| Loại | Cell | Metric | CD9 | Probe |
| --- | --- | --- | --- | --- |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 46 |

| Cell | Kết quả bằng BASE | Hash cả lượt bằng | Mẫu motion | Hash motion bằng | Khác đầu s | Quyết định đầu walker tại crossing |
| --- | --- | --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 1, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 1, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 0) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 1, 2, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 3, 3, 0) | trượt | trượt | 1200 | đạt | 218.00 | đạt |
| (15, 3, 3, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 3, 3, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |

| Cell | Khác đầu s | Agent | Loại | Vị trí | Junction |
| --- | --- | --- | --- | --- | --- |
| (15, 3, 3, 0) | 218.00 | 585 | walk | [-197.28108167352403, 120.5642717322139] | [-211, 116] |

Projection SHA-256 giống pose_motion.mjs; giữ hash từng tick và 1.200 mẫu đầu mỗi cell. Lượt motion.py riêng (nếu hoàn tất) nằm `motion/`. Khác về sau do hệ quả đổi quyết định không được miễn gate.

| Cell/area | Đèn max walker s | Court max walker s |
| --- | --- | --- |
| E1aB-signal-impossible-local/matrix-15/t3-s3.walk.json.gz / [-5, 72] | 27.05 | chưa đo |

Probe ưu tiên cùng runtime: `E1aB-impossible-priority`.

| Cell | Metric | BASE | Probe |
| --- | --- | --- | --- |
| (15, 3, 1, 0) | lock.max | 46.80 | 47.40 |

| Cell | Kết quả bằng | Hash bằng | Mẫu motion | Motion bằng | Khác đầu s | Walker tại crossing |
| --- | --- | --- | --- | --- | --- | --- |
| (15, 3, 1, 0) | trượt | trượt | 1200 | trượt | 46.00 | đạt |
| (15, 3, 1, 1) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |
| (15, 3, 1, 2) | đạt | đạt | 1200 | đạt | chưa đo | chưa đo |

### Motion.py độc lập cho signal-corner

| Seed | Mẫu BASE | Mẫu piece | Hash bằng | Khác đầu s |
| --- | --- | --- | --- | --- |
| 1 | 1200 | 1200 | trượt | 106.00 |
| 2 | 1200 | 1200 | trượt | 70.10 |
| 3 | 1200 | 1200 | đạt | chưa đo |

Mẫu motion.py chỉ phủ đoạn đầu của lượt. Hash từng tick của sidecar phủ toàn bộ cell đã hoàn tất; vì vậy một lượt có thể bằng trong motion nhưng khác ở thời điểm muộn hơn. Các lượt hủy/thiếu output không được tính là bằng.

## BASE / cuối: thời gian đứng của walker và M-3 cho E1b

Manifest toàn bộ JavaScript cuối so BASE: đạt. Không có runtime repair được giữ. Không chạy full 66-job cho composition đã bị loại; các ô chưa chạy dưới đây ghi rõ thiếu, không suy diễn từ byte equality.

| Cell/area | Tâm | Site | BASE max s | Cuối max s |
| --- | --- | --- | --- | --- |
| ('harness/t1-b13.walk.json.gz', 1) | [684, 13] | court | 60 | 60 |
| ('harness/t1-b8.walk.json.gz', 1) | [-271, -47] | signal | 1593.35 | 1593.35 |
| ('harness/t3-b13.walk.json.gz', 1) | [684, 13] | court | 60.00 | 60.00 |
| ('harness/t3-b8.walk.json.gz', 1) | [-271, -47] | signal | 1776.15 | 1776.15 |
| ('matrix-15/t3-s1.walk.json.gz', 0) | [-5, 72] | signal | 853.95 | 853.95 |
| ('matrix-15/t3-s2.walk.json.gz', 0) | [-5, 72] | signal | 889.85 | 889.85 |
| ('matrix-15/t3-s3.walk.json.gz', 0) | [-5, 72] | signal | 681.95 | 681.95 |

Các thời gian này là cận dưới nếu episode còn đứng khi kết thúc lượt. Cell không có episode tại site được ghi chưa đo, không coi là chờ bằng không.

### E1aB-base-waits-r2

| Cell | Area | Đèn max s | Court max s | Episode >60 s |
| --- | --- | --- | --- | --- |
| E1aB-base-waits-r2/harness/t1-b13.walk.json.gz | [684, 13] | chưa đo | 60 | 15 |
| E1aB-base-waits-r2/harness/t1-b25.walk.json.gz | [-615, -353] | chưa đo | chưa đo | 26 |
| E1aB-base-waits-r2/harness/t1-b8.walk.json.gz | [-271, -47] | 1593.35 | chưa đo | 40 |
| E1aB-base-waits-r2/harness/t3-b13.walk.json.gz | [684, 13] | chưa đo | 60.00 | 38 |
| E1aB-base-waits-r2/harness/t3-b25.walk.json.gz | [-615, -353] | chưa đo | chưa đo | 41 |
| E1aB-base-waits-r2/harness/t3-b8.walk.json.gz | [-271, -47] | 1776.15 | chưa đo | 82 |
| E1aB-base-waits-r2/matrix-15/t1-s1.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 53 |
| E1aB-base-waits-r2/matrix-15/t1-s1.walk.json.gz | [150, -455] | chưa đo | chưa đo | 8 |
| E1aB-base-waits-r2/matrix-15/t1-s1.walk.json.gz | [260, 450] | chưa đo | chưa đo | 3 |
| E1aB-base-waits-r2/matrix-15/t1-s2.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 57 |
| E1aB-base-waits-r2/matrix-15/t1-s2.walk.json.gz | [150, -455] | chưa đo | chưa đo | 7 |
| E1aB-base-waits-r2/matrix-15/t1-s2.walk.json.gz | [260, 450] | chưa đo | chưa đo | 2 |
| E1aB-base-waits-r2/matrix-15/t1-s3.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 45 |
| E1aB-base-waits-r2/matrix-15/t1-s3.walk.json.gz | [150, -455] | chưa đo | chưa đo | 8 |
| E1aB-base-waits-r2/matrix-15/t1-s3.walk.json.gz | [260, 450] | chưa đo | chưa đo | 1 |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | [-5, 72] | 853.95 | chưa đo | 83 |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | [150, -455] | chưa đo | chưa đo | 41 |
| E1aB-base-waits-r2/matrix-15/t3-s1.walk.json.gz | [260, 450] | chưa đo | chưa đo | 31 |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | [-5, 72] | 889.85 | chưa đo | 98 |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | [150, -455] | chưa đo | chưa đo | 48 |
| E1aB-base-waits-r2/matrix-15/t3-s2.walk.json.gz | [260, 450] | chưa đo | chưa đo | 33 |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | [-5, 72] | 681.95 | chưa đo | 90 |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | [150, -455] | chưa đo | chưa đo | 42 |
| E1aB-base-waits-r2/matrix-15/t3-s3.walk.json.gz | [260, 450] | chưa đo | chưa đo | 27 |

### E1aB-base-signal-diag

| Cell | Area | Đèn max s | Court max s | Episode >60 s |
| --- | --- | --- | --- | --- |
| E1aB-base-signal-diag/matrix-15/t3-s1.walk.json.gz | [-211, 116] | 854.05 | chưa đo | 65 |

Diag, not a gate: tâm đặt riêng tại đèn.

### E1aB-final-waits

| Cell | Area | Đèn max s | Court max s | Episode >60 s |
| --- | --- | --- | --- | --- |
| E1aB-final-waits/harness/t1-b13.walk.json.gz | [684, 13] | chưa đo | 60 | 15 |
| E1aB-final-waits/harness/t1-b25.walk.json.gz | [-615, -353] | chưa đo | chưa đo | 26 |
| E1aB-final-waits/harness/t1-b8.walk.json.gz | [-271, -47] | 1593.35 | chưa đo | 40 |
| E1aB-final-waits/harness/t3-b13.walk.json.gz | [684, 13] | chưa đo | 60.00 | 38 |
| E1aB-final-waits/harness/t3-b25.walk.json.gz | [-615, -353] | chưa đo | chưa đo | 41 |
| E1aB-final-waits/harness/t3-b8.walk.json.gz | [-271, -47] | 1776.15 | chưa đo | 82 |
| E1aB-final-waits/matrix-15/t1-s1.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 53 |
| E1aB-final-waits/matrix-15/t1-s1.walk.json.gz | [150, -455] | chưa đo | chưa đo | 8 |
| E1aB-final-waits/matrix-15/t1-s1.walk.json.gz | [260, 450] | chưa đo | chưa đo | 3 |
| E1aB-final-waits/matrix-15/t1-s2.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 57 |
| E1aB-final-waits/matrix-15/t1-s2.walk.json.gz | [150, -455] | chưa đo | chưa đo | 7 |
| E1aB-final-waits/matrix-15/t1-s2.walk.json.gz | [260, 450] | chưa đo | chưa đo | 2 |
| E1aB-final-waits/matrix-15/t1-s3.walk.json.gz | [-5, 72] | chưa đo | chưa đo | 45 |
| E1aB-final-waits/matrix-15/t1-s3.walk.json.gz | [150, -455] | chưa đo | chưa đo | 8 |
| E1aB-final-waits/matrix-15/t1-s3.walk.json.gz | [260, 450] | chưa đo | chưa đo | 1 |
| E1aB-final-waits/matrix-15/t3-s1.walk.json.gz | [-5, 72] | 853.95 | chưa đo | 83 |
| E1aB-final-waits/matrix-15/t3-s1.walk.json.gz | [150, -455] | chưa đo | chưa đo | 41 |
| E1aB-final-waits/matrix-15/t3-s1.walk.json.gz | [260, 450] | chưa đo | chưa đo | 31 |
| E1aB-final-waits/matrix-15/t3-s2.walk.json.gz | [-5, 72] | 889.85 | chưa đo | 98 |
| E1aB-final-waits/matrix-15/t3-s2.walk.json.gz | [150, -455] | chưa đo | chưa đo | 48 |
| E1aB-final-waits/matrix-15/t3-s2.walk.json.gz | [260, 450] | chưa đo | chưa đo | 33 |
| E1aB-final-waits/matrix-15/t3-s3.walk.json.gz | [-5, 72] | 681.95 | chưa đo | 90 |
| E1aB-final-waits/matrix-15/t3-s3.walk.json.gz | [150, -455] | chưa đo | chưa đo | 42 |
| E1aB-final-waits/matrix-15/t3-s3.walk.json.gz | [260, 450] | chưa đo | chưa đo | 27 |

### E1aB-corner-signal-diag

| Cell | Area | Đèn max s | Court max s | Episode >60 s |
| --- | --- | --- | --- | --- |

Diag, not a gate: tâm đặt riêng tại đèn.

| Nguồn | Tâm | Số vào replan | Max đứng khi due | Max đứng có vào block | Thời gian đứng trong due |
| --- | --- | --- | --- | --- | --- |
| E1aB-base-m3/harness/t1-b13.m3.json.gz | [684, 13] | 4918 | 109.85 | 0 | 109.85 |
| E1aB-base-m3/harness/t3-b13.m3.json.gz | [684, 13] | 10016 | 1290.40 | 0 | 1290.40 |
| E1aB-base-m3/matrix-15/t1-s1.m3.json.gz | [-5, 72] | 835 | 789.90 | 0 | 789.90 |
| E1aB-base-m3/matrix-15/t1-s1.m3.json.gz | [150, -455] | 3678 | 115.30 | 0 | 115.30 |
| E1aB-base-m3/matrix-15/t1-s1.m3.json.gz | [260, 450] | 1354 | 45.10 | 0 | 45.10 |
| E1aB-base-m3/matrix-15/t1-s2.m3.json.gz | [-5, 72] | 1466 | 806.80 | 0 | 806.80 |
| E1aB-base-m3/matrix-15/t1-s2.m3.json.gz | [150, -455] | 3163 | 64.55 | 0 | 64.55 |
| E1aB-base-m3/matrix-15/t1-s2.m3.json.gz | [260, 450] | 1202 | 60.10 | 0 | 60.10 |
| E1aB-base-m3/matrix-15/t1-s3.m3.json.gz | [-5, 72] | 1182 | 804.60 | 0 | 804.60 |
| E1aB-base-m3/matrix-15/t1-s3.m3.json.gz | [150, -455] | 3344 | 104 | 0 | 104 |
| E1aB-base-m3/matrix-15/t1-s3.m3.json.gz | [260, 450] | 1560 | 69.10 | 0 | 69.10 |
| E1aB-base-m3/matrix-15/t3-s1.m3.json.gz | [-5, 72] | 3720 | 802.30 | 0 | 802.30 |
| E1aB-base-m3/matrix-15/t3-s1.m3.json.gz | [150, -455] | 11823 | 441.50 | 0 | 441.50 |
| E1aB-base-m3/matrix-15/t3-s1.m3.json.gz | [260, 450] | 3820 | 786.60 | 0 | 786.60 |
| E1aB-base-m3/matrix-15/t3-s2.m3.json.gz | [-5, 72] | 3933 | 733.40 | 0 | 733.40 |
| E1aB-base-m3/matrix-15/t3-s2.m3.json.gz | [150, -455] | 12267 | 654.15 | 0 | 654.15 |
| E1aB-base-m3/matrix-15/t3-s2.m3.json.gz | [260, 450] | 3340 | 740.45 | 0 | 740.45 |
| E1aB-base-m3/matrix-15/t3-s3.m3.json.gz | [-5, 72] | 4750 | 793.45 | 0 | 793.45 |
| E1aB-base-m3/matrix-15/t3-s3.m3.json.gz | [150, -455] | 13759 | 501.80 | 0 | 501.80 |
| E1aB-base-m3/matrix-15/t3-s3.m3.json.gz | [260, 450] | 3284 | 794.10 | 0 | 794.10 |
| E1aB-final-m3/harness/t1-b13.m3.json.gz | [684, 13] | 4918 | 109.85 | 0 | 109.85 |
| E1aB-final-m3/harness/t3-b13.m3.json.gz | [684, 13] | 10016 | 1290.40 | 0 | 1290.40 |
| E1aB-final-m3/matrix-15/t1-s1.m3.json.gz | [-5, 72] | 835 | 789.90 | 0 | 789.90 |
| E1aB-final-m3/matrix-15/t1-s1.m3.json.gz | [150, -455] | 3678 | 115.30 | 0 | 115.30 |
| E1aB-final-m3/matrix-15/t1-s1.m3.json.gz | [260, 450] | 1354 | 45.10 | 0 | 45.10 |
| E1aB-final-m3/matrix-15/t1-s2.m3.json.gz | [-5, 72] | 1466 | 806.80 | 0 | 806.80 |
| E1aB-final-m3/matrix-15/t1-s2.m3.json.gz | [150, -455] | 3163 | 64.55 | 0 | 64.55 |
| E1aB-final-m3/matrix-15/t1-s2.m3.json.gz | [260, 450] | 1202 | 60.10 | 0 | 60.10 |
| E1aB-final-m3/matrix-15/t1-s3.m3.json.gz | [-5, 72] | 1182 | 804.60 | 0 | 804.60 |
| E1aB-final-m3/matrix-15/t1-s3.m3.json.gz | [150, -455] | 3344 | 104 | 0 | 104 |
| E1aB-final-m3/matrix-15/t1-s3.m3.json.gz | [260, 450] | 1560 | 69.10 | 0 | 69.10 |
| E1aB-final-m3/matrix-15/t3-s1.m3.json.gz | [-5, 72] | 3720 | 802.30 | 0 | 802.30 |
| E1aB-final-m3/matrix-15/t3-s1.m3.json.gz | [150, -455] | 11823 | 441.50 | 0 | 441.50 |
| E1aB-final-m3/matrix-15/t3-s1.m3.json.gz | [260, 450] | 3820 | 786.60 | 0 | 786.60 |
| E1aB-final-m3/matrix-15/t3-s2.m3.json.gz | [-5, 72] | 3933 | 733.40 | 0 | 733.40 |
| E1aB-final-m3/matrix-15/t3-s2.m3.json.gz | [150, -455] | 12267 | 654.15 | 0 | 654.15 |
| E1aB-final-m3/matrix-15/t3-s2.m3.json.gz | [260, 450] | 3340 | 740.45 | 0 | 740.45 |
| E1aB-final-m3/matrix-15/t3-s3.m3.json.gz | [-5, 72] | 4750 | 793.45 | 0 | 793.45 |
| E1aB-final-m3/matrix-15/t3-s3.m3.json.gz | [150, -455] | 13759 | 501.80 | 0 | 501.80 |
| E1aB-final-m3/matrix-15/t3-s3.m3.json.gz | [260, 450] | 3284 | 794.10 | 0 | 794.10 |

M-3 tách điều kiện due với thực thi khối replan. Số 0 của hook đầu chỉ phản ánh nhánh thực thi khi đứng và không đủ kết luận; dùng sidecar M-3 riêng. Không sửa replanDue/khối replan.

## Headline CD9 / E1aB (36 cell)

| Phút | TIER | Seed | Vùng | Max CD9/cuối | Episodes CD9/cuối | Cycles CD9/cuối | Safety cuối |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 40.10 / 40.10 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 1 | ĐBP | 64.95 / 64.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 1 | Cầu Đất | 71.20 / 71.20 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | Centre | 38.95 / 38.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | ĐBP | 52.80 / 52.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | Cầu Đất | 60.55 / 60.55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | Centre | 41.20 / 41.20 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | ĐBP | 66.60 / 66.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | Cầu Đất | 58.55 / 58.55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | Centre | 46.80 / 46.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | ĐBP | 65.60 / 65.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | Cầu Đất | 55 / 55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | Centre | 53.60 / 53.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | ĐBP | 64.95 / 64.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | Cầu Đất | 52.10 / 52.10 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 3 | Centre | 45.80 / 45.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 3 | ĐBP | 148.70 / 148.70 | 16 / 16 | 3053 / 3053 | 0 |
| 15 | 3 | 3 | Cầu Đất | 74.50 / 74.50 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 1 | Centre | 42.50 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 1 | ĐBP | 64.95 / chưa đo | 0 / chưa đo | 1 / chưa đo | chưa đo |
| 30 | 1 | 1 | Cầu Đất | 71.20 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 2 | Centre | 38.95 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 2 | ĐBP | 52.80 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 2 | Cầu Đất | 62.90 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 3 | Centre | 41.20 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 3 | ĐBP | 66.60 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 1 | 3 | Cầu Đất | 58.55 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 1 | Centre | 47 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 1 | ĐBP | 68.50 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 1 | Cầu Đất | 55 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 2 | Centre | 53.60 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 2 | ĐBP | 64.95 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 2 | Cầu Đất | 68.85 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 3 | Centre | 48.80 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |
| 30 | 3 | 3 | ĐBP | 148.70 / chưa đo | 16 / chưa đo | 3053 / chưa đo | chưa đo |
| 30 | 3 | 3 | Cầu Đất | 80.30 / chưa đo | 0 / chưa đo | 0 / chưa đo | chưa đo |

## Harness CD9 / E1aB (54 cell)

| Cell | Tâm | Max CD9/cuối | Episodes CD9/cuối | Overlap cuối |
| --- | --- | --- | --- | --- |
| (1, 0) | [1338, 375] | 145.45 / chưa đo | 265 / chưa đo | chưa đo |
| (1, 1) | [1586, -31] | 1772.75 / chưa đo | 508 / chưa đo | chưa đo |
| (1, 2) | [-433, 845] | 19.45 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 3) | [-892, 1039] | 10.55 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 4) | [249, -395] | 64.85 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 5) | [-587, 1413] | 9.15 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 6) | [5, -511] | 63.60 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 7) | [-1274, 635] | 46.75 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 8) | [-271, -47] | 50.45 / 50.45 | 0 / 0 | 0 |
| (1, 9) | [1376, 77] | 21.15 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 10) | [1002, -636] | 1332.25 / chưa đo | 123 / chưa đo | chưa đo |
| (1, 11) | [385.04817584591046, -1533.9973419040257] | 8.45 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 12) | [-891, 400] | 14.15 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 13) | [684, 13] | 49.35 / 49.35 | 0 / 0 | 0 |
| (1, 14) | [1271, -489] | 1797.15 / chưa đo | 78 / chưa đo | chưa đo |
| (1, 15) | [-1039, 751] | 15.25 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 16) | [430, 1471] | 8.10 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 17) | [24, 789] | 581.55 / chưa đo | 48 / chưa đo | chưa đo |
| (1, 18) | [-838, 1305] | 6.90 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 19) | [-1475.1, -242.7] | 12.85 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 20) | [119, 1363] | 39.25 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 21) | [308.1073825503356, 181.9248322147651] | 90.80 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 22) | [1084.4618831413593, -998.5290905022151] | 1763.75 / chưa đo | 28 / chưa đo | chưa đo |
| (1, 23) | [-80, 563] | 75.05 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 24) | [-315, 589] | 56.15 / chưa đo | 0 / chưa đo | chưa đo |
| (1, 25) | [-615, -353] | 1209.10 / 1209.10 | 29 / 29 | 0 |
| (1, 26) | [-179, -344] | 50.35 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 0) | [1338, 375] | 155.15 / chưa đo | 564 / chưa đo | chưa đo |
| (3, 1) | [1586, -31] | 1758.75 / chưa đo | 1107 / chưa đo | chưa đo |
| (3, 2) | [-433, 845] | 48.35 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 3) | [-892, 1039] | 21.65 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 4) | [249, -395] | 145.55 / chưa đo | 481 / chưa đo | chưa đo |
| (3, 5) | [-587, 1413] | 5.60 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 6) | [5, -511] | 898.50 / chưa đo | 105 / chưa đo | chưa đo |
| (3, 7) | [-1274, 635] | 581.95 / chưa đo | 93 / chưa đo | chưa đo |
| (3, 8) | [-271, -47] | 52.75 / 52.75 | 0 / 0 | 0 |
| (3, 9) | [1376, 77] | 1782.65 / chưa đo | 300 / chưa đo | chưa đo |
| (3, 10) | [1002, -636] | 165.15 / chưa đo | 29 / chưa đo | chưa đo |
| (3, 11) | [385.04817584591046, -1533.9973419040257] | 1077.30 / chưa đo | 35 / chưa đo | chưa đo |
| (3, 12) | [-891, 400] | 69 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 13) | [684, 13] | 69.15 / 69.15 | 0 / 0 | 0 |
| (3, 14) | [1271, -489] | 1799.95 / chưa đo | 304 / chưa đo | chưa đo |
| (3, 15) | [-1039, 751] | 27.95 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 16) | [430, 1471] | 4.55 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 17) | [24, 789] | 451.95 / chưa đo | 92 / chưa đo | chưa đo |
| (3, 18) | [-838, 1305] | 8.55 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 19) | [-1475.1, -242.7] | 422.75 / chưa đo | 660 / chưa đo | chưa đo |
| (3, 20) | [119, 1363] | 47.75 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 21) | [308.1073825503356, 181.9248322147651] | 90.75 / chưa đo | 0 / chưa đo | chưa đo |
| (3, 22) | [1084.4618831413593, -998.5290905022151] | 1707.60 / chưa đo | 45 / chưa đo | chưa đo |
| (3, 23) | [-80, 563] | 131.25 / chưa đo | 8 / chưa đo | chưa đo |
| (3, 24) | [-315, 589] | 145.15 / chưa đo | 44 / chưa đo | chưa đo |
| (3, 25) | [-615, -353] | 1705.95 / 1705.95 | 185 / 185 | 0 |
| (3, 26) | [-179, -344] | 1148.05 / chưa đo | 388 / chưa đo | chưa đo |

## D means ba seed

| Phút | TIER | Vùng | Metric | CD9 | Cuối | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | D1 | 32 | 32 | đạt |
| 15 | 1 | Centre | D2 | 0 | 0 | đạt |
| 15 | 1 | Centre | D3 | 0 | 0 | đạt |
| 15 | 1 | Centre | D3s | 1.20 | 1.20 | đạt |
| 15 | 1 | Centre | D4 | 11.04 | 11.04 | đạt |
| 15 | 1 | Centre | D5mean | 20.20 | 20.20 | đạt |
| 15 | 1 | Centre | D5p90 | 41.47 | 41.47 | đạt |
| 15 | 1 | Centre | D5max | 98.03 | 98.03 | đạt |
| 15 | 1 | Centre | D6 | 720.67 | 720.67 | đạt |
| 15 | 1 | Centre | D8 | 0 | 0 | đạt |
| 15 | 1 | ĐBP | D1 | 48 | 48 | đạt |
| 15 | 1 | ĐBP | D2 | 1.33 | 1.33 | đạt |
| 15 | 1 | ĐBP | D3 | 0 | 0 | đạt |
| 15 | 1 | ĐBP | D3s | 5.27 | 5.27 | đạt |
| 15 | 1 | ĐBP | D4 | 7.57 | 7.57 | đạt |
| 15 | 1 | ĐBP | D5mean | 21.33 | 21.33 | đạt |
| 15 | 1 | ĐBP | D5p90 | 38.90 | 38.90 | đạt |
| 15 | 1 | ĐBP | D5max | 61.77 | 61.77 | đạt |
| 15 | 1 | ĐBP | D6 | 922 | 922 | đạt |
| 15 | 1 | ĐBP | D8 | 0 | 0 | đạt |
| 15 | 1 | Cầu Đất | D1 | 48 | 48 | đạt |
| 15 | 1 | Cầu Đất | D2 | 0.33 | 0.33 | đạt |
| 15 | 1 | Cầu Đất | D3 | 0 | 0 | đạt |
| 15 | 1 | Cầu Đất | D3s | 79.60 | 79.60 | đạt |
| 15 | 1 | Cầu Đất | D4 | 15.73 | 15.73 | đạt |
| 15 | 1 | Cầu Đất | D5mean | 24.27 | 24.27 | đạt |
| 15 | 1 | Cầu Đất | D5p90 | 50.23 | 50.23 | đạt |
| 15 | 1 | Cầu Đất | D5max | 117.17 | 117.17 | đạt |
| 15 | 1 | Cầu Đất | D6 | 724 | 724 | đạt |
| 15 | 1 | Cầu Đất | D8 | 0 | 0 | đạt |
| 15 | 3 | Centre | D1 | 32 | 32 | đạt |
| 15 | 3 | Centre | D2 | 0 | 0 | đạt |
| 15 | 3 | Centre | D3 | 0 | 0 | đạt |
| 15 | 3 | Centre | D3s | 2.30 | 2.30 | đạt |
| 15 | 3 | Centre | D4 | 10.89 | 10.89 | đạt |
| 15 | 3 | Centre | D5mean | 17.70 | 17.70 | đạt |
| 15 | 3 | Centre | D5p90 | 32.77 | 32.77 | đạt |
| 15 | 3 | Centre | D5max | 64.13 | 64.13 | đạt |
| 15 | 3 | Centre | D6 | 1170.33 | 1170.33 | đạt |
| 15 | 3 | Centre | D8 | 0 | 0 | đạt |
| 15 | 3 | ĐBP | D1 | 48 | 48 | đạt |
| 15 | 3 | ĐBP | D2 | 13.33 | 13.33 | đạt |
| 15 | 3 | ĐBP | D3 | 19.67 | 19.67 | đạt |
| 15 | 3 | ĐBP | D3s | 715.80 | 715.80 | đạt |
| 15 | 3 | ĐBP | D4 | 10.81 | 10.81 | đạt |
| 15 | 3 | ĐBP | D5mean | 25.30 | 25.30 | đạt |
| 15 | 3 | ĐBP | D5p90 | 46.30 | 46.30 | đạt |
| 15 | 3 | ĐBP | D5max | 123.57 | 123.57 | đạt |
| 15 | 3 | ĐBP | D6 | 1877.67 | 1877.67 | đạt |
| 15 | 3 | ĐBP | D8 | 0.67 | 0.67 | đạt |
| 15 | 3 | Cầu Đất | D1 | 48 | 48 | đạt |
| 15 | 3 | Cầu Đất | D2 | 1.33 | 1.33 | đạt |
| 15 | 3 | Cầu Đất | D3 | 6.33 | 6.33 | đạt |
| 15 | 3 | Cầu Đất | D3s | 104.07 | 104.07 | đạt |
| 15 | 3 | Cầu Đất | D4 | 17.18 | 17.18 | đạt |
| 15 | 3 | Cầu Đất | D5mean | 24.77 | 24.77 | đạt |
| 15 | 3 | Cầu Đất | D5p90 | 46.53 | 46.53 | đạt |
| 15 | 3 | Cầu Đất | D5max | 114.37 | 114.37 | đạt |
| 15 | 3 | Cầu Đất | D6 | 1076.67 | 1076.67 | đạt |
| 15 | 3 | Cầu Đất | D8 | 0 | 0 | đạt |

## Better / equal / worse so live, CD8 và CD9

| Matrix | So với | Tốt hơn | Bằng | Xấu hơn | Thiếu |
| --- | --- | --- | --- | --- | --- |
| headline | live | 18 | 0 | 0 | 18 |
| headline | cd8 | 0 | 18 | 0 | 18 |
| headline | cd9 | 0 | 18 | 0 | 18 |
| harness | live | 6 | 0 | 0 | 48 |
| harness | cd8 | 2 | 4 | 0 | 48 |
| harness | cd9 | 0 | 6 | 0 | 48 |

## Chi phí CPU theo TIER và vùng

Chưa có CPU đủ cặp theo protocol; không tuyên bố đạt gate. Các cặp đã hoàn tất được liệt kê dưới đây, lượt dở dang giữ raw riêng.

| TIER | Cặp xong | Cặp khai báo | Pooled delta % tạm |
| --- | --- | --- | --- |
| 1 | 4 | 4 | 5.13 |
| 2 | 3 | 4 | -1.51 |

| TIER | Vùng | BASE ms | Cuối ms | Delta % tạm |
| --- | --- | --- | --- | --- |
| 1 | Centre | 1.67 | 1.80 | 7.73 |
| 1 | ĐBP | 1.21 | 1.28 | 6.00 |
| 1 | Cầu Đất | 1.18 | 1.19 | 0.90 |
| 2 | Centre | 2.57 | 2.63 | 2.87 |
| 2 | ĐBP | 2.23 | 2.17 | -2.63 |
| 2 | Cầu Đất | 1.94 | 1.83 | -5.58 |

Theo ngưỡng protocol: TIER 1: trượt, TIER 2: chưa đủ cặp. Không miễn kết quả xấu vì runtime bằng nhau.

CPU trong hộp chỉ là tạm thời do dùng chung máy; phép chạy lại trên host rảnh quyết định gate. Runtime cuối là BASE, nên phép đo này không chứng minh hiệu năng của hai piece đã bị loại.

## Kiểm thử BASE / cuối

| TAP | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| court-base.tap.gz | 2 | 2 | 0 | 0 |
| signal-base-r2.tap.gz | chưa đo | chưa đo | chưa đo | chưa đo |
| signal-base-r3.tap.gz | 5 | 1 | 4 | 0 |
| signal-base.tap.gz | 5 | 1 | 4 | 0 |
| signal-corner-candidate.tap.gz | 10 | 6 | 4 | 0 |
| signal-corner-r2.tap.gz | 10 | 10 | 0 | 0 |
| signal-corner-r4.tap.gz | 5 | 5 | 0 | 0 |
| signal-impossible-r2.tap.gz | 10 | 10 | 0 | 0 |
| signal-impossible.tap.gz | chưa đo | chưa đo | chưa đo | chưa đo |

Test signal đã fail trước sửa và pass ở từng piece, được giữ trong commit/patch. Revert gỡ test phụ thuộc vào repair để cây cuối không chứa test đỏ có chủ ý. Test court còn lại là đối chứng BASE, không phải bằng chứng item 2 đã sửa. TAP không có tổng kết là lượt bị ngắt; không tính đạt.

BASE: `{"tests": 2414, "pass": 2322, "fail": 62, "cancelled": 0, "skipped": 30, "todo": 0}`.

Cuối: `{"tests": 2418, "pass": 2328, "fail": 60, "cancelled": 0, "skipped": 30, "todo": 0}`. So theo tên: đạt.

| Mới |
| --- |

| Lỗi nền còn |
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
| tests/j13b_ai.test.mjs :: 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms |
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

Strict: {"tests": 126, "pass": 126, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}; hoàn tất=True.

## Phạm vi tệp và provenance

```
KNOWLEDGE.md                                |  11 +
 docs/E1aB_REPORT.md                         | 605 ++++++++++++++++++++++++++++
 tests/net/traffic_cd12a_court_wait.test.mjs |  21 +
 tools/qa/cd10/cd12a_analyze.py              |  85 ++++
 tools/qa/cd10/cd12a_fixture.mjs             |  36 ++
 tools/qa/cd10/cd12a_package.py              |  70 ++++
 tools/qa/cd10/cd12a_replan_wait.mjs         |  32 ++
 tools/qa/cd10/cd12a_replan_wait.py          |  28 ++
 tools/qa/cd10/cd12a_report.py               | 184 +++++++++
 tools/qa/cd10/cd12a_runtime_check.mjs       |  35 ++
 tools/qa/cd10/cd12a_walk_wait.mjs           |  99 +++++
 tools/qa/cd10/cd12a_walk_wait.py            |  51 +++
 12 files changed, 1257 insertions(+)
```

Không sửa tệp owner khác, test cũ hay observer. KNOWLEDGE chỉ thêm phần E1aB ở cuối. Mỗi sửa/revert có commit và patch riêng; không rewrite history.

Bằng chứng xuất bằng `cd12a_package.py`: `E1aB/package/history.patch.gz` giữ lịch sử commit/revert theo thời gian; `sources.json` cùng các blob SHA-256 dựng lại snapshot đã đo; `inventory.json.gz` liệt kê checksum từng tệp. Các raw CD9/live/CD8 dùng trong bảng đã sao vào `E1aB/inputs/` với `input-map.json`. Kiểm phạm vi tệp nằm `E1aB/file-scope.json`.

## Điểm chụp cho Claude

Đèn (-211,116), góc nhìn vào approach từ phía đông: giờ game 10:00 hoặc 21:00, chờ phase walk khi `(trafficNow+off)%C` vừa qua đầu cửa sổ; walker nhanh có cửa sổ khả thi có thể băng đường. Cây cuối khớp BASE, không có hành vi đi vòng góc được giữ. Phố Ga (684,13), nhìn về sân (670,1;24,9), cùng thời điểm và seed trước/sau; quan sát đủ chu kỳ. Đây là hướng dẫn chụp, không phải kết quả hình ảnh.

## Còn lại

- Item 2 chưa có test thất bại trên BASE tại đúng sân; không nhận sửa lỗi host khi chỉ đo được chờ ở junction lân cận.
- TRAFFIC-CD9#4 → E1b: số M-3 và raw riêng để tiếp tục, khối replan giữ nguyên.
- E2a/E2b/E3 thuộc owner khác; sau merge E3 cần chạy lại fixture hình học và full floor.
- Nếu bảng full/CPU/strict thiếu, đó là nghiệm thu chưa hoàn tất; không miễn gate hoặc thay số còn thiếu bằng BASE.
- Mọi piece làm xấu probe đã revert. Hệ quả PRNG sau đổi tuyến là giả thuyết cần đo riêng, chưa chứng minh chỉ bằng locality. Hướng tiếp theo cần trace các lần rnd/spawn sau quyết định đầu để tách tác động hình học và chuỗi ngẫu nhiên; không tạo chuyển động giả.

STATUS: NO-GO: cả hai biến thể sửa đèn làm xấu floor và đã revert
