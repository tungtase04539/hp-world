// tools/pano_loop/sign_generic.mjs — CHỮ BIỂN HIỆU CHUNG THEO LOẠI cho js/shopsigns.js.
//
// Quy tắc chủ dự án (CLAUDE.md, 21/10/2026): biển hiệu dùng TỪ CHUNG theo loại, KHÔNG tên kinh doanh thật. Catalog pano
// (audit/audit_enriched.json) chứa chữ đọc từ biển thật — tên cửa hàng, tên người ("PHỞ QUANG TRUNG", "HAIR SALON HUY ANH",
// "… BS. CHIẾN"). Bộ sinh gen_shopsigns.mjs giữ VỊ TRÍ biển nhưng chữ đi qua genericSign(): nhận loại hàng theo từ khoá →
// trả MỘT từ chung trong GENERIC_SIGN_WORDS; không nhận ra loại → từ chung chọn ổn định theo băm (không lộ tên gốc).
// Ngoại lệ duy nhất: LANDMARK_SIGNS — tên công trình/cơ quan công cộng biểu tượng của thành phố (giữ nguyên theo CLAUDE.md),
// không phải tên kinh doanh.
//
// tools/build_pages.mjs TỪ CHỐI DỰNG nếu js/shopsigns.js có chữ ngoài isAllowedSignText() — chữ mới phải thêm vào bảng ở đây
// (một từ CHUNG) chứ không phải tên riêng. Không import gì → dùng được trong node lẫn kiểm thử.

const L = '\\p{L}';
// từ/cụm đứng riêng (không dính chữ cái hai bên) — \b của JS không hiểu chữ có dấu tiếng Việt
const w = (alts) => new RegExp(`(?<!${L})(?:${alts})(?!${L})`, 'u');

