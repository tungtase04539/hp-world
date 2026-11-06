# G6c — Thợ ảnh và hướng dẫn phố cổ

Ngày 2026-11-06. Base dispatch: `2594ba6fedac3c055b945eaed3d5cfae7f8e334e`. Phạm vi: chỉ thêm tệp trong ALLOWLIST và một mục G6c ở cuối KNOWLEDGE.md. Không push/deploy.

## Nguồn và dependency gate

Primer `/work/attach/primer/PROJECT_PRIMER.md` được đọc đầu tiên. Gói `/work/attach/G6c-in/SHA256SUMS` kiểm đủ 21/21; Requires 33/33. `semantic_gate.json` gọi trực tiếp G16a `shotGeometry`, kiểm FOV dọc/fill, quaternion, chiều trước -Z và loại chủ thể sau camera trước DEPS_OK. Hash primer, manifest, G0/G6a/G16a trong `/work/evidence/g6c/source_hashes.txt`; provenance nguồn gốc giữ nguyên ở SOURCE_INDEX và SERVICE_DESIGN của G6a.

| Nguồn | SHA-256 |
| --- | --- |
| PROJECT_PRIMER.md | `0465ebe7f069917de9528a5bba871d0a08322c1753670e4695b942036bdf54e7` |
| G6c-in/SHA256SUMS | `79f57117615ec2fec9e2d411b780d8a321acd79fd523be2b35c0077304fbd123` |
| G16a missions.js | `55e8cddb6b0db1343abda63b3824f37c27262da51f7a5f70df7342c5aa939376` |
| G6a design.js | `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1` |

## Chức năng và API

- `photoPlugin`: đề CHECKINS + offset có seed; rank Học việc một người/ngày, Thợ nhóm 2–12, Thợ cả đêm/mưa với chân máy, Chủ dùng cùng tập Thợ cả. Thời điểm xét khi offer, không có hàng chấm giờ ở ảnh. Xếp dáng, chân máy, tối đa năm ordinal ảnh, chọn ảnh giao khách; mọi metrics được dựng lại từ event và task đã lưu.
- `shotMetrics(task,shot,state?)`: gọi G16a cho từng người và bound nhóm; dùng off-axis/FOV cho cone, fill theo FOV dọc, roll theo world-up/quaternion. Chỉ thêm ánh sáng, tiêu cự và nền. `encodeShot/decodeShot` là codec có giới hạn; `subjectBounds/sunAzimuthDeg` hỗ trợ cùng quy ước.
- `guidePlugin`, `guideCards`: tuyến 3/5 điểm từ G6a, tìm tuyến khả thi dưới tám phút; thẻ <=3 và chỉ lấy từ unlock tại makeTask. Kể đúng tag điểm là perfect, cùng khu là good; id ngoài thẻ lưu bị từ chối. Không có unlock thì bỏ cả chuyện/câu hỏi và trọng số phụ thuộc; tour vẫn hoàn thành được. Câu hỏi lưu title/guideFact của chính entry được chọn, không dựng lại khi reconnect.
- `tourSim(task,actions,elapsedMs)`: lịch seeded 4–12 khách, tốc độ, tạm dừng tụt đoàn; client và scorer cùng gọi. Vòng quanh tâm đoàn 6 m, kiểm người dẫn cũng gần tâm; gom trong 8 s perfect; khách cách người dẫn >25 m liên tục 20 s ghi lost/soft_fail. Thứ tự điểm, vai, stimulus, event trùng, elapsed và cận dưới quãng đường được kiểm.
- `mountPhoto/mountGuide`, hai alias `mount`: dùng createServiceFrame và kit/input/camera/scene/assets/prose/SFX tiêm theo G6_SERVICE_CONTRACT_V1; trả update/dispose/setSettings/inspect/qaPlan. PC/touch, chữ+hình+màu, tay trái, hold/toggle, reduced motion, dọn tài nguyên task. Không sửa photo4 hay nối đường boot mặc định.

## Quy ước ánh sáng và capture

