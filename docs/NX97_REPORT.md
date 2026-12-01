# NX97: Danh mục quà theo sở thích cư dân

## Nguồn và phạm vi

- Source audit được giao: `be619be7265ce107524cb4ee895279c330269e7e`, cũng được ghi trong manifest đính kèm. Đây là SHA nguồn do điều phối cung cấp; đối tượng Git tương ứng không có trong snapshot hộp. BASE thực tế: `29bc869c9eab862e1a5d4bdf8fc7d906e8e54de1` (root commit).
- Hash `npc_index.json`, `shops.json`, `shop_sim.js` và `npc80/convert.js` khớp `source-facts.json`: `/work/evidence/nx97/source-audit-parity.log`.
- Quét lại index và toàn bộ 80 hồ sơ `nNN_*.json`: 144 tag riêng biệt, 144 item, không thiếu/thừa/trùng tag. Không cố định số này trong validator hay kiểm thử bao phủ.
- Bốn tag đa loại được giữ đúng một item: `giay_thom` gồm household/stationery; `khan_bong`, `khan_tay`, `khan_vai` gồm clothing/household. Có 17 loại đang được dùng và 148 lượt tham chiếu loại trên 144 item; enum nguồn vẫn có 18 loại.
- Chỉ thêm catalog, schema, validator, kiểm thử và báo cáo này. Không thay hồ sơ, index, bộ chuyển đổi, bảng kinh tế/cửa hàng, runtime, giao thức, UI, thế giới hoặc tài nguyên. Diag/tour: N/A, không có thay đổi world/render; không có kiểm định GPU.

## Lựa chọn nội dung

Mỗi tag, kể cả tag bị ghét và các nhãn lặp/tương tự, có một vật phẩm vật lý tên chung VI/EN; không gộp tag theo tên hiển thị. Tên dựa trên nghĩa nhãn hồ sơ, không tạo nhân vật hay tên cửa hàng thật. Ví dụ có gói trà, ảnh in, đồ dùng và những vật phẩm có mùi/vị quá mạnh tương ứng sở thích không thích. `glyph: "gift"` trỏ tới symbol `u3-gift` sẵn có, chỉ là biểu tượng tạm, không phải mỹ thuật mới.

Giá là lựa chọn biên soạn, bằng đồng nguyên trong biên 10.000–200.000 của PLAN_NEXT6, không phải quyết định giá riêng của chủ dự án. Giá thực tế của tập này là 10.000–150.000: đồ tiêu dùng nhỏ thường rẻ hơn sách, ảnh và bộ đồ chơi. Loại bán cũng là lựa chọn biên soạn: sạp chợ/tạp hóa cho hàng phổ thông, kể cả trà đóng gói; quần áo cho đồ vải mặc; cửa hàng ảnh cho ảnh và phụ kiện; quán trà cho ly trà, quán cà phê cho cà phê hạt; sửa xe cho chuông/túi dụng cụ; bánh mì cho bánh mì. Mỗi loại phải có trong cả `shops.types` và `SHOP_TYPE_META`; không tạo loại mới.

Không thay điểm quan hệ hoặc biên của chủ dự án. Theo GDD §9.3, quà đúng sở thích +6, tối đa một lần/ngày thật; PLAN_NEXT6 bổ sung trung tính +1, quà bị ghét 0 và không hoàn tiền. Case bàn giao mô tả một lượt cho mỗi NPC theo ngày thật Việt Nam; quà bị ghét vẫn tiêu thụ vật phẩm và lượt. Danh mục này không tự mua, tiêu thụ, cấp điểm hay chứng minh solo/online parity; tích hợp có thẩm quyền thuộc giai đoạn sau.

## Handoff NX144 / NX146

