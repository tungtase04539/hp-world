# Nghiên cứu lối chơi từ các game thành công: đề xuất cho Hải Phòng 3D (21/10/2026)

**Viết cho:** chủ dự án. **Đã duyệt 21/10/2026, xem §0.** Mục đích là để anh **duyệt và chọn phương án** cho 7 hệ thống: Vật lý; Sinh tồn; Nhập vai, nghề và kinh tế; Cộng đồng và sự kiện; Cốt truyện và nhiệm vụ; UI/UX từ PC tới điện thoại; Nền tảng web và phát hành.

**Cách làm và độ tin cậy.** Bản quét tự động của DeepSeek **lỗi hết, không ra phát hiện nào** (`hp-world-work/research/sweep/run/out1.json` rỗng). Vì vậy Opus tự tra và tự kiểm toàn bộ 8 chủ đề: hơn 140 khẳng định, mỗi khẳng định gắn nguồn và mức tin cậy. Ghi chú gốc nằm ở `C:/Users/Admin/hp-world-work/research/verified/` (8 tệp). Đã sửa hoặc bỏ khoảng 25 khẳng định sai hay lỗi thời. Ví dụ: "SA-MP di động rất phổ biến ở Việt Nam" là sai (máy chủ Việt lớn nhất chỉ đạt đỉnh 544 người), và "dưới 18 tuổi chỉ được chơi 60 phút/ngày" là cách nói chưa chặt (các bài tóm tắt đọc là 60 phút **mỗi game mỗi ngày** và tổng 180 phút mỗi ngày). **Hệ quả cho mình:** Hải Phòng 3D là *một* game, nên người dưới 18 tuổi trên thực tế chỉ được chơi **60 phút/ngày trong game này**; mốc 180 phút gần như không liên quan (xem ✖ ở §3.7).

**Bản sửa sau phản biện (21/10).** Đã sửa các số liệu trích sai hoặc thiếu nguồn (Brookhaven, Zalo, OSRS, Discovery Tour…), nâng các ước tính công sức quá thấp, thêm 4 game tham chiếu (The Sims, Zepeto, Toontown Online, Death Stranding), và thêm các rủi ro chỉ dự án này có: **thành phố 1:1 có thật + trẻ em + người lạ** (rủi ro hẹn gặp ngoài đời), **luật dữ liệu cá nhân** (Luật 91/2025/QH15, hiệu lực 1/1/2026), **giới hạn 60 phút với thiết kế sự kiện**, **nhãn tuổi**, **sức kiểm duyệt của một người**, **rủi ro máy chủ đặt ở nhà**, và **quy định nội dung lịch sử khi xin phép G1**. Số nào chưa có đường dẫn kiểm được thì ghi rõ "chưa kiểm".

**Tổng công sức nếu chọn hết mọi phương án ĐỀ XUẤT: khoảng 6–9 tháng** cho 1 người + AI (chưa kể nội dung truyện viết liên tục và thủ tục pháp lý). Phương án không được chọn ở bước này **không bị bỏ**, mà xếp lịch sau theo §4.1.

Ký hiệu đối chiếu với kế hoạch đã chốt (`docs/multiplayer/KE_HOACH.md`, `GAMEDESIGN.md`, cùng ngày 14/10/2026):
- **✔ KHỚP:** nghiên cứu xác nhận điều đã quyết.
- **✚ BỔ SUNG:** kế hoạch đúng hướng nhưng còn thiếu.
- **✖ MÂU THUẪN:** nghiên cứu cho thấy nên đổi, hoặc phải hỏi lại anh.

Công sức tính cho **1 lập trình viên cùng các agent AI**. Mọi đề xuất giữ nguyên các luật của dự án: máy chủ giữ mọi thứ có giá trị; chất lượng hình ảnh chọn theo `TIER`, không theo màn cảm ứng; không dùng tên thương hiệu thật trong game; an toàn cho trẻ em là mặc định. Nghiên cứu này **không đề xuất điều gì làm giảm chất lượng hình ảnh**. Tuyến nâng cấp đồ hoạ lên 70 % vẫn chạy riêng và song song.

**Từ chuyên môn dùng trong báo cáo:** *engine vật lý* = bộ thư viện tính va chạm, rơi, đổ (Rapier, Jolt là tên hai bộ như vậy); *WASM* = dạng mã chạy nhanh trong trình duyệt, phải tải thêm; *ragdoll* = nhân vật ngã mềm như búp bê vải; *buff* = hiệu ứng có lợi trong một khoảng thời gian; *AOI* = vùng quanh mỗi người, máy chủ chỉ gửi những gì trong vùng đó; *TIER* = mức cấu hình máy quyết định chất lượng hình ảnh; *PWA/TWA* = trang web cài như app / gói trang web thành app Android; *OTP* = mã xác thực gửi qua tin nhắn; *safe-area* = phần màn hình không bị tai thỏ, góc bo che; *dp/pt* = đơn vị kích thước nút trên điện thoại; *D1* = tỷ lệ người quay lại vào ngày hôm sau; *emote* = cử chỉ của nhân vật; *twist* = cú bất ngờ trong truyện; *G1* = loại game nhiều người chơi tương tác qua máy chủ, phải xin giấy phép; *nội suy* = vẽ chuyển động mượt giữa hai lần nhận vị trí.

---

> **Nguyên tắc bản quyền (chủ dự án 21/10/2026):** các game nêu trong báo cáo CHỈ để tham khảo NGUYÊN LÝ thiết kế (vì sao một cơ chế
> hiệu quả). Hải Phòng 3D không sao chép tên, nhân vật, cốt truyện, lời thoại, đồ hoạ, giao diện, âm thanh hay biểu tượng của bất kỳ game nào;
> mọi nội dung sẽ tự sáng tạo, gắn với Hải Phòng thật. Cách gọi "kiểu Yakuza", "kiểu Brookhaven"… trong báo cáo chỉ để mô tả nguyên lý.

## 0. Quyết định của chủ dự án (21/10/2026): DUYỆT TOÀN BỘ phương án ĐỀ XUẤT

Chủ dự án chọn trực tiếp 3 câu gây tranh cãi và duyệt 13 câu còn lại theo đề xuất. **Đây là quyết định hiện hành**; chỗ nào trong
`KE_HOACH.md` / `GAMEDESIGN.md` nói khác thì theo mục này (hai tài liệu đó đã ghi chú lại cùng ngày).

| Câu | Quyết định | Mã | Làm ở đợt (§4.1) |
|---|---|---|---|
| Chat | **Mở dần theo mức tin cậy** (thay quyết định 14/10 "ai cũng gõ tự do trong 40 m"): người mới dùng khoảng 40 câu soạn sẵn + cử chỉ; gõ chữ tự do mở sau một thời gian chơi sạch và **từ 16 tuổi**; tin riêng chỉ giữa bạn bè; kết bạn bằng mời trà đá, ghế đá trò chuyện | CĐ-1 | 1 |
| Nhãn tuổi | **12+, chặn dưới 12 tuổi** ở màn khai tuổi; chế độ Nhẹ nhàng cho khách và 12–13 tuổi | NT-1 | 0 |
| Mua bán giữa người chơi | **Tắt, giữ công tắc** (Điều 57 Nghị định 147): chỉ bán cho NPC hoặc tặng nhau; bật lại chỉ khi luật sư cho phép. Sạp chợ đêm giữa người chơi chờ theo | — | 3 |
| Vật lý làm trước | Xe máy lái "đã tay" trên mô hình arcade hiện có (nghiêng trước cua, chúi khi phanh, nhún ổ gà, trơn khi mưa, tiếng máy, thuyền chồm sóng); không tăng dung lượng tải | VL-A | 1 (sau khi Đợt 3 gộp) |
| Vật lý bổ sung | Thêm cả ba vào lộ trình: giao thông NPC kiểu phố Việt, thời tiết + bão, xe người chơi khác mượt | VL-F, VL-G, VL-H | 2 và 5 |
| Sinh tồn | Thưởng khi no + 3 chế độ sống (Nhẹ nhàng / Đời thường / Khắc nghiệt) + đo dòng tiền + ngất có người cứu | SS-1 | 3 |
| Nhập vai, nghề | Vai tự do (lớp 1) + 2 nghề có lương Shipper, Xe ôm (lớp 2) + tình nguyện viên phường (lớp 3) | NV-1 | 1, 3, 5 |
| An toàn phố thật | Đủ 4 biện pháp ngay: dưới 16 tuổi không gửi được toạ độ chính xác; lọc địa chỉ, tên trường, số điện thoại, tên mạng xã hội (kể cả không dấu, teencode); không đặt nhà người chơi ở địa chỉ nhà dân thật; câu soạn sẵn không hỏi nhà, trường | CĐ-1 | 0 |
| Giờ chơi | Người dưới 18 tuổi **60 phút mỗi game mỗi ngày**; mọi vòng chơi chính vừa trong 60 phút (lõi sự kiện 30–45 phút); sửa GAMEDESIGN §4.8 | NT-1 | 0 |
| Cốt truyện | Truyện ngắn ở phố thật ("Chuyện phố Cảng", 5–10 phút, tự sáng tác) + việc ngày linh hoạt + NPC có giờ giấc | CT-1 | 4 |
| Ký ức | Duyệt **bản rẻ** (ẩn vật thể đời sau 1955 + thẻ tư liệu có nguồn); chương 1946 chờ người duyệt sử | CT-2 | 5 |
| UI/UX | Điều khiển chạm mới + cài như app + chữ và gõ tiếng Việt (Be Vietnam Pro, Telex/VNI) | UI-1 | 0 (phần nhẹ), 1 |
| Nền tảng | Thử kín, làm sẵn phần tuân thủ rẻ + mở link là chơi; tự cứu vòng lặp tải lại trên iPhone | NT-1 | 0, 2 |
| Kênh dự phòng | **Đồng ý**: "Kênh 2, Kênh 3" chỉ tự mở khi quá tải, có nút "Theo bạn" | — | 2 |
| Lịch lễ hội | Chợ đêm tối thứ Bảy; Hoa Phượng Đỏ, Trung thu, Tết, đua thuyền, lễ Lê Chân. **Bỏ chọi trâu** | CĐ-1 | 4–5 |
| Kiểm duyệt, luật sư | Tìm người kiểm duyệt tình nguyện (người lớn, anh duyệt từng người, chỉ được khoá chat 1 giờ) + hỏi luật sư một buổi **trước khi thử kín lan rộng** | NT-3 | trước khi mở rộng |

Mọi nội dung tự sáng tạo theo nguyên tắc bản quyền bên trên; tên game khác trong báo cáo chỉ để mô tả nguyên lý.

## 1. Tóm tắt: 10 bài học lớn nhất

1. **Vào là chơi ngay thắng mọi chiều sâu hệ thống.** Ở Brookhaven (Roblox), vào khoảng 1 phút là đã có nhà và xe. Game không bắt làm nhiệm vụ, không bắt cày, vậy mà là game Roblox được ghé nhiều nhất: **37,2 tỷ lượt vào tính đến 29/9/2023** (Guinness, đã kiểm). Các con số mới hơn (60–69 tỷ lượt, hơn 120 triệu người/tháng, kỷ lục khoảng 1,3 triệu người cùng lúc) chỉ có ở nguồn thứ cấp (tin Voldex 2/2025, trang theo dõi rowatcher) và **chưa kiểm**; dùng như chỉ báo độ lớn, không trích làm số chính xác. Các game web thành công (Krunker, slither.io) đều lan truyền bằng **một đường link**. → Hải Phòng 3D có lợi thế lớn nhất là *mở link là đứng ngay giữa phố thật*. Đừng đánh mất lợi thế đó vì màn tải dài hay form đăng ký.

2. **Cảm giác thật đến từ độ "đã tay", không đến từ mô phỏng chính xác.** Rocket League và Very Very Valet chạy mô hình arcade được tinh chỉnh kỹ rồi phủ thêm hiệu ứng (rung camera, âm thanh, hạt). Steve Swink (*Game Feel*, 2009) đặt ngưỡng phản hồi khoảng 100 ms. BeamNG mô phỏng thân mềm ở 2.000 Hz, chỉ chạy được vài xe trên PC mạnh nên không thể chạy trên điện thoại. → Với xe máy, cái người chơi cảm nhận được là **nghiêng xe dẫn trước cua, chúi đầu khi phanh, nhún khi qua ổ gà, trơn khi mưa**.

3. **Nhu cầu sinh tồn nên là nhịp sống, không phải án tử. Cùng một con số, thưởng thì được thích hơn phạt.** Trong RDR2, lõi chỉ số cạn sau khoảng 90 phút và chỉ làm hồi chậm đi. Minecraft chỉ trừ đói theo hành động, và ở mức Easy người chơi không chết đói. Valheim biến ăn uống thành buff. WoW đổi "phạt chơi lâu" thành "thưởng khi nghỉ" mà con số gần như giữ nguyên. → Mốc ngất sau khoảng 90 phút của mình là **đúng chuẩn AAA**. Còn thiếu mức thưởng khi no và các chế độ độ khó.

4. **Biến "thất bại" thành một lần giúp nhau.** Trong Don't Starve Together, bạn bè cứu hồn ma. Trên máy chủ GTA RP, người bị hạ gục có EMS tới cứu, và EMS là một nghề. → Người ngất ngồi chờ 60 giây, người khác đưa nước hoặc chở tới trạm y tế và được cộng uy tín. Cơ chế này tạo cộng đồng mà không cần bạo lực.

5. **Nhập vai có hai mô hình đều thắng, nhưng cho hai nhóm người khác nhau.** Một bên là chơi tự do, nghề chỉ để trang trí (Brookhaven, trẻ 9–12 tuổi). Bên kia là kinh tế nghề, tâm trạng ảnh hưởng tiền lương (Bloxburg, Black Russia, FiveM). → Nên làm **lớp nhập vai tự do miễn phí** chồng lên **một nền kinh tế hẹp chỉ 2 nghề**.

