# NPC4 — Lớp nhân vật AI đa dạng theo nghề

24/10/2026 · nhánh npc4, nền dot3q `68dce41` · **ĐẶC TẢ + DỰ TOÁN, CHỜ DUYỆT**.

## Phạm vi và hợp đồng

Why: thực hiện yêu cầu “Phát triển cả lớp nhân vật AI thật đa dạng, phù hợp với ngành nghề của họ”; phố có người làm việc, có lịch sống, nhận ra nghề nhanh.

Capabilities: CAP-1 danh mục 40 vai trò; CAP-2 ít gốc nhưng đa dạng hình thể/mặt/đồ nghề; CAP-3 lịch và hành vi nối 8 nghề Đợt 3; CAP-4 LOD/tải dần theo TIER; CAP-5 pilot 6 mẫu và trần chi chờ duyệt.

Constraints: Meshy là công nghệ được chọn; cảm ứng chỉ quyết định UI. Nhân vật hư cấu, không logo/đồng phục thương hiệu thật, không đồng phục/phù hiệu công an-quân đội thật. Tôn trọng vùng miền/tôn giáo, không gán nghề hoặc xuất thân theo giới/màu da. Giữ ID, lịch, feature gate và quyền kiểm chứng máy chủ của Đợt 3.

Non-goals: không sửa runtime, không tạo ảnh/3D/clip, không gọi Meshy kể cả GET trong phiên này, không dùng credit, không push/phát hành. AI ở đây là lịch + máy trạng thái + phản ứng; chưa có LLM hoặc giọng nói trả phí chạy trực tiếp.

Success signal: chủ dự án duyệt danh mục, pilot và ngân sách; triển khai sau đó đạt §7. Con số chưa đo được ghi rõ là ước tính/mục tiêu.

Dùng khung kiểm tra bmad-spec; đường dẫn và tài liệu đầy đủ theo yêu cầu chủ dự án ưu tiên quy ước tách kernel/companion. Đã đọc skill và customize.toml; workspace không có script/config `_bmad` nên không cài workflow hay tạo thêm hồ sơ ngoài phạm vi.

## 1. Hiện trạng có căn cứ

Nguồn đọc chọn lọc: `js/npcs.js`, `character.js`, `traffic.js`, `models_kit.js`, `device.js`, `landmarks.js`, `quests.js`; `content/dot3q/{npcs,jobs}.json`; phần TIER/GPU/perf của KNOWLEDGE.md và đầu tools/perf.mjs, tools/diag.mjs. `herokit*.js` là bộ **công trình**, không phải nhân vật. Tài liệu Meshy: `C:/Users/Admin/hp-world-work/meshy/MESHY_NOTES.md`, phần giá/hợp đồng API liên quan và snapshot `docs/animation-library-live.json` (678 entries). Không đọc audit/; ảnh tiến độ chỉ là bối cảnh đã duyệt, không dùng làm đầu vào sinh tài sản.

### 1.1 NPC hội thoại

NPC_DATA có 7 ID: guide/coba/xichlo/captain/fisherman/catba/florist. buildNPCs dùng world.npcSpots, lọc playRadius−4; fisherman/catba ngoài vùng trung tâm không dựng. Adapter Đợt 3 nhận catalog từ integration, bỏ ID trùng, dùng publicSpots theo landmarkId, kiểm feature gate/lịch. Catalog có 11 người: tối đa lý thuyết 18 bản ghi trước lọc; thường 5 NPC cũ trung tâm + tối đa 10 Đợt 3 khi gate biển tắt, còn phụ thuộc vị trí/giờ. NPC tên chưa có quota TIER riêng.

makeHumanoid hiện là **một SkinnedMesh 11 xương** + bóng tròn + sprite tên: cơ sở 3 draw call màu/NPC nhìn thấy, cộng shadow pass/props nếu có. 5 người ≈15 call, 15 người ≈45: đây là suy từ cấu trúc, chưa phải renderer đo. Vật liệu chung Standard TIER≥2, Lambert TIER≤1. Chú thích ~25 mesh/người trong npcs.js là lịch sử trước W2-C, không dùng làm số hiện tại.

NPC đứng neo, idle mỗi frame, quay về player trong 8 m; pushOut quét tuyến tính người hiện với bán kính 0,7 m. Chưa có loop lao động riêng. Adapter chỉ luân phiên 4 scheme nên dễ trùng. Khi triển khai cần truyền feature state nhất quán vào cập nhật lịch, tránh NPC requires đóng lại sau spawn.

### 1.2 Đám đông và giao thông

traffic chạy cục bộ trên đồ thị phố thật, đi phải, bo giao lộ, giữ tầng cầu, né xe đỗ/người chơi; người bộ tránh footprint nhà. PRNG seed cố định; sinh trong bong bóng quanh player và tái sinh ngoài vành 130 m; sau teleport loại trừ gần 12 m.

| TIER hiện tại | CAP xe máy | CAP ô tô | CAP người bộ | RB xe/RW người m | Bán kính vẽ m |
|---|---:|---:|---:|---|---:|
| 0 và 1 | 140 | 26 | 70 | 220/150 | 170 |
| 2 | 380 | 70 | 200 | 300/230 | 230 |
| 3 | 520 | 90 | 260 | 340/230 | 260 |

CAP là sức chứa, không phải số cùng nhìn thấy. Mật độ/km phố p/s/t/r: người 34/30/22/12, xe máy 85/65/42/20, ô tô 13/9/5/1,5; người đi 1,1–1,6 m/s. Có 3 kiểu xe máy, 6 ô tô, 1 pedestrian geometry; tóc/mũ/túi/người ngồi sau theo bit. Dáng đi vertex shader; 12 nhóm instanced hình + một nhóm bóng = tối đa **13 draw call màu** khi mọi nhóm có instance; không shadow-map. Người bán/xe đỗ ở props/streetlife là hệ khác, phải kiểm kê tránh đếm/sinh trùng.

