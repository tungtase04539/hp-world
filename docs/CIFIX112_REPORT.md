# CIFIX112 — sửa oracle sau đăng ký tên trường THCS

Base ghim: `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`; nhánh riêng `mac/CIFIX112`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX112`.

## Nguyên nhân và phạm vi

Đã đọc `CLAUDE.md`, các mục liên quan trong `KNOWLEDGE.md`, tư liệu MAC_ATTACH và đặc tả gốc RGFIXTHCS.
Chạy đúng ba lệnh CI trên base ghim trước khi sửa và chạy lại sau sửa:

| Tệp | Đạt / hỏng / skip trước | Sau | Kết luận |
| --- | --- | --- | --- |
| `tests/pages/cifix102_school_metadata.test.mjs` | 2 / 1 / 0 | 3 / 0 / 0 | Kỳ vọng từ chối tên trường đã đăng ký không còn đúng. |
| `tests/pages/cifix104_rgclean3dfu_memory.test.mjs` | 0 / 2 / 0 | 2 / 0 / 0 | Sáu callback con đều đạt; wrapper còn ghim 5 tests/5 pass. |
| `tests/pages/cifix70_nx83_inventory.test.mjs` | 2 / 0 / 0 | 2 / 0 / 0 | Đã xanh trên `d2a77cf7`; giữ nguyên tệp và các dependency. |

Log trước: E/`before_cifix102_school_metadata.tap`, `before_cifix104_rgclean3dfu_memory.tap`, `before_cifix70_nx83_inventory.tap`.
Log sau: E/`after_cifix102_school_metadata.log`, `after_cifix104_rgclean3dfu_memory.log`, `after_cifix70_nx83_inventory.log`.
Các lệnh chạy ở repo root, bọc `timeout 300s`; exit trước lần lượt 1/1/0, sau đều 0:

```sh
node --test --test-concurrency=1 tests/pages/cifix102_school_metadata.test.mjs
node --test --test-concurrency=1 tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs
```

RGFIXTHCS thêm đúng một tên vào `LANDMARK_SIGNS` và một include JSON trong manifest
(E/`culprit_registration.patch`, khớp `culprit.diff` đính kèm). Không có hồi quy runtime cần hoàn tác:
tên trường và JSON phát hành là hành vi được yêu cầu. Lỗi CIFIX104 trong log CI ban đầu là pin manifest;
base hiện tại đã có bản sửa RGCLEAN2bFU cho pin ấy, kèm control thứ sáu nhưng wrapper chưa cập nhật số ca.

## Test oracles updated

Ngoại lệ sửa test áp dụng theo mục 3 của CIFIX112 và quyết định owner được dẫn dưới đây.

| Tệp:dòng | Cũ → mới | Bằng chứng kỳ vọng mới đúng |
| --- | --- | --- |
| `tests/pages/cifix102_school_metadata.test.mjs:21`, `:28`, `:35` | Raw metadata bằng tên chính thức: 1 finding → 0 finding; raw metadata mang hậu tố ` CHƯA ĐĂNG KÝ`: vẫn phải đúng 1 finding, đúng file và đúng tên. | MAC_ATTACH `orig_spec.md:13`: “real school/landmark names are KEPT”; `:18` yêu cầu “the SAME mechanism”, `:19` vẫn yêu cầu metadata lấy từ bảng đăng ký. Merge `eb1f3e8` thêm chính xác tên tiếng Việt vào registry hiện có; `docs/RGFIXTHCS_REPORT.md` mô tả không thêm waiver/filter. |
| `tests/pages/cifix104_rgclean3dfu_memory.test.mjs:24` | Summary `tests 5`, `pass 5` → `tests 6`, `pass 6`. | RGFIXTHCS `orig_spec.md:20` yêu cầu phát hành bảng biển qua manifest. `docs/RGCLEAN2bFU_REPORT.md`, “Test oracles updated”, hàng `rgclean3dfu_oracles.test.mjs:94` ghi thêm positive và missing/duplicate/changed/unrelated-byte controls. Commit owner `1c8974fc02295fcf222387e8b892c0426a6a135f` thêm đúng test thứ sáu, xem E/`owner_sixth_control.patch`. Trên base ghim, cả sáu ca đã đạt ở heap 256 MiB trong plain và preload. |

Giữ nguyên mọi assertion về file/tên/số finding, heap 256 MiB, timeout 120 giây, maxBuffer 2 MiB,
exit 0 và zero fail/cancel/skip. Không sửa runtime, checker, authority, registry, manifest, baseline,
asset/ASSETS_SHA hoặc tools/ai. `KNOWLEDGE.md:1` ghi nguyên nhân và bẫy mới.
E/`source_audit.json` đối chiếu 13 tệp runtime/authority/manifest/NX83 không đổi; phần KNOWLEDGE cũ giữ nguyên từng byte.

## Regression mới và kiểm chứng

`tests/pages/cifix112_registered_school_oracles.test.mjs:1` tự nạp register ở statement đầu.
Regression trích và thực thi callback assertion thật của hai test đã sửa, dùng release checker thật và child thật.
Nó kiểm metadata production không chép literal tên đầy đủ; checker vẫn từ chối tên chưa đăng ký;
wrapper giữ cờ heap/timeout/output bound và từ chối child error, exit khác 0, thiếu/thừa count,
pass thiếu, fail/cancel/skip và summary bị thiếu.

| Lượt | Đạt / hỏng / skip | Log |
| --- | --- | --- |
| Regression mới trên base, plain | 1 / 3 / 0 | `regression_base_plain.log` |
| Regression mới trên base, preload | 1 / 3 / 0 | `regression_base_preload.log` |
| Hai tệp sửa + regression mới, plain | 9 / 0 / 0 | `after_fixes_plain.log` |
| Hai tệp sửa + regression mới, preload | 9 / 0 / 0 | `after_fixes_preload.log` |

Đối chứng base chạy trước khi sửa hai oracle, trên HEAD ghim, chỉ thêm tệp regression mới.
Lệnh regression base là `node [--import ./tests/net/register.mjs] --test --test-concurrency=1 tests/pages/cifix112_registered_school_oracles.test.mjs`, timeout 300 giây, cả hai exit 1.
Hai lượt sau dùng lệnh dưới, có và không có `--import ./tests/net/register.mjs`, timeout 300 giây, cả hai exit 0:

```sh
node --test --test-concurrency=1 tests/pages/cifix112_registered_school_oracles.test.mjs tests/pages/cifix102_school_metadata.test.mjs tests/pages/cifix104_rgclean3dfu_memory.test.mjs
```

Kiểm khu vực liên quan chạy cùng lệnh dưới ở plain và preload, timeout 600 giây. Cả hai đạt 18/0/0,
exit 0; log E/`related_plain.log`, `related_preload.log`.

```sh
node --test --test-concurrency=1 tests/pages/rgfixthcs_release.test.mjs tests/pages/rgclean3dfu_oracles.test.mjs tests/lm/thcsnq2_integration.test.mjs tests/lm/thcsnq2_photos.test.mjs
```

## Regression selector

Lệnh chọn trước khi chạy dùng cùng base với `--json`, timeout 5400 giây; E/`selection.json` và `selection.stderr`.
Chọn 80/1889 tệp, `full=no`. Lệnh chạy có timeout 6000 giây, bao gồm chờ suất Mac:

```sh
timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --run --concurrency 1 --test-timeout 360000
```

```text
TEST_SELECT_INFO base=d2a77cf7b889a4b4c4c485865febdddc0ee1e876 changed=5 selected=80/1889 full=no graph_ms=607 parsed=5373 reparsed=0
TEST_SELECT pass=1082 fail=14 files=79 ms=1163459 skip=18
```

Exit selector 1; log E/`test-select.log`, `test-select.stderr`. Ba tệp sửa/thêm đều đạt trong chính lượt này.
`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: fixture `/proc` không an toàn trên Darwin,
fixed by WDMAC, base/env; CI Linux chạy lại. Vì vậy 80 tệp chọn thành 79 tệp chạy; 18 skip theo test hiện có,
không thêm điều kiện skip (log gồm thiếu input R0, Pillow và GLTFPACK).
Test browser hiện hữu E9 real-font atlas đã chạy headless và đạt; các gate/regression tự thêm chỉ dùng Node,
GPU=0, không dùng lượt browser đó chứng nhận native GPU/look/perf. Không chạy full suite.

