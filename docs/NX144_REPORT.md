# NX144 / NXVe — Mua một đơn vị quà, tặng đúng một lần

Base trong hộp: `394277a5b3dd1b8716084a254ca27e5c1ce08af0` (snapshot noibo; task tham chiếu upstream `be619be7265ce107524cb4ee895279c330269e7e`). Không có lịch sử upstream trong Git của hộp; không tự dựng các dòng `NOIBO_MERGED NXVa` / `NOIBO_MERGED NXVc`. Các REQUIRES nguồn được kiểm trực tiếp trên base bằng audit đính kèm. Chỉ sửa hai tệp production, test NX144 và báo cáo này.

SHA mã/test cuối: `52d6e6892cdc43930099f7d7b7259490ecb049c0`. Chuỗi commit: RED `6c63c7d46bf71fe9d75e0e6e3c96854cca4164b8`, implementation `c0745a622836fa12fd28ff2127db57a6db8e4dd9`, hardening `a7f0cda`, chặn cart khi presence room rỗng `52d6e68`. Bằng chứng tại `/work/evidence/nx144/`; `commands.json` ghi nguyên lệnh/exit/log, `input-sha256-final.txt` ghi SHA256 primer, selector, checker nghiệm thu, task và các input NX144. `input-verification-final.log` xác nhận chúng còn khớp.

Đã ghi RED trước implementation: commit `6c63c7d`, `server/test/nx144_gift.test.js`, route xác thực `POST /v1/npc/gift`, có receipt sở hữu và debit thật, nhận `503 {"error":"GIFT_UNAVAILABLE"}` thay vì 200/+6. Không phải lỗi import. Log: `/work/evidence/nx144/red-base-route.log`; hash test và nguồn: `red-source-sha256.txt`. GREEN A1: `green-a1-route.log`, 200/+6, một consumption. Test end-to-end riêng tự gọi mode mua, rồi give không thêm trường; không dùng helper tạo consumption.

## Bàn giao solo NX146

Giữ URL `/v1/npc/gift`, Bearer auth và giới hạn body/rate cũ. Không có route mới, UI, boot hay thay đổi client/solo.

```json
{"mode":"buy","shopId":"lot.k3.chosat_001","itemId":"gift.hoa_cuc","requestId":"00000000-0000-4000-8000-000000000001"}
```

`shopId` ví dụ phải được thay bằng ID shop đang tồn tại, mở trong `v2_shop4_holders`, loại bán hợp lệ và presence đúng. Quà `gift.hoa_cuc` giá catalog 40.000, tag `hoa_cuc`; fixture thật dùng NPC `npc.n01_linh`, nhận +6. Test lấy giá/type từ catalog thay vì hardcode công thức giá. Fixture cùng NPC: neutral `gift.anh_in` / tag `anh_in`, 30.000, `chup_anh`, +1; disliked `gift.mui_qua_nong` / tag `mui_qua_nong`, 20.000, `tap_hoa`, +0 và không hoàn tiền. UUID give phải khác UUID buy; cùng request ID sẽ xung đột intent.

Mua trả JSON bất biến, `purchaseId` chính là UUID request chuẩn hóa chữ thường:

```json
{"ok":true,"schema":"npc-gift-purchase/1","purchaseId":"00000000-0000-4000-8000-000000000001","itemId":"gift.hoa_cuc","tag":"hoa_cuc","shopId":"lot.k3.chosat_001","shopType":"sap_cho","price":40000,"ledgerKey":"npc_gift_buy:<account-uuid>:00000000-0000-4000-8000-000000000001"}
```

Không cấp điểm/slot khi mua. Tặng giữ nguyên shape cũ:

```json
{"npcId":"npc.n01_linh","itemId":"gift.hoa_cuc","requestId":"00000000-0000-0000-0000-000000000001"}
```

Có thể thêm `purchaseId` để chọn đúng đơn vị, hoặc `mode:"give"`. Nếu không chọn, SQL lấy đơn vị chưa tiêu thụ cũ nhất của đúng account/item theo `(created_at,request_id)`, `LIMIT 1`; anti-join consumption trong SQL. Không scan toàn bộ túi bằng JavaScript. Reply give có `ok,npcId,itemId,purchaseId,gained,points,level,unlocks`.

Từ chối trường lạ và mọi giá/tag/điểm/account/vendor/time/room/position do client gửi. Mode buy chỉ có bốn trường ở trên, không nhận purchaseId từ client. ID NPC phải là canonical NPC80, item phải có trong NX97. Legacy item không thuộc catalog tiếp tục nhận `GIFT_UNAVAILABLE` với receipt từ chối gắn request. Receipt cũ không được đổi nghĩa.

Receipt identity dùng bảng G12 `v2_npc_rel_receipts`, PK `(account_id,request_id)`; không thêm inventory table. SHA256 trên UTF-8 JSON array:

* Buy: `["npc-gift/1:buy","buy",shopId,itemId,lower(requestId)]` — purchaseId nằm trong fingerprint, không dùng tuple talk/trusted.
* Give cũ không mode/purchaseId: `["gift",npcId,itemId,null,null]`, giữ nguyên byte.
* Give có trường mới: `["npc-gift/1:give","give",npcId,itemId,lower(purchaseId) hoặc null]`.

Talk/trusted giữ nguyên hàm fingerprint cũ. Đổi intent của request đã tồn tại trả `INTENT_CONFLICT`. Replay trả đúng JSON đã commit trước khi gọi authority/catalog hoặc kiểm proximity/slot hiện tại. Request mới là command mới; tặng lại cùng NPC/ngày bị từ chối, không giả thành một lần tăng điểm mới.

Nguồn debit là `ledger(q,accountId,"npc_gift_buy:"+lower(accountId)+":"+lower(requestId),"npc_gift_buy",-price,"none","expense")`. Mua kiểm `ledgerLimit` cùng `economy.ledger.defaultDebit` hiện hữu; không sửa cap. Đây là money sink: không trả shop owner, không đổi till/stock hay chạy shop income simulation. Debit, aggregate và receipt cùng commit/rollback.

Give đối chiếu receipt purchase schema/version, fingerprint, account, item/tag/shopType/price và ledger key; debit gốc phải thuộc account, source `npc_gift_buy`, amount `-price`. Không chỉ tin itemId. Consumption là give receipt thành công với `completion_key="gift_item:"+purchaseId`, dựa UNIQUE `(account_id,completion_key)`. Không UPDATE result mua.

Slot là một lần cho mỗi NPC mỗi ngày lịch Việt Nam `vnDay`, không phải ngày game hay nửa đêm UTC. Kiểm ORIGINAL `giftDays` trước reducer: slot cũ → `ok:false GIFT_SLOT_USED`, completion key NULL, không đổi quan hệ/unit/debit. Lần đầu disliked vẫn tiêu thụ unit và slot, +0, không hoàn tiền; reducer cũng dùng reason `GIFT_SLOT_USED` cho ca này nên không từ chối theo reason đơn thuần. Liked +6, neutral +1 dùng trực tiếp `applyRelEvent` với `giftTag` từ catalog và `gameTime/vnDay`. Giữ talkDays, purchaseDays, completions và flags G12.

Authority active session/canPlay/age/position được resolve ngoài db.tx. Sau đó khóa account trước, kiểm account active và age khớp; kiểm allowance live của authority và playtime ngày VN đã lưu (mặc định hiện hữu 3.600 giây cho 16–17). Thời điểm server được lấy phần nguyên mili giây theo yêu cầu `counterPositionOk` (clock độ phân giải cao có thể có phần lẻ); snapshot quá 2.500ms/qua ngày VN bị từ chối. Shop đọc lại dưới `FOR UPDATE`: fixed shop cần presence chưa hết hạn join `game.interior_presence`/`game.interior_rooms`, location đúng `shop4:<shopId>`; cart dùng accepted world position và holder.data.position trong 6m, không ở interior/home. Không suy đoán cửa khi thiếu geometry. Give không dùng stale world position khi đang ở interior/home; proximity 4m theo schedule hiện tại/2s trước, wet shelter chỉ khi policy mưa tương ứng hoạt động. NPC ngủ/xa bị từ chối.

Các code mới chưa có mapping status trong API cũ đi HTTP 503 nhưng giữ `body.error` chính xác: `INSUFFICIENT_FUNDS`, `GIFT_SLOT_USED`, `GIFT_NOT_OWNED`, `GIFT_PURCHASE_INVALID`, `GIFT_SHOP_CLOSED`, `GIFT_SHOP_TYPE`, `GIFT_SHOP_TOO_FAR`, `GIFT_PRICE_LIMIT`, `GIFT_LEDGER_CONFLICT`. Các code cũ giữ mapping 400/403/409/503. SQL error thoát transaction, route trả `service_unavailable`; chỉ catch RangeError assertion ledger được biết, không có SQLSTATE/severity.

NX146 phải đặt wallet/G12 receipts/state trong cùng transaction của store hiện hữu, giữ cùng fingerprint/schema/slot/consume identity. Không cần sửa tệp twin trong NX144. Catalog fixture test: repo `content/v2/gifts.json`, `shops.json`, NPC80 chuyển đổi thật; lịch đứng tại chỗ inline cho test transaction, test geometry riêng dùng anchors/paths/schedule tác giả. Không phụ thuộc `/work/attach` sau merge.

## Kiểm tra

