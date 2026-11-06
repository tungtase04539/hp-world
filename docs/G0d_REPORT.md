# G0d — furniture_buy

Ngày chạy: 2026-11-06. Gói hợp đồng bổ sung đúng một kind debit cho nội thất v2.
Base SHA: `70d9b0657cbf0dd3ca18e395553f2550314d98e4` (HEAD khi nhận việc; không dùng ref noibo).
Primer đã đọc trước mọi khảo sát mã. Môi trường Node v24.21.0; dùng phụ thuộc có sẵn, không cài gói hoặc tải mạng.
Bằng chứng: `/work/evidence/g0d/`; bảng tự kiểm: `self_review.md`.

## Phạm vi và diff chính xác

Bảng economy thêm đúng 6 dòng sau fleet_buy; quest3_store chỉ thay một dòng regex. Shared rules, solo wallet và mọi test cũ giữ nguyên.
CONTRACTS cập nhật hàng ledgerLimit, đoạn ledger và chèn mục G0d 7 dòng ngay trước G0bFFUFU, không nối cuối tệp.
Giới hạn áp dụng cho từng debit: mua số lượng là một debit qty × price và tổng phải vừa giới hạn. Tiền thuê/điện nước tiếp tục dùng v2_daily_cost của G10.

Lệnh: `git diff <base> -- content/v2/economy.json server/src/game/quest3_store.js`.

```diff
diff --git a/content/v2/economy.json b/content/v2/economy.json
index a1171bb..62e70ba 100644
--- a/content/v2/economy.json
+++ b/content/v2/economy.json
@@ -112,6 +112,12 @@
         "recordedPurchaseOnly": false,
         "once": false
       },
+      "furniture_buy": {
+        "direction": "debit",
+        "limit": 2000000,
+        "recordedPurchaseOnly": false,
+        "once": false
+      },
       "front_refund": {
         "direction": "credit",
         "limit": 50000000,
diff --git a/server/src/game/quest3_store.js b/server/src/game/quest3_store.js
index cea786a..3bd261d 100644
--- a/server/src/game/quest3_store.js
+++ b/server/src/game/quest3_store.js
@@ -41,7 +41,7 @@ export async function ledger(q, accountId, key, source, amount, jobId = 'none',
   assert(typeof source === 'string' && ID.test(source), 'bad_source');
   // The registry-bound singleton is the resolved decision, including config overrides.
   // Its push listeners exist throughout enabled registration and disappear at stop.
-  const v2Kind = v2bus.size() > 0 && /^(house_buy|front_buy|shop_upgrade|fleet_buy|front_refund)$/.test(source);
+  const v2Kind = v2bus.size() > 0 && /^(house_buy|front_buy|shop_upgrade|fleet_buy|furniture_buy|front_refund)$/.test(source);
   const policy = v2Kind ? (v2Economy ??= JSON.parse(fs.readFileSync(new URL('../../../content/v2/economy.json', import.meta.url), 'utf8'))).ledger.kinds[source] : null;
   const limit = policy ? ledgerLimit(v2Economy, source) : 1_500_000;
   assert(int(amount, policy?.direction === 'debit' ? -limit : -1_500_000, policy?.direction === 'credit' ? limit : 1_500_000) && amount !== 0, 'bad_amount');
```

## Hai test mới thất bại trên base

Chạy khi HEAD vẫn là base và runtime chưa sửa; `red_runtime_unchanged.diff` rỗng xác nhận điều đó.
Ba helper enableV2/funded/walletCall được chép nguyên văn, không import hoặc sửa test G0b.

`cd server && node --test --test-concurrency=1 test/v2_g0d_furniture_kind.test.js` → exit 1, 3 pass / 1 fail. Trích nguyên lỗi từ `new_server_base.txt`:

```text
✖ G0d enabled furniture_buy debits 2,000,000 once with strict replay and wallet bounds (6124.388684ms)
  RangeError: bad_amount
      at ledger (file:///work/repo/server/src/game/quest3_store.js:47:3)
```

`node --test tests/v2/g0d_furniture_kind.test.mjs` → exit 1, 1 pass / 3 fail. Trích nguyên lỗi từ `new_pure_base.txt`:

```text
✖ G0d ledgerLimit adds the 2,000,000 furniture debit limit and preserves existing limits (2.901231ms)
  + 1500000
  - 2000000
✖ G0d solo furniture debit accepts 2,000,000 and rejects 2,000,001 (5.364566ms)
  false !== true
✖ G0d solo furniture credit is rejected as wrong_direction (1.575559ms)
  + undefined
  - 'wrong_direction'
```

## Biên đã kiểm

