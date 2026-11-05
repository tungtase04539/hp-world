# E1c — Traffic P0-1, Attempt B (2026-11-05)

Đã bỏ tượng đứng do cửa sổ đèn bất khả thi bằng pose đi lui riêng và anchor giữ mô phỏng BASE. Kết quả do `tools/qa/cd12e/report.py` đọc từ `/work/evidence/`; không có đo ảnh/GPU trong hộp. Runtime chỉ sửa `js/traffic.js`, không đụng replan E1b hoặc court.

## Baseline replay

BASE là root commit 86bcf8544302bb4e72e4f2e1b67277bb0976d86b (bản nhập phẳng của noibo ghim 2d566f62). Replay đối chiếu chính xác với raw CD9, loại đúng provenance/thời gian như `reproduce.py`:

| Raw | Khớp | Số path khác |
|---|---|---|
| matrix-15/t1-s1.json.gz | True | 0 |
| matrix-15/t1-s1.diag.json.gz | True | 0 |
| harness/t1-b13.json.gz | True | 0 |
| harness/t3-b25.json.gz | True | 0 |

`analyze.py baselines` và `compare cd9 base-repro` đã chạy. Snapshot `base-repro` và `e1c-final` được xuất thành `sources/*.json.gz` (manifest + nội dung từng file) để host tái dựng và đo; raw cuối đủ 66 job, không có job lỗi. Bằng chứng nguồn: source manifests, source.patch.gz và SHA trong từng row lockstep. Mốc tiến độ thực tế muộn hơn checkpoint ban đầu; không bỏ gate để bù thời gian.

## Trigger census trên BASE

Bảng dưới gọi chính `stepCrossing` của BASE trên graph thật, với walker chậm ngoài vỉa hè (`walkV=1.1`, `lat01=.75`), từng phía của mỗi arm. Chỉ ghi lần từ chối thực tế có `need > W`. Đây là census hình học, không phải phân bố xuất hiện tự nhiên. Cột “tự nhiên” là số walker/junction/mode được quan sát trong các lượt lockstep (cộng giữa các lượt, không coi audioId giữa các lượt là cùng người).

| Junction | C | W | Nhánh | need min | need max | Ca hình học | Tự nhiên |
|---|---|---|---|---|---|---|---|
| (-541, -470) | 60 | 12 | zebra | 22.182 | 23.409 | 8 | 41 |
| (-541, -470) | 60 | 12 | miệng | 72.07 | 72.765 | 2 | 8 |
| (-211, 116) | 60 | 12 | zebra | 14.136 | 14.864 | 6 | 20 |
| (-211, 116) | 60 | 12 | miệng | 23.955 | 23.955 | 2 | 19 |
| (-71, 1186) | 60 | 12 | zebra | 12.364 | 12.364 | 2 | 0 |
| (-49.969, 82.147) | 60 | 25 | miệng | 31.597 | 51.925 | 8 | 102 |
| (-45.225, -267.26) | 72 | 23 | miệng | 26.273 | 26.273 | 4 | 0 |
| (-33.58, 165.156) | 60 | 25 | miệng | 26.409 | 41.327 | 10 | 77 |
| (85.7, -727.4) | 72 | 23 | zebra | 23.045 | 23.045 | 2 | 0 |
| (85.7, -727.4) | 72 | 23 | miệng | 26.185 | 27.9 | 3 | 0 |
| (326.217, 606.533) | 72 | 23 | miệng | 28.409 | 28.409 | 2 | 0 |
| (357.541, -261.113) | 60 | 20 | miệng | 26.273 | 26.273 | 4 | 0 |
| (410, -45) | 72 | 23 | miệng | 25.136 | 25.136 | 2 | 0 |
| (450, 603) | 60 | 20 | miệng | 24.659 | 108.66 | 10 | 0 |
| (450, 603) | 60 | 30 | miệng | 37.156 | 60.936 | 4 | 0 |

Census có các miệng compound ngoài bảng ước tính của đặc tả. Không gặp signal dùng DEFAULT_PLAN hoặc refusal C=84 trong census graph này; test riêng kiểm DEFAULT_PLAN (raw plan không hợp lệ) và cap cả C=72/C=84. Không diễn giải trường hợp không xuất hiện thành bằng chứng mô phỏng tự nhiên. Chi tiết từng arm/OSM/side: `analysis/census-enumerated.json.gz`; refusal tự nhiên và C/W/need nằm trong từng row `lockstep/*.json.gz`.

## Thiết kế

Chỉ kích hoạt tại hai nhánh `!clear` có đèn: `need = 2*margin/walkV+1` cho miệng, `duration+1` cho zebra; W tính modulo C từ cửa sổ của chính `phase.plan` do signalState trả về. Không cửa sổ thì W=0. Người đứng nguyên pose, v=0 tới khi tuổi từ lần từ chối đầu đạt `min(C,60)`.

