# M1d — mối nối Đồ Sơn tại r = 10 km

Kết quả **NO-GO**. Bộ kiểm tra dữ liệu và hàm snap thuần đã có, 16/16 test M1d đạt; seam thật chưa được nghiệm thu. Hộp thiếu payload R2d, hành lang chưa có graph có hướng được bàn giao, và hai khoảng cách endpoint nguồn đều vượt giới hạn sửa 0,5 m. Selector yêu cầu FULL nên không chạy theo ràng buộc nhiệm vụ. Không cấp tín hiệu PASS cho M2/H4/H5.

BASE snapshot: `654c9fe934ec6f5ee55fdb705025841435cea38b` (root duy nhất, không có lịch sử noibo trong hộp).
Candidate triển khai: `3c3397c411b50e48ab02f796ae0e61751131137a`. Commit chốt báo cáo chỉ thay tài liệu; SHA cuối giữ ở OUT/commits.json.
OUT = `/work/evidence`; báo cáo tại đây và OUT/M1d_REPORT.md cùng byte. Chỉ làm một mình; không browser/GPU, mạng, cài gói, tải dữ liệu, paid API, push, deploy hay merge. HOLD_MERGE thuộc điều phối; không tuyên bố owner/visual approval.

## A0–A1 và đường dẫn thật

Đã đọc primer trước mọi thao tác, CLAUDE.md, phần hệ tọa độ/địa hình KNOWLEDGE.md và báo cáo R2a–d/M1a–c. `requires.json`: 11/11 điều kiện nguồn trên `git show BASE:path` đạt, gồm điều kiện chưa có seam tool. LOG prerequisites do host kiểm; không đọc hoặc tạo final_gate.log. `census.txt` trước sửa rỗng (git grep exit 1 = không có match), không cần sửa ngoài WRITE_SET.

`paths.json` lấy dữ liệu từ blob BASE và báo cáo, giữ SHA/provenance/provider. Có **17 mục thiếu**: 7 cell + 7 surface + manifest + graph R2d, và graph hành lang.

| Thành phần | Đường dẫn / provider | Tình trạng |
|---|---|---|
| Index ring B | `content/cityx/ring_b/{nw,ne,sw,se}/sector.json` | Có trên BASE; chỉ index, không phải payload |
| 7 ô SE quanh seam | `9,18; 10,18; 11,18; 9,19; 10,19; 11,19; 9,20` | R2d ownedKeys xác nhận |
| R2d cells/roads | Payload báo cáo tại `/work/evidence/ring_b/se/`, tên `10_19.json.gz`… và `manifest.json` | Không được cấp trong lượt này; repo chỉ có ba index JSON |
| R2d graph/heights | `graph.json.gz`, `surfaces/<x>_<z>.json.gz` trong payload trên | Thiếu; owner bàn giao R2dR2/R2e FU |
| Nguồn R0 | `tools/data/ring/roads.json.gz`, `graph.json.gz` | Có; không thay thế geometry/graph đã phát của R2d |
| Hành lang cells | `content/doson/manifest.json`, `cells/<x>,<z>.json.gz` | Có 107/107 ô; giữ nguyên byte |
| Hành lang roads | `manifest.corridor.samples[].carriageways`, `cells/*.meshes.roads` | Có; điểm đầu còn stub |
| Hành lang graph | Không có artifact graph có hướng được khai báo; `js/doson.js:252` trả `roads: () => null` | Thiếu hợp đồng bàn giao; M1a/M1c FU |
| Height ring B | `tools/gfx/ring_lib/surface.mjs:89–92`, `ringTerrain.height = groundHeightNoDeck` | Provider nguồn có; module kéo Three, seam tool không import |
| Height hành lang | `tools/gen_doson.mjs:467–469`; sampler mesh riêng tại `js/doson.js:41` | Provider source có; nghiệm thu cần dữ liệu riêng hai phía |
| Water rule | `tools/waterbfs.mjs:6–10` | STEP 40, wet h < −0,8 |

## Bộ kiểm tra và giới hạn triển khai

`tools/doson/seam.mjs` chỉ import Node built-ins, không I/O khi import. `checkSeam(data, opts)` nhận dữ liệu chuẩn hóa riêng hai phía: directed road polylines, lane/width, directed nodes/edges, height query và signed-distance ownership query. Fixture JSON dùng plane/radial ownership; production caller phải cấp sampler của geometry riêng. Không suy graph có hướng từ danh sách điểm, không thay provider thiếu bằng cùng một hàm terrain nguồn. `opts` chỉ ghim base, không nới ngưỡng.

