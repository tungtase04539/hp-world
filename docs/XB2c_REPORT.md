# XB2c — runtime kit, bàn giao PARTIAL (2026-11-07)

Runtime, module worker, cache và probe đã được lưu thành commit, nhưng **chưa nối vào game ở bản giao cuối**. Hai hook thử nghiệm đã được gỡ trong `030df93` theo stop rule: ảnh OFF còn pixel không được đối chứng base-base giải thích. Vì vậy `?gfx2=kits` trên bản giao cuối vẫn dùng fabric cũ; không nhận hoàn thành XB2c hay toàn bộ Provides.

Blocker chính khi thử tích hợp là Start: factory X0d khởi động async nhưng `warmAll` nhận material đồng bộ, nên Start đến trước khi kit cells sẵn sàng. Không sửa file ngoài quyền. Hook bắt buộc cho owner `js/main.js:1710`, ngay sau `await _gfx.warm(renderer, camera, scenePass?.sceneRT);`, trước `return result;`:

```js
await (await import('./gfx/kits/runtime.js')).kitsReady();
```

Dòng này là điều kiện cần; chưa đủ để nhận warm variants, readiness, fail handling hay first-frame coverage. XB9 cũng bàn giao barrier `world.lmProc.gfxReady`; orchestrator phải thống nhất cả hai và thứ tự đăng ký chunk trước lần warm đầu của thư viện chung. Không bật mặc định hoặc publish.

## Base, đầu vào và stop rules

Base archive là root `7cd2dd0a8722e354cde632e148a7a734d7e8eda3`, local tag `noibo`; không có lịch sử noibo upstream trong hộp. Candidate code trước commit tài liệu: `756270682060c54ef2cbec2709a8df68c3144e82`. Các phép đo gắn với từng attempt trong evidence; không giả định mọi ảnh được chụp trên commit cuối. Không deploy, push, sửa ASSETS_SHA hay tạo commit assets-storage.

`inputs_sha256.json`: **79/79 SHA256 đúng** theo MANIFEST attachment. Recheck script `preflight.mjs` đọc base worktree: **36/36 REQUIRES đúng**; `mainInit=true`. Không in generated modules/big JSON. D3-K §7/8 và XD2 LOD/night là đầu vào đọc-only.

Các game-probe attempts (không tính diag không vào được trang):

| Attempt | Phase | Views | Page errors | Console errors | Profile | Result |
| --- | --- | --- | --- | --- | --- | --- |
| base_t1 | done | 24 | 0 | 0 | OFF | complete |
| base_t3 | done | 24 | 0 | 0 | OFF | complete |
| smoke | done | 1 | 0 | 0 | T3 | complete |
| final_t1 | done | 24 | 0 | 0 | OFF | complete |
| final_t3 | done | 24 | 0 | 0 | OFF | complete |
| noise_t3 | view pano_007_h090 | 2 | 0 | 0 | OFF | interrupted |
| on_t3 | view smoke_center | 0 | 0 | 0 | T3 | interrupted |
| noise_t1 | done | 24 | 0 | 0 | OFF | complete |
| final_t1_corrected | done | 24 | 0 | 0 | OFF | complete |

Tổng 9 game boot attempts, gồm các lượt ngắt. Tại lúc kiểm lại có một khoảng suite tự mở Chromium trong lúc capture correctedT1 đang chạy; điều này vi phạm yêu cầu chỉ một Chromium toàn hộp. Không lấy run đó làm timing/acceptance; ảnh vẫn được giữ nguyên và identity vẫn trượt.

| Gói | Trạng thái base và phạm vi sử dụng |
| --- | --- |
| XB2a | STATUS: PARTIAL: đã có commit 1–6 và bàn giao; còn geometry prose/cap literal/night prose ở mục 3, authored material/visual acceptance ở mục 4, rồi cập nhật cost/probe/report tương ứng. |
| XB2b | STATUS: PARTIAL: commit 1–7 lưu công cụ/runtime độc lập và bằng chứng; chưa đạt nghiệm thu; còn theo thứ tự commit 2: authored coverage + memory; 3: family geometry/cost; 4: program budget/point shadows; 5: full-art bake + precision; 6: ΔE≤3 và night positional parity; host OCR/full publish/repin. |
| XB9 | STATUS: PARTIAL: commits 1–4 verified mapping/conversion/shared library/worker v2; commit 5 decal deferred; commit 6 audit/boots done but absolute flag-off parity and Start barrier remain open; commit 7 report/docs/KNOWLEDGE done; full-stack T3 mask budget and DESIGN material breadth require owner follow-up |

Các PARTIAL upstream vẫn có assembler, batches, plan, LOD1/2 builders, catalogue và facade program; phần art/prose/cost/night chưa đạt được giữ là giới hạn, không coi là đã khép. X0d cung cấp `parseGfx2(...).has('kits')`, `registerWarm/listWarm/warmAll`, `gfx.warmup.snapshot()/since()`, `gfx.profile.id`, không có session accessor được tài liệu hóa. Dùng profile sau install; không suy chất lượng từ touch. Mọi ON boot dùng `qaProfile=T3` cùng qaTier3 vì SwiftShader mặc định T0.

