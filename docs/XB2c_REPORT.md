# XB2c — runtime kit và các vòng follow-up

<!-- GBG3 evidence -->
## GBG3 — calibrated real-GPU follow-up

GBG3 remeasured all 16 OFF T3 views using 3 independent BASE boots and the final candidate. Capture audits and BASE final states pass; candidate numeric PASS=0/16, deterministic PASS=false. Night T1 signsRight=0.8754422854097954, gate>=0.8, overall night PASS. See [GBG3_REPORT.md](GBG3_REPORT.md) and its full per-metric/ROI evidence. Broader XB2c gates remain open.

GBG3FU repairs production audio session seeding while preserving QA replay and world RNG isolation. The six OFF T3 behavior fields remain strict failures; exact introducing commits cannot be bisected without missing historical objects/exports. Night T1 retains its historical PASS. See the GBG3FU section of [GBG3_REPORT.md](GBG3_REPORT.md).
<!-- /GBG3 evidence -->

## GBG2 host measurement (2026-11-10)

Three fixed-final BASE boots per tier ran on RTX4060/D3D11 with the GBG1FUFU reset formula and exactly eight completed renders per shot. T3 A/A has 13/16, 13/16 and 14/16 exact views (134, 89 and 195 different pixels). T1 has 16/16 exact views in all three pairs, but all three capture audits retain UNKNOWN possible-browser PIDs and FAIL. Reset clocks and pass settings alone do not establish deterministic final state. Candidate and BASE/candidate rows are blocked by the recipe, without retries or tolerance. Separate current T1 night: 4/4 ROI PASS, signsRight=0.875442285410, both input audits PASS. Full tables, audits and raw evidence are in [GBG2_REPORT.md](GBG2_REPORT.md), `jobs-out/GBG2/summary.json` and `aa-native-t{3,1}/`. Historical strict FAIL and the broader XB2cH gates remain open.

## GBG1 host follow-up (2026-11-10)

RTX4060/D3D11: T3 three repeated strict base/candidate matrices FAIL; night T1 signsRight=0.875442285410 (4/4 ROI PASS). Current inherited-error comparisons and full per-view evidence are in [GBG1_REPORT.md](GBG1_REPORT.md), jobs-out/GBG1/summary.json and identity-t3-r{1,2,3}.json. Historical box failure counts are not relabelled as current results. Broader residency/coverage, cache, context restore and full-art gates listed by XB2cH remain outside this host leftovers measurement.

Historical box measurements below remain unchanged.

XB2cH (2026-11-08) đã nối lại hook sau `?gfx2=kits` trên snapshot noibo `8bf4d27`. Binding XB2-in đã có và kiểm đủ 79/79 SHA/byte; bốn hook test không còn TODO. Start chờ kit ready sau core warm; night dùng state từng bay và gain D3-K. Specifier import đã tĩnh để selector theo được. OFF T1 đạt strict; T3 còn1pixel lệch. ON T1/T3 Start/horizon và0link sau Start đạt trong C2; night T3 đạt4ROI, T1 signsRight0,799673<0,8. Selector cuối1865pass/17fail/38skip/1TODO nền,278file; hook/package42/42 không TODO. Báo cáo hiện hành, identity, residency, kết quả test và cổng review ở [XB2cH_REPORT.md](XB2cH_REPORT.md). Phần bên dưới giữ nguyên số liệu/lịch sử XB2cFF; các câu “binding thiếu” và “hook hoàn nguyên” mô tả lượt cũ.

## Lịch sử XB2cFF

Ngày chạy: 2026-11-08. Base là root `9d540d537cc6dcb5d23051d705e3095c5c3ddbd6`; commit áp hai patch ban đầu là `647a96a`. Các commit tiếp theo gồm tái sinh danh mục thẻ `c1bc41e`, đóng gói attribute và kiểm link, sửa warm/barrier/cache/sign/context, rồi cổng residency LOD ở `56095e0` và `c73fbc9`. Không push, không đổi `ASSETS_SHA`, không thêm asset hay dependency.

Tôi đã đọc primer `/work/attach/primer/PROJECT_PRIMER.md`, hai reject, `orig_XB2c.md` và `orig_XB2cF.md`. Attachment binding `/work/attach/XB2-in/` không tồn tại trong lượt này; vì vậy không thể kiểm `MANIFEST.json`, D3-K §7/§8 và XD2 hash theo yêu cầu gốc. Đây là lý do NO-GO độc lập.

## Thay đổi

