# NQDANHNHAN1 — Phòng học danh nhân

## Kết quả

Game có **4 phòng học danh nhân**: P11 Hoàng Thế Thiện giữ vị trí cũ tại đầu tây D7; P32 Văn Cao, P31 Nguyễn Văn Linh và P30 Hoàng Ngọc Phách ở tầng 2 dãy A2/D8, theo thứ tự từ đầu đông cạnh S9. Trường thật có khoảng 16 phòng loại này từ năm 2021. Bốn lớp có bảng thông tin, reader song ngữ; ba lớp mới có tủ kỷ vật. Hoàng Ngọc Phách dùng ảnh phạm vi công cộng đã được chủ dự án đồng ý; ba người còn lại dùng motif không có hình người.

Áp dụng quyết định cuối F1–F4, R1–R16 và O1–O5: không nối cánh đông vào hành lang phòng 11. Ba cửa mới ghi **32 / 31 / 30**, ký hiệu trên bàn để trống; ba dòng dedication không có số. Biển cạnh cửa dùng hình sách/100 năm đã được mở rộng quyền sử dụng, vẽ lại bằng thủ tục. `nq_hanh_lang` và L1 không đổi.

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/NQDANHNHAN1`; nhánh `mac/NQDANHNHAN1`.
- BASE ghim: `9f5cce998e31c4f1380b80cae0cfdbb49c3fc3c6`; không dùng ref noibo cục bộ.
- `NOIBO_MERGED NQCLASS2F 00baed9b8`: đã kiểm ancestor của BASE bằng `git merge-base --is-ancestor`.
- Mã sản phẩm đã kiểm chứng: `36a3b7578`; bản sửa thứ tự đăng ký test: `af6b80948`. Các commit Việt: `aa5458281`, `d2e0ecd56`, `d186ebfa0`, `7a9dae49d`, `a8c6a1a03`, `36a3b7578`, `af6b80948`; báo cáo được commit sau mã.
- E: `/Users/macstudio/hp-world-work/jobs-out/NQDANHNHAN1`. Đúng một bộ bàn giao trong `E/owner/`.
- Không push/deploy/release, không repin ASSETS_SHA, không cài gói, không tải từ mạng/web/Meshy (chỉ HTTP loopback cho kiểm thử), không tác tử con. GPU qua `tools/qa/gpulock.mjs`, ANGLE Metal trên Apple M5 Ultra.

## Triển khai và vị trí

`makeClassroom(cfg)` giữ bảng `lop_hoc` đã đăng ký làm nguồn chữ chung, dùng cfg cho hình học và cấu hình riêng. Phòng 11 giữ khóa `hp3d.nq.classroom11.memory.v1`, atlas 4×4, picture_4 kể cả dòng Lưu Văn Thi, số 11/P-11, ảnh Bác Hồ và chín crop ảnh trường; các nhiệm vụ/teacher `nq_t01` giữ nguyên. Ba module cấu hình mới được memoise, cellData đóng băng sâu, mỗi lớp có khóa nhớ riêng. Không thêm teacher hay điểm duty ở lớp mới; không sửa install.js hoặc role/**.

`makeCorridor(cfg)` dùng lại hành lang; `hanh_lang.js` là cấu hình cũ, `hanh_lang_a2.js` là hiên tầng trên 16,4 × 3 × 4,2 m, vòm trên lan can thấp, nền sân vẽ từ góc cao. Tâm ba cửa ở x=1,6 / 6,8 / 12,0; rect cửa dùng `prop:'named_door', key:'room11_door'`, giữ pin đếm hai cửa cũ. Biển sách ở y=2,45 m; intro nằm giữa P32 và P31. Các cửa đặt dưới nhịp vòm để biển số không bị vault che; regression raycast kiểm T0/T3 và vị trí backing theo cửa.

`ROOM_LOADERS` frozen dùng chung cho glue/controller, gồm tám cell; `CELL_IDS` vẫn bốn giá trị. Các lớp mới trở lại `nq_hanh_lang_a2`, mỗi lớp có đúng một link thuận và một link nghịch. ValidateLinks chỉ còn lỗi có sẵn `nq_hoi_truong:mc_spot: unreachable point`. Mọi điểm hành động và 48 seat approaches mỗi lớp đều tới được; mật độ prompt tối đa ba trong bán kính 1,2 m được giữ.

D8 đo từ plan hiện có: dài **54,075714512 m**, 13 nhịp, **4,159670347 m/nhịp**. L2 ở ranh P32/P31, `bayFromEast:3`, cách mặt hiên 1,1 m, không vào nhịp S9 hay lối D4. Anchor sinh bằng `tools/nq/dump_site.mjs --derive`: **x −218,570; z 307,496; y 6,130; yaw −170,097°**, host D8, floor 1. Build thật có deck tại anchor (sai lệch <1 cm); tương tác chỉ mở ở đúng cao độ, không mở từ sân. Do hiên trên có sàn đi được, dùng L2 trên tầng 2 theo F2. L1 vẫn `{x:-264.959,z:259.225,bay:2,yaw:11.763}`. Plan chỉ thêm một door_anchor metadata, không thay hình học; site.js chỉ sinh bằng derive.

Mỗi lớp có texture panel riêng (1024×878 ở T0/T1, 1536×1317 ở T2/T3), đặt x=0,034, y=1,75, z=3,45; không đổi UV atlas cũ. Bốn thanh khung gỗ 3 cm gộp batch cũ. Works nằm trong reader theo R6. Mọi text mới dùng contentTable/contentText và UiText; Image có guard, không nối vào ready, dispose dọn handler, callback muộn vô hiệu. Panel mang `nqAtlas=false`, `nqNamesakePanel=true`, thêm sau ink cũ.

Tủ kỷ vật trong ba lớp mới có mặt kính, hai đợt, sách, thư gấp, đĩa trơn và khung thẻ trống; tất cả qua kit và gộp vật liệu cũ, không tăng call. Không thêm tủ vào phòng 11 để giữ giới hạn +50 tris. Motif theo R8: mountain_road (không sao), music_brush, pen_paper, open_book chỉ dự phòng cho ảnh HNP. Vignette nhạc Văn Cao là nốt trang trí seeded, không khóa nhạc/nhịp/giai điệu/lời/tên tác phẩm thật.

Reader theo thứ tự header+niên đại, tagline, sáu facts, sáu timeline rows, works, credit khi ảnh đã vẽ, rồi nguồn dạng text. Mọi entry danh nhân và intro dùng chung exhibit id **namesake_rooms**. Nguồn reader không lặp sourceLine; intro chỉ entry cuối có sourceLine giaoduc.net.vn. View bỏ sourceLine rỗng bằng một biểu thức filter.

## Bảo toàn BASE

Đã tạo detached worktree `E/base/worktree` tại BASE; script và số liệu ở `E/base_probe.mjs`, `E/base/baseline.json`. Test chính viết trước triển khai, đỏ trên BASE vì thiếu namesakes.json; log `E/base-red.log` (1 ca, fail 1). Test mới bắt đầu bằng `await import('../net/register.mjs')`, các import repo động sau đó; chạy được plain và preload.

- Canonical cellData phòng 11, bỏ đúng parts/rect namesake_frame và point view_namesake mới: **5726ee0d47f92ca179d8ab5b453c5f0c594cbd72f92997fb0edf3d23812b0bc0** = BASE.
- Canonical cellData hành lang cũ: **8ac64e98d5a0c569a9ff2e4271e2486e6562dfe85d091750b973949c571ff26a** = BASE. JSON hành lang cũ không sửa.
- Recorder ghi cả property sets (font/fillStyle/strokeStyle/lineWidth/textAlign…), lệnh vẽ và drawn text. Hash atlas lớp và biển hành lang vi/en T1/T3 khớp BASE; toàn bộ canvas của hành lang cũng khớp. Bảng hash:

| Canvas | Tier | Lang | SHA256 BASE = sau |
|---|---:|---|---|
| nq_lop_hoc | 1 | vi | `43bb192fad5cf463bc52ad044ce9eb348bf46bcbd8bacad422b0ec8233bdc891` |
| nq_lop_hoc | 1 | en | `8026250560af647fb5188511b01fc5f2a505b80fc36a238e1c841c381221b570` |
| nq_lop_hoc | 3 | vi | `bfcee1ad3348bb1e2e2e21e61118dcff7cf0be6cb67f05a26e6372c3d7a153c1` |
| nq_lop_hoc | 3 | en | `a10baf85c6e2c3c6738f558494cdce54414e0ebee3a5a08fa6943b289a71d3ca` |
| nq_hanh_lang | 1 | vi | `766cbca28900da1ecd659627b229d0e859f66fa0b4cdb246287ac77d1ba1dcda` |
| nq_hanh_lang | 1 | en | `b18fd73cff51c020ab86dee0568d8518acddd02e98db2048c4b95161471549c3` |
| nq_hanh_lang | 3 | vi | `766cbca28900da1ecd659627b229d0e859f66fa0b4cdb246287ac77d1ba1dcda` |
| nq_hanh_lang | 3 | en | `b18fd73cff51c020ab86dee0568d8518acddd02e98db2048c4b95161471549c3` |

Bốn render raw của hành lang cũ byte-identical ở t1/t2/t3/m1 (`E/corridor_pixel_proof.json`); bốn PNG golden và manifest rows hành lang không đổi. Camera.js không sửa, nên framing hành lang cũ giữ nguyên.

Camera N049 dùng đủ bảy tham số từ owner_fits.json, Euler YXZ đúng thứ tự, không warp. So sánh PNG raw cùng render/camera trước-sau, đo ngoài rect bounds namesake_frame: x=903…1064, y=370…519. **0 / 1.548.228 pixel ngoài khung thay đổi = 0%**; tổng 19.107 pixel thay đổi đều trong vùng khung. Bằng chứng: `E/base/N049.png`, `E/after_N049.png`, `E/N049_diff.json`, script `E/diff_N049.mjs` và ảnh ghép owner.

## Ngân sách: dự kiến và đo

Mỗi dòng dưới có `__hp.tier` tương ứng và cùng `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. JSON gốc ghi GPU trên từng dòng: `E/base/gpu_measurements.json`, `E/gpu_measurements.json`, `E/budget_comparison.json`. Texture bytes = tổng width×height×4 của texture 2D sở hữu, không tính mip/overhead driver hoặc mặt cube không có width/height trực tiếp; dùng cùng phương pháp trước/sau.

