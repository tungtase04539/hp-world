# E2a — CD12-B: release junction ownership

**STATUS: NO-GO.** Một ứng viên được đo rồi revert bằng commit thật. T3 b25 vượt floor; không giữ sửa runtime. Kiểm thử lỗi trên base và probe đầy đủ của ứng viên được lưu.

Base host được giao `3c347219` (noibo); hộp nhập lịch sử phẳng tại `17c7750`. Không có ref `noibo` để chạy lệnh nguyên văn: kiểm byte các đường dẫn bảo vệ dùng `17c7750`. Không push, không cài dependency, không chạy Chrome/GPU.

Nguồn số liệu: script này đọc từng raw harness/headline của CD9 và CD11, các replay E2a, diagnosis và TAP. `e2a/analysis.json.gz` giữ kết quả có cấu trúc. Dấu — là chưa đo, không phải 0.

## Diagnosis

Replay `base-repro`: 9/9 tệp khớp mọi trường xác định với CD11 final, gồm hai headline và sidecar. Chỉ loại provenance / wall time đúng logic CD10. Toàn bộ floor CD11/CD9 có 0 scalar khác nhau.

Owner-hold: thời gian liên tục một agent thuộc Set owners của một junction, lấy cực đại của cell trên **mọi junction**. Theo dõi sau mỗi prepare và mỗi update; dùng grantAt cùng tick để đặt mốc admission và đóng khoảng tại lần đầu thấy removal. Thay movement identity phân biệt release/re-admission trong cùng update. Cột không đèn được báo riêng, không thay định nghĩa chính. Đây là phép đo ownership, khác stationary.

OBB thân xe dùng heading và nửa chiều dài thực; kiểm OBB–đĩa cho từng member tại margin 0/2. Bản raw `e2a/diagnosis.json.gz` liệt kê từng owner >120 s, agent id/type, junction/members, approach/next/chain, actual e/dir/s, controlPassed, v, body containment, tất cả điều kiện release thất bại, front cùng junction đang bị giữ và exitRoom free/need/tail. Snapshot mỗi 5 s sau ngưỡng, membership quan sát mỗi prepare/update. `ownerExit` là routeFor từ next hiện tại; nó không tự đại diện cho exit đã cam kết khi agent đã đổi route.

Đối chứng sidecar: 5/5 ô có native stationary max, cycleSamples và overlapSamples khớp raw frozen harness. Không gọi conflict cache runtime từ chẩn đoán.

Tại T3 b25, owner rời hộp nhưng giữ chain cũ được tái hiện. Nó có thể đi xa khỏi nút, trong khi movementPosition trả 0 vì actual ref không còn thuộc chain; điều kiện exited vẫn yêu cầu last link. Các owner cực đại khác còn thân xe trong hộp. T1 b10 không có owner >120 s nào đã ra ngoài margin 2 trong các snapshot; vì thế mục tiêu giảm cực đại ở đó không được chứng minh bằng riêng release ngoài hộp.

| ô | owner ngoài hộp | hold s | junction | approach | chain |
| --- | --- | --- | --- | --- | --- |
| T3 b25 | 377 | 732.30 | -541,-470 | 1297 | [553] |

T3 b25: 54 khoảng giữ ≥608 s; episode đúng 608 s ±0,1 s: không có. Không gọi một đoạn 608 s tùy ý là tái hiện chính xác episode lịch sử.

### Mỗi owner >120 s ở hai ô chẩn đoán

Bảng lấy snapshot đầu tiên sau ngưỡng; raw giữ các snapshot tiếp theo và toàn bộ thông tin các xe bị giữ. m0/m2 ghi giao thân xe với vùng.

