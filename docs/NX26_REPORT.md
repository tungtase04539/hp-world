# NX26 — G6 dùng camera và thời điểm chụp thật của Photo4

Base của hộp: `fa38e87ccd35d3caeb6f1ed57f8be74b2b088876` (`base`, lịch sử đã làm phẳng). Mốc facts `9e3d9735` trong giao việc không có ancestor để kiểm lại bằng Git trong hộp. Lượt làm ngày 2026-11-09, CPU Docker 4 CPU, Chromium 156/SwiftShader, có deps gốc/server và assets lite. Không cài gói, không push/deploy, không gọi tác tử con.

Camera Photo4 thật đã nhận pose/lens từ G6, phát ảnh PNG thật qua kênh riêng của lượt và vẫn phát đúng một sự kiện album công khai. Kiểm thử mặc định I1 đạt 21/21. Browser cuối đã chứng minh cả chuỗi chụp, album, đóng/mở lại, giao và bỏ việc, với 0 lỗi JS/console/HTTP và trace hợp lệ. Chưa nhận GO: G2 browser trả `invalid_envelope` do phép tính origin có hai lần đọc clock trong `integration/jobs.js` (NX28, chỉ đọc); lỗi đó tái hiện giống hệt trên base. Kiểm thử chọn lọc nguyên lệnh hết 1800 giây ở I1e; lượt bổ sung có giới hạn riêng cho file đó được ghi bên dưới.

## Phạm vi và hợp đồng

- `photo_host.js` cung cấp `PHOTO_JOB_HOST_VERSION = 1` và `createPhotoJobHost(game, options)`.
- `boot.js` chỉ import/tạo host sau gate `isI1V2Enabled`, trong session I1 đang bật; host được đưa vào owned release stack và `game.photoJobHost` bằng cơ chế khôi phục descriptor/identity sẵn có.
- `photo4.js` thêm đăng ký và mượn instance theo game. Dot3q vẫn tạo đúng instance bằng `game.openPhoto`, giữ nguồn entitlement của nó. Không sửa dot3q, system4, G6/frame/runner/scoring, jobs.js, Sổ, album, tài nguyên hoặc mặc định đồ họa.
- Scene/asset do caller cung cấp đi nguyên identity tới G6. Các mount khác photo đi nguyên kết quả upstream. Bộ camera/capture-clock hoàn chỉnh của caller đi nguyên identity, kể cả khi Photo4 mặc định không đăng ký được.

API host:

```js
const host = createPhotoJobHost(game, {
  serviceMount,        // deps.jobs.serviceMount cũ; được gọi trước khi ghép ports
  signal, current,    // vòng đời/identity của session I1
  sampleClock,        // clock runner được boot bọc; trả đúng mẫu clock gốc
  latestClock,        // () => ({value, utc}) của chính lần gọi gần nhất
  readyTimeoutMs,     // tùy chọn cho embedding; mặc định 8000 ms, trần 30000
});
await host.ready;     // kết quả {ok, code?}; là promise của lần prepare gần nhất
await host.prepare();// retry rõ ràng sau lỗi registration đã bị openPhoto nuốt
const ports = host.serviceMount({game, task, root});
// chup_anh: {...upstream, camera:{enter,read,setPose},
//           clock:{...upstream.clock,captureToElapsedMs}, openCamera, captureTarget}
host.dispose();      // idempotent
```

`camera.enter()` trả `{update(elapsedMs), dispose()}` mà G6 frame sở hữu. `openCamera()` trả promise cho ảnh của đúng lượt mở; đóng/hủy/null encoding từ chối promise để G6 bỏ trạng thái chờ. Đóng sau ảnh đã commit giữ nguyên shot được chọn và task của G6. Giao ảnh là nút G6, gọi runner/G2 sẵn có; host không tính điểm hoặc tiền.

