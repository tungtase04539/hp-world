# GFX2FIXa — vegetation drawing in the approved gfx2 look

Local result: **NO-GO**. The demonstrated tree draw failure is corrected and the focused native GPU regression is green. The unchanged vegetation allocations are exceeded, and the whole-scene OFF resource digest differs. No `GFX2FIXa_FIX: PASS` provide is issued. Gate B owner approval and GFX2FIX's strict all-flags 96-image rerun remain pending.

## Identity and scope

- Branch: `mac/GFX2FIXa`; clean dispatch HEAD/base: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. No comparison against the stale local noibo ref.
- Implementation commit: 497908017613478bf6cb361562ce0d556d1fc40e.
- Host: native arm64 macOS 27.2, Node v24.22.2. Real Chromium/ANGLE Metal, Apple M5 Ultra, through the supplied gpulock. No software-renderer evidence.
- Asset pin: `0120be106238e95d8db230ce960061a1defa15ec`; exact local Git archive: 2,798 files (1,399 full, 1,399 lite), 1,648,302,708 bytes. Restored into ignored paths in both trees; no full-to-lite substitution, download or install.
- Isolated control: `E/base-control`, a full archive of BASE with unchanged tracked source; only the new test/fixture overlay was used for the red test. Phone captures are Chromium mobile emulation on this Mac, not a physical-phone performance certificate. Initial clean status/source SHA256: `E/initial.json`; restoration: `E/assets-restored.json`.
- Runtime change: only `js/gfx/veg/leaf_light.js` (one of the five permitted runtime files). Tests: `tests/gfx_gfx2fixa_draw.test.mjs` and `tests/fixtures/gfx2fixa/draw_probe.mjs`. This report is the fourth permitted file.
- Read `CLAUDE.md`, XB6/X0d/GSAMP knowledge, `docs/gfx/XB6.md`, `XB4H_HOOKS.md`, `render_core.md`, the attached preview report, selected manifests and C1–C8 contact sheets. Preview inputs are `preview2-new-*`; strict failed `new-*` inputs are not treated as acceptance.

`E` means `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXa`. No push, deploy, release, package install, credentials access, child agents, shared-port cleanup or edits to other owners' runtime files. Activities, Board host API v1 and fishing/kite hold code are untouched. gfx2 remains OFF by default; this family remains independent of RGBUILD2/release 1.

## Demonstrated cause and correction

BASE T3 at C1/C2/C6/C7 has visible near/impostor groups, nonzero instances, uploaded `aSeason`, finite bounds and linked colour programs. Every sampled tree colour draw at those views reports GL error 1282. The T1 controls draw without it. The C1 source roster has 8,495 trees and matches final exactly, including positions/species.

The first invalid state crosses two real owners: `js/gfx/shadow/cache.js:190` assigns an RGBA packed target to `sun.shadow.map`; the native light uniform chooses `map.depthTexture || map.texture` at `lib/three.module.js:8562`. BASE leaf transmission at `js/gfx/veg/leaf_light.js:7` still reads `directionalShadowMap[0]` as `SAMPLER_2D_SHADOW`. Linked tree programs have **11 ACTIVE samplers**, below the fragment cap 16, vertex cap 16 and combined cap 32. The comparison sampler's binding is incompatible with the packed colour map. Program linking and successful packed depth rendering did not validate this colour draw.

The fix uses the packed owner's `gfx4b_shadow()` for transmission when its actual composed patch defines `gfx4b_SUN_INDEX`. Veg-only retains the native comparison path. T1 wrap, T2M sun transmission and T0 off modes stay intact. Corrected full T3 tree programs have **10 ACTIVE samplers**, real nonzero colour/ID fragments and zero recorded vegetation draw errors in ordinary target views. No sampler-cap table, shadow allocation, tree position/species, LOD radius, geometry, alpha coverage, batching, visibility or error reporting was changed. `xb4_install.js` is untouched.

