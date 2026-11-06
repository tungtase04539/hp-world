# G3c — cẩu container, con lắc và gantry

Ngày 05/11/2026. Baseline `g3-base` = `2a0d754a14102b3c04cb4f14be72802e332fe751` (dispatch sau G3a). Đã đọc primer, JOB/G3_RULES/BASE_FACTS/INPUTS và APPROACH cross-check; SHA256SUMS đầu vào đạt. REQUIRES đạt 18/18, Provides đạt 5/5. Không sửa một tệp nền nào ngoài phần EOF được phép ở KNOWLEDGE.md.

Phần logic và Node acceptance G3c đạt **19/19**. Bàn giao **PARTIAL**: ảnh đã chụp trước ba sửa lỗi cuối; còn chồng nhãn trong ảnh; request observer của shooter được gắn sau boot; đã có nhiều lần khởi chạy shooter thất bại trước phiên hoàn thành. Không coi `shots.json: pass=true` là chứng minh toàn bộ visual acceptance cuối cùng. Shared suites còn lỗi kế thừa và Herokit thiếu input.

## Phần đã làm và nguồn số

`cranePlugin` có id `lai_cau`, group `port`, role duy nhất `lai_cau`. Task bất biến, seed số nguyên/chuỗi riêng biệt, lấy row `jobsTable.rows`, duration từ `shiftMinutes` 4–8 phút thật. `makeTask` đi qua `makeRoleTask`; bậc Chủ dùng cơ chế Thợ cả. Trình tự là nhận lệnh → hạ khung → khoá → nâng đủ clearance → travel → touchdown → mở chốt → nâng khung rỗng 1 m.

Học việc dùng RTG, box 20ft rỗng, không gió và predictor 0,8 s. Thợ dùng STS cỡ vừa, box có hàng 20/40ft, daylight và cell guides. Thợ cả/Chủ mặc định đêm với gust seed, không predictor. Weather/hour/scenario/anchor do host tiêm; không có lịch thời tiết hoặc timer riêng. Thunderstorm dừng lệnh motor và hiện màn dừng; nút sang kho gọi `host.cancel`, dispose/release trước, chỉ offer khi cancellation không bị từ chối. Không đổi jobId tại chỗ hoặc thêm payout.

Physics dùng đúng phương trình từng trục của G3_RULES:

```text
omega += (-(g/L)*sin(theta) -(a/L)*cos(theta) -c*omega +wind/L) * h
theta += omega * h
```

`h=1/120 s`; trolley/gantry có inertia và acceleration limit; L thay đổi bởi hoist. D5: gantry 0,75 m/s, trolley 2,5 m/s, hoist 1,2 m/s có box / 2,0 m/s khung trống, damping 0,02/s, fine ×0,35. Các đề xuất kỹ thuật đã có trong G3a `PORT_DESIGN.tuning.crane`: g=9,81; gia tốc gantry/trolley/hoist 0,35/0,8/0,65 m/s², loaded factor 0,7, rope 2–48 m, wind acceleration ≤0,6 m/s² và sway từng trục ≤0,6 rad. Không sửa dữ liệu sinh từ D5/D7/XD1, không đổi trọng số hoặc dung sai để đạt test.

Scorer tái dựng bốn casting offsets, yaw, contact speed, sway và interlock. Lock ≤5/12 cm; landing ≤5 cm, 1°, 0,25 m/s / ≤15 cm, 3°, 0,5 m/s. Misaligned lock bị từ chối và ghi beat miss; retry hợp lệ vẫn có thể hoàn tất. Midair release không mở chốt; sweep chống xuyên vật cản; source bị chôn hoặc target bị chiếm làm ca invalid. Box trên nguồn cao được giữ trên đúng mặt đỡ khi người chơi hạ hoist. Không nhận error/success/quality từ event payload.

Numerical choices: contact epsilon 0,00001 m; dt không hữu hạn/≤0 giữ nguyên state, dt dài chỉ chạy tối đa một h (driver giữ phần timeline còn lại). Guard chặn số không hữu hạn/rope/sway; mọi frame chỉ ≤30 substeps và backlog window 0,25 s. Submit chờ caughtUp và không còn event chờ, không bỏ input hoặc nhảy simulation time.

