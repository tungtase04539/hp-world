# XB10b — chặn tại kiểm tra phụ thuộc (2026-11-08)

**PARTIAL / depsd STALL.** Bộ input và 43 REQUIRES đạt, nhưng bản dispatch chưa có toàn bộ street pass và chưa nối runtime kit vào game. Dừng trước khi làm source registry, regeneration và material binding theo stop rule của nhiệm vụ; không nhận làm phần còn thiếu của owner.

XB10_BASE: `9ea63833043836fc34bca3ef4b072878ef638dc0` (archive root, subject `base`). Không dùng SHA của primer hoặc một ref noibo giả làm baseline. Evidence của lượt này: `/work/evidence/xb10b/`. Đã đọc primer trước, CONTEXT/SOURCE_MAP, hợp đồng renderer/kits/materials/XB4/street/XB6/XB7/XB9 và các báo cáo bàn giao liên quan. Chỉ sửa tài liệu và nối một mục KNOWLEDGE; không sửa runtime, generator, source DESIGN, pin, camera hoặc budget.

## Chặn có reproducer và owner

| Chặn | Bằng chứng trên dispatch base | Owner cần khép |
| --- | --- | --- |
| Street thiếu pass 3–8 | Import thật `PASSES` từ `js/gfx/street/place.js` trả `1 poles, 2 wires`. Canonical `content/gfx/street_rules.json` khai báo thêm `3 facade, 4 kerb, 5 seating, 6 bikes, 7 clutter, 8 decals`. `placeStreet` chỉ chạy registry này. | XB5b; điều phối XB5F-FOLLOWUP |
| Runtime kit chưa được nối game | Test owner `XB2c integration Provides connect citygen and world` thực sự ném `AssertionError: citygen runtime import`, nhưng mang TODO. Source `main.js/world.js/citygen.js` không có lời gọi `prepareKits`/hook runtime kit. | XB2cFF-FOLLOWUP |

`docs/gfx/street_dressing.md:3,13–15` và `docs/gfx/XB5_HANDOFF.md:7` xác nhận phần XB5b chưa triển khai. `docs/XB2cFF_REPORT.md:16,22` và mục XB2c cuối KNOWLEDGE xác nhận hook đã hoàn nguyên và gói còn NO-GO. Đây là thiếu triển khai, không phải chỉ thiếu chứng nhận GPU. Các file hook cần cho XB2c đều ngoài phạm vi XB10b. Không thể dùng một lần probe bỏ qua kit/street để nhận combined đạt.

Ngoài hai chặn đã tái hiện, các báo cáo owner còn ghi trạng thái chưa khép: XB4H PARTIAL/release HOLD, XB9 PARTIAL (decal/Start barrier), XB10aFUFUFUF PARTIAL (strict T3 parity). Đây là trạng thái đọc từ tài liệu upstream, không phải kết quả đo lại trong lượt này. Không suy owner đã giải phóng subsystem từ việc symbol tồn tại.

Reproducer độc lập, giữ ngoài repo để không đưa một test biết trước đỏ vào suite sản phẩm:

```sh
node --test --test-concurrency=1 /work/evidence/xb10b/preflight.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='XB2c integration Provides connect citygen and world' tests/gfx_xb2c_provides.test.mjs
```

Lệnh đầu kiểm tra membership thực và đối chiếu registry street với pass DESIGN đã khai báo; kết quả/exit lưu trong `preflight.tap` và `preflight-exit.json`. Lệnh thứ hai lưu `upstream-kits-provides.tap`: TODO không phải PASS dù Node trả exit 0. Không sửa test owner hoặc hoàn thành hook thay owner.

## Cờ và nguồn

`parseGfx2('?gfx2=1', {qa:true})` có đủ 14 tên: `core,grade,kits,materials,light,sky,weather,street,veg,water,surfaces,actors,lod,diet`; `streetEnabled('?gfx2=1')` cũng bật. XB10_ON đã chọn theo membership là `gfx2=1`. Không có trường hợp loại street trên dispatch này.

`?gfx2=1,street` cho đúng hai member `street,core` và cảnh báo unknown `1`; mất 12 tên. Đây chỉ là phép kiểm trap; fallback không cần dùng. Không sửa flags.js. Chi tiết từng `has(name)`, warning và member có trong `flag-membership.json`.

`inputs` đạt 32 file; `requires` đạt 43/43 (`inputs.log`, `requires.log`, `requires.json`, `preflight.json`). `source_inventory.json` ghi SHA-256 của bảy generator, tám module generated upstream và mọi input đã xác định từ generator, gồm XD6 của actor và XD1 SPEC. Đây là inventory đọc, chưa phải registry hoặc pointer allowlist. Alias token `materials_tk.json` giữ identity gốc `materials_tokens.json` theo SOURCE_MAP. Không copy attachment hoặc ảnh vào repo. Không tạo giá trị look/override hoặc bindings table.

`node tools/gfx/street_rules.mjs --in content/gfx --check` đạt, so cả ba JSON normalized và module street (`street_rules_check.log`). Điều này chứng minh output hiện tại tái sinh được từ canonical content, không chứng minh các pass thiếu đã triển khai. Tất cả generator/output runtime giữ nguyên byte so với XB10_BASE; không chạy overlay generator chưa tồn tại.

## Acceptance và giới hạn

