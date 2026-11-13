# RG4a — phân loại vai trò tham số và nguồn chữ hữu hạn

Cập nhật 14/11/2026: kết quả RG4a gốc bên dưới được giữ làm lịch sử. Xem phần RG4aFU ở cuối cho base sau merge, các review gap đã sửa và trạng thái phát hành hiện tại.

BASE ghim: `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. Nhánh: `mac/RG4a`. Commit mã: `4048924c83966dc8ca9f448f982933523411f154`. Host macOS arm64. Bằng chứng tại `/Users/macstudio/hp-world-work/jobs-out/RG4a` (E). Ngày cố định của mọi planBuild: `2026-11-13T00:00:00.000Z`. Thời gian đến bản báo cáo này: khoảng 124 phút; feature freeze 16:44:24 UTC, trước mốc T+110. Không push/deploy/cài gói/tác tử con, không đọc auth homes hoặc log gate bị cấm.

Kết quả cục bộ: 15/15 test mới đạt ở cả ba lượt plain và lượt preload; bộ classifier kế thừa 259/259 đạt. world.js có 425 dòng source-context trên BASE và fast probe cuối có 0; probe từ commit mã xác nhận 0 dòng. Chưa đủ điều kiện GO: A3 thêm 5 dòng source-context khi chạy builder mới trên nguồn BASE, và các lỗi không phải source-context thay đổi do kiểm được thêm literal. Không nới chính sách hoặc sửa các literal đang bị từ chối.

## Hợp đồng và sai khác so với giả định dispatch

Đã đọc CLAUDE.md, KNOWLEDGE.md (phần build/text/test), docs/TXP2_REPORT.md, docs/TXP2c_REPORT.md, docs/RG1_REPORT.md và TEXT_RULE qua MAC_ATTACH. Toàn bộ 9 kiểm tra file/symbol/REQUIRES_NOT qua `git show BASE:path` đạt. Git ancestry xác nhận merge TXP2c ngay tại BASE và RG1 tại `10cd46fa0fc9f3027d1dc99bbef9d8fbb825524f`. Không có hai dòng NOIBO_MERGED đúng mẫu trong input được phép; ancestry không thay thế điều kiện log. A0 formal chưa xác nhận, ghi FAIL trong self_review và requires.json.

Mẫu shopSign khai báo trực tiếp trong spec vốn đã xanh trên BASE này. Test giữ nguyên mẫu và assertion được yêu cầu, rồi thêm cùng body/caller qua memo factory; chính test có tên bắt buộc đỏ trên BASE do Unresolved/Non-string, không do parse/import/export/skip. base-red.tap đầu tiên: 12 test, 4 pass/8 fail/0 skip; base-red-final.tap với bộ cuối: 15 test, 2 pass/13 fail/0 skip. Không gọi mẫu trực tiếp là lỗi BASE.

## Quy tắc được triển khai

- **R1:** Với body module-local declaration/const fn hoặc body nhập qua modules, mỗi tham số và khóa destructuring được xét mọi reference, const alias và default flow. STYLE chỉ cho assignment fillStyle/strokeStyle/shadowColor/font/lineWidth/globalAlpha/textAlign; new THREE.Color và Color set*/setHex/setStyle; arithmetic/comparison/Math.* còn nguyên intrinsic; ||/?? với literal default rồi tới STYLE; template/concat chỉ tới .font; hoặc vị trí STYLE của callee R1. Text sink, return, store, unknown call, escape và xây tên/key vào text giữ TEXT. sub/title/text/label/name/caption luôn TEXT. STYLE không phát record; TEXT giữ scalar/TXP2/TXP2c và per-literal policy.
- **R1w:** Chỉ nhận const gán từ s.memo(literal, inline fn), s là const từ imported factory. Provider kiểm memo trả về wrapper thực sự gọi fn(...args) với nguyên rest vector; mapping/reorder/reverse/escape và wrapper được gọi sớm bị từ chối. Memo thật trong cellsink được chứng minh theo body, không theo tên file. Những tham số bị đưa vào key/cache vẫn là TEXT theo contract và chỉ được chấp nhận nếu finite members tự đạt policy.
- **R1s:** Với injected kit.sign/k.sign không có body: array literal toàn phần tử chứng minh numeric và {} không là chữ. Object kiểm từng property: number/boolean bỏ qua; string chỉ bỏ qua dưới bg/fg/ink/border/font/color/align/serif khi khớp `^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%]+\)|[a-z]{1,3}\.[a-z_]+)$`i; string còn lại vẫn kiểm sign. Property không literal/không numeric giữ nguyên refusal và vị trí object của BASE; sibling literals vẫn kiểm riêng.
- **R2:** Hợp call-site của TEXT parameter chỉ áp dụng function module-local không export/escape/recursion/write và mọi call-site đều chứng minh. Nguồn gồm literal, mọi conditional arm literal, projection sign[0]/spec[0]/list[i][0]/L.sign từ const row table không write/escape, fixed-arity spread helper trả array literal (hbPt), và TEXT parameter caller qua fixpoint tối đa 8 tầng. Giới hạn 2048 members/65536 evaluations. Phát từng member theo TXP2, reason Finite literal set, finiteSet và witness via call-site union. Có kiểm guarded missing rows, borrowed iteration bảo toàn container; function kín không có caller có tập rỗng. Unproved caller giữ refusal BASE.
- **R3:** Chứng minh numeric cho number literal, arithmetic hữu hạn, Math.*, .length, numeric index/const/R2 member; String(e), e.toFixed(n) numeric không mang chữ. Template/concat với numeric holes phát hai skeleton holes=0 và 0123456789 qua nguyên sign/phone policy. Hole không numeric, String(name), NaN/Infinity/division có thể bằng 0 và skeleton phone-like vẫn bị từ chối. Hai skeleton SỐ vẫn phải qua policy cũ, không tự được allow.
- **R5:** Canvas sink trực tiếp lấy parameter, [...p], p[i], hoặc TEXT key destructuring chỉ ủy quyền khi function có signName hoặc exported và mọi reference trong module cùng shipped modules là direct named/namespace call. Alias/value store/pass/re-export dưới non-signName/dynamic import escape ngăn delegation. Collection param phải không mutate/escape. Kiểm mọi caller và phát file:line của caller; không chứng minh được thì giữ refusal definition. Bộ test hai module kiểm cả named/namespace, exported paintLabel, literal vi phạm và network/unknown caller.

Không thêm allowlist/baseline/scoped manifest cho world.js hay lm; không sửa build_pages, source policy hoặc literal failing. Các API và reason cũ được giữ; tham số proofs tùy chọn chỉ phục vụ audit.

## Census đầu tiên và đối chiếu builder

Task 0 đã chạy trước mọi edit bằng planBuild của BASE, provider ON; không dùng số dòng historical RELGATE làm baseline. Attachment probe có provider OFF/historical path nên được điều chỉnh trong E/probe.mjs để đọc Git blobs đúng commit và lấy sourceModules thật của planBuild. E/census_base.json giữ nguyên census đầu: 784 errors = 604 source-context + 180 khác; 425 dòng world.js. Mỗi dòng có file:line:col, reason, enclosingFunction, assignedRule. E/census.txt chứa git grep được yêu cầu. E/census_refined.json nối từng dòng với proof cuối; không ghi đè census ban đầu.

| Phân lớp census được đối chiếu | Số dòng |
| --- | ---: |
| other package | 132 |
| R3 | 27 |
| R5 | 6 |
| R1 | 81 |
| R1s | 30 |
| R2 | 321 |
| rewrite | 7 |

E/plan_compare.json so sánh multiset, cùng pinned BASE source, ngày và flags, chỉ thay builder: 784 → 345 errors; source-context 604 → 164; non-source 180 → 181. Giữ 159 dòng source-context, xóa 445, thêm 5. Từng dòng xóa có role table, members/origins/call-site union hoặc guard/callee-body evidence. Không có dòng xóa chưa ánh xạ; không có delegation R5 thực sự đủ điều kiện trong shipped set này (các ca R5 được chứng minh bằng fixtures). Vì vậy không gán 5 dòng mới cho ngoại lệ R5.

| Quy tắc xóa | Số dòng |
| --- | ---: |
| R1 | 81 |
| R1s | 24 |
| R2 | 321 |
| R3 | 19 |

| File | Số dòng xóa |
| --- | ---: |
| js/discover.js | 1 |
| js/interior/special/chosat.js | 11 |
| js/interior/special/nhahat.js | 13 |
| js/life.js | 1 |
| js/lm/rap78.js | 1 |
| js/world.js | 418 |

Năm dòng mới trên nguồn BASE: discover.js:75 (options.signs, Unresolved member signs); world.js:8626 và :8760 (txt, Dynamic concatenation); world.js:12454 hai dòng (Non-string / Unknown property sign). Bốn dòng world biến mất sau Task 5; dòng discover giữ để owner xử lý. Non-source multiset không giống BASE: hai aggregate literal errors bị thay bởi ba aggregate errors, không được coi là identical. Toàn bộ members và source offsets có trong plan_compare.json và contexts/proofs; các members không đạt policy được tách ở dưới.

Median 3 lượt planBuild BASE-source: BASE 72458/71454/72030 ms, median 72030; candidate 65176/65594/65321 ms, median 65321; ratio 0.907. Đạt Task 6 (không quá 1,5× hoặc +30 s). Không có claim GPU/perf trình duyệt.

## Task 5 — world.js

Chỉ 5 rewrite luồng chữ bằng frozen literal tables theo key, cộng 29 lần dùng lại literal từ chính các bảng để không tăng i18n. Ba đăng ký lightbox giữ literal nguyên văn cho consumer có sẵn. Bảng LIGHTBOX/STREET/HOUSE giữ cặp vi/en; các call đang vẽ vẫn lấy đúng vi cũ. Hai bảng shop là identity table. Không thay geometry/colour/size/draw order hoặc landmark/school names.

| Site | Dòng candidate | Biểu thức sau | Số string reachable |
| --- | --- | --- | ---: |
| 1 | world.js:17462 | `lightboxSign(args[0], LIGHTBOX_TEXT[args[1]].vi, args[2], args[3], args[4], world, scene)` | 3 |
| 2 | world.js:21741 | `STREET_SIGN_TEXT[st.n].vi` | 26 |
| 3 | world.js:9492 | `HOUSE_NUMBER_TEXT[num].vi` | 2 |
| 4 | world.js:12660 | `v3Sign(V3_SHOP_TEXT[o.sign], o.bg` | 14 |
| 5 | world.js:17088 | `s4Sign(S4_SHOP_TEXT[txt], bg, fg)` | 10 |

E/world_text_equiv.json chứa tập reachable trước=sau ở từng site (55 entries trong 5 bảng) và danh sách 29 literal reuse. E/verify_world.mjs bỏ đúng 5 table declaration, đảo đúng 5 text rewrite và các literal reuse, rồi so sánh toàn bộ AST với BASE (bỏ offsets/raw quote spelling): equal. Đây là kiểm chứng không đổi logic/geometry/colour ngoài phần chữ được phép. world_fix2_signs cuối: 4/4 pass; cả bốn kiểm tra raw lightbox registration được giữ.

## Probe commit và dispatch còn lại

Probe chính xác tại commit mã 4048924c8: 153 source-context rows; world.js 0; provider ON; elapsed 77422 ms. E/residual_after.json giữ mọi dòng, E/residual_dispatch.json thêm blocker/reference/owner/fix.

So trực tiếp plan commit mã với BASE: tổng 784 → 334 errors; source-context 604 → 153, giữ 152/xóa 452/thêm 1 (discover.js:75). Toàn bộ 452 dòng xóa được map: R1 81, R1s 24, R2 321, R3 19, rewrite 7. Trong 452 có đủ 425 dòng world.js. Không có R5 caller row cần pairing; dòng discover không thuộc ngoại lệ này. Non-source vẫn 180 → 181 và member sets khác BASE, nên A3 FAIL cả khi sau Task 5 chỉ còn một source-context addition.

| Nhóm dispatch được spec gọi tên | BASE rows | Candidate rows | Kết quả / blocker |
| --- | ---: | ---: | --- |
| js/act3d/textures.js (textures.js:96 trong spec) | 16 | 16 | Numeric row :96 retained: drawChessBoard has two separate for(let i...) declarations. The current collector creates scopes for functions/blocks but not ForStatement; both loop bindings are merged, so numericExpression sees multiple updates instead of the single proved loop update. |
| js/jobs4/port/pilot.js | 2 | 2 | Unresolved scalar conversion |
| js/jobs4/port/pilot_props.js | 2 | 2 | Unresolved scalar conversion |
| js/jobs4/transport/route_sheet.js | 1 | 1 | Unresolved scalar conversion |
| js/life2.js | 1 | 1 | Unresolved scalar conversion |
| js/ui/tour-postcard.js | 6 | 6 | Unsupported call in text flow; Unresolved scalar conversion |
| js/v2/street_events.js | 4 | 4 | Unresolved scalar conversion; Element iteration requires an immutable literal array |
| js/lm/kit.js | 4 | 4 | Dynamic import target is not a literal: js/gfx/lm/index.js |
| js/lm/buudien.js | 2 | 2 | Array hole/spread in text flow |
| js/lm/bvviettiep.js | 1 | 1 | Unsupported call in text flow |
| js/lm/general_compound.js | 1 | 1 | Unresolved member text |
| js/interior/special/kit.js | 1 | 1 | Element iteration requires an immutable literal array |
| js/facade_atlas.js | 4 | 4 | Element iteration requires an immutable literal array |
| js/interior/special/chosat.js | 14 | 3 | Unresolved member vi; Dynamic template in text flow; Non-string sign input |
| js/interior/special/nhahat.js | 20 | 7 | Unsupported call in text flow; Non-string sign input; Escaped sign input requires review; Non-literal member |
| js/lm/rap78.js | 4 | 3 | Non-string sign input; Computed/spread/method object flow |
| js/lm/ubnd.js | 1 | 1 | Non-string sign input |

| File:line:col còn lại | Reason / blocker cụ thể | Owner xử lý | Fix đề nghị |
| --- | --- | --- | --- |
| js/act3d/textures.js:41:20 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:41:20 | Unresolved member vi | owner js/act3d; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/act3d/textures.js:42:18 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:42:18 | Unresolved member vi | owner js/act3d; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/act3d/textures.js:46:20 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:46:20 | Unresolved member glyph | owner js/act3d; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/act3d/textures.js:47:18 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:47:18 | Unresolved member glyph | owner js/act3d; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/act3d/textures.js:96:104 | Unresolved scalar conversion — drawChessBoard has two separate for(let i...) declarations. The current collector creates scopes for functions/blocks but not ForStatement; both loop bindings are merged, so numericExpression sees multiple updates instead of the single proved loop update. | RG4a classifier follow-up + owner js/act3d | Tạo lexical scope cho mỗi for-loop và thêm twin hai vòng cùng tên i; giữ rejection của mutation ngoài loop. Chưa mở feature sau T+110. |
| js/act3d/textures.js:126:105 | Unresolved binding word — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/act3d; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/act3d/textures.js:174:466 | Unresolved binding word — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/act3d; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/act3d/textures.js:151:105 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:151:105 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:151:105 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:151:105 | Mutated array/object text flow — Mutated array/object text flow | owner js/act3d; điều phối RG4c–e | Tách dữ liệu literal khỏi container bị write/escape, hoặc đi qua UiText theo TEXT_RULE. |
| js/act3d/textures.js:173:55 | Unresolved binding word | owner js/act3d; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:163:128 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:163:134 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:163:137 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:164:57 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:164:63 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/cellsink.js:164:85 | Unresolved signage callee binding | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/club_world.js:18:170 | Unresolved member name — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/club_world.js:18:228 | Branch-dependent sign text — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/club_world.js:18:297 | Dynamic template in text flow — Dynamic template in text flow | owner js; điều phối RG4c–e | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/discover.js:75:42 | Unresolved member signs | RG4b / owner discover | Đổi tên predicate heuristic cùng mọi caller (owner RG4b); không miễn object options unknown. |
| js/facade_atlas.js:417:16 | Unresolved member t — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/facade_atlas.js:417:64 | Unresolved member t — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/facade_atlas.js:1207:26 | Unresolved member t — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/facade_atlas.js:1207:26 | Unresolved member t — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/entrances.js:6:265 | Branch-dependent sign text — Element iteration requires an immutable literal array | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/entrances.js:12:491 | Branch-dependent sign text — Element iteration requires an immutable literal array | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/scene.js:65:269 | Branch-dependent sign text — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/scene.js:66:443 | Unsupported call in text flow — Unsupported call in text flow | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/scene.js:69:195 | Branch-dependent sign text — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/scene.js:69:195 | Unsupported call in text flow — Unsupported call in text flow | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/shop4.js:44:241 | Branch-dependent sign text — Reassigned binding place | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/shop4.js:45:2 | Branch-dependent sign text — Reassigned binding place | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/shop4.js:57:120 | Branch-dependent sign text — Reassigned binding place | owner js/interior; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/chosat.js:78:74 | Unresolved member vi | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/chosat.js:80:106 | Branch-dependent sign text — Dynamic template in text flow | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/chosat.js:80:186 | Non-string sign input | owner js/interior/special; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/interior/special/kit.js:80:42 | Unresolved binding line — Element iteration requires an immutable literal array | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/nhahat.js:38:73 | Unsupported call in text flow | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/nhahat.js:38:99 | Non-string sign input | owner js/interior/special; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/interior/special/nhahat.js:77:20 | Branch-dependent sign text — Escaped sign input requires review | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/nhahat.js:77:96 | Branch-dependent sign text — Non-literal member | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/nhahat.js:77:131 | Non-string sign input | owner js/interior/special; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/interior/special/nhahat.js:77:145 | Branch-dependent sign text — Non-literal member | owner js/interior/special; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/interior/special/nhahat.js:77:161 | Non-string sign input | owner js/interior/special; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/jobs4/port/pilot.js:215:82 | Unresolved scalar conversion — Unresolved scalar conversion | owner js/jobs4/port; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/jobs4/port/pilot.js:289:84 | Unresolved scalar conversion — Unresolved scalar conversion | owner js/jobs4/port; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/jobs4/port/pilot_props.js:223:163 | Branch-dependent sign text — Unresolved scalar conversion | owner js/jobs4/port; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/jobs4/port/pilot_props.js:223:244 | Branch-dependent sign text — Unresolved scalar conversion | owner js/jobs4/port; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/jobs4/service/fishing.js:294:199 | Unsupported call in text flow — Unsupported call in text flow | owner js/jobs4/service; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/jobs4/transport/route_sheet.js:42:247 | Unresolved scalar conversion | owner js/jobs4/transport; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/life.js:390:284 | Unresolved binding glyph — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/life.js:409:537 | Computed member in text flow — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/life.js:57:3 | Unresolved binding glyph — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/life.js:410:109 | Computed member in text flow — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/life2.js:52:295 | Unresolved scalar conversion — Unresolved scalar conversion | RG3 + owner js | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/buudien.js:93:52 | Unresolved binding ch — Array hole/spread in text flow | owner js/lm; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/buudien.js:94:41 | Unresolved binding ch — Array hole/spread in text flow | owner js/lm; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/bvviettiep.js:118:309 | Unsupported call in text flow | owner js/lm; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/general_compound.js:158:69 | Unresolved member text | owner js/lm; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/kit.js:298:16 | Unresolved binding text — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/lm; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/lm/kit.js:299:71 | Unresolved binding sub — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/lm; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/lm/kit.js:1347:16 | Unresolved binding title — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/lm; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/lm/kit.js:1348:78 | Unresolved binding sub — Dynamic import target is not a literal: js/gfx/lm/index.js | owner js/lm; điều phối RG4c–e | Khép graph import động thành tập module literal và bỏ escape/alias API trước khi ủy quyền caller. |
| js/lm/rap78.js:74:34 | Non-string sign input | owner js/lm; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/lm/rap78.js:76:40 | Computed/spread/method object flow | owner js/lm; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/lm/rap78.js:89:46 | Non-string sign input | owner js/lm; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/lm/school_kit.js:175:23 | Unresolved member title | owner js/lm; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/lm/school_kit.js:175:38 | Non-string sign input | owner js/lm; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/lm/ubnd.js:204:37 | Non-string sign input | owner js/lm; điều phối RG4c–e | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/net/nametags.js:156:18 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:158:16 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:163:18 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:168:20 | Branch-dependent sign text — Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:170:18 | Branch-dependent sign text — Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:182:16 | Unresolved member eic | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:40 | Unresolved member eic | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:57 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:57 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:57 | Branch-dependent sign text — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:57 | Branch-dependent sign text — Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/nametags.js:272:57 | Branch-dependent sign text — Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:610:40 | Unresolved binding band | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:764:44 | Unsupported syntax AwaitExpression | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1346:103 | Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/net/net.js:1395:67 | Reassigned binding txt — Reassigned binding txt | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1468:17 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1591:19 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1601:85 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1617:113 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1619:98 | Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:605:52 | Unresolved binding band | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:750:5 | Unsupported syntax AwaitExpression | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1183:34 | Dynamic concatenation in text flow | RG3 + owner js/net | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/net/net.js:1184:36 | Reassigned binding txt — Reassigned binding txt | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1185:38 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1185:38 | Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1185:38 | Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1185:38 | Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:1388:46 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/net/net.js:2168:74 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/net | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/opera_banners.js:99:69 | Unresolved binding txt — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/opera_banners.js:126:37 | Unresolved binding t — Element iteration requires an immutable literal array | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/phone/quan.js:30:244 | Unresolved member name — Element iteration requires an immutable literal array | owner js/phone; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/phone/quan.js:33:428 | Unresolved member name — Element iteration requires an immutable literal array | owner js/phone; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/quests.js:102:18 | Unsupported call in text flow | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/quests.js:116:16 | Dynamic template in text flow | owner js; điều phối RG4c–e | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/quests.js:128:14 | Dynamic template in text flow | owner js; điều phối RG4c–e | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/quests.js:142:16 | Dynamic template in text flow | owner js; điều phối RG4c–e | Chứng minh từng hole numeric hoặc dùng UiText transform; giữ per-literal policy. |
| js/shopsign_atlas.js:146:16 | Unresolved member text — Unsupported call in text flow | owner js; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/share.js:16:130 | Unsupported call in text flow | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/share.js:16:130 | Unresolved member name — Element iteration requires an immutable literal array | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/share.js:16:130 | Non-string sign input | RG3 + owner js/ui | Truyền TEXT field trực tiếp tại caller; giữ refusal cho object/unknown còn lại. |
| js/ui/share.js:16:130 | Branch-dependent sign text — Non-literal or null member | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:65:92 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:67:65 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:68:164 | Unresolved scalar conversion — Unresolved scalar conversion | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:80:13 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:80:13 | Unsupported call in text flow — Unsupported call in text flow | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/ui/tour-postcard.js:80:13 | Unresolved scalar conversion — Unresolved scalar conversion | RG3 + owner js/ui | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/street_events.js:98:60 | Unresolved scalar conversion — Unresolved scalar conversion | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/street_events.js:105:45 | Branch-dependent sign text — Element iteration requires an immutable literal array | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/street_events.js:166:29 | Unresolved scalar conversion — Unresolved scalar conversion | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/street_events.js:166:29 | Branch-dependent sign text — Element iteration requires an immutable literal array | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:105:67 | Unsupported call in text flow | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:112:41 | Branch-dependent sign text — Unsupported syntax ChainExpression | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:112:41 | Unresolved binding label | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:125:27 | Unsupported call in text flow | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:126:36 | Branch-dependent sign text — Unsupported syntax ChainExpression | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/transit.js:141:36 | Branch-dependent sign text — Unsupported syntax ChainExpression | RG3 + owner js/v2 | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:495:75 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:497:16 | Unresolved member name | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:500:16 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:507:81 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:507:81 | Unresolved member name | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:507:81 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:553:104 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:553:104 | Unresolved member name | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:553:104 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:556:20 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:556:20 | Unresolved member name | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/vehicle_kit_transit.js:556:20 | Unresolved member route | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/world_meshes.js:141:18 | Unsupported call in text flow — Unsupported call in text flow | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/world_meshes.js:142:87 | Branch-dependent sign text — Unsupported syntax ChainExpression | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/world_meshes.js:221:25 | Unsupported call in text flow — Unsupported call in text flow | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/v2/world_meshes.js:221:25 | Branch-dependent sign text — Unsupported syntax ChainExpression | owner js/v2; điều phối RG4c–e | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/world_labels.js:276:16 | Unresolved member displayText — Mutated array/object text flow | RG3 + owner js | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |
| js/world_labels.js:379:15 | Unresolved member displayText — Mutated array/object text flow | RG3 + owner js | Chứng minh toàn bộ literal callers/projection; nếu là content/player thì contentText hoặc userText rồi drawUiText. |

Owner package trong bảng là owner theo đường dẫn. Spec không cung cấp phân công riêng từng RG4c–e; không tự nhận quyền sửa file chỉ đọc. Những blocker cần đổi chữ/policy chuyển RG2; content/player flow chuyển owner module + RG3 theo TEXT_RULE; helper heuristic và escaped reference chuyển owner module + RG4b/RG4c–e để điều phối.

R3 còn thiếu case thực tế textures.js:96 (đường dẫn hiện tại js/act3d/textures.js): hai vòng for(let i...) liên tiếp trong drawChessBoard bị collector thiếu lexical scope cho ForStatement gộp binding, vì vậy điều kiện “chỉ một loop update” không chứng minh được String(8-i). Test loop độc lập xanh nhưng không bao phủ cặp loop cùng tên này; đây là phần RG4a chưa khép, không gán cho package khác hoặc môi trường. Đã ghi fix đề nghị trong residual_dispatch.json và FAIL TASK 3 trong self_review; không mở feature sau T+110.

## Literal failing giữ nguyên

Policy cũ không chấp nhận thêm những chữ mà finite-set/injected-options nay chứng minh được. Không sửa thành viên failing để đạt gate. Riêng SỐ + numeric được phân loại là skeleton hữu hạn nhưng vẫn bị sign/phone policy kiểm cả hai skeleton; không miễn policy do numeric proof.

Trên nguồn BASE, builder mới phát hiện 11 literal world chưa được policy nhận. Sau Task 5, bảng chữ tương đương làm raw literal scanner thấy thêm các tên đường đã vẽ từ trước và hai nhãn số nhà: tổng 37 trong world.js. Đây là delta policy thực dù tập chữ hiển thị không đổi; không gọi nó là identical hoặc tự thêm manifest row. Tên landmark/đường giữ nguyên và chuyển owner xem xét policy.

| File | Members chưa được policy nhận | Owner / hành động |
| --- | --- | --- |
| js/world.js | "LÊ HỒNG PHONG", "ĐỖ MƯỜI", "HÙNG VƯƠNG", "MÁNG NƯỚC", "LÊ QUANG ĐẠO", "HỒ SEN", "LÊ THÁNH TÔNG", "HOÀNG VĂN THỤ", "MỚI", "TÔN ĐỨC THẮNG", "BÍNH", "BẠCH ĐẰNG", "NGUYỄN VĂN LINH", "ĐÀ NẴNG", "MÁY CHAI", "TAM BẠC", "TÔ HIỆU", "HỒNG BÀNG", "TRẦN NGUYÊN HÃN", "NGUYỄN ĐỨC CẢNH", "LẠCH TRAY", "LÊ LAI", "TRẦN KIÊN", "TRẦN PHÚ", "ONLINE", "SỐ 234", "SỐ 218", "SỐ 220", "SNACK", "PIZZA", "SALON", "CAFE", "SHOP", "CH 39", "BILLIARDS", "SIM", "SPORTS" | RG2 / owner module: chính sách literal; không sửa trong RG4a |
| js/interior/special/chosat.js | "paper", "Baloo 2" | RG2 / owner module: chính sách literal; không sửa trong RG4a |
| js/interior/special/nhahat.js | "paper", "Quầy vé", "ink", "Sảnh Nhà hát", "Baloo 2" | RG2 / owner module: chính sách literal; không sửa trong RG4a |

## Lệnh, exit và hồi quy

Mọi lệnh dài đi qua `node E/deadline.mjs <seconds> <cmd...>`; wrapper kiểm ancestry và cwd trước mọi tín hiệu, lưu E/owned-signals.jsonl. Không kill theo tên/port/SHA, không giải phóng port hoặc dọn temp của job khác. Các lệnh test có sẵn dùng ephemeral port theo fixture; own gates chỉ Node. Có một lượt replay BASE server thiếu symlink dependency: E/regression-base-server-invalid-deps.log bị loại khỏi kết luận; đã nối server/node_modules của worktree vào BASE tạm (không cài gì) và chạy lại.

| Gate / lệnh | Exit / kết quả | Evidence |
| --- | --- | --- |
| A0 requires bằng git show | file checks pass; exact merge-log condition chưa xác nhận | requires.json |
| A1 `node E/probe.mjs BASE_WORKTREE BASE E/probe-base` | 0, census thực trước edits | census_base.json, census-base.log |
| A2 `node --test --test-concurrency=1 tests/pages/rg4a_classifier.test.mjs` trên BASE | 1, red đúng Unresolved/Non-string | base-red.tap, base-red-final.tap |
| A2 final plain ×3 + `--import ./tests/net/register.mjs` | cả bốn exit 0, 15 pass/0 fail/0 skip mỗi lượt | green-1/2/3.tap, green-preload.tap, new-test-runs.json |
| Final classifier + inherited + RG4b | 0, 259/259, 0 skip | classifier-final2.log |
| A3 `node E/probe.mjs WORKTREE BASE E/probe-final-base3` | command 0; gate FAIL (+5 source, changed literal refusals) | plan_compare.json |
| A4 12 test files được spec chỉ định, concurrency=1, timeout 1800 | BASE 309/3/0; commit cuối: ℹ tests 312; ℹ pass 309; ℹ fail 3; ℹ skipped 0; ℹ duration_ms 493983.632375 | a4-base.log, a4-code-commit.log |
| `node tools/ci_brand_grep.mjs` và `--json`, timeout 300 | 0/0; brand.json byte-identical BASE; content 0 hits | brand-final2.log, brand.json, brand-base.json |
| `node tools/check_i18n_js.mjs --ci`, timeout 300 | 0; inventory 9069 → 9063, 0 new; world 950 → 944 | i18n-final3.log, i18n-world.json, brand-i18n.json |
| A5 selector `--base 35f7005f8ab3305ea7126ab2e4c3a51d706ba183 --json --no-cache` timeout 180 | 0; FULL do fixture reach, không chạy FULL | selection.json, selection-reduced.json |
| A5 `--base BASE --run --no-cache --files-from E/selection-files.txt --test-timeout 180000`, timeout 2700 | lượt đầu 124 do inherited /proc fixture giữ event loop; tiếp tục đúng per-file union | regression-initial.log + bốn log continuation |
| A6 `node --check` classifier/world, `git diff --check` | 0; phạm vi file thuộc WRITE_SET | scope.json, final-checks.log |

A4 có cùng ba assertion lỗi release HEAD ở build_pages/glb_parts và refusal/auth-mode test; không có deploy. Assertion lỗi kế thừa, nhưng payload release error thay đổi theo classifier nên không tuyên bố diagnostic nguyên mảng identical. A4 được chạy lại trên commit mã cuối; classifier inherited/RG4b riêng đạt 259/259 sau thay đổi R1s cuối. Không tạo test còn thiếu hoặc sửa test/pin ngoài WRITE_SET.

SELECTOR_FULL_SKIPPED: fixture mới có reach vượt ngưỡng selector và spec cấm full suite. Dùng reach/modes/stem của selector gốc cho từng file thay đổi, lấy hợp chính xác 694 file; đầu vào CLI rút gọn bỏ fixture cho cùng tập selected và full=false (equivalent=true). Không chạy full suite. runTests gốc chạy các nhóm root/net, v2, pages, other, server; E/regression_coverage.json xác nhận hợp đủ tập đã chọn. Một orchestration attempt feed server path đã strip prefix bị loại khỏi coverage server, sau đó chạy lại đủ 242 path server/test đúng cwd. Không tự tổng hợp một TEST_SELECT cho 694 file; các dòng nguyên văn:

```text
TEST_SELECT pass=654 fail=18 files=82 ms=162556 skip=3
TEST_SELECT pass=1017 fail=7 files=91 ms=686421 skip=6
TEST_SELECT pass=4364 fail=70 files=521 ms=1156634 skip=10
TEST_SELECT pass=3101 fail=9 files=310 ms=1504843 skip=12
```

Test browser được selector chọn đã chạy headless, gồm E9 real-font atlas (pass) và world-cache T1/T3 (cùng refusal asset/horizon trên BASE). Own regression mới không dùng browser; không lấy software rendering làm claim GPU. Lỗi FIX2FU /proc, I1e /proc, NX75/NX76 Linux supervisor, missing /opt fixture, snapshot/pin stale, migration/offGraph và world-ridge được replay trên BASE. Đối chiếu chi tiết 42 file lỗi trong E/regression_comparison.json; giữ riêng mismatch/chưa đủ chứng cứ. Hai regression do edit (world_fix2_signs và rg4b_renames) đã sửa trong WRITE_SET và chạy lại xanh.

Phân loại cuối: {"base/env: normalized diagnostic identical":32,"BASE also fails; payload differs or comparison incomplete (no identical claim)":7,"fixed in WRITE_SET; final rerun passes":2,"base/env: same ENOENT scandir /proc; BASE isolated replay times out":1}. Với hai school snapshot, BASE cũng đỏ nhưng source hash candidate khác BASE do rewrite được phép; không gán base/env và không sửa pin ngoài WRITE_SET. Với ba Pages release assertions, payload thay đổi do proof/literal findings. Hai world-cache cùng lỗi tài nguyên nhưng transcript/cells/timing khác, không gọi byte-identical.

| File hồi quy từng đỏ | Đối chứng cuối |
| --- | --- |
| server/test/i1a_economy.test.js | base/env: normalized diagnostic identical |
| server/test/i1e_internal.test.js | base/env: normalized diagnostic identical |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env: normalized diagnostic identical |
| tests/cityx_data.test.mjs | base/env: normalized diagnostic identical |
| tests/cityx_traffic_data.test.mjs | base/env: normalized diagnostic identical |
| tests/doson_flagoff.test.mjs | base/env: normalized diagnostic identical |
| tests/e10_hermetic_census.test.mjs | base/env: normalized diagnostic identical |
| tests/e3b_buildings.test.mjs | base/env: normalized diagnostic identical |
| tests/fix2fu_watchdog.test.mjs | base/env: normalized diagnostic identical |
| tests/gfx_ao1a_bake.test.mjs | base/env: normalized diagnostic identical |
| tests/gfx_xb2c_health_world_t1.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/gfx_xb2c_health_world_t3.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/gfx_xb5bsl_slices.test.mjs | base/env: normalized diagnostic identical |
| tests/lm/m2l2_baodai.test.mjs | base/env: normalized diagnostic identical |
| tests/net/nx79_road_scope_lifetime.test.mjs | base/env: normalized diagnostic identical |
| tests/nq/nq13_integration.test.mjs | base/env: normalized diagnostic identical |
| tests/nx78_cityx_fixture_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: normalized diagnostic identical |
| tests/pages/build_pages.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/pages/glb_parts.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/pages/rg4b_renames.test.mjs | fixed in WRITE_SET; final rerun passes |
| tests/ring_a_ne.test.mjs | base/env: normalized diagnostic identical |
| tests/ring_a_sw.test.mjs | base/env: normalized diagnostic identical |
| tests/ring_surface.test.mjs | base/env: normalized diagnostic identical |
| tests/schools/sc07_integration.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/schools/sc07r_legacy.test.mjs | BASE also fails; payload differs or comparison incomplete (no identical claim) |
| tests/v2/g3a_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g3c_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g4a_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g4b_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g4c_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g4d_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/g4e_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/i1e_activation.test.mjs | base/env: same ENOENT scandir /proc; BASE isolated replay times out |
| tests/v2/i1e_proof.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/nx07_migration_scope.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/nx21_port_isolation.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: normalized diagnostic identical |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: normalized diagnostic identical |
| tests/world1_ridge_dragons.test.mjs | base/env: normalized diagnostic identical |
| tests/world_fix2_signs.test.mjs | fixed in WRITE_SET; final rerun passes |

## Incidental

Không có edit incidental ngoài WRITE_SET. Không sửa assertion hash/count/registry ngoài phạm vi. BASE worktree nằm trong E, dùng chỉ cho đối chứng; được gỡ sau khi toàn bộ replay/probe kết thúc, trạng thái sạch trước khi gỡ lưu trong base-removal.json. Các fixture/source được copy để chạy BASE red đã gỡ ngay sau mỗi lượt.

## RG4a (2026-11-13)

Chứng minh vị trí tham số phải dựa trên toàn bộ use graph, rồi kiểm từng literal trong hợp caller; tên bg/px hoặc tên helper không đủ. Forwarding memo cần chứng minh wrapper thật được trả về và nguyên argument vector. Numeric holes chỉ tách phần không mang chữ; skeleton vẫn phải qua sign/phone policy. Chứng minh hữu hạn có thể lộ thêm literal bị cổng cũ từ chối, nên giảm source-context không tự bảo đảm zero-added hoặc release xanh. Khi base specimen đã có proof, phải giữ sự thật này và chọn memo twin thực sự đỏ. KNOWLEDGE.md chỉ đọc theo WRITE_SET; bài học được ghi tại đây để owner chuyển vào sổ tay.

E/self_review.md rà từng TASK 0–6/A0–A6, có command và evidence; mọi FAIL ngăn GO. Code được commit trên nhánh riêng với message tiếng Việt và trailer yêu cầu. Không push/deploy.

Kết luận lịch sử RG4a (13/11): NO-GO: A3 thêm source-context/literal refusals và non-source errors không identical; R3 còn textures.js:96; exact REQUIRES_LOG chưa được xác nhận

## RG4aFU — rà soát tiếp nối 14/11/2026

BASE của phần tiếp nối là `2d17603bd4b81b83f7f41777b71cb845db30990b`, không dùng ref noibo cục bộ. Nhánh `mac/RG4aFU`, host macOS arm64, Node-only/GPU=0 cho các cổng tự viết. Bằng chứng ở `/Users/macstudio/hp-world-work/jobs-out/RG4aFU/evidence`. Hai tiền đề file-content đạt: classifier có `call-site union`, test có tên bắt buộc `RG4a style slots of a module-local sign helper are not text`. Các con số và kết luận phía trên là lịch sử RG4a; phần này ghi kết quả trên BASE đã merge.

1. Collector cấp lexical scope cho từng `ForStatement`; `let i` của hai vòng liên tiếp không còn gộp writes. Vẫn hoist `var` tới function và từ chối body-write hoặc đọc ngoài lexical scope. `js/act3d/textures.js:96:104` (`String(8 - i)`) đã hết refusal, có witness R3 trong `probe-candidate-final/contexts.json` và `plan_compare.json`.
2. R1 lần theo member đọc tĩnh của parameter và const alias tới consumer đã được chứng minh. Comparison, `!`, `if` được nhận; text sink, raw return, store, unknown call, dynamic key và member write vẫn giữ TEXT. Twins local/imported có condition accepted và text sink refused. BASE ghim đã dùng `shouldShowExperienceLabel` trong discover; hàng `shouldShowExperienceSign` từ review không còn trước khi sửa, và cả hai probe đều có 0 unknown ở `js/discover.js`. Không ghi đó là một hàng do RG4aFU xóa.
3. R1s thêm bare identifiers `^[a-z_]+$` và các font-family token đã biết chỉ dưới `ink`, `font`, `serif`. Mọi dạng mới đều phải không khớp `brandWatchHit`; test lấy token động từ BRAND_WATCH và giữ refusal cả chữ thường, underscore bao quanh token và tên nhiều từ viết bằng underscore. Unknown font family, prose, khóa ngoài phạm vi, property không chứng minh và text sink thật vẫn bị kiểm. `paper`, `ink`, `Baloo 2` đã hết false positive ở hai interior.
4. Không sửa literal, world.js, geometry, màu, cỡ hoặc policy/manifest/baseline. Các literal còn lại chuyển RG2/owner ở bảng dưới; `owner-members.json` giữ mỗi member cùng origin và sink locations.

| File / owner RG2 hoặc module owner | Members còn bị policy từ chối |
| --- | --- |
| `js/world.js` — 37 | `LÊ HỒNG PHONG`, `ĐỖ MƯỜI`, `HÙNG VƯƠNG`, `MÁNG NƯỚC`, `LÊ QUANG ĐẠO`, `HỒ SEN`, `LÊ THÁNH TÔNG`, `HOÀNG VĂN THỤ`, `MỚI`, `TÔN ĐỨC THẮNG`, `BÍNH`, `BẠCH ĐẰNG`, `NGUYỄN VĂN LINH`, `ĐÀ NẴNG`, `MÁY CHAI`, `TAM BẠC`, `TÔ HIỆU`, `HỒNG BÀNG`, `TRẦN NGUYÊN HÃN`, `NGUYỄN ĐỨC CẢNH`, `LẠCH TRAY`, `LÊ LAI`, `TRẦN KIÊN`, `TRẦN PHÚ`, `ONLINE`, `SỐ 234`, `SỐ 218`, `SỐ 220`, `SNACK`, `PIZZA`, `SALON`, `CAFE`, `SHOP`, `CH 39`, `BILLIARDS`, `SIM`, `SPORTS` |
| `js/interior/special/chosat.js` — 14 | `Tầng 1 — Hải sản`, `Tầng 1 — Rau củ, thịt`, `Tầng 1 — Đồ ăn chín`, `Tầng 2 — Khô, gia vị`, `Tầng 2 — Vải, quần áo`, `Tầng 2 — Gia dụng, hoa, đồ cũ`, `Lên tầng`, `Xuống tầng`, `Khu 1A`, `Khu 1B`, `Khu 1C`, `Khu 2A`, `Khu 2B`, `Khu 2C` |
| `js/interior/special/nhahat.js` — 4 | `Lịch diễn Nhà hát lớn`, `Đêm nhạc Giai điệu phố cảng`, `Quầy vé`, `Sảnh Nhà hát` |

`Quầy vé` tại nhahat.js:87 và `Sảnh Nhà hát` tại :91 giữ nguyên để owner xét. Toàn bộ 37 member world.js đã có trên BASE đã merge và giữ nguyên trong candidate; không gọi đây là literal mới do RG4aFU tạo.

### A3 sau merge

Chạy `evidence/probe.mjs` hai lần: builder BASE trước sửa và builder candidate, cùng nguồn Git BASE ghim, provider ON, cùng ngày `2026-11-13T00:00:00.000Z`. Probe dùng API thật; source module được phân tích bằng AST thay vì import/thực thi để suy flow. Đây là so sánh plan thuần, không build/deploy. `evidence/compare_plan.mjs` giữ phép hiệu multiset từ attachment compare_plan, và đối chiếu member đầy đủ thay vì chỉ sáu chữ đầu của thông báo aggregate.

| Số hàng | BASE builder | Candidate builder |
| --- | ---: | ---: |
| Source-context | 114 | 113 |
| Non-source | 179 | 179 |
| Tổng | 293 | 292 |
| world.js source-context | 0 | 0 |
| discover.js source-context | 0 | 0 |

Raw multiset: ADDED=2, REMOVED=3. Source-context ADDED=0, REMOVED=1: `js/act3d/textures.js:96:104: source-context: Unresolved scalar conversion`. Non-source ADDED=2, REMOVED=2: hai thông báo aggregate interior thay đổi khi bỏ đúng style false positives (chosat 16→14; nhahat 7→4). Không có policy member mới trong năm file đối chiếu; bỏ `paper`/`Baloo 2` ở chosat và `paper`/`ink`/`Baloo 2` ở nhahat. Các byte đầu vào của năm file kiểm chi tiết trùng SHA-256 hai bên. Các thông báo đầy đủ, member sets và witness R3 nằm trong `plan_compare.json`.

Vì thông báo aggregate đổi, hai predicate A3 gốc `zeroAdded` và `nonSourceIdentical` vẫn FAIL; không gọi raw delta là zero hoặc release xanh. Builder vốn từ chối trên BASE, và candidate vẫn từ chối 292 hàng. Phần code RG4aFU được đánh giá riêng với kiểm hồi quy mới và so lỗi BASE; trạng thái phát hành gốc ở cuối tài liệu vẫn NO-GO.

### Kiểm tra RG4aFU

Exact BASE red: đưa duy nhất file test mới vào worktree BASE riêng, chạy `node --test --test-reporter=tap tests/pages/rg4a_classifier.test.mjs`: 15 pass / 3 fail / 0 skip, đúng ba nhóm mới, không parse/import/export error. Khôi phục test BASE ngay sau lượt đó. Candidate cuối có 18/18 classifier tests đạt. Guard cuối còn đổi underscore thành word boundary trước khi kiểm watch; `brand-words-red.tap` ghi red trên candidate chưa harden, và cả ma trận 3 plain + preload bên dưới được chạy lại sau hardening. `final-guard-plan-parity.json` xác nhận toàn bộ plan errors và năm context mục tiêu trùng byte JSON với candidate trước harden.

Ba lượt plain và một lượt `--import ./tests/net/register.mjs`, mỗi lượt chạy đủ `tests/pages/{rg4a_classifier,txp2_finite_set,txp2c_modules,nx17_text_context,nx17f_text_context,czp1_source_context}.test.mjs` với `--test-concurrency=1 --test-reporter=tap`: mỗi lượt 174 pass / 0 fail / 0 skip. Test mới tự nạp register ở câu đầu và chỉ import repo modules động. Syntax checks và diff whitespace đạt.

Lệnh bắt buộc: `timeout --foreground 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2d17603bd4b81b83f7f41777b71cb845db30990b --run`, exit 1. Dòng nguyên văn:

```text
TEST_SELECT pass=4717 fail=76 files=470 ms=4074223 skip=16
```

Selector chọn 471/1720, full=false; một `TEST_SELECT_DARWIN_SKIP` cho `tests/fix2fu_watchdog.test.mjs` là base/env `/proc`, laptop CI chạy lại trên Linux; thực chạy đủ 470 file, nhóm root/net 84, v2 74, pages 21, other 53, server 238. `TEST_SELECT_WAIT 1 slot=4/6` đã nhận suất. Không chạy full suite. Plan thêm tài liệu vào ba file thay đổi vẫn cho cùng 471 path; kết quả cuối lưu ở `selector-final.json`.

28 file từng đỏ đều có đối chứng BASE. 70 failure events có assertion diagnostics trùng sau chuẩn hóa đường dẫn repo, TAP timing/stack, PID `/proc/self/task` và suffix evidence NX140. Sáu assertions còn lại ở build_pages/glb_parts/nx83 cũng đỏ trên BASE; payload plan/fixture thay đổi nên không gọi identical. `regression_coverage.json` giữ đủ 76 events và 0 unproved; một event là parent NX21 `subtestsFailed`, ngoài 75 khối diagnostic con trong spec output. Không sửa test/pin ngoài WRITE_SET. Các source-count assertions RG4d, snapshot trường, off-graph, census và stale hashes được đối chiếu chứ không nới để xanh.

E9 real-font atlas do selector chọn đã chạy headless và đạt; đây là regression chức năng, không phải claim GPU. Own gates/tests vẫn Node-only/GPU=0. Broad selector bắt đầu trước guard word-boundary cuối; chỉ một biểu thức watch guard được thêm trong pha server. `final-code-validation.json` tái dựng chính xác hash classifier đầu lượt khi bỏ duy nhất biểu thức đó; sáu file regression và toàn bộ candidate plan đã chạy lại sau hardening, kết quả ở trên.

I1e hiện có lỗi `/proc` và giữ các inline fixture sống ở cả BASE/candidate. Đã kiểm fresh ancestry và cwd trước khi SIGTERM đúng sáu PID fixture thuộc các lệnh của job này; không giết theo tên/port/branch. `owned-process-audit.json` và `owned-fixture-cleanup.json` giữ chứng cứ. Selector tiếp tục tới cuối. Worktree BASE riêng sạch sau replay và được gỡ khi kết thúc; không sửa input MAC_ATTACH.

Deliverable classifier RG4aFU: GO — ba gap được xử lý, regression mới đỏ trên BASE/xanh trên candidate cuối, không có failure mới chưa giải thích. Trạng thái phát hành/A3 gốc bên dưới giữ NO-GO. Tổng hợp độc lập: `/Users/macstudio/hp-world-work/jobs-out/RG4aFU/RG4aFU_REPORT.md`.

Incidental: không có. Chỉ classifier, test classifier và tài liệu này thuộc WRITE_SET được sửa. KNOWLEDGE.md chỉ đọc; bài học đặt trong báo cáo theo write set. Không push/deploy/release, không sửa literal đang thất bại.

STATUS: NO-GO: phát hành/A3 gốc vẫn bị chặn bởi literal policy và identity của hai thông báo aggregate; R3 textures.js:96 đã hết, không còn là blocker
