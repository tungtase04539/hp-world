# G3b — bốc xếp và bộ đạo cụ D5

**Kết quả hiện tại G3bFUFU (06/11/2026):** 17/17 G3b tests và lượt `g3b_shots` hoàn chỉnh đạt (18 ảnh stage + flag-off, 16/16 layout checks, gồm touch PC 1280×720). Cargo trở lại một batch hộp 12 tris/kiện; H1 giữ hình thức cargo. Mobile overlap đã sửa; STATUS tổng vẫn PARTIAL vì inherited gates, H1/GPU và thiếu ref noibo để đối chiếu byte. Bằng chứng lượt mới: `/work/evidence/g3bfufu/`; mục cuối cập nhật chi tiết.

Phần G3b dưới đây là lịch sử nghiệm thu ban đầu; các số suite/evidence cũ không phải kết quả chạy lại G3bFUFU.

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

FAIL lịch sử (đã sửa và kiểm lại ở G3bFUFU bên dưới): ảnh landscape/portrait từng có controls/ghost/manifest/hint chồng nhau. Cargo higher profiles hiện dùng conservative box LOD, chưa hoàn thiện pillow/seam/slat appearance. Không nâng claim hình thức thành GO. Chỉ props/DOM nguyên gốc theo design; không dùng art tham khảo. Phần này là lý do PARTIAL riêng ngoài inherited gates.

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

Bàn giao hiện tại: bố cục mobile đã qua G3bFUFU; H1 giữ hình thức cargo ở profile cao, owner nền xử lý các fail/brand hit/herokit thiếu nêu ở mục G3bFUFU. Remote helper không hỗ trợ trong lượt này: đã chọn phương án2NPC mà task cho phép. G3f/G3h/I1/H1 vẫn là handoff của đúng chủ, không thay mock cho integration bắt buộc.

## G3bFUFU — 06/11/2026

Base follow-up: `c9cea3e` (lịch sử đã làm phẳng). Commit sớm `33723e7` hoàn nguyên cargo, `bf1f128` sửa HUD và runner. Chỉ sửa 8 đường dẫn allowlisted, gồm EOF append KNOWLEDGE.md; không đổi export/signature hoặc rule/scoring. Primer đọc đầu tiên, không mạng/cài gói/push/tác tử con.

Cargo: bỏ atlas, pillow/slat geometry, mesh `stevedore-cargo-<kind>` và quota/cắt theo loại. Một `stevedore-cargo` InstancedMesh chứa mọi loại/profile, hộp 12 tris/kiện, không texture cargo. Geometry đạo cụ khác giữ nguyên. `appearance()` tiếp tục dựng đủ sáu loại T2/T3, trả batch/count/tris/map và ảnh ghi rõ LOD hộp. **Hình thức cargo profile cao vẫn là conservative box LOD, không có pillow/seam/slat hoàn thiện; H1 sở hữu việc đó.** G3f tiếp tục đo outdoor budget có cargo.

Giới hạn nguồn: hộp không có ref `noibo`, object primer `65db57b3` hay object unreachable; không thể chạy `git checkout noibo` hoặc chứng minh byte-identical với noibo. Đã hoàn nguyên các thay đổi cargo ART chỉ rõ, không dựng lại tổ tiên Git. `baseline.json` và nguồn đầu vào `.base.gz` lưu bằng chứng. Regression test mới thất bại đúng assertion batch T3 trên base c9cea3e, đạt trên candidate; không phải lỗi thiếu module/dependency (`cargo-base-red.log`, `tests-final.log`).

Layout 844×390 dùng manifest rail 92px có scroll, gauges một hàng 36px, joystick 64px neo mép dưới trái, actions và fork slider ở mép phải. Panel nền alpha .86; step/ghost có backing đặc. Khi foreman, touch-hold và touch-cancel, phần giữa sạch HUD rộng454/820px =55,366% canvas, cao ít nhất152px. Gauges không overflow; không overlap/clipping, không ẩn feedback để qua check. Gauge text rút gọn vẫn giữ cân bằng, kg, coverage, fork height/tilt và giới hạn tải. Chỉnh aspect của QA camera theo stage thật để ảnh không bị kéo theo kích thước host.

“Kiện N/N” là slot `.pc-port-step`, đã có plate đặc và border ở mọi viewport. Runner đo computed foreground/background của cả step và load ghost, ép day/night ở từng trạng thái: contrast thấp nhất11,300:1 ngày và12,739:1 đêm (yêu cầu4,5:1). Min nút thấy được70,656×44px; joystick/slider đều≥44px. CSS giữ scope `.pc-port.pc-stevedore`.

