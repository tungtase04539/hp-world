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
    name: { vi: 'Nhà hát lớn Hải Phòng', en: 'Nhà hát lớn Hải Phòng' },
    text: {
      vi: 'Nhà hát xây năm 1904, mặt tiền vàng và những hàng cột trắng nhìn ra quảng trường. Đi hết dải vườn hoa, bạn sẽ nhận ra tòa nhà ngay.',
      en: 'Built in 1904, the theatre faces the square with yellow walls and white columns. It is easy to pick out from the central gardens.',
    },
    fact: {
      vi: '💡 Thử nhìn mặt tiền từ bên kia quảng trường để thấy rõ bố cục đối xứng.',
      en: '💡 From across the square, the symmetry of the facade is easier to see.',
    },
  },
  {
    id: 'quanhoa', x: P.quanhoa[0], z: P.quanhoa[1],
    name: { vi: 'Quán hoa', en: 'Quán hoa' },
    text: {
      vi: 'Năm quán hoa nhỏ từ năm 1944 nằm dọc dải trung tâm. Mái ngói cong, cột gỗ và những bó hoa sát phố tạo nên một góc quen của Hải Phòng.',
      en: 'Five small flower kiosks dating from 1944 line the central gardens. Curved tiled roofs, wooden columns and flowers by the street make a familiar Hải Phòng corner.',
    },
    fact: {
      vi: '💡 Nhìn lên mái quán một chút: dáng mái gợi những ngôi đình Bắc Bộ.',
      en: '💡 Look up at the roofs: their curves recall northern Vietnamese communal houses.',
    },
  },
  {
    id: 'lechan', x: P.lechan[0], z: P.lechan[1],
    name: { vi: 'Tượng đài Nữ tướng Lê Chân', en: 'Tượng đài Nữ tướng Lê Chân' },
    text: {
      vi: 'Tượng đài Nữ tướng Lê Chân đứng trước Trung tâm Triển lãm, khánh thành năm 2000. Bức tượng đồng cao 7,5 m, nặng 19 tấn, gắn với câu chuyện về vùng đất An Biên.',
      en: 'Unveiled in 2000, the bronze monument to Lê Chân stands before the Exhibition Centre. It is 7.5 m tall and weighs 19 tonnes, recalling the story of An Biên.',
    },
    fact: {
      vi: '💡 Từ quảng trường, có thể tìm hiểu tiếp câu chuyện về Lê Chân ở Đền Nghè.',
      en: '💡 Đền Nghè is another place to learn about Lê Chân after visiting the square.',
    },
  },
  {
    id: 'lake', x: P.lake[0], z: P.lake[1],
    name: { vi: 'Hồ Tam Bạc', en: 'Hồ Tam Bạc' },
    text: {
      vi: 'Hồ Tam Bạc nằm giữa dải trung tâm, hai bờ có hàng phượng và lối đi bộ. Chiều xuống, ngồi ven hồ một lát là thấy nhịp phố chậm lại.',
      en: 'Tam Bạc Lake lies along the central strip, with flamboyant trees and paths on either side. In the afternoon, a short sit by the water offers a quieter view of the city.',
    },
    fact: {
      vi: '💡 Mùa phượng nở, nhìn dọc bờ hồ sẽ thấy những tán hoa đỏ soi xuống nước.',
      en: '💡 In flowering season, the red canopies reflect along the water.',
    },
  },
  {
    id: 'market', x: P.market[0], z: P.market[1],
    name: { vi: 'Chợ Sắt', en: 'Chợ Sắt' },
    text: {
      vi: 'Chợ Sắt bên sông Tam Bạc lấy tên từ kết cấu khung thép của khu chợ xưa. Nơi này gắn với chuyện mua bán đủ thứ đồ của nhiều thế hệ người Hải Phòng.',
      en: 'Chợ Sắt takes its name from the old market’s steel frame beside the Tam Bạc River. Generations of locals associate it with buying and selling all sorts of goods.',
    },
    fact: {
      vi: '💡 “Sắt” trong tên chợ nhắc tới kết cấu khung thép của khu chợ xưa.',
      en: '💡 “Sắt” (iron) in the name refers to the old market’s steel frame.',
    },
  },
  {
    id: 'cathedral', x: P.cathedral[0], z: P.cathedral[1],
    name: { vi: 'Nhà thờ chính tòa Hải Phòng', en: 'Nhà thờ chính tòa Hải Phòng' },
    text: {
      vi: 'Nhà thờ chính tòa Nữ Vương Rất Thánh Mân Côi có tháp chuông cao giữa khu phố cũ. Những đường nét Gothic khiến tòa nhà dễ nhận ra từ xa.',
      en: 'The Cathedral of Our Lady of the Rosary rises above the old quarter. Its bell tower and Gothic lines make it easy to recognise from a distance.',
    },
    fact: {
      vi: '💡 Nếu ghé xem bên ngoài, chừa lối cửa cho người ra vào nhé.',
      en: '💡 When looking from outside, leave the entrance clear for those coming and going.',
    },
  },
  {
    id: 'postoffice', x: P.postoffice[0], z: P.postoffice[1],
    name: { vi: 'Bưu điện trung tâm', en: 'Bưu điện trung tâm' },
    text: {
      vi: 'Bưu điện trung tâm có tường vàng, cửa vòm trắng và đồng hồ trên nóc. Giữa khu phố cũ, tòa nhà vẫn dễ nhận ra qua những chi tiết ấy.',
      en: 'Yellow walls, white arches and a rooftop clock mark the central post office. These details make it a familiar sight in the old quarter.',
    },
    fact: {
      vi: '💡 Đứng chếch bên kia đường để thấy cả dãy cửa vòm.',
      en: '💡 A view from across the street takes in the row of arches.',
    },
  },
  {
    id: 'museum', x: P.museum[0], z: P.museum[1],
    name: { vi: 'Bảo tàng Hải Phòng', en: 'Bảo tàng Hải Phòng' },
    text: {
      vi: 'Bảo tàng Hải Phòng nằm trong tòa nhà gạch đỏ xây năm 1919, trước là Ngân hàng Pháp-Hoa. Bên trong là những hiện vật kể chuyện vùng đất Cảng qua nhiều thời kỳ.',
      en: 'Hải Phòng Museum occupies a red-brick building from 1919, formerly the Franco-Chinese Bank. Its collections tell the port city’s story across different periods.',
    },
    fact: {
      vi: '💡 Mặt tiền có nhiều chi tiết nhỏ; ngắm từ dưới tán cây sẽ dễ thấy toàn cảnh hơn.',
      en: '💡 To take in the facade and its small details, try looking from beneath the trees.',
    },
  },
  {
    id: 'station', x: P.station[0], z: P.station[1],
    name: { vi: 'Ga Hải Phòng', en: 'Ga Hải Phòng' },
    text: {
      vi: 'Ga Hải Phòng khánh thành năm 1902, là điểm cuối tuyến đường sắt Hà Nội – Hải Phòng. Mặt tiền kiểu Pháp vẫn là hình ảnh quen với người đến thành phố bằng tàu.',
      en: 'Opened in 1902, Hải Phòng Station is the terminus of the Hà Nội–Hải Phòng railway. Train passengers arriving in Hải Phòng will recognise its French-style facade.',
    },
    fact: {
      vi: '💡 Tuyến Hà Nội – Hải Phòng dài hơn 100 km, được xây dựng trong những năm 1901–1902.',
      en: '💡 The Hà Nội–Hải Phòng line runs over 100 km and was built in 1901–1902.',
    },
  },
  {
    id: 'bridge', x: P.bridge[0], z: P.bridge[1],
    name: { vi: 'Cầu Hoàng Văn Thụ', en: 'Cầu Hoàng Văn Thụ' },
    text: {
      vi: 'Cầu Hoàng Văn Thụ bắc qua sông Cấm, khánh thành năm 2019. Vòm thép chính dài 200 m, dáng cong nổi rõ trên mặt sông.',
      en: 'Opened in 2019, Hoàng Văn Thụ Bridge crosses the Cấm River. Its 200 m main steel arch forms a clear curve above the water.',
    },
    fact: {
      vi: '💡 Từ lối công cộng ven sông có thể ngắm trọn dáng vòm cầu.',
      en: '💡 The public riverside offers a view of the bridge’s full arch.',
    },
  },
  {
    id: 'binhbridge', x: P.binhbridge[0], z: P.binhbridge[1],
    name: { vi: 'Cầu Bính', en: 'Cầu Bính' },
    text: {
      vi: 'Cầu Bính bắc qua sông Cấm, khánh thành năm 2005. Hai trụ tháp và những hàng dây văng tạo thành dáng cầu dễ nhận ra từ bờ sông.',
      en: 'Opened in 2005, Bính Bridge spans the Cấm River. Its twin towers and cable lines make a distinctive outline from the riverbank.',
    },
    fact: {
      vi: '💡 Cầu dài khoảng 1,3 km, với khoảng thông thuyền bên dưới cho tàu qua lại.',
      en: '💡 The bridge is about 1.3 km long, with clearance below for passing vessels.',
    },
  },
  {
    id: 'port', x: P.port[0], z: P.port[1],
    name: { vi: 'Cảng Hải Phòng', en: 'Cảng Hải Phòng' },
    text: {
      vi: 'Cảng Hải Phòng nằm bên sông Cấm, có những dãy cần cẩu và container. Công việc ở cảng diễn ra cả ngày lẫn đêm; từ khu vực công cộng ven sông, bạn có thể nhìn thấy một phần hoạt động ấy.',
      en: 'Cranes and containers line Hải Phòng’s port on the Cấm River. Work goes on day and night. From the public riverside, you can see some of that activity.',
    },
    fact: {
      vi: '💡 Còi tàu và tiếng máy từ bến là những âm thanh quen thuộc ven sông Cấm.',
      en: '💡 Ship horns and machinery are familiar sounds along the Cấm River.',
    },
  },
  {
    id: 'doson', x: P.doson[0], z: P.doson[1],
    name: { vi: 'Bãi biển Đồ Sơn', en: 'Bãi biển Đồ Sơn' },
    text: {
      vi: 'Đồ Sơn cách trung tâm khoảng 20 km, có đồi thông và những bãi biển dọc bán đảo. Trên đồi là biệt thự Bảo Đại; gần bờ có Bến Nghiêng, điểm đi thuyền ra Hòn Dấu.',
      en: 'About 20 km from the centre, Đồ Sơn has pine-covered hills and beaches along the peninsula. Bảo Đại Villa stands on a hill; Bến Nghiêng is a departure point for Hòn Dấu.',
    },
    fact: {
      vi: '💡 Muốn ra Hòn Dấu, tìm chuyến thuyền ở Bến Nghiêng nhé.',
      en: '💡 For Hòn Dấu, look for a boat departure from Bến Nghiêng.',
    },
  },
  {
    id: 'hondau', x: P.hondau[0], z: P.hondau[1],
    name: { vi: 'Hải đăng Hòn Dấu', en: 'Hải đăng Hòn Dấu' },
    text: {
      vi: 'Hải đăng Hòn Dấu được xây năm 1892 trên đảo Hòn Dấu. Ngọn đèn gắn với những chuyến tàu ra vào vùng biển Hải Phòng qua nhiều thế hệ.',
      en: 'Built in 1892 on Hòn Dấu Island, the lighthouse has guided generations of vessels through the waters off Hải Phòng.',
    },
    fact: {
      vi: '💡 Trên đảo còn có đền thờ Nam Hải Thần Vương.',
      en: '💡 The island also has a temple dedicated to Nam Hải Thần Vương.',
    },
  },
  {
    id: 'catba', x: P.catba[0], z: P.catba[1],
    name: { vi: 'Cát Bà & Vịnh Lan Hạ', en: 'Cát Bà & Vịnh Lan Hạ' },
    text: {
      vi: 'Cát Bà có vườn quốc gia, thị trấn ven biển và vịnh Lan Hạ với nhiều đảo đá vôi. Một chuyến đi có thể bắt đầu bằng dạo bến, ngắm vịnh rồi dành thời gian thăm rừng.',
      en: 'Cát Bà brings together a national park, a seaside town and the limestone islands of Lan Hạ Bay. A visit can take in the waterfront, the bay and the forest.',
    },
    fact: {
      vi: '💡 Cát Bà là khu dự trữ sinh quyển thế giới và nơi sinh sống của loài voọc Cát Bà quý hiếm.',
      en: '💡 Cát Bà is a world biosphere reserve and home to the rare Cát Bà langur.',
    },
  },
  {
    id: 'thptnq', x: P.thptnq[0], z: P.thptnq[1],
    name: { vi: 'Trường THPT Ngô Quyền', en: 'Trường THPT Ngô Quyền' },
    text: {
      vi: 'Trường THPT Ngô Quyền có tiền thân là trường Bonnal, thành lập năm 1920. Dãy nhà vàng và cửa chớp xanh gắn với ký ức đi học của nhiều thế hệ ở Hải Phòng.',
      en: 'Ngô Quyền High School began as Bonnal School in 1920. Its yellow buildings and green shutters feature in the school memories of generations of Hải Phòng residents.',
    },
    fact: {
      vi: '💡 Ngôi trường đã đi qua hơn một thế kỷ giữa phố Cảng.',
      en: '💡 The school has been part of the port city for over a century.',
    },
  },
  {
    id: 'thcsnq', x: P.thcsnq[0], z: P.thcsnq[1],
    name: { vi: 'Trường THCS Ngô Quyền', en: 'Trường THCS Ngô Quyền' },
    text: {
      vi: 'Trường THCS Ngô Quyền nằm trong khu phố cũ quận Lê Chân, gần trường THPT cùng tên. Sân có bóng phượng, một hình ảnh quen của trường học Hải Phòng.',
      en: 'Ngô Quyền Secondary School sits in the old Lê Chân quarter near the high school of the same name. Flamboyant trees shade the grounds, a familiar school sight in Hải Phòng.',
    },
    fact: {
      vi: '💡 Hai trường cùng tên ở gần nhau; xem kỹ tên cấp học khi tìm đường nhé.',
      en: '💡 The two schools share a name and are close together. Check the school level when finding your way.',
    },
  },
  {
    id: 'thcstp', x: P.thcstp[0], z: P.thcstp[1],
    name: { vi: 'Trường THCS Trần Phú', en: 'Trường THCS Trần Phú' },
    text: {
      vi: 'Trường THCS Trần Phú nằm gần dải vườn hoa trung tâm và hồ Tam Bạc. Từ khu vực này có thể đi bộ sang hồ và những phố lân cận.',
      en: 'Trần Phú Secondary School is near the central gardens and Tam Bạc Lake. You can walk from here to the lake and the surrounding streets.',
    },
    fact: {
      vi: '💡 Từ dải vườn hoa gần trường, đi bộ một đoạn là tới hồ Tam Bạc.',
      en: '💡 Tam Bạc Lake is a short walk from the gardens near the school.',
    },
  },
  {
    id: 'dennghe', x: P.dennghe[0], z: P.dennghe[1],
    name: { vi: 'Đền Nghè', en: 'Đền Nghè' },
    text: {
      vi: 'Đền Nghè thờ Nữ tướng Lê Chân, gắn với câu chuyện về đất An Biên. Mái đắp rồng phượng và các mảng chạm là những chi tiết có thể ngắm kỹ khi ghé đền.',
      en: 'Đền Nghè honours Lê Chân and the story of An Biên. Dragon and phoenix roof ornaments and carved details reward a closer look.',
    },
    fact: {
      vi: '💡 Lễ hội đền Nghè diễn ra vào tháng 2 âm lịch.',
      en: '💡 The temple festival takes place in the second lunar month.',
    },
  },
  {
    id: 'dinhhk', x: P.dinhhk[0], z: P.dinhhk[1],
    name: { vi: 'Đình Hàng Kênh', en: 'Đình Hàng Kênh' },
    text: {
      vi: 'Đình Hàng Kênh thờ Ngô Quyền, có tòa đại đình bằng gỗ lim và nhiều hình rồng chạm khắc. Nhìn từng mảng chạm sẽ thấy những dáng rồng khác nhau.',
      en: 'Hàng Kênh Communal House honours Ngô Quyền. Its ironwood hall carries many dragon carvings, each with details worth looking at closely.',
    },
    fact: {
      vi: '💡 Thử chọn hai hình rồng gần nhau rồi so những nét chạm trên thân.',
      en: '💡 Compare two neighbouring dragons to see how their carved details differ.',
    },
  },
  {
    id: 'chuahang', x: P.chuahang[0], z: P.chuahang[1],
    name: { vi: 'Chùa Dư Hàng', en: 'Chùa Dư Hàng' },
    text: {
      vi: 'Chùa Dư Hàng còn gọi là Phúc Lâm tự, tương truyền có từ thời Tiền Lê. Gác chuông mái cong và vườn tháp tạo nên một khoảng yên giữa phố.',
      en: 'Dư Hàng Pagoda, also called Phúc Lâm, is traditionally traced to the Early Lê period. Its curved bell-tower roofs and stupa garden form a quiet space in the city.',
    },
    fact: {
      vi: '💡 Khi ghé chùa, đi nhẹ và giữ yên tĩnh nhé.',
      en: '💡 Walk gently and keep things quiet when visiting the pagoda.',
    },
  },
  {
    id: 'dentamky', x: P.dentamky[0], z: P.dentamky[1],
    name: { vi: 'Đền Tam Kỳ', en: 'Đền Tam Kỳ' },
    text: {
      vi: 'Đền Tam Kỳ bên hồ Tam Bạc thờ Quan lớn Tuần Tranh trong tín ngưỡng thờ Mẫu. Cổng đá và những tượng hộ pháp là nét dễ nhận ra khi đi ngang.',
      en: 'Tam Kỳ Temple by Tam Bạc Lake honours Quan Lớn Tuần Tranh within the Mother Goddess tradition. Its stone gate and guardian figures stand out from the street.',
    },
    fact: {
      vi: '💡 Tín ngưỡng thờ Mẫu của người Việt được UNESCO ghi danh là di sản văn hóa phi vật thể.',
      en: '💡 Vietnamese Mother Goddess worship is recognised by UNESCO as intangible cultural heritage.',
    },
  },
  {
    id: 'nhnn', x: P.nhnn[0], z: P.nhnn[1],
    name: { vi: 'Ngân hàng Nhà nước', en: 'Ngân hàng Nhà nước' },
    text: {
      vi: 'Tòa Ngân hàng Đông Dương cũ có mặt đá xám, hàng cột lớn và bậc thềm rộng. Công trình đầu thế kỷ 20 này nằm trong khu phố cũ Hải Phòng.',
      en: 'The former Bank of Indochina building has a grey stone facade, large columns and broad steps. It dates to the early twentieth century in Hải Phòng’s old quarter.',
    },
    fact: {
      vi: '💡 Nhìn từ bên ngoài có thể thấy rõ nhịp cột và những bậc thềm của tòa nhà.',
      en: '💡 The column spacing and broad steps are visible from outside.',
    },
  },
  {
    id: 'ubnd', x: P.ubnd[0], z: P.ubnd[1],
    name: { vi: 'UBND thành phố Hải Phòng', en: 'UBND thành phố Hải Phòng' },
    text: {
      vi: 'Trụ sở UBND thành phố nằm trên đường Hoàng Diệu, trong khu phố cũ. Mái đỏ và mặt tiền kiểu thuộc địa là những nét dễ nhận ra từ đường.',
      en: 'The city People’s Committee headquarters stands on Hoàng Diệu Street in the old quarter. Its red roof and colonial-style facade are visible from the street.',
    },
    fact: {
      vi: '💡 Khu phố quanh đây có nhiều công sở từ thời Pháp.',
      en: '💡 Several government office buildings in this quarter date from the French period.',
    },
  },
  {
    id: 'rap78', x: P.rap78[0], z: P.rap78[1],
    name: { vi: 'Rạp Tháng Tám', en: 'Rạp Tháng Tám' },
    text: {
      vi: 'Rạp Tháng Tám nằm bên dải vườn hoa trung tâm, từng mang tên Eden. Với nhiều người Hải Phòng, đây là nơi gắn với những buổi đi xem phim đầu tiên.',
      en: 'Tháng Tám Cinema stands beside the central gardens and was once called Eden. Many Hải Phòng residents remember early trips to the movies here.',
    },
    fact: {
      vi: '💡 Ghé dải vườn hoa, bạn có thể nhìn thấy rạp ngay bên phố.',
      en: '💡 You can spot the cinema from the central gardens.',
    },
  },
  {
    id: 'nhaken', x: P.nhaken[0], z: P.nhaken[1],
    name: { vi: 'Nhà Kèn', en: 'Nhà Kèn' },
    text: {
      vi: 'Nhà Kèn là lầu bát giác trong vườn hoa Nguyễn Du, dựng đầu thế kỷ 20. Từ nơi hòa nhạc của đội kèn xưa, công trình trở thành sân khấu ngoài trời quen thuộc.',
      en: 'Nhà Kèn is an octagonal bandstand in Nguyễn Du Garden, built in the early twentieth century. Once used by a brass band, it remains a familiar open-air stage.',
    },
    fact: {
      vi: '💡 Tên Nhà Kèn bắt nguồn từ những buổi hòa nhạc kèn đồng ở đây.',
      en: '💡 The name Nhà Kèn recalls the brass-band concerts once held here.',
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
    name: { vi: 'Bệnh viện Hữu nghị Việt Tiệp', en: 'Bệnh viện Hữu nghị Việt Tiệp' },
    text: {
      vi: 'Bệnh viện Hữu nghị Việt Tiệp có cổng chính trên phố Nhà Thương. Khởi đầu từ một nhà thương năm 1905, nơi đây có các dãy nhà mái ngói cũ xen những khối nhà mới.',
      en: 'Việt Tiệp Friendship Hospital has its main entrance on Nhà Thương Street. It began as an infirmary in 1905; older tiled-roof buildings stand alongside newer blocks.',
    },
    fact: {
      vi: '💡 Bệnh viện và Cung Văn hóa Lao động Hữu nghị Việt Tiệp là hai địa điểm khác nhau.',
      en: '💡 The hospital and the Việt Tiệp Workers’ Cultural Palace are separate places.',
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
  // Đo bằng cùng Be Vietnam Pro 600 mà atlas dùng; tên dài được thu cỡ để pill vẫn có khoảng thở.
  const _mc = document.createElement('canvas').getContext('2d');
  const labelSize = (t) => { _mc.font = '600 44px "Be Vietnam Pro", system-ui, sans-serif'; const w = _mc.measureText(t).width; return w > 488 ? Math.max(24, Math.floor(44 * 488 / w)) : 44; };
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
    const baseY = world.groundHeight(lm.x, lm.z);
    // Đồ Sơn nằm ngoài lưới mịn: gh tại chân khác mặt tam giác 200/400 m đang vẽ.
    // Chỉ neo vào ground khi nó hiện; HLOD có thể ẩn tấm này và cắt vị trí bãi
    // thành nước bằng alpha. Không lấy tấm đã ẩn làm nền rồi treo biển trên biển.
    const terrain = lm.id === 'doson' ? scene.getObjectByName('ground') : null;
    const ray = terrain ? new THREE.Raycaster(new THREE.Vector3(lm.x, 1000, lm.z), new THREE.Vector3(0, -1, 0)) : null;
    const signY = () => {
      if (!terrain || !terrain.visible) return baseY;
      terrain.updateWorldMatrix(true, false);
      const hit = ray.intersectObject(terrain, false)[0];
      return hit ? Math.max(baseY, hit.point.y + 0.02) : baseY;
    };
    const y = signY();
    let post, board, icon;
    // Nhà Kèn publishes the same frame/icon in its static material buckets.
    // OFF and legacy hosts still construct their normal discovery board here.
    if (!(lm.id === 'nhaken' && (world.lmProc?.planned?.nhaken?.info?.signGeometry ?? world.lmProc?.built?.nhaken?.signGeometry) === 1)) {
    post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: 0x7a5230 })
    );
    post.position.set(lm.x, y + 1.1, lm.z);
    scene.add(post);
    board = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.2, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x2e6fa1 })
    );
    board.position.set(lm.x, y + 2.4, lm.z);
    scene.add(board);
    icon = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    icon.position.set(lm.x, y + 2.4, lm.z + 0.09);
    scene.add(icon);
    // cột + bảng + icon dựng SAU freezeStatic (không gộp) = 3 draw call/địa danh ở MỌI khoảng cách → ẩn > 350 m như biển lẻ
    // (world.updateFarHide nhịp 0,5 s; nhãn sprite tên địa danh vẫn hiện từ xa). Vòng sửa 1 BV Việt Tiệp — KNOWLEDGE §10.
    if (world.farHideList) for (const m of [post, board, icon]) world.farHideList.push([m, lm.x, lm.z]);
    }

    // nhãn tên: mặc định 4,6 m trên cột; lm.label {x, z, h} = chỗ/độ cao riêng (cột sát cổng/tường — vd BV Việt Tiệp)
    const L = lm.label, lx = L ? L.x : lm.x, lz = L ? L.z : lm.z, ly = L ? world.groundHeight(lx, lz) + L.h : y + 4.6;
    let sprite = world.makeTextSprite(tx(lm.name), { color: '#ffe9b8', size: labelSize(tx(lm.name)) });
    sprite.position.set(lx, ly, lz);
    scene.add(sprite);
    const sign = { lm, sprite, y };
    signs.push(sign);
    if (terrain && world.updaters) {
      let wasVisible = terrain.visible;
      world.updaters.push(() => {
        if (terrain.visible === wasVisible) return;
        wasVisible = terrain.visible;
        const nextY = signY(), dy = nextY - sign.y;
        for (const m of [post, board, icon]) m.position.y += dy;
        if (!L) sign.sprite.position.y += dy;
        sign.y = nextY;
      });
    }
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
export function updateLandmarkLabels(signs, camera, player, height, occluders = []) {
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
    const screenHeight=h*focal/distance,screenWidth=screenHeight*4;
    const x=(labelProjection.x+1)*height*camera.aspect/2,y=(1-labelProjection.y)*height/2;
    for(const rect of occluders)if(x+screenWidth/2>rect.left&&x-screenWidth/2<rect.right&&y+screenHeight/2>rect.top&&y-screenHeight/2<rect.bottom){sprite.visible=false;break;}
  }
}
