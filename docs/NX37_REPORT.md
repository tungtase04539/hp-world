# NX37 — giữ phạm vi sửa đường E3, tách nguồn nhà khỏi oracle đường

Ngày: 2026-11-10. BASE bất biến trước khi sửa: `18be083753a90fba794aab4406f1d560bf6fe07d`.
Nhánh `noibo` tại lúc bắt đầu cũng trỏ tới BASE này; khác mốc `e4c879d0…` ghi trong đề do tích hợp đã tiến lên.
Evidence: `C:/Users/Admin/hp-world-work/jobs-out/NX37/evidence/`.

## Thay đổi và bằng chứng lịch sử

Test capture thật gọi hàm đồng bộ thuần `assertRoadScope` trong `tests/helpers/nx37_road_scope.mjs`.
Hàm nhận rõ baseline lịch sử, tables/data hiện tại, kết quả `primitiveTable(net)`, pin ngoài 80 m và pin ngoài 1550 m.
Không đọc/ghi tệp, capture lại, sửa đầu vào hoặc cập nhật baseline trong checker.
Hash nguồn `buildings_real.js` hiện tại chỉ được trả về để báo cáo; không buộc các tác vụ nhà độc lập giữ nguyên cả tệp.

`tests/fixtures/nx37/historical_road_snapshot.json` khai báo riêng danh tính capture
`208ebdba1b7b14196051df58a61ba14e4840ae87`, SHA của hai fixture gốc và hash nguồn nhà lịch sử.
Giữ nguyên `4d801ecb848dd35c142fd503611ba21bbe20bc013bea0406d3b016e8789f69d2` trong lịch sử;
không thay bằng hash hiện tại `6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec`.

Hai fixture cũ giữ nguyên byte:

| Fixture | SHA-256 |
| --- | --- |
| `traffic_cd12c_base_tables.json` | `f9014b74ea24381a1b926c5882e78c6a9a36d880bb7ddcef4fac214d715f8fbf` |
| `traffic_cd12c_outer_mesh.json` | `2f161c2d03df5b2e1b5f75571163412cdeef6a2a5bb2475248b2fd4103ee081f` |

Bốn tệp đính kèm được chép nguyên byte vào fixture riêng: `MANIFEST.json`, `facts.json`,
`outside_buffer_pin.json`, `README.md`. Đã kiểm kích thước/SHA từng mục của manifest và các liên kết provenance.
Pin ngoài 80 m có SHA `c98ddfd6c405c7e12546e2c2f6f17830f9da6df719ead53fcb4544dc9c5af1e8`.
Theo facts, capture lịch sử dùng closure 23 nguồn/vendor r160 và mọi trường tables khớp fixture cũ.
Parity với capture hiện tại được kiểm trực tiếp: 149.440 primitive ngoài 80 m, 123 bucket đường/vỉa hè.
Đây là proof lịch sử được cung cấp, không phải golden tái sinh từ HEAD. Test chỉ dùng đường dẫn trong repository.

## Bất biến giữ nguyên

- Allowlist đúng `[104,406,407,590,591,592,593]`; giữ độ dài mảng và mọi hash ROADS_DT không được duyệt.
- Toàn bộ ánh xạ `si` phải khớp, kể cả vị trí có thể bị retire; không nén/bỏ slot.
- Mọi export không thuộc năm bảng đường vẫn khớp lịch sử.
- BRIDGE_WAYS/STREETS/INTERSECTIONS/MEDIANS giữ độ dài; từng entry đổi vẫn phải có giải thích hình học cục bộ bằng `nearBuffer(...,80)` như test gốc.
- Tile 450 m vẫn lấy mẫu bước 15 m với ngưỡng 95 m; kiểm union tile cũ/mới để bắt cả thêm/xóa.
- Primitive có **bất kỳ** đỉnh nào ngoài `nearBuffer(...,80)` được đưa vào bucket tile/kind.
  Giữ full hash mọi thuộc tính, sắp xếp không dedupe; so count và SHA-256 của `JSON.stringify(hashes)` trên union bucket không rỗng cũ/mới.
- Pin outer gốc vẫn so chính xác multiset của mọi primitive có bất kỳ đỉnh nào ở bán kính **>1550 m**, kể cả bucket rỗng.
- Hai capture cùng nguồn trùng toàn bộ tables và primitive hashes. Checker không làm thay đổi dữ liệu/proof được truyền vào.

## Controls dùng cùng checker

