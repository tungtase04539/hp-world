# NX209 — BV Hữu nghị Việt Tiệp roof read and phone night capture

Base: `1abebdddd253417de81e3c734dacf1d6adbcf29b`. Branch: `mac/NX209`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX209/`.

The roof implementation and the required targeted suites pass. Selected
integration test `tests/nx142_lm_budget.test.mjs` introduces an unresolved
historical-geometry-pin failure: it requires the exact original 2841/2471
hospital triangles, while this task permits extra detail up to 2984/2595.
That test is outside WRITE_SET and remains unchanged. This is not base/env.

All 11 source contracts pass. The three required literal merge-log markers
have not been supplied or found in Git history or 251 local log files. The
corresponding dependency merge commits are ancestors of the pinned base:
NYAf `ff350ca6`, NYAeF `fd2807b3`, CIFIX30 `4c58e16e`.
Evidence: `requires.txt`, `local-marker-search.txt`, `dependency-provenance.txt`.
These commits do not substitute for the required literal log records. No
markers were created.

| Tier | Base triangles | Final triangles | NYAf limit | NX126 limit | Calls before/after | Call limit |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| T3 | 2841 | 2955 | 2984 | 5029 | 6 / 6 | 7 |
| T1 | 2471 | 2585 | 2595 | 5029 | 6 / 6 | 7 |

All flat parts receive deterministic concrete lightness variation. One box and
four complete inner-face/cap parapets consume 114 triangles at each tier. The
next whole parapet does not fit the remaining 29/10 triangles. Pitched roofs,
sign geometry, night lighting, budgets, registry, index and cache version are
unchanged.

The box measures 5.6 by 4.4 m, rises 3.11931 m and has a measured minimum corner
inset of 10.82821 m. Its bounded half-metre edge probes require 1.8 m clearance,
which guarantees at least 1.5 m between probes. Cap width is 0.25 m and parapet
height remains 0.8 m. The completed parapets belong to parts `1019670892`,
`1019670889`, `1019670898` and `1019670894`, in descending area order.
The remaining large flat part has 8 edges and needs another 32 triangles.
The actual flat roof lightness shifts range from -5.59388% to +4.90559%.

The new Node regression was written and run before production edits. Both roof
checks fail on base for the intended missing height bands; the other four
checks pass. Final: 6 pass, 0 fail/skip. Rays originate at the same camera 110 m
from the site centre, elevation 35 degrees, and target a world-aligned 2 m grid
on the roof plane of each part. The nearest front-facing triangle across all buffers
is classified inside that part. The largest flat part `1019670892` changes from
one band to roof band 0 and box band 6 (0.5 m bands), with 8 box-top samples,
2 cap samples and 6 inward-face samples at both tiers.

Base/final NX126: 5/5 pass each. Base A11: 16/16; base NX142: 24/24;
final A11 plus NX142: 40/40. The independent roof audit verifies 2780/2410 unchanged
base triangles outside the 61 flat-roof triangles at T3/T1, 19 per-part roof colours, box height and
inset, and that all added triangles use the existing `flat|core` batch.

The final accepted GPU capture set is in `gpu/t2m/` under the evidence directory.
It uses one browser lifetime with sequential base/final contexts under the shared
GPU lease and `--use-angle=metal`. Both scenes use the golden phone profile:
390 by 844 CSS pixels, DPR 3, mobile and touch, qaTier=1, qaProfile=T2M.
`gfx2=core` activates the profile, verified as `__hp.gfx.profile.id === 'T2M'`
with source `qaProfile`; the first two capture sets requested the profile while
the graphics core was off and are retained as supplementary views only.
Every PNG is 1170 by 2532 pixels. Every frame reports `__hp.tier=1` and both
`__hp.gpu` and the unmasked renderer as
`ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
Software renderers are rejected by assertion. `gpu-audit.json` verifies the
base/final camera pairs, geometry counters, viewport, renderer, active profile
and the frozen 21:00/10:00 clock to floating-point precision.

Boot parameters include `qa=1&server=off&aq=0&weather=clear&assetsrc=local&time=21:00&timefreeze=1`
and the existing opt-in `lmproc=only:bvviettiep`, plus `gfx2=core`. The retained page clock is set
to 10:00 through `__hp.setTime(10/24)` for the day frame. The base server serves
the pinned hospital module; every other runtime input is unchanged. Fresh
contexts and origins prevent a cached final module from contaminating base.

