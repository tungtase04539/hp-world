# DACAU2BFORFU — nhãn NPC sân lưới và WebSocket chơi đôi

Đã sửa nhãn thế giới lọt mép sân lưới; hai ca nhãn mới đỏ trên base ghim và xanh sau sửa. Chơi đôi đã được kiểm chứng bằng hai WebSocket localhost thật qua gateway production, gồm kick, điểm và câu nhanh. Đã chụp lại PC/phone lúc 10:00 bằng Metal và xem trực tiếp cả hai ảnh.

Nhánh: `mac/DACAU2BFORFU`. Base bất biến: `0dcad2433b79deeffdca3aaa7bb733bcb1004c69`; HEAD lúc chạy selector chính là base này. Không dùng ref noibo cục bộ. Đã đọc CLAUDE.md, các mục KNOWLEDGE liên quan và hai spec B/BF qua MAC_ATTACH; không lặp lại bước merge của job cũ.

## Thay đổi

1. `js/act3d/shuttle.js`: đưa `hideNpcLabels(ctx)` thành vòng đời dùng chung. Nhãn world và material tên/bảng NPC được ghi nhớ trạng thái, ẩn khi vào sân; mỗi update tiếp tục ẩn và nhận material thay mới; restore trả đúng trạng thái cũ. `createShuttleWorld` giữ dùng cùng cơ chế.
2. `js/act3d/shuttle_net.js`: nối cơ chế đó vào create/update/destroy của `createNetWorld`. Đây là đường bị thiếu trước đây: L9/L10 và duo net tạo net world trực tiếp, nên bỏ qua phần ẩn nhãn của world chuyền cầu. Ẩn phần chữ của các NPC ngoài trận trong camera cận sân; người và tương tác vẫn giữ nguyên.
3. `tests/shuttle/b_court_labels.test.mjs`: thực thi net world L9/PC và L10/phone, kiểm material bị bật lại, thay mới, nhãn vốn ẩn, world label và restore. Dùng photoNameplate thật. Cả hai file test mới bắt đầu bằng self-register; mọi import repo sau đó đều dynamic.
4. `tests/shuttle/b_duo_gateway.test.mjs`: dùng bootTestServer, transport `ws`, PGlite memory và danh sách feature production mặc định, cổng game/admin đều 0. Hai tài khoản fixture hoàn tất HELLO/WELCOME/WORLD/READY và CAPS; trust/authority của server thật vẫn chạy. Invite chưa có consent không tạo trận. Sau accept, hai socket nhận cùng flight/điểm; hai kick hợp lệ tạo rally rồi một điểm ra ngoài 1–0; quick preset 1/6 đi hai chiều, rate và preset 7 bị từ chối; forfeit lưu log hai kick và không trả tiền. Tất cả action đi bằng codec qua socket, không gọi trực tiếp phương thức tính điểm của authority.

Fixture gateway lấy mốc thời gian ngay khi socket nhận flight và dùng floor cho số ms gửi lên wire. Lượt fixture đầu dùng round có INVALID40 trên loopback; đã sửa cách đo/định lượng trong test rồi chạy lại plain/preload và cả gate. Không sửa validator hoặc nới cửa sổ máy chủ.

Đây là chứng cứ gateway trên **một máy, localhost, hai Node client với tài khoản/ticket tổng hợp và PGlite memory**. Không chứng nhận WAN, hai thiết bị vật lý, trình duyệt online hay jitter Internet. Server/gateway/codec/protocol không có diff.

Global HUD stacking, Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và fishing/kite hold split giữ nguyên. `scope-audit.json` ghi đúng bảy tệp đổi và kiểm byte các đường nhạy cảm, gồm hai tệp HUD A, controller/ext_b, protocol và server duo. Không đổi ASSETS_SHA.

## Kiểm thử

| Gate | Kết quả / log trong E |
|---|---|
| Tất cả tests/shuttle, server daily/duo/LIFE, act_style_a, preload cuối | **129/129**, 0 fail/skip/cancel — `required-gates-preload-verified.log` |
| Toàn bộ B + server daily/duo/LIFE + act_style_a + E10, plain cuối | **59/59**, 0 fail/skip/cancel — `required-gates-plain-verified.log` |
| Hai file mới, plain và preload cuối | **3/3 mỗi mode** — `new-tests-plain-final.log`, `new-tests-preload-verified.log`; cũng xanh trong nhóm other của selector |
| Cùng byte regression nhãn trên snapshot runtime BASE độc lập, plain/preload | **0/2 mỗi mode**, đúng assertion nhãn còn visible trước frame đầu — `labels-snapshot-base-{plain,preload}.log` |
| Negative control qua Git loader cho đúng hai runtime module | **0/2 mỗi mode** — `labels-on-base-{plain,preload}.log` |
| Census E10 và bốn regression tích hợp CIFIX122/73/84/94 sau staging | **16/16** — `census-final.log` |
| NX20/NX225 sau staging | Các assertion census xanh; chỉ còn g5b float giống base — `nx20-nx225-final.log` |
| Syntax trên toàn bộ 5 JS/MJS đổi | **5/5** — `syntax.json` |
| Release UiText B + brand | B UI gate xanh trong các gate trên; brand exit0, 0 hit/66 content file — `brand.log` |

