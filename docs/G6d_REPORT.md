# G6d — sửa xe và bán hàng chợ

G6d bổ sung hai plugin thuần, mô phỏng tâm trạng khách và hai màn chơi theo hợp đồng G6a. Không có đăng ký boot, trả tiền, dịch vụ sửa xe giữa người chơi, quyền sở hữu sạp hoặc bảng nhóm trong phần này. Bằng chứng: `/work/evidence/g6d/`.

## Base, nguồn và cổng phụ thuộc

- Base dispatch: `d1d245268e7141fce9bd925b56aedc1f1eaff72d` (noibo trong hộp; lịch sử gốc không có parent). Primer được đọc trước mọi thao tác khác.
- SHA256 SPEC: `68750fe37cf32ee2e7d6292b08bb609c97d3db82e35f7b0dbcadc2223951d765`.
- SHA256 COMMON: `180d50499d33b392b5cba6258151cad477962bdc72de0f889185f09857cafd54`.
- SHA256 APPROACH: `05baec5507b238fc92cffaa9dcbe7f466f1927b6dbfae93823c38b4f085f3335`.
- SHA256 thiết kế runtime G6a: `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1`.
- SHA256 bảng jobs_service: `824e06e3ef3d3a50083e5f139da077e9b4656a8925722c5e40aeeb781d432c5d`.
- SHA256 hợp đồng G6a: `0a3bc7ce8c7fa6dd529ab0a3a10c351d673709c32e9e19f178d9cb698f8df807`.

`source_hashes.txt` giữ hash đầy đủ của primer, INPUTS, BASE_FACTS, SOURCE_INDEX, allowlist và các chủ sở hữu đọc trực tiếp. `sha256sum -c SHA256SUMS` đạt toàn bộ 20 mục. REQUIRES đạt 27/27 trước khi ghi production (`requires.log`, exit 0); `preflight.json` ghi DEPS_OK và thời hạn. Không thay giao diện thiếu bằng shim. D5 được đối chiếu qua hai PNG, hai SVG, job cards và prop/budget references đi kèm.

## Hàm đã hoàn thành và giao thức log

`js/shared/v2/jobs/service/mechanic.js` xuất `mechanicPlugin` qua G0 definePlugin, id `sua_xe`, group `service`, role `tho_sua`. Task có `kind:'service_task'`, rank/activeRank, fault, symptoms, vocabulary parts, chuỗi steps/stimuli, torque, tolerances/weights, thời hạn và giới hạn log; tất cả đóng băng sâu. Seed số dùng LCG của G6a; seed chuỗi giữ FNV-1a UTF-8 của G6a. Chủ dùng cùng nội dung Thợ cả.

Ma trận: Học việc tháo/vá/bơm/lắp/siết/chạy thử; Thợ thay bộ phận động cơ, xích hoặc phanh; Thợ cả và Chủ dùng ô tô/xe tải, ắc quy/má phanh/dây curoa. Bộ phận đúng lần đầu đạt perfect, lần hai good, lần sau miss. Thử bộ phận đã biết sai thứ tự là soft_fail, giữ nguyên bước và đòi cue thử lại; bước/operation đã hoàn thành, bộ phận lạ và lặp chẩn đoán bị từ chối. Chỉ bước cuối mới được thử máy.

Mỗi thao tác sửa xe có payload chính xác `{stepId,partId}`. Torque dùng `press` rồi `release`, lấy hiệu hai `atMs` để tính góc theo rotationDeg/rotationMs từ task. Reaction của release dùng cue bấm đã được kiểm chứng, độc lập với tâm cung. Không nhận holdMs/torque/quality do client tự khai. Đã kiểm cả cung có tâm 15°, giữ dưới 120 ms vẫn hợp lệ vì phản ứng từ cue hiển thị đủ lâu. Trạng thái máy Êm/Rung/Lạch cạch và triệu chứng đều có chữ khi phát âm thanh.

`js/shared/v2/jobs/service/market.js` xuất `marketPlugin` và bộ đọc tiến trình `marketProgress`, id `ban_hang_cho`, roles duy nhất `['bay','chao']`. Task có sáu ô, năm mức appeal, ba khách tới theo seed, 1–3 vòng mặc cả và bộ portion đã hiệu chuẩn. Học việc không có beat mặc cả; Thợ thêm mặc cả; Thợ cả/Chủ thêm độ tươi hải sản. Cân ±2%/±5%, deal thuộc 30% trên của dải và mood từ Phân vân trở lên đọc trực tiếp predicates đã chép từ G6a. Mọi beat khách đã lên lịch giữ trọng số, kể cả miss; bỏ bước/khách hoặc thiếu kết ca làm log vô hiệu.

