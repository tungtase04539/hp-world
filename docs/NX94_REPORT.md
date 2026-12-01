# NX94 / NXWd — dịch vụ chụp ảnh đặt riêng trực tuyến

Nguồn hợp đồng: `be619be7265ce107524cb4ee895279c330269e7e`; base được nhận trong hộp: `6fcdf12cb3f005b90a82786c75c84756f8673225` (một commit `base`). Mã/kiểm thử: `1be9a91`, sửa import fixture: `3c786d4`, assertion hoàn tất >90 s sau upload: `fb88766`, chặn G2 finish qua HTTP: `d1b2dfd`.

Đầu vào `/work/attach/NXWd-in/SHA256SUMS` và kiểm `inputs` đạt 9/9; `requires` đạt 18/18; `provides` đạt 4/4. Mọi SHA256 của anchor production trong `source-hashes.json` khớp base được nhận. Riêng `i1b_boot.test.js` có SHA khác anchor nguồn, phù hợp bản NXWg đã dùng discovery các feature svc. Bằng chứng: `input-sha256.txt`, `contracts-inputs.txt`, `contracts-requires.txt`, `contracts-provides.txt`, `base-admission.txt`.

Bốn `REQUIRES_LOG` G6g/G16d/G11FUFU/NXWg không tồn tại trong lịch sử một commit (`contracts-log.txt`, exit 1). Không suy ra hay tạo lại bằng chứng merge.

## Hành vi

G0c tìm `svc_photo`; adapter dùng `registerServiceProvider(app,SERVICE_KIND,provider)` và `registerServiceWorkRoutes`. Không chờ `whenI1Ready`. NXWg giữ identity, slot `svc_photo`, inner task G6, order binding, event hash, evaluation và consume; G11 là nơi duy nhất ghi `svc_buy`/`svc_wage`. Context offer lấy policy G6/I1 đang dùng, bao gồm thời tiết, Sổ và talent; service lookup còn lại thực hiện trong lời gọi.

Báo giá dùng `shop_sim.basePrice(tables,'chup_anh')`, hiện `economy.services.photo.buyerMin=20000`. Giữ nguyên `servicePay` khung 20000–60000. Không tạo đường cong bậc–giá; giá không chọn lương.

Seller tải JPEG lên G16 trước, rồi gửi work có `photoId`. Sau transaction chấm của kernel, adapter khóa hai account theo thứ tự bằng `bindOpenOrder(q,…)`, dùng `readVerified(q,…)` để gắn source đã commit. Gắn owner seller, mission NULL, UUID source, task/order, image/tile SHA256, shot/authority hash, upload receipt fingerprint và shot được deliver chọn. Kiểm fingerprint G16 gốc ngăn dữ liệu đã bị thay đổi trước bind. Scorer G6 thật chấm lại immutable events; không tin score từ client.

Capture phải nằm trong `[accepted_at,submitted_at]`, chênh `accepted_at+chosen.atMs` không quá `captureFutureMs=2000`. Camera x/z khớp codec G6 cm (nửa bước lượng tử tối đa 0,005 m); vị trí, kích thước, FOV khớp, quaternion cho phép một bước codec do chuẩn hóa. Shot G16 gốc không bị làm tròn/làm lại. Không thay capture bằng thời điểm encode/upload.

Giữa kernel submit và bind có một ranh giới commit: nếu bind thất bại hoặc tiến trình dừng, evaluation có thể đã lưu nhưng `photoBinding` chưa có. Verify/deliver từ chối `photo_unbound`, không tiền/ảnh; retry đúng events/photoId hoàn tất bind. Kiểm thử fault giữa hai bước chứng minh trạng thái đóng an toàn này. Không mở transaction lồng trong q của G11.

Deliver sau account locks G11 lấy blocking `pg_advisory_xact_lock(hashtext('v2so:' || buyer))`, kiểm lại source ownership/mission/hash/metadata/receipt và capacity hiện tại 100. Copy giữ nguyên image, tile, shot, authority, captured_at_ms; mission NULL, nguồn vẫn của seller. Buyer UUID dùng 32 hex đầu SHA256 của `g11:photo:` + order.id, định dạng 8-4-4-4-12. Consume trong cùng q với copy; ledger hỏng rollback cả hai. Done receipt G11 + UUID cố định ngăn replay/xóa ảnh tạo bản thứ hai.

