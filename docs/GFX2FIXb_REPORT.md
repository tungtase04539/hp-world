# GFX2FIXbRFUFU — báo cáo Mac follow-up, 15/11/2026

GFX2FIXb_FIX: FAIL

Đã sửa washout C3 tại bloom trước FinalPass: Weber railing/fog với height OFF tăng từ 0,164644 lên 0,701807, vượt ngưỡng 0,60 đã chốt trước khi chụp ứng viên. Đã đóng băng rain/wet và traffic clock dưới đúng QA guard; 17 regression mới xanh, gate theo manifest đạt 136/136, zero skip. Temporal C1/C2/C6 trên PC/phone đạt MAD=0. Tuy nhiên OFF vẫn vượt A/A ở C3 drizzle, C5 và một số resource/instance; không phát Provides PASS. Street settlement thuộc GFX2FIXd và không phải lý do NO-GO này.

## Snapshot và phạm vi

- Worktree `/Users/macstudio/hp-world-work/macq/wt/GFX2FIXbRFUFU`, branch `mac/GFX2FIXbRFUFU`; BASE duy nhất `d5b9cd3a89bc61d8ef2d16ba67b83446e00907c4`. Tiền điều kiện được kiểm bằng nội dung: `windowClock`, `timefreeze` lightgrid, test followup tồn tại, báo cáo incoming có FAIL. Không dùng log/ancestry/commit-id checks để xác nhận snapshot; không dùng local noibo làm diff target. [intake.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/intake.json).
- Báo cáo incoming được giữ nguyên byte so với BASE tại [GFX2FIXbRFU_previous_report.md](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/GFX2FIXbRFU_previous_report.md); các số liệu lịch sử trong đó thuộc job trước, không thay cho phép đo follow-up này.
- Owner path trong spec ghi `js/gfx/post/xb4_install.js`; file thực tế và pointer của báo cáo bàn giao là `js/gfx/xb4_install.js:393`. Chỉ sửa tham số UnrealBloomPass tại file thực tế đó; không sửa vendor, FinalPass, palette, exposure law hoặc fog.
- Runtime chỉ đổi `js/gfx/xb4_install.js` và `js/weatherfx.js`; thêm hai test thuộc `gfx_gfx2fixb_*` và fixture CLI native. Không sửa generated data, flags/profile/budget, street, assets, audio hoặc ba source-text tools. 17 file bảo vệ nguyên byte, gồm Activities tabs, Board host API v1, player hold/kite install, flags/profile/budget, daynight và traffic/sign owners: [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/contracts.json).
- Giữ gfx2 mặc định OFF. Không push/deploy/download/install/paid API, không child agents, không đọc credential/key/token/auth homes, không sudo. Không sửa KNOWLEDGE vì WRITE_SET không sở hữu; kiến thức mới và pointers ghi tại đây.

## Cách đo

Chromium native, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, qua repo gpulock với một Apple GPU lease; port 0. PC T3 1280×720 DPR1. Phone T1 390×844 DPR3, ảnh 1170×2532, drawing buffer 585×1266. Không dùng D3D11 hoặc SwiftShader cho các kết luận GPU.

Chỉ seed Math.random=314159; Date/performance/RAF native. Cùng nguồn asset local của worktree và pin `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` cho BASE/final; không thay variant hoặc repin. Scene/camera/date/hour/weather trong repo trùng MAC_ATTACH: [attach-camera-check.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/attach-camera-check.json). Mỗi cảnh settle tối đa 15s rồi 40 completed rendered frames. Temporal lấy thêm frame sau 30 và 60 render. Không mask, không nới tolerance, không retry-until-green. [evidence-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/evidence-plan.json) được ghi trước lượt ứng viên.

Tổng 142 PNG capture và bốn copy owner, giữ mọi diagnostic và failure: [frame-inventory.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/frame-inventory.json). 11/11 boot có toàn bộ source hash quan sát được khớp source tương ứng: [source-checks.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/source-checks.json). Mọi ảnh ghi glError=0. ON vẫn `settled=false`, có lỗi facade rectangle limit và asset local 404/owned-warm thiếu NPC/texture; không gọi là strict whole-scene hoặc Gate B pass. [capture-warnings.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/capture-warnings.json) giữ đầy đủ warning và street state.

