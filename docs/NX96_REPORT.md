# NX96 — Giảm giá khách quen online và solo

Hai consumer dùng chung policy `npc-vendor/1`: từ 60 điểm, mua khi người bán được map đang đứng tại neo làm việc thì trà 3000 còn 2850, món vending 10000 còn 9500. Ngoài ca, đang đi, dưới ngưỡng, object không có người bán hoặc dữ liệu lỗi đều thu giá đầy đủ. NX96 không cộng điểm quan hệ.

Base hộp: `4d142c68bd3ccbab0720db3f7dbc461d5da61744`; audit nguồn: `be619be7265ce107524cb4ee895279c330269e7e`; commit production: `b095d1d96735ec6995af8283f76a321e457b18e5`. SHA giao cuối được lưu trong `/work/evidence/nx96/final.sha`. Bằng chứng nằm tại `/work/evidence/nx96/`; `commands.md` ghi lệnh/exit, `input-hashes.json` ghi SHA256 của 18 đầu vào. `source-hashes.json` xác nhận 129/129 tệp của snapshot BASE khớp hash nguồn do audit cung cấp; đây không phải kiểm tra hash production sau khi sửa.

Map `npc-vendor-map/1` có đúng các vai trò sau, theo thứ tự objectId:

| Object | NPC | Neo làm việc |
| --- | --- | --- |
| obj.buudien-tea | npc.n12_chi_hong | npc.n12_chi_hong.a0 |
| obj.chosat-tea | npc.n23_co_thoa | npc.n23_co_thoa.a0 |
| obj.ga-tea | npc.n48_co_oanh | npc.n48_co_oanh.a0 |
| obj.tambac-tea | npc.n21_chi_yen | npc.n21_chi_yen.a0 |
| obj.vending.k2.01 | npc.n12_chi_hong | npc.n12_chi_hong.a0 |

Vai trò của Yến tại Tam Bạc giữ nguyên dù neo cách quầy khoảng 161 m. `vendor.js` kiểm version/schema/khóa, thứ tự và trùng object, NPC/object tồn tại, loại object, neo dry của một work block thật. Lookup giữ snapshot riêng, dùng `npcStateAt` với clock epoch ms và `raining:false`; yêu cầu `atWork && !moving` và đúng neo đã map. Test production kiểm n21 lúc giờ game 10 là Yến, giờ 3 là null, cùng vending được map.

Production đổi đúng năm tệp: map, policy thuần, adapter HTTP, adapter solo và một option `npcAccount:()=>game.net?.hudIdentity?.().playerId??'solo'` trên đường I1. `loadWorldTables()` giữ nguyên byte, gồm bảy bảng cũ; bằng chứng `load-world-tables.json`. `loadVendorData()` riêng chỉ chạy khi v2 bật, đọc map/index, bốn profile được map qua `fromInterim`, anchors/paths và objects.

Online đọc `floor(extract(epoch from now())*1000)::bigint AS at` sau lock bằng q trong transaction; đây cũng là instant của default `wallet_ledger.created_at`. Clock ứng dụng tiếp tục điều khiển session/di chuyển. Điểm được đọc bằng account đã xác thực và NPC đang trực. Không sửa timestamp hay schema. Tập tiền hợp lệ của từng món được suy từ `REL_LEVELS` và `discountPct`; vending từ chối mọi giao giữa các hợp tập giá đầy đủ/giảm của hai món. Cả hai đường replay kiểm account/source/object/key và tập tiền, gọi ledger bằng số tiền đã lưu, rồi trả receipt trước điều kiện mua mới; không tạo thêm drink. Snapshot receipt cùng truy vấn SQL time bảo vệ cả trường hợp pre-read bỏ sót.

Solo tải lười map/index/anchors/paths và đúng bốn profile; validate bằng `tables.objects`. Timeout kỹ thuật 5000 ms vừa abort vừa race để fetch bỏ qua AbortSignal cũng không giữ lượt mua chờ vô hạn. Lỗi tải trả giá đầy đủ, vendor null và xóa cache lỗi cho lần mua kế tiếp. Tải hoàn tất trước `store.tx` đồng bộ; account và điểm được đọc trong transaction, dùng instant đầu tiên của lần mua. Receipt mới giữ nguyên `{i,d,r}` cộng `{vendorId,at,itemId,chargedPrice,version:'npc-vendor/1'}`, kể cả lần mua không giảm giá. NX146 nhận đúng các trường này. Replay giữ nguyên receipt, không cần tải content và không điền ngược vendor vào receipt cũ.

