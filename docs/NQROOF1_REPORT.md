# NQROOF1 — mái kín, đúng hình, không mảnh lơ lửng

Base duy nhất: `d5c6fe75638e6e0ab05b855c149c676a40874c8c`, live hotfix line. Nhánh job: `mac/NQROOF1`. Không dùng local noibo. Bản runtime cuối: `efd6a37c5`; commit báo cáo/QA sau đó không đổi runtime.

## Kết quả và hai lỗi chủ dự án báo trước

**D1:** mái gable phụ cũ chạy sai hướng trên mặt mái chính; phần hồi và coping không khớp với giao mái, tạo miếng tam giác trống và những đầu trắng khi nhìn từ phố xuống. Roof builder nay lấy hợp hai mặt mái theo đúng hai đường thung mái, dùng cùng ridge, bỏ mặt chính chỉ trong polygon giao thật. Hồi xây lên tới mái, verge nằm trên mặt hồi. Regression bắn tia độc lập qua mỗi phía giao: đúng một mặt ngói, không khe và không hai lớp ngói chồng.

**D2:** công thức pitch 27° trên hình inset đặt mép ngói thấp hơn trần NQFINAL, nên trần che phần lớn mái; sàn bao quanh chưa hoàn thiện và coping thiếu mặt nối xuống nhà. Ảnh riêng N140/N141 trong folder 3/6 thể hiện parapet quanh mái thấp. Giữ dạng mái inset: mép ngói 8.93 m, ridge/parapet 9.42 m, sàn screed 8.865 m, đường gutter 8 cm, hai mặt parapet và coping gắn liền. Sàn lấy hợp footprint với phần nhà nhô phố 1.6 m, giữ cả các góc cũ để không cắt hụt góc chéo. `buildingInfo.tilePitch` phản ánh hình thực; không đổi `thptnq_plan.js` hay vật liệu chung. Trong góc owner tái dựng, mái nhỏ nghiêng cạnh D2 được định danh là **cổng G2**; ảnh cận `release-after_T3_day_G2_SE.jpg` cho thấy mái gắn với portal và tường, kiểm tra kết nối không có mảnh rời. Giữ mái cổng đúng plan; phần giao D1 sai hướng đã được sửa riêng.

**Lỗi thứ ba là D4**, không phải D7/D8: plan và ảnh riêng N076/N077 cho thấy dãy hai tầng/loggia ngoài phố và đầu hồi Bắc. Mái hiện bao cả `D4.loggia`, có fascia ngoài hàng trụ; slab xám trên hiên trở thành trần phía dưới, đầu hồi được dựng theo đúng mặt mái thay vì một pediment rời trên hip. D7/D8 và các hiên còn lại cũng được kiểm tra toàn footprint, không chỉ phần phòng học.

Không sao chép pixel ảnh tham chiếu, không dùng aerial/satellite chưa được đính kèm. Tài liệu đã đọc: CLAUDE.md, KNOWLEDGE.md, các commit/docs NQFINAL trên base; APPROACH_NQCAMPUS4, plan_v2b, owner_facts, B3_DEPTH_SURVEY và camera attachment. Mọi ảnh xuất ra là render game tại máy job.

## Audit trước/sau theo từng vùng

`jobs-out/NQROOF1/BEFORE_AUDIT.md` đã được xuất trước khi sửa hình học, với D1/D2/D4 đầu bảng và ảnh owner trước. Bảng dưới dùng cùng harness cuối trên base cố định và branch, thay cho các số sơ bộ (harness cuối tách mái phòng bảo vệ khỏi trụ cổng lân cận và bổ sung từng mái nhỏ).

Mỗi ô là **T1/T3**, phần trăm. Lưới số: 0.25 m; raster: camera orthographic 768² trên buffer thật, vật liệu giữ đúng chế độ culling. Polygon kiểm tra lấy từ footprint/hiên và mép mái; giữ giếng trời J1/sân thượng J2 hở có chủ ý. Mỗi vùng còn có top-down và bốn góc 45° trong bản dist, ngày và đêm.

