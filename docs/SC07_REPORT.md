# SC07 — schools2011 world integration

The original SC07 integration was implemented behind the default-off flag, with all eight owned regressions passing. Its initial review recorded NO-GO for native gate collisions and downstream TXP1 consumers outside that job's write set. The SC07FU addendum below records the subsequent function-review fixes and their acceptance evidence.

Pinned BASE and initial HEAD: `4b4090a3ff20918129aa6a8735dcc98bc2853db7`. Branch: `mac/SC07`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/SC07`. Native host: darwin/arm64, Node v24.22.2. No stale branch reference was used as a diff or comparison target.

## Implementation and wiring

`js/schools/flag.js` imports only generated data, defaults false, safely parses the query, and returns independent deeply frozen point-pair claims in data order. Invalid eligible rings throw a TypeError containing the school ID, including sparse, degenerate, intersecting and non-finite geometry.

Four marked additions in `world.js` cover imports (line 2), the build flag (722), claims (17732), and initialization (21202). Exactly 34 core synth 0/1 parcels are claimed after procedural landmark sites and before real fabric. After `buildProcLandmarks`, literal dynamic imports load the runtime and ceremony parser. Literal `loadContentTable` calls register names and decoration and pass both tables unchanged. The ceremony response is checked, parsed, and injected. The handle is assigned at `world.schools`, with exactly one updater calling `h.tick(dt, t)`. The source outside these additions is byte-identical to BASE; `schoolCompound`, `txSchool`, main, and LM registry files were not edited.

The 13 injected keys are scene, tier, schools, anchors, names, decorTable, ceremonyTable, search, flagOn, viewer, addCollider, lmSolid and groundHeightNoDeck. The viewer reads the existing live position object. Collision and terrain closures are the actual world closures. Optional lang/now/clock/doc retain the runtime defaults. The manifest has exactly one new include immediately after discover/spots, covering both school JSON files; every other manifest value is unchanged.

## Acceptance A0–A7

| Gate | Exit / result | Evidence in E |
|---|---|---|
| A0 | 0; 17/17 pinned source requirements; API/JSDoc and design reviewed | requires.json, wiring.json |
| A1 | 0; 417 census hits, one keep/owned decision per hit; no outside edit needed | census.txt, census-decisions.txt |
| A2 red | 1; first assertion: `SC07 292 RB centres survive inside core school polys`; missing claim-block assertion also red; no syntax error, timeout, skip or TODO | base-red.tap, base-red-current.tap |
| A2 final | 0 twice with preload and 0 plain; 8/0/0/0 pass/fail/skip/TODO, identical names and deterministic diagnostics | final-1.tap, final-2.tap, plain.tap, own-results.json |
| A3 | 0; 29 added lines, zero removed, every addition inside markers; stripping blocks restores exact BASE bytes | world_diff.json, source-gates.log |
| A4 | Raw diag exits OFF/full=1, OFF/lite=1, ON/full=1, ON/lite=124; BASE full=1/lite=124; independent lite retry OFF=1/ON=124 | gpu-results.json, base-gpu-results.json, retry-gpu-results.json, diag_*.log |
| A5 | OFF=0; ON=1 due new gate collisions; school construction/claims/RB/visibility checks pass | probe_off.json, probe_on.json, corridor-diagnosis.json, gate-solid-proof.json |
| A6 fixed | 1; 317 pass, 2 inherited Pages failures, 0 skip/TODO; BASE Pages reproduces both named assertions | regress.tap, base-pages-linked.tap |
| A6 policy | JS/content/brand/waterbfs=0; pre_c2c=1 on both trees, 801 findings each, zero new findings after world-line remapping | cpu-results.json, policy-comparison.json, pre_c2c.json, base-pre_c2c.json |
| A6 selector | 605/605 selected files covered, full=false; original exit 124 at 2700 s, continuation exit 1 for the remaining 115 files; all six continuation failures reproduce on BASE | selection.json, test-select.log, test-select-continuation.log, selection-coverage.json |
| A7 | 0; exactly six authorized files; all Provides match; world text 517 BASE/517 candidate, zero new errors; added JS has zero scanJsLiterals/brandHits | scope.json, provides.json, text_gate.json, final-1.tap |

Mac source admission checks BASE symbols rather than reading final_gate.log; log-only merge markers are N/A. BASE history contains SC01/SC01FU and SC06 merges. The supplied selector matches the common primer script byte-for-byte (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). NQ06.md's exact deadline helper was not supplied; E/deadline.mjs uses the prior SC06 helper, checks ancestry/cwd before signals, and bounds long commands. BASE comparisons use a detached checkout under E, with both dependency directories linked to the candidate's identical existing package directories (runtime-links.json). Initial unlinked DB comparisons are retained with an unlinked- prefix and excluded from final classification.

## Native evidence and blockers

All measured successful boots use `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, through gpulock. Full is TIER 3; successful lite OFF boots are TIER 1. No software renderer, quality downgrade, launch.mjs edit, or renderer substitution was used. Completed diag boots have clean gameplay invariants; raw failures are missing asset HTTP 404s (also BASE), with connection resets in the first OFF/lite run. ON/lite exits 124 with the same closed-browser stack on BASE and the candidate retry. These environment results remain recorded rather than being called successful G5 runs. The shared PW_PATH override resolves the same Playwright export on both trees, including the initial GPU comparisons before local dependency links were added (playwright-parity.json).

