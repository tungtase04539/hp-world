# RSURFR — bề mặt hai phía mọi cổng vành B

Ngày chạy: 2026-11-13. Nhánh: mac/RSURFR. Công cụ Node ngoại tuyến trên Apple Silicon; Ring O0 vẫn OFF. Không push, deploy, cài đặt, network, paid API, browser/GPU gate riêng hoặc child agent.

Kết quả chức năng: 558/558 FACING ports có mặt đúng class ở cả hai phía. Hai reject ports và tám cell C3 đã được sửa. Chưa đạt toàn bộ nghiệm thu vì MAC_ATTACH không có CSV Overture đã ghim hoặc partitions RSURF để đo full-cell timing theo mật độ nhà thật. Đã hỏi đường dẫn đầu vào qua câu hỏi bất đồng bộ; không tìm/đọc thư mục ngoài phạm vi được giao. Số đo adapter với rows rỗng dưới đây được ghi riêng, không thay số full R2 và không dùng làm projection.

## Nguồn và hợp đồng

- BASE duy nhất: 35f7005f8ab3305ea7126ab2e4c3a51d706ba183; không diff local noibo.
- surface.mjs trước: 259dadbeff28237542de2ddeddcca9a160ed7ad81bbc2d436f4f17737e5d54ff
- surface.mjs sau: b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34
- Tool vendored read-only: cf71f403fec622c1cb19a07fd2388b56951f82650d0ca85e5b55ee4b5c58f6ca.
- Acceptance harness read-only: 8c85d53812f66d07bc5b7009ed7edf63a92162827b6b81d1b8783ca9266ccc23.
- A0: REQUIRES/REQUIRES_NOT kiểm bằng RegExp m trên git show BASE; 15 kiểm tra kể cả hai SHA đều PASS (requires.json). Không chép tool/harness vào checkout.
- A1: census trước chỉnh sửa ở census.txt; 107 đường dẫn toolShas lưu cả pin và SHA byte thực tại BASE trong pins.json. Không sửa các pin đang lệch ở BASE.

## C1–C4 và cách sửa

C1: source graph không phải class road. Way 972560184 của reject nw seam:00087504a170b1f6ac264595 là h0/alley. Trong 558 FACING có 170 port source=graph nhưng class R0 là alley. portSurfaceKind(port,{ringData,r0}) là hàm thuần: bridge → deck; source alley/alleys → alley; còn lại lấy wayId, roadId hoặc số đầu edgeId sau prefix graph:/road:/alley:, xét R0 alleys hoặc graph /^h/. sampleSurfaceY thêm kind alley, đúng authored ground class: cả ba đỉnh ≥3600 và aFac.z===0. Test đối chiếu view của tool tại hai cell; các kind cũ giữ cách raycast.

C2: raw roadnet của -12,7 có minX=-5404.119140625, vượt biên -5400; tại reject sw 01301338ef24aedfbafb628b (-5400,3295.3875) khoảng cách raw triangle của -12,7 là 0, của -13,7 là 3.6123537751024513 m (pre.json). Lấy một tile làm mất cùng primitive ở phía bên kia. Bây giờ lấy mọi tile sau xử lý deck/nước, thứ tự tile key binary rồi triangle gốc, cắt polygon theo bốn mặt cell square, nội suy toàn bộ attribute. Bỏ diện tích 3D bằng 0 trên tọa độ Float32 thực sự sẽ pack; regression bắt được sliver -15,0 chỉ co về diện tích 0 khi pack. meshTriangles và roadOverWater đếm mesh sau cắt, fallback nước chỉ đếm phần giao cell.