| Vùng | Lưới trước % | Lưới sau % | Raster trước % | Raster sau % | Phát hiện và xử lý |
|---|---:|---:|---:|---:|---|
| D1 | 99.774/99.774 | 99.764/99.764 | 99.776/99.776 | 99.776/99.776 | Giao mái xoay sai trục, mặt hồi và dải trắng nhô lên → hợp hai mái theo thung mái; hồi xây và verge nối kín. |
| D2 | 22.382/22.382 | 100.000/100.000 | 22.394/22.394 | 100.000/100.000 | Ngói xuyên xuống trần, sàn xám trống, vòng parapet rỗng → nâng mép ngói, sàn hoàn thiện và parapet kín cả góc chéo/phần nhô phố. |
| D4 | 69.410/69.410 | 100.000/100.000 | 69.425/69.425 | 100.000/100.000 | Dãy ngoài phố: slab hiên xám, tam giác đầu mái rời → một mái ngói phủ cả loggia và tường hồi Bắc đúng mặt dốc. |
| D3 | 100.000/100.000 | 100.000/100.000 | 99.999/99.999 | 99.999/99.999 | Không có lỗi mái phát hiện; giữ mái/hồi của NQFINAL. |
| D6 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Giữ mái dài, hợp mái đồng hồ, trần và các chỗ nối NQFINAL; kiểm tra lại. |
| D7 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Mái phủ cả hai mặt của footprint/hiên; giữ nguyên hình và trần. |
| D8 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Mái phủ cả hai mặt của footprint/hiên; giữ nguyên hình và trần. |
| J1 | 87.292/87.199 | 100.000/100.000 | 84.468/84.468 | 100.000/100.000 | Ngoại suy mái D7 xuống dưới mép tường → lấy mặt bao trên của mái D7 và mái hông cánh J1; giữ giếng trời. |
| J2 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Giữ mái hông dài, sân thượng hở có chủ ý và chỗ nối tường NQFINAL. |
| S2 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Nằm dưới mái D7; không tạo mái rời mới. |
| S8 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Nằm dưới mái D7; không tạo mái rời mới. |
| S9 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Nằm dưới mái D8; không đổi cầu thang. |
| G1 | 99.370/99.370 | 100.000/100.000 | 98.910/98.910 | 99.999/99.999 | Nắp trụ/coping chọc qua mép mái → mép mái 5.11 m trên coping 5.10 m, ridge 6.92 m giữ nguyên. |
| G1_side_5.875 | 100.000/100.000 | 100.000/100.000 | 99.684/99.684 | 100.000/100.000 | Mái cổng phụ Bắc kín; phần giao bị nắp trụ chính che được xử lý trong mái G1. |
| G1_side_13.325 | 100.000/100.000 | 100.000/100.000 | 99.761/99.761 | 99.999/99.999 | Mái cổng phụ Nam kín; phần giao bị nắp trụ chính che được xử lý trong mái G1. |
| G2 | 100.000/100.000 | 100.000/100.000 | 99.998/99.998 | 99.998/99.998 | Mái cổng và mặt dưới kín, giữ nguyên. |
| G1a | 100.000/100.000 | 100.000/100.000 | 99.999/99.999 | 99.999/99.999 | Mái phòng bảo vệ kín; kiểm tra tách khỏi trụ cổng cao bên cạnh. |
| G1b | 100.000/100.000 | 100.000/100.000 | 99.999/99.999 | 99.999/99.999 | Mái phòng bảo vệ kín; kiểm tra tách khỏi trụ cổng cao bên cạnh. |
| N1 | 99.783/99.783 | 99.946/99.946 | 99.876/99.876 | 99.940/99.940 | Đầu cột 2.60 m xuyên mép tấm 2.50 m → mép 2.65 m, ridge 2.83 m; khép cạnh tấm dày 4 cm. |
| H1 | 100.000/100.000 | 100.000/100.000 | 99.999/99.999 | 99.999/99.999 | Mặt trên đạt, thiếu mặt dưới → bổ sung mặt dưới 10 cm. |
| H2 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Mặt trên đạt, thiếu mặt dưới → bổ sung mặt dưới 10 cm. |
| H3 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Mặt trên đạt, thiếu mặt dưới → bổ sung mặt dưới 10 cm. |
| H4 | 100.000/100.000 | 100.000/100.000 | 99.999/99.999 | 99.999/99.999 | Mặt trên đạt, thiếu mặt dưới → bổ sung mặt dưới 10 cm. |
| D9 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | 100.000/100.000 | Plan là mặt dốc/ramp và parapet, không có mái ngói riêng; bề mặt dốc hiện hữu kín, giữ nguyên. |
| D6_stage_canopy | 100.000/100.000 | 100.000/100.000 | 99.997/99.997 | 99.997/99.997 | Mái che sân khấu là khối có mặt trên/mặt dưới; giữ nguyên. |
| detail_Y5_canopy | 96.786/96.786 | 100.000/100.000 | 96.742/96.742 | 99.998/100.000 | Vải mái bắt đầu cách tường 12 cm, một thành phần rời → flashing gấp theo nếp vải nối kín với tường. |