- `runtime.js` đóng gói feed emit/card/LOD2 vào `kitIdentity` và `kitCard`, bỏ attribute theo từng layout trước và sau khi XB3 chuẩn bị geometry. Warm dùng layout Mesh/BatchedMesh thực tế và kiểm `LINK_STATUS`, số location thật cùng diagnostics trước khi công bố cell.
- Citygen giữ geometry legacy và metadata building index. `kitsSkip` chỉ trả true sau khi kit material đã runnable; link lỗi hoặc context restore lỗi ghi fallback và giữ mặt tiền cũ.
- Player, assets, horizon và npc4 warm độc lập bằng try/catch và timeout; lỗi 404 tùy chọn không ngăn warm kit, `ready` và drain.
- Shop state dùng giờ hiện tại, jitter seed và pre-opening branch. Sign dùng footprint edge khớp normal và phục hồi pose legacy khi fallback.
- LOD shell không được thay mặt tiền gần khi detail được yêu cầu chưa resident. Một detail đã resident có thể tiếp tục hiển thị trong lúc LOD thô hơn đang tải; đây là fix cuối trong `c73fbc9`.

Hook candidate đã được kiểm với delta `js/citygen.js +9/-0`, `js/world.js +5/-0`, `js/main.js +1/-0` và lưu tại `/work/evidence/xb2cff/hooks-applied-before-identity-revert.patch`. Theo stop rule của orig_XB2c, vì flag-OFF identity đầy đủ chưa chứng minh, ba hook đã được hoàn nguyên trong cây cuối; diff hook so với `noibo` hiện là 0/0. Runtime kit và test vẫn nằm trong candidate để lượt sau tiếp tục.

## Test và hồi quy

Lệnh cuối cho package:

```text
timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_*.test.mjs
```

Candidate cuối trước khi hoàn nguyên hook (`b9c46fa`): **37 pass, 0 fail, 0 skip, 0 TODO**, `/work/evidence/xb2cff/tests-final-context.txt`. Cây cuối sau stop rule đã chạy lại: **33 pass, 4 fail, 0 skip, 0 TODO** (`tests-final-hook-reverted.txt`). Bốn lỗi là citygen suppression, integration Provides, guarded hooks và Start wrapper do hook đã hoàn nguyên; không gọi đây là cây bàn giao xanh. Ma trận attribute dùng builder thật của mọi family, profile T3/T2/T2M/T1/T0, LOD và instancing. Chạy cùng test trên runtime bước 0 cho 8 test chọn đều fail (`must-red-complete.txt`); riêng cổng shell detail có bản đỏ trên bước 0 `detail-gate-red-step0.txt`; `detail-gate-red-final.txt` là runtime 56095e0, kiểm riêng fix c73fbc9, và `detail-gate-green-final.txt` là bản xanh.

Các regression test mới có bằng chứng cho: tổng attribute ≤16, legacy fallback khi link fail, warm tùy chọn lỗi, LOD shop state/cache, sign placement, context restore và detail gate. Fixture test được export private chỉ qua loader `?ff-test`; production API không thêm debug export.

Selector đã chạy đúng lệnh yêu cầu với base root: `TEST_SELECT pass=1732 fail=58 files=267 ms=2572957`, 42 skip. Đây không phải all-green result; các lỗi gồm dependency/asset, X0a/XB2a isolation, V2, release và server. So sánh riêng `i1c_qa`: base 6/6, candidate 5/6. Candidate có regression graph mới: 7 computed `new URL(...)` trong `js/gfx/kits/{batch,cards,lod0,lod1,lod2,dialects}.js` bị off-graph coi là unknown; bằng chứng `import-graph-current.json`. Không sửa test upstream để che lỗi.

## Box evidence

Smoke `/opt/box/game-shot.mjs` vào được game ở T1: 0 page error, 0 console error, 0 JS error, 0 same-origin GLB request failure (`game-shot/xb2cff-first/summary.json`). Water BFS đạt 5/5 (`waterbfs.txt`). `tools/diag.mjs` không chạy được vì static server không còn ở `127.0.0.1:8177`; log là `ERR_CONNECTION_REFUSED`, nên không nhận diag.

### Attribute và program link

Probe T1 `t1-ab0.json` trên nguồn `ab0d57a` chạy `?gfx2=kits&qaProfile=T1`, forced `MAX_VERTEX_ATTRIBS=16`, viewport 384×216, lite assets:

| Mục | Kết quả |
| --- | ---: |
| Link được kiểm | 194 |
| Link fail / over-budget | 0 / 0 |
| Max active locations | 15 |
| Page/console errors | 0 / 0 |
| Start `ready` | true |
| `programsAfterStart` | `[]` |
| `kitCost` khớp | 3/3 view |
| T1 share quan sát | dưới share ở 3 view |

