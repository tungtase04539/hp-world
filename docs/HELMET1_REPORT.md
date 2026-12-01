# HELMET1 — mũ bảo hiểm của người đi xe

Base: `32ef7417e4f04e4e05337fb98557b674cb937056`. Nhánh: `mac/HELMET1`. Bản runtime cuối đã đóng gói: `09f70f9e2`; commit công cụ/bằng chứng: `966ef5559`. Không push, phát hành hoặc truy cập production.

## Nguyên nhân và tái hiện

Có hai lỗi độc lập trong helper mũ dùng chung:

1. Mũ gắn vào xương đầu là `InstancedMesh` một instance, ma trận instance là identity trong hệ tọa độ đầu. Nó thiếu `dyn/noCull`, nên `autoRegisterInstances` đăng ký như vật thể tĩnh ở gốc thế giới (0,0). Sau lần quét đăng ký và nhịp culler, camera cách gốc quá 700 m ở tier 3 / 300 m ở tier 1 làm `count=0`, `visible=false`, dù `helmetStatus().on=true` và socket vẫn bật. Vì vậy trang phục/head rebuild có thể tạo mũ hiện tạm rồi mất; không phải luật bật mũ ngẫu nhiên. Người chơi, N1 passenger và NPC skinned dùng cùng helper đều bị ảnh hưởng.
2. P1 NPC full/lite thực tế có trọng số Head cao nhất lần lượt 0,4821499 / 0,4572595. Không đỉnh nào đạt ngưỡng cũ 0,5, nên `attachHelmet` trả null; NPC P1 không có mũ ngay cả gần gốc. Hồi quy dùng chính GLB ở `ASSETS_SHA`, không thay asset.

Tái hiện bằng packaged dist, bàn phím E/W, nút Gọi/cất xe trên PC và nút xe bằng tap trên viewport điện thoại. QA teleport chỉ đổi địa điểm giữa lượt, không sửa trạng thái mount hoặc gắn mũ. Mỗi lượt chờ 2,5 s sau mount để culler có cơ hội chạy.

| Bộ 10 lượt local | Base | Bản sửa |
| --- | --- | --- |
| Tier 3 | Mất mũ lượt 7–10 tại Tam Bạc | 10/10 hiện khi ngồi; 10/10 tắt khi xuống |
| qaTier=1 | Mất mũ lượt 3–10, gồm khu trường và Tam Bạc | 10/10 hiện khi ngồi; 10/10 tắt khi xuống |

Lượt 3 bật đồng phục, lượt 4 tắt bằng UI thật; lượt 5 vào/ra hành lang trường; lượt 6 vào/ra shop `rb-20832`; lượt 8 đổi sang female bằng API rig. Lượt 1–5 ban ngày, 6–10 ban đêm. Đã chụp front/side/chase cho male-day và female-night ở cả hai tier. JSON ghi trạng thái uniform, indoor, N1 full/lite và mũ tại từng lượt. Cả base lẫn bản sửa đều có 0 page errors ở các bộ chứng minh hoàn chỉnh.

Hai client độc lập, WebSocket/PGlite localhost, chạy 10 lần mount/dismount mỗi tier và reconnect rồi mount lại. Client thứ hai nhìn thấy người lái. Remote driver ở base vốn đã dùng helmet ghép trong motorcycle kit và không bị lỗi culler này; bản sửa giữ đường vẽ đó. Remote N1 passenger/bicycle rig được kiểm qua API thực trong Node, gồm leave/re-enter và dismount. Không thêm trường protocol.

Đã đọc lifecycle ride/dispose, async N1, outfit/gender/LOD, uniform override, indoor và reconnect. Respawn/remount giữ cùng actor hoặc tạo rig qua helper hiện có; không thêm handler riêng. Không thực hiện riêng một tình huống chết/respawn qua trình duyệt.