Tất cả 26 vùng đạt ≥99.5% ở cả hai tier, không còn slab xám bị phân loại nhầm là mái dốc. D1 còn sai khác khoảng 0.224% ở rìa polygon plan ngoài ranh đất: builder chung kéo đỉnh vào cadastral lot; các mẫu thiếu đã kiểm tra nằm ngoài lot, cách mép phát ra khoảng 3–31 mm. N1 còn một mẫu lưới cách mép phát ra 1.11 mm do snap; không phải lỗ bên trong tấm. Các sai khác raster 1–2 pixel ở một số mép là lượng tử hóa pixel. Không giấu các số này bằng cách ép coverage thành 100%.

Kiểm tra connected-components trên toàn bộ lớp mái/coping/verge/caps, dung sai tiếp xúc 45 mm để tính cả lift chống z-fighting của cap hiện hữu: trước có thành phần Y5 rời (14 tam giác T1, 90 T3); sau **0 thành phần không nối với tường, cột hoặc trần** trên 620/952 tam giác lớp mái, 22 thành phần ở mỗi tier. Negative controls bỏ mặt ngói D4 và đặt một tam giác ngói rời cao thêm 15 m đều bị phát hiện. H1–H4 có test mặt dưới riêng; N1 có test cạnh tấm; D1 có test đúng một mặt tại thung mái. Các kiểm tra ridge/hip/gable/trần và 2,151 tia junction của NQFINAL tiếp tục được chạy.

## Hình học, camera và ngân sách

Giữ mái hông dài, trần, tường nối và cửa của NQFINAL. `roofParts`/`roofFaces` gộp các mảnh cùng mặt phẳng trước triangulation, cắt T-junction, giữ lỗ thật; vì vậy các mặt kín hơn nhưng tổng tam giác giảm. RIDGE1 giữ nguyên: chỉ có cap tại ridge thực, không đặt cap dài trên mái chóp. Không đổi tường phòng, cửa, cầu thang, nội thất, hàng rào, js/nq, CSS, main.js hay file hash-pinned; phần tường hồi thuộc roof builder được sửa như mô tả trên.

Các sửa bổ sung: J1 lấy upper envelope thay vì kéo mặt dốc D7 xuống dưới eave; flashing Y5 lấp khe 12 cm; N1 nâng mép 15 cm để che cột và khép tấm; G1 nâng mép 6 cm để che coping; H1–H4 thêm mặt dưới. Ridge các mái giữ nguyên. `camRoofs` cập nhật theo polygon/cao độ mái mới; N1 giữ khoảng hở camera bảo thủ cũ (2.45 m).

Hash của solids, colliders, stairs và terraces (chỉ bỏ trường roofs) trước = sau, mọi tier:
`67435f81cd51431689729f84180213a77ce89ac8912f7d7b4b7fe64ff4eff788`.
Hash kèm camRoofs đổi đúng yêu cầu task 2:
`89852dc7784f4e03dc3ad6f7a3f01d9639e536a9f2ac16339bd9fee6493eacee` → `56d00bade2b617aad8ef766d766af08425dc2d2ac12595faabad9a7217ae1978`.

| Tier | Tam giác base | Tam giác sau | Delta | Draw calls / delta |
|---|---:|---:|---:|---:|
| T0 | 8940 | 8889 | -51 | 6 → 6 (0) |
| T1 | 8994 | 8943 | -51 | 6 → 6 (0) |
| T2 | 20508 | 20465 | -43 | 6 → 6 (0) |
| T3 | 23996 | 23953 | -43 | 6 → 6 (0) |

Không có invalid/bad normal, vẫn 15 plants và 87 walking surfaces. Không re-pin bất kỳ tổng chung nào trong sáu test do task liệt kê. Delta và lưu ý hash/camera đã ghi ở `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/ROOF_NOTE.txt` để integrator đo lại bản ghép.

## Test oracles updated

Hai thay đổi tối thiểu theo quy tắc owner/orchestrator “TEST ORACLES OUTSIDE WRITE_SET”; không sửa test của tính năng khác, không xóa assertion:

- `tests/nqcampus4b_depth.test.mjs:35–39`: trước đòi mọi projection eave tránh relief hàng rào trong XZ (`report.hits === []`); sau cho riêng `D4_roof`, fascia/soffit có projection tối đa 0.16 m trên relief khi mọi đỉnh cao ≥10.65 m, vẫn trong lot. Thực đo 0.1520985 m. Các hit khác, road/sidewalk, biên lot, overhang ≥0.4 m và hình hàng rào vẫn giữ nguyên. Căn cứ: owner defect (3) bắt buộc một mái ngói phủ hết hiên tới ngoài hàng trụ; phép chiếu 2D cũ ghim đúng mái nhỏ phải sửa.
- `tests/nqfinal_junctions.test.mjs:28–32`: trước ghim hash cả terraces bao gồm camRoofs bằng `89852d…`; sau ghim toàn bộ bằng `56d00b…` và thêm assertion riêng hash dữ liệu đi lại/va chạm bất biến `67435f…`. Căn cứ: task 2 bắt buộc cập nhật camRoofs khi hình mái đổi. Các 2,151 tia kín junction và negative control không thay đổi.

## Kiểm thử và phân loại đỏ

Đã chạy **38 file, từng file một, cả plain `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`**: 76 lượt = **58 xanh / 18 đỏ**, tương ứng 29 file xanh cả hai mode và 9 file đỏ được phân loại dưới đây. Danh sách và toàn bộ exit code: `regression-files.txt`, `checks-release.json`; log từng lượt bắt đầu bằng `release-tests_`.

- `nqcollide*` (10 file), `nqcampus_geometry`, layout/access/integration, gate signs và 5 bộ NQFINAL roofs/gables/ceilings/junctions/window-backs đều xanh ở cả hai mode.
- `tests/nqroof1_envelope.test.mjs`: **38 phép kiểm/tier × T1/T3**, xanh cả plain/preload; cùng test đỏ trên base cả hai mode. Lượt khóa cuối còn kiểm tra tia từ dưới lên có back-face culling cho từng H1–H4, không dựa vào DoubleSide. Bốn log `sealed-roof-{branch,base}-{plain,preload}.log` và `sealed-roof-checks.json` ghim SHA của chính test và runtime cuối.
- Syntax ESM của cả 11 file JS/MJS thay đổi qua `node --input-type=module --check < file`; `git diff --check` sạch. `js/main.js` giữ nguyên 1798 dòng. Runtime có SHA256 `ee302d201492ad6927c777406b067862705facfa13b087e929b4c1aa1528772c`, đúng bản đã chụp GPU.

- HFF camera: base và branch cùng 192 probes, 0 above-roof, **14 hidden** ở cùng pose/yaw. Walking probe 853 frame không hidden/above-roof. Đây là **base/env**, không phải regression của mái; log `camera-base.log` và `release-tests_hff_nq_camera.test.mjs-plain.log`/`preload.log`. Sweep và walking JSON giống hệt; diagnostic D7 veranda yaw 315° ở tốc độ 7 giảm hidden 23/414 → 21/414, streak 19 → 17; các hàng diagnostic khác không đổi (`camera-baseline-equality.json`).
- NQCAM2 camera: cùng hai lỗi có sẵn ở base (D7 veranda yaw 225°, S9-down hidden streak 40); kiểm tra “every roof is a camera volume” và các cổng/mái che vẫn xanh sau sửa. Không thay camera runtime ngoài WRITE_SET.
- NQCAMPUS4B: assertion culling louvre FrontSide=0 gặp DoubleSide=2 do NQFINAL, giống base. Fence oracle mới qua; không sửa culling.
- TRONG1: hash paint atlas `ff94d5b9…` khác ghim `12099b244…`, giống base ở cả bốn tier; atlas không đổi trong job.
- Các tổng chung được phép đỏ: `nqcampus4c_detail`, `nx142_lm_budget`, `lm/nhaken2g_caps`, `nq/flaggame` lệch đúng −51 T1 / −43 T3. `nq/nqflagfix` vốn ghim 8851/23621 trong khi base thật 8994/23996, nên phải trừ phần lệch base trước khi áp delta job. Hash non-F1 trong flaggame thay đổi do hình mái được yêu cầu; hash vật lý bất biến đã đo riêng ở trên. Không sửa các pin này.