## Đối chiếu 14 lỗi selector với base

Sau khi selector thoát, lưu cả năm tệp candidate vào E/`candidate_backup`, tạm hoàn nguyên đúng năm đường dẫn đó
về base ghim (hai tệp mới vắng như base), xác nhận `git status --short` rỗng, rồi chạy riêng sáu tệp đỏ.
Finally khôi phục candidate và xác nhận bằng byte/hash. E/`base_recheck_state.json`, `base_recheck.log`,
`base_comparison.json` giữ SHA, trạng thái cây, lệnh đầy đủ, kết quả và từng lỗi.

Mỗi tệp chạy `HPW_TEST_SEM_HELD=1 node [--import ./tests/net/register.mjs] --test --test-concurrency=1 --test-timeout=360000 --test-reporter=spec <tệp>`.
Flag semaphore bằng môi trường child của selector; TMPDIR nằm trong E. Timeout ngoài cho lượt đối chiếu là 1800 giây.

| Tệp | Preload | Base đạt/hỏng/skip | Lỗi candidate trùng base | Phân loại |
| --- | --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Có | 2/4/0 | 4 | base/env: Darwin thiếu `prctl`. |
| `tests/pages/build_pages.test.mjs` | Không | 33/1/0 | 1 | base: ledger `assets/art/cde/D_portrait_man_ga.webp`, `10650 !== 42648` ở `:263`; không đổi asset. |
| `tests/tools/tsport_test_select.test.mjs` | Không | 14/2/0 | 2 | base/env: oracle log ghim `job=-` nhưng cwd Mac mang `job=CIFIX112` ở `:154`; nested held lease trả null ở `:171`. |
| `tests/v2/i1e_activation.test.mjs` | Có | 10/1/0 | 1 | base/env: `ENOENT scandir /proc`, `:153`. |
| `tests/v2/nx07_migration_scope.test.mjs` | Có | 1/2/0 | 2 | base/env: NX75 supervisor yêu cầu Linux, từ chối Darwin. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Có | 2/4/0 | 4 | base/env: startup barrier không tới và supervisor từ chối Darwin. |

