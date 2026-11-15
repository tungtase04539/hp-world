# NPCPINB2aFUFU — tái chứng nhận ứng viên trên BASE3

NPCPINB2_CANDIDATE: FAIL
SOURCE_PIN: 9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e
CERTIFICATE_SHA256: 5d56b113f72b2010a7d50162b86eb9481543c36d7747ff770982815af04ea260

Ứng viên chưa đạt mọi cổng; giữ readiness=FAIL và toàn bộ bằng chứng. Lý do: selector run 3868712 ms exceeds 3600000 ms. Không bàn giao PASS; các failure base/env không phải lý do riêng cho NO-GO.

Đã đọc CLAUDE.md và KNOWLEDGE.md §5.8/§8e. Chỉ làm trong worktree `/Users/macstudio/hp-world-work/macq/wt/NPCPINB2aFUFU`, E=`/Users/macstudio/hp-world-work/jobs-out/NPCPINB2aFUFU` và các đầu vào/đường dẫn task chỉ định. Nhánh `mac/NPCPINB2aFUFU`; không dùng ref noibo cục bộ làm base.

## Định danh, apply và drift

| Mục | Giá trị |
|---|---|
| BASE3 / diff target | `e9cb6762f3cdd410573a30dbba171d84434fb802` |
| BASE của chứng nhận cũ | `5cf861e26e867b739cb9bf3262e35b17c4c931e2` |
| Nguồn P | `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` |
| Candidate S | `4ce94ceb643337cf0b82575dc6bccfd1133ff1a5` |
| M | `36` |
| candidate.patch SHA256 | `0b0207124115c1042fe7175fe8689faae6b2c187c7fd2359a2509649d863825c` |
| git diff --cached --binary sau apply, chỉ 63 path | `744ddf07e0cbeb089b14f61aa9659fc32363fd7313e5134ca5f2f93181cce8e7` |
| Certificate SHA256, exact bytes | `5d56b113f72b2010a7d50162b86eb9481543c36d7747ff770982815af04ea260` |

Task 0 hoàn tất ở T+1m16s: `git apply --index` thành công. Drift từ BASE cũ tới BASE3 là 96 path ngoài docs/ và Markdown: 27 js/, 49 tests/, 11 tools/qa/, còn lại 9. Đây là drift được task cho phép và đã đo lại. Danh sách/hash đầy đủ: `BASE3-drift-name-status.txt`, `BASE3-blobs.json`, `apply-drift.json` trong E.

62 post-image còn lại khớp byte với chứng nhận cũ. Census là ngoại lệ được chỉ định: blob mới `b09ff9855a2aa7c54144719951b6c117ca1b7228`, SHA256 `f30dddb2e475edba415bc2f1fbce06f6c3edbe34a356c7fbce09809ac7ae1d78` (cũ `9c85c60b7dc22bd2b18c0e13f4e9709916ba17efd51079a873cf372613647696`). Không đổi assertion census. `scope-check.json` xác minh lại cả 63 post-image, hash diff sau apply và source freeze.

Candidate.patch giữ nguyên 4071133 bytes; không re-shoot/ghi lại 48 golden, không tạo candidate.FAIL.patch vì cổng ảnh đã đạt. SHA patch không đổi; NPCPINB2 vẫn bị chặn vì readiness=FAIL. Candidate gồm geometry sharing và atlas cho static logical-mid đủ điều kiện ở T1; logical LOD, danh tính, quota và AI giữ hợp đồng cũ.

Đầu vào `phaseD/jobs/NPCQBpin3FUF-REJECT.md` quy định: “A NO-GO repin may only reach noibo with an explicit GO from a measuring job.” Do selector vượt cap, không có GO để repin. Sau khi mọi lượt selector/BASE replay tự kết thúc, đã đóng băng toàn bộ 65 path đo được (63 candidate + regression + KNOWLEDGE) tại `/Users/macstudio/hp-world-work/jobs-out/NPCPINB2aFUFU/C` và `/Users/macstudio/hp-world-work/jobs-out/NPCPINB2aFUFU/recertification-worktree.patch` (SHA256 `580dc3fc8bc216ab47bfe28f7f52605e68b9f5748dddcfbd7905937f8964e1db`), kiểm byte của toàn bộ source và post-image trước khi khôi phục riêng các path của job trong W về BASE3. Test mới giữ ở E/C và snapshot; không tích hợp test đòi candidate vào nguồn P. Commit cuối chỉ gồm `docs/NPCPINB2a_REPORT.md` và ghi chú `KNOWLEDGE.md`; pin trong W vẫn là P. Xem `frozen-candidate.json` và audit cuối `integration-scope.json`.