- `content/v2/gifts.json`: `{version: 1, schema: "gift-catalog/1", items}`. `id` bằng `gift.` cộng nguyên văn `tag`; thứ tự là thứ tự từ vựng theo mã tag. Không chuẩn hóa chữ hoa/thường và không dùng tên hiển thị làm khóa.
- Mỗi item có đúng `id`, `tag`, `giftKinds`, `name: {vi, en}`, `price`, `shopTypes`, `glyph`. `giftKinds` là hợp duy nhất, đã sắp xếp, lấy từ cả likes/dislikes trong index và mọi hồ sơ; không được giả định chỉ một loại. `shopTypes` là sale-type ID, không phải job ID. Tên và giá là dữ liệu, không phải nguồn quy tắc quan hệ.
- `tools/v2/check_gifts.mjs` xuất `validateGifts({catalog,index,profiles,shops,iconNames})` trả `{ok,errors}`; `iconNames` là array/Set các ID symbol thực, ví dụ `u3-gift`, hoặc tên glyph đã bỏ tiền tố như `gift`. CLI tự nạp ID thực từ sprite và trả mã khác 0 nếu sai. Bộ kiểm schema Node thuần hỗ trợ các từ khóa được dùng trong schema này, không tuyên bố là bộ kiểm JSON Schema tổng quát.
- Bên tích hợp vẫn cần kiểm tra vị trí cửa hàng, quyền mua/tiêu thụ, quyền quyết định điểm, giới hạn ngày và tính nguyên tử/đồng nhất solo–online; không tin loại quà hoặc điểm do client gửi. Không đổi v1 Board/chess hay điều khiển câu cá/thả diều.

## Kiểm tra

- Manifest: `timeout 60s node /work/attach/NX97-in/audit.mjs --mode manifest`, 7/7 PASS; hash tại `/work/evidence/nx97/attachment-sha256.txt`.
- Kiểm thử đỏ trước khi có catalog: `timeout 300s node --test --test-concurrency=1 tests/v2/nx97_gifts.test.mjs`, exit 1, `ENOENT: ... content/v2/gifts.json`; lưu `/work/evidence/nx97/red-base.log` và `.exit`.
- Kiểm thử cuối: cùng lệnh trên, 18 pass / 0 fail / 0 skip, bao gồm schema, phủ nguồn, bốn hợp đa loại, dữ liệu sai, sale type, scanner thương hiệu và CLI từ chối catalog hỏng. Log `/work/evidence/nx97/green-tests.log`.
- CLI: `timeout 60s node tools/v2/check_gifts.mjs`, exit 0, `gifts: OK; 80 profiles, 144 tags/items, 0 errors`; log `/work/evidence/nx97/validator.log`.
- Hồi quy gần phạm vi: 30 pass / 0 fail / 0 skip cho NPC/quan hệ, mô phỏng cửa hàng, UI3 symbol và brand scanner (`focused-regression.log`). Tệp lựa chọn bổ sung do báo cáo: `tests/v2/nx48_asset_manifest.test.mjs`, 54 pass / 0 fail (`nx48-extra.log`).
- Literal selection: `TEST_SELECT_INFO base=29bc869c9eab862e1a5d4bdf8fc7d906e8e54de1 changed=5 selected=495/1314 full=no graph_ms=7051 parsed=4144 reparsed=4144`; audit `selection-audit.log` PASS. Không chạy full suite.
- Hồi quy chọn lọc chưa hoàn tất: lượt đầu tự chạy một test UI trình duyệt trước khi được phát hiện; lượt thứ hai lọc ba test trình duyệt nhưng còn hai test G9 gián tiếp mở Chromium. Cả hai lượt được dừng SIGTERM, exit 143 (`selected-tests.log`, `selected-no-browser.log`); không dùng kết quả trình duyệt làm bằng chứng NX97. Vì dừng giữa nhóm v2, không có dòng `TEST_SELECT pass=...` cuối. Kiểm tra E10 thất bại với `tests/npc5/nk1b.test.mjs: host path`; chạy với Git index của BASE cũng thất bại giống hệt (`e10-base-index.log`). Root `node_modules/` không có dù mô tả nêu `--deps both`; `server/node_modules/` có sẵn.
- Contracts 6/6 REQUIRES, 5/5 Provides và quét phạm vi/brand 5/5 PASS; log, mã thoát, hash đầu vào và tự rà soát tại `/work/evidence/nx97/`.

## DESIGN: icon cuối

OPEN: mọi ID dưới đây vẫn dùng symbol chung `u3-gift`; cần DESIGN duyệt/tạo icon cuối trong việc riêng. Bốn ID đa loại xuất hiện trong từng nhóm liên quan, không có item trùng. Không tạo hay gửi asset trong NX97.