| ô | id | type | junction | members/signal | hold s | approach/next/chain | e/dir/s | passed | v | m0/m2 | release fails | held id:free/need |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 b25 | 340 | bike | -541.00,-470.00 | 1/True | 1712.45 | 1297/553/[553] | 276/1/43.155 | False | 0 | True/True | edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 481 | car | -541.00,-470.00 | 1/True | 1706.55 | 246/1296/[1296] | 123/0/91.185 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 449: 270.85/13.60; 604: 139.72/13.60; 606: 136.12/13.60; 603: 160.12/13.60 |
| T3 b25 | 453 | bike | -541.00,-470.00 | 1/True | 1701.15 | 1297/553/[553] | 276/1/39.555 | False | 0 | True/True | edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 490 | bike | -541.00,-470.00 | 1/True | 1695.15 | 98/552/[552, 1296] | 276/0/33.500 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 325 | bike | -541.00,-470.00 | 1/True | 1695 | 658/1296/[1296] | 329/0/108.490 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 347 | bike | -541.00,-470.00 | 1/True | 1695 | 658/1296/[1296] | 329/0/99.990 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 295 | bike | -541.00,-470.00 | 1/True | 1694.70 | 246/1296/[1296] | 123/0/122.671 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 603: 274.45/13.60 |
| T3 b25 | 468 | bike | -541.00,-470.00 | 1/True | 1693.50 | 658/1296/[1296] | 329/0/108.990 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 500 | bike | -541.00,-470.00 | 1/True | 1693.05 | 98/552/[552, 1296] | 276/0/27.500 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 279 | bike | -541.00,-470.00 | 1/True | 1691.40 | 658/1296/[1296] | 329/0/104.928 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 507 | bike | -541.00,-470.00 | 1/True | 1690.20 | 98/552/[552, 1296] | 276/0/23.846 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 300 | bike | -541.00,-470.00 | 1/True | 1689.90 | 658/1296/[1296] | 329/0/101.490 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 514 | car | -541.00,-470.00 | 1/True | 1688.30 | 98/552/[552, 1296] | 276/0/18.997 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 517 | bike | -541.00,-470.00 | 1/True | 1687.80 | 658/1296/[1296] | 329/0/97.850 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 478 | bike | -541.00,-470.00 | 1/True | 1685.55 | 658/1296/[1296] | 329/0/94.246 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 342 | bike | -541.00,-470.00 | 1/True | 1685.45 | 658/1296/[1296] | 329/0/94.206 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 519 | bike | -541.00,-470.00 | 1/True | 1684.10 | 246/1296/[1296] | 123/0/92.175 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 603: 245.65/13.60 |
| T3 b25 | 352 | bike | -541.00,-470.00 | 1/True | 1683.45 | 658/1296/[1296] | 329/0/90.640 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 499 | bike | -541.00,-470.00 | 1/True | 1681.50 | 658/1296/[1296] | 329/0/86.995 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 545 | car | -541.00,-470.00 | 1/True | 1679.10 | 98/552/[552, 1296] | 276/0/12.997 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T3 b25 | 497 | bike | -541.00,-470.00 | 1/True | 1670.40 | 1297/553/[553] | 276/1/6.000 | False | 0 | True/True | edge internal at margin 2, before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 455 | bike | -541.00,-470.00 | 1/True | 1652.40 | 1297/247/[247] | 648/1/282.595 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 501 | bike | -541.00,-470.00 | 1/True | 1646.70 | 658/1296/[1296] | 329/0/96.338 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 296: 130.87/13.60 |
| T3 b25 | 539 | bike | -541.00,-470.00 | 1/True | 1644.85 | 246/1296/[1296] | 123/0/123.171 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 489 | bike | -541.00,-470.00 | 1/True | 1630.65 | 658/1296/[1296] | 329/0/96.990 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 555 | bike | -541.00,-470.00 | 1/True | 1630.35 | 246/1296/[1296] | 123/0/113.671 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 556 | bike | -541.00,-470.00 | 1/True | 1629.45 | 246/1296/[1296] | 123/0/117.671 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 559 | bike | -541.00,-470.00 | 1/True | 1627.05 | 246/1296/[1296] | 123/0/110.016 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 558 | bike | -541.00,-470.00 | 1/True | 1625.10 | 246/1296/[1296] | 123/0/106.365 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 590 | bike | -541.00,-470.00 | 1/True | 1624.55 | 98/552/[552, 1296] | 276/0/8.186 | False | 0 | True/True | not last chain link, edge internal at margin 2, before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 315 | bike | -541.00,-470.00 | 1/True | 1623.15 | 246/1296/[1296] | 123/0/102.712 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 596 | bike | -541.00,-470.00 | 1/True | 1621.25 | 246/1296/[1296] | 123/0/99.061 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 542 | bike | -541.00,-470.00 | 1/True | 1615.50 | 246/1296/[1296] | 123/0/114.036 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 476 | bike | -541.00,-470.00 | 1/True | 1592.40 | 658/1296/[1296] | 329/0/92.697 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 553 | bike | -541.00,-470.00 | 1/True | 1592.40 | 246/1296/[1296] | 123/0/99.671 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 583 | bike | -541.00,-470.00 | 1/True | 1592.40 | 246/1296/[1296] | 123/0/110.389 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 321 | bike | -541.00,-470.00 | 1/True | 1591.95 | 1297/247/[247] | 648/1/278.925 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 594: 114.84/13.60 |
| T3 b25 | 566 | bike | -541.00,-470.00 | 1/True | 1590.20 | 246/1296/[1296] | 123/0/106.736 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 604 | bike | -541.00,-470.00 | 1/True | 1578.45 | 246/1296/[1296] | 123/0/95.671 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 449 | bike | -541.00,-470.00 | 1/True | 1566 | 246/1296/[1296] | 123/0/103.083 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 629 | car | -541.00,-470.00 | 1/True | 1554.90 | 98/552/[552, 1296] | 276/0/3.386 | False | 0 | True/True | not last chain link, edge internal at margin 2, before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 606 | bike | -541.00,-470.00 | 1/True | 1550.85 | 246/1296/[1296] | 123/0/99.428 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 603 | bike | -541.00,-470.00 | 1/True | 1532.40 | 246/1296/[1296] | 123/0/95.779 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 269 | bike | -541.00,-470.00 | 1/True | 1508.40 | 246/1296/[1296] | 123/0/92.127 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 658: 242.05/13.60 |
| T3 b25 | 646 | bike | -541.00,-470.00 | 1/True | 1456 | 1297/659/[659] | 329/1/5.000 | False | 0 | True/True | before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 663 | bike | -541.00,-470.00 | 1/True | 1438.35 | 1297/247/[247] | 648/1/282.408 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 659 | bike | -541.00,-470.00 | 1/True | 1392.95 | 246/1296/[1296] | 123/0/92.019 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 695: 252.85/13.60 |
| T3 b25 | 291 | bike | -541.00,-470.00 | 1/True | 1347.30 | 658/1296/[1296] | 329/0/89.082 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 299 | bike | -541.00,-470.00 | 1/True | 1188.60 | 658/1296/[1296] | 329/0/85.416 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 714 | bike | -541.00,-470.00 | 1/True | 1165.65 | 658/1296/[1296] | 329/0/81.755 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 731 | bike | -541.00,-470.00 | 1/True | 1052.40 | 1297/247/[247] | 648/1/278.657 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 594: 3.95/13.60 |
| T3 b25 | 363 | car | -541.00,-470.00 | 1/True | 1052.40 | 1297/247/[247] | 123/1/2.500 | False | 0 | True/True | before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 707 | bike | -541.00,-470.00 | 1/True | 903.80 | 658/1296/[1296] | 329/0/90.990 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 377 | car | -541.00,-470.00 | 1/True | 732.30 | 1297/553/[553] | 57/1/2.241 | False | 5.28 | False/False | not last chain link, before s threshold, alive, not an uncommitted stopped approach | 363: 114.84/16 |
| T3 b25 | 844 | bike | -541.00,-470.00 | 1/True | 382.65 | 658/1296/[1296] | 329/0/78.095 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 809 | bike | -541.00,-470.00 | 1/True | 315.40 | 658/1296/[1296] | 329/0/79.723 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 852 | bike | -541.00,-470.00 | 1/True | 272.40 | 658/1296/[1296] | 329/0/87.354 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 855 | bike | -541.00,-470.00 | 1/True | 267.05 | 658/1296/[1296] | 329/0/81.159 | True | 1.56 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 763 | bike | -541.00,-470.00 | 1/True | 258 | 658/1296/[1296] | 329/0/83.395 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 608 | car | -541.00,-470.00 | 1/True | 211.40 | 658/1296/[1296] | 329/0/82.112 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 667 | bike | -541.00,-470.00 | 1/True | 200.10 | 658/1296/[1296] | 329/0/83.381 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 592 | bike | -374.68,-484.25 | 1/False | 174 | 734/735/[735] | 367/1/0.003 | False | 0 | True/True | before s threshold, alive, not an uncommitted stopped approach | — |
| T3 b25 | 700 | bike | -374.68,-484.25 | 1/False | 153.75 | 734/735/[735] | 367/0/918.568 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 835 | bike | -541.00,-470.00 | 1/True | 152.10 | 658/1296/[1296] | 329/0/83.326 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 546 | bike | -541.00,-470.00 | 1/True | 150.80 | 658/1296/[1296] | 329/0/83.382 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 485 | bike | -541.00,-470.00 | 1/True | 149.30 | 658/1296/[1296] | 329/0/79.759 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 795 | bike | -541.00,-470.00 | 1/True | 149.05 | 658/1296/[1296] | 329/0/83.395 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 632 | bike | -374.68,-484.25 | 1/False | 147.95 | 734/735/[735] | 367/0/901.699 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 641: -0.44/3.60 |
| T3 b25 | 765 | bike | -541.00,-470.00 | 1/True | 147.85 | 658/1296/[1296] | 329/0/83.395 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 706 | bike | -541.00,-470.00 | 1/True | 147.40 | 658/1296/[1296] | 329/0/83.386 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 588 | bike | -541.00,-470.00 | 1/True | 147.05 | 658/1296/[1296] | 329/0/78.490 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | — |
| T3 b25 | 544 | bike | -378.75,-503.80 | 1/False | 142.65 | 99/97/[97] | 48/1/3.291 | False | 0 | True/True | before s threshold, alive, not an uncommitted stopped approach | — |
| T1 b10 | 398 | bike | 1104.00,-456.00 | 1/False | 165.90 | 631/1258/[1258] | 315/1/98.885 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 461: 99.51/12.91 |
| T1 b10 | 387 | bike | 1119.57,-445.81 | 1/False | 157.95 | 84/1254/[1254, 1256, 1258] | 628/0/14.130 | False | 0 | True/True | not last chain link, edge internal at margin 2, alive, not an uncommitted stopped approach | — |
| T1 b10 | 491 | car | 1104.00,-456.00 | 1/False | 145.80 | 631/630/[630] | 315/1/87.538 | True | 0 | True/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 568: 97.11/13.60; 501: 97.11/13.60; 609: 97.11/13.28; 597: 97.11/12.71; 528: 97.11/13.25; 548: 97.11/12.86; 495: 97.11/13.07; 526: 97.11/13.03; 509: 97.11/12.83; 600: 97.11/13.60; 529: 97.11/13.60; 576: 97.11/13.05 |
| T1 b10 | 465 | bike | 1104.00,-456.00 | 1/False | 145.60 | 631/630/[630] | 315/1/88.005 | True | 0 | False/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 491: 99.51/15.40; 501: 99.51/13.60; 479: 99.51/13.60; 526: 103.11/13.03; 482: 103.11/13.21; 509: 99.51/12.83; 529: 99.51/13.60 |
| T1 b10 | 576 | bike | 1104.00,-456.00 | 1/False | 145.25 | 631/630/[630] | 315/1/87.755 | True | 0 | False/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 650: 103.11/12.75; 630: 103.11/13.60; 609: 99.51/13.28; 597: 103.11/12.71; 614: 103.11/13.04; 603: 103.11/12.78; 726: 103.11/13.35; 725: 99.51/12.64; 600: 103.11/13.60; 612: 103.11/13.60; 626: 99.51/13.22 |
| T1 b10 | 415 | bike | 1104.00,-456.00 | 1/False | 124.90 | 631/630/[630] | 315/1/87.610 | True | 0 | False/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 491: -6.26/15.40; 479: 99.51/13.60; 495: -6.26/13.07; 469: -2.66/13.04; 482: -6.26/13.21; 465: 99.51/13.16 |
| T1 b10 | 413 | bike | 1104.00,-456.00 | 1/False | 124.85 | 631/630/[630] | 315/1/87.610 | True | 0 | False/True | still on approach, not last chain link, alive, not an uncommitted stopped approach | 491: -9.86/15.40; 443: 99.51/13.07; 450: 99.51/12.98; 469: -6.26/13.04; 461: 99.51/12.91 |

