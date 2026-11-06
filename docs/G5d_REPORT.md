# G5d — cổng hợp đồng ngữ nghĩa không đạt

G5d dừng trước triển khai vì G5a chưa nhận dữ liệu hoán vị bắt buộc trên
payload `drop` đầu tiên hoặc `tie` khi xếp hàng cồng kềnh. Tất cả 26 REQUIRES
đạt regex; điều đó chưa chứng minh ngữ nghĩa đáp ứng nhiệm vụ. Không tạo
plugin, planner, mount hay hình học cổng khi hợp đồng chung chưa đáp ứng.

## Mốc kiểm và nguồn

- Base của hộp: `cbefd317859f051a551d9e33d1f6c867dca32661` (`git rev-list --max-parents=0 HEAD`).
- Primer: `/work/attach/primer/PROJECT_PRIMER.md`, đã đọc trước các tệp khác.
- Đầu vào: `/work/attach/G5d-in`; `sha256sum -c SHA256SUMS` đạt 18/18.
- Kiểm REQUIRES nguyên bản đạt 26/26, exit 0, trước mọi thay đổi trong repo.
- Bằng chứng: `/work/evidence/g5d/`, gồm script tái hiện, log và JSON đầy đủ.
- Hiệu chỉnh 06/11 02:00 được áp dụng: G5d chỉ sở hữu `gate_booth` và
  `gate_barrier`; G3a giữ ISO/casting/quay/fender. Nội dung hold cổng cũ
  trong attachment đã bị hiệu chỉnh thay thế và không phải lý do dừng.

| Đầu vào | SHA256 |
| --- | --- |
| `SHA256SUMS` | `b0b8f7ab9723ae094e4470d3b3c929689fd150d6ccd5b7d4f6c28c99012b41ee` |
| `PROVENANCE.json` | `b44f314d716c6f71f101da9ad1dddc9201bf222733a695b65e677009eae96a45` |
| `CONTRACTS.json` | `d461d4b9dc02f7ef897162c1712985196b3ff4d5273e4fb791827ad460a5c6fb` |
| `COMMON.md` | `e7710a369a48ffa3b20d32503b807c6ba5f8b0d221796e141808de454f9c1064` |

Các hash primer, helper, bảng, design G3a và solver G5b nằm trong
`source_hashes.json`. SHA audit host trong đề không được dùng thay archive
root của hộp; không tái dựng lịch sử Git bị thiếu.

## Lỗi ngữ nghĩa tái hiện được

Nhiệm vụ §3 bắt buộc commit hoán vị mọi stop được giao bằng dữ liệu hữu hạn
trên `drop` đầu tiên, hoặc `tie` cho bulky load; không được tạo envelope tuyến
riêng. G5a hiện kiểm payload bằng danh sách khóa chính xác:

| API hiện tại | Chữ ký / hành vi liên quan |
| --- | --- |
| `telemetryMetrics(events,task,table)` | Gọi cùng `payloadValid`; không nhận khóa bổ sung trên `drop` hoặc `tie`. |
| `validateTransportEvents(events,task,context)` | Cùng kiểm payload, rồi kiểm trusted position và log trong `finishRequest`. |
| `drop` | Chỉ `{stopId,frontId}`; cả hai phải là ID chuỗi không rỗng. |
| `tie` | Chỉ `{strapId,action}`; action là tighten/release. |

Mã nguồn: `js/shared/v2/jobs/transport/common.js:13`, `:76`, `:80`, `:257`.
Tài liệu producer xác nhận đúng hai payload tại `docs/v2/G5_TRANSPORT.md`.

Chạy:

```sh
node /work/evidence/g5d/contract_probe.mjs /work/base
node /work/evidence/g5d/contract_probe.mjs /work/repo
# Assertion yêu cầu nghiệp vụ: exit 1 với ERR_ASSERTION ở cả hai bản.
node /work/evidence/g5d/contract_required_order.mjs /work/base
node /work/evidence/g5d/contract_required_order.mjs /work/repo
```

Task fixture có ba stop riêng biệt `s1/s2/s3`, xe đạp, trạng thái đứng yên,
hai mẫu telemetry có thời gian 1000/2017 ms và beat tại 2321 ms; reaction của
beat là 304 ms. Trusted context có `position:{x:0,z:0}` và `finishRequest`
chứa đúng log đã kiểm. Đây là fixture kiểm API, không phải ca làm đạt D1.

| Payload | Kết quả cả common và trusted finish |
| --- | --- |
| `drop` nguyên bản, 85 byte | `{ok:true}` |
| `tie` nguyên bản, 93 byte | `{ok:true}` |
| Thêm `order:[s1,s2,s3]` vào `drop`, 110 byte | `{ok:false,code:'invalid_payload',index:2}` |
| Thêm cùng `order` vào `tie`, 118 byte | Cùng lỗi `invalid_payload` |
| Dùng tên `stopOrder`, `routeOrder`, `permutation` | Cùng lỗi; lớn nhất 124 byte, dưới trần 256 byte/event. |
| Bỏ hoán vị khỏi log kiểm, giữ log finish ban đầu | `{ok:false,code:'request_log_mismatch'}` |

