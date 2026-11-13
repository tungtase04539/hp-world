# NPCQFIXF — bảo vệ NPC lite và chặn nâng cấp full gây tải lại

Kết quả: NO-GO. Bản sửa chặn churn và bảo vệ clone đầu tiên trong test hermetic, nhưng chưa đạt cổng hình ảnh A4 và chưa đo đủ năm cặp perf A6. Không dùng các lỗi base/env làm lý do duy nhất cho NO-GO.

## Revision, phạm vi và môi trường

- Pinned BASE: abfe84ddc2d36fc755f8031f568b5de031daab5f. Mọi so sánh dùng SHA này; không dùng local noibo.
- Lệnh khởi đầu git merge --no-ff fix/NPCQFIX trả already up-to-date vì ref đó trỏ sai nội dung (194f5a7…). Đã xác định commit NPCQFIX thật 18ecc9339b010d7e448f3f1333c69cfd3457bb90 trên mac/NPCQFIX và merge vào nhánh riêng, merge SHA 1f5641d29a1fdaabaf96d359e6a9750210594f0a. Sau đó cả hai precondition file đều có.
- Commits code: 7156ce6c1cb10d36fa4e7520665fe0dd4aaea462 (cache/clone) và f04d039b5b76f7a4e9e4d7da06db951e0dd956cf (T3-only warm-up + final 20-test fixture), trên mac/NPCQFIXF. SHA-256 js/npc4.js cuối: 746831d00ea00cddc7c467e1434fdfe903465cad06b6943b9aab267467b8a132.
- Evidence E: /Users/macstudio/hp-world-work/jobs-out/NPCQFIXF. Tài liệu này được sao nguyên văn sang E/NPCQFIX_REPORT.md và E/NPCQFIXF_REPORT.md.
- Native arm64 macOS, Node v24.22.2, Apple M5 Ultra. GPU thực: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Mọi boot GPU dùng openGame/gpulock, một Chrome, serial, --use-angle=metal. Không có SwiftShader/D3D11.
- T3: quality=full và __hp.tier=3. T2: qa=1&qaTier=2 và tier=2. T1: qa=1&qaTier=1&quality=lite và tier=1. JSON thực nghiệm giữ root, URL, tier và gpu.
- Không cài đặt, tải mạng, sửa asset/content hoặc deploy/push. QA chỉ phục vụ GLB/audio từ object Git đã có ở local (pin asset 0120be106238e95d8db230ce960061a1defa15ec), không ghi vào asset tree. Symlink node_modules trong detached BASE dùng thư viện đã cài, không install.

## Cách sửa

Giữ Mode N: full chỉ trong near ring với hysteresis 4 m, và chỉ nâng khi có sẵn headroom. Headroom tính atlas, resident templates, pending decode, cache slots và lite twin cần giữ. npc4FullRoom không evict để nâng full. Sau một skip/yield, actor và template base/look phải chờ ít nhất 5,000 ms. Kích thước full thực tế được ghi nhớ nếu ước lượng ban đầu thiếu.

Nguồn có actor tham chiếu, nguồn chờ clone đầu tiên, pending template và lite twin của full đang hiện đều được bảo vệ. npc4YieldFullSkins chỉ bỏ full không còn tham chiếu, đã resident ít nhất 5 s. Optional upgrade không được đẩy một lite body khác ra khỏi cache và không cộng memoryDeferred. Telemetry tách upgradeSkipped khỏi actorDeferred; memoryDeferred giữ nghĩa actor thực sự bị hoãn.

Giữ nguyên sửa distortion đã nhập từ NPCQFIX: chỉ unnamed full dùng head scale đồng nhất, hair smoothstep và cloth mask liên tục. Named và T0/T1 vẫn dùng đúng công thức BASE. Sau witness T3 Δ1, sửa đúng ba dòng warmupVariants/prefetchWarmup: T3 dùng full URL/key/useLite=false; T0/T1/T2 giữ lite. Test gfx_xb2c_warm_sources không sửa.

## Findings 1–8

