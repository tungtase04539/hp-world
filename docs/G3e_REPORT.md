# G3e — Xưởng hàn

Đã hoàn thành plugin/replay/roles/mount/props G3e; test riêng27/27 và visual18ảnh đạt. Kết luận PARTIAL do full diagnostic thiếu keep input và brand gate toàn repo còn một hit kế thừa.

Base: `40317177621534a70c8ef20c9611e9d4f8f833e7` (`g3-base`). Bắt đầu 05/11/2026 21:32 UTC; dừng feature trước 06/11 00:02 UTC, hard stop 00:32 UTC. Feature đã khóa 23:28 UTC. Không push, cài gói, gọi tác tử con hoặc sửa wiring/upstream.

18 REQUIRES và SHA256 packet đạt; 3 Provides đạt. Dùng D5/XD1 và `PORT_DESIGN` của G3a; toàn bộ hình học/normal ripple tự dựng, không dùng ảnh tham chiếu làm asset. Không thay tuning hay tolerance. G0 giữ kinh tế/nhu cầu; G2 giữ nhóm/trả công; I1 và G3h giữ tích hợp.

`welderPlugin` (`tho_han`, `port`) có `tho_chinh/tho_phu`, `makeTask(seed,rank,ctx)`, `makeRoleTask(seed,role,ctx)`, `score`, `minDurationS`. Context cần bảng thật `{rows,validation}`; role API lấy `ctx.rank`. Học việc chỉ mài/chải ở vai chính; Thợ hàn tấm phẳng; Thợ cả và Chủ đang chơi hàn ngửa/ống. Không sinh thu nhập thụ động. Task đóng băng chứa `seams` (id/mode/pointsM/kind/lengthCm/radiusCm), rustPatches/slag/pipe, controls/cues và nguồn context tin cậy. Thợ phụ có rhythm id/peakAtMs/targetMs/seamId. Scorer tái sinh task, nhánh theo task.role; ordinary `ca_tau_round` luôn trả `group_round_task`.

`stepWeld(state,input,dtS,task)` nhận input chuyển động `{from,to,valid,problem?}`; control state do `applyWeldInput` tái dựng. Dùng `createWeldReplay(task).enqueue/advanceTo/snapshot` cho wire log hoàn chỉnh. Reducer không đọc DOM, mạng hay đồng hồ ngoài. `replayWeld` dùng fixedStep G3a 120Hz. Thời gian hiệu lực pt/press/release là tick chứa input; timestamp gốc vẫn kiểm gap tối đa400ms. Mốc press/release đứng yên suy ra từ input đã ghi, không thêm wire event hoặc chiều dài. Link tối đa10cm, release cuts và union chiều dài từng đoạn10cm chặn nhảy/mất đoạn/đếm trùng. Pointer giữ cm phân số.

Nhiệt dùng đúng tuning G3a: a=.55/s, b=.35/s, c=3/m, tốc độ đích .04m/s, dải đủ [.4,.75], quá nhiệt >.9. >180 tick liên tục mới cháy; giữ mỏ đứng yên vẫn tích nhiệt/cháy nhưng không làm xong đường hàn. Vết cháy giữ tại đoạn bị tác động; làm tiếp sau nguội không lây cháy sang mọi đoạn. Mồi ≤6mm; travel perfect ≤4mm/±20%/đủ nhiệt, good ≤8mm. Cool cần6 giây thật trước gõ xỉ; kiểm riêng đúng biên và trước biên. Công việc xấu nhưng đủ thao tác vẫn hợp lệ, không đánh đồng với thiếu việc.

Main nhận helper qua `ctx.helper={task,events}` từ authority, kiểm lại bằng scoreLog G0 rồi dựng steadyWindows. NPC mặc định giữ vững. Helper quality độc lập; không nhận boolean vững/nhiệt/chất lượng từ payload. Không có vai hàn trong ca_tau. Không có settlement/migration/server route của G3e.

