# G5b — bộ xe người chơi và solver rơ-moóc

Bản lưu hộp BASE: `3249c51a5224f2bcb32deeec9d04db154040c54e`; nguồn dispatch được kiểm: `762e2c8849b6c88beb38cafecf6a2dd42cfb6fb8`. Đầu vào chỉ đọc: `/work/attach/G5b-in`; bằng chứng: `/work/evidence/g5b` (trần 40 MiB). Primer được đọc trước thao tác; SHA256SUMS và 16 REQUIRES đạt trước implementation. Không sửa phụ thuộc, không cài/tải gói, không tác tử con, không push. Báo cáo này ghi cả lỗi kế thừa và phần chưa nghiệm thu; không chứng nhận GO.

## Sản phẩm và API bàn giao

Năm biến thể có động cơ: `ba_gac`, `small_truck` (thùng kín), `small_truck_thung_bat`, `small_truck_thung_lung`, `container_tractor`; một rigid trailer riêng `skeletal_trailer_40`. Ba tải nhỏ giữ `type:'small_truck'`. Dữ liệu bus/đò giữ nguyên cho G5f; dữ liệu container chỉ cấp socket cho G3a, không có builder ISO/bus/đò. Không import/đăng ký từ boot mặc định.

| Provides | Hợp đồng thực tế và kiểm chứng |
|---|---|
| `VEHICLE_KIT_DATA` | Bảng đệ quy đóng băng: vehicles/liveries nguyên D7, 10 SHA256 nguồn (2 JSON + 8 SVG), frame, ngân sách, socket, handling, defaults. Test data kiểm số liệu và parser SVG; generator kiểm byte hai lượt. |
| `V2_VEHICLE_KINDS` | Mảng đóng băng sáu tên rigid phía trên; không phải sáu wire kind. |
| `buildVehicleGeometry(kind,{profile,tier=0,jobColour=0,rider=false})` | Trả đúng một BufferGeometry sở hữu riêng, không group vật liệu; profile bắt buộc `T3/T2/T2M/T1/T0/far`. Sai kind/profile/tier bị từ chối. `userData` chứa bounds, tris/budget và socket D7 đóng băng. Caller dispose geometry; kitMaterial dùng chung. |
| `installTransportVehicles({registerVehicleTemplate,spawn,profile})` | Chỉ gọi sau opt-in của I1. Đăng ký ba template canonical, `feel:'car'` trở thành state object qua engine. Trả control port đóng băng `spawn`, `setLoaded`, `attachTrailer`, `detachTrailer`, `observe`, `dispose`. Không mở rộng return keys của createVehicles. |
| `applyLivery(v,code)` | v có InstancedMesh; uint16 D7, trả frozen `{ok,code,colourway,pattern,emblem,nameplate}` hoặc `{ok:false,code}`. Đổi instanceColor a, giữ vertex b/trim/đèn; 0 khôi phục màu ban đầu. Từ chối bit dự trữ 10–15 và colourway sai. Pattern/emblem/nameplate chỉ được giải mã thành metadata; chưa có renderer canvas/pattern đầy đủ. |
| `registerVehicleTemplate(type,tpl)` | Trả boolean; từ chối khóa base/trùng/rỗng, maker sai; lưu template để spawn qua API được inject. Test đăng ký và gọi hook thật. |
| `wireKindOf(t)` | `V2_WIRE_KIND[t] || t`, ánh xạ đúng ba kind; giá trị/wire legacy không đổi. |
| `stepTractorTrailer(state,control,dtSeconds)` | Pure, free-space; state `{tractor,trailer}`, control `{speed,turn=0,yawRate?}`; yawRate tường minh là đạo hàm heading rad/s, turn theo quy ước phím hiện tại (+phải). |
| `stepTrailer(trailer,{tractorStart,tractorEnd,speed},dtSeconds)` | Pure, nhận đoạn tractor đã quan sát; dùng mỗi frame từ v2after. Không có bản solver riêng tại cảng. |
| `predictTrailerPath(state,control,{stepS=1/30})` | Pure; trả frozen ribbon rear-left/right đúng 2 giây (mặc định 61 sample, tối đa 241), không hứa quãng đường 12 m. |
| `trailerPoseError(pose,bay)` | Pure; hai pose tại kingpin, bay width mặc định 3,2 m. Trả offset/lateral/longitudinal/angle/clearance và kiểm toàn footprint 12,5 m nằm giữa hai cạnh ô. |