| Finding | PASS/FAIL | Kết quả / evidence |
|---|---|---|
| 1. T2 reload churn | PASS | Test 30 s: 10→10 loads, 1 load mỗi actor/source, 750 frames, 9 unnamed actors (8 near mỗi frame) và 1 rider; final native numbers ở bảng A5. Old real scene: opera 9→81, traffic 531→2144. |
| 2. Deferred / rider mất model | PASS | Pending-first-clone, underestimated decode và hai biên yield đều green; native sampled maxima so với BASE ở bảng A5. Upgrade skips không cộng actorDeferred/memoryDeferred. |
| 3. Failing-first fixture | PASS | Imported NPCQFIX: 15 pass / 5 fail; pre-edge: 17 pass / 3 fail; pre-warm: 19 pass / 1 fail; final: 20 pass / 0 fail / 0 skip, plain và preload. |
| 4. A5 ABBA + first-full programs | PASS | Final T3 / unchanged-T2-path ABBA coverage đủ. Body/deferred gate PASS; first-full program gate PASS. |
| 5. A6 perf five pairs | FAIL | Cả hai lần đo thật dùng 2,400 s/tier, exit 124, mỗi tier chỉ 1/5 complete pair; T3 triangles và T2 GPU memory vượt cap, kể cả một số BASE rows. |
| 6. A4 crops | FAIL | 14/24 planned T2/T3 pairs; chỉ hai T3 P6 walker pairs đạt cả face/hair/hem. Lite shards, occlusion và missing captures được giữ nguyên là FAIL. Rider restoration auxiliary PASS. |
| 7. Full selector execution | PASS execution / FAIL clean gate | 415 selected files, full=false. Footer 4230 pass / 35 fail / 34 skip. 34 failures reproduced on pinned BASE; one TAL failure did not reproduce on retries. Full selector root group predates final two-line edge correction; final targeted gates rerun, including conditional T3 warm-up. |
| 8. Cleanup | PASS | Removed this job detached E/base worktree; no live test/Chrome fixtures have cwd in this worktree or E. Codex ancestor processes remain running and are excluded by ancestry. Exact owned PID cleanup logs retain ancestry, birth and cwd proof; no process-name/port signals. |

## A0–A3: contract, census và test đỏ trước

A0: đọc CLAUDE.md, phần KNOWLEDGE.md liên quan NPC4/asset/QA/GPU, diagnosis NPCQ và A22G attachment recipes/ledger. requires.json kiểm 16/16 REQUIRES/REQUIRES_NOT trên git show pinned BASE. Không đọc hoặc tổng hợp final_gate.log. A1: census.txt từ git grep trên pinned BASE; không sửa existing tests hoặc tools.

| Test nguồn | Lệnh / log | Pass | Fail | Skip |
|---|---|---|---|---|
| Imported NPCQFIX 18ecc… | NPCQFIX_SOURCE=E/npcqfix-before.js node --test tests/npc4_npcqfix.test.mjs; base-red.tap | 15 | 5 | 0 |
| Pinned BASE | NPCQFIX_SOURCE=E/pinned-base.js; pinned-base-red.tap | 6 | 14 | 0 |
| Pre-edge fixed source e43b4df… | edge-red.tap | 17 | 3 | 0 |
| Pre-warm source b6cae086… | warm-red.tap (T3 full warm source expectation red) | 19 | 1 | 0 |
| Final source, plain | node --test --test-concurrency=1 tests/npc4_npcqfix.test.mjs; final.tap | 20 | 0 | 0 |
| Final source, preload | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc4_npcqfix.test.mjs; final-preload.tap | 20 | 0 | 0 |
| 16 named regressions, final | regression-final.tap | 88 | 0 | 5 inherited |
| 16 named regressions, pinned BASE | regression-base-final.tap | 88 | 0 | 5 inherited |

Các lần đỏ đều là assertion failures có nghĩa, không phải SyntaxError, timeout hoặc skip. Harness dùng real THREE và sliced production code, catalog L/ và F/, graded skin weights, fake clock và limit 64 MiB. Statement đầu tiên tự import tests/net/register.mjs; repo imports động sau đó. Test mới không dùng browser/GPU. 30 s bắt đầu sau baseline clone warmup và kiểm mọi body ở từng frame mô phỏng. Sau selector, stress fixture được siết thành explicit assertion tám unnamed near actors mỗi frame trong chín identities; đã chạy lại cả final plain/preload và cả ba red-source snapshots, số pass/fail trong bảng là lần mới nhất.

