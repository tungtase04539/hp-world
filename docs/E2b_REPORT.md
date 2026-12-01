# E2bF — Traffic CD12-D

STATUS: NO-GO: P1 phá sàn; đã revert; O chỉ chẩn đoán

## Nguồn và tiến độ

Git trong hộp rút gọn tại `fcc93c8`; không có object `1d47e512`. Runtime được kiểm bằng replay raw CD11. Không sửa observer, seed, plan hay gate. Gián đoạn API làm trễ checkpoint chẩn đoán; các job dở được chạy tiếp bằng cùng nguồn seal. Báo cáo checkpoint đã commit trước khi có sửa runtime.

Mọi số dưới đây sinh bởi `tools/qa/cd12d/report.py`; manifest input SHA256: `e2b/report-inputs.json.gz`. Dấu — là chưa đo. Không có repair qua gate thì full A/B, safety dài và CPU không được coi là đạt.

Task clock gốc: 2026-11-05T07:37:39Z. Scheduler baseline bắt đầu sau phần đọc luật/runner; không ghi nhầm scheduler time là T+0. API gián đoạn nhiều lần: report đầu vẫn commit sớm, nhưng diagnosis đầy đủ trễ T+70. P1 đã quyết định/revert trước T+110; attribution sau đó được sửa và chạy lại bằng nguồn seal. Không mở P2/O. Phần còn lại dùng để khép bằng chứng và suite; runtime được revert trước stop-and-report.

| Commit | UTC | T+ phút | Checkpoint |
| --- | --- | --- | --- |
| 1d655792 | 2026-11-05T07:54:09+00:00 | 16.50 | docs(E2b): lưu checkpoint đầu và các gate còn chờ |
| 0a818ad4 | 2026-11-05T08:14:10+00:00 | 36.52 | docs(E2b): ghi replay CD11 đạt và census physical arm |
| 6724000f | 2026-11-05T08:53:08+00:00 | 75.48 | docs(E2b): chốt checkpoint chẩn đoán sau gián đoạn API |
| 4d445c36 | 2026-11-05T08:57:13+00:00 | 79.57 | fix(traffic): xét crossing vật lý theo đường còn lại và thời gian |
| 36c0e94d | 2026-11-05T09:15:14+00:00 | 97.58 | docs(E2b): lưu P1 cùng bằng chứng đỏ xanh trước probe |
| ff7ddff5 | 2026-11-05T09:17:23+00:00 | 99.73 | fix(traffic): hoàn tác P1 vì phá sàn b25 và headline |
| 44007024 | 2026-11-05T09:17:48+00:00 | 100.15 | docs(E2b): ghi quyết định NO-GO và các gate P1 trượt |
| be067f5b | 2026-11-05T09:25:28+00:00 | 107.82 | docs(E2b): cập nhật đủ probe chính và nguyên nhân S4 |
| 4d312af5 | 2026-11-05T09:30:09+00:00 | 112.50 | docs(E2b): hoàn tất chẩn đoán bốn headline và đối chứng sidecar |
| b1d264d8 | 2026-11-05T09:32:17+00:00 | 114.63 | docs(E2b): lưu strict suite và bảng probe đầy đủ |
| 98efa4a2 | 2026-11-05T09:41:50+00:00 | 124.18 | docs(E2b): lưu tiến độ suite và kiểm runtime đã hoàn tác |
| 605e4e09 | 2026-11-05T09:46:01+00:00 | 128.37 | docs(E2b): ghi base suite hoàn tất và waterbfs bằng byte |
| 393aeb7c | 2026-11-05T09:46:59+00:00 | 129.33 | docs(E2b): ghi trung thực mốc trễ và gián đoạn lượt chạy |
| 0ece6c37 | 2026-11-05T09:48:39+00:00 | 131.00 | docs(E2b): chốt timeline và năm owner guard đã đo |
| 70a29a47 | 2026-11-05T09:50:47+00:00 | 133.13 | docs(E2b): ghi giới hạn môi trường và lỗi suite nguyên trạng |
| da97b42f | 2026-11-05T09:51:48+00:00 | 134.15 | docs(E2b): chốt whole suite không có lỗi mới |
| 0c9ee448 | 2026-11-05T09:51:59+00:00 | 134.33 | docs(E2b): không nhận timeout hết lại là sửa runtime |
| cead8370 | 2026-11-05T09:55:29+00:00 | 137.83 | docs(E2b): ghi phạm vi area và xác minh nguồn đóng gói |
| a8c8c313 | 2026-11-05T09:58:01+00:00 | 140.37 | docs(E2b): ghi đủ owner metric base và P1 ở năm guard |
| c47db125 | 2026-11-05T09:59:07+00:00 | 141.47 | docs(E2b): ghi giới hạn geometry của P1 đã đo |
| 7b15f57a | 2026-11-05T10:05:29+00:00 | 147.83 | docs(E2b): nêu rõ đơn vị tick và crossing chồng nhau |
| 54ac1dde | 2026-11-05T10:06:43+00:00 | 149.07 | docs(E2b): lưu checkpoint phân loại link đang kiểm lại |
| 98ae9efd | 2026-11-05T10:17:28+00:00 | 159.82 | docs(E2b): tách max từng crossing và tổng queue mỗi area |

Replay: 13/13 tệp xác định bằng CD11; passed=True. Loại trừ đúng provenance và wall time theo cd12b/reproduce.py.

## Diagnosis — P census

