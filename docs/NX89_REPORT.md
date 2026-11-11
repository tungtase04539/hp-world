NX89 / NXUa — giữ lỗi tài nguyên qua phân loại CI

Runner và replay NX89 đã hoàn thành. 32 CI unit tests đạt, không skip/todo; replay tracked và live đều giữ đúng 33 kill có cấu trúc, 2 AssertionError chứa TAP cháu, 1 TIMEOUT và 12 FAIL thường. Kiểm OPS3 nguyên bản trên candidate còn một lỗi: dòng 217 đòi `CI_OK` khi fixture TIMEOUT vẫn còn. Yêu cầu NX89 bắt buộc chặn dòng đó; không sửa hoặc làm yếu kiểm OPS3. Selector kết thúc với hai lỗi E10/J12b tái hiện giống base. Vì các kiểm chưa xanh hết, báo cáo là PARTIAL.

Dispatch lúc 2026-11-11 10:14 UTC, SHA gốc của hộp `b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4`. Nguồn noibo đã xác minh khi giao việc là `be619be7265ce107524cb4ee895279c330269e7e`; hộp chỉ có commit snapshot gốc. Cả năm nguồn trong `source-hashes.json` khớp, không phát hiện source drift. 184/184 tệp MANIFEST khớp cả SHA-256 và số byte. Chứng cứ nằm ở `/work/evidence/nx89/`; `dispatch.json`, `manifest-verification.json` và `source-drift.json` ghi kiểm tra này.

| Đầu vào | SHA-256 |
| --- | --- |
| MANIFEST.json | ca5d8676f448b1c1a5e31124b6d3b2b9aa1112c21084eeb45beb64419e9bbc30 |
| tracked runner gốc | a901929b6d9acce867ec3e6ac36dfe67b409f8b105ed319f03dd49daecead8e6 |
| live runner gốc | 4c91fe2b864580842d9f4f84748ff9258497e21f3d9f5eca9385ffe054878fb4 |
| ecdbef7/plan.json | accf8cdcd2a48b3c3e1fceecfb665c1eb418714a8b040b7d13c58f2547d928d3 |
| ecdbef7/results.ndjson | 4f92e9feecfb43f40e957b25a946f55a00dd16b89ec5e5df02f090177950a9b4 |
| ci-plan.snapshot.json | 31a033350f93184c9bc7fcd5abb3ec47c158e91fae29899fd93c6b6bde8732c5 |
| ci-state.snapshot.json | 4ac7874e7e8ed4395df5016dfab60ffb2683d3ea3cf727948a390d699a77bbbc |
| tracked runner kết quả | 84ba926b13c8c97537a3fe967266e26daeb20ca43a31fe6ae733418c5159abd4 |
| live candidate kết quả | 58a2fe850969b5330022f7ae2dbf33441d6a8c649dbc7d5d5cbc229c81148d05 |
| live.patch kết quả | 180eb2724875e8b89720f45b16f29bc558928d52b4425fea3927f3cb38f78668 |

Chứng nhân lịch sử được thêm và commit trước production, bắt đầu ở `0b321be`. `tests/fixtures/nx89/witness.json` cố định metadata n/id/cwd/args, lịch và hash của 118 XML gốc cùng 48 TAP lỗi gốc. Passing loose logs đã được pack trước khi giao; dùng 70 XML pass gốc, không dựng XML từ summary. `replay.mjs` gọi collect/cycle thật; summary chỉ được băm để kiểm provenance. Các fixture khác đều tự viết, không đưa XML/TAP đính kèm hoặc mã thư viện vào Git. Replay và dữ liệu của hai chứng nhân đỏ không đổi sau khi sửa production; `pre-consumer-freeze.json` và `final-witness-freeze.json` chứng minh.

