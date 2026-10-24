import * as THREE from 'three';
import { tx, onLangChange } from './i18n.js';
import { LM, LM_FACE, EXTRAS } from './mapdata.js';

// đầu cầu phía nam (gần trung tâm) — tính từ tâm/trục/nửa chiều dài way OSM
function bridgeEnd(b) {
  const e1 = [b.x + Math.sin(b.ang) * b.half, b.zc + Math.cos(b.ang) * b.half];
  const e2 = [b.x - Math.sin(b.ang) * b.half, b.zc - Math.cos(b.ang) * b.half];
  return e1[1] > e2[1] ? e1 : e2;
}
const binhEnd = bridgeEnd(EXTRAS.bridges[1]);

// vị trí biển chỉ dẫn: cạnh công trình thật (LM = tâm footprint OSM), lệch ra ngoài để không chắn lối
const P = {
  opera: [LM.opera[0] + 40, LM.opera[1] + 45],
  quanhoa: [LM.quanhoa[0] + 25, LM.quanhoa[1] + 14],
  lechan: [LM.lechan[0] + 20, LM.lechan[1] + 20],
  lake: [LM.lake[0], LM.lake[1] + 68],
  market: [LM.market[0] + 85, LM.market[1]], // phía ĐÔNG (bắc là sông Tam Bạc, nam là hồ — offset cũ +5,-75 rơi xuống sông h=-2.3)
  // Khoảng cách biển = nửa cạnh công trình theo LM_FACE + vài m (phản biện Đợt 2: 42/32/26 từng chôn biển trong nhà
  // hoặc đặt ra lòng đường sau khi LM_FACE đổi hướng). Kiểm bằng raycast từ trên xuống tại LM+F·d: phải chạm đất/vỉa hè.
  cathedral: [LM.cathedral[0] + LM_FACE.cathedral[0] * 27, LM.cathedral[1] + LM_FACE.cathedral[1] * 27],
  postoffice: [LM.postoffice[0] + LM_FACE.postoffice[0] * 24, LM.postoffice[1] + LM_FACE.postoffice[1] * 24],
  museum: [LM.museum[0] + LM_FACE.museum[0] * 22, LM.museum[1] + LM_FACE.museum[1] * 22],
  station: [LM.station[0] + 42, LM.station[1] + 8],
  // W3-F r5 (phản biện r2): cầu HVT dựng theo way OSM (bridges.js) — chân nhịp chính phía Hải Phòng ở x ≈ −50, z ≈ −905
  // (giữa 2 nút xoắn); neo cũ theo EXTRAS.bridges[0] (hộp thẳng cũ) lệch ~150 m về đông (123,−819). (−36,−915): đất 2,0,
  // không mặt phố/không dưới mặt cầu ±3 m, isFree (r5/probe.mjs signCand); diag() kiểm tiếp cận.
  bridge: [-36, -915],
  binhbridge: [binhEnd[0] + 22, binhEnd[1] + 20],
  port: [LM.port[0] - 340, LM.port[1] + 130],   // vỉa hè gạch xám cạnh đường vào cảng; (-320,+120) cũ bị nhà kho 10 m (mrg10_1,-3) đè (quét raycast Đợt 2)
  doson: [LM.doson[0], LM.doson[1]],
  hondau: [LM.hondau[0] + 22, LM.hondau[1] - 22], // đảo nhỏ — lệch về phía đất
  catba: [EXTRAS.catbaTown[0] - 90, EXTRAS.catbaTown[1] + 35],
  thptnq: [LM.thptnq[0] + LM_FACE.thptnq[0] * 58, LM.thptnq[1] + LM_FACE.thptnq[1] * 58],
  thcsnq: [LM.thcsnq[0] + LM_FACE.thcsnq[0] * 58, LM.thcsnq[1] + LM_FACE.thcsnq[1] * 58],
  thcstp: [LM.thcstp[0] + LM_FACE.thcstp[0] * 50, LM.thcstp[1] + LM_FACE.thcstp[1] * 50],
  dennghe: [LM.dennghe[0] + LM_FACE.dennghe[0] * 22, LM.dennghe[1] + LM_FACE.dennghe[1] * 22],
  dinhhk: [LM.dinhhk[0] + LM_FACE.dinhhk[0] * 22, LM.dinhhk[1] + LM_FACE.dinhhk[1] * 22],
  chuahang: [LM.chuahang[0] + LM_FACE.chuahang[0] * 25, LM.chuahang[1] + LM_FACE.chuahang[1] * 25],
  dentamky: [LM.dentamky[0] + LM_FACE.dentamky[0] * 22, LM.dentamky[1] + LM_FACE.dentamky[1] * 22],
  nhnn: [LM.nhnn[0] + LM_FACE.nhnn[0] * 42, LM.nhnn[1] + LM_FACE.nhnn[1] * 42],
  ubnd: [LM.ubnd[0] + LM_FACE.ubnd[0] * 26, LM.ubnd[1] + LM_FACE.ubnd[1] * 26],
  rap78: [LM.rap78[0] + LM_FACE.rap78[0] * 35, LM.rap78[1] + LM_FACE.rap78[1] * 35],
  nhaken: [LM.nhaken[0] + LM_FACE.nhaken[0] * 14, LM.nhaken[1] + LM_FACE.nhaken[1] * 14],
  // BV Hữu nghị Việt Tiệp (khoá 'bvviettiep', KHÔNG phải Cung VH 'viettiep' ở Lạch Tray): ngay TRONG cổng chính phố Nhà Thương — sân
  // giữa phòng thường trực (OSM 1390922497) và khối 1019670892; world.js khối 'bvviettiep' dựng cổng tại (−989,6, 547,7) quay đông.
  // Cột đặt SÁT TƯỜNG khối 1019670892 (~1,6 m), sau trụ nam cổng — KHÔNG giữa lối vào (ngõ trục way 934160145 chạy sát nhà thường trực).
  bvviettiep: [-993.0, 551.3],
};

