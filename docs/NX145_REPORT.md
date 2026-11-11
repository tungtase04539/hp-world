# NX145 / NXVf — Quan hệ từ giao dịch tại quầy cư dân

Plugin `world_buy` đọc receipt mua hàng đã commit và cộng +1 cho người bán được map, tối đa ba lần mỗi NPC trong ngày game của reducer. Chỉ thêm một tệp production: `server/src/game/v2/npc_facts/world_buy.js`. Loader, API, wallet, reducer/caps, solo, dữ liệu NPC và render giữ nguyên.

Snapshot hộp là root `e3de2f4b33b02748086bcaef69ca2343cbbb4379`; SHA audit nguồn được giao là `be619be7265ce107524cb4ee895279c330269e7e`. Commit kiểm thử đỏ: `6e882ef`. SHA giao cuối ghi trong `/work/evidence/nx145/final.sha`. Toàn bộ bằng chứng của lượt này nằm dưới `/work/evidence/nx145/`.

14 REQUIRES theo nội dung trên BASE đạt. Hai REQUIRES_LOG `^NOIBO_MERGED NXVa(?:c|F|U|B)*\s` và `^NOIBO_MERGED NXVb(?:c|F|U|B)*\s` không có trong lịch sử Git làm phẳng chỉ còn commit `base` và commit của lượt này. `git-initial.txt` và `requires-log.json` ghi rõ FAIL; không dựng lại ancestry hay thay thế policy NX96.

## Nguồn tin cậy và thời gian

- Hợp đồng discovery: `npc-facts/1`, source `world_buy`; chỉ export source, async `list` và async `resolve`, không có acknowledge. Thêm riêng tệp được loader production tự phát hiện khi GET `/v1/npc` gọi reconciliation.
- completionId là nguyên khóa `w15:<tea|vending>:<objectId>:<reqId>`, tối đa 160 ký tự, reqId chữ thường/số/`_`/`-`, dài 8–80. Completion key của reducer là `world_buy:` cộng khóa đó. Request UUID là MD5 của `npc-facts/1:<lowercase account UUID>:world_buy:<completionId>`, chia 8-4-4-4-12, không sửa bit UUID.
- Chỉ đọc debit âm của đúng tài khoản với source `v2_tea` hoặc `v2_vending`; kiểm lại loại, object và tập tiền nhận diện từng món qua `quote`, `REL_LEVELS` và từng giá trị khác nhau của `discountPct(level.id)`. Không suy giá từ quan hệ hiện tại. Hợp tập giá vending chồng nhau là lỗi content có thể thử lại.
- `SELECT floor(extract(epoch from created_at)*1000)::bigint AS at` giữ cùng floor/clock SQL của NX96. `createVendorLookup` của `npc-vendor/1` nhận instant epoch-ms gốc, records/anchors/paths do NPC service cung cấp và map `npc-vendor-map/1`. Không chọn người bán theo khoảng cách, mưa, giờ drain hoặc điểm hiện tại.
- Ngày cộng điểm và đếm trần thuộc `npc_rel` tại thời gian ứng dụng khi xử lý. Bốn receipt cũ được xử lý cùng ngày chỉ được +3, kể cả chúng được mua ở bốn ngày khác nhau. Receipt bị trần vẫn được chốt, không dành lại điểm cho ngày sau; receipt hợp lệ còn chờ không bị hết hạn. Không truyền historical gameDay vào reducer.
- Mỗi lượt list lọc account, amount/source và các LIKE pattern object được bind, escape wildcard; hai anti-join loại completion key thành công và request MD5 cố định của cả receipt từ chối có NULL completion key. `ORDER BY wallet_ledger.id LIMIT 128`, không cursor, timer, bus listener hay quét không giới hạn. Resolve đọc lại bằng q trong transaction của reducer.
- Không có người bán trực/đang di chuyển/số tiền không hợp lệ trả null và để reducer lưu một từ chối vĩnh viễn. Thiếu/hỏng map, bảng giá hoặc graph lịch đi bộ ném lỗi; truy vấn lỗi cũng ném, không tạo receipt và có thể thử lại. Cache content lười theo context, bỏ cache lỗi.

## Bằng chứng và lệnh

`red-base.log/.exit` ghi assertion thật `0 !== 3` sau bốn lượt mua thành công, không phải lỗi import plugin. Tệp test được thêm và commit trước production. `green-a1.log/.exit` là cùng ca sau khi thêm plugin: 1 pass, 0 fail. Wallet vẫn bị trừ bốn lần, drink bốn lần; chỉ có ba gain +1 sau commit, lượt thứ tư gained=0 và replay không phát gain mới.