Mỗi bản chỉ thêm một dòng export để lộ consumer riêng tư. Tracked setter gán hàm `suite`; live setter gán `{run: fn}` vào `suiteRunner` đang có. Không thay quyết định collect/cycle trong seam. SHA seam tracked `dc042c7fdb664a1338e50859156737a21e1cab43f5dbaf84607ddc376c93ae65`, live `732e32048a321690cee0fcee405942358d91167e2a84ff90932ff791430a271b`; từng seam giống hệt giữa base/final của chính bản đó. `loaded-observation.json` ghi cả source hash và hash tệp thực sự import sau khi nối seam. env.mjs/sys.mjs được chép nguyên byte bên cạnh mọi bản runner tạm.

Hai chứng nhân trên tracked base và live base đều đỏ: collect không có resource cho cả 33 ca, rồi mọi ca trong 33 tăng flakeSeen khi rerun pass. Base còn biến toàn bộ 48 lỗi thành pass và ghi CI_OK. Candidate giữ 33 OOM nghi ngờ và một TIMEOUT fail; chỉ 14 lỗi thường tăng flakeSeen theo đường cũ. `base-red.tap`, `base-red-census.json`, `tracked-base-replay.json`, `live-base-replay.json` và `replay-census.json` giữ kết quả đầy đủ. 48/118 lỗi không kích hoạt isMass.

`classifyResourceOutcome` chỉ nhận SIGKILL ngoài hoặc Error ERR_TEST_FAILURE ở gốc detail có failureType testCodeFailure, cause `test failed`, exitCode null và signal SIGKILL. Parser chỉ đọc literal, không eval hoặc tìm từ SIGKILL trong message/stack/TAP tùy ý. parseTap giữ code/exitCode/signal tại đúng thụt dòng, phân biệt null YAML với chuỗi có nháy, và không đọc lại TAP nằm trong error/stack. timedOut có ưu tiên TIMEOUT; Docker OOMKilled chỉ nâng độ tin cậy cho hàng đã có bằng chứng SIGKILL của chính lượt đó. Exit 137, container OOM hoặc báo cáo thiếu tự nó không quy OOM cho một id. Không có bằng chứng lịch sử xác nhận OOM cho ecdbef7.

collect giữ resource rows là fail; suite trả thêm resource map theo id, và state lưu `resource: {id: kind}` với state cũ tương đương map rỗng. Exit 0 với báo cáo thiếu, tổng không nhất quán hoặc assertion đã ghi vẫn là fail. Hàng không có result là fail mất container, kể cả khi biết container OOM. Trạng thái nội bộ missing cho tệp đã biến mất và các hành vi skip/baseline/gone cũ được giữ.

cycle tách R/O trước lọc flaky. R chạy lại một lần byId, conc=1; quá BIG=40 chỉ chạy spread(..., SAMPLE=12), hàng không lấy mẫu vẫn fail. Rerun pass, resource hoặc mất kết quả không xóa resource fail. Assertion có result đầy đủ ở rerun R đi thẳng sang drift/bisect/CIFIX, không chạy lọc flaky lần nữa. State resource của vòng trước buộc assertion thường ở vòng sau vào newFail, tránh ẩn trong still. Resource-only ids không đi vào pending/CIFIX/bisect, kể cả pending/creating đã tồn tại. Mọi id resource còn lại được log đầy đủ qua CI_OOM/CI_TIMEOUT, gồm baseline/still và hàng không lấy mẫu; còn resource thì không CI_OK.

Khối rerun O cũ giống từng byte, SHA-256 `ac2712ddae3a6022a4b65ef8c12886dc1ca877e4c0e40d72bbacc2c22428ca03`; isMass giống từng byte, SHA-256 `2b92090a5b99ad819155bac7b4b372665fdcfea78b28d506af961c7c0d5559b6`. `preserved-consumers.json` kiểm cả hai. Đối chứng đi qua drift/bisect/CIFIX thật với Git giả trên scratch, kiểm ordinary fail/pass, skip, gone, baseline, still, mẫu/không mẫu, assertion mới và rerun mất kết quả. Không gọi daemon CLI hoặc Git host/queue thật.

