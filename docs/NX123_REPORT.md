# NX123 / NYAb — Rạp Tháng Tám

Builder độc lập trong `js/lm/rap78.js`, chưa đăng ký vào game. NYAf/NX142 sở hữu đăng ký, thứ tự gỡ hình học cũ và nghiệm thu cảnh trước kích hoạt. Bằng chứng của lượt này: `/work/evidence/nyab/`.

## Nền, đầu vào và contract

- `BASE = BASESEL = 86c507eb14581fdb93209b789a70f2134c1f4108`, lưu trước mọi sửa mã; đây là snapshot Git phẳng của lượt dispatch. Không đổi base theo kết quả test.
- Nguồn được khảo sát trong gói đầu vào: `noibo ad37da55eb9216e1214e1d3bed643e2f106bee81`. Đã đọc primer trước, tiếp theo `FACTS.md`, `SOURCE_EXCERPTS.md`, `CONTRACT.json`, luật trong `CLAUDE.md` và các đoạn KNOWLEDGE liên quan.
- A1: `inputs` đạt 8/8 tệp; `requires BASE` đạt đủ 13 yêu cầu dương và yêu cầu âm của module mới trên **base**. Không áp dụng yêu cầu âm đó lên candidate.
- `REQUIRES_LOG ^NOIBO_MERGED XB9FU\s` và `WAIT_LOG ^DEPS_OK NYAb ` là admission của host. Chính `check.mjs` thông báo depsd/precheck trên host kiểm log, snapshot không phải bằng chứng admission. Hộp không có các log/marker này, không tự tạo chúng và không sửa deps/queue; báo cáo này không chứng nhận admission của host.
- Đối chiếu `SOURCES.json`: 5/6 tệp trùng byte với nguồn khảo sát; `KNOWLEDGE.md` khác trên chính dispatch base. Các tệp mã trong manifest đều trùng. Không sửa tài liệu luật để làm khớp. Xem `input-source-parity.json` và `readonly-source-sha.json`.
- SHA-256 `world.js` nền sau CRLF→LF: `982c4a8af713bbd6ab38711b4497ff24c4b829f37ebb72d326938aa81d71fbab`.
- Khoảng nguồn fixture: từ chuỗi `// Rạp Tháng Tám —` đến trước `// Nhà Kèn —`, tìm bằng văn bản, không dùng số dòng. SHA-256: `83ffda29efe50b0b6b5f1d313271c62319a54ccfe05d82ba6c2aae5780b03f6c`. Giữ nguyên cả phần comment/whitespace trong khoảng sau chuẩn hóa CRLF→LF; không trim. Xem `legacy-block.txt`, `source-sha.json`.

`build(k)` là named export, bằng đúng `default.build`; default chỉ có `{build,suppress}`. Kết quả là dữ liệu thường có thể JSON/structuredClone: tâm, frontage/depth, footprint, cao độ, marquee, tên biển và ngân sách. Hình học đi qua Builder thật của `k.builder()`, một solid đi qua `k.solid()`. Không có helper test từ NYAa/NX122 hay tệp bên ngoài repo trong regression được commit.

## Khung, hình khối và vật liệu

Gốc là tâm OBB diện tích nhỏ nhất `(77.1, -36.85)`, lấy bằng `k.frameOBB({long:false})`, không lấy trung bình các đỉnh hay `k.lm`. Local X chạy dọc cạnh ngắn; local +Z hướng về mặt tiền tây theo `LM_FACE.rap78 = [-1, 0.024]`; góc khung `-1.5521544187817025` rad. `world.js` dispatch **đã** dùng tâm OBB; đây là hồi quy bảo toàn vị trí, không phải sửa một lỗi lệch 6,5 m còn tồn tại.

Footprint OSM có cạnh dài khoảng 59,056 m và cạnh ngắn khoảng 19,004 m. Kích thước cũ lấy từ `LM_SIZE = [59,19]`. Builder lùi mỗi cạnh 0,2 m: frontage 18,6 m, depth 58,6 m. Khoảng lùi hấp thụ chênh góc nhỏ giữa OBB và LM_FACE cũ, giữ cả mái đua trong envelope đã đo của Group cũ.