6. **An toàn trẻ em phải nằm trong thiết kế, kiểm duyệt sau không đủ. Luật Việt Nam cũng đòi hỏi điều này.** Năm 2012 Habbo có hơn 225 người kiểm duyệt mà vẫn phải tắt toàn bộ chat trên thế giới. FTC phạt Epic 275 triệu USD vì để chat của trẻ em bật sẵn. Từ 1/2026, Roblox buộc kiểm tra tuổi trước khi cho chat và chỉ cho chat với nhóm tuổi liền kề. Sky dùng "thang tin cậy" để mở dần quyền nói chuyện. **Nghị định 147/2024** yêu cầu giới hạn giờ chơi cho người dưới 18 tuổi, xác thực bằng số điện thoại Việt Nam, và cấm người chơi mua bán vật phẩm ảo với nhau (Điều 57 khoản 5, đã kiểm trên LuatVietnam). **Không tìm thấy điều khoản miễn trừ nào cho thử kín phi thương mại**, nên nếu bản thử kín lan rộng thì đã nằm trong phạm vi rủi ro. Thêm vào đó, **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 1/1/2026)** có mục riêng về dữ liệu trẻ em: nhóm tuổi tự khai, mã phụ huynh, nhật ký chat giữ làm bằng chứng, số điện thoại OTP đều là dữ liệu cá nhân. Toontown Online (Disney) cho thấy mã kết bạn "chỉ đưa người quen ngoài đời" vẫn bị trẻ lan ra cho người lạ: **cơ chế an toàn phải chịu được việc bị lách**.

7. **Truyện hay là truyện ngắn, có cú twist, gắn vào một chỗ có thật và tình cờ gặp khi đi dạo.** Yakuza 0 có 100 truyện phụ đặt trong một Kabukichō hư cấu. Sleeping Dogs đi thực địa và thu tiếng người Hồng Kông thật. CD Projekt dặn mỗi nhiệm vụ nhỏ phải có "truyện, gợi mở, twist". Ngược lại, Mafia III bị chê vì một vòng chiếm quận lặp đi lặp lại. → **Đừng gắn mác "nhiệm vụ" cho đơn shipper sinh ngẫu nhiên.**

8. **Lịch thật và sự kiện ngắn, chiếu lại nhiều suất, là cách gom người.** Fortnite "Astronomical" có 12,3 triệu người cùng lúc, chiếu lại nhiều suất. Play Together tại Việt Nam thắng nhờ Tết và trò chơi dân gian. Animal Crossing (khoảng 50,3 triệu bản) và Stardew (hơn 41 triệu) chạy theo mùa, theo lịch NPC. Genshin giao 4 việc mỗi ngày, làm trong 30 phút, rồi phải nới cho người chơi tự chọn cách hoàn thành (bản 4.1). → Chợ đêm thứ Bảy, Lễ hội Hoa Phượng Đỏ, Trung thu, Tết: mỗi sự kiện dài 1–2 giờ, có 2 suất (19:30 và 21:00).

9. **Đời thường và hoài niệm Việt đang thắng thị trường. Đường lan truyền là TikTok cộng link Zalo.** Hai game mô phỏng thuần Việt, *Trở Về Tuổi Thơ* và *Tiệm Tạp Hóa Thời Gian*, vào top 10 lượt tải ở Việt Nam năm 2025 (AppMagic). Play Together bùng ở Việt Nam năm 2021 nhờ TikTok và YouTube. Zalo có khoảng 78–83 triệu người dùng mỗi tháng (các nguồn lệch nhau: Zalo 79 triệu 9/2025, VNG 77,7 triệu, Znews 79,6 triệu cuối 2025; **chưa có link kiểm**). → **Một Hải Phòng 1:1 thật là chất liệu ký ức mạnh nhất có thể có.** Một link kiểu "gặp tôi ở Chợ Sắt" lan nhanh hơn link trang chủ. **Nhưng đây cũng là rủi ro riêng của mình:** khi bản đồ là phố thật và trẻ em chơi với người lạ, một lời hẹn trong game rất dễ thành **hẹn gặp ngoài đời**, và cuộc trò chuyện dễ bị kéo sang Zalo/TikTok ngoài tầm kiểm duyệt. Link vị trí cần có giới hạn theo tuổi (xem CĐ-1).

10. **Quy mô 1.000 người cần lọc theo vùng (AOI), có van an toàn, và có số đo kinh tế.** FiveM OneSync cho một máy chủ tới 2.048 người, và có máy chủ đã chạy hơn 1.000 người cùng lúc. RuneScape chia thành nhiều "world". Black Russia chạy 91 máy chủ, mỗi máy 1.300 chỗ. **Chưa thấy game nhập vai nào thành công khi dồn 1.000 người vào một chỗ hẹp.** Raph Koster (Star Wars Galaxies) đo từng nguồn sinh tiền và từng chỗ tiêu tiền, và nhờ phát hiện thâm hụt bất thường mà bắt được lỗi nhân bản đồ. Theo Koster, sức khỏe đồng tiền là "chỉ báo sớm nhất".

---

## 2. Bảng so sánh các game tham chiếu theo từng hệ thống

Ô "—" nghĩa là hệ thống đó không phải điểm mạnh hoặc không có. Cột cuối nêu điều làm game đó thành công và điều Hải Phòng 3D nên lấy.

| Game | Vật lý | Sinh tồn | Nhập vai | Cộng đồng | Cốt truyện | UI/UX | Nền tảng | Vì sao thành công, mình lấy gì |
|---|---|---|---|---|---|---|---|---|
| **GTA V RP** (FiveM, NoPixel) | Xe arcade, người ngã có ragdoll Euphoria | Ăn uống tuỳ máy chủ | Cảnh sát và EMS phải duyệt đơn, nghề dân sự ai cũng làm | Streamer, Discord (cộng đồng GTA RP Việt có thật nhưng **chưa có số thành viên kiểm được**) | Người chơi tự tạo | PC, cần micro | Mod PC, OneSync tới 2.048 chỗ | **Kịch tính xã hội lên sóng.** Lấy: vai có cổng duyệt, sự kiện cho streamer. **Không lấy:** súng, băng đảng, giới hạn 18+. |
| **Brookhaven RP** (Roblox) | Đơn giản | — | Nghề chỉ để trang trí, không cày | 37,2 tỷ lượt vào (Guinness 9/2023); số đỉnh người cùng lúc chưa kiểm | Không có nhiệm vụ | Vào 1 phút có nhà và xe | Roblox đa nền tảng | **Không có rào cản.** Lấy: tủ đồ nghề, đạo cụ, nhập vai tự do. |
| **Bloxburg** (Roblox) | — | 4 chỉ số tâm trạng làm giảm lương | Nghề có lương, xây nhà | 12 người mỗi máy chủ | — | — | Roblox | **Có mục tiêu dài hạn (nhà).** Lấy: tâm trạng ảnh hưởng tiền boa. Tránh: bán gamepass "bớt khổ". |
| **Black Russia** (CRMP di động) | Bản GTA SA | Có | Kinh tế nghề | 91 máy chủ × 1.300 chỗ | — | Điện thoại | App Android | **RP chạy trên điện thoại, chia máy chủ.** Tránh: bán tiền ảo cho học sinh. |
| **Sky: Children of the Light** | — | Không có | — | **Thang tin cậy**: tặng nến để kết bạn, phải là bạn mới gõ chữ, ghế trò chuyện | 4 nhiệm vụ mỗi ngày | Apple iPhone Game of the Year 2019 | Điện thoại và console | **Xã hội an toàn, không gian chậm.** Lấy: thang tin cậy, emote, ghế đá trò chuyện. |
| **Play Together** (VNG) | — | — | Việc làm, câu cá, nhà | Sự kiện Tết và trò chơi dân gian | — | Điện thoại | App | **Lan qua TikTok/YouTube ở Việt Nam năm 2021.** Lấy: lịch hội Việt, khoảnh khắc đáng quay. |
| **Red Dead Redemption 2** | Euphoria cho cả ngựa | Lõi chỉ số cạn sau khoảng 90 phút, chỉ làm hồi chậm | Sống đời cao bồi | — | Mạnh | — | Console, PC | **Sinh tồn nhẹ nhưng đậm chất nhập vai.** Xác nhận mốc 90 phút của mình. |
| **Valheim** | — | Không có thanh đói, ăn để có buff, 3 món | — | Co-op | — | — | PC | **Ăn là thưởng.** Lấy: mức buff "no căng". |
| **Minecraft** | — | Đói theo hành động; có Easy, Normal, Hard, Peaceful | — | — | — | — | Mọi nền tảng | **Công bằng nhờ trừ theo hành động, có độ khó.** Lấy: chế độ Nhẹ nhàng. |
| **Don't Starve Together** | — | Đói, Máu, Tỉnh táo | — | **Bạn bè cứu hồn ma** | — | — | PC, console | **Thất bại thành tương tác.** Lấy: ngất có người cứu. |
| **Stardew Valley / Animal Crossing NH** | — | Năng lượng là ngân sách mỗi ngày; ngất mất 10 % tiền, tối đa 1.000g | Đời thường | Ghé đảo bạn | Mùa, NPC có lịch, sự kiện tình cảm | Tối giản | Console, PC, điện thoại | **Thói quen hằng ngày theo lịch thật.** Lấy: NPC có giờ giấc, lễ hội theo âm lịch. |
| **Yakuza 0 / Sleeping Dogs** | — | — | — | — | **100 truyện phụ** ở phố có thật; thu tiếng người địa phương | — | Console, PC | **Phố nhỏ mà dày nội dung thật.** Lấy: "Chuyện phố Cảng". |
| **Genshin Impact** | — | — | — | Phiên bản 6 tuần | 4 việc ngày ≤ 30 phút; nghệ sĩ Kinh kịch thật | Bị chê nút nhỏ, sát nhau trên điện thoại | Chơi chéo nền tảng | **Văn hoá qua nghệ nhân thật.** Tránh: dàn nút dày. |
| **Habbo / Club Penguin** | — | — | Phòng người chơi thành quán, trường, nơi nhập vai | Club Penguin có **chat chỉ chọn câu soạn sẵn**; Habbo phải tắt chat năm 2012 | — | — | **Web** | **Không gian do người chơi làm chủ.** Bài học sống còn về an toàn trẻ em. |
| **Old School RuneScape** | — | — | — | Người chơi chọn "world"; khoảng 240–250 nghìn người cùng lúc (2024–2025, nguồn thứ cấp, **chưa có xác nhận của Jagex**) | Có nhiệm vụ | Đơn giản | Web, sau có app | **Tick máy chủ cố định 0,6 giây, nhiều world.** Lấy: "kênh" làm van an toàn. |
| **Krunker / slither.io** | — | — | — | Lan qua YouTuber | — | Vào ngay | **Web** | **Một link là chơi.** Krunker tích hợp k-ID để kiểm tuổi. |
| **Rocket League / BeamNG** | RL: arcade + Bullet, chỉnh rất kỹ. BeamNG: thân mềm 2.000 Hz | — | — | — | — | — | PC, console | **"Cảm giác" thắng "chính xác".** BeamNG là trần, không phải mẫu để chép. |
| **Trở Về Tuổi Thơ / Tiệm Tạp Hóa Thời Gian** | — | — | Đời thường Việt | — | Hoài niệm 8x/9x | Đơn giản | Điện thoại | **Ký ức chung của người Việt**, vào top 10 tải năm 2025. |
| **The Sims** (EA, từ 2000) | — | **Nhu cầu** đói, vệ sinh, vui, ngủ, xã hội…; tâm trạng ảnh hưởng hiệu quả làm việc | **Thang nghề** có cấp bậc, lương, giờ làm | Chia sẻ nhà và nhân vật | Người chơi tự kể | Chuẩn mực về hiển thị nhu cầu | PC, console | **Mẫu thương mại gốc của vòng "nhu cầu → tâm trạng → nghề"** mà Bloxburg chép lại. Lấy: thang nghề có cấp, tâm trạng ảnh hưởng hiệu quả, nhu cầu hiện bằng biểu tượng. |
| **Zepeto** (Naver Z) | — | — | Avatar, thời trang, phòng | Mạng xã hội avatar, chụp ảnh, phổ biến với teen châu Á | — | Điện thoại trước hết | App | **Đồ, ảnh và thể hiện bản thân là lõi chơi với teen.** Lấy: góc chụp ảnh, trang phục. Tránh: bán đồ bằng tiền thật cho học sinh. |
| **Toontown Online** (Disney, 2003–2013) | — | — | — | **SpeedChat** (menu câu soạn sẵn), **SpeedChat Plus** (gõ chữ qua bộ lọc, dưới 13 tuổi phải có phụ huynh bật), **True Friends** (mã chỉ đưa cho người quen ngoài đời) | Nhiệm vụ nhóm | Đơn giản | PC | **Tiền lệ kinh điển về chat an toàn cho trẻ.** Bài học: mã "chỉ người quen" vẫn bị trẻ lan cho người lạ (xếp đồ trang trí thành chữ, đánh vần bằng câu soạn sẵn). |
| **Death Stranding** (Kojima, 2019) | Hàng hoá có độ bền, ngã là hỏng hàng, cân bằng khi mang nặng | Thể lực, giày mòn | **Nghề giao hàng** là toàn bộ lối chơi, chấm theo hàng nguyên vẹn và đúng giờ | **Xã hội không đồng bộ:** thả "like", đặt biển báo, xây công trình dùng chung, không chat | Mạnh | — | Console, PC | **Mẫu tốt nhất cho Shipper.** Lấy: chấm hàng nguyên vẹn, "like" và biển báo để lại cho người sau (an toàn cho trẻ vì không cần chat). |

---

## 3. Phương án theo từng hệ thống

### 3.1 Vật lý

