## M-FIN integration

Migration 206 gi? tr? s?, 207 ch?a gi?i ??u, 208 ch?a v?ng ??i v? 209 b? sung tr?ng th?i gi?i b? h?y. Gi?i t?n H?i thu h?i kh?ch tr? s? v? h?y gi?i ?ang ??ng k?/?ang ??u c? H?i tham gia, gi? l?ch s? v? ph?n th??ng ?? nh?n; kh?ng cho nh?n th??ng hay m? tr?n ti?p. C?c ch?ng nh?n FIN ri?ng b?n d??i ch? ?p d?ng ph?m vi ???c ghi.

# D10 — Hội phố mình

## FIN-DISBAND — vòng đời Hội (27/10/2026)

Hội trưởng có thể giải tán từ tab Anh em: đọc hệ quả và chọn Tiếp tục, chờ đủ 10 giây theo đồng hồ máy chủ, nhập đúng tên Hội rồi xác nhận vĩnh viễn. Xác nhận hết hạn sau 5 phút; có thể hủy. Chuyển chủ/tiếp quản hủy xác nhận cũ. Mọi lệnh vẫn kiểm tra lại thành viên và chức vụ sau khi giành khóa Hội; UUID có biên nhận bền và được giữ qua reload nếu mất phản hồi.

Giải tán lưu trữ Hội, quỹ và sổ cái, không chia/hoàn tiền. Trả trụ sở; xóa lời mời/đơn xin và cho toàn bộ thành viên rời Hội. Đồ, trang bị, công trạng, ví, phần thưởng đã nhận của từng tài khoản được giữ nguyên. Buổi do Hội tổ chức hoặc giao hữu đã hết giờ được chốt đúng một lần; buổi chưa kết thúc bị hủy, giữ nguyên bài dự thi/phiếu/kết quả để kiểm tra. Không sửa sự kiện độc lập của Hội khác; nhật ký Hội đối phương ghi việc hủy. Hội đã giải tán rời danh sách Hội, bảng xếp hạng và thế giới. Người từng ở Hội thấy thông báo lưu trữ khi mở lại app; quyền máy chủ bị thu hồi ngay, giao diện đang mở cập nhật ở lượt đọc định kỳ (15 giây; mặt tiền thế giới 30 giây).

Chuyển chủ, rời Hội và mời thành viên ra đều có xác nhận UI. Chỉ Hội trưởng chuyển chủ; chỉ trưởng/phó mời người có chức vụ thấp hơn ra; trưởng phải trao quyền trước khi rời. Nhật ký hiển thị thời gian, người thực hiện, mục tiêu và tối đa 30 hành động gần nhất. Bản ghi lưu trữ tiếp tục chịu quy trình xóa dữ liệu tài khoản.

Phần nghiệm thu HOI-QA bên dưới là mốc trước FIN; trạng thái giải tán mới được kiểm chứng riêng trong `FIN-DISBAND_REPORT.md` ngoài Git. Nội thất và nhánh giao đấu thuộc các gói FIN khác.

## Nghiệm thu HOI-QA 27/10/2026

Bản FIN-HQ bổ sung **phòng trụ sở riêng vào được** trên khung INTERIOR, ngoài mặt tiền tụ họp và đồ đã đổi. Giao hữu có lịch và một Hội đối phương; chia bảng/nhánh đấu và giải tán thuộc các việc FIN khác, không được chứng nhận bởi FIN-HQ. Xóa Hội trống khi xóa tài khoản là quy trình dữ liệu riêng, không thay thế nút giải tán.

