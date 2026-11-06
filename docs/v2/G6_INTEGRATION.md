G6f — bàn giao tích hợp, 06/11/2026.

Chưa có runtime G6f trong bản bàn giao này. Semantic preflight trên base `0dca080535a822e5f245014b45896a241f271d02` không đạt hợp đồng nhóm đêm. SPEC §Implementation.1 và APPROACH_G6 §8.1 yêu cầu NO-GO khi hợp đồng upstream khác; các mục dưới là yêu cầu nối sau khi upstream sửa, không phải API đã triển khai.

G2 hiện lấy toàn bộ `fisherPlugin.roles` khi tạo nhóm (`server/src/game/jobs4/groups.js:47`). Danh sách gồm `ngu_dan` và bốn vai `keo_luoi_*` (`js/shared/v2/jobs/service/fishing.js:11`). `join` chỉ kiểm thành viên của danh sách này (`groups.js:70`); thử PGlite thật cho phép người thứ năm nhận `ngu_dan`, rồi `start` mới thất bại `invalid_pullers`. Hai policy hook được G2 nhận là `offerContext` và `accept` (`server/src/game/jobs4/index.js:14`); chúng không chạy ở create/join. Không có hook chọn tập vai theo rank/mode hoặc kiểm sức chứa ở bước join.

Với policy offer hợp lệ cấp `now`, weather, `groupTask:'night_net'`, `pullers:4`, nhóm 1–3 người vẫn nhận task đánh dấu cả bốn slot `npc:false` (`fishing.js:158`). G2 xác định NPC riêng trong group.roles sau khi đã tạo các task (`groups.js:122`), nhưng không truyền roster vào bộ tạo task. Solo còn gắn `npc:true` cho chính `keo_luoi_1` trong offer.npcRoles vì dùng `roles.slice(1)` (`js/v2/solo/jobs4.js:89`), trái với task.slots. Cần chủ sở hữu G2/G6e thống nhất vai hợp lệ theo mode/rank, giới hạn 2–4 slot đêm, roster thực/NPC và metadata solo trước khi chạy lại G6f. Không sửa các tệp đó trong lượt này.

| Port / chủ sở hữu | Yêu cầu nối sau khi gỡ chặn | Trạng thái |
|---|---|---|
| I1 → G2 plugins | Truyền đúng sáu plugin gốc: photo, guide, mechanic, market, fishing, musician; giữ G0/G2 là nơi settle/pay/XP duy nhất. | Chưa tạo servicePlugins index. |
| I1 → G2 authority/policies | Merge serviceCtx `{soUnlocked}` từ server. Offer cấp epoch/position/weather có thẩm quyền; G2 giữ gameHour/role/groupId. Phải giải quyết roster/capacity upstream trước. | Chưa nối. |
| G16 → soProvider | Provider server thay fallback. Fallback chỉ unlock `cong_trinh` có unlock.how=place, near được map landmark và passport_stamps của đúng account; chuyển ID chuẩn `so.cong_trinh.*`. Không mở mọi story. | Chưa triển khai provider. |
| G6f → G16 onCatches | Trong catch transaction gọi port `(q,accountId,[{speciesId,soId,weightG}])`; I1 chuyển sang `so.confirm(accountId,soId,{kind:'catch',weightG},q)`. Nếu G16 trả notification sau commit, I1 gói thành closure một lần và chỉ gọi sau outer commit. G16 là emitter Sổ duy nhất. | Chưa triển khai recorder/closure. |
| G2 bus → G6f | Chỉ enabled mới subscribe v2.shift.done thật; tra account_id + public task_id từ shiftId, kiểm done/valid/non-AFK/final quality. Khóa account → task → catches; callback lỗi phải rollback catches để state đọc sau sửa. | Chưa có subscriber hoặc route state. |
| Migration 239 | Chỉ tạo v2_fish_catch, FK cascade, PK(task_id,idx), index(account_id,species_id,weight_g DESC), ENABLE RLS; kiểm public/game runner, rerun, cascade. | Không tạo migration; cần kiểm lại namespace khi chạy tiếp. |
| G17b → fishCatches | Nguồn khối lượng `{accountId,weightG,atMs}` với accountIds được caller có thẩm quyền cấp; khoảng `[fromMs,toMs)`, integer grams, timestamp finished_at. | Chưa có API, không dùng inventory làm nguồn thay thế. |
| G20 → solo | Delegate createSoloJobs4 thật; pending money dùng `v2.jobs4.pendingWallet` do G2/G20 sở hữu. Chỉ fish records ở `v2.service.fishRecords`; persistence do G20. | Chưa có adapter; không tạo ví khác. |
| G14 / D5 → client | createV2Kit thật và createServiceFrame đã có; cần chứng minh sáu mount với kit thật. Dispatcher guard enabled/hobby trước DOM/camera/listeners. | Chưa tạo dispatcher hoặc smoke. |
| G23 → I1 → client | stationPoints / `hp3d:v2:station` chọn nghề rồi gọi mountServiceJob sau guard và offer/accept của authority. | Chưa nối; event local không phải bằng chứng trả lương. |
| G8/G9, G11, G15 | Venue/shop/boat thuộc G8/G9; dịch vụ người chơi G11; modifier sự kiện G15 phải đi qua G0/G2 qua I1. | Chưa nối, không tự tính premium hoặc thưởng. |
| G21 / Pages / I1 | G21 xử lý nghỉ jobs3; I1 thêm feature row và Pages assets wiring có cờ. Giữ hobby sale cap legacy theo mặc định owner. | Chưa nối; không thay registry/main/manifest/legacy. |
| Camera/text/SFX/bowEye | Theo G6_SERVICE_CONTRACT_V1; I1 cấp prose gốc, capture clock, camera handle, asset/SFX; bowEye từ G5f loadBowEyeTexture của D7. | Chưa kiểm real kit/browser, không claim art/audio sản xuất. |

Sáu gap glyph đúng tên đều qua REQUIRES trên sprite hiện có: `d2-fish-ca-me-hoa`, `d2-fish-ca-troi`, `d2-fish-ca-chim-trang`, `d2-fish-ca-muong`, `d2-fish-ca-chach`, `d2-fish-ca-sac-ran`. Không chép/fetch sprite hay dùng glyph biển thay thế. Toàn bộ log mount → normalizeLog/replay, ba viewport, keyboard/touch/hold/mirror, grayscale/reduced motion, cleanup và budget vẫn chưa được kiểm ở G6f.

Trước khi nối production, chạy lại toàn bộ SPEC/COMMON trên base mới: REQUIRES và semantic gate, red overlay, online/solo cả sáu nghề và nhóm, recorder/state/migration, flag/static imports, full suites so tên test, waterbfs và một phiên boot/stage/diag dùng CDP. Không dùng provider/runner QA làm bằng chứng production. G6g tiếp tục sở hữu tour_photo; tài liệu này không cung cấp engine tour.

Bằng chứng hiện tại: `/work/evidence/g6f/preflight/groups.mjs`, `groups.json`, `groups.exit`, `source_hashes.json`, `anchors.txt`; báo cáo [G6f_REPORT.md](../G6f_REPORT.md). STATUS: NO-GO: hợp đồng vai/NPC nhóm night_net của upstream chưa tương thích.
