# XB2bcFU — kết quả sửa tiếp XB2b

STATUS: PARTIAL

Giữ standalone, `published:false`, không có game consumer mới. Base là snapshot đầu lượt ở `/work/base`; preconditions theo nội dung đều đạt (`preconditions.json`). Không dùng lịch sử/ancestry. Các bảng dưới được tạo bởi `tools/qa/gfx/xb2b_report.mjs` từ raw trong `/work/evidence/xb2bcfu/`; `report-data-final.json` giữ số chưa làm tròn.

| Task | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1 — ΔE | FAIL | Baked path cải thiện; các hàng còn vượt ngưỡng được giữ bên dưới. |
| 2 — night | PARTIAL | Canonical positions/lit sets của fixtures đạt; hash bit-exact đạt; visible street còn lệch. |
| 3 — KTX2 | PASS | 52/52 gốc; 52/52 thêm; hai bake độc lập PASS. |
| 4 — family geometry | PARTIAL | Đã bổ sung topology; footprint tube_old phức tạp còn vượt trần. |
| 5 — calls / programs | PARTIAL | Giảm calls, vẫn vượt; giữ nguyên radii/budget và báo lựa chọn. |
| 6 — catalogue | PASS | 5,081,586 → 56,283 byte; 108 sets / 4989 layers; allocation stats giữ nguyên. |
| 7 — formatting | PASS | Factory/adapter được định dạng trong commit riêng; snapshot proof trước các sửa shader chức năng. |

## Catalogue runtime

Compiler giữ header, export default và mọi top-level key. 108 sets / 4989 layers được dictionary+gzip/base64; bảng kích thước từng layer/representative/area chỉ còn tool-side. Hai CLI generation độc lập byte-equal PASS, profile allocations bằng nhau PASS. `compact-final.json` đối chiếu bản unpacked với shipped; `stats-base-equivalence.json` còn so cả loader và module của snapshot đầu lượt với bản cuối.

| Profile | Fallback bytes base / cuối | Arrays base / cuối | Stats bằng base | Địa chỉ bằng unpacked |
| --- | --- | --- | --- | --- |
| T3 | 327680 / 327680 | 10 / 10 | PASS | PASS |
| T2 | 327680 / 327680 | 10 / 10 | PASS | PASS |
| T2M | 327680 / 327680 | 10 / 10 | PASS | PASS |
| T1 | 327680 / 327680 | 10 / 10 | PASS | PASS |
| T0 | 327680 / 327680 | 10 / 10 | PASS | PASS |

Các stats trên đo nhánh unpublished fallback; bộ nhớ resident của catalogue đầy đủ nằm trong bảng phương án riêng, không được coi là đã giảm theo kích thước module.

## ΔE và cửa sổ đêm

Probe dùng cùng street được chọn từ core, cùng camera/condition giữa hai LOD. Raw baseline: `base-baked-probe/probe.json`; candidate: `probe-final/probe.json`. Mỗi contact có LOD0 / LOD1 / heat; đã kiểm ảnh. SwiftShader chỉ chứng minh composition/path consistency, không chứng minh màu vật lý hoặc timing. Đường dẫn manifest KTX2 mặc định chưa có nên bake/probe dùng token substitutions; hash manifest rỗng được đối chiếu trong `art-input-final.json`. Các sample PNG trong attachment chưa được ingest ở lượt này và không UID nào của chúng thuộc acquired UIDs của các thẻ được chọn. Đây không phải full-art bake.

| Attachment | Sample UID có sẵn | UID được thẻ chọn dùng |
| --- | --- | --- |
| X0e-in | 11 | 0 |
| XB3-in | 6 | 0 |