Cặp ảnh đầu và nguyên nhân đã ghi lúc 22:12 ICT, trong khoảng 14 phút đầu: [HELMET_NOTE.txt](/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/HELMET_NOTE.txt), [ảnh đầu trước/sau](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/first-before-after.png).

## Quy tắc và thay đổi

`js/shared/helmets.js:wearsHelmet` tiếp tục là predicate chung: đang ngồi, loại xe hai bánh, vai trò driver/passenger, không ở indoor. Những xe đạp đã có mũ giữ hành vi cũ; cyclo/car/boat không nhận mũ. Các caller N1/NPC hiện có đã lưu trạng thái ride và gọi lại helper khi head/outfit/LOD hoàn tất tải. Không sửa byte N1 hoặc NPC4.

`js/helmet.js` đặt cờ động, đo skinWeight đã normalize đúng, thêm fallback riêng khi tập đỉnh Head rỗng (phần trên khớp đầu, trong 12 cm trên cùng), tạo shell/visor/chin strap tự dựng. Tóc baked được ép vào vỏ bằng position attribute có thể phục hồi; hat/cap rời, kể cả gắn muộn, được cất và trả lại visibility cũ khi xuống xe/dispose. Mũ tháo đơn giản, không thêm vật thể cất trên xe.

`js/rider_gear.js` gom các socket đang bật vào một instance batch mỗi scene/LOD. Nó giữ transform đầu, visibility của toàn bộ ancestor, camera layer và material xe hiện có; mesh socket không phát sinh draw riêng. Async gắn vào scene, chuyển scene và dispose có vòng đời rõ ràng. Không sửa static-culler toàn cục.

Bốn màu mặc định của mũ mới: trắng ngà, đen than, xanh đậm, xám. FNV seed từ actor UUID giữ màu local trong phiên; NPC giữ seed có sẵn; remote N1 dùng netId hiện có. Màu helmet đã trang bị trong wardrobe vẫn được ưu tiên. Các mesh/atlas helmet đã ghép sẵn của remote driver và traffic xa giữ hình/palette hiện có.

## GPU, ngân sách và frame time

GPU ghi nhận: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Toàn bộ công cụ HELMET1 chụp/đo GPU chạy qua `node tools/qa/gpulock.mjs run -- ...`. Tier 3: 1280×720; qaTier=1: 430×932 với touch/mobile viewport. Đây là profile điện thoại trên GPU Mac, không phải phép đo phần cứng điện thoại.

| 60 instance mũ, chỉ tính mũ | Base T3 | Sau T3 | Base T1 | Sau T1 |
| --- | ---: | ---: | ---: | ---: |
| Tam giác / mũ | 572 | 156 | 82 | 78 |
| Tổng tam giác | 34.320 | 9.360 | 4.920 | 4.680 |
| Draw calls | 60 | 1 | 60 | 1 |
| CPU render-submit p50 / p95 (ms) | 0,8 / 1,1 | 0,7 / 1,0 | 0,8 / 1,1 | 0,7 / 1,1 |

[budget.json](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/budget/budget.json) dùng 60 socket qua đúng helper/owned-geometry path; không tính geometry cơ thể hay coi CPU submit là GPU timestamp. Hồi quy NPC4 dùng builder thật với 8 driver + 8 passenger mỗi tier; packaged street kiểm ít nhất 8 người thực, gồm P1, không chèn người giả.

180 RAF tại cùng chặng Tam Bạc, mounted/night, không khóa traffic:

| Profile | Frame p50 / p95 base → sau (ms) | NPC rider CPU p50 / p95 base → sau (ms) |
| --- | --- | --- |
| Tier 3 | 16,6 / 22,0 → 16,3 / 22,9 | 0,1 / 0,2 → 0,1 / 0,2 |
| Tier 1 | 16,3 / 22,0 → 16,1 / 21,5 | 0,0 / 0,1 → 0,0 / 0,1 |

