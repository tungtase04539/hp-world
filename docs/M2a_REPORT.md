# M2a — Địa hình bờ biển Đồ Sơn (bản cơ bản)

COAST_SHORE: FAIL đường nước trên 2 bãi chưa đạt và BFS còn rò nước/bước nhảy không có collider; chưa được tích hợp.

BASE: `0cd9f96e8e20c7ebfd4b564861ac026e59609950` (snapshot noibo trong hộp). Candidate là commit M2a mang báo cáo này; SHA commit cuối lưu ở `candidate.sha` trong gói bằng chứng để tránh tự tham chiếu. Nguồn D9 coast.json SHA-256 `23dbd2df71d7bc00d552d1cb19204ffe93f78a151a874a57d6e8eedce8a10ced`. Runtime SHA-256 `ee251090d4c40776a1c5e5e5c64e1f3a4d20a35f9ff1e919e8b24e7ab27e016c`. Manifest SHA-256 `674d0c7f75850bcb2061fc2d374e313f6ceae6ff2737bc5b5c2ff0750f0a3d39`.

Đã đọc primer trước khi khám phá mã; đọc CLAUDE.md, KNOWLEDGE.md §3/§4/J4, D9 SPEC §5.1–5.3/§12 M2.1–M2.2 và OWNER_ANSWERS_1311. Tất cả source REQUIRES đạt (`requires.json`); hai REQUIRES_LOG do host kiểm, không đọc log cuối. Census BASE không có hit (`census.txt`). Không cần sửa ngoài WRITE_SET; không dùng incidental.

Compiler `tools/doson/coast_build.mjs` thuần Node đọc D9, kiểm dữ liệu và sinh manifest `hp.doson.coast-terrain/1`, shore, headlands, walls, topology và sea_floor. Đầu ra sắp khóa/id ổn định, số làm tròn 3 chữ số; mỗi payload có SHA-256. `sea_floor.json` mô tả lưới 8 m, 439826 ô biển thưa trong `sea_floor_cells.json.gz` (schema `[index,heightY,shoreDistanceM,beachIndex]`, tọa độ tâm lấy từ bounds/width/stepM). Độ sâu theo profile tới −5 m, nối tới −8 ở 1.500 m và −15 ở 4.500 m, kẹp đáy −15. Hai lần `--check` đều exit 0, SHA toàn bộ payload và runtime trùng (`build_check_1.json`, `build_check_2.json`, `build_sha_1.txt`, `build_sha_2.txt`).

`js/doson_coast_terrain.js` xuất coastHeight/coastBand/isCoastWater/coastGroundAt cùng các hàm hình học thuần. Module không import three/browser/core, không đăng ký provider. Compiler sinh khối dữ liệu trong module để giữ nguyên guard offline M1a; khối đó được kiểm/hash cùng shore.json. M2d chịu trách nhiệm nạp dưới `?doson=1`, gắn decorator lên ground của zone, tạo mesh và gắn collider; hiện cả ON/OFF runtime đều chưa dùng decorator. Parapet +4,9 m thuộc mesh M2d, không nâng terrain thành đỉnh giả. 47 đoạn mặt kè/collider được xuất, chưa gắn vào world.

Mặt cắt dùng offset dương ra biển tính từ OSM y +1,0; khoảng cách dọc pháp tuyến được đảo từ dải giữa hai mẫu. Phần mặt kè 0,8→2,8 m giữ kích thước; cát khô co/giãn về widthM, đường nước tĩnh ở offset +25 m; phần sâu giữ khoảng cách tương đối từ giao +1 của profile nguồn. Profile gốc nằm trong shore.json. Ví dụ narrow: giao +1 nguồn ở 16 m, −2 tại offset OSM 104 m, −5 tại 384 m; wide: giao +1 ở 52 m, −2 tại 128 m, chặn band tại −5 ở 402,286 m. Blend smoothstep 25 m sau mép inland của profile; cap đầu dải cũng giảm êm theo tiếp tuyến. Không thu dải để né LM.doson.

| Bãi | Mẫu OSM | widthM | y bờ (m) | y=0 theo pháp tuyến (m) | Promenade/toe (m) | Kết quả |
|---|---:|---:|---|---|---|---|
| `ds_beach_hai_son` | 29 | 36 | 1 | 25 | N/A / N/A | PASS |
| `ds_beach_khu1_a` | 11 | 10 | 1 | 25–91.803; có mẫu không tìm được contour liên tục hoặc ngoài 15–35 | 4 / 1.6 | FAIL |
| `ds_beach_khu1_b` | 15 | 34 | 1 | 25 | 4 / 1.6 | PASS |
| `ds_beach_khu2` | 24 | 40 | 1 | 25 | 4 / 2 | PASS |
| `ds_beach_khu3_a` | 0 | 14 | N/A | N/A | N/A / N/A | N/A |
| `ds_beach_khu3_b` | 18 | 20 | 1 | 25–27.868; có mẫu không tìm được contour liên tục hoặc ngoài 15–35 | N/A / N/A | FAIL |

