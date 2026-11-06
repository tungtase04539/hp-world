# G4e — Nem cua bể và cà phê

P1–P4 đạt 42 test riêng. Full v2 và full server rerun không có lỗi mới so với dispatch BASE; crash native G1 ở lượt server trước được giữ nguyên trong bằng chứng và đối chứng riêng. P5 thiếu matrix Chromium/số đo ngân sách; brand gate toàn repo còn một finding trùng BASE nên chưa đủ điều kiện GO.

Dispatch/BASE đã kiểm trong hộp: `8b5c29936cbb13d4f0ab23d20cc489de0ca8401e`. Facts giao việc: `9ada07ae431a`; primer ghi snapshot `65db57b33b75530bcdcc99b025c5d8d422e62c26`. Đã đọc primer trước mọi thao tác khác. Không có ref local `noibo`; đối chiếu phạm vi bằng BASE được lưu ở `/work/evidence/g4e/BASE.txt`, không tạo ref thay thế. Hash các nguồn thực đọc: `source-hashes.txt` trong cùng thư mục evidence.

Mã cuối được kiểm tại `a43160f7898376975ad5b8a7c9dced3076afea49`. Các checkpoint trước: `8c819e4`, `fea305e`. Commit báo cáo sau cùng không thay mã đã test. Các SHA facts/primer ở trên là metadata được giao, không phải nhánh Git sẵn có trong bản sao phẳng này. Lệnh bắt buộc `git diff --name-status noibo` trả 128 (`noibo-ref.log`); so với dispatch BASE có đầy đủ bằng chứng riêng.

78 input hashes đạt; 21 REQUIRES khớp BASE (`verify_attach.log`, `requires.log`, exit 0). Đã đọc CONTRACT revision 2, APPROACH §3/4/5/7, G4a contracts/data/common/catalog, G4b presentation/hud/CLI, hai D5 cards/layouts/budgets, G0 jobs/econ/harness và KNOWLEDGE §8e. Không sửa các producer này.

| Provides | Module |
| --- | --- |
| createNemCuaBePlugin | js/shared/v2/jobs/food/nem_cua_be.js |
| createCaPhePlugin | js/shared/v2/jobs/food/ca_phe.js |
| mountNemCuaBe | js/jobs4/food/nem_cua_be.js |
| mountCaPhe | js/jobs4/food/ca_phe.js |

## Thực hiện

Hai factory `createNemCuaBePlugin({tables,catalog,tuning})`, `createCaPhePlugin(...)` dùng `definePlugin`; task và kết quả đóng băng, nhận integer/string seeds qua G4a `foodRandom`. Cấu hình là toàn bộ jobs_food, đọc `tuning.jobs[id]` + defaults + jobs G0. Task giữ limits, schema, recipe references, operations, targets, context, phân ghế/chảo/phin và integrity để phát hiện drift; replay không sinh lại task. Integrity chỉ kiểm drift, không thay việc host giữ task đáng tin cậy.

Nem: cua ở thợ cả/bài học; năm thanh nhân; giấy khô/ẩm/ướt; năm gấp đúng hướng; rán nhỏ; nghỉ 20 giây; rán to/lật; cắt bốn/bày. Giấy rách và gấp sai cần thay giấy, giữ điểm xấu của lần thử. Hai ghế `cuon_a`/`cuon_b` chia cuốn theo chỉ số lẻ/chẵn; không trùng công việc. Cỗ chỉ nhận `ctx.coOrder=true|20..40` ở thợ cả; không tạo biến cố G15. Hai chảo giữ pha lửa riêng, không nhận lửa to khi còn mẻ lửa nhỏ trên cùng chảo. Học việc chỉ cuốn nhân có sẵn; role-only có handoff và `completeRecipe=false`. Lesson luôn role=null và toàn công thức.

