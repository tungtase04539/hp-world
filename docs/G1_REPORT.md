# G1 — Một đồng hồ Giờ phố dùng chung (2026-11-05)

Base trong hộp: `20e3d631cee2d21d0670f98ee454399ea373c4a6` (root duy nhất). Không push, không triển khai; v2 vẫn mặc định tắt. Chạy một mình, không tác tử con, không cài phụ thuộc.

## Hợp đồng và cờ

Đã đọc primer trước mọi lệnh khác, đầu vào `G1-in/README.txt`, GDD §15/19, D1 §17, các quyết định chủ dự án và hợp đồng G0b. Tất cả REQUIRES có mặt. Bảng chứng cứ `/work/evidence/g1/contracts_used.txt` ghi từng symbol và file:line tại Step 0 trên base; các vị trí hợp đồng G0b dưới đây theo bản base đó, còn vị trí helper G1 theo nhánh cuối.

- `js/shared/v2/clock.js:2,3,9,10,17`: `GAME_DAY_S`, `V2_CLOCK_EPOCH_MS`, `gameHourFloat`, `gameTime`, `realMsUntilGameHour`; không sao chép công thức hay hằng độ dài ngày.
- `docs/v2/CONTRACTS.md:17,434`: API đồng hồ và Hooks (G0b).
- Client: `js/main.js:903` dùng đúng `params.get('v2') === '1'`. Không có accessor phù hợp đã static-import và không có build constant ở boot. `gameClockRequested` trong `js/game_time.js:22` triển khai đúng luật query đó và được so với `isV2Enabled({search})` cho cả query trùng khoá/chữ hoa/giá trị khác. Default import vẫn an toàn trong Node.
- Server: `server/src/game/v2/registry.js:7` thoát khi tắt, trước `provide('v2bus')` ở dòng 13; không xuất accessor quyết định riêng. Vì feature đăng ký cuối (`server/src/main.js:122`), worldclock và API kiểm `app.has('v2bus')` lúc gọi, không lúc register và không đọc env.
- `js/phone/settings4.js:22` có hook F1b `applyStoredCamera`; G1 giữ hook này. `content/v2/economy.json:52` là nguồn kiểm phần trăm tiền ca đêm, không thêm fetch khi boot.

## Thực hiện

Giờ bầu trời, `activityHour`, thời tiết và server life/life2/quest cùng lấy clock contract. Mẫu server NaN được bỏ qua ở cả lúc bật đồng hồ và từng frame. `clockNow` ưu tiên provider server đã hữu hạn, rồi mới dùng giờ máy. `setMode` không thể thoát pho.

`?time=` và `__hp.setTime` giữ vị trí xem thử và tiến theo `dt / GAME_DAY_S`; `timefreeze=1` giữ nguyên. Giờ hoạt động vẫn lấy instant thực được truyền vào. Tất cả lighting, solar model, giao thức WELCOME/WORLD, DAY_LENGTH cũ và lựa chọn lưu `hp3d.timeMode.v1` được giữ.

Cài đặt có hàng div chỉ đọc, sprite clock, font dữ liệu, câu giải thích VI/EN, nút mở rộng có aria-expanded, cập nhật 1 giây và dọn timer. Theme đổi chữ sang giờ phố; chọn giờ cũ biến mất chỉ trên pho. Hunk đồ hoạ PC đúng hai dòng thay thế, trong commit riêng; gateway đúng một dòng thay thế, trong commit riêng.

## Test mới trượt trên base

Client (bản test cuối được chép tạm vào base rồi xoá):

```text
SyntaxError: The requested module '../../js/game_time.js' does not provide an export named 'PHO_MODE'
```

Server (cả hai ca; luôn stop app/client trong finally):

```text
✖ G1 default server preserves VN activities and quest context
  TypeError: wc.phoActive is not a function
✖ G1 enabled server uses city hours for night stamps and morning exercise
  TypeError: wc.phoActive is not a function
```

