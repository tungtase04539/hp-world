# Kho và ví solo v2

Host chỉ gọi `await initSolo({storage, tables, now, registry})` sau khi đã chọn v2 và chế độ solo. Import không đọc browser globals. G0b chưa có hook khởi động feature solo; I1 nối lời gọi. `tables.economy` dùng validator G0; thiếu bảng thì init tải `content/v2/economy.json` tương đối với module. Lỗi tải/validation không ghi gì. Init cùng đối tượng storage trả cùng instance; `status().plan` giữ bản chạy thử trước khi apply.

`createLocalSoloStore({storage, key='hp3d.v2.solo.v1'})` trả `{get,set,tx,status}` đóng băng. Một document `{v:1,data:{}}`, khoá logic đặt theo `v2.<feature>.*`. `get`/`set` sao chép sâu, chỉ nhận dữ liệu JSON; thiếu khoá trả `undefined`. `tx(fn)` đồng bộ, có savepoint lồng nhau; throw/thenable rollback, outer tx chỉ ghi một lần khi có thay đổi. Get/outer tx đọc lại chuỗi raw, chỉ parse khi chuỗi đổi. `status()` có `persistent,key,bytes` UTF-8, `parses,lastError`. Storage bị chặn/quota chuyển sang bộ nhớ với dữ liệu hiện tại. Document hỏng được giữ lần đầu trong `hp3d.v2.solo.v1.bak`, bắt đầu kho rỗng.

Ví được lấy qua `registry.solo('wallet')`, trả `{store,wallet}`; không tạo ví riêng trong adapter. API:

```js
wallet.balance();
wallet.credit(key, amount, kind = 'solo_credit', opts = {});
wallet.debit(key, amount, kind = 'solo_debit', opts = {});
wallet.receipt(key);       // record hoặc null
wallet.history(limit=50); // mới nhất trước
wallet.pendingCredit();
```

Thành công: `{ok:true,key,kind,amount,balance,pendingCredit,replay}`. Thất bại: `{ok:false,code}`, không ghi receipt nên có thể thử lại cùng key. Key dài 1–128, không ký tự điều khiển; amount là số nguyên an toàn dương; kind theo `^[a-z][a-z0-9_]{0,47}$`. G10 dùng trực tiếp `{balance:wallet.balance,debit:wallet.debit}`; thiếu tiền không trừ một phần.

Giới hạn dùng `ledgerLimit(economy,kind)`, cap và tiền đầu lấy từ economy. Các kind `house_buy/front_buy/shop_upgrade/fleet_buy` chỉ debit; `front_refund` chỉ credit, cần `{ref:purchaseKey}` của front_buy, bằng đúng amount và mỗi ref một lần. `solo_life` dùng cho nước uống legacy. `solo_merge`, `legacy_fold`, `solo_pending` dành riêng cho migrate/bridge, không nhận qua API credit/debit công khai. Tiền vượt cap vào pending, tự bù khi debit tạo chỗ trống; tổng pending vượt miền số nguyên JSON an toàn lưu/trả dưới dạng chuỗi thập phân chính xác.

Mã lỗi ví: `invalid_key`, `invalid_amount`, `invalid_kind`, `over_limit`, `wrong_direction`, `refund_mismatch`, `insufficient_funds`. Receipt chứa `key,kind,amount,direction,at,balance,pendingCredit`, thêm `ref/clamped/inputs/recovered` khi cần. Giữ 1.000 receipt mới nhất và mọi receipt cũ có kind trong bảng G0 hoặc key `merge:`. Replay dùng receipt còn giữ; purchase/refund/merge không bị FIFO loại.

`runSoloMigrations({storage,store,tables,now,dryRun,steps})` gộp ba ví một lần theo GDD §16. Tiền đầu theo economy, phần trừ theo `LEGACY_WALLETS`; âm về 0, vượt cap giữ pending. Chạy thử trả inputs/from, result, logical changes và các storage keys dự kiến, không setItem. Receipt ở `v2.migrations.wallet.v1`; metadata cầu nối ở `v2.legacy`. Apply chỉ mirror quan sau khi document đã persist; không xoá legacy, không ghi quest/life. Quan có `v2w:{m,s}` giúp phục hồi khi mất document mà không cộng quest/life hai lần.

Gói khác thêm migration đồng bộ, không làm tác dụng ngoài ctx.store; ctx.storage chỉ đọc. Dry run chạy cùng step trong transaction rollback:

```js
const steps = [{id:'feature.v1', run(ctx) {
  ctx.store.set('v2.feature.state', {migrated:true});
  return {copied:true};
}}];
runSoloMigrations({storage,store,tables,dryRun:true,steps});
runSoloMigrations({storage,store,tables,steps});
```

Mỗi step có receipt `v2.migrations.<id>`; lần sau không chạy lại. Step throw/thenable rollback toàn đợt. Không gọi API bất đồng bộ hoặc ghi trực tiếp legacy trong step.

`createLegacyBridge({storage,store,wallet,now})` có `sync/readFunds/retire/status`. Quest/life chỉ fold phần tăng từ lastSeen, giảm/reset ghi ignoredDecrease. `bridge.retire('quest')` lưu việc dừng fold, để G18 chuyển sang `wallet.credit` trong cùng thay đổi (host truyền bridge từ init). Quan fold chênh lệch balance−m đúng một lần theo seq rồi mirror; chi quá ví ghi clamp. Cả metadata, receipt và tiền cùng store.tx. Pending G2 `v2.jobs4.pendingWallet` nhận số nguyên không âm hoặc `{amount}`; drain atomically sang ví, reset về `0` hoặc object giữ metadata với `amount:0`.

Init chỉ attach HUD/phone/shop/life khi store còn persistent và merge đã persist. Nếu không, adapter v2 dùng ví trong bộ nhớ, legacy giữ hành vi cũ. Không có timer, listener hay feature import nào được thêm vào đường flag-off.