Preparation đi qua một Symbol và token riêng được spread nguyên qua openPhoto tới Photo4.show. Show chỉ đăng ký adapter, không active, không gán photoMode, không hiện overlay. Phải đợi openPhoto xong rồi kiểm registration; việc nó callable hoặc resolve không phải readiness. Timeout/abort xóa request và token đến muộn chỉ bị bỏ qua. Khi main boot I1 trước lúc dot3q gắn openPhoto, một hook frame sẵn có nhận entry xuất hiện lần đầu, chuẩn bị một lần rồi tự gỡ. Không tự retry vô hạn entry nuốt lỗi; caller dùng prepare để thử lại. Lỗi entry/registration/root/clock/busy/location bị từ chối trước G2 accept.

Camera đọc/ghi là clone thật Photo4 đang đưa vào `game.photoMode.camera`. `position` luôn lấy từ `pState.pos`, không lấy task.view; host không có cổng teleport. Preflight xa hơn 12 m trả hướng dẫn địa điểm và tọa độ; kiểm thử xa/nearby chứng minh avatar không bị di chuyển. Pose patch gộp riêng từng trường camera, chuẩn hóa quaternion, giữ sphere 12 m quanh mắt avatar và floor `surfaceY + .5`. Không thể thỏa cả sphere/floor thì từ chối. Background orbit giữ pose/lens mượn; thao tác orbit trực tiếp trong Photo4 vẫn có hiệu lực. Release khôi phục camera/orbit/lens và focus chỉ khi còn sở hữu.

## Nguồn ảnh tin cậy và vòng đời

Host tạo `captureTarget` riêng cho mỗi mount, chỉ truyền qua options tới G6. Nó không nghe `window.hp-photo-shot`. Photo4 giữ token lease và ticket của lần mở trong closure; producer kiểm lại current/identity/ticket trước commit. Public DTO giả, replay hoặc DTO của task khác không có đường vào listener G6 này.

Ở hook `rendered`, Photo4 lấy UTC từ trusted lease và đóng băng avatar/camera/quaternion/fov/kích thước ngay trước `drawImage` sao pixel, trước `toBlob`. Callback encoding giữ nguyên snapshot. Đổi pose qua lease, đóng khi đang encode, abort, dispose, account/session switch hoặc một lượt mượn mới làm ticket/generation cũ mất hiệu lực. Double shutter đang encode bị chặn. Pixel/pose cũ không bị gán thời điểm của encoding completion hoặc task tiếp theo.

Event công khai vẫn đúng 10 trường version 1: `version`, `capturedAtMs`, `width`, `height`, `position`, `camera`, `landmarkId`, `tags`, `photoId`, `blob`. Không thêm task/session metadata. Photo4 gọi rememberPhoto và sự kiện công khai như đường cũ; Sổ nghe đúng một lần, tạo thumbnail và lưu album bằng G16 hiện hữu. Kênh riêng chỉ thông báo G6, không lưu album lần hai. Tour/GROUP/FPV/entitlements/gallery vẫn dùng show bình thường; G0b và D4 contract đã được chạy riêng.

Dispose session abort host, gỡ readiness/abort hook, hủy pending encoding và trả lease; jobs/G6 gỡ listener private target và scene/asset handles. Owned descriptor `game.photoJobHost` chỉ được trả nếu nó vẫn bằng host này. Test có thay owner camera/focus và account trong khi encoding.

## Gắn UTC với runner thật

Boot dùng lại UTC clock `now` của session I1 (`createWorldClock` mặc định); solo neo UTC một lần vào monotonic nên bước nhảy Date.now không làm đổi mốc. Clock injected của caller hoặc performance.now mặc định vẫn được gọi và trả nguyên giá trị. Hàm nguồn được giữ một lần khi boot như cách options clock cũ được giữ; thay object options sau boot không đổi hàm của session. Sau mỗi lần gọi, boot giữ đúng `{value:m, utc:u}` của mẫu đó.

Khi G6 frame gọi `cameraHandle.update(e)` với elapsed thật của runner, host lấy chính mẫu gần nhất để neo **một lần sau accept**:

```text
m0 = m - e                  // bằng runner.snapshot().startedAt
u0 = u - e                  // quan hệ UTC cố định cho task
pixel boundary: (mc, uc)
ec = mc - m0
abs((uc - u0) - ec) <= 1 ms // kiểm nhất quán; không dời m0/u0
```

UTC công khai là số nguyên `uc`. Vì UTC nguyên mất pha dưới mili giây, host giữ cặp `(uc, ec)` của producer trong closure. `captureToElapsedMs(uc)` chỉ đổi đúng stamp đang chờ của lease còn sống và trả `ec` đã giữ; không đọc clock lúc callback toBlob kết thúc. Stamp lạ, chưa bind, trùng/đã dùng, UTC lệch, monotonic/elapsed lùi hoặc quá maxDuration trả NaN/hủy producer. G6 vẫn tự round elapsed như base (sai số làm tròn ≤0,5 ms); host không nới tolerance gameplay hoặc periodically rebase origin. Khoảng CPU đồng bộ giữa mẫu và pixel copy phải được đo; không có await tại đó.

`clock.json`: G2 accept bị trì hoãn 5234 ms, runner.startedAt 15234, pixel tại 17614 ⇒ 2380 ms; toBlob trễ thêm 6789 ms, wall jump +21600000 ms, log G2 đúng 2380 và eventsHash khớp toàn log dựng lại. G2 test này finished/valid true, quality 1.25. `clock-fractional.json`: pixel 2253,8125 ms, log 2254 ms, lệch +0,1875 ms. Browser cuối (`browser-verified`): startedAt 16693,09999999404 ms, pixel/runner 10723 ms, log shot 10722,90000000596 ms, lệch −0,09999999403953552 ms, trong 1 ms.

### Lỗi origin kế thừa phải chuyển NX28

`js/v2/integration/jobs.js` có `origin=readClock()-elapsed.nowMs()`. Hai phép đọc monotonic khác nhau cho `origin = startedAt + m1 - m2`. Runner.record lại dùng `origin + event.atMs - startedAt`, làm một envelope G6 nguyên trở thành số lẻ. Photo scorer giữ yêu cầu safe integer, đúng như hợp đồng; không sửa yêu cầu đó.

Browser cuối đã submit `pose.atMs = 2224.9000000059605`, shot 10722.90000000596, deliver 241168.90000000596. G2 finished true nhưng valid false/`invalid_envelope`, tiền/XP bằng 0. Host không làm tròn clock toàn session để che lỗi; làm vậy thay thời gian của caller và các job khác.

Probe `fixtures/nx26/origin_probe.mjs` dùng chính I1/G6/runner trên cả base worktree và candidate, clock tăng 0,25 ms mỗi lần đọc, camera caller hoàn chỉnh chỉ để vượt seam còn thiếu trên base; không tạo capture hay dispatch shot thành công. Cả hai có cùng `startedAt=10000.25`, pose log 1001.75 và 2755.75, cùng flags `invalid_envelope,too_short`; `too_short` là probe chỉ có hai pose, không phải delivery. Hai JSON `origin-base.json` / `origin-candidate.json` giống nhau. Đây là chẩn đoán downstream, không thay cho red test mặc định không inject camera/converter. Jobs.js giữ nguyên byte so base.

## Kiểm thử và bằng chứng

Tất cả tệp bằng chứng dưới `/work/evidence/nx26/` (không đưa PNG/trace vào Git).

