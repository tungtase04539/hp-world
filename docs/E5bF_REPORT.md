# E5bF — vòng sửa duy nhất sau review E5b, 07/11/2026

**NO-GO. Dừng theo điều kiện phạm vi của giao việc.** Cần sửa fixture hiện hữu
`tests/net/interior_lifecycle.test.mjs` để bộ strict bắt buộc có thể hoàn tất.
Tệp này ngoài kế hoạch E5b. Không đổi tệp đó, không bổ sung global/preload để
thay nghĩa lệnh strict, không bỏ ca treo hoặc coi timeout là pass. Các lỗi an
toàn/seam, URL, CPU và portability vẫn chưa được nghiệm thu; không gộp bản này.

Base phẳng: `272eb8c` (snapshot noibo đầu vào; không có SHA/lịch sử host đầy đủ).
E5b đã được áp trước mọi sửa tính năng, commit `ed99e8f` với đúng subject
`E5b attempt (re-applied)`. Lệnh `git apply --3way --whitespace=nowarn
/work/attach/E5bF-in/E5b.patch` exit 1 do thiếu blob và context EOF KNOWLEDGE.
Không có thay đổi một phần. Áp lại cùng patch trừ KNOWLEDGE rồi nối nguyên
10 dòng E5b; giữ toàn bộ mục noibo mới. Bằng chứng `reapply.txt`.
Commit sửa fingerprint: `39af66f`. Các sửa sau đó chỉ đồng bộ kiểm tra hook
trong QA và hoàn thiện báo cáo/KNOWLEDGE. Làm một mình, không push, không tải gói.
Node `v24.21.0`. Bằng chứng mới: `/work/evidence/e5bf/`.

Đã đọc primer trước, REJECT/spec/APPROACH binding, FACTS/SCHEMA/HOST_E14,
CLAUDE, KNOWLEDGE và phần tồn đọng CD10/E1c/E4/CD12R. REQUIRES 27/27,
PROVIDES 6/6. Các marker CD12R J/P/R đều NO_CANDIDATE. Không nhận đã sửa
owner cycles, crossing core, ref42 hoặc Phố Ga.

**Thay đổi đã giữ và kiểm chứng**

Fingerprint trong `js/cityx_traffic.js` dùng sai số tuyệt đối `1e-9` cho
stop/jx/jz và hình học arm d/O/hw. Giá trị phải hữu hạn; số phần tử vector,
phase, signal, plan, topology, stable IDs và SHA payload vẫn kiểm chính xác.
Không làm tròn hoặc viết lại sidecar. Ca +2.3e-13 đỏ thật trước sửa; sau sửa
chấp nhận sai số nhỏ và từ chối stop/jx/jz ±2e-9 cùng phase sai.

Một dòng thêm duy nhất trong CITYX_ON sau warmup được giữ nguyên ranh giới:

```js
    if (cityx?.stats) { const result=await (await import('./cityx_traffic.js')).installCityxTraffic({scene,world,traffic,cityx,tier:TIER}); world.cityxTraffic=result; console.info('[cityx traffic]',result.enabled?'enabled':'disabled',result.reason); }
```

Kết quả disabled vẫn được giữ tại `world.cityxTraffic`, và lý do được log.
Test hook và regex kiểm dynamic import của QA đã theo đúng dòng mới.
Không chạy browser trong E5bF: **enabled:true/đồ thị tăng trên Chromium chưa
được chứng minh lại**. Thành công Node không thay thế gate trình duyệt.

| Kiểm tra mới | Kết quả | Bằng chứng trong e5bf/ |
| --- | --- | --- |
| Fingerprint red trước sửa, ca riêng | exit 1; 1 fail | fingerprint-red.tap |
| Tệp feature sau sửa | exit 0; 16 pass, 0 skip | fingerprint-green.tap |
| Lệnh hồi quy CITYX bắt buộc | exit 0; 117 pass, 0 fail/skip/cancel, 97.907 s | focused-final.tap |
| Flagoff test trên snapshot BOX | exit 0; 3 pass | flagoff-final.tap |
| Parsed import graph | 388 module, 1097 static edge, 7 worker edge giữ nguyên; 55 computed import nền, thêm đúng dynamic edge main→cityx_traffic | import-check.json |
| Validator E5a nguyên bản | exit 0 | e5a-validation.json.gz |
| Release selector nguyên bản | exit 0; thêm đúng 1 JS inert, 0 CITYX data/asset, 0 removed/new refusal | release.json |
| Diff whitespace | exit 0 | git diff --check |

