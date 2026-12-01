# G3-VOICE — 26/10/2026

## Kết quả

Đã sửa nguyên nhân cấu hình khiến voice luôn tắt: production Compose và server config nay mặc định `HP_VOICE_ENABLED=true`, client tự yêu cầu quyền microphone khi nhận policy đủ điều kiện. Media vẫn đi qua Cloudflare Realtime SFU và TURN TLS/443; không có đường UDP trực tiếp hay fallback ghi âm. Khi chưa có credentials, provider giữ trạng thái unavailable an toàn và không phát ICE/SFU.

## Nguyên nhân gốc

G2 đã có `server/src/game/voice.js` gọi Cloudflare Realtime (`generate-ice-servers`, `sessions/new`, `tracks/new`, `renegotiate`, `tracks/close`) và client SFU tương ứng, nhưng Compose hard-code default `HP_VOICE_ENABLED=false`, credentials mặc định trỏ vào đường dẫn máy cá nhân, còn UI chỉ bật mic sau thao tác tay. Vì vậy OV3 chỉ chứng minh safe-off và group voice trả 503.

## Thay đổi

- Compose bật mặc định và khai báo `HP_VOICE_CREDENTIALS` tại `/run/secrets/hp_voice_realtime.json`.
- Server config cùng default production; `HP_VOICE_LOCAL_TEST` vẫn false trong Compose.
- Client lần đầu nhận policy enabled sẽ gọi `getUserMedia` (trình duyệt vẫn hỏi quyền), reset khi disconnect; mọi gate tuổi 16+, trust, block, DND, relay-only giữ nguyên.
- Không commit credentials/secret. Cloudflare Tunnel chỉ chở HTTP/WSS signaling; media dùng Realtime SFU + TURN TLS/443.

## Kiểm chứng

- `npm ci` server: PASS (43 packages, 0 vulnerabilities).
- `npm ci` tools/qa: PASS (3 packages, 0 vulnerabilities).
- `node --test test/voice.test.js test/voice_gateway.test.js`: **13/13 PASS**.
- `git diff --check`: PASS.
- Compose parse dừng tại biến bắt buộc `DB_PASSWORD`; không chạy stack vì không được phép tạo/điền secret.
- Live Cloudflare E2E chưa chạy: không có credentials/account trong môi trường. Chưa tuyên bố GO.

## Việc chủ dự án/Claude phải làm lúc mở

1. Tạo Cloudflare Realtime app và TURN key trong dashboard.
2. Mount JSON gồm `appId`, `appSecret`, `turnKeyId`, `turnKeyToken` vào `/run/secrets/hp_voice_realtime.json` (không đưa secret vào Git).
3. Kiểm tra TURN TLS/443 và SFU policy; Tunnel vẫn chỉ route game HTTP/WSS.
4. Chạy `node tools/qa/voice_cloudflare_e2e.mjs --live`, rồi kiểm 2–4 client qua hai mạng/chỉ TCP, PTT/mute/block/reconnect và tuổi 16–17 opt-in / 18+ default.
5. Nếu kiểm thất bại, giữ `HP_VOICE_ENABLED=false` runtime và không mở demo.

Compose/Chrome/servers không khởi động trong lượt này.
