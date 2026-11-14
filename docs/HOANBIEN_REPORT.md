# HOANBIENF — triển khai Hồ An Biên, kết quả NO-GO

Đã cung cấp toàn bộ tệp runtime và test yêu cầu, thay cho lượt HOANBIEN chỉ có tài liệu. Chưa đủ điều kiện nghiệm thu hoặc gộp: A4 chưa hiệu chuẩn/khớp ảnh; ba hợp đồng tích hợp xanh trên BASE bị đỏ bởi module mới; đồ thị dispatcher vẫn đặt RGBUILD2 phụ thuộc HOANBIEN. Các cổng đỏ còn lại được giữ nguyên trong bằng chứng, không có waiver.

- Nhánh: `fix/HOANBIENF`.
- BASE noibo ghim trước chỉnh sửa: `c005dfef368b74114ed5f1624a7996a3b0209784`.
- Commit triển khai đã kiểm: `fa638cb06f5733671e7eb039d67cd524bbfaf757`. Báo cáo hoàn chỉnh nằm ở commit tài liệu kế tiếp; SHA giao cuối được ghi riêng tại E/delivery.json để tránh tự tham chiếu SHA trong commit.
- E: `C:/Users/Admin/hp-world-work/jobs-out/HOANBIENF`; đối chứng nguyên bản tại `E/base`. Không merge `fix/HOANBIEN` docs-only.
- Lane laptop Windows/Chrome hệ thống/RTX 4060 D3D11; cùng GPU thật cho BASE/candidate T1/T3, không SwiftShader. Không phải phép đo Metal. Không cài package, không fetch mạng hoặc tải mô hình/ảnh mới.
- Chỉ đọc đúng 14 ảnh được chỉ định tại `C:/Users/Admin/hp-world-work/jobs-out/PHOTOREF_1411/ho_an_bien/`. Không đọc `refs/owner_photos`, không đưa ảnh hay QA evidence vào Git.

## Phạm vi, tiền điều kiện và Provides

`preconditions.json`: 19/19; `provides.json`: 6/6. Có `hoanbien.js`, `hoanbien_site.js` (HOANBIEN_SITE/planHoanbien), `hoanbien_materials.js` (drawHoanbienPaving), module/budget trong registry và TARGETS trong index, hai test geometry/integration. Registry/A11/NX142 chỉ thêm dòng import/membership/allocation/delta của Hoanbien; scheduler, opt-in, flame, HVT và các assertion upstream giữ nguyên.

BASE đã chứa NHAKEN2G với global cap T3 **340000**, T1 **142000**. Không sửa hai con số hoặc assertion pin chúng. Không còn conflict marker ở registry/NX142; cap/NHAKEN không được dùng để chặn A0. Mốc predecessor và giao cắt write set ở `scope.json`.

`scope.json` ghi actual/proposed DAG không có chu trình, nhưng `RGBUILD2` có cạnh trực tiếp và bắc cầu tới HOANBIEN, trái đặc tả. `active-scope.json` còn write set kế thừa chưa giải quyết đầy đủ; không nhận đã chứng minh mọi ACTIVE disjoint trước build. Giữ queue/deps/logs chỉ đọc theo WRITE_SET; dependency đề xuất vẫn NHAKEN2/LTSTADEXT. E/deps-final.json kiểm lại trạng thái cuối: DAG vẫn acyclic, cạnh RGBUILD2 tới HOANBIEN vẫn có. Tệp dispatcher ngoài checkout có hash khác snapshot ban đầu (mtime21:45:32UTC), vì vậy audit báo dependenciesUnchanged=false/exit1; job không sửa nó. Không cập nhật đè snapshot để che drift. Đây là thiếu hụt nghiệm thu, không phải lỗi cap.

Kiểm bảo vệ cuối: **4321** tệp có hash trước build; số đổi ngoài phạm vi **0**, số path commit ngoài WRITE_SET **0**. Giữ nguyên mapdata, world/terrain/water/roadnet/paving/trees, worker/kit/cache, assets/pins/renderer/flags/server/UI/NQ/release tools và KNOWLEDGE. Tabs Activities, Board host API v1 và fishing/kite hold split nằm trong tập được bảo vệ. Không push/phát hành, không in hoặc commit khóa, không dùng tác tử con.

