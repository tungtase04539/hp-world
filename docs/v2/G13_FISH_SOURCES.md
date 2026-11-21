# Đối chiếu 16 mục cá sông trước khi mở câu

**Quyết định ngày 21-11-2026 · NO-GO.** Bảy mục đạt theo loài gồm ca03, ca05, ca06, ca08, ca10, ca15 và ca16. Tám mục cần định danh gồm ca01, ca02, ca04, ca07, ca09, ca11, ca13, ca14. Riêng ca12 có xung đột khi tra theo tên Việt và tên Anh chính. Trong V2, bảng bắt cá có thể chọn cả 16 mục và tính tiến độ Sổ khi ghi nhận lượt bắt. Bản mặc định vẫn dùng V1.

## Tên và mapping đang được tính

BASE `d3c5d36784496212f403b83d2b726b9516199765`. Node nối `content/v2/so/ca.json` (tên, mô tả, nước và khu) với `content/v2/fish.json` theo `soId`, rồi so ID từng slot với `content/v2/fish_river.json`, `RIVER_FISH` trong `js/shared/v2/jobs/service/design.js` và `countsTowardProgress` trong `content/v2/so_index.json`. Kiểm thử dựng catalog G16 từ dữ liệu đã ghép, xác nhận từng lượt bắt rồi kiểm tra tiến độ tăng từ 0 lên 16 mục riêng. Cột **Hiếm trong game** phản ánh trọng số lượt bắt. Bốn giá trị “có” là ca06, ca08, ca11 và ca15.

| ID | Tên VI | Tên EN | Khu | Nước | Legacy ID | ID bắt | Mục Sổ | Hiếm trong game |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ca01 | Cá đối | Mullet | K4 | cua_song | fish_ca_doi | fish_ca_doi | so.ca.ca01 | không |
| ca02 | Cá rô phi | Tilapia | K3 | ho | fish_ca_ro_phi | fish_ca_ro_phi | so.ca.ca02 | không |
| ca03 | Cá chép | Common carp | K3 | song_tam_bac | fish_ca_chep | fish_ca_chep | so.ca.ca03 | không |
| ca04 | Cá bống | Goby | K4 | cua_song | fish_ca_bong | fish_ca_bong | so.ca.ca04 | không |
| ca05 | Cá rô đồng | Climbing perch | K3 | ho | ∅ | river_05 | so.ca.ca05 | không |
| ca06 | Cá trắm cỏ | Grass carp | K3 | song_tam_bac | ∅ | river_06 | so.ca.ca06 | có |
| ca07 | Cá mè trắng | Silver carp | K4 | song_cam | ∅ | river_07 | so.ca.ca07 | không |
| ca08 | Cá mè hoa | Bighead carp | K4 | song_cam | ∅ | river_08 | so.ca.ca08 | có |
| ca09 | Cá trôi | Mud carp | K3 | song_tam_bac | ∅ | river_09 | so.ca.ca09 | không |
| ca10 | Cá trê phi | African sharptooth catfish | K3 | ho | ∅ | river_10 | so.ca.ca10 | không |
| ca11 | Cá quả | Snakehead | K3 | song_tam_bac | ∅ | river_11 | so.ca.ca11 | có |
| ca12 | Cá diếc | Crucian carp | K3 | ho | ∅ | river_12 | so.ca.ca12 | không |
| ca13 | Cá chim trắng nước ngọt | Freshwater pacu | K4 | song_cam | ∅ | river_13 | so.ca.ca13 | không |
| ca14 | Cá mương | Sharpbelly | K3 | ho | ∅ | river_14 | so.ca.ca14 | không |
| ca15 | Cá chạch đồng | Pond loach | K3 | song_tam_bac | ∅ | river_15 | so.ca.ca15 | có |
| ca16 | Cá sặc rằn | Snakeskin gourami | K3 | ho | ∅ | river_16 | so.ca.ca16 | không |

`waterPool` đưa `ho` vào các hồ, `song_tam_bac` vào sông Tam Bạc, `song_cam` và `cua_song` vào sông Cấm. Sông Đào Hạ Lý và Lạch Tray dùng cả ba nhóm nước sông. `∅` là JSON null. Giờ, thời tiết và khoảng cân nặng thiết kế của từng lượt nằm trong `OUT/inventory.json`. Bảng cá biển có 0 hàng. Địa điểm trong bảng là nơi game tính lượt bắt. Các hồ sơ bên dưới dẫn riêng những ghi nhận ngoài tự nhiên dùng để định danh.

## Cách đọc kết quả

Viện Hàn lâm Khoa học và Công nghệ Việt Nam, GS.TS. Nguyễn Quảng Trường chủ biên, *Sách Đỏ Việt Nam* (2024), tập 1 *Động vật*, NXB Khoa học tự nhiên và Công nghệ. VAST xác nhận tập Động vật có 742 loài và toàn bộ các loài được đánh giá đã được nhập vào CSDL do Viện Sinh thái và Tài nguyên sinh vật chủ trì. Đã đọc bản công bố trực tuyến **Version 2024-1**, 60 hồ sơ nước ngọt trên 5 trang và 70 hồ sơ nước mặn trên 6 trang. Số trang web, tên khoa học và URL định vị từng hồ sơ. Mã FS có thể lặp giữa hai nhóm cá. Chưa đối chiếu số trang in của tập sách. [AN] [VAST] [GT] [N] [M]

“Không thấy” chỉ có nghĩa là các tên ghi ở hàng đó không khớp trong phạm vi đã nêu. Đã dò tên chính, đồng danh và tên phổ thông trên 130 hồ sơ, cùng các mục cấp chi/họ trong phụ lục. VAST công bố NT, VU, EN, CR, EW và EX. Không thể suy ra hạng LC từ một kết quả tra vắng. VU là *Sẽ nguy cấp*. Phụ lục IV của TT16 là danh mục loài thủy sản được phép kinh doanh tại Việt Nam. Ở đây phụ lục cung cấp cặp tên Việt – khoa học. Danh pháp dùng Eschmeyer’s Catalog of Fishes (California Academy of Sciences, bản trực tuyến 18-11-2026) và tên EN dùng các trang loài của FishBase. [GT] [TEN]

**Căn cứ pháp luật tại ngày tra.** Điều 4.4 TT85 dẫn đến phụ lục I, trong đó cột X ghi ưu tiên bảo vệ. Điều 39 thay TT27/2025. NĐ43 Điều 40.2.d,e chấm dứt NĐ160/2013 và NĐ64/2019 từ 26-01-2026. Đã rà toàn bộ phụ lục I, gồm động vật và giống vật nuôi. [UT] [T85] [H43]