XB9 cung cấp `sharedMaterialLibrary`: một Promise/library cho session, kiểm profile, nhận renderer/catalog/residency/wetUniform/registerWarm. Kit chỉ dùng thư viện đó, không gọi `createMaterialLibrary` lần hai. Chuỗi đăng ký chunk trên `gfx2=1` cùng XB9 chưa được kiểm chứng; không nhận đã giải quyết race warm.

Freshness `freshness.json`: **fresh**, không chạy generator và không sửa hai generated modules.

| Nguồn | Expected = actual SHA256 |
| --- | --- |
| rb | `e2f6918395525ed2c7991b5daac45eada1d063b7f33b0c3935e4b1734d838d8b` |
| kits | `9513d562faa2d175ce5baf52329821f206adc593ab953cc372ea695f277871b5` |
| rules | `a21c39b0675bb80c168f156ce35c06d817322aaff21bf0f49f853b3204858a29` |
| cards | `a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243` |
| cardMaterials | `04d948cc013991556c54f96394a07c1e074a00982d2ee08d7e3c09027400e607` |

## Commit và kiểm thử đỏ

Thứ tự đã lưu: test đỏ `e55d042`; runtime/constants `79fd7bc`; worker/cache `44101f7`; citygen hook `003f7e4`; world hook `3b5d0a9`; worker handshake/dither/data proof `72b2417`; probe `52525cc`; rollback hooks `030df93`; staged follow-up `7562706`; tài liệu ở commit cuối. Không squash/amend/rewrite. Các commit đều có footer đã yêu cầu. Không có commit0 vì nguồn còn tươi.

Lệnh test:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb2c_*.test.mjs
```

Base red output `tests_xb2c_base.txt` (trích nguyên dòng):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/kits/cache.js' imported from /work/repo/tests/gfx_xb2c_cache.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_xb2c_cache.test.mjs (121.730953ms)
✖ XB2c provides every public file and export (1.508262ms)
✖ XB2c new modules have no forbidden browser/runtime imports at module scope (0.328394ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/kits/runtime.js' imported from /work/repo/tests/gfx_xb2c_runtime.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_xb2c_runtime.test.mjs (113.666267ms)
✖ worker accepts the documented message and returns transferable chunk arrays (130.659726ms)
ℹ tests 5
ℹ suites 0
ℹ pass 0
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 715.02586
✖ failing tests:
```

| Run | Tests | Pass | Fail | Skip | TODO | Seconds |
| --- | --- | --- | --- | --- | --- | --- |
| Base new tests | 5 | 0 | 5 | 0 | 0 | 0.715 |
| Pre-rollback targeted | 16 | 16 | 0 | 0 | 0 | 5.134 |
| Final staged targeted | 17 | 14 | 0 | 1 | 2 | 3.323 |
| Base whole suite | 2586 | 2509 | 30 | 47 | 0 | 602.910 |
| Earlier whole candidate | 2739 | 2613 | 16 | 109 | 1 | 1187.437 |
| Final staged whole suite | 2741 | 2612 | 16 | 110 | 3 | 918.299 |

Targeted cuối chạy dưới 120s nhưng **không phải nghiệm thu đầy đủ**: hai TODO giữ assertions Provides/hook shape bị thiếu; một citygen integration test skip vì hook đã gỡ. Trước rollback 16/16 chạy qua, trong đó builder fabric thật trên 128 RB chọn bước seed cố định: giảm geometry, dữ liệu typed arrays/grid/frontEdges/nongeometry stats và 10.000 collision samples giữ nguyên. Không dùng một mock builder để suy đồng nhất thế giới. Loader chỉ thay gate `kitsSkip`; ảnh/fixture không vượt giới hạn.

Các tests còn lại chứng minh import inert, truth table chính xác (KITS tắt), fetch/SHA lỗi OFF và skip-nothing, OFF sticky, ON không đổi OFF, phase1-dead không được chọn, fade index0 keep, timeline hysteresis/fade không lỗ theo mô hình, cache signature và private-mode/round-trip, schema thật qua node worker_thread cùng transferables. Unit không thay bằng chứng first-frame/pixel/context/golden.

## Runtime được giữ và giới hạn

`runtime.js` chỉ import flags/constants ở module scope. `prepareKits` là nơi quyết định ON/OFF một lần, import heavy modules và fetch JSON qua `new URL('../../../content/…',import.meta.url)`, kiểm nguồn RB, plan/card/index/rules/kit/variant/paints/shopfront. Dữ liệu được gửi một lần trong init worker. `kitsSkip` chỉ ghi live indices thực sự trả true; activation dùng set đó. Lỗi sau ON được ghi lỗi, giữ ON; không trở lại fabric sau khi đã bỏ geometry.

Profile-dependent resources lazy ở warm factory, lấy `window.__hp.gfx.profile.id`; dự phòng `provisionalProfileFromTier(TIER)` có log và là defect. Cả hai attempt T3 có `kitsState.profile=T3=__hp.gfx.profile.id`; không suy parity cho T2M/T1/T0 chưa boot.

