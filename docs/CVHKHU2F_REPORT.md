# CVHKHU2F — vòng sửa cuối, Mac job CVHKHU2FB

Kết luận: **NO-GO**. Lattice, vật liệu, collider theo tier, instancing/LOD, RAW budgets và các regression module đã được sửa. Cả 16 tổ hợp view/tier vẫn không đạt photo-match; calibration và một số tương quan địa điểm chưa đủ tin cậy. Gói phát hành còn thiếu JSON biển hiệu trong manifest ngoài WRITE_SET. Không dùng lỗi môi trường Mac hoặc timing nhiễu làm lý do riêng cho NO-GO.

## Nguồn, nhánh và phục hồi Step 0

- Base ghim: `8870591ecdaf0713b3014f2e1ea01595e4980a78`. Nhánh riêng `mac/CVHKHU2FB`; code commit: `58c38e97cf736d52d1745895a1abf231ac669f35`.
- Đã đọc CLAUDE.md, phần KNOWLEDGE liên quan và báo cáo gốc docs/CVHKHU2_REPORT.md. Giữ báo cáo gốc làm lịch sử.
- `git merge --no-ff fix/CVHKHU2` trả already up to date vì ref này chỉ tới dependency `cf6d5494b`. Tìm đúng lần làm trước tại `7ebc14f29`, merge vào base ghim bằng commit `cfd2b7656`. Conflict NX142 giữ `HOANBIEN_COUNTS={3:9983,1:4963}` của base và giữ phần CVHKHU2. Starting geometry/integration+A11+NX142: 63/0/0 (`starting-tests.log`).
- E: `/Users/macstudio/hp-world-work/jobs-out/CVHKHU2FB`. BASE export trong E/base có `.git` riêng, không dùng config/index chung; imports/probes của A1 theo CVHKHU2_ROOT, kể cả registry/targets/world/content. Chỉ dùng 27 JPG+README qua MAC_ATTACH; không chép ảnh/crop vào repo, textures hay báo cáo công khai.
- Mọi lệnh dài chạy qua E/deadline.py, deadline chung 180 phút; test_select có timeout 7200 s, các preview tối thiểu 5400 s. Không child agent, install, fetch ngoài, push, deploy hay restart dịch vụ.

## Sửa theo finding

| Mục | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| 1 lattice | PASS | Một recessed quad, canvas 28×4 ô đều, một component thanh sáng; negative control điểm rời bị test từ chối. GPU readback texture ở cả tier giữ một component; fascia có lỗ thật, không đặt panel sau mặt đặc. |
| 2 palette palace | PASS phần sửa | Stucco 0xf2efe6, kính xanh xám 0x8caaa9, emblem 0xe07a1f với vòng vàng/relief lá, không tick. Hook riêng khôi phục diffuse term sau hydrate. Fascia đồng phẳng; photo colour vẫn FAIL. |
| 3 youth/night | PASS phần sửa | Teal 0x5fa9a0, grid sáng 0xa1c6bd, arch/rainbow giữ; strip emissive ấm thấy trong owner night frame, không thêm Light/callback. |
| 4 survey/photo | FAIL | Có 4 photo/world ties/view trước sửa sản phẩm vòng này, nhưng V7/V8 vượt residual 5%, V4 eye nằm phía hồ, V5/V6 còn provisional; features receipt không freeze trước modelling. Không refit theo candidate để nâng điểm. |
| 5 cây/biển | PARTIAL | Loại 48 cây trong parcel đang bật, thêm 0; giữ 4 thân quét vôi gốc. Outside-parcel trees giữ nguyên byte. V1 thông hơn; V3/hall vẫn bị cây che. |
| 6 hall collision | PASS | 64 wedge cố định ngoài visual tier loop; polygons giống byte ở T0–T3. Cột ở [924,788], plinth ngoài hall và giữ lane ≥1,5 m. |
| 7 instancing/LOD | PASS | Ba cụm bollard/flagpole/globe dùng GPU InstancedMesh thật; descriptor khôi phục sau worker hydrate. Far silhouette và near architecture loại trừ qua scheduler có sẵn. Square/shelter không bị buộc theo LOD tháp; square đúng 1 draw. |
| 8 calls | PASS | Đếm mọi render pass: 16/16 view/tier đạt BASE+12, own tối đa 9 calls/frame; toàn inventory 11 bucket, palace 5/youth 6. |
| 9 budget | PASS theo quyết định | RAW checker/A11/NX142 dưới đúng 142000/340000. Audit gồm cây giảm so vòng trước; bảng dưới. Không nâng cap, không lấy credit world cũ. |
| 10 regressions | PASS nhóm chỉ định | XB9 chỉ thêm hàng hai module; NHAKEN normalization, offgraph/M2L5/default pins, OPSQ generated captures xanh. Các lỗi release/CENTRALSTRIP còn lại ghi riêng, không gọi toàn selector xanh. |
| 11 fallback | BASE drift được chứng minh | Geometry/metadata cold/cache/fallback trùng; cold/cache textures trùng. Cặp GPU texture hash stucco cold→fallback giống đúng trên BASE và final ở cả tier. Custom signs cũng còn drift; không tuyên bố texture fallback bằng byte. |

