# G9 — đội xe và tầng xe, 2026-11-05

Base: `d26697565dffc2e523f6cf44d89a2960cb0545ce`. Đọc primer trước mọi thao tác khác, rồi toàn bộ CONTRACTS, shared v2, các bảng/module/báo cáo G0 bắt buộc và các phần thiết kế được chỉ định trước khi viết mã. Không sửa hợp đồng G0 để lấp chỗ thiếu.

**Kết quả phạm vi:** hoàn thành phần độc lập của mục 3 (tầng xe cá nhân do máy chủ ghi, người gần đó nhận LOOK và render theo tier), cùng lối mở Đội xe ở gara có cờ v2. Mục 1–2 và phần nghiệp vụ mục 4 chưa triển khai vì stop rule. Đội xe vẫn mở màn “Sắp mở / Coming soon” sẵn có của G0; không có hệ thống fleet hoạt động, migration 224, module phone fleet hay adapter solo mới.

## G0 follow-up needed:

1. **Đăng ký feature:** `server/src/game/v2/registry.js:5` chỉ bind bus/push; exports chỉ gồm `parseBool`, `register`. Không có API nhận feature/module callback. `server/src/main.js` có FEATURES cố định và nằm ngoài quyền sửa. Cần hợp đồng đăng ký/nạp feature khi cờ bật để `server/src/api/fleet.js::register(app)` được gọi mà G9 không sửa G0/main. Tự tạo route module không được gọi sẽ không đáp ứng nghiệm thu.
2. **Storage thụ động chung:** migration 220 chỉ tạo `v2_account` và `v2_day`, không có bộ đếm bền vững `earnedPassive[vnDay]`, tổng két hoặc phân bổ nguồn chung. `docs/v2/CONTRACTS.md:70` bắt buộc G8/G9/G11 ghi cả ngày đã kiếm và két dưới cùng account transaction; thu két không được reset ngày. Cần storage/API chung này trước khi fleet daily/collect/creditRental có thể thực thi trần chung đúng. Fallback tạo két fleet cục bộ được cho phép nhưng không giải quyết phần ngân sách chung còn thiếu, nên không dùng fallback ấy để tuyên bố đạt.
3. **Bảng fleet chưa đủ:** `content/v2/fleet.json` có licence 1.000.000, slots `[2,4]`, wage 30.000 và đủ bốn hàng giá/passive. Không có `levels`, điều kiện/giá mở rộng, dung tích bình từng loại, lít/km, hao mòn theo km/va chạm, hay công thức chi phí sửa. `economy.living` có đ/km và khoảng giá sửa, không đủ để quy đổi lít hoặc tính wear. Thiếu cả giá xăng ba gác. Dù `rowOwners.levels` ghi G9, đề bài cấm mọi sửa bảng, nên cần G0 cung cấp hàng chính thức. 5.000.000 trong simulator được CONTRACTS ghi rõ là giả định mô phỏng, không dùng làm giá thật.
4. **Luật xe dùng chung:** exports dưới `js/shared/v2/**` khớp fleet/fuel/repair/wear/condition chỉ có `fleetPrice`; không có hàm tính fuel/condition/repair/driver/fleet transition. Cần shared rule/schema để online và solo cùng gọi, cũng để G5 overlay cho kết quả giống máy chủ. Không tự viết công thức trong hai adapter.
5. **Solo keys:** SoloStore chỉ quy định `get/set/tx`; chưa có key ví/két/ngân sách ngày liên gói, cũng không chỉ định key daily fleet dành cho G11. Cần G20/G11/G0 chốt hợp đồng; không tự đặt key rồi coi là tích hợp chung.
6. **Idempotency alphabet:** requestId của G9 cho phép chữ hoa; `server/src/game/quest3_store.js:12` chỉ nhận key thường `^[a-z0-9_.:-]{1,160}$`. Literal `fleet:<uuid>:AbCdEf12` bị `bad_idempotency_key`; bản chữ thường đi tới DB (`ledger_key_gap.json`). Cần G0 quy định cách mã hóa key bảo toàn phân biệt requestId hoặc mở hợp đồng ledger. Không lower-case ID vì sẽ làm hai ID khác nhau đụng nhau; không tự đặt sơ đồ thay thế.
7. **Test boundary migration:** `tests/v2/migration_220.test.mjs` ghim current=220 và đúng hai bảng. Khi G0 đã cấp đủ hợp đồng cho 224, owner của test cần mở boundary để migration feature được phép tồn tại; G9 không được sửa tệp này.