Generator: `node tools/v2/gen_g5_vehicles.mjs --input /work/attach/G5b-in --out-root /work/repo [--check]`. Sinh từ D7 trực tiếp, không phụ thuộc G5a. Có GENERATED header, hash nguồn, XML parser từ chối XML lỗi/nội dung ngoài, kiểm 8 sheet side/top/front. Không chép SVG hoặc bốn ảnh tham chiếu nội bộ thành texture/asset repo.

## Khung tọa độ và xử lý trailer

Mét, +Z mũi, +Y lên, +X trái; heading 0 hướng world +Z. Quay local → world: `x'=x cos(h)+z sin(h)`, `z'=-x sin(h)+z cos(h)`. Tractor origin dưới tâm footprint; trailer origin trên mặt đất dưới kingpin. Hitch tractor `[0,1.20,-1.50]`, kingpin cách đầu 0,90 m, tâm cụm trục cách kingpin 9,51 m, twistlock y=1,39 m. Solver không tích phân độ cao địa hình; adapter dựng rigid trailer với yaw world, triệt pitch/roll của tractor tại móc.

`theta=wrap(tractor.heading-trailer.heading)`; yaw trailer `v/9.51*sin(theta)` có dấu lùi. Midpoint với bước con ≤1/120 s, dt hữu hạn không âm và giới hạn 0,25 s; dt=0 giữ pose, input quá lớn/nonfinite trả lỗi có mã. Điều khiển 75°, guard 85° chấp nhận phần đoạn chuyển động an toàn bằng bisection rồi dừng tractor; không snap góc/teleport về pose mục tiêu. Hướng hồi phục vẫn được phép, kể cả lúc steering cùng dấu nhưng vận tốc tiến làm giảm theta. G3f/G5d phải dùng chính API này và tôn trọng `fraction`, `guard`, `controlLimited`.

`v2after` lấy quãng đường thực sau collision chia cho dt thực để suy tốc độ, rồi mới cho solver giới hạn thời gian tích phân. Review cuối sửa trường hợp frame dài từng chia quãng đường cho dt đã kẹp (làm phóng đại tốc độ); test0,5s kiểm yaw từ công thức D7 và đoạn chuyển động được chấp nhận ≤0,25s. Hook step solver, cập nhật child trailer và ribbon khi lùi. `v2onBump` nhận tốc độ tuyệt đối trước damping 0,4. `observe(v,{onBump,onAfter})` là cổng quan sát, không tự phát telemetry hay cấp tiền. I1/G5d/G5e phải nối nhịp quan sát thật theo COMMON; không có reactionMs/jitter bịa. Host gọi `vehicles.remove(v)` để bỏ xe khỏi danh sách engine; `kit.dispose(v)` chỉ thu hồi phần hiển thị/observer do kit sở hữu. Geometry dispose giải phóng cả buffer instance của chính mesh đó; không dispose vật liệu kit dùng chung.

## Những sửa đổi dùng chung

`js/vehicles.js` đúng **10 dòng thêm + 4 dòng xóa = 14 dòng implementation**; năm hunk thực tế (hunk cuối update chứa cả spawn lookup):