Bộ kiểm tra khớp hai carriageway, heading theo chiều chạy, lane/width/separation, endpoint phụ chưa ghép; BFS có hướng cả đi và về; terrain mỗi ≤1 m trên biên r=10 km; raster 0,25 m và trace biên để bắt dải hở nhỏ hơn pixel nhưng rộng >0,05 m; flood 8 hướng với wet h<−0,8. Thiếu provider hoặc thiếu phép so sánh cần thiết ở nước làm FAIL. Output sort key, làm tròn 3 chữ số, không lấy thời gian/ngẫu nhiên.

CLI `--check [--out F]` đối chiếu nguồn hiện có và xuất **ok:false** cùng danh sách thiếu. Khoảng cách đường trong CLI hiện là **source witnesses** từ R2d ports và M1 manifest, chưa phải số đo road mesh đã phát. Chưa có adapter nghiệm thu payload R2d thật vì payload/graph bắt buộc không được bàn giao; không coi normalized-fixture PASS là real-data PASS. `--data <normalised.json>` kiểm dữ liệu hermetic; test chạy CLI bằng Node thường, không loader/browser.

`js/doson_seam.js` không import: `applySeam(cell,seam)` thuần, nhận cell decoded `hp.doson.cell/1`, ID `roads:<vertex>`/`ground:<vertex>`, copy-on-write, validate toàn patch, |dx|/|dz|/|dy|≤0,5 m; ground chỉ đổi dy. Cell ring giữ nguyên. Không có patch hợp lệ để gắn loader trong lượt này.

## Seam thật và quyết định sửa

| Gate | Kết quả dữ liệu thật | Bằng chứng |
|---|---|---|
| Road | **FAIL 0/2**; gap 7,484 m và 2,407 m; heading 0,448°/0,500°; separation nguồn 20,036 m, hành lang 19,500 m; lane/width emitted của R2 chưa xác minh | seam.json, đường nguồn + ports/index BASE |
| Directed graph | **FAIL / chưa đo**, thiếu graph hai phía đã bàn giao | paths.json, MISSING_DIRECTED_GRAPH |
| Terrain max/p95/n | **FAIL / chưa đo**, null/null/0; không ghi 0 m giả | MISSING_OWN_HEIGHT_PROVIDER |
| Ownership gaps/overlaps | **FAIL / chưa đo**, null/null, n=0 | MISSING_OWNERSHIP_PROVIDER |
| Water leaks | **FAIL / chưa đo**, null, n=0 | MISSING_WATER_INPUT |

Các delta dự kiến để đưa endpoint hành lang về port nguồn: way 1124363967 dx=−4,616 m, dz=−5,891 m; way 755897602 dx=−1,199 m, dz=−2,087 m. Mỗi trường hợp đều cần thành phần >0,5 m. M1 manifest còn `pendingStubM=7.635047697523987`.

**Repairs: none.** Không viết seam.json rỗng để làm bằng chứng sửa; không sửa cell, ring B, generator hay loader. CLI generator M1a nguyên trạng chỉ nhận `--osm/--csv/--out`, không có R2 context hoặc chọn seam keys; chạy lại cùng input không giải quyết stub. Cần **M1a FU** cho nối stub/generator/hợp đồng nguồn, **R2dR2/R2e FU** cấp payload cùng metadata, và **M1a/M1c FU** bàn giao graph có hướng. Các sửa đó vượt write fence lượt này.

Hai lượt `--check` đều exit 1, output byte-identical, SHA-256 `bc556510bfd2c4db794b60f4e866861323df609831a097056d3ae80ed79f11ca` (`seam.json`, `seam_again.json`, `seam_sha.json`). Determinism đạt, acceptance dữ liệu thật không đạt.

## Test và hồi quy

| Kiểm tra / lệnh | Exit và số lượng | Evidence |
|---|---|---|
| Test FIRST: `node --test --test-concurrency=1 tests/doson_seam.test.mjs` trước implementation | 1; 0/8 đạt, 0 skip; assertion đầu đúng `0 !== 2`, năm fixture âm `undefined !== false`; không SyntaxError/timeout | base_red_before_impl.log |
| Reproduce 8 ca đầu trên detached BASE, chỉ chép test/fixtures | 1; 0 pass / 8 fail / 0 skip, hai module vẫn vắng | base_red.tap, base_red.provenance.json |
| A2 cuối: cùng lệnh, thêm `--test-reporter=tap` | 0; 16 pass / 0 fail / 0 skip | final.tap |
| A6 danh sách chỉ định, `--import ./tests/net/register.mjs --test --test-concurrency=1`, reporter TAP | HEAD 1: 83 pass / 6 inherited fail / 0 skip; BASE 1: 67 pass / đúng 6 fail / 0 skip | regression-head.tap, regression-base.tap, regression-comparison.json |
| `node tools/ci_brand_grep.mjs` | 0; 0 content hits | brand.log |
| `node tools/check_i18n_content.mjs --ci` | 0; 167 finding có sẵn | i18n.log |
| A5 `node tools/waterbfs.mjs`, HEAD và detached BASE | 0/0; 5 bến tới được; stdout bằng byte, không chứng nhận seam mới | waterbfs_head.txt, waterbfs_base.txt, waterbfs_comparison.json |