**Hiện trạng (đọc từ mã nhánh `dot3`):** `js/vehicles.js` là mô hình arcade tự viết, không dùng engine vật lý. Có đường cong ga và phanh, lực cản, lái theo mô hình xe đạp, trần gia tốc ngang 1,4 g, góc nghiêng tính *sau* khi cua, thuyền nhấp nhô theo hình sin. Máy chủ kiểm tốc độ (`move.js`). Người chơi không va chạm với nhau.

**Đối chiếu kế hoạch:**
- ✔ KHỚP: "Máy khách đi trước, máy chủ kiểm" (KE_HOACH quyết định 3) giống mô hình *network ownership* của Roblox và mô hình authority của Glenn Fiedler.
- ✔ KHỚP: "Không va chạm giữa người chơi" (quyết định 9). GTA Online có va chạm tự do và đó là nguồn phá đám, gian lận.
- ✖ MÂU THUẪN nhẹ: KE_HOACH §4 cho phép **máy khách tự báo va chạm** để trừ máu. Hiện có trần nên an toàn. Nhưng tài liệu Roblox khuyên không tin máy khách với bất cứ thứ gì có giá trị. Khi nghề giao hàng trả tiền theo "hàng nguyên vẹn" thì **máy chủ phải tự tính** (xem VL-E).
- ✚ BỔ SUNG: **giao thông NPC.** Dòng xe máy dày, len lỏi, bấm còi, dừng đèn đỏ là tín hiệu "đúng là phố Việt" mạnh nhất, mạnh hơn cả độ nghiêng xe của mình. Bảng phương án cũ bỏ sót (xem VL-F).
- ✚ BỔ SUNG: **thời tiết và bão.** Sản phẩm có kế hoạch mưa, bão, và GAMEDESIGN đã có sự kiện "Sau bão". Cần: đường ngập (xe chậm, có thể chết máy), gió đẩy xe máy và thuyền, mưa giảm độ bám (đã có trong VL-A), sự kiện bão có báo trước (xem VL-G).
- ✚ BỔ SUNG: **xe của người chơi khác phải trông mượt** khi có 1.000 người. Cần nội suy (vẽ trễ khoảng 100–150 ms giữa hai gói tin) và ngoại suy ngắn khi mất gói, kể cả độ nghiêng xe. Nếu không, mọi tinh chỉnh VL-A chỉ thấy được trên xe của chính mình (xem VL-H).

| | **VL-A. Tinh chỉnh cảm giác lái trên mô hình hiện có** ⭐ ĐỀ XUẤT | VL-B. Thêm Rapier cho vật lý tại máy | VL-C. Xe máy mô phỏng thật bằng Jolt | VL-D. Vật lý dùng chung có chọn lọc |
|---|---|---|---|---|
| **Trong game** | Xe máy **đánh lái nghịch**: nghiêng trước, cua sau. Chúi đầu khi phanh, ngóc khi ga. Mỗi bánh dò mặt đường để **nhún** qua vỉa, ổ gà, khe cầu. Rít lốp và vệt phanh khi cua gắt. **Mưa: độ bám giảm 25 %.** Tiếng máy xe số theo số. Camera giãn góc theo tốc độ, điện thoại Android rung khi xóc (**iPhone Safari không hỗ trợ rung**). Thuyền dùng 3–4 điểm nổi để chồm theo sóng. *(Đặt chân theo địa hình kiểu Overgrowth tách ra làm việc riêng, để sau: riêng phần này đã mất vài tuần.)* | Rapier lo nhân vật lên bậc, vỉa và trượt dốc. Ghế nhựa quán trà đá, cọc tiêu, thùng rác **đổ được, chỉ trên máy mình**, 30 giây sau tự dựng lại. **Ngã xe** có ragdoll 1,5 giây kiểu hài, có mũ bảo hiểm, không máu, rồi đứng dậy. | Xe hai bánh động lực học thật, có lò xo nghiêng. Có thể tắt hỗ trợ để xe đổ. Dùng cho bài "Thử thách tay lái" trong thi bằng A1. | Một số vật **dùng chung** ở công viên, quảng trường: quả cầu đá, quả bóng, thuyền chèo đôi ở Tam Bạc. Người chạm sau cùng giữ quyền, chỉ trong một ô AOI tối đa khoảng 20 người. Xe người chơi chạm nhau chỉ **đẩy nhẹ** hoặc đi xuyên qua. |
| **Tham chiếu** | Very Very Valet, Rocket League, *Game Feel* (Swink), Overgrowth (GDC 2014), vật lý đánh lái nghịch (arXiv 1611.03857) | Rapier 0.19.3 (11/2025), bộ điều khiển nhân vật; Euphoria (GTA IV) | Jolt `MotorcycleController` (engine dùng trong Horizon Forbidden West) | Fiedler (mô hình authority, VR mẫu cho Oculus); Roblox |
| **Ưu** | Lợi cảm giác lớn nhất cho mỗi đồng công. **Không tăng dung lượng tải.** Không đổi giao thức. Chạy được mọi TIER. Dạy lái xe văn minh vì phải phanh trước khi cua. | Đi bộ mượt hơn, phố "sống" hơn, có khoảnh khắc vui đáng quay | Cảm giác lái thật nhất | Gắn kết cộng đồng, an toàn cho trẻ vì không húc nhau được |
| **Nhược** | Cần thử nhiều trên điện thoại. Phải thiết kế đường cong lái cho màn cảm ứng. | Phải tải thêm gói WASM (cỡ MB, **phải đo gzip trước khi chốt**). Cần vòng lặp bước thời gian cố định. Hàng nghìn khối va chạm toà nhà. | Chỉnh xe máy rất khó, càng khó trên màn cảm ứng. Đa số người chơi điện thoại thích arcade. | Cần luật chống phá: hồi chiêu giành quyền, vật tự về chỗ khi bị phá |
| **Công sức** | **4–6 tuần** cho cả gói (nghiêng, chúi, nhún từng bánh, mưa, âm thanh theo số, camera: 3–4 tuần; thuyền nhiều điểm nổi: khoảng 1 tuần; rung: vài ngày). Đặt chân kiểu Overgrowth: thêm 3–4 tuần, để sau. | 3–5 tuần | 4–8 tuần | 2–4 tuần, làm sau A hoặc B |
| **Rủi ro** | Thấp | Trung bình | Cao so với công bỏ ra | Trung bình |
| **Hợp ràng buộc** | Rất hợp | Hợp với TIER ≥ 2, TIER 1 giữ đường cũ | Chỉ hợp làm tuỳ chọn trên PC | Hợp, nhờ giới hạn AOI |

**Kèm theo (bắt buộc, nhỏ): VL-E "nhân chứng" phía máy chủ.** Máy chủ tự tính va chạm và hư hại hàng từ các vị trí đã được chấp nhận (10 Hz, lưới đường và footprint đã có), bỏ qua mọi số hư hại do máy khách báo. Công sức khoảng 1 tuần. **Phải xong trước khi nghề giao hàng trả tiền theo "hàng nguyên vẹn"** (ví dụ nhiệm vụ "Mâm cỗ cưới").

**Kèm theo (nên làm, xếp lịch riêng):**
- **VL-F. Giao thông NPC kiểu phố Việt.** Mật độ xe máy cao ở giờ cao điểm, xe len lỏi theo làn mềm, dừng đèn đỏ, còi ngắn, NPC tránh người chơi chứ không húc. Chạy hoàn toàn ở máy khách, mỗi máy tự sinh (không đồng bộ qua mạng), số lượng theo `TIER`. Tham chiếu: hệ giao thông của GTA và Cities: Skylines (mô hình làn và nút giao), video thực tế phố Hải Phòng. Công sức 3–5 tuần. Rủi ro: hiệu năng trên điện thoại, nên dùng vẽ chung một lượt như xe hiện có.
- **VL-G. Thời tiết và bão.** Mưa giảm bám (đã có trong VL-A); đường ngập theo bản đồ độ cao có sẵn (xe chậm, nước bắn); gió ngang đẩy nhẹ xe máy trên cầu và thuyền trên sông Cấm; sự kiện bão có báo trước 1 ngày trong game, sau đó nối vào sự kiện "Sau bão" đã có. Máy chủ quyết thời tiết, máy khách chỉ vẽ. Công sức 3–4 tuần. Hình ảnh mưa/ngập thuộc tuyến đồ hoạ, **không giảm chất lượng theo TIER**.
- **VL-H. Xe người chơi khác mượt.** Bộ đệm nội suy khoảng 100–150 ms, ngoại suy tối đa khoảng 250 ms khi mất gói, nội suy cả góc nghiêng và góc lái, xe ở xa (ngoài 40 người gần nhất) cập nhật thưa hơn. Tham chiếu: Glenn Fiedler (*Snapshot Interpolation*), Valve (*Source Multiplayer Networking*). Công sức 1–2 tuần, **nên làm cùng Giai đoạn 2 "1.000 người"** của KE_HOACH.

**Vì sao đề xuất VL-A:** đây là chỗ các game thành công thật sự thắng: cảm giác và độ chau chuốt. Rẻ, không thêm tải, không đụng máy chủ. Thứ tự gợi ý: **A ngay** (sau khi Đợt 3 gộp xong `vehicles.js`, theo KE_HOACH §5) → **E cùng nghề** → **B** khi cần đạo cụ đường phố và đi bộ tốt hơn → **D** cùng sự kiện cộng đồng → **C** chỉ khi người chơi thử đòi hỏi.

---

### 3.2 Sinh tồn

**Đối chiếu kế hoạch (GAMEDESIGN §1):**
- ✔ KHỚP: bỏ mặc khoảng 90–95 phút mới ngất (khớp lõi chỉ số của RDR2).
- ✔ KHỚP: chỉ số đóng băng khi thoát game, có Điểm nghỉ ngơi (đúng mẫu "thưởng thay phạt" của WoW).
- ✔ KHỚP: bản đầu chỉ bật 4 chỉ số (Bloxburg cũng chỉ có 4).
- ✔ KHỚP: điện thoại hiện một vòng tổng, chạm để xem (giống moodle của Project Zomboid).
- ✚ BỔ SUNG: ngưỡng hiện tại **chủ yếu là phạt**, nên thêm mức **thưởng khi no**.
- ✚ BỔ SUNG: hệ số theo hoạt động đã có. Nên dồn tỷ trọng sang hành động nhiều hơn (kiểu Minecraft).
- ✚ BỔ SUNG: **chưa có chế độ độ khó**. Đây là chỗ thiếu cho trẻ nhỏ.
- ✚ BỔ SUNG: ngất thì tỉnh lại **một mình**, thiếu lớp xã hội.
- ✚ BỔ SUNG: đã có mục tiêu "cung tiền tăng ≤ 5 %/ngày". Nên thêm bảng đo từng nguồn sinh tiền và từng chỗ tiêu tiền.
- ✖ MÂU THUẪN (giờ chơi): nếu người dưới 18 tuổi chỉ chơi 60 phút/ngày trong game này (§3.7), thì mốc ngất khoảng 90 phút **không bao giờ tới trong một ngày** với nhóm này, còn chế độ *Khắc nghiệt* (từ 16 tuổi) gần như vô nghĩa. Nhịp sinh tồn của người dưới 18 cần tính theo phiên 60 phút: một bữa ăn và một lần uống là đủ, không đặt mốc nào cần quá 45 phút liên tục.

| | **SS-1. "Thưởng nhiều hơn phạt" + 3 chế độ sống + đo kinh tế** ⭐ ĐỀ XUẤT | SS-2. Ăn uống chỉ để có buff (kiểu Valheim) | SS-3. Giữ nguyên GAMEDESIGN như đã viết |
|---|---|---|---|
| **Trong game** | **Mức "No căng"** (No ≥ 80, Nước ≥ 80): Thể lực tối đa +10 %, tự hồi Sức khỏe, tiền boa +5 %. Đứng chơi hay trò chuyện thì ít đói, làm việc nặng thì đói nhanh. **3 chế độ:** *Nhẹ nhàng* (mặc định cho khách và người dưới 13 tuổi: không ngất, Sức khỏe có sàn); *Đời thường* (mặc định); *Khắc nghiệt* (từ 16 tuổi: giảm nhanh ×1,5, có danh hiệu). Mọi người vẫn chung một thành phố, **tiền kiếm như nhau** ở mọi chế độ. **Đo kinh tế:** bảng hằng ngày theo từng nguồn sinh tiền và từng chỗ tiêu tiền, cảnh báo khi thâm hụt hoặc thặng dư bất thường. Sau đó thêm **"Ngất có người cứu"**: ngồi bệt 60 giây, người gần đó đưa nước hoặc chở tới trạm y tế, người cứu được cộng uy tín, miễn phí viện. | Không có thanh đói gây hại. Món Hải Phòng (bánh đa cua, bánh mì cay, nem cua bể) cho buff có thời hạn, mang tối đa 3 buff. Bụng rỗng thì chỉ có chỉ số nền. | Làm đúng như bản 14/10: 4 chỉ số, các ngưỡng phạt, ngất thì tỉnh ở trạm y tế, không có chế độ. |
| **Tham chiếu** | The Sims (nhu cầu → tâm trạng → hiệu quả làm việc), RDR2, WoW (thưởng nghỉ), Valheim (buff), Minecraft (đói theo hành động, độ khó), Subnautica (chế độ Freedom), Don't Starve Together và EMS của GTA RP (cứu người), Raph Koster (đo kinh tế SWG) | Valheim, Sky (không có sinh tồn) | Bloxburg, RDR2 |
| **Ưu** | Giữ chữ "sinh tồn" mà bớt nhàm. An toàn cho trẻ. Có số liệu để chỉnh `balance.json`. Ngất thành dịp giúp nhau. | Đơn giản nhất, hợp chơi nhanh trên điện thoại | Không tốn thêm công thiết kế |
| **Nhược** | Thêm cờ theo tài khoản, màn chọn chế độ và một trang quản trị. Người chơi có thể "trốn" sang chế độ dễ, nên thưởng danh hiệu phải gắn chế độ. | **Mất cảm giác "sinh tồn"** mà anh muốn | Thiên về phạt hơn thưởng; có nguy cơ thành "thanh nhàm chán" (bài học Kenshi 2016). Không có chế độ cho trẻ nhỏ. |
| **Công sức** | Thưởng no: vài ngày (chỉnh `balance.json`). **3 chế độ: 2–3 tuần** (máy chủ lưu chế độ theo tài khoản, chế độ Nhẹ nhàng không ngất và có sàn Sức khỏe, gắn mặc định theo nhóm tuổi, màn chọn chế độ). Đo kinh tế: 1–2 tuần. Ngất có người cứu: 2–3 tuần. **Tổng khoảng 6–9 tuần.** | 1–2 tuần | 0 |
| **Rủi ro** | Thấp. Có thể bị cố tình ngất để cày thưởng cứu người, xử lý bằng trần thưởng theo từng cặp người mỗi ngày (đã có ở §2.5). | Người chơi thích sinh tồn thấy hụt | Người chơi bỏ vì việc vặt |
| **Hợp ràng buộc** | Rất hợp | Hợp, nên dùng **làm chế độ Nhẹ nhàng** trong SS-1 | Tạm hợp |