// [regex, từ chung] — xét theo thứ tự, khớp đầu tiên thắng (cụ thể trước, chung sau).
export const SIGN_RULES = [
  [w('THIẾT BỊ Y TẾ|SÁCH Y HỌC'), 'THIẾT BỊ Y TẾ'],
  [w('THIẾT BỊ VỆ SINH'), 'THIẾT BỊ VỆ SINH'],
  [w('THIẾT BỊ NHÀ BẾP|BẾP TỪ|BẾP'), 'THIẾT BỊ NHÀ BẾP'],
  [w('CHĂN|GA GỐI|GỐI|ĐỆM|THẢM'), 'CHĂN GA GỐI ĐỆM'],
  [w('BƯU ĐIỆN'), 'BƯU ĐIỆN'],
  [w('TÀO PHỚ|TÀU HŨ'), 'CHÈ'],
  [w('TIỆN LỢI'), 'CỬA HÀNG TIỆN LỢI'],
  [w('ĐIỆN LỰC'), 'ĐIỆN LỰC'],
  [w('NGÂN HÀNG|NH TMCP|TMCP'), 'NGÂN HÀNG'],
  [w('BẢO HIỂM'), 'BẢO HIỂM'],
  [w('CẦM ĐỒ|CHUYỂN TIỀN|TÀI CHÍNH|TRẢ GÓP'), 'DỊCH VỤ TÀI CHÍNH'],
  [w('NHÀ THUỐC|HIỆU THUỐC|DƯỢC|PHARMACY|THUỐC'), 'NHÀ THUỐC'],
  [w('NHA KHOA|NHÀ KHOA|RĂNG|RĂNG-HÀM-MẶT'), 'NHA KHOA'],
  [w('KÍNH MẮT|MẮT KÍNH|EYEWEAR|ĐO MẮT|KHÚC XẠ|CONTACT LENS|DOLL EYES'), 'KÍNH MẮT'],
  [w('BỆNH VIỆN'), 'BỆNH VIỆN'],
  [w('PHÒNG KHÁM|CHUYÊN KHOA|CLINIC|KHÁM BỆNH|MEDIC|MEDIC PLAZA'), 'PHÒNG KHÁM'],
  [w('TRẠM Y TẾ|TRUNG TÂM Y TẾ|Y TẾ|HCDC'), 'TRẠM Y TẾ'],
  [w('NAIL|NAILS|NAIL-MI'), 'NAIL'],
  [w('THẨM MỸ|SPA|BEAUTY|MASSAGE|PHUN XĂM|TATTOO|COSMETIC|MỸ PHẨM|HÓA MỸ PHẨM'), 'MỸ PHẨM - SPA'],
  [w('HAIR|SALON|TÓC|CẮT-UỐN-NHUỘM|CẮT UỐN|GỘI|GỘI SẤY'), 'SALON TÓC'],
  [w('GIẶT LÀ|GIẶT|GIẶT GIÀY'), 'GIẶT LÀ'],
  [w('GIÀY|GIẦY|DÉP|SHOES'), 'GIÀY DÉP'],
  [w('ĐỒ LÓT|NỘI Y|UNDERWEAR'), 'ĐỒ LÓT'],
  [w('ÁO CƯỚI|CƯỚI|CƯỚI HỎI|THIỆP CƯỚI|LỄ THÀNH HÔN|HIẾU HỶ'), 'ÁO CƯỚI'],
  [w('ÁO DÀI|MAY ĐO|NHÀ MAY|TAILOR|VESTON|MAY MẶC|PHỤ LIỆU MAY|ĐỒNG PHỤC|MAY'), 'MAY ĐO'],
  [w('VÀNG MÃ|ĐỒ THỜ|TRẦM HƯƠNG'), 'ĐỒ THỜ'],
  [w('VÀNG|BẠC|KIM CƯƠNG|JEWELLERY|NỮ TRANG|ĐÁ QUÝ|GOLD|D-GOLD|SILVER'), 'VÀNG BẠC'],
  [w('ĐỒNG HỒ'), 'ĐỒNG HỒ'],
  [w('ĐIỆN THOẠI|MOBILE|SIM|THẺ|VIỄN THÔNG|WIFI'), 'ĐIỆN THOẠI'],
  [w('MÁY TÍNH|COMPUTER|GAMING|CYBER|CAMERA'), 'MÁY TÍNH'],
  [w('ĐIỆN NƯỚC'), 'ĐIỆN NƯỚC'],
  [w('ĐIỆN MÁY|ĐIỆN LẠNH|ĐIỀU HÒA|ELECTRIC|ĐIỆN TỬ|QUẠT|MÁY LỌC NƯỚC|ĐIỆN GIẢI|CHIẾU SÁNG|THIẾT BỊ ĐIỆN|CÁP ĐIỆN|ĐIỆN'), 'ĐIỆN MÁY'],
  [w('SỬA CHỮA|BẢO HÀNH|BẢO DƯỠNG|SỬA|SƠN/SỬA'), 'SỬA CHỮA'],
  [w('CHÌA KHÓA|KHÓA CỬA|KHẮC DẤU'), 'CHÌA KHÓA'],
  [w('LỐP XE|LỐP'), 'LỐP XE'],
  [w('Ô TÔ|ÔTÔ|OTO|AUTO|CAR WASH|TỰ LÁI|PHỤ TÙNG Ô TÔ'), 'Ô TÔ'],
  [w('XE ĐẠP ĐIỆN|XE ĐIỆN|XE ĐẠP'), 'XE ĐẠP ĐIỆN'],
  [w('XE MÁY|XE GA|XE SỐ|50CC'), 'XE MÁY'],
  [w('VÒNG BI|CÁP THÉP|THÉP|ỐNG NHỰA|NHÔM KÍNH|KEO|GẠCH|ĐÁ MÀI|ĐÁ SẠCH|XÂY DỰNG|XÂY LẮP|NHÀ THẦU|VẬT LIỆU|RÈM'), 'VẬT LIỆU XÂY DỰNG'],
  [w('NỘI THẤT|SOFA|HOME|GỖ|ĐỒ GIA DỤNG|GIA DỤNG|GỐM|TINH-SÀNH-SỨ'), 'NỘI THẤT'],
  [w('HOA TƯƠI|HOA LỤA|SHOP HOA|BONSAI|HOA THƠM|CÂY CẢNH'), 'HOA TƯƠI'],
  [w('ĐỒ CHƠI|TOYS'), 'ĐỒ CHƠI'],
  [w('MẸ & BÉ|BABY|KIDS|KIDS38|TRẺ EM|SỮA BỘT'), 'MẸ & BÉ'],
  [w('NHÀ SÁCH|SÁCH|TRUYỆN|BÁO|VĂN PHÒNG PHẨM|THƯ VIỆN'), 'NHÀ SÁCH'],
  [w('IN & QUẢNG CÁO|QUẢNG CÁO|IN ẤN'), 'IN ẤN'],
  [w('MẦM NON'), 'TRƯỜNG MẦM NON'],
  [w('TIỂU HỌC'), 'TRƯỜNG TIỂU HỌC'],
  [w('ANH NGỮ|IELTS|PTE|ENGLISH|NGOẠI NGỮ|TIẾNG TRUNG|EDU|ACADEMY|ĐÀO TẠO|LUYỆN THI|MYENGLISH'), 'TRUNG TÂM NGOẠI NGỮ'],
  [w('DỊCH THUẬT'), 'DỊCH THUẬT'],
  [w('VÉ MÁY BAY|TOUR|CATTOUR'), 'VÉ MÁY BAY'],
  [w('VẬN TẢI|VẬN CHUYỂN|CHUYỂN PHÁT|EXPRESS|SKYEXPRESS|POST|SHIP'), 'VẬN CHUYỂN'],
  [w('KHÁCH SẠN|HOTEL|APARTMENT|APARTMENTS|NHÀ KHÁCH|CÒN PHÒNG'), 'KHÁCH SẠN'],
  [w('KARAOKE'), 'KARAOKE'],
  [w('BILLIARD|BILLIARDS|BIDA|POKER'), 'BI-A'],
  [w('GYM|FITNESS|YOGA|PILATES|CẦU LÔNG|CÂU LẠC BỘ|CLUB'), 'THỂ THAO'],
  [w('THỂ THAO|SPORT|SPORTS|FOOTBALL|FAN SHOP'), 'THỂ THAO'],
  [w('PHỞ'), 'PHỞ'],
  [w('BÁNH ĐA CUA'), 'BÁNH ĐA CUA'],
  [w('BÚN|MIẾN'), 'BÚN'],
  [w('BÁNH MÌ|BÁNH MỲ'), 'BÁNH MÌ'],
  [w('CƠM'), 'CƠM'],
  [w('CHÁO'), 'CHÁO'],
  [w('LẨU|HOTPOT|LẦU'), 'LẨU'],
  [w('NƯỚNG|BBQ|STEAK'), 'QUÁN NƯỚNG'],
  [w('HẢI SẢN|CUA|CUA HẤP|NGAO|TÔM|CHẢ MỰC|CHẢ CÁ|BÀ CUA'), 'HẢI SẢN'],
  [w('CHÈ'), 'CHÈ'],
  [w('KEM|ICE CREAM|ICE DREAM'), 'KEM'],
  [w('TRÀ SỮA|TRÀ SỬA|MILK TEA'), 'TRÀ SỮA'],
  [w('CÀ PHÊ|CAFE|CAFÉ|COFFEE|COFFFEE|KAF'), 'CÀ PHÊ'],
  [w('TRÀ|TEA|TRÀ CHANH'), 'TRÀ'],
  [w('SINH TỐ|NƯỚC ÉP|GIẢI KHÁT|ĐỒ UỐNG|DRINKS|JUICE'), 'GIẢI KHÁT'],
  [w('BIA HƠI'), 'BIA HƠI'],
  [w('BIA|BEER|PUB|BAR|LOUNGE|RƯỢU'), 'BIA RƯỢU'],
  [w('NHÀ HÀNG|RESTAURANT|FOOD|FAST FOOD|ĂN VẶT|XÔI|NEM|NEM CHUA|PATE|PATÊ|BÁNH CUỐN|MÌ|SUSHI|SUSHIYA|GÀ RÁN|CHICKEN|ẨM|BÒ|THỊT BÒ|CHA CHÍA|BA CHỈ|GAN|CHIÊN'), 'QUÁN ĂN'],
  [w('BÁNH|BAKERY|CAKE|MỨT'), 'TIỆM BÁNH'],
  [w('GẠO|TẠP HÓA|TẠP|THỰC PHẨM|THỊT|GIA VỊ|ĐẶC SẢN|NƯỚC MẮM|YẾN SÀO|YẾN|NHÂN SÂM|HOA QUẢ|SẦU RIÊNG|TỰ CHỌN|BÁN BUÔN|ĐẠI LÝ SỈ|SỈ LẺ|SỈ|HÀNG NHẬT|XÁCH TAY|DINH DƯỠNG|SỮA'), 'TẠP HÓA'],
  [w('SIÊU THỊ|MART'), 'SIÊU THỊ'],
  [w('THỜI TRANG|FASHION|BOUTIQUE|CLOTHING|DRESS|OUTFIT|COLLECTION|CLOSET|MODA|QUẦN|ĐẦM|ACCESSORIES|DÂY LƯNG|VALI|BALO|TÚI|VA LY|MŨ NÓN|KHĂN|HÀNG HIỆU|AUTHENTIC'), 'THỜI TRANG'],
  [w('CHỢ'), 'CHỢ'],
  [w('CHÙA'), 'CHÙA'],
  [w('UBND|ỦY BAN|SỞ|BỘ|ĐẢNG ỦY|HỘI LIÊN HIỆP|LIÊN MINH|CẢNG VỤ|QUÂN CHỦNG|BỘ TƯ LỆNH|TRỤ SỞ|TRIỂN LÃM|MỸ THUẬT|KHU DÂN CƯ|KHU TẬP THỂ|DÂN CHỦ'), 'CƠ QUAN'],
  [w('CÔNG TY|CTY|TNHH|CỔ PHẦN|CP|COMPANY|DOANH NGHIỆP|TỔNG ĐẠI LÝ|NHÀ PHÂN PHỐI|VĂN PHÒNG|BUILDING|LUẬT|TƯ VẤN|PLAZA|TOWNHOUSE|THƯƠNG MẠI|SHOWROOM|BẢO VỆ|COMMERCIAL|BUSINESS'), 'VĂN PHÒNG CÔNG TY'],
  [w('CẤM ĐỖ|KHÔNG ĐỖ XE|KHU VỰC KHÔNG ĐỖ XE|LÀN XE Ô TÔ'), 'CẤM ĐỖ XE'],
];