Đã phát hiện thêm race đúng mốc 4,999→5,000 ms: yield đã giải phóng byte/cache slot nhưng caller vẫn hoãn body vì tiếp tục tìm unused source. Hai test mới đỏ trước, hai nhánh requestBase được sửa để kiểm lại room. Đây là sửa muộn lúc 16:52:35 UTC (sau feature-stop T+100), được công khai như một lệch lịch. Cache-fix hash b6cae086… có A4 FINAL và đủ T2/T3 ABBA sau sửa biên. T3 first-full sau đó ghi 211→212 (Δ1, first-full-warm-required.json), nên áp dụng nhánh warm riêng T3 lúc 17:27 UTC, hash cuối 746831d0…. Chạy lại A5 T3 sau warm; T2 ABBA vẫn mang hash b6cae086 vì ba nhánh warm mới có cùng URL/lite/key khi tier=2, được test thứ 20 chứng minh. Không gọi T2 hay A4 captures là exact-final-hash rerun. A6 và selector root group trước đó cũng không được gán cho hash cuối.

## A4: hình ảnh, metadata và giới hạn

Cố định seed 314159, time=10, timefreeze=1, weather=clear, camera/FOV giống A/B, chest height 1.2 m, frontal yaw, khoảng cách 3/10 m. Dùng ledger cho traffic identities, giữ natural identities/production admission, không ép full hoặc đổi người để kiếm ảnh đẹp. P6 crowd chọn theo thứ tự deterministic có ray clearance; trường hợp không có model hoặc vẫn occluded được ghi FAIL. Source hash từng FINAL capture là b6cae086… (sau cache/edge fix, trước warm riêng T3); warm-only change không sửa admission hoặc geometry nhưng không recapture để giả thành hash cuối.

coverage.json liệt kê đủ 24 planned T2/T3 pairs: 14 có cả hai ảnh, 10 thiếu. Thêm 3 T1 pairs và 3 BASE reruns: tổng 37 raw PNGs tự nhiên, cộng hai rider restoration frames riêng. Named tour_nu, P6crowd2 ở cả hai tier và T2 P6 walker không có paired model; thiếu 10 pairs. Những ca thiếu không bị lọc khỏi index.md. crops 200% nearest-neighbor, review-01…09 và self_review_images.md ghi PASS/FAIL từng face/hair/hem.

| Tier | Actor / distance | BASE URL | FINAL URL | Tris A→B | Pieces B | Map B | Metadata |
|---|---|---|---|---|---|---|---|
| 1 | P3walker 3 m | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849→1849 | 284 | 512×512, 512×512, 512×512, 12×12 | PASS |
| 1 | P6crowd0 3 m | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850→1850 | 236 | 512×512, 256×256, 256×256, 12×12 | PASS |
| 1 | rider 3 m | assets_lite/npc4_P3_l0_f0.glb | assets_lite/npc4_P3_l0_f0.glb | 1849→1849 | 284 | 512×512, 256×256, 256×256, 12×12 | PASS |
| 2 | P3walker 10 m | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849→1849 | 284 | 512×512, 512×512, 512×512, 12×12 | FAIL |
| 2 | P3walker 3 m | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849→1849 | 284 | 512×512, 512×512, 512×512, 12×12 | FAIL |
| 2 | P6crowd0 10 m | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850→1850 | 236 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 2 | P6crowd0 3 m | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850→1850 | 236 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 2 | rider 10 m | assets_lite/npc4_P4_l0_f0.glb | assets_lite/npc4_P4_l0_f0.glb | 1850→1850 | 240 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 2 | rider 3 m | assets_lite/npc4_P4_l0_f0.glb | assets_lite/npc4_P4_l0_f0.glb | 1850→1850 | 240 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 3 | P3walker 10 m | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849→1849 | 284 | 512×512, 512×512, 512×512, 12×12 | FAIL |
| 3 | P3walker 3 m | assets_lite/npc4_P3_l2_f0.glb | assets_lite/npc4_P3_l2_f0.glb | 1849→1849 | 284 | 512×512, 512×512, 512×512, 12×12 | FAIL |
| 3 | P6crowd0 10 m | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850→1850 | 236 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 3 | P6crowd0 3 m | assets_lite/npc4_P6_l0_f0.glb | assets_lite/npc4_P6_l0_f0.glb | 1850→1850 | 236 | 512×512, 256×256, 256×256, 12×12 | FAIL |
| 3 | P6walker 10 m | assets_lite/npc4_P6_l1_f0.glb | assets/npc4_P6_l1_f0.glb | 1850→6742 | 1 | 1024×1024, 1024×1024, 1024×1024, 12×12 | PASS |
| 3 | P6walker 3 m | assets_lite/npc4_P6_l1_f0.glb | assets/npc4_P6_l1_f0.glb | 1850→6742 | 1 | 1024×1024, 1024×1024, 1024×1024, 12×12 | PASS |
| 3 | rider 10 m | assets_lite/npc4_P2_l0_f0.glb | assets/npc4_P2_l0_f0.glb | 1849→6606 | 1 | 1024×1024, 512×512, 512×512, 12×12 | PASS |
| 3 | rider 3 m | assets_lite/npc4_P2_l0_f0.glb | assets/npc4_P2_l0_f0.glb | 1849→6606 | 1 | 1024×1024, 512×512, 512×512, 12×12 | PASS |

