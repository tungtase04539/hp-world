# NPCIDLE3 — shortlist idle nam Meshy cho chủ dự án chọn

Base duy nhất: `092284a6c6af4398bc184d6badb45cd9c0640985`. Nhánh `mac/NPCIDLE3`.
E = `/Users/macstudio/hp-world-work/jobs-out/NPCIDLE3`.
Runtime/JSON: commit `3ae7ae0202e8a242161ef44072e9e42f5e20d8c4`; QA cuối: `3c84cd598`.

## Kết quả và cách chọn

Chỉ giữ **hai** ứng viên trong 14 nguồn, theo yêu cầu “up to 6”. Mặc định vẫn **C3**. Chủ dự án chọn bằng cách đổi đúng dòng `MALE_IDLE_VARIANT = 'C3'` tại `js/npc_idle_variant.js:4` thành `'M1'` hoặc `'M2'`. C1–C3 vẫn có sẵn. M3–M6 không phải variant có thể bật.

| Variant | Nguồn Meshy | Chu kỳ | JSON | Mô tả trong gói xem |
|---|---|---:|---:|---|
| M1 | catalog action 251, Idle 11, key `Idle_11` | 1,8667 s | 18.544 B | Dáng gọn, cử động nhỏ |
| M2 | catalog action 252, Idle 12, key `Idle_12` | 6 s | 21.406 B | Chờ bình thản, nhịp chuyển chậm |

Cả hai là chuyển động nguồn, chỉ đóng đuôi vòng; không đặt lớp pose, nhịp thở tổng hợp, damping đầu hoặc IK C3 lên M. Đây là shortlist nội bộ để owner xem chuyển động, chưa phải lựa chọn thẩm mỹ của owner.

## Nguồn, retarget và phép đo

Đọc đúng bốn GLB qua MAC_ATTACH, không gọi mạng/Meshy. Trích đủ 14 clip: 8 idle_a, 4 idle_b, hai T2M. Mỗi clip giữ 24 track quaternion và Hips translation. Kiểm hierarchy Meshy `Hips → Spine02 → Spine01 → Spine → neck`, không đảo số spine theo rig N1 55-bone khác. Các target tại pin hiện tại dùng chuỗi Meshy tương ứng.

Rotation: `qTarget(t) = restTarget × inverse(restCarrier) × qCarrier(t)`. Hips position: `restTarget + (source(t) − restCarrier) × targetHipHeight/carrierHipHeight`. Giữ chiều dài xương và rest của target. Đóng 0,6 s đuôi bằng smoothstep về frame đầu, không đổi phần còn lại thành chuyển động tự tạo. Giảm key ở sai số mẫu 0,08° / 0,005 carrier cm, làm tròn năm chữ số, chuẩn hóa quaternion khi retarget.

`tools/npc/meshy_idle.mjs` tái tạo tất cả ứng viên và FK offline. `--ship` chỉ xuất `idle_male_m1.json`, `idle_male_m2.json`; tái trích cuối đã deep-compare với hai JSON ship. Mỗi JSON dưới 80 KB. Không thêm GLB, không đổi ASSETS_SHA `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`.

Đo toàn hierarchy bằng mixer thật, 60 Hz, ít nhất 16 s và qua các lần wrap, trên **20 rig/full–lite**: P3 thường, P3 Anh Hiển, P4, P5, N1_Nam, N1_body_male, bốn bộ NQ hs/hsw/cn/le. Yaw đầu từ Head→headfront, hông từ hai đùi, chân từ ankle→toe. Tốc độ đầu có cả yaw và quaternion world được trực chuẩn hóa để bỏ cosmetic shear. Trượt chân = đường kính ngang lớn nhất của marker ankle, cùng định nghĩa NPCIDLE2; toe travel báo riêng. Seam lấy mọi trục world và vị trí mọi bone ở hai đầu, đồng thời đo tốc độ qua wrap.