C3: tám null cell và 45 port được tái hiện chính xác trước chỉnh sửa. Raw probe làm rõ một chi tiết khác mô tả laptop: way h0 761247278 dài 4,6 m CÓ 10 triangle khi chạy riêng (20 triangle trong halo có hai deck); cap Float32 lệch điểm nguồn khoảng 0,0001 m, nên ray tại endpoint không hit và RSURF gắn nhãn empty emission. Không giả vờ raw roadnet hoàn toàn rỗng. Cùng nhánh reject đó cũng bao gồm trường hợp trim nuốt dải. Khi profile supported thiếu hit, phát strip theo polyline R0, bước ≤3 m, rộng theo graphRoad/roadHW, y=max(height,2)+ROAD_TOP+0.004*rank, cap dư 0,001 m để pack giữ endpoint. Profile lấy lại top từ triangle thật và bù đúng +0,11 m của makeDeckIndex. Supported deck co về một điểm có cap dài 0,05 m quanh nguồn. Không thay tolerance. Test kiểm đúng từng way của cả tám cell, gồm way residential 934385898 (không phải mọi case C3 đều h*), cùng short/collapsed deck, viaduct và layer>1.

C4: c4_evidence.json liệt kê đủ 11 both-missing ban đầu và một port lộ ra sau khi C3 mở cell. Mọi điểm đều trên R0 way đúng class, khoảng cách gần nhất tối đa 0,000000231 m khi xét cả graph; host.json = []. Không patch/skip/relax port hoặc R1 data.

| Way / nhóm port | Số port | Nguyên nhân và sửa |
| --- | ---: | --- |
| 174774574, nw seam:73d92ab553b24f1c83f4ed6e | 1 | R0 roads bỏ way đã phủ bởi ROADS_DT; graph còn extension. Phục hồi phố thiếu từ graph R0. |
| 1343437770, ne tại [6300,-126.6] | 2 | Terrain mask báo nước, OSM-dry; wet-triangle omission xóa road. |
| 240893276, se tại [6300,518.5] | 2 | Midpoint nước khiến tileSurfaces bỏ toàn alley segment. |
| 755986892, se tại [6300,472.4] | 2 | Cùng midpoint suppression. |
| 933832357, se tại [2700,5686.3] | 2 | Cùng midpoint suppression. |
| 743185509, sw tại [-4950,3702.8] | 2 | Cùng midpoint suppression. |
| 241457648, nw seam:ce49d36b86af5f60824a500f | 1 thêm | Trước là cell-null; sau C3 còn graph-only road và terrain mask nước. |

Corridor chỉ được giữ khi R0 graph không cầu chứng thực inventory roads/alleys và osmWet=false tại điểm kiểm. Dùng bề rộng lòng/vỉa thật; không dựa port ID hoặc R1 point. Terrain height/isWater/terrainWet/osmWet và plane nước giữ nguyên; corridor không trở thành deck. Đường ướt thiếu graph, hoặc thật sự OSM-wet, vẫn bỏ như cũ (test cũ và regression mới cùng kiểm). 6290 triangle roads trong phạm vi audit còn chạm terrain-water ngoài deck được công khai bằng terrainWaterRoadTriangles; roadOverWater kiểm phần không có deck/corridor hợp lệ vẫn bằng 0. Đây là quy tắc bề mặt ngoại tuyến, không chứng nhận bờ sông hoặc hình ảnh runtime.

## Nghiệm thu cổng

RSURFR_PORTS: 558/558 ok=558 nullCells=0 kind=surface.mjs#portSurfaceKind
RSURFR_PROBE: 4/4 ok=4 nullCells=0 kind=surface.mjs#portSurfaceKind

BASE: 302/558; both-missing=11, cell-null=45 (8 cell), one-side:r1=100, one-side:r2=100. Probe 3/4, đúng precondition trước sửa. Harness cuối kindVsR0Rule=0; dxz max/p95=0/0 m; dy max/p95=0.0017/0.0015 m (giá trị JSON harness làm tròn). ySource: alley=680, road=436, deck=0, fallback/none=0; inventories FACING hiện không có bridge port, nên deck được kiểm riêng bằng tám way C3 và fixture cầu. Không sampler exception làm census crash.

| Quadrant | Trước | Sau |
| --- | ---: | ---: |
| nw | 72/142 | 142/142 |
| ne | 78/120 | 120/120 |
| sw | 62/116 | 116/116 |
| se | 90/180 | 180/180 |