Engineering tests dùng equality tuyệt đối cho state/beat/milestone của full 8 phút tại 20/30/60 FPS và stall 5,8 s; phép toán đơn bước sai số ≤1e-12, phép so sánh pose số ≤1e-9 m, mesh pose ≤1e-6 m. Energy test không có drive/wind/contact tại L=2/9/30/48 m và ba pha, 90 s mỗi trường hợp: biên E/E0 ≤1,0001 (0,01%), cuối thấp hơn đầu. Raw peak lớn nhất là **1,0000348471487026**. Đây là envelope cho semi-implicit Euler, không phải khẳng định năng lượng từng tick luôn giảm tuyệt đối; gain từng tick được lưu. Ở góc test 0,04 rad, biên amplitude tương đương <0,1 mm tại L=48 m, chặt hơn dung sai landing 50 mm.

## API cho G3f / G3h

```js
cranePlugin.makeTask(seed, rank, ctx)
makeRoleTask(seed, 'lai_cau', { ...ctx, rank, kind: 'ca_tau_round' })
scoreCraneRole(events, trustedTask)  // private role score, không trả tiền
stepCrane(state, input, dtSeconds, trustedTask)
replayCraneTrack(events, trustedTask, options?)
sampleCraneTrack(replay, signalAtMs)
createCraneProps({ profile, design, task, size, remainingBudget,
                   materialFactory, canvasFactory, quayAlreadyPresent })
mountCrane({ enabled, task, host, frame?, root, kit, scene, camera,
             input, clock, profile, design, needsEffects, signal })
```

`cranePlugin.score(events, ca_tau_round)` luôn trả `valid:false, flags:['group_round_task']`. G3f gọi scorer private, replay cùng physics và G0 `scoreLog`, rồi tự nối settlement được sở hữu ở G3f. Không có plugin economy `ca_tau`, tiền, XP, schema hay migration ở G3c. Task phải do authority giữ; không lấy task/seed/rank/scenario từ submit client. Scorer regenerate toàn task để phát hiện sửa nội dung task.

Replay trả `{state,track,milestones,beats,valid,quality,flags,tick,caughtUp}` bất biến. Track có `atMs,x/y/z,vx/vy/vz,thetaX/Z,omegaX/Z,ropeM,yaw,trolleyX,gantryZ,vTrolley,vGantry,vHoist,locked,landed,phase,orderIndex,paused,containers`. Milestones gồm `crane_command`, `crane_locked`, `crane_lifted`, `crane_placed`, `crane_unlocked`, `crane_clear`, kèm containerId, timestamp, position/velocity, interlock, authoritative container poses và `cranePose`. `sampleCraneTrack` nội suy trường liên tục, áp dụng interlock tại timestamp milestone, không pha trộn khoá/mở nửa tick. Các signal time lẻ và đúng thời điểm lock đã kiểm deterministic.

`createCraneProps` chỉ tạo geometry, cập nhật pose/milestone, cung cấp stats/castingSockets và dispose; **không DOM/frame/camera/input lease**. Có Three Group sở hữu, reuse `createPortProps` cho ISO/castings/quay; material factory truyền token XD1 cho I1/XB3, không dispose material ngoài. Khi milestone có `containers`, dùng đúng floors của chúng: không kéo source theo spreader trước lock hoặc nâng box đã đặt khi clear. G3f cần truyền task và remainingBudget sau khi trừ phần scene khác. Spreader của một factory cố định theo `size`/order đầu: khi đổi loại 20↔40ft, consumer hiện phải tạo lại factory; chưa có telescoping tự động giữa các order khác cỡ.

Mount có PC cab/outside, portrait mặc định outside, stick/hoist slider/fine/lock, số đo sway/height/speed/touchdown, casting brackets/drop line và predictor. `showSignal({kind,atMs})` nhận `nang/ha/dung/sang_trai/sang_phai`. `setWeather({kind:'thunderstorm'})` dừng ca. `setResult({quality,valid})` nhận kết quả authority và giữ nhãn “Kết quả” qua các update sau; `host.result` khi finish chỉ là kết quả local để host gửi/re-score. `clock.nowMs()` phải là monotonic **task-local milliseconds**. Recorder nhận đúng metadata submit cuối cùng, tối đa 2000 event/256 KiB; không thêm wrapper sau body().

