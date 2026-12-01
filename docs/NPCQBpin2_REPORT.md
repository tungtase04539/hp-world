# NPCQBpin2 — NO-GO; giữ pin A, không giữ S1 lỗi vòng đời

Ứng viên chia sẻ geometry đã được đo và kiểm tra. **Không ghim B**: S3 không đạt, A5 T2/T3 tăng programs, và backend thật r186 không giải phóng tường minh buffer của source chưa render. S1 chỉ được giữ khi test + A7 đạt; điều kiện này không đạt. HEAD cuối đã hoàn nguyên runtime và test S1 về BASE, chỉ giao báo cáo.

T1_RULE: INHERITED (OWNER_APPROVED NPC-T1-INHERITED)
NPCQBPIN2_ROUTE: SHARED
NPCQBPIN2_STORAGE none pin=0120be106238e95d8db230ce960061a1defa15ec
NPC_LITE_T1: PASS
NPC_LITE_T2: FAIL
IPHONE_CHECK: OWNER_PENDING

ROUTE ở trên mô tả ứng viên đã đo; pin thực tế vẫn là A. STORAGE cố ý ghi pin thực, không ghi 23545943 như một pin đã đạt. Provides về hai export/storage/T2 không đạt; STATUS không được nâng GO.

BASE ghim: a796791254bd164a56a683308ad73c3460a183ad; nhánh mac/NPCQBpin2. S1 thử nghiệm: becce245c; patch [s1.patch](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s1.patch), source [candidate-npc4.js](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/candidate-npc4.js). Không push, deploy, fetch, update-ref, cài đặt, paid API hoặc tác tử con.

## A0–A3: hợp đồng, kho, census và roots

Đã đọc CLAUDE.md, các mục asset/kiểm thử/NPC4 liên quan của KNOWLEDGE.md và tài liệu từ MAC_ATTACH. Các REQUIRES nguồn và REQUIRES_NOT ban đầu đều đạt. Hai object 0120be10/23545943 có sẵn; 48/48 B blob trùng bytes/SHA-256 của NPCQB_MANIFEST.json. SHA manifest khớp PUBLISHED.json: 3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6. REQUIRES_LOG **FAIL**: quét 25 attachment văn bản không có dòng publication gốc; chỉ có chứng thực JSON. Không tạo log giả. Bằng chứng [requires.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/requires.json), [attachments.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/attachments.json), [m0.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/m0.json).

Census dùng git grep với ASSETS_SHA, assets_lite/npc4, ownedGeometries, geometry.clone trong js/tests/tools: [census.txt](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/census.txt). S1 chỉ sửa clone block, ba dispose site và hai export; thêm đúng một test trong WRITE_SET. Không sửa masks/materials/skin/clips hay UI text. Có phát hiện đường g.dispose trực tiếp khi đổi mũ; wrapper giữ buffer source qua swap và nhận diện position thay thế là dữ liệu riêng.

Roots là git archive BASE trong E, symlink per-file cho code/asset dùng chung, 48 lite GLB là file thật. A=BASE+0120be10, B=BASE+23545943, BS=S1+23545943. A6/A5 dùng B alias trỏ BS; UB giữ root B không sharing. Helpers gốc giữ bản chỉ đổi đường dẫn; các helper đo mới là tệp riêng. [roots-initial.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/roots-initial.json), [roots.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/roots.json), [runtime-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/runtime-hashes.json), [served-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/served-hashes.json), [served-hashes-final.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/served-hashes-final.json), [helpers.patch](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/helpers.patch). Không thêm worktree cho roots GPU; chỉ thêm detached base-tests cho regression và gỡ đúng worktree đó sau khi xong.

## M0: allocation CPU, đủ 48 biến thể

M0 lưu vertices, tris, bytes mỗi attribute/index và chi phí mỗi actor cho A/B. Không đổi geometry hay ảnh B. Ví dụ P6_l0_f0:

| Trường | A | B |
| --- | --- | --- |
| Vertices | 3650 | 11553 |
| Tris | 1850 | 6742 |
| POSITION bytes | 43800 | 138636 |
| NORMAL bytes | 43800 | 138636 |
| TEXCOORD_0 bytes | 29200 | 92424 |
| TANGENT bytes | 58400 | 184848 |
| JOINTS_0 bytes | 14600 | 46212 |
| WEIGHTS_0 bytes | 58400 | 184848 |
| Index bytes | 11100 | 40452 |
| Clone + aNpcCloth bytes/actor | 273900 | 872268 |
| Shared plain bytes/actor | 14600 | 46212 |
| Shared hair bytes/actor | 58400 | 184848 |

