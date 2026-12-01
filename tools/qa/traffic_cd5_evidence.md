# CD5 evidence

The final report is recomputed from raw files, without importing older report writers:

```powershell
python tools/qa/traffic_cd5_report.py --evidence C:/Users/Admin/hp-world-work/traffic-cd-out/cd5
python tools/qa/traffic_cd5_audit.py --evidence C:/Users/Admin/hp-world-work/traffic-cd-out/cd5
```

This writes the repository report, the requested external report, a compressed analysis, the SHA-256 input manifest, and an independent audit result. The audit rechecks every input hash and selected metrics against raw output, report-copy equality, full run coverage, and the exact final verdict. Missing raw inputs are errors. Source and frozen-observer mismatches are failed gates. Exploratory or interrupted snapshots are excluded.

The external evidence directory retains the immutable plain/instrumented source closures, frozen-observer runner, generalized cycle/episode collector, paired tour and browser runners, exact shared tour, and raw logs. `final3` and `final3-long` are the authoritative matrix; `sites3`, `deadends3-*`, `spurtrack-*`, `perf-final3`, `aux-final3`, and `browser3` supply the additional screens. The report lists every failure under the original thresholds.

The standalone spatial dead-end harness can also be rerun with a source closure:

```powershell
$env:HP_TIER='1'
node --import ./tests/net/register.mjs tools/qa/traffic_deadends.mjs C:/path/to/source C:/path/to/deadends.json.gz
```

Repeat at the other requested tier. The harness enumerates the independent verifier's dead-end domain, covers every endpoint spatially, and records actual spur visitors. Its exit code checks spur stops and overlaps. Use the raw-derived report for the additional whole-bubble cycle/stationary gates; a successful spur-only exit code does not certify the whole bubble. Off-spur episode details are not retained by that harness, while the headline matrix collector retains every long stationary episode.

Use Chrome through `tools/qa/launch.mjs`/gpulock. Keep CPU revisions in adjacent interleaved pairs and retain host-load observations. Both sides of a memory/frame pair must consume the same saved tour, because deriving a tour independently from each source changes the route.
