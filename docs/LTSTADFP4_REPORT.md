# LTSTADFP4 — chờ inventory và chứng nhận A4/A5

STATUS: NO-GO: BASE/BASE không đồng nhất; A4/A5 exact +0 chưa được chứng nhận; HEAD NOT RUN

## Phạm vi và mốc nguồn

- BASE dispatch: `0dcad2433b79deeffdca3aaa7bb733bcb1004c69`; cây BASE detached riêng, không merge nhánh.
- HEAD mã đã đóng băng trước BASE: `70866c27314ba63ef84713a60d47f2d9167486c9`. Chứng nhận, nếu đạt, chỉ áp dụng cặp này; không áp dụng LTSTADFP3F lịch sử.
- Chỉ sửa ba tệp harness, hai test colocated và báo cáo này. Runtime/world/UI/NPC/CSS, assets/pins, street plans, release/CI và KNOWLEDGE giữ nguyên.
- Một Chrome headless Metal qua acquireGpu, server port 0 và PGlite memory. Không push, deploy, release, tải/cài phụ thuộc hoặc tạo agent con.
- Ownership dùng receipt SPECCHK_LTSTADFP4 và ancestry thật của bốn dependency; không ghi marker hay dựng disjoint:true. MAC_ATTACH không chứa raw final_gate.log; bốn REQUIRES_LOG chỉ được đối chiếu bằng merge ancestry, không giả là đã đọc log.

## Thay đổi

waitForInventory giữ mặc định requiredSamples=2 và quietMs cũ. Native yêu cầu 10 mẫu FULL giống nhau, cách nhau ít nhất 500 ms, quietMs=4500, timeoutMs=60000. Template/material/texture, resident/LOD/source/request, scene provenance, resources/programs, N1, horizon, pending và deferred đều nằm trong khóa; không bỏ bản sao trùng hoặc đổi canonical/sortedInventory/inventoryRows/inventoryDiff.
Dùng __fpClock.now đã lưu trước khi đóng băng performance.now. Chi phí observer/advance/history được tính vào deadline; tie/overrun và promise treo đều fail. dt=0 và hold được khôi phục trong finally. Chỉ lmproc=off mới cho phép thiếu observer landmark; N1/NPC vẫn bắt buộc.
FIRST prewarm/dismiss/settle trước input thật; snapshot FIRST không dismiss/sleep/settle hoặc thêm render sau input. returnFrames đo thực tế phải bằng 1. Look/relocation dùng context khởi động riêng, giữ nguyên hai label gốc và comparator cũ. 52 hàng lõi và 16 key FIRST bổ sung có budget BASE-only riêng.
History và thời gian ở E/settle-history.jsonl; không đi vào exact counters/pre/post/state. Inventory FULL được lưu riêng trong counters.inventory để comparator exact hiện có kiểm cả hai lần boot.

## Test đỏ và xanh

- BASE-red: chỉ sao chép settle.test.mjs sang cây BASE; named regression exit 1 đúng AssertionError early-admission. API cũ nhận sau 2 reads/1000 ms với old-template/old-resident; base-red.log và base-red-observation.json.
- Plain và preload: 47 pass, 0 fail, 0 skip mỗi mode, gồm 17 test mới và 30 test LTSTADFP3 hiện có; green-plain.log, green-preload.log.
- Test mới bao phủ K-1/K, reset busy/identity, dao động, khoảng cách mẫu, observer thiếu, deadline tie/overrun kể cả mẫu thứ K, promise treo/finally, event order FIRST thật, cả hai dấu delta, state/inventory/pixel và mutant equality/tolerance.

## Lượt thu chưa hợp lệ đã loại

Lượt đầu ở commit 8e6c2f89d được dừng trước admission vì drag look dùng x=800 ngoài viewport phone 390px. native-incomplete-FIRST/ và history tương ứng giữ raw chẩn đoán; không dùng hàng nào cho admission/budget/HEAD. stop-invalid-FIRST-proof.json giữ ancestry/cwd/file-descriptor proof trước SIGTERM. Bản 70866c273 đổi drag theo viewport và bắt buộc quaternion production FP thay đổi; toàn bộ BASE được thu mới, cùng harness đóng băng. Không có tuning/retry sau một admission hoàn chỉnh thất bại.

