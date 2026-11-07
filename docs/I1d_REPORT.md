# I1d — điện thoại v2/G14

Kết quả **PARTIAL**. Đã đổi chín view, service/till và cups sang G14 thật, dùng controller chung sau readiness và disposer đồng bộ. Chưa đủ điều kiện GO: gallery không tạo được ảnh, còn regression trong test consumer producer, gate inputs/runner tổng thể không đạt và RankBadge không có hợp đồng dữ liệu phù hợp với bảng rep/cups.

BASE hộp: `7a99d06bad4e5cd31eb6626aa2d1166f8d197961`; host đã kiểm khi dispatch: `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Commit triển khai: `10c99fc`; commit sửa sau review: `f2a5d2b`. Thực hiện một mình, không cài gói, tạo asset, sửa producer/phone shell, push hay bật public v2. Bằng chứng: `/work/evidence/i1d/`. Giữ nguyên các quyết định Opus R1–R3; I1d không sửa cap, world entry hoặc các producer hook được nêu trong R3.

## Phần triển khai

`createI1PhoneKit`/`I1_PHONE_KIT_APPS` trong `js/v2/phone/kit.js` dùng trực tiếp `createV2Kit({doc,tables,lang,tier})`, formatter và glyph D1. CSS chỉ được thêm khi bật, theo lease; không chép kit hay sửa G14/sprite/token. `v2_apps.js` giữ nguyên byte và chín icon UI3 khác nhau. Bản đồ component, options/controller và các phần tạm được ghi trong `docs/v2/I1_PHONE.md`.

`mountI1Phone` trả disposer ngay, chờ `game.v2.whenV2Ready(game)` rồi chọn registry adapter. Nó bảo vệ kết quả async bằng thế hệ/tài khoản/chế độ/signal, hủy listener/timer/disposer trả muộn, giữ focus/scroll/details khi repaint. Loader `apps.js` nguyên byte vẫn nhận được disposer. Các nhánh tích hợp không tạo authority fleet/jobs/passive thứ hai; fallback client độc lập chỉ giữ cho caller không có adapter tích hợp. `prepareShop4` giữ API trực tiếp cũ; mount tích hợp truyền kết quả readiness thật vào đối số thứ ba.

Jobs dùng OfferCard/RunningTaskCard/RankBadge/PayBreakdown/DailyCapStrip và client G2 truyền rõ. Fleet dùng VehicleCard/TillWidget, collect qua G9/G11 và fuel qua `ready.world.vehicle` cùng adapter. Shop giữ intent/UUID, menu 1%, counter, polling; PriceBand dùng model G14 cho bước nút 5%. Nhà giữ editor G7. Sổ/album thay thân tile bằng CollectionTile, giữ node art/frame, lease, badge nhiệm vụ, confirmed/seen/waiting, mục không tính %, điều hướng và delete. Contacts dùng RelationMeter; service/till dùng ServicePrompt/TillWidget; rep/cups dùng WeekStrip và kit states. Không tính lại thưởng, phí, scoring hay timer authority trong view.

G19: kết quả jobs nhận `nodes` qua `v2EffectText`, `freeRespecAvailable` và `respec.fee` khi host cung cấp. Test ca nghệ sĩ hoàn tất kiểm PayBreakdown từ kết quả thật, pending-wallet G2 đúng và ví không tự tăng trong view. I1f vẫn sở hữu việc lắp `game.jobs4` và cầu ví cuối; I1e kiểm instance chung sau merge. App talent cũ ở `js/talent/ui/strings.js`/model còn phí/mô tả cũ: chủ G19/app talent phải xử lý, ngoài allowlist I1d.

## Kiểm chứng chức năng và BASE đỏ

Lệnh tập trung:

```sh
timeout 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1d_*.test.mjs tests/v2/g14_*.test.mjs tests/a14_phone_icons.test.mjs
```

Final đạt **169/169**, không skip/TODO (`focused-final-review.tap`): 36 test I1d mới và 133 test G14/a14 có sẵn. G14 và các module controller thật được import. Fixture dùng createI1Solo, SoloStore/ví G20/passive chung, G2 runner thật, G7/G8/G9, controller G12 thật và G16 thật; online dùng PGlite với authority G8/G11/G17, ledger và delivery thật. Các ca jobs và gallery truyền client G2 thật qua `params.client`, xóa `game.jobs4` khỏi fixture để kiểm đúng điều kiện trước I1f. Node thay DOM hành vi và port albumStore công khai; không tuyên bố test này chứng nhận layout, IndexedDB trình duyệt hay world boot.

Mười hai assertion component trong `i1d_swap.test.mjs` không import module triển khai mới: **0/12 trên BASE**, từng lỗi là assertion thiếu component G14; **12/12 final** (`swap-base-red.tap`, `swap-final.tap`). Chỉ test/fixture mới được chép vào `/work/base-I1d`; tracked source BASE vẫn nguyên (`base-unchanged.log`). Các test khác trên BASE đỏ do module triển khai `js/v2/phone/kit.js` chưa có; không phải thiếu file test. Lệnh tập trung cuối trên BASE ghi **133 pass/15 fail**, không skip: 12 assertion component và ba file test thiếu module triển khai (`focused-base-red-latest.tap`).

Ca mất reply hoàn tất G11 kiểm cùng requestId, đúng một delivery và ErrorChip được xóa khi retry thành công; cups solo không gọi online kể cả caller chỉ truyền game.net.online=false. Contacts giữ node/control khi thông báo schedule/relationship không đổi.

Các đường action đã kiểm: G2 accept/finish, G9 collect/fuel và replay mất reply qua reopen, G8 collect/queue_leave với UUID, G7 rent, G16 confirm/detail/delete, G18 chọn một lần, G12 refresh, G17 vote/cup-register và G11 service complete/till collect. Kiểm đóng cả chín app trước readiness, late disposer/signal, lỗi/retry, đổi tài khoản/reopen, timer >=1s và dọn sạch, focus/details/scroll. Counter giữ nguyên port/hợp đồng source; chưa có smoke counter trên host thực trong lượt tĩnh này.

So sánh cùng tên 48 test producer: **BASE 48 pass; final 36 pass/12 fail**, không skip, cùng đủ 48 tên (`producer-base.tap`, `producer-final.tap`, `producer-comparison.json`). Đây là regression mới, không gọi là lỗi kế thừa:

| Chủ cần cập nhật harness, ngoài allowlist | Test lỗi mới |
| --- | --- |
| G11 | `thin renderers use injected API, text nodes, collect, busy and disposal` |
| G16d | `both phone mounts return synchronous cleanup without disposing game service`; `async phone cleanup prevents stale fetch from writing into a replacement screen` |
| G17a | `mount returns a synchronous disposer; solo does no request and opens club ranking`; `mount shows the first job, visited zero-vote home, previous scope and clean disposal`; `stale board request cannot render after tab change or unmount` |
| G7 | `flag gate, HTML labels, table quotes, starter, category shop and quantity limits`; `each placement kind, remove host reindex, English, and disposal during a pending state load` |
| G8 | `flag guard, VI/EN management actions, no late mount or account change command`; `queue screen: real position, zone choice and offer commands with server-relative countdown`; `phone keeps an uncertain transaction requestId until retry succeeds`; `tea stall tag and door match the VI/EN phone card title, with counter actions grouped` |

Bộ mở rộng Node-only theo consumer gồm12file (inventory `consumer-node-inventory.json`) đạt **BASE72/72 ->final56/72**, **16 regression**, khớp đủ72tên và không skip (`consumer-base.tap`, `consumer-final.tap`, `consumer-comparison.json`). G17b DOM là file thứ13 cần browser nên không nằm trong bộ Node chọn này; đây không phải full suite. Ngoài12lỗi ở bảng trên còn:

- G12: `talk and contacts render text safely, hide unavailable gifts and close/reopen without duplicate views` (caller cũ không bật v2/readiness; không hiện contacts).
- G17aFU: `phone stays Sắp mở without injected baseUrl or authHeaders`; `createRepTransport sends no request when auth resolves after unmount` (DOM cũ thiếu event API; kỳ vọng fallback cũng cần cập nhật).
- G7FFU: `shop: one category expanded, toggle/filter/purchase rerender preserve selection and active-home badge` (DOM cũ thiếu event API).

Lệnh lặp lại bộ Node chọn: `timeout 360 node /work/evidence/i1d/run_consumer.mjs /work/repo /work/evidence/i1d/consumer-final.tap`; argv/cwd đầy đủ lưu ở `consumer-final.tap.command.json`.

G7 flag-off test còn đòi thông báo khi tắt, trái yêu cầu I1d không render mới. Các harness còn lại thiếu DOM API thật mà G14/lifecycle cần (`dataset`, `head`, `contains`, `addEventListener`...). Không sửa/skip các test đó, không thêm nhánh giả lập môi trường hoặc kit giả vào runtime. Hợp đồng model thuần rep được giữ; view tích hợp báo unavailable bằng LockedNote thay vì fallback Coming soon.

## Gallery và giới hạn hình ảnh

Gallery đã chạy một lifetime Chromium:

```sh
timeout 1800 node tools/qa/i1d_gallery.mjs --out /work/evidence/i1d/gallery --review
```

**FAIL**, lỗi do runner I1d: root có slash cuối khiến kiểm prefix thành `repo//`, trả 404 cho CSS/module. Browser dừng trước import fixture/view, **0 frame, 0 PNG/contact sheet** (`gallery.log`, `gallery/summary.json`). Không có ảnh để xem; không chứng nhận contrast, clipping, focus bàn phím thực, touch target hoặc đủ tổ hợp day/night/blur/solid/reduced motion. Không chạy lại gallery sau khi sửa. Tuy nhiên runner client bổ sung đã tự mở thêm Chromium trong hai test legacy `a9_trees` và `club_form`: **tổng ba lifetime đã biết, vi phạm giới hạn một phiên COMMON**. Đã dừng runner trước các test browser tiếp theo; bằng chứng `browser-budget-violation.json` và TAP thô được giữ. Các lượt legacy đó không xác minh gallery I1d. Runner bổ sung đã thêm preflight từ chối toàn suite có browser test, không lược/skip test hoặc đổi môi trường để làm xanh.

