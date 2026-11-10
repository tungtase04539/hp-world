# NX32a — approved G8 cart mesh producer

Dispatch/base: `d3dba111c0e439c9604e94d81b1c25e3db48df93`, branch `mac/NX32acc`, native arm64 macOS. Facts supplied with dispatch reference `463b212f5bc91895c3710e77c5081f0ad416c148`; that revision is not substituted for the required test base. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX32acc/nx32a`. The host-designated report copy is `/Users/macstudio/hp-world-work/jobs-out/NX32acc/NX32acc_REPORT.md`.

## Deliverable and approved inputs

The factory is dormant. No running-game import, installer, world hook, simulation, save engine or placement provider is added. NX32b integration remains separate. `CLAUDE.md` and relevant `KNOWLEDGE.md` sections (8, 8e, XB5, G8 and XB2a) were read; owner decisions are preserved and KNOWLEDGE stays read-only.

Only `banh_mi -> banh_mi_que -> cart_glass` is approved by the supplied G8/D5 design facts. Other current G8 types are explicitly unsupported: `banh_da_cua`, `ca_phe`, `chup_anh`, `nem_hai_san`, `quan_ao`, `sap_cho`, `sua_xe`, `tap_hoa`, `tra_da`. Unknown nonempty type strings are also unsupported. There is no substitute cart or new sign artwork. The existing sign remains its authored, text-free plane.

The committed generator inputs are `content/v2/shops.json` and `content/gfx/street_kit.json`. Generated `SHOP_CART_LOOK` includes their SHA-256 hashes, version 1, view version 1, the sole approved mapping, sorted unsupported list, source part/triangle metadata, approved numeric material parameters and tier recipes. D3/D5 attachments are not inputs; the approved join was transcribed in this dispatch.

## NX32b API contract

Import `createShopCart` and `SHOP_CART_VIEW_VERSION` from `js/v2/shop_cart_meshes.js`. Version 1 DTO:

```js
{version:1,id:'caller-id',kind:'cart',type:'banh_mi',open:true,
 position:{x:37.25,y:6.125,z:-18.5},yaw:Math.PI/3}