| Profile | Điều kiện | Góc | Mean base | Mean cuối | p95 cuối | ≤ 3 |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | day | 0 | 13.952 | 4.230 | 37.904 | FAIL |
| T3 | day | 30 | 12.147 | 5.104 | 36.985 | FAIL |
| T3 | day | 60 | 8.637 | 5.388 | 38.764 | FAIL |
| T3 | night | 0 | 12.334 | 3.824 | 35.126 | FAIL |
| T3 | night | 30 | 10.693 | 4.608 | 34.764 | FAIL |
| T3 | night | 60 | 7.695 | 4.871 | 34.764 | FAIL |
| T3 | wet | 0 | 13.962 | 4.228 | 34.599 | FAIL |
| T3 | wet | 30 | 12.002 | 5.059 | 34.311 | FAIL |
| T3 | wet | 60 | 8.382 | 5.200 | 35.106 | FAIL |
| T2 | day | 0 | 14.051 | 4.410 | 35.470 | FAIL |
| T2 | day | 30 | 12.790 | 5.434 | 38.596 | FAIL |
| T2 | day | 60 | 8.995 | 5.472 | 38.481 | FAIL |
| T2 | night | 0 | 12.557 | 4.042 | 34.889 | FAIL |
| T2 | night | 30 | 11.220 | 4.866 | 34.764 | FAIL |
| T2 | night | 60 | 7.949 | 4.930 | 34.764 | FAIL |
| T2 | wet | 0 | 14.070 | 4.425 | 34.262 | FAIL |
| T2 | wet | 30 | 12.658 | 5.360 | 36.322 | FAIL |
| T2 | wet | 60 | 8.748 | 5.290 | 35.438 | FAIL |
| T2M | day | 0 | 14.578 | 4.083 | 31.045 | FAIL |
| T2M | day | 30 | 14.612 | 5.471 | 37.870 | FAIL |
| T2M | day | 60 | 11.637 | 6.864 | 42.109 | FAIL |
| T2M | night | 0 | 13.037 | 3.607 | 28.055 | FAIL |
| T2M | night | 30 | 12.991 | 5.008 | 34.802 | FAIL |
| T2M | night | 60 | 9.970 | 6.021 | 34.764 | FAIL |
| T2M | wet | 0 | 14.731 | 4.146 | 30.948 | FAIL |
| T2M | wet | 30 | 14.658 | 5.515 | 35.729 | FAIL |
| T2M | wet | 60 | 11.419 | 6.694 | 38.383 | FAIL |
| T1 | day | 0 | 15.954 | 5.249 | 40.269 | FAIL |
| T1 | day | 30 | 16.766 | 6.373 | 40.269 | FAIL |
| T1 | day | 60 | 15.566 | 8.277 | 42.489 | FAIL |
| T1 | night | 0 | 14.276 | 4.720 | 36.916 | FAIL |
| T1 | night | 30 | 15.181 | 5.847 | 40.269 | FAIL |
| T1 | night | 60 | 13.380 | 7.322 | 40.269 | FAIL |
| T1 | wet | 0 | 16.122 | 5.345 | 40.269 | FAIL |
| T1 | wet | 30 | 16.956 | 6.516 | 40.269 | FAIL |
| T1 | wet | 60 | 15.769 | 8.279 | 40.269 | FAIL |

Các nguyên nhân đã sửa: cửa cuốn kim loại bị shade như tường; bảng night dùng cell/ID của layer đại diện; các display/sign và tint/gain/FX không theo instance; mái hiên tôn bị bỏ; màu neutral dạng tuple không được nhánh paint fallback nhận; ID QA bị sRGB encode làm mất bit. Canonical cửa/kính/kim loại và token parts giữ PBR, depth, tint và trạng thái từ encoder LOD0. Bitmap vẫn qua KTX2 và shader card; token overrides chỉ áp cho row được xác định là không có art trong manifest.

Lỗi còn lại nhìn thấy trên heat: card đại diện theo key không giữ hết hình học reveal/trim/ban công và che khuất theo góc; card storey bị kéo theo kích thước instance khác đại diện; các phần mái/terrace và trim tối giản khác LOD0; D3-K có mặt ngang/projecting không thể biểu diễn đầy đủ bằng một face card. T1 thiếu normal/parallax theo contract nên sai khác camera gần lớn hơn. Không hạ mật độ, không đổi mask đo, không loại vùng lỗi khỏi union.

| Profile | Mean min | Mean max | Đạt / hàng |
| --- | --- | --- | --- |
| T3 | 3.824 | 5.388 | 0 / 9 |
| T2 | 4.042 | 5.472 | 0 / 9 |
| T2M | 3.607 | 6.864 | 0 / 9 |
| T1 | 4.720 | 8.279 | 0 / 9 |