Cà phê giữ đúng ba food ID `ca_phe/bac_xiu/ca_phe_muoi`; đen đá/nâu là preparation variant của ca_phe. Chuỗi bột/nén, nước ủ, chờ nở, nước lần hai, chỉnh/đợi nhỏ giọt, các lớp, kem muối, đá/đưa ly. Giữ sáu stage D5, 1/2–4/6 phin theo hạng. Thời gian nở chấm perfect 20–30s, good 15–40s; reaction lấy từ visible, accuracy lấy từ target. Không sao chép recipe/cost sữa, không tính lương/XP/modifier/bonus/cap.

Shared implementation của riêng cặp nằm trong nem_cua_be.js; ca_phe.js dùng helper đó. Không thêm helper ngoài allowlist. Mỗi expected cue và mỗi issued order đều ở mẫu số; bỏ đơn không nâng quality. G0 `scoreLog` chạy nguyên trạng; details theo đơn lấy bằng plugin.score cho chính task/log đó. Burn chỉ làm mất thời gian và chất lượng.

Hai mount nhận original task, injected presentation/clock và emit. Mount không import pure food modules vào runtime để giữ nguyên isolation G4a hiện có: phép chiếu UI đọc operations/limits đã lưu; scorer G0/plugin vẫn là quyết định bên host. Một food-action listener, keyboard và touch đi cùng đường tạo envelope/timestamp; pointermove chỉ giữ điểm cuối trong bộ nhớ, không phát stream. Không fetch, HTTP, storage, RAF hay timer riêng. Link CSS được thuê trong lúc mount và giải phóng; dispose hai lần, blur/cancel, focus/tabIndex và các serving handles được kiểm riêng.

Ước tính UI dùng thời gian lửa thực, khoảng giọt đã chỉnh, thời gian nở và kem của chính task. Hành động trước reaction floor hoặc trước khi nghỉ/chiết xong bị chặn trước emit. Nhả một hold quá nhanh ghi cancel tại clock thật rồi cho thử lại, giữ miss. Thay giấy và gấp lại cũng giữ điểm xấu của lần trước. Không kẹp timestamp để làm hợp lệ.

E của cà phê: khi bước đưa ly đang chọn thì serve; các bước khác thì đổi sang phin tiếp. Q luôn phin trước; R1 ở các bước chưa serve là phin tiếp, nên phin 5/6 dùng được dù G4b có bốn tab cố định. Hai mount dùng `root.dataset.foodLeftHanded/foodTapToHold/foodReducedMotion` (chuỗi true/false), thêm media query reduced motion. Host I1/G4f nối settings vào các thuộc tính này. Fold keyboard dùng W/A/D hoặc mũi tên với chiều dài tương đương ngưỡng D5; giữ/thả là thao tác thật. Thanh số dùng kéo hoặc ngoặc vuông rồi Space xác nhận. Feedback đi qua G4b với các beat/sound ID sẵn có; playback thiếu không ảnh hưởng evidence.

## Tham số triển khai

Không có số lương, giá, XP, cap hay tỷ lệ nguyên liệu kinh tế mới. Các số sau là độ phân giải của bài tập, không gán thành quyết định mới của chủ dự án:

- Duration đọc jobs.shiftMinutes; slack từ defaults; lesson từ job.lesson/defaults, 120s/min100s, unpaid 0/0.
- Lead từ job.cueLeadMs (ít nhất600ms), nhịp prep bằng lead/4 + seeded variation từ jitter policy. Nhịp thao tác prep/customer issuance phân bố để thao tác cuối thật đạt min; không có event end/heartbeat.
- Năm tỷ lệ nhân và lớp đồ uống là mục tiêu chuẩn hoá, sinh bằng PRNG và lưu trong task; không khẳng định định lượng nấu ngoài đời. Sai lệch đọc dải deviationRatio D5 ±.05/±.12 trên thanh chuẩn hoá (điểm phần trăm), làm tròn nhiễu số học dưới 12 chữ số thập phân.
- Thời gian lửa nhỏ dùng restMs D5 làm đơn vị; full-heat lửa to dùng restMs/2 rồi đo tiến độ FRY theo dải D5 0.70–0.92. Màu lửa nhỏ lấy pale key của ramp, không dùng nhầm tiến độ lửa to.
- Tamp/pour/second/foam lần lượt dùng 2/1/2/3 cue-lead units; foam chấm từ thời gian giữ, không tin client gửi chữ Bông. Thời gian chiết là số giọt × interval D5; số giọt cân theo duration/waves, nên hành động thu ly cuối đạt min bằng một sub-loop thật.
- Số đơn nem thường theo duration/(lessonDuration/2); coOrder và số phin lấy D5. Số waves cà phê theo duration/lessonDuration, lesson một đơn. Những mapping thời gian này nằm trong stored task để host/UI/replay cùng đọc; không có bảng lương song song.

