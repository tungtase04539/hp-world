# RSEAMR — cao độ seam vành 6 km

Ngày chạy: 2026-11-13, hộp Linux CPU; bắt đầu 17:09:16 UTC. Ring O0 vẫn OFF. Kết quả chỉ xác nhận dữ liệu và hình học ngoại tuyến; không suy runtime fit, GPU hoặc chấp thuận của owner.

**Kết luận lượt: NO-GO do selector đã tự mở Chromium qua biến môi trường được kế thừa. Dữ liệu seam đạt gate; vi phạm quy trình không được đổi thành GO.**

## Pin và nguồn

- BASE của snapshot noibo: `8ffd1e1cf20de73f65fb31c9b4d06b979d57098d`.
- Merged ref `fix/RSEAM` tip `0e5857b19`, parent `0dcbe4eba`; bốn blob đính kèm khớp trước khi chép nguyên. Commit nhập: `4abdd5a5c73b6c4d6941fd692f0e2db1e154f068` (`merge fix/RSEAM 0e5857b19`).
- BASE có API/hình học RSURFR và đính chính đo thời gian RSURFRFU trong `docs/RSURF_REPORT.md`. Source REQUIRES/REQUIRES_NOT: 17/17 PASS trên `git show "$BASE":path`, RegExp m. Snapshot phẳng chỉ có commit gốc `base`; REQUIRES_LOG là kiểm tra host điều phối. Không đọc/ghi queue/deps/log marker để giả tạo chứng cứ merge.
- SHA-256 `surface.mjs` tại BASE, tính từ Git và khớp checkout: `b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34`. Không gõ hash này vào generator; generator tiếp tục tính bằng `git show BASE`.
- API RSURF dùng R0 đã commit, không cần CSV. Không cài phụ thuộc, gọi mạng ngoài, tác tử con, paid API, push hoặc deploy. Ràng buộc không browser đã bị vi phạm ở selector; xem mục sự cố dưới đây.

Bằng chứng: `requires.json`, `attachment.json`, `ports.json`, `census.txt` trong `/work/evidence/`.

## Thay đổi và quy tắc

Giữ API/CLI, sampler khoảng cách, cache, workers và validator của fix/RSEAM. Rebase đúng một literal BASE trong tool. Sample class gọi `portSurfaceKind(port)` và `sampleSurfaceY(cell,x,z,{kind})` của RSURF; graph không đồng nghĩa road. Cache fingerprint chứa BASE và SHA mới cùng closure/input cũ.

Khi một phía là terrain-fallback/none hoặc dxz null, dy=null và ok=false; y, yTerrain và dxz được giữ để chẩn đoán, chỉ làm tròn khi serialize. Validator bắt dy hữu hạn giả với fallback/none/dxz null, ok=true với dy null trên cổng gated, dxz quá endpointM trên cổng ok và pin source của cell khác sources.surfaceSha256 dù vẫn đúng định dạng SHA. Hai cell phân biệt đã dựng vẫn dùng gate cũ, không snap hoặc nới tolerance.

“Có chiều cao” = dy hữu hạn, cả hai ySource trong road/alley/deck, cả hai dxz hữu hạn ≤ endpointM và dy ≤ heightM. CLI, pre.json và test đầu tiên cùng kiểm định nghĩa này. `cells[key].surfaceSha256` theo TASK 6 là pin source surface.mjs tại BASE của consumer; digest nội dung cell do surfaceCellSha256 vẫn phục vụ xác thực cache riêng. R2aR–R2dR so y RSURF của OWN key với đúng a.y/b.y mang OWN key đó.

Tolerance giữ nguyên export `tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE`: endpointM=1/20+0.1=`0.15000000000000002` m; heightM=0.03+2^(floor(log2(10900))-23)=`0.0309765625` m. Block sidecar giữ hai số chính xác và source anchor theo schema gốc.

## Census, probe và sidecar