Đây là mẫu mô tả trên máy chia sẻ, không khẳng định chênh lệch nhỏ có ý nghĩa thống kê. JSON lưu cả `__hp.tier`, `__hp.gpu` và NPC stats.

## Bằng chứng cuối

[Index JSON của sáu bộ chứng minh cuối](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-proof.json) kiểm đủ lượt, helmet on/off, reconnect và 0 errors trước khi ghi.

- [Local T3: 10 đầu trước/sau](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier3-local-ten-mounts.png), [local T1](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier1-local-ten-mounts.png).
- [Remote T3: 10 lượt](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier3-remote-ten-mounts.png), [remote T1](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier1-remote-ten-mounts.png).
- [8 NPC T3](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier3-eight-npc-heads.png), [8 NPC T1](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/final-tier1-eight-npc-heads.png).
- Street ngày/đêm: [T3 ngày](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/after-final-street/tier3-eight-day.png), [T3 đêm](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/after-final-street/tier3-eight-night.png), [T1 ngày](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/after-phone-final-street/tier1-eight-day.png), [T1 đêm](/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/after-phone-final-street/tier1-eight-night.png).
- Raw cuối: `after-final/capture.json`, `after-final-network/network.json`, T3 row trong `after-final-street/street.json`, T1 trong `after-phone-final-street/street.json`. Tất cả các row được dùng: 0 page errors, 0 failed responses.

Ảnh strip chỉ ghép/cắt từ frame thật. Street dùng vị trí tự nhiên của traffic, tạm dừng mô phỏng để chụp tĩnh và đổi camera; không đổi vị trí rider. Một lần chọn cụm T1 sớm lấy agent chưa có road-height tạo pose không hữu hạn trong QA; đã sửa công cụ chọn agent initialized, chạy lại đủ 8 và dùng bộ T1 cuối riêng. Những lần QA thất bại trung gian được giữ lại, không tính là bằng chứng đạt.

Build chỉ dry-run: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Base được lưu tại `E/dist-before`; candidate dùng cùng lệnh với `--out E/dist-after` vì receipt không cho ghi lại đường dẫn đã đóng dấu. Candidate cuối có 4.642 files / 1.374,2 MB, commit runtime 09f70f9e2. Không chạy wrangler thật, không thay build policy.

## Kiểm thử

13 test mới: `helmet1_rider_gear` (9), `helmet1_npc` (2), `helmet1_npc_assets` (2). Tất cả đạt cả `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`. Test tự import register ở statement đầu. Trên pinned base: lần lượt 8/9, 2/2, 2/2 đỏ ở cả hai mode; test protocol/N1 không đổi vẫn xanh. Bao phủ culler thật, state on/off, hat muộn, normalized weights, deterministic màu/wardrobe, async/outfit/gender/LOD, passenger re-entry, P1 thật và 60 instance.

Các file liên quan được chạy từng file, cả hai mode: 122 lượt / 55 file khác nhau (có lặp giữa nhóm vehicle, remote, census); 99 lượt xanh. 21 lượt plain đỏ do 16 file net cũ import bare `three` mà không tự preload, giống base; mọi lượt preload của chúng xanh. Hai lượt NX20 đỏ do G5b snapshot lệch floating point arm64 `-0.7253087079993067` so với `-0.7253087079993069`; chạy assertion gốc trên base cho đúng chênh lệch này. Không sửa oracle NX20 để làm xanh.

Selector bắt buộc chạy với timeout 5.400 s, pinned base, không chạy full suite. Đã chờ slot 1.067.120 ms; không coi thời gian chờ là lỗi. Sau hàng đợi và fixture I1e bị treo trên Darwin, thêm một cửa sổ tiếp tục có giới hạn 1.800 s cho đúng selector đang chạy. Chỉ pause/resume watchdog gốc của phiên; watcher mới có timeout riêng. Ancestry/cwd trước từng signal và thời điểm được lưu trong `logs/selector-deadline-extension.json`; không chạy lại selector hoặc full suite.

