# E2aB — Traffic CD12-B: kết quả NO-GO

Hai biến thể đã bị loại và revert bằng commit riêng. Toàn bộ runtime `js/` cuối cùng khớp byte với base nhập. Không có repair được giữ; không có tuyên bố đạt mục tiêu flow, invariant hoặc CPU. E2b và E3 không được thử.

Cây hộp bị làm phẳng thành `d6f8311`; object/nhánh `noibo` không có. Kiểm phạm vi dùng input commit và manifest runtime đã seal. Không push, không ảnh/GPU. Bắt đầu 2026-11-04 18:16 UTC; dùng tối đa 4 workers, cùng 5 slot CD9 và heap 512 MiB.

## Diagnosis

Ba hướng được ghi trong draft commit `b6f73ad` trước repair: (1) release theo toàn thân và dung lượng exit; (2) tách vòng đời quyền chiếm nút khỏi reservation downstream, ưu tiên bàn giao sang nút mới; (3) thu hồi/replan quyền chưa cam kết khi exit bị chặn. E2aB chọn hướng 2 để thử trigger khác với positional release. `elect` đã dùng `followBound` cho crossing có profile thật, nên chỉ thêm so vị trí sẽ lặp cơ chế hiện tại.

Metric owner-hold là max thời gian liên tục cùng object agent nằm trong `s.owners` của cùng junction, trên toàn cell, gồm nút có đèn. Đọc sau từng `prepare()` và `update()`; start theo grantAt quan sát được, end khi mất quyền hoặc hết mô phỏng. Không đồng nhất owner-hold với stationary hay thời gian một front bị chặn. Observer gốc không đổi; loader QA chỉ bọc `createTraffic` của sealed runtime. Mỗi cell nền có 12000 lần prepare. OBB/disc intersection xét cả cạnh thân, không chỉ bốn góc; margin 0 và 2 được lưu riêng.

T1 b10 có 7 interval >120 s, 0 interval có mẫu thân ra ngoài margin 2. Max 165.90 s; các owner lâu nhất vẫn ở approach đã controlPassed hoặc link nội bộ, nên không thể xoá chỉ bằng physical departure mà vẫn giữ safety.

T3 b25: car 377 ở nút -541,-470 (single member, có đèn) giữ owner 732.30 s từ 3.45 đến 735.75. Thân ra khỏi margin 2 lúc 22.85 s, được nút kế tiếp nhận movement lúc 42.40 s, nhưng record cũ vẫn tồn tại. Không tái hiện đúng con số 608 s của review: phép đo 30 phút này cho thời gian giữ quyền dài hơn; owner-hold max cả cell là 1712.45 s do owner khác còn trong box.

Root cause được tái hiện: route dừng ở vành margin 0 trong khi `internal()` dùng margin 2; xe đi tiếp sang cạnh ngoài chain nên `onLast=false`, `movementPosition=0`. Owner không kill, không exited, không uncommitted-stopped. Việc gán movement mới không xoá record cũ. Với owner vẫn trong box, không có bằng chứng cho phép release an toàn; chúng góp phần lớn vào metric max.

Danh mục đầy đủ mỗi interval dài ở T3 b25 và T1 b10, kèm tên từng điều kiện release không đạt, nằm trong `e2aB/long-owners.json.gz`, sinh bởi `summarize_diagnosis.py`.


`e2aB/diagnosis.json.gz` chứa mọi interval >120 s của cả năm cell, chain refs, approach/next, e/dir/s, controlPassed, vận tốc, OBB margin 0/2, front bị chặn trực tiếp và exitRoom (free/need/tail). `e2aB/e2aB-diagnosis-detailed/` bổ sung firstOutside/firstHandoff. Metric membership lấy mỗi update/prepare; detail của long hold được lấy mỗi giây mô phỏng, giữ các lần đổi lý do/front và checkpoint 30 s. Các ref trong raw là quan sát, fixture không dùng số ref cố định.