Mount dùng frame G3a và cổng kit G14 được inject; sân thử ghi rõ double ABI, không thay nghiệm thu kit thật G3h. CSS lazy/refcount; leases input/camera và listener được trả khi dispose. Hold/drag, Space gõ xỉ, Q/E hoặc nút xoay, overview và touch tip cách ngón56px; đổi kích thước lấy bounds hiện tại. pointercancel/blur nhả arc/audio/mask ngay; Esc/disconnect/abort hủy một lần. Update live chỉ bơm ≤30 tick; finish xả backlog trước khi cho body. Đánh dấu ước tính; kết quả authority thay nhãn kể cả ca không hợp lệ. Needs.effects chỉ truyền heavyTaskMul vào actor, không hạ quality. Trong landscape hàn ống, nút hold-toggle phụ được ẩn để dành chỗ cho bốn điều khiển chính; có thể inject holdToggle khi mount.

Props gồm bàn/tấm, máy/xe đẩy/bình, cáp/mỏ/kẹp/máy mài, ba rèm, jig ngửa/ống/giá và bead. Sàn dùng common factory; bead nguội6s OKLab, normal64² tự sinh ở T2+, particles/light theo profile. Rèm T0/T1 opaque; T0 không hạt/cáp mesh/light, hướng dẫn DOM. Camera hook chuyển preset/overhead override trong phạm vi job; không sửa ánh sáng hay postprocessing toàn cục. Mưa/lạnh không ngăn thao tác; giờ đêm chỉ là presentation của context.

27 test riêng đạt. Cả4 behavioral files đỏ trên base cô lập do thiếu đúng module G3e, không phải thiếu dependency/loader. Fixtures có3 endpoint1.25/1/.8±.03 cho từng rank chính và helper, chạy own scorer cùng replayLog/runTask thật của G0. Có pair hoàn chỉnh, NPC/helper xác minh, frame20/30/60, input200/400ms, timestamp lệch tick, wrap ống/xoay, ngửa, các biên4/8/6mm, nhiệt/cháy/nguội, NaN/Infinity/heat giả, thứ tự/thao tác thiếu/trùng/bot, nhu cầu thấp/lạnh, leases/cancel/dispose và material bên ngoài. Ca8phút có1.304event,101.645byte toàn body kèm shiftId/taskId/round/revision/reqId, quality1.25. Kiểm riêng throttle1800, reserve release2000 và biên262.144byte UTF-8.

Các lệnh nghiệm thu chạy từ `/work/repo`, cùng net loader và dependency đã có; client suite chạy một lần mỗi glob sau khi feature đóng. Kết quả cuối:

| Lệnh | Kết quả | Evidence trong `/work/evidence/g3e/` |
|---|---|---|
| `sha256sum -c SHA256SUMS` (cwd `/work/attach/G3e-in`) | PASS toàn packet | inputs-sha256.txt |
| `node /work/attach/G3e-in/verify_contracts.mjs --requires /work/attach/G3e-in/JOB.md` | DEPS_OK:18/18, kiểm trước feature | requires.txt |
| `node /work/attach/G3e-in/verify_contracts.mjs --provides /work/attach/G3e-in/JOB.md` | PASS3/3; import/behavior cũng đạt | provides.txt |
| `node /work/attach/G3e-in/run_base_red.mjs G3e /work/repo /work/evidence/g3e` |4/4 behavioral files đỏ bởi thiếu module G3e, đúng loader/deps | base-red.json, base-red-g3e_*.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3e_*.test.mjs` |27pass,0fail/skip/TODO | own-final.log |
| `node tools/qa/g3e_shots.mjs --out /work/evidence/g3e` | exit0,18ảnh job + flag-off, trace UI live=replay | shots.json, flag-off/summary.json, visual-review.md |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` |292tests:288pass,2fail kế thừa,2ENVskip | shared-v2.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` |2083tests:1975pass,5fail kế thừa,102skip,1TODO kế thừa | shared-root.log |
| `node tools/waterbfs.mjs` | exit0;5/5 điểm đến tới được; chạy đúng một lần | waterbfs.log, water_debug.png |
| `node tools/ci_brand_grep.mjs` | exit1;1hit cũ tại `js/gfx/profile.js:4`; base cùng output | brand.log, base-brand.log |
| `node --import ./tests/net/register.mjs /work/evidence/g3e/audit.mjs` | Scope/EOF/static graph/brand từng tệp/budget PASS | audit.log, scope.json, isolation.json, brands-changed.json, budgets.json |
| `git diff --check g3-base`; `git diff --stat g3-base`; `git diff --name-status g3-base` | PASS whitespace;15tệp đúng scope | diff-check.txt, diff-stat.txt, diff-name-status.txt |
| `node --check` cho9JS/MJS đổi + module stage trích xuất |10/10pass; lệnh từng tệp ghi nguyên văn | syntax-check.json |
| `node /work/evidence/g3e/check_herokit.mjs /work/repo` và cùng lệnh với `/work/base-G3e` | exit1 cả hai,718/718footprint; thiếu committed keep | herokit.json, base-herokit.json, diag-result.json |

Mỗi tệp lỗi được chạy lại độc lập ở candidate và `/work/base-G3e` bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>`; lệnh/cwd/exit/time đầy đủ trong `shared-results.json`, cả hai log trong `candidate-*.log`/`base-*.log`. Cả tên test và phần assertion bằng nhau (`classification.json`:7hard failures kế thừa,1TODO kế thừa,0unmatched, allAssertionsEqual=true). Không có lỗi suite mới.

