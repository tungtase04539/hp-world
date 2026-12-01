# NX210 — QUALITY-17: vòng đời owner NX08

Base ghim: `04f5a2edfb7c179face33a9d4c338b34b130400e`. Nhánh làm việc: `mac/NX210`. Môi trường: Node 24.22.2, macOS arm64. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NX210`.

Bản sửa fixture đã có hồi quy Node với owner giả; nghiệm thu còn thiếu hai cổng log phụ thuộc và cách chạy A5 không mở toàn bộ suite. Không coi kết quả Mac là CI xanh cho Chromium thật.

## Nguyên nhân và phạm vi

Trên base, `tests/v2/fixtures/nx08/child.mjs:45` chỉ chờ child/descendant; phép fetch owner ở `:72` chạy sau khi child đã kết thúc hoặc hết 240 s. Fetch lỗi được giữ nguyên nên mất ngữ cảnh owner. `session.mjs:11` giữ rồi đóng cổng trước khi Chrome bind; `:26` nhận bất kỳ HTTP version thành công, chưa kết nối websocket. `:28` báo owner thoát vào bootstrap.log, còn bootstrap chỉ nêu exit của tiến trình session và thư mục log.

Theo lịch sử CI trong dispatch: 24/37 lượt có ba lỗi fetch/refused sau 280–405 s, trong khi lượt đạt mất 80–87 s; 25/25 rerun tuần tự đạt. Năm lượt khác thiếu shared session ngay khi khởi động. Đây là dữ kiện được cung cấp, không phải CI do job Mac này chạy, và không chứng minh nguyên nhân OOM cụ thể.

Chỉ sửa fixture NX08, thêm owner giả/test riêng và báo cáo. Giữ nguyên byte toàn bộ `nx08_phone_contract.test.mjs`, các lệnh ba child và mọi assertion của nó; NX76, UI, tools/qa, package/lock và KNOWLEDGE.md không sửa. Không retry child, tăng timeout, skip hay TODO mới. Không push/deploy, cài gói, sử dụng GPU hay child agent.

## Thay đổi

- `child.mjs` kiểm PID owner trong lúc child chạy và probe HTTP tối đa mỗi 2 s với deadline 800 ms. Mất owner gọi cùng cleanup TERM rồi KILL và báo `NX08 owner died during <name>` cùng exit reason. Phép kiểm cuối vẫn báo `NX08 owner unavailable after <name>` khi lỗi xảy ra sau khi child đã settle.
- `session.mjs` hỗ trợ `NX08_GAME_SHOT`, mặc định vẫn `/opt/box/game-shot.mjs`; ghi command trước readiness. Ghi code/signal/thời điểm và 40 dòng cuối game-shot.log vào owner-exit.json ngay khi owner thoát, rồi giữ trong session-stop.json.
- Owner nhận `--remote-debugging-port=0`, profile riêng mới và DevToolsActivePort. Session/pipe đọc cổng thật; HTTP websocket URL phải cùng host:port, owner phải sống, và session phải kết nối websocket trong 5 s trước READY. Bootstrap xác thực lại origin/PID và giữ quyền transport của caller khi mượn session.
- Shared after giữ thứ tự cancel → await mọi child và fetch → kiểm active.size bằng 0 → stop. Có guard cấm stop/FINISH khi active.size > 0.
- `processes.mjs` dùng snapshot NX76 trên Linux và ps trên Mac. Chỉ theo dõi hậu duệ đã xác nhận, giữ nguyên cleanup NX76 trên Linux; trên Mac kiểm identity và cwd trước signal; không signal theo tên, cổng hoặc base SHA.
- Mười ca owner giả gồm exit 137 với descendant chống TERM, race HTTP/exit 23, port zero, hai child khỏe, endpoint mất khi PID còn sống, lỗi health cuối, after khi child còn active, sai cổng, websocket từ chối và websocket treo.

## Cổng hợp đồng

A1: mọi REQUIRES source regex đạt trên `git show "$BASE":<path>`; xem requires.txt. NX167 merge `a4ea12ccb` có trong lịch sử của base. Hai REQUIRES_LOG chưa có bằng chứng: không tìm thấy marker NX167 hoặc CI_GREEN/clearance NX76 trong checkout/attachment được cấp; đã yêu cầu nguồn log và không tự tạo marker.

Provides `owner died during`, `NX08_GAME_SHOT`, `fake_owner` đều khớp và được kiểm hành vi. Xem static-checks.txt.

## Kiểm thử và lệnh

`OUT=/Users/macstudio/hp-world-work/jobs-out/NX210`; mọi NX08_OUT và thư mục tạm của các lượt nghiệm thu nằm trong OUT. Lệnh dài đều có timeout; wrapper run_record.mjs ghi elapsed, exit và danh sách process còn sống.

- Base red: `NX08_OUT="$OUT/base-guard" node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx210_owner_lifetime.test.mjs` trên bốn production fixture đúng byte base: exit 1, 10 fail với đúng `owner override not honoured`, 0 cancel/skip/TODO, tổng 4.077 s, từng ca dưới 1 s. `base-red.tap`, `base-extra-checks.json` xác nhận byte base và khôi phục bản sửa. Cả 10 ca ghi override-check.json trước READY: base dùng owner mặc định, final dùng đúng fake_owner.mjs. Bản test đầu bảy ca cũng được chạy trước khi sửa fixture; setup lỗi /proc ban đầu được giữ riêng trong base-setup-proc.tap và không được tính là base red hợp lệ.
- Final đạt 10 pass / 0 fail, exit 0, 23.481 s; năm lượt serial tiếp theo đều 10/0/0 skip/cancel/TODO, exit 0, thời gian lần lượt 23.281 s, 23.886 s, 23.613 s, 23.584 s, 23.268 s. Plain Node đạt 10/0/0, exit 0, 23.570 s. Mọi lượt đều không có owned survivor hoặc lỗi cleanup. Xem final.tap, repeat-1…5.tap, plain.tap và serial-validation.json. Lệnh plain: `node --test --test-concurrency=1 tests/v2/nx210_owner_lifetime.test.mjs`. Hash source được ghim trước lượt cuối và kiểm lại không đổi (feature-source-hashes.json). Lệnh final: `NX08_OUT="$OUT/final" node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx210_owner_lifetime.test.mjs`; các repeat chỉ đổi NX08_OUT sang `$OUT/repeat-N`.
- NX20 kiểm bootstrap hiện có: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'NX20 NX08 validates' tests/nx20_hermetic_inputs.test.mjs`: exit 0, 1 pass; strict=0 và strict=1 đều đạt, không khởi chạy browser. Xem nx20-targeted.tap.
- A4: `NX08_OUT="$OUT/nx08-mac-final" node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs`: exit 1 do thiếu `/opt/box/game-shot.mjs`, 757 ms theo wrapper, không timeout, không process còn sống; nx08-mac.tap/json. Đây là base/env dự kiến trên Mac, không phải lỗi hành vi mới.
- A6: node --check cho mọi .mjs thay đổi, scanBrandText trên mọi tệp đổi (Markdown được đưa nguyên văn vào một literal), Provides và kiểm byte các tệp bảo vệ; tất cả đạt trong static-checks.txt. git diff --check đạt.

