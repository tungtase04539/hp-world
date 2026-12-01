# NX315c — disposer cũ của bus V2 không tháo listener thế hệ sau

Ngày 2026-11-17. Bản sửa và test mục tiêu đã hoàn tất; trạng thái nghiệm thu cuối ghi ở dòng cuối báo cáo.

## Phiên bản và phạm vi

- BASE dispatch: `6bf4251bd95a1d1cbe8337a468b8a9e46d8326b0`.
- Commit mã/test cuối: `5c757b44c6e1e2ecea5bd662c63538773b882f6b` trên nhánh riêng `nx315c-bus-disposer`.
- Thời điểm bắt đầu: 08:10:39 UTC; dừng thêm tính năng trước T+100; hạn bàn giao T+130.
- Bằng chứng: `/work/evidence/NX315c/`. Commit mã/test cuối là hash đo ở trên; hash bàn giao gồm commit báo cáo được ghi riêng trong `FINAL_HEAD` sau commit để tránh tự tham chiếu. Bản báo cáo trong evidence giống từng byte với tệp này.
- Chỉ sửa `server/src/game/v2/bus.js`, thêm `server/test/nx315c_bus_disposer.test.js` và báo cáo này. Không merge, push, deploy hay release; giữ HOLD_MERGE tới REL2_CUT theo điều phối.

Đã đọc primer trước mọi thao tác khác, rồi CLAUDE.md, các đoạn G0a/G0b/G0c liên quan trong KNOWLEDGE.md và hợp đồng Hooks. Clone là snapshot một commit, không có manifest open-job hay `final_gate.log` đính kèm. Kiểm sở hữu theo WRITE_SET/Deny của task và cây sạch lúc dispatch; không đụng checkout tích hợp. Sáu REQUIRES và ba PROVIDES khớp source thực tế. Hai REQUIRES_LOG được đối chiếu với đúng trích dẫn dispatch do người giao cung cấp: G0a2 `27b3fe67` và G0bFFUFUFUFU `d5934294`; không nhận là đã đọc raw log host.

Môi trường: Node `v24.21.0`, npm `11.19.0`, PGlite `0.5.10`, pg `8.23.1`, ws `8.22.0`. Dùng dependency server có sẵn; không cài gói. Bản BASE replay được clone cục bộ vào thư mục tạm riêng và dùng archive dependency được cấp `/in/deps-server.tar`, cùng các phiên bản trên. Không dùng tài khoản, dữ liệu người chơi, DB hay dịch vụ thật.

## Lỗi và sửa

Disposer cũ giữ Set đã tách khỏi Map. Sau khi Set đó rỗng và `on()` tạo Set mới cho cùng kind, lần gọi lại disposer cũ xóa luôn entry mới. Thêm hai điều kiện độc lập: mỗi disposer chỉ thực thi một lần; chỉ xóa entry nếu Map còn trỏ đúng Set của nó.

Không đổi phần còn lại của bus: Set vẫn gộp cùng function, emit chọn snapshot theo thứ tự chèn, clone payload cho từng subscriber, cô lập exception, giữ validator/size/API đóng băng và bind/release singleton. Registry, push, catalog, wire, protocol, route, opcode và các chính sách trò chơi giữ nguyên byte. V2 vẫn mặc định OFF.

## A1 và bao phủ G1–G3

Tệp test được viết trước khi sửa production và giữ nguyên SHA-256 `826883b2cfe7ce212f80e60a62be92b15609b95616987ffe935fc188109db8ad` giữa BASE-red và green.

Lệnh giống nhau cho cả hai lượt:

```sh
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx315c_bus_disposer.test.js
```

- BASE-red: exit 1; 7 pass/8 fail, 0 skip/TODO/cancelled. Assertion chính tại dòng 36: `used offA must retain the replacement generation`, actual 0, expected 1. Ca cùng Set actual 1, expected 2. Không phải lỗi import/setup/deadline. Log: `a1.base_red.log`, `a1.base_red.exit`, `a1.before.sha256`.
- Green: exit 0; 15/15, 0 skip/TODO/cancelled. Log: `a1.green.log`, `a1.green.exit`, `a1.after.sha256`.
- Negative control chỉ có identity: 13 pass/2 fail, exit 1; trượt ca cùng Set và mid-emit.
- Negative control chỉ có idempotence: 14 pass/1 fail, exit 1; trượt ca hai disposer của cùng function, trong đó disposer thứ hai chưa dùng giữ Set cũ. Log `mutant.identity_only.*`, `mutant.idempotence_only.*`. Dùng Node load hook trong tiến trình đối chứng; không sửa source production hay oracle.

