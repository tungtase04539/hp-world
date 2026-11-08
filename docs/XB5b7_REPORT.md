# XB5b7 — Atlas chữ canvas và renderer mặt biển

Đã triển khai hai factory độc lập, chưa kích hoạt trong game. Kiểm thử mới xanh 26/26, red proof thất bại đúng do thiếu factory trên base. Kết quả toàn lượt là PARTIAL vì diag bắt buộc còn lỗi audit kế thừa, selector có hai lỗi kế thừa và brand gate vấp lỗi lexer trong KNOWLEDGE có sẵn; không sửa upstream ngoài allowlist.

## Base, đầu vào và phạm vi

- Archive root / BASE thực: `d0839dc463b79d909dd44fdf265925e02753b589`; lấy bằng `git rev-list --max-parents=0 HEAD`, không dùng nhánh noibo không tồn tại trong hộp. FACTS mô tả host tip `e0509617455658afc03999eab206c68284b02186` trước dispatch; dependency XB5b1 đã có trên base thực.
- Đã đọc primer trước khám phá code; CLAUDE, KNOWLEDGE liên quan, COMMON, XD3_SPEC, FACTS và CONTRACTS. Đã kiểm SHA256SUMS và `check.mjs requires` trước sửa. Hai REQUIRES thực đều tồn tại.
- Input SHA256: COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `582fdb26efca033cb33a0b6f221a85f87147e758725b7705bff8bae97536a973`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; check `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- `content/gfx/sign_system.json` giữ SHA256 `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`. Runtime SYSTEM bằng chính nguồn, trừ trường provenance do generator bỏ. FACTS/source provenance nằm trong `/work/evidence/xb5b7/provenance.json`; KNOWLEDGE và generator có khác FACTS do XB5b1 đã merge, không phải sửa của việc này.
- Chỉ thay tám tệp: hai module mới, test mới, hai fixture mới, báo cáo này, API và một section EOF KNOWLEDGE. Không sửa generated data, protected files, assets, dependency, flags hoặc game hooks. Không push/subagent/cài gói. Mọi commit tiếng Việt có Co-Authored-By yêu cầu.

## Kết quả theo acceptance

1. **Factory và descriptor — PASS cho phạm vi độc lập.** Exports `createStreetSignAtlas(options)` / `buildStreetSigns(plan,options)` được import, gọi và kiểm ABI `meshes/ready/update/frameStats/dispose`. Copy/deep-freeze descriptor đúng COMMON; ID, finite pose/size, type/palette/substrate/words joins được kiểm; không mutate caller. Không gọi producer chưa merge. `sap_cho` là type52 có words=[] và chính sách không biển; không bịa từ để đủ số. Matrix kiểm459cặp (9×51), đồng thời assert52type và no-sign.
2. **Canvas/font/layout — PASS recording, raster thật DEFERRED XB5b.** Nạp9face VI/latin-ext/latin của Be Vietnam Pro700, Baloo2 800, Saira Condensed700; chờ FontFace/FontFaceSet. Be Vietnam Pro800 được tổng hợp từ700 đã đóng gói. Chỉ fillText/strokeText trên scratch sở hữu; drawImage bakes vào page. 33pictogram tự vẽ bằng hình học, không asset mới. Actual glyph left/right/ascent/descent cộng jitter/bleed giữ bounds trong ô; dòng≤18, squash≥0,88; bù aspect size vật lý. Fallback bỏ secondary/thử variant nguồn ngắn hơn/shrink. Blade xếp tiếng trên xuống; jitter seeded. Ộ/Ữ kiểm từ nguồn; Ể/Ỗ không có trong tập từ, dùng inspectGlyphs chỉ đo qua cùng layout, không tạo từ vẽ mới. Recording không chứng minh mực raster/dấu đẹp.
3. **Resource/scheduling/cards — PASS độc lập.** Page/LRU/queue có giới hạn, tối đa4page và một scratch; không canvas/sign. Lease sống pin slot, LRU chỉ loại released; capacity/queue/full budget lỗi rõ. Budget derive BUDGET, trừ wholeUsedBytes và dự trữ scratch/occupancy/buffer CPU+GPU. Fake clock chứng minh4ms slicing giữa measure/stroke/fill; từng lệnh canvas/frame/copy/upload là nguyên tử, overBudgetSlices có đếm. Không dùng wall-clock hộp làm gate. Card của street có cùng từ/fallback với near; T0 chỉ card, gần/xa độc quyền theo radii gốc, quá cull không vẽ. XB2 giữ nguyên.
4. **Readiness/coverage/lifecycle — PASS recording.** Chờ font, vẽ/bake/upload thật, material/buffer và warm registration trước coverage. Renderer có thể đến muộn qua update; thất bại theo ID không suppress legacy. Coverage readiness độc lập camera/setVisible; consumer XB5b8 sở hữu suppression/visibility chung. Context loss xóa coverage, hủy generation cũ; restore nạp/bake/upload và tạo lại tài nguyên, gắn parent cũ; promise cũ không resolve nhầm. Dispose idempotent hủy timer/listener/async stale và giải phóng tài nguyên sở hữu, không dispose tài nguyên dùng chung. Warm dùng registerWarm thật với mesh chứa streetGlow. Đêm chỉ authored lightbox/cube/blade acrylic có lit phát xạ, không PointLight; không thêm variant chương trình theo LOD/đêm.
5. **Contrast — PASS nguồn/ngày, đêm DEFERRED XB5b8.** Test import bảng renderer thật, assert deep equality với15palette XD3 và WCAG2.x bg/fg≥4,5 cho mọi bộ; thấp nhất orange_white=4,7124852586. Không đổi palette âm thầm; lighting/emissive/tonemap cần kiểm lại trong composition.
6. **Red/green, provenance và guards — PASS focused; brand gate toàn lượt FAIL kế thừa.** Test mới commit trước implementation, pristine git archive BASE chỉ nhận test+2fixture nhỏ. Red-final exit1 do ERR_MODULE_NOT_FOUND sign_atlas.js, không phải lỗi môi trường. Green cuối không skip/TODO. Determinism so hai thứ tự và shard1/2/4worker_threads (không phải subagent). Nguồn poles/wires/place/scanner/data/fonts/budget/warm giữ byte. Test gọi scanBrandText không sửa và chặn SVG text/network/emoji trên cả hai module street. check.mjs brands toàn lượt dừng ở KNOWLEDGE vì `Unterminated string at 2397377`; scanner trên bản BASE cho đúng cùng lỗi, phần append không sửa prefix. Scope chỉ allowlist, KNOWLEDGE append-only. Không sửa scanner hoặc chèn ký tự để lách lexer.
7. **Gate tích hợp hộp — PARTIAL.** Diag bắt buộc đã chạy đúng một lần, vào game software/lite, nhưng exit1 vì audit thiếu từ base. Selector cuối và kiểm contract được ghi ở bảng gate dưới đây. World budget/clearance toàn thành phố, raster accents/golden và GPU không được suy từ fixture độc lập.

## Chi phí thực của fixture và giới hạn clearance

`recording-costs.json` được sinh bởi `NODE_OPTIONS=--max-old-space-size=1536 timeout 900s node --import ./tests/net/register.mjs /work/evidence/xb5b7/measure.mjs` (exit0). Dữ liệu là byte backing/typed arrays và số tam giác/drawRange thực; không phải FPS, GPU timing hay VRAM đo trên thiết bị. Matrix tuần tự release lease, maxPages yêu cầu2; renderer dùng fixture9frame pin đồng thời với maxPages mặc định. Các peakCPU có thể khác thời điểm peakGPU; scratch dự trữ vuông lớn nhất trong admission.

| Profile | Cặp / representations | Page peak matrix | CPU peak matrix (B) | Texture GPU peak (B) | Calls gần/xa (9 mặt) | Tris submitted gần/xa |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 459 / 918 | 2 | 35.653.632 | 33.554.432 | 1 / 1 | 18 / 18 |
| T2 | 459 / 918 | 2 | 35.653.632 | 33.554.432 | 1 / 1 | 18 / 18 |
| T2M | 459 / 918 | 1 | 17.305.600 | 16.777.216 | 1 / 1 | 18 / 18 |
| T1 | 459 / 918 | 2 | 2.621.952 | 2.097.152 | 4 / 3 | 18 / 18 |
| T0 | 459 / 459 | 2 | 2.228.736 | 2.097.152 | 1 / 1 | 18 / 18 |

Fixture9mặt resident CPU+GPU gồm buffer hai bản lần lượt T3/T2=34.607.920B, T2M=33.824.560B, T1=8.667.328B, T0=2.166.832B; đều dưới trần instance và whole-profile. Buffer CPU một bản lần lượt1.944/1.944/1.944/7.776/1.944B. Shadow calls/tris=0; active=submitted, perPass3 ghi đúng, không submit biến thể vô hình. Matrix boundsViolations=0; squash thấp nhất0,8800334224; toàn bộ page/texture/canvas/font đã release sau dispose. Trần page mặc định T3/T2/T2M/T1/T0=4/3/1/4/3; wholeUsedBytes hoặc plan reserve có thể giảm tiếp. Metadata/font decoder/driver overhead không được giả nhận là byte đã đo.

Bounds xuất từ bốn góc sau yaw, blade π/2 và offset0,002m, được kiểm với vị trí/UV thực trong buffer. Factory không di chuyển descriptor, không thêm collider/canopy; door/pano/carriageway clearance do XB5b1/producer/composition. Không tuyên bố đã kiểm clearance thành phố hoặc các gate canopy/wire ngoài scope. T0 không bịa street triangle share; tổng world0,4M thuộc XB5b8.

## Red/green và gate commands

Mọi lệnh Node dùng NODE_OPTIONS=--max-old-space-size=1536. Log/metadata tại `/work/evidence/xb5b7/`. Diag dùng thêm preload chỉ để launch Chromium trong container với no-sandbox, viewport640×360 và block service worker; không sửa diag hoặc bỏ assertion.

| Gate | Lệnh / bằng chứng | Exit / kết quả |
|---|---|---|
| Input ban đầu | timeout30 check.mjs inputs; sha256.log/inputs.log | 0; hash khớp |
| Requires trước sửa | timeout30 check.mjs requires; requires.log | 0;2/2 |
| Red cuối trên archive | timeout900 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5b7_contract.test.mjs; red-final.tap/json | 1 dự kiến, thiếu sign_atlas.js |
| Green focused cuối | timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b7_contract.test.mjs; final-green.log (TAP tương đương green-19.tap) | 0;26pass,0fail,0skip,0TODO |
| Diag duy nhất | CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite --port 18279; diag.log/json, diag_box_preload.mjs | 1; audit thiếu kế thừa |
| Inputs cuối | timeout 30s node /work/attach/XB5b7-in/check.mjs inputs; final-inputs.log | 0;5/5 |
| Requires cuối | timeout 30s node /work/attach/XB5b7-in/check.mjs requires; final-requires.log | 0;2/2 |
| Selector preflight | timeout 30s node /work/attach/primer/test_select.mjs --base BASE --json; selector-preflight-final.json | 0;full=false,57/1192 |
| Selector cuối | timeout 1200s node /work/attach/primer/test_select.mjs --base BASE --run; final-selector.log | 1;414pass/2fail/23skip,57file |
| Provides | timeout 30s node /work/attach/XB5b7-in/check.mjs provides; final-provides.log | 0;2/2 và callable proof trong focused |
| Scope | timeout 30s node /work/attach/XB5b7-in/check.mjs scope --base BASE; final-scope.log | 0;8file,fixture5.577B,KNOWLEDGE append-only |
| Brands | timeout 30s node /work/attach/XB5b7-in/check.mjs brands --base BASE; final-brands.log | 1;lexer KNOWLEDGE kế thừa; street guard riêng đạt |
| Whitespace | timeout 30s git diff --check; final-diff.log | 0 |

Diag dùng server riêng127.0.0.1:18279 có timeout, đã đóng trong finally. SwiftShader tier1, hpReady60364ms/start61307ms chỉ mô tả boot; invariants wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside/parkHit/underwater đều0, không JS error. Lỗi duy nhất `git show HEAD:audit/herokit_keep_v1.json` không tồn tại; `diag-base-audit-check.log` xác minh thiếu cả trên BASE. Không chạy generator audit trái scope và không coi diag PASS. Factory chưa kích hoạt nên diag không chứng nhận sign raster/shader mới. Browser đã đóng, không mở lại.

Selector cuối trên đủ8file có `TEST_SELECT pass=414 fail=2 files=57 ms=371441 skip=23`. Preflight full=false, không chạy full fallback. Hai lượt trước chốt chọn49/1192file; lượt02: `TEST_SELECT pass=366 fail=2 files=49 ms=343805 skip=17` chỉ là snapshot21case. Tám file test thêm do worker fixture và docs/KNOWLEDGE;6skip mới đều do uWebSockets thiếu trên máy. Hai failure cuối đã đối chiếu tên/chi tiết với archive base qua `inherited-base-verified.tap` (exit1,3pass/2fail):

- `E10 every pinned Git, host or box input declares its environment contract`:11entry census external-input đã thiếu contract ở base.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: edge có sẵn `js/gfx/street/input.js -> js/gfx/kits/plan.js` của XB5b1.

So base dùng GIT_DIR=/work/repo/.git, GIT_WORK_TREE=/work/base-red, GIT_INDEX_FILE=/work/base-red-index; index riêng read-tree BASE. `inherited-base.tap` là thử nghiệm trước đó thiếu Git, không dùng làm red/inherited proof. Không sửa pin/test upstream. Các skip23 của selector là môi trường kế thừa, không xuất hiện trong focused test mới; không nhận là PASS nội dung chưa có input. `inherited-comparison.json` ghi đối chiếu cuối; `final-gates.json` giữ nguyên command/exit/thời gian thực, không sửa failure thành pass.

## Handoff còn mở

- Host khôi phục audit herokit ở phạm vi có quyền rồi chạy lại diag; sửa census E10 và allowlist XB2a bằng owner tương ứng, rerun selector. Các lỗi này vẫn là failure của gate hiện tại.
- Owner scanner cần giải quyết cách scan Markdown KNOWLEDGE bằng lexer JavaScript: lỗi tại cùng offset trên BASE/candidate. Evidence `brands-knowledge-base.json` chứng minh prefix bất biến và scanner bất biến; không đổi nội dung cũ để làm gate xanh trong lượt append-only.
- XB5b8 nối factory theo per-ID readiness, kiểm suppression độc quyền với legacy, budget toàn world/cell và tương phản đêm/emissive. Chưa import vào registry hoặc bất kỳ game hook nào trong lượt này.
- XB5b cuối dùng một browser composition để xuất glyph-bounds JSON/crops thật choỂ/Ộ/Ỗ/Ữ,9frame/52type (sap_cho no-sign), golden48cell×5profile và OFF matrix theo COMMON. Recording canvas ở đây không thay raster certificate.
- Gate B: GPU frame time/VRAM, màu/look đêm, wire aliasing, T3+T1 flag-off, combined gfx2=1/XB10b+XB2cH,4060+890M phone, bài bench điện thoại OLED Care off theo COMMON và owner review. Tất cả DEFERRED, chưa PASS. Tag/report cũ không đóng gate này.

API chi tiết: `docs/gfx/XB5b7_API.md`. Self-review bắt buộc và các command/exit cuối được lưu `/work/evidence/xb5b7/self_review.md`. Implementation commit `fe2755b`, hardening `30cfca7`, red proof `a7d24fd`; tài liệu/KNOWLEDGE được commit cùng lượt. accept_check chạy sau commit với `/in/task.md`; kết quả lưu accept-check.log/json. Exit0 của accept_check đối với PARTIAL chỉ xác nhận handoff/report, không biến các gate hỏng ở trên thành PASS.

STATUS: PARTIAL: diag thiếu audit herokit; selector lỗi E10/XB2a; brand gate lỗi lexer KNOWLEDGE kế thừa. Raster thật và Gate B thuộc lượt/host tiếp theo.

## Addendum XB5b7FU — polish mặt sau và upload (2026-11-08)

Base của lượt follow-up: `3aeaff9cf1e1911dcb5cbf2bab0cded8490411d1`. Hai tiền điều kiện `side:THREE.DoubleSide` và `attr.needsUpdate=true` có trong `sign_render.js` trước sửa. Chỉ sửa renderer, `tests/gfx_xb5b7_contract.test.mjs` và addendum này; API `createStreetSignAtlas` / `buildStreetSigns` giữ nguyên, factory chưa nối vào game. Các kết quả/lỗi của lượt XB5b7 ở trên là lịch sử, không phải số đo lại trong follow-up.

- Mỗi đỉnh mang `streetRect = [u0,u1]` của entry. Fragment shader dùng `gl_FrontFacing` để lật `U = u0 + u1 - U` trong đúng ô atlas khi nhìn từ sau; màu diffuse và phát sáng đêm cùng dùng UV đã sửa. Hai biển blade ở các ô khác nhau được kiểm cho cả near/card. Giữ một quad, sáu đỉnh/hai tam giác mỗi mặt và số slot; thêm 48 B buffer mỗi biển mỗi page cho một bản CPU hoặc GPU. Dự trữ bộ nhớ được nâng từ 9 lên 11 float/đỉnh, tính cả CPU/GPU trước admission; cache key shader đổi sang phiên bản 2.
- Batch nhớ danh sách có thứ tự `[id, kind, uv]` và số đỉnh đã ghi. Chỉ viết buffer/đánh dấu attribute khi danh sách đổi; cập nhật camera trong cùng LOD hoặc night không upload lại. Ẩn/cull cả page rồi hiện lại khôi phục drawRange từ count; cull một phần hoặc đổi LOD ghi lại batch. `clearBatches()` hủy luôn cache; restore tạo buffer mới và upload một lần. Test đo `attribute.version` cho mọi attribute, gồm `streetRect`.
- Atlas vốn chỉ đặt `texture.needsUpdate` khi bake. Test mới dùng `CanvasTexture` thật, kiểm hai `atlas.update()` rảnh giữ nguyên `texture.version` và số upload; bake thêm entry trên cùng page mới tăng cả hai. Không cần sửa `sign_atlas.js`.

Bằng chứng của lượt này nằm ở `/work/evidence/xb5b7fu/`: `baseline.json`, `baseline-command.log`, `baseline-green.log/json`, `regression-red.log/json`, `focused-green.log/json`. Lệnh nguyên văn `node --test tests/gfx_xb5b7_contract.test.mjs` trên base thiếu ánh xạ bare import `three`; loader có sẵn `tests/net/register.mjs` dùng thư viện vendored, không cài dependency. Với `node --import ./tests/net/register.mjs --test tests/gfx_xb5b7_contract.test.mjs`, baseline đạt 26/26. Bốn test mới chạy trước sửa renderer: 1 pass (atlas đã đúng), 3 fail đúng lỗi rect/upload. Sau sửa đạt 30/30, 0 fail, 0 skip, 0 TODO.

Lượt focused cuối dùng `NODE_OPTIONS=--import=./tests/net/register.mjs node --test tests/gfx_xb5b7_contract.test.mjs`: exit 0, **30 pass / 0 fail / 0 skip / 0 TODO**, gồm kiểm reserve với `maxPages:1`; xem `focused-final.log/json`. Selector chạy `node /work/attach/primer/test_select.mjs --base 3aeaff9cf1e1911dcb5cbf2bab0cded8490411d1 --run`, chọn 49/1202 tệp (`full=no`), exit 1: **`TEST_SELECT pass=415 fail=3 files=49 ms=405277 skip=17`**. Ba failure đã được chạy lại trên archive base và so đúng nội dung assertion trong `inherited-comparison.json`:

- E10 census: 12 external-input entry chưa khai environment contract trên cả base/candidate (`inherited-base.log/json`).
- XB2a isolation: cạnh có sẵn `js/gfx/street/input.js -> js/gfx/kits/plan.js` (`inherited-base.log/json`).
- XB5b5 provenance: pin cũ của `js/gfx/street/wires.js` mong SHA256 `95aa1c45…`, base/candidate đều là `010f8a84…` (`inherited-xb5b5-base.log/json`).

Không sửa ba gate ngoài scope; 17 skip thuộc các tệp khác, không được coi là kiểm đầu vào đã đạt. `selector-final.log/json` giữ exit 1 thật; `scope-review.json` xác nhận đúng ba tệp, báo cáo chỉ append, atlas bất biến. `git diff --check` đạt. Mã/test ở commit `550ebea`; rà soát cuối lưu `self-review.md`. Sau khi commit báo cáo, chạy `node /work/attach/primer/accept_check.mjs --tag XB5b7FU --report docs/XB5b7_REPORT.md --out /work/evidence/xb5b7fu/accept-check.json`, lưu stdout ở `accept-check.log`; check với trạng thái PARTIAL chỉ xác nhận handoff, không biến selector/GPU thành PASS.

**Nghiệm thu hình ảnh GPU thật vẫn OPEN, thuộc XB5b8/XB5b.** Không chạy Chromium/đo hiệu năng trong lượt polish này. Host phải dùng `gpulock` kiểm điện thoại **390×844 CSS px, DPR 3** và PC **1280×720**, xác nhận tương phản chữ đã render **≥4,5:1** cả ngày/đêm và nhìn **từ phía sau một biển blade** (chữ đúng chiều, đúng ô, phát sáng khớp chữ). Kiểm shader source và palette không thay cho nghiệm thu hình ảnh sau lighting/tonemap.

STATUS: PARTIAL — polish XB5b7FU hoàn tất, focused 30/30; selector còn 3 lỗi kế thừa đã xác minh trên base. Nghiệm thu GPU thật vẫn mở cho XB5b8/XB5b.
