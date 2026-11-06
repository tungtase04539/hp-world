# XB7 — actors look sync (2026-11-06)

The actor material modules and hooks are delivered; the focused/module,
generated-data and static bench gates pass; flag-off golden images are pixel-identical
on PC and phone. STATUS is PARTIAL: the game program count exceeds its limit,
the C5 cloth ROI is unproven, and the unchanged E15 shader-interface fixture
already fails on the archived r186 base. The fair whole suite adds no new failures.

Base is the single archive-root commit `4ce709a`, tagged locally `noibo`;
`/work/base-wt` is its comparison tree. Primer, CLAUDE and the E15/XB3/XB4c/X0d
knowledge sections were read before shaders were changed. No dependency install,
network access, push, sub-agent, asset edit or upstream graphics edit was used.
Evidence root: `/work/evidence/xb7/` (raw logs, scripts, JSON and PNGs).
SwiftShader establishes functionality and these image comparisons, never GPU cost.

## Inputs and shipped dependencies

The read-only attach README was read first. All six MANIFEST SHA256 values match;
the generator independently checks them again on every build/check.

| Input | SHA256 | Match |
| --- | --- | --- |
| README.txt | 6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e | True |
| xd1/lamps.json | 3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0 | True |
| xd1/materials_tk.json | 825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613 | True |
| xd1/XD1_SPEC.md | ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527 | True |
| xd6/xd6_look.json | 6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6 | True |
| xd6/XD6_SPEC.md | c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa | True |

`node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check` passes.
`look_data.js` was generated, never edited by hand. Runtime tests need no attach.

Real XB4c APIs are `createLightGrid({renderer,profile,caps})`,
`collectLamps({extra})`, `headlightClassFor(seed)` and
`createHeadlights({profile,classFor})`. The grid additionally exposes `dynTexture`,
`stats` and `invalidate`; its XB3 metadata is plural `xb3Chunks`, rather than the
specification's singular `xb3Chunk`. The XB7 route needs only the ordinary patch
fields `{id,appliesTo,transform,cacheKey,uniforms}`, so no adapter/edit was needed.
Its grid patch has id `xb4c-light`, key `gfx2:xb4c:v1:<profile>`, shared uniforms,
and inserts irradiance after `lights_fragment_end`.

XB4c already has the exact kit-seed rule `((seed*149+37)&255)<154`; XB7 adopts it,
including G-normalized linear colours. `createHeadlights` already accepts a
`classFor` callback: XB4H should pass `headlampClassFor`. No runtime actor module
imports `gfx/light`, `gfx/materials`, device or models_kit.

X0d's `parseGfx2(search,{qa})` returns `{on,all,set,source,has,...}`. Every known
subsystem implies `core`. The installed profile is `__hp.gfx.profile.id`; actor
comparisons therefore use `core` versus `core,actors`. Import safety with no DOM
is verified both with the registered loader and a17's loader-only path.

E15 shipped `hp_kit_v3`, HEAD/TAIL 5/6 and HEAD_CORE/LENS 25/26,
TAIL_CORE/LENS 27/28. Shader lamp codes are 1/2, 5/6 and 7/8; code 3 is the taxi
sign and 4 amber. HEAD codes 1/5/6 include far lamps and DRL. All E15 literals,
PARKED/uNight gates, geometry, material names, depth and shadow code remain intact.
X0a removed the old skinGL1 function on this base; the overwrite pattern remains
a regression case. Real npc4 cloth+dither and club clone patterns are also tested.

## Reproduction, tests and API

New tests were copied untracked into the base worktree and fail there:

```text
ERR_MODULE_NOT_FOUND: /work/base-wt/js/gfx/actors/look_data.js
ERR_MODULE_NOT_FOUND: /work/base-wt/js/gfx/actors/look.js (hooks)
ERR_MODULE_NOT_FOUND: /work/base-wt/js/gfx/actors/look.js (look)
fail 3
```

