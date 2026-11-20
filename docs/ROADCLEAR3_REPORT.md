# ROADCLEAR3 — A hoàn tất; B/C chưa hoàn tất

Base duy nhất: `ff5fc93b148387af7e0b5af52a9be27516d7a7b7`. Nhánh riêng: `mac/ROADCLEAR3`. Không push, phát hành, triển khai, sửa máy chủ hay chạm production. Không dùng agent con. Các tên tệp bằng chứng không ghi đường dẫn đầy đủ đều nằm dưới `/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR3/`; ảnh GPU ở `ROAD_SHARED` như phần C.

Phần A có thể bàn giao riêng. Phần B chưa đạt mục tiêu 0: số bước bị chặn/lệch giữ nguyên trên cả hai tier. Phần C chưa có chuyến chạy bằng input thật. Không phát hành một sửa chữa B dở dang.

## Commit

- A — **SHIPPABLE**: `80001ff0cc938e90faded6b2322db3cdc4eae292` — dọn bó vỉa sân Lạch Tray, khép khe giữa các dải đường, bảo toàn đảo đi bộ/cây/cột, hồi quy và provenance.
- Công cụ kiểm kê B: `d904bdf3bfa61493586eb70d65d15e2c0fecd621` — quét mọi làn và ghi nguồn collider/mesh; không phải commit sửa xong B, không ghi SHIPPABLE cho B.
- Bằng chứng hình ảnh dùng gói `00f42c2fe165bd90a49bba750e0c9a65efabf652` sau khi giới hạn truy vấn metadata của bó vỉa và khép dependency image server. Mã sản phẩm của A cuối cùng giống hệt gói này; xem `runtime-equivalence.json`.

## A — phần lát còn lại

| Vị trí/loại | Trước | Sau |
| --- | --- | --- |
| Sân Lạch Tray, bó vỉa `service.road` | 5 mảng; khoảng 18,9 m² theo lưới, 19,046831 m² giao tam giác chính xác | 0 mảng, 0 m² giao tam giác, cả tier 1 và 3 |
| Hồ Hoàn Biên | 3 mảng bị bộ quét cũ gắn nhãn sân, 1,08 m² theo lưới | Xác minh là vạch xe đạp/mũi tên, giữ nguyên; 0 mảng sân thừa |
| Khe a09/a12 | Mặt lát cao nằm giữa dải nhựa, truy vấn vẫn nhận là vỉa hè | Mesh nhựa và `surfaceAt` đồng nhất, cao độ tương đối khoảng 0,1300001 m |

Ba mảng Hoàn Biên không phải sân: `info.parts` cung cấp chính xác các khoảng index của `paint_bicycle` và `paint_arrow` trong `lmp_hoanbien_flat`, cao 9 mm trên nhựa. Diện tích giao chính xác tương ứng 0,413981 và 0,531999 m². Chỉ các tam giác thuộc hai phần này được loại khỏi phép đếm sân, không loại cả mesh/địa danh. Tuân theo yêu cầu “real road equipment stays”; không sửa module hồ hoặc xóa vạch thật. Chi tiết trước/sau ở `landmark-attribution-before.json` và `landmark-attribution-final.json`.

Bó vỉa được cắt ngay trong `js/lm/lachtray_exterior.js`, áp dụng được khi landmark được dựng bất đồng bộ sau lúc clipper trước đó đã được thả. Truy vấn lấy hết footprint (dọc 25 cm, ngang 5 cm) để metadata worker phát lại đủ dữ liệu; các đầu cắt lùi thêm một mẫu để không còn lát nhỏ dưới độ phân giải kiểm kê. Không sửa `js/lm/index.js`. Số solids sân vẫn 12; số tam giác tier 1 là 3409 → 3413, tier 3 là 14715 → 14725.

Quy tắc khe áp dụng chung, không kiểm tra tọa độ a09/a12:

1. `roadnet` khép khoảng giữa hai dải song song bằng khoảng liên tục, kể cả đoạn mỏng và đầu thu về 0; giữ giới hạn bề rộng, lớp đường và phép chiếu hiện có.
2. Emitter đánh dấu nguồn tam giác góc nút giao bằng WeakMap ngay trong `roadnet`; `road_clearance` chỉ đọc metadata đó. Không thêm dependency client vào image server, không thêm thuộc tính vertex hay schema công khai. Clipper truyền nguồn qua các tam giác đã cắt.
3. Chỉ khép một thành phần lát đã bị cắt, có nguồn góc nút giao, và được nhựa bao kín toàn chu vi. Ghép qua ranh tile/T-junction; giữ phần tiếp giáp đất, đảo chưa bị cắt, dải độc lập và nơi còn lòng đảo rộng 3 m.
4. Thay cả mặt trên/rìa đứng của khe bằng nhựa; cập nhật truy vấn bề mặt cùng hình học và dựng lại clipper để các apron sau đó thấy mặt đường mới.

Hồi quy kiểm tra khe mỏng 0,02/0,04 m, đầu thu, xoay hướng, khe rộng, mặt đất mở, đảo chủ ý và đảo rộng đã bị cắt. Hai nhân chứng vật lý thực tế: a09 `(-1739.269745,-483.470421)`, a12 `(1398.859818,-442.158893)`. GPU raycast và kiểm tra Node đều chạm `roads_*` đầu tiên. Hình học CITYX thô chỉ tăng 226 tam giác; junction, signal và buffer vỉa hè trước clip giữ nguyên theo oracle undo.

Toàn bộ 8.486 bản ghi cây, thứ tự, cột trên đảo và collider tròn giữ nguyên so với base. Đã bỏ phương án trung gian ăn vào đảo rộng; không dùng ảnh/kết quả của phương án đó làm bằng chứng cuối.

## B — số đo đầy đủ, chưa sửa vật cản

Quét production `tryMove`/`resolveAll` trong lõi 1.750 m, điểm cách nhau 2 m, bước 0,4 m, tâm làn và ± nửa làn, cả hai chiều (có gắn nhãn chiều không hợp lệ). Mỗi loại xe có 286.457 mẫu/tier. Bán kính xe máy 0,8 m, ô tô 1,25 m; ngưỡng lệch 0,04 m. NQ/v2 tắt; đây là collider tĩnh. Bỏ bộ lọc `surfaceAt` trước khi chọn mẫu để vỉa hè nhận nhầm làn không che mất lỗi. Vì phạm vi khác, không so trực tiếp với số 2.710/5.904 cũ.

| Tier | Xe | Bị chặn/lệch trước → sau | Riêng tâm làn trước → sau |
| --- | --- | ---: | ---: |
| 1 | Xe máy | 17.984 → 17.984 | 1.146 → 1.146 |
| 1 | Ô tô | 27.178 → 27.178 | 2.717 → 2.717 |
| 3 | Xe máy | 19.090 → 19.090 | 1.306 → 1.306 |
| 3 | Ô tô | 28.721 → 28.721 | 3.280 → 3.280 |

| Tier/xe | Circle | Building footprint | Landmark ring | Water | Parcel edge |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1/xe máy | 17.804 | 90 | 136 | 56 | 0 |
| 1/ô tô | 25.794 | 1.560 | 147 | 56 | 6 |
| 3/xe máy | 18.910 | 98 | 136 | 56 | 0 |
| 3/ô tô | 27.336 | 1.606 | 147 | 56 | 6 |

Mọi cột nguyên nhân đều trước = sau; một bước có thể có nhiều nguyên nhân. Mỗi bước lệch có trace collider hoặc điều kiện chặn của production; không còn bước chưa xác định được nhánh xử lý. Tuy nhiên, gắn nguồn mesh chưa hoàn tất: tier 1 xác minh chính xác 12.450/12.796 object, tier 3 13.115/13.461; còn 346 object/tier chưa rõ chủ mesh. Không gọi object chưa rõ chủ là “invisible”.

Nguồn xác minh gồm bản ghi cây và draw batch, gốc instance đồ đường phố/xe đỗ, cặp collider đối xứng của xe và khoảng index được producer tòa nhà thật append. Compound chung, cell support, một phần central strip và cạnh landmark còn cần phân tích. Bảng tạm được ghi lúc 00:40:42 UTC trong 40 phút đầu; đó là bảng từng phần với phạm vi lọc cũ. Yêu cầu hoàn tất toàn bộ attribution trong 40 phút **chưa đạt**. Bảng cuối thay thế: `ROADCLEAR3_ATTRIBUTION_FINAL.md`.