## Bốn span bất biến

| Tệp / span | SHA256 |
| --- | --- |
| run.mjs: export const CONTROLS → export function validateNativeViews | `e314b5857b257eb87c42a0b9488815a9155f872c410419949cdbcb214cf947ac` |
| run.mjs: export function admitBaseRuns → async function main | `766ec232b6c4684af804b14ab5b4e2590d06dfd049f6476df9eb424c99e6bbfc` |
| run.mjs: export function validateNativeViews → function write | `0e6b7dacdbc80cd23122dda7bd6b39c9b01bdd1bb18507a50c6b4f21be741298` |
| browser.mjs: async function counterWindow → async function dismissCoach | `a15ef98906fcce46cac4bf9f6a34d519b9d7c22819e116edd7571a66db4f4a55` |

4/4 khớp receipt trước/sau sửa; mutant làm hỏng cả pin lẫn oracle hành vi. Không sửa comparator, calibrator, native validator hoặc counterWindow đã ghim.

## Hash nguồn và GLB

| Nguồn harness đã đóng băng | SHA256 |
| --- | --- |
| tools/qa/ltstadfp3/inventory.mjs | `e0bc870ab2bbe4236f12c6ee01da1232dd2e560a23f8584c0fc2d1e0008103e2` |
| tools/qa/ltstadfp3/browser.mjs | `7464c18743f0ee4d1d4148cf4a76e05e165f7c9ba08e05116f9684b67b282cbc` |
| tools/qa/ltstadfp3/run.mjs | `8a0a35286c24c6299cfbbfc7524809ab6fba988403d98d390fe6a300fda3c5ba` |
| tools/qa/ltstadfp3/settle.test.mjs | `6af883cc27793cfae84948a6c8a5d9a97b0591a37a920c5f7884abe0ad2b36c8` |
| tools/qa/ltstadfp3/comparator.test.mjs | `634a08ade81deab2ac6295a0946b48442ff23eb87dd80d4ef9f062e173e6cd36` |

| GLB trong cả hai cây | Byte | SHA256 |
| --- | ---: | --- |
| assets/N1_Nam.glb | 9805052 | `5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e` |
| assets/N1_Nu.glb | 12200652 | `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb` |
| assets_lite/N1_Nam.glb | 4455124 | `a173a7938e8dbb115d198513a255a6b5ce5ec69d8f3057f11ee3f7c7531ec838` |
| assets_lite/N1_Nu.glb | 5354016 | `1885a90fc15cc66d6f3ffb7669a055efe4e42e7ca7fd60e6e3651384ecdfe9b3` |

Magic glTF và length header khớp cả bốn tệp; nội dung khớp Git object 0120be106238e95d8db230ce960061a1defa15ec. Hash từng attachment ở input-hashes.json và native/preflight.json; không fetch hay sửa pin.

## Native và drift

Chrome: 157.0.8103.79; platform darwin/arm64; MEASURE=0. Bắt đầu 2026-11-17T10:21:53.754Z, kết thúc 2026-11-17T11:55:42.454Z.
Native ok=False, calibrationValid=False, cleaned=True.
Ví dụ đầu: T1-pc-lmproc-off, base/base-repeat, frame 1, frames.0.passes.0.triangles: 1419995 → 1419997. Raw: /Users/macstudio/hp-world-work/jobs-out/LTSTADFP4/native/base/T1-pc-lmproc-off.json và /Users/macstudio/hp-world-work/jobs-out/LTSTADFP4/native/base-repeat/T1-pc-lmproc-off.json; toàn bộ vector có dấu trong drift-pairs.jsonl.
Kiểm resource ngoài counterWindow: 204 cửa sổ đã thu; lỗi 0. window-resources.json so từng geometries/textures/programs ở boundary và đủ 120 frame; có thay đổi thì bằng chứng không hợp lệ, không lọc hay reset bộ đếm.
Settle: 528/528 barrier thành công; samples 10.0–15.0, ms 5484.8–8757.2, stableMs 4931.5–5297.7, resets 0.0–3.0. Khoảng cách quan sát: 528.2999999523163–607.4000000953674 ms. Số liệu theo phase/profile/control ở settle-stats.json và toàn bộ lịch sử ở settle-history.jsonl.