| Profile | Nguyên nhân còn lại trên ảnh |
| --- | --- |
| T3 | Heat còn dọc mép mái/terrace, reveal/ban công và shopfront/awning/steps; depth và che khuất của phần nhô khác card phẳng theo góc nhìn. |
| T2 | Cùng nhóm sai khác đường viền và shopfront với T3; card đại diện kéo theo kích thước instance không giữ mọi trim và giao nhau của hình học canonical. |
| T2M | Camera xiên bộc lộ các mái hiên, dải ban công và cửa nhô/reveal bị giản lược; profile không có parallax theo contract. Chưa có ablation để định lượng riêng từng nguyên nhân. |
| T1 | Mái hiên/projecting ground floor, steps và viền cửa/ban công còn sai trên contact gần; profile bỏ normal và parallax theo contract. Chưa có ablation để định lượng riêng từng nguyên nhân. |

Heat grids giữ thứ tự hàng day/night/wet và cột camera 0/30/60; inventory và quan sát ảnh ở `visual-final-inventory.json`, `visual-review-final.json`. Các vùng sáng còn tập trung ở mép mái/terrace, ban công/reveal và shopfront có phần nhô khỏi mặt đứng. LOD0 bỏ ground-light pool trong encoder; không thêm các plane đó vào LOD1 để giảm sai số đo.

| Profile | Góc | Lit L0 | Lit L1 | Thiếu | Thừa | max dx/cell | max dy/cell | Visible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 0 | 27 | 29 | 0 | 2 | 0.167 | 0.250 | FAIL |
| T3 | 30 | 23 | 26 | 0 | 3 | 0.500 | 0.250 | FAIL |
| T3 | 60 | 26 | 27 | 2 | 3 | 1.000 | 0.276 | FAIL |
| T2 | 0 | 27 | 29 | 0 | 2 | 0.500 | 0.300 | FAIL |
| T2 | 30 | 25 | 25 | 0 | 0 | 0.500 | 0.500 | PASS |
| T2 | 60 | 24 | 25 | 1 | 2 | 1.338 | 0.283 | FAIL |
| T2M | 0 | 24 | 25 | 0 | 1 | 0.135 | 0.248 | FAIL |
| T2M | 30 | 24 | 26 | 0 | 2 | 0.238 | 0.232 | FAIL |
| T2M | 60 | 22 | 22 | 1 | 1 | 1.251 | 0.300 | FAIL |
| T1 | 0 | 21 | 22 | 1 | 2 | 0.161 | 0.234 | FAIL |
| T1 | 30 | 26 | 28 | 0 | 2 | 0.359 | 0.611 | FAIL |
| T1 | 60 | 17 | 18 | 0 | 1 | 0.307 | 0.221 | FAIL |

Hash GLSL: 50000 phép so lit-state / 0 mismatch. Kiểm nguyên 32 bit: 10000 / 0 mismatch. LOD2 unequal rows: 6144 / 0 mismatch. Đây là các gate riêng; không thay thế visible lit-set equality. Tests per-family so full LOD0 upload với mapping LOD1 và lit sets theo từng giờ. Raw IDs trong probe giữ đầy đủ missing/extra và centroid, không lọc kết quả.

## KTX2 và tất định

Albedo giữ ETC1S, alpha v2 là 128/192/240; numeric giữ UASTC với alpha 255. Numeric mip được resize theo reference X0e rồi encode riêng và ghép các payload UASTC/Zstd độc lập. Albedo dùng bounded deterministic feedback trên encoder input; reference PNG và cả hai verifier không đổi. Không đổi tolerance hay verifier X0e. Alpha boundary errors vẫn nằm trong raw, gate flat-interior không bị bỏ.

| Lượt | Files | X0e pass | Thêm pass | Flat mismatch |
| --- | --- | --- | --- | --- |
| Base bake mới | 52 | 45 | 39 | 68 |
| Final A | 52 | 52 | 52 | 0 |
| Final B | 52 | 52 | 52 | 0 |

Hàng base là bake mới của snapshot đầu lượt, không chép số lịch sử trong XB2b_REPORT. Các sai khác nhỏ giữa lần đo base này và báo cáo cũ được giữ nguyên trong raw `base-bake/catalog.json`.

