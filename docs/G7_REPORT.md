# G7F — nhà riêng v2 (06/11/2026)

Base: `55ad6b5872f52518f700d04dfa9faff1b5d4c5f3` (checkout base; không có ref noibo). Mã chức năng đã commit theo từng phần; không push, không cài phụ thuộc, không sửa tệp ngoài allowlist. Bằng chứng: `/work/evidence/g7/`.

Luật, 166 món D3, migration/Q4, authority/API, nguồn phí G10, solo G20, ứng dụng Nhà và renderer v2 đã có. Giữ STATUS PARTIAL: các suite còn lỗi kế thừa; renderer chưa triển khai toàn bộ chi tiết D3 nêu ở cuối báo cáo. Phép đo node không chứng nhận GPU.

## Step 0: đầu vào và hợp đồng

Đọc PROJECT_PRIMER trước triển khai; đọc CONTRACTS đầy đủ, G10_DAILY_COSTS, toàn bộ js/shared/v2, bảng houses/economy, registry/bus/push/daily_costs, migrations 220/225, registry client, phone declarations, wallet/needs/store/index và harness/helper bật cờ. Không thiếu hợp đồng REQUIRES.

```text
./D3/SPEC.md: OK
./D3/data/furniture.json: OK
./D3/data/layouts.json: OK
./D3/data/materials.json: OK
./D3/data/props.json: OK
./D3/data/report.txt: OK
```

`contracts_used.md` ghi file:line cho G0/G10/G20 exports và hooks, bốn hàng houses, các ledger policy, toàn bộ 166 hàng furniture, sáu cell, vật liệu/fixture/budget và export bàn giao G7. Dùng `getV2Enabled`, server config/env qua parseBool, vnDay/isDayPlayed, housePrice/houseDailyCost/livingFallback, ledger/ledgerLimit, validId, v2bus/v2.home.changed, SoloStore và createSoloWallet. Không tự định nghĩa đồng hồ, phí ngày hoặc kind ledger.

## Kết quả chức năng và kiểm riêng