| Admission | Đạt | Lỗi | Chưa chạy | Tổng yêu cầu |
| --- | ---: | ---: | ---: | ---: |
| BASE core | 82 | 74 | 0 | 156 |
| BASE extra FIRST | 40 | 8 | 0 | 48 |
| HOLDOUT core | NOT RUN | NOT RUN | 156 | 156 |
| HOLDOUT extra FIRST | NOT RUN | NOT RUN | 48 | 48 |
| HEAD core | NOT RUN | NOT RUN | 468 | 468 |
| HEAD extra FIRST | NOT RUN | NOT RUN | 144 | 144 |

52 core + 16 extra keys, mọi phase và đầy đủ sáu vector có dấu được giữ trong drift.csv, drift.md, drift-pairs.jsonl và full-vectors.jsonl. First bad frame/field/raw path, template/scene/resident +/- multiset và state exact đều có theo từng cặp. Không dùng trung bình hay chỉ extrema để admission.
Quan sát settle: {"count": 5349, "minIntervalMs": 528.2999999523163, "maxIntervalMs": 607.4000000953674}. Từng barrier lưu samples, ms, stableMs, consecutive, resets, pending và full identity/hash changes; failures được giữ nguyên.
Native validators BASE: [{"phase": "base", "pass": true, "errors": []}, {"phase": "base-repeat", "pass": true, "errors": []}, {"phase": "base-third", "pass": true, "errors": []}].

Không có budget pixel nếu BASE chưa được admission; holdout và HEAD thiếu được ghi NOT RUN. Khi admission fail, không chạy HEAD và không tuning/retry thêm.
Renderer/profile/tier đầy đủ ở từng row trong native/base*.json và owner/manifest.json. PC1920×1080 DPR1; phone390×844 DPR3, touch/mobile. Các thời gian settle là chẩn đoán, không phải tuyên bố hiệu năng GPU.

| Arm / loại | Đạt / thu thập | Thiếu |
| --- | --- | --- |
| BASE core | 82 / 156 | 0 |
| BASE extra FIRST | 40 / 48 | 0 |
| HOLDOUT core | NOT RUN / 156 | 156 |
| HOLDOUT extra FIRST | NOT RUN / 48 | 48 |
| HEAD core | NOT RUN / 468 | 468 |
| HEAD extra FIRST | NOT RUN / 144 | 144 |

Các con số chính xác của ma trận nằm ở E/drift-summary.json; 68 key và bảy arm đều có trong E/full-vectors.jsonl. E/drift.csv giữ delta có dấu của cả 120 frame/sáu counter, inventory hashes, first bad frame/field, raw paths, multiset template/scene/resident và state/pixel. E/drift-pairs.jsonl giữ chi tiết; E/drift.md là bảng gọn.
Nếu BASE admission không đạt: holdout, HEAD1/2/3 và pixel budgets là NOT RUN; không có giá trị 0 giả hoặc retry/tuning sau kết quả admission. Nếu có budget, D và e[i] chỉ lấy từ ba cặp BASE, đóng băng/hashing trước holdout/HEAD, không thêm margin.

## N1, nguồn và contract

| GLB | Byte | SHA256 |
| --- | ---: | --- |
| assets/N1_Nam.glb | 9805052 | `5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e` |
| assets/N1_Nu.glb | 12200652 | `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb` |
| assets_lite/N1_Nam.glb | 4455124 | `a173a7938e8dbb115d198513a255a6b5ce5ec69d8f3057f11ee3f7c7531ec838` |
| assets_lite/N1_Nu.glb | 5354016 | `1885a90fc15cc66d6f3ffb7669a055efe4e42e7ca7fd60e6e3651384ecdfe9b3` |

Bốn GLB lấy từ object sẵn có 0120be106238e95d8db230ce960061a1defa15ec; magic, length và SHA bằng nhau ở cả hai cây. Không fetch hoặc sửa pin.
Protected runtime: 2563 tệp; gồm hai UI trước kia bị loại và toàn bộ CSS. Native final audit: source freeze=True, runtime=True, assets=True.
E/native/preflight.json, baseline-preflight.json, final-audit.json lưu hash từng input/source/runtime/asset và ownership receipt; E/contracts.json lưu 11 source contract cùng dependency-merges.txt. Cả bốn merge SHA là ancestor của BASE; raw REQUIRES_LOG không có trong input.

