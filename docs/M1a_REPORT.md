# M1a — Đồ Sơn: dữ liệu OSM ĐT.353 và bộ sinh hộp xám

Hoàn thành 11 tệp mới trong WRITE_SET trên nhánh `mac/M1a`. Bộ trích OSM, package có nguồn ODbL, generator, contract và test đã sẵn sàng cho M1b. Không thêm content cells vào repo. Code/địa hình/runtime hiện hữu giữ nguyên.

Base ghim: `77b6e52823e7a09ec815877838a1ef96e44b1b7a` (HEAD lúc bắt đầu; merge D9I). Evidence E = `/Users/macstudio/hp-world-work/jobs-out/M1a`. SHA commit bàn giao nằm trong `E/commit.txt`; báo cáo trong repo và `E/M1a_REPORT.md` giống byte. KNOWLEDGE.md chỉ đọc; bài học được giữ ở cuối báo cáo này.

## API và định dạng

- `tools/data/doson_osm.mjs`: `DOSON_AOI`, `DOSON_CUT` (đóng băng cả pos), `toXZ`, `extractDoson({roads,coast,hw=null})`, `readDosonOsm(file)`. Import không I/O; CLI main-guarded, trích và kiểm byte bằng `--check`.
- `tools/gen_doson.mjs`: `export async function generateDoson({osm,csv=null,d9Dir,sectorsFile,out})`. Chỉ ghi thư mục rỗng ngoài repo; không import gen_cityx. Three đăng ký loader khi generate.
- Package `hp.doson.osm/1`: 122 way đường (43 p, 79 s), 16 mảnh coast thuộc 15 way; AOI [3000…15500,7000…22500] ∩ r ≥ 9900, điểm 0.1 m, whitelist c/lanes/oneway/bridge/layer. Không có name/ref/brand.
- `hp.doson/1` manifest và `hp.doson.cell/1`: corner = key·450, int16 cm 30×30/15 m, mesh Float32 position/normal, optional mesh rỗng được bỏ; buildings[] hoặc record sáu phần tử. CITYX worker gốc giải mã trực tiếp được.
- Chi tiết cell-set, band widths, family defaults/quotas, rejections và seam: [M1_CONTRACT.md](doson/M1_CONTRACT.md).

## Số đo từ snapshot được cấp

| Hạng mục | Kết quả |
|---|---:|
| OSM gzip | 19,040 B (giới hạn 1 MiB) |
| Cells | 107 |
| Hai lần sinh | 108/108 tệp giống byte |
| Corridor start | [4780, 8792], sai lệch 0 m |
| Fallback / single / no OSM | 0 / 0 / 0 m |
| Seam keys | 10,19; 11,18; 11,19; 9,19 |
| pendingStubM, owner M1d | 7.635047698 m |
| Toàn bộ mesh vertices | 654,642, min r = 10000.001600435 m |
| Ground samples / masked | 96,300 / 2,316 |
| Triangles | 218,214 |
| Decoded mesh buffers | 15,711,408 B |
| Tổng cell gzip | 3,767,982 B |
| Calls/cell, snapshot không CSV | tối đa 2; có nhà fixture ≤ 3 |
| Separation samples | 20 S1–S4 + 10 S5–S6, không bỏ mẫu |
| Max separation error từ mesh lane edges | 0.000621222 m |

Giữ 19.5 m ở S1–S4, 11.5 m ở S5–S6, blend 50 m [7975,8025]; carriageway gần cut qua đúng cut rồi blend 100 m. Cả hai way OSM đã match được thay, không vẽ trùng. Những mẫu separation dùng đỉnh lane-edge thật, kiểm cả lane width 7.0/6.5 m và ground + 0.06, không chỉ tin metadata. `separation.tsv`, `cells.tsv`, `generated-check.json` ghi đủ dữ liệu.

Max khoảng cách generated centreline → OSM polyline theo section (finding, không phải gate buộc độ tách thô OSM):

| Section | Max m | Fallback m |
|---|---:|---:|
| ds_s1_fringe | 1.113919 | 0 |
| ds_s2_fields | 1.006941 | 0 |
| ds_s3_industrial | 1.174774 | 0 |
| ds_s4_resort | 2.231575 | 0 |
| ds_s5_town | 5.955831 | 0 |
| ds_s6_seaside | 2.774185 | 0 |

`osm_dev.tsv` lưu cùng kết quả. Không có kết luận VRAM/FPS/visual hay đo GPU; byte/call/triangle ở đây là chi phí hình học CPU.