Chú thích geometry: xe máy+người gần 1,1–1,5k tam giác, xa 0,27k; ô tô gần 1,9k, xa 0,28k. Ngưỡng gần xe máy 32/42/50 m, ô tô 45/58/70 m (TIER≤1/2/3), hysteresis 5 m. TIER3 nếu toàn bộ xe xa: 520×270+90×280≈165.600 tam giác; nếu toàn bộ gần: 520×1.500+90×1.900≈951.000. Chưa gồm walkers/bóng, cực trị capacity hiếm cùng thấy. Tam giác người cần đếm index.count/3 trên geometry thực, chưa gán số thiếu bằng chứng.

CPU: NPC tên O(N)/frame; traffic cập nhật agent/matrix O(A), bám đuôi spatial hash 10 Hz, không so tất cả cặp. **Chưa đo ms NPC4**; không dùng perf3.log để quy công thay đổi chưa có. Ngân sách §5 là yêu cầu đo sau duyệt.

## 2. Danh mục 40 nguyên mẫu

Đây là thiết kế phố, không phải khảo sát số người/giờ mở thực tế. Nữ/nam là biến thể cần có, không khóa nghề. Học sinh dùng tỷ lệ tuổi riêng, không thu nhỏ người lớn. Đồ y tế không dùng biểu trưng được bảo hộ; bảo vệ dân sự/thủy thủ không phù hiệu công vụ. Sách/nhạc/đồ nghề tự tạo, không bìa hoặc nhãn thương mại.

Neo: H=lake/Tam Bạc; O=opera; Q=quanhoa; G=station; B=postoffice; C=market; P=port phần công cộng; T=cổng trường thptnq/thcsnq nếu thuộc PLAY_LANDMARKS; S=vỉa hè phố trung tâm trên roadgraph. Tuyến dự kiến Tam Bạc/Quang Trung/Trần Phú/Cầu Đất phải tra way thực trước chọn route, không đoán tọa độ. Giờ game dùng [mở,đóng). J: SH=shipper, XO=xeom, TX=taxi, QC=quancoc, HD=guide, AN=photographer, CA=fisher, NH=musician. “Khách J” là đề xuất mở rộng, chưa có NPC target mới trong jobs.json; “—” không nối nghề.

| # | Nguyên mẫu | Trang phục/đồ nghề chung | Giới; tuổi | Neo; giờ | Nối Đợt 3 |
|---|---|---|---|---|---|
| 01 | Trà đá | áo thường, tạp dề, ấm/cốc, ghế thấp | nữ/nam;25–65 | H,S;08–22 | QC,yen_tra |
| 02 | Bánh mì | áo gọn, tạp dề, kẹp, xe kính | nữ/nam;25–60 | G,S;06–10,16–21 | khách SH |
| 03 | Bánh đa cua | áo tay gọn, tạp dề, vá/nồi | nữ/nam;35–65 | H;06–14,17–21 | coba;khách QC |
| 04 | Gánh hoa quả | áo vải, nón lá, quang gánh/rổ | nữ/nam;35–65 | C,H;06–12 | khách SH |
| 05 | Hàng hoa | áo thường, tạp dề, bó hoa/kéo | nữ/nam;25–75 | Q;07–18 | florist,thao_hoa;khách AN |
| 06 | Bán rau | áo vải, rổ/cân | nữ/nam;30–65 | C;05–11 | khách SH |
| 07 | Bán cá | tạp dề chống nước, ủng/khay | nữ/nam;30–60 | C;05–11 | khách CA |
| 08 | Cà phê | sơ mi trơn, tạp dề/khay | nữ/nam;20–45 | S,O;07–22 | khách QC |
| 09 | Sách cũ | sơ mi, kính/sách bìa tự tạo | nữ/nam;45–75 | C;09–17 | truc_so;khách SH |
| 10 | Thợ khóa | áo lao động, phôi/chìa/bàn | nữ/nam;25–65 | S,C;08–18 | — |
| 11 | Xe ôm | áo khoác, mũ bảo hiểm trơn/xe | nữ/nam;25–60 | G;06–22 | XO,hien_lai |
| 12 | Shipper | áo khoác, mũ/túi giao hàng trơn | nữ/nam;20–50 | G,S;06–22 | SH,binh_giao |
| 13 | Taxi | sơ mi, quần dài/xe không hãng | nữ/nam;25–60 | G,O;06–22 | TX,hien_lai |
| 14 | Xích lô | sơ mi thoáng, mũ vải/xích lô | nữ/nam;35–70 | O,H;07–19 | xichlo;khách HD |
| 15 | Lái buýt | sơ mi trơn, vô lăng/xe chung | nữ/nam;25–60 | điểm dừng S;06–21 | khách HD |
| 16 | Xe đạp hàng | áo vải, dây buộc/xe giỏ hàng | nữ/nam;25–65 | C,S;06–17 | khách SH |
| 17 | Công nhân cảng | phản quang, mũ cứng/găng | nữ/nam;22–60 | P;06–14,14–22 | khách SH |
| 18 | Ngư dân | áo bạc màu, ủng/phao/lưới | nữ/nam;30–65 | P;05–12 | CA,sau_bien3 có gate |
| 19 | Thủy thủ dân sự | áo xanh trơn, dây/phao | nữ/nam;22–60 | P;07–18 | khách HD |
| 20 | Thuyền trưởng dân sự | sơ mi, mũ trơn/sổ | nữ/nam;40–65 | bến công cộng;07–18 | captain;khách HD |
| 21 | Y tá/điều dưỡng | bộ y tế trơn/túi sơ cứu | nữ/nam;22–60 | S;06–08,16–19 | khách XO/TX |
| 22 | Bác sĩ | blouse trơn/ống nghe/hồ sơ giả | nữ/nam;28–65 | S;07–09,16–19 | khách TX |
| 23 | Giáo viên | sơ mi/quần hoặc váy gọn/cặp | nữ/nam;25–65 | T;06:30–08,16–18 | khách XO |
| 24 | Văn phòng | áo lịch sự/túi laptop | nữ/nam;22–60 | S,B;07–09,11–13,17–19 | khách QC/TX |
| 25 | Bảo vệ dân sự | áo xám trơn/quần tối/bộ đàm | nữ/nam;25–65 | G,B;06–14,14–22 | khách QC |
| 26 | Lao công | phản quang/chổi/hót rác/xe đẩy | nữ/nam;25–65 | H,S;05–08,20–23 | khách QC |
| 27 | Thợ sửa xe | áo lao động/găng/cờ lê/bơm | nữ/nam;25–65 | S;07–19 | khách SH/XO |
| 28 | Thợ may | áo thường/thước/vải/máy may | nữ/nam;25–70 | S,C;08–18 | khách SH |
| 29 | Thợ ảnh | áo gọn/máy ảnh/dây đeo | nữ/nam;22–60 | O,Q;09–20 | AN,phuc_anh |
| 30 | Nhạc công phố | áo thường/guitar/hộp đàn | nữ/nam;20–60 | O;17–22 | NH,mai_nhac |
| 31 | Hướng dẫn viên | polo trơn/túi/bản đồ tự vẽ | nữ/nam;22–60 | O,G;06–14 | HD,guide,man_ga |
| 32 | Bưu chính | sơ mi trơn/túi thư không logo | nữ/nam;30–65 | B;08–16 | nghiem_buu;khách SH |
| 33 | Cụ dưỡng sinh | đồ thể thao rộng/giày mềm | nữ/nam;65–85 | H;05–07,16–18 | khách QC |
| 34 | Học sinh | áo trắng/quần hoặc váy kín/ba lô | nữ/nam;12–17 | T;06:30–08,16–18 | khách HD theo nhóm |
| 35 | Sinh viên | áo thun/quần dài/ba lô/sách | nữ/nam;18–24 | H,S;07–09,16–21 | khách NH/QC |
| 36 | Phụ huynh | áo thường/túi/mũ khi đi xe | nữ/nam;30–55 | T;06:30–08,16–18 | khách XO/TX |
| 37 | Du khách | đồ dạo phố/mũ/máy ảnh/va li | nữ/nam;18–75 | G,O,Q;08–21 | khách HD/AN/TX |
| 38 | Chạy bộ | đồ thể thao trơn/chai nước | nữ/nam;18–65 | H;05–08,17–20 | khách QC |
| 39 | Chăm hồ/cây | áo vải/găng/bình tưới/vợt lá | nữ/nam;40–65 | H;06–12,16–21 | loc_ho,ngoại hình đề xuất |
| 40 | Kể chuyện đảo | áo dân sự/giỏ/bản đồ đảo | nữ/nam;30–65 | catba khi vùng mở;07–18 | catba;khách HD |

