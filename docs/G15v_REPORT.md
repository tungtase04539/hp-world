# G15v: Lời nhắc giao thông và tin phố song ngữ

## Phạm vi và nguồn

- Base hộp là commit gốc `2ffd0d32d8f0630fd527a3481675ddf76812898d`, được gắn tag `base` theo COMMON. Thông tin noibo `4ab4609f` là nguồn dispatch do đề bài và SOURCE_NOTES cung cấp; hộp chỉ có một commit snapshot, không có lịch sử để tự xác nhận hash đó.
- Dữ liệu mới duy nhất là `content/v2/world_copy.json`: version 1, owner G15, 24 biến thể theo đúng thứ tự 12 dòng thực tế của `events.json`, cùng 10 nhóm UI. Không sửa bảng G0 hoặc tạo alias; G15a và G15c tích hợp theo hợp đồng Data/copy split.
- Đã đọc từng cặp VI/EN của lead, tail, benefit và từng lá UI đối chiếu D1 §14–16, GDD §10, `events.json`, `transit.json`, `objects.json`, OWNER_DEFAULTS và PIER_NAMES. Bản kiểm kê từng cặp và dữ liệu luật tương ứng nằm tại `/work/evidence/g15v/copy-audit.txt`.
- Đây là nội dung, không khẳng định đã hiện thực hoá mưa, cúp điện, trú mưa, nến, thưởng hay tương tác. Tin phố và bảng phường chỉ đặt nhãn cho nội dung sẵn có; không thêm tiệm có tên, nhân vật hay danh tính mới.

## Đối chiếu biến cố

Alias D1 chỉ là tên tham khảo; cột đầu là ID thật. Mỗi dòng dưới đây đã soát cả hai biến thể và sáu cặp lead/tail/benefit:

| ID thật | Alias D1 | Giới hạn theo bảng luật |
|---|---|---|
| `mua_rao` | `rain_burst` | Xe ôm, giao hàng; cờ nhu cầu quán và trú mưa. |
| `tau_vao` | `ship_in` | Bốc xếp, lái cẩu, xe tải: hệ số cộng +20% theo luật; không hứa tỉ lệ lương cuối vì còn giới hạn cộng dồn. |
| `xe_chet_may` | `breakdown` | Sửa xe và tình thân; giúp đẩy là ngữ cảnh D1. |
| `khach_lac` | `lost_tourists` | Hướng dẫn và xe ôm; không thêm điểm danh tiếng. |
| `dam_cuoi` | `wedding` | Chụp ảnh, nem cua bể, nhu cầu quán. |
| `cho_phien` | `morning_market` | Bán hàng chợ và các nghề ẩm thực trong bảng. |
| `ca_ve_ben` | `fish_in` | Ngư dân sông, nhu cầu quán; không hứa giá bán cá cụ thể. |
| `ket_xe` | `rush_jam` | Xe ôm và cờ taxi chậm; không đặt điều kiện thưởng luồn xe. |
| `mat_dien` | `power_cut` | Cà phê và cờ trang trí nến; không tuyên bố hiệu ứng hình ảnh đã hoạt động. |
| `le_den_dinh` | `temple_fest` | Hướng dẫn, ảnh và các nghề ẩm thực; không gán cứng Đền Nghè hay Đình Hàng Kênh cho mọi khu. |
| `chim_song_long` | `pet_rescue` | Cờ tình thân; không bịa modifier nghề hay phần thưởng tiền. |
| `dem_nhac` | `theatre_night` | Nghệ sĩ và nhu cầu quán; giữ Nhà hát trong lời dẫn. |

Tên hai bến được lấy nguyên văn từ PIER_NAMES; bến phía bắc vẫn thuộc tuyến cần chủ dự án duyệt trong `transit.json`. Từ `đình` ở bản tiếng Anh giữ tên loại công trình địa phương; không gắn tên địa điểm sai khu. Lời dẫn tối đa 30 ký tự Unicode, còn benefit dành cho phần chi tiết, không phải thêm dòng vào toast 56 px. Thời lượng 6 giây và bố cục thực tế thuộc UI tích hợp, không được kiểm bằng bản dữ liệu này.

## Giá và placeholder