Shared fade chunk đăng ký các slot `vertex_pars/vertex_end/frag_pars/light_end` trước `library.warm`. `KIT_DITHER_GLSL` có reserved index0 keep; không geometry nào không có kitBld được phép fade, và BatchedMesh của gói khác không mang kitBld>=4. Số program keys library smoke trước/sau chunk **7/7**; đây là số logical keys, không là chứng minh pixel non-kit hoặc số GL variants đủ. Landmark-like pixel probe sau ShaderMaterial **NOT RUN**.

Worker nhận `{op:'lod0'|'lod1'|'lod2',cell,profile,buildings,hour,states}`, handshake ready rồi init data; trả packet entries/groups/chunks typed arrays bằng transfer. Import trực tiếp chỉ pure modules kit và branch node worker_threads để test; không import renderer/library vào worker. Worker startup/request lỗi dùng cùng generator qua `createIdleScheduler`. Main acquire lease theo cell, map gfxMat→gfxLayer qua batch helper, prepare, batch/add/flush, publish sau các yield.

Streaming dùng cell300m, radii từ budget, preload1cell, hysteresis±8%, T0 LOD1 đến180m. Một R8 fade texture width2048, đủ count+1 (base44.056 records; texel0 giữ nguyên); encoded `4*(index+1)+level`. Tick cập nhật texel đổi qua update ranges, tăng/giảm1level/500ms, sau fade đổi setVisible. **Mô hình synthetic đạt; uploaded visibility/fade mask trong game chưa được kiểm.**

Cache riêng `hp3d-kitcache` v1: signature plan+kits+materials+cards+code+profile; key thêm LOD/cell và LOD0 closure-state payload (mạnh hơn một hour bucket khi trạng thái giữ nguyên). Byte caps96/72/32/16/8MiB. Errors/timeouts degrade no-cache; tests mới chỉ kiểm synchronous private-mode và basic round-trip. Get cập nhật LRU in-memory, chưa persist touch qua phiên; blocked/quota/timeout/eviction/browser reuse còn mở.

Shop đọc giờ readonly `__hp.dayNight.hours`, seed jitter±0,5h,8% partial shutters12:00–13:30; nhánh trước giờ mở của D3-K §7 chưa xử lý. Poll theo nửa giờ có thể trễ ranh giới jitter và chỉ quét interest cells; không nhận exact shop timing hay LOD1/2 shop-open mask. Context-loss/rebuild **chưa có trong code giữ lại**; thử republish không được xác minh đã bỏ. Không có far-cell eviction. Từng building build/chunk upload có thể vượt8ms dù scheduler budget6ms; chưa bảo đảm cứng8ms. Một drain fault có thể để kitsReady pending, phải sửa trước khi owner thêm barrier. Cần batch readiness theo initial view thay vì chờ toàn bộ hàng đợi và chuẩn bị mọi material/shadow variant trước Start.

## Hook hunks đã thử rồi gỡ

Các số dòng bên dưới là commit thử `3b5d0a9`, không có trên candidate cuối. World: import/gate85–86, prepare18138, tick22586, attach22810. Citygen: import/gate49–50, buffer-v887, buffer-t899, per-building1620, reset2206. Neo theo NAME, giữ các dòng XB13 nguyên byte; tick sau dietTick trước500ms throttle; attach cuối freeze sau matrix freeze/lift/prune. Guard GBuf ngăn vertex/index emission thay vì continue vì dữ liệu/thống kê được tính xen với hình học. Hook đã vượt headless data proof nhưng chưa vượt identity/Start.

Numstat lúc thử:

```text
6	0	js/citygen.js
5	0	js/world.js
```

Hunks giữ nguyên nội dung thêm và context (`hooks_attempted.patch` giữ nguyên byte; trong code block chỉ ba blank context lines bỏ một space để qua whitespace check):

