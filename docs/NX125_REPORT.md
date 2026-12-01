# NX125 / NYAdc — THCS Ngô Quyền and THCS Trần Phú

Two independent school builders and their private helper are ready for atomic registration by NYAf/NX142. Production registry/index, world, assets and the shared kit are unchanged. All job evidence is under `/Users/macstudio/hp-world-work/jobs-out/NYAdc` (`OUT` below). This report is also copied there as `NYAd_REPORT.md` and `NYAdc_REPORT.md` after final acceptance.

## Immutable inputs and measurement

- Saved dispatch HEAD and every comparison base: `9dbfd2be83dc934bc32eee0ee7d57a650f24f68f`. The local moving base ref was never used.
- Supplied `NYAd-in.tar` SHA-256: `e2825266dd837fcf12092288f1a3e1279c30779f0bb38c7a62c2c851b662be01`. Member paths/types were inspected before extracting only this tar to `OUT/input/NYAd-in`; `input-members.txt`, `input-sha256.txt` and A1 logs retain the checks.
- Read `CLAUDE.md`, relevant procedural-landmark, suppression, material, native-GPU and visual-QA handbook entries, plus attached FACTS/SOURCE_EXCERPTS/CONTRACT. Scope-specific lessons are appended below rather than editing the read-only handbook.
- Normalized LF source anchors: `  function schoolCompound(key, label) {` through the complete `schoolCompound('thcstp', 'THCS TRẦN PHÚ');` call, including both school calls. SHA-256: `af7b969c18d29b87d7691f2435c0015eeb29d787fa7c99abc4a1cfe086421eb7`.
- Before any builder edit, the real Mac browser measured each school’s own scene scope at T3 and T1. `gpu/prebuild/` retains those observations. The successful complete acceptance replays the immutable base and the candidate in one browser lifetime. The page-route hook requires the exact single needle `world.freezeStatic(!WEAK_GPU);` and throws if absent. Node’s world stub is never used as a legacy geometry measurement.
- The live removable scope is **188 triangles / 7 calls for each school at both tiers**, below the dispatch analysed maxima 284/252. Each consists of two named 64-triangle classroom/roof meshes plus five 12-triangle gate/fence meshes. The first probe exposed the difference from the analysed assumptions; the test literals use the stricter actual measurement without changing BASE. Source/tool hashes, route sources, raw per-mesh rows and renderer are in `gpu/base-source.json`, `legacy-T*.json`, `tool-hashes.json` and the GPU log.

## Layout and worker contracts

Ngô Quyền has a three-storey western teaching bar, a two-storey southern wing, an eastern hipped wing and a slim gabled teaching wing in the polygon’s northern arm. Trần Phú has a broad three-storey rear hipped bar, a flat-roof western wing, a staggered eastern hipped wing and a low flat-roof annex at the eastern kink. Their shutter/corridor canvas facades and roof arrangements differ after removing origin, heading and title.

Each wing is fitted to cross-sections of its real concave `k.poly`; neither school substitutes its OBB for the site boundary. `k.obb` supplies the frame, and `LM_FACE` preserves the street heading. Vertex, triangle-interior, solid-edge and walking-route tests pass with maximum measured outside distance 0 m. Four separate teaching solids and two low fence solids leave the central court open. Gate opening is 7.9 m between post faces, with 3.3 m clear height under the name lintel. Eighteen access samples connect the gate into the yard. The existing canvas sign helper writes only the full real school name; both Vietnamese names and diacritics were inspected in native GPU images.

Both modules export named `build(k)` and default `{build,suppress}`, with strict identity. All imports are static relative paths; the only index import is the safe `obbOf` binding, called lazily for suppression. No top-level coordinate calculation, kit modification, registration, new assets or callback is added. Builds use real `k.builder`, `k.solid`, `k.collider` and `k.plant` queues and return plain serializable layout/budget data. Null roadNet works. The fixed road sets contain 1,105/1,425 samples, including a 3.2 m clearance cross per candidate, independent of returned road values. The actual module worker resolves its query retry and publishes both schools without local fallback.

### Complete suppression and retained inventory for NYAf