| Image in evidence | Visual inspection |
| --- | --- |
| `gpu/base-night-sign.png` | Initial ground-level 40.1 m pose: nearby walls frame a narrow alley and hide almost all of the sign. |
| `gpu/final-night-sign.png` | Same occlusion on final; this initial pose cannot establish full text readability. |
| `gpu/base-day-roof.png` | Initial site-centred 110 m view: uninterrupted pale flat planes, red pitched roofs and a blue-grey pitched roof; the largest flat part is clipped by the frame. |
| `gpu/final-day-roof.png` | Same wide pose: a brighter roof rim is visible near the lower left; the box is outside the useful framing. |
| `gpu/accepted/base-night-sign.png` | Elevated 40 m view: left portion of the blue sign and its white name are lit; a foreground roof hides the right portion. |
| `gpu/accepted/final-night-sign.png` | Same pose and partial lit lettering; no visible sign change. Full name remains obscured. |
| `gpu/accepted/base-day-roof.png` | Largest flat part centred from 110 m, elevation 35 degrees: one uninterrupted roof plane with no box or capped inner rim. |
| `gpu/accepted/final-day-roof.png` | Same pose: the raised box and continuous pale parapet rim are clearly visible; neighbouring flat roofs have subtle variation and pitched roofs retain their form. |
| `gpu/t2m/base-night-sign.png` | Active T2M, raised 40 m pose: the whole blue gate board is visible and lit, with small soft uppercase lettering. The larger floating place label is separate from the gate sign. |
| `gpu/t2m/final-night-sign.png` | Same 40 m pose: the gate board remains lit and unobstructed. Its small lettering still needs a phone-readability follow-up; the large place label is not used as proof. |
| `gpu/t2m/base-day-roof.png` | Active T2M, 110 m at elevation 35 degrees: the largest flat roof is an uninterrupted pale plane. |
| `gpu/t2m/final-day-roof.png` | Identical pose and active profile: one raised box and the lighter capped inner rim clearly break up that plane; the neighbouring pitched roofs retain their geometry. |

Night-sign verdict: illuminated, with sign material emissiveIntensity 0.95 at
21:00 and 0 by day at both revisions. The final raised 40 m pose clears the
occlusion, but the actual gate-board lettering is small and soft at phone
scale. Treat full-name readability as a follow-up, independently of the large
floating place label. Follow-up evidence:
`/Users/macstudio/hp-world-work/jobs-out/NX209/gpu/t2m/final-night-sign.png`.
Sign geometry and night lighting were not changed, as required.

Both final T2M captures have zero page exceptions. There are 7 base / 7 final
console resource-404 messages from absent external assets. Every missing final
resource path also occurs on base; full paths and console records are retained
in the GPU summaries. No timing, physical-phone memory or Gate B approval is
claimed. The initial GPU lease attempt timed out while all Mac slots were busy;
the completed captures used the normal lease without overriding it. A capture
check initially expected a string instead of the reported profile object; that
failed before writing a T2M image and was corrected to check its `id`. The
optional clock audit also retained its initial exact-float mismatch before
checking the requested time to machine precision. No production assertion or
regression-test assertion was changed.

`node tools/diag.mjs --port <local QA port> --quality lite --settle 1000`
ran against base and final under the normal GPU lease. Both exit 1 for exactly
six console resource-404 messages. Neither reports an entity, vehicle, traffic
or gameplay invariant failure; all traffic violation counters are zero and the
counts agree (74 vehicles, 36 walkers). These are base/env results from missing
external assets. Logs: `base-diag.log`, `final-diag.log`, `diag-summary.json`.
The earlier base diagnostic lease timeout is retained separately.

`node tools/waterbfs.mjs` exits 0: all five checked destinations are reachable.
The rerun with `HPW_DEBUG_DIR` pointing to the evidence directory retains
`water_debug.png` there. No world, render, asset or shared QA file was edited.

The exact requested selector command was run with the pinned base. Its first
attempt stalled after the Linux-only FIX2FU assertions failed, and was stopped
with exit 137 after retaining `test-select-first-stalled.log`. A second run
added `--test-timeout 120000`; it selected 510/1427 files with `full=no` and
retained `test-select.log`. Files that left child handles alive after `/proc`
failures were cleaned up as failures, with PID/start identities recorded. The
unchanged full-world CPU cache case was stopped after 534.47 s; equal 300 s
base/final probes also time out and are resource-only evidence, not a pass.

The second run reached its 2400 s command deadline in the server group and
exits 124 without a whole-selection `TEST_SELECT` footer. The first four groups
completed: root+net 127, V2 138, Pages 6, other 30 files. The server prefix before
the observed G22 checkpoint contains 61 completed files. The unchanged selector
`runTests` function resumes the 148-file suffix from that checkpoint, with the
original server concurrency 1. `server-resume-coverage.json` records the exact
lists and overlap. A full-suite run was never used. The original aggregate
remains incomplete; the resume footer is reported separately below.

The 148-file server resume did not produce a footer before its deadline (exit 124). No whole-selection totals are claimed.

Separate new-regression receipt from the unchanged selector runner:

`TEST_SELECT pass=6 fail=0 files=1 ms=709`

That six-test, one-file receipt is not the incomplete 510-file A6 aggregate.

The independent base overlay serves the pinned bytes of the sole changed
production module for imports and direct source reads; all other production
files are unchanged. `base-overlay-proof.log` confirms original 2841 triangles,
one height band and zero new parapet hits. Paired raw logs are in `base-env/`;
`base-env-review.json` compares actual error messages and values, normalizing
only owned random scratch names and process IDs in Linux paths.