| Khối | Kích thước mới (ngang × cao × sâu, m) | Tâm local (x,y,z), m trên cốt nền |
|---|---|---|
| Hội trường | 16,6 × 10 × 56,2 | (0; 5; -1,2) |
| Mặt tiền | 18,6 × 12,5 × 2,4 | (0; 6,25; 28,1) |
| Bậc tháp dưới | 7,2 × 2,6 × 2,6 | (0; 13,6; 28,1) |
| Bậc tháp trên | 4,6 × 1,6 × 2,7 | (0; 15,5; 28,1) |
| Marquee | 14,6 × 0,55 × 3,6 | (0; 4,1; 30,5) |

Giữ hai bậc tháp thật, đỉnh 16,3 m trên nền và năm nhịp cửa. Mặt chính của khối facade/marquee dùng quad thay đúng mặt hộp đã bỏ, không thêm card chồng hay gân hình học. Gân/phào có bóng cạnh và bảy poster trừu tượng được tự vẽ bằng canvas xác định. Poster chỉ gồm mảng màu, hình tròn và đường chân trời; không ảnh, tên phim, nhân vật hay thương hiệu. Chữ giữ tên địa danh, gồm motif `THÁNG`/`8` và biển đủ tên `RẠP THÁNG TÁM`. Không tải font, không SVG text, không thêm asset.

| TIER | Canvas mặt tiền | Canvas biển / mặt nạ phát sáng | Hình học |
|---|---|---|---|
| 3 (HI) | 1536 × 1024 | 2048 × 128 | Giữ silhouette năm khối |
| 1 (LO) | 768 × 512 | 1024 × 64 | Cùng silhouette, tên và va chạm |

Biển dùng `k.sign`/`signMaterial` của kit, clone riêng để không đổi vật liệu cache dùng chung. `emissiveMap` là canvas cùng chữ trên nền đen; material đăng ký vào `world.facadeMats`. Vòng ngày/đêm sẵn có thay `emissiveIntensity`; không thêm timer, frame hook hay callback cập nhật của địa danh. Serializer worker giữ material JSON, emissiveMap và cờ membership `night`; hydrator thật đăng ký lại material vào facadeMats. Chọn đường material này vì worker hiện không truyền kênh `Builder.night/lmNight`; không sửa codec hay kit ngoài phạm vi.

Các bucket cần NYAf bổ sung vào mapping XB9, dùng đúng enum đã có:

| Bucket | Xử lý bàn giao |
|---|---|
| `kit:stucco` | Dùng kit; đã có exclusion `uv-authored`, không thêm row |
| `rap78:r78_facade` | Custom canvas mặt đứng, exclusion `atlas` |
| `rap78:r78_sign` | Custom biển tên có emissiveMap, exclusion `sign` |

NYAf thêm `modules.rap78.age = {provisional:true,value:0.5}` và các exclusion trên khi đăng ký. Không yêu cầu material row mới; lượt này không sửa mapping.

## Đo CPU và phạm vi gỡ/giữ

Test tái dựng đúng năm constructor `THREE.BoxGeometry` từ khoảng nguồn đã ghim SHA. Mặt tiền có mảng sáu material; bốn mesh còn lại dùng một material. Loader Node stub `world.js`, nên không dùng import world để nhận là phép đo legacy.

| TIER | Legacy tris | Legacy mesh calls (A11) | Legacy material-group draws | Mới tris | Mới mesh calls | Mới material-group draws |
|---|---:|---:|---:|---:|---:|---:|
| 3 | 60 | 5 | 10 | 60 | 3 | 3 |
| 1 | 60 | 5 | 10 | 60 | 3 | 3 |

Trần mới cho NYAf: **60 tris / 3 mesh calls** ở từng tier, không vượt 60/5 của Group bị thay. Phân bổ mới: `stucco|core` 56 tris, `r78_facade|core` 2, `r78_sign|core` 2. Số 10 của nền là draw theo material groups, không được dùng làm trần mesh A11. Đây là inventory CPU, không phải số đo hiệu năng hay draw toàn thế giới sau freezeStatic.

