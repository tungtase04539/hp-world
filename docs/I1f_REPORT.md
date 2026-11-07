# I1f — client jobs engine và family mounts

BASE của hộp: `77a9be732d03853d11bf86d95b52bd2de8bf1aa4`. Host được inspect theo dispatch: `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Bằng chứng: `/work/evidence/i1f/`. Chỉ internal opt-in, không phát hành/push. R1–R3 trong prompt là binding; không sửa producer hooks hoặc nới offgraph.

Kết quả: PARTIAL. Engine chung và HTTP parity có bằng chứng hành vi; các seam producer và gate liệt kê bên dưới còn thiếu, nên chưa đủ điều kiện nghiệm thu I1f.

## Thay đổi

- Boot I1c gọi `createI1ClientJobs` một lần sau G16 ready; công bố facade `game.jobs4` và `client.jobs`. Solo registry `jobs4` giữ engine/store/wallet chung. Online chỉ có production HTTP transport, không tạo authority solo.
- Union 20 plugin G3/G4/G5/G6; G5 policy thuần, compose đồng bộ cùng q, producer keys thắng. Không gọi bốn wrapper producer bị cấm. Mixed tour dùng `createSoloTourPhoto` trên cùng store; online mixed ship/tour giữ HTTP controller riêng.
- Runner G2 thật dispatch bốn family mount và G14 thật. Events được giữ nguyên, normalize/validate/finish và settlement thật ở authority; không gửi quality/money client. Lifecycle chặn duplicate start, gỡ mount và không giữ runner đã xong trong tập tài nguyên phiên.
- G23 station được kiểm tra lại bằng live snapshot/actions, dùng cùng runner; hobby guard giữ các module fishing/kite/Board API nguyên byte. Nối update vào timer 1 Hz cũ, không thêm callback mỗi frame.
- `solo/jobs4` đọc `jobEarnedToday` trên wallet G20, giữ task minutes và projection cho pending wages; bỏ trùng canonical receipt/task và bridge transfer. Dùng bridge settlement/retry cũ, không thêm wallet key/cap/formula. Hai call `shiftModifiers` nhận streetEvents.
- Mỗi operation dùng một W từ schedule theo display options thật rồi `jobWeather`; G2 ctx và transport `weatherOf(at,input)` nhận cùng W. `WEATHER_SAME_VALUE`: key cho phụ cấp, rain cho physics; không suy kind từ boolean, không đọc debug/URL/interpolation, không bịa wind/rain thresholds.

`docs/v2/I1_CLIENT.md` chỉ append `## I1f`. Các hunk incoming isolation G4a–e nằm cùng commit đầu với importer; host phải serialize với I1b. Purity/import-time/schema/asset/behavior assertion khác được giữ nguyên. G4f ngoài allowlist không sửa.

## Kiểm tra hành vi

Lệnh bắt buộc: `timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_*.test.mjs`.

- Lượt `required-targeted-reviewed.tap`: 29 tests, 27 pass, 2 fail, 0 skip, sau lượt self-review/fix. Hai failure là offgraph unknown/pin đã có trên BASE; đây vẫn là gate FAIL của I1f. Lifecycle duplicate-start/close-once cũng nằm trong lượt này. Số test bao gồm các contract test producer được helper import; không gọi chúng là 29 ca I1f độc lập.
- Real HTTP/PGlite (`i1f_http`): router + production api/jobs4 + real factories, không import/stub I1b. Các job hoa_tieu, banh_mi_que, xe_om, nghe_si có task bằng nhau theo seed/rank/time online/solo; money, jobXp, quality, verifiedMinutes bằng nhau. Mỗi task finish/replay qua socket thật; 4 wage rows, request chỉ taskId/reqId/events. Đây chưa là bằng chứng UI mount đủ bốn họ.
- Real G14/G6 mount (`i1f_mount`): control → log G2 → settlement → G20 bridge thật, có wage/XP, retry không trả thêm; duplicate start không phá UI; close một lần. Station stale/hobby bị từ chối trước accept. Node structural DOM không thay thế ảnh browser.
- Cap: năm source chính xác + quest namespace, talent tính một lần; counter credit giảm tiền ca jobs; giữ minutes riêng theo job; pending/bridge retry và lỗi persistence rollback không đếm hai lần. Chiều jobs → counter và cap controller mixed còn gap, không claim F1 đầy đủ.
- Taxi rental: thiếu tiền rollback lease/task/wallet, đủ tiền accept/retry thu một lần; guard work-slot chạy trước producer lease. Guard fixture chưa là binding G19 host.
- Weather: mưa trong task G5 và modifier G2 cùng W; schedule solo khớp các display modes, bỏ qua debug visual; street events cùng zone/time; producer keys thắng, thenable policy rollback.
- BASE red: chỉ copy các test mới vào `/work/base-I1f`, không overlay implementation. `base-red-reviewed.tap`: 26 tests, 7 pass, 19 fail, 0 skip; có hai cap assertions thất bại và thiếu implementation `js/v2/integration/jobs.js`, không phải thiếu test. BASE là source archive; `base-integrity.json` đối chiếu 6401 blob với Git BASE: 0 source differences, 8 tệp ops.cmd chỉ khác CRLF. Archive không có Git metadata/lite assets, nên các skip/lỗi phụ thuộc môi trường trong full suite được giữ và ghi rõ.

