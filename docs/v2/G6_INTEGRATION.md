G6f tích hợp nghề dịch vụ — hợp đồng bàn giao I1, 06/11/2026.

Các module dưới đây đã được triển khai. Chúng cần được I1 cài vào production sau khi kiểm feature composition; không có import G6 mới trên đường boot mặc định. Smoke G6f tiêm module/port rõ ràng cho QA, không chứng minh wiring production. `tour_photo` vẫn thuộc G6g.

| Export / chủ sở hữu | Hợp đồng thực tế |
|---|---|
| `servicePlugins` — shared service/index.js | Mảng frozen đúng sáu đối tượng plugin gốc: nghe_si, chup_anh, huong_dan, sua_xe, ban_hang_cho, ngu_dan_song. Truyền vào G2 `createJobs4({plugins:servicePlugins,...})`; G2/G0 tiếp tục là nơi duy nhất tính/trả lương và XP. |
| `createServiceJobs4({db,soProvider,onCatches,now,repairBatchSize,log})` | Trả `{serviceCtx,recordCatches,syncCatches,fishRecords,fishCatches}`. Không tạo job engine thứ hai. `repairBatchSize` mặc định25, hợp lệ1–500. |
| `serviceCtx(q,accountId)` | Trả `{soUnlocked:[canonicalSoId,...]}` sorted/unique. Fallback chỉ công trình có unlock.how=place, near ánh xạ qua NEAR_LANDMARKS và passport_stamps đúng account; tra so_index để lấy ID chuẩn. Một dấu opera có thể mở cả ct01 và ct07 vì cùng địa điểm; không mở mọi story. `soProvider(q,id)` server có thể thay fallback, trả danh sách card nằm trong TOUR_ENTRIES. |
| `recordCatches(event)` | Nhận đúng payload sáu trường v2.shift.done thật. Chỉ fishing+valid, tra account_id và public task_id từ shiftId, không tra UUID nội bộ. Kiểm stored done/valid/final quality/result/active duration/non-AFK và task fishing trước rollCatches. Trả `{inserted,catches,skipped?}`; payload quality/amount không quyết định cá. |
| `syncCatches(accountId)` | Mỗi service state read đều gọi. Khóa account rồi task rồi catches; thứ tự finished_at/task_id, tối đa một batch; catch timestamp luôn finished_at. Trả processed/inserted/skipped/remaining/remainingAtLeast. remaining là số chưa sửa có giới hạn batch+1; remainingAtLeast=true nghĩa là cận dưới, cần đọc tiếp. Cursor trong RAM tránh một hàng malformed chặn các ca sau; restart bắt đầu lại từ phần chưa có catch. Callback lỗi rollback batch, đọc sau retry. |
| `fishRecords(q,accountId)` | Object speciesId→max integer grams, chỉ account được caller cho phép. |
| `fishCatches(q,{accountIds,fromMs,toMs})` — G17b | Trả đúng `[{accountId,weightG,atMs}]`; tất cả read có predicate accountIds, khoảng thời gian nửa mở [fromMs,toMs). Caller server phải cấp quyền danh sách accountIds; không có endpoint cho client truyền danh sách. |
| `register(app,opts={})` | Cờ đúng `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`, chỉ boolean true bật. Disabled trước mọi app/db/bus thao tác. Enabled provide jobs4Service, một subscriber v2.shift.done, GET /v1/jobs4/service/state, không timer. onStop gỡ listener và chờ pending writes. |
| GET state | Bearer/auth account active/current quest3Authority + playtime; u12/daily limit từ chối. Sửa catches trước khi đọc records/todayCatches/unlockedCardCount/repair; VN day từ G0. Không có upload catch/weight/quality. |
| Migration239 | Chỉ v2_fish_catch, PK(task_id,idx), FK accounts cascade, index(account_id,species_id,weight_g DESC), integer grams>=0, ENABLE RLS. Dùng runner forward-only hiện hành; game schema nhận guard FORCE RLS/server_only của runner. Không thêm inventory, wallet hoặc Sổ table. |
| `createSoloServiceJobs4({store,tables,now,rng,soUnlocked})` — G20 | Delegate G2 createSoloJobs4 thật, trả store/offers/accept/finish/state. G2 sở hữu v2.jobs4.pendingWallet và XP; không tạo ví/tiền khác. v2.service.fishRecords lưu records và task catch identities theo account; finish/state repair deterministic, replay không thêm cá. G20 sở hữu persistence, không localStorage ở đây. |
| `serviceMiniGames` / `mountServiceJob` — client | Map sáu jobId→mount gốc. Guard enabled rồi hobbyActive trước DOM/camera/listener/kit. Tạo kit G14 createV2Kit thật khi không cấp kit; ghép slot D5 vào MiniGameFrame thật, không giữ header/cancel mặc định trùng. Wrapper update gọi kit thật rồi giữ lại class g6 mà G14 repaint bỏ; scoped composition style mở rộng frame ra vùng mount và thu gọn timer/quality vào ô D5 ở màn dọc/ngang. Giữ nguyên model, chữ trạng thái và thanh chất lượng của G14. Không tự vẽ component/model/glyph khác. Trả mounted update/dispose/qaPlan của module gốc; lỗi guard là `{ok:false,code}`. |

