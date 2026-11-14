import numericCopy from '../content/v2/ui/nametags.json' with {type:'json'};
import {contentTable,contentText,uiFormat,drawUiText} from './shared/ui_text.js';
const NUMBERS = contentTable(numericCopy, 'content/v2/ui/nametags.json');
const CELL_TEXT = Object.freeze([
  "...BẢN",
  "191 CẦU ĐẤT",
  "ANH NGỮ",
  "ANH NGỮ QUỐC TẾ",
  "ATM",
  "BAR RƯỢU",
  "BI-A",
  "BIA",
  "BIA HƠI",
  "BIA RƯỢU",
  "BIA · NƯỚC GIẢI KHÁT",
  "BILLIARD && COFFEE",
  "BILLIARDS",
  "BÁN TƯ VẤN HƯỚNG DẪN SỬ DỤNG THUỐC",
  "BÁN ĐẤT",
  "BÁNH CUỐN NÓNG",
  "BÁNH CUỐN SƯỜN",
  "BÁNH MÌ",
  "BÁNH ĐA CUA",
  "BÁNH ĐA CUA 30K",
  "BÁNH ĐA CUA HẢI SẢN",
  "BÁNH ĐA CÁ RÔ ĐỒNG · XÔI CÁ · CHÁO CÁ",
  "BÁNH ĐA · BÚN · NEM CHUA",
  "BÉ CHĂM NGOAN",
  "BÍNH",
  "BÚN",
  "BÚN CHẢ",
  "BÚN NGAN",
  "BẠCH ĐẰNG",
  "BẢNG TIN",
  "BẢO HIỂM",
  "BẢO HIỂM NHÀ TƯ NHÂN",
  "BẢO HIỂM SỨC KHỎE",
  "BẢO HIỂM TÀU BIỂN",
  "BẢO HIỂM Ô TÔ",
  "BỂ BƠI",
  "BỂ BƠI TƯNG BỪNG KHAI TRƯƠNG",
  "BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP",
  "BỆNH VIỆN PHỤ SẢN HẢI PHÒNG",
  "BỆNH VIỆN QUỐC TẾ",
  "BỘ MÔN THỂ HÌNH",
  "BỘ PHẬN TIẾP NHẬN VÀ TRẢ KẾT QUẢ",
  "BỘT CANH",
  "CAFE",
  "CH 39",
  "CHI CỤC THUẾ KHU VỰC HỒNG BÀNG",
  "CHI CỤC THUẾ KHU VỰC HỒNG BÀNG - AN DƯƠNG",
  "CHO THUÊ 52+54",
  "CHO THUÊ CĂN HỘ — ワンルーム",
  "CHO THUÊ LOA",
  "CHO THUÊ NHÀ",
  "CHUYÊN BÁN BUÔN — BÁN LẺ",
  "CHUYÊN SỬA HÀNG HIỆU",
  "CHUYỂN PHÁT NHANH",
  "CHÀO MỪNG NĂM HỌC MỚI",
  "CHÀO MỪNG QUỐC KHÁNH 2 · 9",
  "CHÀO MỪNG · TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HOÁ",
  "CHÀO MỪNG — CÁCH MẠNG THÁNG TÁM",
  "CHÀO MỪNG — KỶ NIỆM",
  "CHÁO",
  "CHÈ",
  "CHÌA KHÓA",
  "CHĂN GA GỐI",
  "CHĂN GA GỐI ĐỆM",
  "CHỢ",
  "CHỢ CON",
  "CHỢ SẮT · ĐANG XÂY DỰNG",
  "CHỢ TAM BẠC — KÍNH CHÀO QUÝ KHÁCH",
  "CHỢ TRẦN QUANG KHẢI",
  "CUNG VĂN HÓA THANH NIÊN",
  "CYBER",
  "CÀ PHÊ",
  "CÀ PHÊ — SINH TỐ",
  "CÔNG SỞ",
  "CÔNG SỞ PHÁP CỔ",
  "CÔNG TRÌNH",
  "CÔNG TY THAN",
  "CÔNG TY THƯƠNG MẠI — CHI NHÁNH HẢI PHÒNG",
  "CÔNG TY VẬN TẢI BIỂN",
  "CÔNG VIÊN THỂ THAO HỒ SEN",
  "CĐ KINH TẾ",
  "CƠ QUAN",
  "CƠM",
  "CƠM BÌNH DÂN",
  "CƠM CHÁY",
  "CƠM RANG THẬP CẨM",
  "CẤM ĐỔ RÁC",
  "CẤM ĐỔ RÁC — ĐẤT DỰ ÁN",
  "CẦM ĐỒ",
  "CẦM ĐỒ VAY NHANH",
  "CẦM ĐỒ — MÁY NƯỚC NÓNG — BẢO HIỂM",
  "CẦU BÍNH",
  "CỬA HÀNG",
  "CỬA HÀNG SƠN",
  "CỬA HÀNG TIỆN LỢI",
  "CỬA HÀNG TẠP HÓA",
  "CỬA XẾP",
  "DÂN CHỦ",
  "DẦU NHỚT",
  "DỊCH THUẬT",
  "DỊCH VỤ TÀI CHÍNH",
  "DỊCH VỤ Ô TÔ",
  "DỤNG CỤ Y TẾ",
  "DỤNG CỤ Y TẾ — MÁY ĐO HUYẾT ÁP",
  "FOTOCOPY — IN MÀU",
  "GALLERY · TRANH SƠN DẦU",
  "GARA Ô TÔ",
  "GIA DỤNG",
  "GIÀY DÉP",
  "GIÒ CHẢ NEM CHUA",
  "GIẢI KHÁT",
  "GÀ RÁN",
  "GẠO",
  "GỐM SỨ",
  "HAI PHONG CITY GUEST HOUSE",
  "HAIR SALON",
  "HCDC",
  "HIỆU SÁCH · VÉ MÁY BAY",
  "HOA QUẢ",
  "HOA TƯƠI",
  "HOTEL",
  "HOÀNG VĂN THỤ",
  "HÀNG KHÔ",
  "HÀNG XÁCH TAY",
  "HÙNG VƯƠNG",
  "HẢI PHÒNG",
  "HẢI PHÒNG XANH — SẠCH — ĐẸP",
  "HẢI SẢN",
  "HẢI SẢN KHÔ",
  "HỆ THỐNG ANH NGỮ QUỐC TẾ",
  "HỒ SEN",
  "HỒNG BÀNG",
  "HỘI CHỮ THẬP ĐỎ",
  "IN ẤN",
  "KARAOKE",
  "KEM",
  "KEM & TRÀ SỮA",
  "KEM TRÁI DỪA",
  "KHU DÂN CƯ 30 CÁT CỤT",
  "KHU DÂN CƯ 30 Cát Cụt",
  "KHU KHÁM BỆNH THEO YÊU CẦU",
  "KHU KHÁM BỆNH — BV PHỤ SẢN",
  "KHÁCH SẠN",
  "KHÔNG ĐỂ XE Ở ĐÂY",
  "KÍNH MẮT",
  "KÍNH THỜI TRANG — KÍNH THUỐC",
  "LOUNGE",
  "LÃI SUẤT HẤP DẪN",
  "LÊ HỒNG PHONG",
  "LÊ LAI",
  "LÊ QUANG ĐẠO",
  "LÊ THÁNH TÔNG",
  "LẠCH TRAY",
  "LẨU",
  "LẨU & ẨM THỰC THÁI",
  "LỐP XE",
  "MAY ĐO",
  "MURAL NHIỆT ĐỚI",
  "MÁNG NƯỚC",
  "MÁY CHAI",
  "MÁY LỌC NƯỚC",
  "MÁY TRỢ THÍNH",
  "MÁY TÍNH",
  "MÌ ĂN LIỀN",
  "MẦM NON · tranh cổ tích",
  "MẮT KÍNH",
  "MẸ & BÉ",
  "MỚI",
  "MỪNG ĐẢNG MỪNG XUÂN",
  "MỪNG ĐẢNG · MỪNG XUÂN · MỪNG ĐẤT NƯỚC ĐỔI MỚI",
  "MỸ PHẨM",
  "MỸ PHẨM - SPA",
  "MỸ PHẨM — CHI NHÁNH HẢI PHÒNG",
  "NAIL",
  "NAILS SUPPLY",
  "NEM CHUA",
  "NGUYỄN VĂN LINH",
  "NGUYỄN ĐỨC CẢNH",
  "NGÂN HÀNG",
  "NGÂN HÀNG — ATM",
  "NGÂN HÀNG — CHI NHÁNH HẢI PHÒNG",
  "NGÂN HÀNG — CN HẢI PHÒNG",
  "NGÔ QUYỀN",
  "NGÕ 125",
  "NGÕ 12B ĐƯỜNG HÀNG KÊNH",
  "NGÕ 85",
  "NHA KHOA",
  "NHÀ 114A",
  "NHÀ 132",
  "NHÀ HÀNG",
  "NHÀ HÀNG HẢI SẢN",
  "NHÀ KHÁCH THÀNH PHỐ",
  "NHÀ MAY ÁO DÀI",
  "NHÀ NGHỈ",
  "NHÀ PHÂN PHỐI",
  "NHÀ SÁCH",
  "NHÀ SÁCH — VĂN HÓA PHẨM",
  "NHÀ THUỐC",
  "NHÀ THẦU XÂY DỰNG",
  "NHÀ VĂN HÓA QUẬN LÊ CHÂN",
  "NHÂN SÂM - LINH CHI HÀN QUỐC",
  "NHÔM KÍNH",
  "Ngõ 20 Cát Cụt",
  "Ngõ 326 HAI BÀ TRƯNG",
  "NƠI TRAO YÊU THƯƠNG — KHƠI NGUỒN TRÍ TUỆ",
  "NƯỚC MẮM",
  "NỘI THẤT",
  "NỮ TƯỚNG LÊ CHÂN",
  "ONLINE",
  "PHÒNG KHÁM",
  "PHÒNG KHÁM CHUYÊN KHOA NHI",
  "PHÒNG KHÁM MẮT · DA LIỄU",
  "PHÒNG KHÁM MẮT — RĂNG HÀM MẶT",
  "PHÒNG KHÁM ĐA KHOA",
  "PHÒNG KHÁM ĐA KHOA QUỐC TẾ",
  "PHỐ THẾ LỮ",
  "PHỞ",
  "PHỞ BÒ ĂN LIỀN",
  "PHỞ • BÚN",
  "PHỤ KIỆN",
  "PHỤC VỤ HIẾU HỶ",
  "PIZZA",
  "QUÁN HOA TƯƠI",
  "QUÁN NƯỚNG",
  "QUÁN ĂN",
  "R Ạ P   C H I Ế U   P H I M",
  "RAU CỦ QUẢ",
  "SALE OFF",
  "SALON",
  "SALON TÓC",
  "SALON Ô TÔ HP",
  "SHOP",
  "SHOWROOM",
  "SIM",
  "SIÊU THỊ",
  "SNACK",
  "SPORTS",
  "SÁCH GIÁO KHOA",
  "SÂN VẬN ĐỘNG LẠCH TRAY",
  "SÚP ỚT",
  "SƠN CHỐNG THẤM",
  "SỐ 2 HOÀNG VĂN THỤ - HẢI PHÒNG",
  "SỐ 218",
  "SỐ 220",
  "SỐ 234",
  "SỐNG VÀ LÀM VIỆC THEO HIẾN PHÁP VÀ PHÁP LUẬT",
  "SỐNG VÀ LÀM VIỆC THEO PHÁP LUẬT",
  "SỐT VANG",
  "SỞ TƯ PHÁP TP HẢI PHÒNG",
  "SỞ VH&TT — TT VĂN HÓA TP HẢI PHÒNG",
  "SỞ VĂN HÓA VÀ THỂ THAO",
  "SỞ XÂY DỰNG HP",
  "SỬA CHỮA",
  "SỬA XE",
  "TAM BẠC",
  "TH NGUYỄN VĂN TỐ",
  "THCS NGÔ QUYỀN",
  "THCS TRẦN PHÚ",
  "THI ĐUA DẠY TỐT",
  "THIẾT BỊ NHÀ BẾP",
  "THIẾT BỊ Y TẾ",
  "THIẾT BỊ ĐIỆN CÁC LOẠI",
  "THPT LƯƠNG KHÁNH THIỆN — SỞ GD&ĐT HP",
  "THÀNH PHỐ HOA PHƯỢNG ĐỎ",
  "THÁNG",
  "THƯ VIỆN SÁCH ĐỌC MIỄN PHÍ · UBND phường",
  "THẨM MỸ VIỆN",
  "THỂ THAO",
  "THỜI TRANG",
  "THỜI TRANG NAM",
  "THỜI TRANG NỮ",
  "THỜI TRANG THỂ THAO",
  "THỜI TRANG · MẮT KÍNH · LÊ LỢI",
  "THỪA PHÁT LẠI",
  "THỰC HIỆN TỐT LUẬT PHÒNG CHÁY CHỮA CHÁY",
  "THỰC PHẨM TƯƠI",
  "TIN TỨC PHƯỜNG",
  "TIỆM BÁNH",
  "TIỆM VÀNG",
  "TIỆM VÀNG — KIM HOÀN",
  "TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HÓA",
  "TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HÓA, ĐÔ THỊ VĂN MINH",
  "TRANG SỨC",
  "TRIỂN LÃM — MỸ THUẬT",
  "TRUNG TÂM DA LIỄU HẢI PHÒNG",
  "TRUNG TÂM DỊCH VỤ MÔI TRƯỜNG",
  "TRUNG TÂM NGOẠI NGỮ",
  "TRUNG TÂM PHÂN PHỐI ĐIỆN THOẠI — MÁY TÍNH BẢNG — LAPTOP — TAI NGHE",
  "TRUNG TÂM Y TẾ QUẬN HỒNG BÀNG",
  "TRÀ",
  "TRÀ & BAR",
  "TRÀ SỮA",
  "TRÀ THÁI · TRÀ SỮA",
  "TRÁI CÂY",
  "TRÁI CÂY NHẬP KHẨU",
  "TRƯỜNG MẦM NON",
  "TRƯỜNG MẦM NON HOÀNG VĂN THỤ",
  "TRƯỜNG MẦM NON HẠ LÝ",
  "TRƯỜNG MẦM NON SAO SÁNG",
  "TRƯỜNG THCS TRẦN VĂN ƠN",
  "TRƯỜNG THPT LÊ HỒNG PHONG",
  "TRƯỜNG TIỂU HỌC NGUYỄN TRI PHƯƠNG",
  "TRƯỜNG TIỂU HỌC TRẦN VĂN ƠN",
  "TRƯỜNG TIỂU HỌC ĐINH TIÊN HOÀNG",
  "TRẠM Y TẾ PHƯỜNG HẠ LÝ",
  "TRẦN KIÊN",
  "TRẦN NGUYÊN HÃN",
  "TRẦN PHÚ",
  "TRỤ SỞ CÁC ĐƠN VỊ",
  "TRỤ SỞ ĐẢNG UỶ · HĐND · UBND PHƯỜNG LÊ LỢI",
  "TT BỒI DƯỠNG KIẾN THỨC",
  "TT KIỂM SOÁT BỆNH TẬT TP HẢI PHÒNG · 17A",
  "TT Y TẾ Q. HỒNG BÀNG",
  "TTYT · KHOA ATVSTP",
  "TUỔI TRẺ KHỐI DOANH NGHIỆP",
  "TÍCH CỰC THAM GIA PHONG TRÀO TOÀN DÂN PHÒNG CHÁY VÀ CHỮA CHÁY",
  "TÒA NHÀ THƯƠNG MẠI",
  "TÓC NAM",
  "TÔ HIỆU",
  "TÔN ĐỨC THẮNG",
  "TÚI XÁCH",
  "TẠP HÓA",
  "TẠP HÓA – MINIMART",
  "TỔ DÂN PHỐ VĂN HÓA SỐ 8",
  "TỰ LÁI — GIÁ 400-600 NGHÌN/NGÀY",
  "UBND PHƯỜNG",
  "UBND PHƯỜNG AN BIÊN",
  "UBND PHƯỜNG AN BIÊN · Cát Cụt",
  "UBND PHƯỜNG CÁT DÀI — TỔ DÂN PHỐ SỐ 3-5-8",
  "UY TÍN • AN TOÀN • HIỆU QUẢ",
  "V Ậ N   T Ả I   B I Ể N",
  "VIỄN THÔNG",
  "VIỄN THÔNG — DI ĐỘNG",
  "VIỆN NGHIÊN CỨU DA - GIÀY",
  "VIỆT NAM TIẾN LÊN",
  "VÀNG 9999",
  "VÀNG BẠC",
  "VÌ LỢI ÍCH MƯỜI NĂM THÌ PHẢI TRỒNG CÂY — VÌ LỢI ÍCH TRĂM NĂM THÌ PHẢI TRỒNG NGƯỜI",
  "VÌ LỢI ÍCH TRĂM NĂM PHẢI TRỒNG NGƯỜI",
  "VĂN PHÒNG CHO THUÊ",
  "VĂN PHÒNG CÔNG TY",
  "VĂN PHÒNG ĐẠI DIỆN",
  "VẬN CHUYỂN",
  "VẬN CHUYỂN HÀNG HÓA HP — HÀ NỘI",
  "VẬN TẢI",
  "VẬT LIỆU XÂY DỰNG",
  "XE GA XE SỐ",
  "XE MÁY",
  "XE ÔTÔ RA VÀO NGÕ",
  "XE ĐIỆN",
  "XE ĐẠP",
  "XE ĐẠP ĐIỆN",
  "XÍ NGHIỆP KD TỔNG HỢP",
  "XĂNG DẦU",
  "XƯỞNG",
  "ÁO CƯỚI",
  "ÁO DÀI",
  "Ô TÔ",
  "Ô TÔ TỰ LÁI",
  "ĂN VẶT",
  "ĐIỀU HÒA",
  "ĐIỀU HÒA CHUYÊN NGHIỆP",
  "ĐIỆN LẠNH",
  "ĐIỆN LỰC",
  "ĐIỆN MÁY",
  "ĐIỆN MÁY GIA DỤNG",
  "ĐIỆN NƯỚC",
  "ĐIỆN THOẠI",
  "ĐÀ NẴNG",
  "ĐẠI LÝ HÀNG HẢI — HẢI PHÒNG",
  "ĐẢM BẢO NGÂN SÁCH NHÀ NƯỚC",
  "ĐẢNG BỘ • CHÍNH QUYỀN • QUÂN & DÂN QUẬN LÊ CHÂN",
  "ĐẢNG CỘNG SẢN VIỆT NAM QUANG VINH MUÔN NĂM",
  "ĐẢNG ỦY KHU KINH TẾ HẢI PHÒNG",
  "ĐẶC SẢN HẢI PHÒNG",
  "ĐỀN BÁT TRÀNG — THỜ ĐỨC VUA CHA BÁT HẢI",
  "ĐỒ CHƠI",
  "ĐỒ DA",
  "ĐỒ GIA DỤNG",
  "ĐỒ GIA DỤNG TIỆN ÍCH",
  "ĐỒ KHÔ",
  "ĐỒ LÓT",
  "ĐỒ THỂ THAO",
  "ĐỒ THỜ",
  "ĐỒNG HỒ",
  "ĐỖ MƯỜI",
  "ĐỘI CẮT TÓC TUYÊN TRUYỀN",
  "ỐNG NHỰA",
  "ỦY BAN ND QUẬN HỒNG BÀNG — BAN QUẢN LÝ DẢI TRUNG TÂM TP",
  "ỦY BAN NHÂN DÂN QUẬN LÊ CHÂN",
  "华 商 — SHOPHOUSE"
]);
function paintCellText(ctx,raw,args,stroke){
  // Match complete authored strings. Unknown text never reaches the canvas.
  for(const word of CELL_TEXT)if(word===raw){
    if(stroke)return ctx.strokeText(word,...args);
    return ctx.fillText(word,...args);
  }
  if(typeof raw==='string'&&!/\p{L}/u.test(raw)&&[...raw].length<=32){
    const value=uiFormat(contentText(NUMBERS,'disc'),{d:raw});
    return drawUiText(ctx,value,args[0],args[1],args[2],{stroke});
  }
}
// cellsink.js — "BỒN CHỨA" cho khối ô dựng tay (world.js "cells", ~1.230 nhà đặt tay theo pano 2026-07..09).
// Khối ô thêm vật thể qua scene.add / addCollider / FEATURED_CLEAR.push / makeTex. Ở cửa vào khối, world.js che 4 thứ
// đó bằng bản ghi của sink (biến cùng tên khai báo lại trong khối); ở cửa ra `commit()` phân loại TỪNG vật thể cấp cao
// nhất và hoà giải với footprint nhà THẬT (js/buildings_real.js, RB01):
//   • NHÀ "chung chung" (dãy phố, shop, nhà ống, tháp/khối không danh tính) → GỠ khi nhà thật đè ≥30% khối đặc của nó
//     hoặc nằm trong ~5 m; gỡ kèm collider + vòng FEATURED_CLEAR + biển/mái hiên treo trên mặt tiền của nó. Thuộc tính
//     (chữ biển, màu tường, số tầng, vị trí, hướng, footprint thật khớp nhất) xuất ra `world.cellShops` cho lớp mặt tiền.
//   • CÔNG TRÌNH CÓ DANH TÍNH (UBND/công sở/trường/chùa/đình/chợ/bệnh viện/khách sạn/ngân hàng/khuôn viên + cao ốc
//     ≥22 m + nhà DI SẢN Pháp/biệt thự/arcade ≥100 m²) → GIỮ + đăng ký hộp giữ chỗ claims.js kind 'cell' → lớp nhà
//     thật (WP2) bỏ footprint nằm dưới.
//   • Cặp nhà TRÙNG nhau (nhiều đợt agent vẽ cùng 1 toà) → giữ 1.
//   • Cây, đồ phố, tường/rào, mặt sân, và các HỆ THỐNG nhúng (cell_road rd_*, cell_tree tr_*, cell_dens de_*,
//     cell_curb street_curbs, cloverleaf) → không đụng.
//   • Texture canvas của khối ô vẽ LƯỜI (chỉ vẽ cái còn hiện ra sau commit) + xếp atlas cho vật thể giữ lại.
// Không import three (nhận THREE qua tham số). Chạy 1 lần lúc buildWorld: commit ~300-470 ms trên 890M (máy đang tải),
// nhưng tiết kiệm hơn thế nhờ ~1.100 canvas không vẽ + ~2.600 mesh ít hơn cho freezeStatic.
import { FLAG } from './buildings_data.js';
import { rbData, rbGrid } from './rbdata.js';
import { claimBox, shapesContain, shapesOverlapFrac } from './claims.js';
import { matchOwnerPins } from './ownerpins.js';
import { BRAND_MAP, debrand } from './brands.js';
import { PARKS } from './mapdata.js';
import { LM_POLY } from './landmark_polys.js';
import { heroOfPoly, heroProg, heroesNear, heroFamily, heroProgOfName, HP } from './herokit.js';   // Đợt 3 W5-A HERO-KIT
import { guardCellPalette, cellCanvasFx, gridFacadeSpec, paintGridFacade } from './cellfacade.js';   // Đợt 3 W3-C: palette guard nhà ô giữ lại
import { clearanceReady, samplesFromHulls, evalShift, solveShift, sweepAssemblies, flushClearance, massOnStreet, minWidth, thinMeshOf, trimThinWall, corrCount, nearAnyRoad, nearestPano, CLEAR } from './clearance.js';   // Đợt 3 W2-A

