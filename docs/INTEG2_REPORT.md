# INTEG2 — tích hợp vỏ trường THPT Ngô Quyền

Base cố định: `74882c498dbdc5005706526fb12bd30f651561e1`, nhánh làm việc `mac/INTEG2`. Không dùng noibo, không fetch/push/deploy/release; không chạm production. Đây là bàn giao có điều kiện chặn, không phải xác nhận có thể phát hành.

## Kết quả và phạm vi

Đã tích hợp NQFINAL Stage 1 và NQFENCE1, giữ nguyên các lối NQLINK1 trên live line. Vỏ mái/trần và rào hai mặt có hồi quy hình học cùng bằng chứng packaged Metal. Tổng hình học khớp chính xác sau khi giải thích phần retriangulation tại giao trần NQLINK1. Phone đạt điều kiện chi phí. Chưa đạt điều kiện phát hành: ledger production vẫn khai báo giới hạn campus cũ trong file ngoài WRITE_SET; nghiệm thu camera thực tế còn có khung hình ẩn avatar.

| Nhánh | Commit được lấy | Commit tích hợp | Xử lý |
|---|---|---|---|
| A: mac/NQFINAL, Stage 1 | `d5c6fe756` | `fc46766c99f585796ccd9004bdf6264fad440177` | Giữ mái hông có ridge, trần toàn khối, dải giao tường trên, gable có đỡ, mặt trong shutter và seam eave. Giữ sàn/bậc/parapet/camera NQLINK1. Giữ quyết định rút WALLGAME của live base; không đưa lại tường hông cầu thang gây che người. Bỏ riêng trần cầu thang trùng với trần mới do roof sở hữu. |
| B: mac/NQFENCE1 | `abd896d2bfca980d778ac7a100d75adb356fef23` (final, chứa runtime `8b815cbd9`) | `4d85c5288` | Campus auto-merge; giữ cả hai camera sweep trong HFF. Ghép provenance citygen của fence với provenance kit FLAGGAME trong PARK1; ghép material/call fence với phần ngân sách NQLINK1 trong TRONG1. KNOWLEDGE chỉ append. |
| C: mac/NQENTER1 | Không merge; final quan sát tại `85fb61c83` | — | Report chưa có ở checkpoint A/B ban đầu. Report xuất hiện sau đó, nhưng tự kết luận NO-GO: D4-4/5/6 bị chặn và 34 vị trí cửa chưa xác minh. A+B cũng chưa đạt checkpoint xanh. Không đưa một tính năng chưa nghiệm thu vào lô này. |

Các commit QA/census: `cd786c576`, `51fe6c892`, `ae2a93013`; commit chốt được ghi trong `jobs-out/INTEG2/HEAD.txt`. Các minigame DRUM3GAME/FLAGGAME/FLOWERGAME đã có trên base; không cộng delta lần thứ hai. NQFINAL mang theo các sửa oracle/provenance còn thiếu của FLAGGAME, được giữ với nguồn gốc rõ ràng. Không làm các phần WALLGAME, NQROOF1, NQWIN1, NQROOMS1. Không sửa `js/main.js` (1798 dòng), protocol/server hay nội dung sản phẩm mới.

## Tổng hình học và provenance

| Tier | Base | NQFINAL hiệu dụng | Sau A | NQFENCE1 final | Sau A+B | Draw calls |
|---|---:|---:|---:|---:|---:|---|
| 0 | 8844 | +49 | 8893 | +549 | 9442 | 6 → 7 |
| 1 | 8898 | +49 | 8947 | +549 | 9496 | 6 → 7 |
| 2 | 20220 | +61 | 20281 | +613 | 20894 | 6 → 7 |
| 3 | 23708 | +61 | 23769 | +613 | 24382 | 6 → 7 |

