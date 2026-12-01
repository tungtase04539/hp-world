# NX14 — hợp đồng audit shader/capture ngoại tuyến

Ngày 2026-11-08. Phạm vi: sửa tín hiệu kiểm tra CPU của shader ghép và fixture capture. APPROACH_NXC miễn checkpoint; đã làm tiếp tới commit.

## Mốc và bằng chứng

- BASE được lưu trước mọi sửa đổi: `18ecac39913ef25059f8f84e64ffb94607ffe9e8` (`noibo` snapshot của hộp).
- Candidate mã/fixture: `112559b366052f1ac97c3660402cbec28a0c6f85`. Commit báo cáo kế tiếp chỉ thêm tài liệu; SHA cuối được lưu trong `/work/evidence/nx14/final-state.json`.
- Cây candidate được nhận diện thêm bằng SHA-256 từng tệp và đối chiếu hợp đồng trong `contracts-candidate.json`; không dùng SHA tự tham chiếu của báo cáo.
- Bằng chứng thô, cả lần đỏ và các lần rà soát chưa đạt, nằm tại `/work/evidence/nx14/`. Kết quả cuối: `audit.json`, `green/owned-final-71.log`, `test-select-final-run.log`, `contracts-candidate.json`, `scope-final.json`, `self_review.md`, `accept-check.json`.

## Đỏ trước sửa, xanh và đột biến

Chỉ overlay tệp test mới lên BASE trước sửa implementation. `base/red-overlay-state.json` ghi HEAD, trạng thái và diff implementation rỗng; `base/red-overlay.test.mjs` giữ nguyên bản bốn test lúc đó. Import được hoãn trong test và chỉ gọi API đã tồn tại; lỗi import không được dùng làm bằng chứng đỏ.

| Test/fixture | BASE | Candidate |
| --- | --- | --- |
| `NX14 generated target provenance`: const `generated`, producer thay common rồi consumer sửa marker | FAIL: `found,missing`; mong `found,self` | PASS: `found,self` |
| `NX14 inline producer on a cannot satisfy b` | FAIL: `found,self`; mong `found,missing` | PASS: `found,missing` |
| Dead const, bỏ producer | PASS: `missing` | PASS: `missing` |
| Inline producer cùng receiver, control | Đã PASS trên BASE; không tính là bằng chứng đỏ | PASS |
| Fixture capture nguyên gốc | FAIL: camera sáu phần tử, không projection; `camera differs: base matrix missing or not 16 elements` | Fixture mới có đủ hai matrix 16 số hữu hạn, PASS |

Bằng chứng: `base/red-overlay.tap` (2 fail, 2 pass), `base/original-tests.tap` (lỗi capture nguyên gốc và 8 target thiếu). Baseline audit: 249 found / 8 missing / 15 dynamic / 18 self. Không thay kỳ vọng revision/manifest hay nới real-tree gate.

Candidate bổ sung các đột biến producer/consumer/order: khác receiver hoặc shader stage, producer sau consumer, tự trích replacement argument, const chết, hook không gọi/khác tham số/gọi muộn, kết quả replace bị bỏ, return/throw và nhánh/vòng lặp không tới, rebinding/shadowing, target bị đổi, producer bị đổi, marker đã bị xoá. Chúng tiếp tục `missing`. Missing include dạng literal/regex vẫn `missing`, kể cả có bản sao trong replacement text.

Alias chuỗi là snapshot; alias object phải chỉ cùng đối tượng. Test bao phủ chained replace, regex substitution `$1`/`$&`, replaceAll, split/join, constants/templates/arrays và import alias/namespace. Sửa mảng đã import qua alias/namespace hoặc sửa captured scalar không được chứng minh bằng literal cũ. Regex nhìn ranh giới toàn chuỗi/unknown neighbor được giữ unresolved khi không đủ nguồn. Các lần rà soát phát hiện và sửa những ca này được giữ trong evidence; không dùng kết quả trung gian để chứng nhận cuối.

## Cách chứng minh nguồn shader

`patch_audit.mjs` dùng AST và đồ thị nguồn có giới hạn; không thực thi/import module shader runtime. Audit chỉ import Three đã chỉ định như trước. Không có danh sách cho phép theo file/token/failure ID và không dùng toàn bộ inserted string làm whitelist.