`fleet_buy` thực sự có trong economy ledger policy, debit tối đa 50.000.000; đây **không** phải chỗ thiếu. Bus cũng có `v2.fleet.changed`; không tạo tên sự kiện mới. Module đã hoàn thành chỉ phát `EVENT.LOOK` hiện có, không phát sự kiện purchase/collect giả khi không có giao dịch fleet.

## Contracts used

Nội dung `/work/evidence/g9/contracts_used.txt`:

```text
G0 imported by shipped G9 code
js/v2/registry.js:37 — export const getV2Enabled
js/v2/registry.js:3 — export const isV2Enabled (URL rule before asynchronous boot init)
server/src/game/v2/bus.js:31 — export const v2bus
server/src/game/v2/registry.js:3 — export const parseBool

G0 imported by new G9 tests
js/v2/registry.js:36 — export const init
server/src/game/v2/registry.js:5 — export async function register (test lifecycle)
tests/v2/fixtures/g0b_runtime.mjs:5 — export function phoneInstaller
js/shared/protocol.js:173 — CAPS.V2 (new G0b capability used by tier peer test)

Reviewed prerequisite symbols; NOT imported by a replacement fleet implementation
js/shared/v2/own.js:183 — export const passiveCap
js/shared/v2/own.js:51 — export const fleetPrice
js/shared/v2/econ.js:68 — export const ledgerLimit
js/shared/v2/econ.js:22 — export const rankOf
js/shared/v2/clock.js:22 — export const vnDay
js/shared/v2/clock.js:23 — export const isDayPlayed
js/shared/v2/index.js:9 — export const assertSoloStore
server/src/game/quest3_store.js:39 — export async function ledger
server/src/game/v2/registry.js:5 — export async function register
js/shared/v2/bus_events.js:28 — 'v2.fleet.changed'
js/shared/v2/push_wire.js:5 — export const V2_PUSH_EVENT
js/shared/v2/push_wire.js:36 — export const toV2Push
js/phone/v2_apps.js:2 — export const V2_APPS
tests/v2/harness.mjs:11 — export function createMemorySoloStore
```

`contracts_gap.json` giữ inventory exports, keys của từng hàng fleet, các loại fuel và nguyên văn migration 220. G0 files được đối chiếu hash với base, không đổi byte.

## Migration và dòng tiền

**NO ALTER.** Không tạo `224_fleet.sql` vì chưa thể đặt CHECK `fuel <= tank` và level/slot hợp lệ dựa trên dữ liệu G0 còn thiếu. Không tạo bảng/constraint chưa kiểm chứng; không đổi/drop/rename cột. `economy_vehicles.vehicle_id` vốn là text không có CHECK loại xe, nên không cần nới CHECK cũ. Tám bảng economy vẫn thuộc base; các test economy gốc tiếp tục kiểm điều này. Chưa thể chạy bộ nghiệm thu 224 chạy hai lần/range/cascade vì 224 chưa tồn tại.

Không có fleet debit/credit đã ship. Bảng dưới phân biệt dữ kiện đã có với phần còn thiếu, không tuyên bố mapping ledger kind chưa được G9 triển khai:

| Action | Ledger kind đã chốt | Key / limit | Trạng thái |
|---|---|---|---|
| licence / buy | `fleet_buy` có policy debit 50M; chưa ship mapping action | Literal `fleet:<account>:<requestId>` vướng chữ hoa | Chưa triển khai |
| assign / unassign | Không chuyển tiền | Receipt/key vẫn cần hợp đồng | Chưa triển khai |
| level_up / tier_up | Chưa ship mapping action→kind | Giá level thiếu; giá tier cũ đã có ở TIERS | Chưa triển khai |
| driver_hire / driver_release | Chưa ship mapping wage→kind | Wage có bảng; daily rule/storage chưa đủ | Chưa triển khai |
| fuel / repair | Chưa ship mapping action→kind | Thiếu công thức/bình; tow theo ngày chưa có state | Chưa triển khai |
| report_use | Không chuyển tiền | Thiếu shared wear/fuel và authority contract | Chưa triển khai |
| collect | Credit thường tối đa 1,5M | Thiếu két chung/day counter | Chưa triển khai |
| creditRental hook | Chưa ship mapping rental→kind | 15k theo service table; thiếu room chung/idempotency | Chưa triển khai |

