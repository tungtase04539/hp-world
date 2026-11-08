# XB5b5 — passes 7–8 clutter và grounded decals

Đã triển khai producer theo nguồn, decal gắn cha/mặt nền và factory dùng XB3 được inject. Module còn inactive đúng phạm vi job. Gate box chưa hoàn tất: diag gốc thiếu blob `audit/herokit_keep_v1.json`; brands lỗi parse KNOWLEDGE kế thừa; catalogue/manifest dispatch chưa có sáu art ground-decal XD3. Báo cáo này không chứng nhận activation, texture thật, toàn thế giới hoặc GPU.

## Base và đầu vào

- Archive BASE (`git rev-list --max-parents=0 HEAD`): `442fa8547cac413c63dca500fc384a8620d28695`; không có nhánh/history noibo trong hộp.
- FACTS tip: `e0509617455658afc03999eab206c68284b02186`. Dispatch khác pin FACTS tại KNOWLEDGE và generator street do dependency XB5b1; các contract thật đã có trước khi sửa. Chi tiết 48 tệp trong `/work/evidence/xb5b5/provenance-base.json`.
- `SHA256SUMS` được kiểm trước edits (`sha256sums.log`); `check.mjs inputs` và `requires` đã đạt (`inputs.log`, `requires-base.log`). Không tạo API upstream giả.
- SHA256 COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `fff2c39333147450f088fc79d8b01ecf1ef633555e6917c14cef0fc7435563a8`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; check.mjs `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- Authored JSON bất biến: street_kit `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`; street_rules `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`; sign_system `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`. Test parse và so export với JSON, không chỉ grep symbol.

## Tệp và hành vi

| Tệp thay đổi | Nội dung |
| --- | --- |
| `js/gfx/street/clutter.js` | `clutterPass`, bảng ownership 14 món, spill/shop/residential/family/overlay, lịch rác/lễ được xác nhận, bounds/clearance. |
| `js/gfx/street/decals.js` | `decalsPass`, footprint bám `surfaceY`, cha thực, `finishStreetDecalPlan` join sau atomic trim. |
| `js/gfx/street/decal_render.js` | `buildStreetDecals`, XB3 batch/library inject, policy/art diagnostics, budget/pool counts, lifecycle. |
| `tests/gfx_xb5b5_contract.test.mjs` | Red/green, state synthetic trực tiếp, worker_threads, source/cap/clearance/resource checks. Không fixture asset mới. |
| `docs/gfx/XB5b5_API.md`, báo cáo này | Hợp đồng tích hợp, kết quả và giới hạn. |
| `KNOWLEDGE.md` | Chỉ append một section `## XB5b5 (2026-11-08)` ở EOF. |

Không chỉnh registry, legacy, render-core, generator, material/shader/policy, asset hoặc tests/pins cũ. Không download/install/push/subagent. API cụ thể ở `docs/gfx/XB5b5_API.md`.

## Bằng chứng theo yêu cầu

1. **Pass 7 và 8:** imported callable/behavioral proof trên ABI dispatch. 14 clutter members có nguồn/owner: 11 có đường pass7; `bin_240/bin_pedal/bollard` giữ pass4, `bin_120` tránh trùng bin đã có. Duyệt đủ 52 shop types; `bikes_display` tham chiếu pass6. Test input frozen, prior seats/rows không đổi, no sibling imports/global RNG/seq assignment.
2. **Điều kiện và mặt nền:** zero placement tại closed/gated/vacant/water/door/shop-door/road/building/pano/landmark; rác `[18,21)`, lễ `[17,20)` với lunar1/15 confirmed; thiếu giờ/lịch bỏ phần theo lịch. Pole .7, food .5/.3, tea .7, cafe .4, market .6/.4 và repair .8 đối chiếu RNG nguồn. Oil một patch mỗi 4 m hàng xe thực, kể cả yaw/scale, không vượt footprint cha. Grid .12 m, slope tối đa .2, lệch plane tối đa .0005 m; bước .02 m bị loại, bias Y .002 m. Không flat sheet qua step/wall. Bounds kit đối chiếu vertex geometry thật, kể cả taper; H/W/P/S/T lane và R gap được giữ.
3. **Trim và tính quyết định:** atomic group/cap T3/T2/T2M/T1/T0, zero bucket, ID/seq lồng nhau; finalizer mới loại orphan sau trim, không refill. Chỉ `finishDressingPlan` cấp seq. Main/shuffle/1/2/4 worker_threads cùng hash toàn plan: bốn cell `3b9a15885199d9d749fd1f77335c480477b8eaa30cb966b0fcaacc7431d63731`; cell sát ranh cùng một side `2c60f1e3b2458d523c9126bd3a3d6b964ab92732f3f489849cc002fe119dddf5`.
4. **Factory:** thực sự gọi XB3 `createDecalBatch`, không tạo library khác; finite matrices, một draw/cell/pool, splits được báo và đòi allocation, overbudget reject. T1 planned có thể đến cap80 nhưng rendered0/policyDisabled; T0 zero. Unknown/unpublished art bị báo, không coi fallback token là art. Factory không dispose shared material/library; dispose/failure/stale async cân lease/geometry/warm registration. CPU-backed context restore giữ matrix/scene; GPU-only hoặc loss giữa readiness đòi material-owner barrier. Sự kiện restore lặp không tạo thêm batch.
5. **Giới hạn hình ảnh:** catalogue dispatch có 0/6 XD3 ground rows; factory thật vì vậy rendered0 và missingArt, không cấp texture certificate. Synthetic pixels chỉ kiểm API/geometry/resources. Box không đo perf hay chương trình GPU sau warm; world-budget và capture tích hợp thuộc XB5b6/8/final.

