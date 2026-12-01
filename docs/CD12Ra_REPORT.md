# CD12Ra — NO_CANDIDATE, runtime giữ nguyên BASE

CD12R_J_DECIDED: NO_CANDIDATE

Không tạo hoặc giữ repair J. T3 b25 có **84.602,65 / 87.983,10 owner-s (96,16%)** thuộc RC-cycle, theo modal root của toàn membership dài >60 s. RC-exit chỉ chiếm1.670,40 owner-s; RC-claim không chiếm ưu thế. Kết quả này không chọn J-c hoặc J-b. Đồng thời census timeout2400s: đủ5 harness và11/12 headline job, tức33/36 area, thiếu `(30 phút,T3,seed3)` ở cả ba area. Root gate tổng thể **FAIL**. Không dùng lower bound50s từ tập con làm hằng số T_stall. Đây là handoff chẩn đoán, không phải tuyên bố đã sửa P0-2.

BASE thực tế flattened: `1f9f78ed7e2f5d6097213383875f7af356175995`. Floor bất biến: noibo `cc18e55e7df7c9a00fbac78012363709991bf24f`. Toàn bộ757 module runtime giữ nguyên byte với BASE. Không sửa traffic_control.js, traffic.js, signal plans/phases, ring/recovery, road/footprint hay P/R. Signature và toàn bộ public keys controller giữ nguyên.

Bắt đầu2026-11-06 19:19UTC; report in-progress commit`79803b6` lúc19:21UTC, trướcT+20. BASE full bắt đầu ngay sau setup với3 workers. Census dừng lúc 20:14:51 UTC nhưng thiếu coverage nên checkpoint hoàn tất T+60 không đạt. Quyết định NO_CANDIDATE được chốt trước T+75. Không có candidate mới hoặc fix round. Phiên làm một mình, không sub-agent, network, cài gói, push, release hoặc deploy.

## Kết quả kiểm chứng

| Hạng mục | Kết quả | Bằng chứng dưới /work/evidence |
| --- | --- | --- |
|BASE full|66/66 job exit0;54 harness/36 headline|base-repro/full-complete.json,raw,run metadata,source-manifest.json|
|P6 closure + spot|PASS:24 runtime +23 external files;8 runs;9 raw comparisons bằng nhau|cd12ra/floor-proof/closure.json|
|Floor alias|PASS:copy raw/metadata byte-for-byte; seal đúng source floor|cd12r-floor/alias-certificate.json;cd12ra/floor-reuse.exit=0|
|Floor → BASE analyzer|54/36 hàng;changes=[],gateWorse=[],DMeanFailures=[]|AB-cd12r-floor-base-repro.json.gz;cd12ra/floor-compare.exit=0|
|Checker đầy đủ30s|FAIL timeout124, cả self-check và floor-check|cd12ra/base-completeness.exit;cd12ra/floor-gate.exit|
|Census-v2|FAIL:16 job hoàn tất,1 job timeout;5 harness/33 headline areas|cd12ra/census-stop.json;census-v2.exit=124;census-v2/analysis.json.gz|
|Census non-interference|27/27 raw+diag của job hoàn tất bằng BASE; không chứng minh hàng thiếu|cd12ra/census-v2/non-interference-final.json|
|Strict BASE/final|PASS comparator:0 lỗi mới,0 tệp thiếu; cùng1 lỗi kế thừa|analysis/test-comparison.json;tests/cd12ra-*-strict.json|
|Focused BASE/final|2 guards pass,0 fail,1 skip E2a cũ|cd12ra/focused-base.tap;focused-final.tap|
|Water BFS|5/5 reachable,exit0|cd12ra/waterbfs.txt;waterbfs/water_debug.png|
|Candidate safety/CPU/identity|Không chạy; thiếu chứng cứ cho runtime keep|Không có candidate; không trình bày thành pass|

P6 trace load thực trên harness1,25 và headline15,1,1, ở cả floor/BASE, mỗi ô có/không tracer. Module tạm `traffic_instr.mjs` được validate chính xác phép biến đổi frozen --instr/reseed/absolute imports rồi canonical về SHA nguồn gốc. Loader/stub/lib/observer, Node, flags, plan và seed được ghim. Không suy identity từ traffic.js riêng lẻ. Alias giữ original command/path/label/source manifest, không viết lại exit; target source seal tại `/work/cd9-sources/cd12r-floor`. Không chạy ma trận thứ ba.

Strict BASE:158 tests,142 pass,1 fail,9 skip,6 TODO. Final:160 tests,144 pass, cùng1 fail,9 skip,6 TODO. Lỗi kế thừa duy nhất: `tests/net/traffic_cd12c_mapdata_scope.test.mjs :: E3 scope: export and road-index contracts remain local`; expectedSHA4d801ecb… khác actual6bdec776…. Không sửa test. Hai guard mới so khai báo constructor và Object.keys với BASE, đồng thời poison mutable APIs/conflict cache để phát hiện lời gọi từ census. Chúng là guard đạt trên cả BASE/final, không phải behavioral red/green cho repair.

Không có candidate probe/full,16 lockstep,owners3x2,activation identity hoặc8 CPU pairs. Những mục này thiếu/FAIL cho runtime keep; không miễn gate để giữ code. Không triển khai run_piece.py, candidate safety.py hoặc identity CLI sau stop, không có placeholder giả pass. Không có rendering change nên không chạy browser/diag; không kết luận GPU/FPS/CPU từ hộp.

## Census và nguyên nhân

Lượt đầu `cd12ra/census/` thiếu headline sidecar vì loader chỉ match traffic.js, trong khi frozen runner sinh traffic_instr.mjs. Dừng143, giữ mọi raw/log và mã gốc tại census-sources/. Sửa QA bằng cách match đúng module tạm, chạy nhãn mới; giữ nguyên observer đo, classes, seeds và runtime. Năm harness sidecar giữa hai lượt bằng nhau. Raw headline của lượt lỗi không được dùng như census.

Census-v2 dùng bản observer đã snapshot trước launch. Sau timeout, postprocessor chạy với `--incomplete-report`, trả exit1/pass=false và liệt kê ba hàng thiếu. Không chạy lại ô bị cắt. So non-interference bỏ đúng provenance/wall timing theo CD12b, không bỏ traffic observations. Các sample, interval mở, root chains, source hashes và mọi run metadata được giữ riêng; không dùng process exit0 thay coverage.