Snapshot BASE chép source thường từ Git, chỉ bỏ thư mục audit 1.789 MiB không dùng bởi các control; node_modules là liên kết dependency. Hai module runtime đều là regular file, đúng byte Git pin; chỉ chép thêm nguyên byte test mới. Không source override trong hai lượt snapshot. `base-snapshot.json`, `regression-base-source-proof.json`, `gates-summary.json` giữ bằng chứng. Hai test mới là Node-only. Selector chạy nguyên danh sách được chọn; không bỏ test vì giới hạn Node-only của gate riêng. Capture dùng browser headless thật.

Lệnh gate cuối:

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFORFU timeout 15m node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/shuttle/*.test.mjs server/test/shuttle_daily.test.js server/test/shuttle_duo.test.js server/test/life.test.js tests/act_style_a.test.mjs
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFORFU timeout 15m node --test --test-concurrency=1 tests/shuttle/b_*.test.mjs server/test/shuttle_daily.test.js server/test/shuttle_duo.test.js server/test/life.test.js tests/act_style_a.test.mjs tests/e10_hermetic_census.test.mjs
```

## Regression selector

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFORFU timeout 100m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0dcad2433b79deeffdca3aaa7bb733bcb1004c69 --run --test-timeout 180000
```

Plan cuối chọn **491/2048 tệp**, full=false; chạy 490 vì một `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` thuộc base/env theo quarantine host. `TEST_SELECT_WAIT 2 slot=3/6` được chờ bình thường. Không chạy full suite; SELECTOR_FULL_SKIPPED không áp dụng. Log đầy đủ: `test-select.log`, plan: `test-select-plan-final.json`.

```text
TEST_SELECT pass=4746 fail=29 files=490 ms=3378428 skip=24
```

Phân loại lỗi selector và đối chứng:

- **Census lúc chưa staging:** nhóm root của selector đọc allow row mới trước khi git ls-files thấy file test chưa tracked, gây stale allow và các lỗi dẫn xuất tại E10/CIFIX122/73/84/94/NX20/NX225. Đã stage file rồi chạy lại toàn bộ assertion liên quan: census 16/16; NX20/NX225 chỉ còn lỗi float nền. Không sửa assertion.
- **base/env float:** g5b trong NX20 sai khác ma trận khoảng 2e-16. Snapshot base tái hiện cùng số/diagnostic; `base-root-controls.log`. Giữ nguyên tolerance.
- **base/env Linux:** NX86 bốn ca yêu cầu prctl/subreaper, NX07 hai ca và NX75 bốn ca yêu cầu Linux /proc. Snapshot base tái hiện cùng tên lỗi và yêu cầu platform; `base-root-controls.log`, `base-nx07-nx75.log`.
- **base/env I1e:** `runI1SmokeChild` đọc /proc trên Darwin sau khi đã spawn fixture, làm file test giữ event loop. Sau kiểm ancestry/cwd đã TERM đúng hai PID con 44807/44806 của selector 22168, không dừng selector; nó tiếp tục hết các nhóm. `selector-process-proof.json`, `selector-fixture-cleanup.json`. Control base tái hiện ENOENT scandir /proc; harness control chỉ đặt cwd của đúng fixture về worktree để cleanup an toàn, không đổi source/checks. PID/cwd/ancestry được ghi trước khi TERM đúng con của control: `base-i1e-control.log`, `base-i1e.log`, `base-i1e-cleanup.json`.
- **base/pin Pages:** `tests/pages/build_pages.test.mjs:263` chờ 42.648 byte cho `assets/art/cde/D_portrait_man_ga.webp`, Git pin có 10.650. Control trên snapshot base đúng 10650≠42648; `base-pages-plan.log`. Không đổi ảnh/pin/oracle.

- **base/env server I1a:** `server/test/i1a_economy.test.js:51` hard-code `mkdtemp('/work/i1a-restart-')`; Darwin không có `/work`. Control snapshot base tái hiện cùng ENOENT, 0/1 — `base-server-i1a.log`; source giống byte Git pin (`base-server-control-hashes.json`).

- **base/env server I1e:** `server/test/i1e_internal.test.js:31` đọc `/proc/self/task/<pid>/children`; Mac trả ENOENT trước bước timeout. Control base tái hiện đúng ca và syscall; `base-server-i1e.log`. Các file server lỗi đều giữ byte Git base; `base-server-control-hashes.json`.

- **base/env server NX140:** đối chứng base cũng đỏ cả hai ca: `minimizedReplay.verified=false` ở `nx140_gateway_seq_fuzz.test.js:33` và `child-rss-ceiling/resource-baseline` ở `:44` (Node v24.22.2/arm64). `base-server-nx140.log` ghi 0/2; test và harness giữ nguyên byte pin trong `base-server-control-hashes.json`. Không nới ngưỡng RSS hoặc assertion.

Nhóm server kết thúc: **2.121 pass / 4 fail / 4 skip, 2.129 test**, 0 cancelled. Stack cuối selector khớp các control base ở cùng file:line, assertion/syscall và mã `child-rss-ceiling/resource-baseline`. Toàn selector exit 1: **11 lỗi census đã kiểm lại xanh sau staging, 18 lỗi base/env**; không còn lỗi thuộc deliverable. `selector-classification.json` ghi counts từng nhóm, danh sách file đỏ và phân loại. Các ca PostgreSQL chuyên dụng thiếu TEST_DB_URL được giữ nguyên skip của harness.

## Hai khung ngày trên Metal

Một gói `E/owner/` gồm đúng hai ảnh mới. Capture chạy local-only, chặn request ngoài localhost; GPU qua `tools/qa/gpulock.mjs` được shim Mac nối vào lease Apple chung. Backend cả hai: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. PC T2, phone T1; không dùng software renderer hoặc D3D11. Lệnh cuối: `timeout 20m node tools/qa/gpulock.mjs run -- node E/capture.mjs` (môi trường HPW_NO_DEPLOY/TMPDIR như gate; xem `capture-command.txt`). Recipe: `capture.mjs`; `capture.log`, `capture-evidence.json` và `capture-cli-result.json` ghi tier/GPU/camera/nhãn/cleanup và 0 page error.

| Ảnh | Viewport / output | SHA-256 |
|---|---|---|
| [owner/san_luoi_pc_ngay.jpg](/Users/macstudio/hp-world-work/jobs-out/DACAU2BFORFU/owner/san_luoi_pc_ngay.jpg) | 1280×720 DPR1 → 1280×720, 10:00, L10 | `5b37493c7603cd612e4e165dabcf1be918acdc7269e19844d9d33251aef70c75` |
| [owner/san_luoi_phone_ngay.jpg](/Users/macstudio/hp-world-work/jobs-out/DACAU2BFORFU/owner/san_luoi_phone_ngay.jpg) | 390×844 DPR3 → 1170×2532, 10:00, L9 | `7606735b84ffcd39853e3ac302bafb062c268089be08f241c6ae9a3f4a4bf396` |

Đã mở xem trực tiếp cả hai ảnh: không còn tên Bác Toàn cắt mép trái hoặc tên Bác Trực trong nền sân. Capture ghi 24 NPC/36 material tên-bảng đều ẩn trong trận và trả đúng trạng thái sau destroy. Điểm 5–3 là trạng thái dựng từ sim bằng input hợp lệ cho ảnh tĩnh; không coi ảnh offline là bằng chứng mạng. Sân/camera không đổi. Giữ gate lịch sử: **cần chủ dự án duyệt 3 ảnh sân trước khi phát hành**.

## Test oracles updated

Không cập nhật assertion/oracle nào ngoài WRITE_SET.

## Incidental

`tests/e10_hermetic_census.test.mjs:40`: thêm **1 dòng metadata**, khai báo negative control Git bất biến của test nhãn mới. Lý do: file mới có bounded git show để chạy fails-on-base; không thay assertion hay quy tắc census, tổng incidental ≤10 dòng.

## Dọn dẹp và giới hạn thao tác

Đã chờ selector, capture và toàn bộ control base kết thúc; xóa cây TMPDIR riêng `/Users/macstudio/hp-world-work/tmp/DACAU2BFORFU` (gồm snapshot base, profile/scratch và fixture còn lại). Xác nhận đường dẫn không còn tồn tại; `cleanup.json` ghi kiểm tra PID selector đã thoát và danh sách thư mục cấp đầu trước khi xóa. Cleanup giới hạn ở cây riêng của job, không theo symlink dependency sang node_modules dùng chung.

Không push/deploy/release, không restart server đang chạy, không cài/fetch gói, không Meshy, không child agent, không đọc credential/auth home. Server fixture của test mới và capture đều do lượt này mở, chỉ localhost/cổng tự cấp và tự đóng; các test negative deployment dùng stub wrangler của repo. Meshy: 0 clip, 0 credit.

STATUS: GO