RING_SEAM_TOLERANCE giữ nguyên freeze: endpointM=1/20+0.1=0.15; heightM=0.03+2^(floor(log2(10900))-23)=0.0309765625. Không snap cao độ hay nới gate.

## Audit toàn phạm vi, determinism và timing

A5 audit 932 key = 732 OWN + mọi cell của cả bốn inventory R1 (272 port cells, union thêm 200 key). Null 119 → 29; lý do tính theo way/cell: empty emission 114 → 0, layer>1 56 → 56, viaduct 2 → 2. 29 cell còn null chỉ do hai loại unsupported được giữ nguyên. Roads mesh xuất hiện ở 127 cell, biến mất ở 0; danh sách đầy đủ trong metrics.json/ring_{base,final}.json. Không lỗi sampler/builder trong scan, roadOverWater=0.

Inventory R0: 456 bridge edges / 443 ways; supported 427 edges / 415 ways, trong đó 184 h* edges; unsupported 29 edges / 28 ways. Trong 932 key audit, unique emitted deck ways 100 → 210. Không suy rằng các way ngoài key audit đã được build.

RSURF_MS_PER_CELL surface=3929 full=18003 max=18003 n=12 workers=1 (RSURFB source cuối; full/max carried RSURFRFU vì chưa xong T+120)
RSURF_PEAK_RSS 942.906 MiB (RSURFB: native maxRSS KiB/1024, max hai process)
RSURF_PROJECTION nw=104 ne=183 sw=183 se=262 minutes_2runs_4cpu=19.503/34.318/34.318/49.133 (1.25 x carried full p95 x keys x 2 / 4 / 60000)
RSURF_DET: PASS 576434c8c5b02c466a3e4701c257cb834c737f688be9b53cafc78a5d4abdf271

12 key giữ đúng rule/key của báo cáo RSURF tại BASE: sparsest/median/densest A/B, hai bridge, hai partial-WORLD B, một empty, A adjacent median làm slot thứ 12 (timing-keys.json). Hai process độc lập có cùng surface SHA ở trên và cùng payload SHA e28b00afb05709495590594b81a816e1461b0828327b02f0f793e3a7c3c982e9; ports_final.json và ports_repeat.json byte-equal (bỏ root nếu cần). Payload determinism/deep schema hiện dùng full adapter rows rỗng, có nhãn inputMode trong JSON. Không thay thế benchmark nhà thật bằng fixture giả.

Surface p95 hai run: 321/347 ms; dòng chính lấy số chậm hơn. Empty-row adapter p95 riêng: 442/465 ms, không phải full R2. CSV ghim 32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11 và row/context partitions không có trong MAC_ATTACH. Vì vậy full p95 và projection bắt buộc của A5 chưa đo được: FAIL, cấm GO. Không tái sử dụng full=19417 của lần RSURF cũ hoặc đưa số rows rỗng vào projection cho R2.

## Tests, fences và phạm vi