## Survey và hình học

`survey.json` được tạo trước runtime edits: gốc (106.68182,20.85750), +X đông/+Z nam, đơn vị mét; lake đúng `r18133682`, 112 đỉnh outer/11 đỉnh lỗ đảo. SHA-256 lake: `36ad40f3f9c2ad05db65416bbf463043786402474c03d6f39388b1f1f52e4f13`. Không thay tọa độ/hole, không tạo mặt nước thứ hai. Các kích thước là ước lượng ảnh/OSM có sai số, chưa phải số đo hiệu chuẩn.

Site đơn giản, hẹp, khô theo bờ 52–60, dài **268,44 m**, không dùng bbox; bám đường 1006038361/2, loại water/island/road khỏi dải lát. Plan serializable, không cần live roadNet, TARGETS preclaim trước fabric. 96 khoang/97 trụ, pitch xấp xỉ 2,80 m; lan can cao1,15 m, trụ .28/cap .40 m. Có kè đá, trụ kem cũ/cap sáng, nested arch alpha-test thoáng, top/lower rail có thể tích; giữ được nước nhìn xuyên.

Granite checker .40×.40 m/inset .80×.40 m; gạch .24×.12 m, chuyển gạch đỏ/cỏ/phần cắt ngang ở phía nam; viền nhạt và hố cây khoét thật. Canvas tự vẽ có cả granite và brick, grain/joints, UV theo mét/sRGB/cache theo tier. Không dùng photo texture hoặc text atlas.

T1/T3 cùng có bốn cột cầu trắng đơn, cột tối có gờ/base (cao3,35 m, cầu .42 m), ba đèn đường bạc cao hơn; 3 cây ô đáy phẳng, 3 cây non mỗi cây 3 cọc, 4 bụi thấp, 2 cụm trúc đào lá dài/hoa hồng. Mọi cây được merge vào buffer của module và tính đủ tris. Giữ bảy record cây local cũ; census không thấy thân mới trong crown cũ. Không thêm Light hoặc callback theo frame.

Có một pictogram xe đạp và một mũi tên nguyên bản theo chiều nam trên carriageway hiện hữu; live road surface lấy cả rank offset rồi sơn cao hơn **.009 m**. Hướng/vị trí theo OSM/giả định survey; chưa có bằng chứng photo-calibrated <=5° hoặc sai số kích thước <=10%. Không sửa giao thông.

`k.terrace` đỡ mặt lát ở ground+.35 m vì core bỏ deck <=ground+.30 m; nối vỉa hè+.25 m bằng bước .10 m. Solids chỉ là rail/pier mỏng, không có blocker toàn site. `dedup.json`: 3495 điểm live mỗi tier, zero lệch foot/deck>.02 m, paint support+.009 m, không mặt trùng trong bộ tam giác mới. BASE inventory không có rail Hoanbien cũ. Buffer legacy đã release CPU array và không giữ bounds không thể census toàn diện; không nhận đã chứng minh dedup toàn thế giới tuyệt đối.

`world-audit-T1.json` và `world-audit-T3.json`: world thật/fallback, **3576** điểm/tier gồm toàn tuyến và hai approach, bước .25 m, capsule .35 m; max displacement0, hai bước approach .10 m, **96/96** khoang chặn ra hồ. Oracle ban đầu đo chiếu lên hướng cũ bị sai ở đường cong, đã loại evidence đó; phép đúng đo signed nearest distance tới toàn polyline bờ.

Native worker path: T1: PASS, 3576 mẫu, max displacement 0, 96/96 bay; T3: PASS, 3576 mẫu, max displacement 0, 96/96 bay. E/walk/matrix.json ghi tier/GPU/collision/shadow census.

Giới hạn **no new shadows chưa đạt**: Builder.flush (kit.js:730) và hydrateGeometry (idle_build.js:233) mặc định castShadow=true; native census xác nhận cả5 mesh đều castShadow=true ở T1/T3. Không có API module được phép để tắt trong cả worker/cache/fallback. Không sửa shared kit/worker ngoài WRITE_SET; không nhận module đã đáp ứng yêu cầu này chỉ vì không tạo Light.