* `timeout 60s node /work/attach/NX144-in/audit.mjs --mode manifest`: PASS, `manifest.log`.
* `timeout 60s node tools/v2/check_gifts.mjs`: PASS, 80 profiles / 144 items / 0 errors, `check-gifts.log`.
* Contract audit trên base và Provides trên mã cuối: PASS; `contracts.log` (19 REQUIRES nguồn, 5 Provides). Lịch sử upstream không có trong snapshot nên hai REQUIRES_LOG chưa chứng minh được.
* Run selector đầu phát hiện lỗi mới G12 với server clock phần lẻ (`g12-fresh-debug.log`, INVALID_TIME thay GIFT_UNAVAILABLE). Đã sửa tại nhánh quà bằng phần nguyên mili giây; chính test cũ nguyên byte chạy lại PASS (`g12-fresh-fixed.log`). `range-hardening.log`: 2/2 negative cases PASS, RangeError lạ/SQLSTATE không bị biến thành receipt từ chối.
* Selector chính thức: `full=false`, 237/1321 file; `selection.json`, `selection-info.log`, `selection-audit.log`. Lệnh bắt buộc `timeout 1800s node /work/attach/primer/test_select.mjs --base 394277a5b3dd1b8716084a254ca27e5c1ce08af0 --run --no-cache` thoát 124 đúng 1.800 giây; `selected-final.log`. Không có assertion lỗi được ghi trong lượt này; bốn nhóm ngoài server hoàn tất 489 pass / 0 fail / 12 skip cũ, rồi nhóm server bị ngắt tại `channels.test.js`. Process bị ngắt chưa in dòng tổng TEST_SELECT; không coi lệnh này đạt.
* Kiểm bổ sung đã hoàn tất đủ 180 file server được selector chọn, chia bốn batch 45 file chạy nối tiếp qua chính `runTests` của primer, concurrency=1, timeout 1.800 giây/batch. Harness `run_selected_batch.mjs` kiểm `full===false` và membership, ghi SHA mã/test cùng danh sách file vào `selected-batch-N.json`. Batch 0 thoát 0, 222 pass / 0 fail / 2 skip; batch 1 thoát 1, 210 pass / 1 fail / 0 skip; batch 2 thoát 1, 463 pass / 2 fail / 4 skip; batch 3 thoát 0, 286 pass / 0 fail / 6 skip. Cộng bốn nhóm ngoài server đã hoàn tất: 1.670 pass / 3 fail / 24 skip, đủ 237 file, không đếm trùng phần server của lượt timeout. Các batch khởi động trên hash trước bản chặn cart `52d6e68`, không coi chúng là một lượt trọn vẹn trên mã cuối. `batch-progress.json`, `selected-summary.json` giữ metadata và tổng hợp.
* Lỗi duy nhất của batch 1: `server/test/i1g_harness.test.js:48` không có action `catalog` trong smoke 2 giây. Test đã qua reconciliation, zero serverErrors, actor auth/count, cleanup và discovery trước assertion này. Chạy riêng đúng test: BASE 1/1 và mã cuối 1/1; chạy trọn tệp nguyên byte: BASE 5/5 và mã cuối 5/5, đều exit 0. Đối chứng dùng checkout thật của root BASE; metadata/hash ở `i1g-base-worktree.json`, log `i1g-{base,candidate}-{single,file}.log`. Không gọi lỗi có sẵn vì BASE đạt; không xoá fail của batch bằng rerun. Harness bắt đầu cửa sổ 2 giây trước 17 request discovery; nếu chúng dùng hết cửa sổ, vòng catalog không chạy. Validation quà lần đầu có thể góp vào thời gian discovery. Giữ đây là rủi ro batch chưa phân loại; không sửa test/harness ngoài allowlist. Phân tích và lệnh đầy đủ: `i1g-review.md`, `i1g-file-results.json`.
* Hai lỗi batch 2: NX90 replay claim nhận 403/not_eligible ở dòng 114, tái hiện cùng assertion/body trên BASE và candidate, đều exit 1 (`nx90-comparison.json`, `nx90-{base,candidate}-single.log`) nên xác nhận có sẵn. NX11 wrapper có child `world_v2_http.test.js:118` đếm street-end 2 thay 1; chạy lại nguyên tệp wrapper trên BASE và mã cuối đều exit 0, không gọi lỗi có sẵn và giữ rủi ro batch chưa phân loại (`nx11-file-results.json`, `nx11-{base,candidate}-file.log`). Không sửa các test/producer đó.
* Tự rà soát A2 phát hiện schema room cho phép location rỗng: helper coi chuỗi rỗng là ngoài phòng. Thêm hồi quy route cart trước khi sửa (`cart-presence-red.log`, sai 200 thay 503), rồi chặn mọi joined presence còn hạn cho cart (`cart-presence-green.log`, PASS 1/1, exact code/zero debit). Commit `52d6e68` chỉ đổi điều kiện gift và thêm test. Lượt owned cuối trên `52d6e68` đạt 48/48, không fail/skip/cancel/todo; `owned-48-final.log`, `owned-48-result.json`. Selector mới `selection-52d6e68.json` giữ full=false và cùng 237 tệp; audit/contract/catalog sau sửa đều PASS.
* Lệnh selector bắt buộc được chạy lại sau khi tất cả batch đã đóng, trên mã cuối `52d6e68`, không chồng test server khác: bắt đầu 14:35:48 UTC, kết thúc 15:05:48 UTC ngày 11/11/2026, exit 124 ở giới hạn 1.800 giây, đang kiểm `server/test/channels.test.js`. `selected-52d6e68.log`, `selected-52d6e68-result.json`, `selected-52d6e68-summary.json` lưu output, source hashes và số đếm. Bốn nhóm ngoài server hoàn tất 489 pass / 0 fail / 12 skip; không có assertion lỗi mới được ghi trước khi ngắt. Không có dòng tổng TEST_SELECT từ process này, không coi lượt timeout là PASS. Không dùng các rerun đơn lẻ để xoá ba fail lịch sử.
* Owned test trước hardening: 44/44 PASS, 0 fail/skip/cancel/todo, `owned-final.log`. Vòng cuối có thêm clock phần lẻ và hai negative RangeError: 47/47 PASS, 0 fail/skip/cancel/todo, `owned-complete.log`. Vòng đầu giữ `owned-first.log`: 38/40, hai lỗi fixture lịch ngày VN và kỳ vọng façade stop đã sửa, không che log lịch sử.