**Trần thụ động chung:** không có bằng chứng accrual liên nguồn đã chạy; hàm `passiveCap` có sẵn chỉ tính sức chứa, không thay storage/locking. Không dùng két riêng hoặc job cap để thay trần 350k. Daily idempotence, hết tiền tài xế, tow, clamp report_use, không âm tiền và online=solo của fleet đều chưa được nghiệm thu. Không xuất `rentableVehicles`/`creditRental` giả lập để G11 gọi nhầm.

## Tầng xe và cờ bật/tắt

- `js/shared/economy.js` chỉ thêm `withVehicleTier(bytes,tier)` và `vehicleTierOf(bytes)`; catalog/TIERS/VEHICLES/CLOTHES giữ nguyên. Appearance vẫn 8 byte. b3 bits 0–5 giữ paint, bits 6–7 chứa tier 0–3. Helper trả bản sao, không sửa input hoặc byte khác.
- Sau khi `/v1/economy/vehicle` duyệt ownership/rental, `committedVehicleTier` ghi tier từ kết quả máy chủ vào entity rồi broadcast LOOK cùng AOI/channel như appearance hiện có. Nó đòi đúng app đã được registry cấp `v2bus` và bus còn hoạt động; bus của app khác không bật app đang tắt. Không đổi response duyệt xe, giá hoặc giao dịch economy cũ.
- Chỉ khi bật v2 mới gắn admission callback xóa tier giả trong high bits của appearance nhập lúc guest/account vào world. Guest thực tế có thể mang byte paint ngẫu nhiên, không giả định các bit vốn luôn clear. RESUME/takeover giữ tier đã duyệt của entity hiện có, chỉ admission mới xóa bit không tin cậy; ca đỏ riêng được giữ ở `tier_resume_red.txt`. APPEARANCE vẫn chỉ nhận gender 0/1; arg tier bị từ chối, gender hợp lệ bảo toàn tier đã duyệt. Protocol/codec/emote không sửa.
- Client dùng `getV2Enabled()` và hàm G0 `isV2Enabled({search})` trước khi registry khởi tạo: `net.attach` ở main:872 chạy trước init bất đồng bộ main:903. Test `G9 URL flag...` đỏ khi renderer giữ false, xanh sau sửa (`late_init_red.txt`, `boot_order.txt`); không sửa main/G0. Khi tắt, decoder vẫn modulo toàn byte paint cũ, renderer dùng nguyên material và stride 28. Đối chiếu decoder thực với `/work/base` qua toàn bộ 256 giá trị b3: mọi trường cũ bằng nhau (`legacy_decode_actual_base.json`). Khi bật, paint mask 63 trước modulo và lấy tier từ helper; parity với clear bits được test qua mọi tier.
- `remote_avatars.js` dùng instanceColor có sẵn cho `TIERS[t].color`; vec4 `aVehicleStyle` thêm metalness + emissive RGB linear vào interleaved buffer. Stride 28→32 float khi bật: **+16 byte/instance/buffer**, ba buffer luân phiên. Một material variant dùng chung mọi tier; không thêm batch/mesh/draw call cho mỗi tier. Chỉ kênh sơn nhận finish; không đổi đèn kit/shader gốc. Node test kiểm dữ liệu bike gần/xa/car và số batch cho bốn tier; `tier_look_probe.json` xác nhận LOOK đổi 0→2→0→3→1 trên cùng mesh, dữ liệu màu/material cập nhật đúng. Chưa chứng nhận compile/render trên GPU thật.
- Hai commit `4dc48bf` và `31b0cd9` chỉ chứa `js/net/remote_avatars.js` để điều phối rebase với X0a; helper updateRanges ở cuối tệp không bị sửa.

## Phone và solo