```diff
diff --git a/js/citygen.js b/js/citygen.js
index 7f20a2f..5b14697 100644
--- a/js/citygen.js
+++ b/js/citygen.js
@@ -46,6 +46,8 @@ import { ROADS_DT } from './mapdata.js';
 import { ROAD_HW, roadHW, sidewalkW, SIDEWALK_TOP } from './xsection.js';   // W3-A: lòng/vỉa RIÊNG từng phố (roadGrid)
 import { PANO_CAM } from './panoclear.js';
 import { heroAt, heroTall, heroProg, heroWall, heroAccent, heroFlags, heroFocus, buildHero, HP, HF, linRGB, liftHex, hexLum } from './herokit.js';   // W5-A HERO-KIT
+import { kitsOn, kitsSkip } from './gfx/kits/runtime.js';
+const _KITS = kitsOn();

 // E3bFFUFU: tọa độ mét, ghim với tâm diện tích RB trong tests/e3b_polish.test.mjs.
 // Không dùng RB index: thứ tự footprint có thể đổi khi sinh lại dữ liệu.
@@ -882,6 +884,7 @@ class GBuf {
     this.P = g(this.P, 3); this.Nn = g(this.Nn, 3); this.U = g(this.U, 2); this.Cc = g(this.Cc, 3); this.F = g(this.F, 4); this.FP = g(this.FP, 4); this.cap = c;
   }
   v(x, y, z, nx, ny, nz, u, w, col, f0, f1, f2, f3) {
+    if (this.skip) return 0;
     if (this.n >= this.cap) this.growV();
     const i = this.n, i3 = i * 3, i2 = i * 2, i4 = i * 4;
     this.P[i3] = x; this.P[i3 + 1] = y; this.P[i3 + 2] = z;
@@ -893,6 +896,7 @@ class GBuf {
     return this.n++;
   }
   t(a, b, c) {
+    if (this.skip) return;
     if (this.ni + 3 > this.icap) { const B = new Uint32Array(this.icap * 2); B.set(this.I); this.I = B; this.icap *= 2; }
     this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c;
   }
@@ -1613,6 +1617,7 @@ export function buildRealFabric(scene, ctx) {
     // chi tiết gần chỉ cho nhà trong vùng chơi (+50 m): ngoài đó người chơi không bao giờ tới gần (ngân sách tam giác)
     const M = tileOf(CX[b], CZ[b]), DT = CX[b] * CX[b] + CZ[b] * CZ[b] < DET_RMAX * DET_RMAX ? detOf(CX[b], CZ[b]) : null;
     const NT = DT ? nearOf(CX[b], CZ[b]) : null;   // W5-B
+    const _KIT_BUILD = _KITS && kitsSkip(b); M.skip = _KIT_BUILD; if (DT) DT.skip = _KIT_BUILD; if (NT) NT.skip = _KIT_BUILD;
     // khung OBB theo cạnh dài nhất
     let best = 0, ux = 1, uz = 0;
     for (let i = 0; i < n; i++) { const j = (i + 1) % n, L = Math.hypot(X[j] - X[i], Z[j] - Z[i]); if (L > best) { best = L; ux = (X[j] - X[i]) / L; uz = (Z[j] - Z[i]) / L; } }
@@ -2198,6 +2203,7 @@ export function buildRealFabric(scene, ctx) {
       for (const t of [0.22, 0.78]) steelPost(M, lx + (rx2 - lx) * t - fnx * 0.06, lz + (rz2 - lz) * t - fnz * 0.06, yRf, yb, 0.09, fnx, fnz, s8);
       st.tris += 12; st.bill = (st.bill || 0) + 1;
     }
+    M.skip = false; if (DT) DT.skip = false; if (NT) NT.skip = false;
     st.built++;
   }
   return { tiles, dtiles, ntiles };
diff --git a/js/world.js b/js/world.js
index 5d5a6d2..68f3f8b 100644
--- a/js/world.js
+++ b/js/world.js
@@ -82,6 +82,8 @@ import { CB_WALLS, cbFitFence, cbWallPieces } from './anchorwalls.js';   // E3b:
 import { dietOn, applyDiet, dietTick } from './gfx/diet/index.js';
 import { clearedZone, hdAcross, HD_A, HD_U, HD_N, HD_L, hdScatterBox } from './hdzone.js';
 import * as RB_PARCEL_DATA from './buildings_real.js';   // thiếu RB_PARCELS ở bản cũ ⇒ không có khe
+import { kitsOn, prepareKits, kitsAttach, kitsTick } from './gfx/kits/runtime.js';
+const _KITS = kitsOn();

 // Thế giới dựng từ dữ liệu OpenStreetMap thật của Hải Phòng (tỉ lệ 1:10,
 // trung tâm phóng đại 2.2x). Mọi con phố trung tâm là phố thật.
@@ -18133,6 +18135,7 @@ const s4Tower = (x, z, ry, W, D, FL, wallHex, name, signTxt, signBg) => {
         if (hit) { D0.dead[b] = 1; nK++; }
       }
       world.synthNearCellKilled = nK; world.synthNearCellStats = { over: nOver, front: nFront, core: nCore, ms: Math.round((performance.now() - _tK) * 10) / 10 }; }
+    if (_KITS) await prepareKits({ scene, D: fabricData(), BUILD_RADIUS, groundHeightNoDeck, LAND_H });
     _fab = buildRealFabric(scene, { groundHeightNoDeck, landH: LAND_H, reject: fabricReject, maxR: BUILD_RADIUS, facadeMats });
     _fabCollide = _fab.collide;
     world.fabric = _fab;
@@ -22580,6 +22583,7 @@ const s4Tower = (x, z, ry, W, D, FL, wallHex, name, signTxt, signBg) => {
     signalViewer.x = px; signalViewer.z = pz;
     const now = performance.now();
     if (_diet) dietTick(px, pz, now);
+    if (_KITS) kitsTick(px, pz, now);
     if (now - _farHideAt < 500) return;
     _farHideAt = now;
     const L = world.farHideList, R2 = FAR_HIDE * FAR_HIDE;
@@ -22803,6 +22807,7 @@ const s4Tower = (x, z, ry, W, D, FL, wallHex, name, signTxt, signBg) => {
     // (d) từ đây renderer không duyệt cây ma trận nữa — xem world.updateDynMatrices
     scene.matrixWorldAutoUpdate = false;
     world.refreshDynRoots();
+    if (_KITS) kitsAttach(scene, { shadowOn });
   };

   return world;
```

Sau rollback `git diff --numstat noibo -- js/world.js js/citygen.js` **không có dòng** (0add/0delete). SHA256 đọc file cuối và blob root:

| File | Byte-identical | SHA256 |
| --- | --- | --- |
| js/citygen.js | true | `fb4e6730bb04be3cba3e9c2b15e49a34245b0ba481157b133ccb8402aeb77b5d` |
| js/world.js | true | `6a4ef2d45ccd76830896ba6b95896ba9e0de005593955e47cc33ef9b720e87fa` |

## Flag-OFF identity

Mỗi boot một browser, 640×360, assets-lite fallback như shooter. Probe dùng seeded LCG/virtual performance+Date của X0c, perfstatic1, timefreeze, traffic off, golden dynamics hidden và player hidden, không spawn xe. Ảnh vẫn chưa hoàn toàn deterministic. So bằng decoder read-only `tools/qa/gfx/png.mjs`, so từng RGBA byte (`compare_off.mjs`, `noise_compare.mjs`, `summarize.mjs`), không dùng CLI x0d_compare hoặc nới ΔE. RGBA identical kéo theo ΔE0; ảnh khác không được gọi là đạt.

| Tier | Std views | Pixel-identical original pair | RB/grid/collision/frontEdges | Noise run |
| --- | --- | --- | --- | --- |
| T1 | 24 | 18/24 | equal | complete |
| T3 | 24 | 13/24 | equal | incomplete |

Mọi view khác của original pair; noise chỉ cho phép đúng pixel index đã khác ở base-base:

| Tier/view | Changed pixels | Base-base pixels | Unexcused pixels | Noise measured |
| --- | --- | --- | --- | --- |
| T1/pano_007_h090 | 2 | 0 | 2 | true |
| T1/pano_021_h270 | 2 | 4 | 2 | true |
| T1/pano_102_h090 | 17 | 19 | 5 | true |
| T1/pano_150_h090 | 1331 | 1331 | 0 | true |
| T1/pano_071_h180 | 1587 | 1587 | 0 | true |
| T1/game_1 | 468 | 244 | 224 | true |
| T3/pano_007_h090 | 3 | 0 | 3 | false |
| T3/pano_014_h180 | 9 | 0 | 9 | false |
| T3/pano_021_h270 | 13 | 0 | 13 | false |
| T3/pano_089_h270 | 39 | 0 | 39 | false |
| T3/pano_102_h090 | 4 | 0 | 4 | false |
| T3/pano_141_h000 | 4061 | 0 | 4061 | false |
| T3/pano_150_h090 | 14105 | 0 | 14105 | false |
| T3/cam_high_center | 1 | 0 | 1 | false |
| T3/cam_high_lake | 102 | 0 | 102 | false |
| T3/cam_street_low | 1 | 0 | 1 | false |
| T3/game_1 | 196434 | 0 | 196434 | false |

Corrected T1 capture (sửa freeze-anchor trong probe; boot bắt đầu trước rollback) vẫn **18/24 identical**. Chi tiết view có thay đổi hoặc noise:

| View | Changed pixels | Noise pixels | Unexcused |
| --- | --- | --- | --- |
| pano_021_h270 | 0 | 4 | 0 |
| pano_089_h270 | 4 | 0 | 4 |
| pano_102_h090 | 9 | 19 | 5 |
| pano_150_h090 | 5308 | 1331 | 3977 |
| pano_190_h180 | 0 | 352 | 0 |
| pano_457_h270 | 409 | 9 | 400 |
| pano_071_h180 | 0 | 1587 | 0 |
| cam_high_lake | 179197 | 179197 | 0 |
| game_1 | 244 | 244 | 0 |

Freeze structural hash T1 base/noise/corrected **c7689e35/c7689e35**, **916 objects**; loại uuid, dyn subtrees và NPC/traffic, bao tên/type/material/attribute bytes/matrices. Hash là FNV32 diagnostic, không SHA bằng chứng mật mã. Original final_t1/final_t3 freeze hashes không hợp lệ vì probe chèn ở refreshDynRoots đầu tiên (per-frame), đã sửa last anchor; không dùng chúng để nhận lỗi scene. T3 chưa có complete corrected structural proof. RB arrays/grid/10.000 collision points/frontEdges bằng ở cả original pair; corrected T1 equal=true.

Fabric onBeforeCompile source SHA bằng mọi OFF run: `86e2be52ac4ad0f3dfdbfe4febf6547fbd9add5f9a5dd5e3c9b5fc096ed597ae`. Compiled T1 fragment SHA noise/corrected bằng: `6b17ff5e0ddd4349e1251bfa8faa61e1d7984a97220f327e30632e2d3d9aac6c`; T3 partial-noise compiled source bằng original final: `c2c81af9c54359449f9d68efbff00f9a971fdcf7617e99d21705a429586e3036`. Base đầu chỉ ghi hook source dưới field fabricShaderSha cũ; không nhầm field đó với GL shader source. Final file hooks byte-equal root là source-level rollback; chưa có full post-rollback T1/T3 screenshot acceptance. **OFF pixel gate chưa đạt**, không quy mọi khác biệt cho noise.

## Flag-ON, budget và golden

