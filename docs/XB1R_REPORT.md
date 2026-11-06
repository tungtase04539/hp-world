# XB1R — miễn trần family cho ô nhà ống nhỏ (06/11/2026)

Kết quả: 91 ô vượt trần → 91 ô miễn, 0 ô ngoài diện miễn. Hard failures của runner: 1 → 0. CITYX tổng thể G1/G2 = 0/0; scope ô miễn G1/G2/W1/W2/W2SS = 0/0/0/1/1 → 0/0/0/0/0. Core giữ nguyên byte; 1 hàng CITYX đổi k/sig/forced.

Baseline trong hộp là archive root `12e3b0db4df22f8e1889f9db55e6842da836dc67`, gắn tag local `noibo`; không giả lập lịch sử host. CSV được kiểm SHA-256 `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`. Có 44,056 core records và 53,021 CITYX records, 104 committed cells. Toàn bộ số đo và bảng dưới được sinh bằng `node /work/evidence/xb1r/analyse.mjs`, `compare_tests.mjs` và `write_report.mjs` từ raw outputs; không ghim số lượng vào tests.

## Policy và phạm vi

`content/gfx/cell_mix.json` là nguồn trần: n ≥ 60, family share > 0.85; countBy=family, cả ba generation tube là một family. S = family tube và khớp `e6_tube` trên area/width đo; đọc predicate theo id lúc load, thiếu rule ném lỗi. Miễn chỉ khi family vượt trần là tube và smallCount/n > maxShare; không đổi typing. 72 ô miễn còn non-S tubes: 213 lượt thành viên (201 id khác nhau, nhà ở biên được tính mỗi ô), theo rule fallback: 159, rb_old: 10, rb_tube: 44. Small share thấp nhất là 86.206897%. Danh sách id/src/rule/area/width theo ô nằm trong `final/report.json → sets.cityx.cellMix.cells[].nonSmall` và `analysis.json`.

`prepare()` gắn strictNeighbour=true cho S có kit, src khác rb, độc lập cell (50,305 strict trong CITYX); trường vắng ở các nhà còn lại. Core RB giữ nhánh pass 2 nguyên bản và không dựng wide. Khi có strict, wide dùng lưới 60 m, đối xứng, mọi street. W1 cấm cùng kit + tuple keys trong 60 m (bắt buộc, guard k=10.000). W2 thử thêm tối đa kit.neighbour.tries draw sau draw đã rõ sig/W1; chỉ draw rõ được chọn, giữ minimum distance lớn nhất khi hết budget, hoà chọn k thấp. G1/G2 giữ nguyên. Scope gồm 51,835 nhà được liệt kê trong các ô miễn; đếm cặp một lần khi ít nhất một đầu trong scope. Hard waivedNeighbour = G1 + G2 + W1 + W2SS = 0; W2 khác chỉ báo. XB8b1/XB8c/R1 thừa hưởng qua prepare + assign với halo 60 m, không có policy riêng.

Hai cách đọc chặt hơn, chỉ để minh bạch: mọi building trong ô là S → 0 ô; mọi tube trong ô là S → 19 ô. Đây không phải định nghĩa miễn được áp dụng. Not-waived: không có.

## Từng ô vượt trần: trước → sau

Các family/share không đổi; chỉ policy và assignment đổi. Audit base áp dụng cùng cờ strict của policy mới lên assignment base để so công bằng. Audit theo scope từng ô, gồm cặp có đầu kia ngoài ô. Thứ tự audit: G1/G2/W1/W2/W2SS. Không cộng các hàng để suy tổng vì nhà ở biên và cặp xuyên ô được liệt kê ở nhiều ô.

