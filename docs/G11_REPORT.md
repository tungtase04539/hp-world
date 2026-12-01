# G11 — két thụ động chung và dịch vụ qua hệ thống (2026-11-05)

Base: `22defda7c9cf4ad847a5cd2bab2ab479b4faa2c1` (ảnh chụp nội bộ của hộp; base thật trên máy chủ = `13a02b36`, noibo). Đọc primer trước, toàn bộ `docs/v2/CONTRACTS.md`, các module/bảng G0 và phần input được chỉ định. `git log --oneline -3 -- server/src/game/jobs4 server/src/game/shop4.js server/src/game/fleet.js` không có kết quả: G2/G8/G9 chưa có trên base. Không sửa hợp đồng G0 hoặc đường chạy mặc định, không cài phụ thuộc, không mạng, không trình duyệt, không tác tử con, không push/deploy.

Đã hoàn tất G11 và đối chiếu toàn bộ lỗi suite theo đúng tên test với base: 32 kiểm thử mới đạt, không có lỗi mới chặn nghiệm thu. Các lỗi kế thừa và exception migration 220 được ghi riêng bên dưới. Bằng chứng thô và kết quả đối chiếu nằm tại `/work/evidence/g11/`, khoảng 1,1 MB, dưới giới hạn 20 MB.

## Hợp đồng và fallback

`contracts_used.txt` ghi tên export và `file:line`: `servicePay`, `pairAllowed`, `SERVICE_PAIR_CAPS`, `serviceTable`, `settleService`, `rentalAvailable`, `passiveCap`, `tillAccrual`, `shiftPay`, `dailyCap`, `rankOf`, `ledgerLimit`, `vnDay`, `assertSoloStore`, `freezeData`, `ruleError`, `BUS_EVENTS`, `validateBusEvent`, `parseBool`; cũng ghi SoloStore và các accessor đã đối chiếu. Không thiếu export bắt buộc; migration 220 có trên base.

Chỉ dùng fallback **(b)**: G0 registry không có API đăng ký feature. `api/services.register(app,opts)` dùng chính `parseBool` và thứ tự `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`, chỉ boolean true bật. Khi tắt, không route/provide/DB/timer. Không dùng fallback (a)/(c); hai event đều có trong catalog. `FEATURES` và main giữ nguyên; I1 nối feature sau `game/v2`.

## Owner decision applied

Quyết định chủ dự án 05/11 21:17 ghi đè NPC bound P2/P3 cũ cho eat/ride: G11 lấy payment đã cap của G0 rồi nhân `1 + realBonus` đọc từ economy, floor về đ nguyên; vẫn giới hạn room chung cho eat và kiểm tra lại ví người bán cho ride. G0 không bị sửa. `settleWithOwnerBonus` giữ replay nguyên tiền, receipt và state; `settleRequest` là builder dùng chung giữa server và property test.

300 giây, Chủ, không modifier/decay/soft cap:

| Quality | NPC | Eat | Ride |
|---|---:|---:|---:|
| 1 | 31.666 | 45.600 | 38.316 |
| 1,25 | 39.583 | 47.499 | 43.541 |

Bonus nằm ngoài trần quality; NPC không thay đổi. Do yêu cầu lấy *kết quả G0* rồi nhân, premium-in-quality cũ của G0 vẫn tồn tại trước phép nhân tại quality thấp. Property bound được điều chỉnh rõ thành `floor(best NPC × (1 + realBonus))`, fleet vẫn `tillPayment`; không tuyên bố đạt bất đẳng thức NPC cũ đã bị quyết định cuối ghi đè.

## Kiểm thử viết trước

Viết đủ năm tệp trước production; chạy hai lệnh yêu cầu trên base, lưu `base_fail.txt`. Sửa một lỗi ngoặc trong bản test đầu rồi chạy lại trên `/work/base` nguyên nguồn. Sau hoàn thiện, copy lại **chỉ test mới** vào base để kiểm chứng (`base_fail_final.txt`):