| Profile | LOD0/LOD1 radius m | Calls share/total ceiling | Tris share/total ceiling | Programs over base | GPU MiB |
| --- | --- | --- | --- | --- | --- |
| T3 | 90/450 | 227.5 | 2100000 | 12 | 1536 |
| T2 | 70/400 | 175 | 1400000 | 12 | 1024 |
| T2M | 40/300 | 91 | 630000 | 8 | 450 |
| T1 | 25/250 | 63 | 350000 | 6 | 300 |
| T0 | none/180 | 120 | 400000 | 4 | 200 |

Các trần trên đọc budget.js, T0 chỉ report total (không share). Chưa đo đủ same-camera counts bằng kitCost hoặc per-view overshoot; không chỉnh budget/radius để làm xanh. Offline kit_cost đã bao mọi view theo công cụ upstream nhưng không thay phép so submitted batches thực tế, đặc biệt cells300m và hidden indices.

| Profile | First-frame coverage | Main+shadow worst/median vs share | Programs after Start / drive | Memory kit/card/shared | slice/tick p95 | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | FAIL: Start cells0; mask% NOT MEASURED | NOT MEASURED (one partial smoke view) | 231→236 (+5); 60s drive NOT RUN | 36.195/0.313/0.133 MiB, incomplete | smoke virtual clock invalid; diagnostic4.6ms/0 invalid tick | FAIL/INCOMPLETE |
| T2M | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | OPEN |
| T1 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | OPEN |
| T0 | NOT RUN | report total only, NOT RUN | NOT RUN | NOT RUN | NOT RUN | cut first / OPEN |

T3 smoke `smoke.json`: qaProfileT3 khớp X0d, selected37968, pageerrors0, console errors0. Start: cells0,readyfalse. Sau đó một LOD0 cell/455 buildings, queue261, geo36.195MiB, cards0.313MiB, worker timeout→fallback, programs231→236. Smoke PNG đã xem: nhiều shell phố chưa có, không là mask coverage proof. First-frame callback có thể đọc composer fullscreen1call/1tri; không dùng counter đó làm building coverage.

T3 diagnostic sau handshake: profileT3,selected37968,12 LOD2 cells/6237 buildings,0LOD0/LOD1,readyfalse,workerFallbacknull,geometry30.395MiB,card0.313MiB,programs247;0pageerror trước khi run bị dừng. Run này có trường thử context/eviction nay đã gỡ; không pin được toàn bộ dirty-source SHA cho attempt nên không gán kết quả đó cho code cuối. Slice p954.6ms bằng native clock chỉ là regression sample của tập chưa đủ; tick0 dưới held clock không hợp lệ. Không gọi đó là pass8ms, GPU time hoặc phone cost. X0b memory ở smoke còn pending, không có total resident estimate đáng nghiệm thu.

| Golden scene | T3 | T1 | T2M | T0 |
| --- | --- | --- | --- | --- |
| C1 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C2 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C3 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C4 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C5 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C6 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C7 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| C8 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

D3-K C2 lúc19:30: bay-state lit≥60% **NOT RUN**. PointLight smoke0; không có check night same-view đối với flag-off. Runtime không thêm PointLight nhưng điều đó chưa thay kiểm trạng thái đêm. Drive C2 walk/C5 motorbike/8anchor/aerialC8 và `warmup.since(snapshot)===[]` **NOT RUN**; five-program growth đã quan sát là blocker, không có nhận0program sau Start.

## Swap, cache và robustness

| Gate | T3 | T2M | Kết luận |
| --- | --- | --- | --- |
| Fade monotonic <=500ms+1frame | synthetic only | synthetic only | real frame capture NOT RUN |
| No hole >=50% steady mask each frame | NOT RUN | NOT RUN | OPEN |
| LOD0/1 crossing mean ΔE2000<=3 | NOT RUN | NOT RUN | OPEN |
| Second-boot cache hit>=90%, build-ms drop | NOT RUN | NOT RUN | OPEN |
| IndexedDB throws clean browser boot | unit no-cache pass | NOT RUN | browser NOT RUN |
| Context lose/restore within2s | NOT RUN | NOT RUN | not implemented in retained runtime |

Probe `--swap` hiện ghi pending, chưa chụp frame/masks. `--drive` hiện teleport các view60s, chưa thực hiện tuyến và loại di chuyển được giao. Có `--idb-fail`/`--context-loss` instrumentation nhưng chưa chạy nghiệm thu; không che sự thiếu hụt bằng các cờ CLI tồn tại. Cache keys tests không chứng minh reuse qua origin/phiên; probe chọn port ngẫu nhiên nên follow-up reuse phải pin `--port` và storage profile.

## Legacy signs và handoff

Legacy shopSignAtlas được giữ nguyên. **Offset list >0,15m: NOT MEASURED**, không được hiểu danh sách rỗng là0 vi phạm. Shopfront anchors có từ `shopfrontSlots(rec,lay)`, runtime giữ layout/records nội bộ nhưng chưa có game API reviewable để XB5b/G8 truy cập; cần surface helper có scope trước khi họ dùng. Không sửa shopsign/facade atlas.