`tests_red_final_base.txt` retains the latest complete failure output. Final focused command:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb7_look.test.mjs tests/gfx_xb7_hooks.test.mjs tests/gfx_xb7_data.test.mjs
```

Result: **15/15 pass, zero skips**, `tests_code_final.txt`. Before integration the
same module tests passed 13 with two explicitly deferred hook cases; after H3
both cases execute. Geometry counts and attribute sets match for all car types,
all bike types/detail 0/1/2 and the humanoid builder. Pure JS class rules are also
evaluated against generated GLSL rules for every CH and sleeve/shorts combination.
CIEDE2000 math matches three published reference pairs to 0.0001.

```js
// look.js
actorLook(); // null unless actors or gfx2=1; else:
// {key, profile(), applyKit(material,{walk,shirts}), applySkinned(material), cheap(m)}
registerActorPatch(patch); // XB4 contract, registration order, before first compile
isActorMaterial(material); // module WeakSet; fresh clones return false
setActorLookOverride({actors,profile,debugClass,cheapPath} /* or null */);
kitActorClass({ch,opt,rough,metal,lum}); // pure, eleven named classes
headlampClassFor(seed); // pure {id,color,...}, kit eight-bit seed
// contact.js
contactOcclusionPatch('kit' /* or 'skinned' */); // ordinary XB4 patch shape
// look_data.js
ACTOR_LOOK; // Object.freeze, source SHA, tokens, rules, wet/lamp/contact data
```

All eight PROVIDES regexes match, and each symbol is imported and exercised by the
new tests (`spec_provides.txt`, `provides.txt`). Named exported GLSL blocks keep
patch parts accessible for XW1's later TSL port.

Kit hooks run after the original hook. Skinned instance accessors compose stable
snapshots, so npc4 wrapping the getter does not recurse. Composed hooks close over
their state and work when a club clone is passed as `this`. Shader markers and a
shader-local patch set ensure once-only execution. WeakSet identity avoids cloned
userData claiming installation. Known XB7 suffixes are removed before one current
suffix is appended. Registered IDs/cache keys enter the lazy look hash; matching
patch keys also extend program keys. Duplicate IDs are inert, later new IDs throw
after the compile latch. Only `__hp.gfx.actors` is written; the parent is retained.

## Material rules and lamps

| Channels | Class |
| --- | --- |
| PAINT | paint |
| SKIN, SKIN2 | skin |
| TOP/TOP2, BOT/BOT2, MASK, CARGO, BAG | cloth |
| LOWLEG/LOWLEG2 | SHORTS bit: skin; else cloth |
| FOREARM/FOREARM2 | SLEEVE bit: cloth; else skin |
| HELM/HELM2 | helm |
| HAIR/HAIR2 | hair |
| SHOE/SHOE2 | rubber (provisional) |
| HEAD/TAIL, SIGN, AMBER, E15 core/lens | lamp |
| FIX | metal first; rough≤.12 glass; lum<.03 and rough≥.75 rubber; else plastic |
| Unknown | other |

Dry clamps: paint [.25,.45], skin [.45,.55], cloth [.7,.9], glass [.02,.06].
The plastic/rubber ranges [.4,.6]/[.8,.92] are retained as design data; D2 only
requests the four clamps above. Skinned scalar roughness [.45,.9] is clamped only
without a roughness map. Cheap Standard copies color/map/alphaTest/side/transparent/
depthWrite, sets metalness 0 and omits the detail maps. Actor fill .085 and env .85
stay unchanged. The fixed H1 hook forces Standard before applyKit receives its options, so an
uninstalled-profile kit call cannot recover whether it originally asked for
std:false; its fallback is T2. Installed profiles and bench overrides supply
the intended tier after installation; the early warm-up duplicates documented below
show why the initialization order still fails the program gate. This D1 fallback is a
handoff limitation. The optional Lambert helper path is composition-tested; switching
the whole kit back would also require the owner's H1 policy change.

| Classes | XD6 wet row | Albedo multiplier | Saturation multiplier | Rough target |
| --- | --- | --- | --- | --- |
| paint, metal | vehicle_paint | 1 | 1 | 0.08 |
| glass, lamp | glass_window | 1 | 1 | 0.03 |
| rubber | rubber_tyre | 0.85 | 1 | 0.4 |
| plastic, helm | plastic_stools_crates | 1 | 1 | 0.15 |
| skin, cloth, hair, other | cloth_actor | 0.7 | 1.08 | 0.75 |

`w = WEATHER_WET_U.value * (ny>=0 ? mix(.55,1,ny) : mix(.55,.2,-ny))`.
World normals include instancing/skinning; flat normals use derivatives. Contact
attenuates indirect diffuse from .6 to 1 over object height 0–.25 m, immediately
before aomap, after all light_end insertions. N1 lite male/female sole minY is
−0.000654/−0.001303 m, sufficiently close to zero for this ramp; contact is enabled.
The 58 lite N1/npc4 GLBs contain 58 materials and all 58 have roughness maps;
source scalar clamping leaves them intact. Asset inventory/bounds are in
`actor_asset_materials.json`/`n1_materials_bounds.json`; no assets were committed.

Halogen linear colour `[1.91940211,1,.37354987]`, LED
`[1.10538622,1,.97232248]`; 154/256 halogen and 102/256 LED. Sixteen uint words pack
two bits/seed into four uvec4 uniforms. Node tests match XB4c and all 256 mask
entries. The rendered sweep matches **256/256** at exposure scale .035, no tone
mapping; each tile's head core covers only one pixel, a resolution limitation.
The ordinary night matrix uses the same scale. Emission recolouring preserves
Rec.709 luminance, while PARKED, tail, amber and taxi gates retain E15 emission.

## Flag-off shader identity and protected bytes

Every one of the sixteen captures matches base vertex, fragment and cache-key
SHA256. Table entries below show 12-digit prefixes; full SHA256 values and actual
keys are pinned in the committed fixture and `shader_base.json`/`shader_final_off.json`.

| Variant | Vertex SHA | Fragment SHA | Cache SHA | Equal |
| --- | --- | --- | --- | --- |
| kit:veh:true:none:true | bb4b3cf68002 | b04d18dee97a | e0937e5566db | yes |
| kit:veh:true:none:false | d75ae21d7065 | 007deac4ad2e | 6217f87b6d0d | yes |
| kit:veh:false:none:true | bb4b3cf68002 | b04d18dee97a | 082183dc5a44 | yes |
| kit:veh:false:none:false | d75ae21d7065 | 007deac4ad2e | 0c65ece0ab2d | yes |
| kit:traffic_walk:true:cpu:true | bb4b3cf68002 | b04d18dee97a | d42e00090ed0 | yes |
| kit:traffic_walk:true:cpu:false | d75ae21d7065 | 007deac4ad2e | 1942170c337a | yes |
| kit:props_ped:false:path:true | bb4b3cf68002 | b04d18dee97a | 19ab0b2cfda8 | yes |
| kit:props_ped:false:path:false | d75ae21d7065 | 007deac4ad2e | 65d4d47ee12d | yes |
| actor:true:plain | d3257679d224 | e9319bb56752 | 0f4ffcfc6253 | yes |
| actor:true:skin | 8e1712a94c8c | e9319bb56752 | b32b9abd0b5d | yes |
| actor:true:npc | d3257679d224 | 10045ffe9dbc | 4fd991b588d1 | yes |
| actor:true:club | d3257679d224 | b8946aa740d4 | da754f45e19b | yes |
| actor:false:plain | 51e06b429457 | 8da4bdfb1d00 | 0f4ffcfc6253 | yes |
| actor:false:skin | 70d81cff2abd | 8da4bdfb1d00 | b32b9abd0b5d | yes |
| actor:false:npc | 51e06b429457 | 78dd0dd81139 | 4fd991b588d1 | yes |
| actor:false:club | 51e06b429457 | 713dda11fd33 | da754f45e19b | yes |

A17's existing checking loop is unchanged. Only protected entries containing the
new import/hook were split; every unedited byte retains its base digest. E15's
own literal pins remain unchanged. Thirteen slices total **65,087 bytes**:

| Slice start → end (abbreviated) | Bytes | SHA256 | Equal |
| --- | --- | --- | --- |
| file start → import { actorLook } | 2271 | 03c445bac5fd9bca1f4a5b7b5fded1a0ea6a4a2239daf0067bfe90ffb582c22a | True |
| import { mergeGeometries } → export const CH = { | 368 | 5d54c15c4d5b1e8302df2ad32929fb2de30ef71fb1f6034e2e92110a87c48d28 | True |
| // bit 0/1/4 → function bikeWheel( | 28471 | 7fc85162bc948978e8a3ca74249dfec240885c4ac379c9a7849fd8da0170ec1e | True |
| export const BIKE_TYPES → export function motorbikeGeometry( | 890 | 36de3c10eda2e366c4102847428ff9515805c7ec09ca2db404bf4592e1488f7e | True |
| export function riderContacts( → // mặt cắt thân ( | 5581 | 1caf59df928a08a6faa0490fed3c645ed40c8d8e9de14822ff127adbefd9f780 | True |
| // LOD XA ô tô: →   else if (ch < 6.5 | 16254 | 0bae6be342bec858f2da6903122a7a9b1e9b73b6f0c830654e3ced5cc1d63f73 | True |
|   else if (ch < 7.5) →   vKitLamp = | 1238 | 954996599288e2351be1df493e348517402b7c234a1a7c67de9302f340d024c4 | True |
|   float m = step(1.5, aKit.w); → const GL_LAMP = | 2861 | 2cb5894ecc0865530ccd3ca6437332690f4fb8493c7bf95df68aa1591ee28984 | True |
| const _mats = →   const look = actorLook(); | 242 | c6a349a7c7e89f3ec2752a3b092e23ca45ad18181b7239dd7dfb6c11918d364b | True |
|   if (_mats.has(key)) →   m.customProgramCacheKey = | 1188 | f12378c195b79d14c88aa6bde9b00d8e422a7e5705eedda88974f6c2bea18ede | True |
|   // bóng đổ (props: →   if (look) look.applyKit | 472 | 52eb8d0c3ddafdca2dd017a193b6b83007bd8cf5c88d7c1ca839c713de16f82c | True |
|   _mats.set(key, m); → file end | 4229 | c4493857ff8af7d94a29752ff92b109fa1d52a6fe97e7e35ad466ea47170baf5 | True |
|   if (rider === 'ride') {     person( →   const g = K.build();   g.userDat | 1022 | 84cadff35356b1899220c1615c637c57d7332117f60cba99cc7dfb6450cb0ce0 | True |

`node --test tests/a17_vehicles.test.mjs tests/e15_vehicle_lamps.test.mjs`:
**56/57 on both base and final**, one inherited failure:
`E15 allowed shader statements are pinned; interfaces and texture reads equal base`.
The literal pin assertions pass before that interface mismatch. This strict
acceptance-2 blocker is not changed, hidden or marked as a pass.

Hook diff is **+10/-3** total (budget ≤+14/-4). Every hunk:

- models_kit import +1; kitMaterial flag/std/cache key +3/-1; applyKit before
  _mats.set +1. Total +5/-1; builders and kitShadowMaterial untouched.
- actor_material import +1 and applySkinned before return +1. Total +2/-0.
- n1_character import +1; only the two-line material conversion becomes
  Lambert when tier≤1 and off, cheap Standard when tier≤1 and on, else original m.
  Total +3/-2.

`hook_hunks.diff` contains the exact hunks. Verified browser fixes were committed
before replaying the three hooks as separate final code commits
`38d03a5`, `e2288ee`, `e8a9cb3`. The earlier hook commits were reversed with an
explicit commit before replay; no history was squashed, amended or rewritten.

## Static bench

Base runs A only, without importing actors modules. Final has 24 configurations:
20 ordinary rows plus grid off/reference/on and the sweep, one Chromium per tree.
640×360, antialias/MSAA off, NoToneMapping. Fixed daytime rig: white hemisphere .6,
directional 2.4 at [-4,8,5], RoomEnvironment PMREM sigma .04/intensity1. Night:
hemisphere .025, directional0, env .01, exposure scale .035. Grid uses hemisphere
.072, no directional/environment, scale1. These QA rig values are recorded in JSON;
they are not new runtime look tokens. Class, normal and semantic lamp masks
provide ROIs. Wet ROIs reject mirror-facing normals. Both verified runs exit0
with zero page/console/shader errors. First attempts with a favicon404 are retained
separately and excluded from these verified results.

| Gate | Off | On | Result |
| --- | --- | --- | --- |
| T1↔T3 actor ΔE mean/p95 | 6.535562/33.072078 | 0.000000/0.000000 | pass |
| Distinct actor programs, each ordinary path | 2 | 2 | pass; replaced/shared, no extra family |
| Page/console/shader errors | 0 | 0 | pass |

Wet/dry linear luminance ratios (same on values on T1/T3):

| Class | ROI pixels | Predicted | Off T1/T3 | On T1/T3 | Gate |
| --- | --- | --- | --- | --- | --- |
| cloth | 645 | 0.859267 | 1.000000 | 0.866412 | pass |
| paint | 504 | 1.000000 | 1.000000 | 1.008025 | pass |
| rubber | 78 | 0.929710 | 1.000000 | 0.976067 | report only |
| glass | 1 | 1.000000 | 1.000000 | 1.000000 | report only |

Cloth mean wSurf .469110; measured .866412 versus predicted .859267, error .007145
(<.06). Paint 1.008025 versus1 (<.08). Glass has one pixel only. Tyre/glass are
reported without claiming a visual-quality gate. Flag-off all wet ratios equal1.

| Tier | Head luminance on/off | Tail ΔE mean | Parked emission ablation |
| --- | --- | --- | --- |
| T1 | 0.998888 | 0.004717 | 0 different bytes, off/on |
| T3 | 0.998888 | 0.000000 | 0 different bytes, off/on |

Grid C uses one `L_HPS_COBRA` at [0,9.4,0], cards at x3/y1.5 facing −X;
`collectLamps({extra})` + `update({playerPos,groundY:0,night:1,realDt:1})`.
The grid patch is registered before the first actor compile. Kit card linear Y
0.02606427, plain card 0.02626431, ratio **0.992384** (±5% pass).
Unregistered kit/reference versus flag-off kit ratio **1.000000** (±2% pass).
Pedestrian patched/reference ratio **5.142184** (brighter, pass).
CPU green irradiance 0.29943848 versus XD6 .3018. Display green is42
versus XD6 wall77: this bench uses NoToneMapping/exposure1, whereas XD6 calibration
uses ACES/exposure4. The absolute display mismatch is reported; XB4c/XB10 own
calibration. It is not hidden by adjusting light intensities.

All seven final bench gates pass (`bench_final/bench_final.json`, also copied to
`bench_final.json`). Base/final A's 40 colour/mask/normal/lamp-mask images are
pixel-identical (`bench_off_identity.json`). A's base JSON
has no on/grid/sweep rows by design, so its global all-features pass is not used.
Optional E (headlight pool rendering) was omitted; exact XB4c rule parity is tested.

## Game golden, crops and profile comparison

| Render | Off identity | Images | Core programs → actors | Δ programs | Console/page/diagnostic errors |
| --- | --- | --- | --- | --- | --- |
| pc | identical | 4 identity + 8 look | 226 → 230 | 4 | 0/0/0 |
| phone | identical | 4 identity + 8 look | 181 → 185 | 4 | 0/0/0 |

Detailed manifests and `golden_identity_{pc,phone}.json` retain all four off-image comparisons per render. The look runs each contain eight accepted canonical images plus actor-visible diagnostics and three N1 closeups. `crops.json` lists all 200% nearest-neighbour pairs and ROI methods.

| N1 mean-colour ΔE2000, PC↔phone | core | core,actors |
| --- | --- | --- |
| noon | 9.123368 | 13.142266 |
| night | 1.733849 | 1.906794 |
| rain | 1.546336 | 1.408365 |

These N1 numbers compare ROI mean sRGB colours converted to Lab, never per-pixel images at different resolutions. The early base PC capture used a different camera; a separate base golden replay supplies aligned closeups and projected ROI metadata. All original evidence is retained. Map removal, IBL, exposure and normal/shadow differences remain relevant to residual deltas.

C2 noon parked-bike fixed ROI ΔE mean 0.006994, p95 0.000000 (7410 pixels; includes background).

C5 visible traffic walker count is zero in the recorded projections. Its fixed avenue crops do not isolate cloth; no passing C5 pedestrian-darkening gate is claimed. The static wet bench establishes the class formula, not the missing game-specific ROI proof. The light metadata is absent on both final renders as expected before XB4H.

Controlled C5 kit-pedestrian probe (invalid cloth measurement: zero shirt/instance-colour inputs copied from inactive/interleaved source): wet actors/core linear Y=1.000317; dry actors/core linear Y=1.000000. Observed ratio darker (not a gate): false. Errors: 0. Exact actor attributes/ROI/position and two 200% crop pairs are retained in c5_probe.json/crops.json. This is an explicitly placed QA actor, not a naturally encountered C5 pedestrian.

Only `tools/qa/gfx/golden.mjs` captures the game. The wrapper adds afterShots;
it never changes golden files. Golden's accepted canonical shots hide dynamic
actors, so afterShots additionally restores them and records six actor-visible
views per look run. Canonical identity and actor diagnostics are kept separate.
The lamp comes from original QA props `ornI`: x −32.8969908533,
z14.5192458812, headY6.45; N1 is placed 3 m away. XB4H's grid/headlight layer is
absent in game on this base: actors can receive it through the verified bench
route, but existing street-lamp placement alone does not establish that lighting.

## Whole suite and diagnostics

| Run | Summary |
| --- | --- |
| base | ℹ tests 2955, ℹ pass 2819, ℹ fail 11, ℹ cancelled 0, ℹ skipped 117, ℹ todo 8, ℹ duration_ms 1018773.012811 |
| final | ℹ tests 2970, ℹ pass 2834, ℹ fail 11, ℹ cancelled 0, ℹ skipped 117, ℹ todo 8, ℹ duration_ms 1055306.455989 |

New failures: **0**. Inherited final failures: **11**. Resolved failures: **0**.

**New failing names**

None.

**Inherited failing names**

- `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract`
- `all shipped VI/EN keys and text are complete and intact`
- `E10 every pinned Git, host or box input declares its environment contract`
- `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
- `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`
- `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
- `X0a all static shader targets exist`
- `every J11 CSS rule excludes the desktop HUD`
- `two generator runs produce byte-identical checked-in outputs`
- `tests/net/interior_lifecycle.test.mjs`
- `E3 scope: export and road-index contracts remain local`

**Resolved base failing names**

None.

Raw exact-name comparison is in `suite_comparison.json`; commands/stdout remain in tests_base.txt/tests_final.txt. An inherited failing name is not claimed as passing.

The first base suite began before the dependency tree was fully linked and
four test files failed to import sharp. The final tree has the preinstalled
server sharp; the same file/inode is now present in base (suite_dependency_parity.json).
A second complete base run with identical dependencies completed after
browser captures (2955 tests, 2819 pass, 11 fail, 117 skip, 8 TODO). The first log is retained as tests_base_first.txt; the final
comparison uses the verified repeat. The final Node summary completed; its
original waiting shell exited143 before writing an exit file, so tests_final.exit
records the inferred nonzero result and the complete raw log remains intact.

The command on both trees is:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs`.
An external equal-policy watchdog terminates a test child observed at least300s
with less than5 CPU seconds. The first base attempt's unchanged interior_lifecycle child hung for
>10minutes before the watchdog was attached; the fair repeat and final use the
same 300-second observation policy. Raw logs and watchdog events are
retained. This is a bounded execution comparison, not proof that that child passes.
No whole suite overlaps any Chromium run.