Case table đính kèm đã inline đầy đủ trong test để CI không cần attachment: SHA-256 `0b63905a4f0ac94f37285894821ea90f4a9ccfa8fc4e2f1fd3d5b4d0e638d1ec`. Primer SHA-256 `0644e1c3e4ae8f77974e6aa46a1feb7dff6f6356fd810e53e394065f8db0fe2e`. Manifest đầu vào đạt 9/9. `input-hashes.json` lưu SHA-256 toàn bộ đầu vào primer/NX145; `readonly-source-hashes.json` ghim các tệp hợp đồng không được sửa. Các lệnh được chạy từ `/work/repo`, BASE luôn là root snapshot ở trên; không chạy full suite, cài gói, browser/GPU, agent con, push hay deploy. diag/tour: N/A vì không đổi rendering.

```sh
timeout 60s node /work/attach/NX145-in/audit.mjs --mode manifest
timeout 900s node --test --test-concurrency=1 server/test/nx145_*.test.js
timeout 120s node /work/attach/primer/test_select.mjs --base e3de2f4b33b02748086bcaef69ca2343cbbb4379 --json --no-cache > /work/evidence/nx145/selection.json
timeout 60s node /work/attach/NX145-in/audit.mjs --mode selection --file /work/evidence/nx145/selection.json
timeout 1800s node /work/attach/primer/test_select.mjs --base e3de2f4b33b02748086bcaef69ca2343cbbb4379 --run --no-cache
timeout 60s node /work/attach/NX145-in/audit.mjs --mode contracts --base e3de2f4b33b02748086bcaef69ca2343cbbb4379
timeout 60s node /work/attach/NX145-in/audit.mjs --mode scope --base e3de2f4b33b02748086bcaef69ca2343cbbb4379
```

Bộ owned sau tự rà soát đạt 14/14, không fail/skip/TODO, exit 0 (`owned-review.log/.exit`; lượt trước ở `owned-final.log/.exit` cũng đạt 14/14). Có cả drain đồng thời khi bốn lượt API còn pending, restart DB sau cap, từ chối/current-day cap, delayed days và truy vấn lỗi/rollback không để lại receipt. Prefix 200 receipt ngoài ca tạo đúng 200 từ chối, tiến qua các trang 128/73/0 và restart tới một gain. Chỉ ca kiểm thời gian/ca trực mới truyền `created_at` vào ledger seed; ca khác dùng clock SQL mặc định, không sửa timestamp của lượt mua thật. Scope/brand đạt cả ba tệp, zero hit. Hồi quy bổ sung NX90 27/27, reducer quan hệ 4/4 và transit 4/4 đều đạt, không skip/TODO (`nx90-regression.log`, `reducer-regression.log`, `transit-regression.log`). Case table inline khớp chính xác JSON đầu vào (`case-table-parity.json`); chín hash hợp đồng chỉ đọc giữ nguyên (`readonly-unchanged.json`).

`selection.json` chọn 255/1366 tệp, `full=false`; audit selection đạt. Lệnh bắt buộc 1800s exit 124 trong `server/test/channels.test.js` và không có dòng tổng kết TEST_SELECT. Các nhóm đã hoàn tất của riêng lượt đó:

| Nhóm | Tệp | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| root/net | 11 | 45 | 0 | 1 |
| v2 | 39 | 345 | 0 | 1 |
| Pages | 2 | 48 | 0 | 4 |
| other | 10 | 124 | 0 | 6 |

Không gán số assertion hoàn tất cho nhóm server bị ngắt. `selected-workers.jsonl` ghi ranh giới tiến trình; `continuation-plan.json` kiểm tra hợp 62 tệp thuộc bốn nhóm đã xong, 17 tệp server trước ranh giới và 176 tệp server chạy tiếp là đúng 255 tệp đã chọn. Lượt tiếp tục giữ server concurrency 1, chạy lại `channels.test.js` đang dở, không chạy full suite:

```sh
timeout 6500s node /work/evidence/nx145/continue-selected.mjs
```

Phần tiếp tục hoàn tất, exit 1, với literal riêng cho 176 tệp còn lại:

```text
TEST_SELECT pass=1283 fail=8 files=176 ms=4854920 skip=11
```

`continued-selected.log/.exit`, `continuation-plan.json` và `regression-summary.json` xác nhận hợp các phần đã phủ đủ 255 tệp được chọn, không có lỗi mới sau đối chứng BASE. Không cộng ra tổng assertion cho prefix server bị ngắt. Bốn nhóm trước có 12 skip; phần tiếp tục có 11 skip vì thiếu uWS/native transport, PostgreSQL dùng một lần hoặc Windows/PowerShell; `env-skips-final.txt` giữ từng tên/lý do. Owned NX145 không có skip/TODO. `commands.json` lưu lệnh/exit, `progress.md` lưu tiến độ. Timeout của lệnh bắt buộc và thiếu hai REQUIRES_LOG vẫn là giới hạn acceptance.

