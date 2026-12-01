# NX09 — giữ bracket cẩu trong vùng màn hình dọc

Sửa HUD trong `crane.js` và CSS riêng của cẩu. Regression mới đạt 3/3; bài G3c hiện có, được tăng coverage, đạt 1/1 với 37 mẫu. Cả hai không skip/cancel. Bốn góc vẫn có số, giữ target/camera và các mức chấm điểm gốc. Selector cuối không có lỗi mới; năm tệp lỗi kế thừa đã đối chứng cùng dispatch. Bằng chứng nghiệm thu/teardown owner được chốt sau khi chạy checker.

Dispatch thực tế: `ee45d44a47a24c3d689c6db51b9b64ae5e7aff2f`, commit gốc của bản sao hộp. Task tham chiếu noibo `cb226077e55c5bffcbf6931bd55fbacf8d1c63ab`; SHA này không được giả làm HEAD trong hộp. Bắt đầu lưu bằng chứng 2026-11-08 17:00:33 UTC. Đã đọc primer, CLAUDE.md, phần G3c của KNOWLEDGE.md, PORT_DESIGN, D5_excerpt và browser_recipe; `sha256sum -c SHA256SUMS` trong `/work/attach/NX09-in/` đạt 2/2. Không sửa KNOWLEDGE.md.

## Nguyên nhân và phép tính

Red chạy trước sửa runtime/checker: `base-test.log` có 2 test thực thi, 1 pass / 1 fail, 0 skip/cancel; lỗi đúng `portrait-controls corner-1 clipped outside stage`. `base-existing.log` dùng bài G3c cũ nguyên byte, fail cùng assertion sau bốn case. Mười một hash target đều khớp dispatch (`dispatch.json`, `red-source-hashes.json`). Bootstrap và regression mới được chép sang cây dispatch riêng trước sửa mã.

Red cuối dùng đúng test/helper cuối trên cây dispatch: `base-final-hud.log`, 3 thực thi, 2 pass / 1 fail, 0 skip/cancel, cùng lỗi corner-1. `final-hud-regression-hashes.json` chứng minh sáu tệp test/helper giống working tree và 11 target cũ trong cây dispatch vẫn nguyên byte. Không restore base lên working edits.

CDP logpoint trên mã gốc, không sửa source (`base-logpoints.json`): trước lazy CSS, cache đo stage rộng 390 px, `area.right=382`; span số đo 10,1875 × 19 px, chọn `left=371,8125`. Sau CSS, stage và overlay có cùng viewport origin `(12,138)`, kích thước 366 × 374; padding/border/scroll bằng 0, transform `none`; corner thật 24 × 24. Clock replay vẫn 200 ms và cache chỉ xét phase/order/layout, nên bỏ qua CSS load và resize trong cùng breakpoint.

```text
Mép phải corner thật = overlay.left + cachedLeft + renderedWidth
                     = 12 + 371.8125 + 24 = 407.8125 px
Mép phải stage       = 12 + 366 = 378 px
Tràn                 = 407.8125 - 378 = 29.8125 px > 0.5 px
```

Đây là cache kích thước trước CSS; phép chiếu/camera không cần thay. Toggle camera trong khoảng <100 ms cũng giữ các nhãn của pose trước vì chưa có invalidation. Ma trận còn đo host `translate(3px,5px) scale(1.125)`: DOMRect có scale nhưng CSS left/top dùng CSS pixel, vì vậy cần quy về cùng hệ tọa độ.

## Quy tắc đã sửa

- Dùng overlay làm origin và kích thước CSS; chia kích thước nhãn và blocker DOMRect cho scale thực tế. Projection anchor, vùng clamp và blocker đều dùng CSS pixel của overlay. Giữ thuật toán ưu tiên điểm target và tìm vị trí gần nhất hiện có.
- Invalidate cache khi lazy CSS load, resize, ResizeObserver, đổi camera và visibility/text của blocker thay đổi. Chuyển động thường vẫn dùng nhịp đo 10 Hz; không cần clock tiến thêm để sửa bố cục sau rotation/re-entry.
- Reserve toàn đường đi margin-top của feedback bằng keyframe và margin hiện tại đã render. Ảnh kiểm tra từng phát hiện feedback “Chuẩn!” che 8 px của corner 1; `assertTransientClear` giữ lỗi này thành assertion và kiểm thêm khi animation kết thúc tự nhiên. Không đổi animation chung.
- Offset/predictor portrait wrap trong hai cột, font vẫn 12 px. Landscape gauge giữ font 11 px, line-height 14 px, hết phần lấn controls 4,5 px. Giữ hint row, slider/stick và controls tối thiểu 44 px.