Kiểm tra toàn vẹn cuối xác nhận SHA256 của 142 PNG, bốn copy owner, 11 bộ runtime sources và 17 file bảo vệ: [final-evidence-review.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/final-evidence-review.json).

## 1. C3 cloudy 07:00: đã sửa bloom

UnrealBloomPass cộng năm mip có tổng trọng số 3 rồi nhân thêm 3. Tại `js/gfx/xb4_install.js:393–400`, strength daylight được chuẩn hóa theo gain 9; smoothstep sun elevation 6°→15° giữ transition liên tục. Threshold, radius, enabled và authored bloom low-sun/night giữ nguyên. Đây là sửa ngay contribution đã được cô lập trước FinalPass; không dùng fog/LUT/exposure để bù.

Weber=`abs(Yfog−Yrail)/Yfog`, Y sRGB tuyến tính Rec.709. PC T3 1280×720, railing `(89,386,4,31)`, fog `(96,386,7,31)` cố định; không đổi rectangle. Ngưỡng final ≥0,60 được chốt trước. [c3-contrast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/c3-contrast.json):

| Lượt / frame | Weber |
|---|---:|
| diagnostic-base-pc / C3_main.png | 0.130960603 |
| diagnostic-base-pc / C3_main_height-off.png | 0.164643652 |
| diagnostic-base-pc / C3_main_linear-threshold.png | 0.183865726 |
| diagnostic-base-pc / C3_main_no-bloom.png | 0.791861957 |
| final-on-pc / C3_main.png | 0.433555679 |
| final-on-pc / C3_main_height-off.png | 0.701807483 |

Diagnostic threshold scene-linear chỉ đạt 0,183866, không được dùng làm fix hoặc witness xanh. BASE height-OFF đỏ và final height-OFF xanh. Bloom vẫn bật; final strength C3 là authored/9.

| Control | Sun elevation | Exposure | Strength / threshold / radius | So BASE |
|---|---:|---:|---|---|
| C1 | 4.385097995° | 4.000000000 | 0.347381334 / 0.238077647 / 0.5 | trùng BASE |
| C4 | -1.433682820° | 4.000000000 | 0.443707587 / 0.225786552 / 0.5 | trùng BASE |

Đã xem C1 PC/phone: khối mây sáng mềm còn hiện diện. Không sửa morphology hoặc clock cloud đã duyệt. Giữ ghi chú trung thực: BASE T1/C6 đã fleck=0 ở lượt trước, không dùng làm red witness mới. Bốn ảnh owner gồm C1 sunset, C3 before/after height OFF và C4 dawn: [owner/index.html](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/owner/index.html).

## 2. Clock frozen và temporal: đạt chức năng, OFF parity chưa đạt

`js/weatherfx.js:67–68` chỉ dùng phase ban đầu 0 khi `qaAllowed() && qa=1 && timefreeze=1`; dùng API `setTrafficClock` đã có sẵn để giữ aspect clock dưới cùng guard. `:152–159` cấp cùng frozen seconds cho wet surface và rain/splash. Native schedule/server milliseconds, weather edits và live/public behavior giữ nguyên, có control test cho public/localhost/LAN thiếu từng flag. Không thay RNG hoặc request recipe.

Ngưỡng temporal 0,10 không đổi, đo mọi cặp trong ba ảnh của từng cảnh. PC sky `(0,0,1280,200)`, facade `(0,200,1280,300)`; phone sky `(0,0,1170,850)`, facade `(0,850,1170,1350)`. [temporal.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/temporal.json):

| Thiết bị / cảnh | Max sky MAD | Max facade MAD | Kết quả |
|---|---:|---:|---|
| pc / C1 | 0.000000000 | 0.000000000 | PASS |
| pc / C2 | 0.000000000 | 0.000000000 | PASS |
| pc / C6 | 0.000000000 | 0.000000000 | PASS |
| phone / C1 | 0.000000000 | 0.000000000 | PASS |
| phone / C2 | 0.000000000 | 0.000000000 | PASS |
| phone / C6 | 0.000000000 | 0.000000000 | PASS |