40 là số vai trò, không phải 40 Meshy task hoặc 40 người đồng thời. Không kéo catba/fisherman ngoài vùng vào trung tâm cho đủ danh mục. Bác sĩ/giáo viên có thể đang đi làm trên S; không gán một tòa nhà bất kỳ thành bệnh viện/trường thật.

### Danh tính và lịch bắt buộc giữ

| ID | Neo; giờ JSON | Áp hình/quan hệ |
|---|---|---|
| man_ga — Cô Mận | station;06–14 | #31 đầu mối HD; không tự sửa nghề trong truyện |
| nghiem_buu — Bác Nghiêm | postoffice;08–16 | #32 |
| thao_hoa — Chị Thảo | quanhoa;07–18 | #05 |
| loc_ho — Chú Lộc | lake;06–12 và 16–21 | #39 là ngoại hình cần duyệt |
| truc_so — Bác Trực | market;09–17 | #09 |
| yen_tra — Chị Yến | lake;08–22 | #01,QC |
| hien_lai — Anh Hiền | station;06–22 | #11/#13,một người cho XO/TX |
| binh_giao — Chị Bình | station;06–22 | #12,SH |
| phuc_anh — Anh Phúc | opera;09–20 | #29,AN |
| sau_bien3 — Chú Sáu Biển | port;05–12 | #18,CA;QUEST3_DOSON_READY |
| mai_nhac — Chị Mai | opera;17–22 | #30,NH |

Giữ afterHours serviceId trong JSON và bảng tin ngoài giờ; không nhận việc lách lịch. fisherman/sau_bien3, florist/thao_hoa, guide/man_ga là ID khác nhau, không tự gộp. jobs.json có 24 record=8 nghề×cấp1/5/10: SH→station, XO→opera, TX→station, QC→lake, HD→opera, AN→quanhoa, CA→port, NH→opera. Không đổi giver/target/reward khi đổi hình. Khách ambient chưa có quyền hoàn thành quest.

## 3. Đa dạng rẻ và chống nhân bản

Đích **8 gốc asset**: P1 nữ trưởng thành vóc đầy; P2 nữ trưởng thành vừa; P3 nam trưởng thành cao/rộng; P4 nam cao tuổi; P5 nam thiếu niên; P6 nữ trưởng thành cao/gầy; bổ sung nữ cao tuổi và nữ thiếu niên. Nam trưởng thành vừa tạo biến thể Blender từ P3, không tự tăng số task. Tuổi trẻ thành niên dùng gốc người lớn; trẻ em không làm lao động nặng. Một skeleton contract chung không đồng nghĩa một hình thể.

