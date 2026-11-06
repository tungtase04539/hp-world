# G3b — bốc xếp và bộ đạo cụ D5

Base: `b50a542 (g3-base, dispatch container; flattened history)`. Gói đầu vào `/work/attach/G3b-in` khớp SHA256SUMS. Primer đã đọc trước; task và G3_RULES được ưu tiên. Chạy một tác tử, không mạng/cài gói/push, không chỉnh API chủ khác. Tính năng đã khóa trước mốc 180 phút; phần sau chỉ nghiệm thu/báo cáo/commit.

Đã triển khai plugin `boc_xep`, vai trò thường `to_truong/phu_a/phu_b`, adapter `ra_hieu/chang_buoc`, replay 120Hz, cân bằng tải, drop/retry, mount PC/touch và đạo cụ D5. 18/18 REQUIRES và 5/5 Provides đạt. Toàn bộ 16 kiểm thử G3b đạt; không có lỗi suite mới. Trạng thái PARTIAL vì các gate toàn cục còn lỗi nền và UI mobile còn chồng lớp được ghi dưới đây.

## Luật, nguồn và ranh giới

Không tạo bảng nghề/tiền hoặc public plugin ca tàu. G0 scoreLog giữ reaction 120ms, jitter, duration và clamp chất lượng; G2 giữ thành viên, tiền/XP/rank. Ordinary score từ chối `ca_tau_round` với `group_round_task`. Cả ba vai trò thường có đề/ID riêng, scorer kiểm role trong đề được sinh lại. Context trusted chứa jobsTable (rows hoặc table.rows), seed, rank, role và standardMinutes trong row shiftMinutes; mặc định dùng 8 phút. Đề 4 phút quá dài được sinh lại với số kiện/quãng đường nhỏ nhất đã có trong tuning, không đổi tolerance.

Toàn bộ kích thước/màu/tolerance lấy PORT_DESIGN do G3a sinh từ D5/XD1, giữ provenance/source hashes. Không sao SVG/raster/GLB vào repo. Cân bằng dùng spring/damping/bias/speeds/drop từ tuning.stevedore, kim ±15°, an toàn ±5°, quá góc 0,5s thì rơi. Quay rear-steer xe nâng dùng chiều dài cơ sở D5; đổi yaw 90° theo nút Q/E của D5, tilt sau dùng biên an toàn 5°. Không tuning vật lý riêng. Các hằng cm→m, độ→radian, kg→tấn là đổi đơn vị; coverage 60% là spec; hai nhịp strap/bốn pin là D5/task. So sánh diện tích dùng epsilon số học, không nới dải chấm. G0 needsEffects chỉ đi vào tốc độ hoạt ảnh N1; không vào quality/pay.

Học việc: bao25kg/thùng nhỏ, xe đẩy, một pallet hai lớp, kiểm diện tích hỗ trợ và giao cắt footprint quay. Thợ: xe nâng1,5t, dầm0/1,6/3,2m, kiểm cao càng/trọng lượng/tilt/strap. Thợ cả/chủ tự làm: hai slot NPC A/B và vẫn tự xếp. Chọn phương án NPC của spec; từ chối mọi danh tính remote chưa được G2 chứng thực. NPC chỉ ghi assistance nội bộ, không tạo wire input/evidence người thật, không nhận group pay. Mưa chuyển warehouse; đây là course task-local, không phải tọa độ khảo sát Cảng Hoàng Diệu.

Mỗi input chỉ có envelope G3a. Mọi chuyển trạng thái do replay đọc lại; không nhận completion/quality/coordinates trạng thái từ client. Pointer là offset cm phân số trong tầm tay; actor phải đi theo vận tốc/điều khiển, không teleport. Chèn gắn piece ID và glow tái dựng; strap đúng thứ tự sau chèn. Drop ghi beat soft_fail rồi bắt nhấc lại; không tiền sửa. Cuối ca cần đủ operations, không giữ nút, đủ minimumS và replay caughtUp/queued0. Overflow hủy ca, recorder giữ reserve release và không gửi log cắt.

## API bàn giao