- A3: first regression đỏ trên detached BASE bằng đúng 10 ID (hai reject + một ID cho mỗi cell C3), assertion RSURFR missing two-sided surface; không SyntaxError/MODULE_NOT_FOUND/skip. Bản test tạm được gỡ khỏi BASE sau đó. Plain Node cuối: 21 pass / 0 fail / 0 skip; bản có --import và regression rộng ở regression.tap. First statement test mới tự nạp register, repo imports động, chỉ đọc repo.
- Chỉ đổi một expected surfaceSha256: 07fbe4641ab7699a2e5f518eb7d365c8c6a579388f74986abf04aea396db3dbe → 12962d37c0f30ff9f5153821fb6401ebda9188b484b88cc782db916a9bd36af7 do C2 clip/loại sliver sau Float32. Component diff giữ ground/grid/normal, junctions, alleys, nav và tuples/fronts; pack/types và dimensions pins giữ nguyên. Viaduct/layer test vẫn fail closed; chỉ phần supported empty-emission đổi theo C3.
- A6: fence diff đối với js/server/lib/assets/index/content/tools/data/generator/detail/KNOWLEDGE và tools/gfx trừ surface.mjs = 0. 107 toolShas paths và js/mapdata.js byte-identical với BASE; không runtime importer. Incidental: none.
- build_pages.mjs --commit HEAD --json từ chối cùng lỗi có sẵn tại BASE (784 findings, gồm source-context và missing refs). planBuild với cùng ngày cho 4323 files có added=[], removed=[], cùng lỗi; final comparison trong pages_parity.json. Các path sửa đều bị loại khỏi release plan; Ring OFF source/payload bytes giữ nguyên. Không sửa text scanner/build tool để làm qua gate. Metadata version.json theo commit có thể khác sau commit; không coi đó là đổi runtime.
- A7: danh sách regression spec đã chạy; lỗi hiện có được đối chiếu BASE bằng test name và lỗi đầu. A7 explicit BASE/final có cùng 10 fail: cityx generated count; E10/NX225 pin contract mới từ TXP2c; E5a/hash và ARM float; prlimit vắng; sector R1b/R1c bridges source pin cũ. Chi tiết regression{,_base}.tap.
- SELECTOR_FULL_SKIPPED: expected.json được 50 test dùng (>40); spec cấm full suite. Dùng reach/modes/stem của chính selector cho từng file đổi, rồi --files-from để CLI --run giữ full=false. selection.json giữ quyết định FULL; selection-scoped.json và selection-run.json giữ danh sách thực. Hai bản primer có cùng SHA db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. Không chạy full suite.

TEST_SELECT pass=1272 fail=65 files=110 ms=1863162 skip=12

Paired replay 17 file xác nhận đủ 65 test fail trên BASE và candidate có cùng tên, error code và headline lỗi sau chuẩn hóa đường dẫn tạm; unmatched=0, khác code=0, khác headline=0 (base_env_comparison.json). Các lỗi G3a/G3c/G4d/NX21 integration boundary cũng là lỗi có sẵn của BASE, không quy hết thành lỗi Darwin. Selector/base evidence ở selector.tap, current_comparison.tap, base_comparison.tap và JSON events. Các fixture Linux /proc, prlimit/supervisor, pin cũ và host-input omissions được ghi base/env khi lỗi giống BASE; không là lý do NO-GO riêng. Các file có nhánh browser được selector chạy theo argv mặc định; optional --gpu acceptance của NX125/NX142 không được gọi, không có GPU claim; selected_browser_census.json ghi các launch path/headless flags. Hook OUT chỉ dọn child/timer của đúng hai fixture Linux sau assertions, không đổi assertion hoặc repo; mọi PID signal có ancestry và cwd của job trong cleanup.jsonl/owned_worker_cleanup.json. Một BASE watchdog worker giữ timer lỗi sau assertion được dừng riêng rồi rerun fixture; không signal process của job khác.

WRITE_SET: surface.mjs; ring_surface.test.mjs; ring_surface_ports.test.mjs; fixtures/ring_surface/expected.json; docs/ring/RSURF.md; docs/RSURF_REPORT.md. Provides và changed/untracked được kiểm trong self_review.md. Không đổi runtime, content, R1, RSEAM tool hoặc sidecars. Report ngoài Git: /Users/macstudio/hp-world-work/jobs-out/RSURFR/RSURFR_REPORT.md, cùng byte với tài liệu này. Scratch riêng và detached BASE worktree đã được gỡ sau khi giữ đủ evidence; dependency symlinks được unlink, không đi theo target.

## Bàn giao RSEAMR và giới hạn

RSEAMR phải gọi portSurfaceKind, không dùng source để suy class; dùng kind alley mới hoặc đúng authored class view hiện có. surfaceSha256 đã đổi thành b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34; cập nhật provenance sau merge. LOW notes về dy=null/fallback và ySource+dxz precheck thuộc RSEAMR, không sửa tại đây. 558/558 là bằng chứng geometry/sample ngoại tuyến; không phải owner approval, sidecar release, ảnh đẹp hoặc runtime fit. R2xR không được dùng full=unavailable để suy thời gian phát hành.

## RSURFR (2026-11-13)