Mount dispose idempotent, CSS lazy/refcount, release trên blur/pointercancel/Escape/disconnect/abort; input/camera lease nằm ở common frame. Reduced motion loại shake/flash; T0 không rope/overlay mesh, dùng DOM guides. Cab floor preview cuối là ô nhìn trong suốt 1,2×1,0 m theo D5 với viền opaque; chưa làm hiệu ứng kính/reflection.

## Kiểm thử / lệnh đã chạy

Evidence nằm trong `/work/evidence/g3c/` (dưới 20 MiB). Các lệnh chính:

```sh
(cd /work/attach/G3c-in && sha256sum -c SHA256SUMS)
node /work/attach/G3c-in/verify_contracts.mjs --requires /work/attach/G3c-in/JOB.md
node /work/attach/G3c-in/run_base_red.mjs G3c /work/repo /work/evidence/g3c
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/qa/g3c_shots.mjs --out /work/evidence/g3c
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
git diff --check g3-base
git diff --stat g3-base
git diff --name-status g3-base
node /work/attach/G3c-in/verify_contracts.mjs --provides /work/attach/G3c-in/JOB.md
```

| Cổng | Kết quả cuối | Evidence |
|---|---|---|
| Requires / Provides | PASS 18 / 5 | `requires-final.log`, `provides-final.log` |
| Base-red | 4/4 file đỏ vì thiếu đúng module G3c; không phải thiếu loader/dependency | `base-red.json`, `base-red-g3c_*.log` |
| Own G3c | PASS 19/19, không skip | `own-delivery-final.log` |
| Shared V2 | 284 tests: 280 pass, 2 fail kế thừa, 2 skip | `shared-v2-review-final.log` |
| Root client (một lượt) | 2083 tests: 1975 pass, 5 fail kế thừa, 102 skip, 1 TODO | `client-root.log` |
| Behaviour detail/budgets/energy/hashes | PASS Node audit | `final_audit.mjs`, `final-audit.json`, `final-audit.log` |
| Brand toàn repo | FAIL kế thừa: 1 hit platform identifier ở `js/gfx/profile.js:4`; 77 allowed, 0 stale; base giống | `brand-grep.log`, `brand-grep-base.log` |
| Brand trong thay đổi G3c | PASS, không thêm exception | `brand-changed.json`, `brand-changed.log` |
| Syntax / scope / EOF append | PASS | `syntax-final.log`, `scope-check.json`, `diff-*.log` |

Perfect/average/sloppy fixtures chạy qua scorer riêng **và harness G0 thật**: quality **1,25 / 1,00 / 0,828125**, trong biên bắt buộc ±0,03. Tương ứng 16/18/30 event, đủ ca 8 phút; sloppy có các lần khoá hụt và touchdown mạnh, không giả error metric. Full-duration parity, stall recovery, bot <120 ms/zero jitter, forged reaction/completion, NaN/Infinity, wrong task, missing/duplicate operation, early finish, recorder 1800/2000 và full-body budget đều đạt. Role `ca_tau_round` được kiểm cả ordinary reject và private harness replay.

Rà soát cuối phát hiện và sửa ba lỗi bằng test hồi quy: milestone kéo sai floor, cab bị che, box trên stack bị hạ xuyên nguồn. Red/green nằm ở `remote-cab-red.log`, `remote-cab-green.log`, `energy-stack-red.log`, `own-delivery-final.log`. Thêm test authority result không bị estimate ghi đè. Root suite chạy một lần trước các sửa trong module mới; sau sửa đã chạy lại toàn V2 và own tests. Không tệp executable nền nào đổi byte. Server suite chỉ bắt buộc G3g/h, không thuộc G3c.

## Lỗi nền đã đối chiếu theo tên

Mỗi file sau đã chạy lại với cùng net loader và `--test-concurrency=1` tại `/work/base-G3c` nguyên trạng; không copy runtime G3c vào base.

