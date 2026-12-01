# XB5bSLFU — hoàn tất checkpoint street planner

Đủ năm profile async resolve dưới giới hạn mặc định 300 ms, khớp byte/SHA base và sync. Timing bắt buộc exit 0, đủ pass 1–8, max 46.039065 ms. Lượt selector với ngân sách mở rộng hoàn tất 190 file và tái hiện mọi tên lỗi trên base. Tuy nhiên, hậu kiểm mặc định của hộp bị `tests_timeout` sau 2069.876 giây, chưa có footer; kết luận hiện tại là PARTIAL. GO ở lần bàn giao trước đã đánh đồng lượt mở rộng với gate mặc định và được rút lại.

Đối chứng là snapshot nội dung `a5b12845609fb8d694870410b93e4b98caca4928` (noibo sau XB5bSL). Ba precondition theo nội dung đạt; đã đọc primer và `docs/XB5bSL_REPORT.md` trước sửa. Không dùng lịch sử/ancestry làm precondition. Bằng chứng tại `/work/evidence/xb5bslfu/`; các đường dẫn ngắn trong báo cáo tính từ thư mục đó. Runtime cuối ở commit `6944f0d`, tiếp sau `3519a8e`; toàn bộ hash runtime đóng băng trong `final-runtime.json`.

## Triển khai và hợp đồng

- Pass1/2: `legacyPolesSteps`/`legacyWiresSteps` trong context.js nhường giữa các pole/span/strand, điểm kiểm bodySafe/crossClear, facade queries và các scan phục hồi mass. Nguồn dispatch poles.js/wires.js giữ nguyên vì test provenance ghim toàn tệp và nhiệm vụ chỉ cho sửa pin context. Hai API placement cùng drain iterator mới; dispatch cũ vẫn là đối chứng độc lập.
- Stable bottom-up sort giữ comparator và thứ tự bằng nhau; phép tính seed/RNG, seq, callback short circuit và lần bodySafe lặp giữ nguyên. Fixture pole588call và wire2243call so cả băng callback lẫn byte state với snapshot trước sửa; XB5b8 còn so trực tiếp plan với dispatch archive cho cả năm profile.
- `prepareStreetInputSteps` nhường trong copy/sort/freeze, lập index, road/building/frontage/bay scans. `prepareParkedInputSteps` nhường trong density sampling và freeze; seatingPass.run/steps dùng chung producer reservation. Pass4–8 và finalizer tiếp tục dùng checkpoint của XB5bSL; lượt timing cuối kiểm cả slice cuối mỗi pass.
- Checkpoint giữ128thao tác/8ms và reset sau resume; nhánh chưa phải nhường dùng delegate immutable hoàn tất thay vì cấp phát generator mỗi phép kiểm. Thí nghiệm10triệu phép kiểm giữ78125yields, chỉ dùng giải thích thay đổi cấp phát; không phải số đo game/GPU.

`placeStreetAsync` nguyên byte snapshot (SHA hàm `c34dee0e374a29ff50abca466d19d7610f215abacfc6f06583f065a87e159c87`). Giữ `maxSliceMs??300`, pause-before-clock, onSlice đúng `{ms,done}`, text rejection và `steps.return()` khi lỗi/hủy. `sliceNow` tách khỏi `options.now`; không thêm env/cờ nới giới hạn. Một callback opaque301ms hoặc onPass301ms vẫn reject.

## Oracle toàn world

Base sync binding lấy từ báo cáo XB5bSL còn nguyên và khớp toàn bộ pin nhiệm vụ (`base-report-byte-pins.json`). Facts mới đo lại từ worldSource thật:2668sides/11998bays/9111frontages/44056buildings,1062poles/465lamps/150transformers/1333spans; các omission giữ nguyên. Mỗi process dùng một worldSource, chạy lần lượt T3,T2,T2M,T1,T0; oracle async không truyền maxSliceMs. Wall trong bảng đo placement, chưa gồm worldSource và JSON.stringify/gzip; busy async là tổng ms của steps.next(), chưa gồm pause/onSlice. Pass ms gồm thời gian nhường giữa các bước của pass, không phải một slice. `NODE_OPTIONS=--max-old-space-size=3072`; command/exit/wall chính xác ở `final-world-runs.json`.