Evidence chain with hashes: `E/root-cause.json`; linked sources/keys/attributes/sampler types, units, bound targets and caps: `base-T3-C1.json`, `final-T3-C1.json`, the other target-view JSONs, and the native regression JSONs. The later BASE look probes include actual texture level formats/layers/mips on the bound units. The pre-edit linked-depth source/key dump was incomplete; complete real packed-depth evidence was subsequently collected from unchanged BASE. This workflow timing gap is explicit in self-review.

## Red / green behavior

The new regression was added before the runtime edit and overlaid onto intact BASE. It fails at the named assertion:

```text
T3: composed vegetation colour draw must not raise GL_INVALID_OPERATION
actual [1282, 1282, 1282]; expected []
```

`E/red-base.log` preserves the first intended red; `E/regression-red-current.log` repeats it with the final committed test/fixture. Failures are the target assertion, with successful imports and real hardware drawing.

The current committed regression repeats the same red at `E/regression-red-current.log` (exit 1), then final plain and preloaded runs pass with zero failures/skips: `E/focused-plain.log`, `E/focused-preload.log`, their `.result.json` command/exit records, and `E/gates-plain/`, `E/gates-preload/` GPU details. The test builds real procedural trees, awaits their actual installer readiness, installs the real packed cache and material-patch bridge, renders colour and depth, checks ACTIVE uniforms, measures canopy pixels, crosses near/impostor radii and restores the context. T3 packed/native controls retain the same source records and ID coverage through LOD transitions. Restored **unmodified colour** draws and ID coverage are checked separately.

An early selector/focused attempt hit the old 180-second GPU wait while this job's capture held its lease. The final test allows the shared-host wait and passes; that earlier scheduling failure is retained, not counted as a final code failure.

## Captures, parity and unresolved integration

- `E/matrix/manifest.json`: 48 retained target/season/high/re-entry shots across T3/T1 × full `gfx2=1`/veg-only. Every ordinary shot has nonzero canopy ID fragments and corresponding unmodified colour PNGs; target canopy counts range 17,098–186,446.
- `E/extra/manifest.json`: explicit C7 summer/winter **night** views and a five-position world-camera LOD sequence for both profiles and both flag modes. The standard C7 variants are both 08:30 seasonal controls, so they are not labelled night.
- `E/base-look/manifest.json`: matched BASE full-look controls, including already-visible T1 controls. `E/t1-control.json` retains identical T1 full-look program digests and unmasked C2/C6 pixel differences (33–5,196 pixels); their cause is not attributed here. C1/C7 pairs are exact. `E/crops.json` and `E/gallery/index.html` preserve all 16 native crop pairs as verified, unaltered RGBA subsets. `E/controls/manifest.json` preserves C3/C4/C5/C8 colour/mood controls and their original warnings.
- The ID pass is E-only, uses the original geometry/alpha/season/LOD deformation and the real scene depth, and is captured separately from colour. It does not replace production geometry. Native provider clocks remain live; reduced motion and fixed visual shader phases stabilize captures.
- OFF **all 16** BASE/final view pairs: decoded RGBA identical, **0 differing pixels**, no tolerance or pixel mask; both A/A controls are also exact. Actual vegetation program/geometry digests match for every pair. `E/off-parity.json`, raw PNGs/JSONs under `E/off/`, and independent six-material Node shader/key/uniform plus geometry checks (`off-shader-*.json`, `off-geometry.json`) retain proof.
- Whole-scene OFF resource digests fail exact equality. Example C1 T3: texture and RT bytes match; final has five additional ARRAY_BUFFER allocations (15,200 ×2; 60,800; 243,200; 45,600), total **380,000 bytes**. Measured vegetation texture bytes and CPU geometry bytes match all 16 pairs. The whole-scene discrepancy remains OPEN; pixels are not used to waive resource parity.
- Default/no-parameter BASE/final pairs: `E/defaults-parity.json` and `E/defaults/`. The default set is not pixel-identical: T3 C7-main differs by 15 pixels; the other 15 pairs and every A/A pair are exact. Default program digests differ while geometry/resource digests match. `E/defaults-parity.json` retains every comparison. The earlier draft/update incorrectly described this set as exact; that claim is withdrawn. No default captures were rerendered to retry until green. Explicit `gfx2=0` remains the 16/16 exact OFF parity result.
- T3 tree restoration has nonzero direct ID fragments; T1 full-look scene restoration encounters a null CPU geometry buffer failure in `lib/three.module.js` via packed shadow rendering. These wider scene failures and street readiness/budget failures remain failures in the manifests. Focused real-tree context restoration passes. The wider failure was not reproduced on BASE and is not labelled base/env. This report does not certify whole-scene restoration or final all-flags readiness.

