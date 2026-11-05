# E1c — người đi bộ rút lui với anchor BASE

Báo cáo sinh bằng `python3 tools/qa/cd12e/report.py`; mọi số đo đọc từ `/work/evidence/`. Không chạy trình duyệt/GPU, không có kết luận hình ảnh. BASE là root nhập phẳng của noibo đã ghim.

## Baseline replay

Nguồn ghim: noibo `2d566f62`, root nhập phẳng `da5b516`; floor CD9 = CD11.

| Tệp | Khớp chính xác | Đường dẫn khác |
| --- | --- | --- |
| matrix-15/t1-s1.json.gz | True | 0 |
| matrix-15/t1-s1.diag.json.gz | True | 0 |
| harness/t1-b13.json.gz | True | 0 |
| harness/t3-b25.json.gz | True | 0 |

Đối chiếu CD9/base-repro: {"counts": {"harness": 2, "headline": 3}, "changes": 0, "gateWorse": 0, "DMeanFailures": 0}.

## Thiết kế và phạm vi

Chỉ đánh dấu hai nhánh từ chối có đèn khi nhu cầu BASE vượt toàn bộ cửa sổ: miệng đường `2*margin/walkV+1`, zebra `2*abs(latCur)/walkV+1`. Dùng `phase.plan`, gồm DEFAULT_PLAN; cửa sổ tính modulo chu kỳ. Chờ `min(C,60)` từ lần từ chối bất khả thi đầu tiên, giữ nguyên tư thế BASE trong thời gian chờ.

Anchor lưu vị trí, hướng, cạnh, chiều, tiến độ và điều kiện tham gia wmap tại lúc đứng. Walker quay lại cùng vỉa hè, đi tối đa 40 m, dừng trước nút xa ít nhất 8 m; tốc độ `min(walkV,lim)` giữ nhường người chơi. Trước mỗi bước kiểm footprint và thân xe trong 3×3 ô hmap, biên `.8+.3*v` trên hai trục. Gặp nguy cơ hoặc hết đường thì ngủ, `y=undefined`, bỏ hiển thị và toàn bộ hash-loop. Không chọn tuyến, replan, giao quyền nút hay rút RNG sau khi quay lại.

wmap, walkerLimit, recycle và setWalkCap dùng anchor, giữ danh tính và thứ tự agents/grp.list. Xe tiếp tục nhường đúng tượng BASE. Bộ đếm in-view dùng cùng frustum/che khuất như recoverStopped. Không bật biến mất sớm khi ra ngoài tầm nhìn. Court, replan và ownersTowards với cửa sổ khả thi giữ nguyên.

## Census trigger theo nút từ các từ chối thật của BASE

| Nút x,z | C | Wmax | Need min | Need max | Lượt người miệng | Lượt người zebra |
| --- | --- | --- | --- | --- | --- | --- |
| -211.000,116.000 | 60 | 12 | 12.044 | 22.789 | 19 | 20 |
| -33.580,165.156 | 60 | 25 | 25.355 | 40.847 | 77 | 0 |
| -49.969,82.147 | 60 | 25 | 25.032 | 51.431 | 102 | 0 |
| -541.000,-470.000 | 60 | 12 | 15.555 | 63.189 | 8 | 41 |

Lượt người cộng theo run, không phải dân số duy nhất giữa các seed. Census chỉ khẳng định những từ chối đã quan sát; không suy diễn rằng các nút ngoài vùng chạy không có lỗi. Test riêng bao phủ cửa sổ quấn vòng, chu kỳ 72/84 và fallback không cửa sổ.

Coverage control có đèn trên toàn đồ thị (chu kỳ: số arm / arm không cửa sổ): {"60": {"arms": 41, "noWindow": 0}, "72": {"arms": 53, "noWindow": 0}, "84": {"arms": 33, "noWindow": 0}}.

Không có arm thiếu cửa sổ trong coverage đồ thị này. Với walker thử, các từ chối bất khả thi thực tế thuộc chu kỳ 60/72; test riêng dựng plan 84 và DEFAULT_PLAN để kiểm trần và fallback. Không nhận các ca dựng đó là quan sát tự nhiên.

Census bổ sung: chạy đúng nhánh từ chối BASE cho người chậm ngoài vỉa hè trên mọi arm có đèn của đồ thị thật, rồi kiểm cùng tư thế ở 59,95 s và retirement ở 60,05 s. Đây là fixture hình học, tách khỏi số đếm người xuất hiện tự nhiên của lockstep.

| Nút đồ thị | C thật | Wmax thật | Need min | Need max | Ca bất khả thi |
| --- | --- | --- | --- | --- | --- |
| -211,116 | [60] | [12] | 14.136 | 23.955 | 8 |
| -33.58,165.156 | [60] | [25] | 26.409 | 41.327 | 10 |
| -45.225,-267.26 | [72] | [23] | 26.273 | 26.273 | 4 |
| -49.969,82.147 | [60] | [25] | 31.597 | 51.925 | 8 |
| -541,-470 | [60] | [12] | 22.182 | 72.765 | 12 |
| -71,1186 | [60] | [12] | 12.364 | 12.364 | 2 |
| 326.217,606.533 | [72] | [23] | 28.409 | 28.409 | 2 |
| 357.541,-261.113 | [60] | [20] | 26.273 | 26.273 | 4 |
| 410,-45 | [72] | [23] | 25.136 | 25.136 | 2 |
| 450,603 | [60] | [20, 30] | 24.659 | 108.66 | 14 |
| 85.7,-727.4 | [72] | [23] | 23.045 | 27.9 | 5 |

## Lockstep identity và visible waits

