# RSURF — bề mặt dùng chung A/B (2026-11-13)

GO cho bộ công cụ Node ngoại tuyến và test RSURF. Wave 2 vẫn OFF. Phạm vi commit gồm đúng 6 file trong WRITE_SET; Incidental: none. Không thay runtime hoặc content đã phát hành.

## Nguồn và hợp đồng

- BASE/HEAD lúc bắt đầu: `194f5a7b33163f27693f21fbf68795b3a9a66194`; dùng base ghim này cho mọi đối chứng, không dùng local noibo.
- `tools/gfx/ring_lib/surface.mjs` SHA-256: `259dadbeff28237542de2ddeddcca9a160ed7ad81bbc2d436f4f17737e5d54ff`.
- CSV MAC_ATTACH SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` (đúng pin). `.source.json` SHA và hai bản selector nằm trong `source-shas.json`; hai selector byte-identical.
- 14/14 REQUIRES/REQUIRES_NOT/input checks đạt trên BASE (`requires.json`). Census importer ở BASE không có kết quả (`census.txt`).
- 423 entries toolShas, 107 đường dẫn độc lập, giữ nguyên byte so BASE. Bốn manifest pin NW đã stale trên BASE: material_residency, materials, cards_data, source_text_context; không repin hoặc sửa các file đó (`pins.json`).
- Fixture R0 58436 byte, được test tái trích từ logical roads/graph/water/features/sectors hiện có; không dùng CSV trong test hermetic.

## API và hành vi

`ringTerrain` dùng đúng exports/args partition: roadIndex với ROADS_DT + R0 roads/ngõ, joinIndex, groundHeightNoDeck, LM_POLY và WORLD. Flags terrainWet/osmWet/outsideWorld khớp makeRecord. `ringSurfaceCell` chỉ nhận key/R0/terrain, giữ nguyên polyline đầu vào có bbox gặp ô + halo, không phân quadrant. Ground bắt đầu bằng lưới 3.600 đỉnh, aFp version và normals dùng bước 15 m; roads/sidewalk qua buildRoadNet, alleys/nav/kerbs qua detailContext + tileSurfaces. Props rỗng, không thêm relief, tint hoặc paint. Nước dùng SURFACE.soil theo height<1 và isWater lõi; không thêm mesh nước.

Roadnet R=1600, T=450, emitRadius=10900. Tam giác chạm nước ngoài deck được thay bằng phần giao với union dải deck; nội suy barycentric giữ mặt phẳng/thuộc tính và phần đã nhận được trừ trước khi xử lý dải tiếp theo. Phần không có deck bị bỏ có diagnostics. roadOverWater đo lại bảy điểm mỗi triangle cuối, bằng 0 ở các ô nghiệm thu.

`sampleSurfaceY` ray top-most cho road/sidewalk/ground/deck, ngoài mặt trả null. `measureRingCell`/`processRingCell` vắng surface delegate nguyên hàm cũ; có surface dùng region view thay cells, giữ nguyên tuples/fronts của measureCell. readHalo/readRows/context/null→Infinity có đối chứng thực. Tài liệu sử dụng R2xR/RSEAM/R1e: `docs/ring/RSURF.md`.

Pack/types chép nguyên hai dòng từ gen_cityx, SHA-256 `f8f46a09bffdded44b06c356967d6ba05f9e875a27cc861ad667ed1b2fc809c6`, có roundtrip mọi mesh của 5_5.json.gz. Nợ adapter được phép: callback roadEmission không nhận baseCells/rows đã dimension, nên chép nguyên dimensions, function SHA `9689a24c350454b1dbc7975235b702cccd7c0852d772b5902e8831e3ff96ecd8`; test ghim nguyên văn và so tuples thiếu survey dimensions.

## Tolerance, deck và unsupported

RING_SEAM_TOLERANCE được freeze: endpointM = 1/20 + 0.1 ≈ 0.15 m; heightM = 0.03 + 2^(floor(log2(10900))-23) = 0.0309765625 m. Nguồn: vkey roadnet 1/20 m, grid R0 0.1 m, band lift gen_cityx 0.03 m, float32 quantum 0.0009765625 m.

Toàn graph có 456 bridge edges / 443 ways: theo metadata, supported 427 edges / 415 ways (br=yes, layer≤1); unsupported 29 edges / 28 ways (1 viaduct edge, 28 layer>1 edges). Empty emission được kiểm thêm theo ô, không suy toàn vành đã phát hình học. 12 ô đo đều unsupported=[] (`deck-counts.json`, `timing-1.json`).

Deck pts [x,z,roadTopY] cách ≤3 m, Y lấy từ triangle đường sau xử lý; makeDeckIndex kind=deck tự cộng .11 nên profile trừ đúng .11. Viaduct/layer>1/empty emission trả unsupported với wayId/reason và cell:null tại ô đường thực sự chạm, không throw; halo-only không làm hỏng ô. Hai neo thực -14,10 (425523898) và 13,4 (240892516): 98 mẫu tim trong ô, 0 miss, chênh road/deckTop tối đa 0 m (`deck-oracle.json`).

## Gates và kết quả

| Gate | Kết quả / exit | Bằng chứng OUT |
|---|---|---|
| A0 | PASS, 0: 14 contracts/input checks | requires.json, a0.log |
| A1 | PASS: census exit1 nghĩa là không importer; 423 pin entries snapshot | census.txt, pins.json |
| A2 | PASS, 0; precondition trước surface.mjs, trong T+30; partition thật đúng một lần với Darwin resource adapter | pre_probe.mjs, pre.json, pre.log, partition.json |
| A2b | PASS, 0; surface-only và full, hai key, deep errors=0 | cells2.json, cells2.log |
| A3 | PASS: BASE exit1 đúng assertion; final plain/preload exit0, 14 pass/0 fail/0 skip mỗi cách | base-red.tap, final-plain.tap, final-preload.tap |
| A4 | PASS, 0; 12 key, một worker, RSS native | timing-1.json, metrics.json |
| A5 | PASS, 0; hai process độc lập, surface + payload + full sidecar hashes bằng nhau; delegation/tuples/fronts thật bằng nhau | timing-1.json, timing-2.json, metrics.json |
| A6 | PASS về fence/file list: diff exit0, pins không đổi; Pages plan 4315 file, added/removed/changed=[] | fence-diff.log, fences.json, pages-*-plan.json |
| A7 | PASS cho phần giao; named regression exit1: 128 pass / 2 base-env / 0 skip; selector exit1 với phân loại bên dưới; brand exit0 | regression-final.tap, base-regression.tap, test-select-final.log, base-env.json, brand.log |
| A8 | PASS: chỉ WRITE_SET, Provides đủ, không importer runtime; 6 file | a8.json, self_review.md |

Pages CLI baseline exit1 với 837 lỗi có sẵn; CLI HEAD và planned file list được kiểm tương ứng. Không chỉnh build_pages/source_text_context/pre_c2c để làm gate xanh. Phép so plan và code fence chứng minh RSURF không thêm payload phát hành; các lỗi Pages nền vẫn giữ nguyên.

Raw precondition: -14,10 ground=11012 đỉnh / 540 road tris / 196 deck pts; -8,-8 ground=7872 / 294 road tris. Sau khi cấp roadTriangles thật:

| Key | Mode | Nhà | Ground vertices | Road triangles | Deep errors |
|---|---|---:|---:|---:|---:|
| -14,10 | surface | 0 | 7732 | 472 | 0 |
| -14,10 | full | 591 | 7732 | 472 | 0 |
| -8,-8 | surface | 0 | 6756 | 294 | 0 |
| -8,-8 | full | 100 | 6756 | 294 | 0 |

Failing-first BASE đỏ bằng `RSURF -14,10 has no roads mesh`, không SyntaxError/MODULE_NOT_FOUND/skip. Full matrix mỗi ô giữ surface meshes đúng byte; hai đối chứng delegation/tuples/fronts dùng 100 nhà (-8,-8) và 591 nhà (-14,10), hashes trong timing-1.json.

## Timing và determinism

RSURF_MS_PER_CELL surface=238 full=19417 max=19417 n=12 workers=1
RSURF_PEAK_RSS 1516 MiB
RSURF_PROJECTION nw=104 ne=183 sw=183 se=262 minutes_2runs_4cpu=21.034/37.012/37.012/52.991
RSURF_DET: PASS 74450bebc3ed017a93d66ff820f42221e842d9b4a8f14e5e4d492ebf05dbb5ba

Đơn vị thời gian là ms; p95 nearest rank trên 12 ô (n=12 nên là max). Full gồm sinh surface + processRingCell, giữ payload để deep-validate; terrain/R0 nạp một lần mỗi process. RSS là maxRSS của process native (KiB→MiB), không phải toàn host. Mac dùng chung có tải khác và các regression đồng thời; đây là số đo công cụ, không phải chứng nhận FPS/VRAM hoặc thiết bị chạy game.

Rule: mỗi A/B lấy sparsest non-empty, median, densest theo eligibleByCell và tie binary lexical; thêm hai neo bridge, hai B partial-WORLD, một empty. Các vị trí nêu trong spec có 11 slot, nên key thứ 12 là A median liền trước theo cùng thứ tự, ghi rõ trong timing-keys.json.

| Key | Lý do | Nhà | Surface ms | Full ms |
|---|---|---:|---:|---:|
| 10,-5 | A sparsest nonempty | 1 | 237.857 | 472.896 |
| -10,5 | A median eligibleByCell | 232 | 140.675 | 4954.454 |
| -7,-3 | A densest | 1028 | 96.168 | 19416.371 |
| -1,-23 | B sparsest nonempty | 1 | 51.532 | 194.980 |
| -6,-16 | B median eligibleByCell | 110 | 128.830 | 1532.735 |
| 14,-15 | B densest | 1061 | 27.747 | 11613.597 |
| -14,10 | bridge 425523898 | 591 | 73.448 | 8070.010 |
| 13,4 | bridge 240892516 | 197 | 45.195 | 2443.398 |
| -1,-16 | partial WORLD B | 549 | 89.397 | 10036.974 |
| -10,-16 | partial WORLD B | 521 | 136.781 | 7432.944 |
| -12,19 | empty eligibleByCell | 0 | 25.389 | 113.657 |
| -3,-7 | A adjacent median (deterministic twelfth) | 227 | 32.302 | 3755.971 |

Projection dùng đúng 1.25 × full p95 × số key × 2 / 4, đổi sang phút; chưa chạy hai lượt cả bốn quadrant.

## Regression selector và base/env

SELECTOR_FULL_SKIPPED: `tests/fixtures/ring_surface/expected.json được 49 test dùng (> 40)`. Spec cấm full suite. Dùng reach/modes/stem của chính selector cho từng file đổi: 74 test file; CLI --files-from mở rộng thành 106 file, full=false. Chạy thêm đúng danh sách regression spec yêu cầu. selection.json giữ quyết định FULL ban đầu, selection-scoped.json và selection-run.json giữ phạm vi thực. Không chạy full suite.

TEST_SELECT pass=1272 fail=20 files=106 ms=1712635 skip=12

20 TAP failures gồm 18 base/env (17 leaf assertions + một parent NX20) và 2 lần GPU contention đã phục hồi. Không có failure mới của RSURF. Các leaf base/env được đối chiếu chính xác file/name/first error trong base-env.json:

- FIX2FU watchdog và I1e cleanup: /proc không có trên Darwin. Hai fixture cũ để lại child khi assertion hỏng; chỉ PIDs đã kiểm ancestry/cwd thuộc job được dọn. Lượt cuối dùng hook OUT sau assertions để dọn con của đúng hai test file; không đổi assertion hoặc source repo.
- NX86 prctl, NX07/NX75 Linux supervisor và startup: lỗi giống BASE. Base dùng lại server/node_modules hiện có bằng symlink, không cài thêm; symlink được xóa cùng detached worktree.
- NX20 g5b và cityx_traffic_data: chênh floating-point ARM giống BASE (ví dụ 26.710436557693374 vs 26.71043655769337).
- NX78: /usr/bin/prlimit ENOENT giống BASE.
- Hai Pages assertions: cùng lỗi plan/fixture stub ở BASE; test dùng stub_wrangler, không gọi đăng nhập/phát hành thật.

Selector đã chọn existing headless NXJC/NXJCC tests. Chạy đúng regression này với gpulock và ANGLE Metal requested; slot bận làm hai assertions fail ở selector và retry đầu. Pair cuối giữ một inherited Apple lease và chạy tuần tự: BASE 2/2, current 2/2 PASS, không skip (`browser-pair.json`, `base-selected-browser-pair.tap`, `candidate-selected-browser-pair.tap`). Đây là ngoại lệ regression đã chọn theo MAC rule, không phải gate browser/GPU mới của RSURF.

Lượt selector đường dẫn primer gốc bị timeout 124 sau hai fixture Linux cũ gây stall; giữ test-select.log và cleanup evidence, process group cuối rỗng. Lượt hoàn chỉnh dùng bản MAC_ATTACH byte-identical, concurrency=1, test timeout=120s, xuất TEST_SELECT ở trên. Không reset lease, free port hoặc signal process của job khác.

## Giới hạn và bàn giao

Nợ dimensions cần gỡ khi upstream mở callback nhận dimensioned rows/baseCells. Audit nước bảy mẫu vẫn rời rạc, có thể để mép thô ở đoạn không có deck; không chứng minh giao polygon liên tục. Deck là hộp xám theo roadnet/terrain, không có cao độ khảo sát hoặc hỗ trợ viaduct nhiều tầng. Chỉ đo seam ground sát hai ô/neo bridge nêu trên, chưa chứng nhận mọi seam của toàn vành. Khi reload cell từ subset tùy biến, kind=deck cần giữ provenance; fallback mặc định dùng graph committed. R2xR/RSEAM/R1e dùng cùng builder và kiểm unsupported trước phát payload.

Scratch và detached BASE được xóa sau khi lưu JSON/TAP/log; report tại docs và OUT có cùng byte. Không push, deploy, release, cài dependency hoặc git fetch; không sửa cờ runtime.

## RSURF (2026-11-13)

Graph `w` là way ID, khác roadnet `w` là bề rộng: chuyển đổi rõ trước khi phát mesh. Kiểm một điểm deck chưa đủ: audit dày đã bắt hai lỗ do bỏ cả triangle gặp nước; clip phần giao deck và so toàn bộ 90+8 mẫu với mesh cuối mới đóng lỗi. Tuples cần lấy nguyên chính sách dimension của measureCell; parity trên rows thiếu survey và dữ liệu thật giữ nợ copy có thể kiểm toán.

STATUS: GO