| Selected failure | Classification and evidence |
| --- | --- |
| `tests/nx142_lm_budget.test.mjs` | **Introduced integration conflict, not base/env.** Final fails exact hospital producer pins: 2955 vs 2841, 2585 vs 2471. Base passes these pins and fails later on the existing aggregate flame ledger. The permitted roof additions cannot satisfy the historic exact counts; changing that test or its budget calibration is outside WRITE_SET. |
| `tests/a10_lm_night.test.mjs`, `tests/world1_ridge_dragons.test.mjs` | base/env: matching Mac geometry hash / ridge failures. Their producer code is unchanged. |
| `tests/e10_hermetic_census.test.mjs` | base/env: the same three pre-existing ungated inputs at NX142, NK1b and script hygiene. |
| `tests/fix2fu_watchdog.test.mjs`, `tests/v2/i1e_activation.test.mjs` | base/env: identical ENOENT `/proc` failures; equal bounded paired runs retain the failures and clean up owned child handles. |
| `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: matching Linux supervisor / startup failures. NX76 differs only in its owned random scratch path. |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | Intermittent base/env SVG sizing: the repeated 390 px night case has an identical zero-size `use` diff on base/final (`g17-sprite-comparison.txt`). The initial base run passed and whole-file failing-variant counts differ; full vector equality is not claimed. |
| `tests/gfx_xb2c_health.test.mjs` | base/env resource timeout under equal 300 s limits; the world/cache assertion did not complete on either revision. |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | Matching base planner failure evidence; the full build-pages pair reaches its external cap before every case completes. The deploy-named test uses `--dry-run` and `stub_wrangler`, without an external account or publication. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | Resource/incomplete: both paired runs hit their caps; whole failure vectors differ and are not classified as identical base/env. |
| `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | base/env: the same absent `/work/i1a-restart-*` and `/proc/self/task/<tid>/children` inputs. |
| `server/test/nx144_gift.test.js`, `server/test/nx145_world_buy_relationship.test.js` | base/env: complete bounded base/final runs reproduce the same failures and actual error values; no server source is changed. |

Required-command evidence and exits:

| Gate / command | Exit / result | Evidence |
| --- | --- | --- |
| A1 `node $OUT/contracts.mjs`, each path read through `git show $BASE:path` | 1: 11 source matches, three unavailable log markers | `requires.txt` |
| A2 `node --test --test-concurrency=1 tests/lm/nx209_bvvt_roof.test.mjs` | Base 1 (4 pass, 2 intended failures), final 0 (6 pass, 0 fail/skip) | `base-red.tap`, `final.tap` |
| A3 `node --test --test-concurrency=1 tests/lm/nx126_bvviettiep.test.mjs` | Base/final 0, 5 pass each | `base-nx126.tap`, `final-nx126.tap` |
| A3 A11 plus `tests/lm/nx142_wave3_register.test.mjs` | Base 0 (16 + 24 pass), final 0 (40 pass) | `base-a11.tap`, `base-nx142.tap`, `final-budget-register.tap` |
| A4 `node $OUT/capture.mjs` with output `gpu/t2m/`, then GPU audit | 0 / 0, active T2M, native Metal | `gpu/t2m-capture.log`, `gpu/t2m/summary.json`, `gpu-audit.json` |
| A5 original diag on the two local QA ports | 1 / 1, identical six asset-404 problems; no entity/traffic violations | `base-diag.log`, `final-diag.log`, `diag-comparison.json` |
| A5 `node tools/waterbfs.mjs` | 0 | `waterbfs.log`, `water_debug.png` |
| A6 `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1abebdddd253417de81e3c734dacf1d6adbcf29b --run` | First stalled 137; bounded second attempt 124; no full aggregate | `test-select-first-stalled.log`, `test-select.log` |
| A6 suffix resume through unchanged selector runner | 124, incomplete; no footer | `test-select-server-resume.log`, `server-resume-coverage.json` |
| A7 scope, read-only byte checks, `scanBrandText`, Provides regexes | 0, only three WRITE_SET files, zero changed-file brand hits | `final-checks.log`, `brand-scan.json` |

Both Provides expressions match. The imported `LM_BUDGETS` row is exercised by
the new regression at both tiers; the default `{build,suppress}` exports are
also exercised by NX126. No assertions were removed or weakened, no budget or
shared test was edited, and no push, deployment or release was performed.
The append-ready lesson below substitutes for editing read-only KNOWLEDGE.md.

## NX209 (2026-11-12)

Measure tier headroom against the registered producer row before adding roof
detail. A no-bottom stair/lift box costs 10 triangles; an inner face plus cap
costs four triangles per ring edge. Keep these in the existing core flat batch,
count every face, and test the nearest front-facing ray hit separately for each
part: different building heights and the outward-only base walls otherwise
give false evidence of roof detail. Source-hashed cache keys invalidate the
module automatically without a cache-version change.

Compare failure messages and values when a file was already red on base:
NX142 moves from its old flame-ledger failure to a new exact-count failure and
cannot be called base/env. A QA profile query requires the graphics core to be
active; assert the reported profile ID. Judge the physical gate board separately
from a larger floating place label when checking night readability.

STATUS: NO-GO: historical NX142 geometry pins reject the permitted added roof detail; required merge-log markers unavailable; full selector aggregate incomplete