Pieces đo bằng connected components sau weld vertices với relative tolerance 1e-5 trên GLB local, không suy từ số meshes. P6 lite 236 pieces/1,850 tris; full 1 piece/6,742 tris. P3 lite 284 pieces/1,849 tris; số pieces theo phương pháp này khác con số chẩn đoán cũ, cả method và raw data được lưu asset-metadata.json.

Self-review: T3 P6 walker full ở 3 và 10 m PASS face/hair/hem (6 crops). Các lite P6/P3 còn shard/gap; T3 P3 bị vật khác che; T3 rider full nhưng mặt hạ khỏi face crop, mũ che hair, xe che hem: FAIL, không dùng để chứng minh quality. T2 crowd 3 m còn subtitle overlay trong hem: FAIL. Không tuyên bố owner/visual approval.

T1 body MAD A/B (0..1): P3 0.00184809, P6 0.00297668, rider 0.00410542, đều ≤2/255=0.00784314 và cả ba visible URL lists bằng BASE. Body control PASS. Rider face 0.00881878 và hair 0.01320030 vượt tolerance nhỏ hơn: ghi FAIL ở review, không giấu bằng body average. Named unchanged visual pair UNMEASURED do target không có model.

Rider regained-model auxiliary: PASS. Original imported NPCQFIX rider had no model after 91 loads; final rider visible on lite after 10 loads, resident 58.667/64 MiB. Đây là controlled first-clone pressure fixture với chín off-camera lite residents/ba looks, real GLBs và production closures. Tách khỏi natural A4/A5 và không coi lite restoration là full-quality PASS. Xem shots/restored-rider.json, restored_rider_* PNGs, 200% crops và self_review_restored.md; lần đầu setup thiếu natural look identity được giữ trong capture.log, sau đó fixture dùng explicit three-look pressure identities.

## A5: final-source native ABBA

12 boots T2 (ABBA×3) và 4 boots T3 (ABBA×1), mỗi boot opera và traffic-on 30 s sau 8 s settle, samples mỗi 500 ms; A/B = pinned BASE/final. Đây là sampled visibility, khác với per-frame assertion ở test hermetic. Coverage gồm final T3 hash và T2 path tương đương được test: PASS. Early e43b4df measurements được archive riêng ở pre-edge-crowd và không dùng làm final table.

| Tier | View | Runs A/B | Terminal loads median A/B | Max actor noModel A/B | Max rider noModel A/B | Deferred median A/B | Max B NPC texture / limit MiB | FPS mean A/B | FPS p1 A/B |
|---|---|---|---|---|---|---|---|---|---|
| 2 | opera | 6/6 | 9.5 / 10.0 | 0 / 0 | 0 / 0 | 0 / 0 | 62.667 / 64 | 60.04 / 60.03 | 59.52 / 59.52 |
| 2 | traffic | 6/6 | 11.5 / 12.0 | 0 / 0 | 0 / 0 | 0 / 0 | 60.667 / 64 | 60.03 / 60.02 | 59.52 / 59.52 |
| 3 | opera | 2/2 | 11.0 / 14.0 | 0 / 0 | 0 / 0 | 0 / 0 | 92.667 / 96 | 60.03 / 60.04 | 59.52 / 59.52 |
| 3 | traffic | 2/2 | 13.0 / 16.0 | 0 / 0 | 0 / 0 | 0 / 0 | 92.667 / 96 | 60.02 / 60.03 | 59.52 / 59.52 |

