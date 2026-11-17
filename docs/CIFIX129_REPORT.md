# CIFIX129 — hồi quy lifecycle và fixture ảnh lớp

Base ghim: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Nhánh: `mac/CIFIX129`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX129` (E).

## Nguyên nhân gốc

Đã tái hiện cả hai tệp bằng đúng lệnh CI trên base ghim; không có tệp nào đã xanh để bỏ qua.

1. **Runtime — listener cố định của dock không được thu hồi.** `culprit.diff` thêm nút Hủy tại `js/nq/classphoto/ui.js` bằng callback `click` ẩn danh; `dispose()` chỉ tháo dock khỏi DOM. `createInstallation` luôn tạo classphoto, nên ngay cả khi chỉ chơi timeline, oracle cuối `tests/nq/nqtt1_timeline.test.mjs:293` vẫn đếm được một listener trên nút bị tách (`1 !== 0`). Diagnostic E/root-cause-timeline.log xác nhận đúng nút BUTTON, event click, callback `()=>void action('leave')` còn lại.
2. **Fixture — query rỗng không còn có nghĩa sync OFF.** Commit sửa NQTT3F `589fc96c9` có `NQ_SYNC_DEFAULT=false`; parent thứ nhất của merge thủ phạm `8be6329` đã có default true (commit/blob/constants lưu ở E/sync-merge-evidence.json). Quyết định NQTT2 release 2 chủ đích bật client sync. Ba ca classphoto dùng `search:''` để yêu cầu SOLO nên chạy nhầm nhánh shared; fake server trả `session:null`, dẫn đến idle, không có countdown/NPC. E/root-cause-fixture.log cho thấy query rỗng gửi POST start + GET và về idle; `?nq2011sync=0` vào countdown 5 giây, 11 NPC, không request. Không phải lỗi thiếu register hay môi trường Mac.

## Sửa gì

- `js/nq/classphoto/ui.js:25`, `:104`: giữ callback `onCancel` và gỡ đúng callback trong dispose; tiếp tục giữ dispose idempotent. Không sửa timeline hoặc vòng đời installation.
- `tests/nq/nqtt3_classphoto.test.mjs:123`, `:137`, `:180`: cấu hình rõ sync OFF cho các fixture SOLO; giữ nguyên mọi assertion. Bằng chứng ngoại lệ ở phần dưới.
- `tests/nq/cifix129_classphoto_lifecycle.test.mjs:35`: regression mới kiểm ba vòng tạo/dispose khi chưa mở panel; DOM, listener nút bị tách, listener document, interaction provider và hook đều phải về zero, kể cả dispose hai lần. Ca thứ hai tại `:55` kiểm query rỗng/ON đi shared và opt-out đi SOLO, cùng countdown 5 giây; SOLO không gọi API kể cả lúc dispose.
- `KNOWLEDGE.md:1`: ghi bẫy listener cố định và fixture phụ thuộc default sync.

Giữ mục tiêu NQTT3F: thanh countdown sát đáy, consent panel ẩn, nút hủy hoạt động, camera/nhóm ảnh/ánh sáng/khung không đổi. Không đổi asset, ASSETS_SHA, server gate/default, tools/ai hoặc checker.

## Test oracles updated

**Không sửa bất kỳ giá trị kỳ vọng/assertion nào, không skip/xóa test hoặc nới ngưỡng.** Chỉ sửa ba đầu vào fixture trong tệp đang đỏ. Căn cứ:

- MAC_ATTACH/orig_spec.md, finding 2: “Shrink it / dock it as a compact bar at the bottom during the countdown; keep the viewfinder clear”. Đây là lý do giữ toàn bộ oracle về panel ẩn, dock và nút Hủy.
- `docs/NQTT3F_REPORT.md:17`: “SOLO khi sync/offline”; `docs/NQTT3_REPORT.md:33`: “sync tắt/offline chạy SOLO”. Điều kiện phải là sync OFF hoặc offline.
- `docs/NQSYNCOFF_REPORT.md:127`: “NQTT2 release 2 (chủ 16/11; orchestrator 17/11 R6/R7) thay mặc định client bằng ON, opt-out `?nq2011sync=0`; identity vẫn OFF.” Commit `6cc8d30dcbf3dad5b9cbfcd99c80b754ca290de0` đổi `NQ_SYNC_DEFAULT=false → true`; patch quyết định lưu ở E/approved-sync-default.diff. Không đảo thay đổi production đã duyệt để chữa fixture.

| Tệp:dòng và ca test | Đầu vào cũ → mới | Kỳ vọng giữ nguyên và vì sao đúng |
|---|---|---|
| `tests/nq/nqtt3_classphoto.test.mjs:123`, NQTT3F countdown clears the consent panel… | `search:''` → `search:'?nq2011sync=0'` | Dock hiện ở cả panel mở/đóng, số 5→3, “Hủy”, hủy về idle, không download; cần phiên SOLO thật để kiểm thanh countdown. |
| `tests/nq/nqtt3_classphoto.test.mjs:137`, NQTT3 offline solo completes… | Chỉ nhánh `{search:''}` → `{search:'?nq2011sync=0'}` | Hai nhánh offline giữ nguyên; cả ba vẫn đòi 11 NPC, aria-live 5→1 không lặp, đúng một download, zero request. |
| `tests/nq/nqtt3_classphoto.test.mjs:180`, NQTT3 locks appearing mid-countdown… | `search:''` → `search:'?nq2011sync=0'` | Vẫn đòi có NPC trước lock, lễ chào cờ hủy staging/session, font resolve sau dispose không download. |

Giá trị kỳ vọng cũ → mới của cả ba ca là **không đổi**. Ý nghĩa query rỗng đổi OFF→ON bởi quyết định release trước merge; fixture nay dùng kill switch đã duyệt để giữ đúng điều kiện của ca test. Regression mới còn kiểm query rỗng thực sự dùng shared photo, ngăn việc sửa runtime thành luôn SOLO.

## Kiểm thử trước và sau

Mọi lệnh chạy từ gốc worktree, có timeout 180 giây cho test tập trung. P/F/S = pass/fail/skip.

| Tệp/nhóm | Trước sửa, plain P/F/S | Sau sửa, plain P/F/S | Sau sửa, preload P/F/S |
|---|---:|---:|---:|
| `tests/nq/nqtt1_timeline.test.mjs` | 11/1/0 | 12/0/0 | 12/0/0 |
| `tests/nq/nqtt3_classphoto.test.mjs` | 15/3/0 | 18/0/0 | 18/0/0 |
| Regression CIFIX129 mới | 1/1/0 ở cả plain/preload | 2/0/0 | 2/0/0 |
| `tests/nq/nqtt3f_classphoto.test.mjs` + `tests/net/nqtt3_stage.test.mjs` | Không chạy trước (không thuộc hai lỗi CI) | 4/0/0 | 4/0/0 |
| Tổng tập trung sau sửa | — | **36/0/0** | **36/0/0** |

Đúng lệnh CI trước/sau (chỉ thêm timeout/redirection để lưu evidence):

```sh
node --test --test-concurrency=1 tests/nq/nqtt1_timeline.test.mjs
node --test --test-concurrency=1 tests/nq/nqtt3_classphoto.test.mjs
```

Logs: E/before-nqtt1-timeline.log, before-nqtt3-classphoto.log, after-nqtt1-timeline.log, after-nqtt3-classphoto.log. Hai lỗi/count khớp MAC_ATTACH/failures.txt.

Regression fails-on-base được viết và chạy **trước khi sửa bất kỳ byte runtime/fixture/KNOWLEDGE nào**, trên HEAD đúng base ghim, bằng cùng byte file giao:

```sh
node --test --test-concurrency=1 tests/nq/cifix129_classphoto_lifecycle.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/cifix129_classphoto_lifecycle.test.mjs
```

Cả hai exit 1, đúng assertion `detached controls must release their listeners`, actual 1 / expected 0; ca shared/SOLO đã pass. Logs E/base-red-plain.log và base-red-preload.log; không nhận syntax/loader/timeout là đối chứng đỏ.

Các lệnh sau sửa còn lại:

```sh
node --test --test-concurrency=1 tests/nq/cifix129_classphoto_lifecycle.test.mjs tests/nq/nqtt3f_classphoto.test.mjs tests/net/nqtt3_stage.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqtt1_timeline.test.mjs tests/nq/nqtt3_classphoto.test.mjs tests/nq/cifix129_classphoto_lifecycle.test.mjs tests/nq/nqtt3f_classphoto.test.mjs tests/net/nqtt3_stage.test.mjs
git diff --check
```

Logs E/after-focused-plain.log (6/6), after-focused-preload.log (36/36). File mới tự nạp register ở statement đầu, chỉ import động module repo sau đó. Gate text release thật nằm trong hai test CI và vẫn pass; không sửa text checker. Các gate tự viết mới chỉ chạy Node; không đưa ra tuyên bố GPU/hình ảnh mới.

## TEST_SELECT

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run --concurrency 1 --test-timeout 180000
```