Số tiền server có dấu; tham số debit/credit solo là số dương. Ví đủ tiền trừ khi ghi rõ.

| Chế độ | Số tiền / thao tác | Kết quả |
|---|---|---|
| Server tắt v2 | -1.500.000 | OK |
| Server tắt v2 | -1.500.001 | bad_amount |
| Server tắt v2 | -2.000.000 | bad_amount |
| Server bật v2 | -2.000.000 | OK; 5.000.000 → 3.000.000 |
| Server bật v2 | -2.000.001 | bad_amount |
| Server bật v2 | +1.500.001 | bad_amount |
| Server bật v2 | +1 | OK; credit legacy |
| Server bật v2 | Replay cùng key và -2.000.000 | already:true; đúng 1 hàng ledger |
| Server bật v2 | Cùng key, -1.999.999 | idempotency_conflict |
| Server bật v2, ví 1.999.999 | -2.000.000 | insufficient_funds; 0 hàng theo key |
| Server sau stop, policy đã cache | -1.500.001 | bad_amount |
| Server bật v2, từng ví mới | house_buy/front_buy/shop_upgrade/fleet_buy: -50.000.000 | OK từng kind |
| Server bật v2 | front_refund: -1 | refund_mismatch |
| Solo | debit 2.000.000 | OK; còn 3.000.000 |
| Solo | debit 2.000.001 | over_limit |
| Solo | credit 1 | wrong_direction |

ledgerLimit giữ house_buy = 50.000.000 và some_kind = 1.500.000; schema economy hợp lệ.

## Nghiệm thu và đối chiếu

`cd server && node --test --test-concurrency=1 test/v2_g0d_furniture_kind.test.js test/v2_g0b_hooks.test.js` → **11/11 pass**, không skip (`acceptance1_final.txt`, exit 0).

| Lượt | Tổng | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| v2 base | 564 | 540 | 18 | 6 |
| v2 final | 568 | 544 | 18 | 6 |
| Server base | 1515 | 1498 | 1 | 16 |
| Server final | 1519 | 1502 | 1 | 16 |

V2 chạy đúng `node --test tests/v2/*.test.mjs` ở hai cây. Cả hai exit 1; đối chiếu từng tên và lần xuất hiện: **0 lỗi mới, 0 tên mất, 0 kết quả cũ đổi, thêm 4 test G0d đạt**. `v2_comparison.json/.md` lưu đủ tên, dòng log và kết quả.
Các lỗi v2 kế thừa dưới đây có cùng tên trên base/final. Các lỗi nạp module thiếu package three; ngoại lệ G3c là portrait-controls corner-1 bị cắt, hai migration220 là danh sách bảng cũ không gồm 5 bảng passive/service/till đã có trên base.

- `tests/v2/g16a_catalog.test.mjs`
- `tests/v2/g16b_content.test.mjs`
- `tests/v2/g1_clock.test.mjs`
- `tests/v2/g3a_props.test.mjs`
- `tests/v2/g3b_mount.test.mjs`
- `tests/v2/g3b_props.test.mjs`
- `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`
- `tests/v2/g3d_mount.test.mjs`
- `tests/v2/g3e_mount.test.mjs`
- `G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root`
- `tests/v2/g5b_geometry.test.mjs`
- `tests/v2/g5b_integration.test.mjs`
- `tests/v2/g5b_trailer.test.mjs`
- `tests/v2/g5f_geometry.test.mjs`
- `tests/v2/g5f_isolation.test.mjs`
- `tests/v2/g5f_resources.test.mjs`
- `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`
- `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS`

Sáu skip kế thừa, không tính là kiểm thử đạt:

- `G3a source SHA256 and every retained JSON pointer agree with immutable supplied slices` — ENV G3a source packet: missing G3A_DESIGN_INPUT — point G3A_DESIGN_INPUT at the supplied design directory (owner G3a/I1; HP_TEST_STRICT=1 runs it anyway)
- `G3a two generations are byte identical, check mode writes neither generated file` — ENV G3a source packet: missing G3A_DESIGN_INPUT — point G3A_DESIGN_INPUT at the supplied design directory (owner G3a/I1; HP_TEST_STRICT=1 runs it anyway)
- `G3a no base-existing executable changed, boot import graph and flag decision remain dispatch bytes` — ENV G3a dispatch snapshot: missing g3-base — tag the reviewed dispatch baseline before running isolation proof (owner G3a/I1; HP_TEST_STRICT=1 runs it anyway)
- `G5a regression: generator --check verifies the actual generated owner G5 table without writing` — inputs absent (set HPW_G5A_ATTACH)
- `G5a table owns exactly four jobs, all 23 patched stops and 120 source door frames` — inputs absent (set HPW_G5A_ATTACH)
- `G5a provenance verifies every attachment hash, map blob, four layout parses, defaults and D5 extraction` — inputs absent (set HPW_G5A_ATTACH)