Ở cả hai tier: 120 đỉnh, buffer hữu hạn, chỉ số hợp lệ và normal đơn vị; 120/120 đỉnh trong `k.poly + 15 m`. Sai lệch tâm OBB bằng 0 trong dung sai số. Khoảng cách lớn nhất của geometry ra ngoài LM_POLY: 2,812441 m, thấp hơn legacy 3,016912 m. Chỉ marquee cao 3,825–4,375 m trên nền vượt polygon quá 0,5 m. Mọi đỉnh mới nằm trong convex envelope đo từ geometry legacy.

Solid cao 12,5 m có vòng lõm tám đỉnh bám hội trường hẹp và mặt tiền rộng, giữ lối trống bên sườn. Mẫu toàn bộ cạnh solid không có điểm ngoài LM_POLY (0 m; yêu cầu ≤0,5 m), nằm trong envelope cũ và phủ các đỉnh tường ở tầm đi bộ. Không thêm collider tròn hay cây. `roadNet=null` chạy được; tập `roadAt` rỗng, cố định với mọi giá trị trả về, nên không phát sinh vòng retry thứ ba trong worker.

Recipe suppression có chính xác `masses:'all'`, `circles:[]`, `groups:function`. Predicate chỉ nhận root Group không tên ở tâm OBB (dung sai x/z <0,05 m), cao nền 2 m, hướng LM_FACE cũ, scale đơn vị, đúng năm box con không tên với kích thước/vị trí legacy và mặt tiền sáu material. Mọi đọc tọa độ đều lazy trong predicate. Mesh/Group mang tên `lmp_*`, Group hàng xóm dù cùng tâm, sai kích thước, sai số con, sai góc hoặc vật liệu khác đều bị loại khỏi tập gỡ.

| Gỡ khi NYAf tích hợp | Giữ |
|---|---|
| Một unnamed Group legacy với đủ năm box nêu trên | Mọi Group/mesh/biển/cây/đường khác ở gần rạp |
| `lmMasses` và `lmSolids` **non-proc** có key `rap78` theo logic suppress hiện hữu | Mass key khác và mọi mass/solid `proc` |
| Không collider tròn nào (`circles:[]`) | Mọi collider tròn và đối tượng không khớp recipe |

`groups` và `circles` được khai đầy đủ vì override TARGETS.legacy là shallow merge. Không dùng radius rộng hay danh sách tên giả. Block rạp cũ nằm **sau** hook buildProcLandmarks; NYAf phải áp recipe sau khi block này dựng xong, trước freezeStatic, và giữ solid proc vừa xuất. Lượt này không sửa thứ tự world hay registry/index.

## Kiểm thử và bằng chứng

Các lệnh được chạy từ `/work/repo`, với `INPUT=/work/attach/NYAb-in`, `OUT=/work/evidence/nyab`; mọi subprocess dài có deadline. `commands.jsonl` lưu argv/cwd/thời điểm, `results.jsonl` lưu exit/thời gian, từng lệnh có log riêng. Chỉ dùng dependency cài sẵn; không cài gói hay gọi mạng.