| Box | Số member | Headline area | Mismatch | Ambiguous | Unresolved |
| --- | --- | --- | --- | --- | --- |
| 180.62, -753.52 | 3 |  | 6 | 0 | 0 |
| -33.58, 165.16 | 2 | 0 | 3 | 0 | 0 |
| -1381, 447 | 1 |  | 4 | 0 | 0 |
| 450, 603 | 4 | 2 | 9 | 0 | 4 |
| 1014.92, 1282.47 | 1 |  | 1 | 0 | 0 |
| -177, -628 | 1 |  | 1 | 0 | 0 |
| -211, -577 | 1 |  | 1 | 0 | 0 |
| -167, -559 | 1 |  | 1 | 0 | 0 |
| -204, -492 | 1 |  | 1 | 0 | 0 |
| -584.23, -9.72 | 1 |  | 2 | 0 | 0 |
| -116.30, 699.95 | 1 |  | 1 | 0 | 0 |
| 1370, -443 | 1 |  | 1 | 0 | 0 |
| 1444.94, -404.49 | 1 |  | 1 | 0 | 0 |
| 1476, -422 | 1 |  | 1 | 0 | 0 |
| 1419.91, -467.50 | 1 |  | 1 | 0 | 0 |
| 1394, -391 | 1 |  | 1 | 0 | 0 |
| -541, -470 | 1 |  | 3 | 0 | 0 |
| -1433.50, -483 | 1 |  | 2 | 0 | 0 |
| -1467, -488 | 1 |  | 1 | 0 | 0 |
| 302.96, 179.49 | 3 | 2 | 1 | 0 | 0 |
| 1580.56, 270.08 | 1 |  | 1 | 0 | 0 |
| 1609.84, 64.69 | 1 |  | 2 | 0 | 0 |
| 1829.74, 105.35 | 1 |  | 2 | 0 | 0 |
| 1852.51, 88.41 | 1 |  | 2 | 0 | 0 |
| 1820.18, 92.59 | 1 |  | 2 | 0 | 0 |
| -71, 1186 | 1 |  | 1 | 0 | 0 |
| 505.52, -244.99 | 3 |  | 5 | 0 | 4 |
| 565.93, 137.81 | 1 |  | 1 | 0 | 2 |
| 1171.68, 363.56 | 1 |  | 2 | 0 | 0 |
| 1168.63, 349.31 | 1 |  | 1 | 0 | 0 |
| -1555.14, -483.45 | 1 |  | 2 | 0 | 1 |
| -59, -885 | 1 |  | 1 | 0 | 0 |
| -45.84, -924.33 | 1 |  | 5 | 0 | 0 |
| -43.68, -957.25 | 1 |  | 7 | 0 | 0 |
| -112, -951 | 1 |  | 1 | 0 | 0 |
| -63.76, -955.14 | 1 |  | 7 | 0 | 0 |
| -8, -952 | 1 |  | 1 | 0 | 0 |
| -157, -949 | 1 |  | 1 | 0 | 0 |
| -66.52, -912.31 | 1 |  | 2 | 0 | 0 |
| -49.97, 82.15 | 2 | 0 | 3 | 0 | 0 |
| -40.89, -1507.39 | 1 |  | 1 | 0 | 0 |
| -40.90, -1520.81 | 1 |  | 2 | 0 | 0 |
| -64.22, -1520.97 | 1 |  | 2 | 0 | 1 |
| -64.26, -1507.05 | 1 |  | 1 | 0 | 1 |
| -21.77, 1181.14 | 1 |  | 6 | 0 | 2 |
| -533.70, -890.33 | 1 |  | 1 | 0 | 1 |
| 326.22, 606.53 | 1 | 2 | 2 | 0 | 1 |
| 367, -1510 | 1 |  | 1 | 0 | 2 |
| 277, 618 | 1 | 2 | 1 | 0 | 0 |
| 1285, 302 | 1 |  | 1 | 0 | 0 |
| 1371.42, 271.90 | 1 |  | 2 | 0 | 2 |
| 1395.74, 262.27 | 1 |  | 1 | 0 | 0 |
| 32, -868.43 | 1 |  | 3 | 0 | 0 |

Totals: {"boxes": 529, "affectedBoxes": 53, "differingRefs": 115, "ambiguousRefs": 0, "unresolvedRefs": 43}. Tâm và radius đọc từ raw headline; distinct ties không chọn theo array order. Toàn bộ box/ref/origin/heading trong `e2b/census.json.gz`.

## Diagnosis — P hold attribution

Sidecar finaldiag deterministic replay: True; 8/8 raw files equal. Chưa đủ file thì chưa kết luận non-interference.

Đơn vị vehicle-tick / walker-tick sau mỗi prepare. (i) holdReason=ped nhưng crossing segment thật không chạm profile còn lại; (ii) admitted/passing, không ped hold, có giao hình học và front arrival ước lượng ở 12 m/s ≤ thời gian walker còn lại + 1 s; (iii) ownersTowards thật trả true nhưng rear đã qua hoặc path đi arm khác. Geometry độc lập, không gọi runtime conflict budget. Walker call-site truyền thêm identity chỉ trong bản observed riêng. Off-chain không xác định bị loại và đếm riêng. Bản actual pending crossing dựng mouth/zebra sắp xin từ walker geometry; v2 provisional dùng arm cho refusal và gộp approach vào non-final, chưa tách intermediate. Finaldiag tách missedApproach riêng; chỉ finaldiag được dùng để kết luận link trung gian. Các bản cũ và run bị dừng được giữ trong evidence. Các cột link không nhất thiết loại trừ nhau: một vehicle-tick có thể gặp nhiều crossing. Đây là phép lấy mẫu trạng thái ở prepare; không tuyên bố collision thực từ missed count.

| Tier/seed/area | Revision | pedTicks | falseVehicle | missedFinal | missedIntermediate | missedApproach | walkerRefused | falseWalker | rearPassed | differentArm | unknown |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3, 3, 0 | finaldiag: approach separate | 7969 | 3555 | 0 | 6 | 0 | 20 | 20 | 0 | 20 | 4 |
| 3, 3, 1 | finaldiag: approach separate | 23269 | 3714 | 130 | 0 | 1779 | 793 | 4 | 4 | 2 | 0 |
| 3, 3, 2 | finaldiag: approach separate | 22018 | 4005 | 968 | 27 | 133 | 814 | 2 | 2 | 2 | 0 |
| 1, 1, 0 | finaldiag: approach separate | 1904 | 1450 | 29 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1, 1, 1 | finaldiag: approach separate | 12058 | 873 | 0 | 0 | 72 | 609 | 9 | 9 | 3 | 0 |
| 1, 1, 2 | finaldiag: approach separate | 15915 | 1233 | 248 | 0 | 111 | 383 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | finaldiag: approach separate | 7082 | 2379 | 0 | 0 | 0 | 8 | 8 | 0 | 8 | 4 |
| 3, 2, 1 | finaldiag: approach separate | 26197 | 6903 | 0 | 0 | 18 | 1125 | 1 | 1 | 0 | 0 |
| 3, 2, 2 | finaldiag: approach separate | 16361 | 3055 | 46 | 36 | 71 | 641 | 1 | 1 | 1 | 0 |
| 1, 2, 0 | finaldiag: approach separate | 3779 | 1715 | 0 | 54 | 49 | 0 | 0 | 0 | 0 | 0 |
| 1, 2, 1 | finaldiag: approach separate | 9960 | 1560 | 0 | 0 | 0 | 87 | 0 | 0 | 0 | 0 |
| 1, 2, 2 | finaldiag: approach separate | 15267 | 2016 | 5 | 0 | 7 | 105 | 1 | 1 | 0 | 0 |

Per area = toàn bubble của headline cell theo centre/seed/tier; census headline membership dùng radius 300 m của junctionDetail. Per box (chỉ box có số đếm khác 0):

