# G6ba — luật thuần và dữ liệu câu cá biển, giữ sau cờ

G6B_RULES: PASS

Ngày 2026-11-13, native macOS arm64, Node 24.22.2; nhánh `mac/G6ba`. BASE/HEAD trước sửa: `c211be4b987efcf31fed18b2479c40d7fe1b41cc`; commit mã `cb2942f8b89db76a00963fe8a91cd9df260effa4`. D9I merge `77b6e52823e7a09ec815877838a1ef96e44b1b7a` nằm trong BASE; G6g `dc5df852` cũng là tổ tiên. Không dùng ref noibo cục bộ. SHA256 từng tệp giao: `$OUT/deliverable_sha256.json`; commit báo cáo cuối được lưu bên ngoài repo ở `$OUT/commit.txt` để tránh tự tham chiếu SHA trong chính commit.

## Phạm vi và hợp đồng

Thêm `content/v2/jobs_sea.json`, plugin thuần `seaFisherPlugin`, `isSeaTask`, `seaCatches`, 16 test và sáu fixture. Không đăng ký plugin. G6bc cấp `ctx.seaTable` sau cờ, từ JSON đã parse; rules không import JSON, không I/O hoặc đồng hồ/ngẫu nhiên toàn cục. Host phải tính `flags.seaOpen` từ quyền mở Đồ Sơn, biển và H4; phần này không mở cờ hay thay luật offer hiện hữu.

`makeTask(seed, rank, ctx)` nhận seed uint32 hoặc chuỗi không rỗng; `ctx={seaTable,flags:{seaOpen:true},gameHour,weather:{state,wind},talentNodes?,area?,gear?,boatKind?,role?}`. Có thể cấp `now` theo clock G0 khi không cấp gameHour. Vai cá nhân là `ngu_dan`; `groupRoles=[]`, chưa có authority nhóm. Task version 1/kind service_task/jobId ngu_dan_bien lưu offer, bản quy tắc, loại tàu, vòng dụng cụ, cue/nhịp, dung sai, talent và pool cá. Tất cả được sao chép/freeze; kiểm lại toàn lịch từ snapshot, qua được JSON round trip, từ chối lịch/pool bị sửa và mảng thưa.

Ven bờ 300–1500 m/sâu 3–8 m; ngoài khơi 1500–4500 m/sâu 8–15 m. Thunderstorm/cold đóng offshore: yêu cầu rõ offshore bị từ chối, chọn tự động chỉ chọn vùng còn mở. Học việc/Thợ ở nearshore; Thợ cả/Chủ có cả hai. Đêm theo pha G0 là [18,24) và [0,6), chỉ Thợ cả/Chủ; gill_net chỉ đêm từ Thợ cả. Phạm vi theo hạng, phân bổ dụng cụ, cân nặng, độ hiếm và thông số scoring/catches được ghi rõ là đề xuất cân bằng.

| Hạng | Loại tàu | Mô tả quyền dùng |
|---|---|---|
| hoc_viec | ds_boat_trawler_s | npc_crew |
| tho | ds_boat_skiff | rented |
| tho_ca | ds_boat_skiff | rented + nightNetKit |
| chu | ds_boat_trawler_s / ds_boat_trawler_s_passenger | owned + nightNetKit |

Bốn vòng, mỗi vòng một cast và bốn haul, rồi complete riêng; tối thiểu ca 240000 ms, complete mục tiêu 241200 ms, deadline 480000 ms. Nhịp dùng `makeBeatMap`/`gradeTap`, RNG `serviceRandom`, tổng điểm `beatQuality`, xác minh cue `checkStimulus`. `rollCatches` trong fish_catch.js chỉ nhận river task nên không ép sea qua adapter river; sea giữ đường cong cân gram bình phương và giới hạn toàn nhóm rare tương ứng.

