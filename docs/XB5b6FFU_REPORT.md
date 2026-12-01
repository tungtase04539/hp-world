# XB5b6FFU — tái đo CPU32 sau XB5b6F

Đã đo lại candidate bằng đúng runner đính kèm. Cả năm pose CPU đạt alias ≤0,5 cùng coverage ≥1; PC extra đạt coverage. Phạm vi chỉ `tests/fixtures/gfx_xb5b9/metric.json.gz`, báo cáo này và một dòng append KNOWLEDGE.md. Không sửa runtime, assertions, threshold, denominator legacy hoặc wire stream.

Đã đọc primer trước mọi khảo sát, sau đó CLAUDE.md, phần KNOWLEDGE liên quan, ghi chú attachment và `docs/XB5b9FUFU_REPORT.md`. Snapshot bắt đầu `33a584e`; tiền điều kiện xác minh bằng nội dung, không suy từ ancestry:

| Nguồn | SHA256 |
| --- | --- |
| `js/gfx/street/meshes.js` | `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d` |
| `js/gfx/street/cull.js` | `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388` |
| Runner đính kèm `run_wire_metric.mjs` | `ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8` |

Nền: hai contract chạy với loader nguyên bản đạt 27 pass / 1 fail / 0 skip / 0 TODO; XB5b9 7/8, XB5b6 20/20. Lỗi duy nhất là source pin meshes cũ `abca9fb7…` trong metric, đúng assertion dòng 308. Bản metric trước sửa và log nền đã lưu tại `/work/evidence/xb5b6ffu/inputs/metric-before.json.gz`, `baseline/named.tap`.

Runner được gọi trực tiếp từ attachment read-only, không sửa byte. Do đường dẫn evidence được hardcode, camera và props legacy được chép nguyên byte vào `/work/evidence/xb5b9fufu/`; camera SHA `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`, props legacy SHA `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`. `measureWireAlias` nguyên SHA `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`. Snapshot nguồn hiện tại chỉ chứa meshes/cull/wires/material byte-identical để runner phục vụ qua `--source-dir`; không overlay mã cũ.

Phép đo dùng đúng protocol XB5b9FUFU: Chromium 156.0.8078.73 SwiftShader, một browser với các context nối tiếp, quality lite, DPR1, random seed cố định, 32 fixed-state spatial samples, pan danh nghĩa 10 giây, mask union with/without >2/255, không MSAA/post. Năm pose chính 640×360 là T3 C2/tangle_1/tangle_2/tangle_3 và T1 C2. Giữ context extra PC T3 C2 1280×720 mà contract hiện có bắt buộc. Runner giữ nguyên asset mapping full→lite và N1 fallback. Chưa đo GPU thật; không dùng thời gian software để kết luận perf.

Raw summaries legacy/dispatch của XB5b9FUFU được đối chiếu chính xác với từng denominator/baseline và camera hash của metric trước sửa. Giữ nguyên các số lịch sử này; chỉ candidate là đo mới. Runner tự ghi SHA wires/material/meshes; provenance bổ sung cull hiện tại từ cùng snapshot được phục vụ. Script tái sinh evidence-local kiểm đủ raw rows/context hợp lệ, 32 mẫu, camera trước/sau, camera legacy và SHA nguồn rồi lấy nguyên candidate raw, không chọn hoặc sửa số.

Smoke chuẩn `/opt/box/game-shot.mjs --name xb5b6ffu-start --path '/index.html?quality=lite' --time 21 --shots 1 --w 640 --h 360 --settle-s 20 --hud off --gender male --root /work/repo` đạt: vào game, ảnh không trống, 0 pageerror/console error/request JS–GLB lỗi/asset lỗi. Đã xem `01.png`; evidence `/work/evidence/shots/xb5b6ffu-start/`.

Lệnh đo đầy đủ (runner nguyên byte; nguồn snapshot khớp runtime trước/sau):

```sh
node /work/attach/XB5b6FFU-in/xb5b9fufu/run_wire_metric.mjs --arm candidate --name current --source-dir /work/evidence/xb5b6ffu/sources/current --settings '[{"tier":3,"width":640,"height":360,"views":["c2_walk","tangle_1","tangle_2","tangle_3"]},{"tier":1,"width":640,"height":360,"views":["c2_walk"]},{"tier":3,"width":1280,"height":720,"views":["c2_walk"]}]'
node /work/evidence/xb5b6ffu/regenerate_metric.mjs
```

| Profile / pose | Legacy alias / coverage (giữ nguyên) | Candidate mới alias / coverage | Alias ratio | Coverage ratio | Gate |
| --- | ---: | ---: | ---: | ---: | --- |
| T3 c2_walk | 225.724713542 / 22,749 | 89.694845733 / 33,620 | 0.397363870 | 1.477867159 | PASS |
| T3 tangle_1 | 275.515599361 / 36,775 | 14.929033120 / 37,205 | 0.054185800 | 1.011692726 | PASS |
| T3 tangle_2 | 150.489453637 / 26,905 | 25.225529411 / 40,143 | 0.167623237 | 1.492027504 | PASS |
| T3 tangle_3 | 286.712533833 / 44,057 | 43.217673874 / 58,133 | 0.150735210 | 1.319495199 | PASS |
| T1 c2_walk | 220.215194185 / 20,387 | 38.508347022 / 24,552 | 0.174866894 | 1.204296856 | PASS |
| T3 c2_walk PC1280 | 651.213138632 / 83,523 | 292.589771855 / 117,753 | 0.449299553 | 1.409827233 | PASS coverage |