Trục +X đông, +Z nam; camera nhìn về -Z. Yaw ánh sáng dùng **trục camera quay lưng +Z hướng từ chủ thể tới người chụp**. So bearing đó với vector hướng tới mặt trời từ skymodel.sunDirection(gameHour): nắng sau người chụp là xuôi (<60°), 60–120° nghiêng, >120° ngược. Test có hai vị trí mặt trời/máy thực, biên 60/120 và vòng 0/360. Không đảo nhãn bằng yaw nhìn về trước.

Event G2 chỉ `{atMs,reactionMs,kind,payload}`. Ảnh dùng payload `{s,c,p,wh}`: c chứa x/y/z cm, quaternion 1e-5, FOV centidegree; p là vị trí avatar cm; wh là pixel. Tọa độ integer có dấu ±2147483647 cm, quaternion từng thành phần ±100000, FOV 1..17999, kích thước 1..16384, ordinal 1..5. Decoder kiểm integer/range/norm rồi chuẩn hóa quaternion. Giới hạn này là độ chính xác truyền, không nới dung sai chấm. Tiêu cự quy đổi FOV dọc theo sensor cao 24 mm (proposal ghi rõ trong task).

Mount giữ bản capture frozen đầy đủ cục bộ, khử trùng photoId, ghép với yêu cầu mở camera/pose/task đang hoạt động. `captureToElapsedMs(capturedAtMs)` lấy thời điểm trước toBlob; callback trễ không đổi timestamp. Không truyền/lưu Blob, tags hoặc photoId vào log G2, không nhận quality, không revoke URL của producer. Finish/cancel/dispose/hết hạn bỏ listener và Blob.

Metadata capture vẫn là **lời khai client**. Chấm lại geometry, ordinal, brief và envelope không chứng minh pixel, vị trí thật, quyền ảnh hay người chơi thực sự chụp. Không có backend chứng thực ảnh mới trong G6c; I1/G2/G16 quyết định bằng chứng tin cậy và settlement. Không dùng fixture hoặc sân thử làm bằng chứng production wiring.

## Proposal và bàn giao I1

Các offset/radius người, khoảng cách nhóm, framing 90%, preview, tempo cue, pace/tốc độ khách, bước mô phỏng và good-band sau 8 s là G6c proposal nằm trong dữ liệu task/exports và chỉnh qua context. Fill 30–60%, roll 1.5°, giới hạn ảnh/zoom, trọng số story/gather/lost lấy từ G6a. Shift, validation và giới hạn byte không được tăng qua cloned design. Không có tiền/XP/receipt/passive hay bonus nhóm mới.

Biến thể `am_thuc` chỉ thêm điểm nếm từ món đã mở và record gốc qua `prose.get`, đúng khu của điểm dừng. Thiếu record/món phù hợp thì không thêm beat. Trọng số nếm dùng trọng số story hiện có, được ghi rõ là proposal; không có công thức món hay dữ kiện lịch sử mới. Câu hỏi cũng dùng trọng số story thay vì một hệ điểm mới. DESIGN/I1 cần chốt các proposal này và navigation/tốc độ thực trước release; không có giá tiền nào cần đoán.

I1 cấp context offer đáng tin (seed/rank/giờ/thời tiết/unlock), prose.get trả nguyên record Sổ có title/body/guideFact, đồng hồ elapsed và captureToElapsedMs gắn với task, openCamera của photo4 cùng target sự kiện window, camera/scene hiện trường, G14 kit và assets/SFX. G6f nối dispatcher và xác minh G2/G14 thật; G6g giữ tour_photo bên ngoài ordinary G2. Photo nhận context tour `{task,actions}` do authority lưu; tourSim xác định khách ở thời điểm ảnh, không đọc số khách client gửi.

Tuyến là cận dưới đường thẳng giữa landmark đã có, không chứng minh vỉa hè/collision hay waypoint khảo sát. I1 cần ghép navigation/world và tiếp nhận hành vi điều khiển; nhiệm vụ này không sửa scene/phone/main/registry. Các giới hạn tổng body/event G2 thật chưa tồn tại ở dispatch, `authorityTotalsPendingG2` được giữ để G6f kiểm. SFX im lặng, nhân vật/đạo cụ hình khối, pose chưa có hoạt ảnh; ảnh D5 chỉ đối chiếu nội bộ, SVG pose có sẵn G6a được tham chiếu.

