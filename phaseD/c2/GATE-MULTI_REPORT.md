# GATE-MULTI — 26/10/2026

**NO-GO-ONLINE vẫn còn. Không chứng nhận bản đầy đủ.** Base `dfd3d3ed`, nhánh `gate-multi`. Không push/deploy, không gọi tác tử con.

## Đã sửa

- Nối `mountGroupView` và `mountGroupSession` vào tab **Nhiệm vụ nhóm** trong app Thiên phú hiện có; thêm nhập mã/nhận vai, hiện mã phiên để chia sẻ, giữ preview solo chỉ đọc.
- Thêm `GET /v1/talents/groups`: xác thực và policy như API Thiên phú, chỉ đọc phiên người gọi thuộc về, chỉ trả `publicGroup`, không trả catalog snapshot/evidence riêng. Transport giữ kiểm tài khoản đổi trong lúc chờ.
- Khôi phục phiên khi mở lại app; cập nhật roster mỗi 3 giây khi đang xem tab nhóm, chỉ một request polling tại một thời điểm. Dùng chung cơ chế UUID/revision/receipt. Khoá thao tác trong khi chưa rõ kết quả; retry giữ nguyên yêu cầu. Huỷ polling/view con khi unmount. Sửa trạng thái inert sau ACK rồi tải lại phiên.
- Thêm kiểm HTTP quyền đọc/cách ly tài khoản và hồi quy browser cho tạo/khôi phục/retry/unmount. Không tạo adapter giả để cấp thưởng.

## Bằng chứng

`npm ci` tại gốc đã thử và thất bại vì repo không có package.json/package-lock.json gốc (`git ls-files` xác nhận). `npm ci` tại `server/` và `tools/qa/` đạt; không bỏ test vì thiếu phụ thuộc.

| Kiểm | Kết quả |
|---|---|
| `node --test tests/pages/*.test.mjs` | 41 đạt, 0 lỗi |
| wave7 | 42 đạt, 1 skip, 0 lỗi |
| nhóm/UI unit | 59 đạt, 0 lỗi |
| HTTP mới `server/test/gate_multi.test.js` | 1 đạt; 401 khi chưa đăng nhập, không đọc phiên tài khoản khác, không lộ evidence, group_create thiếu authority trả 503 |
| Browser UI tích hợp với transport fixture | Đạt: tạo, khôi phục, retry cùng UUID/body, unmount; 0 JS. Đây không phải nghiệm thu thưởng online |
| Diag lite/full | Đều 0 lỗi JS, bất biến đạt; RTX 4060, TIER 1/3; chỉ chức năng, không chứng nhận hiệu năng |
| Net có loader `--import ./tests/net/register.mjs` | 457 tổng: 454 đạt, 2 lỗi, 1 skip. D16: 40 xe không tiến 1 m quá 150 s; roadprobe vượt ngưỡng 2 µs khi chạy cùng tải |
| roadprobe chạy riêng | 12/12 đạt; không đổi kết quả đỏ của lượt net tổng |
| i18n | Khoá, Unicode, placeholders đạt |
| Server toàn bộ | 827 tổng: 823 đạt, 1 lỗi SO-9, 3 skip. SO-9 đòi owner script có Exit-Ops/Wait-Dong/Read-Host; không sửa script vận hành ngoài phạm vi |
| Phòng chung sức chứa/bản sao | Server `public room authority` đạt: 16 người cùng shard, người thứ 17 sang shard khác; lease, movement, mua hàng, xoá tài khoản. Net kiểm giải phóng bone texture đúng một lần đạt. Đây là kiểm authority/renderer, chưa thay nghiệm thu browser |
| Compose + browser bốn client | PASS lượt 5: mỗi máy thấy 3 peer ngoài phố; cùng `roomId`, mỗi snapshot phòng có 4 account khác nhau; tab nhóm có 4 catalog card trên cả 4 máy; client 1 drop/reconnect rồi reload vẫn online; cả 4 không lỗi JS |

