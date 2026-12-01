# NX10 — fixture earnedToday qua ledger thật

Ngày: 2026-11-08. Dispatch thực tế của hộp: `b0dabceac9858b06c637802f426ebd81c445288a` (root snapshot; upstream do đề nêu: `cb226077e55c5bffcbf6931bd55fbacf8d1c63ab`). Bằng chứng: `/work/evidence/nx10/`.

Đã lưu SHA và SHA-256 của các tệp đích trước sửa trong `dispatch.json`. Regression mới chạy engine hiện hữu nguyên byte trước khi thay fixture: 23 test child, 21 pass, 2 fail (case cap và parent), 0 skip/cancel. Lỗi thật là `wallet_ledger_amount_check`, SQLSTATE `23514`, không phải import/bootstrap. Witness ngay trước SQL: injected now `2026-11-06T17:50:00.000Z`, seller created `2026-11-08T17:40:50.316Z`, age `-172250316 ms`, cap/amount `0`. Xem `red-regression.tap`, `red-proof.json`, `red-bootstrap/`. Bản dispatch nguyên vẹn giữ riêng trong `/work/nx10-dispatch`; chỉ chép regression/helper mới vào đó cho đối chứng, không ghi đè base lên working tree. Hash sáu tệp đích đối chứng và ba tệp mới được kiểm trong `pristine-hashes.json`.

Đối chứng cuối bằng chính regression/helper cuối trên dispatch: exit 1, regression 15 test = 14 pass/1 fail, engine child vẫn 23 = 21 pass/2 fail, không skip/cancel. Witness lần này: seller created `2026-11-08T17:55:35.842Z`, age `-173135842 ms`, cùng now/cap/amount như trên. `red-pristine.tap` và `pristine-red-proof.json` xác nhận lỗi cụ thể, không lỗi bootstrap. Lần thử ở `/tmp` bị native sharp từ chối vì mount noexec, không được tính là bằng chứng red; cây đối chứng đã chép nguyên vẹn sang `/work` để chạy hợp lệ.

`seedEarnedToday` lấy giới hạn qua `ledgerLimit(tables.economy,'job_wage')`, chia tổng thành các số nguyên dương không vượt giới hạn, bỏ hoàn toàn INSERT khi tổng 0. Helper khóa account, gọi writer `ledger()` thật trong `db.tx`, rồi UPDATE timestamp bằng đúng account/key trong cùng transaction và đọc lại để assert. Writer tự lấy balance/version từ ledger hiện hành. Key xác định gồm prefix fixture, job, ngày VN và chỉ số chunk; replay kiểm amount/account/source/key/time/balance/version và tổng. Không đoán cap dương cho tuổi âm. `economy_daily` vẫn dùng ngày của DB `now()`; chỉ timestamp của wallet receipts được inject.

Engine dùng clock gốc xác định và accounts được tạo trước clock đó. Hook kiểm thời điểm tạo của cả bốn account trước mọi scenario; rental và jobs4 VN-midnight có kiểm ngay sau inject. Rental khôi phục clock trong `finally`; jobs4 giữ `finally` cũ. Có 23 bản ghi clock, mọi account đều tạo trước injected now. Hai sibling sau rental/jobs4 đều trở về `2026-11-05T09:35:10.000Z` (`clock-isolation.json`). Cap case chạy cả seller 24h và đúng 72h trên hai ngày riêng, giữ nguyên công thức cap và toàn bộ assert payout/wage/log/replay ban đầu, thêm đối chiếu row count sau replay.

Production, dailyCap/shiftPay/quality/bonus/CHECK không đổi. Khối owner-bonus test và seed `fixture:jobcap` cũ giữ nguyên byte. Cap hằng ngày vẫn là soft cap; bonus thật +20% food/+10% ride vẫn ở trên quality 1.25. SQL migration 071 chỉ cấm amount=0; giới hạn credit 1.500.000 mỗi row do writer áp dụng. Không dùng raw SQL 3.500.000 làm negative upper-bound.

Lệnh và kết quả cuối (từ gốc repo, trừ cây đối chứng ghi rõ):

