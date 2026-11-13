# SC08RF — schools QA-tool fix round

GO for QA-tool findings 1–3. Product acceptance remains failed: T3 8/44 full passes (13/44 near checklists), T1 14/44. R001 stays OPEN. This report makes no product-release or owner-approval claim.

## Provenance and scope

Pinned dispatch base: 15df11cd63ca135e9ad62ee2d762f714ae8429dd. Own branch: mac/SC08RF. Evidence E: /Users/macstudio/hp-world-work/jobs-out/SC08RF. The requested git merge --no-ff fix/SC08R returned Already up to date because that ref points to 2d17603b. Local SC08R commit.json identified the actual completed commit 89f7782a103596a0e5d679e354b96eabe7ab4be9; its report/tool/21-case policy were verified and merged with --no-ff as 0c5154e0bf62f6fedc11aa3e2017237c53338828. No shared ref was moved. See provenance.json.

Read CLAUDE.md, relevant KNOWLEDGE.md, docs/schools/KNOWLEDGE_SCHOOLS.md, SC06R/SC07R reports and supplied SC08 inputs. All ten pinned-base contracts pass (requires.json); dependency SHAs and pre-edit consumers are in dependency.txt/census.txt. This round changes only schools_tour.mjs, additive sc08_policy cases, QA.md and this report. The unchanged SC08R report is an imported prerequisite. tourStops, viewsFor and schools_views.json remain byte-identical; the original 21 cases remain unchanged. Top-level tool imports remain Node built-ins plus schools/data.js. Incidental: none. Product files and KNOWLEDGE.md are unchanged (scope.json).

## Corrections and failing-first evidence

1. Overhead rejection now exempts only foliage/veg. Front-sided road, terrain, ground and unknown roofs above the camera invalidate it. Real-Three policy cases include the exact y=8 m road roof over a y=1.6 m camera, both sides of the 40 m boundary, and school foliage. The reverse overhead ray no longer loses a roof within 2 cm of its upper endpoint.
2. Overview candidates are deterministic, canonical 30 m / h12 first when in radius, then stratify 6 distances, 8 headings and 3 heights within 48 candidates. All 41 in-radius T3 schools now have overview images, including w240967595 and w242000287. Every overview records kind=over and its own delta/selection. A T3 full verdict now requires the overview. Failed poses still produce evidence and FAIL.
3. Painted sign instances supply a 3×2 grid, four corners plus top/bottom centre-column samples. Acceptance requires at least 5/6 clear rays, a front-facing plate wholly in frame and projected height ≥24 px, using each candidate's camera projection and a live re-probe. School foliage stays veg and blocks sight rays. Missing plates fail closed. Real-Three tests prove a tree across the left edge rejects the centre pose and chooses a clear lateral pose, 5/6 is accepted, 4/6 is rejected, and small/out-of-frame signs fail.

Pinned-base regression: 0 pass / 1 assertion failure, requiring the overhead probe; no syntax error, timeout or skip. Against the exact SC08R tool, all seven new cases fail by assertion, including road_bridge_fixture: non-foliage roof accepted an interior camera. Final policy: 28 pass / 0 fail / 0 skip in plain Node and twice with --import ./tests/net/register.mjs. Evidence: failing-first.json, policy-pinned-base-red.tap, policy-sc08r-red.tap, policy-plain.tap, policy-preload1.tap, policy-preload2.tap. Historical tool blobs were tested in task-local mirrors with the exact Git source and unchanged pinned product dependencies.

Required CPU regression: 300 tests, 295 pass / 5 fail / 0 skip. All five failures are identical on a detached worktree at the pinned base: E10's two undeclared pinned inputs, NX225's E10/NX20 wrappers and SC07/SC07R's stale world hashes. Assertion values and normalized signatures are retained in regression-classification.json. JS i18n, content i18n and brand scans each exit 0. The 27 checks in tool-validation.json pass.

## Selected regression