Harness: `node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/gate_multi.sh`. Cổng harness 11360/11361/11364; HTTP regression 11362/11363. Compose project riêng `hp-gate-multi`, PostgreSQL 17, migration tới 200, uWS, Auth ES256 fixture trong TEMP, không dùng tài khoản production. Bốn client đầu thấy đủ ba peer ở mỗi máy. Lượt đầu lỗi do khảo sát tự mở che nút; giữ bằng chứng `gate-multi-evidence/attempt1/`, sửa harness đóng dialog trước thao tác. Các lượt 2–4 phơi bày fixture chọn cửa không hợp lệ (spawn bị dời, không có cửa CƠM thoả điều kiện, cửa RB đã bị world loại bỏ). Không suy ra lỗi gameplay từ fixture đó. Harness cuối lấy giao của cửa thực sự được dựng với `spawnPointFree`, trước khi tạo vị trí nhân vật quay lại; giữ các lượt lỗi riêng. Rerun có `GATE_MULTI_SKIP_DIAG=1` giữ kết quả diag đã đạt, không bỏ assertion.

Tóm tắt máy đọc được: [summary.json](gate-multi-evidence/summary.json). Log/JSON/ảnh cục bộ tại [gate-multi-evidence](gate-multi-evidence/) (không commit ảnh/log nặng). Không cộng rerun vào tổng để đổi đỏ thành xanh. Lượt net đầu thiếu loader được giữ ở `net.log`, kết quả có loader ở `net-registered.log`. Hai viewport điện thoại trong lượt bốn client không phải bằng chứng thiết bị/cảm ứng thật. Kiểm phòng gọi adapter game thật sau fixture vị trí quay lại, không phải hành trình đi bộ liên tục tới cửa; sức chứa 16/17 thuộc kiểm authority, không phải 17 trình duyệt.

## Chặn còn lại trong phạm vi

1. **Nhiệm vụ nhóm chưa chơi hoàn tất được trên production bootstrap.** `server/src/api/talents.js` đòi `authority.step/completion`, `inventory.reserve/consume`, `clubs.membership/award`; không có nơi provide `talentAdapters` trong cây production. `policy.canJoin` và picker ảnh D4 cho bước arts cũng chưa được nối. HTTP thật xác nhận `group_create` trả 503. Cần adapter nguồn thật và giao dịch giữ/tiêu nguyên liệu, kiểm bước/hoàn tất, ghi thưởng Hội; sau đó nghiệm thu bốn vai và receipt khi retry/reconnect. Không được bỏ guard hoặc biến nút bấm thành evidence hoàn tất.
2. **Chưa có nghiệm thu cuối ≥4 loại Trải nghiệm có người khác cùng chỗ.** Kiểm unit/HTTP sẵn có không thay cho bốn hành trình trình duyệt có thao tác chơi thật. Không tính bốn thẻ nhiệm vụ nhóm là bốn Trải nghiệm đã chơi.
3. **Mic SFU chưa được kiểm âm hai chiều.** Runtime chỉ có provider Cloudflare SFU hoặc `local-direct`; Compose này không có SFU tương thích cục bộ/credentials. `local-direct` không chứng minh yêu cầu ẩn IP hay mic Hội SFU. Trước mở thật: bật `HP_VOICE_ENABLED` với credentials server-side hợp lệ, kiểm hai thiết bị/hai mạng, PTT hai chiều bằng âm nghe thực + inbound RTP tăng, thả PTT/mute/block, thu hồi quyền Hội, rớt mạng/vào lại; xác nhận không lộ candidate host/srflx. Không in hoặc commit credentials.
4. Net D16 còn đỏ ngoài phạm vi sửa nhiều người; chuyển bằng chứng cho gói sở hữu giao thông. Không sửa assertion hay mã giao thông tại nhánh này.

## Dọn môi trường

Harness đóng browser trong `finally`, Compose `down --volumes --remove-orphans`, xoá scratch JWT/JWK/secret sau khi đóng DB, HTTP có trap. Kiểm cuối: 0 container/volume theo nhãn project, 0 listener 11360–11379, 0 process browser/server của harness, 0 thư mục scratch `hp-gate-multi-*`; `compose-result.json` ghi PASS và `cleaned=true`. Các tiến trình của công việc khác được giữ nguyên.