Các metric đã được ghi trước mọi runtime code (commit79803b6):

- Owner hold: membership quan sát liên tục trong cùng s.owners sau prepare/update; không reset do suspension. Mọi interval mở giữ tới khung cuối.
- Blocking-claim time: tích phân sau mỗi update0,05s khi recorded conflict/election/merge blocker là owner của ít nhất một candidate đang chờ. Đây là claim được runtime chọn, không phải tất cả potential conflicts.
- Root: mỗi5s, owner>60s hoặc vehicle stationary>120s; theo đủ leader/slot/merge/kinematic/rollback/parked/path/conflict/yield/election tới moving/non-waiting, cycle hoặc non-agent cause. Không gọi mutable movementOf, routeFor, exitRoom, conflict cache hoặc RNG từ observer.
- Geometry độc lập: lane/body bounds và conservative hull của route hiện tại; unknown route giữ full claim. RC-exit cần tail không tiến>=1m, stopped committed owner, recorded crossing claim và đường blocker tới tail. RC-cycle cần các body trong cycle có controlPassed hoặc active reservation; controlPassed có thể false ở connector/final link.
- Bảng post-threshold tích phân mẫu5s; bảng full membership dùng modal class của toàn interval>60s, tie/unknown vào RC-other. Không trộn hai bảng. 131 movement replacements ởT1b10 chỉ thuộc interval<=0,15s, không ảnh hưởng owner>60s/cực đại. Observer không chứng minh thứ tự remove/re-add bên trong cùng call; không gọi phép đo này là safety proof.

Chuỗi chính tại junction **có đèn**(-541,-470):481→leader519→kinematic340→kinematic/rollback481. Tại t155s:481=(-494.0426,-473.1801),519=(-495.0696,-471.3026),340=(-497.3448,-471.6961). 481/519 ở approachref246;340 ởref553 và còn active ownership. Nhiều owner ở approachref658/246 và connectorref552 nối vào vòng thân này. Không gọi chúng là ô trống chỉ vì giữ quyền lâu.

Exit1296 (edge648dir0), đích chung trong giả thuyết ban đầu, chỉ có no-drain max2,85s trong T3b25 theo reset bảo thủ. Interval dài nằm ở exit553 (1064,10s mở,tail497) và247 (1047,75s mở,tail363). Không đánh tráo các exit này thành chứng cứ cho1296. RC-cycle dominant dẫn tới stop theo APPROACH§4.2; không thử ringbreaker/geometry repair. RC-claim không dominant nên không thử J-b hoặc whole-release. Ngưỡng toàn36 headline rows chưa xác định vì thiếu dữ liệu.

T1b10: owner max165,90s, frozen harness stationary1332,25s; agent native counter1332,60s. Root đi tới380/273 tại(1100.8040,-456.4904)/(1102.6997,-455.5900), t530s, có thành viên chưa committed nên RC-other. T1b25: cycle753/815 gần(-524.4149,-474.6250)/(-520.3376,-478.2204). T1b22:157/187 gần(1089.3669,-993.8736)/(1086.5320,-995.0171). Không biến stationary dài thành owner hold hoặc mục tiêu J.

| Owner T3b25 | Membership s | Blocking-claim s | Trạng thái cuối |
| --- | --- | --- | --- |
|340|1712.45|1.20|mở,body ởref553|
|481|1706.55|1699.40|mở,approachref246|
|519|1684.10|1665.75|mở,approachref246|
|377|732.30|710.05|đóng735.75s,off-chain|
|363|1052.40|3.00|mở,exitref247|

T3b25 claim total28.787,50 owner-s; riêng box(-541,-470)28.080,95. Membership dài không đồng nghĩa blocking claim dài. Stretch T3<120s trượt cả frozen stationary1705,95 và owner1712,45. T1b10<300s chỉ owner165,90 đạt sẵn; native1332,25 không đạt. Không có improvement max/episodes:1705,95/185 vẫn BASE.

## Ledger, commands và thời gian

| Piece | Parent | Disposition | Evidence |
| --- | --- | --- | --- |
|Census/API guards|BASE1f9f78e|giữ chẩn đoán, không runtime|1794780,6c52deb,a4b4723 và QA/report commits;27 raw equal|
|Initial loader|BASE|lỗi hạ tầng; không dùng headline coverage|census-infra-stop.json,exit143|
|Census-v2|BASE|16 complete/1 timeout; gateFAIL|queue/progress/run metadata,exit124,analysis pass=false|
|J-c/J-b|BASE|NO_CANDIDATE;0 runtime commits/0 probes|RC-cycle dominant; thiếu3 headline areas|
|cd12b whole-release TODO|BASE|giữ nguyên bytes và assertion|base-traffic-test-hashes.json|

Không có repair patch để revert: runtime chưa từng sửa. Patch series chẩn đoán/report và manifests được xuất trong cd12ra/; old job specs chỉ là context, không phải số đo mới. input-documents.json ghim primer/rules. loaded-source/ xuất24 module thực sự được tải, ghi rõ không phải whole-application snapshot. Không xuất module khóa không liên quan.

```sh
timeout 3600s python3 tools/qa/cd10/run.py base-repro --revision 1f9f78ed7e2f5d6097213383875f7af356175995 --workers 3
timeout 2400s python3 tools/qa/cd12r/a/census.py --source /work/base-wt --harness '1,25;3,25;1,10;3,10;1,22' --headline '15,1,1;15,1,2;15,1,3;15,3,1;15,3,2;15,3,3;30,1,1;30,1,2;30,1,3;30,3,1;30,3,2;30,3,3' --owner-over 60 --stationary-over 120 --sample-seconds 5 --workers 1 --out /work/evidence/cd12ra/census-v2
timeout 180s python3 tools/qa/cd12r/a/analyze_census.py --out /work/evidence/cd12ra/census-v2 --incomplete-report
timeout 900s python3 tools/qa/cd12r/a/evidence.py closure --before /work/attach/CD12Ra-in/floor --after /work/base-wt --harness '1,25' --headline '15,1,1' --workers 1 --out /work/evidence/cd12ra/floor-proof
timeout 120s python3 tools/qa/cd12r/a/evidence.py reuse --from /work/evidence/base-repro --label cd12r-floor --closure /work/evidence/cd12ra/floor-proof/closure.json --out /work/evidence
timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12ra-base-strict --root /work/base-wt --strict
timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12ra-final-strict --strict
timeout 120s python3 tools/qa/cd10/analyze.py tests cd12ra-base-strict cd12ra-final-strict
```