Runner giữ nguyên check overlap/target/bounds, bổ sung scene-width/contrast/source hashes và hai shot foreman T1 portrait/landscape. Lỗi layout được tích lũy thành FAIL tới cuối lượt, không abort giữa ma trận. Lượt đầu đã chạy hết18ảnh/16checks nhưng fail3gauge overflow khi không mang kiện (`initial-shots/`, `initial-shots.log`); không xóa bằng chứng đó. Lượt cuối đã chạy lại trọn vẹn trong một session Chromium mới, không đồng thời hai Chrome.

| Lệnh / kiểm tra lượt G3bFUFU | Kết quả | Bằng chứng tại `/work/evidence/g3bfufu/` |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3b_*.test.mjs` |17 pass,0fail/skip/cancel |tests-final.log |
| `node tools/qa/g3b_shots.mjs --out /work/evidence/g3bfufu/shots` |exit0,18ảnh stage + flag-off,16/16layout; cả touch1280×720 |shots.log,shots/qa-summary.json,shots/layout-checks.json |
| full v2: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` |721tests:705pass,3fail kế thừa,13skip,0cancel |v2-final.tap,v2-command.json |
| full root: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` |2158tests:2046pass,9fail kế thừa,102skip,1TODO,0cancel |client-final.tap,client-command.json |
| requires / provides packet G3b |18/18,5/5 |requires.log,provides.log |
| regression cargo trên base c9cea3e |đỏ đúng batch assertion T3 |cargo-base-red.log |
| inherited static checks: candidate rồi base, cùng5tên |cùng5fail |inherited-static.json, inherited-static-{candidate,base}.tap |
| migration220: candidate rồi base, cùng deps/loader |cùng2fail |inherited-migration.json, inherited-migration-{candidate,base}.tap |
| `node tools/ci_brand_grep.mjs`, candidate/base |cùng1hit `js/gfx/profile.js:4`; không phải hit mới |brand.log,brand-base.log |
| `node tools/waterbfs.mjs` |5đích tới được |waterbfs.log |
| syntax/diff/scope/source hashes |đạt; API nguyên signature; KNOWLEDGE append-only |syntax.log,scope-audit.json,final-qa-verification.json |

Whole active task budget trong lượt cuối khớp bảng lịch sử ở trên: T3/T2=11calls/1358tris; T2M=11/1294; T1=11/778; T0=9/590; tất cả0,083333MiB (common texture, không cargo atlas),0particle/đèn thêm. Draw lần lượt10/1346,10/1346,10/1282,10/766,9/590. `appearance()` T2/T3 đều sáu instance,12tris/instance,texture=false. `metrics.json` ghi raw rectangles, contrast, counts và cancellation/completion.

Lượt cuối: 0pageerror,0HTTP/requestfailed,0GLB cuối lỗi, default boot0request G3b. Helper `/opt/box/game-shot.mjs` exit0/pass; cả completion valid1,25 và input/camera/hook leases0, CSS links0. Diag dùng lại checks trong session: herokit thiếu `audit/herokit_keep_v1.json` ở HEAD (722/722 object matched); không sửa/fake pass, không chạy GPU Windows launcher. SwiftShader T1 chỉ chứng minh hành vi/counts, không chứng minh hiệu năng. Stage dùng G14 double ghi rõ; G3h/I1/H1 integration và GPU vẫn bàn giao đúng chủ.

Cả12 shared failures đã chạy lại nguyên tệp lỗi trên worktree base `c9cea3e`, cùng loader và bộ deps server cài sẵn (liên kết ngoài patch), serial sau khi client suite kết thúc. So sánh theo tên: **0fail mới**. `suite-comparison.json` ghi command/exit/counts và từng `base-*.tap`; không sửa test/threshold hay file ngoài allowlist. Danh sách đầy đủ theo lượt full hiện tại:

1. `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`
2. `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`
3. `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS`
4. `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract`
5. `all shipped VI/EN keys and text are complete and intact`
6. `E10 every pinned Git, host or box input declares its environment contract`
7. `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
8. `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`
9. `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
10. `X0a all static shader targets exist`
11. `every J11 CSS rule excludes the desktop HUD`
12. `two generator runs produce byte-identical checked-in outputs`

TODO riêng vẫn là `facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB` (A16a2 thiếu citygen); không tính vào9fail và không mô tả là PASS. Skips giữ đúng số ENV/history của lượt full; không coi skip là đạt. Những số277/1975 và7fail ở phần lịch sử không được dùng thay cho số full mới705/2046 và12fail.

Final self-review: `/work/evidence/g3bfufu/self_review.md`; đã xem đủ19ảnh cuối (`visual-review.json`). Toàn bộ evidence hiện dưới6MiB, gồm cả lượt đầu fail được giữ lại; không có dump chưa commit, không push. Cả4mục follow-up đã xử lý/QA trong phạm vi có nguồn: cargo ngân sách, bố cục đủ3viewport, backing contrast, tests/shots hoàn chỉnh. Đối chiếu byte noibo vẫn không thể chứng minh do thiếu ref/object; không nhận exact restore là đã xác minh.

STATUS: PARTIAL: G3bFUFU cargo/HUD/contrast đạt17tests và16layout/full18stage shots+flag-off; shared suites có12fail kế thừa,0fail mới; H1 cargo appearance/GPU và đối chiếu byte noibo còn mở.


## Lỗi kế thừa từ base (theo tên, merge G3bFUFU)
- 5 static: d5_brand (all shipped VI/EN keys), e10_hermetic_census, e15_vehicle_lamps, gfx_capture_gate (X0aF parity), j11_phone_fit — cùng 5 trên base.
- 2 migration_220 (public, game) — cùng 2 trên base.
- Rail manifest landscape nay tự cuộn tới kiện đang cầm (scrollIntoView); hàng đã xong đậm hơn (opacity .8); nhãn càng xe có title "Tải trọng tối đa 1.500 kg".

## G3bFUFUFU — 06/11/2026: polish manifest, camera QA và nhãn tải

Base của lượt này là `e4b9050` (snapshot đã làm phẳng); commit sớm `2ad3d40`. Đọc `/work/attach/primer/PROJECT_PRIMER.md` đầu tiên. Chỉ sửa stevedore UI/CSS, hai công cụ QA, báo cáo này và EOF append `KNOWLEDGE.md`. Không đổi public export/signature, task/replay/scoring; `stevedore_props.js` giữ nguyên byte so với base, gồm cargo geometry, tris và batch/draw contract G3f. Không cài gói, dùng mạng ngoài, tác tử con hoặc push.

- Rail ngang giữ 92px và thuật toán tự cuộn tới kiện đang cầm. Mỗi hàng dùng font 10px, line-height 14px, một dòng có ellipsis và title đầy đủ. Cả năm check rail hẹp đo đúng 18px/hàng, một dòng; không còn hàng hai dòng bị cắt. Không ẩn hàng đã xong.
- Hàng manifest có backing đặc theo theme, done dùng gạch ngang ở opacity 1. Runner thêm đúng `.pc-stevedore-manifest li` vào check contrast ngày/đêm, ghi rõ piece/state và tính opacity vào màu chữ. 330 mẫu label, trong đó 116 mẫu done, đều đạt; min ngày/done 11,300:1, đêm 12,739:1 (ngưỡng 4,5:1).
- Nhãn xe nâng tách hai hàng ở portrait/PC: trạng thái càng và `tải ≤1.500 kg`. Landscape giữ `≤1.500 kg` ngắn cùng title `Tải trọng tối đa 1.500 kg`. Runner kiểm text, title và vị trí hàng tải.
- Chỉ camera sân QA portrait kéo lùi khoảng cách/cao ×1,85. Stage đồng bộ aspect với kích thước thật khi render và qua ResizeObserver sau tải CSS/đổi viewport; cleanup ngắt observer. Check mới chiếu bounding box xe nâng vào camera và đòi toàn bộ nằm trong ±0,95 NDC. Bốn check portrait đạt; biên trái xấu nhất −0,8344. Camera runtime và props không đổi.

Lượt ảnh đầu đủ 18 stage + flag-off/16 check đạt, nhưng xem ảnh phát hiện camera aspect cũ sau reload CSS và xe nâng còn cắt mép trái. Giữ summary/ảnh đầu ở `initial-shots/`, số đo `first-run-metrics.json` và probe `camera-probe.json`; không dùng pass layout cũ thay cho review hình. Log console đầu bị ghi đè khi bắt đầu rerun, summary/ảnh gốc còn đủ. Lượt thứ hai đã hoàn tất, `shots/qa-summary.json` pass và helper exit 0; terminal ngoài báo 143 sau khi ghi kết quả. Lượt chốt chạy cùng candidate trong subprocess session riêng, **exit 0**, ghi ở `final-shots-command.json`; không đổi ngưỡng để né lỗi.

| Kiểm tra lượt G3bFUFUFU | Kết quả | Bằng chứng dưới `/work/evidence/g3bfufufu/` |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3b_*.test.mjs` |17 pass, 0 fail/skip/cancel/TODO |`tests-final.log` |
| `node tools/qa/g3b_shots.mjs --out /work/evidence/g3bfufufu/final-shots` |exit 0, 18 ảnh stage + flag-off, 16/16 layout; completion valid 1,25, leases/CSS 0 |`final-shots.log`, `final-shots-command.json`, `final-shots/qa-summary.json`, `final-shots/layout-checks.json` |
| Bố cục bắt buộc |390×844, 844×390, 1280×720; giữ touch hold/cancel ở cả ba |`metrics.json`, ảnh và raw rectangles trong summary |
| Syntax JS/MJS/HTML module, diff/scope/hash |đạt; đúng allowlist, KNOWLEDGE append-only; props không đổi |`scope-audit.json`, `syntax.json`, `self_review.md` |

