# NQSYNC1 — động tác N1, vỗ tay đồng bộ, chào cờ cả sân

Base cố định: `cebe77f81901141eff417876f2d059bac93a0ebd` (live hotfix line). Nhánh: `mac/NQSYNC1`. Ngày: 18/11/2026. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NQSYNC1`.

## Kết quả

- **Xong item 1:** N1 nam/nữ mặc đồng phục và N1 thường đứng nghiêm/vỗ tay trên chính skeleton, giữ quần áo và không bật thân cam. Attention là đứng thẳng, tay dọc thân, không đưa tay lên trán. Lớp procedural quaternion trộn 0,22 s trên Idle, bake IK một lần mỗi skeleton, khôi phục trước mixer mỗi tick, dựng lại khi thay giới/LOD. Attention bỏ thế chân chéo Idle nữ và dùng nguyên solver sole đang có. Rig remote cũng chạy được lớp pose này; vỗ tay nhận qua mạng dùng lớp đó.
- **Xong item 2 theo phương án dự phòng chủ giao:** vỗ tay gửi/nhận **emote 3** qua hook và `net.social.emote` hiện có, giữ N1 cả trong fade; avatar procedural vẫn nhận vỗ tay. Không đổi protocol/server.
- **NOT DONE — đồng bộ attention:** giữ chào cờ cục bộ, đúng fallback được phép ở item 2. Release-2 `9e86c4f06` đã dùng đủ ID 1–24; không có attention/salute và không có ID trống phù hợp. Không dùng ID cúi chào/nhảy/chắp tay để tránh old client hiển thị sai động tác. Test thực thi renderer remote của release 2 với ID 3 rồi 0, không lỗi và đúng pose; danh sách ID/key cũ và hiện tại trùng nhau.
- **Xong item 3:** pha `flag` hiện nút “Đứng nghiêm chào cờ” trong toàn polygon `SITE.yard`, kể cả mép sân và vùng xa hơn 25 m. Nhiệm vụ học sinh chấp nhận cả sân trong pha flag; giữ đường near-25 m có sẵn và bán kính thăm cột cờ ngoài lễ. Event `flag_visit` tiếp tục hoàn thành bước visit như trước.
- **Xong item 4:** luôn hướng cờ khi đứng nghiêm, nhả khi đi **>0,5 m** hoặc hết pha; vỗ tay giữ **≥3 s**. Hạt chỉ cục bộ: đo cùng cảnh bật/tắt burst trên TIER 1 thêm **2 draw call / 96 triangles**, nên không nhân chi phí đó trên các client nhận.

Không thêm asset/tải asset mới, không Meshy; dùng các blob đã có ở pin asset `76247b71f3fe1efbebd1c60a36cace698ab9333a`. `clip-inventory.json` ghi clip thực tế của N1 nam/nữ và đồng phục học sinh: Idle, Walk, Run, Wave, Phone, Sit, Stand, SitDown (một số rig thêm WalkHappy/Pocket/HairTuck), không có clap/attention. Giữ content table Việt/Anh hiện có; không thêm UI text tự phát.

## Phạm vi mã và provenance

Chỉ bốn runtime file: `js/n1_character.js`, `js/net/remote_avatars.js`, `js/nq/yard/acts.js`, `js/nq/role/tasks.js`. `KNOWLEDGE.md` chỉ append, mọi byte tiền tố giữ nguyên. Không sửa glue/main/view/CSS/content/server. `js/main.js` vẫn **1798 dòng**.

SHA-256 N1 cuối: `370d5c0e26e19b1ee87c0c9018095a4312e3d04127c305ccb0f85bcf0cf55542`.
`tests/net/nqsync1_repin.test.mjs` gỡ đúng các hunk NQSYNC1 rồi phải khôi phục SHA base `36c09173fcdcf9eb0684b46a2046c288518d70da59ce184d85b28c2b0150810f`; tiếp theo test NQCROWD1 gỡ đúng hunk sole của nó. `alignSoles`/`remoteSoles` không đổi byte. Kiểm tra parity vẫn xanh. `final-static-checks.json`: toàn bộ 15 file JS/MJS mới/đổi qua `node --input-type=module --check < file`, `git diff --check` sạch. `repo_hygiene_evidence` xanh plain/preload (`hygiene-plain.log`, `hygiene-preload.log`), E được gitignore.

## Chứng minh GPU / hai client

`gpu.mjs` chạy hai full game client nam A/nữ B trong hai context của **một** Chrome native GPU qua `node tools/qa/gpulock.mjs run -- ...`, server local port 0, `INVITE_REQUIRED=false`, `PGLITE_DIR=memory`, bốn cờ `NQ_BOARD/LOOK/FLOWERS/CLASSPHOTO_ENABLED=true`. Chặn network ngoài localhost; đóng browser/server do job tạo sau lượt chạy. Không Docker, không chạm production.

GPU: **ANGLE Metal / Apple M5 Ultra**, TIER 1, 1100×760, DPR 1, lite. Đây là phép đo đường TIER 1 trên Mac, không phải cam kết FPS trên điện thoại. `base-gpu.json` và `branch-gpu.json`: **12 ảnh mỗi phía, 0 page errors**, không failure. Base phục vụ đúng bốn runtime file tại pinned base; cùng asset và luồng hành động. Hai phía vỗ tay đổi vai A→B và B→A với đồng phục, rồi không đồng phục. Base nhận không có event vỗ tay từ N1; branch nhận ID 3, giữ root N1 hiện và tay chuyển động. Attention ở vị trí xa sân: base trigger false; branch true. Ảnh remote attention được ghi rõ `local-only` để không hiểu nhầm thành đã sync.

| Chứng cứ | Trước | Sau |
| --- | --- | --- |
| Nữ đứng nghiêm, nút cả sân | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-local-female-uniform-salute.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-local-female-uniform-salute.png) |
| Nam đứng nghiêm | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-local-male-uniform-salute.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-local-male-uniform-salute.png) |
| B nhìn A đồng phục vỗ tay | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-remote-male-uniform-clap.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-remote-male-uniform-clap.png) |
| A nhìn B đồng phục vỗ tay | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-remote-female-uniform-clap.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-remote-female-uniform-clap.png) |
| B nhìn A thường vỗ tay | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-remote-male-plain-clap.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-remote-male-plain-clap.png) |
| A nhìn B thường vỗ tay | [base](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/base-remote-female-plain-clap.png) | [branch](/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/branch-remote-female-plain-clap.png) |

Các ảnh local clap và remote salute bổ sung nằm cùng thư mục (24 ảnh cuối). Các `pilot*-branch-gpu.*` là lượt sửa harness trước đó, không dùng làm bằng chứng nghiệm thu. JSON cuối ghi joint positions, N1 visibility, emote events, particle cost và lỗi trang.

## Chi phí remote

`bench-paired.mjs` theo đường frame NQCROWD1, real GLB/skeleton/mixer/soles; chỉ bỏ texture decode cho Node. Base và branch chung process, warmup 240 ticks, **7 cặp AB/BA × 360 ticks**, snapshot/dt xác định. Báo median tỷ lệ từng cặp để giảm nhiễu ~40 job chung host; cột thời gian là median ms/frame. `paired-bench.json` ghi đúng hash runtime cuối.

| Rig | Chuyển động | Base ms | Branch ms | Median tỷ lệ cặp |
| --- | --- | ---: | ---: | ---: |
| 20 | walk | 1.9630 | 1.9479 | -1.15% |
| 20 | mixed | 1.6236 | 1.6217 | +0.25% |
| 40 | walk | 4.1518 | 4.2808 | +2.66% |
| 40 | mixed | 4.1023 | 4.2894 | +3.46% |

Tất cả dưới +5%. Lượt đo độc lập ban đầu `base-bench.json`/`branch-bench.json` có nhiễu scheduling (40 rig từng ra >5%); không dùng để kết luận. Cặp AB/BA ở cùng process là phép kiểm soát sau đó, giữ nguyên raw samples.

`bench-clap.mjs`: so ngay trên branch giữa idle và **tất cả rig vỗ tay mỗi 3 s**, không có particle ở remote:

| Rig | Idle ms | Clap ms | Median tỷ lệ cặp |
| --- | ---: | ---: | ---: |
| 20 | 1.2281 | 1.2579 | +2.32% |
| 40 | 2.6856 | 2.8166 | +4.30% |

## Regression mới và regression bắt buộc

Cả bốn test mới tự nạp register ở câu đầu, rồi dynamic import repo modules; chạy plain và `--import ./tests/net/register.mjs`.

- `tests/net/nqsync1_gestures.test.mjs`: **5/5 xanh mỗi mode**, nam/nữ local/remote attention + clap + ease + Idle sau Wave + body visibility; remote uniform/plain/procedural và mọi tick fade. **5/5 đỏ trên base mỗi mode**.
- `tests/nq/nqsync1_yard.test.mjs`: **5/5 xanh mỗi mode**, grid toàn sân/mép/xa, hai task, không gửi ID attention, quay tại chỗ, >0,5 m/end phase, clap 3 s, ngoài lễ/indoor giữ giới hạn. **5/5 đỏ trên base mỗi mode**.
- `tests/net/nqsync1_old_client.test.mjs`: **1/1 xanh mỗi mode**, tương thích ID release 2 và thực thi old remote path.
- `tests/net/nqsync1_repin.test.mjs`: **1/1 xanh mỗi mode**, provenance hunk và hash pins.

Red-on-base dùng `base-register.mjs`/`base-loader.mjs` overlay đúng bốn file runtime từ `git show cebe77f…:<path>`, giữ nguyên test mới; log `base-nqsync1_*-{plain,preload}.log`. Tổng **10 functional cases đỏ base → xanh branch ở cả hai mode**. Không coi compatibility/provenance test là fails-on-base feature regression.

`final-changed-tests.log`: 16 lượt cuối, tất cả xanh: gestures, repin, NQCROWD1, old client, yard, NQA5, NPCIDLE3 (87), NPCIDLE4 (43), mỗi file hai mode. `tests/nq13-plain.log`/`tests/nq13-preload.log`: integration 20/20 mỗi mode.

`direct-tests.txt` liệt kê đủ 58 file gọi/đọc literal các runtime/pin thay đổi và danh sách task yêu cầu. Chạy từng file một, cả hai mode: **116 lượt, 97 xanh, 19 base/env**; không còn regression riêng của job. `direct-results.json` và `tests/base-*` ghi phân loại. Các required NQA5, NQCROWD1, emote_anim, remote_avatars, n1_remote, remote_pose, NPCIDLE3/4, NQ18, nqpolish1_pose, NQ06 đều xanh trong mode đã có register; các file self-load xanh cả hai mode. Class-photo vẫn upright, không sửa code classphoto.

Sau commit mã `c3d3cc49b`, rà lại mọi literal path của tất cả file đổi (kể cả registry/docs) và chạy thêm **10 file × 2 mode** trong `extra-tests.txt`: **8 xanh, 12 base/env**, cùng tên assertion/lỗi trên base. `extra-results.json` và `tests/extra-*` giữ kết quả. Tổng direct/reference: **68 file, 136 lượt, 105 xanh, 31 base/env**, không regression riêng của job. Không chạy lại selector rộng.

19 base/env của loạt direct gồm E10 ở cả hai mode và 17 test cũ không tự nạp register ở plain (`ERR_MODULE_NOT_FOUND`/import setup), cũng đỏ như vậy trên pinned base. Các plain-only file: `tests/gfx_xb4b_contact.test.mjs`, `tests/gfx_xb7_hooks.test.mjs`, `tests/net/avatar_update_ranges.test.mjs`, `tests/net/emote_anim.test.mjs`, `tests/net/fixride.test.mjs`, `tests/net/helmet_remote_relb.test.mjs`, `tests/net/helmet_state_relb.test.mjs`, `tests/net/helmets_n1.test.mjs`, `tests/net/n1_preload.test.mjs`, `tests/net/n1_remote.test.mjs`, `tests/net/n1_rig.test.mjs`, `tests/net/nametags.test.mjs`, `tests/net/nqod1_standin.test.mjs`, `tests/net/remote_avatars.test.mjs`, `tests/net/remote_feel.test.mjs`, `tests/net/remote_look.test.mjs`, `tests/net/remote_pose.test.mjs`. Không sửa các loader test cũ ngoài scope.

## Test selector và phân loại base/env

Đã chạy tool được chỉ định với timeout **5400 s**, concurrency 1, `HPW_TEST_CONC=1`, TMPDIR riêng của job. Raw discovery theo pinned base chọn **570/2115, full=no** (`selector-info.log`/`selector.json`). Task đồng thời cấm lượt selector rộng 53 phút và yêu cầu tất cả named/direct-reference tests: không chạy raw 570 hoặc full suite; cấp `--files-from direct-tests.txt` để giới hạn seed đúng 58 file. Tool tự mở rộng seed thành **153/2115**, quarantine Darwin một file, thực chạy **152 file**. Đây là selector có giới hạn scope, không phải giả vờ đã chạy raw diff selection. Không có FULL nên không dùng nhãn SELECTOR_FULL_SKIPPED.

Lệnh:

```sh
HPW_NO_DEPLOY=1 HPW_TEST_CONC=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQSYNC1 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --files-from /Users/macstudio/hp-world-work/jobs-out/NQSYNC1/direct-tests.txt --run --concurrency 1
```

Dòng nguyên văn từ `test-select.log`:

```text
TEST_SELECT pass=1833 fail=25 files=152 ms=1280911 skip=53
```

15 file đỏ ban đầu: hai oracle cũ được sửa (N1 preload **7/7 preload**; NQOD1 costume **12/12 mỗi mode**), một transient NX77 native process/RSS đã rerun **6/6 trên cả base và branch**. Còn **22 assertion failures trong 12 file**, đều có cùng lỗi trên pinned base, giữ nguyên. `selector-classification.json` ánh xạ từng file/log:

- `tests/cifix122_actgear2_inputs.test.mjs` → `tests/selector-base-tests_cifix122_actgear2_inputs.test.mjs.log`.
- `tests/cifix73_hermetic_fixtures.test.mjs` → `tests/selector-base-tests_cifix73_hermetic_fixtures.test.mjs.log`.
- `tests/cifix84_nqoc_env_gate.test.mjs` → `tests/selector-base-tests_cifix84_nqoc_env_gate.test.mjs.log`.
- `tests/cifix94_nqocq3_input_contract.test.mjs` → `tests/selector-base-tests_cifix94_nqocq3_input_contract.test.mjs.log`.
- `tests/e10_hermetic_census.test.mjs` → `tests/selector-base-tests_e10_hermetic_census.test.mjs.log`.
- `tests/nqo/nqoc_build.test.mjs` → `tests/selector-base-nqoc-build.log`.
- `tests/nx20_hermetic_inputs.test.mjs` → `tests/selector-base-tests_nx20_hermetic_inputs.test.mjs.log`.
- `tests/nx225_hermetic_census.test.mjs` → `tests/selector-base-tests_nx225_hermetic_census.test.mjs.log`.
- `tests/nx86_mackit_negative_fixture.test.mjs` → `tests/selector-base-tests_nx86_mackit_negative_fixture.test.mjs.log`.
- `tests/pages/build_pages.test.mjs` → `tests/selector-base-pages-build.log`.
- `tests/v2/nx07_migration_scope.test.mjs` → `tests/selector-base-v2-nx07-preload.log`.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` → `tests/selector-base-v2-nx75-preload.log`.