| Clip | Đầu yaw ° | Hông yaw ° | Chân L/R yaw ° | Đảo đầu >5°/4 s | Tốc độ đầu °/s | Trượt ankle cm | Seam ° | Quyết định |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Idle_02 | 1.354 | 3.318 | 1.530/2.235 | 0 | 9.841 | 1.067 | 0.00000468 | Tay dựng, cổ tay rủ; dáng chờ thiếu tự nhiên trong render. |
| Idle_03 | 21.687 | 28.171 | 6.943/8.611 | 4 | 205.927 | 8.555 | 0.00001797 | Cử chỉ gần mặt/đưa tay, giật đầu, trượt chân. |
| Idle_3 | 10.970 | 10.836 | 6.226/5.783 | 1 | 17.694 | 2.256 | 0.00000768 | Trượt cổ chân >2 cm. |
| Idle_4 | 15.561 | 12.379 | 5.564/3.548 | 2 | 27.849 | 2.906 | 0.00000519 | Trượt cổ chân >2 cm. |
| Idle_5 | 2.286 | 3.789 | 1.277/4.352 | 0 | 32.465 | 1.138 | 0.00000627 | Dáng thủ thế, gối chùng; loại sau render. |
| Idle_6 | 2.830 | 2.817 | 1.651/3.272 | 0 | 24.096 | 0.874 | 0.00000704 | Tay xuyên trang phục trên rig thật. |
| Idle_7 | 2.828 | 2.889 | 1.456/1.591 | 0 | 14.563 | 0.598 | 0.00000505 | Tay xuyên trang phục trên rig thật. |
| Idle_8 | 86.099 | 19.252 | 4.907/2.862 | 2 | 197.912 | 3.945 | 0.00000573 | Quay/giật đầu lớn và trượt chân. |
| Idle_9 | 6.259 | 3.284 | 3.844/3.522 | 3 | 20.734 | 0.992 | 0.00000678 | Đổi hướng đầu >2 lần >5° trong 4 s. |
| Idle_10 | 11.764 | 8.455 | 4.702/7.048 | 7 | 71.970 | 2.542 | 0.00001049 | Giật đầu, đổi hướng quá nhiều, trượt chân. |
| Idle_11 | 1.656 | 1.379 | 2.352/1.876 | 0 | 23.016 | 0.599 | 0.00000714 | M1: gọn, cử động nhỏ. |
| Idle_12 | 3.296 | 1.357 | 0.699/0.795 | 0 | 5.627 | 0.322 | 0.00000598 | M2: chậm, bình thản. |
| t2m_1 | 2.433 | 2.812 | 2.041/2.431 | 0 | 9.223 | 1.975 | 0.00001275 | Tay xuyên đồ công nhân; số FK vẫn đạt. |
| t2m_2 | 6.838 | 5.202 | 4.541/9.261 | 0 | 12.195 | 2.451 | 0.00001622 | Trượt cổ chân >2 cm. |

Mọi ô số là giá trị lớn nhất qua 20 rig. Giới hạn task: đầu ≤25°, ≤2 đảo >5°/4 s, tốc độ ≤45°/s, ankle ≤2 cm, seam ≤1°. Task NPCIDLE3 không áp trần yaw chân 2° của task trước: M1 có chân trái 2,352°, được báo nguyên số. M1/M2 toe travel tối đa 0,4571/0,3493 cm; positional seam 0,00000329/0,00000827 cm. Các clip bị loại không được ship.

Bằng chứng đầy đủ: `E/candidates-final20/metrics.json` (280 phép đo), `E/candidate-summary.json`, `E/extract-final20.log`, `E/final-fk-and-geometry-v2.json`. M1/M2 cùng nguồn idle_b SHA-256 `1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0`. Hash JSON ship: `E/deliverable-provenance.json`.

License theo bản MAC_ATTACH `LICENSE_NOTE.md`, kiểm ngày 24/10: Meshy paid output; Service Assets được dùng khi tích hợp vào Customer Output. Không phát hành thư viện animation độc lập hay đăng Meshy Community.

## Kiểm hình học và xem ảnh

CPU skinning/ray parity độc lập trong `tools/npc/idle_geometry.mjs`: vertex bàn tay có >80% trọng số hand so với mặt torso/chân có >70% trọng số body; phát hiện xuyên sâu >2 mm. M1/M2 đạt **680 pose samples** (20 rig × 2 clip × 17 thời điểm), không điểm xuyên quá ngưỡng. Đây là phép kiểm tay/thân ở các mẫu; ảnh trước/bên bổ sung việc xem forearm, trang phục và tổng thể.

