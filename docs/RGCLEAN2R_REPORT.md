# RGCLEAN2R — admission bị chặn bởi pin SENS1 và reference ngoài phạm vi

RGCLEAN2R_DECIDED: NO_CANDIDATE
MERGE_ADVICE: HOLD

BASE: `cbc1638c15e208fda274da322eeb6997a3df2187` (một snapshot nguồn). Chưa tạo FINAL hoặc RELEASE; chưa lật cờ. Commit checkpoint trống: `77ff1af485fccfa1f8efe9a07cdb81e479b1f233`; tree `edf3fc296875dcc257489c845392a9842a7cc36b` bằng hệt tree BASE. Checkpoint này không có diff tệp hoặc source candidate. Lượt sửa nghiệm thu sau đó chỉ thêm `docs/RGCLEAN2R_REPORT.md`, theo yêu cầu mới của người dùng để lệnh nghiệm thu mặc định tìm thấy báo cáo; bản ngoài repo tại `/work/evidence/RGCLEAN2R_REPORT.md` được giữ đồng bộ. Đây là kết quả admission, không phải một candidate đã sửa 39 lỗi.

## Hai điểm chặn admission đã chứng minh

Task 0 yêu cầu census pin trước khi sửa và ghi “Outside scope blocks GO”; phạm vi ghi “ALL else read-only … baselines” và “no incidental writes”. Hai sửa nguồn bắt buộc làm đổi pin **đang đúng trên BASE** trong `tests/fixtures/SENS1_preservation.json`, ngoài WRITE_SET:

| Nguồn bắt buộc sửa | Pin chỉ đọc | SHA-256 BASE trùng pin |
|---|---|---|
| `js/jobs4/port/pilot.js:215` | fixture dòng 19 | `716fadd7785f051c43ffca907947e2b4bb45b5b3fce873ebfa029834eb816a26` |
| `js/jobs4/port/pilot_props.js:223` | fixture dòng 20 | `43ef6e81224dbd8676eab4a09ea3490313dccea7a0584ba96d6048bdb7d2fb8f` |

`tests/sensitive_sites.test.mjs:177` kiểm hash toàn bộ từng nguồn với fixture. Chạy nguyên tệp trên BASE: **9 pass / 0 fail / 0 skip**, exit 0 cả plain và preload (`sens1_base.tap`, `sens1_base_preload.tap`). E-only `pin_admission.test.mjs` trích nguyên callback assertion bằng AST, không sửa oracle. BASE đầy đủ đạt; thay riêng một biểu thức chữ theo hướng UiText trong bộ nhớ ở mỗi nguồn đều gây `ERR_ASSERTION`, operator `strictEqual`, tên nguồn và expected/actual SHA đúng. Ba control đạt 3/3, exit 0; raw diagnostic/stack ở `pin_admission.json`. Các thay đổi trong bộ nhớ là negative control cho pin, không phải mã candidate hoàn chỉnh hay chứng cứ parity canvas.

Cả hai plan thực trên snapshot hiện tại còn có một refusal **ngoài 43 hàng của attachment**:

```text
js/gfx/caps.js → ../../docs/gfx/sampler_budget.json (docs/gfx/sampler_budget.json) không có trong bản dựng
```

Import JSON này ở `js/gfx/caps.js:3`; nguồn caps, JSON và manifest đều chỉ đọc. Mỗi plan có 44 lỗi: 43 source-context khớp nguyên multiset attachment cộng lỗi reference trên. Vì vậy, ngay cả giả sử sửa được đủ 39 nguồn, plan vẫn còn 5 diagnostic thay vì đúng 4. Không lọc lỗi reference hoặc nới oracle. Đây là blocker thứ hai, độc lập với hai pin SENS1.

Đây không phải lỗi BASE có thể miễn theo tên tệp. Không có cách thực hiện sửa nguồn bắt buộc mà giữ nguyên SHA-256 toàn tệp; sửa fixture hoặc oracle để chấp nhận cần phạm vi của owner. Không nới hoặc giả lập bất kỳ checker, baseline hay hash nào. Do admission FAIL, không đi vào phase viết nguồn/cờ/test.

## Đầu vào và bảo vệ