| Tier/seed/area | Box | i false | ii final | ii intermediate | iii false | unknown |
| --- | --- | --- | --- | --- | --- | --- |
| 3, 3, 0 | -33.58, 165.16 | 984 | 0 | 6 | 20 | 0 |
| 3, 3, 0 | -49.97, 82.15 | 845 | 0 | 0 | 0 | 0 |
| 3, 3, 0 | 217.94, -15.02 | 2 | 0 | 0 | 0 | 4 |
| 3, 3, 0 | 36.29, -101.93 | 1076 | 0 | 0 | 0 | 0 |
| 3, 3, 0 | -39.20, -4.24 | 213 | 0 | 0 | 0 | 0 |
| 3, 3, 0 | -43.10, -96.60 | 303 | 0 | 0 | 0 | 0 |
| 3, 3, 0 | -191.50, -104.40 | 101 | 0 | 0 | 0 | 0 |
| 3, 3, 0 | 67, 142 | 31 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 344.66, -454.62 | 734 | 0 | 0 | 2 | 0 |
| 3, 3, 1 | 53, -459 | 1318 | 130 | 0 | 2 | 0 |
| 3, 3, 1 | -47.33, -400.01 | 126 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 201, -570.60 | 10 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 22.82, -547.51 | 90 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 203.79, -456.29 | 263 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 335.71, -589.08 | 348 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | -3.25, -557.32 | 17 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 33.70, -271.50 | 718 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | -49.75, -554.97 | 7 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | -50.12, -574.96 | 74 | 0 | 0 | 0 | 0 |
| 3, 3, 1 | 351.01, -359.20 | 9 | 0 | 0 | 0 | 0 |
| 3, 3, 2 | 220, 401 | 3160 | 116 | 0 | 2 | 0 |
| 3, 3, 2 | 326.22, 606.53 | 662 | 852 | 0 | 0 | 0 |
| 3, 3, 2 | 450, 603 | 26 | 0 | 27 | 0 | 0 |
| 3, 3, 2 | 366.43, 261.61 | 157 | 0 | 0 | 0 | 0 |
| 1, 1, 0 | -33.58, 165.16 | 36 | 29 | 0 | 0 | 0 |
| 1, 1, 0 | 67, 142 | 102 | 0 | 0 | 0 | 0 |
| 1, 1, 0 | 41, 59 | 695 | 0 | 0 | 0 | 0 |
| 1, 1, 0 | 36.29, -101.93 | 617 | 0 | 0 | 0 | 0 |
| 1, 1, 1 | 203.79, -456.29 | 249 | 0 | 0 | 6 | 0 |
| 1, 1, 1 | 64.81, -561.02 | 4 | 0 | 0 | 0 | 0 |
| 1, 1, 1 | 201, -570.60 | 1 | 0 | 0 | 0 | 0 |
| 1, 1, 1 | 53, -459 | 593 | 0 | 0 | 3 | 0 |
| 1, 1, 1 | 22.82, -547.51 | 26 | 0 | 0 | 0 | 0 |
| 1, 1, 2 | 220, 401 | 1233 | 248 | 0 | 0 | 0 |
| 3, 2, 0 | -33.58, 165.16 | 1391 | 0 | 0 | 8 | 0 |
| 3, 2, 0 | 36.29, -101.93 | 323 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | -191.50, -104.40 | 162 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | 217.94, -15.02 | 5 | 0 | 0 | 0 | 4 |
| 3, 2, 0 | -43.10, -96.60 | 36 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | 67, 142 | 172 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | 41, 59 | 154 | 0 | 0 | 0 | 0 |
| 3, 2, 0 | -49.97, 82.15 | 136 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 53, -459 | 3075 | 0 | 0 | 1 | 0 |
| 3, 2, 1 | 203.79, -456.29 | 186 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 344.66, -454.62 | 644 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 64.81, -561.02 | 1 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 335.71, -589.08 | 567 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | -45.23, -267.26 | 328 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 208.47, -264.72 | 111 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 351.01, -359.20 | 24 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 22.82, -547.51 | 58 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | -47.33, -400.01 | 332 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 61.56, -532.94 | 114 | 0 | 0 | 0 | 0 |
| 3, 2, 1 | 33.70, -271.50 | 1463 | 0 | 0 | 0 | 0 |
| 3, 2, 2 | 220, 401 | 2104 | 45 | 0 | 1 | 0 |
| 3, 2, 2 | 326.22, 606.53 | 727 | 1 | 0 | 0 | 0 |
| 3, 2, 2 | 366.43, 261.61 | 116 | 0 | 0 | 0 | 0 |
| 3, 2, 2 | 450, 603 | 108 | 0 | 36 | 0 | 0 |
| 1, 2, 0 | -49.97, 82.15 | 256 | 0 | 54 | 0 | 0 |
| 1, 2, 0 | 67, 142 | 103 | 0 | 0 | 0 | 0 |
| 1, 2, 0 | -33.58, 165.16 | 185 | 0 | 0 | 0 | 0 |
| 1, 2, 0 | 36.29, -101.93 | 572 | 0 | 0 | 0 | 0 |
| 1, 2, 0 | -39.20, -4.24 | 2 | 0 | 0 | 0 | 0 |
| 1, 2, 0 | -43.10, -96.60 | 313 | 0 | 0 | 0 | 0 |
| 1, 2, 0 | 41, 59 | 284 | 0 | 0 | 0 | 0 |
| 1, 2, 1 | 203.79, -456.29 | 170 | 0 | 0 | 0 | 0 |
| 1, 2, 1 | 53, -459 | 1380 | 0 | 0 | 0 | 0 |
| 1, 2, 1 | 61.56, -532.94 | 10 | 0 | 0 | 0 | 0 |
| 1, 2, 2 | 220, 401 | 2016 | 5 | 0 | 1 | 0 |

Centre T3 s3 lock attribution: {"max": 45.8, "id": 804, "x": -293.67569437082034, "z": 115.90805763141773, "box": [-288.10174330902555, 131.49369158052951], "holdReason": null}.

| T3 s3 area | Box x,z | D4 held s | D4 green s | D4 fraction |
| --- | --- | --- | --- | --- |
| 0 | -211, 116 | 31.80 | 645 | 0.05 |
| 0 | -288.10, 131.50 | 72.50 | 775 | 0.09 |
| 0 | -33.60, 165.20 | 87 | 1125 | 0.08 |
| 0 | -50, 82.10 | 95.30 | 750 | 0.13 |
| 1 | 53, -459 | 331 | 1153 | 0.29 |
| 1 | 344.70, -454.60 | 92.50 | 1104.30 | 0.08 |
| 1 | 203.80, -456.30 | 38.30 | 1155 | 0.03 |
| 1 | -52, -676 | 238.80 | 1590 | 0.15 |
| 1 | -45.20, -267.30 | 70.80 | 1060.50 | 0.07 |
| 1 | -48, -460.40 | 90.80 | 1153 | 0.08 |
| 1 | 357.50, -261.10 | 61.50 | 1050 | 0.06 |
| 1 | 85.70, -727.40 | 25.80 | 1260.30 | 0.02 |
| 2 | 450, 603 | 277.80 | 1200 | 0.23 |
| 2 | 220, 401 | 257.80 | 1242 | 0.21 |
| 2 | 326.20, 606.50 | 147.50 | 1273 | 0.12 |

## Diagnosis — O stall causes

Mỗi owner >120 s, sample 5 s: S2 trước nếu wait-cycle có committed owner; S3 nếu recorded non-owner blocker thật nằm trong swept path/box; S1 chỉ khi exit storage đầy và có dependency hiện hành; còn lại S4. Conditions chồng lấn lưu nguyên trong raw. Owner class theo modal sample; tie vào S4 và ghi tiedClasses. Owner-seconds toàn interval lấy đúng cd12b owner observer; post-threshold seconds tích phân sample. S4 không được đồng nhất với spillback hay lỗi control.

| Cell | Class | Owner episodes | Owner-seconds | Samples | Post-threshold s |
| --- | --- | --- | --- | --- | --- |
| 3, 25 | S1 | 0 | 0 | 3 | 15.30 |
| 3, 25 | S2 | 4 | 5256.85 | 939 | 4776.45 |
| 3, 25 | S3 | 2 | 290.60 | 10 | 45.20 |
| 3, 25 | S4 | 66 | 82076.25 | 14568 | 74138.75 |
| 1, 10 | S1 | 1 | 165.90 | 9 | 45.75 |
| 1, 10 | S2 | 0 | 0 | 0 | 0 |
| 1, 10 | S3 | 1 | 157.95 | 8 | 37.80 |
| 1, 10 | S4 | 5 | 686.40 | 19 | 85.85 |