```sh
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/nx123_rap78.test.mjs
node "$INPUT/deadline.mjs" 120 node tools/waterbfs.mjs
node "$INPUT/deadline.mjs" 180 node tools/lm_check.mjs --json "$OUT/lm_check.json"
node "$INPUT/deadline.mjs" 180 node /work/attach/primer/test_select.mjs --base "$BASESEL" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$BASESEL" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

- Test-first: commit `25c3197`; trước khi tạo production module, `a2-red-tap.log` có 1 pass, 2 fail, exit 1. Hai child HP_TIER=3/1 đều đo legacy thành công rồi fail `ERR_MODULE_NOT_FOUND` cho builder, đúng loại red được NX123 cho phép. `NODE_OPTIONS=--test-reporter=tap` chỉ chọn reporter; câu lệnh A2 giữ nguyên.
- Green cuối: `a2-green.log`, 3/3 pass, exit 0; mỗi child dùng real makeCtx với local target và real Builder, hai build nominal có buffer/layout/lệnh canvas giống nhau. Có thêm probe resample polygon/đổi centroid để khóa gốc OBB, pin đúng polygon dispatch, khoảng cách tâm Euclidean ≤0,5 m, probe road trả 0/9/-7 và fixture round-trip qua validator/hydrator thật. `nested-plain-loader.log` cũng đạt 3/3 khi chạy không có CLI preload, đúng cách bộ chọn gọi thư mục tests/lm.
- Giữ các lần thử trung gian: `a2-candidate-1.log` phát hiện solid chữ nhật rộng hơn hall phía sau, đã sửa production thành vòng bám khối; `a2-candidate-2.log` phát hiện test gọi nhầm API `Color.length`, đã sửa thành độ lớn RGB bằng Math.hypot. Không nới assertion. Bản test cuối tự nạp loader trước dynamic import các browser dependency và kiểm static import của production module; `a2-final-base.log` replay trên exact BASE vẫn 1 pass/2 fail do builder vắng mặt. Log lỗi setup copy đầu tiên không tính là red hành vi.
- A3 WaterBFS: 5/5 bến tới được, exit 0 (`a3-waterbfs.log`, `water_debug.png`).
- A3 lm_check: tất cả 14 module đang đăng ký đạt; tổng T3 `273296/300000`, T1 `118327/130000`. HVT `58326 tris / 5 calls` báo riêng. `rap78` chưa đăng ký nên được kiểm bởi A2, không cộng vào các tổng này (`a3-lm-check.log`, `lm_check.json`).
- A4 plan: `full=false`, chọn 71/1315 tệp; plan cuối có báo cáo vẫn chọn cùng tập. Exact run `deadline.mjs 1800 … test_select … --run --no-cache` **quá giờ**, exit `124` sau 1800,479 s, đang ở `tests/v2/nx21_port_isolation.test.mjs`. Các nhóm sau chưa chạy; không nhận đạt A4, không chạy full suite. Xem `a4-selected.log`, `a4-incomplete-scope.json`. Bộ chọn **chưa phát ra** dòng `TEST_SELECT pass=… fail=…`; không thể cung cấp một tổng hoàn tất trung thực. Dòng thông tin thực được giữ nguyên:
- A5: Provides, allowlist và brand scan của cả ba tệp builder/test/báo cáo đều đạt; kiểm lại sau khi chốt báo cáo ở `a5-final-post-review.log`. Không coi grep là kiểm tra chữ nhìn thấy.

`measurements.json` lưu số đo từng tier; `nyaf-handoff.json` lưu trần, suppression và custom bucket. Acceptance của primer sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NX123 --spec /in/task.md --report docs/NX123_REPORT.md`; `accept-check-final.log/json` ghi nhận hồ sơ PARTIAL, không chứng nhận A4 đạt. Bản tự kiểm cuối là `self_review.md`.

```text
TEST_SELECT_INFO base=86c507eb14581fdb93209b789a70f2134c1f4108 changed=2 selected=71/1315 full=no graph_ms=15235 parsed=4147 reparsed=4147
```

`changed=2` là lúc bắt đầu run trước khi tạo báo cáo; plan cuối `changed=3` vẫn cùng 71 tệp. Không thay comparison base hay nới thời hạn để đổi kết quả exact command.

Ba lỗi đầu trong A4 đã đối chiếu theo đúng tên trên base sạch `86c507e`, dùng cùng loader và test-name-pattern khớp nguyên tên (`a4-base-root-failures.log`, `failure-comparison.json`):

| Test | Candidate | Exact base |
|---|---|---|
| `E10 every pinned Git, host or box input declares its environment contract` | Thiếu gate host path của `tests/npc5/nk1b.test.mjs` | Cùng lỗi |
| `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist` | Cạnh `ao_geometry.js -> dialects.js` ngoài allowlist cũ | Cùng lỗi |
| `yielded planner preserves every byte and yields between all eight passes` | Street planning slice 427,63 ms > 300 ms | Cùng lỗi, slice 322,91 ms > 300 ms |

Không sửa các tệp của owner khác, không tăng threshold và không dùng timing CPU này để suy ra hiệu năng GPU.

Trong nhóm v2 còn quan sát lỗi `I1e public planner is deterministic on this tree and tolerance accepts only pinned identities` sau 590,952 s. Replay đúng tên trên exact base, cùng loader và môi trường dependency tương đương, đã quá deadline 900 s: exit 124 sau 900,224 s (`a4-base-public-planner.log`). Chưa có assertion hoàn tất trên base để phân loại lỗi này là cũ hay mới. Không suy ra phần A4 chưa hoàn tất là xanh hay không còn lỗi mới.