| Hunk | Thay đổi | Thêm/xóa |
|---|---|---:|
| Sau TEMPLATES | V2_TEMPLATES Map + export registerVehicleTemplate | 5/0 |
| Nhánh yaw | `|| v.v2kind` dùng yawRate của feel | 1/1 |
| Collision | gọi optional bump trước `v.vel *= 0.4` | 1/1 |
| Cuối update + spawn lookup | `v.v2after?.(v,step)` và `TEMPLATES[type] || V2_TEMPLATES.get(type)` | 2/1 |
| Feel lúc spawn | `createFeel(t.feel || feelTypeOf(type))` | 1/1 |

Không đổi initial-spawn definitions hoặc keys trả về. Template mang hooks/v2kind/feel qua spread có sẵn. `js/shared/constants.js` chỉ nối SPEED ba gác/tải nhỏ/đầu kéo = 11,1/13,89/13,89 m/s, ACCEL = 1,4/1,6/0,9 m/s² và V2_WIRE_KIND/wireKindOf sau VMODE_KIND. `js/net/net.js` chỉ thêm import wireKindOf và thay car check trong CARGO; bike check và curMode giữ nguyên. MODE_VMAX/SEATS/VMODE_KIND/protocol/validator/slack không sửa.

Wire: ba gác → motorbike/vmode4; tải nhỏ/đầu kéo → car/vmode12. D7 tải nhỏ 60 km/h và đầu kéo 55 km/h bị lớp car 50 km/h chặn, ghi để owner review. Remote hiện dùng mesh class cũ; I1/G9 phải có kind protocol trước khi tuyên bố mesh parity. loadedSpeedMul lấy đúng D7: 0,8/0,85/0,8.

## Bằng chứng đỏ và kiểm thử tập trung

COMMON baseline đã chạy serial trên `/work/base` trước implementation; sau đó chỉ copy năm test mới, giữ nguyên product BASE. `base_fail_initial.txt` giữ witness đầu; `base_fail.txt` giữ lần đối chiếu test cuối, hai exit đều 1. Không có lỗi thiếu filename test:

- `Cannot find module '/work/base/js/v2/vehicle_kit_data.js'` và `vehicle_kit.js` (data/geometry).
- `js/vehicles.js ... does not provide an export named 'registerVehicleTemplate'`; registration còn có assertion `'undefined'` khác `'function'` (integration/trailer).
- `js/shared/constants.js ... does not provide an export named 'wireKindOf'` (server speed).

Đây là regression thiếu sản phẩm/API/khóa mới. Speed probe attach chỉ chứng minh validator cũ; không dùng nó để tuyên bố validator base hỏng hoặc hook đã hoạt động.

Tên regression đại diện của từng test file mới: data — `G5b data: frozen D7 source fields, transit rows and SVG parser content match source provenance`; geometry — `G5b geometry: every D7 rigid/profile has one owned geometry, real bounds, wheel contacts and lamp layers`; integration — `G5b registration: refuses base/duplicate kinds and preserves the injected template state and hooks`; trailer — `G5b trailer: D7 signed yaw, kingpin frame, wrap, no mutation, bounded dt and recovering guard`; server — `G5b real speed authority ba_gac 1x wire 4`. `test_copy_identity.json` xác nhận cả năm file test cuối giống byte giữa BASE và candidate; `base_new_keys_red.txt` còn ghi assertion thiếu chính `SPEED.ba_gac` trên BASE.