Lệnh hồi quy thực tế:

```sh
timeout 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/cityx_traffic.test.mjs tests/cityx*.test.mjs tests/j9_cityx_content.test.mjs
```

Payload gzip SHA256 vẫn `ac2cb50b9df21a1987106ed4176928fd459ae480ac85199065095703fbf5dcbb`;
core semantic SHA256 vẫn `40c4cad2201a089abc6f7c17832882c0826563024503e0dc14f506b2bc8fcdc2`.
104 cell, manifest/license và sidecar không sửa. Đồ thị Node 482/640 → 1831/2344
được test cài đặt thật trên population đã prefill; cùng array/IDs/poses,
rollback, lifecycle và guard boot đều nằm trong 117 test đạt.
`cityx-input-hashes.json` và `source-hashes.json` ghi nguồn/hash.

**Chặn strict đã tái hiện trên cả hai cây**

`tests/net/interior_lifecycle.test.mjs:6` đọc nguồn interior rồi xóa mọi
import. Prelude ở dòng 7 không định nghĩa `getV2Enabled`. Trong noibo hiện tại,
`js/interior/index.js:14` gọi hàm đó khi tạo phòng. `enter()` bắt ReferenceError
rồi chờ request leave ở dòng 36. Ca đầu fixture chỉ resolve leave sau khi
`await api.enter(place)` trả về: hai nhánh chờ nhau vô hạn.

Probe độc lập dùng nguyên prelude trích từ test và cùng nguồn interior:
`prefetch` ném `ReferenceError: getV2Enabled is not defined`; sau 700 ms,
actions=[join,leave], enter chưa settle; khi giải phóng leave mới thấy cùng
thông báo lỗi. BASE/candidate có cùng SHA của test, interior và register,
cùng lỗi và trạng thái chờ. Script và raw ở `strict-blocker.mjs`,
`strict-blocker-{base,candidate}.json`.

Đối chiếu riêng test gốc, không sửa assertion hoặc source:

```sh
# chạy lần lượt ở /work/e5-base và /work/repo
timeout 30s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-timeout=5000 tests/net/interior_lifecycle.test.mjs
```

Cả hai exit 1, 4 test: 0 pass, 3 fail, 1 cancelled, 0 skip; cùng tên/trạng thái
(`interior-base.tap`, `interior-candidate.tap`, `interior-compare.json`). Ca đầu
hết 5 giây; ba ca sau `tick is not a function`. Candidate còn có probe 60 giây
cùng lỗi ở `interior-triage.tap`. Đây chỉ là chẩn đoán có deadline, **không phải
bộ strict hoàn chỉnh**. Không chạy lại aggregate 1800 s sau khi chứng minh
promise không thể tự hoàn thành. Tệp cần quyền sửa chính xác là
`tests/net/interior_lifecycle.test.mjs` (fixture phải giữ/cấp dependency v2
thật tương ứng khi strip imports). Các tệp E5b không nằm trong import closure
của ca này; sửa chúng không thể sửa lệnh strict nguyên bản trong process riêng.

**Trạng thái từng finding còn lại**

| REJECT | Trạng thái thực tế E5bF |
| --- | --- |
| 1: fingerprint, lý do disable | Code + regression đã sửa; browser proof chưa chạy |
| 2: road surface/footprint/seam | FAIL, tái hiện; chưa sửa oracle hoặc mapping |
| 3: tập URL flag-off | Chưa chạy lại; 572/592 và 28 khác biệt trong E5b vẫn là failure lịch sử |
| 4: CPU flag-off ±1% | Chưa tách vòng nóng/chưa đo lại 8 cặp; +1.740104% lịch sử vẫn FAIL |
| 5: strict hoàn tất | BLOCKED ngoài phạm vi như trên |
| 5: nametags 333.28 so 32.32 B/frame | Chưa có phân tích allocation mới; không kết luận là noise |
| 5: test portable | E5_BASE hiện có override nhưng default `/work/e5-base` vẫn còn; chưa sửa, chưa đạt ngoài BOX |
| 6: GPU seam/đèn đêm | HOST_REQUIRED E14, không có ảnh/đo GPU mới |