Selection: `TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=5 selected=464/1991 full=no`. Không chạy full suite. Lượt đầu `TEST_SELECT_WAIT 2 slot=5/6`; lượt giao `TEST_SELECT_WAIT 2 slot=4/6`.

Lượt nguyên dạng bị treo ở `tests/v2/i1e_activation.test.mjs` sau khi cả 11 test đã báo kết quả. Ca smoke đọc `/proc` phát uncaught ENOENT, để timer và child còn sống; lượt đối chứng trên checkout base riêng E/base treo giống hệt. Đã lưu E/selector-run.log và base-i1e-activation.log, rồi dừng riêng 13 PID thuộc hai cây của phiên này: trước từng signal kiểm ancestry tới đúng shell đã tạo lệnh và cwd trong worktree/E. E/owned-process-discovery.json, owned-process-verified.json, owned-process-cleanup.json lưu bằng chứng; hai lượt dừng exit 137, không được tính là lượt selector hoàn tất.

Lượt giao chạy lại cùng selector/base/tập file bằng preload ngoài repo, bổ sung `--test-force-exit` và cleanup preload cho Node test child. Giữ nguyên nguồn selector trên đĩa, tập file và mọi assertion. Exit hook ngoài repo dọn child bị bỏ lại sau test; mọi signal tiếp tục kiểm ancestry tới shell của chính lệnh và cwd được phép, lưu E/worker-cleanup.jsonl.