Ba clip ban đầu đạt FK nhưng bị loại sau gate hình học thật: Idle_6 có 35 pose lỗi, Idle_7 có 25, T2M 1 có 22, trên các outfit được liệt kê trong `E/geometry-review.json`. Không giảm ngưỡng để giữ chúng. Idle_02 có tay dựng/cổ tay rủ; Idle_5 có dáng thủ thế nên bị loại qua render dù FK đạt. Bổ sung 24 ảnh Metal trước/bên của hai clip này ở `E/rejected-source-review/`, giữ script và `source-overrides.json` ghi rõ chỉ override JSON response trong local QA, không thay repo/gói owner. Idle_03 được flag tay gần mặt/pointing; các clip quay đầu/trượt chân bị loại theo bảng.

Đã xem grid NPC, player, contact front/side và các sheet trang phục full/lite; `E/owner/audit/` có 224 JPEG grid trước/bên ở 0/1/3/5/7/9/12/15 s trên bảy body trang phục. Hai clip giữ chuyển động nhỏ/chuyển trọng tâm nhẹ, không cử chỉ chỉ tay, đưa tay lên mặt hay nhìn quanh trong các frame review. Khoảng hở tay của NPC áo phản quang lớn hơn player; owner có thể so trực tiếp trong gói. Lite P3/P4/P5 có mép mesh thô/hở từ asset ghim, không sửa asset và không dùng ảnh lite để chứng nhận chất lượng mesh mới.

## Gói owner

| Đường dẫn trong E | Nội dung |
|---|---|
| `owner/idle_chon/00000.jpg` … `00239.jpg` | Cùng P3 Anh Hiển, grid 3×2, M1/M2 hoạt động |
| `owner/idle_chon_nguoi_choi/00000.jpg` … `00239.jpg` | Cùng player nam đồng phục học sinh NQ, cùng camera/grid |
| `owner/idle_chon.jpg` | Contact sheet, front + side cho từng ứng viên |
| `owner/tom_tat.txt` | Tiếng Việt, 9 dòng, đủ lý do loại 12 nguồn và cách chọn |
| `owner/frames-manifest.json` | 481 ảnh bàn giao, kích thước/byte/SHA-256; tổng 27.210.654 B |

Hai dãy: JPEG **1280×720, q85, 15 fps, 16 s**; laptop mã hóa MP4. Bốn ô còn lại ghi “ĐÃ LOẠI”, có lý do, không giả lập thêm M-variant. Caption là HTML tiếng Việt tự soạn, không lấy từ content/player input. Camera front-3/4 cố định `[1.65,1.32,3.7]`, target `[0,.98,0]`, fov 30°. Contact có góc thẳng và bên.

Native Apple GPU qua `tools/qa/gpulock.mjs`: TIER 3, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Local HTTP cổng ephemeral, chặn request ngoài local/data/blob, `errors=[]`. Metadata: `E/capture-owner.json`, `E/capture-contact.json`, `E/capture-audit.json`. Lượt contact-only sửa selector nhãn M2; giữ nguyên metadata gốc, `E/capture-owner-reconciled.json` dùng bốn contact row mới để ghi rõ provenance, 480 frame video giữ nguyên. `frames-manifest.json` đã kiểm hash theo file hiện tại.

## Regression

- Focused plain và `--import ./tests/net/register.mjs`: **351 tests, 350 pass, 0 fail/cancel, 1 skip cũ** (gltfpack library.js/WASM không có). Logs `E/focused-plain-v2.log`, `E/focused-register-v2.log`. Gồm npcidle1/2/3, linh_seat, net/economy_review, npc4_seated, npc4_lod_regression, npc4_npcqfix, a2g_npc4_geom.
- Test mới `tests/npcidle3.test.mjs`: **87/87**, không skip/todo, tự import register ở statement đầu, repo modules nạp động sau đó; chạy được plain và preload. Kiểm source identity, rest-delta + Hips translation, FK/wrap/seam trên mọi rig, geometry, M không nhận C3 pose/IK, mặc định C3, giữ các animation khác, nữ/legacy byte parity, và negative control từ idle thô thực sự hỏng.
- Fails-on-base cả hai mode: **87 tests, 32 pass, 55 fail, 0 skip/cancel**. `NPCIDLE3_BASE=1` nạp API variant từ Git base và đo C1/original authored fallback cho numeric control. Base chưa có playback M; đây là kiểm thay đổi hành vi/FK thật cộng đăng ký variant, không giả rằng base đã phát M. Logs `E/fails-on-base-v2.log`, `E/fails-on-base-register-v2.log`.
- Manifest protection oracles rgclean3b/3d: **22/22**, `E/manifest-oracles.log`. Census CIFIX73/84/94 + E10: **12/12**, `E/census-retry.log`.
- `tools/diag.mjs`: game TIER 3 Metal, mọi thực thể OK, **0 lỗi JS**, toàn bộ counter vi phạm bất biến traffic bằng 0; `E/diag.log`.
- `tools/waterbfs.mjs`: **5/5** đích tới được, `E/waterbfs.log`, `E/water_debug.png`.
- `planBuild` default/phocang: **errors=[]**, mỗi plan chứa hai JSON M và module variant. `E/plan-build.json`, `E/plan-build-code-final.log`. Chỉ lập kế hoạch, không build/deploy.