| T1 b10 owner | Type | Junction | Hold s | e/dir/s tại mẫu cuối | Điều kiện release không đạt | Body margin 0/2 |
| --- | --- | --- | ---: | --- | --- | --- |
| 398 | bike | (1104.00,-456.00), 1 member | 165.90 | 315/1/98.88 | vẫn approach đã cam kết | True/True |
| 387 | bike | (1119.57,-445.81), 1 member | 157.95 | 628/0/14.13 | link giữa chain, internal | True/True |
| 491 | car | (1104.00,-456.00), 1 member | 145.80 | 315/1/87.54 | vẫn approach đã cam kết | True/True |
| 465 | bike | (1104.00,-456.00), 1 member | 145.60 | 315/1/88.01 | vẫn approach đã cam kết | False/True |
| 576 | bike | (1104.00,-456.00), 1 member | 145.25 | 315/1/87.75 | vẫn approach đã cam kết | False/True |
| 415 | bike | (1104.00,-456.00), 1 member | 124.90 | 315/1/87.61 | vẫn approach đã cam kết | False/True |
| 413 | bike | (1104.00,-456.00), 1 member | 124.85 | 315/1/87.61 | vẫn approach đã cam kết | False/True |

## Replay và tính trung tính của QA

Replay nền: 9/9 tệp khớp tất cả trường xác định với CD11. Chỉ loại root/revision/sourceHashes/source/wallS và fleet.ms theo CD10 reproduce; samplerHash, planHash và mọi quan sát traffic đều được so.

Floor summary CD9/CD11: harness 54 cells equal=True, headline 36 cells equal=True.

Replay kèm owner hook: 15/15 raw harness khớp sealed run không hook (base và cả hai biến thể). Runtime cuối khớp manifest base: True. Scope ngoài allowlist: 0. Xem `e2aB/verification.json.gz`.

## Piece ledger

| Piece | Trạng thái | Cơ chế / bằng chứng |
| --- | --- | --- |
| `1a73750` | giữ QA | Owner observer, replay comparison, fixture runner; không đổi frozen observer |
| `7c350d3`, fixture `af69df2` | revert `b6d6bba` | Bàn giao chỉ sau body margin 2, owner mới active, exitRoom mới đủ; bảo toàn pending của nút mới |
| `35deb09` | revert `c549ade` | Commit/reserve continuation qua vành trước admission; release ở final storage chỉ sau rear/OBB và body+gap |
| `80db4a8` | giữ test TODO | Hai ca đỏ còn replay được với CD12B_REPLAY_REJECTED=1; không dùng repair đã bị loại làm gate |

Handoff cố ý chờ admission ở nút kế tiếp, thay vì generic positional release. Probe cho thấy clearance của xe đã rời nút không bảo đảm cách đặt chỗ của xe kế tiếp: chain mới vẫn có thể chỉ giữ link vành. Storage thử sửa đích đặt chỗ trước admission, nhưng vẫn làm tăng tắc downstream. Không bản nào đủ điều kiện giữ; hai fixture safety không thay thế được floor mô phỏng.

Không có kept repair để xuất vào `pieces/`. Genuine format-patch của repair, correction và revert nằm trong `e2aB/rejected-pieces/`; lịch sử không squash/amend/rebase. Source patch/manifest của mỗi probe vẫn được giữ.

**e2aB-handoff**: 5 harness + 6 headline cells; gateWorse=3, DMeanFailures=0. DMeanFailures rỗng ở probe một seed không phải bằng chứng cho mean ba seed.

- harness 1,25: max 1209.10 → 1499.20 (+23.99%).
- harness 1,25: episodes 29 → 33 (+13.79%).
- harness 3,25: max 1705.95 → 1734.10 (+1.65%).

Cycle samples harness được kiểm riêng vì comparator CD10 không đưa chúng vào gateWorse:

- T1 b25: 24342 → 29765 (+22.28%).
- T3 b25: 69625 → 361343 (+418.98%).

**e2aB-storage**: 5 harness + 6 headline cells; gateWorse=4, DMeanFailures=0. DMeanFailures rỗng ở probe một seed không phải bằng chứng cho mean ba seed.