## A1, A2 và red/green

- Cùng 47 own tests: BASE plain và preload đều **2 pass / 45 fail / 0 skip**, lỗi assertion caps/features/activation/lattice, không phải setup/import. Global caps đã được nâng trên base nên không dựng một lỗi cap giả. Final plain: `112/0/0 (pass/fail/skip)` khi gộp own+nhóm module regression; riêng own trước đó 47/0/0. `own-base-plain.log`, `own-base-preload.log`, `own-deliverable-plain.log`.
- Regression mới fails-on-base gồm connected components của raster lattice (kèm detached-pixel negative control), cố định collision T0–T3, GPU instances/exclusive LOD, independent square/shelter và clearance cột. Hai test mới tự register trước imports, chạy cả plain và preload.
- Final core sau sửa text: `118/0/0 (pass/fail/skip)` (`--import ./tests/net/register.mjs --test` own+A11+NX142+NHAKEN2+offgraph+M2L5+hai i18n guards). Không nới scanner/baseline chữ; audit content và JS đều pass, new findings=0 trên final và BASE (`text-audits.json`).
- `node tools/lm_check.mjs viettiep cvhkhu --json E/touched.json`, all và `--tier 0/2`: exit 0. BASE all qua `--root E/base`; `lm-all.json`, `base-lm-all.json`, `lm-tier0.json`, `lm-tier2.json`.
- `node tools/qa/cvhkhu2/audit.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --out E/budgets.json --worker native-worker-reviewed.json`: exit 0; 11 ledger gates true/tier. Sáu tuyến capsule .35 m, bước .25 m, stairs support, roads/sidewalks và neighbours được đo thật.

## Ngân sách và ownership ledger

| Tier | RAW BASE | Palace | Youth/square | Own | RAW FINAL | Cap | Dư |
|---|---:|---:|---:|---:|---:|---:|---:|
| T1 | 132551 | 1217 | 6095 | 7312 | 139863 | 142000 | 2137 |
| T3 | 303847 | 1345 | 8427 | 9772 | 313619 | 340000 | 26381 |

HVT riêng, caps có sẵn trên base và giữ nguyên. NHAKEN2G/NX142 còn kiểm queued flames thật: tổng 140425/314675, vẫn dưới cap. Module allocation palace 3500/9000, youth 6500/18000, package ≤10000/27000 và ≤12 calls đều giữ nguyên.

| Tier | Audit gồm cây BASE | FINAL | Vòng trước | Queued vegetation | Texture+mips delta |
|---|---:|---:|---:|---:|---:|
| T1 | 144141 | 151453 | 151874 | 11590 | 2494293 B |
| T3 | 331223 | 340995 | 341072 | 27376 | 9977173 B |

Audit gồm cây là INFORMATIONAL theo finding 9; BASE T1 đã vượt cap bằng cách tính này. Không tăng audit so vòng trước. Tính near/far và expanded instances; queued vegetation tính một lần, không ghi credit gỡ legacy vào RAW. Square gộp monument/palms/flags/globes/paving một draw; outside props mới dùng instances. `budgets.json`/`dedup.json` giữ đầy đủ 48 tree IDs, không double count. Mixed global batches chỉ chứng minh được các primitive đã audit, không tuyên bố hash của batch thay thế mọi chứng minh bảo toàn.