Gara chỉ thêm một nút `Đội xe / Fleet` khi `ctx.game.v2.getV2Enabled()===true`, mở app ID `fleet` đã có của G0, dùng icon/kit hiện có. DOM-stub test mount gara với false→true→false và cả hai ngôn ngữ, giữ đủ hai nút mua/thuê xe cũ, không phát POST ngoài ý muốn. Test thứ hai mount entry fleet của registry và xác nhận màn pending được dịch đúng. Đây là bằng chứng lối mở/pending mount, **không** phải bằng chứng một app fleet đầy đủ đã được tạo.

Không tạo `js/phone/fleet.js` hoặc `js/v2/solo/fleet.js` khi API/storage/rules chưa đủ. Không tạo action no-op hoặc wallet/till song song. Online=solo chưa đạt; phần này phải làm tiếp sau G0 follow-up.

## Kiểm thử

Trước commit mã đầu tiên, chỉ có test mới trên base; lệnh chính xác và toàn bộ output trong `base_fail.txt`. Trích đoạn dưới đổi riêng ký hiệu reporter sang ASCII; giữ nguyên tên, số và exit:

```text
$ cd /work/repo && node --test tests/v2/g9_*.test.mjs
[FAIL] G9 garage opens Fleet only after the resolved v2 flag; all legacy garage controls stay present without money calls (43.863456ms)
[PASS] G9 fleet phone entry mounts the existing localized pending screen while its server contracts are missing (11.651352ms)
[FAIL] G9 tier helpers keep eight bytes, lower paint bits and every other field without mutating input (2.68162ms)
[FAIL] G9 tier decode preserves legacy appearance with clear bits, and the entire random paint byte while disabled (0.537013ms)
[FAIL] G9 remote bikes, far bikes and cars batch all tiers with exact colour/material values and one buffer attribute (0.524961ms)
[FAIL] G9 enabling mixed tiers adds no mesh or draw call per tier; disabled renderer retains the original material and stride (0.42828ms)
[INFO] tests 6
[INFO] suites 0
[INFO] pass 1
[INFO] fail 5
[INFO] cancelled 0
[INFO] skipped 0
[INFO] todo 0
[INFO] duration_ms 671.072133
EXIT: 1
$ cd /work/repo/server && node --test test/fleet_v2*.test.js
[FAIL] G9 real HTTP + two WS clients: committed VIP tier reaches nearby peer; rentals reset it; gender action cannot set tier (3.284635ms)
[PASS] G9 with env unset: no fleet route, no tier LOOK, raw appearance and legacy approval results unchanged (6650.325973ms)
[FAIL] G9 tier publication follows the bound registry lifetime and does not register an admission listener while off (11.060378ms)
[INFO] tests 3
[INFO] suites 0
[INFO] pass 1
[INFO] fail 2
[INFO] cancelled 0
[INFO] skipped 0
[INFO] todo 0
[INFO] duration_ms 7516.811678
EXIT: 1
```

Hai test đã xanh trên base là chứng cứ pending/off-path sẵn có; không tính chúng là regression đỏ. Ca phụ bus của app khác cũng đỏ trước bản sửa (`tier_cross_app_red.txt`), rồi xanh sau commit `817572d`.

Lệnh cuối cho phần mới: `node --test tests/v2/g9_*.test.mjs` đạt **7/7**; `cd server && node --test test/fleet_v2*.test.js` đạt **3/3** (`server_new_final.txt`); `cd server && node --test --test-concurrency=1 test/fleet_v2_tier.test.js test/n1_appearance.test.js` đạt **6/6** (3 G9 + 3 N1). Hai peer WS thật kiểm VIP bike tier 2, rental reset tier 0, spoof bị chặn, cờ tắt không LOOK/không đổi bytes/GET fleet 404. Existing net social/economy/remote targeted: **27/27**.