Census không drift: 950 ringB, 558 FACING, 152 cell phân biệt; SHA cell-key list `4b31bbdada103ab214fd10b1c8910a82225353dc62f34d9ba2feccd0aea178f2`. Không FACING bridge hoặc layer khác 0. SHA raw seams và sorted FACING ID khớp giao việc; đầy đủ trong ports.json.

| Quadrant | ringB | FACING có chiều cao | gated/pass | bytes | SHA-256 sidecar |
| --- | ---: | ---: | ---: | ---: | --- |
| nw | 252 | 142 | 142/142 | 89729 | `b794049a11af2fc10c8b50df24addfebfc2e3028afd7bfb6285ceaae14397bf0` |
| ne | 208 | 120 | 120/120 | 85872 | `ebe5b5126074c0cddc453370048b62da259ac8fdee64101c34ca92eadd036d7d` |
| sw | 166 | 116 | 120/120 | 58958 | `3db88395d02e17ad6ce219566591adf728ff435d10b5794b2e078a873aa61a30` |
| se | 324 | 180 | 180/180 | 117377 | `0b393c70ca454e991ecb7f6a66a75f12f798b542e72d5c450d3eb578e0ebb53c` |

Bốn JSON giữ tất cả ID, sorted keys, LF, số đo 0.001 m, không timestamp/host path, mỗi file <1 MiB. host.json = [].

PRECONDITION hoàn tất 2026-11-13T17:13:21.359Z, trước T+30 và trước full run: 4/4 probe có chiều cao mặt thật, host=0, 8 cell. Hai reject là ID FACING đầu tiên của NW/SW nên tập probe chỉ cần 4 ID sau khử trùng. Probe retest cuối p95=912.858 ms/cell; projection sơ bộ hai lượt 152 cell/2 worker=2.313 phút (đo tool ngoại tuyến, không phải full R2).

| Reject port | a key / role / y / class / dxz | b key / role / y / class / dxz | dy | ok |
| --- | --- | --- | ---: | --- |
| `seam:00087504a170b1f6ac264595` | -3,-14 / r1:nw / 29.077 / alley / 0 | -3,-15 / r2:nw / 29.077 / alley / 0 | 0 | True |
| `01301338ef24aedfbafb628b` | -13,7 / r2:sw / 2.118 / road / 0 | -12,7 / r1:sw / 2.119 / road / 0 | 0.001 | True |

RING_SEAM_PRECONDITION: 558/558 have a height
RING_SEAM_GATE: PASS 562/562 host=0
RING_SEAM_DET: PASS c47ccea193497bb5f9a1802a5f8267b328a359d7e53a947cd3dec91687f82413

Sau bổ sung validator pin-consistency, đã chạy lại hai lần độc lập với cache fingerprint mới; bốn JSON giữ nguyên byte so với cặp đầu. Cặp đầu PASS được giữ ở det-before-pin-validator.json và *-before-pin-validator.log. Hai run cuối có cache thư mục riêng, cùng fingerprint `9b053d24c31d7431312de92d2a50f60cd71f26b0adbd8bb7cf188bce8a0078d7`; mỗi lượt dựng 152/152 cell, không tái dùng cache. Các digest cell-content độc lập được lưu ở first-cell-digests.json và again-cell-digests.json.

| Nhóm | road | alley | deck | terrain-fallback | none |
| --- | ---: | ---: | ---: | ---: | ---: |
| FACING (1116 phía) | 436 | 680 | 0 | 0 | 0 |
| Non-FACING (396 phía) | 166 | 226 | 2 | 2 | 0 |

Số đo thô từ cache đã kiểm digest (không dựng cell): FACING dy max/p95=0.0016514970175576238/0.0015014031991622545 m; dxz max/p95=0/0 m. Non-FACING dy max/p95=1.2338430420033575e-05/1.2338430420033575e-05 m (4 cặp); dxz max/p95=6.102132500209096/0 m. Mọi y/dxz/dy/yTerrain sau làm tròn khớp sidecar đã commit. Bằng chứng raw-port-measurements.json.gz, raw-measurement-summary.json; lệnh audit lấy mẫu lại cache, exit 0.