## SHA-256

| Artifact/source | SHA-256 |
|---|---|
| osm.json.gz | `f33bcf7a9c89455b583c37cf23d8fb6fa3e36b8130c33da15bd42978cffcf0a3` |
| SOURCE.json | `381e8c328e99332ae671a270700d91890aff2fea1523cafae0dfa2a4d94327bf` |
| doson_osm.mjs | `526540a19830c71f812fe939a3902005cd77627989b00f561776977df66e4103` |
| gen_doson.mjs | `df3ad0b9c0979305d3f072766a5c39911984446e0fe8b22bb574babe7b88676a` |
| run1/run2 manifest | `9e04585213e9ed5b9dcb9dcbc64ab75f563e7eb564ec4bcf603656cd64177028` |
| Sorted inventory (108 files) | `4d3280e1a1bf82613d78e6798294ec3a886a34e53aad8e9ecb6be242438ac72c` |

Ba input đính kèm đạt byte count + SHA trong MANIFEST: `attach_check.json`. SOURCE nguyên byte: `9beb95908eb8de30e3a89184736dae1b005509615ceed4b56e1b1f250da6285c`; roads: `7b7c48a858ace80d65faf6433402b50bddd8965e545555af02f82e3155ce8eff`; coast: `05969055868ac5e8ef63cba27cba93ee89b65d31f34b49454e457491511e2fe4`. Timestamps OSM 2026-07-15 16:18:58Z / 16:14:57Z. Manifest băm riêng cả corridor.json, cross_sections.json, kits_coastal.json, sectors và các nguồn mã trực tiếp; xem `input-stats.json`, `run1/manifest.json`.

## A0–A6

| Gate | Kết quả và evidence |
|---|---|
| A0 | PASS: CLAUDE/KNOWLEDGE và D9 §1–§3, §12 đã đọc; 13 source REQUIRES/REQUIRES_NOT trên git show BASE, 3/3 attachment checks. requires.json, attach_check.json. Không đọc/tạo final_gate.log. |
| A1 | PASS: census trước code = 0 dòng; census.txt. |
| A2 | PASS: test FIRST trước implementation 0/9, first error chính xác “M1a corridor start off cut point by NaN m”; base-red.log. Test cuối trên detached BASE 0/14, 0 skip, cùng first error; base-red-final.log. Candidate plain và preload đều 14/14, 0 fail/skip; m1a-green.log, m1a-preload.log. |
| A3 | PASS: CLI extraction, canonical check và raw-input re-extraction check; extract.log, extract-check-final.log. Hai CLI generate + verify_generated.mjs đạt mọi gate, run1.log/run2.log, run-shas.json, generated-check.json, separation.tsv, osm_dev.tsv, cells.tsv. |
| A4 | PASS: chỉ 11 additions; mapdata Git blob trước/sau = 6c9721f6a6aec19dde93b2d2b669354a63f6c8d0; 1468 Pages paths và refused=0 giống trước/sau; changed ∩ STREET_PLAN_SOURCE_PATHS = ∅. flagoff.txt. |
| A5 named | PASS: đúng sáu regression files: 45/45, 0 fail/skip; regression.log. Brand + hai i18n --ci exit 0; brand.log, i18n-js.log, i18n-content.log. i18n JS vẫn báo 9071 finding lịch sử, content 167 finding lịch sử; runtime/content không đổi. |
| A5 selected | Thực thi 68 files được chọn theo từng file đổi, với 17 lỗi base/env giống BASE, 0 lỗi M1a; chi tiết dưới đây. |
| A6 | PASS: 6/6 Provides, changed + untracked trong WRITE_SET, NEW FILES ONLY; provides.json, flagoff.txt, git diff --cached --check. Incidental: không có. |