## Gate, suite và đồ thị

- Requires 28/28; Provides 1/1. Inputs 12/13: `PREFLIGHT_GAPS.md` đã được append resolution nhưng SHA256SUMS không cập nhật; attachment read-only. Không sửa checksum để đạt.
- Required attached suite runner lỗi trước chạy test trên cả BASE/final: depth >4 tại `tests/fixtures/gfx_xb3/design/XD1/data`. Giữ `base-suites.log`/`final-suites.log`. Runner bổ sung cùng inventory bỏ giới hạn depth nằm ngoài repo; client BASE/final timeout1200s. Server BASE/final timeout1200s, đều dừng ở friends.test.js sau366 TAP records. Client continuation từng tệp timeout75s ghi riêng trạng thái, không xóa skip/TODO. `suite-name-comparison.json` so hierarchical test name + status/directive/reason/error/code; chỉ chuẩn hóa root path BASE/final. Chưa chứng nhận full-suite PASS. BASE inventory đã chứa hai test I1f mới; final inventory thêm ba test và continuation bổ sung mount test; đây là test overlay, không có runtime overlay.
- Tổng TAP bổ sung (`suite-name-comparison.json`, gồm parent/child và prefix+continuation): BASE6106 records =5834pass/212skip/52fail/8todo; final6148 =5902pass/196skip/42fail/8todo.6048 record khớp hoàn toàn status/directive/reason/error/code,52 tên đổi,2 chỉ BASE,44 chỉ final. Client continuation BASE457/457 (437exit0,19exit1,1timeout), final461/461 (444exit0,16exit1,1timeout); cùng timeout interior_lifecycle. Không coi tổng pass tăng là parity đạt; server còn189file chưa chạy và archive context khác.
- So sánh producer hẹp (`producer-compare.json`): BASE62 pass; final55 pass/7 fail/0 skip. Bảy failure mới theo tên là G4a, G4b, G4c, hai G4d, G4e và G4f incoming isolation. Không gọi chúng là inherited failures. Sáu hàng G4a–e dùng graph fail closed vì unknown; G4f từ chối importer mới, ngoài scope để sửa.
- Required CLI `i1_offgraph.mjs --base ... --out ...` exit1: tool thực tế chỉ nhận root positional, coi --base là thư mục. Bản gọi API/positional giữ `offgraph.json`, `base-offgraph.json`, `offgraph-api.json`. Hai unknown edge: `js/lm/index.js` và `js/lm/idle_build.js`; source pin index actual `cc566e6071eb233cae95e59eee7d5b5292fb111b072740ac00043238df6c638a` khác frozen `97d0156272cb6166ffac45e03ec7294fddd9d5a324253fd3d30f1e8f82e3e0de` ngay trên BASE. Không nới pin/guard/file set. Cả ba runtime file I1f do fail-closed đều bị coi reachable; off proof FAIL.
- Synthetic eager main→food import bị từ chối bằng canonical API; có controlled positive/negative entry cùng0unknown và đối chứng actual main edge, nên không lấy unknown gốc làm lý do duy nhất để ca âm đạt. Các test isolation vẫn FAIL nếu graph không chứng minh được producer inert.
- `waterbfs.log`: exit0, cả năm đích tới được; ảnh debug đã mang vào evidence (`water_debug.png`, `water-artifact.json`). Brand tool có một finding toàn cây ở `js/gfx/profile.js` ngoài diff; changed-file findings0 (`brand-changed-final.json`). `git diff --check` sạch.
- `unchanged-producers.json`: main.js/npcs.js/dot3q.js/world.js/shop_sim.js byte-identical BASE. Không lấy byte proof thay cho public missing-content behavior proof của I1e/R3. V2GATE vẫn là gate phát hành bên orchestrator.

