# XB5b9FUFU — cổng alias của dây

Cả năm tư thế CPU đạt đồng thời alias ≤0,5 và coverage ≥1. Named contract 8/8, street/GLSL/XB5b1 43 pass / 0 fail. Giữ nguyên mọi record sinh dây, ID/pose/RNG, runner tracked, nhánh legacy, SESSION_LIMITS và cull. Sửa hình vẽ coil/tangle, màu far và bộ lọc trong hai tệp runtime; không cài gói, sửa assets, dùng tác tử con hoặc push.

Primer, CLAUDE và KNOWLEDGE đã được đọc; điều kiện tiên quyết xác minh bằng nội dung material có uniform/fringe và test CPU có trong file. Snapshot hộp không cung cấp ancestry; không dựa vào lịch sử Git để xác nhận điều kiện tiên quyết. Bằng chứng và các lần thử trượt được giữ trong `/work/evidence/xb5b9fufu/`.

Nền được đo **trước khi sửa runtime**, bằng runner evidence-local `run_wire_metric.mjs`, SHA `ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8`. Runner phục hồi từ `tools/qa/gfx/street_shots.mjs`, không phải file runner lịch sử. Camera `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`, props legacy `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a` và `measureWireAlias` `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf` đều khớp đúng SHA lịch sử. Các tệp tracked `street_shots.mjs`, `wire_alias.mjs` và `js/props.js` không đổi; camera và props legacy phục hồi là các tệp evidence-local. Cả legacy, snapshot được giao và candidate cuối dùng cùng runner32 không sửa. Source preimages nằm trong `sources/dispatch/`; source candidate bất biến khi đo nằm trong `sources/final/`.

| Mã / nguồn số đo | C2 T3 alias ratio | C2 T1 alias ratio |
|---|---:|---:|
| XB5b9 trước FU — số lịch sử từ báo cáo cũ | 1.109540 | 0.796597 |
| XB5b9FU — số lịch sử | 1.256466 | 1.089252 |
| Snapshot FU được giao — đo mới trước sửa | 1.185552 | 1.113962 |

Nền mới raw C2: T3 alias 267.608400351, coverage 31,650; T1 alias 245.311346085, coverage 28,032. Legacy denominator mới nằm ở bảng dưới. FU lịch sử và FU đo mới khác nhau; chưa thể quy riêng chênh lệch cho runner, world/boot hay fringe. **Không có byte nguồn XB5b9 trước FU trong inputs**, nên chưa thể tách chính xác mức tăng do fringe với trôi runner bằng phép đo pre-FU cùng runner. Không dựng mã theo phỏng đoán rồi gọi đó là baseline; số lịch sử ở trên không được gọi là số đo mới. Đây là phần yêu cầu 2 còn thiếu. Test C2 kiểm candidate không vượt nền snapshot mới +0,1; cả hai hàng phải dùng cùng camera và 32 mẫu.

Phép đo cuối dùng quality lite và asset mapping của runner phục hồi (full→lite, N1 n2s fallback đã ghi trong summary), giống nhau cho mọi arm. Chromium 156.0.8078.73 SwiftShader, một browser với các context nối tiếp; DPR1, 32 fixed-state spatial samples, pan danh nghĩa10s, mask union with/without >2/255, không MSAA/post. Năm pose chính640×360, extra PC1280×720. Camera/world/projection/inverse matrices khớp tuyệt đối giữa candidate và legacy, trước/sau không đổi. Mọi context cuối phải valid, không pageerror/console error/request JS–GLB lỗi hay asset cuối lỗi. Raw alias, with/background variance, coverage, matrices và source pins nằm trong `legacy/`, `dispatch/`, `candidate/` summaries; fixture `metric.json.gz` chỉ lấy phép đo32 cuối, không lấy thăm dò8.

| Profile / pose | Legacy alias / coverage | Candidate alias / coverage | Alias ratio ≤0,5 | Coverage ratio ≥1 | Gate |
|---|---:|---:|---:|---:|---|
| T3 c2_walk | 225.724714 / 22,749 | 89.690826 / 33,562 | 0.397346 | 1.475318 | PASS |
| T3 tangle_1 | 275.515599 / 36,775 | 14.699197 / 36,936 | 0.053352 | 1.004378 | PASS |
| T3 tangle_2 | 150.489454 / 26,905 | 25.194273 / 40,138 | 0.167416 | 1.491842 | PASS |
| T3 tangle_3 | 286.712534 / 44,057 | 37.308579 / 58,607 | 0.130125 | 1.330254 | PASS |
| T1 c2_walk | 220.215194 / 20,387 | 39.307556 / 24,180 | 0.178496 | 1.186050 | PASS |
| T3 c2_walk PC | 651.213139 / 83,523 | 268.666873 / 118,096 | 0.412564 | 1.413934 | PASS coverage |