Để định vị lỗi 2 trước khi dừng, đã chạy một probe rút gọn T1/seed1/5 s:

```sh
timeout 300s node --import ./tests/net/register.mjs tools/qa/cityx_traffic/sim.mjs --root /work/repo --payload content/cityx --tiers 1 --seeds 1 --seconds 5 --dt 0.05 --routes all --out /work/evidence/e5bf/safety-before.json
```

Exit 1. Có 24 xe, 10 walkers, 5291 body/sweep checks, 3356 residency body
checks; 17 offCarriageway observations, 0 footprint/displacement/residency
observations trong đoạn tự nhiên ngắn này. Không có coverage signal/crossing,
không dùng zero đó làm nghiệm thu. Đủ sáu forced corridor rows nhưng chỉ 3 đạt:
corridor0 outbound/inbound đều fail mặt đường; corridor1 inbound fail residency;
corridor1 outbound và corridor2 hai chiều đi qua hai bán kính thành công với
cùng ID. Đây không phải ma trận 3 seed × T1/T3 × 600 s.

Lỗi mặt đường tự nhiên đầu: bike147, edge2320/dir1/s37.1750756,
(1848.4465894,-593.7773128), t3.2s; body point
(1849.2531259,-594.6033873) không có triangle phù hợp.
Corridor0 outbound bike145 tại (-1692.3139944,-19.9302703), edge774,
t15.7s; inbound bike142 tại (-1748.6308350,89.7598559), edge288,
t75.7s. Corridor1 inbound bắt đầu edge810 tại (2655.1377812,-906.9476593)
trong cell5,-3 ngoài bounds; không thay path/điểm bắt đầu để làm xanh log.
`safety-summary.json` giữ first failure, counts và từng corridor;
`safety-before-raw/` giữ đầy đủ raw. Cross-section triage không thấy toàn bề
rộng bị mất trên 5 cạnh corridor0; chưa đủ kết luận nguyên nhân/sửa đường đi.
Không quy lỗi này cho dữ liệu E5a hoặc tự sửa sidecar.

Với nametags, chỉ xác nhận byte của `nametags.js`, `remote_avatars.js`, test và
steady_performance helper trên BASE/candidate giống nhau. Báo cáo E5b giữ
333.28/32.32 và rerun 7/7, nhưng không có raw allocation profiles cũ kèm
E5bF; không thể suy nguyên nhân chỉ từ hash hay rerun pass. Noibo hiện tại có
compileSteady barrier, nhưng chưa đo hoặc nhận nó giải quyết finding này.

**Phạm vi và kiểm cuối**

`check_scope.mjs` cũ exit 1 chỉ vì chưa biết `docs/E5bF_REPORT.md`; đây là tệp
được giao việc E5bF cho phép rõ. Không sửa checker/attachment. Overlay kiểm
riêng thêm đúng report này đạt (`scope-task-overlay.json`), không còn lỗi
khác. Loader chỉ có retiringKeys getter và declaration nguyên byte; main chỉ
thêm một dòng trong CITYX_ON; KNOWLEDGE chỉ nối cuối vào section E5b; release
policy nguyên byte. Không sửa test hiện hữu của BASE, symlink hoặc asset.

Brand CLI toàn cây exit 1 với hit ngoài diff ở `js/gfx/profile.js:4`;
brandHits trên toàn file traffic thấy hai từ sharp có sẵn trong comment cũ.
Mọi dòng mã thêm bởi E5b/E5bF có 0 hit (`brand-new-lines.json`). Raw global
và BASE được giữ riêng; không đổi nguồn ngoài scope để làm xanh brand gate.

Gate 1 chưa đạt strict; gate 2 chỉ đạt phần import/negative flags, chưa đủ
state/RNG1200s; gate 3/4 FAIL; gate 5 focused pass nhưng chưa ma trận budgets
mọi tier/NPC4; gate 6 chưa đo; gate 7 chưa chạy; gate 8 đạt selection, chưa
public browser proof. `content/cityx/gfx2/manifest.json`: NOT PRESENT.
Không có diag/tour/browser/SwiftShader/FPS/pin mới. E5b_REPORT cũ giữ nguyên
lịch sử thất bại; không dùng chứng cứ cũ như chứng cứ của candidate này.

**HOST_REQUIRED E14 — sau khi các cổng BOX đã được xử lý**

