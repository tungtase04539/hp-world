// SITE1 (21/11/2026): nội dung Cẩm nang Phố Cảng — chỉ mô tả những gì ĐANG BẬT trên bản công khai hôm nay.
// Mỗi chuỗi là cặp [tiếng Việt, English]. Không dùng tên thương hiệu; tên địa danh giữ nguyên.
// Đã đối chiếu mã (21/11): chơi trực tuyến bật; lối chơi v2 tắt (js/v2/flag.js); thời tiết tắt (js/weather_flag.js);
// không có trao đổi đồ giữa người chơi; việc làm Đợt 3 tắt trên máy chủ (QUEST3_ENABLED) ⇒ ghi "sắp có";
// người mới xuất hiện ở sân THPT Ngô Quyền tới hết 30/11 (js/shared/spawns.js NQYARD_EVENT); đèn đêm bật (js/lm/night_glow.js).
import { CHAT_APP } from './names.js';

// Không viết tên nhà cung cấp đăng nhập: lưới phát hành chỉ cho cụm chủ dự án đã duyệt (pages_manifest authenticationAllowed,
// ghim bởi tests/entry1_*). Câu chữ dẫn theo nút người chơi thấy: khung “Lưu nhân vật” và nút đăng nhập ở trang đầu.

// Sự kiện trường: tự ẩn từ 01/12/2026 00:00 giờ Việt Nam (tức sau 30/11 23:59).
export const SCHOOL_EVENT_END_MS = Date.parse('2026-12-01T00:00:00+07:00');
export const eventVisible = (now = Date.now()) => Number.isFinite(now) && now < SCHOOL_EVENT_END_MS;

export const UI = {
  title: ['Cẩm nang Phố Cảng', 'Phố Cảng guide'],
  eyebrow: ['Chào mừng tới Hải Phòng', 'Welcome to Hải Phòng'],
  intro: ['Mới tới phố? Đọc vài dòng là đi được ngay. Mỗi mục là vài bước ngắn, kèm mẹo nhỏ của người đi trước.',
    'New in town? A few lines and you are ready. Each topic is a few short steps with a tip from those who came before.'],
  play: ['Vào phố', 'Enter the city'],
  news: ['Có gì mới? Xem Nhật ký', 'What is new? Read the updates'],
  edition: ['Chơi trực tuyến cùng mọi người · Từ 16 tuổi · Miễn phí trên trình duyệt', 'Online with everyone · Ages 16+ · Free in your browser'],
  search: ['Tìm nhanh trong cẩm nang', 'Search the guide'],
  placeholder: ['Ví dụ: xe máy, câu cá, mic…', 'Try: motorbike, fishing, mic…'],
  empty: [`Chưa thấy mục hợp. Thử từ khác, hoặc hỏi trong nhóm ${CHAT_APP} nhé.`, `Nothing matches. Try another word or ask in the ${CHAT_APP} group.`],
  toc: ['Mục lục', 'Contents'],
  start: ['Bắt đầu trong 3 bước', 'Start in 3 steps'],
  tip: ['Mẹo', 'Tip'],
  soon: ['Sắp có', 'Coming soon'],
  online: ['Cần tài khoản trực tuyến', 'Needs an online account'],
  photo: ['Ảnh chụp trong Phố Cảng', 'Screenshot from Phố Cảng'],
  ideas: ['Bạn có ý hay? Gửi ở trang Góp ý', 'Got an idea? Send it on the Ideas page'],
};

export const START = [
  [['Mở trang đầu Phố Cảng trên máy tính hoặc điện thoại, bấm “Vào phố”.', 'Open the Phố Cảng home page on a computer or phone and press “Enter the city”.']],
  [['Chọn nhân vật, đặt tên, khai năm sinh rồi đồng ý điều khoản. Vào bằng tài khoản khách là nhanh nhất.', 'Pick a character, choose a name, enter your birth year and accept the terms. A guest account is the quickest way in.']],
  [['Đợi phố tải xong, đi thử vài bước. Bấm P (hoặc nút điện thoại) để mở điện thoại trong phố.', 'Wait for the city to load and take a few steps. Press P (or the phone button) to open your in-city phone.']],
];