```sh
node tools/gfx/street_oracle.mjs --mode async --profile T3,T2,T2M,T1,T0 --out /work/evidence/xb5bslfu/final-async
node tools/gfx/street_oracle.mjs --mode sync --profile T3,T2,T2M,T1,T0 --out /work/evidence/xb5bslfu/final-sync --gz
```

| Profile | Byte base=async | SHA-256 base=async | Async max ms | Sync |
|---|---:|---|---:|---|
| T3 | 115465003 | `22db884559a34611472fb2097ff3655e99413168225b1ba1a85b5dc5ee096820` | 127.290 | MATCH |
| T2 | 112617220 | `13500a51b0068713f21ad2b8d80b66623e044426380bac30ff3612b9773a81b0` | 93.250 | MATCH |
| T2M | 97376209 | `f998986e918e42556a907436f702c53f529bfa8f0f161dbc3c063abbf450df77` | 291.945 | MATCH |
| T1 | 86799087 | `706aa2b3e376e3a3f560480d0e17bf8ab666b2e1f7b06c730fe14cb5279ea3b2` | 64.489 | MATCH |
| T0 | 75286200 | `812c028821bdb44b528a8ea99a2f6927d0021034b03188de879c13ab5670e255` | 40.108 | MATCH |

| Profile | Async busy ms | Async wall ms | Slices | Sync wall ms |
|---|---:|---:|---:|---:|
| T3 | 336,254.178 | 392,464.582 | 4673715 | 280,668.628 |
| T2 | 385,283.048 | 450,978.003 | 5222558 | 336,833.203 |
| T2M | 442,348.622 | 521,436.366 | 5768999 | 463,555.455 |
| T1 | 436,853.219 | 506,078.146 | 6306929 | 464,944.051 |
| T0 | 448,514.675 | 519,498.158 | 6812020 | 497,996.997 |

Async cả năm đã exit0. T2M có đỉnh291.945228ms ở pass4, còn ít biên so với300ms; kết quả này không bảo đảm cho mọi tải hệ thống. Busy T3=336254.178ms <2×base420397.032ms (trần840794.064ms); đây là đối chiếu gate busy của XB5bSL, không phải benchmark GPU/native host.

`oracle-verification.json` kiểm mười metadata về byte/SHA/facts, passCounts sync==async và hash stream giải nén planT3; tệp plan đầy đủ ở `final-sync-T3.plan.json.gz`. Kết quả verifier hiện: PASS.

## Timing planner và IO

Pha prepare trong bảng gồm canonical preparation và các đoạn nối giữa pass chưa thuộc khoảng onPass; finalize là phần sau pass8. Bảng giữ mọi slice, không bỏ phần nối. Timing cũ gọi JSON.stringify/writeFileSync đồng bộ trong onPass, nên slice cuối pass4–8 chứa chi phí observer. Công cụ mới chỉ đánh dấu save trong onPass, serialize/write trong yieldTask trước clock admission, và đo từng save vào `timing.json.saves.json`; không trừ thời gian nào khỏi slice. Dùng setImmediate thay timer cho CLI Node. Infinity diagnostic collector có từ base vẫn giữ, cùng assertion cuối limitMs300 và exit khác0 nếu có bất kỳ slice vượt300ms. Gate production/default oracle giữ300ms.

```sh
NODE_OPTIONS=--max-old-space-size=3072 timeout --kill-after=10s 1200s node tools/gfx/street_timing.mjs /work/evidence/xb5bslfu/timing.json
```

Timing exit0, complete=True; passes1–8=True; toàn bộ slice được phân pha=True. Max=46.039ms, busy=291,079.404ms, count=4673448.