G16 kiểm tuổi ảnh/thẩm quyền tại albumPost ban đầu. Deliver không gọi captureAge, không albumPost lồng, không đặt camera người mua, không tạo nhiệm vụ/phần thưởng.

## Kiểm thử và số liệu

- Base trước sửa production: `regression-base.txt`, exit 1, 20 fail; witness thật `NX94_BASE_WITNESS {"status":503,"body":{"error":"service_unavailable"}}`. Không import provider mới, không lỗi thiếu module làm witness. Bản thử đầu lỗi cú pháp fixture đã giữ riêng trong `regression-base-syntax.txt`; đó không phải witness.
- Final: `regression.txt`, exit 0, 29 pass / 0 fail / 0 skip, chạy lại sau `d1b2dfd`. HTTP boot bình thường trả `404 work_missing` cho task thiếu, sau prepare quote/start → G16 upload → submit → complete thành công. GET jobs4 đạt 200; ordinary finish cùng reservation trả 403, không đổi task và không tạo `job4_wage`.
- `boot-orders.txt`, exit 0: 6 pass / 0 fail; các thứ tự discovery I1a/I1b thật. Kiểm NX94 riêng chạy sorted, reversed, shuffled với svc_photo trước services/service_tour; provider đúng một lần, mọi stop có timers.count=0. Explicit disabled feature/registry dùng proxy không cho bất kỳ host access; normal disabled boot không có provider/route photo.
- `selection-initial.json`: full=false, 244/1333 tệp; sau khi thêm báo cáo, `selection.json`: full=false, 245/1333, chỉ thêm `tests/v2/nx48_asset_manifest.test.mjs` (`selection-delta.json`). Tệp thêm này đạt 54/54, exit 0 (`nx48-selection-delta.txt`). JSON cuối được làm mới trong `selection-handoff-command.txt`; `selection-handoff-delta.json` xác nhận không thêm/bớt tệp.
- `test_select.txt`: exit 124 sau deadline 1800 s, dừng trong nhóm Pages, chưa chạy nhóm other/server. Hai nhóm hoàn tất: root/net 45 pass / 0 fail / 1 skip; V2 244 pass / 1 fail / 1 skip. Không phát dòng tổng `TEST_SELECT pass=… fail=…`; không tạo số tổng giả. Dòng literal có thật: `TEST_SELECT_INFO base=6fcdf12cb3f005b90a82786c75c84756f8673225 changed=4 selected=244/1333 full=no graph_ms=2281 parsed=4186 reparsed=0`. Các skip upstream do thiếu input/storage; không có skip trong test NX94.
- Lượt selector bắt đầu trước commit `3c786d4` thấy lỗi G16a do fixture NX94 import trực tiếp validator nội bộ. Đã chuyển sang cổng `validateCommand`; `current-g16a.txt` và `baseline-g16a.txt` đều exit 0, 3/3 đạt. Không gọi lỗi ban đầu là lỗi có sẵn trên base.
- Chạy bù đúng selection cuối bằng `runTests` nguyên bản, không full suite: nhóm Pages 2 tệp exit 0, literal `TEST_SELECT pass=46 fail=0 files=2 ms=497778 skip=4` (`selected-pages.txt`); nhóm khác không DB 8 tệp exit 0, literal `TEST_SELECT pass=102 fail=0 files=8 ms=21326 skip=6` (`selected-pure-other.txt`). Các skip là giới hạn input storage/môi trường upstream. Nhóm server 186 tệp cũng chạm deadline 1800 s, exit 124 tại `server/test/g18_origin.test.js`, tệp thứ 57; không có lỗi assertion mới trong đoạn đã chạy, nhưng không có total hoàn tất. Mốc và 129 tệp chưa tới lưu trong `server-progress.jsonl`, `selected-server-not-reached.json`; không thay kết quả exit 124 của lệnh selector bắt buộc.
- Tệp nhóm khác còn lại có boot DB (`tests/docs/nx141_van_hanh_v2_refs.test.mjs`) chạy riêng sau nhóm server, exit 0: `TEST_SELECT pass=16 fail=0 files=1 ms=14984` (`selected-db-other.txt`).
- Tiếp tục suffix server chưa hoàn tất, loại các tệp đã kiểm riêng: `continue-server.mjs` chỉ nhận đường dẫn trong selection, full=false, concurrency=1. Nhóm đầu 41 tệp đạt exit 0: `TEST_SELECT pass=231 fail=0 files=41 ms=1138339 skip=1` (`selected-server-continuation-1.txt`). Skip duy nhất đòi PostgreSQL disposable để kiểm khóa nhiều connection.
- Nhóm server tiếp 41 tệp: exit 1, `TEST_SELECT pass=420 fail=7 files=41 ms=1374394 skip=3` (`selected-server-continuation-2.txt`). Sáu ca NX102 census thất bại vì route `POST /v1/services/photo/work` chưa có classification trong inventory hiện hữu; trace đầu ở `server/test/nx102_route_census.test.js:104`, các ca phụ thuộc ở 139/159/166/176/237. NX90 có một lỗi ở dòng 114: replay claim trả `403 not_eligible`, trước đó `200`. Cả hai được đối chứng trên base; không sửa fixture/schema ngoài phạm vi NX94.
- Đối chứng cùng hai tệp census/NX90 trên base (`baseline-census-nx90.txt`, exit 1): 12 pass / 3 fail / 3 cancelled. NX90 tái hiện chính xác `403 not_eligible` tại dòng 114, là lỗi có sẵn. Hai ca census tại 156/163 đạt trên base nhưng candidate lỗi do thêm route photo; census production/failed-positive-control/injected-auth chạm timeout 90 s trên base, strict-empty và cleanup cũng lỗi riêng. Không gọi cả sáu lỗi census là mới hoặc tuyên bố tệp base đạt. Không sửa census, fixture hay ratchet để né coverage.
- Nhóm server cuối 39 tệp: exit 0, `TEST_SELECT pass=219 fail=0 files=39 ms=1139412 skip=6` (`selected-server-continuation-3.txt`). Sáu skip đòi uWebSockets không có trong hộp. Discovery G0c chứa `svc_photo`, khớp explicit feature list; flag-off và cleanup timer/bus đạt. Các lượt kiểm bù đã đi tới mọi đường dẫn selection bị ngắt trước đó; điều này không thay exit 124 và dòng tổng còn thiếu của selector bắt buộc. Literal của mọi lượt selector nằm trong `test_select_lines.txt`; không cộng các lượt chồng lặp thành một kết quả giả.
- Finance HTTP: quality 1,25, seconds 230 (order bắt đầu muộn 10 s), bill 20000, wage 15572; đúng hai ledger `svc_buy=-20000`, `svc_wage=15572`, một buyer copy. Capture=1793555391837, upload=1793555416837 (encode trễ 25 s), complete=1793555630084 (>90 s sau upload).
- Hai tài khoản mới, cùng duration: quality 1,25 → wage 16250; valid quality 0,8 → wage 10400; buyer đều 20000. servicePay với báo giá 20000 và 60000 cho cùng proof trả cùng wage.
- Fault tại ledger sau delivery quan sát copies=1, task_status=done trong q; sau rollback copies/payment/log=0, task giữ nguyên accepted, order open; retry giao đúng một lần.