Số đo sidecar đã làm tròn 0.001 m: FACING dy max/p95=0.002/0.002 m; dxz max/p95=0/0 m. Non-FACING 392 port: 388 cùng cell, 4 cặp gated đều pass; dy max/p95=0/0 m (4 cặp), dxz max/p95=6.102/0 m (396 phía). Hai SE radial port của way 631135171 có một phía fallback, b=null, dy=null, ok=false; chúng không FACING, không có hai cell để gate và không được tính có chiều cao. Không bỏ ID hoặc biến terrain thành mặt thành công. Chi tiết diagnosticPorts ở gate.json.

Trên BASE, OWN predicate của SW gán -13,7 là r2:sw và -12,7 là r1:sw; bảng trên giữ vai trò từ sectors hiện tại. Retest sau bổ sung validator pin consistency hoàn tất 2026-11-13T17:39:23.701Z; sample/kind/geometry không đổi. pre.json giữ metadata initialCompletedUTC và số đo retest cuối; pre-initial-record.md giữ record sớm đã được ghi trước đó; pre-initial-cache-replay.json và pre-initial-cells.json.gz giữ replay và tám cell cache thô trước T+30, không dựng lại.

## Thời gian và bộ nhớ ngoại tuyến

| Run | cells | workers | setup ms | ms/cell p95 | ms/cell max | peak RSS KiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| first | 152 | 2 | 2423.528 | 1088.566 | 2104.126 | 1378220 |
| again | 152 | 2 | 2981.014 | 1222.009 | 2276.841 | 1316644 |

RSEAM_MS_PER_CELL p95=1222.009 max=2276.841 n=152 workers=2

p95 dùng nearest rank ceil(0.95*n); chọn lượt p95 chậm hơn cho dòng tổng. first-metrics.json/again-metrics.json giữ ms, RSS và maxRSS từng cell. Đây là chi phí build surface của tool, không phải FPS hoặc ngân sách runtime.

## Kiểm thử và lệnh nghiệm thu

Bash bật pipefail; dl(){ timeout -k 5 "$@"; }. Mỗi exit thô lưu *.exit; regression-exits.json giữ lệnh/exit.

| Check | Lệnh / giao thức | Exit / kết quả | Evidence |
| --- | --- | --- | --- |
| A0/A1 | git show BASE + RegExp m; ringBPorts census | 0; 17/17, 950/558/152 | requires.json, ports.json |
| A2 | dl 900 node tools/data/ring_seam_heights.mjs --out "$OUT/scratch/pre" --ports <4 IDs ở ports.json> | 0; 4/4 | pre.json, pre.log |
| A3 red | detached BASE + đúng test mới; dl 300 node --test --test-reporter=tap tests/ring_seam_heights.test.mjs | 1 (đỏ mong đợi); first assertion missing 558/558 | red.tap |
| A3 final | dl 300 node --test --test-reporter=tap tests/ring_seam_heights.test.mjs | 0; 14 pass/0 fail/0 skip | final.tap |
| A4 first/again | dl 3600 node --max-old-space-size=4096 tools/data/ring_seam_heights.mjs --out "$OUT/scratch/{first,again}" --workers 2 (hai lệnh độc lập) | 0/0 | first.log, again.log, *-metrics.json |
| A4 determinism | dl 180 node tools/data/ring_seam_heights.mjs --check "$OUT/scratch/first" "$OUT/scratch/again" | 0; PASS | det.json, det.log |
| A5 | validateSidecar + census hasSeamHeight + ySource histogram | 0; 562/562, host=0 | gate.json, host.json |
| A6 fence | git diff --exit-code BASE -- <đủ paths A6>; SHA mọi pre-existing CITYX và mapdata | 0; 130/130 SHA giữ nguyên | inert.json, inert.diff |
| A7 explicit | dl 1800 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 <đủ tệp/glob A7; lệnh ở regression-exits.json> | 1; 136 pass/6 fail/2 skip | regression.tap |
| A7 BASE comparison | cùng tệp A7 trên detached BASE, trừ test RSEAM chưa tồn tại | 1; 122 pass/6 fail/2 skip; 6 fail giống | regression-base.tap, regression-comparison.json |
| A7 brand | dl 300 node tools/ci_brand_grep.mjs | 0; 0 hits/77 allowed/0 stale | brand.log |
| A7 selection | dl 180 node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache | 0; full=false, 94 files | selection.json |
| A7 selected run | env -u CHROME_PATH -u PW_PATH HPW_TEST_CONC=2 TMPDIR="$OUT/scratch/tmp" timeout -k 5 2400 node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache | 1 | selector.log, selector-comparison.json |
| A7 staging rerun | env -u CHROME_PATH -u PW_PATH TMPDIR="$OUT/scratch/tmp" dl 1200 node --test --test-reporter=tap --test-concurrency=1 test/nx111_ride_cadence.test.js test/nx111_social.test.js test/nx112_u18_cohort.test.js (cwd server) | 0 | selector-index-fixed.tap |
| A8 | WRITE_SET + Provides RegExp m + git diff --check | 0; 8 files, 9 Provides | contracts.json |