## Kiểm chứng, giới hạn và audit

Tất cả bằng chứng dưới `/work/evidence/g6c/`. Mỗi lệnh có log và exit code riêng. Năm test file được viết và chạy trên worktree BASE chỉ phủ test/fixture mới trước khi tạo production module; `red/summary.json` giữ lỗi import thật, không phải thiếu tệp test:

| Test mới | Lỗi red trên BASE |
| --- | --- |
| g6c_client.test.mjs | `ERR_MODULE_NOT_FOUND …/service/photo.js` |
| g6c_contracts.test.mjs | `ERR_MODULE_NOT_FOUND …/service/photo.js` |
| g6c_geometry.test.mjs | `ERR_MODULE_NOT_FOUND …/service/photo_geom.js` |
| g6c_guide.test.mjs | `ERR_MODULE_NOT_FOUND …/service/guide.js` |
| g6c_photo.test.mjs | `ERR_MODULE_NOT_FOUND …/service/photo.js` |

Các red hồi quy thêm cho cực trị, metadata capture/nhóm, biến thể nếm/hold, HUD và camera được giữ trong `*_red.log/.exit`. Lần focused cuối đạt 54/54, không skip: 34 case G6c riêng, 15 đăng ký lặp do import helper từ test photo/guide và 5 case helper G6a. Không coi 54 là 54 case G6c độc lập.

```bash
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6c_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/life2.test.mjs tests/talent/ui/photo4_contract.test.mjs tests/j12a_hold.test.mjs
node tools/qa/g6_shots.mjs --jobs photo,guide --out /work/evidence/g6c/shots
```

| Kiểm tra | BASE | G6c | Bằng chứng |
| --- | --- | --- | --- |
| Focused | 5 file đỏ, exit 1 | 54 đạt, exit 0 | `red/`, `focused_final.*` |
| Toàn bộ v2 | 645 tổng: 633 đạt, 3 lỗi, 9 skip | 699 tổng: 687 đạt, 3 lỗi, 9 skip | `base_v2.*`, `final_v2.*`, `v2_comparison.json` |
| Legacy liên quan | 9 đạt, 1 skip | 9 đạt, 1 skip | `legacy_base_assets.*`, `legacy_final.*` |
| Requires / Provides | 33/33 gated trước triển khai | 33/33 và 9/9 | `requires.*`, `requires_precommit.*`, `provides_precommit.*` |
| UI keyboard + touch | musician control đạt | 4/4 session valid, quality 1.25 | `base_shots/`, `shots/summary.json` |
| Scope | — | 16 A + đúng 1 mục EOF KNOWLEDGE | `scope_buffer_precommit.*` |