Tổng 97/97 mẫu có y bờ +1,000. M2.2 đạt tại toàn bộ 50 mẫu thuộc ba bãi có kè: promenade +4,000, narrow toe +1,600, wide toe +2,000 (sai số số hóa <0,001 m). Ba bãi Hải Sơn, Khu 1 nam, Khu 2 đạt cả đường nước 25 m. Chi tiết từng mẫu ở `shore_table.json`; không coi N/A là đạt.

Khu 1 bắc chưa đạt tại mẫu 1 và 9 (chỉ số 0): các dải pháp tuyến chồng nhau, mẫu 9 có contour đầu tiên 91,803 m, mẫu 1 không có contour liên tục trong 100 m. Khu 3(b) chưa đạt tại mẫu 2,3,4,6,11,15,16; chuỗi có ba đoạn dài >60 m và đường offset 25 m cắt coast 9 lần (`topology.json`). Bộ dựng hiện chọn nhánh gần bờ nhất, nên khi nhánh đổi có bước nhảy; đây là giới hạn chưa giải quyết của candidate, không chỉ là một cảnh báo dữ liệu. Không sửa OSM/pháp tuyến để ép kiểm tra đạt.

Khu 3(a): D9 có 0 mẫu coastline, polygon cách bờ 167 m và QA note được giữ. Band/backLine rỗng với status `no-coastline`; không suy ra bờ từ polygon hay centre/seaward, không bịa sample. M2.1 ở đây là N/A. `coastWays` chỉ có osm/name/nPts, không có tọa độ polyline; headlands.json giữ profile rocky_headland nguyên bản (+15 ở −20, +0,6 ở 12, −4 ở 60), metadata và trạng thái thiếu geometry. Không nối thẳng các đầu bãi thành mỏm đá. Vì vậy phần dựng headland giữa các bãi chưa hoàn thành; cần geometry OSM có nguồn ở lượt tiếp theo.

BFS dùng h < −0,8, 8 láng giềng, mặc định STEP 8 m (`--step` cấu hình), trên box [8008,16496] × [11720,23104]. Hạt giống là ô biên biển ướt cách bờ và offset phía biển ≥3.000 m: 1.352 hạt, 1.073.822 ô reachable. Kết quả cuối: 17 quan sát rò nước, 0 lỗ NaN/undefined, 240 quan sát bước nhảy >1,5 m thiếu collider (`coast_bfs.json`, exit 1). Leaks kiểm toàn bộ dải local phía đất liền, gồm blend 25 m và cap; không tuyên bố toàn bộ half-plane của một pháp tuyến là đất. Mỗi bước nhảy được chia nhỏ tới khoảng 0,016 m để phân biệt mặt dốc liên tục với bước đứng; số 240 là quan sát trên cạnh lưới, không phải 240 cấu trúc độc lập. Collider kè được kiểm id/tọa độ/cao độ; không thêm collider giả vào các đường nối để che lỗi.

OQ4 đã quyết: biển tĩnh y 0 + painted wet band, không có thủy triều; đây là lựa chọn chủ dự án, không phải phần bị bỏ sót. M2a mới cung cấp cao độ/dải ướt, vẽ vật liệu do M2d gắn. OQ3 giữ id/tên theo D9 §5.2; không thêm player-visible text. Street View captures chỉ là tham chiếu nội bộ, không có trong hộp: không yêu cầu, không đợi, không tái tạo hay phát hành ảnh. Không tuyên bố chủ dự án/visual approval.

LM.doson [11550,16759] nằm trong khu1_a (offset −4,711593 m); core +43,135546 → candidate +1,401642 m, Δ −41,733905 m. M2d phải xử lý/neo lại placeholder, sign, pier, collider liên quan khi gắn override. LM.hondau [13999,21128] và EXTRAS.baodai BASE [11562,18780] ngoài dải, Δ=0. Thêm 200 điểm đất khô seeded 1311 ở ngoài coastBand, core ≥1 m: Δ=0 (`landmark_deltas.json`). Không sửa core để làm các delta này.