Trụ sở còn hạn thuê có cửa tương tác ngoài phố và nút **Vào trụ sở** trong app Hội. Máy chủ kiểm vị trí sát cửa, tuổi 16+, thành viên hoặc lời mời còn hạn. Cán sự trở lên bố trí tối đa 20 món, mở thêm một loại mỗi cấp 1–10, đổi màu và mời tối đa 10 khách trong 24 giờ. Giữ trống lối giữa phòng. Thành viên/khách xem bảng tin, thấy nhau di chuyển và dùng chat gần; không dùng NPC thay cho người thật. Toàn bộ Hội và khách chung một phòng (tối đa 60 ở cấp 10), không tự chia shard. Thu hồi lời mời, hết hạn thuê hoặc mất quyền sẽ chặn các lần poll/chat tiếp theo.

Migration206 lưu `game.club_hq_layout` và `game.club_hq_guests`, RLS không cho client truy cập trực tiếp; FK dọn khách khi xóa tài khoản và dọn toàn bộ khi xóa Hội. Lệnh INTERIOR `hq_layout/hq_invite/hq_revoke` có UUID receipt trong transaction; revision chống ghi đè bố trí giữa hai cán sự. Client giữ lượt chưa rõ kết quả theo tài khoản trong sessionStorage để thử lại cùng UUID. Chứng nhận và giới hạn FIN-HQ: `C:/Users/Admin/hp-world-work/phaseD/qa/FIN-HQ_REPORT.md`; chạy lại bằng `tools/qa/fin_hq.sh` qua gpulock, cổng12320–12339.
Báo cáo HOI-QA ban đầu ghi nhận ba khoảng trống: nội thất, nhánh giao đấu và giải tán. FIN-BRACKET bổ sung giải đấu bên dưới; các gói FIN khác sở hữu nội thất và giải tán. Kết quả cũ không thay thế nghiệm thu từng gói mới.

## FIN-BRACKET — giải giao đấu Hội

App Hội → **Giải Hội / Tournaments**. Cán sự trở lên tạo giải cờ tướng, đá cầu hoặc tiếp sức giao hàng; chọn loại trực tiếp hoặc vòng tròn và giờ đóng đăng ký. Mỗi Hội cử một đại diện tự đăng ký bằng tài khoản đã liên kết. Tối đa 16 Hội mỗi bảng. Hạng Tân binh/Thạo nghề/Cao thủ dùng `rankFor` và sàn mùa của Thiên phú §7; hiệu ứng, điểm đã kiếm, phiên bản catalog và bảng được chụp lúc đăng ký. Lên cấp/đổi thiên phú giữa giải không thay luật trận của giải đó. Chủ giải chia nhánh sau giờ đóng; bảng chỉ có một Hội tiếp tục chờ, không nhận cúp miễn trận.

Các cặp được xếp ổn định theo mã đăng ký. Loại trực tiếp có miễn vòng khi số Hội lẻ, hai đội thắng liền nhau gặp ở vòng sau. Vòng tròn dùng vòng quay, mỗi cặp gặp đúng một lần, không có hai trận cùng vòng cho một Hội; thắng 3, hòa 1 điểm. Đồng điểm xét số thắng rồi mã đăng ký ổn định. Mỗi vòng cách 30 phút, trận mới có ít nhất một phút chuẩn bị sau khi tiến nhánh. Lịch, đối thủ, điểm và bảng có trên PC/cảm ứng VI/EN; bàn cờ cuộn ngang trong khung riêng để giữ ô chạm ít nhất 44px.

Cờ và đá cầu chơi qua nút **Chơi trận này tại sân Nhà hát** khi tới đúng sân LIFE. Phòng trận tách biệt, chỉ hai đại diện có thể vào, không NPC/gợi ý/máy đánh hộ. Cờ dùng đồng hồ máy chủ 180 giây, người có hiệu ứng sport.t3 khi đăng ký có 216 giây riêng. Đá cầu chuyền sau 1,6 giây; cửa sổ 240ms hoặc 300ms riêng theo snapshot, hụt nhịp thua. Rời bàn cờ ghi hòa; nhánh loại trực tiếp yêu cầu ván mới. Bàn tự đọc lượt/đồng hồ và có nút đóng, không bị poll Hội phá giữa trận.