**Kèm theo khi làm UI điện thoại:** hộp cơm hoặc chai nước mang theo (tối đa 2 suất, phải mua ở quán thật, tự dùng khi chỉ số dưới 15), moodle chỉ hiện khi có vấn đề, chạm vào để thấy "vì sao" và "quán gần nhất". **Không phạt khi vắng mặt.**

**Vì sao đề xuất SS-1:** rẻ, đã được các game lớn kiểm chứng, giữ đúng tầm nhìn "sinh tồn đời thường" của anh, và có đường an toàn cho trẻ nhỏ.

---

### 3.3 Nhập vai, nghề và kinh tế

**Đối chiếu kế hoạch:**
- ✔ KHỚP: bản đầu chỉ làm 2 nghề Shipper và Xe ôm (KE_HOACH giai đoạn 3). Bloxburg và Black Russia cho thấy lương theo nghề là cần gạt chính của kinh tế.
- ✔ KHỚP: không PvP, không cảnh sát, không tội phạm (GAMEDESIGN §4.6). NoPixel V bắt buộc từ 18 tuổi trở lên. Second Life phải đóng lưới dành cho tuổi teen.
- ✔ KHỚP: đơn hàng sinh riêng cho từng người nên 1.000 người không giành nhau.
- ✚ BỔ SUNG: **chưa có lớp nhập vai tự do** kiểu Brookhaven (trang phục nghề, đạo cụ, biểu cảm), trong khi đây là thứ hút trẻ em mạnh nhất.
- ✖ MÂU THUẪN (pháp lý): GAMEDESIGN §2.8 cho phép **người chơi bán hàng cho nhau** (hàng rong, sạp chợ đêm, cửa sổ trao đổi giữa bạn bè). **Điều 57 Nghị định 147** cấm người chơi mua bán vật phẩm ảo, đơn vị ảo, điểm thưởng với nhau. Trong thử kín, phi thương mại thì rủi ro thấp. **Trước khi mở công khai phải hỏi luật sư.** Cho tới lúc đó nên thiết kế sao cho người chơi chỉ *bán cho NPC* hoặc *tặng*, còn mua bán giữa người chơi là cờ bật/tắt được. Lưu ý: Nghị định không có miễn trừ cho thử kín, nên "rủi ro thấp" ở đây là đánh giá thực tế, không phải được phép. **Việc này cần anh quyết riêng** (câu hỏi riêng trong menu).
- ✚ BỔ SUNG: **chi phí xe máy đời thường** mà người Việt chờ đợi: đổ xăng, vá săm và sửa xe, **gửi xe** có vé, đội mũ bảo hiểm (không đội thì NPC nhắc, nghề trừ điểm văn minh). Đây là chỗ tiêu tiền tự nhiên (cân bằng kinh tế) và là móc nhập vai cho Shipper, Xe ôm, và cho nghề phụ "trông xe", "sửa xe" sau này.
- ✚ BỔ SUNG: **mục tiêu dài hạn.** Bloxburg và The Sims giữ người lớn bằng nhà. Kế hoạch đẩy nhà ở sang "để sau" mà chưa có phương án. Đề xuất bản rẻ: phòng trọ thuê theo tuần trong game (instance, **không đặt ở địa chỉ nhà dân có thật**, chỉ ở toà nhà hư cấu hoặc khu ký túc), rồi mới tới ki-ốt.
- ✚ BỔ SUNG: **Death Stranding** là mẫu tốt hơn GTA RP cho nghề Shipper: hàng có độ bền, chấm theo hàng nguyên vẹn và đúng giờ, người giao trước để lại biển báo và "like" cho người sau (tương tác xã hội không cần chat, an toàn cho trẻ).

| | **NV-1. Nhập vai tự do + kinh tế hẹp 2 nghề** ⭐ ĐỀ XUẤT | NV-2. Chỉ nhập vai tự do (kiểu Brookhaven) | NV-3. Kinh tế đủ 6 nghề ngay |
|---|---|---|---|
| **Trong game** | **Lớp 1 (miễn phí, làm ngay):** tủ trang phục nghề (áo shipper, áo cứu hộ, nón lá bán hàng, đồng phục học sinh), đạo cụ cầm tay, 20–30 biểu cảm, thẻ "Đang nhập vai: …". Không ảnh hưởng tiền, không có quyền hạn. **Lớp 2:** Shipper và Xe ôm trả tiền theo từng việc, **có thang cấp nghề** (kiểu The Sims). No, Tinh thần, Sạch sẽ chỉnh tiền boa ±10–20 %. Chi phí xe: xăng, sửa xe, gửi xe. Mục tiêu dài hạn là xe, mỹ phẩm, rồi phòng trọ. **Lớp 3 (thử với 10–20 người được mời):** "Tình nguyện viên phường", gồm cứu hộ (đỡ người ngất), dẫn tân thủ, điều phối sự kiện. Chủ dự án duyệt, **không có quyền phạt ai**. **Để sau:** phòng trọ hay ki-ốt riêng (instance). | Chỉ có trang phục, đạo cụ, nhà và xe miễn phí. Không có tiền, không có nghề. | Bật cả Shipper, Xe ôm, Hàng rong, Cảng, Ngư dân, Hướng dẫn viên cùng một lúc. |
| **Tham chiếu** | Brookhaven (lớp 1), The Sims, Bloxburg, Black Russia và Death Stranding (lớp 2), vai có cổng duyệt của FiveM chỉnh lại cho trẻ em (lớp 3), Habbo và Bloxburg (phòng riêng) | Brookhaven | FiveM, Black Russia |
| **Ưu** | Trẻ em có ngay thứ để chơi. Người lớn có mục tiêu. Phạm vi vừa sức một người. | Rẻ, an toàn, hút trẻ nhỏ | Thế giới đầy đủ ngay |
| **Nhược** | Ba lớp cần UI rõ ràng. Tốn công nhất trong các đề xuất. Lớp 3 cần người lớn tin được, và anh phải duyệt từng người. | Mất "đời sống có nghề" mà anh muốn. Người lớn chán nhanh. | **Quá sức đội nhỏ.** Life by You (Paradox) bị hoãn rồi huỷ (6/2024) vì ôm quá rộng. Khó cân bằng. |
| **Công sức** | Lớp 1: 2–4 tuần. Lớp 2: 6–10 tuần (đã có trong KE_HOACH giai đoạn 3). Lớp 3: 3–5 tuần. **Tổng 11–19 tuần**, chia 3 đợt. | 2–4 tuần | 4–6 tháng |
| **Rủi ro** | Người chơi mặc đồ "công an" để bắt nạt. Xử lý: không có trang phục công an, và trang phục không kèm quyền hạn. | Thấp | Cao |
| **Hợp ràng buộc** | Rất hợp | Hợp nhưng lệch tầm nhìn | Không hợp lúc này |

**Vì sao đề xuất NV-1:** cả hai mô hình nhập vai đều thành công, và gộp lại thì phục vụ được cả trẻ em lẫn người lớn. Phần tốn công nhất (kinh tế) được giữ hẹp, đúng như kế hoạch đã chốt.

---

### 3.4 Cộng đồng và sự kiện

**Hiện trạng:** máy chủ đã có chat gần, lọc từ tiếng Việt, khoá chat ngầm (shadow-mute), thang phạt 30 ngày, báo cáo, chặn, lọc biệt danh, trang quản trị. Phần "kiểm duyệt cơ bản" đã xong.

**Đối chiếu kế hoạch:**
- ✖ MÂU THUẪN: KE_HOACH quyết định 10 (anh chốt ngày 14/10) ghi **chat gõ tự do trong 40 m**, kiểm soát chặt. Nhưng chính GAMEDESIGN §4.7/§4.8 và rủi ro số 8 của KE_HOACH đã giới hạn: **người lớn được mời gõ tự do, còn khách và người dưới 16 tuổi chỉ dùng chat nhanh**. Tức là tài liệu đã có sẵn một bản trung gian (CĐ-4 bên dưới). Bằng chứng ngành (Habbo 2012, FTC phạt Epic, Roblox 1/2026, Sky, Toontown) đều cho thấy **chat tự do giữa người lạ và trẻ em, chỉ dựa vào kiểm duyệt sau, là rủi ro sống còn**, nhất là khi chỉ có một người vận hành.
- ✔ KHỚP: không có chat toàn máy chủ; có Quỹ thành phố; có lịch sự kiện mùa (GAMEDESIGN §3.8). Play Together và Fortnite xác nhận hướng này.
- ✚ BỔ SUNG: cần **nhịp sự kiện hằng tuần** (không chỉ hằng năm) để tránh cảnh "thành phố trống". Cần **lặp 2 suất mỗi sự kiện**. Cần **link chia sẻ vào đúng vị trí**.
- ✖ MÂU THUẪN (giờ chơi): sự kiện 1–2 giờ trong khi người dưới 18 tuổi chỉ có 60 phút/ngày trong game này. Mỗi sự kiện cần **phần lõi 30–45 phút** trọn vẹn, phần còn lại là tuỳ chọn.
- ✚ BỔ SUNG (**rủi ro riêng của thành phố thật**): game là bản sao 1:1 của Hải Phòng, trẻ em chơi cùng người lạ, và link "gặp tôi ở Chợ Sắt" là tính năng lan truyền chính. Ghép lại thì **hẹn trong game rất dễ thành hẹn ngoài đời**, và trò chuyện dễ bị kéo sang Zalo/điện thoại. Cần: (1) tài khoản dưới 16 tuổi **không tạo được link vị trí chính xác** (chỉ link tới khu công cộng chung, hoặc link không kèm toạ độ); (2) bộ lọc chat và biệt danh chặn **địa chỉ nhà, tên trường, số điện thoại, tên Zalo/Facebook/TikTok**, kể cả viết không dấu, viết tách chữ, teencode; (3) **không đặt nhà của người chơi ở địa chỉ nhà dân có thật**; (4) câu soạn sẵn không có câu hỏi "nhà bạn ở đâu", "bạn học trường nào".
- ✚ BỔ SUNG (**sức kiểm duyệt**): một người vận hành cho 1.000 người cùng lúc là không đủ nếu chữ tự do mở rộng. Ước lượng thô: 1.000 người × khoảng 1 tin/phút × 1 % bị báo cáo ≈ 600 báo cáo/giờ cao điểm, vượt sức một người. Cần: **tự động leo thang** (N báo cáo độc lập trong 10 phút → tự khoá chat ngầm, chờ người xem); bộ lọc học từ teencode và chữ không dấu; **nhật ký giữ làm bằng chứng** có thời hạn rõ (dữ liệu cá nhân, xem §3.7); **người kiểm duyệt tình nguyện là người lớn, anh duyệt từng người**, có quyền tạm khoá chat 1 giờ (không có quyền phạt nặng). Chữ tự do chỉ mở thêm khi số báo cáo chờ xử lý nằm dưới ngưỡng.
- ✚ BỔ SUNG (**pháp lý**): "mã phụ huynh" để mở chat cho trẻ dưới 13 tuổi **là quy trình xin đồng ý của cha mẹ theo luật dữ liệu cá nhân** (Nghị định 13/2023/NĐ-CP, Luật 91/2025/QH15), không phải một việc giao diện 2–3 tuần. Bài học Toontown: mã "chỉ đưa người quen" vẫn bị lan cho người lạ. Đề xuất: **chưa làm mã phụ huynh trong thử kín**; dưới 13 tuổi chỉ dùng câu soạn sẵn cho tới khi có luật sư.