Chỉ có HUD measurement/layout trong hai runtime file. Camera `setView`, projection fallback, input mapping T-STICK-SLIDER, renderer/world/main, frame/props/appearance, PORT_DESIGN, shared physics/scoring, recorder và replay fixtures không đổi. `boundary-hashes-final.json` kiểm 17 ranh giới nguyên byte, gồm riêng ba đoạn camera/project/input trong file cẩu. Không API gameplay mới; enabled mặc định OFF giữ nguyên.

## Ma trận đo và quan sát ảnh

Raw trước assertion: `base-final-hud/rects.json`, `final-hud/rects.json`; tổng hợp `rect-matrix.csv` có 1.632 dòng dữ liệu, `rect-summary-hud.json` có từng mẫu. Mỗi mẫu lưu DOMRect stage/overlay/label/container/blocker, border/content size, scroll, transforms, canvas buffer, camera pose và tọa độ world/NDC projected của bốn target.

Rect dưới đây theo viewport pixel, dạng `[left,top,right,bottom]`, chưa làm tròn trong JSON:

| Case | Stage | Corner lỗi trên base | Corner tương ứng cuối |
|---|---|---|---|
| Portrait 390×844 | [12,138,378,512] | #1 [383.8125,173,407.8125,197] | #1 [190.90625,254,214.90625,278] |
| Landscape 844×390 | [12,138,832,230] | #2 [837.8125,173,861.8125,197] | #2 [549.296875,182,573.296875,206] |
| PC 1280×720 | [12,138,1268,604] | #2 [1273.8125,173,1297.8125,197] | #2 [659.4375,318.453125,683.4375,342.453125] |

Regression cuối có 68 mẫu: 50 outside, 18 cab; day/night, controls/mid-lift/touchdown, predictor bật/tắt theo rank; repeated rotation và resize cùng breakpoint; translated/scaled host; camera Three thật và injected `camera.project` dùng đúng cùng camera/pose. prepareCase ép outside, sau đó test dùng `control`/`pump` thật, assert camera `cab` rồi `outside` trước resample. Outside luôn chạy `assertCraneLayout` gốc, tolerance 0,5 px. Cab kiểm visibility/depth projection và stage/obstacle bounds thực, không giả pose outside hoặc bắt toàn container phải nằm trong view cab.

Tất cả nhãn cuối có overflow 0 px, blocked placement 0; kích thước control nhỏ nhất trong ma trận là 56 × 44 px. Bốn góc vẫn 24 × 24, số 1–4 và grade/target như cũ; predictor không che container; các label không che nhau, gauges/controls/container/feedback.

Đã xem trực tiếp ảnh full và crop trước/sau portrait/landscape/PC, portrait night và touchdown ngoài/cab. Ảnh base thấy bracket bị cắt ở mép và readout đè nhau. Ảnh cuối chữ gauge/readout rõ, đủ hint và controls; feedback có khoảng trống với bracket. Danh sách ảnh/hash và quan sát tại `visual-review-hud.json`. Ảnh cuối nằm trong `final-hud/`; các thư mục final-* cũ là các bước kiểm tra trung gian, không thay cho ảnh này.

## Replay, gate OFF, âm tính và teardown mount

Fixture g3c controls/night gốc được replay trước/sau bằng mount production và reducer hiện có. `replay-parity-hud.json`: toàn bộ event stream, mounted state, replay state và score bằng nhau; không chỉ so quality. Bản night vốn chưa hoàn tất được giữ nguyên.

| Fixture | Event | Phase | Quality | Valid |
|---|---:|---|---:|---|
| perfect | 16 | complete | 1,25 | true |
| average | 18 | complete | 1 | true |
| sloppy | 32 | complete | 0,8125 | true |
| night | 6 | travel | 1,1666666667 | false: incomplete/too_short như base |

Test default/`enabled:false`/signal đã abort dùng proxy ném lỗi nếu đọc DOM/CSS/scene/input/options còn lại: 0 truy cập, root/snapshot null và các lifecycle method inert. Bootstrap default OFF vào world lite có 720 request và 0 port request trước stage (`default-off-network.json`).

Variant âm chỉ sửa bản source tạm qua route, khôi phục cache/placement hỏng, giữ CSS cuối và camera/physics/input. `final-hud/negative.json` lưu bốn góc thật 24 px, corner-1.right=407,8125 so stage.right=378; checker nguyên byte phải ném đúng lỗi clipped ở tolerance 0,5 px. Mutation SHA256 `a14b77a2b29adb2ffa6a5cffe819c6ff64ca7f4e5c411a2aefe3128b1f2ae46d`.