Nhóm regression chỉ định chạy bằng:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_prep_common.test.mjs tests/cityx_data.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/pages/rel2_release_blockers.test.mjs
```

Plain: `node --test --test-concurrency=1 tests/doson/m1a_doson.test.mjs`; preload thêm `--import ./tests/net/register.mjs`. Tệp test bắt đầu bằng await import register, chỉ import repo động sau đó. Fixture tự làm có CSV 24 rectangle, 20 đạt; radius/carriageway/width/water mỗi loại 1, invalid/outsideCell 0. Kiểm name vắng trong byte output, quota family, base ds_*, tường hướng ra ngoài, union overlap, fallback khi thiếu từng carriageway, CLI main guard/check và worker decoder nguyên gốc.

## TEST_SELECT và ngoại lệ FULL

Lệnh --json --base `77b6e52823e7a09ec815877838a1ef96e44b1b7a` --no-cache trả FULL vì fixture mới được 43 test quét (>40); `selection.json`, `selection-info.log`. **SELECTOR_FULL_SKIPPED**: task cấm full suite. Không chạy 1658 tệp.

Dùng đúng graph/reach/modes/name selection của selector đính kèm để lấy từng file đổi; hợp 68 tệp bằng đúng selectedBeforeFull (assert trong select_bounded.mjs). CLI --base pinned --run --no-cache --files-from selector-nonhelper.txt chạy phần full=false 65 tệp; API runTests của cùng selector chạy 3 tệp còn lại (e3b_buildings, ring_prep_buildings, ring_prep_roads). Không sửa selector. `selection-bounded.json` lưu từng file và lý do chọn. Các test có sẵn chạy theo nhóm/preload và chế độ mặc định của selector; Node-only gates riêng không thay chọn hồi quy. Không có phép đo GPU hay browser capture mới.

```text
TEST_SELECT pass=939 fail=16 files=65 ms=1244073 skip=10
TEST_SELECT pass=23 fail=1 files=3 ms=914
```

10 skip có sẵn: 2 opt-in R0_OV/R0_ATTACH chưa đặt và 8 ca thiếu python+Pillow; không cài/tải dependency. Sáu regression chỉ định và toàn bộ test mới không skip.

Cả **17/17 failure** so error message **và assertion diff** sau chuẩn hóa đường dẫn đều giống detached BASE, cùng nguồn test/helper; `base-env.json` có allIdentical=true, 0 mismatch. Theo MAC TEST RULE đây là base/env, không phải lỗi deliverable M1a:

| Existing file | Fail | Base/env và log đối chứng |
|---|---:|---|
| fix2fu_watchdog | 3 | thiếu /proc; base-watchdog.log |
| nx86_mackit_negative_fixture | 4 | thiếu prctl trên Darwin; base-nx86.log |
| v2/i1e_activation | 1 | thiếu /proc; base-i1e.log |
| v2/nx07_migration_scope | 2 | supervisor yêu cầu Linux; base-nx07.log |
| v2/nx75_migration_fixture_lifetime | 4 | startup không held / supervisor Linux; base-nx75.log |
| pages/build_pages | 2 | source-context findings hiện hữu trong js/**, cùng nguyên diff; base-pages.log. Case deploy là --dry-run với stub_wrangler, không tài khoản/triển khai thật. |
| e3b_buildings | 1 | thiếu audit/herokit_keep_v1.json; base-e3b.log |

Không sửa js/** hay tools/source_text_context.mjs, pre_c2c_content.mjs, build_pages.mjs để vượt finding cũ. Các fixture watchdog/I1e bị kẹt vì /proc đã được dọn bằng PID chỉ sau kiểm ancestry của shell phiên này và cwd trong worktree hoặc E: `owned-cleanup.json`, `base-watchdog-cleanup.json`, `owned-cleanup-i1e.json`. Không dùng pkill/killall/port hay tín hiệu theo tên; không tín hiệu tiến trình job khác. Detached BASE được dọn sau đối chứng.

## Khoảng trống bàn giao

- M1b: footprint thật, đường thị trấn, cells phát hành và TIER budgets. Snapshot không CSV có buildings=[] ở mọi cell; không tự đặt nhà.
- M1c: cờ ?doson=1 và runtime tải/worker.
- M1d: stub 7.635047698 m và nghiệm thu seam ≤0.05 m với R2. Generator không đọc/ghi R1/R2 outputs; chỉ đọc sectors đã giao. Không tuyên bố seam nghiệm thu xong.
- Ao/đầm, km posts, dressing, biển/bãi tắm và landmark ở job sau.

## M1a (2026-11-13)

Path50 nằm trên một carriageway, không phải median. Lấy trung điểm hai way OSM rồi regularize độ tách theo band D9; giữ cut bằng dịch chung giảm dần trong 100 m. Khi chỉ way đối diện còn lại, median phải dịch về path50 để tránh sinh một cặp lệch thêm một carriageway. Footprint cần giao với **hợp** road ribbons để chỗ giao/way trùng không đếm hai lần. Test nested phải tự nạp register trước mọi import repo động; bằng chứng pass plain và preload là hai điều kiện riêng. Không cập nhật KNOWLEDGE.md vì write fence của job.

STATUS: GO
