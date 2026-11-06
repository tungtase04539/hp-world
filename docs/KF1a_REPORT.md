# KF1a — ID sưu tầm, proof DTO và fact thông tin

Ngày 2026-11-06. Dispatch/BASE: `1ee81f41ea300892f828312d626455fc111cb250`.
GO chỉ giao hợp đồng cho KF1b/KF1c; không triển khai quy tắc nhận thành tích hoặc đồ hiếm.
Primer được đọc trước thao tác khác, sau đó G16a/b/c/d/dFU và các ghi chú KNOWLEDGE liên quan.
G16d PARTIAL lịch sử đã được G16dFU đính chính; boot/auth sản xuất vẫn do I1 sở hữu và không phải dependency của lượt này.

Generator `tools/v2/gen_collectible_ids.mjs` chỉ đọc ba JSON được giao. Output có 10 feat,
14 model (8 cũ rồi 6 bổ sung), 30 rare và unlock tác giả giữ nguyên thứ tự khóa/giá trị.
Nguồn rare là 24 side_story / 4 job / 1 event / 1 so; r18 trỏ đúng s_n63_ha.
Output ESM chỉ import freezeData; không có JSON import hoặc API Node/browser.
Catalog thật vẫn 362 hàng, quota diều18, tổng281; sáu dkx không tính tiến độ.

`collectibleProof` chỉ định dạng bằng chứng đã xác minh. Server nhận kind flight_feat/find;
solo thêm serverConfirmed:true và atMs hợp lệ. Options sai, alias, model, hoa và mission
trả invalid_collectible_proof. Hai fact mới có payload scalar chính xác và membership từ
ID sinh; push=null, không có mã wire mới. 23 bus row cũ, thứ tự khóa/sample/push và bảng
PUSH_KINDS/V2_PUSH_CODES được ghim bằng literal BASE trong test. Riêng payload hai kind
mới chặn prototype kế thừa, khóa phụ, accessor và dữ liệu lỗi; lỗi luôn không ném ra ngoài.

Hợp đồng tại EOF `docs/v2/CONTRACTS.md` ghi thứ tự accounts FOR UPDATE → evidence/receipt
unique account+entry → G16 confirm cùng q → outer commit → G16 afterCommit → KF1 fact.
Thiếu so thì giữ so_pending; reconcile không phát lại fact đã phát. Subscriber không
confirm/pay/grant từ fact. Solo gọi backend G16 đang hoạt động trong tx G20 đồng bộ,
không bus; Q7 online vẫn seen_unconfirmed. Không thêm route, subscription, timer, I/O
runtime, grant tiền/XP/inventory, album image, frame hoặc cabinet entry.

| Kiểm chứng | BASE / đỏ | Cuối / xanh | Bằng chứng trong `/work/evidence/kf1a/` |
|---|---|---|---|
| Cổng hợp đồng JS RegExp m | REQUIRES17/17 trước sửa | REQUIRES+Provides26/26 | contracts.mjs, contracts_requires.log/json, contracts_all.log/json |
| Generator | Hai lần --out | Cùng byte với output; --check exit0 | generator_sha256.txt, ids_first.js, ids_second.js, generator_check.log |
| Test KF1a client | 14/14 FAIL | 14/14 PASS, 0 skip | red_v2.tap, green_v2.tap |
| Test KF1a server | 5/5 FAIL | 5/5 PASS, 0 skip | red_server.tap, green_server.tap |
| Hồi quy client được yêu cầu | 134/134 PASS | 134/134 PASS, 0 skip | base_v2.tap, final_v2.tap |
| Hồi quy server được yêu cầu | 38/38 PASS | 38/38 PASS, 0 skip | base_server.tap, final_server.tap |
| Brand CLI | Exit1, 1 hit kế thừa | Cùng kết quả, 0 hit mới | base_brand.log, final_brand.log, brand_comparison.json |
| Brand phần thay đổi | — | 0 hit | changed_brand.json |
| Scope, EOF và tệp bảo vệ | BASE đã ghim | Đúng11 đường dẫn, 0 sửa ngoài phạm vi | scope.json, diff_stat.txt, diff_name_status.txt, untracked.txt |
| Tự rà A1–A6 | — | PASS theo từng mục | self_review.md, test_comparison.json |