// Công trình / cơ quan công cộng biểu tượng (CLAUDE.md: tên địa danh, công trình biểu tượng GIỮ NGUYÊN) — không phải tên
// kinh doanh. Chỉ thêm tên ĐỊA DANH công cộng, không bao giờ thêm tên cửa hàng.
export const LANDMARK_SIGNS = new Set([
  'HAIPHONG STATION',
  'NGO QUYEN SECONDARY SCHOOL',
  'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN',
  'TRAN PHU SECONDARY SCHOOL',
  'ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG',
  'HAI PHONG CITY PEOPLE’S COMMITTEE',
  'GA HẢI PHÒNG', 'CẢNG HẢI PHÒNG', 'CHỢ TAM BẠC', 'CHÙA PHỔ NHI', 'BƯU ĐIỆN TRUNG TÂM', 'UBND TP HẢI PHÒNG',
  'BỆNH VIỆN PHỤ SẢN HẢI PHÒNG', 'ỦY BAN NHÂN DÂN QUẬN HỒNG BÀNG', 'ỦY BAN NHÂN DÂN QUẬN LÊ CHÂN', 'UBND QUẬN NGÔ QUYỀN',
  'CẢNG VỤ HÀNG HẢI HẢI PHÒNG', 'SỞ GIÁO DỤC & ĐÀO TẠO HẢI PHÒNG', 'SỞ TƯ PHÁP',
  'BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP',   // bệnh viện công tuyến cuối thành phố — biển cổng địa danh 'bvviettiep' (world.js)
  // RG2FFU: public street/bridge wayfinding names in world.js STREET_SIGN_TEXT.
  'LÊ HỒNG PHONG',
  'ĐỖ MƯỜI',
  'HÙNG VƯƠNG',
  'MÁNG NƯỚC',
  'LÊ QUANG ĐẠO',
  'HỒ SEN',
  'LÊ THÁNH TÔNG',
  'HOÀNG VĂN THỤ',
  'MỚI',
  'TÔN ĐỨC THẮNG',
  'BÍNH',
  'BẠCH ĐẰNG',
  'NGUYỄN VĂN LINH',
  'ĐÀ NẴNG',
  'MÁY CHAI',
  'TAM BẠC',
  'TÔ HIỆU',
  'HỒNG BÀNG',
  'TRẦN NGUYÊN HÃN',
  'NGUYỄN ĐỨC CẢNH',
  'LẠCH TRAY',
  'LÊ LAI',
  'TRẦN KIÊN',
  'TRẦN PHÚ',
]);

// Không nhận ra loại (tên riêng trần như "KIM THANH", mảnh chữ như "TRUNG") → từ chung chọn ổn định theo băm của chữ gốc.
export const FALLBACK_SIGNS = ['CỬA HÀNG', 'TẠP HÓA', 'THỜI TRANG', 'CỬA HÀNG', 'ĐIỆN THOẠI', 'CỬA HÀNG', 'QUÁN ĂN', 'CÀ PHÊ'];

export const GENERIC_SIGN_WORDS = new Set([...SIGN_RULES.map((r) => r[1]), ...FALLBACK_SIGNS]);

function hash(s) {   // FNV-1a 32 bit — ổn định giữa các lần sinh
  let h = 0x811c9dc5;
  for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}

export function genericSign(name) {
  const u = String(name || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (LANDMARK_SIGNS.has(u)) return u;
  if (GENERIC_SIGN_WORDS.has(u)) return u;
  for (const [re, word] of SIGN_RULES) if (re.test(u)) return word;
  return FALLBACK_SIGNS[hash(u) % FALLBACK_SIGNS.length];
}

export const isAllowedSignText = (t) => GENERIC_SIGN_WORDS.has(t) || LANDMARK_SIGNS.has(t);