BASE full mất khoảng28,4 phút; census-v2 dùng đủ40 phút,16 job hoàn tất tổng2303,42s. HeadlineT3/30 đã xong mất310,5/303,1s; job cuối không vừa trần. Đây là chi phí QA, không phải perf game. TạiT+60 không admit candidate; phần còn lại chỉ offline provenance/audit/report. Không kéo dài timer, đổi observer/seed/density/tolerance hoặc reroll ô timeout. Không có automatic fix round.

## Census: coverage và root đã đo

Coverage đầy đủ: False; hàng thiếu: [['matrix-30-t3-s3.json.gz', 0], ['matrix-30-t3-s3.json.gz', 1], ['matrix-30-t3-s3.json.gz', 2]]. Hàng thiếu là FAIL, không phải số0.

Root-seconds trong bảng này là tích phân mẫu 5 s, chỉ phần sau ngưỡng owner >60 s / stationary >120 s. Membership đầy đủ được phân loại riêng theo modal root; không đổi định nghĩa metric giữa các hàng. `RC-other` gồm cycle có thành viên chưa committed, red, moving/non-waiting và thiếu route đủ rõ; không được đọc là đường trống.

| Cell / area | RC-exit owner/stat s | RC-claim owner/stat s | RC-cycle owner/stat s | RC-geom owner/stat s | RC-other owner/stat s |
| --- | --- | --- | --- | --- | --- |
| harness-t1-b10/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 592.65 / 4810.60 |
| harness-t1-b22/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 3428.10 / 41771.95 |
| harness-t1-b25/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 20435.35 / 21712.75 |
| harness-t3-b10/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 384.05 / 569.50 |
| harness-t3-b25/0 | 1515.45 / 1466.50 | 0.00 / 80.00 | 80429.30 / 97344.85 | 0.00 / 0.00 | 1151.75 / 7437.65 |
| matrix-15-t1-s1/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s1/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s1/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s2/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s2/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s2/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s3/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s3/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t1-s3/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s1/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s1/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s1/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s2/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s2/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s2/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s3/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-15-t3-s3/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 1828.80 / 201.25 |
| matrix-15-t3-s3/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s1/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s1/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s1/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s2/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s2/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s2/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s3/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s3/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t1-s3/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s1/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s1/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s1/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s2/0 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s2/1 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| matrix-30-t3-s2/2 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |

### Full membership của owner >60 s, phân loại modal

| Cell / area | RC-exit | RC-claim | RC-cycle | RC-geom | RC-other |
| --- | --- | --- | --- | --- | --- |
| harness-t1-b10/0 | 0.00 | 0.00 | 0.00 | 0.00 | 1093.75 |
| harness-t1-b22/0 | 0.00 | 0.00 | 0.00 | 0.00 | 3558.00 |
| harness-t1-b25/0 | 0.00 | 0.00 | 0.00 | 0.00 | 22059.10 |
| harness-t3-b10/0 | 0.00 | 0.00 | 0.00 | 0.00 | 820.45 |
| harness-t3-b25/0 | 1670.40 | 0.00 | 84602.65 | 0.00 | 1710.05 |
| matrix-15-t1-s1/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s1/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s1/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s2/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s2/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s2/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s3/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s3/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t1-s3/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s1/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s1/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s1/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s2/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s2/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s2/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s3/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-15-t3-s3/1 | 0.00 | 0.00 | 0.00 | 0.00 | 3577.60 |
| matrix-15-t3-s3/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s1/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s1/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s1/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s2/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s2/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s2/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s3/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s3/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t1-s3/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s1/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s1/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s1/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s2/0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s2/1 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| matrix-30-t3-s2/2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |

### Owner hold và blocking claim so với native stationary

| Cell / area | Owner max s | Claim total owner-s | Native stationary max s | Open memberships |
| --- | --- | --- | --- | --- |
| harness-t1-b10/0 | 165.90 | 1568.65 | 1332.60 | 1 |
| harness-t1-b22/0 | 1791.90 | 1778.25 | 1763.60 | 2 |
| harness-t1-b25/0 | 1212.30 | 6461.75 | 1209.10 | 30 |
| harness-t3-b10/0 | 173.20 | 3614.15 | 159.10 | 11 |
| harness-t3-b25/0 | 1712.45 | 28787.50 | 1705.90 | 62 |
| matrix-15-t1-s1/0 | 19.00 | 477.15 | 40.10 | 24 |
| matrix-15-t1-s1/1 | 16.40 | 311.25 | 64.95 | 9 |
| matrix-15-t1-s1/2 | 20.65 | 337.70 | 71.20 | 14 |
| matrix-15-t1-s2/0 | 22.15 | 565.45 | 38.95 | 23 |
| matrix-15-t1-s2/1 | 13.25 | 303.75 | 52.80 | 13 |
| matrix-15-t1-s2/2 | 22.70 | 391.85 | 60.55 | 12 |
| matrix-15-t1-s3/0 | 24.35 | 517.05 | 41.20 | 23 |
| matrix-15-t1-s3/1 | 15.55 | 311.70 | 66.60 | 14 |
| matrix-15-t1-s3/2 | 20.20 | 446.05 | 58.55 | 15 |
| matrix-15-t3-s1/0 | 16.75 | 1069.15 | 46.80 | 37 |
| matrix-15-t3-s1/1 | 19.95 | 901.65 | 65.60 | 30 |
| matrix-15-t3-s1/2 | 36.25 | 801.05 | 55.00 | 23 |
| matrix-15-t3-s2/0 | 20.00 | 1143.85 | 53.60 | 37 |
| matrix-15-t3-s2/1 | 20.20 | 1038.20 | 64.95 | 32 |
| matrix-15-t3-s2/2 | 37.45 | 845.25 | 52.10 | 22 |
| matrix-15-t3-s3/0 | 18.35 | 1180.65 | 45.80 | 38 |
| matrix-15-t3-s3/1 | 169.80 | 2459.25 | 148.70 | 28 |
| matrix-15-t3-s3/2 | 39.25 | 884.75 | 74.50 | 18 |
| matrix-30-t1-s1/0 | 19.00 | 926.20 | 42.50 | 22 |
| matrix-30-t1-s1/1 | 16.40 | 629.85 | 64.95 | 17 |
| matrix-30-t1-s1/2 | 20.65 | 809.90 | 71.20 | 13 |
| matrix-30-t1-s2/0 | 22.50 | 1059.20 | 38.95 | 26 |
| matrix-30-t1-s2/1 | 14.05 | 589.65 | 52.80 | 15 |
| matrix-30-t1-s2/2 | 22.70 | 831.75 | 62.90 | 12 |
| matrix-30-t1-s3/0 | 24.35 | 971.00 | 41.20 | 22 |
| matrix-30-t1-s3/1 | 15.55 | 590.30 | 66.60 | 23 |
| matrix-30-t1-s3/2 | 20.70 | 913.75 | 58.55 | 14 |
| matrix-30-t3-s1/0 | 23.15 | 2234.05 | 47.00 | 38 |
| matrix-30-t3-s1/1 | 20.05 | 1857.15 | 68.50 | 39 |
| matrix-30-t3-s1/2 | 37.05 | 1545.10 | 55.00 | 22 |
| matrix-30-t3-s2/0 | 20.20 | 2076.90 | 53.60 | 38 |
| matrix-30-t3-s2/1 | 20.20 | 2048.90 | 64.95 | 31 |
| matrix-30-t3-s2/2 | 37.45 | 1682.30 | 68.85 | 24 |