Cả sáu tệp exit 1 trên base. So sánh giữ tên ca, vị trí khai báo, frame nguồn đầu tiên,
thông báo lỗi, code/actual/expected/operator và lỗi `prctl`; chỉ bỏ timing, PID/timestamp và thời gian wait/hold.
Kết quả 14/14 trùng, không có lỗi mới của deliverable. Không sửa các test hoặc asset ngoài phạm vi này.

## Kiểm soát host và phạm vi cuối

I1e để fixture sống sau lỗi `/proc` ở cả hai lượt. Sau khi ca hỏng và callback cuối đã được ghi,
chỉ SIGTERM leaf fixture của phiên này theo thứ tự 26921→26920 (selector), 89194→89193 (base).
Trước từng signal kiểm lại PID/start, chuỗi cha tới shell của job và cwd trong CIFIX112; cả bốn PID đã thoát.
E/`selector_process_audit.json`, `selector_i1e_cleanup.json`, `base_i1e_cleanup.json` lưu bằng chứng.
Không signal theo tên/port/SHA, không đụng tiến trình job khác. Ghim `core.worktree` riêng bằng `--worktree`, không sửa config Git chung.
Không push/deploy/release, cài gói, git fetch, dùng agent con hay đọc auth home/credential.

## Incidental

Không có sửa incidental. Chỉ năm tệp: hai oracle, regression mới, KNOWLEDGE và báo cáo này.
`git diff --check` đạt. Báo cáo repo và E/`CIFIX112_REPORT.md` có cùng nội dung.

STATUS: GO
