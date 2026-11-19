# NQENTER1 — báo cáo bàn giao

Job ngày 19/11/2026; báo cáo cập nhật 00:07:18 20/11/26. Nhánh `mac/NQENTER1`; base cố định `32ef7417e4f04e4e05337fb98557b674cb937056`. Không dùng ref noibo. Không push, deploy, release hay thay đổi server. Không có child agent.

## Kết quả

Đã hoàn thành cơ chế E/cảm ứng cho bảng 47 lối vào, gồm đủ P1–P32, ba lớp danh nhân và các phòng chức năng. Nội thất chỉ nạp khi vào, giữ nguyên camera/gesture, thoát về vị trí và cao độ vừa vào, quay mặt ra ngoài. Chưa đủ điều kiện GO: hiên tầng trên D4 bị collider của base chặn; 34 vị trí theo nhịp bay chưa được xác nhận trùng lỗ cửa thật sau khi gộp các job vỏ nhà. Đây là nhánh bàn giao để tích hợp, chưa chứng nhận “mọi cửa đều vào được”.

## Bảng phòng

Số tầng trong báo cáo là 1/2; JSON dùng floor 0/1. Tọa độ, yaw hướng ra, nhãn vi/en, cell id và ảnh từng cửa có trong [bảng 47 ảnh](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/index.html) và [CSV đầy đủ](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/entries.csv). JSON phát hành: `content/nq/entries.json`. Mỗi cửa đôi chỉ có một entry. Kiểm tra khoảng cách 3D giữa mọi cặp entry ≥ 1,2 m.

| Khối / tầng | Loại và số lượng | Phòng |
|---|---|---|
| D1/1 | library: 2; hall: 3 | D1-1, D1-2, D1-3, D1-4, D1-5 |
| D2/1 | gym: 1 | gym |
| D4/1 | office: 3 | D4-1, D4-2, D4-3 |
| D4/2 | office: 3 | D4-4, D4-5, D4-6 |
| D6/1 | classroom: 4 | P6, P7, P8, P9 |
| D6/2 | classroom: 4 | P27, P26, P25, P24 |
| D7/1 | classroom: 7; health: 1 | P10, P11, P12, P13, P14, P15, P16, health |
| D7/2 | classroom: 7 | P23, P22, P21, P20, P19, P18, P17 |
| D8/1 | classroom: 5 | P1, P2, P3, P4, P5 |
| D8/2 | namesake classroom: 3; classroom: 2 | P32, P31, P30, P29, P28 |
| J2/1 | hall: 1 | A2-1 |
| J2/2 | hall: 1 | A2-2 |

Tổng: 29 lớp thường + 3 lớp danh nhân + 5 lối hội trường + 2 thư viện + 6 văn phòng + 1 y tế + 1 nhà thi đấu = 47. D1 có 5 lỗ cửa riêng; A2 dùng host J2. Phòng P33–P46 ngoài lô chính không thuộc bảng.

Nguồn riêng qua MAC_ATTACH: SO_DO_PHONG_HOC.md, DANH_NHAN_RESEARCH.md, plan/site hiện có. Không phát hành bản đồ/ảnh tham chiếu riêng. `tools/qa/nqenter/table.mjs` dùng frame hướng ra đúng với builder và nhịp bay, không sửa js/lm. D7/D8 tầng 1 phủ đủ bốn bay cửa 1/4/7/10, cộng năm cửa D1: 13 `existing-opening`. 34 entry còn lại gắn `bay-fallback` rõ ràng. D6 tầng trên đứng trên deck, gym dùng mặt tây để tránh shell bên cạnh. P32 Văn Cao, P31 Nguyễn Văn Linh, P30 Hoàng Ngọc Phách giữ nguyên số và cell đã có trong content/nq/namesakes.json, đặt trong cánh D8; nguồn chỉ xác nhận cánh D8 và biển đầu đông xấp xỉ P31/P32, không xác nhận thứ tự ba tên theo số phòng. Phân chia D1 thành hai lối thư viện/ba lối hội trường và D4 thành ba văn phòng mỗi tầng là cấu hình client theo nhịp cửa; nguồn không xác nhận công năng của từng lỗ cửa đó.

## Nội thất và tương tác