| Gate | Test/assertion có tên trong tệp mới |
| --- | --- |
| G1 Set thay thế | `old off twice...`: size còn 1, B nhận đúng một lần; off lặp trước/sau thay thế. |
| G1 cùng Set | Giữ B trong Set, tháo/thêm lại A rồi gọi offA đã dùng: size 2, thứ tự B,A. |
| G2 Set dedup | Hai `on` cùng function: size/delivery bằng 1, không ref-count; hai disposer cũ không tháo Set mới. |
| G2 callback khác | Tháo A giữ B; off lặp không giảm size lần nữa. |
| G1 tái nhập | Callback mới gọi off cũ: lần emit sau vẫn tới callback mới. |
| G2 snapshot | A tháo/thêm B trong emit và thêm D: lượt đang chạy A,B,C; lượt sau A,C,B,D. |
| G2 payload/throw | Subscriber đầu mutate rồi throw; publisher và subscriber sau nhận dữ liệu nguyên vẹn, mỗi lần một bản clone riêng. |
| G2 validator thật | `structuredClone(BUS_EVENTS[kind].sample)`, valid control và từ chối amount âm, extra/missing key, null, unknown kind. validate=true chỉ dùng trong fixture ownership. |
| G2 public API | Factory/facade/disposer đóng băng; shape emit/on/size giữ nguyên; đăng ký sai trả disposer vô hại. |
| G3 vòng đời | 1.200 chu kỳ thay Set, đúng 1.200 delivery; size bằng 0 sau từng chu kỳ và khi kết thúc. |
| G3 push | Dùng createV2Push thật: stop/start, stop cũ lặp, đúng listener count và chỉ transport sau nhận. |
| G3 singleton | bind thật từ chối app đồng thời; release/off cũ lặp không tháo app sau; cuối cùng size 0 và emit false. |
| G3 registry | OFF không chạm app/bind; ON stop/đăng ký lại giữ app sau, không callback/push cũ; cleanup singleton trong finally kể cả assertion lỗi. Stub trong tiến trình, không tạo server/timer/port trong test mới. |


## A2 — regression chỉ đọc

Đã mở rộng/khử trùng đúng danh sách task: 40 tệp (34 server, 6 tests/v2), cộng test mới. Không thiếu tệp; giữ nguyên toàn bộ regression/fixture. Danh sách: `ro_tests.txt`, `ro_server.txt`, `ro_v2.txt`; lệnh đầy đủ theo từng đường dẫn cụ thể trong `a2.*.command`. Server cwd `/work/repo/server`, bỏ tiền tố server/; v2 cwd `/work/repo`, có `--import ./tests/net/register.mjs`. Mọi nhóm dùng `timeout -k 5s 1800s node ... --test --test-concurrency=1 --test-timeout=900000`, không chạy directory/toàn suite.

| Lượt | Exit | Số thô | Bằng chứng |
| --- | --- | --- | --- |
| a2.server | 124 | 437 tests, 430 pass, 3 fail, 4 cancelled, 0 skipped, 0 todo | `a2.server.log`, `a2.server.command`, `a2.server.exit` |
| a2.server_retry | 0 | 74 tests, 74 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `a2.server_retry.log`, `a2.server_retry.command`, `a2.server_retry.exit` |
| a2.pending | 0 | 22 tests, 22 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `a2.pending.log`, `a2.pending.command`, `a2.pending.exit` |
| a2.v2 | 0 | 45 tests, 45 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `a2.v2.log`, `a2.v2.command`, `a2.v2.exit` |
| a2.supplement | 0 | 18 tests, 18 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `a2.supplement.log`, `a2.supplement.command`, `a2.supplement.exit` |