Đã di chuyển 0, bỏ 0 theo mọi loại; collider vô hình đã bỏ 0; footprint đã cắt 0; xe đỗ đã dời 0. Toàn bộ 22.438 circle collider tier 1 và 23.095 tier 3 giống base. Chưa có chứng minh slot vỉa hè còn lối đi ≥1,2 m, vì vậy không thêm relocation/drop nửa chừng.

15 mảng chân công trình/plinth/bed của ROADCLEAR2 vẫn mở: compound, centralstrip stucco, fab_main, planter bed, riverbank plinth. Diện tích bộ quét là 65,4075 → 65,5425 m² vì nhựa mới phủ thêm 0,135 m² dưới riverbank plinth có hình học hoàn toàn không đổi. Đây không phải sửa xong B; pin riêng chứng minh plinth không thay đổi.

Tệp cuối: `verified-all-lanes-t{1,3}/movement.json.gz`, `summary.json`, `owners/vehicle-hits.csv`, `owners/mesh-owners.json`, `owners/unresolved.json` và `owners/all-colliders.json.gz`. `final-counts.json` có số đo trước/sau. Không dùng các thư mục after/final trung gian khi kiểm chứng.

Kiểm tra traffic chọn 20 nút có số lượt xe qua thực tế cao nhất từ survey 1 phút tại 16 vùng; chạy cùng seed 1 trong 3 phút mô phỏng mỗi nút. Kết quả base/candidate giống nhau khi bỏ `wallS` và `fleet.ms`; overlap/wrong-way bằng 0, 42 lỗi ngưỡng traffic cũ giữ nguyên. Đây là so sánh không xấu đi, không phải chứng nhận luồng giao thông dài 15 phút. Xem `traffic-confirm-comparison.json` và hai báo cáo `traffic-confirm-{base,head}.json`. Lượt so sánh này dùng roadnet trước tối ưu mật độ bó vỉa; tối ưu chỉ thay geometry sân, không đổi network/traffic. Sweep collider/làn đầy đủ đã chạy lại sau tối ưu và sau sửa closure server trên mã cuối, kết quả vẫn như bảng.

## C — bằng chứng hình ảnh A; chuyến chạy chưa làm

Gói được dựng từ worktree bằng:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

Có timeout ngoài 1.200 s. Gói hoàn tất: 4.661 tệp, 1.374,5 MB; `version.json` ghi `00f42c2fe165bd90a49bba750e0c9a65efabf652`. Lệnh kết thúc mã 2 do `/usr/bin/false` ở bước kiểm tra công cụ; log xác nhận gói đã dựng và chỉ in lệnh deploy giả. Không gọi wrangler thật, đăng nhập hay triển khai. Chỉ chụp sau khi tiến trình dựng hoàn tất; log `build-closure-A.log`.

GPU qua `gpulock`: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. 22 góc ngày/đêm mỗi tier, 44 cặp trước/sau; cả hai receipt cuối 0 page errors. Ảnh cuối ở `/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR3-release-after-t1` và `ROADCLEAR3-release-after-t3`. Ảnh base tương ứng ở `ROADCLEAR3-before-t*`, `ROADCLEAR3-final-before-stadium-t*`, `ROADCLEAR3-before-poles-t*`. Các sheet `ROADCLEAR3-final-tier{1,3}-sheet{1,2,3,4}.jpg` chỉ ghép ảnh chụp bằng CPU, không sinh lại pixel game.