| Loại | Nội thất mở |
|---|---|
| Lớp thường | `makeClassroom` / kit lớp học, số phòng riêng; P11 giữ nội thất hiện có |
| Lớp danh nhân | Ba loader tên danh nhân hiện có |
| Hội trường (D1/J2) | `hoi_truong.js` hiện có |
| Nhà thi đấu | Kit chung: sân, vạch hình học, trụ/rổ và ghế |
| Văn phòng | Kit chung: bàn, kệ, ghế |
| Y tế | Kit chung: giường, bàn, ghế; không có chỉ dẫn y khoa |
| Thư viện | Kit chung: kệ, sách hình học, bàn và ghế |

FNV-1a của entry id chọn 2/3 cột bàn, ba biến thể vật trang trí và bảy nhóm nét phấn; kết quả ổn định giữa phiên/tier/ngôn ngữ. Bảng lớp thường chỉ có số và nét phấn trừ nội dung người chơi đã qua bộ lọc. Atlas dịch vụ không in mã nội bộ như `gym`, `health`, `D4-1`; nhãn chức năng được hiển thị bằng bảng nội dung vi/en. Cửa sổ giữ bên đối diện cửa ra trong layout lớp; `windowFacing` ghi hướng world dự kiến, chưa phải bằng chứng bố cục cửa sổ từng phòng thật. Ánh sáng nội thất nội suy ngày/đêm, tài nguyên riêng được dọn khi thoát.

Prompt chọn duy nhất cửa gần nhất trong 2,15 m, chênh cao <1,5 m và hướng nhìn trong nón ±60°. Hành động đi qua provider/UI hiện có: E trên PC, nút context trên cảm ứng, hỗ trợ focus/aria sẵn có. Nút cảm ứng có giới hạn 20 ký tự nên ba lớp danh nhân dùng “Vào phòng 30/31/32”; PC giữ tên đầy đủ. Không tự kéo người đi ngang vào phòng. Dấu cửa sáng dùng chung atlas/mesh cũ. Cửa tham quan sân khấu cũ vẫn hoạt động; map/minimap không đổi.

Chuỗi mới đăng ký qua `contentTable`, `contentText`, `uiFormat`; canvas dùng `drawUiText`, tiêu đề DOM qua panel `setUiText` hiện có. Nội dung bảng người chơi đi qua `checkBoardText`/`userText` hiện có. Prompt dùng giao diện chuỗi HUD hiện có như hàng NQ12 (pass-through) của TEXT_RULE; không thêm sink DOM trực tiếp trong mã mới. Không sửa text gate để bỏ qua finding.

## Nạp, truyền dữ liệu và bộ nhớ

Dist proof dựng từ code commit `f78d46d80`; các commit sau chỉ bổ sung test, QA và tài liệu. Lệnh: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Dist 4.645 tệp / 1.374,2 MB, gate build hoàn tất. Exit 2 là kiểm tra đăng nhập bị `/usr/bin/false` chặn theo yêu cầu, không có gọi Cloudflare thật; log [dist-final.log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/dist-final.log).

Đo HTTP loopback không nén, fresh browser context, resource timing buffer 12.000; tổng resource không gồm document navigation (HTML không đổi); đây không phải số CDN production. Base dùng cùng dist với các file js/nq/content/nq thay bằng nội dung base qua đúng releaseText, không dùng file mới. “First page” là sau bắt đầu game; “school” sau đặt người chơi vào sân và đợi 8 giây. Tổng game chịu ảnh hưởng thời điểm tải asset; delta NQ theo đường dẫn ổn định.

| Tier | Điểm đo | Base transfer bytes | Branch transfer bytes | Base NQ encoded | Branch NQ encoded |
|---|---|---:|---:|---:|---:|
| 3 | firstPage | 39,970,382 | 40,044,412 | 978,421 | 1,003,030 |
| 3 | school | 40,068,624 | 40,142,654 | 978,421 | 1,003,030 |
| 1 | firstPage | 32,603,567 | 32,579,355 | 978,421 | 1,003,030 |
| 1 | school | 33,726,161 | 33,701,949 | 978,421 | 1,003,030 |