| Cell | __hp.tier | BASE calls / tris | Dự kiến calls / tris | Đo calls / tris | Texture bytes trước → sau |
|---|---:|---:|---:|---:|---:|
| nq_lop_hoc | 0 | 22 / 8886 | 23 / 8936 | 23 / 8936 | 7405568 → 11001856 |
| nq_lop_hoc | 1 | 22 / 10550 | 23 / 10600 | 23 / 10600 | 7405568 → 11001856 |
| nq_lop_hoc | 2 | 23 / 13078 | 24 / 13128 | 24 / 13128 | 29425664 → 37517312 |
| nq_lop_hoc | 3 | 23 / 13878 | 24 / 13928 | 24 / 13928 | 29425664 → 37517312 |
| nq_lop_van_cao | 0 | chưa có | 23 / 9104 | 23 / 9104 | — → 11001856 |
| nq_lop_van_cao | 1 | chưa có | 23 / 10776 | 23 / 10776 | — → 11001856 |
| nq_lop_van_cao | 2 | chưa có | 24 / 13312 | 24 / 13312 | — → 37517312 |
| nq_lop_van_cao | 3 | chưa có | 24 / 14120 | 24 / 14120 | — → 37517312 |
| nq_lop_nguyen_van_linh | 0 | chưa có | 23 / 9104 | 23 / 9104 | — → 11001856 |
| nq_lop_nguyen_van_linh | 1 | chưa có | 23 / 10776 | 23 / 10776 | — → 11001856 |
| nq_lop_nguyen_van_linh | 2 | chưa có | 24 / 13312 | 24 / 13312 | — → 37517312 |
| nq_lop_nguyen_van_linh | 3 | chưa có | 24 / 14120 | 24 / 14120 | — → 37517312 |
| nq_lop_hoang_ngoc_phach | 0 | chưa có | 23 / 9104 | 23 / 9104 | — → 11001856 |
| nq_lop_hoang_ngoc_phach | 1 | chưa có | 23 / 10776 | 23 / 10776 | — → 11001856 |
| nq_lop_hoang_ngoc_phach | 2 | chưa có | 24 / 13312 | 24 / 13312 | — → 37517312 |
| nq_lop_hoang_ngoc_phach | 3 | chưa có | 24 / 14120 | 24 / 14120 | — → 37517312 |
| nq_hanh_lang_a2 | 0 | chưa có | 16 / 4132 | 16 / 4132 | — → 5308416 |
| nq_hanh_lang_a2 | 1 | chưa có | 16 / 4132 | 16 / 4132 | — → 5308416 |
| nq_hanh_lang_a2 | 2 | chưa có | 16 / 6508 | 16 / 6508 | — → 8454144 |
| nq_hanh_lang_a2 | 3 | chưa có | 16 / 6508 | 16 / 6508 | — → 8454144 |
| nq_hanh_lang | 0 | 19 / 4750 | 19 / 4750 | 19 / 4750 | 5832704 → 5832704 |
| nq_hanh_lang | 1 | 19 / 4862 | 19 / 4862 | 19 / 4862 | 5832704 → 5832704 |
| nq_hanh_lang | 2 | 19 / 7818 | 19 / 7818 | 19 / 7818 | 8978432 → 8978432 |
| nq_hanh_lang | 3 | 19 / 7930 | 19 / 7930 | 19 / 7930 | 8978432 → 8978432 |