Selector chạy với timeout **5400 s**, đúng base cố định; dùng danh sách 38 regression trực tiếp để tuân thủ chỉ định không chạy selector rộng 53 phút/full suite:

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5c6fe75638e6e0ab05b855c149c676a40874c8c --files-from /Users/macstudio/hp-world-work/jobs-out/NQROOF1/regression-files.txt --run --concurrency 1
TEST_SELECT_INFO base=files changed=38 selected=118/2212 full=no graph_ms=688 parsed=6046 reparsed=0
TEST_SELECT_WAIT 648044 slot=4/6
TEST_SELECT pass=1138 fail=40 files=117 ms=1569325 skip=18
```

Đã chờ slot 10 phút 48 giây; không coi chờ là lỗi. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là guard `/proc` của Mac, để Linux CI chạy lại. Graph mở rộng danh sách 38 thành 118 file, bỏ 1 Darwin guard, thực chạy 117; không chạy full suite. Preview không giới hạn có 723 file nhưng **không chạy**. Raw log: `test-select.log`; kế hoạch: `test-select-scoped-plan.json`.

19 file đỏ của selector được phân loại đầy đủ trong `test-classification.json`, không che exit 1 của selector:

| Nhóm selector bổ sung | Kết quả đối chiếu base / xử lý |
|---|---|
| `lm/cifix108_nhaken2g_ledger`, `lm/cifix93_profile_budget` | Base xanh plain/preload; branch dừng ở đúng pin tổng LM liên đới: −51 T1 / −43 T3. Cùng nhóm tổng được giao cho integrator, không sửa test. |
| `nx86_mackit_negative_fixture` | Base/env: thiếu `prctl` trên Darwin, cùng lỗi ở cả hai mode. |
| `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime` | Base/env: supervisor đòi Linux `/proc`/`PR_SET_CHILD_SUBREAPER`; NX75 còn timeout chờ startup 35 s vì supervisor không chạy. Tái hiện ở cả hai mode. |
| `pages/build_pages` | Base/env: cùng assertion ảnh `assets/art/cde/D_portrait_man_ga.webp`, 10,650 byte thực so với 42,648 trong ledger. Chạy nguyên callback lỗi trên base qua `--test-name-pattern`, cả hai mode. |
| `pages/rgclean3b_slice`, `pages/cifix112_registered_school_oracles` | Base/env: cùng “exactly one reviewed sign include”, 0 ≠ 1. Test/manifest nguyên byte như base; callback bảo vệ và wrapper được tái hiện ở cả hai mode. |
| `nqo/nqoc_build` | Base/env: cùng `remoteSoleMatrices is not defined` ở CPU skinning callback, cả hai mode; không sửa character code. |
| `qa/nx265_d13_evidence` | Timeout tiến trình con 20 s `ETIMEDOUT` xảy ra trên cả base và branch, ở các subcase khác nhau. Branch plain đạt 64/64, base preload đạt 64/64; hai lần branch preload vẫn có timeout, không có mismatch kết quả thuần. Test, fs probe và reporter byte-identical với base (`selector-recheck.json`). Phân loại env timing, **không tuyên bố lượt preload xanh** và không đổi timeout/assertion. |

Các log đối chiếu bổ sung: `base-final-*`, `selector-extra-*`, `selector-recheck-*`; bảng exit code `selector-extra-checks.json`. Base archive được ghim đúng d5c6fe756; các callback cần Git dùng metadata riêng đọc object của commit đó, không đổi shared config. Các đỏ còn lại là 9 file của lượt trực tiếp đã giải thích ở trên. Không có lỗi mới trong deliverable mái hoặc regression mới.

## Bằng chứng GPU và dist

Owner before/after đầu tiên xuất **2026-11-19 16:19:52 UTC**, trong 30 phút đầu: `after-owner_sheet_T3_night_01.jpg`, `after-owner_sheet_T1_night_01.jpg`; ROOF_NOTE có timestamp. Cặp này dùng base → `551e34294`, đã thể hiện cả ba lỗi owner và sửa tương ứng. Cặp cuối dưới đây bổ sung toàn bộ audit/góc biên.

Build: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-release`, timeout 900 s, runtime `efd6a37c5`. 4,641 file / 1,374.2 MB. Exit 2 chỉ do `/usr/bin/false` cho bước Wrangler; version.json đã kiểm tra đúng SHA, không deploy. Base được đóng gói riêng tại E/dist-base.

Tất cả WebGL qua `node tools/qa/gpulock.mjs run -- …`, renderer **ANGLE Metal / Apple M5 Ultra**, không software renderer. PC tier 3 (1280×960) và phone qaTier=1 (390×844), thời điểm ngày 10.5 / đêm 21. Camera và seed giống nhau, orthographic giữ đầy đủ chiều ngang trên phone.