Các fixture còn gồm two/day→third pair_cap, HTTP concurrent complete/replay, buyer delete+replay, thiếu/khác owner/mission/time/camera, chosen shot khác ảnh cuối, source hash/tile/authority đổi và source xóa, source không có upload receipt, bind replay/fault, lệch clock ±2000 đạt và 2001/25000 từ chối, album100/freed slot, destination duplicate. AlbumList, HTTP image/tile và service.albumImage trả đúng byte JPEG gốc.

Solo twin chạy createSoloJobs4 với cùng G6 task/scorer cho quality 1,25/0,8 và verifiedMinutes giống host. createSoloSo + createIndexedAlbum thật trên fixture driver IDB tuần tự dùng chung G16 validator, kiểm JPEG sai, tuổi ảnh, camera, encode trễ giữ instant, capacity100 và replay. Player commissions chỉ có HTTP online; không thêm prepare/quote vào solo.

Hai test upstream có lỗi mới do expectation provider cố định. Cùng lệnh chạy hai tệp trên base đạt 6/6, exit 0 (`upstream-provider-base.txt`); trên candidate 2 pass / 4 fail, exit 1 (`upstream-provider-candidate.txt`). NX99 tại `server/test/nx99_registration.test.js:30` mong `[eat,fleet_rental,ride]`, thực tế `[eat,fleet_rental,photo,ride]`. Ba thứ tự sorted/reversed/shuffled của NXWg tại `server/test/nxwg_boot.test.js:58` mong `[eat,fleet_rental,repair,ride]`, thực tế thêm `photo` trước `repair`; assertion count=4 ở dòng 60 cũng cần chủ sở hữu cập nhật. Không gọi đây là lỗi có sẵn. Theo ranh giới đề bài, dừng nhánh sửa các test upstream này; không ẩn provider hay đổi registry để né expectation.