| Set | Map | Biến thể | X0e | Thêm | Flat mismatch | Byte deterministic |
| --- | --- | --- | --- | --- | --- | --- |
| fr_shop_4x5_0 | albedoA | full | PASS | PASS | 0 | PASS |
| fr_shop_4x5_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| fr_shop_4x5_0 | nrao | full | PASS | PASS | 0 | PASS |
| fr_shop_4x5_0 | nrao | lite | PASS | PASS | 0 | PASS |
| fr_shop_6x5_0 | albedoA | full | PASS | PASS | 0 | PASS |
| fr_shop_6x5_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| fr_shop_6x5_0 | nrao | full | PASS | PASS | 0 | PASS |
| fr_shop_6x5_0 | nrao | lite | PASS | PASS | 0 | PASS |
| fr_shop_1x1_0 | albedoA | full | PASS | PASS | 0 | PASS |
| fr_shop_1x1_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| fr_shop_1x1_0 | nrao | full | PASS | PASS | 0 | PASS |
| fr_shop_1x1_0 | nrao | lite | PASS | PASS | 0 | PASS |
| fr_shop_4x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| fr_shop_4x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| fr_shop_4x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| fr_shop_4x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_90s_4x5_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_90s_4x5_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_90s_4x5_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_90s_4x5_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_90s_5x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_90s_5x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_90s_5x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_90s_5x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_90s_3x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_90s_3x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_90s_3x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_90s_3x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_90s_1x1_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_90s_1x1_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_90s_1x1_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_90s_1x1_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_90s_4x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_90s_4x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_90s_4x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_90s_4x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_old_3x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_old_3x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_old_3x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_old_3x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_old_4x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_old_4x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_old_4x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_old_4x4_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_old_1x1_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_old_1x1_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_old_1x1_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_old_1x1_0 | nrao | lite | PASS | PASS | 0 | PASS |
| tube_old_15x4_0 | albedoA | full | PASS | PASS | 0 | PASS |
| tube_old_15x4_0 | albedoA | lite | PASS | PASS | 0 | PASS |
| tube_old_15x4_0 | nrao | full | PASS | PASS | 0 | PASS |
| tube_old_15x4_0 | nrao | lite | PASS | PASS | 0 | PASS |

Hai lượt độc lập: 128 PNG và 52 KTX2, byte-equal PASS, source dictionary bằng nhau PASS. Raw: `cards-final-a/`, `cards-final-b/`, `bakes-determinism-final.json`; source hashes đi cùng từng bake. Catalogue module được sinh bằng tool từ bake cuối, không sửa tay.

Audit giữ 4 khác biệt hash được giải thích (hai QA file × hai bake). Sau bake, mỗi file chỉ thay một lời gọi build LOD1 để truyền residency/capacity của QA. Snapshot cũ khớp hash thật của cả hai bake, toàn bộ thân window.runBake và bakeSample byte-equal với bản cuối; audit tự kiểm lại phép thay thế duy nhất. `bake-source-equivalence.json` và các snapshot `before-budget-*` giữ bằng chứng; không đổi các hash nguồn bake đã ghi. Top-level sources của module sinh cuối là nguồn hiện tại; sampleBake.sources giữ nguồn thực tế của bake.

## Hình học, party và mái

| Họ | L1 T3 base | L1 T3 cuối | L2 T3 | Roof tris | Silhouette tris |
| --- | --- | --- | --- | --- | --- |
| tube_old | 30 | 10 | 10 | 2 | 0 |
| tube_90s | 14 | 14 | 10 | 2 | 4 |
| tube_new | 14 | 14 | 10 | 2 | 4 |
| fr_shop | 28 | 26 | 10 | 2 | 12 |
| fr_villa | 26 | 28 | 14 | 20 | 0 |
| collective_old | 46 | 10 | 10 | 2 | 0 |
| highrise_new | 146 | 34 | 10 | 2 | 8 |
| port_warehouse | 18 | 22 | 14 | 14 | 0 |
| civic | 70 | 32 | 14 | 6 | 8 |
| market | 10 | 10 | 10 | 2 | 0 |
| temple | 66 | 102 | 66 | 94 | 0 |
| f10_suburban | 10 | 16 | 10 | 8 | 0 |
| f11_estate | 38 | 78 | 22 | 30 | 0 |
| f12_roadside | 10 | 10 | 10 | 2 | 0 |