TAP dùng `NODE_OPTIONS='--test-reporter=tap'`; đây chỉ là reporter, không thay môi trường
nghiệp vụ/assertion. Các lệnh và exit/time chính xác nằm ở baseline_commands.json,
red_commands.json, green_commands.json và final_regression_commands.json.

```sh
timeout 30s node /work/evidence/kf1a/contracts.mjs --phase requires
timeout 30s node /work/evidence/kf1a/contracts.mjs --phase all
timeout 30s node tools/v2/gen_collectible_ids.mjs --check
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/kf1a_*.test.mjs
(cd server && timeout 1200s node --test --test-concurrency=1 test/kf1a_so.test.js)
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/{contracts,events_rep_bus,g0c_bindings,g18_gates,npc_so,content_so}.test.mjs tests/v2/g16a_*.test.mjs tests/v2/g16b_content.test.mjs tests/v2/g16d_*.test.mjs
(cd server && timeout 1200s node --test --test-concurrency=1 test/so_v2.test.js test/v2_g0b_hooks.test.js)
timeout 30s git grep -n 'collectibles/' -- js server/src
timeout 60s node tools/ci_brand_grep.mjs
node /work/evidence/kf1a/compare_tests.mjs
python3 /work/evidence/kf1a/check_scope.py
node /work/evidence/kf1a/check_brand.mjs
git diff --check
```

Đỏ chạy ngay trên BASE còn nguyên tracked files, chỉ thêm đúng bốn test cuối; không
phủ production hoặc sửa provider. red_base_tracked.diff rỗng và red_base_status.txt
chỉ có bốn test. Lỗi đỏ là thiếu implementation generator/collectibles và thiếu hai
bus kind; không có lỗi thiếu test, dependency hoặc điều kiện môi trường. Hash của
bốn test đỏ/xanh/cuối trùng nhau. Đối chiếu đủ172 tên test cũ giữ trạng thái/assertion/skip,
không mất tên, không có lỗi mới hoặc assertion bị hạ; test cũ nguyên byte.

Test generator dùng bản sao tạm của ba JSON commit, kiểm duplicate, lệch mọi count,
kind/how không biết, khóa unlock thiếu/thừa và sentinel không bị ghi dở. Test catalog
kiểm đủ24 side reward.effects item với ID authored, bốn nghề và cho_phien có thật.
Test proof gọi createSoloSo + createMemorySoloStore + buildSoCatalog thật để confirm
cả40; replay giữ confirmedAt, outer store rollback phục hồi cả producer/G16.

Test server dùng PGlite, migrations, createSo và createV2Bus thật, bảng evidence/source
chỉ tạo trong fixture. Một outer tx xác nhận40; bus nhận40 G16 confirmation trước40 KF1
fact sau commit. Rollback bỏ cả hai callback, replay changed:false không phát mới,
source tài khoản khác bị chặn, account deleted trả not_eligible, proof server có atMs
bị G16 từ chối. Nhánh pending phát KF1 một lần rồi reconcile chỉ phát G16 confirmation
đầu tiên. PGlite chạy tuần tự; đây không phải kiểm scheduler/row lock PostgreSQL nhiều
connection. Không có production migration mới.

Brand CLI có một hit đã có ở `js/gfx/profile.js:4`; tệp đó giữ nguyên. Scanner phần
thay đổi dùng scanBrandText trực tiếp cho JS/MJS, bọc prose Markdown thành string
literal và chỉ quét suffix mới của hai tệp append. Không thêm exemption hoặc sửa
scanner/baseline. Nội dung, assets, art, G16 providers/tests, protocol/push, Activities,
Board v1 và fishing/kite hold split giữ nguyên. 13 rare icon thiếu vẫn thuộc Design
với fallback G16 hiện hành. diag/waterbfs/browser N/A vì không đổi world/render;
không tải gói, dùng mạng, chạy GPU, tác tử con, push hoặc deploy.

Phạm vi cuối: thêm generator, ids.js, proof.js, bốn test và báo cáo này; sửa bus_events.js
đúng hợp đồng; CONTRACTS và KNOWLEDGE chỉ nối một mục EOF. Commit có subject tiếng Việt
và Co-Authored-By theo yêu cầu. KF1b/KF1c có thể dùng hợp đồng này song song; producer
phải tự kiểm durable truth và receipt của mình, không lấy client/bus làm bằng chứng.

STATUS: GO