## A1/A2 — test và chi phí

Cùng hai tệp test/loader/deps, HOANBIEN_ROOT chọn E/base hoặc candidate. A1 candidate **17/17 top-level** xanh, bốn tier wrapper mỗi wrapper chạy 7 case buffer/pixel/UV/normal/lake/hole/site/rail/cây/paint/terrace. BASE **13 fail/4 pass, zero skip**, dùng hook địa danh/world WLAKE thực để chứng minh thiếu promenade, không dùng import error/missing-file/empty substitute làm red proof. TAP: `a1-base-committed.log`, `a1-final-oracles.log`. Các lượt red cũ lỗi loader/contour đã bị loại.

Sáu mutant wrong lake/red-only paving/stacked underside/no globe/no bicycle/full-site blocker đều bị oracle ngữ nghĩa từ chối. `worker-audit-committed.log`/`worker-audit.json`: browser module-worker cold miss + worker mới IDB hit, so đúng buffer/pixel hash/terrace/collider T1/T3 với fallback; không chỉ so metadata.

|Tier|Tris module (gồm cây/sơn)|Calls/mesh|Materials|Texture+mips|Allocation|
|---|---:|---:|---:|---:|---|
|T0/T1|4739|5|5|1.667 MiB|<=5000 tris /6 calls /4 MiB|
|T2/T3|7647|5|5|6.667 MiB|<=14000 tris /6 calls /12 MiB|

`lm-hoanbien-committed.json`, `lm-all-contact-final.json`, T0/T2 logs: PASS; zero NaN/bad normals, footprint max xấp xỉ6,54 m trong margin15 m. All-module BASE **296818/128846**, candidate **304465/133585** (T3/T1, chưa flame). NX142 đo riêng queue flame **2112/1124**, tổng **306577/134709**, còn **33423/7291** dưới global cap340000/142000. Không trừ credit world cũ; HVT báo riêng. `nx142-ledger-t1.log`/`nx142-ledger-t3.log` exit0; assertion total+flames<=cap được chạy lại và xanh.

A10/A11/NX142 **24/24**; release subset A10/a1_release_guard/wlake/cifix83/pages release blockers/rg2 **62/62** cả BASE và candidate. Chạy bằng esbuild đã có qua NODE_PATH; không install. Lượt đầu thiếu NODE_PATH đã được thay bởi lượt đúng dependency. Geometry/calls/texture costs riêng ổn định; scene delta raw có traffic/asset timing nên không lấy delta âm làm credit.

## A3 — selector, Pages và hồi quy tích hợp

Preview selector: **full=false**, chọn **733/1827**, dùng BASE SHA noibo ghim thay ref noibo có thể dịch chuyển. Không chạy full suite, không FULL fallback. Lệnh cuối:

`node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base c005dfef368b74114ed5f1624a7996a3b0209784 --run --no-cache --concurrency 2 --test-timeout 900000`

Lượt đầu D1800 hết giờ dưới tải. Đã retry đúng một lượt với concurrency2/per-file timeout900000ms, D2700. I1e đã báo FAIL cleanup nhưng hai fixture setInterval vẫn giữ pipe >900s; sau khi kiểm đúng sáu PID/parent/creation-time trong cây wrapper, chỉ dọn hai hậu duệ fixture và để chính lượt selector tiếp tục. Không kill test runner hoặc đổi kết quả đỏ; E/selector-processes.json và selector-owned-cleanup.json lưu chứng cứ. Kết quả cuối exit 124 TIMEOUT (child 1), 2700.5s. Dòng literal:

```text
TEST_SELECT_INFO base=c005dfef368b74114ed5f1624a7996a3b0209784 changed=10 selected=733/1827 full=no graph_ms=2309 parsed=5265 reparsed=5265
Không có TEST_SELECT footer: xem selector-final.log, không tự tạo số pass/fail.
```