// 15 địa danh đặc trưng — tọa độ thật từ dữ liệu OpenStreetMap (đã qua phép chiếu 1:10 + kính lúp trung tâm)
export const LANDMARKS = [
  {
    id: 'opera', x: P.opera[0], z: P.opera[1],
    name: { vi: 'Nhà hát lớn Hải Phòng', en: 'Hai Phong Opera House' },
    text: {
      vi: 'Xây năm 1904 theo phong cách Baroque với vật liệu chở từ Pháp sang. Mặt tiền vàng rực đối xứng hoàn hảo, các cột trắng kiểu Corinth, hơn 100 cửa. Trước nhà hát là quảng trường với đài phun nước và cột cờ Tổ quốc.',
      en: 'Built in 1904 in Baroque style with materials shipped from France. A perfectly symmetric golden façade, white Corinthian columns and over 100 doors. The square in front holds a fountain and the national flagpole.',
    },
    fact: {
      vi: '💡 Nhà hát được mô phỏng theo các nhà hát Paris — trái tim văn hóa của đất Cảng hơn một thế kỷ.',
      en: '💡 Modeled after Parisian theatres — the cultural heart of the Port City for over a century.',
    },
  },
  {
    id: 'quanhoa', x: P.quanhoa[0], z: P.quanhoa[1],
    name: { vi: 'Quán hoa', en: 'The Flower Kiosks' },
    text: {
      vi: 'Dải 5 quán hoa nhỏ xây năm 1944, mái ngói vẩy rồng cong vút kiểu đình làng Bắc Bộ trên bốn cột gỗ lim. Hơn 80 năm qua, đây là nơi người Hải Phòng mua hoa mỗi sáng — nét duyên riêng không nơi nào có.',
      en: 'Five little flower kiosks built in 1944, with curved dragon-scale tile roofs in northern communal-house style on ironwood columns. For 80+ years locals have bought flowers here each morning — a charm found nowhere else.',
    },
    fact: {
      vi: '💡 Hà Nội và TP.HCM đều không có công trình nào tương tự tồn tại lâu như vậy.',
      en: '💡 Neither Hanoi nor Ho Chi Minh City has anything quite like them.',
    },
  },
  {
    id: 'lechan', x: P.lechan[0], z: P.lechan[1],
    name: { vi: 'Tượng đài Nữ tướng Lê Chân', en: 'Lady General Le Chan Monument' },
    text: {
      vi: 'Tượng đồng cao 7,5m, nặng 19 tấn, khánh thành năm 2000, đặt trước Trung tâm Triển lãm. Nữ tướng Lê Chân là người khai phá vùng đất An Biên — tiền thân của Hải Phòng — và là biểu tượng tinh thần của thành phố.',
      en: 'A 7.5m, 19-ton bronze statue unveiled in 2000 before the Exhibition Center. Lady General Le Chan founded An Bien — the settlement that became Hai Phong — and remains the city\'s guardian symbol.',
    },
    fact: {
      vi: '💡 Bà là nữ tướng của Hai Bà Trưng từ thế kỷ thứ nhất — lễ hội đền Nghè tưởng nhớ bà mỗi tháng 2 âm lịch.',
      en: '💡 She served the Trung Sisters in the 1st century — the Nghe Temple festival honors her every year.',
    },
  },
  {
    id: 'lake', x: P.lake[0], z: P.lake[1],
    name: { vi: 'Hồ Tam Bạc', en: 'Tam Bac Lake' },
    text: {
      vi: 'Dải hồ dài giữa lòng thành phố, người Pháp cải tạo từ một nhánh sông năm 1885. Hai bờ là hàng phượng vĩ rực đỏ mỗi độ hè — đoạn đẹp nhất của "dải trung tâm" để dạo bộ buổi chiều.',
      en: 'A long ribbon of water downtown, remodeled by the French from a river branch in 1885. Its banks blaze with flamboyant trees each summer — the loveliest stretch of the "central strip" for an evening stroll.',
    },
    fact: {
      vi: '💡 Cứ tháng 5 về, mặt hồ như được viền bằng lửa đỏ của hoa phượng.',
      en: '💡 Come May, the lake seems rimmed with the red fire of flamboyant blooms.',
    },
  },
  {
    id: 'market', x: P.market[0], z: P.market[1],
    name: { vi: 'Chợ Sắt', en: 'Sat (Iron) Market' },
    text: {
      vi: 'Khu chợ nổi tiếng nhất Hải Phòng bên sông Tam Bạc, xây từ thời Pháp với khung thép — vì thế có tên "chợ Sắt". Từng là trung tâm buôn bán sầm uất nhất miền Bắc, "gì cũng có, từ cái kim đến chiếc tàu thủy".',
      en: 'Hai Phong\'s most famous market by the Tam Bac river, built in colonial times on an iron frame — hence "Iron Market". Once the North\'s busiest trading hub: "everything from a needle to a ship".',
    },
    fact: {
      vi: '💡 Câu xưa: "Chưa đi chợ Sắt, coi như chưa đến Hải Phòng".',
      en: '💡 Old saying: "You haven\'t seen Hai Phong until you\'ve been to Sat Market".',
    },
  },
  {
    id: 'cathedral', x: P.cathedral[0], z: P.cathedral[1],
    name: { vi: 'Nhà thờ chính tòa Hải Phòng', en: 'Hai Phong Cathedral' },
    text: {
      vi: 'Nhà thờ chính tòa Nữ Vương Rất Thánh Mân Côi xây năm 1880 theo lối Gothic, tháp chuông cao vút giữa khu phố cũ. Tiếng chuông nhà thờ đã điểm nhịp cho phố Cảng gần một thế kỷ rưỡi.',
      en: 'The Queen of the Rosary Cathedral, built in 1880 in Gothic style, its bell tower soaring over the old quarter. Its bells have marked time for the port town for nearly 150 years.',
    },
    fact: {
      vi: '💡 Đây là một trong những nhà thờ lớn cổ nhất miền Bắc Việt Nam.',
      en: '💡 One of the oldest cathedrals in northern Vietnam.',
    },
  },
  {
    id: 'postoffice', x: P.postoffice[0], z: P.postoffice[1],
    name: { vi: 'Bưu điện trung tâm', en: 'Central Post Office' },
    text: {
      vi: 'Tòa bưu điện kiểu thuộc địa Pháp với tường vàng, dãy cửa vòm trắng và đồng hồ lớn trên nóc — một trong những công trình cổ duyên dáng nhất của khu phố Pháp Hải Phòng.',
      en: 'A French-colonial post office with golden walls, white arched doorways and a big rooftop clock — one of the most graceful old buildings in Hai Phong\'s French quarter.',
    },
    fact: {
      vi: '💡 Khu phố quanh đây vẫn giữ nguyên quy hoạch bàn cờ người Pháp vẽ từ thế kỷ 19.',
      en: '💡 The surrounding streets still follow the 19th-century French grid plan.',
    },
  },
  {
    id: 'museum', x: P.museum[0], z: P.museum[1],
    name: { vi: 'Bảo tàng Hải Phòng', en: 'Hai Phong Museum' },
    text: {
      vi: 'Tòa nhà gạch đỏ kiểu Gothic thuộc địa xây năm 1919, nguyên là Ngân hàng Pháp-Hoa. Nay lưu giữ hàng vạn hiện vật kể chuyện vùng đất Cảng từ thuở Nữ tướng Lê Chân khai hoang.',
      en: 'A red-brick colonial-Gothic building from 1919, originally the Franco-Chinese Bank. It now holds tens of thousands of artifacts telling the Port City\'s story since Le Chan\'s founding days.',
    },
    fact: {
      vi: '💡 Kiến trúc mang cả nét Á Đông pha Gothic — hiếm thấy ở Việt Nam.',
      en: '💡 Its blend of East Asian and Gothic style is rare in Vietnam.',
    },
  },
  {
    id: 'station', x: P.station[0], z: P.station[1],
    name: { vi: 'Ga Hải Phòng', en: 'Hai Phong Railway Station' },
    text: {
      vi: 'Nhà ga kiểu Pháp khánh thành năm 1902, điểm cuối tuyến đường sắt Hà Nội – Hải Phòng lịch sử. Chuyến tàu LP luôn là cách lãng mạn nhất để đến thành phố Cảng.',
      en: 'A French-style station opened in 1902, terminus of the historic Hanoi–Hai Phong railway. The LP train remains the most romantic way to reach the Port City.',
    },
    fact: {
      vi: '💡 Tuyến đường sắt này do người Pháp xây từ 1901-1902, dài hơn 100km.',
      en: '💡 The line was built in 1901-02 and runs over 100km.',
    },
  },
  {
    id: 'bridge', x: P.bridge[0], z: P.bridge[1],
    name: { vi: 'Cầu Hoàng Văn Thụ', en: 'Hoang Van Thu Bridge' },
    text: {
      vi: 'Cây cầu vòm thép hiện đại bắc qua sông Cấm, khánh thành 2019, dáng như "cánh chim biển" sải cánh. Nhịp vòm chính dài 200m. Đứng trên cầu ngắm hoàng hôn trên sông Cấm là trải nghiệm không thể bỏ lỡ!',
      en: 'A modern steel arch over the Cam river, opened in 2019, shaped like a seabird spreading its wings, with a 200m main span. Sunset from the bridge is unmissable!',
    },
    fact: {
      vi: '💡 Hãy thử phóng xe máy qua cầu sang Thủy Nguyên nhé!',
      en: '💡 Try riding your motorbike across to Thuy Nguyen!',
    },
  },
  {
    id: 'binhbridge', x: P.binhbridge[0], z: P.binhbridge[1],
    name: { vi: 'Cầu Bính', en: 'Binh Bridge' },
    text: {
      vi: 'Cầu dây văng thanh thoát bắc qua sông Cấm, khánh thành 2005, từng là một trong những cầu dây văng đẹp nhất Đông Nam Á với hai trụ tháp cao vút và rừng dây cáp trắng.',
      en: 'An elegant cable-stayed bridge over the Cam river, opened in 2005 — once among Southeast Asia\'s most beautiful, with soaring pylons and a forest of white cables.',
    },
    fact: {
      vi: '💡 Cầu dài 1,3km, tĩnh không 25m cho tàu lớn qua lại bên dưới.',
      en: '💡 It is 1.3km long with 25m clearance for big ships below.',
    },
  },
  {
    id: 'port', x: P.port[0], z: P.port[1],
    name: { vi: 'Cảng Hải Phòng', en: 'Port of Hai Phong' },
    text: {
      vi: 'Cửa ngõ ra biển lớn nhất miền Bắc với lịch sử hơn 150 năm. Giàn cần cẩu và núi container hoạt động ngày đêm bên sông Cấm — chính nơi này cho thành phố cái tên "Thành phố Cảng".',
      en: 'Northern Vietnam\'s biggest gateway to the sea, over 150 years old. Cranes and container mountains work day and night along the Cam river — the port that named the "Port City".',
    },
    fact: {
      vi: '💡 Nghe tiếng còi tàu chưa? Đó là "giọng nói" của Hải Phòng đấy!',
      en: '💡 Hear the ship horn? That\'s the "voice" of Hai Phong!',
    },
  },
  {
    id: 'doson', x: P.doson[0], z: P.doson[1],
    name: { vi: 'Bãi biển Đồ Sơn', en: 'Do Son Beach' },
    text: {
      vi: 'Bán đảo nghỉ mát nổi tiếng từ đầu thế kỷ 20, cách trung tâm 20km. Đồi thông, bãi cát dài và sóng êm. Trên đỉnh đồi là biệt thự Bảo Đại — nơi nghỉ của vị vua cuối cùng. Bến Nghiêng dưới kia là nơi thuyền ra đảo Hòn Dấu.',
      en: 'A famous resort peninsula since the early 1900s, 20km from downtown — pine hills, long sand and gentle waves. On the hilltop sits Bao Dai Villa, retreat of the last emperor. Ben Nghieng pier below serves boats to Hon Dau island.',
    },
    fact: {
      vi: '💡 Lễ hội chọi trâu Đồ Sơn (9/8 âm lịch) đã có từ hàng trăm năm.',
      en: '💡 The centuries-old Do Son buffalo-fighting festival falls on the 9th day of the 8th lunar month.',
    },
  },
  {
    id: 'hondau', x: P.hondau[0], z: P.hondau[1],
    name: { vi: 'Hải đăng Hòn Dấu', en: 'Hon Dau Lighthouse' },
    text: {
      vi: 'Ngọn hải đăng do người Pháp xây năm 1892 trên đảo Hòn Dấu, được mệnh danh "mắt ngọc của Tổ quốc". Hơn 130 năm qua, đèn chưa tắt đêm nào, dẫn lối tàu thuyền vào cảng Hải Phòng.',
      en: 'Built by the French in 1892 on Hon Dau island and called the "pearl eye of the nation". For over 130 years its light has never missed a night, guiding ships into Hai Phong port.',
    },
    fact: {
      vi: '💡 Đèn chiếu xa tới 40km. Đảo còn có đền thờ Nam Hải Thần Vương linh thiêng.',
      en: '💡 Its beam reaches 40km. The island also holds the sacred South Sea King temple.',
    },
  },
  {
    id: 'catba', x: P.catba[0], z: P.catba[1],
    name: { vi: 'Cát Bà & Vịnh Lan Hạ', en: 'Cat Ba & Lan Ha Bay' },
    text: {
      vi: 'Hòn đảo lớn nhất vịnh Bắc Bộ với vườn quốc gia, thị trấn ven vịnh đầy nhà cao màu sắc, và vịnh Lan Hạ — hàng trăm đảo đá vôi nhấp nhô trên nước xanh ngọc, đẹp không kém Hạ Long mà yên bình hơn nhiều.',
      en: 'The largest island in the Gulf of Tonkin: a national park, a bayside town of tall colorful houses, and Lan Ha bay — hundreds of limestone karsts on jade water, as stunning as Ha Long but far more peaceful.',
    },
    fact: {
      vi: '💡 Cát Bà là Khu dự trữ sinh quyển thế giới, nhà của loài voọc Cát Bà chỉ còn ~70 cá thể.',
      en: '💡 A UNESCO biosphere reserve, home to the Cat Ba langur — only ~70 remain.',
    },
  },
  {
    id: 'thptnq', x: P.thptnq[0], z: P.thptnq[1],
    name: { vi: 'Trường THPT Ngô Quyền', en: 'Ngo Quyen High School' },
    text: {
      vi: 'Tiền thân là trường Bonnal do người Pháp lập năm 1920 — trường trung học lâu đời nhất Hải Phòng. Dãy nhà vàng kiểu Pháp với cửa chớp xanh đã đón hơn một thế kỷ học trò đất Cảng, trong đó có nhà văn Nguyên Hồng, Tổng Bí thư Nguyễn Văn Linh.',
      en: 'Founded in 1920 as the French Bonnal school — the oldest high school in Hai Phong. Its yellow colonial halls with green shutters have taught generations, including writer Nguyen Hong and Party leader Nguyen Van Linh.',
    },
    fact: {
      vi: '💡 Hơn 100 năm tuổi — ngôi trường cổ kính bậc nhất thành phố Cảng.',
      en: '💡 Over a century old — the most storied school of the Port City.',
    },
  },
  {
    id: 'thcsnq', x: P.thcsnq[0], z: P.thcsnq[1],
    name: { vi: 'Trường THCS Ngô Quyền', en: 'Ngo Quyen Secondary School' },
    text: {
      vi: 'Trường trung học cơ sở nằm giữa khu phố cũ quận Lê Chân, cạnh ngôi trường THPT trăm tuổi cùng tên. Sân trường rợp bóng phượng vĩ — loài hoa biểu tượng của Hải Phòng.',
      en: 'A secondary school in the old quarter of Le Chan district, neighboring the century-old high school of the same name. Its yard blazes with flamboyant trees — the city\'s signature bloom.',
    },
    fact: {
      vi: '💡 Mùa hè, phượng nở đỏ rực sân trường — mùa chia tay của học trò.',
      en: '💡 In summer the schoolyard turns red with phoenix flowers — farewell season.',
    },
  },
  {
    id: 'thcstp', x: P.thcstp[0], z: P.thcstp[1],
    name: { vi: 'Trường THCS Trần Phú', en: 'Tran Phu Secondary School' },
    text: {
      vi: 'Một trong những trường THCS trọng điểm của Hải Phòng bên dải trung tâm, gần hồ Tam Bạc. Nhiều thế hệ học sinh giỏi của thành phố đã trưởng thành từ đây.',
      en: 'One of Hai Phong\'s key secondary schools by the central strip, near Tam Bac lake. Generations of the city\'s top students grew up here.',
    },
    fact: {
      vi: '💡 Trường nằm ngay dải vườn hoa trung tâm — đi bộ vài phút tới hồ Tam Bạc.',
      en: '💡 Steps away from the central flower gardens and Tam Bac lake.',
    },
  },
  {
    id: 'dennghe', x: P.dennghe[0], z: P.dennghe[1],
    name: { vi: 'Đền Nghè', en: 'Nghe Temple' },
    text: {
      vi: 'Đền thờ Nữ tướng Lê Chân — người khai phá đất An Biên, tiền thân Hải Phòng. Ngôi đền đầu thế kỷ 20 với mái đắp rồng phượng, võng cuốn chạm trổ tinh xảo, là Di tích lịch sử quốc gia thiêng liêng bậc nhất thành phố.',
      en: 'The temple of Lady General Le Chan, founder of An Bien — the settlement that became Hai Phong. An early-20th-century shrine with dragon-phoenix roof crests, a most sacred national heritage site.',
    },
    fact: {
      vi: '💡 Lễ hội đền Nghè mùng 8 tháng 2 âm lịch là lễ hội truyền thống lớn nhất nội thành.',
      en: '💡 Its festival on the 8th day of the 2nd lunar month is downtown\'s biggest.',
    },
  },
  {
    id: 'dinhhk', x: P.dinhhk[0], z: P.dinhhk[1],
    name: { vi: 'Đình Hàng Kênh', en: 'Hang Kenh Communal House' },
    text: {
      vi: 'Đình cổ dựng năm 1719, thờ Ngô Quyền — vị vua đại phá quân Nam Hán trên sông Bạch Đằng năm 938. Tòa đại đình gỗ lim đồ sộ với 156 con rồng chạm khắc, không hai con nào giống nhau.',
      en: 'Built in 1719 to honor King Ngo Quyen, victor of the Bach Dang river battle of 938. Its massive ironwood hall carries 156 carved dragons — no two alike.',
    },
    fact: {
      vi: '💡 Nghệ thuật chạm khắc gỗ ở đây được xếp vào hàng đẹp nhất miền Bắc.',
      en: '💡 Its woodcarving ranks among the finest in northern Vietnam.',
    },
  },
  {
    id: 'chuahang', x: P.chuahang[0], z: P.chuahang[1],
    name: { vi: 'Chùa Dư Hàng', en: 'Du Hang Pagoda' },
    text: {
      vi: 'Phúc Lâm tự — ngôi chùa cổ nhất Hải Phòng, tương truyền có từ thời Tiền Lê (thế kỷ 10). Gác chuông ba tầng mái cong vút, vườn tháp cổ kính và bộ kinh Tràng A Hàm quý hiếm.',
      en: 'Phuc Lam pagoda — Hai Phong\'s oldest, tracing back to the 10th-century Early Le dynasty. A three-tiered bell tower with sweeping roofs, an ancient stupa garden and rare Buddhist scriptures.',
    },
    fact: {
      vi: '💡 Hơn 1000 năm tuổi — nơi khởi nguồn Phật giáo vùng duyên hải Bắc Bộ.',
      en: '💡 Over 1000 years old — a cradle of Buddhism on the northern coast.',
    },
  },
  {
    id: 'dentamky', x: P.dentamky[0], z: P.dentamky[1],
    name: { vi: 'Đền Tam Kỳ', en: 'Tam Ky Temple' },
    text: {
      vi: 'Ngôi đền bên hồ Tam Bạc thờ Quan lớn Tuần Tranh — vị thánh trong tín ngưỡng thờ Mẫu của người Việt. Cổng đá xám với tượng hộ pháp rực rỡ, nơi người dân đất Cảng cầu bình an mỗi dịp đầu năm.',
      en: 'A temple by Tam Bac lake honoring Quan Lon Tuan Tranh of the Mother Goddess faith. Grey stone gates with vivid guardian figures — where locals pray for peace each new year.',
    },
    fact: {
      vi: '💡 Tín ngưỡng thờ Mẫu của người Việt được UNESCO công nhận là di sản văn hóa phi vật thể.',
      en: '💡 The Mother Goddess faith is UNESCO-listed intangible heritage.',
    },
  },
  {
    id: 'nhnn', x: P.nhnn[0], z: P.nhnn[1],
    name: { vi: 'Ngân hàng Nhà nước', en: 'State Bank Building' },
    text: {
      vi: 'Tòa nhà Ngân hàng Đông Dương cũ xây đầu thế kỷ 20 — khối tân cổ điển bằng đá granite xám với hàng cột lớn và bậc thềm bề thế, một trong những công trình Pháp nguyên vẹn đẹp nhất Hải Phòng.',
      en: 'The former Bank of Indochina from the early 1900s — a grey granite neoclassical block with grand columns and stairs, among Hai Phong\'s best-preserved French buildings.',
    },
    fact: {
      vi: '💡 Tường đá granite dày cả mét — két bạc khổng lồ của xứ Đông Dương xưa.',
      en: '💡 Metre-thick granite walls — a giant vault of old Indochina.',
    },
  },
  {
    id: 'ubnd', x: P.ubnd[0], z: P.ubnd[1],
    name: { vi: 'UBND thành phố Hải Phòng', en: 'Hai Phong City Hall' },
    text: {
      vi: 'Trụ sở chính quyền thành phố bên đường Hoàng Diệu, giữa khu phố Pháp cũ. Tòa nhà kiểu thuộc địa mái đỏ với quốc kỳ tung bay — nơi điều hành thành phố Cảng gần 2 triệu dân.',
      en: 'The city government seat on Hoang Dieu street in the old French quarter — a red-roofed colonial building flying the national flag, running a port city of nearly two million.',
    },
    fact: {
      vi: '💡 Khu này tập trung các công sở từ thời Pháp — "khu hành chính" hơn trăm năm tuổi.',
      en: '💡 This has been the administrative quarter for over a century.',
    },
  },
  {
    id: 'rap78', x: P.rap78[0], z: P.rap78[1],
    name: { vi: 'Rạp Tháng Tám', en: 'August Cinema' },
    text: {
      vi: 'Rạp chiếu bóng lâu đời nhất Hải Phòng ngay trung tâm dải vườn hoa, tiền thân là rạp Eden thời Pháp. Bao thế hệ người Hải Phòng đã có buổi xem phim đầu tiên trong đời tại đây.',
      en: 'Hai Phong\'s oldest cinema at the heart of the central gardens, once the French-era Eden. Generations of locals saw their first film here.',
    },
    fact: {
      vi: '💡 Tên rạp kỷ niệm Cách mạng Tháng Tám 1945.',
      en: '💡 Named after the August Revolution of 1945.',
    },
  },
  {
    id: 'nhaken', x: P.nhaken[0], z: P.nhaken[1],
    name: { vi: 'Nhà Kèn', en: 'The Bandstand (Nha Ken)' },
    text: {
      vi: 'Lầu bát giác người Pháp dựng đầu thế kỷ 20 trong vườn hoa Nguyễn Du để đội kèn nhà binh hòa nhạc cuối tuần. Nay vẫn là sân khấu ngoài trời thân thuộc của các câu lạc bộ văn nghệ đất Cảng.',
      en: 'An octagonal bandstand built by the French in the early 1900s in Nguyen Du garden for weekend military-band concerts. It still hosts open-air performances today.',
    },
    fact: {
      vi: '💡 "Nhà Kèn" — cái tên dân dã có từ tiếng kèn đồng vang mỗi chiều chủ nhật xưa.',
      en: '💡 Its folk name means "Horn House", from the brass tunes of old Sunday afternoons.',
    },
  },
  {
    // nội dung TỰ VIẾT (21/10/2026); mốc 1905 + tên cũ "Bệnh viện Tiệp Khắc" đối chiếu nhiều nguồn báo/lịch sử địa phương
    id: 'bvviettiep', x: P.bvviettiep[0], z: P.bvviettiep[1],
    // nhãn tên nổi KHÔNG đặt trên cột (cột sát cổng, sprite 4,6 m cắt ngang xà + biển tên cổng 5,15 m, nửa chữ chui vào khối
    // 1019670892 cao 15 m): đặt (x, z) giữa khe nhìn thấy từ Nhà Thương (trên phòng thường trực 1 tầng, giữa dãy 3 tầng phía bắc
    // và khối 4 tầng phía nam; sát vạch cổng, TRƯỚC cây trong ngõ — đặt sâu 7 m thì tán cây che giữa chữ), cao h = 9 m trên nền
    // — dải chữ 8,3–9,7 m, trên đỉnh trụ cổng 6,25 m. Phản biện vòng 2, KNOWLEDGE §10.
    label: { x: -992.5, z: 543.0, h: 9.0 },
    name: { vi: 'Bệnh viện Hữu nghị Việt Tiệp', en: 'Viet Tiep Friendship Hospital' },
    text: {
      vi: 'Bệnh viện đa khoa tuyến cuối của thành phố, cổng chính ở số 1 phố Nhà Thương. Khởi đầu từ một nhà thương thời Pháp năm 1905 — con phố trước cổng mang luôn cái tên ấy. Các dãy nhà thấp mái ngói cũ nằm xen khối mới, bãi xe phía bắc rợp bóng cây.',
      en: 'The top-level general hospital of the city, main gate at No. 1 Nha Thuong street. It began as a French-era infirmary in 1905 — the street outside is still named after it ("Nha Thuong" = infirmary). Old tiled-roof wards stand among newer blocks, with a tree-shaded car park to the north.',
    },
    fact: {
      vi: '💡 Chữ "Tiệp" là Tiệp Khắc: bệnh viện từng mang tên Bệnh viện Tiệp Khắc nhờ chuyên gia và thiết bị nước bạn giúp xây dựng. Đừng nhầm với Cung Văn hoá Lao động Hữu nghị Việt Tiệp bên Lạch Tray!',
      en: '💡 "Tiep" stands for Czechoslovakia (Tiep Khac): it was once called the Czechoslovak Hospital after that country helped build and equip it. Not to be confused with the Viet Tiep Workers Cultural Palace on Lach Tray street!',
    },
  },
];