## Piece ledger

| hash | piece | trạng thái | bằng chứng |
| --- | --- | --- | --- |
| e3a18ac | QA + diagnosis draft | giữ | e2a/diagnosis.json.gz; reproduction.json.gz |
| 67092be | release theo OBB + actual lane + committed exit storage | reverted | e2a-probe-a/; e2a/rejected/67092be-exit-clearance.patch.gz |
| 50957aa | git revert 67092be | giữ | runtime trở về input |
| 6446257 | QA tổng hợp raw | giữ | final_report.py |
| 1d4d7b7 | QA source binding | giữ | e2a/integrity.json |
| 57abf4b | fixture + TODO đã bị loại | giữ | release-base TAP; không tuyên bố sửa lỗi |

Ứng viên không chỉ bỏ owner theo vị trí: đòi OBB ra khỏi toàn bộ margin 2, rear trên actual edge ra khỏi hộp, khoảng trống actual lane ≥body+gap và exit đã cam kết còn release distance+body+gap sau khi trừ tails/pending. Guard giữ ownersTowards nếu owner còn đóng góp true. Không sửa exitArm, pedestrian exclusion, traffic.js hay roadnet. Không có ứng viên thứ hai.

Fixture tìm arm theo hướng hình học trên graph tổng hợp, không ghim edge/ref/control-key. Ca off-chain có thân ngoài hộp và exit trống thất bại trên base, đạt trên candidate. Hai lượt fixture ban đầu có lỗi setup; `candidate-a.tap.gz` được giữ nhưng không dùng làm red-green proof. Cặp có hiệu lực là `release-base.tap.gz` / `candidate-a-r2.tap.gz`, cùng assertion đã sửa.