const _q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
// ?cellsink=off → chỉ ghi (không gỡ, không claim) để A/B; =debug → như 'on' + giữ hình chiếu cho overlay QA;
// =dump → như 'off' + ghi dòng nguồn (stack) mỗi scene.add để phân tích offline.
export const CELLSINK_MODE = _q.get('cellsink') || 'on';

export const CELLSINK_PARAMS = {
  OVERLAP: 0.30,    // nhà ô có ≥30% khối đặc nằm trong footprint thật → gỡ
  NEAR: 5,          // hoặc footprint thật cách khối đặc ≤5 m → gỡ
  MIN_CELLS: 20,    // "dạng nhà": khối đặc ≥20 ô 1 m²
  MIN_H: 3,         //            và cao ≥3 m
  TOWER_H: 22,      // ≥22 m (~6-7 tầng): cao ốc quan sát từ pano → giữ như công trình danh tính
  HERIT_MIN: 100,   // nhà Pháp/biệt thự/arcade (tên HERIT_RE) có khối đặc ≥100 ô 1 m² → GIỮ như di sản (dáng riêng
                    // dựng theo pano: vòm, mansard, tháp góc, cửa chớp — fabric chung không tái tạo được); nhỏ hơn → nhà
  DUP_MIN: 0.5,     // trùng lặp: giao ≥50% diện tích nhà nhỏ hơn
  DUP_MAX: 0.25,    //            và ≥25% nhà lớn hơn
  DUP_HR: 2,        //            và tỉ lệ chiều cao ≤2 (tháp trên khối đế KHÔNG phải trùng)
  PARK_FRAC: 0.3,   // nhà dãy sinh tự động không có nhà thật gần, ≥30% khối đặc trong polygon công viên OSM → gỡ
};

// polygon công viên/vườn hoa OSM (mapdata PARKS) + bbox lọc nhanh
let _parks = null;
function inPark(x, z) {
  if (!_parks) _parks = (PARKS || []).map((pts) => {
    let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9;
    for (const [px, pz] of pts) { if (px < x1) x1 = px; if (px > x2) x2 = px; if (pz < z1) z1 = pz; if (pz > z2) z2 = pz; }
    return { pts, x1, x2, z1, z2 };
  });
  for (const p of _parks) {
    if (x < p.x1 || x > p.x2 || z < p.z1 || z > p.z2) continue;
    let ins = false; const P = p.pts;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, zi] = P[i], [xj, zj] = P[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins;
    }
    if (ins) return true;
  }
  return false;
}

// ---------- footprint nhà thật dùng chung (giải mã 1 lần cho cả trang — WP2/WP8 dùng lại, đừng giải mã lần 2) ----------
let _RB = null;
export function realBuildings() {
  if (!_RB) _RB = { D: rbData(), G: rbGrid() };   // = js/rbdata.js (citygen/trees/props/minimap dùng chung)
  return _RB;
}

let _report = null;
export function cellSinkReport() { return _report; }

// ---------- lưới an toàn thương hiệu: 1 regex gộp kiểm nhanh, chỉ khi khớp mới chạy debrand đầy đủ ----------
const _brandQuick = new RegExp(BRAND_MAP.map(([re]) => '(?:' + re.source + ')').join('|'), 'i');
function guardText(t, stats) {
  if (typeof t !== 'string' || !_brandQuick.test(t)) return t;
  const d = debrand(t.toUpperCase());
  if (d === t.toUpperCase().trim()) return t;
  stats.brandHits.push([t, d]);
  return d;
}