Nhóm server ban đầu bị timeout sau sự cố RAM khi chạy nhiều nhóm đồng thời (cgroup ghi nhận 7 OOM kill). Đây là lỗi điều phối kiểm thử của lượt này; không dùng lượt đó làm một nhóm đạt. Chuyển sang tuần tự, chạy lại nguyên 4 tệp nx144_gift/nx145_world_buy_relationship/nx169_player_rep/v2_features (74/74), rồi nguyên 3 tệp v2_g0b_hooks/world_v2_buy/world_v2_scheduler chưa hoàn tất (22/22). Các tệp còn lại đã kết thúc trong log ban đầu; các assertion lỗi/cancel đều thuộc các tệp đã chạy lại. Không gộp các lượt trùng thành số case độc lập. `resources.failure_probe.log` giữ lỗi RAM, `offline_environment.json` chỉ ghi sự hiện diện biến môi trường, không ghi giá trị. Các lượt tuần tự không có OOM mới.

Replay BASE cho toàn bộ 7 tệp bị OOM/interrupt ban đầu chưa hoàn tất (`baseline_queue.exit=99`); các tệp đã chạy candidate xanh nhưng không nhận là đã replay BASE. Hạn chế này được đánh FAIL riêng trong self-review. Trạng thái đủ tệp A2: **PASS**. Hai consumer census ngoài danh sách task (`g15d_transit`, `g1_clock`) được bổ sung riêng: 18/18. `server_registry` và `g0c_bindings` trong nhóm v2 giữ nguyên oracle, cùng các kiểm tra stop/start mới bằng stub trong tiến trình.

## A3 — selector, coverage và phân loại

Preview `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache`: exit 0, non-FULL, ban đầu 429/2021. Sau khi thêm báo cáo, preview chọn 430 tệp; thêm đúng `tests/v2/nx48_asset_manifest.test.mjs`. Preview cho `--files server/test/nx315c_bus_disposer.test.js --json --no-cache`: exit 0, non-FULL, 89/2021. Bằng chứng JSON/reasons: `a3.preview.json`, `a3.report_preview.json`, `a3.new_preview.json`, `a3.selection.tsv`. Đã xem external I/O trước khi chạy tại `a3.runtime.io.txt`, `a3.new_io.txt`; fixture dùng DB tổng hợp, app trong tiến trình và loopback riêng, không bật test live PostgreSQL/dịch vụ thật. Không chạy FULL. Preview export sau báo cáo vẫn non-FULL, đúng 430 tệp và selection giống hệt (`a3.export_preview.json`, `a3.export_preview.verify.log`, exit 0).

Các lệnh CLI bắt buộc đã được thực hiện, giữ nguyên lỗi và timeout. Với tiến trình bị ngắt, count dưới đây là summary nhóm hoàn tất cuối cùng, không phải tổng của toàn tiến trình:

| Lệnh/lượt | Exit | Bằng chứng |
| --- | --- | --- |
| `a3.run.command` (lệnh đầy đủ) | 143 | `a3.run.log`, `a3.run.exit`; 228 tests, 227 pass, 0 fail, 0 cancelled, 1 skipped, 0 todo |
| `a3.new_run.command` (lệnh đầy đủ) | 143 | `a3.new_run.log`, `a3.new_run.exit`; 198 tests, 197 pass, 0 fail, 0 cancelled, 1 skipped, 0 todo |
| `a3.new_serial.command` (lệnh đầy đủ) | 124 | `a3.new_serial.log`, `a3.new_serial.exit`; 198 tests, 197 pass, 0 fail, 0 cancelled, 1 skipped, 0 todo |
| `a3.new_reviewed.command` (lệnh đầy đủ) | 143 | `a3.new_reviewed.log`, `a3.new_reviewed.exit`; 98 tests, 95 pass, 3 fail, 0 cancelled, 0 skipped, 0 todo |
| `a3.base_replay.v2.command` (lệnh đầy đủ) | 1 | `a3.base_replay.v2.log`, `a3.base_replay.v2.exit`; 33 tests, 25 pass, 7 fail, 1 cancelled, 0 skipped, 0 todo |
| `baseline.sevb_probe.command` (lệnh đầy đủ) | 1 | `baseline.sevb_probe.log`, `baseline.sevb_probe.exit`; 1 tests, 0 pass, 1 fail, 0 cancelled, 0 skipped, 0 todo |