| Phase | XB5bSL diagnostic max ms (có IO) | Final max ms | Final p99 ms | Count | >300 |
|---|---:|---:|---:|---:|---:|
| prepare | 1.418 | 12.525 | 0.853 | 330 | 0 |
| pass1 | 43.234 | 11.542 | 2.629 | 286 | 0 |
| pass2 | 943.086 | 1.483 | 0.295 | 8590 | 0 |
| pass3 | 54.805 | 28.918 | 0.729 | 62120 | 0 |
| pass4 | 916.979 | 46.039 | 0.185 | 2106550 | 0 |
| pass5 | 966.623 | 14.157 | 0.312 | 168866 | 0 |
| pass6 | 796.127 | 16.167 | 0.460 | 37534 | 0 |
| pass7 | 1,054.729 | 41.471 | 0.246 | 1187971 | 0 |
| pass8 | 1,319.734 | 38.203 | 0.641 | 547812 | 0 |
| finalize | 47.177 | 26.351 | 0.204 | 553389 | 0 |

Đỉnh diagnostic cũ giữ để minh họa nhiễu observer; không phải phép đo paired cùng process và không quy toàn bộ chênh lệch cho planner. `timing.json.gz` giữ JSON nguyên byte; `timing-summary.json` ghi SHA/byte/count/p99, không bỏ mẫu.

| Save ngoài admission | ms |
|---|---:|
| worldSource | 0.310 |
| pass1 | 0.249 |
| pass2 | 2.414 |
| pass3 | 11.929 |
| pass4 | 540.311 |
| pass5 | 638.693 |
| pass6 | 606.935 |
| pass7 | 959.458 |
| pass8 | 1,095.453 |
| complete | 3,967.455 |

TổngIO=7,823.207ms; totalMs tool=345,615.638ms gồm worldSource và các save trước hoàn tất, chưa gồm save cuối. Wall subprocess ở timing-exit.json gồm cả save cuối. Chuẩn bị worldSource=6,497.263ms nằm ngoài admission như base.

## Red/green và pin nguồn

Bộ13ca cuối chạy trên runtime snapshot chưa sửa:8PASS/5FAIL/0skip/TODO, đúng năm thiếu sót: yield pass1/2, hủy giữa pass2, adapter raw, seating trực tiếp và IO timing. Candidate13/13PASS sau checkpoint cuối. Writer giả310ms làm timing base fail314.95ms, tool mới pass và ghi đủ10save; slow caller onPass301ms vẫn reject. Bằng chứng `tests/red-final.tap`, `tests/green-final13.tap`, `regression-summary.json`; overlay test/fixture trên worktree base đã gỡ sạch sau replay.

Nhóm bắt buộc slices+GBG1+XB5b8+XB5b2 đạt 67/67, 0 skip/TODO trong lượt focused ban đầu và một lần nữa trên nguồn cuối trong selector. `focused-final-source-from-selector.json` đối chiếu đủ 67 tên assertion PASS, không thiếu hoặc lỗi; runtime hash giữ nguyên. Bộ 13 ca slicing cũng có lượt green riêng sau thay đổi checkpoint. Lệnh focused dùng `node --import ./tests/net/register.mjs --test --test-concurrency=1 ...`; ghi rõ preload vì một invocation bare trên base đã lỗi thiếu three và không dùng làm bằng chứng assertion.

Task2 chỉ đổi pin context và hai dòng comment provenance thành `80c7c44f44763dd4dae1446b367012146b1275bf88033f3528581d0ffa9c9d71`. Base XB5b8 registered25/26, chỉ lỗi pin context cũ660263995b6f…; candidate26/26. Các byte pin pass1/2 và mọi assertion còn nguyên. “Budget CLI exits zero” đạt trên cả base/candidate trong hộp này, không nhận là lỗi kế thừa nếu không có bằng chứng.

## Task3 — ba timeout trước đây

Chạy từng file riêng bằng `timeout --kill-after=10s 1200s node --test --test-concurrency=1 <file>` trên base và candidate, không sửa test. Cả sáu invocation exit0; tổng45assertion mỗi phía,0skip/TODO. Thời gian candidate có lúc trùng oracle vòng đầu, không dùng so hiệu năng.