Mỗi góc có cùng camera/target/time trước/sau, đã kiểm tra bằng `visual-pairs.json`. Median frame cadence 16,7 ms ở tất cả các góc; p95 trong khoảng 16,7–16,8 ms trước và sau. Nhịp bị giới hạn bởi display/RAF nên chỉ là kiểm tra ảnh tĩnh không có dấu hiệu giảm; chưa chứng minh frame time cho một chuyến chạy thực. Bản thử lấy mẫu dọc 5 cm từng làm hpReady tăng lên 16–17 s. Đã tìm ra số lượng query metadata qua scheduler 64 query/lượt, đổi mẫu dọc sang 25 cm, giữ mẫu ngang 5 cm và đầu cắt an toàn. Test 100 m bó vỉa giới hạn 2.500 query, xác nhận discovery/replay gọi cùng tập điểm; test này đỏ riêng trên bản chậm `6de152e02`, xanh bản cuối ở cả hai mode. Gói cuối có hpReady tier 1 **7.953 → 10.169 ms**, tier 3 **8.299 → 11.363 ms** so với lượt base: vẫn tăng khoảng 2,2–3,1 s. Đây là mẫu đo trên Mac dùng chung, chưa phải benchmark cô lập. Hạn chế khởi động còn lại này được giữ công khai; không coi hiệu năng C là đạt.

`tools/diag.mjs` trên gói cuối: mọi thực thể OK, 0 lỗi JS, Metal tier 3; hpReady 11.092 ms. `tools/waterbfs.mjs`: đủ 5 đích đến được. Log `diag-closure.log`, `waterbfs.log`.

**NOT DONE:** chuyến xe máy liên tục bằng input thật dọc central park strip và ba đường chính; ảnh 12 nơi B tệ nhất ở cả ngày/đêm/tier; chứng minh frame time khi chạy. B còn vật cản nên không trình bày ảnh A thành bằng chứng “chạy không chạm gì”.

## Pins và undo

`tools/qa/roadclear/roadclear3_provenance.mjs` xuất `beforeRoadclear3(source,file)`; `roadclear3_hunks.json` chứa đúng hunk của ba file runtime. Oracle khôi phục SHA nguồn base, bắt thiếu/trùng hunk và thay đổi ngoài hunk; CRLF/LF có cùng pin nguồn. Đã compose vào các oracle cũ cần kiểm tra roadnet; không đổi pin cũ sang một SHA tùy ý. HVT1, HVTturn2, STAIRCAM1, ROADCLEAR1/2 provenance vẫn xanh.

Mọi pin mới của hình học/bản ghi lượng tử hóa `1e-5`, dành cho ARM macOS và x64 Windows:

| Pin | SHA-256 |
| --- | --- |
| Cây tier 1, toàn bộ 8.486 bản ghi giữ thứ tự | `ec39a7c340e3f5948f769f19de89c89ca8ef403a5a2dd7f694116913d8fe4544` |
| Cây tier 3, toàn bộ 8.486 bản ghi giữ thứ tự | `60a5584957825ce4f74822bb2af48ac3253380ce40f86dc7a3f70e5e28d8ad05` |
| Road buffers base | `aca443a1d64d2d3c63c555acb6b67dc219338eb45625b573563462d0d36982cf` |
| Road buffers sau A | `ac7e46dadd51dee2d9edac5cadb7ce35f31f84eed965784bf482490df6d60e28` |
| Riverbank plinth, base = sau A | `77cbfd8a9c20f43436afb6c5b32ee8e671060ad559aa818c81c81a68bd9c2a02` |

Road hash sắp mesh theo tên, dùng `position,uv,aSurf,aZeb,index`; plinth dùng `position,normal,uv,index`. Cây sắp key trong mỗi bản ghi, giữ nguyên thứ tự bản ghi. Không thêm pin float thô. Hồi quy riêng khóa closure server về đúng 3 thiếu sót của base; negative control với import trung gian đỏ do thêm 2 file, bản cuối xanh.

## Test oracles updated

Căn cứ cho các đổi tối thiểu dưới đây: quyết định chủ việc **ROADCLEAR3 A**, cắt bó vỉa sân và khép mọi khe ribbon; quy tắc “TEST ORACLES OUTSIDE WRITE_SET” cho phép đổi assertion đang khóa đúng hành vi cũ. Không xóa test hoặc nới assertion của tính năng khác.