| TAP | tests | pass | fail |
| --- | --- | --- | --- |
| release-base | 1 | 0 | 1 |
| candidate-a-r2 | 7 | 7 | 0 |

Regression còn trong cây dưới TODO + skip với số đo ứng viên bị loại; skip tránh shared whole-suite runner đếm assertion TODO chưa sửa thành failure mới. Assertion hoạt động nằm trong TAP và patch bị loại. Không giữ safety test từ repair đã revert.

### Probe gate

Probe đã đo 5 harness và 6 headline cells. gateWorse: 8. DMeanFailures: 0 với 0 mean đủ ba seed; không được diễn giải empty means thành pass.

| kind | cell | metric | base | candidate | delta |
| --- | --- | --- | --- | --- | --- |
| harness | (3, 25) | max | 1705.95 | 1722.65 | 16.70 |
| harness | (3, 25) | episodes | 185 | 201 | 16 |
| headline | (15, 1, 1, 2) | lock.max | 71.20 | 145 | 73.80 |
| headline | (15, 1, 1, 2) | lock.episodes | 0 | 48 | 48 |
| headline | (15, 1, 1, 2) | lock.cycleSamples | 0 | 11120 | 11120 |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 145.80 | 71.30 |
| headline | (15, 3, 3, 2) | lock.episodes | 0 | 74 | 74 |
| headline | (15, 3, 3, 2) | lock.cycleSamples | 0 | 10358 | 10358 |

T3 b25 tăng cycleSamples vượt 10%; không xin noise waiver cho bất kỳ delta nhỏ nào, không cần seed thứ hai để cứu một ứng viên đã trượt lớn. Full 66-job matrix, invariant và CPU không chạy vì floor thất bại ở probes. Không có repair giữ lại để export trong pieces/. Patch bị loại nằm riêng trong e2a/rejected/.

## Five-cell target

| ô | owner base | owner cand | Δ owner | max base | max cand | Δ max | episodes base | episodes cand | Δ episodes | cycles base | cycles cand | Δ cycles |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 b25 | 1712.45 | 1703.25 | -9.20 | 1705.95 | 1722.65 | 16.70 | 185 | 201 | 16 | 69625 | 113043 | 43418 |
| T1 b25 | 1212.30 | 1165.50 | -46.80 | 1209.10 | 1163.95 | -45.15 | 29 | 24 | -5 | 24342 | 23721 | -621 |
| T1 b10 | 165.90 | 165.90 | 0.00 | 1332.25 | 1332.25 | 0.00 | 123 | 123 | 0 | 27983 | 27983 | 0 |
| T3 b10 | 173.25 | 173.25 | 0.00 | 165.15 | 165.15 | 0.00 | 29 | 29 | 0 | 24663 | 24663 | 0 |
| T1 b22 | 1791.90 | 1791.90 | 0.00 | 1763.75 | 1763.75 | 0.00 | 28 | 28 | 0 | 35557 | 35557 | 0 |