I1 ghép `serviceCtx` trong G2 policy offerContext, là hook có thẩm quyền dùng cùng q của giao dịch. Ví dụ cho mỗi service job:

```js
const policies = Object.fromEntries(servicePlugins.map(plugin => [plugin.id, {
  offerContext: async (q, offer) => ({
    ...await service.serviceCtx(q, offer.account),
    now: offer.at,
    // weatherState/prose/groupTask do authority I1 cấp nếu nghề yêu cầu.
  }),
}]));
```

G2 merge context hook sau ctx authority, nhưng luôn giữ gameHour/role/groupId của host. Fishing cần position, epoch now và weather `{state,wind}` thật; photo Thợ cả cần night/rain eligibility ở offer. Guide `prose.get` lấy nguyên văn Sổ, không nhúng nội dung giả. Nếu I1 cài hook G16 hoặc modifier, phải giữ các hook khác của cùng nghề, không ghi đè policy của feature khác.

Đã sửa tối thiểu G2 groups để đọc optional `plugin.groupRoles`, kiểm subset/unique, chuẩn hóa shares trên tập vai đó, tính roster NPC trước issueTask và truyền `ctx.groupRoles` cho plugin đã khai báo tập vai. Fisher khai báo đúng keo_luoi_1..4; không thể create/join ngu_dan. Group task lấy số slot từ roster có thẩm quyền, kể cả policy pullers khác; 1–4 người thật có NPC lấp chỗ thiếu. Trường hợp gọi pure makeTask với groupTask nhưng không truyền roster vẫn giữ nghĩa implicit all-real từ G6e cũ; production G2 luôn truyền roster. Không thay settlement.

G2 solo gốc vẫn dùng roles.slice(1) cho npcRoles. Adapter G6f dựng view offers/state từ task.role và task.slots, loại đúng vai người chơi và chỉ liệt kê slot thật của task; không sửa G2 solo. Consumer G6 phải dùng adapter này. G2 chưa công bố cancel task API: mount cancel chỉ đóng UI và bỏ ca, ca accepted vẫn chiếm slot tới deadline G2 rồi expire khi offers/accept/finish xử lý. Reload giữ hành vi ấy, không thưởng ca bỏ. I1 phải thể hiện trạng thái này trung thực; không hứa hủy server tức thì.

