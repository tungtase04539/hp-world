# Điện thoại v2 trên G14 (I1d)

`js/v2/phone/kit.js` xuất `I1_PHONE_KIT_APPS` (chín ID ứng dụng và glyph D1 trong màn hình) và `createI1PhoneKit({enabled,doc,tables,lang,tier})`. Factory gọi trực tiếp `createV2Kit`, dùng formatter G14, cấp lease cho CSS kit/điện thoại và giải phóng CSS do mình tạo khi lease cuối đóng. `enabled:false` không tạo DOM/CSS. Không sửa sprite, token hay mã G14. Icon launcher UI3 trong `v2_apps.js` giữ nguyên, khác nhau giữa chín ứng dụng.

`mountI1Phone(host,ctx,params,options)` là ranh giới đồng bộ cho loader `apps.js`: trả hàm hủy ngay, kèm Promise `.ready` dùng cho QA. Mọi mount tích hợp chờ `game.v2.whenV2Ready(game)` trước khi chọn adapter. View mượn controller dùng chung, sở hữu DOM, listener, timer, AbortController và disposer mà initializer trả về muộn. Kiểm tra thế hệ, tài khoản, chế độ online/solo và signal I1c ngăn kết quả cũ vẽ sau khi đóng/đổi tài khoản. Không hủy authority dùng chung khi chỉ đóng điện thoại.

| Màn hình | Thành phần G14 thực sự thay card | Controller/action giữ lại |
| --- | --- | --- |
| jobs4 | OfferCard, RunningTaskCard, RankBadge, DailyCapStrip, PayBreakdown | `game.jobs4` hoặc client/transport G2 truyền rõ; accept/runner/finish giữ reqId u16 |
| shop4 | TillWidget, PriceBand, QueueCard | `solo('shop4')` hoặc port `/v1/shop4`; collect/menu/counter/queue giữ UUID, retry, polling |
| fleet | VehicleCard, TillWidget | `solo('fleet')`, G11 passive chung; fuel/repair qua `ready.world.vehicle` |
| house | LockedNote, EmptyState, ErrorChip; formatter tiền G14 | `solo('home')`/G7; giữ editor, layout, settings và giá từ luật nhà |
| so / album | CollectionTile, EmptyState, ErrorChip | facade G16 `ready.so`; giữ confirm/seen/waiting, virtualization, image lease, detail, frame và delete |
| rep | WeekStrip, EmptyState, LockedNote, SoloOnlyCard | transport G17; vote/reqId, tab, scope và bảng thứ hạng nguyên nghĩa |
| origin | SkeletonRows, ErrorChip, LockedNote | `solo('origin')`/G18; giữ lựa chọn một lần, xác nhận tài khoản cũ, bàn phím và onChosen |
| npc-contacts | RelationMeter, SkeletonRows, EmptyState, ErrorChip | `solo('npc')` nối service G12; subscribe/refresh/close |
| service / till | ServicePrompt, TillWidget | G11 quote/start/complete/collect; requestId giữ nguyên khi thử lại |
| cups | WeekStrip, EmptyState, LockedNote, SoloOnlyCard | `createCupsTab`; register/relay/chess và điều hướng G17b giữ nguyên |

Các hàm `mount(host,ctx,params)` và tham số điều hướng vẫn công khai. Truyền `ctx.game` thật cho tích hợp; options service/till nhận `{game}` hoặc `{ctx:{game}}`. Giao diện tích hợp ưu tiên adapter registry. Các client công khai độc lập vẫn hỗ trợ API trực tiếp khi không có adapter tích hợp; `prepareShop4` nhận kết quả readiness ở đối số thứ ba khi được view gọi. View không import bootstrap hoặc tạo thêm authority jobs/fleet/passive trong nhánh tích hợp. I1f sở hữu việc lắp `game.jobs4` thật và cầu tiền G2; I1d chỉ hiển thị kết quả, không cộng tiền/XP.

Fleet G9 công bố nhiên liệu theo **km**. Thanh litre của G14 không có dữ liệu tương ứng, nên view giữ VehicleCard thật nhưng thay riêng hai dòng/thanh litre bằng quãng đường km từ state. Không đổi đơn vị bằng công thức tự đặt. Rep/cups công bố vị trí bảng và division cuộc thi; RankBadge G14 chỉ mô tả bậc nghề. Hai màn hình giữ bảng/chip được duyệt cho phần chưa có component tương ứng; không biến vị trí 1–4 thành bậc nghề. Art xuất thân chưa có vẫn là panel tạm có sẵn, không thêm hình.

Trường tài năng được tiêu thụ ở kết quả jobs khi host cung cấp snapshot `talent`: `nodes` qua `v2EffectText`, `freeRespecAvailable`, `respec.fee`. App tài năng cũ không thuộc I1d; G19/chủ app đó phải nối các trường mới và bỏ phí/mô tả cũ. Sổ giữ frame là phần thưởng đã kiếm, badge ảnh nhiệm vụ, các mục không tính %, 14 diều và icon cá biển dự trữ.

QA chức năng: `tests/v2/i1d_*.test.mjs` chạy G14 thật, G2/G7/G8/G9/G11/G12/G16/G17/G18/G20 thật với port dữ liệu/clock rõ ràng. Fixture không boot world. Node chỉ thay DOM hành vi và port albumStore công khai vì không có IndexedDB; gallery dùng IndexedDB thật. `tools/qa/i1d_gallery.mjs --out <dir>` là gallery tĩnh; `--static-check` chỉ kiểm HTTP, tuyệt đối không chứng nhận layout. Lượt I1d này gallery hỏng trước khi mount view; không có ảnh để ký duyệt. Xem `docs/I1d_REPORT.md` về gate còn thiếu và regression test producer. Không dùng bản này để xác nhận world/GPU hoặc bật public v2.