B clone tăng 0.571 MiB/actor so A. Shared plain chỉ thêm verts×4; hair thêm verts×12. Source B 826056 bytes/template. Bảng đầy đủ 48 tệp trong m0.json.

## M1: attribution trên GPU thật

Mỗi root×view×tier có một boot settled. BS được đo lại sau khi hoàn thiện bảo vệ swap mũ; các BS first-pass giữ riêng, không đưa vào bảng cuối. Mỗi actor có id/key/url/lod, unique geometryBytes với một seen chung, attribute bytes, tris; source resident riêng. Native ANGLE Metal; 1280×720, seed 314159, time=10, qaTier=n và quality=lite khi n≤1. GPU/tier/profile/root/URL có trong từng JSON. MiB là allocation estimate từ stats.js; phép đo này chưa chứng minh cleanup driver khi evict.

| Tier/view | MiB/drawn A | MiB/drawn B | MiB/drawn BS | Crowd A/B/BS | Geo MiB A/B/BS | Tex MiB A/B/BS | RT MiB A/B/BS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1/opera_crowd | 0.569 | 1.982 | 0.751 | 13/11/11 | 127.501/138.398/130.367 | 224.150/224.152/224.152 | 0.000/0.000/0.000 |
| T1/pano_055_h000 | 0.503 | 1.703 | 0.626 | 15/12/12 | 127.255/137.698/130.042 | 222.148/224.148/224.148 | 0.000/0.000/0.000 |
| T2/opera_crowd | 0.538 | 1.455 | 0.671 | 15/17/14 | 286.361/296.799/289.058 | 728.220/728.225/728.222 | 85.344/85.344/85.344 |
| T2/pano_055_h000 | 0.447 | 1.342 | 0.526 | 24/21/20 | 289.355/300.766/291.247 | 740.236/736.231/736.236 | 85.344/85.344/85.344 |

MiB/drawn ở đây = tổng geometry source resident + geometry riêng actor, chia số crowd drawn của boot; không phải toàn memory thế giới chia actor. Raw [attribution_T1.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/attribution_T1.json), [attribution_T2.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/attribution_T2.json). Mẫu động khác số actor giữa các boot, nên không suy toàn bộ delta là do một actor.

## S1: regression và lỗ hổng ownership thực

Test đầu “NPCQBpin2 npc4 actors share source attributes” đỏ trên BASE đúng thông báo “NPCQBpin2 P6:0:0:1 attr=position shared=false”; [s1-base-red.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s1-base-red.log). Bảy ca CPU trên S1 đạt 7/0/0 cả plain/preload: [s1-green.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s1-green.log), [s1-preload-green.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s1-preload-green.log); mask oracle cũng xanh với nguồn BASE ([s1-base-mask.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s1-base-mask.log)). Bao phủ ≥3 actor/source, identity/index/morph, byte dedupe, mask riêng, hair/source SHA, release hai lần, helmet swap, skeleton/mixer độc lập.

**S1d không được chứng nhận bởi mirror ban đầu.** Mirror gắn sẵn listener dispose vào source. Trong r186, WebGLGeometries.get chỉ gắn onGeometryDispose khi geometry được đăng ký để render; source GLTF chưa render không có listener này. Probe Node dùng nguyên thân WebGLAttributes (WeakMap thật) + WebGLGeometries, chỉ giả driver GL tạo/xóa buffer. Kết quả:

| Control | Allocations | deleteBuffer | Còn sau release actor | Còn sau dispose template | Kết quả |
| --- | --- | --- | --- | --- | --- |
| BASE clone | 12 | 12 | 0 | 0 | PASS |
| SHARED unrendered-source | 6 | 3 | 3 | 3 | FAIL |
| SHARED registered-source control | 6 | 6 | 3 | 0 | PASS |

[renderer-disposal-probe.mjs](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/renderer-disposal-probe.mjs), [renderer-disposal-probe.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/renderer-disposal-probe.json). Không kết luận leak vĩnh viễn hay đo VRAM driver từ stub CPU: kết quả chứng minh không có cleanup tường minh tại disposeTemplate cho input source chưa render; còn phụ thuộc GC khi mất tham chiếu. Contract yêu cầu giải phóng đúng một lần tại eviction nên đây là FAIL của ứng viên, không phải base/env. Control đăng ký source trước cho thấy cần một owner đã đăng ký với renderer. Không thêm hook render/đổi disposeTemplate ngoài phạm vi rồi dùng lại số perf của mã cũ.