- harness 1,25: max 1209.10 → 1767.05 (+46.15%).
- harness 1,25: episodes 29 → 37 (+27.59%).
- harness 3,25: max 1705.95 → 1794.20 (+5.17%).
- harness 3,25: episodes 185 → 245 (+32.43%).

Cycle samples harness được kiểm riêng vì comparator CD10 không đưa chúng vào gateWorse:

- T1 b25: 24342 → 103165 (+323.81%).
- T3 b25: 69625 → 223096 (+220.43%).

Không sử dụng noise band hoặc second-seed waiver: mỗi biến thể có ít nhất một mức tăng >10% ở guard cell nên bị loại trực tiếp. Không bisect vì hai repair đã đo độc lập từ base, mỗi repair một commit. Không chạy full A/B 66 job sau khi cả hai trượt probe, theo stop-and-report rule.

## Năm cell mục tiêu

Mỗi ô: owner-hold s; max stationary s; episodes >120 s. Delta so cùng raw CD11/CD9. Final là runtime base đã phục hồi, không phải một candidate final được đo full.

| Cell | Base | Handoff | Delta handoff | Storage | Delta storage |
| --- | --- | --- | --- | --- | --- |
| T3 b25 | 1712.45; 1705.95; 185 | 1737.05; 1734.10; 175 | +24.60; +28.15; -10.00 | 1796.25; 1794.20; 245 | +83.80; +88.25; +60.00 |
| T1 b25 | 1212.30; 1209.10; 29 | 1508.85; 1499.20; 33 | +296.55; +290.10; +4.00 | 1756.20; 1767.05; 37 | +543.90; +557.95; +8.00 |
| T1 b10 | 165.90; 1332.25; 123 | 165.90; 1332.25; 123 | +0.00; +0.00; +0.00 | 165.90; 1332.25; 123 | +0.00; +0.00; +0.00 |
| T3 b10 | 173.25; 165.15; 29 | 173.25; 165.15; 29 | +0.00; +0.00; +0.00 | 173.25; 165.15; 29 | +0.00; +0.00; +0.00 |
| T1 b22 | 1791.90; 1763.75; 28 | 1791.90; 1763.75; 28 | +0.00; +0.00; +0.00 | 1791.90; 1763.75; 28 | +0.00; +0.00; +0.00 |

Không biến thể nào giảm owner-hold ở cả T3 b25 và T1 b10. Nút (-541,-470) có đèn là nơi firstHandoff trực tiếp được xác nhận; body-outside không giải thích các owner unsignalled còn nằm trong vùng ở T1 b10.

## 54-cell harness

Base lấy toàn bộ CD11 final raw summary (được CD9 xác nhận bằng flow floor). Candidate chỉ có năm cell được chạy; dấu — nghĩa là không chạy, không suy diễn pass. Format max s / episodes / cycleSamples.