- `stevedorePlugin`: definePlugin id boc_xep/group port; `makeRoleTask(seed,role,{rank,jobsTable,...ctx})`; task freeze chứa pieces/gaps/straps/assignments/controls/basis. G2 lưu task trusted; không nhận task hay basis từ submit. MinDuration=max(derived operation/distance time,60% standard).
- `createStevedoreReplay(task)`: facade fixedStep G3a; state gồm actor, axes, aim, liftDown/start, carrying, forkY/mastTiltDeg/loadYawDeg, phiDeg/omegaDegS/overAngleS/drops, pieces status waiting/held/placed/done, helpers/assistance, beats/flags/finished. `replayStevedore(events,task,{fps})` và `stevedorePlacement(...)` phục vụ kiểm/phản hồi; cùng stream ở20/30/60fps dừng cùng tick cho cùng state/score. Stalled timeline được drain, không bỏ input.
- `createStevedoreCueProvider(task)`: một instance trên mỗi stream append-only. Dựng lại ready/chock/strap từ prior accepted events, giữ candidate tick ngoài cache. Host tạo recorder với provider này; không dùng task.cues đơn giản thay cue động.
- `makeStevedoreRoleTask(seed,role,ctx)` cần trusted `{shiftId,round,containerIds:[2 IDs],rank?,craneTrack:{track:[{atMs,x,y,z,...}],milestones:[{kind:'pickup'|'placed',containerId,atMs}]}}`. Track do G3c replay/G3f authority cung cấp; không nhận track từ body client. Giới hạn vận tốc theo G3a crane tuning; coalesce đoạn cùng hướng, hướng trội X/Y quyết signal, cả năm nút D5 sẵn có. IDs gắn container+sequence. `scoreStevedoreRole` là entry ca tàu duy nhất; trả frozen quality/valid/flags/milestones, không tiền. Corner cần4 ID riêng mỗi container đúng thứ tự; check cho good, cancel attempt cho miss rồi vẫn phải hoàn tất đủ pin. Role fixtures dùng track authored hợp lệ cho adapter, chưa phải G3c/G3f integration (chủ G3f).
- `mountStevedore({enabled,task,frame?,root,kit,clock,input,camera,scene,profile,host,needsEffects,signal})` trả update/resize/dispose/snapshot. host có submit chính xác, recorder tùy chọn đã cấu hình đúng cue, onEvent/result/cancel; camera.enter/setPreset, actor.update/releaseHolds và audio.play đều tùy chọn. Host recorder không được có callback enqueue trùng; mount enqueue đúng accepted event. Không tự tạo loop/render/camera. Mouse/Space hold, WASD, Q/E, F/R, Tab, stick/slider và pointercancel; blur/Esc/disconnect/abort/timeout/leave đều giải phóng. Input/camera lease do frame G3a giữ. Kết quả server thay estimate qua update({authoritative}).
- `createStevedoreProps({profile,design,task,materialFactory,canvasFactory,remainingBudget,withContainers=true,alreadyPresentQuay=false})` trả `{root,common,update(state),stats(),dispose()}`. Geometry/state facade, không renderer/camera/input/frame. Mét,+Y lên. Chỉ D5 cargo/pallet/chock/strap/handtruck/forklift/rack/yard marks; ISO/quay import createPortProps. MaterialFactory theo seam G3a; external owned:false không bị dispose. Dispose idempotent chỉ tài nguyên sở hữu; caller giữ scene/renderer. Common và kit chia cùng quota, cắt trang trí trước. Higher-profile cargo dùng LOD hộp bảo thủ, không có texture/thêu mối may chất lượng cao; H1 cần duyệt hình thức. g=N/A vì facade không render.

## Kiểm thử và bằng chứng

Tất cả đường dẫn evidence dưới `/work/evidence/g3b/`, tổng hiện dưới20MiB. Các lệnh có output/exit trong shared-results.json. Không sửa dependency, upstream tests, tolerance hay allowlist để xanh.