// ngữ cảnh 2D GIẢ chỉ ghi lại trạng thái (không raster): đủ cho các hàm vẽ biển/mặt tiền của khối ô (fillStyle/font/
// fillRect/fillText/path/gradient/save/restore...) — dùng để lấy chữ biển + màu nền mà KHÔNG tạo pixel.
function recorderCtx(W, H) {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const st = { canvas: { width: W, height: H }, fillStyle: '#000000', strokeStyle: '#000000', font: '10px sans-serif',
    globalAlpha: 1, lineWidth: 1, textAlign: 'start', textBaseline: 'alphabetic', globalCompositeOperation: 'source-over' };
  return new Proxy(st, {
    get(o, p) {
      if (p in o) return o[p];
      if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createConicGradient' || p === 'createPattern') return () => grad;
      if (p === 'measureText') return (s) => ({ width: String(s).length * 8 });
      if (p === 'getImageData' || p === 'createImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)), width: w, height: h });
      if (p === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return noop;
    },
    set(o, p, v) { o[p] = v; return true; },
    deleteProperty(o, p) { delete o[p]; return true; },
  });
}

export function makeCellSink(THREE, realScene, realAddCollider, realFC, colliders, outerMakeTex) {
  const recs = [], cols = [], fcs = [];
  const stats = { t0: performance.now(), texCalls: 0, texNew: 0, texHit: 0, texDrawn: 0, texSkipped: 0, texMs: 0, texGrid: 0, memoHit: 0, memoMiss: 0, brandHits: [] };
  const createdTex = new Set();
  let seq = 0;
  const DUMP = CELLSINK_MODE === 'dump';
  const srcLines = () => {
    const st = new Error().stack || ''; const out = [];
    for (const ln of st.split('\n')) { const m = /world\.js:(\d+):\d+/.exec(ln); if (m) { out.push(+m[1]); if (out.length >= 4) break; } }
    return out;
  };
  const scene = {
    add(...objs) {
      for (const o of objs) { const r = { o, seq: seq++ }; if (DUMP) r.src = srcLines(); recs.push(r); }
      realScene.add(...objs);
      return scene;
    },
  };
  const addCollider = (x, z, r) => {
    const n0 = colliders.length;
    realAddCollider(x, z, r);
    for (let i = n0; i < colliders.length; i++) cols.push({ c: colliders[i], seq: seq++ });
  };
  // FEATURED_CLEAR: push phải tới mảng THẬT ngay (rowP/cnRow/ln/T6 đọc nó trong lúc dựng) → Proxy chỉ chặn push
  const fc = new Proxy(realFC, {
    get(t, p) {
      if (p === 'push') return (...es) => { for (const e of es) fcs.push({ e, seq: seq++ }); return t.push(...es); };
      return Reflect.get(t, p, t);
    },
  });
  // makeTex LƯỜI: khối ô tạo ~1.560 canvas biển/mặt tiền nhưng ~70% thuộc nhà sẽ bị gỡ ở commit → chỉ tạo texture +
  // canvas TRỐNG (qua makeTex gốc với hàm vẽ rỗng: đúng TEXQ/colorSpace/anisotropy, ngữ cảnh đã scale), giữ hàm vẽ;
  // commit() mới VẼ những texture còn được cảnh dùng (materialize), texture chỉ nhà-bị-gỡ dùng thì KHÔNG BAO GIỜ vẽ
  // (chữ biển của chúng vẫn lấy được bằng ngữ cảnh GHI CHÉP giả — recorderCtx). Đo: vẽ canvas = ~38% thời gian khối ô.
  // key: cache RIÊNG của sink (không đẩy vào cache toàn cục world.js → code ngoài khối không thể nhận texture chưa vẽ).
  let committed = false;         // sau commit: makeTex vẽ NGAY (không còn ai materialize)
  const lazy = new Map();        // texture → { w, h, draw }
  const keyed = new Map();       // 'WxH|key' → texture
  const makeTex = outerMakeTex && ((w, h, draw, key) => {
    stats.texCalls++;
    let ck;
    if (key !== undefined) { ck = w + 'x' + h + '|' + key; const hit = keyed.get(ck); if (hit) { stats.texHit++; return hit; } }
    const noop = () => {};
    noop.toString = () => draw.toString();   // giữ chẩn đoán texCacheStats().topUncached theo chỗ gọi gốc
    const t = outerMakeTex(w, h, noop);
    lazy.set(t, { w, h, draw });
    createdTex.add(t); stats.texNew++;
    if (ck) keyed.set(ck, t);
    if (committed) materialize(t);
    return t;
  });
  // chạy hàm vẽ gốc trên ngữ cảnh g: chặn thương hiệu (fillText/strokeText) + ghi chữ biển & màu nền phủ kín
  const runDraw = (t, L, g) => {
    let texts = null, base = null;
    const ft = g.fillText, st = g.strokeText, fr = g.fillRect, W = L.w, H = L.h;
    // Restore captured native methods only for the duration of the finite
    // painter. Descriptor restoration also preserves borrowed receivers/proxies.
    function paint(receiver,s,args,stroke){
      const fill=Object.getOwnPropertyDescriptor(receiver,'fillText'),edge=Object.getOwnPropertyDescriptor(receiver,'strokeText');
      try{
        Object.defineProperty(receiver,'fillText',{value:ft,writable:true,configurable:true});
        Object.defineProperty(receiver,'strokeText',{value:st,writable:true,configurable:true});
        return paintCellText(receiver,s,args,stroke);
      }finally{
        if(fill)Object.defineProperty(receiver,'fillText',fill);else delete receiver.fillText;
        if(edge)Object.defineProperty(receiver,'strokeText',edge);else delete receiver.strokeText;
      }
    }
    g.fillText = function (s0, ...a) {const s=guardText(s0,stats);if(CELL_TEXT.includes(s)||typeof s==='string'&&!/\p{L}/u.test(s)&&[...s].length<=32)(texts||(texts=[])).push(s);return paint(this,s,a,false);};
    g.strokeText = function (s0, ...a) {return paint(this,guardText(s0,stats),a,true);};
    g.fillRect = function (x, y, ww, hh) { if (base === null && x <= 0 && y <= 0 && ww >= W && hh >= H) base = String(this.fillStyle); return fr.call(this, x, y, ww, hh); };
    try { L.draw(g, W, H); } finally { delete g.fillText; delete g.strokeText; delete g.fillRect; }
    if (texts) t.userData.signTexts = texts;
    if (base) t.userData.base = base;
  };
  // vẽ thật 1 texture lười (canvas của nó đã có ngữ cảnh scale TEXQ từ makeTex gốc)
  const materialize = (t) => {
    const L = lazy.get(t); if (!L) return;
    lazy.delete(t);
    const tq = performance.now();
    // W3-C: mặt tiền "nền phủ kín + lưới cửa sổ 1 màu" (~25 helper xxFacade của world.js) → vẽ lại bằng khung/kính phản
    // trời/cửa chớp, giữ nguyên vị trí từng cửa + CÙNG cỡ ảnh (js/cellfacade.js gridFacadeSpec/paintGridFacade); mẫu khác →
    // vẽ gốc. (Thử 2× độ phân giải: 177 ảnh 512² → cellAtlas 7 → 15 trang 2048², gộp 107 → 535 ms — bỏ.)
    const gf = gridFacadeSpec(L.draw, L.w, L.h);
    if (gf) { paintGridFacade(t.image.getContext('2d'), L.w, L.h, gf); t.userData.base = gf.base; t.userData.gridFacade = true; stats.texGrid++; }
    else runDraw(t, L, t.image.getContext('2d'));
    t.needsUpdate = true;
    stats.texDrawn++; stats.texMs += performance.now() - tq;
  };
  // chỉ lấy chữ biển/màu nền (không raster) — cho texture không bao giờ vẽ của nhà bị gỡ (xuất cellShops)
  const recordTexts = (t) => {
    const L = lazy.get(t); if (!L || L.rec) return;
    L.rec = true;
    try { runDraw(t, L, recorderCtx(L.w, L.h)); } catch (e) { /* hàm vẽ lạ → bỏ qua chữ */ }
  };
  // memo(name, fn): helper biển/mặt tiền thuần (tham số nguyên thuỷ → material) chỉ tạo 1 material/texture cho mỗi bộ
  // tham số (trước: mỗi lần gọi 1 canvas + 1 material → 1.693 texture). Tham số object/hàm → không cache (an toàn).
  const memoCaches = [];
  const memo = (name, fn) => {
    const cache = new Map(); memoCaches.push(cache);
    return (...args) => {
      for (const a of args) if (a !== null && (typeof a === 'object' || typeof a === 'function')) return fn(...args);
      const k = JSON.stringify(args);
      let v = cache.get(k);
      if (v === undefined) { v = fn(...args); cache.set(k, v); stats.memoMiss++; } else stats.memoHit++;
      return v;
    };
  };
  // cuối commit: vẽ MỌI texture lười còn có thể hiện ra; chỉ bỏ những texture mà MỌI tham chiếu nằm trong vật thể bị gỡ
  // (so theo Source: texture.clone() dùng chung canvas — vd cbWallMat). deadObjs = vật thể vừa gỡ khỏi cảnh.
  const settleTextures = (deadObjs) => {
    if (!lazy.size) return;
    const deadSrc = new Set(), liveSrc = new Set();
    const scan = (root, into) => root.traverse((m) => {
      const ms = m.material; if (!ms) return;
      for (const q of (Array.isArray(ms) ? ms : [ms])) if (q) for (const k in q) { const v = q[k]; if (v && v.isTexture) into.add(v.source); }
    });
    for (const o of deadObjs) scan(o, deadSrc);
    if (deadSrc.size) scan(realScene, liveSrc);
    for (const t of [...lazy.keys()]) {
      if (deadSrc.has(t.source) && !liveSrc.has(t.source)) { stats.texSkipped++; continue; }
      materialize(t);
    }
  };
  const sink = { scene, addCollider, fc, makeTex, memo, recs, cols, fcs, stats, createdTex, lazy, settleTextures, recordTexts };
  // nhả tham chiếu tới vật thể/texture đã gỡ (closure trong khối ô có thể giữ ngữ cảnh sink sống suốt phiên)
  sink.release = () => { committed = true; recs.length = 0; cols.length = 0; fcs.length = 0; lazy.clear(); keyed.clear(); createdTex.clear(); for (const c of memoCaches) c.clear(); };
  sink.commit = (opts = {}) => commitSink(sink, THREE, realScene, realFC, colliders, opts);
  return sink;
}

// ---------- trích hình chiếu XZ của 1 vật thể cấp cao nhất ----------
const _v = { x: 0, y: 0, z: 0 };
function xformPt(e, x, y, z) {   // e = matrixWorld.elements (cột chính)
  _v.x = e[0] * x + e[4] * y + e[8] * z + e[12];
  _v.y = e[1] * x + e[5] * y + e[9] * z + e[13];
  _v.z = e[2] * x + e[6] * y + e[10] * z + e[14];
  return _v;
}
// hình "không phải thân nhà": tán cây cầu/khối đa diện, nón (mái nón/ô dù), xuyến...
const SOFT_GEO = new Set(['SphereGeometry', 'IcosahedronGeometry', 'DodecahedronGeometry', 'OctahedronGeometry',
  'TetrahedronGeometry', 'ConeGeometry', 'TorusGeometry', 'TorusKnotGeometry', 'CapsuleGeometry', 'LatheGeometry']);
const _hsl = { h: 0, s: 0, l: 0 };
function isGreen(m) { if (!m || !m.color || m.map) return false; m.color.getHSL(_hsl); return _hsl.h > 0.17 && _hsl.h < 0.48 && _hsl.s > 0.15 && _hsl.l < 0.75; }
export function extractShape(o, foliage) {
  o.updateMatrixWorld(true);
  const meshes = [];
  let tris = 0, y0 = 1e9, y1 = -1e9;
  o.traverse((m) => {
    const g = m.geometry; if (!g || !g.attributes || !g.attributes.position) return;
    let bb;
    if (m.isInstancedMesh) { if (!m.boundingBox) m.computeBoundingBox(); bb = m.boundingBox; }
    else { if (!g.boundingBox) g.computeBoundingBox(); bb = g.boundingBox; }
    if (!bb || !isFinite(bb.min.x)) return;
    const e = m.matrixWorld.elements, P = [];
    let my0 = 1e9, my1 = -1e9;
    for (let k = 0; k < 8; k++) {
      const p = xformPt(e, k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z);
      P.push([p.x, p.z]); if (p.y < my0) my0 = p.y; if (p.y > my1) my1 = p.y;
    }
    const nt = (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1);
    tris += nt; if (my0 < y0) y0 = my0; if (my1 > y1) y1 = my1;
    const mt = Array.isArray(m.material) ? m.material : [m.material];
    const h = hull(P);
    const leafy = mt.some((q) => q && (foliage && foliage.has(q))) || (g.type === 'BufferGeometry' && mt.every(isGreen));
    const transp = mt.every((q) => q && q.transparent && q.opacity < 0.9);
    const r = h.length >= 3 ? minRect(h) : null;
    const massive = !!m.isMesh && !m.isInstancedMesh && !SOFT_GEO.has(g.type) && !leafy && !transp && r &&
      my1 - my0 >= 2.5 && Math.min(r.hx, r.hz) * 2 >= 1.2 && r.area >= 4;
    meshes.push({ m, h, y0: my0, y1: my1, tris: nt, inst: !!m.isInstancedMesh, tex: mt.some((q) => q && q.map), line: !m.isMesh, massive, area: r ? r.area : 0, leafy, green: mt.every(isGreen) });
  });
  return { meshes, tris, y0, y1 };
}

// ---------- hình học 2D ----------
function hull(pts) {   // pts: [[x,z],...] → bao lồi (monotone chain)
  if (pts.length < 3) return pts.slice();
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
// hộp chữ nhật diện tích nhỏ nhất bao bao lồi → {cx,cz,hx,hz,rot} theo quy ước world.js/claims.js
// (local X → (cosθ, −sinθ), local Z → (sinθ, cosθ))
export function minRect(H) {
  if (!H.length) return null;
  if (H.length < 3) { const [x, z] = H[0]; return { cx: x, cz: z, hx: 0.5, hz: 0.5, rot: 0, area: 1 }; }
  let best = null;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;   // trục cạnh
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of H) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, ux, uz, u0, u1, v0, v1 };
  }
  if (!best) { const [x, z] = H[0]; return { cx: x, cz: z, hx: 0.5, hz: 0.5, rot: 0, area: 1 }; }
  const { ux, uz, u0, u1, v0, v1 } = best;
  const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
  // trục u = (ux,uz) là local X: (cosθ, −sinθ) = (ux, uz) → θ = atan2(−uz, ux)
  return { cx: uc * ux - vc * uz, cz: uc * uz + vc * ux, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2, rot: Math.atan2(-uz, ux), area: best.area };
}
function inConvex(H, x, z) {   // H lồi CCW hoặc CW: cùng dấu tích chéo
  let s = 0;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length];
    const c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false; }
  }
  return true;
}
function segD2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ez = az + dz * t - pz; return ex * ex + ez * ez;
}
const KEY = (ix, iz) => (ix + 32768) * 65536 + (iz + 32768);
const KX = (k) => Math.floor(k / 65536) - 32768, KZ = (k) => (k % 65536) - 32768;

// ô 1 m bị khối đặc che (bao lồi từng mesh; mesh gộp lớn → raster tam giác hướng lên của chính nó)
function massCells(shape) {
  const S = new Set();
  let base = 1e9, top = -1e9;
  for (const q of shape.meshes) {
    if (!q.massive) continue;
    if (q.y0 < base) base = q.y0; if (q.y1 > top) top = q.y1;
    if (q.area <= 900) {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const [x, z] of q.h) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      let n = 0;
      for (let ix = Math.floor(x0); ix <= Math.floor(x1); ix++) for (let iz = Math.floor(z0); iz <= Math.floor(z1); iz++)
        if (inConvex(q.h, ix + 0.5, iz + 0.5)) { S.add(KEY(ix, iz)); n++; }
      if (!n) S.add(KEY(Math.floor((x0 + x1) / 2), Math.floor((z0 + z1) / 2)));
    } else rasterUp(q.m, q.y0 + 1.5, S);
  }
  return { S, base, top };
}
function rasterUp(m, yMin, S) {
  const g = m.geometry, pos = g.attributes.position, idx = g.index, e = m.matrixWorld.elements;
  const n = idx ? idx.count : pos.count;
  const P = new Float32Array(9);
  for (let t = 0; t < n; t += 3) {
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(t + k) : t + k;
      const p = xformPt(e, pos.getX(vi), pos.getY(vi), pos.getZ(vi)); P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z;
    }
    if (Math.min(P[1], P[4], P[7]) < yMin) continue;
    const ux = P[3] - P[0], uy = P[4] - P[1], uz = P[5] - P[2], vx = P[6] - P[0], vy = P[7] - P[1], vz = P[8] - P[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.abs(ny) < 0.5 * Math.hypot(nx, ny, nz)) continue;   // chỉ mặt nằm (mái/đỉnh)
    const H = [[P[0], P[2]], [P[3], P[5]], [P[6], P[8]]];
    const x0 = Math.min(P[0], P[3], P[6]), x1 = Math.max(P[0], P[3], P[6]), z0 = Math.min(P[2], P[5], P[8]), z1 = Math.max(P[2], P[5], P[8]);
    let any = false;
    for (let ix = Math.floor(x0); ix <= Math.floor(x1); ix++) for (let iz = Math.floor(z0); iz <= Math.floor(z1); iz++)
      if (inConvex(H, ix + 0.5, iz + 0.5)) { S.add(KEY(ix, iz)); any = true; }
    if (!any) S.add(KEY(Math.floor((x0 + x1) / 2), Math.floor((z0 + z1) / 2)));
  }
}

// ---------- phân loại theo tên ----------
const SYS_RE = /^(rd_|tr_hptrees|de_|street_curbs|cloverleaf)/;
const TREE_RE = /tree|palm|trunk|leaf|canopy|banyan|xacu|foliage|hedge|bougain|cay_|_cay\b|stake/;
// Tên KHÔNG-PHẢI-NHÀ loại MẠNH (đồ phố/kết cấu nhẹ): không bao giờ là nhà dù khối to — đài phun cb_dbp_fountain_nan
// 96 ô/6.1 m, giàn hoa cb_garden_pergola 64 ô/4.9 m, giàn giáo w5 8 m, dãy cột đèn w3_199_lamppost 94 ô.
const PROP_RE = /pergola|fountain|fence|pillar|lancan|kerb|curb|promenade|lamppost|globe|stall|kiosk|umbrella|tarp|scaffold|dirt|sanbong/;
// Tên KHÔNG-PHẢI-NHÀ loại YẾU (không gian mở/tường): các từ này CŨNG nằm trong tên nhà thật — 'TƯỜNG TÂY' (tiệm cưới),
// 'tường hông', 'curtainwall', 'shpplaza', 'lienke' (liền kề), 'AnAn' — nên chỉ phủ quyết khi khối THẤP/MỎNG/THƯA
// (openVeto); 'ke'/'nan' neo theo token (ke_/nan\b cũ khớp nhầm 'lienke_'/'anan ').
const OPEN_RE = /garden|park|plaza|rail|wall|rao|tuong|caro|walk|(^|[_\s])(ke|nan)([_\s]|$)/;
const OPEN_VETO = { H: 4, CELLS: 30, THIN: 3.5, FILL: 0.3 };
// token (đã bỏ số đuôi) → công trình danh tính. Khớp ĐÚNG token; tiền tố dài khớp startsWith.
const CIVIC_EXACT = new Set(['ubnd', 'ub', 'nvh', 'cdc', 'hcdc', 'bv', 'bvps', 'cho', 'den', 'dinh', 'chua', 'yte', 'svd',
  'bidv', 'msb', 'acb', 'vib', 'scb', 'vab', 'vcb', 'baoviet', 'gate', 'cong', 'tt', 'thuvien', 'school', 'truong', 'cdkt']);