Mỗi gốc: texture gốc + 2 Retexture=3 diện mạo tóc/vải; Blender tạo 2 hình đầu/hairline nhẹ cho mỗi diện mạo, bảo toàn UV/skin. Retexture **không tạo dáng người hay khuôn mặt hình học mới**. Có 8×3×2=48 căn cước nền; nhân vật truyện có preset mặt cố định, cấm cấp lại cho ambient cùng khu.

Mask RGBA vùng áo/quần/phụ kiện, atlas dùng chung; không nhuộm cả mắt/mặt. 4 phối áo-quần và 2 silhouette tóc/mũ hợp nghề: 8×3×2×4×2=384 tổ hợp lý thuyết, chỉ cam kết **≥160 preset hợp lệ đã duyệt**, ít nhất 4 cách nhìn/vai trò. Pilot 6 gốc có 288 tổ hợp lý thuyết, chỉ cam kết ≥72 hợp lệ. Không quảng cáo tích số là số người khác nhau thực tế.

Props local/Blender: nón lá, mũ bảo hiểm/mũ vải/mũ cứng trơn, túi giao hàng, cặp, máy ảnh, guitar, gánh, chổi, ấm/cốc, bình tưới, xe đạp hàng. Tách props khỏi ảnh dựng người trước rig để tránh dính tay. Vật cầm gắn socket; ghế/quầy/xe là world props có reservation; xa bỏ chi tiết hoặc bake atlas. Không Meshy từng đồ vật.

Trong 20 m không trùng mặt+tóc+áo; không cùng gốc+texture đứng kề <5 m. Hết diện mạo phù hợp thì giảm spawn. Pha idle khác nhau 0–1, gait 0,9–1,1×, scale cao ±4% tự nhiên, tốc độ/nghỉ khác nhau. Không đổi mặt khi đang được nhìn; despawn ngoài view có cooldown. Seed ngày game/ô phố, ID truyện bất biến. Đồng nghiệp cùng áo được phép, nhưng khác mặt/tuổi/phụ kiện.

## 4. AI, lịch, neo và mạng

Preset chứa archetypeId/identitySeed/ageBand/outfit/propSet/schedule/anchorIds/routeId/jobBindings/dialogueKey/featureGate. Neo nghề là slot quanh PLAY_LANDMARKS/publicSpots, không sửa tọa độ nguồn hoặc chiếm neo truyện. Kiểm groundHeight/xsection/footprints/nước và tầng đường; giữ lối đi ≥1,5 m nếu đủ không gian, vỉa hè hẹp thì không sinh quầy. Thiếu neo hoặc ngoài PLAY_RADIUS thì tắt slot, không fallback giữa đường.

FSM: OFF_SHIFT→COMMUTE→RESERVE_SLOT→WORK↔BREAK; player gần→YIELD/GREET/INTERACT→trở lại; hết ca→LEAVE→OFF_SHIFT. Loop 8–30 giây xen nghỉ, lệch pha; ngoài view chỉ tính lịch/đích. Traffic giữ quyền điều khiển route xe; rider gắn cùng vehicleId, không thêm người đứng trùng người ngồi xe.

| Vai trò | Loop công việc | Clip/đồ tiếp xúc |
|---|---|---|
| 01,08 trà/cà phê | nhận khách→rót→đưa→lau | ngồi/đứng catalog; tay rót/lau Blender |
| 02,03 đồ ăn | chờ→kẹp/múc→đưa→nghỉ | idle + upper-body keyframe, nồi/quầy rời |
| 04–07,09–10 hàng phố | mang→đặt→mời→sắp | carry phù hợp; cân/bó hoa/lật sách keyframe |
| 11,13–15 chở khách | đợi→lên xe→route→trả | sit sửa tay lái; đạp xích lô Blender |
| 12,16 giao hàng | nhận→xếp→đi→giao | carry/chào; thùng socket xe |
| 17–20 cảng/biển | kiểm đồ→chuyển kiện/lưới→nghỉ | carry; kéo lưới/cuộn dây keyframe |
| 21–24,32 dịch vụ | đi làm→xem hồ sơ→nghỉ | walk/idle/phone, không diễn khám bệnh giả |
| 25 bảo vệ | đứng→đi vòng→chỉ lối | walk/idle/chào, không hành vi công vụ |
| 26–28,39 thao tác | tới slot→quét/sửa/may/tưới→đổi | keyframe; khóa chân, vật socket |
| 29,31,40 ảnh/HD/kể | đón→chỉ cảnh→chụp/kể→nghỉ | chào/idle; nâng máy/chỉ đường keyframe |
| 30 nhạc công | lấy đàn→chơi→nghỉ→chào | sit + gảy đàn keyframe, nhạc tự sáng tác |
| 33–38 cộng đồng | tập/đi học/đợi con/dạo/chạy | rig walk/run; dưỡng sinh keyframe, nhóm theo leader |

Player cách 2–4 m: nhường khoảng 0,8–1,2 m trong vùng an toàn, không lùi xuống nước/đường; không còn chỗ thì chờ. Chào tối đa một lần/30 giây/NPC, chỉ một câu ambient đồng thời, không modal. Trong 8 m quay đầu/thân có giới hạn, không xoay cả xe/quầy. Người đang đối thoại giữ slot ổn định. Xe phanh theo traffic, không teleport né.

### Clip catalog thật

Không gọi Meshy trong phiên này; dùng snapshot **đã được nhánh meshy tải bằng GET miễn phí**, 678 entries, không nhận là live fetch hôm nay. Khi triển khai có thể GET `/openapi/v1/animations/library` 0 credit để xác nhận key/ID trước mua.

| ID | Tên snapshot | Dùng |
|---:|---|---|
| 0 | Idle | nghỉ |
| 30 | Casual Walk | đi bộ, ưu tiên walk kèm rig |
| 28 | Big Wave Hello | chào, giảm biên độ khi cần |
| 32/33 | Chair Sit Idle Female/Male | ghế đúng cao |
| 52/53 | Sit to Stand Transition Female/Male | đứng lên |
| 58 | Step to Sit Transition | ngồi xuống |
| 50 | Phone Call Gesture | điện thoại rời |
| 551/611 | Carry Heavy Object Walk | cùng tên khác key; chọn sau xem preview |

