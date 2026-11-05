# G4a — Catalogue, ID bền vững và primitive phát lại

Ngày 2026-11-05. Hoàn tất phạm vi G4a: catalogue 30 món/công thức, dữ liệu sáu nghề, reducer học món và primitive event/timing/quality. Toàn v2 đạt 206/206; toàn server không có lỗi mới, giữ đúng một lỗi và 16 skip đã có ở dispatch BASE. API cô lập, chưa nối vào runtime.

| Mốc | SHA |
| --- | --- |
| Dispatch BASE, đã lưu trước sửa | `69cc5c8e6e4d8581fc1293097575d805eb270472` |
| Snapshot nguồn được attachment kiểm tra | `9ada07ae431a775481af2debd8bf51500db2b18b` |
| Snapshot ghi trong primer | `65db57b33b75530bcdcc99b025c5d8d422e62c26` |

Repo hộp chỉ có `main`, không có ref `noibo`. Lệnh bắt buộc so với `noibo` được lưu cả lỗi; mọi so sánh thay đổi và contract dùng dispatch BASE đã lưu, không tự tạo ref. Không reset/checkout cây implementation. Primer được đọc trước thao tác đầu tiên; đã đọc CLAUDE, KNOWLEDGE §8e, G0 contracts/API/tables/tests, CONTRACT revision 2, ID map/defaults và D5/D2 metadata. Không dùng tác tử con, mạng, cài dependency, Chromium hoặc GPU.

Đầu vào có 82 hash hợp lệ. Đủ 13 REQUIRES trước khi viết implementation (`verify-attach.log`, `requires.log`, `DEPS_OK.txt`). `source-hashes.json` ghi toàn bộ hash nguồn và các tệp dispatch liên quan; manifest đầu vào có SHA-256 `d79b0bf78a09a727348678026425ba1b8a019e488f39daa9f23b23b4ce1b99aa`. Một số hash nguồn chính:

| Nguồn | SHA-256 |
| --- | --- |
| CONTRACT.md | `6998e132796a84ea26f0ace9481387ca61eb9488d1a11745c64a25f9741d20be` |
| D5/data/minigames.json | `eb38acc4fe7ecda9651ceba09f7b3d20e0ca3a19ea2da9b9ee651a784d942787` |
| D5/data/kitchen.json | `995bddbb1ddd5c6e5bf3dd11928610c5871087560ca5e0147ad41512c11ad31b` |
| g4_id_map.json | `c3528e8d236da514be951a8c73537629bb90c0b3d5633d37735e595b7dd82f80` |
| g4_defaults.json | `5c92c400b2e547d13c04dff3d1994819712e709ea8c106e12f9e0721a3b0b91f` |
| Foods dispatch | `51056667747d681c4e3701787d370b90a1ac74218e2ed93a26ce41ca339f3fd3` |
| Recipes dispatch | `6f5521da06df094fbbd9fae82e44ccf142ed4a7527e6f15ee213e1d4d99eaa26` |

Các thay đổi thuộc allowlist:

| Tệp | Kết quả |
| --- | --- |
| `js/shared/v2/jobs/food/{catalog,recipes,common}.js` | Ba module thuần, các export/kết quả có cấu trúc đều đóng băng; chỉ dùng dữ liệu được truyền vào. |
| `content/v2/jobs_food.json` | 30 metadata món, 30 recipeDetails, 187 nguyên liệu có tên vi/en, 90 bước vi/en, sáu bộ tuning có provenance, idMap và shopJobs. |
| `content/v2/foods.json` | Chỉ năm trường cho slot 13–30: id, priceBand, priceSource, satiety, sangKhoai. Slot 26 chính xác `banh_ran`. |
| `content/v2/recipes.json` | Chỉ giá trị remainingRows: 22 hàng cho slot 9–30, cùng shape seed, ingredients/steps vẫn rỗng. |
| `tools/v2/gen_g4_food.mjs` | Sinh xác định từ attachment và bảng G0 hiện tại; `--check` chỉ so byte. Nhận cả ID placeholder và canonical, chặn drift ngoài phạm vi. |
| `docs/v2/G4_FOOD_CONTRACTS.md` | CONTRACT gốc giữ nguyên byte làm tiền tố, kèm diễn giải shape/schema/helper; chữ ký ràng buộc không đổi. G4 sau không sửa tệp này. |
| `tests/v2/g4a_{catalog,recipes,common,generator,isolation}.test.mjs` | 21 test, không phụ thuộc attachment khi chạy test đã commit. |
| `docs/G4a_REPORT.md`, `KNOWLEDGE.md` | Báo cáo và đúng một section G4a nối ở EOF. |