Ba harness cũ chạy production slices bằng new Function nên thiếu helper module scope. Bản vá dependency riêng ở [harness-dependency.patch](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/harness-dependency.patch) đã thử trong mirror E, giữ nguyên assertion: 112/112, 0 skip ([harness-review.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/harness-review.log)). Chưa có quyền mở WRITE_SET cho ba tệp, nên không áp dụng. Việc sửa dependency cũng không khắc phục lỗ hổng cleanup ở trên.

## S2 và S3: ảnh, draw census, quyết định route

S2 dùng production setModel/poseRider, GLB thật, mixer=0.75 giây rồi đứng, camera 3.8 m/FOV58, 1280×720, time=10, seed314159. Sân ảnh ánh sáng tĩnh chỉ để so geometry sharing. P6, P5+P7 hair, P8_l0 và rider ở T1/T2; mọi figure nằm trong khung. T2 near dùng full theo chính sách cũ. Không dùng ảnh này làm duyệt nghệ thuật/owner/iPhone.

| Tier | Cặp | SSIM full | SSIM actor crop | Ngưỡng | Kết quả |
| --- | --- | --- | --- | --- | --- |
| 1 | P6crowd | 1.000000 | 1.000000 | 0.995 | PASS |
| 1 | P5hair | 1.000000 | 1.000000 | 0.995 | PASS |
| 1 | P7hair | 1.000000 | 1.000000 | 0.995 | PASS |
| 1 | P8_l0 | 1.000000 | 1.000000 | 0.995 | PASS |
| 1 | rider | 1.000000 | 1.000000 | 0.995 | PASS |
| 2 | P6crowd | 1.000000 | 1.000000 | 0.995 | PASS |
| 2 | P5hair | 1.000000 | 1.000000 | 0.995 | PASS |
| 2 | P7hair | 1.000000 | 1.000000 | 0.995 | PASS |
| 2 | P8_l0 | 1.000000 | 1.000000 | 0.995 | PASS |
| 2 | rider | 1.000000 | 1.000000 | 0.995 | PASS |

Cả 10 cặp trùng pixel, đã xem [s2/contact-BS.png](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s2/contact-BS.png); [s2/index.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s2/index.json), [s2/pairs.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/s2/pairs.json).

S3 M1 raw drawn tris:

| Tier/view | B | BS | Δ % | ±0.2% |
| --- | --- | --- | --- | --- |
| T1/opera_crowd | 75,036 | 75,036 | 0.0000 | PASS |
| T1/pano_055_h000 | 80,956 | 80,956 | 0.0000 | PASS |
| T2/opera_crowd | 117,300 | 96,536 | -17.7016 | FAIL |
| T2/pano_055_h000 | 142,638 | 135,934 | -4.7000 | FAIL |

Các actor cùng id+source có tris bằng nhau; khác biệt raw đi kèm số actor drawn khác nhau. Crowd observer dùng root/head point trong frustum nên là đếm bảo thủ, chưa phải counter onBeforeRender. Không tự nới ngưỡng hoặc đổi thành PASS: S3 FAIL theo dữ liệu đã thu (“sharing changed draw”).

Đính kèm a6.1 có Δtris T1 opera_crowd=4.5791%, a22g_ledger_1=0.8470%, a22g_ledger_2=0.8105%, pano_055_h000=4.7209%, pano_007_h090=0.3376%, cam_spawn=3.3431%. Tất cả ≤5%, nên nhánh điều kiện chọn thử **SHARED**, không tự ép F vì chữ “EXPECTED”. A5/A6 tiếp theo là bằng chứng chẩn đoán; không mở TASK P sau S3 FAIL. F1–F4/build48/tar/NEW không chạy, không có storage object mới.

## A5: crowd ABBA trên A và BS

T1 ABBA×2, T2/T3 ABBA×1; hai view mỗi boot, mỗi cửa sổ 30s sau modelLoads flat ≥3s (≤20s). 32 cửa sổ, raw trong crowd_raw; tất cả settled và 0 JS errors.

