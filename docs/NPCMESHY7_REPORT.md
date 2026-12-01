# NPCMESHY7 · Bảy cư dân Meshy trong Phố Cảng

Bản xem trước cho chủ dự án duyệt, từ `hotfix/rel2-live@26abeebb9`. Nhánh mã nguồn `fix/NPCMESHY7`. Pin tài nguyên cục bộ `0144dc157453c31ebe43dc255989ce7d12d38fad` trên `fix/NPCMESHY7-assets`, xuất phát từ pin live `76247b71f3fe1efbebd1c60a36cace698ab9333a`.

**Cổng duyệt hiệu năng điện thoại ở trạng thái NO_GO.** Ba cảnh ở TIER 1 đạt 58,37–58,42 FPS trong lượt 600 khung với cấu hình điện thoại trên Mac. Bản live đạt 58,03–58,24 FPS cùng điều kiện. Mục tiêu 60 FPS trên điện thoại thật còn chờ xác nhận. Bản ghép `preview_city.jpg` và số liệu `perf.md` đã sẵn sàng cho chủ dự án duyệt tại `jobs-out/NPCMESHY7/`.

## Vai và số chỗ

Số dưới đây đếm các vị trí đăng ký trong NPC4 của phiên đo. Quán, bãi diều, sân cầu, nhà trường và nội thất còn dùng các chỗ do hoạt động tương ứng quản lý, nên được mô tả ở cột vai. Từng vị trí của NPC4 vẫn tuân theo giờ làm và vùng chơi của chính nó.

| Thân | Nhân vật | TIER 3 | TIER 1 | Vị trí và vai |
|---|---|---:|---:|---|
| P9 | Ông | 294 | 134 | Cụ quán trà và bàn cờ, người câu trên kè Tam Bạc, ngư dân, Chú Lộc, Bác Trực, Bác Toàn. |
| P10 | Mẹ | 658 | 252 | Khách nữ ở quán cà phê, bán trà, thợ may, Cô Mận, Chị Yến, Cô Nụ. |
| P11 | Cô bán cá | 720 | 326 | Sạp thực phẩm, ba ghế FISHSTALL1 tại Chợ Sắt, người bán trong nội thất chợ, Cô Ba, Chị Thảo, Cô Thoa. |
| P12 | Bé trai | 1 | 1 | Bạn thả diều và một chỗ bên quảng trường Lê Chân. |
| P13 | Bé gái | 1 | 1 | Bé Na trong vòng cầu và trận cầu tương tác, một chỗ quanh quảng trường Nhà hát. |
| P14 | Công nhân | 26 | 26 | Công nhân, thủy thủ và thuyền trưởng, hai chỗ bên đội tàu Bến Bính, Chú Thắng và Bác Bảy. |
| P15 | Người mặc sơ mi | 26 | 26 | Thầy Sử nq_t02, bác bảo vệ nq_t04 với áo xanh, nhân viên văn phòng, chủ cửa hàng, Bác Nghiêm, Anh Hiền. |

Tổng registry trước và sau bằng nhau ở từng cấp (3.628 ở TIER 3 và 1.558 ở TIER 1). Giới hạn đồng thời vẫn là 24 / 56 / 112 / 176 ở TIER 0 / 1 / 2 / 3. Ba người bán dùng đúng ghế của ba sạp. Hai vai cảng dùng lại slot công nhân và thủy thủ. Hai trẻ quanh quảng trường dùng lại chỗ của người đi bộ hoặc người đứng. Khi phố thiếu người đứng trong 35 m, bộ kiểm tra va chạm hiện có chọn vị trí khô trên quảng trường. Bé Na trên sân tương tác và bé Na ở hoạt cảnh là cùng vai. Áo của bác bảo vệ có biến thể ở cả lưới gần và atlas.