Water BFS is byte-identical, 5/5 (`water_base.txt`, `water_final.txt`). Brand scanning
retains the single inherited profile.js hit; no changed JS/MJS has a hit. The
unchanged checker was also called through `brandHits` for changed sources.

Properly served `node tools/diag.mjs --software --quality lite` completed within
the ten-minute bound on both trees, exit1. The matching final repeat and base
report the same missing committed `audit/herokit_keep_v1.json` fixture. Both
record74vehicles/10walkers with zero listed traffic invariant violations.
The first served final invocation additionally sampled zero traffic counters
and reported missing traffic; a focused repeat produced populated counters
and matched the base problem list. Both attempts are retained, so this is
problem-list parity on repeat, not a pixel/timing claim. An earlier unserved
base invocation failed with connection refused and is also retained.
See diag_{base,final}_served.txt, diag_final_recheck.txt and diag_comparison.json.

Diff allowlist: 20 paths, all permitted. The prohibited-file comparison is clean:
traffic/props/npc4/club_cosmetics/vehicles/main/light/E15 test bytes match noibo.
KNOWLEDGE changes are one appended `## XB7 (2026-11-06)` section, with the entire
base prefix preserved. No GLB, asset, dependency, symlink or forbidden path is staged.

## For DESIGN and owner handoff

