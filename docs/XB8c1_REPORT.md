# XB8c1FF — ring regions, scale và budget (08/11/2026)

Chưa đủ điều kiện nhận ring. Bộ dữ liệu được cấp phép `/work/attach/R0-ov/` không được gắn vào hộp: thiếu `overture/ov_ring.csv`, `overture/ov_ring.source.json` và `MANIFEST.json`. Kết quả đo ring là **0/1632 ô**, không có mẫu ring thật để ngoại suy. Các công cụ, ledger, appendix budget và test đã được hoàn thiện trong phạm vi được phép; cả năm profile có `fits:false`. Không tạo `docs/gfx/XB8_RING_READY.md`.

Base thật từ `git rev-list --max-parents=0 HEAD` là `483473bf8ba605afe9df937cd3a1821156fde5ee`, message `base`. Hộp không có ref `noibo`; không dùng commit được đoán từ dispatch cũ. Commit `536b402` áp nguyên patch bằng `git apply --3way`, subject `áp công cụ XB8c1F`; `d9270c5` lưu checkpoint và budget đóng khi thiếu bằng chứng; `7ed37f7` ngăn core-only bake nhận coverage ring. Commit báo cáo được ghi trong Git log của kết quả.

**Phần đã giao.** `ring_regions.mjs` dùng manifest/readRing, lưới 450 m, ownership R0 A/B, RB band một lần, CITYX là tập con, loại core và kiểm biên âm/radius/water/WORLD. `worstNeedCells` tìm các pha liên tục của đĩa trên lưới, kể cả cạnh/góc. Bộ scale gọi builder b1 và geometry XB2 thật; không thêm schema geometry hay consumer runtime.

`ring_scale.mjs` có đúng ba worker với heap ceiling 768 MiB/worker, queue một ô/worker, spill giới hạn 600 MiB, halo 60 m, giới hạn tổng cgroup/tmpfs. Sau mỗi ô, checkpoint gzip và `/work/evidence/xb8c1ff/ledger.json` được ghi bằng write/fsync/rename; `.tmp` không được nhận là ô hoàn tất. Resume kiểm SHA input/tool/profile/partition, checksum checkpoint và scratch cần thiết; ô đã đạt được bỏ qua. Test mô phỏng checkpoint gián đoạn/cũ/hỏng đạt. Chưa có bằng chứng restart trên CSV ring thật vì input thiếu; 78 checkpoint của lượt trước cũng không được cung cấp.

`ring_budget.mjs --check` tái tính literal rows, p95 của tổng đồng bộ water+sky+HLOD theo từng frame, T0 dùng share T1 với totals T0, texture chung chỉ tính một lần, memory và stream gate riêng. Test prefix ghim 4762 byte đầu của `budget.js`, SHA-256 `8d66cddb6c54faa1eef59f1e1d2142c36dd75a846bcdaac2c86a566f5e7035ed`, marker ở offset 4762. Diff runtime chỉ có một hunk nối EOF. Test không phụ thuộc sự tồn tại của synthetic box commit trên host khi nhập patch.

**Ledger và số ngân sách.** `docs/gfx/xb8c1_ledger.json` dưới 64 KiB, lưu base, sáu fingerprint, coverage, input thiếu và art scope. Raw ledger/checkpoint/log ở `/work/evidence/xb8c1ff/`. Các snapshot raw giữ fingerprint tại thời điểm chạy; ledger commit mang fingerprint nguồn cuối, không sửa ngược log để giả một lần đo cuối. Năm `profiles` chưa có phép đo hợp lệ. Các số 0 trong bảng là allowance đóng khi thiếu bằng chứng, không phải chi phí ring đã đo bằng 0.