## Cổng và bằng chứng

| Cổng | Kết quả |
|---|---|
| inputHashes | PASS |
| handoffIntegrity | PASS |
| deterministicStorage | PASS |
| actualArtifactAudit | PASS |
| applyAndExpectedDrift | PASS |
| pilot | PASS |
| nativeSharingImages | PASS |
| nativeBoundary | PASS |
| nativeT0T3 | PASS |
| freshNQ14 | PASS |
| inheritedNqNumericFindingsBaseParity | PASS |
| redGreenAndRegression | PASS |
| selector | FAIL |
| zeroNewFailures | PASS |
| visualInspection | PASS |
| uniformPairedDisplayState | PASS |
| exportedAPIs | PASS |
| assetAvailability | PASS |
| scopeAndProtectedHashes | PASS |
| nativeDisposal | PASS |
| publishAndPatchUnchanged | PASS |
| heldCandidatePreserved | PASS |
| observedProcessesFinished | PASS |
| integrationPinUnchanged | PASS |

GPU dùng `tools/qa/gpulock.mjs run --timeout-sec ... -- ...`, native Apple Silicon / ANGLE Metal; không D3D11/SwiftShader. GPU gates hoàn tất trước selector; lượt repeat flag bổ sung được giữ riêng. Renderer/tier thật được lưu trong từng boot.

Pilot M36: sáu camera, hai cặp thứ tự A/C mỗi view, đủ 12 triangle gates. Opera logical và drawn-ID sets giống nhau; không có A-only drawn ID ở cả sáu camera. Pano hai lượt: A=1,259,344/1,259,426, C=1,313,944/1,313,944, trần=1322311.20/1322397.30. C-only pano gồm pending atlas `ambient:29:6` (BASE chưa có mesh) và các rider cùng vị trí có trạng thái model-load khác; rider chỉ nộp helmet 82 tris. Chứng cứ ID/index/LOD/source và giải thích: `pilot/M36/summary.json`, `pilot-drawn-id-explanation.json`.

40 cặp U/C native full-frame và actor SSIM đều >=.995: min frame=0.9999999999996004, min actor=0.9999999999992387. U là BASE3+candidate runtime với riêng geometry-sharing được đảo; asset S và chính sách LOD giống C. P6/P5/P7/P8/rider, T1/T2, front/3-4, PC day và phone DPR3 night đều có ảnh gốc. Đã xem face/hair/hem/shoes/helmet trên contact sheets, không thấy gap/shard/spike mới. Năm cặp disposal và hai hidden/compile traces: 12 trace không lỗi, live buffer/geometry về 0 sau eviction; không gọi byte allocation là VRAM. T0/T3 và identity boundary walk đạt; năm actor T0 hidden giữ metadata renderLOD cũ nhưng không model/source/draw. Xem `s2/pairs.json`, `native-disposal.json`, `native-boundary-T0T3.json`, `visual-inspection.json`.

NQ14 trên BASE3+patch: 48/48 SSIM đạt ngưỡng gốc room .92 / outdoor .85 / animated .80; min=0.9121381327082593. Đủ 16 clean C boots và 16 clean pristine BASE3 boots, không JS/HTTP lỗi. Manifest và SHA/bytes/dimensions thật của capture được kiểm; bogus SHA, pin P và bootErrors=1 đều bị từ chối. Đã xem bằng mắt gate/corridor/classroom/hall ở cả bốn variant; cửa, bàn ghế, bảng, sân khấu và silhouette còn nguyên. Xem `nq14-audit.json` và `nq14-contact.png`.