Both live probes settle for 20 seconds after teleport. OFF has zero school claims, no handle and no school meshes. ON has 34/34 claims, zero surviving non-dead RB area centroids in core school polygons, 40 built schools, and seven visible nearby school mesh batches. No `[schools2011]` warning occurs in the ON probe. Observed T3 school stats at that pose: resident=2, calls=3, tris=2880, texMiB=10.0625; this is a pose observation, not a performance certificate.

The 0.8 m corridor is sampled every 0.1 m from 3 m outside to 4 m inside each core gate, comparing circle multisets with 0.01 m tolerance and calling the actual `world.landmarkHit(x,z,0.4)`:

- `r14484151`: four new landmark hits from d=-3.7 through -4.0. At d=-3.7, the point is (-285.910483,416.556492), only 0.367777 m from the first SC02 block boundary, inside the 0.4 m player radius. The unchanged planner/data dependency therefore does not provide the required corridor clearance.
- `w240409589`: eight new circle hits from d=1.7 through 1.0; circle (594.574389,792.054911), r=0.85. It has no matching OFF circle within tolerance.
- Existing obstructions are separately retained for n6953632305, n6959335300, w241574815, w241574835, w242055607 and w242192608. They were not silently removed from either world.

The pinned renderer dependencies also have a confirmed TXP1 gap: signs.js:191 and decor.js:66 draw raw strings with fillText; index.js:127–152 clones the names table before passing it to the atlas. Their bytes match BASE. SC07 registers and passes both tables correctly at its boundary, but cannot complete the downstream migration within its write set. See dependency_text_gap.json. The world-only text gate adds zero findings and does not certify these consumers.

NQ13 still owns the content/nq manifest row. That row is absent on this BASE. The checkout has ceremony.json, so the live ON probe initializes; a Pages shipment without NQ13 will warn and leave schools uninitialized while earlier claims remain. No NQ manifest row was added or changed here.

## Regression classification and scope

The original selector completed root (1430 pass / 15 fail / 8 skip), V2 (2594/21/2), Pages (205/6/0), and other (704/0/8). All 15 root failures reproduce on detached BASE with unchanged sources. V2's named failures reproduce on linked BASE, including Linux /proc/prctl/prlimit constraints and existing policy pins, with two original NXJC timeout assertions separately retained: isolated BASE and candidate NXJC rechecks both pass 2/2. The unrelated G17b cups DOM parity assertion varies by viewport on both trees; standalone linked BASE/candidate each give the same 92 pass / 4 fail result. All six Pages failures reproduce on linked BASE. The eight SC07 tests pass through the selector's plain nested mode, with zero owned skips/TODOs. See failure-comparison-before-server.json, g17b-comparison.json and the cited raw logs.