Nhật ký: `g1_clock_base.txt`, `g1_worldclock_base.txt` trong evidence. Test không đọc attachment và không gọi mạng ngoài.

## Gate N

Test mới: client 10/10 (`step3_graphics.txt`), server 2/2 (`step2_gateway.txt`). Có kiểm 12 instant, online/solo/server weather, real-minute holds, lịch mùa, fogNine, NaN, seek/freeze, countdown, copy D1, lifecycle Cài đặt và nhánh đồ hoạ.

Server pinned + G0b: 41/41 (`gate_n_server.txt`). Client pinned lượt cuối: 229 test, 225 pass, 1 fail kế thừa, 3 skip (`gate_n_client.txt`); lỗi duy nhất là test G0 `shared modules stay pure, frozen exports and no live imports` đọc thư mục story như tệp, `EISDIR`. `gate_n_contracts_base.txt` chứng minh base trượt cùng assertion/file:line; không sửa test/hợp đồng của G0. Waterbfs 5/5 và brand grep khớp byte với base. `gate_n.json` ghi pass:true theo ngoại lệ lỗi kế thừa của đề bài; không đổi lỗi thành pass hay bỏ assertion. Mọi Node gate đã xong trước lúc chạy shooter.

Trích output gốc của Gate N (lỗi client duy nhất là EISDIR đã chứng minh trên base):

```text
# step3_graphics.txt
ℹ tests 10
ℹ pass 10
ℹ fail 0
ℹ skipped 0

# step2_gateway.txt
ℹ tests 2
ℹ pass 2
ℹ fail 0
ℹ skipped 0

# gate_n_client.txt
ℹ tests 229
ℹ pass 225
ℹ fail 1
ℹ skipped 3

# gate_n_server.txt
ℹ tests 41
ℹ pass 41
ℹ fail 0
ℹ skipped 0

```

## Copy D1

Các biên buổi sau là **Claude proposal**, không phải một quyết định mới của chủ dự án:

| Giờ phố | VI | EN |
|---|---|---|
| [06,11) | Buổi sáng | Morning |
| [11,13) | Buổi trưa | Midday |
| [13,18) | Buổi chiều | Afternoon |
| [18,22) | Buổi tối | Evening |
| [22,06) | Ca đêm (+15 % tiền ca) | Night shift (+15 % shift pay) |

Giá trị `hh:mm` lấy từ `gameTime`; ban ngày nối `trời tối sau N phút thật` / `dark in N real min`, còn lại nối `trời sáng sau N phút thật` / `light in N real min`. N là ceil thời gian thực đến 18 hoặc 06, tối thiểu 1. Solo thêm `· theo giờ máy` / `· device clock`.

VI nguyên văn D1 §17: “1 ngày ở phố dài khoảng 2 giờ thật: trời sáng 06:00–18:00, trời tối 18:00–06:00, mỗi nửa khoảng 1 giờ thật. Mọi người chơi trực tuyến cùng một giờ phố. Mỗi ngày thật giờ phố lệch dần, nên chơi cùng một giờ vẫn gặp đủ sáng, trưa, tối.”

EN: “A city day lasts about 2 real hours: light 06:00–18:00, dark 18:00–06:00, about 1 real hour each. Everyone online shares the same city time. It drifts a little every real day, so playing at the same hour still brings morning, noon and night.”

Test đối chiếu 15 với round(nightBonus × 100), và đối chiếu cả VI/EN, solo/online tại 07:10, 12:00, 14:05, 19:30, 23:15.

| hh:mm | VI trực tuyến | EN online |
|---|---|---|
| 07:10 | Buổi sáng · trời tối sau 54 phút thật | Morning · dark in 54 real min |
| 12:00 | Buổi trưa · trời tối sau 30 phút thật | Midday · dark in 30 real min |
| 14:05 | Buổi chiều · trời tối sau 20 phút thật | Afternoon · dark in 20 real min |
| 19:30 | Buổi tối · trời sáng sau 53 phút thật | Evening · light in 53 real min |
| 23:15 | Ca đêm (+15 % tiền ca) · trời sáng sau 34 phút thật | Night shift (+15 % shift pay) · light in 34 real min |