Selector còn đỏ, không có waiver. Chi tiết từng cổng ở log và `command-ledger.json`; không gom mọi lỗi thành base/env. Không chạy toàn bộ selection trên BASE để xin waiver; các lỗi khác chưa có đối chứng riêng vẫn để chưa phân loại.

Retry kết thúc **D timeout/exit124**, không có footer TEST_SELECT. Hai nhóm root207/v2 175 đã trả về; Pages34 chưa hoàn tất, 317 tệp còn lại chưa được bắt đầu. 733 là số được chọn, không phải chứng nhận đã chạy đủ. Không chạy lượt retry thứ ba hoặc full fallback. Theo APPROACH, load timeout không phải lý do NO-GO chính; các lỗi A4/integration/dependency độc lập đã đủ NO-GO.

`tests/pages/build_pages.test.mjs` :175/:449 được chạy lại trên committed candidate và untouched BASE: cùng **36** source-context findings, cùng exit1; `pages-parity.json`/hai error JSON chứng minh tương đồng. BASE full file 31 pass/3 fail (thêm NX106 load timeout); candidate full file 32 pass/2 fail, rồi hai case source-context được chạy riêng sau commit. Chỉ hai lỗi tương đồng mới phân loại BASE/ENV, vẫn không xanh cổng phát hành. A10 chạy lại xanh. Brand grep timeout900s cả BASE/final exit0, zero hits, đạt yêu cầu timeout>=600s.

Ba root cause do candidate, chứng minh cùng test BASE **3/3** xanh/candidate **0/3**, không được gọi lỗi BASE:

1. XB9 material census: `content/gfx/lm_materials.json` chưa có module/bucket Hoanbien (tests/gfx_xb9_mapping.test.mjs:29).
2. Finite computed-import inventory tại `tools/qa/i1_offgraph.mjs` thiếu module mới, làm LTSTADaFUFU test :44 và các isolation gates không còn chứng nhận. G3a/G3c final lỗi NX21_UNKNOWN_EDGE; BASE qua bước đồ thị rồi vướng lỗi Windows c: URL ở probe khác, vì vậy không phải lỗi tương đồng.
3. NHAKEN2 integration byte guard :37 chỉ strip dòng nhaken, không chấp nhận registry/index có dòng mới được spec cho phép.

Owner của ba inventory/guard trên nằm ngoài WRITE_SET; giữ nguyên, ghi rõ cần cập nhật được điều phối trước merge. Không lách bằng giấu module khỏi census hoặc nới graph fail-closed. E/integration-contract-base.log, integration-contract-final.log, offgraph-base.log, offgraph-final.log có lệnh/stack/exit.

## A4 — ảnh riêng và các phần chưa đạt

`cameras.json` khóa trước runtime edits; SHA-256 `837448fc929e294d49e1bbc5c8bc3e6829b39d48da6734d9a26f9ccc3ca551b5`. Sáu pose đúng seed spec, FOV55°, roll0, near.1/far16000; dùng cùng byte cho hai revision/tier. **Không có bốn cặp world/photo đã xác minh cho mỗi view; residual=null**, nên không có calibration<=5% hợp lệ. Không chỉnh lại pose/fit/crop candidate để nâng điểm.

Đã chụp 24 raw PNG sáu view×hai revision×hai tier ở1600×1200 DPR1 và dựng **12 plate PHOTOREF|BASE|FINAL** riêng tại E/plates; manifest có hash gốc. `match_scores.md` đánh giá từng trục/tier. FINAL tổng **8–11/20**, yêu cầu>=17/20 và mỗi trục>=4: **FAIL** cả12. Mọi tổng tăng>=2 so BASE nhưng không thay thế absolute gate. View103 thiếu globe foreground; view108 thiếu cụm trúc đào trong khung; tán/bụi còn thưa/faceted, scale/layout/background khác ảnh. Chưa có paving/grass photo-mask IoU>=.80, số đo/tolerance10% chưa được chứng minh. Những thiếu hụt này không được coi là đã nghiệm thu bằng test hình học.