| Profile | Tier / share | residentCells | calls / tris còn lại | residentMiB | streamInMsPerCell | needCells / thiếu | fits |
|---|---|---:|---:|---:|---:|---:|---|
| T3 | 3 / T3 | 0 | 0 / 0 | 0 | 0 | 12 / 12 | false |
| T2 | 2 / T2 | 0 | 0 / 0 | 0 | 0 | 9 / 9 | false |
| T2M | 1 / T2M | 0 | 0 / 0 | 0 | 0 | 7 / 7 | false |
| T1 | 1 / T1 | 0 | 0 / 0 | 0 | 0 | 6 / 6 | false |
| T0 | 0 / T1 | 0 | 0 / 0 | 0 | 0 | 4 / 4 | false |

`ring_budget --check` exit 1: 40 lỗi thiếu evidence, không lỗi fingerprint cũ hoặc literal không tái lập. Chưa có deficit calls/tris/MiB đo được. Không tăng BUDGET/SHARES/radius để nhận GO; không dùng timing PC cho điện thoại. Mẫu cũng không mở whole-ring gate.

**Đối chiếu R0.** `ring-input-audit.json` xác nhận cả bảy logical sectors/roads/graph/water/features/buildings_summary/budget_estimate qua `readRing` và `contentSha`; toàn bộ hash payload khớp. Có 1632 sector. Pin CSV R0b là `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91,889,960 byte, release `2026-09-23.0`; hash input thật chưa thể kiểm. Số R0b tham chiếu: bbox 437119, core-owned 25478, outside 60390, A 150502, B 200749. Đây là số từ R0b, chưa phải reconciliation hoặc số trong bán kính 10 km của lượt này.

Hai source pin R0b đã lệch tại base: `tools/gfx/xb1_lib/data.mjs` expected `f3886a45706abc3eb550ad6001a97f25efae0f0aa320293d256a8b81b477b0c2`, actual `d8c526f40a9511bc7765da04e5d0453e0bb525ac45b8d2bf30c00f0b5ef7da49`; `js/gfx/kits/signature.js` expected `563ebad01633a4b306530d89d472fec3dc1c8306007e3d9842cbbc5ff9e10b60`, actual `c81baed3739b23d3b3607a6865f6c5e519a7f348b89594e5f0bb18c42087e816`. Không sửa owner hoặc cập nhật manifest để che drift. Chưa có measured-vs-estimated costs, growth bytes hay toàn-ring key count. XB1R có trên base; bảng dense/overCap/waived/notWaived A/B chưa đo vì thiếu raw rows, không ghi số 0 giả.

**Một phiên bake/probe và ảnh.** Lệnh `node tools/qa/gfx/xb8c1_probe.mjs --art-review --out /work/evidence/xb8c1ff/art --timeout-ms 180000` dùng caller-owned page của XB2bK. Sáu key của một nhà core thật `rb:48300:-4703:-16480` được chọn, không suy thành mẫu ring. Bakes dùng cùng một Chromium SwiftShader, service worker bị chặn. PNG/KTX2 deterministic và encode verification đều đạt, 0 page/console/request/HTTP error trong bake. Tổng KTX2 FULL+LITE là 12599 byte; trung bình shader bake 832.4167 ms/key trên CPU. Đây chỉ là timing chức năng của sáu card token, không phải dự báo hiệu năng/GPU hay full-texture cost.

Ba card PNG thực đã đính kèm ở evidence root: `card-baked-1.png`, `card-baked-2.png`, `card-baked-3.png`, kèm bản `-rgb.png` để xem RGB độc lập với alpha dữ liệu. `card-evidence.json` ghi nguồn layer; `art/bake/` giữ catalog, PNG, KTX2, contact, hash và log. Catalog sample chưa publish và dùng neutral/token material.

Ảnh scene `art/T1_day_0_l1.png`, `T1_night_0_l1.png`, `T1_far_night_0_l1.png` đã giữ làm **bằng chứng trượt**: LOD1/2 foregroundPixels=0 trong upstream harness, trong khi LOD0 gần có 37619 pixel; T1 programs=8 vượt limit 6. Đã xem cả ba scene và ba card RGB. Chưa có ảnh baked scene gần/xa ngày/đêm đạt để art review duyệt. Không xác định nguyên nhân blank; giả thuyết fade index ban đầu đã bị bác bỏ, không nhận là chẩn đoán.

Lỗi thực thi của lượt này: diagnostic Ctrl-C ngắt Node/page khi đang boot world, exit 130; recovery qua inspector không thành công. Không có environment profile hoàn tất, không có paired 10 legacy + 10 ring. Một phiên pipeline đã đóng; selector sau đó chạy các browser test riêng, tuần tự, nên con số một phiên chỉ mô tả pipeline scale/bake/probe. Không khẳng định cả lượt chỉ khởi động một browser. Full world diag/tour chưa đạt.

Probe còn hai giới hạn contract rõ ràng ngay cả sau khi bổ sung input: private render targets chưa có API allocation đầy đủ, nên chỉ lưu allocation scene quan sát được và không cấp numeric passing allowance. Stream diagnostic decode/build/bounds/publish Three scene thật nhưng thiếu material resolution/GPU publish của runtime ring, luôn `budgetEligible:false`, `complete:false`. Phải có evidence contract upstream đúng trước khi nhận budget; không dùng thời gian parse checkpoint JSON thay stream geometry.

**Kiểm thử và kiểm phạm vi.** Các lệnh dùng Node 24 và dependency có sẵn, không cài gói:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb8c1_budget.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
node tools/gfx/ring_budget.mjs --check
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs --json
```

