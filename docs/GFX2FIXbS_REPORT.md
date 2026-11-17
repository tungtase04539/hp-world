# GFX2FIXbS — đối chứng OFF đồng bộ đồng hồ, giữ bloom C3

**NO-GO**: ma trận CLOCK-EQUALIZED cuối còn pixel C1 PC và instance ổ gà vượt bound. Không cấp Provides PASS; `docs/GFX2FIXb_REPORT.md` giữ `GFX2FIXb_FIX: FAIL`.

MERGE_AFTER: REL2_CUT. **HOLD_MERGE until REL2_CUT**. Nhánh `mac/GFX2FIXbS`; chỉ commit local tiếng Việt, không push/deploy/release, không agent con. BASE/diff ghim duy nhất `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`.

E = `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS`; ảnh, recipe, manifest và log ngoài commit. Bản này đồng nhất với `E/GFX2FIXbS_REPORT.md`.

## Kết quả và phần đã sửa

- Supplier `setTrafficClock` trong `js/main.js:240` dùng 0 ngay trước buildWorld khi và chỉ khi `qaAllowed() && qa=1 && timefreeze=1`; không chờ createWeather, tránh signal buffer ghi phase native ở lần đầu.
- `js/shopsign_atlas.js`: `aSignBorn=-0.35`, `uSignNow=0` dưới cùng guard, cả biển mới stream vẫn fade đủ. Clock thật giữ nguyên cho raster/upload budget. Sau reset allocator nhàn rỗi, seed toàn slot matrix/birth/ready/visible và mip CPU để loại lịch sử phố trước; không lọc resource khỏi phép đo.
- `js/traffic.js`: dưới cùng guard, seed phần interleaved buffer chưa dùng, kể cả batch count=0, bind đúng set và seed shadow tail. Không sửa pose live, population/profile/budget hay default gfx2 OFF.
- Bloom RFUFU giữ nguyên tại `js/gfx/xb4_install.js`: `bloom.strength=keys.bloom*(1-daylight+daylight/9)`. Rain/wet freeze hiện hữu trong `weatherfx.js` giữ nguyên. Không sửa look ON C1–C6.
- `tests/gfx_gfx2fixb_weatherclock.test.mjs`: 45 ca, gồm startup signal, birth clock, stream/reset history, traffic tails và public/localhost/LAN thiếu điều kiện guard. Statement đầu tự nạp register, repo modules import động.
- `KNOWLEDGE.md`: một đoạn trong phần GFX2FIX giải thích đối chứng clock-equalized và lịch sử buffer QA.

## Kế hoạch khóa và REF

[evidence-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/evidence-plan.json) khóa lúc `2026-11-17T04:31:26.446704Z`, trước candidate capture đầu tiên. SHA-256 không đổi: `f5b2d541cd85434e9658cae8078d5141f6cbcc434fe337bdfc3d5bfe844f3f04`.

PC T3 1280×720 DPR1; phone T1 390×844 DPR3 (buffer 1170×2532). Dùng đúng 8 scene/14 frame, variant và camera RFUFU/GATEBPREV; gfx2 OFF, qa=1, timefreeze=1, perfstatic=1, Math.random seed 314159. [input-camera-control.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/input-camera-control.json) kiểm scene/camera giống commit RFUFU, plan mở đúng 14 frame và state camera giống nhau trong từng bộ bốn boot. Date/performance/RAF native, không chèn virtual clock. Settle ≤15 s rồi +40 rendered frames. Từng thiết bị boot REF a1 → HEAD a1 → HEAD a2 → REF a2. Mỗi frame có bound riêng `max(REF a1↔a2, HEAD a1↔a2)` cho RGB MAD toàn ảnh, resource, linked shader và instance multiset L1; so tổng byte RGB nguyên để không làm tròn. Mọi cross pair phải trong bound, zero request path mới. Không mask/tolerance hoặc thêm pair sau FAIL.

Đã kiểm `git cat-file -e <sha>^{commit}` cho đủ bốn commit; không fetch. REF là scratch worktree từ BASE ghim, diff từng merge với first parent và `git apply -R --3way` theo thứ tự ngược. [ref_recipe.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/ref_recipe.json) ghi đủ 50 hunk, nội dung/ID/hash, patch đảo, hunk giữ, giải xung đột và source hashes từng phase.