Thủy sản áp dụng TT88/2025 (thay TT19/2018 ở Điều 33), đã sửa bởi TT33/2026, đọc theo bản hợp nhất 79 ngày 27-08-2026. Điều 13.4 dẫn phụ lục III. Đã đọc cả A, B, điều kiện khai thác và chú thích sửa đổi, gồm việc thêm cá trà sóc vào A.33a. Điều 14.2–3 quy định mục đích và thủ tục ngoại lệ. NĐ41 Điều 56.3 chấm dứt NĐ26/2019, NĐ12/2020, NĐ37/2024 và NĐ309/2025 từ 25-01-2026. [TS] [PL3] [H41]

Luật Đầu tư Điều 6.1.c và phụ lục III điều chỉnh **kinh doanh mẫu vật nguồn gốc tự nhiên**. TT69, phụ lục II là danh mục **ngoại lai xâm hại** hiện hành. Hai chế độ này có mục đích riêng. TT47 sẽ thay TT69 từ 15-12-2026. Luật 24/2026 có các mốc áp dụng năm 2027 và sửa phụ lục IV. Đã kiểm chéo đợt rà soát của Bộ tính đến 01-10-2026 và các văn bản ban hành sau đợt này khi tra ngày 21-11. [KD] [KD24] [XL] [MOI] [RS]

## Hồ sơ từng ID

### ca01 · Cá đối / Mullet

- **Mô tả VI** Thân cá ánh bạc, dáng thuôn gọn. Ở vùng nước lợ cửa sông, một đàn cá đối lướt qua có thể để lại những vòng sóng nhỏ trên mặt nước.
- **Mô tả EN** Silver scales cover a streamlined body. In the brackish river mouth, a shoal of mullet passing by can leave small rings on the surface.
- **Tên tra** Cá đối, cá đối mục, mullet, Mugilidae, Mugil cephalus, Mugil lauvergnii, Mugil affinis, Liza affinis, Planiliza affinis, Planiliza lauvergnii.
- **Định danh** Cần định danh. Phù Long, Cát Hải có cả Mugil cephalus và “M. affinis” ở bảng 1 dòng 15–16. Mục 97 của danh mục giống gọi loài thứ nhất là cá đối mục. Với tên thứ hai, CAS 33667 xếp Mugil affinis vào đồng danh của Planiliza lauvergnii. Thân bạc và đàn cá nước lợ phù hợp với cả hai. [HP] [TEN] [CAS 19549](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19549) · [CAS 33607](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=33607) · [CAS 33667](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=33667)
- **Sách Đỏ** Không thấy. Dò bỏ dấu trả về “Cá dơi” (Mobula eregoodoo, cá đuối, hồ sơ biển FS55). Tên và họ của loài này khác các ứng viên cá đối. [FS55] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Đã tra cả Mugilidae và hai chi của các khả năng địa phương. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. G13d cần xác định cá đối nào nằm sau fish_ca_doi trước khi dùng tên loài hoặc hình nhận dạng trong lượt bắt cửa sông.

### ca02 · Cá rô phi / Tilapia