| ô | owner không đèn base | candidate |
| --- | --- | --- |
| T3 b25 | 174 | 221.50 |
| T1 b25 | 20.10 | 12.75 |
| T1 b10 | 165.90 | 165.90 |
| T3 b10 | 173.25 | 173.25 |
| T1 b22 | 1791.90 | 1791.90 |

Candidate owner-hold giảm tại T3 b25 nhưng T1 b10 không đổi. Đây không phải PARTIAL vì floor đã trượt. Sau revert, runtime bằng input; không gán số probe candidate cho final đã revert.

## 54-cell harness: CD9/CD11 floor và probe

| T | b | max base | cand | Δ | ep base | cand | Δ | cycles base | cand | Δ | safety base | cand |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 145.45 | — | — | 265 | — | — | 0 | — | — | 0 | — |
| 1 | 1 | 1772.75 | — | — | 508 | — | — | 3024 | — | — | 0 | — |
| 1 | 10 | 1332.25 | 1332.25 | 0.00 | 123 | 123 | 0 | 27983 | 27983 | 0 | 0 | 0 |
| 1 | 11 | 8.45 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 12 | 14.15 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 13 | 49.35 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 14 | 1797.15 | — | — | 78 | — | — | 68662 | — | — | 0 | — |
| 1 | 15 | 15.25 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 16 | 8.10 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 17 | 581.55 | — | — | 48 | — | — | 0 | — | — | 0 | — |
| 1 | 18 | 6.90 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 19 | 12.85 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 2 | 19.45 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 20 | 39.25 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 21 | 90.80 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 22 | 1763.75 | 1763.75 | 0.00 | 28 | 28 | 0 | 35557 | 35557 | 0 | 0 | 0 |
| 1 | 23 | 75.05 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 24 | 56.15 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 25 | 1209.10 | 1163.95 | -45.15 | 29 | 24 | -5 | 24342 | 23721 | -621 | 0 | 0 |
| 1 | 26 | 50.35 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 3 | 10.55 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 4 | 64.85 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 5 | 9.15 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 6 | 63.60 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 7 | 46.75 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 8 | 50.45 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 1 | 9 | 21.15 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 0 | 155.15 | — | — | 564 | — | — | 0 | — | — | 0 | — |
| 3 | 1 | 1758.75 | — | — | 1107 | — | — | 372 | — | — | 0 | — |
| 3 | 10 | 165.15 | 165.15 | 0.00 | 29 | 29 | 0 | 24663 | 24663 | 0 | 0 | 0 |
| 3 | 11 | 1077.30 | — | — | 35 | — | — | 0 | — | — | 0 | — |
| 3 | 12 | 69 | — | — | 0 | — | — | 1267 | — | — | 0 | — |
| 3 | 13 | 69.15 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 14 | 1799.95 | — | — | 304 | — | — | 143800 | — | — | 0 | — |
| 3 | 15 | 27.95 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 16 | 4.55 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 17 | 451.95 | — | — | 92 | — | — | 17439 | — | — | 0 | — |
| 3 | 18 | 8.55 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 19 | 422.75 | — | — | 660 | — | — | 31631 | — | — | 0 | — |
| 3 | 2 | 48.35 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 20 | 47.75 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 21 | 90.75 | — | — | 0 | — | — | 1 | — | — | 0 | — |
| 3 | 22 | 1707.60 | — | — | 45 | — | — | 33230 | — | — | 0 | — |
| 3 | 23 | 131.25 | — | — | 8 | — | — | 285 | — | — | 0 | — |
| 3 | 24 | 145.15 | — | — | 44 | — | — | 11511 | — | — | 0 | — |
| 3 | 25 | 1705.95 | 1722.65 | 16.70 | 185 | 201 | 16 | 69625 | 113043 | 43418 | 0 | 0 |
| 3 | 26 | 1148.05 | — | — | 388 | — | — | 75148 | — | — | 0 | — |
| 3 | 3 | 21.65 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 4 | 145.55 | — | — | 481 | — | — | 14255 | — | — | 0 | — |
| 3 | 5 | 5.60 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 6 | 898.50 | — | — | 105 | — | — | 18026 | — | — | 0 | — |
| 3 | 7 | 581.95 | — | — | 93 | — | — | 49871 | — | — | 0 | — |
| 3 | 8 | 52.75 | — | — | 0 | — | — | 0 | — | — | 0 | — |
| 3 | 9 | 1782.65 | — | — | 300 | — | — | 79019 | — | — | 0 | — |

## 36-cell headline: CD9/CD11 floor và probe

