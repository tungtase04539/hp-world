# DACAU2BFOR — Gộp lại sân lưới đá cầu cho phát hành 2b

Đã gộp đầy đủ bản B/BF đã duyệt, giải quyết 7 xung đột và giữ các sửa của base mới. Bộ kiểm thử bắt buộc đạt **163/163**; hồi quy mới đạt plain/preload và thất bại đúng 3/3 trên snapshot BASE. Raw selector còn 72 sự kiện lỗi nền cùng 1 lỗi E10 đã sửa; không còn lỗi mới chưa xử lý hoặc file đỏ chưa phân loại.

Nhánh job: `mac/DACAU2BFOR`. Base bất biến: `7b4952a4e2effc4f29440335b19ee3c1775c1ec5`. Merge code: `a7f5931f8c8d3eca799bde110f48cb4eb23127af`, hai parent là base ghim và `142f451aaae130ad50156191138c7ef1b1c9a22f`. Commit census tiếp theo: `e912afe08`. Đây là gói cho **release 2b**, không đổi phạm vi sang release 2.

## Đầu nhánh được gộp

Đã chạy ĐẦU TIÊN `git merge --no-ff fix/DACAU2BF`; Git trả `Already up to date.` Ref này thực tế là `f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43`, cùng dispatch base của BF, không chứa các commit sửa đã duyệt. `mac/DACAU2BF` là đầu thật `142f451aa`, có merge B, sửa offline/Xa/camera, chỉnh fit hai cột và báo cáo đã duyệt. Vì vậy đã chạy `git merge --no-ff mac/DACAU2BF`, không sửa ref của job khác. `merge.log`, `merge-ref-proof.json`, `conflicts-before.patch`, `merge-commit.log` giữ bằng chứng. Không diff với ref noibo cũ.

## Xung đột và cách ghép

Đủ **7 tệp**, không còn unmerged entry hoặc conflict marker:

| Tệp | Quyết định giữ cả hai phía |
|---|---|
| `js/act3d/shuttle.js` | Giữ Map nhãn, `hideNpcLabels()` mỗi frame, nhãn người nhận trong HUD và cleanup receiverLabels của AFU; thêm `walkIn`, `viewSide`, WALK 3m/s và `setSide` của B. Không bỏ tăng kích thước/trail điện thoại của noibo. |
| `js/shuttle/controller.js` | Giữ `gateObserver.disconnect`, sàn pause từ sim/input được nhận, clamp/log input và lifecycle disconnect của noibo; bổ sung bind/getter/delegate pause/resume/leave/destroy cho extensionSession của B. |
| `tests/j13a_allocation.test.mjs` | Union danh sách loại khỏi census **cờ**: giữ shuttle_skin và thêm shuttle_net/shuttle_duo; giữ nguyên trần 220KiB và assertion allocation. |
| `tests/nx39_board_payload.test.mjs` | Cùng union, không tăng giới hạn byte cờ. |
| `tests/pages/rgclean3b_slice.test.mjs` | Giữ mọi pin/auth guard mới, C và M4; thêm đúng row B. Strip C trước B để kiểm chặt cả vị trí lẫn nội dung. |
| `tests/pages/rgclean3d_slice.test.mjs` | Cùng union B/C/M4, không repin SHA hoặc bỏ kiểm chữ. |
| `tools/pages_manifest.json` | Thứ tự B → C → copy A, mỗi row đúng một lần, nguyên glob/why; giữ toàn bộ include và policy khác. |

Các merge tự động ở protocol/net/gateway/shared sim/LIFE đã được kiểm lại bằng gate. `soloLifeWalletRef` vẫn có đúng một export; `css/ui3/shuttle.css` và `js/ui3/act-hud-shuttle.js` nguyên byte base. Giữ CAPS.M4=128, M4_ENTER=50, M4_CAPS=100, MATCH_INPUT=0x15, MATCH_STATE=0x8b cùng SHUTTLE2=64, action40–43, event90–94; không trùng số, PROTO_VERSION vẫn 1.

## Hành vi đã duyệt được giữ