const CIVIC_PREFIX = ['congso', 'conso', 'coquan', 'truso', 'chicucthue', 'sotuphap', 'thanhdoan', 'danguy',
  'vanhoa', 'nhahoi', 'hoitruong', 'congvu', 'dienluc', 'tramyte', 'ytehongbang', 'benhvien', 'truongcong', 'mamnon', 'thpt',
  'thcs', 'nhatho', 'chocon', 'market', 'bazaar', 'khachsan', 'nhakhach', 'hanghai', 'cangvu', 'beboi',
  'khandai', 'newschool', 'skyline', 'legend',
  'congthu', 'dinhphap', 'congty'];   // công thự / dinh thự Pháp (công sở thời Pháp) + khuôn viên công ty có cổng-cờ
// cao ốc văn phòng/kính có tên (5-7 tầng, thấp hơn TOWER_H) — dáng riêng nhìn từ pano → giữ như tháp
const TOWER_PREFIX = ['caooc', 'toakinh'];
const CIVIC_INCL = ['hotel', 'bank', 'school', 'tower', 'hospital'];
// nhà DI SẢN thời Pháp (biệt thự, nhà Pháp cổ, dãy arcade, mansard, tháp góc) — đối chiếu pano_089/070/160/255/504:
// mô hình ô (tường vàng/kem, cửa vòm, cửa chớp xanh, mái ngói đỏ) giống ảnh thật hơn hẳn fabric chung → giữ nếu đủ lớn
const HERIT_RE = /phap|bietthu|biethu|villa|colonial|arcade|mansard|manoir|turret/;
// ghi đè tay theo tên đầy đủ (đối chiếu pano: công trình đứng riêng có danh tính / nhà nhầm token)
const NAME_KIND = {
  nhahang_bocong_hd: 'civic',     // nhà hàng bo cong đứng giữa bãi giải toả Hoàng Diệu (pano_015-021)
  tambac_phothuyen: 'house', cb_lam_block: 'house',
  tt_vanhoa: 'civic', samnec: 'house', pico_bachdang: 'house',
  tb_tapthe_cho: 'house', w4_maytinh_hanghai: 'house',   // 'cho'/'hanghai' ở đây là tên phố/tiệm, không phải chợ/cơ quan
  tb_goldstar: 'civic', tb_goldstar_thap: 'civic',       // bệnh viện quốc tế (pano_537-540)
  // CÁNH PHỤ của khuôn viên giữ lại (phản biện WP3: tách khuôn viên → cánh bị gỡ, ô trống lấp fabric chung)
  dl_hxh_wing: 'heritage',                                // cánh 1T vàng mái ngói đỏ cạnh biệt thự dl_hxh_villa_* (pano_504_h090)
  tb_fiin_wing: 'civic', tb_antra_wing: 'civic',          // cánh VP sau cổng tb_fiin_cong / tb_antra_cong
  // nhà RIÊNG dựng đúng ảnh (không phải dãy sinh tự động) — fabric chung không tái tạo được
  w5_cafe_gach_dth: 'bespoke',                            // quán cà phê tường gạch hoa thông gió (pano_048_h090)
  w5_phonglan_bld: 'tower',                               // cao ốc kính 6T có tên (pano_048)
};
// token bỏ số nhà đuôi (kể cả '17a', '246b'): 'w5_cdc17a' → ['w', 'cdc']
function tokens(name) { return name.toLowerCase().split(/[_\s\-.,·—]+/).map((t) => t.replace(/\d+[a-z]?$/, '')).filter(Boolean); }
export function nameKind(name) {
  const n = (name || '').toLowerCase();
  if (!n) return '';
  if (NAME_KIND[n]) return NAME_KIND[n];
  if (SYS_RE.test(n)) return 'sys';
  if (TREE_RE.test(n)) return 'tree';
  for (const t of tokens(n)) {
    if (CIVIC_EXACT.has(t)) return 'civic';
    for (const p of CIVIC_PREFIX) if (t.startsWith(p)) return 'civic';
    for (const p of CIVIC_INCL) if (t.includes(p)) return 'civic';
  }
  for (const t of tokens(n)) for (const p of TOWER_PREFIX) if (t.startsWith(p)) return 'tower';
  if (PROP_RE.test(n)) return 'propn';
  if (OPEN_RE.test(n)) return 'open';
  if (HERIT_RE.test(n)) return 'heritage';
  return '';
}
// tên 'open' (yếu) chỉ phủ quyết khi khối thấp / ít ô / mỏng (tường, rào, bậc) / thưa (vườn có chòi rải rác)
function openVeto(S, height) {
  const V = OPEN_VETO;
  if (height < V.H || S.size < V.CELLS) return true;
  const r = minRect(hull([...S].map((k) => [KX(k) + 0.5, KZ(k) + 0.5])));
  return 2 * Math.min(r.hx, r.hz) + 1 < V.THIN || S.size < V.FILL * (2 * r.hx + 1) * (2 * r.hz + 1);
}
// cánh/nhà phụ cùng khuôn viên: tên có token wing/annex/canh + chung 2 token đầu với công trình giữ lại ≤45 m → cùng loại
const WING_RE = /(^|[_\s])(wing|annex|canh)([_\s]|$)/;
const prefix2 = (name) => tokens(name).slice(0, 2).join('_');
// trùng lặp: bản ưu tiên (vẽ lại theo audit mới hơn) thắng bất kể điểm hạng
const DUP_PREFER = new Set(['s4_biethu_tp']);   // biển 'CHO THUÊ NHÀ' + cổng sắt xanh đúng audit pano_398_h180
function styleHint(name) {
  const n = (name || '').toLowerCase();
  if (/phap|bietthu|biethu|villa|colonial|arcade|mansard|manoir|turret|marble/.test(n)) return 'villa';
  if (/kinh|glass|curtainwall|toakinh|caooc|office/.test(n)) return 'glass';
  if (/tapthe|ktt|apt|chungcu/.test(n)) return 'ktt';
  if (/kho|xuong|shed|warehouse|garage|gara|cap4|ton\b/.test(n)) return 'shed';
  if (/oldrow|phoco|nhaco|cu\b|ruin|catcut|lanong|hangkenh|tambac/.test(n)) return 'old';
  return 'tube';
}