## Bầu trời

Mô hình không sửa: bình minh **5.864571763722044 h**, hoàng hôn **17.63542823627796 h**, ánh sáng trên chân trời **58.649927215686596 phút thật**. Đổi đơn vị: `(sunset − sunrise) × GAME_DAY_S / 24 / 60`. Hai nghiệm nằm trong biên nghiệm thu lỏng; ngày/đêm theo clock contract vẫn bằng nhau, không nén đêm. H1 đánh giá hình ảnh trên GPU thật.

## Shooter và suite

Một Chromium, ba page/context tuần tự, 640×360, quality lite, qaTier=1, service worker bị chặn. Không có suite chạy cùng shooter. `shooter.txt` và `shots/summary.json` là bằng chứng thô. Chromium: `156.0.8078.73`.

| Lượt | Đạt | Tier | GPU | Requests | pageerror / console error | PNG |
|---|---|---|---|---|---|---|
| L1 | True | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | 575 | 0 / 0 | L1-legacy.png |
| L2 | True | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | 613 | 0 / 0 | L2-settings.png, L2-street.png |
| L3 | True | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | 590 | 0 / 0 | L3-frozen.png |

Mọi URL request được ghi (không cắt bớt) trong `shots/L1-requests.txt`, `shots/L2-requests.txt`, `shots/L3-requests.txt`, đồng thời nằm trong từng `loads[].requests` của summary. Các file PNG nằm tại `/work/evidence/g1/shots/`.

**L1** — tất cả check và số đo:

- `solo entered`: PASS — `{"entry":"startBtn","network":{"configured":false}}`
- `tier override`: PASS — `{"tier":1,"gpu":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"}`
- `legacy default mode`: PASS — `{"mode":"vietnam"}`
- `legacy settings`: PASS — `{"oldGroup":true,"oldSelect":true,"phoRow":false}`
- `no v2 fetches`: PASS — `{"requests":[]}`
- `png L1-legacy.png`: PASS — `{"width":640,"height":360,"mean":53.627972565100684,"std":35.395598791841195,"colors":570}`
- `local JS and GLB`: PASS — `{"badAssets":0,"assetUrls":2,"assetFailures":0}`
- `no new JS or console errors`: PASS — `{"pageerrors":0,"consoleErrors":0,"newPageErrors":[],"newConsoleErrors":[]}`

**L2** — tất cả check và số đo:

- `solo entered`: PASS — `{"entry":"startBtn","network":{"configured":false}}`
- `tier override`: PASS — `{"tier":1,"gpu":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"}`
- `pho mode`: PASS — `{"mode":"pho"}`
- `clock requested`: PASS
- `sky hour`: PASS — `{"client":1.9181134494773522,"formula":1.9198561672473868,"difference":0.001742717770034652}`
- `weather hour`: PASS — `{"hour":1.9181104385344079,"formula":1.9198896167247388,"difference":0.00177917819033091}`
- `pho settings`: PASS — `{"tag":"DIV","title":"Giờ phố","value":"01:55","expectedValue":"01:55","minuteDifference":0,"line2":"Ca đêm (+15 % tiền ca) · trời sáng sau 21 phút thật · theo giờ máy","expectedLine2":"Ca đêm (+15 % tiền ca) · trời sáng sau 21 phút thật · theo giờ máy","theme":true,"oldSelect":false,"graphicsLabelHidden":true,"graphicsNoteHidden":true}`
- `info expander`: PASS — `{"expanded":true,"collapsed":true}`
- `png L2-settings.png`: PASS — `{"width":640,"height":360,"mean":45.36721235675955,"std":26.767340795550947,"colors":545}`
- `setTime immediate`: PASS — `{"hours":20.000000000000004,"at":134753.5}`
- `setTime advances within rate bound`: PASS — `{"hours":20.00033449477352,"delta":0.0003344947735151038,"elapsedS":10.015,"upper":20.034499651567945,"ratio":0.009985022466179355}`
- `png L2-street.png`: PASS — `{"width":640,"height":360,"mean":52.311020260398664,"std":27.228735759422726,"colors":673}`
- `local JS and GLB`: PASS — `{"badAssets":0,"assetUrls":2,"assetFailures":0}`
- `no new JS or console errors`: PASS — `{"pageerrors":0,"consoleErrors":0,"newPageErrors":[],"newConsoleErrors":[]}`