Controls night/walk/overhead bicycle/far bank/Tam Bạc/Hồ Sen có raw cho cả BASE/final T1/T3. Module không có text/sign/logo/plate/people; control toàn scene vẫn có tài sản game kế thừa, chưa phải ảnh quảng bá đã làm sạch. `capture-errors.json`: mỗi root/tier có sáu resource/asset errors kế thừa tương đồng (gồm lechan.glb404); zero pageerror/shader/context errors. Vì vậy zero-error toàn scene chưa đạt.

## A5 — GPU thật và đo dưới tải

GPU mỗi run: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Ghi `__hp.tier` **1/3**, `__hp.gpu`, viewport1600×1200/DPR1, profile lite/full, seed1411, time.35/clear và asset fetch ledger từng run. Một browser do job sở hữu, gpulock, server cổng tạm; đóng trong finally.

Perf protocol hoàn tất **30/30** windows: mỗi tier3 BASE-repeat và6 cặp BASE/final xen kẽ; 10s warm+30s sáu pose. T1: 15 windows, 9 BASE/6 final, mọi view>=120frame=true; T3: 15 windows, 9 BASE/6 final, mọi view>=120frame=true. Raw frame/renderCPU p50/p95 từng view/window trong E/perf/matrix.json; noise/MAD/regression ở perf-summary.json/md.

|Tier/view|BASE frame p50/p95 ms|FINAL frame p50/p95 ms|BASE CPU p50/p95 ms|FINAL CPU p50/p95 ms|CPU-p50 noise ms|
|---|---:|---:|---:|---:|---:|
|T1/100|16.70/17.60|16.70/17.60|2.70/3.30|3.20/3.70|0.59|
|T1/103|16.70/17.40|16.70/17.50|2.70/3.30|3.10/3.50|0.30|
|T1/104|16.60/17.60|16.60/17.60|2.70/3.20|3.00/3.50|0.30|
|T1/108|16.70/17.60|16.70/17.50|2.80/3.20|3.10/3.50|0.59|
|T1/111|16.70/17.50|16.70/17.70|3.00/3.70|3.20/3.70|0.59|
|T1/112|16.70/17.60|16.60/17.60|2.60/3.20|2.90/3.40|0.30|
|T3/100|16.70/17.60|16.70/17.40|2.80/3.30|2.70/3.20|0.59|
|T3/103|16.60/17.60|16.70/17.40|2.80/3.30|2.90/3.30|0.59|
|T3/104|16.70/17.50|16.70/17.40|2.80/3.30|2.70/3.20|0.30|
|T3/108|16.70/17.60|16.70/17.40|2.80/3.40|2.90/3.50|0.10|
|T3/111|16.70/17.60|16.70/17.60|2.70/3.20|2.80/3.50|0.30|
|T3/112|16.60/17.60|16.70/17.50|2.50/3.20|2.90/3.30|0.10|

Theo APPROACH_HOANBIEN, timing/fps của máy dùng chung là **report-only**, không dùng làm lý do NO-GO. Timer resolution ước lượng từ bước timing dương nhỏ nhất giữa các giá trị BASE sau làm tròn nhiễu trừ số0.0001ms, không phải thời lượng CPU nhỏ nhất và không phải hiệu chuẩn clock độc lập. Không nhận chứng nhận quiet PHOTOPERF; các hàng noise/regression không đạt vẫn giữ nguyên trong summary. Triangle/call/material/program/texture/mesh ledger độc lập vẫn là cổng ràng buộc. Không retry quiet để đổi NO-GO vì timing.

`tools/diag.mjs --port <owned>`: candidate **exit 1, 43.3s**, BASE **exit 1, 44.4s**. E/diag-parity.json chứng minh cùng GPU/tier, cùng7 lỗi resource404, không có vấn đề bất biến thực thể/giao thông; chỉ tập lỗi tương đồng này phân loại BASE/ENV, cổng vẫn đỏ và không có waiver. Không tự sửa world/traffic ngoài scope. `tools/waterbfs.mjs`: **exit 0, 0.9s**.

## A6 — lệnh, bằng chứng và bàn giao