// ---------- COMMIT (cửa ra khối ô) ----------
function commitSink(sink, THREE, realScene, realFC, colliders, opts) {
  const t0 = performance.now();
  const PR = CELLSINK_PARAMS;
  const { recs, cols, fcs, stats } = sink;
  const foliage = new Set(opts.foliage || []);
  const MODE = CELLSINK_MODE;
  const DBG = MODE === 'debug' || MODE === 'dump';

  // 1) hình chiếu + phân loại thô
  const items = recs.map((r, i) => {
    const name = r.o.name || '';
    const tag = r.o.userData && r.o.userData.kind || '';
    const nk = nameKind(name);
    const it = { i, seq: r.seq, src: r.src, o: r.o, name, tag, nk, kind: '', bldg: false, removed: '' };
    if (tag === 'sys' || nk === 'sys') { it.kind = 'sys'; return it; }
    it.shape = extractShape(r.o, foliage);
    const pts = []; for (const q of it.shape.meshes) for (const p of q.h) pts.push(p);
    it.hull = hull(pts);
    const mc = massCells(it.shape);
    it.S = mc.S; it.height = mc.top - mc.base; it.base = mc.base;
    // HÌNH HỌC quyết trước (≥MIN_CELLS ô đặc, cao ≥MIN_H); tên chỉ phủ quyết khi: thẻ prop/tree/open đặt tay, tên cây/
    // đồ phố (mạnh), hoặc tên không gian mở/tường (yếu) VÀ khối thấp/mỏng/thưa (openVeto).
    const massive = mc.S.size >= PR.MIN_CELLS && it.height >= PR.MIN_H;
    const veto = tag === 'prop' || tag === 'tree' || tag === 'open' || nk === 'tree' || nk === 'propn' ||
      (nk === 'open' && massive && openVeto(mc.S, it.height));
    it.bldg = massive && !veto;
    if (!it.bldg) { it.kind = tag || (nk === 'tree' ? 'tree' : nk === 'open' || nk === 'propn' ? 'open' : 'prop'); return it; }
    it.kind = tag || (nk === 'civic' || nk === 'house' || nk === 'tower' || nk === 'bespoke' ? nk
      : nk === 'heritage' && (mc.S.size >= PR.HERIT_MIN || NAME_KIND[name.toLowerCase()]) ? 'heritage'   // ghi đè tay: bỏ ngưỡng
      : it.height >= PR.TOWER_H ? 'tower' : 'house');
    return it;
  });
  const tShape = performance.now();

  if (MODE === 'dump') {
    sink.settleTextures([]);
    _report = dumpReport(items, cols, fcs, stats, performance.now() - t0);
    sink.release();
    return _report;
  }

  // 2) đối chiếu nhà thật
  const { D, G } = realBuildings();
  // nhà SINH (FLAG.SYNTH, RB v1: phỏng đoán lấp chỗ trống) KHÔNG làm bằng chứng gỡ nhà tay — hợp đồng WP1 v1
  // (buildings_data.js FLAG.SYNTH); nhà sinh dưới nhà tay giữ lại sẽ bị WP2 bỏ qua claim 'cell'.
  const SYN = FLAG && FLAG.SYNTH ? FLAG.SYNTH : 0;
  const realB = (b) => b >= 0 && !(D.flags[b] & SYN);
  const bl = items.filter((it) => it.bldg);
  for (const it of bl) {
    const keys = [...it.S]; it.keys = keys;
    const n = keys.length, step = Math.max(1, Math.ceil(n / 150));
    let hit = 0, tot = 0; const per = new Map();
    let sx = 0, sz = 0;
    for (const k of keys) { sx += KX(k) + 0.5; sz += KZ(k) + 0.5; }
    it.cx = sx / n; it.cz = sz / n;
    for (let j = 0; j < n; j += step) {
      tot++; const b = G.at(KX(keys[j]) + 0.5, KZ(keys[j]) + 0.5);
      if (realB(b)) { hit++; per.set(b, (per.get(b) || 0) + 1); }
    }
    it.frac = tot ? hit / tot : 0;
    it.perB = per; it.nS = tot;   // W5-A 3c dùng lại (không lấy mẫu lần 2)
    let bb = -1, bn = 0; for (const [b, c] of per) if (c > bn) { bn = c; bb = b; }
    it.realB = bb;
    const H = hull(keys.map((k) => [KX(k) + 0.5, KZ(k) + 0.5]));
    it.H = H;
    it.dReal = it.frac > 0 ? 0 : Infinity;
    // chỉ NHÀ chưa bị gỡ vì đè mới cần khoảng cách tới footprint thật gần nhất (≤ NEAR+1 m)
    if (it.kind !== 'house' || it.frac >= PR.OVERLAP || it.frac > 0) continue;
    let rad = 0; for (const [x, z] of H) rad = Math.max(rad, Math.hypot(x - it.cx, z - it.cz));
    let dmin = Infinity, dB = -1;
    G.near(it.cx, it.cz, rad + PR.NEAR + 1, (b) => {
      if (dmin <= PR.NEAR || !realB(b)) return;   // đủ để quyết định / bỏ nhà sinh
      const d = polyHullDist(D, G, b, H);
      if (d < dmin) { dmin = d; dB = b; }
    });
    it.dReal = dmin; if (it.realB < 0 && dmin <= PR.NEAR) it.realB = dB;
  }
  const tReal = performance.now();

  // 2b) cánh phụ khuôn viên: 'xx_yy_wing' cạnh công trình giữ lại cùng tiền tố 'xx_yy' (≤45 m) → cùng loại (không tách)
  for (const it of bl) {
    if (it.kind !== 'house' || it.tag || !WING_RE.test(it.name.toLowerCase())) continue;
    const pf = prefix2(it.name);
    for (const o of bl) if (o !== it && o.kind !== 'house' && prefix2(o.name) === pf && Math.hypot(o.cx - it.cx, o.cz - it.cz) <= 45) { it.kind = o.kind; it.wingOf = o.name; break; }
  }

  // 3) quyết định gỡ (chỉ NHÀ chung chung)
  const live = MODE !== 'off';
  for (const it of bl) {
    if (it.kind !== 'house') continue;
    if (it.frac >= PR.OVERLAP) it.removed = 'overlap';
    else if (it.dReal <= PR.NEAR) it.removed = 'near';
  }
  // 3b) nhà DÃY SINH TỰ ĐỘNG (thẻ 'house' của rowP/cnRow/…) không có nhà thật gần mà đứng ≥PARK_FRAC trong polygon công
  //     viên/vườn hoa OSM → gỡ (vd ~10 ln_row trên thảm cỏ vườn hoa An Biên, cam_high_center) — KHÔNG claim chỗ cỏ.
  for (const it of bl) {
    if (it.removed || it.kind !== 'house' || it.tag !== 'house') continue;
    let inP = 0;
    for (const k of it.keys) if (inPark(KX(k) + 0.5, KZ(k) + 0.5)) inP++;
    if (inP >= PR.PARK_FRAC * it.keys.length) { it.removed = 'park'; it.parkFrac = +(inP / it.keys.length).toFixed(2); }
  }
  // 3c) Đợt 3 W5-A HERO-KIT: công trình DANH TÍNH dựng tay (hộp texture canvas — chấm cặp wave 4: "flat/generic/blurry box" ở
  //     ngân hàng 157/354, văn phòng 510/235, trường 060/051, khách sạn 230…) đè lên nhà THẬT mà ẢNH PANO xác nhận là công trình
  //     đặc trưng (js/herokit_data.js) → GỠ nhà ô; nhà thật + js/herokit.js dựng thay (khối đúng footprint, mặt tiền atlas sắc,
  //     hàng cột/mái che/rào cổng/mái chùa 3D). Chỉ khi ≥ 50% khối đặc của nhà ô nằm trên nhà thật CÓ chương trình (không gỡ
  //     khuôn viên lớn nhiều khối vì 1 khối có chương trình) và nhà ô KHÔNG cao vượt nhà thật (cao ≤ 1,6× + 6 m — giữ tháp 66 m
  //     dl_legend dựng tay trên footprint ghi 6 tầng); không gỡ 'bespoke' (dựng đúng ảnh), không đụng nhà thường.
  let nHero = 0; const heroCand = [];
  const heroMemo = new Map();
  const heroB = (b) => { let v = heroMemo.get(b); if (v === undefined) { const r = heroOfPoly(D, b); v = heroProg(r.hi) ? r.area : 0; heroMemo.set(b, v); } return v; };
  const heroP = (b) => { const r = heroOfPoly(D, b); return heroProg(r.hi); };
  // phản biện W5-A: KHÔNG gỡ nhà ô (a) CHÙA/đền (tên hoặc chương trình nhà thật = chùa: kit chùa fabric không dựng lại được mái
  // nhiều tầng ở khổ 2.190 m² — pano_276 tx_chua_hbt thành hội trường thuộc địa vàng), (b) loại 'heritage', (c) phủ nhà hero
  // ≥ 1.500 m² (chợ Con, khối ngân hàng/kinh158 2.321 m² lấp sân trước) — trừ khi có trong HERO_ALLOW (đã đối chiếu vệ tinh + pano)
  const HERO_ALLOW = new Set([]);
  // diện tích (xấp xỉ, m²) mỗi nhà thật bị các nhà ô DANH TÍNH còn giữ đè lên — nhà hero mà nhà ô KHÁC (giữ lại) vẫn đè
  // > 15% thì citygen sẽ giết nó theo claim 'cell' ⇒ gỡ nhà ô này chỉ để lại khoảng trống (phản biện r3: pano_510/235 văn phòng
  // b2805 bị biệt thự 'v4_lejardin_villa' đè 20% → 'dl_caooc_mk' phải GIỮ)
  // WP7-D (22/10/2026): "nhà ô KHÁC giữ lại" = nhà ô SẼ CÒN sau bước này. Bản cũ cộng cả nhà ô ĐANG được gỡ ⇒ 2 nhà ô cùng đè 1
  // nhà hero CHẶN NHAU, cả hai giữ lại, cả hai nhà hero chết (pano_275 h135/274: 'tx_school' + 'v6_hbt_thuvien151' cùng đè trường
  // b29597 ⇒ dãy trường 3 tầng b29606 sát vỉa hè bị claim giết, khung thành sân trống + tường trơn nhà sau). Nay lặp tới điểm
  // bất động: chỉ nhà ô KHÔNG thuộc tập gỡ mới chặn (tập gỡ chỉ co lại ⇒ dừng).
  const stepOf = (it) => Math.max(1, Math.ceil(it.keys.length / 150)), heroRows = [];
  for (const it of bl) {
    if (it.removed || it.kind === 'house' || it.kind === 'bespoke') continue;
    const n = it.keys.length, tot = it.nS || 1;
    let hit = 0, maxFl = 0, area = 0; const seen = new Set();
    for (const [b, cnt] of it.perB || []) {
      if (!heroB(b)) continue;
      hit += cnt; seen.add(b); area += heroB(b); maxFl = Math.max(maxFl, D.floors[b]);
    }
    // TÊN nhà ô nói công năng (bank → ngân hàng, chicucthue → công sở, chua → chùa…): chỉ gỡ khi ảnh xác nhận CÙNG họ công
    // trình trong 45 m (nhà thật đó sẽ dựng thay) — ngân hàng kính xanh pano_418 KHÔNG bị thay bằng công sở trắng
    // của chi cục thuế bên cạnh; tên không nói gì → cần ≥ 50% khối đặc nằm trên nhà hero
    const np = heroProgOfName(it.name);
    const fam = np ? heroFamily(np) : 0, famNear = np ? heroesNear(it.cx, it.cz, 45).some((q) => heroFamily(heroProg(q)) === fam) : false;
    const frac = hit / tot, hMax = maxFl ? 3.9 + Math.max(0, maxFl - 1) * 3.3 : 15, hOK = it.height <= hMax * 1.6 + 6;
    // tên nói công năng + nhà thật CÙNG họ trong 45 m = nhà ô là BẢN DỰNG TAY TRÙNG (có khi lệch chỗ: 'chicucthue' đặt đè cây xăng
    // pano_418, nhà thật chi cục thuế nằm cạnh) → gỡ dù khối đặc không nằm trên nhà hero
    // + nhà ô phải đè (≥ 30% khối đặc) lên nhà hero sẽ dựng thay — tính CẢ nhà SINH (FLAG.SYNTH: lô cây xăng 418 là lô sinh) —
    //   nếu không gỡ nhà ô chỉ để lại khoảng trống (phản biện r3: pano_354 h0 trường 'tb_truong_dth' mất, nhà thật b2025 ở chỗ khác)
    let fracS = frac;
    if (np && famNear && frac < 0.3) {
      const keys = it.keys, step = Math.max(1, Math.ceil(n / 150)); let t2 = 0, h2 = 0;
      for (let j = 0; j < n; j += step) { t2++; const b = G.at(KX(keys[j]) + 0.5, KZ(keys[j]) + 0.5); if (b >= 0 && heroB(b)) h2++; }
      fracS = t2 ? h2 / t2 : 0;
    }
    let progMax = 0, pa = -1;   // chương trình nhà hero chiếm nhiều khối đặc nhất (báo cáo + luật chùa)
    for (const [b, cnt] of it.perB || []) if (heroB(b) && cnt > pa) { pa = cnt; progMax = heroP(b); }
    let pagoda = np === HP.PAGODA; for (const b of seen) if (heroP(b) === HP.PAGODA) pagoda = true;
    const keepId = !HERO_ALLOW.has(it.name) && (pagoda || it.kind === 'heritage' || area >= 1500);
    const ok0 = hOK && !keepId && (np ? famNear && fracS >= 0.3 : frac >= 0.5);   // mọi điều kiện trừ "bị nhà ô còn lại chặn"
    if (!hit && !ok0) continue;
    heroRows.push({ it, seen, ok: ok0, row: [it.name, it.kind, +frac.toFixed(2), n, Math.round(area), +it.height.toFixed(1), [...seen].join('+'), 0, Math.round(it.cx), Math.round(it.cz), progMax, keepId ? 1 : 0] });
  }
  for (let pass = 0; pass < 16; pass++) {
    const cov = new Map(), gone = new Set(heroRows.filter((h) => h.ok).map((h) => h.it));
    for (const o of bl) if (!o.removed && !gone.has(o) && o.kind !== 'house' && o.perB) for (const [b, c] of o.perB) cov.set(b, (cov.get(b) || 0) + c * stepOf(o));
    let changed = false;
    for (const h of heroRows) if (h.ok) for (const b of h.seen) if ((cov.get(b) || 0) > 0.15 * heroB(b)) { h.ok = false; changed = true; break; }
    if (!changed) break;
  }
  for (const h of heroRows) {
    h.row[7] = h.ok ? 1 : 0; heroCand.push(h.row);
    if (h.ok) { h.it.removed = 'hero'; nHero++; }
  }
  // 3d PINNED: owner footprints supersede civic/tower stand-ins before duplicate selection.
  const ownerPins = matchOwnerPins(D), pinned = []; let nPinned = 0;
  if (ownerPins instanceof Map) for (const it of bl) {
    if (it.removed || (it.kind !== 'civic' && it.kind !== 'tower')) continue;
    const shapes = claimRects(it).map(r => ({ cx: r.cx, cz: r.cz, hx: r.hx + 0.5, hz: r.hz + 0.5, rot: r.rot }));
    for (const [b, pin] of ownerPins) {
      const pinPts = []; for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) pinPts.push([D.x[v], D.z[v]]);
      const frac = shapesOverlapFrac(pinPts, shapes);
      if (!shapesContain(shapes, pin.cx, pin.cz) && frac <= 0.2) continue;
      it.removed = 'pinned'; it.pinnedBy = pin.way; nPinned++;
      pinned.push([it.name, pin.way, +frac.toFixed(4)]); break;
    }
  }
  // 4) trùng lặp giữa các nhà còn lại (ưu tiên: danh tính > nhà; khớp nhà thật hơn; chi tiết hơn; vẽ trước)
  const surv = bl.filter((it) => !it.removed);
  const cellOwner = new Map();
  for (const it of surv) for (const k of it.keys) { const a = cellOwner.get(k); if (a) a.push(it); else cellOwner.set(k, [it]); }
  const pairs = new Map();
  for (const it of surv) for (const k of it.keys) {
    const a = cellOwner.get(k); if (a.length < 2) continue;
    for (const o of a) if (o.i > it.i) { const pk = it.i * 100000 + o.i; pairs.set(pk, (pairs.get(pk) || 0) + 1); }
  }
  const byI = new Map(items.map((it) => [it.i, it]));
  const rank = (it) => (it.kind === 'house' ? 0 : 4) + it.frac * 2 + Math.min(1, it.shape.tris / 3000);
  const dups = [];
  for (const [pk, inter] of [...pairs.entries()].sort((a, b) => b[1] - a[1])) {
    const A = byI.get(Math.floor(pk / 100000)), B = byI.get(pk % 100000);
    if (A.removed || B.removed) continue;
    const sa = A.keys.length, sb = B.keys.length;
    const small = sa <= sb ? A : B, big = small === A ? B : A;
    // (a) NẰM TRỌN: nhà nhỏ ≥90% bên trong nhà lớn không thấp hơn → bản vẽ lại (chợ Con ×2…)
    const contained = inter >= 0.9 * small.keys.length && big.height >= small.height - 1;
    if (!contained) {
      if (inter < PR.DUP_MIN * Math.min(sa, sb) || inter < PR.DUP_MAX * Math.max(sa, sb)) continue;
      const hr = Math.max(A.height, B.height) / Math.max(0.1, Math.min(A.height, B.height));
      if (hr > PR.DUP_HR) continue;   // tháp trên khối đế KHÔNG phải trùng
    }
    const pref = DUP_PREFER.has(A.name) ? A : DUP_PREFER.has(B.name) ? B : null;
    const loser = pref ? (pref === A ? B : A) : contained ? small : rank(A) >= rank(B) ? B : A, winner = loser === A ? B : A;
    loser.removed = 'dup'; loser.dupOf = winner.name; dups.push([winner.name || '#' + winner.i, loser.name || '#' + loser.i]);
  }

  // 5a) KHOẢNG TRỐNG (Đợt 3 W2-A, js/clearance.js) cho NHÀ còn giữ: chân lấn hành lang phố (quá facadeLine của phố có vỉa,
  //     mép ngõ h/w), đứng trên lòng đường, hoặc thân < 3 m camera pano (camera trong hành lang + mặt tiền đã ở đúng
  //     facadeLine thì KHÔNG tính — lệch dữ liệu camera) → DỜI LÙI theo pháp tuyến phố (≤ 8 m; cao ốc ≥ 15 m ≤ 14 m;
  //     danh tính ≤ 12 m) — KHÔNG dời vào ô khối đặc của nhà ô giữ khác (lưới chiếm chỗ occ, cập nhật sau mỗi lần dời).
  //     CÔNG TRÌNH DANH TÍNH (civic/tower/heritage/bespoke — phản biện W2-A):
  //       • ngõ h/w "mềm" (chỉ phố có vỉa p/s/t/r + camera): ngõ dịch vụ chạy qua khuôn viên/tháp dựng theo pano;
  //       • NHÓM CHỨA toạ độ thế giới trải > 20 m (beboi_haly: tranh tường + cổng + chòi + cọ + khối 5T) tách theo CON: chỉ
  //         con có khối đặc (khối chính) quyết dời cả nhóm; con PHỤ tự vi phạm → dời ≤ 6 m hoặc bỏ riêng con đó;
  //       • không dời nổi → GIỮ tại chỗ ('stuck', như dot3) trừ khi ≥ STREET_ON_MAX ô KHỐI CHÍNH nằm trên lòng phố có vỉa
  //         (công sở/tháp đặt tay theo tim phố cũ mà phố thật xuyên qua: cb_dbp_office, dth_congso_phap…) → gỡ.
  //     Nhà chung chung không dời nổi → gỡ ('clear'). Sau quyết định: mesh LÁ/THÂN CÂY đứng đất (tán nâng > 2,6 m mới miễn)
  //     và (danh tính kẹt) mesh phụ không phải khối chính mà chân trên lòng phố → bỏ riêng mesh đó.
  //     Ghi it.shift / it.partMoves / it.partDrops; áp dụng (vật thể, ô khối đặc, collider, FC, đồ treo) ở bước 7b.
  const clr = { moved: [], removed: [], stuck: [], dropped: [], ms: 0 };
  const tClr0 = performance.now();
  const IDENT = new Set(['civic', 'tower', 'heritage', 'bespoke']);
  const CLR_ON = live && clearanceReady();
  const lifted = (q) => q.y0 > LAND_Y + CLEAR.BODY_Y1;
  const isIdM = (e) => Math.abs(e[0] - 1) < 1e-6 && Math.abs(e[10] - 1) < 1e-6 && Math.abs(e[12]) < 1e-6 && Math.abs(e[14]) < 1e-6;
  const childOf = (o, m) => { let c = m; while (c && c.parent && c.parent !== o) c = c.parent; return c && c.parent === o ? c : null; };
  const bbOf = (hs) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const h of hs) for (const [x, z] of h) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, z0, x1, z1]; };
  // lưới chiếm chỗ: ô 1 m trong BAO LỒI khối đặc (it.H — cũng là hình claim/cellKept) của mọi nhà ô còn sống (sau khử trùng);
  // dời nhà không được làm phần chồng bao lồi với nhà giữ khác TĂNG (≤ max(1 ô, chồng sẵn tại chỗ))
  const hullCells = (it) => {
    if (it.hc) return it.hc;
    const out = [], H = it.H; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of H) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (H.length >= 3) for (let ix = Math.floor(x0); ix <= Math.floor(x1); ix++) for (let iz = Math.floor(z0); iz <= Math.floor(z1); iz++) if (inConvex(H, ix + 0.5, iz + 0.5)) out.push(KEY(ix, iz));
    for (const k of it.keys) out.push(k);   // (ô đặc ngoài bao lồi số học: an toàn)
    return (it.hc = [...new Set(out)]);
  };
  // THEO TỪNG CẶP (phản biện: tổng giảm mà 1 cặp tăng — s4_mamnon_dth × tb_bvps_trang 22,8 → 52,8 m²)
  const occ = new Map();   // ô → nhà | [nhà…] (đa số ô 1 chủ: không cấp phát mảng)
  const occAdd = (k, it) => { const a = occ.get(k); if (a === undefined) occ.set(k, it); else if (Array.isArray(a)) a.push(it); else occ.set(k, [a, it]); };
  const occDel = (k, it) => { const a = occ.get(k); if (a === undefined) return; if (a === it) { occ.delete(k); return; } if (!Array.isArray(a)) return; const i = a.indexOf(it); if (i >= 0) a.splice(i, 1); if (!a.length) occ.delete(k); else if (a.length === 1) occ.set(k, a[0]); };
  if (CLR_ON) for (const it of bl) if (!it.removed) for (const k of hullCells(it)) occAdd(k, it);
  // đa giác ĐỊA DANH thật (LM_POLY) cũng là "chủ" chiếm chỗ: nhà ô KHÔNG chạm địa danh tại chỗ thì không được dời vào nó;
  // nhà ĐÃ chồng sẵn (v6_ndc_tower13 × thptnq 182 m² từ dot3) thì không chặn — chặn làm nó kẹt giữa hành lang phố
  // (pano_427 lấn phố 0,64). Chỉ raster phần đa giác gần nhà ô còn sống.
  if (CLR_ON) {
    const bbs = bl.filter((it) => !it.removed).map((it) => bbOf([it.H]));
    for (const [key, P] of Object.entries(LM_POLY || {})) {
      const b = bbOf([P]), lm = { lm: key, H: P }, done = new Set();
      // chỉ phần đa giác trong hộp (nới 14 m = dời tối đa) của nhà ô chạm nó — không raster cả khuôn viên chợ/UBND
      for (const q of bbs) {
        const x0 = Math.max(b[0], q[0] - 14), x1 = Math.min(b[2], q[2] + 14), z0 = Math.max(b[1], q[1] - 14), z1 = Math.min(b[3], q[3] + 14);
        if (x0 > x1 || z0 > z1) continue;
        for (let ix = Math.floor(x0); ix <= Math.floor(x1); ix++) for (let iz = Math.floor(z0); iz <= Math.floor(z1); iz++) {
          const k = KEY(ix, iz); if (done.has(k)) continue; done.add(k);
          const x = ix + 0.5, z = iz + 0.5; let c = false;
          for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
          if (c) occAdd(k, lm);
        }
      }
    }
  }
  const tOcc = performance.now(); let tMain = 0, tPart = 0;
  const occPairs = (it, ox, oz) => {   // → Map(nhà khác → số ô chồng) khi dời (ox,oz)
    const m = new Map();
    for (const k of hullCells(it)) { const a = occ.get(KEY(KX(k) + ox, KZ(k) + oz)); if (a === undefined) continue; if (Array.isArray(a)) { for (const o of a) if (o !== it) m.set(o, (m.get(o) || 0) + 1); } else if (a !== it) m.set(a, (m.get(a) || 0) + 1); }
    return m;
  };
  const occMove = (it, ox, oz) => {
    const hc = hullCells(it);
    for (const k of hc) occDel(k, it);
    for (const k of hc) occAdd(KEY(KX(k) + ox, KZ(k) + oz), it);
  };
  // mảnh phụ là TẤM MỎNG (tranh tường, rào): mọi mesh cao ≥ 1,8 m dày < THIN, có mesh dài ≥ 3 m → luật lấp khung
  const thinOf = (qs) => { let wall = false; for (const q of qs) { if (q.y1 - q.y0 < 1.8 || q.h.length < 3) continue; if (minWidth(q.h) >= CLEAR.THIN) return false; const b = bbOf([q.h]); if (Math.max(b[2] - b[0], b[3] - b[1]) >= 3) wall = true; } return wall; };
  // 1 mảnh phụ (danh sách mesh) vi phạm luật 'small' tại dời (dx,dz)? noCam: chỉ xét chân trên lòng phố
  const partS = (qs, noCam) => { const Sq = samplesFromHulls(qs); Sq.softAlley = true; if (noCam) Sq.body = []; else Sq.thin = thinOf(qs); return Sq; };
  const partBad = (qs, dx, dz, noCam) => {
    const Sq = partS(qs, noCam); if (!Sq.nMesh) return false;
    return evalShift(Sq, dx, dz, 'small').bad;
  };
  if (CLR_ON) for (const it of bl) {
    if (it.removed) continue;
    const tm0 = performance.now();
    const ident = IDENT.has(it.kind);
    const [hx0, hz0, hx1, hz1] = bbOf([it.hull]);
    const container = ident && it.o.isGroup && isIdM(it.o.matrixWorld.elements) && Math.max(hx1 - hx0, hz1 - hz0) > 20;
    // phần CHÍNH: nhóm chứa → các con có mesh khối đặc; còn lại → cả vật thể. Mesh lá/thân cây + đường kẻ không quyết dời.
    let mainKids = null;
    if (container) { mainKids = new Set(); for (const q of it.shape.meshes) if (q.massive) { const c = childOf(it.o, q.m); if (c) mainKids.add(c); } }
    const inMain = (q) => !mainKids || mainKids.has(childOf(it.o, q.m));
    const bodyQ = it.shape.meshes.filter((q) => !q.line && !q.leafy && inMain(q));
    const S = samplesFromHulls(bodyQ); S.facadeExempt = true; S.softAlley = ident;
    const where = [+it.cx.toFixed(1), +it.cz.toFixed(1)];
    let dx = 0, dz = 0, stuck = false;
    const e0 = S.nMesh ? evalShift(S, 0, 0, 'bldg') : { bad: false };
    if (e0.bad) {
      const ov0 = occPairs(it, 0, 0), hc = hullCells(it), cnt = new Map();
      // dừng sớm ở cặp đầu tiên vượt ngưỡng (đo: occPairs dựng Map đầy đủ mỗi ứng viên ~20 ms)
      S.occ = (sx, sz) => {
        const ox = Math.round(sx), oz = Math.round(sz); cnt.clear();
        for (const k of hc) {
          const a = occ.get(KEY(KX(k) + ox, KZ(k) + oz)); if (a === undefined) continue;
          if (Array.isArray(a)) { for (const o of a) { if (o === it || (o.lm && ov0.get(o))) continue; const n = (cnt.get(o) || 0) + 1; cnt.set(o, n); if (n > Math.max(1, ov0.get(o) || 0)) return true; } }
          else if (a !== it && !(a.lm && ov0.get(a))) { const n = (cnt.get(a) || 0) + 1; cnt.set(a, n); if (n > Math.max(1, ov0.get(a) || 0)) return true; }
        }
        return false;
      };
      const maxS = it.height >= 15 ? CLEAR.MAX_SHIFT_TOWER : CLEAR.MAX_SHIFT_BLDG;
      const mS = ident ? Math.max(maxS, 12) : maxS;
      let sol = solveShift(S, 'bldg', mS);
      // công trình danh tính không lùi nổi ra sau facadeLine: ít nhất RA KHỎI LÒNG PHỐ (+3 m camera) — nhà dãy arcade Pháp
      // có hành lang vòm trùm vỉa hè là đúng thật
      if (!sol && ident) { sol = solveShift(S, 'small', mS); if (sol) sol.partial = true; }
      if (sol) {
        it.shift = [sol.dx, sol.dz]; dx = sol.dx; dz = sol.dz; occMove(it, Math.round(dx), Math.round(dz));
        clr.moved.push([it.name, it.kind + (sol.partial ? '/partial' : '') + (container ? '/group' : ''), where, +sol.dx.toFixed(2), +sol.dz.toFixed(2)]);
      } else if (ident) {
        const ms = massOnStreet(it.shape.meshes.filter((q) => q.massive && inMain(q)).map((q) => q.h));
        if (ms.frac >= CLEAR.STREET_ON_MAX) { it.removed = 'clear'; clr.removed.push([it.name, it.kind + '/street', where, +ms.frac.toFixed(2)]); }
        else { stuck = true; clr.stuck.push([it.name, it.kind, where, +e0.pen.toFixed(2), +e0.pano.toFixed(2), +ms.frac.toFixed(2)]); }
      } else { it.removed = 'clear'; clr.removed.push([it.name, it.kind, where]); }
    }
    const tm1 = performance.now(); tMain += tm1 - tm0;
    if (it.removed) continue;
    // ---- mảnh PHỤ ----
    if (container) {
      // con phụ của nhóm chứa (tranh tường, cổng, chòi, cọ…): luật 'small' (lòng phố có vỉa + camera) tại dời của nhóm;
      // nhóm không dời → con vi phạm thử dời riêng ≤ 6 m, không được thì bỏ con đó
      const byKid = new Map();
      for (const q of it.shape.meshes) { if (q.line) continue; const c = childOf(it.o, q.m); if (!c || mainKids.has(c)) continue; let a = byKid.get(c); if (!a) byKid.set(c, (a = [])); a.push(q); }
      for (const [c, qs] of byKid) {
        const qq = qs.filter((q) => !q.leafy || !lifted(q));
        if (!qq.length || !partBad(qq, dx, dz, false)) continue;
        const bb = bbOf(qs.map((q) => q.h));
        let sol = null;
        if (!dx && !dz) { const Sc = partS(qq, false); Sc.corrCap = corrCount(Sc, 0, 0) + 1; sol = solveShift(Sc, 'small', Sc.thin ? CLEAR.THIN_SHIFT : CLEAR.MAX_SHIFT_SMALL); }
        let tr = null;
        if (sol) { c.position.x += sol.dx; c.position.z += sol.dz; (it.partMoves || (it.partMoves = [])).push([...bb, sol.dx, sol.dz]); clr.moved.push([it.name + '>' + (c.name || c.type), 'part', where, +sol.dx.toFixed(2), +sol.dz.toFixed(2)]); }
        else if (!dx && !dz && thinMeshOf(c) && (tr = trimThinWall(c, 'small'))) {
          // tranh tường/rào mỏng: CẮT đoạn sát camera / trên lòng phố, giữ phần còn lại (pano_548 vẫn thấy tranh tường beboi)
          (it.partDead || (it.partDead = [])).push(tr.deadAt);
          clr.trimmed = (clr.trimmed || 0) + 1; clr.dropped.push([it.name, (c.name || c.type) + '/trim', [+((bb[0] + bb[2]) / 2).toFixed(1), +((bb[1] + bb[3]) / 2).toFixed(1)], tr.segs, +tr.cut.toFixed(1)]);
        }
        else { it.o.remove(c); (it.partDrops || (it.partDrops = [])).push(bb); clr.dropped.push([it.name, c.name || c.type, [+((bb[0] + bb[2]) / 2).toFixed(1), +((bb[1] + bb[3]) / 2).toFixed(1)]]); }
      }
    }
    // mesh lá/thân cây ĐỨNG ĐẤT (chậu cây cảnh, cây trong khuôn viên) + (danh tính kẹt) mesh phụ không phải khối chính: chân
    // trên lòng phố có vỉa (lá: cả camera) → bỏ riêng mesh (nhà vẫn giữ)
    // (mesh phụ chạm/sát khối chính ≤ 0,5 m — cột hành lang vòm, ban công, bậc — là MỘT PHẦN nhà: không bỏ)
    // (lọc nhanh: nhà xa mọi phố và camera → không mảnh phụ nào vi phạm được)
    if (!nearAnyRoad(hx0 + dx, hz0 + dz, hx1 + dx, hz1 + dz, 'small') && !nearestPano((hx0 + hx1) / 2 + dx, (hz0 + hz1) / 2 + dz, Math.hypot(hx1 - hx0, hz1 - hz0) / 2 + CLEAR.PANO_R)) continue;
    const massBB = stuck ? it.shape.meshes.filter((q) => q.massive && inMain(q)).map((q) => bbOf([q.h])) : [];
    const touchesMass = (q) => { const b = bbOf([q.h]); return massBB.some((m) => b[0] <= m[2] + 0.5 && b[2] >= m[0] - 0.5 && b[1] <= m[3] + 0.5 && b[3] >= m[1] - 0.5); };
    for (const q of it.shape.meshes) {
      if (q.line || q.m === it.o || !q.m.parent || !inMain(q)) continue;
      const ground = q.leafy && !lifted(q);
      if (!ground && !(stuck && !q.massive && !touchesMass(q))) continue;
      if (!partBad([q], dx, dz, !ground)) continue;
      q.m.parent.remove(q.m);
      const bb = bbOf([q.h]); (it.partDrops || (it.partDrops = [])).push(bb);
      clr.dropped.push([it.name, (q.m.name || q.m.geometry.type) + (ground ? '/leaf' : ''), [+((bb[0] + bb[2]) / 2).toFixed(1), +((bb[1] + bb[3]) / 2).toFixed(1)]]);
    }
  }

  clr.t5a = +(performance.now() - tClr0).toFixed(1);
  clr.t5aParts = { occ: +(tOcc - tClr0).toFixed(1), main: +tMain.toFixed(1) };
  // 5) biển/mái hiên/điều hoà… treo trên mặt tiền nhà bị gỡ (vật thể RỜI cấp cao nhất) — nhà bị DỜI (5a) thì đồ treo dời theo
  const remCell = new Map(), shCell = new Map();
  for (const it of bl) if (it.removed) for (const k of it.keys) remCell.set(k, it); else if (it.shift) for (const k of it.keys) shCell.set(k, it);
  let propsRemoved = 0;
  for (const it of items) {
    if (it.bldg || it.kind === 'sys' || it.kind === 'tree' || !it.shape || !it.hull.length) continue;
    if (it.shape.meshes.every((q) => q.leafy || q.green)) continue;   // tán cây rời (cầu xanh) — không phải đồ treo
    let x = 0, z = 0; for (const [px, pz] of it.hull) { x += px; z += pz; } x /= it.hull.length; z /= it.hull.length;
    const ix = Math.floor(x), iz = Math.floor(z);
    for (const M of [remCell, shCell]) {
      let host = M.get(KEY(ix, iz));
      if (!host && it.shape.y0 >= (LAND_Y + 1.2)) {   // treo cao (không đứng trên vỉa hè) trong vành 1 m quanh nhà bị gỡ/dời
        for (let dx = -1; dx <= 1 && !host; dx++) for (let dz = -1; dz <= 1 && !host; dz++) host = M.get(KEY(ix + dx, iz + dz));
      }
      if (!host) continue;
      if (M === remCell) { it.removed = 'attached'; it.host = host.name; propsRemoved++; }
      else { it.shift = host.shift; it.host = host.name; }
      break;
    }
  }

  // 6a) CHỦ của collider + vòng FEATURED_CLEAR — tính TRƯỚC 5c (5c dời/gỡ collider của cụm nó xử lý; trước đây bước 6 tìm
  //     chủ theo toạ độ ĐÃ dời → collider kiốt đã dời có thể bị nhà dời 5a nhận làm của mình → dời 2 lần / bị xoá).
  //     Chủ = vật thể chứa tâm (ô khối đặc ±1 / bbox vật nhỏ), gần nhất theo thứ tự tạo.
  const owners = new Map();   // ô 8 m → items (vật nhỏ theo bbox)
  const OB = 8;
  for (const it of items) {
    if (it.kind === 'sys' || it.bldg || !it.hull || !it.hull.length) continue;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [x, z] of it.hull) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if ((x1 - x0) * (z1 - z0) > 4e4) continue;   // vật trải dài (hàng cây gộp…) không làm chủ
    it.bb = [x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5];
    for (let i = Math.floor(it.bb[0] / OB); i <= Math.floor(it.bb[2] / OB); i++) for (let j = Math.floor(it.bb[1] / OB); j <= Math.floor(it.bb[3] / OB); j++) {
      const k = KEY(i, j); const a = owners.get(k); if (a) a.push(it); else owners.set(k, [it]);
    }
  }
  const bldCell = new Map();
  for (const it of bl) for (const k of it.keys) { const a = bldCell.get(k); if (a) a.push(it); else bldCell.set(k, [it]); }
  // nhà vừa thêm NGAY TRƯỚC collider (không vật nào xen giữa) và collider nằm trong bbox bao lồi mọi mesh của nó (+0,5 m) →
  // ứng viên chủ: lều/cột/biển trước sân nằm NGOÀI ô khối đặc (collider lều bạt lqd_higashi từng sống sót giữa lòng LQĐ
  // sau khi nhà bị gỡ). Cây veg.plant (không vật thể) cạnh nhà khác không bị nhận nhầm vì phải liền thứ tự tạo.
  const bySeq = items.slice().sort((a, b) => a.seq - b.seq);
  const prevItem = (sq) => { let lo = 0, hi = bySeq.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (bySeq[m].seq < sq) { r = bySeq[m]; lo = m + 1; } else hi = m - 1; } return r; };
  const ownerOf = (x, z, sq) => {
    let best = null, bd = Infinity;
    const pv = prevItem(sq);
    if (pv && pv.bldg && pv.hull && pv.hull.length) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [hx, hz] of pv.hull) { if (hx < x0) x0 = hx; if (hx > x1) x1 = hx; if (hz < z0) z0 = hz; if (hz > z1) z1 = hz; }
      if (x >= x0 - 0.5 && x <= x1 + 0.5 && z >= z0 - 0.5 && z <= z1 + 0.5) { best = pv; bd = sq - pv.seq; }
    }
    const ix = Math.floor(x), iz = Math.floor(z);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const a = bldCell.get(KEY(ix + dx, iz + dz)); if (!a) continue;
      for (const it of a) { const d = Math.abs(it.seq - sq); if (d < bd) { bd = d; best = it; } }
    }
    const a = owners.get(KEY(Math.floor(x / OB), Math.floor(z / OB)));
    if (a) for (const it of a) {
      if (x < it.bb[0] || x > it.bb[2] || z < it.bb[1] || z > it.bb[3]) continue;
      const d = Math.abs(it.seq - sq); if (d < bd) { bd = d; best = it; }
    }
    return best;
  };
  const colOwn = live ? cols.map(({ c, seq }) => ownerOf(c.x, c.z, seq)) : [];
  const fcOwn = live ? fcs.map(({ e, seq }) => ownerOf(e[0], e[1], seq)) : [];

  // 5c) KHOẢNG TRỐNG cho vật thể KHÔNG phải nhà (cổng, tường rào, kiốt, ô dù chợ, lan can, đồ phố, đảo cỏ…) chưa gỡ/chưa dời
  //     theo chủ — MỘT lượt sweepAssemblies cho tất cả: mesh lẻ chồng nhau trên mặt bằng gom thành CỤM (cột + tán ô dù +
  //     sạp của 1 quầy là 3 mesh cấp cao nhất riêng — dời/gỡ riêng từng cái từng để tán ô lơ lửng); nhóm-chứa toạ độ thế
  //     giới trải > 20 m (dãy lều + rào dọc kè…) tách theo con; mesh gộp tách theo thành phần liên thông. Luật: lòng đường
  //     + camera; tấm tường/cổng cao ≥ 1,8 m dài ≥ 3 m (opts.wallLike) và khối ≥ 12 m² theo hành lang như nhà; TẤM MỎNG
  //     (< 1 m) thêm luật lấp khung ≤ 40% trong 6 m; không dời vào ô nhà ô giữ / footprint thật (occAt).
  //     Dải phân cách (median) là đồ ĐÚNG trên lòng → giữ; vật chỉ gồm TÁN lá dùng chung NÂNG CAO (> 2,6 m) bỏ qua —
  //     cây/bụi/cầu cây cảnh đứng đất (thân, chậu tròn) vẫn xét (phản biện: bs_nhakhachtp cầu lá + thân trên lòng phố t).
  let sweep = null;
  if (CLR_ON) {
    const objs = [], ownerIt = new Map();
    const canopy = (q) => { const mt = Array.isArray(q.m.material) ? q.m.material : [q.m.material]; return mt.some((m) => foliage.has(m)) && lifted(q); };
    for (const it of items) {
      if (it.bldg || it.removed || it.shift || it.kind === 'sys' || !it.shape) continue;
      if (/median/i.test(it.name) || it.shape.meshes.every(canopy)) continue;
      const o = it.o, e = o.matrixWorld.elements;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of it.hull) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const parts = o.isGroup && isIdM(e) && Math.max(x1 - x0, z1 - z0) > 20 ? o.children.slice() : [o];
      for (const p of parts) { objs.push(p); ownerIt.set(p, it); }
    }
    clr.t5c = +(performance.now() - tClr0).toFixed(1);
    // chiếm chỗ: ô khối nhà ô GIỮ (mọi cụm); footprint thật chỉ chặn ĐỒ NHỎ ('small') — tường/cổng/rào tôn khuôn viên vốn
    // đứng sát/lẫn mép nhà thật (đo: chặn cả chúng → gỡ thêm ~15 cổng/rào pano-tuned như mamnon_cong, lhp_gate)
    // (ô KHỐI ĐẶC — không phải bao lồi: rào/cổng khuôn viên nằm trong bao lồi của chính khuôn viên — đã tính dời 5a)
    const occS = new Set();
    for (const it of bl) if (!it.removed) { const ox = it.shift ? Math.round(it.shift[0]) : 0, oz = it.shift ? Math.round(it.shift[1]) : 0; for (const k of it.keys) occS.add(KEY(KX(k) + ox, KZ(k) + oz)); }
    const occAt = (x, z, mode) => occS.has(KEY(Math.floor(x), Math.floor(z))) || (mode === 'small' && realB(G.at(x, z)));
    const r = sweep = sweepAssemblies(objs, cols.map((q) => q.c), fcs.map((q) => q.e), { keep: (n) => /median/i.test(n), wallLike: true, occAt });
    flushClearance();
    clr.sweep = { pieces: r.pieces, assemblies: r.assemblies, kept: r.kept, moved: (r.moved || []).length, removed: (r.removed || []).length, stuck: (r.stuck || []).length, tPieces: r.tPieces, tLink: r.tLink, tE0: +(r.tE0 || 0).toFixed(1), tSolve: +(r.tSolve || 0).toFixed(1), ms: r.ms };
    for (const m of r.moved || []) clr.moved.push(m);
    for (const m of r.removed || []) clr.removed.push(m);
    // tấm mỏng bị CẮT (trimThinWall) → vật thể = đoạn còn lại đầu tiên (đoạn khác là bản sao cùng material, ngoài sink)
    if (r.replaced) for (const it of items) { const cl = r.replaced.get(it.o); if (cl && cl.length) { it.o = cl[0]; it.trimmed = cl.length; } }
    // vật thể cấp cao nhất đã rời cảnh (gỡ cả) → đánh dấu để báo cáo/atlas/bước 6 (collider của nó đã bị tách 1e7)
    for (const it of new Set(ownerIt.values())) if (!it.o.parent || (it.o.isGroup && it.o.children.length === 0 && ownerIt.get(it.o) !== it)) it.removed = 'clear';
  }
  clr.ms = +(performance.now() - tClr0).toFixed(1);

  // 6) collider + FC: chủ bị gỡ → bỏ; chủ dời → dời theo; mảnh phụ bị bỏ/dời riêng (5a) → theo mảnh; 5c đã tự xử lý cụm của nó
  const inBB = (b, x, z) => x >= b[0] - 0.3 && x <= b[2] + 0.3 && z >= b[1] - 0.3 && z <= b[3] + 0.3;
  const partFix = (o, x, z) => {
    if (o.partDead) for (const f of o.partDead) if (f(x, z)) return 'dead';
    if (o.partDrops) for (const b of o.partDrops) if (inBB(b, x, z)) return 'dead';
    if (o.partMoves) for (const b of o.partMoves) if (inBB(b, x, z)) return [b[4], b[5]];
    return null;
  };
  const deadCol = new Set(), deadFC = new Set(), shiftCol = [], shiftFC = [];
  if (live) {
    cols.forEach(({ c }, i) => {
      if (sweep && sweep.colTouched.has(c)) { if (sweep.colDead.has(c)) deadCol.add(c); return; }
      const o = colOwn[i]; if (!o) return;
      if (o.removed) { deadCol.add(c); return; }
      const pf = (o.partDrops || o.partMoves || o.partDead) ? partFix(o, c.x, c.z) : null;
      if (pf === 'dead') { deadCol.add(c); return; }
      const s0 = o.shift ? o.shift : [0, 0], s1 = pf || [0, 0];
      if (s0[0] || s0[1] || s1[0] || s1[1]) shiftCol.push([c, [s0[0] + s1[0], s0[1] + s1[1]]]);
    });
    fcs.forEach(({ e }, i) => {
      if (sweep && sweep.fcTouched.has(e)) { if (sweep.fcDead.has(e)) deadFC.add(e); return; }
      const o = fcOwn[i]; if (!o) return;
      if (o.removed) { deadFC.add(e); return; }
      const pf = (o.partDrops || o.partMoves || o.partDead) ? partFix(o, e[0], e[1]) : null;
      if (pf === 'dead') { deadFC.add(e); return; }
      const s0 = o.shift ? o.shift : [0, 0], s1 = pf || [0, 0];
      if (s0[0] || s0[1] || s1[0] || s1[1]) shiftFC.push([e, [s0[0] + s1[0], s0[1] + s1[1]]]);
    });
  }

  // 7) áp dụng: gỡ khỏi cảnh, nén mảng collider (colIdx còn null tới lần resolveCollisions đầu) + FEATURED_CLEAR
  const shops = [];
  let nRem = 0;
  const dead = new Set();
  if (live) {
    // gỡ HÀNG LOẠT: nén scene.children 1 lượt (remove() từng cái = indexOf+splice O(n²) trên ~3.300 con)
    for (const it of items) if (it.removed && it.o.parent === realScene) dead.add(it.o);
    const ch = realScene.children; let w = 0;
    for (let r = 0; r < ch.length; r++) { const o = ch[r]; if (dead.has(o)) { o.parent = null; o.dispatchEvent({ type: 'removed' }); } else ch[w++] = o; }
    ch.length = w; nRem = dead.size;
    if (deadCol.size) { let w = 0; for (let r = 0; r < colliders.length; r++) if (!deadCol.has(colliders[r])) colliders[w++] = colliders[r]; colliders.length = w; }
    if (deadFC.size) { let w = 0; for (let r = 0; r < realFC.length; r++) if (!deadFC.has(realFC[r])) realFC[w++] = realFC[r]; realFC.length = w; }
    // 7c) DỜI (W2-A 5a/5c): vật thể (position — nhóm chứa toạ độ thế giới cũng dời đúng), collider + FC của nó, ô khối đặc/
    //     bao lồi/tâm (cho claim + cellKept ở bước 8)
    for (const it of items) {
      if (!it.shift || it.removed) continue;
      const [dx, dz] = it.shift;
      it.o.position.x += dx; it.o.position.z += dz; it.o.updateMatrixWorld(true);
      if (it.bldg) {
        const ox = Math.round(dx), oz = Math.round(dz);
        it.keys = it.keys.map((k) => KEY(KX(k) + ox, KZ(k) + oz)); it.S = new Set(it.keys);
        it.H = it.H.map(([x, z]) => [x + dx, z + dz]); it.cx += dx; it.cz += dz;
      }
    }
    for (const [c, s] of shiftCol) { c.x += s[0]; c.z += s[1]; }
    for (const [e, s] of shiftFC) { e[0] += s[0]; e[1] += s[1]; }
  }
  // 7a) vẽ texture lười còn hiện ra (texture CHỈ nhà bị gỡ dùng → không bao giờ vẽ)
  const tTex0 = performance.now();
  sink.settleTextures(dead);
  const msTex = performance.now() - tTex0;
  // xuất thuộc tính nhà bị gỡ (trừ bản trùng — bản thắng vẫn đứng đó); chữ biển texture chưa vẽ lấy qua ngữ cảnh ghi chép
  if (live) for (const it of bl) if (it.removed === 'overlap' || it.removed === 'near' || it.removed === 'clear') shops.push(shopAttrs(it, sink.recordTexts));

  // 7b) ATLAS biển/mặt tiền của vật thể GIỮ LẠI: mỗi canvas "thường" (không lặp/lệch UV) → 1 ô trong vài trang 2048²,
  //     material dùng chung theo (loại, mặt, trang) → freezeStatic lượt 2 gộp theo material → ít draw call + ít upload.
  let atlas = null;
  const tA0 = performance.now();
  if (live && opts.atlas !== false) atlas = atlasKept(items.filter((it) => !it.removed && it.kind !== 'sys'), sink.createdTex, THREE);
  if (atlas) atlas.ms = +(performance.now() - tA0).toFixed(1);
  // W3-C: mảng tường/kính LỚN màu đặc của nhà giữ lại không được tô màu thương hiệu/kính tối cả mặt (js/cellfacade.js)
  const palette = live ? guardCellPalette(items.filter((it) => !it.removed && it.kind !== 'sys'), THREE) : null;
  const tApply = performance.now();
  // 8) claim cho mọi nhà/công trình GIỮ LẠI
  let nClaims = 0;
  const claimsDbg = [];
  if (live) for (const it of bl) {
    if (it.removed) continue;
    for (const r of claimRects(it)) {
      claimBox(r.cx, r.cz, r.hx + 0.5, r.hz + 0.5, r.rot, 'cell', it.name || '#' + it.i); nClaims++;
      if (DBG) claimsDbg.push([+r.cx.toFixed(1), +r.cz.toFixed(1), +(r.hx + 0.5).toFixed(1), +(r.hz + 0.5).toFixed(1), +r.rot.toFixed(4)]);
    }
  }

  // 9) báo cáo
  const cnt = (f) => items.filter(f).length;
  const bySec = {};
  for (const it of bl) {
    const s = (it.name.split('_')[0] || '(vô danh)'); const o = bySec[s] || (bySec[s] = { kept: 0, removed: 0 });
    if (it.removed) o.removed++; else o.kept++;
  }
  const keptTex = new Set(), keptMat = new Set();
  for (const it of items) if (!it.removed && it.kind !== 'sys') it.o.traverse((m) => {
    if (!m.material) return; for (const q of (Array.isArray(m.material) ? m.material : [m.material])) { keptMat.add(q); if (q.map && (sink.createdTex.has(q.map) || q.name === 'cellAtlas')) keptTex.add(q.map); }
  });
  _report = {
    mode: MODE, blockMs: +(t0 - stats.t0).toFixed(1), ms: +(performance.now() - t0).toFixed(1), msShape: +(tShape - t0).toFixed(1), msReal: +(tReal - tShape).toFixed(1), msApply: +(tApply - tReal).toFixed(1),
    objects: items.length, buildings: bl.length,
    // kinds = TỔNG nhà theo loại (kể cả bản trùng bị gỡ); keptKinds = chỉ nhà GIỮ LẠI (có claim)
    kinds: { civic: cnt((it) => it.bldg && it.kind === 'civic'), tower: cnt((it) => it.bldg && it.kind === 'tower'), heritage: cnt((it) => it.bldg && it.kind === 'heritage'), bespoke: cnt((it) => it.bldg && it.kind === 'bespoke'), house: cnt((it) => it.bldg && it.kind === 'house'),
      tree: cnt((it) => it.kind === 'tree'), open: cnt((it) => it.kind === 'open'), prop: cnt((it) => it.kind === 'prop'), sys: cnt((it) => it.kind === 'sys') },
    pinned,
    heroCand,   // W5-A: [tên, loại, phần khối đặc trên nhà hero, ô đặc, m² nhà hero, cao, nhà hero, gỡ?, cx, cz, chương trình nhà hero chính, giữ-danh-tính?]
    removed: { total: nRem, overlap: cnt((it) => it.removed === 'overlap'), near: cnt((it) => it.removed === 'near'), park: cnt((it) => it.removed === 'park'), dup: cnt((it) => it.removed === 'dup'), hero: nHero, pinned: nPinned, attached: propsRemoved },
    keptBuildings: bl.filter((it) => !it.removed).length,
    keptKinds: bl.filter((it) => !it.removed).reduce((o, it) => { o[it.kind] = (o[it.kind] || 0) + 1; return o; }, {}),
    wings: bl.filter((it) => it.wingOf).map((it) => [it.name, it.wingOf, it.kind]),
    colliders: { cells: cols.length, removed: deadCol.size }, featuredClear: { cells: fcs.length, removed: deadFC.size },
    claims: nClaims, dups, bySection: bySec,
    tex: { calls: stats.texCalls, created: stats.texNew, keyHit: stats.texHit, drawn: stats.texDrawn, grid: stats.texGrid, neverDrawn: stats.texSkipped, drawMs: +stats.texMs.toFixed(1), settleMs: +msTex.toFixed(1), kept: keptTex.size, keptBySize: [...keptTex].reduce((o, t) => { const k = t.name || (t.image ? t.image.width + "x" + t.image.height : "?"); o[k] = (o[k] || 0) + 1; return o; }, {}) }, materialsKept: keptMat.size,
    memo: { hit: stats.memoHit, miss: stats.memoMiss }, atlas, palette, brandHits: stats.brandHits,
    clear: clr,   // W2-A: {moved:[[tên,loại,[x,z],dx,dz]], removed, stuck, ms}
    shops,
    // nhà ô GIỮ LẠI + bao lồi ô khối đặc (để WP2 CẮT footprint thật theo đa giác thay vì bỏ/giữ cả footprint)
    kept: live ? bl.filter((it) => !it.removed).map((it) => ({ name: it.name, kind: it.kind, cx: +it.cx.toFixed(1), cz: +it.cz.toFixed(1), h: +it.height.toFixed(1), hull: it.H.map(([x, z]) => [+x.toFixed(1), +z.toFixed(1)]) })) : [],
  };
  if (DBG) _report.debug = {
    items: bl.map((it) => ({ n: it.name, k: it.kind, r: it.removed, f: +it.frac.toFixed(2), d: isFinite(it.dReal) ? +it.dReal.toFixed(1) : -1, h: +it.height.toFixed(1), H: it.H.map(([x, z]) => [+x.toFixed(1), +z.toFixed(1)]) })),
    claims: claimsDbg,
    attached: items.filter((it) => it.removed === 'attached').map((it) => [it.name || it.o.type, it.host, +it.shape.y0.toFixed(1), it.shape.meshes.length]),
  };
  sink.release();
  if (typeof console !== 'undefined') console.log(`[cellsink] ${MODE}: ${bl.length} nhà ô → giữ ${_report.keptBuildings}, gỡ ${nRem} (đè ${_report.removed.overlap}, gần ${_report.removed.near}, cỏ ${_report.removed.park}, trùng ${_report.removed.dup}, hero ${nHero}, đồ treo ${propsRemoved}); collider −${deadCol.size}, FC −${deadFC.size}; claim ${nClaims}; khoảng trống: dời ${clr.moved.length}, gỡ ${clr.removed.length}, kẹt ${clr.stuck.length} (${clr.ms} ms); ${_report.ms} ms`);
  return _report;
}
const LAND_Y = 2;   // = LAND_H world.js (nền phố phẳng)