### OFF: hai A/A pair mỗi thiết bị, không đổi gate sau khi thấy FAIL

Mỗi thiết bị có BASE a1/a2 và final a1/a2: bốn boot độc lập, hai A/A pair. Mỗi boot 14 frame của tám cảnh. BASE→final a1/a2 so với max của hai A/A **đúng frame**, không dùng max toàn ma trận. Pixel là full-image RGB byte MAD. Resource, linked shader và instance dùng multiset delta với A/A bound riêng của đúng frame; không bỏ aSignBorn, hidden traffic hoặc các bản ghi khác. [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/off-parity.json):

| Thiết bị / comparison | Max full MAD | Pixel trong A/A | Resource | Shader | Instance | New paths |
|---|---:|---:|---:|---:|---:|---:|
| pc / BASE A/A | 0.539491102431 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc / final A/A | 0.000078486690 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc / BASE vs final a1 | 0.539753689236 | 13/14 | 14/14 | 14/14 | 13/14 | 0 |
| pc / BASE vs final a2 | 0.556005497685 | 12/14 | 13/14 | 14/14 | 13/14 | 0 |
| phone / BASE A/A | 0.301815395417 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone / final A/A | 0.000000000000 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone / BASE vs final a1 | 0.357982608930 | 13/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone / BASE vs final a2 | 0.365690894443 | 12/14 | 14/14 | 14/14 | 13/14 | 0 |

A/A rows là đối chứng, không dùng chúng làm so BASE→final. Tất cả bốn BASE→final comparison đều **zero new request paths**. Shader trong bound đủ 14/14, nhưng pixel/resource/instance vẫn FAIL:

| Thiết bị / comparison / frame | MAD đo | A/A bound đúng frame |
|---|---:|---:|
| pc / BASE vs final a2 / C3_variant.png | 0.227567635995 | 0.122386429398 |
| pc / BASE vs final a1 / C5_main.png | 0.539753689236 | 0.539491102431 |
| pc / BASE vs final a2 / C5_main.png | 0.556005497685 | 0.539491102431 |
| phone / BASE vs final a2 / C3_variant.png | 0.052323085025 | 0.052168257697 |
| phone / BASE vs final a1 / C5_main.png | 0.357982608930 | 0.301815395417 |
| phone / BASE vs final a2 / C5_main.png | 0.365690894443 | 0.301815395417 |

C4 PC nay trong A/A: a1=0,000003978588; a2=0,000002893519; bound=0,000007233796. Không lấy kết quả đó để miễn C3/C5.

| Resource/instance failure | Delta vượt bound | Instance owners khác giữa hai vế |
|---|---|---|
| pc / BASE vs final a2 / C1_main.png | resources 8 > 6, instances 8 > 6 | `real_shop_signs_streamed`, `traffic_bike_bigscooter`, `traffic_bike_underbone`, `traffic_signal_lamps` |
| pc / BASE vs final a1 / C8_main.png | instances 6 > 4 | `(mesh không tên)`, `traffic_bike_bigscooter`, `traffic_signal_lamps` |
| phone / BASE vs final a2 / C7_main.png | instances 6 > 4 | `traffic_bike_far`, `traffic_shadow`, `traffic_signal_lamps` |

Chi tiết từng buffer/texture và owner: [off-owner-deltas.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/off-owner-deltas.json). `aSignBorn` vẫn dùng native atlas clock ở `js/shopsign_atlas.js:308,357`, signal reader ở `js/traffic_signals.js:209`, authority ở `js/traffic_rules.js:2–4`; native supplier cũ của main ở `js/main.js:1180`. Không sửa những owner ngoài WRITE_SET này. Không quy tất cả delta cho audio, NPC hoặc “capture noise”; chưa có ablation chứng minh mỗi owner giải thích toàn bộ ảnh.