Đã sửa root bằng `path.resolve`; chạy `--static-check` vào thư mục riêng `gallery-static` đạt 15 HTTP route, **0 browser session**. Đây chỉ là kiểm phục vụ file; không thay bằng chứng D3. Tool gallery lưu lỗi/ảnh trượt và tạo contact sheet khi chạy thành công ở lượt QA được cấp phiên mới. Không chạy world/diag/tour; gate đầy đủ phone-in-world thuộc I1e. Không suy ra FPS/GPU từ hộp CPU.

## Gate và suite tổng thể

Requires 22/22 và Provides 2/2 đạt. Inputs **FAIL** riêng checksum `PREFLIGHT_GAPS.md`: manifest `280bdae8...ff43235`, thực tế `91cf4626...aba0c`; file attachment giữ nguyên, phần Opus binding trong task thắng mâu thuẫn cũ. Các attachment khác đạt (`requires.log`, `provides.log`, `inputs.log`). Scope cuối và audit được ghi trong self-review.

Hai lệnh bắt buộc đều đã chạy, cùng FAIL trước khi lập inventory vì thư mục fixture có depth>4:

```sh
timeout 2700 node /work/attach/I1d-in/suites.mjs /work/base-I1d /work/evidence/i1d/base
timeout 2700 node /work/attach/I1d-in/suites.mjs /work/repo /work/evidence/i1d/final
```