Kiểm thêm kernel NXWg, G11 và G16: `core-contracts.txt`, exit 1, 82 pass / 1 fail / 0 skip. Lỗi mới ở `server/test/nxwg_work.test.js:379`: fixture chạy registry thật rồi đăng ký provider giả cho cả repair/photo/tour tại dòng 390; `photo` thật đã tồn tại nên `service_provider_registered` bọc trong `v2_feature_failed:svc_fixture`. Cùng tệp trên base: `nxwg-work-base.txt`, 26 pass / 1 fail; chính ca HTTP dòng 379 đạt. Lỗi base ở ca khác, dòng 167, mong quality 0,8 nhưng được 1,25 (fixture xoay camera tuyệt đối trên task có seed ngẫu nhiên); ca đó đạt trên candidate. Không tuyên bố cả tệp base xanh và không sửa test upstream. Tổng cộng đã xác nhận năm lỗi tương thích mới cần chủ sở hữu NX99/NXWg xử lý; NX94 kiểm trực tiếp G2 và low-quality bằng fixture của mình.

## Lệnh và bằng chứng

Mọi đường dẫn bằng chứng dưới `/work/evidence/nxwd/`. `BASE=6fcdf12cb3f005b90a82786c75c84756f8673225`, `INPUT=/work/attach/NXWd-in`. `commands.jsonl` ghi nguyên argv, exit, thời gian và log cho từng lượt kiểm; các log giữ cả stdout/stderr và dòng `EXIT`. Không chạy full suite. Lượt selector quá giờ không chứng nhận các tệp chưa chạy.

| Lệnh (từ gốc repo nếu không ghi khác) | Exit / kết quả | Bằng chứng |
|---|---|---|
| `cd /work/attach/NXWd-in && sha256sum -c SHA256SUMS` | 0, 9/9 | `input-sha256.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" inputs` | 0 | `contracts-inputs.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" requires` | 0, 18/18 | `contracts-requires.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" provides` | 0, 4/4 | `contracts-provides-final.txt` |
| `node "$INPUT/run-deadline.mjs" 120 node /work/attach/primer/test_select.mjs --base "$BASE" --json` | 0, full=false | `selection-command.txt`, `selection-final-command.txt`, `selection.json` |
| `node "$INPUT/run-deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 124, chưa hoàn tất | `test_select.txt`, `selection-timeout-summary.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx94_photo.test.js` (production base, trước sửa) | 1, HTTP 503 thật | `regression-base.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx94_*.test.js` | 0, 29/29 | `regression.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/i1b_boot.test.js server/test/i1a_coordinator.test.js` | 0, 6/6 | `boot-orders.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx99_registration.test.js server/test/nxwg_boot.test.js` | 1, 2 pass / 4 fail | `upstream-provider-candidate.txt` |
| Cùng hai tệp trên worktree base, thêm `--import /work/evidence/nxwd/base-deps.mjs` trước `--test` | 0, 6/6 | `upstream-provider-base.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nxwg_work.test.js server/test/services_v2_engine.test.js server/test/so_v2.test.js` | 1, 82 pass / 1 fail | `core-contracts.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --import /work/evidence/nxwd/base-deps.mjs --test --test-concurrency=1 server/test/nxwg_work.test.js` (worktree base) | 1, 26 pass / 1 fail khác; ca HTTP đạt | `nxwg-work-base.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --import /work/evidence/nxwd/base-deps.mjs --test --test-concurrency=1 server/test/nx102_route_census.test.js server/test/nx90_claim_relationship.test.js` (worktree base) | 1, 12 pass / 3 fail / 3 cancelled | `baseline-census-nx90.txt` |
| `node "$INPUT/run-deadline.mjs" 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs` | 0, 3/3 | `current-g16a.txt`; baseline cùng 3/3: `baseline-g16a.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | 0, 54/54 | `nx48-selection-delta.txt` |
| `node "$INPUT/run-deadline.mjs" 1800 node /work/evidence/nxwd/resume-selected.mjs pages` | 0, 46 pass / 4 skip | `selected-pages.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node /work/evidence/nxwd/resume-selected.mjs pure-other` | 0, 102 pass / 6 skip | `selected-pure-other.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node /work/evidence/nxwd/resume-selected.mjs db-other` | 0, 16 pass | `selected-db-other.txt` |
| `node "$INPUT/run-deadline.mjs" 1800 node /work/evidence/nxwd/resume-selected.mjs server` | 124, dừng ở tệp 57/186 | `selected-server.txt` |
| `node "$INPUT/run-deadline.mjs" 1800 node /work/evidence/nxwd/continue-server.mjs 1` | 0, 231 pass / 1 skip / 41 tệp | `selected-server-continuation-1.txt` |
| Cùng lệnh, mode `2` | 1, 420 pass / 7 fail / 3 skip / 41 tệp | `selected-server-continuation-2.txt` |
| Cùng lệnh, mode `3` | 0, 219 pass / 6 skip / 39 tệp | `selected-server-continuation-3.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/brand-changed.mjs" "$BASE"` | 0, files=5 hits=0 | `brand-final.txt` |
| `node "$INPUT/run-deadline.mjs" 60 git diff --name-status "$BASE"` | 0, đúng 5 tệp allowlist | `final-name-status.txt` |
| `node "$INPUT/run-deadline.mjs" 60 git diff --stat "$BASE"` | 0 | `final-stat.txt` |

