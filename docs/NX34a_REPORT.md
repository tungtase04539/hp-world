# NX34a — vòng đời phiên tạm và quyền sở hữu

`createSession()` có `dispose()` đồng bộ, gọi nhiều lần an toàn. Hàm chỉ giải
phóng tài nguyên và RAM của instance; giữ nguyên từng byte của kho phiên,
mốc yêu cầu xóa và identity dùng chung. Các cổng I1 giữ lease theo net, phạm vi
HTTP/kho và tài khoản. Shop4 chỉ tạo phiên khi thực sự cần HTTP dự phòng.

- Nhánh: `mac/NX34a`.
- BASE_SHA lúc bắt đầu: `60351fe1b63ffe550d243cd8e40ca925f8bc1599`.
- Đối chiếu hành vi bằng chính mã nguồn trong checkout; không dùng số dòng
  hay trạng thái nhánh trong mô tả thay cho kiểm tra thực tế.
- Máy: Apple Silicon macOS, Node v24.22.2; kiểm thử dùng tài khoản và provider
  tự tạo trong RAM, không gọi dịch vụ xác thực thật.
- EVIDENCE_DIR: `/Users/macstudio/hp-world-work/jobs-out/NX34a/nx34a/`.
- SELECTOR: `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.
- Đã đọc `CLAUDE.md`, phần kiểm thử, phiên nhiều tab, stale-store, I1 và
  `KNOWLEDGE.md` §8e. KNOWLEDGE.md giữ nguyên; ghi chú bổ sung ở cuối báo cáo.

## Quyền sở hữu và refcount

| Tài nguyên | Chủ sở hữu | Chia sẻ / giải phóng |
| --- | --- | --- |
| Storage callback của session | Từng instance | Callback có tên, gỡ đúng target; không gỡ callback của instance khác |
| Fetch controller, deadline, retry và wait | Từng session | Generation đóng vĩnh viễn; hủy controller/timer của mình, đánh thức wait và tiêu thụ kết quả/lỗi muộn |
| Web Lock `hp3d-refresh` | Trình duyệt | Chỉ hủy yêu cầu chờ của mình; callback kiểm generation trước khi refresh; giữ nguyên tên và cơ chế khóa dùng chung |
| Kho phiên, device và deletion marker | Kho dùng chung | Dispose không ghi/xóa; forget sau dispose không có tác dụng |
| Identity SDK/client | Module identity dùng chung | Chỉ mượn; không gọi signOut/logout, không hủy hoặc sửa client dùng chung |
| Session do I1 tạo | Entry `{session, refs, scope, owner, members}` trong cache theo net/phạm vi | Mỗi port một lease; các phạm vi xen kẽ vẫn chia sẻ đúng entry; refs về 0 mới dispose session và xóa đúng entry |
| `options.session` / `net.session` | Caller / host | Port chỉ mượn; dispose, abort và đổi account không dispose phiên mượn |
| Controller và listener abort của port | Từng port | Dispose/abort/account change trả lease đúng một lần; lỗi request hoặc abort một request không phá session của port khác |
| Core Shop4 HTTP dự phòng | Core, giữ refs theo handle | Session tạo lười ở request đầu; handle cuối hủy HTTP, deadline và dispose phiên sở hữu |
| Request Shop4 của từng handle | Handle gọi | Hủy đúng request/wait của handle, giữ port/core/session còn chủ khác |
| Ready I1 ports, `params.api`, `net.shop4` | I1 / caller / host | Không tạo thêm session, storage listener hay auth request khi initialize; yêu cầu shop được ủy quyền vẫn chạy |
| Adapter solo / NX27 geometry | Registry / chủ lease geometry | Shop4 chỉ trả lease của mình; không dispose adapter hay provider mượn |

Phạm vi I1 dùng HTTP URL được chuẩn hóa và **khóa `origin` đúng như
createSession dùng để truy cập kho**. Không dựa vào identity của object config
và không tạo kho auth khác. Khi quan sát host/account/config đã thay đổi, cổng
hoặc core cũ được dừng; release cũ chỉ tác động entry/core mà nó đã nhận.

## Kết quả muộn và guard

| Điểm chờ / đường ghi | Bằng chứng hành vi |
| --- | --- |
| Fetch và JSON của toàn bộ 18 phương thức async công khai | Ma trận 18 × 2 × 3: success, 401, rejection; dispose phải settle trước khi provider được giải quyết |
| Refresh / ensureAccess / accessToken đang chờ | Kết quả disposed; accessToken là null; deadline/controller được dọn; instance khác vẫn có account/access |
| Refresh thành công muộn | Không save/keepAccess/adopt hay công bố account/access; kho và deletion marker giữ nguyên byte |
| Refresh 401 hoặc lỗi muộn | Không save(null), không retry, không xóa token mới của chủ khác |
| Guest/recover/identity exchange/login, age và yêu cầu xóa | Guard sau await và trước commit; không ghi account, token hay deletion marker sau dispose |
| Authenticated commands và join retry | Không bỏ access hoặc gửi retry sau dispose; listener của caller được tháo, controller của caller không bị abort |
| Chờ Web Lock, callback được cấp muộn hoặc provider từ chối muộn | Settle khi lock vẫn treo; callback muộn không gửi auth; fallback không chạy lại; lock của sibling không bị hủy |
| Retry delay 800 ms | Timer bị hủy đồng bộ; không có refresh tiếp theo sau thời hạn |
| Identity import, SDK/client và getSession | Fixture giữ provider chưa hoàn tất, kiểm bounded wait rồi mới giải quyết hoặc reject muộn; identity dùng chung không bị sửa/đăng xuất |
| Identity recovery sau refresh_race | Phản hồi exchange muộn không ghi token/account |
| Getter và forget sau dispose, storage bị chặn | Không đọc kho/adopt/ghi; false, false, null, chuỗi rỗng theo hợp đồng |
| Shop4 initialize/table JSON/module import | Abort trước/sau initialize; không tạo session/provider muộn, không cài game.shop4 hoặc trả dữ liệu cũ |
| Shop4 fallback auth/HTTP/JSON và ready-port request | Request/wait của handle bị hủy; handle/port khác tiếp tục; chủ cuối dọn session và timer |
| Account/config/context replacement | Core/session cũ bị dừng; dispose lặp hoặc kết quả cũ không xóa cache/core mới |
| Tạo/hủy lặp | 25 vòng session/port/delegated Shop4 và 10 vòng fallback thật: census listener/timer về 0 |

`wait()` giữ handler thành công/lỗi cho provider đã bị bỏ qua, kể cả provider
không hỗ trợ AbortSignal. Các guard đặt sau fetch, decode, lock, import, SDK,
getSession và delay; guard đồng thời bảo vệ `save`, `keepAccess`, `adopt` và
các nhánh xóa token/lặp lại request. Không sửa luật keep-newer-token,
read-before-refresh hoặc kiểm tra identity/account hiện hữu.

Fixture import trì hoãn **module thật** bằng `node:module.registerHooks`; hook
đồng bộ tương thích với preload của host. Đợt thử đầu dùng hook bất đồng bộ
không chặn được import trên host này: 147/150; đã giữ TAP và sửa fixture, không
nới assertion hoặc thay module session/consumer bằng stub.

## Kiểm thử và hợp đồng

1. **Trước khi sửa implementation:** `base.tap`, 12 test, 6 đạt / 6 trượt.
   Bốn REQUIRES đều đạt. Hai kiểm tra hành vi trượt đúng lỗi: callback thật còn
   được giữ và refresh muộn thay đổi byte trong kho sau logical teardown.
   Các lỗi còn lại là version/disposer và report chưa tồn tại.
2. **Regression cuối:** `final.tap`, 157/157 đạt, không skip/cancel. Lệnh:
   `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/net/nx34a_session_lifecycle.test.mjs`;
   deadline 300 giây. Mỗi ignored provider được kiểm settle trong bounded wait
   khi provider vẫn chưa resolve, rồi mới resolve/reject muộn và kiểm lại kho.
   Chạy lại sau khi hoàn nguyên đối chứng base cũng 157/157
   (`final-after-base.tap`), sau khi stage cũng 157/157 (`final-indexed.tap`).
   SHA-256 của ba implementation khớp hoàn toàn bản
   đóng băng lúc 09:13:33 UTC (T+31 phút), trước hạn T+120 phút.
3. **Tương thích tập trung:** `focused-reviewed.tap`, 230/230 đạt. Gồm regression,
   session_multitab, session_stale_store_logout, session_identity_race,
   session_age, delete_request, i1c_ports, g8_client và nx27_shop_geometry;
   deadline 300 giây. Không sửa test cũ hay nới race assertion. Bản regression
   cuối chỉ tăng độ chặt kiểm tra signal của request ready-port.
4. **Selector bắt buộc:** JSON plan `full=false`, 166/1245 file. Lệnh được lưu
   trong `selector-command.json`: `node "$SELECTOR" --base "$BASE_SHA" --run --test-timeout 120000`;
   deadline tổng 1800 giây. Không chạy toàn bộ suite. Đợt kiểm đầu được dừng
   bằng process group thuộc đúng lượt chạy để hoàn tất hai mục tự duyệt;
   `review-stop-*` giữ kết quả, không dùng làm bằng chứng cuối.
5. **Brand:** `node tools/ci_brand_grep.mjs`, deadline 180 giây: 0 hits,
   77 allowed, 0 stale (`brand.log`, `brand-result.json`). Quét riêng mọi file
   đổi/mới cũng 0 hits; kiểm cuối giữ cùng kết quả trong `brand-final.log`
   và `changed-brand-and-inventory-final.json`.
6. **Scope/diff:** chỉ ba file implementation trong WRITE_SET cùng regression,
   hai fixture và report. `git diff --check` sạch. Diff stat và danh mục untracked
   cuối được lưu trong bằng chứng tự duyệt: 7 file, 1066 dòng thêm / 118 dòng
   bỏ; untracked sau stage = 0.

Bảng contract trong regression đọc trực tiếp file sản phẩm và kiểm **nguyên
văn** từng regex; test hành vi chạy song song với proof cấu trúc này:

| Loại | File | Regex |
| --- | --- | --- |
| REQUIRES | js/net/session.js | `export function createSession\(` |
| REQUIRES | js/v2/integration/ports.js | `export function createI1ClientPorts\(` |
| REQUIRES | js/phone/shop4.js | `export async function prepareShop4\(` |
| REQUIRES | js/v2/shop_geometry.js | `export\s+(?:function\|const)\s+acquireShopGeometry\b` |
| Provides | js/net/session.js | `export const SESSION_LIFECYCLE_VERSION\s*=\s*1\b` |
| Provides | js/net/session.js | `export function createSession\(` |
| Provides | js/net/session.js | `\bdispose\s*\(` |
| Provides | js/v2/integration/ports.js | `export function createI1ClientPorts\(` |
| Documentation | docs/NX34a_REPORT.md | `## NX34a \(2026-11-10\)` |
| Documentation | docs/NX34a_REPORT.md | `STATUS: (?:GO\|NO-GO: .+)` |

## Kết quả selector / đối chứng base

```text
TEST_SELECT pass=1531 fail=80 files=166 ms=826322 skip=17
```

Lượt cuối exit 1, plan vẫn `full=false`. `TEST_SELECT.txt` giữ nguyên dòng
trên cùng metadata của selector; `selector.log` giữ toàn bộ kết quả.
**Chưa đạt gate selector**, dù các lỗi được đối chứng là có sẵn trên base.

Đã lấy đúng ba implementation từ `git show "$BASE_SHA:<file>"`, giữ nguyên
các tracked file còn lại, rồi chạy từng file trong 19 file trượt với cùng
preload/cwd của selector. Mỗi process có deadline 130 giây, tổng 1800 giây;
không chạy suite đầy đủ. Candidate được khôi phục trong finally và xác minh
SHA-256 (`baseline-restore.json`, `g17-pair.json`). HEAD/nhánh không thay đổi
khi chạy đối chứng. Script/lệnh và TAP: `run_baseline.mjs`,
`base-selected-results.json`, `base-selected/*.tap`.

Kết quả đối chiếu: **75/75 tên lỗi duy nhất khớp base**, không có tên lỗi mới
chưa giải thích. Selector đếm 80 failure events, gồm container và các test
được import/chạy lặp; bảng đối chiếu khử trùng theo file/tên, không thay đổi
số đếm của selector. Xem đầy đủ từng tên/lệnh/TAP trong
`base-comparison.json` và `base-comparison.md`.

| Nhóm / file trượt | Kết quả trên base / lý do còn mở |
| --- | --- |
| server: core_session, i1g_harness, kf1b_authority, kf1c_rare, shop4, shop4_boot, shop4_reclaim | Cả 47 failure events tái hiện: thiếu `ws`, `@electric-sql/pglite` hoặc internal boot không hoàn tất |
| e10_hermetic_census | Cùng tên test: host path chưa khai báo hợp đồng trong tests/npc5/nk1b.test.mjs |
| gfx_x0es2_publication | Cùng lỗi import vì thiếu `sharp` |
| pages/build_pages | Cả hai revision giữ handle quá deadline; dừng process sở hữu, ghi failure, không tính PASS |
| pages/glb_parts | Cùng tên test: source-context analyzer từ chối các biểu thức hiện hữu trong mã ngoài WRITE_SET |
| g17b_cups_tab_dom | Cả bốn tên viewport/day/night tái hiện lỗi parity SVG/use; xem cặp bổ sung bên dưới |
| g3a_isolation, g3c_isolation, nx21_port_isolation | Cùng tên lỗi: NX21_CRANE_LAYOUT ở 390×844, predictor bị cắt ngoài stage |
| i1d_online, i1d_swap, i1f_http | Cùng tên lỗi, không khởi tạo DB do thiếu `@electric-sql/pglite` |
| i1e_activation | Cùng tên smoke-cleanup lỗi `scandir /proc` trên macOS, sau đó giữ handle quá deadline |

Lần base đầu có G17 `390 px day` đạt, ba viewport/time còn lại trượt.
Một cặp candidate/base bổ sung giữ nguyên assertion đã tái hiện **cả bốn**
tên lỗi trên cả hai revision (`candidate-g17-isolated.tap`,
`base-g17-isolated.tap`). Giữ toàn bộ các lần chạy; không chọn lại ảnh, nới
parity hay lặp đến khi xanh.

Sau khi thêm test/fixture mới vào index, chạy lại census: 2 đạt / 1 trượt,
vẫn chỉ nêu `tests/npc5/nk1b.test.mjs`; file mới không tạo thêm lỗi census
(`census-indexed.tap`).

Đối chứng lại hai assertion hành vi gốc trong regression cuối trên base:
2 test / 2 trượt đúng listener còn giữ và late-save; xem
`base-substantive-final.tap` và descriptor đi kèm. Version/export không được
dùng thay cho bằng chứng chức năng.

Hai module I1e/Pages không thoát dù có `--test-timeout 120000`. Chỉ process
test và helper thuộc lượt chạy được dừng; I1e cần SIGKILL sau khi không đáp
ứng SIGTERM. `selector-interventions.json` giữ PID, quan hệ sở hữu, thời điểm
và lý do. Cả hai module cũng vượt deadline trên base. Không gọi các lượt bị
dừng là kiểm thử đạt, không sửa test hay mã tool ngoài WRITE_SET.

## Giới hạn và bàn giao

Không có kiểm thử auth trực tiếp hay bằng chứng GPU/browser mới. World/render,
economy, giá, placement, NX27 geometry, Activities/Board v1 và phân tách câu
cá/diều giữ nguyên. Diag thế giới không áp dụng cho thay đổi vòng đời này.
Không cài dependency, dùng tài khoản thật, đọc/copy credential, push, deploy,
release, sửa package/lockfile hoặc khởi động lại server. Không dùng child agent.

Bàn giao cụ thể để hoàn tất gate ngoài phạm vi NX34a:

- Chủ môi trường cung cấp dependency native arm64 `ws`, `@electric-sql/pglite`
  và `sharp` theo manifest đã có; job này không được cài dependency.
- Chủ QA sửa process census `/proc` trong `tools/qa/i1_boot_smoke.mjs` cho
  macOS và vòng đời process/handle của Pages build; giữ deadline và kiểm tra
  quyền sở hữu grandchild.
- Chủ UI/NX21 đối chiếu parity SVG/use của G17 và bố trí crane 390×844; không
  sửa session/Shop4 để né các assertion đó.
- Chủ source-context/Pages bổ sung phân tích các biểu thức hiện hữu mà
  glb_parts báo lỗi; chủ census khai báo môi trường của test npc5/nk1b.

Chức năng và ownership NX34a đã hoàn tất trong allowlist. Quyết định giao
toàn bộ gate là NO-GO vì selector còn exit 1; không mở rộng phạm vi để sửa
các producer/harness hoặc dependency trên.

## NX34a (2026-11-10)

Ghi chú sẵn để bổ sung KNOWLEDGE.md:

- `SESSION_LIFECYCLE_VERSION=1`: `dispose()` là kết thúc vòng đời tài nguyên
  của một instance, không phải thao tác đăng xuất/thu hồi token. Nó gỡ đúng
  storage callback, hủy wait/controller/timer sở hữu và bỏ RAM; không xóa kho
  phiên hoặc deletion marker. Getter sau dispose không đọc kho; các lệnh trả
  disposed, accessToken trả null và forget không có tác dụng.
- Generation và cancellable wait bảo vệ cả provider phớt lờ signal: phải kiểm
  lại sau fetch/JSON/lock/import/SDK/getSession/delay và trước commit/retry/xóa.
  Giữ read-before-refresh, keep-newer-token và storeSeen để tránh phát lại
  token cũ khi storage bị chặn hoặc một tab khác vừa xoay vòng.
- I1 cache giữ lease theo net + HTTP URL chuẩn hóa + khóa origin chính xác.
  Mỗi port trả một lease đúng một lần; phiên mượn thuộc caller. Scope xen kẽ
  vẫn chia sẻ entry cũ còn sống; stale release không xóa entry thay thế.
- Shop4 ready-I1, API mượn, solo và net.shop4 không cần phiên auth riêng.
  HTTP dự phòng tạo phiên lười; handle cuối dispose phiên và hủy HTTP. Mỗi
  handle có signal riêng để dừng request mà vẫn giữ tài nguyên của sibling.
  Khi thay account/context/config, core cũ được dừng trước kết quả muộn.
- Regression: `tests/net/nx34a_session_lifecycle.test.mjs`, fixture import thật
  ở `tests/net/fixtures/nx34a/`; luôn đối chiếu byte kho và deletion marker,
  census listener/timer và ownership thực tế, không chỉ kiểm export/version.

STATUS: NO-GO: selector còn 80 lỗi có đối chứng base; cần dependency và sửa harness macOS/UI/Pages ngoài WRITE_SET