| Cell | Class | Fraction owner-seconds % | Samples in wait cycle | Samples committed cycle | Samples own exit full |
| --- | --- | --- | --- | --- | --- |
| 3, 25 | S1 | 0.00 | 0 | 0 | 3 |
| 3, 25 | S2 | 6.00 | 939 | 939 | 0 |
| 3, 25 | S3 | 0.33 | 0 | 0 | 10 |
| 3, 25 | S4 | 93.67 | 0 | 0 | 1320 |
| 1, 10 | S1 | 16.42 | 0 | 0 | 9 |
| 1, 10 | S2 | 0.00 | 0 | 0 | 0 |
| 1, 10 | S3 | 15.63 | 0 | 0 | 8 |
| 1, 10 | S4 | 67.94 | 0 | 0 | 0 |

cycleSamples của harness đếm mọi wait-cycle mỗi tick; sample S2 là membership của long owner mỗi 5 s, không cộng hai metric như cùng một đơn vị. Một owner chờ owner khác chưa chắc nằm trong cycle; leader/merge/slot của trường hợp đó được giữ S4.

| Cell | Owner max | Native stationary max | cycleSamples | Floor native/cycles equal |
| --- | --- | --- | --- | --- |
| 3, 25 | 1712.45 | 1705.90 | 69625 | True |
| 1, 25 | 1212.30 | 1209.10 | 24342 | True |
| 1, 10 | 165.90 | 1332.60 | 27983 | True |
| 3, 10 | 173.25 | 159.10 | 24663 | True |
| 1, 22 | 1791.90 | 1763.60 | 35557 | True |

| Cell | Owner | Box | Duration s | Class | Tied classes |
| --- | --- | --- | --- | --- | --- |
| 3, 25 | 544 | -378.75, -503.80 | 142.65 | S3 | S3 |
| 3, 25 | 546 | -541, -470 | 150.80 | S4 | S4 |
| 3, 25 | 485 | -541, -470 | 149.30 | S4 | S4 |
| 3, 25 | 592 | -374.68, -484.25 | 174.00 | S4 | S4 |
| 3, 25 | 608 | -541, -470 | 211.40 | S4 | S4 |
| 3, 25 | 632 | -374.68, -484.25 | 147.95 | S3 | S3 |
| 3, 25 | 667 | -541, -470 | 200.10 | S4 | S4 |
| 3, 25 | 700 | -374.68, -484.25 | 153.75 | S2 | S2 |
| 3, 25 | 706 | -541, -470 | 147.40 | S4 | S4 |
| 3, 25 | 377 | -541, -470 | 732.30 | S4 | S4 |
| 3, 25 | 588 | -541, -470 | 147.05 | S4 | S4 |
| 3, 25 | 765 | -541, -470 | 147.85 | S4 | S4 |
| 3, 25 | 795 | -541, -470 | 149.05 | S4 | S4 |
| 3, 25 | 763 | -541, -470 | 258.00 | S4 | S4 |
| 3, 25 | 809 | -541, -470 | 315.40 | S4 | S4 |
| 3, 25 | 855 | -541, -470 | 267.05 | S4 | S4 |
| 3, 25 | 835 | -541, -470 | 152.10 | S4 | S4 |
| 3, 25 | 340 | -541, -470 | 1712.45 | S2 | S2 |
| 3, 25 | 481 | -541, -470 | 1706.55 | S2 | S2 |
| 3, 25 | 453 | -541, -470 | 1701.15 | S4 | S4 |
| 3, 25 | 490 | -541, -470 | 1695.15 | S4 | S4 |
| 3, 25 | 325 | -541, -470 | 1695.00 | S4 | S4 |
| 3, 25 | 347 | -541, -470 | 1695.00 | S4 | S4 |
| 3, 25 | 295 | -541, -470 | 1694.70 | S4 | S4 |
| 3, 25 | 468 | -541, -470 | 1693.50 | S4 | S4 |
| 3, 25 | 500 | -541, -470 | 1693.05 | S4 | S4 |
| 3, 25 | 279 | -541, -470 | 1691.40 | S4 | S4 |
| 3, 25 | 507 | -541, -470 | 1690.20 | S4 | S4 |
| 3, 25 | 300 | -541, -470 | 1689.90 | S4 | S4 |
| 3, 25 | 514 | -541, -470 | 1688.30 | S4 | S4 |
| 3, 25 | 517 | -541, -470 | 1687.80 | S4 | S4 |
| 3, 25 | 478 | -541, -470 | 1685.55 | S4 | S4 |
| 3, 25 | 342 | -541, -470 | 1685.45 | S4 | S4 |
| 3, 25 | 519 | -541, -470 | 1684.10 | S2 | S2 |
| 3, 25 | 352 | -541, -470 | 1683.45 | S4 | S4 |
| 3, 25 | 499 | -541, -470 | 1681.50 | S4 | S4 |
| 3, 25 | 545 | -541, -470 | 1679.10 | S4 | S4 |
| 3, 25 | 497 | -541, -470 | 1670.40 | S4 | S4 |
| 3, 25 | 455 | -541, -470 | 1652.40 | S4 | S4 |
| 3, 25 | 501 | -541, -470 | 1646.70 | S4 | S4 |
| 3, 25 | 539 | -541, -470 | 1644.85 | S4 | S4 |
| 3, 25 | 489 | -541, -470 | 1630.65 | S4 | S4 |
| 3, 25 | 555 | -541, -470 | 1630.35 | S4 | S4 |
| 3, 25 | 556 | -541, -470 | 1629.45 | S4 | S4 |
| 3, 25 | 559 | -541, -470 | 1627.05 | S4 | S4 |
| 3, 25 | 558 | -541, -470 | 1625.10 | S4 | S4 |
| 3, 25 | 590 | -541, -470 | 1624.55 | S4 | S4 |
| 3, 25 | 315 | -541, -470 | 1623.15 | S4 | S4 |
| 3, 25 | 596 | -541, -470 | 1621.25 | S4 | S4 |
| 3, 25 | 542 | -541, -470 | 1615.50 | S4 | S4 |
| 3, 25 | 476 | -541, -470 | 1592.40 | S4 | S4 |
| 3, 25 | 553 | -541, -470 | 1592.40 | S4 | S4 |
| 3, 25 | 583 | -541, -470 | 1592.40 | S4 | S4 |
| 3, 25 | 321 | -541, -470 | 1591.95 | S4 | S4 |
| 3, 25 | 566 | -541, -470 | 1590.20 | S4 | S4 |
| 3, 25 | 604 | -541, -470 | 1578.45 | S4 | S4 |
| 3, 25 | 449 | -541, -470 | 1566.00 | S4 | S4 |
| 3, 25 | 629 | -541, -470 | 1554.90 | S4 | S4 |
| 3, 25 | 606 | -541, -470 | 1550.85 | S4 | S4 |
| 3, 25 | 603 | -541, -470 | 1532.40 | S4 | S4 |
| 3, 25 | 269 | -541, -470 | 1508.40 | S4 | S4 |
| 3, 25 | 646 | -541, -470 | 1456.00 | S4 | S4 |
| 3, 25 | 663 | -541, -470 | 1438.35 | S4 | S4 |
| 3, 25 | 659 | -541, -470 | 1392.95 | S4 | S4 |
| 3, 25 | 291 | -541, -470 | 1347.30 | S4 | S4 |
| 3, 25 | 299 | -541, -470 | 1188.60 | S4 | S4 |
| 3, 25 | 714 | -541, -470 | 1165.65 | S4 | S4 |
| 3, 25 | 731 | -541, -470 | 1052.40 | S4 | S4 |
| 3, 25 | 363 | -541, -470 | 1052.40 | S4 | S4 |
| 3, 25 | 707 | -541, -470 | 903.80 | S4 | S4 |
| 3, 25 | 844 | -541, -470 | 382.65 | S4 | S4 |
| 3, 25 | 852 | -541, -470 | 272.40 | S4 | S4 |
| 1, 10 | 413 | 1104, -456 | 124.85 | S4 | S4 |
| 1, 10 | 387 | 1119.57, -445.81 | 157.95 | S3 | S3 |
| 1, 10 | 415 | 1104, -456 | 124.90 | S4 | S4 |
| 1, 10 | 398 | 1104, -456 | 165.90 | S1 | S1 |
| 1, 10 | 465 | 1104, -456 | 145.60 | S4 | S4 |
| 1, 10 | 491 | 1104, -456 | 145.80 | S4 | S4 |
| 1, 10 | 576 | 1104, -456 | 145.25 | S4 | S4 |