NQ tăng 24,609 byte encoded, gồm bảng 21,997 byte và 2,612 byte logic eager đã thay đổi. Do đó không tuyên bố tăng đúng bằng bảng và bằng 0 byte logic. Trước E, `/js/nq/rooms/` chỉ tải `registry.js`; không tải builder/atlas/nội thất mới. Node import-hook xác nhận cả installer lẫn prompt không nhập builder.

| Mẫu | Tier | Draw calls | Triangles | Geometry bytes | Texture bytes |
|---|---:|---:|---:|---:|---:|
| P12 (classroom) | 1 | 22 | 10,584 | 760,320 | 1,900,544 |
| P13 (classroom) | 1 | 22 | 8,856 | 760,320 | 1,900,544 |
| P11 (classroom) | 1 | 23 | 10,600 | 762,432 | 11,001,856 |
| P32 (namesake classroom) | 1 | 23 | 10,776 | 785,664 | 11,001,856 |
| A2-1 (hall) | 1 | 14 | 7,270 | 280,496 | 2,818,048 |
| gym (gym) | 1 | 7 | 266 | 35,112 | 1,048,576 |
| D4-1 (office) | 1 | 5 | 470 | 62,040 | 1,048,576 |
| health (health) | 1 | 7 | 422 | 55,704 | 1,048,576 |
| D1-1 (library) | 1 | 5 | 710 | 93,720 | 1,048,576 |
| P12 (classroom) | 3 | 23 | 13,912 | 968,352 | 7,405,568 |
| P13 (classroom) | 3 | 23 | 11,320 | 968,352 | 7,405,568 |
| P11 (classroom) | 3 | 24 | 13,928 | 970,464 | 37,517,312 |
| P32 (namesake classroom) | 3 | 24 | 14,120 | 995,808 | 37,517,312 |
| A2-1 (hall) | 3 | 14 | 7,270 | 280,496 | 2,818,048 |
| gym (gym) | 3 | 7 | 266 | 35,112 | 4,194,304 |
| D4-1 (office) | 3 | 5 | 470 | 62,040 | 4,194,304 |
| health (health) | 3 | 7 | 422 | 55,704 | 4,194,304 |
| D1-1 (library) | 3 | 5 | 710 | 93,720 | 4,194,304 |

Số trên là payload kit đo bằng Node, không phải peak VRAM trình duyệt; glyph/đồ nhân vật dùng chung có thể khác renderer live. Node kiểm tra mọi entry ở tier 0/1/3: chỉ một nội thất, từ chối lần enter chồng nhau, live map về rỗng, từng geometry/material/texture sở hữu phát dispose. Vật liệu skin mượn từ cache nhân vật được loại khỏi yêu cầu sở hữu. Renderer/heap thực tế trước/trong/sau mỗi lần vào có trong JSON GPU; global cache/streaming không được coi là bộ nhớ riêng của phòng. Cả 88 lượt GPU vào/ra thành công đều có live map rỗng sau khi rời; tọa độ trước E và sau thoát trùng nhau (sai lệch đo được x/y/z = 0).

## Bằng chứng GPU

Packaged dist, Chromium headless trên ANGLE Metal, Apple M5 Ultra; không SwiftShader/D3D11. PC tier 3 1280×720 và phone emulation `qaTier=1` 430×932, cảm ứng thật qua Playwright tap trên ctxBtn. Đây là viewport/cảm ứng mô phỏng trên GPU Mac, không phải máy điện thoại vật lý. URL solo `server=off`, `nq2011sync=0`, dịch vụ mạng ngoài bị chặn; cổng HTTP ephemeral. GPU luôn qua `node tools/qa/gpulock.mjs run -- ...`.

QA đặt vị trí gần cửa bằng teleport để kiểm tra từng cửa độc lập, lấy `surfaceY`, để collider/physics ổn định rồi dùng W/E hoặc tap; Escape để ra. Không vô hiệu collider hay ép nổi trên tầng. Có thử bốn lệch ngang hợp lệ khi vị trí giữa cửa bị vướng. Đây là bằng chứng thao tác tại cửa, chưa chứng nhận tuyến đi bộ liên tục từ cổng qua mọi cầu thang.

- Tier 3: 47/47 vị trí chụp; 44/47 prompt đúng nhãn; 44 lần vào/ra đúng entry được xác nhận. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