Catalogue kiểm toàn bộ join trước khi trả dữ liệu; alias hai chiều là song ánh, không thêm món/Sổ trùng. Seller, teacher và `so.am_thuc.monNN` lấy từ Sổ gốc. Mọi recipe quote chuẩn hóa tính lại bằng band thấp của món được inject và `floor(price * shops.ingredientsFraction)`, kể cả seed; giá seed lưu trên đĩa không bị sửa. Test thay giá hợp lệ/fraction và test mất/thừa/sai tham chiếu đều đạt.

Reducer gọi G0 `confirmEntry` với `FOOD_STAMPS`, buộc find → taste → learn và stamp tăng không lùi; proof verified cùng NPC đúng vẫn bắt buộc trên replay. Null seller chấp nhận NPC hợp lệ đã xác minh; learn luôn đúng teacher. Replay giữ thời gian gốc. Imported seen không có quyền bán. Metadata và entries không liên quan được sao giữ nguyên. Reducer không xác thực người gọi, khóa tài khoản hoặc lưu DB; G4f/I1 phải cung cấp các lớp đó.

Common dùng clamp/freezing/error của G0; không chép wage, cap, XP, reaction hoặc jitter. PRNG integer là unsigned LCG; chuỗi được mã hóa UTF-8 rồi FNV-1a trước LCG, có vector Unicode cố định. Event chỉ nhận envelope lồng đúng schema, timestamp hữu hạn tăng nghiêm ngặt, reference cue/order/station đúng và reaction chính xác từ visibleAtMs. Schema value là số/range, enum hữu hạn, boolean, array/object có giới hạn; cấm field money/score/quality/task ở mọi độ sâu. `foodTiming`, `foodGrade`, `foodTaskQuality` dùng chung được ghi rõ trong contract; helper cuối tính mọi cue/order đã phát, điền miss/unserved cho hành động thiếu và từ chối quan sát trùng/không tồn tại. Score theo cue riêng của order; causality/recipe completion thuộc plugin sau.

Các quyết định/defaults đều có nguồn, không có số mới gán cho chủ dự án:

- Giá slot 13–30 lấy `economy.living.meal` hiện tại, giá bán band thấp; fraction lấy shops. Satiety dùng proposal meal hiện có 45/60; sangKhoai dùng D5 hot. Giữ nguyên 12 món đầu.
- Duration từ jobs.shiftMinutes: 240/320/400/480 giây; slack 20, lesson 120 giây, 0 tiền/XP, lead 600 ms; riêu Thợ/Thợ cả 6/4 giây. Tất cả là defaults đã cung cấp, không phải phê duyệt giá mới.
- Tolerance prose chuyển thành milliseconds, ratio, count, enum hoặc object có kiểu. Giữ sourceTol, rank description và provenance. Không tự tạo good band khi D5 không có.
- D5 kitchen JSON cho bún 5–8, phở 6–10, bánh đa 10–15 giây; ưu tiên các cửa sổ này hơn prose tổng quát. Miến BLANCH chỉ có target soft; SIMMER/STEAM chỉ có target state. Không gán một thời gian số chưa có nguồn cho các target này.
- Nguyên liệu lấy từ thành phần D5 và danh sách nấu đã cung cấp; tên vi/en và hướng dẫn ngắn tự viết, không gram hoặc giá chủ quán. Dùng bản dịch EN đầu tiên khi cùng tên VI có biến thể EN; tên VI khác nhưng đụng ID gây lỗi.
- Vessel chỉ giữ tên, dimensions và part references dùng cho catalogue; material/color presentation không thuộc G4a. Icon là reference tới D2/D5 gap metadata, không chép/sửa sprite hoặc SVG.
- Các mặc định giá chè/bánh, lesson, shopJobs và riêu vẫn là proposal chỉnh được. Không có câu hỏi owner chặn G4a.

