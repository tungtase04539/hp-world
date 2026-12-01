# CENTRALSTRIPFFUFU review

Pinned base: `a0919ce2f5d6e327bd242d8e231c25f775bbb9eb`.
Branch: `mac/CENTRALSTRIPFFUFU`. Implementation commit: `1ce7e1146`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CENTRALSTRIPFFUFU`.
Review date: 2026-11-15, Asia/Ho_Chi_Minh.

The complete four-metre driveways are clear, including the generated parking
at their east ends. The kerb is wider and lighter, the fuel lettering is larger,
and the ten exhibition flags have another 0.60 m of height. **Photo acceptance
remains NO-GO**: the requested frontage/plaza/flower-market/pavilion layout and
density gates are unmet, four boulevard poses lack reliable calibration, and
the previous N155 street-view visibility margin has not been reproduced.

## Task outcomes

| Task | Result |
|---|---|
| 0: complete driveway clearance | Fixed; isolated T0–T3 and installed-world T1/T3 probes pass |
| 1: verge edge | Fixed locally: .22 m dark edge becomes a .65 m weathered kerb |
| 2: N155 margin | Flags raised another .60 m; T0–T3 overview diagnostic recorded, historical street-pose acceptance unproved |
| 3: photo gates | Unmet; eleven private sheets document the remaining differences |
| 4: DPR1 fuel sign | Inspected before/after; larger font and measured accented-ink centring; registered U+1EA6 retained |
| 5: K7 hygiene | Hash assertion preserved; K7 passes on both pinned base and candidate here |

The office walls now occupy world z=13.3..16.9 instead of 13.3..20.5. Its roof
trim and step stop at z=17.0, before the north opening at z=18.1..22.1. Its
continuous perimeter colliders follow the shortened building. Both driveways
are sampled at x=207.5..220 in .25 m increments and over their complete 4 m
width in .20 m increments: **2,142 capsule samples per tier**, radius .35 m.
The new test fails the pinned base at `(213.75,18.1)` at every tier. The added
installed-world test also fails base there and passes candidate T1/T3.

The installed-world probe found a second obstruction: a generated parked car
at x=219.25..220. The existing props avoidance hook now reserves each entrance
before parking generation, with a car half-length of margin. No installed
collider is deleted to pass the probe. Plant dropping keeps its original
shelter/crown rules, so this parking reservation removes no tree.

The three kerb runs retain the existing material bucket, use three light
grey/green colours, and leave .45 m beyond each driveway edge. The fuel sign
keeps its 1536×128 texture and registered generic content. Font size changes
88→104 px; the baseline centres the full measured accented ink. `uiPlain` is
used only for measurement; both painting calls remain `drawUiText`.
The content is NFC `XĂNG DẦU`, including precomposed **U+1EA6**. Content JSON
and the shared kit are unchanged.

## Photo, flag and sign evidence

All eleven supplied owner photos were reviewed. E contains 44 pinned-base
and 44 stable candidate captures at T0–T3, eleven
`private/Nxxx-photo-base-final.png` sheets with T1/T3 rows, and
`photo-review.json` with sheet hashes and limitations. Photographs and generated
images are private evidence and are not committed.

| Views | Remaining acceptance gap |
|---|---|
| N014/N018 | Canopy/apron/office proportions, frontage trim and street layout |
| N020 | Opera/plaza framing and temporary foreground fixtures |
| N157 | Sparse flower displays, roof/crown scale and cross-street arrangement |
| N003/N011 | Path junction/network, foreground hedge and palm density/framing |
| N155 | Facade/roof/background composition and historical street-pose flag margin |
| N024 | Ambiguous signal/kerb/trunk/facade ties and missing statue asset |
| N150 | Kerb bend, direction and tree line without four reliable shared ties |
| N160 | Repeated trunks/kerb lines without four unique shared identities |
| N163 | Occluded roof/trunk/globe fragments without four reliable shared ties |

N024/N150/N160/N163 were not recalibrated without four reliable ties. No
feature was hidden to improve a photograph or flag diagnostic. Certified
silhouette IoU, photo ratios within ±10%, palette/ΔE and the ≥4-per-criterion
photo gate remain unproved. The frozen cameras are explicitly unqualified
review poses; these sheets cannot certify metric photo acceptance.

Four manually identified N155 facade corners gave a small numerical free-fit
error (0.1292% of the image diagonal), but put the eye inside another building.
That fit was rejected with the obstruction intact. Locking the original eye
left a 19.66% maximum diagonal error, also rejected. The manifests and obstructed
capture remain in `camera-fit-rejected.json`, `cameras-locked-fit-rejected.json`
and `rejected-fit/`. No reliable calibration is inferred from either fit.

The previous job's actual N155 street camera manifest was not among the supplied
attachments. The independent overview in E `cameras.json` is therefore reported
separately. Its diagnostic counts **10/10 flags on both base and candidate at
T0, T1, T2 and T3**. The total flag lift changes 1.05→1.65 m, with connected
poles and all original cloth/star/pole triangles retained.

| Tier | Minimum red pixels, base→candidate | Minimum red fraction, base→candidate |
|---|---:|---:|
| T0 | 92→101 | .8519→.8677 |
| T1 | 92→101 | .8519→.8677 |
| T2 | 80→78 | .7063→.7290 |
| T3 | 80→78 | .7063→.7290 |

These are full-world red-pixel diagnostics inside projected cloth triangles,
with the unchanged ≥6-pixel/≥20%-area rule, not an object-ID first-hit mask.
They do not prove improvement from the earlier T3 8/10 street view. Exact
per-flag receipts are `flag-visibility-{base,final}-T{0,1,2,3}.json` and
`flag-summary.json`.

`mobile-{base,final}-T1-N014-sign.png` shows the before/after accented lettering.
Browser DPR is 3, but the production WebGL buffer is **390×844 at DPR1**; the
1170×228 screenshot crops retain those underlying buffer pixels. No renderer
DPR override was used. The circumflex/grave ink is visible in the enlarged
candidate lettering. The separate mobile pose is not a photo calibration.

Native captures use gpulock, headless Chrome and **ANGLE Metal / Apple M5 Ultra**.
Their manifests record TIER, GPU, poses and source hashes. Base and candidate
have zero page exceptions, no context loss, complete landmark workers, zero
pending jobs and no local fallback. Both retain the same nine missing asset
paths per tier; the missing assets were not fetched or concealed. All capture
servers report stopped. `native-summary.json` and `capture-source-audit.json`
verify these results against the served base and final runtime sources. An
earlier candidate batch was invalidated by a subsequent parking edit and is
retained under `draft-before-parking/`; it is excluded from final evidence.

## Scope and budgets

Only the authorised central-strip module, centralstrip tests, QA helpers and
docs change. Both preconditions were checked by file content. Protected world,
registry, index, kit, trees, pavilion, Quán Hoa, traffic-signals and label JSON
sources match the pinned base byte for byte (`source-audit.json`).

The caps remain **142000 / 340000**. Base and candidate `lm_check` pass all four
tiers with identical ledger totals: T0/T1 **131647**, T2 **286163**, T3 **299695**.
The queued-flame totals also pass at **132771 / 301807**. No cap or budget oracle
was repinned.

| Whole Node scene measurement | T1 | T3 |
|---|---:|---:|
| Triangles, pinned base | 31005224 | 39025007 |
| Triangles, candidate | 31002679 | 39022440 |
| Calls, both | 4865 | 5477 |
| Owned environment triangles, candidate | 4428 | 5948 |
| Owned environment calls, candidate | 2 | 2 |

Outside-tree, complete vegetation, traffic and protected-palm census records
match base exactly. Both worlds retain 18 updaters. These are geometry/cost
censuses, not FPS or heap-performance certification. Evidence:
`census-comparison.json`, `census-{base,final}-T{1,3}.json`, `lm-summary.json`.

## Verification

| Gate | Result | Evidence in E |
|---|---|---|
| Focused geometry + FFU + FFUFU, plain and preload | 13/13 pass in both forms; no skips | `details-final-{plain,preload}.log` |
| New FFUFU against pinned production base | Fails all four tiers at the real blocked driveway | `regression-pinned-base.log` |
| Installed-world driveway and K7 | Pass candidate T1/T3; base driveway fails; K7 passes both | `integration-{pinned-base,final}.log` |
| Required named set, preload | Candidate 81/84; base 77/80; identical three inherited failures | `required-{base,final-preload}.log` |
| Required named set, plain | Existing A11 additionally lacks its register preload; new focused tests pass plain | `required-final-plain.log` |
| `lm_check` | Base/candidate T0–T3 all pass | `lm-{base,final}-T*.log`, `lm-summary.json` |
| Source text, syntax, whitespace | Brand grep zero content hits; QA helper syntax and diff checks pass | `brand-grep.log`, final audit |

The named set includes centralstrip geometry/integration/F/FFU/FFUFU,
A10/A11/NX142 budgets, all three root NHAKEN2 tests, NHAKEN2G/H and OPSQ ground.
The three inherited failures are A10's arm64 spire/rose-window vertex hashes
and the T1/T3 historical outside-tree census assertions. Independent base/final
censuses match. The task's proposed K7 traffic-signals hash failure does not
reproduce here; its assertion and byte hash remain unchanged.

## Selected regressions

```text
timeout 10800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a0919ce2f5d6e327bd242d8e231c25f775bbb9eb --run --test-timeout 180000
```

The run selects 591/1865 files, `full=no`; the final nine-file preview selects
the identical 591 files (`selector-report-set-comparison.json`). One existing
Darwin quarantine leaves 590 runnable files. The run exits 1:

```text
TEST_SELECT pass=6965 fail=48 files=590 ms=4112005 skip=24
```

The 48 failures span 15 files. `selector-result.json` records all failed files
and the five runner group totals; the reported skip count includes 23 skips
and one todo. No new regression assertion was skipped.
No full suite was run. Existing browser-driven selected tests ran headless.
The selected deployment tests exercise stubs; no deployment was performed.
Because the first root/net phase preceded the parking reservation, all selected
root/net files were repeated against final runtime code: 88 files, 880 tests,
871 pass, six inherited failures, two skips and one todo. This repeat also
included the otherwise Darwin-excluded watchdog file, whose three cases passed.
The required named set and full-world driveway probes also ran after that edit.

Selected failures are reproduced on pinned base inputs, or by the unchanged
page planner explicitly reading the pinned commit. The environment cases do
not determine this deliverable's NO-GO status.

| Selected file/family | Failures | Classification and evidence in E |
|---|---:|---|
| `centralstrip_integration.test.mjs` | 2 | Base: historical outside-tree census; `required-base.log`, `census-comparison.json` |
| `nx86_mackit_negative_fixture.test.mjs` | 4 | Base/env: missing Darwin `prctl`; `base-nx86.log` |
| `v2/i1e_activation.test.mjs` | 1 | Base/env: `/proc` ENOENT and retained timer; `base-i1e.log` |
| `v2/nx07_migration_scope.test.mjs` | 2 | Base/env: Linux supervisor unsupported; `base-nx07-nx75-nx76.log` |
| `v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Base/env: same unavailable Linux supervisor/startup; `base-nx07-nx75-nx76.log` |
| `v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Base/env: missing `/opt/box/game-shot.mjs`; `base-nx76-final.log` |
| `pages/build_pages.test.mjs`, `glb_parts.test.mjs` | 3 | Base: identical four `facade_atlas.js` source-text findings, no centralstrip finding; `base-pages-plan.json` |
| `pages/rgclean3b_slice.test.mjs` | 2 | Base: 4≠33 residuals and absent historical `cifix93_baseline.mjs`; `base-page-counts-final.log`, `base-page-census-final.log` |
| `pages/rgclean3c_slice.test.mjs` | 1 | Base: 4≠36 residuals; `base-page-counts-final.log` |
| `pages/rgclean3n_slice.test.mjs` | 1 | Base: catalogue 390≠391; `base-page-nx142.log` |
| `lm/nx142_wave3_register.test.mjs` | 15 | Base: the old registry list omits existing `hoanbien`; `base-page-nx142.log` |
| `server/test/i1a_economy.test.js` | 1 | Base/env: absent hard-coded `/work/i1a-restart-*`; `base-server-paths.log` |
| `server/test/i1e_internal.test.js` | 1 | Base/env: absent `/proc/self/task/<pid>/children`; `base-server-paths.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Base/env: clean children/control replays exceed the existing 1 GiB peak-RSS ceiling; `base-nx140.log`, `base-nx140-throw-repeat.log`, `nx140-base-summary.json` |