Một trường predeclared `retire` chứa anchor `{x,z,h,e,dir,s,inW}`. Hash wmap giữ vị trí/thứ tự anchor, walkerLimit đọc anchor và v=0, tái sinh và sort walkCap cũng dùng anchor. Các agent còn lại nhận cùng phản hồi vật lý và cùng RNG. Giữ lịch RNG đơn thuần trước đây không đủ: xe đã phanh khi người được thả đi; anchor ngăn chính phản hồi đó.

Pose riêng quay lại trên cùng vỉa hè, đi không quá 40 m và dừng trước đầu xa 8 m; tốc độ `min(walkV,a.lim)` giữ nhường người chơi. Mỗi bước kiểm footprint và thân xe ở lưới hmap lân cận với biên `.8+.3*b.v` ở cả hai trục. Gặp nguy cơ hoặc hết đoạn thì dormant: v=0, y=undefined; bỏ vòng vẽ và hash body để tránh audio vô hình/chooseNext. Không bật tùy chọn ẩn sớm ngoài view; `retire.inView` ghi sự kiện ẩn bằng cùng phép thử recovery view.

Không có private RNG, tuyến mới, crossing mới hoặc sửa junctionControl.state. Walker dormant chiếm suất tới khi BASE sẽ recycle nó. Số tham khảo prototype đã bị loại (không dùng nghiệm thu lượt này): {"dormant": [0, 0, 0], "withoutRisk": [0, 0, 19], "stroll": [24, 20, 221], "yield": [11, 28], "pace10": [69], "pace20": [0, 0, 1654]}.

## Lockstep identity và thời gian đứng thấy được

Các lượt dùng HP_TIER giống harness; Centre seed 1–3 dùng bản traffic tạm nối hàm reseed rồi gọi trước createTraffic, camera (CX,8.5,CZ+12) nhìn (CX,4,CZ); bubble dùng default seed và tâm từ plan đóng băng. Người chơi y=100. Mỗi update kiểm thứ tự audioId, các trường chuyển động/lim/holdReason/next/blocker của mọi agent chưa retired, anchor so với BASE, RNG và owners/pedestrians tại mọi nút. Hai lượt đầu là target T3 và Centre T3 s1, đều đạt rồi mới mở phần còn lại.

| Lượt | Tâm | TIER | Seed | Giây | first | BASE max tại đích | Final max tại đích | Retired | Overlap mới/chung | Shadow hits | Ẩn trong view |
|---|---|---|---|---|---|---|---|---|---|---|---|
| centre-t3-s1 | [-5, 72] | 3 | 1 | 900 | null | 853.95 | 60.15 | 33 | 0/0 | 0 | 10 |
| target-t3 | [-211, 116] | 3 | default | 900 | null | 855.2 | 60 | 30 | 0/0 | 0 | 0 |
| b13-t1 | [684, 13] | 1 | default | 900 | null | 0 | 0 | 0 | 0/0 | 0 | 0 |
| b13-t3 | [684, 13] | 3 | default | 900 | null | 0 | 0 | 0 | 0/0 | 0 | 0 |
| b25-t1 | [-615, -353] | 1 | default | 900 | null | 0 | 0 | 4 | 0/0 | 0 | 4 |
| b25-t3 | [-615, -353] | 3 | default | 900 | null | 0 | 0 | 13 | 0/0 | 0 | 9 |
| b8-t1 | [-271, -47] | 1 | default | 900 | null | 693.35 | 60.05 | 1 | 0/0 | 0 | 0 |
| b8-t3 | [-271, -47] | 3 | default | 900 | null | 876.15 | 60.15 | 15 | 0/0 | 0 | 0 |
| centre-t1-s1 | [-5, 72] | 1 | 1 | 900 | null | 0 | 0 | 27 | 0/0 | 0 | 14 |
| centre-t1-s2 | [-5, 72] | 1 | 2 | 900 | null | 0 | 0 | 24 | 0/0 | 0 | 11 |
| centre-t1-s3 | [-5, 72] | 1 | 3 | 900 | null | 0 | 0 | 21 | 0/0 | 0 | 7 |
| centre-t3-s2 | [-5, 72] | 3 | 2 | 900 | null | 889.85 | 60.05 | 31 | 0/0 | 0 | 9 |
| centre-t3-s3 | [-5, 72] | 3 | 3 | 900 | null | 681.95 | 60.05 | 28 | 0/0 | 0 | 7 |
| target-t1 | [-211, 116] | 1 | default | 900 | null | 816.3 | 60 | 7 | 0/0 | 0 | 0 |
| west-t1 | [-541, -470] | 1 | default | 900 | null | 0 | 0 | 16 | 0/0 | 2131 | 0 |
| west-t3 | [-541, -470] | 3 | default | 900 | null | 0 | 0 | 14 | 0/1 | 0 | 0 |

