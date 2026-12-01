# KF1c — vật hiếm từ bằng chứng đã lưu

KF1c cung cấp producer cho đủ 30 ID `so.rare.*` của KF1a. G0c tự khám phá `server/src/game/v2/features/rare_items.js`; I1 chịu trách nhiệm gọi client ở boot, khi mở Sổ và sau khi nguồn solo commit. Gói này chưa gắn vào production boot/auth. Không cần KF1b hay I1 được phát hành để kiểm thử các port.

## Nguồn và quyền ghi

`content/v2/collectibles/rare_policy.json` giữ nguyên policy được chủ dự án duyệt ngày 06/11/2026. `RARE_ITEM_IDS`/`RARE_ITEM_SOURCES` là nguồn ID duy nhất. `rareStorySources` sinh final quest/acknowledgement từ `convertSide`; fixture kiểm tra lại với content đã commit. `rareItemsForEvidence` chỉ trả `{eligibleIds, provenance}` được đóng băng, không đọc I/O, lấy giờ, phát bus hay sửa tiến độ.

| Nguồn | Bằng chứng đủ điều kiện |
| --- | --- |
| 24 side story | Final quest đúng nguồn/cùng account/cycle `once`, trạng thái `claimed`, pinned definition có đúng item effect ở acknowledgement cuối. Bản văn cũ vẫn hợp lệ nếu hợp đồng nguồn/reward đúng; `choices.v2Effects` giữ nguyên. |
| 4 nghề | Ca `done`, `valid=true` đầu tiên của đúng `giao_hang`, `hoa_tieu`, `lai_cau`, `tho_han`. Wage 0 vẫn được. |
| `so.rare.r20_qua_cau_long_ga` | Ca cá nhân hợp lệ của một trong 7 nghề `cho_phien.jobModifiers`, có `finishedAt` trong `[startedAt, endedAt)`. Không thêm điều kiện khu vực. |
| `so.rare.r27_ban_do_ve_tay` | Đủ các progress key phân biệt của catalog page `landmarks`, zone `K1`, counting và không waiting; chỉ nhận `confirmed`. Không đọc phần trăm page rare. |

Online đọc lịch sử occurrence G15; NULL `started_at` không đủ bằng chứng. Nếu NULL `ended_at`, kết thúc lịch định sẵn được tính bằng `game_day/end_hour` và clock dùng chung. Solo dựng lại lịch của ngày hoàn tất từng ca, không dùng ngày sync. `r18_khung_dieu_tre` vẫn thuộc `s_n63_ha`.

## Online và G0c

`register(app,ctx)` chỉ dùng `ctx.enabled === true` và `ctx.bus` đã được G0c giải quyết. Khi tắt, nó không chạm app, route, content, listener hoặc timer. Service được cung cấp bằng `app.provide('rareItems', service)`; G16 được tìm lười qua `app.get('so')`.

`GET /v1/rare_items/sync` dùng access token do auth hiện hành xác minh, kiểm tra tuổi/trạng thái account và `quest3Authority.context` khi có, áp limiter theo API policy G16. Không có body cấp thưởng hoặc endpoint POST. Thành công trả:

```js
{ok: true, receipts: [{
  entryId, receiptId, sourceKind, sourceId, reference, foundAt, soPending
}]}
```

`foundAt` là UTC milliseconds lúc producer ghi nhận lần đầu. `receiptId` online là SHA-256 opaque của account + NUL + entry, không dùng làm credential. Reference lưu tối thiểu final quest/cycle, task, occurrence hoặc landmark page/zone. Timestamp và provenance bất biến.

`createRareItems({db,bus,catalog,sides,tables,getSo,eligibility,now,warn})` cung cấp `reconcile(accountId)`, `start()`, `whenIdle()`, `stop()`. Chỉ nhận wake-up `v2.story.progress`, `v2.shift.done` và `v2.so.confirmed` thuộc landmarks; đọc lại bản ghi đã commit. Không dùng `v2.rare.found` làm quyền cấp.