Fixture tests kiểm mọi family/profile, party eave, pinned roof vertices và UID/layer của mái. Đã thêm balcony rows, cornice prism, setback/terrace, collective face cards, tower bands/crown, warehouse wall cards và row containers, civic plinth, villa parcel boundary, F12 petrol/site masses. Containers/boundaries chỉ xuất hiện khi supplied yard/parcel polygon có thật. Mái villa giữ toàn bộ canonical geometry; temple dùng mái cong reduced T1 canonical. Số fixture không phải chứng nhận toàn core.

Probe cuối đầu tiên gặp pool mismatch cho flat:metal khi mái hiên dùng capacity khác library. Đã giữ log/exit trong probe-final-pool-failed*, truyền input.budget tùy chọn qua các lời gọi LOD0 bên trong LOD1 và thêm regression với thin metal awning. 56 trường hợp family/profile mặc định có buffers, metadata, pool keys và counts byte-equal PASS với source cost trước sửa; raw budget-default-equivalence.json. Probe sửa xong chạy đủ profile và đối chiếu GL/model.

| Profile | tube_old trong tập core tính cost | Vượt 16 | Max tris |
| --- | --- | --- | --- |
| T3 | 19983 | 6735 | 285 |
| T2 | 19983 | 6735 | 285 |
| T2M | 19983 | 6735 | 285 |
| T1 | 19983 | 6735 | 285 |
| T0 | 19983 | 6075 | 281 |

Quy tắc f123 tính cả front/back/sides và roof prism. Basic tube_old đạt; nhiều footprint lõm/nhiều cạnh hoặc rear-step vẫn cần nhiều hơn để giữ party và mái canonical. Raw từng ngoại lệ nằm trong `candidate-final-<profile>-summary.json` và raw gzip; không đổi trần 16 hoặc làm mất mái để nhận PASS. Numeric ceilings khác được kiểm theo XD2 hiện có; family chỉ có topology prose không được gán trần LOD1 mới.

Missing authored surfaces: cage/parallax imagery collective; tower subtype crown art; kiosk/vent/temple prop atlas crops; civic curved/corner pavilions và compound/gallery đầy đủ; warehouse yard lane/gate/mast art; villa/estate parcel/row context; roof clutter item crops. Coverage trong planner vẫn là enumerator-only; không xác nhận authored coverage ≥99%, không tạo art/crop giả.

## Calls, programs và bộ nhớ

| Profile | Calls base | Calls cuối | Limit | Vượt | View | Main / shadow | LOD0 bằng base |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 687 | 593 | 227.5 | 365.5 | game_1 (upper bound) | 501 / 92 | PASS |
| T2 | 736 | 582 | 175.0 | 407.0 | game_6 (upper bound) | 292 / 290 | PASS |
| T2M | 389 | 323 | 91.0 | 232.0 | game_3 (upper bound) | 282 / 41 | PASS |
| T1 | 296 | 254 | 63.0 | 191.0 | game_6 (upper bound) | 254 / 0 | PASS |
| T0 | 257 | 200 | 120.0 | 80.0 | game_6 (upper bound) | 200 / 0 | PASS |

395 trong báo cáo cũ là callsMain combined của worst view T3, không phải LOD0-only. Các bảng raw mới tách LOD0, LOD1, LOD2 và shadow. `packLod1Entries` dùng tối đa bốn cặp array/cell, remap bank metadata, không copy pixels. QA upload và cost dùng cùng helper. Cost là model submit/cull, không phải phép đo GPU.

Các cost job giữ hash nguồn tại lúc khởi động. Khác biệt trước/sau sửa input.budget được kiểm bằng phép bỏ đúng argument tùy chọn và hash buffers của fixtures. Hai bản catalogue cũ được lấy từ commit riêng hoặc tái sinh đúng hash; mọi set ID, key/layer và inset dùng trong LOD1 bằng bản cuối, các buffers/metadata trên mẫu core và mọi profile cũng bằng nhau. Raw `cost-source-equivalence.json` giữ từng trường hợp; audit ghi rõ các khác biệt được chấp nhận trong acceptedCostSourceDifferences, không thay hash raw.

