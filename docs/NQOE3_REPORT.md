# NQOE3 — đăng ký, pin và chứng nhận tám trang phục NQO

Ngày 14–15/11/2026; nhánh `mac/NQOE3`; BASE=`ee462eb7202feda643913b93744510ff133d7232`. Evidence E=`/Users/macstudio/hp-world-work/jobs-out/NQOE3`.

**NO-GO.** Pin/registration và kiểm tĩnh đạt; các gate native hiệu năng/animation/drape chưa đạt. Đây là commit ứng viên cục bộ để review, chưa chứng nhận phát hành. Không push, deploy, release, tải asset mạng hay gọi API trả phí.

NQO_PUBLISHED: NQOCQ2=9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e NPCQBpin3=none pin=0120be106238e95d8db230ce960061a1defa15ec
NQO_ASSETS_SHA: 9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e (ancestry/hash verified; native certification failed)

## Hợp đồng, attachment và pin

Đã đọc CLAUDE.md, KNOWLEDGE liên quan, D1–D5/NPCQBpin3/Q2 và MAC_ATTACH. `requires.json`: đủ 24 contract/log checks tại BASE. `census.txt` có 391 hit từ git grep tại BASE; `census_decisions.json` ghi quyết định từng hit.

P0=`0120be106238e95d8db230ce960061a1defa15ec` → S=C_Q2=`9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. NPCQBpin3 không publish, do đó C_NPCQBpin3=P0. S là con trực tiếp P0; mọi object cục bộ và ancestry P0/C_X→S đạt, không fetch. Diff đúng 16 A, không M/D/R hay asset ngoài gói.

`publish-rel1/NQOCQ2_MANIFEST.json`: schema hp.nqocq2-bundle/1, 16 canonical rows, SHA256 `9c6a41f5bd3cb793e7dd948089a7f896f688332a026621de6e6d6d5cd22fc676`. PUBLISHED/manifest expectedParent cùng P0, files=16, assetsSha=S, tar SHA256 `c8de1be8ce3cd1aa9148d9d43fe6daa845193d46062644d3caf3a3dfc22b34c5`. ORCH 14/11 23:35 và LAST ASSETS_PUBLISHED trong final_gate.log thay rõ ứng viên 9a994e20/parent cũ 23545943 bằng rel1 sạch, giữ 16 blob duyệt. Không dùng pin2/route-F. Proof: `pin.json`, `pin-diff.txt`, `attachments.json`, `preflight.log`.

| Blob tại S | Bytes | SHA256 |
|---|---:|---|
| `assets/n2/nq_cn_female.glb` | 12355228 | `7615b510cfe419342c73da2cf4937b12fe2a6a4366260923cf3d3eb2ca1b8846` |
| `assets/n2/nq_cn_male.glb` | 11322372 | `cccc45bd32e0005550ab89afb00a2b28bc3abc45a6137c90b33d0ad7cb700f80` |
| `assets/n2/nq_hs_female.glb` | 11180944 | `15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935` |
| `assets/n2/nq_hs_male.glb` | 10003624 | `644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45` |
| `assets/n2/nq_hsw_female.glb` | 10761012 | `a8ec75a289baf10c23175c755dcfe3f79d874305f1fb825c40bdc9ff318e076a` |
| `assets/n2/nq_hsw_male.glb` | 10607628 | `f7f8cf0f804b7cacbd0af44fbc1fd1ff3b97338b5c168341944e72f1fe2dddb8` |
| `assets/n2/nq_le_female.glb` | 9756572 | `1262c9412c501f57b8370109f4baff3401aaf22f6a7d4a2bee38c0a0b1361d58` |
| `assets/n2/nq_le_male.glb` | 10914308 | `a3c3ee7b9619cd84054a9f5d06ccaabff3fda402b9cd2b9b78ff0411ca5148de` |
| `assets_lite/n2/nq_cn_female.glb` | 5637544 | `ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642` |
| `assets_lite/n2/nq_cn_male.glb` | 4902016 | `1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6` |
| `assets_lite/n2/nq_hs_female.glb` | 5091800 | `8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698` |
| `assets_lite/n2/nq_hs_male.glb` | 4542808 | `d81a4e37104bbc6796bc16dc19f994b28b73ceebb85d27c1c8a3eaf8432a2eed` |
| `assets_lite/n2/nq_hsw_female.glb` | 4884668 | `da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e` |
| `assets_lite/n2/nq_hsw_male.glb` | 4896192 | `e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40` |
| `assets_lite/n2/nq_le_female.glb` | 4532904 | `db1bce5ee0c9b947b2897623886fc81af40c0ee2f17a850f61022b94aea1414e` |
| `assets_lite/n2/nq_le_male.glb` | 4991752 | `ea1f324e85378d0e0d65f41cfbaf9b34ac9b79ec9b69e403b0ea0776f6ad8b7c` |

`glb_facts.json`: cả 16 có đúng tám clip/24 NPC5 joints, full≤29.9k tris/map≤2048; lite≤14.9k/map≤1024+meshopt; tất cả dưới 25MiB. OVERSIZE_NEEDED=none, không đổi OVERSIZE/glb_parts/part size.

## Thay đổi và RED/GREEN

js/assets.js chỉ đổi ASSETS_SHA sang S và thêm một dòng NQ_FILES tám literal sau N2_FILES nguyên byte. assetsizes sinh bằng generator: full=999, lite=322, mobile=322 MB. NX300 chỉ đổi literal pin tại :221. `check_assets_A.log`: P0 100 cặp full/lite exit0; `check_assets_B.log`: S 108 cặp, đủ tám cặp NQ, exit0. Dòng origin/assets-storage còn P0 là thông tin read-only, không sửa ref.

Hai ca registration/live-pin chạy trên BASE đều RED bằng assertion thật, không skip (`base_red.tap`, `base_red_preload.tap`). Bản cuối `tests/nq/nqoe_cert.test.mjs` tự load register ở statement đầu, import repo động; 12/12 plain và preload, 0 fail/skip/todo. Unit ± bắt 31k tris, 7 clips, logo tay trái, +17 calls, slide45mm, seam5°, stretch1.7, thiếu observations và cold B vượt ngân sách dù warm cache che bớt.

Helper thuần kiểm GLB, receipt/ancestry/hash/diff, perf absolute/inherited, slide/ground/drift/seam/pop/sit/stretch/gesture/scope/diag. CLI import không mở browser/server; mode perf|anim|wear|drape, tier1|2m|3, --pairs≥5, --view chỉ recovery partial và không bao giờ tự PASS certificate đầy đủ.

## Native: phương pháp và giới hạn

A=`E/base` từ BASE; B=`E/b` snapshot byte runtime sau TASK1. Cả hai dùng một cây S tại E/shared bằng symlink assets/assets_lite; chỉ bổ sung asset nhỏ tracked khi storage không chứa, không đổi blob S. StaticServer loopback cổng0, fixture PGlite trong process NQ_LOOK_ENABLED=true, Node guest WS+POST /v1/nq/look, không API công khai. Saved spawn trong footprint cũ bị relocate: đặt grid qua platformTeleport.move có sẵn, giữ CORRECT/corrEpoch; xác minh tám vị trí, gender, spacing1.2m và API `__hp.net.avatars().nqOf(netId)` (BASE không có alias ra()).

Apple M5 Ultra, ANGLE Metal thật, một Chrome/lease GPU, host admission load≤1.5×30CPU. T1=430×932/DPR3/touch/Safari UA/CPU×4; T2M=390×844/touch/qaProfileT2M; T3=1280×720. Time10 freeze, trời quang, traffic off khi đo perf. Mỗi row lưu renderer/tier/profile/viewport/S, 60 rendered frames, stats.window, programs/textures/stats.bytes. Mem scan hợp tác hoàn tất ngoài cửa sổ 60 frames; mọi raw counter được giữ.

A0 retry T3 local D2 + tám remote Idle đạt (`a0-retry/probe.json/.png`, đã xem); A0 đầu boot chậm rồi local timeout, retry đạt ở T+23 nên trễ mốc A0:T+20. T1 probe cũng đạt (`a0-t1`), 0 full NQ requests. Hai batch sớm bị gpulock Mac timeout mặc định300s; batch tiếp truyền --timeout-sec rõ. Artifact attempt-1…4 và audit PID/cwd của các job do phiên này tạo vẫn giữ.

Harness sửa trong quá trình thu thập: xử lý portrait/modal bằng UI; guest token fixture hết hạn15 phút được refresh cục bộ trong bộ nhớ; thu đúng60frames; menu Wave dùng quick button thật; đo sàn dùng footSurfaceY thay bare terrain; camera sheet sửa thành frustum cân quanh target và encode PNG ngay trong browser. T1 Phone lượt đầu chỉ mở peek/half nên không kích hoạt Phone; recovery bấm nấc Full và ghi phoneOpen/phoneHidden, không coi peek là lỗi clip. Bản ANIM T3 đầu có Wave timeout và ground sai được giữ làm harness evidence, không tính là finding sản phẩm. Hash nguồn nạp được giữ trong JSON từng stage. Recovery riêng không ghi đè dữ liệu cũ.

## PERF — fresh AB/BA và ABBA năm cặp

Mỗi tier: bốn cold square boots A/B/B/A, 20 ABBA rows mỗi view square/NQyard/far40m, tối thiểu400s. A nhìn none; B đồng thời cả tám look. Không fallback asset. T1 ban đầu dừng sau50rows do guest401; recovery bỏ cả sáu far rows cũ, giữ44 cold/square/yard, ghép20 far rows từ năm cặp trọn trong một boot mới cùng S/profile/runtime. Không cặp nào nối qua boot. `complete.json` ghi provenance/hash file gốc.

Lượt runner đầu có thêm điều kiện unknownTextures=0 ngoài task. Raw giữ nguyên; reviewed.json áp đúng gates được giao, ghi rawValid/valid và unknownTextures=1 có sẵn ở A/B. Một texture chưa thống kê byte là giới hạn số đo; không tuyên bố nó bằng0 hay dùng nó làm lý do PASS. `perf.csv` giữ cả hai cột valid.

| Tier | Rows/complete | Cold A→B MiB | Calls | Tris | Programs | p95 B/A | Verdict |
|---|---|---:|---|---|---|---:|---|
| T1 | 64/True | 384.44→414.25 | 247.00→249.00 | 1044840.00→1034364.00 | 101.00→103.00 | 0.99 | FAIL |
| T2M | 64/True | 1096.32→1454.16 | 248.00→250.00 | 2499034.00→2498413.00 | 222.00→223.50 | 1.05 | FAIL |
| T3 | 64/True | 1215.78→1571.61 | 635.00→643.00 | 5019738.00→5017990.00 | 222.00→224.00 | 1.09 | FAIL |
- T1: inherited=True; square|fresh: programs +1. NQ errors=0; full NQ paths=0; evidence `perf/T1/`.
- T2M: inherited=True; square|fresh: programs +1. NQ errors=0; full NQ paths=8; evidence `perf/T2m/`.
- T3: inherited=True; square|fresh: GPU memory budget; square|fresh: frame p95 ratio; square|0: GPU memory budget; square|0: frame p95 ratio; square|1: GPU memory budget; square|1: frame p95 ratio; square|2: GPU memory budget; square|2: frame p95 ratio; square|3: GPU memory budget; square|3: frame p95 ratio; square|4: GPU memory budget; square|4: frame p95 ratio; nq_yard|2: frame p95 ratio; nq_yard|4: frame p95 ratio. NQ errors=0; full NQ paths=8; evidence `perf/T3/`.

Lưu ý: complete/valid trong reviewed.json xác nhận đủ counter rows và tám vị trí/wire looks, không chứng minh tám thân được vẽ ở xa. T1/T2M far renderer chỉ marker; WEAR ghi failure riêng. Resource thấp do thân vắng không được dùng để chứng nhận map-wide.

T1/T2M A đã vượt trần resource nên kiểm B−A theo số tám distinct templates: memory +18/+70MiB mỗi template, calls+16, programs+1, tris+6400/+12000 và ratio1.08. T3 cold A chưa vượt nên B phải≤1536MiB/650calls/6Mtris; B1571.61MiB vượt, ratio1.0945>1.05. Sân NQ T3 A đã vượt calls nên phần đó inherited, không đổi tên toàn bộ T3 thành inherited để bỏ gate cold. Gói sửa hiệu năng: NQOD4R, kiểm remote lite ở TIER≤2.

## ANIM — full T3 và lite T1

Dữ liệu offline dùng đúng geometry/skinning, clip và hàm production mixer/sole; CPU loader không tải texture, nên chỉ là phép đo motion. Runtime dùng keyboard Walk/Run, nút Wave, Phone launcher, D3 seat_01, js/ui/bench.js và Stand. Mỗi frame ghi mixer active/weights và 24 joint world positions/quaternions; file *_frames.json giữ raw. Sheets native 8clips×3phases×front/side, không dùng ảnh khái niệm thay screenshot.

| Tier/lượt | Outfit rows | Sheets | Runtime stages | Kết quả |
|---|---:|---:|---:|---|
| T3 | 8 | 0 | 24 | FAIL; finished |
| T1 | 8 | 8 | 56 | FAIL; finished |
| T3-retry | 8 | 8 | 56 | FAIL; finished |
T3:
- nq_hs_male: Walk: seam 5.575491469449206; Run: seam 14.77342612944191; Sit: foot gap -0.024749223458428178; Idle: ground gap; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_hs_female: Run: seam 14.828642819483274; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_hsw_male: Walk: seam 5.363619274252885; Run: seam 14.809070918314255; SitDown: foot gap -0.02061027158121605; Sit: foot gap -0.027337893452664963; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_hsw_female: Run: seam 14.790632419649269; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_cn_male: Run: seam 15.321371678659396; SitDown: foot gap -0.027170129013458916; Sit: foot gap -0.030474606953655448; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_cn_female: Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_le_male: Walk: seam 5.3532585419961105; Run: seam 14.543563319298652; SitDown: foot gap -0.02126993574853444; Sit: foot gap -0.02405182033528828; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
- nq_le_female: Run: seam 14.595181166172624; Idle: ground gap; Walk: active n1Clip/mixer: Walk,Left: plant slide,Right: plant slide,ground gap; Run: active n1Clip/mixer: Run,Left: plant slide,Right: plant slide,ground gap; HARNESS/UNRESOLVED locator.click: Timeout 30000ms exceeded..
Gender sets=[{'look': 'hs', 'pass': True}, {'look': 'hsw', 'pass': True}, {'look': 'cn', 'pass': True}, {'look': 'le', 'pass': True}]; NQ errors=0, full NQ requests=8.
T1:
- nq_hs_male: Walk: seam 5.575491469449206; Run: seam 14.77342612944191; Sit: foot gap -0.024749223458428178; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hs_female: Run: seam 14.828642819483274; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hsw_male: Walk: seam 5.363619274252885; Run: seam 14.809070918314255; SitDown: foot gap -0.02061027158121605; Sit: foot gap -0.027337893452664963; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hsw_female: Run: seam 14.790632419649269; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_cn_male: Run: seam 15.321371678659396; SitDown: foot gap -0.026721426944700543; Sit: foot gap -0.030474606953655448; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_cn_female: Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_le_male: Walk: seam 5.3532585419961105; Run: seam 14.543563319298652; SitDown: foot gap -0.020973502702398363; Sit: foot gap -0.02373077399534177; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_le_female: Run: seam 14.595181166172624; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: active n1Clip/mixer: Phone,ground gap,gesture observations missing; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
Gender sets=[{'look': 'hs', 'pass': True}, {'look': 'hsw', 'pass': True}, {'look': 'cn', 'pass': True}, {'look': 'le', 'pass': True}]; NQ errors=0, full NQ requests=0.
T3-retry:
- nq_hs_male: Walk: seam 5.575491469449206; Run: seam 14.77342612944191; Walk: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Run: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hs_female: Run: seam 14.828642819483274; Walk: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Run: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hsw_male: Walk: seam 5.363619274252885; Run: seam 14.809070918314255; Walk: Left: plant slide,Right: plant slide,ground gap; Run: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_hsw_female: Run: seam 14.790632419649269; Walk: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Run: non-crossfade pop,Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_cn_male: Run: seam 15.321371678659396; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_cn_female: Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_le_male: Walk: seam 5.3532585419961105; Run: seam 14.543563319298652; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
- nq_le_female: Run: seam 14.595181166172624; Walk: Left: plant slide,Right: plant slide,ground gap; Run: Left: plant slide,Right: plant slide,ground gap; Phone: phone hand distance; classroom: sit hips/feet gap; city-bench: sit hips/feet gap,sequence missing SitDown.
Gender sets=[{'look': 'hs', 'pass': True}, {'look': 'hsw', 'pass': True}, {'look': 'cn', 'pass': True}, {'look': 'le', 'pass': True}]; NQ errors=0, full NQ requests=8.
T1 Phone/sheets recovery: 8 rows; original Phone peek không phải observation Phone. Original T1 sheets bị crop giữ ngoài tập sheet đủ thân. Recovery là partial/overall pass=false, không thay gate animation đầy đủ.
- nq_hs_male: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_hs_male_T1.png.
- nq_hs_female: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_hs_female_T1.png.
- nq_hsw_male: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_hsw_male_T1.png.
- nq_hsw_female: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_hsw_female_T1.png.
- nq_cn_male: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_cn_male_T1.png.
- nq_cn_female: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_cn_female_T1.png.
- nq_le_male: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_le_male_T1.png.
- nq_le_female: Phone False, {'pass': False, 'failures': ['phone hand distance'], 'nearFraction': 0}; sheet nq_le_female_T1.png.
Sheet đủ thân được copy thành E/anim/<key>_<gender>_<tier>.png; JSON sidecar ghi thứ tự clips/phases/front-side. image_review.json ghi từng ảnh đã xem. Offline Sit/SitDown/Stand không so floor0 như gameplay: seated floor/seat thực được đo trong runtime contact; các diagnostic foot-gap cũ của clip rời không thay observation đó.

Offline full Run seam của bảy bộ khoảng14.5–15.3°; nq_cn_female là ngoại lệ. Walk hs/hsw/le nam khoảng5.3–5.6°. Trượt chân offline đều trong ngưỡng nhưng không thay gate world plant trong game. File binary/số hash ở bảng trên xác định package; measurement location tools/char/nqo/runtime_motion.mjs:41–42. Không sửa rig, clip hoặc adapter trong job này.

## DRAPE và WEAR/map-wide

| Tier/look | Stretch max / gate | Kết quả |
|---|---|---|
| T3/nq_cn_male | 57.05 / ≤1.5 | FAIL |
| T3/nq_cn_female | 13.40 / ≤1.5 | FAIL |
| T3/nq_le_female | 117.25 / ≤1.5 | FAIL |
| T1/nq_cn_male | 54.48 / ≤1.5 | FAIL |
| T1/nq_cn_female | 13.40 / ≤1.5 | FAIL |
| T1/nq_le_female | 22.79 / ≤1.5 | FAIL |

Drape cn nam/nữ, le nữ kiểm Walk/Run/Sit ở T3+T1; hs mùa đông không áp drape. Chưa có body-only xuất/ship trong rel1; giữ Q2 DRAPE_FAIL. Crops thật và stretch edge/bind ở E/drape; chưa có manual penetration approval thì không chứng nhận FULL.

| Tier | Local looks | Remote scenes | Ride+off | NQ errors / full NQ paths | Kết quả |
|---|---:|---:|---|---|---|
| T3 | 8 | 5 | 8/8 | 0/8 | FAIL |
| T3 remote/far_instanced | — | dressed 0/8 | shirt 0/8 | — | FAIL |
| T1 | 8 | 5 | 8/8 | 0/0 | FAIL |
| T1 remote/far_row | — | dressed 0/8 | shirt 0/8 | — | FAIL |
| T1 remote/far_instanced | — | dressed 0/8 | shirt 0/8 | — | FAIL |
T3 local scope recovery: 8 look rows; street={'id': 'street', 'x': 562.6, 'z': 78, 'from': 'PANO_CAM', 'distanceToNq': 819.148557955149, 'cameraClearanceM': 4}; fatal=None.
T1 local scope recovery: 8 look rows; street={'id': 'street', 'x': 562.6, 'z': 78, 'from': 'PANO_CAM', 'distanceToNq': 819.148557955149, 'cameraClearanceM': 4}; fatal=None.
Original street (550,49) trong footprint Ga, nhiều ảnh bị tường che; không dùng để duyệt scope. Recovery chọn PANO_CAM đủ camera clearance2/3/4m, cách NQ≥300m; native640×1024 =2×320×512, camera3m quanh actor theo front/left/right/back, không đổi model/runtime. Render trực tiếp scene giữ geometry/material, không tuyên bố màu compositor từ crop. Partial scope không tự PASS map-wide.

Scope yêu cầu phải có review rõ right upper sleeve/logo, tag đủ dấu, white male chest/navy pixel predicate, pocket, stripes, cap/tassel/bow và ΔE00≤18 với concept đã duyệt. Chưa có đủ phép đo/review thì scopeVerdict trả FAIL; ảnh chụp không tự biến thành assertion PASS. VISUAL_REVIEW giữ CLAUDE_PENDING. Nhánh này không tuyên bố nghiệm thu màu/diacritics hay leg penetration khi chưa đủ bằng chứng.

## Pre-push và ảnh tour
`prepush.json`: {"rows": [{"name": "diag_A.log", "argv": ["node", "/Users/macstudio/hp-world-work/macq/wt/NQOE3/tools/diag.mjs", "--port", "65022", "--quality", "lite"], "cwd": "/Users/macstudio/hp-world-work/macq/wt/NQOE3", "seconds": 900, "started": "2026-11-14T18:15:55.993Z", "finished": "2026-11-14T18:16:09.942Z", "exit": 0, "signal": null}, {"name": "diag_B.log", "argv": ["node", "/Users/macstudio/hp-world-work/macq/wt/NQOE3/tools/diag.mjs", "--port", "65069", "--quality", "lite"], "cwd": "/Users/macstudio/hp-world-work/macq/wt/NQOE3", "seconds": 900, "started": "2026-11-14T18:16:09.943Z", "finished": "2026-11-14T18:16:24.029Z", "exit": 0, "signal": null}, {"name": "waterbfs_A.txt", "argv": ["node", "/Users/macstudio/hp-world-work/jobs-out/NQOE3/base/tools/waterbfs.mjs"], "cwd": "/Users/macstudio/hp-world-work/jobs-out/NQOE3/base", "seconds": 300, "started": "2026-11-14T18:16:24.029Z", "finished": "2026-11-14T18:16:24.362Z", "exit": 0, "signal": null}, {"name": "waterbfs_B.txt", "argv": ["node", "/Users/macstudio/hp-world-work/macq/wt/NQOE3/tools/waterbfs.mjs"], "cwd": "/Users/macstudio/hp-world-work/macq/wt/NQOE3", "seconds": 300, "started": "2026-11-14T18:16:24.363Z", "finished": "2026-11-14T18:16:24.688Z", "exit": 0, "signal": null}, {"name": "tour_B.log", "argv": ["node", "/Users/macstudio/hp-world-work/macq/wt/NQOE3/tools/tour.mjs", "--port", "65069", "--out", "/Users/macstudio/hp-world-work/jobs-out/NQOE3/tour/b"], "cwd": "/Users/macstudio/hp-world-work/macq/wt/NQOE3", "seconds": 1500, "started": "2026-11-14T18:16:24.689Z", "finished": "2026-11-14T18:18:53.216Z", "exit": 0, "signal": null}], "diag": {"pass": true, "failures": [], "classes": [], "js": []}, "water": true, "tour": true}
`image_review.json`: 114 records ảnh đã xem (kể cả flat copies cùng hash), trong đó 27 tour B; mỗi record ghi path/hash/nhận xét. A tour bỏ nếu đã sau T+120 theo spec. Diag A/B cùng root runtime tương ứng, waterbfs so sánh bỏ timings, debug vào E/water riêng; không dùng tmp của job khác.
Đã xem27/27 ảnh tour B. BVViệtTiệp/port/THCSNQ/THCSTP không thấy rõ target; NHNN/UBND/lake có che khuất bởi cây, QuanHoa có toast thoáng qua. Ghi nhận trong image_review.json; không gọi đây là duyệt hình hoặc quy kết regression khi không có A-tour control sau T+120. Pre-push PASS ở đây là command/diag/water và việc xem đủ ảnh, không phải visual approval.
Selector failure đối chứng A10 geometry hash: {'sameActual': True, 'sameExpected': True, 'sameFailureNames': True}; base_a10.log/candidate_a10.log/a10_base_comparison.json. Giữ oracle geometry vì task không đổi feature này; phân loại base/env trên BASE ghim.

## Findings — không sửa sản phẩm

- NQOD4R — js/net/remote_avatars.js:445–450 tạo near rig; T2M tải tám full NQ paths, cold programs222→223.5 vượt+1; T3 cold memory1215.78→1571.61MiB và p95 ratio1.0945 vượt gate. Repro: nqoe_cert --mode perf --tier 2m hoặc3 --root E/b --base-root E/base --out E/repro, dưới gpulock Metal; đọc perf.csv/reviewed.json theo từng pair, không lấy stand-in D4 làm số certified.
- NQOCQ2R — 16 GLB rel1 ở bảng hash, motion samples tools/char/nqo/runtime_motion.mjs:41 và motion.mjs:49–65: Run/Walk seam và drape vượt gate; tái hiện --mode anim/drape ở tier3/1, xem *_offline.json, *_frames.json và sheets/crops. Body-only cần package mới thực sự ship rồi pin/chứng nhận lại.
- NQOD1R — js/n1_character.js:792 bỏ SitDown khi seatOpts tồn tại; :494 đặt hông local .94 trong khi provider hạ group theo HIP=.86, tạo gap .08m trên ghế city. T1 frames xác nhận missing SitDown và hips-seat8cm. Repro --mode anim --tier1, đọc city-bench contact/sequence, không sửa motion trong certificate.
- NQOD3R — js/nq/interior/actor.js:3 HIP_CLEAR=.13; đối chiếu contact/sequence/feet từng row classroom với yêu cầu hips-seat0..3cm. Chỉ khẳng định defect khi row có observation, không gán lỗi từ Wave harness cho D3.
- NQOD4R — js/net/remote_avatars.js:668–710 cố ý chỉ marker ngoài nearLimit (20/32/45m), có nguy cơ không đáp ứng far-instanced shirt-by-look. Xem remote_far_instanced/remote_far_row và draw instance observations của WEAR; đây là xung đột với scope NQOE3, không tự sửa sang procedural body.
- Scope/ΔE00/tag/penetration hoặc stage thiếu observation là acceptance FAIL/UNPROVEN, không tạo approval từ attachment hay tự kết luận lỗi artwork khi chưa đo.

## Regression chọn lọc A4

`regression.log`: lượt A4 đầu exit1, 774 pass/1 fail/10 skip/0todo; lượt cuối regression_final.log chạy lại sau source freeze (summary bên dưới). glb_parts build plan fail giống BASE: 44 errors giống tuyệt đối (43 source-context + thiếu docs/gfx/sampler_budget.json), proof pages-base-comparison.json/base_glb_parts.log. Không sửa tools/source_text_context.mjs, pre_c2c_content.mjs, build_pages.mjs. Mười skip NQOD5 fixture có sẵn; test NQOE3 mới không skip. tests/npcqbpin_publish.test.mjs không tồn tại trên BASE/HEAD; argv vẫn giữ nhưng không tự xưng đã chạy tệp này.

Brand grep exit0, 0 hit. Hygiene/E10/NX225 95/95 sau intent-to-add. NQ14 oracle update 11/11; focused 22/22 trước khi thêm ca CLI inert. Final NQOE3 plain/preload 12/12. Selector dùng canonical primer, hash trùng MAC_ATTACH (selector-source.json), base cố định ee462eb7202feda643913b93744510ff133d7232, deadline5400s mỗi lệnh; chờ slot được giữ, không NO-GO vì slot. Existing browser tests chạy headless khi selector chọn; không full suite.
Final A4 summary: ℹ tests 786; ℹ pass 775; ℹ fail 1; ℹ skipped 10; ℹ todo 0.
```text
TEST_SELECT_INFO base=ee462eb7202feda643913b93744510ff133d7232 changed=10 selected=731/1812 full=no graph_ms=1745 parsed=5221 reparsed=5221
NQOE3 annotation: TEST_SELECT_INCOMPLETE — hard timebox cancellation; no final primer summary
```
JSON draft: 731 selected; full=False; actual run status=`selector.status.json` ghi process đã kết thúc, không đồng nghĩa suite hoàn tất. selection_unrun.json: v2/pages bị ngắt, server241 và các nhóm sau chưa chạy; không có dòng tổng kết pass/fail của primer. Không gọi đây là slot-wait failure. Các TEST_SELECT_DARWIN_SKIP là base/env, CI Linux chạy lại. Các selected failure khác chỉ phân loại base/env khi đối chứng BASE cùng assertion.
Selector controls: A10 và XB5 có actual/expected giống BASE (a10_base_comparison.json, xb5_base_comparison.json); NX86 bốn assertion và world1 ridge cũng đỏ ở BASE (base_nx86.log, base_ridge.log, selector_base_controls.json). Hai health world T1/T3 cùng unexpected404 horizon ở BASE với asset availability giống worktree thường (browser_base_comparison.json, base_env.json); không thay roots S đã dùng cho native. Đây là base/env, không phải lỗi NQO mới.
Sau oracle economy, selection_final.json chọn732/full=false so với731 ban đầu: thêm duy nhất tests/net/nx77_traffic_fixture_isolation.test.mjs; chạy riêng trong extra_selection.log. File economy đã chạy lại7/7 hậu sửa; macro selector đang/đã chạy trên snapshot cũ của oracle, nên lỗi cũ vẫn được giữ trong log, không xóa hoặc tự ghi thành PASS.

## Test oracles updated

Ủy quyền: MAC HOST RULES “TEST ORACLES OUTSIDE WRITE_SET”; Owner14/11 + ORCH14/11 23:35 và NQOE3 TASK1 bắt buộc live pin từ P0 sang rel1 S.

- tests/nq/nq14_tour.test.mjs:23: trước entry.assetsSha==live assetsSha; sau ==P0 literal cho48 golden lịch sử. Giữ bootErrors=0.
- :27 (BASE:26): trước manifestCheck(...).pass==true; sau errors phải đúng48 `assetsSha variant/scene` khi live khác frozen, hoặc[] khi trùng. Mọi lỗi khác vẫn đỏ.
- :29 (BASE:28): trước negative copy giữ pin frozen; sau chuẩn hóa bản sao sang pin sống trước khi chèn lỗi bootErrors/pin sai, để negative không xanh rỗng do mismatch đã có.
- :117 (BASE:116): trước {pass:true,errors:[]}; sau exact mismatch list như trên cho manifest48PNG. Giữ toàn bộ count/bytes/hash/dimensions.
- tests/net/economy_review.test.mjs:86: trước mọi assets/n2 đều vào nhóm16 oversize; sau loại riêng prefix assets/n2/nq_ của NQ_FILES. Giữ assert16 và toàn bộ split/byte/lite assertions của16N2. Cited NQOE3 TASK1/WRITE_SET yêu cầu NQ_FILES riêng, N2_FILES nguyên byte; tám NQ mới <25MiB nên không thuộc hợp đồng16N2 oversize. Selector đã nạp oracle cũ trước sửa; targeted hậu sửa ghi economy_after_oracle.log.
- tests/pages/nx300_static_pin.test.mjs:221 thuộc WRITE_SET: P0→S literal theo TASK1; part size24MiB giữ nguyên. Hai ca NQ14 đỏ trước,11/11 xanh sau.

## Incidental

Không có edit incidental. Ngoại lệ ngoài WRITE_SET: bốn hunks NQ14 và một dòng lọc N2 trong economy_review nêu trên.

## Vướng gì / tính gì / cần quyết gì

Vướng: performance, animation/drape và scope/map-wide chưa đủ điều kiện chứng nhận. Tính: giữ candidate pin sạch/registration + công cụ/test trong commit cục bộ để review, lưu raw và chuyển findings về gói R, không sửa runtime/asset ngoài phạm vi. Cần quyết: owner vận hành server ON + NQ_LOOK_ENABLED=true để map-wide; câu hỏi dưới18 của D4 vẫn chờ owner. Không bật public server hay deploy trong phiên này.

Checklist tiếng Việt docs/NQOE3_IPHONE_CHECKLIST.md theo iphone15promax-lan, URL LAN riêng/cổng phiên kiểm tra;16hàng HS/CựuHS×8look/gender gồm mùa đông. Walk/run/stand/sit/wave/phone, toggle+reload, phố>300m, xe+off, phòng NQ, thiết bị thứhai,10phút không iOS kick và benchFPS; cột T1 riêng. Chưa có iPhone thật: OWNER_PENDING; T1 emulation không thay iOS acceptance.

Rollback nếu owner bỏ ứng viên: ASSETS_SHA về P0, bỏ NQ_FILES, sinh lại assetsizes và hoàn NX300. Không di chuyển storage ref, không dùng pin2/route-F. Đây chỉ là hướng rollback, chưa push/deploy gì.

## A5 và tự rà soát

Scope audit/cleanup/commit ghi trong E/self_review.md. js/assets.js chỉ pin+NQ_FILES; N2/OVERSIZE nguyên byte; assetsizes generator; NX300 chỉ literal; glb_parts nguyên byte; KNOWLEDGE thêm12dòng,0removed trước5b. Server/content/css không đổi so BASE. Không evidence/PNG/GLB/CSV trong Git. BASE worktree riêng được gỡ sau các controls; report copy ở E phải byte-identical.

## NQOE3 (2026-11-15)

Kiểm rel1 ancestry/hash/diff trước GPU ngăn pin mang blob ngoài scope. Golden lịch sử giữ pin lịch sử, regression sống kiểm descendant/hash. Capture ground phải theo mặt vẽ footSurfaceY; menu quick và category là hai trạng thái. Token fixture cần refresh khi soak dài; gpulock Mac cần timeout rõ. Đo thiếu hoặc harness fail phải giữ riêng và chạy lại, không biến thành PASS hay finding sản phẩm.
NQO_PERF_T1: FAIL
NQO_PERF_T2M: FAIL
NQO_PERF_T3: FAIL
NQO_ANIM: FAIL
NQO_MAPWIDE: FAIL
DRAPE: BODY_ONLY_NEEDED nq_cn_male nq_cn_female nq_le_female (NQOCQ2 DRAPE_FAIL; body-only not shipped)
VISUAL_REVIEW: CLAUDE_PENDING
IPHONE_CHECK: OWNER_PENDING

STATUS: NO-GO: perf/anim/drape gates failed; far avatars absent; scope measurements incomplete; selector timebox incomplete
