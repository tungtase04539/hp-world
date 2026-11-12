# NQ19 — đồng phục học sinh cho nq2011

Base/source: `8bc151bf8ae184c27e4b060f616c941b47938145`; branch `mac/NQ19`. Native Apple Silicon/macOS, Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ19`. Source/test freeze is recorded in `frozen-source.json`; no shared source, census allowance or i18n baseline was changed.

The uniform implementation and its requested tests work, but this deliverable is **NO-GO**. The read-only N1 API cannot expose an already active club badge for restoration when no club update arrives during school wear. The publication text-flow scanner also rejects the required NFC canvas normalization. The two required binding input files are absent at their supplied paths. These are separate from inherited Mac/base test failures.

## Binding inputs and contracts

`CLAUDE.md` and the relevant `KNOWLEDGE.md` entries on N1 garments, RELB shared geometry, E10 census, i18n and r186 patches were read. All 11 REQUIRES and the REQUIRES_NOT gate passed against the pinned base with RegExp flag `m`; see `requires.json`. The checkout HEAD matched BASE before edits.

The supplied `/Users/macstudio/hp-world-work/jobs-out/NQ2011/DESIGN_1211.md` and `/Users/macstudio/hp-world-work/phaseD/jobs/NX242.md` do not exist. There was no checkout copy under docs/phaseD. The full task message guided implementation, but DESIGN §2/§6 and the exact referenced deadline-helper bytes could not be read. `deadline.mjs` is an evidence-only fallback that bounds commands and checks fresh ancestry plus an owned cwd before signalling descendants. No claim of reading the missing design is made.

All four pinned GLB objects passed `git cat-file -e` at ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec`: male/female in assets/ and assets_lite/. `bone-classes.json` records their hashes and bone names. The before-edit scanner census and decisions are in `census.txt`.

## API and behavior