| Cell | S4 blocker fields | holdReason | Body margin 2 | Samples |
| --- | --- | --- | --- | --- |
| 3, 25 | leader | — | True | 9043 |
| 3, 25 | mergeBlocker | — | True | 3184 |
| 3, 25 | leader,mergeBlocker | — | True | 896 |
| 3, 25 | slotBlocker | — | True | 560 |
| 3, 25 | kinematicBlocker,mergeBlocker | — | True | 309 |
| 3, 25 | mergeBlocker | unsigYield | True | 224 |
| 3, 25 | kinematicBlocker,mergeBlocker | unsigYield | True | 140 |
| 3, 25 | kinematicBlocker,mergeBlocker | conflict | True | 43 |
| 3, 25 | mergeBlocker | conflict | True | 38 |
| 3, 25 | leader | — | False | 26 |
| 3, 25 | rollbackBlocker | — | False | 21 |
| 3, 25 |  | unsigYield | False | 14 |
| 3, 25 | kinematicBlocker | unsigYield | True | 11 |
| 3, 25 |  | — | False | 10 |
| 3, 25 | slotBlocker | — | False | 10 |
| 3, 25 |  | conflict | False | 9 |
| 3, 25 |  | exitFull | False | 8 |
| 3, 25 | leader | unsigYield | False | 6 |
| 3, 25 | leader | conflict | False | 5 |
| 3, 25 | leader,slotBlocker | — | False | 3 |
| 3, 25 | leader | exitFull | False | 2 |
| 3, 25 | slotBlocker,rollbackBlocker | — | False | 2 |
| 3, 25 |  | ped | False | 1 |
| 3, 25 | leader,slotBlocker | exitFull | False | 1 |
| 3, 25 | leader,rollbackBlocker | — | False | 1 |
| 3, 25 | leader,kinematicBlocker,mergeBlocker | — | True | 1 |
| 1, 10 | slotBlocker | — | True | 19 |

Piece O: DIAGNOSIS ONLY. S4 áp đảo ở T3 b25 và T1 b10; điều kiện S2/S3 clearly dominates chưa đạt. Không thử release/admission cũ, không có candidate O.

## Piece ledger / probes

P1 thay map bằng physical origin + heading; loại false holds bằng crossing geometry, kiểm mọi link còn lại; xe chưa admitted dùng earliest arrival 20 m/s và safety margin 1 s; ownersTowards theo rear progress. Sáu assertion đỏ trên base và xanh trên P1. Candidate dùng được cả arm object sao chép. Một biến thể đã đo; không thử biến thể 2 sau nhiều regression lớn. P1 được revert thực bằng git revert; regression giữ TODO/skip và patch gốc ở e2b/rejected/01-p1.patch.gz. Không giữ KNOWLEDGE section của repair bị loại. P1 chưa có safety proof; đường swept lấy mẫu 0.5 m và strip có margin. Bản QA cuối sửa cách lấy lateral của mouth trước khi đổi cạnh (dùng latCur thay vì prevLat); source P1 đã đo giữ nguyên logic cũ này, không sửa hậu nghiệm hay gắn số cũ cho code mới.

| Piece | Commit | Disposition | Probe |
| --- | --- | --- | --- |
| P1 | 4d445c368f67f58b7fa38bb70ca75cc7a96c0227 | reverted: floor failed / revert ff7ddff5 | e2b-p1 |

Probe coverage: {"harness": 5, "headline": 12}. gateWorse=8; oneSeedDProbes=24. DMeanFailures trống do thiếu bộ ba seed không chứng minh đạt mean gate. Không xin noise waiver: T1 b25 và T3 b10 tăng >10%, Centre T3 s3 trượt ngưỡng tuyệt đối; không cần seed thêm để kết luận loại.

| Kind | Cell | Metric | Base | P1 | Delta % |
| --- | --- | --- | --- | --- | --- |
| harness | 1, 25 | max | 1209.10 | 1542.60 | 27.58 |
| harness | 3, 10 | max | 165.15 | 454.50 | 175.20 |
| harness | 3, 25 | episodes | 185 | 195 | 5.41 |
| headline | 15, 1, 1, 0 | lock.max | 40.10 | 40.90 | 2.00 |
| headline | 15, 1, 2, 0 | lock.max | 38.95 | 47.40 | 21.69 |
| headline | 15, 3, 2, 2 | lock.max | 52.10 | 65.55 | 25.82 |
| headline | 15, 3, 3, 0 | lock.max | 45.80 | 46.95 | 2.51 |
| headline | 15, 3, 3, 2 | lock.max | 74.50 | 103 | 38.26 |

| Headline cell | Base D4 | P1 D4 | Delta % |
| --- | --- | --- | --- |
| 15, 1, 1, 0 | 9.06 | 10.44 | 15.19 |
| 15, 1, 1, 1 | 7.76 | 8.04 | 3.61 |
| 15, 1, 1, 2 | 14.22 | 14.87 | 4.56 |
| 15, 1, 2, 0 | 12.00 | 10.39 | -13.38 |
| 15, 1, 2, 1 | 7.96 | 7.39 | -7.16 |
| 15, 1, 2, 2 | 19.30 | 16.12 | -16.50 |
| 15, 3, 2, 0 | 9.97 | 9.81 | -1.61 |
| 15, 3, 2, 1 | 10.83 | 10.36 | -4.33 |
| 15, 3, 2, 2 | 20.82 | 19.93 | -4.24 |
| 15, 3, 3, 0 | 9.73 | 11.18 | 14.90 |
| 15, 3, 3, 1 | 12.11 | 9.70 | -19.90 |
| 15, 3, 3, 2 | 16.12 | 20.31 | 25.99 |

## Năm guard cells và Centre T3 s3

