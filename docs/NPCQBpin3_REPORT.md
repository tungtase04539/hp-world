# NPCQBpin3 — báo cáo NO-GO (2026-11-14)

Không phát hành ứng viên chia sẻ geometry với pin B. Hai kiểm tra NQ14 ngoài WRITE_SET pass trên BASE/A nhưng fail khi đổi pin sống sang B. Theo điều kiện `New out-of-scope breakage => NO-GO`, toàn bộ thay đổi runtime, harness, test mới và pin của job đã được hoàn về BASE/A. Commit cuối chỉ chứa báo cáo này; ứng viên và chứng cứ vẫn nằm trong OUT để xem xét.

| Mục | Giá trị |
| --- | --- |
| Worktree / branch | `/Users/macstudio/hp-world-work/macq/wt/NPCQBpin3` / `mac/NPCQBpin3` |
| BASE duy nhất | `7b0a9ffce026c19d9e98711dca8bd7bd0aedf922` |
| Pin A thực tế sau rollback | `0120be106238e95d8db230ce960061a1defa15ec` |
| Pin B đã được owner chọn, chỉ dùng cho ứng viên | `23545943032b3dbdb0c66c1fcd4019b8ca086d08` |
| OUT | `/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3` |
| Bắt đầu / hạn cứng | 04:23:43 / 07:23:43 UTC ngày 2026-11-14; dành 5 phút cuối |
| Quyết định NO-GO / rollback | 06:06:58 / 06:16:13 UTC; trước hạn cứng |
| Phạm vi cuối | Một file `docs/NPCQBpin3_REPORT.md`; Incidental: none |

## Nguyên nhân quyết định và đối chứng

Hai test trong `tests/nq/nq14_tour.test.mjs` là hồi quy mới của pin B:

| Tên test | BASE/A | Ứng viên/B | Nguyên nhân |
| --- | --- | --- | --- |
| `NQ14R goldens recorded on clean boots with exact assets` | PASS, không skip | FAIL | Dòng 23 so pin của golden `m1/gate` với pin sống; A khác B |
| `NQ14 committed goldens cover all 48 shots and match their PNG bytes` | PASS, không skip | FAIL | `manifestCheck` báo `assetsSha` cho cả 48 golden lịch sử |

`tools/qa/nq/tour_lib.mjs` đọc pin hiện tại từ `js/assets.js` và yêu cầu golden cùng pin. Cả 48 dòng manifest lịch sử đang ghi A; manifest không đổi byte nào so với BASE, SHA256 `e367bc9031c424b9218e61323de5ecf3611c5b0605b05f5fe65ab64b39b04298`. Task yêu cầu giữ historical pins và không cho sửa test, tour library hay golden này. Không đổi metadata lịch sử, không nới assertion và không miễn trừ hai lỗi này.

Đối chứng cùng worktree: pin B chạy hai tên trên cho **0 pass / 2 fail / 0 skip**; sau rollback A, toàn file NQ14 chạy plain Node cho **11 pass / 0 fail / 0 skip**. Nhóm hồi quy sau rollback gồm ba harness, NX300 và NQ14 cho **157 pass / 0 fail / 0 skip**.

Chứng cứ: [quyết định NO-GO](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/no-go-decision.json), [B fail](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/nq14-pin-B.log), [BASE controls](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/base-controls/tests_nq_nq14_tour.test.mjs.log), [A plain](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/nq14-restored-A-plain.log), [157 test sau rollback](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/restored-A-regression.log).

## A0 — hợp đồng, nguồn và dispatch

Đã đọc `CLAUDE.md`, KNOWLEDGE liên quan và các attachment được chỉ định; không đọc auth homes hoặc bí mật. Đối chiếu 12 điều kiện Requires ban đầu đều pass, gồm ba dòng log gốc `ASSETS_PUBLISHED NPCQB ... parent=`, `OWNER_APPROVED NPC-T1-INHERITED` và `NOIBO_MERGED NPCQBpin2 8a2200449`. Lưu nguyên văn trong [requires.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/requires.json). Dòng owner log cũ nhắc +2%; quyết định cuối của task là T1 inherited **+5%**, được dùng làm hợp đồng cuối, không hỏi lại owner.

Đã kiểm tra Git objects A/B có sẵn, 48 blob B với MANIFEST/PUBLISHED và SHA256 manifest `3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6`. Không fetch hay thay storage. Hash 47 attachment nằm trong [attachments.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/attachments.json); census pin/clone/ownedGeometries/new Function nằm trong [census.txt](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/census.txt).