Rain phase thật tại C5 cho thấy thay đổi QA clock đã có hiệu lực, đồng thời BASE cũ vẫn dùng phase native khác:

| Thiết bị / cảnh | BASE a1 seconds | BASE a2 seconds | final a1 | final a2 |
|---|---:|---:|---:|---:|
| pc / C5 | 760.870 | 1243.943 | 0.000 | 0.000 |
| phone / C5 | 1354.591 | 1457.009 | 0.000 | 0.000 |

Owner còn mở cho OFF pixel là phase tại `js/weatherfx.js:67,152,159` và rain/splash shader `:16,19`; freeze chức năng không chứng minh ảnh bằng BASE trong A/A. Không backport clock vào BASE, đổi phase để tìm ảnh xanh, thêm pair sau khi biết FAIL, hoặc nới bound. Cần đóng parity bằng một đối chứng được chủ dự án chốt, cùng xử lý clock/stream history ở các owner resource trên. Không phát Provides PASS trong lượt này.

## Kiểm thử, selector và BASE/env

- Hai test mới tự-load register ở statement đầu, repo imports động sau đó. BASE: 17 ca, 7 pass / 10 assertion fail (weather clock 7 fail, bloom 3 fail), plain và preload cùng verdict; không dùng import/setup/skip/timeout red. [red-base-weatherclock-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/red-base-weatherclock-plain.log), [red-base-weatherclock-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/red-base-weatherclock-preload.log), [red-base-bloom-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/red-base-bloom-plain.log), [red-base-bloom-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/red-base-bloom-preload.log).
- Final mới: 17/17 ở plain Node và preload. [green-bloom-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/green-bloom-plain.log), [green-weatherclock-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/green-weatherclock-plain.log), [green-regressions-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/green-regressions-preload.log).
- Manifest cuối 26 file: toàn `gfx_gfx2fixb_*`, `gfx_xb4a_*`, `gfx_xb4d_*`, `gfx_xb4h_patches`. `GFX2FIXB_NATIVE=1`, test concurrency=1, gpulock/Metal: **136/136, zero skip**. [regression-manifest-final.txt](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/regression-manifest-final.txt), [explicit-final-gates.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/explicit-final-gates.log).
- `SELECTOR_FULL_SKIPPED`: selector diff theo pinned BASE yêu cầu FULL vì fixture capture được graph đánh giá có 73 consumers (>40). Spec cấm full suite, nên không chạy FULL và không dùng việc skip FULL làm lý do NO-GO. Plan cuối sáu file: [selector-final-diff-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/selector-final-diff-plan.json). Đã chạy selector từ explicit regression seed manifest 25 file (trước khi thêm test bloom); closure 96/1864, full=no, Darwin quarantine một file. Test bloom thêm sau được bao phủ trong gate 26 file/136 ca cuối. Không gọi closure cũ là một lần chạy lại sau khi thêm fixture/test/report.

```text
HPW_MAC_GPU_SLOTS=1 GFX2FIXB_NATIVE=1 timeout 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5b9cd3a89bc61d8ef2d16ba67b83446e00907c4 --files-from E/regression-manifest.txt --run --no-cache --concurrency 1 --test-timeout 1500000
TEST_SELECT pass=1094 fail=31 files=95 ms=1260853 skip=18
```

`E=/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU`. Với `--files-from`, selector ghi `base=files`; danh sách là seed tường minh, không giả rằng đó là diff ancestry. Plan diff riêng dùng pinned BASE như trên. Selected browser tests chạy headless như selector chọn. Chờ test slot là queue bình thường. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env. [test-select.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/test-select.log).

31/31 failure của lượt selector manifest tái hiện trên BASE, test source nguyên byte: NX86 Linux prctl (4), NX07/NX75 Linux supervisor (6), build_pages source-text refusal (2), RGCLEAN3b/c/n (4), NX142 registry có `hoanbien` ngoài oracle cũ (15). [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/base-env-comparison.json) giữ tên, vị trí, message, diff và assertion actual/expected/operator; chuẩn hóa prefix checkout, bỏ riêng JS stack/pid/timing khỏi signature, giữ raw logs để duyệt. Phân loại base/env này không áp dụng cho các sai lệch OFF của deliverable.