Mỗi update kiểm thứ tự audioId, trạng thái không retire, next, blocker, RNG; anchor đối chiếu walker BASE và inW; owners/pedestrians của mọi nút. Seed headline reseed ngay trước createTraffic, HP_TIER qua loader hiện hữu, camera đúng observer. Bubble dùng default seed và tâm trong plan đã đóng băng. Overlap lấy mẫu 0,1 s, dùng thân thật với biên người 0,22 m; ghi riêng mẫu BASE cùng chồng đúng xe ở cùng thời điểm.

| Run | Tâm | Tier | Seed | Updates | first | BASE max tại đích | AFTER max tại đích |
| --- | --- | --- | --- | --- | --- | --- | --- |
| b13-t1-sdefault.json.gz | [684, 13] | 1 | default | 18000 | null | — | — |
| b13-t3-sdefault.json.gz | [684, 13] | 3 | default | 18000 | null | — | — |
| b25-t1-sdefault.json.gz | [-615, -353] | 1 | default | 18000 | null | — | — |
| b25-t3-sdefault.json.gz | [-615, -353] | 3 | default | 18000 | null | — | — |
| b8-t1-sdefault.json.gz | [-271, -47] | 1 | default | 18000 | null | 693.35 | 60.05 |
| b8-t3-sdefault.json.gz | [-271, -47] | 3 | default | 18000 | null | 876.15 | 60.15 |
| centre-t1-s1.json.gz | [-5, 72] | 1 | 1 | 18000 | null | — | — |
| centre-t1-s2.json.gz | [-5, 72] | 1 | 2 | 18000 | null | — | — |
| centre-t1-s3.json.gz | [-5, 72] | 1 | 3 | 18000 | null | — | — |
| centre-t3-s1.json.gz | [-5, 72] | 3 | 1 | 18000 | null | 853.95 | 60.15 |
| centre-t3-s2.json.gz | [-5, 72] | 3 | 2 | 18000 | null | 889.85 | 60.05 |
| centre-t3-s3.json.gz | [-5, 72] | 3 | 3 | 18000 | null | 681.95 | 60.05 |
| southwest-t1-sdefault.json.gz | [-541, -470] | 1 | default | 18000 | null | — | — |
| southwest-t3-sdefault.json.gz | [-541, -470] | 3 | default | 18000 | null | — | — |
| target-t1-sdefault.json.gz | [-211, 116] | 1 | default | 18000 | null | 816.3 | 60 |
| target-t3-sdefault.json.gz | [-211, 116] | 3 | default | 18000 | null | 855.2 | 60 |

| Run | Wait bất khả thi >61 | Wait khác >61 | Wait khác y hệt BASE |
| --- | --- | --- | --- |
| b13-t1-sdefault.json.gz | 0 | 4 | True |
| b13-t3-sdefault.json.gz | 0 | 28 | True |
| b25-t1-sdefault.json.gz | 0 | 14 | True |
| b25-t3-sdefault.json.gz | 0 | 16 | True |
| b8-t1-sdefault.json.gz | 0 | 18 | True |
| b8-t3-sdefault.json.gz | 0 | 43 | True |
| centre-t1-s1.json.gz | 0 | 26 | True |
| centre-t1-s2.json.gz | 0 | 33 | True |
| centre-t1-s3.json.gz | 0 | 24 | True |
| centre-t3-s1.json.gz | 0 | 50 | True |
| centre-t3-s2.json.gz | 0 | 67 | True |
| centre-t3-s3.json.gz | 0 | 62 | True |
| southwest-t1-sdefault.json.gz | 0 | 17 | True |
| southwest-t3-sdefault.json.gz | 0 | 39 | True |
| target-t1-sdefault.json.gz | 0 | 33 | True |
| target-t3-sdefault.json.gz | 0 | 38 | True |

| Nguyên nhân của wait khác >61 | Số episode |
| --- | --- |
| ownersTowards + signal phase | 19 |
| unsignalised | 493 |

Chi tiết từng episode (id, nút, đầu/cuối, nguyên nhân) và max từng nút BASE/AFTER nằm trong các row `lockstep/*.json.gz`; kiểm đồng nhất ở `analysis/lockstep-validation.json.gz`. Không loại các wait ngoài phạm vi khỏi bảng nguyên nhân.

## Retirements, overlaps, shadow hits và biến mất trong tầm nhìn

| Run | Retire | Dormant | Overlap mới | BASE cùng chồng | Shadow hits | In-view vanishes |
| --- | --- | --- | --- | --- | --- | --- |
| b13-t1-sdefault.json.gz | 0 | 0 | 0 | 0 | 0 | 0 |
| b13-t3-sdefault.json.gz | 0 | 0 | 0 | 0 | 0 | 0 |
| b25-t1-sdefault.json.gz | 4 | 4 | 0 | 0 | 0 | 4 |
| b25-t3-sdefault.json.gz | 13 | 13 | 0 | 0 | 0 | 9 |
| b8-t1-sdefault.json.gz | 1 | 1 | 0 | 0 | 0 | 0 |
| b8-t3-sdefault.json.gz | 15 | 15 | 0 | 0 | 0 | 0 |
| centre-t1-s1.json.gz | 27 | 27 | 0 | 0 | 0 | 14 |
| centre-t1-s2.json.gz | 24 | 23 | 0 | 0 | 0 | 11 |
| centre-t1-s3.json.gz | 21 | 21 | 0 | 0 | 0 | 7 |
| centre-t3-s1.json.gz | 33 | 33 | 0 | 0 | 0 | 10 |
| centre-t3-s2.json.gz | 31 | 31 | 0 | 0 | 0 | 9 |
| centre-t3-s3.json.gz | 28 | 28 | 0 | 0 | 0 | 7 |
| southwest-t1-sdefault.json.gz | 16 | 16 | 0 | 0 | 710 | 0 |
| southwest-t3-sdefault.json.gz | 14 | 14 | 0 | 1 | 0 | 0 |
| target-t1-sdefault.json.gz | 7 | 7 | 0 | 0 | 0 | 0 |
| target-t3-sdefault.json.gz | 30 | 29 | 0 | 0 | 0 | 0 |