Dispatch được đối chiếu từ facts và log attachment: các scope đồng thời còn lại disjoint; NQOE có ba pin path giao nhau nhưng đã phụ thuộc NPCQBpin3. `specq` chịu trách nhiệm đăng ký `NPCQBpin3: []` trước DEPS_OK. Không sửa queue/deps. Handoff này giữ A nên NQOE phải đọc trạng thái A thực tế, không suy ra B đã được pin từ quyết định owner. [dispatch.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/dispatch.json) và [dispatch-log.txt](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/dispatch-log.txt).

## FIRST / A7 — triage harness

106 dòng lỗi pin2 đều là `REAL_HARNESS_BREAKAGE / ReferenceError: npc4ShareGeometry is not defined`; **0 lỗi literal pin**. Đã lưu đủ file, tên test, lỗi, phân loại, action cùng kết quả/log BASE và ứng viên trong [a7-triage.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a7-triage.json).

| Harness | Dòng lỗi pin2 | Tổng test BASE | Tổng test ứng viên cuối |
| --- | ---: | ---: | ---: |
| LOD | 6 | 7 PASS | 7 PASS |
| NPCQFIX | 19 | 20 PASS | 20 PASS |
| Seated | 81 | 85 PASS | 85 PASS |
| Tổng | 106 | 112 PASS | 112 PASS |

BASE chạy ba harness trước khi sửa: 112/0/0. Ứng viên đưa nguyên helper thật và closure state vào cả ba `new Function`; giữ nguyên tên, số lượng và assertion. Không fake helper, `typeof` fallback, skip hay waiver. Seated fixes được giữ trong ứng viên và vẫn nguyên byte BASE sau rollback. [BASE harness](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a7-base-harness.log), [so sánh cuối](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a7-comparison-final.json).

## S1 / A2 — ứng viên lifecycle, chỉ có chứng cứ CPU

Ứng viên đã triển khai `npc4ShareGeometry(src, own=[])` và `npc4ReleaseGeometry(g)`: share index/attribute/morph bất biến, sao chép groups/drawRange/name/userData, giữ bounds riêng. Position tóc và `aNpcCloth` thuộc actor. Source, mask, material, shader key, skin, inverse bind matrices và clip không bị sửa để đạt sharing.

Closure theo dõi source/users/pending eviction và geometry đã được renderer đăng ký. Đọc đăng ký disposal thật của r186 để xử lý cả upload không chạy draw callback; compose callback render và shadow. Non-owner bỏ shared refs trước disposal. Khi release owner đã đăng ký, giữ mọi shared attribute/index qua alias tên không đụng private attribute, giữ private position/tangent/cloth cho tới zero users **và** eviction; geometry nghỉ không được vẽ. Không giữ actor/material/skeleton, không dummy draw/program, không fake registration, không patch Three/prototype và không gắn listener vào source trong test. Xử lý direct dispose/helmet reuse, warm-up abort/reuse và chu kỳ upload mới của nguồn warm-only. Byte private được giữ lại được đưa vào phép đếm CPU.

Test mới dùng `setModel` thật và `fixtures/a2g/skinned_box.mjs`; first statement tự load register, repo imports sau đó đều dynamic. Kiểm tra ít nhất ba actor, identity index/morph/attribute, byte dedupe, cloth riêng cho plain/hair/namedRef/useLite, hash tóc/no bleed, bounds/metadata, skeleton/mixer/applyBoneTransform, skin/clip/cloth/wind, eviction và warm-up. Dùng nguyên r186 `WebGLAttributes`, `WebGLGeometries`, `WebGLBindingStates` với mock GL, chỉ actor được register/upload; có main/shadow/no-draw-callback và vòng lặp release/eviction kiểm tra buffer, geometry và VAO.

| Chứng cứ | Kết quả |
| --- | --- |
| Test đầu `NPCQBpin3 actors share immutable buffers`, cùng file cuối copy sang BASE mirror | RED ở assertion identity; không phải import/ReferenceError/timeout |
| Test đầu publish `NPCQBpin3 pins approved set B` trên BASE/A | RED ở A khác B |
| Hai file test mới, plain Node | 15 PASS / 0 fail / 0 skip |
| Hai file test mới, thêm `--import ./tests/net/register.mjs` | 15 PASS / 0 fail / 0 skip |

Chứng cứ: [BASE identity RED](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a2-base-red-final.log), [publish RED](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/publish-base-red.log), [plain](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a2-final-plain.log), [preload](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a2-final-preload.log).

Probe disposal độc lập với ba actor, source không đăng ký renderer:

| Control | Buffer tạo / free | Buffer sống sau eviction | Geometry sống | Kết luận CPU |
| --- | ---: | ---: | ---: | --- |
| BASE clone | 12 / 12 | 0 | 0 | PASS |
| S1 cũ từ attachment | 6 / 3 | 3 | 0 | FAIL như control yêu cầu |
| NPCQBpin3 | 6 / 6 | 0 | 0 | PASS |

Ứng viên giữ 4 buffer và 1 geometry sau release actor, rồi về 0 khi eviction. Geometry count 0 của S1 cũ không chứng minh buffer được free. Đây là mock-driver lifecycle proof; **chưa có trace buffer native Metal, số VRAM hay chứng nhận GPU**. [renderer-disposal-probe.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/renderer-disposal-probe.json).

Ứng viên cuối được giữ ở [candidate.patch](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/candidate.patch) và thư mục OUT/candidate-evidence; [hash từng file](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/candidate-evidence-hashes.json). Raw `js/npc4.js` ứng viên SHA256 `347b2667f8fe5c186d043fa8a55498557c21e2cb52dd64a6d77ac6602e54717c`. Đây là mã tham khảo chưa được phát hành.

## A7 — publish, strict và regression selector

Trong giai đoạn ứng viên chưa commit, chỉ hai literal sống `js/assets.js` và NX300 đổi B; historical pins giữ nguyên. `tools/gen_assetsizes.mjs` chạy hai lần ra byte-identical: full 916 MB, lite/mobile 304 MB, 91 GLB. Test publish xác minh cả 48 path/bytes/SHA256/tris/rig/clips/images và kích thước ảnh bằng local objects, không strict envSkip. `tools/check_assets.mjs` báo ĐỦ cho B; cảnh báo local `origin/assets-storage` vẫn A được lưu, không fetch/update-ref. [sizes-1.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/sizes-1.log), [sizes-2.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/sizes-2.log), [check-assets.log](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/check-assets.log).

Strict A7 chạy đúng danh sách NPC4/net/helmet/NX300/firstload/textures/census/publish/glb_parts của task, `HP_TEST_STRICT=1`, preload và concurrency 1:

| Bộ | Tổng kết quả | PASS | FAIL | SKIP |
| --- | ---: | ---: | ---: | ---: |
| BASE | 229 | 205 | 19 | 5 |
| Ứng viên cuối | 244 | 220 | 19 | 5 |

19 lỗi có cùng tên, error code và cause sau chuẩn hóa path/stack trên BASE; gồm `/work/attach/A2G-in/gltfpack`, E10 input NQOC, gpulock timing và glb_parts source-text. Không có lỗi strict mới; 15 test mới không skip. Đây là differential PASS, không phải raw suite toàn xanh. Raw logs/JSONL: `a7-strict-base.*`, `a7-strict-final.*`; [so sánh](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/a7-comparison-final.json).

Selector bắt đầu 04:33:50 UTC, khoảng phút 10, mọi lệnh selector có timeout 5400 giây. Đã kiểm tra `full=false`: 728/1779 file được chọn; một Darwin quarantine nên chạy 727. Không chạy full suite. Lệnh bắt buộc dùng đúng pinned BASE:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --run --no-cache
TEST_SELECT pass=8320 fail=53 files=727 ms=3779214 skip=45
```

Trong lượt đầu, tôi sửa harness warm-up khi selector còn chạy và tạo tạm tám lỗi SyntaxError do `.slice` sai. Đây là lỗi của job, không gán base/env. Đã sửa và chạy lại toàn bộ nhóm runtime bị ảnh hưởng có thể đã đọc mã trước lần sửa cuối: 84 file đầu vào mở rộng thành 139 file, `full=false`:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --files-from /Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/runtime-earlier-files.txt --run --no-cache
TEST_SELECT pass=1513 fail=24 files=139 ms=549225 skip=35
```

354 file runtime còn lại thuộc các nhóm tuần tự chạy sau lần sửa cuối; mtime và duration lower-bound được ghi trong [runtime-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/runtime-coverage.json). Lượt replay xác nhận mã cuối; không tái sử dụng kết quả cũ cho mã đã thay đổi. Tám lỗi tạm được supersede bởi replay và strict/plain/preload cuối, không xóa log cũ.

