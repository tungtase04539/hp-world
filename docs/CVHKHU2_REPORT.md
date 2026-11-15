# CVHKHU2 — báo cáo nghiệm thu

Bản dựng đã thay hai khối cũ bằng module thủ tục và có hồi quy đỏ/xanh, nhưng **chưa đạt nghiệm thu ngân sách, ảnh, va chạm, tích hợp và hiệu năng**. Không phát hành, push, deploy hay tạo dependency cho RGBUILD2.

- Base ghim / parent: `cf6d5494b5ad0805f24078601221c9657f64b6ae`; branch `mac/CVHKHU2`. Commit hoàn tất được ghi trong bản E sau khi commit; bản báo cáo trong commit không tự ghim SHA của chính nó.
- Bằng chứng riêng: `/Users/macstudio/hp-world-work/jobs-out/CVHKHU2`; thời điểm cập nhật `2026-11-15T03:51:16.641151+00:00`. 27 JPG PHOTOREF_1411 và README được đọc qua MAC_ATTACH. Ảnh/chân dung/biển số/quảng cáo không đưa vào texture, commit hoặc báo cáo công khai.
- Phạm vi: hai producer, registry/targets, gỡ legacy/claim/collider trong world, signs JSON, hai hồi quy mới, A11/NX142, công cụ QA riêng, báo cáo và đúng một mục KNOWLEDGE. 19 đường dẫn mở rộng hiện kiểm; không có vi phạm WRITE_SET. 13/13 hash bảo vệ giữ nguyên. Dispatcher open scopes/FU/union graph không có trong đầu vào: **NOT RUN**, không tự chứng nhận intersections=0 hay reachability.

## Thay đổi

`viettiep.js` dựng cung thấp màu trắng, cánh kính, dải ngang, lưới lùi, một huy hiệu cam bên phải, biển vàng, trụ và bậc có hỗ trợ. `cvhkhu.js` dựng tháp kính opaque, khung trên, cánh thấp, vòm mặt trời trừu tượng và cầu vồng riêng, nhà tròn, cột phù điêu riêng, cổng lá/hoa nguyên bản, bảng PHỐ ĐÊM tự đứng, quảng trường một draw, nhà chờ và phần thiếu của đại lộ.

Gỡ producer cung cũ, nhãn thanh niên sai, claim bbox cũ và collider r30 ngay tại nguồn; giữ một hook. `off` không phục hồi legacy; `only` chọn đúng module; mặc định/all dựng mỗi module một lần. Giữ LM.viettiep, footprint gốc và bệnh viện bvviettiep. Claim `plaza` trong public outline loại nhà fabric khỏi đường tới tượng nhưng giữ street trees; claim landmark chỉ phần khu thanh thiếu nhi phía bắc. Không sửa makeCtx, margin, shared kit, worker/cache, bộ dựng cây js/trees.js, terrain, manifest, pins hoặc goldens.

Hai tên chính thức và PHỐ ĐÊM đi qua literal contentTable/contentText/drawUiText và JSON NFC. Không chép hình ảnh/motif nhận diện hay thêm đèn/shadow/callback. Band near 220 m dùng far-hide hiện hữu; khối chính, lối vào và silhouette giữ ở mọi TIER.

Hai điều khoản triển khai còn thiếu: props ngoài quảng trường cũng được gộp vào buffer, không dùng InstancedMesh (own instances = 0); bản xa giữ khối core và bỏ near detail, chưa có impostor tự vẽ riêng. Cả hai được ghi FAIL so với yêu cầu cụ thể, dù số tris/calls hiện dưới trần.

## Ngân sách và đường đi

Giữ đúng A 14/11 18:55 đã có trong base: `LM_TOTAL_BUDGETS = {3:340000,1:142000}`. Không cộng lại increment và không lấy tín dụng gỡ legacy world. Trần riêng Việt-Tiệp 3.500/9.000, khu thanh thiếu nhi 6.500/18.000, 6 calls/module, gói 10.000/27.000 và 12 calls.

| Tier | BASE checker RAW | Việt-Tiệp tris/calls | Khu thanh thiếu nhi tris/calls | FINAL RAW / cap | Còn RAW |
|---|---:|---:|---:|---:|---:|
| T1 | 132,567 | 1,912 / 3 | 5,805 / 6 | 140,284 / 142,000 | 1,716 |
| T3 | 302,499 | 2,196 / 3 | 9,001 / 6 | 313,696 / 340,000 | 26,304 |