- XD6 wet and lamp rows take precedence over XD1. XD1 lamp colours
  #ffb87b/#fff6ed/#E0150F conflict with XD6 #FFBF7A/#FFF4F1/#FF2A1A.
  XD6 tail also conflicts with E15's established emission: E15 remains unchanged.
- Contact height .25m/minIndirect .6 and underside exposure .2 are provisional
  (`provisional:true` in generated data). No shelter/umbrella data exists; wet
  applies to all actor cloth. Skin/hair/other borrow cloth_actor provisionally.
- Class rules without explicit design tokens (including shoe→rubber) remain
  provisional. Per-class dryTimeMul is ignored because wetness is one global value;
  XB4d owns drying. Fill emissive .085/env .85 is unchanged for DESIGN/XB10 review.
- Head class is based on the eight-bit seed only, not vehicle type/age. The mask
  realizes 154/256 rather than an exact continuous60%; XB4c and face colours agree.
- XB4H must register grid/cloud patches before first lit actor compilation, skip
  its prototype installer for isActorMaterial, and use headlampClassFor(aOpt seed)
  for pools. Instance accessors deliberately shadow a prototype installer. Warm
  all resulting actor programs through the host's existing warm-up route.
- XB4b owns ground decals for parked props/pedestrians/N1 NPCs lacking one. This
  patch only attenuates indirect diffuse near the soles. XB10 tunes the numbers.
