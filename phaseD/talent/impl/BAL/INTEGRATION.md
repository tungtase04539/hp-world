# BAL — hợp đồng kiểm v1

Manifest tĩnh: `phaseD/talent/impl/BAL/manifest.json`. CORE/coordinator đọc trực tiếp; không scan filesystem runtime. BAL không có module sản phẩm, trang, chuỗi giao diện, Docker hay hook legacy cần tự nối.

Exports:

- `tools/econ/talent/model.mjs`: `simulateTalent(options)`, `buildMatrix()`, `baselineDue({distanceM,acceptedAt})`, `xpFor(minutes,group)`, `levelAt(xp)`, `branches`, `stages`.
- `tools/econ/talent/audit.mjs`: `auditLedger`, `auditTime`, `auditAccountCaps`, `integrationCases`, `runIntegration(adapter)`.
- `catalog-audit.mjs`: `auditCatalog(nodes)`, `inspectPackages(rootA,rootB)`; module thật, chỉ đọc đầu vào tường minh.
- `service-audit.mjs`: `auditServices({coreRoot,aRoot,bRoot})`; PGlite isolated + migration/service CORE thật và catalog A/B thật. Authority dùng tập fact fixture có allowlist, không phải gameplay evidence. Có race1điểm, receipt trước revision/catalog, recreate service, respec168h/debit1lần, overlap/cap720/rollback, missing role adapter, FORCE RLS/client deny/erase. Recreate service cùng DB không tương đương restart process/storage bền; gate đó vẫn đỏ.
- `dispatch-probe.mjs <ROLES root> <GROUP root> <out>` đọc chữ ký module thật; không DB/listener hoặc ACK gameplay giả. Lượt WIP quan sát ROLES thiếu deps trả service_unavailable qua cả object/positional; GROUP nhận positional validate của CORE. Không lấy chữ ký WIP làm đóng băng API mới.
- Adapter nghiệm thu: `runCase(id):Promise<{ok:boolean,testOnly:false,evidence:string}>`; evidence phải trỏ tới kết quả service thật. Thiếu adapter trả `service_unavailable`, mọi gate blocked. Fixture thành công không được chứng nhận tích hợp. Adapter do coordinator nối ở worktree ghép; BAL không thay API runtime.

Không có action sản phẩm mới. Khi adapter điều khiển game phải dùng đúng `/v1/talents/command` v1: UUID req/account/instance; revision; actionId cố định prepare/assign/ready/perform/checkpoint/finish và payload allowlist API. Không gửi XP/giá/completed từ harness làm fact. Receipt lookup trước revision, transaction nguồn q, fingerprint và workSlot là gate bắt buộc, chưa được mô hình thuần chứng minh.

Fixture `fixtures.json`: testOnly, catalogVersion talent-1, UUID, các snapshot mốc và ngân hàng case. Không vào Pages hay game runtime.

## Lệnh

```powershell
node --test tests/talent/balance/model.test.mjs
node tools/econ/talent/run.mjs C:/Users/Admin/hp-world-work/phaseD/tal-bal-evidence
node tools/econ/talent/service-audit.mjs C:/Users/Admin/hp-world-work/phaseD/d-tal-core C:/Users/Admin/hp-world-work/phaseD/d-tal-a C:/Users/Admin/hp-world-work/phaseD/d-tal-b C:/Users/Admin/hp-world-work/phaseD/tal-bal-evidence/services-wip.json
node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_bal.sh
```

CPU không lấy GPU lock. Mọi listener mới dùng 10470–10479. `tal_bal_ports.mjs` là preload test-only: cấp ephemeral trong dải và chặn fixed port ngoài dải (kể cả uWS); không đổi assertion. Runner server lịch sử dùng fixed10222 sẽ bị chặn và phải báo blocker, không lén mượn cổng.

## Giới hạn và vấn đề cần điều phối