Checker T0=140.284, T2=300.164, đều xanh ở RAW. Gói mới 7.717/11.197 tris, 9 calls; quảng trường và toàn bộ cọ/cột/đèn/cờ/mặt lát mới một draw. Hai module mới không có cây hàng đợi. 16 cây đại lộ giữ nguyên; loại 18 cây nằm trong footprint khối mới; cây ngoài parcel, mesh ngoài khu đo, roads và sidewalks giữ hash. Delta texture+mips T1/T3: 2.294.954/9.179.818 byte, dưới 8/32 MiB.

**Ngân sách toàn phần FAIL.** Audit cuối không dùng số instance live bằng 0 trước khi tree LOD cập nhật. Nó đếm từng cây giữ lại một lần theo near kit, đồng thời ghép 28 cây LM đang có với record thật ngoài checker: ít nhất 11.590/27.376 tris T1/T3. BASE có tính số cây đã ghép là 144.157/329.875; FINAL tối thiểu **151.874/341.072**, vượt cap **9.874/1.072**. Một vị trí NHNN chưa ghép và cây của các module opt-in không xuất hiện trong probe default chưa được cộng; không lấy đây làm tổng đầy đủ hay dùng subtotal RAW để tuyên bố PASS. Audit exit 1; caps/installedVegetation=false. Toàn thành phố có 8.478 cây sau thay đổi, near-kit envelope 4.563.786/9.879.081 tris, ghi riêng với city/render số đo native; không cộng toàn bộ cây phố vào trần LM hoặc lấy tín dụng gỡ cây để tăng cap.

Sáu tuyến thật T1/T3 và các tuyến producer T0–T3: capsule .35 m, mẫu mỗi .25 m, cả hai mép hành lang 1.5 m đều không bị đẩy; bậc có deck hỗ trợ. Toàn bộ buffer hữu hạn, normal hợp lệ, không triangle suy biến theo hồi quy. Audit neighbours chỉ chứng minh mesh hoàn toàn ngoài parcel; **chưa chứng minh từng primitive trong batch toàn cục hoặc toàn tuyến sidewalk xa tới cửa**.

**Collision parity FAIL:** source review phát hiện tường nhà tròn tạo collision wedges trong vòng lặp n=32/64 theo T1/T3 (`js/lm/cvhkhu.js:120–135`). Các hành lang đã thử đều thông nhưng điều đó không chứng minh hình collision giống hệt. collision-review.json ghi đúng source/hash/line; toàn bộ lane giữa tower/hall và kiểm tra self-intersection/floating độc lập vẫn chưa hoàn tất.

## Đỏ/xanh và các cổng

| Cổng | Kết quả / lệnh và bằng chứng |
|---|---|
| A1 executable regressions | FINAL preload: 45/0/0; plain: 45/0/0 (pass/fail/skip). BASE cùng hai file: 1/44/0 và 1/44/0; 44 assertion đỏ về module/caps/features/retirement/đường đi, không lỗi import/setup. `CVHKHU2_ROOT` áp dụng mọi import/probe sản phẩm. Xem red-green.json. |
| A1 toàn bộ yêu cầu pixel/photo | FAIL / NOT RUN: hai test mới chứng minh phần hình học và ink bounds, không thay thế phép đo ảnh độc lập. |
| A2 | Checker RAW PASS all/touched, tier 0/2 và BASE `--root E/base`; audit toàn phần FAIL, exit 1: cây LM ngoài checker đẩy subtotal qua cap; còn match chưa giải quyết. `node tools/qa/cvhkhu2/audit.mjs --base cf6d5494b5ad0805f24078601221c9657f64b6ae --out E/budgets.json`; audit-final.log. |
| Worker/cache/fallback | Geometry + metadata PASS hai tier, cold/cache giống nhau; texture GPU-sampled của fallback khác hash: FAIL, chưa chứng nhận visual parity. native-worker-final-gpu.json, dedup.json. |
| A3 | FAIL: có hồi quy tích hợp mới; selector chọn hẹp, không full. Kết quả chính bên dưới. Sáu file tăng thêm sau QA tools được chạy đúng nhóm: 44 pass/0 fail/0 skip. |
| Release list bắt buộc | 61 pass/2 fail/0 skip; A11/NX142 xanh. A10 hash arm64 và RG2 thcsnq literal lặp lại trên BASE. release-gates-final.log, base-rg2-head-isolated.log. |
| A4 | FAIL: không có bốn photo/world ties độc lập trước modelling, residual <=5% chưa được chứng minh; tất cả 16 view dưới điểm tối thiểu. |
| A5 | FAIL ở lần đầu; retry complete. Công thức noise/pair không được nới. Xem phần perf. |
| A6 diag | exit `1`; BASE exit 1 với đúng cùng bảy console 404: base/env, không là lý do NO-GO riêng. diag-final.log, diag-base.log, diag-comparison.json. |
| A6 water / brand | exits `NOT RUN` / `0`; waterbfs.log, brand-final.log. |
| Contracts / protected / diff | Requires/Provides PASS; 13 hash bảo vệ PASS; prefix KNOWLEDGE cũ giữ byte; diff --check PASS tại lần kiểm cuối. scope/protected-after/contracts/knowledge-prefix JSON. |