| Profile | LOD1 calls / shadow | LOD2 calls | Worst tris base / cuối / limit |
| --- | --- | --- | --- |
| T3 | 452 / 72 | 37 | 763212 / 796642 / 2100000 |
| T2 | 238 / 272 | 43 | 683236 / 713848 / 1400000 |
| T2M | 221 / 33 | 51 | 543479 / 574507 / 630000 |
| T1 | 202 / 0 | 43 | 496569 / 521285 / 350000 |
| T0 | 157 / 0 | 43 | 481492 / 506894 / 400000 |

T1/T0 còn vượt cả triangle limit; giảm radius LOD1 không tự giải quyết phần lớn triangles ở LOD2. T0 chưa có SHARES trong policy nên CLI kế thừa có thể trả exit 0 dù các số combined vượt limit; báo cáo đánh gate trực tiếp từ calls/tris, không dùng exit đó làm PASS. Phương án chưa đo: giảm độ phức tạp LOD2 theo family và chia/material sharing sâu hơn; cần owner quyết định ngoài các thay đổi đã thực hiện.

| Profile | Programs | Limit | Vượt | Sau warm | GL = model |
| --- | --- | --- | --- | --- | --- |
| T3 | 11 | 12 | 0 | 0 | PASS |
| T2 | 11 | 12 | 0 | 0 | PASS |
| T2M | 11 | 8 | 3 | 0 | PASS |
| T1 | 8 | 6 | 2 | 0 | PASS |
| T0 | 7 | 4 | 3 | 0 | PASS |

| Probe errors | Số |
| --- | --- |
| pageErrors | 0 |
| shaderErrors | 0 |
| glErrors | 0 |
| requestFailures | 0 |
| httpErrors | 0 |
| consoleErrors | 0 |

Không có XB3 depth factory xuất dùng chung trên base. Đổi tên cache key không tái sử dụng được program có shader khác. Lựa chọn owner: cung cấp base depth/fade factory dùng chung; hoặc tách warm theo variant thực dùng khi tích hợp. Các lựa chọn này chưa đo và không được áp vào XB3/budget trong lượt này.

| Profile | Cell m | LOD1 radius m | Max calls | Max tris | Fits |
| --- | --- | --- | --- | --- | --- |
| T3 | 450 | 225 | 435 | 766813 | FAIL |
| T3 | 450 | 90 | 89 | 759088 | PASS |
| T3 | 300 | 450 | 784 | 796642 | — |
| T3 | 450 | 450 | 593 | 796642 | — |
| T2 | 450 | 200 | 506 | 691791 | FAIL |
| T2 | 450 | 70 | 72 | 677234 | PASS |
| T2 | 300 | 400 | 728 | 713848 | — |
| T2 | 450 | 400 | 582 | 713848 | — |
| T2M | 450 | 150 | 258 | 559786 | FAIL |
| T2M | 450 | 40 | 69 | 557015 | PASS |
| T2M | 300 | 300 | 411 | 574507 | — |
| T2M | 450 | 300 | 323 | 574507 | — |
| T1 | 450 | 125 | 193 | 517099 | FAIL |
| T1 | 450 | 25 | 60 | 515695 | FAIL |
| T1 | 300 | 250 | 299 | 521285 | — |
| T1 | 450 | 250 | 254 | 521285 | — |

Bộ nhớ ngoài scope sửa. Các số dưới là model từ `memory-options.mjs` và chainBytes/predictFormat, không phải kết quả publish. Sharing across buildings đã có theo semantic key; phương án sharing thêm bỏ style/storey chỉ là giả định art-equality chưa chứng minh. Grouping dùng kích thước chính xác mỗi layer. Atlas dùng shelf packing/gutters, oversized motif riêng; chưa kiểm full-mip bleed hoặc số calls.