| Cell | Centre x,z | CD11/CD9 base | Handoff | Storage |
| --- | --- | --- | --- | --- |
| T1 b0 | 1338.00,375.00 | 145.45 / 265 / 0 | — | — |
| T1 b1 | 1586.00,-31.00 | 1772.75 / 508 / 3024 | — | — |
| T1 b2 | -433.00,845.00 | 19.45 / 0 / 0 | — | — |
| T1 b3 | -892.00,1039.00 | 10.55 / 0 / 0 | — | — |
| T1 b4 | 249.00,-395.00 | 64.85 / 0 / 0 | — | — |
| T1 b5 | -587.00,1413.00 | 9.15 / 0 / 0 | — | — |
| T1 b6 | 5.00,-511.00 | 63.60 / 0 / 0 | — | — |
| T1 b7 | -1274.00,635.00 | 46.75 / 0 / 0 | — | — |
| T1 b8 | -271.00,-47.00 | 50.45 / 0 / 0 | — | — |
| T1 b9 | 1376.00,77.00 | 21.15 / 0 / 0 | — | — |
| T1 b10 | 1002.00,-636.00 | 1332.25 / 123 / 27983 | 1332.25 / 123 / 27983 | 1332.25 / 123 / 27983 |
| T1 b11 | 385.05,-1534.00 | 8.45 / 0 / 0 | — | — |
| T1 b12 | -891.00,400.00 | 14.15 / 0 / 0 | — | — |
| T1 b13 | 684.00,13.00 | 49.35 / 0 / 0 | — | — |
| T1 b14 | 1271.00,-489.00 | 1797.15 / 78 / 68662 | — | — |
| T1 b15 | -1039.00,751.00 | 15.25 / 0 / 0 | — | — |
| T1 b16 | 430.00,1471.00 | 8.10 / 0 / 0 | — | — |
| T1 b17 | 24.00,789.00 | 581.55 / 48 / 0 | — | — |
| T1 b18 | -838.00,1305.00 | 6.90 / 0 / 0 | — | — |
| T1 b19 | -1475.10,-242.70 | 12.85 / 0 / 0 | — | — |
| T1 b20 | 119.00,1363.00 | 39.25 / 0 / 0 | — | — |
| T1 b21 | 308.11,181.92 | 90.80 / 0 / 0 | — | — |
| T1 b22 | 1084.46,-998.53 | 1763.75 / 28 / 35557 | 1763.75 / 28 / 35557 | 1763.75 / 28 / 35557 |
| T1 b23 | -80.00,563.00 | 75.05 / 0 / 0 | — | — |
| T1 b24 | -315.00,589.00 | 56.15 / 0 / 0 | — | — |
| T1 b25 | -615.00,-353.00 | 1209.10 / 29 / 24342 | 1499.20 / 33 / 29765 | 1767.05 / 37 / 103165 |
| T1 b26 | -179.00,-344.00 | 50.35 / 0 / 0 | — | — |
| T3 b0 | 1338.00,375.00 | 155.15 / 564 / 0 | — | — |
| T3 b1 | 1586.00,-31.00 | 1758.75 / 1107 / 372 | — | — |
| T3 b2 | -433.00,845.00 | 48.35 / 0 / 0 | — | — |
| T3 b3 | -892.00,1039.00 | 21.65 / 0 / 0 | — | — |
| T3 b4 | 249.00,-395.00 | 145.55 / 481 / 14255 | — | — |
| T3 b5 | -587.00,1413.00 | 5.60 / 0 / 0 | — | — |
| T3 b6 | 5.00,-511.00 | 898.50 / 105 / 18026 | — | — |
| T3 b7 | -1274.00,635.00 | 581.95 / 93 / 49871 | — | — |
| T3 b8 | -271.00,-47.00 | 52.75 / 0 / 0 | — | — |
| T3 b9 | 1376.00,77.00 | 1782.65 / 300 / 79019 | — | — |
| T3 b10 | 1002.00,-636.00 | 165.15 / 29 / 24663 | 165.15 / 29 / 24663 | 165.15 / 29 / 24663 |
| T3 b11 | 385.05,-1534.00 | 1077.30 / 35 / 0 | — | — |
| T3 b12 | -891.00,400.00 | 69 / 0 / 1267 | — | — |
| T3 b13 | 684.00,13.00 | 69.15 / 0 / 0 | — | — |
| T3 b14 | 1271.00,-489.00 | 1799.95 / 304 / 143800 | — | — |
| T3 b15 | -1039.00,751.00 | 27.95 / 0 / 0 | — | — |
| T3 b16 | 430.00,1471.00 | 4.55 / 0 / 0 | — | — |
| T3 b17 | 24.00,789.00 | 451.95 / 92 / 17439 | — | — |
| T3 b18 | -838.00,1305.00 | 8.55 / 0 / 0 | — | — |
| T3 b19 | -1475.10,-242.70 | 422.75 / 660 / 31631 | — | — |
| T3 b20 | 119.00,1363.00 | 47.75 / 0 / 0 | — | — |
| T3 b21 | 308.11,181.92 | 90.75 / 0 / 1 | — | — |
| T3 b22 | 1084.46,-998.53 | 1707.60 / 45 / 33230 | — | — |
| T3 b23 | -80.00,563.00 | 131.25 / 8 / 285 | — | — |
| T3 b24 | -315.00,589.00 | 145.15 / 44 / 11511 | — | — |
| T3 b25 | -615.00,-353.00 | 1705.95 / 185 / 69625 | 1734.10 / 175 / 361343 | 1794.20 / 245 / 223096 |
| T3 b26 | -179.00,-344.00 | 1148.05 / 388 / 75148 | — | — |