| | **CĐ-1. Thang tin cậy kiểu Sky + lịch hội Hải Phòng + link chia sẻ an toàn** ⭐ ĐỀ XUẤT | CĐ-4. Đúng như GAMEDESIGN §4.7: người lớn được mời gõ tự do, khách và dưới 16 dùng chat nhanh | CĐ-2. Chat tự do 40 m cho mọi tài khoản, kể cả khách và trẻ em | CĐ-3. Chỉ chat câu soạn sẵn cho tất cả |
|---|---|---|---|---|
| **Trong game** | **Thang tin cậy:** người mới có bánh xe khoảng 40 câu tiếng Việt soạn sẵn ("Chào bạn!", "Đi cùng không?", "Quán này ngon") và cử chỉ (vẫy, cúi chào, **nắm tay dẫn đường**). **Chữ tự do mở sau N phút chơi** nếu không bị phạt và người đó từ 16 tuổi. **Kết bạn bằng cách mời một cốc trà đá.** Tin riêng chỉ giữa bạn bè. Dưới 13 tuổi chỉ câu soạn sẵn. **"Ghế đá trò chuyện"** ở vườn hoa và quán nước: ai ngồi cùng bàn (đã đủ mức tin cậy) thì gõ chữ được. Có **công tắc tắt chat toàn máy chủ**. **Sự kiện:** chợ đêm tối thứ Bảy; lễ hội thật (Hoa Phượng Đỏ, Trung thu, Tết, đua thuyền); lõi 30–45 phút, chiếu **2 suất 19:30 và 21:00**. **Chia sẻ:** chụp ảnh hoặc quay 15 giây, tạo thẻ có link `#at=<toạ độ>` (dưới 16 tuổi chỉ link khu công cộng, không toạ độ chính xác); bộ lọc chặn địa chỉ, trường, số điện thoại, tên mạng xã hội. | Giữ cách chia hiện có trong tài liệu: người lớn được mời (anh gửi mã mời) gõ tự do trong 40 m; khách và dưới 16 dùng bánh xe câu soạn sẵn. Thêm bộ lọc địa chỉ/trường/số điện thoại và tự động leo thang báo cáo. Sự kiện và link chia sẻ có thể làm thêm như CĐ-1. | Mọi người gõ tự do trong 40 m, có lọc, báo cáo, khoá chat ngầm như hiện có. | Không ai gõ chữ tự do, chỉ có câu soạn sẵn và cử chỉ. |
| **Tham chiếu** | Sky (GDC 2020), VRChat Trust Rank, Roblox nhóm tuổi (2026), Club Penguin, Toontown (SpeedChat), Death Stranding (tương tác không cần chat), Fortnite Astronomical, Play Together VNG | GAMEDESIGN §4.7/§4.8, KE_HOACH rủi ro số 8 | Cách hiểu rộng nhất của quyết định 14/10 | Club Penguin Ultimate Safe Chat, Toontown SpeedChat |
| **Ưu** | Giảm tải kiểm duyệt cho một người. An toàn cho trẻ. Tận dụng module chat có sẵn. Gom người về một chỗ vào giờ hẹn. Lan truyền đúng kênh người Việt dùng. | Đã có trong tài liệu, ít việc mới nhất. Người lớn được mời thoải mái ngay. | Thoải mái nhất | An toàn tuyệt đối, không phải kiểm duyệt |
| **Nhược** | **Người mới thấy bị giới hạn lúc đầu**, có thể bỏ trước khi mở chữ. Phải chỉnh N phút và ngưỡng cho khéo. Tốn công nhất trong 4 phương án. | Người lớn được mời vẫn có thể là người xấu (chỉ cần một mã mời lọt ra). Không có đường cho khách đáng tin lên dần. | **Rủi ro kiểu Habbo** khi có trẻ em và khi số người vượt sức kiểm duyệt của một người. Ngược với luật hiện nay. | Người lớn chán. Mất chất "cộng đồng". |
| **Công sức** | 3 khối: thang tin cậy 2–3 tuần, khung sự kiện 2–3 tuần (mỗi sự kiện thêm 3–5 ngày), link chia sẻ an toàn 1–2 tuần. **Tổng 5–8 tuần**, chưa tính mã phụ huynh (để sau, cần luật sư). | 1–2 tuần (bộ lọc, leo thang); sự kiện và link tính riêng | 0 | 1 tuần |
| **Rủi ro** | Thấp | Trung bình | Cao về an toàn và pháp lý | Thấp |
| **Hợp ràng buộc** | Rất hợp | Hợp, nếu mã mời được giữ chặt | Chỉ hợp khi mọi người chơi đều là người lớn được mời | Hợp nhưng lệch tầm nhìn |

**Lịch lễ hội cần anh xác nhận** (câu hỏi riêng trong menu). **Để sau:** nhóm bền ("Hội") có trụ sở trang trí bằng đồ có sẵn trong kho (4–6 tuần). **Không làm lúc này:** chat thoại, nội dung do người chơi tự lập trình kiểu Roblox/UEFN, gacha.

**Vì sao đề xuất CĐ-1:** đây là cách các game có trẻ em chơi đang làm năm 2026. Nó giữ được ý của anh (chat tự do cho người đáng tin) mà không đặt cả dự án vào rủi ro. Nếu anh muốn ít việc hơn, **CĐ-4 là bước đầu hợp lý** và có thể nâng lên CĐ-1 sau.

---

### 3.5 Cốt truyện và nhiệm vụ Hải Phòng

**Hiện trạng:** `js/quests.js` có 3 nhiệm vụ lưu ở máy khách. GAMEDESIGN §3 đã có bộ máy nhiệm vụ JSON, các pha (thế giới, nhóm, cá nhân), cảnh "Ký ức", 2 tuyến truyện, 20 nhiệm vụ phụ, 3 việc ngày, lịch mùa, co-op. Kịch bản 1946–1955 gắn nhãn THẬT / HƯ CẤU / CẦN KIỂM CHỨNG.