| Tier/view | FPS mean A→BS | GPU MiB A→BS | Programs | Model-less | Deferred | NPC texture MiB | A5 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1/opera_crowd | 52.20→52.23 | 351.66→354.53 | 102→102 | 1→1 | 5→5.5 | 30.67→30.67 | PASS |
| T1/traffic_street | 51.61→51.73 | 335.67→338.24 | 107→107 | 0→0 | 5→5.5 | 28.67→28.67 | PASS |
| T2/opera_crowd | 52.39→52.37 | 1102.76→1105.31 | 215→216 | 0→0 | 0→0 | 58.67→58.67 | FAIL |
| T2/traffic_street | 52.19→52.04 | 1090.99→1095.10 | 220→221 | 0→0 | 0→0 | 56.67→56.67 | FAIL |
| T3/opera_crowd | 53.14→53.35 | 1161.28→1163.34 | 214→216 | 0→0 | 0→0 | 92.67→92.67 | FAIL |
| T3/traffic_street | 51.92→51.88 | 1133.61→1132.69 | 219→221 | 0→0 | 0→0 | 92.67→92.67 | FAIL |

Model-less/deferred B≤A+1 và texture ≤1.05A/limit đều đạt. Programs T2 +1, T3 +2 nên A5 FAIL ở hai tier đó. [crowd_T1.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/crowd_T1.json), [crowd_T2.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/crowd_T2.json), [crowd_T3.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/crowd_T3.json).

## A6: perf_gate đủ năm cặp T1+T2

Hai lệnh giữ nguyên sampler và six-view file; node --import E/perf-preload.mjs tools/qa/gfx/perf_gate.mjs --pairs 5 --tier n --a-root E/base --b-root E/BS --views E/crowd_views.json --out E/perf_tn, mỗi tier deadline2100s, dưới gpulock. 20 boot/120 row/tier, invalid=0; 240/240 cửa sổ FPS khớp rendered frames. Tier/GPU/profile/root/URL, RLV source keys và crowd count có trong perf_tn/boots. Tất cả Metal, không dùng phần mềm cho số liệu GPU/perf. Không chạy test/diag hay lệnh công việc khác trong hai perf windows; chỉ poll tiến trình và cập nhật trạng thái. [timeline.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/timeline.json).

### T1

| View | p95 BS/A | FPS drop % | Tris A→BS | Δtris % | GPU MiB A→BS | GPU Δ / .8×RLV | Prog Δ | Kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| opera_crowd | 0.99495 | -0.0095 | 1,239,816→1,293,236 | 4.309 | 349.15→351.88 | 2.735 / 6.40 | 0 | PASS |
| a22g_ledger_1 | 1.00521 | -0.0054 | 1,163,048→1,172,902 | 0.847 | 337.35→339.68 | 2.330 / 6.40 | 0 | PASS |
| a22g_ledger_2 | 1.00809 | 0.0143 | 1,210,984→1,220,809 | 0.811 | 335.28→337.51 | 2.225 / 6.40 | 0 | PASS |
| pano_055_h000 | 0.98020 | -0.0040 | 1,234,933→1,291,355 | 4.569 | 351.93→352.43 | 0.505 / 6.40 | 0 | PASS |
| pano_007_h090 | 0.97733 | -0.0082 | 1,459,809→1,464,738 | 0.338 | 330.37→330.82 | 0.451 / 6.40 | 0 | PASS |
| cam_spawn | 0.98969 | -0.0009 | 1,227,533→1,261,711 | 2.784 | 349.27→352.91 | 3.643 / 6.40 | 0 | PASS |
### T2

| View | p95 BS/A | FPS drop % | Tris A→BS | Δtris % | GPU MiB A→BS | GPU Δ / .8×RLV | Prog Δ | Kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| opera_crowd | 0.98829 | 0.0275 | 2,586,046→2,659,112 | 2.825 | 1099.91→1102.43 | 2.518 / 6.40 | -2 | PASS |
| a22g_ledger_1 | 1.00000 | 0.0076 | 2,493,178→2,512,606 | 0.779 | 1084.88→1086.29 | 1.409 / 6.40 | -2 | PASS |
| a22g_ledger_2 | 0.98361 | -0.0041 | 2,757,180→2,771,897 | 0.534 | 1090.48→1093.25 | 2.768 / 7.20 | -2 | PASS |
| pano_055_h000 | 0.97073 | 0.0245 | 2,578,786→2,661,463 | 3.206 | 1113.42→1116.80 | 3.384 / 7.20 | -2 | PASS |
| pano_007_h090 | 1.00652 | -0.0169 | 2,888,291→2,902,734 | 0.500 | 1076.22→1077.49 | 1.271 / 7.20 | -2 | PASS |
| cam_spawn | 0.99072 | 0.0219 | 2,565,587→2,599,774 | 1.333 | 1093.86→1097.17 | 3.316 / 7.20 | -2 | PASS |

