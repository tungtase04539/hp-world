# CENTRALSTRIPFFU review

Pinned base: `10333c1479a4ab0b3329df00deaf1a567e27b0a7`. Branch: `mac/CENTRALSTRIPFFU`.
Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/CENTRALSTRIPFFU`.
Review date: 2026-11-15, Asia/Ho_Chi_Minh.

The pumps, side frontage, verge edge, fuel sign, exhibition forecourt and flag
placement are improved. The N155 visibility diagnostic reaches **10/10 at T1
and 8/10 at T3**, with every tree retained. Delivery remains **NO-GO for photo
acceptance**: N024/N150/N160/N163 still lack four reliable shared calibration
ties, and every one of the eleven views retains a criterion below 4.

## Delivered changes

- All twelve pump parts contain a contrasting inset display, geometric
  indicators, nozzle holder/handle, curved hose stub and projecting base plinth.
- The north-end office frontage has a door, framed window and roof trim inside
  the existing fuel apron. Continuous perimeter colliders block the office
  walls; the regression samples the west wall at 0.2 m spacing. Both driveway
  approaches remain clear.
- Three dark green kerb runs give the olive verge an edge with colour variation;
  their breaks preserve both driveways.
- The fuel inscription uses the registered `fuel` content through `contentTable`,
  `contentText` and `drawUiText`. A private 1536×128 canvas matches the existing
  12:1 quad, with 88 px white lettering, a thin dark stroke and accent headroom.
  `kit.js` is unchanged. The real DPR3 crop was inspected before retaining it.
- The exhibition forecourt partitions the visible `ground_lake` producer at
  its original height into grey paving. It adds no surface layer. Two native
  downward probes hit `centralstrip_forecourt` at 2.049999952 m; the earlier
  hidden `ground_local` attempt is retained in the draft evidence.
- All ten existing flag cloths/stars move to a 4.08 m pole pitch along the same
  roof edge and rise 1.05 m. Poles remain connected to the roof. Triangle counts
  are unchanged. Existing and deferred worker/cache publication use the same
  one-time correction; its listener is removed at landmark completion.
- The new regression self-loads the register as its first statement and checks
  actual production geometry at T0–T3, source-height/area preservation, deferred
  flag installation and negative raster visibility controls.

The plant API has no per-tree card-overlap, alpha-softness or underside-colour
option. That limit is recorded in `CENTRALSTRIPFFU_KNOWLEDGE.md`; `trees.js` is
unchanged. N020/N157 photo composition and N003/N011 path/hedge density are not
fixed. The protected NHAKEN2 centre, steps, palms and approaches remain intact.

## Scope and budgets

Only `js/lm/centralstrip.js`, the new `tests/centralstripffu_regression.test.mjs`,
`tools/qa/centralstrip/` helpers/documentation and these docs change. Protected
world, registry, index, kit, tree, map, pavilion and Quán Hoa sources are byte
identical to the pinned base (`final-source-audit.json`). All three content-only
preconditions passed (`preconditions.json`).

The exact caps remain **142000 / 340000**. `lm_check` exits zero at T0–T3:
125978 / 125978 / 277858 / 291390 triangles respectively. The explicit A11/NX142
budget oracles also pass; no budget or fixture was repinned.

| Measurement | T1 | T3 |
|---|---:|---:|
| Owned Builder triangles | 4464 | 5984 |
| Owned Builder calls | 2 | 2 |
| Whole Node scene triangles, pinned base | 30996458 | 39014557 |
| Whole Node scene triangles, final | 31000135 | 39018474 |
| Whole scene triangle delta | +3677 | +3917 |
| Whole scene call delta | +1 | +1 |

The terrain partition is included in the whole-scene numbers. Vegetation
counts/triangles/calls and outside-tree hashes are exactly equal between pinned
base and candidate; both retain 18 updaters. The original K1–K9 feature, collision,
signal, pavilion, surface and passive-shelter assertions remain enabled. Their
functional assertions pass; the inherited outside-tree hash oracle fails first
in the aggregate cost test, so the independent census also verifies its later
cost bounds. `budget-comparison.json` asserts those bounds against both the
pinned base and the unchanged historical oracle. Evidence:
`census-{base,final}-T{1,3}.json`, `measure-final-T{1,3}.json`.

The ground composite inputs `world.js`, `foot_surface.js` and `quanhoa.js` are
unchanged, so the task's conditional OPSQ fixture recapture does not apply.
Historical ground receipts and their overlap/material/height negative controls
remain unchanged and pass.

## Photo and mobile evidence

All eleven supplied owner photographs were reviewed. They and all generated
images remain private in E; no photograph is committed. `private/` contains
eleven photo | pinned-base | final sheets, each with T1 and T3 rows.

The camera manifest explicitly distinguishes numerical fitting from qualified
correspondences. N155 uses four manually identified facade roof/plinth corners
and a locked street eye; maximum error is 2.2116% of the image diagonal. Earlier
opposite-sidewalk and poorer locked-eye fits are retained. The other ten poses
remain proposals. In particular:

| Required recalibration | Remaining correspondence problem |
|---|---|
| N024 | Missing statue asset and ambiguous signal, trunk and obscured facade features |
| N150 | Kerb bend/lamp geometry does not supply four reliably matched corners |
| N160 | Repeated trunks and kerb line lack unique surveyed photo/world identities |
| N163 | Occluded roof fragments and globe lamp do not provide four unambiguous ties |

No tie was manufactured from a desired projection. `calibration-review.json`,
`camera-ties.json` and `cameras.json` retain the inputs and limitations.

The following are provisional human diagnostic estimates in layout / scale /
colour / silhouette order, 0–5. Unqualified poses make these unsuitable as metric
acceptance; they clearly retain scores below 4. Both tiers have the listed final
estimates. `photo-review.json` records before/after values, reasons and sheet
hashes.

| View | Final T1/T3 | Remaining gap |
|---|---|---|
| N014 | 2/2/3/2 | Canopy/apron proportions and crown framing |
| N018 | 2/2/3/2 | Frontage scale, trim and street composition |
| N020 | 2/2/3/3 | Opera scale/framing and square foreground |
| N024 | 1/2/2/1 | Unqualified junction and signal/kerb/tree composition |
| N150 | 1/2/2/1 | Unqualified kerb bend, direction and tree line |
| N155 | 3/2/3/2 | Foreground crowns, facade/roof proportions and background |
| N157 | 2/2/2/2 | Flower density, roof scale and cross-street composition |
| N160 | 1/2/2/1 | Unqualified boulevard geometry and crown morphology |
| N163 | 2/2/3/2 | Unqualified kerb, globe lamp, trees and exhibition framing |
| N003 | 1/2/2/2 | Foreground paths/palms and background |
| N011 | 1/2/2/2 | Foreground hedge, path network and palm density |

The N155 raster diagnostic projects the actual cloth triangles into the full,
occluded world PNG. The fixed rule requires at least 6 red-dominant pixels and
20% of projected area. A first R>90 cutoff rejected shaded but unobstructed cloth
(approximately RGB 77/29/30); the corrected R>45 rule is applied identically to
base and candidate. Old failed receipts and placement attempts are retained.
Corrected pinned-base visibility is 8/10 at T1 and 6/10 at T3; final is 10/10 and
8/10. Receipts include triangles and per-flag counts in
`flag-visibility-{base,final}-T{1,3}.json`. This diagnostic is not an object-ID or
certified first-hit mask. No tree, building or other feature was hidden to pass it.

Native Metal captures record TIER and GPU identity. Mobile evidence includes
390×844 CSS at browser DPR3 with the production DPR1 buffer (390×844), followed
by a QA-only DPR3 renderer override (1170×2532). Both are recorded for each pose.
`mobile-T1-N014-sign-dpr3.png` is an unscaled 708×354 crop of the real DPR3 render;
the accents remain clear with white glyph interiors and headroom. The authored
white/navy contrast is 11.23:1, not a photographic palette measurement. The QA
override does not change the production quality policy.

Certified silhouette IoU, ±10% photo ratios and first-hit palette/ΔE acceptance
remain unproved. The N155 visibility improvement does not resolve those gates.

## Verification

| Gate | Result | Evidence in E |
|---|---|---|
| Geometry + new regression | 9/9 pass, including actual T0–T3 details | `details-final-plain.log`, `required-final-preload.log` |
| Required named tests, plain | 73/76 pass; 3 inherited failures | `required-final-plain.log` |
| Same tests with register preload | 73/76 pass; same failures | `required-final-preload.log` |
| New regression against pinned base JS | 4 tier parents fail feature assertions; raster control passes | `regression-final-base.log` |
| `lm_check` T0–T3 | 4/4 exit zero | `lm-T0.log` through `lm-T3.log` |
| Worker miss/hit at T1/T3 | complete, no fallback, no cache errors | `native-final.json` |
| `diag` base/final | both exit 1 with the same 7 resource 404s; traffic invariants zero | `diag-{base,final}.log`, `diag.json` |
| Water BFS | 5/5 reachable, exit zero | `waterbfs-final.log`, `water_debug.png` |
| Brand/content grep and whitespace | pass | `brand-grep.log`, `git diff --check` |

The required set is centralstrip geometry/integration/CENTRALSTRIPF regression,
the new regression, A10, A11, NX142, all three NHAKEN2 files and OPSQ ground.
The three inherited failures reproduce identically on the pinned base:
A10 arm64 spire/rose-window geometry hashes and the T1/T3 centralstrip integration
outside-tree hashes (counts remain 7346). No oracle was weakened. Independent
base/final census hashes also match exactly. See `base-required-failures.log` and
`inherited-census-comparison.json`.

The exact bounded selector command is:

```text
timeout 10800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 10333c1479a4ab0b3329df00deaf1a567e27b0a7 --run --test-timeout 180000
```

It selected 583/1847 files, `full=no`, and waited 778213 ms for a Mac test slot.
After the one explicit Darwin file exclusion, it ran 582 files and exited 1:

```text
TEST_SELECT pass=6921 fail=38 files=582 ms=4160494 skip=24
```

The final seven-file preview selects the identical set
(`selector-set-comparison.json`). No full suite was run. The 38 failures span
16 files; all are accounted for below. `selector-result.json` records the full
failed-file list and group totals. The reported skip count includes the runner's
inherited skip/todo accounting; no new regression assertion was skipped.

Failures are reproduced on the pinned base or, for the HEAD build checks,
already execute the pinned base as their input:

| Selected file or family | Failing assertions | Classification and evidence |
|---|---:|---|
| `tests/centralstrip_integration.test.mjs` | 2 | base: identical outside-tree hashes; `base-required-failures.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Darwin has no `prctl`; `base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: `/proc` ENOENT and retained timer; bounded base run also times out; `base-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux supervisor unsupported on Darwin; `base-nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: Linux lifetime supervisor unavailable; `base-nx75-nx76.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: same supervisor/fixture failures; `base-nx75-nx76.log` |
| `tests/pages/build_pages.test.mjs`, `glb_parts.test.mjs` | 3 | base: their explicit HEAD archive was the pinned base; the same eight findings concern `facade_atlas`, `school_kit`, and `v2/street_events`, with no centralstrip finding |
| `tests/pages/rgclean3{b,c,d,n}_slice.test.mjs` | 7 | base: historical multiset/pin/catalogue mismatches; `base-page-census.log` |
| `tests/lm/nhaken2g_caps.test.mjs` | 2 | base: stale total-ledger expectations; `base-page-census.log` |
| `server/test/i1a_economy.test.js` | 1 | base/env: hard-coded `/work/i1a-restart-*` directory is absent; `base-server-env.log` |
| `server/test/i1e_internal.test.js` | 1 | base/env: `/proc/self/task/<pid>/children` is absent; `base-server-env.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: clean children exceed the existing 1 GiB peak-RSS ceiling, including replay controls; `base-nx140.log`, `base-nx140-positive.log`, `nx140-base-summary.json` |

The selected page deployment test exercises stubs; no deployment was performed.
Existing browser-driven tests were run headless as selected. The final required
plain/preload checks ran after the final office-collider change.
The two path-dependent server failures were rerun by exact test name from pinned test copies;
the complete tracked server source tree is byte-identical to base
(`base-server-env-inputs.json`). They fail before creating a database or starting
the timeout child, so this reproduction required no process cleanup.
All three NX140 assertions also fail on pinned copies. The injected faults are
observed, but their clean replay controls fail `child-rss-ceiling`; the seeded
clean run fails the same resource-baseline ceiling. All child receipts show
normal exit, closed DB/connections and no timeout signal. No limit was raised.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env. NX86 `prctl`,
I1e `/proc` and NX07 Linux-supervisor failures also reproduce on base inputs.
The already-failed I1e fixture hung on macOS; only this session's verified
fixture/test descendants were stopped so the unchanged selector could continue.
The bounded isolated base reproduction needed the same fixture cleanup. Ownership,
creation times, output handles, working directories, exact PIDs and signals are
retained in `selector-owned-processes-before.json`, `selector-fixture-cleanup.json`
and `base-i1e-fixture-cleanup.json`. No foreign process or temporary file was
signalled or removed.

Visual probes retain CPU geometry for projection/first-hit inspection. They make
no performance claim; the `perf`/`noise` paths exclude that instrumentation.
The local servers use ephemeral ports and all capture receipts report them
stopped. Missing inherited assets remain visible in the logs.

## Test oracles updated

None. Existing assertion logic and historical fixture lines are unchanged.

## Incidental

None. No census/registry/snapshot fixture edit was required.

The code and evidence are provided for review. Eleven-view photo quality,
four-view reliable calibration, and the remaining layout/path/hedge/silhouette/
palette proof are still outstanding. No push, deployment, release, install,
network fetch, credential read, sudo or child agent was used.

STATUS: NO-GO: eleven-view photo quality and reliable N024/N150/N160/N163 calibration remain unmet