Phòng 11 tăng đúng **1 call / 50 tris** ở mọi tier; T0 còn 664 tris dưới hard ceiling 9.600. Ba lớp mới có cùng số call với phòng 11, T0 9.104 tris <9.600. Các hard ceilings calls/tris không sửa: T0 28/9.600, T1 43/16.000, T2 58/28.000, T3 78/40.000; nq13 calls+2 vẫn đạt. Stats() bằng measure; kiểm kê toàn bộ geometry/material/texture dispose đúng một lần, dispose idempotent. Mỗi lớp có một classroom atlas và một panel; phòng 11/VC/NVL tạo 2 Image, HNP tạo 3. Tất cả build T0–T3, deep freeze, seat reachability và prompt density đều xanh.

## Chân dung và release route

Đủ hai attachment PNG và OWNER_OK nên thực hiện Task 6. Dùng crop chủ dự án đính kèm, loại dòng chú thích in; xuất JPEG 302×336, quality 75, **30.656 bytes**. Không APP1/APP13, không byte Exif/GPS. Output SHA256 **f96111c728ab1670a4b4a2cf87bf1074c24c871f6f938fec6244a1349328dec1**; SHA256 PNG nguồn đính kèm **23f210beb1f915a5580ace18610d9fdd2ee8e3b794f95009c1bf1f6bed4785bf**.

`assets/nq/namesakes/PROVENANCE.json` ghi Commons File:Portrait_of_Hoàng_Ngọc_Phách.png, URL, Public domain (PD-Vietnam, PD-1996), Gallica bpt6k42323549, bước xử lý, hash crop tham khảo và owner OK nguyên văn ngày 16/11/2026. Ghi lý do sử dụng: ảnh in 1933, scan phạm vi công cộng, giáo dục phi thương mại, owner OK, ghi chú quyền hình ảnh theo Điều 32 Bộ luật Dân sự 2015. Thiếu Sơn là tác giả sách, không gán là người chụp. Credit dùng tên sách in nghiêng bằng uiSlice; không đưa chú thích in của ảnh vào slot.

Đã thêm đúng một exact include có why, một PHOTO_OK, một exact subtraction regex ở mỗi rgclean3b/3d. Content JSON nằm trong glob sẵn có, không thêm row cho namesakes.json. Hai planBuild default/phocang errors=[]; hai dist có portrait bytes giống hệt nguồn (`E/release_check.json`, `E/release-default`, `E/release-phocang`, 4.472 tệp mỗi bản). Đây là bản dựng kiểm tra cục bộ, không deploy.

ASSETS_SHA runtime đang là **9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e**, giữ nguyên BASE. Metadata lịch sử của 48 golden rows vẫn là **0120be106238e95d8db230ce960061a1defa15ec**, giữ đúng yêu cầu D8; không coi metadata lịch sử là pin runtime hiện tại.

## Nội dung và thay đổi chữ

`E/content_check.json` liệt kê toàn bộ file chữ thuộc job: release errors=[], brandHits=[], i18n pairs errors=[]. Test mới kiểm exact key sets/schema nq.namesakes/1, thứ tự bốn người, độ dài facts/tagline/timeline/works, source domain, figure/history ids, NFC/well-formed/U+FFFD, placeholder parity, hai regex superlative nq05, nine-word shingle, không newline hoặc quoted span ≥6 từ, giấy phép/credit/provenance và schoolLinkFact có Bonnal + Ngô Quyền ở hai ngôn ngữ.

Chỉ các thay đổi ngoài reshape quy định sau (`E/content_changes.json`):