Nguyên nhân: E10 thiếu bốn registry dòng cũ NQA12 clock + NQPOLISH1 feedback/pose/shuttle và các census wrapper kế thừa; NX20 có sai khác float `g5b` trên Mac; NX86 cần Linux `prctl`; NX07/NX75 cần Linux `/proc` supervisor; NQOCFU extractor thiếu biến `remoteSoleMatrices` đã có trên base; Pages pin CDE sai kích thước **10650 ≠ 42648** trên cả base/branch. Pages base chạy đúng failing test name, v2 base chạy cả mode selector preload. Không sửa bất kỳ assertion nào trong các lỗi này. Kiểm tra Pages trực tiếp trên commit mã `c3d3cc49b` (`tests/postcommit-pages-build.log`) cũng tới đúng lỗi CDE 10650 ≠ 42648, sau assertion `plan.errors` rỗng; đây không phải lỗi build mới do NQSYNC1.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` được tool ghi base/env; laptop CI chạy lại trên Linux. Các test browser có sẵn được để chạy headless theo selector; không dùng Node-only để từ chối. Không chạy full suite.

## Test oracles updated

Chỉ sửa kỳ vọng cũ mâu thuẫn trực tiếp NQSYNC1; không xóa test hay yếu hóa assertion không liên quan. Quyết định owner được dẫn là các item 1–4 trong spec NQSYNC1 giao cho job này.

| File:line | Trước → sau | Quyết định |
| --- | --- | --- |
| `tests/nq/nqa5_yard_acts.test.mjs:3`, `:87`, `:96`, `:97` | import/ràng buộc SALUTE_RADIUS 25 m; ngoài 26 m bị từ chối → bỏ import, kiểm ngoài polygon và điểm xa trong polygon | item 3, cả sân trong pha flag |
| `tests/nq/nqa5_yard_acts.test.mjs:218`, `:219` | uniform không playClip (0) → một clip có `nqAttention:true` | item 1, động tác trên N1 |
| `tests/nq/nqa5_yard_acts.test.mjs:226` | không gọi stop (0) → stop một lần | item 4, nhả pose khi di chuyển |
| `tests/nq/nqa5_yard_acts.test.mjs:230`, `:231` | uniform không emit/send → hook emote 3 và social `[3]` | items 1–2 |
| `tests/net/n1_preload.test.mjs:102`, `:121`, `:122` | mọi non-wave dùng procedural → ID 3 giữ N1, ID 2/6 giữ kỳ vọng cũ; đổi tên test cho đúng | item 1 |
| `tests/net/nqod1_costume.test.mjs:112` | compatibility true với 2/3/6 → `id !== 3` | item 1 |
| `tests/npcidle3.test.mjs:126`, `tests/npcidle4.test.mjs:67` | pin N1 `36c09173…` → `370d5c0e…` | item 1 và yêu cầu re-pin có provenance |
| `tests/net/nqcrowd1_remote_rig_cost.test.mjs:156` | undo trực tiếp hunk NQCROWD1 → trước đó undo đúng hunk NQSYNC1, rồi kiểm nguyên chain cũ | item 1, giữ chính xác remoteSoles |

## Incidental

`tests/e10_hermetic_census.test.mjs:16`: thêm **một dòng** registry cho test mới `nqsync1_old_client`, mô tả release-2 fixture owner chỉ định, Git read timeout 30 s, thiếu fixture thì fail chứ không skip. Không đổi assertion logic; thuộc ngoại lệ census incidental ≤10 dòng của host rules. Bốn missing input dòng cũ nêu trên không tăng vì job này.

## Bàn giao

Bản report này được ghi giống nhau tại `docs/NQSYNC1_REPORT.md`, `E/NQSYNC1_REPORT.md` (ignored, không commit) và `/Users/macstudio/hp-world-work/jobs-out/NQSYNC1/NQSYNC1_REPORT.md`. Mã/test/KNOWLEDGE/report docs commit cục bộ trên nhánh job. Không push/deploy/release, không đổi noibo, không child agent, không server restart hay truy cập production. Temp fixture của job được dọn khi các lệnh hoàn tất; evidence giữ trong jobs-out.

STATUS: GO