Tile ownership không chứng minh một cell có geometry ở seam; phải lấy primitive từ mọi tile và clip theo cell thật. R0 graph giữ class và các phố bị inventory bỏ vì core coverage. Empty-emission có thể là ray miss tại cap Float32, nên cần xem triangle và lượng tử vị trí trước khi loại cả cell. Terrain-water và OSM-water phải giữ hai cờ riêng; mọi ngoại lệ corridor phải có R0 provenance và số đếm công khai. KNOWLEDGE.md được giữ read-only theo task.

ĐÍNH CHÍNH (RSURFRFU, 2026-11-13): thiếu đầu vào A5 đã được đóng bởi RSURFRFU — full p95 đo lại = 18003 ms (dòng RSURF_MS_PER_CELL ở trên); các câu "chưa đo được", "full=unavailable" và dòng STATUS NO-GO bên dưới là lịch sử của RSURFR, không còn hiệu lực.

STATUS: NO-GO: A5 full-cell timing input missing (pinned Overture CSV or RSURF row/context partitions)

## RSURFB (2026-11-14)

BASE: `5af046468b67eb4ab6fc56a17b5fd9dea2fcc563`. Source surface SHA-256: `d585bba0c565fa13966bd1bc4b2c3d830b195ca2e8bc17f655c86e46e614049c` (BASE `b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34`). Chạy ngoại tuyến trong Linux hp-box; Ring O0 vẫn OFF. Không browser, GPU, network, cài gói hoặc tác tử con. Đây là bản bàn giao NO-GO, chưa đủ điều kiện mở R2cR2/R2dR2.

Đã thêm profile toàn chuỗi cho E = bridge yes/layer>=2 hoặc viaduct, cache trên dữ liệu R0 đầy đủ; densify, anchor theo node ID, Dijkstra từ anchor/crossing, giới hạn lift 6%, clearance mục tiêu 5 m. Marker 98 tách mặt cầu khỏi sampler road; deck lấy mặt cao nhất trong coverage. Cầu Đá Đỏ giữ nguyên tên và đường primary 893200190 bên dưới. Supported layer<=1 giữ marker 99. Fallback approach lấy nguồn non-E ở anchor thiếu mặt đường; đã chạy qua water clipping nhưng audit cuối vẫn phát hiện lỗi, xem dưới.

A0 file contracts và CSV ghim đều PASS (`requires.json`). Các REQUIRES_LOG là gate điều phối phía host, không có log trong snapshot một commit; không dựng marker giả. Cách hiểu giống RSEAM_REPORT tại BASE. A1 trước sửa: 39 pass/0 fail/0 skip; census bridge 456 edges = yes/L1 420, yes/L0 7, yes/L2 28, viaduct/L1 1; E=29 edges. Ba cell -1,22/-2,22/16,4 null với layer > 1. Canonical SHA của đủ 1316 cell BASE lưu trong `base_shas.json`. Failing-first detached BASE đỏ chính xác `-1,22;-2,22;16,4`, không lỗi import hoặc skip.

Affected footprint A có 37 cell (không thêm strip-edge neighbour trong dữ liệu này), gồm ring A 15, ring B SW 2 và SE 20; `affected.json` giữ danh sách. Bảng phân bố dưới đây khớp scan đủ 1316 cell source cuối.

| Quadrant | Tổng cell | A | A thuộc ring A | A thuộc ring B | Ngoài A |
| --- | ---: | ---: | ---: | ---: | ---: |
| nw | 250 | 2 | 2 | 0 | 248 |
| ne | 329 | 5 | 5 | 0 | 324 |
| sw | 329 | 6 | 4 | 2 | 323 |
| se | 408 | 24 | 4 | 20 | 384 |

RSURFB_CELLS: A=37 nonNull=37/37 unchangedOutsideA=1279/1279 changedOutsideA=0 unsupported=0

