# XB5b6 — renderer session 2 có trần và chi phí theo profile

Kết quả: đã có renderer ghép các factory thật, đo riêng tam giác active/submitted/shadow, giới hạn cell/view, tài nguyên và lifecycle. Registry vẫn chỉ có pass 1/2; không sửa `place.js`, `index.js`, `props.js`, cờ bật hay nội dung sinh tự động. Đây là bàn giao PARTIAL, không phải gate hoàn tất của XB5b.

## Base, đầu vào và phạm vi

- BASE lưu trữ: `406e3ebe770776ed14fcbff2e9ee7605a5528cad`, lấy bằng `git rev-list --max-parents=0 HEAD`. Không có nhánh/lịch sử noibo trong hộp.
- FACTS tham chiếu tip `e0509617455658afc03999eab206c68284b02186`. Dispatch đã có khối dây XB5b9 mới hơn một số pin FACTS. `provenance.json` ghi từng SHA BASE và khác biệt; sử dụng dispatch thực tế.
- SHA256SUMS: 5/5, exit 0 trước sửa; `check.mjs inputs` exit 0; REQUIRES 25/25 exit 0 trước sửa. Không thiếu symbol bắt buộc, không dựng API giả.
- SHA COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `4618a240bd5051324095dd5896e55bb3450d4d70353e9dbc4e10dd0514750e0b`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; checker `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- Chỉ bốn tệp mã được phép: `render.js`, `meshes.js`, `materials.js`, `cull.js`; kiểm thử mới `tests/gfx_xb5b6_contract.test.mjs`; sáu fixture nhỏ trong `tests/fixtures/gfx_xb5b6/`; hai tài liệu XB5b6; một mục cuối KNOWLEDGE. Không thêm asset/thư viện, cài gói, sửa pin/test cũ, push, tác tử con hoặc ghi đè lịch sử.
- Bằng chứng ngoài repo: `/work/evidence/xb5b6/`. Bộ phụ thuộc server đã có sẵn; archive đỏ chỉ liên kết lại bộ phụ thuộc đó. Không có chứng nhận GPU.

## Renderer và chi phí

`buildStreetVisuals` giữ COMMON ABI và thêm `costView`, `coverage`, `warm`. Pass 3–8 dùng các factory đã merge: sign atlas/lettering, parked rows, decals và `buildItemGeometry`. Phân loại role trước khi vào kitgeo; sign-face, xe, row metadata, decal và clearance không bị diễn giải như kit item. Biển blade có adapter riêng vì pass 3 đã xoay pose, còn factory chữ tự cộng góc blade. Plan gốc không đổi.

Kit session 2 ghép theo cell, trạng thái vật liệu và shadow; index drawRange chỉ chứa những range LOD được chọn. Không nhân toàn bộ 67 biến thể cho mỗi instance. T1/T0 awning là một mặt phẳng; low sign dùng card của factory chữ. T0 quán/clutter/facade-clutter/decal/near-bike bằng không theo các rule đã merge. Scale, yaw, height, part transform, sag và full bounds được kiểm bằng đỉnh geometry thật; không cộng nâng vỉa hè ngoài pose của planner.

`SESSION_LIMITS` giữ nguyên. `DRESSING_LIMITS` lấy budget/share/rule nhập vào, trừ phần dành cho pass 1/2; không chép số allocation vào mã mới:

| Profile | Call session 2 / cả street | Tam giác main session 2 / cả street |
| --- | ---: | ---: |
| T3 | 29 / 57 | 420000 / 900000 |
| T2 | 24 / 48 | 280000 / 600000 |
| T2M | 14 / 27 | 126000 / 270000 |
| T1 | 11 / 21 | 70000 / 150000 |
| T0 | 6 / 12 | null / null |

`dressingCosts` kiểm main **submitted**; shadow active/submitted và tổng pipeline là trường riêng. Toàn thế giới vẫn qua `budget.evaluate`, gồm 400000 tam giác T0 và program/texture gates. Thiếu sample thế giới hoặc sample rỗng không được `budget.complete=true`. Snapshot factory thiếu, không hữu hạn hoặc khác camera gây lỗi. Call theo pass/cell là số batch có chạm tới pass/cell; không cộng chúng như các draw độc lập.

Giới hạn 13 ordinary + 2 bike + 1 decal/cell tính cả trang sign, legacy batch và wire cell. Plan/view quá trần bị từ chối và giải phóng; không bỏ category rồi tuyên bố PASS. `KIT_COSTS` đo đầy đủ 67 item × 3 LOD × opaque/emit; source không biết gây lỗi. Geometry biến đổi dùng mô hình thực đo của batch.

Mẫu gồm facade, market và mixed do các producer thật tạo; 5 profile × 4 view = 60 mẫu. Số dưới đây là **maximum của từng trường** trong mẫu, không phải percentile toàn thế giới. Shadow ở bảng này dùng hai lượt được chỉ định trong fixture.

| Profile | Call street tối đa | Call session 2 tối đa | Active / submitted session 2 | Shadow submitted session 2 | GPU byte sở hữu tối đa | CPU backing byte tối đa |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | 10 | 8 | 50248 / 52168 | 104212 | 37888992 | 38696548 |
| T2 | 10 | 8 | 50248 / 52168 | 104212 | 37888992 | 38696548 |
| T2M | 8 | 7 | 46288 / 47992 | 94884 | 19245220 | 19988704 |
| T1 | 11 | 9 | 39066 / 40642 | 78072 | 6198564 | 7187824 |
| T0 | 4 | 4 | 5576 / 5576 | 0 | 1559956 | 2285724 |

Nguồn: `profile-costs.json`; `source-geometries.json` có 402 geometry record, từng item/LOD/material, tam giác, buffer byte và bounds; `transformed-clearances.json` có pose, scale, world bounds và thấp nhất của canopy. Fixture T3 mixed có đóng góp khác không từ đủ pass 3/4/5/6/7/8. Sáu row decal procedural chỉ tồn tại trong catalogue fixture, chứng minh ABI/geometry; không phải art phát hành và không được dùng trong runtime.

## Bảo toàn pass 1/2 và tài nguyên

`buildKitMeshes`, `buildWireMeshes`, `tag`, `itemLod`, `wireCellVisible`, `streetMaterials` khớp byte thân hàm BASE. `parts.js`, `wires.js`, `wire_material.js` và mọi producer không đổi. Replay input thật được giao trong fixture XB5b9 có 12 item, 4 wire cell; năm profile có 93/87/71/48/36 wire record. Plan, toàn bộ geometry attribute/index buffer, cull costs và vật liệu đều khớp archive. Đây là replay input đã cung cấp, không phải census toàn thế giới. `dispatch-base.json`, `dispatch-candidate.json` và fixture pin nhỏ ghi hash độc lập; không sao chép geometry/world vào repo.

Chỉ gọi thư viện vật liệu chia sẻ bất đồng bộ khi có renderer; không tạo thư viện runtime thứ hai hoặc sửa capacity/policy của XB3. `streetMaterials` vẫn lazy cache. Không có material mỗi prop. Owned atlas/card texture, canvas/scratch, geometry/index buffer, warm target và CPU backing được đếm riêng; allocation của shared library được báo riêng một lần. Atlas giữ trần trang của factory đã merge.

Dispose/failure/context loss hủy generation, tháo mesh/parent, trả lease và warm entry; không dispose vật liệu pole hay thư viện của sibling. Kiểm thử hai visual cùng một library, restore/remount, restore trùng, async bake lỗi khi sibling decal còn acquire, early dispose và memory overflow đều có kiểm tài nguyên. Near parked mesh dùng depth shader thật và một owned point-distance adapter dùng cùng vertex patch.

Warm entry dùng material/object thật, không gọi Promise qua factory đồng bộ. Browser phát hiện r186 shadow render không có fog chính và dùng target tuyến tính; `warm()` nay chuẩn bị cả ngữ cảnh đó. T0 không đăng ký LOD/shadow không bao giờ có thể được chọn. Không tuyên bố đã đạt whole-world program budget: số program thô trong scene cô lập chưa trừ baseline của game.

## Red/green, selector và diag

Commit đỏ `5b1d487` chứa kiểm thử mới trước implementation. Archive pristine ở `/work/base-red`; chỉ copy kiểm thử mới và fixture nhỏ của việc. Lượt đỏ đầu tiên thất bại đúng ba Provides bị thiếu. Lượt cuối `red-complete.tap` exit 1: 1 pass / 20 fail / 0 skip / 0 TODO, trong đó ba assertion đầu gọi/đọc đúng export; test bảo toàn dispatch là test duy nhất pass trên BASE. Không dùng lỗi môi trường làm bằng chứng đỏ.

Lượt green cuối `green-final.tap` và lệnh focused chính xác `focused-final.log` đều exit 0: 21 pass / 0 fail / 0 skip / 0 TODO. Kiểm theo geometry/index độc lập, bao gồm tam giác variant vẫn submitted và shadow; có assertion đỉnh thân ngoài vùng carriage/pano. `final-focused.json` ghi nguyên command, cwd, exit và counter; không có test mới bị skip/TODO.

Selector luôn preflight `--json`: `full=false`; không chạy full-suite fallback. Lượt đầu bị dừng khi test XB2c mở browser ngoài dự kiến, exit 143; log và `selector-browser-interruption.json` được giữ. Lượt đầy đủ tiếp theo dùng `CHROME_PATH` chỉ tới tên không tồn tại để dành browser cho diag: `TEST_SELECT pass=1122 fail=9 files=129 ms=828980 skip=21`, exit 1. Điều này thêm hai ENV skip của XB2c và hai lỗi browser G9; chúng không được ghi là PASS. Không thể tuyên bố toàn lượt chỉ từng có một lần Chromium khởi động; chỉ **phiên capture thủ công** được giữ là một phiên diag dùng chung.

So BASE cùng môi trường: `base-comparison.tap` exit 1, 50 pass / 5 fail. E10 census, XB2a import isolation và pin wires của XB5b5 đã thất bại trên BASE cùng tên. Hai lỗi G9 là ràng buộc browser của lượt này. Hai test pin toàn tệp XB5b9 **mới thất bại trên candidate**: adding required exports đổi hash `cull.js`/`meshes.js`, dù stream và geometry cũ khớp byte. Không sửa test/pin bất biến để che lỗi. XB3 static từng fail do import mới; đã sửa bằng boundary bất đồng bộ giống consumer decal đã merge. Lỗi native V8/Wasm trong I1d ở lượt selector đầu không phải assertion renderer; BASE chạy riêng pass, không gọi nó là inherited test failure.

Đúng một lệnh diag gốc không sửa được chạy bởi server sở hữu có timeout và `finally` đóng server:

```sh
CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite --port 18279
```

Adapter ngoài repo thêm launch flags Linux, chặn service worker, viewport 640×360 và mượn browser trước close để chạy fixture; giữ nguyên output/exit của diag. `diag.exit=1`: thiếu `audit/herokit_keep_v1.json` ngay trong BASE. Game đã sẵn sàng/vào được, tier 1 SwiftShader, không ghi pageerror/console JS error. Không chạy generator để lấp input ngoài phạm vi.

Trong browser, main/submitted/shadow của renderer.info, stats sample và stats window khớp phép đếm factory. T3 đầu: 8 main call, 21726 main submitted + 146762 shadow submitted = 168488 pipeline. Có một directional và một point light, tổng 7 shadow pass. Các lượt đầu T3/T2/T2M trượt “programs appeared after warm”; T1 cũng lộ lỗi khi đổi LOD. Đã sửa trong cùng phiên, T1 attempt 2 và T0 đạt cả 5 view/ngày/đêm, zero browser errors, owned geometry/texture/warm/leases bằng 0 sau dispose. Phiên đã đóng trước khi lặp lại T3/T2/T2M với bản sửa; gate đó còn mở. `browser/summary.json` vẫn giữ `ok=false` và tất cả attempt lỗi.

Đã xem ảnh `browser/T1.png`: thấy chữ canvas, cột, bàn/ghế và xe ở bố trí fixture; không có nền đô thị trong fixture này. Ảnh chỉ chứng minh geometry/factory, không là golden actual-world hoặc đánh giá màu/perf. Be Vietnam Pro 800 vẫn do browser tổng hợp từ font 700 đã đóng gói, như factory hiện có công bố.

## Hạn chế và việc chủ lane cần làm

1. Dispatch catalogue không có XD3 surface/decal rows phát hành. Kit dùng màu token theo class; decal thiếu art được báo missing/incomplete. Chủ art/XB3 cần công bố input hợp lệ; không thay bằng row khác hoặc nâng capacity trong việc này.
2. Trần resident geometry/atlas hữu hạn; renderer nhận resident plan đã được admit, chưa có cơ chế stream toàn bộ sign của cả thành phố. Plan vượt khả năng bị từ chối. Bộ kit dùng full bounds; distance selection của sign/bike vẫn là chính sách anchor của factory đã merge. Hai điểm này chưa được chứng nhận cho census actual-world.
3. Chủ XB5b9/integrator cần xử lý hai pin toàn tệp sau khi kiểm bằng chứng dispatch; existing tests là bất biến trong XB5b6. Không được ghi gate này là inherited/PASS.
4. Chủ repo cần khôi phục input herokit để diag pass, và chạy lại browser G9/XB2c ở lane được phép. Cần lặp probe warm T3/T2/T2M sau bản sửa trong một capture matrix được ủy quyền.
5. XB5b8 sở hữu kích hoạt/coverage legacy/world budget. Final XB5b sở hữu số liệu và visibility/golden actual-world. Whole-world program/texture/pipeline gates chưa có sample đủ; GPU timing/VRAM, wire alias GPU, flag-off T3/T1, các ma trận golden, combined gfx2, phần cứng phone và owner Gate B review là deferredToGateB, **không PASS** ở hộp này.
6. Gate brands đầy đủ lỗi parse KNOWLEDGE có sẵn trên BASE; chủ checker cần xử lý cách quét Markdown. Không sửa scanner hay phần lịch sử KNOWLEDGE trong việc này. Lượt selector đầu đã mở Chromium ngoài diag trước khi bị dừng; đây là vi phạm điều kiện một browser, không thể ghi lại thành PASS.

## Xác minh cuối

Mọi lệnh Node dùng `NODE_OPTIONS=--max-old-space-size=1536`. Các command/cwd/env được lưu tại `/work/evidence/xb5b6/commands.md`; bằng chứng tự rà soát từng yêu cầu nằm ở `self_review.md`. Không chạy toàn bộ suite và không mở thêm browser.

Preflight cuối chọn 136/1226 tệp, `full=false`. Selector exit 1, log `selector-candidate.log`, nguyên dòng:

```text
TEST_SELECT pass=1180 fail=7 files=136 ms=801545 skip=22
```

Ba lỗi inherited và hai lỗi môi trường G9 khớp tên ở `base-comparison.tap`; hai lỗi mới là pin XB5b9, đều pass trên BASE. Không có lỗi mới khác. So với lượt 134 tệp trước, hai tệp thêm là E9 labels và solo public; một skip thêm là kiểm atlas E9 bằng phông thật cần Chromium. Cả 22 skip vẫn là chưa chạy gate tương ứng, không tính thành PASS. Lỗi native V8/Wasm không tái hiện trong hai lượt selector hoàn tất cuối.

| Kiểm tra | Exit | Bằng chứng |
| --- | ---: | --- |
| `timeout 30s node /work/attach/XB5b6-in/check.mjs inputs` | 0 | `gate-inputs.log`, 5 input |
| `timeout 30s node /work/attach/XB5b6-in/check.mjs requires` | 0 | `gate-requires.log`, 25 symbol |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b6_contract.test.mjs` | 0 | `focused-final.log`, 21/21 |
| Cùng test có `--test-reporter=tap` trên BASE / candidate | 1 / 0 | `red-complete.tap`, `green-final.tap` |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | 1 | `selector-candidate.log`, dòng nguyên văn trên |
| `timeout 30s node /work/attach/XB5b6-in/check.mjs provides` | 0 | `gate-provides.log`, 3 export và proof gọi thật trong test |
| `timeout 30s node /work/attach/XB5b6-in/check.mjs scope --base "$BASE"` | 0 | `gate-scope.log`, 14 tệp |
| `timeout 30s node /work/attach/XB5b6-in/check.mjs brands --base "$BASE"` | 1 | `gate-brands.log`, lỗi parse KNOWLEDGE kế thừa |
| `timeout 30s git diff --check` và kiểm thêm trên diff BASE | 0 | `gate-diff-check.log`, `gate-diff-base.log` |
| Lệnh diag nguyên bản ở trên | 1 | `diag.log`, `diag.exit`; thiếu input herokit |

