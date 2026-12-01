# CIFIX15 — pin bảo toàn SENS1 cũ sau tích hợp

Base hiện tại của hộp: `127323974144b79b243b5c567c8163e0ab116cab`, cây sạch khi bắt đầu; Node `v24.21.0`. Đã đọc primer trước, dùng tư liệu CIFIX15 và hợp đồng trong checkout; không tìm/dựng lại tổ tiên noibo. Tệp CI chưa xanh trên base này: đúng lệnh CI tái hiện **8 đạt / 1 hỏng / 0 skip**, exit 1.

## Nguyên nhân gốc

`tests/sensitive_sites.test.mjs:175` so SHA-256 của 44 tệp với `tests/fixtures/SENS1_preservation.json`. Fixture mới được nhập từ nhánh SENS1 cũ, ghim snapshot hộp `910970f…`; noibo nền của công việc đó là `1f5aa896…` theo `docs/SENS1_REPORT.md:3`. Nó được gộp vào cây đã có các thay đổi nghề cảng được duyệt riêng.

Phần `--stat` đầy đủ của `culprit.diff` liệt kê test/fixture được thêm mới nhưng không có bảy module nghề cảng bị lệch. `culprit_log.txt` ghi NX09 (`7c0442a`) và NX03 (`b73a65a`) được gộp lúc 13:53/13:52, NX18 (`d3dba11`) lúc 18:54, trước SENS1F (`4adb2bc`) lúc 19:33 ngày 10/11. CI ghi hash cẩu `c48dd612…`, trùng chính xác hash kết quả NX09 ở `docs/NX09_REPORT.md:78`, còn fixture đòi `1464f6d5…`. Đây là lỗi đưa pin nhánh cũ vào cây tích hợp; test mới đỏ ngay khi được thêm.

Trên base hiện tại, CIFIX13 đã sửa tiếp nhánh đo HUD không có CSS, nên hash cẩu là `9f95d248…` thay cho `c48dd612…` trong CI đính kèm. Rà đủ 44 mục phát hiện **7 pin lệch**, không chỉ mục đầu tiên làm vòng assertion dừng. Các pin tệp còn lại, hai đoạn world và anchorwalls đều khớp. `preservation-before.json` lưu toàn bộ kết quả, không che những lỗi sau lỗi đầu.

Giới hạn tư liệu: patch đính kèm bị cắt ở 2 MB ngay trong dòng JSON placement, nên không chứa hunk test phía sau. Kết luận dựa trên stat đầy đủ, log merge được cấp, hash CI, source hiện tại và hợp đồng/fixture đã có; không khẳng định đã đọc các hunk bị cắt hoặc có Git ancestor.

## Ngoại lệ sửa kỳ vọng test: bằng chứng cho đúng một test

