# NXTb / NX85 — fixture Bash portable

Nguồn dispatch và BASE: `facc7835c88aa0fbdb32b2829e851e209cee7e81` (root snapshot của hộp). SHA tham chiếu noibo: `befe55662fe198a2a87de5d15e347495db5896dc`. Bắt đầu 2026-11-10 19:54:48 UTC; Node `v24.21.0`, Linux CPU, 4 CPU, trần 6656 MiB. Mã fixture đã commit `702121f`, bổ sung quan sát POSIX tại `e3df20c`; báo cáo được commit riêng. Bằng chứng: `/work/evidence/nxtb/`.

Đã sửa hai consumer để chọn Bash >=4 trong kiểm thử, truyền đường dẫn tạm tường minh qua `shellEnv` và kiểm lại sau vòng export thực của `phaseD/env.sh`/`env.mjs`. Giữ `HPW_ENV_SH` và `HPW_KIT` trỏ vào mã thật trong repo. Không sửa mặc định hay mã production. Tất cả kịch bản thật chạy bản nguồn launcher/guard cũ; launcher chỉ thay dispatch bằng marker như fixture gốc, direct tick giữ RPC giả cấm SSH.

## Đầu vào và chẩn đoán

Đã đọc primer, `facts.md`, `ci.json`, `source_pins.json`, `upstream.json`; MANIFEST khớp 14/14 tệp, source pins khớp 23/23 tại dispatch. Xem `manifest-check.json`, `source-pins-check.json`, `dispatch.json`; giữ bản đầu vào trong evidence. Lịch sử CI là dữ liệu chẩn đoán, không được tính làm kết quả BASE hiện tại; lifetime/peak memory lịch sử không được cung cấp nên vẫn unknown.

Lỗi xác nhận trên BASE: hai consumer gọi trực tiếp `/opt/homebrew/bin/bash`, tệp không tồn tại trên hộp; Bash thật `/usr/bin/bash` tồn tại. `shellEnv` loại biến kế thừa nên chỉ thay biến ở tiến trình cha không đủ để giữ lựa chọn và thư mục tạm khi nạp env.sh. Hồi quy chạy BOTH consumer trong tiến trình mới với đường dẫn thiếu kiểu `.../opt/homebrew/bin/bash` và PATH còn Bash thật.

Trước mọi sửa tệp cũ, đã thêm hồi quy/fixtures, xác minh diff hai consumer rỗng rồi chạy lệnh base-red bên dưới. Kết quả 0 pass / 12 fail / 0 skip: hai trường hợp missing-default lỗi thật `spawnSync .../opt/homebrew/bin/bash ENOENT` trong chính consumer, tên gốc và stack được giữ. Không dùng lỗi export thiếu hoặc lỗi ép để làm bằng chứng. Tệp kiểm thử gốc riêng cũng đỏ tại `/opt/homebrew/bin/bash`: launcher 1 pass / 1 fail, guard 0 pass / 1 fail, exit 1, signal null. Bash con không được tạo trong lỗi ENOENT. Lần bổ sung base-red cuối từng gọi nhầm cwd candidate, exit 0, được giữ riêng `final-fixture-wrong-cwd.*` và không dùng làm bằng chứng BASE; lệnh chạy lại tại cây BASE đúng exit 1.

`base-red.command.json`: exit 1, signal null, lifetime 3108 ms, largest-process max RSS 65088 KiB. Hai consumer missing-default sống lần lượt 235/200 ms; peak RSS nhóm lấy mẫu 105024/102144 KiB, peak tiến trình 55872/52992 KiB. Trạng thái đường dẫn thiếu, Node, command, stdout/stderr đầy đủ và cleanup nằm trong `base-red.tap`, tóm tắt tại `base-red-summary.json`. Lệnh riêng BASE có lifetime 252/235 ms, max RSS 56064/54336 KiB trong `base-original-{1,2}.command.json`.

Hai lần thử repair đầu giữ nguyên log `repair-attempt-{1,2}.tap`: 8 pass / 4 fail vì ứng viên giả phiên bản cũ được đặt dưới `/tmp` có `noexec`. Sửa fixture để ứng viên âm có executable bit trong namespace được sở hữu, không nới assertion. Sau sửa fixture đã chạy lại chính hồi quy cuối với consumer BASE nguyên byte tại cây tạm: vẫn 12 fail, exit 1 (`final-fixture-base-red.log`). `baseline-source-verification.json` xác minh 7 tệp đối chứng khớp BASE. Cây tạm đã xóa.

## Phạm vi sửa và assertion giữ lại

