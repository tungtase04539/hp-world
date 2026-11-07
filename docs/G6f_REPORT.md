G6fFU — tích hợp sáu nghề dịch vụ, 06/11/2026.

Base dispatch: `71de5053b46e04e45de5284795b6ec7a56c8f945`, snapshot một commit; mọi tiền điều kiện được đối chiếu theo nội dung tệp. Primer đọc trước exploration; `SHA256SUMS` đạt và REQUIRES 71/71. Base chưa có migration239. Base/source/attachment hashes: `/work/evidence/g6f/{base.txt,input_hashes.txt,source_pack_hashes.json,preflight/source_hashes.json}`; hash các tệp triển khai cuối trong `implementation_hashes.json`.

Ba gap NO-GO cũ đã có red rồi green: tập vai nhóm của fisher chỉ `keo_luoi_1..4`, nên create/join `ngu_dan` và người thứ5 bị từ chối trước start; G2 groups tính roster rồi chuyển vào task, bảo đảm 1–4 người thật và NPC đúng mọi slot; solo service offers/state bỏ vai chính khỏi npcRoles, kể cả reload. Hai sửa runtime upstream chỉ nằm trong fishing.js/groups.js, hai test hiện có chỉ được thêm assertion. Pure makeTask(groupTask) không có roster giữ nghĩa all-real cũ của G6e; G2 production luôn cấp roster. Metadata thô G2 solo vẫn có roles.slice(1), service adapter là API đã sửa; không thay engine solo/settlement.

| Phần hoàn tất | Hành vi và giới hạn |
|---|---|
| Shared `servicePlugins` | Frozen đúng sáu đối tượng plugin G6a/c/d/e gốc, không engine thứ hai. |
| Server `createServiceJobs4` | Năm port `serviceCtx`, `recordCatches`, `syncCatches`, `fishRecords`, `fishCatches`. Fallback card canonical chỉ passport của account; G16 provider có thể thay từ server. |
| Catch recorder | Real bus sáu trường; lookup public task_id scoped owner, kiểm task persisted done/valid/job/quality/duration/non-AFK. Khóa account→task→catch, deterministic rollCatches, indexed insert idempotent, await callback cùng q chỉ cho hàng mới. Callback lỗi rollback/retry; closure chỉ sau outer commit, không replay/rollback. Chất lượng lấy từ JSON result persisted đầy đủ, đối chiếu numeric(4,3) trong sai số làm tròn0,0005. Notification lỗi log, không lặp thưởng; listener catch rejection, không rollback wage G2. |
| Recovery/query/state | Mỗi read sync finishes mất event/restart, dùng finished_at gốc và thứ tự finished_at/task_id. Batch mặc định25 (1–500), trả remaining/remainingAtLeast, malformed row không chặn ca sau. Records max integer grams; G17b mass source scoped accounts và [from,to). GET state có auth/safety/playtime, records/todayCatches theo VN day/unlocked count. Không upload catch hoặc wallet row của recorder. |
| Migration239 | Một bảng catch, PK(task_id,idx), account FK cascade, grams>=0/index/RLS; fresh/rerun/checksum/public/game guard được test. Không bảng inventory, ví hoặc Sổ khác. |
| Solo | Delegate REAL createSoloJobs4, chỉ key records `v2.service.fishRecords`; G2/G20 sở hữu pendingWallet và XP. Finish/replay/reload/cancel-abandon không duplicate pay/catches. G2 chưa có cancel API: bỏ UI giữ accepted tới expiry; không hứa hủy authority ngay. |
| Client | Map sáu mount gốc; flag/hobby guards trước DOM/camera/listeners. Compose real createV2Kit qua frame adapter giữ slot D5 và class sau update, không tạo kit/model/glyph khác. Sáu gap river glyph đúng ID và đủ16 river targets. |