| File | Base | Candidate | Base s | Candidate s |
|---|---:|---:|---:|---:|
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 4/4 | 4/4 | 309.272 | 534.691 |
| tests/pages/rel2_release_blockers.test.mjs | 18/18 | 18/18 | 322.364 | 400.050 |
| tests/voice_qa/host.test.mjs | 23/23 | 23/23 | 225.993 | 346.853 |

Command/exit/TAP: `tests/base-singles.json`, `tests/candidate-singles.json`, `task3-tap-summary.json` và các TAP cạnh chúng.

## Selector và đối chứng lỗi

Lượt mở rộng trước hậu kiểm hộp: `node /work/attach/primer/test_select.mjs --base a5b12845609fb8d694870410b93e4b98caca4928 --run --concurrency 1 --test-timeout 1200000`;190/1356file, full=false. Chạy tuần tự để giữ một Chromium, timeout1200s để phân loại các fixture dài. Không chạy whole suite, không bỏ file được chọn. Kế hoạch nhóm ở `selected-command-plan.json`.

```text
TEST_SELECT pass=2862 fail=18 files=190 ms=3719220 skip=23
```

Trong lượt mở rộng này, selector chọn 190/1356 file, full=false; 9 file lỗi đều được checker replay trên snapshot base. Không có file lỗi mới hoặc chưa phân loại trong lượt đã hoàn tất. Tất cả 18 tên assertion lỗi candidate đều xuất hiện trong log base, không dùng timeout thay cho bằng chứng cùng tên. Kết quả này không biến lượt hậu kiểm mặc định bị cắt thành một lượt hoàn tất.

| File lỗi candidate | Replay base | Số tên lỗi base |
|---|---|---:|
| tests/e10_hermetic_census.test.mjs | exit 1 | 1 |
| tests/gfx_xb2a_provides.test.mjs | exit 1 | 1 |
| tests/gfx_xb5b5_contract.test.mjs | exit 1 | 1 |
| tests/i18n/nx131_js_scan.test.mjs | exit 1 | 1 |
| tests/j12b_spots.test.mjs | exit 1 | 1 |
| tests/nx20_hermetic_inputs.test.mjs | exit 1 | 1 |
| tests/v2/fixtures/nxjc/rendered.test.mjs | exit 1 | 2 |
| tests/v2/nx34b_vehicle_templates.test.mjs | exit 1 | 2 |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | exit 1 | 8 |

`selected-summary.json` giữ footer, tập tên lỗi candidate/base và kết quả phân loại; `base-selected.json` cùng `base-selected/*.log` giữ lệnh, timeout, mã thoát và diagnostic từng file. `test-select.log` là log candidate nguyên vẹn. Các skip của test được chọn được giữ nguyên trong footer; test mới và nhóm bắt buộc không skip/TODO.

World-cache reload đạt trong lượt này (715292 ms); không kế thừa nhãn lỗi từ báo cáo XB5bSL. NX21 cũng hoàn tất thay vì timeout. Budget CLI đạt cả hai phía. NXJc/NXJcc và các lỗi provenance/fixture ngoài phạm vi chỉ được gọi là kế thừa sau replay base cùng tên.

## Lượt trượt giữ nguyên và giới hạn

Vòng triển khai trước commit checkpoint cuối (có thêm kiểm thửCPU đồng thời):T3/T2/T0 khớp byte, max103.230/164.128/246.007ms; T2M reject341.102ms ở pass7 và T1 reject309.321ms ở pass3. Hai profile ấy không tạo plan. Logs/metadata giữ ở `initial-default/`, `initial-default-summary.json` và `initial-four-exit.json`; không xóa hoặc nhận là byte match. Sau thay đổi cấp phát thực sự, vòng async5 cuối đo lại tuần tự đạt cả năm; không nới gate hoặc retry mù đến khi xanh.

Không quy hai reject cũ cho GC: chưa có interval ghép với slice đó. GC observer vòng cuối bao trùm cả worldSource/serialize ngoài admission; số max của observer không chứng minh slice tương ứng. Không suy FPS/drawcall, GPU readiness, GateB, ảnh/render parity hay kết quả host từ số đo CPU này. Không bật street, không sửa renderer/budget/flag/index/world/assets.

