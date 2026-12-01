# LTSTADaFUFU — isolation, portability and stadium material follow-up

Pinned base: `6dcafab2858787129359bef6e88e5fcb3623bca7`.
Branch: `mac/LTSTADaFUFU`. Native Darwin arm64; no child agents.
E: `/Users/macstudio/hp-world-work/jobs-out/LTSTADaFUFU`.
Code commit: `652977ddeb7a0410d8ca6d381cfaecdd97d7ce85`.

## Delivered

- Recovered `docs/LTSTADaFU_REPORT.md` from the prior job's evidence root,
  preserving historical failures and distinguishing review merge changes.
- Re-derived exactly the three LF SHA pins and one `svd_lachtray` target row in
  `tools/qa/i1_offgraph.mjs`. Candidate equality, historical source hashes and
  complete parsed import expression/target equality are recorded in
  `E/isolation-rederived-proof.json` and `E/lm-plumbing-reviewed.diff`.
  The resulting graph has 758 reachable files, zero unknown edges, zero missing
  modules and all verified guards. Checker logic is unchanged.
- Confirmed the already-merged rounded descriptor hash on arm64:
  `210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b`.
  This equals the review's x64 Windows recompute; this job executes arm64 only.
- Added two regression cases to the existing self-registering artifact test:
  complete finite landmark targets/off isolation, and an observed emissive
  canvas mask plus independent daylight/night seat controls. The Node canvas
  shim does not rasterize; paint-operation observation avoids treating its
  zero-filled image buffer as pixel evidence.
- Applied the explicitly added art tasks as material-only changes in
  `js/lm/svd_lachtray.js`: seat emissive `0x808080` → `0x585858`, diffuse colour
  ×1.15, concrete mask base black with only the existing 5px edge strip lit,
  and cooler/brighter W roof underside albedo `0xf5f7fb`. A stadium-local clone
  adds faint `0x36414d` roof/mast emission through the existing flat bucket,
  registered on every build and dark by day; no new bucket or call.

## Geometry and artifact preservation

`E/geometry-{base,head}-T{1,3}.json` independently build both revisions.
Positions, normals, UVs and indices hash identically at each tier:

| Tier | Triangles | Calls | Geometry SHA-256 |
|---|---:|---:|---|
| T3 | 14899 | 5 | `a4932d6bf0ccbe71dca8bb70eecfc998abbbc01aacf4bdf7490600ec03cb1696` |
| T1 | 3577 | 4 | `01047b0a84ae48dbca26a2a735bcec4b2ee753e176005141f139a59cb904bcfd` |

Raw arm64 descriptor hash remains
`8294ff1f99331d97d417ef348107af72ebff20125501ba62c245587ac8a350ae`.
No geometry/API changes or `js/world.js`/`js/mapdata.js` edits. All-landmark
totals remain 296771 / 128716; NX142 needs no census update. Merged CITYX traffic
and NE/SW sector bytes are unchanged (`E/payload-scope-proof.json`).

## Tests

