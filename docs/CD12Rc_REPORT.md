# CD12Rc — R NO_CANDIDATE, đầu vào J/P thiếu provenance

CD12R_R_DECIDED: NO_CANDIDATE

**INTEGRATION_FAIL: INTEGRATION_INCOMPLETE.** Attachment `CD12Rc-in/prior/` chỉ có README,
không có `index.json`, report/source manifests và provenance J/P bắt buộc.
Không chứng nhận combined-input. Không có R candidate được admit, không sửa
hoặc revert runtime của Ra/Rb. Ref42 vẫn còn gap 11,298903 m; đây là handoff
chẩn đoán NO-GO, không phải fix.

BASE nhập phẳng: `364505a0bb26460f3f3cd0cb163b027512acbf54`.
Floor bất biến: noibo `cc18e55e7df7c9a00fbac78012363709991bf24f`.
Bằng chứng mới ở `/work/evidence/cd12rc/`; strict raw ở
`/work/evidence/tests/`, comparator ở `/work/evidence/analysis/`.
Không push, release, deploy, network, cài dependency hoặc sub-agent.

## Quyết định J/P và cổng integration

| Piece | Quyết định đã đọc từ báo cáo hiện tại | Runtime theo báo cáo |
| --- | --- | --- |
| J / Ra | NO_CANDIDATE; RC-cycle chiếm ưu thế, census thiếu 3 headline areas | 0 delta |
| P / Rb | NO_CANDIDATE | 0 delta |
| P-y | PROOF_ONLY_NO_CHANGE | 0 delta |

Số census của Ra/Rb là context đã được báo cáo trước đó, không phải số đo mới
Rc. Không suy identity hoặc coverage từ marker. Branch dự kiến là
`neither-kept`, nhưng branch chưa được chứng nhận vì thiếu manifest/provenance.
Validator `tools/qa/cd12r/c/evidence.py prior` chạy exit1, `pass=false`,
`branch=null`, đúng lỗi `Missing prior/index.json: dispatch provenance was not supplied`.
Artifact: `prior-check/prior.json`, `prior-check.log`.

Đã đọc primer trước mọi khám phá mã, README/GATES/REJECTED và APPROACH trước
implementation QA. SHA256SUMS attachment đạt. Audit toàn bộ 733 blob floor
đạt manifest; 23 blob khác CURRENT, gồm module world/render/gameplay khác.
Các module traffic/roadgraph/roadnet/signal_display được đo trùng byte floor,
nhưng **không có load trace + hai spot runs**. Không dùng static hash audit
thay P6. Không có prior raw nào được alias, không chạy BASE/full66 chỉ để
kết luận NO_CANDIDATE. Thiếu prior là stop rule GATES §3; không tự dựng lại
provenance từ prose hoặc kho historical CD10.

Audit nguồn `input-audit.json`, `environment.json`, `scope-source-audit.json`
giữ mọi SHA256. Hai hash runtime chính:

| Tệp | SHA256 BASE = CURRENT = floor |
| --- | --- |
| js/traffic_control.js | 5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e |
| js/traffic.js | ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0 |

## Ref42 đo mới, test và phạm vi R

Entry được tìm bằng OSM37859884 + dir0 + endpoint + heading, không chỉ nhãn42.
M được tính từ arm O+d·trim rồi chiếu độc lập lên polyline incoming; không dùng
compound centre làm mouth. Giá trị dưới đây chưa làm tròn trong raw JSON.

| Metric | BASE và CURRENT |
| --- | --- |
| Arm origin O | (-47.1597272274, 168.3128014637) |
| Arm d; trim | (-0.974035034244, 0.226397332284); 5.60109698196 m |
| Local mouth M | (-52.615391917996, 169.580874878237) |
| Mouth projection / sai lệch ngang | (-52.615391192488, 169.580877999607) / 0.000003204577 m |
| mouthS | 145.10811604837846 m |
| c.stop | 133.80921325683593 m |
| Stop và stripe | (-63.620920783212, 172.138919994035) |
| mouthS − c.stop | **11.298902791542531 m, FAIL yêu cầu 0…3 m** |
| Compound centre | (-33.579863613683, 165.156400731829) |
| Stop → centre, metric riêng | 30.841865882433314 m |
| Stripe/controller delta | 0 m |
| Stripe geometry | 1 stripe, 4 đỉnh, 2 tam giác |

`ref42-measured.json` chứa từng vertex/attribute/index stripe, source exact/text
hashes, canonical signal/stripe/pole records và mọi stop khác theo geometry key.
Chỉ text hash normalize CRLF; numeric geometry không làm tròn hoặc normalize.
Other75 canonical SHA256:
`f024d15831fc058be4d89b2e3e69edcb124c24041d274456b3fbb6e6e02de826`.
Other control stops SHA256:
`e00b5a118dfa59b4fe0b008375afb96e7bd5472d95d1f2874230ac71800e1256`.
BEFORE/AFTER đều trùng cả hai hash; signalChanges=[], stopChanges=[].
Đây là kiểm chứng no-change, không chứng minh stop mới an toàn.