## Selector và đối chứng base/env

Dry run đúng attachment: `node /Users/macstudio/hp-world-work/macq/jobs/NX210/incoming/inputs/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --json`.

Kết quả trước báo cáo: bootstrap được 47 test dùng, vượt HELPER_LIMIT=40, nên selector đòi FULL 1.617 tệp; tập dependency/name trước escalation có 61 tệp. Thêm báo cáo làm tập bounded tăng thành 62 tệp; chỉ thêm nx48_asset_manifest, đã chạy riêng. `test-select-plan.json/log` và `test-select-final-plan.json/log` giữ nguyên kết quả. Không chạy FULL vì task cấm rõ ràng. Đã yêu cầu selector sửa hoặc giải quyết mâu thuẫn; A5 nguyên lệnh `--base … --run` còn thiếu.

Kiểm chẩn đoán tập 61 tệp bằng buildGraph/reach/stemHits và runTests của chính attachment, giữ concurrency/serial của selector và deadline từng test 120 s: `NX08_OUT="$OUT/selected" node "$OUT/run_record.mjs" bounded-selector 1800 node "$OUT/run-bounded.mjs"`. Đây là fallback có ghi rõ, không nhận là đã đáp ứng A5.

Kết quả literal của runTests trong attachment (exit 1; bản chính và supplement đều không timeout, không owned survivor):

```text
TEST_SELECT pass=936 fail=29 files=61 ms=1058884 skip=10
TEST_SELECT pass=53 fail=1 files=1 ms=21021
```

Tổng tập bounded: 62 tệp, 989 pass, 30 fail kế thừa, 10 skip sẵn có. Không dùng skip để nhận pass. Tệp NX210 đạt cả trong selector; không có tệp lỗi mới theo đối chứng. TEST_SELECT.txt lưu nguyên các dòng và danh sách tệp lỗi. Đây không phải kết quả A5 nguyên lệnh và không phải CI xanh.