Ba lỗi v2 kế thừa giữ nguyên theo tên: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` (portrait-controls corner-1 clipped); `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`; cùng test migration cho `game` (các bảng passive/service/till hiện có vượt danh sách pin). Hai suite cùng exit 1, không có lỗi mới hoặc lỗi được sửa ngoài phạm vi. Chín skip v2 giữ nguyên; skip legacy là thiếu asset full. Base legacy có cùng hai GLB lite được cung cấp, không chép asset vào patch. Lần base đầu nhầm còn overlay test được giữ ở `base_v2_overlay_attempt.*`, không dùng làm đối chứng; base chính có trạng thái pristine được ghi riêng.

Provides đều có kiểm hành vi: photoPlugin trong photo/client tests; shotMetrics gọi G16 thật trong geometry/photo tests; guidePlugin và guideCards trong guide tests; tourSim trong guide/photo/client tests; hai mount và hai alias trong client tests và shooter. Có perfect/good/sloppy 1.25/1/.8, G0 runTask/replay, reaction<120/zero-jitter/forged stimulus, task/rank/role/order/missing-beat, tolerance clone/purity/owner-constant scan. Codec có tọa độ cực trị có dấu, quaternion normalize, envelope UTF-8 <=256, biên fill/roll/zoom sau quantize; ảnh nhóm kiểm từng khách từ stored tourSim.

Shooter nguyên gốc đạt exit 0 trong một Chromium 156.0.8078.73 do game-shot sở hữu. Bốn session dùng UI thật với trusted inputs: photo keyboard/touch 3 event, 240500 ms, 280/279 byte log; guide keyboard/touch 25 event, 378302 ms, 3038 byte. Clock QA được tiêm, không chờ bốn phút hay thêm event giả. Có sáu layout 1280×720/390×844/844×390, không overlap/overflow; target chính >=48 px, phụ >=44 px, gap >=8 px; grayscale/reduced motion, tay trái, hold/tap-toggle, camera restore, 10 lần cleanup đều không còn tài nguyên. Đã xem trực tiếp tám ảnh cuối và hai reference D5; `visual_review.md` ghi chi tiết.

Photo giữ camera caller tới thao tác pose đầu, nên ba ảnh layout ban đầu chưa có chủ thể trong viewfinder; ảnh grayscale sau pose có khối chủ thể. Số đếm pre-pose của shooter bị cull (0 draw), không lấy làm budget active. Script evidence `observe_active_scene.mjs` chạy lại đúng shooter và chỉ quan sát cùng browser sau chính thao tác pose thật, không sửa input/log/camera/scene: `photo_active_scene.json` ghi T3/T2/T2M/T1/T0 đều 3 calls/48 tris (1 player, 2 NPC, 1 prop); guide trong summary có 3 calls/168 tris (1 player, 11 NPC, 2 props). Texture/particle/light đều 0, T0 không có G3/rope/particle, dưới budget D5. Đây chỉ là thống kê hình khối QA, không là số đo hiệu năng/scene thực; không kết luận FPS/GPU.

Ba lần shooter lỗi trước giữ nguyên ở `shots_attempt_01/02/03`: feedback hold xuất hiện quá sớm khi mới press, rồi camera thay đổi ngay khi mount. Đã sửa trong hai mount sở hữu, thêm regression red/green; lần 04 và lần cuối đều pass. Không sửa frame/shooter để làm xanh. Full v2/legacy và Chromium chạy tuần tự. Scene thử pin context giờ/thời tiết, không render weather thật. Không có world/render path mới được nạp nên diag/tour/waterbfs và boot/real-kit là N/A cho G6c, thuộc G6f; không dùng fixture/stage để tuyên bố production đã wiring.

Lệnh brand toàn repo exit 1 cả hai cây, đầu ra giống từng byte (70 dòng): một hit sẵn ở `js/gfx/profile.js:4` và encoded literals trong các tệp generated/hobby. `brand_comparison.json` chứng minh không có dòng lỗi mới; audit riêng từng tệp mới không có brand/emoji/SVG text. Audit đính kèm bản gốc exit 1 `ENOBUFS` khi `git show BASE:KNOWLEDGE.md` vượt buffer 1 MiB (file base >2.3 MB), được tái hiện trên base (`base_audit_buffer.*`). Chạy lại **cùng audit không sửa predicates** với preload chỉ tăng subprocess buffer lên 16 MiB trong evidence đạt exit 0:

```bash
node tools/ci_brand_grep.mjs
node /work/attach/G6c-in/audit_changed.mjs /work/repo "$BASE" /work/attach/G6c-in/ALLOWLIST.json
node --import /work/evidence/g6c/audit_buffer.mjs /work/attach/G6c-in/audit_changed.mjs /work/repo "$BASE" /work/attach/G6c-in/ALLOWLIST.json
git diff --exit-code "$BASE" -- js/ui/photo4.js js/shared/v2/so16 js/shared/life2.js
git diff --check
git diff --stat "$BASE"
git diff --name-status "$BASE"
```

Audit cuối giữ đúng 16 tệp mới và KNOWLEDGE append; không có asset/dependency/generated/shared owner/package/lock edit, không thêm bus/receipt/economy/ingestion. Hash nguồn runtime so với lần chụp giữ nguyên. Scope/contracts được chạy lại trên committed tree; `/work/evidence/g6c/self_review.md` được viết ở bước cuối, mỗi yêu cầu có lệnh và đường dẫn bằng chứng. Commit tiếng Việt có Co-Authored-By được yêu cầu; không push/deploy/amend.

STATUS: GO