| File / tên test | Lý do giống base | Evidence base |
|---|---|---|
| `migration_220.test.mjs`: `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS` | Pin danh sách cũ không có 5 bảng passive/service/till đã ở base | `migration-220-base.log` |
| Cùng file: `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS` | Cùng mismatch | `migration-220-base.log` |
| `d5_brand.test.mjs`: `all shipped VI/EN keys and text are complete and intact` | Thiếu key locale trong fleet | `d5-brand-base.log` |
| `e10_hermetic_census.test.mjs`: `E10 every pinned Git, host or box input declares its environment contract` | Hai external input chưa khai báo | `e10-census-base.log` |
| `e15_vehicle_lamps.test.mjs`: `E15 allowed shader statements are pinned; interfaces and texture reads equal base` | Interface shader có thêm hai uniform | `e15-lamps-base.log` |
| `gfx_capture_gate.test.mjs`: `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures` | Camera matrix metadata thiếu | `gfx-capture-base.log` |
| `j11_phone_fit.test.mjs`: `every J11 CSS rule excludes the desktop HUD` | Selector giờ phố ở CSS phone | `j11-phone-base.log` |
| TODO `a16a_facade.test.mjs`: `facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB` | 46,667 MiB >22; TODO fail, exit 0, không nằm trong 5 fail | `a16a-base.log` |

`inherited-comparison.json` đối chiếu từng tên, không dùng nhãn “inherited” khi chưa kiểm. Không sửa upstream/test cũ.

## Visual / budget / world checks

Phiên hoàn thành cuối chụp sáu cấu hình 1280×720, 390×844 và 844×390: RTG day; aligned touchdown; portrait; T0 landscape reduced-motion; loaded STS 40ft night/gust; T0 STS night, thêm signal/thunderstorm. Stage ghi rõ G14 render-port double, dùng frame/props/mount thật G3a/c; không nhận đó là kit G14 thật hay G2 online integration. World game-shot default URL vào game được, 0 pageerror/console error/JS/GLB request lỗi. State/control/scene counts có trong `shots.json`; lease input 7/7, camera 7/7; order key, blur, Tab, weather-cancel và Escape đã tương tác qua DOM. Các nút hiện được đo ≥44 px. `__hp.tier=0`, GPU = SwiftShader; không kết luận FPS, frame time hay tối ưu hiệu năng từ hộp.

**Visual còn FAIL:**

- `shots.json` chỉ đếm một session trong lần chạy hoàn thành; các `visual-command*.log` còn ghi các lần thử launcher/CDP/page-closed trước đó. Không đạt literal “chỉ một Chromium session toàn lượt”; không mở thêm sau khi rà soát.
- Observer `flagRequests` được gắn sau world readiness. Nó không thấy request cảng trong đoạn quan sát, và static boot graph không đổi, nhưng thiếu network trace từ đầu boot nên không chứng minh đầy đủ gate flag-off network.
- Ảnh cab cũ bị floor opaque che; sửa bằng clear opening có raycast regression xanh, nhưng chưa chụp lại final. Ba runtime file khác hash so với ảnh được liệt kê trong `final-audit.json:shotSourceChanges`.
- Các bracket/readout bị chồng nhau, có nhãn bị HUD che; ảnh touchdown cũ chưa đủ rõ toàn container và bốn góc. H1/I1 cần rà soát và sửa bố cục trước visual GO. Không đổi ảnh hoặc mô tả chúng là final-green.

Budget **geometry cuối** dưới đây được traverse độc lập bằng Three.js, tính cả shared ISO/quay và cell guides. Không có renderer trong Node. Texture là upper bound atlas canvas common 0,08334 MiB; browser trước sửa xác nhận atlas này. T1/T0 renderer counts cũ ở `shots.json`; counts cuối đã đổi +36 triangles cho cab surround, chưa có ảnh cuối.