Max=0 ở đích nghĩa là không quan sát thấy standstill ở vùng đó, không phải khẳng định có walker đã chờ. “Visible” ở đây loại dormant, không cắt theo frustum, nên bao gồm cả người ngoài góc nhìn camera. Identity đo mỗi 0.05 s; body overlap lấy mẫu 0.1 s giống prototype. Shadow hits là số mẫu vehicle có kinematicBlocker là anchor; bằng BASE nhường tượng, chỉ báo cáo. Một overlap BASE-shared được đếm riêng, không cộng vào gate mới.

## Retirements, thời gian đứng theo junction và các chờ khác

| Junction | Retirements cộng các lượt | BASE max | Final max |
|---|---|---|---|
| -211.000,116.000 | 39 | 889.85 | 60.15 |
| -33.580,165.156 | 76 | 886.75 | 60.05 |
| -49.969,82.147 | 102 | 888.05 | 746.35 |
| -541.000,-470.000 | 47 | 894.35 | 60.15 |

| Nhóm nguyên nhân chờ >61s còn lại | Episodes cộng các lượt | Max giây |
|---|---|---|
| ownersTowards + signal phase | 19 | 792.75 |
| ownersTowards + unsignalised | 338 | 898.7 |
| unsignalised | 155 | 882.45 |

Mọi episode dài còn lại khớp BASE theo id, junction, start/end, độ dài và toàn histogram nguyên nhân; không có wait bất khả thi dài quá gate. Các row raw giữ từng episode để kiểm lại; chúng không phải dump trạng thái mỗi tick. Bảng max junction có thể gồm chờ khả thi khác loại, không gộp chúng thành trigger E1c.

## Floor: headline, harness và D means

CD9: 0 changed scalars; 0 gateWorse; 0 DMeanFailures. Safety vehicle bằng không. Cùng một cột số dưới đây dùng cho CD9 và final vì mọi scalar bằng nhau.

### Headline — 36 cells