**L3** — tất cả check và số đo:

- `solo entered`: PASS — `{"entry":"startBtn","network":{"configured":false}}`
- `tier override`: PASS — `{"tier":1,"gpu":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"}`
- `frozen night`: PASS — `{"first":{"hours":20.499999999999996,"night":1,"mode":"pho","at":100904},"last":{"hours":20.499999999999996,"night":1,"at":105913},"targetError":3.552713678800501e-15,"targetTolerance":1e-12,"elapsedS":5.009}`
- `png L3-frozen.png`: PASS — `{"width":640,"height":360,"mean":56.084468867154996,"std":25.31526796868897,"colors":670}`
- `local JS and GLB`: PASS — `{"badAssets":0,"assetUrls":2,"assetFailures":0}`
- `no new JS or console errors`: PASS — `{"pageerrors":0,"consoleErrors":0,"newPageErrors":[],"newConsoleErrors":[]}`

L2 kiểm rate bằng cận trên theo wall time, không đòi bằng tốc độ thật vì main clamp dt. Ratio chỉ kiểm semantics seek; không phải số đo hiệu năng GPU/CPU.

| Suite | Base test/pass/fail/skip/TODO | Cuối test/pass/fail/skip/TODO | Lỗi mới | Lỗi kế thừa |
|---|---|---|---|---|
| Client | 2098/1993/4/100/1 | 2108/2004/3/100/1 | 0 | 3 |
| Server | 1449/1431/2/16/0 | 1451/1433/2/16/0 | 0 | 2 |

Client — lỗi cuối trùng base:

- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- shared modules stay pure, frozen exports and no live imports

Client — khác trạng thái:

```json
[
  {
    "name": "A14: no remaining old icon folder or sprite references outside documentation history",
    "base": {
      "fail": 1
    },
    "final": {
      "pass": 1
    }
  }
]
```

Server — lỗi cuối trùng base:

- /probe answers PING, closes on anything else, enforces the per-socket limits
- speed: < 1 ms per message (p99), deterministic

So sánh theo từng tên/occurrence bằng `compare_suites.py`, có cả pass/fail/skip/TODO; kết quả đầy đủ: `client_comparison.json`, `server_comparison.json`. Log gốc: `tests_base.txt`, `tests_final.txt`, `server_base.txt`, `server_final.txt`. Cả hai whole suite cuối chạy tuần tự sau shooter.

`client_failure_signatures.json` đối chiếu assertion và stack, chỉ bỏ đường dẫn cây/thời lượng: cả ba lỗi trùng hoàn toàn. `server_failure_signatures.json` chứng minh `/probe` cùng lỗi `1 !== 0` ở `ops_netprobe.test.js:62`; speed cùng assertion p99 < 1 ms ở `safety_filter.test.js:42`, quan sát base **1.332 ms**, cuối **1.167 ms**. Hai test gốc giữ nguyên byte; số đo khác nhau được ghi rõ, không dùng chúng để suy hiệu năng game. Cả hai suite cuối có **0 test thiếu và 0 cancelled**.