- `found` vẫn chỉ việc target hiện diện trong corpus Three thực tế. `self` cần target xuất hiện trong input trước consumer qua assignment/call được nối cùng receiver/hook chain.
- Hợp thành literal/template/const/import, hàm trả chuỗi, mảng join, alias, previous-hook `.call`, constructor và clone được đọc từ source. Initializer ShaderLib toàn cục cần đúng material type, ánh xạ constructor đọc từ vendor AST và invocation sớm hơn trong cùng entry module.
- Diagnostics giữ producer file/line, call/installation anchors, consumer receiver/line và thứ tự. Điều kiện nguồn được ghi cùng anchor. Đây là chứng minh một đường nguồn có thể tới consumer; không tuyên bố bao phủ mọi đường chạy hay biên dịch GPU.
- Regex wildcard chỉ đi qua phần chưa biết khi alphabet phù hợp được chứng minh từ source; fixed tokens vẫn phải đến từ input đã nối. Capture substitution và phần input bị xoá không được tái dùng làm marker cũ.
- Giới hạn: depth 48, 6000 bước mỗi target, 32 biến thể, 500000 ký tự, 128 module AST. Cú pháp/side effect ngoài bộ đọc hữu hạn giữ `missing` với `resolution.state=unresolved` và source anchors; audit có unresolved trả `resolution=PARTIAL`, CLI vẫn thất bại. Không đổi known missing thành dynamic để làm xanh.
- Cả 15 dynamic diagnostics của BASE được giữ nguyên từng file/line/expression/operation. Chúng là diagnostics cố ý có sẵn, không phải 15 composition mới được miễn gate.

## Producer–consumer thực tế

Bảng đầy đủ 26 hàng `self`, receiver và mọi anchor: `provenance-pairs.json` và `audit.json`. Những cặp chính được real-tree test kiểm trực tiếp:

| Consumer | Producer / nguồn đã nối | Thứ tự/receiver |
| --- | --- | --- |
| `js/gfx/surfaces/ground.js:12`, `vec3 luClass(float c,` | Transform `js/landuse.js:694`, literal source:568 | Previous hook ở ground:10, nối hook landuse:740, rồi chain `sh.fragmentShader` |
| `js/gfx/surfaces/road.js:15,16` | `js/roadtex.js:575`, source:302 | Previous hook road:13 rồi sửa vertex shader |
| `js/gfx/surfaces/road.js:38` | `js/roadtex.js:576`, source:478 | Weather block đã nằm trong fragment shader sau previous hook |
| `js/gfx/surfaces/road.js:43` | `js/roadtex.js:578` | Phần roughness đã được producer thêm trước |
| `js/gfx/surfaces/road.js:51,52,53` | `js/roadtex.js:577`, source:493 | Puddle/environment block cùng fragment receiver, theo chain |
| `js/cityx_materials.js:50` | `js/citygen.js:559`, source:570,572 | Prior callback ở CITYX:45; kiểm nguồn của hai đoạn GLSL sinh thêm |
| `js/act3d/chess-fx.js:21` | `js/post.js:76` | Initializer main:125/post:100 trước activation main:945 → life:424 → board-boot:28 → seat:107; đúng library/material |
| `js/gfx/veg/tree_season.js:79,82,84,90,91,108,111,120` | Các transform `js/trees.js:1945,1955,1958,2045,2046,2050,2051` | Cùng material qua hook cây đã nối; mỗi match giữ đúng span nguồn |
| `js/net/remote_avatars.js:127,128` | `js/models_kit.js:1360,1361` | Material nguồn và prior callback được nối |
| `js/gfx/water/water2.js:26` | `js/water.js:258` | Cùng hook chain |
| `js/gfx/xb4_install.js:352` | Shader source `js/daynight.js:115` | Đối số `bindLegacySky` → material.fragmentShader |
| `js/weatherfx.js:76` | Vertex literal `js/weatherfx.js:29` | ShaderMaterial trực tiếp |
| `js/citygen.js:535` (hai target) | Literal GLSL chuyển vào helper source:525,577,590,695,812 | Tham số `src`, consumer thứ hai nhận output consumer thứ nhất |
| `js/jobs4/food/stages.js:76` | Literal receiver tại cùng dòng | Input literal có thật, không lấy replacement argument làm bằng chứng |

**Unresolved real-tree rows: 0.** Kết quả cuối: revision186, 249 found / 0 missing / 15 dynamic / 26 self; `resolution=complete`, `unresolved=[]`. Test mutation trên ground giữ producer/consumer/hook khác nhau ở trạng thái missing. Fixture unknown factory chứng minh ngược lại: unresolved vẫn missing, có anchor; không được bỏ gate.