## A3 — selector và release

Lượt bắt buộc:

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --run`

`TEST_SELECT_INFO base=8870591ecdaf0713b3014f2e1ea01595e4980a78 changed=23 selected=884/1895 full=no graph_ms=530 parsed=5388 reparsed=0`

`TEST_SELECT pass=9637 fail=50 files=883 ms=4781961 skip=41`

Lưu manifest tương ứng ở `test-select-run-manifest.json`, raw log `test-select-run.log`. Browser tests hiện hữu được chạy headless như selector chọn; không dùng SwiftShader của test cũ làm chứng nhận GPU. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo host.

**SELECTOR_FULL_SKIPPED:** preview sau khi thêm generated OPSQ fixture quyết định FULL vì `tests/fixtures/opsq/centralstripf_t1.json được 79 test dùng (>40)`. Tuân host override 13/11: không chạy full suite và không NO-GO chỉ vì FULL. Exact dependency/name closure trước escalation là 886 tests, đã đối chiếu với selectedBeforeFull; 884 đã nằm trong lượt bắt buộc, hai file bổ sung `tests/j12b_spots.test.mjs` và `tests/nx38_generator_output.test.mjs` đạt 14/0/0 (`selector-increment-run.log`). Các own/changed/regression files được chạy trực tiếp. Final preview 32 paths trong `test-select-final-preview-parsed.json`, exact closure trong selector-increment.json; không thay selector bằng một full run.

Named release guards A1/A10/A11/NX142/REL2/RG2: `62/1/0 (pass/fail/skip)`. Lỗi A10 spire/roseWindow hash tái hiện đúng trên BASE (`release-base-night.log`), các guards còn lại xanh. Nhóm new-module plain: `112/0/0 (pass/fail/skip)`. UBND/Rạp marker-only oracles và CIFIX76 sau sinh OPSQ: 14/0/0 plain, 8/0/0 preload cho hai marker tests (xem log thực tế, không cộng trùng).

### Phân loại hồi quy

- Đã sửa sau lượt selector: OPSQ/CIFIX76 capture provenance; NX122/NX123 end markers; i18n content/JS cặp vi/en. Rerun trực tiếp đều xanh; không xóa/giảm negative controls.
- **Introduced / còn mở:** release build plan không include `content/lm/cvhkhu2_signs.json`. Hiện ở build_pages, czp2_release_refs, glb_parts; control CZP2 trên BASE đạt1/0/0, bản code đã commit vẫn0/1/0 (`base-packaging-control.log`, `final-packaging-committed.log`). Không sửa tools/pages_manifest.json, tools/build_pages.mjs hoặc release policy ngoài WRITE_SET. Đây là lỗi deliverable, không gọi base/env.
- **CENTRALSTRIP mixed:** BASE count 7346 nhưng hash đã lệch historical Mac oracle; final count 7298 do 48 removals được finding 5 yêu cầu. Không gọi là identical-to-BASE. Audit riêng chứng minh outside-new-parcel trees giữ nguyên; không blanket repin hash hay bỏ assertion cũ.
- **base/env đã đối chiếu:** A10 hash; XB5bSL dispatch hash; NX86 prctl; world1 Chùa Hàng hash; health-world T1/T3 thiếu horizon PNG (cùng URL/hash asset trên BASE); E3b thiếu audit fixture vì sparse checkout (BASE sparse control tái hiện ENOENT). CIFIX93 nhahat metadata thêm frontage/columnHeight/columns đã hỏng giống trên base, không phải vượt cap của gói mới.
- NXJc/NXJcc timeout trong selector: BASE 2/0/0 và final retry 2/0/0, lưu `base-nxjc-rendered.log`/`final-nxjc-retry.log`; ghi load failure ban đầu, không gán thành regression đã tái hiện identically.
- Server I1a/I1e: đúng assertion thiếu `/work/i1a-restart-*` và `/proc/self/task/<pid>/children` tái hiện trên BASE, `base-server-fixtures.log` 0/2/0; chỉ hai assertion này là base/env. NX112 trong selector trượt điều kiện content phải khớp Git HEAD (60≠0) khi bản sửa chưa commit; chạy lại sau code commit đạt `6/0/0 (pass/fail/skip)`, exit0, không sửa test.
- NX140: ba assertion selector vẫn chưa qualified. BASE control gặp ERR_MODULE_NOT_FOUND trước cùng phase (`base-server-nx140-ready.log`), khác lỗi final về minimized replay / child-rss-ceiling; không miễn bằng nhãn identical-to-BASE. Lượt control đầu thiếu chính thư mục output riêng được giữ ở base-server-nx140.log, đã tạo thư mục rồi chạy lại; không dùng lỗi setup đó làm chứng minh.
- NX07/NX75/NX76: BASE tái hiện các lỗi unsupported darwin / Linux `/proc` supervisor. Chỉ miễn đúng assertion được đối chiếu, không coi mọi lỗi của toàn file giống nhau; BASE standalone có thêm lỗi fixture không có trong selector.
- I1e cleanup fixture trên BASE tái hiện assertion rồi để interval sống; bounded run exit 124 sau cleanup own descendants. Selector chỉ dừng hai interval con đã chứng minh ancestry về deadline PID 29876 và cwd trong worktree (`selector-owned-fixture-cleanup.json`). Không signal process khác; lỗi test được giữ.
- Các ca chưa có đối chứng assertion riêng và skip hiện hữu không được tự gắn nhãn base/env. `regression-classification.json` ghi trạng thái sau rerun cho từng file. Raw failed-files cuối của lượt selector: `server/test/i1a_economy.test.js, server/test/i1e_internal.test.js, server/test/nx112_u18_cohort.test.js, server/test/nx140_gateway_seq_fuzz.test.js, tests/a10_lm_night.test.mjs, tests/centralstrip_integration.test.mjs, tests/e3b_buildings.test.mjs, tests/gfx_xb2c_health_world_t1.test.mjs, tests/gfx_xb2c_health_world_t3.test.mjs, tests/gfx_xb5bsl_slices.test.mjs, tests/i18n/nx127_content.test.mjs, tests/i18n/nx131_js_scan.test.mjs, tests/lm/cifix93_profile_budget.test.mjs, tests/lm/nx122_ubnd.test.mjs, tests/lm/nx123_rap78.test.mjs, tests/nx86_mackit_negative_fixture.test.mjs, tests/opsq_square_ground.test.mjs, tests/pages/build_pages.test.mjs, tests/pages/cifix76_rg4a_oracles.test.mjs, tests/pages/czp2_release_refs.test.mjs, tests/pages/glb_parts.test.mjs, tests/v2/fixtures/nxjc/rendered.test.mjs, tests/v2/i1e_activation.test.mjs, tests/v2/nx07_migration_scope.test.mjs, tests/v2/nx75_migration_fixture_lifetime.test.mjs, tests/v2/nx76_phone_fixture_ownership.test.mjs, tests/world1_ridge_dragons.test.mjs`. Các lỗi đã rerun xanh vẫn giữ trong raw aggregate, không trừ thủ công khỏi TEST_SELECT. Báo cáo không chứng nhận toàn bộ selector xanh hoặc mọi skip parity.

## A4 — ảnh, ties và điểm trung thực

1448×1086, DPR1, seed1411, 10:00/clear; bổ sung V7 night cùng pose. E/cameras.json freeze trước sửa sản phẩm vòng này, hash `8e36511ca5e46f747d2d4680438249c65ededb8f3c5810591ba002e3745e1aae`; 32 ties từ ảnh+map gốc, không candidate fit. Tuy nhiên low residual không đủ chứng minh đúng physical correspondence.

| View | 4 ties | Max residual / diagonal | Uncertainty | Tình trạng |
|---|---:|---:|---:|---|
| CVH_V1 | 4 | 0.849% | 2 m | provisional; palace correspondence usable for inspection |
| CVH_V2 | 4 | 0.509% | 5 m | provisional monument anchor |
| CVH_V3 | 4 | 4.725% | 2 m | corner correlation provisional |
| CVH_V4 | 4 | 2.634% | 3 m | FAIL physical pose: eye across lake |
| CVH_V5 | 4 | 2.087% | 3 m | gateway provisional |
| CVH_V6 | 4 | 2.084% | 15 m | shelter anchor not qualified |
| CVH_V7 | 4 | 6.534% | 15 m | FAIL >5% |
| CVH_V8 | 4 | 23.206% | 10 m | FAIL >5%, neighboring facade |

Eye/target/FOV và từng tie numeric đầy đủ trong cameras.json, nguồn/độ bất định trong survey.json. Không refit V4/V5/V6 sau khi thấy candidate. Hall đã chuyển về footprint tròn và tháp về footprint chữ nhật NW, nhưng các khung frozen vẫn chưa qualified. Feature receipt mỗi subfeature chưa được freeze trước modelling: **NOT RUN**; features.csv hiện là bản reconstruct sau modelling, không backdate.

Thứ tự điểm layout/scale/colour/silhouette (0..5); cần mỗi điểm ≥3 và ≥BASE, tổng ≥16 và ≥BASE+2. Quan sát riêng tất cả tám sheet cho cả tier; ratings không phải chứng nhận photogrammetry khi calibration chưa đạt.

| Tier/view | BASE | FINAL | Kết quả |
|---|---|---|---|
| T1 CVH_V1 | 1/2/1/1 = 5 | 3/2/3/3 = 11 | FAIL |
| T1 CVH_V2 | 0/0/1/0 = 1 | 1/1/2/1 = 5 | FAIL |
| T1 CVH_V3 | 0/0/1/0 = 1 | 2/2/3/3 = 10 | FAIL |
| T1 CVH_V4 | 0/1/1/1 = 3 | 1/1/2/2 = 6 | FAIL |
| T1 CVH_V5 | 0/1/1/1 = 3 | 1/1/2/1 = 5 | FAIL |
| T1 CVH_V6 | 0/0/1/0 = 1 | 2/2/2/3 = 9 | FAIL |
| T1 CVH_V7 | 0/0/1/0 = 1 | 0/0/1/0 = 1 | FAIL |
| T1 CVH_V8 | 0/0/0/0 = 0 | 0/0/0/0 = 0 | FAIL |
| T3 CVH_V1 | 1/2/1/1 = 5 | 3/2/3/3 = 11 | FAIL |
| T3 CVH_V2 | 0/0/1/0 = 1 | 1/1/2/1 = 5 | FAIL |
| T3 CVH_V3 | 0/0/1/0 = 1 | 2/2/3/3 = 10 | FAIL |
| T3 CVH_V4 | 0/1/1/1 = 3 | 1/1/2/2 = 6 | FAIL |
| T3 CVH_V5 | 0/1/1/1 = 3 | 1/1/2/1 = 5 | FAIL |
| T3 CVH_V6 | 0/0/1/0 = 1 | 2/2/2/3 = 9 | FAIL |
| T3 CVH_V7 | 0/0/1/0 = 1 | 0/0/1/0 = 1 | FAIL |
| T3 CVH_V8 | 0/0/0/0 = 0 | 0/0/0/0 = 0 | FAIL |

V1 rõ facade/lattice/emblem và sân lát hơn nhưng tỷ lệ phân khối/kính/exposure còn khác; V2 monument bị cây/shelter che; V3 cỏ và cây che tên; V4 qua hồ; V5 tương quan gateway/hall/tháp sai; V6 shelter lệch phải/rộng và thiếu bối cảnh vỉa hè; V7 bỏ lỡ plinth; V8 nhìn vào nhà lân cận. V7/V8 không được cộng điểm cải thiện.

Đã chạy CIEDE2000 (đối chứng Sharma=2.0425), aspect/area diagnostics trong ROI lấy chỉ từ reference, cùng ROI cho BASE/final, không normalize exposure hoặc candidate-fit. Semantic masks chỉ là proxy, chưa phải silhouette polygon được xác nhận; vì thế không dùng các số PASS của proxy để chứng nhận gate ảnh. Tất cả 16 colour comparisons vẫn FAIL ngưỡng ΔE≤15.

| View/tier | Aspect ratio error (≤.10) | Area ratio (≥.90) | Median ΔE2000 (≤15) |
|---|---:|---:|---:|
| CVH_V1 T1 | 0.000 | 1.498 | 17.84 FAIL |
| CVH_V1 T3 | 0.000 | 1.484 | 18.50 FAIL |
| CVH_V2 T1 | 0.067 | 1.357 | 27.66 FAIL |
| CVH_V2 T3 | 0.086 | 1.054 | 31.45 FAIL |
| CVH_V3 T1 | 0.356 | 0.408 | 29.11 FAIL |
| CVH_V3 T3 | 0.311 | 0.423 | 27.06 FAIL |
| CVH_V4 T1 | 0.336 | 0.761 | 28.22 FAIL |
| CVH_V4 T3 | 0.275 | 0.719 | 28.79 FAIL |
| CVH_V5 T1 | 0.169 | 0.760 | 32.77 FAIL |
| CVH_V5 T3 | 0.079 | 0.703 | 34.22 FAIL |
| CVH_V6 T1 | 1.217 | 1.042 | 23.69 FAIL |
| CVH_V6 T3 | 1.225 | 1.049 | 23.93 FAIL |
| CVH_V7 T1 | 1.649 | 0.006 | 37.62 FAIL |
| CVH_V7 T3 | 0.894 | 0.002 | 37.36 FAIL |
| CVH_V8 T1 | 0.000 | 0.359 | 38.39 FAIL |
| CVH_V8 T3 | 0.023 | 0.052 | 31.74 FAIL |

`photo_metrics.json`, `photo_scores.json`, features.csv và private/CVH_V*-photo-base-final.png là bằng chứng riêng. Owner frames đúng bốn tên dưới E/owner: palace-day-T3.png, youth-day-T3.png, youth-night-T3.png, round-hall-T3.png. Inspection poses cho youth/hall là supplemental, không thay frozen A4 poses. Strip ấm thấy trong night frame; biển và hall vẫn có che khuất nên readability toàn scene chưa đạt.

## A5 — deterministic và timing

Native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, __hp.tier=1/3, DPR1, gpulock; manifests tag `reviewed` khớp hash nguồn cuối. Không D3D11/SwiftShader cho GPU claim. Own inventory gồm cả representation LOD: 5+6=11 bucket; không thêm shadow/light/updater. Texture delta dưới 8/32 MiB, atlas dưới 1024/2048 giới hạn.

Counter delta quanh renderBufferDirect tính mọi pass, multi-draw/instances theo Three counters, 12 complete frames/view. `inventory.render` cũ chỉ là pass cuối (T3 fullscreen), đã loại khỏi kết luận.

| View | T1 BASE→final (own) | T3 BASE→final (own) |
|---|---:|---:|
| CVH_V1 | 66→62 (7) | 124→116 (7) |
| CVH_V2 | 168→168 (3) | 207→197 (3) |
| CVH_V3 | 801→799 (2) | 678→671 (2) |
| CVH_V4 | 213→211 (2) | 227→221 (2) |
| CVH_V5 | 620→616 (2) | 542→534 (2) |
| CVH_V6 | 62→58 (8) | 121→112 (8) |
| CVH_V7 | 136→128 (4) | 202→194 (4) |
| CVH_V8 | 394→391 (9) | 369→364 (9) |

Mọi view đạt BASE+12 và own≤12. deterministic_views.json/native-counts-reviewed.json còn ghi triangles, materials/programs từng view và texture/mesh inventory; zero page/shader error, các local asset 404 giữ riêng và đã có trên BASE.

Timing: 3 BASE noise +6 interleaved BASE/final pairs/tier, warm10 s +route30 s, V1–8 mỗi2 s rồi14 s opera→stadium→palaces→An Biên→opera; route.json freeze cùng camera. APPROACH_CVHKHU2 làm timing/noise INFORMATIONAL trên Mac chung; không retry để ép một timing PASS và không dùng nó chặn GO. PHOTOPERF quiet-machine/laptop RTX4060 T3 +Mac T1/T3+LITE chưa chứng nhận ở job này.

| Tier | Median BASE/final FPS | Metric/view noise >5% | Page/shader errors |
|---|---:|---:|---:|
| T1 | 60.002/60.002 | 15 | 0 |
| T3 | 60.002/60.002 | 14 | 0 |


## Worker/cache/fallback

native-worker-reviewed.json: cold→cache có actual hits, fallback actual=true, geometry/metadata bằng byte cả T1/T3. GPU-sampled lattice 512×73/1024×146 có đúng một bright component, không detached blobs. Cold/cache texture hashes trùng. Fallback shared stucco drift:

| Tier | Cold hash prefix | Fallback hash prefix | BASE control |
|---|---|---|---|
| T1 | 47dfc32a5b99 | aef6cbf24a38 | baotang_stucco có đúng cùng cặp |
| T3 | 17f8b5747572 | b1d292d7ac7f | baotang_stucco có đúng cùng cặp |

Vertical-row flip không giải thích hash; baotang glass/tile/sign và nhaken floor trên BASE cũng drift. Local font readiness dùng đủ ba subset vendored Be Vietnam Pro 700 giống worker, nhưng không chữa hết drift. Custom signs vẫn khác fallback; finding 11 cho phép chứng minh tồn tại trên BASE, không được gọi toàn texture parity PASS. Không sửa shared codec/cache/worker ngoài scope; dedup.json giữ status FAIL cho exact texture equality và riêng các bằng chứng pass.

## Test oracles updated

Authority: MAC HOST RULES 14/11 cho phép sửa tối thiểu assertion pin đúng hành vi cũ mà task bắt buộc đổi; extension finding 10 cho phép mapping/NHAKEN/OPSQ/offgraph. Không xóa test, không nới assertion của feature khác. Các cap hằng vẫn 142000/340000 và OLD_COUNTS/OLD_BUDGETS/upstream/opt-in/flames/HVT giữ nguyên.

| File:line cuối | Trước → sau | Quyết định được dẫn |
|---|---|---|
| tests/a11_lm_budget.test.mjs:17,19,23 | membership/centroid cũ → thêm hai module, cvhkhu site centroid; thêm đúng module cap assertions | Original §1 registration; §3 fixed allocations |
| tests/nx142_lm_budget.test.mjs:26,94,118 | không có own ledger → literal 1345/8427 T3,1217/6095 T1; trừ own khỏi subtotal upstream rồi cộng own độc lập | Original §3 independent subtotal; finding 9 RAW binding |
| tests/nhaken2_integration.test.mjs:38,42 | chỉ normalize nhaken/hoanbien → thêm hai tên, CVHKHU_SITE, hai title pairs và đúng scoped publication hook; vẫn so toàn nguồn còn lại | Explicit extension finding 10 |
| tests/lm/m2l5_ben_nghieng.test.mjs:15,16,18 | registry/index pins và 17 default modules → pins dưới đây + đúng 2 rows, giữ dummy order | Mandated default/all includes both once; host oracle authority |
| tests/lm/nx142_wave3_register.test.mjs:237,244 | default/registry list cũ → +viettiep,+cvhkhu; original 5 opt-ins giữ nguyên | Original §1 activation contract |
| tests/lm/nhaken2g_caps.test.mjs:25 | T3/T1 total 304903/133113 →314675/140425, đúng delta own9772/7312; cap không đổi | Original §3 ledger + finding 9 |
| tests/lm/nx122_ubnd.test.mjs:25 | integrated end marker Cung Văn hoá Lao động → CVHKHU2 retirement comment; historical SOURCE/hash và UBND buffer pins giữ | Original §1 remove old palace build at source |
| tests/lm/nx123_rap78.test.mjs:35 | end marker Cung Văn hóa Thanh Niên → CVHKHU2 youth retirement comment; rap78 sourceSHA/counts không đổi | Original §1 remove old youth build at source |
| tools/qa/i1_offgraph.mjs:33,34,38 | index/registry source pins + finite module names cũ → current pins +hai tên; idle_build pin giữ nguyên | Explicit extension, chỉ sau real offgraph failure |
| tests/fixtures/opsq/centralstripf_t1.json:1; centralstripf_t3.json:1 | generated sourceHash 4de6c0cde60c710e50d38559d483ac79d9a4eb3a6eb1fb2ce7741042c796f03b →6dd9e77e5ff2cd0a2c08b686f92d2fbd6c139c5cda5ecca3921b35e674b5674d | Explicit OPSQ generated-capture extension |

Full index pin: `c19c8402673677615a812b001e003b431f520b091d55ff6e3b6dff74fee4641f` → `8867e91370f03934431935312c79ee45c9b8745fd61c4091d5bdf75cc0d47cd8`. Registry pin: `ec15ffa008819221a184ba0025cc94fd40196f0534c6f79f6661ed249e60a68e` → `c571ef629ed7123d4c6f28d27d9624d4c19492c4d84730ce3a4d502713f7057e`. Generator/receipts: regenerate_oracles.mjs, refresh_pins.py, final-pin-regeneration.json, offgraph-regeneration.json trong E; không hand-edit hashes.

OPSQ chạy generator thật installGroundCapture/captureGround/checkGround/captureStripSeams/checkStripGround trên Metal, copy nguyên generated output, không sửa hash bằng tay. Giải mã 32661/32661 cell mỗi tier: flags, surface/foot heights và mesh/material/group hit records đều giữ, chỉ bỏ traversal meshKey khi đối chiếu identity. Scan +14 triangles/+1 mesh do bố cục scene mới; jet động có sample height khác được giữ trung thực. sourceSha trong capture là pre-edit merge HEAD, sourceHash/sourceFiles chỉ rõ working-tree bytes, không tuyên bố capture ở commit đó. Historical base/after captures và mọi assertion C1–C8 giữ nguyên; `opsq-regeneration-diff.json` ghi trước/sau.

XB9 chỉ thêm hai module age và năm legitimate excluded-bucket rows (stucco/atlas/sign/instance) ở content/gfx/lm_materials.json:5,184; không đổi converter/library/threshold. Không sửa CENTRALSTRIP, CIFIX93, A10, i18n baselines hoặc release assertions để giấu lỗi.

## A6, scope và self-review

- diag qua own ephemeral wrapper `node tools/qa/cvhkhu2/diag.mjs --software`: exit1 trên final và BASE vì local assets thiếu (Lê Chân), functional traffic invariants giống nhau, parkHit=1 cũ. Đây là CPU functional diagnostic, không phải GPU claim; diag.log/diag-base.log.
- `node tools/waterbfs.mjs`: exit0; `node tools/ci_brand_grep.mjs`: exit0 ở nguồn cuối (brand-reviewed.log); content/brand findings mới=0. Giữ debt pre-existing trong log, không chỉnh scanner.
- scope.json: tất cả changed/untracked nằm WRITE_SET+extension+những oracle tối thiểu ghi trên; protected kit/worker/cache/ui_text/terrain/polys/traffic/release tools giữ hash. Một hook, Provides/Requires qua test. KNOWLEDGE chỉ cập nhật section CVHKHU2 đã append, prefix base giữ byte.
- Dispatch open-scope/queue union/intersections không được cấp làm input: **NOT RUN**, scope.json không tự chứng nhận trạng thái các job khác hoặc backdate receipt trước modelling. Không thêm RGBUILD2 dependency.
- `git diff 8870591ecdaf0713b3014f2e1ea01595e4980a78 --stat`, `git diff --check` và receipts commit/scope trong E. Native servers/Chrome đóng trong finally; process cleanup chỉ cho descendants do job tạo, có ancestry+cwd receipts. Không push/deploy.
- Self-review chi tiết E/self_review.md: F1–F7 structural checks pass nhưng photo/readability/placement còn FAIL; A1/A2/deterministic A5 pass; A3 mixed và A4 fail. FPS quiet-machine NOT RUN là work PHOTOPERF theo APPROACH, không blocker hiện tại.

## Incidental

Không có chỉnh sửa census ngoài WRITE_SET dựa trên ngoại lệ ≤10 dòng. Năm test-oracle files ngoài scope gốc được liệt kê tường minh theo standing directive; hai OPSQ generated fixtures/offgraph/NHAKEN/XB9 theo extension. Evidence, BASE export, owner JPG/PNG/sheets đều không commit. Các giới hạn photo, release packaging và CENTRALSTRIP old-oracle delta được giữ để reviewer quyết định phần cải thiện có thể merge.

STATUS: NO-GO: photo-match/calibration chưa đạt; JSON biển hiệu chưa có trong manifest phát hành; CENTRALSTRIP còn old-oracle delta do cây bắt buộc loại.