| Cell | n | Top family | Top share | S share | Non-S tube: số (rules) | Miễn | Audit base → final |
|---|---:|---|---:|---:|---|:---:|---|
| -1,3 | 590 | tube | 99.322034% | 99.322034% | 0 | Y | 0/0/0/1/1 → 0/0/0/0/0 |
| -1,4 | 1050 | tube | 97.619048% | 97.523810% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -1,5 | 669 | tube | 94.020927% | 93.423019% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -1,6 | 466 | tube | 93.991416% | 93.133047% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -2,3 | 631 | tube | 98.098257% | 97.622821% | 3 (fallback:1, rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -2,4 | 827 | tube | 97.218863% | 96.977025% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -2,5 | 708 | tube | 92.655367% | 92.514124% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -2,6 | 468 | tube | 93.589744% | 93.162393% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -3,2 | 628 | tube | 98.566879% | 97.929936% | 4 (rb_tube:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -3,3 | 873 | tube | 93.585338% | 93.241695% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -3,4 | 908 | tube | 94.603524% | 94.603524% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -3,5 | 702 | tube | 94.444444% | 94.301994% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -3,6 | 397 | tube | 92.443325% | 92.191436% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,-1 | 438 | tube | 98.173516% | 96.803653% | 6 (rb_tube:6) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,0 | 372 | tube | 98.924731% | 98.387097% | 2 (rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,1 | 729 | tube | 97.530864% | 95.610425% | 14 (fallback:2, rb_old:3, rb_tube:9) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,2 | 900 | tube | 97.444444% | 96.666667% | 7 (fallback:6, rb_tube:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,3 | 929 | tube | 97.416577% | 96.878364% | 5 (fallback:5) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,4 | 641 | tube | 93.291732% | 92.979719% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -4,5 | 145 | tube | 86.896552% | 86.206897% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,-1 | 570 | tube | 94.035088% | 93.508772% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,-2 | 200 | tube | 91.500000% | 91.000000% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,0 | 509 | tube | 95.481336% | 95.284872% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,1 | 550 | tube | 94.727273% | 94.363636% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,2 | 540 | tube | 95.740741% | 95.370370% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,3 | 543 | tube | 91.896869% | 91.160221% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,4 | 203 | tube | 94.088670% | 93.596059% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,5 | 603 | tube | 92.868988% | 92.868988% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| -5,6 | 435 | tube | 90.804598% | 90.114943% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 0,3 | 602 | tube | 99.335548% | 98.837209% | 3 (rb_old:1, rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 0,4 | 1007 | tube | 99.006951% | 99.006951% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 0,5 | 570 | tube | 95.789474% | 95.789474% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 0,6 | 251 | tube | 90.836653% | 90.438247% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 1,3 | 711 | tube | 98.874824% | 97.187060% | 12 (rb_old:4, rb_tube:8) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 1,4 | 752 | tube | 95.212766% | 94.813830% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 1,5 | 473 | tube | 91.120507% | 90.274841% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 1,6 | 572 | tube | 91.433566% | 91.433566% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 2,2 | 80 | tube | 91.250000% | 90.000000% | 1 (rb_old:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 2,3 | 646 | tube | 95.665635% | 94.582043% | 7 (fallback:5, rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 2,4 | 361 | tube | 87.811634% | 86.703601% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 2,5 | 471 | tube | 88.959660% | 88.110403% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 2,6 | 626 | tube | 91.373802% | 90.575080% | 5 (fallback:5) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,-1 | 272 | tube | 95.588235% | 94.852941% | 2 (rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,-2 | 706 | tube | 96.742210% | 96.033994% | 5 (fallback:1, rb_tube:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,1 | 794 | tube | 98.992443% | 98.614610% | 3 (rb_old:1, rb_tube:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,2 | 425 | tube | 94.588235% | 94.352941% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,3 | 641 | tube | 94.383775% | 93.759750% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,4 | 487 | tube | 92.197125% | 91.581109% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,5 | 537 | tube | 87.523277% | 86.592179% | 5 (fallback:5) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 3,6 | 352 | tube | 93.181818% | 92.045455% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,-1 | 845 | tube | 95.976331% | 95.857988% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,-2 | 809 | tube | 97.775031% | 97.404203% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,1 | 768 | tube | 97.526042% | 97.395833% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,2 | 950 | tube | 97.789474% | 97.368421% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,3 | 820 | tube | 97.073171% | 96.951220% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,4 | 509 | tube | 89.587426% | 89.587426% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,5 | 644 | tube | 91.459627% | 91.459627% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 4,6 | 706 | tube | 93.626062% | 93.342776% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,-1 | 749 | tube | 95.060080% | 94.526035% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,-2 | 513 | tube | 95.126706% | 94.346979% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,0 | 720 | tube | 99.027778% | 98.888889% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,1 | 505 | tube | 92.871287% | 92.871287% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,3 | 461 | tube | 96.312364% | 96.095445% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,4 | 726 | tube | 94.490358% | 94.352617% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,5 | 615 | tube | 93.658537% | 93.658537% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 5,6 | 836 | tube | 96.411483% | 96.411483% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,-1 | 652 | tube | 95.092025% | 94.478528% | 4 (fallback:4) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,-2 | 411 | tube | 88.321168% | 88.321168% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,0 | 477 | tube | 98.951782% | 98.951782% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,1 | 77 | tube | 96.103896% | 96.103896% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,4 | 329 | tube | 88.753799% | 88.145897% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,5 | 613 | tube | 96.411093% | 96.084829% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 6,6 | 706 | tube | 94.759207% | 94.050992% | 5 (fallback:5) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,-1 | 647 | tube | 91.499227% | 91.190108% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,-2 | 471 | tube | 89.808917% | 89.596603% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,0 | 841 | tube | 97.740785% | 97.502973% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,1 | 679 | tube | 98.232695% | 98.232695% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,2 | 504 | tube | 94.642857% | 94.047619% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,3 | 431 | tube | 93.271462% | 93.271462% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,4 | 369 | tube | 91.598916% | 91.056911% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,5 | 694 | tube | 97.262248% | 97.262248% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 7,6 | 937 | tube | 97.331910% | 97.118463% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,-1 | 618 | tube | 94.336570% | 93.851133% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,-2 | 482 | tube | 93.775934% | 93.153527% | 3 (fallback:3) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,0 | 725 | tube | 98.482759% | 98.344828% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,1 | 882 | tube | 97.392290% | 97.392290% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,2 | 488 | tube | 95.491803% | 95.081967% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,3 | 823 | tube | 98.177400% | 97.934386% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,4 | 683 | tube | 97.510981% | 97.218155% | 2 (fallback:2) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,5 | 337 | tube | 94.362018% | 94.065282% | 1 (fallback:1) | Y | 0/0/0/0/0 → 0/0/0/0/0 |
| 8,6 | 588 | tube | 95.408163% | 95.408163% | 0 | Y | 0/0/0/0/0 → 0/0/0/0/0 |

## Assignment, identity và determinism

Hard failures base: `cityx:cellOver85`; final: `(none)`. `coverage.cellOver85` giữ schema cũ và chỉ chứa not-waived; full cellMix nằm ngoài coverage. Không chạy/sửa report.mjs; docs/XB1_REPORT.md giữ lịch sử.

SHA-256 dưới là bytes JSON sau gunzip; script cũng assert toàn bộ gzip byte-identical giữa final/final2/final_t2 và core base/final. Gzip core SHA: `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957`; gzip CITYX final SHA: `04ed65e8def56df4b957e5bad0cd019468e6e6ffcb70c1531ce01965e0aa0412`.

| Run | types_core SHA-256 | types_cityx SHA-256 |
|---|---|---|
| base | `1a6000ac0d27ed536028e3848f24782ffba6bb071c99b1bcd9264fd79e739a0c` | `6d31f2782f5289002602a523e33e6c385b5a957ed31f1e88effd90a9f2c459a6` |
| final | `1a6000ac0d27ed536028e3848f24782ffba6bb071c99b1bcd9264fd79e739a0c` | `e0a844644352f6124fa5b19942ed8ec78e772e2c7cfc87b3147fcb37da68c91e` |
| final2 | `1a6000ac0d27ed536028e3848f24782ffba6bb071c99b1bcd9264fd79e739a0c` | `e0a844644352f6124fa5b19942ed8ec78e772e2c7cfc87b3147fcb37da68c91e` |
| final_t2 | `1a6000ac0d27ed536028e3848f24782ffba6bb071c99b1bcd9264fd79e739a0c` | `e0a844644352f6124fa5b19942ed8ec78e772e2c7cfc87b3147fcb37da68c91e` |

CITYX thay đổi 1 hàng (so k/sig/forced, mọi family/kit/rule giữ nguyên): W2=1. Bảng chứa tối đa 50 id đầu, thứ tự id; full nguyên nhân và cặp kích hoạt ở analysis.json. Nguyên nhân được đối chiếu draw base với các nhà id trước trong assignment final: W1, W2, hoặc cascade từ G1/G2.

| ID | src / typing rule | Lý do | k base → final | sig base → final | forced base → final |
|---|---|---|---|---|---|
| rb:57567:-3665:15588 | band / rb_tube | W2 | 0 → 1 | tube_90s:dk93ee → tube_90s:3lo3pd | false → true |

Soft audit mọi family trong cùng scope (không yêu cầu strict): 1,161,561 cặp front ≤60 m trên mọi street, identical tuple 0 → 0, identical sig 0 → 0; adjacentBelowMin 2 → 1. Các cặp ngoài strict không thuộc W2/waiver gate. Cặp soft còn lại: 51314a12-6c5b-45ae-97aa-1d99d9cf04c1 + bf8c6f79-ad5b-4efe-936d-b803b30bcafc (collective_old, distance 2, strict=false).

## Tests và thời gian

Tất cả lệnh test dùng Node built-ins với preload hiện có; không cài dependency. Không đọc attachment trong test khi thiếu XB1_CSV.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb1_*.test.mjs tests/gfx_xb1r_cellmix.test.mjs
XB1_CSV=/work/attach/J9F-in/ov_cityx.csv node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb1_*.test.mjs tests/gfx_xb1r_cellmix.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

| Suite | Tests | Pass | Fail | Skip | Exit | Wall s |
|---|---:|---:|---:|---:|---:|---:|
| base | 2162 | 2103 | 19 | 40 | 1 | 557.250 |
| final | 2171 | 2112 | 19 | 40 | 1 | 756.715 |
| target | 49 | 47 | 0 | 2 | 0 | 170.747 |
| target_current | 49 | 47 | 0 | 2 | 0 | 139.407 |
| target_cityx | 49 | 49 | 0 | 0 | 0 | 268.176 |

Row target là lượt đầu không CSV; target_current là replay sau nhánh giữ nguyên core. Thời gian target_current lấy từ duration_ms của Node test runner.

So theo tên (đa tập, bỏ thời gian): 0 lỗi mới; 0 tên mất; 0 lỗi nền được sửa; 9 test mới. Chi tiết mọi tên ở test_comparison.json. Không chuyển skip thành pass. Không có lỗi mới.

Các lỗi nền (đều giữ nguyên, không sửa ngoài scope):

- tests/a12_n2_split.test.mjs
- tests/a13_2d.test.mjs
- tests/a16a_facade.test.mjs
- resize uses premultiplied alpha and dilation does not grow cutout coverage
- tests/a4_cde_art.test.mjs
- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- all shipped VI/EN keys and text are complete and intact
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- X0a all static shader targets exist
- tests/gfx_xb4a_tex.test.mjs
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- tests/ui3_brand.test.mjs

Test mới trên base: 8 fail / 1 pass; trên final: 9 pass / 0 fail. Dòng lỗi base nguyên văn (tests_new_base.txt):

```text
✖ XB1R smallHouse uses the named E6 rule and measured boundaries (9.949992ms)
✖ XB1R cell mix waives only a small-house share above the family cap (2.908705ms)
✖ XB1R prepare marks small kitted non-core records without cell context (13.326343ms)
✖ XB1R wide radius is symmetric across streets and absent without strict houses (35.365273ms)
✖ XB1R facing rows obey mandatory identity and adjacent distance, with deterministic sharding (27.381255ms)
✖ XB1R W1 rejects equal visible keys across streets despite distinct signatures (6.414366ms)
✖ XB1R W2 bounded best effort keeps maximal minimum distance and lower-k ties (4.414238ms)
✖ XB1R mandatory W1 exhausts rather than keeping an identical house (4.194198ms)
```

Base lỗi module mới ở cellmix, thiếu strictNeighbour/wide; các assertion thuật toán trực tiếp cũng fail: W1 `assert.ok(visualDistance(kit,p,q)>0)`, W2 `0 !== 1`, exhaustion `Missing expected exception`. Fixture RB là kiểm hồi quy và pass trên cả hai. Fixture được tính đúng một lần bằng `node /work/evidence/xb1r/generate_fixture.mjs`, import signature/prepare từ /work/base; chỉ lưu JSON kết quả, không vendor thuật toán. Hash và byte count ở fixture_meta.json.

Các lượt runner dùng cùng lệnh (final_t2 thêm --threads 2):

```sh
node tools/gfx/type_buildings.mjs --core --cityx /work/attach/J9F-in/ov_cityx.csv --out /work/evidence/xb1r/<base|final|final2|final_t2>
```

| Run | Exit | Wall s |
|---|---:|---:|
| base | 1 | 51.860 |
| final | 0 | 105.343 |
| final2 | 0 | 76.221 |
| final_t2 | 0 | 86.187 |

Đây là thời gian hoàn thành công việc Node trong hộp, có tranh chấp CPU; không suy FPS hay GPU. Một attempt chạy nhiều kiểm chứng cùng lúc đã chạm trần RAM 5 GiB: analyse exit 137, CITYX-targeted gate child bị SIGKILL (memory.events oom_kill=2). Log giữ trong attempts/ và analysis_oom_attempt.txt; đã chạy lại các lượt nặng tuần tự, không tính attempt đó là pass.

## Phạm vi, tự kiểm và bàn giao

Chỉ sửa/tạo tệp allowlist; KNOWLEDGE.md chỉ nối EOF. Policy không đổi type_rules hoặc kit data; assignPass1, sample, variantOf, signature, visualDistance và gate giữ nguyên. Không sửa XB2 hay generated plan. Acceptance được kiểm lại bằng các lệnh, exit code và evidence path trong /work/evidence/xb1r/self_review.md.

Brand CLI `node tools/ci_brand_grep.mjs --json` được chạy, full-repo còn một hit có sẵn ngoài phạm vi; changed signature không có hit. Quét riêng các tệp thay đổi và các dòng thêm được lưu ở brand_changed.json. Không đổi allowlist/denylist để che lỗi nền.

HOST: PROJECT_PRIMER.md cùng README đính kèm không chứa co-author trailer được đề yêu cầu. Commit dùng subject tiếng Việt; không tự đặt tên/email đồng tác giả. Không cần tạo tài khoản, đăng nhập hay thêm khoá. Evidence nằm ở /work/evidence/xb1r/; JSON lớn được gzip.

STATUS: GO