Selector cũng chạy các browser regression cũ theo chế độ headless có sẵn: `tests/e9_xq_labels.test.mjs` (font raster), `tests/gfx_gfx2fixa_draw.test.mjs` (software functional renderer theo mặc định test), `tests/v2/g9_phone.test.mjs` (DOM, GPU disabled), đều pass. Các kết quả software/DOM này không được dùng làm chứng nhận GPU; ảnh owner và diag dùng Metal/gpulock như trên. Gate mới NPCIDLE3 chỉ dùng Node.

## Selector bắt buộc và đối chứng base

Lệnh có timeout 5.400 s, chỉ chọn regression, không full suite:

```text
timeout 5400s node --import E/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 092284a6c6af4398bc184d6badb45cd9c0640985 --run --test-timeout 180000
```

Wrapper ngoài repo chỉ thêm `--test-force-exit` cho child Node test nhằm kết thúc worker giữ event loop trên Mac; không đổi assertion/test selection. Lượt thử trước wrapper được dừng theo PID/ancestry/cwd thuộc chính job, bằng chứng `E/original-selector-stop.json`; không signal process của job khác.

Dòng raw cuối (exit 1), giữ nguyên, không gọi là xanh:

```text
TEST_SELECT pass=6003 fail=44 files=592 ms=3160198 skip=56
```

592 file đã chạy; một file trong 593 selected được Darwin skip. Raw skip 56 gồm fixture/env/TODO có sẵn; không thêm skip/todo trong test mới. Toàn bộ 18 failed files được phân loại; không còn lỗi riêng của deliverable chưa xử lý. Log: `E/test-select-final-run.log`.

Plan cuối: `changed=15 selected=593/1914 full=no`; tập file selected giống hệt lượt --run, không thêm file nào. `E/selector-final-plan.json`, `E/selector-final-plan.log`. Root group của raw run đã nạp shortlist trung gian năm clip trước khi chốt hai clip, và census trước khi track test mới. Các lỗi riêng này đã được xử lý, rồi toàn bộ focused + geometry cuối và census được chạy lại với byte cuối. Không gọi raw selector là một lượt xanh.

Detached `E/base` đúng SHA dispatch. Base/root/v2 dùng preload như selector; Pages/NQ dùng plain như selector; server dùng cwd server. Dependencies hiện có được link, không cài package. Bảng dưới phân biệt lỗi đã sửa, transient đã chạy lại và base/env; không đổi assertion để che lỗi nền.

| File hoặc nhóm | Phân loại / bằng chứng |
|---|---|
| CIFIX73/84/94 + E10 | Resolved: raw chạy trước khi track test mới; retry cả bốn file 12/12, `census-retry.log`. |
| npcidle3 | Resolved: raw còn năm clip trung gian; loại ba clip xuyên đồ, cuối chỉ M1/M2, 87/87 cả hai mode, 351 focused không lỗi. |
| nqcampus4c_detail | Base/pre-existing: T1/T3 cùng assertion “4M task 1b” night switch; `base-root-env.log`. |
| nx20_hermetic_inputs | Base/env: g5b float lệch ulp `-0.7253087079993067` / `-0.7253087079993069`; `base-root-env.log`. |
| nx86_mackit_negative_fixture | Base/env: bốn lỗi Linux prctl trên Darwin; `base-root-env.log`. |
| v2/i1e_activation | Base/env: /proc children ENOENT; `base-v2-env.log`. |
| v2/nx07_migration_scope | Base/env: hai lỗi supervisor yêu cầu Linux /proc/prctl; `base-v2-env.log`. |
| v2/nx75_migration_fixture_lifetime | Base/env: bốn lỗi lifetime/supervisor; `base-v2-env.log`. |
| v2/i1e_proof | Transient/resolved: retry nguyên file head/base đều 3/3 với heap mặc định. |
| pages/build_pages | Base/pre-existing: portrait WebP 10.650 B so oracle 42.648 B, giống base plain; `base-pages-build-plain.log`. |
| pages/rgclean3g_slice | Base/env: hai pending-Promise cancellation giống base plain; `base-rgclean3g-plain.log`. |
| nq/nqname_identity | Base/env: hai pending-Promise cancellation giống base plain; `base-nqname-plain.log`. |
| server/i1a_economy | Base/env: ENOENT `/work/i1a-restart-*`; named-case replay `base-server-paths-env.log`. |
| server/i1e_internal | Base/env: ENOENT `/proc/self/task/<pid>/children`; cùng log replay. |
| server/nx140_gateway_seq_fuzz | Base/env + recovery: raw ba lỗi cùng base (sync/async replay false, child-rss-ceiling). Retry nguyên file head 2/3: sync và valid sequences xanh, async replay false còn lại giống base. `base-nx140-full.log`, `head-nx140-full.log`. |