Test mới `traffic_cd12r_c_ref42.test.mjs` dùng graph/net thật và phép chiếu M
riêng. Chép đúng NEW test/helper vào base-wt, bật `CD12RC_REQUIRE_FIX=1`:
exit1 do assertion gap, không do thiếu import/API. 3 guard đạt, 2 TODO E3 cũ.
Final mặc định: 3 pass, 1 skip mới có lý do INTEGRATION_INCOMPLETE, 2 TODO E3.
Giữ nguyên assertion để chạy lại qua biến môi trường; không tuyên bố red/green
repair. Assertion passing E3 every-other-stop và toàn bộ test cũ nguyên byte.
Hai TODO E3/pin140.21 giữ nguyên reason rejected3051ad8.

**Không có hypothesis R được admit.** Cổng integration trượt trước bước chọn
hypothesis. Safe waiting interval của bike/car/van chưa được tính, chưa xác nhận
rỗng hoặc tồn tại; predicate arm-unique chưa được thiết kế. Không có selected-arm
set được chứng nhận. Không đụng fallbackStop, junction radius, ownership,
body/exit-storage/commitment checks, road data, roadnet hoặc signal_display.
Không thử lại unmarkedTtrim/140.21, không đổi pin/tolerance để xanh.

## Các gate mới đo và các gate còn thiếu

| Gate | Kết quả | Evidence |
| --- | --- | --- |
| Attachment / REQUIRES | PASS SHA256SUMS; 25/25 | attach-sha.txt, requires.txt |
| Prior / combined-input | FAIL: thiếu provenance; INTEGRATION_INCOMPLETE | prior-check/prior.json |
| P6 closure + 2-cell spot | Chưa chạy; không có certificate | input-audit.json chỉ là static audit |
| Measurement BEFORE/AFTER | PASS no-change guards; mouth requirement FAIL | ref42-measured.json |
| Behavioral red BASE | FAIL đúng assertion gap; không có green fix | focused-base-red.tap |
| Focused final | 3 pass, 1 skip, 2 TODO; no fix claim | focused-final.tap |
| Strict BASE | 43/43 tệp;166 test=149 pass/1 fail/10 skip/6 TODO | tests/cd12rc-base-strict.json |
| Strict final | 44/44 tệp;169 test=151 pass/1 fail/11 skip/6 TODO | tests/cd12rc-final-strict.json |
| Strict comparator | PASS: complete=true,new=[],missingBaseFiles=[] | analysis/test-comparison.json |
| Water BFS | PASS 5/5, exit0 | waterbfs.txt, water_debug.png |
| Runtime/API preservation | PASS 782 module runtime nguyên byte BASE | scope-source-audit.json |
| Scope / KNOWLEDGE / brands / contracts | PASS; một append section;27/27 contracts | self_review.md và audit/brand/contracts raw |

Strict lỗi kế thừa duy nhất:
`tests/net/traffic_cd12c_mapdata_scope.test.mjs :: E3 scope: export and road-index contracts remain local`.
Runner exit0 nghĩa là đã thu đủ kết quả, không biến test fail thành pass.
Không sửa test hoặc file mapdata để giấu lỗi.

Probe T1/T3 b25,b10;T1b22;T3b7,b9;headline15m T1s1/T3s3 **chưa chạy**.
Full66/54harness/36headline, per-seed D và three-seed means, Centre cap45.80,
16×900s swept-body lockstep, strict candidate, CPU8 pairs/p95/startup/load,
owners3x2 nếu J giữ và software diag cho R **không có evidence**.
Không có gateWorse=[], newOverlaps=0 hoặc performance acceptance được suy ra
từ no-change audit. Không có candidate regression cell nên không có
first-divergence/time/place/network-distance; không nhận định chaos hay causal.
Không tạo safety.py/closure/reuse CLI giả pass sau stop.
`evidence.py` chỉ là prior preflight; nó không cấp retained-runtime certificate.
Không có rendering change nên không mở Chromium/diag; không có GPU/FPS claim.

## Lệnh, checkpoint và disposition

Lệnh đã chạy, toàn bộ cwd /work/repo trừ focused BASE:

```sh
timeout 60s bash -c 'cd "$1" && sha256sum -c SHA256SUMS' _ /work/attach/CD12Rc-in
timeout 30s node /work/attach/CD12Rc-in/check_contracts.mjs /work/attach/CD12Rc-in/task.md /work/repo --requires
timeout 90s git worktree add --detach /work/base-wt 364505a0bb26460f3f3cd0cb163b027512acbf54
timeout 120s python3 tools/qa/cd12r/c/evidence.py prior --index /work/attach/CD12Rc-in/prior/index.json --current /work/base-wt --out /work/evidence/cd12rc/prior-check
timeout 180s node --max-old-space-size=512 --import ./tests/net/register.mjs tools/qa/cd12r/c/ref42_measure.mjs --before /work/base-wt --after /work/repo --out /work/evidence/cd12rc/ref42-measured.json
timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12rc-base-strict --root /work/base-wt --strict
timeout 1800s python3 tools/qa/traffic_cd9_tests.py cd12rc-final-strict --root /work/repo --strict
timeout 120s python3 tools/qa/cd10/analyze.py tests cd12rc-base-strict cd12rc-final-strict
timeout 180s node --max-old-space-size=512 --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_cd12r_c_*.test.mjs tests/net/traffic_cd12c_ref42_stop.test.mjs
timeout 60s node tools/waterbfs.mjs
timeout 30s python3 tools/qa/cd12r/c/audit.py --base 364505a0bb26460f3f3cd0cb163b027512acbf54 --out /work/evidence/cd12rc
```

Strict/analyzer sử dụng `CD9_ATTACH=/work/attach/CD10`,
`CD10_GIT_BASE=364505a0bb26460f3f3cd0cb163b027512acbf54`.
Focused BASE thêm `CD12RC_REQUIRE_FIX=1`, cwd /work/base-wt. Exact exits và
log paths được lưu `commands.json`. Prior hai lần đầu lỗi syntax QA, giữ
`prior-check-syntax-error*.log`; bản sửa trả đúng exit1 vì missing input.
Không chạy lại simulation cell, đổi seeds/observer/plan/density/timer.

Bắt đầu đọc primer22:32:28 UTC 06/11/2026. Checkpoint đầu commit90da6f1 lúc
23:01:45 UTC, **T+29:17, FAIL deadline T+20**; không ghi lùi thời gian.
Chẩn đoán/test commit2ea344c, checkpoint integration/red7baf617, audit1e412fb.
Không repair/revert commit vì runtime chưa từng sửa; parent mọi diagnostic là
BASE. Patch/parent/source SHA manifest ở evidence, không có unverified runtime
để continuation. NO-GO đóng round này; không tự động retry hoặc xin trade.

## Host E13 handoff, không phải nghiệm thu BOX

Host dùng gpulock, PC TIER3 RTX4060 và phone TIER1 portrait, các giờ QA
**10:00 và21:00**, weather=clear,timefreeze=1, camera/seed/frame state trùng.
Ghi traffic.stats().ms, __hp.tier,__hp.gpu và target60fps; touch chỉ là UI.

| Địa điểm | Tọa độ/điều kiện |
| --- | --- |
| Target chung | (-211,116), (684,13) |
| Ref42 compound centre | (-33.579863614,165.156400732) |
| Ref42 local mouth / stripe hiện tại | (-52.615391918,169.580874878) / (-63.620920783,172.138919994) |
| b25 bubble / owner junction được báo cáo | (-615,-353) / (-541,-470) |
| b10 bubble / owner site được báo cáo | (1002,-636) / (1104,-456) |
| P sites cần đối chiếu report Rb | (67,142), (-39.2,-4.24), (-64.938,85.294) |

Rc không chạy simulation/census nên **không có owner/body coordinates hay
simulated event times mới trong lượt này**. Không bịa dữ liệu hoặc gọi bubble
centre là junction centre. Số event trước đây phải lấy từ raw handoff Ra/Rb
hiện đang thiếu. Không có J-c/P/R được giữ trong Rc; cảnh conditional J-c
edge648dir0 crossing stream khi queue giữ, P trước/sau replan/retire unoccluded
và R stripe mới chưa được chứng nhận.

Report-only giữ nguyên: P0-3 pedestrian exclusion; M2 **Phố Ga**, timeout gốc
docs/TRAFFIC-CD10_REPORT.md:1186; M4 bridge lamp gần(-487,-481) thuộc host geometry;
T3b7/b9 road-data và T1b22. Không global recovery, M2/M4 hay road-data repair.

## Self-review

Đã đối chiếu từng acceptance với spec và GATES trong
`/work/evidence/cd12rc/self_review.md`, ghi PASS/FAIL, command và artifact.
Runtime 782 module và67 tệp được bảo vệ nguyên byte BASE; KNOWLEDGE giữ
2.587.707 byte prefix, đúng một section CD12Rc. Report/marker LF.
FAIL giữ nguyên: prior/combined/P6, deadlineT+20, mouth repair, safe interval/
predicate và mọi gate giữ runtime còn thiếu. Không dùng diagnostics đạt để
ghi STATUS GO/PARTIAL hoặc khẳng định bug đã sửa.

STATUS: NO-GO: INTEGRATION_INCOMPLETE do thiếu prior/index.json và provenance J/P; R NO_CANDIDATE, runtime nguyên BASE.