| Merge chuỗi | Hunk reverse | Hunk clock giữ |
|---|---:|---:|
| c189e81ceb28a6e4f6498526b72524ed6d7530d2 | 16 | 0 |
| dec82937a61c8fe0d6b7a574c3f7214ac0497cd7 | 19 | 0 |
| d5b9cd3a89bc61d8ef2d16ba67b83446e00907c4 | 2 | 9 |
| 4a03448addb1f27fa56ed19915e437bbaefbd9a9 | 1 | 3 |
| Tổng | 38 | 12 |

Các hunk giữ: audio weather/file clocks, cloud windowClock/elapsed, light grid/stagger timefreeze, rain/wet/traffic clock và import/helper cần thiết. D5b9 chỉ đảo comment lamps và override immediate endpoint trong tod; 4a đảo bloom. Hai conflict clouds giải bằng giữ clock QA và các dòng ngoài chuỗi đến sau, đảo phần appearance. Trước ma trận cuối khôi phục cả khai báo local skyMips không dùng để hunk clock giữ giống HEAD. Ba patch QA mới main/atlas/traffic đưa giống hệt vào REF; recipe lưu patch và hash. [ref-final.diff](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/ref-final.diff) giữ diff thực tế.

## Ma trận OFF cuối

Một ma trận ban đầu và đúng **một** ma trận đầy đủ sau sửa, mỗi ma trận 8 boot/112 ảnh. Giữ toàn bộ kết quả FAIL ban đầu tại [initial/off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/initial/off-parity.json); phone ban đầu đạt, PC trượt resource/instance C1 variant và C2 main. Lượt cuối hoàn tất 04:46:32–04:53:58 UTC, đúng thứ tự, không retry. [final/progress.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/final/progress.json), [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/off-parity.json):

| Thiết bị | So sánh | Max MAD | Pixel | Resource | Shader | Instance | New paths |
|---|---|---:|---:|---:|---:|---:|---:|
| pc | REF A/A | 0.000090060764 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc | HEAD A/A | 0.000014467593 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| pc | HEAD vs REF a1 | 0.000075954861 | 12/14 | 14/14 | 14/14 | 8/14 | 0 |
| pc | HEAD vs REF a2 | 0.000065104167 | 12/14 | 14/14 | 14/14 | 8/14 | 0 |
| phone | REF A/A | 0.000000000000 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone | HEAD A/A | 0.000081801938 | 14/14 | 14/14 | 14/14 | 14/14 | 0 |
| phone | HEAD vs REF a1 | 0.000081801938 | 14/14 | 14/14 | 14/14 | 13/14 | 0 |
| phone | HEAD vs REF a2 | 0.000000000000 | 14/14 | 14/14 | 14/14 | 13/14 | 0 |

Số `n/14` là số frame đạt gate cột tương ứng; MAD là trung bình byte RGB, không chia 255. Resource và shader đều đạt mọi cross frame, zero đường request mới trên cả hai thiết bị. Tổng gate vẫn FAIL: PC pixel 12/14 và instance 8/14; phone instance 13/14 ở cả a1/a2.

## Ablation và owner còn mở

Đã bisect hai nửa reverse hunks (35/3), no-reverse, rồi sign-clock-only/traffic-clock-only trước sửa. Bộ diagnostic sau ma trận cuối kiểm full REF, restore half A, restore half B và no-reverse; ba patch guard mới giống nhau ở mọi vế. Đây là diagnostic, không phải pair nghiệm thu, không được thêm vào bound. [ablation-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/ablation-plan.json), [final-ablation/comparisons.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/final-ablation/comparisons.json).

| Sai lệch cuối | Owner và bằng chứng | Mức vượt |
|---|---|---|
| PC C1 main, cả a1/a2 | `lmp_nhahat_nh_banners`, material `lm_nhahat_banners`; băng rôn trái Nhà hát | RGB sum 164 > 0, MAD 0,000059317130; 59 pixel |
| PC C1 variant, cả a1/a2 | Cùng owner; rect delta `(657,266)`–`(672,272)` | RGB sum 180 > 0, MAD 0,000065104167; 67 pixel |
| PC C2 variant; C3 main/variant; C4 main/variant; C8 main | Mesh ổ gà CircleGeometry không tên, constructor `js/potholes.js:21` | Instance L1 2 > 0 ở cả a1/a2 |
| Phone C8 main | Cùng owner ổ gà | Instance L1 2 > 0 ở cả a1/a2 |