Scan source trước `3f10e31da53a0e7a65c832f02acb5a7050a3d1f1fd99dd8c0a95fff45b378eba`: nonNull=37/37, unchangedOutsideA=1279/1279, changedOutsideA=0, unsupported=0; BASE marker98=0 và BASE vertex trong A=0 (mọi A cell ban đầu null). Source đó có 24754 vertex marker98, 135 stacked dense-point samples (>=2 profile deck cao độ cách nhau hơn heightM), cùng 63 ordinary-water triangles. Vì vậy đã sửa clipping approach; các số vertex/stacked/water này là lịch sử, cần đọc `census_final.json` với đúng sourceSha256 để kết luận cuối.

Có 32 diagnostic clearance-short được ghim đầy đủ trong fixture expected.json và `/work/evidence/clearance_short.json`: không kéo anchor, không hạ crossed road, không vượt grade để giấu khoảng thiếu. Không có Da Do 894916681/894916682 x 893200190 trong danh sách.
| Elevated way | Crossed way | needM | gotM |
| --- | --- | ---: | ---: |
| 384313746 | 885742739 | 4.980000 | 3.265667 |
| 384313748 | 885742739 | 4.980000 | 3.755273 |
| 489509757 | 1525176094 | 5.000000 | 3.508553 |
| 489509757 | 1525176094 | 5.000000 | 3.506691 |
| 489509764 | 1525176094 | 5.000000 | 2.809922 |
| 489509764 | 1525176094 | 5.000000 | 2.810285 |
| 489509764 | 1525176087 | 5.000000 | 4.902310 |
| 489509764 | 1525176087 | 5.000000 | 4.903275 |
| 1237288470 | 1002323176 | 5.020000 | 3.264466 |
| 1237288474 | 1219434899 | 5.008000 | 3.537104 |
| 1237288475 | 1002323174 | 5.020000 | 3.168430 |
| 1237288475 | 1057817501 | 5.020000 | 4.238519 |
| 1237288475 | 1057817501 | 5.020000 | 4.239493 |
| 1237288475 | 1096870239 | 5.020000 | 4.961362 |
| 1237288475 | 1096870239 | 5.020000 | 4.964347 |
| 1237288475 | 1219434899 | 5.008000 | 3.581432 |
| 1343030525 | 1343030524 | 5.000000 | 3.162621 |
| 1343030527 | 1343030524 | 5.000000 | 3.684036 |
| 1343030527 | 1343030528 | 5.000000 | 1.414841 |
| 1414908283 | 1343030528 | 5.000000 | 0.403234 |
| 384313786 | 384313777 | 5.000000 | 4.097986 |
| 384313786 | 384313777 | 5.000000 | 4.092926 |
| 384313786 | 1184396848 | 5.000000 | 3.789596 |
| 384313786 | 1184396848 | 5.000000 | 3.786755 |
| 384313786 | 743223163 | 5.000000 | 2.412772 |
| 384313786 | 743223163 | 5.000000 | 2.411922 |
| 384313788 | 743223163 | 5.000000 | 2.591459 |
| 384313788 | 743223163 | 5.000000 | 2.593096 |
| 384313788 | 1184396848 | 5.000000 | 3.970372 |
| 384313788 | 1184396848 | 5.000000 | 3.973481 |
| 384313788 | 384313777 | 5.000000 | 4.283369 |
| 384313788 | 384313777 | 5.000000 | 4.286280 |
 Geometry này chỉ là gray-box không có surveyed heights/navigation rise; deck top-most có giới hạn khi nhiều tầng.

RING_SEAM_REPIN: 4/4 onlySha=true det=78bc25cef57982569643801015a1698c7e3dbb263ce494d750a00b7416555002

TASK 6: 157 lần thay SHA = 4 top-level + 153 non-null cell records; base sidecar giữ nguyên. Không sidecar cell nào thuộc A. Hai lần generate final-source đều exit 0, --check exit 0; từng run1/<q>.json byte-identical run2 và repo (`seam_byte_parity.json`). RSEAM.md chỉ đổi current computed source SHA-256.

RING_B_REPIN: nw,ne

TASK 7: NW 104 và NE 183 ownedKeys không giao A. Chỉ thay hex SHA theo fixpoint trong sector/seams JSON; payload NW/NE giữ nguyên, tests không có literal cần thay. Các job NW/NE sau này dựa trên source cũ phải re-pin tương tự; SW/SE phải regenerate trong R2cR2/R2dR2 sau khi sửa các gate còn fail.