| Cell | Base max/episodes/cycles | Candidate | Base owner-hold | Candidate owner-hold |
| --- | --- | --- | --- | --- |
| 1, 10 | 1332.25, 123, 27983 | 1332.25, 123, 27983 | 165.90 | 165.90 |
| 1, 22 | 1763.75, 28, 35557 | 1763.75, 28, 35557 | 1791.90 | 1791.90 |
| 1, 25 | 1209.10, 29, 24342 | 1542.60, 25, 32062 | 1212.30 | 1548.30 |
| 3, 10 | 165.15, 29, 24663 | 454.50, 25, 30341 | 173.25 | 153.85 |
| 3, 25 | 1705.95, 185, 69625 | 1705.95, 195, 101657 | 1712.45 | 1712.45 |
| 15, 3, 3, 0 | 45.80, 0, 0 | 46.95, 0, 0 | — | — |

## Walker queues

Frozen sidecar có max queue và waiter-seconds/900 s (mean queue), KHÔNG đo mean individual waiting time. Không gọi mean queue là mean wait. Mean wait cần sidecar riêng nếu repair được giữ.

| Tier/seed/area | Base max per crossing | Base mean total queue | Candidate max per crossing | Candidate mean total queue |
| --- | --- | --- | --- | --- |
| 3, 3, 0 | 9 | 43.92 | 7 | 44.60 |
| 3, 3, 1 | 5 | 11.97 | 7 | 14.42 |
| 3, 3, 2 | 10 | 13.38 | 13 | 16.29 |
| 1, 1, 0 | 9 | 31.11 | 8 | 29.14 |
| 1, 1, 1 | 3 | 3.43 | 3 | 2.67 |
| 1, 1, 2 | 4 | 1.65 | 4 | 2.04 |
| 3, 2, 0 | 8 | 48.66 | 8 | 51.47 |
| 3, 2, 1 | 6 | 15.58 | 7 | 17.19 |
| 3, 2, 2 | 12 | 15.76 | 12 | 18.26 |
| 1, 2, 0 | 10 | 28.38 | 7 | 29.66 |
| 1, 2, 1 | 3 | 2.45 | 3 | 2.58 |
| 1, 2, 2 | 4 | 1.77 | 4 | 1.74 |

Mean individual wait từ `queue_wait.mjs`: mỗi episode stationary chưa đăng ký crossing; bao gồm thời gian đã quan sát của episode chưa kết thúc (censored), không suy diễn phần chờ tương lai.

| Tier/seed/area | Base episodes | Base max total queue | Base mean wait s | Base max wait s | P1 episodes | P1 max total queue | P1 mean wait s | P1 max wait s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3, 3, 0 | 135 | 60 | 292.79 | 891.60 | 115 | 61 | 349.02 | 893.00 |
| 3, 3, 1 | 184 | 24 | 58.53 | 501.85 | 210 | 25 | 61.79 | 678.60 |
| 3, 3, 2 | 101 | 24 | 119.23 | 858.05 | 108 | 25 | 135.71 | 858.05 |
| 1, 1, 0 | 60 | 36 | 466.67 | 887.20 | 70 | 35 | 374.65 | 885.35 |
| 1, 1, 1 | 99 | 7 | 31.18 | 115.35 | 94 | 7 | 25.53 | 106.30 |
| 1, 1, 2 | 55 | 5 | 26.95 | 70.85 | 52 | 7 | 35.31 | 143.25 |
| 3, 2, 0 | 121 | 62 | 361.92 | 889.90 | 114 | 63 | 406.30 | 889.90 |
| 3, 2, 1 | 197 | 27 | 71.17 | 891.45 | 184 | 27 | 84.06 | 689.00 |
| 3, 2, 2 | 102 | 29 | 139.03 | 827.70 | 95 | 29 | 172.94 | 827.70 |
| 1, 2, 0 | 74 | 36 | 345.13 | 886.80 | 61 | 36 | 437.58 | 890.30 |
| 1, 2, 1 | 76 | 7 | 28.94 | 160.40 | 73 | 7 | 31.73 | 150.50 |
| 1, 2, 2 | 53 | 6 | 30.05 | 61.15 | 48 | 5 | 32.69 | 142.55 |

## Target P attribution trước/sau

base-repro-finaldiag-reproduction.json.gz: deterministic equality=True.

e2b-p1-finaldiag-reproduction.json.gz: deterministic equality=True.

| Tier/seed/area | Metric | Base ticks | P1 ticks |
| --- | --- | --- | --- |
| 3, 3, 0 | falseVehicle | 3555 | 6 |
| 3, 3, 0 | missedFinal | 0 | 1 |
| 3, 3, 0 | missedIntermediate | 6 | 1 |
| 3, 3, 0 | falseWalker | 20 | 2 |
| 3, 3, 1 | falseVehicle | 3714 | 2642 |
| 3, 3, 1 | missedFinal | 130 | 0 |
| 3, 3, 1 | missedIntermediate | 0 | 0 |
| 3, 3, 1 | falseWalker | 4 | 6 |
| 3, 3, 2 | falseVehicle | 4005 | 1971 |
| 3, 3, 2 | missedFinal | 968 | 1 |
| 3, 3, 2 | missedIntermediate | 27 | 2 |
| 3, 3, 2 | falseWalker | 2 | 7 |
| 1, 1, 0 | falseVehicle | 1450 | 6 |
| 1, 1, 0 | missedFinal | 29 | 0 |
| 1, 1, 0 | missedIntermediate | 0 | 0 |
| 1, 1, 0 | falseWalker | 0 | 0 |
| 1, 1, 1 | falseVehicle | 873 | 1263 |
| 1, 1, 1 | missedFinal | 0 | 0 |
| 1, 1, 1 | missedIntermediate | 0 | 0 |
| 1, 1, 1 | falseWalker | 9 | 4 |
| 1, 1, 2 | falseVehicle | 1233 | 197 |
| 1, 1, 2 | missedFinal | 248 | 1 |
| 1, 1, 2 | missedIntermediate | 0 | 0 |
| 1, 1, 2 | falseWalker | 0 | 0 |
| 3, 2, 0 | falseVehicle | 2379 | 10 |
| 3, 2, 0 | missedFinal | 0 | 0 |
| 3, 2, 0 | missedIntermediate | 0 | 0 |
| 3, 2, 0 | falseWalker | 8 | 0 |
| 3, 2, 1 | falseVehicle | 6903 | 3898 |
| 3, 2, 1 | missedFinal | 0 | 0 |
| 3, 2, 1 | missedIntermediate | 0 | 0 |
| 3, 2, 1 | falseWalker | 1 | 0 |
| 3, 2, 2 | falseVehicle | 3055 | 2151 |
| 3, 2, 2 | missedFinal | 46 | 3 |
| 3, 2, 2 | missedIntermediate | 36 | 68 |
| 3, 2, 2 | falseWalker | 1 | 36 |
| 1, 2, 0 | falseVehicle | 1715 | 65 |
| 1, 2, 0 | missedFinal | 0 | 0 |
| 1, 2, 0 | missedIntermediate | 54 | 0 |
| 1, 2, 0 | falseWalker | 0 | 0 |
| 1, 2, 1 | falseVehicle | 1560 | 1998 |
| 1, 2, 1 | missedFinal | 0 | 0 |
| 1, 2, 1 | missedIntermediate | 0 | 0 |
| 1, 2, 1 | falseWalker | 0 | 5 |
| 1, 2, 2 | falseVehicle | 2016 | 169 |
| 1, 2, 2 | missedFinal | 5 | 2 |
| 1, 2, 2 | missedIntermediate | 0 | 0 |
| 1, 2, 2 | falseWalker | 1 | 1 |