| min | T | seed | area | max base | cand | Δ | ep base | cand | cycles base | cand |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | 0 | 40.10 | 40.10 | 0.00 | 0 | 0 | 0 | 0 |
| 15 | 1 | 1 | 1 | 64.95 | 64.95 | 0.00 | 0 | 0 | 0 | 0 |
| 15 | 1 | 1 | 2 | 71.20 | 145 | 73.80 | 0 | 48 | 0 | 11120 |
| 15 | 1 | 2 | 0 | 38.95 | — | — | 0 | — | 0 | — |
| 15 | 1 | 2 | 1 | 52.80 | — | — | 0 | — | 0 | — |
| 15 | 1 | 2 | 2 | 60.55 | — | — | 0 | — | 0 | — |
| 15 | 1 | 3 | 0 | 41.20 | — | — | 0 | — | 0 | — |
| 15 | 1 | 3 | 1 | 66.60 | — | — | 0 | — | 0 | — |
| 15 | 1 | 3 | 2 | 58.55 | — | — | 0 | — | 0 | — |
| 15 | 3 | 1 | 0 | 46.80 | — | — | 0 | — | 0 | — |
| 15 | 3 | 1 | 1 | 65.60 | — | — | 0 | — | 0 | — |
| 15 | 3 | 1 | 2 | 55 | — | — | 0 | — | 0 | — |
| 15 | 3 | 2 | 0 | 53.60 | — | — | 0 | — | 0 | — |
| 15 | 3 | 2 | 1 | 64.95 | — | — | 0 | — | 0 | — |
| 15 | 3 | 2 | 2 | 52.10 | — | — | 0 | — | 0 | — |
| 15 | 3 | 3 | 0 | 45.80 | 45.80 | 0.00 | 0 | 0 | 0 | 0 |
| 15 | 3 | 3 | 1 | 148.70 | 148.70 | 0.00 | 16 | 16 | 3053 | 3053 |
| 15 | 3 | 3 | 2 | 74.50 | 145.80 | 71.30 | 0 | 74 | 0 | 10358 |
| 30 | 1 | 1 | 0 | 42.50 | — | — | 0 | — | 0 | — |
| 30 | 1 | 1 | 1 | 64.95 | — | — | 0 | — | 1 | — |
| 30 | 1 | 1 | 2 | 71.20 | — | — | 0 | — | 0 | — |
| 30 | 1 | 2 | 0 | 38.95 | — | — | 0 | — | 0 | — |
| 30 | 1 | 2 | 1 | 52.80 | — | — | 0 | — | 0 | — |
| 30 | 1 | 2 | 2 | 62.90 | — | — | 0 | — | 0 | — |
| 30 | 1 | 3 | 0 | 41.20 | — | — | 0 | — | 0 | — |
| 30 | 1 | 3 | 1 | 66.60 | — | — | 0 | — | 0 | — |
| 30 | 1 | 3 | 2 | 58.55 | — | — | 0 | — | 0 | — |
| 30 | 3 | 1 | 0 | 47 | — | — | 0 | — | 0 | — |
| 30 | 3 | 1 | 1 | 68.50 | — | — | 0 | — | 0 | — |
| 30 | 3 | 1 | 2 | 55 | — | — | 0 | — | 0 | — |
| 30 | 3 | 2 | 0 | 53.60 | — | — | 0 | — | 0 | — |
| 30 | 3 | 2 | 1 | 64.95 | — | — | 0 | — | 0 | — |
| 30 | 3 | 2 | 2 | 68.85 | — | — | 0 | — | 0 | — |
| 30 | 3 | 3 | 0 | 48.80 | — | — | 0 | — | 0 | — |
| 30 | 3 | 3 | 1 | 148.70 | — | — | 16 | — | 3053 | — |
| 30 | 3 | 3 | 2 | 80.30 | — | — | 0 | — | 0 | — |

## Three-seed D means

Chỉ floor có đủ ba seed. Candidate chỉ probe một seed mỗi tier nên không chứng nhận gate D. Area 0=Centre, 1=Điện Biên Phủ, 2=Cầu Đất.