Tangle_1 chỉ dư161 pixel coverage (0,438%); kết quả đạt nhưng biên nhỏ, cần giữ lại khi kiểm GPU/host. PC chỉ yêu cầu coverage như contract kế thừa; vẫn báo alias thô để người nhận thấy đầy đủ. Không đổi threshold, legacy denominator, camera, số mẫu hoặc mask để đạt. `tune8/` và `strong8/` là thăm dò riêng8 mẫu trên cùng toàn bộ đường pan; không dùng các kết quả đó để chốt nghiệm thu. Gaussian-only và fade muộn6–20m trượt C2 đã được giữ trong evidence. Lần CPU32 đầu trên mesh đã sửa (`attempt_close40/`, source trong `sources/attempt_close40/`) đạt C2 alias0,311404/coverage1,318168 nhưng tangle_1 trượt coverage0,871652 (alias0,083298). Vì vậy tăng hỗ trợ/sigma riêng T3 rồi đo lại đủ32, không sử dụng kết quả thưa trên mesh gốc để đóng coverage. Lần CPU32 kế tiếp (`attempt_soft30/`, sigma3/fringe6,5) đạt C2 alias0,438869/coverage1,401160 nhưng tangle_1 vẫn thiếu coverage0,967831 (alias0,063627); không nới ngưỡng, tăng hỗ trợ T3 rồi đo lại. Các thử `wide8/`/`soft8/` chỉ chọn tham số trên đúng mesh đã sửa.

Bộ lọc: `width=max(diameter,pixelWorld*minWidth)`, `ribbonWidth=width+2*pixelWorld*fringe`. Các giá trị là drawing-buffer pixels, cập nhật bằng uniform trên cùng một shared ShaderMaterial.

| Profile | Near min px | Far min px | Fringe mỗi bên px | Sigma px |
|---|---:|---:|---:|---:|
| T3 | 1.5 | 3 | 8.5 | 4 |
| T2 | 1.5 | 3 | 2.25 | 1.1 |
| T2M | 1.5 | 3 | 1.75 | 1 |
| T1 | 1.5 | 3 | 1 | 0.85 |
| T0 | 1.5 | 3 | 0.75 | 0.85 |

Gaussian `exp(-0.5*(edge/max(halfWidth,sigma))²)` nhân cửa sổ smoothstep ở0,5px ngoài cùng, về zero tại mép ribbon. Coverage clamp floor0,85 vẫn giữ; lõi giữa1,5px đạt alpha≥0,55 **trước distance fade**. Công thức fade cuối: `mix(1.0,.4,smoothstep(1.5,4.0,vDist))`; giảm tương phản cả strand theo khoảng cách, giữ toàn bộ alpha ở vùng gần trước điểm bắt đầu. Đây là thay đổi alpha có chủ ý, được kiểm bằng biểu thức shader thật, không phải spike chỉ ở tâm. Giữ projected tangents, screen-linear edge interpolation, blending/depthWrite và không có wire shadow, material/texture/canvas mới.

Ước lượng fill T1 tại C2/640×360: tổng diện tích tam giác ribbon sau clipping viewport/near plane 118,461.53 → 45,277.73 px², tỷ lệ 0.382215 (61.78% ít hơn). Tính từng tam giác thật với các camera matrices cuối, kể cả overlap, trước depth test/alpha/discard; đây là footprint ước lượng, không phải thời gian GPU. Với mọi đường kính, `max(physicalPx,minWidth)+2*fringe` T0/T1 không vượt công thức nền `max(physicalPx,1.8|5)+9`. Tam giác và batch count không tăng; uniform support của tier yếu hẹp hơn nền. Log/phương pháp ở `fill_area.mjs`, `fill_area_t1.json`. **chưa đo GPU thật**; XB5b cần đo fill-cost T1 trên GPU, gồm cả chi phí shader Gaussian và overlap thực.