| Lệnh/nhóm | Kết quả | Bằng chứng |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5b_*.test.mjs` | 30/30, 0 skip/TODO | focused_final.txt/exit |
| `cd server && node --test --test-concurrency=1 test/g5_vehicle_speed.test.js` | 9/9 | speed_focus.txt/exit, speed_authority.json |
| REQUIRES / Provides checker | 16/16 và 11/11 | contracts_requires_final.txt, contracts_provides_final.txt |
| Generator `--check`, hai lượt | byte không đổi | generator_check_final_1.txt, generator_check_final_2.txt |
| Actual BASE/current flag off | deep-equal 5 xe × 5 snapshot, geometry attrs, template/callback, transforms, 25 ride events; optional hooks undefined | flag_off.json, g5b_integration.test.mjs |

B3 dùng Validator/MoveCheck/vehicleAllowed thật, state encoding thật vmode4/12; cả client/server timestamp tăng 100 ms mỗi sample. 600 sample ở 1× và 1,15× được nhận; 1,5× kéo dài bị MV.SPEED. Chỉ speed isolation dùng SKIP_SURFACE; không sửa validator/slack. Kiểm drift legacy nằm trong full suite.

B1 đo đủ 36 rigid/profile, bánh dưới y=0 ±0,01, bounds ±3%, metadata socket/twistlock, lamp layers HEAD/CORE/LENS và TAIL/CORE/LENS, AMBER fallback, day/PARKED gate từ E15 và không aPaint2. Livery thử 8×4×8 tổ hợp bit, khôi phục code0, fixed vertices không đổi, sibling không bị disposal ảnh hưởng. Person/riderJoints chỉ actor tùy chọn T3/T2 đúng tỉ lệ; không ép người vào chiều cao thân ba gác 1,24 m.

| Rigid | T3/T2 | T2M | T1/T0 | far |
|---|---:|---:|---:|---:|
| ba_gac | 648/1300 | 600/900 | 420/600 | 62/120 |
| small_truck | 776/2400 | 712/1600 | 464/1000 | 72/180 |
| thung_bat | 800/2400 | 736/1600 | 500/1000 | 72/180 |
| thung_lung | 788/2400 | 724/1600 | 488/1000 | 72/180 |
| container_tractor | 916/2500 | 820/1700 | 548/1100 | 76/200 |
| skeletal_trailer_40 | 948/1100 | 660/750 | 396/450 | 56/60 |

Số trong bảng là triangles/budget. Kiểm bổ sung288 tổ hợp sáu kind × sáu profile × bốn tier × rider on/off cũng đạt budget; geometry_option_matrix.json giữ số thô. Probe guard qua engine thật ở hooked_guard_probe.txt xác nhận chạm85° dừng, giữ S không dịch thêm, W hồi phục về47,707°; trace nén đi kèm. Trailer T2M bỏ mâm, far dùng silhouette để giữ budget60. D7 block-out gương vượt envelope khai báo: tải W2,15/1,95 m, đầu kéo W2,89/2,50 m, ba gác H1,29/1,24 m. Chỉ ép một trục về envelope nominal khi extent vượt dung sai3% D7; giữ các phần đèn nhô còn trong dung sai để core/lens không đồng phẳng. Socket/data nguồn giữ nguyên. Test tách mặt core/lens đã RED ở ba_gac/T3 trước sửa và GREEN cả36tổ hợp sau sửa (lamp_layer_red.txt/lamp_layer_green.txt). `d7_block_audit.json` và `geometry.json` ghi số thô.

B2 bot qua `createVehicles.update → v2after → shared solver`, không ghi pose/velocity sau spawn/attach: 18/18 (seed243/992/4107 ×20/30/60fps ×PC/touch), tối đa 2 lần thử trong giới hạn3. Offset cuối lớn nhất 0,147498 m, góc lỗi lớn nhất 0,080151°, theta lớn nhất25,613333°. Điều khiển PC là W/S/A/D nhị phân với pulse-density steering; touch qua mapping joystick thật. `bot/*.json.gz` có từng control/trajectory/residual; `bot_summary.json` tổng hợp. Controller đầu thất bại giữ tại `bot_failed_first/`; sửa controller, không đổi số D7.

## Browser, diag và brand: các gate chưa hoàn tất

Chỉ **một Chromium156**, stock `/opt/box/game-shot.mjs` mở, CDP dùng lại session cho sân kiểm; SwiftShader/tier1, không dùng FPS/thời gian CPU làm bằng chứng hiệu năng. Stock helper vào game thành công, exit0, 0 pageerror/console error/JS-GLB lỗi cuối. World diag[] và traffic74 xe/10 walker, các lỗi kiểm traffic đều0; `shots/world/summary.json`, `shots/world_live_diag.json`.

Lệnh bắt buộc `node tools/qa/g5b_shots.mjs --out /work/evidence/g5b/shots` đã chạy. Lượt runner đầu exit1 do 404 favicon trên sân kiểm (helper world vẫn PASS). Ảnh đầu cho thấy màu CSS bị Kit hiểu sai; sửa đổi màu hex và favicon, chụp lại **trong cùng Chromium**: đủ36 ảnh (năm biến thể + trailer ×T3/T2M/T1 ×ngày/đêm), 0 page/console/shader/request lỗi; thêm front/rear/PARKED và PC/touch reverse, ribbon2s/61sample. `shots/recapture_summary.json` PASS; giữ nguyên summary/ảnh lần lỗi trong `shots/first_colour_failure/`, không đổi lịch sử thành xanh.

Sau khi Chromium đóng, rà source phát hiện loft giữ màu trắng có sẵn nên bạt chưa nhận màu D7; đã xóa color mặc định để Kit bake màu đúng. Đồng thời sửa render hitch triệt pitch/roll, giải phóng buffer instance qua geometry disposal, phép suy tốc độ từ dt thực ở frame dài và envelope clipping làm đồng phẳng core/lens. Test Node cuối đã kiểm màu bạt thật, world transform của hitch, instance dispose/sibling, dt dài và khoảng tách mặt E15 core/lens. **Ảnh không chứng minh các sửa đổi sau session này**; không mở Chromium thứ hai. B5 còn FAIL cho candidate cuối; host cần chạy lại chính shooter và xem ảnh. Không dùng ảnh trước sửa như nghiệm thu màu cuối.

Stock `tools/diag.mjs` gọi openGame vô điều kiện; helper không export reuse hook. Live subset cùng session đạt nhưng không được gọi là stock-diag PASS. `check_herokit.mjs` thất bại y hệt BASE vì thiếu `audit/herokit_keep_v1.json` cả filesystem lẫn Git HEAD. Không tái tạo input/phá pin; stock diag/GPU thật vẫn là host gate. `node tools/waterbfs.mjs` exit0, tới đủ5 điểm; waterbfs.txt + water_debug.png.

`node tools/ci_brand_grep.mjs` nguyên bản exit1: **một phát hiện mới**, BASE0/candidate1, stale0. Chính xác `js/v2/vehicle_kit_data.js` trong D7 tier prose: `chrome grab rail`; scanner nhận chữ `grab`. Đây là danh từ kỹ thuật trong dữ liệu nguồn, không phải nhãn hiệu trên xe, nhưng gate chưa sạch. Không sửa bộ quét/allowlist, không mã hóa che từ hoặc đổi raw D7 để giả PASS. `brand_base.json`, `brand_final.json`, `brand_comparison.json` lưu đầy đủ. B6 chưa đạt gate brand.

## Full suites và phạm vi

Baseline client: 2824 tests,2694 pass,4 fail,118 skip,8 TODO. Bốn lỗi: `E10 every pinned Git, host or box input declares its environment contract`; `E15 allowed shader statements are pinned; interfaces and texture reads equal base` (vendor dispersion/retroreflectivity); `migration 220: public...` và `migration 220: game...` (231 khác220). Baseline server:1466 tests,1449 pass,1 fail,16 skip; `/probe answers PING, closes on anything else, enforces the per-socket limits` tại ops_netprobe.test.js:62. `baseline_findings.json` giữ assertion thật.

Full client **cuối**, sau assertion tier3 thực tế, hook dt thực và sửa lớp đèn:2854 tests,2727 pass,4 fail,115 skip,8 TODO, exit1. Full server cuối:1475 tests,1458 pass,1 lỗi /probe kế thừa,16 skip, exit1. `suite_comparison.json` và `suite_comparison.txt` đối chiếu từng tên cả hai suite: thêm30 client +9 server đều đạt, không mất test, không có lỗi mới; lệnh so sánh exit0. `client_comparison.json` là bản client của cùng kết quả cuối. Các log supplementary bị ngắt được giữ với tên `client_interrupted_*` và không phải kết quả nghiệm thu.

Ba tên chuyển skip→pass do asset lite có sẵn ở candidate nhưng BASE không sao chép assets: `N1 lite male/female hold and release after clip update`, hai test `H7/H6` male/female fishing hold; đây là khác biệt môi trường đầu vào, không phải regression G5b. `legacy_vehicle_checks.json` chỉ rõ54 tên vehicle/lamp/feel/drift client (chỉ pin E15 kế thừa trượt) và năm tên server constants drift đều đạt. Không coi skip/TODO/môi trường thiếu là PASS. `final_stage_commands.json` ghi các lệnh cuối và exit code; product hash cuối ở `candidate_product_hashes.json`. Diff-check exit0; `allowlist_audit.json` PASS:16 tệp hợp lệ,0 đường cấm/symlink, KNOWLEDGE append-only; `diff_stat.txt`/`diff_name_status.txt` đối chiếu BASE. Checkpoint `96a35d4` lúc20:42 UTC (~102phút) đã commit trước mốc130phút; các sửa review được commit riêng, không sửa lịch sử.

## Defaults, chủ sở hữu và giới hạn

`defaults_and_provenance.json` ghi toàn bộ generated defaults, mặc định API/safety, số D7 bắt buộc, test/QA defaults và nguồn của từng nhóm. Số vật lý D7 không tune: Lt9,51, kingpin0,90, hitch[0,1.2,-1.5], trailerW2,48/L12,50, control75/guard85, twistlock1,39, loaded multipliers. Mặc định kỹ thuật: dtcap0,25/substep1/120, inputspeed≤100m/s/yaw≤4rad/s, predictionstep1/30; reverse3m/s và FEEL car lấy legacy, không dùng touch để suy profile. Body/jobColour0/tier0/riderfalse, spawnheading0, attach dùng heading tractor, bay3,2m. Các số roughness/màu reflector/lens/tier, số cạnh bánh và kích thước strip nằm trong DATA.defaults.geometry, provenance D7/E15FU hoặc lựa chọn procedural G5b. Các trường liveryBand/Diagonal/gasket/sideLampOffset/farWheelRadius hiện không có consumer, được ghi rõ inactive trong bằng chứng, không quảng cáo là tính năng đã hoạt động.

I1 nối installer opt-in, spawn/lifecycle/loaded state/observer và điều khiển thật; G3f/G5d dùng solver chung, G3a cấp ISO, G5f dựng bus/đò. G9 giữ fuel/condition/tier/remote protocol và canvas tên đội. Chưa có filtered name/canvas port trong API này: pattern/emblem/nameplate chỉ round-trip metadata; chỉ màu body a và job accent b được render. Chưa chứng nhận đủ bộ pattern/emblem/tier cue D7 ở25m/390px hay hai client. FEEL car2,6m/steer0,41 được yêu cầu cho ba kind mới; D7 wheelbase/turnRadius vẫn trong template/data, không tuyên bố các con số đó đã thay FEEL legacy. Fuel ba gác dùng motorbike1000đ/km; đầu kéo cảng không thu người chơi theo owner05/11, nhưng G5b không viết overlay/ledger.

STATUS: PARTIAL: brand gate mới từ nguyên văn D7; candidate cuối thiếu ảnh sau sửa loft/hitch/disposal/dt và tách lớp đèn; stock diag/GPU và renderer pattern/emblem/nameplate/full tier cues chưa hoàn tất. Focused39/39 và bot18/18 đạt; full suites không có lỗi mới theo tên.