| min | T | area | metric | CD9/CD11 mean | candidate mean |
| --- | --- | --- | --- | --- | --- |
| 15 | 1 | 0 | D1 | 32 | — |
| 15 | 1 | 0 | D2 | 0 | — |
| 15 | 1 | 0 | D3 | 0 | — |
| 15 | 1 | 0 | D3s | 1.20 | — |
| 15 | 1 | 0 | D4 | 11.04 | — |
| 15 | 1 | 0 | D5mean | 20.20 | — |
| 15 | 1 | 0 | D5p90 | 41.47 | — |
| 15 | 1 | 0 | D5max | 98.03 | — |
| 15 | 1 | 0 | D6 | 720.67 | — |
| 15 | 1 | 0 | D8 | 0 | — |
| 15 | 1 | 1 | D1 | 48 | — |
| 15 | 1 | 1 | D2 | 1.33 | — |
| 15 | 1 | 1 | D3 | 0 | — |
| 15 | 1 | 1 | D3s | 5.27 | — |
| 15 | 1 | 1 | D4 | 7.57 | — |
| 15 | 1 | 1 | D5mean | 21.33 | — |
| 15 | 1 | 1 | D5p90 | 38.90 | — |
| 15 | 1 | 1 | D5max | 61.77 | — |
| 15 | 1 | 1 | D6 | 922 | — |
| 15 | 1 | 1 | D8 | 0 | — |
| 15 | 1 | 2 | D1 | 48 | — |
| 15 | 1 | 2 | D2 | 0.33 | — |
| 15 | 1 | 2 | D3 | 0 | — |
| 15 | 1 | 2 | D3s | 79.60 | — |
| 15 | 1 | 2 | D4 | 15.73 | — |
| 15 | 1 | 2 | D5mean | 24.27 | — |
| 15 | 1 | 2 | D5p90 | 50.23 | — |
| 15 | 1 | 2 | D5max | 117.17 | — |
| 15 | 1 | 2 | D6 | 724 | — |
| 15 | 1 | 2 | D8 | 0 | — |
| 15 | 3 | 0 | D1 | 32 | — |
| 15 | 3 | 0 | D2 | 0 | — |
| 15 | 3 | 0 | D3 | 0 | — |
| 15 | 3 | 0 | D3s | 2.30 | — |
| 15 | 3 | 0 | D4 | 10.89 | — |
| 15 | 3 | 0 | D5mean | 17.70 | — |
| 15 | 3 | 0 | D5p90 | 32.77 | — |
| 15 | 3 | 0 | D5max | 64.13 | — |
| 15 | 3 | 0 | D6 | 1170.33 | — |
| 15 | 3 | 0 | D8 | 0 | — |
| 15 | 3 | 1 | D1 | 48 | — |
| 15 | 3 | 1 | D2 | 13.33 | — |
| 15 | 3 | 1 | D3 | 19.67 | — |
| 15 | 3 | 1 | D3s | 715.80 | — |
| 15 | 3 | 1 | D4 | 10.81 | — |
| 15 | 3 | 1 | D5mean | 25.30 | — |
| 15 | 3 | 1 | D5p90 | 46.30 | — |
| 15 | 3 | 1 | D5max | 123.57 | — |
| 15 | 3 | 1 | D6 | 1877.67 | — |
| 15 | 3 | 1 | D8 | 0.67 | — |
| 15 | 3 | 2 | D1 | 48 | — |
| 15 | 3 | 2 | D2 | 1.33 | — |
| 15 | 3 | 2 | D3 | 6.33 | — |
| 15 | 3 | 2 | D3s | 104.07 | — |
| 15 | 3 | 2 | D4 | 17.18 | — |
| 15 | 3 | 2 | D5mean | 24.77 | — |
| 15 | 3 | 2 | D5p90 | 46.53 | — |
| 15 | 3 | 2 | D5max | 114.37 | — |
| 15 | 3 | 2 | D6 | 1076.67 | — |
| 15 | 3 | 2 | D8 | 0 | — |
| 30 | 1 | 0 | D1 | 32 | — |
| 30 | 1 | 0 | D2 | 0 | — |
| 30 | 1 | 0 | D3 | 0 | — |
| 30 | 1 | 0 | D3s | 1.27 | — |
| 30 | 1 | 0 | D4 | 10.56 | — |
| 30 | 1 | 0 | D5mean | 18.27 | — |
| 30 | 1 | 0 | D5p90 | 35.67 | — |
| 30 | 1 | 0 | D5max | 98.03 | — |
| 30 | 1 | 0 | D6 | 1468.33 | — |
| 30 | 1 | 0 | D8 | 0 | — |
| 30 | 1 | 0 | D7late | 49.56 | — |
| 30 | 1 | 0 | D7stopped29 | 0 | — |
| 30 | 1 | 1 | D1 | 48 | — |
| 30 | 1 | 1 | D2 | 2 | — |
| 30 | 1 | 1 | D3 | 0 | — |
| 30 | 1 | 1 | D3s | 8.07 | — |
| 30 | 1 | 1 | D4 | 7.08 | — |
| 30 | 1 | 1 | D5mean | 21.40 | — |
| 30 | 1 | 1 | D5p90 | 39.07 | — |
| 30 | 1 | 1 | D5max | 62.23 | — |
| 30 | 1 | 1 | D6 | 1814.67 | — |
| 30 | 1 | 1 | D8 | 0 | — |
| 30 | 1 | 1 | D7late | 59.61 | — |
| 30 | 1 | 1 | D7stopped29 | 0 | — |
| 30 | 1 | 2 | D1 | 48 | — |
| 30 | 1 | 2 | D2 | 1.67 | — |
| 30 | 1 | 2 | D3 | 1.33 | — |
| 30 | 1 | 2 | D3s | 177.80 | — |
| 30 | 1 | 2 | D4 | 16.19 | — |
| 30 | 1 | 2 | D5mean | 24.87 | — |
| 30 | 1 | 2 | D5p90 | 49.80 | — |
| 30 | 1 | 2 | D5max | 129.63 | — |
| 30 | 1 | 2 | D6 | 1453.33 | — |
| 30 | 1 | 2 | D8 | 0 | — |
| 30 | 1 | 2 | D7late | 49.50 | — |
| 30 | 1 | 2 | D7stopped29 | 0 | — |
| 30 | 3 | 0 | D1 | 32 | — |
| 30 | 3 | 0 | D2 | 0 | — |
| 30 | 3 | 0 | D3 | 0 | — |
| 30 | 3 | 0 | D3s | 8.07 | — |
| 30 | 3 | 0 | D4 | 10.82 | — |
| 30 | 3 | 0 | D5mean | 17.37 | — |
| 30 | 3 | 0 | D5p90 | 32.07 | — |
| 30 | 3 | 0 | D5max | 65.50 | — |
| 30 | 3 | 0 | D6 | 2366 | — |
| 30 | 3 | 0 | D8 | 0 | — |
| 30 | 3 | 0 | D7late | 82.11 | — |
| 30 | 3 | 0 | D7stopped29 | 0 | — |
| 30 | 3 | 1 | D1 | 48 | — |
| 30 | 3 | 1 | D2 | 13.67 | — |
| 30 | 3 | 1 | D3 | 19.67 | — |
| 30 | 3 | 1 | D3s | 775.07 | — |
| 30 | 3 | 1 | D4 | 10.41 | — |
| 30 | 3 | 1 | D5mean | 25.00 | — |
| 30 | 3 | 1 | D5p90 | 45.83 | — |
| 30 | 3 | 1 | D5max | 123.57 | — |
| 30 | 3 | 1 | D6 | 3810.33 | — |
| 30 | 3 | 1 | D8 | 0.67 | — |
| 30 | 3 | 1 | D7late | 129.72 | — |
| 30 | 3 | 1 | D7stopped29 | 0 | — |
| 30 | 3 | 2 | D1 | 48 | — |
| 30 | 3 | 2 | D2 | 2.33 | — |
| 30 | 3 | 2 | D3 | 11.67 | — |
| 30 | 3 | 2 | D3s | 185.43 | — |
| 30 | 3 | 2 | D4 | 16.78 | — |
| 30 | 3 | 2 | D5mean | 25.70 | — |
| 30 | 3 | 2 | D5p90 | 48.17 | — |
| 30 | 3 | 2 | D5max | 124.07 | — |
| 30 | 3 | 2 | D6 | 2152.67 | — |
| 30 | 3 | 2 | D8 | 0 | — |
| 30 | 3 | 2 | D7late | 73.72 | — |
| 30 | 3 | 2 | D7stopped29 | 0 | — |