Harness mặc định dùng nullish coalescing và bỏ hẳn query lmproc khi kiểm mặc định; cả final/plain/preload và BASE đã được chạy lại sau sửa harness (a1-final-refresh.json).

Các lệnh dài dùng deadline.py giới hạn theo deadline 180 phút và xác minh ancestry + cwd trước mọi signal. Không chạy full suite. New tests không có skip/TODO.

## TEST_SELECT

Preview cuối: `full=False`, chọn 861/1873 file. Lệnh dùng bản đính kèm MAC_ATTACH với base ghim, timeout 5.400 giây; chờ slot 220.499 ms được giữ nguyên, không dùng làm lý do NO-GO.

```text
TEST_SELECT_INFO base=cf6d5494b5ad0805f24078601221c9657f64b6ae changed=12 selected=855/1873 full=no graph_ms=675 parsed=5353 reparsed=2
TEST_SELECT pass=7268 fail=129 files=854 ms=5178868 skip=36
TEST_SELECT pass=2053 fail=5 files=245 ms=2190974 skip=5
```

Lần `--base ... --run` chính kết thúc wrapper exit 124 ở mốc 5.400 giây, lúc nhóm server đang chạy; dòng files=854 là tập kế hoạch sau Darwin quarantine, không chứng minh toàn bộ file đã hoàn tất. Nhóm server được chạy lại đúng 245 file đã chọn bằng exported runTests của cùng selector và cùng semaphore Mac, không mở rộng graph hoặc chạy full suite; wrapper exit `1`. Lệnh/manifest bổ sung trong resume-server.mjs và test-select-server-run.log. Hai aggregate ghi riêng vì không cộng trùng các ca server đã chạy trước ngắt. 36 skip trong aggregate chính và 5 skip trong nhóm server bổ sung thuộc các test hiện hữu; không cộng hai nhóm vì có thể trùng. Lý do ở selector-skips.txt và test-select-server-run.log; chưa chứng nhận toàn bộ skip parity với BASE, còn hai test mới luôn zero skip.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo cấu hình Mac, Linux CI chạy lại. Các test browser được chọn đã chạy headless; chúng không được dùng làm chứng nhận GPU Metal. Preview rộng thêm sáu file do công cụ QA/KNOWLEDGE, cả sáu đã được chạy bổ sung; xem selector-increment-*.log. Không chạy FULL dù từng preview tạm bị Git core.worktree sai làm mất base; đã sửa bookkeeping và preview lại trước khi chạy gì.

## Phân loại hồi quy

- **Introduced / chưa giải quyết:** XB9 thiếu mapping cho hai module trong `content/gfx/lm_materials.json`; finite import/source pins trong i1_offgraph bị đổi bởi registry/index bắt buộc (LTSTADaFUFU, G3a/G3c, G4A–E, I1c); normalization registry/targets của NHAKEN2 chưa nhận các hàng mới; OPSQ yêu cầu capture mới theo hash toàn world. Những cấu hình/pins nằm ngoài WRITE_SET, không sửa allowance hay giả dữ liệu.
- **base/env đã đối chiếu:** A10 hash, XB5bSL dispatch tape, NX86 `/proc`, REL1 esbuild top-level-await ở thcsnq_materials không đổi, world1 Chùa Hàng hash arm64, browser health thiếu horizon, RG2 school literal; NXJc Start timeout và ca focus phụ thuộc lặp lại trên BASE. I1e timeout cleanup lỗi `/proc` cũng lặp lại khi chạy BASE riêng.
- **Server base/env:** cùng hai ca I1a/I1e được chạy riêng trên BASE: thiếu `/work/i1a-restart-*` và `/proc/self/task/<pid>/children`. base-server-fixtures.log/json; chỉ miễn đúng các lỗi quan sát này.
- **NX140 mixed / chưa giải quyết:** cả ba ca cùng tên cũng đỏ trên BASE, nhưng phase và thời lượng khác; giữ lỗi chưa giải quyết, không miễn cả file. base-server-nx140.log/json và test-select-server-run.log.
- **CENTRALSTRIP mixed:** BASE đã sai hash cây arm64; FINAL còn có delta -18 cây trong footprint mới bắt buộc. Không gọi toàn bộ kết quả này là lỗi giống hệt BASE. Ledger riêng giữ cây ngoài parcel.
- **Checkout fixture gap:** E3b thiếu `audit/herokit_keep_v1.json` trong sparse worktree, nhưng BASE archive đầy đủ qua; không gọi là lỗi BASE giống hệt và không chép fixture ngoài WRITE_SET.