Tiếp sức dùng lịch **Tiếp sức giao hàng** có sẵn: đại diện chạy đúng thứ tự Ga → Nhà hát → Quán Hoa, tối đa một chuyến/phút, authority kiểm vị trí mới nhận/epoch/tốc độ. Đây là thể thức giao hàng của D10, mỗi Hội một đại diện, không phải nhiệm vụ bốn vai GROUP. Chỉ hai đại diện đã đăng ký vào lịch trận; chốt sau 20 phút rồi cập nhật nhánh. Nếu bằng điểm thì mở lịch đấu lại. Nút **Cập nhật kết quả thật / tiến nhánh** không nhận số điểm hoặc người thắng từ client; chỉ dùng dữ liệu LIFE/entry đã xác thực. Không có thưởng hoạt động phụ từ các chặng trong giải.

Người vô địch có ít nhất một trận thắng thật nhận danh hiệu gắn tài khoản, có thể dùng trong Đồ hội, cùng tối đa 20 công trạng và 5 điểm Hội. Trần chung với GROUP là 24 công trạng/12 điểm mỗi ngày VN, và không vượt 10 lượt thưởng hoạt động/tuần. Không cấp tiền ví. Một claim bền/đại diện/giải; UUID lặp không nhân thưởng, đổi Hội/rời rồi vào lại không nhận thưởng. Bảng đơn không được thưởng. Xóa tài khoản xóa snapshot/khóa danh tính, FK nullable giữ khung lịch sử và kết quả.

Migration **207**, API lệnh dùng receipt/transaction Hội hiện có: `tournament_create`, `tournament_register`, `tournament_draw`, `tournament_result`, `tournament_claim`. LIFE nhận `matchId` chỉ để chọn phòng authority; không nhận kết quả do client tự khai. QA cục bộ: `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/fin_bracket.sh`; ports12340–12359, Compose production/PG17/CAPACITY100. Test nguồn: `server/test/club_tournaments.test.js`; kết quả cuối và giới hạn ở `phaseD/qa/FIN-BRACKET_REPORT.md` ngoài Git.

HOI-QA sửa tương phản huy hiệu/biển trụ sở, callback nhắc lịch, đích Maps, vòng đời app điện thoại, lỗi đọc mạng và mic503 khóa thao tác, VI/EN và điều kiện các nút theo luật máy chủ. Các chặng đêm nhạc đều ở Nhà hát. Sửa Maps chọn nhánh đường không nối mạng khi lái Quán Hoa → Ga: thử nút gần tương đương, giữ nguyên một chiều và đầu mút chính xác trên đường. Bổ sung kiểm tra Three compileAsync khi vật liệu bị hủy giữa các lần poll; không thay quy tắc điểm/tiền/quyền/vị trí/thời gian.

Chạy lại local: `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/hoi.sh`, rồi `hoi_finish.sh` dưới cùng cơ chế khóa. Production image/PG17/CAPACITY100, cổng12140–12142, bốn Chrome context PC/cảm ứng VI/EN. Auth/nguồn nghề/tiền kiếm được/spawn/ngày đóng sự kiện là fixture được công khai; di chuyển bằng điều khiển thật, không tiêm accepted pose hoặc kết quả. Chi tiết kết quả cuối và các giới hạn: `C:/Users/Admin/hp-world-work/phaseD/qa/HOI_QA_REPORT.md`; ảnh/index và JSON nằm trong `phaseD/qa/hoi-qa/` ngoài Git. Không dùng báo cáo này để chứng nhận Google/SFU/điện thoại vật lý hoặc hiệu năng.

