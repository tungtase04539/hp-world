# G5-XP — báo cáo

Ngày: 2026-10-26
Worktree: `phaseD/g5-xp`
Phạm vi: XP nhóm production và bằng chứng hoạt động tin cậy.

## Đã làm

- Nối `createGroupTalentAdapter` vào bootstrap production; completion GROUP dùng interval activity do session authority cung cấp.
- Ghi activity từ STATE di chuyển được server chấp nhận và ACTION; tạo interval có giới hạn bộ nhớ, tách khoảng im lặng từ 5 phút trở lên, loại dữ liệu thiếu/không hợp lệ và fail closed khi thiếu authority.
- CORE `verifyFact` kiểm `talent_group` theo instance và category; adapter phát fact base/`group_bonus` theo từng segment với source ID bền vững, đi qua outbox để retry/restart không cộng XP hai lần.
- Giữ công thức thưởng hiện hành: người thật `+20/+35/+50%`, cùng Hội `+25%`, đủ vai `+25%`, trần `+100%`; D10 vẫn giữ trần mỗi account/ngày Việt Nam `24` công trạng và `12` điểm.
- Thêm regression cho interval tin cậy, gap AFK, source dedupe và thiếu authority; cập nhật `KNOWLEDGE.md` §10.

## Kiểm tra

| Lệnh | Kết quả |
|---|---|
| `npm ci --prefix server` | PASS — added 43 packages, audit 0 vulnerabilities |
| `npm ci --prefix tools/qa` | PASS — added 3 packages, audit 0 vulnerabilities |
| `node --test tests/talent/group/*.test.mjs` | PASS — 56/56 |
| `node --test test/talent_core*.test.js test/g2_group_clubs.test.js` (trong `server`) | PASS — 17/17 |
| `npm test` (trong `server`) | 830 pass, 1 fail, 3 skipped; lỗi duy nhất `test/gate_multi.test.js` kỳ vọng `503` nhưng nhận `200` |
| `git diff --check` | PASS |

Lỗi `GATE-MULTI` đã được tái hiện nguyên trạng trên HEAD trước thay đổi G5-XP bằng cách chạy test với working tree tạm cất; đây là gate cũ ngoài phạm vi XP (G4 đã cung cấp authority production), không sửa trong gói này.

Không có server/Chrome/Compose đang chạy; không push/deploy.