`a3.run` hoàn tất nhóm root+net: 227 pass/0 fail/1 skip; `a3.new_reviewed` hoàn tất root+net lặp: 197 pass/0 fail/1 skip và v2: 95 pass/3 fail. CLI mới với timeout 600s dừng trong NX21 scanner. Hai lượt đầu bị dừng khi phục hồi OOM; lượt reviewed scanner bị dừng có ghi lý do để áp dụng ngoại lệ scanner của A3. Không coi các tiến trình bị ngắt hoặc nhóm chưa có summary là đạt. Skip root có tên `attached inputs and recorded CSV hash, when explicitly enabled` do thiếu R0_OV; skip v2 có tên `G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied)` do thiếu checkout G5G_BASE. Không tự tạo các đầu vào lịch sử và không nhận skip là pass.

Các lượt tiếp theo gọi chính hàm `runTests` của selector đính kèm, với danh sách tệp cụ thể đã preview, concurrency=1 và timeout=900000/test. `run_reviewed.mjs` xác nhận mỗi tệp thuộc selection non-FULL đã xem; timeout shell tối đa 1800s/nhóm, chặn theo thời hạn bàn giao. Không đổi selector, test, fixture hay oracle. Lệnh thực tế, danh sách và exit ở `a3.final.*.{command,files,exit}`.

Shard `a3.final.02` (21 tệp server) bị timeout ở mốc dừng kiểm thử T+120: exit 124, khi `talent_v2_flag` còn đang chạy; `final_serial` exit 99. Các shard 03–08 chưa khởi chạy, full-file SEVb replay trước shard 03 cũng chưa chạy. Các assertion xanh trong shard bị ngắt được giữ trong log nhưng không được tính là cả shard đã hoàn tất. Lệnh và lỗi: `a3.final.02.command/log/exit`, `final_serial.log/exit`.

Các footer **nguyên văn do selector thực sự in** (không dựng lại từ số dự kiến):

```text
TEST_SELECT pass=754 fail=5 files=45 ms=731292 skip=1
```

Coverage preview cuối: 430 tệp; 126 tệp có lượt hoàn tất (có thể gồm lỗi BASE-identical), 36 tệp còn lại dùng fallback scanner, **268 tệp chưa hoàn tất**. Danh sách chính xác, runtime witness, mode/lượt và evidence tại `coverage.final.json`, `coverage.missing.files`, `a3.final_plan.json`, `a3.graph_all_review.json`. Không gọi các consumer runtime chưa hoàn tất là đạt.

Các assertion đỏ hiện tại được so cùng tên, vị trí và phần lỗi với bản BASE cô lập, cùng dependency/fixture. `a3.base_replay.v2.command` ghi lệnh với preload giống candidate; `a3.base_replay.v2.log` có 7 assertion lỗi đã hoàn tất và một scanner NX21 bị ngắt. Không lấy scanner bị ngắt làm kết quả BASE. `failure_classification.json` giữ lỗi đầy đủ và SHA-256 sau khi chỉ chuẩn hóa đường dẫn clone/stack.

| Phân loại | Tệp / assertion | Bằng chứng BASE |
| --- | --- | --- |
| BASE-identical | `tests/v2/g3a_isolation.test.mjs`: G3a current port integration boundary: default graph, flag, inert imports and contracts | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g3c_isolation.test.mjs`: G3c current port integration boundary: default graph, flag, inert imports and contracts | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g4d_isolation.test.mjs`: G4D I1 incoming edges stay behind the verified off graph | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g4a_isolation.test.mjs`: G4a I1 incoming imports remain outside the actual offGraph | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g4b_isolation.test.mjs`: G4B I1 incoming edges stay behind the verified off graph | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g4c_isolation.test.mjs`: G4C I1 incoming edges stay behind the verified off graph | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/g4e_isolation.test.mjs`: G4E I1 incoming edges stay behind the verified off graph | `a3.base_replay.v2.log` |
| BASE-identical | `tests/v2/sevb_shelter.test.mjs`: SEVb changed JavaScript adds no translated literal, watch token or interval | `baseline.sevb_probe.log` |