T1 dùng inherited đúng owner authorization: p95≤1.05, FPS drop≤5%, GPU Δ≤16 và ≤.8 MiB×RLV, tris Δ≤5%A, programs Δ≤0; cả sáu view PASS. T2 A6 PASS: tris BS ở cả sáu view đều dưới cap 4M; GPU vượt cap 1024 nên dùng inherited GPU delta, tất cả đạt; programs Δ=-2. NPC_LITE_T2 ở đầu báo cáo là kết luận gộp A5+A6, vẫn FAIL vì A5 tăng programs. Không cần dùng nhánh tris inherited khi tris đã đạt cap. Bảng dưới ghi riêng các delta vượt 4900×crowd bảo thủ để minh bạch việc sửa cách đánh giá tài nguyên, KHÔNG coi chúng là A6 FAIL:

| View | Δtris | Crowd BS median | 4900×crowd | Kết quả |
| --- | --- | --- | --- | --- |
| opera_crowd | 73066 | 13 | 63700 | CAP PASS; inherited không cần |
| a22g_ledger_2 | 14717 | 3 | 14700 | CAP PASS; inherited không cần |
| pano_055_h000 | 82677 | 16 | 78400 | CAP PASS; inherited không cần |
| cam_spawn | 34187 | 6 | 29400 | CAP PASS; inherited không cần |

Không dùng exit0 làm PASS. Bản tính ban đầu ghép hai tài nguyên vào cùng một nhánh inherited nên báo nhầm A6 T2 FAIL; bản cuối sửa thành cap hoặc inherited riêng từng tài nguyên, giữ nguyên cap/ngưỡng và raw rows. Bản cũ giữ tại gate-analysis-joint-inherited.json. Cần đếm actual rendered crowd trong lần đo tiếp theo để kiểm S3; không sửa dữ liệu hiện có thành count thuận lợi. [gate-analysis.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/gate-analysis.json), [perf_t1/perf.csv](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/perf_t1/perf.csv), [perf_t2/perf.csv](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/perf_t2/perf.csv), [perf_t1/summary.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/perf_t1/summary.json), [perf_t2/summary.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/perf_t2/summary.json).

## Chẩn đoán, A7 và selector

Sau A6: diag/waterbfs/tour trên BS đều exit0. Diag/tour dùng SwiftShader cho kiểm chức năng, không dùng làm GPU claim; localhost port0, không restart service. Năm bến reachable, tour27 PNG/0 JS errors. Đã xem đủ qua tour-review-1/2/3.png; có khung bị cây/tường/xe che, không chứng nhận mọi landmark thông thoáng hay nghệ thuật. [diagnostics.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/diagnostics.json), [diag.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/diag.log), [waterbfs.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/waterbfs.log), [tour.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/tour.log), [visual-review-index.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/visual-review-index.json).

A7 ứng viên, HP_TEST_STRICT=1, GLTFPACK_MODULE trỏ library.js/WASM được cấp, --import register và concurrency1: HEAD 226 tests/114 pass/107 fail/5 skip; BASE 219/213/1/5. Một failure nguyên tên/thông báo trên BASE là “QA queue can poll sooner without zero-delay spinning or changing default timing” (npc4_gpulock). 106 lỗi mới là ReferenceError do ba harness (LOD6, NPCQFIX19, seated81), không gọi chúng là base/env. Bảy ca mới đều xanh, không skip. [strict-head.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/strict-head.log), [strict-base.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/strict-base.log), [strict-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/strict-comparison.json).

Selector chạy trên ứng viên trước hoàn nguyên; strict list được chạy lại sau hoàn nguyên. Runtime/test cuối trùng BASE, chỉ có báo cáo mới; không lặp selector 435 tệp sau rollback. Selector primer global trùng SHA attachment b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a. Đúng lệnh node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a796791254bd164a56a683308ad73c3460a183ad --run --no-cache, timeout5400s cho mỗi --json/--run. Chọn435/1760, full=false, không full suite; các browser-driven test có sẵn được chạy headless theo selector.

TEST_SELECT pass=4438 fail=126 files=434 ms=3310971 skip=22

Đối chiếu selected exact-name: {"line":"TEST_SELECT pass=4438 fail=126 files=434 ms=3310971 skip=22","failuresParsed":126,"baseFailures":20,"groups":{"base-existing":12,"candidate-harness":106,"base/env":8}}; [selector-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/selector-comparison.json).

