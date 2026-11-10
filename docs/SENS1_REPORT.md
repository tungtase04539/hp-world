# SENS1 — khái quát địa điểm nhóm D

Nền noibo thực: `1f5aa89622d1b69498c1d6780237a238d413cc44`. SHA `910970f23d558ac4c4c7ba15c7116cb864b8eaec` trong lệnh/log bên dưới chỉ là snapshot gốc của hộp SENS1, không phải SHA noibo. Mã và ảnh: commit `174516f`; guard bổ sung ID: `7b0bf1e`. Áp dụng quyết định chủ dự án 10/11, ưu tiên quyết định giữ nguyên cảng so với đề xuất trong LMAUDIT1 §4. Không push.

| Điểm | Thay đổi | Tệp chính |
|---|---|---|
| I036 | Gỡ cổng/trụ/chòi gác/biển và khối đặc trưng, cả hai phụ khu. Thay bằng ba khối đơn giản có tường/cổng kín. Loại thêm cổng ô đất tự sinh tại `(-616.9,-769.7)` phát hiện khi xem ảnh. | `js/world.js`, `js/general_sites.js`, `js/lm/general_compound.js` |
| I037 | Gỡ khối nhà khách theo nguồn; khối mới dùng biển “NHÀ KHÁCH”. Giữ dãy gara/cửa hàng phía trước. | ba tệp trên |
| I038 | Gỡ mô hình và biển kiểm định, rào/cổng cũ; thay “TRỤ SỞ CƠ QUAN”. Không thêm hoạt động kiểm định. | ba tệp trên |
| I058 | Gỡ mặt nhà/cổng/biển đơn vị; thay nhà ở thường, không tên đơn vị. | ba tệp trên |
| I059 | Gỡ công sở cũ, huy hiệu đỏ/vành vàng, cờ, cổng/rào và bố trí sân; gỡ vị trí cờ phụ. Thay “TRỤ SỞ CƠ QUAN”. | ba tệp trên |
| I061 | Gỡ nhà khách cũ, hồ/sân và các chi tiết nội bộ; thay khối “NHÀ KHÁCH”. Giữ nguyên builder ngân hàng bên cạnh. | ba tệp trên |
| I062 | Gỡ khối/biển cơ sở cũ; thay khuôn viên tường trơn, cổng thường và khối tổng quát. | ba tệp trên |
| I063 | Gỡ trạm xăng và nhận diện/bố trí cũ; thay khối đơn giản, mái che/trụ bơm tổng quát, biển “CÂY XĂNG”. | ba tệp trên |
| I072 | Gỡ vọng gác mái cong, biển, cờ và khối 5 tầng phía sau; thay khuôn viên tổng quát. | ba tệp trên |
| I117 | Gỡ nhà/cổng, huy hiệu, cờ và bảng tuyên truyền; thay khuôn viên tổng quát. | ba tệp trên |
| P011 | Xóa tên ở cả `name` và `row.name`; bộ sinh trả `null` cho candidate ID kể cả khi đổi tên/bật duyệt. Không dựng hình thay thế. | `content/gfx/xd7/placement.json`, `tools/site_publication.mjs`, `tools/gfx/xd7_lib/stops.mjs` |
| P055 | Như P011, ID `bus_stop:2e2a2f1930f5`. | ba tệp trên |
| P061 | Như P011, ID `bus_stop:c08d2fadfa29`. | ba tệp trên |

Mười điểm đã dựng đều dùng cùng bộ hình học hộp xác định, không có cờ/chòi/huy hiệu, không có cửa vào hoặc tương tác. Mười hai envelope (gồm hai phụ khu I036) thay footprint nguồn trước cell sink/kit/fabric, chặn nhà OSM/infill và rào/cổng ô đất trong vùng. `world.lmMasses` và collider đóng cả khuôn viên để truy vấn NPC, đường đi và xuống xe tránh bên trong. Không thêm NPC, quest hoặc nghiệp vụ hải quan. Bỏ ID nhận diện cũ khỏi `js/cellsink.js`; biển mới qua từ chung trong `tools/pages_manifest.json`.