const kb = (...keys) => ({ keys });

export const TOPICS = [
  {
    id: 'bat-dau', icon: 'u3-identity', title: ['Bắt đầu & tài khoản', 'Getting started and your account'],
    steps: [
      ['Bấm “Vào phố” ở trang đầu. Chọn nhân vật nam hoặc nữ, đặt tên 3–16 ký tự (không giả danh người khác, không số điện thoại hay địa chỉ).',
        'Press “Enter the city” on the home page. Choose a male or female character and a 3–16 character name (no impersonation, phone numbers or addresses).'],
      ['Khai năm sinh (năm, không phải tuổi). Phố Cảng dành cho người từ 16 tuổi trở lên.', 'Enter your birth year (the year, not your age). Phố Cảng is for ages 16 and up.'],
      ['Tài khoản khách vào ngay, nhân vật được lưu trên trình duyệt của máy này.', 'A guest account gets you in at once; the character is kept in this browser on this device.'],
      ['Để giữ nhân vật lâu dài và chơi trên máy khác, hãy liên kết tài khoản: dạo một lúc sẽ có khung “Lưu nhân vật” hiện lên, bấm vào và làm theo.',
        'To keep your character for good and play on other devices, link an account: after a little while a “Save character” box appears; press it and follow the steps.'],
      ['Lần sau mở lại trang trên cùng máy là vào thẳng nhân vật cũ. Ở máy khác, dùng nút đăng nhập cạnh nút “Vào phố” rồi chọn đúng tài khoản đã liên kết.',
        'Next time, opening the site on the same device takes you straight back. On another device, use the sign-in button next to “Enter the city” and pick the linked account.'],
    ],
    tip: [`Hiện chưa có mã khôi phục. Nhân vật khách chưa liên kết sẽ mất nếu xoá dữ liệu trình duyệt hoặc đổi máy — liên kết sớm cho chắc. Đang mở trong ${CHAT_APP} hay Facebook? Chọn menu ⋯ của ứng dụng → “Mở bằng trình duyệt” rồi mới liên kết hoặc đăng nhập.`,
      `There is no recovery code yet. An unlinked guest character is lost if you clear browser data or change devices, so link early. Inside ${CHAT_APP} or Facebook? Use the app's ⋯ menu → “Open in browser” before linking or signing in.`],
  },
  {
    id: 'dieu-khien', icon: 'u3-keyboard', title: ['Điều khiển trên máy tính & cảm ứng', 'Controls: keyboard and touch'],
    keys: [
      [kb('W', 'A', 'S', 'D'), ['hoặc phím mũi tên: đi', 'or arrow keys: walk']],
      [kb('Shift'), ['giữ để chạy', 'hold to run']],
      [kb('Space'), ['nhảy; khi đi xe là bấm còi', 'jump; honks while riding']],
      [kb('E'), ['tương tác, lên/xuống xe (Enter cũng được)', 'interact, get on/off a vehicle (Enter works too)']],
      [kb('P'), ['mở điện thoại trong phố', 'open your phone']],
      [kb('M'), ['mở bản đồ', 'open the map']],
      [kb('B'), ['mở tủ đồ', 'open the wardrobe']],
      [kb('G'), ['vòng câu nói nhanh', 'quick phrase wheel']],
      [kb('T'), ['trò chuyện (hoặc phím /)', 'chat (or the / key)']],
      [kb('V'), ['giữ để nói qua mic', 'hold to talk on the mic']],
      [kb('Esc'), ['đóng cửa sổ, mở menu', 'close a window, open the menu']],
    ],
    steps: [
      ['Chuột: kéo để xoay nhìn quanh, lăn bánh xe để kéo gần hoặc xa.', 'Mouse: drag to look around, scroll to zoom in or out.'],
      ['Trong hội thoại: Space hoặc Enter để đọc tiếp, phím 1 hoặc 2 để chọn câu trả lời.', 'In conversations: Space or Enter to continue, 1 or 2 to pick an answer.'],
      ['Cảm ứng: đặt ngón cái nửa trái màn hình để hiện cần đi, đẩy hết cỡ để chạy.', 'Touch: put your thumb on the left half for the movement stick; push it all the way to run.'],
      ['Kéo ngón ở nửa phải để nhìn quanh, chụm hoặc mở hai ngón để phóng to thu nhỏ.', 'Drag on the right half to look around; pinch to zoom.'],
      ['Các nút bên phải: nhảy, tương tác, lên xe, còi; nút trò chuyện và câu nói nhanh ở góc màn hình.', 'Buttons on the right: jump, interact, ride, horn; chat and quick phrases sit in a corner.'],
    ],
    tip: ['Trên điện thoại, xoay ngang màn hình cho rộng. Để phố chạy mượt, camera trên điện thoại và máy nhẹ chỉ lùi ra xa tới một mức vừa phải.',
      'On a phone, turn it sideways for more room. To keep things smooth, the camera on phones and light devices only pulls back so far.'],
  },
  {
    id: 'dien-thoai', icon: 'u3-phone', title: ['Điện thoại trong phố', 'Your in-city phone'],
    steps: [
      ['Bấm P hoặc chạm nút điện thoại để mở; Esc hoặc nút đóng để cất đi.', 'Press P or tap the phone button to open it; Esc or the close button puts it away.'],
      ['Màn hình chính có các ứng dụng: Bản đồ, Nhiệm vụ, Tin nhắn, Bạn bè, Ví & cửa hàng, Sổ tem, Thiên phú, Hội, Nhà, Quán, Hoạt động, Máy ảnh, Tủ đồ, Cẩm nang và Cài đặt.',
        'The home screen holds Map, Quests, Messages, Friends, Wallet & shop, Stamp book, Talents, Club, Home, Food stall, Activities, Camera, Wardrobe, Guide and Settings.'],
      ['Trên điện thoại và máy tính bảng, điện thoại trong phố trượt lên từ dưới với bốn thẻ: Bản đồ, Nhiệm vụ, Liên lạc và Thêm. Kéo thanh nhỏ phía trên để mở nửa hoặc cả màn; xoay ngang thì nó nằm gọn bên phải.',
        'On phones and tablets, the in-city phone slides up from below with four tabs: Map, Quests, Contacts and More. Drag the small handle to open it halfway or full screen; turned sideways, it sits neatly on the right.'],
      ['Sổ tem ghi những nơi bạn đã ghé; Nhiệm vụ cho biết việc đang làm.', 'The stamp book records places you have visited; Quests shows what you are working on.'],
      ['Cài đặt: chọn chất lượng hình (Tự động, Nhẹ, Vừa, Đầy đủ), âm thanh, ngôn ngữ và phím điều khiển.', 'Settings: picture quality (Auto, Lite, Balanced, Full), sound, language and controls.'],
    ],
    tip: ['Máy nóng hoặc giật? Vào Cài đặt chọn Nhẹ — phố vẫn đẹp mà nhẹ hơn hẳn.', 'Device hot or stuttering? Choose Lite in Settings; the city still looks good and runs much lighter.'],
  },
  {
    id: 'ban-do', icon: 'u3-map', title: ['Bản đồ & đi lại', 'Map and getting around'],
    steps: [
      ['Bấm M hoặc mở ứng dụng Bản đồ. Tìm tên địa danh hoặc chạm một điểm trên bản đồ.', 'Press M or open the Map app. Search for a landmark or tap a spot on the map.'],
      ['Chọn “Chỉ đường”: đường đi hiện trên phố, đi lệch thì tự tính lại.', 'Choose “Directions”: the route appears in the streets and recalculates if you stray.'],
      ['Cần xe? Bấm nút gọi xe (trên màn hình hoặc trong Bản đồ): xe máy của bạn dừng ngay trước mặt. Đứng trên đất liền khi gọi.', 'Need a ride? Press the call-vehicle button (on screen or in Map) and your motorbike pulls up in front of you. Stand on land when you call.'],
      ['Đến gần xe, xích lô hoặc thuyền rồi bấm E (hoặc nút lên xe) để lên; bấm lại để xuống. Bấm cùng nút gọi để cất xe.', 'Walk up to your bike, a cyclo or a boat and press E (or the ride button) to get on; press again to get off. Press the call button again to park it.'],
    ],
    tip: ['Phố có đèn đỏ, đường một chiều và người đi bộ — đi chậm ở nút giao, nhất là quanh Nhà hát lớn.', 'Streets have red lights, one-way roads and pedestrians; slow down at junctions, especially around the Opera House.'],
  },
  {
    id: 'kiem-tien', icon: 'u3-briefcase', title: ['Việc làm & kiếm tiền', 'Work and earning'], badge: 'soon',
    steps: [
      ['Mở ứng dụng Quán, tới vỉa hè Chợ Sắt, dựng xe đẩy và chọn món Hải Phòng muốn bán.', 'Open the Food stall app, go to the Chợ Sắt pavement, set up a cart and choose a Hải Phòng dish to sell.'],
      ['Nấu và phục vụ khách; tiền bán được đi thẳng vào Ví.', 'Cook and serve; your takings go straight into your wallet.'],
      ['Câu được cá thì mang ra chợ bán thêm.', 'Caught some fish? Sell them at the market for extra.'],
      ['Các nghề trong phố như giao hàng, chở khách, hướng dẫn viên, chụp ảnh… đang được hoàn thiện và sẽ mở dần.', 'City jobs such as delivery, passenger rides, guiding and photography are being finished and will open step by step.'],
    ],
    tip: ['Quán có mức thu tối đa mỗi ngày — bán đều tay mỗi hôm sẽ lời hơn ngồi cả ngày.', 'The stall has a daily earnings cap, so a little every day beats one long shift.'],
  },
  {
    id: 'vi-cua-hang', icon: 'u3-wallet', title: ['Ví, cửa hàng & trang phục', 'Wallet, shops and outfits'], badge: 'online',
    steps: [
      ['Mở “Ví & cửa hàng” để xem số dư và mua đồ.', 'Open “Wallet & shop” to see your balance and buy things.'],
      ['Bấm B hoặc mở Tủ đồ để thay trang phục; đồ mới mua sẽ nằm ở đây.', 'Press B or open the Wardrobe to change outfits; new items land here.'],
      ['Một số cửa hàng và quán trong phố vào được — xem danh sách nơi vào được trong Bản đồ.', 'Some shops and eateries can be entered; see the list of enterable places in Map.'],
    ],
    tip: ['Phố Cảng chỉ dùng tiền trong phố. Không có gì bán bằng tiền thật — ai hỏi mua bán tài khoản hay tiền là lừa đảo.', 'Phố Cảng only uses in-city money. Nothing is sold for real money; anyone offering to buy or sell accounts or money is a scammer.'],
  },
  {
    id: 'nha-quan', icon: 'u3-home', title: ['Nhà & quán của bạn', 'Your home and food stall'],
    steps: [
      ['Mở ứng dụng Nhà để vào căn phòng riêng.', 'Open the Home app to enter your own room.'],
      ['Chọn món nội thất rồi đặt, xoay cho vừa ý.', 'Pick furniture, then place and turn it until it feels right.'],
      ['Ứng dụng Quán: dựng xe đẩy ở Chợ Sắt, nhập nguyên liệu, nấu rồi bán (xem mục Việc làm & kiếm tiền).', 'Food stall app: set up your cart at Chợ Sắt, buy ingredients, cook and sell (see Work and earning).'],
    ],
    tip: ['Bày nhà xong thì chụp một tấm bằng Máy ảnh — ảnh lưu trên máy của bạn.', 'Done decorating? Take a picture with the Camera; it is saved on your device.'],
  },
  {
    id: 'thong-tha', icon: 'u3-activities', title: ['Một ngày thong thả', 'An easy day out'],
    steps: [
      ['Mở ứng dụng Hoạt động để thấy những việc đang có quanh bạn.', 'Open Activities to see what is happening around you.'],
      ['Ngồi cà phê vỉa hè, đánh cờ tướng ở vườn hoa Nhà hát hoặc bên hồ Tam Bạc, tập thể dục buổi sáng, đá cầu ở vườn hoa.', 'Sit at a pavement café, play xiangqi in the Opera House garden or by Tam Bạc lake, join morning exercise or kick a shuttlecock in the garden.'],
      ['Ra bờ nước câu cá; buổi chiều tìm bãi trống thả diều.', 'Fish from the waterfront; in the afternoon find an open field to fly a kite.'],
      ['Đóng tem ở các điểm check-in và chụp ảnh lưu niệm bằng Máy ảnh.', 'Collect stamps at check-in spots and take souvenir photos with the Camera.'],
    ],
    tip: ['Vài hoạt động chỉ có vào đúng giờ trong ngày theo giờ Việt Nam — sáng sớm và chiều muộn là lúc phố đông vui nhất.', 'Some activities only happen at certain times of day (Vietnam time); early morning and late afternoon are the liveliest.'],
  },
  {
    id: 'ban-be', icon: 'u3-friends', title: ['Hội, bạn bè, trò chuyện & mic', 'Clubs, friends, chat and voice'], badge: 'online',
    steps: [
      ['Bấm T (hoặc nút trò chuyện) để nhắn với người quanh bạn.', 'Press T (or the chat button) to talk to people near you.'],
      ['Mở Bạn bè để kết bạn bằng mã; bấm vào tên một người để Báo cáo hoặc Chặn.', 'Open Friends to add someone by code; tap a name to Report or Block.'],
      ['Mở Hội để lập hoặc tham gia một hội cùng bạn bè.', 'Open Club to start or join a club with friends.'],
      ['Mic: dành cho tài khoản đã liên kết, giữ V để nói. Tài khoản khách dùng câu nói nhanh (phím G).', 'Mic: for linked accounts; hold V to talk. Guest accounts use quick phrases (G key).'],
    ],
    tip: ['Người chơi dưới 18 tuổi nhắn riêng với người lớn chỉ bằng câu soạn sẵn, và mic với người lạ tắt sẵn — để ai cũng yên tâm dạo phố.', 'Players under 18 can only send preset phrases in private messages to adults, and the mic with strangers starts off, so everyone can wander safely.'],
  },
  {
    id: 'dia-danh', icon: 'u3-opera', title: ['Địa danh nên ghé', 'Places worth a visit'],
    list: [
      ['Nhà hát lớn Hải Phòng', 'Trái tim quảng trường, tối lên đèn rất đẹp.', 'The heart of the square, lovely when lit at night.'],
      ['Tượng đài Nữ tướng Lê Chân', 'Điểm hẹn quen gần Nhà hát.', 'A familiar meeting point near the Opera House.'],
      ['Quán hoa', 'Dãy ki-ốt hoa bên vườn hoa trung tâm.', 'Flower kiosks by the central garden.'],
      ['Hồ Tam Bạc', 'Lối dạo ven hồ, có bàn cờ cho ai muốn ngồi.', 'A lakeside walk with a chessboard for those who stay.'],
      ['Chợ Sắt', 'Khu chợ quen, nơi dựng xe đẩy bán hàng. Vỉa hè có ba sạp hải sản bày cá tươi.', 'The old market, where food carts set up. Three seafood stalls line the pavement.'],
      ['Trường THPT Ngô Quyền', 'Ngôi trường trăm tuổi, có cột cờ và trống trường.', 'A century-old school with its flagpole and drum.'],
      ['Nhà thờ chính tòa', 'Nằm giữa khu phố cũ.', 'In the middle of the old quarter.'],
      ['Bưu điện thành phố', 'Mặt tiền dễ nhận ra giữa phố.', 'A facade you will recognise at once.'],
      ['Bảo tàng Hải Phòng', 'Chỗ dừng chân tìm hiểu thành phố.', 'A stop to learn about the city.'],
      ['Ga Hải Phòng', 'Nhà ga của thành phố cảng.', 'The port city’s railway station.'],
      ['Cầu Hoàng Văn Thụ', 'Nhịp cầu vắt qua sông Cấm.', 'The bridge across the Cấm River.'],
      ['Cảng Hải Phòng', 'Mười chín con tàu neo dọc sông Cấm, tối sáng đèn hành trình. Ngắm từ cầu gỗ Bến Bính hoặc lái thuyền ra giữa sông.', 'Nineteen ships moored along the Cấm River, lit up at night. Watch from the Bến Bính wooden pier or take the boat out on the river.'],
    ],
    tip: ['Ghé quảng trường lúc tối: đèn mặt tiền các công trình và quầng đèn đường biến phố thành một bức tranh khác hẳn ban ngày.', 'Visit the square after dark: lit facades and glowing street lamps make the city look nothing like daytime.'],
    image: 'game-3.webp',
  },
  {
    id: 'su-kien', icon: 'u3-flag', title: ['Sự kiện: Về thăm trường Ngô Quyền', 'Event: back to Ngô Quyền school'], event: true,
    steps: [
      ['Tới hết 30/11, người mới vào phố xuất hiện ngay sân Trường THPT Ngô Quyền.', 'Until 30 November, new players arrive right in the yard of Ngô Quyền High School.'],
      ['Dạo quanh khuôn viên, ngắm cột cờ và dãy lớp; đến gần cửa lớp bấm E để vào.', 'Walk around the campus, see the flagpole and classrooms; press E at a classroom door to go in.'],
      ['Tìm chiếc trống trường và thử một hồi trống.', 'Find the school drum and give it a beat.'],
      ['Chụp ảnh kỷ niệm cùng bạn bè bằng Máy ảnh trước khi ra phố.', 'Take a souvenir photo with friends using the Camera before heading into town.'],
    ],
    tip: ['Ghé sân trường lúc chiều tối — có điều nhỏ dành cho người chịu để ý.', 'Drop by the school yard around dusk; there is a small surprise for those who look closely.'],
  },
  {
    id: 'an-toan', icon: 'u3-shield', title: ['An toàn & ứng xử', 'Safety and behaviour'],
    steps: [
      ['Không đưa số điện thoại, địa chỉ, mật khẩu hay mã đăng nhập cho ai, kể cả người tự nhận là quản lí.', 'Never share phone numbers, addresses, passwords or sign-in codes, even with someone claiming to be staff.'],
      ['Tôn trọng người khác: không chửi bới, quấy rối, lừa đảo hay lợi dụng lỗi.', 'Be kind: no abuse, harassment, scams or exploiting bugs.'],
      ['Gặp người làm phiền: bấm vào tên họ → Báo cáo hoặc Chặn.', 'If someone bothers you: tap their name → Report or Block.'],
      ['Phố Cảng dành cho người từ 16 tuổi. Đọc Quyền riêng tư và Điều khoản ở chân trang.', 'Phố Cảng is for ages 16+. Read Privacy and Terms in the footer.'],
    ],
    tip: ['Thấy lỗi có thể bị lợi dụng? Gửi ở trang Góp ý (mục Sửa lỗi) thay vì nói trong kênh chung.', 'Found a bug someone could abuse? Send it on the Ideas page (Bug fix) rather than in public chat.'],
  },
];