Không lấy +517 của runtime fence cũ: final thêm radial detail thấp cho bốn chậu có vị trí/collider giống nhau ở mọi tier, nên final là +549/+613. Không dùng nguyên tổng NQFINAL 8994/23996 làm delta: nó có WALLGAME +120/+372 mà live base đã rút. Replay module campus đúng `d5c6fe756` tái tạo 8994/23996; phần Stage 1 ngoài WALLGAME là +27/+39. Trần mới gặp corner soffit NQLINK1 đã có: `finishCampusMesh` giữ mặt đến sau, cắt và triangulate mặt trước. D7 ceiling 2→9 (+7) và J1 ceiling 4→19 (+15), tổng +22. Vì vậy delta tích hợp A = 27+22 / 39+22 = 49/61. Đây là tam giác đã cắt theo giao thật; `overlapAudit` không còn mặt đồng phẳng chồng nhau. Không bỏ geometry để ép tổng.

Chứng cứ đo từng tier: `jobs-out/INTEG2/A-T*.json`, `AB-T*.json`, `NQFINAL-source-T1.json`, `NQFINAL-source-T3.json`, `measure.log`, `NQFINAL-source.log`. Phép cộng base + A hiệu dụng + B khớp cả bốn tier, sai số 0.

Các pin tổng cuối: campus 9496/24382; NQCAMPUS4 delta trên mốc 8015/15275 là 1481/9107; NX142 campus delta 1110/8742 → 1708/9416 (T1/T3); tổng LM cộng queued flames 134069/314263 → 134667/314937. Calls 6→7 thêm đúng material `nq_boundary_inner|core`. T3 vẫn dưới 25000. Pin collision junction mới `82f743e4498e5bcc3d80e83cc950e7e93dbbc354ed361da3a5d6199cd14b95b0`; toàn bộ 2151 tia junction vẫn không có điểm thiếu.

## Phone cap và chi phí packaged

Đo trước/sau cùng seed, cùng đường yard bằng production input, DPR 1, native ANGLE Metal Apple M5 Ultra, phone viewport 390×844 qaTier=1 và PC 1280×800 qaTier=3. Đây là phone emulation trên GPU Mac, không phải điện thoại vật lý. Bỏ 30 mẫu khởi đầu. RAF bị giới hạn khoảng 60 Hz nên kèm CPU render và GPU query `EXT_disjoint_timer_query_webgl2` của main scene; query disjoint bị loại.

| Tier | Đại lượng median (ms) | Base | A+B | Delta |
|---|---|---:|---:|---:|
| 1 | RAF frame | 16.700 | 16.700 | +0.000 |
| 1 | CPU main render | 2.100 | 2.200 | +0.100 |
| 1 | GPU main scene | 0.814000 | 0.868833 | +0.054833 |
| 3 | RAF frame | 16.700 | 16.700 | +0.000 |
| 3 | CPU main render | 3.300 | 3.300 | +0.000 |
| 3 | GPU main scene | 2.684375 | 2.748375 | +0.064000 |

Phone RAF có 480/468 mẫu, GPU 480/468; PC RAF/GPU 457/449. Yard hiddenFrames = 0 ở cả bốn lượt. Điều kiện không tệ hơn +0.5 ms median đạt. Theo “owner 19/11: campus shell integrity fixes”, cap T1 trong oracle là **9496 + 150 = 9646**, cap T3 giữ **25000**. Campus draw calls được census trực tiếp 6→7, không lấy số post-processing renderer.info làm census campus.

**Chặn ledger:** `js/lm/registry.js` vẫn có `thptnq:{3:25000,1:9000,calls:6}`. Cần đổi duy nhất hàng này sang `thptnq:{3:25000,1:9646,calls:7}` và provenance tương ứng. File không thuộc WRITE_SET, nên đã chuẩn bị patch cụ thể `jobs-out/INTEG2/registry-budget.proposed.patch` và hỏi quyền mở rộng phạm vi; chưa nhận câu trả lời. Không tự sửa. Các lỗi checker do hàng này là lỗi bàn giao còn tồn tại, **không phải base/env**, vì pinned base xanh. Nếu được phép, còn phải kiểm pin registry bằng replay byte gốc, không repin mù.

## Băm ổn định giữa nền tảng

Census giữ đủ thứ tự material/vertex, vị trí, normal, màu, UV và mọi trường collision; không bỏ dòng hay sort để che thay đổi topology. Mỗi số được làm tròn gần nhất tới **1e-5** (mét với tọa độ). Tại nửa ô, giá trị cách điểm .5 không quá **1e-7 đơn vị ô** (1e-12 m) được snap về đúng .5 trước `Math.round`, tránh last-bit noise rơi hai phía điểm buộc làm tròn. Đây là chuẩn census test, không sửa runtime geometry.