## Resource allocation and timing — APPROACH

Authoritative final census: `E/budgets.json` and `E/census-native/`. It selects T0/T1/T2M/T2/T3 by actual QA TIER/profile, keeps normal application visibility, and uses native provider clocks. Earlier golden-camera census data is retained under `E/census/` as capture-condition diagnostics. The final budget values below are from `mode=census-native`; the initial golden-camera capture census is retained separately in `budgets-capture-conditions.json`. The first native census overestimated compressed immutable texture storage; its raw data is retained in `census-native-initial-estimator/`. The final helper uses the unchanged repository block definitions (ETC/ASTC/BC, per-mip block rounding and layers/faces), and the corrected native census is authoritative. Outside-rendered-frame transition submissions are counted explicitly as separate measured batches.

GL allocation instrumentation records texture internal format, dimensions, layers, mip levels, renderbuffer/MSAA storage and geometry buffers, counting shared GL objects once. Texture, geometry and RT bytes are separate; unknown texture count is zero. Draw accounting includes main, all observed shadow passes and post, with correlated per-frame vegetation totals and per-peak source view/frame links. No budget increase, object hiding or LOD-radius reduction is used to fit the allocation. `BUDGET`/`SHARES` are unchanged; T0 has no vegetation share row.

| Profile / tier | Veg calls / limit | Veg triangles / limit | Whole peak MiB | Native frame p50 / p95 ms | Local allocation |
| --- | ---: | ---: | ---: | ---: | --- |
| T0 / 0 | no share row | no share row | 500.444 | 53.50 / 76.30 | N/A |
| T1 / 1 | 23 / 18 | 105,012 / 100,000 | 450.540 | 59.90 / 72.70 | FAIL |
| T2M / 1 | 39 / 26 | 200,890 / 180,000 | 496.732 | 61.40 / 76.00 | FAIL |
| T2 / 2 | 69 / 50 | 1,201,108 / 400,000 | 1341.342 | 82.50 / 136.10 | FAIL |
| T3 / 3 | 93 / 65 | 1,603,810 / 600,000 | 1499.640 | 87.10 / 129.60 | FAIL |

These allocation failures block this part's GO even if inherited. `E/budgets.json` keeps other-owner whole-profile overruns OPEN; no inherited-overage waiver and no whole-profile certification. CPU submission timing is available and instrumented; GPU timer extension availability is logged, with GPU timing null where no valid query sample was collected. Native frame timings are advisory under APPROACH, not a performance claim or GO blocker.

## Validation and selected regression

Selector FULL was requested because 58 census consumers read the new fixture. **SELECTOR_FULL_SKIPPED**: task forbids the full suite. The supplied selector's dependency reach and stem rules reconstruct all **592** pre-escalation impacted tests; its supported `--files-from` interface selects **627** files, omitting none of that set. Plans: `E/selection.json`, `pre-escalation.json`, `selection-explicit.json`.