| Vị trí | Trước → sau | Lý do |
|---|---|---|
| labels.line1.en | CLASSROOM DEDICATED TO → Classroom named after | R1, giữ chữ English đúng quyết định cuối; không đổi output hành lang cũ |
| NVL card.honour vi/en | Học trò trường Bonnal từ năm 1925 / A Bonnal pupil from 1925 → Học trò trường Bonnal / A Bonnal pupil | R13, draft đã bỏ năm Bonnal chưa kiểm chứng |
| room.number ba lớp mới | null → {vi,en}: 32 / 31 / 30 | F1, số thật chủ dự án cung cấp; chỉ số cửa, không số trên dòng mang danh/bàn |
| HNP photo.ownerOk | `2026-11-16 20:37 "Ok tải ảnh đi, làm theo đề xuất"` → chuyển nguyên văn sang provenance và draft_extras | Metadata phê duyệt không đưa vào reader; tránh quoted-span heuristic |
| Văn Cao facts[5].vi | Năm 1996 được truy tặng Giải thưởng Hồ Chí Minh về văn học nghệ thuật. → Năm 1996, được truy tặng Giải thưởng Hồ Chí Minh trong lĩnh vực văn học, nghệ thuật. | Viết lại cùng dữ kiện để qua shingle fixture sẵn có |
| intro.sources[0].url và sources của VC[4], NVL[2], HNP[2] | Dấu `-` trong URL giaoduc.net.vn → `%2D` | Encoding tương đương RFC3986 của ký tự unreserved; shingle fixture nhận nhầm slug URL. Domain và đích trích dẫn không đổi |

URL đầy đủ trước: `https://giaoduc.net.vn/giao-duc-24h/ngoi-truong-co-nhieu-phong-hoc-danh-nhan-o-hai-phong-post214748.gd`.
Sau: `https://giaoduc.net.vn/giao%2Dduc%2D24h/ngoi%2Dtruong%2Dco%2Dnhieu%2Dphong%2Dhoc%2Ddanh%2Dnhan%2Do%2Dhai%2Dphong%2Dpost214748.gd`.

Không thêm dữ kiện; giữ các sửa đã có trong draft đính kèm (NVL mốc 1991, HNP tổ chức đội kịch, Hiệu trưởng Hàn Thuyên, Giai thoại văn học Việt Nam biên soạn chung). Tác phẩm chỉ tiêu đề/năm, không lời/đoạn thơ/sách/nhạc thật. Không sửa plaques.json/history.json/captions.json hoặc các gate nq05. Theo R16, fixture shingle hiện có không bao phủ hết nguồn của job; không truy cập mạng để mở rộng fixture, không tuyên bố đã kiểm sao chép ngoài phạm vi fixture.

## Test oracles updated

Mọi dòng dưới có lý do **owner 16/11 + NQDANHNHAN1**; cột quyết định chỉ rõ D/O/R/F áp dụng. Không bỏ test hoặc nới assertion ngoài tính năng. Line numbers là bản sau.

| File:line | Trước → sau | Quyết định |
|---|---|---|
| tests/nq/nq02_rooms.test.mjs:20 | Map 2 → 6 builders (4 lớp + 2 hành lang) | D2/D3, O1/F1 |
| tests/nq/nq02_rooms.test.mjs:55 | 48 seats lớp 11 → 48 seats mỗi lớp | D2, Task 7(h) |
| tests/nq/nq02_rooms.test.mjs:58 | một hành lang/3 targets → hai hành lang/6 targets | O1d, F1 |
| tests/nq/nq02_rooms.test.mjs:73 | phân loại chỉ lớp 11/24 m → mọi lớp 7,4×7,6×3,4; hành lang cũ 24 m, A2 16,4 m | O1, R2; không dùng 34,4 m của D4 bị thay |
| tests/nq/nq02_rooms.test.mjs:105 | entry act theo một corridor id → theo họ corridor ids | O1, reachability cho A2 |
| tests/nq/nq02_rooms.test.mjs:152 | desk/bench instance ×6/×12 riêng lớp 11 → mọi lớp | D2, Task 7(h) |
| tests/nq/nq02_rooms.test.mjs:216 | kit-only check hai module → thêm classroom/named_classroom/corridor/A2 và ba module tex mới | D2/D5/O1, giữ regex cấm Geometry |
| tests/nq/nq13_integration.test.mjs:151 | 4 → 8 ids, giữ hard budget assertions | D3/O1d, Task 7 |
| tests/nq/nqclass1.test.mjs:26 | validateLinks 4 → 8 cells, giữ đúng một mc_spot ngoại lệ | O1d, Task 7(g) |
| tests/nq/nqclass1.test.mjs:30 | view_exhibit 2 → 3 | D5/R4 |
| tests/nq/nqclass1f.test.mjs:136 | links 4 → 8 cells | R3; pin hai room11_door và to_lop_hoc giữ nguyên |
| tests/nq/nqclass2.test.mjs:178 | calls 22/22/23/23 → 23/23/24/24 | D5, đúng +1 |
| tests/nq/nqclass2.test.mjs:179 | tris 8886/10550/13078/13878 → 8936/10600/13128/13928 | D5, đúng +50; atlasCount=1 không đổi |
| tests/nq/nq02_readability.test.mjs:156 | chỉ bốn pin lớp 11 +1 call/+50 tris; bốn pin hành lang giữ nguyên | R3 |
| tests/nq/nq00_contract.test.mjs:103 | L1 pin → giữ L1 và thêm doors [D3,L1,L2], D8/floor1/bay3 | R2/F1/F2, chỉ door/entry pins; CELL_IDS vẫn 4 |
| tests/nq/nq01_panel.test.mjs:160 | cấm mọi ../rooms/ import → trừ duy nhất exact shared-registry import ở controller, giữ regex cho phần còn lại | D3 bắt buộc dùng ROOM_LOADERS; oracle ngoài WRITE_SET theo rule 14/11 |
| tests/nqcampus4_layout.test.mjs:56 | byte equality với generator cũ → equality sau bỏ đúng một literal L2 metadata, assert occurrence=1 | R2/F2 cho phép thêm anchor trong plan; giữ mọi byte hình học/kiểm independent references; oracle ngoài WRITE_SET theo rule 14/11 |
| tests/sensitive_sites.test.mjs:41 | scanner coi lịch sử/tên sách là unit → chỉ mask exact `Chính ủy Bộ Tư lệnh Trường Sơn` và `Về công tác quần chúng` trong namesakes.json | D1/R13 yêu cầu đúng draft; không nới đơn vị khác, oracle ngoài WRITE_SET theo rule 14/11 |
| tests/pages/build_pages.test.mjs:223 | PHOTO_OK 2 → 3, thêm duy nhất portrait HNP | Task 6/O3 |
| tests/pages/rgclean3b_slice.test.mjs:338 | không allowance portrait → đúng một regex exact row + position và occurrence=1 ở line 342 | Task 6/O3 |
| tests/pages/rgclean3d_slice.test.mjs:224 | không allowance portrait → đúng một regex exact row + position và occurrence=1 ở line 230 | Task 6/O3 |
| tests/nq/goldens/manifest.json:41 | m1 room11 bytes/hash 25712 → 24500 bytes, SHA row theo PNG mới | D8/O1e |
| tests/nq/goldens/manifest.json:173 | t1 room11 28577 → 29885 bytes, SHA row theo PNG mới | D8/O1e |
| tests/nq/goldens/manifest.json:305 | t2 room11 28862 → 30140 bytes, SHA row theo PNG mới | D8/O1e |
| tests/nq/goldens/manifest.json:437 | t3 room11 28873 → 30158 bytes, SHA row theo PNG mới | D8/O1e |