Hai test consumer được thêm và chạy trước khi sửa production, commit đỏ `4a50307`: handler đã đăng ký `/v1/world/buy` với PGlite thật trừ 3000 thay vì 2850; solo dùng store/wallet thật cũng trừ 3000 thay vì 2850. `red-online.log/.exit` và `red-solo.log/.exit` đều exit 1 do assertion giá, không do import/helper. Fixture inline dùng NPC thật được map, work/sleep 0–24 và anchors/paths stationary hợp lệ.

| Kiểm chứng | Kết quả hiện có | Bằng chứng |
| --- | --- | --- |
| Test NX96, online + solo + policy + I1 | 26/26, 0 skip/todo, exit 0 | `owned-final.log/.exit`, `test-matrix.json` |
| Legacy G15c solo, I1c solo/world | 17/17, exit 0 | `legacy-client.log/.exit` |
| Legacy world buy/HTTP/scheduler/transit/bench, I1a fuel | 23/23, exit 0 | `legacy-server.log/.exit` |
| Manifest đầu vào | 9/9, exit 0 | `manifest.log` |
| REQUIRES nguồn / Provides | 15/15 và 10/10, exit 0 | `contracts.log/.exit` |
| Allowlist / brand scan tệp đổi | 10 đường dẫn hợp lệ, 0 brand hit, exit 0 | `scope.log/.exit`, `scope-details.json` |
| Test selector | 534/1317 tệp, full=false | `selection.json`, `selection-info.log`, `selection-audit.log/.exit` |
| Selector bắt buộc, timeout 1800s | exit 124 tại i1e_proof; không có dòng tổng kết TEST_SELECT | `test-select.log/.exit` |
| Chạy lại đúng 534 tệp đã chọn, timeout 6000s | exit 124 tại g5_group_authority; không có dòng tổng kết TEST_SELECT | `run-selected-long.mjs`, `selected-complete.log/.exit` |
| Tiếp tục 129 tệp server còn lại, timeout 7000s | exit 0; 909 pass, 0 fail, 10 skip; hợp với phần đã xong phủ đúng 534 tệp | `continue-selected.mjs`, `continued-coverage.json`, `continued-selected.log/.exit`, `selected-summary.json` |

Lệnh acceptance đã chạy từ `/work/repo` với `BASE=4d142c68bd3ccbab0720db3f7dbc461d5da61744`, `IN=/work/attach/NX96-in`, `E=/work/evidence/nx96`:

```sh
timeout 60s node "$IN/audit.mjs" --mode manifest
timeout 900s node --test --test-concurrency=1 server/test/nx96_*.test.js tests/v2/nx96_*.test.mjs
timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$E/selection.json"
timeout 60s node "$IN/audit.mjs" --mode selection --file "$E/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache
timeout 60s node "$IN/audit.mjs" --mode contracts --base "$BASE"
timeout 60s node "$IN/audit.mjs" --mode scope --base "$BASE"
```

Hai lệnh bổ sung tiếp tục đúng phần đã được selector chọn, không mở rộng sang full suite:

```sh
timeout 6000s node "$E/run-selected-long.mjs"
timeout 7000s node "$E/continue-selected.mjs"
```

Test route production tính giá kỳ vọng từ `at=floor(extract(epoch from created_at)*1000)`, điểm thực trong DB và `vendorOf` trên dữ liệu production, độc lập giờ tường/clock ứng dụng. Lượt trực tiếp đã quan sát cả năm vai trò hoạt động và thu 2850/9500; `production-purchases.json` giữ số đo thô. Lượt selected sau đó quan sát cả giá đầy đủ và giá giảm theo ca thực của từng NPC, lưu tại `production-purchases-selected.json`. Timestamp do route tạo không bị sửa.

