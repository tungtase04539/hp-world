# R2bR — NE ring B, 2026-11-13

Đã sinh **183/183 ô** trong hai lượt độc lập, đối chiếu inventory bằng nhau và kiểm 120/120 port đường nối 6 km. Payload được giữ ngoài Git tại `/work/evidence/ring_b/ne/`; chỉ ba index dưới `content/cityx/ring_b/ne/` được nhập. Hồi quy và đối chứng selector không có lỗi mới; Pages HEAD giữ nguyên danh sách phát hành so với BASE. Ring O0 vẫn OFF, `claim:none`; R2e giữ quyền tổng hợp, streaming và kích hoạt rows.

## Nguồn và phạm vi

- BASE: `4775405a201c0af2ad2c6886b4e41b269a693f5a`. `git am -3 /work/attach/R2bR-in/fix-R2b.patch` exit 0, commit patch `5bd3301`; giữ patch rồi viết lại test và hai tài liệu. Mọi `new URL(...).pathname` trong test đã đổi sang `fileURLToPath(new URL(...))`.
- CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`; metadata: `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9`.
- OWN, LF cuối: `ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41`; sectors: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Tool: `05d71c1e8608157477d86e3fc8dbdb6a04169336100ef22cea653f6199c56f9a`.
- RSURF `surface.mjs`: `b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34`.
- R1b seams: `2692d4b5976af041b708ef2d7c1802058a2eba2b63287ca3160613469d846583`.
- RSEAM NE: `ebe5b5126074c0cddc453370048b62da259ac8fdee64101c34ca92eadd036d7d`.
- Manifest, raw LF: `4363d9c65f51d204b76b37975e8e5784cc3425f034aa49bc2ec1474dca80b448`.
- Determinism digest, canonical inventory + LF: `c56c4038a7c0544196fdaa380ba55f396cb836cd2d960d0e05771177f535701c`.

`sector.sources` giữ toàn bộ SHA contract, R0 logical terrain, CSV/tool và BASE. Các index là `hp.ring-b.sector/1`, `hp.ring-b.seams/1`, `hp.ring-b.rows-proposed/1`. Không đọc/ghi log marker hoặc queue dependency của host. Hai báo cáo upstream được đọc; đính chính RSURFRFU cung cấp full timing 18003 ms dù dòng STATUS lịch sử cũ còn trong RSURF report. Gate hiện tại dựa trên symbols, source pins và phép dựng/đo thực tế.

## Kết quả dữ liệu

OWN có 166 in-WORLD và 17 partial-WORLD, giao mọi owner ring A rỗng. Không thêm/bớt key, 52 ô B-border vẫn thuộc R1. Công cụ đi thẳng `resolveRingRegion({ring:'B'})` → global `partitionRing/readHalo(60)` → `ringTerrain/ringSurfaceCell` → RSURF `measureRingCell({surface})` → `measureCell/buildCityxGfx(baseCells)`. Không gọi buildRingASector, không chép generator/roadnet/terrain/kit/surface.

Partition đọc 437119 hàng CSV; không lọc theo quadrant khi lập context. Sau khi global context đã hoàn tất, monitor chỉ bỏ partition ngoài hợp của toàn bộ 3×3 readHalo OWN; các key bên kia trục/quadrant/WORLD vẫn giữ. `first-partition-prune.json`, `again-partition-prune.json` chứng minh tập giữ; eligibility nước/sliver/bán kính giữ nguyên upstream.

Có 18505 source records và 18505 typed kit records, 18505 ID duy nhất toàn OWN. 44 ô rỗng nhà được ghi rõ nhưng vẫn giữ mặt nền. 49 ô có mesh roads, 27 ô có supported decks từ 29 way. Không có unsupported bridge source candidate hoặc ô bị bỏ vì cầu; RSURF thực hiện gate chính xác theo ô thực sự chạm. `roadOverWater=0`; có 2 triangle chạm terrain-water trong corridor OSM-dry được RSURFR cho phép, không gọi chúng là deck hoặc sửa cao độ/nước. Không tạo plane nước mới.

Payload gồm 509 tệp, tổng 24377067 byte; lớn nhất `cards.json.gz` 1648495 byte, SHA raw `d144dffed297c3d3d8058e5d766b4a965630476d6b49559b389861a280a6d652`. Ba index tổng 1897043 byte < 4 MiB. Inventory bao phủ mọi tệp, tên ASCII, hash trên nội dung giải nén chuẩn LF. Giá trị status sinh ra ghi trạng thái sau measurement và yêu cầu independent check; `det.log`/`det.json` là bằng chứng check sau đó, không sửa tay geometry hoặc các hash payload.

Inventory bổ trợ có 2036 graph edges, 1774 endpoint nodes, 35 water polygons với 1 hole; tất cả đối chiếu bằng bản ghi R0 nguyên nguồn sau bỏ trường tên thương mại, 0 lỗi. Năm rows đề xuất gồm 3 fronts, 0 markets, 2 bus stops nguồn R0; tất cả `active:false`, chỉ candidates. Không ghi active content hoặc runtime row. `source-grounding.json` giữ số lượng và kết quả.

17 partial-WORLD key đều ở z=-16, x=0…16; outside sample share từng ô = 0.9 (900 tâm quad/ô), fallback `ringTerrain.height (no invented heights)`. Không dùng OSM wet share để thay height. Chi tiết từng key, terrainWetShare và osmWetShare ở `partial-world.json` và sector.cells diagnostics.

## Precondition, thời gian và đường nối

Bắt đầu 18:51:58 UTC. A2 hoàn tất 19:10:49.493, T+18.858 phút, trước T+25. K1 `0,-15`, K2 `0,-16`; deep schema 0 lỗi, ground và source roads/alleys hữu hạn, 4/4 K1 port đạt. K1 có 227 alley nguồn và concrete strips trong ground sau 3600 terrain vertices, không có asphalt roads mesh; `K1-surface.json` lưu bằng chứng. K2 có water trong halo và roads mesh thật.

A2 build 38242.491/29475.541 ms cho K2/K1; max 38242.491 so với `RSURF_MS_PER_CELL full=18003`. Công thức `ceil(183/2)*max(ms)*1.3/60000` = 76.230 phút; thời điểm dự kiến còn trước T+130. Hai lượt cuối, mỗi lượt workers=2, bắt đầu T+32.743; kết thúc khoảng T+43.6, exit 0/0, 651128/652257 ms wall. Không có generation sau T+130. First build mean/p95/max = 5934.358/21444.639/44526.431 ms; again = 5944.057/21391.081/44640.677 ms. Measurement p95 = 19383.043/19246.055 ms; timings là số đo CPU trong hộp, không chứng nhận hiệu năng game.

RSS peak tiến trình first/again = 2791416/2731440 KiB; monitor tổng RSS peak = 5507608 KiB, cgroup peak = 8988553216 byte. Xem `generation-summary.json`, `resources.jsonl`, `rss-summary.json`, `commands.jsonl`. `deadline.mjs` chạy nhóm detached, TERM rồi KILL +5 s; fixture bỏ qua TERM trả 124, có log chứng minh.

RSEAM `sources.seamsSha256` bằng raw SHA của BASE R1b seams. Giữ cả seam ID/edgeId và so OUR y với đúng side có OWN key, không lấy yTerrain hoặc phía đối diện. Tolerance nguyên từ [RSURF](ring/RSURF.md): endpointM `0.15000000000000002`, heightM `0.0309765625`.

```text
RING_B_DET: PASS c56c4038a7c0544196fdaa380ba55f396cb836cd2d960d0e05771177f535701c
RING_B_SEAM6K: PASS 120/120
```

120 port trong 19 ô: max dy `0.000499921798705838`, max dxz `0` m. Check đọc lại cell đã pack/decode và lấy mẫu surface; test dịch OWN y +1 m bị từ chối. Reverse obligations giữ nguyên 120 ID/edgeId R1b. `portsForR2e` có 240 nguồn graph/road/alley: 120 tới R1b, 24 tới R2a, 4 tới R2d, 92 tới R2e; 10 crossing là outer10km, 230 là cell boundary. Chúng là obligations/inventory, chưa kết nối runtime. `seam.json`, `r2e-ports.json` giữ từng port.

## Chi phí và XB1R

`costs.json` có 915 hàng hữu hạn = 183 × 5. P95 dùng đúng `ring_budget.p95`; tỷ lệ gọi/tris/geometryBytes so `ring_options.json.profiles[profile].perCell`. FULL gzip là LITE main cộng optional FULL sidecar; `fullSidecarGzipBytes` ghi riêng, p95 11965 byte. Catalogue token fallback chung nằm trong inventory, không cộng lặp vào mỗi cell transfer. T3/T2 decode LITE + FULL với base dictionary; T2M/T1/T0 decode LITE. `measureMs` ghi thời gian wrapper measureCell; `decodeMs` ghi riêng decodeCityxDocument; không cộng trùng hai phép đo.

| Profile | calls p95 | tris p95 | geometry byte p95 | ratio calls / tris / bytes | gzip LITE / FULL p95 | decode ms p95 | build ms p95 |
|---|---:|---:|---:|---|---:|---:|---:|
| T3 | 7 | 9049 | 2218900 | 1.400000 / 1.123402 / 0.742512 | 325047 / 342078 | 81.591 | 21444.639 |
| T2 | 7 | 9049 | 2218900 | 1.400000 / 1.123402 / 0.742512 | 325047 / 342078 | 81.591 | 21444.639 |
| T2M | 6 | 9049 | 2218900 | 1.500000 / 1.139960 / 0.757632 | 325047 / 342078 | 44.515 | 21444.639 |
| T1 | 6 | 9049 | 2218900 | 1.500000 / 1.139960 / 0.757632 | 325047 / 342078 | 44.515 | 21444.639 |
| T0 | 4 | 9015 | 2210070 | 4.000000 / 1.143600 / 0.770832 | 325047 / 342078 | 44.515 | 21444.639 |

Các dòng bắt buộc nằm nguyên tại `first.log` và `audit.log`:

```text
RING_B_COST_P95: T3 calls=7 tris=9049 bytes=2218900 ratio={"calls":1.4,"tris":1.1234016139044072,"geometryBytes":0.7425118040938705}
RING_B_COST_P95: T2 calls=7 tris=9049 bytes=2218900 ratio={"calls":1.4,"tris":1.1234016139044072,"geometryBytes":0.7425118040938705}
RING_B_COST_P95: T2M calls=6 tris=9049 bytes=2218900 ratio={"calls":1.5,"tris":1.1399596875787352,"geometryBytes":0.7576316303437802}
RING_B_COST_P95: T1 calls=6 tris=9049 bytes=2218900 ratio={"calls":1.5,"tris":1.1399596875787352,"geometryBytes":0.7576316303437802}
RING_B_COST_P95: T0 calls=4 tris=9015 bytes=2210070 ratio={"calls":4,"tris":1.1436001522263097,"geometryBytes":0.7708316766208926}
```

Far-cell over = ratio > 1 ở T1/T0: 196 profile-rows, 143 ô duy nhất. Chỉ ghi nhận, `claim:none`, không tuyên bố phù hợp budget. Danh sách:

T1 (53 ô): `0,-16`, `4,-16`, `6,-16`, `7,-16`, `8,-16`, `12,-16`, `14,-16`, `0,-15`, `4,-15`, `5,-15`, `7,-15`, `8,-15`, `9,-15`, `12,-15`, `13,-15`, `14,-15`, `6,-14`, `7,-14`, `11,-14`, `12,-14`, `13,-14`, `14,-14`, `7,-13`, `12,-13`, `13,-13`, `17,-13`, `8,-12`, `9,-12`, `10,-12`, `13,-12`, `12,-11`, `13,-11`, `14,-11`, `16,-11`, `10,-10`, `14,-10`, `15,-10`, `12,-9`, `12,-8`, `12,-7`, `13,-7`, `13,-5`, `14,-5`, `15,-5`, `13,-4`, `14,-4`, `15,-4`, `16,-4`, `14,-3`, `15,-3`, `16,-3`, `14,-2`, `14,-1`.

T0 (143 ô): `0,-16`, `1,-16`, `2,-16`, `3,-16`, `4,-16`, `5,-16`, `6,-16`, `7,-16`, `8,-16`, `9,-16`, `10,-16`, `12,-16`, `13,-16`, `14,-16`, `15,-16`, `16,-16`, `0,-15`, `1,-15`, `2,-15`, `3,-15`, `4,-15`, `5,-15`, `6,-15`, `7,-15`, `8,-15`, `9,-15`, `10,-15`, `11,-15`, `12,-15`, `13,-15`, `14,-15`, `15,-15`, `16,-15`, `17,-15`, `3,-14`, `4,-14`, `5,-14`, `6,-14`, `7,-14`, `8,-14`, `9,-14`, `10,-14`, `11,-14`, `12,-14`, `13,-14`, `14,-14`, `15,-14`, `16,-14`, `17,-14`, `6,-13`, `7,-13`, `8,-13`, `9,-13`, `10,-13`, `11,-13`, `12,-13`, `13,-13`, `14,-13`, `15,-13`, `16,-13`, `17,-13`, `18,-13`, `8,-12`, `9,-12`, `10,-12`, `11,-12`, `12,-12`, `13,-12`, `14,-12`, `15,-12`, `16,-12`, `17,-12`, `9,-11`, `10,-11`, `11,-11`, `12,-11`, `13,-11`, `14,-11`, `15,-11`, `16,-11`, `17,-11`, `10,-10`, `11,-10`, `12,-10`, `13,-10`, `14,-10`, `15,-10`, `16,-10`, `17,-10`, `19,-10`, `11,-9`, `12,-9`, `13,-9`, `14,-9`, `15,-9`, `16,-9`, `18,-9`, `19,-9`, `12,-8`, `13,-8`, `14,-8`, `15,-8`, `16,-8`, `17,-8`, `18,-8`, `19,-8`, `20,-8`, `12,-7`, `13,-7`, `14,-7`, `15,-7`, `17,-7`, `18,-7`, `13,-6`, `14,-6`, `15,-6`, `17,-6`, `18,-6`, `13,-5`, `14,-5`, `15,-5`, `17,-5`, `18,-5`, `19,-5`, `13,-4`, `14,-4`, `15,-4`, `16,-4`, `17,-4`, `18,-4`, `19,-4`, `14,-3`, `15,-3`, `16,-3`, `14,-2`, `18,-2`, `19,-2`, `14,-1`, `16,-1`, `18,-1`, `19,-1`, `21,-1`, `22,-1`.

XB1R cellMix dùng full halo, chuẩn bị type/context source-exact theo upstream. Có 0 waived cells; strictAudit scope các ô waived cho HARD G1=G2=W1=W2SS=0, không suy kết quả đó thành audit toàn bộ cặp không waived. Không gặp `Variant space exhausted`. 61 ô over-cap không waived được chuyển HOST, không loại khỏi OWN hoặc tự đổi kit:

`0,-16`, `1,-16`, `3,-16`, `4,-16`, `5,-16`, `6,-16`, `8,-16`, `10,-16`, `13,-16`, `14,-16`, `15,-16`, `0,-15`, `3,-15`, `4,-15`, `5,-15`, `6,-15`, `7,-15`, `8,-15`, `9,-15`, `10,-15`, `11,-15`, `13,-15`, `14,-15`, `15,-15`, `5,-14`, `6,-14`, `7,-14`, `10,-14`, `11,-14`, `12,-14`, `13,-14`, `14,-14`, `6,-13`, `12,-13`, `13,-13`, `14,-13`, `15,-13`, `16,-13`, `17,-13`, `10,-12`, `11,-12`, `12,-12`, `13,-12`, `14,-12`, `10,-11`, `11,-11`, `12,-11`, `13,-11`, `14,-11`, `15,-11`, `11,-10`, `12,-10`, `13,-10`, `14,-10`, `11,-9`, `12,-9`, `14,-9`, `12,-8`, `13,-8`, `12,-7`, `13,-7`.

`cellmix.json` giữ counts, family share, waived, nonSmall và audit từng ô. Ring_budget --check candidate/BASE đều exit 1 do evidence/fingerprints nền cũ (khác dự kiến exit 2); stdout byte-identical, SHA `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`. Không sửa owner budget hoặc chuyển thành fit.

## Kiểm thử, inertness và lệnh

Biến browser CHROME_PATH/PW_PATH được gỡ trước các lượt test/selector; không dùng browser/GPU/sub-agent, không cài dependency, fetch/push/deploy. Root và server không có node_modules được cấp; các file selector cần gói ngoài sẽ được đối chứng đúng BASE, không cài hoặc vendor.

| Cổng | Lệnh (OUT=/work/evidence, dl=node OUT/deadline.mjs) | Exit / kết quả | Bằng chứng |
|---|---|---|---|
| A0 | RegExp m trên git show BASE:path + sha256 CSV | 0; 18/18 | requires.json |
| A1 | git grep ring_b/ring-b BASE; OWN SHA/disjointness/ports | 0 audit; grep census giữ nguyên | census.txt, own.json |
| A2 | dl 900 node tools/data/ring_b_ne.mjs --csv CSV --out OUT/scratch/pre --keys 0,-15,0,-16 | 0, T+18.858 | precondition.json/.log |
| A3 red | detached BASE: node --test tests/ring_b_ne.test.mjs | 1; đúng missing 183, không SyntaxError/MODULE_NOT_FOUND/skip | red.tap/.exit |
| A3 full | dl 6000 node --max-old-space-size=2048 tools/data/ring_b_ne.mjs --csv CSV --out OUT/scratch/first --workers 2; độc lập again | 0/0; 183/183 mỗi lượt | first.log/.exit, again.log/.exit |
| A3 det | dl 600 node tools/data/ring_b_ne.mjs --out OUT/scratch/first --check OUT/scratch/again | 0 | det.log/.exit/.json |
| A4–A8 audit | dl 600 node OUT/audit-results.mjs | 0; schema 0 lỗi, source-grounding 0 lỗi, text brand 0, SHA/fence không đổi | audit.log, validation.json, brands.json, inert.json |
| A6 budget | dl 300 node tools/gfx/ring_budget.mjs --check, cả repo và BASE | 1/1, stdout SHA giống | budget-compare.json, budget*.log/.exit |
| A9 new | dl 300 node --import ./tests/net/register.mjs --test tests/ring_b_ne.test.mjs | 0, 9/9, 0 skip | final.tap/.exit |
| A9 explicit | dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1: new + surface/seam + ring_prep_* + cityx* + NX207R/NX78/E10/NX225/ASSET1 | 1; 208 pass /4 inherited fail /2 skip; BASE 199/4/2 | regression-final.tap, regression-base.tap, regression-comparison.json |
| A9 water | dl 600 node tools/waterbfs.mjs | 0; 5 success, 0 blocked/no-water | waterbfs.log/.exit |
| A9 brand | dl 300 node tools/ci_brand_grep.mjs | 0 | brand.log/.exit |
| A9 selector | dl 180 test_select.mjs --base ROOT --json --no-cache; dl 2400 ... --run --no-cache | JSON 0, full=false, 102 files; run 1, 1212 pass /97 inherited fail /28 skip | selection.json, selector-final.log |
| A8 Pages | node tools/build_pages.mjs --commit BASE/HEAD --json --out OUT/scratch/pages-* + planBuild file lists | CLI BASE/HEAD 1/1, cùng stdout SHA; planned-list 2024/2024, added=[] | pages-*.log/.exit, pages-*-files.json, pages-compare.json |
| A10 | git diff --check; changed+untracked allowlist/new-only; Provides | 0; 7 tệp mới, 3/3 Provides | contracts.json, self_review.md |

Lệnh explicit kết thúc 208 pass /4 fail /2 skip; BASE 199 pass /4 fail /2 skip. Bốn tên và error fields trùng BASE sau chuẩn hóa đường dẫn repo:

- generated tiles match SHA, budgets, public schema and preserve the entire core roadnet (148707 so với 148693).
- E10 every pinned Git, host or box input declares its environment contract.
- NX225 real E10 census passes every assertion with an empty missing list.
- NX225 real NX20 census passes by test name.

`TEST_SELECT pass=1212 fail=97 files=102 ms=1189660 skip=28`, full=false. 26 failing files được replay đúng BASE: root 9 failure events; v2 46; phần other/server còn lại 42. Tất cả 97/97 khớp file + test name; không còn unknown hoặc lỗi mới. Node spec reporter chỉ liệt kê chi tiết 96 mục vì bỏ một parent NX21 propagating subtests; đã xác định parent bằng exact test-name literal trong selected source và đối chiếu failure parent + toàn bộ children trên BASE. Parser bỏ qua TAP transcript trích trong YAML error để không đếm nhầm fixture failures. `selector-comparison.json/.log/.exit`, `selector-base-root.tap`, `selector-base-v2.tap`, `selector-base-rest.log` giữ bằng chứng. Các lỗi gồm pin/fingerprint nền, isolation contract hiện có và gói phụ thuộc không được cấp; không sửa owner files.

Bộ quét thô trên JSON giải nén có 17 kết quả trong 13 tệp: tất cả nằm trong `/buffers/*/data`, codec `xor-shuffle/1`. `brand-encoded-proof.json` ghim pointer, SHA và chiều dài của từng encoded literal; chúng được loại theo chính quy tắc quoted base64 ≥256 ký tự của `ci_brand_grep.contextHits`. Số hit văn bản sau quy tắc này = 0; raw log/kết quả vẫn giữ tại `brands-raw.json`, `audit-raw-brands-failure.log`. Không sửa byte payload để che regex. Audit ban đầu quét context mọi literal quá chậm đã dừng có kiểm ownership; lượt cuối chỉ chạy context scanner trên raw candidates, giữ cùng phép phân loại.

Trước đó probe đầu gọi decode FULL thiếu base dictionary, đã sửa rồi chạy lại. Hai full attempts đầu được bỏ để sửa owner annotation/checker và guard đường dẫn ROOT có trailing slash; generation path RSURF/typing/LOD giữ nguyên A2. Một filter dừng tiến trình ban đầu bỏ sót argv[0]=node, cleanup sớm gây ENOENT; lần sau đã signal/await đúng nhóm trước cleanup. Lượt test đầu đặt TMPDIR chưa có parent gây ENOENT; tạo parent và chạy lại nguyên test. Test runtime-ref đầu bắt nhầm schema ring-budget có sẵn; sửa để kiểm đúng đường dẫn payload, final 9/9. Không ghi các lỗi tác tử này thành inherited failures. Các attempt, fingerprint và correction giữ trong full-restart.json, validation-restart.json, test-temp-correction.json và các log có tiền tố attempt/runtime-ref/missing-tmp.

## Chốt artifact và Pages

Feature commit: `de5431a7c5f26d99e5697d0b4c321579c456b4ae`. Pages CLI HEAD/BASE đều exit 1, cùng stdout SHA `d064fe30911bde8ae8dc407505c2740e774619cf98fc7640cbcab52f6b828d0e`: thiếu asset Git object và các source/ref findings nền, không tạo artifact phát hành. Hai lần `planBuild` export exit 0 với danh sách không rỗng 2024 paths, SHA `18ad940f55e8e96f6d16070e6376b51ad6549275270518bfbbc5796ea374bc13`, added=[] và removed=[]. Cùng 2992 errors, SHA `356816e60e5d094a173892d7e29229ec2677bbdc27aec4a2cc09100434eb883c`; không có ring_b path. Đây là chứng cứ inertness, không phải tuyên bố release build thành công. Các commit báo cáo tiếp theo chỉ đổi tài liệu không phát hành.

Index SHAs: sector `16afe445db2eb44b779c3df26c2b2f191d13645b67a1977e8a5c3fed93861609`; seams `c13e919d79ce9b0794e19fa1d1bf02b3c8783a1fbdd3ad41f8e4cd00d89252e7`; rows.proposed `0ca740a6dcc2df75d86a2976d7799a73f40e4e6fb23e182bc2ac0c3519965751`.

Lệnh `dl 600 node tools/data/ring_b_ne.mjs --out OUT/runs/first --check OUT/runs/again` exit 0 sau khi chép artifact ra vị trí giữ lâu dài, cùng RING_B_DET digest. `published-inventory.json` chứng minh 509 tệp OUT/ring_b/ne khớp sector inventory. `dl 300 node OUT/bridge-check.mjs` exit 0: 29/29 source bridge IDs có rendered metadata, 29/29 way có mẫu surface deck thật sau pack/decode, dy trong RING_SEAM_TOLERANCE, 0 lỗi. Ảnh waterbfs được lưu OUT/water_debug.png; không dùng browser hoặc GPU.

`self_review.md` đối chiếu lại TASK 0–7 và A0–A10: 20/20 mục PASS, không còn required FAIL. Primer accept_check được chạy sau commit và kết quả cuối lưu trong evidence.

## Nghiệm thu primer sau commit

Lệnh `env -u CHROME_PATH -u PW_PATH TMPDIR=/work/evidence/scratch/tmp HPW_TEST_CONC=2 node /work/evidence/deadline.mjs 3600 node /work/attach/primer/accept_check.mjs --tag R2b --out /work/evidence/accept.json` kết thúc exit 0 trên HEAD `114bc53`; `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Bộ chọn chạy lại 102 tệp, full=false, 1212 pass /97 fail, 1019265 ms. Cả 26 tệp lỗi được chạy lại trên detached BASE và đều fail; new=[], unknown=[], unattributed=[]. Cảnh báo duy nhất `tests_preexisting`; không có required failure. Provides 3/3, todo/skip trong test thay đổi = 0, uncommitted = 0. `accept.log`, `accept.json`, `accept.exit` giữ kết quả đầy đủ.

Commit tiếp theo chỉ cập nhật báo cáo này; mã công cụ, test và ba index giống nguồn đã nghiệm thu. Kiểm tra tĩnh sau commit dùng cùng accept_check với `--no-tests`, lưu `accept-final.log/.json/.exit`; lượt kiểm thử đầy đủ ở trên vẫn là bằng chứng test. `self_review.md` yêu cầu cả hai exit nghiệm thu bằng 0 trước khi chốt GO.

## R2bR (2026-11-13)

Mặt thật và y hữu hạn là hai điều kiện khác nhau: seam cần class road/alley/deck, dxz và đúng phía OWN; terrain fallback không đạt. Concrete alley strip nằm trong ground không phải thiếu road nguồn. Dictionary FULL phụ thuộc packed LITE; namespace card catalogues phải đổi đồng bộ mọi reference khi ghép nhiều ô. Kiểm thư mục xuất phải normalize ROOT trước so prefix. Cần tạo TMPDIR trước test và gỡ biến browser trước cả selector. Encoded buffers phải được phân biệt với text bằng schema/pointer và quy tắc scanner có sẵn, giữ raw findings để kiểm lại.

Bản báo cáo tại docs/R2b_REPORT.md và /work/evidence/R2b_REPORT.md có cùng byte. Scratch và detached BASE được gỡ sau khi lưu đủ bằng chứng và kết thúc nghiệm thu; payload, checkpoints và hai bộ index/payload để replay --check được giữ trong OUT.

STATUS: GO