| Metric | Base complete areas | P1 complete areas | Base total ticks | P1 total ticks |
| --- | --- | --- | --- | --- |
| falseVehicle | 12 | 12 | 32458 | 14376 |
| missedFinal | 12 | 12 | 1426 | 8 |
| missedIntermediate | 12 | 12 | 123 | 71 |
| falseWalker | 12 | 12 | 46 | 61 |

## 54-cell harness

| Tier/bubble | Center | CD11 max/episodes/cycles | Candidate |
| --- | --- | --- | --- |
| 1, 0 | 1338, 375 | 145.45, 265, 0 | — |
| 1, 1 | 1586, -31 | 1772.75, 508, 3024 | — |
| 1, 10 | 1002, -636 | 1332.25, 123, 27983 | 1332.25, 123, 27983 |
| 1, 11 | 385.05, -1534.00 | 8.45, 0, 0 | — |
| 1, 12 | -891, 400 | 14.15, 0, 0 | — |
| 1, 13 | 684, 13 | 49.35, 0, 0 | — |
| 1, 14 | 1271, -489 | 1797.15, 78, 68662 | — |
| 1, 15 | -1039, 751 | 15.25, 0, 0 | — |
| 1, 16 | 430, 1471 | 8.10, 0, 0 | — |
| 1, 17 | 24, 789 | 581.55, 48, 0 | — |
| 1, 18 | -838, 1305 | 6.90, 0, 0 | — |
| 1, 19 | -1475.10, -242.70 | 12.85, 0, 0 | — |
| 1, 2 | -433, 845 | 19.45, 0, 0 | — |
| 1, 20 | 119, 1363 | 39.25, 0, 0 | — |
| 1, 21 | 308.11, 181.92 | 90.80, 0, 0 | — |
| 1, 22 | 1084.46, -998.53 | 1763.75, 28, 35557 | 1763.75, 28, 35557 |
| 1, 23 | -80, 563 | 75.05, 0, 0 | — |
| 1, 24 | -315, 589 | 56.15, 0, 0 | — |
| 1, 25 | -615, -353 | 1209.10, 29, 24342 | 1542.60, 25, 32062 |
| 1, 26 | -179, -344 | 50.35, 0, 0 | — |
| 1, 3 | -892, 1039 | 10.55, 0, 0 | — |
| 1, 4 | 249, -395 | 64.85, 0, 0 | — |
| 1, 5 | -587, 1413 | 9.15, 0, 0 | — |
| 1, 6 | 5, -511 | 63.60, 0, 0 | — |
| 1, 7 | -1274, 635 | 46.75, 0, 0 | — |
| 1, 8 | -271, -47 | 50.45, 0, 0 | — |
| 1, 9 | 1376, 77 | 21.15, 0, 0 | — |
| 3, 0 | 1338, 375 | 155.15, 564, 0 | — |
| 3, 1 | 1586, -31 | 1758.75, 1107, 372 | — |
| 3, 10 | 1002, -636 | 165.15, 29, 24663 | 454.50, 25, 30341 |
| 3, 11 | 385.05, -1534.00 | 1077.30, 35, 0 | — |
| 3, 12 | -891, 400 | 69, 0, 1267 | — |
| 3, 13 | 684, 13 | 69.15, 0, 0 | — |
| 3, 14 | 1271, -489 | 1799.95, 304, 143800 | — |
| 3, 15 | -1039, 751 | 27.95, 0, 0 | — |
| 3, 16 | 430, 1471 | 4.55, 0, 0 | — |
| 3, 17 | 24, 789 | 451.95, 92, 17439 | — |
| 3, 18 | -838, 1305 | 8.55, 0, 0 | — |
| 3, 19 | -1475.10, -242.70 | 422.75, 660, 31631 | — |
| 3, 2 | -433, 845 | 48.35, 0, 0 | — |
| 3, 20 | 119, 1363 | 47.75, 0, 0 | — |
| 3, 21 | 308.11, 181.92 | 90.75, 0, 1 | — |
| 3, 22 | 1084.46, -998.53 | 1707.60, 45, 33230 | — |
| 3, 23 | -80, 563 | 131.25, 8, 285 | — |
| 3, 24 | -315, 589 | 145.15, 44, 11511 | — |
| 3, 25 | -615, -353 | 1705.95, 185, 69625 | 1705.95, 195, 101657 |
| 3, 26 | -179, -344 | 1148.05, 388, 75148 | — |
| 3, 3 | -892, 1039 | 21.65, 0, 0 | — |
| 3, 4 | 249, -395 | 145.55, 481, 14255 | — |
| 3, 5 | -587, 1413 | 5.60, 0, 0 | — |
| 3, 6 | 5, -511 | 898.50, 105, 18026 | — |
| 3, 7 | -1274, 635 | 581.95, 93, 49871 | — |
| 3, 8 | -271, -47 | 52.75, 0, 0 | — |
| 3, 9 | 1376, 77 | 1782.65, 300, 79019 | — |

## 36-cell headline

| Minutes/tier/seed/area | CD11 max/episodes/cycles | Candidate |
| --- | --- | --- |
| 15, 1, 1, 0 | 40.10, 0, 0 | 40.90, 0, 0 |
| 15, 1, 1, 1 | 64.95, 0, 0 | 56.35, 0, 0 |
| 15, 1, 1, 2 | 71.20, 0, 0 | 67.45, 0, 0 |
| 15, 1, 2, 0 | 38.95, 0, 0 | 47.40, 0, 0 |
| 15, 1, 2, 1 | 52.80, 0, 0 | 52.20, 0, 0 |
| 15, 1, 2, 2 | 60.55, 0, 0 | 51.80, 0, 0 |
| 15, 1, 3, 0 | 41.20, 0, 0 | — |
| 15, 1, 3, 1 | 66.60, 0, 0 | — |
| 15, 1, 3, 2 | 58.55, 0, 0 | — |
| 15, 3, 1, 0 | 46.80, 0, 0 | — |
| 15, 3, 1, 1 | 65.60, 0, 0 | — |
| 15, 3, 1, 2 | 55, 0, 0 | — |
| 15, 3, 2, 0 | 53.60, 0, 0 | 48.20, 0, 0 |
| 15, 3, 2, 1 | 64.95, 0, 0 | 64.30, 0, 0 |
| 15, 3, 2, 2 | 52.10, 0, 0 | 65.55, 0, 0 |
| 15, 3, 3, 0 | 45.80, 0, 0 | 46.95, 0, 0 |
| 15, 3, 3, 1 | 148.70, 16, 3053 | 63.75, 0, 0 |
| 15, 3, 3, 2 | 74.50, 0, 0 | 103, 0, 0 |
| 30, 1, 1, 0 | 42.50, 0, 0 | — |
| 30, 1, 1, 1 | 64.95, 0, 1 | — |
| 30, 1, 1, 2 | 71.20, 0, 0 | — |
| 30, 1, 2, 0 | 38.95, 0, 0 | — |
| 30, 1, 2, 1 | 52.80, 0, 0 | — |
| 30, 1, 2, 2 | 62.90, 0, 0 | — |
| 30, 1, 3, 0 | 41.20, 0, 0 | — |
| 30, 1, 3, 1 | 66.60, 0, 0 | — |
| 30, 1, 3, 2 | 58.55, 0, 0 | — |
| 30, 3, 1, 0 | 47, 0, 0 | — |
| 30, 3, 1, 1 | 68.50, 0, 0 | — |
| 30, 3, 1, 2 | 55, 0, 0 | — |
| 30, 3, 2, 0 | 53.60, 0, 0 | — |
| 30, 3, 2, 1 | 64.95, 0, 0 | — |
| 30, 3, 2, 2 | 68.85, 0, 0 | — |
| 30, 3, 3, 0 | 48.80, 0, 0 | — |
| 30, 3, 3, 1 | 148.70, 16, 3053 | — |
| 30, 3, 3, 2 | 80.30, 0, 0 | — |