Giới hạn replay là 2000 event, 256 byte UTF-8/event và 262144 byte cho toàn `{taskId,reqId,events}`; injected caps chỉ được làm chặt hơn. Boundary kỹ thuật đặt tối đa 160 UTF-16 code unit cho từng request ID và dự trữ worst-case escape của cả hai ID, kể cả không inject requestIds; đây không phải tuning kinh tế. G4f/host phải áp cùng bound ID và bodyLimit thực tế G2. Fixture 1600 event, tối đa 106 byte/event, tổng worst-ID 170965 byte đạt; fixture 187 byte/event nhưng tổng 300565 byte bị từ chối (`budget-plan.json`). Đây là bằng chứng primitive; G4c/d/e vẫn phải chứng minh log thực tế khó nhất của từng minigame trong trần.

Các lệnh dưới chạy từ `/work/repo`; mỗi log có `.exit` và thông tin command tương ứng trong `/work/evidence/g4a/`:

```bash
node /work/attach/G4a-in/verify_attach.mjs /work/attach/G4a-in
node /work/attach/G4a-in/check_contracts.mjs /work/attach/G4a-in /work/repo requires
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
(cd server && npm test)
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4a_*.test.mjs
node tools/v2/gen_g4_food.mjs --input /work/attach/G4a-in --check
node tools/v2/gen_g4_food.mjs --input /work/attach/G4a-in --check
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/content_tables.test.mjs tests/v2/contracts.test.mjs tests/v2/content_so.test.mjs
```

| Kiểm tra | BASE | Candidate | Bằng chứng |
| --- | --- | --- | --- |
| Toàn v2 | 185 pass; exit 0 | 206 pass; exit 0 | `base-v2.log`, `candidate-v2.log`, `candidate-v2-comparison.json`: 185 tên cũ giữ verdict, 21 tên mới pass. |
| Toàn server | 1469 test: 1452 pass, 1 fail, 16 skip; exit 1 | 1469 test: 1452 pass, 1 fail, 16 skip; exit 1 | `base-server.log`, `candidate-server.log`, `candidate-server-comparison.json`: 1469 verdict theo tên/occurrence giữ nguyên, không added/regression/failureChanges; compare exit 0. |
| G4a tập trung | Năm tệp đều đỏ | 21/21 pass | `red-*.log`, `red-final-*.log`, `focused-candidate.log`. |
| G0 content/contracts/So không sửa | 23/23 | 23/23 pass | `g0-content-candidate.log`. |
| Sinh check hai lần | Placeholder đầu vào | Cả hai exit 0, byte/hash ổn định | `generator-candidate-check{1,2}.log`. |
| Generator fail closed và G0 injection | N/A | Tất cả probe đạt | `generator-probes-final.log`, `generator-probes.json`. |
| Contracts | 13 REQUIRES khớp dispatch | 14 Provides khớp output | `contracts-final.log`, exit 0. |

Lỗi server BASE được ghi nhận nguyên trạng: `/probe answers PING, closes on anything else, enforces the per-socket limits`, khai báo `server/test/ops_netprobe.test.js:42`, assertion tại dòng 62, actual 1/expected 0. Candidate khớp đúng tên, vị trí và toàn bộ failure body/stack trace; `compare-server.log` exit 0 xác nhận đây là lỗi kế thừa, không có lỗi mới. Không sửa code/test upstream. Cả 16 skip cũng khớp theo tên; không nhận chúng là test đã chạy đạt. Các tệp comparison JSON giữ từng verdict của cả hai bên để kiểm lại theo tên, không chỉ so tổng số.

Test được viết đỏ trước implementation (`red-*.log`). Vì có bổ sung assertion trong lúc triển khai, phiên bản cuối của cả năm tệp được overlay lại trên snapshot dispatch chỉ chứa base source/content/lib cần thiết: 928 tệp, 21495759 byte, không copy deps hoặc asset store. Manifest ghi blob/hash và đúng năm overlay (`base-red-manifest.json`); command cùng preload/concurrency và từng tên tệp. Từng lệnh exit 1 vì đúng target import/assertion:

| Tệp test | Dòng đỏ phiên bản cuối | Xanh candidate |
| --- | --- | --- |
| catalog | `red-final-catalog.log:5`: ERR_MODULE_NOT_FOUND cho jobs/food/catalog.js | 5 pass |
| recipes | `red-final-recipes.log:5`: ERR_MODULE_NOT_FOUND cho jobs/food/catalog.js | 4 pass |
| common | `red-final-common.log:5`: ERR_MODULE_NOT_FOUND cho jobs/food/common.js | 8 pass |
| generator | `red-final-generator.log:5`: ERR_MODULE_NOT_FOUND cho tools/v2/gen_g4_food.mjs | 2 pass |
| isolation | `red-final-isolation.log:16,20`: assertion status 1 thay vì 0 khi import target catalog.js | 2 pass |

