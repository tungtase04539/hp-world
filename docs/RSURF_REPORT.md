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

RSURF_MS_PER_CELL surface=275 full=18003 max=18003 n=12 workers=1 (RSURFRFU: re-measured 2026-11-13 on merged surface.mjs with pinned CSV; supersedes historical missing-input timing notes below)
RSURF_PEAK_RSS 1570 MiB (RSURFRFU: native process maxRSS, KiB/1024)
RSURF_PROJECTION nw=104 ne=183 sw=183 se=262 minutes_2runs_4cpu=19.503/34.318/34.318/49.133 (RSURFRFU: 1.25 x re-measured full p95 x keys x 2 / 4 / 60000)
RSURF_DET: PASS a6c1d9c0d462eff77e77e02c9efeb6868b5366b12841a463322415458fd25597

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