[off-owner-deltas.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/off-owner-deltas.json) giữ đủ 18 comparison FAIL và multiset/hash hai vế. Raycast tại các pixel C1 xác định băng rôn ở `js/lm/nhahat.js:267`, atlas `js/opera_banners.js:231`: [C1_main-raycast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/residual-diagnostic/head/C1_main-raycast.json). C1 vẫn bằng pixel REF sau restore mỗi nửa, restore hết reverse hunks và một diagnostic dùng source HEAD nguyên vẹn. Vì vậy **chưa chứng minh được hunk chuỗi gây pixel C1**; không ghi nhầm đó là noise hoặc tuyên bố đã sửa. Nguyên nhân sâu hơn của owner này còn mở.

Constructor trace của diagnostic (chỉ scratch lib/three.core.js, không đổi RNG) xác định mesh count=4 là ổ gà. Node diagnostic [pothole-history.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/pothole-history.json) dùng production potholes/instcull, chỉ thay thời điểm register trước/sau frame đầu, tái hiện chính xác hai hash của FAIL cuối, cùng count=4:

- `38dbcec641a28fa2f7a419a5ddc43f5ac8da570fcc381c55bc71baef34593f62` — snapshot identity trước update.
- `87a3b0db1e8209b3abca71520b7774e72c0d1608f30fbdee10f10bbadbe96a7e` — snapshot sau khi điền pose.

Owner cụ thể: `potholes.js:28` dùng tích lũy dt 500 ms, không gắn dyn/noCull; `instcull.js:21` giữ snapshot đầu, `:48` dùng performance.now native 400 ms, `:64` luôn copy snapshot dù count chỉ cập nhật khi roster đổi. Hai owner tranh ghi cùng buffer, kể cả frame count=0 còn tail lịch sử. Không quy delta này cho traffic sau khi đã có trace và repro đúng hash.

Đã dùng hết một ma trận đầy đủ sau sửa theo plan. Không đổi runtime nữa, không chụp lại để tìm xanh, không loại mesh không tên/ẩn hoặc tăng A/A bound. Bàn giao owner mở và giữ FAIL.

## Bloom C3 và ảnh owner

Test bloom 5/5 plain và preload; regression đủ trên Metal cũng xanh. Một real-GPU PC T3 C3 07:00 trời mây height-OFF đạt **Weber 0,803397615907733 ≥0,60**. Công thức `abs(Yfog−Yrail)/Yfog`, giải mã sRGB rồi Rec709 tuyến tính; rail `(89,386,4,31)`, fog `(96,386,7,31)` đúng rectangle đã khóa.

| C3 PC | Production | Height-OFF |
|---|---:|---:|
| TRƯỚC d5b9cd3 | 0,130960603 | 0,164643652 |
| SAU HEAD | 0,510909333 | 0,803397616 |

[c3-contrast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/c3-contrast.json) và ảnh gốc kèm manifest; không đổi camera/vùng đo. C1 giữ các khối mây hoàng hôn; đã xem sheet. Phone T1 ảnh C3 trước/sau giống nhau ở lượt này, không suy đó là chứng minh tương phản PC hoặc parity OFF.

Owner package: [owner/index.html](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/owner/index.html), [owner-sheet.png](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/owner/owner-sheet.png), [tom_tat.txt](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/owner/tom_tat.txt) (7 dòng). Sheet 1600 px rộng ≤2000; caption tiếng Việt bằng HTML, không SVG text. TRƯỚC đúng scratch commit d5b9cd3, SAU cùng source HEAD của ma trận cuối; PC T3 + phone T1, C1 hoàng hôn và C3 07:00 trời mây.

Mọi capture nghiệm thu qua gpulock, từng browser một, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Source/image hashes và GL errors zero được kiểm trong [final-evidence-review.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/final-evidence-review.json). Có 12 capture ON không đạt strict street settlement; ghi nguyên trong [capture-warnings.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/capture-warnings.json). Street/facade và asset local thiếu là giới hạn đã ghi, thuộc GFX2FIXd; không dùng làm lý do thay parity bound. Năm manifest diagnostic riêng cũng đạt kiểm source/image/GL trong `diagnostic-review.json`; instrumentation được ghi rõ, không đưa vào phép nghiệm thu.