Hợp nhất hai lượt có 57 tên lỗi khác nhau: **47 base/env đã tái hiện cùng tên và cause; 8 lỗi harness tạm đã supersede; 2 hồi quy NQ14 mới; 0 chưa phân loại**. 20 case inherited trong facts đều được replay trên BASE: 19 hiện vẫn fail, riêng G23 hiện PASS trên BASE nên không gọi là lỗi inherited hiện tại. G5b nested test được chạy với đầy đủ parent pattern; sai khác số học/FMA giống BASE. NX76 thiếu `/opt/box/game-shot`; NX77 cùng predicate cleanup.owned.length >= 3 fail với một owned process; không gọi đó là RSS không khả dụng.

Selector đã chạy các test browser được chọn ở chế độ headless. Hai fixture cache hiện có dùng SwiftShader theo chính fixture, chỉ là kiểm tra chức năng; không dùng cho tuyên bố GPU/hiệu năng. Các lỗi đó có cùng unexpected `/assets/horizon/land.png` 404 trên BASE. `TEST_SELECT_WAIT` chỉ là chờ slot ngắn, không phải lý do NO-GO. `TEST_SELECT_DARWIN_SKIP` của `tests/fix2fu_watchdog.test.mjs` được ghi base/env theo quy tắc Mac. Không FULL nên `SELECTOR_FULL_SKIPPED` không áp dụng.

Chứng cứ: [selection.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/selection.json), [lượt đầu](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/selection-run.log), [replay](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/selection-runtime-run.log), [phân loại cuối và BASE causes](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/selector-comparison-final.json), [20 inherited controls](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/inherited-20-base-replay.json). Kết luận selector cuối **FAIL vì hai hồi quy NQ14**, không phải vì các lỗi base/env.

## M / S2 / S3 / A5 / A6 / A8 — phần chưa chạy

M0 chuẩn bị ba root từ BASE: A=BASE+A ở OUT/base, U=BASE+B ở OUT/U, C=sharing+B ở OUT/C; 48 biến thể thật, symlink chỉ asset không đổi. `roots.json` dùng key B trỏ C. Đã kiểm tra HTTP raw `npc4.js` và P6 phục vụ đúng hash; không dùng QA overlay hash thay raw hash. Đã kiểm kê CPU 48 variant; các số này không thay phép đo GPU. [roots.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/roots.json), [m0.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/m0.json), [served-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/served-hashes.json).

Helpers được chuẩn bị trong OUT với actual `onBeforeRender` roster và shadow riêng, không dùng frustum làm bằng chứng draw; raw index/drawRange/group/actor/pass và frame window được giữ. Port paths/side loops, seed/camera/mixer, roots và metadata; sáu crowd views giữ nguyên. [helpers.patch](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/helpers.patch) ghi khác biệt của 14 helper so với attachment. Các helper chưa chạy không có giá trị PASS. Không dùng kết quả pin2 cũ cho ứng viên này.

| Cổng bắt buộc | Trạng thái ứng viên cuối | Chứng cứ / giới hạn |
| --- | --- | --- |
| M1 native Metal eviction trace, A/U/C geo/tex/RT MiB theo actual drawn actor tại hai view T1/T2 | UNRUN | Dừng sau A7 NO-GO; CPU/mock GL không thay thế |
| S2 frame và actor SSIM >= 0.995, PC day/phone DPR3 night, full figure/crop/hair/hem/shoes, 4–6 owner pairs | UNRUN | Không có shot hay kiểm tra hình ảnh được chấp nhận |
| S3 actual-render roster/source/LOD U/C, raw tris +/-0.2% | UNRUN | Không chuẩn hóa missing actor/count để tạo PASS |
| A5 A/C opera_crowd + traffic_street, ABBA; texture/program/model-less budgets | UNRUN | Không có phép đo hoặc sample được chọn lọc |
| A6 T1 quality=lite, sáu view, 20 boots/120 valid rows, năm ABBA pairs/view | UNRUN | T1 inherited +5%; không có FPS/frame/GPU/program/tris verdict |
| A6 T2 cùng quy trình exact pin2, giới hạn +8% và nhánh tài nguyên độc lập | UNRUN | Không tái dùng PASS cũ; exit 0 sẽ không đủ làm PASS |
| A8 diagnostics / năm water routes / tour và inspect shots | UNRUN | Không chạy GPU tiếp sau quyết định NO-GO |
| Brand grep candidate và A đã hoàn | PASS | `hits=[]`, `waiting=[]`, exit 0 cho cả hai |

T1/T2 resource gate sẽ phải kiểm riêng GPU và tris nếu làm lại; T1 dùng RLV của C, T2 dùng actual drawn crowd của C. Job này không đo đủ dữ liệu nên không công bố `NPC_LITE_T1: PASS` hoặc `NPC_LITE_T2: PASS`. Không có workload acceptance GPU chạy chồng selector; các browser test headless có sẵn được selector điều phối theo yêu cầu Mac.