| Phần | Lệnh | Kết quả / bằng chứng |
|---|---|---|
| Luật + solo | node --test tests/v2/g7_rules.test.mjs tests/v2/g7_solo.test.mjs | {'tests': 14, 'pass': 14, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; rules_solo_final.txt |
| Phone | node --test tests/v2/g7_phone.test.mjs | {'tests': 5, 'pass': 5, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; phone_final.txt |
| Scene | node --import ./tests/net/register.mjs --test tests/v2/g7_scene.test.mjs | {'tests': 6, 'pass': 6, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; scene_final.txt |
| Máy chủ tập trung | cd server && node --test --test-concurrency=1 test/homes_v2*.test.js test/homes.test.js test/homes_http.test.js test/v2_g0b_hooks.test.js test/v2_g0d_furniture_kind.test.js | {'tests': 31, 'pass': 31, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}; server_target_final.txt |

Luật v1 giữ nguyên; 2.000 layout seeded được validLayout cũ chấp nhận giữ nguyên qua legacyLayoutToV2 và validator v2 apartment. Cờ tắt: GET /v1/homes và room join/move so byte fixture base (chỉ chuẩn hoá id/name tổng hợp), v2 routes 404, audio transition cũ và no-argument scene giữ nguyên. Nhà private có SQL/table spies chứng minh không gọi lot. Quantity preflight chặn trước SQL; ledger receipt replay một debit, short không hàng mua; ghế/tầng chung luật server/solo. Trần đồ thật 12/32/80, display 10/30, photo room 0, starter không cấp lại đều có test.

### Mỗi tệp test mới đều thất bại trên base

- `tests/v2/g7_rules.test.mjs` (`rules_base.txt`): `SyntaxError: The requested module '../../js/shared/home.js' does not provide an export named 'HOME_LEVELS'`
- `tests/v2/g7_solo.test.mjs` (`solo_base.txt`): `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/home.js' imported from /work/base/tests/v2/g7_solo.test.mjs`
- `tests/v2/g7_scene.test.mjs` (`scene_base.txt`): `SyntaxError: The requested module '../../js/shared/home.js' does not provide an export named 'homeStarterLayout'`
- `tests/v2/g7_phone.test.mjs` (`phone_base.txt`): `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/phone/house.js' imported from /work/base/tests/v2/g7_phone.test.mjs`
- `server/test/homes_v2.test.js` (`server_new_base.txt`): `SyntaxError: The requested module '../src/game/homes.js' does not provide an export named 'backfillLegacyApartments'`
- `server/test/homes_v2_http.test.js` (`http_new_base.txt`): `SyntaxError: The requested module '../src/game/homes.js' does not provide an export named 'backfillLegacyApartments'`

Đối chứng base chỉ chép tệp test/fixture G7 để chạy đỏ; source base giữ nguyên, node_modules liên kết tới phụ thuộc được cấp.

## Q4: căn hộ cũ thành sở hữu

Trước migration: 3 hàng legacy, 0 hàng v2; sau migration 3 apartment legacy_free, price_paid=0. Hai lần backfill sau migration: 0/0. Tạo thêm hàng legacy muộn: lần đầu 1, lần sau 0. Không ghi ledger, không thay economy_items. `q4.json` giữ rows trước/sau và kiểm bằng deep equality toàn bộ wallet/inventory.

| Tài khoản tổng hợp | Bố trí trước = sau | Revision | Access | Guest limit |
|---|---|---|---|---|
| 1 | [{"x": 1, "z": 1, "item": "home_chair", "rotation": 0}] | 2 | friends | 1 |
| 2 | [{"x": 2, "z": 1, "item": "home_chair", "rotation": 1}] | 2 | club | 2 |
| 3 | [{"x": 3, "z": 1, "item": "home_chair", "rotation": 2}] | 2 | public | 3 |

Migration 222 chỉ CREATE game.v2_home_owned/active/layout/furniture/starters/receipts/presence, RLS và backfill ON CONFLICT DO NOTHING. Không ALTER bảng cũ, không bảng phí ngày. Tất cả FK account CASCADE; erase xoá đủ bảy bảng. Active marker ngăn ensure legacy tạo căn hộ miễn phí cho người bắt đầu v2 ở ward_bed.

## Chi phí ngày và không âm ví

G10 là nơi duy nhất quyết toán/debit. G7 chỉ trả active holding qua homeCostHolding; onShort dùng q đọc wallet_ledger mới nhất, chấm dứt thuê và gọi livingFallback đủ giá. Nhà owned/legacy_free không bị lấy khi thiếu utilities. Ngày không đủ 10 phút không đánh dấu/thu; cùng ngày VN chạy lại không có debit thứ hai. Chỉ active home xuất hiện trong holdings.

| Nhánh | Ngày từ 06/11 | Phút | Ví trước | Holding / hold | Thu | Short | Sau xử lý | Ví sau |
|---|---|---|---|---|---|---|---|---|
| grace/rates | 0 | 10 | 100000 | room / rent | 0 | 0 | room | 100000 |
| grace/rates | 1 | 10 | 100000 | room / rent | 0 | 0 | room | 100000 |
| grace/rates | 2 | 10 | 100000 | room / rent | 0 | 0 | room | 100000 |
| grace/rates | 3 | 10 | 100000 | room / rent | 15000 | 0 | room | 85000 |
| grace/rates | 4 | 10 | 85000 | room / rent | 15000 | 0 | room | 70000 |
| grace/rates | 5 | 9 | 70000 | room / rent | 0 | 0 | room | 70000 |
| grace/rates | 7 | 10 | 100000000 | apartment / rent | 45000 | 0 | apartment | 99955000 |
| grace/rates | 7 | 10 | 88000000 | apartment / buy | 10000 | 0 | apartment | 87990000 |
| grace/rates | 7 | 10 | 55000000 | townhouse / buy | 20000 | 0 | townhouse | 54980000 |
| never-negative | 0 | 10 | 20000 | apartment / rent | 0 | 1 | room | 20000 |
| never-negative | 1 | 10 | 20000 | room / rent | 0 | 0 | room | 20000 |
| never-negative | 2 | 10 | 20000 | room / rent | 0 | 0 | room | 20000 |
| never-negative | 3 | 10 | 20000 | room / rent | 15000 | 0 | room | 5000 |
| never-negative | 4 | 10 | 5000 | room / rent | 0 | 1 | ward_bed | 5000 |
| never-negative | 5 | 10 | 5000 | ward_bed / rent | 0 | 0 | ward_bed | 5000 |
| never-negative | 6 | 10 | 5000 | ward_bed / rent | 0 | 0 | ward_bed | 5000 |
| never-negative | 10 | 10 | 1 | apartment / buy | 0 | 1 | apartment | 1 |

`daily_costs.json` / `never_negative.json`: apartment thuê → room → ward_bed, mỗi bước ví ≥0; room ba ngày chơi miễn phí rồi 15.000; thuê apartment 45.000; owned apartment 10.000; townhouse 20.000. Mọi số runtime đọc bảng G0. Solo dùng createSoloNeeds thực + createSoloHomeCostSource và cùng ví G20, không ví thứ hai; old key nhập một lần/read-only; blocked storage vẫn có nhà trong bộ nhớ.

## Parity quyền ghé nhà

Mỗi ô dưới đây: legacy = v2; same allowed() cho mọi access mode. Thêm guest cap của cấp nhà, room=0; townhouse thử đủ cap và từ chối người tiếp theo. `access_matrix.json`.

| Access | owner | friend | club | invited | blocked | stranger |
|---|---|---|---|---|---|---|
| friends | admit | admit | home_private | admit | home_private | home_private |
| club | admit | home_private | admit | admit | home_private | home_private |
| public | admit | admit | admit | admit | home_private | admit |
| locked | admit | home_private | home_private | home_private | home_private | home_private |

## Scene graph: calls / triangles

Đếm mesh/instance trong node với fake canvas, không đo FPS/thời gian GPU. Mỗi hàng gồm chủ + tối đa số khách G0. One townhouse floor visible; layout 80 đồ trải ba cell. T0–T3 dùng cylinder 6/8/10/12; glass opaque T≤1, loại part note T>=2, PointLights ≤0/0/2/4. Canvas procedural, tint paper chờ album, dispose đủ mọi resource và canvas; đổi giờ không tạo lại geometry.

| TIER | Nhà/cell | Tổng đồ | Calls | Triangles | ROOM_BUDGETS calls/tris | ≤75% |
|---|---|---|---|---|---|---|
| 0 | ward_bed/ward | 0 | 15 | 1274 | 40/12000 | PASS |
| 0 | room/tro | 7 | 15 | 834 | 40/12000 | PASS |
| 0 | apartment/canho | 5 | 13 | 1544 | 40/12000 | PASS |
| 0 | apartment/canho | 32 | 9 | 3858 | 40/12000 | PASS |
| 0 | townhouse/nhapho_t1 | 80 | 8 | 3748 | 40/12000 | PASS |
| 0 | townhouse/nhapho_t2 | 80 | 8 | 3590 | 40/12000 | PASS |
| 0 | townhouse/nhapho_roof | 80 | 8 | 3108 | 40/12000 | PASS |
| 1 | ward_bed/ward | 0 | 15 | 1322 | 55/20000 | PASS |
| 1 | room/tro | 7 | 15 | 938 | 55/20000 | PASS |
| 1 | apartment/canho | 5 | 13 | 1584 | 55/20000 | PASS |
| 1 | apartment/canho | 32 | 9 | 3874 | 55/20000 | PASS |
| 1 | townhouse/nhapho_t1 | 80 | 8 | 3748 | 55/20000 | PASS |
| 1 | townhouse/nhapho_t2 | 80 | 8 | 3598 | 55/20000 | PASS |
| 1 | townhouse/nhapho_roof | 80 | 8 | 3140 | 55/20000 | PASS |
| 2 | ward_bed/ward | 0 | 15 | 1370 | 70/35000 | PASS |
| 2 | room/tro | 7 | 15 | 1042 | 70/35000 | PASS |
| 2 | apartment/canho | 5 | 13 | 1636 | 70/35000 | PASS |
| 2 | apartment/canho | 32 | 9 | 3902 | 70/35000 | PASS |
| 2 | townhouse/nhapho_t1 | 80 | 8 | 3748 | 70/35000 | PASS |
| 2 | townhouse/nhapho_t2 | 80 | 8 | 3618 | 70/35000 | PASS |
| 2 | townhouse/nhapho_roof | 80 | 8 | 3172 | 70/35000 | PASS |
| 3 | ward_bed/ward | 0 | 15 | 1418 | 90/50000 | PASS |
| 3 | room/tro | 7 | 15 | 1146 | 90/50000 | PASS |
| 3 | apartment/canho | 5 | 13 | 1676 | 90/50000 | PASS |
| 3 | apartment/canho | 32 | 9 | 3918 | 90/50000 | PASS |
| 3 | townhouse/nhapho_t1 | 80 | 8 | 3748 | 90/50000 | PASS |
| 3 | townhouse/nhapho_t2 | 80 | 8 | 3626 | 90/50000 | PASS |
| 3 | townhouse/nhapho_roof | 80 | 8 | 3204 | 90/50000 | PASS |

Các ca nặng bổ sung: 32 bonsai căn hộ và 80 bonsai trải ba tầng đều đạt mục tiêu; stress dồn 62 bonsai vào tầng 1: T0 10 calls / 10.408 triangles (cứng 40/12.000), vượt target triangles 9.000. Các TIER còn lại dưới 75%. Không thay hình D3 để ép target; `scene_stress.json` giữ tất cả số đo.

No-arg legacy fixture: empty 14 objects / 8 calls / 96 triangles; hai món + người 29 objects / 20 calls / 240 triangles, bằng base. Cảnh v2 dùng ma trận instance scale dương; ghế đặt theo D3 flag/tâm ô.

## Nguồn số và khác biệt D3/G0/GDD

| Khác biệt | Quyết định |
|---|---|
| D3 tro 2 guests; G0 room 0 | Theo content/v2/houses.json: 0. |
| D3 ward/tro/canho/nhapho; G0 permanent IDs | Chỉ dùng mã D3 cho cell; minHome, SQL, API, solo, bus dùng G0 IDs. |
| D3 ward shared/8 beds; N2 private per player | Giữ hình học, instance riêng; không lot, không biển/số nhà ngoài phố. |
| D3 desktop photo frames minHome=tro; G0 room photos=0 | Giữ dữ liệu D3, vẫn không đặt ảnh được trong room vì cap G0. |
| D3 windows có phần lớn hơn opening, opening không luôn snap 0,5 m | Thay look trong đúng opening D3, selector snap nằm trong opening; không nới tường/đổi part. |
| D3 §4 light prose 1/2 points; JSON/§10 2/4 | Theo JSON và task: trần 0/0/2/4. |
| D3 displaySlots là mảng điểm, không số | Đếm length, tương ứng display; giữ part list. |
| GDD rent/owned/private; G10 đã merge nguồn ngày | G7 không tự thu phí: I1 gắn source vào runner. |

### Proposals, not owner numbers

- Chỉ nhà active chịu phí; nhà owned không active không tốn utilities; chuyển ra kết thúc thuê. Một home mỗi house id, đúng một active, move miễn phí.
- Hạ cấp dùng giá ngày đầy đủ (playedDays=max freePlayedDays, minutes=1440); ngày short không thu nhà mới. Nhà đã mua giữ, không nợ utilities.
- Starter D3 room 7/apartment 5, một lần mỗi account/level; không ledger. Qty cap theo từng debit, không giới hạn tổng kho ngoài số nguyên an toàn.
- Đi trong shell D3 để tới cầu thang ngoài furniture grid; chỉ link liền kề và gần cầu thang mới đổi tầng. Inventory shop mở theo cấp nhà active.
- Cửa sổ chọn opening bằng toạ độ snap; gỡ host cũng cất surface children và reindex. Q4 active marker phân biệt người legacy với người mới.

## Toàn suite: đối chiếu theo tên

Hai suite base được khởi chạy sớm trong worktree. Cả base/final dùng source cũ nguyên bản cho existing tests. Browser availability bị tắt cho lượt đối chiếu bằng `env -u CHROME_PATH PW_PATH=/work/evidence/g7/no-playwright.mjs` (G7 job không chụp Chromium); V2_ENABLED unset. Không sửa tệp test đang có.

Lệnh client: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs`; server: `cd server && npm test`; v2: `node --test tests/v2/*.test.mjs` (base v2 chạy serial để tránh vượt RAM, cùng tên test).

| Suite | Base tests/pass/fail/skip | Final tests/pass/fail/skip | Lỗi final mới |
|---|---|---|---|
| client | 2819/2673/13/125 | 2819/2674/12/125 | 0 |
| server | 1558/1539/3/16 | 1578/1560/2/16 | 0 |
| v2 | 696/665/22/9 | 717/690/18/9 | 0 |

Client final so base: không thiếu tên test, 0 lỗi mới. Bốn lỗi EADDRINUSE cổng 18270 ở lượt đồng thời được giữ tại tests_final_concurrent.txt; lượt final nối tiếp hết cả bốn, đối chứng riêng XB10a base/final 8/8. Lỗi allocation base-only được giữ nguyên, không nhận là sửa của G7. Lượt glob đầu tự kích hoạt hai trình duyệt từ test G3c có sẵn; đã đóng khi phát hiện, không dùng làm bằng chứng G7. Các lượt đối chiếu sau tắt browser availability. Log đầu/các lượt áp lực RAM được giữ riêng; không gộp thành lượt đạt.

Server base talent_core process failed dưới áp lực RAM; final lần đầu chạy đủ các test đó. Các lần OOM ban đầu ghi resource_notes.json. Target G7/G0b/G0d sau khi giảm tải đạt 31/31. Full server final được chạy lại trên mã chức năng cuối.

V2 bốn base-only module failures là bốn tệp G7 được chép sang base để chứng minh đỏ; final thay bằng 25 test con đạt. Hai migration_220 đã trượt ở base: fixture ghim danh sách cũ, và G7 bắt buộc thêm game.v2_home_*; giữ test/220 nguyên vẹn, I1/G0 cần mở fixture đúng biên migration. Không coi tên test kế thừa là bằng chứng schema pin đã sửa.

Lỗi kế thừa client:

- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- club polling preserves edited form after focus moves to submit and sends the original draft
- all shipped VI/EN keys and text are complete and intact
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- X0a all static shader targets exist
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- 0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js
- E3 scope: export and road-index contracts remain local

Lỗi kế thừa server:

- F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops
- /probe answers PING, closes on anything else, enforces the per-socket limits

Lỗi kế thừa v2 (thiếu attach/dependency, archive parity hoặc pin migration; xem stack trong v2_base/final.txt):

- tests/v2/g16a_catalog.test.mjs
- tests/v2/g16b_content.test.mjs
- tests/v2/g1_clock.test.mjs
- tests/v2/g3a_props.test.mjs
- tests/v2/g3b_mount.test.mjs
- tests/v2/g3b_props.test.mjs
- tests/v2/g3d_mount.test.mjs
- tests/v2/g3e_mount.test.mjs
- G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root
- tests/v2/g5b_geometry.test.mjs
- tests/v2/g5b_integration.test.mjs
- tests/v2/g5b_trailer.test.mjs
- G5c flag-off regression: legacy vehicle constants, built geometry and one driving step deep-equal BASE
- tests/v2/g5f_geometry.test.mjs
- tests/v2/g5f_isolation.test.mjs
- tests/v2/g5f_resources.test.mjs
- migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS
- migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS

G0 contracts, clock/econ/ids, G0b/G0d hooks và G10 needs/daily costs nằm trong các lượt trên, không sửa existing tests. Brand toàn cây: cùng lỗi kế thừa js/gfx/profile.js:4 (tên thiết bị); scanBrandText trên tất cả tệp đổi: 0 hit. Không brand/emoji/SVG text mới. Waterbfs base/final 5/5, output bằng byte. Không diag/tour trong hộp.

## Greps, Provides, tái sinh và phạm vi

```text
G21 backfill: server/src/game/homes.js:16: export async function backfillLegacyApartments
I1 server source: server/src/game/homes.js:57: export function createHomeCostSource
G21 migration: server/src/db/migrations/222_homes_v2.sql:2: CREATE TABLE game.v2_home_owned
G21 migration: server/src/db/migrations/222_homes_v2.sql:11: CREATE TABLE game.v2_home_active
G21 migration: server/src/db/migrations/222_homes_v2.sql:17: CREATE TABLE game.v2_home_layout
G21 migration: server/src/db/migrations/222_homes_v2.sql:25: CREATE TABLE game.v2_home_furniture
G21 migration: server/src/db/migrations/222_homes_v2.sql:31: CREATE TABLE game.v2_home_starters
G21 migration: server/src/db/migrations/222_homes_v2.sql:36: CREATE TABLE game.v2_home_receipts
G21 migration: server/src/db/migrations/222_homes_v2.sql:43: CREATE TABLE game.v2_home_presence
I1 solo source: js/v2/solo/home.js:13: export function createSoloHomeCostSource
I1 phone: js/phone/house.js:62: export function mount(host,ctx
$ git grep -n chargeDay\|v2_home_charges\|homeDayCharge -- server js
(empty)
$ git grep -n 'v2_daily_cost'\|v2cost: -- server/src/game/homes.js js/v2/solo/home.js
(empty)
```

Generator chạy hai lần từ đúng attachment dir; hash:

```text
35be608ec50b82ded6ec3988295f09f62f3e6097ec5de7407429deb1d9f063a7  content/v2/furniture.json
35be608ec50b82ded6ec3988295f09f62f3e6097ec5de7407429deb1d9f063a7  content/v2/furniture.json
```

```text
M	KNOWLEDGE.md
A	content/v2/furniture.json
M	css/home.css
A	docs/G7_REPORT.md
M	js/home.js
M	js/interior/home.js
M	js/phone/house-view.js
A	js/phone/house.js
M	js/shared/home.js
A	js/v2/solo/home.js
M	server/src/api/homes.js
A	server/src/db/migrations/222_homes_v2.sql
M	server/src/game/homes.js
A	server/test/homes_v2.test.js
A	server/test/homes_v2_http.test.js
A	tests/v2/fixtures/g7_legacy_home.json
A	tests/v2/fixtures/g7_legacy_scene.json
A	tests/v2/g7_phone.test.mjs
A	tests/v2/g7_rules.test.mjs
A	tests/v2/g7_scene.test.mjs
A	tests/v2/g7_solo.test.mjs
A	tools/v2/gen_furniture_g7.mjs
```

Allowlist: 22 tệp; không thay G0/G10/G20, package/lockfile, assets, test cũ hoặc file cấm; KNOWLEDGE chỉ append section cuối. `allowlist.json`, `diff_stat.txt` và `self_review.md` chứa kiểm cuối.

## Left for I1/H1

Đăng ký sau khi dailyCosts được composition cung cấp, trước needs read:

```js
app.get('dailyCosts').registerSource('home', createHomeCostSource({tables}))
soloNeeds.registerSource('home', createSoloHomeCostSource({tables}))
```

- I1 không đăng ký source trong api/homes; runner G10 chưa có lúc module này register. Solo dùng cùng store/wallet đã đăng ký G20; G21 gọi `backfillLegacyApartments(q)` trong tx.
- H1 kiểm nội thất GPU thật T0–T3 trên PC và điện thoại: shader instancing/taper/metre-UV, canvas, ánh sáng, camera và disposal. Chưa có ảnh/chứng nhận thị giác G7.
- Nhập icon D3 ở bước art sau; 160 món mới hiện category và swatch token. G16/G17 cấp ảnh album cho frame; hiện paper tint.
- G10/I1 chốt bus cook/sleep trước khi nối hồi Bụng no/Sức. Không tạo event tự đặt, không job pay.
- Renderer còn thiếu chi tiết D3: skylight ceiling marker chưa có part/dimension trong input dùng ở đây; chưa có cutaway fade partition/WC theo người chơi, fan/clock/fish/swing animation và công tắc đèn tại cửa. Không nhận các mục này là hoàn tất. Không tự thêm hình học thay thế D3.
- G0/I1 điều chỉnh fixture migration_220 để nhận bảng feature đúng phạm vi; G7 không được sửa test G0. Các lỗi suite kế thừa/thiếu input giữ nguyên trong evidence.

STATUS: PARTIAL: luật + catalog + migration/Q4 + authority/API + nguồn G10 + solo G20 + phone + cảnh đã đo / chi tiết cảnh D3 còn thiếu, kiểm GPU và các gate kế thừa chưa xanh hoàn toàn