Worktree không chứa đủ asset lớn bị ignore. Static host `hoi_static.mjs` lấy tệp thiếu nguyên byte từ đối tượng Git tại `ASSETS_SHA` ghim, gồm GLB/texture/dữ liệu horizon, vào cache tạm; manifest ghi blob và kích thước. Wrapper đóng host qua endpoint QA loopback để Node dọn cache thật trên Windows, rồi kiểm tra cleanup. `hoi_durable.mjs` chạy song song vòng chính, chỉ đọc để xác nhận đủ11 kết quả/11 lần chốt và phiếu ảnh sau restart. App dò mạng tạm phải có icon hợp lệ, tránh tự tạo request `/undefined` khi registry vẽ lại màn hình.

## Chơi thử

Hội dùng tài khoản máy chủ từ 16 tuổi. Trên PC/mobile, mở nút **Hội** khi online. App điện thoại có `id=club`, `solo=false`; C2 đăng ký bằng `registerClubPhone(registerPhoneApp)` từ `js/club_app.js`. Không cần build. Bản solo không tạo Hội hoặc lưu tiền/công trạng giả trên thiết bị.

1. Lập hội, ghép một trong sáu mảnh SVG tự vẽ: hoa, neo, sóng, xe máy, máy ảnh, đàn. Không tải ảnh lên. Màu mở theo cấp 1–6.
2. Hội trưởng/Hội phó/Cán sự mời bằng mã tài khoản; hoặc người chơi xin vào, cán sự duyệt. Chỉ Hội trưởng đổi chức vụ và trao quyền. Phó chỉ mời người có chức thấp hơn ra hội. Trưởng phải trao quyền trước khi rời.
3. Làm nghề Đợt 3 rồi bấm **Ghi công việc đã làm**: mỗi hợp đồng thật hoàn tất sau khi vào hội cho 10 công trạng cá nhân, 5 điểm hội. Cả hội đạt 20 việc/tuần được thêm 100 điểm một lần. Không có API nhận công trạng theo số do client gửi.
4. Chỉ góp phần tiền đã kiếm từ nghề/nhiệm vụ vào quỹ; tiền khởi đầu, đền bù và quà không tạo hạn mức góp. Sổ cái trừ tổng đã góp khỏi tổng đã kiếm, nên đổi hội không khôi phục hạn mức; quỹ chỉ chi nâng cấp và thuê mặt tiền. Nâng từ cấp L cần ít nhất `100×L` điểm tích lũy và tốn `10.000×L` quỹ. Cấp 1 có 20 chỗ, cấp 10 có 50. Mặt tiền tốn 10.000/7 ngày, chỉ ba căn thật từ RB gần trung tâm; gia hạn giữ ngày còn lại.
5. Đổi đồ bằng công trạng, đủ cấp, mỗi món một quyền sở hữu: áo 30/cấp1; decal15/cấp1; cờ30/cấp2; sơn60/cấp3; chào40/cấp2; khung50/cấp3; danh hiệu80/cấp4; đồ trụ sở100/cấp5; cờ mùa180/cấp8. Đồ gắn tài khoản, không có tặng/bán/chuyển. Bấm **Dùng đồ này** để lưu loadout; **Cất đồ này** tháo món đã dùng, kể cả sau khi rời hội.
6. Hẹn lịch hoạt động: diễu phố, đêm nhạc, buổi chụp ảnh, ngày hội phường; nhóm cần ít nhất hai người cùng điểm hẹn để ghi nhận chặng. Đêm nhạc ở Nhà hát; các hoạt động khác bắt đầu tại Ga. UI nhắc trước sự kiện hai phút khi online, cùng bộ nhớ nhắc giữa app và launcher để tránh trùng.
7. Đua dùng xe, Ga → Nhà hát → Quán Hoa → Ga; săn kho báu theo ba manh mối tự soạn tại các điểm này. Đến điểm rồi xác nhận chặng. Máy chủ kiểm vị trí mới nhận, thứ tự, tốc độ tối đa 40m/s và correction epoch. Không có đòn đánh, thiệt hại hoặc cản quyền đi lại.
8. Tiếp sức có cửa sổ 20 phút, lặp tuyến giao hàng, tối đa một chuyến/người/phút; điểm bằng số chuyến ×10, cộng theo hội. Đố vui dùng các câu đơn giản về chức năng Ga/Nhà hát/Quán Hoa, trả lời tại điểm tương ứng. Uy tín phường dùng hành trình danh tiếng, không chiếm đất. Giao hữu có thể hẹn một hội khác qua trường `opponent` của API.
9. Thi ảnh chỉ nhận mã ảnh mà adapter D4 xác nhận đã chụp trong game và thuộc tài khoản. Mỗi danh tính Google một phiếu mỗi cuộc thi, không tự bầu; ảnh ngoài không được nhận. Cuộc thi kéo dài một ngày, các hoạt động khác 20 phút.
10. Xếp hạng yêu cầu liên kết Google. Mỗi sự kiện chỉ một tài khoản cho cùng danh tính Google. Mùa hai tuần từ 00:00 ngày 19/10/2026 giờ Việt Nam (UTC+7); giải hết giờ tự chốt theo lượt bảo trì, cộng điểm đúng một lần; hết mùa, hội có cúp và người đã tham gia có danh hiệu. Thưởng chờ mọi giải của mùa chốt xong, kể cả giải kết thúc qua ranh giới mùa.