- Tier 1: 47/47 vị trí chụp; 44/47 prompt đúng nhãn; 44 lần vào/ra đúng entry được xác nhận. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

Page errors 0, console errors 0. Finding: t3 D4-4: entry/exit failed; t3 D4-4: prompt missing; t3 D4-5: entry/exit failed; t3 D4-5: prompt missing; t3 D4-6: entry/exit failed; t3 D4-6: prompt missing; t1 D4-4: entry/exit failed; t1 D4-4: prompt missing; t1 D4-5: entry/exit failed; t1 D4-5: prompt missing; t1 D4-6: entry/exit failed; t1 D4-6: prompt missing. JSON gốc [all-entries.json](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/all-entries.json); [contact sheet](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/index.html) chứa thumbnail nguyên ảnh cho toàn bộ 47 vị trí.

| Mẫu bắt buộc | Khối/tầng | PC T3 | Cảm ứng T1 | Ảnh PC | Ảnh cảm ứng |
|---|---|---|---|---|---|
| P1 | D8/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P1_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P1_back.png) |
| P28 | D8/2 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P28_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P28_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P28_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P28_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P28_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P28_back.png) |
| P6 | D6/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P6_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P6_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P6_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P6_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P6_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P6_back.png) |
| P24 | D6/2 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P24_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P24_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P24_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P24_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P24_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P24_back.png) |
| P12 | D7/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P12_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P12_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P12_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P12_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P12_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P12_back.png) |
| P17 | D7/2 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P17_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P17_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P17_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P17_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P17_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P17_back.png) |
| P32 | D8/2 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P32_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P32_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_P32_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P32_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P32_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_P32_back.png) |
| A2-1 | J2/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_A2-1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_A2-1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_A2-1_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_A2-1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_A2-1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_A2-1_back.png) |
| gym | D2/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_gym_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_gym_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_gym_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_gym_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_gym_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_gym_back.png) |
| D4-1 | D4/1 | PASS | PASS | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_D4-1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_D4-1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/complete_t3_D4-1_back.png) | [prompt](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_D4-1_prompt.png) → [inside](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_D4-1_inside.png) → [back](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/touch-all_t1_D4-1_back.png) |

Bảng cuối ghép lượt PC hoàn tất trong complete.json và lượt cảm ứng hoàn tất trong touch-all.json; all-entries.json ghi đường dẫn và SHA256 từng nguồn. Lượt complete hai tier trước đó bị đóng browser giữa phần cảm ứng, được giữ nguyên artifact và thay bằng lượt T1 riêng. Nhãn hội trường D1 giống nhau nên lượt T1 kiểm cả nearestEntryId, sau đó kiểm entryId thực tế. Không dùng phần bị ngắt để tuyên bố đạt.

Base trước sửa: cả 10 phòng mẫu trên cả hai tier tại đúng vị trí cửa mới không vào được bằng E/tap; 0 page/console errors. [before-samples.json](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/before-samples.json); [ảnh so sánh 10 cửa](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/before-after.html). Ảnh before tương ứng nằm cùng thư mục. Night 22:00: P12, P32, D4-1 vào/ra ở cả hai tier, 0 page/console errors trên commit b919f4963 (trước chỉnh nhãn cảm ứng dài/ẩn mã dịch vụ; cơ chế chiếu sáng không đổi); [night.json](/Users/macstudio/hp-world-work/jobs-out/ENTER_SHARED/NQENTER1/final/night.json).

Ba phòng đầu D4-1, P6, P12 có ảnh và real E/Escape trước 15:01:43 UTC (22:01:43 giờ địa phương), 8 phút 05 giây sau mốc đồng hồ đầu tiên được ghi. Không có timestamp chính xác của đầu turn nên không tự chứng nhận SLA theo thời điểm chưa ghi. Ghi chú đã tạo tại `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/ENTER_NOTE.txt`.

## Multiplayer và cell ids

Không thêm protocol/server/cell id. Toàn bộ ngữ cảnh entry id/số phòng nằm client. Loader registry hiện chấp nhận: `nq_hanh_lang`, `nq_lop_hoc`, `nq_truyen_thong`, `nq_hoi_truong`, `nq_hanh_lang_a2`, `nq_lop_van_cao`, `nq_lop_nguyen_van_linh`, `nq_lop_hoang_ngoc_phach`. Phòng thường và dịch vụ dùng `nq_lop_hoc`; hội trường dùng `nq_hoi_truong`; lớp danh nhân dùng id hiện có.