Không có trường hợp thiếu chính tệp test được tính là đỏ. `testOverlays` trong `preservation-final.json` kiểm hash bản test cuối khớp bản đã chứng minh đỏ.

Hash output xác định:

| Tệp | SHA-256 |
| --- | --- |
| foods.json | `7e7dee7ac771e1ddd141fea6e8d52693f93942934780d53d984554854164f694` |
| recipes.json | `5b3a00ce88d8b622457e4056c2cd4c0e54d3ee811003f6ad901e004ecd145d8f` |
| jobs_food.json | `ab9bf8e22961eb1ea3680b209a9965cfd40e19d5bf81b5901068f72f029195c2` |

Scope checker mask đúng 90 value spans của foods và remainingRows của recipes; mọi byte khác phải giống dispatch, gồm envelope và tám seed. Test còn pin riêng raw spans của 12 foods đầu và tám recipes: SHA-256 lần lượt `95314f1dfc74750280386d0dcfcb0e8ec42af816978bc0552fda6c617fed41b2`, `4f3b661cd78536459f9f51038c6a078eb44b9c9b2c81c5972685621c1cd1f234`. Không chỉnh authored Sổ, index, G0 tests, entrypoints, renderer, weather hoặc live integration.

Scope, brand và diff checks hiện đạt (`scope-final.log`, `brand-final.log`, `diff-check-final.log`, `diff-staged-check.log`, `diff-all-check.log`). Stage đúng 15 đường dẫn allowlist; stat/name-status có cả 12 tệp mới và ba tệp sửa (`diff-stat-final.log`, `diff-name-status-final.log`). `changed-file-scan.json` không có brand/emoji/SVG text, quét toàn tệp đổi và phần nối mới của KNOWLEDGE. `preservation-final.json` xác nhận 59 tệp được bảo vệ giữ nguyên byte và sprite `assets/v2/d2-icons.svg` vắng ở cả BASE/output; G16 vẫn là bên tạo sprite, G4a chỉ tham chiếu metadata. `contract-pin-final.log` kiểm đúng hash contract đã ghim. `snapshot-integrity.json` còn đối chiếu mọi blob của snapshot đỏ với Git BASE, không có mismatch/extra/missing/symlink. Checklist cuối nằm trong `self_review.md`. Isolation kiểm toàn `js/**`, `server/src/**`, index.html không import G4, và import ba module không tạo global/timer/listener. Browser, screenshot, diag, waterbfs và chứng nhận GPU: N/A theo yêu cầu G4a; không có presentation hoặc wiring mới.

Bàn giao: G4c/d/e nhận toàn `tuning=jobs_food.json`, đọc `tuning.jobs[jobId]`, đóng băng task và dùng các primitive chung; trà bổ sung tuning.talk từ G4c. G4b dùng ID canonical đã ghim, không import module G4a. G4f giữ raw-event validation trước G0 scoreLog, xác thực proof dưới transaction, bảo toàn replay/elapsed/AFK và các bound request. I1 sở hữu mọi hunk boot/route/G16/G20/G12/G8/G10/G11 và sprite; G4a không cần sửa tệp ngoài allowlist, không mở HTTP/DB/bus hay phát thưởng. Không có hunk ngoài phạm vi đang chờ vá để API G4a hoạt động.

Bằng chứng đặt tại `/work/evidence/g4a/`; khoảng 27 MiB theo du (dưới 25 MB byte tệp thường), dưới trần 50 MiB. `budgets-final.json` ghi trần RAM 6442450944 byte và đỉnh quan sát 2692251648 byte; work tmpfs khoảng 833/2560 MiB. Không có special entry/tên export không an toàn, video/trace, node_modules hoặc bản sao asset store. Không đo FPS/GPU/perf từ hộp. Đầu vào được ghi nhận lúc 19:49 UTC; triển khai xong trước 20:58 UTC, hai full suite chốt lúc 21:34 UTC. Bàn giao trước checkpoint 130 phút và feature cutoff 170 phút; không cần checkpoint giữa chừng. Commit bàn giao có subject tiếng Việt và Co-Authored-By theo yêu cầu; SHA cuối lưu ở `delivery-commit.log`/`delivery-commit.json` ngoài repo để tránh tự tham chiếu.

STATUS: GO