- 14/14 source REQUIRES đạt (`contracts.json`). `NOIBO_MERGED NQNAME de5a85eb2 14:28` có trong attachment `ownership.json` tại `/previousOverlap/resolution`; lưu nguyên giá trị và provenance ở `requires_log*`. Đây là chứng cứ attachment, không phải tự tạo merge log hay truy vấn lịch sử Git.
- Hash/size của toàn bộ 21 file liệt kê trong `inputs.json` được kiểm (`input_verification.json`). SHA256SUMS assets/audio đều đạt (`assets_checksums.log`, `audio_checksums.log`).
- Asset pin `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`: 2.798 entry, mọi size khớp, 2.577 object tồn tại, missing 0. `snapshot.json`/`verification.json` khớp input và nguồn. `asset_entries.json`, `asset_verification.json`, `asset_closure_verification.json`, `asset_objects.txt` giữ số đo.
- Audio manifest pin `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`: đủ cả 2.483 object trong `aud_closure.txt`, missing 0 (`audio_verification.json`, `audio_objects.txt`). Dùng đúng hai alternate object directory, không chép pack, không fetch.
- Census đầy đủ 77 source record residency: 76 nguồn local khớp hash; `XB1/types_core.json.gz` là input ngoài repo, không có local, được đánh dấu external chứ không coi đã xác minh byte (`residency_source_census.json`). Không có stale local source SHA; không dựa vào lỗi mapdata lịch sử để miễn pin khác. Facade/residency, GSAMP kits/RING/AO và tất cả 10.500 tệp đã tồn tại ngoài WRITE_SET giữ nguyên hash. Tệp báo cáo mới được phép thêm riêng theo yêu cầu sửa nghiệm thu, không thay đổi tệp bảo vệ hiện hữu.
- Census SHA-256 của 18 nguồn sửa: 9 occurrence ở docs/metadata/fixture, liệt kê nguyên ở `source_pin_census.json`; hai pin SENS1 được chứng minh là live blocker. Census đường dẫn 592 dòng ở `source_path_census.txt`. Metadata/historical khác không tự được coi là lỗi runtime hoặc miễn trừ.
- Recheck 17 job trong snapshot ownership: không có explicit-path overlap với WRITE_SET hiện hành; overlap NQNAME trước đó được resolution nêu trên. Không có live queue trên máy để kiểm sau thời điểm attachment; không suy diễn scope của job kế thừa rỗng.
- Đã đọc primer trước, CLAUDE, KNOWLEDGE release/text và CIFIX76/78/82, TEXT_RULE, input RGBUILD/report/review, các report RG1/RG4a/b/d/e/TXP2b/c và RG4b-FOLLOWUP. School/uppercase trước đây được hoàn nguyên; chưa áp lại hoặc tuyên bố re-proof.
- Node v24.21.0; esbuild 0.28.2; Chromium 156.0.8078.73; playwright-core có sẵn. Server dependencies được image cấp sẵn; không cài, sửa hoặc vendor dependency. Không chạy GPU/perf, network, subagent, push/deploy.

## Kế hoạch, nguồn và cờ

A1 đã clone nguyên gate attachment sang `rgclean2r_gate.test.mjs`, chỉ thay oracle plan bằng so sánh deepEqual multiset bốn diagnostic facade bắt buộc, giữ nguyên flag assertions. BASE run hoàn tất exit 1: **1 pass (flags) / 2 fail (hai plan) / 0 skip**. `phocang`: 44 errors / 4.403 planned files / 169.830 ms; `haiphong3d`: 44 errors / 4.403 files / 161.656 ms. Đủ 43 source-context khớp chính xác cả duplicate với attachment và thêm một lỗi reference ngoài phạm vi; không phải import crash hay asset object thiếu. Điều kiện formal “BASE RED by source assertions, not import/assets” không được coi là đạt vì còn refusal reference bổ sung. Raw array giữ trùng lặp ở `base/plan_*.json`; `base_plan_comparison.json` giữ delta đầy đủ, không filtering.

`census.mjs` dùng provider tương đương build trên 1.050 module được chọn, public-place sources và sign baseline hiện hành; 19 source file (18 được giao + facade) cho đúng 43 unknown/43 source-context. `sites_verified.json` ghép đủ 43 occurrence với biểu thức, sink và reason, giữ duplicate; không thiếu hoặc đổi diagnostic so với A/sites.json.

**0/39 hàng được sửa; 39 hàng vẫn tồn tại.** Bốn facade RG1 vẫn deferred cho RGCLEAN2b sau GSAMP. Không gọi việc xác minh admission là hoàn thành sửa nguồn.

| Owner | Hàng không-facade cần sửa | Đã sửa |
|---|---:|---:|
| RG4a | 6 | 0 |
| RG4b | 14 | 0 |
| RG4d | 15 | 0 |
| RG4e | 4 | 0 |