| Mục | Kết quả | Evidence / phần chưa làm |
| --- | --- | --- |
| 1. Behavioral tests, registry, hai generation, overrides, binding | FAIL / BLOCKED | Preflight street đỏ; chưa có registry/tool/look module/binding hoặc green final. Không có test `tests/gfx_xb10b_*` được thêm. |
| 2. Parity + counts + combined cùng invocation | FAIL / NOT RUN | Dừng trước probe; 48 cặp std T1/T3 chưa đo. Không rebaseline. |
| 3. Counts 16 cell × 3 profile × 6 row | FAIL / UNMEASURED | 288 hàng chưa đo, không coi null là PASS; `counts-unmeasured.csv`. |
| 4. Combined drive 60 s, library, actor/exposure, solar pins | FAIL / NOT RUN | Không có trạng thái browser để chứng nhận; không hard-code pass. |
| 5. LM/water/client suite base-final và diag | FAIL / NOT RUN | Dừng tại dependency gate; không dựng baseline hay mở Chromium. Có reproducer owner và 11 file test được selector chọn cho tài liệu; chưa so cả suite theo NAME. |
| 6. Provides/final/scope/pins/docs | PARTIAL | `docs/gfx/XB10_LOOK.md` có Sections; bốn implementation Provides còn thiếu có chủ đích sau stop rule. Scope/brand/append/diff/pin kiểm riêng ở self-review. |

Không chạy whole client suite từ CONTEXT sau dependency STALL. Kiểm hồi quy cho ba file tài liệu dùng `node /work/attach/primer/test_select.mjs --base 9ea63833043836fc34bca3ef4b072878ef638dc0 --no-cache --run`: `TEST_SELECT pass=123 fail=0 files=11 ms=130496 skip=5`. Năm skip là một input R0 chưa bật và bốn cổng Pages thiếu Git storage asset pin; xem từng tên trong `test-select.log`. Đây là hồi quy tài liệu, không phải whole-suite acceptance hoặc green implementation của XB10b. Test owner kit riêng vẫn TODO như trên. Các trạng thái lỗi suite nêu trong báo cáo upstream không được gán thành số đo của XB10b.

`check.mjs provides` trả 1: chỉ tài liệu Sections đạt, bốn Provides triển khai chưa có. Lệnh `node tools/gfx/xb10_look.mjs --check` trả 1 (`MODULE_NOT_FOUND`), phù hợp việc dừng trước triển khai; không gọi generated check đạt. Lệnh `check.mjs final --base XB10_BASE` nguyên bản lỗi `spawnSync git ENOBUFS` vì KNOWLEDGE gốc dài 2.730.053 byte, vượt buffer mặc định của runner. Chạy lại cùng checker với `node --import /work/evidence/xb10b/check-buffer.mjs /work/attach/XB10b-in/check.mjs final --base 9ea63833043836fc34bca3ef4b072878ef638dc0` đạt scope/append/brand ba file. Preloader chỉ nâng `execFileSync.maxBuffer` lên 8 MiB, không đổi assertion hoặc file checker. Giữ `final-original.log` và `final-buffer.log`.

Changed-file brand scan: 0 hit. Scanner runtime toàn cây base/final đều trả 1 với đúng hai hit kế thừa trong `js/gfx/lod/horizon_data.js` và `js/gfx/profile.js`; hit set byte-identical (`brand-comparison.json`). Hai file thuộc denylist, không sửa để làm xanh scanner. `git diff --check`, diff parity pin và diff runtime/generator/content đều đạt. Không có base/final parity, count split, LM triangle/call, water, diag, full-assets hoặc host success của lượt này.

Các lệnh offline đã chạy cùng exit code, bảng count UNMEASURED/limit đọc từ budget owner, changed-file brand scan, diff stat/line bounds, kiểm append, pin và dung lượng thực tế được lưu trong `/work/evidence/xb10b/self_review.md`. Không có scratch mirror, baseline archive, browser hoặc server đang giữ tài nguyên. Chỉ có runtime source read-only trong preflight.

Snapshot sau test: cgroup RAM (gồm tmpfs) đỉnh 1.949 MiB, hiện tại 1.104 MiB, trần thực 6.656 MiB; `/work` dùng 970/2.560 MiB, repo 933 MiB, evidence dưới 1 MiB (`resources.json`). Đây là cgroup tổng, không phải RSS riêng một tiến trình. Dừng triển khai ngay ở preflight, trước mốc T+265; thời gian còn lại dùng cho bằng chứng và tài liệu chặn.

## Handoff

Điều phối cần nhập và nghiệm thu các pass XB5b/XB5F-FOLLOWUP, nối lại hook XB2cFF-FOLLOWUP bằng scope owner, khép trạng thái dependency/ownership rồi dispatch lại XB10b. Chạy lại membership trước khi chọn XB10_ON. Khi gate đã khép mới tạo source registry + regenerated modules + đúng một binding material library như nhiệm vụ; giữ overrides=[] ở round 1. Không có Gate B notes để tạo look mới.

Host phải thực hiện đầy đủ probe parity/counts/combined trên baseline thật, các cổng full assets và GPU riêng. C8 seam vẫn giao XB8; C2/C5 walk và C4 phone vẫn giao X0cF-FOLLOWUP/XH0a. Camera diff và runtime defect hunk của lượt này đều không có.

no GPU timing, colour or Gate B claim

STATUS: PARTIAL