Raw tour vẫn exit 1: A có 22 numeric findings, C ban đầu có 23. Cả 22 finding BASE đều tái hiện: T1 classroom 20,043 tris/20 calls, hall 26,275/24; m1 classroom 20,029/18, hall 26,275/24, và các flag mask nhiều/không vùng đỏ. Không nâng trần 20,000 hoặc lọc component. Finding thêm t2/uniform là một lá cờ bị lá cây chuyển động chia thành hai vùng đỏ (A=1, C=2); ảnh và projection gốc được giữ. Hai A repeat và một C repeat cùng camera/player sequence đều count=1, ba shot mỗi lượt đều PASS. `initialNumericFindingsExact=false` vẫn ghi rõ; cổng BASE parity dùng các đối chứng này, không relabel raw tour thành PASS. Personal name card, uniform state và phone clipping đã có trên BASE3; assigned seat/animation phase thô được giữ.

Lượt NQ đầu bị gpulock Mac mặc định 300 giây ngắt ở t3. Chỉ t1/t2 đầy đủ của lượt đó được dùng; t3/m1 dùng retry có timeout rõ ràng. Toàn bộ lượt bị ngắt vẫn giữ, không dùng làm clean-boot evidence.

## Node regression và selector

Test mới `tests/npcpinb2a_recertify.test.mjs` trong candidate đã đóng băng ở E/C tự nạp register ở câu đầu, kiểm năm vòng đảo camera trên controller thật: giữ actor identity, logical-mid quota, atlas visible và template reuse. Pristine BASE3 đỏ đúng assertion `far.count: 0 !== 1`, cả plain/preload; candidate xanh 1/1 cả hai. Không dùng lỗi import/export/helper/timeout để chứng minh RED. Candidate CPU plain 26/26; preload gồm harness/policy/NX300 182/182; NQ14+test mới plain 13/13, NQ14 preload 12/12; census 3/3, không skip/todo mới. Lượt NQ plain đầu thiếu object S có một skip, sau đó plain đã được chạy lại với local object alternate và đủ 12 ca. Logs gốc được giữ. `check_assets` tại S báo ĐỦ; API/export check PASS; brand grep không finding mới.

Selector được khởi động tại 2026-11-15T03:42:35.136Z (T+27m43s), sau kiểm BASE/source drift. Lệnh bắt buộc, thêm --no-cache:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e9cb6762f3cdd410573a30dbba171d84434fb802 --run --no-cache
TEST_SELECT pass=9306 fail=74 files=821 ms=3868712 skip=50
```

Plan full=false, chọn 822/1882 trước quarantine; thực chạy 821 file, quan sát đủ 821, 5/5 group hoàn tất. Không chạy full suite. Run counter=3868712 ms, cap 3,600,000 ms; wall=3870395 ms. Timeout yêu cầu 9,000 giây, hiệu lực 8536.864 giây sau reserve báo cáo/commit, bao gồm slot wait và fixture stalls (>=90 phút). Slot wait ngoài run counter; exact dòng slot của original không còn sau sự cố log, upper bound từ launch tới first original result là 3208 ms (gồm graph startup); không lấy số mixed-log làm exact. Browser tests do selector chọn đã chạy headless. Selected deploy_pages tests dùng dry-run/refusal và stub Node riêng, không gọi Wrangler thật hoặc đọc auth home.

74 failure events, gồm parent aggregates, 74 khớp pristine BASE3 theo tên, serialized cause và assertion file/line/column; unmatched: 0. Group totals, event totals và final TEST_SELECT counters trùng nhau; đủ coverage từng selected file, không cắt phần cuối. So sánh chỉ bỏ stack text/A-C roots và các token riêng lượt chạy NX76 mkdtemp/timestamp, RGCLEAN3b git-child PID, RGCLEAN3h spawned-Node cause.pid, server I1e `/proc/self/task/PID/children`, NX140 evidence-directory suffix; raw errors, vị trí assertion và token trước/sau đều lưu. RGCLEAN3h ở cả hai bên cùng ReferenceError G1 chưa khai báo; server I1e cùng ENOENT/open trên Linux proc children vắng ở Mac. Ngoài PID mọi field của hai cause này trùng nhau. `selector-analysis.json`, `selector-primary-events.jsonl` và `selector-authoritative.log` chứa toàn bộ original events/completion evidence.

Coverage dùng `entryFile` của original events: `tests/v2/g5e_authority.test.mjs` import oracle server nên assertion source ở `server/test/g5_running_parity.test.js` (1 PASS); `tests/voice_qa/host.test.mjs` dùng lifetime wrapper nên assertion source ở helper (25 PASS). Bộ phân tích đầu chỉ đếm assertion file thấy 819/821; đã sửa cách đối chiếu entryFile, giữ phân tích cũ trong `selector-analysis-before-entry-file.json` và cả 26 event gốc trong `delegatedEntryCoverage`. Không đổi selection, assertion, event hoặc counter.

| File thất bại | Số event khớp | Phân loại |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 1 | base/env |
| `server/test/i1e_internal.test.js` | 1 | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env |
| `tests/a10_lm_night.test.mjs` | 1 | base/env |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | base/env |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env |
| `tests/lm/cifix93_profile_budget.test.mjs` | 2 | base/env |
| `tests/lm/m2l5_ben_nghieng.test.mjs` | 1 | base/env |
| `tests/lm/nhaken2g_caps.test.mjs` | 2 | base/env |
| `tests/lm/nx142_wave3_register.test.mjs` | 15 | base/env |
| `tests/npc4_gpulock.test.mjs` | 1 | base/env |
| `tests/nx20_hermetic_inputs.test.mjs` | 2 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env |
| `tests/pages/build_pages.test.mjs` | 2 | base/env |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 1 | base/env |
| `tests/pages/czp2_release_refs.test.mjs` | 1 | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env |
| `tests/pages/rg2_release_policy.test.mjs` | 1 | base/env |
| `tests/pages/rg4b_renames.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3b_slice.test.mjs` | 2 | base/env |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3d_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3dfu_oracles.test.mjs` | 3 | base/env |
| `tests/pages/rgclean3e_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3h_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3i_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3j_slice.test.mjs` | 2 | base/env |
| `tests/pages/rgclean3l_slice.test.mjs` | 1 | base/env |
| `tests/pages/rgclean3n_slice.test.mjs` | 2 | base/env |
| `tests/rel1_worker_imports.test.mjs` | 1 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env |
| `tests/world1_ridge_dragons.test.mjs` | 1 | base/env |