Per-junction membership/claim/max/open tables và từng owner interval ở `census-v2/analysis.json.gz` và `classified-owners/`. Claim-time ghi theo blocker đã được runtime chọn, không phải tổng mọi xung đột hình học tiềm năng; phép đo không gọi cache để tìm thêm blocker.

### Top 10 root theo owner-seconds

| Cell | Class | Owner-s | Stationary-s | Sim time s | Root bodies |
| --- | --- | --- | --- | --- | --- |
| harness-t3-b25/0 | RC-cycle | 53927.15 | 55863.10 | 155.00–1795.00 | 481@(-494.04,-473.18) ref246; 519@(-495.07,-471.30) ref246; 340@(-497.34,-471.70) ref553 |
| harness-t3-b25/0 | RC-cycle | 22328.55 | 33366.45 | 180.00–1795.00 | 519@(-495.07,-471.30) ref246; 340@(-497.34,-471.70) ref553; 481@(-494.04,-473.18) ref246 |
| harness-t1-b25/0 | RC-other | 16966.40 | 17530.75 | 650.00–1795.00 | 753@(-524.41,-474.62) ref659; 815@(-520.34,-478.22) ref552 |
| harness-t1-b25/0 | RC-other | 3468.95 | 4182.00 | 765.00–1795.00 | 815@(-520.34,-478.22) ref552; 753@(-524.41,-474.62) ref659 |
| harness-t3-b25/0 | RC-cycle | 3283.70 | 3149.80 | 150.00–1795.00 | 340@(-497.34,-471.70) ref553; 481@(-494.04,-473.18) ref246; 519@(-495.07,-471.30) ref246 |
| harness-t1-b22/0 | RC-other | 3078.10 | 34587.35 | 70.00–1795.00 | 157@(1089.37,-993.87) ref823; 187@(1086.53,-995.02) ref222 |
| harness-t3-b25/0 | RC-exit | 1515.45 | 1466.50 | 190.00–1795.00 | 519@(-495.07,-471.30) ref246; 340@(-497.34,-471.70) ref553; 481@(-494.04,-473.18) ref246 |
| matrix-15-t3-s3/1 | RC-other | 601.85 | 59.95 | 515.00–600.00 | 1552@(55.99,-458.30) ref215 |
| harness-t1-b10/0 | RC-other | 494.50 | 3302.60 | 530.00–1795.00 | 380@(1100.80,-456.49) ref1258; 273@(1102.70,-455.59) ref1258 |
| harness-t3-b25/0 | RC-other | 361.55 | 278.90 | 65.00–715.00 | 377@(-492.23,-473.14) ref246 |

Mỗi ví dụ giữ đầy đủ cạnh leader/slot/merge/kinematic/rollback/parked/path/conflict/yield/election và terminal trong gzip events. Cycle quay vòng theo điểm bắt đầu có thể xuất hiện thành nhiều root; tổng class không đếm lại subject.

### Phân bố no-drain của tất cả headline rows