Mỗi event đúng `{atMs,reactionMs,kind,payload}`, tăng thời gian nghiêm ngặt, tối đa 256 UTF-8 byte/event, tối đa 21 event. Cast payload `{roundId,gear}`; haul `{roundId,beatId,lane}`; complete `{}`. Reaction phải khớp cue trong 50 ms và ≥120 ms. `score` luôn trả `{quality,valid,flags,beats,state}`; missing haul vẫn giữ trọng số miss, missing cast/complete không hợp lệ. Flags gồm invalid_task/events/envelope/action/chain, cast_required, duplicate_action, unknown_event, action_expired, stimulus_mismatch, reaction, missing_steps, after_completion và missing_completion. G0 `scoreLog` tiếp tục giữ kiểm jitter/clamp/thời lượng.

`river.t1` tăng preview từ 2 lên 6; t2 nhân cửa sổ perfect/good đúng 1.25; t3 nhân thời gian thao tác dụng cụ 0.8, giữ thời lượng ca và anti-bot. `seaCatches(task,result,rng?)` chỉ dùng kết quả hợp lệ đã hoàn tất, xác minh bộ beat/quality, chọn theo vùng/dụng cụ và trọng số; trả `{idx,speciesId,soId:null,weightG,rare,roundIndex}[]`. Caller giữ gate G0 rồi truyền kết quả đầy đủ của plugin.score có beats/state, không chỉ summary scoreLog. RNG mặc định có seed riêng, RNG tiêm phải trả [0,1). Không ghi tiền, inventory hoặc Sổ. Đề xuất rareChance 5%, tối đa một rare/ca, ngưỡng kiểm mẫu 10%.

## Loài cá

Đúng sáu icon reservedSeaIcons, không tạo icon mới; hai rare; mọi name là cặp NFC vi/en. slot/legacy/price/soId đều null, water/catchRules.water là sea.

| ID | Icon | VI / EN | kg | Rare | Vùng | Dụng cụ |
|---|---|---|---|---|---|---|
| fish_ca_vuoc | fish-ca-vuoc | Cá vược / Sea bass | 0.4–4 | no | nearshore, offshore | throw_net, gill_net, hand_line, pot |
| fish_ca_chinh | fish-ca-chinh | Cá chình / Eel | 0.5–3 | yes | nearshore, offshore | gill_net, hand_line, pot |
| fish_ca_lang | fish-ca-lang | Cá lăng / Bagrid catfish | 0.5–5 | yes | offshore | gill_net, hand_line, pot |
| fish_ca_thoi_loi | fish-ca-thoi-loi | Cá thòi lòi / Mudskipper | 0.05–0.25 | no | nearshore | throw_net, hand_line, pot |
| fish_ca_keo | fish-ca-keo | Cá kèo / Goby | 0.02–0.2 | no | nearshore | throw_net, gill_net, pot |
| fish_ca_he | fish-ca-he | Cá he / Barb | 0.15–0.8 | no | nearshore | throw_net, gill_net, hand_line |

## Bằng chứng A0–A6

- A0: đọc CLAUDE, phần G6/G0/G2 liên quan của KNOWLEDGE, G6_SERVICE_CONTRACTS, TEXT_RULE đính kèm và D9 SPEC/data/OWNER_ANSWERS_1311. Source contracts + D9I ancestry 13/13; `requires.json`. REQUIRES_LOG thuộc preamble remote; không đọc hoặc tạo final_gate.log. WAVE2/PLAN.md và BUILD_PLAN.md không có ở checkout/đường dẫn được cấp; dùng các ràng buộc được trích trong giao việc, không nhận đã đọc bản không được cấp.
- A1: census trước sửa 14 dòng, không cần sửa assertion/registry cũ; `census.txt`.
- A2: trước implementation 0/14, fail đầu chính xác `G6ba makeTask determinism: 0 !== 1`, không SyntaxError/timeout/skip; `base-red.tap`. Cuối: plain 16/0/0, preload 16/0/0 (pass/fail/skip). Fixture perfect/late/missing-completion có event số cố định; closed-area/night-net-by-tho lưu từ chối offer và log rỗng.
- A3: 200 seed chuỗi × 4 hạng × clear/thunderstorm/night = 2400; 2000 perfect hợp lệ, quality 1.25; 400 từ chối đêm đúng hạng. 8000 cá, cả sáu loài, mọi cân gram trong khoảng; 230 rare = 2.875% ≤10%. Phân phối theo hạng/thời tiết/vùng/dụng cụ: `score_table.json`.
- A4: SHA256 fish/jobs/so_index/fish_river/mapdata đều bằng BASE; `flagoff.json` lưu hash và 41 tệp trong bao đóng static index.html. Hai tệp sea không nằm trong bao đóng; servicePlugins vẫn đúng sáu plugin cũ.
- A5 named: v2 78/0/0, server 25/0/0, bổ sung g6a_design/g6f_smoke 10/0/0; `regression-*.tap`. i18n content/JS và brand đều exit 0; nợ content 167 và JS 9071 giống detached BASE, 0 mới; brand 0 hit/0 stale. Audit riêng JSON: 13 cặp NFC, 0 brand; module: 0 literal finding.
- A6: đúng 10 tệp trong WRITE_SET, Incidental: không có. `scope.json` chứa danh sách/stat; `git diff --check` sạch. Provides đủ ba export, seaSpecies và dòng G6B_RULES.