## Ma trận hợp đồng capture (fixture tổng hợp)

Tất cả test gọi trực tiếp `conditions`/`compare` của comparator bất biến. Metadata và PNG do fixture tự tạo bằng Node; không sử dụng ảnh/golden có sẵn hay shader render. Hai tier1/3 có base, candidate và fresh noise độc lập ở thư mục riêng.

| Điều kiện | Fixture dương / kết quả âm |
| --- | --- |
| Camera và projection | Mỗi array đủ16 số hữu hạn; thiếu một bên, null, 6/17 phần tử, NaN/Infinity/string đều bị từ chối |
| Epsilon | `MATRIX_EPSILON=1e-6`; nửa epsilon và ±epsilon đạt, ngay trên epsilon trượt, kiểm tại ô có giá trị0 tránh sai số trừ quanh1 |
| Protocol/support | `X0aFFUFUFU-1`, available, missing=[]; mismatch protocol, thiếu support, degraded bị từ chối |
| Boot và ổn định | complete, fatal=null, compileClean, stable; mỗi đột biến incomplete/fatal/unclean/unstable bị từ chối |
| Identity | Renderer mode, asset mode, camera pose, GPU, GL renderer, tool identity, NPC visibility, seed và tier khớp; từng mismatch bị từ chối |
| Render setup | width128, height96, pixelRatio1, canvasAntialias=false, sceneSamples0; size/ratio mismatch và MSAA khác0 bị từ chối |
| State | Hour21, exposure4, tone5, output srgb; từng mismatch bị từ chối; weather state/cloud/precipitation/wetness/wind/fog kiểm riêng |
| Candidate và fresh noise | Mọi mutation metadata áp dụng riêng cho cả hai lane và kiểm hai chiều |
| CIEDE2000 | Giữ ba published reference pairs và identity/symmetry |
| Raw/noise gate | Giữ mean≤1, p95≤3, fresh same-tier noise mean<1; không trừ noise hoặc mượn noise tier khác |

Hai **compatibility observations** đã kiểm bằng comparator gốc, không âm thầm sửa hay nhận là rejection:

1. Với protocol `X0aFFUFUFU-1`, **cả hai bên thiếu projection vẫn được chấp nhận**. Một bên thiếu bị từ chối. Tất cả fixture dương NX14 vẫn có projection hợp lệ.
2. `captureSupport.status=available` vẫn được chấp nhận khi `missing` không rỗng. Tất cả fixture dương NX14 vẫn dùng `missing=[]`.

Synthetic pixel proof: candidate/base ΔE mean=0.3735821848635348, p95=0.3735821843147278; fresh noise mean=0.37197786483372847, p95=0.37197786569595337, cho cả T1/T3. Đổi candidate hoặc noise sang pixel255 cho ΔE≈43.9567 và trượt đúng lane; noise seed mismatch cũng trượt. Giá trị gốc được test ghi vào log. Đây là chứng minh fixture CPU, không chứng nhận parity r160/r186, hình ảnh, hiệu năng hoặc Gate B. Capture degraded không được nhận parity.

## Kiểm tra cuối và TEST_SELECT

Lệnh owned bắt buộc:

```sh
timeout 300s node --test --test-concurrency=1 tests/nx14_shader_contracts.test.mjs tests/gfx_patch_audit.test.mjs tests/gfx_capture_gate.test.mjs
timeout 120s node tools/gfx/patch_audit.mjs --three ./lib/three.module.js --json /work/evidence/nx14/audit.json
```

Kết quả: 71/71 (18 provenance + 13 shader audit + 40 capture), 0 skip/TODO, exit0; audit exit0, không missing/unresolved. `green/owned-final-71.log/.exit` và `audit.log/.exit` giữ đầu ra.

Selector được preview `--json` **trước** `--run`: `full=false`, 28/1201 tệp. Cả kế hoạch ban đầu và kế hoạch cuối được giữ. Không chạy full suite.