Trong phòng, người bán và khách dùng các thân P15, P10, P9. Snapshot của người trong cửa hàng vẫn quyết định số lượng, tọa độ và tư thế. Ở gian 1A trong Chợ Sắt, cả TIER 1 và TIER 3 thay 45 khối tạm bằng đúng 15 người bán P11 khi thân dùng chung đã nạp. Rời gian giải phóng đủ 15 tham chiếu. Kết quả nằm trong `stalls.json`. Cả 17 phép thử `rgclean3k_slice` giữ nguyên snapshot gốc và đều đạt. Học sinh NQ, các cầu thủ, người lái xe và atlas P1–P8 giữ cơ chế của nhóm tương ứng trong kế hoạch.

## Tài nguyên

Bảy GLB mỗi cấp và một atlas mỗi cấp, tổng cộng 16 tệp mới trong kho asset. Mỗi GLB có 24 khớp, geometry meshopt và ba bản đồ KTX2 có mipmap. Albedo và metallic/roughness dùng ETC1S, normal dùng UASTC. Cột dung lượng là kích thước tệp GLB, đơn vị MiB.

| Thân | Tam giác full / lite | MiB full / lite | Clip đóng gói |
|---|---:|---:|---|
| P9 | 11,000 / 9,657 | 6.63 / 2.27 | Idle, Walk, Sit, Serve |
| P10 | 11,000 / 9,786 | 6.36 / 2.22 | Idle, Walk, Sit, Serve |
| P11 | 11,000 / 10,428 | 6.90 / 2.47 | Idle, Walk, Sit, Serve |
| P12 | 11,635 / 11,607 | 6.51 / 2.34 | Idle, Walk, Wave |
| P13 | 12,301 / 12,269 | 6.50 / 2.38 | Idle, Walk, Kick |
| P14 | 10,998 / 8,458 | 6.40 / 2.17 | Idle, Walk, Carry |
| P15 | 10,999 / 9,042 | 6.40 / 2.27 | Idle, Walk, Serve, Phone, Sit |

Mỗi texture full là 2048², lite là 1024². Dáng nghỉ lấy một mẫu đứng của chính nhân vật và thêm nhịp thở ở cột sống. Tư thế ngồi lấy một mẫu ghế cố định. Walk giữ chuyển động di chuyển trên mặt phẳng dưới quyền của thành phố. Vai bảo vệ đổi riêng vùng áo, dùng chung texture với thầy Sử.

Tổng dung lượng bảy thân và atlas là 46.65 MiB full và 16.46 MiB lite.

Hai atlas `npc4_cast_atlas.glb` chứa 8 hàng × 3 tư thế × 8 góc. Hàng thứ tám là áo bảo vệ. Bản full 1536 × 1024, lite 768 × 512. NPC4 ghép ảnh vào atlas instanced hiện có. Hình vẽ xa P1–P8 dùng lại nét cũ và giảm một nửa kích thước ô theo mỗi chiều để giữ kích thước texture chung. Atlas người lái xe vẫn dùng ô cũ. Ở các điểm hoạt động, mesh và billboard dùng chung nguồn ảnh và chuyển trong 0,18 giây. Lượt đo ở TIER 3 thấy người bán vẫn có lưới ở 58 m khi đi ra, dùng ô ngồi P11 ở 61 m rồi trở lại lưới ở 47 m. Ngưỡng có hysteresis 4 m quanh mốc 55 m. Mười khung rAF liên tiếp ở từng bước cho thấy lưới và billboard cùng hiện trong lúc đổi. Tổng trọng số bằng 1 trong cả 120 mẫu của TIER 3 và TIER 1. Hai lượt TIER và tọa độ ô nằm trong `lod-t3.json`, `lod-t1.json`.

## Ảnh và hiệu năng

`preview_city.jpg` có chín ảnh TIER 3 và hai ảnh TIER 1. Mỗi ảnh kiểm tra scene đang có SkinnedMesh của vai đó. Thầy Sử và chủ cửa hàng được chụp sau khi vào phòng qua cơ chế game. Bãi diều dùng mặt cỏ đang vẽ dưới chân (cao hơn nền lát 0,075 m). Các ảnh đơn, vị trí máy và biên bản mesh theo vai nằm trong thư mục bằng chứng.

- TIER 3, phố / chợ / bến, 180 khung mỗi điểm. FPS trước 58.80 / 59.21 / 58.82, sau 58.84 / 58.25 / 58.44.