// ---------- atlas texture cho vật thể ô giữ lại ----------
// Điều kiện "thường": material Lambert/Basic một-mảng, map ∈ texture do khối ô tạo, repeat 1/offset 0/rotation 0,
// không trong suốt/alphaTest/vertexColors/màu nhuộm (color trắng), không emissive/map phụ, onBeforeCompile mặc định,
// và UV của geometry nằm trong [0,1]. Ô atlas = kích thước canvas gốc (ảnh lùi vào G px mỗi bên, viền kéo giãn chống
// loang mip). Mỗi mesh nhận geometry CLONE (UV đổi sang ô atlas) + material atlas dùng chung.
// Viền G px NẰM NGOÀI ảnh theo trục ngắn (<512: ô = n+2G, ảnh 1:1 không co) — G=8 an toàn tới mip 3 (phản biện: G=4 co
// ảnh vào trong → mờ chữ + biển kề nhau loang ở mip xa). Trục ≥512 giữ ô = cỡ gốc, ảnh co 2G (≤3%): nếu nới thì ảnh rộng
// 1024 thành 1040 → 1 ảnh/kệ 2048, trang 7 → 9.
const AT_PAGE = 2048, AT_G = 8;
// viền theo cỡ ảnh: ≥128 px → 8 (an toàn tới mip 3); ảnh nhỏ (64/32 px — ở mip 3 đã là đốm 4-8 texel) → 4/2, đỡ phình trang
const atG = (w, h) => Math.max(2, Math.min(AT_G, Math.floor(Math.min(w, h) / 16)));
function atlasKept(kept, createdTex, THREE) {
  const plain = (q) => q && !Array.isArray(q) && (q.isMeshLambertMaterial || q.isMeshBasicMaterial) && q.map && createdTex.has(q.map) &&
    !q.transparent && !q.alphaTest && !q.vertexColors && q.color && q.color.getHex() === 0xffffff &&
    (!q.emissive || q.emissive.getHex() === 0) && !q.emissiveMap && !q.alphaMap && !q.aoMap && !q.lightMap && !q.bumpMap && !q.normalMap &&
    q.onBeforeCompile === THREE.Material.prototype.onBeforeCompile &&
    q.map.repeat.x === 1 && q.map.repeat.y === 1 && q.map.offset.x === 0 && q.map.offset.y === 0 && q.map.rotation === 0 &&
    q.map.flipY === true && q.map.image && q.map.image.width <= 512 && q.map.image.height <= 512;
  const uvOK = new WeakMap();
  const uvIn01 = (g) => {
    if (uvOK.has(g)) return uvOK.get(g);
    const uv = g.attributes && g.attributes.uv; let ok = !!uv && uv.itemSize === 2;
    if (ok) for (let i = 0; i < uv.count && ok; i++) { const u = uv.getX(i), v = uv.getY(i); if (u < -1e-3 || u > 1.001 || v < -1e-3 || v > 1.001) ok = false; }
    uvOK.set(g, ok); return ok;
  };
  const meshes = [], texs = new Map();   // tex → ô
  for (const it of kept) it.o.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || !plain(m.material) || !m.geometry || !uvIn01(m.geometry)) return;
    meshes.push(m); if (!texs.has(m.material.map)) texs.set(m.material.map, null);
  });
  if (texs.size < 8) return { pages: 0, textures: 0, meshes: 0 };
  // xếp kệ (shelf) theo chiều cao giảm dần
  const list = [...texs.keys()].sort((a, b) => b.image.height - a.image.height || b.image.width - a.image.width);
  const pages = []; let pg = null, x = 0, y = 0, rowH = 0;
  for (const t of list) {
    const G = atG(t.image.width, t.image.height);
    const ax = (n) => (n >= 512 ? n : n + 2 * G);
    const w = ax(t.image.width), h = ax(t.image.height);   // ô gồm viền
    if (!pg || x + w > AT_PAGE) { x = 0; y += rowH; rowH = 0; }
    if (!pg || y + h > AT_PAGE) { pg = { items: [] }; pages.push(pg); x = 0; y = 0; rowH = 0; }
    texs.set(t, { pg: pages.length - 1, x, y, w, h, G }); pg.items.push(t);
    x += w; rowH = Math.max(rowH, h);
  }
  const ref = list[0];
  const pageTex = pages.map((p, k) => {
    let H = 0; for (const t of p.items) { const c = texs.get(t); H = Math.max(H, c.y + c.h); }
    H = Math.min(AT_PAGE, 1 << Math.ceil(Math.log2(Math.max(64, H))));
    const cv = document.createElement('canvas'); cv.width = AT_PAGE; cv.height = H; p.H = H;
    const g = cv.getContext('2d');
    for (const t of p.items) {
      const c = texs.get(t), fx = cellCanvasFx(t);   // W3-C: ảnh canvas nền tối / một màu bão hoà → filter (js/cellfacade.js)
      if (fx) g.filter = fx.filter;
      g.drawImage(t.image, c.x, c.y, c.w, c.h);                                     // nền ô = ảnh kéo giãn ra viền (chống loang)
      g.drawImage(t.image, c.x + c.G, c.y + c.G, c.w - 2 * c.G, c.h - 2 * c.G);  // ảnh thật 1:1 ở giữa (c.w-2G = w gốc)
      if (fx) g.filter = 'none';
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = ref.colorSpace; tx.anisotropy = ref.anisotropy; tx.name = 'cellAtlas' + k;
    return tx;
  });
  const mats = new Map(), geoCache = new Map();
  for (const m of meshes) {
    const q = m.material, c = texs.get(q.map), P = pages[c.pg];
    const mk = (q.isMeshBasicMaterial ? 'B' : 'L') + '|' + q.side + '|' + c.pg + '|' + q.flatShading + '|' + q.depthWrite + '|' + q.polygonOffset + '|' + q.polygonOffsetFactor + '|' + q.polygonOffsetUnits;
    let am = mats.get(mk);
    if (!am) {
      am = q.isMeshBasicMaterial ? new THREE.MeshBasicMaterial({ map: pageTex[c.pg] }) : new THREE.MeshLambertMaterial({ map: pageTex[c.pg] });
      am.side = q.side; am.flatShading = q.flatShading; am.depthWrite = q.depthWrite;
      am.polygonOffset = q.polygonOffset; am.polygonOffsetFactor = q.polygonOffsetFactor; am.polygonOffsetUnits = q.polygonOffsetUnits;
      am.name = 'cellAtlas'; mats.set(mk, am);
    }
    const gk = m.geometry.uuid + '|' + q.map.uuid;
    let ng = geoCache.get(gk);
    if (!ng) {
      ng = m.geometry.clone(); const uv = ng.attributes.uv;
      const u0 = (c.x + c.G) / AT_PAGE, us = (c.w - 2 * c.G) / AT_PAGE;
      const v0 = 1 - (c.y + c.h - c.G) / P.H, vs = (c.h - 2 * c.G) / P.H;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * us, v0 + uv.getY(i) * vs);
      uv.needsUpdate = true; geoCache.set(gk, ng);
    }
    m.geometry = ng; m.material = am;
  }
  const sizes = {}; for (const t of list) { const k = t.image.width + 'x' + t.image.height; sizes[k] = (sizes[k] || 0) + 1; }
  return { pages: pages.length, textures: list.length, meshes: meshes.length, materials: mats.size, pageH: pages.map((p) => p.H), sizes };
}