`contract_probe.json` và `contract_probe_base.json` giữ nguyên mọi event và
kết quả; `contract_probe*.txt` là log. Assertion yêu cầu hoán vị đi qua trusted
validation thất bại thật trên base và candidate trong `base_fail.txt` và
`contract_acceptance_red.txt`. Đây là **contract semantic red**, không thay
thế package red witness wrong-door / wrong-gate / invalid-itinerary.

COMMON.md quy định “Missing export or wrong semantics -> NO-GO, never edit
upstream/mock it green”; APPROACH §8.1 cũng yêu cầu dừng khi ngữ nghĩa khác.
`common.js`, bảng G5a, host G5g và các test producer đều ngoài allowlist.
Không lọc payload để né kiểm, không giấu tuyến trong ID cửa/dây, không tạo
local common validator hoặc envelope mới.

Chủ G5a cần công bố và merge schema mang hoán vị 3–6 stop trên `drop`/`tie`
với giới hạn byte và validator dùng chung. Consumer sau đó kiểm permutation
với assignment đã lưu, chỉ commit lần đầu, khóa windows/baseline và để G5g
kiểm trusted finish thật. Tên khóa chưa được chốt; các tên trong probe chỉ
chứng minh mọi khóa bổ sung đều bị từ chối, không phải API mới được đề xuất.

## Thiết kế đã kiểm, chưa triển khai

- Parser đọc hai SVG tham chiếu: giao_hang viewBox `0 0 900 640`, 96 phần tử;
  xe_tai cùng viewBox, 102 phần tử. Hash giữ trong `layout_parse.json`;
  không chép SVG/text tham chiếu vào runtime.
- D5 `/props/gate_booth`: dims `[2,2,2.6]` m; 2 calls; trần tris
  T3/T2/T2M/T1/T0 = 800/800/400/200/80. Tokens walls
  `port.super_white`, roof `port.ctr_blue`.
- D5 `/props/gate_barrier`: arm 6 m; 1 call; tris 160/160/80/40/20;
  tokens `port.super_white`, `fb.phuong`; valid stamp mới mở 80°/1.2 s.
- G3a thực có `PORT_DESIGN` và `createPortProps({profile,design,
  materialFactory,canvasFactory,remainingBudget})`, trả
  `{root,container,quay,fenders,castingSockets,truckSlot,stats,dispose}`.
  Không đòi gate accessor từ G3a. Chưa có mapping material mới hoặc instance.
- D7 kích thước/socket đã trích riêng trong `design_extract.json`, chỉ đọc;
  chưa dựng hoặc rescale xe/container. Chưa có gate/bay/dock được đặt;
  danh sách vị trí là rỗng, không nhận đạt ONE/SIX/TWO hoặc clearance.

Không có mặc định/tuning runtime mới của G5d. `defaults_inventory.json`
giữ toàn bộ giá trị và provenance hiện có của G5a; không sửa bảng. Các
proposal phải giữ khi chạy lại: hot 180/360 s; windows ETA−30/+60 s;
door 6 m; efficiency 1.15; decel 4.5 m/s²; pothole 15 km/h;
weights giao_hang .5/.3/.2, xe_tai .3/.5/.2; parking .25 m/3° và .6 m/8°;
loading lane 1 m; reverse ribbon 2 s/bay 3.2 m; auto reverse trong 30 m.
ETA/minDuration dùng helper và defaults G5a, shift 4–8 phút từ G0.
Không có số trả tiền/modifier riêng; G2 và G0 giữ rain/peak/pay.

## Kiểm chứng và giới hạn