NX140: BASE full replay ban đầu PASS synchronous-throw nhưng FAIL async-rejection và child-rss-ceiling. Hai pristine BASE focused repeats cho synchronous-throw lần lượt PASS rồi FAIL đúng assertion `minimizedReplay.verified` tại `server/test/nx140_gateway_seq_fuzz.test.js:18:10`, giống candidate; giữ cả hai kết quả. Không nới RSS limit/timeout/assertion. Child-rss-ceiling giữ nguyên failure code, runtime flags, exit/signal, faults và actual/expected; chỉ suffix thư mục bằng chứng khác. Xem `base-extra-nx140-throw.json` và logs. Ba lệnh replay đầu dùng nhầm cwd nên chưa chạy test; lưu riêng `base-extra-nx140-invalid-cwd*`, không dùng làm failure match.

Unmatched details: Không có.

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Hai unmatched của 53 failure cũ đã được giải thích trong `earlier-two-unmatched.json`: một parent aggregate NX20 cho child g5b đã khớp BASE; một `[server] node thoát 1` do deadline cũ ngắt group chưa có final reporter. Không coi run cũ là chứng nhận zero-new. Kết luận mới dựa trên run hoàn tất hiện tại.

Sự cố orchestration: một workflow thứ hai bị chạy nhầm sau original. Đã dừng duplicate sau proof ancestry/cwd; không dùng reporter PID của nó. Duplicate làm mất prefix spec-output khoảng 36 giây đầu, nhưng original structured events được append từ lúc bắt đầu nên coverage/counters/failures không mất. Một duplicate engine bị reparent PID1; không signal vì thiếu ancestry hiện tại, nó đã tự thoát. `duplicate-selector.json`, `duplicate-selector-cleanup.jsonl` và `primary-selector-engines.jsonl` lưu dấu vết; không có process job khác bị signal. I1e /proc cleanup chỉ tác động fixture được quan sát của chính job sau failure, kiểm lại PID/start/ancestry/cwd trước từng signal; giữ nguyên failure và thời gian stall.