// khoảng cách footprint thật b ↔ bao lồi H (0 nếu giao)
function polyHullDist(D, G, b, H) {
  const s = D.vStart[b], e = D.vStart[b + 1];
  for (const [x, z] of H) if (G.inside(b, x, z)) return 0;
  for (let v = s; v < e; v++) if (inConvex(H, D.x[v], D.z[v])) return 0;
  let d2 = Infinity;
  for (const [x, z] of H) for (let v = s, w = e - 1; v < e; w = v++) { const q = segD2(x, z, D.x[w], D.z[w], D.x[v], D.z[v]); if (q < d2) d2 = q; }
  for (let v = s; v < e; v++) for (let i = 0; i < H.length; i++) { const a = H[i], c = H[(i + 1) % H.length]; const q = segD2(D.x[v], D.z[v], a[0], a[1], c[0], c[1]); if (q < d2) d2 = q; }
  return Math.sqrt(d2);
}
// hộp claim: 1 hộp bao (nếu đặc) hoặc theo từng cụm ô liền (khuôn viên/dãy rời rạc)
function claimRects(it) {
  const r = minRect(it.H);
  if (!(r.area > 2.5 * it.keys.length && it.keys.length > 150)) return [r];
  const out = [], seen = new Set();
  for (const k0 of it.keys) {
    if (seen.has(k0)) continue;
    const comp = [], st = [k0]; seen.add(k0);
    while (st.length) {
      const k = st.pop(); comp.push(k); const x = KX(k), z = KZ(k);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const kk = KEY(x + dx, z + dz); if (it.S.has(kk) && !seen.has(kk)) { seen.add(kk); st.push(kk); } }
    }
    if (comp.length < 12) continue;
    out.push(minRect(hull(comp.map((k) => [KX(k) + 0.5, KZ(k) + 0.5]))));
  }
  return out.length ? out : [r];
}
// thuộc tính nhà ô bị gỡ → world.cellShops (để WP2/lớp mặt tiền tô lại footprint thật: chữ biển, màu, tầng, kiểu)
function shopAttrs(it, recordTexts) {
  const signs = new Set(); let wall = null, wallA = 0, roof = null;
  it.o.traverse((m) => {
    if (!m.material) return;
    for (const q of (Array.isArray(m.material) ? m.material : [m.material])) {
      if (q && q.map && recordTexts) recordTexts(q.map);
      if (q.map && q.map.userData && q.map.userData.signTexts) for (const t of q.map.userData.signTexts) if (t && t.trim()) signs.add(t.trim());
    }
  });
  const colOf = (q) => {
    const mm = Array.isArray(q.m.material) ? q.m.material[0] : q.m.material;
    if (!mm) return null;
    return mm.map && mm.map.userData && mm.map.userData.base ? mm.map.userData.base
      : (mm.color && !mm.vertexColors ? '#' + mm.color.getHexString() : null);
  };
  for (const q of it.shape.meshes) if (q.massive && q.area > wallA) { const c = colOf(q); if (c) { wallA = q.area; wall = c; } }
  // mái = mặt phủ cao nhất (≥25% diện tích thân, không phải tán cây/kính mờ)
  let roofY = -1e9;
  for (const q of it.shape.meshes) {
    if (q.leafy || q.line || q.inst || q.area < 0.25 * wallA || q.y1 <= roofY) continue;
    const c = colOf(q); if (c) { roofY = q.y1; roof = c; }
  }
  const r = minRect(it.H);
  const ry = it.o.rotation ? it.o.rotation.y : 0;
  return {
    name: it.name, x: +it.cx.toFixed(1), z: +it.cz.toFixed(1), ry: +ry.toFixed(3),
    w: +(2 * Math.max(r.hx, r.hz) + 1).toFixed(1), d: +(2 * Math.min(r.hx, r.hz) + 1).toFixed(1),
    h: +it.height.toFixed(1), floors: Math.max(1, Math.round((it.height - 0.6) / 3.3)),
    wall, roof, signs: [...signs].slice(0, 6), style: styleHint(it.name), realB: it.realB, frac: +it.frac.toFixed(2), why: it.removed,
  };
}
function dumpReport(items, cols, fcs, stats, ms) {
  return {
    mode: 'dump', ms,
    items: items.map((it) => ({
      i: it.i, seq: it.seq, src: it.src, name: it.name, type: it.o.type, kind: it.kind, bldg: it.bldg,
      tris: it.shape ? Math.round(it.shape.tris) : 0,
      y0: it.shape ? +it.shape.y0.toFixed(2) : 0, y1: it.shape ? +it.shape.y1.toFixed(2) : 0,
      cells: it.S ? it.S.size : 0, height: it.height ? +it.height.toFixed(1) : 0,
      kids: [...new Set(collectNames(it.o))].slice(0, 12),
      meshes: it.shape ? it.shape.meshes.map((q) => ({ n: q.m.name || '', h: q.h.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), y0: +q.y0.toFixed(2), y1: +q.y1.toFixed(2), t: Math.round(q.tris), i: q.inst ? 1 : 0, x: q.tex ? 1 : 0, l: q.line ? 1 : 0, ms: q.massive ? 1 : 0 })) : [],
    })),
    cols: cols.map(({ c, seq }) => [seq, +c.x.toFixed(2), +c.z.toFixed(2), +c.r.toFixed(2)]),
    fcs: fcs.map(({ e, seq }) => [seq, +e[0].toFixed(2), +e[1].toFixed(2), +e[2].toFixed(2)]),
    stats,
  };
}
function collectNames(o) { const out = []; o.traverse((c) => { if (c !== o && c.name) out.push(c.name); }); return out; }