Command (5400 s timeout, no full suite):

    node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 15df11cd63ca135e9ad62ee2d762f714ae8429dd --run --no-cache --test-timeout 240000

Literal result:

    TEST_SELECT pass=839 fail=58 files=61 ms=1035545 skip=10

Selection is full=false, 62 files selected including one TEST_SELECT_DARWIN_SKIP (watchdog /proc fixture, base/env). The Mac-wide slot wait was 884276 ms and completed normally. 56 detailed failures/aggregates reproduce on the pinned base; 2 browser admission failures are resolved by a targeted rerun of the selected NXJc/NXJcc file, headless, 2 pass / 0 fail. The original TEST_SELECT result is retained. See selector-classification.json, base-selector-*.log, base-i1e.log and selected-browser-rerun.log. Normalization removes only roots, durations, stacks and blank/line-end whitespace; assertion payloads remain. Optional inherited skips are preserved. No school-policy case skips.

The existing I1e fixture failed on missing /proc and left a detached child/grandchild alive on both trees. Exact PIDs from this session's saved subtrees were terminated leaf first; every signal rechecked live ancestry through the owned invocation and cwd inside this worktree/E. No worker assertion was changed or promoted. owned-cleanup.jsonl preserves all four SIGTERM checks. No foreign process, port or temporary directory was targeted.

## Native sweeps and owner frames

Both sweeps use openGame's project GPU lock, ephemeral loopback ports, 10:00, decor on (2026-11-20T09:00), seed 314159 and capture-only fabfree=0. Actual __hp.tier is 3/1 respectively; __hp.gpu is ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). No software renderer is accepted. Tool SHA-256 5136a3c37fb27f87a08fc58e78ed80055b68b60c2c816bb0dcab0846f8e582e4 matches the frozen source in both runs. Source/policy freeze: 2026-11-13T20:21:19.919Z.

ASSETS_SHA 0120be106238e95d8db230ce960061a1defa15ec was extracted from local Git into a read-only task-owned mirror: 2798 filled paths, checkout precedence preserved, all 27 old 404 paths returned 200. No download/install. overlay.json records paths/free space. Temporary mirrors, extracted assets and detached base were removed after their consumers completed (cleanup.json).

| Measure | T3 | T1 |
|---|---:|---:|
| Rows: core + anchors | 40 + 4 | 40 + 4 |
| In-radius near images | 41 | 41 |
| Overview images (kind=over) | 41 | NA |
| Clear near probes | 31/41 | 31/41 |
| Overview numeric passes | 32/41 | NA |
| Overview passes after image review | 22/41 | NA |
| Near checklist passes | 13/44 | 14/44 |
| Full passes | 8/44 | 14/44 |
| Residency timeouts | 0 | 0 |
| Console / HTTP / coach / context losses | 0/0/0/0 | 0/0/0/0 |
| Minimum luma stddev / ≥4 | 17.7616 | 22.2560 |
| Core corridors sampled / hit count | 37 / 0 | 37 / 0 |

Both CLI sweeps exit 1 because product/manual gates fail; this is retained. The three gates beyond 1584 m have no GPU attempt: n2495921972, w240654959, w241211253. Each other school is resident-ready and captured. All 16 review pages (≤6 schools/page), every near/over tile and available 2× crop were viewed. sweep.raw.json and autoChecklist retain the original numeric failures; sweep.json, index.html and visual-review.json add explicit manual judgments. Anchors use gate-only automatic probes; other judgments are manual, with planner OSM marked NA. A sampled ray PASS never overrides a failed image review or proves a whole unobstructed campus.

R001 has 19 unresolved reviewed overviews: nine numeric failures (n2481335132, n2496861311, n2496907434, n6362887562, thcstp, w1120513526, w240967595, w242183726, w242192608) plus ten numeric passes whose images do not expose enough of the campus/yard. Its complete fresh list and evidence are in R.json. G6 is FAIL, not a full-pass claim.