- Ngoại tuyến L9/L10 dùng factory net được đăng ký, clear nhận đủ sáu sao/6 credit 500đ; receipt lặp và reload không trả lại tiền. Vẫn dùng ví chung đã sửa ở noibo.
- Chơi đôi lấy vị trí người nhận phía authority, tính Xa bằng cùng hàm net, đóng băng cửa sổ và truyền bit15; Xa ×0,8, bổ Chuẩn ×0,7, client/server có cùng cửa sổ. Client không khai điểm/thắng/Xa để nhận thưởng.
- Camera/HUD của BF giữ vị trí sau baseline 4m, cao4m, nhìn lưới1,5m; PC vertical FOV50°, phone fit hai cột với FOV thực121,540300° ở390×844. Đây là projection đã duyệt của BF, không tuyên bố vertical66° hoặc khớp từng pixel design.
- Mode net ẩn chip địa điểm/toast pin khi chơi. Giữ daily12 mẫu, 3 lượt, 1.500đ/10XP lần đầu; rally30 chạm thật500đ; net600/300đ chỉ khi ≥11 điểm và ≥90s; trần chung4.000đ/ngàyVN. Không có migration hoặc API tiền mới.

Sân giữ nguyên **garden (−7;110,5), yaw15°**, sân10×5m, vùng trống12×7m, lưới1,5m; header base44 trong module generated là provenance phép đo B cũ. Lượt này chụp lại trên runtime mới, không nhận kết quả cache cũ là phép đo mới và không sinh lại tọa độ.

## Kiểm thử

| Gate | Kết quả |
|---|---|
| Sau resolve: wire + regression B + regression remerge | 7/7 (`merge-wire-new.log`) |
| Tất cả `tests/shuttle/*.test.mjs`, `server/test/shuttle*.test.js`, server LIFE, act_style_a, hai Pages slice, preload | **163/163**, không skip/cancel (`required-gates.log`) |
| Tất cả B, Node plain, gồm test remerge mới | **25/25** (`b-gates-plain.log`) |
| Regression remerge mới preload riêng | **3/3** (`remerge-new-preload.log`) |
| Cùng byte regression mới trên toàn bộ source snapshot BASE độc lập, plain và preload | **0/3 ở mỗi mode**, không source override; chỉ chép thêm đúng file test mới (`remerge-raw-base-*.log`, `remerge-raw-base-proof.json`) |
| Negative control đọc ba source BASE từ Git trên candidate | **0/3 mỗi mode**, đúng bind session / setSide / include copy_b (`remerge-base-*.log`) |
| Census thêm row mới, plain và preload | **3/3 mỗi mode** (`e10-candidate*.log`) |
| ESM syntax | **46 JS/MJS**, `node --input-type=module --check < file`, 0 lỗi (`syntax-final.json`) |
| Linking | **17/17 module client** trên browser PC lẫn phone; **5/5 module server** native (`browser-imports-*.json`, `server-imports.log`) |
| UiText và brand | B UiText gate xanh trong bộ163; brand exit0, 0 hit/65 content file (`brand.log`) |

