# NX36b — Oracle E15 so phần đóng góp shader cùng revision vendor

Ngày 2026-11-10. Kết quả: oracle chỉ kiểm phần kit thêm/bớt so với shader vendor đầu vào cùng revision. Hai đường Lambert/Standard thật đều giữ delta lịch sử; shader, model, vendor và look không đổi.

BASE hộp là root commit `a0b478da3018fc3031e9698f68ed812c65146750` (`git rev-list --max-parents=0 HEAD`). Thông tin task đã kiểm lại trên noibo `e4c879d0ad228b06f1457d9b1ac87cbc9ef6a9b0`; dữ liệu đính kèm ghi thời điểm facts cũ hơn `463b212f5bc91895c3710e77c5081f0ad416c148`. Hộp không có noibo ref hay lịch sử các commit đó; không suy chúng là cùng commit với BASE.

## Nguồn và byte lịch sử

Đã đọc primer trước, rồi CLAUDE.md và các bài học KNOWLEDGE E15/E15FU, X0a/X0aF, XB7 và §8e. SHA-256 và số byte trong MANIFEST được kiểm **trước** khi đọc history/facts/README. Raw và kết quả ở `/work/evidence/nx36b/inputs/`, `initial_checks.json`, `scope_checks.json`.

Lịch sử unpatched là vendor r160 tại E15 capture `92c8b026c`, SHA-256 nguồn vendor do gói cung cấp: `1a17cb79ec8ee4693cb1245f705a9083a4afa9e0bf2b294e9bc22dade77df53c`. Không có nguồn Git r160 trong hộp để băm lại. Bản copy `tests/fixtures/nx36b/history_interface.json` trùng 1.902 byte/SHA `69f134008de4a9ba6e29600e55758db9be40035d6e7ded2505671b8000bca518` của attachment; `provenance.json` ghi nguồn, giới hạn và các hash. Không đưa facts/helper thực thi hay shader hiện tại thành golden mới.

Hai fixture gốc giữ nguyên byte so với BASE:

| Fixture chỉ đọc | Byte | SHA-256 |
| --- | ---: | --- |
| `tools/qa/e15/lamp_shader_base.json` | 3011 | `3f9896d0527676af7e413b86fbe5f1e891b4715dfce8cffa0465c67d8c210fb8` |
| `tools/qa/e15/lamp_statements.json` | 1593 | `21f64e53df9970820ba16cbc61d8b1eaf4d485db6f94cf0f4760ca3bc2050825` |

Kiểm hash ngoài repo dùng byte thô. Test provenance trong repo chuẩn hóa CRLF→LF trước hash để không phụ thuộc checkout Windows; pin literal E15 vẫn so nguyên văn sau cùng chuẩn hóa nguồn cũ.

## Oracle và phần được giữ

`assertLampDelta` là hàm thuần, đồng bộ trong `tests/helpers/nx36b_lamp_contract.mjs`. Nó đếm token bằng đúng regex cũ cho `uniform`/`varying`/`attribute`, `texture*` và `discard`. Delta có dấu = số lần token trong patched trừ số lần trong unpatched; chỉ bỏ số 0, giữ số âm và số lần trùng. Mỗi delta được sắp theo token rồi deepEqual.

Expected lấy từ **fixture patched gốc** trừ interface vendor r160 đính kèm. Actual lấy từ kết quả `kitMaterial.onBeforeCompile` thật trừ `ShaderLib` r186 chụp ngay trước patch. Mỗi đường dùng shader object mới và hai map uniforms riêng đều bắt đầu `{}`; không sửa ShaderLib, không bật gfx2/actors. Danh sách key uniforms thực tế so chính xác với danh sách fixture patched gốc.

| Đường | Token r160 trước/sau | Token r186 trước/sau | Mục delta khác 0 | Key thêm |
| --- | ---: | ---: | ---: | ---: |
| Lambert | 4 / 25 | 4 / 25 | 19 | 10 |
| Standard | 25 / 46 | 27 / 48 | 19 | 10 |

Cả hai actual delta bằng expected; `vKitRM` và `vKitLamp` mỗi token có count +2. Delta thật không có count âm; đối chứng riêng chứng minh helper giữ và so count −1. Hai khai báo Standard mới `dispersion`/`retroreflectivity` thuộc vendor r186 nên triệt tiêu khi trừ. Helper không chứa ngoại lệ theo tên. Raw signed arrays và cả danh sách token trước/sau ở `deltas.json` ngoài repo, không làm golden cho test.