Flag OFF: `mapdata.js` SHA và tập 43 tệp của index.html + bao đóng import ESM tĩnh trùng BASE; không tệp WRITE_SET trong tập. Closure SHA `24a0c1132d0bcd7f505fb8517784b4dd94fb8d550bce4be338777327b7cfb58b`. Hai lượt waterbfs ở HEAD và detached BASE đều exit 0, stdout SHA `454a7358121e5dcb321211dfe0052692fcd4548eb0ae002766334d6003626ca6`, ảnh debug SHA `3282d999835a4133cb29f79d25b57a819821f10c4f13351bdbe99264a03ffdda` (`flagoff.json`). Đây là kiểm tra tĩnh và Node; không chạy browser/GPU theo task.

Kiểm thử đầu tiên trước implementation đỏ đúng `M2a coastline height NaN` (`base_red.tap`, exit 1), không SyntaxError/timeout/skip. Bộ riêng cuối: 20 bài, 19 đạt/1 lỗi/0 skip; lỗi yêu cầu đường nước trên toàn bộ mẫu thật được giữ đỏ, không nới chuẩn. Fixtures: bãi thẳng tổng hợp + excerpt Khu 2 thật, ba fixture hỏng được từ chối, determinism/hash/tamper, pure decorator/null/yRef, profile spot, đảo input, đáy biển và BFS có injection rò/lỗ/vách, bãi tổng hợp sạch. Lệnh: `timeout -k 5 600 node --test --test-concurrency=1 --test-reporter=tap tests/doson_coast_terrain.test.mjs` (`final.tap`).

A7 chạy đúng danh sách được giao với --test-concurrency=1 và timeout 1200; BASE 58 đạt/4 lỗi/0 skip, HEAD cuối 77 đạt/5 lỗi/0 skip. Bốn lỗi cùng tên/cùng nguyên nhân đã có ở BASE: `M1c flag-off leaves boot bytes and the module import boundary intact` (pin js/main.js cũ), `E10 every pinned Git, host or box input declares its environment contract` (tests/pages/txp2c_modules.test.mjs), `NX225 real E10 census passes every assertion with an empty missing list`, `NX225 real NX20 census passes by test name`. Lỗi mới duy nhất là M2a waterline nêu trên. Không sửa bài/pin/census nền để hợp thức hóa. `ci_brand_grep` exit 0 ở cả hai; `check_i18n_content --ci` exit 0 ở cả hai, vẫn 167 finding nền (khác số tệp do JSON số mới), không có finding mới. Bảng đối chiếu tên ở `regression_comparison.json`, exit/log riêng trong evidence.

Selector chính thức (`selection.json`, lệnh A7 --json --no-cache trước commit) yêu cầu FULL vì fixture mới bị các test quét rộng phụ thuộc. Quy tắc SELECTOR FULL được tuân thủ: không gọi --run/full và không chạy toàn bộ suite. Không có dòng TEST_SELECT pass=... fail=... thực thi để báo cáo; giữ nguyên dòng TEST_SELECT_INFO và lý do FULL trong `TEST_SELECT.txt`, không bịa số pass/fail. Đây là FAIL A7 vì full=false bắt buộc. Không né selector bằng sửa tool/fixture ngoài phạm vi.

Phạm vi: chỉ file mới trong WRITE_SET; các đường dẫn core, dữ liệu D9, content/v2, content/cityx, KNOWLEDGE và STREET_PLAN_SOURCE_PATHS không đổi. Provides module/tool/manifest có đủ; Provides `COAST_SHORE: PASS` không đạt và cố ý báo `FAIL` theo kết quả thật. `self_review.md` chấm TASK 1–5 và A0–A8, không có FAIL bắt buộc nào bị coi là GO. Evidence ở gói OUT: requires/census, red/final TAP, hash hai lần, BFS/table/topology, delta landmark, flag-off, hồi quy/exit, selection, review, scope và báo cáo trùng byte. Detached BASE được gỡ sau khi lưu so sánh. Không install/download/network/sub-agent/push/deploy.

## M2a (2026-11-13)

Giữ bản đồ bờ OSM độc lập MASK 40 m; đảo dải pháp tuyến giúp toe/prom cao độ đúng tại góc, nhưng các dải tự chồng vẫn phải được giải quyết như vấn đề topology trước khi gắn runtime. Kiểm BFS cả transition; nếu chỉ kiểm cát khô sẽ bỏ qua 17 quan sát rò. Không suy ra đường bờ từ metadata thiếu tọa độ; N/A phải hiện rõ. Sinh khối dữ liệu numeric trong module giữ guard offline M1a, tránh thêm import content vào runtime hiện hành. Các chốt chưa đạt được để đỏ và bàn giao cùng số đo.

STATUS: NO-GO: M2.1 còn lỗi đường nước trên khu1_a/khu3_b, BFS 17 leaks/240 cliffs; thiếu geometry headland; selector FULL