T3 `t3-c73.json` trên `c73fbc9` có 244 link, 0 link fail, max 15, nhưng Start `ready=false`, warm horizon timeout và 2 depth program sau Start; không dùng nó để tuyên bố T3 đạt.

### Residency, night và robustness

T1 ở `ab0d57a` có `cells={lod0:1,lod1:0,lod2:3}`, 455 building LOD0 và 1,250 LOD2; `ready=true`, fallback 0. Vì LOD1 chưa resident, probe swap trả blocker `no resident LOD0/LOD1 pair`, nên chưa chứng minh fade/no-hole/DeltaE.

Lượt T1 trước ở `56095e0` (`t1-detail-final.json`) chỉ có 1/1 ground bay LOD0 đang resident lit. Sáu ROI lúc 19:30 của lượt đó có ratio `1.054, 1.113, 2.708, 3.062, 1.022, 1.023` theo linear Rec.709. Đây không phải số đo trên source `ab0d57a` hay chứng nhận GPU; ảnh mới `t1-ab0-shots/` còn cần đo lại với OFF và kiểm camera tương ứng. Night coverage toàn cảnh và requirement ≥0.8× chưa được chốt trên source cuối.

T1 ở `ab0d57a` đo `sliceMsP95=38.7ms`, `tickMsP95=97.6ms` tại view C2_night, cache `0 hit / 7 miss` và IndexedDB timeout. Unit cache/LRU/reopen pass nhưng browser second-boot ≥90% chưa đạt. T1 `ab0d57a` sign probe đo 47 sign, 0 vượt 0.15m và 1,000 unmatched; do đó sign gate tổng thể còn mở. Upload probe ghi 18 lỗi WebGL cũ (`texStorage2D` 1281 ×6, `texSubImage2D` 1281 ×6, `generateMipmap` 1282 ×6); không có page/Shader Error/link failure, nhưng các lỗi upload chưa được giải thích.

Context-loss lifecycle unit pass; browser restore ≤2s chưa chạy lại thành công sau link validation. IndexedDB failure có unit test; lượt browser inject-throws chưa được chứng minh trên source cuối, nhưng cache reuse thật vẫn fail do timeout.

## Flag OFF và identity

Candidate flag OFF có unit import-inert và citygen data/grid/collision fixture. Vì chưa hoàn tất identity, ba hook đã được hoàn nguyên ở cây cuối theo stop rule; ba tệp có nội dung trùng root/noibo. Tuy nhiên bộ identity bắt buộc 24 standard + 8 golden ở T1 và T3 chưa hoàn tất trong lượt này: evidence cũ chỉ có 21/24 view ở base T1, không có cặp base-vs-base và candidate đầy đủ. Vì vậy không tuyên bố pixel/structural/shader/RB identity đạt.

## Cổng còn mở

Các cổng có thể kiểm trong box nhưng chưa đạt hoặc chưa đủ bằng chứng: full flag-OFF identity; first-frame coverage ≥97% và full residency; mọi profile T3/T2M/T1/T0 với share/cost; 60-second drive với 0 program mới; LOD swap monotonic/no-hole/DeltaE; cache hit ≥90%; browser context restore ≤2s; complete sign offset list; và giải thích upload errors.

Các kiểm tra chỉ review GPU thật còn lại: ANGLE/D3D11 hoặc GPU tương đương với giới hạn 16 attribute; GPU frame time/VRAM; phone CPU/memory soak và shader appearance trên hardware đó. Chromium box dùng SwiftShader nên không thể chứng minh chúng. Full-art/horizon visual review là cổng nội dung còn thiếu full assets, không phải cổng chỉ GPU.

Inventory ở `runtime-files.json`: `plan_core_data.js` 1,101,193 B và `cards_data.js` 49,327 B; hook patch ở `hooks-applied-before-identity-revert.patch`, stat cuối ở `diff-stat-final.txt`. Evidence ở `/work/evidence/xb2cff/` khoảng 13 MB, dưới trần 300 MB. Không có file asset, node_modules, symlink, key hoặc thay đổi `ASSETS_SHA` trong patch.

Historical status (superseded by GBG1): STATUS: NO-GO: XB2cH strict OFF T3 lệch1pixel; night T1 signsRight=0,799673<0,8; selector17lỗi nền

Historical status (superseded by GBG3): STATUS: NO-GO: GBG2 BASE A/A strict T3 pixels and capture audits fail; candidate identity remains unmeasured; night T1 PASS; broader XB2c gates remain open; see docs/GBG2_REPORT.md

STATUS: NO-GO: GBG3FU audio RNG repaired; OFF T3 behavior/numeric gates and exact historical culprit ranges remain open; broader XB2c gates remain open; see docs/GBG3_REPORT.md