- XH1 measures the T1 Standard path on real hardware. Lambert composition works
  as a tested escape path; whole-kit selection still needs the H1 owner switch.
  No frame/GPU cost conclusion is drawn from these CPU renders.

## Self-critique and still open

The wet response is measurable and restrained, with no geometry seams introduced.
The shared PBR path removes the kit phone/PC material discrepancy. The static
bench is intentionally small: one-pixel glass/sweep cores and six head ROI pixels
limit fine colour judgements. The neutral single-row scene cannot establish the
beauty of varied street reflections. Ground contact only dims indirect light;
it is weaker than a shaped ground shadow. Actor fill can still flatten night
contrast, and no new lamp illumination appears in game until XB4H installs it.
N1 cheap materials omit the source roughness/normal maps, so equal shader families
alone do not guarantee equal mean appearance. Real-GPU art-direction review and
XH1 cost remain necessary. No colour/intensity was invented to conceal those gaps.

The completed fair whole-suite comparison introduces no new failing test names. GO is still blocked by:

- **Acceptance 2:** unchanged E15 shader-interface fixture fails on both archive root and final r186 (56/57 A17+E15). No pin/assertion was weakened.
- **Acceptance 5, programs:** PC226→230 and phone181→185, both **+4**, over the +1 limit. Snapshot comparison identifies exactly four screen-target kit programs compiled twice, differing only in the XB7 profile suffix: fallback T2 before `__hp.gfx.profile` exists, then T3 on PC / T2M on phone. The four variants are kit_veh with and without shirts, kit_props_ped and kit_traffic_walk. `program_profile_duplicates.json` preserves IDs/profile pairs. This is a demonstrated initialization/profile-key issue; no unverified last-minute runtime change is included. Install the intended profile before first actor warm/compile in the owner integration, then repeat this gate.
- **Acceptance 5, wet street ROI:** no naturally encountered C5 traffic walkers project into the recorded views. The extra controlled probe copied zero shirt/instance-colour inputs from an inactive/interleaved source; its nearly unchanged luminance is not a valid cloth acceptance measurement. Preserve it as a failed QA attempt, not proof of passing or failing the wet formula. A valid coloured pedestrian ROI in the actual street is still required.
- **N1 appearance:** PC↔phone mean-colour ΔE improves slightly only in rain; noon/night worsen. The cheap path discards roughness/normal detail maps, while tier/profile lighting and shadows differ; one shader family alone does not equalize the appearance. These measurements and image crops require DESIGN/real-GPU review.

Optional bench E was not rendered. Bench D was rendered and passed256/256, with a one-pixel core limitation. All four requested final golden runs, the three N1 closeups on both renders, and bench C are complete. No in-game light layer is present before XB4H, as expected. Host XH1 still owns GPU cost and art direction. The Lambert escape path composes in tests; choosing it for the whole kit requires the owner hook policy switch already described above.

STATUS: PARTIAL: commits 1–4 and H1–H3 delivered and verified; docs/evidence complete; left: profile-before-warm program duplication, valid C5 wet-cloth ROI, N1 profile appearance review, inherited E15 strict gate and host GPU review