| Lệnh | Kết quả | Evidence |
|---|---|---|
| sha256sum -c SHA256SUMS tại packet | đạt | inputs-sha256.log |
| verify_contracts.mjs --requires JOB.md |18/18 | requires.log,requires-final.log |
| run_base_red.mjs G3b /work/repo /work/evidence/g3b |3/3 behavioral files đỏ bởi thiếu đúng module G3b, không ENV |base-red.json,base-red-g3b_*.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3b_*.test.mjs |16/16 đạt |own-final.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs |277 pass,2 fail,2 skip /281 |v2-final.log |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs |1975 pass,5 fail,102 skip,1 TODO /2083 |client-final.log |
| node tools/qa/g3b_shots.mjs --out /work/evidence/g3b |đạt,9 ảnh cuối+flag-off,0 pageerror |qa-summary.json,installed-session/summary.json |
| node tools/waterbfs.mjs |5 đích tới được |waterbfs.log |
| node tools/ci_brand_grep.mjs |FAIL kế thừa: js/gfx/profile.js:4 |brand.log,brand-base.log |
| verify_contracts.mjs --provides JOB.md |5/5 |provides.log |
| node --check từng JS/MJS thay đổi |đạt |syntax.log |
| git diff --check/stat/name-status g3-base |đúng allowlist |diff-check.log,diff-stat.log,diff-names.log,scope-audit.json |

Mỗi tệp lỗi được chạy lại trên /work/base-G3b với cùng loader/deps; v2-final-classification.json/client-final-classification.json và từng *-base-tests*.log lưu lệnh. Danh sách lỗi kế thừa chính xác:

1. migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS.
2. migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS.
3. all shipped VI/EN keys and text are complete and intact.
4. E10 every pinned Git, host or box input declares its environment contract.
5. E15 allowed shader statements are pinned; interfaces and texture reads equal base.
6. X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures.
7. every J11 CSS rule excludes the desktop HUD.