Mọi lệnh dài có D timeout, chỉ dừng process tree do wrapper sở hữu; không quét drive/root. `self_review.md` ghi từng gate PASS/FAIL/NOT RUN và `command-ledger.json` chứa nguyên lệnh/cwd/exit/timeout. `git diff BASE --stat` và `--check` ở E/diff-stat.txt/diff-check.txt. `protected-audit.json` chốt hash và write set; không ảnh/evidence commit. Đối chứng red/green dùng test loader/deps hiện hữu, không empty substitute hoặc import failure proof.

`final-process-audit.json` PASS: không còn harness GPU/world/diag/selector thuộc job hoặc process trùng đúng identity của cây selector đã lưu; browser/server/lease do harness sở hữu đã đóng trong finally. Không tác động process không liên quan. Báo cáo này được mirror byte-for-byte vào E/HOANBIEN_REPORT.md và E/HOANBIENF_REPORT.md.

|Gate/lượt|Kết quả|Log tại E|
|---|---|---|
|A1 candidate|exit 0, 7.4s|a1-final-oracles.log|
|A1 semantic BASE|exit 1, 11.8s|a1-base-committed.log|
|worker cold/cache|exit 0, 5.3s|worker-audit-committed.log|
|full world T1|exit 0, 27.8s|world-t1.log|
|full world T3|exit 0, 33.8s|world-t3.log|
|native capsule|exit 0, 129.1s|gpu-walk.log|
|LM own T1/T3|exit 0, 1.9s|lm-hoanbien-committed.log|
|LM all T1/T3|exit 0, 2.9s|a2-contact-final.log|
|LM T0|exit 0, 1.0s|lm-t0-committed.log|
|LM T2|exit 0, 1.1s|lm-t2-committed.log|
|A10/A11/NX142|exit 0, 5.9s|guards-committed.log|
|NX142 ledger T1|exit 0, 1.5s|nx142-ledger-t1.log|
|NX142 ledger T3|exit 0, 1.7s|nx142-ledger-t3.log|
|release BASE|exit 0, 229.2s|release-base.log|
|release candidate|exit 0, 231.5s|release-final-resolved.log|
|Pages BASE|exit 1, 695.2s|base-pages.log|
|Pages candidate :175/:449|exit 1, 317.8s|pages-175-449-committed.log|
|brand BASE|exit 0, 42.3s|brand-base.log|
|brand candidate|exit 0, 45.7s|brand-committed.log|
|integration contracts BASE|exit 0, 5.6s|integration-contract-base.log|
|integration contracts candidate|exit 1, 5.1s|integration-contract-final.log|
|offgraph BASE|exit 1, 6.7s|offgraph-base.log|
|offgraph candidate|exit 1, 5.7s|offgraph-final.log|
|selector first|exit 124 TIMEOUT (child 1), 1800.5s|selector.log|
|selector one retry|exit 124 TIMEOUT (child 1), 2700.5s|selector-final.log|
|native plates|exit 0, 306.5s|gpu-capture-valid.log|
|native perf|exit 0, 2227.6s|gpu-perf.log|
|diag candidate|exit 1, 43.3s|diag-final.log|
|diag BASE|exit 1, 44.4s|diag-base.log|
|waterbfs|exit 0, 0.9s|waterbfs.log|
|protected audit|exit 1, 3.8s|evidence-audit.log|

## HOANBIEN (2026-11-14)

Địa danh mới cần đồng bộ inventory vật liệu/đồ thị computed import và guard byte upstream; chỉ thêm registry/index đúng scope vẫn có thể làm đỏ cổng tích hợp. Phải kiểm support bằng footSurfaceY/decks.yAt thực: terrace<=ground+.30m không đỡ chân trong core, nên dùng+.35m nối sidewalk+.25m bằng bước.10m; sơn cần mặt đường đã có rank offset rồi cộng.009m. Kiểm worker/cache phải so buffer và pixel thật. Capsule rail ở bờ cong cần signed nearest distance tới cả polyline, không chiếu về hướng ban đầu. Camera seed chưa có tie không phải phép đo ảnh và không chứng minh photo-match. KNOWLEDGE giữ read-only theo task; bài học được ghi tại đây.

STATUS: NO-GO: A4 ảnh/hiệu chuẩn chưa đạt; hợp đồng tích hợp và dependency chưa đạt