`check.mjs brands` gọi nguyên `scanBrandText`; scanner SHA256 `d984cba9f6348b3e3cdd440d7d00920416c96dd74536b8f6968128f7eb833da8` không đổi. BASE và candidate đều lỗi `KNOWLEDGE.md: Unterminated string at 2406622`. Kiểm bổ sung `timeout 30s node /work/evidence/xb5b6/brand-supplement.mjs` exit 0 quét nguyên mã, văn bản mới được bọc thành chuỗi, cùng SVG/network/emoji guard; `brand-supplement.json` lưu từng tệp. Nó **không** biến gate brands đầy đủ thành PASS.

`scope-audit.json` chứng minh 14 tệp thường đúng allowlist, sáu fixture tổng 25696 byte, không symlink/asset mới và KNOWLEDGE chỉ nối một mục ngày yêu cầu. `diff-stat.txt` ghi diff toàn BASE sau khi đưa cả tài liệu mới vào Git. Các commit đỏ/implementation/docs đều bằng tiếng Việt và có trailer đồng tác giả yêu cầu. Không sửa test/pin cũ để làm xanh.

STATUS: PARTIAL: thiếu art/input diag; gate brands và pin XB5b9 chưa đạt; chưa lặp warm T3/T2/T2M và đã vi phạm điều kiện một browser trong lượt selector đầu.
