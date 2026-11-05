# G7 — kiểm tra hợp đồng trước triển khai (2026-11-05)

Base của hộp: `3b062facb50b6b21630c3d9020e077809ac1cfa9` (`3b062fa base`). Cây làm việc sạch khi bắt đầu. Snapshot Git chỉ có commit base; lệnh lịch sử G0b theo đề bài được lưu tại `/work/evidence/g7/g0b_history.txt`. Primer đã đọc đầu tiên; phần Hooks (G0b) và mã hiện tại được dùng thay cho ghi chú lịch sử của primer về ledger chưa nối.

**Dừng theo Step 0: thiếu hợp đồng debit mua nội thất / mua chung hỗ trợ toàn dải giá tới 2.000.000 đ/món.** Ngoài ra, toàn bộ đầu vào D3 được chỉ định không có trong hộp. Chỉ commit báo cáo này, đúng nhánh xử lý “commit only that report” của stop rule; không triển khai từng phần và không sửa G0 hoặc KNOWLEDGE.md.

## Hợp đồng thiếu chính xác

Không thiếu export `ledger`: API hiện tại là `ledger(q, accountId, key, source, amount, jobId='none', flow='grant', reference=null)` tại `server/src/game/quest3_store.js:39`. Không thiếu đường `house_buy`: đường này đã nhận các giá mua nhà từ bảng khi registry bật.

Phần thiếu là **một kind/policy do G0 định nghĩa cho debit nội thất hoặc mua chung**, được API ledger hiện tại chấp nhận với giới hạn ít nhất bằng giá tối đa 2.000.000 đ mà G7 phải hỗ trợ. Tên kind chưa được hợp đồng cung cấp, nên báo cáo không tự đặt tên export hay kind mới.