| Item, per school | Action |
| --- | --- |
| Exact name `lm_<key>` | Remove both old material meshes, 128 triangles / 2 calls |
| Unnamed gate Group | Remove only matching position, heading, scale, all five box dimensions and child transforms; 60 triangles / 5 calls |
| Two original post circles, radius 0.6 | Disable once; queue two replacement circles at the same positions |
| Legacy lmMasses/lmSolids for this key | `masses:'all'`; actual browser removes 8 of each and installs 6 proc solids |
| Original pole and animated flag | Keep 26 triangles / 2 calls, one radius-0.3 pole collider and the original live updater |
| Existing park trees | Keep both planted candidates at each school in both tiers; all five candidate points remain exclusion points |
| Neighbors and `lmp_*` objects | Keep; no radius/prefix suppression |

The complete recipe includes `names`, `groups`, `circles`, `masses`; it safely overrides TARGETS.legacy’s shallow merge. Tests execute the actual production suppressor and early installPlan by source anchors. Browser performance entries show one plan installation per school; removal counts are `{masses:8,solids:8,colliders:2,objects:3}`. Each final site has exactly one original pole circle and one new circle at each post. World updater count stays 19 on base and candidate.

## Clarified budget ledger

The structural cap applies to building and gate geometry only. Every new flame tree explicitly uses `variant:0, exact:1`; real kit 4 is exactly 1,056 triangles at T3 and 562 at T1. Default variant selection could choose the larger 1,094/596 variant, which the GPU assertion detected and the implementation now excludes.

| School | Tier | Removed building/gate tris / calls | New building/gate tris / calls | Kept flag/pole tris / calls | New trees | Tree triangles |
| --- | --- | --- | --- | --- | --- | --- |
| thcsnq | 3 | 188 / 7 | 108 / 4 | 26 / 2 | 2 | 2,112 |
| thcsnq | 1 | 188 / 7 | 108 / 4 | 26 / 2 | 2 | 1,124 |
| thcstp | 3 | 188 / 7 | 100 / 4 | 26 / 2 | 2 | 2,112 |
| thcstp | 1 | 188 / 7 | 100 / 4 | 26 / 2 | 2 | 1,124 |

Each school independently passes its own measured and analysed structural caps and the two-tree cap. Trees are at least 4 m from **all five** legacy UV/hash candidates, including skipped candidates; that calculation uses kit hash2, not landmarkHit. They also avoid roads, building/fence solids, the pole, access route and each other. Site/collision/tree positions and local geometry hashes match between tiers.

NYAf must reserve **4,432 T3 / 2,456 T1** group triangles for both builders plus their four vegetation instances: 208 structural + 4,224/2,248 trees. Starting headroom 26,704/11,673 leaves **22,272/9,217**. The registered reference totals would become 277,728/300,000 and 120,783/130,000. Old school geometry is outside that registered reference ledger; it is not subtracted from this headroom charge.

Whole-world change against the measured removed scope is **+4,056 T3 / +2,080 T1 triangles**: new structure + trees − 376 removed structure. Structural calls alone fall 14→8 before freeze. Vegetation uses the existing instancing system; no unmeasured tree draw-call credit or claim of whole-world net zero is made. Retained flag/pole/vegetation/neighbors provide no removal credit.

### XB9 handoff

| Custom bucket for each school | Existing exclusion enum |
| --- | --- |
| `thcsnq:school_facade`, `thcstp:school_facade` | `uv-authored` |
| `thcsnq:school_sign`, `thcstp:school_sign` | `sign` |

`kit:stucco` and `kit:tileFR` reuse existing mappings. NYAf should add the two module age entries `{provisional:true,value:0.5}` and the four exclusions above, together with both registry/TARGETS entries atomically. No mapping row is added by this job. Conversion tests preserve the custom buffers when no mapping is selected.

## Verification and evidence