| Kiểm tra | Kết quả / bằng chứng |
| --- | --- |
| Red trước sửa | `red-tap.tap`, mặc định I1 từ chối `service_capture_port_required`; không phải lỗi import module mới. |
| Red trên base độc lập | `red-final-base.tap`: bản test/fixture cuối trên Git base worktree, 1 fail / 0 skip/TODO. `red-independent-base.tap` từ archive giữ làm bằng chứng trước đó. |
| Green lệnh bắt buộc | `green-final.tap`: 21 pass / 0 fail / 0 skip/TODO (reporter mặc định); `green-final-tap.tap` giữ thêm lượt cùng test với `--test-reporter=tap`. |
| Contract Provides/REQUIRES | Test focused số 2 đọc đủ 14 REQUIRES, 2 Provides và version=1. |
| G0b/D4 tương thích | `compat-final.tap`: 7 pass / 0 fail / 0 skip/TODO. Lượt `green-final-compat.tap` trước đó có lỗi fixture dò chữ ký hide(), đã sửa trong code sở hữu. |
| Đồng hồ thực | `clock.json`, `clock-fractional.json`, browser `capture-trace.json`. |
| Lỗi origin đối chiếu base | `origin-base.json`, `origin-candidate.json`, cùng probe/cùng log/cùng kết quả. |
| Off graph I1e có liên quan | `offgraph-base.tap` và `offgraph-candidate.tap`: cùng 1 pass / 0 skip/TODO. |
| Brand/syntax/path audit | `final-audit.json`: 10 file trong WRITE_SET, 0 hit, 8 JS/MJS qua node --check; 16 gate đạt, jobs.js và các producer chỉ đọc nguyên byte. Lệnh tái kiểm: `timeout 60s node /work/evidence/nx26/final-audit.mjs`. |

Các lệnh chính:

```sh
NX26_EVIDENCE=/work/evidence/nx26 timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx26_photo_host.test.mjs
timeout 60s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g0b_client_hooks.test.mjs tests/talent/ui/photo4_contract.test.mjs
timeout 60s node --import ./tests/net/register.mjs tests/v2/fixtures/nx26/origin_probe.mjs /work/evidence/nx26/origin-candidate.json
```

Focused tests kết hợp producer Photo4, G6, I1, G2, runner thật; Node chỉ thay DOM/renderer/encoding/time boundary. Có lazy/late readiness, failed registration/timeout/abort/retry, pose/location/normalization/floor, delayed accept/encoding/wall jump, stale/duplicate/forged/wrong-task public shot, close/reopen, account/abort, off proxy không cho đọc deps/DOM/fetch/hook, upstream/injected ports và restoration. Đổi orbit thật khi đang encode được kiểm riêng mà không abort task; thay options clock sau boot không thay nguồn mẫu của session. Blob Node là boundary double; bằng chứng PNG thật nằm ở browser.

## Chromium và giới hạn

Giữ nguyên cả ba lần thử fixture. `browser/` thất bại trước close/reopen vì fixture thiếu weather cho album, kèm một GLB URL tương đối 404; không sửa G16 hoặc assets. `browser-final/` đã đi hết chuỗi nhưng assertion console=0 trượt vì một resource 404; trace ZIP lần đó bị cắt dở khi helper đóng trước trace.stop. Fixture được sửa weather, URL gốc cho worker, favicon rỗng và thứ tự đóng trace; lỗi G2 vẫn được tính FAIL, không đổi log hoặc tolerance. `browser-verified/` là lần cuối **một boot, một Chromium do game-shot sở hữu** cho toàn chuỗi, không reload để chụp lại. Ngoài ra test_select tự chạy browser test G9; vì vậy không tuyên bố toàn lượt chỉ có một lần mở Chromium. Các lượt fixture chạy sau khi browser trước/G9 đã đóng.

```sh
timeout 840s node tests/v2/fixtures/nx26/browser.mjs /work/evidence/nx26/browser-verified
```

Runner gọi `/opt/box/game-shot.mjs` rồi dùng lại CDP/context/page của nó. PNG cuối `photo4-capture.png` 960×540, 43219 byte, lấy từ blob của shutter/toBlob Photo4; đã xem ảnh: người mẫu thủ tục tự dựng, phông cảnh và chữ ký hiện hữu. Không phải ảnh chỉ có thành phố và không dispatch shot DTO thành công bằng tay. G6 attempts=1/retainedCaptures=1, public event có 10 trường; Sổ metrics shots=1/saved=1 và albumList có một ảnh. Focus quay về nút camera G6; reopen giữ selected=1, lens 31,89079180184571°, chỉ một Photo4 instance; deliver submit 3 events; task kế tiếp abort trả frameCount=0/mode=false/hidden=true. Trace Playwright cuối `trace.zip` có 410 entries, ZIP/CRC hợp lệ; UI/PNG, raw log và summary được giữ. Sau browser chỉ có chỉnh lưu hàm clock nguồn và lời toast location; Node suite cuối kiểm cả hai đường này.

