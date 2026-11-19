# FLAGGAME — Nâng cờ sân THPT Ngô Quyền

Base: `0e29e30c22e5b8a7ae46668c8583d76c5edd4c20` (hotfix line). Nhánh: `mac/FLAGGAME`.

## Thay đổi

| Đại lượng | Trước | Sau |
| --- | --- | --- |
| F1 `height_m.top_model` | 11 m | 17 m |
| F1 `top`, SITE `flagpole.h` | 11.4 m | 17.4 m |
| Chân cột / collider | 0.8 m / r=0.4 m | Giữ nguyên |
| Bán kính thân dưới / trên | 0.06 / 0.045 m | 0.075 / 0.05625 m |
| Cờ động: rộng × cao | 1.62 × 1.08 m | 2.4 × 1.6 m |
| Cờ tĩnh: rộng × cao | 1.5 × 0.99 m | 2.4 × 1.6 m |
| Biên độ sóng | 0.085 m | 0.119 m (×1.4) |
| Đáy cờ động khi kéo hết | 10.215 m | 15.65 m trên sân |
| Hành trình / thời lượng kéo | 8.215 m / 240 giây | 13.65 m / 240 giây |

Giữ quan hệ 0.4 m giữa mốc mô hình và cao độ dựng như yêu cầu. Cờ mới vẫn tỷ lệ 3:2; sao tăng theo vải; hai mặt vải và vật liệu tự sáng giữ nguyên. Toàn bộ lá cờ khi kéo hết cao hơn nóc 13.1 m ít nhất 2.55 m.

`lm/kit.js` trước đây không có tham số bán kính, nên thêm `shaftScale` và `clothHeight` với mặc định giữ nguyên. Chỉ F1 truyền kích thước mới. Không thêm đầu cột, tam giác, draw call hoặc collider. Kiểm tra `yard/acts.js`: chào cờ chỉ dùng hướng x/z, không có pitch/height cũ cần sửa. Không đổi phụ đề/nội dung.

Vùng ẩn cờ tĩnh theo `h - .15 - 1.6` và rộng 2.4 m; kiểm tra màu và đuôi index vẫn được giữ. Khi tắt sự kiện hoặc rời vùng, cờ tĩnh được trả lại đúng draw range. Không cần dời dây trang trí: toàn bộ hình chiếu của vải/thân cột qua hành trình kéo cách cả hai dây hơn 0.4 m; tán cây theo plan cách xa hơn vùng quét 2.6 m.

## Hình học và phạm vi

- Campus T1: 8847 tam giác, 6 draw calls; T3: 23585 tam giác, 6 draw calls, bằng base.
- F1 giữ 36 tam giác: 12 thân cột, 4 vải đỏ, 20 sao; cờ động T1/T3 giữ 72/512 tam giác.
- Băm toàn bộ đỉnh/màu/normal/UV ngoài F1 và toàn bộ colliders/solids/terraces khớp base ở cả hai tier; kiểm tra trong `tests/nq/flaggame.test.mjs`.
- Helper `flagpole` mặc định vẫn có hash geometry `31c464e4052c015652632b94cea207bd8f9a255d8489834d2a90401432016370` như base.
- `js/main.js` giữ 1798 dòng; không sửa CSS, content, drum, protocol/server hay dữ liệu sản xuất.

## Test oracles updated

Tất cả thay đổi sau dựa trên quyết định FLAGGAME của chủ dự án ngày 19/11: model 17 m, runtime 17.4 m, vải 2.4 × 1.6 m, thân ×1.25. Không bỏ test hay nới assertion ngoài thay đổi này.