Callback Sổ là port G16, không phải sự kiện client. Trong một catch transaction G6f await onCatches(q,accountId,[{speciesId,soId,weightG}]) chỉ với hàng INSERT...RETURNING mới. I1 gọi so.confirm(accountId,soId,{kind:'catch',weightG},q); gom các one-shot afterCommit mà G16 trả (hình thức result của G16 do I1 adapt) và trả một closure cho G6f. G6f giữ closure tới outer db.tx resolve, bỏ khi rollback/replay. Notification lỗi chỉ log sau commit, không rollback cá/lương. G16 vẫn là nơi duy nhất emit Sổ. Listener G6f tự catch rejection vì v2bus.emit không await listeners.

Migration221 giữ cột quality ở numeric(4,3), còn result.quality trong JSON giữ điểm cuối đầy đủ. Recorder dùng result.quality đã lưu cho rollCatches, đối chiếu cột SQL trong nửa đơn vị làm tròn0,0005; không đòi hai biểu diễn bằng tuyệt đối hoặc lấy điểm đã làm tròn để chọn catch band. Điểm sự kiện client/bus không thay thế hai trường persisted này.

| Port còn do I1/chủ feature nối | Việc còn cần |
|---|---|
| G23 stationPoints / hp3d:v2:station | Nhận station jobId, hỏi offer/accept G2, sau đó mountServiceJob. Event local không phải bằng chứng task/reward. Tháo listener khi rời station/đóng UI. |
| G8/G9 | Chủ venue/shop/fleet boat, ownership và passive; không nằm trong active minigame. Không tự tạo venue task cho musician vượt rankCap tho. |
| G11 | Dịch vụ ảnh/tour/repair giữa người chơi, premium khách thật theo G0/G2 qua G11; không dùng chất lượng/currency display của mount làm lệnh trả tiền. |
| G15 | streetEventsAt cho cho_phien/dem_nhac; I1 merge G0 eventModifiers vào settle context. Plugin không tự cộng tips hoặc premium. |
| G20 | Persist store qua adapter G20, bao gồm G2 pendingWallet và G6 catch identities; một lần consume pendingWallet bởi chủ ví. |
| G21 | Nghỉ jobs3 nghề tương ứng; G6f không sửa legacy job contracts/talent/hobby. Mặc định hobby bốn loài, cap12000/ngày giữ nguyên cả khi v2 bật. Cá nghề chỉ record, 12 loài mới price:null, không bán. |
| G14 / D5 / G5f | Cấp clock task-relative/captureToElapsedMs, camera enter/read/setPose/capture handle, prose gốc, scene/assets/SFX. bowEye là texture D7 qua G5f loadBowEyeTexture; không tạo decal thay. Camera/photo listener chỉ tồn tại trong mount. |
| Feature row / Pages | I1 đăng ký sau game/v2 bus binding, provide service rồi truyền plugins/policies vào G2; client import dispatcher chỉ trong branch enabled. I1 đóng gói content/v2 và assets/v2 đã sở hữu; G6f không sửa main/registry/manifest. |

Sáu symbol gap river đã kiểm đúng mapping/target: d2-fish-ca-me-hoa, d2-fish-ca-troi, d2-fish-ca-chim-trang, d2-fish-ca-muong, d2-fish-ca-chach, d2-fish-ca-sac-ran. Toàn bộ16 icon river resolve trong sprite hiện có; không copy/fetch sprite và không dùng glyph biển.

SFX, bow-eye plane và actor/prop ở stage có thể là placeholder theo hợp đồng a/c/d/e. Browser dùng UI thật và real G14 chỉ chứng minh cơ chế mount/cleanup/log/replay. CPU SwiftShader không chứng nhận hiệu năng GPU, scene sản xuất, server/G16 provider production hoặc Pages release. Các số catch frequency, weight tuning, period/weather, musician look và giá mới chưa có quyết định owner khác vẫn giữ proposal upstream; không tự chỉnh economy.

Xem báo cáo [G6f_REPORT.md](../G6f_REPORT.md) và /work/evidence/g6f/ cho lệnh, red/green, full-suite comparison và smoke thực tế.