## Kiểm thử và selector

- Regression clock: HEAD **45 pass / 0 fail** cả `node --test` thuần và `--import ./tests/net/register.mjs`; BASE ghim **33 pass / 12 assertion fail** ở cả hai chế độ. Red là supplier, sign birth/reset và traffic buffer assertions; không phải import/setup/timeout. [green-weatherclock-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/green-weatherclock-plain.log), [green-weatherclock-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/green-weatherclock-preload.log), [red-base-final-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/red-base-final-plain.log), [red-base-final-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/red-base-final-preload.log).
- [native-controls.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/native-controls.json): 16 case public/localhost/LAN ngoài đủ ba điều kiện, so production BASE↔HEAD byte toàn supplier, atlas birth/matrix/texture, traffic buffer/count và hai lịch sử; tất cả giống nhau.
- Manifest 26 file gồm toàn `gfx_gfx2fixb_*`, `gfx_xb4a_*`, `gfx_xb4d_*`, `gfx_xb4h_patches`: **169/169 pass, zero skip**, native Metal/gpulock, serial. [explicit-gates-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/explicit-gates-preload.log). Invocation đầu thiếu register làm 12 file cũ không resolve three; giữ log `explicit-gates-without-register.log`, đã sửa runner thêm preload và chạy lại đầy đủ. Không sửa test để che lỗi invocation.
- ESM syntax từng JS/test đổi bằng `node --input-type=module --check < file`, `git diff --check`, protected source hashes, evidence hygiene: kết quả cuối ghi ở hồ sơ kiểm chứng.

```text
HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1 GFX2FIXB_NATIVE=1 timeout 21600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run --no-cache --concurrency 1 --test-timeout 1500000
TEST_SELECT pass=8741 fail=35 files=778 ms=6564380 skip=45
```