## Selector và lỗi nền

SELECTOR_FULL_SKIPPED: tests/v2/fixtures/g6b/base_hashes.json được 46 test dùng (> 40). Không chạy full suite. Áp dụng MAC_RULES: hợp từng tập reach/modes/stem của mỗi tệp đổi trước khi mở rộng FULL, 705/1680 tệp, full=false; `selection.json`, `selection-scoped.json`. Chọn lại trên mã cuối vẫn đúng 705 tệp, không thêm/bớt; `selection-scope-comparison.json`. Dùng đúng runTests của test_select đính kèm, bọc từng tệp bằng deadline riêng (180 s; watchdog Linux đã biết 15 s), giữ mode register/plain và cwd do selector chọn. Các nhóm độc lập chạy đồng thời, trong nhóm tuần tự. Lượt batch đầu kẹt ở watchdog được giữ nguyên như chẩn đoán; chỉ dừng PID của cây shell phiên này sau kiểm tổ tiên/cwd, có audit ownership.

Lượt 2400 s có ledger 701/705 trước khi chạm deadline; tiếp tục đúng bốn tệp chưa xong với giới hạn 900 s, không chạy lại các tệp đã ghi. `selector-final-resume.log` và summary gộp lưu kết quả đủ 705 tệp trước commit. Pages ban đầu chạm deadline trước khi in assertion nên chạy lại đầy đủ với 900 s: candidate và BASE đều 32/2/0, khoảng 237 s; lỗi giống nhau. Sau commit mã, chạy lại bốn tệp cần xác minh Git/môi trường lúc cây sạch: 10/3/0. Ba tệp NX111/NX112 đọc HEAD đều xanh; NX140 còn 0/3 và lượt BASE mới cũng 0/3 với cùng lỗi. Lượt BASE NX140 trước đó 2/1 cho thấy cổng RSS/replay biến thiên; không tăng cap hoặc sửa test/helper. Giữ riêng toàn bộ kết quả thô và recheck. Không tuyên bố lượt gốc --run/FULL đã xanh.

`TEST_SELECT pass=8184 fail=37 files=705 ms=2441035.459716797 skip=20`

Browser regression hiện hữu `tests/club_form.test.mjs` đã chạy headless theo harness của nó, tắt GPU/WebGL; own gates/test mới chỉ Node. Không đo hoặc nhận bằng chứng GPU.