Không suy “Sweeping Kick” ID217/Fighting thành quét phố. Chưa xác nhận clip đúng nghề pha trà/quét/chụp/guitar/dưỡng sinh; dùng Blender trước. Gói cơ sở 8 clip=0,28,32,33,52,53,58,50, **24 credit trên một rig nguồn**, retarget local sang skeleton chung. Walk/run ưu tiên output rig. Carry và TTM chỉ tùy chọn. TTM swift3/prime10 + áp motion qua Animation3=6/13 credit/lần; phải lưu output/kiểm thời hạn task, không tính giá TTM đơn lẻ là tổng clip chơi được.

### Câu ngắn VI/EN tự sáng tác

Pool theo nghề dưới đây phủ đủ 40 vai trò, qua i18n. Thoại ambient bổ sung, không thay thoại truyện đã duyệt.

| Vai trò | VI | EN |
|---|---|---|
| 01,08 | Mời bạn nghỉ chân, mình rót cốc nước nhé. | Take a seat; shall I pour you a drink? |
| 02 | Bánh vừa làm xong, bạn chờ chút nhé. | The bread is ready; give me a moment. |
| 03 | Nước dùng đang nóng, mời bạn ngồi đây. | The broth is hot; please sit here. |
| 04,06 | Mình xếp lại rổ rồi nhường lối nhé. | Let me move this basket out of your way. |
| 05 | Bạn thích bó hoa màu nào? | What colour flowers would you like? |
| 07 | Mình vừa sắp xong khay cá sáng nay. | I have just arranged this morning’s fish. |
| 09 | Bạn tìm sách gì, mình xem giúp nhé. | What book are you looking for? |
| 10 | Bạn đợi mình kiểm tra chìa này nhé. | Please wait while I check this key. |
| 11,13 | Điểm đón phía trước, mình đợi ở đó. | The pickup point is ahead; I will wait there. |
| 12,16 | Giao xong kiện này mình nghỉ một lát. | I will rest after this delivery. |
| 14 | Mời bạn lên xe khi xe đã dừng nhé. | Please board once the cyclo has stopped. |
| 15 | Bạn chờ sau mép vỉa hè nhé. | Please wait back from the kerb. |
| 17 | Chuyển kiện xong mình sẽ nhường lối. | I will clear the way after moving this crate. |
| 18 | Mình đang gỡ lưới, bạn đứng bên này nhé. | I am sorting the net; please stand this side. |
| 19,20 | Mời bạn chờ ở lối bến công cộng. | Please wait at the public pier entrance. |
| 21,22 | Mình đang trên đường đi làm, chào bạn. | Hello, I am on my way to work. |
| 23 | Mình chờ các em đủ nhóm rồi đi. | We will leave when the group is ready. |
| 24 | Tan ca rồi, mình đi dạo vòng hồ. | Work is done; I am walking around the lake. |
| 25 | Bạn cần tìm lối vào phải không? | Are you looking for the entrance? |
| 26 | Mình đang quét, bạn đi phía kia nhé. | I am sweeping here; please use the other side. |
| 27 | Mình kiểm tra bánh xe thêm chút nhé. | Let me check the wheel a little longer. |
| 28 | Mình đang đo đường may cho vừa. | I am checking the seam for a better fit. |
| 29 | Bạn đứng cạnh hoa, mình lấy góc nhé. | Stand by the flowers while I frame the shot. |
| 30 | Hết đoạn mình nghỉ, cảm ơn bạn nghe. | I will pause after this part; thanks for listening. |
| 31,40 | Bạn muốn nghe chuyện về nơi này chứ? | Would you like a story about this place? |
| 32 | Mình đang sắp thư, bạn chờ chút nhé. | I am sorting letters; please wait a moment. |
| 33 | Tập chậm thôi, hít thở đều nhé. | Take it slowly and breathe steadily. |
| 34,35 | Mình đang đợi bạn cùng lớp ở đây. | I am waiting here for a classmate. |
| 36 | Mình đợi con phía trong vỉa hè. | I am waiting for my child on the pavement. |
| 37 | Bạn biết lối ra Quán hoa không? | Do you know the way to the flower kiosks? |
| 38 | Mình chạy thêm một vòng rồi nghỉ. | One more lap, then I will rest. |
| 39 | Tưới xong mình sẽ dọn vòi ngay. | I will put the hose away after watering. |

### Mật độ và mạng

Mục tiêu TIER3 theo khu trước cap toàn cục: H24 người giờ05–08/17–20,12 ban ngày; O/Q28 giờ08–21,8 sau21; G18 giờ06–09/16–19,10 giờ khác; C20 giờ05–11,6 sau17; P10 nếu neo/gate hợp lệ; S4–8/100m vỉa hè rộng. Khu chồng nhau chỉ tính agent một lần theo ô chủ. 23–05 còn20–25% ban ngày, không sinh học sinh/người bán hết ca. Scale TIER0/1/2/3=0,2/0,4/0,7/1; cap §5 luôn thắng. Không rải mọi nghề ở mọi khu.

Đề xuất **hybrid**: ambient cục bộ như traffic hiện tại, seed ngày/ô và giờ game chung tạo không khí tương tự, không cần cùng từng người qua đường. NPC truyện/giao việc có ID/lịch/gate và interaction do server quyết. Khách hợp đồng ảnh hưởng tiến độ có contractId/owner hoặc party/lifecycle server; nếu cần cùng thấy chuyển động thì gửi routeId/startGameTime/seed + snapshot1–2Hz, nội suy client, không sync từng xương. Reconnect dùng revision mới nhất; ambient không thưởng quest hay có collider quyền chặn người chơi khác. Hybrid giảm CPU/băng thông server, giữ đúng quyền thưởng hiện có.