Đã xem ảnh portrait xe nâng/nhãn tải, landscape rail và PC; scene ngang vẫn rộng 55,366% canvas. Cả touchCancel không place ngoài ý muốn, completion một kết quả valid và thả hết input/camera/hook. Default boot 0 request G3b; không lỗi JS, request JS/GLB hỏng hoặc GLB cuối lỗi trong snapshot trước khi rời world. Helper ghi một console 404 `/favicon.ico` và tải Lê Chân bị abort khi rời world; không phải lỗi G3b. World diag vẫn thiếu `audit/herokit_keep_v1.json` trên base (721/721 object matched); không sửa ngoài scope. Không chạy lại full v2/root suites trong lượt polish này; số fail/skip ở các mục lịch sử chỉ thuộc lượt cũ, không nhận là số đo mới.

Chromium 156/SwiftShader T1 chỉ kiểm hành vi và hình, không chứng minh hiệu năng/GPU thật; G14 ở stage vẫn là double đã ghi nhãn. Các handoff H1/G3h/I1 và inherited gates ở trên giữ nguyên phạm vi riêng. Số đo thô, source hashes, giới hạn và review cuối ở `/work/evidence/g3bfufufu/`; không có asset hoặc dependency trong patch.

STATUS: PASS — G3bFUFUFU polish và kiểm thử/ảnh đủ ba viewport; không thay API hay cargo/G3f.