```

Both DTO and position must be plain objects (Object or null prototype) with exactly the named own, enumerable data fields; accessors, symbols, inherited fields and extra fields are rejected. ID/type are nonempty strings (whitespace-only is invalid), open is boolean, coordinates and yaw are finite numbers. Coordinates are metres; yaw is radians about +Y, with positive PI/2 rotating +Z toward +X. The factory copies valid inputs into deeply frozen plain snapshots exposed through `stats().view`; it does not freeze or retain mutable caller objects. Frozen caller DTOs are accepted.

NX32b must map the existing G8 adapter's `shopType` and position into this DTO and supply authoritative ground y from the real road/surface provider. The factory assigns the supplied position/yaw exactly, without sidewalk inference, snapping, offset, decal fitting or additional placement state. `js/phone/shop4.js` and `js/v2/solo/shop4.js` remain the existing adapter/producer; this module does not subscribe to them.

`createShopCart(view,{tier})` requires exactly the tier option, an integer 0–3. A valid unmapped type returns `{ok:false,code:'unsupported_type',type}` before any Three root, geometry or material allocation. Success returns a frozen API object `{ok:true,root,update,setTier,stats,dispose}`. `root` is an unparented Three Group; the caller attaches it. Its scale is 1; all geometry stays at the authored local coordinates. `open` sets root visibility.

- `update(nextView)` validates the complete DTO before mutation and keeps id/kind/root identity. Success returns `{ok:true}`. Unsupported type returns the same explicit unsupported result and preserves state. Pose and open may change; callers cannot change ID or kind. Input mutation after a call cannot change the stored view.
- `setTier(integer)` returns `{ok:true}`, preserves pose, visibility, parent and root, builds the replacement level before touching the live level, then disposes only previous owned geometries. The current tier is a no-op. Materials remain owned by this instance across rebuilds.
- `stats()` returns a deeply frozen plain snapshot: `version`, `view`, `tier`, cart-local `lod`, `builderLod`, `wheelSegments`, `parts`, `disposed`, `calls`, `triangles`, `visibleCalls`, `visibleTriangles`, local `bounds:{min,max,size}` with x/y/z, and `owned:{geometries,materials,textures,geometryBytes}`. Bounds and topology are measured from actual owned geometry. Calls count one mesh/material submission each, and triangles count base geometry once, excluding shadow/renderer passes. Visible counts become zero when closed. Byte counts cover owned index/attribute typed arrays only; they are not GPU memory measurements.
- `dispose()` is idempotent, detaches this root and removes/disposes only owned meshes/geometries/materials. Sibling carts and caller/library resources stay live. After disposal `stats()` remains available with the last view/recipe, zero parts/cost/resources, `bounds:null`, and `disposed:true`. Further update/setTier calls throw `Error` with `code:'disposed'`.

Invalid DTOs throw `TypeError`, `code:'invalid_view'`, message `invalid_shop_cart_view:<field>`. Invalid/missing tier or options throw `RangeError`, `code:'invalid_tier'`. A valid DTO changing ID throws `Error`, `code:'identity_change'`; invalid kind fails DTO validation. An incompatible generated version throws `Error`, `code:'look_version'`. Validation and staged construction failures preserve the live view, tier, children and pose; construction exceptions are propagated after staged owned geometry is released.

## Geometry, materials and tier policy

`CART_LOD_POLICY`:

```json
{"T0":{"builderLod":0,"wheelSegments":4},"T1":{"builderLod":0,"wheelSegments":6},"T2":{"builderLod":0,"wheelSegments":12},"T3":{"builderLod":0,"wheelSegments":12}}
```

Cart-local LOD is T0=2, T1=1, T2/T3=0. Each level deep-copies all eight approved `itemById('cart_glass')` parts and groups them by authored material class before `buildItemGeometry(copy,0)`. Only rubber-cylinder segment counts change. Shared STREET_KIT, parts, shader hooks, caches and budgets are unchanged. Builder LOD 1/2 shortcuts are not used. Positions, rotations, radii, material/color tokens, handle and sign stay intact. No level is translated to compensate for absent wheels.

Six per-instance MeshStandardMaterials use authored roughness/metalness/opacity and builder vertex colours: wood, inox, glass, metal_paint, rubber, sign. Glass opacity remains 0.3 at every tier; tiers do not apply the optional street fallback. Materials are double-sided, single-pass; glass disables depth write. No texture, canvas, shader modification or global material cache is used.

| Tier | Local LOD | Wheel segments | Measured triangles | Mesh calls | Owned geometries/materials |
| --- | ---: | ---: | ---: | ---: | --- |
| T0 | 2 | 4 | 94 | 6 | 6 / 6 |
| T1 | 1 | 6 | 110 | 6 | 6 / 6 |
| T2 | 0 | 12 | 158 | 6 | 6 / 6 |
| T3 | 0 | 12 | 158 | 6 | 6 / 6 |

Source `tris_lod0=168` is design metadata. Actual authored LOD0 costs 158: five boxes ×12, sign face ×2, two capped 12-segment cylinders ×48. Difference: -10 triangles (-5.95%). No graphics budget or pin was changed. The 1.2 ×0.8 m D1 rectangle is a placement decal, not a cart scale target. Bounds retain the handle at x=0.87 and sign top at y=1.725, depth 0.64; polygonal wheel sampling changes minimum x at T1. Both wheels contact local y=0 at every tier within Float32 tolerance.

## Generation and verification

`await generateShopCartLook()` returns deterministic module text without writing. CLI `node tools/v2/gen_shop_cart_look.mjs` writes only `js/v2/shop_cart_data.js`; `--out <file>` targets a temporary output, and `--check` checks that target after CRLF→LF normalization. The generated module was created by the generator, never edited by hand. Two independent CLI generations and the function result must match the committed module.

Regression was written before implementation. At immutable base HEAD, tracked diff was empty and the first regression run passed the nine REQUIRES checks while failing 11 tests because the new API/report were absent. `base_failure.tap`, `base_sha.txt`, `base_tracked_diff.txt` and `base_inventory.txt` preserve the red evidence. Final commands/results and self-review are recorded below after verification.

No scene/DOM/listener/storage/timer activity is permitted on import; a fresh-process spy also rejects render-resource allocation. Tests derive topology analytically from the source grammar and compare all five actual vertex attributes against independently built single source parts. They exercise every tier, ground contact, scale/protrusions, pose, immutable snapshots, open/closed/open, tier transitions, invalid input rollback, staged build failure, unsupported types, sibling/foreign resources, repeated rebuild/dispose and calls after dispose.

Diag is inapplicable: this dormant producer changes no world host and adds no game import edge. Evidence is CPU Three geometry and API behavior only. No in-world screenshot, GPU rendering/performance certificate or completed NX32b integration is claimed.

## Final checks and evidence

- Focused regression: `run_timed 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx32a_cart_meshes.test.mjs` — **13 pass, 0 fail, 0 skip** (`final.tap`). The final test was also copied onto an archived immutable base: **1 pass, 12 fail**, with all nine REQUIRES passing and the new API absent (`base_final_regression.tap`, exact test hash in `base_final_regression_hash.json`).
- Every REQUIRES regex and all four Provides exports, plus three documentation markers, pass verbatim checks in the named regression. Input files are byte-identical to base (`contracts.json`). Actual geometry and consumer behavior are tested alongside those checks.
- Independent temporary CLI generations and default output agree after CRLF→LF normalization. Output SHA-256: `d05eb125838ac08d5daaf268d9e378823666a68dd51acf6a89a9eb3f30fbd9a9` (`generation_hashes.json`, `generation_first.log`, `generation_second.log`, `generation_check.log`). Actual tier bounds/resources are saved in `geometry_stats.json`.
- Selector: `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d3dba111c0e439c9604e94d81b1c25e3db48df93 --json` was inspected before `--run`: `full=false`, **155/1249 files**. The full suite was never launched. Exact result (`TEST_SELECT.txt`, `selector_run.log`):

```text
TEST_SELECT pass=1581 fail=25 files=155 ms=699919 skip=11
```

All 25 failed test events belong to existing tests, covering 23 distinct names in nine files. Each name reproduced against the pinned base (`legacy_parity.json`, `base_failures.tap`, `base_failures.events.jsonl`, `base_g17_repeat_failures.tap`). No new/changed test fails.

| Existing failures | Classification and base evidence |
| --- | --- |
| E10 census | **base**: same ungated `tests/npc5/nk1b.test.mjs` host-path entry. Rechecked after staging the new regression (`staged_e10.tap`). |
| Pages build plan, GLB part plan, release-guard test | **base**: existing source-context refusals. Both plan assertions contain exactly the same 1,839 diagnostic rows in candidate/base, hash `909039850eab872bdd80e7f7abce4c050e4a2023ce3b23bfa1d3ec6307ae9737`. No release occurred. |
| G17b SVG flag-off parity | **base, flaky**: all four viewport/theme names reproduce with the same SVG bounds assertion across base runs; the failing subset varies. |
| G3a/G3c and NX21 matrix | **base**: same `NX21_CRANE_LAYOUT` predictor clipped at 390×844 and resulting positive-control/matrix failures. |
| I1d online queue | **base**: same missing queue-card `assert.ok(row)`. |
| I1e detached-child cleanup | **base/env**: identical `ENOENT ... scandir '/proc'` on macOS. Only recorded descendants of this job's failed fixture were terminated so the selector/base comparison could finish (`selector_child_cleanup.json`, `base_comparison_exit.json`). |

Base comparison commands/cwd are preserved in `base_comparison_command.json` and `run_comparison.mjs`. The selective base archive initially omitted four auxiliary inputs for checks that passed in the candidate; those omissions were restored and excluded from named-failure parity (`base_support_omissions.json`). An earlier comparison missing committed server imports is retained as `incomplete_inputs_*` and excluded. Existing installed test dependencies were shared without downloads; no private configuration or auth home was read/copied.

`run_timed 180 node tools/ci_brand_grep.mjs` passes: **0 hits, 77 allowed, 0 stale** (`brand_full.log`). Changed-file brand scan also has zero hits. `git diff --check` and the staged equivalent pass; the base diff contains only 7 approved new paths and exactly four implementation files, with no untracked leftovers (`diff_stat.txt`, `scope_inventory.json`, `untracked_inventory.txt`, `changed_brand_final.json`). Complete item-by-item review: `self_review.md` in the evidence directory. No push, deployment, release or child agents were used. Code, regression, fixture and this report are committed on `mac/NX32acc`; final commit identity is recorded in external `commit.json`.

## NX32a (2026-11-10)

Append-ready for the integrator: `js/v2/shop_cart_meshes.js` cung cấp producer xe đẩy dormant v1; chưa gắn vào game. Chỉ G8 `banh_mi` → `banh_mi_que` → XD3 `cart_glass` được duyệt; chín loại còn lại trả unsupported. DTO nhận nguyên x/y/z mét và yaw radian từ caller, giữ id/root, open điều khiển visibility. NX32b dùng adapter G8 sẵn có và cấp y từ road/surface thật, không thêm save/placement engine.

Giữ đủ tám part, chỉ đổi seg bánh 4/6/12/12 tại T0/1/2/3, luôn gọi builder LOD0. Tam giác đo được 94/110/158/158; metadata nguồn168 lệch10, không sửa budget. Vật liệu/hình học thuộc từng instance; dispose lặp an toàn, không ảnh hưởng sibling. D1 footprint1,2×0,8 là decal, không ép scale xe. Generator chỉ đọc shops/street_kit đã commit và chỉ ghi shop_cart_data.js; hash/unsupported/version nằm trong output. Xem API/error/stats đầy đủ và evidence ở báo cáo này; chưa có chứng nhận GPU hoặc tích hợp NX32b.

STATUS: GO