## Máy chủ và dữ liệu bền

- Migrations **120–123**, runner `server/src/db/migrate.js`, schema `game`. Không sửa migration Đợt 3, không cần PostgreSQL cục bộ. PGlite chỉ dùng kiểm thử. D14 giữ nguyên tên bảng khi chuyển pool lên Supabase Mumbai.
- `GET /v1/clubs`: trạng thái cá nhân, danh sách hội, yêu cầu, lịch, việc tuần, quyền sở hữu/loadout, kết quả mùa và mặt tiền công khai. `POST /v1/clubs/command`: `{reqId:UUID,kind,...}`; trường không thuộc hợp đồng bị từ chối. JWT, trạng thái tài khoản và tuổi được kiểm lại mỗi yêu cầu.
- Command có receipt bền theo tài khoản + UUID và fingerprint; lặp giữ kết quả, đổi payload bị 409. Client giữ UUID khi mạng không xác định kết quả. Ghi ví/quỹ/công trạng/quyền sở hữu/receipt chung giao dịch. Khóa tài khoản trước, đích theo thứ tự UUID, rồi hội. Chỉ một trưởng/hội, chỉ một hội/tài khoản ở DB. Thuê có khóa advisory chung; vào chỗ cuối được serialize.
- Ví trừ qua hàm `ledger(q,...)` xuất từ store Đợt 3. Adapter D1 thay bằng `{entry(q,accountId,key,source,amount,jobId,flow),contributionBudget?(q,accountId)}` của `createClubs`; **phải dùng transaction q hiện tại**, không mở giao dịch ví độc lập.
- `createClubs` nhận `identity(q,id)` → subject đã băm hoặc null; mặc định đọc bảng identities của D2. D9 có thể thay adapter, tuyệt đối không dùng cờ client tự khai. Không trả subject của người khác ra UI.
- Không truy vấn DB trong tick. Vị trí lấy từ STATE mà gateway đã chấp nhận, mới trong 2 giây; lịch dùng đồng hồ UTC, không dùng uptime. Bảo trì 60 giây không chạy chồng: tự chốt tối đa100 giải rồi trao thưởng mùa. Đua xếp hạng tối đa một lịch/hội/tuần; tổng lịch tối đa20; command40/phút và HTTP bucket2/giây/burst20.
- Chuyển quyền khi trưởng vắng14ngày: xét hoạt động hội, `accounts.last_seen`, và phiên còn online. Chỉ thành viên ở hội≥7ngày, có hoạt động gần7ngày; ưu tiên chức vụ, thâm niên, UUID. Người mới không thể giành quyền.
- Chat dùng bộ lọc D2, gate free-chat, mute/ban/block; RAM tối đa50 dòng/hội, tự mất10phút. Receipt chỉ chứa clubId và hash payload, không lưu lời chat. Báo cáo hội vào `game.club_reports`; admin có GET `/admin/api/club-reports` và POST `/admin/api/club-reports/:id/action` với `status=actioned|dismissed`, cùng bảo vệ session/CSRF/audit sẵn có. Không tự phạt theo số tài khoản báo cáo.
- Xoá tài khoản nối `clubs.erase(q,id)` trong giao dịch xoá hiện có: xoá merit/items/loadout/receipt/entry/vote, ẩn actor trong sổ; tự trao trưởng hoặc giải thể hội trống. RLS bật, không có policy client; kết nối server cần chủ bảng hoặc BYPASSRLS. Không dùng khoá Supabase trên trình duyệt.