Shadow hits đếm lần walkerLimit thực sự hạ lim bằng anchor (không đếm blocker tồn dư mỗi frame). In-view là lần biến mất còn trong recovery view; đây là số báo chủ dự án, không phải gate. Retirements theo từng nút nằm trong mỗi row, cùng max đứng yên của cả hai bản.

| Nút | Max BASE | Max AFTER | Retirements qua các run |
| --- | --- | --- | --- |
| -183.142,308.304 | 14.85 | 14.85 | 0 |
| -191.500,-104.400 | 84.55 | 84.55 | 0 |
| -193.956,202.433 | 153.3 | 153.3 | 0 |
| -211.000,116.000 | 889.85 | 60.15 | 39 |
| -226.400,-269.100 | 39.95 | 39.95 | 0 |
| -255.000,-273.800 | 256.75 | 256.75 | 0 |
| -273.168,42.153 | 447.4 | 447.4 | 0 |
| -276.200,-143.100 | 57.55 | 57.55 | 0 |
| -288.102,131.494 | 792.75 | 792.75 | 0 |
| -298.024,-17.728 | 48.05 | 48.05 | 0 |
| -299.530,-518.611 | 131.65 | 131.65 | 0 |
| -313.398,50.594 | 418.2 | 418.2 | 0 |
| -33.580,165.156 | 886.75 | 60.05 | 76 |
| -335.204,-18.875 | 141.25 | 141.25 | 0 |
| -343.900,-44.600 | 783.5 | 783.5 | 0 |
| -365.511,237.422 | 71.75 | 71.75 | 0 |
| -374.678,-484.255 | 606.95 | 606.95 | 0 |
| -378.751,-503.804 | 661.45 | 661.45 | 0 |
| -380.000,-77.000 | 263.55 | 263.55 | 0 |
| -383.199,150.604 | 485.9 | 485.9 | 0 |
| -39.200,-4.240 | 344.15 | 344.15 | 0 |
| -402.955,-467.293 | 653.75 | 653.75 | 0 |
| -43.100,-96.600 | 898.7 | 898.7 | 0 |
| -437.190,-518.776 | 68.15 | 68.15 | 0 |
| -468.933,167.832 | 335.3 | 335.3 | 0 |
| -474.747,81.444 | 106.05 | 106.05 | 0 |
| -479.571,1.228 | 169.05 | 169.05 | 0 |
| -482.015,-37.052 | 293.95 | 293.95 | 0 |
| -49.969,82.147 | 888.05 | 746.35 | 102 |
| -491.514,-170.554 | 209.45 | 209.45 | 0 |
| -505.297,-224.014 | 210.75 | 210.75 | 0 |
| -506.148,-266.997 | 192.65 | 192.65 | 0 |
| -507.000,-310.000 | 847.1 | 847.1 | 0 |
| -541.000,-470.000 | 894.35 | 60.15 | 47 |
| -579.000,-141.400 | 36.95 | 36.95 | 0 |
| -594.000,-353.000 | 744.3 | 744.3 | 0 |
| -594.055,-222.997 | 87.05 | 87.05 | 0 |
| -594.131,-266.025 | 165.35 | 165.35 | 0 |
| -595.490,-310.000 | 829.7 | 829.7 | 0 |
| -826.003,-471.843 | 171.75 | 171.75 | 0 |
| 196.300,-6.885 | 353.75 | 353.75 | 0 |
| 210.968,80.931 | 891.55 | 891.55 | 0 |
| 217.944,-15.022 | 733.4 | 733.4 | 0 |
| 233.365,70.521 | 880.25 | 880.25 | 0 |
| 36.289,-101.931 | 334.95 | 334.95 | 0 |
| 38.000,245.000 | 127.15 | 127.15 | 0 |
| 41.000,59.000 | 890.8 | 890.8 | 0 |
| 532.200,101.800 | 142.95 | 142.95 | 0 |
| 596.000,-209.000 | 831.05 | 831.05 | 0 |
| 643.021,-1.977 | 191 | 191 | 0 |
| 67.000,142.000 | 608.45 | 608.45 | 0 |
| 670.082,24.929 | 60 | 60 | 0 |
| 721.000,-75.000 | 173.85 | 173.85 | 0 |

## Headline, harness và D means