## Producer gaps cần bàn giao

| Chủ | Path/symbol | Cần trước nghiệm thu đầy đủ |
|---|---|---|
| G3h | `js/v2/solo/port.js:createSoloPortJobs4`, enclosed shipShift | Tách standalone `createSoloPortShips({store,tables,now,rng,...})` hoặc seam producer tương đương, không engine thứ hai. Solo ca_tau hiện từ chối rõ. |
| G4f/G16 | `createFoodAuthority`, `createSoloFood`, `js/v2/solo/so.js:async confirm(entryId,proof)` | Adapter read/write và find/taste/teacherNear đồng bộ trên cùng q của G20, stamp mới confirm một lần. Không chọn private key/raw DTO hoặc giả proof. |
| G6f | `js/v2/solo/service.js:createSoloServiceJobs4` enclosed repair/taskView | Standalone catch recorder/task view nhận engine chung; bind canonical catch/repair proof vào G16, replay/rollback không duplicate. Chưa nối side effects này. |
| G6g | `js/v2/solo/service_tour.js:createSoloTourPhoto` settlement earnedToday | Đọc cùng history cap thay task-only; module không allowlisted, không chép rule math. |
| G19 | `js/talent/ui/model.js:createSoloAdapter` và server talentV2 work slot | Công bố solo authority trên cùng G20 store: sync offerContext/accept, talent params và work-slot guard. Chưa có seam reuse; boot chưa bind. |
| G5/I1e | `game.jobs4Ports.transport`, G5_INTEGRATION observation/geometry/loading/scene/camera | Bind observation thật đầu ca và trusted finish pose; thiếu observation giữ offer đóng. Không đưa số fixture radius/loading/đường thẳng vào runtime. |
| G20/G8 | G20 bridge `solo_pending`, `solo/shop4.js:jobEarnedToday` reader | Seam cap hai chiều để counter thấy task wages đã bridge mà không tạo receipt hoặc key mới; hiện mới chứng minh counter→jobs. |
| G3b/G3e | stevedore `canonicalTask`, welder `same=JSON.stringify` | Failed HTTP attempt `http.tap`: JSONB đổi thứ tự key làm boc_xep `task_substitution`; hoa_tieu đi qua canonical sorted comparison. Sửa producer ngoài allowlist, không đổi scorer để test qua. |
| I1c/orchestrator | `tools/qa/i1_offgraph.mjs`, G4f isolation, attachment sums | Cập nhật computed-edge source pins/CLI qua owner; cấp đúng path isolation nếu muốn sửa G4f; serialize I1b hunk; sửa manifest attachment bên dispatch. |

Các failure full-suite đổi vì Git context được tách riêng: G3a BASE lỗi thiếu repository, final lỗi missing historical revision; rerun BASE với Git context read-only cho đúng cùng missing revision (`base-git-aware-port.tap`). `XB2a static isolation` BASE archive bỏ quét consumer khi không có metadata; rerun BASE với read-only Git context (`base-git-aware-xb2a.tap`) thất bại cùng card_details.js như final. `G3c leaves dormant...` skip trên archive nhưng fail final; `g3c-baseline-pins.json` chứng minh cả9file nguyên byte BASE/final,3pin đã lệch trên BASE. Không gọi skip là BASE PASS hay gộp hai hàng này thành hồi quy runtime. Các G4 incoming failures mới vẫn giữ nguyên FAIL.

Checkpoint note được ghi15:22 UTC (108phút); first importer/isolation commit23e9493 lúc15:46:42 (132phút), muộn hơn mốc commit yêu cầu. QA commit35ebf50, controlled negative commit68c011a.

Không cài dependency, không sửa assets/protected paths/server/phone shell/producer rule math. Không thêm asset/generated data. B1/H1/I1e cần các gap trên; I1soak/I1_PRE/refresh_dispatch thuộc orchestrator, không giả SHA hoặc tự đổi queue.