Three fresh owner PNGs, their poses, native tier/GPU, source hashes and image-review notes are in owner/frames.json:

- owner/mn_near_10.png: w240463782 remains FAIL, 4/6 sign rays clear; 36 near attempts find no accepted view; parcel_rails blocks the gate. This obstructed frame is not accepted.
- owner/t3_w240967595_over_10.png: formerly absent overview now exists within radius; its probe remains FAIL (2/6 sign rays clear).
- owner/t3_w242000287_over_10.png: formerly absent overview now exists, 6/6 sign rays clear; the image exposes the yard and campus.

## G1–G8 and open product rows

| Gate | Result | Evidence / limits |
|---|---|---|
| G1 | PASS, base/env listed | 28/28 policy; required regression and selected controls above |
| G2 | PASS | SC03/SC06 geometry, calls, atlas/residency CPU cases in regress.log |
| G3 | PASS | SC05/NQ06 ceremony/clock CPU cases in regress.log |
| G4 | CITED FAIL; fresh scans pass | SC08R identity visibility remained failed; fresh image review still records obscured identity areas |
| G5 | CITED PASS | SC08R ON lite/full and water exit 0 |
| G6 | FAIL | Fresh T3 8/44, T1 14/44; R001 open |
| G7 | CITED FAIL | SC08R T3 sc_thpt p95 +0.95 >+0.3 ms; T2 sc_cluster +0.45 >+0.3 ms |
| G8 | CITED PASS | SC08R paired textures -4 ≤1, geometries -6 ≤2; resident4 ≤8, tex10.0625 ≤12 MiB, slots8 ≤8, contexts0 |

G4/G5/G7/G8 are cited as requested for this tool-only round; no additional diagnostic/performance/soak GPU run was made. Compared with SC08R, school runtime/content, world, terrain, assets, lib and shared font source match. The dispatch also contains 53 upstream changes elsewhere since that historical measurement; citations.json lists them and records the limit. Historical citations are not fresh whole-dispatch certification. This round itself changes no product source. gates.json retains provenance, commands, tiers/GPU, numbers and R rows.

| R | State | Owner / follow-up |
|---|---|---|
| R001 | OPEN | Overview acceptance remains failed for 19 in-radius schools; candidate/image coverage is fixed. Scene visibility needs the product owner; retain QA evidence in schools_tour. |
| R002 | CLOSED for the QA tool | Non-foliage overhead rejection verified by real-Three regressions and both sweeps. |
| R003–R005 | OPEN | data.js via gen_schools.mjs: three outside-radius gates; no GPU attempt. |
| R006–R064 | Carried forward, unfixed | Original product owners/scopes/evidence retained in R.json and [SC08R_REPORT](SC08R_REPORT.md); fresh checklist observations attached, no product closure claimed. |
| R065–R066 | OPEN, CITED FAIL | Original G7 product budget findings; no product changes in this round. |

The sign-grid finding is fixed and separately verified by policy + fresh mn evidence. Product findings remain outside this write set.

## 44-school reviewed checklist

Each paired cell is T3/T1. P=PASS, F=FAIL, N=NA with the planner/manual reason retained in sweep.json. Over is T3 only. Full also requires the numeric shot verdict. Evidence for every row is its tier sweep.json entry, image/crop and review page.