| File:line | Trước → Sau / nguồn gốc |
| --- | --- |
| `tests/nq/nq00_contract.test.mjs:98` | SITE height 11.4 → 17.4; chân và collider vẫn ghim như cũ. |
| `tests/nqcampus_clock_opposite.test.mjs:86` | 11.4 → 17.4; hướng trước nhà đồng hồ, lệch trái và r=0.4 giữ nguyên. |
| `tests/nq/nq11_yard.test.mjs:191` | Bán kính tìm góc cờ 2 → 2.5 m; vẫn đủ đúng 8 góc phát ra. |
| `tests/nq/nq11_yard.test.mjs:195` | Hình chữ nhật độc lập y=12.26..13.25 → 17.65..19.25; cạnh dài 1.5 → 2.4 m; epsilon 1e-6 chỉ xử lý Float32 ở mép vải trùng nhau. |
| `tests/nq/nqflagfix.test.mjs:26` | Census tìm vải: bán kính 2 → 2.5 m, đáy từ ground+9 → ground+15.6. |
| `tests/nq/nqflagfix.test.mjs:65` | Fixture cờ hợp lệ y=12 → 18; các fixture sai và kiểm tra phục hồi giữ nguyên. |
| `tests/nq/nqflagfix.test.mjs:103` | Đáy cờ khi kéo hết 10.215 → 15.65, midpoint tính tương ứng; gather vẫn 2. |
| `tests/nqcampus4_layout.test.mjs:57` | Byte replay khảo sát chỉ hoàn nguyên đúng một bản F1 đã duyệt (17/17.4 → 11/11.4), rồi so toàn tệp với generator như trước. |
| `tests/nqcampus4_layout.test.mjs:82` | Dải cao F1 10.7..11.8 → đúng 17.4 ±0.02 m. |
| `tests/schoolpack/sp_nq_drift.test.mjs:40` | Snapshot khảo sát vẫn ghim h=11.4; so runtime với đúng override h=17.4, tất cả trường khác vẫn bằng snapshot. |
| `tests/pages/rgclean3j_slice.test.mjs:84` | Hash kit `b3384002d7192817abce7bffbe535882075d67263118bdf05c4e8d57c1fd536b` → `a19ca5eaa092376d04f24691bf25d5d5dcfc891653b5edca27ffa524e523e456`. |
| `tests/hf1811_repin_provenance.test.mjs:36` | Bổ sung đúng ba phép hoàn nguyên khối FLAGGAME; sau đó vẫn hoàn nguyên HFF và so hash nguồn đã duyệt `4fe5734e…e50a3`. |
| `tests/park1_world.test.mjs:70` | Ghim kit đọc từ Git `b3384002…f536b` → `a19ca5ea…3e456`; vẫn kiểm hash input cũ, mọi tệp khác giữ ghim cũ; provenance chính xác ở `hf1811_repin_provenance`. |

## Kiểm thử