container bỏ --rm, đọc memoryMiB từ plan.json, rồi inspect `{{json .State}}` sau exit/error/timeout, trước rm -f trong finally. Timeout dùng kill để giữ State cho inspect. Chỉ xóa RUNFILE sau rm thành công; cleanup lỗi giữ dấu và từ chối ghi đè bằng lượt sau. cleanupStale cũng chỉ xóa dấu sau khi gỡ được container có nhãn sở hữu. Inspect không đọc được giữ null. Các kiểm fake IO dùng RUNFILE riêng và thay spawn/docker; setSandbox tự nó không đổi RUNFILE. Không chạy Docker lồng, SSH thật hay container thật. Các cờ network none, user, cap-drop, no-new-privileges, mount read-only, giới hạn PID và deadline vẫn còn.

`planMemoryLanes` dùng reserve 1024 MiB, ngân sách normal/server 1024 MiB và browser 1536 MiB. Kiểm requested 1/8/16, budget sai, request sai và clamp độc lập. Một CI_MEMORY_MB mặc định 5120 tạo memoryMiB trong plan.json; container và runner đều đọc plan, nên worker remote không cần suy ra bộ nhớ từ env của worker. Fake Docker chứng minh plan 8192 cho cả --memory và --memory-swap `8192m`, inspect trước rm và RUNFILE còn trong rm. Runner thật với file IO giả chứng minh thứ tự normal → server → browser → serial và concurrency 4/4/2/1 ở 5120. Đây là giới hạn kỹ thuật theo ghi chú server sạch ở bốn làn trong 5 GB, không phải số đo peak theo từng tệp.

Ước tính thời lượng dùng 1.342 duration trong ci-state.snapshot.json và 1.342 entries/phases trong ci-plan.snapshot.json, không chạy suite để đo. Mô phỏng longest-first, gán tệp kế tiếp cho làn rảnh sớm nhất, lần lượt normal (1005), server (283), browser (49), serial (5). Không thiếu duration; fallback nếu thiếu là 30 giây. Không tính checkout/deps/SSH/container/rerun/bisect, không suy ra CPU scaling hoặc hiệu năng thực từ hộp. Chi tiết lịch mô phỏng ở `memory-projections.json`, mã tính ở `project_minutes.mjs`.

| MiB | Tracked: requested 8/4/2; caps normal/server/browser/serial | Phút ước tính | Live: requested 16/4/2; caps | Phút ước tính |
| --- | --- | --- | --- | --- |
| 5120 | 4/4/2/1 | 50.77 | 4/4/2/1 | 50.77 |
| 8192 | 7/4/2/1 | 41.69 | 7/4/2/1 | 41.69 |
| 12288 | 8/4/2/1 | 40.17 | 11/4/2/1 | 37.28 |

| MiB | Riêng giả định requested 16/16/16: caps | Phút ước tính |
| --- | --- | --- |
| 5120 | 4/4/2/1 | 50.77 |
| 8192 | 7/7/4/1 | 32.05 |
| 12288 | 11/11/7/1 | 25.21 |

Ở 5120, bốn pha lần lượt khoảng 21.20 + 22.49 + 6.19 + 0.90 phút. Chỉ điều phối viên được tăng CI_MEMORY_MB. Không tăng cấu hình đang chạy.

`live.patch` chỉ nhắm phaseD/noibo_ci.mjs trên đúng hash live gốc. `live-patch.json` ghi hash trước/sau, hash patch, đường dẫn và lý do từng hunk. Đã git apply --check và apply trong scratch Git, rồi replay candidate. remoteWorker, remoteExport, createRemoteRunner, ciExec và importRemoteArtifacts giống byte bản live gốc; `remote-preservation.json` kiểm điều này. meta.container vẫn được truyền tới finishSuite. Nhánh cleanupStale dành cho record vps2 cũ vẫn còn, kể cả lúc daemon chọn laptop; giữ kiểm tên/nhãn sở hữu, giữ record khi inspect/SSH/rm lỗi, dùng SSH giả trong đối chứng. Chưa áp live, chưa khởi động lại dịch vụ; điều phối viên phải kiểm lại hash live trước khi áp patch.

