# NX202FU — Tri kỷ contact badge follow-up

Pinned base: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`; branch: `mac/NX202FU`.
Native macOS arm64, Node `v24.22.2`. Evidence (`OUT`):
`/Users/macstudio/hp-world-work/jobs-out/NX202FU`.
This follow-up supersedes the pre-merge NX202 census NO-GO. The original report
is preserved in `OUT/NX202_ORIGINAL_REPORT.md`.
Delivery is GO: the required server/client checks pass, the new regression
fails on the pinned base, and all 34 selected failures reproduce as base/env.

The contact badge now calls the existing `triKyTitleText(name, lang)` with the
selected contact's localized name and Vietnamese fallback. For the authored
fixture it displays “Tri kỷ của Chị Yến” / “Kindred spirit of Yến”.
`data-tri-ky`, the eligibility boundary, lazy title reconciliation, navigation
and Hẹn gặp remain covered by the existing tests. No shared, server or solo
public API was changed.

The badge uses the existing v2/UI3 `--accent-ink` and `--accent-soft` tokens,
a matching border, 13px label typography and a decorative CSS four-point mark.
It is visually separate from the teal zone pill, and names remain plain text.

All three file-content preconditions were verified at the pinned base. Both
reviewed route/adaptor fixture rows are already merged. The required server
rerun passes with installed `server/node_modules`: 28 tests, zero failures,
skips or cancellations. NX170's real census reports `newGaps: 0`,
`coverageErrors: 0` and zero owned rejections with side effects. No fixture
change or assertion relaxation was needed.

The exact-text assertion now expects the full localized title. A new
`NX202FU` regression checks both languages, literal markup-like names, live
renames, Vietnamese fallback, one detail badge and return navigation. On
unchanged production matching the pinned base it fails with actual “Tri kỷ”
and expected “Tri kỷ của Chị <Yến>”; after the fix it passes. The first
exploratory run exposed a frozen fixture setup error; the corrected final
regression is the red/green evidence used here.

| Check | Result | Evidence in OUT |
| --- | --- | --- |
| Pinned-base new regression | Expected failure: short badge label | `initial.json`, `base-red-regression-final.tap` and `.json` |
| Required NX102 / NX170 / NX202 server files | 28 pass, 0 fail, 0 skip; all 28 also pass in selection | `required-server.tap`, `.json`, `selected-required-server.json` |
| NX202 + NX45 contact client files | 34 pass, 0 fail, 0 skip | `client-contacts.tap` and `.json` |
| vi/en × day/night profile frames | 4 pass, no JS/HTTP errors or horizontal overflow | `contact-frame-metrics.json`, `contact-frames-cpu.tap` |
| Selected tests | 3306 pass, 34 base/env failures, 16 skip; 351 files | `selector.tap`, `TEST_SELECT.txt`, `selector-supervision.json` |
| Pinned-base replay of the 15 failed files | 85 pass, the same 34 failures; candidate restored | `base-selected-failures.tap`, `base-comparison.json` |
| Failure-by-failure comparison | All 34 substantive diagnostics match; 0 unresolved | `failure-classification.json`, `base-env-files.json`, `nx83-child-equivalence.json` |
| Scope and source verification | Four owned paths; NX45, census and public APIs unchanged | `scope-audit.json`, `validated-code-hashes.json`, `selection-final-equality.json` |

```sh
# cwd: server
node --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 test/nx102_route_census.test.js test/nx170_actor_gate.test.js test/nx202_tri_ky.test.js
# cwd: repository root
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=90000 tests/v2/nx202_tri_ky.test.mjs tests/v2/nx45_contact_detail.test.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache --test-timeout 600000
```

Every long command has a recorded timeout. The selector chooses 351 of 1459
files (`full: false`); no full suite was run. Adding the report selects exactly
the same files (`selection-final-equality.json`). The long selected run continued
under a second bounded supervisor with the same selector PID, command, test
timeouts and output log (`selector-supervision.json`). The original waiter's
143 records that handoff; the final selected result is:

```text
TEST_SELECT pass=3306 fail=34 files=351 ms=4850969 skip=16
```

The failed-file replay used the exact pinned base with an empty tracked working
tree (`base-working-tree.txt`). `base_compare.py` restored all four candidate
files in `finally`; their implementation/test hashes still match the completed
selected run. The same 34 failing tests, source assertions and substantive
diagnostics match on this Mac. All are classified **base/env**, with no new
deliverable failure:

| Base/env group | Cases |
| --- | ---: |
| NX86, I1e activation, NX07, NX75 and server I1a/I1e host/process fixtures | 13 |
| NXJc/NXJcc shared Apple GPU lease timeout | 2 |
| E10 external-input contract and NX131 localization findings | 2 |
| Pages build/glb-parts/NX83 release-fixture checks | 6 |
| NX140 gateway observer/memory assertions | 3 |
| NX143 event/relationship fixtures | 7 |
| NXZCAP near-cap port receipt fixture | 1 |

The paired raw logs are retained. Comparison removes durations, runtime PIDs,
random fixture directory suffixes and Node internal event-delivery stack frames;
application frames, assertion values and substantive diagnostics stay exact.
For two NX83 records, child issue arrays, full test inventory, exits and cleanup
results match exactly before ignoring their timed child-TAP digest
(`nx83-child-equivalence.json`). No production assertion, fixture allowance or
test skip was changed.

The Linux `/proc` cleanup fixture left two interval descendants in each run.
Only those already-failed, job-owned fixtures were stopped after checking exact
commands, parentage, PID birth times and worktree cwd. Their original failures
remain recorded (`candidate-fixture-cleanup.json`, `base-fixture-cleanup.json`).

Frames use the real contact mount, published authored snapshot seam,
production CSS and local fonts, at 390×844 CSS pixels and DPR 2:
`contact-vi-day.png`, `contact-vi-night.png`, `contact-en-day.png`,
`contact-en-night.png`; corresponding `*-profile.png` files crop the profile.
Both Vietnamese day/night frames and the English night profile were visually
inspected. Font size is 13px in every frame; measured text contrast is 5.8998:1
by day and 5.8611:1 at night, including the translucent night fill composited
through the actual ancestor backgrounds. The zone retains its teal fill.

The first hardware attempt acquired no lease because the shared Apple GPU
slots stayed occupied. Final UI frames explicitly disable GPU, WebGL and the
software 3D rasterizer (`renderer: null`). They certify DOM/CSS layout and
colors only. No world-render or GPU-performance claim is made. The hardware
attempt used repo gpulock and did not recover or bypass another owner's lease.

Only the owned contact JS, CSS, NX202 client test and this report are changed.
NX45, census metadata and the shared/server/solo Tri kỷ modules are unchanged.
No dependency install, push, deployment, restart, release, sudo or child agent
was performed. CLAUDE.md and the relevant KNOWLEDGE.md phone, token, test and
Mac GPU guidance were read; KNOWLEDGE.md is outside the owned write set.

Append-ready lesson: use the shared localized title formatter for the badge,
and verify its actual theme-composited contrast rather than comparing a
translucent token against an assumed background. Rerun merged census fixtures
with dependencies before carrying forward a historical missing-route NO-GO.

STATUS: GO
