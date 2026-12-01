# TAL CORE — báo cáo bàn giao

**Chưa đạt nghiệm thu toàn gói.** Lõi lưu bền và các hook đã nối có kiểm chứng; các authority còn thiếu trả `service_unavailable`, không ACK hoàn tất giả.

- Base: `tonghop` / `5f4ac3b5`; nhánh riêng `d-tal-core`.
- Commit chứa báo cáo: `git log -1 --format=%H -- phaseD/talent/TAL_CORE_REPORT.md`. Bản bàn giao tại thư mục điều phối được bổ sung SHA thật sau commit.
- Không push, deploy, phát hành hoặc kết nối/migrate DB production. Không sửa hợp đồng đóng băng hoặc mã của gói khác trong nhánh CORE.

## Phần đã triển khai

Migrations 190–193 qua runner D14: trạng thái/revision, nút/mốc, daily/interval, receipt/outbox, respec, instance/member/step, workSlot và rank floor. Khóa tài khoản; receipt/fingerprint trước revision/catalog; phí 30.000 đồng và chờ đúng 168 giờ; tiền/điểm/receipt cùng transaction. XP hợp khoảng thời gian, cắt ngày VN, cap 720/5.800/20, cap explore/creative và bonus nhóm nhận muộn vào ngày nguồn. Kế toán XP dùng đơn vị nguyên, tránh sai số chia packet.

Đã nối jobs3 accept/finish, claim chương truyện và LIFE2 cast/reel trong transaction nguồn. D1 quyết toán lương/giá/cap giữ nguyên. Không tạo XP từ thao tác nấu QUAN tức thời hoặc truy hồi thời gian truyện cũ. Outbox chạy ngoài tick, sự kiện sau commit có eventId bền. Receipt và claim không bị purge thiếu an toàn.

Đã nhận sáu manifest thật A/B/ROLES/GROUP/STORY/UI, import theo đường dẫn tường minh. Catalog 40 nút, factory signatures, instance store, rank modifiers, STORY reconcile/trial storage, app điện thoại, profile, overlay đóng truyện, i18n và Pages/Docker đã có điểm nối. Nhánh CORE không chứa bản sao mã module; worktree ghép `tal-core-merge` dùng nguồn thật theo manifest. Hash nguồn đã kiểm ở `impl/CORE/manifest-lock.json`.

Xoá tài khoản có hook JS và trigger SECURITY DEFINER với search_path ghim. Xoá cả instance chứa thành viên trước FK cascade để JSON roster của người khác không giữ ID đã xoá; Auth không được cấp quyền đọc game. Cache sự kiện client được xoá khi đổi tài khoản/solo hoặc nhận kick xoá tài khoản.

## Tệp và diff theo adapter

| Nhóm | Tệp |
|---|---|
| Luật/lõi | `js/shared/talent/core.js`; `server/src/game/talent/{core,store,bridge}.js`; `server/src/api/talents.js` |
| DB | `server/src/db/migrations/190_talent_core.sql` đến `193_talent_rank.sql` |
| Nguồn fact | `server/src/game/{jobs3,quest3_store,life2}.js` |
| Server/xoá/profile | `server/src/main.js`; `server/src/admin/erase.js`; `server/src/api/platform_profile.js` |
| Client | `js/main.js`; `js/net/net.js`; `js/i18n.js`; `js/ui/{platform,story3}.js`; `index.html` |
| Đóng gói | `server/Dockerfile`; `server/Dockerfile.dockerignore`; `tools/pages_manifest.json`; một rule LF cho QA trong `.gitattributes` |
| Kiểm/tài liệu | `server/test/talent_core*.test.js`; `tests/talent/core/**`; `tools/qa/tal_core*`; `impl/CORE/**`; `docs/knowledge/10/TAL_CORE.md`; tám liên kết tại KNOWLEDGE §10 |

Bảng từng hook đã/chưa nối và repro đề xuất tương thích: [INTEGRATION.md](impl/CORE/INTEGRATION.md). Fixture có `testOnly:true`, không được import vào sản phẩm.

## Kiểm chứng

