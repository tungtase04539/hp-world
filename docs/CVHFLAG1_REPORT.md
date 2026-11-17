# CVHFLAG1 — Cờ Cung Văn hoá cho Release 2

Base ghim: `91689cc15035e99b9f5904c36eb91436f99330b6`. Nhánh `mac/CVHFLAG1`. Commit runtime/kiểm kê: `5b24262d5ab63e09897ca2fe543b643b8f0f48a8`; các oracle kiểm thử và báo cáo được commit trong bước bàn giao cuối.
Quyết định: BACKLOG_Q4, Release 2 giữ Cung Văn hoá release 1; bản dựng lại dành cho 2b.

## Kết quả

- `js/lm/cvh2_flag.js`: `CVH2_LIVE=false`; `?cvh2=1` bật, `?cvh2=0` tắt. Tham số sai hoặc trùng giữ mặc định. Không lưu trạng thái vào storage.
- OFF bỏ hai dòng `viettiep`/`cvhkhu` khỏi registry, ngân sách và danh sách worker; không plan, build hay draw module mới, không claim khu đất mới. `only:` và dummy QA cũng không lách được cờ OFF.
- Hai hàm legacy trong `world.js` giữ nguyên thân từ `6f01789e7`, kèm claim cũ, biển cũ và collider cũ; chỉ gọi khi OFF. ON giữ nguyên nhánh dựng hiện tại và không chạy legacy.
- Giữ include `content/lm/cvhkhu2_signs.json` trong Pages manifest để QA ON dùng được. Runtime OFF không tải bảng biển; bằng chứng browser ghi 0 request OFF/release1, 2 request ON/base.
- `js/lm/index.js`, hai builder mới, kiosk, central strip, trees, idle worker, bảng vật liệu và Pages manifest giữ nguyên byte so với base. `E/unchanged.json` ghi SHA-256 của 10 tệp. Hồi quy chuẩn hoá đúng phần CVH rồi so nguyên `world.js`/registry với blob base, đồng thời kiểm SHA của từng thân legacy. Mọi byte ngoài phần được duyệt vẫn bị pin.

## Ngân sách hai trạng thái

| Phép đo | T3 OFF | T3 ON/base | T1 OFF | T1 ON/base |
| --- | ---: | ---: | ---: | ---: |
| Checker, mọi LM kể cả opt-in | 313134 | 323222 | 133474 | 141102 |
| Cộng một cây phượng đang queue | 314190 | 324278 | 134036 | 141664 |
| World mặc định, LM đã publish | 298725 | 308813 | 123540 | 131168 |
| Kiosk Chợ Sắt | 616 | 616 | 88 | 88 |

Trần tổng giữ nguyên T3 340000 / T1 142000. OFF giảm đúng 10088/7628 tam giác của hai module CVH; mọi dòng ngân sách khác và hình học các LM khác bằng nhau. Kiosk vẫn 4 calls; vòng queue sáu cây NQ cũ vẫn bị chặn. Hash toàn bộ cây ngoài vùng CVH bằng nhau giữa hai trạng thái, gồm thứ tự và hình dạng.

## Kiểm thử

| Nhóm | Kết quả cuối |
| --- | --- |
| `tests/cvhflag1_runtime.test.mjs`, plain | 8/8 |
| Cùng hồi quy, `--import ./tests/net/register.mjs` | 8/8 |
| Cùng hồi quy với producer BASE bất biến, plain/preload | Mỗi chế độ 5 pass / 3 fail, đúng ca OFF; base vẫn đăng ký CVH mới |
| Năm tệp CVHKHU2, bật cờ bằng seam URL, plain/preload | Mỗi chế độ 70/70 |
| A11, CIFIX107, CIFIX108, centralstrip integration, CIFIX105, OFF | 46/46 |
| OPSQ/CIFIX76 và NX122 sau cập nhật anchor | 24/24 |
| `tests/shuttle/a_manifest.test.mjs`, phần bổ sung selector | 1/1 plain |
| Bốn tệp bổ sung CIFIX77/AO1a/CIFIX71/GBRhFFU và ba tệp street contract/injection/closure | 52/52 |
| Ba tệp bổ sung bench/XB3RFU/XB6 sau kiểm kê street | 18 pass / 0 fail / 1 skip có sẵn |
| LTSTADaFU và bảy nhóm offgraph/isolation V2 sau sửa pin | 30/30 |
| RG2 source-line pins + RGCLEAN3kFU negative controls, plain/preload | Mỗi chế độ 8/8 |
| CIFIX109 + sân cầu B, plain/preload | Mỗi chế độ 5/5 |
| ESM syntax các JS/MJS đổi, đúng `node --input-type=module --check < file` | PASS, xem `E/syntax.json` |

