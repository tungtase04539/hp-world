# G6e — nghề ngư dân sông và mẻ cá xác định

Ngày 06/11/2026. BASE dispatch: `0307b121514d06af92a0d22cb3f8e68c157b4264` (`main`, bản sao noibo trong hộp). Không có ref noibo khác để suy diễn lịch sử. Bằng chứng: `/work/evidence/g6e/`.

## Nguồn và cổng đầu vào

Đọc primer `/work/attach/primer/PROJECT_PRIMER.md`, SPEC, INPUTS, COMMON, BASE_FACTS, APPROACH §§1–8/final cross-check, BUILD_G6, CLAUDE và KNOWLEDGE liên quan. Tạo evidence trước redirect, lưu BASE, kiểm toàn bộ SHA256SUMS và REQUIRES 32/32 trước DEPS_OK (`input_hashes.log`, `requires.log`, `semantic_preflight.md`). Không thiếu contract; không dựng shim.

| Nguồn | SHA256 |
|---|---|
| G6e-in/SHA256SUMS | `fb2609adf82058653320ba127539dad837956f2919c0c2214b5168875dfb26db` |
| G6e-in/SOURCE_INDEX.json | `859749665c3227c8a7da46f6b42d5b15e0da42aca5bbc31e91faf85d4ef531a2` |
| content/v2/jobs_service.json | `42106d16342d4ee59459d1d8e606b19b2d1c273b57c0e9c06dbbd1f9be57bc05` |
| content/v2/fish_river.json | `322656b07b1bcd407ee10d34827a8dd37709acfc7387f31c70af77ec3d02f2a3` |
| G6a service/design.js | `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1` |
| content/v2/jobs.json | `ba30ac3854009717c91e426c46cc55c0882ec045426520703b558d6972dcce72` |

Các nguồn common/rhythm/frame/life2/fish_spots/fish_sim có đủ hash trong `source-hashes.txt`. Attachment có hash riêng từng lát nguồn và selection trong SOURCE_INDEX. G6e tiêu thụ projection G6a đã commit; không tái sinh/sửa output G6a. Kiểm generator/provenance nằm trong các test G6a có sẵn. Pack G6a đầy đủ không có trong lượt G6e nên không tuyên bố đã chạy lại generator exact-byte từ pack đó.

## Phần triển khai

`js/shared/v2/jobs/service/fishing.js` xuất `fisherPlugin`, id `ngu_dan_song`, group service, cùng các helper thuần để mount dùng chung cue/progress. Task đóng băng sâu, giữ seed gốc, epoch được tiêm, vị trí offer, spot/water/pool chính xác, weather, lịch, tolerances và proposal. Vị trí thiếu/không hữu hạn từ chối offer; không lấy origin thế giới làm mặc định. Chọn nearest FISHING_SPOTS theo khoảng cách rồi id; test tie thực dùng hai điểm đồng khoảng cách, id nhỏ xuất hiện sau trong danh sách nguồn. Hồ Tam Bạc là pool ho; Sông Tam Bạc, Cấm, Đào Hạ Lý/Lạch Tray dùng đúng mapping nguồn.

Học việc có bốn mẻ xen kẽ cần/chài ở bờ; Thợ có ghe 5,8m. Thợ cả/Chủ dùng night_net, chỉ mở khi `gameTime(ctx.now).nightShift`, từ chối 18–22 và rank thấp. Night có 2–4 slot duy nhất `keo_luoi_1..4`, metadata `baseRole:'keo_luoi'`; solo điền NPC, nhóm đánh dấu peer người. Mỗi scorer cá nhân chỉ chấm lane của mình; không ghi event giả cho NPC hoặc tự tính thưởng nhóm.

Cần gọi nguyên `life2.biteDelayMs` bằng randomInt nguyên từ serviceRandom; castPhase nhận ISO biteAt/expiresAt và cùng epoch, kể cả khi cast thực lệch lịch. Không truyền milliseconds tương đối vào Date.parse. Chài ghi press/release độc lập, lực từ hold duration, xòe từ release đã xác minh cộng flight delay; reaction release tính từ cue giữ. Nhịp/apex có cue trước target, nên thao tác chuẩn không vi phạm 120ms. Thiếu mandatory chain/completion, role sai, claim species/weight, event lạ/trùng/đảo hoặc forged reaction đều vô hiệu; timed-out hook/spread/pull giữ weight miss. Cất đồ/kết ca là bước thật ở 241200ms, không event padding; task tối đa theo jobs.json. G0 giữ jitter, reaction, clamp và mọi công thức tiền/XP.

