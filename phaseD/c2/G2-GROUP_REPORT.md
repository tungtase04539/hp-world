# G2-GROUP — 26/10/2026

**Chưa gỡ NO-GO-ONLINE. Đây là gói chuẩn bị adapter Hội, không phải nghiệm thu nhiệm vụ nhóm online.**

## Đã sửa

- `server/src/api/talents.js` cài `createGroupClubs()` vào dependencies production của GROUP. Không cài fixture authority và không bỏ guard 503.
- Adapter mới `server/src/game/talent/group/clubs.js` dùng đúng transaction `q`: kiểm nhiệm vụ đã đủ chặng/thời lượng, membership/joinedAt không đổi, tài khoản active/16+, Google identity, ledger dedupe bằng completion source; trần theo account/ngày Việt Nam 24 công trạng + 12 điểm xuyên Hội. Rollback hủy đồng thời ledger và số dư; không trả tiền.
- `server/test/g2_group_clubs.test.js`: rollback, replay bằng adapter mới, đổi Hội vẫn chung trần, từ chối source giả/công trạng nâng sai/tài khoản banned, membership thay đổi, reset ngày VN và người chưa liên kết Google.
- `tools/qa/g2_group.sh` + `g2_group_checks.mjs`: tái sử dụng launcher Compose/browser có sẵn bằng bản tạm riêng, chỉ cổng 11600/11601/11604, project `hp-g2-group`, cleanup trong finally/trap. Assertion production `group_create` phải trả 200 được giữ nghiêm; thất bại không được tính là nghiệm thu.

## Bằng chứng

Thư mục: `C:/Users/Admin/hp-world-work/phaseD/c2/g2-group-evidence/`.

- Root `npm ci` đã thử, lỗi EUSAGE vì HEAD không có package.json/package-lock.json. Không tạo manifest giả. `server/npm ci` và `tools/qa/npm ci` đạt.
- Bộ talent server + adapter mới: **33/33 đạt**, `talent.log`. Có kiểm learn ACK tới QUAN effect thật, respec tính phí một lần và từ chối khi có phiên active, late bonus/overlap/ngày VN; đây là kiểm server, chưa phải nhiều browser.
- Diag lite/full qua gpulock + `.sh`: **0 lỗi JS**, Radeon 890M; lite tier1, full tier3. Không chứng nhận FPS.
- UI nhóm tích hợp: đạt retry giữ nguyên request và unmount, 0 lỗi JS; đây là transport fixture, không phải thưởng production.
- Pages/wave7: **83 pass, 1 skip, 0 fail**, `pages-wave7.log`.
- Net với loader chuẩn: **454 pass, 1 skip, 2 fail** trên 457: roadprobe ngưỡng 2 microsecond và D16 xe không tiến được 1m quá 150s. Roadprobe chạy riêng vẫn 11/12, không sửa assertion hay mã traffic ngoài phạm vi. Lượt gọi nhầm thiếu loader được giữ riêng trong `net-without-loader.log`, không dùng làm kết luận phụ thuộc.
- Compose production PostgreSQL17/schema game, migrations200: 4 protocol clients kết nối; 4 Chrome context (2 desktop, 2 mobile emulation) kết nối và thấy peer. **FAIL đúng assertion `group_create` phải 200: nhận 503/service_unavailable**; `group-create.json`, `browser.json`, `compose-result.json` và ảnh `together-*.png`/`failure-*.png`. Không chạy tiếp finish/reward/respec khi chưa tạo được nhóm. Compose `cleaned:true`, Chrome và HTTP được finally/trap dọn. Auth dùng fixture JWT, không phải live Google/Supabase.
- `server/npm test`: **825 pass, 3 skip, 1 fail (chỉ SO-9)** trên 829; `server.log`. SO-9 kiểm script owner giữ cửa sổ, là ngoại lệ đã được giao. Kiểm riêng adapter sau khi thêm các ca từ chối: 1/1 đạt, `guild-final.log`.

## Chưa làm xong / gate còn đỏ

`group_create` vẫn bị guard production trong `server/src/api/talents.js` chặn vì chưa có `authority.step/completion` và `inventory.reserve/consume`; `policy.canJoin` cũng chưa được production cung cấp cho bước join/start/finish. Adapter Hội chỉ giải quyết một phần dependency.

Đối chiếu `phaseD/talent/impl/GROUP/INTEGRATION.md`: authority cần nguồn hành động thật cho 4 nguyên liệu riêng, tuyến/mode/epoch/speed, 4 suất nấu có timing, 4 khách, hoặc các chặng tương ứng của ba nhiệm vụ khác; completion phải có khoảng hoạt động thật của từng người, không dùng thời gian đứng chờ. Hiện ROLES/controllers chỉ kiểm proof do dịch vụ inject; bản thân chúng không tạo proof. QUAN chỉ có số lượng nguyên liệu gộp, không phải inventory bốn ingredient ID của hợp đồng GROUP. Không thể lấy fixture GROUP rồi đổi tên thành adapter production.

Chưa có bằng chứng đủ 4 vai → hết chặng → thưởng chơi chung và công trạng đúng một lần trên Compose; chưa replay học/đổi thiên phú áp ngay giữa 4 browser. Không được dùng kết quả unit/UI/diag để tuyên bố những mục này đạt. Không thay assertion, không sửa TOUR hay các gate khác, không push/deploy.