| Tệp | Raw pass/fail/skip | Phân loại sau đối chứng | Lý do |
|---|---|---|---|
| server/test/i1a_economy.test.js | 6/1/0, exit 1 | base/env | Same Linux /proc, prctl or /work failure on BASE. |
| server/test/i1e_internal.test.js | 6/1/0, exit 1 | base/env | Same Linux /proc, prctl or /work failure on BASE. |
| server/test/nx110_ownership.test.js | 6/1/0, exit 124 | base/env | Same named partial result and deadline on BASE; Mac environment run is bounded. |
| server/test/nx111_ride_cadence.test.js | 0/1/0, exit 1 | post-commit/recheck-green | Clean committed-source recheck 1/0/0 matches BASE; original failure required HEAD blobs. |
| server/test/nx111_social.test.js | 2/1/0, exit 1 | post-commit/recheck-green | Clean committed-source recheck 3/0/0 matches BASE; original failure required HEAD blobs. |
| server/test/nx112_u18_cohort.test.js | 4/2/0, exit 1 | post-commit/recheck-green | Clean committed-source recheck 6/0/0 matches BASE; original failure required HEAD blobs. |
| server/test/nx140_gateway_seq_fuzz.test.js | 0/3/0, exit 1 | base/env | Same arm64 child-rss-ceiling failure on BASE. Full recheck 0/3/0, exit 1. |
| tests/a14_phone_icons.test.mjs | 8/1/0, exit 1 | transient/recheck-green | Raw EISDIR during concurrent fixture activity; isolated final recheck and BASE both 9/0/0, no code change. |
| tests/fix2fu_watchdog.test.mjs | 0/3/0, exit 124 | base/env | Same named partial result and deadline on BASE; Mac environment run is bounded. |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0, exit 1 | base/env | Same Linux /proc, prctl or /work failure on BASE. |
| tests/pages/build_pages.test.mjs | 0/1/0, exit 124 | base/inherited | Same named assertions and normalized errors on pinned BASE. Full recheck 32/2/0, exit 1. |
| tests/pages/glb_parts.test.mjs | 9/1/0, exit 1 | base/inherited | Same named assertions and normalized errors on pinned BASE. |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 1/2/0, exit 124 | base/env | Same named partial result and deadline on BASE; Mac environment run is bounded. |
| tests/v2/i1e_activation.test.mjs | 10/1/0, exit 124 | base/env | Same named partial result and deadline on BASE; Mac environment run is bounded. |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0, exit 1 | base/env | Same Linux /proc, prctl or /work failure on BASE. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0, exit 1 | base/env | Same Linux /proc, prctl or /work failure on BASE. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 0/8/0, exit 1 | base/env | Same missing /opt/box/game-shot.mjs launcher on BASE. |

Đối chứng trên detached BASE trong `$OUT/base`; `selector-base-*.json`, từng TAP và `regression-classification.json` lưu tên ca, kết quả/timeout và dẫn chứng. Lượt BASE ban đầu thiếu PGlite được giữ như chẩn đoán; đã tái dùng server/node_modules có sẵn bằng symlink và chạy lại các ca liên quan, không install/download; bản đối chứng mới nhất mới được dùng. So sánh giữ tên ca, counts/code và lỗi sau chuẩn hóa đường dẫn, PID, timestamp; không đổi assertion. Các skip cũ cũng được đối chiếu; test mới không skip. Lỗi riêng deliverable chưa xử lý: 0.

## Gaps và bàn giao

HOLD package. G6bc mới nối loader/plugin sau Đồ Sơn và H4; phần này không mở nghề. Chưa có kinh tế thuê/mua tàu, giao dịch hành khách, ô neo Chủ lâu dài hoặc hàng/trang Sổ cá biển (soId null, chờ gói Sổ/OQ1). Chưa có mesh, điều khiển/UI hay authority nhóm biển. OQ8 đã giao quốc kỳ cho mesh M2d, không đặt luật ở đây; OQ5 quầy xe người chơi thuộc wave 3. Không push/deploy/install/download, paid API, tác tử con hoặc nhận owner approval.

## G6ba (2026-11-13)

Giữ bảng biển do host tiêm và chụp offer/talent/quy tắc trong task giúp replay xác định mà không kéo nội dung sau cờ vào boot. Phân biệt thời gian cue/target, tính đủ nhịp bị bỏ và không nới minReaction khi áp talent. Khi selector yêu cầu FULL vì census/helper, giữ lý do, chạy tập từng tệp và đối chứng lỗi Mac trên đúng base ghim; không sửa kiểm tra upstream để che lỗi.

STATUS: GO