| giftKind | Số ID | Item IDs cần icon cuối |
|---|---:|---|
| book | 8 | `gift.ban_do`, `gift.sach_anh`, `gift.sach_mong`, `gift.sach_pho`, `gift.sach_song`, `gift.so_anh`, `gift.so_co`, `gift.truyen_ngan` |
| clothing | 7 | `gift.gang_tay`, `gift.gang_tay_vai`, `gift.khan_bong`, `gift.khan_tap`, `gift.khan_tay`, `gift.khan_vai`, `gift.mu_vai` |
| coffee | 1 | `gift.ca_phe_hat` |
| craft | 6 | `gift.cuon_chi`, `gift.giay_goi`, `gift.giay_mau`, `gift.moc_khoa_to`, `gift.son_mui_gat`, `gift.vai_kim_tuyen` |
| drink | 2 | `gift.nuoc_ngot`, `gift.nuoc_qua_ngot` |
| flower | 6 | `gift.cuc_trang`, `gift.hoa_cuc`, `gift.hoa_mui_gat`, `gift.hoa_mui_nong`, `gift.hoa_nhua`, `gift.hoa_thom_gat` |
| food | 7 | `gift.banh_mi`, `gift.dau_xanh`, `gift.gao_nep`, `gift.gao_thom`, `gift.hanh_kho`, `gift.rau_thom`, `gift.thoc_sach` |
| fruit | 8 | `gift.cam`, `gift.cam_ngot`, `gift.cam_tuoi`, `gift.chuoi`, `gift.chuoi_chin`, `gift.quyt`, `gift.quyt_ngot`, `gift.tao_gion` |
| household | 34 | `gift.binh_nuoc`, `gift.chau_nho`, `gift.coc_nhua`, `gift.den_chop`, `gift.do_de_vo`, `gift.do_decor_lon`, `gift.do_trang_tri_lon`, `gift.giay_thom`, `gift.hop_mong`, `gift.hop_thiec`, `gift.huong_thom`, `gift.khan_bep`, `gift.khan_bong`, `gift.khan_kinh`, `gift.khan_lau`, `gift.khan_mat`, `gift.khan_mem`, `gift.khan_sach`, `gift.khan_tay`, `gift.khan_vai`, `gift.khung_anh_lon`, `gift.moc_go`, `gift.mui_qua_nong`, `gift.nuoc_hoa_nong`, `gift.nuoc_thom`, `gift.ro_rau`, `gift.ro_tre_nho`, `gift.tinh_dau`, `gift.tui_nhua_mong`, `gift.tui_qua_lon`, `gift.tui_thom`, `gift.tui_thom_nong`, `gift.tui_vai`, `gift.xa_phong` |
| music | 2 | `gift.day_dan`, `gift.dia_nhac` |
| photo | 3 | `gift.anh_in`, `gift.anh_pho`, `gift.anh_song` |
| plant | 4 | `gift.cay_nho`, `gift.hat_giong`, `gift.hat_giong_hoa`, `gift.hat_rau` |
| stationery | 25 | `gift.but_chi`, `gift.but_mau`, `gift.but_muc`, `gift.but_mui_nong`, `gift.giay_bong`, `gift.giay_thom`, `gift.kep_giay`, `gift.lich_de_ban`, `gift.so_bia_vai`, `gift.so_cong_viec`, `gift.so_dia_chi`, `gift.so_ghi`, `gift.so_ghi_chep`, `gift.so_ghi_hang`, `gift.so_ghi_viec`, `gift.so_ke_hoach`, `gift.so_mau`, `gift.so_nhac`, `gift.so_nho`, `gift.so_phac_thao`, `gift.so_phong`, `gift.so_tay`, `gift.so_tay_nho`, `gift.so_trang`, `gift.so_ve` |
| sweet | 11 | `gift.banh_ngot`, `gift.banh_nhieu_kem`, `gift.banh_qua_ngot`, `gift.keo_cung`, `gift.keo_deo`, `gift.keo_gung`, `gift.keo_mem`, `gift.keo_ngot`, `gift.keo_qua_ngot`, `gift.keo_que`, `gift.mut_ngot` |
| tea | 11 | `gift.tra_bac_ha`, `gift.tra_cuc`, `gift.tra_dac`, `gift.tra_gao`, `gift.tra_lai`, `gift.tra_man`, `gift.tra_nhai`, `gift.tra_qua_dam`, `gift.tra_sen`, `gift.tra_vang`, `gift.tra_xanh` |
| tool | 8 | `gift.chuong_xe`, `gift.co_nho`, `gift.den_pin`, `gift.khan_ong_kinh`, `gift.kinh_lup`, `gift.moi_cau`, `gift.thimble`, `gift.tui_dung_cu` |
| toy | 5 | `gift.bo_co_go`, `gift.do_choi_on`, `gift.do_choi_sang`, `gift.mo_hinh_go`, `gift.qua_cau` |


STATUS: PARTIAL