The original 2700 s selector deadline interrupted server/test/nx110_ownership.test.js after 490 unique files had completed. Fresh process/cwd checks authorized the recorded SIGTERM group, and the original selector/runner exited; deadline-signals.jsonl retains the checks. The unchanged supplied selector's exported runTests resumes the 115 remaining server files, starting the interrupted file from its beginning. Selection coverage is the exact union of the conservative completed prefix and continuation; no file was removed and no full suite was run. The original server prefix has two inherited failures, reproduced in base-server-i1.tap (/work path and /proc). The continuation has six inherited failures: two NX140 error-observation assertions and four NX170/196/197/203 census assertions, reproduced in base-server-nx140.tap and base-server-census.tap. Partial-prefix assertion totals are not presented as a fabricated aggregate.

Official continuation line (115 files; complete original selection coverage is 605/605):

```text
TEST_SELECT pass=1167 fail=6 files=115 ms=1279202 skip=3
```

Missing /proc watchdog tests leak fixture processes on both trees. Owned leaves were stopped only after fresh PID ancestry/cwd checks; E/owned-cleanup.jsonl records every actual signal. No foreign process or port was signaled or freed. QA servers use ephemeral loopback ports and close through their own stdin channel. Code/test/manifest hashes have remained fixed since 00:40:17 UTC, before the feature deadline; native gates completed before the GPU deadline (feature-freeze.json). Final self review is E/self_review.md; the commit is recorded separately in E/commit.json.

Only the six WRITE_SET files are modified. Incidental: none. No push, deploy, install, release, flag-default flip or owner approval is claimed.

## SC07 (2026-11-15)

Preserve the original world source with additive marked blocks and independently test RB area centroids from generated data. Passing synthetic runtime gate tests does not establish clearance for real campuses: validate native polygon solids through the full requested approach length and player radius. Register content at the integration boundary, pass it by reference, and check that downstream consumers preserve UiText registration. Keep live viewer and collision closures intact; do not hide a dependency gap by filtering static collision data.

Original SC07 status: NO-GO for new core-school gate collisions and incomplete downstream TXP1 consumer migration.

## SC07FU function-review addendum — 2026-11-13

Pinned base / initial HEAD: `d1a871a1f3735081efc839eeac4f1fea944dec9b`; branch `mac/SC07FU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/SC07FU`. All comparisons use that pinned commit.

The world claim marker and `schoolClaimPolys` preconditions match. The names-clone precondition is already absent on the pinned base: commit `6589ac586` passes the registered table directly to `createSchoolSignAtlas`. The new hermetic test still drives `initSchools` through detail publication, sign acquisition and painting with registered real content and a fake canvas. Reintroducing a table clone through the isolated `clone-control.mjs` load hook makes that exact test fail with `ui_text_unregistered`; the pinned implementation passes it.

The OSM-block access envelope now reaches 4.5 m inside the gate, covering the final 4 m sample plus the 0.4 m player radius and rounding margin. This changes only `r14484151`'s plan: its first block is shaved by the planner's existing deterministic fitting search; both blocks remain. Gate positions, generated data, schema, keys and all four `SCHOOL_ANCHORS` are unchanged. `node tools/gen_schools.mjs --check` exits 0.

The reported `w240409589` circle belongs to a shared parked-car owner. A hermetic run of the real prop generator reproduces (594.574389, 792.054911, r=0.85). The school runtime now registers core entrance `plaza` claims before props are built, allowing the existing open-space parking rule to reject that entire owner during placement. Nearby permitted cars remain. The claims cover gate width plus 2 m and 4.5 m along each side of the gate normal; they share the static lifetime of school colliders.

The school sign consumer now retains layout character offsets and supplies `uiSlice(entry.text, start, end)` directly to `drawUiText`. This preserves wrapped text and makes its provenance explicit to the unchanged source scanner. The existing SC06 fixture registers both names and decoration with `contentTable`; all its original assertions are preserved. No text scanner, content baseline or content JSON was edited.