## Kiểm chứng và evidence

Tất cả evidence ở `/work/evidence/g4e/`; các lệnh test/check có `.command/.log/.exit`. Không tải mạng, cài gói, tạo subagent, push hay deploy. `source-hashes.txt` giữ hash input/producer đã đọc; `output-hashes.txt` và `output-audit.json` giữ hash đầu ra, kiểm brand/emoji/SVG và đối chứng byte của 1.042 file nguồn/test hiện có.

Gate cuối: `contracts-final.log` (21 REQUIRES trên saved BASE, bốn Provides), `scope-final.log`, `diff-check-final.log` và `diff-check-worktree-final.log` đều exit 0. `output-audit-final.log` đối chiếu HEAD giao và 15 paths cho phép, không có brand/emoji/SVG text/symlink mới; 1.042 tệp hiện có giữ nguyên byte. `git-status-final.log` ghi cây sạch; `git-log-final.log` ghi SHA/coauthor của các commit. Bản tự kiểm bắt buộc ở `self_review.md` ghi verdict, exact command và evidence cho từng mục; các FAIL còn lại là P5, whole-runtime brand gate và ref noibo không có trong hộp.

Brand toàn repo (`brand-final.log`) exit 1: một token tên thiết bị ở comment `js/gfx/profile.js:4`, 77 allowlisted, 0 stale. Các dòng encoded-literal chỉ là thông tin, không phải nguyên nhân exit 1. Cùng lệnh `node tools/ci_brand_grep.mjs` trên snapshot BASE (`brand-base-control.log`) cũng exit 1 và output giống từng byte; SHA256 hai log cùng `ea00a15e9c0bb24ae36ff76a28aedcb95564c4917e2f1a3fceeb45e78b25cc23`. `comparison-brand.json` và `compare-brand.log` xác nhận không finding mới. Snapshot bounded chỉ có 638 nguồn/cấu hình cần cho scanner, 13.248.019 bytes; mọi input cùng hash BASE, không copy dependency/asset (`brand-base-manifest.json`). Giữ gate này FAIL, không sửa allowlist hay nguồn GFX ngoài phạm vi.

Bốn test files được viết trước implementation: `red-focused.log`, exit 1, pass 0/fail 4; lỗi đúng module nguồn chưa có. Đối chứng cuối dùng cùng command trên snapshot BASE, chỉ overlay bốn test và hai fixture: 0 pass/4 fail (`red-final-2.log`, exit 1), lỗi target module, không phải thiếu test file. Snapshot gồm 126 tệp nguồn/bảng, 1.605.506 bytes; `red-snapshot-manifest.json` và `red-final-overlays.json` ghi hash nguồn BASE và test/fixture cuối. Không copy asset store hay node_modules.

Focused cuối 42/42 (`focused-final.log`, exit 0). Matrix có 420 tổ hợp seed/rank/mode/role, trong đó 280 hợp lệ có lời giải dựng được, còn lại bị từ chối; bao gồm integer/string seeds. Có đường cử chỉ work hoàn chỉnh cho nem và cả ba đồ uống, hai tay, tap-to-hold/reduced motion; kiểm riêng nhả sớm rồi thử lại, thay giấy/gấp lại, CSS lease/serving ownership, feedback lỗi và disposal hai lần. Bốn test mới đã đỏ trước sửa lỗi UI (`red-mount-display.log`, 7 pass/4 fail), rồi xanh trong bộ cuối. Test biên cũng phát hiện/sửa lỗi cộng gap vào bloom; mọi log thử được giữ.