## 5. Kỹ thuật và ngân sách TIER đề xuất

Skeleton contract NPC4 khoảng24–32 deform bones, tên/rest pose chung, +Y up/+Z forward, mét, ≤4 weights/vertex, socket tay/đầu/lưng. Meshy rig không bảo đảm giống nhau: Blender remap/retarget trước export. **Không nạp rig Meshy vào shader NBONE=11 hiện tại**; NPC4 cần loader/material riêng theo capability, kit cũ làm fallback. Dùng chung AnimationClip nhưng mỗi người gần vẫn có skeleton/mixer, không tự giảm draw call.

LOD0 gần ≤6–8k tam giác gồm đồ đeo, ≤2 material groups; LOD1≤2k gồm đồ,1 material; xa impostor2–4 tam giác/atlas nhiều hướng alpha-test. Khoảng camera 0–18/18–55/55–140m, hysteresis4m; TIER0 dùng10/30/80m. Người đang nói ưu tiên gần trong cap; tên không hiện toàn đám đông xa.

| TIER | Tổng người bộ+NPC nghề/tên hoạt động* | LOD0 | LOD1 | Xa | CPU NPC p95 mục tiêu | Tam giác màu tối đa** | Draw màu mục tiêu |
|---|---:|---:|---:|---:|---:|---:|---:|
| 0 | 24 | 2 | 6 | 16 | ≤0,7ms | 28.064 | ≤16 |
| 1 | 56 | 6 | 18 | 32 | ≤1,0ms | 84.128 | ≤32 |
| 2 | 112 | 12 | 36 | 64 | ≤1,5ms | 168.256 | ≤54 |
| 3 | 176 | 20 | 60 | 96 | ≤2,0ms | 280.384 | ≤82 |

*Thay/tái phân bổ walk CAP hiện tại, không cộng176 vào260. NPC tên chiếm slot trước; registry logic giữ dù không vẽ. Người lái xe vẫn thuộc traffic xe, phải báo tổng rider riêng; kiểm kê người bán streetlife để không cộng trùng. Xe giữ cap hiện tại giai đoạn đầu, điều chỉnh sau A/B.

**LOD0×8.000+LOD1×2.000+xa×4, chưa gồm xe/rider/shadow/bóng hoặc cả game. TIER3 draw:40 gần+≤24 nhóm vừa+≤12 nhóm xa+≤6 nhóm props/bóng=82. Muốn đạt phải dùng baked gait/vertex-animation-texture instancing cho LOD1; 60 SkinnedMesh riêng sẽ vượt mục tiêu. Nếu chưa có batch thì giảm cap; Three r160 không tự instance skinning.

Sampling clip gần30Hz (đối thoại có thể60), vừa10–15Hz baked pose, xa2–5Hz atlas; nội suy transform theo frame. AI5/1/0,2Hz gần/vừa/xa, path replan theo sự kiện,≤2 request/frame, né spatial grid10Hz. Ngoài view không tick mixer, giữ clock để không reset đồng loạt.

Atlas chia trang, gần1–2K, vừa512–1K, xa atlas1K; map normal/ORM theo ích lợi thực. 2K RGBA≈16MiB/map hoặc21,3MiB gồm mip;3 map×8 gốc có thể>500MiB nên không preload toàn bộ. Mục tiêu GPU texture NPC resident TIER0/1/2/3≤16/32/64/96MiB; geometry+pose≤8/16/24/40MiB. Đây là budget cần đo, không suy GPU memory từ GLB nén. Lưu nguồn lossless; Meshopt hình học game, tạo LOD nhân vật riêng theo yêu cầu này, không áp dụng vào địa danh.

Tải kit/impostor trước→NPC quest gần→LOD1→LOD0,≤2 fetch/1 decode, cache LRU và dispose đúng tham chiếu. Payload NPC lần đầu≤2MiB TIER≤1,≤4MiB TIER≥2; mỗi gốc gần≤3MiB là mục tiêu thử. GLB nguồn/FBX lớn ngoài git, chỉ asset game duyệt mới vào repo sau này.

Đo sau triển khai: localhost cổng riêng; `node tools/perf.mjs --port <cổng> --quality auto --idle-max 10 --seed 314159 --json <file>`; `node tools/diag.mjs --port <cổng> --quality <full|lite>`. Tools dùng launch/gpulock; tuân thủ live-server guard, không bypass. Ghi **__hp.tier/__hp.gpu**, GPU thực, resolution/DPR, commit/seed/gameHour, số theo LOD, calls/triangles đủ pass, NPC CPU riêng. full/lite không tự chứng minh đủ TIER; phần mềm chỉ kiểm fallback.

A/B cùng phiên yên/camera/giờ/seed: NPC4 tắt/bật, các view cam_spawn/street_s482/junction_quanhoa/high_center/lake, thêm camera mặt đất20 người ở G và vòng chạy3 khu. Đo p50/p95 frame/CPU, bytes, heap/resident textures; thêm instrumentation NPC mixer/AI riêng khi triển khai, không lấy trafficMs thay thế. Mục tiêu tổng game p95≤33,3/22,2/16,7ms ở TIER1/2/3, tăng so baseline≤3/2/2ms; baseline đã quá trần thì phải báo, không nhận đạt. TIER0 mục tiêu≤50ms trên máy tham chiếu cần xác lập, không cam kết mọi software GPU. Touch không hạ tier.

## 6. Quy trình và dự toán chờ duyệt

### Đơn giá, giả định