**Đối chiếu kế hoạch:**
- ✔ KHỚP: khung đã có là đúng. Cách kể phi bạo lực ("Ký ức") đúng hướng: game 7554 (2011) chọn bắn súng và đó là khuôn mình tránh. Nhãn kiểm chứng chặn phát hành là đúng.
- ✔ KHỚP: chuỗi đăng nhập chỉ giảm 1 bậc, không về 0.
- ✚ BỔ SUNG: 20 nhiệm vụ phụ nên được **viết lại có "móc"** (twist, chút ấm áp hay hài hước), kích hoạt khi **đi ngang qua** chứ không qua bảng nhiệm vụ.
- ✚ BỔ SUNG: việc ngày nên **linh hoạt cách hoàn thành** (bài học Genshin 4.1).
- ✚ BỔ SUNG: chế độ lịch sử nên có **chế độ lớp học** cho giáo viên. Nghiên cứu của Đại học Montréal về Discovery Tour (Assassin's Creed Origins): nhóm học sinh chỉ tự chơi tour có điểm kiểm tra **tăng từ 22 % lên 44 %** (44 % là điểm sau, không phải mức tăng). Con số cho nhóm có giáo viên dẫn **chưa kiểm được** nên không trích.
- ✖ MÂU THUẪN nhỏ: KE_HOACH giai đoạn 5 xếp "cảnh Ký ức đổi giao diện thời kỳ" vào nhóm *để sau hoặc bỏ* vì tốn công. Nghiên cứu cho thấy chế độ lịch sử có giá trị cao (giáo dục, được chính quyền ghi nhận như Ghost of Tsushima ở Tsushima năm 2021). Có thể làm bản rẻ: **ẩn bớt vật thể sau năm 1955** (toà nhà mới, biển hiệu, xe đời mới) thay vì vẽ lại. Bản rẻ này được đưa thành phương án CT-2a để anh duyệt.
- ✚ BỔ SUNG (**pháp lý, không chỉ dư luận**): xin giấy phép G1 theo Nghị định 147 có khâu **duyệt nội dung**, và nội dung game bị cấm xuyên tạc lịch sử. Chương 1946–1955 (sự kiện Hải Phòng 11/1946, pháo kích của Pháp) là đề tài nhạy cảm chính trị. Mọi cảnh lịch sử phải qua người duyệt sử (lý tưởng là Bảo tàng Hải Phòng) **trước khi** nộp hồ sơ G1, và nên tránh chương 1946 trong bản thử kín cho tới khi có người duyệt.
- ✖ MÂU THUẪN (giờ chơi): truyện 5–10 phút và việc ngày ≤ 20–30 phút vừa với giới hạn 60 phút/ngày của người dưới 18. Nhưng tổng "việc ngày + một truyện + một sự kiện" sẽ vượt 60 phút, nên việc ngày phải làm được trong một phần nhỏ của phiên.
- Lưu ý dữ kiện: chuyện Lê Chân lập trang An Biên **là truyền thống**, phải ghi "theo truyền thống / sử sách địa phương". Số dân thường thiệt mạng năm 1946 chỉ được nêu dạng **ước tính khoảng 2.000–6.000**. Ngày thành lập thành phố 19/7/1888 đã kiểm.

| | **CT-1. "Chuyện phố Cảng" + việc ngày linh hoạt theo lịch thật** ⭐ ĐỀ XUẤT | CT-2. Ưu tiên tuyến lịch sử "Ký ức thành phố" | CT-3. Ít truyện, nhập vai tự do là chính | CT-4. Truyện cộng đồng trước |
|---|---|---|---|---|
| **Trong game** | **30 truyện ngắn** (sau đó 60–100), mỗi truyện 5–10 phút, **gắn một chỗ thật** (cây đa trăm tuổi, trụ cứu hoả đỏ, giàn hoa Tam Bạc, chợ Sắt). NPC gọi khi mình đi ngang. Mỗi truyện có một twist hoặc điểm chạm cảm xúc, nói giọng Hải Phòng. Ví dụ: bác xích lô cãi nhau với mình xem quán bánh đa cua nào ngon nhất. **Việc ngày:** 3–4 việc, tổng ≤ 20–30 phút, làm bằng nhiều cách khác nhau. NPC có **giờ giấc** (quán bánh đa cua mở lúc sáng sớm). Lễ hội theo **âm lịch thật**. | Chế độ phi chiến đấu tại địa danh: Lê Chân → Bạch Đằng → thành phố 1888 và cảng → 1946–1955. Mỗi điểm dừng có thẻ tư liệu kèm nguồn. **Chế độ "Lớp học":** giáo viên dẫn tối đa 30 học sinh, chat chỉ trong lớp, có phiếu bài tập. Xin **Bảo tàng Hải Phòng** duyệt hoặc hợp tác. Ra mắt dịp 13/5 hoặc 2/9. *(Bản rẻ CT-2a: chỉ ẩn vật thể sau 1955 và thêm thẻ tư liệu, không vẽ lại cảnh.)* | Nhà, xe, đạo cụ, chỗ chụp ảnh. Không cần mục tiêu. Nhiệm vụ chỉ để hướng dẫn người mới. | Sự kiện chung để lại **dấu vết thấy được** (mái nhà sửa sau bão, cây trồng mang tên phường). "Bảng tin phường" chỉ đăng theo mẫu câu. |
| **Tham chiếu** | Yakuza 0 (100 truyện phụ), Witcher 3 và Cyberpunk (CD Projekt, GDC 2023), Sleeping Dogs, Shenmue, Stardew, Animal Crossing, Genshin (4 việc/ngày, bản 4.1) | Assassin's Creed Discovery Tour (nghiên cứu Đại học Montréal), Ghost of Tsushima, Genshin (nghệ sĩ Kinh kịch thật) | Brookhaven (37,2 tỷ lượt vào, Guinness 9/2023) | CD Projekt ("hậu quả thấy được"), Ingress / Pokémon GO (bài học bị lạm dụng) |
| **Ưu** | Nội dung là thứ phân biệt mình với game khác. Từng truyện nhỏ nên làm vừa sức. Giữ người chơi quay lại mỗi ngày mà không cần phiên dài. | Giá trị giáo dục và uy tín cao, là chiến dịch truyền thông tốt nhất | Rẻ nhất, hút trẻ nhỏ | Hợp với 1.000 người, an toàn |
| **Nhược** | Viết và duyệt liên tục. Phải có người đọc duyệt giọng Hải Phòng và dữ kiện. | **Bị chặn bởi khâu kiểm chứng sử liệu và duyệt nội dung khi xin G1**, không phải bởi mã. Rủi ro dư luận và pháp lý nếu sai. | Người lớn thiếu ý nghĩa, lệch trụ cột "chơi mà học" | Cần bảng lưu trạng thái thế giới. Hiệu quả kém khi ít người. |
| **Công sức** | Bộ máy nhiệm vụ 3–4 tuần (dùng chung cho mọi phương án). Mỗi truyện 1–2 ngày (AI viết nháp, người duyệt), tổng 6–10 tuần cho 30 truyện, làm xen kẽ. Việc ngày 2–3 tuần. **Tổng 11–17 tuần**, trải qua nhiều đợt. | Khung 3–4 tuần, mỗi chương 2–4 tuần. Bản rẻ CT-2a (ẩn vật thể sau 1955): khoảng 2–3 tuần. | 4–6 tuần (trùng NV-1) | 3–5 tuần |
| **Rủi ro** | Thấp. Bộ kiểm tra sẽ chặn dữ kiện chưa kiểm chứng. | Trung bình | Thấp | Trung bình |
| **Hợp ràng buộc** | Rất hợp | Rất hợp nếu có người duyệt sử | Hợp | Hợp khi đã đông người |

**Vì sao đề xuất CT-1:** đây là động cơ giữ chân chính của một game web miễn phí, làm vừa sức một người. Nên làm **CT-2 thành bản ra mắt mang tính văn hoá** (13/5 hoặc 2/9) khi đã có người duyệt sử. **CT-4** làm khi bản thử kín đã có vài trăm người cùng lúc.

---

### 3.6 UI/UX từ PC tới điện thoại

**Hiện trạng (đọc repo 21/10):** joystick **cố định** cùng nút A và nút nhảy. `manifest.json` chỉ có **icon SVG emoji**. **Chưa có `viewport-fit=cover` và safe-area** (đã kiểm `index.html` dòng 5). Chưa gọi fullscreen. Dùng font hệ thống. Đã có `js/i18n.js`.

**Số liệu chính:**
- Ở Việt Nam, lưu lượng web trên di động là **Android khoảng 60 %, iOS khoảng 40 %** (StatCounter 6–7/2026).
- iPhone Safari **không có fullscreen cho phần tử và không khoá được chiều xoay**.
- Vùng chạm tối thiểu: Apple 44 pt, Material 48 dp.
- Tỷ lệ người chơi quay lại ngày hôm sau (D1): trung vị khoảng 22 %, nhóm 25 % tốt nhất khoảng 30 % (báo cáo benchmark GameAnalytics 1/2026; **chưa ghi được URL**, coi là số tham khảo).

**Đối chiếu kế hoạch:**
- ✔ KHỚP: GAMEDESIGN §1.12 (vòng tổng trên điện thoại, cảnh báo có hồi chiêu); quy tắc "cảm ứng chỉ quyết định UI".
- ✚ BỔ SUNG: joystick cố định là điểm yếu. Repo từng gặp lỗi khung chat nằm dưới joystick trên tablet.
- ✚ BỔ SUNG: chỉ số chỉ phân biệt bằng màu sẽ khó đọc với người mù màu.
- ✚ BỔ SUNG: chưa có font riêng cho tiếng Việt.
- ✚ BỔ SUNG (**gõ tiếng Việt trên điện thoại**): bàn phím Telex/VNI (Laban Key, Gboard) dùng sự kiện "soạn chữ" (composition). Game canvas và ô nhập đè lên game hay bắt phím sai, làm mất dấu hoặc nhân đôi chữ. Bàn phím ảo còn che nửa màn hình. Cần: ô chat là `<input>` HTML thật (không tự bắt phím), xử lý `compositionstart/end`, đẩy khung chat lên trên bàn phím (`visualViewport`), tạm dừng điều khiển khi đang gõ, thử trên Laban Key + Gboard + bàn phím iPhone.
- ✚ BỔ SUNG (**dung lượng tải và tiền 4G**): KE_HOACH ghi mỗi người mới tải 100–270 MB. Với gói 4G phổ thông, đây là rào cản lớn với học sinh. Cần hiện dung lượng trước khi tải, tải dần theo vùng (NT-1), và nhắc "nên dùng Wi-Fi" lần đầu. Không giảm chất lượng: chỉ đổi *thứ tự* và *thời điểm* tải.
- ✚ BỔ SUNG (**pin và nhiệt**): phiên 1–2 giờ trên Android tầm trung sẽ nóng máy và hụt pin. Cần đo nhiệt độ/pin trong thử kín, có giới hạn khung hình khi đứng yên hoặc mở menu, và chế độ "tiết kiệm pin" **do người chơi chọn** (không tự hạ theo màn cảm ứng).

| | **UI-1. Điều khiển chạm mới + vỏ "như app" + chữ Việt** ⭐ ĐỀ XUẤT | UI-2. Năm phút đầu "dạy bằng chơi" trước | UI-3. HUD tối giản, tuỳ biến trước |
|---|---|---|---|
| **Trong game** | **Điều khiển chạm thế hệ 2:** joystick **hiện ra ngay chỗ ngón chạm** ở nửa trái; kéo ra mép thì chạy; giữ hướng lên 1 giây thì **tự chạy**. Kéo nửa phải để xoay camera, chụm hai ngón để zoom. **Một nút ngữ cảnh lớn** (≥ 64 px, đổi nhãn "Lên xe", "Mua", "Nói", "Ngồi") cạnh nút nhảy. Trên xe có ga và phanh dạng trượt, có còi. Mọi nút ≥ 48 dp. **Gõ tiếng Việt chuẩn** (Telex/VNI, khung chat nổi trên bàn phím). **Vỏ "như app":** Android có nút "Cài Hải Phòng 3D", fullscreen và khoá ngang; iPhone có hướng dẫn "Thêm vào màn hình chính" một lần và màn "Xoay ngang để chơi". Có safe-area, icon PNG 192/512, màn tải có phần trăm kèm mẹo văn hoá. **Chữ Việt:** font Be Vietnam Pro (bộ ký tự `vietnamese` + `latin-ext`), 3 cỡ chữ, phụ đề NPC ≤ 38 ký tự mỗi dòng. **PC:** gợi ý phím trên nút, cho đổi phím. | Khách vào ngay tại Nhà hát Lớn. NPC dẫn đi mua bánh mì (dạy joystick và nút ngữ cảnh), cho thấy cái đói, cho lên xe máy tới sông Cấm, rồi gặp người chơi khác (dạy câu chào). Mỗi bước 1 câu ≤ 12 từ, luôn có nút "Bỏ qua". Đo tỷ lệ hoàn thành từng bước và D1. | HUD góc trên trái có 4 vòng **kèm biểu tượng và số** (không chỉ màu); góc trên phải có bản đồ nhỏ, giờ, thời tiết. HUD mờ dần khi không có gì thay đổi. Chế độ "Chỉnh bố cục" cho kéo, đổi cỡ 80–140 %, chỉnh độ mờ. |
| **Tham chiếu** | Roblox (thiết kế đa nền tảng, joystick động, ProximityPrompt), Apple HIG, Material Design, WebKit (web push iOS 16.4), Be Vietnam Pro | Celia Hodent (GDC 2016), Meta Horizon (nhận định "chơi trên 30 phút ngày đầu thì khả năng quay lại gấp 3", **chưa có nguồn công khai kiểm được**), GameAnalytics | Bố cục tuỳ chỉnh của Fortnite, PUBG Mobile, Free Fire, Liên Quân; Game Accessibility Guidelines |
| **Ưu** | Sửa đúng điểm yếu hiện tại. Rẻ. Mở đường cho thông báo sự kiện qua web push. **Không đụng chất lượng hình ảnh.** | Quyết định người chơi lần đầu có quay lại không | Người chơi Việt đã quen tuỳ biến bố cục |
| **Nhược** | Phải thử trên 1 Android tầm trung và 1 iPhone thật. Người đã quen joystick cố định phải làm quen lại. | Phụ thuộc hệ sinh tồn và tiền đã có chưa | Ít tác động nếu điều khiển nền chưa tốt |
| **Công sức** | Điều khiển chạm 1,5–2 tuần, vỏ app khoảng 1 tuần, chữ và trợ năng 3–5 ngày, gõ tiếng Việt và bàn phím 1 tuần. **Tổng 4–5 tuần.** | 2–3 tuần | Bố cục 2 tuần, trình chỉnh kéo thả 1 tuần |
| **Rủi ro** | Thấp | Trung bình | Thấp |
| **Hợp ràng buộc** | Rất hợp | Rất hợp (đặt mục tiêu D1 ≥ 30 %) | Hợp |

**Vì sao đề xuất UI-1:** làm nền cho mọi thứ khác và rẻ nhất. Thứ tự gợi ý: **UI-1 → UI-2** (khi sinh tồn giai đoạn 3 đã chạy; bản chỉ dạy đi bộ và lái xe có thể làm sớm hơn) **→ UI-3**. **Không làm:** con quay hồi chuyển để ngắm; ép xoay ngang bằng JS trên iPhone (không làm được); dàn nhiều nút nhỏ như Genshin bản điện thoại.

---

### 3.7 Nền tảng web và phát hành

**Số liệu chính:**
- WebGPU trên Android cần Chrome 121+, Android 12+ và GPU Qualcomm hoặc ARM. WebTransport mới đạt Baseline từ 3/2026. → Giữ **WebGL2 + WebSocket** làm mặc định.
- iOS Safari khi hết RAM sẽ giết tab, và tab **tự tải lại liên tục mà thường không có sự kiện `webglcontextlost`** báo trước.
- Nghị định 147: Hải Phòng 3D là game **G1**. Muốn phát hành cần giấy phép G1 và quyết định phát hành. Người dưới 18 tuổi bị giới hạn **60 phút mỗi game mỗi ngày và tổng 180 phút mỗi ngày** (cách đọc của các bài tóm tắt LSVN, VOH, hoatieu; chưa đọc nguyên văn Điều 48), có cảnh báo mỗi 30 phút. Tài khoản phải xác thực bằng số điện thoại Việt Nam. Người dưới 16 tuổi đăng ký qua cha mẹ. Cấm người chơi mua bán vật phẩm ảo với nhau. Dự thảo 7–8/2026 đề xuất người dưới 16 tuổi chỉ được chơi 60 phút mỗi ngày (chưa ban hành). **Không tìm thấy điều khoản miễn trừ cho thử nghiệm kín.**

**Đối chiếu kế hoạch:**
- ✔ KHỚP: một máy chủ Node với AOI cho 1.000 người (FiveM OneSync đã có máy chủ hơn 1.000 người); R2 cho mô hình 3D; mã khôi phục; phát hiện trình duyệt trong Zalo và Facebook.
- ✔ KHỚP: KE_HOACH đã nêu rủi ro pháp lý ở mức "Rất cao", và anh đã chọn thử kín, phi thương mại, chưa thuê luật sư.
- ✖ MÂU THUẪN (giờ chơi): GAMEDESIGN §4.8 ghi "60 phút **mỗi lượt** và 180 phút mỗi ngày". Cách đọc này nhiều khả năng sai: các nguồn đều đọc là 60 phút **mỗi game mỗi ngày**. Vì Hải Phòng 3D là một game, **người dưới 18 tuổi có 60 phút/ngày**, và điều đó đụng tới: mốc ngất 90 phút (§3.2), sự kiện 1–2 giờ với 2 suất (§3.4), chuỗi việc ngày + truyện (§3.5). Đề xuất sửa GAMEDESIGN §4.8 và thiết kế mọi vòng chơi chính vừa trong 60 phút. Cần luật sư xác nhận khi mở công khai.
- ✖ MÂU THUẪN (nhãn tuổi): bản trước đề xuất nhãn **12+**, nhưng đồng thời thiết kế mặc định cho người **dưới 13 tuổi** (chế độ Nhẹ nhàng, chỉ câu soạn sẵn). Phải chọn một: (a) nhãn **00+** (mọi lứa tuổi) với nội dung chặt hơn, giữ các mặc định cho trẻ nhỏ; hoặc (b) nhãn **12+** và **không nhận người dưới 12 tuổi** (màn khai tuổi chặn). Đây là câu hỏi riêng trong menu.
- ✚ BỔ SUNG (**dữ liệu cá nhân**): nhóm tuổi tự khai, mã phụ huynh, nhật ký chat giữ làm bằng chứng, số điện thoại OTP đều là dữ liệu cá nhân; một phần là của trẻ em. **Nghị định 13/2023/NĐ-CP** và **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 1/1/2026, có mục riêng về dữ liệu trẻ em)** đặt nghĩa vụ xin đồng ý (của cha mẹ với trẻ em), thông báo mục đích, thời hạn lưu, quyền xoá. Tối thiểu cho thử kín: thu ít nhất có thể (chỉ nhóm tuổi, không ngày sinh), không thu số điện thoại khi chưa cần, nhật ký chat tự xoá sau thời hạn ghi rõ, có trang "Chính sách dữ liệu" bằng tiếng Việt dễ hiểu.
- ✚ BỔ SUNG: **đồng hồ giờ chơi và cảnh báo 30 phút** làm rất rẻ (3–5 ngày), nên làm ngay cả khi đang thử kín. **Nói rõ: đây là thiện chí, chưa phải tuân thủ.** Nhóm tuổi tự khai và tài khoản khách thì lách dễ (khai lớn tuổi, đổi máy, xoá dữ liệu trình duyệt), đồng hồ không theo người qua nhiều máy. Chỉ khi có tài khoản xác thực (OTP) mới gọi là tuân thủ.
- ✚ BỔ SUNG (**máy chủ đặt ở nhà**): KE_HOACH chọn máy nhà + Cloudflare Tunnel. Rủi ro chưa được nêu khi bàn về quy mô: **mất điện, mất mạng, khởi động lại Windows** làm cả thành phố sập; **băng thông lên** của cáp quang gia đình (KE_HOACH ước 30–40 Mbps cho 1.000 người, sát trần nhiều gói); **tấn công từ chối dịch vụ** (Cloudflare chặn phần lớn ở tầng web, nhưng kết nối WebSocket hợp lệ số lượng lớn vẫn tới máy nhà); và máy nhà còn là máy làm việc (xem lỗi BSOD khi chạy nhiều Chrome). Cần: UPS và tự khởi động lại, trang "bảo trì" tĩnh khi máy chủ tắt, giới hạn kết nối theo IP, đo băng thông lên thật, và **ngưỡng để chuyển sang máy thuê** (đã có trong KE_HOACH giai đoạn sau).
- ✚ BỔ SUNG: cần **phát hiện vòng lặp tải lại trên iOS** và ngân sách bộ nhớ theo TIER.
- ✖ MÂU THUẪN (đã biết, nhắc lại): "vào bằng biệt danh, không xác thực" mâu thuẫn với Nghị định 147 **khi mở công khai**.
- Về quy mô: KE_HOACH chọn **một thành phố, không chia lớp ở điểm nóng trừ khi anh đồng ý**. Nghiên cứu ủng hộ một thành phố + AOI. Đề xuất thêm **"Kênh 2, Kênh 3" chỉ làm van an toàn**, bật tự động khi quá tải, có nút "Theo bạn". → **Cần anh đồng ý** (câu hỏi riêng trong menu, **không gộp vào NT-1**).