| Tier | View | Observed first-full program count | Null boots / B boots | Median upgradeSkipped | Source |
|---|---|---|---|---|---|
| 2 | opera | 213→213 (Δ0), 209→209 (Δ0) | 4 / 6 | 24.5 | b6cae0868388 (T2 path unchanged) |
| 2 | traffic | 213→213 (Δ0), 209→209 (Δ0) | 4 / 6 | 54 | b6cae0868388 (T2 path unchanged) |
| 3 | opera | 211→211 (Δ0) | 0 / 2 | 13.5 | 746831d00ea0 (final T3) |
| 3 | traffic | 211→211 (Δ0) | 0 / 2 | 45.5 | 746831d00ea0 (final T3) |

Null không được biến thành zero: boot không quan sát được full actor giữ nguyên null. Cổng first-full yêu cầu ít nhất một witness thật cho mỗi tier/view và mọi witness có số đều Δ0. Witness đầu boot được giữ trong cả hai view của cùng boot, không đếm thành hai sự kiện độc lập. Pre-warm T3 có witness 211→212 (Δ1), nên đã warm full P1/P2 chỉ ở T3 và dùng template key :0. Bảng này là T3 rerun sau warm; T2 không đổi warm path. ABBA birth observer giờ thấy warm:01 trước (Δ4 và Δ1 trong phase compile, giữ nguyên ở raw JSON). Vì đây là warm-up, runtime shader gate dùng một cold-boot probe riêng, program_T3_B.json, chỉ bỏ qua actors có id warm: và đo full actor thực sự đầu tiên. Không thay raw ABBA fields bằng probe từ boot khác. Nếu delta runtime mới vẫn >0 thì giữ FAIL; không quy thành zero. gfx_xb2c_warm_sources test nguyên bản PASS. Body/deferred non-regression: PASS. A5 toàn bộ: PASS. Raw rows giữ actorDeferred, upgradeSkipped, near/mid counts, resident bytes, all source keys, FPS samples, root/URL/tier/GPU.

## A6: performance và diagnostics

GPU được xếp đầu, lock được acquire/release preflight để chứng minh free trước schedule. Một attempt sai cách truyền outer lease chưa boot được Chrome được lưu perf_launch_only_t*; sau khi dừng đúng owned PIDs, chỉ một measured run/tier được thực hiện. Lệnh measured: deadline.mjs 2400 node --import E/qa-local.mjs tools/qa/gfx/perf_gate.mjs --pairs 5 --tier {3,2} --a-root E/base --b-root . --views E/crowd_views.json --out E/perf_t{3,2}. Không sửa perf_gate hoặc warm-source tests.

Views: d13Views(views_std.json) = 39 views + opera crowd + hai A22G t3 ledger points = 42. T3 14:55:50–15:35:52 UTC; T2 15:35:52–16:15:53 UTC. Mỗi tier dùng đủ 2,400 s, exit 124. Native CSV có 0 invalid rows, nhưng không đủ paired samples; không gọi partial ratios là gate PASS. T2 perf đồng thời với selector CPU group nên cũng không được dùng để chứng nhận hiệu năng cuối.

| Tier | Subset | Complete pairs | Rows | Partial p95 B/A (diagnostic) | Required 5-pair ratio | GPU MiB max A / B | Tris max A / B |
|---|---|---|---|---|---|---|---|
| 3 | d13 | 1/5 | 240/840 | 1.00440 | UNMEASURED | 1194.239 / 1206.412 (≤1536) | 6555761 / 6565619 (≤6000000) |
| 3 | crowd | 1/5 | 240/840 | 1.01802 | UNMEASURED | 1104.131 / 1115.854 (≤1536) | 4584318 / 4589247 (≤6000000) |
| 2 | d13 | 1/5 | 234/840 | 0.92744 | UNMEASURED | 1186.549 / 1185.821 (≤1024) | 3359999 / 3359999 (≤4000000) |
| 2 | crowd | 1/5 | 234/840 | 0.85011 | UNMEASURED | 1069.011 / 1068.283 (≤1024) | 2765036 / 2765036 (≤4000000) |