A6 Pages chạy SAU feature commit `cf5f13c0a6650561f3a169edb50da6323dd123c8`, đủ HEAD/BASE × none/--with-cityx, luôn --out trong scratch.

- none: CLI HEAD/BASE exit 1/1; actual lists giống; planned 2021 paths giống, không ring_seam; 3475 lỗi plan giống BASE. List SHA-256 `738c5a062d8c890348dd8640e04254cd1dd6a52bda1a4cbe11d2a99260d5fd49`.
- with-cityx: CLI HEAD/BASE exit 1/1; actual lists giống; planned 2130 paths giống, không ring_seam; 3476 lỗi plan giống BASE. List SHA-256 `65a47d381e0226857a4d5ad6219f0aeb441b8efe38a36ff952f17f9ff7ece42d`.

Build phát hành có lỗi nền nên không tạo artifact; so cả exit, actual list và kế hoạch không rỗng để tránh chứng cứ rỗng. Chi tiết pages.json và pages-*-files.json; không thay build_pages hoặc source manifest.

Sáu lỗi explicit giống hoàn toàn BASE sau chuẩn hóa đường dẫn repo, cùng test name/code/error:

- E10 every pinned Git, host or box input declares its environment contract.
- NX225 real E10 census passes every assertion with an empty missing list.
- NX225 real NX20 census passes by test name.
- real deck-aware core, Float32 round trip and ordered extension retain upstream semantics.
- R1b index pins committed inventories and every payload descriptor.
- R1c committed index and inventory hashes agree.

Ba lỗi E10/NX225 do pin tests/pages/txp2c_modules.test.mjs chưa có environment contract; float strict lệch một ulp; R1b/R1c pin Git lịch sử không có trong snapshot. Skip hiện có: R0_OV không set, R0_ATTACH không set. NX78 chạy ở hộp này không có prlimit ENOENT. Không sửa các owner/read-only files.

`TEST_SELECT pass=1197 fail=61 files=94 ms=1866271 skip=22`

Selector giữ nguyên 61 failure events thô. Đối chứng: 61 events đã phân loại, 54 cặp name/file kế thừa (57 events), 4 lỗi staging đã qua focused rerun; còn 0 lỗi chưa đối chứng. Bốn lỗi NX111/NX112 xuất hiện vì sidecar mới đã staged nhưng chưa ở HEAD; đã bỏ staging giữ nguyên working bytes, chạy lại đúng ba file, không gọi chúng là inherited. selector-index-fixed.tap/.exit giữ bằng chứng. BASE replay chỉ chạy các file selector đã fail; lượt replay server đầu không có liên kết đến phụ thuộc cấp sẵn được loại khỏi so sánh (selector-base-no-deps*, base-dependency-setup.json). Lượt NX152 hợp lệ dùng chính server/node_modules cấp sẵn qua symlink tạm ngoài repo, không cài/sửa phụ thuộc. Có một attempt selector bị dừng vì browser và một attempt hoàn tất sau gỡ biến browser; không giấu attempt đầu. Chi tiết tên, mã và raw logs tại selector-comparison.json và selector-base.tap.

