# E1aF — RNG isolation and impossible pedestrian windows

The runtime repair is rejected. `js/` has been restored byte-for-byte to the
supplied BASE (local flattened root `23efe05`; user provenance `rv/E1a`). The
retained changes are failing-first tests and diagnostic tools. This report is
being completed from `/work/evidence/`; full candidate matrix and quiet CPU
cohorts are still running. Do not interpret partial measurements as acceptance.

`jobs/E1a.md` and the attempt A/B evidence pieces were absent from this box.
`docs/E1a_REPORT.md`, the supplied E1aF requirements and `/work/attach/CD10` were
available and used. No browser/GPU, network, dependency installation, agent
delegation, push or deployment was used.

## Findings established so far

- The global RNG hypothesis is supported as an amplification mechanism, but is
  not a complete explanation. A diagnostic corner counterfactual first diverges
  on the released walker's later route choice in all three 15-minute T3 seeds.
  For seed 3, the first 34,819 calls match. Call 34,820 goes to walker 585 at
  244.70 s instead of BASE walker 512 at 244.95 s. Walker 585 was released at
  218.00 s. Caller, ID, time and LCG value are recorded, not inferred from metrics.
- Private RNG for released walkers plus reuse of their population slot removes
  that immediate draw shift. It still changes other traffic physically: at
  649.00 s seed 3 bike 1471 changes `unsigYield` to `ped`; global draw 69,974
  diverges at 662.70 s. Centre lock increases 45.80 → 47.60 s.
- Preferring connected same-side pavement and skipping later optional zebras
  still permits later mouth reservations. Bike 986 first changes to `ped` at
  387.10 s; draw 48,875 diverges at 394.45 s. Seed 1/2 Centre locks regress
  46.80 → 48.40 and 53.60 → 56.55 s. D3s mean regresses 2.30 → 3.9333.
- The final tested variant also returns along the same pavement at a later
  mouth without making a reservation. Seed 3 matches all 353,628 global draws;
  a paired 900 s probe finds no differing state in never-isolated agents and no
  array reorder. However seed 1 diverges at draw 60,612 (542.70/542.75 s), seed 2
  at draw 40,987 (338.75 s). The 15-minute Centre T3 D3s mean is 2.7667 versus
  2.30, over the unchanged 10% gate. This is sufficient to reject the repair.
  A paired seed-2 trace identifies physical feedback first at 331.75 s: bike
  848 slows from 8.2166 to 8.0381 m/s with released walker 212 as its
  `kinematicBlocker`, on osmId 633704430. Array order is still identical.
  Removing pedestrian collision/yield checks would not be a valid RNG fix.
- Final candidate target waits in the three 15-minute T3 runs are 45.20, 0 and
  43.70 s; their crossing body-overlap observations are zero. Fixing the target
  does not waive the schedule or floor requirements.
- Phố Ga b13 BASE T1/T3 both measure 60.05 s, not 85 s. Item 2 remains PARTIAL;
  the 60 s timeout is unchanged. The host trace below is retained.

## Runtime scope and tests

Only `js/traffic.js` was changed experimentally, then restored in commit
`40029a6`. `replanDue` and its entire block were byte-identical in each repair;
`traffic_control.js` and `roadnet.js` were never edited. The rejected corner and
skip logic was reused only together with per-walker RNG in runtime candidates.
The unisolated corner was a disposable QA counterfactual, never shipped.

The runtime's stable agent identifier is `audioId` (there is no `a.id`). Private
streams were derived from it without consuming the global LCG. Only a walker
actually denied an impossible single-phase window received a stream. Route and
respawn draws used that stream; recycling preserved its identity and population
slot, avoiding a global `newAgent` draw burst and array reorder. This proved
insufficient across seeds because a moving pedestrian can affect other agents.

`tests/net/traffic_cd12a_signal_walk.test.mjs` uses the real
`traffic_cd10_graph_fixture.mjs` graph and geometry within 1 m of (-211,116).
The original six assertions give BASE 2 pass / 4 fail, then pass under the
repair. Later mouth-return coverage brings signal + existing court tests to
9/9 on the final candidate. Two private-stream routing assertions also pass.
The failing-first tests remain in the final tree as explicitly requested:
restoring BASE means the unresolved assertions are intentionally red, not
skipped or changed to accept the bug. Full final counts will be recorded below.

The restored `tests/net/traffic*.test.mjs` run completed 117 assertions:
111 pass / 6 fail. All six failures are the new unresolved E1aF assertions;
the existing traffic assertions pass. BASE whole suite completed all 397 files:
2,327 pass / 61 fail / 30 skip. These actual local failure names are the
comparison baseline, rather than attempt A's historical counts.

## Diagnostic reproduction

Use the unchanged CD9 plan and frozen observer; no acceptance metrics are
replaced by RNG observations. `e1af_rng.py` injects caller/ID/time/value logging
only into sealed disposable copies. `e1af_trace_codec.py` losslessly compresses
large traces; `events(path)` restores every original row. A 420,889-event sample
has identical decoded SHA-256 before/after compression. Raw/encoded trace rows
are in `/work/evidence/<label>/rng/`; manifests and patches are under
`e1af/sources`, `e1af/diagnostics` and `pieces`.

```
python3 tools/qa/cd10/e1af_rng.py LABEL --source SOURCE --workers 4
python3 tools/qa/cd10/e1af_rng_compare.py rng-base LABEL
python3 tools/qa/cd10/e1af_report.py --candidate rng-no-cross
```

`rng-base` completed 66/66 jobs: 36 headline and 54 harness metric cells match
CD9 with zero changed scalars. Interrupted intermediate probes are labelled in
`e1af/run-notes.json`; their partial outputs are never certified as full runs.
The final tested source is `e1af-no-cross`, measured as `rng-no-cross`. The
repository runtime after rejection is exactly the fully measured BASE.

## Host trace for item 2

At Phố Ga, keep the same walker in view across both stops; use the live traffic
instance and export the rows after stopping the observer:

```js
const trace = (await import('/tools/qa/cd10/e1af_court_trace.mjs'))
  .traceCourt(__hp.traffic);
// Follow the walker through both stops.
trace.stop();
copy(JSON.stringify(trace.rows));
```

The trace keeps walker ID, v, walkV, roundWaitAt, edge osmId/direction, position,
crossing and mouthCross, including after it leaves the initial 60 m court area.
Pass the actual `createTraffic` instance if the host exposes it under another
debug name. No timeout adjustment or automatic upload occurs.

## Pending measurements

The final rejected candidate's full66, candidate/base whole suite comparison,
restored strict suite and declared quiet CPU (4 adjacent AB/BA pairs per tier,
48,000 frames, 600 warm-up frames, three centres, TIER1 and TIER2) are pending.
CPU is provisional Node update CPU, not GPU/FPS. It cannot override the observed
floor failure. No approval or merge is requested.

STATUS: NO-GO