NQ sử dụng external `interior.adopt`, không gửi join room id lên server nên không có server allow-list mới cần sửa. Chưa xác nhận yêu cầu người chơi biến mất khỏi màn hình người khác: main.js:1208 vẫn gọi `net.preFrame(dt,true)` và `net.frame`; net.js:1692/1708 vẫn gửi vị trí ngoài sân và không có room/hide bit trong đường đi này. Giữ nguyên baseline, không tuyên bố đã có hai client kiểm chứng việc ẩn avatar. Đây là việc integrator cần xác nhận trong phạm vi network riêng.

## Kiểm tra

Test mới `nqenter1_rooms.test.mjs` 7/7 và `nqenter1_lazy.test.mjs` 2/2, cả plain Node và `--import ./tests/net/register.mjs`. Trên worktree detached đúng base, cả 9 test đỏ trong cả hai chế độ: thiếu bảng 47 entry/loader mới; không dùng ref noibo. Log [new-final-results.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/new-final-results.json). Các test tự nạp register là statement đầu tiên; repo imports đều dynamic sau đó.

33 file tác động chạy từng file, plain và preload: 66/66 lượt đạt. Bao gồm nqclass1/nqclass1f/nqclass2/nqdanhnhan1/nq13_integration/nqtt2g_chalk/boardwrite1_gesture/e10_hermetic_census; không có file `*classroom*.test.mjs` khác trong cây hiện tại. Danh sách [direct-tests.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/direct-tests.json), kết quả [direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/direct-results.json). Những sửa nhãn/atlas cuối có test mới chạy lại cả hai chế độ; hfh_door_entry cũng được chạy lại cả hai chế độ.

ESM syntax check 14 file JS/MJS bằng `node --input-type=module --check < file`: đạt. [syntax-final.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/syntax-final.json), [final-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/final-audit.json). Dist text gate trên 9 file production: 0 finding, [text-gate-final.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/text-gate-final.json). `checkContent(file, releaseText(file, source).check, rules, source)` đạt cho đủ 9 file. Full `ci_brand_grep` exit 1 trên cả nhánh và base, có 9 hit trong content/nq/name_policy.json (danh sách nhãn hiệu bị bộ lọc chặn), giống hệt base; không có hit trong bảng entries mới; số bảng tăng 71→72 là do file mới. Đối chứng và mã thoát nằm ở [brand-grep-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/brand-grep-comparison.json). `git diff --check` đạt. main.js vẫn đúng 1.798 dòng, không sửa js/lm, css, protocol/server hay file hash-pinned.

Selector bắt buộc chạy bằng `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32ef7417e4f04e4e05337fb98557b674cb937056 --run --concurrency 1`; timeout 90 phút, chờ slot khoảng 929 giây. Không chạy full suite. Danh sách chọn được chụp trước khi thêm test lazy; test lazy đã chạy riêng cả hai chế độ. Lệnh này tuân theo yêu cầu host phía trên task; không chạy thêm full suite hay một selector full khác.

```text
TEST_SELECT_INFO base=32ef7417e4f04e4e05337fb98557b674cb937056 changed=11 selected=535/2205 full=no graph_ms=808 parsed=6030 reparsed=1
TEST_SELECT_RESUME base=32ef7417e4f04e4e05337fb98557b674cb937056 files=117 full=no initial_exit=124
TEST_SELECT pass=1213 fail=4 files=117 ms=1612997 skip=3
TEST_SELECT_INFO base=32ef7417e4f04e4e05337fb98557b674cb937056 changed=17 selected=562/2206 full=no graph_ms=951 parsed=6034 reparsed=1
TEST_SELECT_FINAL_EXTRA base=32ef7417e4f04e4e05337fb98557b674cb937056 files=26 full=no
TEST_SELECT pass=214 fail=2 files=26 ms=13835
```