| Job / area | Centre | N | p50 s | p95 s | Max s | Open |
| --- | --- | --- | --- | --- | --- | --- |
| matrix-15-t1-s1/0 | [-5, 72] | 907 | 0.15 | 0.30 | 3.15 | 0 |
| matrix-15-t1-s1/1 | [150, -455] | 664 | 0.15 | 0.45 | 3.60 | 0 |
| matrix-15-t1-s1/2 | [260, 450] | 436 | 0.30 | 0.45 | 3.30 | 0 |
| matrix-15-t1-s2/0 | [-5, 72] | 969 | 0.15 | 0.30 | 2.25 | 0 |
| matrix-15-t1-s2/1 | [150, -455] | 642 | 0.15 | 0.30 | 3.45 | 1 |
| matrix-15-t1-s2/2 | [260, 450] | 510 | 0.30 | 0.45 | 2.25 | 0 |
| matrix-15-t1-s3/0 | [-5, 72] | 855 | 0.30 | 0.30 | 3.00 | 0 |
| matrix-15-t1-s3/1 | [150, -455] | 692 | 0.15 | 0.30 | 3.60 | 0 |
| matrix-15-t1-s3/2 | [260, 450] | 446 | 0.30 | 0.60 | 2.55 | 0 |
| matrix-15-t3-s1/0 | [-5, 72] | 2723 | 0.15 | 0.45 | 3.90 | 0 |
| matrix-15-t3-s1/1 | [150, -455] | 2080 | 0.15 | 0.45 | 6.90 | 0 |
| matrix-15-t3-s1/2 | [260, 450] | 1750 | 0.15 | 0.45 | 5.10 | 1 |
| matrix-15-t3-s2/0 | [-5, 72] | 3062 | 0.15 | 0.30 | 9.00 | 1 |
| matrix-15-t3-s2/1 | [150, -455] | 2746 | 0.15 | 0.30 | 4.05 | 0 |
| matrix-15-t3-s2/2 | [260, 450] | 1720 | 0.15 | 0.45 | 14.55 | 1 |
| matrix-15-t3-s3/0 | [-5, 72] | 3194 | 0.15 | 0.45 | 4.80 | 0 |
| matrix-15-t3-s3/1 | [150, -455] | 3210 | 0.15 | 0.45 | 37.65 | 0 |
| matrix-15-t3-s3/2 | [260, 450] | 1454 | 0.15 | 0.45 | 10.20 | 0 |
| matrix-30-t1-s1/0 | [-5, 72] | 1615 | 0.15 | 0.30 | 3.15 | 0 |
| matrix-30-t1-s1/1 | [150, -455] | 1388 | 0.15 | 0.45 | 5.25 | 0 |
| matrix-30-t1-s1/2 | [260, 450] | 1043 | 0.30 | 0.45 | 3.30 | 0 |
| matrix-30-t1-s2/0 | [-5, 72] | 1833 | 0.15 | 0.30 | 5.25 | 0 |
| matrix-30-t1-s2/1 | [150, -455] | 1277 | 0.15 | 0.30 | 3.45 | 0 |
| matrix-30-t1-s2/2 | [260, 450] | 1170 | 0.30 | 0.45 | 4.95 | 0 |
| matrix-30-t1-s3/0 | [-5, 72] | 1638 | 0.15 | 0.30 | 3.00 | 1 |
| matrix-30-t1-s3/1 | [150, -455] | 1277 | 0.15 | 0.30 | 3.60 | 0 |
| matrix-30-t1-s3/2 | [260, 450] | 904 | 0.30 | 0.45 | 2.55 | 0 |
| matrix-30-t3-s1/0 | [-5, 72] | 5931 | 0.15 | 0.45 | 8.55 | 1 |
| matrix-30-t3-s1/1 | [150, -455] | 4419 | 0.15 | 0.45 | 6.90 | 0 |
| matrix-30-t3-s1/2 | [260, 450] | 3172 | 0.15 | 0.45 | 12.00 | 0 |
| matrix-30-t3-s2/0 | [-5, 72] | 5372 | 0.15 | 0.30 | 9.00 | 1 |
| matrix-30-t3-s2/1 | [150, -455] | 4832 | 0.15 | 0.45 | 5.55 | 1 |
| matrix-30-t3-s2/2 | [260, 450] | 3367 | 0.15 | 0.45 | 14.55 | 0 |

Max no-drain trên các hàng đã hoàn tất = 37.65 s; ngưỡng toàn cohort = **None** (None nếu thiếu hàng); lower bound quan sát = 50.00 s. Ngưỡng không được áp vào runtime. Distribution mỗi junction/exit/lane, swap/reset và interval mở được lưu trong `census-v2/distributions/` cùng sidecars. Reset conservatively khi tail/anchor-route/lane đổi, tail lùi hoặc tiến >=1 m; dùng sample prepare hiện hữu.

## BASE full: native harness 54 ô

Đây là số đo mới của BASE; không có cột candidate vì không tạo runtime candidate. Max CD10 harness là maxStationaryAnywhere (theo tiến >=1 m); maxNativeStationary của census giữ riêng ở bảng trên. Không thay một metric bằng metric kia.

| Cell | Bubble centre | Native harness max s | Episodes >120 | cycleSamples | Safety |
| --- | --- | --- | --- | --- | --- |
| T1 b0 | [1338, 375] | 145.45 | 265 | 0 | 0 |
| T1 b1 | [1586, -31] | 1772.75 | 508 | 3024 | 0 |
| T1 b10 | [1002, -636] | 1332.25 | 123 | 27983 | 0 |
| T1 b11 | [385.04817584591046, -1533.9973419040257] | 8.45 | 0 | 0 | 0 |
| T1 b12 | [-891, 400] | 14.15 | 0 | 0 | 0 |
| T1 b13 | [684, 13] | 49.35 | 0 | 0 | 0 |
| T1 b14 | [1271, -489] | 1797.15 | 78 | 68662 | 0 |
| T1 b15 | [-1039, 751] | 15.25 | 0 | 0 | 0 |
| T1 b16 | [430, 1471] | 8.10 | 0 | 0 | 0 |
| T1 b17 | [24, 789] | 581.55 | 48 | 0 | 0 |
| T1 b18 | [-838, 1305] | 6.90 | 0 | 0 | 0 |
| T1 b19 | [-1475.1, -242.7] | 12.85 | 0 | 0 | 0 |
| T1 b2 | [-433, 845] | 19.45 | 0 | 0 | 0 |
| T1 b20 | [119, 1363] | 39.25 | 0 | 0 | 0 |
| T1 b21 | [308.1073825503356, 181.9248322147651] | 90.80 | 0 | 0 | 0 |
| T1 b22 | [1084.4618831413593, -998.5290905022151] | 1763.75 | 28 | 35557 | 0 |
| T1 b23 | [-80, 563] | 75.05 | 0 | 0 | 0 |
| T1 b24 | [-315, 589] | 56.15 | 0 | 0 | 0 |
| T1 b25 | [-615, -353] | 1209.10 | 29 | 24342 | 0 |
| T1 b26 | [-179, -344] | 50.35 | 0 | 0 | 0 |
| T1 b3 | [-892, 1039] | 10.55 | 0 | 0 | 0 |
| T1 b4 | [249, -395] | 64.85 | 0 | 0 | 0 |
| T1 b5 | [-587, 1413] | 9.15 | 0 | 0 | 0 |
| T1 b6 | [5, -511] | 63.60 | 0 | 0 | 0 |
| T1 b7 | [-1274, 635] | 46.75 | 0 | 0 | 0 |
| T1 b8 | [-271, -47] | 50.45 | 0 | 0 | 0 |
| T1 b9 | [1376, 77] | 21.15 | 0 | 0 | 0 |
| T3 b0 | [1338, 375] | 155.15 | 564 | 0 | 0 |
| T3 b1 | [1586, -31] | 1758.75 | 1107 | 372 | 0 |
| T3 b10 | [1002, -636] | 165.15 | 29 | 24663 | 0 |
| T3 b11 | [385.04817584591046, -1533.9973419040257] | 1077.30 | 35 | 0 | 0 |
| T3 b12 | [-891, 400] | 69.00 | 0 | 1267 | 0 |
| T3 b13 | [684, 13] | 69.15 | 0 | 0 | 0 |
| T3 b14 | [1271, -489] | 1799.95 | 304 | 143800 | 0 |
| T3 b15 | [-1039, 751] | 27.95 | 0 | 0 | 0 |
| T3 b16 | [430, 1471] | 4.55 | 0 | 0 | 0 |
| T3 b17 | [24, 789] | 451.95 | 92 | 17439 | 0 |
| T3 b18 | [-838, 1305] | 8.55 | 0 | 0 | 0 |
| T3 b19 | [-1475.1, -242.7] | 422.75 | 660 | 31631 | 0 |
| T3 b2 | [-433, 845] | 48.35 | 0 | 0 | 0 |
| T3 b20 | [119, 1363] | 47.75 | 0 | 0 | 0 |
| T3 b21 | [308.1073825503356, 181.9248322147651] | 90.75 | 0 | 1 | 0 |
| T3 b22 | [1084.4618831413593, -998.5290905022151] | 1707.60 | 45 | 33230 | 0 |
| T3 b23 | [-80, 563] | 131.25 | 8 | 285 | 0 |
| T3 b24 | [-315, 589] | 145.15 | 44 | 11511 | 0 |
| T3 b25 | [-615, -353] | 1705.95 | 185 | 69625 | 0 |
| T3 b26 | [-179, -344] | 1148.05 | 388 | 75148 | 0 |
| T3 b3 | [-892, 1039] | 21.65 | 0 | 0 | 0 |
| T3 b4 | [249, -395] | 145.55 | 481 | 14255 | 0 |
| T3 b5 | [-587, 1413] | 5.60 | 0 | 0 | 0 |
| T3 b6 | [5, -511] | 898.50 | 105 | 18026 | 0 |
| T3 b7 | [-1274, 635] | 581.95 | 93 | 49871 | 0 |
| T3 b8 | [-271, -47] | 52.75 | 0 | 0 | 0 |
| T3 b9 | [1376, 77] | 1782.65 | 300 | 79019 | 0 |