## A8 — rollback, Provides và handoff

Đã lưu candidate trước rollback, rồi restore đúng bảy file tracked về pinned BASE: `js/npc4.js`, ba harness LOD/NPCQFIX/seated, `js/assets.js`, `js/assetsizes.js`, NX300. Hai test mới chỉ của job được xóa sau khi đối chiếu bản archive/hash. Bảy file hiện byte-equal BASE; raw `npc4.js` SHA256 trở lại `5a72be1c41d307ecc8f42d6b3c666f281da92e71ebe33193ba4858dc159d1c00`. Sizes sống trở lại A; golden NQ14, test và library vẫn nguyên BASE. [rollback-proof.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/rollback-proof.json).

| Provides / trạng thái phát hành | Kết quả cuối |
| --- | --- |
| `export function npc4ShareGeometry(` | FAIL / không có trong runtime cuối; chỉ trong archive chưa phát hành |
| `export function npc4ReleaseGeometry(` | FAIL / không có trong runtime cuối; chỉ trong archive chưa phát hành |
| Route SHARED + pin B | Không ship; đã hoàn về BASE/A |
| Storage/simplification | none; không đổi blob B đã publish trước job |
| Host publish / deploy / push / release | NONE |
| Incidental | none |

Activities tabs, chess Board host API v1, fishing/kite split và seated fixes giữ nguyên BASE. Không sửa lib/gfx/loaders/policies/main/world/assets/server/UI/content/KNOWLEDGE hay generated data ngoài sizes tạm đã hoàn. Không sửa công cụ text để né finding. Cuối cùng chỉ báo cáo này nằm trong diff; OUT chứa helpers, archive và raw logs ngoài Git.

Các command dài có deadline và lưu argv/exit trong [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/commands.jsonl). Chỉ dọn PID con do session tạo sau khi kiểm tra lại ancestry và cwd ROOT/OUT; không kill theo tên/port/SHA, không đụng process job khác. Hai fixture `/proc` bị kẹt và một idle scheduler shell của chính job có audit trong `owned-fixture-cleanup.jsonl` / `owned-control-cleanup.jsonl`. Các static server dùng port 0 và đã close; [owned-process-final.json](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/owned-process-final.json) không còn test/browser fixture của job. Không child agent, fetch, install, update-ref, sudo, push hay deploy.

`IPHONE_CHECK: OWNER_PENDING`. Chưa có kiểm tra thiết bị iPhone. Đường dẫn xem LAN cho lần nghiệm thu sau là `http://<LAN-IP>:<ephemeral-port>/?bench=1`; job này không để lại server hoặc mở cổng cố định.

Vướng gì: hợp đồng NQ14 buộc golden lịch sử A bằng pin sống, trong khi scope này phải giữ golden A và pin ứng viên B. Tính gì: giữ nguyên A trong runtime, lưu ứng viên và proof CPU, tránh chi tiếp GPU khi A7 đã fail. Cần quyết gì cho job sau: thống nhất scope/oracle revision của NQ14 hoặc bộ golden mới được phê duyệt, rồi chạy lại toàn bộ gate trên ứng viên cuối. Lựa chọn B đã được owner chấp thuận; báo cáo này không xin lại quyết định đó và không tự mở rộng WRITE_SET.

Bản OUT và docs byte-equal. [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3/self_review.md) ghi từng gate PASS/FAIL/UNRUN; có FAIL/UNRUN nên không đủ điều kiện GO. Hash, final diff/status và kiểm tra equality được ghi trong `final-review.json`; commit cuối được ghi ở OUT/commit.txt sau khi tạo commit báo cáo duy nhất.

## NPCQBpin3 (2026-11-14)

Source chưa render không thể chịu trách nhiệm free buffer đã upload qua actor geometry. Cần giữ owner đã được renderer đăng ký và alias đủ mọi shared buffer cho đến zero users cùng eviction; geometry count về 0 vẫn có thể còn buffer. Warm-only source có thể tái dùng CPU data trong upload epoch sau. Chứng cứ mock GL phải tách rõ khỏi trace native Metal và VRAM. Khi đổi pin sống, selector còn có thể tìm thấy test historical snapshot buộc pin bằng nhau; phải kiểm đối chứng BASE trước khi quy lỗi môi trường hoặc bỏ qua gate. Bài học chỉ ghi tại đây, không sửa KNOWLEDGE.

STATUS: NO-GO: pin B tạo hai hồi quy NQ14 ngoài WRITE_SET; đã hoàn về BASE/pin A.