- Hồi quy mới `tests/nq/flaggame.test.mjs`: branch **7 pass / 0 fail**, base **2 pass / 5 fail** ở cả `node --test` và `node --import ./tests/net/register.mjs --test`. Những ca đỏ trên base là kích thước/chiều cao cũ; các ca bảo toàn vẫn xanh.
- `tests/nq/nq11_yard.test.mjs`, `tests/nqcampus4_layout.test.mjs` và provenance đã được kiểm lại sau sửa.
- Kiểm tra cú pháp ESM cho mọi JS/MJS sửa bằng `node --input-type=module --check < file`; diff kiểm với `core.whitespace=cr-at-eol` để giữ CRLF của fixture có sẵn.
- Không chạy full suite. Lượt chọn theo 6 tệp runtime kéo 948/2203 tệp vì kit dùng chung. Theo giới hạn không chạy lượt 53 phút, danh sách 88 tệp tham chiếu trực tiếp + tệp được task nêu được đưa qua selector; selector mở rộng thành 172 tệp (có browser test chạy headless).
- Lệnh selector: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0e29e30c22e5b8a7ae46668c8583d76c5edd4c20 --files-from E/regression-files.txt --run --concurrency 1 --test-timeout 600000`.
- Các test browser được selector chọn đã chạy headless, gồm `tests/nq/nqfix3_layout.test.mjs`, `tests/nq/nqpolish2_layout.test.mjs`, `tests/nqtail1_caption.test.mjs`; không dùng kết quả layout này làm bằng chứng GPU.

```text
TEST_SELECT_INFO base=files changed=88 selected=172/2204 full=no graph_ms=790 parsed=6023 reparsed=7
TEST_SELECT pass=1722 fail=37 files=171 ms=1771024 skip=18
```

Đây là dòng nguyên bản của lượt selector trước khi cập nhật các ghim còn sót (`nqcampus4_layout`: 3 ca; `sp_nq_drift`: 1 ca; `park1_world`: 2 ca). Kết quả chạy lại bản cuối và đối chiếu base được tách riêng bên dưới. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: kiểm tra `/proc` không phù hợp macOS; laptop CI chạy lại trên Linux.

Kết quả cuối sau sửa ghim:

- **91 tệp × 2 chế độ = 182 cặp tệp/chế độ**: 86 tệp đạt cả hai; 5 tệp còn lỗi base/env giống bản gốc (a10, CENTRALSTRIP, NQFLAGFIX, NQGATE1FUFU, WORLD1). Không có lỗi mới còn lại.
- Ba tệp đỏ do ghim thuộc FLAGGAME (`nqcampus4_layout`, `sp_nq_drift`, `park1_world`, tổng 6 ca trong selector ban đầu) đã chạy lại xanh cả plain và preload. Các ghim campus geometry/4b/4c, `nx142_lm_budget`, `lm/nhaken2g_caps`, `nq11_yard`, hợp đồng SITE và provenance cũng đạt.
- 14 tệp lỗi còn lại trong selector đã đối chiếu với pinned base; thêm CENTRALSTRIP từ rà tham chiếu cũng có cùng lỗi trên base. Các lỗi này được giữ nguyên theo MAC TEST RULE.
- `E/validation-summary.json` ghi đủ 182 kết quả và liên kết log; bản sao tại `jobs-out/FLAGGAME/validation-summary.json`. Lệnh mỗi tệp: `timeout 600 node --test <file>` và `timeout 600 node --import ./tests/net/register.mjs --test <file>` (kèm reporter khi lưu JSON).
- Checkout đối chứng dùng archive của pinned base, Git object alternates và cùng liên kết dependency máy chủ. NX07 được chạy lại sau khi đồng bộ dependency; chỉ còn đúng hai lỗi Linux supervisor như nhánh. Không thay runtime của base.

Các kết quả và log theo tệp nằm trong `E/dual/`, `E/base-comparison/`, `E/final-rechecks/`, `E/oracle-reference-checks/`, `E/dependency-rechecks/`. Lượt bổ sung kiểm cả các tham chiếu tới test ghim: `centralstrip_integration`, `thcsnq1_provenance`, `cifix103_rgclean3j_oracle`. Mọi tệp chạy tuần tự với timeout; không chạy full suite.

### Base/env

Các lỗi còn lại không phát sinh từ FLAGGAME; không sửa assertion của tính năng khác. Đối chiếu bao gồm lỗi bên trong các tiến trình test con, không chỉ exit code ngoài.

| Tệp | Lỗi quan sát trên cả branch và base |
| --- | --- |
| `tests/a10_lm_night.test.mjs` | Hash `spire`/`roseWindow` khác fixture nhưng branch = base; hash helper cột cờ mặc định vẫn khớp. |
| `tests/e10_hermetic_census.test.mjs` | Census báo input của `tests/nq/drum2_motion.test.mjs` chưa có environment gate, giống base. |
| `tests/nq/nqflagfix.test.mjs` | Tam giác T1 8847 thay vì ghim cũ 8851; T3 23585 thay vì 23621; cả base và branch cùng số. |
| `tests/nq/nqgate1fufu.test.mjs` | Ghim số tam giác cũ T0/T1/T2/T3: 8793/8847/20097/23585 thay vì 8797/8851/20133/23621, giống base. |
| `tests/nqo/nqoc_build.test.mjs` | Fixture runtime thiếu `remoteSoleMatrices`, cùng lỗi ReferenceError trên base. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Supervisor Python yêu cầu Linux `prctl`, không có trên Darwin. |
| `tests/pages/build_pages.test.mjs` | Cùng ghim byte ảnh `assets/art/cde/D_portrait_man_ga.webp`: 10650 so với 42648; các ca khác xanh. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | Oracle con báo `exactly one reviewed sign include`, 0 thay vì 1, giống base ở cả chế độ con. |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | Các replay RGCLEAN3b/3d cùng lỗi `exactly one reviewed sign include` trên base. |
| `tests/pages/rgclean3b_slice.test.mjs` | Cùng ghim include cũ: 0 thay vì 1. |
| `tests/shuttle/a_manifest.test.mjs` | Replay manifest cùng ghim include cũ: 0 thay vì 1. |
| `tests/v2/nx07_migration_scope.test.mjs` | Supervisor yêu cầu Linux `/proc` + `prctl`; chạy lại đối chứng với cùng dependency máy chủ, không giữ lỗi thiếu PGlite của checkout sơ bộ. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Bốn ca lifetime có cùng lỗi readiness/Linux supervisor trên base. |
| `tests/world1_ridge_dragons.test.mjs` | Preload: hash Chùa Dư Hàng khác fixture nhưng bằng base; plain: cùng thiếu resolver package `three` ở test cũ. |
| `tests/centralstrip_integration.test.mjs` | T1/T3 cùng ghim updater cũ: thực tế 19, expected 18 trên cả base và branch. |

## Bằng chứng GPU đóng gói

- Đóng gói an toàn: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`.
- Base ở `E/dist-base`; bản sửa runtime commit `f53d023b4` ở `E/dist`: 4641 tệp, 1374.2 MB. Exit 2 chỉ do cố ý dùng `/usr/bin/false` cho kiểm đăng nhập; build hoàn tất. Không đọc thông tin đăng nhập, không phát hành.
- Lệnh chụp: `timeout 2400 node tools/qa/gpulock.mjs run --timeout-sec 1200 -- node E/capture.mjs --dist --full` (thêm `--before` cho base; TMPDIR của job).
- Chrome headless qua `tools/qa/gpulock.mjs`, renderer **ANGLE Metal Renderer: Apple M5 Ultra**; PC `qaTier=3`, phone `qaTier=1`, touch/mobile context 430×932 DPR2.
- Ảnh trong `/Users/macstudio/hp-world-work/jobs-out/FLAG_SHARED/`; trình so sánh `INDEX.html`. Có before/after từ cổng chính, hàng chào cờ, cổng phụ, trên cao; ngày/đêm; event bật/tắt; kéo cờ bottom/mid/top ngày/đêm.
- Receipt JSON ghi tier thực, renderer, phase/tPhase, vị trí cờ, draw range, lỗi trang và ảnh. Cờ cao hơn mái ở cả hai tier; sao và vải đọc được ban đêm. Không có lỗi trang hoặc HTTP asset lỗi trong bản đóng gói; ba console `ERR_FAILED` mỗi boot do chặn mạng ngoài localhost được ghi riêng.
- Cặp PC đầu tiên là source preview, được thông báo lúc **12:46:10 UTC (19:46:10 Việt Nam)** trong `jobs-out/PROMO_SHARED/FLAGGAME_NOTE.txt`; hai đường dẫn `before_t3_event_main_gate_day.png` / `after_t3_event_main_gate_day.png` sau đó được thay bằng ảnh dist cuối.