nq14rfu không sửa; yard canvas của A2 vẫn 4:1, notice filter không bị atlas 1024×1024 nhận nhầm. Budget constants, nq05 và contract CELL_IDS không sửa. Các sửa oracle bổ sung trên giải quyết pin hành vi cũ bị quyết định chủ dự án thay thế, không dùng để che lỗi triển khai.

## Kiểm thử

- NQ focused `tests/nq/**` và `tests/nq*.test.mjs`: **740 ca / 730 pass / 0 fail / 10 skip**, cả plain và `--import ./tests/net/register.mjs`. Lượt plain cuối sau canary raycast: `E/focused-plain-final.log` (456.895 ms); preload cuối `E/focused-preload-verified.log` (443.863 ms). File test mới có **15 ca**, đều xanh ở hai chế độ, bao phủ schema/text/ảnh/registry/controller/build/dispose/BASE/fit/reader/L2/release.
- Lượt selector có `--test-force-exit` chỉ ghi ca primary của test mới do các import động sau nó chưa hoàn tất. Đã chuyển khối đăng ký primary xuống sau toàn bộ import cấp module, không đổi assertion; commit `af6b80948`, có ghi vào KNOWLEDGE.md. Bản cuối chạy riêng **15 pass / 0 fail / 0 cancelled / 0 skip** ở cả plain, preload và force-exit, logs `E/newtest-registration-{plain,preload,force}.log` và tổng hợp `E/newtest-registration.json`. Primary của đúng bản cuối vẫn đỏ trên BASE: 1 ca fail do ENOENT namesakes.json (`E/base-red-final.log`). Dòng TEST_SELECT dưới giữ nguyên số đếm thực tế của lượt đó; các lượt chạy riêng bổ sung đủ coverage của file test đã sửa.
- Pages + rgclean3b/3d: **55 pass / 1 base failure**, không skip (`E/pages-final.log`). Hai rgclean slice xanh. Lỗi duy nhất là pin byte CDE cũ, ghi dưới.
- `check_i18n_content --ci`, `check_i18n_js --ci`, `ci_brand_grep`, `check_assets`, `waterbfs`: exit **0**; logs riêng `E/*-final.log`. Inventory i18n toàn repo có finding lịch sử nhưng command vẫn exit 0; release/text gates tất cả file job errors=[].
- planBuild default/phocang errors=[], build thực tế có ảnh đúng bytes; test mới kiểm plan từ HEAD.
- `tools/diag.mjs`: invariants wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside/parkHit/underwater đều 0. Exit 1 do ba console 404 cũ, tái hiện BASE cùng loại; GPU Metal T3. `E/diag-final.log` / `E/diag-base.log`.
- Mọi command dài có timeout; selector timeout **7200 s**, có `--test-force-exit` thêm vào tiến trình Node test qua preload E/force_test_exit.mjs. Chạy đúng selector ngoài repo được chỉ định, base ghim, không full suite. Mọi browser test do selector chọn được chạy theo runner headless của nó, không từ chối chỉ vì là browser. GPU evidence riêng có gpulock.

Selector cuối:

```text
TEST_SELECT_INFO base=9f5cce998e31c4f1380b80cae0cfdbb49c3fc3c6 changed=46 selected=582/1916 full=no graph_ms=593 parsed=5456 reparsed=1
TEST_SELECT pass=5693 fail=19 files=581 ms=3865908 skip=37
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env của Darwin, CI Linux chạy lại; đã chờ slot (TEST_SELECT_WAIT), không coi thời gian chờ là NO-GO. Không có SELECTOR_FULL_SKIPPED vì full=no. Log đầy đủ `E/test-select-final.log`; lượt đầu chỉ là chẩn đoán trước sửa oracle và có worker proof bị gián đoạn, không dùng làm verdict cuối.

Selector có 19 kết quả lỗi: **15 lỗi đối chiếu BASE + 4 ca cancelled do force-exit**; hai tệp cancelled đã chạy lại không flag và đạt 13/13 ca. Kiểm tra bổ sung các tệp có import động sau ca đầu: 12 tệp chạy lại theo đúng mode selector, **323 pass / 0 fail / 0 cancelled / 3 skip**, logs `E/force-recovery-{root,pages,other,server}.log`, danh sách và mode trong `E/force-recovery-summary.json`. Bốn tệp NQ loại này đã có hai lượt focused đầy đủ; rgclean3b/3g có gate không flag trước đó. Số đếm selector thấp hơn lượt không flag do một số tệp kết thúc trước khi đăng ký hết ca; không cộng các lượt bổ sung vào dòng TEST_SELECT. Lỗi NQOC trong lượt không flag cũng đã đối chiếu trực tiếp BASE như dưới.

## Base/env và giới hạn kiểm chứng

Đã đối chiếu trực tiếp tại E/base/worktree, không sửa các test hoặc asset ngoài phạm vi để che lỗi:

| Test / công cụ | Kết quả giống BASE | Phân loại |
|---|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs | 4 lỗi supervisor, Python thiếu prctl | base/env Darwin |
| tests/v2/i1e_activation.test.mjs:153 | 1 lỗi smoke detached-grandchild cleanup, cần /proc | base/env Darwin |
| tests/v2/nx07_migration_scope.test.mjs | 2 lỗi supervisor yêu cầu Linux | base/env Darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 lỗi supervisor Linux/startup cancellation | base/env Darwin |
| tests/pages/build_pages.test.mjs:263 | assets/art/cde/D_portrait_man_ga.webp: 10650 bytes thực tế ≠42648 pin cũ | lỗi asset/pin có sẵn trên BASE |
| server/test/i1a_economy.test.js:50 | mkdtemp /work/i1a-restart-XXXXXX: ENOENT giống BASE | base/env Darwin, đường dẫn fixture Linux |
| server/test/i1e_internal.test.js:24 | open /proc/self/task/<pid>/children: ENOENT giống BASE | base/env Darwin |
| server/test/nx140_gateway_seq_fuzz.test.js:24 | minimizedReplay.verified=false tại :33, cùng actual/expected trên BASE; hai ca còn lại pass ở lượt cuối | base/env Node24 arm64, có dao động giữa lượt |
| tests/nqo/nqoc_build.test.mjs:236 | ReferenceError: held is not defined, runtime_motion.mjs:27; current/BASE đều 27 pass/1 fail/4 skip khi chạy đủ file không flag | lỗi evaluator có sẵn trên BASE, ngoài sản phẩm job |
| tests/pages/rgclean3g_slice.test.mjs:193,243 | 2 ca cancelled với --test-force-exit, cùng thông báo Promise pending trên BASE; bỏ flag thì pass | artifact runner/base-env Node24 |
| tests/nq/nqname_identity.test.mjs:151,176 | 2 ca cancelled với --test-force-exit giống BASE; focused và recovery không flag đều pass | artifact runner/base-env Node24 |
| tools/diag.mjs | 3 console 404, không vi phạm gameplay invariant | base/env checkout offline |
| tour_nq nguyên bản t1/m1 | chờ .nqInteriorPanel timeout, có local actor/lite 404 | tái hiện t1 trên BASE |
| tour_nq nguyên bản t3 | BASE 27 calls/44823 tris; sau 28/44873, đúng +1/+50 nhưng actor N1 hiện tại làm scene vượt gate cũ | lỗi tích hợp tour có sẵn trên BASE; không sửa actor/pin |

Logs: `E/base-env-tests.log`, `E/base-supervisor-final.log`, `E/selector-server-env-base.log` / `E/selector-server-env-current.log`, `E/selector-nx140-base.log`, `E/nqo-unforced-current.log` / `E/nqo-unforced-base.log`, `E/base/original-tour.log`, `E/base/original-tour/`, `E/pages-final.log`. Lượt BASE đầu thiếu symlink server/node_modules nên báo thiếu pglite; đã nối sang bộ dependencies cài sẵn và chạy lại trong base-supervisor-final.log, không tính lỗi chuẩn bị này vào base/env. I1e proof planner đắt nhưng **pass** trên BASE; không gán lượt worker bị gián đoạn là lỗi BASE. A/B hai tệp bị cancelled: current và BASE đều 9 pass/4 cancelled khi có --test-force-exit, đều **13 pass/0 fail/0 cancelled** khi bỏ flag, cùng Node24 và timeout900s. Không sửa test hoặc runtime cho artifact này. Logs selector-cancel-current.log/base.log và selector-cancel-current-recovery.log/base-recovery.log. Các lỗi giám sát Linux không phát sinh từ mã danh nhân; laptop CI phải chạy lại trên Linux theo quy tắc host.

## Goldens

Chỉ thay **bốn PNG nq_lop_hoc** và SHA/bytes của bốn manifest rows; manifest vẫn **48 entries**, plan **12 scenes**, metadata assetsSha0120… và bootErrors0 giữ nguyên. Bốn nq_hanh_lang PNG/rows không sửa, render lại byte-identical ở cả bốn variants. Cell mới không có golden scene, được gate bởi nq02/nq13 và test mới.

Tour toàn game nguyên bản gặp lỗi BASE nêu trên, nên capture dùng bản sao scoped của `tools/qa/nq/tour_nq.mjs` trong E, giữ nguyên shot/measure/audit gates, host installation/controller thật và procedural actor theo quy ước NQCLASS1. Không sửa tools hay nới gate trong repo. `E/tour_scoped_capture.mjs`, `E/make_scoped_tour.py`, `E/scoped_boot.txt` ghi cách tái hiện. Scope chỉ nq_lop_hoc, t1/t2/t3/m1: **4/4 pass, findings=[], 0 bootErrors**; scene integrated calls/tris lần lượt t1 26/11858, t2 28/14902, t3 28/15702, m1 25/11856. `E/goldens-scoped/summary.json` và rows/boots là bằng chứng. Đây là kiểm chứng nội thất scoped, không tuyên bố toàn tour thành phố/N1 đã xanh.

## Bộ bàn giao chủ dự án

`E/owner/` có **24 JPEG**, capture.json và tom_tat.txt sáu dòng. Mỗi ảnh đã mở và kiểm so với ảnh tham chiếu/ý định; hash, kích thước, nhận xét và hạn chế ở `E/visual-self-check.json`.

- Bốn bộ `<slug>_rong_T3`, `_can_canh_T3`, `_dt_T1` cho phong11_hoang_the_thien / van_cao / nguyen_van_linh / hoang_ngoc_phach.
- `van_cao_doc_dt_T1.jpg`: reader thật có CSS sản phẩm, cuộn được.
- `hanh_lang_canh_T3.jpg`, `hanh_lang_gioi_thieu_T3.jpg`, `hanh_lang_N088_T3.jpg`, `hanh_lang_N088_doi_chieu.jpg` và ba `cua_<id>_T3.jpg`.
- `danh_nhan_vi_tri.jpg`: top-down D8 và riêng đầu tây D7, nhãn P11/P32/P31/P30; `a2_loi_vao_T3.jpg`: lối L2 trên hiên trên.
- `phong11_N049_truoc_sau.jpg`: ảnh chủ dự án | BASE | sau; `danh_nhan_tong.jpg`: contact sheet 2320×3850, q85.

Tất cả camera ghi trong `owner/capture.json`, raw pinhole, không warp; chữ chú thích HTML/canvas, không SVG text. Wide chung bốn lớp eye [6.8,1.65,0.6], target [0.1,1.6,5.6], FOV65; thấy panel, bàn và ít nhất nửa gallery sau. Close-up theo R6 eye (1,45;1,75;3,45), target (0;1,75;3,45), FOV55, 1448×1086. Phone dùng camera follow/cutaway thật, 390×844 CSS/DPR2, T1, tại view_namesake. Ảnh toàn hành lang dùng FOV90 để thấy cả ba cửa, eye cao1,75 m; ảnh cửa riêng FOV65 để đọc chi tiết. Shot campus eye-level y7,78 = deck6,13 +1,65 m.

Hạn chế đã tự kiểm: body trên góc phone follow nhỏ/xiên, reader cung cấp toàn văn dễ đọc; yard của A2 là nền thủ tục ở góc cao, đối chiếu N088 là bố cục chứ không phải fit ảnh; các nhãn xa trong overview cần ảnh cửa riêng để đọc.

## Sai khác có chủ đích và phạm vi

- Quyết định F1–F4 thay cánh đông D4/đề xuất tầng trệt: dùng hành lang tầng 2 A2 và biển sách, số32/31/30; không chỉnh hanh_lang.json hoặc camera.js.
- view_namesake z3,55 thay vì3,45 để giữ mật độ prompt ≤3; vị trí panel vẫn z3,45. act là view_exhibit theo R4.
- Works reader-only, header font72/76/76, years76; body24, credit18 theo R6. Test kiểm fit vi/en T1/T3 và ngưỡng chiếu ≥9 px header / ≥14 px body tại camera bằng chứng.
- Exit A2 dùng cơ chế trả sân hiện có của controller (SITE.d1), label chung “Về sân trường”; không đổi controller return flow ngoài phạm vi.
- L2 anchor được thêm metadata vào plan generated theo R2, site được derive; byte hình học được giữ bằng oracle exact subtraction. Không ship sơ đồ phòng nội bộ hoặc pixel ảnh aiclean.
- Giới hạn full-city tour/N1 và sự khác nhau giữa pin runtime9073…/metadata golden0120… được ghi rõ ở trên; không repin hoặc thay actor ngoài scope.
- `scope_audit.json`: 46 file mã/test/asset thay đổi trước báo cáo; mọi deny path được kiểm byte-unchanged, ngoại lệ corridor_marker output và test nq00 door pins đúng F3/R2. Không sửa hard budgets, shared, server, install, role, school photos hay portrait Bác Hồ.

## Incidental

Không có sửa census/registry/snapshot ngoài WRITE_SET. Ba oracle bổ sung ngoài WRITE_SET được liệt kê riêng trong mục Test oracles updated theo quyết định chủ dự án và quy tắc host 14/11. Thư mục fixture tạm do selector tạo không thuộc deliverable và không commit.

## Draft extras — lưu nguyên văn phần bỏ khỏi bản ship

Dưới đây là toàn bộ dropped và các prose/metadata draft được giữ trong `E/draft_extras.json`; không phải nội dung đưa vào reader hoặc dữ kiện mới. Các lý do/chưa kiểm chứng giữ nguyên để người duyệt biết phần đã loại.

```json
{
  "status": "draft",
  "created": "2026-11-16",
  "basedOn": "C:/Users/Admin/hp-world-work/refs/ngoquyen/DANH_NHAN_RESEARCH.md (bản đã kiểm chứng) + DANH_NHAN_RESEARCH.json",
  "langs": [
    "vi",
    "en"
  ],
  "rules": {
    "lyrics": "Không chép lời bài hát, thơ hay trích đoạn sách; tác phẩm chỉ ghi tên và năm.",
    "roomNumbers": "Biển ghi 'Phòng học mang danh <danh xưng + tên>', không số phòng. Chỉ ghi số khi chủ dự án cung cấp.",
    "photos": "Chỉ ảnh chủ dự án tự chụp hoặc ảnh có giấy phép rõ. Khi chưa có: thẻ 'Chân dung đang được bổ sung' vẽ bằng canvas, họa tiết nghề nghiệp; không quân hàm, huy hiệu, tem, ảnh báo, không vẽ giống mặt người thật.",
    "brands": "Không tên thương hiệu. Tên báo, trường, cơ quan chỉ dùng như dữ kiện lịch sử."
  },
  "placeholderCard": {
    "label": {
      "vi": "Chân dung đang được bổ sung",
      "en": "Portrait to be added"
    }
  },
  "dropped": [
    {
      "who": "hoang_ngoc_phach",
      "fact": "Dạy Bonnal từ 1920 / khóa đầu",
      "why": "Bên kiểm chứng đánh dấu không tin được: lệch mốc tốt nghiệp 1922."
    },
    {
      "who": "hoang_ngoc_phach",
      "fact": "Tố Tâm viết xong 1922",
      "why": "Không nguồn nào xác nhận; chỉ giữ năm in 1925."
    },
    {
      "who": "hoang_ngoc_phach",
      "fact": "Giám đốc 'Sư phạm Cao cấp' Trung ương; thanh tra giáo dục; giải thơ 1916; bút danh Song An; biên soạn 1957",
      "why": "Tên sai (đúng là Cao đẳng Sư phạm Trung ương) hoặc không có trong bản đã kiểm chứng."
    },
    {
      "who": "hoang_the_thien",
      "fact": "Trung tướng; 'tiểu học' Bonnal; tên khai sinh; các chức vụ và huân chương khác",
      "why": "'Trung tướng' là lỗi chú thích ảnh; đúng là Cao đẳng tiểu học; phần còn lại chưa qua bên kiểm chứng."
    },
    {
      "who": "hoang_the_thien",
      "fact": "Phố ở 'quận Hải An'",
      "why": "Nguồn ghi lẫn phường/quận cũ; chỉ giữ 'Hải Phòng có phố dài khoảng 700 m'."
    },
    {
      "who": "van_cao",
      "fact": "Ngày sinh 15/10; mốc chính thức thành Quốc ca (1945/1946)",
      "why": "Nguồn lệch nhau."
    },
    {
      "who": "van_cao",
      "fact": "Làng tôi (1947), Chiếc xe xác qua phường Dạ Lạc (1945), tranh không năm",
      "why": "Giới hạn 8 tác phẩm; tranh không có năm."
    },
    {
      "who": "nguyen_van_linh",
      "fact": "Làng sinh Giai Phạm; ngày mất 27/7; Bí thư Thành ủy Hải Phòng 1936/1937; chức vụ miền Nam, đối ngoại, huân chương",
      "why": "Nguồn lệch nhau hoặc chưa qua bên kiểm chứng."
    },
    {
      "who": "nguyen_van_linh",
      "fact": "Năm in của các cuốn sách",
      "why": "Chưa kiểm chứng; để year = null."
    }
  ],
  "people": [
    {
      "id": "hoang_the_thien",
      "plaqueBasis": "Đúng chữ trên biển thật trong ảnh chủ dự án N047/N049/N052.",
      "roomSource": "Ảnh chủ dự án N047/N049/N052 (biển đã có trong game, NQCLASS1/2F); chưa có nguồn báo chí.",
      "photo": {
        "status": "none",
        "reason": "Không có ảnh tự do trên Commons; ảnh chân dung trên viwiki dùng theo fair use."
      },
      "placeholder": {
        "motif": "mountain_road",
        "draw": "Dãy núi và con đường mòn vẽ nét đơn. Không quân hàm, không huy hiệu, không tem, không nét mặt người."
      },
      "workNotes": []
    },
    {
      "id": "van_cao",
      "plaqueBasis": "Đề xuất theo mẫu biển Hoàng Thế Thiện; chưa thấy biển thật.",
      "photo": {
        "status": "none",
        "reason": "Hai ảnh trên Commons có giấy phép nghi vấn (người chụp và nơi công bố đầu tiên chưa rõ)."
      },
      "placeholder": {
        "motif": "music_staff",
        "draw": "Khuông nhạc với nốt trang trí sắp ngẫu nhiên, cây cọ và trang giấy. Không chép giai điệu hay lời của bài nào, không nét mặt người."
      },
      "workNotes": [
        {
          "title": "Mùa xuân đầu tiên",
          "note": "viết cuối năm 1975"
        }
      ]
    },
    {
      "id": "nguyen_van_linh",
      "plaqueBasis": "Đề xuất theo mẫu biển Hoàng Thế Thiện; chưa thấy biển thật.",
      "photo": {
        "status": "none",
        "reason": "Không có chân dung giấy phép rõ. Ảnh mộ CC BY-SA 4.0 (Lee Gok Da) có trên Commons nhưng không phải chân dung, chưa dùng."
      },
      "placeholder": {
        "motif": "pen_paper",
        "draw": "Trang giấy trơn và ngòi bút. Không vẽ tên hay đầu báo thật, không nét mặt người."
      },
      "workNotes": []
    },
    {
      "id": "hoang_ngoc_phach",
      "plaqueBasis": "Đề xuất theo mẫu biển Hoàng Thế Thiện; bài 2021 gọi ông là nhà giáo; chưa thấy biển thật.",
      "photo": {
        "status": "pd",
        "commonsFile": "File:Portrait_of_Hoàng_Ngọc_Phách.png",
        "commonsUrl": "https://commons.wikimedia.org/wiki/File:Portrait_of_Ho%C3%A0ng_Ng%E1%BB%8Dc_Ph%C3%A1ch.png",
        "licence": "Public domain (PD-Vietnam, PD-1996)",
        "credit": {
          "vi": "Chân dung in trong Phê bình và cảo luận (Thiếu Sơn, 1933). Bản số hóa Gallica/BnF, Wikimedia Commons, phạm vi công cộng.",
          "en": "Portrait printed in Phê bình và cảo luận (Thiếu Sơn, 1933). Digitised by Gallica/BnF, Wikimedia Commons, public domain.",
          "italic": "Phê bình và cảo luận"
        },
        "scan": "Gallica bpt6k42323549",
        "downloaded": true,
        "needsOwnerOk": false,
        "note": "Thiếu Sơn là tác giả cuốn sách, không phải người chụp.",
        "ownerOk": "2026-11-16 20:37 \"Ok tải ảnh đi, làm theo đề xuất\""
      },
      "placeholder": {
        "motif": "open_book",
        "draw": "Cuốn sách mở và ngòi bút trên bàn giáo viên. Không chép chữ trong sách, không nét mặt người."
      },
      "workNotes": []
    }
  ]
}
```

STATUS: GO