| | **NT-1. Thử kín, làm sẵn tuân thủ + "mở là chơi"** ⭐ ĐỀ XUẤT | NT-2. Thử kín, chưa lo tuân thủ | NT-3. Chuẩn bị mở công khai ngay | NT-4. Đưa lên Google Play (TWA) sớm |
|---|---|---|---|---|
| **Trong game / vận hành** | **Mở là chơi:** link mở ra cảnh 3D ở chỗ hẹn sau vài giây. Gói tải đầu chỉ gồm các ô quanh điểm xuất hiện, phần còn lại tải dần. Có ngân sách bộ nhớ theo TIER cho iOS. **Phát hiện vòng lặp tải lại** (cờ trong `sessionStorage`; nếu lặp thì tự hạ xuống LITE và báo người chơi). Đo thời gian tới lúc chơi được trên máy thật, ghi kèm `__hp.tier` và `__hp.gpu`. **Tuân thủ sẵn (thiện chí):** nhóm tuổi tự khai; đồng hồ 60 phút/ngày cho người dưới 18 tuổi; cảnh báo 30 phút đúng văn bản; nhãn tuổi (theo lựa chọn của anh); tiền trong game không mua được bằng tiền thật, không đổi ra được; thu tối thiểu dữ liệu cá nhân, nhật ký có hạn xoá, trang chính sách dữ liệu; **chuẩn bị sẵn khung** cho xác thực OTP nhưng chưa bật. **Vận hành máy nhà:** UPS, tự khởi động lại, trang bảo trì tĩnh, giới hạn kết nối theo IP. **Quy mô:** một thành phố + AOI. **PWA:** gợi ý "thêm vào màn hình chính" sau phiên thứ 2, push chỉ dùng báo sự kiện. | Giữ như hiện tại, xử lý pháp lý khi nào mở công khai | Thuê luật sư, lập pháp nhân, xin giấy phép G1, bật xác thực OTP (có phí SMS) | Gói PWA thành app Android trên Google Play |
| **Tham chiếu** | Krunker, slither.io, RuneScape (world), FiveM OneSync, Club Penguin, Roblox, WebKit (bug Jetsam) | — | Nghị định 147, Garena | TWA (Chrome đầy đủ) |
| **Ưu** | Giữ lợi thế "một link". iOS chiếm khoảng 40 % người vào. Vá sau sẽ đắt hơn làm từ đầu nhiều lần. | Không tốn công thêm | Sẵn sàng tăng trưởng | Có mặt trên cửa hàng |
| **Nhược** | Thêm 3–6 tuần công. Đồng hồ giờ chơi dựa trên tuổi tự khai nên dễ lách, chỉ là thiện chí. | **Vá lại sau rất tốn.** Rủi ro nếu bản thử kín lan rộng ngoài tầm kiểm soát. | Tốn tiền và thời gian trước khi biết game có người chơi hay không | Không có bằng chứng nghiêm túc là TWA tăng tỷ lệ giữ chân. Thêm thủ tục cửa hàng. |
| **Công sức** | Mở là chơi khoảng 2–4 tuần; tuân thủ và dữ liệu cá nhân 1–2 tuần (chưa tính OTP); vận hành máy nhà vài ngày. **Tổng 3–6 tuần.** | 0 | Tháng, kèm chi phí luật sư | 2–4 tuần |
| **Rủi ro** | Thấp | Trung bình đến cao | Cao về chi phí | Thấp |
| **Hợp ràng buộc** | Rất hợp | Tạm hợp | Chưa hợp lúc này (anh đã chọn thử kín) | Chỉ hợp sau khi mở công khai |

**Vì sao đề xuất NT-1:** giữ đúng quyết định thử kín của anh, nhưng phần tuân thủ rẻ thì làm luôn từ bây giờ. Khi cần mở công khai, chỉ việc bật cờ chứ không phải viết lại. **Không làm:** đặt cược vào WebGPU hay WebTransport làm mặc định; đưa lên Poki hay CrazyGames (bản đồ nặng, máy chủ đặt ở nhà không chịu được lượng truy cập đột biến); ép đăng nhập trước khi được xem thế giới.

---

## 4. Lộ trình đề xuất và những thứ không nên làm

### 4.1 Thứ tự làm (khớp các giai đoạn trong KE_HOACH §5)

| Đợt | Khi nào | Làm gì (theo mã phương án) | Vì sao ở vị trí này |
|---|---|---|---|
| **0. Ngay bây giờ** (song song với tuyến đồ hoạ 70 % và Đợt 3) | 2–3 tuần | **UI-1 phần nhẹ** (safe-area, icon PNG, Be Vietnam Pro, màn tải có phần trăm); **NT-1 phần tuân thủ** (nhóm tuổi, đồng hồ 60 phút/ngày cho dưới 18, cảnh báo 30 phút, nhãn tuổi theo lựa chọn của anh, thu tối thiểu dữ liệu, nhật ký chat có hạn xoá); **bộ lọc chat/biệt danh chặn địa chỉ, tên trường, số điện thoại, tên mạng xã hội**; **tự động leo thang báo cáo**; **phát hiện vòng lặp tải lại trên iOS**; UPS và trang bảo trì cho máy nhà; sửa GAMEDESIGN §4.8 ("mỗi lượt" → "mỗi game mỗi ngày") | Rẻ, không đụng `vehicles.js` hay `main.js` (tránh xung đột với Đợt 3), không giảm chất lượng hình ảnh |
| **1. Giai đoạn 1 "Thấy nhau"** | 5–7 tuần | **CĐ-1 thang tin cậy** (bánh xe câu, emote, kết bạn bằng trà đá, ghế đá trò chuyện); **UI-1 điều khiển chạm thế hệ 2**; **NV-1 lớp 1** (trang phục, đạo cụ, biểu cảm); **link chia sẻ an toàn** (dưới 16 không có toạ độ chính xác); **gõ tiếng Việt trên điện thoại**; **VL-A tinh chỉnh cảm giác lái** (ngay khi Đợt 3 gộp xong) | Người chơi thử kín đầu tiên cần điều khiển tốt, nói chuyện an toàn, có thứ để làm ngay và có link để rủ bạn |
| **2. Giai đoạn 2 "1.000 người"** | 5–7 tuần | Như KE_HOACH, cộng **VL-H** (xe người chơi khác mượt), phần "mở là chơi" của **NT-1**, và **kênh làm van an toàn** chỉ khi anh đồng ý | Sức chứa và cửa vào |
| **3. Giai đoạn 3 "Sinh tồn + 2 nghề"** | 6–8 tuần | **SS-1** (thưởng no, 3 chế độ, đo kinh tế); **NV-1 lớp 2** (Shipper, Xe ôm, thang cấp nghề, chi phí xăng/sửa/gửi xe); **VL-E** máy chủ tự tính va chạm và hư hại; **"Ngất có người cứu"**; **UI-2** năm phút đầu | Lõi đời sống. Đo kinh tế ngay từ ngày đầu có tiền. |
| **4. Giai đoạn 4 "Nhiệm vụ + nhóm"** | 6–8 tuần | Bộ máy nhiệm vụ + **CT-1** (10 truyện "Chuyện phố Cảng" đầu tiên, việc ngày linh hoạt, NPC có giờ giấc); **khung sự kiện của CĐ-1** (chợ đêm thứ Bảy, 2 suất); nhóm; **UI-3** | Lý do để quay lại mỗi ngày và mỗi tuần |
| **5. Nội dung liên tục** | Mỗi đợt 2–4 tuần | Thêm truyện tới 30, rồi 60–100; lễ hội theo lịch thật; **NV-1 lớp 3** (Tình nguyện viên phường, thử với 10–20 người); **CT-2** (Ký ức + Lớp học, ra mắt 13/5 hoặc 2/9 khi có người duyệt sử); **VL-F** giao thông NPC; **VL-G** thời tiết và bão; **VL-B** vật lý tại máy; **VL-D** vật chung trong AOI; phòng trọ thuê (không ở địa chỉ nhà dân thật) hoặc ki-ốt riêng; **CT-4**; đêm nhập vai cho streamer | Mở rộng khi đã có người chơi thật và số liệu |
| **Trước khi mở công khai** | Khi anh quyết | **NT-3:** luật sư (Nghị định 147, luật dữ liệu cá nhân, quy trình đồng ý của cha mẹ), giấy phép G1 kèm duyệt nội dung lịch sử, bật OTP, xem lại mua bán giữa người chơi, chuyển máy chủ khỏi máy nhà nếu cần; sau đó mới cân nhắc **NT-4** (Google Play) | Bắt buộc theo Nghị định 147 và Luật 91/2025/QH15 |

**Tổng thời gian nếu chọn hết các phương án ĐỀ XUẤT: khoảng 6–9 tháng** (đợt 0–4), chưa tính nội dung liên tục ở đợt 5 và thủ tục pháp lý. Mỗi câu hỏi trong menu chỉ chọn *cái làm trước*; phương án còn lại **được xếp lịch sau theo bảng trên, không bị bỏ**, trừ khi anh gạch hẳn.

### 4.2 Những thứ KHÔNG nên làm (có bằng chứng; 13 mục gốc + 3 mục thêm sau phản biện)

1. **Vai cảnh sát và tội phạm, súng, băng đảng kiểu GTA RP.** Sẽ đẩy mức tuổi lên 16+ hoặc 18+ theo Nghị định 147, trái mục tiêu có trẻ em chơi. NoPixel bắt buộc từ 18 tuổi.
2. **Chat tự do giữa người lạ và trẻ em mà chỉ dựa vào kiểm duyệt sau.** Habbo 2012. **Chat thoại cho người dưới 18 tuổi.** FTC phạt Epic 275 triệu USD.
3. **Người chơi húc nhau bằng xe, hoặc vật lý đồng bộ trên toàn thành phố.** Mời gọi phá đám, tốn băng thông, dễ bị gian lận (Roblox, GTA Online).
4. **Vật lý thân mềm kiểu BeamNG, dùng Ammo.js trên điện thoại, WASM đa luồng.** Đa luồng cần header COOP/COEP, sẽ làm hỏng việc tải mô hình GLB từ nguồn khác.
5. **Tin số liệu va chạm và hư hại do máy khách gửi lên** khi việc đó liên quan tới tiền.
6. **Gacha, hộp quà may rủi, bán tiền ảo, bán gói "bớt khổ"** (kiểu gamepass làm tâm trạng tụt chậm của Bloxburg). **Cho người chơi mua bán với nhau bằng tiền thật hoặc quy đổi ra tiền.** Trái Điều 57 Nghị định 147. Black Russia là ví dụ học sinh tiêu nhiều tiền.
7. **Phạt khi vắng mặt; xoá tiến trình định kỳ kiểu Rust; chết là mất hết đồ.**
8. **Gắn mác "nhiệm vụ" cho việc lặp lại** (vòng lặp Mafia III). **Mô phỏng mà người chơi không nhìn thấy** (Ultima Online bỏ hệ sinh thái vì tốn hiệu năng và vì kinh tế).
9. **Viết truyền thuyết hay con số còn tranh cãi như sự thật.** Cho người chơi tự đề xuất địa danh mà không duyệt (bài học Ingress và Pokémon GO: tự quảng cáo, lọt tên thương hiệu).
10. **Dồn 1.000 người vào một chỗ hẹp mà không có van an toàn.** Ôm 6 nghề cùng lúc (Life by You bị huỷ). Nuôi một MMO thư giãn quy mô lớn (Palia phải sa thải).
11. **Tutorial dài nhiều lớp pop-up; nút nhỏ sát nhau; báo chỉ số chỉ bằng màu; gọi fullscreen hay khoá xoay trên iPhone** (sẽ thất bại mà không báo gì).
12. **Đặt cược vào WebGPU hay WebTransport; đưa lên cổng game web; ép đăng nhập trước khi xem thế giới.**
13. **Nội dung do người chơi tự lập trình (kiểu UEFN) lúc này.** Fortnite có 47 % giờ chơi trên đảo người chơi làm, nhưng đó là cấp nền tảng, cần cả đội kiểm duyệt.
14. **Cho tài khoản dưới 16 tuổi chia sẻ vị trí chính xác, hoặc đặt nhà người chơi ở địa chỉ nhà dân có thật.** Thành phố là bản sao 1:1, nên vị trí trong game là vị trí ngoài đời. Không cho câu soạn sẵn hỏi nhà ở đâu, học trường nào.
15. **Thu dữ liệu cá nhân của trẻ em khi chưa có quy trình đồng ý của cha mẹ** (ngày sinh, số điện thoại, ảnh), hoặc giữ nhật ký chat không thời hạn. Trái Nghị định 13/2023 và Luật 91/2025/QH15.
16. **Đặt mốc chơi chính dài hơn 60 phút** (sự kiện, chuỗi nhiệm vụ, mốc sinh tồn) khi người dưới 18 tuổi chỉ có 60 phút/ngày trong game này.

### 4.3 Chỉ số cần đo trong thử kín (để biết phương án có đúng không)

- **D1 ≥ 30 %** (trung vị ngành khoảng 22 %). Thời gian phiên đầu (Meta: trên 30 phút thì khả năng quay lại gấp 3).
- Tỷ lệ hoàn thành từng bước của 5 phút đầu.
- Thời gian tới bữa ăn đầu tiên; tỷ lệ phiên có ngất (< 3 %).
- Tỷ lệ chọn từng chế độ sống. So sánh tỷ lệ giữ chân giữa chế độ Nhẹ nhàng và Đời thường (chưa có nghiên cứu A/B công khai, phải tự đo).
- Tỷ lệ từng nguồn sinh tiền và chỗ tiêu tiền; Gini tài sản; cảnh báo bất thường.
- Số báo cáo trên 1.000 tin chat; **số báo cáo chờ xử lý và thời gian xử lý trung bình** (đo sức một người kiểm duyệt); số lần bộ lọc chặn địa chỉ/số điện thoại/tên mạng xã hội; thời gian để mở được chữ tự do; tỷ lệ kết bạn.
- Tỷ lệ người dưới 18 tuổi chạm mốc 60 phút; tỷ lệ bỏ giữa sự kiện.
- Dung lượng tải lần đầu thực tế, nhiệt độ và % pin sau 30/60 phút trên Android tầm trung (ghi `__hp.tier`, `__hp.gpu`).
- Thời gian máy chủ sập (phút/tuần), băng thông lên giờ cao điểm.
- Số người có mặt ở mỗi suất sự kiện; số lượt mở từ link chia sẻ.
- Thời gian tới lúc chơi được và số lần vòng lặp tải lại trên iOS, ghi kèm `__hp.tier` và `__hp.gpu`.

---

## 5. Nguồn tham khảo

Ngày trong ngoặc là ngày của nguồn. Tất cả đã được mở hoặc tra cứu ngày **21/10/2026**. Danh sách đầy đủ, kèm mức tin cậy của từng khẳng định, nằm trong 8 tệp `hp-world-work/research/verified/*.md`.