```sh
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

`TEST_SELECT pass=279 fail=1 files=28 ms=334312 skip=14` (exit1). Chỉ `tests/e10_hermetic_census.test.mjs` thất bại; toàn bộ test sở hữu xanh.

Lỗi census E10 được tái hiện trên source BASE lưu riêng: 3 test thực chạy, 2 pass/1 fail, cùng 12 đường dẫn test external-input đã có sẵn. `base/e10-reproduction.json/.tap` lưu command/exit1 và `actualTestsRan=true`. Không sửa các tệp ngoài scope. Những skip trong selector thuộc test không sở hữu, do input môi trường vắng; toàn bộ test NX14 vẫn thực chạy, không skip/TODO. Các tiến trình Node test lồng nhau của selector/accept_check và script tái hiện xoá `NODE_TEST_CONTEXT`; bằng chứng kiểm số test thực chạy, không chỉ exit code.

Một lượt selector khi đang rà soát từng ghi thêm lỗi shader do bộ đọc captured scalar quá bảo thủ. Đã sửa bằng thứ tự connected write trong invocation và chạy lại owned/selector cuối; log trung gian giữ nguyên. Không gán lỗi mới đó thành lỗi inherited.

## Hợp đồng, phạm vi, tự kiểm

- BASE REQUIRES: đủ8 regex đều khớp trước sửa, có match/line/hash tại `base/contracts.json`. Candidate Provides: đủ8 regex có source-match assertion và tên/kết quả behavior test tại `contracts-candidate.json`.
- `parse` và `walk` giữ byte-for-byte, cùng chữ ký, AST Acorn/loc, parent và thứ tự duyệt. Fixture `parser-contract.json` được lấy từ BASE; test so toàn AST/traversal và function hashes. Import từ fresh Node không truy cập browser hoặc chạy audit CLI.
- Giữ dạng return hiện có của files/extract/insertedTexts/checkTargets/audit/webgl1Matches; chỉ thêm provenance/resolution và optional source context sau các tham số cũ. `webgl1Matches` và `files` giữ nguyên thân hàm.
- Comparator/capture/shots, epsilon, thresholds, Three186, runtime shader producers, manifest và pins byte-identical. Scope kiểm cả diff BASE, staged, unstaged và untracked, gồm fixture mới; không chỉ dựa diff stat. Bằng chứng ở `scope-final.json`, `contracts-candidate.json`, `diff-check.exit`, `diff-stat.txt`, `self_review.md`.
- `timeout 120s node tools/ci_brand_grep.mjs --json`: exit1 giống BASE, hai hit inherited giữ nguyên, zero new. Changed-file `brandHits` bằng0 trên mọi tệp sở hữu; bằng chứng `brand-final.json`, `brand-comparison-final.json`, `changed-brand-final.json`.
- Không thay Activities/chess Board v1/fishing-kite split, runtime/world/render/assets/data, thư viện, loader/CI/package hay orchestration. Không cài dependency, không gọi dịch vụ trả phí/network, không dùng sub-agent; không push.
- CPU Node fixtures không có chứng nhận GPU/ảnh/parity Gate B. Không thay render/world nên diag/Chromium không áp dụng; không dùng số khung hình CPU để kết luận hiệu năng.

## NX14 (2026-11-08)

Ghi chú sau sẵn để integrator append **chỉ tại EOF** của KNOWLEDGE.md; tệp đó giữ read-only trong hộp.

- Audit shader ngoại tuyến phân biệt corpus Three với text do cùng receiver/hook chain sinh trước consumer. Const/import/template/chain cần chứng minh nguồn, receiver, thứ tự; text cùng tên ở nơi khác hoặc producer chết/muộn không làm self. Missing built-in include vẫn trượt; unknown composition giữ missing/unresolved và PARTIAL, có source anchors. Không thực thi module shader runtime.
- BASE18ecac39913ef25059f8f84e64ffb94607ffe9e8 có8 missing; NX14 có0 missing, 26 self, giữ15 dynamic diagnostics. parse/walk và comparator/capture/Three186 bất biến. Report/evidence: docs/NX14_REPORT.md, /work/evidence/nx14/.
- Fixture capture phải có camera và projection mỗi array16 số hữu hạn, epsilon1e-6, protocol hiện hành, support available/missing=[], identity/state/render setup khớp, MSAA0 và fresh noise cùng tier. Comparator hiện vẫn nhận cả hai thiếu projection dưới X0aFFUFUFU-1 và support available với missing không rỗng: hai compatibility gaps được ghi rõ, không coi là rejection.
- 71 test owned CPU đạt; synthetic raw/noise proof không chứng nhận parity/GPU/perf/Gate B. Full noibo CI và hardware QA thuộc host; census E10 inherited được tái hiện BASE.

STATUS: GO