## FIX1

06/11/2026. Sân QA thay multiplier portrait ×1,85 bằng `tools/qa/g3b_framing.mjs`: lấy work rect từ canvas và các HUD đang hiện, giải trực tiếp khoảng cách/offset điểm nhìn để tám góc Box3 xe nâng nằm trong vùng này. Giữ hướng follow/place và FOV của PORT_DESIGN, recompute qua ResizeObserver. Chỉ task xe nâng dùng fit; bốn ảnh không xe nâng (`carrying`, `aligned`, `cargo-t2`, `cargo-t3`) có đủ ma trận world/view/projection giống BASE từng số, lưu `b-nonfork-camera-identity.json`.

Shooter kiểm mọi ca xe nâng ở port/land/pc, ghi canvas px, work rect px+NDC, biên xe và margin; phân biệt `forklift_cropped` với `forklift_under_hud`. Giữ check portrait ±0,95 cũ cùng 16 checks, contrast ≥4,5:1, targets ≥44px, manifest một dòng và nhãn tải. Chỉnh reader manifest để đọc ellipsis ở span tên và chỉ đếm fragments chữ: DOM flex hiện tại có rect của phần tử khác y với glyph; thêm assert lineCount=1, không sửa UI/CSS hay hạ ngưỡng.

Chạy cùng checker trên stage BASE nguyên byte: exit1, đúng 14 lỗi xe nâng (PC rack bottom −2,4162; portrait nằm dưới hint), không lỗi layout khác. FINAL `node tools/qa/g3b_shots.mjs --out /work/evidence/fix1/g3b-final`: exit0, 18 ảnh stage + flag-off, 16/16 checks và 14/14 ca xe nâng đạt. Canvas thực là 366×695 / 820×241 / 1256×571 cho viewport 390×844 / 844×390 / 1280×720. Margin fit 0,04 NDC, checker 0,02; thấp nhất thực đo 0,04, khoảng hở hint thấp nhất 4,82px. 330 mẫu contrast min 11,300:1, 192 targets min 44×44px, scene ngang 55,366%. Completion valid 1,25, một kết quả, held rỗng, input/camera/hook và CSS sau cleanup đều 0; không pageerror hay request stage hỏng.

Đã tự mở cả 14 PNG xe nâng: toàn bộ xe, gồm vùng hai bánh sau, nằm trọn phía trên thanh gợi ý ở cả ba viewport, không bị HUD cắt bánh. Góc nhìn hiện có vẫn có thể tự che mặt phía xa. Ảnh SwiftShader chỉ là bằng chứng framing. `tests/v2/g3b_framing.test.mjs` có 22 ca Node (overlay tổng hợp, slot thực, fit theo cả follow/place, Three projection độc lập, margin và behind-camera); cộng 17 ca hiện có thành 39/39, 0 fail/skip/TODO. Regression chung FIX1 104/104. Số đo đầy đủ và giới hạn ở `docs/FIX1_REPORT.md`, raw evidence `/work/evidence/fix1/`; camera game/G14 và props giữ nguyên. Kiểm thương hiệu toàn repo còn một hit giống BASE ngoài allowlist; không nhận yêu cầu zero-hit là đã qua.