| Phút/TIER/seed/area | Max đứng | Episodes >120 | Cycles | D (CD9 = final) |
|---|---|---|---|---|
| 15/1/1/0 | 40.1 | 0 | 0 | D1=32; D2=0; D3=0; D3s=0.3; D4=9.061; D5mean=22.4; D5p90=50.2; D5max=95.1; D6=670; D8=0 |
| 15/1/1/1 | 64.95 | 0 | 0 | D1=48; D2=3; D3=0; D3s=8.9; D4=7.758; D5mean=21.2; D5p90=39.6; D5max=64; D6=921; D8=0 |
| 15/1/1/2 | 71.2 | 0 | 0 | D1=48; D2=1; D3=0; D3s=75.5; D4=14.223; D5mean=24.9; D5p90=49.6; D5max=135.5; D6=706; D8=0 |
| 15/1/2/0 | 38.95 | 0 | 0 | D1=32; D2=0; D3=0; D3s=1.2; D4=12; D5mean=20.6; D5p90=38.8; D5max=127.8; D6=719; D8=0 |
| 15/1/2/1 | 52.8 | 0 | 0 | D1=48; D2=0; D3=0; D3s=1.4; D4=7.955; D5mean=21.5; D5p90=38.7; D5max=55.5; D6=943; D8=0 |
| 15/1/2/2 | 60.55 | 0 | 0 | D1=48; D2=0; D3=0; D3s=76; D4=19.304; D5mean=27.1; D5p90=63.1; D5max=136.8; D6=700; D8=0 |
| 15/1/3/0 | 41.2 | 0 | 0 | D1=32; D2=0; D3=0; D3s=2.1; D4=12.048; D5mean=17.6; D5p90=35.4; D5max=71.2; D6=773; D8=0 |
| 15/1/3/1 | 66.6 | 0 | 0 | D1=48; D2=1; D3=0; D3s=5.5; D4=6.983; D5mean=21.3; D5p90=38.4; D5max=65.8; D6=902; D8=0 |
| 15/1/3/2 | 58.55 | 0 | 0 | D1=48; D2=0; D3=0; D3s=87.3; D4=13.678; D5mean=20.8; D5p90=38; D5max=79.2; D6=766; D8=0 |
| 15/3/1/0 | 46.8 | 0 | 0 | D1=32; D2=0; D3=0; D3s=2.6; D4=12.955; D5mean=18.3; D5p90=34.8; D5max=71.7; D6=1177; D8=0 |
| 15/3/1/1 | 65.6 | 0 | 0 | D1=48; D2=1; D3=0; D3s=69.9; D4=9.491; D5mean=24.9; D5p90=44.8; D5max=104.5; D6=1950; D8=0 |
| 15/3/1/2 | 55 | 0 | 0 | D1=48; D2=0; D3=5; D3s=101.9; D4=14.6; D5mean=24.4; D5p90=45.4; D5max=106.1; D6=1071; D8=0 |
| 15/3/2/0 | 53.6 | 0 | 0 | D1=32; D2=0; D3=0; D3s=0.9; D4=9.968; D5mean=17.8; D5p90=32.5; D5max=60.4; D6=1206; D8=0 |
| 15/3/2/1 | 64.95 | 0 | 0 | D1=48; D2=3; D3=0; D3s=67.6; D4=10.829; D5mean=25.6; D5p90=47.6; D5max=103; D6=1876; D8=0 |
| 15/3/2/2 | 52.1 | 0 | 0 | D1=48; D2=0; D3=8; D3s=84.2; D4=20.815; D5mean=22.7; D5p90=41.9; D5max=85.2; D6=1085; D8=0 |
| 15/3/3/0 | 45.8 | 0 | 0 | D1=32; D2=0; D3=0; D3s=3.4; D4=9.733; D5mean=17; D5p90=31; D5max=60.3; D6=1128; D8=0 |
| 15/3/3/1 | 148.7 | 16 | 3053 | D1=48; D2=36; D3=59; D3s=2009.9; D4=12.108; D5mean=25.4; D5p90=46.5; D5max=163.2; D6=1807; D8=2 |
| 15/3/3/2 | 74.5 | 0 | 0 | D1=48; D2=4; D3=6; D3s=126.1; D4=16.123; D5mean=27.2; D5p90=52.3; D5max=151.8; D6=1074; D8=0 |
| 30/1/1/0 | 42.5 | 0 | 0 | D1=32; D2=0; D3=0; D3s=0.5; D4=9.152; D5mean=19.4; D5p90=38.8; D5max=95.1; D6=1395; D8=0; D7late=49.167; D7stopped29=0 |
| 30/1/1/1 | 64.95 | 0 | 1 | D1=48; D2=3; D3=0; D3s=13.3; D4=6.893; D5mean=21; D5p90=38.9; D5max=64; D6=1814; D8=0; D7late=60.667; D7stopped29=0 |
| 30/1/1/2 | 71.2 | 0 | 0 | D1=48; D2=1; D3=1; D3s=200.8; D4=15.423; D5mean=25.7; D5p90=51.3; D5max=135.5; D6=1442; D8=0; D7late=51.167; D7stopped29=0 |
| 30/1/2/0 | 38.95 | 0 | 0 | D1=32; D2=0; D3=0; D3s=1.2; D4=10.984; D5mean=17.6; D5p90=32.8; D5max=127.8; D6=1487; D8=0; D7late=51.5; D7stopped29=0 |
| 30/1/2/1 | 52.8 | 0 | 0 | D1=48; D2=0; D3=0; D3s=2.9; D4=6.717; D5mean=21.6; D5p90=39.5; D5max=56.9; D6=1822; D8=0; D7late=56; D7stopped29=0 |
| 30/1/2/2 | 62.9 | 0 | 0 | D1=48; D2=4; D3=1; D3s=165.3; D4=17.997; D5mean=26.1; D5p90=56.7; D5max=136.8; D6=1426; D8=0; D7late=47.167; D7stopped29=0 |
| 30/1/3/0 | 41.2 | 0 | 0 | D1=32; D2=0; D3=0; D3s=2.1; D4=11.536; D5mean=17.8; D5p90=35.4; D5max=71.2; D6=1523; D8=0; D7late=48; D7stopped29=0 |
| 30/1/3/1 | 66.6 | 0 | 0 | D1=48; D2=3; D3=0; D3s=8; D4=7.625; D5mean=21.6; D5p90=38.8; D5max=65.8; D6=1808; D8=0; D7late=62.167; D7stopped29=0 |
| 30/1/3/2 | 58.55 | 0 | 0 | D1=48; D2=0; D3=2; D3s=167.3; D4=15.16; D5mean=22.8; D5p90=41.4; D5max=116.6; D6=1492; D8=0; D7late=50.167; D7stopped29=0 |
| 30/3/1/0 | 47 | 0 | 0 | D1=32; D2=0; D3=0; D3s=8.9; D4=11.333; D5mean=17.3; D5p90=32.6; D5max=71.7; D6=2404; D8=0; D7late=85.167; D7stopped29=0 |
| 30/3/1/1 | 68.5 | 0 | 0 | D1=48; D2=2; D3=0; D3s=133.3; D4=9.522; D5mean=24.6; D5p90=44.8; D5max=104.5; D6=3892; D8=0; D7late=131; D7stopped29=0 |
| 30/3/1/2 | 55 | 0 | 0 | D1=48; D2=0; D3=8; D3s=146.2; D4=15.07; D5mean=25.4; D5p90=48.4; D5max=106.1; D6=2140; D8=0; D7late=73; D7stopped29=0 |
| 30/3/2/0 | 53.6 | 0 | 0 | D1=32; D2=0; D3=0; D3s=5.1; D4=10.949; D5mean=17.5; D5p90=32; D5max=60.6; D6=2409; D8=0; D7late=82.333; D7stopped29=0 |
| 30/3/2/1 | 64.95 | 0 | 0 | D1=48; D2=3; D3=0; D3s=111.5; D4=11.07; D5mean=25.9; D5p90=49.1; D5max=103; D6=3743; D8=0; D7late=123.667; D7stopped29=0 |
| 30/3/2/2 | 68.85 | 0 | 0 | D1=48; D2=1; D3=13; D3s=167.5; D4=19.649; D5mean=24.9; D5p90=47; D5max=114.3; D6=2164; D8=0; D7late=75.5; D7stopped29=0 |
| 30/3/3/0 | 48.8 | 0 | 0 | D1=32; D2=0; D3=0; D3s=10.2; D4=10.192; D5mean=17.3; D5p90=31.6; D5max=64.2; D6=2285; D8=0; D7late=78.833; D7stopped29=0 |
| 30/3/3/1 | 148.7 | 16 | 3053 | D1=48; D2=36; D3=59; D3s=2080.4; D4=10.624; D5mean=24.5; D5p90=43.6; D5max=163.2; D6=3796; D8=2; D7late=134.5; D7stopped29=0 |
| 30/3/3/2 | 80.3 | 0 | 0 | D1=48; D2=6; D3=14; D3s=242.6; D4=15.632; D5mean=26.8; D5p90=49.1; D5max=151.8; D6=2154; D8=0; D7late=72.667; D7stopped29=0 |