- A1 input manifest and pinned-base REQUIRES checks: pass. Negative new-file gates apply to BASE only. Trusted dependency/log admission belongs to the host’s precheck; the supplied checker explicitly distinguishes it from snapshot checks.
- A2 exact command before implementation: exit 1, both absent school imports fail; retained in `logs/A2-base-red.log` and `.tap`. The same exact command after implementation passes 5/5, no skips/TODOs (`logs/A2-green.log`, `.tap`). Fresh HP_TIER=3/1 children test finite/unit-normal/index-valid buffers, independent deterministic contexts, source anchors, triangle interiors, concave solids, usable access, exact suppression, original installer, fixed road queries, sign canvas text, material conversion, per-school caps, variant/tree ledger and cross-tier stability.
- A3 bounded gpulock entry: native arm64 Chromium, ANGLE Metal on M5 Ultra, T3 and T1 verified from the live game; software renderers rejected. One browser process covers both immutable-base tiers, base diagnostics, both candidate tiers, self renders, contextual street/yard/aerial views, June tree reference, original diag and original tour. See `gpu/launch.json`, `GPU_COMPLETE`, `acceptance-source.mjs` and camera JSON files.
- Temporary evidence-only ESM launcher adapter returns the same browser/page to unmodified `tools/diag.mjs` and `tools/tour.mjs`; outer finally closes the browser/server and releases the GPU lease. Original tool SHA hashes and their real exit statuses are retained. The actual production early worker plan path is exercised through evidence-only registry/TARGETS response overrides; checked-in registration remains unchanged.
- Waterbfs: all five destinations reachable; log and debug PNG are under OUT. Stock lm_check: T3 273,296/300,000 and T1 118,327/130,000 pass. These stock totals intentionally exclude the unregistered new modules; their real makeCtx checks and integrated worker budgets are reported separately above.
- Visual review covers all school shots plus both complete 27-image original tours through retained full images and four contact sheets. Dedicated street views make both school names readable at T1 (and thcsnq street at T3); at T3 six of the eight contextual frames (both aerials, both tree views, thcstp street and yard) captured blank — a streaming/fog capture-timing artifact (same cameras render at T1, geometry hashes/ledger identical across tiers), so thcstp at T3 was not seen in context and NYAf's T3 day/night/far GPU gate must cover thcstp and thcsnq in context; tree reference views show red flame flowers using the game’s date/season controls. Original tour camera selection sometimes sees neighbors/vegetation instead of the school gate; those outputs remain unmodified. Self renders show all structural wings/gates, with no duplicate flag. They omit preserved world vegetation/flags by design; contextual views include them.
- Resource/diagnostic limits: the Mac’s unchanged base also has missing pre-existing character/statue/horizon/audio resources. The faithful adapter records console errors and HTTP paths; original diag/tour statuses and base controls are retained, rather than relabelled zero-error passes. No owned school module, texture asset or request fails. These observations do not certify complete production asset delivery, physical phone performance, frame-time improvement or whole-city visual parity.
- A4 final native selector (byte-identical to the attached selector): `TEST_SELECT pass=776 fail=19 files=73 ms=640715 skip=11`. Plan: `full=false`, 73/1329 files, five changed paths, exact pinned BASE. All 19 remaining failures reproduce by exact name on a pristine BASE view (clean index/worktree, HEAD equal to the saved pin), with the same inherited census, Linux supervisor, release-plan and fixture problems. Evidence: `base-comparison.json`, `base-view-pristine.json`, `logs/base-cpu-by-name.tap` (13 failures), `logs/base-pages-by-name.tap` (6 failures). Classify all 19 as **base/env** under the Mac rule. The initial attached-selector run had two additional owned import-harness failures; the test now registers the existing loader before export imports, and both exact A2 and plain-selector invocation pass 5/5. No test assertion or file owned by another job was changed. The Linux I1e fixture needed bounded cleanup of its own dummy processes; bounds, identities and cleanup logs are retained. No full suite was run.
- A5: all five Provides patterns, exact five-file allowlist, changed-file brand scans and whitespace checks pass. The 19 audited read-only source files match BASE byte for byte. `OUT/self_review.md` maps every task/acceptance item to evidence. Completed files are committed only on `mac/NYAdc`; the resulting commit is recorded in `OUT/commit.txt`. No push or deployment is performed.

## Append-ready handbook lessons

1. Measure a legacy scope before freeze in the actual browser: Node imports world.js through a stub, static constructor counts can exceed the live removable mesh scope, and retained poles/flags/tree instances cannot be credited.
2. A vegetation species has multiple geometry variants. Pin `phuong` variant 0 when reserving 1,056/562 triangles; species alone does not enforce that budget. Assert the actual browser record’s kit and triangle count.
3. A worker’s road queries must be fixed before inspecting returned values. Sample all canopy clearance offsets up front so its one retry is sufficient.
4. Suppression of a named material mesh is separate from an unnamed gate Group and its circles. Declare both full inventories, reject named/lmp groups and preserve the flag’s original updater/collider.
5. A successful capture command does not establish visibility. Inspect dedicated school views as well as the original tour, retain blocked first viewpoints, and record inherited HTTP failures separately from school geometry acceptance.

6. Nested selector groups do not preload the browser import map. A self-contained landmark test must register the existing Node loader before its first builder import, while leaving the explicit native GPU entry free of the world stub.

Owner follow-up is NYAf’s atomic registration and mapping/headroom accounting above. No owner decision or gameplay number was introduced here.

STATUS: GO