T3 required frame_p95≤1.05 và FPS drop≤5%; T2≤1.08 và≤8%. Cả hai cổng paired ratio/FPS còn UNMEASURED. T3 d13 B tris 6,565,619 >6,000,000 (BASE 6,555,761 cũng vượt). T2 d13 B GPU memory khoảng 1,185.821 MiB >1,024; crowd B 1,068.283 MiB >1,024. Không tăng budget để che lỗi. A6 = FAIL.

diag.log: exit 0, 0 JS errors; waterbfs.log: 5/5, exit 0; tour.log: exit 0, 27 ảnh, NO JS ERRORS. Đã xem tất cả 27 ảnh qua ba contact sheets và water debug image. Các tool này không tự in NPC4.check, nên renderer-checks.json riêng ghi check() thực: T3 opera invalid=0, overCap=false; T3 traffic invalid=0, overCap=false; T2 before invalid=0, overCap=false; T2 after invalid=0, overCap=false.

## A7: selector đầy đủ trên Mac

Lệnh: node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base abfe84ddc2d36fc755f8031f568b5de031daab5f --run --no-cache. Canonical và attachment cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. selection-final.json: changed=3, selected=415/1709, full=false. Không chạy full suite. Không có SELECTOR_FULL_SKIPPED vì full=false.

Run hoàn chỉnh bắt đầu 15:53:37 UTC, kết thúc trước watchdog 4,200 s. Các file ngoài root/net/v2 chạy plain theo selector; các browser-capable tests dùng chế độ headless mặc định được selector chọn. Own new tests vẫn Node-only. Một attempt trước bị giữ bởi Linux process fixtures được archive test-select-first-incomplete.log; sau đó chạy lại toàn bộ 415 files, không chỉ 21 retry files. Các Linux fixture assertion đã hoàn tất nhưng polling child còn giữ test process được dừng theo exact owned PID có ancestry/birth/cwd proof, không sửa kết quả assertion.

TEST_SELECT pass=4230 fail=35 files=415 ms=4164210 skip=34

| Group | Files | Pass | Fail | Skip |
|---|---|---|---|---|
| root+net register | 75 | 571 | 9 | 20 |
| v2 | 56 | 646 | 7 | 2 |
| pages+wave7+mapdata | 10 | 196 | 6 | 0 |
| other | 37 | 823 | 0 | 8 |
| server | 237 | 1994 | 13 | 4 |

34 failures ở pinned BASE (base/env hoặc inherited; không sửa existing tests):

| Files | Failures | BASE evidence / reason |
|---|---|---|
| doson_flagoff, fix2fu_watchdog | 4 | base-env-root-early.tap; boot-byte expectation và Linux /proc watchdog |
| npc4_gpulock | 1 | base-env-gpulock.tap; Mac gpulock poll default khác |
| nx86_mackit_negative_fixture | 4 | base-env-nx86.tap; Mac supervisor/slot environment |
| v2/i1e_activation | 1 | base-env-i1e.tap; detached child /proc fixture |
| v2/nx07_migration_scope, nx75_migration_fixture_lifetime | 6 | base-env-v2.tap; Linux process supervision /prctl |
| pages/build_pages, glb_parts, nx83_release_fixture_lifetime | 6 | base-env-pages.tap; same build/fixture assertions; normal full completion on BASE |
| server/i1a_economy, i1e_internal, nx140_gateway_seq_fuzz | 5 | base-env-server.tap; /work, /proc, native child RSS constraints |
| server/talent_v2_flag, talent_v2_jobs4 | 7 | base-env-talent.tap; same XP/accounting assertions on pinned BASE |

Remaining one failure: server/test/talent_core_http.test.js:27 expected XP10, got9 in selector. Ten separate BASE attempts and one cache-fix-source retry pass (server source unchanged) (base-env-talent*.tap, final-talent-core-repeat.tap). Chưa tái hiện được identical failure trên BASE nên không tự xếp base/env; giữ là unresolved/flaky selector failure. Server source không thay đổi. Không biến aggregate footer thành green.

Full selector root group chạy trước late two-line fix và chỉ có 17 tests lúc đó; hai edge tests và một tier-specific warm test được bổ sung sau. Sau code freeze đã chạy lại own 20 tests cả plain/preload và đủ 16 named regressions (88/0/5) trên final source; selection-final.json vẫn cùng 415 files. Không tuyên bố full 415-file run là immutable-final-source proof. Clean A7 result FAIL, complete selector execution PASS.