Browser cuối có `integrationPass:true`, `g2Valid:false`, runner exit 1 đúng lỗi G2. Không có pageerror/console error/HTTP error/request failed; same-origin JS/GLB failures đều rỗng. Helper game-shot exit 0/pass true và xác nhận WebGL2. Lỗi resource 404 và lechan ERR_ABORTED của những lần trước vẫn được giữ riêng; không gán chắc 404 đó là favicon vì không có URL chứng minh. Browser G2 invalid_envelope ở trên là hạn chế thực; không sửa log, bỏ kiểm tra kết quả G2 hoặc tăng tolerance để nhận GO.

Scene/asset fixture cung cấp actor/prop placeholders tự dựng qua cổng G6 thật; dot3q entry, Photo4, G2, G6 và IndexedDB album là production. World/needs/special fixture có cổng tối thiểu rõ ràng. Chưa chứng minh main/full-world, N1 posed art, online authority/ClockSync hay scoring fidelity của cảnh thành phố mặc định chưa có supplied subjects. Diagnostic trong cùng session kiểm camera hữu hạn/khôi phục và shader không báo lỗi; không chạy tools/diag.mjs mở world/browser khác. Không có kết luận GPU/performance/Golden Gate từ SwiftShader.

## TEST_SELECT

Lệnh plan đầu tiên đúng yêu cầu:

```sh
timeout 180s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache
```

`test-select-plan.json`: full=false, 155/1228 files; plan sau fixture mới `test-select-final-plan.json`: full=false, 160/1228. Không chạy full suite.

Plan tự rà soát cuối `test-select-review-plan.json` kiểm cả 10 file thay đổi, vẫn full=false và đúng 160/1228; không có file chọn thêm ngoài các nhóm đã liệt kê.

Lệnh bắt buộc `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache` hết giờ (exit 124) tại `tests/v2/i1e_proof.test.mjs`, không có dòng tổng TEST_SELECT. Log nguyên `test-select-run.log`, trạng thái `test-select-original-exit.json`. Hai lỗi đã thấy E10 hermetic census và XB2a static isolation được đối chiếu đúng tên trên Git base worktree (`base-scanner-failures.tap`: 3 pass, 2 fail); không dùng `base-known-failures.tap` từ archive thiếu Git làm bằng chứng XB2a.

Lượt bổ sung giữ cùng selector và thêm `--test-timeout 90000`, outer timeout 1800s, log `test-select-bounded.log`, cũng exit 124 trước tổng cuối. Node không ngắt được phần đồng bộ của I1e; watchdog đã gửi SIGTERM cho đúng child sau 150,26s, lưu `selected-proof-timeout.json`. Base cùng file cũng hết outer 150s (`i1e-proof-base-bounded.tap`, `i1e-proof-base-exit.json`). Case offGraph chạy riêng đạt ở cả hai cây; case public planner riêng ở cả hai hết 90s. Không nhận file proof đã đạt.

Để khép phần chưa chạy, gọi đúng `runTests`/`planRuns` export của selector trên các file còn lại trong plan, không lặp cả 160 file. Hai script thực thi và bounds nằm trong evidence:

```sh
timeout 600s node /work/evidence/nx26/run-selected-server.mjs
timeout 420s node /work/evidence/nx26/run-selected-other.mjs
```