| Check | Result | Evidence |
|---|---|---|
| New regression on pinned base | 1 pass / 5 fail; exact parked car and `r14484151` block clearance fail | `base-red.tap` |
| New regression, final plain Node | 6 pass / 0 fail / 0 skip / 0 TODO | `final-plain.tap`, `plain-changed-tests.tap` |
| All school tests with prescribed register and concurrency=1 | 115 pass / 0 fail / 0 skip / 0 TODO | `schools-final.tap` |
| Changed test files, plain Node | 26 pass / 0 fail / 0 skip / 0 TODO | `plain-changed-tests.tap` |
| Hermetic corridors | 40 core gates × 213 samples × 4 tiers; radius 0.4 m; zero school-owner hits | `schools-final.tap` |
| Existing SC04/SC06 base comparison | Base 14 pass / 21 fail; final 35 pass / 0 fail in the school group | `base-existing-schools.tap`, `schools-final.tap` |
| JS/content i18n and brand | exit 0; no added JS findings, no content errors, no brand hits or stale allowances | `i18n-js.json`, `i18n-content.json`, `brand.log` |
| Publication audit | 826 base errors → 824 final; zero added; changed school modules have zero findings | `base-pre-c2c.json`, `pre-c2c.json`, `source-review.json` |
| Water connectivity | exit 0 | `waterbfs.log` |

The hermetic corridor test samples d=+3 m toward the street through d=-4 m inside at 0.1 m intervals. It checks the central radius-0.4 m player disc and two additional lateral tracks at ±0.4 m against all registered school circles and block polygons. The six known OFF-world obstructions remain listed: `n6953632305`, `n6959335300`, `w241574815`, `w241574835`, `w242055607`, `w242192608`.

The required supplied selector completed all 494 selected files (`full=no`), with the final selection identical to the one exercised. Runtime and test source hashes stayed fixed throughout the run. Every school test passes through its normal plain-Node nested mode. The five groups report root 520/7/2, V2 2576/22/2, Pages 176/6/0, other 672/0/8 and server 1959/5/5 (pass/fail/skip).

```text
TEST_SELECT pass=5903 fail=40 files=494 ms=3468808 skip=17
```

`selection-results.json` classifies all 14 failing files with pinned-base evidence. Mac-only `/proc`, `prctl`, `/opt/box` and `/work` failures are `base/env`. Both native NXJ browser assertions hit the same shared-GPU admission timeout on base. Existing G17 DOM assertions fail on both trees with viewport-dependent counts; all six Pages failures reproduce on base. NX140's two error-observation controls fail on base, and its child-RSS ceiling repeats on both trees with unchanged limits. No scanner, assertion, resource cap or baseline is relaxed. Selected browser tests run headless as selected; the full suite is never run.

One native browser boot completed successfully from 2026-11-13T03:53:31.063Z through 2026-11-13T03:54:25.085Z, flag ON and quality full. TIER 3, GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, through gpulock. The two target teleports each settled for 20,001 ms. Both raw-data and rounded-planner gate normals have zero target hits across the required 0.8 m passage and the additional wider tracks. No page error or `[schools2011]` warning occurred. Screenshots `live-r14484151.png` and `live-w240409589.png` were visually inspected.

The runtime built all 40 schools, registered 34 campus landmark claims plus 40 entrance plaza claims, and retained 65 school block solids. At `r14484151`, resident=3, merges=3, sign slots=4; at `w240409589`, resident=2, merges=4, sign slots=6. Both target IDs are resident at their poses. Each pose reports 3 school calls and 10.0625 MiB of school textures; these are pose observations, without a performance certificate.

All 40 core gates are listed below. Centre hits use the actual `world.landmarkHit(x,z,0.4)` and every world circle at 71 positions, d=+3 m outside through d=-4 m inside. Raw/planned normals agree: 38 gates have zero centre hits; the remaining two are already on the supplied OFF-world exception list. All six historical OFF exceptions remain listed and outside this follow-up's fix scope. This single ON boot does not remeasure OFF acceptance.