| Phút | Tier | Seed | Khu | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | D7late | D7stopped29 | Lock max | Episodes | Cycles |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 32 | 0 | 0 | 0.3 | 9.061 | 22.4 | 50.2 | 95.1 | 670 | 0 | — | — | 40.1 | 0 | 0 |
| 15 | 1 | 1 | ĐBP | 48 | 3 | 0 | 8.9 | 7.758 | 21.2 | 39.6 | 64 | 921 | 0 | — | — | 64.95 | 0 | 0 |
| 15 | 1 | 1 | Cầu Đất | 48 | 1 | 0 | 75.5 | 14.223 | 24.9 | 49.6 | 135.5 | 706 | 0 | — | — | 71.2 | 0 | 0 |
| 15 | 1 | 2 | Centre | 32 | 0 | 0 | 1.2 | 12 | 20.6 | 38.8 | 127.8 | 719 | 0 | — | — | 38.95 | 0 | 0 |
| 15 | 1 | 2 | ĐBP | 48 | 0 | 0 | 1.4 | 7.955 | 21.5 | 38.7 | 55.5 | 943 | 0 | — | — | 52.8 | 0 | 0 |
| 15 | 1 | 2 | Cầu Đất | 48 | 0 | 0 | 76 | 19.304 | 27.1 | 63.1 | 136.8 | 700 | 0 | — | — | 60.55 | 0 | 0 |
| 15 | 1 | 3 | Centre | 32 | 0 | 0 | 2.1 | 12.048 | 17.6 | 35.4 | 71.2 | 773 | 0 | — | — | 41.2 | 0 | 0 |
| 15 | 1 | 3 | ĐBP | 48 | 1 | 0 | 5.5 | 6.983 | 21.3 | 38.4 | 65.8 | 902 | 0 | — | — | 66.6 | 0 | 0 |
| 15 | 1 | 3 | Cầu Đất | 48 | 0 | 0 | 87.3 | 13.678 | 20.8 | 38 | 79.2 | 766 | 0 | — | — | 58.55 | 0 | 0 |
| 15 | 3 | 1 | Centre | 32 | 0 | 0 | 2.6 | 12.955 | 18.3 | 34.8 | 71.7 | 1177 | 0 | — | — | 46.8 | 0 | 0 |
| 15 | 3 | 1 | ĐBP | 48 | 1 | 0 | 69.9 | 9.491 | 24.9 | 44.8 | 104.5 | 1950 | 0 | — | — | 65.6 | 0 | 0 |
| 15 | 3 | 1 | Cầu Đất | 48 | 0 | 5 | 101.9 | 14.6 | 24.4 | 45.4 | 106.1 | 1071 | 0 | — | — | 55 | 0 | 0 |
| 15 | 3 | 2 | Centre | 32 | 0 | 0 | 0.9 | 9.968 | 17.8 | 32.5 | 60.4 | 1206 | 0 | — | — | 53.6 | 0 | 0 |
| 15 | 3 | 2 | ĐBP | 48 | 3 | 0 | 67.6 | 10.829 | 25.6 | 47.6 | 103 | 1876 | 0 | — | — | 64.95 | 0 | 0 |
| 15 | 3 | 2 | Cầu Đất | 48 | 0 | 8 | 84.2 | 20.815 | 22.7 | 41.9 | 85.2 | 1085 | 0 | — | — | 52.1 | 0 | 0 |
| 15 | 3 | 3 | Centre | 32 | 0 | 0 | 3.4 | 9.733 | 17 | 31 | 60.3 | 1128 | 0 | — | — | 45.8 | 0 | 0 |
| 15 | 3 | 3 | ĐBP | 48 | 36 | 59 | 2009.9 | 12.108 | 25.4 | 46.5 | 163.2 | 1807 | 2 | — | — | 148.7 | 16 | 3053 |
| 15 | 3 | 3 | Cầu Đất | 48 | 4 | 6 | 126.1 | 16.123 | 27.2 | 52.3 | 151.8 | 1074 | 0 | — | — | 74.5 | 0 | 0 |
| 30 | 1 | 1 | Centre | 32 | 0 | 0 | 0.5 | 9.152 | 19.4 | 38.8 | 95.1 | 1395 | 0 | 49.167 | 0 | 42.5 | 0 | 0 |
| 30 | 1 | 1 | ĐBP | 48 | 3 | 0 | 13.3 | 6.893 | 21 | 38.9 | 64 | 1814 | 0 | 60.667 | 0 | 64.95 | 0 | 1 |
| 30 | 1 | 1 | Cầu Đất | 48 | 1 | 1 | 200.8 | 15.423 | 25.7 | 51.3 | 135.5 | 1442 | 0 | 51.167 | 0 | 71.2 | 0 | 0 |
| 30 | 1 | 2 | Centre | 32 | 0 | 0 | 1.2 | 10.984 | 17.6 | 32.8 | 127.8 | 1487 | 0 | 51.5 | 0 | 38.95 | 0 | 0 |
| 30 | 1 | 2 | ĐBP | 48 | 0 | 0 | 2.9 | 6.717 | 21.6 | 39.5 | 56.9 | 1822 | 0 | 56 | 0 | 52.8 | 0 | 0 |
| 30 | 1 | 2 | Cầu Đất | 48 | 4 | 1 | 165.3 | 17.997 | 26.1 | 56.7 | 136.8 | 1426 | 0 | 47.167 | 0 | 62.9 | 0 | 0 |
| 30 | 1 | 3 | Centre | 32 | 0 | 0 | 2.1 | 11.536 | 17.8 | 35.4 | 71.2 | 1523 | 0 | 48 | 0 | 41.2 | 0 | 0 |
| 30 | 1 | 3 | ĐBP | 48 | 3 | 0 | 8 | 7.625 | 21.6 | 38.8 | 65.8 | 1808 | 0 | 62.167 | 0 | 66.6 | 0 | 0 |
| 30 | 1 | 3 | Cầu Đất | 48 | 0 | 2 | 167.3 | 15.16 | 22.8 | 41.4 | 116.6 | 1492 | 0 | 50.167 | 0 | 58.55 | 0 | 0 |
| 30 | 3 | 1 | Centre | 32 | 0 | 0 | 8.9 | 11.333 | 17.3 | 32.6 | 71.7 | 2404 | 0 | 85.167 | 0 | 47 | 0 | 0 |
| 30 | 3 | 1 | ĐBP | 48 | 2 | 0 | 133.3 | 9.522 | 24.6 | 44.8 | 104.5 | 3892 | 0 | 131 | 0 | 68.5 | 0 | 0 |
| 30 | 3 | 1 | Cầu Đất | 48 | 0 | 8 | 146.2 | 15.07 | 25.4 | 48.4 | 106.1 | 2140 | 0 | 73 | 0 | 55 | 0 | 0 |
| 30 | 3 | 2 | Centre | 32 | 0 | 0 | 5.1 | 10.949 | 17.5 | 32 | 60.6 | 2409 | 0 | 82.333 | 0 | 53.6 | 0 | 0 |
| 30 | 3 | 2 | ĐBP | 48 | 3 | 0 | 111.5 | 11.07 | 25.9 | 49.1 | 103 | 3743 | 0 | 123.667 | 0 | 64.95 | 0 | 0 |
| 30 | 3 | 2 | Cầu Đất | 48 | 1 | 13 | 167.5 | 19.649 | 24.9 | 47 | 114.3 | 2164 | 0 | 75.5 | 0 | 68.85 | 0 | 0 |
| 30 | 3 | 3 | Centre | 32 | 0 | 0 | 10.2 | 10.192 | 17.3 | 31.6 | 64.2 | 2285 | 0 | 78.833 | 0 | 48.8 | 0 | 0 |
| 30 | 3 | 3 | ĐBP | 48 | 36 | 59 | 2080.4 | 10.624 | 24.5 | 43.6 | 163.2 | 3796 | 2 | 134.5 | 0 | 148.7 | 16 | 3053 |
| 30 | 3 | 3 | Cầu Đất | 48 | 6 | 14 | 242.6 | 15.632 | 26.8 | 49.1 | 151.8 | 2154 | 0 | 72.667 | 0 | 80.3 | 0 | 0 |