`js/shared/v2/jobs/service/fish_catch.js` xuất `rollCatches({task,quality})`. Hàm chỉ dùng task offer/pool/seed và quality cuối hợp lệ; không đọc log, clock hoặc RNG ambient. Host phải kiểm evaluation.valid trước khi gọi; quality0/nonfinite/ngoài .8–1.25, pool/catalogue sai hoặc policy hỏng trả lỗi. Kết quả đóng băng, idx ổn định, giữ nguyên speciesId/soId, weightG integer theo min+(max-min)*u², rare boolean; không tự đặt caughtAt.

Trọng số phổ biến/hiếm, best-period/weather, count bands, maxRare và extra đọc từ G6a proposals đã chép vào task. Mỗi nhóm period/weather nhân đúng một lần dù trùng tag. Peak extra dùng projection `ngu_dan_song.peakHours` từ jobs.json (generator G6a dòng 322), nửa kín và tách khỏi bucket sang_som; có thể tiêm jobsTable mới tại offer. Sau rare đầu, loại toàn bộ trọng số rare. Fixture 900 seed × bốn pool thấy đủ 16 id, chỉ rare06/08/11/15, không quá một rare/ca. Có ca biên từng period, mọi alias thời tiết, wind .6, count bands và cloned proposal.

`js/jobs4/service/fishing.js` xuất `mountFisher` và alias `mount`, trả update/dispose/setSettings/inspect/qaPlan. Mount qua G6a frame, G14 kit port; keyboard, touch, giữ/thả, tap-to-hold và mirror dùng cùng event chain. Blur/pointercancel hủy giữ và trả pointer capture, không bịa release. Focus, input/camera/scene/assets/SFX/geometry/material/renderer đều được dọn idempotent. Guard enabled/hobbyActive được mô phỏng tại entry; guard index thật thuộc G6f. Thẻ thu mẻ chờ kết ca; chỉ final G0 score hợp lệ hoặc receipt authority hợp lệ mới hiện mẻ cá. Authority valid:false/quality0 không hiện cá. Preview hoàn tất còn nhãn ước tính; không gửi species/weight tới runner.

Hình khối D5 thủ tục ở ngay mount file, dùng FishKinematics chỉ cho hình cần, không fork state/input hobby. Có thân ghe, hai mặt mắt thuyền, người/NPC, cần, chài/lưới, giỏ, hộp mồi, đèn và gợn nước. bowEye texture được mượn, gán UV/map cả hai plane và không dispose texture của caller. Không texture thì ghi rõ mặt phẳng tạm. T0 bỏ G3 và wire/rope, giữ vòng cue DOM; T2+ tối đa một point light. CSS riêng theo root; OS và setting reduced-motion đều được đọc.

## Red/green và hồi quy

Ba tệp test mới được viết trước module tương ứng, overlay chỉ tests/fixture trên detached BASE `/work/base-g6e`. Cả ba exit1 đúng do import production module chưa tồn tại: `red-g6e_rules.test.mjs.log`, `red-g6e_catches.test.mjs.log`, `red-g6e_mount.test.mjs.log`. Lỗi thao tác overlay đường dẫn đầu tiên được giữ riêng `failed-red-overlay-path.log`, không tính là red. Các red sau đó bắt T0 overlay, cue/task malformed, biên lực70%, pointer capture và thẻ cá chưa đủ quality; không xóa log thất bại.