| Đột biến/đối chứng | Kết quả và invariant |
| --- | --- |
| Chỉ đổi hash nguồn nhà ngoài | PASS; hash lịch sử vẫn giữ nguyên |
| Dịch đường chưa duyệt / hoán đổi slot | FAIL `unapproved ROADS_DT[0]` |
| Bỏ entry đường chưa duyệt | FAIL `ROADS_DT length` |
| Đổi từng chỉ số trong bảy chỉ số được duyệt | PASS; thêm chỉ số thứ tám vào allowlist bị từ chối |
| Đổi/null si tại 0/406/407 hoặc bỏ slot 406 | FAIL `roadnet si must be retained even for retired entries` |
| Đổi từng export không phải đường | FAIL `non-road export` |
| Đổi từng bảng phụ đường ở xa / đổi độ dài | FAIL `<name>[0] outside repaired ways` / `<name> length` |
| Dịch, đổi normal, thêm, xóa, nhân đôi triangle đường/vỉa hè ngoài 80 m trong tile chạm buffer | FAIL `outside 80 m primitive multiset` |
| UV/aSurf/aZeb/position-Y 1 mm ngoài 80 m | FAIL cùng multiset; không làm tròn hash |
| Thay một hash bằng bản sao hash khác, tổng count không đổi | FAIL cùng multiset; giữ multiplicity |
| Bucket mất / bucket mới có primitive | FAIL cùng multiset; fixture nhỏ dẫn xuất từ hàng capture thật để tách riêng luật union khỏi outer pin |
| Thuộc tính primitive >1550 m đổi | FAIL `outer primitive pin beyond 1550 m` |
| Tile xa đổi / mất / xuất hiện | FAIL `unexpected changed tile` |
| Thay UV triangle thật hoàn toàn trong 80 m, giữ các triangle hàng xóm | PASS cho đường và vỉa hè |

Controls mesh dùng bản sao nhỏ của geometry capture thật rồi gọi lại `primitiveTable` cho tile ảnh hưởng.
Triangle sát biên có cả đỉnh trong/ngoài 80 m và tất cả đỉnh trong 95 m, nên allowance tile không che được vi phạm primitive.
Không chạy generator, không sửa dữ liệu nhà để chế tạo control. Log ghi invariant từ chối từng mutation.

## Red/green và kiểm thử

Snapshot BASE riêng chỉ chứa 25 Git blobs trong import closure cần thiết (4.782.254 byte),
cộng regression hành vi. Production imports và vendor đều resolve trong snapshot; không checkout/reset repo chung,
không chép cả repo/assets. Mọi subprocess do NX37 thêm đều có cwd và timeout hữu hạn.

```bash
timeout 140s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='NX37 behavioral' tests/net/nx37_road_scope.test.mjs
```

Chạy trong snapshot BASE: exit 1, đúng assertion buildings ở test E3 gốc dòng 12
(`6bdec776…` khác `4d801ecb…`); hai test tile/outer còn lại PASS. Không lỗi import/setup/helper.
Runner con gỡ các biến `NODE_TEST_*` kế thừa và buộc xác nhận 3 test đã chạy/0 skip để tránh xanh giả do filter cha.
Lượt runner đầu chưa cách ly filter được giữ riêng trong `initial-runner-filter-red.log`, không dùng làm bằng chứng red.

```bash
timeout 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx37_road_scope.test.mjs tests/net/traffic_cd12c_mapdata_scope.test.mjs
```

Green: **45 PASS, 0 FAIL, 0 skip, 0 TODO**, exit 0 (`green.log`, `green.exit`);
nguồn cuối được kiểm lại trong `green-final.log`/`green-final.exit`.
Lượt đầu 36/37 có lỗi tên trường `p` trong control mới; đã sửa đúng `pts`, giữ log `initial-green.log`.
Provides được chứng minh bởi test
`NX37 Provides: exported synchronous assertRoadScope is called by the existing capture test`:
assert regex `^export function assertRoadScope\b` với cờ `m`, import/call helper thật và kiểm lời gọi trực tiếp trong test capture gốc.

```bash
timeout 180s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --json --no-cache
timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --run --no-cache --concurrency 1
```

Preflight exit 0, `full=false`, chọn 27/1248 test files. Dòng nguyên văn:

```text
TEST_SELECT_INFO base=18be083753a90fba794aab4406f1d560bf6fe07d changed=8 selected=27/1248 full=no graph_ms=2299 parsed=3750 reparsed=3750
```

Selector hoàn tất tuần tự, exit **1** (`selector-run.log`, `selector-run.exit`):

```text
TEST_SELECT_INFO base=18be083753a90fba794aab4406f1d560bf6fe07d changed=8 selected=27/1248 full=no graph_ms=1609 parsed=3750 reparsed=3750
TEST_SELECT pass=239 fail=56 files=27 ms=633179 skip=17
```

10 tệp có lỗi: a12_n2_split, a1_release_guard, a2_npc4_textures, e10_hermetic_census,
gfx_ktx2, pages/build_pages, pages/rel2_release_blockers, v2/g3a_isolation,
v2/g3c_isolation, v2/nx21_port_isolation. Có 54 tên lỗi khác nhau; G3a/G3c được gọi cả trực tiếp lẫn qua NX21.
Nguyên nhân thấy trên lượt selected gồm thiếu package xử lý ảnh và esbuild, census host path cũ của nk1b,
đường dẫn Windows bị lặp ổ đĩa và probe NX21 đưa đường dẫn `C:` chưa chuyển thành file URL cho ESM.
Không sửa các nguồn ngoài WRITE để che lỗi môi trường/legacy.