`E/selector-classification.json` liệt kê đủ từng file trong 18 failed files, log đối chứng và trạng thái; `E/selector-coverage.json` đối chiếu đủ 593 selected, 592 executed + một Darwin skip, không phát sinh selected file chưa chạy. Các lỗi base/env này chờ laptop CI Linux theo MAC TEST RULE; chúng không phải lỗi deliverable NPCIDLE3.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do /proc/watchdog, là base/env; laptop CI chạy lại Linux. Các skip fixture/env cũ giữ nguyên trong raw counts. I1e proof từng OOM ở raw run; retry nguyên file cùng heap mặc định xanh 3/3 trên cả head/base (`E/head-i1e-proof-retry.log`, `E/base-i1e-proof-retry.log`): transient đã được giải quyết, không gọi là cùng lỗi OOM trên base.

## Test oracles updated

- `tests/npcidle2.test.mjs:128`: trước `['C1','C2','C3']`, sau `['C1','C2','C3','M1','M2']`. Quyết định được viện dẫn: task NPCIDLE3 bước 3 bắt buộc giữ C1–C3 và thêm shortlist M; chỉ cập nhật assertion ghim đúng hành vi cũ.
- `tests/pages/rgclean3b_slice.test.mjs:337` và `:341`: trước không có `maleIdleInclude` và array chỉ `[campusInclude,schoolInclude,culturalInclude,idleInclude]`; sau thêm regex đúng một row `content/npc4/idle_male_m{1,2}.json` ở đúng trước idle_n1, rồi thêm `maleIdleInclude` vào phép trừ. Mọi byte còn lại vẫn so hash như cũ.
- `tests/pages/rgclean3d_slice.test.mjs:223` và `:229`: cùng before/after và giữ nguyên mọi assertion khác. Quyết định được viện dẫn cho hai test Pages: WRITE_SET NPCIDLE3 cho phép chính các subtraction regex rgclean3b/3d khi JSON mới cần một include. `tools/pages_manifest.json:400` có đúng một row mới; brace expansion khớp đúng hai file.

## Incidental

`tests/e10_hermetic_census.test.mjs:33`: thêm đúng **một dòng** registry cho bounded offline Git asset/base reads của test mới; trước chưa có entry npcidle3, sau có hợp đồng immutable pin/base và fail nếu input thiếu. Không đổi assertion logic. Áp dụng CENSUS INCIDENTAL 13/11, tổng incidental một dòng.

## Phạm vi và bàn giao

Thay đổi trong WRITE_SET NPCIDLE2 + JSON shortlist, tools/npc, test mới và manifest/protection exceptions được task nêu. KNOWLEDGE có một đoạn NPCIDLE3 cạnh ghi chú NPCIDLE1/2. `js/npc4.js`, `js/n1_character.js`, `js/n1_assets.js`, `js/character.js`, `content/npc4/idle_n1.json` byte-identical với dispatch; nữ và các đường ghế/đi bộ/đi xe giữ nguyên, các regression liên quan xanh.

Không push/deploy/release/restart, không đổi ASSETS_SHA, không gọi mạng ngoài local render, không đọc credential/auth homes, không cài package, không dùng child agent. Source GLB chỉ ở attachment/E, repo ship hai JSON số. Báo cáo docs/E cùng byte; toàn bộ code/QA/báo cáo được commit trên nhánh riêng sau khi chốt selector.

STATUS: GO