**Vật lý**
- Rapier JS CHANGELOG (0.12–0.19.3, 2024–11/2025): https://github.com/dimforge/rapier.js/blob/master/CHANGELOG.md ; bộ điều khiển nhân vật: https://rapier.rs/docs/user_guides/javascript/character_controller
- Jolt MotorcycleController: https://jrouwe.github.io/JoltPhysics/class_motorcycle_controller.html ; JoltPhysics.js: https://github.com/jrouwe/JoltPhysics.js ; web.dev về WASM đa luồng và COOP/COEP: https://web.dev/articles/webassembly-threads
- Babylon Physics V2 (Havok nhanh hơn Ammo 10–20 lần): https://babylonjs.medium.com/physics-v2-overview-ed36039ce1e7 ; PlayCanvas về Ammo trên di động: https://developer.playcanvas.com/user-manual/physics/ammo-alternatives/
- Kiến trúc BeamNG (2.000 Hz): https://documentation.beamng.com/beamng_tech/architecture/
- Rocket League tại GDC 2018: https://www.rocketleague.com/news/rocket-league-at-gdc-2018
- Euphoria: https://en.wikipedia.org/wiki/Euphoria_(software) ; Overgrowth, GDC 2014: https://gamedeveloper.com/design/video-an-indie-approach-to-procedural-animation
- Đánh lái nghịch, arXiv 1611.03857: https://arxiv.org/abs/1611.03857v1 ; Game feel: https://en.wikipedia.org/wiki/Game_feel
- Roblox network ownership: https://create.roblox.com/docs/physics/network-ownership ; Glenn Fiedler: https://gafferongames.com/post/state_synchronization/ , https://gafferongames.com/post/fix_your_timestep/

**Sinh tồn và kinh tế**
- RDR2 cores: https://www.rdr2.org/guides/red-dead-redemption-2-cores-guide/ ; Minecraft Hunger: https://minecraft.wiki/w/Hunger
- Valheim, hệ thống thức ăn (GameSpot, 2021): https://gamespot.com/articles/heres-a-sneak-peek-at-valheims-new-food-system-with-hearth-home-update/1100-6494951/
- Don't Starve Together, nhân vật hồn ma: https://dontstarve.wiki.gg/wiki/Ghost_Characters ; Stardew Day Cycle: https://stardewvalleywiki.com/Day_Cycle
- Thưởng nghỉ ngơi của WoW (Psychology of Games, 16/3/2010): https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/
- Raph Koster, số liệu kinh tế: https://www.raphkoster.com/games/essays/astromech-stats-economy-stats/ ; Simon Ludgate (21/7/2011): https://www.gamedeveloper.com/design/the-f-words-of-mmos-faucets
- Palia, sa thải (2024): https://www.videogameschronicle.com/news/palia-studio-singularity-6-has-laid-off-36-employees/

**Nhập vai và nghề**
- Rockstar mua Cfx.re (8/2023): https://videogameschronicle.com/news/rockstar-acquires-gta-5-roleplay-devs-cfx-re ; chính sách máy chủ RP (NME, 22/11/2022): https://www.nme.com/news/rockstar-bans-nfts-from-gta-online-roleplay-servers-3353811
- FiveM trên SteamCharts: https://steamcharts.com/app/2676230 ; NoPixel V (9/2026): https://www.gtaboom.com/nopixel-v-c6dd
- Black Russia: https://libertycity.net/servers/black-russia/ ; SA-MP tiếng Việt: https://libertycity.net/servers/mo-phong-cuoc-song/
- Voldex mua Brookhaven (2/2025): https://mobidictum.com/voldex-acquires-brookhaven-roblox/ ; Guinness: https://www.guinnessworldrecords.com/world-records/503335-most-visited-videogame-created-in-roblox
- Second Life: https://en.wikipedia.org/wiki/Second_Life ; Life by You bị huỷ (17/6/2024): https://www.pcgamesn.com/life-by-you/canceled (trang trả lỗi 403 khi kiểm lại; số lần hoãn chưa kiểm)
- The Sims: https://en.wikipedia.org/wiki/The_Sims ; Death Stranding (Social Strand System): https://en.wikipedia.org/wiki/Death_Stranding ; Zepeto: https://en.wikipedia.org/wiki/Zepeto
- Brookhaven: số 60–69 tỷ lượt vào, 120 triệu người/tháng, kỷ lục 1,3 triệu người cùng lúc (rowatcher, 19/12/2025) **chưa có URL kiểm**; số đã kiểm là Guinness ở trên (37,2 tỷ, 29/9/2023)

**Cộng đồng và an toàn**
- Nghị định 147/2024 (Allen & Gledhill, 29/11/2024): https://www.allenandgledhill.com/perspectives/articles/29440/ ; LuatVietnam (2/12/2024): https://luatvietnam.vn/linh-vuc-khac/kinh-doanh-tro-choi-dien-tu-tren-mang-883-100134-article.html ; vật phẩm ảo: https://luatvietnam.vn/tin-van-ban-moi/quy-dinh-ve-vat-pham-ao-diem-thuong-trong-game-tu-25-12-2024-186-99885-article.html
- Dự thảo cho người dưới 16 tuổi (Tuổi Trẻ, 30/7/2026): https://news.tuoitre.vn/vietnam-proposes-capping-online-gaming-time-for-under-16s-at-60-minutes-a-day-103260729154214674.htm
- Roblox ước lượng tuổi: https://about.roblox.com/age-estimation ; thông cáo (7/1/2026): https://www.nasdaq.com/press-release/roblox-requires-users-worldwide-age-check-access-chat-2026-01-07
- Habbo 2012: https://www.channel4.com/news/what-is-happening-in-habbo-hotel , https://www.theregister.com/2012/06/14/investors_leave_habbo_hotel/
- Toontown Online, SpeedChat / SpeedChat Plus / True Friends: https://en.wikipedia.org/wiki/Toontown_Online , https://toontown.wiki.gg/wiki/SpeedChat ; mã True Friends bị lan cho người lạ (Habitat Chronicles, 3/2007): https://habitatchronicles.com/2007/03 ; Engadget (16/4/2010): https://www.engadget.com/2010-04-16-mmo-family-a-parents-look-at-toontown-online.html
- Giới hạn giờ chơi dưới 18 (cách đọc "60 phút mỗi game"): LSVN https://lsvn.vn/nguoi-duoi-18-tuoi-khong-duoc-choi-mot-game-qua-60-phut-ngay-a149774.html ; VOH https://voh.com.vn/suc-khoe/nguoi-duoi-18-tuoi-khong-duoc-choi-game-mot-game-qua-60-phutngay-563716.html ; hoatieu https://hoatieu.vn/phap-luat/nguoi-duoi-18-tuoi-khong-duoc-choi-game-qua-60-phut-ngay-226987
- Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (thông qua 26/6/2025, hiệu lực 1/1/2026): https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Law-91-2025-QH15-Personal-Data-Protection-665440.aspx ; LuatVietnam: https://luatvietnam.vn/tin-van-ban-moi/da-co-luat-bao-ve-du-lieu-ca-nhan-2025-so-91-2025-qh15-186-102925-article.html ; LSVN, dữ liệu trẻ em từ 2026: https://lsvn.vn/quy-dinh-ve-bao-ve-du-lieu-ca-nhan-trong-mot-so-hoat-dong-tu-nam-2026-a161847.html . Nghị định 13/2023/NĐ-CP (hiệu lực 1/7/2023) nêu theo hiểu biết chung, **chưa mở lại văn bản ngày 21/10**.
- Zalo MAU: các con số 77,7–83,1 triệu (Zalo 9/2025, VNG, Znews cuối 2025, Wikipedia Q1/2026) **chưa ghi URL**.
- ADL (1/2/2024): https://www.adl.org/resources/press-release/three-quarters-young-people-experienced-harassment-online-gaming-2023-new
- VRChat Trust: https://docs.vrchat.com/docs/vrchat-safety-and-trust-system ; Sky: https://en.wikipedia.org/wiki/Sky:_Children_of_the_Light
- Fortnite Astronomical (4/2020): con số 12,3 triệu do Epic công bố, báo chí đưa lại (Tubefilter, VGC, PC Gamer); **chưa ghi URL**. Play Together VNG: https://advertisingvietnam.com/case-study-play-together-vng-giai-dung-diem-dau-cua-khach-hang-thu-hut-gan-30-trieu-nguoi-choi-l23467

**Cốt truyện và nhiệm vụ**
- CD Projekt, quest design (GDC 2023, 22/3/2023): https://www.gamedeveloper.com/marketing/10-key-takeaways-from-the-quest-design-of-cyberpunk-2077-and-the-witcher-3
- Yakuza 0: https://progameguides.com/yakuza/how-many-chapters-and-substories-does-yakuza-0-have/ ; Sleeping Dogs (2012): https://www.godisageek.com/2012/07/interview-sleeping-dogs-dan-sochan-producer-united-front-games
- Shenmue: https://en.wikipedia.org/wiki/Shenmue ; Mafia III (GameSpot): https://www.gamespot.com/reviews/mafia-3-review/1900-6416544/
- Nghiên cứu Discovery Tour, Đại học Montréal (điểm nhóm chỉ chơi tour 22 % → 44 %; Variety 2018, bản đăng lại trên WRAL/Las Vegas Sun): https://variety.com/2018/gaming/news/assassins-creed-origins-discovery-tour-effectiveness-1202861325 ; Ghost of Tsushima, đại sứ du lịch (3/2021): https://www.gameinformer.com/2021/03/05/ghost-of-tsushima-developers-named-official-tourism-ambassadors
- Animal Crossing đạt 50 triệu bản: https://www.shacknews.com/article/150276/animal-crossing-new-horizons-50-million-units-sold ; Stardew 41 triệu: https://www.pocketgamer.biz/stardew-valley-sells-over-41-million-copies
- Ultima Online (Koster): https://www.raphkoster.com/?p=46439 ; Pokémon GO và lịch sử địa phương (AP 2016): https://www.sbs.com.au/news/article/pokemon-players-stumble-on-hidden-history/ko6kd9lw0
- Hải Phòng 1888: https://en.haiphong.gov.vn/cultural-traditional-events/important-festivals-and-political-events-of-haiphong-335579 ; sự kiện 1946: https://en.wikipedia.org/wiki/Haiphong_incident , https://www.prio.no/publications/12918

**UI/UX**
- StatCounter Việt Nam: https://gs.statcounter.com/os-market-share/mobile/viet-nam ; WebKit, web push iOS 16.4: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Roblox, thiết kế đa nền tảng: https://create.roblox.com/docs/ui/cross-platform-design ; Fortnite mobile (4/2020): https://www.fortnite.com/news/getting-started---fortnite-for-mobile
- Game Accessibility Guidelines: https://gameaccessibilityguidelines.com/basic/ ; Celia Hodent, GDC 2016 (GDC Vault, mã 1022951, **chưa ghi URL**); GameAnalytics benchmark 2026 (27/1/2026, **chưa ghi URL**); Meta Horizon "30 phút ngày đầu → quay lại gấp 3" (**chưa có nguồn**)
- Gõ tiếng Việt và sự kiện soạn chữ: MDN `compositionstart` https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event ; `visualViewport` https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport
- Nội suy mạng: Glenn Fiedler, Snapshot Interpolation https://gafferongames.com/post/snapshot_interpolation/ ; Valve, Source Multiplayer Networking https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking

**Thị trường Việt Nam và game web**
- Thị trường di động Việt Nam 825 triệu USD (Gamota 2025): https://www.pocketgamer.biz/vietnams-mobile-games-market-reached-825m-in-revenue-in-2025 ; top tải 2025 (Mistplay, 18/11/2025): https://business.mistplay.com/resources/mobile-games-in-vietnam/
- Trở Về Tuổi Thơ: https://hoanghamobile.com/tin-tuc/game-tro-ve-tuoi-tho/ ; game streamer GTA (Streams Charts, 20/12/2024): https://streamscharts.com/news/top-gta-streamers-2024 ; quán net thu hẹp (VietnamNet, 10/8/2026): https://vietnamnet.vn/en/once-packed-around-the-clock-hanoi-gaming-centers-are-shutting-down-2543857.html
- Krunker và k-ID (4/2025): https://www.gamedeveloper.com/press-release/frvr-integrates-k-id-into-krunker-setting-a-new-standard-for-child-safety-in-web-gaming ; slither.io (WSJ qua Loop Insight, 6/2016): https://www.loopinsight.com/2016/06/20/slither-io-game-goes-viral-brings-developer-100k-a-day/
- OSRS game tick: https://oldschool.runescape.wiki/w/Game_tick (chỉ nói về tick; số người cùng lúc 240–250 nghìn lấy từ nguồn thứ cấp như game-wisdom.com, **chưa có xác nhận Jagex**) ; FiveM OneSync: https://docs.fivem.net/docs/scripting-reference/onesync
- WebGPU: https://web.dev/blog/webgpu-supported-major-browsers ; WebTransport Baseline (4/2026): https://webrtc.ventures/2026/04/webtransport-is-now-baseline-what-it-means-for-real-time-media/ ; WebKit bug 232357 (Jetsam): https://bugs.webkit.org/show_bug.cgi?id=232357
- Thời gian tải (FDG 2024, WPI và Intel): https://web.cs.wpi.edu/~claypool/papers/game-load-fdg-24/paper.pdf

**Khoảng trống còn mở:**
- Chưa đọc được nguyên văn Điều 48 Nghị định 147. Mọi bài tóm tắt đọc là "60 phút mỗi game mỗi ngày"; báo cáo này **thiết kế theo cách đọc chặt đó** cho tới khi luật sư nói khác.
- Chưa đọc nguyên văn mục dữ liệu trẻ em của Luật 91/2025/QH15 (độ tuổi cần cha mẹ đồng ý, cách xác minh). Cần luật sư trước khi làm mã phụ huynh.
- Chưa kiểm: số Brookhaven mới, Zalo MAU, OSRS đỉnh, nhóm có giáo viên của Discovery Tour, số thành viên cộng đồng GTA RP Việt.
- Chưa có số liệu doanh thu và tính năng gốc của Play Together Việt Nam.
- Chưa có benchmark vật lý trên điện thoại cho Rapier và Jolt. Phải tự đo dung lượng gzip và FPS trước khi chọn VL-B.
- Chưa có nghiên cứu A/B về tỷ lệ giữ chân khi có và không có sinh tồn. Tự đo bằng 3 chế độ sống.
- Lịch lễ hội địa phương (ngày lễ Lê Chân, chọi trâu Đồ Sơn bản không đổ máu) **cần anh xác nhận**.