### Harness — 54 cells

| TIER/bubble | Tâm | Max đứng | Episodes >120 | Cycles | Safety | Recovered |
|---|---|---|---|---|---|---|
| 1/b0 | [1338, 375] | 145.45 | 265 | 0 | 0 | 55 |
| 1/b1 | [1586, -31] | 1772.75 | 508 | 3024 | 0 | 91 |
| 1/b10 | [1002, -636] | 1332.25 | 123 | 27983 | 0 | 23 |
| 1/b11 | [385.04817584591046, -1533.9973419040257] | 8.45 | 0 | 0 | 0 | 0 |
| 1/b12 | [-891, 400] | 14.15 | 0 | 0 | 0 | 0 |
| 1/b13 | [684, 13] | 49.35 | 0 | 0 | 0 | 0 |
| 1/b14 | [1271, -489] | 1797.15 | 78 | 68662 | 0 | 2 |
| 1/b15 | [-1039, 751] | 15.25 | 0 | 0 | 0 | 0 |
| 1/b16 | [430, 1471] | 8.1 | 0 | 0 | 0 | 0 |
| 1/b17 | [24, 789] | 581.55 | 48 | 0 | 0 | 0 |
| 1/b18 | [-838, 1305] | 6.9 | 0 | 0 | 0 | 0 |
| 1/b19 | [-1475.1, -242.7] | 12.85 | 0 | 0 | 0 | 0 |
| 1/b2 | [-433, 845] | 19.45 | 0 | 0 | 0 | 0 |
| 1/b20 | [119, 1363] | 39.25 | 0 | 0 | 0 | 0 |
| 1/b21 | [308.1073825503356, 181.9248322147651] | 90.8 | 0 | 0 | 0 | 0 |
| 1/b22 | [1084.4618831413593, -998.5290905022151] | 1763.75 | 28 | 35557 | 0 | 0 |
| 1/b23 | [-80, 563] | 75.05 | 0 | 0 | 0 | 0 |
| 1/b24 | [-315, 589] | 56.15 | 0 | 0 | 0 | 0 |
| 1/b25 | [-615, -353] | 1209.1 | 29 | 24342 | 0 | 0 |
| 1/b26 | [-179, -344] | 50.35 | 0 | 0 | 0 | 0 |
| 1/b3 | [-892, 1039] | 10.55 | 0 | 0 | 0 | 0 |
| 1/b4 | [249, -395] | 64.85 | 0 | 0 | 0 | 0 |
| 1/b5 | [-587, 1413] | 9.15 | 0 | 0 | 0 | 0 |
| 1/b6 | [5, -511] | 63.6 | 0 | 0 | 0 | 0 |
| 1/b7 | [-1274, 635] | 46.75 | 0 | 0 | 0 | 0 |
| 1/b8 | [-271, -47] | 50.45 | 0 | 0 | 0 | 0 |
| 1/b9 | [1376, 77] | 21.15 | 0 | 0 | 0 | 0 |
| 3/b0 | [1338, 375] | 155.15 | 564 | 0 | 0 | 56 |
| 3/b1 | [1586, -31] | 1758.75 | 1107 | 372 | 0 | 152 |
| 3/b10 | [1002, -636] | 165.15 | 29 | 24663 | 0 | 11 |
| 3/b11 | [385.04817584591046, -1533.9973419040257] | 1077.3 | 35 | 0 | 0 | 0 |
| 3/b12 | [-891, 400] | 69 | 0 | 1267 | 0 | 0 |
| 3/b13 | [684, 13] | 69.15 | 0 | 0 | 0 | 0 |
| 3/b14 | [1271, -489] | 1799.95 | 304 | 143800 | 0 | 101 |
| 3/b15 | [-1039, 751] | 27.95 | 0 | 0 | 0 | 0 |
| 3/b16 | [430, 1471] | 4.55 | 0 | 0 | 0 | 0 |
| 3/b17 | [24, 789] | 451.95 | 92 | 17439 | 0 | 0 |
| 3/b18 | [-838, 1305] | 8.55 | 0 | 0 | 0 | 0 |
| 3/b19 | [-1475.1, -242.7] | 422.75 | 660 | 31631 | 0 | 131 |
| 3/b2 | [-433, 845] | 48.35 | 0 | 0 | 0 | 0 |
| 3/b20 | [119, 1363] | 47.75 | 0 | 0 | 0 | 0 |
| 3/b21 | [308.1073825503356, 181.9248322147651] | 90.75 | 0 | 1 | 0 | 0 |
| 3/b22 | [1084.4618831413593, -998.5290905022151] | 1707.6 | 45 | 33230 | 0 | 0 |
| 3/b23 | [-80, 563] | 131.25 | 8 | 285 | 0 | 0 |
| 3/b24 | [-315, 589] | 145.15 | 44 | 11511 | 0 | 9 |
| 3/b25 | [-615, -353] | 1705.95 | 185 | 69625 | 0 | 55 |
| 3/b26 | [-179, -344] | 1148.05 | 388 | 75148 | 0 | 126 |
| 3/b3 | [-892, 1039] | 21.65 | 0 | 0 | 0 | 0 |
| 3/b4 | [249, -395] | 145.55 | 481 | 14255 | 0 | 49 |
| 3/b5 | [-587, 1413] | 5.6 | 0 | 0 | 0 | 0 |
| 3/b6 | [5, -511] | 898.5 | 105 | 18026 | 0 | 5 |
| 3/b7 | [-1274, 635] | 581.95 | 93 | 49871 | 0 | 35 |
| 3/b8 | [-271, -47] | 52.75 | 0 | 0 | 0 | 0 |
| 3/b9 | [1376, 77] | 1782.65 | 300 | 79019 | 0 | 107 |