- `content/nq/uniform.json` contains only badge/toggle VI/EN pairs and four hex colours. Both badge languages name the school; painting always uses VI, aria uses EN.
- `drawUniformBadge(ctx,text,{w=256,h=96})` normalizes NFC and draws one rounded rectangle, border and shrink-to-fit text with a fixed system font stack, a maximum 28 px font and at least 1.6 em of vertical space. It resets drawing state inside save/restore. `uniformBadgeCanvas(text,{makeCanvas})` creates the 256×96 labelled canvas. There is no SVG text, icon, logo, motto or emblem.
- `applyNqUniform(root,{texture,colors})` returns an idempotent undo with diagnostic `stats()`. Each SkinnedMesh material is cloned, prior onBeforeCompile/cache behavior is chained, and the key gets `-nq-uniform-v1`. A fixed GLSL capacity of 64 permits program reuse; each uploaded float array has exactly skeleton.bones.length elements. More than 64 bones skips and records that mesh. Skin indices/weights are read only under USE_SKINNING. Bind-pose coordinates place the patch on positive X (the wearer's left), and the normal/front-depth tests exclude the back.
- `createNqUniform({rig,getRole,getPlayer,inSchool,storage,makeCanvas})` exposes tick, wear, remove, isWorn, setPreference, preference, stats and dispose. tick samples at most once per 0.25 seconds, without catch-up bursts. Only student/alumni, inside school, on foot, preference on can wear it. The `hp3d.nq.uniform.v1` JSON preference defaults on and tolerates storage/JSON errors. There is one CanvasTexture while worn, disposed on removal. It owns no listener or timer.
- Root, geometry, skeleton and material replacements are sampled and reconciled; detached meshes release their clones. Undo preserves a newer mesh material owner, including a changed array slot, and restores untouched material identities exactly. Geometry, every attribute/array, index, UVs and skeleton stay identical.

N1 full/lite male/female all have the same 24-name palette: upper = Spine/Spine01/Spine02, Left/RightShoulder, Left/RightArm and Left/RightForeArm (9); lower = Hips, Left/RightUpLeg and Left/RightLeg (5). The 10 hand/neck/head/foot/toe bones are excluded. The procedural palette maps torso, armL/R, foreL/R to upper, hips, legL/R, shinL/R to lower, and excludes head. Namespace prefixes are tolerated. No clubCloth or other geometry attribute is added.

## Club precedence and blocking boundary

During wear, only the injected rig instance setter is wrapped. The original receives null before NQ materials are cloned, subsequent badge updates are remembered while the original continues receiving null, and remove/dispose restores the exact original method and calls it with the latest observed badge. A procedural rig with no setter receives no wrapper. Club-marked materials are refused by direct apply, so NQ never stacks over club shaders.

The required A → wear → B while worn → remove case passes with calls `[A,null,null,B]` and final club B. However, A → wear → no update → remove has final null: the controller never receives A. `club-initial-gap.log` is a concrete failing witness. `js/n1_character.js:505` keeps clubBadge private and `:507` only accepts a setter argument. Resolving this needs a reviewed getter at **js/n1_character.js:505–507**, or an explicitly extended injected badge-state contract owned by NQ13. That shared boundary is read-only in NQ19; it was not changed. This unresolved behavior forbids GO.

The final direct `checkContent(file, releaseText(file,source).out, rules, source)` check returns two **new owned publication errors** in uniform_badge.js (fillText at line 35 and forwarding call at line 45): “Unsupported call in text flow”. Both other new runtime files are clean. `changed-publication.json` preserves them. **tools/source_text_context.mjs:327** rejects the required String/NFC call in text flow; its canvas forwarding analysis at **:416–423/:460** propagates the rejection. Supporting this legitimate normalized cosmetic text requires reviewed shared scanner admission. No scanner/allowance was changed or evaded. These errors are not labelled base/env, even though the broad pre-commit HEAD publication tests also have inherited failures.

The publication include list at **tools/pages_manifest.json:3** selects the two JS modules but omits `content/nq/uniform.json`; see `changed-publication-paths.json` and `changed-publication-refs.json`. This catalog must be admitted by the shared manifest when NQ13 wires the module. The currently unreachable default-off modules do not yet produce a reachable missing-ref error, and no publication-readiness claim is made. The manifest remains read-only.

## Native Metal render

All render gates pass on `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The uncommitted `shot/uniform_shot.mjs` serves the checkout on a loopback ephemeral port, holds gpulock only around Chrome, and requests ANGLE Metal. The page uses the four exact pinned legacy N1 blobs; its buffer-loader seam rejects optional newer shared profiles before network I/O so the existing N1 fallback is used without HTTP errors. This is a pinned N1 comparison, not a claim about the newer shared-body wardrobe profile.

There are 16 front/back 1000×800 PNGs plus two 3× badge close-ups (18 total) in `shots/`. Each gender × T1/T3 has base/uniform front/back. The TIER field is read from device.js; no renderer string is spoofed. Every row has zero console/page errors.

| Gender | TIER | Calls base/uniform | Triangles base/uniform | Geometries base/uniform | Programs base/uniform/removed | Textures base/uniform/removed | Torso lum | Torso max−min | Thigh B−R | Thigh lum |
| --- | ---: | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| male | 1 | 2/2 | 14914/14914 | 2/2 | 4/6/4 | 3/4/3 | 0.8869 | 0.0015 | 0.1817 | 0.1295 |
| male | 3 | 2/2 | 29914/29914 | 2/2 | 4/6/4 | 6/7/6 | 0.8809 | 0.0015 | 0.1584 | 0.1446 |
| female | 1 | 2/2 | 14914/14914 | 2/2 | 4/6/4 | 3/4/3 | 0.9278 | 0.0009 | 0.1954 | 0.1294 |
| female | 3 | 2/2 | 29914/29914 | 2/2 | 4/6/4 | 6/7/6 | 0.9440 | 0.0022 | 0.1698 | 0.1458 |

Both independent readbacks per case pass the absolute gates: torso luminance ≥0.65, channel spread ≤0.12; thigh B−R ≥0.05 and luminance ≤0.40. No calibration or colour/light retuning was needed. Calls/triangles/geometries remain exact; one badge texture is added and released. Programs rise by 2, equal to the measured 2 distinct base skinned material variants (the compiled procedural fallback and N1 body), and return to baseline on remove.

Badge pixel SHA-256 is `3176722771a76d57368be8859741ec7c09eb5e317edbb19aa747fb5b7669101c` on each repeated draw in the same page. The font is `600 28px system-ui, -apple-system, sans-serif`; accented versus plain school text differs in 108 pixels above the measured x-height (minimum 20). The 3× badge shows both stacked marks. Front/back and lite screenshots were visually reviewed; the patch is on the left chest and absent from the back. Full raw metrics and shot names are in `render.json`.

## Verification

`base-red.tap` runs the final test file on a temporary detached pinned-base worktree with production untouched: 13 tests, 12 AssertionError failures, 1 import-safety pass, 0 skip/TODO. The first failure is exactly “NQ19: student inside school on foot wears the uniform”; the second is “NQ19: shader patched”. The initial unchanged-production run is retained in `base-red-first.tap`; the corrected loader setup uses dynamic browser imports after the required first-line register import. No missing-module error is accepted as the red regression.

`final.tap` and the exact requested command in `final-exact.log` pass 13/13, 0 failures/skips/TODO, including shippedActor. Coverage includes standard/Lambert hook chaining, 11/24-bone masks, upper-arm/lower-leg spelling and namespace variants, the >64 diagnostic, 100 wear/remove cycles with zero live resources, once-only material/texture disposal, root/material/geometry swaps, nested meshes, array-slot ownership, club B precedence, eligibility/preference/storage errors, the 4 Hz sampling limit, NFC/ops-log hashes and import safety. `array-owner-before.tap` and `bone-names-before.tap` retain the additional self-review regressions before their fixes. The final source/test freeze is before T+100; the final Metal and neighbour runs use that source.

The exact A4 command is logged in `regression-exact.log` and on base in `base-regression-exact.log`: both have 108 pass/2 fail/0 skip. One is the pre-existing bare three import in helmet_relb without register; the other is the existing NX131 i18n baseline comparison. The supplemental command with `--import ./tests/net/register.mjs` actually exercises the RELB geometry tests and all neighbours: `regression-final.tap` has 113 pass/1 inherited NX131 failure/0 skip. The detached base NX131 file has 12 pass/1 same failure.

The i18n content CLI has the same 167 inherited findings on base/candidate (315 versus 316 scanned files); JS CLI has the same 9217 findings (919 versus 921 owner files). Neither new JS module has findings; the two new content pairs add no findings. Brands and changed-file scans are clean, and syntax checks pass. The exact new failures are classified against base in `base-comparison.json` when complete; no inherited failure is used alone as a NO-GO reason.

Required selector command: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8bc151bf8ae184c27e4b060f616c941b47938145 --run` (bounded by evidence-only deadline).

`TEST_SELECT pass=3294 fail=29 files=351 ms=3286026 skip=16`

The selector's Linux-only I1e process fixture failed on absent /proc and held the file worker open. The detached base reproduces the same error/hang, including with Node test timeout. The stalled job-owned fixture tree was selected through this evidence log's stdout descriptor, then current parent ancestry to this session's NQ19 shell and cwd were checked before each signal. The first cleanup raced a fixture exit (ESRCH); its verification script/dry-run are retained. A later cleanup refused active/absent trees. Remaining selected tests continued. No test, assertion, threshold or census allowance was edited to waive the environment failure.

The selector began before the first source commit. Two NX111 capture cases attempted `git show HEAD:content/nq/uniform.json` while that new file existed only in the checkout; two NX112 cases rejected dirty source blobs. After the source commit, all four pass in `postcommit-captures.tap` (4/4, zero skips); the clean pinned base also passes 4/4 in `base-server-final-failures.tap`. These are recorded as resolved/postcommit, not base/env. The NX140 failures reproduce 0/2 on both source/base in `postcommit-nx140.tap` and `base-nx140.tap`.

Initial selected failures are classified as 24 base/env, 4 resolved/postcommit and 1 unresolved. The selector's 16 skips are outside NQ19; the new NQ19 file has zero skips/TODO. The original selector line is retained verbatim rather than replacing it with recovery counts.

The NX106 mixed-catalog case failed once on an extra global temporary catalog directory name during the parallel run. Candidate isolated, base isolated and the unchanged seven-file base parallel group pass that case; `candidate-nx106-isolated.tap`, `base-pages-failures.tap` and `base-pages-parallel.log` preserve the distinction. It remains an unresolved parallel/shared-temp observation, not a proven identical base failure, and is not used alone to determine this deliverable's NO-GO.

## Scope, remaining integration and evidence

Only the five WRITE_SET files are committed: the two JS modules, uniform JSON, nq19_uniform.test.mjs and this report. `audit.json`, `diffstat.txt` and `self_review.md` record final hashes/scope and item-by-item TASK/A0–A5 review. Helpers, GLBs, PNGs, logs and the temporary base checkout are outside the source tree; the temporary base checkout is removed after comparisons.

NQ13 still owns feature-flag/default-off wiring, injection of the LOCAL player's role/zone/mount state and the preference control label. Nothing is imported into the live app in this wave. Remote players do not see this cosmetic. This task adds no geometry and makes no deployment or cross-platform GPU claim. The pre-existing club badge restoration, normalized-text publication admission and absent binding inputs remain required gaps.

## NQ19 (2026-11-13)

- Preserve N1/helmet shared geometry by uploading per-bone class arrays and weighting them in the skinning shader; do not add a classification attribute. A fixed shader capacity of 64 can share programs while uploading bones.length values.
- Restore only owned material replacements, dispose each clone once, and retain foreign array slots during wardrobe changes. Reconcile detached roots and material/geometry/skeleton swaps at the controller's sample cadence.
- A write-only club setter cannot reveal the badge that predates a temporary cosmetic. Inject the prior badge or provide a reviewed getter before claiming transparent restoration; suspend club before cloning its base materials.
- Compare audit failures on the exact pinned base. Native Metal render numbers, repeated pixels and diacritic witnesses do not waive an incomplete state contract or missing binding input.

STATUS: NO-GO: js/n1_character.js:505-507 and tools/source_text_context.mjs:327 need shared changes; binding inputs absent