BASE subset REL1/world1 có 77 pass/2 fail; subset phân loại bổ sung có 135 pass/21 fail. Các ca mapping/offgraph/NHAKEN2/OPSQ qua trên BASE. Danh sách file lỗi cuối của selector ở regression-classification.json và log gốc.

Các lỗi khác của selector được lưu đầy đủ trong selector-failures.json. Những ca chưa có đối chiếu BASE riêng nằm ở `unclassified` trong regression-classification.json, vẫn là lỗi chưa giải quyết và không được tính là base/env. BASE bổ sung để phân loại được lưu trong base-extra-classification.log/json; không dùng kết quả một assertion để miễn toàn bộ file có nhiều lỗi khác nhau.

## Test oracles updated

Không cập nhật oracle ngoài WRITE_SET. A11/NX142 chỉ thêm membership/site centroid, hai row caps và phép đo riêng CVHKHU2, trừ own measurement khỏi upstream subtotal độc lập. OLD_COUNTS/OLD_BUDGETS/upstream/opt-in/frustum/flames/HVT và historical failures giữ nguyên. Không repin toàn bộ hay expected=actual.

## Ảnh, điểm và giới hạn

Camera seeds, FOV, viewport 1448×1086, DPR1, seed1411, 10:00/clear được đóng băng trong cameras.json trước build; hash `5ffc993289b0e7e78e74225b9fee69af8a9ffeb4218149db7f377b452aba5390`. Không refit theo candidate. Nhưng ties trống: **FAIL**, không tạo correspondences từ candidate. features.csv 35 subfeatures giữ nguyên; features_expanded.json nối chính xác photo/hash với camera view.

Điểm thứ tự layout/scale/colour/silhouette (0..5), quan sát trực tiếp 18 sheet riêng PHOTOREF|BASE|final và night. Mỗi điểm phải >=3 và >=BASE, tổng >=16/20 và >=BASE+2. Điểm sau là chấm bảo thủ tại seed chưa calibrated, không là photogrammetry được chứng nhận.

| Tier/view | BASE | FINAL | Cổng |
|---|---|---|---|
| T1 CVH_V1 | 1/1/1/2 = 5 | 1/1/2/3 = 7 | FAIL |
| T1 CVH_V2 | 0/0/1/0 = 1 | 1/1/2/2 = 6 | FAIL |
| T1 CVH_V3 | 1/1/2/1 = 5 | 2/2/3/3 = 10 | FAIL |
| T1 CVH_V4 | 1/1/1/1 = 4 | 1/1/2/1 = 5 | FAIL |
| T1 CVH_V5 | 1/1/1/1 = 4 | 1/2/2/2 = 7 | FAIL |
| T1 CVH_V6 | 0/0/1/0 = 1 | 2/1/2/3 = 8 | FAIL |
| T1 CVH_V7 | 0/0/1/0 = 1 | 1/1/2/2 = 6 | FAIL |
| T1 CVH_V8 | 2/2/2/2 = 8 | 2/2/2/2 = 8 | FAIL |
| T3 CVH_V1 | 1/1/1/2 = 5 | 1/1/2/3 = 7 | FAIL |
| T3 CVH_V2 | 0/0/1/0 = 1 | 1/1/2/2 = 6 | FAIL |
| T3 CVH_V3 | 1/1/2/1 = 5 | 2/2/3/3 = 10 | FAIL |
| T3 CVH_V4 | 1/1/1/1 = 4 | 1/1/2/1 = 5 | FAIL |
| T3 CVH_V5 | 1/1/1/1 = 4 | 1/2/2/2 = 7 | FAIL |
| T3 CVH_V6 | 0/0/1/0 = 1 | 2/1/2/3 = 8 | FAIL |
| T3 CVH_V7 | 0/0/1/0 = 1 | 1/1/2/2 = 6 | FAIL |
| T3 CVH_V8 | 2/2/2/2 = 8 | 2/2/2/2 = 8 | FAIL |