Các lệnh dưới chạy từ /work/repo, trừ hai đối chứng base trong clone scratch. Mọi invocation và exit, kể cả lượt đỏ và thử nghiệm chưa đạt, được giữ trong `commands.ndjson`; các log phát triển không bị dùng thay cho final. Timeout có kill-after 10 giây. Không cài dependency, chạy npm test/full suite/browser, hoặc dùng tác tử con.

| Lệnh / chứng cứ chính | Exit | Kết quả |
| --- | --- | --- |
| timeout -k 10s 300s node --test --test-name-pattern=NX89 phaseD/noibo_ci.test.mjs; base-red.tap | 1 | Hai chứng nhân cố định đỏ trên production base |
| timeout -k 10s 600s node --test phaseD/noibo_ci.test.mjs; final.tap | 0 | 32 pass, 0 fail/skip/todo |
| timeout -k 10s 600s node tests/fixtures/nx89/replay.mjs --source /work/evidence/nx89/live-candidate.mjs --out /work/evidence/nx89/live-replay.json | 0 | Hai chứng nhân xanh, split đúng |
| check.mjs --source /work/evidence/nx89/live-candidate.mjs; live-contracts.json | 0 | 14 đối chứng consumer và wiring đạt |
| OPS3_CI_MODULE=/work/evidence/nx89/live-original.mjs timeout -k 10s 300s node --test jobs-out/OPS3/noibo_ci.next.test.mjs; ops3-original.tap | 0 | 22 pass |
| OPS3_CI_MODULE=/work/evidence/nx89/live-candidate.mjs timeout -k 10s 300s node --test jobs-out/OPS3/noibo_ci.next.test.mjs; ops3-candidate.tap | 1 | 21 pass, một CI_OK expectation xung đột NX89 |
| timeout -k 10s 30s git -C /work/evidence/nx89/live-scratch apply --check /work/evidence/nx89/live.patch | 0 | live-apply-check.log |
| timeout -k 10s 30s git -C /work/evidence/nx89/live-scratch apply /work/evidence/nx89/live.patch | 0 | live-apply.log; candidate sinh từ kết quả apply |
| timeout -k 10s 60s node /work/attach/NX89-in/check_contracts.mjs requires b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 | 0 | requires.json: 9/9 |
| timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 --json | 0 | selection.json: full=false |
| timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 --run --concurrency 1 | 1 | 405 pass, 2 fail kế thừa, 21 skip có sẵn, 40 tệp; 1762 giây, không timeout |
| timeout -k 10s 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs | 0 | selected-added-nx48.tap: 54 pass, không skip; tệp được chọn thêm khi báo cáo tồn tại |
| timeout -k 10s 120s node tools/ci_brand_grep.mjs --json | 0 | brand-repo.json |
| timeout -k 10s 120s node /work/attach/NX89-in/audit_changed.mjs b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 | 0 | changed-audit.json: không ngoài allowlist, không brand |
| timeout -k 10s 30s git diff --check b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 | 0 | diff-check.txt |
| timeout -k 10s 60s node /work/attach/NX89-in/check_contracts.mjs provides | 0 | provides.json: 3/3 |
| timeout -k 10s 30s git diff --stat b0ba5c4bb529cc4e0429b9e5233812a7b6177fb4 | 0 | diff-stat.txt: 8 tệp, một production file |
| timeout -k 10s 180s node /work/attach/primer/accept_check.mjs --tag NX89 | 0 | accept-check.log: báo cáo PARTIAL, cây đã commit; checker không chạy lại selector ở trạng thái này |