| Profile | Calls RTG / STS | Tris RTG / STS | Texture ≤MiB | Particles / lights | D5 whole delta cap calls / tris / tex / particles / lights |
|---|---:|---:|---:|---:|---|
| T3 | 7 / 7 | 784 / 1376 | 0,08334 | 0 / 0 | 60 / 300000 / 32 / 400 / 4 |
| T2 | 7 / 7 | 784 / 1376 | 0,08334 | 0 / 0 | 48 / 220000 / 24 / 240 / 2 |
| T2M | 7 / 7 | 744 / 1336 | 0,08334 | 0 / 0 | 26 / 120000 / 12 / 120 / 1 |
| T1 | 7 / 7 | 640 / 1120 | 0,08334 | 0 / 0 | 18 / 70000 / 6 / 60 / 0 |
| T0 | 6 / 6 | 546 / 962 | 0,08334 | 0 / 0 | 10 / 25000 / 3 / 0 / 0 |
| g logic-only | N/A | N/A | N/A | N/A | không có renderer |

Đây là scene task một box đầy đủ cho từng crane; G3f phải trừ thêm tàu/xe/người và cấp remainingBudget khi ghép scene. Per-prop ceilings cũng đã kiểm; T0 không rope/overlay mesh, không particle/light. Không shadow/reflection pipeline mới.

`node tools/waterbfs.mjs` chạy một lần, 5/5 điểm tới được (`waterbfs.log`). Đã đọc `tools/diag.mjs` và tái sử dụng queries trong trang game-shot đó: world diag rỗng, mọi traffic invariant bằng 0, vehicle height checks không lỗi, NPC4 không invalid/over-cap. CLI diag không mở thêm browser vì loader Windows/GPU của base. Herokit check **đã chạy nhưng FAIL** vì `audit/herokit_keep_v1.json` không có trong base; không sinh/fake input. `diag.json` và `final-audit.json` giữ raw result, không lấy timing CPU làm bằng chứng perf.

## Phạm vi và bàn giao

Chỉ 14 tệp mới: `js/shared/v2/jobs/port/{crane,crane_physics}.js`; `js/jobs4/port/{crane,crane_props}.js`; `css/v2/port/crane.css`; bốn `tests/v2/g3c_*.test.mjs`; hai `tests/v2/fixtures/g3c_*.json`; `tools/qa/g3c_{shots.mjs,stage.html}`; báo cáo này. Existing exception duy nhất là một section `## G3c (2026-11-05)` ở EOF KNOWLEDGE.md. `diff-name-status.log`, `diff-stat.log`, `scope-check.json` giữ diff thực, không phải diff rỗng trước khi add. Không asset/dependency/symlink/generated output hoặc denylisted file trong patch. Symlink node_modules tạm để resolve các gói đã cấp ở server đã gỡ trước delivery; không cài gói.

- **I1:** nối ordinary plugin/mount vào G2/runner, kit G14 thật và authority callbacks; truyền task-local clock, camera/input leases, needs heavyTaskMul, material factory XB3, metadata body nguyên vẹn. Chuyển kết quả authority bằng setResult; cancellation phải giải phóng task cũ trước offer kho. World/phone/FEATURES/manifest/CSS wiring và modifier sự kiện cảng qua G0/G2 thuộc I1; G3c không trả tiền.
- **G3f/h/g:** dùng private `scoreCraneRole`, `replayCraneTrack`/`sampleCraneTrack` và milestone poses; remote `createCraneProps` không có lease. G3h chứng minh kit/G2 online/solo thật. G3g giữ migration238/server docs; G3h giữ indexes/lobby/client docs. Chưa có auto-telescoping giữa order 20/40ft khác cỡ trong một props factory.
- **H1:** chụp lại revision cuối, sửa overlap/readability/camera framing, kiểm cab opening/night/cell guides và full combined scene trên GPU thật; đo frame time ở host. Cần network observer từ đầu boot và Herokit keep input từ chủ dữ liệu. Visual retry/session limit trong lượt này không thể được biến thành PASS bằng screenshot cũ.
- **G6g:** settlement mixed-group và tables là G3f/G3g, không phải G3c. Chỉ lấy track/milestones cho crane/signals; không đưa ca_tau_round vào ordinary pay. G3c không thay đổi contract hoặc bảng của G6g.

Feature work kết thúc trước phút 210. Không push. Self-review từng acceptance nằm ở `/work/evidence/g3c/self_review.md`.

STATUS: PARTIAL: logic/replay/props/mount và 19 test riêng đạt; visual final/boot-network/session gates còn thiếu, shared/client/Herokit/brand còn lỗi nền đã đối chiếu.