Test đầu giữ nguyên tên/thông báo yêu cầu, guarded import chỉ bắt ERR_MODULE_NOT_FOUND của chính tool. Red có 1 pass/13 fail/0 skip, đỏ vì thiếu sidecar/tool (assertion), không SyntaxError/MODULE_NOT_FOUND. Final 14/14 và các test cũ xanh; thêm fallback forgery, hai reject, BASE/surface provenance và tolerance chính xác. Lượt test đầu phát hiện expected -0 khác JSON 0; chỉ chuẩn hóa expected điểm serialize, không đổi số đo/tolerance. Bằng chứng thất bại giữ ở final-rounding-failure.tap.

## Sự cố ràng buộc không browser

Lượt selector đầu kế thừa CHROME_PATH/PW_PATH do môi trường hộp cung cấp. Fixture tests/v2/fixtures/nxjc/rendered.test.mjs tự bật runProbe và mở Chromium; đây là sai sót của tác tử khi không gỡ hai biến trước khi chạy selector. Đã phát hiện và dừng 17 tiến trình thuộc selector/browser, có kiểm ancestry và crashpad của đúng lần mở. browser-incident.json lưu lý do, PID/ownership và thời điểm; selector-browser-aborted.log/.exit giữ attempt bị dừng. Không dùng kết quả browser làm bằng chứng seam, GPU hoặc runtime.

Attempt kiểm tra hoàn tất dùng env -u CHROME_PATH -u PW_PATH, để fixture native-only tự báo ENV skip theo code gốc. Sự cố lịch sử vẫn là FAIL bắt buộc trong self_review.md và cấm STATUS GO. Không thay test hoặc tool của owner để che vi phạm.

## Phạm vi và bàn giao

Chỉ tám tệp thuộc WRITE_SET: tool, test, hai tài liệu và bốn sidecar. Không sửa RSURF, ring_a, js/server/lib/assets hoặc KNOWLEDGE.md. docs/ring/RSEAM.md ghi đầy đủ cách consumer kiểm source SHA và đúng phía OWN; không so y OWN với phía đối diện. Chưa bật importer hay đóng gói ring_seam trong Pages. Provides 9/9 PASS.

Scratch và detached BASE được gỡ sau khi lưu bằng chứng; evidence ngoài repo nằm trong /work/evidence, báo cáo này có bản cùng byte tại /work/evidence/RSEAM_REPORT.md. Self-review cuối ở /work/evidence/self_review.md.

## RSEAMR (2026-11-13)

Port source chỉ là xuất xứ inventory, không phải class hình học. Precondition phải chứng minh mặt thật, khoảng cách endpoint và dy trong tolerance; y terrain hữu hạn không chứng minh đã có seam. Pin source surface.mjs và digest nội dung cell phục vụ hai mục đích khác nhau: hợp đồng consumer so source SHA của BASE, cache kiểm cell-content digest. Kiểm serialize cần nhận biết JSON chuẩn hóa -0 thành 0. Khi công việc cấm browser, phải gỡ CHROME_PATH/PW_PATH trước cả selector: native-only fixture có thể tự bật bởi môi trường hộp.

## Review RSEAMR

The RSEAMR data was reviewed and merged: all four sidecars retain 950 ports,
558 FACING heights, and the recorded 562/562 gate pass. RSEAMRFU computes the
working-tree surface SHA-256 and checks committed per-cell pins without Git
history. Sidecar `base` remains an informational box snapshot id, not a noibo
commit; sidecar bytes are unchanged. A selector rerun must unset `CHROME_PATH`
and `PW_PATH`. The verdict below records the historical RSEAMR browser incident;
it does not change the reviewed data's acceptance.

STATUS: NO-GO: prohibited browser launched by inherited selector environment