### D means trên đủ ba seed

| Phút/TIER/area | D mean CD9 = final | Gate |
|---|---|---|
| 15/1/0 | D1=32; D2=0; D3=0; D3s=1.2; D4=11.036; D5mean=20.2; D5p90=41.467; D5max=98.033; D6=720.667; D8=0 | True |
| 15/1/1 | D1=48; D2=1.333; D3=0; D3s=5.267; D4=7.566; D5mean=21.333; D5p90=38.9; D5max=61.767; D6=922; D8=0 | True |
| 15/1/2 | D1=48; D2=0.333; D3=0; D3s=79.6; D4=15.735; D5mean=24.267; D5p90=50.233; D5max=117.167; D6=724; D8=0 | True |
| 15/3/0 | D1=32; D2=0; D3=0; D3s=2.3; D4=10.885; D5mean=17.7; D5p90=32.767; D5max=64.133; D6=1170.333; D8=0 | True |
| 15/3/1 | D1=48; D2=13.333; D3=19.667; D3s=715.8; D4=10.81; D5mean=25.3; D5p90=46.3; D5max=123.567; D6=1877.667; D8=0.667 | True |
| 15/3/2 | D1=48; D2=1.333; D3=6.333; D3s=104.067; D4=17.18; D5mean=24.767; D5p90=46.533; D5max=114.367; D6=1076.667; D8=0 | True |
| 30/1/0 | D1=32; D2=0; D3=0; D3s=1.267; D4=10.557; D5mean=18.267; D5p90=35.667; D5max=98.033; D6=1468.333; D8=0; D7late=49.556; D7stopped29=0 | True |
| 30/1/1 | D1=48; D2=2; D3=0; D3s=8.067; D4=7.078; D5mean=21.4; D5p90=39.067; D5max=62.233; D6=1814.667; D8=0; D7late=59.611; D7stopped29=0 | True |
| 30/1/2 | D1=48; D2=1.667; D3=1.333; D3s=177.8; D4=16.193; D5mean=24.867; D5p90=49.8; D5max=129.633; D6=1453.333; D8=0; D7late=49.5; D7stopped29=0 | True |
| 30/3/0 | D1=32; D2=0; D3=0; D3s=8.067; D4=10.825; D5mean=17.367; D5p90=32.067; D5max=65.5; D6=2366; D8=0; D7late=82.111; D7stopped29=0 | True |
| 30/3/1 | D1=48; D2=13.667; D3=19.667; D3s=775.067; D4=10.405; D5mean=25; D5p90=45.833; D5max=123.567; D6=3810.333; D8=0.667; D7late=129.722; D7stopped29=0 | True |
| 30/3/2 | D1=48; D2=2.333; D3=11.667; D3s=185.433; D4=16.784; D5mean=25.7; D5p90=48.167; D5max=124.067; D6=2152.667; D8=0; D7late=73.722; D7stopped29=0 | True |