Màu far trở về tông legacy `#1d1d1f`, bỏ linear×0,25; near giữ palette authored. Min far5→3px và near1,8→1,5px. Coil/tangle trước vẽ cùng ellipse2–3 vòng gần trùng và gần khép kín. Render mới là một dây võng hở `y=lerp(yA,yB,t)-sag*4*t*(1-t)`, sag0,15–0,9m, hai đầu tại hai insulator contacts thực khác nhau theo yaw/world transform. Không vẽ lặp ellipse. 329 cột có cả coil và tangle: render một đường hở; record dư tạo tam giác suy biến diện tích raster0, giữ đủ ID và submitted triangle count. Kiểm kê thấy1017 đường hở/329 record dư ở mỗi tier mạnh,726 đường hở/0 record dư ở mỗi tier yếu; không có hai cung cùng khép vòng. Kiểm hồi quy riêng trượt trước sửa này và đạt sau (`logs/duplicate_lead_red.log`, `logs/duplicate_lead_green.log`). Records/pts sinh dây vẫn nguyên; renderer giữ số đoạn/tam giác. Cell submission dùng bounds Float32 của records authored để không đổi lựa chọn cell; boundingBox thật của mesh bao render points và authored points; boundingSphere tính lại từ geometry render, không co geometry bounds để đạt budget. Full-world `attachment_audit.json` kiểm đủ1346 records,1017 đường hở và329 record dư: hai đầu mọi đường nhìn thấy đều tại hai sứ thực khác nhau, đường đơn điệu và không quay lại. Kiểm đầu mút/đơn điệu/immutable plan fail trên mesh nền bằng AssertionError đầu mút thật và pass trên mesh mới (`logs/coil_red.log`, test semantic cuối).

Kiểm kê mới `world_render_audit.json`: toàn bộ items/colliders và browser T3 wires trước/sau deep-equal; oldWireChanges=[] và missingOldIds=[]. Năm profile replay từ full-state thực, hash stream canonical và toàn bộ95 cell count/Float32 bounds/costs phải khớp inventory kế thừa; material-only không đổi các quyết định cull. `fullInventorySha256` được giữ và gắn nhãn là sweep lịch sử; `renderAudit` là chứng cứ đối chiếu mới, không gọi số sweep lịch sử là đo mới. T0 vẫn461 góc vượt/max42.068, T1 vẫn3/max59.080, không có góc vượt mới; suy ra từ cùng toàn bộ batch/bounds/items/costs/cull, không nới trần hoặc chỉ chọn camera tốt.