| Census | SHA-256 cuối |
|---|---|
| T1 non-F1 | `7272821abae9e175b7fb798d8af94cd07a83cdb152df4e112fe11fce94353cb3` |
| T3 non-F1 | `d8804fec39b5b2d5aed0e23c30d87621ec0fc418323907268e9876f03f19a59e` |
| Collision T1/T3 | `3584b56c0e792c721982fd50a40d5a94ea58ffc83c6b73d05a0c8abe8b8d1f77` |

`math-cause.mjs` ghi arguments/kết quả/callsite các phép toán, replay libm thay thế. Chỉ thay các argument sin/cos có ở T3 nhưng không có T1 đã tái hiện raw hash khác, canonical hash giống; khác biệt nằm ở **C2 console rotation** (rotateZ ±1.214838588626911, campus/kit) và **R1 detail**. Ví dụ position 10.90826156475393 → 10.908261564753928, delta ~1.78e-15; normals ~1.95e-14. `math-tier3-proof.json`: 62 position, 318 normal, 16 UV, 54 colour scalars đổi last bit. `--no-use-std-math-pow` cũng đổi last bit màu Three sRGBToLinear, không đổi vị trí. Chưa trực tiếp chạy Windows: orchestrator phải xác nhận ba pin trên Windows. Replay toàn bộ libm có thể đổi thứ tự triangulation G1; census vẫn phát hiện việc đó, không giả định mọi biến thể thuật toán đều tương đương.

Hồi quy mới `tests/nq/integ2_shell.test.mjs` kiểm exact sums, ceilings, ridges, NQLINK1, rào và phép băm: noise EPS không đổi pin, thay 0.0001 ở từng nhóm attribute đổi pin, đổi material/thứ tự/số lượng vertex cũng đổi pin.

## Packaged proof và nghiệm thu