### Better/equal/worse so với live, CD8, CD9

Đếm scalar theo đúng tập trường của comparator, hướng tốt của D6/D7late là tăng; các trường còn lại giảm. Gate hồi quy của lượt này ghim ở CD9; các ô kém live là tồn tại kế thừa.

| Mốc | Nhóm | Better | Equal | Worse | Gate worse lịch sử |
|---|---|---|---|---|---|
| live | headline | 664 | 334 | 10 | 3 |
| live | harness | 124 | 105 | 41 | 14 |
| cd8 | headline | 0 | 1008 | 0 | 0 |
| cd8 | harness | 21 | 249 | 0 | 0 |
| cd9 | headline | 0 | 1008 | 0 | 0 |
| cd9 | harness | 0 | 270 | 0 | 0 |

### Raw equality

Đối chiếu 82 file (job chính và sidecar diagnostic, gồm đối chứng base-repro), 55750 path khác, 0 path ngoài walker. Chỉ loại revision, root, source, sourceHashes, wallS, results[].fleet.ms. Mọi path khác thuộc `junctionDetail.snapshots[].pedestrians[]`: walker đã quay lại/ẩn nên x,z,s,dir,side,next,v,lat có thể khác; chúng vẫn là agent trong snapshot chẩn đoán dù NPC4 không vẽ. `analysis/raw-differences.jsonl.gz` liệt kê **mọi path với before/after**, không chỉ vài ví dụ. `analysis/raw-comparison.json.gz` chứa từng job/file và SHA.

| Path chuẩn hoá chỉ số | Số khác |
|---|---|
| .results[].junctionDetail.snapshots[].pedestrians[].dir | 8046 |
| .results[].junctionDetail.snapshots[].pedestrians[].lat | 8046 |
| .results[].junctionDetail.snapshots[].pedestrians[].next | 8046 |
| .results[].junctionDetail.snapshots[].pedestrians[].s | 8046 |
| .results[].junctionDetail.snapshots[].pedestrians[].side | 8046 |
| .results[].junctionDetail.snapshots[].pedestrians[].v | 138 |
| .results[].junctionDetail.snapshots[].pedestrians[].x | 7726 |
| .results[].junctionDetail.snapshots[].pedestrians[].z | 7656 |

## Tests BASE so với final

| Bộ | Tests | Pass | Fail | Skip | TODO |
|---|---|---|---|---|---|
| focused BASE | 13 | 3 | 10 | 0 | 0 |
| focused final | 13 | 13 | 0 | 0 | 0 |
| whole BASE | 2889 | 2778 | 63 | 42 | 6 |
| whole final | 2902 | 2791 | 63 | 42 | 6 |
| strict final | 155 | 142 | 0 | 7 | 6 |

Cả integration và signal test thất bại bằng assertion trên BASE, không lỗi import. TAP: `focused/focused-base.tap.gz`, `focused/focused-final.tap.gz`. Integration chạy dưới giới hạn wall với default seed/TIER3; kiểm max đứng, có retirement và y non-finite của dormant. Signal suite kiểm ba zebra arm bằng geometry, mouth, feasible first tick, owners-only, shadow, vòng wrap, fallback plan, cap và footprint/player limit. Các test traffic cũ giữ nguyên; shape/court/walk-idle đều đạt.