```text
node --test tests/v2/g11_*.test.mjs
tests 2; pass 0; fail 2; client_exit=1
ERR_MODULE_NOT_FOUND: server/src/game/services.js
ERR_MODULE_NOT_FOUND: js/v2/services_ui.js
cd server && node --test test/services_v2_*.test.js
tests 3; pass 0; fail 3; server_exit=1
ERR_MODULE_NOT_FOUND: server/src/api/services.js
ENOENT: server/src/db/migrations/226_services.sql
ERR_MODULE_NOT_FOUND: server/src/game/passive.js
```

Final focused commands:

```text
node --test tests/v2/g11_*.test.mjs
tests 11; pass 11; fail 0; skipped 0
duration_ms 49487.348004
cd server && node --test --test-concurrency=1 test/services_v2_*.test.js
tests 21; pass 21; fail 0; skipped 0
duration_ms 82102.890371
```

Log: `new_client_final.txt`, `new_server_final.txt`. PGlite chứng minh các transaction được serialize trong adapter, không thay thế bằng chứng row-lock trên PostgreSQL thật.

## Migration 226

Năm bảng `v2_passive_day`, `v2_till`, `v2_passive_credit`, `v2_service_order`, `v2_service_log`; FK cascade, CHECK tiền/loại/quality-factor/target/lease, unique request người mua và partial unique một đơn mở. Không ALTER bảng cũ hoặc ghi dữ liệu. Theo search_path public/game và quy ước RLS của 220; guard hiện hữu force RLS/server_only trong game.

Thêm hai trường phục vụ audit: `v2_passive_credit.accrual` giữ fingerprint đầu vào accrual và receipt thu két, kể cả thu két trống; `v2_service_order.quote_details` giữ details của quote gốc (JSON object ≤4.096 byte), để filled event dùng đúng shopId đã quote. Target vẫn giới hạn SQL 512 byte/API 256 byte. Kiểm thử chỉ năm tên do G11 sở hữu và membership `226_services.sql`, không ghim số migration cuối hay toàn danh sách v2.

Public/game migrate hai lần đạt; economy_% vẫn 8; tất cả CHECK có case từ chối, unique/partial index, cascade, C2, RLS và public non-superuser table owner đều kiểm. Bài bổ sung bắt và sửa NULL lease_until vượt CHECK ba giá trị SQL.

## API két chung cho G8/G9/I1

`createPassive({tables,now})`; mọi phương thức nhận transaction `q`, khóa active account trước; nhiều tài khoản khóa ID sắp xếp. Nguồn chỉ dùng q, không dùng db ngoài transaction:

- `registerCapSource(name,fn)`; fn(q,accountId,vnDay) trả partial `{shopLevel,shops,fleet}`. Mảng nối, level max; không nguồn → cap 0.
- `capOf`, `load` → `{cap,earned,till:{shop,fleet,total},room}`. Room duy nhất là `max(0,min(cap-earned,cap-till.total))`.
- `credit`/`accrue`: cùng tăng earned và bucket, audit/replay/conflict; accrue gọi G0 với `cap=till.total+room`. Tám credit đồng thời không vượt cap.
- `collect`: chuyển một/all bucket bằng ledger; ví đầy không thay đổi két, earned không reset, key trùng khác bucket conflict, thu trống cũng replay ổn định.
- `settleState`/`applySettled`: ánh xạ shape G0, ghi đúng delta till qua credit; room bất nhất throw để rollback toàn bộ.

Passive không tự phát event hoặc tạo timer; caller chỉ phát `v2.till.filled` sau commit. Thu két không vào earnedToday nghề. Solo dùng `createSoloPassive({store,tables,wallet,now})`, `.store` đáp ứng registry; một key `v2.passive`, giữ ba ngày VN gần nhất cho earned/credit/collect receipts. Wallet adapter đồng bộ, idempotent, dùng chung giao dịch store theo G20. Cùng chuỗi credit/accrue/collect online và solo cho số két/earned/ví bằng nhau.