TEST_SELECT_INFO lúc bắt đầu: changed=7 selected=40/1313 full=no. Dòng kết quả nguyên văn: `TEST_SELECT pass=405 fail=2 files=40 ms=1758811 skip=21`. Các lần --json có dòng TEST_SELECT_INFO trước JSON; selection.parsed.json giữ phần JSON đã kiểm full=false trước --run. Kiểm lại sau khi có báo cáo: changed=8 selected=41/1313 full=no; 40 tệp cũ vẫn giữ, chỉ thêm tests/v2/nx48_asset_manifest.test.mjs đã chạy riêng và đạt 54/54. selection-comparison.json và selected-added-nx48.tap chứng minh đủ cả 41 tệp cuối; không chạy lại để bỏ lỗi đã chọn.

21 skip kế thừa trong selector gồm: hai ca cần R0_OV/R0_ATTACH, một ca cần G5G_BASE, bốn ca Pages cần Git asset storage, tám ca AI cần Python/Pillow, và sáu ca dành cho môi trường máy khác. Tên/lý do nguyên văn ở selected-skips.md; selected-source-hashes.json xác nhận nguồn cả 41 tệp chọn không thay đổi so với base. Không đổi assertion, giới hạn, workload, danh sách flaky hay thêm skip/todo. NX89 và OPS3 không skip. cleanup-processes.json xác nhận không còn tiến trình con sở hữu của selector; đã bỏ clone base lớn sau khi lưu đối chứng.

E10: `tests/e10_hermetic_census.test.mjs` lỗi vì host path của tests/npc5/nk1b.test.mjs. `base-e10.tap` và `base-e10-current.tap` cùng 2 pass/1 fail và cùng missing entry; hash tệp không đổi (`e10-inherited.json`). J12b: assertion `two generator runs produce byte-identical checked-in outputs` trong tests/j12b_spots.test.mjs lỗi giống base với cùng hai hash actual/expected; `base-j12b.tap`, `test_select.log`, `j12b-inherited.json` lưu đối chiếu. Hai tệp ngoài WRITE_SET giữ nguyên. Kiểm mapdata chạy nhầm khi xác định tên assertion đã skip do thiếu input; `base-mapdata.tap` giữ nguyên, không dùng nó làm bằng chứng cho J12b.

Chỉ đổi phaseD/noibo_ci.mjs, phaseD/noibo_ci.test.mjs, các tệp trong `tests/fixtures/nx89/` và tài liệu này. Một comment có sẵn dùng từ viết tắt bị brand audit nhận là nhãn kinh doanh được đổi thành “hộp” trong chính runner, không đổi hành vi. Không đổi env/sys, jobs-out/OPS3, eventbus, KNOWLEDGE.md, frontend/server/assets/data/package/lock hoặc các đường cấu hình bị cấm. NXUb/NX105 không thuộc gói; NXUf/NX109 đã bỏ, không là dependency/input/gate. Các .hold của chúng giữ nguyên. Activities tabs, Board API v1 và tách fishing/kite không bị thay đổi. Diag/render không áp dụng.

Bài học giữ tại báo cáo: exit code của tiến trình node ngoài không mô tả đủ kill của node:test con; phải giữ evidence có cấu trúc xuyên collect, suite, cycle và state. Kết quả pass khi chạy lại ở ít làn không biến một lần bị giết vì tài nguyên thành flaky. OOM là nghi ngờ khi chỉ có SIGKILL; Docker OOMKilled chỉ xác nhận cùng lượt và cùng hàng có signal. Trong hộp /tmp là noexec, nên chương trình Git giả được đặt trên scratch sở hữu trong evidence rồi xóa; không sửa runner để né lỗi harness.

Theo dõi riêng: bổ sung `OOM|TIMEOUT` vào các CI alternatives actionable ở phaseD/eventbus.mjs:15. Không sửa eventbus trong gói này. OPS3 cần một thay đổi được phép riêng cho expectation CI_OK tương thích TIMEOUT; không giải quyết bằng cách phát CI_OK sai. Các lỗi E10/J12b kế thừa cần chủ sở hữu xử lý.