| Kiểm tra | Lệnh | Kết quả / evidence |
|---|---|---|
| Red ban đầu | `timeout 180s node --test --test-concurrency=1 server/test/nx10_services_receipts.test.js` | Exit 1 do SQL zero thật; `red-regression.tap`, `red-proof.json` |
| Red trên cây dispatch | Cùng lệnh, cwd `/work/nx10-dispatch` với các tệp mới được chép vào | Exit 1 đúng case cap; 14 test còn lại pass; `red-pristine.tap` |
| Regression cuối | `timeout 180s node --test --test-concurrency=1 server/test/nx10_services_receipts.test.js` | Exit 0, 15/15, 0 skip/cancel; `green-regression.tap` |
| Engine cuối | `timeout 180s node --test --test-concurrency=1 server/test/services_v2_engine.test.js` | Exit 0, 25/25, 0 skip/cancel; `green-engine.tap` |
| Plan selector | `timeout 60s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` | `full=false`, 13/1197; `selector-plan-initial.json`, `selector-plan.json` |
| Tests bị ảnh hưởng | `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | Exit 0; `selector-run-initial.log`, `selector-result.json` |
| Brand | `timeout 120s node tools/ci_brand_grep.mjs --json` trên candidate và dispatch | Cả hai exit 1, đúng hai hit cũ; 0 hit/waiting trong tệp thay đổi; `brand-comparison.json` |
| REQUIRES / Provides | JS `new RegExp(regex,'m')` trên 9 REQUIRES và 2 Provides; mỗi Provides thêm `timeout 10s rg -n '<regex>' <path>` | 11/11; `contracts.json`, `provides.txt` |
| Scope / whitespace | `git diff --name-only "$DISPATCH_BASE"`; `git ls-files --others --exclude-standard`; `git diff --stat "$DISPATCH_BASE"`; `git diff --check` | Cả 5 đường dẫn thuộc allowlist; `allowlist.json` |

Dòng selector chính xác: `TEST_SELECT pass=148 fail=0 files=13 ms=302194 skip=5`. Không có selected failure để cần đối chứng base ngoài regression red. Plan sau khi thêm report vẫn chọn cùng 13 tệp, `full=false`; không chạy full suite. Năm skip ngoài NX10: một test ring thiếu opt-in `R0_OV`, ba test Pages thiếu pinned `ASSETS_SHA`, một test deploy thiếu hai Git storage commits. Đây không phải bằng chứng các input thiếu đã đạt; engine/NX10 không skip.

Bằng chứng cap/persistence/replay thật, trích sau khi các assert gốc đã chạy (`NX10_CAP_ASSERTIONS`, `fixture-evidence.json`):

| Seller age | Total / per-row limit | Amount chunks | Versions | Balances | Wallet timestamp (UTC) | Wage / log / replay | Ledger rows trước → sau replay |
|---|---|---|---|---|---|---|---|
| 24h | 1,500,000 / 1,500,000 | 1,500,000 | 102 | 2,510,156 | 2026-11-05T10:10:10.000Z | 10,156 / 10,156 / 10,156 | 35 → 35 |
| 72h | 3,500,000 / 1,500,000 | 1,500,000, 1,500,000, 500,000 | 104, 105, 106 | 4,020,312, 5,520,312, 6,020,312 | 2026-11-06T10:10:10.000Z | 10,156 / 10,156 / 10,156 | 39 → 39 |

Regression bao gồm zero/1/limit−1/limit/limit+1/3.500.000; zero không tạo row, limit+1 giữ nguyên remainder 1. Từ opening balance 42/version 2, helper old-cap tạo balances 1.500.042 → 3.000.042 → 3.500.042 và versions 3 → 4 → 5, cùng timestamp `2026-11-05T16:50:00.000Z`; replay giữ 20 → 20 wallet rows. Aggregate dùng ngày VN của DB thực tế `2026-11-09`, không phải ngày VN inject `2026-11-05`.

Hai service fixture độc lập chỉ tính cap+29: loại 11 của ngày trước, 13 đúng đầu ngày kế, 17 của account khác và 31 từ source fixture; tính 29 từ job4_wage. Stored wage/log/replay đều 10.156. Next VN day chỉ tính 13 và trả 22.343 so với NPC cùng quality 1.25 là 20.312, giữ bonus ride đã duyệt. Seed lặp sau payout và service replay của cả buyer/seller, kể cả qua ngày, không thêm row hoặc aggregate; buyer effect/service log đúng một hàng.

Negative controls (`green-regression.tap`): SQL amount=0 → `23514/wallet_ledger_amount_check`; writer amount 1.500.001 và 3.500.000 → `RangeError: bad_amount`. Trong DB fixture memory đã migrate, sửa chunk amount làm kiểm tổng và helper replay cùng từ chối; đổi total/job/account/timestamp/source/key, làm hỏng balance/version và seed thiếu chunk đều bị phát hiện. Các production CHECK/trigger giữ nguyên. Wallet cap 2.000.000.000: chừa room 1.500.007 rồi thử seed 1.500.008; writer từ chối chunk cuối và transaction rollback chính xác mọi chunk/aggregate trước đó. Không catch-and-pass lỗi engine.

Phạm vi: đúng 5 tệp allowlist. SHA các production targets không đổi; khối owner-bonus và scenario `fixture:jobcap` nguyên byte (`preservation.json`). Không có thay đổi world/render nên diag không áp dụng. Không chạy browser, mạng, cài dependency, push/deploy hoặc tác tử con; không sửa production/config/KNOWLEDGE.md. Chỉ tài liệu này chứa ghi chú để integrator append.

Giới hạn còn lại ngoài package: brand scan toàn repo vẫn báo `js/gfx/lod/horizon_data.js:1556` (SHELL) và `js/gfx/profile.js:4` (iPhone), nguyên vẹn trên dispatch, ngoài allowlist. Không có lỗi fixture/engine NX10 còn mở. PGlite ở đây chứng minh schema/transaction/replay; không chứng nhận concurrency row-lock của PostgreSQL hay hiệu năng/GPU. Self-review đầy đủ: `/work/evidence/nx10/self_review.md`; kiểm bàn giao sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NX10 --spec /in/task.md` và lưu kết quả `acceptance.json`.

## NX10 (2026-11-08)

Ghi chú sẵn để integrator append vào EOF KNOWLEDGE.md: Fixture service earnedToday phải dùng clock và seller.created_at nhất quán; clock âm trả dailyCap=0 và raw SQL amount=0 bị `wallet_ledger_amount_check` (không phải SQL upper bound). Cap 3.500.000 của seller >=72h cần biên nhận writer 1.500.000 + 1.500.000 + 500.000. Helper test-only `server/test/fixtures/nx10/receipts.mjs::seedEarnedToday` gọi ledger trong transaction, stamp wallet timestamp theo clock inject và kiểm replay/chuỗi; economy_daily vẫn theo DB now(). Khôi phục clock rental/jobs4 bằng finally, không thay đổi clamp/soft-cap/owner bonus. Xem docs/NX10_REPORT.md và evidence/nx10 cho red nguyên byte, payout/log/replay và negatives.

STATUS: GO