- TIER 1, phố / chợ / bến, 180 khung mỗi điểm. FPS trước 59.21 / 59.21 / 59.21, sau 58.44 / 58.46 / 58.43.

`perf.md` ghi kích thước framebuffer, p50/p95, số lệnh vẽ, tam giác và dung lượng texture GPU. TIER 1 chỉ giữ thân mới có mặt quanh người chơi. Tour riêng ở TIER 0 và 1 ghi đúng cùng chuỗi P9/P13 → P11 → P14 → rỗng khi đi từ phố sang chợ, bến rồi vùng không có người. Mọi URL của tour là assets_lite. Chi tiết trong `stream.json`. Phép đo dùng Chrome cửa sổ thật trên Apple M5 Ultra với cấu hình đồ họa và nhận diện điện thoại ở TIER 1. Đo 60 FPS trên điện thoại vật lý còn chờ thiết bị.

Lượt đảo thứ tự lấy 600 khung mỗi điểm. TIER 3 trước 58.70 / 58.38 / 58.25, sau 58.19 / 58.36 / 58.32 FPS. TIER 1 trước 58.20 / 58.03 / 58.24, sau 58.42 / 58.42 / 58.37 FPS. Xem bảng lần hai trong `perf.md`.

Trong lượt 600 khung, chênh lệch TIER 3 so với live nằm trong -0.51 đến +0.06 FPS. Bộ nhớ texture của bảy thân thực sự được giữ ở TIER 1 là 5,33 MiB trên phố, 2,67 MiB ở chợ và 2,67 MiB ở bến.

## Kiểm tra và nguồn gốc

- `node tools/check_assets.mjs` đạt tại pin nêu trên. Cảnh báo pin khác remote là kết quả dự kiến của một nhánh tài nguyên chỉ ở máy này.
- Bộ chọn tệp hiện có nhận đủ mười tệp runtime được kiểm, gồm module mới, danh mục và transcoder KTX2.
- Test NPCMESHY7 kiểm 14 GLB, 384 ô của hai atlas, 24 khớp, quy tắc không đảo đầu ở Idle/Sit, slot tái sử dụng và inverse của NPC4. Mỗi bộ thân, tư thế và cấp texture có đủ tám ảnh góc khác nhau. Test đạt bằng Node thuần và với `--import ./tests/net/register.mjs`.
- Guard D6 lần lượt hoàn tác các hunk NPCMESHY7 rồi áp các inverse cũ. Kết quả khớp từng byte của NPC4 tại base. `tests/roadclear1_provenance.test.mjs` đạt. Các tệp khác trong danh sách guard giữ nguyên. `js/main.js` có 1798 dòng, `js/mapdata.js` giữ nguyên.
- Nhóm kiểm tra thân người, mắt, tài nguyên và provenance đạt 260/260. Riêng bộ mới NPCMESHY7 đạt 11/11 ở mỗi chế độ Node. Các bộ NQ14 và CIFIX124 đạt lần lượt 12/12 và 2/2 ở cả hai chế độ. 17 kiểm tra đóng gói REL2 đạt khi chạy riêng.
- Dữ liệu đo, ảnh, log kiểm tra và kết quả chọn hồi quy được lưu tại `~/hp-world-work/jobs-out/NPCMESHY7/`.

### Hồi quy do bộ chọn chỉ định

`test_select` chọn 1.160 trong 2.326 tệp. Lượt đầu chạy 1.157 tệp trên Linux ARM64 cô lập, dùng Chromium headless cho các test trình duyệt. Kết quả ban đầu là 11.462 đạt, 140 lỗi và 100 bỏ qua. Ba tệp được chọn thêm sau khi nối guard có năm phép thử, đều đạt. Hai phép đo Metal và ảnh duyệt dùng Chrome cửa sổ thật, tách khỏi lượt hồi quy này.