- **Mô tả VI** Cá rô phi thân dẹt, vây lưng dài. Nhìn dọc sống lưng trước rồi tới phần mình, bạn sẽ dễ nhớ dáng cá hơn. Bên hồ yên, người câu còn ngó khoảng nước sát bờ trước khi thả mồi.
- **Mô tả EN** Tilapia have flat bodies and long dorsal fins. Look along the back and then the body to remember the shape. By a quiet lake, anglers watch the water near the bank before casting.
- **Tên tra** Cá rô phi, rô phi vằn, rô phi xanh, rô phi đen, tilapia, Oreochromis, Oreochromis niloticus, Perca nilotica, Oreochromis aureus, Chromis aureus, Oreochromis mossambicus, Chromis mossambicus, Tilapia mossambica.
- **Định danh** Cần định danh. Bộ ghi rô phi vằn và rô phi xanh tại dòng 250–251, còn rô phi đen có dòng riêng trong danh mục ngoại lai. Thân dẹt và vây lưng dài chưa phân biệt được ba loài. [TEN] [XL] [CAS 19780](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19780) · [CAS 38612](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=38612) · [CAS 16622](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=16622) · [FishBase Oreochromis niloticus](https://fishbase.se/summary/Oreochromis-niloticus.html)
- **Sách Đỏ** Không thấy. Ba loài Oreochromis đều vắng trong hai chỉ mục cá. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Không có dòng cho ba loài trong phụ lục thủy sản nguy cấp. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Khớp một khả năng. Phụ lục II.B dòng 5 ghi “Cá rô phi đen — Oreochromis mossambicus”. Đây là diện quản lý ngoại lai xâm hại, không phải lệnh cấm đánh bắt mọi cá rô phi. [XL]
- **Câu bắt** Chưa đạt. Chủ nội dung phải tách tên loài ở hồ và rà lời mời thả hoặc phát tán cá nếu định danh ra rô phi đen.

### ca03 · Cá chép / Common carp

- **Mô tả VI** Những hàng vảy lớn của cá chép hiện rõ lúc cá lên gần mặt nước. Nhìn được vảy rồi cũng đừng lơi tay: cá còn khỏe. Giữ cần chắc, chờ cho ổn rồi hãy ngắm tiếp lớp vảy ấy.
- **Mô tả EN** A carp's large scales show clearly near the surface. Keep a firm hold even while looking; the fish is strong. Wait for it to settle before studying the scales again.
- **Tên tra** Cá chép, common carp, Cyprinus carpio, Cyprinus carpio communis.
- **Định danh** Đã xác minh. Tên EN “Common carp” và tên VI trùng mục 59 “Cá chép — Cyprinus carpio”. C. carpio communis là tên đồng danh trong CAS. Vảy lớn riêng lẻ chỉ giúp nhận dạng sơ bộ. [TEN] [CAS 3028](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3028) · [CAS 67338](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=67338) · [FishBase Cyprinus carpio](https://fishbase.se/summary/Cyprinus-carpio.html)
- **Sách Đỏ** Không thấy. FS28 và FS29 xếp Cyprinus dai và Cyprinus hyperdorsalis hạng CR. Đó là cá trữ và cá lợ thân cao, hai loài khác ca03. [FS28] [FS29] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Các dòng nhóm I số 14, 17–18 và 26 ghi Procypris merus, hai cá lợ và cá trữ. Tên chi gần hoặc chữ “chép” không tạo khớp với C. carpio. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. Dòng 17 và 26 có hai loài Cyprinus khác. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Cặp tên và nội dung giữ cần ở Tam Bạc có thể giữ cho ca03.

### ca04 · Cá bống / Goby

- **Mô tả VI** Cá bống có dáng nhỏ, thường ở gần đáy. Giữa vùng cửa sông, màu thân kín đáo khiến nó khó thấy hơn lớp nước phía trên.
- **Mô tả EN** The little goby tends to stay close to the bottom. Its subdued coloring makes it harder to spot beneath the water at the river mouth.
- **Tên tra** Cá bống, goby, cá bống cát, cá bống bớp, Gobiidae, Butidae, Eleotridae, Gobius giuris, Glossogobius giuris, Gobius viridipunctatus, Acentrogobius viridipunctatus, Gobius fuscus, Bathygobius fuscus, Bostrichthys sinensis, Bostrychus sinensis.
- **Định danh** Cần định danh. Khảo sát Phù Long ghi Acentrogobius viridipunctatus và Bathygobius fuscus ở bảng 1 dòng 40–41. Tác giả ghi cá bống bớp từng có ở ngư trường Cát Bà – Long Châu nhưng vắng trong mẫu khảo sát (tr. 387, 391). Phụ lục IV dòng 14–15 phân biệt Bostrichthys sinensis với Glossogobius giuris. CAS dùng Bostrychus sinensis cho cá bống bớp thuộc Butidae. Tên “Goby” còn bao quát nhiều loài bống khác. [HP] [TEN] [CAS 18735](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=18735) · [CAS 18617](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=18617) · [CAS 18644](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=18644) · [CAS 19952](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19952)
- **Sách Đỏ** Không thấy. Dò bỏ dấu trả về “Cá bông lau” (Pangasius krempfi, hồ sơ nước ngọt FS53). Đây là loài thuộc họ cá tra. Dáng cá nhỏ gần đáy trong game vẫn phù hợp với nhiều loài bống. [FS53] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Không ghép chữ “bống” với cá bỗng Spinibarbus denticulatus ở nhóm II dòng 1. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. Cần tên VI đủ hẹp, tên EN tương ứng và dấu hiệu nhìn được cho fish_ca_bong trước khi tính lượt bắt cửa sông.

### ca05 · Cá rô đồng / Climbing perch

- **Mô tả VI** Cá rô đồng thân chắc, có vây lưng gai. Lúc gỡ cá, người chơi cần nâng nhẹ và để ý phần vây thay vì nắm vội.
- **Mô tả EN** The sturdy climbing perch has a spiny dorsal fin. When unhooking one, lift it gently and mind the fin instead of grabbing hastily.
- **Tên tra** Cá rô đồng, climbing perch, Anabas testudineus, Anthias testudineus, Anabantidae.
- **Định danh** Đã xác minh. So khớp tên “Climbing perch”, tên gốc Anthias testudineus và dòng 249 “Cá rô đồng — Anabas testudineus”. Vây lưng gai trong Sổ phù hợp. [TEN] [CAS 51814](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=51814) · [FishBase Anabas testudineus](https://fishbase.se/summary/Anabas-testudineus.html)
- **Sách Đỏ** Không thấy. Đã dò cả hai tổ hợp tên testudineus. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Không có dòng cùng tên hoặc dòng áp dụng cho họ Anabantidae. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ nội dung gỡ cá và lưu ý vây lưng cho ca05.

### ca06 · Cá trắm cỏ / Grass carp

- **Mô tả VI** Cá trắm cỏ thân dài, vảy rõ từng hàng. Bạn thử lần mắt từ đầu tới đuôi rồi nhìn lại lớp vảy, hai nét ấy dễ nhớ hơn cái tên trên Sổ. Bóng cây cỏ bên bờ vẫn nằm trên mặt nước quanh chỗ câu.
- **Mô tả EN** Grass carp have long bodies with clear rows of scales. Follow the shape from head to tail, then study the scales. Reflections of the bankside plants lie on the water around the fishing spot.
- **Tên tra** Cá trắm cỏ, grass carp, Ctenopharyngodon idella, Ctenopharyngodon idellus, Leuciscus idella.
- **Định danh** Đã xác minh. Grass carp và “Cá trắm cỏ — Ctenopharyngodon idella” ở dòng 288 cùng chỉ một loài. Tên gốc Leuciscus idella. Dòng 289 dành cho cá trắm đen. [TEN] [CAS 30285](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=30285) · [FishBase Ctenopharyngodon idella](https://fishbase.se/summary/Ctenopharyngodon-idella.html)
- **Sách Đỏ** Không thấy. Đã dò tên hiện dùng, tên gốc và cách viết idellus. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Dòng tên của cá trắm cỏ thuộc bảng giống không tạo hạn chế theo phụ lục nguy cấp. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ ca06 trong nhóm khó gặp của trò chơi.

### ca07 · Cá mè trắng / Silver carp

- **Mô tả VI** Cá mè trắng thân dẹt, màu sáng. Đứng ở chỗ câu bên sông Cấm, nhìn ngang phần mình rồi đối chiếu lại dáng trong Sổ. Mặt nước rộng dễ làm mắt đi xa, chiếc phao trước mặt vẫn cần để ý đấy.
- **Mô tả EN** Silver carp have flat, pale bodies. At a fishing spot on the Cấm, compare the side of the fish with its notebook shape. The broad water may draw your gaze away, but keep an eye on the float.
- **Tên tra** Cá mè trắng, mè trắng Hoa Nam, mè trắng Việt Nam, silver carp, Hypophthalmichthys molitrix, Leuciscus molitrix, Hypophthalmichthys harmandi.
- **Định danh** Cần định danh. Dòng 187 ghi mè trắng Hoa Nam, dòng 188 ghi mè trắng Việt Nam. CAS công nhận H. molitrix và H. harmandi là hai loài. “Silver carp” nghiêng về loài thứ nhất, tên VI và hình thân dẹt màu sáng chưa phân biệt. [TEN] [CAS 3213](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3213) · [CAS 53181](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=53181) · [FishBase Hypophthalmichthys molitrix](https://fishbase.se/summary/Hypophthalmichthys-molitrix.html)
- **Sách Đỏ** Không thấy. Hai loài và tên gốc Leuciscus molitrix đều không có mục. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Cá mè Huế ở nhóm I dòng 21 mang tên Chanodichthys flavipinnis. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. G13d cần xác nhận tên Việt có định ngữ và căn cứ cho loài được mô tả trên sông Cấm.

### ca08 · Cá mè hoa / Bighead carp

- **Mô tả VI** Cá mè hoa có đầu lớn và những vệt màu không đều trên thân. Trong trang cá, đây là mục khó gặp. Thấy rồi thì nhìn kỹ mảng màu cạnh đầu, đừng chỉ nhớ mỗi dáng cá lướt qua.
- **Mô tả EN** Bighead carp have large heads and uneven markings. This is a rare entry in the game's fish page. When you see one, study the marks beside its head as well as its outline.
- **Tên tra** Cá mè hoa, bighead carp, Hypophthalmichthys nobilis, Aristichthys nobilis, Leuciscus nobilis.
- **Định danh** Đã xác minh. Dòng 184 ghép cá mè hoa với Hypophthalmichthys nobilis. Tên gốc Leuciscus nobilis và tổ hợp cũ Aristichthys nobilis cùng dẫn tới bighead carp. Đầu lớn, thân loang phù hợp với hồ sơ. [TEN] [CAS 3642](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3642) · [FishBase Hypophthalmichthys nobilis](https://fishbase.se/summary/Hypophthalmichthys-nobilis.html)
- **Sách Đỏ** Không thấy. Ba tổ hợp tên nobilis đã được dò. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Tên khoa học ở dòng cá mè Huế khác cả ba tổ hợp. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ câu nói về mục khó gặp trong Sổ cho ca08.

### ca09 · Cá trôi / Mud carp

- **Mô tả VI** Cá trôi thân thuôn, hàng vảy xếp đều. Lúc nhìn gần, thử theo một hàng vảy dọc mình cá cho khỏi lẫn dáng. Bên sông Tam Bạc có buổi mưa nhẹ, tiếng nước rơi chen vào lúc người câu ngồi chờ.
- **Mô tả EN** Mud carp have streamlined bodies and even rows of scales. Follow a row along the fish to remember its form. On a lightly rainy day by the Tam Bạc, drops join the sound of an angler's wait.
- **Tên tra** Cá trôi, cá trôi ta, trôi mrigal, trôi Ấn Độ, mud carp, Disymphia molitorella, Cirrhinus molitorella, Leuciscus molitorella, Cirrhinus cirrhosus, Cyprinus cirrhosus, Cirrhinus mrigala, Labeo rohita, Cyprinus rohita, Henicorhynchus thaitui, Cirrhinus microlepis, Cirrhina microlepis.
- **Định danh** Cần định danh. “Mud carp” và Tam Bạc ủng hộ cá trôi ta. Dòng 303 ghi Cirrhinus molitorella, CAS 2049 hiện dùng Disymphia molitorella cho loài lưu vực sông Hồng. Tên VI còn có trôi Ấn Độ và trôi mrigal ở dòng 300, 302. Hàng vảy trong Sổ chưa phân biệt ba khả năng. [TEN] [CAS 2049](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=2049) · [CAS 3037](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3037) · [CAS 2263](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=2263) · [FishBase Cirrhinus molitorella](https://fishbase.se/summary/Cirrhinus-molitorella.html)
- **Sách Đỏ** Chỉ khớp tên gần. Cá trôi thái tự ở Phong Nha – Kẻ Bàng là VU D2 (FS32). Small scale mud carp là cá duồng xanh, VU A2ade ở lưu vực Đồng Nai và Mê Kông (FS27). Hai hồ sơ này không xác nhận sự hiện diện của các loài đó ở Tam Bạc. [FS32] [FS27] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Chỉ khớp tên gần. Cirrhinus microlepis thuộc nhóm II dòng 13, cấm 01/4–31/8, cỡ tối thiểu 30 cm. Các tên cá trôi ta, mrigal và rohita không có trong hai nhóm. [PL3] [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. Cần bằng chứng để chốt cặp tên cá trôi ở Tam Bạc trước khi mở bắt. Không áp mùa hoặc kích thước của cá duồng cho cả nhóm.

### ca10 · Cá trê phi / African sharptooth catfish

- **Mô tả VI** Cá trê phi có râu và làn da trơn. Nhìn kỹ quanh miệng cá sẽ thấy những sợi râu nhỏ, khác hẳn dáng cá có vảy bên cạnh.
- **Mô tả EN** African sharptooth catfish have whiskers and smooth skin. Look around the mouth for the fine barbels, quite unlike the scales on neighboring fish.
- **Tên tra** Cá trê phi, African sharptooth catfish, North African catfish, Clarias gariepinus, Silurus gariepinus, Heterobranchus gariepinus, Clarias lazera.
- **Định danh** Đã xác minh. Dòng 297 ghi cá trê phi là Clarias gariepinus. Danh pháp gốc Silurus (Heterobranchus) gariepinus, Clarias lazera là đồng danh. Kết quả khớp đến loài ở cả hai ngôn ngữ. [TEN] [CAS 4652](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=4652) · [CAS 4658](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=4658) · [FishBase Clarias gariepinus](https://fishbase.se/ComNames/CommonNamesList.php?ID=1934&GenusName=Clarias&SpeciesName=gariepinus&StockCode=2130)
- **Sách Đỏ** Không thấy. Đã dò tên hiện dùng, tên gốc và tên cũ lazera. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Nhóm I dòng 34–35 ghi Clarias meladerma và C. batrachus. Cả hai là loài khác. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. Dòng 6 mục B của phụ lục II cũ có C. gariepinus. Điều 7 TT69 đã thay TT35 từ 15-01-2026. [CU] [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ mô tả râu và da trơn của ca10.

### ca11 · Cá quả / Snakehead

- **Mô tả VI** Cá quả có thân dài, đầu bè. Cứ nhìn phần đầu trước rồi đưa mắt dọc mình, bạn sẽ thấy hai nét này đi với nhau rõ thế nào. Ghi dáng cá nước ngọt ấy vào Sổ, còn lúc chờ cá thì đừng nóng ruột.
- **Mô tả EN** Snakehead have long bodies and broad, flat heads. Look at the head first, then along the body to see the two shapes together. Note this freshwater fish in the book and stay patient while waiting for a catch.
- **Tên tra** Cá quả, cá lóc, cá chuối, cá chuối hoa, cá trèo đồi, snakehead, Channa striata, Ophicephalus striatus, Channa maculata, Bostrychus maculatus, Ophiocephalus maculatus, Channa maculate, Channa asiatica, Gymnotus asiaticus, Channa hoaluensis, Channa ninhbinhensis, Chana asiatica.
- **Định danh** Cần định danh. FishBase ghi “Cá quả” cho Channa striata. Dòng 81–82 phân biệt cá chuối hoa và cá chuối/cá sộp/cá lóc. Phụ lục in “Channa maculate/Ophiocephalus maculatus” ở dòng 81, CAS dùng C. maculata. Tên EN cấp nhóm và dấu đầu bè chưa loại được cá trèo đồi của đồng bằng lưu vực sông Hồng. [TEN] [FS60] [CAS 19505](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19505) · [CAS 19491](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19491) · [CAS 19487](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19487) · [FishBase Channa striata](https://fishbase.se/ComNames/CommonNamesList.php?ID=343&GenusName=Channa&SpeciesName=striata&StockCode=357)
- **Sách Đỏ** Khớp một khả năng. FS60 ghi Channa asiatica hạng VU A2cd, kèm C. hoaluensis và C. ninhbinhensis. Hai ứng viên striata và maculata không có hồ sơ trong các trang đã tra. [FS60] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Khớp một khả năng. Phụ lục III.A.II dòng 36, tr. 59 bản hợp nhất, ghi “Cá trèo đồi — Channa asiatica”. Điều 14 khoản 1–3 cấm khai thác nhóm I ngoài thực tế, trừ một số mục đích chuyên biệt cần chấp thuận bằng văn bản. [PL3] [TS]
- **Kinh doanh** Khớp một khả năng. PL III phần thủy sản nhóm I, lớp cá xương, dòng 36 tr. PDF 62 in “Cá trèo đồi — Chana asiatica”. Đối chiếu cùng tên Việt và dòng 36 của TT88 ghi Channa asiatica. Điều 6.1.c cấm kinh doanh mẫu vật khai thác từ tự nhiên thuộc diện này. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. Không cho ca11 thành phần thưởng câu nếu còn có thể là C. asiatica. Chủ nội dung phải chứng minh loài hoặc quyết định xử lý mục câu rồi sửa cả VI/EN.

### ca12 · Cá diếc / Crucian carp

- **Mô tả VI** Cá diếc thân dẹt, vảy ánh vàng nâu. Khi nhìn bên mình, để ý sắc vảy ấy trước khi gọi tên cá. Bên hồ, phao có đứng yên lâu thì cứ chờ; nhìn bóng cây một chút rồi lại xem phao nhá.
- **Mô tả EN** Crucian carp have flat bodies and golden-brown scales. Notice that color before naming the fish. By the lake, wait if the float stays still; glance at the tree reflections, then back to the float.
- **Tên tra** Cá diếc, crucian carp, goldfish, Carassius auratus, Cyprinus auratus, Carassius carassius, Cyprinus carassius.
- **Định danh** Xung đột VI/EN. Dòng 87 gọi Carassius auratus là “Cá diếc”. Tên chính trên FishBase là “Crucian carp” cho C. carassius và “Goldfish” cho C. auratus. FishBase cũng ghi “Crucian carp” là tên địa phương của C. auratus tại Úc (hạng tên 3). Vì thế tên Việt và tên Anh dẫn tới hai hồ sơ khi tra theo tên chính, dù tên phổ thông có giao nhau. CAS công nhận cả hai loài. Màu vàng nâu và dáng dẹt chưa đủ để chốt loài định mô tả. [TEN] [DIEC] [CAS 2009](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=2009) · [CAS 3101](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3101) · [FishBase Carassius carassius](https://fishbase.se/summary/Carassius-carassius.html) · [FishBase Carassius auratus](https://fishbase.se/summary/Carassius-auratus.html)
- **Sách Đỏ** Không thấy. Đã dò hai loài Carassius và hai tổ hợp gốc thuộc Cyprinus. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Không có mục khớp với hai loài đang tranh chấp. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. Biên tập và bản địa hóa phải thống nhất một loài ở cả hai bản trước khi sửa nhãn cá bắt được.

### ca13 · Cá chim trắng nước ngọt / Freshwater pacu

- **Mô tả VI** Cá chim trắng nước ngọt có thân dẹt, trông gần như tròn khi nghiêng mình. Tên gọi quen thuộc dễ làm người mới nhầm với cá biển.
- **Mô tả EN** The freshwater pacu has a flat body that looks almost round from the side. Its familiar Vietnamese name can lead newcomers to confuse it with sea fish.
- **Tên tra** Cá chim trắng nước ngọt, cá chim trắng toàn thân, freshwater pacu, pacu, Piaractus brachypomus, Myletes brachypomus, Colossoma brachypomum, Colossoma macropomum, Myletes macropomus.
- **Định danh** Cần định danh. Dòng 68 chỉ về Piaractus brachypomus, dòng 67 là cá chim trắng biển Pampus argenteus. FishBase ghi “Pacu” cho cả P. brachypomus và Colossoma macropomum. Dáng tròn, dẹt và chữ nước ngọt chỉ loại được cá biển. Chưa có chứng cứ về loài pacu thứ hai ở điểm câu sông Cấm. [TEN] [CAS 4274](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=4274) · [CAS 4048](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=4048) · [FishBase Piaractus brachypomus](https://fishbase.se/ComNames/CommonNamesList.php?ID=5808&GenusName=Piaractus&SpeciesName=brachypomus&StockCode=6104) · [FishBase Colossoma macropomum](https://fishbase.se/ComNames/CommonNamesList.php?ID=263&GenusName=Colossoma&SpeciesName=macropomum&StockCode=277)
- **Sách Đỏ** Không thấy. Các tên Piaractus, Colossoma và tổ hợp gốc đã nêu đều không có hồ sơ cá tương ứng. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Đã dò hai loài nước ngọt, không dùng Pampus argenteus để quyết định ca13. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. TT35 cũ ghi Piaractus brachypomus (Colossoma brachypomum) tại phụ lục II.B.1. Tên Colossoma macropomum chỉ loài khác. TT69 hiện hành không liệt kê hai ứng viên này. [CU] [XL]
- **Câu bắt** Chưa đạt. Cần xác nhận loài pacu và sửa tên EN đủ hẹp cho sông Cấm. Không chuyển ID sang cá chim biển.

### ca14 · Cá mương / Sharpbelly

- **Mô tả VI** Cá mương nhỏ và thon, ánh bạc khi bắt sáng. Một đàn lướt gần mặt nước trông như những nét ngắn vừa vẽ rồi xóa.
- **Mô tả EN** Sharpbellies are small and slender, flashing silver in the light. A shoal near the surface looks like short strokes appearing and vanishing.
- **Tên tra** Cá mương, cá dầu sông thân mỏng, sharpbelly, Hemiculter leucisculus, Culter leucisculus, Pseudohemiculter dispar, Hemiculter dispar.
- **Định danh** Cần định danh. EN “Sharpbelly” khớp Hemiculter leucisculus. VAST ghi nguyên văn “Cá mương, Cá dầu thân mỏng” cho Pseudohemiculter dispar. Thân bạc và tập tính theo đàn chưa đủ để gạt hồ sơ thứ hai chỉ theo tên EN. [FS47] [CAS 3208](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=3208) · [CAS 52907](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=52907) · [FishBase Hemiculter leucisculus](https://fishbase.se/summary/Hemiculter-leucisculus.html)
- **Sách Đỏ** Khớp một khả năng. FS47 xếp Pseudohemiculter dispar hạng VU A2cde, ghi nhận ở các lưu vực miền Bắc và miền Trung. Hemiculter leucisculus không có mục trong hai chỉ mục cá. [FS47] [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Cả hai loài và các tổ hợp gốc đều vắng trong phụ lục III. Đề xuất bảo tồn của FS47 không phải một dòng cấm khai thác. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Chưa đạt. Không đưa cá mương hạng VU vào phần thưởng câu hồ. G13d cần bằng chứng phân biệt loài, sau đó thống nhất cả hai tên và phần mô tả.

### ca15 · Cá chạch đồng / Pond loach

- **Mô tả VI** Cá chạch đồng thân dài, nhỏ, sống ở nước ngọt và ở sát đáy. Đây là mục khó gặp trong Sổ. Nhìn kỹ thân mảnh của cá rồi mới lật trang; phần dáng ấy dễ bị bỏ qua nếu xem vội.
- **Mô tả EN** Pond loaches are small, long freshwater fish found near the bottom. This is a rare notebook entry. Study the slender body before turning the page; its shape is easy to miss in a hurry.
- **Tên tra** Cá chạch đồng, cá chạch bùn, pond loach, Misgurnus anguillicaudatus, Cobitis anguillicaudata.
- **Định danh** Đã xác minh. Tạp chí Thủy sản Việt Nam ghi trực tiếp “Cá chạch đồng (chạch bùn)”, kèm Misgurnus anguillicaudatus. FishBase ghi “Pond loach” và phụ lục IV dòng 48 dùng tên chạch bùn. Ba căn cứ cùng dẫn tới một loài. [DONG] [TEN] [CAS 2327](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=2327) · [FishBase Misgurnus anguillicaudatus](https://fishbase.se/summary/Misgurnus-anguillicaudatus.html)
- **Sách Đỏ** Không thấy. Không chuyển hạng của các loài chạch đá hoặc chạch hang thuộc chi khác sang chạch đồng. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Tên Misgurnus anguillicaudatus và tổ hợp gốc không có ở hai nhóm. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ ca15 là mục khó gặp trong Sổ ở Tam Bạc.

### ca16 · Cá sặc rằn / Snakeskin gourami

- **Mô tả VI** Cá sặc rằn thân dẹt, có vệt sẫm trên mình. Bạn nhìn những vệt ấy trước, rồi so với đường viền thân cá nước ngọt này. Chưa nhớ tên thì cứ mở lại Sổ, mảng sẫm vẫn là nét để nhận ra.
- **Mô tả EN** Snakeskin gourami have flat bodies with dark markings. Look at those patches and then the outline of this freshwater fish. If the name slips your mind, the markings help you find it again in the notebook.
- **Tên tra** Cá sặc rằn, snakeskin gourami, Trichopodus pectoralis, Trichogaster pectoralis.
- **Định danh** Đã xác minh. Dòng 255 in “Cá sặc rằn — Trichogaster pectoralis”. CAS ghi tên gốc và tên hiện dùng Trichopodus pectoralis Regan, 1910. Cùng một loài với “Snakeskin gourami”. [TEN] [CAS 19479](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=19479) · [FishBase Trichopodus pectoralis](https://fishbase.se/summary/Trichopodus-pectoralis.html)
- **Sách Đỏ** Không thấy. Đã dò cả hai tên chi với định danh pectoralis. [N] [M]
- **Ưu tiên bảo vệ** Không thấy. Các tên đã tra không khớp cột ưu tiên bảo vệ (X). [UT]
- **Thủy sản** Không thấy. Không có dòng khớp với hai tổ hợp danh pháp. [TS]
- **Kinh doanh** Không thấy tên ứng viên ở phụ lục III. [KD]
- **Ngoại lai** Không thấy. [XL]
- **Câu bắt** Đạt theo loài. Có thể giữ nhận dạng theo vân sẫm và liên kết cuối bảng river_16.

## Bàn giao G13d, bản địa hóa và G6/G16

1. Chủ nội dung chốt định danh cho ca01, ca02, ca04, ca07, ca09, ca11, ca13 và ca14, xử lý cặp tên xung đột của ca12. Với ca11 và ca14, cần đặc điểm phân biệt được ứng viên có hồ sơ VU. Với ca02, phải phân biệt rô phi đen. Nếu loài đích thuộc diện cần tránh khi câu, chuyển quyết định bỏ, đổi hoặc chuyển thành mục quan sát cho chủ nội dung.
2. Sau quyết định, sửa nguồn tên, mô tả VI/EN, nhãn kết quả bắt và hình nhận dạng tương ứng ở Sổ, bảng cá, bản địa hóa. Nếu cần đổi hoặc rút một loài, G6/G16 xử lý slot, ID legacy, tiến độ Sổ đã lưu và phần thưởng ở cả phiên đơn lẫn máy chủ.
3. Sinh lại bảng cá sông và bảng chạy thật bằng `tools/v2/gen_g6_design.mjs` với bộ đầu vào G6 đã duyệt. Đối chiếu catalog G16 bằng `tools/v2/gen_so16.mjs`, chạy kiểm tra các tệp đã sinh, thử lại cả hai tên trong hồ sơ và phụ lục hiện hành, chạy bốn hồi quy G13FISH1. Chỉ trình mở câu sau khi đối chiếu đủ 16 mục và xử lý xong các ID chưa đạt. Nếu ngày mở từ 15-12-2026, tra lại ca02, ca10 và ca13 theo phụ lục ngoại lai của TT47. Giữ `V2_DEFAULT=false` và cổng câu biển theo Q9. [MOI]
4. Đánh giá này theo loài. Công văn 4559 của Hải Phòng định vị riêng vùng cấm theo mùa, trong đó có đoạn sông Rạng – Văn Úc (01/3–30/6). Khi rà điểm câu thật, cần so tọa độ và ngày với ranh giới ghi trong phụ lục. [VUNG]

## Sổ nguồn

Tra công khai ngày **21-11-2026**. Các số trang PDF đếm từ 1. Dấu · trong trích dẫn nối hai ô của cùng hàng. SHA-256 là của PDF đầy đủ hoặc của trích xuất web UTF-8 được lưu tại `OUT/originals/`. `OUT/sources.json` có URL, trang, tên, băm bản tải, kết quả dò và kết luận từng ID. Các trường hợp chỉ khớp một phần tên được xét lại theo hồ sơ gốc.

| Mã | Loại nguồn | Ấn bản hoặc văn bản | Trang hoặc mục | Ngày áp dụng hoặc phiên bản | Trích ngắn | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- |
| [AN] | Thư mục | Sách Đỏ Việt Nam 2024, tập 1 – Động vật | mục 1, tiểu mục “Sách đỏ Việt Nam tập 1 - Động vật” | 2024 (ấn bản) | GS.TS. Nguyễn Quảng Trường (chủ biên) | `4e6660b2bc3527a56797722adb2dbef7925eebf2872f396a023a9c8fec16eeef` |
| [VAST] | Xuất bản | Sách Đỏ Việt Nam 2024, tập 1 – Động vật | trang web ngày 18-11-2025, đoạn công bố CSDL và đoạn mô tả tập 1 | 18-11-2025 | Tập 1 - Động vật (742 loài) | `6ac35407d3d671aa92cf84f8ea81f9e88245d6d694c1fcf4d40f7c7effec7c13` |
| [GT] | Phạm vi | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Giới thiệu, mục 1–2 | 2024-1 | các bậc NT, VU, EN, CR, EW và EX | `ae11e121747a6b77daa05f43b3960d71cc457e5e4ad86b3290deda4acd643fb8` |
| [N] | Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Nhóm Cá nước ngọt, trang web 1–5 (60 hồ sơ) | 2024-1 | Ochetobius elongatus … Decorus lemassoni | `a6acc08ef5e7fd51a38238ae479fbc7499920c473df822478740588d22a16f55` |
| [M] | Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Nhóm Cá nước mặn, trang web 1–6 (70 hồ sơ) | 2024-1 | Maculabatis gerrardi … Carcharhinus brevipinna | `ef15b3947fe1d2e4e7ef8dcf813ed7d805aca88493d204789675697390164c1f` |
| [FS55] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước mặn, trang web 3, mục 11, FS55 · Mobula eregoodoo | 2023 (hồ sơ), 2024-1 | Cá dơi · EN A2ad. | `6270f90f2174e5b5c9f1f1ec2a944e90029ae9eb1e397e0a78e76acff9fbf5c3` |
| [FS53] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 2, mục 11, FS53 · Pangasius krempfi | 2023 (hồ sơ), 2024-1 | Cá bông lau · VU A2cd | `8d0aa17fb74490a0ae58d23ec7024e18645e9c84b6d7b4a21e0c9becd7985eaf` |
| [FS28] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 5, mục 10, FS28 · Cyprinus dai | 2023 (hồ sơ), 2024-1 | Cá trữ · CR A2bcde | `38c0804e29cb27836d9cbff7467c458389d2ee2c1ce29cd89f6ba276f316d975` |
| [FS29] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 5, mục 11, FS29 · Cyprinus hyperdorsalis | 2023 (hồ sơ), 2024-1 | Cá lợ thân cao · CR A2bcde | `808b2e9310dd28dcd655d44c09b292fee11330bc9eb894e204c7a79063ab2dd7` |
| [FS27] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 5, mục 9, FS27 · Cirrhinus microlepis | 2023 (hồ sơ), 2024-1 | Cá duồng xanh · VU A2ade | `c22ba38dd2cb506c21ca19277fe3ad229434c11c782264da9ede1ebd7bfa207c` |
| [FS32] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 1, mục 2, FS32 · Henicorhynchus thaitui | 2023 (hồ sơ), 2024-1 | Cá trôi thái tự · VU D2 | `c110acecbb4a34de8f72dd098d7c5df01f02e23c112b411bd41033730bef29aa` |
| [FS47] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 2, mục 5, FS47 · Pseudohemiculter dispar | 2023 (hồ sơ), 2024-1 | Cá mương, Cá dầu thân mỏng · VU A2cde | `b2bcbc28cd1e1c9b7419576269ce3e6d124ecf8e8f6a47ee60d4928684b41177` |
| [FS60] | Hồ sơ Sách Đỏ | Sách Đỏ Việt Nam 2024, tập 1 – Động vật · CSDL VAST 2024-1 | Cá nước ngọt, trang web 3, mục 6, FS60 · Channa asiatica | 2023 (hồ sơ), 2024-1 | Cá trèo đồi · VU A2cd | `54900abb9e769a94d993e26bc31de5f7f8530c7fcac9bb8f8e032db3f2027b69` |
| [UT] | Ưu tiên | TT 85/2025/TT-BNNMT | PL I, tr. 1–25, cột ưu tiên (X), cả hai nhóm, kể cả giống vật nuôi tr. 12 | 01-01-2026 | tên gọi chính thức của loài là tên khoa học | `9ba77b015351555b351588095fbb84c718907cab26806e79b050b4f6f432719a` |
| [T85] | Hiệu lực | TT 85/2025/TT-BNNMT | Điều 4.4 tr. 6 và Điều 39.1–2 tr. 45 | 01-01-2026 | Thông tư này có hiệu lực thi hành từ ngày 01 tháng 01 năm 2026. | `66d92d4893240882da197966d7532d623db9e41227e0212d0a85db0e7481fe59` |
| [TS] | Thủy sản | TT 88/2025/TT-BNNMT sửa bởi TT 33/2026/TT-BNNMT · 79/2026/VBHN-TT-BNNMT (27-08-2026) | tr. 1, Điều 13.4–14 tr. 10–11, PL III A và B tr. 58–65 | 01-01-2026, sửa đổi từ 19-09-2026 | Nghiêm cấm khai thác loài thủy sản nguy cấp, quý, hiếm thuộc Nhóm I. | `e5b03677f829f054df2e3e647609c1de8c67569b06c709d4322431afa8bcb7f6` |
| [PL3] | Thủy sản gốc | TT 88/2025/TT-BNNMT, bản ký 31-12-2025 | PL III gốc, tr. 1–7, A.II.36 và B.I.13, đọc kèm [TS] | 01-01-2026 | Cá trèo đồi · Channa asiatica | `bed30e38320882f589770907ad99f08c47b3da5abd52a643a64d75bd85da7f1a` |
| [XL] | Ngoại lai | TT 69/2025/TT-BNNMT · Công báo 1685 + 1686 | Điều 7 tr. PDF 5, PL II tr. PDF 19–21, B.2–10 ở tr. in 37 | 15-01-2026 | Cá rô phi đen · Oreochromis mossambicus | `fa41653c71533cb90550f91b6d3b487fe833fe23bddcdf152d5b4a394d2ff69b` |
| [CU] | Lịch sử | TT 35/2018/TT-BTNMT | Điều 3 và PL II.B dòng 1, 5–6, tr. PDF 5 | 11-02-2019 đến hết 14-01-2026 | Cá chim trắng toàn thân · Piaractus brachypomus | `cef73937d2d064a01be0ac84868801aa02e94823bb0ab61e07ae3f3f6231db39` |
| [MOI] | Hiệu lực | TT 47/2026/TT-BNNMT | Điều 15 khoản 1, 2a, tr. PDF 13 | 15-12-2026 (sau ngày tra) | Thông tư này có hiệu lực thi hành kể từ ngày 15 tháng 12 năm 2026 | `33cee8f30edf197e14a8cca608d7cc359d82e914b32333abfd7b828a5cf0ccf1` |
| [H43] | Hiệu lực | NĐ 43/2026/NĐ-CP · Công báo 100 | Điều 40.1–2 điểm d, e, tr. PDF 34–35 | 26-01-2026 | Nghị định số 160/2013/NĐ-CP | `a72628517f3166f87eef62f78d6afbadf5af3431dc621b8268d5df10a5f6c4d9` |
| [H41] | Hiệu lực | NĐ 41/2026/NĐ-CP · Công báo 95 | Điều 56.1–3, tr. PDF 67 | 25-01-2026 (Điều 56.1–2) | Các Nghị định sau hết hiệu lực kể từ ngày Nghị định này có hiệu lực thi hành | `0d467f580bcc5ec0e402320b0dc9d5272338ea9bf8771cf60e2cb7b4787a83c3` |
| [TEN] | Tên Việt | TT 16/2026/TT-BNNMT | PL IV.I, các dòng cá tr. PDF 23–32 được dẫn riêng từng ID | 09-03-2026 | Cá mè trắng Việt Nam · Hypophthalmichthys harmandi | `398e1275eae6ddeef2f45aabc9c1f437dfc1584de15b8ad34c7619aca27f8ecc` |
| [T16] | Hiệu lực | TT 16/2026/TT-BNNMT | Điều 20.1 tr. PDF 13 (ngày hiệu lực), PL IV kèm văn bản | 09-03-2026 | từ ngày 09 tháng 3 năm 2026 | `45faa99adfa2c389b0533b1dc7a038d0571a245b83c5819c32c445b1ca94ac50` |
| [RS] | Rà soát | QĐ 3754/QĐ-BNNMT năm 2026, danh mục văn bản còn hiệu lực | PL, tr. PDF 63 dòng 156, tr. 73 dòng 195 và tr. 74 dòng 200 (TT33 sửa TT88), tr. 152 mục TT69 | đợt rà soát 2026 | Hướng dẫn về bảo vệ và phát triển nguồn lợi | `88ce49c74b9a671f433be6824cc916f7ca3cf0e3e4e014d8610f79549ff74ded` |
| [HP] | Khảo sát | Nguyễn Văn Quân và Nguyễn Thị Hương Liên (2014), Tạp chí Khoa học và Phát triển 12(3), 384–391 | bảng 1 tr. in 386, dòng 15–16 và 38–43, thảo luận tr. 387, 391 | 2014 | Mugil cephalus Linn., 1758 | `45f5e12295f13af5925699a731ffbd5b53fc6e4d24cde3744ac49fae806229d8` |
| [VUNG] | Địa điểm | Sở NN&MT Hải Phòng, 4559/SNNMT-CCTSCNTY (24-04-2026) | PL 1–2 tr. PDF 3–4, PL 2 dòng 1 | 24-04-2026 (công văn) | Sông Rạng và sông Văn Úc | `cdc728f5707f9597aec20d44a543a6286bb9d69c7e60cfe984ccea5b6a512844` |
| [DONG] | Tên Việt | Tạp chí Thủy sản Việt Nam (2020), bài “Nuôi cá chạch – Hướng mới nhiều triển vọng” | trang bài, đoạn mở đầu | 06-07-2020 | Cá chạch đồng (chạch bùn) (Misgurnus anguillicaudatus Cantor) | `17aa12036a40066d97f4730c4a5ad1e2e4992cb6e42d4900291209af9362946f` |
| [DIEC] | Tên địa phương | FishBase, Hoese và cs. (2006), Common Names Summary – Carassius auratus | mục 307058, Common name, Rank và Territory | 2006 (tài liệu tên gọi) | Crucian carp · Australia | `7c58879fb9beb01a952a71162a04d3641316a096f64221345e897ba0f0dbaf26` |
| [KD] | Kinh doanh | Luật Đầu tư 143/2025/QH15 | Điều 6.1.c tr. PDF 5, PL III tr. PDF 53–66, phần thủy sản nhóm I dòng 36 tr. 62 | 01-03-2026 (Điều 6.1.c) | Cá trèo đồi · Chana asiatica | `6b33d9759e637d714f8d603ae5fdb0b5adeb293e6cf4cbcfd5aee6825827687a` |
| [KD24] | Hiệu lực | Luật 24/2026/QH16 sửa Luật Đầu tư | Điều 1–2 tr. PDF 1, điểm m Điều 6 và PL IV | 01-01 và 01-03-2027 (sau ngày tra) | Thay thế Phụ lục IV | `84f2e065f6218be8eac6c6ec8119a7ca2ea691b924a0503407f2d56f285afe41` |

[AN]: https://dangcongsan.vn/bokhoahoccongnghe/tin-tuc-hoat-dong/nhung-cuon-sach-tieu-bieu-duoc-de-xuat-giai-thuong-sach-khoa-hoc-cong-nghe-doi-moi-sang-tao-va-chuyen-doi-so-nam-2026.html
[VAST]: https://vast.gov.vn/CmsView-EcoIT-portlet/html/print_cms.jsp?articleId=142169
[GT]: http://vnredlist.vast.vn/gioi-thieu/
[N]: http://vnredlist.vast.vn/category/ca-nuoc-ngot/
[M]: http://vnredlist.vast.vn/category/ca-nuoc-man/
[FS55]: http://vnredlist.vast.vn/mobula-eregoodoo/
[FS53]: http://vnredlist.vast.vn/pangasius-krempfi/
[FS28]: http://vnredlist.vast.vn/cyprinus-dai/
[FS29]: http://vnredlist.vast.vn/cyprinus-hyperdorsalis/
[FS27]: http://vnredlist.vast.vn/cirrhinus-microlepis/
[FS32]: http://vnredlist.vast.vn/henicorhynchus-thaitui/
[FS47]: http://vnredlist.vast.vn/pseudohemiculter-dispar/
[FS60]: http://vnredlist.vast.vn/channa-asiatica/
[UT]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/85-bnnmt-pl1.pdf
[T85]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/85-bnnmt.pdf
[TS]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/8/79-vbhn-bnnmt.signed.pdf
[PL3]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/phuluciii.danhmucloaiquyhiem.31.12.2025__31122025182922_signed.pdf
[XL]: https://congbao.chinhphu.vn/van-ban/thong-tu-so-69-2025-tt-bnnmt-46752.htm
[CU]: https://nbca.gov.vn/wp-content/uploads/2023/05/35_2018_TT-BTNMT_404798.pdf
[MOI]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/11/47-bnnmt.signed.pdf
[H43]: https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-43-2026-nd-cp-468876/62283.htm
[H41]: https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-41-2026-nd-cp-468858/62241.htm
[TEN]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/16-bnnmt-kem.pdf
[T16]: https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/16-bnnmt.pdf
[RS]: https://media.mae.gov.vn/Document/5dcab3e2-5523-2b13-96b8-877a2ee243e2/2026/10/5/Ph%E1%BB%A5%20l%E1%BB%A5c%20Danh%20m%E1%BB%A5c%20Quy%E1%BA%BFt%20%C4%91%E1%BB%8Bnh%203754_93761138dd.pdf
[HP]: https://tapchi.vnua.edu.vn/wp-content/uploads/old/172014-100-107.pdf
[VUNG]: https://cdn.haiphong.gov.vn/gov-hpg/6875/tintuc/2026/5/tang-cuong-thuc-hien-quy-dinh-ve-cam-khai-thac-thuy-san-co-thoi-han.-4-5639135076829128546.pdf
[DONG]: https://thuysanvietnam.com.vn/nuoi-ca-chach-huong-moi-nhieu-trien-vong/
[DIEC]: https://fishbase.se/ComNames/CommonNameSummary.php?autoctr=307058
[KD]: https://congbao.chinhphu.vn/van-ban/luat-so-143-2025-qh15-468703.htm
[KD24]: https://congbao.chinhphu.vn/van-ban/luat-so-24-2026-qh16-470458.htm