PC chỉ áp ngưỡng coverage theo assertion hiện có; alias thô vẫn báo đầy đủ. C2 hai tier cũng đạt điều kiện không tệ hơn baseline XB5b9FUFU +0,1. Mọi candidate/legacy camera matrices trước/sau và hash khớp tuyệt đối; ba context valid, 0 pageerror/console error/request/asset lỗi. Raw numerator, variance, coverage, camera và source hashes đều lưu ở summary; không suy số mới từ số lịch sử.

Fixture gzip SHA cũ `34c55981b1af70124e2338beb693b1959e877ce6f1d4cc1eeb2fd92b0d0da807` → mới `575930e6872109f71ec3cce79b85c75cbde81ea651077e3f9474aab19d98fac5`. `runnerHashes`, `cameraHash`, `legacyPropsHash`, baseline, denominator legacy, assertion và threshold giữ nguyên. Candidate source hashes bổ sung cull SHA hiện tại; sourceHashes.baseline vẫn mô tả snapshot FU lịch sử. Protocol ghi rõ candidate đo mới và baseline/legacy lịch sử, tránh nhận re-pin là phép đo.

Raw summary mới SHA `08654b2e3c2c3ec5ff006e85709bd28b08f62556988d9177560b594202fd0068`. Candidate có chênh lệch nhỏ so số XB5b9FUFU lịch sử (tangle_3 alias ratio 0,130125→0,150735); báo nguyên số mới, không chọn lại mẫu hoặc quy riêng khác biệt cho geometry. Tangle_1 vẫn là biên coverage thấp nhất: dư 430 pixel, 1,169%.

Luồng dây: `wires.js` nguyên SHA `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453`; browser current T3/T1/PC deep-equal toàn bộ wires/items/colliders với attached candidate. Replay `trimWires` hiện tại trên full-state đính kèm khớp chính xác cả năm hash canonical lịch sử; không thay file pin hay world/inventory.

| Profile | Dây | SHA256 canonical giữ nguyên |
| --- | ---: | --- |
| T3 | 31,987 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` |
| T2 | 29,735 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` |
| T2M | 23,601 | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` |
| T1 | 17,207 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` |
| T0 | 13,912 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` |

Hash browser và hash canonical được kiểm riêng theo cùng representation; không gộp hai dạng để che sai khác số resample kế thừa. `unchanged-streams.json` lưu raw browser hashes cùng kết quả replay.

Named contracts sau sinh fixture: **XB5b9 8/8, XB5b6 20/20**, tổng 28 pass / 0 fail / 0 skip / 0 TODO. Lệnh `node --import ./tests/net/register.mjs --test --test-reporter=tap tests/gfx_xb5b9_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs`; log `final-named.log`. Hai test files nguyên SHA XB5b9 `b7f7ba2dde03fededba4963a4e51a70f013e75101ad7ac022f27a53fcc0d7868`, XB5b6 `935a4bd3e09a2f28af6786ad1826410c6af30d67a820f8e99eac19a361b2f180`.

Selector chạy `node /work/attach/primer/test_select.mjs --base 33a584e --run`, chọn 24/1226 tệp, full=false, exit1: **`TEST_SELECT pass=214 fail=1 files=24 ms=275018 skip=14`** (`test-select.log`). Lỗi duy nhất `tests/e10_hermetic_census.test.mjs`, test “E10 every pinned Git, host or box input declares its environment contract”, có đúng 11 diagnostics như lần chạy nền trước mọi sửa đổi: 2 pass / 1 fail / 0 skip (`baseline/e10.tap`, `e10-comparison.json`). Toàn bộ 1.045 module test cung cấp dữ liệu cho census nguyên byte. Không có tên/tệp fail mới. 14 skip là input môi trường thiếu trong test có sẵn (Git asset/audio storage, input pipeline và Python/Pillow); không thêm skip/TODO, không nhận những phần thiếu input là PASS. Không chạy full suite, không sửa lỗi E10 ngoài phạm vi.

Kiểm scope `final_scope_check.py` đạt: đúng ba đường dẫn được phép, KNOWLEDGE chỉ append một dòng; mọi runtime, runner tracked, hai test và năm fixture XB5b9 khác nguyên SHA. `git diff --check` đạt. Metric chỉ thay candidate raw/current source pins và mô tả provenance; script kiểm legacy/baseline, runner/camera/legacyProps và wire hashes giữ nguyên.

Bằng chứng `/work/evidence/xb5b6ffu/`: `initial-provenance.json`, `measurement-provenance.json`, `historical-input-validation.json`, `launch-command.txt`, `sources/current/`, `inputs/`, `cpu32.log`, `fixture-regeneration.json`, `regenerate_metric.mjs`, `check_streams.mjs`, `unchanged-streams.json`, `final-scope-check.json`, `e10-comparison.json`, logs nền/cuối/selector. `/work/evidence/xb5b9fufu/current/` giữ summary raw, plan gzip và PNG do runner nguyên bản sinh; runner/camera/legacy props byte inputs cũng được giữ. Ảnh smoke, năm ảnh 640×360 và ảnh PC1280×720 đã xem, SHA/dimensions trong `image-review.json`; đây là kiểm chức năng, không phải review mỹ thuật/GPU.

Không install, push, sửa assets/dependency/runtime hoặc tạo tác tử con. Decal xd3_d_*, diag/brand inherited baselines và GPU thật nằm ngoài phạm vi; giữ các hạn chế mỹ thuật/GPU đã ghi ở XB5b9FUFU, không biến CPU contract thành approval cho các mục đó.

Sau commit chạy `node /work/attach/primer/accept_check.mjs --tag XB5b6FFU --out /work/evidence/xb5b6ffu/accept_check.json` (spec `/in/task.md`, report mặc định này, base root snapshot). Log/result checker giữ trong evidence; E10 là lỗi kế thừa, không phải lý do nới acceptance CPU.

STATUS: GO