## 36-cell headline

Area 0 = centre (-5,72), 1 = (150,-455), 2 = (260,450). Mỗi cột lock là max stationary s / episodes / cycleSamples. Mỗi job probe chạy cả ba centre, dùng seed theo hợp đồng.

| Minutes / tier / seed / area | CD11/CD9 lock | Handoff lock | Storage lock |
| --- | --- | --- | --- |
| 15 / 1 / 1 / 0 | 40.10 / 0 / 0 | 40.10 / 0 / 0 | 40.10 / 0 / 0 |
| 15 / 1 / 1 / 1 | 64.95 / 0 / 0 | 64.95 / 0 / 0 | 64.95 / 0 / 0 |
| 15 / 1 / 1 / 2 | 71.20 / 0 / 0 | 71.20 / 0 / 0 | 71.20 / 0 / 0 |
| 15 / 1 / 2 / 0 | 38.95 / 0 / 0 | — | — |
| 15 / 1 / 2 / 1 | 52.80 / 0 / 0 | — | — |
| 15 / 1 / 2 / 2 | 60.55 / 0 / 0 | — | — |
| 15 / 1 / 3 / 0 | 41.20 / 0 / 0 | — | — |
| 15 / 1 / 3 / 1 | 66.60 / 0 / 0 | — | — |
| 15 / 1 / 3 / 2 | 58.55 / 0 / 0 | — | — |
| 15 / 3 / 1 / 0 | 46.80 / 0 / 0 | — | — |
| 15 / 3 / 1 / 1 | 65.60 / 0 / 0 | — | — |
| 15 / 3 / 1 / 2 | 55 / 0 / 0 | — | — |
| 15 / 3 / 2 / 0 | 53.60 / 0 / 0 | — | — |
| 15 / 3 / 2 / 1 | 64.95 / 0 / 0 | — | — |
| 15 / 3 / 2 / 2 | 52.10 / 0 / 0 | — | — |
| 15 / 3 / 3 / 0 | 45.80 / 0 / 0 | 45.80 / 0 / 0 | 45.80 / 0 / 0 |
| 15 / 3 / 3 / 1 | 148.70 / 16 / 3053 | 148.70 / 16 / 3053 | 148.70 / 16 / 3053 |
| 15 / 3 / 3 / 2 | 74.50 / 0 / 0 | 74.50 / 0 / 0 | 74.50 / 0 / 0 |
| 30 / 1 / 1 / 0 | 42.50 / 0 / 0 | — | — |
| 30 / 1 / 1 / 1 | 64.95 / 0 / 1 | — | — |
| 30 / 1 / 1 / 2 | 71.20 / 0 / 0 | — | — |
| 30 / 1 / 2 / 0 | 38.95 / 0 / 0 | — | — |
| 30 / 1 / 2 / 1 | 52.80 / 0 / 0 | — | — |
| 30 / 1 / 2 / 2 | 62.90 / 0 / 0 | — | — |
| 30 / 1 / 3 / 0 | 41.20 / 0 / 0 | — | — |
| 30 / 1 / 3 / 1 | 66.60 / 0 / 0 | — | — |
| 30 / 1 / 3 / 2 | 58.55 / 0 / 0 | — | — |
| 30 / 3 / 1 / 0 | 47 / 0 / 0 | — | — |
| 30 / 3 / 1 / 1 | 68.50 / 0 / 0 | — | — |
| 30 / 3 / 1 / 2 | 55 / 0 / 0 | — | — |
| 30 / 3 / 2 / 0 | 53.60 / 0 / 0 | — | — |
| 30 / 3 / 2 / 1 | 64.95 / 0 / 0 | — | — |
| 30 / 3 / 2 / 2 | 68.85 / 0 / 0 | — | — |
| 30 / 3 / 3 / 0 | 48.80 / 0 / 0 | — | — |
| 30 / 3 / 3 / 1 | 148.70 / 16 / 3053 | — | — |
| 30 / 3 / 3 / 2 | 80.30 / 0 / 0 | — | — |