Để đủ ngoại lệ FULL, đã chọn theo từng file trong WRITE_SET cuối: docs 57, bloom owner 444, weather owner 428, capture fixture 73, mỗi test mới 72; union **463 file**, đúng `selectedBeforeFull=463` của plan diff. Fixture duy nhất kích hoạt FULL được giới hạn bằng chính `reach`, `modesOf`, `stemOf`/`stemHits` export của selector; không sửa tool hoặc graph. [selector-per-file-coverage.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/selector-per-file-coverage.json) giữ toàn bộ danh sách/pointers. Trong union, 79 file đã nằm trong manifest/gate hoặc Darwin quarantine; 384 file còn lại chạy đúng danh sách qua API `runTests` chuẩn, cùng register/group/serial/quarantine/semaphore/fixed-port policy của CLI, concurrency=1. Không chạy full suite hoặc lặp lại 79 file đã bao phủ. Runner: [selector-remaining-run.mjs](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/selector-remaining-run.mjs).

```text
HPW_MAC_GPU_SLOTS=1 GFX2FIXB_NATIVE=1 timeout 10800s node E/selector-remaining-run.mjs
TEST_SELECT pass=3520 fail=7 files=384 ms=3664590 skip=7
```

Lượt bổ sung: 7/7 failure khớp BASE với source nguyên byte; chi tiết [base-env-remaining-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/base-env-remaining-comparison.json). Raw log: [test-select-remaining.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/test-select-remaining.log). Skip có sẵn được ghi nguyên, không tính là ca đã đạt; không dùng kết quả software của test có sẵn để chứng nhận GPU.

Các callback build/deploy trong selected test dùng refusal/dry-run và `tests/pages/stub_wrangler.mjs`, không deploy hoặc đọc credential thật.

## Runner và quyền sở hữu process

Tám boot OFF đúng plan, không chụp lại. `final-off-pc-a1` đã lưu đủ 14 ảnh, source/request/resource manifests, và nativeProbe đã hoàn tất finally đóng Chromium/server/GPU lease; Node còn sống. PID riêng 44409 được SIGTERM sau khi kiểm live ancestry `44409→44408→22248→22238` về shell của batch này và cwd đúng worktree. Metadata: [own-runner-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/own-runner-cleanup.json). Các boot sau ghi resource handles sau native close và CLI thoát sau cleanup; không thay ảnh hoặc gate. Batch exit riêng vì signal đó được giữ tại [off-matrix-progress.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/off-matrix-progress.json), không che bằng exit xanh.

Selected I1e fixture lỗi `ENOENT scandir /proc` ở cả final và BASE, để lại hai process loop mỗi cây. Đã giữ lỗi ban đầu và mọi asynchronous warning, không skip hoặc sửa fixture. Trước mỗi SIGTERM tới đúng bốn PID `57604,57602,64200,64198`, kiểm live chain về launcher của phiên này (`45964` / `64163`, shell đã exec `timeout`) và process Codex hiện tại `71269`, cùng cwd đúng worktree hoặc `E/base`. Chỉ dừng leaf/parent loop của test; worker/selector tiếp tục và giữ FAIL. [i1e-owned-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFUFU/i1e-owned-cleanup.json) có từng chain/cwd/timestamp; cả bốn PID đã thoát. Không signal process của job khác, không kill theo tên/port/base SHA.

## Test oracles updated

Không sửa assertion ngoài WRITE_SET; không xóa test hoặc nới assertion. Hai regression mới thuộc phạm vi sở hữu.

## Incidental

Không có census/registry/count/snapshot incidental edit. Không sửa source-text tools, generated data hoặc KNOWLEDGE.

## Bàn giao