`TEST_SELECT pass=8752 fail=45 files=773 ms=4889520 skip=59`

Selector đã chạy hết 773 file (774 được chọn, 1 Darwin skip), gồm 5 nhóm. Đây là kết quả raw: 24 file đỏ; 3 file đã sửa nguyên nhân và chạy lại xanh cả hai mode (census, D9I harness, NPCM ray probe), 21 file còn lại có cùng lỗi trên pinned base như bảng dưới. Không tuyên bố selector raw xanh. Graph khởi đầu dùng 5 file tracked thay đổi; các file thêm sau đó được bao phủ bằng 122 lượt related-file, 13 test mới và lần chạy riêng NPCM.

Watcher ghi selector hoàn tất lúc 2026-11-19T16:45:07.294Z rồi resume watchdog. Wrapper timeout cũ trả 124 do đã qua mốc 5.400 s, sau khi selector ghi đầy đủ dòng tổng kết; watcher kết thúc 0. Không còn watchdog bị pause. Log cuối và danh sách 24 file được giữ trong `logs/test-select.log` / `logs/selector-final.json`.

Các lỗi selector được phân loại theo lần chạy lại riêng/base:

| File | Phân loại |
| --- | --- |
| i18n/nx131_js_scan | base/env: cùng 53 newFindings, JSON/fingerprint giống hệt base; không có finding mới do HELMET1 |
| pages/build_pages | base/env: asset CDE 10.650 byte khác ledger 42.648; replay đúng assertion :263 từ Git blobs của pinned base cho cùng lỗi |
| pages/cifix112_registered_school_oracles | base/env: replay guard sign include cũ, cùng assertion count 0/1 trên base cả hai mode |
| nq/nqoe_cert | base/env: hash nq_hs_female.glb đã khác pin trên base; cùng actual/expected |
| nqo/nqoc_build | base/env: remoteSoleMatrices không được đưa vào evaluator của fixture; cùng ReferenceError trên base cả hai mode |
| server/test/srvimg_image | base/env: image thiếu content/traffic/hvt_turnaround.json, js/hvt_turnaround.js và js/lm/cau_hoang_van_thu_turnaround.js; cùng 3 file thiếu trên pinned base cả hai mode |
| server/test/nx140_gateway_seq_fuzz | base/env: child-rss-ceiling ngay resource-baseline, không handler/log faults; giống base cả hai mode |
| server/test/m4_settle | base/env: assertion reward nhận 12.000, mong 10.000; giống hệt base cả hai mode |
| server/test/i1e_internal | base/env: /proc/self/task/<pid>/children không tồn tại trên Darwin; cùng ENOENT trước khi fork, cả hai mode trên base |
| server/test/i1a_economy | base/env: fixture mkdtemp tại /work/i1a-restart- nhưng Mac không có /work; cùng ENOENT cả hai mode trên base |
| npcm/variants | Probe ray giả định mesh vẽ riêng; đã thích nghi theo HELMET1 §2/3, giữ toàn bộ assertions; 15/15 cả hai mode |
| lm/m2l2_baodai | base/env: fixture overlay thiếu các JSON content dùng bởi landmark; cùng lỗi trên base cả hai mode |
| e10_hermetic_census | Thiếu khai báo 2 input mới; đã thêm incidental, cả hai mode xanh |
| nx86_mackit_negative_fixture | base/env: Darwin không có prctl; cùng 4 assertion trên base |
| ring_a_ne, ring_a_sw | base/env: SHA của js/bridges.js không đổi đã khác pin trên base |
| v2/d9i_ingest | Lỗi harness Git tạm thời, đã sửa môi trường runner; cả hai mode xanh |
| v2/i1e_activation | base/env: processRows đọc /proc trên Darwin; base tái hiện cùng subtest đỏ/hang |
| v2/nx07_migration_scope, v2/nx75_migration_fixture_lifetime | base/env: supervisor yêu cầu Linux /proc + prctl |
| v2/nx76_phone_fixture_ownership | base/env: /opt/box/game-shot.mjs không tồn tại trên Mac |
| pages/cifix116_cultural_sign_manifest, pages/rgclean3b_slice, pages/rgclean3d_slice | base/env: exact reviewed sign include có count 0 thay vì 1 ngay trên base; cùng assertion ở cả hai mode |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: selector tự bỏ fixture /proc theo quy tắc Mac; CI Linux chạy lại. Không dùng skip này để bỏ test của HELMET1.