Focused XB8c1: **13 pass, 0 fail, 0 skip**, exit 0 (`tests-focused-final.log`). Test mới chạy trên cây base không có tool: 0 pass, 13 fail, exit 1 (`tests-on-base.log`); kiểm prefix byte và literal rows đều chạy đạt trên final, không còn test đọc tệp chưa giao. Core-only bake không nhận `coverage.bakeComplete` của ring; test cuối kiểm thêm điều này.

Selector bắt buộc, exit 1 (`test-select.log`):

```text
TEST_SELECT pass=1423 fail=10 files=216 ms=1404216 skip=34
```

Root/net 807 pass / 2 fail / 14 skip; v2 429 / 8 / 1; pages 54 / 0 / 5; other 76 / 0 / 8; server 57 / 0 / 6. Các failure count có subtest G17b; không cộng parent lần nữa. ENV skips gồm ring/full-core/street evidence, Git storage commit và native worker thiếu, không phải measurement đạt.

Thêm report/KNOWLEDGE khiến selector chọn 218 thay vì 216 file. So hai danh sách (`test-selection-delta.json`) chỉ thêm `tests/e9_xq_labels.test.mjs` và `tests/solo_public.test.mjs`; lệnh `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e9_xq_labels.test.mjs tests/solo_public.test.mjs` đạt 23/0/0, exit 0 (`test-select-added-docs.log`). Coverage cuối là 218 file, không sửa lại dòng TEST_SELECT gốc để gộp số giả. Water BFS 5/5, exit 0 (`waterbfs-final.log`).

Hai failure đã thấy trong selector tái hiện trên byte base sạch với index Git base riêng: `E10 every pinned Git, host or box input declares its environment contract` (cùng 11 path cũ) và `XB2a static isolation: no game consumer, pure workers, brands and allowlist` (cùng `js/gfx/kits/card_details.js`). `inherited-on-base.log` có 3 pass/2 fail. Không nới guard hoặc sửa các owner ngoài allowlist. Không nhận all-green khi selector còn fail.

Hai file v2 cũng trượt: `tests/v2/g17b_cups_tab_dom.test.mjs` có bốn subtest vẫn yêu cầu class `pc-btn` trong khi DOM thật dùng `u3-button ... i1-phone-button`, rồi timeout 30 s đợi `.v2-cups-rewards`; `tests/v2/g9_phone.test.mjs` trượt title/mount frame và timeout 15 s đợi `.pc-fleet`. `g9-selector/summary.json` giữ timeout. Các source phone/club/test hoàn toàn không đổi; đối chiếu runtime base riêng được lưu trong `inherited-v2-on-base.log`. Thử snapshot thiếu tài nguyên tĩnh ban đầu trượt HTTP và timeout ngoài 180 s; giữ `inherited-v2-partial-tree.log`, không dùng nó làm bằng chứng lỗi giống base.