## BASE headline 36 ô

| minutes/tier/seed/area | Lock max s | Episodes >120 | cycleSamples | Check overlap/wrongWay |
| --- | --- | --- | --- | --- |
| 15/1/1/0 | 40.10 | 0 | 0 | 0/0 |
| 15/1/1/1 | 64.95 | 0 | 0 | 0/0 |
| 15/1/1/2 | 71.20 | 0 | 0 | 0/0 |
| 15/1/2/0 | 38.95 | 0 | 0 | 0/0 |
| 15/1/2/1 | 52.80 | 0 | 0 | 0/0 |
| 15/1/2/2 | 60.55 | 0 | 0 | 0/0 |
| 15/1/3/0 | 41.20 | 0 | 0 | 0/0 |
| 15/1/3/1 | 66.60 | 0 | 0 | 0/0 |
| 15/1/3/2 | 58.55 | 0 | 0 | 0/0 |
| 15/3/1/0 | 46.80 | 0 | 0 | 0/0 |
| 15/3/1/1 | 65.60 | 0 | 0 | 0/0 |
| 15/3/1/2 | 55.00 | 0 | 0 | 0/0 |
| 15/3/2/0 | 53.60 | 0 | 0 | 0/0 |
| 15/3/2/1 | 64.95 | 0 | 0 | 0/0 |
| 15/3/2/2 | 52.10 | 0 | 0 | 0/0 |
| 15/3/3/0 | 45.80 | 0 | 0 | 0/0 |
| 15/3/3/1 | 148.70 | 16 | 3053 | 0/0 |
| 15/3/3/2 | 74.50 | 0 | 0 | 0/0 |
| 30/1/1/0 | 42.50 | 0 | 0 | 0/0 |
| 30/1/1/1 | 64.95 | 0 | 1 | 0/0 |
| 30/1/1/2 | 71.20 | 0 | 0 | 0/0 |
| 30/1/2/0 | 38.95 | 0 | 0 | 0/0 |
| 30/1/2/1 | 52.80 | 0 | 0 | 0/0 |
| 30/1/2/2 | 62.90 | 0 | 0 | 0/0 |
| 30/1/3/0 | 41.20 | 0 | 0 | 0/0 |
| 30/1/3/1 | 66.60 | 0 | 0 | 0/0 |
| 30/1/3/2 | 58.55 | 0 | 0 | 0/0 |
| 30/3/1/0 | 47.00 | 0 | 0 | 0/0 |
| 30/3/1/1 | 68.50 | 0 | 0 | 0/0 |
| 30/3/1/2 | 55.00 | 0 | 0 | 0/0 |
| 30/3/2/0 | 53.60 | 0 | 0 | 0/0 |
| 30/3/2/1 | 64.95 | 0 | 0 | 0/0 |
| 30/3/2/2 | 68.85 | 0 | 0 | 0/0 |
| 30/3/3/0 | 48.80 | 0 | 0 | 0/0 |
| 30/3/3/1 | 148.70 | 16 | 3053 | 0/0 |
| 30/3/3/2 | 80.30 | 0 | 0 | 0/0 |

## D: từng seed và mean ba seed BASE

Không có delta candidate: runtime chưa thay đổi. Floor alias chỉ hợp lệ khi closure/spot proof đạt. Các số below được tính lại từ raw CD10, không lấy từ báo cáo lịch sử.