## Phạm vi và bàn giao

`scope-audit-final.json`: 15 đường dẫn trong allowlist; KNOWLEDGE chỉ append một section, fixture 5996 byte; test cũ chỉ thay pin/comment được phép. `unchanged-boundaries.json` chứng minh nguồn dispatch và denied boundaries/ba testTask3 giữ byte base. `changed-source-brands.json`:12tệpJS/MJS đổi,0hit; whitespace/diff/scope được kiểm. Không cài dependencies, không vendor, không push/deploy; evidence nằm ngoài repo.

Checker mở rộng `accept-full.json`/`accept-full-exit.json` dùng `--tests-timeout-sec 8400` và wrapper ngoài repo `serial-test-select.mjs`: chuyển nguyên tới primer/test_select, thêm concurrency 1/test-timeout 1200000 và lưu raw log; không đổi lựa chọn hay assertion. Base rerun cũng gọi runner gốc, giữ log từng file. Lượt selector queued riêng đã được dừng trước khi chạy để tránh lặp 190 file. Checker mở rộng exit 0 sau 4222.859 giây, chỉ cảnh báo `tests_preexisting` cho 9 file cũng lỗi trên base. Checker `--no-tests` sau commit trước đó chỉ kiểm lại trạng thái tài liệu; cả hai lượt này đều không chứng minh gate mặc định đạt.

## Hậu kiểm hộp round1 và điều chỉnh kết luận

Hộp chạy nghiệm thu mặc định sau lần bàn giao `8c14a33` và trả `ok=false`, duy nhất `tests_timeout`: cửa sổ selector được báo là 2070 giây, thực đo 2069.876 giây rồi SIGKILL. Selection vẫn 190/1356, full=false; log dừng ở nhóm v2 sau KF1b, chưa chạy hết Pages/other/server. Các trường pass/fail/files và phân loại base của lượt này đều null; không suy số tổng hợp từ log đuôi. Bản gốc ở `/work/evidence/accept/round1.{txt,json}`, bản sao và phân tích ở `accept-repair/`.

| Lượt | Selector giây | Kết quả |
|---|---:|---|
| Mở rộng, ngân sách checker 8400 giây | 3719.220 | Đủ footer 190 file, mọi tên lỗi có đối chứng base |
| Hậu kiểm mặc định của hộp | 2069.876 | Timeout, không footer, không có kết quả tổng hợp |

Hai lượt giữ cùng runtime; `accept-repair/analysis.json` kiểm hash với `final-runtime.json`. Chưa có thay đổi hợp lệ đã được đo và xác nhận đưa đủ 190 file vào cửa sổ mặc định. Lượt mở rộng trước mất hơn 62 phút riêng selector; thời gian sửa còn lại khoảng 52 phút. Không có cơ sở để nhận một lần chạy lại cùng nguồn sẽ khép gate này. Vì vậy, theo yêu cầu sửa nghiệm thu, giữ bằng chứng các gate triển khai đã đạt và hạ kết luận thành PARTIAL do timeout mặc định chưa xử lý.

Lượt sửa chỉ chỉnh báo cáo và section XB5bSLFU đã append trong KNOWLEDGE; nguồn runtime, test, selector và cấu hình giới hạn giữ nguyên. Sau commit, chạy lại đúng `node /work/attach/primer/accept_check.mjs --tag XB5bSLFU`. Checker chỉ chạy selector khi báo cáo GO; với PARTIAL, kết quả kiểm trạng thái không phải bằng chứng selector mặc định đã hoàn tất. Log lần chạy lại được lưu dưới `accept-repair/`, không thay các log round1 và lượt mở rộng.

Lần chạy lại sau commit `854e797` exit 0, `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`, trường tests=null. `accept-repair/default-recheck1.{log,json}` giữ đúng lệnh và kết quả. Đây là checker chấp nhận báo cáo PARTIAL; lỗi timeout của gate GO mặc định vẫn chưa được khép.

STATUS: PARTIAL: box default acceptance times out after 2070s before the 190-file selector completes