Paths without `server/` are relative to `tests/`. The plain NX142 registry
failures also occur with the pinned production modules; the required NX142
budget and flame-ledger tests pass. Early base reproduction attempts with an
incomplete local fixture tree are retained but excluded as proof; the final
count/protection/NX76 receipts above contain the actual matching failures.
`base-env-inputs.json` records the exact pinned inputs.

NX140's first complete base run passes the throw case and fails rejection and
clean-run cases. A targeted throw repeat fails the same replay-verification
assertion as the selector: its clean control reports `child-rss-ceiling`.
The initially passing control peaks only 573440 bytes below the unchanged
1 GiB ceiling. This variability is retained rather than presented as a stable
three-failure base run. All four base receipts show normal child exit, no
timeout signal, closed DB and zero remaining connections/sessions/timers.
No memory limit was raised.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is reported as base/env
by the selector; Linux CI re-runs its quarantine. No source or assertion was
changed to silence it.

The Mac-only I1e fixture failed on `/proc` and retained its timer. Only this
session's exact fixture descendants were stopped after fresh ancestry, start
time, command ownership and in-worktree cwd checks; the selector then continued.
`selector-owned-processes.json`, `selector-log-owners.txt` and
`selector-fixture-cleanup.json` preserve the ownership/signal receipts. The
bounded base reproduction failed on the same `/proc` access; its cleanup guard
refused a PID which had already disappeared, and the isolated run ended with
no listed fixture PID remaining (`base-i1e-cleanup-final.json`). No foreign
process was signalled or temporary directory removed.

## Test oracles updated

No oracle outside the WRITE_SET was edited. Within the authorised tests,
task 0 mandates these changes:

- `tests/centralstrip_geometry.test.mjs:57`: x upper bound 213→220 and sampled
  width 3→4 m; the capsule assertion is strengthened.
- `tests/centralstripffu_regression.test.mjs:40`: the same driveway expansion.
  Line 41 updates the continuous office-wall extent 13.3..20.5→13.3..16.9,
  matching the mandated shortened office; the wall-blocking assertion remains.
- `tests/centralstrip_integration.test.mjs:42` adds the complete installed-world
  driveway probe, including generated props. The new FFUFU file adds T0–T3
  fails-on-base coverage and office/kerb clearance assertions.

All historical source hashes, source-text gates, protected-tree snapshots and
caps remain enabled and unchanged.

## Incidental

None. No census/registry/count/snapshot fixture edit was needed.

The functional fixes and private before/after evidence are ready for review.
Task 3 and the historical N155 street-view margin still require follow-up;
neither passing geometry tests nor an unqualified camera proves those gates.
No push, deployment, release, install, external network fetch, credential read,
sudo or child agent was used.

STATUS: NO-GO: photo layout/density gates, reliable four-view calibration and historical N155 street-view margin remain unmet