| Tier | Bubble | Tâm | Max | Episodes >120 | Cycles | Safety | Recovered |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | [1338, 375] | 145.45 | 265 | 0 | 0 | 55 |
| 1 | 1 | [1586, -31] | 1772.75 | 508 | 3024 | 0 | 91 |
| 1 | 10 | [1002, -636] | 1332.25 | 123 | 27983 | 0 | 23 |
| 1 | 11 | [385.04817584591046, -1533.9973419040257] | 8.45 | 0 | 0 | 0 | 0 |
| 1 | 12 | [-891, 400] | 14.15 | 0 | 0 | 0 | 0 |
| 1 | 13 | [684, 13] | 49.35 | 0 | 0 | 0 | 0 |
| 1 | 14 | [1271, -489] | 1797.15 | 78 | 68662 | 0 | 2 |
| 1 | 15 | [-1039, 751] | 15.25 | 0 | 0 | 0 | 0 |
| 1 | 16 | [430, 1471] | 8.1 | 0 | 0 | 0 | 0 |
| 1 | 17 | [24, 789] | 581.55 | 48 | 0 | 0 | 0 |
| 1 | 18 | [-838, 1305] | 6.9 | 0 | 0 | 0 | 0 |
| 1 | 19 | [-1475.1, -242.7] | 12.85 | 0 | 0 | 0 | 0 |
| 1 | 2 | [-433, 845] | 19.45 | 0 | 0 | 0 | 0 |
| 1 | 20 | [119, 1363] | 39.25 | 0 | 0 | 0 | 0 |
| 1 | 21 | [308.1073825503356, 181.9248322147651] | 90.8 | 0 | 0 | 0 | 0 |
| 1 | 22 | [1084.4618831413593, -998.5290905022151] | 1763.75 | 28 | 35557 | 0 | 0 |
| 1 | 23 | [-80, 563] | 75.05 | 0 | 0 | 0 | 0 |
| 1 | 24 | [-315, 589] | 56.15 | 0 | 0 | 0 | 0 |
| 1 | 25 | [-615, -353] | 1209.1 | 29 | 24342 | 0 | 0 |
| 1 | 26 | [-179, -344] | 50.35 | 0 | 0 | 0 | 0 |
| 1 | 3 | [-892, 1039] | 10.55 | 0 | 0 | 0 | 0 |
| 1 | 4 | [249, -395] | 64.85 | 0 | 0 | 0 | 0 |
| 1 | 5 | [-587, 1413] | 9.15 | 0 | 0 | 0 | 0 |
| 1 | 6 | [5, -511] | 63.6 | 0 | 0 | 0 | 0 |
| 1 | 7 | [-1274, 635] | 46.75 | 0 | 0 | 0 | 0 |
| 1 | 8 | [-271, -47] | 50.45 | 0 | 0 | 0 | 0 |
| 1 | 9 | [1376, 77] | 21.15 | 0 | 0 | 0 | 0 |
| 3 | 0 | [1338, 375] | 155.15 | 564 | 0 | 0 | 56 |
| 3 | 1 | [1586, -31] | 1758.75 | 1107 | 372 | 0 | 152 |
| 3 | 10 | [1002, -636] | 165.15 | 29 | 24663 | 0 | 11 |
| 3 | 11 | [385.04817584591046, -1533.9973419040257] | 1077.3 | 35 | 0 | 0 | 0 |
| 3 | 12 | [-891, 400] | 69 | 0 | 1267 | 0 | 0 |
| 3 | 13 | [684, 13] | 69.15 | 0 | 0 | 0 | 0 |
| 3 | 14 | [1271, -489] | 1799.95 | 304 | 143800 | 0 | 101 |
| 3 | 15 | [-1039, 751] | 27.95 | 0 | 0 | 0 | 0 |
| 3 | 16 | [430, 1471] | 4.55 | 0 | 0 | 0 | 0 |
| 3 | 17 | [24, 789] | 451.95 | 92 | 17439 | 0 | 0 |
| 3 | 18 | [-838, 1305] | 8.55 | 0 | 0 | 0 | 0 |
| 3 | 19 | [-1475.1, -242.7] | 422.75 | 660 | 31631 | 0 | 131 |
| 3 | 2 | [-433, 845] | 48.35 | 0 | 0 | 0 | 0 |
| 3 | 20 | [119, 1363] | 47.75 | 0 | 0 | 0 | 0 |
| 3 | 21 | [308.1073825503356, 181.9248322147651] | 90.75 | 0 | 1 | 0 | 0 |
| 3 | 22 | [1084.4618831413593, -998.5290905022151] | 1707.6 | 45 | 33230 | 0 | 0 |
| 3 | 23 | [-80, 563] | 131.25 | 8 | 285 | 0 | 0 |
| 3 | 24 | [-315, 589] | 145.15 | 44 | 11511 | 0 | 9 |
| 3 | 25 | [-615, -353] | 1705.95 | 185 | 69625 | 0 | 55 |
| 3 | 26 | [-179, -344] | 1148.05 | 388 | 75148 | 0 | 126 |
| 3 | 3 | [-892, 1039] | 21.65 | 0 | 0 | 0 | 0 |
| 3 | 4 | [249, -395] | 145.55 | 481 | 14255 | 0 | 49 |
| 3 | 5 | [-587, 1413] | 5.6 | 0 | 0 | 0 | 0 |
| 3 | 6 | [5, -511] | 898.5 | 105 | 18026 | 0 | 5 |
| 3 | 7 | [-1274, 635] | 581.95 | 93 | 49871 | 0 | 35 |
| 3 | 8 | [-271, -47] | 52.75 | 0 | 0 | 0 | 0 |
| 3 | 9 | [1376, 77] | 1782.65 | 300 | 79019 | 0 | 107 |