<!-- G5D_SUITES_BEGIN -->
Các full suite chạy tuần tự: client base → server base → client final →
server final. Base là clean worktree `/work/base` ở archive root, chỉ dùng
symlink dependency được cấp; không chép asset hoặc module sản phẩm.
Lệnh giống nhau ở mỗi root:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
(cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js)
```

| Lượt | Tests | Pass | Fail | Skip | TODO | Cancelled | Exit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| client_base | 3151 | 3010 | 7 | 126 | 8 | 0 | 1 |
| server_base | 1515 | 1498 | 1 | 16 | 0 | 0 | 1 |
| client_final | 3151 | 3012 | 8 | 123 | 8 | 0 | 1 |
| server_final | 1515 | 1498 | 1 | 16 | 0 | 0 | 1 |

client: 7 lỗi giữ nguyên theo tên, 1 tên lỗi mới, 0 tên lỗi chỉ có ở base; thêm/mất tên test 0/0. Complete TAP base/final: True/True.

Tên lỗi kế thừa:

- `E10 every pinned Git, host or box input declares its environment contract`
- `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
- `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
- `all shipped VI/EN keys and text are complete and intact`
- `every J11 CSS rule excludes the desktop HUD`
- `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS`
- `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`

Mọi đổi trạng thái được giữ nguyên trong `suite_comparison.json`:

- `0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js`: pass → fail.
- `H7/H6: female launch and all holds reach within 5 cm, then fishing resumes without stuck overlay`: skip → pass.
- `H7/H6: male launch and all holds reach within 5 cm, then fishing resumes without stuck overlay`: skip → pass.
- `N1 lite male/female hold and release after clip update`: skip → pass.

Chưa được nhận là không có regression; các tên lỗi mới vẫn là cổng chưa đạt.

server: 1 lỗi giữ nguyên theo tên, 0 tên lỗi mới, 0 tên lỗi chỉ có ở base; thêm/mất tên test 0/0. Complete TAP base/final: True/True.

Tên lỗi kế thừa:

- `/probe answers PING, closes on anything else, enforces the per-socket limits`

So sánh đầy đủ theo tên trong `suite_comparison.json`; các danh sách test ở `client_test_names.json` và `server_test_names.json`. Skip/TODO không chứng minh acceptance G5d. Runtime không có thay đổi theo `scope_flag_off.json`.
<!-- G5D_SUITES_END -->

Lượt client cuối có một tên lỗi mới so với full baseline: kiểm
`0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày)` tại
`tests/net/nametags.test.mjs:239`, assertion tại dòng 265. Full baseline
pass; full final đo 333,7 B/khung, vượt trần test 64 B/khung. Giữ nguyên
log trong `allocation_final_failure.txt`; không nhận là đã sửa hoặc bỏ qua
test này. Đây là kết quả test Node, không phải số đo FPS/GPU của game.
`nametags.js` và `remote_avatars.js` trùng byte với base; chúng nằm ngoài
allowlist G5d. Sau khi cả bốn full suite kết thúc, replay nguyên tệp test
đã chạy tuần tự trên base rồi candidate, cùng lệnh:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/net/nametags.test.mjs
```

Cả hai replay đạt 7/7, exit 0, không skip. Diagnostic allocation của replay
base/candidate là 29,8/31,3 B/khung; chỉ là diagnostic của test Node, không
phải perf game. Lỗi full run không tái hiện trong replay này. Log gốc vẫn
giữ, không kết luận đã sửa hoặc có đủ bằng chứng xác định nguyên nhân.
`allocation_replay.json` và `allocation_{base,final}_replay.txt` ghi kết quả;
cổng không có lỗi full-client mới vẫn là FAIL.

Ba ca chuyển skip→pass là H7/H6 male, H7/H6 female và N1 lite hold/release.
Base sạch không có asset lite được cấp trong repo chạy; đây là khác biệt
môi trường, không phải sửa bởi G5d. Chi tiết tên/reason trong
`client_comparison_interim.json` và `asset_skip_delta.txt`.

- Provides: 0/5, exit 1; cả năm module sản phẩm chưa có.
- Focused package tests và import/exercise Provides: chưa tạo do semantic
  contract stop; không tính lệnh lỗi thiếu tên test là base-red.
- `node tools/waterbfs.mjs`: exit 0, 5/5 bến tới được, log `waterbfs.txt`.
- `node tools/ci_brand_grep.mjs`: exit 1 trên runtime hiện có; giữ findings
  nguyên trong `brand.txt`: `js/gfx/profile.js:4` và
  `js/v2/vehicle_kit_data.js:7889`. Kết quả trên base giống hệt;
  `changed_brand.json` kiểm phần văn bản thêm mới và không có finding mới.
  Chưa nhận full brand gate PASS.
- D3 shooter/stage chưa có, không mở Chromium. Không có ảnh planner/load/
  door/slip/reverse/result, bằng chứng touch/keys, camera restore, budget
  renderer, hay full port shift.
- Stock diag chưa chạy. Helper hộp tự launch/đóng browser; stock diag gọi
  `openGame` riêng. Không có API reuse trong helper đã cấp; không nhận subset
  là stock-diag PASS. Không có thay đổi JS/world trong lượt này.
- I1 boot/runner/manifest/input arbitration và G5g trusted G2/G14 integration
  vẫn là phần của các chủ tương ứng; không tạo hook ngoài phạm vi.

Self-review chi tiết từng acceptance tại `/work/evidence/g5d/self_review.md`.
Package D1–D3 và các cổng còn thiếu trong D4 không được nhận là PASS.
Rà soát cuối gồm 76 mục: 12 PASS, 64 FAIL. Chỉ thay hai đường dẫn tài liệu
được phép; KNOWLEDGE giữ nguyên toàn bộ prefix và chỉ nối một mục G5d ở EOF.
`git diff --check` đạt; không có runtime, asset, dependency hay test sửa đổi.

STATUS: NO-GO: G5a từ chối payload hoán vị bắt buộc của G5d §3; cần producer merge schema. Full client còn ca allocation pass→fail, giữ FAIL dù replay riêng đạt.