I1e cũ hoàn tất các assertion rồi giữ hai interval descendant do đường cleanup Linux /proc không chạy trên Mac. Giữ nguyên test FAIL; chỉ SIGTERM PID95802 rồi95795 sau khi xác minh birth time, ancestry về selector riêng của job và cwd đúng worktree. Không signal process của job khác, không kill theo tên/port/baseSHA. [selector-owned-fixture-inspect.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/selector-owned-fixture-inspect.json), [selector-owned-fixture-terminate.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/selector-owned-fixture-terminate.json). BASE controls có thêm cleanup cùng cách cho hai interval con của chính control; bằng chứng base-selected-owned-fixture-inspect/terminate.json. Các DARWIN_SKIP và failure tái hiện đúng trên BASE thuộc base/env được ghi riêng; chúng không tự làm deliverable NO-GO. [selection.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/selection.json), [test-select.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/test-select.log).

A7 sau hoàn nguyên: {"tests":219,"pass":213,"fail":1,"skipped":5,"cancelled":0,"todo":0,"exit":1,"identicalBaseFailures":true,"newFailures":0}; [final-strict.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/final-strict.log).

## Pin, scope, bàn giao và quyết định

TASK P không chạy. ASSETS_SHA, assetsizes và literal NX300 giữ nguyên A; không thêm publisher test cố tình đỏ khi điều kiện pin chưa đạt. Không sinh NEW, tar hay manifest NPCQB2; host step S: **none**, không replay/update-ref/push. iPhone chưa kiểm tra. URL mẫu cho một phiên owner tự phục vụ sau này: `http://<host-lan-ip>:<ephemeral-port>/?qa=1&qaTier=1&quality=lite&bench=1&time=10&timefreeze=1` . Không có public deployment hoặc owner approval.

Đã hoàn nguyên S1 trong cùng nhánh sau khi giữ đủ bằng chứng; diff cuối chỉ là docs/NPCQBpin2_REPORT.md. Commit thử becce245c vẫn trong lịch sử để review, không phải code được đề nghị gộp. Incidental: none. Cleanup: {"at":"2026-11-14T03:26:29.469Z","removed":["/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/base-tests","/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/base","/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/B","/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/BS","/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/shared"],"registeredWorktreesAddedByJobRemaining":0} Bản báo cáo E và docs phải trùng SHA; [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin2/self_review.md) ghi từng PASS/FAIL/command/evidence.

Rollback client không cần vì pin chưa đổi. Nếu cần bỏ hồ sơ trên nhánh: revert commit cuối ghi ở E/commit.txt; không cherry-pick becce245c vào runtime trước khi sửa ownership và qua lại các cổng. Chỉ hoàn nguyên ứng viên do job này tạo; không chạm branch/worktree khác.

Vướng gì: cleanup source chưa đăng ký renderer, S3 raw draw, A5 programs, 106 lỗi dependency harness và thiếu publication log. Tính gì: đã đối chiếu48 blob, M0/M1, S2, đủ crowd ABBA, perf_gate T1/T2 và exact BASE regression; không thay ngưỡng hay pin NO-GO. Cần quyết gì: job tiếp theo phải thiết kế owner buffer được đăng ký renderer, thêm regression unrendered-source thật, bao gồm ba harness vào WRITE_SET, đo lại actual drawn crowd và chạy lại visual/perf; bổ sung publication log gốc trước pin. Không xin nâng ngân sách hay nhận duyệt owner thay cổng.

## NPCQBpin2 (2026-11-14)

WeakMap keyed by BufferAttribute chứng minh dedupe upload, chưa chứng minh cleanup. Phải kiểm nơi đăng ký listener (WebGLGeometries.get), không chỉ thân onGeometryDispose; mirror gắn sẵn listener vào template có thể xanh sai. Mũ đổi position cũng dispose geometry nên phải kiểm cả direct dispose. Seed/camera giống nhau không bảo đảm count actor giống nhau trong boot động; ghi raw census và kiểm nguồn geometry riêng. CPU mirror, ảnh pixel-identical và memory estimator không thay thế lifecycle backend. Khi gate không đạt, giữ pin và hoàn nguyên S1 nếu test/A7 không đạt. KNOWLEDGE.md giữ nguyên theo WRITE_SET; bài học ghi tại báo cáo này.

STATUS: NO-GO: cleanup source chưa render không đạt; S3/A5 FAIL; A6 T1+T2 PASS; A7 ứng viên có 106 regression, giữ pin A