| Nguồn có thẩm quyền | Bằng chứng trên base |
|---|---|
| GDD §5.1, `/work/attach/gameplay-v2/GDD.md:202` | Nội thất có giá 10.000–2.000.000 đ, mẫu từ Design (#28). Đây là dải giá yêu cầu; chưa thể xác nhận giá từng món D3 vì thiếu input. |
| `docs/v2/CONTRACTS.md:36` và phần Hooks (G0b) ở dòng 452 | Chỉ house_buy/front_buy/shop_upgrade/fleet_buy được debit lớn; các nguồn khác giữ giới hạn 1,5 triệu. |
| `content/v2/economy.json:87` | defaultDebit=1.500.000; kinds chỉ gồm house_buy, front_buy, shop_upgrade, fleet_buy và front_refund. Không có dòng cho nội thất hoặc mua chung vượt giới hạn mặc định. |
| `server/src/game/quest3_store.js:44` | Bộ chọn loại v2 chỉ nhận đúng năm kind trên. `ledger()` từ chối debit mua chung 2 triệu bằng `bad_amount` tại dòng 47, trước SQL. |
| `server/src/game/economy.js:104` | Nguồn mua cũ là `economy_buy` qua `economy_${b.action}`. Đây không phải loại được G0b mở giới hạn lớn. |
| `server/src/game/economy.js:125` | API có sẵn `debitTx` cũng từ chối amount >1.500.000 tại dòng 126. Không thay đổi đường mua 6 món cũ. |

Đổi tên giao dịch nội thất thành `house_buy`, tự chia một món thành nhiều debit, tự ghi wallet_ledger hoặc nới giới hạn đều sẽ tự tạo/chuyển nghĩa hợp đồng. Step 0 cấm làm việc đó. Cần một gói G0 follow-up tuần tự: G0 chọn tên kind/giới hạn, ghi hợp đồng và nối API tương ứng, kèm kiểm thử flag-off và biên 2 triệu; G7 chỉ dùng hợp đồng sau khi gộp.

## Probe đã chạy

Lệnh: `node /work/evidence/g7/contract_probe.mjs /work/repo` — exit 0. Probe bật registry bằng `config.v2.enabled=true`, xác nhận singleton có push listeners, rồi gọi các API thật. q giả ném sentinel ở lần truy vấn đầu tiên, nên các kết quả “amount_validation_passed” chỉ chứng minh qua cổng amount; **không phải kiểm thử giao dịch CSDL**. Không SQL nào được thực thi, không ví hay tài khoản nào được tạo/đổi.

```text
ledger source=economy_buy amount=1500000: amount_validation_passed; sqlCalls=1
ledger source=economy_buy amount=2000000: bad_amount; sqlCalls=0
debitTx source=economy_buy amount=1500000: amount_validation_passed; sqlCalls=1
debitTx source=economy_buy amount=2000000: bad_amount; sqlCalls=0
ledger source=house_buy amount=12000000: amount_validation_passed; sqlCalls=1
ledger source=house_buy amount=45000000: amount_validation_passed; sqlCalls=1
PASS: 6 validation boundary probes; no SQL executed.
```

Hai giá nhà mua do probe gọi `housePrice(houses,id)`, lấy từ bảng G0. Kết thúc probe đã dừng registry, kiểm lại singleton không còn listeners. Bằng chứng: `contract_probe.mjs`, `contract_probe.txt`, `contract_probe.json` trong `/work/evidence/g7/`.

## Tóm tắt contracts_used.md

Đã đọc đầy đủ `docs/v2/CONTRACTS.md` và mọi tệp dưới `js/shared/v2/**`, cùng hai bảng houses/economy, registry/bus/push máy chủ, migration 220, registry client, phone declarations và harness. `/work/evidence/g7/input_audit.json` ghi SHA-256 của 33 tệp hợp đồng/mã liên quan. `/work/evidence/g7/contracts_used.md` liệt kê từng export/dòng bảng được dùng hoặc kiểm tra với file:line trên base.

| Nhóm hợp đồng | Kết quả |
|---|---|
| Flag máy chủ/client | Có: `register`/`parseBool`, `isV2Enabled`, `init`/`getV2Enabled`; không phải blocker. |
| Đồng hồ | Có: `vnDay` và `isDayPlayed`; migration 220 có `v2_day.played_s`. |
| Nhà và giá | Có đủ `ward_bed`, `room`, `apartment`, `townhouse`; `housePrice`, `houseDailyCost`, `livingFallback` đã tồn tại. |
| Nhà riêng N2/Q4 | `houses.homesExclusive=false`, `oldApartmentBoughtFree=true`; không dùng mô hình lot. Chưa viết test spy. |
| SoloStore | Có `get`/`set`/`tx`, `assertSoloStore` và harness memory store; không phải blocker. |
| Phone house | Có `V2_APPS` dòng `house`, module `js/phone/house.js`, owner G7, soloOk=true; không phải blocker. |
| Bus/push | Có `v2.home.changed` với accountId/homeId/revision. Không có event cook/sleep trong catalog; để TODO cho G10 khi triển khai, không tự đặt event. |
| Daily-cost provider | Chưa có registry provider trong các hợp đồng đã đọc; đề bài cho phép G10 gọi `chargeDay`, không phải stop-rule blocker. |
| Id validators | Có `validId` cho job/lot/so/npc/shop; không giả định có kind home/furniture. |
| Ledger nội thất | Thiếu policy/kind bao phủ món 2 triệu như mô tả ở trên. |

## D3 không được cấp

Kiểm tra trực tiếp `/work/attach/` chỉ thấy `gameplay-v2/` và `primer/`. `/work/attach/G7-in/D3/` không tồn tại; cả bảy đường dẫn dưới đây đều thiếu, được ghi riêng bằng exists=false trong `input_audit.json`:

```text
/work/attach/G7-in/D3/SPEC.md
/work/attach/G7-in/D3/data/furniture.json
/work/attach/G7-in/D3/data/layouts.json
/work/attach/G7-in/D3/data/props.json
/work/attach/G7-in/D3/data/materials.json
/work/attach/G7-in/D3/data/report.txt
/work/attach/G7-in/D3/SHA256SUMS
```

Không thể đọc SPEC §1–§4/§9–§11, xác thực SHA256SUMS, sinh 166 món, giữ part lists/token màu, lấy reserved cells/starter sets/camera, hay đo scene D3. BUILD_PLAN §0/#28 và primer cấm tái dựng input thiếu từ phỏng đoán; không tạo catalog hoặc renderer thay thế.

## Khác biệt và đề xuất

ID trong G0 là ward_bed/room/apartment/townhouse; ward/tro/canho/nhapho trong đề là tên cấp diễn giải. Khi triển khai phải dùng các row ID thật, không sửa dòng G0. Bảng room có guests=0; phải ưu tiên bảng G0 nếu D3 cung cấp số khác. Chưa thể đối chiếu D3 với GDD hoặc bảng G0 do thiếu toàn bộ D3.

**Proposals, not owner numbers:** đề bài G7 chọn miễn toàn bộ utilities ngày thiếu tiền; chỉ nhà active bị tính phí, nhà mua không active không mất phí; rời nhà thuê kết thúc hợp đồng thuê. G0 `livingFallback` hiện dùng tiền còn lại để trả một phần utilities (`js/shared/v2/own.js:239`), khác đề xuất miễn toàn bộ của G7. Đề bài G7 thắng cho API mới; không thay đổi G0 và chưa thực hiện chính sách nào trong lượt này. Không có quyết định bổ sung về hình học, furniture hay bộ đếm free days.

## Trạng thái các gate

Stop rule xảy ra trong Step 0, trước thứ tự tạo worktree/chạy baseline và trước bất kỳ mã triển khai nào. Vì vậy không tạo worktree `/work/base`, không khởi chạy hai full suite, không tạo các tệp test G7, không đo scene và không chạy waterbfs. Đây là các mục chưa chạy, không phải pass hoặc lỗi kế thừa.

| Yêu cầu | Kết quả của lượt này |
|---|---|
| Base failure lines cho homes_v2 / g7_rules / g7_solo / g7_scene | Không có: không viết test hoặc triển khai sau stop rule. Không đưa lỗi thiếu tệp thay cho bằng chứng đỏ. |
| Q4 rows trước/sau, lần hai 0 | Chưa triển khai migration 222/backfill; chưa có bằng chứng. |
| Never-negative walk / utilities waived | Chưa triển khai hoặc chạy; chưa có bảng walk. |
| Guests/access parity matrix, caps, erase, lot spy | Chưa triển khai hoặc chạy. |
| Scene calls/triangles T0–T3 / ROOM_BUDGETS / mục tiêu D3 75% | Chưa đo; thiếu nguồn D3 và không có renderer G7. |
| Generator chạy hai lần / furniture hash | Chưa có generator; thiếu đầu vào. |
| Client/server full suites: lỗi mới / kế thừa | Không có phép so suite; không kết luận pass. |
| G0 contracts và toàn bộ v2 tests | Chưa chạy; mã và bảng G0 giữ nguyên byte. |
| Flag-off | Mọi mã runtime, API, migration và test giữ nguyên byte so base; chỉ báo cáo được thêm. Không nhận đây là một lần chạy HTTP/server suite. |
| Diff allowlist | Chỉ `A docs/G7_REPORT.md`. |

Kiểm `git diff --name-status 3b062facb50b6b21630c3d9020e077809ac1cfa9` sau stage/commit phải cho:

```text
A	docs/G7_REPORT.md
```

Không sửa dependency, lockfile, .git*, symlink, asset hoặc tệp được bảo vệ. Không dùng mạng, Chromium, tác tử con, push hoặc deploy. Bằng chứng chỉ nằm trong `/work/evidence/g7/`, dưới trần 20 MB.

## Để lại cho gói tiếp / I1 / H1

- G0: bổ sung hợp đồng/kind debit nội thất hoặc mua chung bao phủ dải giá tới 2 triệu, nối ledger và kiểm flag-off; không giao phần sửa G0 cho G7.
- Điều phối: cấp đủ D3 tại đường dẫn được chỉ định kèm SHA256SUMS, rồi chạy lại G7 trên base đã gộp G0 follow-up.
- G7 lần kế: toàn bộ items 1–5 và acceptance, gồm Q4, luật thuần, furniture generator, authority/solo, scene/UI và so hai full suite.
- I1/H1: kiểm GPU thật theo ROOM_BUDGETS; nhập D3 icons; ảnh album cho frames từ G16/G17; G10 gọi daily-cost hook; G21 gọi backfillLegacyApartments. Chưa có hook G7 được xuất trong lượt này.

STATUS: NO-GO: missing contract furniture/generic purchase debit covering 2,000,000 VND