Lượt bắt buộc đầu tiên hết timeout 90 phút (exit 124) tại `test/nx110_ownership.test.js`, sau bốn nhóm đầu (282 file) và 135 file server hoàn tất. Chạy tiếp đúng 117 file từ file bị ngắt bằng API `runTests`, `loadSerial`, `testSlotConf`, `acquireSlot` của chính primer; giữ suất Mac và concurrency=1, timeout tiếp tục 90 phút. Không chọn lại hay chạy full suite. Danh sách đối chiếu bằng byte với phần còn lại của argv gốc: [selector-remainder.txt](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-remainder.txt). Các dòng `TEST_SELECT` có `files=117` và `files=26` là kết quả từng lượt, không phải tổng giả cho lượt đã bị ngắt. Lượt tiếp tục exit 1; phạm vi của lựa chọn gốc là 534 file được giữ sau một Darwin skip. [log tiếp tục](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/test-select-resume.log), [mốc và phương thức](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-resume.json).

Đối chiếu diff cuối bằng selector --base cùng SHA và --json (timeout 90 phút, chỉ đọc): 562 file, full=no. So với lượt gốc có thêm test lazy đã chạy riêng và 26 file do công cụ QA mới; 26 file này được chạy bằng cùng API runner/Mac slot, từng file một. Tổng 561 file sau Darwin skip đều có lượt chạy; [selector-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-coverage.json) ghi phép đối chiếu, [log 26 file bổ sung](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/test-select-final-extra.log) giữ mã lỗi gốc. Lượt đầu có 36 assertion đỏ/21 file, lượt tiếp tục có 4 assertion đỏ/2 file, phần bổ sung có 2 assertion đỏ/1 file; đây không phải tuyên bố toàn selector xanh. Các đối chứng base bên dưới chạy đúng assertion đã lỗi, không xóa hay đổi assertion.