| School | Gate | Sign | Name | No logo | Fence | OSM | Yard | Pole | No duplicate | Corridor | Over | Full |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| n2481335127 | P/P | P/P | P/P | P/P | N/N | N/N | N/N | P/P | P/P | P/P | P | P/P |
| n2481335128 | F/F | F/F | F/F | F/F | N/N | N/N | N/N | F/F | P/P | P/P | P | F/F |
| n2481335129 | P/P | P/P | F/P | F/P | N/N | N/N | N/N | P/P | P/P | P/P | P | F/P |
| n2481335132 | F/F | F/F | P/P | P/P | N/N | N/N | N/N | F/F | P/P | P/P | F | F/F |
| n2495921972 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F |
| n2495948281 | F/F | F/F | P/P | P/P | N/N | N/N | N/N | P/P | P/P | P/P | P | F/F |
| n2496861311 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/F | P/P | P/P | F | F/F |
| n2496861315 | P/P | P/P | F/P | F/P | P/P | N/N | P/P | F/F | P/P | P/P | F | F/F |
| n2496907434 | P/P | P/P | P/F | P/F | N/N | N/N | N/N | F/P | P/P | P/P | F | F/F |
| n2497005986 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | F/F | F/F | P/P | F | F/F |
| n2497017032 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | P | P/P |
| n4635088993 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | F | F/P |
| n6362887562 | P/F | P/F | P/P | P/P | P/P | N/N | P/P | F/P | F/F | P/P | F | F/F |
| n6950433560 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | F/F | P/P | F | F/F |
| n6953632305 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | F/F | F/F | P/P | F | F/F |
| n6959335300 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | F/F | P/P | P | F/F |
| n9685819524 | P/P | P/P | F/F | F/F | P/P | N/N | P/P | P/P | F/F | P/P | P | F/F |
| nvt (anchor) | P/P | F/F | F/F | F/F | P/P | N/N | F/F | F/F | F/F | F/F | F | F/F |
| r14484151 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P |
| saomai (anchor) | P/P | F/F | F/F | F/F | P/P | N/N | F/F | P/P | P/P | F/F | F | F/F |
| thcsnq (anchor) | F/F | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | P | F/F |
| thcstp (anchor) | F/F | F/F | F/F | F/F | P/F | N/N | P/F | F/F | F/F | F/F | F | F/F |
| w1120513526 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P/P | F | F/F |
| w1124706317 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P | F/F |
| w240409589 | F/F | F/F | F/F | F/F | P/P | P/P | P/P | F/F | P/P | P/P | P | F/F |
| w240457742 | P/P | P/P | P/P | P/P | P/P | F/F | F/F | P/P | P/P | P/P | P | F/F |
| w240463782 | F/F | F/F | F/F | F/F | P/P | P/P | P/P | P/P | P/P | P/P | P | F/F |
| w240524814 | F/F | F/F | F/F | F/F | F/F | F/F | P/P | F/F | P/P | P/P | P | F/F |
| w240654959 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F |
| w240674455 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P | F/F |
| w240967595 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P |
| w241073073 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | P/P |
| w241211253 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F |
| w241457661 | P/P | P/P | F/P | F/P | P/P | P/P | P/P | P/P | P/P | P/P | P | F/P |
| w241457662 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | P/P |
| w241574815 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | P/P |
| w241574834 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | F | F/F |
| w241574835 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P |
| w242000287 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | P/P |
| w242019416 | P/P | P/P | P/P | P/P | P/P | P/F | P/P | P/P | P/P | P/P | P | P/F |
| w242055607 | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P/P | P/P | P/P | P | F/F |
| w242183726 | F/P | F/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P |
| w242192608 | F/F | F/F | F/F | F/F | P/P | F/F | P/P | F/F | P/P | P/P | F | F/F |
| w680305271 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | P/P |

## Scope, self-review and lesson

scope.json/provides.json and git diff --check pass; every original policy case is unchanged, and golden views are unchanged. Incidental: none. The report in E is byte-identical to docs/SC08RF_REPORT.md. self_review.md audits the requested task and A0–A9, with the RF citation/LEAN overrides explicit. No child agents, push, deployment, release, installs, downloads or product fixes were used.

SC08RF (2026-11-14): an elevated road roof is still an interior obstruction. Classify vegetation before the school prefix, probe the actual plate across its width, and keep a manual campus review even when sampled rays pass. Always capture bounded failed alternatives as evidence, label overviews correctly, and include them in the full verdict. KNOWLEDGE.md remains read-only.

STATUS: GO