## A8: scope và cleanup

13 scope checks PASS trong scope-audit.json: memoryLimits/cacheCap/nearMeshCap/bikeNear, mọi if (a.sit) line, alignSoles, poseRider, playWorkClip và phần code ngoài helper/requestBase + approved T3 warm windows so với imported NPCQFIX. Frozen NPC4_BUDGETS, NPC80 pools, js/gfx/budget.js, content, ASSETS_SHA, assets và KNOWLEDGE.md không đổi. Existing tests không sửa. Changed paths chỉ js/npc4.js, tests/npc4_npcqfix.test.mjs, docs/NPCQFIX_REPORT.md. Incidental: none.

Function line ranges (toàn bộ diff với pinned BASE; vòng sửa này helper/requestBase + ba nhánh T3 warm đã có Δ1 proof):

npc4WantsLite: js/npc4.js:325-329
npc4HeadScale: js/npc4.js:330-333
npc4People: js/npc4.js:335-338
npc4SelectNearSkin: js/npc4.js:339-359
npc4PendingPerson: js/npc4.js:360-363
npc4LiteShadow: js/npc4.js:364-368
npc4SkipUpgrade: js/npc4.js:371-376
npc4ProtectedSource: js/npc4.js:377-383
npc4CanEvict: js/npc4.js:384-387
npc4YieldFullSkins: js/npc4.js:388-398
npc4FullRoom: js/npc4.js:399-417
npc4SwapSkin: js/npc4.js:418-428
requestBase: js/npc4.js:438-524
setModel: js/npc4.js:541-649
renderMeshyActor: js/npc4.js:653-687
updateRiders → nearPerson (variant lines): js/npc4.js:789
prefetchWarmup: js/npc4.js:1001-1008 (T3 URL branch only)
warmupVariants: js/npc4.js:1010-1068 (T3 key/useLite branch only)

Cleanup: PASS. Removed this job detached E/base worktree; no live test/Chrome fixtures have cwd in this worktree or E. Codex ancestor processes remain running and are excluded by ancestry. Exact owned PID cleanup logs retain ancestry, birth and cwd proof; no process-name/port signals. Evidence: final-cleanup.json, owned-fixtures.jsonl, owned-cleanup-*.json, blocked-fixture-cleanup-*.json, cleanup-signals.jsonl. Không kill theo tên, port hoặc SHA. Các orphan thiếu synchronous ancestry proof từ attempt đầu tự exit trước audit cuối; không signal chúng. Chỉ removed detached worktree E/base do job tạo; không chạm process/temp của job khác.

## Vướng gì / tính gì / cần quyết gì

Vướng: giữ đủ lite bodies trong 64 MiB làm nhiều near actors không đủ chỗ lên full, nên hình ảnh torn-lite vẫn còn; đó là tradeoff đã đo, không đủ để release. Required A6 chưa có đủ năm cặp trong thời gian cấp, và scene-level budget rows đã vượt cap. Một selector failure vẫn chưa quy được cho BASE.

Tính: cần round riêng sửa quality admission/camera evidence và lịch perf có đủ throughput cho 42 views×20 samples; không dùng partial ratio để bỏ gate. Giữ bản sửa cache/clone làm code review artifact, chưa coi là nghiệm thu. Apple M5 Ultra khác owner Radeon 890M T2; cần re-measure trên máy owner sau merge được owner cho phép.

Cần quyết: nếu chọn rebuilt-lite option B, owner phải duyệt asset rebuild và repin ASSETS_SHA trong task khác. Job này không sửa lite GLB hoặc xin nới memoryLimits/cacheCap/nearMeshCap.

## NPCQFIX (2026-11-14)

Bài học: delivered template chưa có clone vẫn là một ownership reference. Optional quality upgrade phải có admission không evict, tách retry cooldown khỏi memoryDeferred của actor, và giữ lite twin để swap atomically. Test fake clock ngay biên grace period bắt được trường hợp eviction thành công nhưng caller vẫn defer; chỉ test steady-state không đủ. Hoàn tất perf budget không đồng nghĩa có đủ paired evidence, và missing/occluded crop không thể thay bằng metadata PASS.

STATUS: NO-GO: A4 quality/coverage failed; A6 five-pair performance unmeasured and GPU/triangle budgets exceeded.