```sh
CIFIX129_OWN_SHELL=$$ timeout 5400 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run --concurrency 1 --test-timeout 180000
```

Lượt giao đã hoàn tất, exit 1, sau khoảng 79 phút 22 giây:

```text
TEST_SELECT pass=4484 fail=21 files=463 ms=4761982 skip=20
```

Node ghi 4.484 pass, 17 fail, 4 canceled, 19 skip và 1 TODO; selector gộp canceled vào fail và TODO vào skip. Trong 21 ca không đạt, **20 ca ở 10 file khớp đối chứng base** dưới đây; ca còn lại là lỗi probe `ps` riêng Darwin không tái hiện khi chạy lại, được ghi riêng. Hai file CI của CIFIX129 và regression mới đều đạt trong lượt selector.

E/selector-selection.json, selector-selection-info.log, selector-run-force-exit.log, selector-force-exit-status.txt lưu selection/output/status. E/selector-final-verification.json và base-env-comparison.json lưu đối chiếu hoàn tất. Audit cleanup có 626 bản ghi, zero error. Gate tập trung 36/36 bên trên không dùng force-exit.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: fixture /proc của Linux có nguy cơ để child detached sống trên Mac; quarantine base/env do WDMAC, laptop CI chạy lại trên Linux. Không sửa skip hoặc test này.

Đối chứng base đã thực hiện (Node test, concurrency 1, timeout ngoài 180–600 giây; root/net/v2 có preload register giống selector):

| File base/env | Base ghim và nguyên nhân | Evidence |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 pass / 4 fail / 0 skip; cùng bốn tên ca và `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` như candidate | base-nx86.log, base-comparison-nx86.json |
| `tests/v2/i1e_activation.test.mjs` | Với force-exit và cleanup giống lượt giao: 10 pass / 1 fail / 0 skip, `ENOENT: no such file or directory, scandir '/proc'`; lượt không force-exit cũng treo như candidate | base-i1e-activation-force-exit.log |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 pass / 2 fail / 0 skip; NX75 supervisor yêu cầu Linux `/proc` + `prctl`, từ chối darwin | base-nx07-migration-scope.log |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 pass / 4 fail / 0 skip; startup migration không được giữ vì supervisor từ chối darwin, ba ca còn lại báo cùng yêu cầu Linux | base-nx75-migration-lifetime.log |
| `tests/pages/build_pages.test.mjs` | Chạy riêng ca kế hoạch HEAD bằng name pattern: 0 pass / 1 fail / 0 skip, `assets/art/cde/D_portrait_man_ga.webp`, actual 10650 / expected 42648; giữ nguyên asset và oracle | base-build-pages-head.log |
| `tests/pages/rgclean3g_slice.test.mjs` | 4 pass / 0 assertion fail / 2 canceled / 0 skip; cùng hai Promise VM còn pending khi event loop kết thúc trong chế độ force-exit | base-rgclean3g.log |
| `tests/nq/nqname_identity.test.mjs` | 5 pass / 0 assertion fail / 2 canceled / 0 skip; cùng hai tên ca và diagnostic Promise còn pending khi event loop kết thúc | base-nqname.log |
| `server/test/i1a_economy.test.js` | 6 pass / 1 fail / 0 skip; cùng `mkdtemp '/work/i1a-restart-XXXXXX'` ENOENT vì Mac không có đường dẫn container | base-i1a-economy.log |
| `server/test/i1e_internal.test.js` | 6 pass / 1 fail / 0 skip; cùng ENOENT khi mở `/proc/self/task/<pid>/children` | base-i1e-internal.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Base 0 pass / 3 fail / 0 skip; candidate 1 pass / 2 fail / 0 skip. Hai ca chung giữ actual false / expected true: async `minimizedReplay.verified`, và `child-rss-ceiling` tại `resource-baseline`; base còn đỏ thêm ca synchronous replay mà candidate đã đạt | base-nx140-gateway.log |