export function buildLandmarkSigns(scene, world) {
  // Biển Đồ Sơn: tâm bãi OSM là ĐỒI cao 43m (không tiếp cận được) — neo về đất khô sát bãi
  // cát thật do world dò ra (cùng khu ô dù + Bến Nghiêng). Minimap/quest dùng chung object nên theo luôn.
  if (world.dosonSign) {
    const ds = LANDMARKS.find((l) => l.id === 'doson');
    ds.x = world.dosonSign[0]; ds.z = world.dosonSign[1];
  }
  // canvas nhãn makeTextSprite rộng 512 px, chữ đậm 44 px căn giữa → tên dài (VD "Bệnh viện Hữu nghị Việt Tiệp" ~650 px) bị CẮT hai
  // đầu ("nh viện Hữu ng"). Đo bằng CÙNG phông world.makeTextSprite (giữ đồng bộ nếu đổi phông ở đó) → thu cỡ chữ cho vừa 488 px.
  const _mc = document.createElement('canvas').getContext('2d');
  const labelSize = (t) => { _mc.font = "bold 44px 'Segoe UI', sans-serif"; const w = _mc.measureText(t).width; return w > 488 ? Math.max(24, Math.floor(44 * 488 / w)) : 44; };
  const signs = [];
  for (const lm of LANDMARKS) {
    // ĐỢT 3: phố nhà THẬT (citygen) — biển nằm trong footprint thì dời ra chỗ trống gần nhất (minimap/quest dùng chung lm)
    // ĐỢT 3 W2-E: + khối/GLB địa danh đã khớp footprint (world.landmarkHit — va chạm đa giác LM_POLY/khối thủ tục): biển
    // không được nằm trong nhà; findFree dùng world.isFree → resolveCollisions đã bọc lmPush nên điểm mới tự né cả địa danh.
    // LMPROC (js/lm): địa danh tự dựng có thể dời biển khỏi lối cổng mới (world.lmProc.signMove[id] = [x, z]; ?lmproc=off ⇒ không có)
    const mv = world.lmProc && world.lmProc.signMove && world.lmProc.signMove[lm.id];
    if (mv) { lm.x = mv[0]; lm.z = mv[1]; }
    const inBld = (x, z) => (world.fabric && world.fabric.hit(x, z, 1.3)) || (world.landmarkHit && world.landmarkHit(x, z, 1.3));
    if (world.findFree && inBld(lm.x, lm.z)) { const q = world.findFree(lm.x, lm.z, 1.3, 30); lm.x = q[0]; lm.z = q[1]; }
    const y = world.groundHeight(lm.x, lm.z);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: 0x7a5230 })
    );
    post.position.set(lm.x, y + 1.1, lm.z);
    scene.add(post);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.2, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x2e6fa1 })
    );
    board.position.set(lm.x, y + 2.4, lm.z);
    scene.add(board);
    const icon = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    icon.position.set(lm.x, y + 2.4, lm.z + 0.09);
    scene.add(icon);
    // cột + bảng + icon dựng SAU freezeStatic (không gộp) = 3 draw call/địa danh ở MỌI khoảng cách → ẩn > 350 m như biển lẻ
    // (world.updateFarHide nhịp 0,5 s; nhãn sprite tên địa danh vẫn hiện từ xa). Vòng sửa 1 BV Việt Tiệp — KNOWLEDGE §10.
    if (world.farHideList) for (const m of [post, board, icon]) world.farHideList.push([m, lm.x, lm.z]);

    // nhãn tên: mặc định 4,6 m trên cột; lm.label {x, z, h} = chỗ/độ cao riêng (cột sát cổng/tường — vd BV Việt Tiệp)
    const L = lm.label, lx = L ? L.x : lm.x, lz = L ? L.z : lm.z, ly = L ? world.groundHeight(lx, lz) + L.h : y + 4.6;
    let sprite = world.makeTextSprite(tx(lm.name), { color: '#ffe9b8', size: labelSize(tx(lm.name)) });
    sprite.position.set(lx, ly, lz);
    scene.add(sprite);
    signs.push({ lm, sprite, y });
  }
  onLangChange(() => {
    for (const s of signs) {
      const ns = world.makeTextSprite(tx(s.lm.name), { color: '#ffe9b8', size: labelSize(tx(s.lm.name)) });
      ns.position.copy(s.sprite.position);
      scene.remove(s.sprite);
      s.sprite.material.map.dispose();
      s.sprite.material.dispose();
      scene.add(ns);
      s.sprite = ns;
    }
  });
  return signs;
}

// Run with the minimap at 10 Hz. World depth hides labels behind buildings/foliage.
const labelProjection = new THREE.Vector3();
export function updateLandmarkLabels(signs, camera, player, height) {
  const focal = height / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (const sign of signs) {
    const sprite = sign.sprite, distance = sprite.position.distanceTo(camera.position);
    labelProjection.copy(sprite.position).project(camera);
    const nearPlayer = Math.hypot(sprite.position.x-player.x, sprite.position.z-player.z) < 9;
    const visible = !nearPlayer && distance < 300 && labelProjection.z > -1 && labelProjection.z < 1 && Math.abs(labelProjection.x) < .78 && Math.abs(labelProjection.y) < .88;
    sprite.visible = visible;
    if (!visible) continue;
    sprite.material.depthTest = true; sprite.material.depthWrite = false;
    const pixels = Math.max(16, 30 - distance * .045);
    // Canvas text is 44/128 of the sprite height; cap the complete panel width too.
    const h = Math.min(pixels / (44/128), 180/4) * distance / focal;
    sprite.scale.set(h*4, h, 1);
  }
}