| Tệp | Tên test lỗi/TODO khớp base |
|---|---|
| tests/v2/migration_220.test.mjs | `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`; `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS` |
| tests/d5_brand.test.mjs | `all shipped VI/EN keys and text are complete and intact` — key của phone fleet |
| tests/e10_hermetic_census.test.mjs | `E10 every pinned Git, host or box input declares its environment contract` — gfx_street_data/g9_phone |
| tests/e15_vehicle_lamps.test.mjs | `E15 allowed shader statements are pinned; interfaces and texture reads equal base` |
| tests/gfx_capture_gate.test.mjs | `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures` |
| tests/j11_phone_fit.test.mjs | `every J11 CSS rule excludes the desktop HUD` |
| tests/a16a_facade.test.mjs | TODO: `facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB`; exit0/TODO1 ở cả hai |

Hai skip v2 là packet G3a chưa cấp (`G3A_DESIGN_INPUT`), không dùng slice G3e để thay đầu vào G3a. Root102skip và1TODO được giữ nguyên, không tính là pass. Parser ban đầu gộp TODO A16a vào unmatched vì exit0/ký hiệu cảnh báo; `classify_shared.py` đối chiếu lại tên/TODO/assertion từ chính hai log. Giữ `inheritance-raw.json` và bản phân loại đầy đủ, không chạy lại toàn client suite.

Brand toàn repo còn FAIL dù0hit trong15tệp đổi (handbook chỉ quét phần append). Raw token và tất cả allowed/encoded entries ở brand.log/base-brand.log; hai output giống hệt. Không thêm exception và không sửa `js/gfx/**` ngoài scope. Gate này cùng keep input diagnostic là lý do giữ PARTIAL; I1/chủ module xử lý ở lượt tích hợp.

| Profile | Calls toàn scene | Triangles | Texture MiB | Particles | Lights | Calls rig | Tri rig / trần D5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| T3 | 5 | 1176 | .015625 | 108 | 1 | 4 | 1152 / 5200 |
| T2 | 5 | 1176 | .015625 | 72 | 1 | 4 | 1152 / 5200 |
| T2M | 5 | 1176 | .015625 | 36 | 1 | 4 | 1152 / 2800 |
| T1 | 4 | 816 | 0 | 18 | 0 | 3 | 792 / 1600 |
| T0 | 3 | 422 | 0 | 0 | 0 | 2 | 398 / 700 |

Đây là allocation của toàn job, gồm common1call/24tri; rig ≤4call. Tất cả dưới trần whole-scene và D5 prop. `g`: N/A, không có phép đo renderer/GPU được chứng nhận trong hộp; G3g server không có renderer. CPU stage chỉ kiểm chức năng/hình và count, không suy FPS/thời gian khung.

Bằng chứng ở `/work/evidence/g3e/`: requires/provides, inputs-sha256, base-red*, own-final.log, long-submit.json.gz/long-shift.txt, budgets.json, isolation.json, brands-changed.json, scope.json, visual-sources.json, shots.json, self_review.md và log shared suite. Root node_modules không có sẵn; dùng symlink ignored tới cây server/node_modules đã cài, không tải/copy/vendor dependency. Base helper dùng cùng loader/deps.