## Hình ảnh và bàn giao C2

`club_badge.js`: SVG thuần + cache tối đa36 canvas128². **0 USD, 0 Meshy credit**. Dùng kit `club`, các tranh `club-shirt`, `club-flag`, `club-frame`, `map-club`, `title-badge`; chuỗi người chơi đi qua textContent.

`club_world.js` vẽ băng rôn/bảng tin/ghế/cúp tại mặt tiền thật; không có collider chiếm vỉa hè. Giới hạn ba hợp đồng thuê. `club_cosmetics.js` nhuộm và chiếu huy hiệu bằng vật liệu lên rig N1 hiện có; không sinh Meshy, không thêm draw call cho áo. Chỉ clone material của actor, giữ hình học/xương/clip và khôi phục khi bỏ đồ. `remote_avatars.clubLooks` nối ảnh áo tới người online gần. `club_decorations.js` gắn decal/cờ và nhuộm xe đang lái; khôi phục khi xuống xe. Sơn/cờ xe hiện hiển thị trên máy tài khoản lái; C2 cần nối cùng loadout vào renderer xe xa của xe2.

Các giao diện cần nhánh song song nối khi gộp:

| Nhánh | Hợp đồng |
|---|---|
| D15 | Import `registerClubPhone`, gọi với registry thật; mount/unmount dọn timer/listener. `ctx.net.club(body?)` được thêm vào net hiện có. |
| Voice | Đăng ký service `clubVoice.join({accountId,room:'club:<uuid>',sfuOnly:true,hideIp:true})`; client nhận kết quả qua `ctx.clubVoice.join(result)` hoặc `ctx.game.clubVoice.join(result)`. Không có adapter thì UI báo mic chưa hỗ trợ; không tạo P2P. HEAD worktree này chưa có module SFU trong cây Git, dù bản điều phối nói đã gộp voice. |
| D4 | Service `clubPhoto.ownsInGame(q,accountId,photoId)` xác minh nguồn và chủ sở hữu. `clubPhoto.preview(q,accountId,photoId)` trả URL xem ảnh an toàn; GET `/v1/clubs/gallery/:eventId` chỉ trả ảnh đúng phạm vi hội/giải, qua `ctx.net.clubGallery(eventId)` để hiển thị và bỏ phiếu. `frameClubPhoto(canvas,badge)` xuất khung; không có adapter thì nộp ảnh bị từ chối. Buổi tụ họp chụp ảnh vẫn ghi nhận vị trí nhóm. |
| D1/D9 | Ví/identity theo giao diện ở trên; đăng ký service `clubWallet.entry/contributionBudget` và `clubIdentity.key(q,id)` trước hoặc sau API init đều được. Mặc định ví Đợt3 và identities D2 đã chạy. |
| C2/map | Lịch giao hữu API hỗ trợ `opponent`; màn lịch có chọn hội đối phương. Bản đồ điện thoại có thể chỉ đường tới `station/opera/quanhoa` theo chặng. |