## Red/green và selector

Test được viết và commit trước implementation: `1c9c7c1`. Chỉ test mới được chép vào pristine `git archive BASE` ở `/work/base-red`; không chép implementation. Red đầu 0 pass/8 fail đúng missing exports (`base-red.tap`), và red bản cuối 0 pass/27 fail/0 skip/0 TODO (`base-red-final.log`, exit1). Tất cả failure cuối có cùng assertion thiếu pass7/8/factory, không phải lỗi môi trường. Candidate code cuối có 27 pass/0 fail/0 skip/0 TODO (`final-tap.log`, exit0); lệnh chính xác sau checkpoint code cuối ở `final-named.log`/`.exit`. `final-test-pins.json` ghim SHA code/test và xác nhận test trên red/candidate cùng bytes. Các attempt debug/đỏ lifecycle được giữ trong evidence.

Lệnh named test: `NODE_OPTIONS=--max-old-space-size=1536 timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b5_contract.test.mjs`; bản TAP thêm `--test-reporter=tap`. Các lệnh/exits/cwd chi tiết được append ở `/work/evidence/xb5b5/commands.jsonl`.

Selector lần đầu preflight `full=false`, 46 files; chạy bounded1200s: `TEST_SELECT pass=341 fail=2 files=46 ms=350877 skip=17`. Hai failure đã chạy đối chiếu trên detached BASE và candidate (`inherited-base.tap`, `inherited-candidate.tap`, `inherited-comparison.json`, equalNames=true):

- `E10 every pinned Git, host or box input declares its environment contract`.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`.

Selector cuối preflight `full=false`, 48 files (`selector-final-preflight.json`), chạy đúng `timeout 1200s node /work/attach/primer/test_select.mjs --base 442fa8547cac413c63dca500fc384a8620d28695 --run`, exit1: **`TEST_SELECT pass=373 fail=2 files=48 ms=368301 skip=17`** (`selector-final.log`). `inherited-final-comparison.json` xác nhận đúng hai tên trên; nội dung E10 vẫn 11 input contract cũ, XB2a vẫn `js/gfx/street/input.js -> js/gfx/kits/plan.js`. Không có failure mới; không chạy full-suite fallback. Các skip kế thừa không tính là gate đã đạt; test mới không skip/TODO.

## Chi phí và lifecycle đo được

Fixture pixel tự tạo chạy actual XB3: 10 planned/rendered decals, 1 draw, 20 active/submitted triangles, 0 shadow calls/triangles, 1 pool, 0 splits, 1 lease, 1 warm registration, 1272 bytes buffer/CPU backing riêng. Shared library fixture báo 28224 bytes allocated, 6400 bytes CPU backing, fits=true; đây là tổng library dùng lại, không nhân theo factory. Dispose còn zero owned buffer/lease/warm/mesh, không dispose shared material. Test split dùng 2 pools, 2 draws, 1 split; allocation vượt street budget bị từ chối.

Ngưỡng budget lấy từ module gốc; T3 street57 calls/900000 tris trong fixture, `combinedChecked:false` khi chưa inject chi phí street khác. Không dùng số đo fixture thay world-budget. Các profile có cap clutter800/600/250/120/0, decal600/450/200/80/0; T1 policy vẫn tắt ground decals. Finalizer join có thể để trống cap sau loại cha, không bù bằng reroll.

Đo thêm `buildItemGeometry` nguyên bản cho 14 clutter items và ice_box, LOD0/1 (`geometry-costs.json`, 30 rows, `geometry-costs.log` exit0): LOD0 lần lượt ice_box24, bin_24088, bin_12088, bin_pedal40, trash_bags80, plant_styro14, water_jugs128, tyre_stack192, compressor84, carton_stack24, burn_bin40, bollard32, helmet_rack136, goods_shelf14, flower_buckets2 triangles. File raw có bounds, vertices, buffer bytes và authored estimates để đối chiếu; ví dụ helmet_rack thực136 khác estimate112. Không dùng estimate thay submitted cost của renderer composition tương lai.

## Diag một browser duy nhất

Đã chạy nguyên bản `tools/diag.mjs` một lần:

```sh
CHROME_PATH=/usr/bin/chromium PW_PATH=/work/evidence/xb5b5/diag-pw.mjs NODE_OPTIONS=--max-old-space-size=1536 timeout 600s node tools/diag.mjs --software --quality lite --port 18279
```

Owned local server được đóng trong finally (`run-diag.py`). Adapter chỉ đặt launch flags, 640×360, block service workers, lưu lỗi/ảnh; không lọc assertion hay sửa diag. `diag-browser.json`: launches1, pageerrors0, consoleErrors0, request failures0; tier1, renderer SwiftShader. Traffic invariants đều zero. `diag.png` đã xem có world/HUD; `titleHidden:false`, không tuyên bố một gate vào game/activation riêng. Không mở browser thứ hai.

**Exit1:** thiếu Git blob `audit/herokit_keep_v1.json`. `diag-base-herokit-git.log`/`.exit` tái hiện lỗi cùng tên trên detached BASE có Git; `diag-base-keep.log` xác nhận blob vắng. Attempt archive không có Git (`diag-base-herokit.log`) không được dùng làm red proof. Không tạo dữ liệu audit ngoài allowlist để che failure.

## Gates và handoff

| Gate / lệnh | Exit và bằng chứng trong `/work/evidence/xb5b5/` |
| --- | --- |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs inputs` | 0, 5/5; `inputs-final.log`. |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs requires` | 0, 7/7; `requires-final.log`. |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs provides` | 0, 3/3; `provides-final.log`; test import và thực thi cả ba. |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs scope --base 442fa8547cac413c63dca500fc384a8620d28695` | 0, đúng7 files; `scope-final.log`. Không fixture/asset mới. |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs brands --base 442fa8547cac413c63dca500fc384a8620d28695` | 1, `brands-final.log`: `KNOWLEDGE.md: Unterminated string at 2397377`. Cùng lỗi trên BASE bằng scanner nguyên bản. |
| `timeout 30s node /work/evidence/xb5b5/audit.mjs` | 0, kiểm bổ sung `supplemental-audit.log`, `scope-provenance-brands.json`; không thay kết quả FAIL của gate brands toàn tệp. |
| `timeout 30s git diff --check` | 0, `diff-check-final.log`; kiểm toàn diff BASE thêm ở `diff-base-check.log`. |