Mười key giữ đúng `uKitTime`, `uKit_bag`, `uKit_bot`, `uKit_cargo`, `uKit_hair`, `uKit_helm`, `uKit_mask`, `uKit_shoe`, `uKit_skin`, `uNight`. `scope_checks.json` so nguyên byte 4 khối E15 ngoài oracle: hình học/caps, kính/gates/legacy/contrast, vòng pin literal, decoder/kênh/PARKED/amber/LOD xa. Giữ đủ độ nổi kính ≥12 mm, trần ô tô/xe tải/xe máy và trần riêng underbone_2, màu/roughness/normal/gasket/albedo, thuộc tính/groups, mọi assertion emission/night/contrast. Không nới regex hay thay statement pin. Tên test E15 gốc cũng được giữ để đối chiếu lỗi theo tên.

## Hồi quy đỏ/xanh và đối chứng

Ca `NX36b legitimate current vendor passes the original E15 shader assertion` chạy subprocess `node --test --test-reporter=tap --test-name-pattern=E15 allowed shader tests/e15_vehicle_lamps.test.mjs`, cwd rõ và timeout 20 giây. Nó độc lập helper ứng viên; import helper/runtime nằm trong callback của các ca sau. Subprocess bỏ `NODE_TEST_CONTEXT` để thực sự chạy runner con.

BASE replay dùng 18 Git blob cần thiết và closure import, 2.330.404 byte, trong `/work/evidence/nx36b/base_snapshot/`; không có node_modules/assets/helper ứng viên. Mọi production import là tệp BASE trong snapshot. Manifest mỗi blob ở `base_snapshot_manifest.json`; regression cuối và hash ở `base_red_final.command.json`. Không checkout cả repo vào tmpfs.

| Lệnh, cwd | Exit | Kết quả / bằng chứng |
| --- | ---: | --- |
| `timeout 180s node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='NX36b legitimate current vendor' tests/nx36b_lamp_scope.test.mjs`, cwd snapshot BASE | 1, kỳ vọng | `base_red.tap`, `base_red_final.tap`: tới assertion E15 cũ dòng 65, chênh đúng hai uniform vendor; không lỗi thiếu helper/import/cú pháp |
| `timeout 180s node --test --test-reporter=tap --test-concurrency=1 tests/e15_vehicle_lamps.test.mjs`, cwd snapshot BASE | 1 | `base_e15.tap`: 15 pass/1 fail, chỉ interface cũ đỏ |
| `timeout 180s node --test --test-concurrency=1 tests/nx36b_lamp_scope.test.mjs tests/e15_vehicle_lamps.test.mjs`, cwd repo | 0 | `focused_final.log`: 51 pass, 0 fail, 0 skip, 0 TODO |

Đối chứng trên **cả Lambert/Standard**, đều qua cùng helper và shader patch thật:

- Thêm declaration lành tính vào clone vendor trước patch: chấp nhận.
- Thêm declaration chỉ ở patched, thêm key riêng hoặc cả uniform/key: bác bỏ.
- Thêm texture read, discard, duplicate declaration, xóa declaration vendor: bác bỏ; lỗi xóa vendor thực sự chứa count −1.
- Xóa một trong hai declaration lamp: bác bỏ.
- Vendor có declaration mới, patched thêm lại cùng declaration: bác bỏ dù tên đã có phía vendor.
- Fixture trong RAM có expected removal −1: chấp nhận khi actual cũng −1, bác bỏ khi bỏ mất removal.

Các ca riêng thực thi lại **chính callback assertion E15 được giữ** với fixture RAM: PARKED trả 1 thay 0; nhánh amber bật; bỏ nhân uNight; giảm core contrast; đổi legacy emission; sửa một literal GL_LAMP; tăng số index tam giác lên sedan 2125>2124, truck 1015>1014, bike 1201>1200 và underbone_2 1197>1196. Mọi mutant đều bị assertion tương ứng bắt; callback không đột biến chạy qua trước đối chứng hành vi/hình học. Nguồn model chỉ được thay qua read trong RAM cho literal; production chưa từng bị ghi mutant. Test chuẩn hóa CRLF riêng đạt.

Proving test cho Provides `^export function assertLampDelta\b` (flag `m`): **`NX36b Provides assertLampDelta is exported, pure and used by the original E15 test on both real paths`**. Ca này đọc source helper để assert regex, import/call helper, kiểm E15 import/call và thực thi trên hai đường thật, kiểm đồng bộ và không mutate input.

## Selector và rà soát

Các lệnh đều cwd `/work/repo`, có timeout ngoài; command/exit/time được lưu thành JSON cạnh log:

```sh
timeout 180s node /work/attach/primer/test_select.mjs --base a0b478da3018fc3031e9698f68ed812c65146750 --json --no-cache
timeout 2700s node /work/attach/primer/test_select.mjs --base a0b478da3018fc3031e9698f68ed812c65146750 --run --no-cache --concurrency 1
```