Lỗi cùng đường tương đối `tests/fixtures/gfx_xb3/design/XD1/data`; không sửa runner attachment hay lược test để báo xanh (`base-suites.log`, `final-suites.log`). Runner bổ sung `tools/qa/i1d_suites.mjs` inventory tất cả file test thực, giữ timeout 1200s/suite và dọn process group. Lượt client BASE bổ sung đã dừng vì tự mở browser vượt giới hạn; không chạy lại toàn client dưới giới hạn đã tiêu thụ. Preflight mới giữ đủ inventory và từ chối chạy nếu có browser test. Các kiểm tra Node chọn theo consumer được báo riêng; không thay gate bắt buộc.

Hai lượt server bổ sung đều hết hạn **1200s**, không hoàn tất: BASE exit124 (`server-base.status.json`), final bị runner dừng bằng SIGKILL (`supplement-final/server.status.json`). So sánh bằng `python3 /work/evidence/i1d/compare_tap.py /work/evidence/i1d/server-base.tap /work/evidence/i1d/supplement-final/server.tap /work/evidence/i1d/server-comparison.json`: **429 bản ghi TAP cùng tên, không đổi trạng thái**. Final có 425 ok/3 skip/1 fail, BASE có 445 ok/3 skip/1 fail; con số này gồm cả parent/child, không phải tổng test hoàn tất. Lỗi cùng tên là `G9r migration 240: real migrate twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS`; ba skip cũng khớp BASE. Hai mươi tên chỉ xuất hiện ở BASE do final chưa tới đó; không coi chúng là đạt hoặc bị xóa. Đây chỉ là đối chiếu phần đã chạy, **không chứng minh full server parity**. Không còn process test/browser khi bàn giao.