Floor CD9: {"counts": {"harness": 54, "headline": 36}, "changes": 0, "gateWorse": 0, "DMeanFailures": 0}.

| Phút | Tier | Khu | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 | D7late | D7stopped29 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | 32/32 | 0/0 | 0/0 | 1.2/1.2 | 11.036/11.036 | 20.2/20.2 | 41.467/41.467 | 98.033/98.033 | 720.667/720.667 | 0/0 | — | — |
| 15 | 1 | ĐBP | 48/48 | 1.333/1.333 | 0/0 | 5.267/5.267 | 7.566/7.566 | 21.333/21.333 | 38.9/38.9 | 61.767/61.767 | 922/922 | 0/0 | — | — |
| 15 | 1 | Cầu Đất | 48/48 | 0.333/0.333 | 0/0 | 79.6/79.6 | 15.735/15.735 | 24.267/24.267 | 50.233/50.233 | 117.167/117.167 | 724/724 | 0/0 | — | — |
| 15 | 3 | Centre | 32/32 | 0/0 | 0/0 | 2.3/2.3 | 10.885/10.885 | 17.7/17.7 | 32.767/32.767 | 64.133/64.133 | 1170.333/1170.333 | 0/0 | — | — |
| 15 | 3 | ĐBP | 48/48 | 13.333/13.333 | 19.667/19.667 | 715.8/715.8 | 10.81/10.81 | 25.3/25.3 | 46.3/46.3 | 123.567/123.567 | 1877.667/1877.667 | 0.667/0.667 | — | — |
| 15 | 3 | Cầu Đất | 48/48 | 1.333/1.333 | 6.333/6.333 | 104.067/104.067 | 17.18/17.18 | 24.767/24.767 | 46.533/46.533 | 114.367/114.367 | 1076.667/1076.667 | 0/0 | — | — |
| 30 | 1 | Centre | 32/32 | 0/0 | 0/0 | 1.267/1.267 | 10.557/10.557 | 18.267/18.267 | 35.667/35.667 | 98.033/98.033 | 1468.333/1468.333 | 0/0 | 49.556/49.556 | 0/0 |
| 30 | 1 | ĐBP | 48/48 | 2/2 | 0/0 | 8.067/8.067 | 7.078/7.078 | 21.4/21.4 | 39.067/39.067 | 62.233/62.233 | 1814.667/1814.667 | 0/0 | 59.611/59.611 | 0/0 |
| 30 | 1 | Cầu Đất | 48/48 | 1.667/1.667 | 1.333/1.333 | 177.8/177.8 | 16.193/16.193 | 24.867/24.867 | 49.8/49.8 | 129.633/129.633 | 1453.333/1453.333 | 0/0 | 49.5/49.5 | 0/0 |
| 30 | 3 | Centre | 32/32 | 0/0 | 0/0 | 8.067/8.067 | 10.825/10.825 | 17.367/17.367 | 32.067/32.067 | 65.5/65.5 | 2366/2366 | 0/0 | 82.111/82.111 | 0/0 |
| 30 | 3 | ĐBP | 48/48 | 13.667/13.667 | 19.667/19.667 | 775.067/775.067 | 10.405/10.405 | 25/25 | 45.833/45.833 | 123.567/123.567 | 3810.333/3810.333 | 0.667/0.667 | 129.722/129.722 | 0/0 |
| 30 | 3 | Cầu Đất | 48/48 | 2.333/2.333 | 11.667/11.667 | 185.433/185.433 | 16.784/16.784 | 25.7/25.7 | 48.167/48.167 | 124.067/124.067 | 2152.667/2152.667 | 0/0 | 73.722/73.722 | 0/0 |

Trong bảng D means, mỗi ô là BASE/CD9 → AFTER theo thứ tự `trước/sau`. Safety headline: 0.

| So với | Bộ | Cell chung | Scalar tốt hơn | Bằng | Tệ hơn |
| --- | --- | --- | --- | --- | --- |
| live | headline | 36 | 664 | 334 | 10 |
| live | harness | 54 | 124 | 105 | 41 |
| cd8 | headline | 36 | 0 | 1008 | 0 |
| cd8 | harness | 54 | 21 | 249 | 0 |
| cd9 | headline | 36 | 0 | 1008 | 0 |
| cd9 | harness | 54 | 0 | 270 | 0 |

| So với | Tệp raw | Đường dẫn khác | Ngoài walker |
| --- | --- | --- | --- |
| cd9 | matrix-15/t1-s1.json.gz | 1918 | 0 |
| cd9 | matrix-15/t1-s2.json.gz | 1495 | 0 |
| cd9 | matrix-15/t1-s3.json.gz | 1305 | 0 |
| cd9 | matrix-15/t3-s1.json.gz | 3258 | 0 |
| cd9 | matrix-15/t3-s2.json.gz | 3259 | 0 |
| cd9 | matrix-15/t3-s3.json.gz | 2369 | 0 |
| cd9 | matrix-30/t1-s1.json.gz | 4867 | 0 |
| cd9 | matrix-30/t1-s2.json.gz | 4102 | 0 |
| cd9 | matrix-30/t1-s3.json.gz | 3534 | 0 |
| cd9 | matrix-30/t3-s1.json.gz | 9943 | 0 |
| cd9 | matrix-30/t3-s2.json.gz | 9517 | 0 |
| cd9 | matrix-30/t3-s3.json.gz | 8265 | 0 |
| base-repro | matrix-15/t1-s1.json.gz | 1918 | 0 |