## Selector và kiểm tra cuối

Không chạy full suite; selector full=false. Lệnh dùng BASE ghim và deadline ít nhất 90 phút, bao gồm chờ suất test toàn Mac. Existing browser tests chạy headless như selector chọn.

```text
TEST_SELECT_INFO base=0dcad2433b79deeffdca3aaa7bb733bcb1004c69 changed=5 selected=93/2046 full=no graph_ms=1461 parsed=5767 reparsed=5767
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT pass=1058 fail=4 files=92 ms=681587 skip=8
```

Darwin skip giữ nhãn base/env; laptop CI chạy lại trên Linux. Lỗi selector được ghi nguyên trạng trong test-select-final.log và đối chứng từng file trên BASE trong base-env-proof.json; không chuyển lỗi thành PASS. Chỉ lỗi của deliverable hoặc gate bắt buộc mới quyết định NO-GO.

- FAIL/base-env `tests/v2/i1e_activation.test.mjs`: I1e smoke timeout cleans a real detached grandchild before returning; ENOENT scandir /proc; BASE exit 1, HEAD exit 1; proof=True. Log: base-i1e.log / test-select-final.log.
- FAIL/base-env `tests/pages/build_pages.test.mjs`: assets/art/cde/D_portrait_man_ga.webp: 10650 !== 42648, build_pages.test.mjs:263:14; BASE exit 1, HEAD exit 1; proof=True. Log: base-pages.log / test-select-final.log.
- FAIL/base-env `tests/v2/fixtures/nxjc/rendered.test.mjs`: NXJc Start + NXJcc saving focus: GPU lock timeout after 180000ms while authorized native arm holds the shared Metal lease; no Chrome launched by this test; BASE exit 1, HEAD exit 1; proof=True. Log: base-nxjc.log / test-select-final.log.

ESM stdin check cho cả 5 MJS; brand scan 0 hits/0 stale và content 0 hits; diff --check, scope/untracked và protected byte checks có command/exit ở E/final-checks.json. Không sửa world nên diag không bắt buộc.

## Ảnh chủ dự án

Owner package: 12 ảnh nguồn, accepted=False. index.html có chú thích tiếng Việt, manifest.json giữ hash và raw path; tom_tat.txt không quá 8 dòng. Chỉ dùng frame từ accepted HEAD, hoặc frame chẩn đoán BASE khi admission fail; không tạo ảnh HEAD thay thế và không tuyên bố chủ dự án duyệt mỹ thuật.

Kiểm ảnh trực tiếp ghi trong owner-visual-review.md: FIRST đứng phone T3 bị hình học mái che phần lớn khung; TP trên PC cũng có mái che phía trên. Đây là ảnh chẩn đoán BASE, không phải ảnh HEAD được chấp nhận.

## Ngoài WRITE_SET (cần thiết)

Không có sửa tracked ngoài WRITE_SET. E là bằng chứng ngoài repo; GLB ignored và dependency links chỉ được thiết lập trong hai cây theo đặc tả.

## Incidental

Không có.

## Test oracles updated

Không có oracle ngoài WRITE_SET bị sửa.

## LTSTADFP4 (2026-11-17)

Hàng đợi rỗng không chứng minh template và resident đã ổn định. Cần chuỗi mẫu FULL bằng đồng hồ thật, rồi vẫn phải kiểm độc lập giữa các lần boot; ổn định cục bộ không thay thế admission BASE/BASE. FIRST phải chuẩn bị trước input để frame đầu không bị che bằng chờ hoặc render thêm.

## Khoảng trống và cleanup

Bằng chứng và mọi gap được liệt kê ở E/self_review.md. Chỉ cleanup cây detached, symlink, temp và browser/server/lease do phiên này tạo; không signal process hoặc giải phóng port của job khác. E được giữ lại. Mã commit trên nhánh mac/LTSTADFP4; commit báo cáo được ghi trong E/delivery.json.

STATUS: NO-GO: BASE/BASE không đồng nhất; A4/A5 exact +0 chưa được chứng nhận; HEAD NOT RUN