SEVb trượt do thiếu object lịch sử `5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99`; cùng assertion được replay nguyên body bằng `--test-name-pattern` trên BASE, exit 1, lỗi giống nhau (`baseline.sevb_probe.command/log/exit`). Probe này không nhận là cả tệp SEVb đã replay; nguyên tệp được xếp chạy tuần tự trước shard 03. Không fetch/tái tạo lịch sử thiếu. Lỗi G3a/G3c có sẵn: `NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343`. G4a–e có sẵn: offGraph chứa module food, expected rỗng. Các lỗi môi trường ban đầu được giữ nguyên và tệp đã chạy lại xanh; không đổi oracle để che lỗi. Mọi lỗi chưa đối chiếu hoặc consumer bắt buộc chưa kết thúc đều ngăn GO.

Ngoại lệ A3 chỉ dành cho fanout quét source: `a3.exclusions.json` ghi từng tệp/edge/lý do/giới hạn; `a3.scanner_graph_review.json` chứng minh không có đường import/run tới bus production cho 35 tệp bổ sung, source giống BASE, không có symbol bus API trong test và syntax exit 0 tại `scanner_additional.proof.json`. NX21 có kiểm riêng helper/probe/bus edges không đổi và syntax tại `nx21.scanner_review.edges.txt`, `scanner_fallback.log`, `scanner_fallback.source_syntax.log`. Đây là bằng chứng scanner thay thế, không phải tuyên bố các suite đó đã chạy xanh. Các tệp và edge loại trừ chính xác:

- `tests/v2/nx21_port_isolation.test.mjs`: `dep: tests/v2/nx21_port_isolation.test.mjs -> tests/helpers/nx21_port_isolation.mjs ~> server/src/game/v2/bus.js`; `dep: tests/v2/nx21_port_isolation.test.mjs -> tests/helpers/nx21_port_isolation.mjs => server/test/nx315c_bus_disposer.test.js`
- `tests/ai/mig1_mac_port.test.mjs`: `dep: tests/ai/mig1_mac_port.test.mjs -> phaseD/daemonctl.mjs ~> phaseD/noibo_ci.mjs =>> server/src/game/v2/bus.js`
- `tests/doson/m1b_cells.test.mjs`: `dep: tests/doson/m1b_cells.test.mjs =>* server/src/game/v2/bus.js`
- `tests/nqo/nqoc_build.test.mjs`: `dep: tests/nqo/nqoc_build.test.mjs ~> tools/char/nqo/build.mjs -> tools/char/nqo/pipeline.mjs -> tools/char/nqo/dry.mjs ~> tools/check_assets.mjs =>>* server/src/game/v2/bus.js`
- `tests/nqo/nqocq2_quality.test.mjs`: `dep: tests/nqo/nqocq2_quality.test.mjs ~> tools/char/nqocq2/build.mjs ~> tools/check_assets.mjs =>>* server/src/game/v2/bus.js`
- `tests/nqo/nqocq3_quality.test.mjs`: `dep: tests/nqo/nqocq3_quality.test.mjs ~> tools/char/nqocq3/build.mjs -> tools/char/nqocq2/build.mjs ~> tools/check_assets.mjs =>>* server/src/game/v2/bus.js`
- `tests/pages/cifix102_school_metadata.test.mjs`: `dep: tests/pages/cifix102_school_metadata.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/cifix111_rgclean3c_integration.test.mjs`: `dep: tests/pages/cifix111_rgclean3c_integration.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/cifix112_registered_school_oracles.test.mjs`: `dep: tests/pages/cifix112_registered_school_oracles.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/cifix76_rg4a_oracles.test.mjs`: `dep: tests/pages/cifix76_rg4a_oracles.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/cifix78_rg4e_policy.test.mjs`: `dep: tests/pages/cifix78_rg4e_policy.test.mjs -> tests/pages/fixtures/rg4e/gate.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/cifix99_rgclean3g_oracle.test.mjs`: `dep: tests/pages/cifix99_rgclean3g_oracle.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rg3_gate_precision.test.mjs`: `dep: tests/pages/rg3_gate_precision.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rg4d_ui_text.test.mjs`: `dep: tests/pages/rg4d_ui_text.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rg4e_ui_text.test.mjs`: `dep: tests/pages/rg4e_ui_text.test.mjs -> tests/pages/fixtures/rg4e/gate.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3a_slice.test.mjs`: `dep: tests/pages/rgclean3a_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3b_slice.test.mjs`: `dep: tests/pages/rgclean3b_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3c_slice.test.mjs`: `dep: tests/pages/rgclean3c_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3e_slice.test.mjs`: `dep: tests/pages/rgclean3e_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3g_slice.test.mjs`: `dep: tests/pages/rgclean3g_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3h_slice.test.mjs`: `dep: tests/pages/rgclean3h_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3i_slice.test.mjs`: `dep: tests/pages/rgclean3i_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3k_slice.test.mjs`: `dep: tests/pages/rgclean3k_slice.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3l_slice.test.mjs`: `dep: tests/pages/rgclean3l_slice.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3m_slice.test.mjs`: `dep: tests/pages/rgclean3m_slice.test.mjs -> tests/pages/rgclean3_shared.mjs =>* server/src/game/v2/bus.js`
- `tests/pages/rgclean3n_slice.test.mjs`: `dep: tests/pages/rgclean3n_slice.test.mjs =>* server/src/game/v2/bus.js`
- `tests/qa/nx132_l10n_overflow.test.mjs`: `dep: tests/qa/nx132_l10n_overflow.test.mjs ~> tools/qa/mac/l10n_overflow.mjs =>> server/src/game/v2/bus.js`
- `tests/qa/nx137_pacing.test.mjs`: `dep: tests/qa/nx137_pacing.test.mjs -> tools/qa/mac/frame_pacing.mjs ~> tools/qa/mac/l10n_overflow.mjs =>> server/src/game/v2/bus.js`
- `tests/qa/nx153_telemetry.test.mjs`: `dep: tests/qa/nx153_telemetry.test.mjs ~> tools/qa/ci_test_telemetry.mjs -> phaseD/noibo_ci.mjs =>> server/src/game/v2/bus.js`
- `tests/qa/proc_tree.test.mjs`: `dep: tests/qa/proc_tree.test.mjs -> tools/qa/gfx/xb10_watchdog.mjs ~> tools/qa/gfx/xb10_probe.mjs -> tools/qa/gfx/xb10_base_tree.mjs =>>* server/src/game/v2/bus.js`
- `tests/tools/publish_bundle.test.mjs`: `dep: tests/tools/publish_bundle.test.mjs ~> tools/check_assets.mjs =>>* server/src/game/v2/bus.js`
- `tests/tools/script_hygiene.test.mjs`: `dep: tests/tools/script_hygiene.test.mjs =>* server/src/game/v2/bus.js`
- `tests/tools/tsport_test_select.test.mjs`: `dep: tests/tools/tsport_test_select.test.mjs ~> tests/pages/fixtures/rg4e/gate.mjs =>* server/src/game/v2/bus.js`
- `tests/tools/tsportfu_select_order.test.mjs`: `dep: tests/tools/tsportfu_select_order.test.mjs ~> tools/ci/test_select.mjs =>> server/src/game/v2/bus.js`
- `tests/voice_qa/host.test.mjs`: `dep: tests/voice_qa/host.test.mjs -> tests/voice_qa/fixtures/nx158/lifetime.mjs ~> tests/voice_qa/fixtures/nx158/worker.mjs -> tests/voice_qa/host.test.mjs -> tools/voice_qa/cli.mjs =>>* server/src/game/v2/bus.js`
- `tests/voice_qa/nx158_pid.test.mjs`: `dep: tests/voice_qa/nx158_pid.test.mjs -> tests/voice_qa/fixtures/nx158/lifetime.mjs ~> tests/voice_qa/fixtures/nx158/worker.mjs -> tests/voice_qa/host.test.mjs -> tools/voice_qa/cli.mjs =>>* server/src/game/v2/bus.js`

## A4 — contracts, census, brand và phạm vi

`contracts.log`/exit 0: 6 REQUIRES và 3 PROVIDES khớp đúng source/anchor; toàn bộ byte bus ngoài `on()` giữ nguyên. Registry, push, BUS_EVENTS, push_wire, protocol, CONTRACTS, KNOWLEDGE, CLAUDE và allowlist/baseline brand giống BASE. API vẫn frozen; singleton bind/release không bị sửa; không thêm async delivery, invalid-event telemetry hay bus policy. Không thêm event/key/route/opcode/census metadata/migration; không đổi default V2, renderer/world hoặc chính sách trò chơi.