Danh sách ĐẦY ĐỦ từng đường dẫn raw khác cùng giá trị trước/sau: `analysis/raw-equality.json.gz`. Chỉ bỏ revision, root, source, sourceHashes, wallS, results[].fleet.ms. Các snapshot pedestrians của observer đọc tư thế riêng của walker đã retire nên được phép khác; không bỏ qua các metric xe hoặc thay observer.

## Tests BASE và final

Focused base: `{"tests": 10, "pass": 2, "fail": 8, "skipped": 0, "todo": 0}`. TAP: `focused/cd12e-base.tap.gz`.

Focused final: `{"tests": 10, "pass": 10, "fail": 0, "skipped": 0, "todo": 0}`. TAP: `focused/cd12e-final.tap.gz`.

Lần toàn suite chạy đồng thời harness có lỗi mới: ["tests/j13b_ai.test.mjs :: 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms"]. Giữ nguyên toàn bộ TAP và comparison ở `tests/e1c-final-all*` và `analysis/test-comparison-concurrent.json`. Chạy lại TOÀN suite một lần khi mô phỏng đã dừng; không sửa test, không đổi ngưỡng, không chỉ chạy riêng test vừa trượt.

| Run | Lần đo | Slice p95 ms | Max ms |
| --- | --- | --- | --- |
| e1c-base-all | 0 | 3.008 | 3.599 |
| e1c-final-all | 0 | 3.163 | 36.778 |
| e1c-final-all | 1 | 3.014 | 34.467 |
| e1c-final-all | 2 | 3.02 | 38.403 |
| e1c-final-all-quiet | 0 | 3.023 | 29.169 |
| e1c-final-all-quiet | 1 | 3.009 | 3.993 |
| e1c-final-all-confirm | 0 | 3.008 | 3.085 |

| Run | Roadprobe exit | Build CPU ms | Build wall ms |
| --- | --- | --- | --- |
| e1c-base-all | 0 | 101.684 | 135.927 |
| e1c-final-all | 0 | 127.089 | 151.319 |
| e1c-final-all-quiet | 1 | 170.109 | 184.03 |
| e1c-final-all-confirm | 0 | 101.867 | 102.527 |

Roadprobe và các đầu vào/test được kiểm byte không đổi: True. Đây là giới hạn CPU của test hiện hữu; kết quả trượt vẫn tính là lỗi mới, không miễn gate.

Toàn suite yên tĩnh đầu tiên: lỗi mới ["tests/net/roadprobe.test.mjs :: ROADS_DT thật: dựng lưới ≤ 150 ms, mọi đỉnh tim đường là road"]. Giữ `analysis/test-comparison-quiet.json`; một lượt toàn suite xác nhận cuối được khai báo trước ở `analysis/confirm-suite-protocol.json`, không đổi nguồn/test/môi trường/ngưỡng và không ghép kết quả từng test giữa các lượt.

Đối chiếu toàn suite cuối: `e1c-base-all` / `e1c-final-all-confirm`.

| Suite | Tests | Pass | Fail | Skipped | TODO |
| --- | --- | --- | --- | --- | --- |
| BASE | 2889 | 2778 | 63 | 42 | 6 |
| Final | 2899 | 2788 | 63 | 42 | 6 |

Tên lỗi mới: []. Tên lỗi kế thừa: 63. Thiếu file BASE: [].

Strict traffic: {"complete": true, "counts": {"tests": 152, "pass": 139, "fail": 0, "cancelled": 0, "skipped": 7, "todo": 6}, "failures": []}.

## CPU tạm thời

Một tiến trình CPU khởi chạy sớm đã bị ngắt trước khi có cặp hoàn chỉnh để chạy suite xác nhận. Giữ log thô ở `progress/interrupted-cpu/`; không có mẫu cặp nào bị loại theo kết quả. Cohort dưới đây bắt đầu lại sau mọi test, theo protocol đã khai báo.

| Tier | Cặp | Pooled Δ % | Median Δ % | Đạt ≤5% |
| --- | --- | --- | --- | --- |
| 1 | 2 | -2.541 | -2.541 | True |
| 2 | 2 | 4.126 | 4.126 | True |

| Tier | Khu | BASE ms/step | AFTER ms/step | Δ trung bình % |
| --- | --- | --- | --- | --- |
| 1 | [-5, 72] | 0.918 | 0.904 | -1.495 |
| 1 | [150, -455] | 0.722 | 0.702 | -2.764 |
| 1 | [260, 450] | 0.666 | 0.642 | -3.649 |
| 2 | [-5, 72] | 1.419 | 1.515 | 6.859 |
| 2 | [150, -455] | 1.173 | 1.217 | 3.797 |
| 2 | [260, 450] | 1.02 | 1.026 | 0.665 |

Giữ đủ mọi cặp AB/BA, update() CPU user+system, quiet-start và protocol ở `e1c/perf/`. Hash CPU có cả tư thế walker nên được phép khác; bằng chứng locality dùng lockstep riêng. Đây là CPU hộp dùng chung, Claude đo lại đủ cặp trên host rảnh trước merge.

## Phạm vi file và bằng chứng

Static: {"pass": true, "protectedUnchanged": true, "courtUnchanged": true, "replanThroughStepUnchanged": true, "knowledgeAppendOnly": true, "rnd": [33, 33], "MathRandom": [1, 1]}.

