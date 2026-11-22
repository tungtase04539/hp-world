// SITE1 (21/11/2026): dữ liệu trang Nhật ký phát triển (/nhat-ky/). Mới nhất ở trên. Mỗi chuỗi là [tiếng Việt, English].
// Giọng văn: gợi tò mò, mời khám phá, không kể hết; không mã việc nội bộ, không tên công cụ, không con số kỹ thuật.
// Nguồn: git log hotfix/rel2-live, docs/*_REPORT.md, KNOWLEDGE.md (28/10 → 21/11/2026).
import { CHAT_APP } from './names.js';

export const GROUPS = { new: ['Mới', 'New'], smooth: ['Mượt hơn', 'Smoother'], fixed: ['Đã sửa', 'Fixed'] };

export const TAGS = {
  phone: ['Điện thoại', 'Phones'], school: ['Trường học', 'School'], night: ['Phố đêm', 'Night'], graphics: ['Đồ hoạ', 'Graphics'],
  traffic: ['Giao thông', 'Traffic'], account: ['Tài khoản', 'Account'], web: ['Trang web', 'Website'], life: ['Hoạt động', 'Activities'],
  sound: ['Âm thanh', 'Sound'],
};

// "Tuần này ở Phố Cảng": không hứa ngày.
export const WEEK = {
  done: [
    ['Lễ tri ân thầy cô ở sân Trường THPT Ngô Quyền', 'A teachers’ tribute in the Ngô Quyền school yard'],
    ['Phố nhẹ hơn trên điện thoại và máy yếu', 'A lighter city on phones and modest devices'],
    [`Cẩm nang mới, Nhật ký, Góp ý và nhóm ${CHAT_APP}`, `A new guide, these updates, an ideas box and a ${CHAT_APP} group`],
  ],
  doing: [
    ['Các nghề trong phố: giao hàng, chở khách, hướng dẫn viên…', 'City jobs: deliveries, rides, guiding…'],
    ['Thêm nhiều góc phố để dạo', 'More streets to wander'],
  ],
  next: [
    ['Một công trình quen thuộc khoác diện mạo mới', 'A familiar landmark gets a new look'],
    ['Những ý hay nhất từ trang Góp ý', 'The best ideas from the Ideas page'],
  ],
};