Dừng feature chính ở T+46 phút. Trong tự soát tìm thấy patch live làm mất nhánh phục hồi record remote cũ: thêm đối chứng trước ở commit `8bd79fe`, lưu lượt đỏ `live-cleanup-red.json`, rồi sửa patch và kiểm lại. Dừng sửa cuối ở T+58, trước T+210; phần còn lại dành cho selector, đối chứng base, cleanup, kiểm hợp đồng và báo cáo. Commit tiếng Việt tiền tố NX89, kiểm thử trước production, có trailer Co-Authored-By yêu cầu, không rewrite/push/deploy. Chứng cứ tự soát cuối ở `/work/evidence/nx89/self_review.md` ánh xạ từng mục chấp nhận sang lệnh/log cụ thể và ghi mọi FAIL còn lại.

Trạng thái lịch sử NXUa: PARTIAL — OPS3 cũ đòi CI_OK khi còn TIMEOUT; selector còn hai lỗi E10/J12b kế thừa, có đối chứng base.

## Fix round NXUaF

F1–F3 đã sửa trên snapshot hộp `7a3037cf710e0225079717acba00e9c9f3f4d25d` (NXUa `7b46f558c` theo dispatch). Các đoạn phía trên là kết quả lịch sử NXUa. Vòng này chỉ thay đúng WRITE_SET; mọi lệnh kiểm có giới hạn thời gian, log và exit tại `/work/evidence/nx89f/commands.ndjson`. Không cài dependency, không dùng browser/GPU, không chạy full suite, không push/deploy hoặc áp live.patch.

F1: `container()` đọc lỗi Docker không phân biệt hoa thường với mẫu `no such (object|container)` ở inspect hoặc rm; lỗi đó chứng minh container đã mất dù run thoát 125 trước khi tạo container. RUNFILE được xóa sau khi rm thành công hoặc có bằng chứng vắng; nếu inspect thành công/không rõ và rm lỗi thì giữ dấu cùng cleanupError. `cleanupStale()` cũng xóa dấu khi inspect báo vắng, hoặc container có nhãn sở hữu đã mất giữa inspect và rm. Lỗi daemon/transport hoặc container không thuộc quyền sở hữu giữ dấu. Inspect vẫn chạy trước rm, vẫn giữ metadata OOM và mọi giới hạn/cờ Docker cũ.

Test fake Docker được commit trước production: cả inspect và rm báo vắng, chỉ inspect báo vắng, chỉ rm báo vắng, lỗi throw, chữ hoa/thường; luôn kiểm lần gọi container kế tiếp thành công. Các đối chứng existing/unknown/unowned vẫn giữ dấu. `pre-fix.tap` trên NXUa trước F1: 33 pass/2 fail; `final.tap` sau sửa: 35 pass/0 fail/0 skip/0 todo.

F2: `synthetic.mjs` là generator tự viết 3.684 byte, sinh plan JSON, results.ndjson, XML và TAP vào scratch. 118 hàng gồm đúng 33 structured SIGKILL (22 XML và 11 TAP fallback), 2 AssertionError chỉ có SIGKILL trong TAP cháu (1 XML và 1 TAP fallback), 1 timedOut ưu tiên TIMEOUT, 12 FAIL thường, 70 pass. collect()/parseJunit()/parseTap()/classify()/cycle() đều dùng implementation thật; không dùng summary thay cho raw input. Rerun pass qua raw JUnit/result mới vẫn để 33 kill + TIMEOUT fail, không tăng flakeSeen cho 33 kill, không pending/CIFIX, không CI_OK; 14 ordinary failures vẫn tăng flakeSeen như cũ. Các assertion lịch sử không giảm: cùng helper kiểm counts, từng id/resource source/confidence, timeout 900009 ms, serial/byId, pending và log.

`consumer.mjs` chứa seam/helper chung; unit test không import replay và không đọc witness/attach. `isolate.mjs` đặt host paths do test sở hữu trước env.mjs để findSpec không dò queue/spec của host. Fake Git executable tạo bên trong fixture directory rồi xóa, dùng được khi /tmp noexec; bỏ input NX89_EXEC_TMP. Không có fixture đọc NX89_INPUT hoặc skip-if-missing.