## Test oracles updated

Các post-image dưới đây chỉ thuộc candidate được đo và giữ ở E/C/snapshot; commit report-only không cập nhật oracle nào.

- `tests/nq/nq14_tour.test.mjs:26`: frozen asset literal 0120be10… → S; `:38`: goldenPin 0120be10… → S. Đây là post-image nguyên candidate, theo task này §1 áp dụng candidate và đo lại NQ14 trên BASE3.
- `tests/nq/nq14_tour.test.mjs:31`: bỏ manifest.map relabel assetsSha, dùng manifest thật; thêm negative P. Theo quyết định exact live SHA/no relabel trong candidate được task §1 yêu cầu áp dụng. Không nới threshold/assertion khác.
- `tests/pages/nx300_static_pin.test.mjs:221`: P → S, literal-only, cùng quyết định áp dụng candidate ở §1. Không cập nhật oracle khác cho job tái chứng nhận.

## Incidental

Một registry row tại `tests/e10_hermetic_census.test.mjs:16` nằm trong candidate 63 path được giữ ở E/C. BASE3 đã có census drift nên post-image mới khác chứng nhận cũ như task 0 dự kiến; giữ assertion logic và các row của BASE3. Không có incidental ngoài phạm vi khác; commit report-only giữ census của BASE3.

## Certificate, lịch sử và bàn giao

`/Users/macstudio/hp-world-work/jobs-out/NPCPINB2a/CERTIFICATE.FAIL.json` giữ exact certificate FAIL cũ (SHA256 `c77d8a3c160174d72488dcd5a629087e0a14ce67e243d241f4a194460467cc79`); `E/report-history.md` và Git BASE giữ báo cáo FAIL trước. Reissue `/Users/macstudio/hp-world-work/jobs-out/NPCPINB2a/CERTIFICATE.json` schema `hp.npcpinb2-candidate/1`, readiness=FAIL, BASE/BASE3 ghim e9cb6762…, full BASE3 blob map, timing/phân tích selector và mọi gate mới. E/CERTIFICATE.json là cùng exact bytes. Bốn preparation checks về input/storage được kế thừa trên artifact bất biến; cổng GPU/NQ/selector đều đo mới. Check NQ cũ có tên initial-exact được thay bằng BASE parity có nguyên raw observations và đối chứng repeat, không xóa lịch sử FAIL.

Patch SHA và cả bốn publish/ hash giữ nguyên, gồm tar `d954f3558ffea5303fb463b04e87555408bf92a6ce98be4dcf847b91b7875b2b` và manifest `676fbb0fa4399a3525ef081a13fe7e9e37b0e7e0d0f46f2524400e573f4c2f92`. Không publish storage ref, tạo publish receipt mới, push/deploy/restart/fetch/install, dùng child agent hoặc đọc credential/auth home. Chess Board API v1, Activities tabs và fishing/kite split có blob BASE3 giữ nguyên, cùng mọi runtime ngoài candidate. `scope-check.json` kiểm candidate trước khi giữ lại; `frozen-candidate.json` kiểm snapshot/E/C; `integration-scope.json` và `E/final-audit.json` kiểm commit report-only, pin P và mọi js/tests/tools giống BASE3. Certificate inventory cố định tại lúc phát hành; command log tiếp tục append và integration audit được ghi sau báo cáo có SHA certificate, có digest riêng trong final-audit. `process-final.json` kiểm read-only 783 PID đã ghi nhận và các PID workflow/reporters đã biết: không invocation nào còn sống, không gửi signal. Lệnh có timeout trong `commands.jsonl`.

Bài học §8e đã thêm một dòng (<=4 dòng): đối chiếu BASE chứng nhận với nhánh tích hợp trước mỗi selector và trước khi dependent tiêu thụ; ngân sách phải gồm slot wait và fixture Darwin. Báo cáo được hoàn tất sau mọi gate, còn reserve cho kiểm hash và commit; thời gian lúc soạn bản cuối T+96.9 phút. `E/self_review.md` đối chiếu task với bằng chứng. Chỉ commit trên nhánh riêng; không merge/push/deploy.

STATUS: NO-GO: selector run 3868712 ms exceeds 3600000 ms