Fixtures qua runTask/replayLog/G0 nguyên trạng (`fixture-generation.log`, `focused-final.log`):

| Nghề | Perfect | Average | Sloppy | Bot |
| --- | ---: | ---: | ---: | --- |
| Nem cua bể | 1.25 | 1.029375 | 0.80875 | Invalid |
| Cà phê | 1.25 | 1.014662162 | 0.825540541 | Invalid |

Các scene nặng nhất có log thật kết thúc bằng serve, exact replay và đủ completeRecipe (`hardest-final.log`, `hardest-summary.json`, `hardest-*.json.gz`):

| Task | Đơn/cue | Events | Max bytes/event | Body bytes | Serve cuối / min |
| --- | ---: | ---: | ---: | ---: | --- |
| Thợ cả, 40 nem/hai chảo | 40/680 | 1000 | 144 | 127427 | 380600 ms / 380 s |
| Chủ, counter 24 ly muối/sáu phin | 24/312 | 408 | 128 | 51378 | 461655 ms / 460 s |

Cả hai quality 1.25, valid, đủ công thức. Body đã dành chỗ cho taskId/reqId 160 ký tự escaped mỗi trường. Trần giữ nguyên: 2000 events, 256 UTF-8 bytes/event và 262144 bytes/body. Scene cà phê 24 ly có nhiều thao tác hơn scene thợ cả 18 ly.

| Full suite | BASE | Đầu ra cuối | Exit |
| --- | --- | --- | --- |
| tests/v2 | 884 total; 868 pass/3 fail/13 skip | 926 total; 910 pass/3 fail/13 skip | 1 → 1 |
| server, lượt đầy đủ đầu | 1600 total; 1581 pass/3 fail/16 skip | 1600 total; 1581 pass/3 fail/16 skip; danh sách lỗi khác BASE | 1 → 1 |
| server, chạy lại cùng mã | Cùng BASE trên | 1600 total; 1582 pass/2 fail/16 skip; không lỗi mới | 1 → 1 |

V2 không có lỗi mới. `comparison-v2-final.json` so sánh toàn bộ failure block sau khi chỉ bỏ thời lượng test; giữ nguyên mọi số của assertion. Cả ba trùng nguyên tên và assertion:

| Test | BASE và đầu ra |
| --- | --- |
| G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | portrait-controls corner-1 clipped outside stage; actual false/expected true |
| migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | deepStrictEqual: 12 bảng v2 có sẵn nằm ngoài danh sách pin |
| migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | Cùng chênh lệch bảng như public |

Baseline server có `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` (hash actual `728d9341…`/expected `a5ec1a75…`), `/probe answers PING, closes on anything else, enforces the per-socket limits` (1!==0 tại ops_netprobe.test.js:62), và `speed: < 1 ms per message (p99), deterministic` (p99 1.236 ms). `comparison-server-final.json` xác nhận F2 và /probe trùng toàn bộ assertion. P99 đã pass ở candidate đầu. Lỗi mới là file `test/g1_worldclock.test.js`: native V8 fatal `jit_page_->allocations_.erase(addr) == 1` tại UnregisterWasmAllocation sau khi test G1 default pass. Không coi crash này là lỗi kế thừa hay suy từ tổng fail bằng nhau rằng không có chênh lệch.

Hai đối chứng G1 chạy tuần tự sau full suite, trên snapshot dispatch BASE và trên cây hiện tại, đều pass 2/2 (`g1-base-control.log`, `g1-candidate-control.log`). Snapshot chỉ dùng 602 source/runtime-data files từ BASE, 16.125.855 bytes, cộng liên kết dependency có sẵn; không copy dependency/asset store. `g1-base-manifest.json` và `g1-input-identity.json` xác nhận 602 input files hiện tại cùng hash BASE. Crash chưa tái hiện khi chạy riêng.