## Browser, self-review và kết luận

`timeout 3600 node tools/qa/i1f_jobs.mjs --out /work/evidence/i1f/browser` chạy 16:27–16:32 UTC, exit1. Installed game-shot exit0, nhưng I1f jobsPass=false: không dùng exit0 của helper để nhận F2 đạt. Chromium156/SwiftShader, TIER1, 640×360; chỉ một game QA browser, không có suite chạy đồng thời. Inventory bắt buộc trước đó tự chạy browser smoke G9, vì vậy literal “cả lượt chỉ một Chromium session” không đạt (`suite-browser-observation.json`).

Readiness thật: enabled=true, solo=true, hasJobs=true, sameStore=true, sameWallet=true. Đã vào game qua nút VÀO PHỐ; ảnh không phải màn tiêu đề. Hai ảnh `browser/world/01.png` và `browser/before-origin.png` đã được xem: thế giới dựng được phía sau overlay xuất thân, chữ Việt đọc được, hàng thẻ dưới và footer bị cắt. Số đo `origin-layout.json`: nút Start ở y814..870 trong khung cao360, tổ tiên overflow:visible và body/html overflow:hidden. Thử cùng browser ở960×540 vẫn y794..850. Đây là gap G18/I1d phone shell, không sửa CSS/shell ngoài allowlist.

Keyboard focus + Enter trên nút Start thật đã mở story (`origin-keyboard.json`), không ẩn DOM/gọi authority. Lúc đó click của unchanged CDP launcher đã timeout180s; QA thoát trước các family mounts, station, diag và tour. **Các mục này NOT RUN/FAIL, không có ảnh mount hoặc tour đạt.** Final QA script đã sửa để thực hiện Start/Close bằng focus+Enter trước khi gọi CDP launcher; `node --check tools/qa/i1f_jobs.mjs` đạt, chưa chạy lại browser để giữ giới hạn session. Source đúng lúc launch và SHA được lưu ở `browser/qa-at-launch.mjs`/`image-review.json`; không gán kết quả lượt trước cho script sau sửa.

Resource evidence tách riêng:0pageerror,0same-origin JS/GLB lỗi,2asset-fetch URL và0lần tải cuối lỗi. Có6console404 cho `assets_lite/audio/ambience/ambience-bicycle-bell.ogg`; helper không coi audio404 là gate JS/GLB nên vẫn exit0. Không gọi đây là resource-clean. `world/summary.json`, `jobs-summary.json`, outer `summary.json`, log và ảnh đều được giữ.

Chưa có đủ delta per-tier/off-on, singleton scene scan hoặc warmed-program evidence để đạt COMMON perf gate. CPU SwiftShader không chứng nhận FPS/60fps/GPU/500CCU. Diag/tour/waterbfs và producer source hashes giữ nguyên; chỉ waterbfs đã chạy đạt trong lượt này.

Self-review: `/work/evidence/i1f/self_review.md`, từng Task/F1/F2/F3/COMMON có PASS/FAIL và exact command/evidence. `gates-final.json`, `suite-name-comparison.json`, `docs-prefix-final.json`, `cleanup-final.json` và `diff-stat-final.log` là đầu mối kiểm cuối. Còn các gap đã nêu rõ; không hỏi duyệt để nới scope hoặc giấu failure.

Kiểm chốt sau khi tiếp tục phiên lúc 16:36 UTC: Requires/Provides/scope và diff check đạt; inputs vẫn lỗi đúng checksum attachment nêu trên. Không đổi runtime sau các lượt test đã ghi. QA keyboard-entry fix chỉ có syntax check (`qa-syntax-final.log`, `qa-source-final.json`); không có browser rerun hoặc kết quả nghiệm thu bổ sung. G23 station và confirmed-only unlocks đã được kiểm bằng fixture/đọc nguồn, chưa có end-to-end proof qua G23/G16 thật; không coi hai phần này đã nghiệm thu. Các phần bị dừng cần owner cấp seam đúng chữ ký trong bảng producer gaps, hoặc sửa công cụ/allowlist ở lượt thuộc owner; không tự tạo adapter thay đổi semantics.

STATUS: PARTIAL: thiếu producer seams, shared cap hai chiều/mixed, isolation/offgraph/input/full-suite/perf gates; browser mới xác nhận boot/identity, chưa nghiệm thu actions/diag/tour.