| Lệnh | Kết quả hiện tại | Bằng chứng |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6e_*.test.mjs` | 37/37 đạt, 0 skip; gồm 5 test G6a được import lại | focused-post-layer.log/.exit |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | BASE 1269 đạt / 3 lỗi / 14 skip; final 1306 đạt / 3 lỗi / 14 skip, exit1 hai bên | v2-{base,final}.log/.exit; v2-test-comparison.json |
| Lệnh năm hobby test nguyên bản trong SPEC | BASE/final cùng 34/34 đạt, 0 skip, exit0 | legacy-{base,final}.log/.exit; legacy-test-comparison.json |
| Provides verifier | 4/4, có behavioral tests | final-provides.log/.exit |
| Brand toàn repo | 1 finding trùng BASE `js/gfx/profile.js:4`; 0 finding mới | brand-{base,candidate}.log, brand-comparison.json |
| Protected legacy diff đúng lệnh SPEC | exit0, không khác byte | legacy-protected-final.log/.exit |

G2 createJobHost và normalizeLog thật chấp nhận ca hoàn tất cả bốn rank, giữ thứ tự và giới hạn byte/event/body hiện có. Solo createSoloJobs4 thật chạy offers→accept→finish→replay trên MemorySoloStore, hai giá trị cờ v2 tiêm; bốn khóa life2_items/life2_sell/hp.life2.fish/hobby.fish.state bất biến, replay không tăng ví lần hai. Đây là test adapter/harness, không chứng minh boot flag hoặc recorder G6f. Chỉ code/test mới được thêm; không sửa test cũ để xanh.

BASE sạch có 1286 test, final có 1323: toàn bộ tên/trạng thái/số lần xuất hiện/lý do skip của 1286 test nền giữ nguyên; 37 kết quả bổ sung đều đạt (32 test G6e và 5 G6a được import lại). Ba lỗi giữ nguyên cả tên và assertion: G3c portrait-controls corner-1 clipped; migration220 public và game mong232 nhưng runner240. 14 skip giữ nguyên do input/ref G23/G3a/G5a/b/c không có trong hộp, không tính là đạt. `python3 /work/evidence/g6e/compare_tests.py` exit0 lưu so sánh từng tên tại `v2-test-comparison.json`, `legacy-test-comparison.json`; full logs giữ nguyên. Không sửa các owner đó.

## QA hình và giới hạn

Lệnh nguyên `node tools/qa/g6_shots.mjs --jobs fishing --out /work/evidence/g6e/shots` đã exit0; `browser_session.mjs` ngoài repo chỉ đính CDP vào browser do helper `/opt/box/game-shot.mjs` sở hữu, hoãn readiness cuối để chụp thêm cùng phiên. Không sửa shooter/stage. `shots/summary.json`, `shots/extended-summary.json`, `actual-inputs.json` giữ log input trusted và replay. Có keyboard/touch bank/ghe/night, toggle/tay trái, ba viewport1280×720/390×844/844×390, read/cast/bite/hold/release/apex/retrieve/complete, grayscale với OS/setting/both, blur/pointercancel, cleanup mọi port0. Phiên cuối exit0 cả shooter và extension, 29 lần chụp state, 3 layout generic + 12 layout checks mở rộng; text-visibility bằng elementFromPoint và khoảng cách thẻ/nút đều đạt. `browser-final-check.json` xác nhận input trusted, nguồn runtime/CSS cùng SHA256 đang bàn giao, budget/cleanup và 0 lỗi.

Đã xem PNG D5 `ngu_dan_song.png` và ảnh cuối stage (`rod-bite-cue.png`, `net-hold.png`, `net-apex-cue.png`, `bank-complete-cards*.png`, `boat-complete-landscape-left.png`, `night-touch-{portrait,landscape}.png`, `night-gray-reduced-both.png`); nhận xét riêng tại `visual_review.md`: chip/step/timer, G1 ring, G2 panel/band, hành động dưới màn và feedback chữ+hình. G6e là grey-box trong frame G6a; di chuyển/chèo/aim giữa sông, character pose/model, world water, SFX có tác phẩm thật và final look do I1/Design nối. Không dùng ảnh reference làm art phát hành, không tải hoặc sao chép asset. Mắt thuyền là plain plane có nhãn; shared sprite chưa được dùng làm art thay thế.

Ngân sách bảo thủ cộng cả renderer local và boxes của stage, gồm crew/NPC/boat/props; năm profile cùng phiên. Mức lớn nhất của lượt đã đạt:

| Profile | Calls | Tris | Texture/particles | Lights |
|---|---:|---:|---|---:|
| T3 | 11/60 | 1820/300000 | 0 MiB / 0 | 1/4 |
| T2 | 11/48 | 1820/220000 | 0 MiB / 0 | 1/2 |
| T2M | 11/26 | 1636/120000 | 0 MiB / 0 | 0/1 |
| T1 | 11/18 | 1544/70000 | 0 MiB / 0 | 0/0 |
| T0 | 10/10 | 796/25000 | 0 MiB / 0; G3/rope0 | 0/0 |

Các lần adapter CDP bắt tay sớm/chọn orphan port, landscape gap và touch chưa kết thúc sau blur được giữ trong shots-attempt*/shots-official, không là hai lần game boot lỗi. Kiểm cuối bắt thêm lỗi footer cài đặt chồng nút Quăng khi tay trái landscape (`shots-failed-final`) và review ảnh thấy G1 che chữ thẻ cá (`shots-before-card-layer`); CSS scoped đã mirror footer và đặt lớp cards trên cue. Phiên cuối xác minh cả hai sửa đổi bằng UI/elementFromPoint, không bỏ assertion. Lượt thành công mở stage được, không pageerror/request lỗi; đây là CPU SwiftShader và kit/asset/SFX doubles, không chứng nhận world boot, GPU perf, G14 thật hoặc recorder. diag/tour/waterbfs world không áp dụng G6e do không thay loaded world/render/default path; G6f giữ cổng đó.

## Proposal và Wiring for I1

G6a proposals giữ common/rare10/1, period/weather×2, count bands1/2/3/4, extra1, maxRare1, periods/weather aliases/wind và stimulus tolerance50ms. G6e thêm tuning có nhãn trong task: bốn round xen kẽ, tám pull mỗi slot, charge2000ms, flight900ms theo D5, lead1200ms từ reference musician, spread decay theo lead, retrieval rải trong minimum và cất đồ sau lead. Không số tiền/giá mới. Normalise 15 chữ số có nghĩa ở bản sao predicate sửa sai số parser .7000000000000001 về .7; HUD/scorer vẫn đọc cùng task. Chủ chỉ dùng nội dung Thợ cả; passive venue/boat không thuộc plugin.

I1/G6f cần đăng ký plugin/mount qua index có v2/hobbyActive guard, tiêm G14 kit thật, position authoritative, ctx.now epoch, weather.state + wind chuẩn, input/camera/scene/prose/assets/SFX và clock elapsed. G2d trustedContext chỉ giữ weather.rain; policy offerContext phải lấy weather/now từ authority và ghép vào makeTask, không tin claims người chơi. Day stage dùng gameHour tiêm được neo rõ vào G0 epoch, night vẫn bắt buộc ctx.now; không tự đọc giờ máy.

I1 truyền bowEye texture từ G5f loadBowEyeTexture; G5f giữ quyền sở hữu texture. G6f lưu task, chấm finish qua G2, chỉ khi valid mới gọi rollCatches với task gốc và quality đã xác minh; caughtAt lấy finishedAt authority. Recorder primary key dựa task+idx, callback onCatches cùng transaction tới G16, không inventory/sale/migration/wallet/Sổ store ở G6e. G2/G6f xác minh/pay nhóm thật và NPC fill; G16/G17 nhận id/khối lượng theo contract. Pages manifest/default boot và sea species nằm ngoài allowlist.

## Phạm vi và kiểm cuối

Chỉ tám additions runtime/CSS/tests/fixture, báo cáo này và một section G6e append EOF KNOWLEDGE (10 đường dẫn). Không dependency/package/lock, asset, symlink, file bảo vệ hoặc owner chung nào đổi. Checkpoint triển khai `3fa3a22467ae7d8108e9a80da48376ad96ea1473` đã commit tiếng Việt và đúng Co-Authored-By; commit chốt báo cáo/CSS là commit kế tiếp, không amend. Metadata/hash tree cuối lưu ở `final-commits.log` và `final-tree.json`. Không push/deploy.

Attached audit nguyên lệnh exit1 `ENOBUFS`: `execFileSync` mặc định1MiB không đọc được BASE KNOWLEDGE2.475.533byte; `audit-buffer-base.json` tái hiện ngay với blob base. Không sửa attachment hoặc file owner. Preload ngoài repo `audit_buffer.mjs` chỉ tăng default maxBuffer16MiB, sau đó chạy nguyên audit và nguyên arguments, giữ mọi kiểm tra; `final-audit-buffer.log` exit0, đủ10path, prefix KNOWLEDGE nguyên byte và đúng một section EOF. Lệnh tương thích: `node --import /work/evidence/g6e/audit_buffer.mjs /work/attach/G6e-in/audit_changed.mjs /work/repo 0307b121514d06af92a0d22cb3f8e68c157b4264 /work/attach/G6e-in/ALLOWLIST.json`. Raw log/exit vẫn được giữ, không báo sai exit0.

Quét purity/G6a owner literals toàn `js/shared/v2/jobs/service/*.js` đạt. Regex G2 rộng còn bắt một literal kế thừa `market.js:86` (`freshnessMs: seafood ? 300000 : 900000`), là milliseconds; source đó nguyên byte so BASE. `owner-scan.json` giữ kết quả thô, `owner-scan-{base,classified}.json` giữ đối chiếu/phân loại; G6e không có match và không tính tiền. design.js là DATA sinh bởi G6a, có provenance. Brand toàn repo exit1 do cùng một comment nền, không finding mới. `final-gates.json` ghi chính xác lệnh/exit và scope/contracts trên commit cuối; git diff --check (cả working diff lẫn so BASE) sạch, protected legacy diff exit0, chỉ9additions+KNOWLEDGE append. `self_review.md` ngoài repo ghi từng yêu cầu PASS/FAIL, lệnh và chứng cứ sau khi đọc lại SPEC/COMMON cuối cùng.

STATUS: GO