```sh
dl 5400 node "$SELECTOR" --base 3ffc31524afddd9e4c6c9794f22722c3879ac5a1 --json --no-cache
dl 7200 node "$SELECTOR" --base 3ffc31524afddd9e4c6c9794f22722c3879ac5a1 --files-from "$E/pre-escalation.txt" --run --no-cache --concurrency 1
```

Literal selector result:

```text
TEST_SELECT pass=7248 fail=36 files=627 ms=6360153 skip=34
Follow-up: TEST_SELECT pass=875 fail=14 files=56 ms=626732 skip=18
```

The selector's existing browser tests run headless as selected. Darwin quarantine lines are preserved as base/env. Final changed-file follow-up selection and exact inherited-failure comparisons are recorded in E. Existing I1e's `/proc` ENOENT reproduces on BASE by the same command/test name. After its final case, only its two verified descendants were terminated; PID ancestry to this session's own selector shell and cwd inside the worktree were rechecked before signalling. Original failures and all remaining selection were retained (`selector-fixture-cleanup.json`, `selector-process-final-inspection.json`, `base-i1e.result.json`). Other Linux-only NX75 supervisor and release-guard failures are compared on pristine BASE, not waived as code successes. The follow-up emits `TEST_SELECT pass=875 fail=14 files=56 ms=626732 skip=18` (57 selected, one Darwin quarantine); the new regression passes. An initial NX77 process-ownership sampling assertion is not reproduced on pristine BASE, and a final full-file rerun passes; it is retained as a transient, not labelled base/env. Exact test names, normalized environmental signatures and raw before/after excerpts are in `E/failure-comparison.json`.

Required diagnostics pass: full and lite `tools/diag.mjs` on an owned loopback ephemeral server (exit 0 each); `tools/waterbfs.mjs` (exit 0); `tools/ci_brand_grep.mjs` (exit 0, zero brand/content hits). Command/exit evidence: `E/diag-final-*.result.json`, `waterbfs.log`, `brand-final.log`. A configured Git hooks path is outside authorized roots; it was not read/executed. Commits use an E-only empty hooks directory after required checks. Every long command has an E-only deadline; selector commands have at least 90 minutes. No full suite was run.

## Test oracles updated

None. Existing assertions were not weakened or deleted.

## Incidental

None. Only permitted files are committed. The required water BFS diagnostic's generated image and restored ignored assets are task artifacts, not source edits.

## Handoff, rollback and self-review

GFX2FIXc can integrate bloom/lighting in `xb4_install.js` without a conflict from this job. Keep packed direct-light and leaf-transmission visibility on the same owner and retain the real linked-draw regression. GFX2FIXd receives the unchanged street failures; wider context/CPU buffer restoration and whole-scene resource variance remain OPEN. GFX2FIX owns the final strict 96-image rerun and whole-profile budgets.

Rollback: revert the implementation commit recorded above; asset pins, flags/defaults and other runtime owners are unchanged. `E/self_review.md` maps every acceptance to PASS/FAIL/NOT RUN with command/exit/evidence. `E/part.json` uses `hp.gfx2fix-part/1`; evidence hashes are in the part records and `E/evidence-sha256.json`. Scope, REQUIRES, Provides, brand grep, diff checks/stat, tracked/untracked paths and final commit receipt are included there.

## GFX2FIXa (2026-11-14)

Append-ready knowledge: successful linking, valid instance counts and a successfully rendered packed shadow cache do not prove a vegetation colour draw. A native comparison sampler cannot consume an RGBA packed map. Inspect ACTIVE uniforms and actual bindings, then prove fragments with real composed hooks and unmodified colour. Route leaf transmission through the shadow owner's existing visibility function, preserve native veg-only behavior, and verify OFF bytes independently. Restore visible trees without treating inherited allocation overruns or unrelated whole-scene failures as a local budget waiver. KNOWLEDGE.md is intentionally read-only for this job.

STATUS: NO-GO: vegetation exceeds unchanged call/triangle allocations; whole-scene OFF resource digest parity is unresolved.