Test I1 thật gọi `createNpcSolo.talk` qua 30 ngày game đạt 60 điểm cho `nx96_resident`, 29 ngày đạt 58 cho `nx96_visitor`, sau đó dùng `createI1Solo` thật và fetch mặc định: lần lượt 2850/3000; fallback `solo` trả 3000. Tám JSON được đọc đúng map/index/anchors/paths và bốn profile. `i1-identity.json` và log consumer giữ kết quả. Các test còn kiểm thiếu tiền, rollback, mua đồng thời, client/account spoof, replay đổi ca/điểm/thời gian, receipt cũ đầy đủ/giảm, collision hợp tập giá, restart, flag off và đúng một drink khi replay.

Lượt selector bắt buộc hết 1800s trong nhóm v2. Lượt chạy lại hết 6000s trong nhóm server; các nhóm đã hoàn tất của lượt này là root/net: 626 pass, 2 fail, 3 skip; v2: 3227 pass, 10 fail, 5 skip; Pages: 72 pass, 0 fail, 5 skip; other: 143 pass, 0 fail, 14 skip. Không có dòng tổng kết `TEST_SELECT pass=...` cho hai lệnh bị ngắt, nên không gán tổng giả. Lượt tiếp tục dùng đúng manifest, loader và concurrency của primer, lặp một tệp đã xong tại ranh giới rồi chạy 129 tệp server còn lại; `continued-coverage.json` chứng minh hợp các phần là 534/1317 tệp đã chọn, full=false. Không chạy full suite.

Dòng literal của **riêng lượt tiếp tục 129 tệp** là `TEST_SELECT pass=909 fail=0 files=129 ms=4728735 skip=10`, exit 0. Tổng hợp có kiểm tra bằng `summarize-coverage.mjs` lưu trong `selected-summary.json`: phủ đủ các tệp đã chọn, new=[], unknown=[], không có assertion chưa phân loại. Không cộng lại số assertion của nhóm server bị ngắt; độ phủ phần đó được ghi theo tệp, với ranh giới worker được lưu.

Mười hai assertion trượt thuộc bốn tệp dưới đây đều được helper `classifyFailures` của primer chạy lại trên BASE và phân loại preexisting, new=[], unknown=[]. Không sửa các tệp ngoài phạm vi để che lỗi:

| Tệp | Lý do quan sát được | Bằng chứng so sánh BASE |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | Test NK1 có đầu vào host-path chưa khai báo environment contract | `base-classify-initial.json/.log` |
| tests/gfx_xb2a_provides.test.mjs | Import ao_geometry → dialects chưa có trong allowlist lịch sử | `base-classify-initial.json/.log` |
| tests/v2/nx34b_vehicle_templates.test.mjs | Hai assertion cần Git object 60351fe… không có trong hộp | `base-classify-additional.json/.log` |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | Tám hook trượt khi khởi tạo shared session NX08 trên cả hai snapshot | `base-classify-nx76.json/.log` |

Ba REQUIRES_LOG `NOIBO_MERGED G15b`, `G12c`, `NXOe` không thể chứng nhận bằng Git của hộp: lịch sử được làm phẳng còn commit `base` và các commit NX96. `requires-log.json` đánh FAIL có lý do, `git-subjects.log` lưu lịch sử hiện có; không dựng lại ancestry. Đây là giới hạn provenance, dù 129/129 hash nguồn và 15 REQUIRES đã khớp.

PGlite chứng minh atomicity/rollback/idempotency của consumer; chưa chứng nhận row lock đồng thời trên PostgreSQL thật. Drink sau commit giữ cơ chế best effort hiện có khi tiến trình chết; không có outbox mới. Bộ selector tự gọi các test browser UI sẵn có; không lấy số đo hiệu năng CPU. Thay đổi adapter không đụng render/scene: diag/tour N/A. Không dùng tác tử con, cài gói, push/deploy hay sửa ngoài allowlist.

Sau commit chạy `node /work/attach/primer/accept_check.mjs --tag NX96 --out /work/evidence/nx96/accept-check.json`; kết quả thực, SHA giao và tự duyệt cuối nằm tại `accept-check.*`, `final.sha`, `self_review.md`. Với STATUS PARTIAL, helper này bỏ các gate chỉ dành cho GO; exit 0 của nó không chứng nhận lại bộ selected. Trạng thái PARTIAL giữ hai giới hạn: lệnh selected bắt buộc không kết thúc trong 1800s dù các phần tiếp tục đã phủ đủ, và không chứng nhận được ba REQUIRES_LOG trong Git làm phẳng.

STATUS: PARTIAL