Quyết định cờ được đọc đúng ưu tiên: `A/owner/SPEC_RGCLEAN.md:13` yêu cầu NQ/SCHOOLS/v2 ON, sync OFF ở release rehearsal; `V2DEFRF.md:12` và `CUT_REL1711.md:77` giữ noibo defaults OFF và chỉ cho phép patch cut. Hiện NQ/SCHOOLS/v2/sync đều false, đúng contract. Năm FLAG-PIN test không sửa, không dùng test-only env switch. Không tạo detached FLIP hoặc flag export.

## Selection và các gate chưa chạy

Lệnh planning: `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base BASE --files-from E/intended_write_set.txt --json --no-cache`. Kết quả: **full=false, selected=732/1806, server=246**, gồm `tests/sensitive_sites.test.mjs`. Đây là reselect cho WRITE_SET dự kiến, không thay cho A4 trên FLIP và không phải regression đã chạy. Raw: `selection_admission.json`, summary/exit cạnh đó. Preview attachment 766/245 không được dùng làm số đo hiện tại.

Không có dòng `TEST_SELECT pass=…`: chưa chạy selection regression, vì không có candidate được admit. Không có failed-case replay của candidate; chỉ replay nguyên oracle BASE cùng hai mutation input để chứng minh blocker. Không chạy full suite.

A1 final/release, A2 candidate/release commit, A3 hai cây + RG/TXP/CIFIX, A4 execution/BASE replay, và A5 diag/brand/water không được tuyên bố đạt. Chúng chưa chạy vì admission FAIL; unrun forbids GO. Chỉ syntax/diff/scope/protected-hash được kiểm cho trạng thái không thay mã. Không có canvas parity hoặc browser/GPU certificate; TRJAM N/A (không sửa traffic, không claim perf).

## Bài học và việc cần owner tiếp quản

Dispatch sửa nguồn phải census cả pin whole-file trước khi admit, kể cả test không xuất hiện trong danh sách FLAG-PIN. Một sửa biểu diễn text giữ nguyên pixels vẫn đổi hash whole-file. Lượt tiếp theo cần owner xử lý import sampler-budget ngoài bản dựng và cho phép cập nhật đúng hai pin SENS1 sau khi có chứng cứ text/style/geometry/RNG parity; không bỏ assertion bảo vệ. Chưa khẳng định chỉ hai thay đổi pin đó đủ khép mọi gate còn lại.

Provides: none. Không sửa KNOWLEDGE; lessons nằm trong báo cáo. `self_review.md` liệt kê PASS/FAIL, lệnh, exit và evidence; `decision.json` giữ NO_CANDIDATE/HOLD. Không có thay đổi sản phẩm để gộp.

Lượt kiểm trước có `--spec /in/task.md --report ../evidence/RGCLEAN2R_REPORT.md` đạt exit 0, nhưng **không chứng minh lệnh mặc định đạt**. Hộp sau đó chạy nghiệm thu mặc định và trả `ACCEPT_FAIL report_missing: không có báo cáo: docs/RGCLEAN2R_REPORT.md` (`/work/evidence/accept/round1.txt`). Nguyên nhân: helper không nhận đường dẫn tuyệt đối trong văn bản task để tự tìm báo cáo ngoài repo. Log lỗi absolute `--report` ban đầu và lượt truyền đường dẫn tương đối vẫn được giữ nguyên ở `accept_check_absolute.*` và `accept_check.*`.

Sửa nghiệm thu: thêm tệp thường `docs/RGCLEAN2R_REPORT.md` chứa đầy đủ báo cáo trung thực này, đồng bộ bản ngoài repo; không sửa helper, spec, attachment, checker, manifest, pin hay mã sản phẩm. Ngoại lệ thêm đúng đường dẫn báo cáo được yêu cầu rõ trong lượt sửa nghiệm thu của người dùng. Không đổi trạng thái NO-GO để vượt cổng.

Sau commit thêm báo cáo `ff3b2f4`, đã chạy đúng lệnh mặc định `timeout -k 5s 300s node /work/attach/primer/accept_check.mjs --tag RGCLEAN2R`: **exit 0**, `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`, không có cảnh báo; helper tìm đúng `docs/RGCLEAN2R_REPORT.md` và ghi `uncommitted=0`. Bằng chứng nguyên văn ở `rgclean2r/accept_default.log` và `.exit`. Sau khi commit cập nhật kết quả này, chạy lại cùng lệnh để xác nhận trạng thái cuối; log ở `rgclean2r/accept_default_final.*`. Kết quả nghiệm thu báo cáo không chứng nhận các gate sản phẩm A1–A5 còn UNRUN.

STATUS: NO-GO: admission bị chặn bởi pin SENS1 và reference sampler-budget ngoài WRITE_SET; NO_CANDIDATE