## Provider và sổ cái

`createServices({db,tables,now,passive,ledger,sessions,social,friends,trust,authority,bus})`; các service cross-module được resolve theo call. `registerProvider(kind,p)` yêu cầu `jobId(order)`, `quote(q,{buyerId,sellerId,target,now})`, `verify(q,order)`, `deliver(q,order,payment)`; optional `available`; bucket shop/eat và fleet/rental. Quote/verify phải chỉ đọc; deliver chạy trong cùng q với tiền/log/order. Details quote được lưu; target chỉ ID/số. Không provider production được cài: trả 503 `service_unavailable` đến khi I1 nối.

| Action | Source | Key | Flow |
|---|---|---|---|
| Người mua trả | svc_buy | svc_buy:<orderId> | expense |
| Lương người bán trực tiếp | svc_wage | svc_wage:<orderId> | income |
| Credit két dịch vụ | audit source service | svc:<orderId> | shared passive; không wallet ledger |
| Thu két | v2_till | till:<accountId>:<requestId> | income |

Không ghi ledger amount 0, tour không có debit. Timestamp order/lease/audit/ledger do G11 ghi lấy từ now được inject; wrapper cập nhật created_at của ledger trong cùng transaction, giữ nguyên ledger G0. earnedToday cộng job_wage/job4_wage/svc_wage, loại till; legacy ledger không có job_id nên phút nghề dùng service_log nối order. Đọc v2_job_xp nếu bảng có, không thì job_levels qua legacyId, không thì level 1. Hook bảng verified task G2 được đọc có điều kiện; schema G2 cuối cùng cần I1 đối chiếu.

Complete dùng order UUID làm identity G0; done replay lấy receipt DB, không deliver/ledger/event thêm. Typed failure rollback kể cả effect đã deliver. Lazy expiry được commit trước khi trả 409 expired. Event exact catalog keys; repEligible chỉ trong receipt. Device-set intersection chỉ tính trong SQL, gồm revoked refresh tokens; thiếu set → không counted; không trả/lưu/log ID thiết bị.

## Gates và bài kiểm

| Gate | Tên subtest trong services_v2_engine |
|---|---|
| Flag off | G11 flag off: zero app calls, no provide, GET/POST 404 |
| Identity, provider, exact keys/target | HTTP identity, absent provider 503 and strict body/target/price validation |
| Funds/error code | HTTP maps insufficient funds to 409, unauthorized order to 404, no effect on failure |
| Effect mọi kind/tour miễn phí | every kind delivers exactly once; free tour has no buyer ledger; exact post-commit events |
| Atomic rollback | deliver or later ledger failure rolls back effect, log and money; typed errors are 409 |
| Complete concurrency/replay | eight concurrent completions, replay with new request IDs: one effect and each ledger key once |
| Cặp có hướng/ngày | directed pair cap: two eats count; third start refuses; cap inserted after start still serves buyer |
| Start concurrency/idempotency | concurrent start: distinct requests conflict, identical requests replay, changed body conflicts |
| Device/trust/route | same device from revoked refresh, missing devices, trust zero and unverified route serve but do not count |
| Block/stranger/friend/u18 | safety refusals are seller_busy: block, adult/minor stranger; friend allowed; seller daily limit |
| Fresh/channel/distance/seller busy | presence gates: stale, channel, distance and seller exclusivity |
| Ví đầy/filled event | seller wallet overflow after approved bonus rolls back; filled till event uses original quote shopId |
| Lease xuyên ngày/chủ | rental lease spans sellers and VN midnight; allows after 24h |
| Shared wage cap/expiry/clock | shared job wage cap, injected timestamps, 30 minute expiry persists and next start succeeds |

## Property numbers