Nhóm other dùng test-timeout 90000 như lượt bổ sung. Case `CLI host calibration runs injected fresh variant recognition, saves intended-reason matrix and stays PARTIAL` timeout 90s nhưng child còn sống; external monitor ban đầu bỏ sót argv tương đối, nên đã ngắt đúng child ở giây 232 và ghi rõ trong `test-select-other-bounds.json`. Đây là failure/incomplete, không đổi thành pass. Case cùng tên trên Git base, cùng plain Node context, cũng timeout 90000ms (`voice-calibration-plain-base.tap`); lần đối chiếu có register trước đó giữ riêng. Những timeout này chưa chứng minh mọi assertion trong hai case đó.

Các nhóm đã ghi kết quả, theo lượt phân đoạn (không phải một lượt nguyên lệnh hoàn tất):

| Nhóm / log | Files | Pass | Fail | Skip | Giới hạn |
| --- | ---: | ---: | ---: | ---: | --- |
| root+net / `test-select-bounded.log` | 69 | 392 | 2 | 3 | E10/XB2a cùng fail đúng tên trên base. |
| v2 / cùng log | 72 | 724 | 1 | 1 | I1e proof bị ngắt, chưa hoàn tất trên base/candidate. |
| pages / cùng log | 4 | 68 | 0 | 5 | REL2 real planBuild hoàn tất tự nhiên, không bị ngắt. |
| other / `test-select-other.log` | 8 | 72 | 1 | 8 | Voice calibration timeout, cùng tên trên base. |
| server / `test-select-server.log` | 7 | 63 | 0 | 2 | Thiếu uws / TEST_DB_URL là skip sẵn có. |

Hai dòng literal do selector thật in cho các phần còn lại:

```text
TEST_SELECT pass=72 fail=1 files=8 ms=239978 skip=8
TEST_SELECT pass=63 fail=0 files=7 ms=430822 skip=2
```

Không chế thêm dòng TEST_SELECT tổng cho lượt đã timeout. Tổng cộng phân đoạn là 1319 pass / 4 fail / 19 skip trên 160 file được chọn; 2 assertion fail kế thừa và 2 timeout/incomplete vẫn được giữ nguyên. Test NX26 cuối và G0b/D4 cuối được chạy riêng sau chỉnh cuối clock-source/toast. Không chạy full suite, không sửa owner của các failure.

## Ghi chú để integrator append KNOWLEDGE.md

```text
## NX26 (2026-11-09)

- G6 chup_anh có photo_job_host version 1 qua serviceMount của I1: chuẩn bị instance Photo4 bằng game.openPhoto + Symbol prepare-only, kiểm registration sau await, mượn camera clone thật, không tạo album/camera mode thứ hai. Late dot3q entry được chuẩn bị một lần qua frame hook; entry nuốt lỗi cần prepare() retry, không accept trước readiness/location/clock/root.
- Clock không neo ở serviceMount trước accept. Boot giữ mẫu clock gốc gần nhất + UTC now của session; camera.enter handle.update(elapsedMs) neo origin một lần bằng runner elapsed. Producer lấy stamp/snapshot tại pixel copy, converter đổi riêng stamp đã phát bằng mẫu monotonic giữ trong closure sau kiểm UTC lệch <=1ms; không timestamp ở toBlob completion hoặc rebase origin.
- Public hp-photo-shot vẫn đúng 10 trường v1 cho album G16 một lần. G6 nghe private captureTarget, token/ticket lease chặn public DTO giả và stale encoding qua đóng/pose/task/account/abort. Camera/focus chỉ restore khi còn owner; avatar evidence luôn pState.pos.
- NX28 cần sửa riêng phép tính origin=readClock()-elapsed.nowMs() trong integration/jobs.js: hai lần đọc khác nhau có thể biến envelope G6 nguyên thành số lẻ và G2 invalid_envelope. Probe base/candidate giống nhau; browser PNG/album/close/reopen/deliver/abort đã đi hết nhưng không nhận scoring/GPU/full-world GO. Xem docs/NX26_REPORT.md và evidence nx26.
```

STATUS: PARTIAL: camera/album đã nối và 21 test đạt; browser G2 còn lỗi origin kế thừa ở jobs.js của NX28; I1e/voice calibration chưa hoàn tất do timeout, giữ cả ba lần thử browser.