| Profile | Dây | SHA-256 stream canonical giữ nguyên |
|---|---:|---|
| T3 | 31,987 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` |
| T2 | 29,735 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` |
| T2M | 23,601 | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` |
| T1 | 17,207 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` |
| T0 | 13,912 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` |

Hash JSON wire thô trong browser khác canonical Node chỉ ở456 tọa độ resample, sai khác tối đa1,1368683772161603e-13m; metadata nguyên vẹn (`representation_audit.json`). `world_render_audit.json` ghi cả hai và so đúng cùng representation trước/sau. Không thay pin lịch sử để che chênh lệch representation. Item hash `69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7`, collider hash `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`. SHA runtime cuối:

- `js/gfx/street/wires.js`: `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453`.
- `js/gfx/street/wire_material.js`: `85e023c8ebac142873a7932d55792ecf0cc6a94b9d98290783b4792fc5c4ebda`.
- `js/gfx/street/meshes.js`: `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b`.

Ảnh CPU đã chụp **đúng**1280×720 PC/T3 và390×844 phone/T1 lúc10:00 và21:00, cùng C2 source camera. `visual_candidate/` và `visual_legacy/` có bốn PNG mỗi arm, `summary.json` lưu tier/SwiftShader/errors/source pins. Runner visual riêng chỉ thêm refresh shadow khi đổi giờ; runner metric32 vẫn nguyên SHA. Đã xem ảnh thực để đối chiếu độ rộng, màu và điểm gắn; đây là bằng chứng mỹ thuật CPU, không phải perf hay GPU approval. Ảnh PC/T3 vẫn có dải dây mờ/rộng hơn legacy: tăng Gaussian để đủ coverage tạo đánh đổi nhìn thấy được, nên không nhận đã đạt trọn yêu cầu dây mảnh theo legacy dù cổng CPU đạt. Phần mỹ thuật T3 này còn mở, cần bộ lọc giữ độ mảnh mà vẫn đạt coverage; không gọi giảm min width là đã giảm toàn bộ bề rộng nhìn thấy. Smoke đầu `/opt/box/game-shot.mjs` vào game,0 lỗi JS/GLB/request và ảnh không trống (`/work/evidence/shots/xb5b9fufu-start/`).

| Khung / giờ | Candidate CPU | Legacy CPU |
|---|---|---|
| PC T3 1280×720 10:00 | [PNG](/work/evidence/xb5b9fufu/visual_candidate/candidate_t3_c2_walk_1280x720_10.png) | [PNG](/work/evidence/xb5b9fufu/visual_legacy/legacy_t3_c2_walk_1280x720_10.png) |
| PC T3 1280×720 21:00 | [PNG](/work/evidence/xb5b9fufu/visual_candidate/candidate_t3_c2_walk_1280x720_21.png) | [PNG](/work/evidence/xb5b9fufu/visual_legacy/legacy_t3_c2_walk_1280x720_21.png) |
| Phone T1 390×844 10:00 | [PNG](/work/evidence/xb5b9fufu/visual_candidate/candidate_t1_c2_walk_390x844_10.png) | [PNG](/work/evidence/xb5b9fufu/visual_legacy/legacy_t1_c2_walk_390x844_10.png) |
| Phone T1 390×844 21:00 | [PNG](/work/evidence/xb5b9fufu/visual_candidate/candidate_t1_c2_walk_390x844_21.png) | [PNG](/work/evidence/xb5b9fufu/visual_legacy/legacy_t1_c2_walk_390x844_21.png) |

Manifest `visual_manifest.json` ghim SHA/dimensions/camera của đủ tám ảnh; `visual_review.json` ghi ảnh đã xem và đánh giá T3 còn mờ/rộng.

Biển trắng “Quốc…” có ngay trong ảnh **legacy đo mới** `legacy/legacy_t3_c2_walk_640x360_12.png`; không do sửa material/mesh sinh ra. Tracked props/sign code không đổi. Theo yêu cầu, giữ nguyên biển; khác biệt cung bằng chứng trước đó không chứng minh một thay đổi sinh biển.

| Kiểm tra | Kết quả | Evidence log |
|---|---|---|
| Named XB5b9 contract, đủ tám test | 8 pass / 0 fail / 0 skip / 0 TODO | `logs/named_final.log` |
| Street/GLSL/XB5b1 | 43 pass / 0 fail / 0 skip | `logs/street_final.log` |
| i1d_swap chạy riêng một mình | 12 pass / 0 fail / 0 skip | `logs/i1d_swap_alone.log` |
| Selector nền trước sửa | `TEST_SELECT pass=1022 fail=55 files=133 ms=1870639 skip=17` | `logs/test_select_base.log` |
| Selector cuối | `TEST_SELECT pass=1048 fail=52 files=135 ms=524574 skip=17` | `logs/test_select_final.log` |

Lệnh: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs`; `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_street_*.test.mjs tests/gfx_r186_glsl.test.mjs tests/gfx_xb5b1_contract.test.mjs`; `node --test tests/v2/i1d_swap.test.mjs` chạy riêng; `node /work/attach/primer/test_select.mjs --base 6f856d7fe10a249b42ae7e50d9819d78076f6abe --run --concurrency 2`. Selector cuối chạy hai file song song trong mỗi nhóm, các file serialOnly vẫn1; nền dùng concurrency mặc định. Không dùng thời gian test để kết luận perf; so tên lỗi và chạy riêng lỗi mới nếu có. Không chạy full-suite. i1d_swap không tái hiện lỗi file-level CI_FLAKY khi chạy riêng, không sửa mã/test v2. Tệp và tên test fail mới so nền đều `[]` (`test_select_comparison.json`). Bốn tệp fail cuối đã trượt trong nền: `e10_hermetic_census`, `gfx_xb2a_provides`, `gfx_xb5b5_contract`, `v2/g17b_cups_tab_dom`. Nền chọn133 tệp, cuối135 tệp; không quy toàn bộ chênh lệch tổng pass/fail cho bản sửa dây. Các lỗi nền ngoài phạm vi được giữ nguyên trong hai log; không sửa mù. Native diag/tour qua launch.mjs cần host/GPU theo luật hộp; dùng game-shot và runner CPU cho kiểm chức năng/ảnh, không nhận đã đạt host tour/perf.

Commit toàn bộ mã/test/fixture/knowledge/report; không push. Acceptance checker chạy sau commit với `--tag XB5b9FUFU --base 6f856d7fe10a249b42ae7e50d9819d78076f6abe --spec /work/evidence/xb5b9fufu/TASK.md --report docs/XB5b9FUFU_REPORT.md --out /work/evidence/xb5b9fufu/accept_check.json`; log ở evidence. Phần chưa hoàn tất là nguồn pre-FU thiếu để đo lại đúng baseline, mỹ thuật T3 còn mờ/rộng và GPU fill review của XB5b; các số trong báo cáo không được nâng thành chứng nhận GPU.

STATUS: PARTIAL