Chạy lại đủ 79 tệp báo lỗi trên commit live cho kết quả 613 đạt, 107 lỗi và bốn bỏ qua. Đối chiếu từng tên phép thử, sau đó chạy lại 18 tệp trên mã cuối của bản xem trước được 308 đạt và hai lỗi. Một lỗi timeout NX83 lặp ở cả hai bản. Bộ đóng gói REL2 hết heap khi chạy chung, đạt 17/17 trên Mac và đạt 17/17 ở cả hai bản khi chạy riêng trong cùng container 3 GiB với giới hạn heap 1.536 MiB. Hai lượt Linux đều mất khoảng 64 giây.

Trong 79 tệp ban đầu, 63 tệp có lỗi cũng xuất hiện trên live và 16 tệp đạt khi chạy lại. Toàn bộ lỗi chỉ thấy ở bản xem trước đã được kiểm tra lại thành công. Xem `regression-comparison.json` để tra từng tệp và tên assertion, `isolated-release-result.json` cho đối chiếu REL2. Bộ chọn dừng ở 1.160 tệp.

## Test oracles updated

- `tests/npclook1.test.mjs:103` đổi ba thân được kiểm trong phòng từ P1/P2/P4 sang P15/P10/P9 ở cả hai cấp. Các phép đo xoay đầu và hướng nhìn giữ nguyên. Quyết định chủ dự án 22/11 yêu cầu thay chủ và khách trong cửa hàng bằng cư dân mới.
- `tests/npc4_npcqfix.test.mjs:358`–`360` đổi kỳ vọng tải và tạo clone P1/P2 trước khi có người ở TIER 0–1 thành không tải và không clone. TIER 2 vẫn kiểm hai lite, TIER 3 vẫn kiểm hai full. Quyết định chủ dự án 22/11 yêu cầu cấp thấp chỉ nạp thân có mặt gần người chơi.

- `tests/gfx_xb2c_warm_sources.test.mjs:20` đổi tier của fixture từ 1 sang 2 để vẫn chạy đường nạp trước bản lite, đúng quyết định 22/11 giới hạn TIER 0–1. Hai phép thử tiếp tục kiểm từng lần đóng ImageBitmap, tải lại và hủy khi nguồn phụ lỗi.

- `tests/npcidle3.test.mjs:135` và `tests/npcidle4.test.mjs:76` giữ nguyên SHA-256 `4dcc396e…27a5d3`. Trước đây hai test băm trực tiếp NPC4, nay mỗi test hoàn tác đúng các hunk P9–P15 đã rà soát trước khi băm. Đây là chuỗi provenance theo quyết định 22/11, vẫn phát hiện mọi thay đổi ngoài các hunk đó.
- `tests/shuttle/cifix124_compat.test.mjs:11`, `37`, `41` truyền cùng hàm hoàn tác vào hai callback NPCIDLE tách riêng để chạy lại. Trước đó bộ chạy chỉ truyền hàm thêm `playClip`. Các phép thử sửa sai một byte vẫn phải bị từ chối. Đây là bản chạy lại của hai oracle NPC4 theo yêu cầu provenance ngày 22/11.
- `tests/nq/nq14_tour.test.mjs:47`–`52` trước đây chỉ chấp nhận các dòng thêm GLB NQ từ pin ảnh gốc. Theo quy trình tài nguyên chủ dự án yêu cầu ngày 22/11, phép thử nay đòi hỏi thêm đúng 16 đường dẫn P9–P15 và atlas full/lite với trạng thái `A`. Ancestry, quy tắc NQ, dữ liệu và ảnh golden vẫn được kiểm như cũ.

## Tái lập

Dựng bằng `tools/npcmeshy7/build.mjs CAST_DIR WORKTREE SCRATCH` với meshoptimizer 1.0.1 và basisu ARM64 1.16.3. Các tham số `MESHOPT_MODULE` và `BASISU` trỏ vào công cụ đã cài riêng. Bake bằng `tools/npcmeshy7/bake.mjs` qua gpulock. Chụp với `tools/qa/npcmeshy7/city.mjs shots OUT TMP`, ghép bằng `tools/qa/npcmeshy7/sheet.mjs OUT`. Cấu hình và lệnh đo nằm trong `perf.md`.