## D means ba seed

| Minutes/tier/area | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | Candidate D4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15, 1, 0 | 32 | 0 | 0 | 1.20 | 11.04 | 20.20 | 41.47 | 98.03 | 720.67 | 0 | — |
| 15, 1, 1 | 48 | 1.33 | 0 | 5.27 | 7.57 | 21.33 | 38.90 | 61.77 | 922 | 0 | — |
| 15, 1, 2 | 48 | 0.33 | 0 | 79.60 | 15.73 | 24.27 | 50.23 | 117.17 | 724 | 0 | — |
| 15, 3, 0 | 32 | 0 | 0 | 2.30 | 10.89 | 17.70 | 32.77 | 64.13 | 1170.33 | 0 | — |
| 15, 3, 1 | 48 | 13.33 | 19.67 | 715.80 | 10.81 | 25.30 | 46.30 | 123.57 | 1877.67 | 0.67 | — |
| 15, 3, 2 | 48 | 1.33 | 6.33 | 104.07 | 17.18 | 24.77 | 46.53 | 114.37 | 1076.67 | 0 | — |
| 30, 1, 0 | 32 | 0 | 0 | 1.27 | 10.56 | 18.27 | 35.67 | 98.03 | 1468.33 | 0 | — |
| 30, 1, 1 | 48 | 2 | 0 | 8.07 | 7.08 | 21.40 | 39.07 | 62.23 | 1814.67 | 0 | — |
| 30, 1, 2 | 48 | 1.67 | 1.33 | 177.80 | 16.19 | 24.87 | 49.80 | 129.63 | 1453.33 | 0 | — |
| 30, 3, 0 | 32 | 0 | 0 | 8.07 | 10.82 | 17.37 | 32.07 | 65.50 | 2366 | 0 | — |
| 30, 3, 1 | 48 | 13.67 | 19.67 | 775.07 | 10.41 | 25.00 | 45.83 | 123.57 | 3810.33 | 0.67 | — |
| 30, 3, 2 | 48 | 2.33 | 11.67 | 185.43 | 16.78 | 25.70 | 48.17 | 124.07 | 2152.67 | 0 | — |

## Safety, tests, CPU, waterbfs

| Suite | Complete | Files done/total | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base-e2b-all | True | 415, 415 | 2620 | 2525 | 62 | 33 | 0 |
| e2b-final-all | True | 416, 416 | 2628 | 2527 | 62 | 39 | 0 |
| e2b-final-strict | True | 32, 32 | 129 | 122 | 0 | 7 | 0 |

Whole-suite named comparison: complete=True, new=0, inherited=62, resolved=2, missingBaseFiles=0, pass=True. Raw mọi tên lỗi: `e2b/test-comparison.json.gz` và `tests/*.json`.

Resolved names do khác lần chạy/timeout, không nhận là sửa runtime: ["tests/net/traffic16_sim.test.mjs :: file did not complete", "tests/net/traffic16_sim.test.mjs :: file exceeded wall timeout"]

| Focused TAP | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- |
| pedestrian-base.tap.gz | 6 | 0 | 6 | 0 | 0 |
| pedestrian-final-strict.tap.gz | 6 | 0 | 0 | 6 | 0 |
| pedestrian-p1.tap.gz | 6 | 6 | 0 | 0 | 0 |

| Observer source | Harness cells | Headline cells | Harness safety | Headline safety fields |
| --- | --- | --- | --- | --- |
| CD11 floor | 54 | 36 | 0 | {"conflictingGreenS": 0, "overlapContinuous": 0, "wrongWayContinuous": 0, "overlapSteps": 0, "wrongWaySteps": 0, "redEntries": 0, "overlapMax": 0, "wrongWayMax": 0} |
| base-repro | 5 | 12 | 0 | {"conflictingGreenS": 0, "overlapContinuous": 0, "wrongWayContinuous": 0, "overlapSteps": 0, "wrongWaySteps": 0, "redEntries": 0, "overlapMax": 0, "wrongWayMax": 0} |
| e2b-p1 | 5 | 12 | 0 | {"conflictingGreenS": 0, "overlapContinuous": 0, "wrongWayContinuous": 0, "overlapSteps": 0, "wrongWaySteps": 0, "redEntries": 0, "overlapMax": 0, "wrongWayMax": 0} |

Waterbfs: {"base": {"exit": 0, "files": {"output.log": "454a7358121e5dcb321211dfe0052692fcd4548eb0ae002766334d6003626ca6", "water_debug.png": "3282d999835a4133cb29f79d25b57a819821f10c4f13351bdbe99264a03ffdda"}}, "final": {"exit": 0, "files": {"output.log": "454a7358121e5dcb321211dfe0052692fcd4548eb0ae002766334d6003626ca6", "water_debug.png": "3282d999835a4133cb29f79d25b57a819821f10c4f13351bdbe99264a03ffdda"}}, "equal": true}. Runtime + KNOWLEDGE bằng byte base=True; changedFiles chỉ trong allowlist=True.

Nguồn đóng gói: {"base-repro": {"manifestFiles": 456, "different": [], "zipSHA256": "fe9d7b8f0d83b8849ddefaa2d24f45dbd0282ae3e1d5c250a4a59f13461dfb9c"}, "e2b-p1": {"manifestFiles": 456, "different": [], "zipSHA256": "01be196045f10a2354f3ad470862e730c3f581d9ddb5135de0d3e65fc8a88cd5"}}. Archives ở sources/base-repro.zip và sources/e2b-p1.zip; patch + revert trong e2b/commits.patch.gz; không có kept piece để export vào pieces/.

Không có node_modules được cung cấp và không cài gói. Whole-suite giữ nguyên các lỗi thiếu dependency/history/môi trường trong raw; không tạo exception list để bỏ tên lỗi mới. Strict suite không có lỗi. Waterbfs là kiểm CPU chức năng, không phải đo GPU.

Safety invariant unit/3 seeds × 2 tiers × 5 centres: KHÔNG CHẠY vì không kept piece. Observer safety 0 không thay thế admission invariant. CPU T1/T2 theo area, 4+4 quiet pairs: KHÔNG CHẠY sau probe fail. Full 54/36 candidate matrix: KHÔNG CHẠY; các dòng candidate — giữ nguyên là thiếu. Không chạy Chrome/GPU; host phụ trách diag/tour.

## Still open

- Ref 42: E3.
- Walker signal windows/replan: E1aF/E1b.
- P0-3: chưa sửa; P1 bị loại do flow gate. Cần giữ false-hold giảm mà không tạo thêm queue downstream.
- Owner hold: S4/chuỗi blocker vẫn mở; không giữ sửa owner trong lượt này.

STATUS: NO-GO: P1 phá sàn; đã revert; O chỉ chẩn đoán