Selector chọn 779/1990 file, `full=no`; sau quarantine Darwin, chạy 778 file. Không chạy full suite. `TEST_SELECT_WAIT` là chờ slot bình thường; `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env (/proc), Linux CI chạy lại. Selected browser tests chạy headless theo danh sách; kết quả SwiftShader của test cũ không dùng chứng nhận GPU. [test-select.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/test-select.log), [selector-final-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/selector-final-plan.json).

Đã đối chiếu **35/35 lỗi trong 17 tệp**: nguồn test nguyên byte như BASE, cùng chữ ký lỗi; mọi lỗi selector thuộc **base/env** (gồm pin/assertion có sẵn và khác biệt môi trường Mac). [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/base-env-comparison.json) giữ từng file:line, assertion, hash nguồn và log hai vế. Diff assertion dạng object được giữ đầy đủ; browser chỉ chuẩn hóa timing/port/cache-count native, giữ nguyên điều kiện thất bại và toàn bộ path/status/count HTTP. Lỗi /proc của server I1e chỉ chuẩn hóa PID tự thân, giữ nguyên errno/code/syscall và cấu trúc đường dẫn. NX140 chỉ chuẩn hóa nonce sáu ký tự của thư mục evidence tự sinh; giữ đủ failure/case/faults/child/runtime JSON.

| Tệp selector đỏ | Số lỗi | Phân loại / đối chiếu BASE |
|---|---:|---|
| `tests/entry1_release.test.mjs` | 1 | base/env — Pin include manifest có sẵn trên BASE. |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 | base/env — 404 horizon land.png; cùng sáu path/status/count; cache/worker controls đạt. |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 | base/env — 404 horizon land.png; cùng sáu path/status/count; cache/worker controls đạt. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | base/env — Pin dispatch arm64: c665cb47… so với 8344fb6b…, giống BASE. |
| `tests/net/traffic_cd12r_c_ref42.test.mjs` | 1 | base/env — Hash arm64 7b408fb4… so với pin 820dd473…, giống BASE. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env — Darwin thiếu symbol Linux prctl. |
| `tests/v2/g5b_integration.test.mjs` | 1 | base/env — Sai khác số thực arm64 ở bit cuối; toàn printed assertion diff giống BASE. |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env — Darwin không có /proc; giữ lỗi và async warnings, cleanup process riêng có audit. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env — Supervisor NX75 yêu cầu Linux /proc và prctl. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env — Linux supervisor/cancellation setup, cùng assertion và nguyên nhân trên BASE. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env — Thiếu /opt/box/game-shot.mjs, cùng MODULE_NOT_FOUND trên BASE. |
| `tests/pages/build_pages.test.mjs` | 1 | base/env — Pin ảnh D_portrait_man_ga.webp: 10650 byte so với 42648, giống BASE. |
| `tests/nq/nqtt1_timeline.test.mjs` | 1 | base/env — Cleanup interior/timer/DOM: actual 1 so với expected 0, giống BASE khi chạy plain. |
| `tests/nq/nqtt3_classphoto.test.mjs` | 3 | base/env — Dock countdown, state idle/countdown và NPC staging; cùng ba assertion trên BASE khi chạy plain. |
| `server/test/i1a_economy.test.js` | 1 | base/env — Darwin thiếu /work: ENOENT/mkdtemp /work/i1a-restart-XXXXXX, giống BASE. |
| `server/test/i1e_internal.test.js` | 1 | base/env — Darwin thiếu `/proc/self/task/<PID>/children`; cùng ENOENT/open, chỉ chuẩn hóa PID. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env — Hai control replay verified=false; clean run child-rss-ceiling/resource-baseline, giống BASE. |

Scratch BASE ban đầu thiếu link server/node_modules làm NX07 có thêm lỗi PGlite chỉ ở scratch; đã lưu log ban đầu, bổ sung symlink chỉ đọc tới dependencies sẵn có và chạy lại đúng hai lỗi như selector. Không cài package hoặc đổi package files; [base-dependency-control.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/base-dependency-control.json). Sau khi thêm báo cáo, selector plan vẫn chọn cùng 779 tệp, không thêm/bớt test; [selector-coverage-check.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/selector-coverage-check.json). Các lỗi base/env không quyết định NO-GO; deliverable bị chặn bởi ma trận OFF còn FAIL.

## Quyền sở hữu process

Selected I1e đọc `/proc` trên Darwin thất bại và để lại loop con. Đã SIGTERM đúng bốn PID do các lượt của job này tạo: HEAD `35115`, `35114`; BASE `47380`, `47375`. Ngay trước từng signal, kiểm live ancestry về launcher riêng `10159` / `46285` và Codex process `66527`, cùng cwd đúng worktree / jobs-out BASE; không kill theo tên/port/commit. [i1e-owned-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbS/i1e-owned-cleanup.json) giữ từng chain/cwd/timestamp. Sau cleanup, cả bốn loop và hai worker đã thoát; giữ nguyên lỗi ban đầu cùng asynchronous warnings, không đổi verdict. Không signal process job khác hoặc xóa temp của job khác.

## Ngoài WRITE_SET (cần thiết)

`js/traffic.js`: sửa tối thiểu phần buffer inactive của stream/LOD dưới đúng guard QA. Đây là owner thật của delta underbone/bigscooter trong ma trận đầu, tái hiện cả khi clock=0; chỉ sửa supplier trong main không loại lịch sử byte này. Ngoại lệ được task cho phép khi cần cho mục tiêu; control BASE/HEAD chứng minh native ngoài guard không đổi. Không sửa source-text tools, generated data, profile/flag/budget, asset, street plan hay nội dung Activities/Board/fishing/kite.

## Test oracles updated

Không cập nhật assertion ngoài WRITE_SET; không xóa test, nới assertion, mask hoặc tolerance. Regression mới thuộc file được sở hữu.

## Incidental

Không có census/registry/count/snapshot incidental edit.

## Bàn giao

Có code clock/seed QA đã kiểm chứng, recipe REF đầy đủ, hai ma trận giữ nguyên verdict, owner frames và bloom xanh. Điều kiện Provides cần cả hai device parity PASS chưa đạt, vì vậy marker FAIL giữ nguyên. Sai lệch còn mở đã định vị tới băng rôn Nhà hát (chưa chứng minh hunk gốc) và tranh ghi buffer ổ gà/culling (đúng hash repro). Chỉ commit nhánh job; HOLD_MERGE until REL2_CUT.

STATUS: NO-GO: OFF C1 PC vượt bound pixel; buffer ổ gà vượt bound instance trên PC/phone.