Preflight exit 0, **`full=false`**, chọn 23/1246 tệp. Preflight cuối sau khi có báo cáo và đủ 51 ca vẫn chọn chính 23 tệp, không thêm/bớt (`selector_final_preflight.json`). Không chạy full suite.

Dòng selector nguyên văn (`selector_run.log`, exit **1**):

```text
TEST_SELECT pass=243 fail=15 files=23 ms=627012 skip=14
```

Lượt selector này đã chạy 48 ca focused trước khi bổ sung 3 ca hash/count âm cuối; lệnh focused cuối chạy lại đủ 51/51 sau khi mọi tệp test đã đóng băng (`focused_final.log`). Mười bốn skip selector thuộc kiểm tra có sẵn cần Git storage/ảnh đầu vào, không thêm skip/TODO vào E15/NX36b.

Bốn tệp đỏ: `tests/e10_hermetic_census.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`. Chạy lại chính bốn tệp trên snapshot immutable BASE với register loader và reporter TAP, timeout 600 giây, được 39 pass/15 fail/0 skip/0 TODO, exit 1 (`failure_base.tap`, `failure_base.command.json`). `failure_comparison.json` so tên **và số lần xuất hiện của cả 15 event fail**, không có tên lỗi mới. E10 cùng lỗi `tests/npc5/nk1b.test.mjs: host path`; G3a/G3c và positive controls NX21 cùng lỗi `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; ca matrix thiếu row do lỗi trước đó. Giữ các lỗi kế thừa này, không sửa helper/production ngoài phạm vi.

Snapshot đối chiếu lỗi chỉ gồm closure do parser NX21 gốc xác định + census các MJS tracked BASE mà E10 thực sự đọc: 1934 blob, 28.272.299 byte; lấy lại **mọi byte bằng Git BASE**, không copy cả repo/assets/deps. `failure_base_manifest.json` lưu hash từng tệp. Census dùng một Git index riêng tạo từ BASE, chỉ đọc object DB repo để không nhầm danh sách tracked ứng viên sau staging.

Kiểm cú pháp cả 3 tệp JS đổi, 8 REQUIRES/1 Provides bằng JavaScript `RegExp(..., 'm')`, hash manifest/fixture và brand scan `brandHits` + `scanBrandText` đã đạt (`scope_checks.json`). Tập ghi chỉ gồm E15 test, helper NX36b, scope test, hai fixture NX36b và báo cáo này. `git diff --check` sạch; `git diff --stat "$BASE"`/name-only đối chiếu đúng WRITE. Tests/helper/fixtures đã commit `566d48a`; commit báo cáo theo sau, đều tiếng Việt và có trailer được giao.

Bằng chứng tự rà soát nghiệm thu: `/work/evidence/nx36b/self_review.md`. Lệnh kiểm hộp sau commit: `timeout 180s node /work/attach/primer/accept_check.mjs --tag NX36b --spec /in/task.md --report docs/NX36b_REPORT.md --no-tests --out /work/evidence/nx36b/accept_check.json`; phần test được chứng minh riêng bởi lệnh selector yêu cầu và snapshot BASE có manifest, tránh trình kiểm tạo thêm worktree toàn repo khi gặp lỗi kế thừa. Kiểm hộp exit **0**, `ACCEPT_SUMMARY ok=1 status=GO fails=-` (`accept_check.log`/`.json`). Hai cảnh báo là `tests_skipped` do `--no-tests` và `provides_unverifiable` cho hai dòng prose; Provides thực tế đã được regex/test chuyên biệt kiểm đủ và test không bị bỏ qua.

Không có sửa world/render, nên diag không áp dụng. Chỉ kiểm shader string và hình học CPU; không compile GPU, không ảnh, không kết luận look/perf hay đóng các gate GPU/mount lịch sử của E15/X0a/XB7. Không tải gói, không mạng ngoài API, không push/deploy và không tác tử con.

## Đề xuất nối KNOWLEDGE.md cho tích hợp nối tiếp

```markdown
## NX36b (2026-11-10)

- Oracle E15 phải so signed token multiset của kit: patched−vendor cùng revision. Expected từ patched fixture E15 gốc−unpatched r160 có provenance; actual từ ShaderLib r186−patch kit thật. Hai đường Lambert/Standard cùng19mục khác0 và10uniform key; giữ duplicates/removals/count âm, pin literal và mọi assertion hình học/PARKED/amber/night/legacy/contrast.
- Không cập nhật golden toàn shader vì dispersion/retroreflectivity là vendor delta. Benign vendor addition qua; patch-only uniform/key/texture/discard/duplicate/removal và che bằng dedup đều bị bắt. BASE replay helper-free chạm assertion E15 cũ; CPU string/geometry tests không chứng minh GPU/look/perf.
```

STATUS: GO