Static audit kiểm2.545 executable có trên base: không tệp nào thay đổi. Ba consumer base đúng tên: `js/jobs4/port/frame.js`, `js/jobs4/port/props.js`, `js/shared/v2/jobs/port/common.js` chỉ import design G3a. Không tìm thấy consumer G5/G6 import port trên dispatch này. Graph boot từ main không có port edge; final default-URL network proof được lưu riêng. Ngoại lệ duy nhất tệp cũ là một mục EOF KNOWLEDGE.

Các lượt ảnh trước được giữ trong attempt1/2/3: lỗi UI resume/cool đã sửa; lỗi relative stage gây co vùng thao tác đã sửa; lượt3 có16ảnh và hai UI trace đạt nhưng QA snapshot sau dispose dereference DOM đã gỡ, đồng thời chưa chứa bản sửa tick cuối. Không dùng chúng làm proof cho source cuối. Lượt cuối PASS bằng một Chromium qua `/opt/box/game-shot.mjs`:18ảnh job + default `/index.html` flag-off, không pageerror/console error/request/HTTP/GLB lỗi, không request port. Profile sân thử T1/T0 được inject; thế giới thực báo `__hp.tier=0`, GPU ANGLE Vulkan SwiftShader. Ma trận1280×720/390×844/844×390, ngày/đêm, rain, T0 reduced motion; mài/chải, flat bead/heat, ngửa/ống và pipe portrait/landscape đều đã xem trong `visual-review.md`/`contact-final.png`. Nút≥44px, touch clearance56px. Hai trace UI hoàn chỉnh thợ chính1.034event/thợ phụ58event đều1,25 và state live bằng replay; dispose trả21/21lease input/camera, CSS0. Cả12hash nguồn pin trước launch vẫn khớp. Profile tạm đã dọn; shared-suite browser nội bộ chỉ chạy tuần tự sau session này theo luật.

Chẩn đoán herokit: các kiểm world/traffic/NPC/vehicle hỗ trợ không báo lỗi trên lượt cuối (`diag-result.json`, runtimeProblems=[]);718/718 footprint khớp, nhưng thiếu `audit/herokit_keep_v1.json` cả filesystem và Git snapshot. Không tái tạo input hay sửa upstream ngoài allowlist. Full diag độc lập không chạy vì chỉ được một browser; các kiểm world hỗ trợ được lấy lại trong session game-shot, kết hợp herokit riêng. Đây là gate chưa hoàn tất.

I1: wire plugin/mount qua indexes G3h; inject device profile, clock/input/camera leases, N1 actor/audio, XB3 materialFactory và metadata body thật. World anchor/Pages manifest/eventModifiers→G2 settle vẫn thuộc I1. Context helper phải là log authority đã xác minh, không phải submit boolean của client.

H1: kiểm GPU thật T3/T2/T2M, appearance/contrast/arc và toàn scene consumer, dùng các allocation trên để trừ quota; cấp lại keep input cho full diag. I1/chủ module tiếp nhận brand gate và7 lỗi suite kế thừa nêu tên ở trên. G3h: chứng minh frame với createV2Kit thật và G2 online/solo; không coi double ở sân thử này là integration kit thật.

G6g: G3e không có mixed settlement/store và không cấp vai hàn cho ca_tau; dùng G3f planMixedSettlement và mixed tables G3g lọc kind theo contract riêng. Chỉ envelope/fixed-step chung có thể tái dùng, không có quyền mở rộng scope ở đây.

Phạm vi chính xác so `g3-base` (C12):

```text
M	KNOWLEDGE.md
A	css/v2/port/welder.css
A	docs/G3e_REPORT.md
A	js/jobs4/port/welder.js
A	js/jobs4/port/welder_props.js
A	js/shared/v2/jobs/port/weld_physics.js
A	js/shared/v2/jobs/port/welder.js
A	tests/v2/fixtures/g3e_long.json
A	tests/v2/fixtures/g3e_traces.json
A	tests/v2/g3e_mount.test.mjs
A	tests/v2/g3e_physics.test.mjs
A	tests/v2/g3e_plugin.test.mjs
A	tests/v2/g3e_security.test.mjs
A	tools/qa/g3e_shots.mjs
A	tools/qa/g3e_stage.html
```

STATUS: PARTIAL: plugin/replay/roles/mount/props,27 test riêng và18ảnh job đạt;0lỗi suite mới. Full diagnostic thiếu committed keep input; brand gate toàn repo còn1hit kế thừa ở tệp ngoài scope.