Lỗi harness đã khắc phục: bản đầu `regress.mjs` truyền GIT_DIR cho test fixture tạo repository riêng, làm shared core.bare tạm thành true. Đã phục hồi false, bỏ cả bốn Git override khỏi môi trường con, tạo base .git riêng và chạy lại các checks bị ảnh hưởng; branch/refs vẫn đúng, không đặt core.worktree. D9I xanh sau khắc phục. Không phân loại lỗi harness này là base/env. Fixture I1e cần cleanup PID trên Darwin; các signal đã thực hiện đều có audit ancestry/cwd của phiên trong log, không signal theo tên/port.

Syntax ESM của toàn bộ JS/MJS thay đổi, `git diff --check`, kiểm js/main.js đúng 1798 dòng và N1/NPC4/protocol/server không đổi: đạt. Logs được sao lưu ở `jobs-out/HELMET1/logs`.

## Incidental

`tests/e10_hermetic_census.test.mjs:16` thêm row cho test P1 mới đọc GLB published qua offline Git; `:17` thêm row cho fixture N1 sẵn có nay có importer NPC-builder mới. Tổng 2 dòng ngoài WRITE_SET, chỉ khai báo hợp đồng input do file mới; không đổi assertion logic.

## Test oracles updated

`tests/npcm/variants.test.mjs:97`: trước `const hits = ray.intersectObject(helmet);`, sau `const hits = []; helmet.raycast(ray, hits);` (thêm comment provenance ở dòng 96). Quyết định HELMET1 §2/3 yêu cầu instanced/merged, không có draw riêng cho từng rider; source socket vì vậy ở layer 0 và Raycaster mặc định bỏ qua. Probe mới xét trực tiếp đúng geometry/matrix đó. Giữ nguyên mọi assertion sphere, ray intersection, vertex compression, hat và phục hồi position. Hai test cũ xanh trên base, đỏ ở candidate vì 368 ray bị layer filter bỏ qua; sau sửa probe, cả 15 test NPCM variants xanh ở cả hai mode. Không re-pin N1/NPC4 hoặc file hash-pinned.

## Phạm vi còn lại / NOT DONE

Không có phần sửa lỗi mất mũ còn dang dở. Chưa làm death/respawn bằng input trong browser riêng; đã đọc lifecycle và kiểm rebuild/re-entry/remount. Không dựng lại hình/palette của helmet đã ghép sẵn trong remote-driver/far-traffic kit: đồng nhất palette/chin strap ở các LOD đó cần mở rộng sửa builder/shader chung và bằng chứng. Phần cosmetic này NOT DONE trong đợt hotfix; rule hiện mũ đã đúng ở base và được kiểm lại. Không có phép đo trên thiết bị điện thoại vật lý. Không cất mũ trên ghế/gương khi xuống xe (task cho phép tháo đơn giản).

## Commit

- a595fec78 — giữ mũ qua culler, gom lượt vẽ, hồi quy ban đầu.
- 9b3f0364d — hat gắn muộn và công cụ chứng minh.
- 4ae7c3ca8 — màu ổn định theo session/remote identity.
- 09f70f9e2 — sửa fit P1 dùng GLB thật.
- 966ef5559 — công cụ/bằng chứng cuối, census incidental, KNOWLEDGE append.
- c00a4b7e6 — cập nhật probe ray của oracle NPCM theo batching, 15/15 cả hai mode.

STATUS: GO