// Gỡ rối: mỗi mục là một câu hỏi mở/đóng. gpu ('black'|'slow'): gắn liên kết tới mục "Tăng tốc đồ hoạ" (GPUHELP2).
export const TROUBLE = [
  { q: ['Máy yếu, phố giật', 'Weak device, choppy city'], a: [
    ['Mở điện thoại → Cài đặt → chất lượng Nhẹ.', 'Open the phone → Settings → Lite quality.'],
    ['Đóng bớt thẻ và ứng dụng khác, cắm sạc nếu dùng máy tính xách tay.', 'Close other tabs and apps; plug in a laptop.'],
    ['Trên điện thoại, cài Phố Cảng lên màn hình chính để có thêm chỗ hiển thị (xem trang Tải về).', 'On a phone, add Phố Cảng to the home screen for more screen space (see Install).'],
  ] },
  { q: ['Màn hình đen hoặc rất chậm trên máy tính', 'Black screen or very slow on a computer'], gpu: 'black', a: [
    ['Trình duyệt có thể đang tắt tăng tốc đồ hoạ — bật lại theo hướng dẫn bên dưới rồi mở lại trình duyệt.', 'Your browser may have graphics acceleration turned off; turn it back on with the guide below and restart the browser.'],
    ['Cập nhật trình duyệt lên bản mới nhất.', 'Update your browser to the latest version.'],
  ] },
  { q: ['Tải lâu, đứng ở thanh tiến độ', 'Slow load, stuck on the progress bar'], gpu: 'slow', a: [
    ['Lần đầu cần tải nhiều nhất; những lần sau nhanh hơn vì máy đã giữ lại phần lớn.', 'The first visit downloads the most; later visits are faster because your device keeps most of it.'],
    ['Dùng mạng ổn định, chỉ mở một thẻ Phố Cảng. Nếu trang tự tải lại nhiều lần, chọn chất lượng Nhẹ khi được hỏi.', 'Use a steady connection and keep only one Phố Cảng tab. If the page reloads several times, choose Lite when asked.'],
  ] },
  { q: ['Không đăng nhập hoặc liên kết được tài khoản', 'Can’t sign in or link an account'], a: [
    [`Nếu đang mở trong ${CHAT_APP}, Facebook hay ứng dụng khác: chọn menu ⋯ → “Mở bằng trình duyệt”, rồi đăng nhập lại.`, `If you are inside ${CHAT_APP}, Facebook or another app: use the ⋯ menu → “Open in browser”, then sign in again.`],
    ['Thử lại trong cửa sổ thường (không ẩn danh) và cho phép cookie của trang.', 'Try again in a normal (not private) window and allow cookies for the site.'],
  ] },
  { q: ['Mất nhân vật', 'My character is gone'], a: [
    ['Đã liên kết tài khoản: ở trang đầu, bấm nút đăng nhập cạnh nút “Vào phố” và chọn đúng tài khoản cũ.', 'Linked account: on the home page, use the sign-in button next to “Enter the city” and pick the same account.'],
    ['Tài khoản khách chưa liên kết: nhân vật nằm trong trình duyệt cũ. Mở lại đúng trình duyệt, đúng máy đó; nếu đã xoá dữ liệu thì hiện chưa lấy lại được.', 'Unlinked guest: the character lives in the old browser. Open the same browser on the same device; if its data was cleared, it cannot be restored yet.'],
  ] },
  { q: ['Báo “chưa đủ tuổi”', '“Not old enough” message'], a: [
    ['Phố Cảng dành cho người từ 16 tuổi. Ô năm sinh cần năm (ví dụ 2005), không phải số tuổi.', 'Phố Cảng is for ages 16+. The birth-year box needs a year (for example 2005), not your age.'],
    ['Nếu chưa đủ 16 tuổi, hẹn bạn quay lại khi đủ tuổi nhé.', 'If you are under 16, we will be happy to see you when you are old enough.'],
  ] },
];