`nx21_port_isolation` bị cắt bởi deadline toàn lệnh; replay riêng tệp trên exact base cũng hết hạn 180 s, exit 124 sau 180,532 s, hủy test với pending promise (`a4-base-interrupted.log`). Đây là timeout chưa phân giải, không phải một assertion hoàn tất hay một pass. Giữ toàn bộ lỗi/timeout, không đổi base hoặc sửa tệp của owner khác để làm xanh.

## Hình ảnh, golden scenes và việc NYAf phải nghiệm thu

Không mở Chromium trong lượt này (0 lifetime, giới hạn tối đa 1); không gọi GPU thật, diag/tour GPU hay launcher yêu cầu GPU. Canvas Node chỉ ghi lệnh vẽ, không rasterize. Probe hydrate là tái dựng wire shape CPU với validator/hydrator hiện hữu, không phải chứng nhận đã chạy module worker trong trình duyệt. Không công bố FPS, frame time, hiệu năng hay độ dễ đọc từ hộp CPU.

Probe chỉ đọc `golden-impact.mjs` dùng camera/lens/ground convention của golden_hook và cắt tam giác với frustum của 48 view pc/phone. Có 10 giao cắt, chưa xét che khuất:

| Cảnh | View có giao cắt |
|---|---|
| C1 | pc walk/bike/high; phone walk |
| C3 | pc walk/bike |
| C4 | pc walk/high; phone high |
| C7 | pc bike |

`golden-impact.json` giữ camera và số tam giác cắt cho từng view. Theo TASK, NYAf phải giữ tích hợp **opt-in-only đến khi có scene approval**, gồm C7. Builder không quyết định hay sửa policy này.

Trước kích hoạt, NYAf bắt buộc chụp và xem ảnh ngày/đêm GPU native ở T3/T1, kiểm chữ thật `RẠP THÁNG TÁM` và dấu tiếng Việt, kiểm đèn và chất liệu sau worker/cache/freezeStatic; chạy native diag/tour toàn thế giới sau đăng ký, kiểm request/pageerror/va chạm và geometry trùng. Xem ảnh và overlay thực tế, không suy đạt từ exit 0. Mọi GPU/legibility/scene-approval gate này **chưa chạy ở hộp**, không nằm trong GO của builder chưa đăng ký.

Các câu hỏi bàn giao cho owner: xác nhận admission log trên host; chốt vị trí late suppression trước freezeStatic; bổ sung đúng age/exclusion mà không đổi row cũ; lấy scene approval cho các giao cắt ở trên. Không cần thay Activities tabs, Board API v1, fishing/kite hold hay các API gameplay; các đường đó không bị sửa.

## Bài học có thể nối vào sổ tay

1. Với `rap78`, luôn chọn `frameOBB({long:false})`: frontage theo cạnh ngắn và origin là tâm OBB. Dispatch world đã sửa offset cũ; test preservation nên chống cả centroid sai và cách lấy trung bình đỉnh phụ thuộc sampling.
2. Năm BoxGeometry có thể là năm mesh calls nhưng mười material-group draws khi một mesh có sáu material. Ghim cả source constructor và hai cách đếm; không lấy draw groups để nới trần A11.
3. Mặt đứng nhiều chi tiết không cần thêm tam giác: thay mặt pz của box bằng quad canvas cùng hai tam giác, giữ silhouette tháp/marquee bằng khối thật.
4. Khi dùng night path phải kiểm cả đường worker/cache. Kênh lmNight của flush không tự xuất hiện trong packet hiện tại; material emissiveMap + membership facadeMats là đường sẵn có được serializer/hydrator bảo toàn.
5. Recipe cho Group không tên phải khóa topology, vật liệu và pose, rồi chạy sau lúc legacy được tạo. `masses:'all'` chỉ được áp với đúng target key và giữ `proc`; khai cả groups/circles vì merge nông.
6. Giao cắt frustum CPU là tín hiệu cần nghiệm thu cảnh, không chứng minh pixel nhìn thấy. Chữ và approval cần ảnh GPU native; không nhận số đo CPU/grep thay thế.

STATUS: PARTIAL: A4 quá deadline 1800 giây, kiểm thử chọn lọc chưa hoàn tất; builder chưa đăng ký