| Profile | Hiện tại MiB / limit | px/m lựa chọn | MiB px/m | Share style/storey MiB | Exact set MiB | Bay atlas MiB |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 963.63 / 24 | 8 | 15.89 | 746.07 | 874.90 | 922.56 |
| T2 | 963.63 / 24 | 8 | 15.89 | 746.07 | 874.90 | 922.56 |
| T2M | 241.54 / 8 | 4 | 4.35 | 187.49 | 219.85 | 230.65 |
| T1 | 61.02 / 4 | 2 | 1.31 | 47.84 | 56.08 | 57.67 |
| T0 | 61.02 / 4 | 2 | 1.31 | 47.84 | 56.08 | 57.67 |

## Kiểm thử và phạm vi giao

| Kiểm | Kết quả |
| --- | --- |
| XB2b targeted | 68/68, fail 0, 32.36 s (limit 120 s). |
| Whole suite base | 2636 tests; 2510 pass; 20 fail; 105 skip; 1 todo. |
| Whole suite candidate | 2678 tests; 2552 pass; 20 fail; 105 skip; 1 todo. |
| New failure names cuối | 0 |
| waterbfs | 5 / 5 |
| Allowed paths / no binary / game imports | PASS |
| Evidence regular files MiB | 180.31 |

Command targeted: `node --import ./tests/net/register.mjs --test tests/gfx_xb2b_*.test.mjs`. Whole suite: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Water: `node tools/waterbfs.mjs`. Base chạy trong worktree snapshot đầu lượt. Những failure kế thừa và replay do môi trường/thời gian giữ theo tên trong `suite-compare-final.json`; không sửa các test ngoài scope.

Formatting được replay riêng từ source của commit 7f85306, so với base trước các sửa shader chức năng; 10 trường hợp đều bằng nhau. Raw: `format.json`, `format-replay-final.json`; script `format-replay-final.mjs` giữ hash snapshot, không so nhầm shader cuối đã đổi chức năng với shader base.

| Failure name | Base cuối | Candidate cuối |
| --- | --- | --- |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL | FAIL |
| all shipped VI/EN keys and text are complete and intact | FAIL | FAIL |
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL | FAIL |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL | FAIL |
| E3c1 REQUIRES verified against saved immutable BASE | FAIL | FAIL |
| E3c1 Provides plus shapesContain | FAIL | FAIL |
| E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged | FAIL | FAIL |
| E3c1 gate gap coverage remains passing | FAIL | FAIL |
| E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical | FAIL | FAIL |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL | FAIL |
| vendor integrity, inert runtime imports, game isolation and WebGL2-only new code | FAIL | FAIL |
| X0a all static shader targets exist | FAIL | FAIL |
| XB2a static isolation: no game consumer, pure workers, brands and allowlist | FAIL | FAIL |
| XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API | FAIL | FAIL |
| XB4b modules import without browser globals and no game module imports shadows | FAIL | FAIL |
| XB4d new modules import without DOM and contain only authorised imports, no runtime consumers | FAIL | FAIL |
| every J11 CSS rule excludes the desktop HUD | FAIL | FAIL |
| two generator runs produce byte-identical checked-in outputs | FAIL | FAIL |
| frame annotations reject allocation syntax; blank river and lazy byte budget | FAIL | FAIL |

Lượt whole suite đầu: base 2508 tests / 25 fail; candidate 2676 tests / 21 fail. Lượt candidate đầu có failure mới theo tên: 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms. Các log gốc vẫn giữ nguyên. Replay file timing không đổi: base 11/11, candidate 11/11; replay các file thiếu dependency trên base: 0 fail, 73 skip. Hai whole suite cuối chạy tuần tự sau các job bake/probe/cost, cùng dependency hiện có.

Một lượt đọc JSON chi phí quá lớn chạm trần RAM, dừng bake/cost diagnostic. `oom-recovery.json` ghi tiến trình và cách khôi phục; những lần hỏng giữ lại. Sau đó cost chạy từng profile trong process mới, raw lớn được gzip. Hai final bakes là hai lượt fresh, độc lập với recovery diagnostic. Không dùng thời gian/FPS SwiftShader để kết luận hiệu năng.

Rủi ro còn mở: ΔE, visible window parity, family exceptions, calls và programs như bảng; full-art/full-core bake, OCR authored art, GPU review và publish chưa đạt. Không publish, không push, không đổi game/density/budget. Commits tách theo task, thông điệp tiếng Việt và co-author đúng yêu cầu.

STATUS: PARTIAL