A2 source cuối: 46 pass/1 fail/0 skip (`A2_release.tap`, exit 1). Lỗi `RSURFB whole affected census has decks, bounded grade, continuous boundaries and exact short list`: cell `3,6 ordinary water audit`, actual 3, expected 0. Test dừng census tại cell này nên không tuyên bố các assertion phía sau đã được chứng minh source cuối. Test non-null, fixture/full hash, Da Do, probe BASE, synthetic trapezoid/degenerate và crossing đạt. Regression cũ 218/0/0 thuộc source trước water fix; lượt cuối và selector được ghi riêng khi hoàn tất.

A4: partitionRing đã chạy trên CSV ghim trong withDarwinResourceAdapter. Full-cell benchmark chưa xong tại T+120 nên full=18003 max=18003 được carry đúng ngoại lệ RSURFRFU. Hai process source cuối có p95 surface 3928.646/3335.464 ms; dòng chính lấy ceil số chậm hơn. 12-key + A có 48 key union, map canonical SHA bằng nhau; đây là surface offline, không phải FPS/GPU hoặc runtime fit.

A6: protected paths, js/mapdata.js, runtime importer và Ring OFF được kiểm bằng diff/sha. Native build_pages BASE và CLI đều timeout 180 s, nên exact Pages file parity chưa chứng minh: FAIL. Không sửa build tool/manifest để bỏ gate.

A7: chỉ chạy regression được giao và selected suite. Raw selector yêu cầu FULL do fixture expected.json được nhiều test đọc; full suite bị cấm. Dùng union reach/modesOf/stemHits của selector, rồi --files-from CLI --run: full=false, candidate 140 files/BASE 139 files. Quyết định raw và danh sách scoped giữ trong selection*.json; không thay selector. Các test lỗi có sẵn chỉ được gọi inherited khi đối chiếu cùng tên + error với BASE. Các lượt chưa xong không tính PASS.

Bài học: source hash re-pin không thay được audit geometry; fallback approach cũng phải tuân quy tắc nước. Feature stop T+140 bị vượt khi sửa lỗi phát hiện trong xác minh; báo cáo T+170 cũng bị trễ. Không có owner FPS/visual approval hoặc runtime-fit claim. Chi tiết TASK/A0-A8, command/exit và bằng chứng: `/work/evidence/self_review.md`; báo cáo ngoài repo `/work/evidence/RSURFB_REPORT.md`.

RSURFB_ELEVATED_MS -1,22=328 16,4=3463

Audit source cuối: BASE marker98=0, BASE vertices trong A=0; final marker98=24754, vertices trong A=206833; stacked samples=135 theo định nghĩa ở trên; approach records=24; ordinary roadOverWater=6 (FAIL: 3,6=3, 3,7=3). Đủ ground+roads ở 37/37 A cell; 32 clearance-short records. Chi tiết source-hash ràng buộc trong census_final.json, profiles/stacked JSON gzip.

A7 final explicit: 218 tests, 217 pass/1 fail/0 skip, exit 1; lỗi mới cùng ordinary-water assertion tại 3,6. NW/NE và các test cũ đều đạt.

Native Pages candidate --commit HEAD --json exit 124; BASE exit124. Path-filter parity bằng compileRules/selectFiles giữ added=[], removed=[], changedSelected=[]; không thay thế native file-plan gate.

Selector final chưa có dòng tổng TEST_SELECT hoàn tất; đã dừng có chủ đích gần hard deadline (exit128), không tính PASS. Không tuyên bố toàn bộ inherited-failure parity.

Selector base cũng dừng có chủ đích gần hard deadline; không có tổng hoàn tất, không tính PASS. Hai partial logs được giữ, toàn bộ inherited-failure parity chưa chứng minh. Không tuyên bố toàn bộ inherited-failure parity.

STATUS: NO-GO: final A2 ordinary-water audit fails; Pages parity unproven; verification deadlines exceeded