Uy tín phường ghi điểm và treo cờ 3D công khai tại ba địa danh; tối đa40 hội ×3 điểm, một atlas1024² và hai draw call, không collider. Đoàn xe giữ đội hình bằng hiện diện nhóm cùng checkpoint. Đêm nhạc dùng câu nhạc thủ tục tự soạn theo nhịp UTC máy chủ, bus âm thanh và cài đặt nhạc/tắt tiếng hiện có; chỉ phát khi đã tham gia và ở gần Nhà hát. Chưa nghe-duyệt chất lượng âm nhạc.

## Kiểm thử và bằng chứng

`node --test server/test/clubs*.test.js`: 13 kiểm thử gồm quyền, chiếm hội, chỗ cuối, idempotency, restart, ví/quỹ, đồ gắn tài khoản, Google trùng, phiếu, ảnh, tốc độ/epoch/checkpoint, tiếp sức, tự chốt, mùa, xoá dữ liệu, HTTP/16+ và không lưu nội dung chat vào receipt.

`node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/d10.sh` giữ server9730/9731, tự đóng browser trong finally, trap tắt server. Fixture là **máy chủ kiểm thử**, có đồng hồ/vị trí/nghề do harness điều khiển; không đăng ký vào server sản xuất và bị loại khỏi Pages. Kịch bản hai browser: lập → mời → việc tuần từ hợp đồng DB → mua áo → đua → săn. Nó kiểm đường UI/HTTP/DB, **không thay thế lượt chơi thật nhiều người trên gateway**.

Bằng chứng ngoài Git tại `C:/Users/Admin/hp-world-work/phaseD/club-qa/`: `browser.json`, ảnh4viewport, `render.json`/ảnh áo/mặt tiền, diag full/lite. Browser0error, full890M/tier3 và lite890M/tier1 đều0JS. Render890M/tier2: áo2→2call; ba trụ sở+cúp+120cờ tổng21call, texture9→9 qua10cập nhật. Đổi bảng tin giữ atlas cờ. 11lần dựng/cập nhật+render344ms là cảnh kiểm, không phải FPS/tick game. Số cuối trong KNOWLEDGE §10. Pages+wave7:77 đạt/1bỏ qua. Full npm test và kiểm áo/hiệu năng cuối ghi riêng; không gọi fixture là chứng minh Google/Supabase/SFU thật đã nối.

Lượt chốt: server clubs **13/13**, N1 **3/3**, pages+wave7 **77 đạt/1 bỏ qua**. Full server suite lượt cuối **683 ca: 680 đạt, 2 bỏ qua, chỉ SO-9 trượt sẵn** (`bao-ve-bi-mat.ps1` thiếu giữ cửa sổ). Đã sửa predicate playtime chờ đúng KICK thay vì bắt nhầm DEGRADE (không sửa luật máy chủ); cả tệp playtime **8/8**, đạt cả trong lượt npm test cuối.

Hai GPU đang được việc khác giữ ở lượt cuối; dùng SwiftShader CPU theo ngoại lệ QA trong KNOWLEDGE, không coi thời gian CPU là hiệu năng GPU. `d10.sh --software` chạy đủ hai browser/4 viewport, render full+lite, kiểm ba nhà thật và diag full/T3 + lite/T1: **0 lỗi JS**. Bản cuối có thêm đồ trụ sở: áo nam/nữ vẫn 2→2 draw call, 3 trụ sở có đồ+cúp+120 cờ tổng **24 draw call**, texture **9→9 full / 7→7 lite** qua 10 cập nhật. Ảnh áo kiểm trực quan giữ da/quần và huy hiệu đầy đủ. Bằng chứng tách hậu tố `-cpu`; số 21 draw call/344ms phía trên là lượt GPU trước khi thêm đồ trụ sở. Static server Node bind riêng localhost9730 (tránh Python bind trùng trên Windows), fixture9731; mọi tiến trình do harness tạo đều được đóng. Mốc tuần/mùa kiểm đúng nửa đêm thứ Hai giờ Việt Nam; tài khoản đã liên kết được dự giải ngay ngày đầu.