Áp dụng ngoại lệ mục 3 của CIFIX15 cho test **“SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base”**. Đặc tả SENS1F dòng 3–5 yêu cầu “Keep everything SENS1 delivered (guard test, preservation pins, ports untouched…” và “Ports I012/I088 stay byte-identical”. Yêu cầu này giới hạn sửa hình ảnh SENS1F; nó không yêu cầu hoàn nguyên các chức năng cảng được tích hợp bởi NX09/NX03/NX18 và bản sửa CIFIX13. Bằng chứng từng thay đổi:

- `crane.js`: đặc tả NX09 yêu cầu “use a single coordinate space and actual rendered sizes/bounds” và “Do not alter physics/scoring/simulation, replay events, recorder” (trích ở `docs/CIFIX13_REPORT.md:21`). `docs/NX09_REPORT.md:26` mô tả dùng overlay làm origin và kích thước CSS, đo lại khi CSS/resize/camera đổi; dòng 31 xác nhận chỉ đổi HUD, giữ camera/physics/replay. `docs/CIFIX13_REPORT.md:19` xác định sửa tiếp: “Khi chưa có kích thước CSS, dùng rect stage và scale1”. Source hiện tại `js/jobs4/port/crane.js:217` thực hiện đúng cả hai nhánh. Giữ pin trước NX09 sẽ buộc loại bỏ HUD đã duyệt và sửa hồi quy CIFIX13. Test G3c và NX21 hiện có kiểm layout, replay, vật lý và vòng đời, không dùng pin mới làm oracle.
- `props.js`: `docs/v2/NX03_PORT_MATERIAL.md:67` yêu cầu constructor nhận `{version:1, bind, dispose}`, giữ đồng bộ và loại trừ factory; dòng 70–73 giữ geometry/colour/atlas/budget/socket khi không có port. `docs/NX03_REPORT.md:93` đã ghi rõ pin props lịch sử `7d6f…` và candidate NX03 `77e8…`. Test NX03 đối chiếu golden geometry/atlas/normals/sockets/budget trên cả năm profile; golden giữ nguyên.
- `crane_props.js`, `pilot_props.js`, `stevedore_props.js`, `truck_props.js`, `welder_props.js`: `docs/v2/NX18_PORT_CONSUMERS.md:5` yêu cầu cả năm constructor nhận optional ready materialPort; dòng 10–11 giữ public roots/update/sockets và export version 1. Dòng 13–18 giới hạn route vật liệu; truck vẫn giữ Basic lane paint local. Pin trước NX18 không thể đại diện cho API này. Test NX18 so toàn bộ 25 tổ hợp constructor/profile với golden no-port cũ, gồm byte geometry/index/attributes, transform, socket, atlas, render hook và budget; đồng thời kiểm port thật, lease và cleanup. Tất cả đạt trước/sau, golden không đổi.

Chỉ thay đúng bảy SHA-256 cố định dưới đây (`tests/fixtures/SENS1_preservation.json`); không tính kỳ vọng từ source lúc test chạy, không chấp nhận nhiều hash thay thế:

| Mục fixture | Giá trị cũ → mới | Căn cứ |
| --- | --- | --- |
| `:15` — `js/jobs4/port/crane.js` | `1464f6d59caaa31125509325cd9dda35415d1831f81f685e78ef8d567c6a31e4` → `9f95d248ec605aae188783ef0a72074bdd1b845782a3b9e588c20a64591f9a5e` | NX09 + CIFIX13 |
| `:16` — `js/jobs4/port/crane_props.js` | `6a732332530ffde222cfc2ff249e476d89a50d1787909691731e1e03636a1522` → `0a04f672e0127dfb13423d7938fa1de55ac3c6c3431ed127f2022017393719e3` | NX18 |
| `:20` — `js/jobs4/port/pilot_props.js` | `8ac430c5885d4c68a09bb6b25570f2ab6d21e63a704eb550cde91f07ce9e9420` → `43ef6e81224dbd8676eab4a09ea3490313dccea7a0584ba96d6048bdb7d2fb8f` | NX18 |
| `:21` — `js/jobs4/port/props.js` | `7d6fb93ec7e1fb40da4efa85759e402124b901281b260c075748c128f3cb01ec` → `77e871560960b7952511835e7a5260fbf9a9f2f74441d27f19e4bf022070b278` | NX03 |
| `:25` — `js/jobs4/port/stevedore_props.js` | `82934ab90f78e13ee7af7d44fd49db2d6a63a0a696ee455abe95109797cf2d94` → `f5120a5336e14c0735f5620d6e30114f8666325b597b623366b233b780326044` | NX18 |
| `:27` — `js/jobs4/port/truck_props.js` | `87a177e91311de8c52f349dfcc67c31eb0d28995ce597c2aa23e8c7758219aa4` → `0f646879898837fee074bdef2ba306f2d4d59257996703225d9f3a0573a859bc` | NX18 |
| `:29` — `js/jobs4/port/welder_props.js` | `381b254bd359e170246c244d76e70c2fb426f01e1b714513203a124c77e0189e` → `9e9321d06e7b9ed874e6ac8613fe644f2a5f30c0837c25ca15f4a39e062d7e9d` | NX18 |

Fixture dòng 3–4 bổ sung `integratedBase` và `approvalReport`, giữ `base` lịch sử để truy vết. `KNOWLEDGE.md:2353` ghi nguyên nhân và bẫy tích hợp. Mã `tests/sensitive_sites.test.mjs` nguyên byte; cả chín test và mọi assert/threshold/điều kiện môi trường nguyên vẹn. Giữ đúng 44 đường dẫn, 37 pin tệp còn lại, hai span world, anchorwalls và hai golden NX03/NX18. Kiểm âm áp dụng phép assert băm hiện có cho source cộng một byte newline: cả bảy trường hợp đều bị từ chối; `preservation-after.json` lưu kết quả. Không thêm test bỏ qua/todo hoặc lọc tên test.

Không sửa runtime để phục hồi pin đã lỗi thời: điều đó sẽ gỡ các API và bản sửa đã được duyệt nêu trên. Thay đổi chỉ gồm fixture, KNOWLEDGE và báo cáo; các sửa hình ảnh SENS1F, cảng I012/I088 trong world, P011/P055/P061 và gameplay giữ nguyên byte.

## Lệnh và số liệu trước/sau

Từ gốc repo, trước và sau đều chạy đúng lệnh CI, không thêm biến môi trường:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/sensitive_sites.test.mjs
```

Trước: 8/1/0, exit 1; sau: 9/0/0, exit 0. Log: `sensitive-before.tap`, `sensitive-after.tap`.

Các bài liên quan dùng source/test/golden hiện có. Đích NX03/NX18 chỉ nhận biến xuất bằng chứng, không dùng input thay thế:

```sh
NX03_EVIDENCE=/work/evidence/cifix15/nx03-before node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx03_port_material.test.mjs
NX18_EVIDENCE=/work/evidence/cifix15/nx18-before node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx18_port_consumers.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_mount.test.mjs tests/v2/g3c_crane.test.mjs tests/v2/nx21_port_isolation.test.mjs
```

| Nhóm | Trước đạt/hỏng/skip | Sau đạt/hỏng/skip |
| --- | --- | --- |
| Sensitive sites | 8/1/0 | 9/0/0 |
| NX03 common material port | 17/0/0 | 17/0/0 |
| NX18 năm consumer | 37/0/0 | 37/0/0 |
| G3c mount + crane + NX21 (kể cả G3a/G3c consumer) | 63/0/0 | 63/0/0 |
| Tổng sáu tệp | **125/1/0** | **126/0/0** |

Đã xem plan `node /work/attach/primer/test_select.mjs --base 127323974144b79b243b5c567c8163e0ab116cab --json`: full=false, 30/1287 tệp khi fixture và KNOWLEDGE đổi. Các match quét thư mục kéo theo AI, ring, phone… nằm ngoài khu vực sửa. Theo CIFIX15 mục 4, chỉ thực thi sáu tệp trong bảng bằng `runTests` nguyên bản của selector, concurrency 1; danh sách và lý do lưu trong `affected-tests.json`, executor ngoài repo `run-affected.mjs`. Không chạy toàn suite hoặc toàn plan bảo thủ.

```sh
NX03_EVIDENCE=/work/evidence/cifix15/nx03-after NX18_EVIDENCE=/work/evidence/cifix15/nx18-after NX21_MATRIX_OUT=/work/evidence/cifix15/nx21-matrix-after.json node /work/evidence/cifix15/run-affected.mjs
```

`TEST_SELECT pass=126 fail=0 files=6 ms=156823`, exit 0; không có skip, cancelled hoặc todo. `selected-after.log` giữ kết quả đầy đủ. NX21 chạy các invariant hiện tại, source export và ma trận mutation; audit lịch sử opt-in không được yêu cầu, không phải một test skip.

Kiểm cấu trúc sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX15 --spec /in/task.md --no-tests --out /work/evidence/cifix15/acceptance.json`. Cờ `--no-tests` chỉ dùng ở bước kiểm cấu trúc để giữ phạm vi CIFIX15; sáu tệp đã chạy bằng selector có kết quả ở trên.

Bằng chứng lưu dần tại `/work/evidence/cifix15/`: TAP trước/sau, fixture gốc, `approved-pin-updates.json`, `preservation-before.json`, `preservation-after.json`, hash test/golden, log chọn test, ma trận NX21 và dữ liệu NX03/NX18. Không chạy browser vì không thay runtime/ảnh; không kết luận hiệu năng hay QA GPU. Không cài phụ thuộc, đổi asset/ASSETS_SHA, tools/ai, push/deploy.

STATUS: GO