- Worktree nền `5f4ac3b5` chưa có TAL; chưa có worktree ghép/adapter thật. Không nhập mã chưa commit của gói khác vào BAL. CORE nhận manifest ở đường dẫn trên ngay từ lúc chữ ký ổn định.
- Sau đó đã kiểm trên `tal-core-merge` WIP bằng root tường minh:6 nhóm SQL/service pass/provenanceStable=true; diag lite/full0JS và app solo thật5nút/errors=[]. Chưa có role/group/rank adapter và trial transport đầy đủ, không thay thế dependency commit cuối. Browser có thể dùng `TAL_BAL_GAME_ROOT` trỏ bản ghép; `TAL_BAL_CAPTURE_ONLY=1` chỉ chụp lại, không lặp diag đã đạt.
- Hồ sơ30 phút không thể chứa60 phút nhập môn ngày1. Harness chuyển phần còn lại sang ngày2, cấp15k đúng lúc hoàn tất; đề nghị cách diễn giải tương thích này, không đổi API/key/spec.
- Ba giờ truyện là18 đơn vị10 phút theo thứ tự; thưởng lấy catalog thật một lần, không thêm daily/weekly khi chưa có lịch xác minh. Thời gian nhập môn là thời gian đủ điều kiện mô hình, chưa xác minh coverage từng bước qua TUT authority.
- Tầng là chiến lược phân điểm theo điểm/mốc đã kiếm, không cấp miễn phí đỉnh từ ngày1. Hai đỉnh cần20 điểm/chương6. Tour/thuyền/diễn thay phút nghề không mặc định có lương; adapter chưa chứng minh workSlot/wage nên mô hình dùng bao dưới không trả tiền cho phần đó.
- Craft4 suất consume4 đơn vị theo recipe QUAN v1; chưa mô phỏng inventory reservation thật/P2P hay thất bại ngẫu nhiên.
- Nghề10 phút là lịch đại diện ECON; độ nhạy1 phút là bound floor60s, không phải throughput tuyến thực. `baselineDue` giữ routeDistance/17.6 và floor60s; không áp chờ10 phút vào jobs3.
- Respec chỉ xin khi đã học ít nhất một nút, trừ30k ngày2 trong lịch chuẩn, ready ngày9 (168h); cây0 không xin/không bị thu phí, không hoàn phí. Mô hình chưa chứng minh restart/atomicity. Thu nhập/cap/hệ số A/B/CORE không sửa.
- Không có dữ liệu người chơi; p50 chỉ của24 kịch bản. Ảnh baseline không chứng nhận TAL hoặc hiệu năng phố.
- Ledger model ánh xạ nguồn chuẩn start_money/job_wage/quest/life2_sell/life2_buy/quan_npc/quan_ingredient/economy_buy/economy_upgrade/wheel_cost/wheel_duplicate/talent_respec, giữ modelSource để truy nguyên. Nguồn TUT15k chưa có adapter trong tonghop nên dùng namespace `tal_bal_model:tutorial_verified`, không giả đã có nguồn thật. Không cộng thêm lương nghề nằm trong60 phút nhập môn.

## Gate đợi bản ghép

Contract/crosspackage/race/restart/RLS/erasure; receipt-before-revision/reuse; cut ngày/XP overlap719; cap hai quán/recipe; workSlot/floor60s; respec168h/rank floor; online4 người4 vai+bảng đấu; solo; missing adapter; cây/vai/nhóm/rank lite/full0JS. Không thay gate bằng fixture.

## Repro sớm A/B — cần CORE xác nhận adapter trước nghiệm thu

Đọc mã WIP ngày26/10 (chưa phải commit ghép): `applyA` trả absolute baseline units, còn `applyB` trả delta percent cho `add_pct`. CORE hiện merge hai map trực tiếp. Không đổi key; CORE cần dịch theo package/op/baseline đã ghim hoặc hai chủ gói thống nhất semantics tương thích trước chốt. Đây là rủi ro adapter, chưa khẳng định đã có lỗi gameplay khi adapter chưa nối.

```powershell
node tools/econ/talent/catalog-audit.mjs C:/Users/Admin/hp-world-work/phaseD/d-tal-a C:/Users/Admin/hp-world-work/phaseD/d-tal-b C:/Users/Admin/hp-world-work/phaseD/tal-bal-evidence/catalog-wip.json
```

Với base.values[key]=1000, A craft.t2 (+20%) trả1200; B river.t2 (+25%) trả25. Cùng node lặp không stack; catalog đủ40 nút/cost chuẩn. Nếu consumer chung coi mọi modifier là delta, A1200 sẽ vượt30%; nếu coi mọi modifier absolute, B25 sẽ thu nhỏ timing. Repro được lưu ngoài Git; không sửa A/B/CORE để che kiểm. Gate đỏ tới khi có test consumer thật chứng minh cả hai đúng và không stack>30%.