`timeout 120 node tools/waterbfs.mjs` đạt năm đích (`waterbfs.log`). Brand grep toàn repo exit1 vì một hit có sẵn `js/gfx/profile.js:4` (`iPhone`), ngoài diff; **0 hit trong file đổi** (`brand.json`, `brand-changed.json`).

## Flag-off và handoff

Lệnh D5 chính xác FAIL vì CLI I1c thực tế nhận root ở đối số vị trí, không nhận `--base/--out` (`offgraph-required.log`). Wrapper I1d gọi đúng exports `offGraph`, `checkOffIsolation`, dùng nguyên frozen `V2_GATED_EDGES`, so graph/byte với Git BASE:

```sh
timeout 120 node tools/qa/i1d_offgraph.mjs --base 7a99d06bad4e5cd31eb6626aa2d1166f8d197961 --out /work/evidence/i1d/offgraph.json
```

Đạt: **568 file/1681 edge**, 0 unknown/missing, mọi gate xác minh, giao với file đổi rỗng, danh sách graph và byte của mọi file default giống BASE. Không dùng blanket exclusion. Không sửa file nào trong default graph, kể cả hai ngoại lệ R1. Không đổi request/route/timer server producer. World/public-like no-content producer parity và V2GATE thuộc I1e/orchestrator; không tuyên bố đã chứng minh ở gallery tĩnh.

Các phần còn mở:

1. **I1e/QA:** chạy gallery đủ tổ hợp trong phiên browser mới và xem ảnh thật; tiếp đó full phone-in-world, counter, diag/tour và instance G2 sau I1f.
2. **G14/G17:** component cho ordinal standings/division chưa có; RankBadge hiện dùng bậc nghề, không thể tự ánh xạ. Giữ bảng/chip được duyệt cho phần này; mapping RankBadge rep/cups chưa đạt.
3. **G14/G9:** VehicleCard fuel dùng litre nhưng G9 công bố km; giữ card và hiện range km từ state, không tự đổi đơn vị.
4. **G8/I1c/I1e:** `game.shop4Geometry` chưa có trên host (I1cF F6); fallback sidewalk=false/frontDoors=[] vẫn fail closed. Geometry fixture không chứng nhận placement host.
5. **Chủ harness producer/orchestrator:** xử lý 16 regression, checksum attachment, lỗi depth runner và CLI offgraph; hoàn tất full suite comparison. Không cấp quyền sửa ngầm ngoài allowlist.
6. **G19/app talent:** cập nhật legacy UI mô tả/phí mới. Art xuất thân và các vùng design thiếu giữ component tạm có sẵn. Không thêm frame miễn phí, diều/cá dự trữ hoặc luật tiền/XP.

STATUS: PARTIAL: D3 chưa có ảnh và vi phạm ngân sách browser, regression producer, gate tổng thể/inputs và mapping RankBadge rep/cups chưa đạt.