Lượt base đầy đủ lấy nguyên 6554 tệp từ `git archive <base>`, không sửa tests/modules/CSS: `G9_PHONE_OUT=/work/evidence/xb8c1ff/g9-base-complete timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/g9_phone.test.mjs` ở cây base riêng trả exit 1, **4 pass / 8 fail / 0 skip / 0 cancelled**. Cùng bốn pc-btn assertions, rewards timeout, title assertion và Fleet timeout tái hiện. Hai lỗi root cùng tám lỗi v2 là toàn bộ 10 lỗi của selector; không có tên fail mới do XB8c1 trong tập đã chọn.

Global brand scan exit 1 với hai hit kế thừa trong `js/gfx/lod/horizon_data.js:1556` và `js/gfx/profile.js:4`; hai tệp không đổi. Changed-file scan được ghi riêng, gồm phần append của KNOWLEDGE để không trộn các ghi chú lịch sử. Không ảnh ngoài/bản quyền, thương hiệu hoặc tên cửa hàng thật trong card evidence.

`COMMON.md`, `OWNER_BINDINGS.md` và attached `check_contracts.mjs` cũng không được cung cấp (`preflight.json`). Hai lệnh attached checker phase requires/provides exit 1 vì MODULE_NOT_FOUND. Audit regex thay thế từ spec (`contract-audit.mjs`, `contracts.json`) có 21/21 REQUIRES, 5/6 PROVIDES; readiness PROVIDES cố ý thiếu theo header NO-GO. Audit thay thế không được gọi là attached checker đã đạt.

Allowlist/prefix/source/no-import/protected-content proof và `git diff --check` được lưu trong `scope-check.json`/`diff-stat.txt`. `git diff --quiet <base> -- content tools/data/ring tools/gen_cityx.mjs tools/cityx_detail.mjs js/mapdata.js js/buildings_real.js js/herokit_data.js tools/qa/cityx_flagoff_expected.json` exit 0. Chỉ append budget API/data; không importer runtime mới, content/assets hoặc default flip. Chưa có pixel flag-off certificate; source invariance không thay thế browser gate. KNOWLEDGE base không có note XB8c1 lỗi spacing để sửa tại chỗ, nên append đúng header `## XB8c1 (2026-11-08)` và các khoảng trắng/newline, giữ phần lịch sử nguyên byte.

**Chạy tiếp khi input đầy đủ.** Đây là runbook, chưa chạy đạt trong hộp này. Gắn đúng CSV/source/MANIFEST được cấp phép, kiểm SHA/bytes/release và R0 source pins, cung cấp lại common/bindings/checker. Giữ scratch `/work/scale` cùng checkpoint khi restart; sau khi mang evidence sang máy khác mà mất scratch thì chạy mới, không nhận resume của payload thiếu. Dùng đường dẫn evidence mới để giữ nguyên lần trượt hiện tại:

```sh
node --max-old-space-size=2048 tools/gfx/ring_scale.mjs --csv /work/attach/R0-ov/overture/ov_ring.csv --ring-data tools/data/ring --profiles T3,T2,T2M,T1,T0 --out /work/evidence/xb8c1ff-host/scale --scratch /work/scale
# Restart cùng input/tool/scratch: thêm --resume vào đúng lệnh trên.
# Nếu chỉ đủ thời gian đo mẫu: thêm --sample-cells 40; ledger vẫn là incomplete.
node tools/gfx/ring_budget.mjs --check
```

Chọn mẫu phân tầng A/B và quantile mật độ, giữ danh sách ô thật, từng profile cost và thời gian. Sau khi có mẫu, tổng additive có thể ước lượng bằng tổng `N_stratum * mean(cost_stratum)`; p95 toàn ring cần trọng số theo số ô ở từng stratum và ghi uncertainty, không nhân p95 một ô với 1632. Chưa áp dụng công thức nào trong lượt này vì sample size=0. Không extrapolate ra GO. Key count dedup toàn ring và card allocation vẫn cần whole-ring PLAN, không suy key count từ sáu core key. Full scale phải tái lập reconciliation và bảng so R0 estimate trước khi ghi nhận complete.