Server chạy đúng `cd server && npm test` (script concurrency=1): base tại worktree `/work/base`, phụ thuộc liên kết tới thư mục cài sẵn chỉ đọc; base bắt đầu trước final. Log: `server_base.txt`, `server_final.txt`.
Lượt launcher nền đầu dừng khi chưa có summary/exit marker; giữ nguyên phần log tại `server_base_attempt1.txt`. Lượt dùng để so sánh được chạy lại trong phiên async được giữ sống. Chỉ dùng một lệnh chờ: `timeout 1500 bash -c 'while [ ! -f /work/evidence/g0d/server_base.exit ] || [ ! -f /work/evidence/g0d/server_final.exit ]; do sleep 30; done'`.

Server đối chiếu từng tên: **0 lỗi mới, 1 lỗi kế thừa, 16 skip kế thừa; thêm 4 test, mất 0 tên, đổi 0 kết quả** (`server_comparison.json/.md`).

Lỗi mới:

Không có.

Lỗi kế thừa:

- `/probe answers PING, closes on anything else, enforces the per-socket limits`

Skip kế thừa:

- `boot + endpoints + PING/PONG (uws)` — # SKIP
- `transport (uws): send/backpressure/cork/close contract` — # SKIP
- D14b: kiểm cấu hình máy chủ từ biến môi trường và init; tên nguyên văn tại `server_comparison.json`, `server_final.txt:289` — # Docker Compose unavailable
- `J2F [pg]: a ban committed while the final account lock waits must be observed` — # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- `D3 ACL script restricts only a disposable synthetic file to its current owner` — # SKIP
- `ops scripts parse in Windows PowerShell 5.1` — # SKIP
- `[pg] boot with DB_URL: migrations, /healthz, PING/PONG` — # TEST_DB_URL not set (run npm run test:pg)
- `PG17 enforces preview READ ONLY, preserves ledger and rejects an actual write` — # SKIP
- `D14 game schema RLS, least privileges, future tables and runtime migrations` — # SKIP
- Xác thực chống bot: chấp nhận/từ chối qua HTTPS thật; tên nguyên văn tại `server_comparison.json`, `server_final.txt:1758` — # SKIP
- `/healthz reports the real worker count; NET_WORKERS=2 with TRANSPORT=ws stays single-thread` — # uWebSockets.js is not available on this machine
- `players on worker threads see each other, hear each other and an honest walk is never corrected` — # uWebSockets.js is not available on this machine
- `takeover still closes the old socket with 4002; RESUME keeps the netId across workers` — # uWebSockets.js is not available on this machine
- `HTTP is proxied to the main thread: JSON body routes work, a body over the limit is 413` — # uWebSockets.js is not available on this machine
- `upgrade guards still run globally: foreign Origin → 403, unknown WS path → 404` — # uWebSockets.js is not available on this machine
- `a dead worker closes its own sockets 1011, the other keeps playing, a replacement is added` — # uWebSockets.js is not available on this machine

`node tools/ci_brand_grep.mjs`: toàn repo giữ nguyên lỗi có sẵn `js/gfx/profile.js:4`; log base/final giống byte (`brand_logs_identical.exit` = 0). Kiểm phần thêm của mọi tệp thay đổi và toàn source JS/MJS bằng hàm cùng công cụ: **0 hit** (`brand_changed.json/.txt`).
`scope_checks.json` xác nhận JSON chỉ thêm row, server chỉ thêm token regex, helper chép đúng và mục hợp đồng đặt đúng chỗ. `git diff --check` sạch. Không kiểm trình duyệt/GPU: gói chỉ thay hợp đồng ledger.

Lệnh chờ duy nhất hết hạn sau 1.500 giây (wait_suites.exit = 124); hai suite tiếp tục trong các phiên async đang có. Không chạy thêm vòng shell sleep/poll hoặc đổi lệnh test; tổng kết hoàn chỉnh bên trên là căn cứ đối chiếu.

## Danh sách thay đổi so với base

`git diff --name-status <base>`:

```text
M	KNOWLEDGE.md
M	content/v2/economy.json
A	docs/G0d_REPORT.md
M	docs/v2/CONTRACTS.md
M	server/src/game/quest3_store.js
A	server/test/v2_g0d_furniture_kind.test.js
A	tests/v2/g0d_furniture_kind.test.mjs
```

Chỉ 7 tệp cho phép. Hai commit riêng theo đề, mỗi commit có trailer đồng tác giả; không push/deploy.

STATUS: GO