V1/V2 bị cây giữ lại che mạnh, mặt sân còn cỏ. V3 có tower/arch/rainbow rõ hơn nhưng cây che tên và sân sai. V4/V5 đặt tương quan hall/gateway sai trong khung seed. V6 shelter quá xa/nhỏ trong ảnh. V7 bảng generic đọc được nhưng mặt lát/bố cục khác. V8 chưa cải thiện đủ hai điểm. Biển official có inventory NFC/diacritics và ink bounds đúng nhưng bị cây che trong cảnh: FAIL readability.

Các phép đo ratio trong 10%, diện tích region >=90%, median DeltaE2000<=15 theo exposure chung: **NOT RUN**, chưa có region/camera độc lập hợp lệ; không dùng hình candidate làm reference. Night T1/T3 cùng V7 pose chứng minh static pink emission, không chứng minh màu daylight. Toàn bộ JPG/PNG/sheet ở E riêng, không được commit.

## Native performance

Native Metal: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, __hp.tier 1/3, DPR1 được lưu từng run. Route cố định: V1–V8 mỗi 2 s, 14 s opera–stadium–palaces–An Biên–opera; warm 10 s, đo 30 s. Mỗi tier 3 BASE noise + 6 interleaved BASE/final pairs; inactive page frozen. Source hashes của capture/worker/perf khớp sáu file sản phẩm hiện tại. Untagged draft runs loại khỏi nghiệm thu vì có sửa source trước khi freeze bản cuối.

Phân tích hiện dùng `perf-summary-retry.json`; retry complete. Lần đầu FPS xấp xỉ 60 nhưng timer resolution 0,1 ms chiếm >5% nhiều số render CPU nhỏ, MAD/CPU còn nhiễu; có draw-call pair +22 so với giới hạn +12. Không dùng FPS trung bình để bỏ qua những cổng này.

| Tier | BASE / final FPS median | Metric/view noise >5% | View calls fail; max rise | Cổng |
|---|---:|---:|---|---|
| T1 | 60.002 / 60.002 | 18 | 10; max +23 | FAIL |
| T3 | 60.002 / 60.002 | 17 | 1; max +15 | FAIL |

Page/shader errors không có; các 404 local assets được giữ trong log và có trên cả BASE/final (horizon, avatar/NPC, Lê Chân, audio), không tải thêm asset. Lần noise retry được giữ riêng, không ghi đè lần đầu. PHOTOPERF toàn gói trên laptop RTX4060 T3 + Mac T1/T3 + LITE là việc sau tích hợp, chưa chứng nhận trong job này.

## Sự cố QA và dọn dẹp

BASE test I1e chạy với GIT_DIR/GIT_WORK_TREE trỏ linked bookkeeping đã ghi core.worktree và identity fixture vào common Git config, đồng thời bỏ sparse skip flags của index riêng. Đã dừng đúng các PID job-owned có ancestry/cwd được xác minh, bỏ đúng ba giá trị fixture vừa ghi, phục hồi skip flags audit của index riêng theo sparse-checkout có sẵn. Product sources không bị reset; tại thời điểm sửa, HEAD/branch giữ nguyên base/mac/CVHKHU2. Không có snapshot byte config trước sự cố, nên không khẳng định khôi phục từng byte/identity cũ. Git BASE hiện có `.git` riêng trong E, dùng alternate object store đọc cục bộ, không chia sẻ settings/index; diff archive=0.

I1e trong selector cũng để lại hai interval fixture sau khi assertion `/proc` đã fail. Chỉ hai PID con đã xác minh thuộc selector này, cwd trong worktree, được SIGTERM; test failure được giữ và selector tiếp tục. Không signal PID ngoài job, không pkill/killall/kill theo port/name. Biên nhận ở git-repair.json, base-ui-stop.json, selector-owned-fixture-cleanup.json và cleanup.jsonl. Native servers/browser đóng bằng finally; không restart dịch vụ của host.

## Incidental

Không có chỉnh sửa census/registry fixture ngoài WRITE_SET. Evidence, BASE export, ảnh và logs không commit. Không sửa queue/dependency log, không deploy/push/release, không dùng subagent, API trả phí hoặc tải dữ liệu ngoài.

STATUS: NO-GO: vượt ngân sách toàn phần, collision khác tier, thiếu calibration/khớp ảnh, texture fallback chưa tương đương, hồi quy tích hợp mới và cổng A5 chưa đạt.