Hai full suite khởi chạy nền ngay khi có commit mã đầu tiên; chờ gộp, không polling từng test:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/v2/*.test.mjs > /work/evidence/g9/tests_final.txt
cd server && npm test > /work/evidence/g9/server_final.txt
```

Client cuối: **2105 tests; 1998 pass; 3 fail; 103 skipped; 1 TODO; 0 cancelled** (exit 1). Ba tệp lỗi đều chạy lại trên worktree base nguyên trạng `/work/base` và lỗi đúng tên:

| Test lỗi kế thừa | Chứng cứ base | Nguyên nhân |
|---|---|---|
| E10 every pinned Git, host or box input declares its environment contract | `base_e10_e15.txt` | gfx_street_data có box path chưa gated |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | `base_e10_e15.txt` | fixture interface cũ thiếu hai uniform của Three trong base |
| shared modules stay pure, frozen exports and no live imports | `base_contracts.txt` | test đọc thư mục shared/v2/jobs như file, EISDIR |

Full base client: **2098 tests / 1991 pass / 3 fail / 103 skipped / 1 TODO**. So multiset từng tên+status với client cuối: không mất/đổi test cũ, chỉ thêm đúng **7** test G9 đạt (`client_name_comparison.json`). Không chỉ so tổng số lỗi. Client đầu tiên trước sửa thứ tự boot có 2104 test; log `client_attempt1.txt` và so sánh `client_name_comparison_attempt1.json` được giữ. Lần cuối dùng mã client `9a4387f`; ghi nhận exit và lệnh ở `client_{command,exit}.json`.

Server attempt 1 được khởi chạy ngay sau commit mã đầu tiên. Lần này có process failure `test/chat_gate.test.js`: fatal V8/Wasm `jit_page_->allocations_.erase(addr) == 1`. Chạy lại riêng đúng tệp trên base đạt **9/9, exit 0** (`base_chat_gate.txt`); bản cuối cũng đạt **9/9, exit 0** (`final_chat_gate.txt`). Không gắn lỗi native này là kế thừa khi base chưa tái hiện. Sau bản sửa reconnect đã kiểm xanh, chủ động dừng attempt 1 để full run kế tiếp đọc toàn bộ mã chốt; `server_attempt1.txt` và `server_attempt1_stop.json` giữ cả lỗi và lý do SIGTERM. Attempt 1 không được tính là một suite hoàn tất.

Hai full server đã hoàn tất cùng lệnh `cd server && npm test`, một trên base nguyên trạng và một trên server/shared ở commit `8e0fd89`, với `--test-concurrency=1` như package script. Server/shared không đổi sau commit này; bản sửa client sau đó được chạy lại full client riêng. So từng tên+status (`server_name_comparison.json`): không mất/đổi test cũ, chỉ thêm đúng **3** test G9 đạt.

| Bộ | Tests | Pass | Fail | Skip | TODO | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
| Client base | 2098 | 1991 | 3 | 103 | 1 | 0 | 1 |
| Client cuối | 2105 | 1998 | 3 | 103 | 1 | 0 | 1 |
| Server base | 1449 | 1432 | 1 | 16 | 0 | 0 | 1 |
| Server cuối | 1452 | 1435 | 1 | 16 | 0 | 0 | 1 |

Lỗi server kế thừa duy nhất: `/probe answers PING, closes on anything else, enforces the per-socket limits`, `test/ops_netprobe.test.js:42`; assertion tại :62 thấy `netprobe.stats().open === 1` trong khi test chờ 0. Nó lỗi cùng tên/cùng assertion trong cả hai full suite. Đã chạy lại riêng `node --test --test-concurrency=1 test/ops_netprobe.test.js` trên cả base và final: đều **5 pass / 1 fail / exit 1**, giữ ở `{base,final}_ops_netprobe.txt` và các exit JSON. Không sửa probe/test cũ ngoài allowlist.

Các test `economy*.test.js`, N1/appearance, roleplay/emote và các test server G9 trong full suite đều đạt; số bảng economy vẫn 8 và ownership/rent/upgrade cũ không đổi. **Không có test cũ đổi trạng thái hoặc lỗi mới do G9 trong các lần chạy cuối.** Lỗi native ở server attempt 1 là lần không hoàn tất trước đó, không bị giấu hay gán vào kết quả cuối.

## Công cụ và kiểm tệp

- `node tools/economy_sim.mjs`: exit 0; `node tools/economy_sim_v2.mjs`: exit 0. `sim_exit.json` ghi không có tracked change trước/sau hai lệnh, không cần hoàn nguyên tài liệu sinh. `off_path_audit.json` xác nhận toàn bộ module economy cũ là prefix nguyên byte và wallet chỉ khác đúng dòng có cờ. Không sửa simulator.
- `node tools/waterbfs.mjs`: 5/5 đích tới được, output `waterbfs_final.txt`. Ảnh sơ đồ công cụ sinh được chuyển khỏi repo vào evidence; không chụp Chromium.
- `node tools/diag.mjs`: **không đạt**. Base hiện tại công cụ này mở browser; đã gọi nhầm dù job chỉ dùng Node. Nó dừng ngay ở `ERR_CONNECTION_REFUSED` cổng 8177, không vào world/không chụp ảnh. Không chạy lại hoặc mở server để tiếp tục browser. `diag_final.txt` giữ lỗi; không gọi kết quả này là clean. Phần Node `checkHerokit()` chạy riêng ở cả base/final: 718/718 khớp, hash `7883dcf1`, nhưng thiếu committed `audit/herokit_keep_v1.json` giống nhau (`diag_fixture_{base,final}.json`). Không tạo fixture/generate lại dữ liệu.
- 211 tệp G0/protocol/catalog và đầu vào được khóa hash bằng base (`protected_hashes.json`). Không sửa main, registry, content, migration 220, quest3_store, protocol, codec, constants hay file gói song song.
- Audit brand cuối hiện không có hit; không thêm emoji hay SVG. Ký tự mũi tên trong remote source là dòng kế thừa, không do G9 thêm. `brand_audit.json` kiểm toàn tệp thay đổi và riêng phần append KNOWLEDGE; `brand_grep.txt` là git grep theo denylist không có match (exit 1). Văn bản lịch sử KNOWLEDGE không sửa.
- `final_audit.json`: diff chỉ có 10 đường dẫn được phép, `git diff --check <base>` sạch, 211 hash giữ nguyên, KNOWLEDGE giữ nguyên prefix base và chỉ thêm một mục G9. Bằng chứng dưới `/work/evidence/g9/` khoảng 1,7 MB, dưới trần 20 MB.

## Findings và bàn giao

- Cả bốn nghề transport có `venueKind: fleet`; `rankOf(10,{hasVenue:false})` là `tho_ca`, không phải `chu`. Do đó licence→venue→chu có vòng. Đề cho phép nhận level 10 nghề transport làm fallback; chưa ship logic licence vì các chỗ thiếu trên. Khi tiếp tục, dùng LEGACY_MAPS.jobs để giữ XP cũ, không suy lại level từ XP mới.
- `report_use` chưa tồn tại; G0 chưa expose authority movement cho adapter qua hợp đồng. Khi bổ sung, G5 và server phải dùng shared công thức và giới hạn tốc độ từ constants; clamp theo thời gian chỉ là upper bound, không chứng minh quãng đường thực của client. Không tuyên bố chống gian lận khoảng cách đã xong.
- G11/I1 chưa được gọi hai hook rental của G9 vì chưa có implementation. Cần storage budget chung, thuê độc quyền 24h không lách qua nửa đêm, receipt và key chuẩn; sau đó mới nối fleet rental/service. G20 phải chốt key solo; G5 phải chốt overlay/rules bằng shared G0. I1 phải nạp module qua API đăng ký feature hợp lệ và test cả cờ tắt/bật.
- Các sửa cho mục độc lập đều nằm trong allowlist; `js/economy.js` không cần sửa vì đã truyền approved.tier vào cosmetic. Giữ hook bus G0b trong economy game nguyên byte. Không thay look bằng model/asset mới.

## Diff và commit

Checkpoint mã và báo cáo đã commit trước mốc 100 phút; tất cả code ship có test mục tiêu đạt và hai full suite đã được so từng tên với base. Diff so base:

```text
M	KNOWLEDGE.md
A	docs/G9_REPORT.md
M	js/net/remote_avatars.js
M	js/phone/wallet.js
M	js/shared/economy.js
M	server/src/api/economy.js
M	server/src/social/appearance.js
A	server/test/fleet_v2_tier.test.js
A	tests/v2/g9_phone.test.mjs
A	tests/v2/g9_tier.test.mjs
```
Mỗi commit đều có trailer yêu cầu; không squash/amend/rewrite/push. Remote hunk có commit riêng như yêu cầu.

STATUS: NO-GO: thiếu hợp đồng đăng ký feature, storage thụ động chung và luật xe G0 cho mục 1–2