The extra ±0.4 m centre tracks also use radius 0.4 m, so they sweep a wider 1.6 m envelope. Their isolated `n6362887562` hit is a radius-0.55 tree at (264.740673, 370.531641), d=+3, side=+0.4; the required centre passage is clear. Both target gates clear these wider tracks too. The two remaining historical centre obstructions are circles at `w241574815` (60 hits) and `w241574835` (14 hits); no landmark-solid centre hit occurs at any gate.

| Core school | Centre hits, raw / planned (71 each) | Wider edge hits (142) | Note |
|---|---:|---:|---|
| `n2481335127` | 0 / 0 | 0 |  |
| `n2481335128` | 0 / 0 | 0 |  |
| `n2481335129` | 0 / 0 | 0 |  |
| `n2481335132` | 0 / 0 | 0 |  |
| `n2495921972` | 0 / 0 | 0 |  |
| `n2495948281` | 0 / 0 | 0 |  |
| `n2496861311` | 0 / 0 | 0 |  |
| `n2496861315` | 0 / 0 | 0 |  |
| `n2496907434` | 0 / 0 | 0 |  |
| `n2497005986` | 0 / 0 | 0 |  |
| `n2497017032` | 0 / 0 | 0 |  |
| `n4635088993` | 0 / 0 | 0 |  |
| `n6362887562` | 0 / 0 | 1 | wider diagnostic: tree |
| `n6950433560` | 0 / 0 | 0 |  |
| `n6953632305` | 0 / 0 | 0 | historical OFF exception |
| `n6959335300` | 0 / 0 | 0 | historical OFF exception |
| `n9685819524` | 0 / 0 | 0 |  |
| `r14484151` | 0 / 0 | 0 | target: clear |
| `w1120513526` | 0 / 0 | 0 |  |
| `w1124706317` | 0 / 0 | 0 |  |
| `w240409589` | 0 / 0 | 0 | target: clear |
| `w240457742` | 0 / 0 | 0 |  |
| `w240463782` | 0 / 0 | 0 |  |
| `w240524814` | 0 / 0 | 0 |  |
| `w240654959` | 0 / 0 | 0 |  |
| `w240674455` | 0 / 0 | 0 |  |
| `w240967595` | 0 / 0 | 0 |  |
| `w241073073` | 0 / 0 | 0 |  |
| `w241211253` | 0 / 0 | 0 |  |
| `w241457661` | 0 / 0 | 0 |  |
| `w241457662` | 0 / 0 | 0 |  |
| `w241574815` | 60 / 60 | 118 | historical OFF exception |
| `w241574834` | 0 / 0 | 0 |  |
| `w241574835` | 14 / 14 | 19 | historical OFF exception |
| `w242000287` | 0 / 0 | 0 |  |
| `w242019416` | 0 / 0 | 0 |  |
| `w242055607` | 0 / 0 | 0 | historical OFF exception |
| `w242183726` | 0 / 0 | 0 |  |
| `w242192608` | 0 / 0 | 0 | historical OFF exception |
| `w680305271` | 0 / 0 | 0 |  |

Evidence: `live-probe.json`, `native-corridors.md`, both PNGs and `live-probe-admission2.log`. Two short CLI admissions and one 30-minute admission timed out before browser launch; the renewed request acquired the shared lease at 03:53:30.999 UTC. Exactly one live-probe browser boot ran, with its browser, static server and lease closed normally.

The checkout reports 18 HTTP 404s for 10 unchanged external asset paths (models, horizon and audio), with 13 console resource errors. Those files are absent on both the pinned base and candidate (`asset404-parity.json`). School initialization, detail commits and corridor measurements complete, with zero JavaScript page errors. This function-review GO does not certify asset shipment or publication; the inherited publication findings remain recorded.

Incidental: none. `js/world.js`, `js/main.js`, `flag.js`, generated data and school content retain exact pinned-base bytes. No push, deploy, release or default-flag change is part of this follow-up.

STATUS: GO