Whole suite đầu chạy cùng harness có 1 lỗi mới: tests/j13b_ai.test.mjs :: 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms. Không đổi test hoặc miễn ngưỡng: giữ toàn bộ ở `suite-first-attempt/`, chạy lại **cả suite** khi yên. Final 0 lỗi mới; 63 lỗi kế thừa; thiếu file BASE 0.

## CPU tạm thời

| TIER | Pairs | Mean pooled Δ% | Median pooled Δ% | Ratios từng cặp | Gate ≤5% |
|---|---|---|---|---|---|
| 1 | 2 | 3.654 | 3.654 | 0.995, 1.078 | True |
| 2 | 2 | -0.001 | -0.001 | 0.973, 1.027 | True |

| TIER | Tâm | Before ms/step | After ms/step | Mean Δ% |
|---|---|---|---|---|
| 1 | [-5, 72] | 0.948 | 0.999 | 5.587 |
| 1 | [150, -455] | 0.7 | 0.684 | -2.341 |
| 1 | [260, 450] | 0.62 | 0.667 | 7.579 |
| 2 | [-5, 72] | 1.368 | 1.393 | 1.803 |
| 2 | [150, -455] | 1.199 | 1.176 | -1.822 |
| 2 | [260, 450] | 1 | 0.996 | -0.28 |

Chạy protocol CD10 nguyên bản, HP_TIER 1/2, seed 1, AB/BA kề nhau; mỗi lần 48000 bước/tâm. Mọi cặp hoàn chỉnh được giữ. Đã ngắt CPU để giải quyết lỗi whole-suite; giữ các side đã hoàn tất, chỉ chạy tiếp side cuối bị ngắt sau suite. `e1c/perf-interrupted-before-suite/` giữ cả log dở; `e1c/perf/` là đầy đủ cohort, không chọn lại cặp theo ratio. Hash CPU gộp walker nên thay đổi là dự kiến; chứng minh agent khác dùng lockstep. Đây là CPU mô phỏng Node tạm thời, Claude cần 4/4 cặp trên host yên; không kết luận FPS/GPU.

## Phạm vi file và bằng chứng

| Kiểm | Đạt |
|---|---|
| allowedPaths | True |
| rndCalls | True |
| mathRandom | True |
| notebookAppendOnly | True |
| unchanged:function courtWait( | True |
| unchanged:if (a.type==='walk' && stepCrossing(a,dt)) return; | True |
| protectedIdentical | True |
| runtimeHunks | True |

`analysis/static.json` ghi từng hunk theo dòng BASE; courtWait và toàn đoạn giữa đầu stepAgent đến writeInstances giữ byte. Mỗi commit/revert có format-patch gzip riêng trong `pieces/`; không rewrite history. Dữ liệu đo đều nằm trong evidence, raw cells gzip, không dump per-tick. `analysis/package.json` ghi dung lượng và inventory cuối.

## Điểm chụp cho Claude

Chụp quanh [-211, 116] với walker chậm ngoài vỉa hè, trước và sau lần từ chối đầu +60 giây. Bảng sau là vị trí dựng từ graph và chính fixture refusal, không phải ảnh hay lịch spawn trên host; gặp xe/footprint có thể ẩn trước điểm cuối.

| Arm OSM / dir / side | Nhánh | Đứng trước quay lại | Điểm cuối hình học ≤40m |
|---|---|---|---|
| 37859174 / 1 / -1 | zebra | [-225.52, 111.14] | [-264.74, 119.02] |
| 37859174 / 1 / 1 | zebra | [-222.52, 126.09] | [-261.74, 133.97] |
| 37859174 / 1 / 1 | miệng | [-221.88, 125.96] | [-261.09, 133.84] |
| 633704430 / 1 / -1 | zebra | [-215.89, 130.67] | [-208.15, 170.14] |
| 633704430 / 1 / 1 | zebra | [-201.64, 128.3] | [-193.97, 167.33] |
| 1414670492 / 0 / -1 | zebra | [-197.26, 120.9] | [-158.12, 112.67] |
| 1414670492 / 0 / -1 | miệng | [-197.08, 120.86] | [-157.93, 112.64] |
| 1414670492 / 0 / 1 | zebra | [-200.4, 105.98] | [-161.25, 97.75] |

## Còn lại

Phố Ga 85 s cần host trace, không sửa court. E1b xử lý replan waits. Các chờ chỉ ownersTowards với cửa sổ khả thi thuộc P0-2/P0-3. Dormant tiếp tục ở ngoài lưu thông tới khi BASE recycle; BASE vốn giữ họ như tượng. Không thử lại stroll/pacing/crossing vì phản hồi vật lý từng phá floor. Host còn chụp trước/sau và xác nhận CPU 4/4; phép thử chức năng, floor và CPU tạm trong phạm vi hộp đã hoàn tất.

STATUS: GO