Giữ snapshots trước/sau E5b trên cùng noibo, RTX4060 thật, full assets, qua
gpulock. Giữ camera matrices, tier/GPU thực, giờ, thời tiết, render scale,
road/collision hit và residency cho từng row. 8 view × T1/T3 ×10:00/21:00
×before/after ×flag-off/on =128 capture rows; không thay view âm thầm.
Eye=road+8 m; nhìn 35 m phía trước ở road+3.5 m theo heading dưới đây.

| View | x,z | Heading/lookAt |
| --- | --- | --- |
| seam_east | 1607,-31 | 0 |
| seam_south | 20.8,1600 | 0 |
| avenue | 1730,-430 | 0.65 |
| typed_street | -182.1,2075.6 | 0 |
| cell_4_2 | 2136,1017 | 0.2 |
| cell_5_2 | 2301,1226 | 1.56 |
| mall_approach | -352.3,3008.4 | lookAt 4.02,2800.72 |
| east_boundary | 3900,570 | -1.57 |

Theo đủ corridor:0/1/2 hai chiều bằng cùng agent ID; capture seam liên tục,
bánh/chân chạm mặt đường, NPC4 skins, đèn đêm/phase control cùng clock,
retire/restore/dispose và không biến mất trong tầm nhìn/không fleet thêm.
Đo 300 completed main-scene frames trên Lê Hồng Phong và Hồ Sen theo stable
E5a IDs, 5 cặp AB/BA giữ mọi mẫu, median/p95 ở hai tier và hai trạng thái cờ.
Flag-off trong paired noise floor; flag-on báo cost, không tự đặt ngưỡng FPS.
Phone T1/LITE390×844 DPR3: 5 cold runs mỗi snapshot, peak heap ≤base+5%,
time-to-Start ≤base+0.3 s. Không coi host.mjs hiện tại tự đóng các pending
owner review; file đó còn chủ động trả pass=false cho pending seam/light proof.

```sh
timeout 5400s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/cityx_traffic/host.mjs --base "$E14_BEFORE" --root "$E14_AFTER" --views tools/qa/cityx_traffic/views.json --tiers 1,3 --hours 10,21 --frames 300 --pairs 5 --out "$E14_OUT/visual-perf"
timeout 2400s node tools/qa/cityx_traffic/cpu_pairs.mjs --before "$E14_BEFORE" --after "$E14_AFTER" --tier 1 --pairs 8 --minutes 4 --out "$E14_OUT/cpu-off"
timeout 900s node tools/diag.mjs --port 18240 --quality full
timeout 900s node tools/diag.mjs --port 18240 --quality lite
timeout 300s node tools/waterbfs.mjs
```

Diag default off và bản in-session on trên routes; waterbfs phải5/5.
Nếu gfx2 được gộp, chạy cùng sim600s/0.05s/T1,T3/seeds1,2,3/routes all với
`--payload content/cityx/gfx2`. Sơn stop-line/zebra giữ follow-up XB8.

Pin T2/T3: phục vụ BEFORE18241 và AFTER18240 bằng server có deadline5400s.
Chạy từng lệnh tại snapshot tương ứng, nguồn SHA thật:

```sh
timeout 1800s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/j10_hlod_shots.mjs --mode identity --record --variant after --tiers 2,3 --port 18241 --source-commit "$E14_BEFORE_SHA" --out "$E14_OUT/pin-before"
timeout 1800s node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/j10_hlod_shots.mjs --mode identity --record --variant after --tiers 2,3 --port 18240 --source-commit "$E14_AFTER_SHA" --out "$E14_OUT/pin-after"
timeout 60s node tools/qa/cityx_traffic/pin_compare.mjs --before "$E14_OUT/pin-before/flag-off-record.json" --after "$E14_OUT/pin-after/flag-off-record.json" --out "$E14_OUT/cityx_flagoff_expected.candidate.json"
```

Giữ failure J10 kế thừa do request cityx_policy.js. Chỉ tạo candidate pin khi
mọi mesh digest/count cùng đủ T2/T3; owner E14 xem raw rồi quyết định trong
scope riêng. Không repin, publish hoặc đổi default trong E5bF.

STATUS: NO-GO: bộ strict treo do thiếu getV2Enabled trong tests/net/interior_lifecycle.test.mjs, cần sửa tệp ngoài kế hoạch E5b