Full server rerun cùng source/config kết thúc 09:57 UTC: 1600 tests, 1582 pass, 2 fail, 16 skip, exit 1 (`candidate-server-rerun.log`). G1 default/enabled và p99 đều pass; không có native fatal trong lượt này. `comparison-server-rerun.json` giữ nguyên số assertion và xác nhận F2 catalog cùng /probe trùng BASE nguyên failure block sau khi chỉ bỏ thời lượng test; `newOrChanged=[]`, comparator exit 0. Crash đầu vẫn là một failure khác BASE trong lượt đó, không đổi nhãn thành inherited. Không thay source, cấu hình Node/Wasm, dependency hay test upstream giữa các lượt.

Một lượt server đầu bị dừng có kiểm soát, exit 143, vì test đỏ 0,69 giây đã chạy xen. `candidate-server-aborted.json` ghi lý do và cây tiến trình đã đóng; log thử đó chỉ giữ lịch sử. `process-audit-before-final.json` xác nhận không còn test/Chromium sống trước chuỗi focused → BASE red → full v2 → full server cuối. Lượt cuối chạy tuần tự, không chạy thêm suite hay mở Chromium trong khi server chạy.

Browser chạy đúng CLI `node tools/qa/g4e_shots.mjs --out /work/evidence/g4e --helper /opt/box/game-shot.mjs` (`chromium-1.log`). Helper đã đọc trước; chỉ có CLI, không browser export. Một browser được mở, nối CDP và nạp evidence-only HTML, không sửa g4b_stage.html. Thử đầu dừng ở fold ngang: QA gửi sai dy=120 làm nét chéo, mount giữ đúng trạng thái giấy rách. Đã sửa driver dy=0. Tuy nhiên CLI dùng process.exit(1), hộp thu dọn helper/Chromium cùng nhóm tiến trình; --resume không còn CDP và timeout (`chromium-2.log`). Không mở browser thứ hai. Đã sửa catch để giữ tiến trình cha đợi helper/disconnection, cho phép chạy --resume khi browser còn sống; sửa này mới qua syntax/isolation, chưa kiểm lại trong Chrome.