Item 1 C3 đã giao BASE-red→final-green ở height OFF, dawn/sunset bloom giữ nguyên. Clock function và temporal đã đạt; C1/C6 note giữ đúng bằng chứng. Item 2 OFF pixel/resource/instance vẫn chưa được chứng minh trong A/A, với owner và từng delta ở trên; marker vẫn FAIL. Strict street settlement tiếp tục thuộc GFX2FIXd, không phải lý do chặn follow-up này.

## GFX2FIXbS

Ngày 17/11, đối chứng CLOCK-EQUALIZED theo quyết định orchestrator: REF bắt đầu từ BASE ghim `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`, reverse 38 hunk js/** của bốn merge `c189e81ce`, `dec82937a`, `d5b9cd3a8`, `4a03448ad` theo first parent; giữ 12 hunk clock QA và ba bản sửa guard mới giống HEAD. Giữ dòng ngoài chuỗi đến sau khi giải xung đột. Mọi hunk và patch nằm trong [ref_recipe.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/ref_recipe.json).

Ma trận cuối đúng lịch REF a1 → HEAD a1 → HEAD a2 → REF a2 trên mỗi thiết bị; 14 frame/boot, seed 314159, settle ≤15 s +40 frame. Bound từng frame là max hai A/A riêng cho RGB MAD, resource/shader/instance multiset; không mask, tolerance hoặc pair bổ sung. Kết quả [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/off-parity.json):

| Thiết bị | So sánh | Max MAD | Pixel | Resource | Shader | Instance | New paths |
|---|---|---:|---:|---:|---:|---:|---:|
| pc | REF A/A | 0.000090060764 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc | HEAD A/A | 0.000014467593 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc | HEAD vs REF a1 | 0.000075954861 | 12/14 | 14/14 | 14/14 | 8/14 | 0 |
| pc | HEAD vs REF a2 | 0.000065104167 | 12/14 | 14/14 | 14/14 | 8/14 | 0 |
| phone | REF A/A | 0.000000000000 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone | HEAD A/A | 0.000081801938 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone | HEAD vs REF a1 | 0.000081801938 | 14/14 | 14/14 | 14/14 | 13/14 | 0 |
| phone | HEAD vs REF a2 | 0.000000000000 | 14/14 | 14/14 | 14/14 | 13/14 | 0 |

C1 PC main/variant còn tổng RGB 164/180 > bound 0, vùng băng rôn trái `lmp_nhahat_nh_banners` (`js/lm/nhahat.js:267`, atlas `js/opera_banners.js:231`). Ablation hoàn nguyên mọi hunk render và diagnostic HEAD vẫn cho pixel REF; chưa chứng minh một hunk chuỗi là nguyên nhân. Instance trượt ở PC C2 variant, C3 main/variant, C4 main/variant, C8 main; phone C8 main: delta 2 > bound 0. Constructor trace xác nhận mesh ổ gà; [pothole-history.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/pothole-history.json) tái hiện đúng hai hash do callback 500 ms trong `potholes.js` và snapshot/cadence 400 ms trong `instcull.js` tranh ghi buffer. Chi tiết [off-owner-deltas.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/off-owner-deltas.json).

Giữ sửa bloom C3: 5/5 test bloom xanh, Weber PC T3 07:00 height-OFF = **0,803397616 ≥0,60**. Clock startup signal, aSignBorn và byte buffer traffic/atlas đã sửa dưới cùng ba điều kiện QA; 45/45 test clock plain/preload, 12 assertion đỏ trên BASE; 16 control ngoài guard giống BASE từng byte. Regression 26 file trên Metal đạt 169/169. Owner sheet PC/phone C1/C3: [owner-sheet.png](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/owner/owner-sheet.png). Báo cáo đầy đủ và selector: [GFX2FIXbS_REPORT.md](GFX2FIXbS_REPORT.md).

Đã dùng một ma trận đầy đủ sau sửa; không chạy lại để tìm xanh. `GFX2FIXb_FIX: FAIL` giữ nguyên vì parity chưa đạt cả hai thiết bị. **HOLD_MERGE until REL2_CUT**.

STATUS: NO-GO: OFF C1 PC vượt bound pixel; buffer ổ gà vượt bound instance trên PC/phone.