HOST_REQUIRED full-texture bake chỉ sau X0e ingestion và whole-ring PLAN: dựng input qua `planInput` từ `card-representatives.json.gz`, gọi `planCards` với material catalog đã nhận, rồi `withPage({bake:true}, page => bakeCards({page,inputs,all:true,maxKeys:...}))` tuần tự trong một browser. Script cụ thể `/work/evidence/xb8c1ff/host_full_cards.mjs` nhận scale directory, texture directory và output mới; nó gọi nguyên upstream API, giữ sample unpublished. API hiện đánh dấu mọi custom input là sample và `planCards({published:true,baked})` từ chối sample: đây là contract publish còn thiếu, owner baker/R1 cần giải quyết, không sửa catalogue hay ASSETS_SHA tại c1. Không có lệnh publish ring hợp lệ để giả chạy.

```sh
node /work/evidence/xb8c1ff/host_full_cards.mjs --scale /work/evidence/xb8c1ff-host/scale --textures /work/host-x0e-ingested --out /work/evidence/xb8c1ff-host/full-cards
```

Dự báo thời gian full bake chỉ được viết khi biết delta key count và đo sample dùng đúng texture: `N_delta * mean(total bake + encode verification per key)`, cộng khởi tạo/I/O và ghi rõ projection. 832.4167 ms/key hiện chỉ đo shader token, không gồm đầy đủ encode, nên không nhân nó để báo ETA full texture. Storage proposal sau khi đo bundle gzip: >100 MiB dùng assets-storage; còn lại content/ do R1 quyết định. Chưa có tổng bundle thật ở lượt này, growth ring data/git/assets chưa đo; data/assets được ship là 0.

Sau upstream allocation/stream/art fixes và Gate C/XH2, tái tạo summary và đúng một appendix EOF từ evidence mới; rerun `ring_budget --check` sau mọi thay đổi BUDGET/SHARES/radii/kit/LOD. Không chép hàng có `fits:true` từ máy khác. R1/XB8c2 vẫn đợi readiness chỉ được tạo trên GO; XH3 cần GPU/phone thật.

HOST_REQUIRED diag/tour chạy trên host GPU, không trong hộp CPU này. Ví dụ Bash/Git Bash ở repo, server riêng cổng 8177; mỗi lệnh đóng browser trước lệnh kế tiếp, file evidence giữ ngoài repo:

```sh
python -m http.server 8177 --bind 127.0.0.1
# Terminal khác, lần lượt:
HPW_QA_EXTRA='&gfx2=sky,light,weather,water&cityx=1' node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --port 8177 --quality full
HPW_QA_EXTRA='&gfx2=sky,light,weather,water&cityx=1' node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs --port 8177 --quality full --out C:/hp-evidence/xb8c1ff-host/tour-full
HPW_QA_EXTRA='&gfx2=sky,light,weather,water&cityx=1' node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port 8177 --quality lite
HPW_QA_EXTRA='&gfx2=sky,light,weather,water&cityx=1' node tools/qa/gpulock.mjs run --gpu igpu -- node tools/tour.mjs --port 8177 --quality lite --out C:/hp-evidence/xb8c1ff-host/tour-lite
```

Xem ảnh thật của C8/four compass 1.7 km/aerial trên năm profile, near/far day/night, shophouse street/avenue 10:00 và 21:00; kiểm GLB/JS errors, TIER/GPU/profile, allocation và sum frames đồng bộ. Đo timing thiết bị PC/phone bằng XH3; các lệnh trên không thay thế phone measurements, Gate C hay full-card publication.

STATUS: NO-GO: thiếu CSV/source/MANIFEST R0-ov, 0/1632 ô ring; chưa đạt environment/stream/art và toàn bộ kiểm thử.