## Owner safety

Unit candidate đạt các ca giữ body còn trong hộp, exit cam kết bị chặn, actual lane bị chặn, ownersTowards giữ nguyên và following compatibility. Đây là fixture hạn chế, không thay thế invariant mô phỏng. Không chạy tools/qa/cd12b/owner_safety.mjs vì ứng viên đã trượt probe; e2a/owner-safety.json.gz ghi run=false, violations=null; không báo 0 violations.

Frozen observer probe: harness safety tổng=0, max=0; headline safety fields tổng=0, max=0. Đây là coverage probe, không phải full matrix.

## CPU per tier and area

| TIER | Centre | Điện Biên Phủ | Cầu Đất | pooled |
| --- | --- | --- | --- | --- |
| 1 | — | — | — | — |
| 2 | — | — | — | — |

Không chạy CPU pairs cho repair đã bị loại; không đưa kết luận perf. Runtime final được kiểm byte bằng input. Gate CPU host vẫn cần đo khi có repair hợp lệ.

## Base vs final tests

base-e2a-all: complete=True, files=396/396, counts `{"tests": 2416, "pass": 2326, "fail": 60, "cancelled": 0, "skipped": 30, "todo": 0}`.

e2a-final-all: complete=True, files=397/397, counts `{"tests": 2417, "pass": 2326, "fail": 60, "cancelled": 0, "skipped": 31, "todo": 0}`.

e2a-final-strict: complete=True, files=31/31, counts `{"tests": 125, "pass": 124, "fail": 0, "cancelled": 0, "skipped": 1, "todo": 0}`.

Comparison pass=False; new failures=1, inherited=59, resolved=1, missing base files=0.

New failure names:

- `tests/net/roadprobe.test.mjs :: ROADS_DT thật: truy vấn ≤ 2 µs trung bình; ổ gà có trên phố nhỏ thật`

Roadprobe recheck lúc functional jobs đã kết thúc (không thay kết quả whole-suite gốc):

| source | exit | tests | pass | fail |
| --- | --- | --- | --- | --- |
| base | 0 | 12 | 12 | 0 |
| final | 0 | 12 | 12 | 0 |

waterbfs PNG byte-identical=True; hashes trong e2a/waterbfs-image-hashes.json. Đây là kiểm artifact BFS, không phải ảnh game.

waterbfs base/final output identical=True; exits=[0, 0]. Raw: e2a/waterbfs-*.log.gz.

Protected runtime diff against flattened input empty=True. Ref noibo absent locally; do not claim that literal command executed.

## Timing and limitations

Snapshot candidate được seal khi repair còn trong working tree: manifest revision trỏ commit QA trước đó, nhưng SHA256 traffic_control.js trong manifest khớp chính xác blob của repair commit 67092be; e2a/integrity.json ghi đối chiếu. Không dùng riêng tên commit trong manifest làm bằng chứng source.

Đã khởi chạy replay và base suite ở đầu lượt. Diagnosis/draft commit trễ mốc T+45 và checkpoint đầu trễ T+75; không che việc trễ checkpoint. Commit diagnosis đầu gộp draft report với QA, không đúng yêu cầu tách commit; không sửa lịch sử, các commit báo cáo sau được tách riêng. Quyết định reject/revert trước mốc chọn T+95. Sau đó chỉ hoàn tất probe đã chạy, whole/strict checks và báo cáo; không bắt đầu biến thể hoặc full simulation mới.

## Still open

- E2a: chưa có repair sống qua floor; owner trong hộp và blocked exit vẫn cần giải quyết.
- E2b: pedestrian exclusion bởi first same-direction exitArm — không thử, không sửa.
- E3: ref 42 stop line / roadnet — không thử, không sửa.
- Host diag/tour và ảnh do Claude chạy tại merge; không có kết quả hình ảnh từ hộp.

STATUS: NO-GO: ứng viên làm xấu floor T3 b25 và đã revert.