| minutes/tier/area | D | Seed1 | Seed2 | Seed3 | Mean |
| --- | --- | --- | --- | --- | --- |
| 15/1/0 | D1 | 32.00 | 32.00 | 32.00 | 32.00 |
| 15/1/0 | D2 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/0 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/0 | D3s | 0.30 | 1.20 | 2.10 | 1.20 |
| 15/1/0 | D4 | 9.06 | 12.00 | 12.05 | 11.04 |
| 15/1/0 | D5mean | 22.40 | 20.60 | 17.60 | 20.20 |
| 15/1/0 | D5p90 | 50.20 | 38.80 | 35.40 | 41.47 |
| 15/1/0 | D5max | 95.10 | 127.80 | 71.20 | 98.03 |
| 15/1/0 | D6 | 670.00 | 719.00 | 773.00 | 720.67 |
| 15/1/0 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/1 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 15/1/1 | D2 | 3.00 | 0.00 | 1.00 | 1.33 |
| 15/1/1 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/1 | D3s | 8.90 | 1.40 | 5.50 | 5.27 |
| 15/1/1 | D4 | 7.76 | 7.96 | 6.98 | 7.57 |
| 15/1/1 | D5mean | 21.20 | 21.50 | 21.30 | 21.33 |
| 15/1/1 | D5p90 | 39.60 | 38.70 | 38.40 | 38.90 |
| 15/1/1 | D5max | 64.00 | 55.50 | 65.80 | 61.77 |
| 15/1/1 | D6 | 921.00 | 943.00 | 902.00 | 922.00 |
| 15/1/1 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/2 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 15/1/2 | D2 | 1.00 | 0.00 | 0.00 | 0.33 |
| 15/1/2 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/1/2 | D3s | 75.50 | 76.00 | 87.30 | 79.60 |
| 15/1/2 | D4 | 14.22 | 19.30 | 13.68 | 15.73 |
| 15/1/2 | D5mean | 24.90 | 27.10 | 20.80 | 24.27 |
| 15/1/2 | D5p90 | 49.60 | 63.10 | 38.00 | 50.23 |
| 15/1/2 | D5max | 135.50 | 136.80 | 79.20 | 117.17 |
| 15/1/2 | D6 | 706.00 | 700.00 | 766.00 | 724.00 |
| 15/1/2 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/3/0 | D1 | 32.00 | 32.00 | 32.00 | 32.00 |
| 15/3/0 | D2 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/3/0 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/3/0 | D3s | 2.60 | 0.90 | 3.40 | 2.30 |
| 15/3/0 | D4 | 12.95 | 9.97 | 9.73 | 10.89 |
| 15/3/0 | D5mean | 18.30 | 17.80 | 17.00 | 17.70 |
| 15/3/0 | D5p90 | 34.80 | 32.50 | 31.00 | 32.77 |
| 15/3/0 | D5max | 71.70 | 60.40 | 60.30 | 64.13 |
| 15/3/0 | D6 | 1177.00 | 1206.00 | 1128.00 | 1170.33 |
| 15/3/0 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 15/3/1 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 15/3/1 | D2 | 1.00 | 3.00 | 36.00 | 13.33 |
| 15/3/1 | D3 | 0.00 | 0.00 | 59.00 | 19.67 |
| 15/3/1 | D3s | 69.90 | 67.60 | 2009.90 | 715.80 |
| 15/3/1 | D4 | 9.49 | 10.83 | 12.11 | 10.81 |
| 15/3/1 | D5mean | 24.90 | 25.60 | 25.40 | 25.30 |
| 15/3/1 | D5p90 | 44.80 | 47.60 | 46.50 | 46.30 |
| 15/3/1 | D5max | 104.50 | 103.00 | 163.20 | 123.57 |
| 15/3/1 | D6 | 1950.00 | 1876.00 | 1807.00 | 1877.67 |
| 15/3/1 | D8 | 0.00 | 0.00 | 2.00 | 0.67 |
| 15/3/2 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 15/3/2 | D2 | 0.00 | 0.00 | 4.00 | 1.33 |
| 15/3/2 | D3 | 5.00 | 8.00 | 6.00 | 6.33 |
| 15/3/2 | D3s | 101.90 | 84.20 | 126.10 | 104.07 |
| 15/3/2 | D4 | 14.60 | 20.82 | 16.12 | 17.18 |
| 15/3/2 | D5mean | 24.40 | 22.70 | 27.20 | 24.77 |
| 15/3/2 | D5p90 | 45.40 | 41.90 | 52.30 | 46.53 |
| 15/3/2 | D5max | 106.10 | 85.20 | 151.80 | 114.37 |
| 15/3/2 | D6 | 1071.00 | 1085.00 | 1074.00 | 1076.67 |
| 15/3/2 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/0 | D1 | 32.00 | 32.00 | 32.00 | 32.00 |
| 30/1/0 | D2 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/0 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/0 | D3s | 0.50 | 1.20 | 2.10 | 1.27 |
| 30/1/0 | D4 | 9.15 | 10.98 | 11.54 | 10.56 |
| 30/1/0 | D5mean | 19.40 | 17.60 | 17.80 | 18.27 |
| 30/1/0 | D5p90 | 38.80 | 32.80 | 35.40 | 35.67 |
| 30/1/0 | D5max | 95.10 | 127.80 | 71.20 | 98.03 |
| 30/1/0 | D6 | 1395.00 | 1487.00 | 1523.00 | 1468.33 |
| 30/1/0 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/0 | D7late | 49.17 | 51.50 | 48.00 | 49.56 |
| 30/1/0 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/1 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 30/1/1 | D2 | 3.00 | 0.00 | 3.00 | 2.00 |
| 30/1/1 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/1 | D3s | 13.30 | 2.90 | 8.00 | 8.07 |
| 30/1/1 | D4 | 6.89 | 6.72 | 7.62 | 7.08 |
| 30/1/1 | D5mean | 21.00 | 21.60 | 21.60 | 21.40 |
| 30/1/1 | D5p90 | 38.90 | 39.50 | 38.80 | 39.07 |
| 30/1/1 | D5max | 64.00 | 56.90 | 65.80 | 62.23 |
| 30/1/1 | D6 | 1814.00 | 1822.00 | 1808.00 | 1814.67 |
| 30/1/1 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/1 | D7late | 60.67 | 56.00 | 62.17 | 59.61 |
| 30/1/1 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/2 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 30/1/2 | D2 | 1.00 | 4.00 | 0.00 | 1.67 |
| 30/1/2 | D3 | 1.00 | 1.00 | 2.00 | 1.33 |
| 30/1/2 | D3s | 200.80 | 165.30 | 167.30 | 177.80 |
| 30/1/2 | D4 | 15.42 | 18.00 | 15.16 | 16.19 |
| 30/1/2 | D5mean | 25.70 | 26.10 | 22.80 | 24.87 |
| 30/1/2 | D5p90 | 51.30 | 56.70 | 41.40 | 49.80 |
| 30/1/2 | D5max | 135.50 | 136.80 | 116.60 | 129.63 |
| 30/1/2 | D6 | 1442.00 | 1426.00 | 1492.00 | 1453.33 |
| 30/1/2 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/1/2 | D7late | 51.17 | 47.17 | 50.17 | 49.50 |
| 30/1/2 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/0 | D1 | 32.00 | 32.00 | 32.00 | 32.00 |
| 30/3/0 | D2 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/0 | D3 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/0 | D3s | 8.90 | 5.10 | 10.20 | 8.07 |
| 30/3/0 | D4 | 11.33 | 10.95 | 10.19 | 10.82 |
| 30/3/0 | D5mean | 17.30 | 17.50 | 17.30 | 17.37 |
| 30/3/0 | D5p90 | 32.60 | 32.00 | 31.60 | 32.07 |
| 30/3/0 | D5max | 71.70 | 60.60 | 64.20 | 65.50 |
| 30/3/0 | D6 | 2404.00 | 2409.00 | 2285.00 | 2366.00 |
| 30/3/0 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/0 | D7late | 85.17 | 82.33 | 78.83 | 82.11 |
| 30/3/0 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/1 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 30/3/1 | D2 | 2.00 | 3.00 | 36.00 | 13.67 |
| 30/3/1 | D3 | 0.00 | 0.00 | 59.00 | 19.67 |
| 30/3/1 | D3s | 133.30 | 111.50 | 2080.40 | 775.07 |
| 30/3/1 | D4 | 9.52 | 11.07 | 10.62 | 10.41 |
| 30/3/1 | D5mean | 24.60 | 25.90 | 24.50 | 25.00 |
| 30/3/1 | D5p90 | 44.80 | 49.10 | 43.60 | 45.83 |
| 30/3/1 | D5max | 104.50 | 103.00 | 163.20 | 123.57 |
| 30/3/1 | D6 | 3892.00 | 3743.00 | 3796.00 | 3810.33 |
| 30/3/1 | D8 | 0.00 | 0.00 | 2.00 | 0.67 |
| 30/3/1 | D7late | 131.00 | 123.67 | 134.50 | 129.72 |
| 30/3/1 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/2 | D1 | 48.00 | 48.00 | 48.00 | 48.00 |
| 30/3/2 | D2 | 0.00 | 1.00 | 6.00 | 2.33 |
| 30/3/2 | D3 | 8.00 | 13.00 | 14.00 | 11.67 |
| 30/3/2 | D3s | 146.20 | 167.50 | 242.60 | 185.43 |
| 30/3/2 | D4 | 15.07 | 19.65 | 15.63 | 16.78 |
| 30/3/2 | D5mean | 25.40 | 24.90 | 26.80 | 25.70 |
| 30/3/2 | D5p90 | 48.40 | 47.00 | 49.10 | 48.17 |
| 30/3/2 | D5max | 106.10 | 114.30 | 151.80 | 124.07 |
| 30/3/2 | D6 | 2140.00 | 2164.00 | 2154.00 | 2152.67 |
| 30/3/2 | D8 | 0.00 | 0.00 | 0.00 | 0.00 |
| 30/3/2 | D7late | 73.00 | 75.50 | 72.67 | 73.72 |
| 30/3/2 | D7stopped29 | 0.00 | 0.00 | 0.00 | 0.00 |