- **XB10:** lặp look trên tám golden sau khi Start/visibility đầy đủ; còn ΔE/night upstream PARTIAL, dùng đúng full-art/token provenance, không lấy smoke làm sign-off.
- **XB11:** danh sách runtime files dưới đây cho Pages rows; plan/card modules phải có đúng byte/SHA. Catalogue `published=false` dùng fallback0,3125MiB; card KTX2 chưa publish/không có manifest runtime nhận đầy đủ trong job này. Không đổi ASSETS_SHA/manifest/default; chỉ flip sau GateC.
- **XB5b/G8:** dùng anchors, kiểm sign facade offsets>0,15m khi nối lại; chưa có số đo hay public anchors runtime.
- **XB8:** LOD2 worker input là `{rec}` resolve raw/variant/layout hoặc direct footprint/eave; fade index ở ngoài core phải >core count; context/streaming/cost chưa được chứng nhận.
- **XB13:** cells/root/meshes mang gfx2true,gfxSysbuildings,noMerge và gfx_ names; giữ skip hiện hữu. Không dùng suffix legacy `_<tx>,<tz>` cho mesh kit.
- **XH1:** đo CPU submit và kitsTick/idle slices p50/p95 trên PC/phones; GPUms LOD0/batch/shadow per profile; iOS memory soak với eviction và full cards/material pools; không chuyển số SwiftShader thành fps/phone budget.

Runtime files đã fetch/check trong prepare: **38 files / 4221399 bytes**, theo `runtime_files.json`; gồm generated modules đọc byte thêm để kiểm nguồn. Đây không phải tổng dependency graph hoặc full-art KTX2 payload.

| Path | Bytes |
| --- | --- |
| `content/gfx/kits/index.json` | 3964 |
| `content/gfx/shopfront/index.json` | 353 |
| `content/gfx/type_rules.json` | 34378 |
| `js/gfx/kits/plan_core_data.js` | 1101193 |
| `content/gfx/material_residency.json` | 440695 |
| `content/gfx/materials.json` | 442866 |
| `js/gfx/kits/cards_data.js` | 56351 |
| `content/gfx/kits/tube_old.json` | 30074 |
| `content/gfx/kits/tube_90s.json` | 28581 |
| `content/gfx/kits/tube_new.json` | 22698 |
| `content/gfx/kits/fr_shop.json` | 26323 |
| `content/gfx/kits/port_warehouse.json` | 20792 |
| `content/gfx/kits/fr_villa.json` | 22534 |
| `content/gfx/kits/highrise_new.json` | 19231 |
| `content/gfx/kits/collective_old.json` | 33459 |
| `content/gfx/kits/civic.json` | 38922 |
| `content/gfx/kits/market.json` | 19664 |
| `content/gfx/kits/f10_suburban.json` | 30112 |
| `content/gfx/kits/temple.json` | 25981 |
| `content/gfx/kits/f11_estate.json` | 37367 |
| `content/gfx/kits/f12_roadside.json` | 36526 |
| `content/gfx/kits/variant/tube_old.json` | 9056 |
| `content/gfx/kits/variant/tube_90s.json` | 7715 |
| `content/gfx/kits/variant/tube_new.json` | 6568 |
| `content/gfx/kits/variant/fr_shop.json` | 7872 |
| `content/gfx/kits/variant/highrise_new.json` | 14516 |
| `content/gfx/kits/variant/collective_old.json` | 297478 |
| `content/gfx/kits/variant/port_warehouse.json` | 18009 |
| `content/gfx/kits/variant/civic.json` | 35922 |
| `content/gfx/kits/variant/fr_villa.json` | 7860 |
| `content/gfx/kits/variant/market.json` | 19757 |
| `content/gfx/kits/variant/f10_suburban.json` | 57729 |
| `content/gfx/kits/variant/temple.json` | 26724 |
| `content/gfx/kits/variant/f11_estate.json` | 818239 |
| `content/gfx/kits/variant/f12_roadside.json` | 338158 |
| `content/gfx/kits/variant/paints.json` | 10689 |
| `content/gfx/shopfront/shopfront_plugins.json` | 54689 |
| `content/gfx/shopfront/shopfront_slot.json` | 18354 |

## Whole suite, diag và waterbfs

Whole-suite command cả hai phía: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Base worktree thiếu dependency links dựng sẵn mà candidate có; số test/pass/skip khác nhau không là cải thiện. So theo exact failing test name, không trừ tổng. Summary script đọc raw logs; current final complete=true, new failure names=0. Final staged đã kết thúc; không có tên fail mới.

Assertion XB2a static isolation nêu `js/gfx/kits/card_details.js` ở cả base và final; file đó không được sửa. Không sửa forbidden test/code để bỏ gate.

Final failure names đối chiếu base:

```text
E10 every pinned Git, host or box input declares its environment contract
E15 allowed shader statements are pinned; interfaces and texture reads equal base
E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
E3c1 Provides plus shapesContain
E3c1 REQUIRES verified against saved immutable BASE
E3c1 gate gap coverage remains passing
E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged
E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical
J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
X0a all static shader targets exist
X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
XB2a static isolation: no game consumer, pure workers, brands and allowlist
all shipped VI/EN keys and text are complete and intact
every J11 CSS rule excludes the desktop HUD
frame annotations reject allocation syntax; blank river and lazy byte budget
two generator runs produce byte-identical checked-in outputs
```