`market_sim.js` xuất `customerMood(customer,history,{appeal,appealSegments,nowMs,freshness?})`. Kết quả đóng băng chứa id/label/index/segments/pose. Năm mức Vui/Thích/Phân vân/Ngại/Bỏ đi phụ thuộc khách theo seed, lời chào thực tế, đề nghị vượt ngưỡng, thời gian chờ, bày hàng và độ tươi. Giá không phải đầu vào tiền tệ của mô phỏng.

Payload chợ: `place:{slot,goodId,role}`; `greet|deal|weigh|wrap:{customerId,role}`; `offer:{customerId,band,role}`; `scale:{customerId,portionId,direction,role}`; `complete:{role}`. Gam được cộng/trừ từ portions của task, không nhận weightG tự khai. Offer chỉ nhận đơn vị chuẩn hóa; payload price/mood/quality/thời điểm cue bị từ chối. Duplicate wrap, vòng mặc cả thứ tư, thiếu chào khách/cân/gói, dữ liệu không hữu hạn và vai sai đều bị chặn.

Mọi event chỉ có `{atMs,reactionMs,kind,payload}`, đúng thứ tự ban đầu, tối đa 256 byte UTF-8. Cue tương tác lấy `max(cue đã lưu, thao tác trước đã xác minh + retryDelayMs)`. Hai scorer dùng checkStimulus của G6a, weighted beatQuality của G6a, rồi G0 scoreLog kiểm thời lượng/phản ứng/jitter/clamp. Ca thực sự chạy 240.700 ms; thao tác sửa xe/chợ trải trên ca, không có event bù thời gian giả.

`stall_pair` nhận `ctx:{groupTask:'stall_pair',role:'bay'|'chao'}`. Cùng seed có cùng `shared.slots/customers/duties`: bay bày/cân/gói, chao chào/đề nghị/chốt. Log chỉ nhận vai của task; vai còn lại trong replay NPC dùng script được lưu từ seed, không nhận vai giả qua payload. Solo làm cả hai nhóm thao tác. Đây là replay vai/NPC; group/session/pay với người thật vẫn là cổng G2/G6f, không phải chứng nhận bởi sân thử.

## UI, hình ảnh và ngân sách

Hai module `js/jobs4/service/{mechanic,market}.js` xuất mount có tên và alias `mount` là cùng hàm. Chúng ghép createServiceFrame, kit được tiêm, input/camera/scene/assets/SFX ports; không tạo clock/RAF riêng. Có chọn bộ phận, thứ tự thao tác, kim lực siết, giữ/thả và chạm hai lần, xoay camera, sáu ô bày kéo/chạm, slider đề nghị, thêm/bớt portion, đọc cân và gói. Bàn phím có đường thao tác tương đương. Những nút pha chưa có cue được vô hiệu hóa kèm đồng hồ ca và lời nhắc chờ cue. Pointer cancel, mất focus, visibility, cancel và dispose giải phóng giữ/kéo/listener/camera/props/asset handles; dispose gọi hai lần an toàn, cùng root không thêm CSS trùng.

CSS mới chỉ tác động root `data-service-job` của từng nghề. D5 work rectangle portrait 12/254/366/410, thanh G2 12/160/366/52, các nút R ở y700 và tabs chợ y772 được giữ; landscape work x150/y84/544/238 và tabs y330. Nút hành động ít nhất 48px, phụ ít nhất 44px, cách ít nhất 8px. Hai nút cài đặt chung được đặt vào khoảng y108 của portrait và cột trái landscape. Phản hồi chữ/hình không che dòng hướng dẫn; grayscale và reduced motion giữ thông tin thời điểm.

Sạp thép xanh dùng footprint D3 2,4 × 2,4 m từ `stall_kit_d3.ref`, không đặt thêm công trình/station. Tất cả scene meshes/actors đều đi qua scene port; sân G6a dùng box instancing, gồm người chơi, khách và đủ đạo cụ. Ngân sách sân đầy đủ ở cả T3/T2/T2M/T1/T0: sửa xe 3 calls/156 tris, chợ 3 calls/228 tris, texture/particle/point light đều 0. T0 không có overlay/rope/particle và props cùng lớp dùng instancing. Các số này là đếm scene placeholder, không phải hiệu năng/GPU hoặc ngân sách asset thật.

