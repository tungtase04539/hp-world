# LD-INTERIOR — không gian bên trong chung (25/10/2026)

## Đã triển khai

- `js/interior/*`: scene/camera/tọa độ/ánh sáng riêng, instancing đồ đạc, AO theo mặt + bóng tiếp xúc thủ tục; máy khá có env map tự vẽ và hành lang tầng. Ra giữ nguyên vị trí phố. Vòng lặp bỏ toàn bộ cập nhật/vẽ phố trong phòng, còn mạng worker/HTTP hoạt động. HOME dùng renderer trong thư mục chung qua adapter, giữ layout, đồ mua, quyền khách, mời/chặn/chat LD-HOME.
- Cửa từ footprint RB01 thật, kính giả nội thất analytic ray-box/parallax, biển loại dùng atlas tự vẽ; một instanced draw call cho cửa ngoài phố, không texture/asset bên ngoài. Gợi ý E qua interaction chung, phím mũi tên/nút cảm ứng đi trong phòng, E ở cửa để ra. Prefetch phòng gần <12 m; một phòng cache, TTL10s; fade180ms, không màn tải. Không có portal RTT.
- Public HTTP authority, 16 người/phòng, bản sao theo địa điểm dưới advisory lock DB; lease15s, poll1,5s, chat gần6m theo cell và room. Moderation/caps/block/evidence audience tái sử dụng HOME; AOI/SAY/voice phố không truyền qua nội thất. Migration152 private game + cascade account + forced RLS runner, không DB trong tick.
- QUAN có `cart|indoor|mall`, thuê gian 5.000 khi đổi dạng. Nhiều chủ cùng mặt tiền nhưng phòng `quan:<owner>` khác nhau; khách cùng chủ vào cùng phòng. Bếp/thực đơn/kho/mua/nguyên liệu/nấu/NPC vẫn LD-QUAN/D1, xác thực giao dịch bằng membership đúng phòng, giữ xe đẩy. Lease chủ được duy trì khi poll phòng. Không áp giới hạn số lô cho indoor.
- Mẫu cửa hàng chung theo loại: cơm/phở/bún/bánh đa cua/cà phê/trà chanh/tạp hóa/thời trang/điện thoại/nhà thuốc, ba palette. NPC thủ tục bán hàng/khách tĩnh. Món Hải Phòng vào túi LD-QUAN ăn được; siêu thị mua nguyên liệu vào kho quán. Trang phục/phòng thử/nội thất dùng app Ví D1 thật. Đồ dùng, sơ cứu và thú bông là collectible; không tự bịa tác dụng hồi máu.
- TTTM sáu cell ở hai cao độ: thời trang/thử đồ, siêu thị, ẩm thực, vui chơi, sân khấu/Hội, điện thoại. Chuyển khu qua bảng/thang máy; chỉ khu đang xem được render. Ba minigame canvas tự viết: ném bóng, đổi làn, gắp thú; phí1.000/1.000/2.000đ và tỷ lệ quà60%/75%/20% công khai. RNG phần thưởng crypto server, thao tác/điểm chỉ giải trí, không sinh tiền. Ốp/hình nền mua, lưu quyền và áp dụng vào điện thoại.
- Bản đồ có “Địa điểm vào được”, dùng setDestination; guide cập nhật không còn nói TTTM chưa vào được. Chi tiết API tại `phaseD/ld/INTERIOR_API.md`.

## Vị trí TTTM

Registry dùng **RB4191**, footprint588,57m²/4 tầng, cửa x=-182,021 z=85,886 (gốc Nhà hát), tên chung “Trung tâm thương mại”. Đây là gắn TẠM lên một tòa lớn gần trung tâm; chưa xác minh đó là công trình thương mại trong OSM. Đợt mở rộng sau demo phải chuyển sang đúng footprint khu Nguyễn Văn Linh/Lê Hồng Phong. Không tên/logo/màu nhận diện thương hiệu thật. Các cửa khác là chọn footprint/mặt cạnh, chưa có kiểm tra đường bộ hành tự động cho mọi cửa.

## Kỹ thuật đã chọn