| Tệp | Phân loại | Bằng chứng cùng lỗi trên base |
| --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | base/env | ENOENT /proc; base-compare-01.tap |
| tests/nx20_hermetic_inputs.test.mjs | base/env | Cùng sai khác float …3067 / …3069 trong G5b; base-compare-02.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | prctl không tồn tại trên Darwin; base-compare-03.tap |
| tests/pages/build_pages.test.mjs | base | Cùng lỗi source-context và 1 !== 2 ở hai assertion; base-pages-focused.tap |
| tests/v2/nx07_migration_scope.test.mjs | base/env | Supervisor chỉ hỗ trợ Linux; base-compare-05.tap |
| tests/v2/nx08_phone_contract.test.mjs | base/env | Thiếu cùng /opt/box/game-shot.mjs trong log owner; base-compare-06.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | Cùng startup boundary và Linux-only supervisor; base-compare-07.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | Thiếu cùng owner trong before hook; base-compare-08.tap |
| tests/v2/nx48_asset_manifest.test.mjs | base | Cùng i1_manifest_pin_invalid ở SHA-256 repository; base-compare-09.tap |

inherited-comparison.json kiểm từng signature và xác nhận 0 tệp lỗi mới. base-comparison.json / base-extra-checks.json lưu hash bốn fixture đúng byte base khi chạy và xác nhận đã khôi phục. Lượt full-file Pages trên base chạm bound 180 s trước kết quả; chỉ chạy lại hai assertion đỏ bằng `node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs`, bound 300 s, exit 1 sau 140.987 s, cùng 2 fail, 1 pass, 0 skip/cancel/TODO. Ca deploy trong tệp là fixture stub/dry-run, không phát hành thật.

Watchdog FIX2FU có lỗi /proc sau khi spawn, để lại child treo; bản chính chỉ dừng hai PID hậu duệ của shell job đã kiểm identity/cwd bằng ps/lsof (bounded-abort-ownership.json, bounded-watchdog-cleanup.json). Base watchdog dùng bound 20 s rồi cùng cleanup, exit 124 sau 23.494 s, 0 survivor. Lượt Pages bị bound ban đầu ghi một cảnh báo lsof khi dọn process đang thoát, 0 survivor; lượt focus sạch. Không dùng các timeout này làm base red của NX210 hoặc làm lý do NO-GO cho bản sửa.

`owner-metrics.json` ghi hai ca chết owner: exit 137 reject sau 4.218 s từ runChild / 3.178 s sau owner exit; fetch-race exit 23 reject sau 0.533 s / 0.187 s sau owner exit. Cả hai có 40 dòng log và không live descendant. Healthy và after-drain đều chỉ stop một lần; health fetch hoàn tất trước FINISH.

## Incidental

Không có chỉnh sửa ngoài WRITE_SET; không cần cập nhật census/registry.

A6 cuối ghi 9 tệp trong WRITE_SET; diff-stat.txt, static-checks.txt và self_review.md chứa kiểm phạm vi, brand scan và checklist TASK/A1–A6. Hai lỗi hợp đồng còn lại độc lập với các red nền: thiếu REQUIRES_LOG và A5 bị FULL escalation. Vì còn required FAIL, status là NO-GO.

## Chỉ CI Linux có thể xác nhận

Mac không có `/opt/box/game-shot.mjs` hoặc `/usr/bin/chromium`. Merge CI trong box phải chứng minh Chrome thật chọn DevToolsActivePort, pipe thật hoạt động và ba shipped child vẫn đạt cùng assertion. Owner giả chỉ chứng minh cơ chế lifetime/readiness/diagnostic và cleanup; không chứng minh UI hoặc độ ổn định GPU/Chrome dưới tải CI.

## NX210 (2026-11-12)

Fixture dùng browser chung cần theo dõi cả owner PID lẫn endpoint trong lúc consumer chạy; kiểm health sau timeout chỉ che nguyên nhân và kéo dài lỗi. Ghi exit reason ngay tại owner, trước cleanup, rồi đưa reason hoặc đường dẫn bằng chứng vào mọi lỗi liên quan. Giữ quyền session qua cả fetch cuối của child; FINISH chỉ được ghi sau khi tập active rỗng. Dùng cổng do browser bind thật và handshake websocket, thay cho reserve-then-close. Hồi quy trên máy thiếu browser phải kiểm override đã được dùng trước khi kết luận base red, để lỗi setup không giả làm bằng chứng chức năng.

STATUS: NO-GO: thiếu bằng chứng hai REQUIRES_LOG và chưa đáp ứng A5 vì selector yêu cầu FULL trái lệnh cấm full suite