Chỉ sửa `mac-kit/macq.next.test.mjs`, `phaseD/merge_guard.next.test.mjs`; thêm `tests/nx85_shell_fixture_portability.test.mjs`, bốn fixture trong `tests/fixtures/nx85/` và báo cáo này. Tất cả đường dẫn ngoài WRITE_SET giữ nguyên; scanner, allowlist, env, helper chung và nguồn launcher/guard không đổi. Không chạy browser, không cài phụ thuộc, không truy cập credential, không SSH, không push/deploy.

`assertion-inventory.json` đối chiếu trực tiếp nội dung BASE:

| Consumer | Tên gốc / assertion | Kết quả bảo toàn |
| --- | --- | --- |
| Launcher | `Mac launcher does nothing until enabled, then keeps the finite 24h loop arguments` | Marker không xuất hiện khi disabled; thiếu config vẫn phải ném lỗi, thêm exit 1 + thông báo chính xác; giữ `loop`, `86400`, thêm so toàn bộ argv. Giữ 3 lần gọi launcher. |
| Direct tick | `direct Mac tick is also inert without the flag, before queue/state/SSH activity` | Toàn bộ thân test không đổi: cấm RPC, queue/state chưa có khi disabled; bật cờ thì tick ok và heartbeat tồn tại. |
| Guard | `legacy merge guard cannot fabricate or age-delete an owner lock` | Giữ log `/no owner/` và cấm `mkdir`, `rm`, `powershell` trong nguồn. Thêm note có nội dung sống qua lock mtime epoch 0, owner.json không xuất hiện, danh sách lock chỉ có note; thêm lần gọi khi không có lock để chứng minh không chế tạo lock. |

Tên và số test gốc không mất: 2 + 1. Assertion call launcher 10→15, guard 2→6; `assert.throws(run)` được siết thêm predicate, không thay bằng điều kiện bỏ qua. Không thêm skip/TODO hoặc nhánh bỏ consumer. Điều chỉnh guard kết thúc vòng hữu hạn tại đúng thay thế sleep cũ; giới hạn gọi gốc 30s/5s giữ nguyên.

Bộ chọn thử override executable trước, sau đó PATH/platform, probe riêng không profile với deadline 1500 ms. Bash được chọn thực tế: `/usr/bin/bash`, `5.2.15(1)-release`. `HPW_BASH`, `HPW_USER_HOME`, `HPW_WORK`, `HPW_PD`, `HPW_REPO`, `HPW_TMP`, `HPW_MAC_LOCK_ROOT` đều được truyền làm extra key; thêm brew prefix tạm để env.sh không đưa thư mục host vào trước PATH. Scripts, config, markers và note nằm dưới mỗi root riêng; root của consumer con được kiểm containment.

Hồi quy có 6 mode × BOTH consumer = 12 test: missing-default còn PATH Bash thật, valid-override ưu tiên dù discovery thiếu, missing-override fallback có kiểm soát, executable không phải Bash, ứng viên quảng bá phiên bản 3.2 bị từ chối, và discovery không có Bash phù hợp. Mode cuối bắt buộc consumer exit nonzero với thông báo `NX85: no Bash >=4 available`; direct tick độc lập vẫn chạy. Ứng viên cũ chỉ là negative double cho kết quả probe, không phải binary Bash 3 đã tải về, và không bao giờ chạy nguồn consumer. Mọi mode thành công phải đạt đủ tên/count/assertion gốc, round trip và marker/log thật; no-op không thể đạt.

## Lệnh và kết quả

Chạy tại `/work/repo`; BASE trong các lệnh là root dispatch trên. Mỗi lệnh có stdout/stderr đầy đủ và `.command.json` ghi exit/signal, lifetime, rusage. Wrapper Python ngoài Git chỉ ghi log và trả nguyên exit; không pipe che lỗi.

```bash
timeout -k 10s 90s node --test --test-concurrency=1 --test-reporter=tap tests/nx85_shell_fixture_portability.test.mjs
timeout -k 10s 90s node --test --test-concurrency=1 --test-reporter=tap mac-kit/macq.next.test.mjs
timeout -k 10s 90s node --test --test-concurrency=1 --test-reporter=tap phaseD/merge_guard.next.test.mjs
timeout -k 10s 1200s node tests/fixtures/nx85/repeat.mjs --runs 20 --out /work/evidence/nxtb/repeats.json
timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base facc7835c88aa0fbdb32b2829e851e209cee7e81 --json
timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base facc7835c88aa0fbdb32b2829e851e209cee7e81 --run
```