Selector log đầy đủ [test-select.log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/test-select.log). `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env được host miễn trên Darwin. Root/net có 6 assertion đỏ trong 3 file, đã tái hiện trên base: NX86 4 assertion vì libc Mac không có `prctl`; ring_a_ne và ring_a_sw mỗi file 1 assertion ghim `js/bridges.js` (actual `947a3507…`, expected `ef8c5d11…`) giống hệt base. Không thay pin hay làm yếu test. [đối chứng base](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-initial.json). Các kết quả selector bổ sung nằm trong bảng đối chứng dưới đây.

| File / nhóm | Phân loại | Đối chứng |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env | 4 assertion giống base: libc Darwin không có prctl. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nx86_mackit_negative_fixture.log) |
| `tests/ring_a_ne.test.mjs` | base/env | 1 hash pin js/bridges.js giống base; không thuộc thay đổi NQ. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-ring_a_ne.log) |
| `tests/ring_a_sw.test.mjs` | base/env | 1 hash pin js/bridges.js giống base; không thuộc thay đổi NQ. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-ring_a_sw.log) |
| `tests/v2/i1e_activation.test.mjs` | base/env | 1 assertion ENOENT /proc giống base; fixture sở hữu đã dọn theo audit. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-i1e_activation.log) |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env | 2 assertion yêu cầu Linux giống base; sau liên kết cùng dependency server, test thứ ba đạt như nhánh. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nx07_migration_scope-equal-env.log) |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env | 4 assertion giống base: Linux supervisor không khởi động trên Darwin, gồm mốc chờ startup 35 giây. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nx75_migration_fixture_lifetime.log) |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | GPU wait; retry PASS | Selector hết 180 giây chờ child GPU lease; chạy riêng sau proof đạt 2/2 headless, 0 skipped, không đổi test. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/nxjc-branch-retry.log) |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | base/env | 2 assertion wrapper giống base: protected-file oracle con đòi exactly one reviewed sign include, nhận 0. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-cifix112_registered_school_oracles.log) |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | base/env | 6 assertion giống base: exactly one reviewed sign include, 0 khác 1; manifest không bị job này sửa. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-cifix116_cultural_sign_manifest.log) |
| `tools/ci_brand_grep.mjs (CLI)` | base/env | Exit 1 trên cả hai: 9 protected marks trong name_policy.json; code hits 0, stale 0. Bảng đăng ký tăng 71→72 do entries.json mới, finding không đổi. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/brand-grep-comparison.json) |
| `tests/pages/build_pages.test.mjs` | base/env | 1 assertion giống base: assets/art/cde/D_portrait_man_ga.webp có 10.650 byte, ledger ghim 42.648 byte; asset không bị sửa. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-build_pages-remaining.log) |
| `tests/pages/rgclean3b_slice.test.mjs` | base/env | 1 assertion giống base: exactly one reviewed sign include, 0 khác 1 ở dòng 351. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-rgclean3b_slice-remaining.log) |
| `tests/pages/rgclean3d_slice.test.mjs` | base/env | 1 assertion giống base: exactly one reviewed sign include, 0 khác 1 ở dòng 252. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-rgclean3d_slice-remaining.log) |
| `tests/i18n/nx131_js_scan.test.mjs` | base/env | Ratchet inventory false ở dòng 238 giống base. Audit riêng tám file JS đã sửa: cả base và nhánh đều 0 finding; xem i18n-changed.json. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nx131_js_scan-remaining.log) |
| `tests/lm/m2l2_baodai.test.mjs` | base/env | Overlay thiếu cùng bốn JSON thptnq_signs, post_office_labels, opera_banners và gear_kiosk như base; ERR_MODULE_NOT_FOUND, exit 1. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-m2l2_baodai-remaining.log) |
| `tests/nq/nqoe_cert.test.mjs` | base/env | 1 hash pin nq_hs_female.glb giống base: actual 93a262d0… / expected 15d0c407…; không sửa asset. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nqoe_cert-remaining.log) |
| `tests/nqo/nqoc_build.test.mjs` | base/env | Cùng ReferenceError remoteSoleMatrices is not defined trong runtime_motion.mjs trên base. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nqoc_build-remaining.log) |
| `tests/schoolpack/cifix88_uniform_storage.test.mjs` | base/env | 2 assertion giống base: legacy/site/flagpole bị legacy_drift, không phải thay đổi khóa lưu trữ của job. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-cifix88_uniform_storage-remaining.log) |
| `tests/schoolpack/sp_nq_drift.test.mjs` | base/env | Cùng chênh h cột cờ 11,4 và 17,4 trên base; source/pack không bị job sửa. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-sp_nq_drift-remaining.log) |
| `tests/schoolpack/sp_nq_pack.test.mjs` | base/env | Cùng lỗi blocking legacy/site/flagpole trên base; các moderator warning cũng có sẵn. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-sp_nq_pack-remaining.log) |
| `tests/schoolpack/sp_scaffold.test.mjs` | base/env | Cùng lỗi blocking legacy/site/flagpole khi kiểm pack trên base. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-sp_scaffold-remaining.log) |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env | Đủ 3 assertion đã tái hiện trên base: sync/minimizedReplay và child-rss-ceiling trong lượt cả file; async/minimizedReplay ở dòng 33 lỗi giống nhánh khi chạy riêng. Async từng đạt trong lượt base cả file, nên giữ rõ tính bất định; xem selector-retries.json. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-nx140_gateway_seq_fuzz.test.js-remaining.log) |
| `server/test/srvimg_image.test.js` | base/env | Cùng 3 file HVT thiếu trong image manifest trên base: content/traffic/hvt_turnaround.json, js/hvt_turnaround.js, js/lm/cau_hoang_van_thu_turnaround.js. Không gọi Docker. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-srvimg_image.test.js-remaining.log) |
| `tests/rel2fix1_regression.test.mjs` | base/env | 2 assertion include giống base: manifest có các asset LANDING2/TEACHER1 đã tồn tại ở base, ngoài whitelist cũ của oracle. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-base-rel2fix1_regression-remaining.log) |
| `tests/qa/nx265_d13_evidence.test.mjs` | timeout; retry PASS | Selector timeout child 20 giây; chạy lại nguyên file trên nhánh đạt 64/64, assertion tương ứng trên base cũng đạt. Không đổi test. [log](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/nx265_d13_evidence.test.mjs.branch.retry.log) |

Chốt phân loại: 42 assertion đỏ trong log gốc, gồm 39 assertion đã tái hiện trên base (22 file) và 3 assertion thuộc hai file đã đạt khi chạy lại riêng: NXJC 2/2, NX265 64/64. Không còn file lỗi chưa phân loại; [selector-failure-summary.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/selector-failure-summary.json). NX140 async từng đạt trong lượt base cả file nhưng lỗi giống nhánh ở lượt base riêng; cả hai log được giữ, không gọi kết quả này ổn định. Audit i18n trên tám file JS sửa cho 0 finding ở cả base và nhánh: [i18n-changed.json](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/i18n-changed.json). Các lỗi base/env không phải lý do NO-GO của deliverable; lý do là cửa/vỏ nhà và các mục NOT DONE dưới đây.

I1e bị ENOENT /proc ở cả nhánh và base, để lại fixture interval của chính hai lượt chạy. Đã kiểm tra chuỗi PID cha tới launcher của NQENTER1 và cwd trong worktree trước khi gửi SIGTERM cho bốn PID fixture theo số cụ thể; không signal test worker, esbuild hay tiến trình khác. Tất cả bốn PID đã vắng mặt; [audit cleanup](/Users/macstudio/hp-world-work/jobs-out/NQENTER1/i1e-owned-fixture-cleanup.json). Selector sau đó tiếp tục bình thường.

## Test oracles updated

Không. Không sửa assertion nào ngoài WRITE_SET.

## Incidental

Không có chỉnh sửa census/registry ngoài WRITE_SET.

## NOT DONE và yêu cầu tích hợp

1. D4-4/D4-5/D4-6 chưa có lối vào thực tế trên tầng 2: đặt tại y=6,58 rồi collider đẩy xuống y=2,08. Base `thptnq_campus.js:798` có `D4_closed_upper_loggia`; không sửa file của NQFINAL/NQLINK1 để che lỗi. Cần mở tuyến và kiểm lại prompt/entry trên bản gộp.
2. Chưa chứng minh mọi lỗ cửa đúng một entry: 13 lỗ có oracle từ builder, 34 vị trí `bay-fallback` vẫn cần đối chiếu cửa của NQFINAL/NQROOMS1. Phía cửa sổ chi tiết và công năng từng lỗ cửa dịch vụ chưa được nguồn xác nhận; số phòng danh nhân giữ đúng content hiện có. Không đổi giả thành dữ kiện trường thật.
3. Chưa có proof hai client avatar biến mất; không thay protocol/network ngoài phạm vi.
4. Chưa có walk-through liên tục từ cổng đến mọi cửa; bằng chứng dùng QA staging rồi real input. Không có đo trên điện thoại vật lý.
5. Strict “chỉ thêm byte bảng” chưa đạt theo nghĩa tuyệt đối: logic eager tăng 2,612 byte ngoài JSON, dù không có builder hay asset nội thất eager.

## Commit và tệp bàn giao

- `39b74798e` Kiểm chứng đủ năm lỗ cửa D1 trong bảng vào phòng
- `5a617d44d` Thêm bảng ảnh đối chiếu trước sau cho mười cửa mẫu
- `8b9ff2a26` Ghi kết quả 44 lối vào và điểm chặn hiên tầng trên D4
- `ee8d89a90` Đối chiếu mã cửa khi chụp các hội trường cùng nhãn
- `89a36e927` Kết thúc tiến trình chụp sau khi đóng tài nguyên sở hữu
- `aaf8034b2` Kiểm tra atlas phòng dịch vụ và chọn bộ ảnh nghiệm thu
- `f78d46d80` Giữ mã nội bộ khỏi atlas và kiểm tra thêm tier 0
- `97eeb7d45` Giữ nhãn vào phòng danh nhân trên nút cảm ứng
- `b919f4963` Khớp cửa lớp D8 với lỗ cửa thực tế của sơ đồ
- `a78a5283b` Đặt lối vào trên sàn và thêm bằng chứng hồi quy phòng
- `892855a86` Mở lối vào từng phòng Ngô Quyền bằng phím E

Bản báo cáo này được lưu giống nhau tại `docs/NQENTER1_REPORT.md`, `E/NQENTER1_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/NQENTER1/NQENTER1_REPORT.md`. Evidence E/ không commit. Code production đã được commit; báo cáo/test/QA bổ sung được commit trên cùng nhánh. Không push/deploy.

STATUS: NO-GO: tầng trên D4 chưa tiếp cận được và 34 vị trí cửa chưa được xác nhận trên vỏ nhà tích hợp.