The required selector invocation was:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6dcafab2858787129359bef6e88e5fcb3623bca7 --run
```

- Original required four files on pinned base: 34 pass / 0 fail.
- Updated artifact test, plain Node: 6 pass / 0 fail.
- Required four files with preload: 36 pass / 0 fail.
- Final material change plus the required four files and XB9 mapping:
  38 pass / 0 fail; final plain artifact test remains 6/6.
- Both new cases copied unchanged into an isolated pinned-base source tree:
  0 pass / 2 expected assertion failures in both plain and preloaded Node;
  no skips, import errors or syntax errors. Evidence: `E/fails-on-base-*.tap`.
- NX21/G3a/G3c/I1e proof consumer/mutation suite: 54 pass / 0 fail,
  including the existing negative controls (`E/isolation-focused.tap`).
- Exact pinned-base selector command launched with a 5400-second timeout;
  initially 626/1723 selected, full=no. It queued for 1200004ms, then the
  selector's documented overflow policy admitted it. Waiting is not a failure.
  Because that wait consumed the initial outer limit, only the verified owned
  timeout wrapper was paused while Node continued. A separate owned monitor
  enforces an effective 19:51:30 UTC deadline, within the job's 120-minute cap.
  Individual test deadlines and all assertions remain unchanged. The wrapper
  is released after Node exits; `E/outer-timeout-extension.json` records every
  wrapper signal with fresh ancestry/cwd/start-time verification.
  Final selection after reports/material census changes is 653/1723, full=no;
  all 27 additional files ran separately: 249 pass / 1 inherited failure.
  `E/selection-final.json`, `E/selector-delta.tap` and
  `E/delta-base-comparison.json` record exact coverage and the base control.
  The full suite is forbidden and is not run.
- The 158-file root/net group completed: 1306 pass / 14 inherited failures /
  5 skip. All fourteen failures have pinned-base counterparts. The two
  browser-world profiles pass their functional/cache phases on both revisions
  and fail only because the same horizon PNG is absent. Timing/origin ports
  are not failure identities (`E/browser-world-base-comparison.json`).
- The 166-file v2 group completed: 2623 pass / 15 base/env failures / 2 skip.
  All repaired isolation consumers, mutations and source-export controls pass.
  The remaining cases are I1e's `/proc` cleanup failure and the 14 NX07/NX75/
  NX76 Linux fixture failures. Explicit base/HEAD controls both give 3 pass /
  14 fail; only diagnostic ISO timestamps and randomized NX08 scratch suffixes
  differ (`E/v2-linux-base-comparison.json`).
- Pages: 236 pass / 8 inherited failures across 13 files. The three public
  release-refusal assertions compare in full against base, including their
  complete source-context/asset error lists. RG4d's two residual-count errors
  also match exactly. NX83's three lifetime failures have the same fixture
  issues, child status, complete test inventory, empty leak lists and barrier
  flags on both revisions. Its completed reruns each give 1 pass / 3 fail.
  The combined Pages control had a 600-second bound and was interrupted after
  the original 44 cases completed; the full NX83 rerun used a separate
  900-second bound and completed in about 244 seconds. Partial transcripts are
  retained and are not represented as a completed lifetime gate.
- Other selected files: 794 pass / 1 inherited M2L2 failure / 8 skip across
  50 files. The M2L2 assertion already has an exact pinned-base control.
- Server: 2010 pass / 7 fail / 4 skip across 238 files. Five failures have
  pinned-base counterparts (I1a/I1e and NX140). The other two are the NX112
  uncommitted-input prerequisite failures resolved by the rerun below.

Completed raw selector footer:

```text
TEST_SELECT pass=6969 fail=45 files=625 ms=4814383 skip=19
```

The 45 raw failures comprise 43 inherited/base-env failures and two NX112
failures resolved after committing their inputs. The separate 27-file delta
adds one inherited failure. Final coverage is all 653 selected files: 625
executed in the main run, 27 in the delta, and one explicit
`TEST_SELECT_DARWIN_SKIP` (`tests/fix2fu_watchdog.test.mjs`, base/env under the
host policy). The selector never selected FULL. `E/final-failure-ledger.json`
records zero unmatched failures and zero missing selected-file coverage.

Node completed every group and emitted the footer at about 19:47:14 UTC.
After verifying that Node had exited, the monitor killed only the previously
paused, freshly re-verified timeout wrapper to avoid releasing its expired
alarm against a reused process group. The launcher consequently returned 137;
this is recorded separately from the completed Node results. The monitor and
fixture guard both exited normally. No test was cut off by the outer limit.

NX112 initially rejected the uncommitted material census row: its independent
source proof requires `server/src`, `js/shared` and `content` to equal Git.
Those two raw failures are **not** labelled baseline failures. After the code
commit, the input paths are clean and the entire file passes 6/6, matching the
baseline's 6/6 (`E/post-commit-nx112.tap`, `E/post-commit-nx112-proof.json`).

The public planner reads committed blobs. A separate read-only comparison
against the code commit gives 261 baseline refusals / the same 261 candidate
refusals, zero additions and zero removals. No build/deploy command ran for
this check. Complete errors remain in
`E/post-commit-public-plan-comparison.json`; no protected checker was edited.

## Baseline controls

The comparison checkout is detached at the exact pinned base, clean before
tests, under `E/base-git`. No local noibo ref is used. The new regression red
control uses a separate pinned source export under `E/base`.

| Observed failure | Pinned-base evidence / classification |
|---|---|
| A10 helper vertex snapshot; ridge mesh snapshot | Identical complete errors in `inherited-control-full-errors.json`; native float/snapshot baseline |
| Đồ Sơn old main.js boot SHA | Same expected `c70b78ad…`, actual `1f5deea0…`; inherited snapshot |
| R1b/R1c source inventory | Same stale `tools/source_text_context.mjs` pin (`d10c0849…` vs `8f993310…`); inherited |
| E10 external-input declaration | Same TXP2c pinned-Git input declaration; inherited |
| M2L2 inert-module centroid expectation | Same assertion in the explicit control; inherited |
| AO1a default data validation | Same `Stale AO kitGeometry`; `ao1a-base-comparison.json` |
| T1/T3 browser world cache | Same missing `/assets_lite/horizon/land.png` and `/assets/horizon/land.png` 404 identities; base/env |
| NX79 capture fixture | Same original named-test inventory assertion; base control |
| Four NX86 supervisor cases | Same unavailable Linux `prctl` errors; base/env. Five HEAD failures across NX79/NX86 have identical baseline counterparts; BASE additionally fails two pool controls |
| XB5bSLFU dispatch tape | Delta run's only failure is identical on base; `delta-base-comparison.json` |
| I1e detached-child cleanup | Same uncaught `/proc` ENOENT in an isolated base/HEAD control; base/env |
| NX07, NX75, NX76 fixture owners | Same Linux supervisor/absent `/opt/box/game-shot.mjs` failures; 14 matching cases after diagnostic-only timestamp/scratch-name normalization |
| Pages public release / GLB parts | Identical complete refusal lists in the completed original cases; no release/checker policy changed |
| RG4d market/theatre residual counts | Same `1 !== 12` and `1 !== 2`; `rg4d-base-comparison.json` |
| NX83 lifetime controls | Same two event-append/helper issues and the same interruption assertion; complete 4-case reruns retained in `nx83-base-comparison.json` |
| Server I1a/I1e fixtures | Same absent `/work` and Linux `/proc/self/task/PID/children` errors; 12 pass / 2 fail on both, only diagnostic PID differs |
| NX140 gateway sequence fuzz | Two identical minimizer-verification assertions; same `child-rss-ceiling` resource-baseline failure, child status/runtime flags and zero fault counters. Only the owned evidence-directory path differs |

I1e's Linux census leaves handles after its case reports failure. The isolated
controls bound those handles after 30 seconds; the selector's separate guard
allows 300 seconds plus an idle gap and only targets this demonstrated file.
Before every signal it verifies fresh PID ancestry through this session's own
launcher and a cwd inside this worktree or E. It stops descendants before the
file process and records each exact PID/ancestry/cwd proof. It never frees a
port, signals an unrelated process or changes test/checker code. Raw failure
and any forced-file-exit result remain recorded, not counted as a pass.
The selector guard actually sent TERM to two owned fixture descendants at
301 seconds. The file then ended and the selector resumed; no other test was
cut off. `E/selector-owned-timeouts.json` retains both ancestry/cwd proofs.

## Native art evidence

All final captures use a real gpulock lease, TIER3 and
`ANGLE Metal Renderer: Apple M5 Ultra`, with standard game lighting and no
software renderer or lighting override. Each lease and own ephemeral-port
server/browser is closed. Runtime source SHA-256:
`6526d8e5f0285fa32cd347f60820e6862a96c6f70f6928474f8195711683ff70`.

- `E/final-native/21-00.png` and `10-00.png`: native 1440×1000 night/day frames.
- `E/phone-final/phone-390x844-DPR3-21-00.png`: actual 1170×2532 PNG from a
  separate 390×844 DPR3 mobile browser context. `E/phone-final/capture.json` verifies both
  CSS metrics and decoded PNG dimensions. Blue/green/red seats and a lit mast
  are visible; the cooler underside has a faint night fill.
- `E/edge-final/`: twenty independently framed, predeclared tread-edge probes.
  Their rays hit stadium concrete within 0.01m of the target and their actual
  mesh UV V lies inside the authored 5/128 edge strip. The arc probes account
  for polygon chord radius rather than sampling outside the lit strip.

Additional probes measure the lit tread-edge marks against the pitch with the
requested black, unlit concrete base. Median native 3×3 relative-luminance
patches at five prescribed stair edges per stand give:

| Stand | Edge/pitch contrast | Minimum individual point |
|---|---:|---:|
| W | 9.245:1 | 9.245:1 |
| E | 9.245:1 | 9.245:1 |
| NW | 7.877:1 | 7.860:1 |
| SE | 7.791:1 | 7.706:1 |

All exceed 4.5:1. Pitch luminance is 0.017411746916185633 in the same standard
21:00 lighting/source revision; see `E/night-edge-contrast.json`. These are
near-view edge measurements, not a claim that every seat or distant aisle
pixel meets that ratio. The original aerial **aisle-area** method is retained
in `E/night-contrast-historical-method.json`: minimum 1.519:1 after removing the
whole-surface glow. The historical 6.021:1 figure is not carried forward.
The original aisle-area ≥4.5:1 requirement remains unmet. Passing edge probes
do not replace that acceptance criterion. This is a remaining art failure in
this deliverable, not a baseline/environment failure or an approval inferred
from the optional clarification question. No pixel/threshold finding is waived.

The first CDP-only phone attempt produced a desktop-sized screenshot; it is
retained under `E/native` as rejected draft evidence. Final acceptance uses
the independent browser context and decoded dimensions above. Local missing
asset 404 console messages remain (6–7 per boot); there are no page/renderer
exceptions and no substitute assets were fabricated.

## Report-only descriptors and Incidental

Đồ Sơn and R1b/R1c outcomes are recorded above from the selected run and pinned
base. No payload rebake has been made. The in-repository Đồ Sơn data generator
does not generate the old `boot_hashes.json` snapshot, so it is report-only.

Incidental: one registry data row in `content/gfx/lm_materials.json`,
`svd_lachtray:flat = flat-untextured`, records the new local flat material in
the existing XB9 census. No assertion logic changed; XB9 mapping passes both
tiers. This is within the authorized ≤10-line incidental census exception.

No push, deployment, release, server restart, credential access, sudo or child
agent. Loopback capture uses an ephemeral port and closes its own resources.

## Task disposition

| Task | Result |
|---|---|
| 1 recovered prior report | Closed; original isolation/portability follow-up ends GO |
| 2 isolation pins | Closed; exactly the four re-derived candidate data rows, no checker logic changes |
| 3 portable descriptor pin | Closed; arm64 equals the review's rounded x64 hash |
| 4 DoSon / R1b–R1c | Report-only; identical inherited failures, no unsupported rebake |
| 5 seat day/night tuning | Material changes implemented; original stand/pitch contrast gate remains open |
| 6 black concrete mask / 5px edge | Implemented and covered by a new red/green regression |
| 7 W underside | Material-only albedo/faint night-fill adjustment; geometry and budgets unchanged |
| 8 phone night shot | Complete; true 390×844 DPR3, native Metal/gpulock evidence |

There are zero remaining new test failures. The delivery is NO-GO solely for
the original whole-aisle stand/pitch contrast gate: 1.519:1 is below 4.5:1.
The requested material fixes, isolation repair, portable test, evidence and
reports are retained for review. Final scope is seven files, with the one
incidental census row identified above (`E/scope-audit-final.json`).

STATUS: NO-GO: original whole-aisle stand/pitch contrast 1.519:1 is below 4.5:1