`node tools/diag.mjs` flag-off chạy base và candidate: exits1/1, cùng `ERR_CONNECTION_REFUSED http://127.0.0.1:8177` vì runner yêu cầu server ngoài; **không nhận diag pass**. Browser OFF captures là check pageerrors độc lập, không thay chẩn đoán này. Diag attempts không tạo game thành công.

`node tools/waterbfs.mjs`: base5/5,final5/5,exits0/0; raw logs giữ trong evidence.

## Static audit và giới hạn hộp

`summary.json` tạo bởi script đọc output gốc; không điền số acceptance bằng tay. `brandHits=0` trên code/test/probe thay đổi, không eval/newFunction/WebGL1 mới. Fixtures text-only1927bytes. `git diff --check` không báo lỗi; raw patch giữ nguyên trong evidence để áp/review, code block báo cáo chỉ bỏ space trên blank context lines. Hook cuối0/0; constants chỉ thêm keys; generated modules không đổi. Chưa sửa forbidden files. Evidence tại lúc tổng hợp46.836MiB, dưới250MiB; script/raw JSON/PNGs cùng đường dẫn được giữ để đọc lại.

```text
 KNOWLEDGE.md                                 |  11 +
 docs/XB2c_REPORT.md                          | 439 +++++++++++++++++++++++++++
 docs/gfx/XB2_KITS.md                         |  82 +++++
 js/gfx/kits/cache.js                         |  30 ++
 js/gfx/kits/render_consts.js                 |  12 +
 js/gfx/kits/runtime.js                       | 124 ++++++++
 js/gfx/kits/worker.js                        |  56 ++++
 tests/fixtures/gfx_xb2c/citygen_loader.mjs   |   5 +
 tests/fixtures/gfx_xb2c/citygen_snapshot.mjs |  13 +
 tests/gfx_xb2c_cache.test.mjs                |  72 +++++
 tests/gfx_xb2c_citygen.test.mjs              |   9 +
 tests/gfx_xb2c_provides.test.mjs             |  39 +++
 tests/gfx_xb2c_runtime.test.mjs              | 106 +++++++
 tests/gfx_xb2c_worker.test.mjs               |  15 +
 tools/qa/gfx/xb2c_probe.mjs                  |  61 ++++
 15 files changed, 1074 insertions(+)
```

Stat lấy sau khi stage tài liệu; kiểm lại raw static_audit.json cùng patch cuối. Số dòng report trong stat được lấy trước khi tự ghi lại report nên có thể lệch phần mô tả audit; git diff cuối là nguồn chuẩn. KNOWLEDGE chỉ append cuối `## XB2c (2026-11-07)`, prefix byte-equal base. Không symlink, asset, dependency copy hoặc raster mới trong patch.

## Quyết định provisional

Chỉ thêm `KIT_RUNTIME` trong render_consts.js: codeVersionxb2c-1; hysteresis0,08; persistent cache96/72/32/16/8MiB; timeout cache1500ms/worker30000ms; scheduler6ms để có margin dưới8ms; rescan100ms; ring256samples. Fade500ms, width2048 và count+1 theo contract không phải nới art/budget. Các số chọn được đánh dấu provisional(XB2c) trong code. Không đổi profile/radii/caps/share/mật độ để né acceptance.

## Tự phê bình, Claude decides và still open

Phân bổ thời gian không khép critical path: đã tốn boots vào identity harness và worker/readiness, còn nhiều gates không chạy. Probe freeze-anchor ban đầu sai và compositor counter không là first-scene mask; correction được giữ riêng. Việc cắt phạm vi trở thành staged delivery là vì stop rule, không phải phát hành nửa thành phố. Headless/data tests tốt hơn mock-only nhưng không giải quyết art/night/shader/visibility runtime. Không dùng SwiftShader timing cho CPU submit/GPU/phone hoặc màu phần cứng; số scheduler là sample của CPU hộp.

**Claude decides:** owner main.js thêm await barrier và phối hợp XB9 gfxReady; owner shared warm thứ tự đăng ký chunk; follow-up runtime phải reject readiness khi drain lỗi, cắt công việc build/upload đủ nhỏ, ưu tiên resident initial view, eviction/context restore, exact shop boundaries và public anchors. Giữ các budget overshoot/ΔE/night upstream làm vấn đề thật cho XB10/XB2a/b, không tăng trần. Chọn lại release sau toàn bộ gates; không yêu cầu quyền mới trong job này.

**Still open theo thứ tự commit:** test Provides/hook/data integration; runtime first-frame/profile matrix/full warm/shared non-kit pixel probe/visibility/fade/shop/eviction; worker/cache hard8ms/IDB reuse+failure+LRU/context; khôi phục citygen rồi world hook chỉ sau OFF identity và Start proof; hoàn thiện probe drive/swap/coverage/kitCost; full T3/T2M/T1/T0/golden/share/0-program/swap/cache gates và diag có server; cập nhật tài liệu bằng các số thật sau follow-up. Bản giao này không được downstream xem là complete Provides.

STATUS: PARTIAL: commit1–3 lưu tests/runtime/worker-cache độc lập; commit4–5 hook đã gỡ vì OFF identity và Start chưa đạt; commit6 probe còn drive/swap/coverage; commit7 tài liệu và handoff hoàn tất, còn toàn bộ gates runtime trong game nêu trên