Census scoped `git grep` tại dispatch và export trong `tests/`, `server/test/`, `tools/`: 223 → 272 hit, thêm 49 hit đều trong test mới; không mất hit. Từng hit mới được phân loại trong `census.added_hits.tsv`, gồm tên test/fixture hiện hữu và control unknown-event, không phải catalog key mới. 16 tệp tăng so với census task phân loại từng tệp tại `census.classification.tsv`: 14 regression, 1 fixture Markdown lịch sử, 1 CLI browser. Hai regression selector bỏ sót đã chạy bổ sung; các regression khác được giữ trong selection runtime bắt buộc, trạng thái thực tế xem coverage. `tools/qa/kf1b_shots.mjs` chỉ syntax vì cần browser/asset. Mọi fixture/regression chỉ đọc giống BASE (`census.verify.log`). Không sửa metadata hay lịch sử.

Syntax hai JS thay đổi: `timeout -k 5s 60s node --input-type=module --check < file`, exit 0 (`final.syntax.*`). Helper ESM trong evidence cũng kiểm cú pháp, exit 0 (`evidence_helpers.syntax.json`). `git diff --check "$BASE"`, contracts/Provides, brand `scanBrandText` + `validateAllowlist`, WRITE_SET và ownership được kiểm lại khi export. Brand cả 3 tệp: 0 finding, allowlist không đổi (`final.brand.log`); diff/stat/scope/status ở `final.diff_*`, `final.scope.log`, `ownership.export.json`. Không có manifest open-job host được đính kèm; kiểm ownership theo phạm vi đã giao, không nhận đã truy cập queue host.

## Rủi ro và phần chưa hoàn tất

Chưa đủ bằng chứng nghiệm thu A3: 268 consumer được chọn chưa hoàn tất, 0 assertion đỏ hoàn tất chưa phân loại BASE-identical. Log lỗi/timeout/interrupt được giữ nguyên. Bản sửa và 15 test mục tiêu đã xanh, A2 đủ tệp, nhưng kết quả đó không thay thế phần runtime còn thiếu của selector. Cần chạy tiếp đúng `coverage.missing.files` và replay mọi đỏ mới trên BASE trước khi xét GO. Không mở rộng sửa lỗi nền hoặc test thuộc owner khác.


## Ngoài WRITE_SET (cần thiết)

Không có. Script/log/negative-control nằm trong evidence ngoài repo. Clone BASE tạm riêng chỉ phục vụ replay, không phải checkout tích hợp; đã dọn cùng các tiến trình và temporary report của lượt (`final.cleanup.log`, exit 0). Không commit evidence, dependency, asset, symlink hay cấu hình dùng chung. Không push/merge/deploy/release.

## NX315c (2026-11-17)

Disposer cần kiểm cả vòng đời riêng và quyền sở hữu container. Chỉ so Map/Set identity vẫn xóa callback được thêm lại trong cùng Set; chỉ thêm idempotence vẫn để disposer trùng function chưa dùng xóa entry thế hệ mới. Giữ Set semantics, snapshot emit và clone/exception isolation; kiểm bằng ownership fixture cùng validator thật. Singleton/registry/push dùng stub trong tiến trình và cleanup finally. Trong hộp RAM giới hạn, chạy nhóm PGlite tuần tự ngay từ đầu; giữ mọi log OOM/deadline và kiểm coverage thực tế trước khi chốt.

## A5 và bàn giao

Báo cáo tiếng Việt trong repo và evidence giống nhau. Commit mã/test và commit báo cáo trên nhánh job riêng, thông điệp tiếng Việt, trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. `self_review.md` đối chiếu từng TASK/A1–A5, lệnh/exit/bằng chứng, mọi negative control và giới hạn. `accept_check.mjs --tag NX315c` chạy sau commit; kết quả lưu ngoài repo. Với báo cáo NO-GO, công cụ chỉ kiểm cấu trúc/trạng thái và không chạy nhánh nghiệm thu GO; không lấy exit 0 đó làm chứng nhận test xanh. Hash cuối và trạng thái sạch ghi trong `FINAL_HEAD`, `final.postcommit.*`; không chờ REL2_CUT hoặc thực hiện merge.

STATUS: NO-GO: Chưa hoàn tất A3 (268 consumer còn thiếu; 0 assertion chưa phân loại), replay các lượt gián đoạn ban đầu chưa đủ; chưa đủ bằng chứng GO.
