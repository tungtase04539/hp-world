# CZP1 source-context classifier report

Pinned BASE: `68a64a1c6281361cc10f8b5d96b53d89cf637d4e`. Branch: `mac/CZP1`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/CZP1`. Native arm64; no push or deployment.
Classifier SHA-256: `0f6435d3a3fc980f310c72c8b269cc62a0b7f3a0615c9754718c6ff8eb340496`. The final committed SHA is recorded in `commit.txt` and the post-commit `final_plan.json`.

The classifier proves local text flows while retaining the NX17 boundaries. The exact A3 non-source error multiset condition is unsatisfied: proving non-sinks removes inherited false findings. This required failure prevents GO. Inherited Mac and repository failures are listed separately and are not the sole reason for the decision.

## Proofs and failing-first evidence

The witness was authored before the first production edit. It was also rerun against the detached pinned BASE after the final fixture additions. `base-red.tap` contains genuine assertion failures from classifier refusals; no missing-export, parse-error, timeout or skip is used as the red witness. The seven positive pattern classes are red on BASE. The test self-loads the register as its first statement and imports repository modules dynamically.

| Pattern / proof | Rule | Witness |
|---|---|---|
| Parameter positions | Only values actually forwarded to a primitive are text. Numeric positions and geometry stay outside the text slots. | positions / DOM helper cases |
| Numeric values | Finite literals, arithmetic, pristine Math methods, scalar conversions and numeric toFixed produce concrete text; booleans still undergo the unchanged sign policy. | numeric / scalar cases |
| Name collisions | Same-module functions are inspected through their primitive consumers. Unknown named callees check every argument. Container identity and selected members prevent unrelated callable taint. | collision / unresolved-name cases |
| Tables and helpers | Literal keys select immutable tables; local literal/template returns and each call site are evaluated separately. Escaping or mutated aliases invalidate table proofs. | tables / helper / calls / mutation cases |
| Async values | Only await of a same-module function returning a resolved value is followed. External promises and request results stay unknown. | async cases |
| External entries and budgets | Exports, default exports and exported container methods retain unknown external callers. Shared alias graphs use a bounded monotone worklist; large numeric exports use an explicit queue. | export scope / large catalogue cases |

| Fixture class | BASE positive refusal reasons | Positive / runtime-brand witness |
|---|---|---|
| positions | Unresolved binding text; Dynamic concatenation in text flow | CZP1 positions: a single generic value has a source proof / CZP1 positions: the same flow keeps the runtime-selected brand blocked |
| numeric | Unsupported call in text flow; Unresolved binding text; Unsupported syntax BinaryExpression | CZP1 numeric: a single generic value has a source proof / CZP1 numeric: the same flow keeps the runtime-selected brand blocked |
| collision | Non-string sign input | CZP1 collision: a single generic value has a source proof / CZP1 collision: the same flow keeps the runtime-selected brand blocked |
| tables | Unresolved member label; Non-string sign input; Unsupported syntax UnaryExpression | CZP1 tables: a single generic value has a source proof / CZP1 tables: the same flow keeps the runtime-selected brand blocked |
| helper | Unsupported call in text flow | CZP1 helper: a single generic value has a source proof / CZP1 helper: the same flow keeps the runtime-selected brand blocked |
| calls | Unresolved binding t; Unresolved binding text | CZP1 calls: a single generic value has a source proof / CZP1 calls: the same flow keeps the runtime-selected brand blocked |
| async | Unsupported syntax AwaitExpression | CZP1 async: a single generic value has a source proof / CZP1 async: the same flow keeps the runtime-selected brand blocked |

Every pattern has a generic/numeric positive, a brand twin selected at runtime from the existing brand data, and branch, unknown-index, text-method and request twins. The table/collision fixtures contain no real business or brand names. Further controls cover defaults, destructuring, closures, DOM forwarding, alias mutation, exported entry points, numeric intrinsic replacement and large numeric catalogues.

`patterns.md` provides three real examples for each syntactic category; `base_patterns.json` assigns all BASE refusals exactly once. The readonly NX17/NX17F tests retain branch, unknown-index, reassignment, unknown template, escaped text, text-method and injected-receiver refusals. Loop variables and map/join aggregates earn no variant union.

## Census

| Measure | BASE | Candidate |
|---|---:|---:|
| Source-context errors | 1934 | 764 |
| Other errors | 255 | 254 |
| Total plan errors | 2189 | 1018 |
| Probe elapsed, ms | 58754 | 84795 |

| File | BASE | Candidate |
|---|---:|---:|
| js/act3d/textures.js | 13 | 17 |
| js/act3d/xq-game.js | 49 | 0 |
| js/bridges.js | 4 | 0 |
| js/cellsink.js | 2 | 6 |
| js/club_tournament_ui.js | 3 | 0 |
| js/club_world.js | 3 | 3 |
| js/discover.js | 1 | 1 |
| js/facade_atlas.js | 38 | 18 |
| js/gfx/kits/cards.js | 1 | 0 |
| js/gfx/kits/lod1.js | 1 | 0 |
| js/gfx/kits/shopfront.js | 2 | 0 |
| js/gfx/street/context.js | 3 | 0 |
| js/gfx/street/facade.js | 2 | 0 |
| js/gfx/street/layout.js | 10 | 0 |
| js/gfx/street/render.js | 8 | 0 |
| js/gfx/street/sign_atlas.js | 6 | 0 |
| js/gfx/street/sign_render.js | 1 | 0 |
| js/interior/entrances.js | 2 | 2 |
| js/interior/scene.js | 6 | 6 |
| js/interior/shop4.js | 5 | 3 |
| js/interior/shop4_view.js | 5 | 3 |
| js/interior/special/chosat.js | 2 | 14 |
| js/interior/special/kit.js | 1 | 1 |
| js/interior/special/nhahat.js | 2 | 20 |
| js/jobs4/board.js | 0 | 4 |
| js/jobs4/port/pilot.js | 2 | 2 |
| js/jobs4/port/pilot_props.js | 62 | 2 |
| js/jobs4/port/stevedore_props.js | 3 | 0 |
| js/jobs4/service/fishing.js | 2 | 1 |
| js/jobs4/service/market.js | 10 | 0 |
| js/jobs4/transport/route_sheet.js | 1 | 1 |
| js/landmarks.js | 1 | 0 |
| js/life.js | 6 | 5 |
| js/life2.js | 1 | 1 |
| js/lm/baotang.js | 5 | 0 |
| js/lm/buudien.js | 12 | 2 |
| js/lm/bvviettiep.js | 68 | 1 |
| js/lm/ga.js | 4 | 0 |
| js/lm/general_compound.js | 2 | 1 |
| js/lm/kit.js | 5 | 4 |
| js/lm/nhahat.js | 3 | 0 |
| js/lm/nhatho.js | 3 | 0 |
| js/lm/nhnn.js | 18 | 0 |
| js/lm/quanhoa.js | 3 | 0 |
| js/lm/rap78.js | 6 | 4 |
| js/lm/school_kit.js | 3 | 2 |
| js/lm/thptnq.js | 7 | 0 |
| js/lm/trienlam.js | 1 | 0 |
| js/lm/ubnd.js | 0 | 1 |
| js/net/nametags.js | 22 | 12 |
| js/net/net.js | 24 | 19 |
| js/npc4.js | 22 | 0 |
| js/npc4_policy.js | 1 | 0 |
| js/npc80/walk.js | 1 | 0 |
| js/npcs.js | 2 | 0 |
| js/opera_banners.js | 2 | 2 |
| js/phone/jobs4.js | 6 | 0 |
| js/phone/quan.js | 2 | 2 |
| js/phone/rep.js | 10 | 6 |
| js/phone/shop4.js | 3 | 0 |
| js/props.js | 4 | 4 |
| js/quests.js | 4 | 4 |
| js/shared/safety.js | 1 | 0 |
| js/shared/trust.js | 17 | 28 |
| js/shared/v2/jobs/food/catalog.js | 1 | 0 |
| js/shared/v2/jobs/port/pilot.js | 6 | 0 |
| js/shared/v2/jobs/service/market.js | 38 | 0 |
| js/shared/v2/npc80/convert.js | 2 | 0 |
| js/shared/v2/shop_sim.js | 1 | 3 |
| js/shared/xiangqi.js | 23 | 0 |
| js/shopsign_atlas.js | 1 | 1 |
| js/streetlife.js | 8 | 2 |
| js/ui/share.js | 3 | 4 |
| js/ui/story2_staging.js | 1 | 0 |
| js/ui/tour-postcard.js | 6 | 6 |
| js/ui/tour_staging.js | 1 | 0 |
| js/ui/v2kit.js | 7 | 0 |
| js/ui3/chess-state.js | 1 | 0 |
| js/ui3/chess.js | 30 | 0 |
| js/v2/street_events.js | 4 | 4 |
| js/v2/transit.js | 11 | 6 |
| js/v2/vehicle_kit_transit.js | 17 | 12 |
| js/v2/world_meshes.js | 6 | 6 |
| js/world.js | 1234 | 516 |
| js/world_labels.js | 2 | 2 |
| lib/three.core.js | 12 | 0 |

| Reason | BASE | Candidate |
|---|---:|---:|
| Branch-dependent sign text | 52 | 171 |
| Computed member in text flow | 20 | 17 |
| Computed/spread/method object flow | 14 | 8 |
| Dynamic concatenation in text flow | 255 | 2 |
| Dynamic template in text flow | 4 | 5 |
| Flow limit or cyclic binding | 63 | 0 |
| Missing signage input | 0 | 1 |
| Mutated array/object text flow | 0 | 8 |
| Non-string sign input | 598 | 143 |
| Reassigned binding current | 3 | 0 |
| Reassigned binding txt | 2 | 2 |
| Reassigned binding x | 2 | 0 |
| Unbound identifier Boolean | 1 | 0 |
| Unknown property sign | 5 | 6 |
| Unresolved binding a | 6 | 5 |
| Unresolved binding b | 5 | 5 |
| Unresolved binding band | 3 | 2 |
| Unresolved binding bg | 0 | 20 |
| Unresolved binding c | 1 | 1 |
| Unresolved binding ch | 2 | 2 |
| Unresolved binding fg | 0 | 18 |
| Unresolved binding glyph | 2 | 2 |
| Unresolved binding icon | 1 | 0 |
| Unresolved binding label | 2 | 1 |
| Unresolved binding line | 1 | 1 |
| Unresolved binding local | 1 | 0 |
| Unresolved binding nameTxt | 1 | 0 |
| Unresolved binding p | 1 | 0 |
| Unresolved binding px | 1 | 0 |
| Unresolved binding qx | 1 | 0 |
| Unresolved binding row | 1 | 0 |
| Unresolved binding s | 1 | 1 |
| Unresolved binding sbg | 0 | 7 |
| Unresolved binding sfg | 0 | 7 |
| Unresolved binding sign | 1 | 0 |
| Unresolved binding signTxt | 4 | 0 |
| Unresolved binding sub | 2 | 2 |
| Unresolved binding t | 2 | 2 |
| Unresolved binding tables | 1 | 1 |
| Unresolved binding text | 17 | 1 |
| Unresolved binding title | 1 | 1 |
| Unresolved binding to | 1 | 0 |
| Unresolved binding toBand | 1 | 4 |
| Unresolved binding txt | 71 | 62 |
| Unresolved binding value | 1 | 0 |
| Unresolved binding word | 3 | 3 |
| Unresolved binding x | 2 | 0 |
| Unresolved member 0 | 30 | 21 |
| Unresolved member 1 | 2 | 20 |
| Unresolved member 2 | 0 | 1 |
| Unresolved member 3 | 0 | 1 |
| Unresolved member bg | 0 | 5 |
| Unresolved member collection | 1 | 0 |
| Unresolved member displayText | 2 | 2 |
| Unresolved member eic | 1 | 2 |
| Unresolved member fg | 0 | 5 |
| Unresolved member glyph | 2 | 2 |
| Unresolved member hi | 3 | 0 |
| Unresolved member isFinite | 3 | 0 |
| Unresolved member name | 9 | 10 |
| Unresolved member price | 0 | 1 |
| Unresolved member route | 8 | 8 |
| Unresolved member sfg | 0 | 40 |
| Unresolved member ssz | 0 | 40 |
| Unresolved member t | 18 | 18 |
| Unresolved member tables | 6 | 0 |
| Unresolved member task | 2 | 0 |
| Unresolved member text | 2 | 2 |
| Unresolved member title | 1 | 1 |
| Unresolved member txt | 3 | 3 |
| Unresolved member value | 4 | 0 |
| Unresolved member vi | 3 | 3 |
| Unresolved scalar conversion | 0 | 9 |
| Unresolved signage callee binding | 405 | 6 |
| Unresolved spread argument in local call | 0 | 23 |
| Unsupported call in text flow | 244 | 28 |
| Unsupported syntax AwaitExpression | 2 | 2 |
| Unsupported syntax BinaryExpression | 23 | 0 |
| Unsupported syntax SpreadElement | 4 | 0 |

The text evaluator retains depth 14, 4,096 operations per flow and 4,000,000 value-flow operations per file. Intrinsic mutation discovery retains its original bounds. Alias and export discovery each have a 4,000,000-step worklist cap; exhaustion produces a located source error and withdraws span relief. The call-context cap is 128. No path, file or line exception was added.
Measured over 86 census modules: maximum value steps 2503872, alias worklist steps 60896, intrinsic steps 74040; maximum requested value depth 15 includes refused depth-15 evaluations. See `limits.json`.

## Policy reconciliation and real findings

228 missing-reference errors are inherited inputs for CZP2. Other inherited provenance and import-map rejections remain in `final_plan.json`. Neither their files nor the sign/brand policy or baselines were edited.

The exact non-source error message delta is:

| Direction | Message |
|---|---|
| added | js/lm/bvviettiep.js: 2 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'core' \| 'near' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed". |
| removed | js/jobs4/service/fishing.js: 2 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'perfect' \| 'good' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed". |
| removed | js/lm/bvviettiep.js: 5 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'core' \| 'near' \| 'flat' \| 'cutout' \| 'sign' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed". |

The fishing helper returns numeric bands and never draws text, so its two lower-case argument findings disappear. Chained builder methods no longer inherit callable taint from the preceding unresolved band call; the direct unresolved band arguments remain subject to policy. This is a proof-driven reduction, but it violates the literal BASE-multiset-union requirement in A3. No waiver is assumed.

The unchanged policy reports 114 concrete text findings. Each row below is a located policy finding, including inherited findings; repeated origins are retained in `real_findings.json`. SC07 owns world source. Other rows name the owning file. Spelling that would trigger the raw brand scanner is represented as an escaped JSON string.

| File:line | Text | Owner |
|---|---|---|
| js/gfx/street/sign_atlas.js:265 | ỂỘỖỮ ĐĂÂÊÔƠƯ ABC | js/gfx/street/sign_atlas.js |
| js/gfx/street/sign_atlas.js:266 | ỂỘỖỮ ABC | js/gfx/street/sign_atlas.js |
| js/gfx/street/street_data.js:4 | BÒ - GÀ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | GIA TRUYỀN | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĂN SÁNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÚN RIÊU | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁNH ĐA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐẶC SẢN | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CƠM - PHỞ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐỒ NHẮM | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TƯƠI SỐNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | NƯỚNG - HẤP | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | NƯỚNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐỒ NƯỚNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | LẨU CUA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | LẨU CÁ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | SINH TỐ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TRÂN CHÂU | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐỒ UỐNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CHÈ - KEM | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TÀO PHỚ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁNH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁNH NGỌT | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁNH SINH NHẬT | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BIA TƯƠI | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁN LẺ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | HÀNG GIA DỤNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TIỆN LỢI | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÁN BUÔN - BÁN LẺ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | QUẦN ÁO | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | NAM - NỮ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TRẺ EM | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | SỬA QUẦN ÁO | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | LINH KIỆN | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | VẬT TƯ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | VÁ XE | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | THAY DẦU | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | SĂM LỐP | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CHĂM SÓC DA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | LÀM MÓNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐA KHOA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | RĂNG HÀM MẶT | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐO MẮT | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐÁ QUÝ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐIỆN HOA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | VĂN PHÒNG PHẨM | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TIỆM ẢNH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ẢNH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CHỤP ẢNH - IN ẢNH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CHĂN GA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐỆM | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | BÀN GHẾ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | VẬT LIỆU | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | SẮT THÉP | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | XI MĂNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | HÀNG MÃ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | PHÒNG GIAO DỊCH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | NGOẠI NGỮ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | TIẾNG ANH | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | GIẶT KHÔ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | KHAI TRƯƠNG | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | GIẢM GIÁ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | CHO THUÊ | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | MỞ CỬA | js/gfx/street/street_data.js |
| js/gfx/street/street_data.js:4 | ĐANG MỞ | js/gfx/street/street_data.js |
| js/interior/special/nhahat.js:80 | Quầy vé | js/interior/special/nhahat.js |
| js/interior/special/nhahat.js:84 | Sảnh Nhà hát | js/interior/special/nhahat.js |
| js/jobs4/port/ship_shift.js:180 | · NPC | js/jobs4/port/ship_shift.js |
| js/jobs4/service/musician.js:40 | M222 114 L241 111 Q246 121 242 132 L222 129 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:41 | M227 111 V108 M236 110 V107 M229 131 V135 M238 132 V136 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:42 | M190 116 V127 M199 116 V127 M208 116 V127 M217 116 V127 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:44 | M125 101 C140 89 156 96 158 107 C158 115 174 117 173 134 C172 155 148 169 126 158 C111 151 109 136 114 125 C119 117 114 109 125 101 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:45 | M123 108 C128 102 136 102 140 104 M124 149 Q145 160 162 141 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:48 | M126 140 L222 75 M128 143 L224 78 M130 146 L226 81 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:53 | M123 136 L143 139 L137 169 L125 197 L110 194 L118 166 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:54 | M142 138 L160 136 L163 166 L178 194 L164 201 L147 172 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:55 | M110 191 L125 195 L124 204 L99 204 Q98 198 110 191 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:56 | M163 195 L177 190 L189 199 Q193 204 185 205 L166 205 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:57 | M123 67 Q143 59 160 72 L169 114 L157 144 Q141 151 119 139 L114 95 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:58 | M131 59 L147 60 L148 76 Q138 83 129 72 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:60 | M120 32 Q124 16 142 18 Q159 20 160 38 L155 58 Q148 71 135 65 L123 54 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:61 | M120 43 Q110 28 122 17 Q138 4 157 17 Q167 24 160 38 L151 30 L142 32 L134 26 L127 34 L127 45 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:62 | M124 43 Q116 38 117 47 Q118 53 125 52 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:63 | M140 42 L142 42 M153 42 L155 42 M147 43 L146 50 L150 50 M140 56 Q146 60 152 55 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:64 | M128 70 L139 78 L149 70 L155 80 L141 88 L124 79 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:65 | M140 84 L149 84 L156 105 L146 100 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:66 | M151 78 L166 115 L158 138 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:68 | M156 77 Q173 78 178 94 L191 102 L185 113 L166 103 L155 94 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:69 | M185 103 L204 92 Q209 85 213 88 L212 94 Q220 93 220 98 Q215 104 205 106 L190 114 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:72 | M122 76 Q108 75 104 90 L100 108 L112 116 L126 95 | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:73 | M101 106 Q97 119 108 127 L134 138 Q145 142 148 136 Q148 131 137 128 L116 115 L115 110 Z | js/jobs4/service/musician.js |
| js/jobs4/service/musician.js:74 | M137 131 L141 136 M132 133 L136 139 | js/jobs4/service/musician.js |
| js/lm/_dummy2.js:43 | near | js/lm/_dummy2.js |
| js/lm/_dummy2.js:45 | core | js/lm/_dummy2.js |
| js/lm/bvviettiep.js:95 | core | js/lm/bvviettiep.js |
| js/lm/bvviettiep.js:271 | near | js/lm/bvviettiep.js |
| js/lm/ga.js:145 | Haiphong Station | js/lm/ga.js |
| js/lm/quanhoa.js:118 | core | js/lm/quanhoa.js |
| js/lm/quanhoa.js:120 | near | js/lm/quanhoa.js |
| js/lm/thcsnq.js:6 | NGO QUYEN SECONDARY SCHOOL | js/lm/thcsnq.js |
| js/lm/thcstp.js:6 | TRAN PHU SECONDARY SCHOOL | js/lm/thcstp.js |
| js/lm/ubnd.js:204 | ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG | js/lm/ubnd.js |
| js/lm/ubnd.js:203 | HAI PHONG CITY PEOPLE’S COMMITTEE | js/lm/ubnd.js |
| js/net/nametags.js:205 | vắng mặt | js/net/nametags.js |
| js/net/nametags.js:205 | away | js/net/nametags.js |
| js/shared/v2/jobs/port/design.js:2279 | W A S D | js/shared/v2/jobs/port/design.js |
| js/shared/v2/jobs/service/design.js:3 | W A S D | js/shared/v2/jobs/service/design.js |
| js/v2/integration/materials.js:54 | G23 / XB3 | js/v2/integration/materials.js |
| js/v2/so_view.js:133 | GÓC PHỐ · SƯU TẦM | js/v2/so_view.js |
| js/v2/so_view.js:133 | CITY CORNERS · COLLECTION | js/v2/so_view.js |
| js/v2/world_meshes.js:137 | NƯỚC MÁT | js/v2/world_meshes.js |
| js/v2/world_meshes.js:137 | VÉ ĐÒ | js/v2/world_meshes.js |
| js/world.js:8752 | SỐ 234 | SC07 / js/world.js |
| js/world.js:12493 | CH 39 | SC07 / js/world.js |

Inherited non-sign release-policy findings remain explicit as well:

| File:line | Policy diagnostic | Owner |
|---|---|---|
| js/gfx/street/index.js:1 | js/gfx/street/index.js:1: còn chữ 'Street view' trong tệp phát hành SAU khi gỡ chú thích (1 lần; gần: … Object.assign(Error(failure?.message??"Street view is not ready"),{resources:fa…) — "audit/", "Street View", "Google" không được phát hành (ghi chú nguồn để trong chú thích; đổi tên khoá/chuỗi). Chỉ cụm ghi công giấy phép chủ dự án duyệt mới vào pages_manifest.json provenanceAcknowledged. | js/gfx/street/index.js |
| js/net/session.js:1 | js/net/session.js:1: còn chữ 'google' trong tệp phát hành SAU khi gỡ chú thích (1 lần; gần: …){const r=await authed("POST","/v1/auth/google/unlink",{},false);check();return …) — "audit/", "Street View", "Google" không được phát hành (ghi chú nguồn để trong chú thích; đổi tên khoá/chuỗi). Chỉ cụm ghi công giấy phép chủ dự án duyệt mới vào pages_manifest.json provenanceAcknowledged. | js/net/session.js |
| js/shared/v2/rep.js:1 | "\u006a\u0073/\u0073\u0068\u0061\u0072\u0065\u0064/\u00762/\u0072\u0065\u0070.\u006a\u0073:1: \u0063ò\u006e \u0063\u0068ữ '\u0067\u006f\u006f\u0067\u006c\u0065' \u0074\u0072\u006f\u006e\u0067 \u0074ệ\u0070 \u0070\u0068á\u0074 \u0068à\u006e\u0068 \u0053\u0041\u0055 \u006b\u0068\u0069 \u0067ỡ \u0063\u0068ú \u0074\u0068í\u0063\u0068 (1 \u006cầ\u006e; \u0067ầ\u006e: …\u0065\u0072\u0074\",\u0074\u0069\u0074\u006c\u0065:{\u0076\u0069:\"\u0043\u0061\u006f \u0074\u0068ủ\",\u0065\u006e:\"\u0045\u0078\u0070\u0065\u0072\u0074\"}}],\u0067\u006f\u006f\u0067\u006c\u0065\u004c\u0069\u006e\u006b\u0052\u0065\u0071\u0075\u0069\u0072\u0065\u0064:\u0074\u0072\u0075\u0065,\u0063\u006c\u006f\u0073\u0065\u0064\u0043\u0069\u0072\u0063\u0075\u0069\u0074\u0053\u0065\u0070…) — \"\u0061\u0075\u0064\u0069\u0074/\", \"\u0053\u0074\u0072\u0065\u0065\u0074 \u0056\u0069\u0065\u0077\", \"\u0047\u006f\u006f\u0067\u006c\u0065\" \u006b\u0068ô\u006e\u0067 đượ\u0063 \u0070\u0068á\u0074 \u0068à\u006e\u0068 (\u0067\u0068\u0069 \u0063\u0068ú \u006e\u0067\u0075ồ\u006e để \u0074\u0072\u006f\u006e\u0067 \u0063\u0068ú \u0074\u0068í\u0063\u0068; đổ\u0069 \u0074ê\u006e \u006b\u0068\u006fá/\u0063\u0068\u0075ỗ\u0069). \u0043\u0068ỉ \u0063ụ\u006d \u0067\u0068\u0069 \u0063ô\u006e\u0067 \u0067\u0069ấ\u0079 \u0070\u0068é\u0070 \u0063\u0068ủ \u0064ự á\u006e \u0064\u0075\u0079ệ\u0074 \u006dớ\u0069 \u0076à\u006f \u0070\u0061\u0067\u0065\u0073_\u006d\u0061\u006e\u0069\u0066\u0065\u0073\u0074.\u006a\u0073\u006f\u006e \u0070\u0072\u006f\u0076\u0065\u006e\u0061\u006e\u0063\u0065\u0041\u0063\u006b\u006e\u006f\u0077\u006c\u0065\u0064\u0067\u0065\u0064." | js/shared/v2/rep.js |
| js/v2/cups_tab.js:1 | js/v2/cups_tab.js:1: còn chữ 'google' trong tệp phát hành SAU khi gỡ chú thích (14 lần; gần: …iền.",en:"Weekly cups award no money."},google:{vi:"Thi xếp hạng cần liên kết Go…) — "audit/", "Street View", "Google" không được phát hành (ghi chú nguồn để trong chú thích; đổi tên khoá/chuỗi). Chỉ cụm ghi công giấy phép chủ dự án duyệt mới vào pages_manifest.json provenanceAcknowledged. | js/v2/cups_tab.js |
| js/gfx/kits/worker.js:1 | js/gfx/kits/worker.js: bare specifier 'node:worker_threads' không có trong importmap | js/gfx/kits/worker.js |
| lib/jsm/libs/basis/basis_transcoder.js:1 | lib/jsm/libs/basis/basis_transcoder.js: bare specifier 'fs' không có trong importmap | lib/jsm/libs/basis/basis_transcoder.js |
| lib/jsm/libs/basis/basis_transcoder.js:1 | lib/jsm/libs/basis/basis_transcoder.js: bare specifier 'path' không có trong importmap | lib/jsm/libs/basis/basis_transcoder.js |

## HUD census

`tests/hud.test.mjs` changes only the `networkRefusals` list. Five entries are removed: one local-name age-change refusal at net.js:605, two age-picker refusals at :724/:762 and their propagated call-site errors at :672/:750. The age picker forwards a callback and returns a Promise; neither is a text argument. The actual `session.setAgeBand` and injected banner consumers, including their call-site evidence, retain 19 required refusals. All bytes outside this list match BASE.

## Residuals

CZP1_RESIDUAL 764

| Class | Count | Finite candidate sets |
|---|---:|---|
| binding-shape(nx17:172) | 248 | ["Bảng tin Hội","Club bulletin"]; ["0"]; ["Lịch diễn\nNhà hát lớn","Đêm nhạc\nGiai điệu phố cảng"]; ["40"]; ["GIÀY DÉP","NỘI THẤT"]; ["","CƠM BÌNH DÂN","PHỞ • BÚN","TẠP HÓA","ĂN VẶT"]; ["","VẬT LIỆU XÂY DỰNG"]; ["161.4"]; ["345.5"]; ["657.4"] |
| binding-shape(nx17:173) | 40 | ["AN TOÀN GIAO THÔNG LÀ HẠNH PHÚC CỦA MỌI NHÀ","KHU DÂN CƯ VĂN HOÁ","NHIỆT LIỆT CHÀO MỪNG NGÀY GIẢI PHÓNG HẢI PHÒNG","XÂY DỰNG NẾP SỐNG VĂN MINH ĐÔ THỊ"]; ["BẢNG TIN","NƯỚC MÁT","VÉ ĐÒ","XĂNG DẦU"]; ["BẢO HIỂM Ô TÔ","GARA Ô TÔ","LỐP XE","SALON Ô TÔ HP","SỬA CHỮA","Ô TÔ"]; ["#1c56a0","#1f7a4d","#8e1f24","#c85a1a"]; ["#c2447e"]; ["#ffffff"]; ["#e03a2a"]; ["#1c56a0"]; ["#2f7d4f"]; ["#f6f4ee"]; ["#c8a22a"]; ["#eef0f2"]; ["#6b5a33"] |
| binding-shape(nx17:174) | 10 | No finite literal set proved |
| binding-shape(nx17:175) | 1 | ["BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP"] |
| cross-module | 397 | ["0"]; ["true"]; ["BÁNH MÌ","CÀ PHÊ","CƠM","GỘI ĐẦU","PHỞ BÒ","SIM THẺ","SỬA XE","TRÀ ĐÁ"]; ["BÚN CÁ","CẮT TÓC","GIẢI KHÁT","NƯỚC MÍA","PHOTO","VÁ SĂM","VĂN PHÒNG","XÔI"]; ["BẢO HIỂM","BẢO HIỂM NHÀ TƯ NHÂN","BẢO HIỂM SỨC KHỎE","BẢO HIỂM TÀU BIỂN","BẢO HIỂM Ô TÔ"]; ["HẢI SẢN","LẨU","QUÁN NƯỚNG","QUÁN ĂN"]; ["KHÁCH SẠN","THỪA PHÁT LẠI"]; ["#1c56a0","#b03a2a"]; ["161.4"]; ["345.5"]; ["657.4"]; ["333.1"]; ["337.2"] |
| injected-receiver | 64 | [""]; ["CHÀO MỪNG QUỐC KHÁNH 2 · 9","MỪNG ĐẢNG · MỪNG XUÂN · MỪNG ĐẤT NƯỚC ĐỔI MỚI","THÀNH PHỐ HOA PHƯỢNG ĐỎ"] |
| network | 4 | No finite literal set proved |
| other | 0 | |

Each remaining site requires a product rewrite or an owner decision. A null candidate set means the supplied source does not bound the value to a finite literal set. No residual is relieved by an exception. `residual.json` also records primitive spans and dependency evidence.

| File:line:column | Class | Reason | Candidate texts |
|---|---|---|---|
| js/act3d/textures.js:41:20 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:41:20 | injected-receiver | Unresolved member vi | null |
| js/act3d/textures.js:42:18 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:42:18 | injected-receiver | Unresolved member vi | null |
| js/act3d/textures.js:46:20 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:46:20 | injected-receiver | Unresolved member glyph | null |
| js/act3d/textures.js:47:18 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:47:18 | injected-receiver | Unresolved member glyph | null |
| js/act3d/textures.js:96:46 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/act3d/textures.js:96:104 | injected-receiver | Unresolved scalar conversion | null |
| js/act3d/textures.js:126:105 | binding-shape(nx17:172) | Unresolved binding word | null |
| js/act3d/textures.js:174:466 | injected-receiver | Unresolved binding word | null |
| js/act3d/textures.js:151:105 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:151:105 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:151:105 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:151:105 | binding-shape(nx17:174) | Mutated array/object text flow | null |
| js/act3d/textures.js:173:55 | binding-shape(nx17:172) | Unresolved binding word | null |
| js/cellsink.js:163:128 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/cellsink.js:163:134 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/cellsink.js:163:137 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/cellsink.js:164:57 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/cellsink.js:164:63 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/cellsink.js:164:85 | binding-shape(nx17:172) | Unresolved signage callee binding | null |
| js/club_world.js:18:170 | cross-module | Unresolved member name | null |
| js/club_world.js:18:228 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/club_world.js:18:297 | binding-shape(nx17:172) | Dynamic template in text flow | null |
| js/discover.js:75:33 | cross-module | Non-string sign input | null |
| js/facade_atlas.js:417:16 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:417:64 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:795:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:795:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:901:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:901:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1101:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1101:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1169:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1169:24 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1194:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1194:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1207:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1207:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1226:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1226:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1372:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/facade_atlas.js:1372:26 | binding-shape(nx17:172) | Unresolved member t | null |
| js/interior/entrances.js:6:265 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/entrances.js:12:491 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/scene.js:65:269 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/scene.js:66:240 | binding-shape(nx17:172) | Branch-dependent sign text | ["Bảng tin Hội","Club bulletin"] |
| js/interior/scene.js:66:443 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/interior/scene.js:69:195 | binding-shape(nx17:172) | Branch-dependent sign text | ["0"] |
| js/interior/scene.js:69:195 | binding-shape(nx17:172) | Branch-dependent sign text | ["0"] |
| js/interior/scene.js:69:195 | cross-module | Unsupported call in text flow | ["0"] |
| js/interior/shop4.js:44:241 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/shop4.js:45:2 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/shop4.js:57:120 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/shop4_view.js:103:17 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/interior/shop4_view.js:105:3 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/interior/shop4_view.js:135:35 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/interior/special/chosat.js:78:74 | cross-module | Unresolved member vi | null |
| js/interior/special/chosat.js:78:79 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:78:94 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:78:104 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:78:107 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:79:24 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:79:38 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:79:47 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:79:50 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:80:106 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/special/chosat.js:80:186 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:80:200 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:80:210 | cross-module | Non-string sign input | null |
| js/interior/special/chosat.js:80:213 | cross-module | Non-string sign input | null |
| js/interior/special/kit.js:80:42 | binding-shape(nx17:172) | Unresolved binding line | null |
| js/interior/special/nhahat.js:38:73 | cross-module | Unsupported call in text flow | null |
| js/interior/special/nhahat.js:38:99 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:38:158 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:68:30 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:68:43 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:68:51 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:68:54 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:77:20 | binding-shape(nx17:172) | Branch-dependent sign text | ["Lịch diễn\nNhà hát lớn","Đêm nhạc\nGiai điệu phố cảng"] |
| js/interior/special/nhahat.js:77:96 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/special/nhahat.js:77:131 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:77:145 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/interior/special/nhahat.js:77:161 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:80:26 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:80:41 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:80:50 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:80:53 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:84:31 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:84:43 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:84:50 | cross-module | Non-string sign input | null |
| js/interior/special/nhahat.js:84:53 | cross-module | Non-string sign input | null |
| js/jobs4/board.js:25:25 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/jobs4/board.js:27:24 | binding-shape(nx17:172) | Dynamic template in text flow | null |
| js/jobs4/board.js:30:26 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/jobs4/board.js:37:28 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/jobs4/port/pilot.js:215:82 | cross-module | Unresolved scalar conversion | null |
| js/jobs4/port/pilot.js:289:84 | cross-module | Unresolved scalar conversion | null |
| js/jobs4/port/pilot_props.js:223:163 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/jobs4/port/pilot_props.js:223:244 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/jobs4/service/fishing.js:294:199 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/jobs4/transport/route_sheet.js:42:247 | binding-shape(nx17:172) | Unresolved scalar conversion | null |
| js/life.js:388:39 | cross-module | Missing signage input | null |
| js/life.js:390:284 | cross-module | Unresolved binding glyph | null |
| js/life.js:409:537 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/life.js:57:3 | cross-module | Unresolved binding glyph | null |
| js/life.js:410:109 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/life2.js:52:295 | injected-receiver | Unresolved scalar conversion | null |
| js/lm/buudien.js:93:52 | binding-shape(nx17:172) | Unresolved binding ch | null |
| js/lm/buudien.js:94:41 | binding-shape(nx17:172) | Unresolved binding ch | null |
| js/lm/bvviettiep.js:118:309 | binding-shape(nx17:175) | Unsupported call in text flow | ["BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP"] |
| js/lm/general_compound.js:158:69 | binding-shape(nx17:172) | Unresolved member text | null |
| js/lm/kit.js:288:16 | injected-receiver | Unresolved binding text | null |
| js/lm/kit.js:289:71 | injected-receiver | Unresolved binding sub | [""] |
| js/lm/kit.js:1337:16 | injected-receiver | Unresolved binding title | null |
| js/lm/kit.js:1338:78 | injected-receiver | Unresolved binding sub | [""] |
| js/lm/rap78.js:74:34 | injected-receiver | Non-string sign input | null |
| js/lm/rap78.js:76:40 | injected-receiver | Computed/spread/method object flow | null |
| js/lm/rap78.js:89:46 | injected-receiver | Non-string sign input | null |
| js/lm/rap78.js:89:46 | injected-receiver | Computed/spread/method object flow | null |
| js/lm/school_kit.js:175:23 | injected-receiver | Unresolved member title | null |
| js/lm/school_kit.js:175:38 | injected-receiver | Non-string sign input | null |
| js/lm/ubnd.js:204:37 | injected-receiver | Non-string sign input | null |
| js/net/nametags.js:156:18 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:158:16 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:163:18 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:168:20 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:170:18 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:182:16 | binding-shape(nx17:172) | Unresolved member eic | null |
| js/net/nametags.js:272:40 | binding-shape(nx17:172) | Unresolved member eic | null |
| js/net/nametags.js:272:57 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:272:57 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:272:57 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:272:57 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/nametags.js:272:57 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/net/net.js:610:40 | network | Unresolved binding band | null |
| js/net/net.js:764:44 | network | Unsupported syntax AwaitExpression | null |
| js/net/net.js:1346:103 | binding-shape(nx17:172) | Dynamic concatenation in text flow | null |
| js/net/net.js:1395:67 | binding-shape(nx17:174) | Reassigned binding txt | null |
| js/net/net.js:1468:17 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1591:19 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1601:85 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1617:113 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1619:98 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:605:52 | network | Unresolved binding band | null |
| js/net/net.js:750:5 | network | Unsupported syntax AwaitExpression | null |
| js/net/net.js:1183:34 | binding-shape(nx17:172) | Dynamic concatenation in text flow | null |
| js/net/net.js:1184:36 | binding-shape(nx17:174) | Reassigned binding txt | null |
| js/net/net.js:1185:38 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1185:38 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1185:38 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1185:38 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:1388:46 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/net/net.js:2158:74 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/opera_banners.js:99:69 | injected-receiver | Unresolved binding txt | null |
| js/opera_banners.js:126:37 | injected-receiver | Unresolved binding t | null |
| js/phone/quan.js:30:244 | binding-shape(nx17:172) | Unresolved member name | null |
| js/phone/quan.js:33:428 | cross-module | Unresolved member name | null |
| js/phone/rep.js:241:41 | cross-module | Computed/spread/method object flow | null |
| js/phone/rep.js:188:126 | cross-module | Computed/spread/method object flow | null |
| js/phone/rep.js:193:95 | cross-module | Computed/spread/method object flow | null |
| js/phone/rep.js:198:47 | cross-module | Computed/spread/method object flow | null |
| js/phone/rep.js:209:66 | cross-module | Computed/spread/method object flow | ["true"] |
| js/phone/rep.js:248:8 | cross-module | Computed/spread/method object flow | null |
| js/props.js:479:56 | cross-module | Unresolved member 0 | ["BÁNH MÌ","CÀ PHÊ","CƠM","GỘI ĐẦU","PHỞ BÒ","SIM THẺ","SỬA XE","TRÀ ĐÁ"] |
| js/props.js:480:56 | cross-module | Unresolved member 1 | ["BÚN CÁ","CẮT TÓC","GIẢI KHÁT","NƯỚC MÍA","PHOTO","VÁ SĂM","VĂN PHÒNG","XÔI"] |
| js/props.js:2101:18 | cross-module | Unresolved member 0 | null |
| js/props.js:2101:18 | cross-module | Unresolved member 1 | null |
| js/quests.js:102:18 | cross-module | Unsupported call in text flow | null |
| js/quests.js:116:16 | binding-shape(nx17:172) | Dynamic template in text flow | null |
| js/quests.js:128:14 | binding-shape(nx17:172) | Dynamic template in text flow | null |
| js/quests.js:142:16 | binding-shape(nx17:172) | Dynamic template in text flow | null |
| js/shared/trust.js:66:18 | cross-module | Unresolved binding a | null |
| js/shared/trust.js:66:18 | cross-module | Non-string sign input | null |
| js/shared/trust.js:66:35 | cross-module | Unresolved binding b | null |
| js/shared/trust.js:66:35 | cross-module | Non-string sign input | null |
| js/shared/trust.js:66:35 | cross-module | Unresolved binding toBand | null |
| js/shared/trust.js:73:18 | cross-module | Unresolved binding a | null |
| js/shared/trust.js:73:18 | cross-module | Non-string sign input | null |
| js/shared/trust.js:73:35 | cross-module | Unresolved binding b | null |
| js/shared/trust.js:73:35 | cross-module | Non-string sign input | null |
| js/shared/trust.js:73:35 | cross-module | Unresolved binding toBand | null |
| js/shared/trust.js:88:20 | cross-module | Non-string sign input | null |
| js/shared/trust.js:88:20 | cross-module | Unresolved binding a | null |
| js/shared/trust.js:88:36 | cross-module | Non-string sign input | null |
| js/shared/trust.js:88:36 | cross-module | Unresolved binding b | null |
| js/shared/trust.js:129:18 | cross-module | Non-string sign input | null |
| js/shared/trust.js:76:23 | cross-module | Unresolved binding a | null |
| js/shared/trust.js:76:26 | cross-module | Unresolved binding b | null |
| js/shared/trust.js:76:23 | cross-module | Non-string sign input | null |
| js/shared/trust.js:76:26 | cross-module | Non-string sign input | null |
| js/shared/trust.js:76:26 | cross-module | Unresolved binding toBand | null |
| js/shared/trust.js:83:25 | cross-module | Unresolved binding a | null |
| js/shared/trust.js:83:28 | cross-module | Unresolved binding b | null |
| js/shared/trust.js:97:43 | cross-module | Non-string sign input | null |
| js/shared/trust.js:97:51 | cross-module | Non-string sign input | null |
| js/shared/trust.js:112:23 | cross-module | Non-string sign input | null |
| js/shared/trust.js:112:34 | cross-module | Unresolved binding toBand | null |
| js/shared/trust.js:96:24 | cross-module | Non-string sign input | null |
| js/shared/trust.js:96:32 | cross-module | Non-string sign input | null |
| js/shared/v2/shop_sim.js:197:66 | cross-module | Unresolved binding tables | null |
| js/shared/v2/shop_sim.js:197:73 | cross-module | Unsupported call in text flow | null |
| js/shared/v2/shop_sim.js:197:105 | cross-module | Unresolved member price | null |
| js/shopsign_atlas.js:146:16 | binding-shape(nx17:172) | Unresolved member text | null |
| js/streetlife.js:538:16 | binding-shape(nx17:173) | Computed member in text flow | ["AN TOÀN GIAO THÔNG LÀ HẠNH PHÚC CỦA MỌI NHÀ","KHU DÂN CƯ VĂN HOÁ","NHIỆT LIỆT CHÀO MỪNG NGÀY GIẢI PHÓNG HẢI PHÒNG","XÂY DỰNG NẾP SỐNG VĂN MINH ĐÔ THỊ"] |
| js/streetlife.js:1443:17 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/ui/share.js:16:130 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/ui/share.js:16:130 | binding-shape(nx17:172) | Unresolved member name | null |
| js/ui/share.js:16:130 | binding-shape(nx17:172) | Non-string sign input | null |
| js/ui/share.js:16:130 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/ui/tour-postcard.js:65:92 | cross-module | Unsupported call in text flow | null |
| js/ui/tour-postcard.js:67:65 | cross-module | Unsupported call in text flow | null |
| js/ui/tour-postcard.js:68:164 | cross-module | Unresolved scalar conversion | null |
| js/ui/tour-postcard.js:80:13 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/ui/tour-postcard.js:80:13 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/ui/tour-postcard.js:80:13 | binding-shape(nx17:172) | Unresolved scalar conversion | null |
| js/v2/street_events.js:98:60 | binding-shape(nx17:172) | Unresolved scalar conversion | null |
| js/v2/street_events.js:105:45 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/street_events.js:166:29 | binding-shape(nx17:172) | Unresolved scalar conversion | null |
| js/v2/street_events.js:166:29 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/transit.js:105:67 | injected-receiver | Unsupported call in text flow | null |
| js/v2/transit.js:112:41 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/transit.js:112:41 | injected-receiver | Unresolved binding label | null |
| js/v2/transit.js:125:27 | injected-receiver | Unsupported call in text flow | null |
| js/v2/transit.js:126:36 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/transit.js:141:36 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/vehicle_kit_transit.js:495:75 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:497:16 | binding-shape(nx17:172) | Unresolved member name | null |
| js/v2/vehicle_kit_transit.js:500:16 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:507:81 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:507:81 | binding-shape(nx17:172) | Unresolved member name | null |
| js/v2/vehicle_kit_transit.js:507:81 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:553:104 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:553:104 | binding-shape(nx17:172) | Unresolved member name | null |
| js/v2/vehicle_kit_transit.js:553:104 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:556:20 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/vehicle_kit_transit.js:556:20 | binding-shape(nx17:172) | Unresolved member name | null |
| js/v2/vehicle_kit_transit.js:556:20 | binding-shape(nx17:172) | Unresolved member route | null |
| js/v2/world_meshes.js:138:32 | binding-shape(nx17:173) | Computed member in text flow | ["BẢNG TIN","NƯỚC MÁT","VÉ ĐÒ","XĂNG DẦU"] |
| js/v2/world_meshes.js:141:18 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/v2/world_meshes.js:142:87 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/v2/world_meshes.js:221:25 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/v2/world_meshes.js:221:25 | binding-shape(nx17:172) | Unsupported call in text flow | null |
| js/v2/world_meshes.js:221:25 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:332:65 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:681:16 | injected-receiver | Unsupported call in text flow | null |
| js/world.js:1686:20 | injected-receiver | Unresolved binding s | ["CHÀO MỪNG QUỐC KHÁNH 2 · 9","MỪNG ĐẢNG · MỪNG XUÂN · MỪNG ĐẤT NƯỚC ĐỔI MỚI","THÀNH PHỐ HOA PHƯỢNG ĐỎ"] |
| js/world.js:2039:74 | binding-shape(nx17:173) | Computed member in text flow | ["BẢO HIỂM Ô TÔ","GARA Ô TÔ","LỐP XE","SALON Ô TÔ HP","SỬA CHỮA","Ô TÔ"] |
| js/world.js:2064:76 | injected-receiver | Non-string sign input | null |
| js/world.js:2304:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:2624:92 | cross-module | Unresolved binding txt | null |
| js/world.js:2624:97 | cross-module | Unresolved binding bg | null |
| js/world.js:2624:101 | cross-module | Unresolved binding fg | null |
| js/world.js:3095:79 | cross-module | Unresolved binding txt | null |
| js/world.js:3095:84 | cross-module | Unresolved binding bg | null |
| js/world.js:3229:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:3236:76 | injected-receiver | Unresolved binding txt | null |
| js/world.js:3261:111 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3261:133 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3261:93 | cross-module | Unresolved member 0 | null |
| js/world.js:3261:102 | cross-module | Unresolved member 1 | null |
| js/world.js:3636:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:4369:72 | cross-module | Unresolved binding txt | null |
| js/world.js:4369:77 | cross-module | Unresolved binding bg | null |
| js/world.js:4369:81 | cross-module | Unresolved binding fg | null |
| js/world.js:4481:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:4503:97 | cross-module | Non-string sign input | null |
| js/world.js:4503:106 | cross-module | Non-string sign input | null |
| js/world.js:4503:114 | cross-module | Non-string sign input | null |
| js/world.js:4682:74 | cross-module | Unresolved binding t | ["BẢO HIỂM","BẢO HIỂM NHÀ TƯ NHÂN","BẢO HIỂM SỨC KHỎE","BẢO HIỂM TÀU BIỂN","BẢO HIỂM Ô TÔ"] |
| js/world.js:4971:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:5744:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:6136:72 | cross-module | Unresolved binding txt | null |
| js/world.js:6136:77 | cross-module | Unresolved binding bg | null |
| js/world.js:6136:81 | cross-module | Unresolved binding fg | null |
| js/world.js:6555:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:7363:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:8618:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:8625:76 | injected-receiver | Unresolved binding txt | null |
| js/world.js:8752:91 | cross-module | Unresolved binding txt | null |
| js/world.js:8752:96 | cross-module | Unresolved binding bg | null |
| js/world.js:8752:101 | cross-module | Unresolved binding fg | null |
| js/world.js:8752:106 | binding-shape(nx17:172) | Branch-dependent sign text | ["40"] |
| js/world.js:8752:96 | cross-module | Unresolved binding sbg | null |
| js/world.js:8752:101 | cross-module | Unresolved binding sfg | null |
| js/world.js:8752:91 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:8752:96 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:8752:101 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:8942:74 | cross-module | Unresolved binding txt | null |
| js/world.js:8942:79 | cross-module | Unresolved binding bg | null |
| js/world.js:8942:83 | cross-module | Unresolved binding fg | null |
| js/world.js:9662:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:10051:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:10121:78 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/world.js:10202:77 | cross-module | Unresolved binding txt | null |
| js/world.js:10202:82 | cross-module | Unresolved binding bg | null |
| js/world.js:10202:86 | cross-module | Unresolved binding fg | null |
| js/world.js:10353:76 | binding-shape(nx17:172) | Branch-dependent sign text | ["GIÀY DÉP","NỘI THẤT"] |
| js/world.js:10353:123 | cross-module | Unresolved binding sbg | null |
| js/world.js:10353:128 | cross-module | Unresolved binding sfg | null |
| js/world.js:10470:71 | cross-module | Unresolved member 0 | null |
| js/world.js:10470:76 | cross-module | Unresolved member 2 | null |
| js/world.js:10470:81 | cross-module | Unresolved member 3 | null |
| js/world.js:10505:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:10752:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:10902:86 | cross-module | Unresolved member 0 | null |
| js/world.js:10902:98 | cross-module | Unresolved member 1 | null |
| js/world.js:11092:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:11137:141 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/world.js:11603:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:11635:123 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11635:146 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11905:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:12173:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:12446:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:12453:76 | injected-receiver | Unresolved binding txt | null |
| js/world.js:12493:103 | cross-module | Non-string sign input | null |
| js/world.js:12493:111 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12493:130 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12493:149 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12493:103 | cross-module | Unknown property sign | null |
| js/world.js:12659:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:12685:88 | cross-module | Unresolved member 0 | null |
| js/world.js:12685:93 | cross-module | Unresolved member 1 | null |
| js/world.js:13057:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:13419:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:13440:97 | cross-module | Unresolved member name | null |
| js/world.js:13440:105 | cross-module | Unresolved member bg | null |
| js/world.js:13440:111 | cross-module | Unresolved member fg | null |
| js/world.js:13440:117 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:13838:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:13864:97 | cross-module | Unresolved binding txt | null |
| js/world.js:13864:102 | cross-module | Unresolved binding sbg | null |
| js/world.js:13864:107 | cross-module | Unresolved binding sfg | null |
| js/world.js:13864:112 | binding-shape(nx17:172) | Branch-dependent sign text | ["40"] |
| js/world.js:13864:97 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14178:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:14185:76 | injected-receiver | Unresolved binding txt | null |
| js/world.js:14295:74 | cross-module | Unresolved binding c | ["HẢI SẢN","LẨU","QUÁN NƯỚNG","QUÁN ĂN"] |
| js/world.js:14295:77 | binding-shape(nx17:173) | Computed member in text flow | ["#1c56a0","#1f7a4d","#8e1f24","#c85a1a"] |
| js/world.js:14653:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:14679:90 | cross-module | Unresolved binding txt | null |
| js/world.js:14679:95 | cross-module | Unresolved binding bg | null |
| js/world.js:14679:99 | cross-module | Unresolved binding fg | null |
| js/world.js:14968:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:15451:69 | injected-receiver | Unresolved binding txt | null |
| js/world.js:15526:157 | cross-module | Unresolved member 0 | null |
| js/world.js:15526:166 | cross-module | Unresolved member 1 | null |
| js/world.js:15526:175 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15526:194 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15540:76 | cross-module | Unresolved member 0 | null |
| js/world.js:15540:85 | cross-module | Unresolved member 1 | null |
| js/world.js:15540:94 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15666:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:15711:16 | cross-module | Non-string sign input | null |
| js/world.js:15711:24 | cross-module | Non-string sign input | null |
| js/world.js:15711:32 | cross-module | Unresolved member sfg | null |
| js/world.js:15711:39 | cross-module | Unresolved member ssz | null |
| js/world.js:15917:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:15982:17 | cross-module | Non-string sign input | null |
| js/world.js:15982:25 | cross-module | Non-string sign input | null |
| js/world.js:15982:33 | cross-module | Unresolved member sfg | null |
| js/world.js:15982:40 | cross-module | Unresolved member ssz | null |
| js/world.js:15986:17 | cross-module | Non-string sign input | null |
| js/world.js:15986:36 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15986:56 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16213:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:16370:81 | cross-module | Unresolved member txt | null |
| js/world.js:16370:89 | cross-module | Unresolved member bg | null |
| js/world.js:16370:96 | cross-module | Unresolved member fg | null |
| js/world.js:16370:103 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16455:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:16494:16 | cross-module | Non-string sign input | null |
| js/world.js:16494:24 | cross-module | Non-string sign input | null |
| js/world.js:16494:32 | cross-module | Unresolved member sfg | null |
| js/world.js:16494:39 | cross-module | Unresolved member ssz | null |
| js/world.js:16658:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:16912:67 | injected-receiver | Unresolved binding txt | null |
| js/world.js:16941:78 | cross-module | Unresolved binding txt | null |
| js/world.js:16941:83 | cross-module | Unresolved binding bg | null |
| js/world.js:16941:87 | cross-module | Unresolved binding fg | null |
| js/world.js:16967:99 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16967:90 | cross-module | Non-string sign input | null |
| js/world.js:16988:98 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16988:89 | cross-module | Non-string sign input | null |
| js/world.js:17040:74 | cross-module | Unresolved binding txt | null |
| js/world.js:17040:79 | cross-module | Unresolved binding bg | null |
| js/world.js:3273:19 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3429:23 | cross-module | Unresolved member 0 | null |
| js/world.js:3429:23 | cross-module | Unresolved member 1 | null |
| js/world.js:3429:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3439:12 | cross-module | Unresolved member 0 | null |
| js/world.js:3439:12 | cross-module | Unresolved member 1 | null |
| js/world.js:3439:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3441:12 | cross-module | Unresolved member 0 | null |
| js/world.js:3441:12 | cross-module | Unresolved member 1 | null |
| js/world.js:3441:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3443:12 | cross-module | Unresolved member 0 | null |
| js/world.js:3443:12 | cross-module | Unresolved member 1 | null |
| js/world.js:3443:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3444:12 | cross-module | Unresolved member 0 | null |
| js/world.js:3444:12 | cross-module | Unresolved member 1 | null |
| js/world.js:3444:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:3487:23 | cross-module | Unresolved member 0 | null |
| js/world.js:3487:23 | cross-module | Unresolved member 1 | null |
| js/world.js:3487:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:4599:23 | cross-module | Non-string sign input | null |
| js/world.js:4599:29 | cross-module | Non-string sign input | null |
| js/world.js:4598:14 | cross-module | Non-string sign input | null |
| js/world.js:4621:18 | cross-module | Non-string sign input | null |
| js/world.js:4621:24 | cross-module | Non-string sign input | null |
| js/world.js:4620:14 | cross-module | Non-string sign input | null |
| js/world.js:4637:97 | cross-module | Non-string sign input | null |
| js/world.js:4637:103 | cross-module | Non-string sign input | null |
| js/world.js:4637:3 | cross-module | Non-string sign input | null |
| js/world.js:4714:96 | cross-module | Non-string sign input | null |
| js/world.js:4714:102 | cross-module | Non-string sign input | null |
| js/world.js:4714:3 | cross-module | Non-string sign input | null |
| js/world.js:4760:27 | cross-module | Non-string sign input | null |
| js/world.js:4760:33 | cross-module | Non-string sign input | null |
| js/world.js:4759:14 | cross-module | Non-string sign input | null |
| js/world.js:4777:21 | cross-module | Non-string sign input | null |
| js/world.js:4777:27 | cross-module | Non-string sign input | null |
| js/world.js:4776:14 | cross-module | Non-string sign input | null |
| js/world.js:4859:84 | cross-module | Non-string sign input | null |
| js/world.js:4859:90 | cross-module | Non-string sign input | null |
| js/world.js:4859:14 | cross-module | Non-string sign input | null |
| js/world.js:8829:48 | cross-module | Unresolved binding txt | null |
| js/world.js:8829:53 | cross-module | Unresolved binding bg | null |
| js/world.js:8829:57 | cross-module | Unresolved binding fg | null |
| js/world.js:8829:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8875:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8895:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8904:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8908:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8911:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8915:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8959:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:8995:63 | cross-module | Unresolved binding txt | null |
| js/world.js:8995:68 | cross-module | Unresolved binding sbg | null |
| js/world.js:8995:73 | cross-module | Unresolved binding sfg | null |
| js/world.js:8995:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9158:19 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#c2447e"] |
| js/world.js:9158:30 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#ffffff"] |
| js/world.js:9158:41 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9157:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9164:19 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#e03a2a"] |
| js/world.js:9164:30 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#ffffff"] |
| js/world.js:9164:41 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9163:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9180:18 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#1c56a0"] |
| js/world.js:9180:29 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#ffffff"] |
| js/world.js:9180:40 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9179:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9188:12 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#2f7d4f"] |
| js/world.js:9188:23 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#ffffff"] |
| js/world.js:9188:34 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9187:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9245:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9275:17 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#f6f4ee"] |
| js/world.js:9275:28 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#c8a22a"] |
| js/world.js:9275:39 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9274:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9294:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9325:20 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#eef0f2"] |
| js/world.js:9325:31 | binding-shape(nx17:173) | Unresolved spread argument in local call | ["#6b5a33"] |
| js/world.js:9325:42 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world.js:9324:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9470:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9551:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9571:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9584:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9593:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:9600:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:10223:9 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/world.js:10224:9 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/world.js:11211:41 | binding-shape(nx17:173) | Computed member in text flow | null |
| js/world.js:11698:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11699:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11700:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11701:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11783:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11835:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11836:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11837:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11839:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11852:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11863:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11864:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11865:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11866:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11867:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:11868:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12523:100 | cross-module | Non-string sign input | null |
| js/world.js:12523:100 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12532:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12535:14 | cross-module | Unknown property sign | null |
| js/world.js:12535:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12537:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12538:14 | cross-module | Unknown property sign | null |
| js/world.js:12538:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12547:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12549:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12550:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12563:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12565:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12567:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12594:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12596:23 | cross-module | Unknown property sign | null |
| js/world.js:12596:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12614:21 | cross-module | Unknown property sign | null |
| js/world.js:12614:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12626:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12628:21 | cross-module | Unknown property sign | null |
| js/world.js:12628:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:12816:51 | cross-module | Unresolved member 0 | ["KHÁCH SẠN","THỪA PHÁT LẠI"] |
| js/world.js:12816:64 | cross-module | Unresolved member 1 | ["#1c56a0","#b03a2a"] |
| js/world.js:13459:22 | cross-module | Unresolved member name | null |
| js/world.js:13459:22 | cross-module | Unresolved member bg | null |
| js/world.js:13459:22 | cross-module | Unresolved member fg | null |
| js/world.js:13459:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:13909:138 | cross-module | Unresolved binding txt | null |
| js/world.js:13909:143 | cross-module | Unresolved binding sbg | null |
| js/world.js:13909:148 | cross-module | Unresolved binding sfg | null |
| js/world.js:13909:72 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:13911:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:13967:142 | cross-module | Unresolved binding txt | null |
| js/world.js:13967:147 | cross-module | Unresolved binding sbg | null |
| js/world.js:13967:152 | cross-module | Unresolved binding sfg | null |
| js/world.js:13967:72 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:13978:142 | cross-module | Unresolved binding txt | null |
| js/world.js:13978:147 | cross-module | Unresolved binding sbg | null |
| js/world.js:13978:152 | cross-module | Unresolved binding sfg | null |
| js/world.js:13978:72 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14001:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14014:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14035:110 | binding-shape(nx17:172) | Branch-dependent sign text | ["","CƠM BÌNH DÂN","PHỞ • BÚN","TẠP HÓA","ĂN VẶT"] |
| js/world.js:14035:12 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14051:23 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14053:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14054:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14061:124 | binding-shape(nx17:172) | Branch-dependent sign text | ["","VẬT LIỆU XÂY DỰNG"] |
| js/world.js:14061:38 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14089:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14091:22 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14094:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14096:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:14791:16 | cross-module | Unresolved binding txt | null |
| js/world.js:14791:21 | cross-module | Unresolved binding bg | null |
| js/world.js:14791:25 | cross-module | Unresolved binding fg | null |
| js/world.js:14911:16 | cross-module | Unresolved binding txt | null |
| js/world.js:14911:21 | cross-module | Unresolved binding bg | null |
| js/world.js:14911:25 | cross-module | Unresolved binding fg | null |
| js/world.js:14930:16 | cross-module | Unresolved binding txt | null |
| js/world.js:14930:21 | cross-module | Unresolved binding bg | null |
| js/world.js:14930:25 | cross-module | Unresolved binding fg | null |
| js/world.js:15563:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15563:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15563:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15571:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15571:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15571:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15576:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15576:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15576:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15582:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15582:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15582:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15586:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15586:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15586:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15581:15 | cross-module | Unresolved member 0 | null |
| js/world.js:15581:15 | cross-module | Unresolved member 1 | null |
| js/world.js:15581:15 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:15804:32 | cross-module | Non-string sign input | null |
| js/world.js:15804:32 | cross-module | Unresolved member sfg | null |
| js/world.js:15804:32 | cross-module | Unresolved member ssz | null |
| js/world.js:16004:10 | cross-module | Non-string sign input | ["161.4"] |
| js/world.js:16004:10 | cross-module | Unresolved member sfg | ["161.4"] |
| js/world.js:16004:10 | cross-module | Unresolved member ssz | ["161.4"] |
| js/world.js:16004:10 | cross-module | Non-string sign input | ["161.4"] |
| js/world.js:16004:10 | binding-shape(nx17:172) | Branch-dependent sign text | ["161.4"] |
| js/world.js:16008:10 | cross-module | Non-string sign input | ["161.4"] |
| js/world.js:16008:10 | cross-module | Unresolved member sfg | ["161.4"] |
| js/world.js:16008:10 | cross-module | Unresolved member ssz | ["161.4"] |
| js/world.js:16008:10 | cross-module | Non-string sign input | ["161.4"] |
| js/world.js:16008:10 | binding-shape(nx17:172) | Branch-dependent sign text | ["161.4"] |
| js/world.js:16019:10 | cross-module | Non-string sign input | null |
| js/world.js:16019:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16019:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16019:10 | cross-module | Non-string sign input | null |
| js/world.js:16019:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16023:10 | cross-module | Non-string sign input | null |
| js/world.js:16023:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16023:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16023:10 | cross-module | Non-string sign input | null |
| js/world.js:16023:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16034:10 | cross-module | Non-string sign input | null |
| js/world.js:16034:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16034:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16034:10 | cross-module | Non-string sign input | null |
| js/world.js:16034:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16038:10 | cross-module | Non-string sign input | null |
| js/world.js:16038:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16038:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16038:10 | cross-module | Non-string sign input | null |
| js/world.js:16038:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16049:10 | cross-module | Non-string sign input | ["345.5"] |
| js/world.js:16049:10 | cross-module | Unresolved member sfg | ["345.5"] |
| js/world.js:16049:10 | cross-module | Unresolved member ssz | ["345.5"] |
| js/world.js:16049:10 | cross-module | Non-string sign input | ["345.5"] |
| js/world.js:16049:10 | binding-shape(nx17:172) | Branch-dependent sign text | ["345.5"] |
| js/world.js:16053:10 | cross-module | Non-string sign input | ["345.5"] |
| js/world.js:16053:10 | cross-module | Unresolved member sfg | ["345.5"] |
| js/world.js:16053:10 | cross-module | Unresolved member ssz | ["345.5"] |
| js/world.js:16053:10 | cross-module | Non-string sign input | ["345.5"] |
| js/world.js:16053:10 | binding-shape(nx17:172) | Branch-dependent sign text | ["345.5"] |
| js/world.js:16064:10 | cross-module | Non-string sign input | null |
| js/world.js:16064:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16064:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16064:10 | cross-module | Non-string sign input | null |
| js/world.js:16064:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16068:10 | cross-module | Non-string sign input | null |
| js/world.js:16068:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16068:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16068:10 | cross-module | Non-string sign input | null |
| js/world.js:16068:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16079:10 | cross-module | Non-string sign input | null |
| js/world.js:16079:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16079:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16079:10 | cross-module | Non-string sign input | null |
| js/world.js:16079:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16083:10 | cross-module | Non-string sign input | null |
| js/world.js:16083:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16083:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16083:10 | cross-module | Non-string sign input | null |
| js/world.js:16083:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16094:10 | cross-module | Non-string sign input | null |
| js/world.js:16094:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16094:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16094:10 | cross-module | Non-string sign input | null |
| js/world.js:16094:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16098:10 | cross-module | Non-string sign input | null |
| js/world.js:16098:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16098:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16098:10 | cross-module | Non-string sign input | null |
| js/world.js:16098:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16109:10 | cross-module | Non-string sign input | null |
| js/world.js:16109:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16109:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16109:10 | cross-module | Non-string sign input | null |
| js/world.js:16109:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16113:10 | cross-module | Non-string sign input | null |
| js/world.js:16113:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16113:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16113:10 | cross-module | Non-string sign input | null |
| js/world.js:16113:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16126:10 | cross-module | Non-string sign input | null |
| js/world.js:16126:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16126:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16126:10 | cross-module | Non-string sign input | null |
| js/world.js:16126:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16138:10 | cross-module | Non-string sign input | null |
| js/world.js:16138:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16138:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16138:10 | cross-module | Non-string sign input | null |
| js/world.js:16138:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16142:10 | cross-module | Non-string sign input | null |
| js/world.js:16142:10 | cross-module | Unresolved member sfg | null |
| js/world.js:16142:10 | cross-module | Unresolved member ssz | null |
| js/world.js:16142:10 | cross-module | Non-string sign input | null |
| js/world.js:16142:10 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16155:10 | cross-module | Non-string sign input | ["657.4"] |
| js/world.js:16155:10 | cross-module | Unresolved member sfg | ["657.4"] |
| js/world.js:16155:10 | cross-module | Unresolved member ssz | ["657.4"] |
| js/world.js:16155:10 | cross-module | Non-string sign input | ["657.4"] |
| js/world.js:16155:10 | binding-shape(nx17:172) | Branch-dependent sign text | ["657.4"] |
| js/world.js:16382:13 | cross-module | Unresolved member txt | null |
| js/world.js:16382:13 | cross-module | Unresolved member bg | null |
| js/world.js:16382:13 | cross-module | Unresolved member fg | null |
| js/world.js:16382:13 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16391:13 | cross-module | Unresolved member txt | null |
| js/world.js:16391:13 | cross-module | Unresolved member bg | null |
| js/world.js:16391:13 | cross-module | Unresolved member fg | null |
| js/world.js:16391:13 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:16513:9 | cross-module | Non-string sign input | null |
| js/world.js:16513:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16513:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16518:9 | cross-module | Non-string sign input | null |
| js/world.js:16518:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16518:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16530:9 | cross-module | Non-string sign input | ["333.1"] |
| js/world.js:16530:9 | cross-module | Unresolved member sfg | ["333.1"] |
| js/world.js:16530:9 | cross-module | Unresolved member ssz | ["333.1"] |
| js/world.js:16534:9 | cross-module | Non-string sign input | ["333.1"] |
| js/world.js:16534:9 | cross-module | Unresolved member sfg | ["333.1"] |
| js/world.js:16534:9 | cross-module | Unresolved member ssz | ["333.1"] |
| js/world.js:16540:9 | cross-module | Non-string sign input | ["337.2"] |
| js/world.js:16540:9 | cross-module | Unresolved member sfg | ["337.2"] |
| js/world.js:16540:9 | cross-module | Unresolved member ssz | ["337.2"] |
| js/world.js:16544:9 | cross-module | Non-string sign input | ["337.2"] |
| js/world.js:16544:9 | cross-module | Unresolved member sfg | ["337.2"] |
| js/world.js:16544:9 | cross-module | Unresolved member ssz | ["337.2"] |
| js/world.js:16555:9 | cross-module | Non-string sign input | null |
| js/world.js:16555:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16555:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16560:9 | cross-module | Non-string sign input | null |
| js/world.js:16560:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16560:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16572:9 | cross-module | Non-string sign input | null |
| js/world.js:16572:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16572:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16575:9 | cross-module | Non-string sign input | null |
| js/world.js:16575:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16575:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16586:9 | cross-module | Non-string sign input | null |
| js/world.js:16586:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16586:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16592:9 | cross-module | Non-string sign input | null |
| js/world.js:16592:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16592:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16604:9 | cross-module | Non-string sign input | null |
| js/world.js:16604:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16604:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16608:9 | cross-module | Non-string sign input | null |
| js/world.js:16608:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16608:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16619:9 | cross-module | Non-string sign input | null |
| js/world.js:16619:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16619:9 | cross-module | Unresolved member ssz | null |
| js/world.js:16623:9 | cross-module | Non-string sign input | null |
| js/world.js:16623:9 | cross-module | Unresolved member sfg | null |
| js/world.js:16623:9 | cross-module | Unresolved member ssz | null |
| js/world.js:17014:12 | cross-module | Unresolved binding txt | null |
| js/world.js:17014:12 | cross-module | Unresolved binding bg | null |
| js/world.js:17014:12 | cross-module | Unresolved binding fg | null |
| js/world.js:17133:20 | cross-module | Unresolved binding txt | null |
| js/world.js:17133:20 | cross-module | Unresolved binding bg | null |
| js/world.js:17133:20 | cross-module | Unresolved binding fg | null |
| js/world.js:17140:21 | cross-module | Unresolved binding txt | null |
| js/world.js:17140:21 | cross-module | Unresolved binding bg | null |
| js/world.js:17140:21 | cross-module | Unresolved binding fg | null |
| js/world.js:17155:20 | cross-module | Unresolved binding txt | null |
| js/world.js:17155:20 | cross-module | Unresolved binding bg | null |
| js/world.js:17155:20 | cross-module | Unresolved binding fg | null |
| js/world.js:17183:10 | cross-module | Unresolved binding txt | null |
| js/world.js:17183:10 | cross-module | Unresolved binding bg | null |
| js/world.js:17183:10 | cross-module | Unresolved binding fg | null |
| js/world.js:17206:10 | cross-module | Unresolved binding txt | null |
| js/world.js:17206:10 | cross-module | Unresolved binding bg | null |
| js/world.js:17206:10 | cross-module | Unresolved binding fg | null |
| js/world.js:17085:21 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17181:67 | cross-module | Non-string sign input | null |
| js/world.js:17181:11 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17196:11 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17121:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17194:81 | cross-module | Non-string sign input | null |
| js/world.js:17194:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17209:14 | binding-shape(nx17:172) | Branch-dependent sign text | null |
| js/world.js:17215:60 | binding-shape(nx17:173) | Unresolved spread argument in local call | null |
| js/world_labels.js:276:16 | injected-receiver | Unresolved member displayText | null |
| js/world_labels.js:379:15 | injected-receiver | Unresolved member displayText | null |

## Commands and results

Each long command uses the evidence-directory deadline wrapper. The selected run uses file concurrency one for root, v2 and Pages groups, two for other client files, six independent server test processes and a 120-second test limit for the shared host. The selector itself receives a 2,700-second deadline. The I1e fixture cleanup failure leaves child processes on this host; only fixture descendants recorded at launch, verified by ancestry and cwd, were stopped so the runner could finish its existing failed assertions. Ownership audits are retained in `cleanup_*_fixtures.json`.

| Gate | Exit | Command |
|---|---:|---|
| checked-unit-1 | 0 | node --test --test-concurrency=1 --test-timeout=840000 tests/pages/czp1_source_context.test.mjs |
| checked-unit-2 | 0 | node --test --test-concurrency=1 --test-timeout=840000 tests/pages/czp1_source_context.test.mjs |
| checked-unit-3 | 0 | node --test --test-concurrency=1 --test-timeout=840000 tests/pages/czp1_source_context.test.mjs |
| checked-unit-preload | 0 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/pages/czp1_source_context.test.mjs |
| checked-pages | 0 | node --test --test-concurrency=1 tests/pages/nx17_text_context.test.mjs tests/pages/nx17f_text_context.test.mjs tests/pages/rel2_brand_gate.test.mjs tests/pages/rel2_release_blockers.test.mjs tests/pages/rel1_headers.test.mjs |
| checked-consumers | 1 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/hud.test.mjs tests/gfx_xb10b_look.test.mjs tests/d5_brand.test.mjs tests/ui3_brand.test.mjs tests/ui3_out.test.mjs tests/solo_public.test.mjs tests/club_pending.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs |
| checked-brand | 0 | node tools/ci_brand_grep.mjs |
| acceptance-i18n-js | 1 | node tools/check_i18n_js.mjs --ci |
| acceptance-i18n-content | 0 | node tools/check_i18n_content.mjs --ci |
| checked-witness-build | 1 | node --test --test-concurrency=1 tests/pages/build_pages.test.mjs |
| checked-witness-glb | 1 | node --test --test-concurrency=1 tests/pages/glb_parts.test.mjs |
| complete-selection | 1 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --no-cache --serial /Users/macstudio/hp-world-work/jobs-out/CZP1/selection_serial_final.json --test-timeout 120000 |
| base-selected-root | 1 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_traffic_data.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/nx78_cityx_fixture_isolation.test.mjs tests/nx86_mackit_negative_fixture.test.mjs |
| base-selected-v2 | 1 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx48_asset_manifest.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs |
| base-selected-pages | 1 | node --test --test-concurrency=1 --test-timeout=120000 tests/pages/nx83_release_fixture_lifetime.test.mjs |
| base-selected-other | 1 | node --test --test-concurrency=1 --test-timeout=120000 tests/i18n/nx131_js_scan.test.mjs |
| base-selected-server | 1 | node --test --test-concurrency=2 --test-timeout=120000 test/account_delete.test.js test/admin_age_tombstone.test.js test/admin_dot0.test.js test/admin_dot1.test.js test/age_band.test.js test/alert_admin.test.js test/anticheat_review.test.js test/audit_admit.test.js test/audit_hello_closed_final.test.js test/audit_playtime.test.js test/audit_server.test.js test/badges.test.js test/bench.test.js test/boot.test.js test/bots.test.js test/c1b_resume.test.js test/c2b_admin.test.js test/channels.test.js test/chat_gate.test.js test/chat_retention_bounds.test.js test/club_cups_flag.test.js test/club_fin_integration.test.js test/club_headquarters.test.js test/club_photos.test.js test/clubs_api.test.js test/content4.test.js test/core.test.js test/core_auth.test.js test/core_session.test.js test/d9_supabase.test.js test/demo_feedback.test.js test/dm.test.js test/economy_http.test.js test/emote_roleplay.test.js test/erase_context.test.js test/erase_dot1.test.js test/erase_hold.test.js test/erase_inflight.test.js test/f2_anticheat_port.test.js test/fix1_regress.test.js test/fix_auth_refresh_growth.test.js test/fix_auth_refresh_growth_own.test.js test/fix_chat_block_failopen.test.js test/fix_chat_report_anchor.test.js test/fix_chat_selfharm_flood.test.js test/fix_chat_selfharm_reject.test.js test/fix_dot0_admit_race.test.js test/fix_dot0_playtime_midnight.test.js test/fix_dot2_review.test.js test/fix_guest_nick_limit.test.js test/fix_r1.test.js test/fix_server_capacity.test.js test/flag_fold.test.js test/fleet_running.test.js test/fleet_v2_tier.test.js test/friends.test.js test/g18_origin.test.js test/g18_story.test.js test/g1_worldclock.test.js test/g22_abuse.test.js test/g22_catalog.test.js test/g22_flag.test.js test/g5_group_authority.test.js test/g5_group_native.test.js test/g5_group_world.test.js test/g5_inv.test.js test/g5_running_parity.test.js test/gate_multi.test.js test/google.test.js test/gw_busy_mount.test.js test/gw_correct_log_quota.test.js test/homes_http.test.js test/homes_v2.test.js test/homes_v2_http.test.js test/i1a_coordinator.test.js test/i1a_economy.test.js test/i1a_fuel.test.js test/i1a_wages.test.js test/i1b_boot.test.js test/i1b_collection.test.js test/i1b_composition.test.js test/i1b_http.test.js test/i1b_mixed.test.js test/i1b_providers.test.js test/i1e_internal.test.js test/i1g_capture.test.js test/i1g_harness.test.js test/integ.test.js test/interior_activity.test.js test/interiors.test.js test/j2_chat_rate_selfharm.test.js test/j2_hello_final_lock_pg.test.js test/j2_hello_final_read.test.js test/j2_hello_public_band.test.js test/j6_bot_rejoin.test.js test/j6_shutdown_spool.test.js test/j6_tombstone_purge.test.js test/jobs3.test.js test/jobs4_core.test.js test/jobs4_flag.test.js test/jobs4_food.test.js test/jobs4_policy.test.js test/jobs4_port_service.test.js test/jobs4_service_core.test.js test/jobs4_service_flag.test.js test/jobs4_service_tour.test.js test/jobs4_transport_engine.test.js test/jobs4_transport_ride.test.js test/kf1b_http.test.js test/kf1c_rare.test.js test/life2_http.test.js test/life_http.test.js test/meet.test.js test/move_busy_mount_acc.test.js test/mp2b_fix1_regress.test.js test/n1_appearance.test.js test/n1_profile_integ.test.js test/needs_v2.test.js test/nx100_shop_notices.test.js test/nx101_revocation.test.js test/nx102_route_census.test.js test/nx110_ownership.test.js test/nx110_transport.test.js test/nx111_ride_cadence.test.js test/nx111_social.test.js test/nx112_u18_cohort.test.js test/nx11_world_provider.test.js test/nx140_gateway_seq_fuzz.test.js test/nx143_event_relationship.test.js test/nx144_gift.test.js test/nx145_world_buy_relationship.test.js test/nx149_committed_help.test.js test/nx151_shop_world.test.js test/nx152_workers.test.js test/nx168_legacy_context.test.js test/nx168_venues.test.js test/nx169_player_rep.test.js test/nx170_actor_gate.test.js test/nx171_kites.test.js test/nx172_goals.test.js test/nx176_jobs_limits.test.js test/nx196_platform_gate.test.js test/nx197_social_gate.test.js test/nx202_tri_ky.test.js test/nx203_safety_routes.test.js test/nx208_shop_helper.test.js test/nx214_home_photos.test.js test/nx216_needs_weather.test.js test/nx226_fleet_limits.test.js test/nx231_fleet_rank.test.js test/nx23_netprobe_lifecycle.test.js test/nx40_story_facts.test.js test/nx49_shop_occupancy.test.js test/nx90_claim_relationship.test.js test/nx90_inert_lifecycle.test.js test/nx90_npc_facts.test.js test/nx91_eat.test.js test/nx91_lifecycle.test.js test/nx92_food_proofs.test.js test/nx93_boot.test.js test/nx93_repair.test.js test/nx94_boot.test.js test/nx94_photo.test.js test/nx95_boot.test.js test/nx95_tour.test.js test/nx95_work.test.js test/nx96_discount.test.js test/nx99_discovery.test.js test/nx99_registration.test.js test/nx99_ride_quality.test.js test/nxwg_boot.test.js test/nxwg_work.test.js test/nxzcap_port_room.test.js test/nxzcapf_board.test.js test/nxzdev_join_device.test.js test/operations.test.js test/ops_netprobe.test.js test/ops_static.test.js test/ov6_content.test.js test/pg_boot.test.js test/platform_http.test.js test/platform_party_http.test.js test/playtime.test.js test/quest3_cache.test.js test/quest3_engine.test.js test/quest3_metrics.test.js test/quest3_review.test.js test/quest3_spawn.test.js test/quest3_story_runtime.test.js test/quest3_world.test.js test/relocate.test.js test/rep_boards.test.js test/rep_feature.test.js test/rep_flag.test.js test/report_escalation.test.js test/resident_http.test.js test/riders_regress.test.js test/safety_admin.test.js test/safety_chat.test.js test/services_v2_engine.test.js test/shop4.test.js test/shop4_boot.test.js test/shop4_reclaim.test.js test/snap_p2.test.js test/so_v2.test.js test/social_router.test.js test/talent_core_hooks.test.js test/talent_core_http.test.js test/talent_review.test.js test/talent_v2_flag.test.js test/talent_v2_jobs4.test.js test/talent_v2_wage.test.js test/telemetry.test.js test/tour_content.test.js test/tour_engine.test.js test/tour_stamps.test.js test/trade_switch.test.js test/trust_config.test.js test/trust_ladder.test.js test/tutorial3_world.test.js test/ui3_theme.test.js test/v2_features.test.js test/v2_g0b_hooks.test.js test/v2_g0d_furniture_kind.test.js test/voice_gateway.test.js test/workers.test.js test/world_v2_bench.test.js test/world_v2_buy.test.js test/world_v2_http.test.js test/world_v2_scheduler.test.js |
| base-extra-selected | 1 | node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern=complete original consumers tests/pages/nx83_release_fixture_lifetime.test.mjs |
| candidate-extra-selected | 1 | node --test --test-concurrency=1 --test-timeout=240000 --test-name-pattern=complete original consumers tests/pages/nx83_release_fixture_lifetime.test.mjs |
| base-nx46 | 1 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs |
| base-i18n-js | 1 | node tools/check_i18n_js.mjs --ci |

`TEST_SELECT pass=3748 fail=34 files=407 ms=2016513 skip=16`

BASE/environment comparisons include the metadata generator output, identical JavaScript i18n output, source/provenance fixture mismatches and Linux process fixtures. `base_selected_comparison.json` records the final selected-file comparison. `selection.json` requires `full=false`; no full suite is run. The CI witnesses retain their expected plan assertions. `witness_reconciliation.json` accounts for all 1,018 plan errors and every parsed added witness diff string, with zero unexplained entries.

| Selected failure classification | Count |
|---|---:|
| base/env | 30 |
| expected release refusal | 3 |
| needs diagnostic comparison | 1 |

| Selected failure site | Classification | Case |
|---|---|---|
| tests/cityx_traffic_data.test.mjs:137 | base/env | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics |
| tests/gfx_xb5b5_contract.test.mjs:64 | base/env | immutable authored provenance, pass1/2 bytes, source words and no caller mutation |
| tests/cityx_traffic_data.test.mjs:137 | base/env | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics |
| tests/nx78_cityx_fixture_isolation.test.mjs:14 | base/env | NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation |
| tests/nx86_mackit_negative_fixture.test.mjs:8 | base/env | NX86 actual original consumer passes inside a three-slot outer environment |
| tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on failure |
| tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on abort |
| tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline |
| tests/v2/g16a_ingestion.test.mjs:9 | base/env | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps |
| tests/v2/i1e_activation.test.mjs:153 | base/env | I1e smoke timeout cleans a real detached grandchild before returning |
| tests/v2/nx07_migration_scope.test.mjs:12 | base/env | NX07 migration scope: migration 220 target accepts current catch-up |
| tests/v2/nx07_migration_scope.test.mjs:17 | base/env | NX07 migration scope: G9r migration 240 target accepts current catch-up |
| tests/v2/nx46_so_release_metadata.test.mjs:139 | base/env | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs |
| tests/v2/nx48_asset_manifest.test.mjs:233 | base/env | NX48 SHA-256 object-format repositories use their Git blob algorithm |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32 | base/env | NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:88 | base/env | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:107 | base/env | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:207 | base/env | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal |
| tests/pages/build_pages.test.mjs:175 | expected release refusal | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD |
| tests/pages/build_pages.test.mjs:449 | expected release refusal | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| tests/pages/glb_parts.test.mjs:156 | expected release refusal | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB |
| tests/pages/nx83_release_fixture_lifetime.test.mjs:12 | needs diagnostic comparison | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings |
| tests/pages/nx83_release_fixture_lifetime.test.mjs:39 | base/env | NX83 independent real build outputs clean success, refusal and error siblings |
| tests/pages/nx83_release_fixture_lifetime.test.mjs:73 | base/env | NX83 interruption fails the owned child and reaps descendants before scratch deletion |
| tests/i18n/nx131_js_scan.test.mjs:41 | base/env | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline |
| server/test/i1a_economy.test.js:50 | base/env | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay |
| server/test/i1e_internal.test.js:24 | base/env | I1e rejected options and startup timeout leave no generated fixture or child |
| server/test/nx140_gateway_seq_fuzz.test.js:9 | base/env | NX140 observes a swallowed synchronous handler throw |
| server/test/nx140_gateway_seq_fuzz.test.js:24 | base/env | NX140 observes an asynchronous handler rejection |
| server/test/nx140_gateway_seq_fuzz.test.js:39 | base/env | NX140 seeded valid sequences preserve policies, canary and cleaned memory |
| server/test/nx170_actor_gate.test.js:67 | base/env | NX170 census resolves every non-intentional owned row with no new gaps or rejected writes |
| server/test/nx196_platform_gate.test.js:35 | base/env | NX196 census resolves every non-intentional platform gap without new gaps or rejected writes |
| server/test/nx197_social_gate.test.js:37 | base/env | NX197 census resolves owned eligibility gaps and retains only safety and static limiter rows |
| server/test/nx203_safety_routes.test.js:58 | base/env | NX203 exact 40-row policy resolves 18 gates and retains exactly 22 intentional rows |

Comparison hashes cover complete diagnostic blocks. They normalize fixture PIDs, durations, temporary directory IDs, stack locations and the digest of a timing-dependent TAP transcript; assertion values and issue lists remain significant. A differing failure mode stays unresolved.

Read-only validation dependency: tests/pages/nx83_release_fixture_lifetime.test.mjs:12. Its selected invocation hit the added 120-second limit. With a 240-second limit, an isolated candidate rerun reaches the same barrier assertion as BASE; the full normalized diagnostic matches. That proves the underlying fixture assertion is inherited, but the selected timeout itself has no identical BASE timeout witness. A5 remains uncleared under the strict comparison rule. See `candidate-extra-selected.log` and `base-extra-selected.log`.

Earlier selected-only attempts exhausted their deadlines or were cancelled in favor of the final run; their partial output is not counted as a completed regression. Cancellation used recorded own process ancestry and cwd checks. The final run preserves all 407 selected files and increases concurrency only for independent server files.

| Earlier attempt | Exit | Evidence |
|---|---:|---|
| acceptance-selection | 1 | acceptance-selection.log; acceptance-selection.exit.json |
| final-selection | 124 | final-selection.log; final-selection.exit.json |
| locked-selection | 124 | locked-selection.log; locked-selection.exit.json |
| accepted-selection | 124 | accepted-selection.log; accepted-selection.exit.json |
| bounded-selection | 1 | bounded-selection.log; bounded-selection.exit.json |

## Scope and validation inventory

Only the classifier, the new test/fixtures, the permitted HUD list and this report are committed. `scope.json` records changed/untracked paths, brand scans and the HUD byte comparison. No Vietnamese JavaScript literal is added. Readonly production sources, manifests, policy, baselines and existing tests remain unchanged. `self_review.md` maps TASK 1–6 and A0–A6 to commands and evidence. The BASE worktree is removed after comparison.

## CZP1 (2026-11-13)

- A name is a candidate sink. Prove same-module parameter positions against actual primitives; judge every argument of an unresolved candidate independently.
- Keep one concrete value per call site. Branch alternatives, array iteration, text transforms and external promises never become an approved finite-set substitution.
- Container identity differs from literal provenance. Retain all possible roots of mutable aliases, use bounded worklists for shared cyclic graphs, and preserve unknown external callers of exported function values.
- Keep the literal non-source error reconciliation explicit when a stronger non-sink proof removes inherited false policy findings. A required multiset condition needs an owner decision even when individual proofs and regressions pass.

STATUS: NO-GO: exact A3 non-source error multiset condition fails; A5 selected diagnostics lack an identical BASE match
