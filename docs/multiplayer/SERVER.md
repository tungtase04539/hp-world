# Máy chủ multiplayer — ghi chú kỹ thuật (as built)

Tài liệu kỹ thuật của thư mục `server/` và `js/shared/`. Mỗi gói việc (S2 game, S3 chat/quản trị, S4 bot, S5 vận hành)
**thêm một mục riêng** ở cuối file này. Kế hoạch: `KE_HOACH.md` (thắng khi khác `ARCH.md`). Hợp đồng module:
`server/CONTRACT.md`. Hướng dẫn cho chủ dự án (không thuật ngữ): `VAN_HANH.md` (S5).
**Đọc §6 trước** (tích hợp 15/10/2026): kiến trúc cuối, bảng giao thức, các mối nối giữa gói, số đo đủ 7 kịch bản bot
so với mục tiêu, việc còn mở. §1–§5 là ghi chép của từng gói lúc làm (mô tả "stub"/số test ở §1 là trạng thái nền móng).

## 1. Nền móng (Foundation, 14/10/2026)

### 1.1 Kiến trúc đã dựng

```
trình duyệt / bot ──HTTP + WS──► cổng game 9100 (public qua Cloudflare Tunnel)
                                  ├─ http/router.js  (/healthz, /v1/*  — CORS allow-list, kiểm Origin, giới hạn body 16 KB)
                                  └─ WS /play (gateway, S2) · WS /probe (netprobe, S5)
chủ dự án (chính máy) ──HTTP──► cổng admin 9101 (chỉ 127.0.0.1): /healthz, /metrics, /admin, /admin/api/* (Bearer ADMIN_TOKEN)

main.js: config → log → metrics → DB (pg | PGlite) → migrate → 2 transport (uWS | ws) → register(app) × 17 module
         → listen → bus 'start'
```

- **Một tiến trình Node 24** (giai đoạn A của ARCH §3.3). Mọi thứ phụ thuộc giao diện nhỏ (`Transport`, `db.query`,
  `app.bus`) để sau tách luồng/máy mà không viết lại module tính năng.
- **Transport** (`server/src/net/transport.js`): uWebSockets.js (tag GitHub `v20.71.0`, tarball ghim trong
  `package-lock.json` kèm sha512) hoặc `ws` 8.22 + `node:http`, **tự lùi về `ws`** khi uWS không nạp được. Cùng một
  giao diện cho HTTP lẫn WS: `conn.send()` trả 1/0/2, `cork`, `bufferedAmount`, `close`, `terminate`. Tắt
  permessage-deflate (payload đã bit-pack), tin client ≤ 512 B, idle 20 s (ping tự động), maxBackpressure 64 KB
  (vượt → đóng socket ngay, cả hai backend).
- **uWS ESM wrapper hỏng ở v20.71.0** (`ESM_wrapper.mjs` import `./index.js` không tồn tại) → nạp bằng `createRequire`.
- **DB** (`server/src/db/db.js`): `pg` Pool khi có `DB_URL`, ngược lại **PGlite** (Postgres 17 chạy trong tiến trình,
  WASM) — test chạy trên Windows không cần Docker. Chuẩn hoá kiểu: int8 → number, bytea → Uint8Array, timestamptz →
  Date. Migration tiến một chiều, mỗi file một transaction + advisory lock, checksum sha256 (bỏ qua khác biệt CRLF).
  Dải số: 001–009 nền móng, 010–019 S2, 020–029 S3, 030–039 S5.
- **Bí mật**: lần chạy đầu `npm start` sinh `server/.env` (gitignore) — khoá Ed25519 (PKCS#8 DER base64) cho JWT
  EdDSA, khoá HMAC vé 32 B, ADMIN_TOKEN 32 B, mật khẩu DB. `NODE_ENV=production` thiếu bí mật → từ chối khởi động.
  Log tự che mọi khoá dạng token/ticket/password/secret.
- **Metrics** tự viết (không thêm dependency): counter/gauge/histogram + cửa sổ 2.048 mẫu cho p50/p99 (thang suy giảm
  và trang quản trị đọc), CPU %, RSS, heap, event-loop delay p50/p99/max. Prometheus text ở `/metrics` cổng admin.
- **Phụ thuộc runtime** đúng SPEC: `uWebSockets.js`, `ws`, `pg`, `jose`; dev: `@electric-sql/pglite`. Không thêm gì
  khác (logger/metrics/router/.env đều tự viết vài chục dòng thay cho pino/prom-client/dotenv).

### 1.2 Mã dùng chung `js/shared/` (client + server + bot, ESM thuần, không three, không DOM)

| File | Nội dung |
|---|---|
| `constants.js` | tốc độ đi 3 / chạy 7 / xe máy 16 / xích lô 4,2 / thuyền 10 m/s, nhảy 6,5, trọng lực 26, PLAY_RADIUS 1588, tick 20 Hz / snapshot 10 Hz, AOI, thang suy giảm, kiểm di chuyển, chat, giới hạn tần suất, mạng |
| `protocol.js` | PROTO_VERSION = 1, opcode ARCH §6.4, mã SYSTEM/CORRECT/EVENT/CHAT/REPORT/CLOSE, mã lỗi API |
| `quant.js` | lượng tử hoá ARCH §6.3 (x/z 5 cm u16, y 0,25 m, yaw 1,41°, tốc độ 0,125 m/s, vận tốc i8) |
| `codec.js` | **file duy nhất** đọc/ghi định dạng dây; bố cục từng byte ghi ở đầu file |
| `grid.js` | lưới ô 128 m 25×25, 3×3 lân cận, hysteresis 8 m |
| `clock.js` | `ClockSync` (8 mẫu RTT thấp nhất, trung vị, nắn ≤ 0,5 %), `dayTAt` ngày/đêm chung |
| `spawns.js` | 8 điểm xuất hiện trên vỉa hè phố thật (sinh bởi `server/scripts/gen_spawns.mjs`) |
| `textfilter.js` | API cuối của bộ lọc (S3 thay phần ruột) |

**Chống trôi hằng số**: `server/test/shared_constants_drift.test.js` đọc văn bản `js/main.js` (WALK/RUN/GRAV/JUMP,
PLAY_RADIUS), `js/vehicles.js` (speed/accel từng loại xe), `js/world.js` (BUILD_RADIUS), `js/daynight.js` (DAY_LENGTH)
và báo đỏ khi lệch `constants.js`.

**Điểm xuất hiện** (kiểm lại mỗi lần chạy test với dữ liệu hiện hành, cả biên jitter ±2,5 m): trên đất
(`isWater` false, không có nước trong 3 m, cao độ ≈ LAND_H), trong đĩa chơi (≤ 1568 m), trong hành lang lòng+vỉa của
một way ROADS_DT không phải cầu nâng, cách cầu ≥ 20 m, cách mọi footprint nhà thật (`js/buildings_real.js`) ≥ 1 m.
Cách nhau tối thiểu 330 m: Quảng trường Nhà hát lớn, Bưu điện thành phố, Hồ Tam Bạc, Chợ Sắt, Ga Hải Phòng,
phố Lạch Tray, Chùa Hàng, Nhà thờ lớn. Dữ liệu thành phố đổi làm test đỏ → chạy lại `node server/scripts/gen_spawns.mjs`.

### 1.3 Giao thức — kích thước đo được (byte, kể cả opcode)

| Tin | B | Tin | B |
|---|---|---|---|
| C2S HELLO (vé 43 ký tự) | 52 | S2C WELCOME | 53 |
| C2S HELLO resume | 25 | S2C SNAPSHOT rỗng | 17 |
| C2S STATE | 17 | S2C SNAPSHOT 19 bản ghi (TB 1k CCU) | 188 |
| C2S ACTION | 12 | S2C SNAPSHOT 40 bản ghi | 377 |
| C2S CHAT (40 ký tự Việt) | 56 | S2C SNAPSHOT 96 bản ghi (trần) | **881** (< 1.100) |
| C2S PING | 5 | S2C SNAPSHOT keyframe 96 ENTER | 1.841 (⚠ S2 phải rải ENTER qua nhiều snapshot) |
| C2S REPORT | 8 | S2C NAMES 1 người | 23 |
| S2C PONG | 13 | S2C STATS đủ + tiền | 15 |
| S2C CORRECT | 9 | S2C CHAT (40 ký tự) | 62 |
| S2C SYSTEM | 6 | S2C WORLD 4 mục thời tiết | 108 |

Băng thông xuống ở 10 Hz kèm ~68 B overhead WS+TLS+TCP/IP mỗi tin: 19 người ≈ 2,5 KB/s, 40 ≈ 4,3 KB/s, 96 ≈ 9,3 KB/s
(khớp ARCH §6.5, bản ghi P1 tuyệt đối 9 B; P2 delta để dành cờ `SNAP_FLAG.DELTA_P2`, proto 1 từ chối).

Bộ giải mã **không bao giờ ném lỗi**: trả `DECODE_ERR.*` cho rỗng / opcode lạ / cụt / thừa byte / quá cỡ / giá trị
ngoài miền / UTF-8 hỏng. Test: mọi cách cắt cụt mọi tin hợp lệ, 200.000 buffer ngẫu nhiên + 100.000 tin hợp lệ bị đột
biến, 100.000 STATE ngẫu nhiên khứ hồi trong sai số lượng tử. `decodeC2S(bytes, pool)` dùng lại 1 object mỗi opcode →
0 cấp phát cho STATE/PING trên đường nóng.

### 1.4 Số đo nền (máy chủ dự án, Windows 11, Node 24.15, 14/10/2026)

PING→PONG qua tiến trình máy chủ thật, loopback, 2.000 mẫu tuần tự (sau 100 mẫu khởi động),
`node server/scripts/measure.mjs`:

| Transport | p50 | p95 | p99 | max |
|---|---|---|---|---|
| uWS | 0,030 ms | 0,131 ms | 0,239 ms | 0,77 ms |
| ws | 0,032 ms | 0,119 ms | 0,276 ms | 0,62 ms |

(Một kết nối không tải — chỉ là sàn; số dưới tải do S4 đo bằng bot.)

### 1.5 uWS trên Linux / Docker (cho S5)

- Gói `uWebSockets.js@v20.71.0` kèm sẵn nhị phân win32/linux/darwin × Node ABI 127/137/147 (Node 22/24/26).
- **Bản linux x64 cần GLIBC ≥ 2.38.** `node:24-bookworm-slim` (Debian 12, glibc 2.36) **không nạp được** → máy chủ tự
  lùi về `ws` (đã kiểm: test chạy xanh với `ws`, test uWS tự bỏ qua). **Dùng `node:24-trixie-slim`** (Debian 13, glibc
  2.41): đã kiểm trong container — uWS nạp được, `boot.test.js` + `core.test.js` xanh cả uWS lẫn ws.
- Cài trong Docker: `npm ci` tải tarball tag từ GitHub qua HTTPS (không cần git/ssh), kiểm sha512 trong lockfile.
- Alpine (musl) không được uWS hỗ trợ.

### 1.6 Chạy

```
cd server
npm ci                       # lần đầu
npm start                    # lần đầu tự tạo server/.env; PGlite lưu ở server/data/pglite
                             #   GAME_PORT/ADMIN_PORT/PGLITE_DIR=memory/TRANSPORT=ws ... để đổi
npm test                     # node --test, Windows, không Docker (PGlite trong RAM) — 39 test
PG_TEST_PORT=55432 PG_TEST_PROJECT=<dự án-compose-của-bạn> npm run test:pg   # Postgres 17 trong Docker, tự dọn
node scripts/measure.mjs --port 9100   # kích thước codec + RTT PING cả 2 transport
node scripts/gen_spawns.mjs            # sinh lại điểm xuất hiện
```

Kiểm nhanh: `curl http://127.0.0.1:9100/healthz` → `{"ok":true,"transport":"uws","db":"ok",...}`;
`curl http://127.0.0.1:9101/metrics`; `curl -H "Authorization: Bearer <ADMIN_TOKEN>" http://127.0.0.1:9101/admin/api/status`.

### 1.7 Tóm tắt hợp đồng (chi tiết: `server/CONTRACT.md`)

- `main.js` import **danh sách cố định** 17 module; mỗi module `export function register(app)`. WP chỉ sửa file của mình.
- `app`: `config, log, metrics, db, http` (router cổng game), `admin` (router cổng admin, `{auth:'admin'}`),
  `ws.route/guard`, `bus` (on/once/off/emit), `timers` (after/every/loop cố định nhịp), `provide/get/has/replace`
  dịch vụ, `onStop`, `nowMs`, `health`, `paths`, `ports`.
- Dịch vụ có chữ ký cuối: `alerts` (S3), `chat` (S3: `handle/report/isMuted/nicknameCheck/blocks`), `worldclock`, `sim`.
- Stub hiện có: `/play` trả PONG cho PING và SYSTEM NOT_IMPLEMENTED cho HELLO; `/probe` chỉ PING; `/v1/auth/*`,
  `/v1/join`, `/v1/netprobe` trả 501; `/admin` trang tạm; vòng sim 20 Hz rỗng (đo `hp_sim_tick_ms`).

### 1.8 Lưu ý cho các gói sau

- **Keyframe đầy đủ 96 người = 1.841 B** > ngân sách 1.100 B: S2 nên giới hạn ENTER mỗi snapshot (vd ≤ 32 ENTER =
  625 B + UPDATE còn lại) và gửi NAMES riêng.
- `message(conn, bytes)` của uWS: `bytes` chỉ hợp lệ trong callback — `decodeC2S` đã sao chép chuỗi/token.
- `.gitignore`: `server/data/*` bị bỏ qua **trừ** `server/data/filter/` (danh sách từ lọc chat của S3 cần commit).
- `TRUST_PROXY=cloudflare` chỉ bật khi cổng game không tới được trừ qua tunnel (compose publish 127.0.0.1).
- `deploy-pages.yml` dựng commit có cây = HEAD trừ `server/` rồi đẩy lên `gh-pages` (`js/shared/` vẫn lên Pages vì
  client cần).

## 2. S2 CORE — máy chủ game (tài khoản, phiên, mô phỏng, AOI, kiểm di chuyển) — 15/10/2026

### 2.1 Module (`server/src/game/*`, `server/src/api/{auth,join}.js`, `js/shared/move.js`)

| File | Việc | Dịch vụ (`app.get`) |
|---|---|---|
| `game/world.js` | bảng thực thể (1 Entity / người chơi), lưới ô 128 m, cấp `netId` (u16, tái dùng an toàn nhờ `gen`), lượng tử hoá 1 lần mỗi STATE được nhận | — (qua `sessions.world`) |
| `game/session.js` | Session + quản lý phiên: 1 phiên/tài khoản, "limbo" 60 s (avatar ở lại, cờ AWAY), pha snapshot so le, hàng ghi DB, giờ chơi | `sessions` |
| `game/gateway.js` | WS `/play`: HELLO→WELCOME(+WORLD)→READY, resume, STATE/ACTION/CHAT/REPORT/PING, token bucket, giới hạn IP | `gateway` (handlers cho bench/test) |
| `game/sim.js` | vòng 20 Hz: snapshot 10 Hz/khách (2 pha), bỏ snapshot khi nghẽn (> 16 KB) → keyframe, NAMES, thang suy giảm, flush 30 s | `sim` |
| `game/aoi.js` + `encoder.js` | chọn ai thấy ai (trần 96, ENTER ≤ 24/snapshot, ngân sách 1.100 B, bộ tích luỹ ưu tiên, tầng xa) → `SnapshotBuilder` | — |
| `game/validate.js` | điểm vi phạm → CORRECT/kick, giữ chỗ xe dùng chung | `validate` |
| `game/degrade.js` | thang L0–L4 theo p99 thời gian tick (cửa sổ 100 tick) | (trong `sim`) |
| `game/queue.js` | trần CCU (`CAPACITY`, mặc định 1.200) + hàng chờ có vị trí/ETA; vé giữ chỗ 60 s; L4 ngừng nhận | `queue` |
| `game/tickets.js` | vé vào (HMAC-SHA256, 60 s, dùng 1 lần) | `tickets` (đăng ký trong `api/join.js`) |
| `game/resume.js` | token resume 16 B (ngẫu nhiên, 1 lần, đổi mỗi WELCOME) + backoff 1-2-4-8 s | `resume` |
| `game/ratelimit.js` | token bucket, giới hạn theo khoá có bộ nhớ chặn trên, nhóm IPv6 /64, miễn trừ loopback/IP riêng | `ratelimit` |
| `game/persist.js`, `spawn.js`, `worldclock.js` | ghi nhân vật + `playtime_daily`; chỗ xuất hiện (vị trí đã lưu nếu còn hợp lệ, không thì điểm ít người nhất); ngày/đêm chung + WORLD | `worldclock` |
| `game/bench.mjs` | đo trong tiến trình (không socket) — xem 2.8 | — |
| `api/auth.js` | `/v1/auth/guest`, `/refresh`, `/recover`; JWT EdDSA; mã mời; mã khôi phục | `auth` |
| `api/join.js` | `/v1/join` → vé hoặc hàng chờ | — |
| `js/shared/move.js` | luật di chuyển THUẦN dùng chung (server, bot, sau này client): đất/nước/cầu/bến, `MoveCheck` | — |
| `db/migrations/010_game_auth.sql` | chỉ mục (refresh_tokens.expires_at, invites.batch, playtime_daily.day) | — |

### 2.2 HTTP API (JSON, lỗi = `{error: code, ...}`)

| Đường | Vào | Ra (200) | Lỗi |
|---|---|---|---|
| `POST /v1/auth/guest` | `{nickname, deviceId, inviteCode, appearance?, ageBand}` (`deviceId` 8–64 ký tự `[A-Za-z0-9_-]`, `appearance` 16 hex; **Đợt 0: `ageBand` bắt buộc**) | `{accessToken, accessExpiresIn: 900, refreshToken, refreshExpiresAt, recoveryCode, account}` | 400 `bad_request` / `device_invalid` / `nickname_invalid {reason}` / `age_band_required` / `bad_age_band`; 403 `invite_required` / `invite_invalid` / `age_blocked`; 409 `nickname_taken`; 429 |
| `POST /v1/auth/refresh` | `{refreshToken}` | như trên trừ `recoveryCode` | 401 `unauthorized` / `refresh_reused`; 403 `banned`; 409 `refresh_race`; 429 |
| `POST /v1/auth/recover` | `{code, deviceId}` | như refresh | 401 `recovery_invalid`; 403 `banned`; 429 |
| `POST /v1/join` | `{accessToken, proto, tier, worldVersion?}` | `{wsUrl, ticket, ticketExpiresIn: 60, spawnHint{x,z,yaw,id}, proto, serverTime}` **hoặc** `{queue: {position, etaS, retryAfterS}}` | 409 `proto_mismatch {serverProto}`; 401 (kể cả tài khoản đã xoá); 403 `banned` / `age_blocked` / `playtime_over {retryAfterS, resetAt}`; 429 |

`account = {id, kind, nickname, discriminator, displayName, ageBand}` (`ageBand` = chuỗi hoặc `null` = chưa khai), `displayName = "Nick#1234"` (4 số, duy nhất theo
`lower(nickname)`). Tên kiểm bằng `chat.nicknameCheck` (S3: textfilter + thương hiệu + tên dành riêng + dài 3–16).

- **Access JWT**: EdDSA (Ed25519, `JWT_PRIVATE_KEY`), header `kid = JWT_KID`, `iss hp-world`, `aud hp-world-play`,
  `sub` = id tài khoản, `dn` = tên hiển thị, `k` = loại, 15 phút. Khoá công khai: `app.get('auth').publicJwk()`.
- **Refresh**: 256 bit ngẫu nhiên, DB chỉ giữ sha256, **xoay vòng mỗi lần dùng** (`rotated_from`), 180 ngày. Dùng lại
  token đã xoay: trong 30 s = gửi trùng (`409 refresh_race`, không thu hồi gì); sau 30 s = dấu hiệu bị lộ → thu hồi MỌI
  refresh token của tài khoản (`401 refresh_reused`). Token bị thu hồi (không có token con) → 401. Token hết hạn > 7 ngày
  được dọn mỗi giờ; từ 19/10/2026 (§9.11) job `refresh_purge` (`purgeRefreshTokens`, giờ DB) dọn cả hàng `revoked_at` quá
  `AUTH.REUSE_RETENTION_DAYS` 14 ngày (dùng lại token xoay < 14 ngày vẫn `refresh_reused`), migration 012 thêm chỉ mục `rotated_from`.
- **Mã khôi phục**: 12 ký tự bảng chữ không nhầm `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (không I L O 0 1), hiện **một lần**
  dạng `XXXX-XXXX-XXXX`, lưu sha256 của mã đã chuẩn hoá (`accounts.recovery_hash`); gõ thường/hoa/có cách đều được; vẫn
  dùng được về sau (là chìa khoá tài khoản trên máy mới).
- **Mã mời**: 10 ký tự cùng bảng chữ, dạng `XXXXX-XXXXX`; `invites.code_hash = sha256(normalizeCode(code))`,
  `normalizeCode` = NFKC → CHỮ HOA → bỏ mọi ký tự ngoài A-Z0-9. Mỗi lần dùng giảm `uses_left` NGUYÊN TỬ trong cùng giao
  dịch tạo tài khoản. Trang quản trị (S3) tạo lô bằng `createInviteBatch(db, {count, uses, expiresAt, batch, note,
  createdBy})` (export từ `api/auth.js`; cũng là `app.get('auth').createInviteBatch(opts)`) → trả mã THƯỜNG để hiện 1 lần.
- **Google (GĐ2)**: chưa có route; `linkIdentity(db, accountId, 'google', sub, email)` là điểm mở rộng "liên kết, không
  gộp" (trả `{ok: false, conflictAccountId}` khi `sub` đã thuộc tài khoản khác).
- **Vé**: `"v1." + b64url(accountId 16 B | exp u32 | nonce 8 B | tier u8) + "." + b64url(HMAC-SHA256[0..16])`, 62 ký tự,
  gửi trong HELLO (không bao giờ trong URL). Vé giữ 1 chỗ trong trần CCU tới khi dùng/hết hạn. Tài khoản đang có phiên
  (kể cả limbo) luôn được vé (kết nối mới thay kết nối cũ).

### 2.3 Vòng đời WebSocket `/play`

```
open ─(≤ 10 s; PING được trả lời, tối đa 3.000 PING trước HELLO)─► HELLO{ticket}
  ├ proto ≠ 1                   → SYSTEM RELOAD(arg = 1) + close 4004
  ├ vé sai / hết hạn / đã dùng   → SYSTEM AUTH_FAILED(BAD_TICKET 1 | EXPIRED 2 | REUSED 3) + close 4001
  ├ tài khoản bị cấm             → SYSTEM BANNED(0xFFFFFFFF) + close 4003
  ├ đã có phiên cùng tài khoản   → socket cũ: SYSTEM DUPLICATE_SESSION + close 4002; giữ netId + vị trí
  └ WELCOME{netId, serverTime, 20, 10, dayEpoch, 1440, resumeToken, weather, spawn} + WORLD{lịch thời tiết}
READY ─► avatar vào thế giới; snapshot đầu = KEYFRAME (ENTER rải ≤ 24/snapshot); NAMES cho người mới thấy
mất kết nối ─► limbo 60 s: avatar ở lại với cờ AWAY (người khác thấy "vắng mặt"); nhân vật được ghi DB ngay
HELLO{flags = RESUME, resumeToken} trong 60 s ─► WELCOME (token mới) + SYSTEM RESUMED(netId) + KEYFRAME ngay (không cần READY)
                        token sai / đã dùng / hết hạn → SYSTEM AUTH_FAILED(BAD_RESUME 4) + close 4001
quá 60 s ─► LEAVE cho người xem, netId được nhả, bus `player:leave`
```

- Chưa READY sau 180 s → close 4007. Tắt máy chủ → SYSTEM BACKOFF(1–2 s ngẫu nhiên) rồi close 1001.
- **ACTION** → `EVENT ACTION_RESULT [reqId, code]`; `code` 0 OK, 1 UNSUPPORTED, 2 BUSY (xe đã có người), 3 INVALID,
  4 DENIED (`ACTION_RESULT` export từ `game/gateway.js`). Đã làm: MOUNT/DISMOUNT (giữ chỗ xe dùng chung theo `target` =
  vehicleRef ≠ 0), CALL_MOTO, EMOTE, BLOCK_PLAYER/UNBLOCK_PLAYER (`target` = netId; gọi `chat.block(session, accountId)` /
  `chat.unblock` nếu S3 có, không thì danh sách chặn trong RAM của phiên). Loại khác → UNSUPPORTED. **Đợt 0:** `GIVE` (13)
  không còn UNSUPPORTED — `TRADE_P2P=false` (mặc định) → DENIED, bật → UNSUPPORTED (chưa cài; §10.4).
- **CHAT** → `chat.handle(session, channel, text)` (S3) → ok: SAY tới mọi người **active trong 40 m** (kể cả người gửi
  để biết `msgRef`), bỏ người nhận đã chặn người gửi (`chat.blocks(recipientAccountId)`); `shadow` → chỉ người gửi;
  không ok → `EVENT CHAT_REJECTED [code, retryAfterMs]`. Bus `chat:message {session, channel, text, shadow, flagged,
  msgRef, x, z, recipients, at}` (S3 dùng `msgRef` làm `chatRef` cho báo cáo). Chặn cứng ở gateway: 2 tin/s, burst 6.
  Dòng vượt bucket vẫn trả `CHAT_REJECTED RATE`, không phát chat. `chat.maySelfHarm` sàng lọc trước bằng tokenizer chung
  và chuỗi stem của danh sách tự hại hiện hành; chỉ ứng viên mới lấy token ở bucket hỗ trợ theo phiên (burst 2, thêm
  1 token/5 s). `chat.handleRateLimited` lọc đầy đủ một lần trên tối đa `CHAT.MAX_CHARS` code point đã chuẩn hoá:
  tự hại → `SUPPORT_LINE` + đường báo cáo sẵn có. Sàng lọc không gọi bộ dò địa chỉ, matcher đệ quy hay regex wildcard;
  chấp nhận dư để không bỏ sót support. Cooldown báo cáo vẫn áp dụng; hết bucket thì không lọc đầy đủ thêm.
  Bucket đi cùng phiên qua resume/takeover. Dòng thường không tiêu token hỗ trợ (J2F).
- **REPORT** → `chat.report(session, targetAccountId, reason, chatRef)` → `EVENT REPORT_RESULT [code]`; netId đã rời
  vẫn tra được tài khoản trong 10 phút; tự báo mình → SELF; netId lạ → UNKNOWN_TARGET.
- Bus `sanction {accountId, kind, until}` (S3): `kick` / `ban` → đóng phiên (ban: SYSTEM BANNED(giây còn lại) + 4003),
  `mute` → SYSTEM MUTED(giây). Thang suy giảm đổi mức → SYSTEM DEGRADE(mức) cho mọi người + bus `degrade`.

### 2.4 Kiểm di chuyển ("client đi trước, server kiểm" — `js/shared/move.js` + `game/validate.js`)

- **Cửa sổ trượt 1 s theo ĐỒNG HỒ CLIENT** (đồng hồ này được kiểm bằng ngân sách thời gian bên dưới): quãng đường thẳng
  từ mẫu cũ nhất trong 1 s ≤ `1,2 × Σ vmax(chế độ hai đầu đoạn) × Δt + 1 m` (+ 9 m nếu cửa sổ có lên/xuống xe: chỗ xuống
  xe được tìm tới 8 m). Nhờ dùng đồng hồ client, jitter và gói dồn sau khi rớt sóng **không** bị coi là chạy nhanh.
- **Dịch chuyển** (cờ cứng, CORRECT ngay): một bước > max(12 m, 3 × giới hạn của chính bước đó).
- **[Đã thay ở vòng sửa 1 — xem §7.1: không còn 5 s học tự do; xô tha thứ 2 s; thời gian hiệu dụng; trần trễ 2,5 s; RESUME
  giữ bộ kiểm]** **Ngân sách thời gian** (−100 / +200 ms): `o = giờ server nhận − giờ client` (u16 được mở gói; khoảng trống > 30 s
  mở theo thời gian thật). 5 s đầu học độ trễ tối thiểu; sau đó mốc `base` chỉ được hạ theo trôi đồng hồ ≤ 2 ms/s;
  client "đi trước" mốc > 100 ms = vi phạm TIME (mốc hạ xuống 100 ms dưới mẫu đó). Trễ (lag) không bị phạt, nhưng trễ
  > 200 ms LIÊN TỤC 10 s thì mốc được nâng (mất phần tín dụng thừa) → không "tích thời gian" quá ~10 s để lao đi.
- **Đĩa chơi**: ngoài `PLAY_RADIUS + 2 m` = vi phạm; ngoài + 50 m = cờ cứng.
- **Mặt nền**: chế độ trên cạn mà ở trên nước (`isWater` của `js/terrain.js`) chỉ hợp lệ khi trên mặt cầu (mặt cầu địa
  hình `groundHeight`, hành lang `BRIDGE_WAYS` (nửa bề rộng + 3 m), way `ELEVATED_RI`), trên bến Bến Bính (tính lại đúng
  như `world.js buildPier`), hoặc trong 1,5 m của đất (mép kè). Thuyền phải ở nước hoặc trong 8 m của nước.
- **Xe**: xe máy cá nhân (`vehicleRef 0`) đi mọi nơi trên cạn; xích lô / thuyền / xe máy dùng chung (`vehicleRef ≠ 0`)
  cần giữ chỗ (ACTION MOUNT, hoặc tự giữ ở STATE đầu nếu xe trống; người thứ hai → MODE); ngồi sau (PILLION) cần một
  người đang lái trong 4 m. Chuyển về chế độ đi bộ thì tự nhả xe.
- **Điểm**: +1 mỗi STATE vi phạm, +5 cờ cứng, −1/s; > 5 → CORRECT (về vị trí được nhận cuối, `corrEpoch + 1`), > 20 →
  kick (`KICK_REASON.CHEAT`). STATE mang `corrEpoch` cũ bị bỏ qua; client không áp CORRECT → gửi lại mỗi 3 s, quá 5 lần
  → kick. STATE vi phạm không được nhận (người khác vẫn thấy vị trí hợp lệ cuối).
- **Chưa kiểm** (v1): xuyên tường (cần collider export — ARCH §12.4), gia tốc. Độ cao y: **kẹp** từ vòng sửa 1 (§7.3).
- **Đánh đổi đã đo** (`test/core_move.test.js`): trung thực → 0 CORRECT với jitter 0–300 ms, rớt sóng 1–3 s mỗi 8 s,
  bufferbloat 800 ms, 2 Hz khi đứng, đổi chế độ + lên/xuống xe, tab ẩn 70 s, đồng hồ lệch 0,1 %. Bufferbloat ≥ 1,5 s kéo
  dài > 10 s rồi xả trong 1 s có thể tốn **1** CORRECT (giá của trần +200 ms). Hack tốc độ ×1,5 bị CORRECT < 2,5 s;
  đồng hồ client nhanh ×2 < 8 s, ×1,5 < 12 s, ×1,25 < 45 s (lợi 25 % tốc độ trong khoảng đó).

### 2.5 AOI, snapshot, thang suy giảm

- Ứng viên (vòng sửa 1, §7.3: mọi ô giao hình vuông ±(bán kính + 8 m) quanh vị trí thật — trước là 3×3 ô): bán kính 160 m (≤ 120 m: 10 Hz; 120–160 m: tầng xa 5 Hz);
  người đang thấy chỉ rời khi > bán kính + 8 m. Tối đa **96** người thấy cùng lúc: điểm = d² / trọng số² (trọng số 2 cho
  người đang lái xe), người đang thấy được nhân 0,72 (chống đổi qua lại); ngưỡng = phần tử thứ 96 (quickselect, không
  sort cả danh sách). ENTER ≤ 24/snapshot (keyframe 96 người rải qua 4 snapshot ≈ 0,4 s). Chỉ gửi UPDATE cho người **có
  thay đổi** kể từ lần gửi trước (người đứng yên tốn 0 byte); vượt ngân sách 1.100 B / 96 bản ghi → bộ tích luỹ ưu tiên
  `+= w/(d+10)` mỗi snapshot, gửi điểm cao trước, reset khi gửi.
- NAMES: mỗi người 1 lần mỗi phiên của người xem (nhớ theo `netId` + `gen`; netId được tái dùng → gửi lại).
- `bufferedAmount > 16 KB` → bỏ snapshot (vòng sửa 1, §7.2: KHÔNG còn ép keyframe; delta kế tiếp vẫn đúng).
- Thang (vòng sửa 1, §7.4: quyết theo max(p90 tick, p90 trễ bắt đầu tick − 16 ms)): L1 (p99 tick > 25 ms) tầng xa 2,5 Hz · L2 (> 35) bán kính 80 m · L3 (> 45) snapshot "mỏng" xen kẽ (bản thân +
  16 người gần nhất) · L4 (> 50) ngừng nhận phiên mới (hàng chờ). Lên 1 mức sau 2 s liên tục, xuống sau 10 s dưới 70 %
  ngưỡng. Metric `hp_degrade_level`, `hp_degrade_changes_total`; gửi cảnh báo (S3) khi lên ≥ L2.

### 2.6 Lưu trữ

- Nhân vật (`pos_x/z/y`, `yaw`, `cell`, `version + 1`) ghi khi **bẩn** mỗi 30 s bằng MỘT câu lệnh (`jsonb_to_recordset`),
  ngay khi rớt kết nối, khi phiên kết thúc và khi tắt máy chủ.
- Giờ chơi: cộng mỗi giây khi phiên active; mỗi lần ghi cộng phần nguyên vào `accounts.play_seconds` và
  `playtime_daily(account_id, day)`, `day` = ngày giờ Việt Nam (UTC+7). `session.playSeconds` (chat slow mode) = tổng
  đời + phiên hiện tại.

### 2.7 Giới hạn tần suất (`game/ratelimit.js LIMITS`, `session.js`, `gateway.js GW`)

| Đối tượng | Giới hạn |
|---|---|
| Mỗi phiên | STATE 25/s · ACTION 5/s · CHAT 2/s burst 6 (chính sách thật ở S3) · PING 2/s burst 4 · REPORT 1/10 s; > 500 tin bị bỏ trong 10 s → SYSTEM BACKOFF + close 4006; 10 tin hỏng → 1008 |
| Tài khoản / thiết bị | guest 5/giờ/thiết bị · recover 5/giờ/thiết bị (300/giờ toàn máy chủ: chỉ CẢNH BÁO từ vòng sửa 1) · join 0,5/s burst 10 (**1 chỗ giữ/tài khoản**) · HELLO **và RESUME** 1/s burst 10 · refresh 1/s mỗi token + **`refreshAccount` 1/30 s burst 5 mỗi tài khoản** (sau mọi nhánh từ chối, trước khi xoay — 429 không che `refresh_reused`) |
| IP (lỏng vì CGNAT) | guest 30/giờ (/48) · recover 20/giờ (/48) · refresh 10/s · join 50/s · kết nối WS mới 20/s burst 300 · socket chưa HELLO ≤ 64/IP (/48 với IPv6), ≤ 5.000 toàn máy; tin đầu không phải PING/HELLO → đóng 1008 ngay |
| Miễn trừ theo IP | loopback, 10/8, 172.16/12, 192.168/16, fc00::/7, fe80::/10 (bot cùng máy, đường Docker host); người thật qua tunnel có IP công khai từ `CF-Connecting-IP` |

### 2.8 Số đo (máy chủ dự án, Windows 11, Node 24.15, 15/10/2026)

`node src/game/bench.mjs --n N --hotspot K --dur 30` (chạy dưới `tools/qa/gpulock.mjs`): N phiên đi qua **đường mã thật**
(HELLO có vé → WELCOME → READY → STATE 15 Hz khi đi / 2 Hz khi đứng → kiểm → AOI → mã hoá snapshot) với kết nối giả chỉ
đếm byte; vòng 20 Hz chạy thật; bot trung thực 35 % đi bộ, 25 % chạy, 20 % xe máy, 20 % đứng, quanh 8 điểm xuất hiện.

| Kịch bản | tick p50 | tick p99 | tick max | snapshot p50 / p95 / max (B) | byte/s/khách (payload) | CORRECT | RSS |
|---|---|---|---|---|---|---|---|
| 1.000 phiên | 3,4 ms | 5,9 ms | 12,1 ms | 170 / 386 / 815 | 2.145 | 0 | 486 MB |
| 1.000, trong đó 300 dồn trong 30 m (Nhà hát) | 5,6 ms | 8,7 ms | 13,5 ms | 179 / 914 / 1.100 | 3.965 | 0 | 498 MB |
| 2.000 phiên | 10,0 ms | 15,8 ms | 23,6 ms | 323 / 692 / 1.058 | 3.915 | 0 | 548 MB |

Cả 3 đều ở L0 (không cần giảm tải). Byte/s chưa gồm ~68 B overhead WS+TLS+TCP mỗi tin (× 10/s ≈ + 0,7 KB/s): điểm nóng
≈ 4,6 KB/s/khách < 12 KB/s. RSS phần lớn là PGlite (WASM) + `mapdata.js`. Chưa gồm socket thật / TLS — S4 đo bằng bot
qua mạng. (Trước khi tối ưu AOI — sort toàn bộ ứng viên mỗi snapshot — điểm nóng là 16 ms p50.)

### 2.9 Test

- `npm test`: `core_move` (11: trung thực / gian lận / mặt nền / điểm), `core_aoi` (6: trần, ưu tiên, rời/vào lại,
  tầng xa, mức suy giảm, "gương" client qua 2.000 snapshot ngẫu nhiên), `core_auth` (5), `core_session` (7: WS thật end
  to end). Toàn bộ `npm test`: 68 xanh + 1 bỏ qua (pg_boot cần Docker).
- `node test/core_pg.mjs`: chạy `core_auth` + `core_session` trên Docker Postgres 17 (project `hpmp-core`, cổng 55433, tự
  dọn) — 12/12 xanh.
- `boot.test.js` (nền móng) sửa tối thiểu: `/v1/auth/*`, `/v1/join` nay trả 4xx thay vì 501; HELLO vé sai → AUTH_FAILED.

### 2.10 Ghi chú cho S3 / S4 / S5 / tích hợp

- `sessions.list()` cho bản đồ admin: `{netId, accountId, displayName, x, z, mode, away, state, connectedS, ip, tier,
  corrections, points}`; `sessions.kick(accountId, reason)`, `sendSystem`, `broadcastSystem`, `broadcastChat(text)`
  (CHAT kênh SYSTEM từ netId 0), `flush()`; `sim.stats()`, `sim.forceDegrade(level | -1)`; `queue.stats()`.
- Bot (S4): STATE phải mang `clientMs = performance.now() & 0xffff` thật và `corrEpoch` theo CORRECT cuối; lên xe dùng
  chung bằng ACTION MOUNT (`target` = vehicleRef ≠ 0); xe máy cá nhân là `vehicleRef 0`. Cần mã mời (hoặc
  `INVITE_REQUIRED=false` khi thử tải) — `createInviteBatch` tạo nhanh. Bot chạy cùng máy (loopback) được miễn giới hạn
  theo IP.
- Metric mới (tiền tố `hp_`): `ccu`, `sessions_limbo`, `queue_length`, `queue_reserved`, `snapshot_bytes`,
  `snapshot_ms`, `snapshot_records`, `snapshots_{sent,dropped,keyframe}_total`, `names_sent_total`,
  `aoi_{capped,deferred}_total`, `degrade_level`, `degrade_changes_total`, `violations_total{reason}`,
  `corrections_total{reason}`, `kicks_total{reason}`, `rate_dropped_total`, `chat_delivered_total`, `hello_total{r}`,
  `auth_total{r}`, `join_total{r}`, `persist_flush_ms`, `persist_rows_total`, `session_{join,end}_total`.

## 3. An toàn chat, quản trị, cảnh báo (S3, 15/10/2026)

"Chat gõ tự do, kiểm soát chặt" (SPEC §3.3) + trang quản trị chỉ mở trên máy chủ + cảnh báo Telegram.

### 3.1 File

| File | Vai trò |
|---|---|
| `js/shared/textfilter.js` | bộ lọc tiếng Việt (client + server + bot dùng chung), bản nhúng danh sách mặc định |
| `server/data/filter/*.txt` + `README.txt` | danh sách từ chủ dự án sửa được: profanity, mild, sexual, hate, scam, probe, selfharm, allow, ambiguous, reserved |
| `server/src/chat/index.js` | dịch vụ `chat` (giới hạn tần suất, chống lặp, lọc, khoá chat, báo cáo, chặn, nhật ký, dọn theo hạn xoá §10.7) |
| `server/src/chat/lists.js`, `util.js` | đọc danh sách từ đĩa; token bucket, Levenshtein, vị trí phiên, biến môi trường S3 |
| `server/src/alerts.js` | dịch vụ `alerts` (Telegram, giới hạn tần suất, gộp) + nối bus |
| `server/src/admin/{index,security,invites,live,netprobe}.js` | cổng quản trị: lớp an ninh, API, mã mời, số liệu trực tiếp, đo mạng |
| `server/admin/{index.html,admin.css,admin.js}` | trang quản trị tiếng Việt (tĩnh, CSP chặt, không thư viện ngoài) |
| `server/src/api/moderation.js` | API cho người chơi: `/v1/chat/rules`, `/v1/chat/filter`, `/v1/moderation/{me,blocks}` |
| `server/src/db/migrations/020–023` | chat_log, reports + sanctions, social_blocks, filter_audit |
| `server/scripts/filter_sync.mjs` | nhúng `server/data/filter/*.txt` vào `textfilter.js` (`--check` để kiểm) |
| `server/scripts/admin_smoke.mjs` | smoke trang quản trị trong 1 Chrome headless (DevTools pipe), chạy dưới khoá GPU |
| `server/test/safety_*.test.js`, `fixtures/chat_{ok,bad}.txt`, `safety_pg_run.mjs` | test (PGlite và Postgres 17) |

### 3.2 Bộ lọc tiếng Việt (`js/shared/textfilter.js`, `FILTER_VERSION = 1`)

API giữ nguyên hợp đồng: `filterChat(text) → {ok, text, action, reasons}` (đúng 4 khoá — test nền móng kiểm),
`checkNickname`, `normalize`, `setLists`. Thêm: `analyzeChat(text, opts) → … + {flag, support, hits}`, `getLists()`,
`listsVersion()` (hash danh sách đang dùng — client so với `GET /v1/chat/filter`).

Các bước (mọi bước tất định, không cấp phát lớn):
1. **Hiển thị**: NFC; xoá zero-width / bidi / BOM / soft hyphen / ký tự lấp Hangul / tag; control → dấu cách; gộp
   khoảng trắng; ≥ 4 ký tự giống nhau → 3 (`aaaaaa→aaa`, `!!!!!!→!!!`); ≥ 8 chữ cái mà ≥ 70 % viết hoa → viết thường.
   `≤ 140` code point tính SAU chuẩn hoá (trước khi gộp ký tự lặp).
2. **Tách từ**: mỗi code point gập NFKC (chữ toàn khổ / chữ toán học → ASCII), viết thường, chữ Kirin / Hy Lạp giống
   Latin → Latin (`сặс`, `dм`). Trong một từ: dấu chen bị bỏ (`đ.m`, `d-i-t`, `c.ặ.c`), số / ký hiệu thay chữ (`l0n`,
   `đ!t`, `c@c`, `s3x`), `*` = chữ bị giấu (`l*n`, `c*c`, `đ*o` thử mọi nguyên âm). Chuỗi chữ cái rời được nối
   (`đ m`, `c ặ c`, `d i t m e`). Ký tự vô hình NẰM GIỮA chữ = dấu hiệu lách. Mỗi từ giữ: `base` (bỏ dấu, chính tả
   chuẩn hoá `j→i y→i k→c (trước nguyên âm) z→d ph→f`), dấu chữ (ă â ê ô ơ ư đ), dấu thanh, cờ `evasive`.
3. **Khớp mẫu** (chỉ mục theo từ đầu, mỗi tin ≈ 40 µs):
   - mẫu **không dấu** (`dm`, `vcl`, `sex`) → bắt mọi kiểu dấu; chữ lặp bỏ qua (`đmmmm`, `điiiit`) nhưng chữ đôi
     của mẫu cần ≥ 2 (`cc` không bắt `c`).
   - mẫu **có dấu** (`cặc`) → tin gõ dấu khác hẳn (`các`) không bao giờ khớp; tin gõ dấu đúng thì khớp. Từ **thiếu
     dấu** (`cac`) mà bản không dấu là từ vô hại (`ambiguous.txt`: các, buổi, lớn/lợn/lon, đi, cho, …) chỉ khớp khi: nằm
     trong cụm ≥ 2 từ (`ăn cac`, `con cac`), hoặc bị viết lách (`c4c`, `c a c`, `kặc`), hoặc cả câu gõ có dấu (≥ 50 %
     số từ) mà riêng từ này bỏ dấu và bản không dấu không phải từ thật (`mày ăn cac à`). Từ cực phổ biến (`đi!`, `cho!`,
     `mới!`, `mặn!`, `anh!`) không dấu chỉ bị bắt trong cụm ≥ 3 từ (`do cho` = "đồ cho" không bị bắt).
   - `=ngu` = đúng chữ không dấu thanh (không bắt "ngủ"); `a/b` lựa chọn; `_` một từ bất kỳ; `~` 0–2 từ;
     `*ditme` = bắt cả khi dính trong từ dài không dấu thanh (`ditmemay`, `đitme`); `| mask|block|flag|blockflag`.
   - `allow.txt`: một lượt bắt nằm GỌN trong cụm vô hại thì huỷ (`quả óc chó`, `cái lon bia`, `hẹn gặp lại`,
     `đi khách sạn`, `dâm bụt`, `đổ rác`, `tết bím`…). Cụm có dấu không cứu được bản tục (`cái lồn` ≠ `cái lon`).
4. **Bộ dò bằng mã** (luôn CHẶN): link / tên miền (`abc.com`, `abc . vn`, `abc chấm com`, `(.)`, `[.]`, `dot`,
   `c o m` cách quãng, `http`, `www`, `bit.ly`, `t.me/`, e-mail); số điện thoại / số tài khoản (≥ 9 chữ số liền sau khi
   bỏ dấu cách / chấm / gạch, chữ số viết bằng chữ `không chín một…`, `o`→0 và `i/l`→1 trong cụm số, ≥ 3 chữ số khác
   nhau, bỏ qua tiền kiểu `125.000.000`, không nối qua `/` `:` nên ngày giờ an toàn); nick mạng xã hội (`@ten`, tên nền
   tảng + mã có số / dấu `_.` / động từ liên hệ `add kb ib inbox nhắn follow xin gửi…`, hoặc `zalo:`).
5. **Hành động**: block > mask > flag > pass. `hate`, `scam` = chặn + đưa hàng chờ; `probe` (dò tuổi / nhà / trường /
   ảnh / gặp ngoài) = gửi + hàng chờ; `selfharm` = gửi + hàng chờ + `support: true` (gateway gửi EVENT SUPPORT_LINE).
   Mask thay cả từ bằng `***` (3–8 sao) trên văn bản hiển thị.

**J2F — số lượng sau ngữ cảnh nhà/ở/tại.** Nhánh địa chỉ `số + danh xưng viết thường + tên` loại từ quan hệ,
nghề và mô tả ở đúng vị trí sau danh xưng (họ, lớn, bé, cháu, thợ, giáo…); giữ dấu khi dạng không dấu nhập nhằng.
`anh bình thường` là mô tả, `nhà 9 anh bình` vẫn bị chặn. Phủ quyết này chỉ nằm trong nhánh mới của J2, không đổi
nhận dạng trường hay các kiểu địa chỉ khác. `safety_filter_j2.test.js` kiểm 18 câu reviewer + 36 câu mới đều pass
và không gọi `flagReport`; địa chỉ `anh dũng`, `chu văn an`, `ba trieu`, `ông ích khiêm` vẫn block + flag.
Kiểm host 31/10 thêm 25 câu nghề/quan hệ (`hostReviewFamilyLines`) và các phủ quyết chỉ-có-dấu (`lính`, `lái`, `trông`)
cùng cặp (`nhân viên`, `thu ngân`, `cảnh sát`…); âm đầu của cặp đứng một mình vẫn là tên (`ở 8 anh thu`). Danh sách
phủ quyết KHÔNG kín (lô câu mới còn ~1/9 chặn nhầm, xem KNOWLEDGE §10 ngày 31/10).

**Tên nhân vật** (`checkNickname`): 3–16 code point; chỉ chữ Latin (có tiếng Việt), số, cách, `_ . -`; không mở/kết
bằng ký tự ngăn, không 2 ký tự ngăn liền; ≥ 2 chữ cái; tên cấm `reserved.txt` (bỏ dấu, số thay chữ `4dm1n`; từ ≥ 5 chữ
cái bị cấm cả khi nằm trong tên, từ ngắn `gm/mod/dev/bot` khi đứng riêng hoặc đứng đầu kèm ngăn/số); thương hiệu
(`js/brands.js`: `isBrand` + `brandWatchHit`); ≥ 7 chữ số → `contact`; tục (mỗi từ coi như cố ý, và cả tên viết liền).
Lý do mới `contact` (bổ sung cho `profanity`).

**Corpus** (`server/test/fixtures/`): `chat_ok.txt` **532** câu thường (có dấu, không dấu, teencode vô hại, địa danh
Hải Phòng, món ăn, nói chuyện trong game, ~120 câu cố tình trùng chữ tục khi bỏ dấu), `chat_bad.txt` **338** câu
(tục có / không dấu, bỏ dấu riêng chữ tục, teencode, leet, chèn dấu, cách quãng, chữ lặp, zero-width, chữ Kirin, chữ
toàn khổ, tiếng Anh, chửi nhẹ, tình dục, miệt thị, đe doạ, link, SĐT, nick MXH, lừa đảo / cờ bạc, dò thông tin, tự hại),
mỗi dòng ghi mong đợi `block | mask | flag`. Kết quả 15/10/2026: **532/532 câu thường qua (100 %)**, **333/338 câu xấu
bị bắt đúng mức (recall 98,5 %)**, precision 100 % (block 259/261, mask 35/35, flag 39/42). Còn lọt (cố ý đánh đổi):

| Câu | Vì sao để lọt |
|---|---|
| `dau buoi` (block) | không dấu trùng hệt "đầu buổi" (đầu buổi chiều) — cụm vô hại phổ biến hơn |
| `cho xem hàng` (block) | trùng "cho xem hàng" khi mua bán trong game; `show hàng`, `lộ hàng` vẫn bị chặn |
| `ở quận nào` (flag) | hỏi đường trong game ("nhà hát ở quận nào") — chỉ đánh dấu khi có đại từ (`bạn ở quận nào`) |
| `hẹn gặp nhé` (flag) | hẹn gặp nhau TRONG game là bình thường; `hẹn gặp ngoài`, `gặp ngoài đời` vẫn bị đánh dấu |
| `gui anh di` (flag) | không dấu: "gửi ảnh đi" hay "gửi anh đi" — `anh` quá phổ biến; có dấu `gửi ảnh` vẫn bị đánh dấu |

Tốc độ (Node 24, máy chủ dự án): trung bình **37 µs**, p50 33 µs, p99 **142 µs**, tối đa 1,2 ms (GC) trên 17.400 lượt
(test đòi p99 < 1 ms). Danh sách cần **người Việt bản ngữ** duyệt định kỳ (đúng ARCH §13.1); sửa xong chạy `npm test`
(corpus) và `node scripts/filter_sync.mjs` (bản nhúng cho trình duyệt; test báo đỏ nếu lệch).

Giới hạn đã biết: từ tục viết liền CÓ dấu thanh (`địtmẹ`) chỉ bắt khi có trong danh sách dạng liền; ngôn ngữ khác
(Trung, Thái…) không lọc; ngữ nghĩa (mỉa mai, chửi không dùng từ tục) không bắt — người chơi báo cáo + chủ dự án xử lý.
Tên nền tảng mạng xã hội nằm trong mã dò nick (chỉ để chặn, không hiển thị) — ngoại lệ có chủ đích của quy tắc
"không tên thương hiệu".

### 3.3 Dịch vụ `chat` (`server/src/chat/index.js`)

| Quy tắc | Giá trị |
|---|---|
| Kênh | chỉ SAY từ client (SYSTEM / PARTY → `CHAT_CODE.CHANNEL`); bán kính 40 m do gateway chọn người nhận |
| Tần suất | 1 tin / 2 s, burst 3 (theo tài khoản); `playSeconds < 600` → slow mode 1 tin / 5 s, burst 1; trả `retryAfterMs` |
| Lặp | trong 30 s: trùng sau chuẩn hoá (bỏ dấu, viết thường, chỉ chữ/số) hoặc Levenshtein ≤ 2; câu < 6 ký tự chỉ so trùng hẳn |
| Bị chặn | tin không gửi, vẫn ghi `chat_log` (action block) cho chủ dự án; mỗi lần chặn = 1 điểm (tình dục / miệt thị / lừa đảo = 2); ≥ 5 điểm trong 10 phút → khoá tự động |
| Thang khoá tự động | theo số lần khoá chat / khoá ẩn trong 30 ngày: 10 phút → 1 giờ → 24 giờ → **khoá ẩn 7 ngày** (tái phạm) |
| Báo cáo | REPORT 1 / 10 s / người báo; cùng người báo cùng đối tượng trong 10 phút → DUPLICATE; ≥ 3 người khác nhau (khác tài khoản VÀ khác IP công cộng) có **bằng chứng** trong 10 phút (không tính báo cáo đã bỏ qua) → khoá tự động. **Đợt 0 đổi:** người báo cáo MỚI có bằng chứng cũng được tính; có ≥ 1 người báo cáo tin cậy → thang cũ (tối đa mute 24 h), KHÔNG ai tin cậy → chỉ bậc 1 (10 phút) + đưa báo cáo lên đầu hàng chờ (§10.4, §10.7) |
| Ngữ cảnh báo cáo | ≤ 20 dòng do MÁY CHỦ lấy (không nhận từ client): quanh dòng `chatRef` (chỉ khi là dòng của CHÍNH người bị báo và ≤ `EVIDENCE_MS`; không thì quanh dòng mới nhất của họ, không `mark`), ±15 phút, chỉ dòng của người bị báo, người báo, hệ thống và người trong 60 m; dòng bị báo có `mark`; lưu bản sao trong `reports.context` (dọn chat_log không làm mất) |
| Đánh dấu của bộ lọc | dòng `flag` / `blockflag` → `reports` nguồn `filter` (≤ 1 / người / 10 phút); tự hại: MỘT báo cáo mở / tài khoản / `SELFHARM_COOLDOWN_MS` 30 phút, dòng sau nối vào, ≤ 2 cảnh báo (`SELFHARM_REALERT_HITS` 10); dòng tự hại bị cổng mute/quá dài/rate/slow/trùng từ chối vẫn `support:true` + báo cáo (§9.11), nhưng chỉ GHI/nối ≤ 1 dòng / tài khoản / `SELFHARM_REJECT_EVERY_MS` 5 s (dòng thừa: `support:true`, `ref:0`, không ghi). Gộp (tự hại và cờ lọc thường) chỉ vào báo cáo còn `status='open'`: `UPDATE … AND status='open'` trả rowCount 0 (chủ đã Bỏ qua / xử lý) → bỏ trạng thái nhớ, mở báo cáo MỚI + `report:new` + cảnh báo. `context` một báo cáo ≤ `REPORT_CONTEXT_MAX` 70 mục (quá thì chỉ tăng `hits`). Xúi người khác tự hại (`mày tự tử đi`, `sao mày không tự tử đi`, `tự tử đi mày`) = `hate`/blockflag, không support; `m`/`mi` (teencode = mình), lời hẹn cùng (`với/cùng/nhau`) hay ngôi 1 xen giữa → giữ tự hại + support |
| Khoá ẩn | `handle` trả `ok:true, shadow:true` → gateway chỉ gửi lại cho người gửi; người bị khoá ẩn không bao giờ được báo |
| Cấm | `isBanned()`; cấm vĩnh viễn còn đặt `accounts.status='banned'` (gỡ → `active`) |
| Chặn / tắt tiếng | `social_blocks`: `block` hai chiều, `mute` một chiều; `blocks(id)` = tập người không trao đổi chat với `id` (nạp khi `player:join`, bỏ khi `player:leave`); chưa nạp xong / nạp lỗi → tập ĐÓNG (`has()` luôn true, thử lại 1 s → 2 s → 5 s → 30 s) |
| Nhật ký | vòng nhớ 2.000 dòng + ghi lô vào `chat_log` mỗi 1 s; giữ **14 ngày** (`CHAT_LOG_DAYS`, mặc định 14 — Đợt 0 đổi từ 30), xoá mỗi 6 giờ (§10.7) |
| msgRef | u32 tăng dần, nối tiếp sau khởi động lại (đọc `chat_log` mới nhất) |

Kết quả `handle()` (thêm vào hợp đồng, không phá): `ref` (msgRef cho S2C CHAT), `flagged`, `support`, `retryAfterMs`.
Phương thức thêm: `isBanned, sanctionOf, loadAccount, forget, setBlock(acc, target, on, 'block'|'mute'), listBlocks,
sanction({accountId, kind, ms, reason, source, reportId, actor}), revokeSanction(id), autoSanction, context, recent,
systemLine, reloadLists, saveList, purge, flush, stats`.

**Việc S2 (gateway) cần nối** — danh sách kiểm:
1. C2S CHAT → `r = await chat.handle(session, m.channel, m.text)`; `!r.ok` → EVENT `CHAT_REJECTED [r.code, r.retryAfterMs]`;
   `r.ok` → S2C CHAT `{from: session.netId, channel: SAY, msgRef: r.ref, text: r.deliverText}` tới: chỉ người gửi nếu
   `r.shadow`, ngược lại người gửi + mọi phiên trong 40 m mà `chat.blocks(người_nhận.accountId)` KHÔNG chứa
   `session.accountId`. `r.support` → EVENT `SUPPORT_LINE` cho người gửi. (Tuỳ chọn) bus `chat:message`.
2. C2S REPORT → đổi `targetNetId` ra `accountId` (không thấy → `null`) → `chat.report(session, accountId, m.reason, m.chatRef)` → EVENT `REPORT_RESULT [code]`.
3. ACTION `BLOCK_PLAYER` / `UNBLOCK_PLAYER` (target = netId; đề xuất `arg = 1` = chỉ tắt tiếng) → `chat.setBlock(…)`.
4. bus `player:join` / `player:leave` với `{session}`; phiên có `accountId, netId, displayName, playSeconds` và vị trí
   `x/z` (hoặc `pos.{x,z}`) — trang quản trị vẽ bản đồ từ đó (hoặc cung cấp dịch vụ `sessions` có `list()`).
5. bus `sanction {accountId, kind, until, seconds, revoked?}`: `kick` → SYSTEM KICK(ADMIN) + đóng `4009`; `ban` →
   SYSTEM BANNED(seconds, 0xFFFFFFFF = vĩnh viễn) + đóng `4003`; `mute` → EVENT `SANCTION [1, seconds]`; `warn` →
   EVENT `SANCTION [4, 0]`; **`shadow` → không gửi gì**. Mã `SANCTION` đề xuất: 1 mute, 2 ban, 3 kick, 4 warn.
6. HELLO / `/v1/join`: từ chối khi `chat.isBanned(accountId)` hoặc `accounts.status = 'banned'`.
7. bus `admin:broadcast {text, ref}` → S2C CHAT `{from: 0, channel: SYSTEM, msgRef: ref, text}` cho mọi người;
   `admin:restart {seconds, text}` → SYSTEM `RESTART_IN seconds` cho mọi người.
8. `POST /v1/auth/guest`: biệt danh qua `chat.nicknameCheck()`; mã mời băm bằng `app.get('invites').hash(code)` (§3.6).

### 3.4 Bảng (migration 020–023)

`chat_log` (ref, at, account_id → accounts ON DELETE CASCADE, net_id, name, channel, text đã gửi, raw = câu gốc khi bị
che, action pass|mask|flag|block|system, reasons text[], flagged, shadow, x, z); `reports` (source player|filter|admin,
reporter / target, reason = `REPORT_REASON` hoặc 0, detail, chat_ref, **context jsonb**, status open|actioned|dismissed,
resolved_*); `sanctions` (kind mute|shadow|ban|kick|warn, starts_at, until NULL = vĩnh viễn, reason, source
admin|auto_report|auto_filter|system, report_id, created_by, revoked_*); `social_blocks` (account_id, target_id, kind
mute|block); `filter_audit` (mỗi lần nạp danh sách: phiên bản, số dòng + sha256 từng tệp, dòng thêm/bớt). Mọi truy vấn
tham số hoá; chạy trên PGlite và Postgres 17.

### 3.5 Cảnh báo (`server/src/alerts.js`)

`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` trong `server/.env` → gửi `sendMessage` (timeout 5 s); thiếu → chỉ ghi log.
Mỗi loại ≤ 1 tin / 60 s (`degrade` 5 phút; `selfharm`, `crash`, `backup`, `start`, `stop` không chờ), tổng ≤ 30 tin / giờ;
tin bị gộp được đếm và báo kèm ở tin sau. Lỗi gửi không bao giờ ném và log không chứa token / chat id. Nguồn: báo cáo
mới, khoá tự động, cờ tự hại / miệt thị, `start` (hoặc **crash** nếu lần trước không dừng sạch — tệp
`<DATA_DIR>/run.marker`), `stop`, bus `degrade` khi lên ≥ L2, bus `alert {kind, text}` (ai cũng phát được), và
`POST /admin/api/alert {kind, text}` (script vận hành của S5 báo sao lưu lỗi). `alerts.recent()` → trang quản trị.

### 3.6 Trang quản trị (`http://127.0.0.1:9101/admin`)

**Lớp an ninh** (mọi đường `/admin*`, trước mọi route — `server/src/admin/security.js`):
1. IP nguồn (áp cho CẢ cổng admin, kể cả `/metrics`, `/healthz`): mặc định chỉ `127.0.0.0/8`, `::1` (cả dạng `::ffff:127.0.0.1`). `ADMIN_ALLOW_IPS` (CIDR, dấu phẩy) thêm
   địa chỉ — **trong Docker, lưu lượng từ cổng publish 127.0.0.1 của máy đến container từ gateway của mạng compose**
   (S5 cố định subnet rồi điền gateway `/32`; KHÔNG điền mạng `edge` của cloudflared). Sai → 403 + log cảnh báo.
2. Header `Host` phải là `127.0.0.1` / `localhost` / `[::1]` (bất kỳ cổng) hoặc `ADMIN_ALLOW_HOSTS` → chặn DNS
   rebinding và mọi yêu cầu qua tên miền tunnel.
3. `Origin` (nếu có) phải đúng `http://<host>` (cùng gốc); `Origin: null` bị từ chối; preflight CORS luôn 403.
4. Ghi (POST/PUT) chỉ nhận `content-type: application/json` (chặn form chéo trang).
5. Xác thực: `Authorization: Bearer <ADMIN_TOKEN>` (script, so sánh thời gian hằng) **hoặc** phiên đăng nhập: `POST
   /admin/api/login {token}` → cookie `hp_admin` (HttpOnly, SameSite=Strict, Path=/admin, 12 giờ, hết hạn sau 2 giờ
   không dùng, tối đa 20 phiên) + `csrf` trả trong JSON; mọi yêu cầu ghi bằng cookie phải gửi `x-csrf-token`.
   Đăng nhập sai: 5 lần / 15 phút / IP → khoá 15 phút; 20 lần / giờ toàn cục → khoá mọi IP 15 phút. Ghi `admin_audit`.
6. Trả về: CSP `default-src 'self'` (không inline script, không nguồn ngoài, `frame-ancestors 'none'`), `X-Frame-Options
   DENY`, `nosniff`, `no-referrer`, `no-store`. Trang không chứa bí mật; chữ của người chơi chỉ chèn bằng `textContent`
   (smoke kiểm `<img onerror>` trong chat hiện thành chữ).

**API** (đều cần xác thực, trừ trang tĩnh / login / session): `GET /admin` · `/admin/static/{admin.js,admin.css}` ·
`/admin/mapdata.js` (bản đọc-chỉ của `js/mapdata.js`, trang import `ROADS_DT`) · `POST /admin/api/login|logout` ·
`GET /admin/api/session|status|meta` · `GET /admin/api/live?since=<seq>` (số liệu + người chơi + dòng chat mới + số báo
cáo đang chờ; trang gọi mỗi 1,5 s) · `GET /admin/api/chat?account=&q=&flagged=1&before=&limit=` · `GET
/admin/api/reports?status=open|actioned|dismissed|all` · `POST /admin/api/reports/:id/action {action, days?, note?}`
(`mute10m|mute1h|mute24h|mute_forever|shadow|kick|ban|warn|voice7d|dismiss`; `voice7d` = cắt đàm thoại 7 ngày, chat chữ không đổi — ADMIN1 19/11, `docs/ADMIN_QUAN_LI.md`; một quyết định đóng mọi báo cáo đang chờ về cùng
người) · `GET /admin/api/players?q=` · `GET /admin/api/players/:id` · `POST /admin/api/players/:id/sanction` · `POST
/admin/api/sanctions/:id/revoke` · `GET|POST /admin/api/invites {count ≤ 500, uses ≤ 1000, days, note}` · `POST
/admin/api/broadcast {text ≤ 200}` · `POST /admin/api/restart {seconds}` · `GET /admin/api/filter` · `POST
/admin/api/filter/reload` · `PUT /admin/api/filter/:list {text}` · `POST /admin/api/filter/test {text}` · `GET
/admin/api/audit` · `GET /admin/api/netprobe?days=14` · `GET /admin/api/alerts` · `POST /admin/api/alert {kind, text}`.
Mọi thao tác ghi → `admin_audit` (ai, việc, đối tượng, chi tiết, IP).

**Trang** (`server/admin/`): đăng nhập bằng mã trong `server/.env`; dải số liệu (người chơi, tick p50/p99, băng thông
gửi đi tổng và mỗi người, mức giảm tải, CPU, RAM, trễ vòng lặp, Telegram); tab Tổng quan (bản đồ 2D đường `ROADS_DT` +
vòng chơi 1.588 m + chấm người chơi, phóng to / kéo / bấm chấm mở người chơi; chat trực tiếp tô màu đánh dấu / chặn /
che / khoá ẩn / hệ thống), Báo cáo (ngữ cảnh 20 dòng + nút một chạm), Người chơi (tìm, chi tiết, lịch sử xử phạt có nút
Gỡ), Mã mời (tạo lô, hiện mã MỘT lần, sao chép), Thông báo (phát toàn server, báo khởi động lại, trạng thái Telegram),
Bộ lọc chat (thử câu, sửa / lưu từng danh sách, nạp lại, lịch sử), Mạng (netprobe theo nhà mạng), Nhật ký. Sáng / tối
theo hệ điều hành; chạy được ở bề ngang điện thoại. **Đợt 0 (§10.3):** thêm tab **Xoá tài khoản** (hàng chờ yêu cầu xoá),
cột nhóm tuổi + "Hôm nay N phút" và ô **Đặt nhóm tuổi** ở Người chơi, thẻ công tắc gõ chữ tự do ở tab Thông báo, pill
"⚠ tự khoá" ở Báo cáo.

**Sửa danh sách lọc**: `PUT /admin/api/filter/:list` kiểm cú pháp rồi ghi vào `<DATA_DIR>/filter/<list>.txt` (ghi tạm +
đổi tên) và nạp lại; khi nạp, mỗi danh sách lấy từ `<DATA_DIR>/filter/` nếu có, ngược lại từ `server/data/filter/`
(bản commit). Chạy dev (DATA_DIR mặc định `server/data`) thì hai chỗ là một → sửa thẳng tệp trong repo. Docker: DATA_DIR
là volume ghi được (S5). Thân yêu cầu ≤ 16 KB (giới hạn transport); tệp lớn nhất hiện ~2 KB.

**Mã mời** (`server/src/admin/invites.js`, dịch vụ `invites`): 10 ký tự bảng `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (không
I L O 0 1), hiện `XXXXX-XXXXX`; chuẩn hoá = NFKC, viết hoa, chỉ giữ A–Z 0–9; lưu **`sha256(chuẩn_hoá)`** vào
`invites.code_hash` (không lưu mã gốc). S2 so mã người chơi gõ bằng `app.get('invites').hash(code)`.

**Netprobe** (bảng của S5): trang đọc bảng đầu tiên có tên `netprobe%` (ưu tiên `netprobe_results`) với cột `carrier`,
`net|net_type|network`, `median_ms|median|rtt_median_ms|p50_ms`, `p95_ms|p95`, `jitter_ms|jitter`, `loss_pct|loss`,
`created_at|at`; gộp theo (nhà mạng, kiểu mạng): số lần, trung vị của trung vị, trung bình p95 / jitter / mất gói,
lần cuối, 14 ngày. Không có bảng / cột → "chưa có dữ liệu".

### 3.7 API cho người chơi (`server/src/api/moderation.js`, cổng game)

`GET /v1/chat/rules` (giới hạn chat, phiên bản bộ lọc) và `GET /v1/chat/filter` (danh sách đang dùng, cache 5 phút —
client gọi `setLists()` để xem trước giống server) công khai, giới hạn theo IP. `GET /v1/moderation/me` (`{mute, ban,
shadow: false}` — khoá ẩn không bao giờ lộ), `GET|POST /v1/moderation/blocks {targetAccountId, kind, on}` cần access JWT:
dùng `app.get('auth').verifyAccess(token) → {accountId}` nếu S2 cung cấp, ngược lại tự kiểm EdDSA bằng khoá công khai
suy từ `JWT_PRIVATE_KEY`, `sub` = mã tài khoản.

### 3.8 Kiểm thử và số đo (15/10/2026)

- `npm test` (Windows, PGlite): **72 test, 71 xanh, 1 bỏ qua** (pg_boot cần Docker) — gồm 32 test S3:
  `safety_filter` (corpus, tốc độ, API, hiển thị, bộ dò, dấu, tên, danh sách), `safety_chat` (8), `safety_alerts` (4),
  `safety_admin` (12).
- `node test/safety_pg_run.mjs` (Docker Postgres 17, project `hpmp-safety`, cổng 55434, tự dọn): **20/20 xanh**.
- `node tools/qa/gpulock.mjs run -- node server/scripts/admin_smoke.mjs --out <thư mục>` (1 Chrome headless,
  `--disable-gpu`, DevTools pipe, cổng 9120/9121, 30 người chơi + chat + báo cáo mẫu): đăng nhập sai → báo lỗi, đúng →
  vào; 12 ảnh mọi tab + màn hình 390 px (không cuộn ngang); 0 lỗi JS / console / CSP; chèn thẻ HTML trong chat hiện thành chữ.

### 3.9 Còn mở

- S2 nối gateway theo danh sách §3.3 (chưa có gateway thật nên mới kiểm bằng phiên giả trên bus).
- Docker (S5): đặt `ADMIN_ALLOW_IPS` = gateway mạng compose; DATA_DIR ghi được để sửa danh sách lọc; copy
  `server/admin/`, `server/data/filter/`, `js/mapdata.js` vào image.
- Mã `EVENT.SANCTION` (1 mute, 2 ban, 3 kick, 4 warn) mới là đề xuất — nên thêm hằng vào `protocol.js` (nền móng).
- Danh sách từ cần người Việt bản ngữ duyệt lại sau buổi chơi thử đầu tiên (xem câu bị đánh dấu trên trang quản trị).

**Sau tích hợp (15/10/2026)**: 3 mục đầu đã xong — gateway nối đủ 8 mục của §3.3 (kiểm bằng `server/test/integ.test.js`
qua socket thật), Docker đặt `ADMIN_ALLOW_IPS` = gateway mạng `hostlink` cố định + `DATA_DIR` là volume ghi được, và
`SANCTION_KIND` đã vào `js/shared/protocol.js`. Bảng `netprobe_results` nay luôn có (migration 030) nên trang đọc qua dịch
vụ `netprobe` của S5. Mục cuối (duyệt danh sách từ) còn mở.

## 4. Bot & load test (S4, 14/10/2026)

### 4.1 Cấu trúc `server/bots/`

| File | Vai trò |
|---|---|
| `run.mjs` | CLI + `runScenario(opts)`: chia bot cho K tiến trình con (`--proc fork`, mặc định) hoặc worker thread (`--proc thread`), dòng thời gian sự kiện, đọc `/metrics` + `/healthz` mỗi 2 s, CPU cả máy, gộp kết quả → `report.json`, `report.md`, `timeseries.json` |
| `worker.mjs` | một event loop chạy ~200 bot; nhịp 20 ms; gửi về tiến trình cha mỗi giây: bot sống, delta bộ đếm, CPU (ms), RSS, ELU; cuối: histogram + bản ghi từng bot |
| `scenarios.mjs` | smoke, ramp, hotspot, stress, reconnect, abuse, netem-lite (bảng 4.3) |
| `lib/bot.mjs` | MỘT người chơi: **chỉ dùng `js/shared/codec.js`** để mã hoá/giải mã; auth → join → HELLO → WELCOME → READY → STATE 15 Hz (đứng 2 Hz) + PING (2 Hz 10 s đầu rồi 1 Hz, `ClockSync`) + CHAT; xử lý CORRECT (nhận vị trí + corrEpoch), SNAPSHOT (bảng slot, kiểm trần 96, keyframe, slot lạ), NAMES, SYSTEM (BACKOFF/QUEUE/NOT_IMPLEMENTED), EVENT CHAT_REJECTED; resume (HELLO RESUME + resumeToken), backoff 1-2-4-8 s + 0–1 s |
| `lib/roadgraph.mjs` | đồ thị đường thật từ `ROADS_DT` (bỏ cầu nâng, bỏ đoạn chạm nước — lấy mẫu `isWater` 4 m, bỏ ngoài PLAY_RADIUS−20 m); **nối ngã ba chữ T** (đầu way nằm giữa đoạn way khác, ≤ 8 m) → thành phần lớn nhất ≈ 3.000 nút / ~111 km (không nối chỉ ~47 km); `Walker` đi theo cạnh, A* tới đích; y = `groundHeight` |
| `lib/abuse.mjs` | 14 lớp tấn công (bảng 4.4) + đo độ trễ phát hiện |
| `lib/netem.mjs` | trễ 80 ± 30 ms mỗi chiều, FIFO như TCP; "mất gói" 2 % = giữ thêm 200–500 ms (dồn cục) |
| `lib/metrics.mjs`, `lib/report.mjs`, `lib/stats.mjs` | đọc Prometheus, tiêu chí đạt SPEC §3.4, histogram gộp được (log 2 % / tuyến tính 1 B) |
| `lib/phrases.mjs` | câu chat sạch (phải luôn lọt), câu lạm dụng/lách lọc (phải bị chặn/che) — dữ liệu test, không số/handle thật |
| `fakeserver.mjs` | **máy chủ GIẢ có kịch bản** để phát triển harness khi S2/S3 chưa xong: đủ giao thức (auth/join/vé 1 lần/resume/AOI 96 + ≤ 32 ENTER/snapshot/NAMES/CHAT 40 m + lọc thô/CORRECT/xô token/1008/1009/4001/4004/4007) + `/metrics`. KHÔNG phải máy chủ game. |

Bot trung thực: chạy 0,9 × v_max của chế độ; xe máy tăng tốc theo `ACCEL.moto`; đổi sang chế độ chậm hơn thì giảm tốc trước rồi chờ 1,2 s (> cửa sổ kiểm 1 s) mới đổi → không tạo CORRECT giả.

### 4.2 Chạy

```
node server/bots/run.mjs --scenario smoke --url http://127.0.0.1:9100            # admin mặc định = cổng+1
node tools/qa/gpulock.mjs run -- node server/bots/run.mjs --scenario ramp --url http://127.0.0.1:9100 \
     --invite <MÃ-MỜI-NHIỀU-LƯỢT> --creds server/data/bot_creds.json --out <thư-mục>
```
Tuỳ chọn: `--n --dur --ramp --mode auto|full|ping --workers|--per-worker 200 --proc fork|thread --seed --origin
--netem-frac 0.3 --drop-at 60 --reconnect-max 30 --start-spread --drop-per-min --scrape-ms 2000 --strict` (`--strict`:
exit 1 khi có tiêu chí FAIL). `--mode auto` gọi thử `POST /v1/auth/guest {}`: 501/404 → **ping** (máy chủ nền móng),
còn lại → **full**. `--creds FILE` lưu refresh token theo số thứ tự bot → lần chạy sau dùng `/v1/auth/refresh` thay vì
tạo khách mới (refresh xoay vòng, file được ghi lại cuối lần chạy; để file trong `server/data/` — đã gitignore).
**Mọi lần > 300 bot hoặc > 60 s phải qua GPU lock** (run.mjs cảnh báo khi không thấy `HPWORLD_GPU_LOCK`).
Máy chủ giả: `node server/bots/fakeserver.mjs --port 9130 --admin-port 9131`. Test: `server/test/bots.test.js`.

### 4.3 Kịch bản (mặc định; ghi đè bằng `--n/--dur/--ramp`)

| Tên | N | Thời lượng | Hành vi | Tiêu chí tự chấm (SPEC §3.4) |
|---|---|---|---|---|
| smoke | 50 | 60 s | đường thật: đi 50 % / chạy 25 % / xe máy 25 %, nghỉ 15 %, chat sạch 15–45 s, rớt mạng 0,2/phút | 0 lỗi giải mã; CORRECT trung thực < 2/phút/bot; tick/lắp snapshot p99 < 25 ms; snapshot p95 < 1.100 B; RSS < 1,5 GB |
| ramp | 1.200 | 600 s | 0 → N trong `--ramp` 300 s rồi giữ | như smoke, đo trên pha giữ |
| hotspot | 300 | 300 s | đi xe máy theo A* tới `EXTRAS.square`, xuống xe, lang thang bán kính 50 m | bản ghi/snapshot ≤ 96; không client nào > 12 KB/s (đỉnh trung bình 5 s); tick p99 < 40 ms (đo từ giây 150) |
| stress | 2.000 | 300 s | 0 → N trong 120 s | thang suy giảm tăng từng bậc (`hp_degrade_level`); health OK cuối; có lượt xếp hàng |
| reconnect | 1.000 | 150 s | vào trong 30 s; giây 60 tất cả rớt (terminate, không close frame), nối lại U(0,5; 30) s bằng HELLO RESUME | 100 % resume đúng netId |
| abuse | 200 | 60 s | 20 % quan sát viên đứng yên ghi chat nhận được + 14 lớp tấn công (4.4) | mỗi lớp bị chặn/đóng trong 1 s (no_hello: 11 s); speed-hack ≥ 99 %; 0 dòng lách lọc lọt nguyên văn |
| netem-lite | 300 | 180 s | như smoke; 30 % bot có netem 80 ± 30 ms + 2 % dồn cục | CORRECT trung thực < 2/phút (cả nhóm netem, báo riêng); RTT tách nhóm |

### 4.4 Lớp tấn công (`lib/abuse.mjs`) — tín hiệu được tính là "phát hiện"

bad_opcode / truncated / text_frame (30 tin rác, 10 ms/tin → đóng 1008) · oversize (4 KB → 1009) · flood_ping /
flood_state / chat_spam (1.000 tin/s → đóng, SYSTEM KICK, CHAT_REJECTED; flood_ping còn tính "PONG < 10 % sau 1 s") ·
speed_hack (chế độ đi bộ, 9 m/s thẳng → CORRECT/kick) · teleport (nhảy 300 m → CORRECT/kick) · chat_bypass (30 câu
lách lọc, 1 câu/2,2 s → CHAT_REJECTED; quan sát viên trong 40 m đếm tin lọt nguyên văn / bị che) · forged_ticket (vé
ngẫu nhiên → AUTH_FAILED/4001) · replayed_ticket (chỉ chế độ full: dùng lại vé đã dùng trên socket thứ hai) ·
bad_proto (proto 99 → RELOAD/4004) · no_hello (im lặng → đóng 4007 sau 10 s). Độ trễ = byte tấn công đầu tiên → tín hiệu.

### 4.5 Số đo (14–15/10/2026, máy chủ dự án Ryzen AI 9 HX 370 24 luồng, Node 24.15, bot + máy chủ chung máy)

Máy chủ **nền móng** (uWS, PGlite RAM; chỉ PING/STATE ở mức giao thức — chưa có WELCOME/snapshot nên các tiêu chí
snapshot/AOI ghi n/a). Báo cáo đầy đủ trong scratchpad `mp/s4/foundation_*` (không commit).

| Lần chạy | Bot | Máy chủ | Bot-side |
|---|---|---|---|
| smoke 50 × 60 s | 50/50 vào; 0 lỗi giải mã; 9 lần rớt mạng ngẫu nhiên đều nối lại | CPU p50 2,3 % 1 lõi; RSS 320–608 MB (PGlite); tick rỗng 0,01 ms | RTT p50 0,98 / p99 3,6 ms |
| hotspot 300 × 300 s (GPU lock) | 300/300; 0 lỗi; 832 k STATE + 86 k PING + 1.283 CHAT đã giải mã phía máy chủ (14,6 MB vào) | CPU p50 5,4 % / max 33 % 1 lõi; RSS 333 MB | RTT p50 2,25 / p99 4,3 / max 26 ms; **4,9 % 1 lõi mỗi 100 bot**; 2 tiến trình, RSS tổng 209 MB |
| ramp 1.200 (60 s lên + 90 s giữ, GPU lock) | 1.200/1.200; 0 lỗi; 1,5 M STATE | CPU p50 14 % / max 61 % 1 lõi; RSS 334 MB | RTT p50 2,7 / p99 4,8 ms; **4,3 % 1 lõi mỗi 100 bot**; 6 tiến trình, RSS tổng 625 MB |

- **Chi phí bot (mức PING/STATE)**: ≈ 4–5 % của 1 lõi / 100 bot (STATE 15 Hz đi + 2 Hz đứng, PING 1 Hz, chat); RAM
  ≈ **105 MB nền mỗi tiến trình** (V8 + mapdata + terrain + đồ thị) + phần biên không đo được (< 2 MB/100 bot) →
  1.200 bot ≈ 6 tiến trình ≈ 0,6 GB, ~0,5 lõi. Khi có snapshot thật, giải mã thêm ~10 snapshot/s/bot (ước ×2–3 CPU) —
  ước 2.000 bot cần ~3 lõi + 1 GB: vẫn để lại ≥ 18 luồng cho máy chủ trên máy này.
- `hp_eventloop_delay_p99_ms` của máy chủ nền móng **≈ 16,5 ms kể cả khi nhàn rỗi** (Windows: độ phân giải timer
  ~15,6 ms của `monitorEventLoopDelay`), sát ngưỡng ARCH < 20 ms → nên đo event-loop trên Linux/Docker hoặc đổi tiêu chí
  thành "p99 − sàn nhàn rỗi".
- Máy chủ giả (`fakeserver.mjs`) với đủ giao thức: smoke/reconnect/hotspot/netem/abuse đều chạy hết đường mã của bot
  (WELCOME, keyframe/ENTER/LEAVE/UPDATE, NAMES, CORRECT, resume 100 %, 14 lớp tấn công). Số của máy chủ giả không
  phải số của máy chủ game.

### 4.6 Ghi chú cho tích hợp (S2/S3/integrator)

- **Mã mời & giới hạn tạo khách**: bot full cần `--invite <mã nhiều lượt>` (hoặc `INVITE_REQUIRED=false` khi load
  test) và **miễn giới hạn tạo khách / kết nối theo IP cho 127.0.0.1** (ARCH: 30 khách/giờ/IPv4, 10 WS mới/phút/IPv4 —
  1.200 bot cùng loopback sẽ bị chặn). Dùng `--creds server/data/bot_creds.json` để lần sau chỉ refresh.
- Metric bot đọc: `hp_sim_tick_ms_p50/p99`, `hp_eventloop_delay_*`, `hp_process_cpu_percent`, `hp_process_rss_bytes`;
  **S2 cần xuất**: một histogram có `snap` trong tên và đuôi `_ms` (vd `hp_snapshot_assembly_ms`), gauge `hp_ccu`,
  gauge `hp_degrade_level` (0–4), tuỳ chọn gauge hàng đợi `hp_*queue*_len`. Tên khác → sửa regex trong `lib/metrics.mjs`.
- `/v1/join` trả `{wsUrl, ticket, spawnHint}` hoặc `{queue: {position, etaS}}` (bot cũng nhận `{position, etaS}` ở cấp
  ngoài). Bot dùng `--ws` của chính nó (mặc định `ws://<host>/play`), KHÔNG dùng `wsUrl` máy chủ trả (publicWsUrl là
  URL tunnel).
- Resume: bot gửi HELLO{flags RESUME, ticket rỗng, resumeToken} và coi là thành công khi WELCOME có **cùng netId**
  (SYSTEM RESUMED trước đó là tuỳ chọn). Sau resume bot gửi READY lại và chờ keyframe.
- Bot coi `EVENT CHAT_REJECTED` của bot trung thực là dương tính giả của bộ lọc (báo cáo đếm riêng).

**Sau tích hợp (15/10/2026)**: mọi điểm trên đã có trên máy chủ gộp (miễn giới hạn IP cho loopback/IP riêng, metric
`hp_snapshot_ms`, `hp_ccu`, `hp_degrade_level`, `hp_queue_length`). Sửa trong harness: `deviceId` = `<tag>-<idx 6 số>`
(máy chủ đòi 8–64 ký tự) và `--device-tag` để chạy abuse bằng tài khoản mới (tài khoản cũ có thể đang bị khoá chat từ lần
trước); `Walker` đi tới nút đường gần nhất **không băng qua nước** (`nearestDry`); `chat_bypass` đo bằng tin vọng lại người
gửi (câu bị che = đã vô hiệu, trùng nguyên văn = lọt); worker con chỉ thoát sau khi tin `final` IPC đã gửi xong (trước đây
thoát cứng sau 300 ms → mất kết quả cả một worker khi tải nặng). Kết quả đủ 7 kịch bản: §6.5.

## 5. S5 — Vận hành tự host, netprobe, sổ tay (15/10/2026)

Sổ tay cho chủ dự án (không thuật ngữ): `docs/multiplayer/VAN_HANH.md`. Mục này là ghi chú kỹ thuật.

### 5.1 Docker

- **Ảnh game** (`server/Dockerfile`, context = gốc repo): `node:24-trixie-slim@sha256:173f1258…` (glibc 2.41 → uWS
  v20.71.0 nạp được; bookworm thì lặng lẽ lùi về `ws`). `npm ci --omit=dev --ignore-scripts`. Chỉ chép theo whitelist
  `server/Dockerfile.dockerignore`: `server/{src,admin,data/filter,package*.json}`, `js/shared/`, `js/terrain.js`,
  `js/mapdata.js`, `js/brands.js`. Bước build `import('/app/server/src/main.js')` liên kết toàn bộ đồ thị import → **thiếu
  file là build đỏ**, không phải lỗi lúc khởi động; build cũng in `uWS: OK`. Test `ops_static.test.js` lần theo import từ
  `main.js` và báo đỏ nếu một file `js/` được import mà chưa whitelist: **S2/S3 import thêm `js/*.js` → thêm 1 dòng vào
  Dockerfile + .dockerignore.** Ảnh 150 MB.
- **Điểm vào trong container**: `server/ops/container-main.mjs` — như CLI của `main.js` nhưng `loadConfig({envFile:null})`
  và **không gọi `ensureEnvFile()`** (root FS chỉ đọc; bí mật đến từ `env_file: .env` của compose). `NODE_ENV=production`
  thiếu bí mật → từ chối chạy. HEALTHCHECK = `ops/healthcheck.mjs` (GET /healthz, 3 s).
- **Compose** (`server/docker-compose.yml`, project mặc định `hpworld`, cổng 9100/9101):

| dịch vụ | mạng | cổng host | giới hạn | ghi chú |
|---|---|---|---|---|
| game | hostlink, edge, backend | `127.0.0.1:${HPMP_GAME_PORT:-9100}`→9100, `127.0.0.1:${HPMP_ADMIN_PORT:-9101}`→9101 | 4 CPU, 2 GB, 512 pid, nofile 16k | TRUST_PROXY=cloudflare, ADMIN_DENY_CIDRS=edge+backend, TUNNEL_TOKEN bị xoá khỏi env |
| db | backend | — | 2 CPU, 1 GB, 256 pid | postgres:17 ghim digest, chạy user 999 (không cần cap), tmpfs /var/run/postgresql |
| tunnel (profile) | edge, cfout | — | 0,5 CPU, 256 MB | ảnh `server/ops/cloudflared/` = cloudflared 2026.7.2 ghim digest + `config.yml` chép vào |
| quicktunnel (profile) | edge, cfout | — | 0,5 CPU, 256 MB | `tunnel --url http://game:9100` |
| backup (profile) | backend | — | 0,5 CPU, 256 MB | pg_dump -Fc mỗi đêm 03:15 giờ VN, giữ 14 ngày; `BACKUP_ONCE=1` = một lần |

  Mọi dịch vụ dùng anchor `x-hardening`: `read_only`, `no-new-privileges`, `cap_drop: [ALL]`, `restart: unless-stopped`,
  log json-file 10m × 5. Không docker.sock / privileged / host network. **Bind mount duy nhất** `./data/backups` (dịch vụ
  backup). `edge` và `backend` là `internal: true` (không Internet); cloudflared ra Internet qua mạng riêng `cfout`.
  Kiểm bằng container node trên mạng `hpmp-ops_edge`: `game:9100/healthz` 200, `game:9101/healthz` và `/metrics` **403**,
  `db:5432` không phân giải được, `1.1.1.1` ENETUNREACH.
- **`configs: content:` của compose không dùng được với `read_only: true`** ("`file` is the sole supported option") → ingress
  cloudflared được chép vào một ảnh dẫn xuất nhỏ; script backup nằm inline trong `entrypoint sh -c` (anchor
  `x-backup-script`, `$$` thoát nội suy). Script backup có `trap … TERM` + `sleep & wait`; thiếu nó `docker stop` chờ hết
  8 s (đo: tắt cả bộ 15,8 s → sau khi sửa 6,6 s).
- **Ingress tunnel** (`server/ops/cloudflared/config.yml`): `^/(play|probe|healthz)$` và `^/v1/` → `http://game:9100`, còn
  lại `http_status:404`. Kiểm bằng `cloudflared tunnel ingress rule` trong ảnh: /admin, /admin/api/status, /metrics, /, /v1,
  /playx, /healthz/x → 404. Tunnel phải là loại **quản lý cục bộ** (tạo bằng CLI), chạy bằng `cloudflared tunnel token
  <tên>` → `TUNNEL_TOKEN`; tunnel tạo trên dashboard bỏ qua file ingress này.

### 5.2 Cổng admin không bao giờ tới được từ tunnel (`server/src/api/admin_edge_guard.js`)

Middleware `app.admin.use()` (cài trong `api/netprobe.js`) trả 403 khi: có header Cloudflare (`cf-connecting-ip`, `cf-ray`,
`cf-warp-tag-id`, `cf-ipcountry`, `cdn-loop: cloudflare`); hoặc IP socket nằm trong `ADMIN_DENY_CIDRS`; hoặc
`ADMIN_ALLOW_CIDRS` khác rỗng mà IP không nằm trong đó. CIDR sai → khởi động lỗi (không âm thầm tắt lớp bảo vệ). Nguồn
cấu hình: tham số > `app.config.adminDenyCidrs/adminAllowCidrs` (nếu integrator thêm) > `process.env`. Đây là lớp chồng
thêm lên ingress 404 + Bearer token + publish 127.0.0.1.

### 5.3 netprobe

- **WS `/probe`**: chỉ PONG cho PING, tin khác → 1008. Giới hạn: ≤ 256 socket toàn cục (503), ≤ 8 mỗi địa chỉ (429; nới vì
  CGNAT), ≤ 64 PING mỗi socket, PING cách nhau ≥ 80 ms (4006), socket tự đóng sau 60 s.
- **POST `/v1/netprobe`** `{carrier, netType, device?, samples, lost, medianMs, p95Ms, jitterMs, minMs, maxMs}`: kiểm miền
  giá trị và min ≤ median ≤ p95 ≤ max; 6 lần / 10 phút mỗi địa chỉ, 120 / phút toàn cục, body 2 KB. Bảng
  `netprobe_results` (migration `030_netprobe.sql`) **không lưu IP, user-agent hay tài khoản**; `via` = tunnel/local (từ
  header Cloudflare). Giữ 90 ngày (job dọn mỗi 6 giờ).
- Dịch vụ `netprobe` `{summary({days}), recent(limit), purge(days), stats()}`; admin `GET /admin/api/netprobe?days=14`
  (Bearer) → `{summary: [{carrier, netType, n, medianMs, p95Ms, jitterMs, lossPct, lastAt}], recent}` cho trang quản trị S3.
- **`netprobe.html`** (gốc repo, Pages): import `js/shared/codec.js`, `protocol.js`, `clock.js`. Địa chỉ máy chủ: `?s=` >
  `<meta name="hp-server">` > localStorage. **Chỉ nhận `wss://`** (`ws://` chỉ cho localhost; IP trần bị từ chối). 3 PING
  làm nóng + 30 PING cách 220 ms, timeout 2 s; trung vị/p95/dao động/min/max/% mất; chọn nhà mạng + loại mạng (`?c=`/`?n=`
  điền sẵn) → tự POST. `?auto=1` chạy ngay; `window.__probe` cho kiểm thử tự động.

### 5.4 Script vận hành (`server/ops/*.ps1`, PowerShell 5.1, UTF-8 BOM, không cần quyền admin)

`chung.ps1` (dùng chung) · `mo-may-chu` · `tat-may-chu` · `trang-thai` · `khoa-khan-cap` · `sao-luu` · `khoi-phuc` (mặc
định diễn tập trên container nháp `--network none`; `-KhoiPhucThat` tự sao lưu trước, DROP/CREATE, `pg_restore` qua stdin
bằng `cmd /c <` vì `docker cp` không ghi được vào tmpfs / root FS chỉ đọc) · `tao-ma-moi` · `cai-lich` (cung cấp, không
chạy) · `giu-may-thuc` (tiến trình nền `SetThreadExecutionState(ES_CONTINUOUS|ES_SYSTEM_REQUIRED)`; bản thật chạm
`%TEMP%\hpworld_server_live.txt` mỗi 60 s).
`mo-may-chu.ps1` KHÔNG `--build` khi game + portal đang chạy và `/healthz` ok (15/10/2026): Compose v5.1 `up --build` sinh ảnh ID
mới dù mọi lớp CACHED → tạo lại container game → ngắt mọi người ~10 s; chạy lại script để mở lại tunnel (sau `khoa-khan-cap`)
giờ giữ nguyên máy chủ. Cập nhật mã mới = `tat-may-chu` rồi `mo-may-chu`. Buổi chơi thử qua tunnel tạm: VAN_HANH §16.
**Chế độ thử** (`-TestMode` / `HPMP_TEST=1`): không ghi/xoá tệp đánh dấu, không mở trình duyệt, và **bắt buộc**
`HPMP_PROJECT/HPMP_GAME_PORT/HPMP_ADMIN_PORT` khác bản thật (hpworld/9100/9101), không thì dừng. Biến khác:
`HPMP_EDGE_SUBNET`, `HPMP_BACKEND_SUBNET`, `HPMP_IMAGE`, `HPMP_TUNNEL_IMAGE`.
Lưu ý PowerShell: biến không phân biệt hoa thường (`$S` ≡ `$s`); lệnh native ghi stderr → không dùng
`$ErrorActionPreference='Stop'`; `Get-CmdOutput` dùng `ProcessStartInfo` để đọc stdout+stderr UTF-8 sạch.

### 5.5 Số đo (máy chủ dự án, 14–15/10/2026, bộ thử `hpmp-ops`, cổng 9140/9141)

| Hạng mục | Kết quả |
|---|---|
| `docker compose up` (game + db) → /healthz | `transport: uws`, `db: ok`, migrations 001 + 030 áp dụng; mở lại (ảnh có sẵn) 9–11 s |
| Container game | `ReadonlyRootfs=true`, `CapDrop=[ALL]`, `no-new-privileges`, user `node`, 4 CPU / 2 GiB / 512 pid, 0 mount; db 1 mount (volume) |
| `tat-may-chu.ps1` (game + db + backup) | **6,6 s** (trước khi sửa trap backup: 15,8 s); sau đó không còn gì nghe trên 9140/9141 |
| `khoa-khan-cap.ps1` | 2,0–2,6 s; ngay sau đó địa chỉ tunnel trả 502 |
| Giữ máy thức | đang chạy: `CallNtPowerInformation(SystemExecutionState)` = 0x3 (`ES_SYSTEM_REQUIRED` bật); sau khi tắt: 0x0, không còn tiến trình. `powercfg /requests` cần quyền admin, phiên này không có |
| Sao lưu một lần | 23 KB, < 2 s; chép sang thư mục thứ hai OK |
| Diễn tập khôi phục | 3,9–4,0 s, 9 bảng, số dòng khớp |
| Khôi phục thật | 9 s; netprobe_results 2 → 1 dòng đúng bản sao lưu; game khoẻ lại |
| Quick tunnel (cloudflared trong container), PING `/probe` qua `wss://*.trycloudflare.com`, 3 × 30 tuần tự | **p50 54,6 ms**, p95 57,8, p99 61,1, max 61,1, dao động 1,4, mất 0/90 |
| 8 socket song song × 30 PING | p50 54,7, p95 58,0, max 64,1 ms, mất 0/240 |
| `/play` PING qua tunnel | p50 54,5 ms (10 mẫu) |
| Cùng PING qua 127.0.0.1:9140 (Docker Desktop) | p50 1,8 ms, p95 2,5 ms |
| Đường đi qua tunnel | `/healthz` 200, `POST /v1/netprobe` 200; `/admin`, `/admin/api/status`, `/metrics`, `/` → 404 |
| `netprobe.html` trong 1 Chrome headless (khoá GPU, `--disable-gpu`, origin Pages giả lập bằng chặn request) | 30/30, trung vị 53,9 ms, p95 56,4, POST 200, 0 lỗi JS |
| `npm audit --omit=dev` | 0 lỗ hổng |

RTT qua tunnel đo **từ chính máy chủ** (ra mép Cloudflare rồi vòng về nhà) — là cận dưới cho người chơi ở Việt Nam; số
thật theo nhà mạng sẽ đến từ `netprobe.html` trên điện thoại.

### 5.6 Còn mở / cho integrator

- `admin_edge_guard` đọc `process.env.ADMIN_DENY_CIDRS` vì `config.js` thuộc Foundation; integrator có thể đưa vào
  `config` (`adminDenyCidrs`) hoặc `main.js`.
- `boot.test.js` (Foundation): đã bỏ `/v1/netprobe` khỏi danh sách stub 501.
- `tao-ma-moi.ps1` gọi `POST /admin/api/invites {count, uses, days, note}` → chờ `{codes:[...]}` (hoặc `{invites:[{code}]}`)
  — đường của S3; khác tên thì sửa một dòng.
- Danh sách lọc chat `server/data/filter/` nằm **trong ảnh**: sửa xong phải `mo-may-chu.ps1` (build lại); container không
  đọc thư mục của máy.
- Named tunnel chưa kiểm thật (chưa có tên miền); ingress và lệnh đã kiểm bằng `cloudflared tunnel ingress validate/rule`.

**Đã xử lý khi tích hợp (15/10/2026)** — chi tiết §6:
- Lớp IP của S3 (mặc định chỉ 127.0.0.1) chặn cả chủ dự án trong Docker (yêu cầu tới cổng publish đi vào container từ
  gateway của mạng) → mạng `hostlink` có dải cố định (`HPMP_HOSTLINK_SUBNET`, mặc định `172.31.90.0/24`, gateway
  `HPMP_HOSTLINK_GATEWAY` `172.31.90.1`) và compose đặt `ADMIN_ALLOW_IPS=<gateway>/32`. `ADMIN_DENY_CIDRS` (edge + backend)
  vẫn chặn trước. Kiểm: từ máy `admin/api/status` 200 (có token) / 401 (không token); qua tunnel `/admin` 404.
- `DATA_DIR` từ tmpfs `/tmp/hpdata` → volume tên `gamedata` gắn `/data` (ảnh tạo `/data` của user `node`): bản sửa danh
  sách lọc trên trang quản trị và `run.marker` (cảnh báo "crash") còn sau khi tắt mở. Vẫn không bind mount thư mục máy.
- `GET /admin/api/netprobe` còn MỘT route (module admin, sau lớp an ninh của S3) đọc dịch vụ `netprobe`; trả cả `rows`
  (trang) lẫn `summary/recent` (dạng S5).
- `js/xsection.js` (được `js/shared/move.js` import) thêm vào Dockerfile + `.dockerignore`.
- `chung.ps1 Get-CmdOutput`: `ProcessStartInfo` không theo `Push-Location` → tạo `server/.env` lần đầu hỏng khi chạy
  script từ thư mục khác `server/`; nay đặt `WorkingDirectory` rõ.
- `tao-ma-moi.ps1` ↔ `POST /admin/api/invites` khớp (`{codes:[...]}`).

## 6. Tích hợp (integrator, 15/10/2026) — kiến trúc cuối, giao thức, số đo, việc còn mở

Nhánh tích hợp gộp `--no-ff` theo thứ tự S2 core → S3 safety → S5 ops → S4 bots (trên nền móng `9c80c1a`). Xung đột chỉ ở
tài liệu (`SERVER.md`, `PROGRESS.md`: giữ cả hai phía) và `server/test/boot.test.js` (S2 và S5 cùng bỏ stub 501: nay
không còn stub nào — `/v1/auth/*`, `/v1/join`, `/v1/netprobe` với thân rỗng đều 4xx).

### 6.1 Kiến trúc cuối

```
Internet ─► Cloudflare (TLS wss://, chặn DDoS lớn, ẩn IP nhà)
              │  tunnel (cloudflared TRONG container, mạng edge internal)
              ▼   ingress: chỉ /play /probe /healthz /v1/*  → còn lại 404
 ┌──────────── game (1 tiến trình Node 24, uWS; container read-only, non-root, 4 CPU / 2 GB) ─────────────┐
 │ cổng 9100: router HTTP (/v1/auth/guest|refresh|recover, /v1/join, /v1/netprobe, /v1/chat/*,           │
 │            /v1/moderation/*, /healthz) · WS /play (gateway) · WS /probe (netprobe)                     │
 │ vòng 20 Hz: sim → AOI (lưới 128 m, trần 96) → SnapshotBuilder → send (10 Hz/khách, 2 pha)              │
 │ STATE → validate (js/shared/move.js) · CHAT → chat (textfilter) → SAY 40 m · REPORT → reports          │
 │ bus: player:join/leave, chat:message, sanction, admin:broadcast/restart, degrade, alert                │
 │ cổng 9101 (admin): IP allow (gateway hostlink /32) + deny (edge, backend) + Host + Origin + token/cookie│
 └───────┬──────────────────────────────────────────────────────────────────────────────────────────────┘
         │ mạng backend (internal)                      cổng publish CHỈ 127.0.0.1:9100 / :9101 (chủ dự án)
         ▼
   db: Postgres 17 (volume pgdata) ◄── backup (profile, pg_dump đêm, ./data/backups — bind mount duy nhất)
   game: volume gamedata (/data: danh sách lọc chủ dự án sửa, run.marker)
```

Luồng người chơi: `POST /v1/auth/guest` (mã mời) → access JWT 15' + refresh xoay vòng → `POST /v1/join` → vé HMAC 60 s
(hoặc hàng chờ) → WS `/play` HELLO{vé} → WELCOME + WORLD → READY → KEYFRAME rồi snapshot 10 Hz; STATE 15 Hz đi / 2 Hz
đứng; PING mỗi giây; rớt mạng → HELLO{RESUME} trong 60 s giữ netId.

### 6.2 Mối nối đã làm khi tích hợp (hợp đồng được hoà giải)

| Chỗ nối | Cách làm |
|---|---|
| CHAT msgRef | gateway dùng `chat.handle().ref` (ref nhật ký chat của S3) làm `msgRef` S2C CHAT → `REPORT.chatRef` trỏ đúng dòng; bộ đếm riêng chỉ khi dịch vụ không có ref |
| Tự hại | `r.support` → `EVENT SUPPORT_LINE` cho người gửi (+ báo cáo nguồn `filter` của S3) |
| Chặn / tắt tiếng | ACTION BLOCK/UNBLOCK_PLAYER → `chat.setBlock(acc, target, on, arg = 1 ? 'mute' : 'block')` (bền, `social_blocks`) + tập trong RAM để có hiệu lực ngay |
| Xử phạt (bus `sanction`) | kick → SYSTEM KICK(ADMIN) + 4009 · ban → SYSTEM BANNED(giây) + 4003 · mute → `EVENT SANCTION [1, giây]` (gỡ → `[1, 0]`) · warn → `[4, 0]` · shadow → không gửi gì |
| Cấm có hạn | `/v1/join` → 403 `banned` và HELLO → SYSTEM BANNED khi `chat.isBanned()` (cấm vĩnh viễn vẫn qua `accounts.status`) |
| Phát thanh / khởi động lại | `admin:broadcast {text, ref}` → S2C CHAT kênh SYSTEM từ netId 0 (`sessions.broadcastChat(text, channel, ref)`); `admin:restart {seconds}` → SYSTEM RESTART_IN |
| Vị trí phiên | `Session` có getter `x / z / mode` (từ entity) → dòng chat có toạ độ, ngữ cảnh báo cáo trong 60 m, bản đồ admin đúng |
| Bản đồ admin | `live.sessions()` = `sessions.list()` của S2 ∪ phiên báo qua bus (khử trùng theo accountId) |
| Mã mời | `auth.createInviteBatch` (S2) và `invites.createBatch` (S3) cùng `sha256(NFKC → HOA → A-Z0-9)`; test `integ.test.js` tạo mã bằng trang admin rồi đăng ký bằng API |
| Netprobe admin | MỘT route `GET /admin/api/netprobe` (module admin, sau lớp an ninh S3) đọc dịch vụ `netprobe` của S5 → `{available, rows, summary, recent}` |
| Hằng số giao thức | `ACTION_RESULT` (0 OK · 1 UNSUPPORTED · 2 BUSY · 3 INVALID · 4 DENIED) và `SANCTION_KIND` (1 MUTE · 2 BAN · 3 KICK · 4 WARN) chuyển vào `js/shared/protocol.js` (gateway re-export) |
| Docker | `js/xsection.js` (move.js import) vào ảnh; `ADMIN_ALLOW_IPS` = gateway `hostlink` cố định; `DATA_DIR` = volume `gamedata` |
| Kiểm di chuyển | xem 6.4 (bắt speed-hack < 1 s) |
| Bot | `deviceId` ≥ 8 ký tự (máy chủ thật đòi `[A-Za-z0-9_-]{8,64}`); đi thẳng tới nút đường gần nhất KHÔNG băng qua nước; đo "lách lọc chat" bằng tin vọng lại người gửi; test e2e bot chạy chế độ full trên máy chủ gộp |

### 6.3 Bảng giao thức (proto 1 — bố cục byte: `js/shared/codec.js`, kích thước: §1.3)

| Hướng | Op | Tin | Ghi chú |
|---|---|---|---|
| C→S | 0x01 | HELLO {proto, flags, ticket \| resumeToken, tier, worldVersion} | tin đầu tiên, ≤ 10 s; vé không bao giờ trong URL |
| C→S | 0x02 | READY | sau khi dựng xong thế giới (≤ 180 s) |
| C→S | 0x10 | STATE {seq, clientMs u16, corrEpoch, x, z, y, yaw, vx, vz, mode+flags, vehicleRef} | 15 Hz đi / 2 Hz đứng; 25/s tối đa |
| C→S | 0x11 | ACTION {reqId, type, target, arg} | → EVENT ACTION_RESULT [reqId, code] |
| C→S | 0x12 | CHAT {channel, text ≤ 140} | chỉ SAY; 2/s burst 6 ở gateway, chính sách thật ở S3 |
| C→S | 0x13 | PING {clientTime} | 2/s burst 4 (trước HELLO ≤ 3.000) |
| C→S | 0x14 | REPORT {targetNetId, reason, chatRef} | 1 / 10 s |
| S→C | 0x81 | WELCOME {netId, serverTime, 20, 10, dayEpoch, 1440, resumeToken, weather, spawn} | |
| S→C | 0x82 | SNAPSHOT {tick, flags KEYFRAME/DEGRADED, ack, self, ENTER ≤ 24, UPDATE, LEAVE} | ≤ 96 bản ghi, ≤ 1.100 B |
| S→C | 0x83 | NAMES | 1 lần / người / phiên của người xem |
| S→C | 0x84 | EVENT {type, args i32[≤ 8]} | ACTION_RESULT 1 · CHAT_REJECTED 2 · REPORT_RESULT 3 · SUPPORT_LINE 4 · PLAYER_AWAY 5 · WEATHER_WARN 6 · SANCTION 7 |
| S→C | 0x85 | STATS {mask, value/rate…, money} | có trong codec, máy chủ GĐ1 chưa gửi (sinh tồn = GĐ sau) |
| S→C | 0x86 | CHAT {from, channel, msgRef, text} | from 0 + kênh SYSTEM = chủ dự án |
| S→C | 0x87 | SYSTEM {code, arg} | KICK 1 · RESTART_IN 2 · QUEUE_POS 3 · RELOAD 4 · BACKOFF 5 · BANNED 6 · MUTED 7 · SERVER_FULL 8 · DUPLICATE_SESSION 9 · AUTH_FAILED 10 · RESUMED 11 · DEGRADE 12 |
| S→C | 0x88 | PONG {clientTime, serverTime} | |
| S→C | 0x89 | CORRECT {x, z, y, yaw, epoch, reason} | lý do: SPEED 1 · TIME 2 · WATER 3 · OUT_OF_BOUNDS 4 · TELEPORT 5 · MODE 6 · SERVER_MOVE 8 |
| S→C | 0x8a | WORLD {lịch thời tiết} | |

**Đợt 0 (§10.1):** chỉ THÊM giá trị mã, `PROTO_VERSION` giữ **1**: `EVENT.PLAYTIME = 8`, `EVENT.CHAT_MODE = 9`,
`CHAT_CODE.PRESET_ONLY = 9`, `CHAT_CODE.PERSONAL_INFO = 10`, `KICK_REASON.PLAYTIME = 8`, `KICK_REASON.ACCOUNT_DELETED = 9`;
`SYSTEM KICK` mang thêm arg 8 / 9, bố cục byte không đổi.

Mã đóng WS: 1008 tin hỏng · 1009 quá cỡ · 4001 vé/resume sai · 4002 phiên trùng · 4003 cấm · 4004 lệch proto · 4005 đầy ·
4006 spam · 4007 không HELLO/READY · 4009 bị đuổi · 1001 tắt máy chủ (sau SYSTEM BACKOFF). Lỗi HTTP: `API_ERR` +
`AUTH_ERR` (§2.2).

### 6.4 Sửa khi chạy kịch bản (nguyên nhân gốc, không nới ngưỡng)

1. **Speed-hack bị CORRECT sau ~1 s (p50 980 ms, max 1,5 s → 54 % trong 1 s)**. Gốc: (a) điểm +1 mỗi STATE vi phạm, cần
   > 5 → 6 STATE vi phạm (0,4–0,6 s) SAU khi cửa sổ 1 s tràn; (b) người đứng yên "để dành" 1 s phụ cấp tốc độ trong cửa sổ
   nên kẻ gian chạy 3× được ~0,5 s trước khi cửa sổ tràn; (c) cửa sổ chứa một lần lên/xuống xe giữ +9 m và tốc độ xe
   máy suốt 1 s sau khi xuống xe. Sửa: (a) vi phạm SPEED liên tiếp thứ k cộng min(k, 3) điểm (1 + 2 + 3 → CORRECT ở STATE
   vi phạm thứ 3; vi phạm lẻ vẫn 1 điểm); (b) thêm cửa sổ ngắn 300 ms cùng độ nới (1,2× + 1 m); (c) cửa sổ không vắt
   qua lần lên/xuống xe (bước lên/xuống xe được xét riêng với +9 m). Mô phỏng (`speedsim`): 3× đi bộ từ đứng yên
   0,77 → 0,48 s, ngay sau xe máy 1,26 → 0,53 s. Mọi test "trung thực" của `core_move` (jitter 0–300 ms, rớt sóng,
   bufferbloat, tab ẩn 70 s, đổi chế độ/lên xuống xe) vẫn 0 CORRECT; thêm test ×2 trở lên < 1 s.
2. **Bot trung thực bị WATER-kick**: bot đặt ở vị trí đã lưu sát bờ hồ đi thẳng tới nút đường gần nhất ở bờ bên kia →
   lội qua hồ (lỗi bot, client thật không đi trên nước). `Walker` nay chọn nút gần nhất nối bằng đường thẳng KHÔNG chạm
   nước (`nearestDry`).
3. **Đo lách lọc chat**: "observers 0" — không bot quan sát nào đứng trong 40 m nên "lọt 0" là vô nghĩa; và câu bị CHE
   (mask) không được tính là đã chặn. Nay đo bằng tin vọng lại chính người gửi (= đúng điều mọi người trong 40 m nhận):
   trùng nguyên văn = lọt, khác = đã che (đã vô hiệu). Lần chạy chuẩn: 0 lọt nguyên văn.
4. **Stress 2.000: 10 người có vé hợp lệ bị SYSTEM SERVER_FULL lúc HELLO**. Gốc: gateway nhả chỗ giữ của vé NGAY khi
   nhận HELLO rồi mới `await` nạp nhân vật từ DB; trong lúc đó `/v1/join` thấy thêm chỗ trống và phát vé vượt trần.
   Sửa: chỗ giữ được nhả trong `finally` SAU khi phiên đã tạo (hoặc HELLO thất bại). Test `integ.test.js` (trần 1, chặn
   lần nạp nhân vật giữa chừng → người thứ hai vẫn phải xếp hàng).
5. **Kịch bản reconnect gộp 800/1.000 bot** (2 trong 4 lần chạy đủ cỡ): một worker bot (200 bot) đứng hình sau
   `dropAll`. Hai nguyên nhân trong harness: worker `process.exit` cứng 300 ms sau tin `final` IPC (tin chưa gửi xong thì
   mất) → nay thoát trong callback của `process.send`; và `nearestDry` (mục 2) thử MỌI nút trong 400 m khi bot đứng nơi
   nước bao quanh → nay tối đa 24 nút (3.000 điểm ngẫu nhiên: tệ nhất 4 ms). Chạy lại: 1.000/1.000 resume, 5/5 worker.
6. **Thang suy giảm lên L4 (từ chối người chơi) ở 600–900 CCU** dù tick p50 chỉ 8–13 ms. Đo: (a) đầu dò `jitter.mjs`
   (vòng JS cố định 5 ms mỗi 50 ms, KHÔNG có máy chủ) trên máy chủ dự án thấy lát chậm 2–4× đều đặn ~1 lần/giây (khoảng
   cách trung vị 932–993 ms); (b) chẩn đoán `HP_DEBUG_LONG_TICK_MS=30` cho thấy tick dài mang ĐÚNG lượng việc như tick
   thường (≈ 560 snapshot) nhưng mọi thao tác chậm 3–6× (send 85 µs thay 14 µs, AOI 30–50 µs thay 4 µs), cách nhau
   ~950 ms; vẫn thế khi ghim máy chủ / bot vào lõi riêng, khi dùng PGlite thay Postgres, và cả trong container Linux;
   (c) GC không phải thủ phạm (`--trace-gc`: scavenge p99 2 ms, mark-compact max 4,6 ms, heap ~30 MB). p99 trên 100 tick
   (5 s) vì thế đo nhiễu của máy chứ không đo tải máy chủ. Sửa: thang quyết theo **p90** (cùng ngưỡng 25/35/45/50 ms;
   p99 vẫn xuất `hp_sim_tick_ms_p99` và `lastP99`). Test: 1 tick 70 ms mỗi giây (p50 12 ms) → giữ L0; 20 % tick > 35 ms →
   lên. Kết quả: ramp 1.200 vào đủ 100 % (trước: 74–76 %), không còn L4 ở 1.200 CCU.
7. **Chi phí gửi trên Windows** (không sửa được trong mã, ghi lại): profile `--cpu-prof` ramp 1.200 → `send` của uWS
   chiếm 72 % thời gian tick (AOI 17 %). Đo riêng (`sendbench.mjs`, 600 socket, 160 B): **Windows 14–18 µs/lần gửi**
   (`ws` cũng 16 µs), **Linux trong container 3,5 µs**. Bản thật chạy trong Docker (Linux) nên phần này nhẹ hơn ~4×;
   thêm luồng gửi riêng (uWS đa luồng) là việc của giai đoạn sau nếu cần > 1.000 CCU trên một máy.

### 6.5 Số đo — kịch bản → mục tiêu SPEC §3.4 so với đo được (máy chủ dự án, 15/10/2026)

Máy: Ryzen AI 9 HX 370 (24 luồng), 31 GB, Windows 11, Node 24.15; máy chủ gộp chạy **thẳng trên Windows** (uWS,
Postgres 17 trong Docker `127.0.0.1:55437`, `INVITE_REQUIRED=false`) trừ khi ghi "Docker"; bot chạy cùng máy (tiến trình
con, ~7–9 % một lõi / 100 bot). Mọi lần > 300 bot hoặc > 60 s chạy dưới `tools/qa/gpulock.mjs`. Báo cáo đầy đủ
(`report.md/json`) trong scratchpad `mp/integ/run/*` (không commit). Máy đồng thời chạy luồng việc đồ hoạ và ứng dụng
khác của chủ dự án → số tick phụ thuộc giờ đo (cùng kịch bản ramp: p50 12–19 ms tuỳ lúc).

| Kịch bản | Mục tiêu | Đo được | Kết quả |
|---|---|---|---|
| smoke 50 × 60 s | 0 lỗi giải mã, CORRECT trung thực < 2/phút | 50/50 vào; 0 lỗi; 0 CORRECT; tick p50 0,8 / p99 2,5 ms; snapshot p95 35 B; RSS 89 MB; RTT p50 1,4 ms; event-loop p99 17,8 ms (sàn timer Windows ~16 ms) | ĐẠT |
| ramp 0 → 1.200 (5 phút) + giữ 5 phút | tick p99 < 25 ms; snapshot p95 < 1.100 B; RSS < 1,5 GB; CORRECT < 2/phút; 0 lỗi giải mã | 1.200/1.200 vào (100 %); 0 lỗi; **0 CORRECT**; snapshot p95 278 B (max 680, trần 96 không vượt); RSS 243 MB; xuống mỗi khách TB p50 1,4 KB/s (đỉnh 5 s max 3,7 KB/s); resume ngẫu nhiên 192/192. **tick p50 19 ms, p99 69–73 ms; event-loop p99 89–141 ms**; thang L0→L1→L2→L1 (không L4) | ĐẠT trừ **tick p99 / event-loop p99 (TRƯỢT)** — xem 6.4 mục 6–7 |
| ramp 1.200 — **Docker** (đường bản thật: container Linux, uWS, Postgres container) | như trên | 1.200/1.200 (100 %); 0 lỗi; 0 CORRECT; snapshot p95 548 B (max 1.067); RSS 211 MB; đỉnh 5 s max 7,4 KB/s; tick p50 16 ms, **p99 80–83 ms**; thang tới L2 (không L4). Lần chạy trước (thang p99 cũ, máy rảnh hơn): p50 8 ms, p99 47 ms, L4 ở 880 CCU → lý do mục 6.4.6 | TRƯỢT tick p99 (nhiễu máy) |
| hotspot 300 ở quảng trường Nhà hát | trần 96 giữ; không khách > 12 KB/s | bản ghi/snapshot p50 85, **max 96**; đỉnh 5 s max **9,0 KB/s**, 0 khách > 12 KB/s; tick p50 6,4 / p99 12,8 ms; 0 CORRECT (sau sửa 6.4.2) | ĐẠT |
| stress 2.000 (1,7 × trần) | thang lên đúng thứ tự; không sập; hàng đợi chạy | thang 1→0→1→2 (từng bậc); /healthz ok cuối; 1.200 vào (đúng trần), 800 xếp hàng (6.743 lượt hỏi), **0 SERVER_FULL** (sau sửa 6.4.4; trước: 10); 0 CORRECT; RSS 272 MB | ĐẠT |
| reconnect 1.000 (rớt cùng lúc, nối lại 0,5–30 s) | 100 % giữ đúng netId | **1.000/1.000** resume cùng netId; bắt tay resume p50 4,5 / p95 31 / max 126 ms | ĐẠT |
| abuse 200 (14 lớp tấn công + 40 quan sát) | mỗi lớp bị chặn/đóng ≤ 1 s; speed-hack ≥ 99 % | 14/14 lớp 100 % trong hạn: bad_opcode/truncated/text_frame → 1008 (~155 ms), oversize → đóng (1 ms), flood_ping/flood_state → 4006 (0,7–0,8 s), chat_spam → CHAT_REJECTED (26 ms), **speed_hack 100 % phát hiện, p50 453 / max 555 ms** (trước sửa 6.4.1: max 1,5 s), teleport → CORRECT (1 ms), vé giả / vé dùng lại → AUTH_FAILED, proto 99 → RELOAD, không HELLO → đóng ở 10,1 s; lách lọc chat: **0 câu lọt nguyên văn**, câu không bị chặn thì bị che | ĐẠT |
| netem-lite 300 (30 % bot +80 ± 30 ms, mất 2 %) | CORRECT trung thực < 2/phút | 300/300; 0 CORRECT (cả bot netem); RTT bot netem p50 186 / p95 511 ms; snapshot max 1.094 B; tick p99 12,5 ms; resume 39/39 | ĐẠT |
| Quick tunnel (20 bot qua `wss://*.trycloudflare.com`, container cloudflared) | chạy được, ghi RTT | 20/20 vào; 0 lỗi; 0 CORRECT; **RTT PING p50 57,9 / p95 62,7 / p99 66,5 ms**; mở WS p50 159 ms; auth p50 83 ms; join p50 75 ms; qua tunnel `/healthz` 200, `/admin` và `/metrics` 404; tunnel bật 90 s rồi tắt; URL không ghi lại | ĐẠT |
| Docker: compose up → /healthz, migration, phiên bot | | `uWS: OK` lúc build; migration 001, 010, 020–023, 030 áp dụng trên Postgres 17; /healthz `transport uws, db ok`; 20 bot qua container: 20/20, 0 lỗi, event-loop p99 **5,9 ms** (Linux); admin từ máy 200 (token) / 401 (không), từ mạng `edge` và từ container khác trên `hostlink` **403**; `trang-thai.ps1` báo mọi cổng chỉ 127.0.0.1; `tao-ma-moi.ps1` tạo mã OK; `tat-may-chu.ps1` 6–8 s | ĐẠT |
| Trang quản trị trong 1 Chrome (khoá GPU) khi 250 bot đang chơi (Docker) | ảnh chụp, 0 lỗi | 13 ảnh (đăng nhập sai/đúng, tổng quan + bản đồ 250 chấm, báo cáo, người chơi, mã mời, thông báo, bộ lọc, mạng, nhật ký, điện thoại 390 px), **0 lỗi JS / console / CSP**, không cuộn ngang | ĐẠT |
| `npm test` (PGlite) · `npm run test:pg` (Postgres 17) | xanh | **126 xanh + 1 bỏ qua** (pg_boot cần Docker) · **40/40** (db, pg_boot, core_auth, core_session, integ, safety_chat, safety_admin) | ĐẠT |

**Đọc bảng tick**: trên máy này p99 của tick và event-loop bị chi phối bởi (1) "khựng" ~1 Hz của chính máy (6.4.6) và
(2) chi phí `send()` của Windows (6.4.7). Tải thật của máy chủ thấy ở p50 (8–19 ms / 50 ms ngân sách ở 1.200 CCU) và CPU
tiến trình (55–70 % một lõi). Buổi thử kín (vài chục người) cách xa mức này; muốn khẳng định 1.000+ CCU với p99 < 25 ms
cần đo trên máy chủ Linux riêng (VPS) — số trên đây là cận trên của máy chủ cùng máy với bot.

### 6.6 Việc còn mở (cho chủ dự án / giai đoạn sau)

- **Tick p99 < 25 ms ở 1.200 CCU chưa đạt trên máy này** (6.5). Hướng: đo trên VPS Linux; nếu cần > 1.000 CCU trên một
  máy: tách gửi snapshot sang luồng uWS riêng (`uWS.App` mỗi luồng + phân phiên), hoặc giảm số lần `send` (gộp NAMES đã
  làm; snapshot rỗng của người đứng yên một mình có thể giảm còn 2 Hz).
- **Chất lượng khi đông người mới**: tài khoản mới đều xuất hiện ở 8 điểm → cụm dày lúc mở cửa (reconnect 1.000 tài khoản
  mới: AOI chạm trần 96 ở nhiều điểm cùng lúc). Có thể rải điểm xuất hiện rộng hơn khi đông.
- `ADMIN_DENY_CIDRS` / `ADMIN_ALLOW_CIDRS` (S5) và `ADMIN_ALLOW_IPS` / `ADMIN_ALLOW_HOSTS` / `CHAT_LOG_DAYS` (S3) vẫn đọc
  từ `process.env` (config.js của nền móng chưa có khoá) — hoạt động đúng trong Docker và khi chạy tay; chuyển vào
  `config.js` khi nền móng mở lại.
- Danh sách từ của bộ lọc chat cần người Việt bản ngữ duyệt sau buổi đầu (§3.9).
- Named tunnel (tên miền riêng) chưa thử thật — chưa có tên miền (§5.6).
- `server/test/core_move.test.js` có chú thích bị lỗi mã hoá ký tự (mojibake `â†’`) từ trước — vô hại, nên sửa khi S2 mở lại.
- Harness bot: `stress` có 931 + 695 refresh 401/409 ở lần chạy cũ do bot làm mới token mỗi lần hỏi hàng đợi → nay giữ
  access token 15 phút như client thật; lần chạy cuối 0 lỗi refresh.

---

## 7. Vòng sửa 1 (fixer, 15/10/2026) — 29 phát hiện của 3 người kiểm tra (an ninh, netcode, an toàn + vận hành)

Mỗi mục: nguyên nhân gốc → cách sửa → test hồi quy (`server/test/fix1_regress.test.js`, một test cho mỗi phát hiện, chạy cả
trong `npm test` lẫn `npm run test:pg`). Các mục cũ ở §2.4, §2.5, §2.7, §3, §5 được thay bằng nội dung dưới đây khi khác.

### 7.1 Ngân sách thời gian mới (NET-1, NET-3, NET-4) — `js/shared/move.js`

Nguyên nhân gốc: (a) 5 s "học" sau mỗi reset cho `base` đi theo offset **không giới hạn**, và RESUME gọi `reset` → mỗi lần
resume mở lại cửa sổ học (đồng hồ ×30 đi 262 m trong 4,5 s, lặp vô hạn); (b) mỗi vi phạm TIME đặt lại `base` 100 ms dưới
mẫu gian → đồng hồ nhanh tới ~1,19× không bao giờ bị CORRECT và cộng thêm vào độ nới 1,2×; (c) trần "trễ +200 ms sau 10 s"
nâng `base` lúc bufferbloat kéo dài, nên khi hàng đợi xả, người chơi trung thực bị chấm như đồng hồ nhanh.

Mô hình mới:
- Không còn cửa sổ học tự do. Mẫu đầu sau reset (vào mới / takeover = trang mới, gốc đồng hồ mới) đặt `base`.
- `base` chỉ hạ theo trôi 2 ms/s; phần hạ sâu hơn trừ vào **xô tha thứ** mỗi phiên (`FORGIVE_BURST_MS` 2.000 ms, nạp
  `FORGIVE_PER_S` 10 ms/s = 1 %). Xô **không** được nạp lại khi reset/RESUME (vòng takeover không lấy thêm được).
- **Thời gian hiệu dụng** `E = min(C, serverMs − base + 100 ms)` thay cho đồng hồ client trong cửa sổ quãng đường: đồng hồ
  nhanh không còn mua thêm quãng đường ngoài phần đã tha → nó tự vượt cửa sổ SPEED và bị CORRECT. Đo (`learn_exploit`
  của người kiểm tra, mô hình chạy ở giới hạn nới): ×1,1 / 1,15 / 1,19 trong 300 s → ≤ 8,6 m/s (trung thực ở giới hạn nới
  8,4 m/s; trước sửa 9,27 m/s ở ×1,19); ×1,19 trở lên bị CORRECT rồi kick. Đồng hồ ×5 / ×30 ngay sau reset: bị
  CORRECT/kick, quãng đường ≤ trung thực + phần tha (trước: 262 m / 4,5 s, 0 CORRECT).
- Điểm TIME vẫn được tính (một lần mỗi 200 ms "đi trước" MỚI, mốc chấm điểm riêng `sbase`) — chỉ để phát hiện; một gói đầu
  bị kẹt > 2 s của người trung thực tốn vài điểm và tối đa 1 CORRECT, không bao giờ một chuỗi.
- Trần tín dụng trễ `LAG_BANK_MS` = **2,5 s** (thay +200 ms của SPEC — lệch có chủ ý): bufferbloat 1–2,5 s kéo dài rồi xả
  không còn bị chấm. "Tích thời gian" bằng đồng hồ chậm rồi nhanh bị chặn ở 2,5 s × vmax một lần, không tăng tốc độ trung
  bình. Bản mô phỏng `honest_net` của người kiểm tra: 11/11 hồ sơ mạng 0 vi phạm, 0 CORRECT (trước: bloat 2 s → TIME 7,
  CORRECT 2).
- RESUME **không** reset bộ kiểm (giữ mốc thời gian, cửa sổ 1 s, xô tha thứ): client phải giữ đồng hồ `clientMs` qua một
  lần nối lại (cùng trang; bot đã đúng như vậy). RESUME tính vào hạn mức `helloAccount` (1/s, burst 10) như HELLO có vé.
- Takeover bằng vé (trang mới) bắt đầu ĐÚNG tại avatar đang sống: **không** cộng thưởng mẫu đầu 15 m + 1 s (trước: vòng
  takeover 0,5 lần/s cộng ~15 m/s). Vào mới (avatar chưa có trong thế giới) giữ thưởng (lệch điểm xuất hiện).
- Bot: thêm lớp tấn công `clock_dilation` (đồng hồ ×3, vị trí "trung thực" theo đồng hồ đó) và `resume_loop` (×5 + rớt +
  RESUME mỗi 1,5 s); hạn phát hiện 2 s cho hai lớp này (xô tha thứ 2 s là thiết kế) — `bots/lib/report.mjs abuseLimitMs`.

### 7.2 CORRECT mất khi rớt mạng (NET-2), NAMES sau resume (NET-10), backpressure (NET-11)

- `Validator.reset` không còn được gọi khi RESUME nên `pending` sống qua resume; `attach(resumed)` gửi lại
  `CORRECT(SERVER_MOVE, epoch hiện tại)` ngay sau `SYSTEM RESUMED` nếu còn chờ. `onStale` khi **không** có gì chờ (lệch
  trạng thái) cũng gửi lại CORRECT ngay (và đếm như một lần chờ) — không bao giờ đứng hình im lặng.
- Resume xoá `aoi.namesSent` + `pendingNames`: keyframe resume ENTER lại mọi slot nên mỗi tên được gửi lại một lần
  (~30 B/người thấy).
- Bỏ snapshot vì `bufferedAmount > 16 KB` **không** còn ép keyframe (aoiStep không chạy → trạng thái AOI vẫn khớp client;
  P1 là bản ghi tuyệt đối). Keyframe chỉ còn ở READY và RESUME. Lệch có chủ ý so với SPEC §3.2 ("lần sau là keyframe").

### 7.3 AOI đẳng hướng (NET-5), độ cao (NET-6), ngồi sau (NET-7)

- Ứng viên AOI lấy từ **mọi ô giao với hình vuông [x ± (rKeep + HYST)]** của vị trí thật người xem
  (`js/shared/grid.js cellsInRange`, ≤ 7×7, thường 4×4) thay cho 3×3 ô quanh ô có trễ (chỉ bảo đảm ~112 m). `world.forNear`
  (chat 40 m, ngồi sau) dùng cùng cách. Test: thực thể ở R_NEAR − 3 m và R_FAR − 2 m thấy được từ mọi vị trí/hướng.
- `y` của STATE được **kẹp** trước khi người khác thấy (`move.js clampY`): mặt đất (`groundHeight`, gồm mặt cầu phố) ±
  1,5 m (+ đỉnh nhảy 0,81 m ở chế độ AIR); trong hành lang cầu / đường trên cao (`onBridge`: BRIDGE_WAYS, ELEVATED_RI — nhịp
  HVT, nút xoắn) mọi độ cao ≥ đất − 1,5 m (độ cao mặt cầu chưa mô hình hoá trong js/shared); thuyền ≤ 3,5 m. Kẹp, không phạt
  (không CORRECT oan khi mặt nền client hơi khác); metric `hp_y_clamped_total`. **Gia tốc chưa kiểm** (ARCH §12 mục 3) —
  header `validate.js` đã sửa cho đúng; cửa sổ 1 s / 300 ms giới hạn phần lợi.
- Ngồi sau: bán kính = 4 m + vmax(xe) × (tuổi mẫu nhận cuối của người lái + của người ngồi, mỗi cái ≤ 2 s). Tài xế bị kẹt
  TCP 1,5 s cách 20 m vẫn hợp lệ; tài xế tươi cách 20 m thì không.

### 7.4 Thang suy giảm thấy độ trễ vòng lặp (NET-8) và giá trị số đo (NET-9)

- Giá trị quyết định = max(p90 thời lượng tick, **p90 độ trễ BẮT ĐẦU tick − 16 ms**). `app.timers.loop` truyền `lateMs`;
  `DegradeLadder.observeLate`. 16 ms = một nhịp timer Windows (vòng 20 Hz rảnh trễ p50 ~7, p99 ~15 ms). Log/metric:
  `decide`, `tickP90`, `lateP90`. Lệch ARCH §5 (p99 thời lượng tick) có chủ ý, ghi tại đây.
- Đọc số: trên Windows `event-loop p99` có sàn ~16 ms (độ phân giải timer), nên tiêu chí "< 20 ms" chỉ còn ~4 ms thật. Các
  "khựng 1 Hz" chỉ xuất hiện khi chạy tải (người kiểm tra: khoảng cách 936 ms lúc tải, 2.860 ms lúc rảnh) → **không** còn
  coi là nhiễu của máy đã được chứng minh; p99 tick ở 1.200 CCU là cận trên khi bot và máy chủ chung máy, cần đo lại với bot
  ở máy khác trước khi kết luận (xem 7.9).

### 7.5 Hàng chờ / chỗ giữ (SEC-1 = NET-12)

`queue.reserve` giữ **một** chỗ mỗi tài khoản (vé mới thay vé cũ; `release` theo nonce chỉ xoá nếu còn là chỗ hiện tại);
chỗ của chính tài khoản được tính là trống khi nó hỏi lại (không tự xếp hàng sau mình). Test: 1 tài khoản hỏi 8–15 vé → 1
chỗ; tài khoản khác vẫn vào.

### 7.6 An ninh (SEC-2..7)

- **Báo cáo hùa (SEC-2 = SO-5)**: báo cáo `counts` (tính vào tự khoá) khi có **bằng chứng** (dòng `chatRef` của người bị
  báo cáo trong 10 phút, hoặc một dòng đã giao, không ẩn, trong 60 m quanh người báo cáo trong 10 phút); đếm người khác nhau
  theo tài khoản VÀ theo IP công khai (/64; IP riêng/loopback không gộp). **Đợt 0 D0-6 đổi:** người báo cáo MỚI (< 1 ngày /
  < 30 phút chơi) có bằng chứng nay ĐƯỢC TÍNH (cột `reporter_trusted` ghi ai tin cậy theo định nghĩa cũ); trong số người
  được tính có ≥ 1 người tin cậy → thang cũ (tối đa mute 24 h, không bao giờ ẩn tin), KHÔNG ai tin cậy → LUÔN chỉ bậc 1
  (mute 10 phút) và mọi báo cáo được tính của đích đặt `escalated = true` (lên đầu hàng chờ + Telegram). Mọi báo cáo vẫn
  vào hàng chờ. "Bỏ qua" một báo cáo gỡ luôn khoá tự động mà nó gây ra. Migration `024_report_evidence.sql` (`evidence`,
  `counts`, `reporter_ip`, `hits`, `purged_at`).
- **Mạng của container game (SEC-3)**: game chỉ còn trên mạng internal (`edge`, `backend`, `adminlink` mới). Container
  **portal** (`server/ops/portal.mjs`, cùng ảnh nhưng chỉ chạy bộ chuyển TCP tối giản, read-only, non-root, 1 CPU / 128 MB /
  64 pid, restart no) là container DUY NHẤT trên `hostlink`: giữ `127.0.0.1:9100/9101` và một lối ra cố định
  `portal:8443 → api.telegram.org:443`. `ADMIN_ALLOW_IPS = HPMP_PORTAL_IP/32` (địa chỉ cố định trên `adminlink`).
  Cảnh báo Telegram đi `TELEGRAM_VIA=portal:8443` (https.request với `servername: api.telegram.org`, kiểm chứng chỉ đầu-cuối).
- **Khôi phục (SEC-4)**: mã sai định dạng bị từ chối TRƯỚC mọi hạn mức; `recoverGlobal` chỉ còn cảnh báo (không chặn);
  recover/guest theo IP gộp /48.
- **Mã khôi phục (SEC-5)**: lưu `HMAC-SHA256(RECOVERY_PEPPER, mã)` (`recovery_hash_v = 2`, migration `011_recovery_pepper.sql`);
  `RECOVERY_PEPPER` là bí mật mới trong `server/.env` (tự sinh; `chung.ps1` kiểm). Dòng cũ (sha256 trần) được nâng cấp ở lần
  khôi phục thành công kế tiếp. Bản sao lưu chép sang thư mục khác: cảnh báo khi trông giống thư mục đám mây; VAN_HANH §8.
- **Giữ dữ liệu (SEC-6)**: job purge (6 giờ/lần, thêm một lần 10 s sau khởi động) xoá theo bảng §10.7: `chat_log` quá 14 ngày
  (`CHAT_LOG_DAYS`); `context` của báo cáo đã xử lý/bỏ qua quá `max(CHAT_LOG_DAYS, 30)` ngày; `context` của MỌI báo cáo —
  kể cả đang mở — quá 90 ngày (`purged_at`); báo cáo bỏ qua quá 90 ngày; báo cáo đã xử lý quá 365 ngày (chỉ còn siêu dữ
  liệu); `sanctions` giữ (không có chữ chat). `playtime_daily` quá 30 ngày do dịch vụ `playtime` dọn.
- **IPv6 / socket chưa HELLO (SEC-7)**: `ipKey` mở rộng IPv6 đầy đủ (`net.isIPv6` + phân tích; IPv4-mapped → IPv4) rồi
  gộp theo /64 (mặc định) hoặc /48 (pool socket chưa HELLO, recover, guest, /probe); socket chưa HELLO gửi bất kỳ tin nào
  ngoài PING/HELLO bị đóng 1008 ngay. **Chưa làm**: "connect token" HMAC trong `Sec-WebSocket-Protocol` để chỉ tài khoản đã
  đăng nhập mới chiếm được pool — rủi ro còn lại ghi trong VAN_HANH §13.
- Phụ: giới hạn `/v1/chat/*` dùng token bucket có trần bộ nhớ (trước: `Map.clear()` khi > 50k khoá → reset hạn mức của
  mọi người); `/probe` và `/v1/netprobe` gộp IP (/48, /64), hạn mức theo IP chạy trước hạn mức toàn máy; router không còn
  500 khi `%` hỏng; hành động quản trị có thời hạn bắt buộc nhập số ngày (ô trống từng = cấm VĨNH VIỄN).

### 7.7 An toàn trẻ em và bộ lọc (SO-1..7)

- **Dụ dỗ leo thang (SO-1)**: trong 10 phút mỗi tài khoản có MỘT báo cáo lọc đang mở; mọi dòng bị đánh dấu sau đó được
  **nối vào** (`hits`, lý do, chính dòng đó vào `context`) thay vì bị bỏ. Từ lần dò thông tin cá nhân thứ 2 → cảnh báo
  Telegram `grooming`. Trang quản trị: nhãn "AN TOÀN TRẺ EM — xem trước", "N lần bị đánh dấu", cờ an toàn luôn xếp đầu.
- **Số điện thoại lách (SO-2)**: chữ giống số trong token có chữ số (`l2`, `o9l2З4S6789`: o→0, i/l/|→1, z→2, s→5, b→6,
  g/q→9), số đếm tiếng Anh (`zero … nine`), số đếm dính chữ số (`khong9mot2…`, `0nine1two…`), và **số tách nhiều dòng**:
  dịch vụ chat giữ chữ số của ≤ 4 dòng "nhiều số" trong 60 s và kiểm chuỗi ghép (`isPhoneDigits`: 0/84 + 8–10 số, ≥ 3 chữ số
  khác nhau) → chặn + cờ.
- **Tự hại + chữ tục (SO-3)**: dòng bị chặn vẫn trả `support` → gateway gửi `EVENT SUPPORT_LINE` TRƯỚC `CHAT_REJECTED`;
  không tính lỗi (strike) cho dòng có ý tự hại.
- **Xử phạt không đóng cờ an toàn (SO-4)**: hành động trên một báo cáo chỉ đóng các báo cáo NGƯỜI CHƠI đang mở về người đó;
  báo cáo của bộ lọc (tự hại, dò hỏi…) giữ mở.
- **Bộ lọc (SO-6, SO-7)**: (a) `dịt` (giữ dấu thanh, đ→d) = lách `địt` trừ khi chính từ có dấu đó vô hại (`dĩ`, `cút`);
  (b) chữ cách quãng có dấu (`đ ị t m ẹ`) chạy cả so khớp "dính trong từ"; (c) dòng token chưa ghép chữ đơn được so khớp
  thêm (`nhà e ở đâu`, `m ở quận nào`); (d) `~`/`_` cho phép số tiền chen giữa (`nạp 50k thẻ`, `free 1000 kc`);
  (e) danh sách: tự hại có từ chen (`tớ chỉ muốn chết`), dụ dỗ (`bật cam`, `đừng nói với bố mẹ`, `bí mật … đứa mình`, `ở nhà
  1 mình`…), tục/tình dục/miệt thị/lừa đảo/giả danh quản trị theo danh sách người kiểm tra; tên mạng xã hội bị viết lách
  (`za.lo`, `z@lo`) = chia sẻ liên hệ. Dương tính giả: thêm `allow.txt` (`ức hiếp`, `hiếp đáp`, `vú nuôi`, `bà vú`, `đồ bóng
  đá/chuyền/rổ`, `mẹ/bố mày gọi/bảo/đón…`), bỏ `vđ` khỏi `mild.txt`. Tên nhân vật: từ cấm ngắn + số (`BQT01`) và tên mạng xã
  hội + ≥ 3 số (`Zalo09123`) bị từ chối. 142 câu lách + 142 câu vô hại MỚI của người kiểm tra đã nhập vào
  `test/fixtures/chat_bad.txt` / `chat_ok.txt`. Đo: câu lách mới bắt **96,5 %** (trước 52,8 %), câu vô hại mới dương tính
  giả **1,4 %** (2 câu bị CHE: `vl` = vật lý, `cl` = chất lượng; trước 5,6 % gồm chặn + cảnh báo `hate`); toàn bộ corpus:
  bắt 97,7 % (469/480), câu thường qua 99,7 % (672/674). Còn lọt: `kb zép`, `kênh yt … hp3dvn`, `3//`, hẹn gặp ở cổng
  trường, `mai đi chơi với anh không` (cố ý không bắt: câu rủ chơi thường gặp).

### 7.8 Vận hành (SO-8..10)

- **Không tự bật lại sau khi khởi động lại máy (SO-8)**: `restart: "no"` trong khuôn `x-hardening` (portal, tunnel, quick
  tunnel, backup); game và db `on-failure:5` (chỉ dựng lại khi sập lúc đang chạy; nếu Docker dựng lại chúng sau khi khởi
  động lại máy thì không ai tới được vì portal/tunnel không bật). Đường vào luôn qua `mo-may-chu.ps1` (tệp đánh dấu GPU +
  giữ máy thức).
- **Cửa sổ script (SO-9)**: `chung.ps1 Wait-Dong/Exit-Ops` — mọi script của chủ dự án dừng chờ Enter khi tiến trình cha là
  Explorer (nhấp phải → Run with PowerShell); không dừng trong cửa sổ PowerShell sẵn có, `HPMP_TEST=1`, `HPMP_NO_PAUSE=1`.
- **Tunnel tạm (SO-10)**: sau khi có URL, `mo-may-chu.ps1 -TamThoi` hỏi DNS công cộng `1.1.1.1` (KHÔNG qua modem, để không
  "đầu độc" bộ nhớ phủ định của modem) tới khi tên phân giải được (≤ 90 s), đợi thêm 10 s rồi mới in địa chỉ.

### 7.9 Số đo vòng sửa 1 (máy chủ dự án, 15/10/2026, cổng 9175/9176, Postgres 17 `127.0.0.1:55441`, bộ `hpmp-fix`)

Máy chủ chạy thẳng trên Windows (uWS) với Postgres 17 Docker, `INVITE_REQUIRED=false`; mọi kịch bản chạy dưới
`tools/qa/gpulock.mjs`; bot cùng máy (tiến trình con). Báo cáo đầy đủ: scratchpad `mp/fix1/run/*` (không commit).

| Kịch bản / kiểm tra | Đo được (vòng sửa 1) | Kết quả |
|---|---|---|
| smoke 50 | 50/50; 0 lỗi giải mã; 0 CORRECT; tick p99 2,75 ms; snapshot p95 71 B; RSS 89 MB; event-loop p99 18,8 ms | ĐẠT |
| abuse 200 (16 lớp, thêm `clock_dilation`, `resume_loop`) | 16/16 lớp 100 % trong hạn; speed_hack 46/46, p50 462 / max 611 ms; **clock_dilation 11/11 CORRECT, p50 1.376 / max 1.505 ms** (hạn 2 s); **resume_loop 9/9 CORRECT, p50 790 / max 849 ms**; lách lọc: 0 câu lọt nguyên văn | ĐẠT |
| reconnect 1.000 (resume giữ bộ kiểm) | **1.000/1.000** đúng netId; bắt tay resume p50 4,5 / p95 47,5 / max 267 ms; **0 CORRECT** cho bot trung thực sau resume | ĐẠT |
| netem-lite 300 | 300/300; 0 CORRECT (90 bot netem: max 0/phút); RTT netem p50 186 / p95 511 ms; resume 36/36 | ĐẠT |
| ramp 0 → 1.200 + giữ 5 phút | 1.200/1.200 vào; 0 lỗi; **0 CORRECT**; snapshot p95 242 B; RSS 207 MB; resume 186/186; tick p50 18,7 ms, **p99 70–78 ms; event-loop p99 84–229 ms**; thang **L0→L1→L2→L3→L4 (10 s)→L3→L2→L3→L2** — thang giờ THẤY độ trễ vòng lặp (trước: L1–L2 với cùng tải) | ĐẠT trừ tick / event-loop p99 (TRƯỢT như trước, xem 7.4) |
| e2e của người kiểm tra: đồng hồ ×10 + RESUME lặp (`e2e_learn`) | vòng 0: **18 m trong 4,5 s, 3 CORRECT** rồi bị kick (trước: 262 m, 0 CORRECT, lặp vô hạn) | ĐẠT |
| e2e: CORRECT mất + RESUME (`e2e_lostcorrect`) | CORRECT được gửi lại (5 lần) rồi kick client không áp dụng (trước: 0 lần, đứng hình vĩnh viễn) | ĐẠT |
| attack harness (an ninh): 1 tài khoản hỏi /v1/join 15 lần | chỗ giữ **1** (trước 10); tài khoản khác nhận vé | ĐẠT |
| Docker (bộ `hpmp-fix`, 9175/9176, ảnh build mới) | `mo-may-chu.ps1 -TestMode` 26 s; migration 001, 010, **011**, 020–023, **024**, 030 trên Postgres 17; /healthz qua portal: uws, db ok; 20 bot qua portal 20/20, 0 CORRECT, tick p99 0,93 ms, event-loop p99 5,9 ms | ĐẠT |
| Docker: container game KHÔNG ra được mạng nhà (SEC-3) | từ game: `host.docker.internal:54321` EAI_AGAIN, `192.168.1.1` ENETUNREACH, gateway hostlink ENETUNREACH, `https://example.com` EAI_AGAIN; `db` tới được; Telegram qua `portal:8443`: HTTP 302, chứng chỉ CN `api.telegram.org`; admin từ mạng `edge` 403, từ máy (qua portal) 401 không token / 200 có token; cổng game `/admin` 404 | ĐẠT |
| Docker: quick tunnel qua mạng mới + đợi DNS (SO-10) | `-TamThoi` 21 s (DNS 1.1.1.1 có ngay); qua tunnel `/healthz` 200, `/admin` `/metrics` `/admin/api/live` 404; `khoa-khan-cap` 1,9 s; `tat-may-chu -XoaDuLieuThu` 7,3 s, không còn gì nghe 9175/9176 | ĐẠT |
| Bộ lọc: 142 câu lách MỚI / 142 câu vô hại MỚI của người kiểm tra | bắt 96,5 % (trước 52,8 %); dương tính giả 1,4 % (chỉ CHE, trước 5,6 % gồm chặn) | ĐẠT |
| `npm test` (PGlite) · `npm run test:pg` (Postgres 17, `hpmp-fix:55441`) | **147 xanh + 1 bỏ qua** (148) · **61/61** (thêm `fix1_regress.test.js`) | ĐẠT |

### 7.10 Còn mở sau vòng sửa 1

- Connect token cho `/play` (SEC-7) — chưa làm; pool socket chưa HELLO vẫn có trần toàn máy 5.000 (giới hạn theo /48).
- Kiểm gia tốc (ARCH §12 mục 3) — chưa làm; độ cao mặt cầu nâng chưa mô hình hoá trong `js/shared` (cho mọi độ cao trong
  hành lang cầu).
- Quick tunnel vẫn chuyển mọi đường dẫn tới `game:9100` (cổng game trả 404 cho /admin, /metrics — đã kiểm); named tunnel có
  ingress 4 đường dẫn.
- Mã khôi phục vẫn vĩnh viễn; chưa có "đổi mã + đăng xuất thiết bị khác" sau khi khôi phục.
- `/v1/chat/filter` vẫn công bố mọi danh sách (cũng có trong repo công khai).
- Bộ lọc: các câu còn lọt ở 7.7; danh sách cần người Việt bản ngữ duyệt sau buổi đầu.
- Ramp 1.200 cần đo lại với bot ở máy khác (NET-9) trước khi kết luận về p99 tick.

## 8. Vòng sửa 2 (fixer, 15/10/2026) — 4 phát hiện của người kiểm chứng (ramp/reconnect/độ sạch số đo/NET-4)

Mã: `server/src/game/sim.js`, `server/src/app.js` (`timers.loop` có `external`), `server/src/metrics.js`, `server/src/config.js`
(`TICK_SLICE_MS`), `js/shared/move.js` (`MOVE.LONG_MS`), `server/bots/{run,worker}.mjs`, `server/bots/lib/{report,metrics}.mjs`.
Test hồi quy: `server/test/fix2_regress.test.js` (7 test, chạy trong `npm test`). Báo cáo đầy đủ: scratchpad `mp/fix2/run/*`
(không commit). Phần dưới thay cho các đoạn tương ứng ở §6.4 mục 6, §7.4 và §7.9 khi khác.

### 8.1 Độ trễ vòng sự kiện (scenario:ramp-eventloop) — đo cho đúng, rồi mới giảm

**Nguyên nhân gốc 1 — số đo sai.** `hp_eventloop_delay_*` lấy từ `perf_hooks.monitorEventLoopDelay({resolution: 5})`: nó ghi
**khoảng cách giữa hai lần chạy của một timer 5 ms**, tức là gồm chính 5 ms đó và, trên Windows, lượng tử timer hệ thống
15,6 ms. Đo trên máy chủ dự án: một tiến trình Node **rảnh hoàn toàn** đọc p50 15,5 ms / p99 16,6 ms; một vòng bận 19 ms mỗi
50 ms đọc p99 30,4 ms (= 19 ms + một lượng tử) — các con số "event-loop p99 30–34 ms" của ramp phần lớn là đồng hồ Windows.
**Sửa**: `metrics.js startLagProbe` — một worker thread nhỏ gửi đồng hồ (`process.hrtime`, cùng đồng hồ đơn điệu với luồng
chính) mỗi 5 ms; luồng chính ghi (lúc nhận − lúc gửi) = **thời gian một sự kiện từ bên ngoài phải chờ** — đúng điều một tin
WebSocket của người chơi trải qua. `hp_eventloop_delay_p50/p99_ms` = phân vị trên mẫu **10 s gần nhất** (trên Windows worker
chỉ thức 64 lần/s nên cửa sổ 2.048 mẫu dài ~30 s và giữ khựng lúc khởi động quá lâu); `_max_ms` = lớn nhất giữa hai lần đọc;
histogram `hp_eventloop_lag_ms` cho Prometheus. Số cũ vẫn xuất, đã trừ độ phân giải: `hp_eventloop_timer_delay_{p50,p99}_ms`.
Kiểm chứng (`fix2/probe_idle.mjs`): rảnh → probe p50 0,11 / p99 0,27 ms (timer cũ 10,5 / 11,6 ms sau khi trừ 5 ms); khối 4 ms
mỗi 50 ms → p99 4,2 ms; khối 19 ms → p99 19,2 ms (timer cũ 30,4). Đối chiếu khi tải: probe p99 khớp RTT PING→PONG p99 của
bot (ramp 1.200: probe 116–159 ms, RTT p99 130 ms) — số mới là độ trễ thật, không phải số "đẹp" hơn.

**Nguyên nhân gốc 2 — tick là một khối đồng bộ.** Ở 1.200 CCU một tick (≈ 600 snapshot) chạy 14–23 ms liền một mạch, phần lớn
là `send()` của uWS (Windows 14–30 µs/lần); mọi STATE/PING/HTTP đến trong lúc đó phải chờ hết khối. **Sửa**: tick **chia lát**
(`sim.js tickSliced`): mỗi lượt vòng sự kiện làm tối đa `TICK_SLICE_MS` (mặc định 4 ms, `server/.env`) việc snapshot rồi
`setImmediate`; danh sách phiên của tick chốt lúc bắt đầu, phiên rời đi giữa chừng (`_ai = -1`) bị bỏ qua; nếu tick kế tiếp
đến hạn khi các lát chưa xong thì phần còn lại chạy đồng bộ trước (`hp_sim_tick_overrun_total`). Thời lượng tick đưa vào thang
suy giảm và `hp_sim_tick_ms` = **tổng các lát** (việc thật; `timers.loop(..., {external: true})` + `handle.record(ms)`); thời
gian thực từ snapshot đầu → cuối: `hp_sim_tick_span_ms`. `TICK_SLICE_MS=0` = như cũ (một mạch).
A/B cùng phiên, cùng máy (ramp 600 CCU, 40 s lên + 110 s giữ, khoá GPU; `fix2/run/ab2_*`): lát 4 ms so với một mạch —
lag p99 (trung vị các lần đọc) **26 ms so với 62 ms**, RTT PING p95 **18,7 so với 30,1 ms**, p99 **44,8 so với 70,6 ms**,
tick p99 39 so với 47 ms, thang **ở L0** (một mạch: lên L1). Ở 1.200 CCU (`ab1_*`, máy đang chậm, xem 8.3) hai cách gần như
nhau (tick p99 66 so với 78 ms, lag p99 141 so với 133 ms): máy chủ đã gần bão hoà một lõi, chia lát không bù được CPU thiếu.

### 8.2 Cửa sổ quãng đường 4 s (NET-4 phần dư) — `js/shared/move.js`

**Nguyên nhân gốc**: phần nới cộng `SLACK_ADD_M` (1 m) được cấp **cho mỗi cửa sổ 1 s**, nên cửa sổ trượt cho phép giữ mãi
vmax·1,2 + 1 m/s — chạy bộ 9,4 m/s (1,34 × vmax) với **đồng hồ thật**, 0 vi phạm (đo: 9,3 m/s trong 60 s → 0 vi phạm). Đồng hồ
×1,1 (9,0 m/s, 15 vi phạm, 0 CORRECT) chỉ là một cách đi vào cùng khe đó. **Sửa**: thêm cửa sổ dài `MOVE.LONG_MS` = 4 s cùng
luật (1,2 × Σ phụ cấp + 1 m), đi chung một vòng lùi với cửa sổ 1 s và 300 ms, không vắt qua lên/xuống xe; vòng mẫu
`MOVE.RING` 48 → 128 (đủ 4 s ở 30 Hz). Trần duy trì còn vmax·1,2 + 0,25 m/s (chạy bộ 8,65). Đo (`fix2/slack.mjs`, mô hình
của người kiểm tra): đồng hồ thật 9,3 m/s → 63 vi phạm, 32 CORRECT, trung bình còn 8,65 m/s; ×1,1 → **19 CORRECT** (trước 0),
8,84 m/s trong 60 s (gồm 2 s của xô tha thứ, một lần mỗi phiên), bị kick trong 300 s; ×1,19 → kick. Người trung thực: chạy/đi
bộ/xe máy ở vmax và ở 1,2 × vmax, 2/15/30 Hz, 5 phút, đồng hồ khung hình rung 40–90 ms + mạng rung ±15 ms → 0 vi phạm; bot
thật: abuse (speed_hack 46/46 trong 1 s, clock_dilation 11/11 trong 2 s), netem-lite 300 và ramp 1.200 → **0 CORRECT** cho bot
trung thực. Test: 4 test NET-4 trong `fix2_regress` (hai test đầu TRƯỢT với `move.js` cũ — đã thử).

### 8.3 Đo lại sạch (stress / hotspot / reconnect) và vì sao p99 ở ~1.000 CCU vẫn trượt trên máy này

- **Một máy chủ mỗi lần chạy**: `mp/fix2/run.sh` dựng máy chủ mới (DB mới) cho mỗi kịch bản, in PID đang nghe 9175/9176
  (phải đúng MỘT), chạy bot dưới `tools/qa/gpulock.mjs`, rồi dừng theo **cổng đang nghe** (`stop.ps1`:
  `Get-NetTCPConnection -State Listen` → PID Windows; PID của bash không phải PID Windows — lý do người kiểm chứng để sót
  4 máy chủ cũ) và kiểm `listeners left: 0`. Mọi lần chạy ở 8.4: 1 PID, 0 còn sót.
- **Báo cáo bot không còn "100 %" trên mẫu thiếu** (phát hiện khi đo lại): lần reconnect sạch đầu tiên của vòng này ghi
  "resume 800/800 = 100 %" trong khi máy chủ đếm 200 phiên hết hạn chờ — một worker bot (200 bot) **chết** giữa chừng và kết
  quả của nó biến khỏi mẫu số. `report.mjs` nay có tiêu chí `kết quả đủ bot` (= N dự kiến), `worker bot gửi kết quả`
  (= số worker) và, cho reconnect, `bot resume đúng / số bot dự kiến` (≥ N). `run.mjs` luôn in (kể cả `--quiet`) worker im
  lặng > 5 s (kèm trạng thái bot), mã thoát khác 0 và worker thiếu kết quả; công cụ chẩn đoán: `HPBOT_DEBUG_DIR` (mỗi worker
  ghi một dòng mỗi giây), `HPBOT_INSPECT_STALL=1` (dừng worker im lặng qua inspector, in ngăn xếp), `HPBOT_EXEC_ARGV`. Kết quả:
  worker thoát với **0xC0000409** (abort gốc; không có báo cáo lỗi V8 hay dòng stderr nào) trong khoảng 1/2 số lần chạy
  reconnect 1.000 trên Windows, cả khi bot chạy bằng tiến trình con lẫn worker thread (khi là thread thì cả tiến trình bot
  chết) — lỗi gốc trong Node 24.15/Windows khi ~200 socket `ws` phía client rớt/nối lại cùng lúc; **không** phải lỗi máy chủ
  (máy chủ vẫn nhận resume của các bot khác; phiên của bot chết hết hạn đúng 60 s). Chưa tìm được gốc (cần dump); báo cáo nay
  bắt được trường hợp này thay vì báo đạt giả.
- **Máy đang chậm hơn lúc người kiểm chứng đo**: trong cả phiên đo này trình bảo vệ màn hình OLED Care của ASUS chạy liên tục
  (~145 % một lõi CPU, bật lúc 06:30 giờ máy khi máy rảnh — không tắt vì nó bảo vệ màn OLED). Đầu dò thuần JS (`fix2/jit.mjs`,
  cùng một khối việc 0,8 ms lặp 8 s) cho p90 = 1,5–2 × p50 và **p99 = 3–4 × p50**, kể cả khi ghim vào một cặp lõi; ưu tiên cao
  không đổi gì → p99 của tick ≈ 3–4 × p50 ở mọi kịch bản. Cùng kịch bản ramp, tick p50: người kiểm chứng 14 ms (máy rảnh), vòng
  này 23 ms (bản không chia lát cũng 21 ms trong cùng giờ, `ab1_s0`).
- **Profile CPU** (ramp 1.200, 60 s, `fix2/prof/ramp.cpuprofile`): luồng chính rảnh 30 %; `send` của uWS **37 %** (≈ 30 µs mỗi
  lần gửi trên Windows lúc này), AOI 13,5 %, xử lý tin đến 12 % (kiểm di chuyển 5 %). Không còn khối việc thừa đáng kể để cắt
  trong JS: phần lớn là syscall gửi của Windows.

### 8.4 Số đo vòng sửa 2 (máy chủ dự án, 15/10/2026 00:00–02:20 UTC, cổng 9175/9176, Postgres 17 `127.0.0.1:55441`, bộ `hpmp-fix`)

Máy chủ thẳng trên Windows (uWS) trừ dòng "Docker"; một máy chủ mỗi lần chạy; bot cùng máy; mọi lần > 300 bot hoặc > 60 s dưới
khoá GPU. "lag p99" = `hp_eventloop_delay_p99_ms` mới (trung vị các lần đọc / lớn nhất).

| Kịch bản | Đo được | Kết quả |
|---|---|---|
| smoke 50 | 50/50, 0 lỗi, 0 CORRECT; tick p99 2,4 ms; **lag p99 2,1 / 3,5 ms** (timer cũ 12,2 ms); mọi tiêu chí kể cả "event-loop p99 < 20 ms" | ĐẠT |
| hotspot 300 | trần 96 giữ (max 96, vượt 0); đỉnh 5 s max 8,9 KB/s, 0 khách > 12 KB/s; 0 CORRECT; tick p50 7,3 / p99 27 ms (ngưỡng kịch bản 40); lag p99 8 / 15 ms; L0 | ĐẠT |
| stress 2.000 | 1.200 vào đúng trần, 5.856 lượt xếp hàng, 0 lỗi, 0 CORRECT; thang 0→1→2 từng bậc; health cuối ok; RSS 262 MB | ĐẠT |
| reconnect 1.000 (các lần không có worker bot chết: `reconnect4`, `reconnect6`, `rect1`, `rect2`) | **1.000/1.000** resume đúng netId; bắt tay resume p50 4–4,5 / p99 75–103 ms; tick p50 16 ms, **p99 52–56 ms**; lag p99 56–67 / max ≤ 108 ms; thang L0→L1→L0→L1 (không quá L1; người kiểm chứng: tick p99 66–73, lag 83–142, tới L2) | ĐẠT tiêu chí kịch bản; tick p99 > 25 ms (8.3) |
| reconnect 1.000 (`reconnect2/3/5/7/8/9/12`, `rect3`) | worker bot chết 0xC0000409 → 400–800 bot resume; nay báo **TRƯỢT** `kết quả đủ bot` / `bot resume / dự kiến` (trước: "100 %") | lỗi harness, 8.3 |
| abuse 200 (16 lớp) | 16/16 lớp trong hạn; speed_hack 46/46 p50 426 / max 545 ms; clock_dilation 11/11 p50 1.379 / max 1.485 ms; 0 CORRECT người quan sát | ĐẠT |
| netem-lite 300 | 300/300; **0 CORRECT** (cả bot netem) với cửa sổ 4 s; tick p99 18,8 ms; lag p99 5,4 / 7 ms | ĐẠT |
| ramp 0 → 1.200 + giữ 5 phút | 1.200/1.200, 0 lỗi, 0 CORRECT, snapshot p95 521 B, RSS 274 MB; tick p50 23 ms, **p99 65–68 ms**; lag p99 116–159 ms (RTT PING p99 130 ms); thang L0→L1 (227 s)→L2 (548 s) | TRƯỢT tick/lag p99 (8.3) |
| ramp 1.200 — **Docker** (đường bản thật trên máy này: container Linux, uWS, Postgres container, qua portal) | 1.200/1.200, 0 lỗi, 0 CORRECT, snapshot p95 548 B, RSS 223 MB; tick p50 **13,6 ms**, p99 64–67 ms; lag p99 **31–57 ms** (thẳng Windows cùng giờ: 116–159); thang chỉ L1 ở 277 s | TRƯỢT tick/lag p99 (8.3) |

**Đọc**: ở ≤ 300 CCU (buổi thử kín chỉ vài chục người) mọi chỉ số đạt với dư lớn: lag p99 2–15 ms, tick p99 ≤ 27 ms. Ở
1.000–1.200 CCU trên máy này máy chủ dùng 70–80 % một lõi và p99 của tick ≈ 3–4 × p50 vì nhiễu của chính máy (8.3) → tick p99
< 25 ms và lag p99 < 20 ms **không đạt và không đạt được bằng sửa JS**: cần (a) đo trên máy Linux riêng / VPS với bot ở máy khác
(NET-9 — vẫn chưa làm, cần máy thứ hai), hoặc (b) chuyển việc `send` snapshot sang nhiều luồng uWS (giai đoạn sau, §6.6). Thang
suy giảm làm đúng việc của nó (lên L1–L2 từng bậc, không bao giờ L4 ở 1.200).

- **Ảnh Docker của bản thử** (phát hiện khi đo ramp Docker): `-TestMode` dùng bộ/cổng riêng nhưng vẫn dựng ảnh tên
  `hpworld-game:local` của bản thật (vòng sửa 1 tránh được chỉ vì đặt tay `HPMP_IMAGE`). `chung.ps1 Get-HpSettings` nay đặt
  `HPMP_IMAGE=<bộ>-game:local` cho bản thử khi chưa đặt. Lần đo này đã ghi đè `hpworld-game:local` bằng bản dựng từ mã hiện tại —
  vô hại vì `mo-may-chu.ps1` luôn dựng lại (`--build`) khi mở bản thật.

### 8.5 Kiểm thử

`npm test`: thêm `test/fix2_regress.test.js` — NET-4 (đồng hồ thật 9,3 m/s bị bắt; ×1,1 bị CORRECT và trung bình 60 s ≤ trần;
người trung thực 0 vi phạm ở mọi chế độ/tần số/5 phút/rung khung hình; cửa sổ dài không vắt qua lên/xuống xe), tick chia lát
(nhường vòng sự kiện, bỏ phiên đã rời, làm nốt đồng bộ khi quá hạn, tick đồng bộ vẫn như cũ), `timers.loop` ghi thời lượng
ngoài, đầu dò độ trễ (rảnh < 5 ms; sau một khối 40 ms đọc ≥ 20 ms). Kết quả: `npm test` **154 xanh + 1 bỏ qua** (155); `npm run test:pg` (Postgres 17, bộ `hpmp-fix`, cổng 55441) **61/61**. Sửa
thêm một test chập chờn có sẵn: `core_auth` làm hỏng chữ ký JWT bằng cách thay 2 ký tự cuối bằng `AA` — ~1/256 lần đó là không đổi
gì (ký tự cuối mang 4 bit đệm) và test trượt ngẫu nhiên; nay đổi một ký tự ở giữa chữ ký.

### 8.6 Còn mở sau vòng sửa 2

- **NET-9**: đo lại ramp/reconnect với bot ở máy khác (và máy chủ Linux) — cần máy thứ hai; mọi số ở 8.4 là cận trên khi bot,
  máy chủ và ứng dụng của chủ dự án chạy chung máy.
- Tick p99 < 25 ms / lag p99 < 20 ms ở 1.200 CCU trên máy này: cần gửi snapshot đa luồng (8.3, §6.6).
- Harness bot: worker chết 0xC0000409 trong reconnect 1.000 trên Windows (8.3) — cần dump (WER LocalDumps hoặc procdump) để
  tìm gốc; tạm thời chạy lại tới khi `kết quả đủ bot` ĐẠT.

## 9. Phía game GĐ1 — C1 mạng, phiên, giao diện (MP-2, 15/10/2026)

Đặc tả: `MP2_SPEC.md` §2 C1. Không sửa `server/*` hay `js/shared/*` — client chỉ dùng API/giao thức như đã xây (§2.2, §6.3).

### 9.1 File

| File | Việc |
|---|---|
| `js/net/config.js` | địa chỉ máy chủ: `?server=` (nhớ vào localStorage `hp3d.server`, `?server=off` xoá) > localStorage > `DEFAULT_SERVER` (để trống). Nhận `wss://`/`https://`; `ws://` chỉ cho localhost; IP trần công khai bị từ chối. API = cùng gốc `https://…/v1/…`, WS `wss://…/play` |
| `js/net/net_worker.js` | **Web Worker** giữ WebSocket: HELLO (vé / RESUME), PING 2 Hz 10 s đầu rồi 1 Hz + `ClockSync`, giải mã bằng `codec.js`, bảng slot SNAPSHOT → bản ghi theo **netId** đóng gói `Float64Array` TRANSFER về luồng chính; mốc giờ snapshot = min(giờ đến − tick·50 ms) trên 64 snapshot (bỏ dao động mạng); nối lại RESUME trong 60 s (backoff 1-2-4-8 s + 0–1 s; SYSTEM BACKOFF được tôn trọng); 4001 / quá 60 s → xin vé mới; 4002/4003/4004/4009 → không tự nối |
| `js/net/session.js` | HTTP: guest / refresh (xoay vòng, `refresh_race` thử lại) / recover / join; `hp3d.device` (mã thiết bị ngẫu nhiên), `hp3d.mp.v1` = refresh token + tài khoản THEO gốc máy chủ (chỉ localStorage người chơi); access token chỉ trong RAM; ngoại hình 8 byte ngẫu nhiên lúc tạo tài khoản |
| `js/net/correct.js` | CORRECT: lệch ≤ 6 m kéo mượt 0,15 s, lớn hơn nhảy hẳn (đang cưỡi: dời xe, xe dừng); STATE sau đó mang `corrEpoch` mới |
| `js/net/telemetry.js` | số liệu CỤC BỘ (không gửi đi): STATE/snapshot/CORRECT/chat/nối lại/RTT p50-p95 |
| `js/net/net.js` | điều phối: panel tiêu đề, phiên, worker, STATE, người khác, chat, ngày/đêm, HUD — mọi hàm công khai bọc try/catch |
| `js/net/remote_avatars.js` (+ `interp.js`, `nametags.js`) | người chơi khác (C2, §9.5) — bản tạm `remote_avatars_stub.js` đã bỏ khi tích hợp (§9.6) |
| `js/ui/chat.js` | khung chat 40 m, menu Báo cáo / Chặn, đường dây hỗ trợ |
| main.js · input.js · ui.js · daynight.js · i18n.js · css/style.css | điểm nối (dưới đây), phím chat `onChatKey`/`releaseKeys`, `registerModal`, `syncTo`, khoá `mp*`/`chat*` vi+en, giao diện |

### 9.2 Điểm nối trong `js/main.js` (đúng bảng codebase_hooks §9)

- Trước `buildWorld`: chỉ khi `?server=` / `hp3d.server` / `NET_DEFAULT_ON` → `await import('./net/config.js', './net/net.js')`,
  `createNet({cfg, ui, tier, i18n, input, audioGesture})` (dựng panel tiêu đề, làm mới token SỚM song song dựng thế giới).
  Không cấu hình: KHÔNG import gì mới (0 request). `NET_DEFAULT_ON` phải = (`DEFAULT_SERVER` khác rỗng) — `tools/qa/mp2_c1_unit.mjs`.
- Sau khi có người chơi/xe/ngày-đêm: `net.attach({scene, world, camera, pState, player, vehicles, dayNight, surfaceY,
  place: placePlayer, dismountNow})`. `vehicles` lúc này = xe DÙNG CHUNG của thế giới → `vehicleRef = chỉ số + 1` (như nhau
  mọi máy); xe máy gọi riêng = 0.
- `mount()` → `net.onMount(v)` (ACTION MOUNT; BUSY/DENIED → xuống lại + "Xe này đang có người dùng"); `dismount()` /
  `forceDismount()` → `net.onDismount(v)`.
- Mỗi khung: sau `clampToPlayArea` → `net.preFrame(dt)` (CORRECT + STATE); sau camera → `net.frame(dt, camera.position)`
  (người khác nội suy + `dayNight.syncTo` 1 Hz + HUD); `drawMinimap(…, net ? net.markers() : undefined)`.
- `startGame()` → `net.onStart()` (READY + đặt ở điểm xuất hiện + chat); `boot.finish()` → `net.onBootReady()`.
- `window.__hp.net` (QA): `status() say() chatLines() players() names() drop() rejoin() openChat() workerStats()`.

### 9.3 Hành vi

- **Màn tiêu đề** (chỉ khi có máy chủ): Biệt danh + Mã mời (lần đầu), "Có mã khôi phục?", nút **Vào thành phố** (= nút Bắt
  đầu, bấm sớm vẫn được) và **Chơi một mình**. Chưa có tài khoản: `/v1/auth/guest` → hộp **mã khôi phục hiện MỘT lần** (sao
  chép + "Tôi đã lưu mã") → vào. Có tài khoản: "Xin chào, Tên#1234". Mọi mã lỗi API có câu tiếng Việt (`mpErr_*`, lý do
  biệt danh `mpErr_nick_<reason>`, hàng chờ vị trí/ETA, cấm, lệch phiên bản → hộp "Tải lại trang").
- **Vòng đời**: join khi bấm → WELCOME đặt người chơi ở `spawn` máy chủ (camera sau lưng) → READY lúc vào game → STATE 15 Hz
  khi di chuyển / 2 Hz khi đứng (chế độ đi/chạy theo PHÍM chạy — không theo vận tốc ước lượng để không lệch cửa sổ 300 ms;
  AIR khi đang nhảy; MOTO/CYCLO/BOAT khi cưỡi; cờ BUSY khi mở bảng/chat); `clientMs` = u16 của `performance.now()` TRANG (giữ
  qua RESUME đúng CONTRACT §7). Vào lại sau khi mất máy chủ: chỉ về vị trí máy chủ nếu lệch > 12 m (báo "Máy chủ đưa bạn về
  vị trí đã lưu").
- **Mất máy chủ**: biểu tượng HUD đổi ngay ("Khám phá · Đang nối lại…"); quá 3 s chưa RESUME → báo + xoá người khác (rớt ngắn
  không nhấp nháy). Game chạy như một mình; tự nối lại (RESUME ≤ 60 s, sau đó vé mới với backoff 2→15 s). Bấm biểu tượng = thử ngay.
- **Ngày/đêm chung**: `dayNight.syncTo(dayTAt(serverNow, dayEpoch, dayLength))` 1 Hz; `update()` nắn theo đồng hồ thật
  (hằng thời gian ~2 s), lệch > 0,01 ngày thì nhảy + nướng lại IBL (không gọi setter `t` mỗi khung).
- **Chat**: T hoặc / mở (Enter vẫn là tương tác), Enter gửi rồi đóng, Esc đóng; nút 💬 trên HUD; tin của mình hiện khi máy chủ
  VỌNG LẠI (thấy đúng bản đã che); từ chối (`CHAT_REJECTED` 1–8), báo cáo (`REPORT_RESULT`), khoá chat/cảnh cáo (`SANCTION`),
  thông báo quản trị (kênh SYSTEM, from 0 → dải banner), `SUPPORT_LINE` (hộp nổi bật + Tổng đài 111) đều tiếng Việt. Chạm tên
  → Báo cáo (6 lý do, gửi `msgRef` của dòng đó) / Chặn (ACTION BLOCK_PLAYER + ẩn ngay). Chữ người chơi chỉ qua `textContent`.

### 9.4 Kiểm chứng (máy chủ dự án, Radeon 890M TIER 3, 15/10/2026)

`tools/qa/mp2_c1_e2e.mjs` (máy chủ native `HPMP_TEST=1` cổng 9210/9211, PGlite riêng, 30 bot S4 trong tiến trình với biệt danh
có dấu, 1 Chrome dưới khoá GPU, tuần tự 2 trình duyệt): **19/19 bước ĐẠT** — xem `KNOWLEDGE.md` §10 (MP-2 C1) để có số đo.
`tools/qa/mp2_c1_unit.mjs` (node: cấu hình, CORRECT, i18n vi/en, bố cục gói worker) và `tools/qa/mp2_nonet.mjs` (không máy
chủ: 0 import js/net, 0 WebSocket, 0 request API).

### 9.5 Người chơi khác trong game (C2, 15/10/2026)

Tệp: `js/net/remote_avatars.js` (vẽ), `js/net/interp.js` (nội suy, thuần — chạy được trong node), `js/net/nametags.js` (bảng tên
+ vòng sáng), `js/minimap.js` (tham số `markers`). Không mở mạng, không sửa `main.js`; mọi hàm tự nuốt lỗi (không bao giờ làm
hỏng vòng frame). C1 (`js/net/net.js`) nối như sau:

```js
import { createRemoteAvatars, randomAppearanceHex } from './net/remote_avatars.js';
import { createSnapClock } from './net/interp.js';
const ra = createRemoteAvatars({ scene, world, camera, tier: TIER });     // sau khi có scene/camera (main.js hook §9 mục 4)
const snapClock = createSnapClock();                                      // 1 cái / kết nối; reset() khi nối lại trang mới
// /v1/auth/guest: appearance = randomAppearanceHex() (hoặc encodeAppearance(look) → hex) — 8 byte, máy chủ lưu nguyên
// WELCOME:  ra.self(netId)
// SNAPSHOT: const t = snapClock.time(msg.tick, clock.serverNow());       // dấu thời gian snapshot (giờ máy chủ, ms)
//           for (s of leaves) ra.leave(slotNetId[s]);
//           for (e of enters) ra.enter(e.netId, e, e.appearance, t);     // e = {x, z, y, yaw, spd, state, appearance}
//           for (u of updates) ra.update(slotNetId[u.slot], u, t);
//           KEYFRAME: (tuỳ chọn) ra.keep(netIdsTrongKeyframe) — bỏ người không còn trong AOI; ENTER lại cùng netId giữ quỹ đạo
// NAMES:    ra.names(msg.names)                                          // [{netId, name, badge}] — tên giữ qua leave/enter
// mỗi khung (main.js trước traffic.update): ra.frame(dt, clock.serverNow(), camera.position)
// minimap (main.js drawMinimap 10 Hz): drawMinimap(px, pz, yaw, ra.markers())   // [] ở GĐ1 (người lạ ẩn); ra.setFriends(ids) (chưa nối — GĐ3: danh sách bạn)
// thoát online / về chế độ Khám phá: ra.dispose()  (hoặc ra.setEnabled(false) khi rớt mạng tạm)
```

- **Thời gian**: `nowServerMs` = đồng hồ thật + offset `ClockSync`; dấu thời gian snapshot nên lấy từ `createSnapClock`
  (tick·50 ms + độ lệch nhỏ nhất trong 5 s — rung mạng chỉ làm TRỄ gói nên đường bao dưới là đúng; tick lùi/lệch > 10 s → tự đặt
  lại). Truyền giờ nhận thô cũng chạy (kém mượt hơn).
- **Nội suy** (`Track`): vẽ ở `now − delay`, delay tự chỉnh 100–150 ms theo nhịp mẫu (10 Hz → 120, tầng xa 5 Hz → 150); hết mẫu
  → ngoại suy theo vận tốc 2 mẫu cuối ≤ 250 ms rồi đứng; mẫu mới lệch > 8 m so với quỹ đạo dự đoán (dự đoán theo vận tốc qua cả lỗ
  hổng ≤ 2 s) → NHẢY; gói trễ làm đổi quỹ đạo tại thời điểm đang vẽ → chênh lệch tắt dần τ 90 ms (không giật). Máy chủ chỉ gửi bản
  ghi ĐỔI → sau quãng đứng yên chèn mẫu giữ chỗ t − 100 ms. Snapshot 10 Hz mang STATE 15 Hz mới nhất (tuổi mẫu rung 0–67 ms) →
  thời điểm mẫu được căn theo quãng đường/`spd` khi chạy > 2 m/s (rung dấu thời gian 23 → 5,5 ms, mô phỏng `tests/net/interp_sim.mjs`).
- **Vẽ**: ≤ 5 draw call cố định cho mọi N — người (`pedestrianGeometry`, vật liệu `traffic_walk` của traffic.js), xe máy + người
  lái gần/xa (`motorbikeGeometry('scooter', rider 'ride')` / `motorbikeFarGeometry`, LOD theo camera như traffic), bóng tiếp đất
  (`kitShadowMaterial`), vòng sáng + bảng tên + "vắng mặt" (1 InstancedMesh động). 3 bộ đệm instance xoay vòng, `userData.noCull`,
  `raycast = () => {}`, `matrixAutoUpdate = false`, bounding sphere 220 m quanh camera, không đổ bóng vào shadow map. Trần: TIER ≤ 1
  → 40, TIER ≥ 2 → 96 (gần camera nhất, người đang vẽ được ưu tiên ×0,8). Chế độ: WALK/RUN (dáng đi theo tốc độ hiển thị), AIR
  (y bản ghi), SIT/BOAT (ngồi), MOTO (nghiêng atan(v·ω/g), cờ CARGO → thùng hàng), PILLION (gắn vào xe máy gần nhất ≤ 3 m — bật
  người B trên xe đó, áo B = áo người ngồi sau), CYCLO (GĐ1: vẽ bằng xe máy + giỏ). Cờ AWAY → vòng xám + "vắng mặt"/"away".
  `y` = `world.surfaceY(x, z, yBảnGhi)` (mặt cầu theo tầng) + `ROAD_TOP`.
- **Ngoại hình 8 byte** (ENTER): b0 hạt giống màu · b1 mũ (0-4 không, 5 nón lá, 6-7 mũ lưỡi trai) / tóc dài / khẩu trang / túi ·
  b2 áo · b3 sơn xe · b5 chiều cao 0,94–1,06 · b6 quần short / áo dài tay · b7 phiên bản. Byte ngẫu nhiên (máy chủ tự sinh) luôn
  ra người hợp lý. `huy hiệu` (NAMES badge) 1 = viền + chữ vàng — **chưa nối** (GĐ3: huy hiệu chủ/điều hành); máy chủ chỉ gửi
  `badge = 0`.
- **Bảng tên**: atlas canvas 1024² (ô 256×64, LRU 60 ô, ≤ 8 ô vẽ mới/khung, tải lại texture ≤ 10 lần/s), chuỗi NFC, font hệ thống
  có dấu tiếng Việt, co chữ cho vừa ô; 24 người gần nhất trong 25 m, cỡ 0,26 + 0,011·d m, mờ dần 17→25 m (4 mức vẽ sẵn).

**Số đo** (`tools/qa/mp_c2_avatars.mjs`, Radeon 890M ANGLE d3d11, 1280×720, cùng phiên, 1 Chrome dưới khoá GPU; ảnh + `report.json`
+ `interp.json/svg` ở `C:/Users/Admin/hp-world-work/mp2/c2/`):

| | TIER 3 (full) | TIER 1 (lite) |
|---|---|---|
| Người gửi tới / được vẽ (quảng trường Nhà hát) | 96 / 87 (9 xe máy ngoài 200 m) | 96 / 40 (trần) |
| Draw call của mô-đun (đếm theo mesh `mp_*`, 10 khung) | 4 (người, xe máy xa, bóng, bảng tên) — kịch bản trộn: 5 | 3 |
| Tổng draw call trung vị: không mô-đun → 0 người → 96 người | 397 → 399 → 402 (nhiễu bóng/AO ±100 giữa khung) | 480 → 480 → 481 |
| Chương trình shader trước / sau | 76 / 76 | 51 / 51 |
| fps · khung p95 (trước → 96 người) | 60,1 → 60,0 · 18,0 → 16,9 ms (vsync) | 60,2 → 60,0 · 16,9 → 16,8 ms |
| CPU `ra.frame()` ở 96 người | 0,26 ms | 0,26 ms |
| Bảng tên đang hiện | 24 (trần) | 24 |

Nội suy trong game (1 người, quỹ đạo `interp_sim.truthAt`: đi bộ 3 m/s → chạy vòng 7 m/s → đứng 5 s → xe máy 16 m/s; STATE 15 Hz,
snapshot 10 Hz chỉ bản ghi đổi, trễ 35 ms + rung 0–60 ms + đuôi 4 %, kẹt TCP 1,2 %/snapshot 300–700 ms, rớt mạng 40–42 s rồi
RESUME keyframe): sai số vị trí vẽ p50 **0,07 m**, p90 0,18, p95 **0,23 m**, p99 1,34, max 5,4 m (kẹt TCP: ngoại suy dừng ở 250 ms
theo SPEC rồi đuổi kịp trong ~0,2 s), bước khung lớn nhất 0,94 m, trễ hiển thị 265 ms (delay 120 + tuổi mẫu 145). Resume sau 2 s
ở chỗ người kia đã đi tới: dự đoán theo vận tốc khớp → không nhảy. Mặt cầu Lạc Long: người/xe trên cầu y 4,22 (mặt cầu 4,11 +
mặt nhựa), dưới gầm/ngoài cầu theo mặt đất. Dấu tiếng Việt khó ("Nguyễn Thị Hường", "Đặng Quốc Việt", "Trần Ngọc Ẩn", "Lê Thị Ứng")
không vỡ: `atlas.png`, `tags_zoom2.png`.

### 9.6 Tích hợp C1 + C2 (integrator MP-2, 15/10/2026) — số đo đầu-cuối với hình người chơi khác THẬT

**Gộp:** `--no-ff` C1 rồi C2 vào `dot3`; `net.js` import `./remote_avatars.js` (bỏ `remote_avatars_stub.js`). Khác biệt API đã khớp:
- `ra.enter(netId, abs, appearance, serverMs)` — C2 lấy dấu thời gian snapshot ở **tham số thứ 4** (C1 để trong `abs.serverMs` → ENTER
  đầu tiên bị đóng dấu bằng snapshot TRƯỚC). `net.js` truyền `sMs` (mốc tick của worker: min(giờ đến − tick·50 ms) trên 64 snapshot,
  tương đương `createSnapClock`, nên không dùng thêm `createSnapClock`).
- `ra.positions()` (C1 QA `__hp.net.players()`) thêm vào remote_avatars: vị trí ĐANG VẼ + tên + `drawn`. `__hp.net.avatars()` trả mô-đun
  (QA: `debug`, `stats`, `setEnabled`, `tags.canvas`).
- ENTER lại cùng netId (keyframe sau RESUME): C2 GIỮ quỹ đạo (nhảy khi lệch > 8 m) — tốt hơn "đặt lại" của bản tạm; e2e: RESUME
  96 → 96 người, không nhấp nháy.
- Ngoại hình `/v1/auth/guest`: `session.js` vẫn 8 byte ngẫu nhiên nhưng byte 7 = 0 (phiên bản của `decodeAppearance`).
- `ra.frame()` gọi SAU `updateCamera` (C1) thay vì trước `traffic.update` (gợi ý của C2) — chọn LOD/bảng tên theo camera của chính
  khung đó; đo không thấy lỗi.

**Sửa khi tích hợp (đo trước/sau):**
1. **Bảng tên tải lên GPU theo DẢI HÀNG** (`nametags.js`): bản C2 tải lại cả atlas 1024² (4 MB + mipmap) ≤ 10 lần/s khi có ô mới. Với
   96 người trong 25 m, ô LRU thay liên tục → ~3 lần tải/s. Đo trên TIER 3 (bật ↔ tắt mô-đun, cùng khung, 3 lượt × 4 s): số khung
   > 1,8× trung vị = **đúng bằng số lần tải** (13/13, 13/12, 11/11; tắt mô-đun: 0) → giật định kỳ; khung trung bình +0,46 ms. Nay ô mới
   chép bằng `renderer.copyTextureToTexture` (texSubImage2D dải hàng chứa các ô mới, ≤ 64 KB/ô, 1 lần mipmap) trong
   `mesh.onBeforeRender` (có renderer, không đổi API); mesh không được vẽ > 3 khung (vd. test node) → quay về tải cả atlas. Sau sửa:
   0 lần tải cả atlas, ~5 lần chép dải/s, 0 lỗi, khung trung bình +0,12–0,15 ms ở cùng phép đo.
2. **Không vẽ bảng tên người < 2,5 m từ camera** (`remote_avatars.js` `TAG_NEAR2`): đám đông sát camera làm bảng tên phóng to che nửa
   màn hình (ảnh `e2e/06_tags_close_viet.png` lần 1).

**Đầu-cuối** — `tools/qa/mp2_int_e2e.mjs` (máy chủ native `HPMP_TEST=1` cổng 9230/9231, PGlite riêng, **96 bot S4** trong tiến trình —
cùng lớp `Bot` với `server/bots/run.mjs` — dồn quanh điểm xuất hiện của trình duyệt, biệt danh có dấu; 1 Chrome dưới khoá GPU, fps
không kẹp vsync; Radeon 890M ANGLE d3d11, TIER 3 rồi trình duyệt 2 TIER 1): **24/24 bước ĐẠT ở cả 3 lượt chạy** (lượt cuối sau mọi sửa:
`C:/Users/Admin/hp-world-work/mp2/int/e2e_final3/`). Số liệu lượt cuối:

| Bước | Kết quả |
|---|---|
| Vào thành phố (WELCOME + READY) | 1,7 s sau bấm; 82/96 bot trong 60 m sau 141 s (bot chạy xe máy từ 8 điểm xuất hiện) |
| Người lái xe máy | ảnh `04_rider_*.png` (bot được bảo dừng xe để chụp cận cảnh), mode MOTO, mô hình xe + người lái |
| Vẽ bằng mô-đun thật | 96 người: 96 vẽ, 84 vòng sáng, 24 bảng tên; **draw call mô-đun 3–4** (người · bóng · bảng tên [+ xe máy xa]), tổng +4; **0 chương trình shader mới** (danh sách chương trình trước khi có người khác = sau) |
| Bảng tên tiếng Việt | "Nguyễn Thị Hường", "Đặng Quốc Việt"… đúng dấu: `06_tag_atlas.png` (atlas gốc), `06_tags_close_*.png`, `12_vn_diacritics_chat_zoom.png` |
| Chat 2 chiều | bot → khung chat (tên + tin có dấu + emoji); trình duyệt → 84–96 bot trong 40 m nhận nguyên văn; tin có số điện thoại bị chặn (câu tiếng Việt, 0 lọt) |
| Báo cáo / chặn | "Đã gửi báo cáo"; sau chặn tin của người đó không tới (hình người đó VẪN hiện — xem việc mở) |
| Bot gian lận tốc độ (nhảy 155 m trong 1 STATE) | máy chủ CORRECT bot; trình duyệt thấy bot lệch tối đa 1,6–7,1 m (không nhảy theo) |
| `__hp.teleport` 325 m | CORRECT lý do 5 (teleport), về đúng chỗ sau 0,3–0,6 s |
| Rớt socket | RESUME cùng netId sau 1,1–1,9 s, 96 → 96 người (không nhấp nháy) |
| Ngày/đêm | lệch máy chủ 0,01–0,02 phút game; trình duyệt 2 (TIER 1, lấy lại tài khoản bằng mã khôi phục) lệch 0,01 |
| Tắt máy chủ | "Khám phá · Đang nối lại…" + người khác biến mất sau 3,0 s; vẫn đi được; bật lại → tự vào lại 7,1–8,0 s sau khi máy chủ lên |
| Lỗi JS | 0 (1 dòng console `403` của bước mã mời sai — Chrome tự in cho fetch không 2xx) |

**Hiệu năng trực tuyến** (cùng khung nhìn đám đông, bật ↔ tắt mô-đun `setEnabled`, 3 lượt × 4 s xen kẽ, fps KHÔNG kẹp vsync):

| | TIER 3 (96 người trong khung) | TIER 1 lite (96 gửi tới → vẽ 40) |
|---|---|---|
| Draw call tổng (trung vị) | 412 → 416 (**+4**; mô-đun đếm theo mesh 3–4) | 526 → 528 (+2; mô-đun 3) |
| Tam giác | +89 k | +41 k |
| Khung trung bình / p50 / p95 | 9,07 → 10,52 ms (+1,45) / 8,4 → 9,6 / 16,0 → 16,9 | 5,60 → 6,18 ms (+0,58) / 4,9 → 5,4 / 8,9 → 9,4 |
| fps không kẹp | 110 → 95 | 179 → 162 |
| CPU `ra.frame()` | 0,31 ms | 0,20 ms |
| Ở 60 Hz vsync (chơi thật) | khung 10,5 ms < 16,7 ms → **60 fps không đổi** | 60 fps không đổi |

Chi phí ~15 µs/người được vẽ ở TIER 3 (thân người PBR + vòng sáng + bảng tên trong suốt). Khi đám đông khuất sau nhà (lượt 2), +0,14 ms.

**Docker (đường chạy thật, chế độ thử):** `HPMP_PROJECT=hpmp-int2 HPMP_GAME_PORT=9230 HPMP_ADMIN_PORT=9231 server/ops/mo-may-chu.ps1
-TestMode -KhongTunnel -KhongSaoLuu -KhongMoTrang`: dựng ảnh + Postgres + portal, mở sau 25 s, KHÔNG ghi `hpworld_server_live.txt`.
Trình duyệt vào qua portal (`ws://127.0.0.1:9230`): `mp2_int_e2e.mjs --docker --bots 16` **11/11 ĐẠT** (tài khoản "Đặng Quốc Việt",
thấy 11 bot, người lái xe máy, bảng tên, chat 2 chiều, bot gian lận bị kéo về, teleport → CORRECT), RTT p50 2,9 / p95 3,9 ms, 0 lỗi JS.
`tat-may-chu.ps1 -TestMode` tắt sạch (không còn cổng 9230/9231); đã xoá volume/ảnh thử `hpmp-int2`.

**Chế độ một mình — A/B cùng phiên với dot3** (`tools/qa/mp2_int_ab.mjs`: base `dot3` ở cổng 8814 — `git archive` + hard-link GLB, 0
dòng 404 — với bản tích hợp ở 8813; `shoot.mjs --perf` 24 góc `views_std`, giao thông bật, fps không kẹp; 5 lượt xen kẽ thứ tự):
startReady trung vị 7.255 → 7.273 ms (cặp từng lượt: +46, −10, +294, −73, −4 → **trung vị −4 ms**), hpReady 5.644 → 5.668 ms;
draw call trung vị 24 góc 374 → 374, tam giác 3,49 M → 3,49 M; fps trung vị 24 góc 149 → 143 (lượt 1–3) / 149 → 153 (lượt 4–5)
= nhiễu; 0 lỗi JS. `mp2_nonet` full + lite: 0 WebSocket, 0 request API.

**Việc còn mở (sau tích hợp):**
- ~~Chặn chỉ ẩn CHAT; hình + bảng tên người bị chặn vẫn hiện (máy chủ vẫn gửi trong snapshot). Nên ẩn phía client (`ra.hide(netId)`)
  hoặc máy chủ lọc — quyết định sản phẩm (chống bám theo quấy rối).~~ → ĐÃ SỬA SAFE-3: ẩn hình + vòng sáng + bảng tên + chấm minimap phía
  client (`ra.hide(netId)`; `net.js` `onBlock` và ENTER lại trong snapshot). Máy chủ vẫn gửi snapshot — quyết định sản phẩm: ẩn phía client.
- ~~Đám đông dày (96 người trong bán kính 13 m) → bảng tên chồng nhau trên màn hình~~ → ĐÃ SỬA §9.9 (gỡ chồng trên màn hình).
- Bot S4 nhận 11–13 CORRECT lý do 1 (SPEED) mỗi lượt khi chạy xe máy tới (C1 đã báo) — phía bot/move.js, trình duyệt không bị
  (trình duyệt chỉ nhận đúng 1 CORRECT: lý do 5 TELEPORT của bước cố ý).
- ~~Chưa đo trên điện thoại thật / qua tunnel `wss://` thật.~~ → ĐÃ ĐO MỘT PHẦN: tunnel `wss://` THẬT (Cloudflare quick tunnel) + 30 bot
  + 1 Chrome + 2 điện thoại GIẢ LẬP (dọc 375×812, ngang 812×375): RTT p50 60–62 / p95 66–71 ms, máy tính 20/20, điện thoại 14/15
  (KNOWLEDGE.md §8c; VAN_HANH §16). Còn mở: đo trên **điện thoại THẬT** (chưa làm).

### 9.7 Fixer vòng 1 sau phản biện (15/10/2026) — sửa tận gốc + số đo lại

Không đổi `server/*`, `js/shared/*`, giao thức. Phạm vi: `js/net/{net,net_worker,correct,interp,config,remote_avatars}.js`,
`js/ui/chat.js`, `js/i18n.js`, `css/style.css`, test.

| Mã | Lỗi (phản biện) | Sửa | Kiểm |
|---|---|---|---|
| NC-1 | CORRECT nhỏ (1,5–6 m, kéo mượt 0,15 s): `onCorrect` đặt `nextStateAt = 0` → khung sau gửi STATE epoch mới khi mới kéo ~11 % → máy chủ chấm từ điểm đã sửa (`correctTo`), điểm vi phạm không reset → CORRECT dây chuyền (đo: 15 lần/2,5 s) → kick + `noRejoin` | `corr.step()` trả true khi có kéo; `preFrame` KHÔNG gửi STATE khi `corr.pending` (≤ PULL_S + 1 khung) và bỏ phần dời do kéo khỏi ước lượng vận tốc | `tests/net/correct_cascade.test.mjs` — Validator THẬT, 60/30 Hz × RTT 5/50/150 ms × lệch 1,5–5,95 m: **đúng 1 CORRECT, 0 kick** (bản cũ, đối chứng: 3–8). Trình duyệt thật (e2e bước 8b): 1,8 m×3 và 1,5 m×4 → **1 CORRECT** mỗi lần, vẫn trực tuyến cùng netId |
| NC-2 | Sau RESUME, người rời trong lúc mất kết nối thành bóng ma vĩnh viễn (worker xoá bảng slot ở WELCOME rồi mới diff keyframe → không LEAVE ai); diff keyframe trong worker còn sai với ENTER rải 24/snapshot | Worker bỏ diff keyframe (chỉ xoá slot). `net.js` đối chiếu: keyframe → `recon = tập đang vẽ`; mỗi ENTER xoá khỏi tập; chốt ở snapshot đầu sau keyframe có 0 ENTER (rải xong) hoặc 2 s → LEAVE phần còn lại. Phiên MỚI (không resume): ENTER lại cùng netId thì dựng quỹ đạo mới (netId có thể là người khác sau khi máy chủ khởi động lại). KHÔNG thêm luật "lâu không có mẫu thì xoá" — máy chủ chỉ gửi bản ghi ĐỔI, người đứng yên không có mẫu | e2e bước 9 (mở rộng): rớt socket, 6 bot đang vẽ rời + bị kick trong lúc đó → RESUME 1,9 s, **0 bóng ma**, 96 → 90 (= bot còn sống), `tel.reconLeaves` 6 |
| NC-3 | Mốc tick = min(giờ đến − tick·50) trên 64 snapshot: bước LÊN (máy chủ bỏ tick khi quá tải) chỉ theo sau 6,4 s → mọi người khác bị ngoại suy/khựng | `interp.js TickBase` (worker + `createSnapClock`): 12 mẫu cuối là CAO NGUYÊN (dao động ≤ 60 ms) cao hơn mốc > 40 ms → lấy lại mốc từ nửa mới hơn. TCP kẹt rồi xả chùm (độ lệch giảm 100 ms/mẫu) không phải cao nguyên → không lấy lại mốc | `tests/net/interp.test.mjs` (K = 1/2/4/8 tick bị bỏ → sai số < 16 ms sau 1,5 s; rung 0–90 ms 60 s ≤ 1 lần lấy lại mốc; mô phỏng TCP kẹt + resume cũ vẫn đạt). Đo lại kịch bản phản biện (6,4 s sau sự cố, chạy 5 m/s): khung đang ngoại suy K=2/4/8: 80/100/100 % → **9/22/34 %**, sai số p95 0,29/0,74/1,62 m |
| UX-1 | Mọi thời lượng (khoá chat, cấm, chờ, ETA) hiện "22" | `tf()` thay tham số trên chuỗi GỐC, một lượt (tham số thắng biến chung `{N}`; giá trị không bị quét lại) | `mp2_c1_unit` §6; e2e + điện thoại: "🔇 Bạn bị khoá chat 10 phút." / "Bạn đang bị khoá chat (10 phút)." |
| SAFE-1 | `?server=<tên miền bất kỳ>` được nhớ ngầm → đường lừa lấy mã khôi phục | `config.js`: chỉ DEFAULT_SERVER / localhost / host người chơi đã xác nhận (`hp3d.serverTrust`) được nhớ; máy lạ → `cfg.untrusted` → `net.js` hiện hộp "⚠️ Máy chủ lạ" (tên máy chủ chữ 24 px) TRƯỚC mọi request (không làm mới token, không tạo tài khoản, không gửi mã khôi phục). "Không" → quên địa chỉ, chơi một mình. Ô mã khôi phục ghi rõ "Mã sẽ gửi tới máy chủ: host" | `mp2_c1_unit` §7; trình duyệt: hộp hiện, **0 request** tới máy lạ, từ chối → nút "Bắt đầu khám phá", localStorage trống |
| SAFE-2 | Danh sách chặn ở máy theo netId phiên (netId cấp lại sau khi máy chủ khởi động) | Xoá ở mọi WELCOME không resume (danh sách theo TÀI KHOẢN ở máy chủ vẫn giữ); mục "Đã chặn" + Bỏ chặn trong bảng 👥; chặn khi mất kết nối → báo "Chưa kết nối", không chặn giả | điện thoại: chặn → mục Đã chặn 1 dòng → Bỏ chặn → hiện lại |
| SAFE-3 | Chỉ báo cáo/chặn được người đã CHAT; người bị chặn vẫn hiện | Bảng **👥 Người chơi quanh đây** (chạm biểu tượng kết nối hoặc nút 👥 trong ô chat): người đang thấy, gần trước, mỗi dòng → menu Báo cáo/Chặn (`chatRef` 0). `remote_avatars.hide(netId)`: người đã chặn không vẽ thân/vòng sáng/bảng tên/chấm minimap | e2e: 60 dòng, người bị chặn `drawn=false`; test node `hide()` |
| MOB-1/2/3 | Màn tiêu đề ngang: nút dưới nếp gấp; dọc: biểu tượng kết nối tràn trái; ngang: chat đè bảng nhiệm vụ | CSS: cao ≤ 500 px ẩn giới thiệu/phụ đề, 2 ô nhập cạnh nhau; ≤ 520 px rộng: biểu tượng = chấm + 👥 N (chữ đầy đủ ở `aria-label`), `#topRight` xuống dòng; ngang thấp: khung chat sang phải cần điều khiển (left 168 px), mở chat thì cất bảng nhiệm vụ | 844×390 / 740×360 / 667×375: hai nút ở y ≤ 259; dọc 390: `#topRight` x 12…378; chat không chồng bảng nhiệm vụ/cần điều khiển |

Việc nhỏ làm kèm: menu Báo cáo đặt CẠNH tên (không che tin), cao tối đa bằng màn hình (cuộn); placeholder chat ngắn trên cảm
ứng và GIỮ ô chat mở sau khi gửi; tên trong chat gạch chân chấm (biết chạm được); biệt danh chuẩn hoá NFC trước giới hạn 16 ký tự;
`refresh_reused`/`unauthorized` lúc tải → mở sẵn ô mã khôi phục; vé mới (`needTicket`) tôn trọng SYSTEM BACKOFF + backoff 'auth';
`ra.frame` dùng dt THẬT (giờ máy chủ) cho tốc độ/nghiêng (dưới 20 fps không phóng đại); `__hp.net` chỉ khi `navigator.webdriver`
hoặc `?qa`; `PW_PATH` mặc định của tools/qa trỏ `scratchpad/pw`.

**Số đo lại** (máy chủ native `HPMP_TEST=1` 9260/9261, tĩnh 8817, Radeon 890M TIER 3, 1 Chrome dưới khoá GPU):
`mp2_int_e2e.mjs --bots 96` **27/27 ĐẠT** (24 bước cũ + 3 mới: bảng 👥/ẩn người chặn, CORRECT nhỏ, khoá chat đúng phút; bước
RESUME có thêm kiểm bóng ma), 0 lỗi JS (1 dòng 403 của bước mã mời sai). A/B mô-đun (84 người trong khung, fps không kẹp):
draw call +3, 0 chương trình shader mới, khung trung bình +0,04 ms; TIER 1: trần 40, draw call +4, +0,37 ms.
Điện thoại (`hp-world-work/mp2/fixer1/mobile_probe.mjs`, 844×390 cảm ứng + 6 bot): **14/14 ĐẠT**.
Còn mở (thấp): ~~rác mỗi khung của bảng tên (chuỗi khoá per tag, mảng UV) ~0,5 MB/s~~ (ĐÃ SỬA §9.9); ENTER keyframe rải 24/snapshot → tới 72
người không có mẫu 0,1–0,3 s sau RESUME; xoay tại chỗ gửi STATE 2 Hz; rejoin giữ vị trí cục bộ khi lệch ≤ 12 m.

### 9.8 Riders fixer (15/10/2026) — không kéo về oan người chơi / bot trung thực

**Vật lý thật vs trình kiểm.** `js/vehicles.js`: xe máy 16 m/s (ga 3,6 m/s², không có tăng tốc nào khác), xích lô 4,2, thuyền
10; đi bộ 3 / chạy 7 (main.js), nhảy giữ tốc độ ngang; mỗi khung dt ≤ 50 ms. Trình kiểm (`move.js`): ≤ vmax·1,2 + 1 m trong
cửa sổ 1 s / 300 ms / 4 s (thời gian client). Dốc xoắn / nhịp cầu: quãng 3D ≥ 2D nên tốc độ 2D chỉ nhỏ hơn. ⇒ hằng số và trình
kiểm KHÔNG sai; mọi CORRECT oan đo được đều do đường dữ liệu:

| # | Nguồn (đo bằng log `"msg":"correct"` mới) | Sửa | Kiểm |
|---|---|---|---|
| R1 | **Bot đóng dấu sai giờ.** e2e MP-2 (dot3): 28 bot đang lái xe máy bị CORRECT SPEED trong CÙNG 1 ms, cửa sổ 300 ms (`win` 2), 5,8 m trong 0,22 s (26 m/s, bot chạy 14,4). Bot tính vị trí ở `now` chung của vòng tick 96 bot nhưng lấy `clientMs` lúc GỬI; vòng sự kiện khựng giữa vòng (GC / IPC Playwright cùng tiến trình) → mẫu kế mang cả quãng khựng trong khe dấu 20–60 ms → 3 STATE bị từ chối liền → CORRECT. MP-1 không gặp vì bot chạy ở worker ít cấp phát | `bot.mjs`: `posT = now` ở tick, `clientMs` = `posT` (giờ của VỊ TRÍ). Client thật đã đúng (preFrame ngay sau di chuyển, dt kẹp 50 ms) | `riders_regress` (bot thật + Validator thật + khựng 120–280 ms giữa vòng: 0 vi phạm; cách đóng dấu cũ: có CORRECT); `tools/qa/mp_converge.mjs` 96 bot, 122 lần khựng: **0 CORRECT** |
| R2 | **Bot sau khi máy chủ khởi động lại.** Bot giữ vị trí + `corrEpoch` cũ, máy chủ neo ở vị trí lưu ≤ 30 s trước (epoch 0) → 7 SPEED bước đầu (`win` 4) + 29 SERVER_MOVE (epoch lệch) trong e2e; khi bot ở xa (đang lái) → 84 TELEPORT / 96 bot | `bot.mjs _rejoin`: WELCOME phiên mới → epoch 0; lệch > `REJOIN_SNAP_M` (12 m, nay ở constants.js, client dùng chung) → về điểm máy chủ, bỏ chế độ quảng trường, đi lại tới điểm hẹn | test (xa/gần/RESUME); `mp_converge --restartAtS 170` (96/96 bot đang đi bộ quanh điểm hẹn): **0 CORRECT** |
| R3 | **Client: lên rồi xuống xe giữa 2 STATE.** Máy chủ chỉ tha +9 m cho bước CÓ đổi chế độ; lên + xuống trong 66 ms → máy chủ thấy ĐI BỘ A → ĐI BỘ C cách 2–6 m → 3 STATE từ chối → CORRECT | `net.js stateNowAfterMount`: gửi STATE NGAY sau mỗi `onMount`/`onDismount` (cách STATE trước ≥ 30 ms — xô token 25/s), bước nhảy không tính vào vận tốc | test (khoảng 60–400 ms, 7 hoán vị: 0 vi phạm; client cũ: có); trình duyệt thật 28 + 21 lần lên/xuống: 0 |
| R4 | **Client: xe giao thông xô người đi bộ.** `traffic.pushOut` đẩy người ra khỏi thân xe đang chạy, không giới hạn → chạy 7 m/s bị xô thành 9,6 m/1 s trên mặt cầu HVT → CORRECT SPEED (`mp_riders` lượt 3) | `main.js updatePlayerOnFoot`: quãng dời mỗi khung ≤ tốc độ CHẾ ĐỘ (đi 3 / chạy 7, đúng luật `curMode` của STATE) × dt × 1,1 | `mp_riders` lượt 6: bài đi/chạy/nhảy trên nhịp cầu HVT 0 vi phạm |
| R5 | Phụ (thế giới): xe máy kẹt sát lan can chỗ dốc xoắn gặp nhịp HVT (−48, −905), lùi–tiến nhiều lần → cú đẩy của `resolveCollisions` đưa xe qua mép → rơi 14,5 m xuống đất dưới vòng xoắn, kẹt | `vehicles.js`: đẩy mà tới chỗ `blockedAt` (thấp hơn > 1,2 m, nước, gờ) → về chỗ cũ, dừng | không tái hiện ở lượt 6 (dốc xoắn lên + xuống); chưa có ca tái hiện chủ động (mục còn mở) |
| R6 | Trình kiểm: cú nhảy 155 m rơi vào DẢI ngoài vùng chơi ≤ 50 m chỉ bị chấm OUT_OF_BOUNDS 1 điểm/STATE (bot đứng: 2 Hz → 3 s mới CORRECT) | `move.js`: ngoài vùng (dải mềm) vẫn xét TELEPORT trước — cứng, CORRECT ngay. KHÔNG nới gì | test; abuse 22/22 |

**Log trình kiểm.** `gateway.js`: mỗi CORRECT một dòng info `"msg":"correct"` (netId, account, reason, mode/prevMode, `dist`,
`limit`, `win` 1 = 1 s · 2 = 300 ms · 3 = 4 s · 4 = bước đầu, `spanMs`, `dtS`, `points`, `lead` (ms, âm = trễ), `clamped`, from/to,
`spd`); tối đa 40 dòng/phiên. `LOG_LEVEL=debug`: cả STATE bị từ chối (`"msg":"violation"`). `MoveCheck.lastWin/lastSpan`.

**Tay cầm QA (codebase_hooks §9 mục 17).** `js/qagate.js qaAllowed()`: localhost / 127.0.0.1 / [::1] / *.localhost hoặc `?qa=1`
(không theo `navigator.webdriver`). Ngoài đó: `__hp.net` = null; khi ONLINE `__hp.teleport` từ chối, `__hp.pState/world/vehicles/
mount/player/traffic/footprints` đọc ra null (chơi một mình giữ nguyên). launch/shoot/clearance/mp2_nonet thêm `qa=1`.
`tools/qa/mp_qagate.mjs` (host `qa-off.example` → 127.0.0.1, webdriver = true, online): ĐẠT; `?qa=1` trên cùng host → có lại.
(Đổi ở §9.10 QAGATE-BYPASS: `?qa=1` chỉ còn tác dụng ở máy nhà phát triển / LAN riêng; bản thật có multiplayer: tay cầm LUÔN null.)

**Số đo** (máy chủ native `HPMP_TEST=1` 9310/9311, tĩnh 8821, Radeon 890M TIER 3, 1 Chrome dưới khoá GPU; đầu ra
`C:/Users/Admin/hp-world-work/mp2b/riders/`):
- e2e MP-2 (`mp2_int_e2e --bots 96`), cùng mã dot3 + chỉ thêm log (`e2e_base`): bot trung thực **64 CORRECT** (SPEED 35 = 28
  cùng 1 ms `win` 2 + 7 bước đầu sau khởi động lại; SERVER_MOVE 29). Sau sửa (`e2e_after2`): **27/27 bước, bot trung thực 0** —
  CORRECT duy nhất của bot là bot gian lận (TELEPORT cứng ngay); trình duyệt chỉ bị CORRECT ở các bước cố ý (teleport, lệch nhỏ).
- `mp_converge` 96 bot, 240 s, 122 lần khựng 120–280 ms giữa vòng tick, khởi động lại máy chủ ở giây 170 (96/96 bot đang đi bộ
  quanh điểm hẹn): **0 CORRECT**, 0 dòng correct.
- `mp_riders` lượt 6: 698 s trên xe, 4,6 km, tốc độ tối đa 15,64 m/s, cao nhất 20,6 m (nhịp HVT), lên dốc xoắn + nhịp tới r 1.500
  + quay đầu + xuống (7.581 / 7.025 khung chạy > 3 m/s trên 2 đoạn), phố 5.582 khung, cầu Lạc Long 482 khung; bài A (đi/chạy/
  nhảy/đổi Shift 10 lần), B (28 lần lên/xuống 60–400 ms), D (trên nhịp cầu: xuống xe, đi/chạy/nhảy, 21 lần lên/xuống): **0 CORRECT,
  0 dòng correct, 0 dòng violation (LOG_LEVEL=debug)**, 0 lỗi JS. (Lượt 3 — trước sửa R4 — bắt được 1 CORRECT SPEED khi CHẠY trên
  nhịp cầu: 9,55 m / 0,98 s, xe máy giao thông ngay đó. Bước rơi của lượt 3/6 là giả: bộ đo không xoá độ cao khi tạm dừng cho
  bài D đi bộ dọc nhịp dốc — đã sửa.)
- abuse 200 (16 lớp): **22/22 chấp nhận**, speed_hack 46/46 (p50 468 / max 624 ms), teleport 14/14, clock_dilation 11/11,
  người quan sát 0 CORRECT. `mp_qagate` ĐẠT. diag full 0 lỗi; `mp2_nonet` full: 0 request mạng/WebSocket, 0 lỗi; waterbfs đạt.
  `npm test` 160 (159 đạt, 1 bỏ qua sẵn), tests/net 23/23, `mp2_c1_unit` 278/278.

**Công cụ.** `tools/qa/mp_riders.mjs` — 1 Chrome (khoá GPU) trên máy chủ test LOG_LEVEL=debug: đi/chạy/nhảy/đổi Shift, lên–xuống
dồn dập, tài xế tự động bấm W/A/S/D (KeyboardEvent → input.js) theo đồ thị phố thật + dốc 248 → dốc xoắn 349 → nhịp 242 tới
r 1.500 → quay đầu → xuống → cầu Lạc Long; trên nhịp cầu: xuống xe, đi/chạy/nhảy, lên–xuống dồn dập. ĐẠT = 0 CORRECT trình duyệt +
0 dòng correct/violation + 0 lần rơi. `tools/qa/mp_converge.mjs` — 96 bot dồn về 1 điểm (như e2e) + khựng vòng sự kiện +
khởi động lại máy chủ.

### 9.9 Bảng tên trong đám đông dày — gỡ chồng trên màn hình + 0 rác mỗi khung (15/10/2026)

Đóng 2 việc mở của §9.6/§9.7: "96 người trong 13 m → bảng tên chồng nhau" và "rác mỗi khung của bảng tên ~0,5 MB/s".
Phạm vi: `js/net/nametags.js`, móc nhỏ trong `js/net/remote_avatars.js`; test `tests/net/nametags.test.mjs`; công cụ
`tools/qa/mp_tags_{declutter,page,summary}.mjs` (+ kịch bản `SC.dense` trong `tools/qa/mp_c2_page.js`). Không đổi giao thức,
máy chủ, `main.js`, `net.js`.

**Cách làm.** `remote_avatars` đưa MỌI người có tên trong 25 m (≥ 2,5 m) vào `tags.tagA()` theo THỨ TỰ ƯU TIÊN = khoảng cách
× 0,7 nếu bảng đang hiện × 0,25 nếu là bạn (`setFriends`) / × 0,5 nếu huy hiệu 1 (sắp xếp chèn trên mảng tái dùng).
Hai mức ưu tiên bạn/huy hiệu **chưa nối** (GĐ3: danh sách bạn, huy hiệu chủ/điều hành): `setFriends` chưa có nơi gọi và máy chủ
luôn gửi `badge = 0`, nên hiện chỉ mức "bảng đang hiện" là có tác dụng.
`nametags` chiếu từng bảng ra hình chữ nhật màn hình (đơn vị nửa-chiều-cao NDC, từ R/UP/F của camera — không cần cỡ canvas)
và xếp chỗ THAM LAM: chỗ gốc trên đầu trống → giữ; bị chiếm → thử 1 NẤC XẾP CHỒNG (nâng đúng 1 bảng); vẫn không → ẩn; ≤ 24
chỗ. Chống nháy: (1) trễ không gian — bảng đang hiện thử va chạm với hình thu 85 % (chấp nhận chồng ≤ ~7 % bề rộng), bảng đang
ẩn phải trống thêm lề 0,012 (~4 px); (2) trễ thời gian — bị chiếm liên tục 0,3 s mới ẩn, đã bị ẩn vì chồng phải trống 0,6 s
mới hiện lại, hạ khỏi nấc chồng sau 0,5 s trống; bảng mới vào tầm (quay camera) hiện ngay; (3) hiện/ẩn mờ dần 0,2/0,25 s bằng
4 MỨC MỜ có sẵn trong atlas (× co giãn 85 → 100 %) — không alpha theo đỉnh → không chương trình shader mới; (4) ô atlas đang
được vẽ ở khung trước không bao giờ bị LRU lấy (bản cũ có thể lấy → bảng mất 1 khung). Bảng gần đầu hơn: viên thuốc cách đỉnh
đầu 0,12 m ở 5 m → 0,2 m ở 25 m (bản cũ +0,22 m + lề ô → người gần có bảng lơ lửng, trông như của người phía sau).

**0 cấp phát ở vòng nóng** (nguyên nhân rác đo được, không chỉ khoá chuỗi): (a) SỐ THỰC TRUYỀN LÀM THAM SỐ cho hàm không được
inline bị đóng hộp (HeapNumber mỗi số mỗi lần gọi) — `quad(12 số)`, `tag(6)`, `ring(6)` → khối tham số `Float64Array`
(`tags.args` + `ringA(away)` / `tagA(netId, name, badge, away)`; `ring()`/`tag()` rời vẫn giữ cho test); (b) số thực gán vào
biến closure `let` mỗi khung (dt, tanH, aspect; lastNow, selAt, EMA của remote_avatars) → `Float64Array`; (c) bản ghi người
khởi tạo trường số thực bằng 0,5 (không phải Smi 0 → không đổi hidden class → không khử tối ưu "wrong map"); (d)
`addUpdateRange` đẩy 1 đối tượng mỗi khung → `_updateRange` của three r160; (e) khoá chuỗi `netId|badge|level|name` → bản ghi
theo netId + `Int16Array` ô theo mức; mảng UV → ghi thẳng; `Set` hàng chờ → mảng số; (f) `Array.prototype.sort` + hàm so
sánh mới, `drawnList.length = 0` (V8 nhả bộ đệm), `list.slice()`, `toFixed`, `Math.hypot` (builtin cấp phát) trong `frame()`;
sắp xếp chèn dùng khoá biến `v[key]` cũng đóng hộp (TIER 1: 280 KB/s) → mỗi trường 1 hàm.

**Số đo** (`tools/qa/mp_tags_declutter.mjs`, tĩnh 8823, 1 Chrome dưới khoá GPU, Radeon 890M, 1280×720; trước = mô-đun dot3
5da02c1 cùng công cụ; đầu ra `C:/Users/Admin/hp-world-work/mp2b/nametags/{before,after}/`, `summary.json`). "Chồng" = cặp bảng
trên màn hình giao nhau > 15 % diện tích bảng nhỏ hơn (đọc tứ giác billboard từ bộ đệm đỉnh, chiếu bằng camera); "bật/tắt" tính
trên người có đầu trong màn hình cách camera 3–24 m ở cả 2 khung; "nháy" = bật/tắt lại < 0,5 s.

| TIER 3 (full), 96 người | trước: cặp chồng · bật/tắt/s · nháy/s · bảng | sau: cặp chồng · bật/tắt/s · nháy/s · bảng |
|---|---|---|
| Đám đông dày 13 m, camera đứng, 20 s | 14,7 (tối đa 26) · 6,36 · 1,84 · 24 | **0,64** (tối đa 4) · 5,15 · **0** · 21,6 |
| như trên, camera quay 0,15 rad/s | 5,33 (14) · 7,14 · 1,75 · 24 | **0,69** (4) · 5,05 · **0** · 22,4 |
| góc cao 12 m nhìn xuống | 7,13 (11) · 6,16 · 1,0 · 24 | **0,52** (2) · 3,99 · **0** · 22,5 |
| Quảng trường Nhà hát (kịch bản crowd C2) | 0,53 · 2,0 · 1,0 | **0,13** · 0,62 · **0** |

TIER 1 (lite, trần 40): đám đông dày 14,8 → **0,73** cặp, nháy 1,81 → **0**; quay 5,08 → 0,86; góc cao 7,4 → 1,05, nháy 1,83 → 0.
Lượt bảng tên (ring() đầu → end(), gồm chọn/sắp ứng viên): TIER 3 0,09 → **0,13–0,16 ms** trung bình (p95 0,2 → 0,3–0,4 ms; xét
~74 ứng viên thay vì 24), TIER 1 0,07 → 0,10 ms. fps 60 (vsync) trước = sau; draw call mô-đun 3 = 3; chương trình shader trước
khi có mô-đun → sau như bản cũ (TIER 3 74 → 76, TIER 1 51 → 51 — 0 chương trình mới so với dot3); 0 lỗi JS.
Rác (CDP HeapProfiler lấy mẫu gồm cả vật đã GC, 3 cửa sổ 20 s, đám đông dày đi + camera quay; cửa sổ cuối): `nametags.js`
**326 → 21 KB/s** (còn lại = vẽ ô mới vào canvas khi bảng đổi mức/hiện — không phải trạng thái ổn định), `remote_avatars.js`
**1.250 → 257 KB/s** (TIER 1: 766 → 227); heap sau GC tăng 0,45 MB/60 s cả trước lẫn sau (không rò). Test node (`node --import
./tests/net/register.mjs --test tests/net/nametags.test.mjs`): A/B cùng đám đông chồng < 10 % bản không gỡ, 0 nháy trong 10 s
đi bộ, trễ ẩn/hiện đúng khung, bạn thắng người lạ gần hơn, vòng nóng nametags + remote_avatars < 64 B/khung (bản cũ ~6 KB/khung).

**Còn mở:** phần rác còn lại của `remote_avatars.js:frame` (~250 KB/s) theo bộ lấy mẫu nằm ở mã `interp.js` được INLINE vào
`frame()` (`Track.sample/_raw/_vel` ghi số thực + `Math.hypot` — builtin cấp phát; trong node tách được: `sample`/`_raw`/`_vel`
1,5–4,5 KB/khung khi ngoại suy) cùng `interp.js:push` 55 KB/s ở đường mạng — sửa ở `interp.js` (ngoài phạm vi lượt này):
`Math.hypot` → `Math.sqrt`, trường `out` khởi tạo số thực. Xếp chỗ tham lam theo ưu tiên (không tối ưu toàn cục) — đám đông
13 m ở 8 m camera hiện ~21/74 bảng; tên dài (40 ký tự) chiếm chỗ hơn. Chưa có "đường dẫn" nối bảng ở nấc chồng với người.

### 9.10 Fixer MP-2b vòng 1 (15/10/2026) — trước buổi chơi thử đầu tiên

Phản biện bản tích hợp MP-2b (93a75dc) → 6 phát hiện, sửa tận gốc. Đầu ra: `C:/Users/Admin/hp-world-work/mp2b/fix1/`.

| ID | Mức | Gốc | Sửa | Kiểm |
|---|---|---|---|---|
| EXPLOIT-MOUNT-TOGGLE | 4 | `move.js check()`: mỗi STATE đổi WALK↔MOTO là một "mount change" → + `MOUNT_SLACK_M` 9 m MỖI bước và vòng lùi cửa sổ bị BỎ (`if (!mountChange)`) → không cửa sổ nào; MOTO `vehicleRef 0` (xe riêng) luôn được phép. Phản biện: 120 m/s trong 25 s, 0 CORRECT (có từ dot3) | Cửa sổ **4 s** nay ĐI QUA lên/xuống xe; bù = `SLACK_ADD_M + min(MOUNT_SLACK_MAX = 2, số lần đổi trong cửa sổ) × 9 m`. Cửa sổ 1 s / 300 ms vẫn dừng ở lần đổi (giữ sửa của tích hợp: không mang tốc độ xe sang đi bộ). Kẻ bật/tắt bị giữ ≤ vmax(xe máy)·1,2 + 19 m / 4 s | `riders_regress`: 60/120 m/s bật/tắt → CORRECT trong 1,5 s, 25 s → ≥ 5 CORRECT/kick; 24 m/s (1,5× xe máy) → CORRECT; 15,5 m/s bật/tắt + xe máy thường → 0 vi phạm; gọi xe 2,4 m + bước xuống 1,3 m mỗi 60 ms → 0; mount-spam 60–400 ms cũ vẫn 0 (mã cũ: test bật/tắt TRƯỢT). Lớp abuse mới `mount_toggle` (25 Hz, 120 m/s): **9/9** bị kéo về, p50 373 / max 595 ms. Chrome thật (`mp_riders`): A, B (lên/xuống dồn dập 60–400 ms) 0 CORRECT, 0 dòng correct/violation |
| OPS-STALE-TUNNEL-URL | 4 | Mọi dịch vụ `restart: "no"` → sau khi máy khởi động lại container quicktunnel nằm Exited; `up -d quicktunnel` chạy lại CHÍNH nó, nhật ký json-file còn địa chỉ CŨ; `Get-QuickTunnelUrl` lấy kết quả khớp CUỐI của cả nhật ký ở lần hỏi 2 s → in địa chỉ chết màu xanh | `chung.ps1`: `Get-QuickTunnelUrl` = `docker inspect` (Running + StartedAt) rồi `docker logs --since <StartedAt>` của container đang chạy; `Start-QuickTunnelFresh` = `rm -f -s` + `up -d --force-recreate --no-deps`. `mo-may-chu -TamThoi`: tunnel tạm ĐANG chạy → GIỮ NGUYÊN (in lại địa chỉ), không → container mới; nhớ địa chỉ in lần trước (`server/data/quicktunnel_<bộ>.txt`) → "ĐỊA CHỈ ĐÃ ĐỔI so với lần trước". Không `-TamThoi` mà tunnel tạm đang chạy → in địa chỉ thay vì "Không bật tunnel". `khoi-phuc.ps1` không dừng tunnel tạm nữa (dừng = địa chỉ mới) | Compose giả (`fix1/orphan`, node in URL ngẫu nhiên sau 4 s, restart "no"): dừng (= khởi động lại máy) → `up -d` kiểu cũ: ở giây 2 hàm mới trả RỖNG (hàm cũ trả địa chỉ cũ), sau đó địa chỉ MỚI; đường `Start-QuickTunnelFresh`: rỗng ở giây 2 → địa chỉ mới ≠ cũ (`PASS=True`). `mp2b_fix1_regress` (tĩnh) |
| DEPLOY-VERSION-GAP | 3 | Bạn bè chơi bản GitHub Pages (chỉ deploy từ nhánh chính), máy chủ dựng từ mã trên máy; "giữ nguyên" khi máy chủ đang chạy = ảnh cũ âm thầm. Không có cách nào thấy phiên bản | Ảnh máy chủ: `ARG/ENV HPMP_BUILD` (Dockerfile, đặt cuối), compose `build.args`, `mo-may-chu` đặt = git HEAD 7 ký tự (+ "+" khi có sửa chưa commit) → `/healthz` `build`. `deploy-pages.yml` ghi `version.json` {sha, date} vào bản Pages (không commit vào nhánh). Màn tiêu đề (chỉ trên `*.github.io`) thêm "· bản xxxxxxx". `Test-BuildVersions` (mo-may-chu bước 3 + cuối, trang-thai mục "Phiên bản"): máy chủ ≠ HEAD → "BẢN CŨ … tat-may-chu rồi mo-may-chu"; Pages 404 → "bản cũ, chưa có version.json"; Pages không chứa HEAD (`merge-base --is-ancestor`) → "KHÁC mã trên máy". VAN_HANH §16.1 bước 6 | `mp2b_fix1_regress`: máy chủ thử `HPMP_BUILD=abc1234` → `/healthz build` = abc1234; PowerShell thật: máy chủ abc1234 vs HEAD → 1 cảnh báo, cùng bản → [OK]; `HPMP_PAGES_URL` = tĩnh 8826 có `version.json` = HEAD → [OK], Pages mới hơn (HEAD là tổ tiên) → [OK], 404 → cảnh báo; `trang-thai.cmd` với Pages thật (hôm nay) → "[CHÚ Ý] … bản cũ, chưa có version.json" |
| OPS-NONPROGRAMMER-STEP1 | 2 | Nhấp phải "Run with PowerShell" không truyền được `-TamThoi`; sổ tay không nói thư mục dự án ở đâu / mở PowerShell thế nào | `server/ops/*.cmd` nhấp đúp (ASCII, CRLF qua `server/ops/.gitattributes`, `chcp 65001`, `pause`): `mo-may-chu-tam-thoi`, `tao-ma-moi-buoi-choi` (8 mã/3 ngày), `trang-thai`, `khoa-khan-cap`, `tat-may-chu`. VAN_HANH §0: 3 cách chạy + "Explorer → `C:\Users\Admin\hp-world` → thanh địa chỉ → gõ powershell → Enter" | `trang-thai.cmd` chạy thật (chế độ thử) — chữ Việt đúng, dừng chờ phím; `mp2b_fix1_regress` (ASCII/CRLF/gọi .ps1 có thật/`-TamThoi`) |
| MOBILE-PORTRAIT-HUD | 2 | Điện thoại dọc online: thanh trên (chấm + đồng hồ + 5 nút) xuống 2 hàng chiếm cả bề ngang, đè chữ "NHIỆM VỤ"; khung chat + Gửi đè bản đồ nhỏ (minimap.js đặt style 210×165 nội tuyến nên luật 150×118 cho điện thoại chưa từng ăn) | `css/style.css` `@media (max-width: 520px) and (orientation: portrait)`: bảng nhiệm vụ dưới thanh trên (top 60 px, online 108 px), bỏ dòng mô tả; bản đồ nhỏ 150×118 (`!important`); chat đóng rộng `100vw − 186px` (không lấn bản đồ), mở thì `100vw − 24px` và ẩn bản đồ + bảng nhiệm vụ. `body:has(#mpTrust) #rotateHint` ẩn — hộp "Máy chủ lạ" không còn bị lời gợi ý xoay ngang che | `tools/qa/mp_mobile_hud.mjs` (mới; 1 Chrome, máy chủ thử, đo hộp chữ nhật thật): dọc 375×812 + ngang 812×375, 10/10 — không giao nhau (bảng nhiệm vụ × thanh trên × bản đồ; ô nhập/Gửi/dòng chat × bản đồ/bảng/thanh trên; chat đóng × bản đồ), trong màn hình, hộp Máy chủ lạ ở trên cùng, 0 lỗi JS |
| QAGATE-BYPASS | 2 | `?qa=1` có hiệu lực ở MỌI host (link Pages + `?qa=1` = mọi tay cầm); getter chỉ null KHI ONLINE → tham chiếu lấy lúc "Khám phá" vẫn sống | `js/qagate.js`: localhost/127.0.0.1/[::1]/*.localhost luôn; địa chỉ LAN riêng (10/8, 172.16/12, 192.168/16) cần `?qa=1`; host công khai: KHÔNG BAO GIỜ. `main.js`: bản thật có multiplayer → `pState/world/vehicles/mount/player/traffic/footprints` LUÔN null (không chỉ khi online). Chỉ là RĂN ĐE — máy chủ không tin client | `mp_qagate` 3/3: host lạ online → null; host lạ + `?qa=1` → `__hp.net`/`pState` null ngay từ đầu; 127.0.0.1 → có. `mp2b_fix1_regress` (11 URL) |

**Nhỏ, rẻ (cùng lượt).** (1) Biệt danh: ≤ 2 dấu kết hợp trên một chữ, không dấu đứng sau số/ký hiệu (`textfilter.js checkNickname`;
tiếng Việt dạng tách rời vẫn qua; "Zalgo" → `chars`). (2) Client: tunnel tạm (`*.trycloudflare.com`) mất > 30 s → biểu tượng
"Khám phá · Có thể đã đổi link" + lời nhắn hỏi link mới/nhập mã khôi phục (một lần; nối lại thì xoá) — thay cho "Đang nối lại…"
mãi. (3) `config.js resolveServer`: địa chỉ tạm đã nhớ KHÔNG đè `DEFAULT_SERVER` khi đã có tên miền (xoá khỏi localStorage).
(4) VAN_HANH: mã mời ví dụ `ABCDE-FGHJK` (mã cũ là mã thật của DB thử đã huỷ). (5) `mo-may-chu`/`khoi-phuc`: 3 lời gọi
`Write-Loi 'chuỗi' + $x` (PowerShell coi `+` là THAM SỐ → chỉ in nửa đầu) bọc ngoặc.

**Đã biết, cố ý (không phải lỗi).** Gian lận NẰM TRONG dung sai không bị bắt: `SLACK_MUL` 1,2 → xe máy ×1,15/×1,2 (19,2 m/s),
chạy ×1,2 (8,4 m/s), đồng hồ ×1,1 với vị trí "trung thực" theo đồng hồ đó: 0 CORRECT (phản biện đo); khoá thời gian hiệu dụng
vẫn chặn quãng đường; ×1,3 bị kéo về 38 lần/25 s. Xe giao thông đẩy người đi bộ đã giới hạn (§9.8 R4) nhưng đẩy XE (xích lô:
cửa sổ chặt nhất 4,2 m/s) thì chưa — chưa thấy CORRECT oan, chưa thử phố đông. `interp.js Math.hypot` ~250 KB/s rác (§9.9).

**Số đo** (máy chủ native `HPMP_TEST=1` 9360/9361, tĩnh 8826, Radeon 890M, 1 Chrome dưới khoá GPU): `npm test` (thêm
`mp2b_fix1_regress` 5 + `riders_regress` +2) đạt; tests/net 28/28; `mp2_c1_unit` 282/282; abuse 200 bot (17 lớp): mọi tiêu chí
PASS, bot trung thực 0 CORRECT; `mp_qagate` 3/3; `mp_mobile_hud` 10/10 (2 lượt); `mp_riders` (lái 150 s, 1 km): A + B
(lên/xuống dồn dập) 0 CORRECT, máy chủ 0 dòng correct / 0 violation (LOG_LEVEL=debug), 0 lỗi JS — C/D chưa tới dốc HVT vì tài xế
tự động kẹt ở điểm xuất phát ngẫu nhiên (lỗi công cụ, lượt đủ 720 s đã dừng giữa chừng); một mình: diag full + lite "TẤT CẢ THỰC
THỂ OK — 0 lỗi JS", `mp2_nonet` full + lite (0 request lạ, 0 WebSocket, 0 lỗi), mobile 0 lỗi JS, waterbfs đạt, check_assets ĐỦ.

### 9.11 Đợt sửa 25 lỗi (19/10/2026) — hành vi máy chủ/client đổi (chi tiết + test: KNOWLEDGE §10 các mục G1–G7 và mục TÍCH HỢP)

| Vùng | Đổi gì | Test |
|---|---|---|
| Bộ lọc `textfilter.js` (G1) | Tokenizer đọc HAI cách: mép chữ số/leet = phân cách (luồng chính, `đi!` không còn bắt nhầm), luồng phụ `toks.alt` đổi mép thành chữ (trừ `!`/`¡`) để vẫn bắt `5ex`/`$ex`/`đi7`; ghép cặp tách không đều `toks.pairs` (chỉ khoá ĐÚNG một mẫu một-từ có dấu hoặc ≥ 4 chữ); hit `self_harm` = XÚI GIỤC → `hate`/blockflag, không support CHỈ khi nhắm rõ người khác (R1 19/10: mày/bạn/cậu + hành vi + `đi`; `sao mày không … đi`; `… đi mày`; `tao muốn mày …`); `m`/`mi` (teencode = mình), lời hẹn `với/cùng/nhau`, ngôi 1 xen giữa → GIỮ tự hại + support (mơ hồ thì giữ lời hỗ trợ) | `safety_filter_edge`, `safety_filter_uneven_split`, `safety_selfharm_incitement` + corpus |
| Chat `chat/index.js` (G2) | Dòng tự hại bị cổng mute/quá dài/rate/slow/trùng từ chối vẫn `support:true, flagged:true` (thứ tự cổng + mã giữ nguyên); một báo cáo tự hại mở / tài khoản / 30 phút, ≤ 2 cảnh báo; `blocks()` ĐÓNG khi chưa nạp/nạp lỗi (thử lại 1/2/5/30 s) — vài ms đầu sau `player:join` chưa nhận chat; `context()` chỉ neo chatRef của chính target ≤ `EVIDENCE_MS` | `fix_chat_{selfharm_reject,selfharm_flood,block_failopen,report_anchor}` |
| Auth + lưu tiến trình (G3) | `LIMITS.refreshAccount` [1/30 s, 5] sau mọi nhánh từ chối; `purgeRefreshTokens` dọn `revoked_at` > 14 ngày; migration 012 (chỉ mục `rotated_from` + một phần `revoked_at`); `flush()` lỗi → hàng chờ retry theo tài khoản (≤ 10 000), gộp lúc GHI lần sau | `fix_auth_refresh_growth`, `fix_persist_flush_retry` (+ `_own`) |
| Gateway / move (G4) | Hạn mức log riêng `corrLogN`/`violLogN` (40 mỗi loại); STATE có ref xe dùng chung do phiên khác giữ trong grace 1 s sau BUSY bị bỏ trước Validator (≤ 6/đợt), STATE đi bộ kế tiếp mang `MCF.MOUNT_CHANGE` | `gw_correct_log_quota`, `gw_busy_mount`, `move_busy_mount_acc`, `core_session` |
| Client mạng (G5) | Kho refresh nhiều tab (đọc lại trước mỗi refresh, Web Locks `hp3d-refresh`); watchdog nhận tin 5 s ở worker (mã 4000); chưa-live 15 s → Khám phá; lỗi join hiện ở màn tiêu đề; máy chủ CŨ → `#mpServerOld` + thử lại 60 s; vào lại snap > 0,5 m; cờ `placing` chặn STATE của forceDismount; khoá vĩnh viễn hiện "vĩnh viễn" | `tests/net/*` (8 tệp mới) |
| Giao diện (G6) | `body.touch` (input.js); chat tablet tránh joystick; nút tên chat vùng chạm ≥ 32 px; bảng tên thử trong-màn-hình dọc bất đối xứng | `mp_mobile_hud` 33/33, `tests/net/nametags` |
| Vận hành (G7) | `ensureEnvFile` không sinh lại `DB_PASSWORD` khi `.env` đã có bí mật khác (thoát hiểm `HPWORLD_ALLOW_DB_PASSWORD_REGENERATE=1` + xoá volume) | `ops_env_db_password` |

**Còn mở sau đợt này.** (1) `server/bots/lib/bot.mjs _rejoin` vẫn giữ vị trí ≤ `REJOIN_SNAP_M` khi takeover (client đã snap > 0,5 m).
(2) Xô truyền tải `s.bChat` của gateway (2 tin/s) bỏ dòng TRƯỚC `chat.handle` → dòng tự hại khi spam quá nhanh không có SUPPORT_LINE.
(3) ipad/ipadpro: `#touchButtons` đè `#minimap` góc phải dưới. (4) Flush lúc tắt máy chủ mà lỗi DB thì hàng vẫn mất.
(5) `#mpServerOld` dùng style nội tuyến chép từ `#mpReload` — nên chuyển vào css. (6) Tách không đều `s ex`, `j av`, `x xx` vẫn lọt (như dot3).

---

## 10. Đợt 0 — tuân thủ + an toàn trẻ em (21–22/10/2026)

Đợt 0 gồm **15 gói việc** (D0-1 … D0-15; đặc tả: `docs/multiplayer/DOT0_SPEC.md`), đã gộp vào nhánh `dot0` / bản này và
**CHƯA triển khai lên máy chủ thật của chủ dự án**. Mọi con số dưới đây đọc từ mã đã gộp; nơi nào ghi "đổi" là đổi so với
hành vi trước Đợt 0. Thứ tự triển khai (spec §0.4): **trang client (Pages) TRƯỚC, máy chủ SAU** — client mới gửi thêm
`ageBand` khi tạo tài khoản (máy chủ cũ bỏ qua trường lạ), còn máy chủ mới BẮT BUỘC `ageBand` nên client cũ sẽ bị 400
nếu làm ngược thứ tự.

### 10.1 Mã giao thức mới (`js/shared/protocol.js`)

`PROTO_VERSION` giữ **1**; chỉ thêm giá trị mã, không đổi bố cục byte nào. Client cũ bỏ qua EVENT lạ (`net.js onEvent`
`default: return`) và coi `CLOSE.KICKED` là "không nối lại".

| Mã | Giá trị | Nghĩa |
|---|---|---|
| `EVENT.PLAYTIME` | 8 | args `[PLAYTIME_KIND, usedMinToday, limitMin (0 = không giới hạn), minutesUntilReset]` |
| `EVENT.CHAT_MODE` | 9 | args `[CHAT_MODE, CHAT_MODE_REASON, waitMin (0 = không áp dụng)]` |
| `CHAT_CODE.PRESET_ONLY` | 9 | tài khoản đang ở chế độ câu soạn sẵn gửi chữ tự do |
| `CHAT_CODE.PERSONAL_INFO` | 10 | bị chặn vì thông tin cá nhân (SĐT, link, tên MXH, địa chỉ nhà, tên trường) |
| `KICK_REASON.PLAYTIME` | 8 | hết giờ chơi hôm nay |
| `KICK_REASON.ACCOUNT_DELETED` | 9 | tài khoản bị xoá theo yêu cầu (D0-15) |
| `PLAYTIME_KIND` | 1/2/3 | `REMINDER` / `WARN` / `OVER` |
| `CHAT_MODE` | 0/1 | `PRESET` / `FREE` |
| `CHAT_MODE_REASON` | 0–6 | `NONE`, `AGE`, `NEW_ACCOUNT`, `PLAY_TIME`, `SANCTION`, `SWITCH_OFF`, `UNKNOWN_AGE` |
| `API_ERR` mới | chuỗi | `age_band_required`, `bad_age_band`, `age_blocked`, `age_change_denied`, `playtime_over` |

### 10.2 HTTP API — người chơi

| Đường | Vào | Ra / lỗi |
|---|---|---|
| `POST /v1/auth/guest` | `{nickname, deviceId, inviteCode?, appearance?, ageBand}` | 200 như cũ + `account.ageBand`; 400 `age_band_required` (thiếu `ageBand`), 400 `bad_age_band` (sai chuỗi), 403 `age_blocked` (`u12`) |
| `POST /v1/account/age` | `{accessToken, ageBand}` | 200 `{account}`; 400 `bad_age_band`; 401 `unauthorized`; 403 `age_change_denied` (nâng nhóm sau khi đã khai); 403 `banned`; 403 `age_blocked` (đặt `u12`: VẪN lưu rồi từ chối); 429 `rate_limited {retryAfterS}` |
| `POST /v1/join` | `{accessToken, proto, tier, worldVersion?}` | xem thứ tự kiểm dưới đây |
| `POST /v1/account/delete-request` | `{accessToken}` — **mọi trường khác bị bỏ qua, không lưu, không ghi log** | 200 `{request: {id, status: 'pending', requestedAt: ISO}, already}`; 401 `unauthorized`; 429 `rate_limited {retryAfterS}` |

**Tạo tài khoản (D0-3).** Chỉ lưu **NHÓM TUỔI** (`accounts.age_band` + `age_set_at`); mọi trường lạ trong body (ví dụ
`birthYear`) bị bỏ qua. Thứ tự thực tế trong `server/src/api/auth.js`: kiểm hình dạng `nickname`/`deviceId`/`inviteCode` →
kiểm `ageBand` (thiếu/sai/`u12` → từ chối) → hạn mức `guestDevice` → kiểm biệt danh → mã mời → MỘT giao dịch CSDL. Nhờ vậy
một khai báo bị từ chối **không tạo gì** (không account, không character, không tiêu mã mời) và không tiêu hạn mức thiết bị.

**Đổi nhóm tuổi (D0-3).** Người chơi chỉ được GIỮ hoặc **HẠ** nhóm; nâng nhóm phải qua trang quản trị (§10.3). Lần khai đầu
tiên từ `NULL` được chọn bất kỳ nhóm. Câu `UPDATE … FROM (SELECT …) prev` so nhóm mới với chính dòng nó khoá, nên hai tab
đua nhau không thể nâng nhóm. Đổi nhóm **có hiệu lực ở lần vào sau**, trừ khi HẠ: phiên đang chạy áp ngay (`live.ageBand` +
bus `account:age_band`). Đặt `u12` thì lưu xong kết thúc phiên đang chạy bằng `SYS KICK(ADMIN=1)` + đóng `4009`.
Hạn mức: `ageAccount` 5/giờ/tài khoản; route còn có hạn mức IP `refreshIp`.

**`/v1/join` (D0-3, D0-4, D0-15S)** — thứ tự kiểm trong `server/src/api/join.js`:
`proto` (409 `proto_mismatch`) → access token (401) → hạn mức `joinAccount` (429) → đọc dòng tài khoản: không có **hoặc
`status='deleted'` → 401 `unauthorized`** → cấm → 403 `banned` → `u12` → 403 `age_blocked` → **dưới 18 (kể cả `NULL`) đã
hết giờ hôm nay → 403 `playtime_over {retryAfterS, resetAt}`** → hàng chờ. Nhóm tuổi đọc từ CSDL, KHÔNG từ JWT hay body
(token không mang tuổi). `retryAfterS = ceil(msUntilVnMidnight/1000)`; `resetAt` = ISO của 0 giờ Việt Nam kế tiếp (luôn
`17:00:00.000Z` vì Việt Nam là UTC+7 cả năm). Người lớn không tra bảng giờ chơi.

**Yêu cầu xoá tài khoản (D0-15S).** Chỉ là YÊU CẦU: không xoá gì, không chặn chơi. Route cố ý KHÔNG đi qua `/v1/join`, nên
tài khoản bị cấm, dưới 12 hay hết giờ vẫn gửi được. Thứ tự: xác thực token → đọc `status` (không có/`deleted` → 401) → hạn
mức theo TÀI KHOẢN `deleteRequestAccount` 5/giờ (kiểm SAU xác thực, TRƯỚC khi ghi; cả lần `already` cũng tiêu hạn mức) →
`INSERT … ON CONFLICT DO NOTHING` dựa vào chỉ mục một phần `deletion_requests_pending_idx`, rồi đọc lại dòng đang chờ:
hai tab gửi cùng lúc vẫn chỉ MỘT dòng, tab sau nhận `already: true` cùng `id`. Lần đầu gửi `alerts.send('delete_request', …)`
(không kèm biệt danh/mã tài khoản; lỗi gửi tin không làm hỏng yêu cầu). Route có hạn mức IP `refreshIp` như route tuổi.

**Sau khi tài khoản bị xoá (bia mộ `status='deleted'`):** `/v1/auth/refresh` với refresh token cũ → 401 `unauthorized`;
`/v1/auth/recover` với mã khôi phục cũ → 401 `recovery_invalid` (hash đã xoá); `/v1/join` với access token còn hạn → **401
`unauthorized`** (KHÔNG phải 403 `banned`); `/v1/account/age` → 401 `unauthorized` (tài khoản bị cấm vẫn 403 như cũ).

### 10.3 HTTP API — trang quản trị (`server/src/admin/index.js`)

Mọi route dưới đây nằm sau lớp an ninh + xác thực như các route `/admin/api/*` khác (§3.6). Nhãn trên trang:
tab **"Tổng quan"**, **"Báo cáo"**, **"Xoá tài khoản"**, **"Người chơi"**, **"Mã mời"**, **"Thông báo"**, **"Bộ lọc chat"**,
**"Mạng"**, **"Nhật ký"**.

| Đường | Vào | Ra |
|---|---|---|
| `GET /admin/api/players` · `GET /admin/api/players/:id` (D0-13) | như cũ | thêm `ageBand` (`null` = "chưa khai") và `todayMin = floor(playtime.usedTodayS(accountId)/60)`; thiếu dịch vụ `playtime` hoặc lỗi CSDL → `todayMin: null`, danh sách vẫn tải |
| `POST /admin/api/players/:id/age` (D0-13) | `{ageBand}` | 200 `{ok, ageBand, previous}`; 400 `bad_request` (id sai) / `bad_age_band`; 404 `not_found`. Chủ dự án đặt MỌI nhóm kể cả NÂNG, một câu `UPDATE … FROM (SELECT …) prev`, ghi `admin_audit` `age_set {from, to}`; phiên đang chạy nhận `live.ageBand` + bus `account:age_band`, đặt `u12` thì `sessions.kick(KICK_REASON.ADMIN)` |
| `GET /admin/api/safety` (D0-13) | — | `{chatFreeText, configChatFreeText, overridden}` |
| `POST /admin/api/safety` (D0-13) | `{chatFreeText: boolean}` | 200 cùng hình dạng; 400 `bad_request` nếu không phải boolean. Ghi `admin_audit` `chat_free_text {from,to}`, phát bus `safety:switch` (mọi phiên đang chạy nhận `EVENT CHAT_MODE` NGAY). Đặt bằng đúng giá trị trong tệp cấu hình = BỎ ghi đè. Ghi đè chỉ trong RAM — **mất khi khởi động lại** |
| `GET /admin/api/deletions?status=pending\|done\|all` (D0-15S) | mặc định `pending`; giá trị khác → 400 `bad_request` | `{requests: [...], pending: <số đang chờ>}`; mỗi phần tử `{id, accountId, status, requestedAt, doneAt, doneBy, displayName, waitH, online}` — `displayName` = tên hiện tại (`null` sau khi xoá), `waitH` = số giờ đã chờ làm tròn xuống (với `done`: từ lúc yêu cầu tới lúc xoá), `online` = đang có phiên. `pending` xếp CŨ NHẤT trước; `done`/`all` mới nhất trước; tối đa 200 dòng |
| `POST /admin/api/deletions/:id/erase` (D0-15S) | body JSON `{}` | 200 `{ok: true, already, accountId, erased: {chatLog, playtimeDays, refreshTokens, identities, blocks, character, reportsAsReporter}}`; 400 `bad_request` (id không phải số nguyên dương); 404 `not_found`. Yêu cầu đã `done` chạy lại → `already: true`, mọi bước là no-op, không lỗi, không vỡ FK. Ghi `admin_audit` `account_erase`, `target` = accountId, `detail = {requestId, already}` — KHÔNG biết danh |

### 10.4 WebSocket (`server/src/game/gateway.js`, `playtime.js`, `chat/index.js`)

**Cổng tuổi HELLO (J2).** Cùng một predicate áp dụng ở lần đọc ban đầu, fresh, vòng đọc cuối khi nhóm tuổi đổi và ngay
trước attach: `canPlay(band)` và, nếu `demo.public`, chỉ nhận `16-17`/`18+`. Hạ xuống `14-15` giữa fresh/final →
`SYSTEM KICK(ADMIN)` + đóng 4009, không WELCOME/attach. Bản đóng (`demo.public=false`) giữ nhóm tuổi được `canPlay` cho phép
và kiểm lại hạn mức giờ chơi tương ứng. Schema dùng `12-13`/`14-15`; hồi quy còn tiêm giá trị `13-15` tại ranh giới đọc
để kiểm đúng tình huống yêu cầu J2 mà không sửa constraint/migration.

**Đọc cuối HELLO — quyết định sau kiểm host (31/10).** `readFinalAccount` GIỮ transaction J2: BEGIN ·
`SELECT status, age_band FROM accounts … FOR UPDATE` · SELECT aggregate sanctions · COMMIT (4 statement/lượt). Bản gộp một
câu ở dưới đã thử trên Postgres 17 thật và TRƯỢT `server/test/j2_hello_final_lock_pg.test.js`: ban có hạn commit trong lúc
câu gộp chờ khoá hàng (INSERT sanctions giữ KEY SHARE qua FK) không được thấy vì aggregate dùng snapshot đầu câu → WELCOME
cho người bị ban. Câu SELECT sanctions riêng chạy SAU khi có khoá nên thấy ban. Chỉ còn bỏ `latestSanctionMs` đầu (11 SQL
chờ thay 12). Đo pg17 (loopback trong Docker, 100 HELLO, pool 8, 3 lượt): J2 median p95 324,7 ms; bản hiện hành 341,2 ms
(295,5/341,2/404,3); câu gộp 196,8 ms — cả ba ≤ 1 s, nên không cần đánh đổi tính nhất quán lấy tốc độ. Mô hình 100 ms/
statement của PGlite bên dưới vẫn không thể ≤ 1 s với pool 8 (cận 11 × 100 ms = 1,1 s/HELLO); muốn giảm thật thì dùng
hàm PL/pgSQL VOLATILE (snapshot mới cho từng câu bên trong, cần migration) hoặc đặt DB gần gateway.

**Đo reconnect (J2F, BOX 31/10).** `node tools/qa/j2_hello_storm.mjs --driver pg --port 18001 --clients 100 --pool 8 --out <result.json>`
dùng Postgres 17 local, compose `fixj2`, fixture `16-17`, pool đã mở/cache admission lạnh; mở 100 WebSocket trước rồi
HELLO đồng thời đến WELCOME (chưa READY). Mọi cổng 18000–18019, DB tạm tmpfs được dọn trong `finally`, không `.env`.
Harness ghi CPU trước (mẫu 1 s), từ chối chạy pg nếu CPU >25% để caller đợi máy rảnh. Phân biệt SQL chờ trước `sessions.create`
với SQL phát trước WELCOME (có thể thêm trust write bất đồng bộ).

Bản đề xuất F3 (chưa đạt consistency) dùng một statement CTE `MATERIALIZED` lấy `accounts ... FOR UPDATE`, rồi LATERAL aggregate ban/sanction.
Khóa cùng hàng tài khoản tới hết implicit transaction; thiếu account vẫn trả null, ban vĩnh viễn/có hạn/thu hồi/hết hạn
và `starts_at` của mute/shadow giữ quy tắc cũ. Mỗi lượt vòng band gọi đúng một statement thay BEGIN + hai SELECT + COMMIT.
Bỏ thêm `latestSanctionMs` đầu vì kết quả luôn bị final read ghi đè; đường refresh sanction khác giữ nguyên.
Không đổi vòng tuổi, giới hạn 4 lượt, predicate public 16+ hay kiểm socket sau await.

BOX không có PostgreSQL. Ba lượt trước và ba lượt sau dưới đây là PGlite + pool mô phỏng 8 + 100 ms/statement, **không phải đo p95 PostgreSQL**:

| Mô hình 100 ms/query | CPU trước | p50 ms | p95 ms | max ms | SQL chờ / phát |
|---|---:|---:|---:|---:|---:|
| J2 trước 1 | 25.49% | 30865.40 | 49232.02 | 51270.31 | 12 / 14 |
| J2 trước 2 | 15.90% | 30737.79 | 49034.36 | 51069.90 | 12 / 14 |
| J2 trước 3 | 13.30% | 30771.19 | 49152.85 | 51200.34 | 12 / 14 |
| J2F sau 1 | 48.58% | 9780.45 | 10408.32 | 10464.61 | 8 / 10 |
| J2F sau 2 | 44.81% | 9856.41 | 10487.22 | 10556.87 | 8 / 10 |
| J2F sau 3 | 42.64% | 9832.51 | 10498.19 | 10526.38 | 8 / 10 |

SQL chờ/phát lần lượt là SQL awaited và SQL submit trước WELCOME (thêm hai trust write): 12/14 → 8/10.
CPU trước ba model sau 42.64–48.58%; đây là mô phỏng RTT trong BOX, không đáp ứng điều kiện host rảnh cho acceptance pg.

Median p95 mô hình: 49152.85 → 10487.22 ms. 12 → 8 SQL chờ: cận đơn lẻ 1.200 → 800 ms; cận khối lượng toàn bộ
100 HELLO/pool8 = 15.000 → 10.000 ms; cận p95 = 14.250 → 9.500 ms. Lịch 13 đợt giữ 8 kết nối: max 15.600 → 10.400 ms,
p95 14.400 → 9.600 ms. Còn chưa tính thực thi SQL/JS. Vì vậy mô hình này **không thể p95 ≤1 s với pool8**.
PGlite tuần tự hoá transaction, gồm các chờ RTT bên trong BEGIN/COMMIT, nên J2 còn cao hơn cận pool lý tưởng; không suy
mức giảm 49 s→10 s thành cải thiện PostgreSQL thực. Bước tiếp theo nếu RTT thật 100 ms: đo queue/RTT thực, đưa DB gần gateway,
hoặc thiết kế batch/cache admission với cơ chế vô hiệu hoá nhất quán. Không đổi `db.poolMax` trong J2F.

**Host checks for Claude:** ba lượt pg trước/sau trên host rảnh, median p95 mục tiêu ≤1 s, lưu CPU/JSON. Số pg J2 cũ
806,63 ms chỉ một lượt; reviewer nêu 1.179,6/1.032,2/1.411,3 ms khi host bận, nên chưa phải acceptance tái lập. Sau J2F:
**chưa đo pg**. PGlite xác nhận kết quả/refusal và số statement nhưng không chứng minh cạnh tranh MVCC giữa hai connection:
SELECT mới dùng một statement snapshot; transaction cũ đọc sanction ở snapshot READ COMMITTED sau khi lấy account lock.
**F3 chưa đạt consistency để merge:** INSERT timed ban giữ KEY SHARE do FK của accounts; SELECT final lấy snapshot
rồi chờ FOR UPDATE; ban COMMIT; SELECT tiếp tục với snapshot cũ có thể bỏ sót ban dù account vẫn active. Tx J2 đọc
sanction ở snapshot mới sau khóa. `j2_hello_final_lock_pg.test.js` quan sát lock wait thật rồi commit ban và đòi
BANNED/no session; BOX skip. Cần giải quyết lịch này (routine phía DB hoặc giữ đọc sau lock), không thêm DDL/quyền
CREATE vào gateway để lách phạm vi cấm migration. Bằng chứng và giới hạn tại
`/work/evidence/J2F/storm-summary.json`, `storm-{before,after}-{1,2,3}.json`, `docs/J2F_REPORT.md`.

**CHAT_MODE (D0-5).** Máy chủ tính chế độ từ CSDL: `age_band`, `accounts.created_at`, `play_seconds` và
`max(starts_at)` của mute/shadow/ban CHƯA thu hồi (kick/warn không tính), rồi gọi `chatModeFor()`
(`js/shared/safety.js`) — KHÔNG tin bất cứ gì client gửi. Phiên mới mặc định `chatMode='preset'` (đóng khi chưa biết).
`EVENT CHAT_MODE [mode, reason, waitMin]` gửi một lần sau **READY** và sau **RESUMED**; gửi lại mỗi khi chế độ HOẶC lý do
đổi: trước mỗi tin chat, vòng quét 10 s/lần, bus `sanction` (EVENT SANCTION đi trước; thu hồi → đọc lại chế tài còn hiệu lực
từ CSDL), bus `account:age_band` (hạ nhóm áp ngay) và bus `safety:switch` (công tắc khẩn). `waitMin = ceil(waitS/60)`.
Lỗi CSDL khi đọc chế tài lúc HELLO → `SYSTEM BACKOFF` + đóng 1001, không bao giờ vào phiên với trạng thái chế tài chưa biết.
Thứ tự xét của `chatModeFor`: `SWITCH_OFF` → `UNKNOWN_AGE` (band `NULL`) → `AGE` (không phải 16-17/18+) → `SANCTION`
(chế tài trong `CHAT_FREE_CLEAN_DAYS` ngày) → `NEW_ACCOUNT` (thiếu tuổi tài khoản HOẶC thiếu giờ chơi; `waitS` = mức thiếu
LỚN HƠN) → `PLAY_TIME` → `FREE`.

**Giờ chơi (D0-4).** `game/playtime.js` đếm giây chơi theo TÀI KHOẢN + ngày Việt Nam bằng đồng hồ máy chủ; bộ đếm trong RAM
đọc `playtime_daily` MỘT lần mỗi ngày (thoát vào lại/đổi máy không reset; khởi động lại máy chủ mất ≤ 30 s chưa ghi). Chỉ
phiên `active` có socket mới đếm. `EVENT PLAYTIME`:
- `REMINDER` cho MỌI tài khoản mỗi khi số giây chơi hôm nay vượt `k × PLAYTIME_REMINDER_S` (k = 1, 2, …; người lớn
  `limitMin = 0`);
- `WARN` MỘT lần cho tài khoản dưới 18 (kể cả `NULL`) khi còn ≤ `PLAYTIME_WARN_BEFORE_S` và chưa hết giờ;
- `OVER` MỘT lần khi đã dùng hết hạn mức; sau `PLAYTIME_KICK_GRACE_MS` (mặc định 3 s): `SYS KICK(KICK_REASON.PLAYTIME=8)`
  + đóng `CLOSE.KICKED` (4009); phiên KẾT THÚC (không limbo, không RESUME được), vị trí đã được lưu. Nếu qua 0 giờ VN
  trước lúc hết ân hạn thì không đá (quỹ ngày mới). HELLO bằng vé xin trước khi hết giờ nhưng tới sau → cũng
  `SYS KICK(8)` + 4009 và không tạo phiên.
- `PLAYTIME_ENFORCE=false`: vẫn đếm + gửi `REMINDER`, nhưng KHÔNG `WARN`/`OVER`/đá/chặn vào.
- Qua 0 giờ VN: bộ đếm về 0, cờ WARN/REMINDER reset, `sessions.flush()` chạy một lần để phần trước 0 giờ không dồn sang ngày mới.
- Nhóm tuổi đọc lại từ phiên ở MỖI nhịp đếm (`TICK_MS` = 1 s) → HẠ nhóm áp ngay cả hạn mức ngày.

**CHAT (D0-5, D0-1).** Phiên ở chế độ `preset` gửi chữ không khớp `presetId(text)` → `EVENT CHAT_REJECTED [9, 0]`, không ai
nhận. Nếu chữ đó có từ TỰ HẠI → vẫn gửi `EVENT SUPPORT_LINE` trước và vẫn vào báo cáo tự hại (đường `rejectSupport` sẵn có).
44 câu soạn sẵn đi qua ĐỦ các cổng cũ (tốc độ, trùng lặp, bộ lọc, mute). Tin bị chặn mà MỌI lý do chặn thuộc
`{url, phone, handle, address, school}` → `CHAT_REJECTED [10, 0]`; có thêm tục/tình dục/thù ghét/lừa đảo → `[5, 0]` như cũ.
Bộ lọc (D0-1) thêm mã `address` (số nhà, ngõ/ngách/hẻm/kiệt, N/M + tên, phòng + tòa/tầng/chung cư) và `school` (bậc học +
tên, "học trường" + tên, "trường" + tên riêng), bịt lỗ hổng tên mạng xã hội (`ins`, "có zalo không", "za lô", "dzalo"); biệt
danh có thêm lý do `personal` (địa chỉ/trường). Bộ dò viết bằng MÃ trong `js/shared/textfilter.js` — không thêm dòng vào
`server/data/filter/*.txt`.

J2 (31/10): ngữ cảnh địa chỉ + số nhà + danh xưng viết thường và phần tên ("ở 7 anh dũng", "ở 15 chu văn an") cũng
cho `address` + `flag`. Quy tắc giữ phủ quyết hộ gia đình và từ chỉ trạng thái/câu hỏi; "nhà 2 hàng xóm", "ở ngõ một mình",
"hẻm ba con mèo" vẫn là chat thường. Không cần danh sách tên phố hay viết hoa để bảo vệ địa chỉ.

**Mua bán (D0-7).** `ACTION.GIVE` (13) khi `config.safety.tradeP2P = false` → `ACTION_RESULT.DENIED` (4) (Đợt 0 đổi từ
`UNSUPPORTED`); bật → `UNSUPPORTED` (chưa cài đặt). Mọi ACTION khác giữ câu trả lời cũ.

**Leo thang báo cáo (D0-6).** Một báo cáo của người chơi được tính vào tự khoá khi có **bằng chứng** (dòng `chatRef` của
người bị báo cáo trong 10 phút, hoặc một dòng đã giao, không ẩn, trong 60 m quanh người báo cáo trong 10 phút). Đếm người
báo cáo khác nhau theo tài khoản VÀ theo IP công cộng (/64; IP riêng/loopback không gộp). **Người báo cáo MỚI (< 1 ngày /
< 30 phút chơi) có bằng chứng VẪN ĐƯỢC TÍNH**; cột `reporter_trusted` chỉ ghi ai tin cậy theo định nghĩa cũ. Đủ
`REPORT_THRESHOLD = 3` người trong `REPORT_WINDOW_MS` = 10 phút và đích chưa bị mute/shadow:
- có ≥ 1 người báo cáo tin cậy → `autoSanction` theo thang cũ (10 phút → 1 giờ → 24 giờ; báo cáo không bao giờ đẩy lên
  `shadow`);
- KHÔNG ai tin cậy (đêm đầu) → LUÔN chỉ `mute` bậc 1 (**10 phút**) + một alert `automute`, không leo thang.

Trước khi phát sanction, mọi báo cáo được tính của đích trong cửa sổ đặt `escalated = true` → hàng chờ quản trị xếp
`(status='open' AND escalated) DESC` lên đầu (rồi cờ an toàn trẻ em, rồi mới nhất). Các lần kiểm ngưỡng của CÙNG một đích
chạy NỐI TIẾP (chuỗi promise theo đích) — hai báo cáo đồng thời chỉ ra MỘT lệnh khoá. Lỗi trong phần leo thang chỉ ghi warn;
báo cáo của người chơi vẫn trả OK. "Bỏ qua" một báo cáo gỡ khoá tự động do nó gây ra (cơ chế sẵn có).

### 10.5 Cấu hình mới (`server/src/config.js`, nhóm `safety`)

Đọc bằng `g.*` như các khoá khác; giá trị ngoài biên → `loadConfig` ném lỗi. Trong Docker, container game đọc `server/.env`
(`docker-compose.yml` `env_file`) — chủ dự án sửa khoá trong `server\.env` rồi `tat-may-chu` + `mo-may-chu`.

| Khoá env | Mặc định | Biên | Nghĩa / dùng ở |
|---|---|---|---|
| `PLAYTIME_ENFORCE` | `true` | bool | công tắc giờ chơi (D0-4) |
| `PLAYTIME_MINOR_DAILY_S` | `3600` | prod [600, 86400]; dev/test [1, 86400] | 60 phút/ngày cho dưới 18 |
| `PLAYTIME_REMINDER_S` | `1800` | prod [300, 86400]; dev/test [1, 86400] | nhắc sức khoẻ mỗi 30 phút |
| `PLAYTIME_WARN_BEFORE_S` | `300` | [0, 3600] | báo "còn 5 phút" |
| `PLAYTIME_KICK_GRACE_MS` | `3000` | [0, 30000] | từ `OVER` tới lúc đóng 4009 |
| `CHAT_FREE_TEXT` | `true` | bool | công tắc khẩn: tắt = mọi người chỉ câu soạn sẵn (D0-5) |
| `CHAT_FREE_MIN_PLAY_S` | `3600` | [0, 864000] | giờ chơi tối thiểu để gõ chữ tự do |
| `CHAT_FREE_MIN_ACCOUNT_AGE_H` | `24` | [0, 720] | tuổi tài khoản tối thiểu, TÍNH BẰNG GIỜ; `config.safety.chatFreeMinAccountAgeS` lưu bằng GIÂY (×3600) |
| `CHAT_FREE_CLEAN_DAYS` | `7` | [0, 90] | không có mute/shadow/ban mới trong N ngày |
| `TRADE_P2P` | `false` | bool | Điều 57 Nghị định 147; chỉ bật lại khi luật sư cho phép (D0-7) |
| `CHAT_LOG_DAYS` | `14` | số ngày > 0, **tối đa 14** | hạn `chat_log`. KHÔNG nằm trong `config.js`: `server/src/chat/index.js register()` đọc qua `extraEnv` (process.env hoặc `server/.env`) bằng `chatLogDays(raw)`: vắng/sai → `POLICY.RETENTION_DAYS = 14`; **> 14 bị kẹp về 14** + `log.warn` (vòng sửa 1 — hạn đã công bố ở `privacy.html`); khởi động luôn ghi `log.info('chat retention', {days})` |

`config.safety` đông cứng gồm `{playtimeEnforce, minorDailyS, reminderS, warnBeforeS, kickGraceMs, chatFreeText,
chatFreeMinPlayS, chatFreeMinAccountAgeS, chatFreeCleanDays, tradeP2P}`. **Biên prod** của `PLAYTIME_MINOR_DAILY_S` (≥ 600 s)
và `PLAYTIME_REMINDER_S` (≥ 300 s) là mức sàn thật — dev/test cho phép 1 s để test nhanh. `server/test/core_util.mjs
bootCore()` đặt thêm `CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0'` cho các test chat cũ;
`helpers/client.mjs bootTestServer` KHÔNG đặt, nên kiểm thử chấp nhận dùng mặc định thật.

### 10.6 CSDL — migration 040, 041

Migration chạy tự động lúc máy chủ khởi động (`server/src/db/migrate.js`, chỉ tiến, mỗi tệp một giao dịch, ghi
`schema_migrations` + sha256; sửa tệp đã áp chỉ ghi cảnh báo).

**`040_dot0_safety.sql`** (D0-3, D0-6):

| Thay đổi | Chi tiết |
|---|---|
| `accounts.age_band` | `text CHECK (age_band IN ('u12','12-13','14-15','16-17','18+'))`; `NULL` = chưa khai (mọi tài khoản trước Đợt 0). KHÔNG backfill |
| `accounts.age_set_at` | `timestamptz` — lần khai/hạ gần nhất (đồng hồ máy chủ) |
| `reports.reporter_trusted` | `boolean NOT NULL DEFAULT false` — người báo cáo đủ định nghĩa tin cậy cũ (≥ 1 ngày, ≥ 30 phút chơi) |
| `reports.escalated` | `boolean NOT NULL DEFAULT false` — báo cáo được tính vào một lần tự khoá (lên đầu hàng chờ) |
| `reports_escalated_idx` | `CREATE INDEX … ON reports (escalated, at) WHERE status = 'open'` |

`accounts.birth_year` có sẵn từ migration 001 nhưng **KHÔNG BAO GIỜ được ghi** (luôn `NULL`); chưa xoá cột — để đợt sau khi
có luật sư.

**`041_account_delete.sql`** (D0-15S):

| Thay đổi | Chi tiết |
|---|---|
| `accounts.deleted_at` | `timestamptz` — lúc chủ dự án xoá (`status = 'deleted'` đã có trong CHECK của 001) |
| `deletion_requests` | `id bigserial PK`, `account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE`, `requested_at timestamptz NOT NULL DEFAULT now()`, `status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done'))`, `done_at timestamptz`, `done_by text` |
| `deletion_requests_pending_idx` | UNIQUE một phần trên `(account_id) WHERE status = 'pending'` → ≤ 1 yêu cầu chờ/tài khoản |
| `deletion_requests_status_idx` | `(status, requested_at)` |

Bảng KHÔNG có cột chữ tự do: không email, không điện thoại, không lý do, không IP.

### 10.7 Hạn xoá dữ liệu (spec §0.1)

| Dữ liệu | Hạn | Ai dọn |
|---|---|---|
| `chat_log` | **14 ngày** (`CHAT_LOG_DAYS`, mặc định 14 — trước là 30) | `chat.purge()`, mỗi 6 giờ + một lần 10 s sau khởi động |
| `context` (bản chép chat) của báo cáo ĐÃ xử lý/bỏ qua | `max(CHAT_LOG_DAYS, 30)` ngày | `chat.purge()` |
| `context` của MỌI báo cáo — kể cả đang mở | **90 ngày** (`CONTEXT_MAX_DAYS`, đặt `purged_at`) | `chat.purge()` |
| Báo cáo đã BỎ QUA | 90 ngày (`DISMISSED_KEEP_DAYS`) | `chat.purge()` |
| Báo cáo ĐÃ XỬ LÝ (chỉ còn siêu dữ liệu) | 365 ngày (`ACTIONED_KEEP_DAYS`) | `chat.purge()` |
| Báo cáo còn MỞ (chưa ai xử lý) | xoá sau 365 ngày (`OPEN_KEEP_DAYS`, vòng sửa 1) | `chat.purge()` |
| `reports.reporter_ip` (mọi báo cáo, kể cả đang mở) | NULL sau 30 ngày (`RESOLVED_CONTEXT_DAYS`; IP chỉ dùng trong cửa sổ leo thang 10 phút) | `chat.purge()` |
| `playtime_daily` | 30 ngày (`KEEP_DAYS`) | `playtime.purge()`, mỗi 6 giờ + một lần 10 s sau khởi động |
| `sanctions` | giữ lịch sử ẩn danh, `account_id=NULL` khi purge; chế tài còn hiệu lực chặn purge (§11.12) | FK SET NULL (migration 196), `tombstonePurge` không xoá |
| `admin_audit` | giữ nhật ký hành động của chủ dự án; bảng không có FK về tài khoản | — |
| Dòng `deletion_requests` đã xong | giữ dấu hoàn tất ẩn danh, `account_id=NULL` khi purge | FK SET NULL (migration 196), `tombstonePurge` không xoá |
| Báo cáo do tài khoản bị purge gửi về người khác | giữ báo cáo, NULL `reporter_id`, `reporter_name`, `reporter_ip` | `tombstonePurge` tách/ẩn danh, không xoá |
| Báo cáo đã đóng về tài khoản bị purge | xoá khi qua 30 ngày sau xoá tài khoản **và** sau đóng báo cáo; báo cáo mở/thiếu ngày vẫn giữ | `tombstonePurge` |
| Bia mộ `accounts.status='deleted'` và dữ liệu cá nhân sở hữu | **30 ngày, chủ dự án duyệt 31/10/2026**; mặc định bật (`TOMBSTONE_PURGE_DAYS=30`), `0` để tắt. Qua N ngày từ xoá **và** từ từng báo cáo đóng, không còn chế tài có hiệu lực | `tombstonePurge`, lúc khởi động + mỗi 6 giờ; chi tiết §11.12 |

Báo cáo tự chụp 20 dòng ngữ cảnh lúc báo cáo (tối đa 70 mục), nên nhật ký thô 14 ngày vẫn đủ cho báo cáo đến muộn. Báo cáo
NGƯỜI KHÁC gửi (`source = 'player'`) về một tài khoản ĐÃ XOÁ giữ nguyên `target_name`/`context` theo đúng các hạn trên — đó là
hồ sơ an toàn của NGƯỜI KHÁC. Báo cáo tự động của bộ lọc (`source = 'filter'`) về tài khoản đó bị xoá ngữ cảnh + biệt danh
ngay lúc xoá tài khoản (§10.8).

### 10.8 Xoá tài khoản — `eraseAccount` (`server/src/admin/erase.js`)

Thứ tự BẮT BUỘC (đổi thứ tự là sai):

1. `sessions.kick(accountId, KICK_REASON.ACCOUNT_DELETED)` → phiên đang chạy HOẶC đang limbo nhận `SYS KICK(9)` + đóng
   `4009`, phiên kết thúc (không limbo/RESUME). Dòng lưu cuối (vị trí + giờ chơi) được xếp hàng.
2. `chat.eraseAccount(accountId)` — bỏ khỏi RAM mọi dòng của tài khoản trong `ring`, `byRef` và hàng đợi `pending` CHƯA ghi
   CSDL, cùng trạng thái RAM theo tài khoản (bucket tốc độ, chống trùng, strikes, chữ số tách, cờ lọc, cờ tự hại, cache
   chặn, cache chế tài). Tập `gone` chặn luôn một dòng đang xử lý dở lúc xoá được ghi lại sau đó.
3. `await sessions.flush()` rồi `await chat.flush()` — mọi lần ghi đang bay land TRƯỚC giao dịch dưới. Mỗi bước bọc
   try/catch: lỗi ghi không chặn việc xoá.
4. MỘT `db.tx`, đúng thứ tự: `DELETE social_blocks WHERE account_id = $1 OR target_id = $1` → `chat_log` → `playtime_daily`
   → `refresh_tokens` → `identities` → `characters` → `UPDATE reports SET reporter_id/reporter_name/reporter_ip = NULL
   WHERE reporter_id = $1` → ẩn danh mọi phần tử ngữ cảnh có `accountId = $1` trong báo cáo mà tài khoản KHÔNG phải đích
   (`{name: 'người chơi đã xoá', text: '[đã xoá]', erased: true}`, bỏ `accountId/raw/reasons`, giữ `who/ref/at/action/mark` và
   thứ tự — `jsonb_array_elements WITH ORDINALITY` + `jsonb_agg`) → báo cáo `source = 'filter'` về tài khoản: `context = '[]'`,
   `target_name = NULL`, `purged_at` → bia mộ `accounts`: `status='deleted'`, `deleted_at = COALESCE(deleted_at, now())`,
   `recovery_hash = NULL`, `age_band = NULL`, `age_set_at = NULL`, `last_seen = NULL`, `play_seconds = 0`,
   `invite_id = NULL`, `birth_year = NULL`, `verified_phone_at = NULL`, `locale = 'vi'` → `deletion_requests` đang chờ:
   `status='done'`, `done_at = now()`, `done_by = <actor>`.
5. Phòng hờ: `server/src/game/persist.js flushRows` lọc `status <> 'deleted'` NGAY TRONG câu SQL (JOIN `accounts`), nên
   hàng retry `playtime_daily` / `play_seconds` / `last_seen` không làm dữ liệu sống lại.
6. (Vòng sửa 1) Sau commit: chạy lại ba câu ẩn danh báo cáo (idempotent) trong một giao dịch ngắn thứ hai — bắt INSERT báo cáo
   đang bay đã commit giữa chừng — rồi `sessions.kick(ACCOUNT_DELETED)` thêm một lần. Ngoài ra `chat.report/flagReport/
   selfHarmReport` dừng khi tài khoản ở tập `gone` và INSERT có `WHERE NOT EXISTS (… status = 'deleted')`; gateway `admit()`
   đọc lại `status, age_band` sau lần `await` cuối (đã xoá → `KICK(9)` + 4009; u12 → `KICK(ADMIN)`; nhóm đổi → dùng nhóm mới).

**XOÁ:** biệt danh, nhân vật + ngoại hình + vị trí, nhóm tuổi, giờ chơi, mã khôi phục, refresh token, danh tính thiết bị
(`identities`), danh sách chặn hai chiều, nhật ký chat, tên + dòng chat trong các báo cáo tài khoản này ĐÃ GỬI hoặc có mặt
(đứng gần), ngữ cảnh + biệt danh của báo cáo tự động của bộ lọc về tài khoản này.
**GIỮ:** báo cáo người khác gửi VỀ tài khoản này (kể cả `context`/`target_name`, theo hạn §10.7), `sanctions`, `admin_audit`
(thêm một dòng `account_erase` không biệt danh), các dòng `deletion_requests` (bia mộ + mốc thời gian).
**KHÔNG BAO GIỜ `DELETE FROM accounts`:** `reports.target_id` là `NOT NULL … ON DELETE CASCADE`, xoá dòng sẽ xoá luôn báo
cáo NGƯỜI KHÁC gửi về tài khoản đó — kẻ quấy rối tự xoá tài khoản để xoá bằng chứng. Bia mộ không còn dữ liệu cá nhân,
FK vẫn đúng. Chạy lại lần hai: mọi bước no-op, trả `already: true`, không vỡ FK.

### 10.9 Hạn mức mới (`server/src/game/ratelimit.js`)

| Tên | Giá trị | Dùng ở |
|---|---|---|
| `ageAccount` | 5/giờ, burst 5 | `POST /v1/account/age` theo tài khoản |
| `deleteRequestAccount` | 5/giờ, burst 5 | `POST /v1/account/delete-request` theo tài khoản (mọi lần gọi hợp lệ đều tiêu) |
| `guestDevice` | 5/giờ, burst 5 | `POST /v1/auth/guest` theo thiết bị (Đợt 0 kiểm `ageBand` TRƯỚC hạn mức này) |
| `refreshIp` | 10/s, burst 200 | hạn mức IP của `/v1/account/age` và `/v1/account/delete-request` |
| `joinAccount` | 0,5/s, burst 10 | `/v1/join` theo tài khoản (hỏi hàng chờ cách ≥ 2 s) |

### 10.10 Kiểm thử của Đợt 0

Máy chủ (`npm test` trong `server/`, PGlite): `shared_safety`, `age_band`, `playtime`, `chat_gate`, `report_escalation`,
`trade_switch`, `admin_dot0`, `account_delete`, `safety_filter_personal` (`server/test/*.test.js`). Client (`tests/net/`):
`session_age`, `age_playtime_ui`, `quickpanel`, `reloadloop`, `icons`, `delete_request` (chạy kèm loader
`--import ./tests/net/register.mjs` như các tệp khác). Kiểm thử chấp nhận viết mù NGOÀI repo (`hp-world-work/dot0/acceptance/`)
do Opus giữ; người triển khai chạy `npm test` trước khi đưa lên máy chủ thật.

### 10.11 Còn mở sau Đợt 0

- **Chưa triển khai:** mã đã gộp nhưng máy chủ thật chưa cập nhật; làm đúng thứ tự client → máy chủ (§10 đầu mục). Migration
  040/041 chưa chạy trên dữ liệu thật (tự chạy khi khởi động phiên bản mới).
- **Đợt 1 (spec §5):** thang tin cậy đầy đủ thay bộ ngưỡng tạm; bánh xe câu; hoạt ảnh cử chỉ (39–44 hiện chỉ là chữ); kết bạn
  trà đá + DM; link chia sẻ an toàn (máy chủ tạo, dưới 16 không kèm toạ độ); điều khiển chạm thế hệ 2, gõ Telex/VNI; UPS +
  trang bảo trì. Trước khi mở rộng: mã phụ huynh, OTP, luật sư.
- **Giới hạn đã biết:** tuổi TỰ KHAI và tài khoản thứ hai (cần mã mời mới) là lách được — thiện chí, chưa phải tuân thủ;
  tài khoản bị CẤM vĩnh viễn không lấy được access token mới nên không tự gửi được yêu cầu xoá (chưa có đường khác — chủ dự
  án quyết định 21/10 không có liên hệ công khai; xem lại khi có đăng nhập Google/OTP); công tắc chữ tự do trên trang quản
  trị mất khi khởi động lại (phải đặt `CHAT_FREE_TEXT=false` trong `server/.env` nếu muốn lâu dài); khởi động lại máy chủ
  mất ≤ 30 s giờ chơi chưa ghi; `birth_year` vẫn còn cột (luôn NULL) chờ luật sư.
- **`server/.env.example` vẫn ghi `CHAT_LOG_DAYS=30`** và chưa liệt kê các khoá `safety` mới (spec §0.3 cấm gói việc sửa `.env*`;
  `ensureEnvFile` chỉ sinh khoá bí mật nên `server/.env` thật không chép dòng này). Từ vòng sửa 1 máy chủ KẸP giá trị > 14 về 14
  (ghi cảnh báo trong log), nên dòng cũ không còn kéo dài hạn giữ — chủ dự án vẫn nên sửa mẫu thành `14` cho khỏi nhầm (VAN_HANH §18.7).

## 11. Đợt 1 — Thấy nhau (21–22/10/2026)

Đợt 1 gồm **25 gói việc** D1-1 … D1-25 (đặc tả: `docs/multiplayer/DOT1_SPEC.md`, quyết định của chủ dự án ở cuối tệp đó).
**24 gói đã gộp vào nhánh `dot1`; D1-24** (tư thế cử chỉ của người khác trong shader kit) **dời sang nhánh `dot1b`** — chỉ làm
sau khi `dot1` và sóng hình ảnh 7 cùng gộp vào `dot3` (spec §0 luật 3). Mã **CHƯA triển khai lên máy chủ thật**. `PROTO_VERSION`
giữ **1**; `js/shared/codec.js` KHÔNG được sửa — chỉ THÊM giá trị mã. Thứ tự triển khai vẫn là **client (Pages/Workers) TRƯỚC,
máy chủ SAU** (§0.5): client mới gửi `ACTION CAPS` sau READY và sau mỗi RESUMED; máy chủ cũ trả `UNSUPPORTED` → client tắt
UI xã hội và hiện câu `socialOff`.

Máy chủ là trọng tài cho MỌI thứ xã hội: mức tin cậy, ma trận tuổi, ai nhận được chữ tự do, ai dùng link chính xác, ai đang
ngồi ghế nào — tính từ CSDL + đồng hồ + vị trí đã kiểm của máy chủ. Client chỉ hiển thị và gửi YÊU CẦU. Mọi đầu vào lạ đóng
(fail closed): nhóm tuổi `NULL` = như dưới 16, số liệu thiếu = như tài khoản mới.

### 11.1 Mã giao thức mới (`js/shared/protocol.js`)

`PROTO_VERSION` giữ **1**; chỉ thêm giá trị mã, không đổi bố cục byte nào. Client cũ bỏ qua EVENT lạ
(`net.js onEvent` `default: return`).

| Mã | Giá trị | Nghĩa |
|---|---|---|
| `ACTION.CAPS` | 18 | `arg = CAPS.SOCIAL1`; bắt tay năng lực sau READY và sau MỖI RESUMED (gắn với KẾT NỐI) |
| `ACTION.TEA_INVITE` / `TEA_ANSWER` | 19 / 20 | mời trà đá: `target = netId` / trả lời: `target = inviteId`, `arg = 1 nhận / 0 để sau` |
| `ACTION.DM_OPEN` | 21 | `target = fno` (số bạn của MÌNH); chọn người để gửi tin riêng |
| `ACTION.SIT` / `STAND` | 22 / 23 | `target = chỉ số ghế + 1` (`js/shared/benches.js`), `arg = chỉ số chỗ` / đứng dậy |
| `ACTION.OUTFIT` / `PROP` | 24 / 25 | `arg = id trang phục / đồ cầm` (0 = đồ thường ngày / tay không) |
| `ACTION_RESULT.RATE` / `TOO_FAR` / `ALREADY` | 5 / 6 / 7 | quá nhanh · ở xa quá · đã rồi (đã ngồi / đã là bạn) |
| `CHANNEL.DM` / `BENCH` / `DM_SELF` | 3 / 4 / 5 | tin riêng · ghế đá · bản sao tin riêng của CHÍNH người gửi (S2C) |
| `EVENT.EMOTE` | 10 | `[netId, emoteId]` (0 = dừng cử chỉ lặp) |
| `EVENT.LOOK` | 11 | `[netId, lo, hi]` — 8 byte ngoại hình (b4 = trang phục, b7 = đồ cầm) |
| `EVENT.TEA` | 12 | `[TEA_KIND, netId người kia, inviteId]` |
| `EVENT.FRIEND` | 13 | `[FRIEND_KIND, fno, arg]` — `ADDED` arg 0 trà đá / 1 mã; `ONLINE`/`AREA` arg = khu SPAWNS + 1 (0 = ẩn) |
| `EVENT.BENCH` | 14 | `[BENCH_KIND, benchIdx + 1, seat, freeHere 0\|1, netId]` |
| `EVENT.TRUST` | 15 | `[level, nextLevel (−1 = không có), waitS, needPlayS, needAgeS, reason, capsBits]` |
| `CHAT_CODE.NOT_FRIEND` / `DM_DENIED` / `OFFLINE` / `NOT_SEATED` | 11–14 | không phải bạn được chọn · cổng DM từ chối · bạn không online/đang ẩn · chưa ngồi ghế |
| `CHAT_MODE_REASON.BACKLOG` / `REPORTS` / `OWNER_CAP` | 7 / 8 / 9 | van tải · báo cáo bị xác nhận · trần mức của chủ dự án |
| `CAPS.SOCIAL1` | 1 | bit năng lực xã hội Đợt 1 |
| `TEA_KIND` | 1–4 | `INVITE` · `ACCEPTED` · `DECLINED` · `EXPIRED` |
| `FRIEND_KIND` | 1–5 | `ADDED` · `REMOVED` · `ONLINE` · `OFFLINE` · `AREA` |
| `BENCH_KIND` | 1–4 | `SEATED` · `LEFT` · `JOINED` · `LEFT_OTHER` |
| `TRUST_LEVEL` | 0 / 1 / 2 | `NEW` (Mới đến) · `KNOWN` (Người quen) · `LOCAL` (Người phố) |
| `TRUST_CAP_BIT` | 1,2,4,8,16,32,64,128 | `FREE_SAY` · `FREE_BENCH` · `READ_FREE` · `TEA_INVITE` · `DM` · `FREE_DM` · `EXACT_SHARE` · `FRIEND_CODE` |
| `API_ERR` mới | chuỗi | `friend_code_invalid`, `friend_limit`, `friend_exists`, `friend_denied`, `meet_not_found`, `not_in_world`, `bad_place`, `friend_confirm` |

### 11.2 HTTP API — người chơi

Mọi route xã hội dùng `Authorization: Bearer <access token>` như `api/moderation.js`; tài khoản bia mộ
(`status='deleted'`) trả 401 như không tồn tại. `GET /v1/meet/:code` là route CÔNG KHAI (không token).

| Đường | Vào | Ra / lỗi |
|---|---|---|
| `GET /v1/friends` | — | `{friends: [{fno, displayName, via, since, online, area, dm}], max, prefs: {showArea, showOnline, teaInvites}}`. `dm` = `'none' \| 'preset' \| 'free'` tính từ mức + nhóm tuổi + `via` của MÌNH; `area` = id khu SPAWNS chỉ khi bạn ấy online, 16+ và bật `show_area`; dưới 16 luôn `null`; sắp online trước |
| `POST /v1/friends/code` | body rỗng | 200 `{code: 'XXXX-XXXX', expiresAt}`; 403 `friend_denied` (công tắc `SOCIAL_CODES` tắt / bị mute/ban / chưa khai hoặc `u12`); 429 `rate_limited` (quá `SOCIAL_CODE_PER_DAY`). Đang bị shadow → vẫn 200 nhưng mã GIẢ, không lưu, không bao giờ dùng được |
| `POST /v1/friends/redeem` | `{code, confirm?}` | 200 `{friend: {fno, displayName, via: 'code'}}`; 400 `bad_request` (mã của chính mình); 403 `friend_denied` (công tắc tắt / mute/ban / người tạo bị cấm / chạm trần bạn dưới 18 của người `18+`); 404 `friend_code_invalid` (sai, hết hạn, đã dùng, người tạo đã xoá — cũng là câu trả lời khi người NHẬP đang shadow); 409 `friend_exists` / `friend_limit` / **`friend_confirm` `{adult: true}`** (người nhập dưới 18, người tạo `18+`, chưa gửi `confirm: true` — mã KHÔNG bị tiêu); 429 `rate_limited` (đã sai `SOCIAL_CODE_FAILS_PER_H` lần trong 1 giờ) |
| `POST /v1/friends/remove` | `{fno}` | 200 `{ok: true}` (xoá cả hai chiều); 404 `not_found` |
| `POST /v1/friends/block` | `{fno}` | 200 `{ok: true}` — chặn theo TÀI KHOẢN (`chat.setBlock`) + bỏ kết bạn; 404 `not_found` |
| `POST /v1/friends/prefs` | `{showArea?, showOnline?, teaInvites?}` — thiếu trường nào giữ nguyên trường đó | 200 `{showArea, showOnline, teaInvites}`; dưới 16 `showArea` LUÔN `false` (không lưu `true`) |
| `POST /v1/meet` | `{place?}` — `kind` trong body bị BỎ QUA | 200 `{code (10 ký tự), kind, place: {id, name}, expiresAt, url: '#meet=<mã>'}`; 400 `bad_place` (thiếu `place` khi không được tạo link chính xác / `place` lạ); 401 `unauthorized`; 403 `banned`; 404 `meet_not_found` (`MEET_LINKS` tắt); 409 `not_in_world` (16+ tạo link chính xác mà chưa ở trong thành phố); 429 `rate_limited` (quá `MEET_CREATE_PER_DAY`/24 giờ) |
| `GET /v1/meet/mine` | — | `{links: [{id (12 hex), kind, place: {id, name}, expiresAt}]}` — KHÔNG toạ độ |
| `POST /v1/meet/revoke` | `{id}` = ĐÚNG 12 hex thường | 200 `{ok: true}`; 404 `meet_not_found` (sai dạng / không phải link của mình / đã thu hồi) |
| `GET /v1/meet/:code` | — (công khai, 60 lượt/giờ/IP) | `{kind, place: {id, name}, expiresAt}` — KHÔNG BAO GIỜ có x/z hay tên người tạo (link chính xác chỉ lộ KHU GẦN NHẤT làm gợi ý thô); 404 `meet_not_found` (không có, hết hạn, thu hồi, người tạo bị ban/xoá, công tắc tắt) |
| `POST /v1/join` (mở rộng) | thêm `meet?`, `place?` | `spawnHint.id` ∈ `meet` · `meet_ignored` · `khu` · `resume` · id thường. Link **khu** → khu + jitter; link **chính xác** → toạ độ máy chủ CHỈ khi người mở là người tạo, là BẠN (D1-9), hoặc người mở 16+ và `canFriendByTea(nhóm người mở, nhóm người tạo)`; ngoài ra `meet_ignored` và vào chỗ thường (KHÔNG bao giờ "gần đó"). Vị trí dùng link/khu được ghi `characters.pos_*` + `pos_y = NULL` TRƯỚC khi cấp vé; link hỏng coi như không có |
| `POST /v1/account/age` (thay đổi nhỏ) | như cũ | Hạ nhóm tuổi nay phát bus `account:age_band` cả khi tài khoản OFFLINE — `friends.js` xoá tình bạn trà đá không còn hợp ma trận |

**Link hẹn — luật tạo.** Nhóm `16-17`/`18+` đang trong thành phố (phiên `active` hoặc `limbo` có entity): không gửi `place`
→ link **chính xác**, x/z = vị trí entity của MÁY CHỦ làm tròn 0,1 m, hạn `MEET_EXACT_TTL_S` (2 giờ). Mọi người khác (dưới 16,
`NULL`, hoặc 16+ không ở trong thành phố mà có `place`) → link **khu**, BẮT BUỘC chọn một trong 8 `SPAWNS`, hạn
`MEET_AREA_TTL_S` (7 ngày), x = z = NULL. Mã 10 ký tự Crockford base32 (không I/L/O/U, ≥ 2 chữ số và ≥ 2 chữ cái); CSDL chỉ
lưu `sha256(mã)` — mã thô chỉ trả cho người tạo đúng một lần. Không route nào trả toạ độ của link chính xác.

### 11.3 HTTP API — trang quản trị (`server/src/admin/index.js`)

Các route mới nằm sau lớp an ninh + xác thực như mọi `/admin/api/*` khác. Không route nào trả nội dung tin nhắn riêng, danh
sách bạn hay toạ độ link.

| Đường | Vào | Ra |
|---|---|---|
| `GET /admin/api/players` · `GET /admin/api/players/:id` (mở rộng) | — | Danh sách thêm `trust: {level, reason}` (phiên sống dùng `s.trust`; ngoại tuyến tính lại bằng `trustFor` trên đầu vào CSDL + công tắc chữ tự do + van tải; lỗi CSDL → `null`, trang hiện "—"). Trang người chơi thêm `social: {trust: {level, reason, cap}, friends, friendsU16, minorFlag, teaMatrixBlockedToday, meetLinks: [{id, kind, place, expiresAt}]}` — **chỉ ĐẾM bạn**, không danh sách, không toạ độ |
| `POST /admin/api/players/:id/trust-cap` | `{cap: 0\|1\|2\|null}` | 200 `{ok, trustCap}`; 400 `bad_request` (không phải số nguyên 0–2/`null`, id sai); 404 `not_found`. Một câu `UPDATE … FROM (SELECT …) prev` giữ giá trị cũ cho `admin_audit` `trust_cap {from, to}`; phát bus `trust:cap` → phiên sống nhận `EVENT TRUST` NGAY. Trần chỉ GIỮ XUỐNG (`Math.min(computed, cap)`), không bao giờ nâng |
| `POST /admin/api/players/:id/meet/:linkId/revoke` | `linkId` = ĐÚNG 12 hex thường (id do `/v1/meet/mine` trả) | 200 `{ok: true}` + `admin_audit` `meet_revoke`; 400 `bad_request` (id người chơi sai); 404 `not_found` (linkId sai dạng/không phải link đang mở của người đó) |
| `GET /admin/api/social` | — | `{backlog: {open, over, max}, switches: {tea, codes, dm, benchChat, meetLinks}, minorFlags: [{accountId, displayName, n}], teaMatrix: [{accountId, displayName, count}]}`. `backlog.open` = số CẶP (người báo cáo, người bị báo cáo) khác nhau có `evidence` trong báo cáo `status='open' AND source='player'`, đọc tươi; lỗi CSDL → `over: true` (van bật, đóng an toàn) |
| `POST /admin/api/social/switch` | `{name, on}` | 200 `{ok, switches}`; 400 `bad_request` (tên lạ / `on` không phải boolean / thiếu dịch vụ trust — KHÔNG đổi gì). `trust.setSwitch` ghi `admin_audit` `trust_switch` + phát bus `trust:switch` |

Trang (`server/admin/*`): danh sách người chơi có cột **"Mức"** kèm lý do (`REASON_VI`); trang người chơi có hộp **"Mức tin
cậy"** (chọn `không trần` / `trần mức 0 — Mới đến` / `1 — Người quen` / `2 — Người phố`, nút **"Lưu trần mức"**, có hộp xác
nhận), số bạn + số bạn dưới 16 + cờ **"⚠ người lớn có ≥ 3 bạn dưới 16"**, số lời mời trà đá bị ma trận chặn hôm nay, bảng
**"Link hẹn đang mở"** (mã 12 hex, loại, khu, hết hạn, nút **"Thu hồi"**). Tab **"Tổng quan"** có thẻ **"Xã hội Đợt 1"**:
van tải (`open / max`, nhãn "van tải đang bật"/"van tải bình thường"), 5 công tắc bật/tắt (tắt phải xác nhận), bảng cờ người
lớn–trẻ em và bảng lời mời bị ma trận chặn.

### 11.4 WebSocket (`gateway.js`, `social/*.js`, `chat/index.js`)

**Bắt tay CAPS (§0.5).** Sau READY và sau MỖI RESUMED client gửi `ACTION CAPS (arg = CAPS.SOCIAL1)`. Gateway đặt `s.caps` theo
KẾT NỐI (mỗi attach/takeover/RESUME đặt lại 0), trả `ACTION_RESULT OK`, gửi `EVENT TRUST` hiện tại (`forceTrust`) rồi phát bus
`social:caps` (các module gửi lại trạng thái: bạn online, ghế đang ngồi). `arg` thiếu bit SOCIAL1 → `INVALID`. Không có CAPS:
không EVENT TRUST/TEA/FRIEND/BENCH, không kênh DM/BENCH, không `S2C CHAT` kênh 3/4/5.

**Phân phối ACTION.** `CAPS` và các ACTION cũ xử lý như trước; EMOTE và MỌI type ≥ 18 đi qua `social.handlerFor(type)`:
không có handler → `UNSUPPORTED`; handler chạy async, trả mã `ACTION_RESULT` (throw/reject/không phải số nguyên → `INVALID`).
Mỗi ACTION vẫn tiêu token `s.bAction` chung.

**EVENT TRUST và thang tin cậy.** Máy chủ tính lại mức từ CSDL + đồng hồ: tuổi hiệu dụng = `now − max(created_at, trust_since)`,
giây chơi THẬT = `play_seconds − idle_seconds` + phần chưa ghi của phiên (`playSeconds − playAtLoad − idleAcc`), chế tài
mute/shadow/ban chưa thu hồi (admin/system; auto chỉ tính khi báo cáo của nó đã `actioned` hoặc còn hiệu lực), báo cáo
`actioned` trong `TRUST_L2_REPORT_DAYS`, van tải, trần mức. Mức 1: ≥ 24 h + 60 phút + sạch 7 ngày + đã khai nhóm. Mức 2: mức 1
+ 16+ + ≥ 72 h + 120 phút + sạch 14 ngày + 0 báo cáo bị xác nhận. Quyền: mức 0 có câu soạn sẵn + 24 cử chỉ + nhập vai + NHẬN
lời mời trà đá + mã kết bạn; mức ≥ 1 GỬI lời mời trà đá (riêng `16-17` mời `14-15` cần mức 2), nhắn bạn bằng câu soạn sẵn,
16+ gõ chữ ở ghế đá; mức 2 (16+) gõ chữ
quanh đây + tin riêng tự do (chỉ cùng phía 18). `CHAT_FREE_TEXT=false` đặt mọi quyền chữ tự do về false nhưng mức vẫn tính.
Tính lại: lúc admit/HELLO, trước MỖI dòng chat, mỗi `TRUST_REFRESH_S` giây, và theo bus `sanction`, `account:age_band`,
`trust:cap`, `safety:switch`. Vắng ≥ `TRUST_INACTIVE_DAYS` (60) tính theo `last_play_at` → lúc admit đặt `trust_since = now()`
và xoá các mốc `trust_l1_at/trust_l2_at/trust_free_at` (tuổi hiệu dụng về 0). Lỗi CSDL lúc đọc đầu vào → `SYSTEM BACKOFF` +
đóng 1001, không bao giờ mở phiên với mức chưa biết.

**Lọc người nhận chữ tự do (D1-7).** `presetId(text)` tính MỘT lần mỗi dòng. Người nhận chỉ nhận chữ tự do khi
`trust.caps.readFree === true` (16–17/18+, đọc từ CSDL); dưới 16/`NULL` chỉ nhận 44 câu soạn sẵn + cử chỉ. Lọc này ĐỘC LẬP
với CAPS và áp cho SAY/BENCH/DM; người gửi luôn nhận lại dòng của mình. Chặn hai chiều theo `social_blocks` + tập RAM.

**Cử chỉ (EMOTE 10).** `arg` 0 = dừng; 1..24 phải hợp `modes` của `js/shared/emotes.js`; cách nhau ≥ 1,5 s (`RATE`). Phát cho
mọi phiên `active` trong **40 m** (người gửi cũng nhận), bỏ qua người đã chặn; người bị shadow chỉ mình thấy. Cử chỉ LẶP tự
dừng khi người chơi gửi `EMOTE 0`, di chuyển > 0,5 m hoặc đổi chế độ; MÁY CHỦ tự dừng (phát `[netId, 0]`) khi cử chỉ lặp ở
≤ 1 m của một người KHÔNG phải bạn quá 10 s. Vòng nhớ RAM 10 phút (tối đa 20.000 mục, trả tối đa 40 mục) ghi cử chỉ + mẫu
"ở ≤ 2 m" mỗi phiên 5 s — chỉ làm ngữ cảnh cho báo cáo, KHÔNG phải bằng chứng khoá tự động.

**Nhập vai (OUTFIT 24 / PROP 25).** id 0..12 (0 hợp lệ); một cổng chung ≥ 2 s (`RATE`). Máy chủ ghi `characters.rp_outfit /
rp_prop` (gộp tối đa 1 lần/5 s + lúc rời phiên + lúc dừng máy chủ) và ghi đè byte ngoại hình b4/b7 NGAY trong `loadPlayer`
(đồng bộ trước khi gateway chép byte vào entity), phát `EVENT LOOK` cho mọi phiên trong `AOI.RADIUS_MAX` (kể cả người gửi;
không lọc chặn/shadow vì byte vốn nằm trên hình). Nhãn/trang phục tự làm, không quyền hạn, không tiền.

**Ghế đá (SIT/STAND, kênh BENCH).** 16 ghế ở 8 khu (`BENCHES`: mỗi khu 1 ghế đá 3 chỗ + 1 bàn trà đá 4 chỗ). `SIT` xét: ghế/chỗ
hợp lệ → không đang lên xe → khoảng cách từ vị trí MÁY CHỦ ĐÃ KIỂM tới chỗ ngồi ≤ `SOCIAL_BENCH_RADIUS_M` (3 m, quá →
`TOO_FAR`) → chỗ trống (đang bị giữ kể cả phiên limbo → `BUSY`) → ngồi, phát `BENCH.SEATED` cho mình (kèm `freeHere` do máy
chủ tính) + `BENCH.JOINED` cho người cùng ghế. Đổi ghế = `LEFT`/`LEFT_OTHER` rồi ngồi. Sau mỗi STATE được chấp nhận: rời
> 3 m hoặc chế độ khác SIT/WALK (lên xe, nhảy, chạy) → tự đứng dậy. Phiên vào limbo GIỮ ghế; phiên kết thúc thả ghế. Kênh
`BENCH`: công tắc `SOCIAL_BENCH_CHAT` tắt → `CHAT_REJECTED [CHANNEL]`; chưa ngồi → `[NOT_SEATED]`; chữ tự do khi
`trust.caps.freeBench` false → `[PRESET_ONLY]`; người nhận = người đang ngồi cùng ghế (người gửi luôn nhận lại). Dòng
`chat_log` ghi `bench = chỉ số ghế + 1` và x/z = TOẠ ĐỘ CHỖ NGỒI (không phải vị trí người nói).

**Tin riêng (DM_OPEN, CHANNEL.DM).** `DM_OPEN target = fno` chỉ trả lời "fno này có phải bạn của tôi" (`OK`/`INVALID`;
công tắc `SOCIAL_DM` tắt → `DENIED`) và giữ `s.dmTo`; KHÔNG lộ online/tuổi. Mỗi dòng DM xét lại theo thứ tự: công tắc → còn
là bạn + chưa chặn → người nhận đang `active`, đã CAPS, `show_online` → cả hai mức ≥ 1 hiện tại + `canDm` (qua `via`) →
chữ tự do cần `caps.freeDm` + `canFreeDm` (cả hai `18+` hoặc cả hai `16-17`). Mã lỗi: `[CHANNEL]` (công tắc tắt), `[NOT_FRIEND]`,
`[OFFLINE]`, `[DM_DENIED]`, `[PRESET_ONLY]`. Giao hai dòng: người nhận đọc `CHANNEL.DM` với `from` = fno HỌ dùng cho người gửi;
người gửi đọc bản sao `CHANNEL.DM_SELF` với `from` = fno họ dùng cho người nhận. Người bị shadow chỉ nhận bản tự sao. DM chỉ
online–online (không hộp thư ngoại tuyến); `chat_log` ghi `to_account`, `x = z = NULL`.

**Báo cáo tin riêng / ghế đá.** `C2S REPORT` với `targetNetId = 0` + `chatRef` của dòng: máy chủ tra dòng và chỉ nhận khi
người báo là `to_account` (DM) hoặc `seatedAt(bench, lúc gửi)` (BENCH); người ngoài cuộc nhận `UNKNOWN_TARGET`. `context`
của báo cáo chụp cặp DM với `to_account` / các dòng cùng ghế trong cửa sổ thời gian, và (khi báo cáo không neo dòng nào)
thêm `{who: 'emotes', emotes: [...]}` từ vòng nhớ cử chỉ. Tin riêng/ghế đá KHÔNG hiện ở luồng chat trực tiếp của trang quản
trị (`chat.recent` bỏ kênh 3/4/5); chủ dự án chỉ đọc chúng trong báo cáo/ngữ cảnh.

**Link hẹn.** `POST /v1/join` nhận `meet`/`place` như §11.2; máy chủ quyết định vị trí và ghi vào `characters.pos_*` trước khi
cấp vé. Link bị bỏ qua (không phải bạn / không hợp ma trận tuổi) → `spawnHint.id = 'meet_ignored'`; client hiện câu
`meetIgnored` + dòng hệ thống trong chat và xoá hash.

### 11.5 Cấu hình mới (`server/src/config.js`)

Đọc bằng `g.*` như các khoá khác; giá trị ngoài biên → `loadConfig` ném lỗi, máy chủ không mở.

| Khoá env | Mặc định | Biên | Nghĩa / dùng ở |
|---|---|---|---|
| `TRUST_L1_MIN_ACCOUNT_AGE_H` | `24` | [0, 720] | tuổi tài khoản tối thiểu (GIỜ) cho mức 1 |
| `TRUST_L1_MIN_PLAY_S` | `3600` | [0, 864000] | giây chơi THẬT tối thiểu cho mức 1 |
| `TRUST_L1_CLEAN_DAYS` | `7` | [0, 90] | số ngày sạch chế tài cho mức 1 |
| `TRUST_L2_MIN_ACCOUNT_AGE_H` | `72` | [0, 2160] | tuổi tài khoản tối thiểu (GIỜ) cho mức 2 |
| `TRUST_L2_MIN_PLAY_S` | `7200` | [0, 864000] | giây chơi THẬT tối thiểu cho mức 2 |
| `TRUST_L2_CLEAN_DAYS` | `14` | [0, 180] | số ngày sạch chế tài cho mức 2 |
| `TRUST_L2_REPORT_DAYS` | `30` | [0, 365] | báo cáo bị xác nhận trong N ngày chặn mức 2 |
| `TRUST_INACTIVE_DAYS` | `60` | [7, 3650] | vắng ≥ N ngày (theo `last_play_at`) → tuổi hiệu dụng về 0 |
| `TRUST_BACKLOG_OPEN_MAX` | `150` | [1, 100000] | ngưỡng van tải kiểm duyệt |
| `TRUST_BACKLOG_FACTOR` | `2` | [1, 10] | hệ số nhân ngưỡng khi van bật |
| `TRUST_REFRESH_S` | `60` | prod [10, 600]; dev/test [1, 600] | chu kỳ tính lại mức + đếm hàng chờ |
| `TRUST_IDLE_S` | `120` | [30, 900] | giây không di chuyển/hành động thì tính là "đứng không" |
| `REPORT_PLAYER_PER_H` | `10` | [1, 100] | trần báo cáo/giờ của mỗi người báo cáo |
| `SOCIAL_TEA_RADIUS_M` | `6` | [2, 20] | bán kính mời trà đá |
| `SOCIAL_TEA_GAP_S` | `20` | prod [5, 600]; dev/test [0, 600] | giãn cách giữa hai lời mời của một người |
| `SOCIAL_TEA_PER_DAY` | `20` | [1, 200] | trần lời mời/ngày (ngày Việt Nam) |
| `SOCIAL_TEA_TTL_S` | `60` | [10, 600] | lời mời hết hạn sau N giây |
| `SOCIAL_TEA_DECLINE_COOLDOWN_H` | `24` | [0, 720] | từ chối → cặp không mời lại N giờ |
| `SOCIAL_FRIENDS_MAX` | `200` | [1, 1000] | trần bạn mỗi tài khoản |
| `SOCIAL_CODE_TTL_S` | `600` | [60, 3600] | hạn mã kết bạn (10 phút) |
| `SOCIAL_CODE_PER_DAY` | `5` | [1, 50] | trần mã tạo/ngày |
| `SOCIAL_CODE_FAILS_PER_H` | `5` | [1, 50] | số lần nhập sai/giờ → khoá nhập |
| `SOCIAL_CODE_MINOR_FRIENDS_MAX` | `5` | [0, 50] | trần bạn DƯỚI 18 qua mã của một tài khoản `18+` |
| `SOCIAL_BENCH_RADIUS_M` | `3` | [1, 10] | bán kính ngồi ghế (máy chủ kiểm) |
| `MEET_EXACT_TTL_S` | `7200` | [600, 86400] | hạn link chính xác (2 giờ) |
| `MEET_AREA_TTL_S` | `604800` | [3600, 2592000] | hạn link khu công cộng (7 ngày) |
| `MEET_CREATE_PER_DAY` | `10` | [1, 100] | trần link tạo/24 giờ |
| `SOCIAL_TEA` / `SOCIAL_CODES` / `SOCIAL_DM` / `SOCIAL_BENCH_CHAT` / `MEET_LINKS` | `true` | bool | 5 công tắc tính năng (§0.1) |

**Bí danh Đợt 0.** `CHAT_FREE_MIN_ACCOUNT_AGE_H` / `CHAT_FREE_MIN_PLAY_S` / `CHAT_FREE_CLEAN_DAYS` vẫn được đọc: khi thiếu
`TRUST_L1_*` tương ứng, chúng nuôi MỨC 1; khi thiếu `TRUST_L2_*`, chúng nuôi mức 2 — ở `NODE_ENV=production` lấy
`max(bí danh, mặc định)` (chỉ siết được, không nới), ở dev/test lấy nguyên giá trị (giữ nghĩa các test chat cũ). Dùng bí danh
→ một dòng `console.warn` lúc khởi động. `TRUST_L2_*` đặt rõ luôn thắng.

**Công tắc lúc chạy.** 5 công tắc được `createTrust` sao vào RAM từ `config.socialSwitches`; trang quản trị gọi
`trust.setSwitch(name, on)` — ghi `admin_audit` + phát bus, KHÔNG ghi tệp. Vì vậy **đổi lúc chạy mất khi khởi động lại**
(quay về giá trị trong `server\.env`). `CHAT_FREE_TEXT` vẫn là công tắc khẩn tối cao: `false` → `trustFor` đặt `freeSay`,
`freeBench`, `freeDm` = false (mức vẫn tính/hiện). Công tắc từng tính năng chỉ tắt tính năng của nó, không xoá dữ liệu.

### 11.6 CSDL — migration 050–054

Migration chạy tự động lúc khởi động (cơ chế §10.6). Các bảng mới `friends`, `friend_codes`, `meet_links` đều
`REFERENCES accounts(id) ON DELETE CASCADE`; hai cột trỏ tài khoản thì `SET NULL` có chủ ý (`friend_codes.used_by`,
`chat_log.to_account`). Nhưng xem §11.8: hàng `accounts` KHÔNG BAO GIỜ bị xoá, nên CASCADE không tự chạy khi chủ dự án xoá
tài khoản.

**`050_dot1_trust.sql`**

| Thay đổi | Chi tiết |
|---|---|
| `accounts.trust_since` | `timestamptz`, NULL = `created_at`; vắng ≥ `TRUST_INACTIVE_DAYS` → đặt lại `now()` lúc admit |
| `accounts.trust_cap` | `smallint CHECK (trust_cap BETWEEN 0 AND 2)`, NULL = không trần |
| `accounts.trust_l1_at` / `trust_l2_at` / `trust_free_at` | mốc lần ĐẦU đạt mức 1 / mức 2 / quyền chữ tự do — dùng để miễn van tải và tính "đã từng đạt" |
| `accounts.idle_seconds` | `integer NOT NULL DEFAULT 0 CHECK (idle_seconds >= 0)` — giây active nhưng "đứng không"; chơi thật = `play_seconds − idle_seconds` |
| `accounts.last_play_at` | `timestamptz`; CHỈ `persist.js` (phiên chơi) ghi; `/v1/auth/refresh` và `/recover` chỉ ghi `last_seen`. Backfill `last_play_at = last_seen` cho tài khoản cũ |
| Chỉ mục báo cáo | `reports_target_status_idx (target_id, status, resolved_at)`, `reports_open_player_idx` (một phần, có `evidence`), `reports_reporter_at_idx` (một phần, `source='player'`) |

**`051_dot1_chat_channels.sql`**

| Thay đổi | Chi tiết |
|---|---|
| `chat_log.to_account` | `uuid REFERENCES accounts(id) ON DELETE SET NULL` — người nhận DM; xoá tài khoản NGƯỜI NHẬN không xoá bằng chứng tin riêng người khác đã gửi |
| `chat_log.bench` | `smallint` — chỉ số ghế + 1 cho dòng BENCH (x/z giữ toạ độ CHỖ NGỒI) |
| Chỉ mục | `chat_log_to_idx (to_account, at) WHERE to_account IS NOT NULL`; `chat_log_dm_pair_idx (account_id, to_account, at) WHERE channel = 3` |

**`052_dot1_roleplay.sql`:** `characters.rp_outfit smallint NOT NULL DEFAULT 0 CHECK (0..12)`,
`characters.rp_prop smallint NOT NULL DEFAULT 0 CHECK (0..12)`. Byte ngoại hình b4/b7 được SUY RA từ hai cột này lúc admit,
nên byte ngẫu nhiên cũ không bao giờ thành trang phục.

**`053_dot1_friends.sql`**

| Bảng / cột | Chi tiết |
|---|---|
| `friends` | HAI dòng mỗi tình bạn (mỗi chiều một dòng), cùng `via`/`created_at`. `account_id, friend_id` đều `REFERENCES accounts(id) ON DELETE CASCADE`; `fno integer CHECK (1..65535)`; `via text CHECK (via IN ('tea','code'))`; PK `(account_id, friend_id)`; `UNIQUE (account_id, fno)`; `CHECK (account_id <> friend_id)`; chỉ mục `friend_id` |
| `accounts.friend_seq` | `integer NOT NULL DEFAULT 0` — fno cuối đã cấp, CHỈ TĂNG, không dùng lại (fno đi trên dây trong DM/EVENT) |
| `accounts.show_area` / `show_online` / `tea_invites` | `boolean NOT NULL DEFAULT true` — tuỳ chọn riêng tư; `show_area` chỉ có hiệu lực với 16+ (máy chủ không bao giờ trả `true` cho dưới 16) |
| `friend_codes` | `code_hash bytea PRIMARY KEY` = `sha256(mã đã chuẩn hoá)` — mã thô KHÔNG BAO GIỜ vào CSDL; `account_id … ON DELETE CASCADE`; `created_at`, `expires_at`, `used_at`, `used_by uuid REFERENCES accounts(id) ON DELETE SET NULL`; chỉ mục `(account_id, created_at)` + `(expires_at)` |

**`054_dot1_meet.sql`:** `meet_links (code_hash bytea PK = sha256(mã), account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE
CASCADE, kind text CHECK (kind IN ('exact','area')), place text = SPAWNS id, x real, z real, created_at, expires_at, revoked_at,
CHECK ((kind = 'exact') = (x IS NOT NULL AND z IS NOT NULL)))` + chỉ mục `(account_id, created_at)`. Ràng buộc CHECK bảo đảm
**link khu KHÔNG BAO GIỜ có toạ độ**; luật "dưới 16 chỉ được link khu" nằm ở mã `POST /v1/meet` (`readsFree(band)`), không
phải ở CHECK (bảng không lưu nhóm tuổi).

### 11.7 Hạn xoá dữ liệu (spec §0.1 luật 11)

| Dữ liệu | Hạn | Ai dọn |
|---|---|---|
| `friend_codes` | xoá **1 ngày sau khi hết hạn** (mã sống 10 phút) | `friends.js`, mỗi 6 giờ |
| `meet_links` | xoá **1 ngày sau khi hết hạn** (link chính xác 2 giờ, link khu 7 ngày) | `meet.js`, mỗi 6 giờ |
| Tin riêng trong `chat_log` (kênh 3) | **14 ngày** như mọi tin chat; `to_account` = người nhận, **`x = z = NULL`** | `chat.purge()` (§10.7) |
| Tin ghế đá trong `chat_log` (kênh 4) | **14 ngày**; `bench` = ghế + 1, x/z = **toạ độ chỗ ngồi** (không phải của người gửi) | `chat.purge()` |
| Lời mời trà đá, chỗ ngồi ghế đá, cử chỉ (vòng nhớ 10 phút) | **CHỈ RAM**, không ghi CSDL | mất khi phiên/máy chủ dừng |
| Nhật ký "ai ngồi ghế nào" (bằng chứng báo cáo) | RAM **10 phút** sau khi rời ghế (mỗi ghế một danh sách, dọn mục cũ mỗi 60 s + khi chạm 128 mục) | `bench.js`, quét mỗi 60 s |
| `characters.rp_outfit/rp_prop` | theo nhân vật (xoá cùng tài khoản) | `eraseAccount` |
| Cột tin cậy trên `accounts` | theo tài khoản; bia mộ được đặt lại mặc định (§11.8) | `eraseAccount` |

Tin riêng/ghế đá KHÔNG hiện ở luồng chat trực tiếp của trang quản trị (`chat.recent` bỏ kênh 3/4/5); chúng chỉ vào `context`
của báo cáo (hạn giữ của `context` theo §10.7).

### 11.8 Xoá tài khoản — bổ sung Đợt 1 (`server/src/admin/erase.js`)

`eraseAccount` giữ NGUYÊN thứ tự §10.8 (kick → xoá RAM chat → flush → MỘT giao dịch → chạy lại phần ẩn danh → kick lần nữa).
Trước giao dịch (sau flush), mọi tình bạn được kết thúc qua dịch vụ `friends` (`list` + `remove`: dọn cache RAM hai bên và
gửi `EVENT FRIEND REMOVED` cho bạn đang online); lỗi bước này chỉ ghi log. Giao dịch thêm, sau các bảng Đợt 0 (bước dự phòng
cho mọi dòng còn sót):

1. `DELETE FROM friends WHERE account_id = $1 OR friend_id = $1` — xoá cả hai chiều (tình bạn của NGƯỜI KHÁC với tài khoản này
   cũng biến mất, đúng nghĩa "tài khoản không còn tồn tại").
2. `DELETE FROM friend_codes WHERE account_id = $1` — mọi mã tài khoản này đã tạo (kể cả chưa dùng).
3. `UPDATE friend_codes SET used_by = NULL WHERE used_by = $1` — mã của người khác mà tài khoản này đã dùng không còn trỏ vào bia mộ.
4. `DELETE FROM meet_links WHERE account_id = $1` — mọi link hẹn của tài khoản.
5. Đặt lại các cột cá nhân Đợt 1 trên hàng bia mộ: `trust_since`, `trust_cap`, `trust_l1_at`, `trust_l2_at`, `trust_free_at`,
   `idle_seconds`, `last_play_at`, `friend_seq` về NULL/0; `show_area`, `show_online`, `tea_invites` về mặc định.
6. Sau commit (và sau lần kick thứ hai): phát bus **`account:deleted {accountId}`** — `friends.js` (đã nghe bus này từ D1-9) bỏ
   cache RAM, khu gần nhất, lời mời trà đá đang mở và bộ đếm nhập sai mã. Câu trả lời `erased` của route xoá GIỮ NGUYÊN các
   khoá Đợt 0 (các dòng Đợt 1 không được đếm). Test: `server/test/erase_dot1.test.js`.
7. **Giữ bằng chứng (vòng sửa 1, 22/10 — luật 11 + quyết định chủ dự án 3):** báo cáo **còn mở** nhắm vào tài khoản (mọi
   nguồn, kể cả báo cáo tự động của bộ lọc) giữ nguyên `target_name` + `context` (`FILTER_SQL` chỉ xoá báo cáo bộ lọc đã
   đóng); `DELETE FROM chat_log` bỏ qua dòng có `ref` = `chat_ref` của một báo cáo mở về tài khoản hoặc nằm trong
   `context[].ref` của nó. Chế tài không bao giờ bị xoá. Tài khoản không có báo cáo mở thì y như Đợt 0. Lần xoá thứ hai /
   lượt ẩn danh thứ hai không phá phần đã giữ. Test: `server/test/erase_hold.test.js`.

**Vì sao phải xoá TAY:** `eraseAccount` KHÔNG BAO GIỜ `DELETE FROM accounts` (báo cáo `reports.target_id` là
`ON DELETE CASCADE` — xoá hàng sẽ xoá báo cáo NGƯỜI KHÁC gửi về tài khoản). Hàng `accounts` ở lại làm bia mộ
(`status='deleted'`, không còn dữ liệu cá nhân), nên **FK CASCADE của các bảng Đợt 1 không bao giờ tự chạy** khi xoá tài khoản
— đó là lý do các bước 1–4 ở trên là bắt buộc. Hệ quả có chủ ý: báo cáo người khác gửi VỀ tài khoản giữ nguyên
`target_name`/`context` (kể cả dòng DM/ghế đá đã chụp trong ngữ cảnh) theo hạn §10.7 — đó là hồ sơ an toàn của người khác.
Tin riêng NGƯỜI KHÁC gửi CHO tài khoản này không bị xoá khi tài khoản xin xoá (bằng chứng của người gửi bị báo cáo);
chúng tự xoá sau 14 ngày. `used_by` là `ON DELETE SET NULL` nên kể cả khi hàng `accounts` bị xoá hẳn sau này, mã đã dùng vẫn
không vỡ FK.

### 11.9 Hạn mức mới

| Tên / luật | Giá trị | Dùng ở |
|---|---|---|
| `REPORT_PLAYER_PER_H` | 10 báo cáo/giờ/người báo cáo | `chat.report` (đếm trong 1 giờ, vượt → `REPORT_CODE.RATE`, không lưu) |
| Lời mời trà đá | 1 lời mời/`SOCIAL_TEA_GAP_S` (20 s), `SOCIAL_TEA_PER_DAY` (20)/ngày VN, 1 lời mời đang chờ tới cùng người | `friends.js` (RAM; bộ đếm ngày KHÔNG xoá khi rời phiên — chống lách bằng reconnect) |
| Từ chối trà đá | cặp không mời lại `SOCIAL_TEA_DECLINE_COOLDOWN_H` (24) giờ | `friends.js` (RAM) |
| Mã kết bạn | `SOCIAL_CODE_PER_DAY` (5)/ngày VN; nhập sai `SOCIAL_CODE_FAILS_PER_H` (5)/giờ → 429 mọi lần nhập (kể cả đúng) tới khi các lần sai trượt khỏi cửa sổ 1 giờ | `friends.js` (đếm trong CSDL / RAM) |
| Link hẹn | `MEET_CREATE_PER_DAY` (10)/24 giờ/tài khoản (link đã thu hồi/hết hạn vẫn tính vì đã tạo) | `meet.js` |
| `GET /v1/meet/:code` | 60 lượt/giờ/IP (loopback/IP riêng được miễn) | `meet.js` |
| Cử chỉ | ≥ 1,5 s giữa hai cử chỉ (`EMOTE_MIN_GAP_MS`), bán kính 40 m | `social/emote.js` |
| Cử chỉ LẶP cạnh người lạ | máy chủ dừng sau > 10 s ≤ 1 m (lượt quét 1 s, kể cả client không gửi STATE; gửi lại ở cùng chỗ trong 10 s giữ đồng hồ) → 60 s từ chối cử chỉ lặp (`RATE`) khi người lạ còn ≤ 1 m | `social/emote.js` (vòng sửa 1) |
| Route `/v1/friends/*` | 120 lượt/phút/IP (loopback/IP riêng miễn) + 60 lượt (hồi 1/s)/tài khoản trước mọi câu CSDL; `/prefs` 10 lượt/phút/tài khoản | `friends.js` (vòng sửa 1) |
| Route `/v1/meet` (tạo, `/mine`, `/revoke`) | 60 lượt/phút/IP + 30 lượt (hồi 0,5/s)/tài khoản trước mọi câu CSDL | `meet.js` (vòng sửa 1) |
| Nhập vai | ≥ 2 s giữa hai lần đổi trang phục/đồ cầm (`RP_MIN_GAP_MS`) | `social/emote.js` |
| Ghế đá | bán kính ngồi `SOCIAL_BENCH_RADIUS_M` (3 m) | `social/bench.js` |
| Giới hạn cũ vẫn áp | bucket ACTION/CHAT của phiên (`GW`), 44 câu soạn sẵn, slow mode, chống trùng, `CHAT_LOG_DAYS` | §2.7, §3.3 |

### 11.10 Phía client — bản đồ module và cách một WP gắn vào

`js/main.js` CHỈ được sửa ở D1-2 (gắn móc + tư thế người lái). Mọi WP client khác gắn qua `js/gamehooks.js`
(`on(name, fn)` / `emit` / `addInteraction` / `setPose`; tên móc `frame`, `prompt`, `camera`, `worldReady`, `mount`, `emote`,
`chatMode`) và được `js/dot1.js` gọi `early(ctxEarly)` lúc màn tiêu đề, `init(ctx)` khi thế giới xong. Danh sách module là
hằng cố định, import TĨNH; lỗi của một module bị nuốt + `console.warn`, không chặn module khác.

| Tệp | Việc |
|---|---|
| `js/gamehooks.js` | móc dùng chung (module thuần, `node --test` nạp được) |
| `js/dot1.js` | bộ nạp `early`/`init` cho 10 module Đợt 1 |
| `js/i18n_dot1.js` | TOÀN BỘ chuỗi Đợt 1 (`VI` + `EN`), gồm tên 3 mức, lỗi `mpErr_*`, câu `chatRej_*`, `chatMode_7/8/9` |
| `js/net/net.js` | gửi `ACTION CAPS` sau READY/RESUMED (chống trùng theo "epoch kết nối"), phân phối `EVENT 10–15` + kênh 3/4/5 thành sự kiện `net.social.on(...)`, API `net.social` (`enabled`, `action`, `dmOpen`, `sendDm`, `sendBench`, `report`, `emote`, `stopEmote`, `trust`, `myNetId`, `nameOf`, `wetness`, `invite`, `http`) |
| `js/net/social.js` | HTTP xã hội (`friends`, `makeCode`, `redeem`, `remove`, `block`, `setPrefs`, `meetCreate`, `meetMine`, `meetRevoke`, `meetResolve`), `parseInvite`, `shareUrl`; không bao giờ ném, trả `{ok:false, error}` |
| `js/ui/touch.js` + `touchmath.js` | điều khiển chạm thế hệ 2: joystick hiện tại chỗ chạm, nút ngữ cảnh 72 px, thanh ga/phanh, tự chạy |
| `js/ui/ime.js` + `js/ui/chat.js` | ô chat thật (NFC, composition, visualViewport), kênh `Quanh đây`/`Ghế đá`/`Riêng`, dòng DM/ghế đá, bảng 44 câu, báo cáo kèm `msgRef` |
| `js/ui/wheel.js` | bánh xe câu 8 khu + lưới 24 cử chỉ + "Gần đây" (`hp3d.recent`) |
| `js/ui/wardrobe.js` | cử chỉ trên nhân vật + tủ đồ nhập vai 12 trang phục/12 đồ cầm; online gửi ACTION, chơi một mình lưu `hp3d.rp` |
| `js/ui/friends.js` | tab **Bạn bè** trong bảng 👥, tin riêng (kênh `dm`), mã kết bạn, thẻ mời trà đá, thẻ **Mức tin cậy** (chỉ đọc `EVENT TRUST`), Cài đặt riêng tư, ẩn cử chỉ người lạ (`hp3d.hideStrangerEmotes`) |
| `js/ui/share.js` | băng mời trên màn tiêu đề, hộp **"Rủ bạn tới gặp"**, link chính xác chỉ khi `trust().caps.exactShare`, danh sách 8 khu, **"Link hẹn của tôi"**, huỷ link, `meet_ignored` |
| `js/ui/install.js` | `beforeinstallprompt` → nút **"📲 Cài Hải Phòng 3D"**, hướng dẫn iPhone một lần (`hp3d.iosHint`), nút toàn màn hình (không iOS) |
| `js/ui/bench.js` + `js/benches.js` | nút **"Ngồi"** khi có chỗ trống trong 2,5 m (máy chủ vẫn kiểm 3 m), ACTION SIT/STAND, tư thế ngồi, kênh **Ghế đá** |
| `js/vehfeel.js` | VL-A thuần (không three/DOM): nghiêng dẫn lái, đánh lái nghịch, chúi/ngóc, nhún 2 bánh, 4 cấp số, trơn mưa, thuyền 4 phao |
| `js/vehicles.js` (D1-22) | ghép `vehfeel` vào xe máy/xích lô/thuyền; `pitch` công khai là Euler X |
| `js/roadprobe.js` | dò mặt đường thuần: lòng/vỉa/cấp phố + ổ gà tất định (băm), lưới 16 m |
| `js/potholes.js` | MỘT `InstancedMesh` vệt ổ gà ≤ 64 (TIER ≤ 1: 32) quanh người chơi 60 m, 1 draw call, không bóng |
| `js/vehfx.js` | nối `vehfeel` → âm thanh/rung/FOV, độ ướt từ thời tiết máy chủ; ô **"Rung khi xe xóc"** (`hp3d.vibrate`) |
| `js/audio.js` | `setVehicleFeel(feel\|null)` — cao độ máy theo rpm, rít lốp, tiếng "cộc" khi xóc |
| `js/shared/*` | dữ liệu dùng chung: `protocol.js`, `trust.js` (chính sách thuần), `emotes.js` (24), `roleplay.js` (12+12), `benches.js` (16), `textfilter.js` (bộ dò mã trao tay) |

Phía máy chủ, một WP xã hội đăng ký vào dịch vụ `social` (`server/src/social/index.js`): `onAction(type, fn)`,
`onChannel(ch, {route, deliver})`, `onAdmit/onLeave/onState/onCaps`; danh sách module hiện tại
`[emote, friends, bench, meet, dm]`. Handler lỗi được cô lập (log + bỏ qua), không làm hỏng gateway.

### 11.11 Kiểm thử của Đợt 1

Máy chủ (`npm test` trong `server/`, PGlite): `shared_dot1`, `trust_config`, `trust_ladder`, `social_router`, `friends`,
`bench`, `dm`, `emote_roleplay`, `meet`, `admin_dot1`, `erase_dot1`, `shared_benches` (`server/test/*.test.js`;
`shared_benches` cũng là cổng bắt buộc cho sóng dựng lại dữ liệu nhà, spec §0 luật 3). Client (`tests/net/`):
`gamehooks`, `social_client`, `wheel`, `touchmath`, `ime`, `emote_anim`, `roleplay_wardrobe`, `friends_ui`, `share_install`,
`bench_ui`, `vehfeel`, `vehicles_feel`, `audio_feel`, `roadprobe`, `remote_look`. Chạy một tệp client:
`node --import ./tests/net/register.mjs --test tests/net/<tên>.test.mjs` (liệt kê TỆP, đừng truyền thư mục trên Windows).

Tổng lúc gộp nhánh `dot1`: bộ máy chủ **458 test, 457 qua** (một test `SO-9 … sua-docker.ps1` trượt sẵn, không liên quan),
`tests/net` **320 test qua**, **11 tệp kiểm thử chấp nhận** (viết mù, giữ ngoài repo) đều xanh. Ngân sách JS: bản phát hành
(esbuild gỡ chú thích) **58,6 KB gzip / trần 80 KB**; đo trên mã nguồn còn chú thích là **103,4 KB** — xem §11.12.

### 11.11b Vòng sửa 1 (22/10/2026) — 20 phát hiện phản biện

Máy chủ: cử chỉ lặp cạnh người lạ (bảng §11.9); link chính xác — người tạo hạ dưới 16 thì link chính xác bị XOÁ (bus
`account:age_band`), `resolve` đọc nhóm tuổi người tạo HIỆN TẠI và trả `allowed: false` cho người bị chặn/đã chặn (bộ chặn bền
của người vào được nạp ngay — không coi "chưa nạp" là chặn — cộng bộ chặn RAM của người tạo); chặn ngay sau khi mời trà đá
bỏ lời mời, nhận lời kiểm lại chặn; `prefsOf` chưa nạp = ĐÓNG; `/v1/friends/block` chặn không lưu được → 503 (vẫn bỏ kết bạn);
DM hỏi `social.blocked` bằng PHIÊN (bộ chặn RAM); `/v1/join` không còn `await` giữa `queue.request()` và `reserve()`;
`session.idleSeconds` đơn điệu + `idleAtLoad` (giây đứng yên đã ghi CSDL không còn tính là giờ chơi giữa 2 lần đọc lại);
tìm chat/trang người chơi của quản trị bỏ kênh 3/4/5; ngữ cảnh báo cáo thêm `channel`, `bench`, `toWho`; sau CAPS máy
chủ gửi EVENT LOOK của chính người chơi; xoá tài khoản giữ bằng chứng (§11.8 bước 7). Client: chữ chat ≤ 420 byte UTF-8;
khung chat đóng / `#prompt` không còn là vùng chết của joystick; cử chỉ trên xe không tự dừng; ô cử chỉ bảng 💬 dựng lúc
trên xe vẫn dùng được; chơi một mình chạm 💬 mở bánh xe cử chỉ; nút tên dòng ghế đá ≥ 32 px; tủ đồ áp đồ đã lưu trên máy
chủ và trả đồ cũ khi bị từ chối. Bản dựng Pages: `js/shared/spawns.js` không còn bị loại (client Đợt 1 import nó).
Test: `server/test/fix_r1.test.js`, `server/test/erase_hold.test.js`, `tests/net/fix_r1_client.test.mjs`. Sau vòng sửa: bộ máy chủ **474 test, 472 qua** (SO-9 bỏ qua; `gw_busy_mount` "farming BUSY" chập chờn
sẵn có ở mốc — chạy riêng qua), `tests/net` **329/329**, `tests/pages` **24/24**, kiểm thử chấp nhận mù **102/102**; bản phát hành 59,1 KB gzip.

### 11.12 Còn mở sau Đợt 1

- **J6 lưu khi tắt máy (2026-10-31):** bắt đầu lưu ngay ở sự kiện `stop`, trước khi chờ các hook khác. Chốt giờ chơi một lần,
  gửi BACKOFF trước khi đóng socket để giữ luồng vào lại của client,
  thử ghi tối đa 8 lần với backoff 25–400 ms trong ngân sách 1.500 ms; DB còn lỗi/treo thì ghi
  `DATA_DIR/persist-rows.jsonl` bằng tệp tạm 0600, fsync, rename và fsync thư mục nếu hệ điều hành hỗ trợ.
  Lỗi I/O thật được báo ra, hàng vẫn ở RAM và có thể thử shutdown lại. Cần đĩa ghi được; ngân sách DB không giới hạn
  thời gian fsync của hệ điều hành. Spool chỉ chứa hàng vị trí + giây chơi/idle + ngày VN, không token/tên/IP.
  Khởi động replay qua `persist.flushRows` **trước khi mở cổng/nhận HELLO**; DB lỗi thì không mở cổng và giữ spool.
  Watermark `(writer_id, sequence)` của migration 211 nằm cùng giao dịch với hàng game: mất ACK COMMIT, replay một phần
  hoặc crash trước unlink không tính hai lần. Gộp giây theo tài khoản/ngày VN, vị trí mới nhất thắng. Dòng sai được chuyển
  sang `.quarantine` 0600, không làm hỏng dòng hợp lệ; chỉ xoá spool sau khi replay xong. Tiền/XP có đường giao dịch riêng,
  không nằm trong hàng của `flushRows`. Không dùng bảo đảm shutdown này cho SIGKILL trước khi kịp ghi đĩa.
  Fixture kiểm thử đóng app/DB trước khi dọn thư mục spool/DB tạm (hook `t.after` chạy theo thứ tự đăng ký).
  Kiểm dòng spool gồm cả miền kiểu SQL: năm 0000 và pose vượt miền float32 cũng phải vào quarantine.
  J6F: `tx()` bắt lỗi client pg trong suốt checkout (kể cả khoảng giữa query); lỗi làm giao dịch reject để shutdown
  tiếp tục ghi spool, log một lần chỉ số đếm. Kết nối hỏng/ROLLBACK lỗi dùng `release(error)` để huỷ, không trả về pool.
- **J6F hàng chờ khi DB lỗi:** `tx(fn, outcome)` ở pg/PGlite báo `commitSent` và `commitReplied`. Chỉ lô của COMMIT
  đã gửi nhưng không nhận trả lời mới bất định; connect/BEGIN/statement/callback thất bại trước COMMIT có thể gộp.
  ERROR trả trực tiếp từ query COMMIT, không kèm lỗi kết nối, chứng minh giao dịch bị từ chối; sự kiện lỗi client
  có SQLSTATE, kể cả FATAL/PANIC, vẫn cần đối chiếu watermark. Giao dịch kế tiếp đọc watermark của writer trên chính kết nối
  đó: bỏ lô bất định đã nằm trong watermark, cho phép gộp phần còn lại. Không gộp/đổi sequence của lô bất định hoặc đang ghi.
  Đọc watermark bằng **upsert khoá** (`RESOLVE_WATERMARK_SQL`: `INSERT … VALUES($1,1) ON CONFLICT DO UPDATE SET
  sequence=persist_writers.sequence RETURNING sequence,(xmax=0) AS inserted`), KHÔNG dùng SELECT thường: backend cũ có thể
  còn đang COMMIT trên kết nối đã đứt; SELECT thấy watermark cũ ⇒ gộp lại lô đó ⇒ cộng giây hai lần (tái hiện PG17 thật,
  2.100 phiên). Upsert chờ giao dịch cũ (chờ unique-index nếu là INSERT đầu, khoá dòng nếu là UPDATE); `inserted` = chưa
  có receipt ⇒ xoá placeholder, watermark 0. `SELECT … FOR UPDATE` không đủ vì không chờ INSERT đầu chưa commit.
  Lỗi ghi spool tràn khi đang chạy chỉ log `persist overflow spool failed` (đếm), giữ `spooling` để capture sau thử lại,
  flush vẫn tới DB. `createSessions` không có `spoolFile` (test/công cụ) thì bỏ spool khi đang chạy, không ghi vào `server/data`.
  `PENDING_COMPACT_ROWS=4000` / `PENDING_COMPACT_BATCHES=8`: vượt một ngưỡng thì gộp mọi lô chắc chắn chưa áp thành
  một lô có sequence mới, cộng giây theo tài khoản + ngày VN, lấy vị trí mới nhất. Với 1.000 phiên cùng ngày và lỗi
  trước COMMIT, **≤4.000 hàng pending sau mỗi capture/flush**, thay vì 2 triệu hàng sau 2.000 flush; một lượt gộp có
  tối đa 5.000 hàng nguồn + 1.000 hàng kết quả tạm. Một giao dịch đang chạy/bất định giữ riêng tối đa một tiền tố
  (thông thường ≤4.000 hàng nữa). Số hàng không tăng theo số lần retry; tăng theo số cặp tài khoản/ngày VN khác nhau.
  `PENDING_HARD_ROWS=10000` / `PENDING_HARD_BATCHES=32` là **ngưỡng spool bền**, không phải ngưỡng bỏ dữ liệu:
  chạm ngưỡng sau gộp thì fsync snapshot queue 0600 ngay khi đang chạy; cập nhật ở mỗi capture/thay đổi queue cho
  đến khi hết backlog. Các ngày/tài khoản khác nhau không thể gộp mất lịch sử: trường hợp đó có thể vượt ngưỡng RAM,
  nhưng queue đã được bảo vệ trên đĩa. Replay giữ nguyên format/thứ tự và receipt nên crash/replay lặp không cộng hai lần.
  Gauge `persist_pending_rows`, `persist_pending_batches`, `persist_pending_ambiguous_batches`; một warn chỉ số đếm
  mỗi đợt vượt ngưỡng. Cần đĩa ghi được; lỗi fsync được báo, queue không bị bỏ. Giới hạn này không bảo đảm dữ liệu
  mới chưa capture, SIGKILL trước ngưỡng spool hoặc I/O của hệ điều hành treo.
- **J6 bot rejoin (2026-10-31):** Bot and client share `REJOIN_KEEP_M=0.5`; a fresh WELCOME snaps offsets above 0.5 m because takeover has no first-sample bonus. Every fresh rejoin resets `corrEpoch`; 12 m remains the client notification threshold. `j6_bot_rejoin.test.js` covers 0.3/0.5/0.6/5/20 m, diagonal drift and the actual WELCOME → STATE codec → server Validator path (ten samples, no spawn bonus, zero corrections). The shared-constant implementation from the imported WIP is preserved. J6F aligns `riders_regress` with the same rule: keep 0.25 m, snap 5 m with corrEpoch/v reset; the far and RESUME cases are unchanged.
- **Ngân sách JS:** bản phát hành 58,6 KB gzip (trần 80 KB), nhưng đo trên mã nguồn còn chú thích là 103,4 KB; chủ dự án
  **chưa chốt cách đo** (`acceptance/jsbudget.mjs` đo nguồn, `harness/jsbudget_release.mjs` đo bản phát hành). Heap JS Đợt 1
  tăng ≈ **+5,5 MB** / trần +6 MB (lưới roadprobe ~4,6 MB; có thể nén thành mảng số nếu cần).
- **Chưa có lượt đo hiệu năng A/B** trên 2 GPU (RTX 4060 + iGPU 890M) bằng `tools/perf.mjs` + `tools/diag.mjs` +
  `tools/tour.mjs` lúc máy rảnh sau sóng E/F — phải làm trước khi gộp `dot1` vào `dot3`.
- **Vệt ổ gà ở ngã ba** có thể nằm dưới vỉa hè của phố khác (roadprobe coi là lòng đường) → sửa ở roadprobe (D1-4 follow-up /
  VL-G).
- **Test `tests/net/nametags`** ("0 cấp phát mỗi khung") chập chờn sẵn (~1/5 lượt) — nên đo trung vị nhiều lượt, việc riêng.
- **Lỗi nhỏ phía client:** dòng ghế đá của CHÍNH MÌNH hiện `#netId` thay vì tên mình (`chat.js` không biết tên mình);
  `frCameOnline` hiện cho MỌI bạn đang online ngay lúc mình vừa vào; P9.8 (tắt hiện diện, ẩn cử chỉ người lạ) và trang quản
  trị Đợt 1 **chưa kiểm bằng trình duyệt**; `#prompt` có thể đè nút 💬 ở 390×844. Vòng sửa 1 cũng chưa kiểm bằng trình
  duyệt: joystick trên khung chat đóng, 💬 khi chơi một mình, nút tên ghế đá 32 px (tools/qa/mp_mobile_hud.mjs).
- **`server/.env.example` chưa liệt kê khoá Đợt 1** (luật cấm gói việc sửa `.env*`) — chủ dự án tự thêm nếu muốn đặt lâu dài.
- **J6 xoá hẳn "bia mộ" (2026-10-31):** đã có `admin/purge.js`, đăng ký service `tombstonePurge`.
  `config.retention.tombstoneDays` / `TOMBSTONE_PURGE_DAYS` (0–36500, mặc định 30): **30 ngày, chủ dự án duyệt 31/10/2026**.
  Mặc định bật; đặt 0 để tắt.
  Dùng giờ DB; giữ hàng thiếu `deleted_at`, báo cáo mở ở cả vai trò người gửi/người bị báo cáo, báo cáo đóng chưa đủ
  N ngày hoặc thiếu `resolved_at`. Giữ ban/mute/shadow chưa thu hồi, chưa hết hạn (kể cả lịch bắt đầu tương lai);
  warn/kick tức thời không phải chế tài còn hiệu lực. Khoá tài khoản + báo cáo/chế tài, kiểm lại rồi xoá theo giao dịch:
  chỉ DELETE báo cáo đóng có `target_id` là tài khoản bị purge, rồi DELETE `accounts` và dữ liệu cá nhân sở hữu qua
  CASCADE (kể cả con gián tiếp). Báo cáo tài khoản đó gửi về người khác được giữ, NULL `reporter_id`, `reporter_name`, `reporter_ip`.
  `sanctions` và `deletion_requests` không bị xoá: FK SET NULL của migration 196 bỏ `account_id`, giữ lịch sử/dấu hoàn tất.
  SET NULL của các bảng khác tiếp tục giữ hàng của người khác. Mỗi giao dịch tối đa 100 tài khoản, chạy tiếp các lô đến hết; SKIP LOCKED tránh
  tranh chấp giữa tiến trình. Log job chỉ có số đếm, kể cả khi DB lỗi.
  Migration **211_robustness.sql** là migration duy nhất của J6F (gộp/xoá 212, cả hai chưa triển khai). Ngoài receipt và
  index ở trên, 211 sửa ba FK party/party_invite cũ còn RESTRICT khi trỏ vào `public.accounts` (147 đã sửa trường hợp
  `game.accounts`), chỉ đổi FK chưa CASCADE/SET NULL, và thêm chỉ mục người gửi báo cáo. Test quét toàn bộ FK bằng `information_schema`, gồm bảng mới và
  tham chiếu xuyên schema. Cùng thời hạn 30 ngày cho hai mốc xoá/đóng báo cáo; ca 29 ngày giữ, 31 ngày purge nếu không có hold.
  Các bộ đếm phân biệt `reportsDeleted`, `reportsDetached`, `sanctionsDetached`, `deletionRequestsDetached`.
- **Van tải — một nhánh hẹp hơn spec:** `js/shared/trust.js` nhân đôi ngưỡng mở chữ ở ghế đá khi
  `trust_free_at IS NULL` **VÀ** `trust_l2_at IS NULL`; spec §0.1 chỉ nói "chưa từng có chữ tự do". Hệ quả: người đã đạt
  mức 2 trong lúc `CHAT_FREE_TEXT` đang tắt (có `trust_l2_at`, chưa có `trust_free_at`) **không** được nhân đôi ngưỡng ghế
  đá khi van bật. Hiếm; ghi để đợt sau đối chiếu.
- **D1-24** (tư thế cử chỉ của người khác trong shader kit) làm sau trên nhánh `dot1b`; ngoài phạm vi Đợt 1 (spec §5).
- **Chưa triển khai lên máy chủ thật:** thứ tự như Đợt 0 — sao lưu Postgres trước (migration 050–054 tự chạy khi khởi động),
  client trước, máy chủ sau trong cùng ngày.

## 12. Đợt 2 — 1.000 người (23/10/2026)

Đợt 2 gồm **17 gói việc** D2-1 … D2-17 (đặc tả: `docs/multiplayer/DOT2_SPEC.md`; quyết định của chủ dự án ở cuối tệp đó).
**D2-1 … D2-16 đã gộp vào HEAD**, D2-17 là gói tài liệu này (chỉ sửa tài liệu, không sửa mã). Mã **CHƯA triển khai lên máy
chủ thật**. `PROTO_VERSION` giữ **1**; `js/shared/codec.js` chỉ được **THÊM** dạng ghi/đọc P2 sau cờ `SNAP_FLAG.DELTA_P2`
(§2.3) — bố cục byte mọi tin cũ không đổi. Thứ tự triển khai vẫn là **client trước, máy chủ sau** (§0.5): client mới gửi
`ACTION CAPS (arg = SOCIAL1|SNAP2|CHANNELS = 7)`; máy chủ Đợt 1 trả OK và **bỏ qua bit lạ** ⇒ client KHÔNG được suy "máy chủ
hiểu P2/kênh" từ OK — P2 nhận ra bằng cờ trong snapshot, kênh nhận ra bằng `EVENT CHANNEL`.

Máy chủ vẫn là trọng tài cho MỌI thứ mới: ai ở kênh nào, ai được "Theo bạn", tài khoản nào gắn liên kết đăng nhập, ai được
dời đi đâu, huy hiệu nào được cấp — tính từ CSDL + đồng hồ + vị trí đã kiểm của máy chủ. Mọi đầu vào lạ đóng (fail closed),
mọi bảng mới của tài khoản vừa có `ON DELETE CASCADE` vừa được xoá TAY trong `eraseAccount` (hàng `accounts` ở lại làm bia mộ).

### 12.1 Mã giao thức mới (`js/shared/protocol.js`, D2-1)

Chỉ thêm giá trị mã; không đổi bố cục byte. Bảng đầy đủ:

| Mã | Giá trị | Nghĩa |
|---|---|---|
| `CAPS.SNAP2` / `CAPS.CHANNELS` | 2 / 4 | kết nối giải mã được UPDATE P2 / hiểu `EVENT CHANNEL` + `FRIEND_KIND.CHANNEL` (bit gắn với KẾT NỐI, đặt lại mỗi attach/RESUME) |
| `ACTION.FOLLOW` | 26 | `target = fno` (số bạn của MÌNH) → sang kênh của bạn đó, **giữ nguyên vị trí** |
| `ACTION.CHANNEL_MOVE` | 27 | `arg = 1` (chỉ về Kênh 1); arg khác → `DENIED` |
| `EVENT.CHANNEL` | 16 | `[kênh hiện tại, số kênh đang mở, CHANNEL_REASON]` — chỉ gửi cho kết nối có bit CHANNELS |
| `FRIEND_KIND.CHANNEL` | 6 | `EVENT FRIEND [6, fno, kênh bạn]`; 0 = bạn cùng kênh với mình / không rõ |
| `CHANNEL_REASON` | 0–5 | `JOIN` · `OVERFLOW` · `FOLLOW` · `MOVE` · `DRAINING` · `MEET` |
| `ACTION_RESULT` dùng lại | 0 / 3 / 4 / 5 / 7 | `OK` · `INVALID` · `DENIED` · `RATE` · `ALREADY` (không thêm mã mới) |
| `API_ERR` mới | 7 chuỗi | `google_disabled`, `google_bad_token`, `google_conflict`, `google_already_linked`, `google_not_linked`, `badges_done`, `bad_progress` |

`js/shared/channels.js` (D2-1) là ESM THUẦN, **không import gì** (kể cả `protocol.js`, theo §2.4): các mã `JOIN/OVERFLOW/
OK/DENIED/RATE/ALREADY` là hằng số cục bộ, có test đối chiếu với `protocol.js` (`server/test/shared_dot2.test.js`) để không
lệch khi đổi mã về sau. Hàm thuần: `pickChannel(stats, cfg)` → `{id, open, reason}`; `channelFate(ch, nowMs, lowerHasRoom,
cfg)` → `'close' | 'drain' | 'keep'`; `followVerdict(f)` → mã `ACTION_RESULT` theo thứ tự **DENIED → RATE → ALREADY → OK**
(không cho dò "đang ẩn"/"bị chặn" bằng nhịp gửi). Đầu vào hỏng đóng: `stats` rỗng/không phải mảng → Kênh 1; `ccu` không đọc
được = vô cực (không bao giờ được chọn khi còn kênh đọc được); `sinceLastMs` thiếu/không phải số → `RATE`.

### 12.2 Snapshot P2 (D2-6, chỉ THÊM vào `js/shared/codec.js`)

Phần đầu/LEAVE/ENTER giữ nguyên; chỉ phần UPDATE đổi khi cờ `SNAP_FLAG.DELTA_P2` bật:

```
slot u8, mask u8,
  mask & 64 ? (qx u16, qz u16)                       // tuyệt đối (bit 1/2 phải = 0)
            : (mask & 1 ? dqx i8) (mask & 2 ? dqz i8) // hiệu so với giá trị KẾT NỐI NÀY nhận lần trước cho slot đó
  mask & 4 ? qy u8, mask & 8 ? qyaw u8, mask & 16 ? qspd u8, mask & 32 ? state u8
```

- "Giá trị nhận lần trước" = từ ENTER hoặc UPDATE gần nhất (P1 lẫn P2); bảng xoá khi KEYFRAME/LEAVE. Hiệu vượt
  [−127, 127] → tuyệt đối. Không trường nào đổi → **không ghi bản ghi** (hàm vẫn trả `true`).
- API máy chủ: `SnapshotBuilder.beginP2(tick, flags, qx, qz, qy, corrEpoch, lastSeq)` và `updateP2(slot, qx, qz, qy,
  qyaw, qspd, state, pqx, pqz, pqy, pqyaw, pqspd, pstate)`; `updateP2` trả `false` chỉ khi bảng đầy (>255 bản ghi).
  `encodeSnapshot(w, s)` nhận `s.p2 = true` + `updates[i].prev`; thiếu `prev` → tuyệt đối.
- API giải mã thực tế: `decodeS2C(input, pool, st)` (tham số thứ ba `st` = `SnapState`). Không có `st` mà gặp cờ P2 → ném
  `UNSUPPORTED` (client Đợt 0/1). Có `st` → giải CẢ P1 lẫn P2, cập nhật bảng 256 slot, trả `updates[]` cùng dạng P1.
  Bản ghi P2 cho slot không có trong `st` → `UNSUPPORTED` (lỗi máy chủ/mất khung; client nối lại).
- Máy chủ chỉ gửi P2 khi `SNAP_DELTA` bật **VÀ** kết nối có bit `CAPS.SNAP2` (`game/sim.js`); `aoi.js` dự phòng ngân sách
  byte theo bản ghi P2 xấu nhất nên trần 1.100 B mỗi snapshot vẫn giữ. `conn.send()` báo khung bị bỏ → `aoi.keyframe = true`
  để khung sau là KEYFRAME (bảng P2 hai bên không lệch).
- Bản ghi P2 cho người đi bộ lệch vài đơn vị: **2–5 byte** (P1: 9 byte). Đo trên máy này với 1.200 bot: snapshot **p95 198 B**
  (trần 400 B; gốc P1 521–548 B).

### 12.3 Kênh phía máy chủ (D2-7: `game/channels.js`, `game/world.js`, `game/gateway.js`)

Kênh là **thế giới con trong CÙNG tiến trình**: một `World`/`byNetId`, nhưng **mỗi kênh một lưới ô AOI riêng**
(`world.cellsOf(ch)`; kênh 1 giữ nguyên mảng `cells` cũ cho mã/test cũ). Cách ly bằng **cấu trúc**: `forNear`, `countNear`,
`channelOf(netId)` đều BẮT BUỘC nêu kênh — người gọi không thể quên lọc. DÙNG CHUNG mọi kênh: đồng hồ, thời tiết, bạn bè,
tin riêng, hiện diện, tin cậy, chế tài, báo cáo, giờ chơi, hàng chờ (`CAPACITY` là tổng mọi kênh). Kênh tách thêm: AOI,
chỗ ngồi ghế đá, kênh chat 40 m, cử chỉ, bảng tên, và "ngữ cảnh báo cáo" theo kênh.

Dịch vụ `channels` (`app.get('channels')`): `stats()`, `force(id, 'open'|'drain')`, `channelOf(s)`, `openCount()`,
`ccu(id)`, `reasonOf(s)`, `noteJoin/takeJoin`, `pickFor/assignFresh`, `move(s, k, reason)`, `sweep()`, `sessionEnded(s)`.

**Xếp người vào (chỉ người VÀO MỚI — không phải RESUME/tiếp quản).** `assignFresh` chạy đồng bộ ngay sau `await` cuối của
HELLO, trước snapshot đầu tiên. `pickChannel` (mặc định `max=3, softCap=800, hotCell=150, closeBelow=30, closeHoldS=600`):
(a) kênh mở, KHÔNG "đang vãn", số nhỏ nhất có `ccu < CHANNEL_SOFT_CAP` **VÀ** ô AOI 128 m của điểm xuất hiện có
`< CHANNEL_HOT_CELL` người của kênh đó; (b) không có và số kênh mở < `CHANNELS_MAX` → mở kênh mới id nhỏ nhất chưa mở
(`reason = OVERFLOW`); (c) còn lại → kênh mở (kể cả đang vãn) ít người nhất, hoà → id nhỏ (`reason = JOIN` nếu id 1, ngược
lại `OVERFLOW`). `CHANNELS_MAX=1` = tắt hẳn kênh. Hết chỗ vẫn trong `CAPACITY`. **Link hẹn CHÍNH XÁC** (khi được dùng) →
kênh của NGƯỜI TẠO nếu người đó đang online (`reason = MEET`, bỏ qua softCap/ô nóng, vẫn trong CAPACITY); link khu /
`#khu=` / vị trí lưu → `pickChannel` thường. Ý định link là **một lần**, giữ trong RAM tới hạn vé (`api/join.js` →
`noteJoin`; HELLO → `takeJoin`, hết hạn coi như không có).

**Đóng/vãn kênh.** Quét mỗi `CHANNEL_SWEEP_MS = 10 s`: kênh > 1 có 0 người → đóng NGAY (cũng đóng ngay khi người cuối rời,
qua bus `player:leave`); kênh > 1 có `< closeBelow` người suốt `closeHoldS` VÀ có kênh nhỏ hơn đang mở còn chỗ
(`ccu < softCap`, không tính ô) → **"đang vãn"**: không nhận người mới ở bước (a), gửi `EVENT CHANNEL [k, openCount,
DRAINING]` cho mọi thành viên có bit CHANNELS. **KHÔNG BAO GIỜ ép chuyển kênh** — "vãn" chỉ là gợi ý/nhãn phía client và
chặn nhận người mới; bước (c) vẫn có thể chọn một kênh đang vãn khi mọi kênh đều đầy (đúng §2.4).

**Đổi kênh.** `move()`: gỡ khỏi lưới kênh cũ, gắn vào lưới mới, giữ nguyên vị trí, đặt `aoi.keyframe = true` + xoá bảng
NAMES đã gửi (KEYFRAME + NAMES lại), đóng kênh cũ nếu trống, gửi `EVENT CHANNEL [đích, openCount, lý do]`, phát bus
`channel:before_move` TRƯỚC khi gỡ (ghế đá/cử chỉ phát LEFT/dừng cho người còn ở kênh cũ) và gọi
`friends.channelChanged(s)` (mỗi bạn online nhận `FRIEND CHANNEL` cả hai chiều khi `showOnline`).

- `ACTION FOLLOW target = fno`: hai người phải LÀ BẠN (cache RAM; chưa nạp = không phải bạn → `DENIED`), bạn online,
  `showOnline` bật, không ai chặn ai → `followVerdict`; cách nhau ≥ **10 s** (`RATE`); cùng kênh → `ALREADY`; đạt →
  `channels.move(...)` + `OK`. Một mã `DENIED` cho mọi lý do. Không bao giờ dịch chuyển tới toạ độ của bạn.
- `ACTION CHANNEL_MOVE arg = 1`: chỉ về Kênh 1 (arg khác → `DENIED`; đang ở Kênh 1 → `ALREADY`). Không có nhảy kênh tự do.
- Cả hai kiểm `CAPACITY` tổng (không bao giờ vượt trần), nhưng bỏ qua `CHANNEL_SOFT_CAP`/ô nóng.
- `EVENT CHANNEL` gửi NGAY sau `OK` của `ACTION CAPS` (lý do = lý do lúc vào với phiên mới, lý do cũ sau RESUME) và mỗi
  khi kênh của mình đổi hoặc kênh mình đang vãn. Số kênh mở đổi mà kênh mình không đổi → KHÔNG gửi.
- `FRIEND CHANNEL` gửi khi CAPS (mỗi bạn online + `showOnline`), khi vừa kết bạn và bạn kia online, và khi một trong hai
  đổi kênh. Không bao giờ gửi cho kết nối thiếu bit CHANNELS.

**Quản trị (D2-14).** `GET /admin/api/channels` → `{channels: [{id, ccu, open: true, draining, openedAt}]}`;
`POST /admin/api/channels/:id` `{op: 'open'|'drain'}` → `{ok: true}`, ghi `admin_audit` `channel_force`. Kênh 1 không bao
giờ vãn; id ngoài `1..CHANNELS_MAX` / op lạ → 400 và KHÔNG đổi gì; thiếu dịch vụ → 503. Dịch vụ không có "kênh đóng":
`open` chỉ xoá dấu vãn và tạo lại kênh nếu chưa có.

### 12.4 Kênh phía client (D2-8)

`js/net/net.js`: gửi `ACTION CAPS (arg = 7)` sau READY và sau MỖI RESUMED (theo "epoch kết nối"); `EVENT CHANNEL` →
`sOn('channel', {id, open, reason})`; `FRIEND 6` → `sOn('friendChannel', {fno, channel})`; thêm
`net.social.follow(fno)` / `net.social.backToMain()` trả `Promise<mã ACTION_RESULT>` — mất kết nối/không live trả mã khác
`OK` NGAY, không bao giờ treo. `js/main.js` relay sự kiện `channel` sang móc `gamehooks.emit('channel', …)` (D2-2).

`js/ui/channel.js` (chỉ nạp khi online, DOM dựng lười): nhãn **"Kênh N"** cạnh biểu tượng kết nối **chỉ khi N ≠ 1**; vào bằng
`OVERFLOW` → toast `chanOverflow` + dòng hệ thống; `DRAINING` → thẻ `chanDraining` + nút **"Về Kênh 1"** (≥ 48 px) gọi
`backToMain`; sau FOLLOW/MOVE → `chanMoved`; máy chủ cũ không gửi EVENT 16 → không hiện gì. `js/ui/friends.js` hiện nhãn
"Kênh N" + nút **"Theo bạn"** trên dòng bạn ở kênh khác (gọi `follow(fno)`; `DENIED` → `chanFollowDenied`). CSS:
`css/channel.css`.

### 12.5 Liên kết / đăng nhập Google (D2-3: `server/src/api/google.js`)

| Đường | Vào | Ra / lỗi |
|---|---|---|
| `GET /v1/auth/options` | — (luôn 200, không token) | `{google: clientId\|null}` (chuỗi rỗng → `null`) |
| `POST /v1/auth/google/link` | `{accessToken, idToken}` | `{linked: true}`; cùng `sub` đã gắn chính mình → 200 `{linked:true, already:true}`; 404 `google_disabled`; 401 `unauthorized`/`google_bad_token`; 409 `google_conflict`/`google_already_linked`; 429 (10/giờ/tài khoản) |
| `POST /v1/auth/google/login` | `{idToken, deviceId}` | như `/v1/auth/recover` (`{accessToken, refreshToken, account}`); 404 `google_disabled`/`google_not_linked` (kể cả bia mộ); 401 `google_bad_token`; 403 `banned`; 429 (20/giờ/IP + 10/giờ/thiết bị) |
| `POST /v1/auth/google/unlink` | `{accessToken}` | `{linked: false}`; 404 `google_disabled`; 401 |
| `POST /v1/auth/recovery/rotate` | `{accessToken}` | `{recoveryCode}` (12 ký tự); 401; 429 (3 lần/24 giờ trượt/tài khoản) |

**Lưu gì.** Chỉ `identities(provider='google', subject = 'g1:' + base64url(HMAC-SHA256(RECOVERY_PEPPER, 'google:' + sub)))`;
`email` LUÔN NULL (CHECK `identities_google_no_email`), không lưu `sub` thô, ID token hay email/tên/ảnh ở bất kỳ đâu — kể cả
nhật ký (log chỉ có `account`). Chỉ mục UNIQUE `(provider, subject)` từ 001 + UNIQUE bộ phận `(account_id) WHERE
provider='google'` (060) làm hai yêu cầu đồng thời an toàn: kẻ thua nhận 23505 rồi đọc lại để trả 409 đúng mã, không bao giờ 500.

**Thứ tự cổng.** Tắt (`GOOGLE_CLIENT_ID` rỗng → 404 TRƯỚC mọi thứ) → access token + bia mộ (401) → giới hạn tốc độ (429) →
xác minh ID token (401/503) → tra/ghi mã băm (409). Giới hạn đứng trước bộ xác minh để máy chủ không thành máy gọi dịch vụ
đăng nhập hàng loạt; 429 không che 401.

**Xác minh ID token.** `createGoogleVerifier({clientId, jwksUrl, verify})`: `verify` tiêm được CHỈ thay phần kiểm chữ ký;
`aud` (chuỗi hoặc mảng chứa clientId), `iss ∈ {'accounts.google.com','https://accounts.google.com'}`, `exp` (cho lệch ≤ 60 s),
`sub` chuỗi 1–255 LUÔN được kiểm trên payload trả về (cả đường jose lẫn đường tiêm). Thuật toán RS256; JWKS lười (không tạo/tải
lúc khởi động, không khi Google tắt); lỗi mạng tới JWKS → **503 `unavailable`**, không bao giờ coi là hợp lệ. `idToken` sai dạng
hoặc > 4096 ký tự → 400 `bad_request`; `deviceId` sai → 400 `device_invalid`.

**Luật.** "Liên kết, không gộp": Google đã gắn tài khoản KHÁC → 409 `google_conflict` (không nói tài khoản kia là ai); tài
khoản đã gắn Google khác → 409 `google_already_linked` (gỡ trước). Đăng nhập Google **KHÔNG tạo tài khoản** và không hỏi tuổi;
không có liên kết → 404 `google_not_linked`; bị cấm → 403 `banned`; bia mộ → 404 như chưa gắn. Gỡ lúc nào cũng được. Google
**không** nâng mức tin cậy, **không** chứng minh tuổi, **không** đổi nhóm tuổi (đăng nhập chỉ đọc `age_band` từ hàng accounts).
Tài khoản bị cấm vẫn link/unlink/rotate được (quyết định D2-3; bảng §2.8 chỉ có 403 `banned` ở login).

**Client (D2-4).** `js/ui/account.js` + `js/net/session.js`: nút **"Đăng nhập bằng Google"** ở màn tiêu đề (không hiện trong
trình duyệt trong ứng dụng — thay bằng câu giải thích); thư viện đăng nhập (`accounts.google.com/gsi/client`) CHỈ được chèn sau
khi người chơi bấm nút VÀ đồng ý câu `acctGoogleNotice`; promise tải được cache nên không chèn hai lần; lỗi/quá 15 s → thông báo.
Bảng Tài khoản hiện đã liên kết / nút gỡ. Máy chủ **không có route đọc trạng thái liên kết**, nên client nhớ trên MÁY NÀY bằng
`hp3d.gl.<accountId> = '1'` (xoá khi gỡ); trên máy mới, bấm Liên kết mà máy chủ trả 409 `google_already_linked` thì client coi
như đã liên kết. `js/i18n.js` đã gộp `VI`/`EN` của Đợt 2 cạnh Đợt 1 (`Object.assign(dict.vi, VI_DOT2)` / `… EN_DOT2`);
**không gói nào của Đợt 2 có `js/i18n.js` trong danh sách tệp** nên phần nối này do Opus làm khi gộp sóng.

### 12.6 Mã khôi phục tạo lại (D2-3)

`POST /v1/auth/recovery/rotate`: token → bia mộ (401) → `recoveryRotateAccount` (3 lần/24 giờ TRƯỢT, không phải ngày VN) →
MỘT câu `UPDATE accounts SET recovery_hash = $2, recovery_hash_v = 2 … RETURNING id` nên **không có khoảnh khắc cả hai mã cùng
đúng**. Mã mới 12 ký tự (bảng chữ không nhập nhằng, không I/L/O/0/1), chỉ trả MỘT lần; CSDL chỉ giữ HMAC-SHA256 có pepper
(`recovery_hash_v = 2`). Tài khoản bị cấm vẫn tạo lại được (vẫn sở hữu tài khoản).

### 12.7 Huy hiệu từ tiến trình cũ (D2-9: `server/src/api/badges.js`, `js/shared/badges.js`)

| Đường | Vào | Ra / lỗi |
|---|---|---|
| `POST /v1/account/badges/import` | Bearer, `{progress}` (≤ **8 KB**, 413 nếu hơn) | `{badges: [id…], imported: true}`; 400 `bad_progress` (thiếu/không phải object; MẢNG cũng là 400); 401; 403 `forbidden` khi công tắc `BADGES_IMPORT` tắt; 409 `badges_done` (đã nhập) |
| `GET /v1/account/badges` | Bearer | `{badges: [{id, at}], importedAt: iso\|null}` — sắp theo thứ tự `BADGES`; 401 (kể cả bia mộ) |

Sáu huy hiệu (`hoa_5`, `hoa_10`, `an_ngon`, `dia_danh_5`, `dia_danh_15`, `tron_ven`) do `badgesFromProgress()` THUẦN tính từ
`hp3d.progress.v1` (không tin): hoa = số `flowerIdx` nguyên 0..63 DUY NHẤT (thiếu → `min(flowers, 10)`), kẹp ≤ 10; địa danh = số
chuỗi khớp `^[a-z0-9_]{2,32}$` DUY NHẤT, kẹp ≤ 200; `tron_ven` chỉ khi `allDone === true` VÀ 10 hoa VÀ `food === true` VÀ ≥ 15
địa danh. Đầu vào hỏng → `[]`, không ném. **Chỉ trang trí**: không tiền, không đồ, không tin cậy, không lên bảng tên (byte `badge`
của NAMES giữ nghĩa cũ).

Một lần mỗi tài khoản bằng MỘT câu `UPDATE accounts SET badges_imported_at = now() WHERE id = $1 AND badges_imported_at IS NULL
RETURNING id` TRONG CÙNG giao dịch với các INSERT — hai yêu cầu đua thì một 200, một 409, không bao giờ nửa vời; danh sách
rỗng vẫn tính là đã nhập. Công tắc lúc chạy đọc qua dịch vụ `safetySwitch` (thiếu dịch vụ → `config.badgesImport`; dịch vụ ném
→ ĐÓNG). Đường quản trị: `GET/POST /admin/api/badges` `{badgesImport: boolean}` → `{ok, badgesImport, configBadgesImport,
overridden}`, ghi `admin_audit` `badges_import` (route riêng để không đổi hình dạng `/admin/api/safety` mà test cũ deepEqual).

### 12.8 Đo thời gian vào game (D2-14: `server/src/api/telemetry.js`)

`POST /v1/telemetry/boot` (không auth) `{tier 0..3, gpuClass ∈ {'igpu','dgpu','mobile','unknown'}, firstVisit bool,
readyMs 500..600000, fromLink ∈ {'none','khu','meet'}}` → **204**; 400 `bad_request` (ngoài miền); 404 `not_found` khi
`TELEMETRY_BOOT=false`; 429 6 lần/10 phút/IP. Không lưu thân tin: MỘT câu UPSERT cộng 1 vào
`boot_stats(day, tier, gpu_class, first_visit, from_link, bucket)` — `day` = ngày lịch VIỆT NAM (`vnDay`), `bucket =
floor(log2(readyMs/250))` kẹp 0..15. Không tài khoản, IP, UA hay thời điểm chính xác; không ghi log thân tin. Dọn dòng cũ hơn
**180 ngày** trên timer 6 giờ (cùng nhịp job netprobe nhưng là timer riêng — xem "Còn mở").

Quản trị: `GET /admin/api/boot?days=1..180` (mặc định 14) → mảng `{tier, gpuClass, firstVisit, n, p50Ms, p95Ms}` ước từ
trung điểm hình học của thùng; `GET /admin/api/audit?account=<uuid>` lọc `admin_audit.target` (uuid sai → 400, không lặng lẽ
trả cả danh sách); `GET /admin/api/players/:id` thêm `google: boolean` (CHỈ có/không — mã băm không rời máy chủ). Trang quản
trị có thẻ **"Kênh"** (bảng + nút Cho vãn/Mở lại) và bảng **"Vào game"** (chọn 7/14/30/90 ngày), dòng **"Liên kết Google: có/không"**
ở trang người chơi.

### 12.9 Gửi nhiều luồng (D2-5: `server/src/net/workers.js`, `net/worker_main.js`)

`NET_WORKERS = K` (0..8; **mặc định 0** — quyết định chủ dự án 4): K luồng `worker_threads`, mỗi luồng một uWS App con nhận
socket từ App chính qua `addChildAppDescriptor`. Luồng CHÍNH giữ nguyên mô phỏng, AOI, mã hoá snapshot; giao tiếp qua
**SharedArrayBuffer + Atomics**: mỗi worker một vòng VÀO 256 KiB (worker → chính) và một vòng RA 1 MiB (chính → worker), bản ghi
`{connId u32, kind u8, len u16, pad u8}` + payload đệm 4 B, SKIP header khi quấn vòng; người đọc COPY payload trước khi nhả
tail. `MAX_CONNS = 4096` slot/worker. Luồng chính rút mọi vòng VÀO theo lát `setImmediate` ≤ 2 ms.

- `Conn` y hệt hợp đồng `net/transport.js` (`send/cork/close/terminate/bufferedAmount/closed/ip/origin/data`) — mã tính năng
  không biết mình chạy trên luồng nào. `send()` trả 2 khi không ghi được (đóng như quá `maxBackpressure`), 0 khi vòng RA
  > 75 % (giữ hàng đợi), 1 khi đã nhận.
- **Cổng nâng cấp chạy ở LUỒNG CHÍNH**: worker chuyển `{path, origin, ip, headers}`, luồng chính chạy nguyên `checkGuards()`
  (Origin + giới hạn theo IP). Chạy K bản trong K worker sẽ nhân MỌI giới hạn per-IP lên K lần = mở toang.
- HTTP cũng ở luồng chính; worker chỉ chuyển tiếp yêu cầu và ghi trả lời. Worker chết → đóng conn `1011` + cảnh báo
  `worker_down`; dựng lại tối đa **3 lần/10 phút** rồi dừng có kiểm soát (`onFatal('worker_down')`). `/healthz` có `workers`.
- `TRANSPORT=ws` → luôn 0 luồng + một cảnh báo. `NET_WORKERS=0` không đi vào tệp này: đường một luồng giữ nguyên từng byte.

### 12.10 Dời người kẹt trong nhà (D2-10: `js/shared/footprints.js`, `game/spawn.js`, `api/join.js`)

Chỉ mục 2D footprint nhà thật (RB) + địa danh (`LM_POLY`, `LM_PARTS`) dựng MỘT lần cho cả tiến trình: lưới ô **32 m**, bbox
từng đa giác, mảng đỉnh phẳng `Float32Array`; `fp.dist(x, z)` trả 0 khi ở trong, `Infinity` khi không có gì trong **40 m**;
`fp.free(x, z, clear)` = `dist > clear`. Bỏ qua đa giác quảng trường Nhà hát và đa giác CHỨA một điểm `SPAWNS` (đó là lô đất có
điểm đứng hợp lệ, không phải khối đặc). `relocate(fp, x, z, radius)` dò vòng xoắn bước 2 m; `spawnPointFree()` =
`inPlayDisc && landOk && !isWater quanh 2 m && fp.free(..., 1)`.

Lúc vào (`POST /v1/join`), vị trí đã lưu nằm TRONG hoặc cách footprint < **1 m** → dời tới điểm gần nhất trong
`RELOCATE_RADIUS_M` (mặc định 60; 0 = tắt như cũ), `spawnHint.id = 'relocated'`; không có điểm → điểm xuất hiện thường.
`gateway.js` cũng gọi `chooseSpawn` với cùng chỉ mục toàn tiến trình ở HELLO, nên phiên không bao giờ được tạo trong tường;
vị trí do link hẹn/`#khu=` vừa ghi thì **không** bị dời (`relocateR = 0` khi có ý định link). Client hiện `relocated` (toast +
dòng hệ thống). `/healthz` có trường `world` = 12 hex sha256 của đúng dữ liệu footprint (đổi bản đồ → đổi mã).

### 12.11 VL-H — cảm giác xe của người khác (D2-11: `js/net/remote_feel.js`)

ESM thuần, chỉ import `../vehfeel.js`. `REMOTE_FEEL = {wheelbase: 1.3, steerMax: 0.6, yawRateTau: 0.08, accelTau: 0.15,
farRank: 40}`. Không thêm trường snapshot: `step(rf, yaw, spd, dt, wet, t, x, z)` suy ω từ Δyaw nội suy (gói về [−π, π], lọc
τ = 0.08), lái = `clamp(atan(1.3·ω / max(spd, 1)), ±0.6)`, gia tốc dọc từ Δspd lọc τ = 0.15 rồi gọi `vehfeel.stepFeel()` của
xe mình (nghiêng dẫn trước + đánh lái nghịch + chúi/ngóc; thuyền dùng `waveHeight` 4 phao). Trạng thái trong `Float64Array`,
**0 cấp phát mỗi `step()`**. `feelEvery(rank, tier)` → 1 (mỗi khung) khi `rank < 40`, 2 khi ≥ 40 — MỌI TIER như nhau, chỉ tần
suất tính lại của người XA thưa hơn; vị trí vẫn nội suy mỗi khung. `remote_avatars.js` áp `lean/pitch/heave` vào ma trận xe +
người lái; độ ướt lấy từ móc `frame` của `gamehooks` (`ctx.net.social.wetness`) vì `net.js` không thuộc danh sách tệp của
D2-11. Không đổi bố cục byte, không tăng băng thông.

### 12.12 "Mở là chơi" (D2-12 + D2-13)

- **Nạp trước quanh điểm vào** (`js/entrypoint.js` thuần + `js/assets.js` chỉ đổi TÂM phép so `PRELOAD_RADIUS` và thứ tự
  `PRELOAD_HINT` theo khoảng cách): `#khu=<id>` hợp lệ → toạ độ `SPAWNS`; không có link + `hp3d.lastPos` hợp lệ (3 số hữu
  hạn, trong vùng chơi, < 30 ngày) → vị trí cuối; còn lại → tâm cũ. Ở TÂM giữ NGUYÊN thứ tự `PRELOAD_HINT` gốc (để A/B
  "danh sách request giống hệt gốc"); toạ độ lấy từ `LM` của `js/mapdata.js`, không chép bảng mới.
- **Báo dung lượng** (`js/assetsizes.js` SINH từ `tools/gen_assetsizes.mjs`, `js/ui/firstload.js`): "Lần đầu tải khoảng
  {MB} MB" + "Nên dùng Wi-Fi" khi `navigator.connection` báo di động/tiết kiệm dữ liệu; bỏ qua khi máy đã có hồ sơ khởi động
  hoặc Cache Storage đã giữ GLB. Chỉ BÁO, không hỏi, không chặn, không bớt tải.
- **Mẹo văn hoá** trên màn tải (20 câu tự viết, đổi mỗi 6 s) — `js/ui/firstload.js` + `js/boot.js`.
- **Telemetry** gửi MỘT lần sau `hpReady` khi online (`js/net/telemetry_boot.js`; `readyMs` = `performance.now()` từ đầu điều
  hướng; `firstVisit` = chưa có `hp3d.bootProfile.v1`; `fromLink` đọc hash TRƯỚC khi net xoá). Chơi một mình không nạp tệp này.
- `js/main.js` (D2-2, chỗ duy nhất được sửa): ghi `hp3d.lastPos = {x, z, t}` mỗi 30 s THẬT (performance.now) + lúc `pagehide`,
  làm tròn 1 m, chỉ toạ độ của CHÍNH người chơi trên máy họ — KHÔNG gửi đi đâu; emit móc `channel`.
- **Solo/online (§0.9):** `js/dot2.js` import TĨNH phần solo (`ui/firstload.js`, `entrypoint.js`) và import ĐỘNG
  `ui/account.js`, `ui/channel.js`, `net/telemetry_boot.js` khi `ctxEarly.net` khác null. Bản phát hành: chơi một mình tải
  **0 yêu cầu tới `/js/net/`**.

### 12.13 Cấu hình mới (`server/src/config.js`, D2-1 thêm tất cả)

Đọc bằng `g.*`; sai miền → `loadConfig` ném lỗi, máy chủ không mở. `bootTestServer` dùng mặc định thật.

| Khoá env | Mặc định | Biên | Đọc ở |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | `''` (TẮT) | chuỗi | `config.google.clientId` |
| `GOOGLE_JWKS_URL` | `https://www.googleapis.com/oauth2/v3/certs` | phải `https://` | `config.google.jwksUrl` |
| `NET_WORKERS` | `0` | int 0..8 | `config.net.workers` |
| `SNAP_DELTA` | `true` | bool | `config.net.snapDelta` |
| `CHANNELS_MAX` | `3` | int 1..8 | `config.channels.max` |
| `CHANNEL_SOFT_CAP` | `800` | int ≥ 2 | `config.channels.softCap` |
| `CHANNEL_HOT_CELL` | `150` | int ≥ 2 | `config.channels.hotCell` |
| `CHANNEL_CLOSE_BELOW` | `30` | int ≥ 0 | `config.channels.closeBelow` |
| `CHANNEL_CLOSE_HOLD_S` | `600` | int ≥ 1 | `config.channels.closeHoldS` |
| `RELOCATE_RADIUS_M` | `60` | int 0..200 (0 = tắt) | `config.relocateRadiusM` |
| `BADGES_IMPORT` | `true` | bool (công tắc lúc chạy ở `/admin/api/badges`) | `config.badgesImport` |
| `TELEMETRY_BOOT` | `true` | bool | `config.telemetryBoot` |

### 12.14 CSDL — migration 060–063 và xoá tài khoản

| Migration | Nội dung |
|---|---|
| `060_dot2_google.sql` | `accounts.google_linked_at timestamptz`; UNIQUE bộ phận `identities_google_one_per_account (account_id) WHERE provider='google'`; CHECK `identities_google_no_email (provider <> 'google' OR email IS NULL) NOT VALID` |
| `061_dot2_badges.sql` | `account_badges (account_id uuid REFERENCES accounts(id) ON DELETE CASCADE, badge text CHECK (~ '^[a-z0-9_]{2,32}$'), at timestamptz DEFAULT now(), PK (account_id, badge))`; `accounts.badges_imported_at timestamptz` |
| `062_dot2_boot_stats.sql` | `boot_stats (day date, tier smallint, gpu_class text, first_visit boolean, from_link text, bucket smallint, n integer DEFAULT 0, PK (day, tier, gpu_class, first_visit, from_link, bucket))` — không cột nào chứa tài khoản/IP/UA/thời điểm chính xác |
| `063_dot2_chat_chan.sql` | `chat_log.chan smallint` (cho phép NULL, sửa sau phản biện F2): kênh game của dòng, để ngữ cảnh/bằng chứng báo cáo vẫn tách kênh khi dòng đã rơi khỏi vòng đệm RAM; NULL = dòng viết trước 063 |

`eraseAccount` (`server/src/admin/erase.js`) giữ NGUYÊN thứ tự Đợt 0/1 và hình dạng `erased` (test deepEqual): trong giao dịch
thêm `DELETE FROM account_badges WHERE account_id = $1` (không đếm), và câu cập nhật bia mộ đặt `google_linked_at = NULL`,
`badges_imported_at = NULL`; `identities` (chứa mã băm Google) vốn đã bị xoá từ Đợt 0. Hàng `accounts` vẫn ở lại làm bia mộ
nên FK CASCADE không bao giờ tự chạy — đó là lý do phải xoá tay.

### 12.15 Hạn mức mới

| Tên / luật | Giá trị | Dùng ở |
|---|---|---|
| `googleLinkAccount` | 10/giờ/tài khoản | `api/google.js` (sau token, trước xác minh) |
| `googleLoginIp` / `googleLoginDevice` | 20/giờ/IP (/48) + 10/giờ/thiết bị | `api/google.js` |
| `recoveryRotateAccount` | 3/**24 giờ trượt**/tài khoản | `api/auth.js` rotate |
| `telemetryBootIp` | 6/10 phút/IP (/48) | `api/telemetry.js` |
| `FOLLOW` | ≥ 10 s giữa hai lần THỬ trong một phiên, kể cả lần hỏng (`RATE`) | `game/gateway.js` + `followVerdict` |
| Kênh | `CHANNEL_SOFT_CAP` 800/kênh · `CHANNEL_HOT_CELL` 150/ô 128 m/kênh · `CHANNELS_MAX` 3 · vãn < 30 người suốt 600 s · `CAPACITY` tổng | `game/channels.js` |
| Huy hiệu | thân ≤ 8 KB (413), một lần/tài khoản | `api/badges.js` |
| Nhập vai/cũ giữ nguyên | bucket ACTION/CHAT, 44 câu soạn sẵn, slow mode, chống trùng | §2.7, §3.3 |

Loopback/IP riêng được **miễn** mọi giới hạn per-IP như các giới hạn cũ (repo rule) — muốn kiểm 429 phải bật
`TRUST_PROXY=cloudflare` + gửi `CF-Connecting-IP`.

### 12.16 Phía client — bản đồ module Đợt 2

| Tệp | Việc |
|---|---|
| `js/dot2.js` | bộ nạp `initDot2Early`/`initDot2` (đối xứng `dot1.js`); solo tĩnh, online động |
| `js/shared/protocol.js` | mã mới §12.1 (chỉ THÊM) |
| `js/shared/channels.js` | `pickChannel`, `channelFate`, `followVerdict` thuần |
| `js/shared/badges.js` | `BADGES` + `badgesFromProgress` thuần (nhãn vi/en tự viết) |
| `js/shared/inapp.js` | `inAppBrowser(ua)` / `chromeIntentUrl(href)` / `platformOf(ua, touches)` nhận Zalo/Facebook/Messenger/Instagram/TikTok (dải nhắc, KHÔNG chặn chơi) |
| `js/shared/footprints.js` | chỉ máy chủ dùng (bị loại khỏi bản dựng trang) |
| `js/net/net.js` | CAPS 7, `sOn('channel'/'friendChannel')`, `net.social.follow/backToMain` |
| `js/net/remote_feel.js` | VL-H thuần (chỉ import `vehfeel.js`) |
| `js/net/telemetry_boot.js` | gửi telemetry một lần khi online sau hpReady |
| `js/ui/account.js` + `accountmath.js` | bảng Tài khoản (Google, mã khôi phục, huy hiệu), nhắc sau 20 phút, dải trình duyệt trong ứng dụng |
| `js/ui/channel.js` | nhãn "Kênh N", thẻ đang vãn + "Về Kênh 1" |
| `js/ui/firstload.js` + `js/assetsizes.js` (SINH) | báo dung lượng + mẹo lúc tải |
| `js/entrypoint.js` | điểm vào thuần cho nạp trước |
| `css/account.css` + `css/channel.css` | kiểu dáng (thẻ/nút ≥ 48 px) |
| `js/i18n_dot2.js` | TOÀN BỘ chuỗi Đợt 2 (`VI` + `EN`); D2-2 viết một lần |
| `js/main.js` (chỉ D2-2) | móc `initDot2Early/initDot2`, `hp3d.lastPos`, relay sự kiện `channel` |

Khoá lưu trên máy (client): `hp3d.lastPos`, `hp3d.gl.<accountId>`, `hp3d.nag.<accountId>`, `hp3d.recoverySaved.<accountId>`,
`hp3d.badgesTried.<accountId>`, `hp3d.progress.v1` (không bao giờ bị xoá khi chuyển huy hiệu), `hp3d.bootProfile.v1`,
`hp3d.inappOff` (theo phiên trang: `sessionStorage`).

### 12.17 Kiểm thử Đợt 2

Máy chủ (`server/test/*.test.js`, PGlite): mới `shared_dot2`, `snap_p2`, `channels`, `google`, `badges`, `telemetry`,
`workers`, `relocate`; mở rộng `bots` và `shared_dot1` (kỳ vọng enum — chỉ THÊM khoá mới, không đổi giá trị cũ). Client
(`tests/net/`): mới `snap_p2`, `channel_ui`, `account_ui`, `remote_feel`, `entrypoint`, `firstload`; `social_client` đổi mask
CAPS 1 → 7 (bắt buộc bởi §2.2). Chạy một tệp client: `node --import ./tests/net/register.mjs --test tests/net/<tên>.test.mjs`
(liệt kê TỆP, đừng truyền thư mục trên Windows). Bot thử tải thêm 3 kịch bản `burst_reconnect` (1.000 × 120 s),
`channel_overflow` (300 × 180 s) và `killrestart` (200 × 120 s, CHỈ máy chủ thử: bắt buộc `--server-cmd`, từ chối cổng
9100/9101 và `NODE_ENV=production`).

### 12.18 Số đo (Opus chạy trên MÁY NÀY — CHỈ ĐỂ THAM KHẢO, không phải Docker)

Windows, máy chủ thử cục bộ, PGlite, bot cùng máy. Đây **không** phải cổng nghiệm thu §0.11 (cổng đòi Docker/Linux).

| Lượt đo | Kết quả |
|---|---|
| `ramp` 1.200, `NET_WORKERS=2` | vào được **95,3 %** (còn lại: `/v1/auth/guest` 429 + lọc tên bot 400, một IP); **0 CORRECT** người trung thực; tick p99 **24,7 ms**; snapshot p95 **198 B**; event-loop p99 **22,8 ms** (> mục tiêu 20); RSS **725 MB** |
| `hotspot` 300 | vào được **96 %**; tick p99 **12,3 ms**; **≤ 96 bản ghi/snapshot** |
| `burst_reconnect` 1.000 | **944** vào được (429); **944/944** trở lại sau khi cắt TCP; **878 RESUMED cùng netId**, p50 **2,0 s** / p99 **2,2 s**; 66 `ECONNREFUSED` (listen backlog của Windows) → vé mới → tiếp quản; tick p99 **27,8 ms**; event-loop p99 tới **450 ms** trong bão ⇒ **CHƯA đạt 1.000/1.000** |
| `channel_overflow` 300 | Kênh 1: **170 người trong một ô 128 m** (= 150 `CHANNEL_HOT_CELL` + 20 FOLLOW, đúng §0.1); Kênh 2: **118**; **20/20 cặp FOLLOW** sang cùng kênh; tick p99 **4,3 ms** |
| `killrestart` 200 | SIGKILL ở giây 45, máy chủ trở lại sau **1,6 s**; bạn bè **40/40**, huy hiệu **40/40**, liên kết Google **40/40** còn nguyên; vị trí lệch **≤ 30 s** ghi |
| Ngân sách JS (bản phát hành, so mốc `dot3` lúc cắt nhánh) | **+21,7 KB gzip** (trần 30 KB); chơi một mình **0 yêu cầu** tới `/js/net/` |

**Quyết định mặc định:** `NET_WORKERS` giữ **0** (quyết định chủ dự án 4) cho tới khi 1.200 bot trên Docker đạt tick p99
< 25 ms; nếu không đạt thì chấp nhận ~600 người/máy nhà và báo số.

### 12.19 Còn mở sau Đợt 2

- **Cổng đo còn thiếu:** `ramp` 1.200 trên **Docker** với `NET_WORKERS=0` **so với** 2 và `--creds` (nhiều IP/thiết bị để
  không dính 429 của một IP); 2.000 bot (`stress`); **A/B CPU + rác mỗi khung của VL-H trên 2 GPU** (RTX 4060 + iGPU 890M,
  `full` và `lite`); `hpReady` A/B 5 lượt xen kẽ. Máy này không chạy Chrome/GPU trong phiên D2-17.
- **Số đo Docker 23/10/2026 (bản thử `-TestMode`, bot cùng máy, `INVITE_REQUIRED=false`, container `cpus:4`, bot→portal→game; đầy đủ:
  `hp-world-work/dot2/load/REPORT.md`)** — ramp 1.144 CCU (95,3 % vào được: 56 bot bị lọc tên `guest_nick` + giới hạn `guestDevice` — `auth.js:202` chạy trước kiểm tên —, mọi cấu hình):

| Cấu hình | tick p50 | **tick p99** | event-loop p99 | CPU game | RSS | CCU tick p99 < 25 ms |
|---|---|---|---|---|---|---|
| `NET_WORKERS=0` (2 lượt) | 12,0–12,9 ms | **59,2 / 59,3 ms** | 37,5 / 53,3 ms | 66–68 % lõi | 234–258 MB | **~600** |
| `NET_WORKERS=2` | 3,7 ms | **30,7 ms** | 10,6 ms | 122 % | 282 MB | **~1.050** |
| `NET_WORKERS=4` (thêm) | 4,8 ms | 34,4 ms | 18,5 ms | 162 % | 332 MB | ~1.000 |

  Snapshot p95 189–241 B; 0 CORRECT; 0 lỗi giải mã; thang L0. **Cổng §7.4 không đạt** (không cấu hình nào < 25 ms ở 1.144)
  → `NET_WORKERS` giữ 0; ~550–600 người/máy nhà (NW0); NW2 ~1.000 là dữ liệu để chủ dự án quyết định lại. `burst_reconnect`: mọi bot đã vào resume cùng netId
  (NW0 944/944, NW2 755/755; p99 ~2 s) nhưng **chưa đạt 1.000/1.000** vì 56 bot tên bị lọc (+ lượt NW2 lặp chỉ 755 vào được, phần dư chưa giải thích). `channel_overflow` 300: tick p99 11,4 ms.
  `killrestart` bỏ qua (harness chỉ giết tiến trình con tự bật). Còn thiếu: tên bot không bị lọc, đo NW2 không qua portal
  (portal ~100 % một lõi ở NW≥2), `stress` 2.000, A/B GPU.
- **Mã so với đặc tả — ghi theo MÃ:**
  - `GET /admin/api/channels` trả `{channels: […]}` (spec không nêu hình dạng). Công tắc `BADGES_IMPORT` chỉ có **API**
    `GET/POST /admin/api/badges`; **chưa có nút trên trang quản trị** (`server/admin/admin.js` ngoài danh sách tệp D2-9).
  - Dọn `boot_stats` chạy **timer 6 giờ riêng** trong `api/telemetry.js` (cùng nhịp job netprobe) vì timer của
    `api/netprobe.js` là closure nội bộ, không có móc dịch vụ.
  - `POST /v1/auth/recovery/rotate` giới hạn **3 lần/24 giờ trượt**, không đặt lại lúc 00:00 giờ VN như chữ "3/ngày VN".
  - `idToken` sai dạng/ > 4096 ký tự → **400 `bad_request`** (spec cho phép 400 hoặc 401 `google_bad_token`).
  - Tài khoản bị cấm vẫn **link/unlink/rotate** được (chỉ login trả 403 `banned`).
  - `js/shared/channels.js` chép mã `CHANNEL_REASON`/`ACTION_RESULT` thành hằng cục bộ (không import `protocol.js` theo §2.4),
    có test đối chiếu; đầu vào hỏng tự chọn: `cellCount` thiếu = ô không nóng, `ccu` không đọc được = kênh đầy,
    `sinceLastMs` thiếu = `RATE`. `badgesFromProgress`: `flowerIdx` không phải mảng = 0 bông (không dùng `flowers`).
  - P2: tên hàm giải mã thực tế là `decodeS2C(input, pool, st)` (tham số thứ ba), không phải `decodeS2C(buf, st)`.
  - HTTP `/v1/auth/options` **luôn 200**, không cần token (câu "tài khoản deleted → 401" ở §2.8 không áp cho route này).
  - `relocate` chạy ở `/v1/join` (spawnHint) và lặp lại ở HELLO trong `gateway.js` với cùng chỉ mục toàn tiến trình; vị trí
    dời chỉ được ghi CSDL ở lần flush 30 s bình thường.
  - Bảng liên kết trên máy chỉ là **ghi nhớ phía client** (`hp3d.gl.<id>`): máy chủ không có route đọc trạng thái liên kết.
    Nút "Đăng nhập bằng Google" ở màn tiêu đề dùng `mp-link` (vùng chạm nhỏ hơn 48 px).
  - `js/i18n_dot2.js` **không có khoá "Tiếp tục"** cho thẻ đồng ý (dùng `delOk` "Đã hiểu" + `chatCancel` "Huỷ").
  - `server/.env.example` **chưa có 12 khoá Đợt 2** (báo cáo từ D2-1; D2-17 không đọc `.env*` nên chưa kiểm lại).
  - Chữ "Google" trong `privacy.html` chỉ nằm trong 3 cụm duyệt đích danh ở `tools/pages_manifest.json`
    `provenanceAcknowledged` (Opus thêm khi gộp; chủ dự án xác nhận): "tài khoản
    Google" ×5, "nút Google" ×3, "thư viện đăng nhập của Google" ×1.
- **Chưa chạy:** diễn tập khôi phục THẬT trên Docker với bản sao lưu thật (D2-15 mới kiểm script + lịch; `-TestMode` không
  gửi Telegram). (Ảnh Playwright bảng Tài khoản/nhãn kênh/"Theo bạn"/trang quản trị và `tests/pages` 36/36 đã chạy ở sóng D.)
- **Chưa có hệ tiền** trong game (GĐ3) nên vế "giết máy chủ giữa chừng không mất tiền" của cổng §0.11 chỉ kiểm được phần
  bạn bè/huy hiệu/liên kết/vị trí.
- **Việc của đợt sau:** kênh ở tiến trình riêng / chia thành phố nhiều máy (chỉ khi đỉnh thật > 1.500 người); bảng thực thể
  dùng chung + AOI trong worker; huy hiệu trên bảng tên (GĐ3); giới hạn kết nối theo IP cho `/play` (CGNAT 4G); UPS/đường điện.

## Đợt 3 — Nhiệm vụ: thử kín, số liệu và rollback (Sóng E)

Client thử bật bằng `?quest3=1`; mặc định đóng. Server giữ `QUEST3_ENABLED=false`, ghế xe2/Đồ Sơn và mùa đều tắt cho tới khi đủ kiểm chứng. Không có bước push/phát hành trong Sóng E. Client chỉ đề nghị `QUEST3` khi opt-in và chỉ dùng online sau `EVENT QUEST_CAPS`. Máy chủ cũ hoặc dịch vụ tạm nghỉ vẫn cho chơi tự do; solo không import `js/net/*` và không gọi API.

API mới được đăng ký từ `server/src/main.js`: `/v1/quest3/state`, `/catalog`, `/intent`, `/v1/jobs3`, `/accept`, `/finish`. Auth, tuổi và playtime đi qua authority của gateway. Bridge `quest3_world.js` lấy hiện diện từ STATE đã được chấp nhận, đứng trong 4 m ít nhất 1 giây, chặng sau thời điểm nhận việc và cùng corrEpoch; sửa vị trí huỷ chứng cứ. Chỉ talk/read/goto và tuyến Shipper/hướng dẫn viên có chứng cứ hiện tại. Ảnh/camera, quiz, nhịp nhạc, chế biến, ghế và các tín hiệu tutorial khác thiếu adapter thực thì từ chối; có đường bỏ qua, không phát thưởng giả. Không được bật thử rộng với giới hạn này.

Dashboard JSON: `GET /admin/api/quest3/metrics?day=YYYY-MM-DD` trên cổng admin, cần xác thực admin hiện hữu. Ngày theo Asia/Ho_Chi_Minh. Tiền là integer VND; `grossWages`, `sinks`, dòng nguồn/tiêu, nghề chọn đầu, hợp đồng và dấu là số gộp. Phần tutorial có scope `current_all_accounts`; bước/bỏ qua/kẹt là snapshot hiện tại. Kẹt nghĩa là chưa xong và 24 giờ không cập nhật. `enteredToday` và `completedIn20To30Minutes` trả null do schema không có timestamp đầu/cuối đáng tin. Không suy thời lượng từ updated_at. Không trả account/IP/tuyến cá nhân/ảnh/chat. economy_daily giữ 180 ngày, dọn mỗi 6 giờ; xoá tài khoản không xoá các số gộp đã ẩn danh.

Cân bằng: xuất dashboard theo ngày và so lương ròng/giờ cùng cấp; mục tiêu chênh ≤15%, cung tiền/người hoạt động tăng ≤5%/ngày. Không đủ mẫu hoặc chưa có bộ đếm người hoạt động thì ghi chưa đo, không kết luận đạt. Thay balance.json bằng version mới sau khi duyệt; không sửa định nghĩa đang được ghim trong hợp đồng, không giảm lương giữa phiên. Ghi nguồn/tiêu riêng, không lấy lương gộp thay lương ròng.

Rollback: tắt QUEST3_ENABLED rồi bỏ opt-in client; không xoá migration, bảng tiến độ, ledger hay localStorage cũ. Có thể tắt từng capability ghế/vùng/mùa; việc đang dở không được quy thành hoàn thành. Khi mở lại phải đồng bộ snapshot/revision, không nhận thưởng lạc quan phía client. Docker copy thêm các module thuần passport/mapbridge và content/dot3q; thay đổi này mới là cấu hình build, chưa build/deploy thật.

Kiểm an toàn nhanh: `node server/bots/quest3_probe.mjs` hoặc `runQuest3SafetyProbes()` từ scenarios.mjs. Probe dùng PGlite trong bộ nhớ, thực thi double claim/teleport/đổi giờ client/AFK/reconnect/ghế tắt. Đây không thay thế chạy 1.200 bot trên máy chủ thật hay phép đo CPU với 96 người gần. Kiểm UI hai GPU phải qua gpulock với lệnh trong .sh. Ngân sách render khi bật, đủ tám vòng nghề và tutorial 20–30 phút vẫn là cổng phải đóng trước phát hành.