## Sửa sau soát F-D10 (25/10/2026)

- Migration Hội 120–123 tránh d-platform090–092/110–113, d-econ100 và d-db140+. Runner dời receipt090–093 có tên/checksum khớp trong transaction advisory lock trước vòng áp dụng SQL; giữ applied_at, không chạy lại CREATE TABLE. Checksum khác/đích đã có thì từ chối. Chưa chạy DB thật.
- Correction: về Ga (Nhà hát cho nhạc), bấm Tham gia để reset lượt chưa xong. Giữ raceStart gốc khi tính điểm đua; không reset lượt đã xong, không nhân thưởng. Tiếp sức giữ số chuyến/điểm và mốc tính tốc độ khi đổi epoch, kể cả sau chuyến đầu đã thưởng.
- UUID donate/rent/upgrade/buy chưa rõ kết quả lưu payload tối thiểu trong localStorage theo accountId, qua đóng app/tải lại. Phải thử lại cùng lượt trước việc mới; không token/chat. Lưu thất bại thì không gửi giao dịch tiền. Lệnh khác chỉ giữ trong bộ nhớ phiên.
- `state.leasedClubs` chứa tối đa ba trụ sở còn hạn, bảng tin/trang trí, độc lập danh sách hội100; renderer dùng tập này, tương thích state cũ.
- Erase khoá hội rồi event theo id; xoá phiếu và tính lại score giải chưa chốt. Giữ kết quả lịch sử giải đã chốt, vẫn xoá phiếu chứa tài khoản.
- Shop hiển thị đồ thưởng ngoài catalog, nhãn VI/EN, nút Dùng đồ này; danh hiệu đã dùng hiện trên đầu app Hội. C2 nối slot `title` trong `state.loadout` vào bảng tên nhân vật/renderer xa khi gộp: nhánh này chưa có hệ thống bảng tên danh hiệu dùng chung. `clubItemLabel(item_id,en)` xuất nhãn mùa.

QA sửa sau soát: 18/18 test Hội/hồi quy; browser hai client, mất phản hồi→reload→retry cùng UUID, danh hiệu mùa, VI/EN và bốn viewport đều đạt, 0 lỗi JS/HTTP. Render CPU SwiftShader full/lite: áo2→2 call, ba trụ sở+cờ24 call, texture9→9 /7→7 qua10 cập nhật; kiểm cả leasedClubs khi clubs rỗng. Diag full/T3 + lite/T1 CPU 0 lỗi JS. d10.sh --software exit0, server9730/9731 và Chrome tự đóng. Đây là kiểm CPU, chưa đo hiệu năng GPU thật mới. Bằng chứng ngoài Git: phaseD/club-qa/fix-targeted-final.log, browser-cpu.json, render-cpu*.json, diag-*-cpu.log.

Lượt tiếp sau ngắt: Hội/hồi quy18/18, N1 remote1/1, wave7 đạt40/bỏ qua1; Pages36/37 lượt đầu (Git packfile không map được khi máy thiếu tài nguyên), ca lỗi chạy lại riêng1/1 đạt. d10.sh --software exit0, diag full/lite0JS, cổng9730/9731 đã đóng. Full server lượt đầu679ca:671đạt/2bỏ qua/6trượt (SO-9 sẵn có, chat_gate hết bộ nhớ Node và4ca fix1 không cấp phát được WebAssembly). Dừng riêng tiến trình fix1 sau ca cuối bị treo để suite tiếp tục. Chạy lại chat_gate9/9 và fix1 đạt20/21, chỉ SO-9 bao-ve-bi-mat.ps1 trượt; không sửa mã ngoài phạm vi Hội. Log resume-server.log/resume-chat-retry.log/resume-fix1-retry.log/resume-pages-retry.log trong phaseD/club-qa.