Hai witness tự chứa vẫn đỏ trên **original live trước NXUa** SHA-256 `4c91fe2b864580842d9f4f84748ff9258497e21f3d9f5eca9385ffe054878fb4`: 0/33 kill có resource, rerun làm 48 hàng thành pass/flaky. `synthetic-base-red.tap`: 0 pass/2 fail/0 skip, exit 1. Đã chép nguyên byte live-original vào phaseD/noibo_ci.mjs của clone rồi chạy đúng hai test với helper/fixture cuối. Git hộp chỉ có snapshot NXUa (đã sửa resource nên hai witness F2 xanh tại đó); object tracked trước NXUa không được giao, không tái dựng nguồn đoán. `base-red-provenance.json` phân biệt hai baseline này.

Chứng minh tự chứa: clone `/work/nx89f-clone`, `env -u NX89_INPUT -u NX89_EXEC_TMP NODE_OPTIONS=--import=/work/evidence/nx89f/no-attach.mjs node --test phaseD/noibo_ci.test.mjs`. Guard bằng chứng chặn mọi đọc ngoài clone, scratch /tmp và tooling evidence; 8 process, 0 external input attempt; 35 pass/0 fail/skip/todo, exit 0. /work/attach vẫn là mount read-only của hộp nhưng không được dùng; không gỡ/sửa mount. Audit ban đầu tìm thấy host spec probe qua findSpec và đã sửa harness trước lượt cuối; log trước sửa giữ nguyên tên `*-before-host-isolation.*`.

Replay lịch sử chỉ còn CLI, không nhận NX89_INPUT. Chạy từ repo:

```sh
node tests/fixtures/nx89/replay.mjs --source phaseD/noibo_ci.mjs --out /work/evidence/nx89f/historical-tracked.json --input /work/attach/NX89-in
```

Có thể thay `--source` bằng runner cần kiểm; bỏ `--input` thì mặc định `/work/attach/NX89-in`. `witness.json` giữ nguyên byte/hash. Cả tracked và live candidate đã chạy với attach thật: 33 OOM nghi ngờ/2 text-only FAIL/1 TIMEOUT/12 ordinary FAIL, 70 pass, 48 fail, cả hai witness đạt; `historical-*-census.json` ghi kết quả. Không biến SIGKILL lịch sử thành OOM đã xác nhận.

F3: trong OPS3 chỉ thay expectation CI_OK ở fixture có TIMEOUT bằng CI_TIMEOUT + absence of CI_OK; mọi assertion/case cũ khác nguyên byte. Thêm một test kiểm local và remote không có resource vẫn phát CI_OK. Original live với **cùng test đã sửa**: 22 pass/1 fail, exit 1, đúng ca protocol TIMEOUT vì runner cũ vẫn phát CI_OK. Candidate: 23 pass/0 fail/0 skip/todo, exit 0. Đây là base-red của hợp đồng A2.3, không phải lỗi transport mới.

Patch live được tái sinh từ live-original đã ghim hash, chỉ nhắm phaseD/noibo_ci.mjs. `live.patch`, `live-patch.json`, `live-candidate.mjs` và `generate-live.py` chỉ nằm ngoài repo trong evidence. Candidate giữ nguyên byte 12 hàm transport/worker/export/import/localSuite/resource guard/lock so live-original; `remote-preservation.json` kiểm, memory plan và metadata vẫn theo đường remote cũ. Cleanup record remote vẫn giữ name/label và recovery evidence khi SSH/inspect/rm lỗi; không mở rộng F1 thành thay giao thức SSH. 17 consumer contracts đạt, `git apply --check` trên scratch chứa live-original đạt. Không apply patch, kể cả scratch. Candidate SHA-256 `f982ff67c7aae598423619c5dcc13b3e167018bd5d79373250eff233c6f3a197`; patch SHA-256 `b5bca48123b7330945102259549cee90c16dd9313d831df7ca4bb35a77a7caeb`. `preserved-consumers.json` giữ nguyên khối ordinary rerun và ngưỡng isMass của tracked/live.