GNU timeout/pipefail: A2 600 s, seam 1200 s, waterbfs 900 s, explicit 1200 s, brand/i18n 300 s, selector JSON 180 s. Không timeout. A6 đúng 15 file ở HEAD, 14 file có sẵn ở BASE (`regression-files.json`); không full suite. E10/NX225 đạt; không sửa CENSUS_ALLOW/census. Không có skip ở tầng test nghiệm thu; các ca âm ENV bên trong NX225 kiểm chính hành vi gate, không chứng nhận host asset.

Sáu lỗi inherited đều tái hiện cùng tên/code/error/expected/actual trên BASE, không có lỗi mới: CIFIX79 hai ca historical proof/contaminated live pin, CIFIX80 module, CIFIX86 module, M1c flag-off historical proof, RG2FFUFU historical proof. Chúng yêu cầu các commit lịch sử không nằm trong snapshot một root; không fetch, dựng lịch sử giả hoặc sửa test ngoài scope.

Selector JSON trả FULL: `tests/fixtures/doson_seam/clean.json được 79 test dùng (> 40)`. **SELECTOR_FULL_SKIPPED**: theo quy tắc không chạy `--run` khi full khác false. Điều kiện A6 full=false chưa đạt; không tạo số pass/fail giả. Dòng trạng thái trong test_select.log:

```text
TEST_SELECT: NOT RUN (SELECTOR_FULL_SKIPPED; no counts measured)
```

## Flag OFF, write fence và bàn giao

A4 `flagoff.json`: SHA mapdata bằng BASE, static import/export-from closure từ module entries index.html gồm 46 file có cùng tập và SHA, không có file mới trong closure; content/cityx/** và tools/data/** diff rỗng. Generator nguyên byte. `write_set.json`: toàn bộ thay đổi nằm trong WRITE_SET, incidental=0, không symlink, không giao 290 STREET_PLAN_SOURCE_PATHS. Không thêm player-visible text; không đổi js/mapdata.js, js/doson_loader.js, js/doson.js, boot hay flag mặc định OFF. `git diff --check` đạt.

Live drive/diag/ảnh qua seam được **hoãn cho H5/H4**, sau R2e runtime và XB8b2/Gate B. Lượt này chỉ kiểm dữ liệu/Node; không có bằng chứng lái qua r=10 km, co-residency, GPU, FPS hoặc visual approval. Không dùng waterbfs legacy không đổi để suy ra seam mới đạt.

Ba Provides code khớp. Provides `SEAM_R10: PASS` cố ý **không cấp** vì các gate thực chưa đạt; M2/H4/H5 vẫn bị chặn. Tự soát TASK 1–5/A0–A7 chi tiết tại OUT/self_review.md; không đổi KNOWLEDGE.md.

## SHA-256 nguồn

| Tệp | SHA-256 |
|---|---|
| `tools/doson/seam.mjs` | `b058e384050b843f6b17405ed6320f312937634a34f20b7ccefd30d5258951c8` |
| `js/doson_seam.js` | `7dd03837aaa7237085917b4500c1bd2baab5e1be867edf0b89468d20b188cc1c` |
| `tests/doson_seam.test.mjs` | `d1879d04fa96ed4f24982e574805ff07183e524e78eaec3b41bd21fb845a8540` |
| `tools/gen_doson.mjs` | `3847227207c787eb84462411131de8a6e8a02df75b074fa53294eeb0efbd6097` |
| `js/mapdata.js` | `863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7` |

## M1d (2026-11-17)

Index có inventory/hash không thay thế payload đã phát. Điểm cut ở ngoài r=10 km tạo stub nhiều mét, không thể chữa bằng snap ≤0,5 m; không nối graph bằng suy đoán hay dùng cùng source height để tự chứng minh hai mặt đã khớp. Đo và ghi missing/null rõ ràng, giữ test âm và bằng chứng BASE. FULL do helper/fixture fan-out phải được ghi là chưa chạy khi task cấm FULL.

SEAM_R10: FAIL missing R2d payload and directed corridor graph; source endpoint gaps exceed 0.5 m; SELECTOR_FULL_SKIPPED
STATUS: NO-GO: thiếu payload/graph bắt buộc, gap vượt giới hạn sửa 0,5 m và selector yêu cầu FULL