`check.mjs brands` dùng `scanBrandText`/allowlist nguyên bản và guard SVG/network/emoji. Lỗi parser ở phần KNOWLEDGE kế thừa; không thêm dấu đóng/đổi lịch sử để làm scanner qua. Kiểm bổ sung scan nguyên tệp mới và riêng section EOF bằng cùng `scanBrandText`: zero hit, zero construct bị cấm. Scanner/allowlist không đổi; 1169 tệp upstream/material/street/test đã tồn tại trên BASE giữ nguyên, 47 pin FACTS ngoài KNOWLEDGE không đổi từ dispatch. Scope chứng minh KNOWLEDGE chỉ append đúng một section. Đây là bằng chứng bổ sung có giới hạn, không phải brands gate PASS.

Commit code: `1c9c7c1` (red), `98ee745` (implementation), `d6ad2e3` (clearance/lifecycle). Mọi commit có trailer tác giả theo yêu cầu. Self-review từng acceptance nằm ở `/work/evidence/xb5b5/self_review.md`; accept-check chạy sau commit báo cáo, kết quả riêng ở `accept-final.log`/`.exit`.

Host/composition cần: đưa art XD3 đã được phê duyệt vào catalogue/manifest full+lite của material-owner; nối các pass theo thứ tự và **dùng `finishStreetDecalPlan`**; inject shared library/tokens/renderer/host material/restore barrier; chạy world-budget trên mọi cell sau XB5b9 và composition XB5b6/8; phục hồi blob audit có provenance rồi chạy diag. Owner scanner cần giải quyết việc lexer JS parse Markdown KNOWLEDGE rồi chạy lại brands gate. Hai test failures kế thừa cần owner phụ trách input/static isolation xem xét, không đổi test cũ trong job này.

Deferred, chưa PASS: GPU texture restore/colour/night, no-new-programs sau warm thật, GPU T3+T1 flag-off/wire alias, golden visibility/captures tích hợp, whole-world calls/tris/VRAM, combined gfx2 với XB10b/XB2cH, thiết bị4060/890M/điện thoại iOS (OLED Care off) và owner Gate B. Merge tag hoặc snapshot báo cáo cũ không đóng những gate này.

STATUS: PARTIAL: diag thiếu audit/herokit_keep_v1.json và brands lỗi parse KNOWLEDGE kế thừa; art decal XD3/composition/GPU/Gate B chưa hoàn tất.