A16a facade texture memory acceptance là TODO sẵn có, không cộng vào fail; base rerun exit0 và cùng TODO. Skips giữ nguyên ENV, không mô tả thành đạt. Không có lỗi G3b hay suite mới. Brand-base có cùng một hit; changed-file scan dùng scanBrandText cho toàn bộ12 tệp thay đổi, không thêm ngoại lệ. Static isolation so sánh mọi base-existing executable byte; các dormant upstream owned paths được ghi rõ, không exempt nguyên thư mục. Default boot có0 request js/jobs4/port/* và css/v2/port*.

Trace fixture gồm19 trace thường (4bậc×3 band,phụA/B×3 band,drop/retry) và6 trace ca tàu. Các mức thường1,25/1,00/0,80; signaller1,25/0,98/0,80; binding1,25/1,00/0,8222 (hủy thử rồi hoàn tất4pin đúng thứ tự), đều trong±0,03. Kiểm bot<120ms,zero jitter,reaction forged,task/rank/role substitution,unknown load,duplicate/missing ops,wrong order,unreachable movement/height,early completion. Recorder kiểm8phút,1800/2000 events,Unicode complete-body256KiB và reserve release. Không dùng clock/rng toàn cục trong rule.

## Ảnh, cảnh và giới hạn

Hai lượt hình nối tiếp: lượt đầu trong initial-visual để phát hiện/kiểm bản trước polish; lượt nghiệm thu cuối là một Chromium duy nhất do /opt/box/game-shot.mjs mở, CDP tái dùng page cho game+mọi shot, không Chrome đồng thời. 1280×720,390×844,844×390; T1/T0,day/night,rain,dry,reduced motion; carrying/aligned/forklift-rack/foreman/chu-active/touch-hold/touch-cancel. Camera follow/place và assignments/completion hiện trong snapshot. Tất cả button có ít nhất44px. Đã xem ảnh cuối; touchCancel không tự place, completion1,25 và0CSS/lease. Stage ghi rõ test kit-port double, không giả G14 thật. View canvas giới hạn960×540 dù viewport lớn.

FAIL còn lại: ảnh landscape/portrait cho thấy controls/ghost/manifest/hint còn chồng nhau ở vài trạng thái; cần sửa bố cục D5 mobile trong lượt tiếp. Cargo higher profiles hiện dùng conservative box LOD, chưa hoàn thiện pillow/seam/slat appearance. Không nâng claim hình thức thành GO. Chỉ props/DOM nguyên gốc theo design; không dùng art tham khảo. Phần này là lý do PARTIAL riêng ngoài inherited gates.

| Profile | Calls phân bổ | Tris | Tex MiB | Particles | Lights thêm | Render calls/tris | g |
|---|---:|---:|---:|---:|---:|---|---|
| T3 | 11 | 1358 | 0.0833 | 0 | 0 | 10/1346 | N/A |
| T2 | 11 | 1358 | 0.0833 | 0 | 0 | 10/1346 | N/A |
| T2M | 11 | 1294 | 0.0833 | 0 | 0 | 10/1282 | N/A |
| T1 | 11 | 778 | 0.0833 | 0 | 0 | 10/766 | N/A |
| T0 | 9 | 590 | 0.0833 | 0 | 0 | 9/590 | N/A |

Các con số là whole active task scene delta gồm common ISO/quay và toàn bộ kit (task thợ cả9kiện, cùng batch/draw ceiling cho manifest6–12). DOM G14/guides không GPU;2đèn môi trường của QA stage thuộc base preview, được ghi riêng trong draw.baseEnvironmentLights, kit không tạo đèn. Mỗi prop kiểm trần D5; cả T0 còn dưới10calls. H1 phải đo frame-time/budget nền và hình thức trên GPU thật. __hp.tier=1, __hp.gpu=SwiftShader được lưu; không dùng thời gian CPU làm perf.

Diag đã tái dùng checks tools/diag.mjs trong cùng browser: hp.diag/traffic/NPC/boat heights/questText sạch ở snapshot; checkHerokit thiếu audit/herokit_keep_v1.json ở HEAD. flag-off-world.json giữ exact lỗi và718/718 matched. Không chạy tools/diag.mjs trực tiếp vì launch.mjs là GPU Windows; không mở browser thứ hai cho diag. Đây là supported box limitation, không fake pass. Waterbfs đã chạy đúng một lần,5đích đạt. Tour world không đổi, không dựng cảng vào world; bộ ảnh stage là phạm vi visual G3b.

## Scope, bàn giao và việc còn lại

Chỉ11 tệp mới allowlisted và1 EOF append KNOWLEDGE.md. Không sửa generated outputs,assets,symlink trong patch,package/lock,loader,global hooks,world,phone,registry,server hoặc phần G3khác. scope-audit.json và diff-* ghi exact names/status. Không push. Commit lõi 69885ca; commit nghiệm thu cuối chứa toàn bộ phần sửa đã kiểm và handbook/report.

I1: nối plugin/mount qua flag rõ ràng, trusted tasks/complete submit metadata, G0 needsEffects, input/camera/N1 hooks, anchors surveyed, materialFactory XB3 và manifest Pages; module dormant. H1: GPU thật/camera/contrast/hình thức D5 và trừ base-world budget, ưu tiên kiểm mobile. G3f: chuyển G3c replay track/milestones sang adapter nêu trên, giữ5 hướng signals và4pins/container; không dùng role task làm economy job. G3g: auth/membership/revision/replay persistence,migration238 và settlement; G3h: indices,realG2/G14,solo/lobby. G6g: dùng generic mixed settlement G3f và mixed tables G3g lọc kind; G3b không có handoff tiền trực tiếp. Chủ dữ liệu G3a giữ mọi tuning cần thay sau này.

Cần hoàn tất ở follow-up: bố cục mobile không chồng lớp và hình thức cargo ở profile cao; owner nền xử lý7test fail/brand hit/herokit thiếu. Remote helper không hỗ trợ trong lượt này: đã chọn phương án2NPC mà task cho phép. G3f/G3h/I1/H1 vẫn là handoff của đúng chủ, không thay mock cho integration bắt buộc.

STATUS: PARTIAL: lõi/rules/roles/props/mount và16tests đạt; mobile/appearance còn dở, shared suite/brand/diag còn lỗi nền được chứng minh.