Replay các tên lỗi trên BASE dùng snapshot riêng 2.378 tệp/45.821.378 byte:
closure import/read cần cho census E10 (đọc nguồn test), KTX2 (đọc nguồn js/vendor), graph/producer NX21 và release/image tests.
Không chép cây assets hoặc cả repository. Git metadata/index riêng ghim HEAD đúng BASE,
đọc object có sẵn qua alternates; không checkout/reset hay sửa index/ref của repository chung.
Replay exit 1; **54/54 tên lỗi** trùng BASE, `missing=[]`, `extras=[]`.
Các chữ ký thiếu package ảnh/esbuild, nk1b host path, ENOENT và NX21/Windows ESM đều có ở cả hai phía.
Chi tiết theo từng tên tại `selected-base-comparison.json`, lệnh/cwd/timeout trong
`baseline-selected-command.json`, raw tại `baseline-selected.log`; runner:

```bash
timeout 1000s node C:/Users/Admin/hp-world-work/jobs-out/NX37/evidence/replay_selected_failures.mjs
timeout 30s node C:/Users/Admin/hp-world-work/jobs-out/NX37/evidence/compare_selected_failures.mjs
```

Comparator exit 0: không có lỗi selected mới do NX37. Giới hạn vẫn là môi trường/legacy đã nêu,
gồm assertion login dry-run dùng stub của release test; không gọi đăng nhập/phát hành thật.
17 skip thuộc các test chọn thêm có điều kiện môi trường; 45 test tập trung không có skip/TODO.
Không chạy full suite.
Preflight cuối trên cả 9 tệp đổi cũng exit 0, `full=false`, đúng cùng 27 tệp đã chạy:

```text
TEST_SELECT_INFO base=18be083753a90fba794aab4406f1d560bf6fe07d changed=9 selected=27/1248 full=no graph_ms=1908 parsed=3750 reparsed=3750
```

## Admission, phạm vi và giới hạn

Đã kiểm mọi REQUIRES bằng JS RegExp cờ multiline, cùng Provides/allowlist trong test mới.
Syntax 3/3, `git diff --check` và brand scan mọi tệp đổi qua export `brandHits`/`scanBrandText` đều đạt.
Brand scan ban đầu bắt từ tiếng Anh trong tên control; đã dùng chữ số `7`, không thêm ngoại lệ vào bộ quét.
Tự kiểm acceptance chi tiết, lệnh/exit/evidence cho từng mục: `C:/Users/Admin/hp-world-work/jobs-out/NX37/evidence/self_review.md`.
Admission gốc còn nguyên: `HOSTQ_DONE NX35 rc=0 STATUS: GO 18:29`, `DEPS_OK NX37 18:30 (; depsd)`,
`deps.json` có `NX37: []`, queue vẫn yêu cầu `^DEPS_OK NX37 `.
NX35 chỉ là khóa tuần tự laptop, không tạo phụ thuộc API/merge.

Chỉ sửa ba tệp test/helper, fixture `tests/fixtures/nx37/**` và báo cáo này.
Không sửa runtime/generator/capture tool/CI/daemon/control-plane hoặc KNOWLEDGE.md.
Không dùng browser/GPU, không cài/tải package, không push/deploy/subagent. `diag` không áp dụng vì không sửa world/render.
Đã đọc CLAUDE.md và các bài học E3/E3b/8e: không đổi pin để che drift; tách nguồn lịch sử khỏi dữ liệu tác vụ khác;
không coi chứng cứ CPU là kiểm chứng GPU.
Nguồn capture lịch sử không nằm trong attachment; kiểm trực tiếp integrity/provenance của proof được cấp và parity capture hiện tại,
không tuyên bố đã chạy lại nguồn lịch sử r160 từ attachment hoặc kiểm hình/perf.

## Đề xuất append KNOWLEDGE.md cho tích hợp tuần tự

```markdown
## NX37 (2026-11-10)

- E3 road-scope dùng snapshot đường lịch sử 208ebdba1; hash buildings_real là provenance đầu vào lịch sử, không khóa byte mọi tác vụ nhà về sau.
- Giữ allowlist [104,406,407,590,591,592,593], độ dài/slot ROADS_DT, si kể cả retired, export ngoài đường, giải thích hình học bảng phụ và pin >1550 m.
- Tile 450 m/bước15 m/ngưỡng95 m chỉ định vị tile; primitive vẫn bị khóa ở80 m. Chọn ANY đỉnh ngoài80 m, so count + SHA256(JSON.stringify(sorted full hashes)) theo union bucket, không dedupe/round. Proof ngoài80 m lịch sử gồm149440 primitive/123bucket.
- Regression hành vi replay trong closure BASE riêng phải đỏ ở gate buildings thật; runner con bỏ NODE_TEST_* kế thừa và chứng minh ba test E3 đã thực thi. Controls sửa bản sao mesh capture thật, không chạy generator hoặc cập nhật golden HEAD.
```

STATUS: PARTIAL: đang hoàn tất selector và tự kiểm cuối