Bằng chứng cap (`ledger-proof.log`, `owned-complete.log`): kiểm đầy đủ 190.001 số nguyên 10.000–200.000 nằm trong interval của ledger hiện hữu; gọi ledger SQL thật cho mọi giá catalog phân biệt và các biên 10.000/10.001/199.999/200.000, 21 debit tổng 1.427.000. Ledger thật nhận debit 1.500.000 và từ chối 1.500.001 với RangeError `bad_amount`, ví không đổi sau từ chối. Đây là chứng minh interval cộng kiểm DB các biên/giá tác giả, không tuyên bố đã ghi 190.001 dòng SQL. Economy/cap giữ nguyên byte base.

Dòng TEST_SELECT nguyên văn từ kiểm bổ sung đã hoàn tất:

```text
TEST_SELECT pass=222 fail=0 files=45 ms=1335965 skip=2
TEST_SELECT pass=210 fail=1 files=45 ms=1450585
TEST_SELECT pass=463 fail=2 files=45 ms=1629772 skip=4
TEST_SELECT pass=286 fail=0 files=45 ms=1582052 skip=6
```

Dòng mở đầu nguyên văn của selector trên mã cuối:

```text
TEST_SELECT_INFO base=394277a5b3dd1b8716084a254ca27e5c1ce08af0 changed=4 selected=237/1321 full=no graph_ms=7889 parsed=4160 reparsed=4160
```

`manifest-final.log`, `contracts-final.log`, `check-gifts-final.log`, `selection-final-audit.log` đều exit 0. `scope-final.log` kiểm allowlist và `scanBrandText` trên cả bốn file thay đổi sau khi chốt báo cáo: PASS, 0 hit. `diff-allowlist.json` lưu đường dẫn/hash bốn file thường; `unchanged-contracts.json` và `unchanged-verification-final.log` xác nhận 17 tệp API/ledger/economy/migration/shared/content liên quan nguyên byte base. `preserved-paths-final.json` chứng minh toàn bộ khối talk/trusted cùng hash cũ nguyên byte, và bảy tệp API/ledger/completion/test đối chứng giữ nguyên. `git diff --check` đạt. Test ngoài allowlist không sửa. Tự rà soát từng A1–A4/Provides ở `/work/evidence/nx144/self_review.md` ghi riêng PASS và giới hạn kiểm chứng; checker nghiệm thu sau commit được lưu tại `accept-check-final.log` và `accept-check-final-result.json`.

PGlite kiểm durable restart, transaction rollback và concurrent requests/service instances nhưng không chứng nhận concurrency/row locking của PostgreSQL nhiều connection. Không chạy browser/GPU, không thay rendering: diag/tour N/A. Không tải/cài dependencies, không push/deploy/public flags, không sửa asset/migration/shared reducers/economy/Activities/Board API v1/fishing-kite.

Giữ PARTIAL vì lệnh tập chọn bắt buộc timeout, snapshot thiếu lịch sử upstream và hai assertion I1g/NX11 chỉ thấy trong batch chưa được phân loại chắc chắn. Không có lỗi chức năng NX144 trong 48 test sở hữu trên mã cuối; các batch kiểm bổ sung được ghi riêng, không thay exit của lệnh bắt buộc.

STATUS: PARTIAL