| File:line | Trước → sau; lý do |
| --- | --- |
| `tests/thcsnq1_provenance.test.mjs:50` | Hash nguồn trực tiếp → cùng hash cũ sau exact-hunk undo roadnet. Pin main 1.798 dòng nguyên vẹn. |
| `tests/cifix72_road_evidence.test.mjs:21,39` | `coreTrianglesRetained` / `+14` → thêm đúng 226 tam giác khe; delta 14 của Opera giữ nguyên. Oracle độc lập khôi phục nguồn cũ và kiểm tra số tăng. |
| `tests/cityx_data.test.mjs:17` | `coreTrianglesRetained` → `+226`, cùng quyết định A; dữ liệu tile phát sinh không sửa. |
| `tests/centralstrip_integration.test.mjs:31` | Hash buffer marking cũ → trước hết kiểm tra toàn bộ road buffer mới ở 1e-5, rồi so census lịch sử; các trường signals/crossings/cây không đổi. |
| `tests/thcsnq1_world.test.mjs:62` | Tương tự, chỉ trường hash buffer đường được quy về census cũ sau pin độc lập của buffer mới; cây ngoài trường giữ oracle cũ. |
| `tests/cvhflag1_runtime.test.mjs:100` | Ledger lịch sử so `total` → `total - (tier3 ? 10 : 4)` đúng phần cắt bó vỉa; budget vẫn kiểm tra total thật. Ledger cũ vốn đỏ trên base, giữ nguyên lỗi còn lại. |
| `tests/ltstadafu_artifacts.test.mjs:20,24,28,36` | Source roadnet/hash surface cũ → exact-hunk undo và phát lại producer cũ cho artifact lịch sử. Payload traffic byte-identical, hash payload/bridge cũ giữ nguyên; validator cũ dùng module cô lập để không cache roadnet cũ cho các ca landmark hiện tại; CIFIX77 phát lại xanh. |
| `tests/net/nx37_road_scope.test.mjs:52` | Import capture trực tiếp → wrapper capture với đúng source roadnet đã undo. Giữ đủ assertion/negative controls; hook cancellation NX79 được giữ ở cùng return point. |
| `tests/net/traffic_cd12c_mapdata_scope.test.mjs:5` | Cùng wrapper exact-source như trên, không đổi bảng oracle hoặc assertion scope. |
| `tests/ring_surface_elevated.test.mjs:35,77` | Pin shape lịch sử trên geometry mới → pin cũ trên producer exact-undo; kiểm tra real-vs-fixture và hành vi mặt cầu vẫn chạy code hiện tại. |
| `tools/qa/roadclear/roadclear2_surfaces.mjs:23` | Ngưỡng B mở 65,5 → 65,55 m² cho đúng 0,135 m² nhựa mới dưới plinth không đổi; vẫn 15 mảng, B chưa sửa. Pin độc lập xác minh plinth. |

## Incidental

`tests/e10_hermetic_census.test.mjs:16–18`: đúng 3 dòng CENSUS_ALLOW cho hồi quy mới dùng nguồn Git immutable, timeout đọc 30 s; không đổi logic assertion. `KNOWLEDGE.md` chỉ append, byte-prefix cũ giữ nguyên. Không sửa `js/main.js`, mapdata generated, campus/nq, lamp plan, turnaround, cam_stairs, lot_clearance hoặc các file hash-pinned ngoài phạm vi. Không commit thư mục E. Đã dọn riêng checkout base tạm `E/roadclear3-base` và thư mục test tạm `ROADCLEAR3-tests`; giữ gói dist và toàn bộ bằng chứng của job.

## Kiểm chứng

`tests/roadclear3_seams.test.mjs` và `tests/roadclear3_surfaces.test.mjs`: xanh trên branch, đỏ với producer của đúng base, plain và `--import ./tests/net/register.mjs`, tier 1 và 3. Đây là lỗi assertion của hành vi cũ, không phải lỗi thiếu module. Test cây bảo toàn xanh cả base/branch; provenance và negative controls xanh. Mỗi file mới dưới 4 phút; surface toàn world khoảng 9–11 s. Sweep đầy đủ để trong QA tool, không trong test.