Đối chiếu [Meshy API pricing](https://docs.meshy.ai/en/api/pricing) ngày24/10/2026 và notes: Image/Multi7.1 texture2K/4K30cr,8K35; Ultra geometry+5; Remesh5; Retexture2K/4K10; rig5; animation3/action; TTM swift3/prime10 chưa áp clip. Chọn **7.1 standard geometry, texture4K,30cr**, không Ultra/8K mặc định. Kiểm giá trước thực thi.

Smart Topology meshy-t2 là đường Image riêng, mesh5/textured2K/4K15cr,100–15.000 faces theo brief. Bảng mới có t2.5 nhưng không tự nâng model. **Không hỗ trợ Multi-Image**, không lấy15cr thay30cr7.1. Đường chính7.1+Remesh; Blender đếm triangle thực vì polycount là xấp xỉ. Chỉ thử t2 bằng dự phòng sau duyệt nếu pilot cần.

Concept GPT Image qua tools/ai/oa_image_bulk.mjs khi tool sẵn trên nhánh tích hợp; file chưa có ở worktree này, không chạy thay thế. **$0,25/ảnh là suất dự phòng kế toán, chưa phải báo giá API xác minh**, dự trù input tham chiếu+output. Trước đặt lệnh phải pin model/quality/size, đối chiếu giá và ledger usage; vượt suất thì giảm ảnh hoặc điều chỉnh trần được duyệt. Không lấy Meshy GPT-image credit làm USD GPT Image. 4 view rời/gốc: front/side/back/3⁄4; không gửi contact sheet nhiều người làm một ảnh multi-image.

Trần ảnh40USD là chung mọi nhánh. Gọi S là đã chi+đang giữ chỗ toàn dự án: chỉ triển khai khi S+quota NPC4≤40. “Đã chi ít” chưa phải ledger; không giả định S=0. ~2.800 Meshy còn lại/3.100 tháng là brief, chưa GET balance; không coi toàn bộ là quyền chi NPC4.

### Bảng tổng

| Khoản | Pilot6 gốc | Thêm2 gốc/mở40 vai trò | Tổng |
|---|---:|---:|---:|
| Concept4 ảnh/gốc×$0,25 | 24 ảnh=$6 | 8 ảnh=$2 | 32 ảnh=$8 |
| Ảnh sửa dự phòng×$0,25 | 8 ảnh=$2 | 8 ảnh=$2 | 16 ảnh=$4 |
| Dựng7.1×30 | 180cr | 60cr | 240cr |
| Remesh×5 | 30cr | 10cr | 40cr |
| Rig×5 | 30cr | 10cr | 40cr |
| 2 Retexture/gốc×10 | 120cr | 40cr | 160cr |
| 8 clip trên1 rig×3 | 24cr | 0,retarget local | 24cr |
| Tùy chọn2 carry×3+2 TTM prime/áp×13 | 32cr | 0 | 32cr |
| **Cơ sở chưa tùy chọn** | **384cr** | **120cr** | **504cr** |
| **Kể cả tùy chọn** | **416cr** | **120cr** | **536cr** |
| Dự phòng sửa/rig/clip,không tự tiêu | 184cr | 180cr | 364cr |
| **Trần đề nghị duyệt** | **600cr;$8** | **300cr;$4** | **900cr;$12** |

Mỗi gốc không clip:30+5+5+20=**60cr**, không tính mỗi nghề một model. Retexture trước rig, transfer texture qua UV chung; nếu geometry/UV khác phải bake/check Blender, không giả định giữ skin. Rig5/gốc chỉ đủ khi transfer local đạt; rig lại lấy dự phòng có ledger. Nếu không retarget được, mua8clip×3×7 gốc khác=168cr;900−536−168=196cr vẫn dự phòng sửa. Không mặc định mua lại.

Trần900 trên~2.800 còn lại để~1.900 cho nhánh khác, chưa trừ task đồng thời. Không mua gói mới hoặc quy credit thành USD giả định. Tiền mặt dự kiến **$8 cơ sở/≤$12 concept**, Meshy **$0 mua thêm dự kiến** nếu quota tài khoản dùng được; giá trị subscription chưa biết, credit không được coi là miễn phí. Blender/props/retarget local0cr, công lao động ở dưới. **Chưa có phê duyệt chi**.

### Pilot cụ thể

| Mẫu/gốc | Nghề cần chứng minh | Neo |
|---|---|---|
| P1 nữ trưởng thành vóc đầy | bánh đa cua:múc/đưa bát,mặt khác Cô Ba | H |
| P2 nữ trưởng thành vừa | Chị Bình/shipper:mang kiện,mũ trơn,ngồi xe | G |
| P3 nam trưởng thành cao/rộng | công nhân cảng:PPE chung,carry | P công cộng,không cần gate nghề cá |
| P4 nam cao tuổi | dưỡng sinh:thăng bằng,tóc/tay/áo rộng | H |
| P5 nam thiếu niên | học sinh:tỷ lệ tuổi,ba lô,đi nhóm | T hợp lệ |
| P6 nữ trưởng thành cao/gầy | Chị Mai/nhạc công:guitar,ngồi,chào | O |

Sau pilot bổ sung nữ cao tuổi/nữ thiếu niên, tổng8 gốc. Không dựng40 gốc nghề. Cùng gốc có nhiều danh tính nhưng mặt truyện không cấp lại ambient.

Pipeline sau duyệt: chốt silhouette/prompt sạch/ledger→concept batch nhỏ, chọn4 view nhất quán→Meshy từng gốc, lưu taskID/cấu hình/consumed_credits→tải mọi output ngay (API thường retention tối đa3 ngày)→remesh/UV kiểm/texture/rig→Blender sửa tay/mặt, skeleton, clips, LOD/atlas/props→manifest provenance/bones/triangles/materials/bytes/clip IDs→tích hợp cờ npc4/lịch/server authority→hình/perf→**chủ dự án duyệt pilot rồi mới mở rộng**.

Không UV Unwrap vô cớ vì mất texture; không retry POST timeout tự động, giữ reservation và tra task trước tránh trừ đôi. Ledger tổng dự án ghi USD/credit thực và giữ chỗ; không commit key/signed URLs/base64. Dùng công cụ Meshy nhánh char-n1 khi interface ổn định, không viết client chi tiền mới ở bước spec.

Ước tính một người quen Blender: pilot concept/review0,5–1 ngày; dựng/chọn0,5–1; cleanup/retarget/LOD/props2–3; runtime FSM/tải2–3; kiểm1–2=**6–10 ngày công**. Mở rộng40 preset/route/thoại và2 gốc **5–8 ngày công**. Tổng11–18 ngày, chưa gồm chờ duyệt; rig/face lỗi nặng thêm2–4 ngày cần báo trước vượt trần. Phút/task API không phải thời gian asset hoàn thiện.

## 7. Nghiệm thu, rủi ro, câu hỏi

### Nghiệm thu

- Pilot có turntable/cận mặt-tay và frame đứng/ngồi/đi/làm; không dính chi/props, xuyên ghế/đàn/mũ hoặc trượt chân>5cm ở frame kiểm. Tuổi/giới không chỉ khác màu áo.
- ≥5 người chưa đọc nhãn xem mỗi mẫu tối đa2 giây ở camera game cách5–10m;≥80% nhận đúng nhóm nghề. Ghi confusion matrix; sửa silhouette/props nếu sai, không tính dựa tên sprite.
- 40 vai trò có preset/lịch/neo/loop/thoại/nốiJ hoặc—;≥160 tổ hợp duyệt,pilot≥72. Pilot có≥12 mặt hình học phân biệt từ6 gốc×2 chỉnh đầu; Retexture một mình không đủ. Test3 khu×3 giờ/seed cố định: không trùng mặt+tóc+áo trong20m, không bản sao mặt truyện ambient.
- Đúng biên mở/đóng, ca tách loc_ho, midnight; không dựng ngoài vùng, sau_bien3 chỉ gate true. Bảng tin đúng; accept/complete vẫn server kiểm. Hai client thống nhất quest NPC ID/lịch; reconnect không nhân đôi khách hợp đồng, ambient được phép khác vị trí.
- Không trong footprint/nước/đường ngoài crossing, không chắn điểm giao việc; 0 lỗi JS/GLB/clip, diag đạt ngưỡng tool hiện có. Tải fail có kit fallback, không mất NPC quest.
- Đạt budget§5 bằng A/B raw JSON có tier/GPU, gồm camera cận đám đông. Đi3 khu10 phút không tăng heap/resident texture liên tục qua chu kỳ cache. Không lấy screenshot đẹp thay số perf.
- Nguồn ảnh/prompt tự tạo, ledger và attribution đúng dự án; không logo/mặt người thật/đồng phục công vụ/định kiến nghề. Duyệt pilot trước nhân rộng.

### Rủi ro và giảm thiểu

| Rủi ro | Cách giảm/điểm dừng |
|---|---|
| Retexture vẫn cùng mặt | sửa hình đầu/tóc local, kiểm cận, giảm spawn thay vì gọi vô hạn |
| Rig khác nhau/shader11 xương | adapter skeleton riêng, kiểm6 gốc trước clip mở rộng,kit fallback |
| Tay/đàn/chổi sai/clip lệch nghề | socket+khóa chân/IK local,keyframe;không chọn chỉ dựa tên |
| Draw/texture đội | cap gần,batch vừa,atlas/LRU;chưa batch thì giảm cap |
| Chồng streetlife/neo sai | kiểm footprint/road tầng,slot reservation;thiếu neo thì tắt |
| Lịch client lệch/lách quest | server gameHour/gate/revision,ambient không thưởng |
| Quota chung bị nhánh khác dùng | reservation ledger toàn dự án,balance trước POST sau duyệt |
| 40 nghề thành40 task | manifest tách archetype/base/preset/instance,trần8 gốc |
| Retry trừ đôi/hết hạn asset | đối soát taskID,tải output ngay,nguồn lưu ngoài git |

### Sáu câu hỏi chủ dự án cần quyết — mặc định đề xuất, chưa thực thi

1. Duyệt6 mẫu P1–P6 và phong cách? Mặc định: bán hiện thực,người hư cấu,khác tuổi/vóc dáng,không chân dung thật.
2. Duyệt pilot≤600cr+$8, sau nghiệm thu mới thêm≤300cr+$4? Mặc định:có,tổng≤900cr+$12 trong trần ảnh chung$40 sau đối soát;không tự tiêu dự phòng.
3. Duyệt40 vai trò từ8 gốc? Mặc định:có,≥160 preset hợp lệ;chỉ tăng gốc nếu duyệt lại.
4. Duyệt hybrid ambient cục bộ/quest server? Mặc định:có,chưa đồng bộ toàn đám đông.
5. Giữ gate nghề cá/phạm vi đảo? Mặc định:có,không bật QUEST3_DOSON_READY hay kéo người đảo vào trung tâm;hình Chú Lộc chăm hồ/cây cần duyệt nếu không khớp truyện.
6. Ưu tiên chất lượng gần/nhận nghề và giảm mật độ khi perf không đạt? Mặc định:có,cap24/56/112/176;touch không hạ tier,pilot báo số trước quyết mật độ phát hành.

## Bàn giao

Chính:`C:/Users/Admin/hp-world-work/npc4/NPC4_SPEC.md`; bản sao commit:`docs/NPC4_SPEC.md` nhánh npc4. Thực chi phiên đặc tả **0 Meshy credit,$0 tạo ảnh**. Chỉ đọc repo/tài liệu và trang giá công khai, không gọi api.meshy.ai. Chưa có asset/benchmark NPC4; các mục tiêu trên là việc sau duyệt.