Nhãn OSM đi qua `tools/process_osm.mjs` và bộ lọc `tools/site_publication.mjs`, không có công tắc URL/tier khôi phục. Đã chạy `node tools/process_osm.mjs --public-labels-only`: dữ liệu hiện không có nhãn cần gỡ nên `js/mapdata.js` giữ nguyên byte. Cùng bộ lọc được áp dụng ở đầu ra của lượt sinh đầy đủ. `tests/mapdata_repro.test.mjs` chỉ thêm dependency bộ sinh; thiếu bộ OSM/Overture ngoài repo nên lượt tái sinh đầy đủ được báo skip, không coi là đạt.

I012/I088 giữ nguyên tên, mô hình, cẩu, kho, cổng và nghề container. Guard ghim SHA-256 44 tệp liên quan cùng hai đoạn builder cảng trong world; `js/mapdata.js`, `js/buildings_real.js`, `js/anchorwalls.js`, `js/citygen.js`, `js/props.js`, `js/streetlife.js` không đổi byte. Hàm `cbWallRun` dùng chung giữ nguyên; wrapper cắt sáu mảnh tường sát I062/I063, giữ nguyên 44 mảnh còn lại theo object/source, gồm toàn bộ mặt cảng ngoài vùng thay thế. Các builder lân cận được kiểm băm trong `/work/evidence/SENS1/neighbour-preservation.json`. Dữ liệu footprint gốc không đổi; 72 footprint giao vùng được loại khi dựng, danh sách thô tại `footprint-removal.json`.

Ảnh: [contact sheet](SENS1_out/contact-sheet.png), [12 góc công trình](SENS1_out/sites-contact-sheet.png), [camera](SENS1_out/cameras.json), [kết quả](SENS1_out/summary.json). Một lần mở Chromium 156, một context, WebGL2/SwiftShader, tier 1, `quality=lite`, 640×360, 10:00 đóng băng, service worker bị chặn. 17 cặp = 10 điểm + 2 phụ khu I036 + 3 điểm P + 2 cảng. Sai lệch vị trí camera tối đa 0; quaternion tối đa `1.1025902413308586e-14`. Chỉ dùng kiểm chức năng/hình ảnh, không suy hiệu năng GPU.

Đã xem ảnh thật. Các góc I037 bị dãy cửa hàng ngoài khu che một phần; I036-side chụp gần tường. Ba điểm P ngoài bán kính chơi được giữ camera bằng cinematic free và chỉ hiện cảnh xa: bằng chứng chặn kích hoạt nằm ở kiểm tra dữ liệu/bộ sinh. Toast hướng dẫn/waypoint và xe/người khác trạng thái giữa hai lượt; không sửa ảnh để che khác biệt. Lượt camera P ban đầu bị giới hạn bán kính và ảnh sau đầu tiên I037 bị lượt dò cổng làm lệch: lưu nguyên các lần thử trong `/work/evidence/SENS1/paired/`, bộ ảnh trong docs dùng các cặp đã chụp lại đúng camera. Một request GLB bị hủy lúc reload, lần tải cuối thành công; 0 HTTP lỗi, 0 lỗi JS/console, 0 GLB lỗi cuối, `__hp.diag()` rỗng ở cả ba lần dựng. Dữ liệu live xác nhận 12/12 vùng đóng; 29 điểm spawn đang dùng và 517 tọa độ tương tác không giao vùng. Rà 1.379 tọa độ NPC/515 đoạn tuyến mẫu không giao vùng. Không chạy launcher GPU Windows của `diag/tour`; dùng cùng truy vấn diag và tour ảnh của công cụ hộp trong phiên CPU.

Kiểm chứng đã hoàn tất:

- `node --test tests/sensitive_sites.test.mjs`: 6/6 đạt, 0 skip/todo. Quét code/data phát hành sau bỏ comment như release, literal biển/canvas/atlas và từ vựng biển; khớp tên không phân biệt dấu. Giữ cụm có dấu “hai quán” nghĩa hai quán ăn để không đụng nội dung khác.
- Chép đúng guard cuối lên snapshot base: 1 đạt / 5 trượt; denylist, dữ liệu P và builder chưa tồn tại đều trượt; bảo toàn cảng đạt. Log đúng guard hiện tại: `guard-base-exact.log` (guard `7b0bf1e` chép lên đầu vào base lưu trong `base-guard-inputs.tar.gz` ngoài repo).
- Các bài E3c1/NX13 và hook đồ phố liên quan: 55/55 đạt; kiểm chữ biển release của hai module mới: 0 lỗi.
- `node tools/waterbfs.mjs`: 5/5 đích tới được.
- Bài tái sinh mapdata: 1 skip do thiếu 15 đầu vào OSM/Overture, được giữ nguyên điều kiện môi trường của base.
- Bộ chọn hoàn tất 216/1239 tệp bằng `node /work/attach/primer/test_select.mjs --base 910970f23d558ac4c4c7ba15c7116cb864b8eaec --run`: `TEST_SELECT pass=1898 fail=7 files=216 ms=5026533 skip=85`. Gốc/net 838 đạt/6 trượt/67 skip; v2 786/0/1; Pages 93/1/7; nhóm khác 72/0/8; máy chủ 109/0/2. Lượt đầu cũ bị dừng để sửa hồi quy và tránh hai Chrome; không dùng làm kết quả cuối.
- Sáu tệp trượt đã chạy lại trên base bằng `baseRerun` của accept_check và đều trượt: `e10_hermetic_census` (hợp đồng host path NPC5), `e3b_buildings` (thiếu `audit/herokit_keep_v1.json`), `gfx_capture_gate` (fixture camera cũ), `gfx_xb2a_provides` (cạnh import kit không nằm allowlist), `gfx_xb5b8_contract` (pin renderer snapshot gốc lệch), `gfx_xb2c_health` (worker hết thời hạn trên CPU). Không sửa ngoài phạm vi; `base-comparison-complete.json` tổng hợp sáu kết quả và JSON từng lượt.
- Lỗi mới thứ bảy ở `tests/pages/rel2_release_blockers.test.mjs` yêu cầu giữ cả 389 biển cũ, gồm các tên bị SENS1 thu hồi. Đã sửa đúng hợp đồng: 12 biển đơn vị bị gỡ, 2 biển chung được thêm; tái lập danh sách 389 biển và kiểm hash gốc để giữ nguyên từng byte/thứ tự của mọi biển còn lại. Không bỏ kiểm tra ngữ nghĩa/global của REL2. Kiểm lại bài đã sửa: 1 đạt/0 trượt/0 skip/todo (`rel2-sens1-update.log`); commit `65cb15b`. Lượt nghiệm thu sau sửa đã chạy lại đầy đủ bộ chọn và bài REL2 không còn trượt.

Lượt kiểm cache thế giới trên CPU hoàn tất cả T1/T3 và reload: mỗi lượt đều vào game, nhưng có một worker timeout và một lỗi cache worker; không có lỗi JS/upload/HTTP. Chạy lại toàn bộ tệp trên base, cùng môi trường và không có Chromium khác: cả bốn lượt đều gặp đúng worker timeout và lỗi cache như SENS1; tệp trượt trên base. Đây là lỗi có sẵn trong môi trường này, không suy hiệu năng từ hộp. JSON đầy đủ và bảng rút gọn: `cache-health-final.json`, `cache-health-summary.json`, `base-cache-health/world/health.json`, `base-comparison-cache.json`, `cache-comparison-final.json`.

Nghiệm thu bắt buộc trên commit `63b6e51`: `node /work/attach/primer/accept_check.mjs --tag SENS1 --tests-timeout-sec 7200 --out /work/evidence/SENS1/accept-check.json` trả exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Bộ chọn sau sửa: `TEST_SELECT pass=1899 fail=6 files=216 ms=4212352 skip=85`; 0 lỗi mới, 6 tệp lỗi có sẵn, 0 todo/skip thêm, 0 tệp chưa commit. Bước đối chiếu tự động có 5 tệp trượt trên base và tệp cache hết giới hạn 600 giây; lượt base cache độc lập đã chạy đủ cả bốn tải và thực sự trượt như ghi ở trên. Lượt base tự động gần nhất T1 đầu không có timeout: giữ cả hai kết quả, không coi cache là ổn định hoặc kết luận hiệu năng. `accept-check.json`/`accept-check.log` chứa nguyên kết quả và cảnh báo `tests_preexisting`. Sau nghiệm thu chỉ cập nhật báo cáo này; mã/test/ảnh giữ nguyên.

Bằng chứng thô và lịch sử các lần thử: `/work/evidence/SENS1/`. Giới hạn: chưa có bộ đầu vào để tái sinh OSM đầy đủ; SwiftShader chỉ kiểm chức năng/hình ảnh, không thay QA GPU thật.

STATUS: GO: 13 quyết định SENS1 đã áp dụng, guard và nghiệm thu đạt, cảng giữ nguyên; 6 tệp lỗi có sẵn trên base, không có lỗi mới.