Lệnh chụp chuẩn đã đạt cho cả hai nghề: keyboard/touch đều replay G0 1,25; sửa xe 9 event/1.026 byte, chợ 67 event/8.139 byte; mỗi ca 240.700 ms. Ba viewport, grayscale/reduced motion, target geometry, tất cả profile ngân sách và cleanup đạt. `shots/summary.json`, `shots/actual-inputs.json` giữ log từ input thật có isTrusted; ảnh đã mở xem đối chiếu D5. Lần đầu phát hiện các nút con của panel ẩn còn bị probe tính rect 0; đã sửa trạng thái hidden và giữ nguyên bằng chứng tại `shots-attempt1/`. Helper chờ sau khi browser đóng ở lần lỗi được kết thúc có kiểm soát; đây không phải lỗi boot Chromium.

Giới hạn: kit là structural double được COMMON cho phép ở G6d; actor/xe/đạo cụ là hình khối, âm thanh là silent port, camera/pose không phải world runtime. Chưa chứng nhận G14 thật, G2 thật, boot game hay GPU thật. Không chạy diag/tour/waterbfs vì không đổi đường tải thế giới/render; các cổng đó thuộc G6f/I1/H1. Không tải ảnh, tạo art, thêm GLB/asset/dependency hoặc sửa shared owner.

## Red/green, lỗi kế thừa và kiểm phạm vi

Ba file test được viết trước production, chép duy nhất test mới lên worktree detached base. Từng file thất bại với ERR_MODULE_NOT_FOUND của module production tương ứng, exit 1 (`red_base_mechanic.log`, `red_base_market.log`, `red_base_mounts.log`, hash tại `red_tests.sha256`). Các test overlay đã được gỡ khỏi base trước chạy bộ kế thừa. Không dùng lỗi thiếu test file làm bằng chứng đỏ.