| Kiểm cuối | Log | Exit | Kết quả |
| --- | --- | --- | --- |
| timeout -k 10s 600s node --test phaseD/noibo_ci.test.mjs | final.tap | 0 | 35/35, không skip/todo |
| clone, bỏ NX89_INPUT/NX89_EXEC_TMP, chặn external input | self-contained.tap | 0 | 35/35, 0 lần đọc ngoài |
| 2 synthetic witnesses trên original live | synthetic-base-red.tap | 1 | 2/2 đỏ đúng lỗi resource cũ |
| replay attach tracked/live candidate | historical-tracked.log / historical-live.log | 0/0 | đúng 33/2/1/12 cả hai |
| OPS3_CI_MODULE=live-original | ops3-original.tap | 1 | 22 pass/1 lỗi spec cũ |
| OPS3_CI_MODULE=live-candidate | ops3-candidate.tap | 0 | 23/23 |
| 17 consumer contracts live candidate | live-contracts-final.json | 0 | 17/17 |
| git apply --check live.patch | live-apply-check.log | 0 | patch hợp live-original |
| timeout -k 10s 2100s test_select --base 7a3037c --run --concurrency 1 | test_select.log | 1 | 461 pass/9 fail/27 skip, 42 tệp |
| E10/J12b trên clone base sạch | base-selected-failures.tap | 1 | 5 pass/2 fail |
| G7 trên clone base sạch | base-g7-schema.tap | 1 | 0 pass/2 fail, thiếu PGlite |
| NX07 trên clone base sạch | base-nx07.tap | 1 | 0 pass/3 fail, thiếu PGlite/bootstrap |
| NX75 trên clone base sạch | base-nx75.tap | 1 | 4 pass/2 fail, startup không có PGlite |
| brand grep --json | brand.json | 0 | không tên cấm mới |
| requires / provides | requires.json / provides.json | 0/0 | 9/9, 3/3 |
| allowlist và assertion audit | allowlist-audit.json | 0 | đúng 10 tệp, không skip/todo mới |
| git diff --check 7a3037c | diff-check.log | 0 | sạch |

Selector cuối chọn 42/1313 tệp, full=false; sau khi thêm host isolation vẫn giữ đúng tập 42, không thêm/bớt. Không có node_modules gốc/server trong hộp; không cài thêm. E10 (`tests/npc5/nk1b.test.mjs: host path`) và J12b (`two generator runs produce byte-identical checked-in outputs`) tái hiện trên clone base sạch. G7 public/game schema, ba ca NX07 và hai ca NX75 cũng trượt trên clone base vì không có @electric-sql/pglite (NX07 báo bootstrap error; NX75 không thấy DB startup). Năm tệp nguồn nguyên hash; không sửa ngoài phạm vi hoặc bỏ khỏi selector. Dòng cuối nguyên văn: `TEST_SELECT pass=461 fail=9 files=42 ms=1666102 skip=27`; exit 1 sau 1669 giây, không timeout. `selected-comparison.json` đối chiếu đủ chín tên lỗi với base, entry E10, hash actual/expected J12b và nguyên nhân missing PGlite; không lỗi mới. `selected-skips.md` giữ tên/lý do 27 skip có sẵn, `selected-source-hashes.json` xác nhận cả 42 tệp không đổi assertion/nguồn so base. Không thêm skip hoặc sửa flaky-list để làm xanh.

Chưa xác nhận Docker daemon/SSH/container thật vì đây là vòng text/code-only; các đường đó kiểm bằng fake IO. Patch live chưa triển khai. Self-review cuối ở `/work/evidence/nx89f/self_review.md`; acceptance sau commit ghi tại `accept-check.log` và `accept-check.json`. Commit tiếng Việt NX89F, test trước production, đúng trailer Co-Authored-By; không rewrite lịch sử.

STATUS: PARTIAL: F1–F3 đạt; selector còn 9 lỗi tái hiện trên base: E10/J12b và thiếu PGlite ở G7/NX07/NX75.