export const ENTRIES = [
  { date: '2026-11-22', title: ['Phố tự nhiên hơn', 'A more natural street'], tags: ['life', 'traffic'], items: [
    ['smooth', ['Lái xe dễ hơn hẳn: quệt tường thì trượt theo, cua mượt, camera bám kịp; trên điện thoại giữ cần gạt ngang vẫn đủ ga.', 'Driving feels much easier: you slide along walls, corners are smooth, the camera keeps up, and on phones a sideways stick keeps full throttle.']],
    ['new', ['Sông Cấm đông tàu hơn hẳn: tàu neo kín giữa dòng, cần cẩu bến Hoàng Diệu nối dài. Hoàng hôn từ Bến Bính là đẹp nhất.', 'The Cấm River is far busier: ships anchored across the channel and more cranes along Hoàng Diệu. Sunset from Bến Bính is the best view.']],
    ['new', ['Ba sạp hải sản mới bày trên vỉa hè Chợ Sắt: cá nục, cá hồng, tôm cua nằm trong thau đá. Sáng sớm ghé xem nhé.', 'Three new seafood stalls line the Chợ Sắt pavement: mackerel, red snapper, shrimp and crab on ice. Drop by in the morning.']],
    ['new', ['Phố thêm cư dân mới: ông ngồi quán trà, cô bán cá Chợ Sắt, công nhân Bến Bính, chủ tiệm, và lần đầu có trẻ con thả diều, đá cầu.', 'New residents around town: an old man at the tea stall, fish sellers at Chợ Sắt, dock workers at Bến Bính, a gate guard, shopkeepers, and for the first time kids flying kites and kicking shuttlecocks. Say hello.']],
    ['smooth', ['Người bán hàng, người qua đường đứng thong thả; bạn thả diều ngẩng nhìn cánh diều thay vì ngó nghiêng.', 'Shopkeepers and passers-by stand at ease, and kite flyers look up at their kites instead of glancing around.']],
  ] },
  { date: '2026-11-21', title: ['Nhẹ hơn, gần nhau hơn', 'Lighter, and closer together'], tags: ['phone', 'account', 'web'], items: [
    ['new', ['Điện thoại trong phố trượt lên từ dưới, bốn thẻ bấm một tay — vừa xem bản đồ vừa đi.', 'The in-city phone now slides up from below with four one-thumb tabs, so you can read the map and walk.']],
    ['smooth', ['Điện thoại và máy yếu dựng phố nhanh hơn, bớt khựng lúc mới vào.', 'Phones and modest devices build the city faster, with fewer hiccups at the start.']],
    ['fixed', ['Đăng nhập bằng tài khoản liên kết ổn định trở lại; bàn học trong lớp Ngô Quyền gọn gàng như lớp thật.', 'Signing in with a linked account works reliably again, and the Ngô Quyền classroom desks look like real school desks.']],
    ['new', ['Mười chín con tàu neo dọc sông Cấm, từ tàu container 150 m tới thuyền cá gỗ — tối lên đèn hành trình, ngắm đẹp nhất từ cầu gỗ Bến Bính.', 'Nineteen ships now moor along the Cấm River, from 150 m container ships to wooden fishing boats; they light up at night and look best from the Bến Bính pier.']],
    ['new', [`Cẩm nang viết lại, thêm Nhật ký, hộp Góp ý tưởng và nút nhóm ${CHAT_APP} ở góc trang.`, `A rewritten guide, these updates, an ideas box and a ${CHAT_APP} group button in the corner.`]],
  ] },
  { date: '2026-11-20', title: ['Ngày Nhà giáo ở sân Ngô Quyền', 'Teachers’ Day at Ngô Quyền'], tags: ['school', 'traffic', 'account'], items: [
    ['new', ['Người mới vào phố xuất hiện ngay sân trường — nhìn quanh xem ai đang đứng cạnh bạn.', 'Newcomers now arrive right in the school yard; look around to see who is standing next to you.']],
    ['new', ['Chào cờ, vỗ tay và tặng hoa thầy cô cùng cả sân trường.', 'Salute the flag, applaud and bring flowers for the teachers with the whole yard.']],
    ['fixed', ['Đồng hồ đếm ngược ở đèn giao thông hiện số đúng chiều.', 'Traffic-light countdowns now read the right way round.']],
    ['fixed', ['Ô năm sinh rõ ràng hơn, khó nhập nhầm.', 'The birth-year box is clearer and harder to fill in by mistake.']],
  ] },
  { date: '2026-11-19', title: ['Trang đầu khoác áo tri ân', 'The home page dresses up'], tags: ['web', 'school', 'graphics'], items: [
    ['new', ['Trang đầu đổi màu áo mừng 20/11 — kịp ngắm trước khi cất đi.', 'The home page dressed up for 20 November; catch it before it is packed away.']],
    ['new', ['Cột cờ mới ở trường, biển tên trường sáng cả ngày lẫn đêm.', 'A new school flagpole, and a name board that glows day and night.']],
    ['new', ['Một khoảng xanh nhỏ mới mọc sau Trung tâm Triển lãm. Bạn tìm ra chưa?', 'A small green space has appeared behind the Exhibition Centre. Found it yet?']],
    ['fixed', ['Hàng rào trường kín lại, cầu thang hết kẹt, trống trường đánh trúng giữa mặt.', 'The school fence is closed, stairs no longer trap you, and the drum is struck dead centre.']],
    ['fixed', ['Cột đèn trên cầu Hoàng Văn Thụ đứng đúng chỗ; bờ hồ, bờ sông gọn gàng hơn.', 'Lamps on Hoàng Văn Thụ bridge stand where they should; lake and river banks are tidier.']],
  ] },
  { date: '2026-11-18', title: ['Phát hành 2: phố đêm rực rỡ', 'Release 2: a brighter night'], tags: ['night', 'graphics', 'phone', 'school'], items: [
    ['new', ['Đêm xuống, các công trình lớn bật đèn mặt tiền, đèn đường toả quầng ấm. Ghé quảng trường Nhà hát lúc tối xem nhé.', 'After dark, landmarks light their facades and street lamps glow warm. Drop by the Opera House square one evening.']],
    ['new', ['Sân trường được chuẩn bị cho một ngày đặc biệt.', 'The school yard gets ready for a special day.']],
    ['smooth', ['Hình trên điện thoại nét hơn; máy thiếu bộ nhớ tự chuyển sang chế độ nhẹ.', 'Sharper pictures on phones; devices short on memory switch to a lighter mode by themselves.']],
    ['smooth', ['Điện thoại iOS tải phố nhẹ nhàng hơn nhiều.', 'iOS phones load the city with far less strain.']],
  ] },
  { date: '2026-11-15', title: ['Hai ngôi trường mở cổng', 'Two schools open their gates'], tags: ['school', 'graphics'], items: [
    ['new', ['Trường THPT và THCS Ngô Quyền có mặt trên bản đồ — vào tận lớp học được.', 'Ngô Quyền High School and Ngô Quyền Secondary appear on the map, right down to the classrooms.']],
    ['fixed', ['Hết dải tối lạ ở mép màn hình trên một số máy tính.', 'No more odd dark strip along the screen edge on some computers.']],
  ] },
  { date: '2026-10-31', title: ['Đêm sạch hơn', 'Cleaner nights'], tags: ['night', 'graphics'], items: [
    ['fixed', ['Ban công và cửa ra vào thôi “phát sáng” vô cớ ban đêm.', 'Balconies and doors no longer glow for no reason at night.']],
    ['smooth', ['Cửa cuốn, nhà kho tối đi đúng lúc — phố đêm thật hơn hẳn.', 'Shutters and warehouses go dark at the right time; nights feel far more real.']],
  ] },
  { date: '2026-10-30', title: ['Gọn tay trên mọi màn hình', 'Tidier on every screen'], tags: ['phone', 'web'], items: [
    ['new', ['Giao diện gọn hơn cho máy tính và máy tính bảng; giữ V để nói, B mở tủ đồ.', 'A tidier layout on computers and tablets; hold V to talk, B opens the wardrobe.']],
    ['new', ['Điện thoại có khay gọn ở mép màn hình, mở hoạt động mà vẫn thấy phố.', 'Phones get a slim tray at the edge; open activities and still see the street.']],
    ['smooth', ['Nếu trình duyệt bị đóng vì nặng, lần sau phố tự mở ở chế độ nhẹ.', 'If the browser closes the tab for memory, the city reopens in a lighter mode next time.']],
  ] },
  { date: '2026-10-29', title: ['Đường thoáng, xe an toàn', 'Clearer roads, safer rides'], tags: ['traffic', 'life'], items: [
    ['smooth', ['Đường phố bớt đông xe, đi lại nhẹ nhàng hơn.', 'Fewer cars on the road, so getting around feels lighter.']],
    ['new', ['Người đi xe máy đội mũ bảo hiểm.', 'Motorbike riders now wear helmets.']],
    ['new', ['Màn Hoạt động mới và bàn cờ tướng dễ nhìn hơn.', 'A new Activities screen and an easier-to-read xiangqi board.']],
  ] },
  { date: '2026-10-28', title: ['Phố Cảng mở cửa', 'Phố Cảng opens'], tags: ['web', 'sound', 'life'], items: [
    ['new', ['Phố Cảng mở cho mọi người — dạo trung tâm Hải Phòng ngay trên trình duyệt.', 'Phố Cảng opens to everyone: stroll central Hải Phòng right in your browser.']],
    ['new', ['Người trong phố bắt đầu cất tiếng; phố có âm thanh nền riêng từng khu.', 'City folk start to speak, and each district has its own soundscape.']],
    ['new', ['Câu cá, thả diều, cờ tướng, cà phê vỉa hè — chọn cách bạn thích để thong thả.', 'Fishing, kites, xiangqi and pavement coffee: pick your way to unwind.']],
  ] },
];