| Kiểm | Kết quả / bằng chứng |
| --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6d_*.test.mjs` | 26/26 đạt, 0 skip; gồm 21 test G6d và 5 test helper G6a được tái dùng; `targeted-final.log`, exit 0 |
| Toàn bộ `tests/v2/*.test.mjs` | Lượt cuối 509: 497 đạt, 3 lỗi kế thừa, 9 skip, 0 cancelled/TODO; base 483: 471 đạt, cùng 3 lỗi và 9 skip. `v2-final.log`, `v2-base.log`, exits 1; `test_comparison.json`: 0 kết quả cũ thiếu/đổi, 0 lỗi mới |
| `tests/life2.test.mjs tests/j12a_fish_state.test.mjs tests/act_style_b_hobby.test.mjs` | 29/29 trên cả candidate/base, 0 skip; `legacy-final.log`, `legacy-base.log`, exits 0 |
| REQUIRES / Provides | 27/27 và 7/7; mọi symbol có test hành vi; `requires-final.log`, `provides-final.log` và lượt `committed-*` |
| Brand grep toàn repo | exit 1 giống hệt base: một nhận diện thiết bị cũ ở `js/gfx/profile.js:4` và encoded literals sinh sẵn. `brand-final.log` bằng byte `brand-base.log`; `brand-comparison.json` và `changed-brand.json`: 0 hit trên file G6d |
| Auditor | Notebook base 2.316.202 byte vượt buffer mặc định execFileSync, đã tái hiện ENOBUFS trên base (`base-audit-buffer.log`). Preload evidence-only `audit_buffer.mjs` chỉ tăng maxBuffer lên 32MiB; không sửa auditor |

Ba lỗi v2 giống base theo tên và nguyên nhân: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` (portrait-controls corner-1 clipped outside stage) và hai test migration 220 public/game (snapshot cũ chưa kể năm bảng G11). Chín skip thuộc inputs/historical baseline G3a/G5a/G5b không có trong hộp, không coi là đạt. Không sửa/skip những test này.

Kiểm mới bao phủ perfect/good/sloppy = 1,25/1,0/0,8, mọi rank, torque center/±5/±15 và sát hai phía, chẩn đoán lần đầu/lần hai/sai, sai thứ tự rồi sửa được; deal 0,7/mood Phân vân–Ngại, cả năm mood, cân ±2/±5 và sát biên; giả thời gian/giá/trọng lượng, duplicate/completed step/wrap, missing chains, malformed task/config, role mismatch, bot phản ứng/jitter, purity và owner constants. Cloned design đổi ngưỡng torque/cân làm đổi grade và chữ HUD. UI logs cũng được đưa qua scorer/harness, cả bốn rank và cả hai vai NPC. Đã thêm đỏ/xanh cho các guard mới và cue UI (`guard_red.log`, `guard_green.log`, `cue_ui_red.log`, `targeted-final.log`).

## Bằng chứng UI bổ sung và cổng API

Lệnh chuẩn `node tools/qa/g6_shots.mjs --jobs mechanic,market --out /work/evidence/g6d/shots` chạy với preload evidence-only `extra_ui.mjs` để nối thêm probe vào chính browser đó trước khi helper thoát; `shots-command.exit` là 0. `extra_ui.json` đạt, không có page/console/request error. Năm ca bổ sung dùng input thật đều valid/1,25: torque lệch10° sau đổi ngưỡng perfect5→12°; toggle giữ66,7ms với tâm15°; Thợ cả cân dư4% qua172 action sau đổi perfect2→4,5%; vai bay và chao với NPC đối ứng. Native pointercancel/button blur nhả giữ; ArrowLeft đổi slider0,85→0,84; mirror đổi tọa độ nút thật; cleanup18 lần đều0 tài nguyên. `extra_actual_inputs.json.gz` giữ trace trusted, bốn ảnh active và `visual_review.md` ghi nhận xem ảnh trực tiếp.

Đã sửa ba lỗi UI tìm được: giữ nút torque dùng cue ban đầu thay vì tự bật retry cooldown sau press, chính nút giữ có listener blur, và vùng nền cân ±50g có góc lấy từ task/targetG. Red riêng ở `hold_cue_red`, `button_blur_red`, `dial_red`; green `targeted-final.log` và cả lượt shooter cuối. Không sửa helper G6a hoặc test có sẵn.

| Provides | Test hành vi |
| --- | --- |
| mechanicPlugin | `g6d_mechanic.test.mjs`: definePlugin, bốn rank, runTask/replay, quality, torque/order/invalid chains |
| marketPlugin | `g6d_market.test.mjs`: definePlugin, bốn rank, runTask/replay, deal/weigh/roles/invalid chains |
| customerMood | `g6d_market.test.mjs`: năm bước từ history/patience/appeal, boundary Phân vân–Ngại, malformed |
| mountMechanic và alias mount | `g6d_mounts.test.mjs`: alias identity, UI→replay, hold/cancel/blur/remount; shooter keyboard/touch |
| mountMarket và alias mount | `g6d_mounts.test.mjs`: alias identity, UI→replay, cả vai NPC, cue/cleanup; shooter slider/weigh/freshness |

Dòng đỏ trên dispatch base (mỗi file exit1, trước khi có production module):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base-g6d/js/shared/v2/jobs/service/mechanic.js' imported from /work/base-g6d/tests/v2/g6d_mechanic.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base-g6d/js/shared/v2/jobs/service/market.js' imported from /work/base-g6d/tests/v2/g6d_market.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base-g6d/js/jobs4/service/mechanic.js' imported from /work/base-g6d/tests/v2/g6d_mounts.test.mjs
```

Năm case G6a được chạy lặp do import structural helper có đăng ký test; vì thế 26 kết quả mục tiêu gồm21 case G6d+5 case helper, không phải26 case sản phẩm mới. `compare_tests.py` so multiset tên+status để giữ đúng lần lặp này, không chỉ so tổng số. Candidate cuối không thay đổi file executable có sẵn. Bộ server đầy đủ/boot/diag thuộc G6f; G6d chạy targeted+v2+29 legacy đúng COMMON.

## Dữ liệu đề xuất, giá đ và câu hỏi mở

G6a không có fault→symptom/order rows; `docs/G6a_REPORT.md:84` cho phép G6d bổ sung tuning có nhãn. CARDS trong module sửa xe là liên kết huấn luyện từ vocabulary/rank D5, không phải hướng dẫn sửa xe thật. Mỗi task giữ `proposal.faultOrderMapping`. Với thứ tự đúng, beat order kế thừa mức yếu hơn giữa chẩn đoán/siết; bất kỳ lần sai thứ tự cho order soft_fail. Chính sách này được ghi rõ trong task, giữ weights từ G6a và bảo đảm ba mức chất lượng chuẩn.

Các proposal khác giữ ngay trong task: cue 700 ms, retry delay 180 ms, lịch ba khách, vocabulary sáu mặt hàng chung, portions 1/100g, lượng đích 500/1.000/1.500g, thời gian tươi 300.000ms hải sản/900.000ms thường, patience và ngưỡng chấp nhận khách, công thức giảm mood. Không giá trị nào là công thức lương/XP/tiền/cap. DESIGN có thể chỉnh dữ liệu đề xuất qua ctx.design trong phạm vi schema.

`marketGoods` nguồn hiện chỉ có normalizedBand [0,1], currency:null/missingPrice; vì vậy task.money có available:false, band:null và UI ghi giá đ chưa có dữ liệu. Chỉ band tiền có source rõ mới được hiển thị, vẫn displayOnly. Đề nghị chuẩn hóa, wrap và complete không gọi ví/ledger hoặc chuyển sale price. Vùng ±50g trên mặt cân chỉ là cue D5, độ chính xác chấm bằng predicates phần trăm của task.

## Wiring cho I1 / G6f

1. Đưa hai plugin mới vào registry G6f; chỉ mount alias sau quyết định v2 và hobbyActive=false, giữ nguyên tab Activities/Board API v1/hold split. G6d không đăng ký tự động vào main/phone.
2. Gắn task đã lưu, clock tương đối từ cùng task start, runner.record/finish/cancel, input lease, real G14 kit, camera/scene/assets/SFX và tier từ host. Touch không quyết định chất lượng. UI update do host gọi; dispose phải được gọi khi bỏ ca/đổi màn.
3. G6f kiểm actual G2 total event/body limits; các log hiện nhỏ hơn local bounds và mỗi event ≤256 byte, `authorityTotalsPendingG2:true` công khai giới hạn chưa chứng minh. Giữ nguyên event order, không gắn quality/price/weight tự khai.
4. G2/G6f sở hữu nhóm cùng nghề, thiết bị/session/settlement và người thật. Dùng cùng seed/shared task và quyền vai đã công bố; không diễn giải script NPC là bằng chứng công việc của thành viên thật. Hợp đồng tiếp nhận lịch sử vai thật phải được G6f kiểm với G2 trước nối nhóm. Không dùng stall_pair cho tour_photo; G6g sở hữu nhóm khác nghề.
5. Gắn D3/D4/N1 thật theo prop references, stationPoints/Pages trong phạm vi I1, material xanh thép và ngân sách toàn scene ở H1. Khi có bảng giá chủ dự án, bổ sung tại chủ sở hữu dữ liệu G6a rồi truyền vào task, không sửa scorer để trả tiền. Venue/passive G8/G9 và dịch vụ khách thật G11 giữ riêng.

## Bàn giao

Diff cuối gồm 11 file mới trong allowlist và một append EOF `## G6d (2026-11-06)` của KNOWLEDGE.md; không có dependency, asset, shared owner, file cấu hình hoặc symlink mới. `audit-final.log` và `committed-audit.log` kiểm additions-only/EOF/brand/emoji/SVG; `diff-check-final.log` exit 0, `diff-stat-final.txt` và `diff-names-final.txt` giữ danh sách đầy đủ. Lệnh auditor nguyên bản đã chạy và gặp ENOBUFS kế thừa; lượt preload chỉ tăng buffer đạt, không tắt phép kiểm nào.

Commit triển khai `d127b90598eb92c8afb806e016687af593e54d45`; commit sửa UI/báo cáo cuối được ghi trong `final_commit.txt`. Cả hai có subject tiếng Việt và footer Co-Authored-By theo yêu cầu. `code_hashes.json` giữ hash cây cuối; `/work/evidence/g6d/self_review.md` là bước nghiệm thu cuối sau commit, mỗi điều kiện có lệnh và bằng chứng, rồi chạy lại scope/Requires/Provides trên cây đã commit. Evidence dưới 30 MiB. Không push/deploy/amend.

GO chỉ cho phạm vi G6d. Những cổng thật G2/G14/boot/assets/GPU được nêu rõ ở Wiring, không được suy ra từ fixture hoặc sân hình khối.

STATUS: GO