Lệnh gate bắt buộc (chỉ phạm vi liên quan):

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFOR timeout 20m node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/shuttle/*.test.mjs server/test/shuttle*.test.js server/test/life.test.js tests/act_style_a.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3d_slice.test.mjs
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFOR timeout 10m node --test --test-concurrency=1 tests/shuttle/b_*.test.mjs
DACAU2BFOR_SOURCE_REF=7b4952a4e2effc4f29440335b19ee3c1775c1ec5 node --test tests/shuttle/b_remerge.test.mjs
DACAU2BFOR_SOURCE_REF=7b4952a4e2effc4f29440335b19ee3c1775c1ec5 node --import ./tests/net/register.mjs --test tests/shuttle/b_remerge.test.mjs
```

Test mới self-register ở statement đầu, repo imports đều dynamic. Đã chép nguyên byte file test mới vào snapshot source BASE độc lập rồi chạy cả plain/preload, không đặt DACAU2BFOR_SOURCE_REF: cả ba ca đều đỏ đúng assertion yêu cầu; không sửa source BASE. Negative control bổ sung chỉ đọc controller/world và manifest từ Git bất biến, không thay file candidate. Ca WALK kiểm bước ≤0,3m/100ms, đổi phía không teleport, nhãn material mới vẫn ẩn và được phục hồi khi thoát; ca controller kiểm cả hook B và sàn clock SHUTTLEFIX1.

## Regression selector và đối chứng BASE

Lệnh bắt buộc, timeout125 phút cho cả thời gian chờ slot:

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/DACAU2BFOR timeout 125m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7b4952a4e2effc4f29440335b19ee3c1775c1ec5 --run --test-timeout 180000
```

Plan đầu: **895/2034 tệp, full=no**, 51 tệp đổi tại lúc khởi chạy. `TEST_SELECT_WAIT 1 slot=1/6` được chờ bình thường. Không chạy full suite; SELECTOR_FULL_SKIPPED không áp dụng. Test browser có sẵn được selector chọn vẫn chạy headless (gồm các viewport origin/phone thật trong log); các test mới chỉ dùng Node. Lượt bắt buộc giữ nguyên kết quả thô:

```text
TEST_SELECT pass=10298 fail=73 files=894 ms=4542285 skip=37
```

Kiểm tra bổ sung sau khi thêm row census (không chạy lại phần trùng đã có kết quả):

```text
15 tệp selector chọn thêm + E10 đã sửa: 136 đạt / 2 fail nền (NX20: parent + G5b), không skip; E10 riêng plain/preload 3/3 mỗi mode
```

Plan cuối sau khi thêm báo cáo và row census: **910/2034 tệp, full=no**, 53 tệp đổi. Đủ15 tệp chọn thêm đã chạy ở lượt delta; không còn tệp ngoài kết quả selector/delta, trừ đúng Darwin quarantine đã nêu (`test-select-final-plan.json`, `test-select-coverage.json`).

`test-select.log` và `test-select-plan.json` giữ toàn bộ kết quả. Chi tiết phân loại cuối ở `selector-classification.json` và các log base/current nêu dưới; không gọi selector đỏ là xanh.

- E10 đầu lượt: lỗi của test mới do thiếu khai báo negative-control Git; đã thêm đúng một row registry, sau đó E10 plain/preload xanh. Lượt delta chạy15 tệp selector chọn thêm cùng E10: root45 đạt/2 fail, other91/91; hai fail là NX20 parent + G5b số thực và lặp trên base (`base-nx20.log`). Plan row census chọn92 tệp, 77 tệp còn lại đã có trong lượt bắt buộc. Không sửa assertion census.
- NX86: bốn fail cùng `dlsym(RTLD_DEFAULT, prctl): symbol not found` trên candidate/base (`base-root.log`): **base/env**. E10 trên raw BASE đạt.
- V2 offGraph (G3a/G3c/G4a–e/I1e): chạy lại cùng file trên BASE và candidate, cùng guard/frozen-computed-edge nền; xem `base-v2-reds.log`, `current-v2-reds.log`, `offgraph-proof.json`.
- G5b legacy snapshot: base/candidate cùng lỗi số thực của fixture, ví dụ −0,7253087079993067 so −0,7253087079993069; không đổi tolerance hoặc fixture. `v2-failure-comparison.json` xác nhận toàn bộ error block của10 file V2 trùng byte sau chuẩn hóa cwd/timing. Một lượt chẩn đoán G5b riêng dùng `--test-force-exit` để thoát handle của fixture (`base-g5b-force.log`); lượt selector và đối chứng V2 chính không dùng cờ này.
- I1e smoke: base và candidate cùng `ENOENT scandir /proc` (`base-i1e.log`, selector). Fixture để lại cha/con detached; chỉ SIGTERM bốn PID tự tạo sau kiểm ancestry tới shell và cwd trong worktree, từ lá lên cha. Receipt trong `selector-process-proof.json`, `selector-fixture-cleanup.json`, `base-i1e-process-proof.json`, `base-i1e-fixture-cleanup.json`. Không signal process khác hoặc theo tên/port; không thêm force-exit vào selector.
- Pages build: cùng base lỗi `assets/art/cde/D_portrait_man_ga.webp`, kích thước10650 khác oracle42648; CIFIX127 cùng base không tìm được callback ENTRY1OR đã đổi tên (actual0/expected1). `base-pages-initial.log` giữ lệnh và assertion. Đây là lỗi nền, không sửa ảnh/oracle khác phạm vi.
- Toàn bộ file đỏ của selector và bằng chứng phân loại:

| File | Sự kiện fail | Phân loại / nguyên nhân | Bằng chứng |
|---|---:|---|---|
| `server/test/i1a_economy.test.js` | 1 | base/env: Cùng ENOENT mkdtemp đường dẫn Linux /work/i1a-restart-; không tạo hoặc sửa /work trên Mac. | `base-i1a.log` |
| `server/test/i1e_internal.test.js` | 1 | base/env: Cùng ENOENT đọc /proc/self/task/PID/children trên Mac, trước startup child. | `base-server-i1e.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: Cùng fail RSS ở ca sạch; hai ca tiêm đã quan sát đúng fault nhưng replay control chạm RSS làm verified=false. Error blocks chuẩn hóa trùng. | `base-nx140.log, current-nx140.log, nx140-failure-comparison.json, nx140-resource-proof.json` |
| `tests/e10_hermetic_census.test.mjs` | 1 | đã sửa: Thiếu row khai báo Git negative-control của test mới; thêm đúng một row; E10 đạt plain/preload và trong lượt delta. | `e10-candidate.log, e10-candidate-preload.log, selector-census-delta.log` |
| `tests/nq/nq13_integration.test.mjs` | 1 | base: Cùng hai offGraph unknown; assertion/error block chuẩn hóa trùng base. | `base-nq13.log, nq13-failure-comparison.json, offgraph-proof.json` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Cùng bốn lỗi prctl không có trên Darwin. | `base-root.log` |
| `tests/pages/build_pages.test.mjs` | 1 | base: Cùng asset D_portrait_man_ga.webp actual10650/expected42648. | `base-pages-initial.log` |
| `tests/pages/cifix127_entry_manifest.test.mjs` | 1 | base: Cùng oracle callback ENTRY1OR actual0/expected1 ở top-level. | `base-pages-initial.log` |
| `tests/v2/g3a_isolation.test.mjs` | 2 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g3c_isolation.test.mjs` | 2 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g4a_isolation.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g4b_isolation.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g4c_isolation.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g4d_isolation.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g4e_isolation.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/g5b_integration.test.mjs` | 1 | base: Cùng sai khác số thực của legacy fixture; error block chuẩn hóa trùng. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: Cùng ENOENT scandir /proc trên Mac; đã dọn đúng dummy descendants tự tạo sau kiểm ancestry/cwd. | `base-i1e.log, selector-fixture-cleanup.json, base-i1e-fixture-cleanup.json` |
| `tests/v2/i1e_proof.test.mjs` | 1 | base: Cùng hai offGraph unknown hiện có; source và guard không đổi. Error block V2 trùng sau chuẩn hóa cwd/timing. | `base-v2-reds.log, current-v2-reds.log, v2-failure-comparison.json, offgraph-proof.json` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Cùng hai lỗi supervisor yêu cầu Linux /proc và prctl. | `base-v2-reds.log, base-v2-rest.log` |
| `tests/v2/nx21_port_isolation.test.mjs` | 34 | base: Cùng offGraph unknown làm fail consumers/mutations; source-export cùng ENOENT tools/js/mapdata.js; proof matrix fail hệ quả. Gồm parent aggregate. | `base-v2-rest.log, offgraph-proof.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: Cùng startup-hold 35s và ba lỗi supervisor Linux /proc/prctl. | `base-v2-rest.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: Cùng tám lỗi hook vì thiếu /opt/box/game-shot.mjs. | `base-v2-rest.log` |

Tổng raw selector gồm 73 sự kiện đỏ: 1 E10 đã sửa, 72 sự kiện nền; không có file chưa phân loại. Count NX21 gồm một parent aggregate cùng các ca con. Không sửa tính năng ngoài đá cầu để làm xanh.

- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env do `/proc`; CI laptop chạy lại trên Linux.

Snapshot base dùng source regular độc lập (APFS clone hoặc blob Git), private Git index/ref và đọc object store dùng chung qua alternates; không symlink CSS/source candidate, không đổi common Git config/core.worktree hoặc ref job khác. Raw snapshot ban đầu có status sạch; `base-snapshot.json` lưu receipt. Mọi scratch kiểm thử ở TMPDIR của job được dọn khi xong; source view chỉ dùng cho bằng chứng rồi dọn, không phát hành/commit.

## Ảnh Metal và gói chủ dự án

Chụp mới bằng `node tools/qa/gpulock.mjs run -- node E/capture_remerge.mjs`, headless Chrome, HTTP cổng0, chỉ localhost; **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. PC1280×720 DPR1/TIER2; phone390×844 DPR3/TIER1; ngày10:00 và đêm22:00. Không có page error. `owner-capture-final.log`, `owner-evidence.json` là lượt cuối. Harness cục bộ bổ sung MIME SVG đúng để biểu tượng được chụp đầy đủ; không sửa asset hoặc runtime icon.

Có đủ ba ảnh sân yêu cầu, ảnh hai client Chơi đôi, contact sheet bốn frame và `tom_tat.txt` **7 dòng tiếng Việt**. Hai client dùng PGlite/authority/codec thật, score5–3 ở hai phía và câu nhanh “Đẹp lắm!”. Đây là bằng chứng client/authority cục bộ, chưa là kiểm thử WebSocket/WAN thật.

Bốn frame chủ động gọi toast địa điểm: chip và toast đều invisible; bảng điểm/meta/menu hiện đủ. Hai cột không bị cắt: gutter nhỏ nhất17,7357px phone /60,4536px PC. Đã mở xem ảnh cuối. Ví/minimap không che meta/nút pause. **Finding chỉ báo cáo theo spec:** khung PC ban ngày còn nhãn NPC nền (Bác Trực), trong đó Bác Toàn bị cắt ở mép trái; không sửa global HUD/stacking của AFU. Không tuyên bố toàn bộ world-label đã sạch.

MAC_ATTACH lượt này chỉ có primer và hai đặc tả, không có payload design Net-Phone/AB5/AB7; không dựng lại hoặc gọi ảnh design cũ là ảnh mới. Camera/spacing BF được giữ, kiểm bằng geometry và ảnh runtime mới.

**cần chủ dự án duyệt 3 ảnh sân trước khi phát hành**.

Một gói `E/owner/`, SHA-256 lượt cuối:

| File | Byte | SHA-256 |
|---|---:|---|
| `choi_doi.jpg` | 166392 | `e008c2980fed9175c3ca0caaa9ff883f4b07db2060ef902847c2b84f4b8c7c8b` |
| `san_chi_tiet_B3.jpg` | 178287 | `ea8aeb6fa552589a91a0e5198addc57d5e3a2d7a653fd7bf74128e25cca1bd22` |
| `san_khoi_B2.jpg` | 225030 | `ed7d03726de10d2f0dc4f3812dad18e4e570142a5828f6eb15d1888b07b907c1` |
| `san_luoi_ngay_dem.jpg` | 1443440 | `416919b350253fcf6f3cbe53c8f41850a5af3d0e7a149287de90dbae034eaa14` |
| `san_vi_tri_B1.jpg` | 167103 | `386f5b4e607e3af4cfa847c8af6136fad4561c4df9309765b02ec7a5a9d37797` |
| `tom_tat.txt` | 581 | `612dc6d2c6050e9d4c9d33fb216145d78957ffcaa4d57f6ed495c321aed66c65` |

## Test oracles updated

Các thay đổi dưới kế thừa từ B đã duyệt hoặc resolve union theo lệnh DACAU2BFOR ngày17/11; không xóa test, không nới assertion khác. `test-oracles.patch` giữ before/after đầy đủ.

| File:line | Trước → sau | Quyết định được viện dẫn |
|---|---|---|
| `tests/net/channel_ui.test.mjs:242`,`:245` | CAPS23 →87, send/ACK thêm riêng SHUTTLE2 | DACAU2B Task5, capability cộng thêm |
| `tests/net/social_client.test.mjs:258` | CAPS23 →87 | Cùng Task5 |
| `tests/nq/nqod4_look.test.mjs:29` | SHA protocol trực tiếp → kiểm đúng một lần ba block B rồi strip trước SHA cũ; roleplay/codec giữ nguyên | DACAU2B Task5 |
| `tests/shuttle/a_ui.test.mjs:59` | Byte mount toàn phần → đảo đúng bốn circle hooks rồi so byte cũ; emote/character pin giữ nguyên | DACAU2B Task6/R16 |
| `tests/pages/rgclean3b_slice.test.mjs:342`,`:347` | Có C/A/M4 → union B/C/A/M4, exact row/why/vị trí và pin cũ | DACAU2BFOR yêu cầu include-list unions; B Task4/5, C Task3 |
| `tests/pages/rgclean3d_slice.test.mjs:232`,`:247` | Cùng union, không đổi SHA | Cùng quyết định |
| `tests/j13a_allocation.test.mjs:5`, `tests/nx39_board_payload.test.mjs:29` | Danh sách3 shuttle file →5, giữ220KiB | Merge B đã duyệt và giữ census C của noibo |
| `server/test/nx168_authority_context.test.js:64` | Thêm đúng một điểm kiểm WS eligibility trước reward transaction | DACAU2B Task5 authority |

## Incidental

- `tests/e10_hermetic_census.test.mjs:39`: **1 row** khai báo `DACAU2BFOR_SOURCE_REF` tùy chọn, fail nếu thiếu Git pin, normal test không cần lịch sử. Phát sinh chỉ vì test mới tồn tại; không đổi logic assertion.
- Kế thừa merge B: row authority1 dòng, hai dòng byte-census và include manifest4 dòng. Tổng8 dòng logical /10 dòng patch thêm-xóa của nhóm incidental, giữ toàn bộ kiểm khác.

## Ngoài WRITE_SET (cần thiết)

Lệnh merge đầu đã ủy quyền tích hợp toàn bộ gói B/BF, gồm các tệp tự gộp không có conflict. Để đối chiếu WRITE_SET theo từng tệp, danh sách bên dưới gồm phần kế thừa đó và hai bổ sung mới (census/KNOWLEDGE); không có sửa tính năng khác ngoài gói. `merge-scope.json` giữ danh sách máy đọc được.

| Tệp ngoài danh sách explicit | Lý do cần thiết |
|---|---|
| `KNOWLEDGE.md` | Kế thừa ghi chép B/BF và thêm mục remerge theo CLAUDE.md. |
| `content/shuttle/copy_b.json` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `css/ui3/shuttle-modes.css` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `docs/DACAU2BF_REPORT.md` | Báo cáo lịch sử của gói B/BF đã duyệt; giữ nguyên để truy xuất. |
| `docs/DACAU2B_REPORT.md` | Báo cáo lịch sử của gói B/BF đã duyệt; giữ nguyên để truy xuất. |
| `js/act3d/shuttle_duo.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/act3d/shuttle_net.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/life.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/net/net.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/net/remote_avatars.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/protocol.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/shuttle_court.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/shuttle_daily.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/shuttle_duo.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/shuttle_net.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shared/shuttle_sim.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shuttle/ext_b.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/shuttle/solo_store.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/ui3/shuttle-modes.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `js/ui3/shuttle-net2d.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/src/game/gateway.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/src/game/life.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/src/game/shuttle2_ext_b.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/src/social/index.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/src/social/shuttle_duo.js` | Tích hợp hành vi sân lưới/daily/duo của toàn bộ gói B/BF đã duyệt theo lệnh merge; giữ các sửa nền mới. |
| `server/test/nx168_authority_context.test.js` | Oracle/registry kế thừa từ B đã duyệt; before/after và quyết định ở mục Test oracles updated. |
| `server/test/shuttle_daily.test.js` | Test authority daily/duo mới kế thừa từ B đã duyệt (Task4/5), kiểm thưởng/ví/codec; không phải sửa oracle cũ. |
| `server/test/shuttle_duo.test.js` | Test authority daily/duo mới kế thừa từ B đã duyệt (Task4/5), kiểm thưởng/ví/codec; không phải sửa oracle cũ. |
| `tests/e10_hermetic_census.test.mjs` | Một row census cho negative-control Git của hồi quy mới; quyền incidental17/11. |
| `tests/net/channel_ui.test.mjs` | Oracle/registry kế thừa từ B đã duyệt; before/after và quyết định ở mục Test oracles updated. |
| `tests/net/social_client.test.mjs` | Oracle/registry kế thừa từ B đã duyệt; before/after và quyết định ở mục Test oracles updated. |
| `tests/nq/nqod4_look.test.mjs` | Oracle/registry kế thừa từ B đã duyệt; before/after và quyết định ở mục Test oracles updated. |
| `tools/qa/shuttle_b_capture.mjs` | Công cụ đo/chụp thuộc gói B/BF đã duyệt, cần tái lập hình học và bằng chứng. |
| `tools/shuttle/measure_court.mjs` | Công cụ đo/chụp thuộc gói B/BF đã duyệt, cần tái lập hình học và bằng chứng. |

Không push/deploy/release, không restart dịch vụ có sẵn, không network fetch/Meshy/install, không đổi ASSETS_SHA, không child agent. Chỉ commit nhánh job; E/ không được track. Meshy: 0 clip, 0 credit.

STATUS: GO