| Lệnh/luồng | Kết quả |
|---|---|
| `node --test server/test/talent_core*.test.js` | 14 pass: rollback, tranh điểm cuối, receipt/retry, respec, VN day/cap/overlap/bonus, outbox, rank/roster, restricted Auth erase, HTTP và restart qua tiến trình khác |
| `node --test tests/talent/core/catalog-real.test.mjs` với A/B/GROUP root thật | 2 pass; 40 nút; reel 2.800 → 3.500 ms; rank dùng đúng phần trăm A/B |
| HTTP trên worktree ghép, `TALENT_REQUIRE_REAL=1` | Pass; JWT, catalog thật 40 nút/8 vai, command/receipt/limit; không có observe HTTP |
| LIFE2 và jobs3 service gốc với DB fixture | Pass; cast/reel rollback cùng nguồn; D1 wage và TAL source một lần. Đây là kiểm service, không phải chứng nhận gameplay vai/nhóm thật |
| `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs` trên bản ghép | 79 pass, 1 skip, 0 fail |
| `tests/net` qua `--import ./tests/net/register.mjs` | 435 pass, 1 skip, 3 fail ở lượt toàn bộ; chạy riêng nametags/roadprobe sau đó 19/19 pass. D16 congestion vẫn đỏ, 40 xe không tiến đủ 1 m trong 150 giây |
| Docker allowlist/static ops | 10/10 pass; chưa xác nhận build image vì Docker engine không dùng được |
| `npm test` tại server, worktree ghép | 774 test: 770 pass, 3 skip; chỉ SO-9 fail, đúng ngoại lệ đã biết |
| `node --check` và `git diff --check` | 25 tệp JS/MJS đạt; diff check đạt |

Browser chỉ chạy dưới `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_core.sh`, trên bản ghép, cổng 10480–10482. Diag lite/full đều 0 lỗi JS; app thật trong phố solo/online lite/full đều `errors: []`, online `conn: live`. Bằng chứng ghi TIER 1/3 và ANGLE Radeon 890M. Không đo/chứng nhận hiệu năng phố bằng fixture UI. Asset horizon phục vụ QA lấy từ SHA assets-storage đang ghim, không commit ảnh nặng.

Ảnh, JSON metadata và tờ xem nhanh: `C:/Users/Admin/hp-world-work/phaseD/talent/core-evidence/quick_review.html`; log CPU cuối ở thư mục `core-evidence/cpu/`. Các lỗi thiếu thư viện/asset ban đầu đã được khắc phục; chỉ lượt đạt cuối được dùng làm bằng chứng.

## Gate còn đỏ

1. **Transport trial v1:** STORY có start/action server nhưng frozen HTTP không có intent trial; cần quyết định adapter quest3 hoặc endpoint bổ sung. CORE không tự thêm key, không nhận verified/milestone từ client.
2. **UI t1 mở qua truyện:** catalog t1 mang `talent.trial.chosen`; UI còn kiểm mốc này dù `unlockedBranches` đã mở bằng claim. Server cho học đúng; repro và đề xuất sửa tương thích đã ghi, không sửa tệp UI thuộc gói khác.
3. **Authority gameplay:** chưa hoàn thành adapters vai/nhóm, inventory reservation, tuyến/chỗ ngồi/ảnh, D10 award, QUAN quán thứ hai/NPC chung, các effect A và LIFE/chess/sport, huy hiệu cạnh tên ngoài phố. Các luồng thiếu adapter bị chặn 503; chưa có nghiệm thu một phiên vai và bốn người nhiều vai thật.
4. **DB nhiều process đồng thời/Docker:** PGlite đã kiểm hai service và hai process nối tiếp sau restart; chưa có PostgreSQL hai process đồng thời hoặc Docker image build. Không suy kết quả PGlite thành chứng nhận này.
5. **Hồi quy D16 và chốt nhánh phụ thuộc:** congestion còn đỏ; manifest được kiểm là snapshot nguồn đang làm song song, chưa phải bộ commit cuối đã ghép/chốt của sáu gói.

Chưa bật compaction chi tiết hoạt động sau 30 ngày: giữ dữ liệu và dedupe đến xoá tài khoản theo phương án an toàn mà API cho phép. Không tuyên bố đã đạt chính sách gom dữ liệu 30 ngày hoặc dung lượng DB dài hạn.

Thời gian chạy và chỉnh mã khoảng 61 phút (00:59–02:00 ngày 26/10/2026, UTC+7). Không có số liệu chi phí API được cung cấp, không ước đoán chi phí.