Build dùng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit ... --dry-run --out ...`. Sentinel false chặn kiểm tra đăng nhập, trả code 2 sau khi packaging xong; không truy cập auth homes hay Cloudflare. Base `E/dist-base`: 4647 file / 1374.4 MB. A+B `E/dist`: 4648 file / 1374.4 MB, runtime commit `4d85c5288`. Các commit sau chỉ QA/test/report. Build HEAD cuối tại code commit `ae2a93013` cũng 4648 file / 1374.4 MB, exit 2 do sentinel; `package-head.log`, `package-head.json` giữ kết quả. `git diff 4d85c5288 -- js css content assets index.html` rỗng: toàn bộ production source được chụp và code HEAD giống byte; các commit còn lại chỉ test/report.

HTTP chỉ loopback, cổng OS cấp, chặn request ngoài; GPU chạy qua `node tools/qa/gpulock.mjs run -- ...`, renderer xác nhận Metal, không software fallback. Không thay camera/movement runtime để lấy kết quả xanh. Staging tại đầu route dùng QA teleport; sau đó dùng W/pointer direction hoặc production setJoystick. Static inspection dùng camera QA riêng để nhìn hình học, không được gọi là bằng chứng camera người chơi.

Ảnh JPG trước/sau: [INDEX.html](/Users/macstudio/hp-world-work/jobs-out/INTEG2_SHARED/INDEX.html), danh sách `sheets.json`; dữ liệu `before-T1.json`, `after-T1.json`, `before-T3.json`, `after-T3.json`, `actions.json` cùng thư mục. 66 sheets, file lớn nhất 422472 byte (<2 MB). Đã xem trực tiếp các sheet rào, D6 cả hai tầng, hai roof obliques, camera và tương tác; không chỉ suy verdict từ test.

| Item | Verdict | Bằng chứng và giới hạn |
|---|---|---|
| 1 — Rào từ sân/phố, hai hướng | PASS trong phạm vi rào | 6 cạnh × 2 phía × 2 hướng × ngày/đêm ở T1/T3; 388/388 checkpoint perimeter ở cả hai tier, outsideFrames=0. Không thấy mặt rào xuyên từ trong; cửa cổng là khoảng mở chủ đích. Các camera static sát biên có thể nằm trong shell nhà sát phố; kết hợp ray audit và walk liên tục, không dùng riêng ảnh đó để suy mọi đoạn rào. |
| 2 — D6 hai tầng và nối trái/phải | PASS phần shell và đường nối | 3 điểm trên mỗi tầng × 4 hướng × ngày/đêm, T1/T3. Có sàn/trần/tường hai mặt, không còn bầu trời xuyên trần/mặt trong trong các góc kiểm. Đi ground/upper trái→D6→phải và ngược lại đều tới đủ điểm. Tầng trệt có trần đỏ sẫm là mặt dưới sàn trên; phòng vẫn trống nội thất — NQROOMS1 ngoài scope. |
| 3 — Hai roof obliques | PASS long hips của A | D6/D4/D2/J2 có ridge thật và mái đóng kín theo audit, hai góc cao ngày/đêm trước/sau. Không chứng nhận thay cho job NQROOF1 về toàn bộ chi tiết mặt trên D1/D2; không sửa các phần đó thêm. |
| 4 — Player luôn thấy dưới hiên/rào | **FAIL** | Tất cả route hoàn tất, HFF ray sweep xanh, nhưng actual avatar visibility có khung ẩn như bảng dưới. Không đạt yêu cầu “player stays visible”; không chứng nhận mọi hiên. |
| 5 — Trống, cờ, hoa | PASS chức năng thao tác | Real E mở trống, chọn nhịp bằng button, J có lastHit.sounded; real salute button đặt saluting/netPose; real gift button tạo gesture và lời cảm ơn. Cả trước/sau, T1/T3, ngày/đêm: 16/16 action contexts, đều 0 page/console errors. Strip giữ HUD để chứng minh thao tác; không coi góc HUD che người là close-up kiểm giải phẫu hoạt ảnh. |

Các walk và frame-time được đo ban ngày; static shell/roof inspection và action strips có ngày/đêm. Camera FAIL đã tái hiện ban ngày nên không tuyên bố nghiệm thu camera ban đêm hoàn tất.


Camera `js/main.js:539` cố ý ẩn avatar khi boom <0.6 m, hiện lại >0.72 m. Ray tests HFF có thể xanh trong trạng thái đó; ghi actual `player.group.visible` trong proof mới phát hiện rõ. T1 upper forward/back: base retry 89/66 khung ẩn (lượt đầu 89/68), A+B 89/67. T3 upper: base 87/66, A+B 88/67. Đây là hiện tượng có sẵn, nhưng **vẫn vi phạm điều kiện nghiệm thu tuyệt đối của INTEG2**, nên không thể tuyên bố GO. Không bỏ volume thật để camera xuyên tường và không sửa js/main.js ngoài phạm vi. Không chứng nhận “mọi hiên luôn thấy người”.

Capture T1 base ban đầu đặt waypoint trệt y=2.08 tại mặt sân khấu y=2.656, khiến harness không nhận đến điểm; đã sửa tool lấy production surfaceY và chạy lại route. Đây không phải lỗi di chuyển mới. Một lượt PC sau bị đóng browser lúc chụp; log lỗi gốc giữ nguyên, phần ảnh còn thiếu được resume trên đúng package. Action capture ban đầu thiếu player yaw trước E; lượt riêng sửa staging và giữ real E/J/button mới là kết quả nghiệm thu.

## Kiểm thử

Mỗi file một process, chạy plain `node --test --test-concurrency=1 <file>` và preload `node --import ./tests/net/register.mjs --test --test-concurrency=1 <file>`. Matrix gồm 229 file: các glob yêu cầu, test mới của A/B, và các test tham chiếu trực tiếp file JS/JSON thay đổi. File lỗi tồn tại trên base được chạy lại cùng mode tại checkout immutable `E/integ2-base`. Không coi hai exit code đỏ là đủ: so assertion/cause/actual/expected trong log.

Sau mỗi merge đã syntax-check và chạy nhánh/shared checks (`merge-A.json`, `merge-B.json` cùng log riêng): các check hình học mới chạy ngay, còn aggregate/provenance pins cũ được ghi rõ là pending. Rebase các tổng/collision/preserved-feature pins trên hình học cuối; matrix cuối dưới đây mới là kết quả quyết định. Không gọi checkpoint trung gian là xanh khi pin chưa được cập nhật.

Selector được giới hạn bằng `--files-from jobs-out/INTEG2/regression-files.txt` để vừa thực hiện yêu cầu Mac `--run` vừa tuân thủ cấm selector mặc định 53 phút/full suite. Timeout selector 90 phút, concurrency 1, dùng Mac-wide slot. Preview mặc định 744/2215 file; preview task-scoped 321/2221, full=no. Chỉ chọn phạm vi này, không chạy full suite. Các test browser có sẵn vẫn chạy headless.

<!-- SELECTOR -->

<!-- MATRIX -->

<!-- REDS -->

<!-- NEGATIVES -->

`node tools/diag.mjs` được gọi nguyên qua wrapper NQFINAL trên packaged ephemeral server: full/lite đều code 0, không lỗi JS. `node tools/waterbfs.mjs`: code 0, đủ năm đích reachable. ESM syntax dùng `node --input-type=module --check < file`; kết quả cuối, diff-check và hygiene được bổ sung khi chốt.

## Test oracles updated

Quyết định nguồn: owner 19/11 yêu cầu campus shell integrity fixes, NQFINAL Stage 1 và NQFENCE1 items 2/4; riêng các oracle FLAGGAME được merge theo quyết định owner 19/11 nâng F1 đã có trên live base. Không xóa test hay nới assertion độc lập.

| File:line | Before | After | Decision |
|---|---|---|---|
| `tests/nqcampus4c_detail.test.mjs:120` | 8898/23708, calls 6, T1 cap 8900 | 9496/24382, calls 7, T1 cap 9646; delta 1481/9107 | INTEG2 owner shell cap |
| `tests/nx142_lm_budget.test.mjs:121` | NQCAMPUS4 delta 1110/8742 | 1708/9416; registry assertion intentionally unchanged | INTEG2 exact sum |
| `tests/lm/nhaken2g_caps.test.mjs:26` | 134069/314263 | 134667/314937 | INTEG2 exact sum |
| `tests/nq/nqflagfix.test.mjs:57` | 8898/23708; calls 6 | 9496/24382; calls 7 | INTEG2 exact sum |
| `tests/nq/nqgate1fufu.test.mjs:109` | 8844/8898/20220/23708; calls 6 | 9442/9496/20894/24382; calls 7 | INTEG2 exact sum |
| `tests/nq/flaggame.test.mjs:80` | raw rest 8d72a207…/2f601c0b…, collision 83cece31… | canonical full ordered census 7272821a…/d8804fec…, collision 3584b56c…; totals/calls above | INTEG2 platform census requirement |
| `tests/trong1_drum.test.mjs:60` | calls 6; cap 8900; R1 baseline subtracts 51 | calls 7; cap 9646; subtracts 51+598, original R1 cap 350 kept; S2/S8 shell hashes changed only for roof-owned duplicate ceiling | NQFINAL Stage 1 + NQFENCE1, exact sum |
| `tests/nqcampus4_layout.test.mjs:57` | T1 cap 8900 on live base, 9000 from A | 9646; all topology/normal/overlap assertions kept | INTEG2 measured phone cap |
| `tests/nqcampus_geometry.test.mjs:2` | old six-material/low-tier geometry cap | seven materials and T1 9646; physical geometry gates kept | NQFENCE1 + INTEG2 measured cap |
| `tools/qa/nqcampus/probe.mjs:2` | old material/count limits | seven materials and T1 9646; same geometry/support/ray gates | NQFENCE1 + INTEG2 measured cap |
| `tests/nqfinal_roofs.test.mjs:19` | 6 campus calls in A-only test | 7 calls after B; ridge, cap, topology, normals and lot assertions unchanged | INTEG2 merge B private inward boundary material |
| `tests/nqfinal_junctions.test.mjs:29` | NQFINAL-only collision 89852… | 82f743e4498e5bcc3d80e83cc950e7e93dbbc354ed361da3a5d6199cd14b95b0 | retained NQLINK1 and NQFENCE1 collision |
| `tests/nqfence1_boundary.test.mjs:55` | preserved-feature baseline 32ef7417 | after-A fc46766c9; geometry byte equality still required | integration A before B |
| `tests/nqfence1_preserved_features.json:2` | non-perimeter hashes from original fence base | all four after-A hashes, unchanged by B | integration A before B |
| `tests/nq/nqgate1.test.mjs:153` | 9000 cap, 6 calls | 9549 cap, 7 calls | merged NQFENCE1 items 2/4 |
| `tests/nqcampus4b_depth.test.mjs:83` and `:89` | 6 buffers; shutters FrontSide | 7 buffers; shutters DoubleSide, all map/reveal/material-key assertions kept | NQFENCE1 inward material + NQFINAL Stage 1 owner 19/11 inward shutter closure |
| `tests/nqcampus4m_integration.test.mjs:58` | 6 buffers | 7 buffers, paving still shared | merged NQFENCE1 inward material |
| `tests/nqcampus_access.test.mjs:47` | 23 installed circles | 27, four boundary pots, all tiers equal | merged NQFENCE1 item 4 |
| `tests/nqcampus4af_review.test.mjs:52` | arcade alone owns ceiling vertices | arcade plus named roof ceiling; same soffit checks | merged NQFINAL Stage 1 |
| `tests/nqcampus_followup.test.mjs:60` | louvres FrontSide | louvres DoubleSide | merged NQFINAL inward shutter backs |
| `tests/nqcampus_fufu.test.mjs:40` | arcade-owned upper ceiling; 6 calls | roof-owned upper ceiling with added exact colour check; 7 calls | merged NQFINAL/NQFENCE1 |
| `tests/centralstrip_integration.test.mjs:18` | outside hashes bda070ad…/2b691d55… | 91e75675…/a7c22261…; counts unchanged; exact six-tree replay | merged NQFENCE1 N1 crown fit |
| `tests/park1_world.test.mjs:11` | direct citygen immutable pin; original kit pin | exact removal of two fence hook lines; FLAGGAME kit source-block replay | merged NQFENCE1/FLAGGAME provenance |
| `tests/hf1811_repin_provenance.test.mjs:21` | original citygen source hash | new hook hash plus exact base-byte restoration | merged NQFENCE1 source provenance |
| `tests/fixtures/SENS1_preservation.json:47` | citygen hash before hook | citygen hash with two-line hook, replay checked above | merged NQFENCE1 source provenance |
| `tests/schoolpack/sp_nq_drift.test.mjs:40` | survey flag equals live 17.4 directly | survey stays 11.4; compare to live with exact 17.4 height override | merged FLAGGAME owner 19/11 |

Full before/after: [oracle-diff.patch](/Users/macstudio/hp-world-work/jobs-out/INTEG2/oracle-diff.patch). Thêm sweep HFF giữ toàn bộ test cũ; không đổi assertion camera để chấp nhận avatar ẩn.


## Incidental

Các thay đổi incidental từ merge: một hàng `tests/e10_hermetic_census.test.mjs` cho import mới `lot_clearance.js`, một hàng registry `js/gfx/street_qa/plans.js` để module clearance được đóng gói trong QA. Không đổi logic assertion để bỏ finding. KNOWLEDGE chỉ thêm cuối file. Không commit bất kỳ thư mục E/ nào.

## Phần chưa hoàn thành và mốc có thể dùng

Không có commit mới nào được chứng nhận đáp ứng **toàn bộ** cổng của task. `fc46766c9` là A-only, `4d85c5288` là A+B runtime cuối, nhưng không gắn nhãn “fully good” cho chúng vì camera/ledger chưa đạt. Fallback đã tồn tại là live base `74882c498dbdc5005706526fb12bd30f651561e1`; chính base cũng tái hiện avatar hiding, nên đây chỉ là mốc giữ nguyên live, không phải bằng chứng đạt tiêu chí mới. C không có trong nhánh. Windows census confirmation còn thuộc orchestrator.

STATUS: NO-GO: ledger campus ngoài WRITE_SET chưa cập nhật; acceptance item 4 còn ẩn avatar; kiểm thử và proof đang chốt.