## Handoff E13 trên host (không phải BOX acceptance)

Chụp TIER1 phone portrait và TIER3 PC RTX4060 qua gpulock, giờ game **10:00 và21:00**, weather=clear,timefreeze=1; khớp camera/seed/frame state. Đây là giờ QA đã chọn, không phải gameplay time của owner. Ghi `traffic.stats().ms`, `__hp.tier`, `__hp.gpu`;60fps là mục tiêu host, touch chỉ chọn UI.

| Target | Vị trí / sự kiện |
| --- | --- |
|E1c|(-211,116), trước/sau retire từ góc không che; Ra không đo sự kiện P mới|
|Phố Ga|(684,13); giữ timeout M2 gốc|
|ref42|compound(-33.6,165.2); mouth/stripe cuối do Rc đo riêng. Attachment baseline:stripe(-63.6209208,172.1389200),s133.8092133; không phải số đo R của Ra|
|b25|bubble(-615,-353),junction có đèn(-541,-470). Body481/519/340 tại tọa độ trên,t155/180/1795s. Tail497=(-534.9830,-470.4499),t735.85–1799.95s;tail363=(-538.3654,-465.7018),cuối t1799.95s. Không gọi bubble là junction|
|b10|bubble(1002,-636),owner site(1104,-456);body398=(1101.5829,-460.9411),t530s;root380/273 tọa độ trên; khớp harness state|
|P handoff|(67,142),(-39.2,-4.24),(-64.938,85.294) và event trước/sau replan/retire do Rb cung cấp; Ra không tạo P measurement|

Không có kept J-c nên không có ảnh chứng minh crossers đi khi queue giữ ở edge648dir0; host có thể chụp đối chứng cycle, không gắn nhãn fix. P0-3 pedestrian exclusion chỉ report. M4 lamp gần(-487,-481) thuộc geometry host; T3b7/b9 road-data và T1b22 giữ nguyên. Không đổi M2 thành Đồ Sơn.

## Final review

`/work/evidence/cd12ra/self_review.md` ghi PASS/FAIL từng acceptance và command/evidence. FAIL chính: census thiếu3 area; checker đầy đủ timeout30s; không có behavioral repair/probe/safety16/owners30/CPU8/activation identity/full candidate gates. Những FAIL này được phản ánh bằng NO-GO, không bỏ mẫu hoặc miễn gate. Audit xác nhận 17 tệp thay đổi đều thuộc allowlist, 757 module runtime và 39 tệp test traffic cũ nguyên byte; KNOWLEDGE giữ đúng 2.541.911 byte prefix và chỉ thêm một mục CD12Ra. REQUIRES/Provides đạt 25/25. Bằng chứng: scope-source-audit.json, contracts-final.txt và diff-stat.txt. CLI brand gốc chỉ quét js/**/*.js, nên ở patch không sửa runtime nó quét 0 tệp; brand-all-text.json bổ sung phép quét toàn bộ 17 tệp văn bản thay đổi bằng chính các hàm brand gốc, 0 hit. KNOWLEDGE chỉ quét phần append mới. Không dùng lần CLI lỗi ENOENT ban đầu như kết quả đạt.

STATUS: NO-GO: RC-cycle chiếm ưu thế ở b25 T3; census timeout còn thiếu 3 headline areas; không có runtime repair được giữ.