Lượt selected đã ghi sáu assertion lỗi trong `server/test/nx102_route_census.test.js`; cả sáu tên lỗi tái hiện trên BASE do census chưa phân loại `POST /v1/services/tour/work`. Đối chứng dùng snapshot BASE ngoài repo và cùng dependency bytes, chạy cùng `runTests`/concurrency của primer: `base-nx102-exec.log/.exit` có literal `TEST_SELECT pass=4 fail=6 files=1 ms=89813`. `nx102-classification-progress.json` đối chiếu 6/6 tên; `base-parity.json` kiểm 8.550 Git blobs và 840 tệp dependency. Lần thử đầu trên `/tmp` gặp noexec khiến native module không nạp; `base-nx102.log` được giữ nhưng không dùng để phân loại. Không sửa test/fixture census ngoài write set.

Hai ca lỗi tiếp theo cũng tái hiện trên BASE: `nx99_registration.test.js` mong ba provider nhưng hiện có thêm `tour` (`TEST_SELECT pass=1 fail=1 files=1 ms=12554`), và `nxwg_work.test.js` mong thứ tự route repair/photo/tour nhưng đăng ký hiện tại đặt tour trước (`TEST_SELECT pass=26 fail=1 files=1 ms=27888`). `baselines.json` và `base-nx99.log`, `base-nxwg.log` lưu tên/chi tiết. Tám lỗi này thuộc ba tệp upstream không sửa.

PGlite chứng minh transaction, rollback, receipt bền và việc facade tuần tự hóa drain trong một tiến trình; không chứng nhận row-lock đồng thời trên PostgreSQL thật. Cơ chế drink sau commit hiện có vẫn là best effort, không biến thành outbox.

Kiểm cuối gồm audit contracts/scope, `git diff --check`, scan thương hiệu toàn bộ ba tệp thay đổi, hash hợp đồng/input, parity case table và không skip/TODO mới. Bằng chứng ở `contracts-final.log/.exit`, `scope-final.log/.exit`, `final-static.json`, `changed.diff` và `self_review.md`. Sau commit báo cáo chạy:

```sh
node /work/attach/primer/accept_check.mjs --tag NX145 --spec /work/evidence/nx145/task.md --report docs/NX145_REPORT.md --out /work/evidence/nx145/accept-check.json
```

`accept-check.log/.exit` giữ kết quả thực. Helper khi STATUS PARTIAL bỏ các gate chỉ áp dụng cho GO; exit 0 của helper không chứng nhận lại selected/Provides. Các audit riêng và log đỏ/xanh ở trên cung cấp bằng chứng chức năng. `self_review.md` được viết sau cùng, đối chiếu từng mục A1–A3/Provides và giữ FAIL cho timeout bắt buộc cùng hai REQUIRES_LOG.

## Bàn giao solo NX146

Dùng cùng case table `nxv.relationship-cases.v1`, source audit SHA ở trên. NX96 solo lưu receipt tại `store.get('v2.world.receipts')[key]`, với cùng `key = w15:<kind>:<objectId>:<reqId>`. Receipt `{i,d,r}` có thêm `{vendorId,at,itemId,chargedPrice,version:'npc-vendor/1'}`; `at` là epoch-ms gốc của lần mua, không phải ngày game hay giờ drain. Giữ nguyên receipt khi replay, không bổ sung vendor ngược vào receipt cũ thiếu metadata. Mua tea/vending phải kiểm kind/object/item, tiền full/discount từ cùng policy và vendor map; tap/fuel/bus/ferry/player meal/gift/credit/refund không cấp buy. Canonical online identity là source `world_buy` cộng nguyên khóa w15; twin cần giữ cùng receipt key làm completionId và không tạo identity theo lần drain. Nguồn online được xác minh bằng ledger; metadata solo vẫn thuộc store/account solo, không phải bằng chứng có thể gửi lên server.

Hợp đồng online hiện tại dùng thời điểm mua để quy người bán, thời điểm reducer áp dụng để đếm trần. Twin phải mô tả rõ cùng ranh giới: bốn receipt chậm áp dụng cùng ngày được tối đa +3; capped receipt được tiêu thụ và replay không thể lấy gain vào hôm sau. Muốn credit theo ngày lịch sử cần sửa contract `npc_rel` trong việc riêng, ngoài write set NX145. NX145 không sửa hoặc chứng nhận triển khai solo.

STATUS: PARTIAL