88 ảnh PNG đã kiểm chữ ký/kích thước/hash; 8 lượt boot cuối từ dist đã đối chiếu: 0 page errors, 0 HTTP asset errors. Receipt tổng hợp: `jobs-out/FLAG_SHARED/FLAGGAME_PROOF.json`. Toàn bộ 44 ảnh before và 44 ảnh after được chụp bằng cùng script cuối từ hai cây dist với `sourceOverrides=[]`; metadata xác nhận camera của 32 cặp góc nhìn thường giống nhau; 12 cặp kéo cờ dùng cùng nhánh camera trong script. Các receipt sơ bộ được loại khỏi bộ chứng cứ đóng gói cuối; riêng before sơ bộ từng có HTTP override mã nguồn gốc. Các ảnh phone được chỉnh góc QA để giữ cờ ngoài vùng che của HUD; cả before và after dùng cùng góc. Góc cổng phụ dùng đúng trục SITE.sideGate, camera y=18 m tuyệt đối (16 m trên sân), FOV 40: vị trí thấp bị dãy nhà Bắc che nên ảnh thấp không được dùng làm bằng chứng nhìn thấy cờ.

## Commit

- `f53d023b4` — nâng cột/cờ, đồng bộ event và static, hồi quy và provenance.
- `f3f371494` — cập nhật ghim bản vẽ F1, giữ replay nguồn khảo sát.
- `ff2b567e3` — cập nhật ghim schoolpack và PARK1 với provenance; không đổi runtime.
- Báo cáo được commit riêng sau các commit mã/ghim; tra bằng `git log -1 -- docs/FLAGGAME_REPORT.md`.

## Incidental

Không có chỉnh sửa census/registry ngoài phạm vi. Báo cáo được sao giống nhau vào `docs/FLAGGAME_REPORT.md`, `E/FLAGGAME_REPORT.md` và `jobs-out/FLAGGAME/FLAGGAME_REPORT.md`. Không commit thư mục E; không push/deploy/release.

STATUS: GO