| Kỹ thuật | Lý do | Số đo trước/sau | Nguồn |
|---|---|---|---|
| Instancing theo material | Giảm CPU/draw call mà giữ hình học | 156 → 21 calls; cùng 1862 tam giác, đo cùng scene với instancing bật/tách thành Mesh | [InstancedMesh r160](https://github.com/mrdoob/three.js/blob/r160/docs/api/en/objects/InstancedMesh.html) |
| Kính interior mapping analytic ray-box, atlas biển | Một lượt draw cho cửa, không thêm phòng 3D phố | 2 tam giác/cửa, 1 call cho cả nhóm; chưa đo A/B thời gian GPU toàn phố | [WebGL](https://registry.khronos.org/webgl/specs/latest/1.0/), tự viết shader, không chép mã |
| Prefetch một phòng + fade180ms | Giới hạn bộ nhớ, che biên dịch scene | Xem bảng số đo; vào thực đo <2s. Chưa đo riêng prefetch bật/tắt hoặc compileAsync GPU | [Cleanup](https://github.com/mrdoob/three.js/blob/r160/manual/en/cleanup.html) |
| AO theo mặt + bóng canvas, hemisphere/directional0 shadow; env map TIER≥2 | Không bake GI runtime, ánh sáng độc lập giờ phố | 0 shadow map; số call/tam giác bảng dưới. Chưa có lightmap UV bake thực hoặc A/B AO | [Lightmap official example](https://github.com/mrdoob/three.js/blob/r160/examples/webgl_materials_lightmap.html) |
| Cell culling TTTM, cache/dispose | Chỉ một khu visible, dỡ resources khi ra | ≤6 cell tạo lazy, 1 visible; dispose geometry/material/texture/instance. Chưa có heap soak dài | [Cleanup](https://github.com/mrdoob/three.js/blob/r160/manual/en/cleanup.html) |
| Chưa dùng portal RTT | Chưa chứng minh đủ ngân sách | Không có số đo RTT, không coi là đã hoàn thiện seamless camera xuyên cửa | [Render target example](https://github.com/mrdoob/three.js/blob/r160/examples/webgl_rendertarget_texture.html) |
| DB room/shard + lease, HTTP ngoài tick | Dùng chung địa điểm nhiều process, lưu game schema | 2 client thật cùng phòng; test17 người =16+1; chưa thử shard Supabase production | Mã authority dự án, transaction advisory lock |

Nghiên cứu ngắn trước mã: `phaseD/ld/INTERIOR_RESEARCH.md`. Nguồn docs public qua raw GitHub chính chủ do website docs trả JS redirect. Không lấy mã/asset hay tài liệu GDC/SIGGRAPH không truy cập được. Nội thất là phong cách thủ tục nhẹ, không phải chất lượng ảnh chụp.

## Số đo

Nguồn `interior_review/results.json`; harness phòng chạy cùng HTTP/auth/WS service thật trên PGlite, world fixture nhẹ; actual-game là thế giới 3D thật solo. Không suy từ localhost ra SLA Internet/Supabase. Frame p95 harness gồm rAF/vsync, không phải GPU timer độc lập.

| Không gian | TIER | Calls | Tam giác | Vào ms | Frame p95 ms |
|---|---:|---:|---:|---:|---:|
| mall-0 | 1 | 22 | 1934 | 261.6 | 17.1 |
| mall-1 | 1 | 20 | 1874 | 261.6 | 18.9 |
| mall-2 | 1 | 23 | 2198 | 261.6 | 17.1 |
| mall-3 | 1 | 23 | 866 | 261.6 | 17 |
| mall-4 | 1 | 19 | 1190 | 261.6 | 17.1 |
| mall-5 | 1 | 20 | 1874 | 261.6 | 17.4 |
| npc-food | 1 | 20 | 2162 | 220.6 | 17 |
| actual-game-lite-shop | 1 | 20 | 2162 | 213.9 | chưa đo |
| actual-game-lite-mall | 1 | 22 | 1898 | 196.1 | chưa đo |
| actual-game-full-shop | 3 | 20 | 2162 | 542.3 | chưa đo |
| actual-game-full-mall | 3 | 24 | 2066 | 448 | chưa đo |

Ngân sách riêng công bố TIER0/1/2/3:40/55/70/90calls và12k/20k/35k/50k tam giác; không thay ngân sách phố. GPU ghi đầy đủ trong results.json; kiểm actual-game cả lite/full. Kiểm lifecycle bằng unit: cả bốn TIER, sáu cell chỉ một visible, hai cao độ đúng, mọi geometry/material/texture phát dispose. Memory GPU/heap soak dài và visual đối chiếu từng loại cửa hàng vẫn chưa kiểm toàn bộ. Lượt chụp bổ sung `captures-final.json` dùng tắt transition CSS để ảnh không rơi vào fade, đo vào269,7–1504,9ms khi máy chia tải; đây là ảnh thay thế actual-game, không thay kết quả E2E.

## Kiểm tra

- E2E:13 kiểm tra đạt,0 lỗi JS; hai session JWT+WS thật cùng room và chat, mua đồ điện thoại/áp dụng, arcade canvas, HOME solo, quán chủ/khách, nấu/mua qua ledger, actual-city lite/full và trở về đúng vị trí.
- Đơn vị/hồi quy liên quan HOME/QUAN/interior/đóng gói:22/22; bổ sung ownership/replay sau rời phòng/prototype payload:1/1; lifecycle scene ở TIER0–3:1/1; phone/UI kit/quan pending:13/13.
- Pages/wave7 lần cuối:79 đạt,1 skip,0 trượt. Plan phát hành đã thêm5 cụm biển từ chung đúng yêu cầu vào signTextAllowed; không thêm tên thương mại. Plan cuối0 lỗi, đủ CSS và7 module nội thất; xem pages-plan-final.log.
- Net:433 đạt,1 skip,1 trượt /435; duy nhất D16 test ùn tắc10 phút,40 xe đứng >150s, không đổi ngưỡng/không sửa traffic trong gói này. Không báo mạng hoàn toàn xanh.
- Diag lite TIER1/full TIER3 Radeon890M:0 lỗi JS, bất biến đạt. Tour lượt hoàn thành:27 ảnh,NO JS ERRORS. Các lượt tour lặp sau có lúc kẹt/chậm Chrome trên máy chia tải đã dừng theo đúng PID của lượt; không lấy lượt dừng làm bằng chứng đạt.
- Toàn bộ máy chủ cuối (`npm test`):754 test,750 đạt,3 skip,duy nhất SO-9 trượt (script bao-ve-bi-mat.ps1 thiếu hook giữ cửa sổ). Lỗi Docker whitelist của lượt đầu đã sửa; lượt cuối không còn. SO-9 không sửa ngoài phạm vi.
- node --check23 module và git diff --check đạt; không deploy.

Ảnh/tờ xem nhanh: `C:/Users/Admin/hp-world-work/phaseD/ld/interior_review/quick_review.html` và results.json; nhà, quán NPC, quán chủ/khách, sáu khu TTTM, actual-game lite/full. Ảnh nội thất không có ngày/đêm vì đèn riêng. Đã tự xem ảnh, điều chỉnh tone mapping riêng phòng để không lệ thuộc exposure/tone ngoài phố. `tour/`27 ảnh phố; không tuyên bố đã kiểm bằng mắt mọi ảnh tour.

## Giới hạn còn lại

- Cửa chuyển bằng fade, chưa có animation mở cánh cửa/camera đi xuyên hoặc portal RTT. Prefetch theo khoảng cách gần nhất, chưa có hướng nhìn/hysteresis/compileAsync.
- Ánh sáng AO giả và env map tự dựng, không lightmap GI UV bake; TIER thấp/cao dùng chung bộ hình học chính, tier cao thêm gallery/env. Chưa đo tất cả TIER trên phần cứng tương ứng.
- TTTM là chuyển cell/thang máy, không một sảnh nhiều tầng đi bộ tự do. NPC hiện tĩnh; minigame thao tác đơn giản, kết quả thưởng ngẫu nhiên độc lập thao tác có công khai. Sân khấu liên kết Hội, chưa đưa sự kiện D11 vào lịch riêng mới; check-in chụp canvas nội thất và tải PNG cục bộ, không thưởng tiền/dấu mới.
- Quán thuê phí đổi dạng một lần, chưa có kỳ hạn/gia hạn. Gian mall là phòng quán theo chủ dùng cửa mall, chưa danh sách gian hiển thị trong chung food court. Địa điểm online QUAN được tải qua poll20s và app, chưa pagination tìm quán toàn thành phố.
- Trang phục/nội thất mở D1 Ví/phòng thử thật; chưa quầy thanh toán riêng theo khoảng cách local NPC. Ốp/hình nền online áp khi poll/mount phòng, chưa bootstrap lại app điện thoại ngoài phố ngay khi đăng nhập. Sơ cứu/đồ dùng là vật sưu tầm.
- Đơn vị/e2e dùng PGlite và JWT/session fixture local + WS thật. Chưa áp migration production hoặc QA Supabase nhiều process. Chưa e2e browser17 cửa sổ; sức chứa kiểm transaction concurrent service. Không heap soak dài hoặc A/B ngoại cảnh GPU. Có thể còn cửa chọn cạnh footprint khó tiếp cận, cần tour cửa trước demo.
- `PHONE_API.md` không có trong worktree; bám trực tiếp registry/map2 và tạo hợp đồng INTERIOR_API. Full suite máy chủ chạy theo yêu cầu kiểm nhưng SO-9 ngoài phạm vi không sửa.

Không push/phát hành, không khóa/API/asset ngoài trong commit. Server/Chrome tự dừng trong finally, gpulock + .sh, cổng10100–10102. Asset horizon thiếu chỉ hydrate từ assets-storage phục vụ QA, không commit.

Tổng kết kiểm cuối: scene lifecycle1/1 sau chỉnh; client13/13; regression22/22; unit authority mở rộng1/1. Nút chụp PNG sân khấu nối canvas nội thất, mới kiểm cú pháp, chưa e2e tải tệp. Các guard hủy fade/pending và nhãn thông báo cuối kiểm cú pháp, không chạy lại toàn bộ E2E sau thay đổi nhỏ này. Không coi các mục giới hạn phía trên là đã hoàn thiện.
