# I1f — attempt B, 07/11/2026

Chưa đủ điều kiện merge/playtest theo toàn bộ F1–F3. Đã ghép một engine solo cho bốn họ nghề, runner/HTTP/mount thật, cap theo lịch sử ví chung và weather/street-events. Các giao diện nguồn chưa có, kiểm tra isolation và các giới hạn QA được liệt kê dưới đây; không coi fixture thành bằng chứng host đã có những giao diện đó.

## Nền và phạm vi

- BASE của hộp: `7e75cfdde9c5dcd7f9fa04fd11861fb3586bc63c`; inspected host trong FACTS: `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Đây là hai mốc khác nhau.
- Một tác tử, không cài gói, không push, không sửa producer ngoài allowlist. Checkpoint importing commit `e295449`; fix fixture/QA commit `cbdbf34`, đều có subject tiếng Việt và co-author yêu cầu. Bằng chứng: `/work/evidence/i1f/`.
- Đã đọc primer, COMMON, FACTS, UPSTREAM, các phần APPROACH được giao và ISOLATION. Áp dụng quyết định Opus R1–R3 trước các câu mâu thuẫn trong attachment.
- `requires`/`provides`/`scope` đạt ở kiểm cuối. `inputs` trượt checksum của `PREFLIGHT_GAPS.md`; giữ attachment nguyên vẹn. Kết quả nằm trong `contracts-final.json` và các log cùng tên.
- Không sửa `shop_sim.js`, registry/world/main/npcs, Board API, các hook hobby, config/content/assets hay dependency. R1 là phần thay cap nguồn đã có từ I1a. R2 giữ wrapper `createWorldBootstrap` của I1c. R3 không chứng nhận trang public hoàn toàn bất động: I1e vẫn phải so sánh tác động baseline của producer; V2GATE/release checklist thuộc orchestrator, activation chỉ nội bộ.

## Thay đổi

`js/v2/integration/jobs.js` tạo đúng một `createSoloJobs4` trên store/wallet của I1c với 20 plugin thuần: 4 cảng, 6 thức ăn, 4 vận tải, 6 dịch vụ. WeakMap giữ instance theo game context. Không khởi tạo `createSoloPortJobs4`, `createSoloFood`, `createSoloTransportJobs4` hay `createSoloServiceJobs4`. G6 `createSoloTourPhoto` dùng cùng store và reservation G2. Solo ship không có factory tách riêng nên trả lỗi rõ ràng.

Policies chạy đồng bộ: policy bổ sung trước policy producer, khóa offerContext của producer thắng, accept bổ sung trước lease G5 trong cùng transaction. Thenable bị từ chối và rollback. Đây là seam cho G19, **chưa phải** work-slot/talent adapter G19 đã hoàn thành. HTTP dùng `createI1ClientPorts.request` thật, gồm ordinary/group/ship/tour. Client chỉ gửi event log qua G2 normalize/validate/finish; không gửi quality hay money.

Runner gọi bốn dispatcher với `createV2Kit` thật. Producer timestamps giữ nguyên qua capture clock; sampler dùng nhịp 1 Hz có sẵn của boot, không thêm rAF/timer. Ship lobby dùng đồng hồ UTC theo hợp đồng G3. Host thiếu `scene.acquire` bị từ chối trước accept/rental. Photo thiếu canonical camera/read/setPose/capture và captureToElapsedMs cũng bị từ chối trước accept; clock do host cấp được giữ khi ghép mount, không tự dựng proof hay đổi timestamp theo giả định. G23 đối chiếu place/cell và đúng action ID đang khả dụng trước mở station; kiểm lại runner ownership sau await offers để không xóa mount của runner mở xen vào; một event tự tạo hoặc action không liên quan không đủ. Cờ `hobby-active`/`kite-active` của producer chặn nhận nghề; controller hobby/Board không đổi.

Boot preflight các bảng nghề qua cache I1c trước khi thả producer, gọi `createI1ClientJobs` đúng một lần sau Sổ ready, rồi mới công bố `game.jobs4` và registry `jobs4`. Phone lấy facade có sẵn, không tạo authority. Session dispose gỡ mount/root/listener và làm adapter cũ từ chối thao tác. G2 chưa có cancel: đóng UI của task đã nhận không tự xóa slot.

G16 có seam đọc prose dùng được: `loadSoContent().authored(row)` giải contentRef chuẩn và cache từng book qua I1c. Preflight chuẩn bị các row đó cho `prose.get` đồng bộ của guide/tour/mount; không tự sao chép text, mở khóa hoặc viết Sổ. Test dùng G16 confirm thật và import seen thật để phân biệt hai trạng thái.

`solo/jobs4.js` thêm wallet tùy chọn, dùng `jobEarnedToday` của I1a trên receipt G20 và projection task hoàn thành. Không thêm cap set/công thức/wallet key. Giữ phút từng nghề từ task history. Receipt `job4_wage` cùng task ID không cộng hai lần; aggregate pending và receipt `solo_pending`/legacy bridge không tính thêm. G20 bridge vẫn sở hữu chuyển tiền và retry. Street-events đi vào cả hai `shiftModifiers` có sẵn.

Weather dùng `createWeatherSchedule(weatherScheduleOptions(false, game.dayNight.mode))` rồi `jobWeather`; không đọc debug/visual interpolation. Một snapshot W của operation đồng bộ đi vào ctx và `createSoloTransportPolicies.weatherOf`, theo WEATHER_SAME_VALUE trong `docs/v2/G5_INTEGRATION.md`. Pay dùng key và physics dùng rain của cùng W; không suy kind từ `{rain:true}`. Schedule thiếu/lỗi dùng `jobWeather(null)`. Events lấy từ `streetEventsAt(tables, zoneOf(position), now)`; không có ngưỡng gió/mưa tự đặt.

## Bằng chứng hành vi

Các lệnh đều chạy trong hộp, dùng dependency có sẵn; không có browser đồng thời với suite.

```sh
timeout 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1f_*.test.mjs
timeout 3600 node tools/qa/i1f_jobs.mjs --out /work/evidence/i1f/browser-960
timeout 120 node tools/waterbfs.mjs
```

Focused cuối sau sửa station/photo refusal: `focused-final-04.tap` **17/17 đạt, 0 skip**; hồi quy I1c boot/solo/world/ports `i1c-final.tap` **21/21 đạt, 0 skip**. Nhóm producer liên quan trước sửa cuối `target-v2.tap` đạt 55/55. Giữ `focused-final-02.tap` 14/15: fixture nhầm `importLocal` (G16 xác nhận legacy); sửa sang lệnh `command({action:'import',...})` thật để tạo seen_unconfirmed, rồi assert riêng confirmed/seen. Không sửa G16 hay nới expectation. Test mới dùng honest hoa_tieu, counter + talent tại cap, G20 collection trong outer transaction rollback rồi retry/replay một lần.

`i1f_http.test.mjs` dùng real TCP HTTP router + `api/jobs4.register`, migrations/PGlite, `createTransportServer`, G2 runner, G20 wallet/bridge và union plugin thật. Không import/stub I1b. Auth/account/road observation là fixture; settlement và ví không bị thay. `http-02.tap`: 5/5 đạt (parent + bốn nghề `hoa_tieu`, `phu_bep`, `xe_om`, `nghe_si`), money/XP/quality/minutes bằng solo trên cùng stored task/seed; request chỉ có taskId/reqId/events; replay một ledger credit. Seed online được producer tạo rồi dùng cho solo, nên đây là parity theo cùng seed mỗi lượt, chưa phải tập seed cố định xuyên lượt.

Giữ thất bại ban đầu `http-01.tap`: `boc_xep` bị `task_substitution` do JSONB key-order, đã được producer ghi ở `docs/G3h_REPORT.md:23`. Không sửa scorer, không dựng lại task để né. Fixture hour 8 có street event K1 khiến tiền `xe_om` solo 17656, online 16051 khi server chưa nối streetEvents của I1b. Fixture parity dùng hour 10 không có event; **không chứng minh** server street-event wiring.

BASE đỏ: chỉ chép test mới vào `/work/base-I1f`, không overlay implementation. `base-new-red-last.tap` có 5 failure: ba assertion cap/real collection và hai module test không import được implementation `js/v2/integration/jobs.js` chưa tồn tại trên BASE; không phải thiếu test file. Cả ba test mới cuối đã được copy-only lại trước lệnh này; `0 != 5700`, `2400 != 3500` giữ trong các log trước. Lượt BASE supplementary bắt đầu khi chỉ cap test đã được chép, nên inventory BASE/final khác nhau; dùng so sánh theo tên, không trừ tổng số test để kết luận.

Browser dùng `/opt/box/game-shot.mjs`, mỗi helper sở hữu một Chromium, PW_PATH hook ở ảnh đầu, rồi adapter CDP I1c để gọi nguyên `diag.mjs`/`tour.mjs`. Mount fixture ở context tiếp theo của cùng browser, 640×360, SoloStore/G20 thật. Nguồn helper có hash trong provenance. Không đo FPS/GPU.

Lượt cuối `browser-960/` boot được world, xác nhận jobs/store/wallet/registry cùng instance và 20 plugin. Ba mount thật trả kết quả hợp lệ: hoa_tieu 16983đ, phu_bep 16430đ, nghe_si 16283đ; điều khiển qua 13 click, 59 food-action intent, 33 click, rồi G2 validate và G20 bridge thật. Transport vẫn thiếu scene/geometry. Fixture thời gian là UTC/elapsed cố định, không phải ca kéo dài thật ngoài world. `mounts.json` giữ kết quả và cleanup 0 node/food root; `summary.json` xác nhận jobs/client gỡ khỏi game.

Bằng chứng bổ sung `browser-960/station.json`/`station.png`: G23 `special.enter` → `setCell` → vị trí mark1 thật (7,3.5,y1.1) → `act(mark1)` phát event → listener boot đã cài → G2 accept → mount nghe_si/G14 thật. Không tự dispatch event thay producer. Đóng mount trả 0 node; task vẫn reserved đúng hợp đồng G2 chưa có cancel.

Giữ các lượt lỗi: `browser/` dùng bridge PW_PATH thiếu connectOverCDP; `browser-final/` timeout vì footer Start của origin picker ngoài viewport. Ở 960×540 footer vẫn ngoài viewport, nên script bổ sung `origin-keyboard.mjs` focus và Enter lên chính nút Start/Đóng của G18. Không giấu overlay hoặc gọi authority trực tiếp. Tool đã thêm cùng thao tác keyboard, nhưng helper đang chạy đã load bản cũ nên lượt thành công dùng script bổ sung; không nhận là exact command đã tái chạy hoàn chỉnh. Khi đổi lượt có khoảng **17 giây hai browser chồng nhau** trước khi cleanup PID cũ; gate một-browser toàn lượt FAIL. Không suite nào chạy cùng browser. Sau phát hiện này tool đã thêm truyền SIGTERM/SIGINT tới process group, chờ tối đa 5 giây rồi SIGKILL và ngăn chạy stage sau khi bị stop. `timeout 30 node /work/evidence/i1f/qa-cleanup-smoke.mjs` lấy nguyên hàm child từ source và kiểm cả timeout lẫn outer SIGTERM với tiến trình cha/con cố ý không thoát SIGTERM: hai ca đạt, PID không còn và listener được gỡ (`qa-cleanup.json`). Lượt smoke đầu kiểm ngay sau signal trước khi orphan được reap nên FAIL; giữ log, ca cuối chờ 250ms để kernel/reaper hoàn tất. Đây là sửa cleanup cho lượt sau; không xóa vi phạm browser đã ghi nhận.

Đã xem riêng đủ 27 PNG của tour và các ảnh mount/station (`visual-review.md`). World không còn origin overlay; needs HUD vẫn hiện theo cleanUI cũ. Một số góc bị cây/tường/nhãn che, mặt đất station có striping. Mount 640×360 có nút musician chồng nhau và food object nhỏ trước camera transition. Không chứng nhận visual quality hoặc quy lỗi đồ họa cho I1f khi chưa có ảnh BASE khớp.

Helper exit0 chỉ là gate chức năng hẹp: world có 0 pageerror, 0 JS/GLB HTTP failure và 0 final GLB failure. `tour.log` exit1 với 16 console404 trong khoảng tour; helper tổng cộng ghi 26 audio404 (24 bicycle-bell, 2 park), không phải JS-clean tương đương resource-clean. `diag-after-keyboard.log` exit1 vì thiếu committed `audit/herokit_keep_v1.json`; các traffic invariants quan sát bằng 0. Không sửa assertions/camera/diag/tour, không sinh audit để làm xanh. World boot trước sửa prose/lobby/warning; stage sau đó import bản checkpoint, nhưng trước sửa station/photo refusal cuối; unit test phủ các sửa cuối, chưa thay được final world run đầy đủ.

## Suite, isolation và off-proof

Lệnh runner nguyên attachment cho cả BASE và final:

```sh
timeout 2700 node /work/attach/I1f-in/suites.mjs /work/base-I1f /work/evidence/i1f/base
timeout 2700 node /work/attach/I1f-in/suites.mjs /work/repo /work/evidence/i1f/final
```

Cả hai dừng ở depth guard `tests/fixtures/gfx_xb3/design/XD1/data`, chưa chạy test (`base-suite.log`, `final-suite-exact.log`). Evidence-only `suites_unbounded.mjs` bỏ đúng guard sâu thư mục, giữ các phần khác; đó là kiểm bổ sung, không thay bằng chứng lệnh bắt buộc. BASE supplementary client và server đều hết hạn 1200 s (`base-complete/*.status.json`); client dừng tại `interior_lifecycle.test.mjs`, server tại nhóm G18 story. Không có chứng nhận full suite sạch. Client supplementary final cũng timeout1200s tại interior_lifecycle: 2734 TAP records khớp tên BASE (gồm parent/subtest), BASE2556PASS/16FAIL/160SKIP/2TODO; final2559PASS/16FAIL/157SKIP/2TODO. Ba SKIP→PASS là test rig N1/H7 vì BASE chưa reuse assets_lite; bốn lý do ENV A12 cũng khác. Đây là khác biệt setup, không phải cải thiện nhờ I1f. Giữ từng tên/reason/raw outcome trong suite-comparison-client.json. Server supplementary final cũng timeout1200s trong g18_story: BASE432 record (428PASS/1FAIL/3SKIP), final434 (430PASS/1FAIL/3SKIP). 432 tên chung không đổi outcome/reason; hai PASS final thêm là ca G18 đã chạy trước timeout, BASE chưa tới. Không gọi đó là cải thiện hay chứng nhận regression. `suite-comparison.json` giữ mọi tên/occurrence/skip/TODO. BASE sau đó reuse assets_lite rồi chạy lại hai tệp rig: `base-assets-rerun.tap` 7PASS/1SKIP (thiếu full asset), ba tên SKIP→PASS đều đạt; log suite cũ không bị ghi đè. Lượt này bắt đầu trước sửa kiểm tra runner xen vào station và photo refusal; client dừng trước tests/v2, nên sửa cuối được kiểm focused riêng và không được nhận là đã đi qua full suite.

```sh
timeout 120 node tools/qa/i1_offgraph.mjs --base "$BASE" --out /work/evidence/i1f/offgraph.json
```

CLI thực tế chỉ nhận positional root, nên lệnh yêu cầu trượt (`offgraph-exact.log`). Gọi export thật `offGraph`/`checkOffIsolation` vẫn trượt: BASE và final đều có computed import chưa nhận tại `js/lm/index.js` và `js/lm/idle_build.js`, pin nguồn/dependency của helper stale. Helper chuyển sang reachable-all đúng thiết kế. `offgraph.json` giữ guard proofs, unknown edges, changed intersection và synthetic eager edge. Không bỏ pin/unknown edge để công bố đạt. Không sửa file thuộc default graph theo diff là bằng chứng phạm vi; chưa thay được proof reachability đang FAIL.

Incoming isolation g4a–e được sửa trong cùng commit import: thêm đúng ba prefix I1 được duyệt và thư mục producer; không mở ngoại lệ cả default graph. Assertion purity/import-time/assets/schema/behavior khác giữ nguyên. Mỗi file có positive offGraph và negative synthetic eager-import độc lập; negative kiểm cạnh main→food ungated trước khi kiểm bị từ chối. `isolation-final.tap`: 22/28 đạt, 6 trượt, 0 skip; năm negative eager-import đều đạt, năm positive còn FAIL từ helper stale. `isolation-base-g4f.tap` 5/5 đạt so với 4/5 final. `g4f_isolation.test.mjs` có incoming assertion mới ngoài allowlist, bị importer I1f làm trượt: **đây là lỗi mới**, không gọi inherited và không sửa lén. Host phải serialize/rebase hunk g4a–e với I1b.

## Các điểm nguồn cần hoàn thành

| Chủ / đường dẫn / symbol | Giao diện đang có và phần còn thiếu |
|---|---|
| G19, `server/src/game/talent/bridge.js::createTalentBridge`, `workSlots.reserve/settle/release` | `js/talent/ui/model.js::createSoloAdapter(storage,catalog,initial)` chỉ có UI state, không có work-slot/params; bridge server là SQL async, không có policy solo đồng bộ trên G20. Cần producer công bố seam synchronous cho offerContext/accept; chưa kiểm được loại trừ talent thật. |
| G3, `js/v2/solo/port.js::createSoloPortJobs4` (33–35, 168) | `shipShift` nằm trong closure luôn tạo ordinary engine. Cần standalone mixed controller nhận engine/store có sẵn. Không tạo wrapper engine thứ hai. |
| G4/G16, `createFoodAuthority` và `js/v2/solo/so.js::createSoloSo.confirm(entryId,proof)` | G4 cần transaction readSo/writeSo/readReceipt/writeReceipt và proofs find/taste/teacherNear. G16 confirm hiện async, atomic nội bộ private; không thể await trong SoloStore.tx hoặc chép cấu trúc Sổ riêng. Learning/stamps chưa nối. |
| G6, `js/v2/solo/service.js::createSoloServiceJobs4` (12–43) | Catch repair/taskView bị đóng trong wrapper engine. Cần recorder/view thuần hoặc adapter nhận engine hiện có; chưa nối ordinary catch effects/Sổ/fishing cups. |
| G5, `createTransportPlugins`, `mountTransportJob` | Host chưa cấp geometry potholeRadiusM, crane loadingDurationS, scene.acquire/control/camera leases và observation đầy đủ. Thiếu observation làm offer unavailable; thiếu scene bị chặn trước accept. Fixture geometry không thay host thật. |
| G6/G16, `mountServiceJob`, `createSoloTourPhoto` | Cần canonical camera/capture và fish wind port. Prose đã nối qua authored của G16; chỉ lọc card confirmed từ Sổ chung, không mở toàn bộ hay dùng seen. Tour cùng store nhưng chưa được kiểm full mixed completion qua mount. |
| G8/G6 cap, `js/v2/solo/shop4.js` dòng 71, `js/v2/solo/service_tour.js::settle` | Chiều counter sau job chỉ thấy receipt (bridge ghi solo_pending), tour sau counter chỉ cộng task money. Cần seam history chung phía producer; scope I1f không chứa hai file. Không nhận cap hai chiều đã đạt. |
| G6/G2 mount scheduler, `docs/v2/G6_SERVICE_CONTRACTS.md:16,31`, `musician.js::update` | Hợp đồng mount yêu cầu caller host frame loop và không tự tạo animation loop. Glue bị cấm callback mỗi frame nên sampler1Hz chưa đủ chứng nhận cue nhịp; cần producer-owned scheduling seam hoặc quyết định kiến trúc từ orchestrator. |
| I1c QA, `tools/qa/i1_offgraph.mjs` | CLI khác spec và computed-import pins stale. Cần cập nhật có proof của chủ helper, không bỏ gate. |
| Orchestrator / G4f | Cần quyền đúng file `tests/v2/g4f_isolation.test.mjs` ở lượt tiếp theo và serialize hunk chung với I1b. |

Không có câu hỏi phê duyệt owner cần mở lại. Đây là handoff chữ ký/phạm vi nguồn, không phải lời xin sửa vượt scope trong lượt này.

## Perf và giới hạn

Không thêm callback frame/rAF hoặc timer mới vào glue; dùng timer 1 Hz có disposer của I1c. Test singleton/cache và browser identity có bằng chứng, producer loops giữ nguyên. Nhịp cập nhật mount 1 Hz chưa chứng nhận cue/marker chuyển động của `js/jobs4/service/musician.js::update` đáp ứng cửa sổ nhịp; browser fixture gọi tick tại thời điểm hành động, không đại diện người chơi thật. Cần producer cung cấp vòng vẽ thuộc lifecycle của mount nếu cần cập nhật liên tục, vì glue bị cấm callback mỗi frame. viewpoint-counters.json có raw counters/heap của27ảnh TIER1, chưa có cặp v2-off hoặc sweep TIER; không dùng số CPU để kết luận hiệu năng. Chưa có forced qaTier 0–3, census NPC/bus/material và paired v2-on/off renderer/heap đầy đủ; COMMON perf gate chưa đạt. CPU SwiftShader không chứng nhận GPU hay 500 CCU. I1e vẫn cần joint discovered online boot và I1soak theo orchestrator.

Self-review đầy đủ từng acceptance: `/work/evidence/i1f/self_review.md`. `contracts-final.json`, `brand-changed-all.json`, `shared-docs.json`, `diff-stat.txt`, `final-source-hashes.json` và `cleanup-final.json` giữ kiểm cuối. Brand scan các file/phần append I1f có 0 hit; scan toàn repo exit1 do hit cũ ngoài scope. Evidence giữ các lượt thất bại, skip/TODO và các giới hạn coverage; không còn lệnh kiểm đang chạy khi bàn giao.

STATUS: PARTIAL: thiếu producer ports/cap hai chiều, off/isolation và các gate QA chưa đạt; không đề nghị GO.


## I1fBFU follow-up (08/11 review, separate evidence)

Báo cáo lịch sử trên giữ nguyên. Base follow-up đã refresh pin landmark offGraph và incoming G4f. `docs/I1fBFU_REPORT.md` ghi kết quả mới (candidate acceptance97/97, food layout251/251), standalone mixed controller cho ship, earned-today chung jobs/counter/tour, full-recipe/catch → async G16 sau commit và hit-area ticket phụ bếp44px. G19 solo work-slot, đầy đủ G4 proofs, G6 solo cup và G5 host vẫn chưa có seam; G0 hiện là soft-cap, chưa đáp ứng yêu cầu hard cutoff. Không suy kết quả follow-up thành việc gate browser lịch sử đã đạt; trạng thái từng T và bằng chứng cuối nằm trong báo cáo follow-up.

I1fBFUFU chốt lại T4 theo CONTRACTS.md:41: soft-cap ×0.5 sau dailyCap, khoản lương thứ ba vẫn ×0.5 và ledger bằng tổng receipt. Hook solo tùy chọn `game.talentWorkSlot()` / `options.talentWorkSlot()` trả slot → `work_slot_conflict`; solo talent chưa có active roles, không dựng reader giả từ primaryRole. G16 thật đã kiểm crash trước integration receipt, concurrent finish và failure/retry không trả wage lần hai; không sửa afterCommit. Full learning proofs, fishing cup và host xe_om vẫn chưa hoàn tất. Chi tiết lệnh, output và browser một lần với `--skip-diag-tour` ở `docs/I1fBFUFU_REPORT.md`; không dùng lịch sử Git/diag/tour thiếu audit của snapshot làm gate.
