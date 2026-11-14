# CENTRALSTRIP audit tools

The two regression files self-load `tests/net/register.mjs` and read
`TEST_TARGET_ROOT`. The fixture builds the actual four landmark modules and the
full production world. A missing BASE central-strip module executes the BASE's
legacy petrol producer, so its red result is a feature assertion.

Run both forms:

```sh
node --test --test-concurrency=1 tests/centralstrip_geometry.test.mjs tests/centralstrip_integration.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_geometry.test.mjs tests/centralstrip_integration.test.mjs
```

`census.mjs --out <json>` and `measure.mjs --out <json>` accept `HP_TIER=1|3`.
`baseline.json` records the pinned BASE and the actual outside-tree, traffic,
vegetation and whole-world census. The signal record excludes cyclic topology
references and timings; it includes placement/control scalars and phase plans.
Road-marking hashes cover all 61 rendered `roads_*` buffer geometries.

`native.mjs --base <base-tree> --out <evidence-dir> --stage <stage>` owns ephemeral
servers and one lease from the existing GPU lock. Stages are `base`, `final`,
`perf`, `noise`, `mobile`, `shelter`, and `sheets`. `final`/`sheets` require
`--photos <private-attached-PHOTOREF-directory>`. Camera definitions belong in
`<evidence-dir>/cameras.json`. The tool refuses software GPU identities and
runtime source changes during paired measurements. `perf_summary.py` applies
the task's paired median/MAD limits and records the one required noise repeat.

Private photos and rendered comparisons stay outside the repository. Human
scores, absent calibration/masks, asset errors, fallback/cache results and
incomplete gates must be reported explicitly. These tools do not turn partial
receipts into photo or release acceptance.