## D means ba seed

Chỉ CD11 floor có đủ ba seed. Hai candidate chỉ có một seed/tier ở 15 phút; không có candidate D mean, không được coi DMeanFailures=[] là gate đạt.

| Minutes / tier / area | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | D7late | D7stopped29 | Candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 15 / 1 / 0 | 32 | 0 | 0 | 1.20 | 11.04 | 20.20 | 41.47 | 98.03 | 720.67 | 0 | — | — | chưa chạy |
| 15 / 1 / 1 | 48 | 1.33 | 0 | 5.27 | 7.57 | 21.33 | 38.90 | 61.77 | 922 | 0 | — | — | chưa chạy |
| 15 / 1 / 2 | 48 | 0.33 | 0 | 79.60 | 15.73 | 24.27 | 50.23 | 117.17 | 724 | 0 | — | — | chưa chạy |
| 15 / 3 / 0 | 32 | 0 | 0 | 2.30 | 10.89 | 17.70 | 32.77 | 64.13 | 1170.33 | 0 | — | — | chưa chạy |
| 15 / 3 / 1 | 48 | 13.33 | 19.67 | 715.80 | 10.81 | 25.30 | 46.30 | 123.57 | 1877.67 | 0.67 | — | — | chưa chạy |
| 15 / 3 / 2 | 48 | 1.33 | 6.33 | 104.07 | 17.18 | 24.77 | 46.53 | 114.37 | 1076.67 | 0 | — | — | chưa chạy |
| 30 / 1 / 0 | 32 | 0 | 0 | 1.27 | 10.56 | 18.27 | 35.67 | 98.03 | 1468.33 | 0 | 49.56 | 0 | chưa chạy |
| 30 / 1 / 1 | 48 | 2 | 0 | 8.07 | 7.08 | 21.40 | 39.07 | 62.23 | 1814.67 | 0 | 59.61 | 0 | chưa chạy |
| 30 / 1 / 2 | 48 | 1.67 | 1.33 | 177.80 | 16.19 | 24.87 | 49.80 | 129.63 | 1453.33 | 0 | 49.50 | 0 | chưa chạy |
| 30 / 3 / 0 | 32 | 0 | 0 | 8.07 | 10.82 | 17.37 | 32.07 | 65.50 | 2366 | 0 | 82.11 | 0 | chưa chạy |
| 30 / 3 / 1 | 48 | 13.67 | 19.67 | 775.07 | 10.41 | 25.00 | 45.83 | 123.57 | 3810.33 | 0.67 | 129.72 | 0 | chưa chạy |
| 30 / 3 / 2 | 48 | 2.33 | 11.67 | 185.43 | 16.78 | 25.70 | 48.17 | 124.07 | 2152.67 | 0 | 73.72 | 0 | chưa chạy |

## Safety, CPU và kiểm thử

e2aB-handoff: observer harness overlapSamples sum=0; headline safety/check sum=0 trong 5/6 cell đã đo. Đây không phải owner-safety invariant ba seed.

e2aB-storage: observer harness overlapSamples sum=0; headline safety/check sum=0 trong 5/6 cell đã đo. Đây không phải owner-safety invariant ba seed.

Các lần release trong diagnostic có nhãn releasesOutsideLegacyConditions (raw đầu dùng releasesByNewRule) bao gồm cả breakRings/replan; không dùng tổng đó như số lần trigger repair. Muốn quy nguyên nhân chính xác phải xét movement mới, điều kiện old release và phase prepare.