Không nhân bản giá động trong câu. Bên tiêu thụ thay placeholder từ dữ liệu/quote đang có thẩm quyền và định dạng số theo ngôn ngữ; không coi nhãn là nguồn thu tiền. Bản hiện tại render xe buýt `7.000 đ`, đò `5.000 đ`, trà `3.000 đ`, vòi nước miễn phí. Ba nhãn máy bán nước đề xuất lần lượt nước lọc, nước trái cây, trà đóng chai cho ba mức mặc định `8.000/10.000/12.000 đ` của OWNER_DEFAULTS; bên tích hợp phải đối chiếu ID món và giá cấu hình do G15a cung cấp, không suy ra giá từ tên khóa. Không có chỉ số hồi năng lượng ở máy; xăng chỉ hiện quote G9/backend, không nêu lít, bình hay thu phí đầu kéo container.

| Token | Giá trị cần truyền |
|---|---|
| `{zone}` | Tên khu đã bản địa hóa của biến cố hiện tại, không tự bịa địa danh. |
| `{hours}` | Số giờ phố còn lại của biến cố; không phải giờ thật. |
| `{route}` | Số tuyến xe buýt hiện tại. |
| `{stop}` | Tên trạm hoặc điểm đến của dòng tương ứng, đã bản địa hóa. |
| `{minutes}` | Số phút **thật** còn chờ hoặc đến trạm tiếp theo. |
| `{time}` | Giờ trên đồng hồ phố, ví dụ giờ xe tới; không phải thời gian chờ thật. |
| `{price}` | Giá lượt/món hoặc quote xăng từ dữ liệu/backend có thẩm quyền, đã định dạng số và chưa kèm `đ`. |
| `{pier_b}` | Nhãn bến đích theo ngữ cảnh; bến bờ bắc lấy từ PIER_NAMES, không tự đặt tên. |

Đò đóng và mở lại lúc `05:00` **giờ phố** theo OWNER_DEFAULTS. Không đưa khoảng cách chuyến xe hạng thấp cố định vào lời: tuyến 01 không có chu kỳ đồng nhất. Cặp `{minutes}` và `{time}` được tách rõ ở thẻ trạm.

## Kiểm tra và bàn giao

- Trước khi tạo JSON, `node /work/attach/G15v-in/checks.mjs copy /work/repo` thất bại đúng vì thiếu `content/v2/world_copy.json`; log `copy-before.txt`. Cùng lệnh sau khi viết đạt: `copy-after.txt`.
- `checks.mjs inputs`, `requires`, `provides`, `brand`, `node tools/ci_brand_grep.mjs` và kiểm tra độc lập `node /work/evidence/g15v/copy-audit.mjs` đạt. Kiểm tra độc lập xác nhận 12 ID thật, 24 ID duy nhất, 134 cặp VI/EN, 10 nhóm, placeholder, các lá bắt buộc, tên bến, giờ mở lại, hệ số cảng và giá render từ nguồn; không có emoji hay số thưởng ngoài luật trong lời. Các log và tự rà soát ở `/work/evidence/g15v/`.
- Lượt đầu công cụ ngoài repo kiểm tiền tố `KNOWLEDGE.md` dừng trước assertion vì bộ đệm `git show` quá nhỏ (`ENOBUFS`); đã tăng bộ đệm và chạy lại cùng lệnh, đạt. Giữ cả `scope-audit-first-failure.txt` và `scope-audit.txt`.
- Lượt đầu wrapper dò tham chiếu flag-off nhầm mã 1 của `rg` không có kết quả thành lỗi; lần kiểm sau xử lý đúng mã này và đạt. Giữ cả `flag-off-check-first-failure.txt` và `flag-off-check.txt`.
- Cổng brand thay đổi có thể in thông báo `git cat-file` rằng tệp mới chưa tồn tại ở base trước dòng `PASS brand`; đó là nhánh kiểm tệp mới của chính validator, không phải lỗi lệnh. Brand toàn kho: 0 hits, 77 mục được phép, 0 stale.
- I1/G15c cần nối dữ liệu này vào UI, lấy tên khu/trạm và giá thực từ state hiện hành, xử lý tràn chữ theo viewport và tự kiểm hiển thị. Bản này không thêm hook, tải dữ liệu, giao diện, tài sản hay cơ chế gameplay. Không chạy Chromium, ảnh chụp, diag hoặc waterbfs vì yêu cầu chỉ là nội dung; không có kết luận về hiển thị, địa hình hoặc hiệu năng.

STATUS: GO