```
 KNOWLEDGE.md                                   |   9 +
 docs/E1c_REPORT.md                             | 451 +++++++++++++++++++++++++
 js/traffic.js                                  |  75 +++-
 tests/net/traffic_cd12e_fixture.mjs            |  46 +++
 tests/net/traffic_cd12e_integration.test.mjs   |  28 ++
 tests/net/traffic_cd12e_signal_retire.test.mjs |  73 ++++
 tools/qa/cd12e/accept.py                       |  54 +++
 tools/qa/cd12e/census.mjs                      |  55 +++
 tools/qa/cd12e/confirm.py                      |  25 ++
 tools/qa/cd12e/finish.py                       |  56 +++
 tools/qa/cd12e/locks.py                        |  34 ++
 tools/qa/cd12e/lockstep.mjs                    | 124 +++++++
 tools/qa/cd12e/photo_spots.mjs                 |  31 ++
 tools/qa/cd12e/raw_equal.py                    |  46 +++
 tools/qa/cd12e/report.py                       | 175 ++++++++++
 tools/qa/cd12e/resume_suite.py                 |  29 ++
 tools/qa/cd12e/validate.py                     |  46 +++
 17 files changed, 1351 insertions(+), 6 deletions(-)
```

Tổng kích thước các tệp bằng chứng dưới 40 MB, trần 200 MB. Các patch commit giữ/revert ở `pieces/`. Manifest cuối ghi kích thước và SHA-256 từng tệp tại `analysis/package.json`; cả tổng trước nén cũng dưới trần.

## Vị trí chụp cho Claude

Cues riêng tại tâm [-211, 116], TIER 3, seed default; camera [-211, 8.5, 128] nhìn [-211, 4, 116]. Bằng chứng số, không phải ảnh.

| Walker | Since | Give-up | Anchor x,z | Đích dự kiến x,z | Đích thực tế x,z | Dormant lúc |
| --- | --- | --- | --- | --- | --- | --- |
| 254 | 44.75 | 104.75 | [-198.01143268746662, 120.10081743030669] | [-158.8670828792973, 111.87160739966123] | [-158.8670828792973, 111.87160739966123] | 136.95 |
| 181 | 46.15 | 106.15 | [-200.35311447041747, 105.98262676544961] | [-161.20876466224811, 97.75341673480415] | [-175.97894718310803, 100.85851197206769] | 126.95 |
| 190 | 72.75 | 132.75 | [-197.2969505993697, 120.35107569450207] | [-158.15260079120034, 112.1218656638566] | [-158.15260079120034, 112.1218656638566] | 168.45 |

| Run | Walker | Since | Give-up | Anchor x,z | Cạnh | Chiều sau quay | s kết thúc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| target-t1-sdefault.json.gz | 235 | 83.65 | 143.65 | [-221.2062739592595, 124.76197022536599] | 0 | 0 | 51.732 |
| target-t1-sdefault.json.gz | 220 | 100.8 | 160.8 | [-221.28962172448973, 124.82837876136604] | 0 | 0 | 51.827 |
| target-t1-sdefault.json.gz | 1453 | 492.8 | 552.8 | [-221.0604093461163, 124.52704022468819] | 0 | 0 | 51.543 |
| target-t1-sdefault.json.gz | 245 | 498.25 | 558.25 | [-196.97841209488698, 120.76302579510372] | 621 | 1 | 52.742 |
| b8-t1-sdefault.json.gz | 278 | 206.6 | 266.6 | [-225.51809542139554, 111.1823166831009] | 0 | 0 | 53.284 |
| b8-t3-sdefault.json.gz | 375 | 23.8 | 83.8 | [-221.4043167152289, 125.12988626209554] | 0 | 0 | 51.999 |
| b8-t3-sdefault.json.gz | 411 | 46.25 | 106.25 | [-225.5936818482703, 111.26022243358312] | 0 | 0 | 53.374 |
| b8-t3-sdefault.json.gz | 181 | 46.25 | 106.25 | [-200.41380790283233, 105.99538618041679] | 621 | 1 | 52.418 |

Mốc thời gian là trafficNow() của replay, không phải giờ trong ngày của URL game. Trên host lấy since của walker đang xem để chụp since+60 s.

Chụp (-211,116) vào since+60 s của walker chậm; camera theo run, nhìn cùng vỉa hè quay lại tới s kết thúc. Dùng GPU host để kiểm biến mất trong tầm nhìn và chuyển hướng. Hộp này không chụp, không tuyên bố kết quả thị giác.

## Còn lại

Phố Ga 85 s cần host trace; không sửa court. E1b xử lý replan waits riêng trên cùng BASE. ownersTowards-only với cửa sổ khả thi thuộc P0-2/P0-3. Người dormant nằm ngoài lưu thông cho tới lúc BASE tái sinh họ; BASE giữ họ như tượng. Anchor vẫn có thể làm xe nhường tượng, được báo bằng shadow hits.

Nhật ký điều phối cũng giữ ba harness job bị ngắt và chạy tiếp từ nguồn niêm phong; các job hoàn tất không chạy lại. Toàn suite đầu bị ngắt sau 458 file, chỉ hai file chưa chạy được tiếp tục, giữ nguyên mọi kết quả cũ. Các mốc chi tiết ở `progress/interrupted/` và `progress/e1c-final-all-resume.json`.

Các phương án đã loại (bằng chứng prototype đầu bài, không phải gate lần này): {"dormant-risk": {"newOverlaps": [0, 0, 0], "shared": 1, "retirements": [30, 31, 14]}, "exit-without-risk": {"newOverlaps": [0, 0, 19]}, "stroll": {"newOverlaps": [24, 20, 221]}, "yielding-stroll": {"newOverlaps": [11, 28]}, "pace10": {"newOverlaps": [69]}, "pace20": {"newOverlaps": [0, 0, 1654]}}. Nguyên nhân thất bại trước là phản hồi vật lý cộng hỗn loạn, giữ lịch RNG riêng chưa đủ.

Kết luận nghiệm thu được sinh từ `analysis/acceptance.json`; mọi gate phải có bằng chứng hoàn chỉnh.

STATUS: GO
