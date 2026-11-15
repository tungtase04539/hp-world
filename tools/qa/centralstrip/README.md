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

Outside-tree identity uses `tree_hash.mjs`, schema
`centralstrip-outside-trees/1`. Each numeric field becomes
`Math.round(value * 10000)`: precision 0.0001 m (0.1 mm) for lengths and
0.0001 in the original units for angles/scales and other numbers. Only safe
integers enter the hash; non-finite or overflowing values fail. Negative zero
becomes zero. Record keys are sorted by UTF-16 code units, without locale
comparison; key/value pairs also preserve types and field presence. The
outer record list keeps publication order so order/count/duplicate changes
remain detectable. Only the existing timing field `ms` is excluded. The
hashed UTF-8 JSON is `[schema, 10000, orderedRecordsOfSortedKeyValuePairs]`.
Runtime records are never modified. This avoids platform `std::pow`/libm
last-ulp differences; see `docs/CIFIX105F_REPORT.md` for the rounding margins
and Mac/portable-power comparison when a Linux container was unavailable.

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

CENTRALSTRIPF adds `calibrate.mjs <E>`: fit manually identified features from
`camera-ties.json`, freeze the resulting cameras and source hashes before art
edits. Numerical fit is separate from visibility and photograph acceptance.
`native.mjs` also accepts `worker`, `opsq`, `preedit`, `visual`, `--views` and `--tiers`;
all browser requests stay on the owned local origin. `visual` captures the eleven
views without the additional worker/V2 probes; `sheets` requires an explicit
`--photos` path when `MAC_ATTACH_DIR` is not present. A view may include a
separate `mobile` pose for sign legibility; it is excluded from desktop photo
scores and recorded in the camera manifest. The OPSQ stage keeps the
original checker intact and records actual seam triangles. `ground_check.mjs`
recognises only same-height authorised sidewalk repaints, the measured removed
low kiosk props, and zero-area shared seams; real overlap and height/material/
producer mutations remain failures. Historical OPSQ receipts are never relabelled.

CENTRALSTRIPFFU adds `flag_visibility.mjs`: retain CPU positions in visual
captures, project the actual ten cloth meshes, and count red-dominant PNG pixels
inside their triangles. The receipt contains both `projectedFlags` and per-flag
pixel counts. This is an occlusion diagnostic, not a certified object-ID mask.
CPU retention is excluded from the `perf` and `noise` stages.

For sign review, `--stage mobile --render-dpr 3` requests a QA-only renderer
override and verifies the actual renderer DPR and drawing-buffer dimensions.
Without that option, the production tier cap remains in effect. Both browser
and renderer DPR are recorded; desktop photo ties do not apply to this separate
portrait framing. Crop the screenshot at its original pixel scale using the
recorded sign corners, and inspect the diacritics before accepting a sign edit.

CENTRALSTRIPFFUFU uses the existing localhost `qaTier` override to capture T0–T3
without changing the renderer identity. `--stage mobile --kind base --views N014`
captures the pinned base at the production renderer DPR; omit `--kind base` for
the candidate. Filenames include `mobile-base-` or `mobile-final-`, and each
receipt includes a native screenshot crop of the projected sign. Keep the
browser DPR and WebGL buffer DPR alongside the crop. A fitted eye obstructed by
another building must be rejected with the feature still visible.