export const FAQ = [
  [['Có phải tải ứng dụng không?', 'Không. Phố Cảng chạy ngay trên trình duyệt. Muốn mở nhanh như ứng dụng thì thêm vào màn hình chính (trang Tải về).'],
    ['Do I need to install an app?', 'No. Phố Cảng runs in your browser. For quick access like an app, add it to your home screen (Install page).']],
  [['Có mất phí không?', 'Không. Vào phố miễn phí, và không có gì bán bằng tiền thật.'], ['Does it cost anything?', 'No. It is free, and nothing is sold for real money.']],
  [['Chơi một mình được không?', 'Được. Bạn tự dạo, câu cá, đánh cờ với người trong phố; lúc nào muốn thì nhắn với người chơi khác.'], ['Can I play on my own?', 'Yes. Wander, fish or play chess with city folk, and chat with other players whenever you like.']],
  [['Thời tiết trong phố thế nào?', 'Hiện phố luôn quang đãng; ngày và đêm theo giờ Việt Nam, tối là phố lên đèn.'], ['What is the weather like?', 'The sky is clear for now; day and night follow Vietnam time, and the city lights up after dark.']],
  [['Có trao đổi đồ với người khác được không?', 'Chưa. Hiện mỗi người tự kiếm và tự mua đồ của mình.'], ['Can I trade items with others?', 'Not yet. For now everyone earns and buys their own things.']],
  [['Tôi muốn góp ý hoặc báo lỗi?', `Vào trang Góp ý, hoặc ghé nhóm ${CHAT_APP} Phố Cảng để nói chuyện với mọi người.`], ['How do I send ideas or report a bug?', `Use the Ideas page, or drop by the Phố Cảng ${CHAT_APP} group to chat.`]],
];