## Phạm vi và bàn giao

Chỉ thêm `server/src/game/v2/features/svc_photo.js`, `server/src/game/v2/service_photo.js`, `server/test/nx94_boot.test.js`, `server/test/nx94_photo.test.js`, `docs/NX94_REPORT.md`. Không sửa adapter/test upstream, shared rules, migration, ledger/cap schema, registry/integration/main/API, dependency hay asset. `static-review.txt`: 5/5 allowlist đạt, test todo/skip=0. `brand-final.txt`: exit 0, `CHANGED_BRAND files=5 hits=0`. Hash mã/test: `source-final-sha256.txt`; self-review từng mục: `self_review.md`.

Cần chủ sở hữu NX99/NXWg cập nhật các expectation đã có trace đối chứng, chủ sở hữu NX102 bổ sung classification/adapter cho route photo vào census và bên giao snapshot cung cấp bằng chứng bốn `REQUIRES_LOG`. Không có câu hỏi số giá/lương mới: buyerMin/servicePay và các giới hạn đều lấy hợp đồng hiện hữu. Worktree base chỉ dùng dependency resolver trỏ bare package sang dependency có sẵn; relative code/discovery vẫn là base, không cài/chép dependency.

Worktree đối chứng đã dọn (`base-worktree-remove-census.txt`). `self_review.md` ghi từng mục PASS/FAIL cùng lệnh/log; `accept-check-final.txt` lưu kiểm bàn giao sau commit. Bốn thiếu sót merge history, selector deadline, expectation NX99/NXWg và census NX102 giữ trạng thái PARTIAL; không yêu cầu duyệt lại phần đã được giao.

Hộp chạy PGlite từng tiến trình tuần tự; replay/concurrency là kiểm hành vi trong PGlite, không chứng minh nhiều connection PostgreSQL. Không world/render change; diag, waterbfs, screenshot/GPU N/A. Không cài package, không mạng, không deploy/push, không tác tử con.

## Bài học có thể nối vào KNOWLEDGE

- Photo commission cần source G16 có receipt gốc và binding bất biến, không chỉ một UUID/photo DTO. Hash image/tile/shot/authority + chosen event gắn cả nội dung lẫn thời điểm vào task/order.
- Không gọi captureAge 90 s khi hoàn tất commission G6: upload đã kiểm thẩm quyền; copy dùng snapshot gốc và capture interval của reservation.
- Khi kernel chưa cung cấp hook bind trong submit transaction, bước bind tiếp theo phải đóng an toàn: không photoBinding → không deliver; replay đúng input phục hồi bước bị ngắt. Consume chỉ trong G11 q.
- Feature svc mới làm thay đổi danh sách provider runtime; test discovery nên dựa trên SERVICE_KIND của actual features. Không sửa expected list của gói khác từ lane NX94.

STATUS: PARTIAL: provider/29 regression/6 boot đạt; thiếu 4 REQUIRES_LOG, selector quá deadline, fixture/expectation và census upstream cần sửa ngoài allowlist.