Owner-safety 3 seeds × 2 tiers × 5 centres: **không chạy**, vì không ứng viên nào qua floor probes. Không xuất một owner-safety.json giả có zero violations. Bản module invariant đang soạn đã bỏ khỏi cây, không giao công cụ chưa kiểm. Safety unit của từng ứng viên có 4 ca: body/exit blocked; owner compatible; re-admission path; ownersTowards. Fixture tìm cạnh theo endpoint, không hard-code ref/control key/edge index.

CPU TIER 1/TIER 2, cả ba area, 4+4 pairs: **không chạy** sau NO-GO. Không báo phần trăm giả từ runtime giống base; không tuyên bố đạt +5%. Host vẫn cần đo nếu sau này có repair khác được chọn.

| Focused run | Pass | Fail | TODO | Exit |
| --- | ---: | ---: | ---: | ---: |
| release-base | 0 | 1 | 0 | 1 |
| release-base-final | 0 | 1 | 0 | 1 |
| storage-base | 0 | 1 | 1 | 1 |
| release-handoff | 5 | 0 | 0 | 0 |
| release-storage | 5 | 0 | 1 | 0 |

TAP đỏ gốc được giữ ở `e2aB/tests/release-base.tap.gz`; fixture sửa front có TAP riêng `release-base-final.tap.gz`. `storage-base.tap.gz` fail tại release assertion. Candidate pass logs là `release-handoff.tap.gz` và `release-storage.tap.gz`. TODO của repair đầu không tính là safety pass.

| Suite | Complete | Tests | Pass | Fail | Cancelled | Skip | TODO |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| base-e2aB-all | True | 2416 | 2324 | 61 | 1 | 30 | 0 |
| e2aB-final-all | True | 2418 | 2327 | 59 | 0 | 30 | 2 |
| e2aB-final-strict-traffic | True | 126 | 124 | 0 | 0 | 0 | 2 |

Lượt mang nhãn e2aB-final-strict ban đầu thiếu --strict, thực tế khởi động lại whole suite. Đã huỷ lượt lặp, giữ raw partial; chỉ e2aB-final-strict-traffic với --strict được dùng ở bảng nghiệm thu. e2aB/strict-run-correction.json ghi lệnh và lý do.

So failure name bằng runner gốc: new=0, inherited=59, resolved=3, missingBaseFiles=0, pass=True.

Tên lỗi resolved do lần chạy khác (runtime không thay đổi; không nhận là sửa lỗi):

- tests/j13b_ai.test.mjs :: 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms
- tests/j13b_ai.test.mjs :: 200 legal self-play plies per level from varied legal positions
- tests/net/roadprobe.test.mjs :: ROADS_DT thật: truy vấn ≤ 2 µs trung bình; ổ gà có trên phố nhỏ thật

Danh sách đầy đủ tên lỗi kế thừa và log từng file nằm trong analysis/test-comparison.json và tests/e2aB-final-all.json; không dùng exception list để bỏ lỗi mới.

Water BFS base/final: output.log equal=True, water_debug.png equal=True. Raw log và PNG đều giữ trong evidence. Không chạy diag/tour/Chrome; phần host do reviewer thực hiện.

## Still open

- Owner-release chưa được sửa: cả hai thử nghiệm đều phá flow floor và không giảm target owner-hold.
- E2b: pedestrian exclusion bởi first same-direction exitArm — không thử, runtime khôi phục nguyên bản.
- E3: stop line ref 42 / roadnet — không thử; mọi fixture mới tìm cạnh bằng geometry để chịu được renumber.
- Cần admission/exit storage đồng bộ với physical blocking qua các nút chồng lấn; kết quả hiện tại không chứng minh rằng riêng release có thể khép mục tiêu.

## Nguồn số liệu và verdict

Báo cáo được sinh bởi `python3 tools/qa/cd12b/report.py`; mọi số đo lấy từ raw/summary/TAP metadata, SHA256 input ở `e2aB/report-inputs.json.gz`. Full matrix, invariant và CPU chưa đo được ghi rõ; không dùng stop rule để gọi NO-GO thành PARTIAL.

STATUS: NO-GO: cả hai repair phá sàn b25; đã revert toàn bộ runtime.
