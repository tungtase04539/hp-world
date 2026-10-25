// Cẩm nang tonghop sau M-BATCH1 (25/10/2026); phát hành công khai vẫn do C2 quyết định.
const $ = id => document.getElementById(id);
const en = new URLSearchParams(location.search).get('lang') === 'en';
const lang = en ? 'en' : 'vi';
const t = (vi,english) => en ? english : vi;
const online = t('Mở khi chơi trực tuyến','Available when playing online');
const pending = t('Đang chuẩn bị tích hợp','Integration in progress');
const sections = [
 {id:'welcome',title:['Chào mừng tới Phố Cảng','Welcome to Phố Cảng'],body:[
  ['Phố Cảng là thành phố 3D lấy cảm hứng từ Hải Phòng, với đường phố và nhiều địa danh đặt theo bản đồ thật. Bạn có thể thong thả dạo phố, gặp người trong phố và khám phá từng góc quen.','Phố Cảng is a 3D city inspired by Hải Phòng (a port city in northern Vietnam). Streets and landmarks follow real map data. Walk at your own pace and explore familiar corners.'],
  ['Bản công khai hiện là cuộc dạo chơi một mình. Những mục có nhãn trực tuyến cần máy chủ và tài khoản đang hoạt động.','The public version is currently a solo walk. Sections marked online require an active server and account.']],image:'game-1.webp'},
 {id:'start',title:['Bắt đầu một ngày mới','Getting started'],body:[
  ['Nhấn Vào dạo phố, khai năm sinh để xác nhận từ 16 tuổi, chọn nhân vật nam hoặc nữ, rồi chờ thành phố sẵn sàng. Nút Bắt đầu chỉ sáng khi tải xong phần cần thiết.','Choose Enter the city, enter your birth year to confirm you are at least 16, select a character, then wait until the city is ready. The start button becomes available when essential content has loaded.'],
  ['Bản solo lưu dữ liệu thử trên thiết bị này. Khi bản trực tuyến mở, bạn có thể vào bằng khách và liên kết Google để giữ nhân vật trên tài khoản; dữ liệu solo không tự chuyển sang tài khoản.','Solo trial data stays on this device. When online play is available, you can enter as a guest and link Google to keep your character on an account; solo data does not move to that account automatically.']]},
 {id:'controls',title:['Điều khiển & màn hình','Controls and display'],body:[
  ['Máy tính: W/A/S/D hoặc phím mũi tên để đi, Shift để chạy, Space để nhảy (hoặc bấm còi khi lái), E để tương tác. P mở điện thoại, M mở Bản đồ, Esc lùi hoặc đóng. F1–F5 thu gọn năm cụm HUD; F6 thu gọn tất cả, F7 bật Đi dạo gọn. Các phím F đổi được trong cài đặt HUD.','Desktop: W/A/S/D or arrow keys to move, Shift to run, Space to jump (or honk while driving), E to interact. P opens the phone, M opens Map, and Esc goes back or closes. F1–F5 fold the five HUD groups; F6 folds all and F7 toggles a quieter walk view. HUD shortcuts can be changed in settings.'],
  ['Điện thoại: chạm nửa trái để hiện cần đi, kéo ngón bên phải để nhìn; nút ngữ cảnh ở bên phải giúp nhảy, tương tác hoặc lên xe. HUD gồm danh tính/ví, thời tiết/bản đồ nhỏ, sự kiện, nhiệm vụ và nút nhanh/chat. Xoay ngang nếu cảnh chật.','On touch screens, touch the left half for the movement stick and drag on the right to look around. Context buttons on the right handle jumping, interaction and vehicles. The HUD groups identity/wallet, weather/minimap, events, quests and quick actions/chat. Rotate to landscape if the view feels cramped.'],
  ['Máy cần trình duyệt có WebGL 2 và đủ bộ nhớ cho thế giới 3D. Nếu tải lâu, dùng chất lượng Nhẹ trong Cài đặt, giữ một thẻ game, đợi thanh tiến độ; nội dung xa sẽ tải dần. Trên trình duyệt hỗ trợ, dùng “Thêm vào màn hình chính” để mở như ứng dụng.','Use a browser with WebGL 2 and enough memory for a 3D world. For a slow load, choose Lite graphics in Settings, keep one game tab open and watch the loading bar; distant content loads later. On supported browsers, use “Add to Home Screen” to open it like an app.']]},
 {id:'phone',title:['Điện thoại trong game','The in-game phone'],body:[
  ['Điện thoại có Bản đồ, Danh bạ NPC đã gặp, Nhiệm vụ & sổ tay và Cài đặt. Ví solo cho phép thử/mua trang phục và nội thất. Hội, Tin nhắn, gara, vòng quay và cuộc gọi cần máy chủ trực tuyến hỗ trợ. Đồng hồ, thời tiết và trạng thái mạng nằm ở đầu máy.','The phone holds Map, contacts for NPCs you have met, Quests & notebook and Settings. The solo Wallet offers outfit and furniture purchases. Clubs, Messages, garages, the themed wheel and calls need an online server that supports them. Time, weather and network status appear at the top.'],
  ['Trong Cài đặt có chế độ giờ, đồ hoạ và thử mic tại máy. Thử mic chỉ kiểm thiết bị, không gửi tiếng nói.','Settings include time mode, graphics and a local microphone test. The test checks your device only; it sends no audio.']]},
 {id:'map',title:['Bản đồ & tìm đường','Map and directions'],body:[
  ['Mở bằng M hoặc ứng dụng Bản đồ. Tìm địa danh, chọn điểm đến và cách đi bộ, xe máy hoặc thuyền; xem đường, quãng đường và hướng đi. Bản đồ có lớp điểm, thu phóng và chế độ toàn màn hình.','Press M or open Map. Search for a landmark, choose a destination and a walking, driving or boat route; see the path, distance and direction. Map layers, zoom and full-screen mode are available.'],
  ['Khi đi lệch tuyến đủ xa, bản đồ tự tính lại từ chỗ bạn đang đứng. Tuyến xe tuân theo chiều đường.','If you move far enough off route, the map recalculates from your current position. Driving routes respect road direction.']],image:'game-2.webp'},
 {id:'travel',title:['Đi lại trong phố','Getting around'],body:[
  ['Bạn có thể đi bộ, thử xe máy, xe đạp và ô tô trong phố. Thuyền có tuyến trên bản đồ; xe ôm gọi từ Danh bạ NPC khi ở gần. Chú ý đèn đỏ, đường một chiều và người đi bộ.','You can walk or try motorbikes, bicycles and cars around town. Map also supports boat routes; a nearby motorcycle taxi can be called through NPC Contacts. Watch red lights, one-way streets and pedestrians.'],
  ['Xe sở hữu, thuê xe và gara gắn với kinh tế trực tuyến; trong bản solo, xe chỉ để thử đi lại.','Owned vehicles, rentals and garages belong to online play; solo vehicles are for exploring.']]},
 {id:'jobs',title:['Nghề & kiếm tiền','Jobs and earning'],online:true,body:[
  ['Bản trực tuyến có tám nhóm nghề, từ việc giao hàng đến công việc trong phố. Gặp người hướng dẫn nghề, xem việc trong điện thoại và nhận tiền game khi máy chủ xác nhận hoàn thành.','Online play has eight job groups, from deliveries to other city work. Meet a job guide, check tasks on the phone and receive game money when the server confirms completion.'],
  ['Bản solo giúp bạn làm quen phố và nhiệm vụ khám phá; tiền thử tại máy không chuyển thành số dư trực tuyến.','Solo play lets you learn the city through discovery tasks; local trial money does not transfer to an online balance.']]},
 {id:'wallet',title:['Ví, cửa hàng & trang phục','Wallet, shops and outfits'],body:[
  ['Ví theo dõi đồng trong game; cửa hàng bán đồ và trang phục, gara dành cho xe. Vòng quay chủ đề hiển thị tỉ lệ trước khi quay và có bảo hiểm nhận món hiếm, lượt miễn phí theo ngày và xử lý món trùng.','The wallet tracks in-game money; shops offer items and outfits, while the garage handles vehicles. The themed wheel shows its odds before a spin and includes a rare-item guarantee, a daily free spin and duplicate handling.'],
  ['Solo: thử/mua trang phục và nội thất, lưu tại máy. Gara và vòng quay cần máy chủ.','Solo: try and buy outfits and furniture, saved on this device. The garage and themed wheel require online play.'],
  ['Chỉ dùng tiền trong game. Phố Cảng không bán tiền hay lượt quay bằng tiền thật.','Only in-game money is used. Phố Cảng does not sell money or spins for real money.']]},
 // Nhà và Quán đã gộp; solo lưu tại máy, thao tác nhiều người cần máy chủ.
 {id:'home',title:['Nhà của tôi & Quán của tôi','My home and my food stall'],body:[
  ['Mở Nhà của tôi trong điện thoại để thử căn riêng và nội thất ở chế độ solo; bản trực tuyến có quyền ghé nhà bạn và lời mời.','Open My home on the phone to try a personal room and furniture in solo play; online play includes friend visits and invitations.'],
  ['Mở Quán trong điện thoại, tới lối Chợ Sắt để dựng xe đẩy, chọn trong tám món Hải Phòng, mua nguyên liệu rồi nấu và phục vụ. Solo lưu thử tại máy; việc mua của người khác cần máy chủ. Bản đồ có mục Địa điểm vào được: quán, cửa hàng và Trung tâm thương mại. Có thể thuê gian quán trong nhà tại cửa mặt phố; xe đẩy vẫn ở Chợ Sắt. TTTM dùng vị trí tạm trong khu trung tâm.','Open Food stall on the phone and visit Chợ Sắt (Iron Market) to set up a cart, choose from eight Hải Phòng dishes, buy ingredients, cook and serve. Solo trials stay on this device; purchases by other players need a server. The map lists enterable shops and a shopping centre. Rent an indoor food shop at a street entrance; carts remain at Chợ Sắt. The shopping centre uses a temporary central location.']]},
 {id:'life',title:['Một ngày thong thả','Everyday activities'],body:[
  ['Ghé cà phê, chơi cờ tướng, thể dục sáng hay đá cầu trong Hoạt động; vào Thú vui để câu cá, thả diều và đánh dấu điểm check-in. Bản solo có phần chơi với NPC và tiến độ lưu tại máy.','Stop for coffee, play xiangqi, join morning exercise or shuttlecock in Activities; open Leisure to fish, fly a kite and collect check-ins. Solo play includes NPC activities and locally saved progress.'],
  ['Chơi cùng người khác, ghi nhận thành tích và giao dịch dùng máy chủ. Một số hoạt động chỉ diễn ra đúng giờ Việt Nam hoặc khi thời tiết phù hợp.','Playing with others, recorded achievements and transactions require the server. Some activities happen only at the right Vietnam time or in suitable weather.']]},
 {id:'quests',title:['Nhiệm vụ, truyện & sự kiện','Quests, stories and events'],body:[
  ['Sổ tay chỉ việc đang làm và địa danh đã khám phá. Theo câu chuyện trong phố, thử nhiệm vụ ngày/tuần, hoạt động mùa và xem thành tựu khi chơi trực tuyến; phần thưởng được máy chủ xác nhận.','The notebook shows your active tasks and visited landmarks. Follow city stories, try daily and weekly tasks, seasonal activities and achievements online; the server confirms rewards.'],
  ['Ở bản solo, bắt đầu bằng nhặt hoa phượng, tìm địa danh và thử món ăn địa phương.','In solo play, begin by collecting fallen flamboyant flowers, finding landmarks and trying local food.']]},
 {id:'clubs',title:['Hội','Clubs'],online:true,body:[
  ['Lập hoặc gia nhập Hội để cùng làm việc, nhận công trạng và trang trí dấu hiệu của Hội. Quyền hội viên, quỹ, hoạt động chung và bảng mùa do máy chủ quản lý.','Create or join a club to work together, earn contribution points and decorate its insignia. Membership, treasury, shared activities and seasonal standings are managed by the server.']]},
 {id:'social',title:['Bạn bè, nhóm, chat & mic','Friends, groups, chat and voice'],online:true,body:[
  ['Bản trực tuyến có bạn bè, nhóm nhỏ, tin nhắn và trò chuyện khi quyền tài khoản cho phép. Mic cần cấp quyền trên thiết bị; cài đặt và độ tuổi quyết định cách bật. Bạn có thể chặn hoặc báo cáo người làm phiền.','Online play includes friends, small groups, messages and chat according to account permissions. The microphone needs device permission; settings and age determine how it can be enabled. You can block or report someone who bothers you.'],
  ['Đừng chia sẻ mật khẩu, địa chỉ hay số điện thoại trong chat. Nếu không muốn nói, bạn vẫn có thể dùng lời chào nhanh.','Do not share passwords, addresses or phone numbers in chat. Quick greetings remain available if you prefer not to speak.']]},
 {id:'clock',title:['Giờ, ngày đêm & thời tiết','Time, day and weather'],body:[
  ['Mặc định thành phố theo giờ Việt Nam (UTC+7): phố lên đèn khi trời tối và thời tiết đổi theo lịch. Trong Cài đặt có thể chọn giờ game tăng tốc để ngắm nhiều thời điểm.','By default the city follows Vietnam time (UTC+7): lights come on after dark and weather changes on a schedule. Settings also offer faster game time to see different hours.'],
  ['Thời gian của nhiệm vụ và thưởng trực tuyến vẫn theo giờ Việt Nam do máy chủ quyết định, dù bạn đổi cách hiển thị.','Online quest and reward times still follow Vietnam time set by the server, even if you change the display mode.']]},
 {id:'places',title:['Những nơi đáng ghé','Places to visit'],body:[
  ['Mở Bản đồ để tìm các điểm này; tên địa danh được giữ nguyên trong game. Khu chơi hiện tập trung quanh trung tâm Hải Phòng; Đồ Sơn, Hòn Dấu, Cát Bà và Vịnh Lan Hạ là thông tin địa danh ngoài khu dạo phố, không phải tuyến tham quan đã mở.','Use Map to find these places; their Vietnamese names stay unchanged. Play currently focuses on central Hải Phòng. Đồ Sơn, Hòn Dấu, Cát Bà and Vịnh Lan Hạ are information about places beyond the walkable area, not open sightseeing routes.']],list:[
  ['Nhà hát lớn Hải Phòng','Trái tim quảng trường trung tâm.','The landmark at the heart of the central square.'],
  ['Quán hoa','Dãy quán nhỏ bên vườn hoa.','Flower kiosks beside the garden.'],
  ['Tượng đài Nữ tướng Lê Chân','Điểm gặp gỡ gần Nhà hát.','A meeting place near the Opera House.'],
  ['Hồ Tam Bạc','Lối dạo ven hồ giữa phố.','A lakeside walk through the city.'],
  ['Chợ Sắt','Khu chợ quen của Hải Phòng.','A familiar Hải Phòng market.'],
  ['Nhà thờ chính tòa Hải Phòng','Nhà thờ giữa khu phố cũ.','The cathedral in the old streets.'],
  ['Bưu điện trung tâm','Một mặt tiền phố dễ nhận ra.','A recognizable city facade.'],
  ['Bảo tàng Hải Phòng','Điểm dừng chân tìm hiểu thành phố.','A stop for exploring the city’s past.'],
  ['Ga Hải Phòng','Ga đường sắt của thành phố.','The city railway station.'],
  ['Cầu Hoàng Văn Thụ','Nhịp cầu bắc qua sông Cấm.','An arching crossing over the Cấm River.'],
  ['Cầu Bính','Một lối qua sông rộng thoáng.','A broad river crossing.'],
  ['Cảng Hải Phòng','Không gian bến cảng bên sông.','The riverside port area.'],
  ['Bãi biển Đồ Sơn','Bờ biển ở phía nam thành phố.','A coast south of the city.'],
  ['Hải đăng Hòn Dấu','Ngọn đèn biển trên đảo.','A lighthouse on the island.'],
  ['Cát Bà & Vịnh Lan Hạ','Vùng đảo và vịnh ngoài khơi.','The island and bay offshore.']],image:'game-3.webp'},
 {id:'safety',title:['Cùng giữ phố vui & an toàn','Keep the city welcoming'],body:[
  ['Tôn trọng người khác, không quấy rối, lừa đảo hay lợi dụng lỗi game. Dùng Chặn/Báo cáo khi cần; gửi góp ý hoặc khiếu nại bằng nút Góp ý trong game. Các kênh cộng đồng Zalo và Discord sẽ có liên kết khi được công bố.','Respect others; avoid harassment, scams and exploiting bugs. Use Block/Report when needed, or send feedback and complaints through the in-game Feedback button. Zalo and Discord community links will appear when published.'],
  ['Đọc Chính sách dữ liệu và Điều khoản ở cuối trang trước khi tạo tài khoản. Ảnh check-in chỉ lưu trên thiết bị nếu bạn chọn chụp.','Read Privacy and Terms in the footer before creating an account. Check-in photos stay on your device when you choose to take one.']]},
 {id:'faq',title:['Hỏi đáp thường gặp','Frequently asked questions'],faq:[
  ['Tôi có cần tải ứng dụng không?','Không. Mở trang bằng trình duyệt có WebGL; nếu máy hỗ trợ, thêm trang vào màn hình chính.','Do I need an app?','No. Open the site in a WebGL browser; on supported devices, add it to your home screen.'],
  ['Vì sao chưa thấy bạn bè hoặc Hội?','Trang công khai là bản solo. Bạn bè và Hội cần máy chủ trực tuyến. Ví solo cho phép thử/mua trang phục và nội thất; gara và vòng quay cần trực tuyến.','Why can’t I see friends or Clubs?','The public site is solo. Friends and Clubs require online play. The solo Wallet lets you try and buy outfits and furniture; garages and the themed wheel require online play.'],
  ['Dữ liệu solo có chuyển sang tài khoản không?','Không tự chuyển. Bản solo lưu tại máy; tài khoản trực tuyến lưu riêng.','Will solo progress move to my account?','Not automatically. Solo progress stays on this device; online accounts are separate.'],
  ['Máy tải lâu thì làm gì?','Chọn chất lượng Nhẹ, dùng kết nối ổn định và đợi thanh tiến độ. Có thể thử tải lại nếu báo lỗi.','What if loading takes a while?','Choose Lite graphics, use a stable connection and watch the progress bar. Reload if an error appears.'],
  ['Tôi bị làm phiền thì làm gì?','Chặn hoặc báo cáo trong game; dùng Góp ý để gửi thêm chi tiết.','What if someone bothers me?','Block or report them in game; use Feedback for more detail.']]}
];
const ui = {vi:{top:'Cẩm nang cư dân mới',eyebrow:'Chào mừng tới Hải Phòng',intro:'Mới vào thành phố? Bắt đầu từ đây nhé. Cẩm nang này giúp bạn biết mình có thể làm gì, ở đâu và điều gì cần bản trực tuyến.',play:'Vào Phố Cảng ↗',edition:'Bản công khai hiện chơi một mình · Từ 16 tuổi',search:'Tìm nhanh trong cẩm nang',placeholder:'Ví dụ: bản đồ, xe máy…',back:'Về trang đầu',privacy:'Quyền riêng tư',terms:'Điều khoản',empty:'Không tìm thấy mục phù hợp.',photo:'Ảnh chụp trong game Phố Cảng'},en:{top:'New resident guide',eyebrow:'Welcome to Hải Phòng',intro:'New in town? Start here. This guide shows what you can do, where to go and which activities need online play.',play:'Enter Phố Cảng ↗',edition:'Public edition: solo play · Ages 16+',search:'Search this guide',placeholder:'Try: map, motorbike…',back:'Back to home',privacy:'Privacy',terms:'Terms',empty:'No matching sections.',photo:'Screenshot from Phố Cảng'}}[lang];
document.documentElement.lang=lang;
document.title=ui.top+' · Phố Cảng';
for(const [id,value] of Object.entries({topTitle:ui.top,eyebrow:ui.eyebrow,title:ui.top,intro:ui.intro,play:ui.play,edition:ui.edition,searchLabel:ui.search,back:ui.back,privacy:ui.privacy,terms:ui.terms,empty:ui.empty}))$(id).textContent=value;
$('search').placeholder=ui.placeholder;
$('language').textContent=en?'Tiếng Việt':'English';
$('language').href=en?'./':'?lang=en';
const toc=$('toc'),root=$('sections');
const create=(tag,text,parent)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;parent.append(el);return el;};
const lessons={welcome:'linh',controls:'walk',phone:'phone',map:'map',travel:'bicycle',jobs:'job-accept',wallet:'shop',home:'home-enter',life:'leisure',quests:'notebook',clubs:'club',social:'friend',clock:'clock',places:'landmark',safety:'feedback'};
for(const item of sections){
 const a=create('a',item.title[en?1:0],toc);a.href='#'+item.id;
 const card=create('section',null,root);card.className='section';card.id=item.id;
 if(item.online||item.pending){const badge=create('span',item.pending?pending:online,card);badge.className='badge';}
 create('h2',item.title[en?1:0],card);
 if(lessons[item.id]){const lesson=create('a',en?'Practice this lesson with Linh ↗':'Tập bước này cùng Linh ↗',card);lesson.href='../?lesson='+encodeURIComponent(lessons[item.id])+(en?'&lang=en':'');lesson.dataset.coach='guide.lesson.'+lessons[item.id];}
 for(const pair of item.body||[])create('p',pair[en?1:0],card);
 if(item.list){const ul=create('ul',null,card);for(const [name,vi,english] of item.list){const li=create('li',null,ul);create('strong',name+' — ',li);li.append(document.createTextNode(en?english:vi));}}
 if(item.faq)for(const [qVi,aVi,qEn,aEn] of item.faq){const details=create('details',null,card);create('summary',en?qEn:qVi,details);create('p',en?aEn:aVi,details);}
 if(item.image){const figure=create('figure',null,card);const img=create('img',null,figure);img.src='../assets/brand/'+item.image;img.loading='lazy';img.decoding='async';img.width=480;img.height=360;img.alt=ui.photo;create('figcaption',ui.photo,figure);}
}
const fold=s=>s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
function search(){const term=fold($('search').value.trim());let shown=0;for(const card of root.children){const hit=!term||fold(card.textContent).includes(term);card.hidden=!hit;toc.querySelector(`a[href="#${card.id}"]`).hidden=!hit;if(hit)shown++;}$('empty').hidden=shown>0;}
$('search').addEventListener('input',search);
if(location.hash){try{const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));target?.scrollIntoView();}catch{/* Ignore malformed external fragment; the guide is still readable. */}}
document.documentElement.classList.add('guide-ready');