Red/green: `red_base_g6e_rules.test.txt`, `red_base_jobs4_groups.test.txt` ghi assertion thật; các `red_g6f_*.txt` và `red_jobs4_service_*.txt` là missing-production-import trên base đã overlay đúng test/fixture, `red_smoke.txt` là ENOENT module QA thật, không lỗi shell thiếu test. `red_quality_precision.txt` tái hiện0 cá thay vì4 khi ca không hoàn hảo, `green_quality_precision.txt` xanh cho event/recovery và từ chối dữ liệu lệch. `red_real_kit_composition.txt` chứng minh G14 repaint làm mất class timer/quality; sửa adapter mới và `green_real_kit_composition.txt` xanh. Bộ upstream G6a/c/d/e giữ nguyên assertions, targeted144/144; G2 group/policy nguyên bộ xanh. Client G6f19/19 gồm các helper test gốc được import, không giả là19 hành vi mới độc lập.

Toàn bộ lệnh acceptance đã chạy tuần tự trên base nguyên trạng rồi final, có command/cwd/exit/duration trong baseline_runs.jsonl và final_runs.jsonl. Kết quả sau bổ sung regression precision:

| Bộ lệnh | Base: pass / fail / skip | Final: pass / fail / skip | Exit base/final |
|---|---:|---:|---:|
| tests/v2/g6f_*.test.mjs | red thiếu module trên test overlay | 19 / 0 / 0 | 1 / 0 |
| tests/v2/*.test.mjs | 1459 / 5 / 13 | 1479 / 5 / 13 | 1 / 1 |
| server test/jobs4_*.test.js | 57 / 0 / 0 | 83 / 0 / 0 | 0 / 0 |
| tests/*.test.mjs | 2302 / 10 / 102, 1 TODO | 2303 / 9 / 102, 1 TODO | 1 / 1 |
| server npm test | 1842 / 3 / 16 | 1868 / 3 / 16 | 1 / 1 |
| waterbfs | đạt | đạt, raw log bằng base | 0 / 0 |
| ci_brand_grep | một lỗi cũ | raw log bằng base | 1 / 1 |

suite_comparison.json so multiset tên test đầy đủ: không lỗi mới, không thiếu test base, không thêm skip/TODO. Server giữ đúng lỗi /probe limits và G11 ride capped-wage fixture (cùng parent failure); V2 giữ hai dormant hash pins, G3c stage overlap và hai migration220 current-version pins. Chín lỗi client final đều có cùng tên ở base; danh sách đầy đủ *_base_failures.txt/*_final_failures.txt. A14 chỉ lỗi ở base vì scanner đọc symlink assets_lite của worktree như tệp (EISDIR), source A14 không đổi; baseline_a14_environment.json chứng minh, không nhận là sửa mã. Jobs3/talent và mọi owner ngoài scope giữ nguyên byte; full server/client đã chạy, không dùng targeted thay full. Water raster base/final và hash comparison được giữ trong evidence. Brand inherited js/gfx/profile.js:4 được ghi nguyên trạng, changed-file scan sạch.

CPU smoke đã hoàn tất cả ba boot và ma trận sáu nghề trong cùng một Chromium156.0.8078.73, TIER1/SwiftShader; seed/hour10:00/weather clear giống nhau, WebGL2, không pageerror/request JS/GLB hỏng hoặc import G6 trên boot. Diag unchanged có exit1 đúng cùng raw failure thiếu audit/herokit_keep_v1.json ở base-off/final-off/final-on; launcher-only evidence loader/CDP giữ nguyên assertions, hashes và diag_<phase>.txt. Final-on còn màn chọn xuất thân upstream trên hồ sơ mới; không nhận đó là production G6 wiring.

Đạt12/12 log keyboard/touch thực, lossless qua G2 normalizeLog, cùng quality khi replay;18/18 layout kích thước ban đầu đạt nút48/44px, gap8, không overflow/overlap HUD; full scene budgets cả5profile đều đạt, gồm scene riêng fishing. Cleanup stage.live đều0. Lượt1 phát hiện QA đọc sai maxEvents; lượt2 phát hiện G14 card tràn portrait; lượt3 phát hiện timer/quality landscape chạm nhau; sửa bằng real logLimits và scoped composition styles, không sửa G14/D5. Nạp đúng UI3 stylesheet có sẵn như game để render thanh chất lượng thật. Giữ failed attempts và source hashes.

Lượt cuối exit1 vì hai lỗi MỚI: phản hồi photo “Xong dáng” và guide “Xong đến điểm” che quality ở portrait. Strict feedback rectangle assertions giữ nguyên; screenshot/rect/log trong shots/summary.json và failed-photo.png/failed-guide.png. Hai ảnh grayscale tương ứng chưa chụp; chưa xem đủ mọi ảnh cuối theo D5. Đã xem4ảnh musician cuối và5reference D5. Đề xuất offset feedback132px chưa được chạy browser nên đã bỏ, không commit sửa chưa xác nhận. Không còn đủ ngân sách280phút cho một smoke đầy đủ khác. Đây là phần còn lại của G6f, không phải inherited failure.

Ràng buộc kiểm chứng: PGlite chứng minh giao dịch/idempotency/concurrent API và thứ tự SQL locks, không chứng nhận contention PostgreSQL thật. SFX/camera/bowEye/actor stage là port/placeholder; CPU SwiftShader chỉ kiểm chức năng. Không wiring production qua main/registry/Pages. Không suy hiệu năng GPU từ số frame hoặc draw-call trong hộp.

I1 cần nối `serviceCtx` vào G2 authoritative offerContext và truyền servicePlugins; G16 so.confirm cùng q qua callback và gom afterCommit; G17b mass reads; G23 stationPoints/hp3d:v2:station; G8/G9 venues/boats; G11 player services; G15 eventModifiers; G20 persistence/pendingWallet; G21 retirement jobs3; Pages assets; G5f bowEye texture và camera/prose/SFX. Chi tiết API trong [G6_INTEGRATION.md](v2/G6_INTEGRATION.md). `tour_photo` thuộc G6g, sea fishing chưa thuộc G6f.

Các catch frequency/weight/weather/time tuning, giá species mới null và musician look là proposal upstream, không tự sửa economy. Standalone generator `node tools/v2/gen_g6_design.mjs --input /work/attach/G6f-in --check` gặp cùng ENOENT D5/data/id_map.json trên base/final vì pack G6f cố ý chỉ trích phần cần; không tái dựng/chép nguồn để che thiếu. G6f dùng generated G6a đã commit; test parser/source-provenance/check behavior của upstream144/144 vẫn xanh.

REQUIRES71/71 và Provides7/7 đều đạt; mỗi export có behavioral test tương ứng ở G6f/client/solo/server/migration/flag suites. Scope gồm19tệp: các addition G6f, exact một section EOF KNOWLEDGE, và sáu M mà G6fFU cho phép rõ (fishing/groups/hai test/report/integration). Hai test cũ không xóa dòng/assertion. Owner byte audit không tìm thay đổi ngoài scope; default main/registry/API/life2/hobby/photo4/settle/solo engine giữ byte gốc. Git diff --check đạt, diff --stat và --name-status lưu trong scope_*_final.txt.

Đã chạy đúng attached audit_changed.mjs: bản nguyên gặp ENOBUFS khi git show KNOWLEDGE lớn; evidence-only preload chỉ nâng maxBuffer32MiB, không thay assertion. Chạy với preload báo đúng sáu M do ALLOWLIST cũ chỉ chấp nhận addition; đây là ngoại lệ task G6fFU đã cho phép, không xin nới scope. audit_fu.mjs giữ nguyên quy tắc addition/EOF/brand/path và cộng đúng sáu ngoại lệ, exit0. Raw failures và kết quả supplemental ở audit_original*_final.txt/audit_fu_final.txt; không trình bày auditor cũ là pass.

Final Requires/Provides, committed scope, exact diff check/stat/name-status, hashes, commit trailers và self-review nằm trong `/work/evidence/g6f/`. Không push/deploy/amend, không packages/assets/secrets.

STATUS: PARTIAL: còn overlap feedback/quality portrait của photo và guide, grayscale hai nghề và review ảnh all6/smoke xanh. Core/Provides đã triển khai; không có hồi quy suite mới.