`final-hud/teardown.json`: roots=0, CSS=0, props disposed; input lease 16/release16, camera lease16/restore16; dispose lần hai idempotent. Re-entry/resize xảy ra trong cùng owner, không mở browser mới.

## Một browser và nguồn đã phục vụ

Đã đọc CLI `/opt/box/game-shot.mjs` trước launch; owner khởi tạo đúng một Chromium PID510 qua helper và `g3c_shots --bridge-child`. Supervisor PID483, game-shot PID491, long settle/deadline và finish sentinel tường minh; không dùng gate --prepare 500 s. World page chuyển about:blank trước stage; chỉ một scene WebGL sống mỗi lúc. Mỗi lượt base/final tạo context/page mới, block service worker và tắt cache qua CDP.

`shared-env.sh` export G3C_SESSION, PW_REAL_PATH, PW_PATH bridge và trace; clear NODE_TEST_CONTEXT cho child runner. chromium.launch của mọi selected child nối về cùng owner, close chỉ đóng context của client và disconnect; `/json/version` kiểm owner còn sống. Native launch khác bị từ chối. `clients.jsonl` ghi cả PID/PPID/launch bridge/disconnect; `lifecycle.json` lấy mẫu native owner mỗi 10 s, toàn bộ chỉ có PID510. Không có replacement browser.

Nguồn HTTP cuối và working file khớp `final-source-hashes.json`:

| File | SHA256 cuối |
|---|---|
| js/jobs4/port/crane.js | c48dd6129e9b674fa0821775d93849246089040d1b4f3ef0d9bb39570e0fd533 |
| css/v2/port/crane.css | 540d42327b7abb8af469afd4ae293742038cb43efae52c2c81ef13f68ca56f36 |
| tools/qa/g3c_stage.html (không đổi) | 02ab06b11ee2507c6591bc1d715af9ba7bd3f706e6625556a10b165ea6803ef9 |
| tools/qa/g3c_shots.mjs (không đổi) | c8eaf069323326d34bf845f268c6ee179259a14166649cf0d32c5d2b22f33782 |

Đoạn injected camera.project nằm trong fixture riêng: nó import source production bằng URL có query, forward camera/pose và chỉ thêm projection tương đương Three. Hash HTTP source query khớp production; không camera test-only nói sai.

## Lệnh và kết quả kiểm tra

Mọi child browser dùng `source /work/evidence/nx09/shared-env.sh`; `NODE_TEST_CONTEXT` được unset. Hai lệnh target bắt buộc:

```sh
timeout 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx09_crane_portrait.test.mjs
timeout 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_layout.test.mjs
```

Kết quả cuối: new 3 pass/0 fail/0 skip/cancel (`final-hud.log`); existing 1 pass/0 fail/0 skip/cancel (`final-existing-hud.log`). Base final: 2 pass/1 behavioral fail/0 skip/cancel (`base-final-hud.log`). Một lần gọi legacy trước đó exit143/TERM, không có test verdict, nên không được tính; nguyên nhân TERM chưa xác định (`legacy-interrupted.json`), không có OOM trong cgroup. Lệnh sau và lượt selector chạy đủ, đạt như trên.

Trước selector --run đã kiểm JSON cùng base: `full=false`, 150/1195 tệp; không gọi --full. Lượt thăm dò (`selector.log`) chạy khi assertion feedback vừa được bổ sung, phát hiện overlap đã sửa; giữ nguyên log: `TEST_SELECT pass=1079 fail=12 files=150 ms=1418310 skip=18`.

Lượt cuối frozen source chạy lệnh:

```sh
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Kết quả cuối, exit1 do lỗi kế thừa: **`TEST_SELECT pass=1080 fail=11 files=150 ms=1168778 skip=18`** (`selector-final.log`, `selector-final-result.json`). New regression và existing G3c đều pass trong lượt này; 18 skip thuộc các bài cũ thiếu input/Pillow, target NX09/G3c không skip. Không có failure mới. Cả năm tệp lỗi ngoài NX09 đã tái hiện cùng failure detail trên Git worktree dispatch. Root: `base-inherited-root.log`, 24 thực thi, 21 pass/3 fail/0 skip/cancel. DOM trên cùng owner: `base-inherited-dom.log`, 12 thực thi, 4 pass/8 fail/0 skip/cancel. `inherited-comparison.json` ghi từng assertion/time-out trùng; `inherited-source-hashes.json` xác nhận năm bài test nguyên byte. Không lấy thiếu import/helper hay lỗi bootstrap làm bằng chứng kế thừa.

| Tệp lỗi kế thừa | Failure detail trùng dispatch |
|---|---|
| tests/e10_hermetic_census.test.mjs | 11 external input chưa khai báo environment contract |
| tests/gfx_xb2a_provides.test.mjs | js/gfx/street/input.js → js/gfx/kits/plan.js |
| tests/j11_phone_fit.test.mjs | css/phone.css: [data-pho-clock-well] |
| tests/v2/g17b_cups_tab_dom.test.mjs | Bốn viewport/day-night đòi class pc-btn, nhận u3-button…; timeout .v2-cups-rewards 30 s |
| tests/v2/g9_phone.test.mjs | Fleet entry title assertion; phone waitForFunction timeout 15 s |

Final REQUIRES bằng `new RegExp(regex,'m')`: 8/8 (`requires-final.json`). Ba Provides qua `timeout 10s rg -n`: mountCrane, formatCraneNumber, NX09 regression đều có (`provides-final.log`). `git diff --check` sạch. Scope proof gồm `git diff --name-only "$DISPATCH_BASE"`, `git ls-files --others --exclude-standard`, sau đó `git diff --stat "$DISPATCH_BASE"`; tổng 10 đường dẫn đều trong allowlist (`scope-prestage-commands.txt`, `scope-staged-commands.txt`, `scope-staged.json`).

`timeout 120s node tools/ci_brand_grep.mjs --json` exit1 cả dispatch/final, output giống byte: hai hit cũ `js/gfx/lod/horizon_data.js:1556` (SHELL), `js/gfx/profile.js:4` (iPhone). Changed-file hits=0 (`brand-boundary.json`, `brand-report-final.json`). Không sửa file ngoài scope để làm xanh brand toàn repo.

## Commit và nghiệm thu

Commit triển khai `b482932fa4cdea7b327c597826cb404912c8036a`: subject `NX09: giữ bracket cẩu trong vùng màn hình dọc`, trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Không rewrite/push. Lượt selector trước khi box dừng đạt `TEST_SELECT pass=1080 fail=11 files=150 skip=18`; NX09 và G3c đều pass, 11 failure thuộc 5 tệp kế thừa đã tái hiện trên dispatch.

Sau khi box dừng các tiến trình nền, chạy lại riêng NX09 không có `G3C_SESSION` cho kết quả 1 pass/2 fail: cả hai fail ngay tại assertion bắt buộc owner CDP ở dòng 29 và 124 (`accept-recovery-no-session.log`). Đây là lỗi môi trường teardown, không phải verdict hình học; test phải dùng đúng shared owner theo task nên không thể đổi thành fallback độc lập mà vẫn trung thực. Owner/server cũ cũng đã trả `ECONNREFUSED` (`session-trace-summary.json`, `lifecycle.json`). Vì không còn phiên được phép để chạy lại browser gate sau khi box dừng, report kết thúc PARTIAL. Lệnh `node /work/attach/primer/accept_check.mjs --tag NX09` chạy sau đó và đạt các gate áp dụng cho PARTIAL (`accept-recovery.log`, `accept-recovery.json`); checker không chạy GO-only test selector.

## Giới hạn và ghi chú tích hợp

Chromium CPU SwiftShader chỉ chứng minh layout/chức năng, không đo FPS/frame-time/performance hoặc khẳng định hardware QA. Stage ghi rõ G14 double, chưa phải chứng nhận game/world/online trả công. Không thay renderer/world/camera.setView nên tools/diag.mjs và GPU tour không phải gate của HUD package; không chạy chúng trong hộp hay giả bằng chứng host.

Không asset/key/download/npm/pip, không push/deploy, không tác tử con, không sửa config/shared frame/KNOWLEDGE. Báo cáo này chứa note append-ready để integrator nối cuối KNOWLEDGE.md khi merge.

## NX09 (2026-11-08)

HUD cẩu phải đo sau lazy CSS trong CSS pixel của overlay; chuyển DOMRect về cùng origin/scale trước clamp. Cache theo clock replay không được giữ qua CSS load/resize/camera/blocker changes dù clock chưa tiến 100 ms; blocker feedback động phải reserve cả đường animation. Stage/checker và tolerance 0,5 px giữ nguyên. Camera/physics/scoring/recorder và D5 T-STICK-SLIDER không đổi; portrait wrap nhãn/font12, landscape giữ font11 với line-height14. Regression NX09 dùng production mount, shared CDP owner, ma trận ngoài/cab/rotation, replay parity và negative restored-placement. KNOWLEDGE.md vẫn read-only trong box này.

STATUS: PARTIAL: shared-CDP owner đã bị box dừng trước lượt nghiệm thu hậu xử lý; regression NX09/G3c đã PASS trong phiên owner cuối, nhưng không thể tái chạy browser gate sau teardown