Lệnh đối chứng (cwd E/base tại base ghim; biến CIFIX129_OWN_SHELL được đặt bằng PID shell riêng trước lệnh có cleanup):

```sh
timeout 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/v2/i1e_activation.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 180 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --import ./tests/net/register.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/v2/i1e_activation.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --import ./tests/net/register.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/v2/nx07_migration_scope.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --import ./tests/net/register.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/v2/nx75_migration_fixture_lifetime.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 --test-name-pattern '^kế hoạch dựng từ HEAD: không lỗi,' tests/pages/build_pages.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 300 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/pages/rgclean3g_slice.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 300 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/nq/nqname_identity.test.mjs
```

Ba lệnh server có cwd E/base/server, cùng flags với nhóm server của selector:

```sh
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 test/i1a_economy.test.js
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 test/i1e_internal.test.js
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 test/nx140_gateway_seq_fuzz.test.js
```

Lượt I1e thứ hai không force-exit được dừng như đã ghi; không tính thành kết quả hoàn tất. E/base-env-comparison.json so từng tên ca, thông báo lỗi và actual/expected. Chỉ chuẩn hóa PID trong đường dẫn `/proc/self/task/…/children` và đường dẫn evidence tạm NX140; không chuẩn hóa giá trị assertion. Mười file trên có tổng 20 ca không đạt khớp base; bốn ca canceled vẫn được ghi là canceled, không tính là pass. Ca synchronous NX140 chỉ đỏ trên base được lưu riêng ở `baseAdditionalFailures`.

Một lỗi thoáng qua khác trong nhóm other: `NX158: hung worker aborts and leaves no owned children` (`tests/voice_qa/host.test.mjs:16`, oracle được đăng ký tại `tests/voice_qa/fixtures/nx158/lifetime.mjs:270`) báo `Error: Invalid single-process ps row` trong nhánh Darwin của `tools/qa/proc_tree.mjs:104`. Chạy lại trên candidate đạt riêng ca 1/1 và toàn file 25/25; base đạt toàn file 25/25 và 15 lần riêng ca đó đều 1/1. Không gắn nhãn lỗi này là “base/env đã tái hiện”: nó không tái hiện trong các lượt đối chứng. Các file fixture/proc_tree không có diff so với base; stack lỗi không chạy classphoto. Giữ nguyên assertion và ghi riêng lỗi selector này, không sửa khu vực voice QA ngoài phạm vi.

```sh
# Cwd E/base: toàn file, rồi 15 lượt cùng ca có name pattern.
CIFIX129_OWN_SHELL=$$ timeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=180000 tests/voice_qa/host.test.mjs
CIFIX129_OWN_SHELL=$$ timeout 180 node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX129/worker-cleanup.mjs --test-force-exit --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern '^NX158: hung worker aborts and leaves no owned children$' tests/voice_qa/host.test.mjs
# Cwd worktree: chạy một lần mỗi lệnh trên, đạt riêng ca 1/1 và toàn file 25/25.
```

Evidence: E/base-voice-host.log, base-voice-lifecycle-{1..15}.log, candidate-voice-lifecycle.log, candidate-voice-host.log và các file `-status.txt` (đều exit 0).

## Incidental

Không có incidental edit. Không có thay đổi ngoài năm file đã liệt kê trong selection. Không dùng ref noibo cục bộ, push/deploy/release, cài dependency, network fetch hoặc child agent.

Hai hồi quy được giao đã xử lý; 36/36 test tập trung đạt ở plain và preload, regression mới đỏ trên base vì đúng listener bị giữ. Các lỗi rộng hơn của selector được ghi đầy đủ ở trên; fixture/proc-tree của lỗi Darwin thoáng qua không có thay đổi trong deliverable.

STATUS: GO