G16 landmark rows được đọc ngoài transaction producer. Trong một transaction, producer khóa accounts trước, kiểm tra lại active/age, đọc tối đa 30 ứng viên qua truy vấn account/source có index và LIMIT, insert receipt duy nhất, gọi `so.confirm(accountId, entryId, collectibleProof(entryId,{lane:'server'}), q)`, rồi xóa pending. Sau COMMIT chạy toàn bộ G16 `afterCommit` trước mọi fact rare mới. Rollback loại cả hai. Khi chưa có G16, receipt pending được lưu; sync sau xác nhận tiếp nhưng không phát lại fact/timestamp. Event bị mất được khôi phục bằng boot/Sổ-open sync, không cần cursor. `stop()` bỏ listener và đợi các việc đã nhận.

Migration `242_rare_items.sql` sở hữu riêng bảng receipt, FK CASCADE, RLS public/game và cleanup tombstone cùng account lock. 241 dành KF1b; không đổi số migration.

## Các port client I1 cần cung cấp

```js
const service = startRareItems(game, {
  identity: () => ({mode: 'online', accountId, epoch}),
  onIdentityChange: fn => session.subscribe(fn), // trả hàm unsubscribe
  signal: session.signal,                     // AbortSignal, tùy chọn
  request,                                   // authenticated request hiện hành
  g16: () => activeG16Port,
});
await service.ready;                           // sync tại boot
await service.sync();                          // mở Sổ / nguồn vừa commit
service.dispose(); await service.whenIdle();  // teardown / logout
```

`identity()` trả `{mode:'online'|'solo',accountId:string,epoch?:string|number}` của phiên hiện hành. `epoch` phải thay đổi khi logout/login lại cùng account. Service chụp các giá trị scalar, hỗ trợ cả object identity bị sửa tại chỗ. I1 báo thay đổi qua subscription hoặc abort signal, dispose service cũ và tạo lại với providers đúng phiên. Service abort công việc cũ, bỏ phản hồi/refresh cũ, không có vòng polling hay chuyển online sang solo.

`request(path,options)` là port auth do I1 sở hữu. KF1c gọi `request('/v1/rare_items/sync',{method:'GET',signal})`; port gắn token theo phiên và trả JSON DTO đã parse, không trả `Response` hay bọc `data`. Ví dụ adapter cho transport đang trả `Response`:

```js
async function request(path, options) {
  const response = await authenticatedRequest(path, options);
  if (!response.ok) return {ok: false, error: 'unavailable'};
  return response.json();
}
```

Không đọc token từ DOM, localStorage hay các trường nội bộ của network. Transport phải giữ binding identity và tôn trọng signal. Lỗi auth/mạng chỉ trả unavailable; lần mở Sổ tiếp theo được sync lại. I1 gọi `sync()` sau khi response/transaction nguồn hoàn tất, không gọi trong transaction nguồn.

## Solo: cùng G20, G18 thực và backend G16 đang hoạt động

`createRareStoryStorage({store,accountId,isCurrent})` là Storage facade hẹp cho **chính instance** `createQuest3Solo` mà game sử dụng. Chỉ nhận `getItem/setItem` với `hp3d.quest3.v1`, lưu nguyên serialized string trong logical key G20 `v2.kf1c.storyStorage`, nhánh `accounts[accountId]`. Không giải mã/chép checksum hay reducer G18. Không nhập save global/mark online của account khác.

Ví dụ composition đã được kiểm thử bằng providers thực; `tables/sides/catalog` là parsed content đã commit do I1 tải trước:

```js
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createQuest3Solo} from '../../js/quest3_solo.js';
import {createSoloOrigin} from '../../js/v2/solo/origin.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createRareStoryStorage} from '../../js/v2/solo/rare_items.js';
import {startRareItems} from '../../js/v2/rare_items.js';

const owner = {mode: 'solo', accountId: 'solo', epoch: sessionEpoch};
const isCurrent = () => identity().mode === owner.mode &&
  identity().accountId === owner.accountId && identity().epoch === owner.epoch;
const store = createLocalSoloStore({storage: persistentStorage});
const storyStorage = createRareStoryStorage({store,accountId:owner.accountId,isCurrent});
const quest = createQuest3Solo({storage:storyStorage,now});
const origin = createSoloOrigin({getState:()=>quest.state,save:quest.save,tables,now});
quest.useV2(origin);
const backend = createSoloSo({store,accountId:owner.accountId,catalog,now});
const activeG16Port = {
  store, accountId: owner.accountId, backend, ready: Promise.resolve(),
  state: () => backend.state(),
  refresh: () => refreshActiveSoView(),
};
const rare = startRareItems(game, {
  identity, signal: sessionSignal, onIdentityChange,
  g16: activeG16Port,
  solo: {store,tables,sides,catalog,now,story:{storage:storyStorage,reader:quest}},
});
await rare.ready;
// Khi quest.claimQuest / jobs.finish trả về save đã commit:
await rare.sync();
```

Trong integration có `startSo`, **tái sử dụng** `startSo(game)` và backend active của nó thay vì tạo Sổ thứ hai: I1 đặt cùng `store` vào `game.soOptions.store` trước khi tạo G16. Port ổn định có `get backend(){return soService.backend}`, `ready:soService.ready`, `state:()=>soService.backend.state()` và `refresh:()=>soService.refresh()`. `state()` phải trả DTO backend `{ok:true,data:{entries,...}}`, không dùng getter UI `soService.state` làm hàm. `store` và `accountId` phải khớp chính xác; `ready` nhận Promise hoặc `true` (false/chưa resolve là chưa sẵn sàng). Khi G16 sẵn sàng, I1 gọi sync theo readiness notification hoặc lần mở Sổ tiếp theo.

`createSoloRareItems` cũng nhận `story`/`g16` dưới dạng getter trả port hiện hành, cùng `signal/isCurrent`. Story port gồm đúng facade và real reader có `.state/.exportSave()`; thiếu hoặc khác account/store báo nguồn story unavailable. Producer dùng real `createQuest3Solo` để decode lại string đã commit rồi đối chiếu real active reader, nên continuation `memoryOnly` không đủ bằng chứng.

Receipt solo ở `v2.kf1c.rareItems/accounts[accountId]`. Producer và `backend.confirm` dùng một outer `store.tx` đồng bộ: gọi async confirm không await hoặc return trong tx, kiểm tra output staged thật ở `hp3d.v2.so.v1/accounts[accountId]/entries` rồi mới ghi receipt, sau commit mới await các promise. Không viết Sổ bằng tay. Sai account/backend, nested-tx thất bại hoặc không có output sẽ rollback. Kiểm tra persistence trước và sau outer commit; quota khiến G20 chuyển memory thì trả unavailable, không báo đã lưu. G16 thiếu/chưa sẵn sàng để lại pending và phục hồi ở sync sau; dispose hủy cả lần đọc state đang chờ. Solo không phát bus fact.

## Ranh giới phát hành

I1 còn phải gắn các port trên vào boot/auth thật, route Sổ-open và callback completion đã commit, quản lý identity/abort và dùng cùng G20/G18/G16 instance. Tests dùng các provider thực, không chứng minh production đã mount. Các reader/gate/bằng chứng còn thuộc G18/G2/G15 được giữ nguyên; KF1c chỉ tiêu thụ kết quả durable, không mở gate truyện hoặc sửa trạng thái effect.

G16 tiếp tục sở hữu Album, frame/reward và import Q7. Seen-only import không đủ R4, không tạo rare online. Giữ catalog 362 rows, 14 kite models, quota diều 18/overall 281, rare cap 30 và 10 hoa. 13 icon vật hiếm thiếu vẫn thuộc Design, dùng fallback G16 hiện có. Không thêm ảnh/art, inventory, ví, XP, cabinet hoặc phần thưởng ngoài G16.