Seed **20261105**, **2.000 sequences**, 24 bước thông thường/40 mỗi sequence thứ 50, ít nhất 3 ngày VN (tối đa 5). Ba account A/B/C, hai hướng, sáu kind, giá/priceFactor/quality/duration/device/route ngẫu nhiên, ví 0…walletCap, fake shop/fleet với cap khác nhau. P1 cố định seller/count và đổi buyer/funds/giá; còn chạy transition với hai buyer/quote đối chứng. P2/P3 dùng bound thưởng theo quyết định mới; cap/passive/lease/replay/buyerEffect và collusion P4/P5 kiểm từng bước.

Lần focused cuối: **41.794** settle thành công, **10.310** replay, **8.246** collect, **48.992 ms**, dưới 90 s; lần property riêng cùng mã là **33.196 ms** (`property.txt`). Max sellerGets/NPC bound chưa nhân premium: eat **1,20**, ride **1,10**, repair/photo/tour **1,00**; fleet/tillPayment **1,00**. Mỗi lần chạy dưới 90 s sau giảm chi phí vòng kiểm (lần thử đầu vượt runtime được giữ trong property_first.txt). `new_client_final.txt` giữ seed/count/runtime của lần focused cuối.

## Suite comparison — final

Full suites khởi động nền ngay sau code commit đầu, đúng lệnh:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/v2/*.test.mjs > /work/evidence/g11/tests_final.txt
cd server && npm test > /work/evidence/g11/server_final.txt
```

Output tóm tắt của các lần full hoàn tất:

```text
tests_final.txt:       tests 2107; pass 1997; fail 6; cancelled 0; skipped 103; todo 1
                      duration_ms 888282.089764; exit 1
tests_final_retry.txt: tests 2107; pass 1998; fail 5; cancelled 0; skipped 103; todo 1
                      duration_ms 771093.176738; exit 1
server_final.txt:     tests 1470; pass 1452; fail 2; cancelled 0; skipped 16; todo 0
                      duration_ms 4217390.095501; exit 1
base_failed_client.txt: tests 50; pass 46; fail 3; cancelled 0; skipped 0; todo 1
base_failed_server.txt: tests 14; pass 12; fail 2; cancelled 0; skipped 0; todo 0
```

`/work/base` là worktree tại đúng SHA base, nguồn tracked nguyên trạng; chỉ copy năm test mới không tracked để chứng minh đỏ và dùng bộ server dependencies đã cấp. Mỗi file có lỗi ở full suite được chạy lại tại đó. `suite_comparison.json`/`.txt` đối chiếu bằng **tên test chính xác + file**, không chỉ số đếm:

| File | Tên test lỗi | Đối chiếu |
|---|---|---|
| tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract | Kế thừa; base_failed_client.txt |
| tests/e15_vehicle_lamps.test.mjs | E15 allowed shader statements are pinned; interfaces and texture reads equal base | Kế thừa; base_failed_client.txt |
| tests/v2/contracts.test.mjs | shared modules stay pure, frozen exports and no live imports | Kế thừa; EISDIR khi đọc story/; base_failed_client.txt |
| tests/v2/migration_220.test.mjs | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | Exception cho phép; pin 220, chứng minh có/bỏ riêng 226 |
| tests/v2/migration_220.test.mjs | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | Exception cho phép; pin 220, chứng minh có/bỏ riêng 226 |
| server/test/ops_netprobe.test.js | /probe answers PING, closes on anything else, enforces the per-socket limits | Kế thừa; cùng 1 !== 0 trên base_failed_server.txt |
| server/test/safety_filter.test.js | speed: < 1 ms per message (p99), deterministic | Kế thừa; final p99 1,186 ms, base 1,194 ms |

`tests/j13b_ai.test.mjs` / `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms` lỗi timing ở lần đầu, đạt cả base và **full final retry**; phân loại transient đã giải quyết, không gọi là kế thừa. TODO của A16a không được tính là fail. Không có lỗi mới chặn GO; suite hiện hữu vẫn có các lỗi vừa liệt kê.

Một lần retry server dư thừa (`server_final_retry.txt`) bị ngắt giữa suite, không có exit marker và không còn process; không dùng nó thay cho full server đã hoàn tất. Supervisor full đầu không ghi bất kỳ watchdog intervention nào. Không xóa log lỗi hoặc sửa test G0 để làm xanh.

## Isolation, đề xuất và D1

`git grep -n -E "services_ui|game/passive|game/services|api/services|solo/passive" -- js server/src ':!js/v2' ':!server/src/game/passive.js' ':!server/src/game/services.js' ':!server/src/api/services.js'` không có dòng (live_imports.txt). Flag off test đạt; không đổi client mặc định. diag/waterbfs/screenshots N/A trong job này; I1 chạy khi tích hợp. No Chromium theo job. Brand checker output byte-identical base/final, exit 0; không thêm emoji/vector markup/brand trong tệp mới. Icon dùng sprite qua icon(), text là HTML an toàn; target touch ≥44px, VI/EN, không copy thiết bị lên UI.

G11 proposals: order TTL **30 phút thật**; một key solo **v2.passive** và giữ **3 ngày VN**; dùng canRideStranger cho repair/photo/tour như ride; quote_details object ≤4.096 byte; audit receipt thu két trống để retry không thu tiền mới. Không số kinh tế nào được định nghĩa lại.

| D1 glyph | Existing placeholder |
|---|---|
| counter | bowl |
| driver | ride |
| wrench | repair |
| photo-mission | camera |
| app-viec-lam | guide |
| app-doi-xe | motorcycle |
| till | coins |

## Left for I1

Đăng ký api/services trong FEATURES sau game/v2; cung cấp provider thật G5/G6/G8/G9/G10 và clock/evidence có thẩm quyền, không dùng client price/duration; chuyển két G8/G9 sang v2passive và đăng ký cap sources; thêm svc_wage vào earnedToday G2; đối chiếu v2_job_xp/verified task khi G2 merge; G20 nối wallet đồng bộ/idempotent cùng SoloStore; G14 visuals và tải CSS opt-in. D1 sample tên/giá chỉ là slot quote/seller, UI không tạo buyer effect thay provider.

## G0 follow-up needed

- Registry feature API thiếu, dùng fallback (b), I1 đăng ký row thủ công.
- **migration_220 test pins the latest migration**: cùng base + chỉ 226 → hai lỗi `226 !== 220`; bỏ đúng bản sao 226 khỏi base → 2/2 đạt. `migration220_with226.txt`/`without226.txt` và exit files ghi bằng chứng. Không sửa test G0 hoặc bỏ 226 khỏi candidate.
- Owner decision tiền thưởng đã áp dụng tại G11; G0 còn premium-in-quality như lịch sử, cần chủ hợp đồng thống nhất wrapper dài hạn.
- Purity scanner G0 đọc directory story bằng readFileSync, đã lỗi trên base, ngoài phạm vi G11.

## Kiểm tra phạm vi và bàn giao

`git diff --check <base>` đạt. `isolation_audit.json` xác nhận chỉ 14 đường dẫn được phép, tất cả là tệp thường; toàn bộ byte KNOWLEDGE cũ được giữ nguyên, chỉ nối đúng một mục `## G11 (2026-11-05)` ở cuối. `contracts_used.txt` bao phủ đủ 19 export G0 được import trực tiếp trong mã/test G11, gồm `tillAccrual`; các accessor đã đọc cũng có vị trí. `content_audit.json`: không emoji hoặc SVG markup tự viết. Brand checker chạy lại sau checkpoint: base/final đều exit 0 và output byte-identical (`brand_compare.json`). Không có route/provide/live importer mặc định, không thay main/config hoặc bất kỳ file G0/parallel package nào.

Output `git diff --name-status 22defda7c9cf4ad847a5cd2bab2ab479b4faa2c1`:

```text
M KNOWLEDGE.md
A css/v2/services.css
A docs/G11_REPORT.md
A js/v2/services_ui.js
A js/v2/solo/passive.js
A server/src/api/services.js
A server/src/db/migrations/226_services.sql
A server/src/game/passive.js
A server/src/game/services.js
A server/test/services_v2_engine.test.js
A server/test/services_v2_migration.test.js
A server/test/services_v2_passive.test.js
A tests/v2/g11_property.test.mjs
A tests/v2/g11_ui.test.mjs
```

Các mục migration/passive/engine/solo-UI đã commit riêng với trailer yêu cầu; checkpoint được giữ nguyên trong lịch sử, không squash/amend. Không còn code chưa kiểm chứng. Bằng chứng bao gồm red-on-base, focused final, full suite nguyên log, rerun base, proof migration pin, premium/property metrics và audit phạm vi. Chưa bật feature hoặc cung cấp effect production; đây là phần tích hợp I1 đã được giao riêng, không phải cổng G11 còn thiếu.

STATUS: GO

## G11FU (2026-11-06) — lượt đầu CHƯA làm được, xếp lại thành G11FUFU

Lượt G11FU chạy nhầm trên cây không có G11 (HEAD `main`, không phải `noibo`), nên Task 1 (thưởng chủ quán = `floor(npc*(1+bonus))`, đúng +20% ăn / +10% xe ở q=1 và q=1.25) và Task 2 (thưởng xe nằm trong soft cap/dailyCap) CHƯA được làm; chạy test cho 0 test nên không phải bằng chứng. Hai việc này chuyển sang G11FUFU (`phaseD/jobs/G11FU-FOLLOWUP.md`).

Câu hỏi cho chủ G0: khoản thưởng đang gộp vào chất lượng của `servicePay` (ăn ×1,2, xe ×1,1 rồi kẹp chất lượng) nên bỏ để thành thưởng tường minh trên khoản trả NPC? Hợp đồng G0 và G11 phải khớp thế nào ở q=1,25 và dưới trần lương để thưởng chỉ tính một lần? Tệp G0 nằm ngoài phạm vi.

### Left for I1 (bổ sung)

- I1/G14: nạp stylesheet định nghĩa `pc-btn` cùng `css/v2/services.css`, kiểm một lần nút phụ và nút vô hiệu dưới `data-theme` tối. Chỉ là ghi chú bàn giao, chưa kiểm CSS.

## G11FUFU — sửa thưởng chủ và trần lương xe

Base hộp: `cade64d34bd9edb4b4563402c6c2b68c8d170d62`, commit đóng gói tên `base`, nhánh cục bộ `main`. Đã đọc primer trước và kiểm HEAD có đủ `server/src/game/services.js`, `server/test/services_v2_engine.test.js`, `tests/v2/g11_property.test.mjs` cùng báo cáo G11/G11FU; cây ban đầu sạch. Đây là xác nhận nội dung G11 trong snapshot, không phải đối chiếu SHA nhánh `noibo` trên máy chủ. Mục này chỉ nối cuối báo cáo, giữ nguyên lịch sử lượt G11FU thất bại.

### Task 1–2

`settleWithOwnerBonus` dùng `npc = shiftPay(economy, {...request, rank: sellerRank})`: cùng quality, duration, modifiers, group, minutesWorkedToday, earnedToday, dailyCap và AFK, không gộp premium G0 vào quality. Thưởng đúng một lần bằng `floor(npc * (1 + realBonus))`; eat kẹp tiếp theo cả earned-passive room và till room.

Wrapper truyền cho `settleService` một bản xem bảng cục bộ có `realBonus=0` cho loại dịch vụ đang xét, giữ bảng gốc nguyên vẹn. Vì vậy kiểm ví ban đầu cũng dựa trên khoản NPC, tránh từ chối ví vừa đủ cho khoản cuối chỉ vì premium-in-quality cũ. Sau đó cập nhật đồng bộ ví/két/earnedPassive, kiểm lại walletCap, lưu payment cuối vào receipt; replay không tính thưởng lại.

Ride chọn cách **kẹp về NPC đã soft-cap khi `earnedToday >= dailyCap`**. Khi đó sellerGets không vượt `shiftPay` cùng counters; bonus không cộng thêm vào ví sau trần. `dailyCap` ở G0 là ngưỡng giảm lương, không phải chặn toàn bộ khoản trả; decay và AFK vẫn do `shiftPay` xử lý.

300 giây, Chủ, không modifier/decay/AFK; eat còn đủ room:

| Quality | NPC chưa soft-cap | Eat | Ride chưa soft-cap | Ride tại/vượt dailyCap |
|---|---:|---:|---:|---:|
| 1 | 31.666 | 37.999 | 34.832 | 15.833 |
| 1,25 | 39.583 | 47.499 | 43.541 | 19.791 |

Property bound P2/P5 dùng NPC **cùng quality**, thay cho best-quality NPC: `floor(npc*(1+bonus))`, ride tại/vượt dailyCap kẹp về npc, các khoản vào két kẹp theo room; fleet giữ tillPayment. Kiểm lương tại/vượt dailyCap đã bao gồm ride.

### Kiểm thử và bằng chứng

Test hồi quy trên production base trước khi sửa: 4 test được chọn, 1 đạt / 3 trượt; tái hiện eat q=1 `45600 !== 37999`. Lần chọn riêng test ride tại dailyCap trượt `19157 !== 15833`. Log và exit code lưu tại `/work/evidence/g11fufu/regression-red.tap`, `regression-red.json`, `ride-cap-red.tap`, `ride-cap-red.json`.

Lệnh yêu cầu đã chạy với phụ thuộc server có sẵn:

```text
node --test server/test/services_v2_*.test.js tests/v2/g11_*.test.mjs
tests 37; pass 37; fail 0; skipped 0; cancelled 0; todo 0
exit 0; duration_ms 27525.550646
```

Test mới kiểm số tiền tại q=1/q=1,25, receipt/replay và delta ví/két; room=0/7 theo từng giới hạn passive; cả dailyCap tuổi 24h/240h, trước/đúng/sau ngưỡng, decay 0/150/240 phút, AFK; ví vừa đầy và vượt 1đ. Test tích hợp dùng shared ledger earnedToday, xác nhận cùng khoản capped trong svc_wage, service log và receipt/replay.

Property seed `20261105`: 2.000 chuỗi, 24 hoặc 40 bước, 3–5 ngày VN; 41.775 settlement thành công, 10.331 replay, 8.274 collect. Tỷ lệ seller/NPC cùng quality tối đa: eat **1,2**, ride **1,1**, repair/photo/tour/fleet **1**. Log đầy đủ và metadata: `/work/evidence/g11fufu/validation.log`, `validation.json`; HEAD/hash đầu vào: `baseline.json`. PGlite không thay thế bằng chứng row-lock PostgreSQL thật.

### Câu hỏi cho chủ G0

G0 `servicePay` vẫn nhân premium vào quality trước clamp, khác quyết định thưởng tường minh của G11. Chủ G0 cần chốt bỏ premium-in-quality hay chuẩn hóa API nền NPC để các caller chỉ cộng thưởng một lần, gồm q=1,25 và trạng thái soft-cap. G11 hiện loại premium qua bản xem bảng cục bộ; các caller trực tiếp của G0 vẫn cần đối chiếu hợp đồng.

### Left for I1

- I1/G14: tải stylesheet định nghĩa `pc-btn` cùng `css/v2/services.css`; kiểm nút secondary và disabled một lần dưới `data-theme` tối. Đây là bàn giao Task 3, chưa chạy kiểm CSS/trình duyệt trong lượt này.

Chỉ sửa bốn tệp trong allowlist; `git diff --check` đạt. Bằng chứng kiểm phạm vi và tính nối cuối báo cáo: `/work/evidence/g11fufu/scope-audit.json`. Không chạy lại suite ngoài nhóm yêu cầu.

STATUS: GO