Renderer đọc được: tier 0, `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, WebGL2; profile T1, time 21, weather clear. `calls=0/tris=0` trong failure đầu là snapshot renderer trống trước load/draw; không phải số đo scene hay bằng chứng đạt ngân sách. Chưa có ảnh matrix 1280×720/390×844/844×390 đạt, log UI Chromium đầy đủ, đối chiếu rectangles/SVG, grey/reduced-motion, budget renderer hay cleanup browser. `browser-final.json` liệt kê khoảng thiếu; hai `browser-failed-*.json` và helper command được giữ. Node mocks không thay P5. CLI có đối chiếu runTask/replayLog/caller-unchanged, nhưng chưa tới các assertions đó. SwiftShader không chứng nhận GPU/FPS. Weather/world giữ nguyên; diag/waterbfs N/A theo scope.

Trần D5 sau là dữ liệu yêu cầu, CHƯA ĐO trong G4e. Không thay bằng estimate của G4b hoặc số 0 ở scene trống:

| Profile | Delta calls | Delta tris | Texture MiB | Particles | Lights |
| --- | ---: | ---: | ---: | ---: | ---: |
| T3 | 22 | 12000 | 8 | 160 | 1 |
| T2 | 18 | 9000 | 6 | 100 | 1 |
| T2M | 14 | 6500 | 4 | 60 | 0 |
| T1 | 12 | 5000 | 2 | 30 | 0 |
| T0 | 8 | 3000 | 1 | 0 | 0 |

## Phạm vi và lệnh tái lập

15 paths thay đổi: bốn file plugin/mount nem_cua_be và ca_phe; hai CSS food_nem_cua_be/food_ca_phe; bốn tests/v2/g4e_{rules,abuse,mount,isolation}.test.mjs; hai fixtures/g4e_{nem_cua_be,ca_phe}.json; tools/qa/g4e_shots.mjs; docs/G4e_REPORT.md; đúng một mục G4e ở EOF KNOWLEDGE.md. Không có thay đổi ngoài danh sách này. Scope checker bao gồm cả file chưa track; output audit kiểm byte của mọi test hiện có, G0, G4a/G4b và boot/registry. Isolation scan import runtime bên ngoài và side effects khi import; đây là bằng chứng flag-off của module chưa nối production.

```text
KNOWLEDGE.md (chỉ mục G4e ở EOF)
css/v2/food_ca_phe.css
css/v2/food_nem_cua_be.css
docs/G4e_REPORT.md
js/jobs4/food/ca_phe.js
js/jobs4/food/nem_cua_be.js
js/shared/v2/jobs/food/ca_phe.js
js/shared/v2/jobs/food/nem_cua_be.js
tests/v2/fixtures/g4e_ca_phe.json
tests/v2/fixtures/g4e_nem_cua_be.json
tests/v2/g4e_abuse.test.mjs
tests/v2/g4e_isolation.test.mjs
tests/v2/g4e_mount.test.mjs
tests/v2/g4e_rules.test.mjs
tools/qa/g4e_shots.mjs
```

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4e_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
npm --prefix server test
node /work/attach/G4e-in/check_contracts.mjs /work/attach/G4e-in /work/repo all 8b5c29936cbb13d4f0ab23d20cc489de0ca8401e
node /work/attach/G4e-in/check_scope.mjs /work/attach/G4e-in 8b5c29936cbb13d4f0ab23d20cc489de0ca8401e
node tools/ci_brand_grep.mjs
git diff --check
git diff --stat 8b5c29936cbb13d4f0ab23d20cc489de0ca8401e
git diff --name-status 8b5c29936cbb13d4f0ab23d20cc489de0ca8401e
```

## Handoff và câu hỏi

Không cần hunk ngoài allowlist để giao cặp plugin/mount. I1/G4f còn nối hai exports vào index/runner, truyền original stored task + monotonic clock, inject G4b presentation/bridge, nối settings như trên và lấy per-order details sau G0 valid. G2 giữ mọi trả công; role NPC/equal shares do host quyết định; G15 cấp coOrder. G4f/authority phải kiểm completeRecipe của lesson/counter; không dùng quality/duration đơn lẻ. Không thêm route/store/So food cho variant cà phê.

I1/QA còn chạy lại shooter đã sửa trong lượt hộp có một phiên browser mới, kiểm đủ hai nghề/ba viewport, ảnh và rectangles so D5 SVG, greyscale/reduced-motion, resource cleanup và cả năm profile budgets. Lệnh: `node tools/qa/g4e_shots.mjs --out /work/evidence/g4e --helper /opt/box/game-shot.mjs`. Các API/field bắt buộc trong contract gate đều có; các mapping mô phỏng được nêu ở phần tham số và không gán thành số của chủ dự án. Hạn chế còn lại là bằng chứng P5 và thiếu ref noibo trực tiếp; đối chiếu thực đã dùng saved dispatch BASE. Không dùng lượt G4b hoặc ảnh title làm bằng chứng G4e.

I1/GFX xử lý brand gate ở comment `js/gfx/profile.js:4`; hunk chính xác nằm trong `/work/evidence/g4e/I1_GFX_brand_followup.patch`, `handoff-check.log` ghi `git apply --check` exit 0. Hunk chỉ thay tên thiết bị trong comment bằng từ chung, không đổi số hay behavior; CHƯA áp dụng vì file ngoài allowlist G4e. Không cần sửa producer/G0/So để giao hai plugin. Evidence tổng khoảng 36 MiB, dưới trần 50 MiB.

STATUS: PARTIAL: P5 browser matrix/budgets chưa hoàn tất; whole-runtime brand gate còn finding trùng BASE; ref noibo không có trong hộp (đã so saved BASE).