Đã chạy từng file liên quan ở cả hai mode, gồm clearance/park/central strip/traffic, HVT1/HVTturn2/STAIRCAM1, ROADCLEAR1/2, `gfx_patch_audit` và `e10_hermetic_census`. ESM syntax check tất cả file JS/MJS đổi bằng `node --input-type=module --check < file`. Sau tối ưu metadata, chạy lại 38 gate A (30 lượt branch xanh, 8 lượt base đỏ đúng yêu cầu), rồi sweep lane/mesh đầy đủ và chụp lại gói cuối. Sau sửa closure server còn chạy lại 46 gate liên quan; hai mode LTSTAD được sửa cách cô lập producer lịch sử rồi chạy lại 12 lượt scope/artifact, tất cả xanh cuối. Danh sách kết quả cuối và đường dẫn log: `TEST_RESULTS_FINAL.json`; các lần đỏ trung gian đã được thay bằng lần chạy sau sửa tương ứng, không trình bày chúng là PASS.

Lệnh bắt buộc đã chạy đến hết, timeout 7.200 s, `TMPDIR` riêng của job:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ff5fc93b148387af7e0b5af52a9be27516d7a7b7 --run
```

```text
TEST_SELECT_INFO base=ff5fc93b148387af7e0b5af52a9be27516d7a7b7 changed=14 selected=949/2250 full=no graph_ms=1564 parsed=6208 reparsed=6208
TEST_SELECT pass=9484 fail=120 files=948 ms=6246234 skip=47
```

Đây là kết quả thô của selector bắt đầu khi A còn đang hoàn thiện, không phải lượt xanh trên commit cuối. Có 51 file đỏ. Phần delta do A đã sửa và chạy lại từng file; các lỗi còn lại đối chiếu với base như bảng dưới. Selector không chọn FULL và không chạy full suite. Các dòng WAIT/WAIT_OVERFLOW của primer là điều phối slot, không được tính là lỗi sản phẩm.

Graph cuối: `changed=37 selected=960/2251 full=no` (chỉ lấy JSON, timeout 5.400 s). Đã chạy bổ sung 11 file mới chọn so với graph đầu ở cả hai mode; danh sách trong `selector-final-delta.txt`. Tổng hợp gate cuối: **171 lượt / 82 file**, 149 PASS và 22 base/env, không còn lượt chưa đối chiếu. Cả 51 file đỏ của selector đã phân loại: 17 xanh ở lượt riêng cuối, 34 base/env. Riêng 5 file server cuối selector được đối chiếu các subtest lỗi bằng `--test-name-pattern` trên base ở cả hai mode; SRVIMG chạy lại toàn file trên branch.

Các lỗi còn lại được phân loại bằng chạy đúng file trên checkout detached của base, cùng Mac. `SELECTOR_COMPARISON.json` liệt kê từng file đỏ của selector, tên subtest, log chạy lại và log base; `TEST_RESULTS_FINAL.json` chứa từng file/mode/tier của các gate riêng. Không sửa các lỗi này ngoài phạm vi A.

| Nhóm base/env | Kết quả đối chiếu |
| --- | --- |
| `centralstrip_integration` | Cùng assertion updater 19 ≠ 18; cây và road geometry của A đã kiểm độc lập. |
| `cvhflag1_runtime` | Cùng pin `js/world.js` cũ và bốn ledger cũ; đã trừ đúng delta A 4/10 trước khi đối chiếu ledger. |
| `cityx_traffic_data`, `cifix83_wlake_integration`, `ring_a_ne`, `ring_a_sw` | Cùng pin nguồn bridge/kit cũ, không phải hunk A. |
| `a10_lm_night`, `gfx_xb5bsl_slices`, `gfx_xb9_mapping`, `world1_ridge_dragons` | Cùng buffer/material/kit snapshot cũ; `gfx_xb9_mapping` chỉ ra `thptnq:thptnq:stucco`. |
| `gfx_xb2c_health_world_t1`, `gfx_xb2c_health_world_t3` | Browser regression được chạy headless theo selector; cùng lỗi fixture/cache trên base. Không dùng chúng làm bằng chứng GPU cho A. |
| `net/traffic_cd12r_c_ref42`, `nqcam2_camera`, `nx20_hermetic_inputs` | Cùng assertion/snapshot cũ ở base; không đổi oracle của tính năng ngoài A. |
| `nx86_mackit_negative_fixture`, `v2/i1e_activation`, `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime`, `v2/nx76_phone_fixture_ownership` | Cùng lỗi supervisor/fixture Linux, `/proc` hoặc `/opt/box/game-shot.mjs` trên Darwin. I1e cần kết thúc fixture riêng bị treo; chỉ signal các PID đã chứng minh ancestry và cwd của job, có log `selector-owned-fixture-cleanup.json`. |
| `pages/build_pages` | Cùng asset `D_portrait_man_ga.webp`: 10650 ≠ 42648 byte. Bản dựng dry-run của công việc vẫn hoàn tất. |
| `pages/cifix112_registered_school_oracles`, `pages/cifix116_cultural_sign_manifest`, `pages/rgclean3b_slice`, `pages/rgclean3d_slice` | Cùng include bảo vệ biển hiệu cũ, 0 ≠ 1. |
| `i18n/nx131_js_scan` | Cùng assertion coverage baseline false ≠ true. |
| `lm/m2l2_baodai` | Cùng thiếu JSON trong overlay fixture landmark. |
| `nq/nqoe_cert` | Cùng pin asset `nq_hs_female.glb` cũ. |
| `nqo/nqoc_build` | Cùng `remoteSoleMatrices is not defined`. |
| Plain-mode riêng: `net/traffic_cd12e_integration`, `net/traffic_cd5`, `net/traffic_coverage`, `net/traffic_heads`, `net/traffic_plan`, `v2/nx27_shop_geometry`, `e9_xq_labels`, `gfx_xb7_hooks`, `gfx_xb7_look`, `j13aG_captured` | Plain đỏ giống base vì thiếu register/fixture; preload xanh. Không thay test cũ của tính năng khác. |
| `net/nx77_traffic_fixture_isolation` | Cùng lỗi fixture/process trên base, cả hai mode. |
| `server/test/i1a_economy`, `server/test/i1e_internal` | Ca lỗi được chạy lại trên base ở cả hai mode: cùng thiếu `/work` và `/proc/self/task/.../children`. |
| `server/test/m4_settle` | Cùng assertion 12000 ≠ 10000 trên base, cả hai mode. |
| `server/test/nx140_gateway_seq_fuzz` | Base cũng lỗi `minimizedReplay.verified`: false ≠ true ở cả hai negative control; ca async có tính gián đoạn (plain từng xanh, preload tái hiện đỏ). |
| `server/test/srvimg_image` | Base thiếu 3 file HVT. Import trung gian của A từng kéo thêm `road_clearance` và `bridge_clearance` thành 5; đã chuyển WeakMap về emitter, lượt cuối chỉ còn đúng 3 file như base, không sửa Dockerfile/oracle server. |

`pages/nx83_release_fixture_lifetime` từng lỗi `kill EPERM` trong lượt selector chung. Chạy toàn bộ file riêng trên base và branch cuối đều xanh; ghi nhận lỗi chạy chung thoáng qua, không gán thành một lỗi base cố định.

Các lỗi do thay đổi A ở lượt đầu (triangle census, buffer/source pins, phủ nhựa dưới plinth, hook NX79, dependency closure image server) đều có lần chạy lại xanh cuối. Những kiểm tra cây/đảo từng đỏ ở phương án trung gian cũng được chạy lại sau khi giữ đảo rộng. Không xóa assertion để làm xanh. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env của primer; CI Linux chạy lại. Không coi chờ test slot là lý do NO-GO.


## Hạng mục chưa bàn giao

- B: còn toàn bộ số bước chặn/lệch nêu trên và 346 chủ mesh chưa xác minh/tier; chưa có quy tắc dời vật thể với lối đi 1,2 m, chưa cắt 15 footprint/plinth, chưa giải quyết collider vô hình/xe đỗ.
- C: chưa có chuyến chạy input thật hoặc bộ 12 nơi B tệ nhất; không chứng nhận hiệu năng chuyến chạy.
- Không đạt hạn 40 phút cho bảng attribution hoàn chỉnh; đã giao bảng tạm đúng hạn và bảng đầy đủ hơn sau đó.

Lý do dừng phần B/C: việc truy nguồn, xác nhận vỉa hè hợp lệ và sửa mesh/collision đồng bộ chưa đủ chắc chắn để sửa an toàn trong đợt này. Chỉ giữ phần A đã hoàn chỉnh; không phát hành chỉnh sửa runtime B chưa được chứng minh.

STATUS: NO-GO: only A complete; B > 0 on both tiers; C NOT DONE.