Hồi quy BASE dùng `CVHFLAG1_BASE=91689cc15035e99b9f5904c36eb91436f99330b6`: loader chỉ thay ba module production đã có bằng blob Git bất biến; mọi phụ thuộc khác giữ nguyên. Lỗi BASE là assertion `viettiep registry`, không phải lỗi thiếu module hay thiếu loader. Test đầu tệp tự register; mọi import repo sau đó là dynamic.

Lệnh bắt buộc có timeout 5400 giây, đợi suất Mac bình thường:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 91689cc15035e99b9f5904c36eb91436f99330b6 --run
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT pass=9697 fail=40 files=911 ms=4561698 skip=34
```

Kế hoạch khi khởi chạy chọn 912/2061 tệp, `full=no`; raw line ghi `files=911` sau quarantine watchdog Darwin. Giữ nguyên dòng `TEST_SELECT_DARWIN_SKIP` của watchdog `/proc` dưới nhãn base/env. Kế hoạch cuối chọn 920 tệp; mọi tệp bổ sung được chạy riêng như bảng trên. Lượt lập kế hoạch bàn giao: `TEST_SELECT_INFO base=91689cc15035e99b9f5904c36eb91436f99330b6 changed=33 selected=920/2061 full=no graph_ms=563 parsed=5783 reparsed=0`. Không có tệp được chọn thêm so với kế hoạch recheck (`E/selector-extra-delivery.json`). File kế hoạch và danh sách chênh lệch nằm trong E/selector-*.log và E/selector-extra-*.json. Các bài browser được selector chọn đã chạy headless theo runner hiện hữu; chúng không phải bằng chứng GPU của job. Các gate/hồi quy mới của job chạy Node; ảnh owner dùng Metal riêng.

`SELECTOR_FULL_SKIPPED`: các lần lập kế hoạch ban đầu nhận helper/fixture trong thư mục quét chung là dùng bởi >40 test; không chạy FULL theo yêu cầu. Helper/fixture CVH cuối nằm ở đường dẫn riêng, kế hoạch cuối `full=no`. Không chạy toàn suite.

## Phân loại đỏ và đối chứng BASE

Tổng 24 tệp đỏ trong raw log: 18 tệp base/env đã tái hiện trên BASE, 6 tệp đã sửa và recheck PASS; không còn tệp chưa phân loại.

| Tệp | Phân loại cuối | Bằng chứng / lý do |
| --- | --- | --- |
| server/test/fix_auth_refresh_growth_own.test.js | base/env | BASE/candidate cùng false≠true tại dòng 69 khi refill limiter refresh; source server/shared không đổi. Đối chứng cùng cwd server, E/base-server-final.log. |
| server/test/i1a_economy.test.js | base/env | BASE/candidate cùng ENOENT mkdtemp /work/i1a-restart-XXXXXX tại dòng 51; không tạo /work hay sửa test. E/base-server-final.log. |
| server/test/i1e_internal.test.js | base/env | BASE/candidate cùng ENOENT /proc/self/task/<pid>/children tại dòng 31 trước khi spawn timeout fixture. E/base-server-final.log. |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env | Hai control throw/reject cùng tái hiện minimizedReplay.verified=false tại dòng 18/33 trên BASE; kết quả không ổn định giữa các lượt. E/base-nx140-final.log và base-nx140-controls.log; source server/shared không đổi. |
| tests/a10_lm_night.test.mjs | base/env | Cùng hash spire 94c858… và roseWindow a1934b… lệch pin trên BASE; E/base-a10.log. Không đổi helper. |
| tests/centralstrip_integration.test.mjs | đã sửa, recheck PASS | Pin ON cũ không đại diện OFF; thêm fixture OFF theo BACKLOG_Q4. Nhóm bắt buộc 46/46; E/required-off-final.log. |
| tests/e3b_buildings.test.mjs | base/env | BASE và candidate cùng ENOENT audit/herokit_keep_v1.json; E/base-e3b.log. |
| tests/gfx_xb2c_health_world_t1.test.mjs | base/env | BASE/candidate cùng 6 HTTP/console 404 assets_lite/horizon/land.png. Cả hai lượt cache đều PASS; E/health-comparison.json. |
| tests/gfx_xb2c_health_world_t3.test.mjs | base/env | BASE/candidate cùng 6 HTTP/console 404 assets/horizon/land.png. Cả hai lượt cache đều PASS; E/health-comparison.json. |
| tests/gfx_xb5bsl_slices.test.mjs | base/env | Cùng bytes 206449 và hash c665cb47… khác pin 8344fb6b… trên BASE; E/base-more-root.log / current-more-root.log. |
| tests/gfx_xb9_mapping.test.mjs | base/env | Cùng assertion gear_kiosk:gear_kiosk:gear_gate_body trên BASE; E/base-more-root.log / current-more-root.log. Không đổi kiosk. |
| tests/lm/cifix109_thcsnq_compat.test.mjs | đã sửa, recheck PASS | Cấp binding helper CVH cho guard M2L5 được replay; không đổi guard/negative controls. Plain 4/4, ghép sân cầu preload 5/5; E/cifix109-plain.log / other-recheck-preload.log. |
| tests/ltstadafu_artifacts.test.mjs | đã sửa, recheck PASS | Đồng bộ đúng SHA registry trong offgraph và oracle hợp hữu hạn OFF/QA ON; giữ fail-closed. E/offgraph-final.log: 30/30. |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | Cùng 4 lỗi dlsym prctl: symbol not found trên BASE/macOS; supervisor Linux dừng trước khi spawn fixture. E/base-nx86.log. |
| tests/pages/build_pages.test.mjs | base/env | Cùng assertion CDE D_portrait_man_ga.webp: 10650 byte thực tế ≠ ledger 42648 trên BASE. Plan errors [] cả hai; E/base-pages-ledger.log / base-pages-plan.json. Giữ asset/ledger. |
| tests/pages/cifix127_entry_manifest.test.mjs | base/env | Cùng callbacks.length 0 thay vì 1 khi replay ENTRY1OR trên BASE; source test/entry và manifest không đổi. E/base-page-oracles.log. |
| tests/pages/rg2_release_policy.test.mjs | đã sửa, recheck PASS | Giữ 34 pin dòng world trước cờ bằng beforeCvhFlagWorld; quét biển trên source thật. RG2 + RGCLEAN3kFU 8/8 ở plain và preload; E/rg2-plain.log / rg2-preload.log. |
| tests/shuttle/b_court.test.mjs | đã sửa, recheck PASS | Hash toàn world đổi đúng phần CVH; giữ pin BASE qua beforeCvhFlagWorld, đồng thời assert producer ghi hash source thật. Court artifact/tool/runtime không đổi; E/court-plain.log / other-recheck-preload.log. |
| tests/streetbake2_sources.test.mjs | đã sửa, recheck PASS | Thêm duy nhất nguồn cờ vào inventory street; staticClosure 191, missing []. E/selector-extra-final.log: 52/52. |
| tests/v2/i1e_activation.test.mjs | base/env | BASE/candidate cùng ENOENT scandir /proc ở Timeout.collect. Hai fixture con mỗi lượt được dọn sau xác minh ancestry/cwd; E/base-i1e.log và hai receipt *i1e-cleanup.json. Không sửa hay skip test. |
| tests/v2/nx07_migration_scope.test.mjs | base/env | BASE/candidate cùng yêu cầu Linux /proc + prctl từ NX75 supervisor; E/base-v2-host.log. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | BASE/candidate cùng lỗi unsupported darwin ở supervisor; ca chờ startup 35 s cũng cùng lỗi do target không được start. E/base-v2-host.log. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | BASE/candidate cùng ERR_MODULE_NOT_FOUND /opt/box/game-shot.mjs trong hook NX08, trước khi mở browser. E/base-v2-host.log. |
| tests/world1_ridge_dragons.test.mjs | base/env | BASE/candidate cùng hash Chùa Dư Hàng 170ccab5… khác pin c9644952…; E/base-ridge.log. |

Các đối chứng selected đỏ dùng source Git BASE qua loader; host browser chỉ thay ba source production bằng blob BASE khi đọc HTTP. Với bài Pages đọc HEAD, `E/base_head_hook.mjs` chỉ trả SHA BASE cho đúng một lệnh `git -C <worktree> rev-parse HEAD` trong process đối chứng; planner vẫn đọc Git thật, không sửa ref/index/worktree. Bài gốc chạy đến cùng assertion CDE 10650 ≠ 42648. Plan BASE có `errors=[]`; candidate cũng qua admission code/content trước khi vấp ledger ảnh.

NX140 tái hiện riêng cả hai assertion `minimizedReplay.verified=false` trên BASE, đúng dòng 18 và 33; mỗi control cũng có lượt PASS nên ghi rõ là lỗi không ổn định. Đối chứng cuối dùng loader Git cho parent, không thêm preload vào child; toàn bộ source `server/` và `js/shared/` giữ nguyên so với BASE (`E/base-nx140-sources.json`). Lượt BASE đầy đủ còn gặp `child-rss-ceiling` ở ca seeded; ca seeded của candidate trong selector PASS, nên không tính lỗi RSS đó vào đỏ candidate. Bằng chứng được dùng là `E/base-nx140-final.log` và `E/base-nx140-controls.log`.

Ba tệp server còn lại được đối chứng đúng cwd `server`, loader Git BASE, chỉ chọn các ca đỏ để không chạy lại những fixture dài. Cùng assertion limiter refresh dòng 69, ENOENT `/work` dòng 51 và ENOENT `/proc` dòng 31; `E/base-server-final.log` ghi cả ba. Không tạo đường dẫn Linux hoặc sửa source để vượt lỗi host.

`E/classification.json` ghi từng kết quả. Fixture timeout I1e hiện hữu dùng `/proc` và để hai Node con còn sống trên Mac; đã dọn từ lá lên, kiểm ancestry tới runner của chính job và cwd trong worktree ngay trước từng SIGTERM. BASE replay giữ nguyên lỗi và dùng guardian chỉ để dọn hai fixture của lượt đó. Receipt `E/selector-i1e-cleanup.json`, `E/base-i1e-cleanup.json`; audit sau đó không còn hai fixture. Không signal theo tên/port hoặc chạm tiến trình job khác.

Raw log giữ sáu lỗi đã sửa sau thời điểm lượt selector đọc các tệp tương ứng: centralstrip (pin OFF), LTSTADaFU (pin offgraph), streetbake2 (kiểm kê nguồn cờ), RG2 (pin số dòng), CIFIX109 (binding callback replay) và sân cầu B (pin hash world). Các lượt recheck cuối đều đạt như bảng trên và được ghi từng tệp trong `E/classification.json`. Không gọi raw selector là toàn xanh và không sửa test ngoài tính năng CVH để che lỗi nền.

Capture OPSQ bổ sung bằng Metal T1 gặp 8511 finding C3 do `horizon_ground` cách paving 10 mm. Cùng capture trên base cho toàn bộ danh sách finding giống hệt (`E/opsq-comparison.json`); giữ nguyên checker và fixture OPSQ. Các oracle OPSQ/CIFIX76 bắt buộc vẫn xanh; đây là lỗi nền của phép raycast so với mặt nền horizon có shader, không phải thay đổi bề mặt central strip.

## Đối chứng Metal và gói owner

GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, headless native arm64, chạy qua `node tools/qa/gpulock.mjs run -- ...`. Không dùng kết quả SwiftShader để chứng nhận GPU.

Camera RGBUILD3 boot/cvh, FOV 55: youth `[947,26,768] → [947,10,803]`; palace `[967.075,12,1070.19] → [1054,10,1032]`. Cùng seed 17112026, 1280×720, T3, trời quang 13:00, reduced-motion, tắt traffic và ẩn người chơi. So RGB toàn khung, không cắt ROI hoặc đặt mask; ngưỡng mean |Δ| ≤ 2/255.

| Candidate | Góc | Mean | Kết quả |
| --- | --- | ---: | --- |
| off | youth | 0.007879774/255 | PASS |
| off | palace | 0.000190249/255 | PASS |
| on | youth | 0.015290437/255 | PASS |
| on | palace | 0.000244864/255 | PASS |

Tám frame có 0 lỗi JS/HTTP. `E/owner/frames.json` giữ camera, GPU, registry built, request biển và số đo. `E/owner/doi_chieu.png` có chú thích tiếng Việt bằng HTML, không SVG text; đã xem trực tiếp. `E/owner/tom_tat.txt` có 7 dòng. Các frame so pixel không chứa chú thích.

## Test oracles updated

Mọi thay đổi dưới đây dựa trên BACKLOG_Q4 và mục 1–3 CVHFLAG1, bắt buộc default OFF giữ release 1. Không bỏ test, không đổi assertion của tính năng khác.

| Tệp:dòng | Trước → Sau |
| --- | --- |
| `tests/cvhkhu2_geometry.test.mjs:2` | mặc định cũ → `location.search='?cvh2=1'`; giữ mọi kiểm tra hình học/biển. |
| `tests/cvhkhu2_g_photo_features.test.mjs:2` | mặc định cũ → `location.search='?cvh2=1'`; giữ mọi kiểm tra hình học/biển. |
| `tests/cvhkhu2_gfu_legibility.test.mjs:2` | mặc định cũ → `location.search='?cvh2=1'`; giữ mọi kiểm tra hình học/biển. |
| `tests/cvhkhu2_gfufu_sign_podium.test.mjs:2` | mặc định cũ → `location.search='?cvh2=1'`; giữ mọi kiểm tra hình học/biển. |
| `tests/cvhkhu2_integration.test.mjs:2` | mặc định cũ → `location.search='?cvh2=1'`; giữ mọi kiểm tra hình học/biển. |
| `tests/cvhkhu2_integration.test.mjs:10,58` | hook reset query / cấm legacy tồn tại trong source → hook ON rõ ràng / yêu cầu cả hai lời gọi legacy và claim đều được guard OFF; runtime ON vẫn kiểm không có mesh/collider cũ. |
| `tests/a11_lm_budget.test.mjs:18,24,25` | hai module/cap luôn có → tên và hai dòng cap theo trạng thái; mọi cap khác giữ nguyên. |
| `tests/lm/nx142_wave3_register.test.mjs:234,236,238,245` | registry/active luôn thêm hai CVH → đúng hai tên chỉ khi `cvh2=1`; opt-in/kiosk không đổi. CIFIX107 replay nguyên oracle này. |
| `tests/lm/nhaken2g_caps.test.mjs:25` | 324278/141664 → 314190/134036 OFF, trừ đúng 10088/7628 CVH; CIFIX108 vẫn replay và từ chối 13 control lỗi. |
| `tests/nx142_lm_budget.test.mjs:123` | dereference CVH luôn hiện hữu → đóng góp CVH bằng 0 khi không đăng ký; mọi subtotal/geometry/cap khác giữ nguyên. |
| `tests/centralstrip_integration.test.mjs:10` và `tests/lm/cifix105_oracles.test.mjs:75` | census ON duy nhất → fixture OFF riêng: outside 7277→7350; T1 hash 0d86…→843f…, T3 f478…→7941…; veg triangles 4629032→4629410 / 9956719→9958873; calls vẫn 22. Pin ON, protected palms, traffic và trần scene cũ giữ nguyên; negative controls còn nguyên. |
| `tests/lm/nx122_ubnd.test.mjs:25` | end anchor CVHKHU2 → chú thích wrapper legacy; hash UBND giữ nguyên. |
| `tests/lm/nx123_rap78.test.mjs:35` | end anchor CVHKHU2 → chú thích wrapper youth; hash và năm mesh rạp giữ nguyên. |
| `tests/nhaken2_integration.test.mjs:38` | so source registry đã loại các bổ sung duyệt cũ → trước hết hoàn nguyên đúng gate CVHFLAG1; hash/source ngoài CVH không đổi. |
| `tests/lm/m2l5_ben_nghieng.test.mjs:198,203` | pin nguyên registry và active ON → pin byte cũ sau hoàn nguyên đúng gate, active OFF bỏ đúng hai tên; Bến Nghiêng vẫn OFF. |
| `tests/ltstadafu_artifacts.test.mjs:47` | target từ registry đang bật → hợp hữu hạn cả OFF và QA ON, vẫn yêu cầu không có cạnh unknown/missing và giữ isolation V2. |
| `tests/lm/cifix109_thcsnq_compat.test.mjs:37,38` | replay guard M2L5 không có binding helper → truyền `beforeCvhFlagRegistry` vào callback thật; giữ mọi mutation ngân sách, giới hạn và source drift. |
| `tests/shuttle/b_court.test.mjs:12,14,16,17` | so hash world thô với pin `ab0327e3…` → hoàn nguyên đúng CVH trước so cùng pin; producer vẫn phải ghi đủ hash source thật. Hình chữ nhật, mọi clearance, probe, winner, artifact và tool đo giữ nguyên. |
| `tests/pages/rg2_release_policy.test.mjs:190` | pin số dòng world trước cờ → hoàn nguyên đúng bổ sung CVH đã kiểm SHA trước tra dòng; vẫn quét fresh-sign trên source thật, giữ 34 dòng duyệt và toàn bộ kiểm market. |
| `tests/opsq_square_ground.test.mjs:14,96`, `tests/pages/cifix76_rg4a_oracles.test.mjs:9,39` | hash toàn world trước cờ → xác minh SHA hai thân legacy và guard, loại đúng bổ sung CVH rồi dùng pin cũ; giữ nguyên provenance/geometry/negative controls. |

Helper `tests/cvhflag1_oracles.mjs` chỉ chấp nhận từng thêm vào đúng một lần, kiểm SHA legacy rồi so source cũ. Hồi quy mới thử guard bị đảo và từ chối, đồng thời so source ngoài CVH với base bất biến.

## Ngoài WRITE_SET (cần thiết)

`tools/qa/i1_offgraph.mjs:34`: cập nhật duy nhất SHA-256 registry (`dde07e6eb53a543540e6d55c49f6507b9426d90d49d208aa8b96b7013ac0582c` → `98a5c74422f308b07d65d191082c3c1db381140b6dc612089c686c319a23e1fc`) vì source registry đổi theo CVHFLAG1. Giữ nguyên expression, toàn bộ tập target ON/OFF hữu hạn và cơ chế fail-closed. Không sửa công cụ kiểm text, build Pages, manifest, asset hoặc builder CVH.

`js/gfx/street_qa/plans.js:254`: thêm duy nhất `js/lm/cvh2_flag.js` vào inventory nguồn. Import mới của `world.js` phải thuộc static closure để street bake kiểm tính mới của nguồn; giữ nguyên planner, schema, payload và cơ chế từ chối nguồn thiếu/sai. Nhóm street recheck đạt 52/52; không sửa assertion closure để bỏ qua tệp mới. `js/lm/index.js` không cần đổi vì registry và site đã gate đủ.

## Incidental

Không có. Fixture OFF và các oracle được liệt kê là phần kiểm thử CVH được giao, không phải census incidental ngoài phạm vi.

## Bàn giao và dọn dẹp

Hai commit runtime/kiểm kê `3e50340ff` và `5b24262d5` nằm trên nhánh job; các cập nhật oracle và báo cáo được commit trong bước bàn giao cuối; không push, deploy, release hay restart dịch vụ. E bị ignore, không nằm trong commit. Kết quả ở `/Users/macstudio/hp-world-work/jobs-out/CVHFLAG1`; báo cáo tại đây, `docs/CVHFLAG1_REPORT.md` và `E/CVHFLAG1_REPORT.md` cùng byte. Trong thư mục kết quả, `owner/` là bản sao gói `E/owner/`, còn `evidence/` giữ các log, receipt và script trong E. Mọi bản sao được đối chiếu SHA-256. Temp riêng dưới `/Users/macstudio/hp-world-work/tmp/CVHFLAG1` được dọn sau khi mọi runner kết thúc.

`evidence/evidence-index.json` phân biệt các log chẩn đoán ban đầu với bằng chứng cuối được dẫn trong báo cáo. `DELIVERY.json` ghi commit bàn giao, hash của từng bản sao, ba báo cáo cùng byte, worktree sạch và temp đã dọn.

STATUS: GO