A14 base-only: symlink `assets_lite` theo lệnh tạo worktree không bị ignore như thư mục thật; scanner đọc nó và ném EISDIR. Nhánh cuối dùng thư mục thật nên test đó pass. Ba lỗi client còn lại và TODO A16a là vấn đề ngoài G1; assertion và fixture giữ nguyên. Các lần launcher đầu chưa hoàn tất được giữ riêng, không dùng làm số đo baseline. Wrapper đợi chung hết 20 phút (`base_wait.exit=124`) khi server vẫn tiến triển; tiếp tục đợi chính tiến trình suite, không huỷ test.

Đã xem cả bốn PNG: Cài đặt cũ, Cài đặt Giờ phố, phố lúc seek 20:00 và phố frozen 20:30; không có ảnh trắng. Lượt shooter đầu bị ngắt cùng lỗi model API, giữ shots_attempt1/. Lượt thứ hai giữ shots_attempt2/: L1/L2 đạt, L3 đứng yên đúng 20.499999999999996 (sai số modulo của parseTimeParam cũ), night=1; assertion đòi số 20.5 tuyệt đối đã trượt. Bộ chụp cuối công khai targetTolerance=1e-12, in targetError và vẫn đòi last.hours === first.hours sau ít nhất 5 giây. Parser và getter hours giữ nguyên byte; đây là dung sai số thực của probe, không phải thay đổi gameplay.

## Phạm vi / Provides

`git diff --stat $ROOT` (root nêu đầu báo cáo):

```text
 KNOWLEDGE.md                      |  12 ++
 docs/G1_REPORT.md                 | 267 ++++++++++++++++++++++++++++++++++
 js/daynight.js                    |  32 ++++-
 js/game_time.js                   |  34 +++++
 js/graphics_settings.js           |   4 +-
 js/life.js                        |   5 +
 js/phone/settings4.js             |  31 +++-
 js/weather.js                     |  12 +-
 server/src/api/life.js            |   3 +-
 server/src/api/life2.js           |   7 +-
 server/src/game/gateway.js        |   2 +-
 server/src/game/worldclock.js     |   7 +
 server/test/g1_worldclock.test.js |  74 ++++++++++
 tests/v2/g1_clock.test.mjs        | 296 ++++++++++++++++++++++++++++++++++++++
 tools/qa/g1_clock_shots.mjs       | 163 +++++++++++++++++++++
 15 files changed, 930 insertions(+), 19 deletions(-)
```

`git grep -nE` từng Provides regex (đã được test gọi/kiểm):

```text
js/game_time.js:20:export const PHO_MODE = 'pho';
js/game_time.js:22:export function gameClockRequested(search = globalThis.location?.search ?? '') {
js/game_time.js:26:export function loadGameClock(search) {
js/game_time.js:33:export function loadedGameClock() { return gameClock; }
js/game_time.js:36:export function phoClockCopy(nowMs, clock, { lang = 'vi', solo = false } = {}) {
js/daynight.js:515:  function useGameClock(clock) {
js/daynight.js:526:  if (readyClock) useGameClock(readyClock);
js/daynight.js:668:  if (!readyClock && gameClockRequested()) loadGameClock().then(clock => clock && api.useGameClock(clock));
js/daynight.js:541:    clockNow() { const ms = wallNow(); return Number.isFinite(ms) ? ms : Date.now(); },
js/daynight.js:540:    get gameClock() { return gameClock; },
js/weather.js:45:  if (timeMode === 'pho' && (!gameClock || !['gameHourFloat','gameTime','realMsUntilGameHour'].every(key=>typeof gameClock[key]==='function') || !Number.isFinite(gameClock.GAME_DAY_S) || gameClock.GAME_DAY_S<=0)) throw new RangeError('Invalid weather clock');
js/weather.js:47:  function hourAt(ms) { return timeMode === 'pho' ? gameClock.gameHourFloat(ms) : timeMode === 'vietnam' ? vnHour(ms) : dayTAt(ms,dayEpoch,dayLength)*24; }
js/weather.js:61:        fogNine:timeMode==='pho'?start+gameClock.realMsUntilGameHour(start,9):start+((9-hourAt(start)+24)%24)/24*(timeMode==='vietnam'?86400:dayLength)*1000, bridge:prev!==i&&!LINKS[prev].includes(i), extended:!!last&&last.i===i };
server/src/game/worldclock.js:29:    phoActive: phoActive,
server/src/game/worldclock.js:31:    activityHour: (now = app.nowMs()) => phoActive() ? gameHour(now) : vnHour(now),
server/src/game/worldclock.js:30:    gameHour: gameHour,
server/src/game/worldclock.js:31:    activityHour: (now = app.nowMs()) => phoActive() ? gameHour(now) : vnHour(now),
server/src/game/worldclock.js:31:    activityHour: (now = app.nowMs()) => phoActive() ? gameHour(now) : vnHour(now),
```