| Bước | Exit / signal | Kết quả / evidence |
| --- | --- | --- |
| BASE hồi quy, trước sửa consumer | 1 / null | 0/12 pass; `base-red.tap` |
| Cuối hồi quy | 0 / null | 12/12 pass, 0 skip/TODO; `regression.tap` |
| Cuối launcher gốc | 0 / null | 2/2 pass; `original-1.tap` |
| Cuối guard gốc | 0 / null | 1/1 pass; `original-2.tap` |
| Lặp bắt buộc | 0 / null | 60/60 process đạt; `repeats.json` |
| Selection JSON | 0 / null | `full=false`, 27/1275 tệp; `selection.json`, `selection-final.json` cùng tập tệp |
| Selected tests | 1 / null | 272 pass / 16 fail / 20 skip; `test_select.log` |

Literal kết quả bộ chọn:

```text
TEST_SELECT pass=272 fail=16 files=27 ms=798624 skip=20
```

Lượt cuối trên mã `e3df20c` giữ cùng 272 pass / 16 fail / 20 skip như lượt trước; log trước giữ tại `test_select-before-portable-observation.log`. Không chạy full suite/npm test. 20 skip là từ các test đã có trong tập được chọn; không có skip trong hai consumer hoặc hồi quy NX85.

## Lặp, tài nguyên và cleanup

`repeat.mjs --runs 20` chạy tuần tự, mỗi tệp 20 tiến trình mới; mode lẻ thiếu mặc định, mode chẵn override hợp lệ, mỗi mode 10 lần/tệp. Không retry tới xanh. Thời gian tổng lượt cuối 215642 ms; lượt trước bổ sung quan sát POSIX cũng đạt 60/60, giữ tại `repeats-before-portable-observation.json`. Mọi stdout/stderr, exit/signal, mode/iteration, tên/count/skips và cleanup được ghi tăng dần vào JSON.

| Tệp | Lượt đạt | Tests | Lifetime min–max ms | Peak group RSS KiB |
| --- | --- | --- | --- | --- |
| Launcher gốc | 20/20 | 40 | 727–1140 | 155904 |
| Guard gốc | 20/20 | 20 | 574–1168 | 153984 |
| Hồi quy | 20/20 | 240 | 7658–14416 | 117120 |

60 process ngoài và 240 consumer bên trong có 300 root duy nhất; tất cả đã biến mất, streams đóng, direct child được reap, nhóm không còn hậu duệ. 40 lần no-Bash nonzero là negative bắt buộc; không có nonzero ngoài dự kiến. `cleanup-summary.json` ghi peak bất kỳ nhóm 156288 KiB, peak tiến trình 64320 KiB; largest-process rusage của toàn lệnh lặp 108136 KiB. Mỗi child deadline <=90s, dùng nhóm riêng, dừng lá trước để cha có thể reap; escalation SIGKILL sau 1s và cleanup khi success/error/abort. `cleanup-checks.json`/`.command.json`: 6/6 negative deadline/abort qua cả ba tệp, root/handle/nhóm sạch, exit wrapper 0.

RSS/HWM Linux lấy mẫu 25 ms có thể bỏ lỡ đỉnh rất ngắn. Các consumer bên trong có nhóm riêng nên RSS nhóm ngoài không bao gồm nhóm con detached; từng nhóm trong cũng được ghi đầy đủ. Không cộng các đỉnh khác thời điểm làm peak toàn cây. Rusage là peak tiến trình lớn nhất trong các con đã chờ, không phải tổng bộ nhớ tức thời. Quan sát POSIX khác Linux dùng ps, RSS lấy mẫu 100 ms, HWM unknown; Windows từ chối rõ do fixture lifecycle cần POSIX groups. `posix-observer.json` kiểm nhánh ps qua BOTH consumer trên Linux với platform của driver ép sang darwin, 4/4 đạt, không phải chạy Mac thật. `pre-abort.json` kiểm signal đã hủy trước spawn, root/handles sạch. Không suy hiệu năng game/GPU hay hỗ trợ nhiều hệ điều hành từ số đo BOX.

## Lỗi kế thừa và phần chưa đạt

Năm tệp được chọn thất bại, giữ nguyên và đối chứng BASE cùng lệnh; `inherited-failures.json`, `baseline-source-verification.json` và log riêng ghi tên/exit. Không có lỗi được phép bỏ qua để tuyên bố GO:

| Tệp / tên lỗi | BASE | Chẩn đoán chung |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs`: `E10 every pinned Git, host or box input declares its environment contract` | 2 pass / 1 fail, exit 1 | `tests/npc5/nk1b.test.mjs: host path`; `e10-base.log`, `e10-final.log` |
| `tests/j12b_spots.test.mjs`: `two generator runs produce byte-identical checked-in outputs` | 3 pass / 1 fail, exit 1 | Hash generated `e6838525…f6dcb` khác committed `cf047380…09e`; `j12b-base.log` cùng diff selected |
| `tests/v2/g3a_isolation.test.mjs`: `G3a current port integration boundary: default graph, flag, inert imports and contracts` | 1 pass / 1 fail, exit 1 | `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; `g3-pair-base.log` |
| `tests/v2/g3c_isolation.test.mjs`: tên tương ứng G3c | 1 pass / 1 fail, exit 1 | Cùng layout failure |
| `tests/v2/nx21_port_isolation.test.mjs` | 35 pass / 12 fail, exit 1 | Hai G3 import; ordinary consumers; sáu positive control `guarded-enabled-only-import`, `innocuous-props-implementation`, `CRLF-text` × G3a/G3c; source export; proof matrix. Tên đầy đủ và diagnostic trong `nx21-base.log` / selected log. |

Các lần đối chứng đầu thiếu checkout dependency do pathspec package.json không tồn tại được giữ tên `*-incomplete-tree.*`, không dùng làm bằng chứng lỗi kế thừa. Sau đó dựng đủ BASE và chạy lại, kết quả trên là của cây đã đủ. Các test comparison không sửa, repin hay nới tolerance.

Selected tests còn đỏ nên chưa đáp ứng GO của NXTb dù hồi quy thuộc phạm vi sửa và tất cả lượt lặp đã đạt. Đề xuất cho chủ phần việc ngoài phạm vi: khai báo external-input contract của nk1b, điều tra dữ liệu sinh kite_obst và predictor layout 390×844 theo assertion hiện hữu; không sửa các producer/policy đó trong lượt này. Đề xuất cụ thể, lệnh tái hiện và đường dẫn producer được giữ tại `unowned-followups.md` trong evidence; không cần thay serialOnly.

## Contracts, phạm vi và bàn giao

`upstream.json` giữ nguyên bằng chứng `NOIBO_MERGED MIG2 7e040edaa4 21:56`, khớp REQUIRES_LOG `^NOIBO_MERGED MIG2\s`. Đây là marker đầu vào; dispatch host vẫn recheck admission, không chế tạo log live hay claim gate phát hành.

Chạy `timeout -k 10s 60s node /work/attach/NXTb-in/audit.mjs facc7835c88aa0fbdb32b2829e851e209cee7e81` sau báo cáo: kiểm REQUIRES tại BASE, Provides tại cây cuối, toàn bộ changed/untracked path thuộc WRITE_SET. Evidence `audit.json` ghi từng check và kết quả scan. Code/JSON dùng nguyên `scanBrandText` với `validateAllowlist`; prose và fixture .sh dùng `brandHits`. Kết quả audit đã đạt: REQUIRES 10/10, Provides 1/1, zero hit, zero lexer error, không đổi policy; cập nhật audit cuối sau báo cáo. Bộ `accept_check.mjs --tag NX85 --spec /in/task.md --report docs/NX85_REPORT.md` cũng exit 0 với trạng thái PARTIAL; công cụ này không chạy lại tests khi báo cáo PARTIAL, nên bằng chứng test vẫn là các lệnh đã lưu phía trên.

Chạy các lệnh `timeout -k 10s 30s git diff --check`, `--stat`, `--name-status` đối với BASE, cùng `git status --short --untracked-files=all`; đầu ra/exit tương ứng trong `diff-check.txt`, `diff-stat.txt`, `changed.txt`, `status.txt`. Phạm vi cuối 8 tệp: 2 sửa, 6 thêm; không symlink, asset, production, config/hook hay mã phụ thuộc. Báo cáo này cung cấp dòng STATUS đúng contract; không là gate tự động cho sibling/release.

Bài học sẵn để append vào KNOWLEDGE.md (tệp đó giữ read-only): fixture dùng helper whitelist phải truyền Bash và tất cả root tạm làm extra key, rồi chứng minh qua env.sh thật; đường dẫn override thiếu không đồng nghĩa máy thiếu Bash; dùng negative executable ở filesystem có exec để thực sự kiểm nhánh version; quá trình xanh cần đủ tên/assertion và cleanup, không chỉ exit 0; lỗi selected ngoài phạm vi vẫn giữ PARTIAL và BASE evidence.

Tự rà soát cuối lưu `/work/evidence/nxtb/self_review.md`, ánh xạ acceptance vào command/evidence PASS/FAIL; kết quả selected-test là FAIL đã nhận diện và không bị đổi thành GO.

STATUS: PARTIAL: selected tests còn 16 lỗi kế thừa trên 5 tệp; NX85 hồi quy 12/12 và lặp 20/20 cho mỗi tệp đã đạt.
