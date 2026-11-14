# LTSTADEXTG2 — Lạch Tray exterior follow-up

Pinned BASE: `cbf39e900582c63458ea491374e6159381e5a371`. Branch: `mac/LTSTADEXTG2`. Evidence **E**: `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2`.

## Checkpoint 1 — V1 sign visibility

PASS for the visible-sign camera alternative explicitly allowed by item 1; A5 photo acceptance remains FAIL. The opposite-side inherited pose hides the name behind retained trees. The new oblique curb pose changes no vegetation, suppression recipe, registry or world files. Its framing is substantially different from the reference and is not claimed as a photo match.

The gate now measures live rendered-frame ink differences inside the projected production lettering mask, including transparent world draw order. At frozen 1600×1200 V1, T1 exposes 374/430 ink pixels (86.98%) and T3 334/396 (84.34%). Each tier has five visible surveyed ties within 5% diagonal. The checker requires at least 80% and 200 visible pixels; a numerical panel/arch ratio alone cannot pass it. Opaque foreground and blank-nameplate controls fail; restore passes and the live worker atlas hash is unchanged.

`item1-gate-preload.tap`: 1/1 pass, real Apple Metal through the shared GPU lease. `item1-gate-base.tap`: expected assertion failure on BASE, 119/566 (21.02%) visible T1 ink, rather than import/helper failure. `item1-geometry.tap`: 5/5 pass. Plain final gate verification is also running and will be recorded in the final report. Earlier provisional camera searches and two slow SwiftShader world attempts are exploratory, superseded evidence.

All ten revised cameras were frozen before this job edits any production model: `camera-freeze-final.json`, `cameras.json`. Production hashes at freeze equal BASE. Historical predecessor calibration is preserved. V6 now stands on the actual southeast W aisle tread at deck +1.65 m; it does not correct the predecessor's chronology retroactively.

## Checkpoint 2 — photo-match modelling

The facade/portico assembly moves 2.4 m toward the street, outside the W solid-below footprint. Hidden V-leg faces fund a curved six-point T3 soffit and a two-segment T1 return. The upper bay fascia gains physical mass. Both dugouts now have ten separate bucket-seat backs and original procedural headrest cutouts; T3 also has individual seat pans. V6 gains a side parapet/handrail beside the last W aisle. The lobby receives a pale framed door at both tiers, and the portal gains a shallow ceiling/side/end recess. No photo textures or GLBs are used.

`item2-geometry-final2.tap`: 5/5 pass after moving an initial landing placement away from eight seat-body intersections. Raw totals remain exactly 3,577 /14,899, five mesh buckets, 12 polygon solids, zero invalid vertices/normals/degenerates/out-of-scope vertices, and zero exterior body clips. `item2-raster-native.json` and `item2-worker-native.json` pass on Apple Metal, including actual five calls, net final draw ordering, warm/cold worker atlas equality and original 3-object/10-collider removal.

New same-camera BASE and verified-final captures use the pre-model camera freeze at both tiers. Initial model-check and final captures are exploratory/superseded; the canonical final folder is `verified-final-T*` and its source hashes must match start/end. Full-world missing local assets are retained as base/env evidence, not a zero-error gate. A5 remains FAIL: oblique V1, neighbouring frontage, roof silhouette and incomplete visible correspondences are not resolved by these geometry improvements. Final scores and four comparison sheets follow after all captures complete.

## Checkpoint 3 — route-clear corridor

PASS for the scoped portico corridor; absolute inherited street entry remains FAIL. The new Node regression clips actual exterior triangles over a 1.65 m standing body, samples every 0.25 m, requires radius 0.35 m plus 0.45 m clearance, and requires actual authored floor coverage. It found a T3 lobby side wall across the corridor that the old polygon-only check missed. That wall now starts at inward 85.9, behind the inner portico edge, preserving its triangle count.

At local `(188,84.7) → (176,84.7)`, both tiers cover all 50 samples with floor and pass the required clearance. The actual live-world collision resolver independently reports 0 body /0 clearance pushes at both tiers and on BASE. The unchanged entry `(188,6) → plaza → portico` still has 3 body /6 clearance pushes, identical to BASE; maximum pushes are 0.214336 /0.664416 m, attributed to retained parked-car circles. An attempted alternate entry also hits retained cars and is recorded as failed, not silently accepted. The predecessor's wider aggregate of 39/55 is historical, not claimed as a re-run of an absent original route manifest.

`item3-geometry-final.tap` and `item3-geometry-preload-final.tap`: 7/7 pass each. `item3-corridor-base.tap`: both expected BASE failures show 37 missing floor samples, plus the old T3 wall. Controls remove actual floor indices and add an actual mesh wall without any collider: both are rejected. `corridor-geometry-T*.json`, `corridor-world.json` and `corridor-world.log` retain raw results. No suppress recipe, 3/10 fixture or protected collision source changed.

## Checkpoint 4 — T1 contact waiver

PASS for the explicitly permitted documented waiver and preservation contract; absolute T1 foot contact remains FAIL. Independent BASE/final sweeps each visit all 14,244 slots, 28,488 foot points and 28,488 standing/seated envelopes per tier. Both have exactly 2,352 T1 triangle-coverage misses, signature `a106aa14`, zero descriptor/deck height error and zero exterior body clips. T3 has zero misses and passes absolutely. The T1 result retains `pass:false` in the raw evidence.

The misses are inherited curved NW/SE terrace chord coverage, away from the exterior work. This job chooses the permitted waiver: adding floor patches or changing terrace tessellation would consume the locked raw triangle ledger and change the bowl's rendered surface, while moving seat/deck descriptors would violate their frozen contract. A coordinated terrace-mesh repair should address it; no absolute contact success is inferred from unchanged hashes. No kit, descriptor or registry workaround is made.

`preservation.json` proves protected source byte equality, exact BASE/final descriptor equality and the task pin `210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b`. The combined camera/terrace/seat/zone regression pin remains `cac37d24e4554c3651de1ac60df20d586a94b37a75c6c10c308cb8a7b45c9f99`. `base-contact/foot-seats-T*.json` and `foot-seats-T*.json` retain the independent measurements. The exact 3,577 /14,899 ledger, five buckets, margin 81 and unchanged suppress recipe are verified by Node geometry gates and native rendering.

## Remaining checkpoints

- Photo-match modelling delivered; all-view visible ties and A5 acceptance remain FAIL and will be tabulated.
- Route-clear portico corridor delivered; absolute retained street-entry obstruction remains FAIL.
- T1 permitted waiver documented; absolute inherited contact failure remains visible in raw evidence.
- Required regression selector: plan requested FULL because the survey fixture has 68 readers. Full suite is forbidden. Per-file dependency/name fallback plus named landmark regressions is prepared; final TEST_SELECT result pending.

No push, deployment, restart, install, network fetch, credentials, sudo or child agents. No KNOWLEDGE, kit, registry, index, world or NX142 edits. No committed GLB or photo textures. This interim report is mirrored to E/LTSTADEXTG_REPORT.md and E/LTSTADEXTG2_REPORT.md.

STATUS: NO-GO: photo acceptance and remaining verification incomplete