Gateway: đúng 1 dòng thêm/1 dòng xoá; graphics_settings: đúng 2 dòng thêm/2 dòng xoá, mỗi hunk trong commit riêng. `scope.json` kiểm allowlist, export game_time cũ byte-identical và KNOWLEDGE append-only. Không có static import v2 mới trong client; shooter L1 chứng minh không fetch v2.

Diff grep literal độ dài ngày cấm: rỗng. `water_base.txt` = `water_final.txt` (5/5); `brand_base.txt` = `brand_final.txt`, 0 hit mới; `signs_base.jsonl` = `signs_final.jsonl`, 0 chuỗi mới. signLikeLiterals/signCallLiterals cho game_time và mọi giá trị phoClockCopy đều `[]`.

## Giữ nguyên có chủ ý và I1

- `js/net/net.js`: serverDayT QA vẫn hiển thị fast clock trong pho.
- `js/weatherfx.js`: tự nhận timeMode mới qua weatherScheduleOptions; `now()` solo pho vẫn dùng anchor + performance.now, có thể chậm sau device sleep. I1 cần coi pho như vietnam ở đó.
- `js/main.js`, `js/shared/clock.js`, `js/skymodel.js`: không thay. Công thức v2 chỉ ở clock contract.
- Copy cũ tại `js/guide.js:44,54–55`, `js/coach/catalog.js:47`, `js/ui/story3.js:256,324`: I1 đổi chữ còn nói giờ Việt Nam/giờ tăng tốc.
- `js/ui/story3.js:47–51`: I1 bỏ saveTimeMode('fast') khi pho để story jump không ghi đè lựa chọn cũ, theo GDD 19.3.
- `js/phone/apps.js`: settingsApp chết giữ nguyên. I1/G14 đổi glyph clock thành d1-gio-pho sau khi glyph được nạp.
- Base life2 server dùng fast cho giờ/thời tiết, client online dùng VN. G1 chỉ thống nhất khi bật cờ; không sửa lệch base lúc tắt.

`tools/diag.mjs`/`tools/tour.mjs` not run in the box (host runs them at merge; H1 checks sunrise/sunset visuals on the real GPU).

## Tự phê bình và còn mở

Lần chạy suite base đầu thiếu shell giữ chờ, nên tiến trình nền bị dọn khi launcher thoát. Đã giữ log incomplete và khởi chạy lại cả hai dưới một shell wait trước mốc 15 phút. Fixture mount trong test G1 sao chép mẫu đã ghim nên cần cập nhật khi UI chủ sở hữu thay cấu trúc. Bộ chụp kiểm chức năng trên SwiftShader, không thay đánh giá hình ảnh GPU thật. Ba lỗi client cuối E10/E15/G0, TODO A16a và các follow-up I1 đã nêu vẫn mở; không sửa thuộc phạm vi của chủ sở hữu khác. Cờ vẫn mặc định tắt và release vẫn HOLD. Chưa có kiểm online bằng hai trình duyệt thật; HTTP authority và fake-app/injected-clock tests cung cấp bằng chứng đồng bộ trong phạm vi G1.

STATUS: GO