**8 lượt capture sạch**, 136 camera/lượt: 1,088 ảnh game trước/sau; 520 render tách vùng (top + bốn 45° cho 26 vùng × 2 tier × 2 phiên bản); **150 JPG sheets** gồm 136 cặp so sánh và 14 overview. Sheet lớn nhất 670,891 byte, toàn bộ ảnh/sheet dưới 2 MB. **0 page errors, 0 console errors, 0 HTTP errors** trong cả tám lượt game. Raster cũng 0 page errors, coverage nhỏ nhất 99.776%.

Bổ sung 4 lượt capture mặt dưới H1–H4/N1/Y5: 24 ảnh, 4 sheets, cũng GPU Metal và 0 page/console/HTTP errors. Tổng bằng chứng cuối: **1,112 ảnh game, 520 render tách vùng, 154 sheets**. H1–H4 ở base đã hiện mặt sau do vật liệu DoubleSide; sửa lần này thêm mặt dưới vật lý cách mặt trên 10 cm, được regression ray kiểm tra riêng.

Đã xem overview ngày của cả 26 vùng ở T3/T1, owner đêm, top campus và ground yard/street. Các góc bị cây hoặc mái bên cạnh che còn có oblique tách vùng để kiểm tra mặt ngói thực. Màu xanh trong mask là mái/finished deck/parapet được phép; magenta là tường/kết cấu khác. `proof-summary.json` ghi số lượng, GPU và lỗi; `syntax-and-package.json` xác nhận runtime hiện tại bằng chính `releaseText()` của pipeline bằng file đóng gói (esbuild bỏ comment/whitespace).

Ảnh xem nhanh trong ROOF_SHARED:
- `release-after_sheet_T3_night_01.jpg`, `release-after_sheet_T1_night_01.jpg`: owner D1/D2, owner D4, toàn trường từ trên, sân nhìn lên.
- `release-after_sheet_T3_day_02.jpg`: mặt phố D1/D2/G2 và D4 trước/sau.
- `release-after_overview_T3_day_01.jpg` đến `_07.jpg`, tương tự T1: từng mái, top + bốn góc.
- `release-after_T3_day_G2_SE.jpg`: mái nhỏ cạnh D2 có portal đỡ, không phải mảnh ngói lơ lửng.
- `under-after_sheet_T3_day_01.jpg`/`_02.jpg` và T1 tương ứng: so sánh mặt dưới H1–H4, N1 và Y5.

Thư mục bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/ROOF_SHARED/`; [mục lục ảnh](/Users/macstudio/hp-world-work/jobs-out/ROOF_SHARED/INDEX.html) (đường dẫn tuyệt đối ở trên là bản giao chính). Báo cáo số: `capture_final-before.json`, `capture_release-after.json`, `raster_before.json`, `raster_after.json`; thông số camera được ghi trong capture JSON. Không commit E hoặc ảnh.

## Commit, phạm vi và phần không làm

- `551e34294`: hợp mái D1, phủ hiên D4, hoàn thiện D2/J1 và công cụ audit ban đầu.
- `a181b6b1e`: mái phụ, raster, mặt dưới và khoảng hở camera.
- `efd6a37c5`: khép góc chéo D2, che coping G1, provenance camera và ghi KNOWLEDGE.
- `6a8951cbe`: bốn góc mask tách vùng, overview, test riêng cho H1–H4 và guard của công cụ QA. Không thay runtime.
- `035050a7f`: thêm camera mặt dưới H1–H4/N1/Y5, đã chạy trên hai tier. Không thay runtime.
- `a0737c669`: thêm ray kiểm tra mặt dưới H1–H4 độc lập với DoubleSide; xanh branch/đỏ base cả hai mode.
- Commit cuối bổ sung báo cáo; không thay runtime so với bản GPU cuối.

Incidental: không có chỉnh census/registry ngoài WRITE_SET. Ngoại lệ duy nhất là hai test oracle được giải thích ở trên. KNOWLEDGE chỉ append; main.js vẫn 1798 dòng. Không đổi plan/materials, không đẩy nhánh, không deploy/release, không đụng production.

NOT DONE: không sửa các lỗi base/env đã liệt kê (camera, louvre, atlas, manifest/art ledger, character fixture, công cụ Linux và timeout test phụ); không cập nhật tổng chung của integrator theo chỉ định. Không dựng thêm mái ngói riêng cho D9 vì plan xác định mặt dốc hiện hữu. Không có phần sửa mái đã bắt đầu rồi để dở.

STATUS: GO
