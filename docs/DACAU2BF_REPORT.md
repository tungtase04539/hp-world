# DACAU2BF — sửa sân lưới, offline và Chơi đôi

Ngày 17/11/2026. Nhánh `mac/DACAU2BF`; base duy nhất `f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43`. Mã sửa: `aa4e53ce8`, camera/QA cuối: `8ef759715`; merge DACAU2B: `098a5dab2`. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/DACAU2BF`. Đã đọc CLAUDE.md, phần KNOWLEDGE liên quan, spec/báo cáo B và các thiết kế/TEXT_RULE qua MAC_ATTACH. Đây là một lượt sửa cục bộ; ảnh sân vẫn cần chủ dự án duyệt trước phát hành.

## Gộp nhánh và giữ hợp đồng nền

Đã thực hiện `git merge --no-ff fix/DACAU2B` trước khi sửa. Ref này trên Mac vẫn trỏ về `44a87f44e` nên Git báo already up to date. Mã B thật ở `mac/DACAU2B` (`904ef2129`); đã chạy merge-tree rồi merge nhánh đó. Thực tế có **5** xung đột, không phải 7 như dự kiến trong yêu cầu: `js/shared/protocol.js`, `js/net/net.js`, `server/src/game/gateway.js`, `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs`. `js/life_solo.js` và các tệp auto-merge được kiểm riêng. Xem `merge-tree.log`, `merge.log`.

Giữ cả hai phía: SHUTTLE2=64, M4=128; ACTION 40–43 và M4_ENTER=50; EVENT 90–94 và M4_CAPS=100; MATCH_INPUT=0x15, MATCH_STATE=0x8b. Test kiểm tất cả số trong ACTION/EVENT/CAPS/C2S/S2C không trùng, giữ Object.entries và PROTO_VERSION=1. Client/server vẫn có cả đường shuttle và M4. `js/life_solo.js` lấy nguyên byte base, đúng **một** export `soloLifeWalletRef` (§8e #143).

Các tab Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và tách hold fishing/kite được giữ. Không có diff trong `js/phone/**`, `js/hobby/**` hoặc các file Board. `server/test/life.test.js` và `tests/act_style_a.test.mjs` giữ nguyên và đạt.

## Sửa theo từng finding

1. **L9–10 offline.** `js/shuttle/solo_store.js:19` bỏ đúng chặn cứng bậc>=9. Sim net đã đăng ký qua extension A đảm nhiệm replay; unlock, receipt, paidBits, ví và save dùng luồng sẵn có. Hồi quy mới clear L9 rồi L10 offline, nhận ba sao/bậc và 1.500 đ/bậc, kiểm sáu credit 500 đ độc lập, finish lặp không trả thêm, reload giữ kết quả. Không sửa registry A.

2. **Xa trong Chơi đôi.** `netFar` dùng chung với shuttle_net: mm/ms nguyên, tốc độ WALK 3 m/s. Máy chủ lấy entity của người nhận, đổi theo yaw sân và phía chơi, tính từ điểm rơi/Tdisplay rồi đóng băng cửa sổ tại lúc phát. Bit15 của shotWord truyền `far`; talent giữ bits10–14, EVENT vẫn tám i32. `duoWindows`/`duoFlightView` dùng `netWindows` chung; receiveFlight không còn hard-code far=false. Bổ Chuẩn ×0,7 và Xa ×0,8 ghép giống nhau ở hai phía. Ca server kiểm hai phía sân, far windows 184/112/64 ms, ranh giới 65/185 ms, và di chuyển sau phát không nới cửa sổ cũ. Ca client thực thi closure receiveFlight thật, đối chiếu server replay và talent; client không được khai Xa trong kick.

3. **Camera, sân và HUD.** Net UI có `data-net=true`, meta/score/menu tách lane theo Net-Phone AB5 và DESIGN §5.2. Phone: meta (16,55), 230×56; score (80,119), 230×64; nút 44 px. PC 1280×720: meta (20,20), 320×64; score (525,20), 230×72; nút 48 px. Hint điện thoại tròn 96 px, nâng cao/ngắm có khoảng riêng; chọn ô vẫn bằng vuốt/chuột/phím, sáu nút đích hiện khi dùng keyboard focus. Copy VI/EN mới đi qua UiText.

   Camera giữ đúng vị trí số học DESIGN §6.2: sau baseline 4 m, cao 4 m, nhìn mép lưới 1,5 m, blend 600 ms. Portrait lấy 66° ngang làm sàn rồi nới phép chiếu đủ chứa sân10m/hai cột với gutter4%: THREE vertical FOV thực ở 390×844 là **121,540300°**; PC vertical50°. Bốn đầu cột cách mép ngang tối thiểu **17,7357px phone / 60,4536px PC**, ở trong khung cả ngày/đêm; helper capture chặn cột bị cắt. Đây là cách diễn giải projection của lượt BF để giữ vị trí/điểm ngắm và thấy đủ lưới, không tuyên bố vertical66° hay pixel-identical với bản vẽ. Lưới alpha đã rõ ở khoảng cách này; bỏ mip làm mất nét nhỏ và lấy UV cột từ dải đặc, không thêm draw/geometry.

4. **Chip Quán hoa.** Chỉ CSS mode net ẩn `.u3-pc-location` và toast mang biểu tượng pin trong khi có phiên net. Đã chủ động kích hoạt cả chip/toast trước bốn frame: ngày10:00/đêm21:59, phone/PC; cả hai đều invisible, bảng điểm hiển thị đủ. Không sửa global stacking trong `css/ui3/shuttle.css` hoặc `js/ui3/act-hud-shuttle.js` (hai file nguyên byte base).

Các khóa thưởng vẫn qua authority/receipt: sao offline500đ dùng `shuttle:star:<level>:<bit>`, kind `solo_life`; daily1500đ dùng `shuttle:daily:<id>:<day>`/source `shuttle_daily`, bonus `life:shuttle_daily:<day>`120s=10XP; rally500đ dùng `shuttle:duo:rally:<id>:<day>`; net600/300đ dùng `shuttle:duo:net:<matchId>:<id>`, cả hai source `shuttle_duo`. PayRepeatable giữ trần chung4000đ/ngàyVN, net>=11 điểm/>=90s,3 ván/account và2 ván/cặp/ngày. Không thêm migration hoặc đường nhận điểm/thưởng từ client.

## Kiểm thử

| Gate | Kết quả / bằng chứng |
|---|---|
| Sau merge: b_duo_wire + b_regression | 4/4; `merge-wire.log` |
| Toàn bộ gate BF, Node plain | **50/50**, 0 fail/skip; `gates-plain-final.log` |
| Cùng gate, `--import ./tests/net/register.mjs` | **50/50**, 0 fail/skip; `gates-preload-final.log` |
| Test mới trên pinned base | 0/3 pass: thiếu bit SHUTTLE2 và hai module net/duo B chưa có trên base; `regression-on-base.log` |
| Test mới trên merge trước sửa | 1/3 pass; offline trả not_available, receiveFlight chưa có helper authoritative; `regression-before-fix.log` |
| Negative control Xa server trên merge trước sửa | 0/1 pass: flight chưa có far authoritative, undefined≠true ngay assertion vị trí; `duo-far-before-fix.log` |
| Test mới trên bản sửa | 3/3 trong cả hai lượt gate; ca far server cũng đạt |
| Wire sau đổi import sang dynamic | 3/3 plain và preload; `census-register-final.log`, `wire-preload-final.log` |
| ESM syntax | `node --check` trên **44** JS/MJS thay đổi, 0 lỗi; `final-esm.json` |
| Module linking | Native sweep exit1: 22/24 imports đạt; hai đường browser life/ext_b vướng world stub Node thiếu BUILD_RADIUS. Cả **17/17 module client** import thật thành công trên browser phone và PC, gồm hai file đó; `browser-imports-{phone,pc}.json` |
| Chữ/nội dung B và brand | b_ui kiểm release UiText từng module sở hữu đạt; `brand.log`: exit0, 0 content hit/59 file |
| Plan default + phocang | Base và bản sửa cùng đúng ba finding có sẵn ở `js/nq/vase/overlay.js:52`,`:54`,`:55`; bản sửa thêm10 file phát hành và copy_b11177B, không thêm finding. Không sửa guard hoặc tệp NQ; `plan-compare.json` |

Lệnh gate BF (không phải full suite):

```sh
node --test tests/shuttle/b_*.test.mjs server/test/shuttle_daily.test.js server/test/shuttle_duo.test.js server/test/life.test.js tests/act_style_a.test.mjs
node --import ./tests/net/register.mjs --test tests/shuttle/b_*.test.mjs server/test/shuttle_daily.test.js server/test/shuttle_duo.test.js server/test/life.test.js tests/act_style_a.test.mjs
```

Test mới bắt đầu bằng `await import('../net/register.mjs')`; tất cả repo imports sau đó là dynamic. Không dùng browser trong test mới; những browser test có sẵn được selector chọn vẫn chạy headless.

### Regression selector

Lệnh bắt buộc dùng primer của host và pinned base, timeout125 phút (>=90 phút cho slot):

```sh
timeout 125m node --import /Users/macstudio/hp-world-work/jobs-out/DACAU2BF/selector-force.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 --run --test-timeout 180000
```

`selector-force.mjs` ở E chỉ thêm `--test-force-exit` cho child Node --test, đúng quyền spec B khi fixture giữ event loop. Không sửa selector/assertion/runner trong repo. Lượt đầu không force-exit giữ event loop ở I1e; đã dừng đúng cây process của lượt mình sau kiểm ancestry/cwd. `selector-process-proof.json`, `selector-old-stop.json`, `test-select-interrupted.log` giữ bằng chứng. Một script cleanup đầu gặp PID đã biến mất sau khi đã TERM ba leaf của fixture; audit lần sau ghi phần còn sống. Không signal theo tên/port hoặc process của job khác.

Plan: **874/1987 file, full=no**; `test-select-plan.json`. Slot wait `TEST_SELECT_WAIT 2 slot=5/6` được chờ bình thường. Không chạy full suite; SELECTOR_FULL_SKIPPED không áp dụng. Test mới BF được chạy riêng trong gate ở trên. Lượt selector khởi trước tinh chỉnh fit hai cột cuối; sau chỉnh camera/QA đã chạy lại đủ50 gate ở cả hai mode và chụp Metal toàn bộ gói cuối. Tên file/nhánh lựa chọn không đổi.

```text
TEST_SELECT pass=10030 fail=69 files=873 ms=3813998 skip=33
```

Selector exit1; tổng69 mục gồm67 fail và2 cancelled, tại30 file. Danh sách chính xác nằm trong `selector-failures.json`. Phân loại lỗi (không coi selector đỏ là gate riêng của BF đạt):

| Nhóm | Đối chứng / kết luận |
|---|---|
| E10 | Base/pre-existing: hai Git input ACTGEAR2 thiếu hợp đồng; raw base tái hiện, `base-root-failures.log`; không còn row của test B trong lỗi |
| ENTRY1 manifest | Base/pre-existing với include A/M4; bản sửa còn thêm row B bắt buộc theo spec. Strip đúng row B thì manifest bằng byte base (`base-source-proof.json`); không nới oracle nền |
| gfx_patch_audit, NX227 (3) | Raw base cùng static-target/WebGL2/authored-provenance assertions; `base-root-failures.log` |
| J11 + NX22 (17 ca NX22) | Base/pre-existing: desktop guard trong act-hobby.css286; NX22 chạy lại trên regular snapshot tái hiện đúng17 ca, `base-nx22-clean.log` |
| NX86 (4) | Base/env: Linux prctl/supervisor; raw base cùng lỗi trong `base-root-failures.log` |
| NX188 sample ownership (`tests/net/nx77_traffic_fixture_isolation.test.mjs`) | Transient trong selector: sample chỉ thấy1 owner. Chạy riêng **base và candidate đều đạt**, nguồn fixture nguyên byte base; `base-g5b-i1e-nx188.log`, `current-nx188-recheck.log`. Không khẳng định đã tái hiện cùng fail trên base |
| G5b legacy parity | Raw base cùng khác biệt ma trận khoảng2e-16; `base-g5b-clean.log` (fixture regular), không đổi float tolerance |
| v2 I1e | Base/env: scandir `/proc` ENOENT; raw base tái hiện trong `base-g5b-i1e-nx188.log` |
| NX07 (2), NX75 (4) | Base/env: supervisor yêu cầu Linux/proc/prctl; raw base6 fail y hệt, `base-nx07-nx75.log` |
| NX76 (8) | Base/env: `/opt/box/game-shot.mjs` không có. Raw base8/8 fail cùng startup error, `base-nx76.log`; không nhận GPU/browser pass cho các ca không khởi động được |
| Pages plans (`build_pages`, `glb_parts`), dry-run stub, CIFIX111, RGCLEAN3b/c/d/e/n; NQ13/NQCLASS2/NQDANHNHAN1/NQTT2 | Base/pre-existing: đúng ba UiText finding của vase/overlay, cả default/phocang. `plan-compare.json`, `base-census-pages.log` tái hiện; không sửa tools text guard hay nguồn NQ ngoài WRITE_SET |
| RGCLEAN3g (2 cancelled) | Raw base cùng pending Promise khi event loop kết thúc; `base-nqtt-rg3g.log` |
| NQTT1 (1), NQTT3 (3) | Raw base cùng timer/countdown/dock assertions, `base-nqtt-rg3g.log`:4 fail; không liên quan đá cầu |
| server I1a / I1e | Base/env: mkdtemp `/work/i1a-restart-*` và open `/proc/self/task/.../children` ENOENT. Raw pinned base cùng hai lỗi, `base-server-env.log` |
| server NX140 (3) | Base/env: cùng hai assertion swallowed throw/async rejection và `child-rss-ceiling` trên ARM64/Node24; raw base tái hiện đủ3, `base-server-env.log` |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env do `/proc` không có; laptop CI chạy lại Linux. Các lỗi nền trên không được sửa/nới để làm xanh lượt Mac. Không có fail trong deliverable/gate BF.69 mục của selector được giữ nguyên, gồm lỗi đã đối chứng nền/môi trường và transient NX188 có cả base/candidate rerun đạt.

Đối chứng base dùng snapshot riêng trong E, index riêng và các blob pinned f88. Lượt NX22 đầu dùng symlink trong input copy đã làm mutation ghi xuyên 95 CSS vào candidate; đã phục hồi **đúng byte HEAD**, giữ CSS BF, rồi materialize input thành regular files và chạy lại. `fixture-restore-audit.json`, `base-nx22-clean.log` là bằng chứng được dùng; không lấy lượt overlay lỗi làm chứng nhận parity. G5b cũng được materialize fixture regular trước đối chứng sạch (`base-g5b-clean.log`). Toàn bộ owner package đã chụp lại sau phục hồi.

## Ảnh Metal và gói chủ dự án

GPU thật qua gpulock: **ANGLE Metal Renderer: Apple M5 Ultra**. Phone390×844 DPR3/TIER1; PC1280×720 DPR1/TIER2. `owner-capture-post-fit.log`, `owner-evidence.json`: 0 page error. Có đủ bốn frame ngày10:00/đêm (đồng hồ thực21:59, caption làm tròn22:00). Capture dùng clock của simulator; seed L9/L10 khóa16/42 để tái hiện score5–3 và trạng thái Xa/bổ. Không có API production nhận score/winner giả.

PNG gốc phone1170×2532 và PC1280×720, kiểm trực tiếp header trong `frames-metadata.json`; ảnh so sánh được thu nhỏ để đặt cạnh nhau.

Đã mở xem từng ảnh cuối: B1 vị trí/vùng loại, B2 khối, B3 ngày/đêm, phone so AB5, PC ngày/đêm, hai client Chơi đôi và hai tab so AB7. Thiết kế attach thiếu support.js/_blob: helper đánh giá binding tại local và chỉ thay nền mờ bị thiếu bằng ảnh game của job; phần UI/cảnh minh họa Net-Phone vẫn từ design. PC dùng1280×720 theo yêu cầu BF, thay kích thước1440×900 của gói B gốc.

Hai client Chơi đôi dùng server PGlite và codec thật qua RPC localhost: rally20/quick “Đẹp lắm!”, net score5–3. Đây là proof local authority/wire, chưa phải chứng nhận authenticated WebSocket/WAN/jitter thật.

Sân được đo lại dưới gpulock: **garden (-7;110,5), yaw15°**, court10×5m/clear12×7m/net1,5m. 11.414 ứng viên xét, 11.413 loại; lý do chồng nhau: circle_4m10.701, kite10.746, collider10.025, activity_1_5m1.797, bench328. 375 probe đạt, heightRange0; bốn cạnh/hai chéo đều đi đủ100%. Không dùng fallback. `court-measurement.json`, `court-runtime.json`, `court-gpu.json`, `court-regenerated.log`; module generated tái sinh byte-identical. Header base44 trong module là provenance lịch sử B, không phải diff/regression base của BF.

**cần chủ dự án duyệt 3 ảnh sân trước khi phát hành**.

Một gói duy nhất `E/owner/`, đủ10 file; manifest `owner-sha256.json` ở ngoài gói, đã kiểm lại toàn bộ hash/byte cùng bốn khung UI trong `deliverable-audit.json`:

| File | Byte | SHA-256 |
|---|---:|---|
| `choi_doi.jpg` | 311438 | `36e3675a9ca48c5b2c68b912fd4cb3dc29d5b19ca1bd1c1dc68b00640d86a0e5` |
| `san_chi_tiet_B3.jpg` | 179765 | `ef039e5ee9ed37c5cbe6a2bd53eb370d0d26e549b7889a568e6e5775df872bb4` |
| `san_khoi_B2.jpg` | 228468 | `19786f11ae1c7bf6f1c2a3eac60cbe0788063ff0a168045084d9ac17656e4a19` |
| `san_luoi_pc_dem.jpg` | 215800 | `6e437e5b9d2a2c63f41f821787111a22c7e21fb1b0ede251ab9479869dd4b656` |
| `san_vi_tri_B1.jpg` | 177488 | `d1ffbd534e55ba1fd45a835bad1b64594243bedf24b227ac1247ecbb385d4656` |
| `so_sanh_hom_nay_choi_doi.jpg` | 208390 | `5cef0c04975851bb96c002b2fa2bc58eaa84f02909a0bfedf2a32d8e73570418` |
| `so_sanh_san_luoi_dt_dem.jpg` | 682686 | `891a3888b71586d21c8092f20608ac1af2632310eb367abdb061a62f5564a97e` |
| `so_sanh_san_luoi_ngay_dem.jpg` | 1462570 | `0b939fcba0f25e6b4762278d8b3cd98e65edd8273773b6f7c007fe9cc2853a2d` |
| `so_sanh_san_luoi_pc.jpg` | 1106383 | `d7dd25618b8132c785fcbb44fdada9dc55a9911b32321c86669e3be8b3f704b3` |
| `tom_tat.txt` | 598 | `6e1533d7d9b634a8e5d70891f1fa987100ffb1037b9fbd94a129dbfef361faa1` |

Low items: base ghim chưa có DACAU2AFU. Khung mới vẫn thấy wallet/pill dưới meta/NPC panel và minimap che nút pause trên phone/PC; một số world hint cũ còn hiện trong cảnh. Dải gợi ý net và tên ô đã tách lane. Chỉ ghi nhận các overlap HUD chung, giữ phạm vi giao cho DACAU2AFU. Không tuyên bố toàn bộ HUD sạch hoặc art pixel-identical.

## Test oracles updated

Không sửa thêm oracle ngoài WRITE_SET trong lượt BF. Các chuyển oracle sau **kế thừa từ merge B**, giữ nguyên ngoại trừ resolve giữ cả M4/base và B; liệt kê để review toàn diff so pinned base theo quyền 14/11:

| File:line | Trước → sau | Quyết định |
|---|---|---|
| `tests/net/channel_ui.test.mjs:242`,`:245` | Client CAPS23 →87, send/ACK thêm đúng bit64 | B Task5: SHUTTLE2 |
| `tests/net/social_client.test.mjs:258` | CAPS23 →87 | B Task5 |
| `tests/shuttle/a_ui.test.mjs:63`,`:69` | Mount toàn phần byte-equal → kiểm đúng bốn circle hooks rồi đảo riêng chúng trước so byte; giữ character/emote guards | B Task6, R16: receiver/kind |
| `tests/pages/rgclean3b_slice.test.mjs:342`,`:346` | Thêm đúng một copy_b row/đúng chỗ vào các include được strip trước SHA; giữ include M4 và mọi pin còn lại | B Tasks4/5; LT4V4AOR trong base |
| `tests/pages/rgclean3d_slice.test.mjs:231`,`:245` | Tương tự3b, không repin SHA | Cùng quyết định |
| `tests/nq/nqod4_look.test.mjs:29`,`:34` | Protocol exact SHA → kiểm đúng một lần ba block B non-enumerable, strip rồi kiểm SHA lịch sử; roleplay/codec vẫn exact | B Task5: wire cộng thêm |

## Incidental

BF không thêm incidental ngoài WRITE_SET. Merge B kế thừa **7 dòng** census/registry (<=10, không đổi assertion logic): `tools/pages_manifest.json:288` bốn dòng copy_b include; `tests/j13a_allocation.test.mjs:5` và `tests/nx39_board_payload.test.mjs:29` hai dòng loại hai file shuttle mới khỏi byte census **chess**, giữ220KiB; `server/test/nx168_authority_context.test.js:64` một row authority ngoài reward transaction. `base-source-proof.json`: strip đúng copy_b row thì manifest nguyên byte f88.

Fixture NX32a còn lại từ lượt selector bị gián đoạn đã được giữ tại `E/retained-nx32a-generation-7UVwXm`, không xóa temp ngoài job.

Không push/deploy/release, không đổi ASSETS_SHA, không cài gói/fetch mạng/Meshy, không child agent. Test/capture chỉ dùng localhost; selected negative deploy test dùng stub_wrangler của repo. Meshy: 0 clip, 0 credit.

STATUS: GO
