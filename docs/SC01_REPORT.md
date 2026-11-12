# SC01FU — schools2011 campus follow-up

Base: `77c12e390596f1facc813cfc05c4aa290bcac6fa` (includes SC01 and review `1b46c5752`). Branch: `mac/SC01FU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/SC01FU/`.

Gate-only schools decrease from **17 to 6 of 40**, below the requested maximum of eight. Eleven point schools now have synthetic courtyards. The 23 original OSM campuses, every school ID/level/seed, all bilingual names, source fingerprints, data keys/schema and all four `SCHOOL_ANCHORS` remain unchanged.

The building OBB fitter can now pull sides down to a **0.25 m minimum building buffer**, verified on the emitted ring. A fixture exercises the case where 0.5 m fails and a reduced buffer succeeds, while an impossible footprint still refuses placement. On this dataset the nearby buildings themselves enter road clearance envelopes, so recovery uses the alternative courtyard path.

Point-school yards start as 12×12, 12×8, 10×12 or 10×8 m rectangles behind the gate, with three bounded lateral positions. Roads clip each candidate against supporting planes of their finite clearance capsules, using facade+0.4 m before 0.1 m rounding. The compiler then checks the emitted ring against every nearby road at facade+0.3 m. It rejects building intersections or building gaps below 0.25 m, area below 50 m², non-simple/non-CCW rings and landmark overlap over 1%. Existing gate and flag placement validate the resulting yard. A yard requires its starting gate within 25 m of the school point and cannot introduce another far-gate exception.

Emitted yard areas are **88.260–144.530 m²**. The smallest measured road margin over facade is **0.358053 m**. Flags stay inside with ≥1 m boundary distance and ≥3 m block distance; gates stay ≥0.3 m inside and their measured road distance is ≥facade+0.29 m. The two existing far gates remain the only exceptions.

| lv | synth 0 | synth 1 | synth 2 | total |
|---|---:|---:|---:|---:|
| mn | 1 | 9 | 2 | 12 |
| th | 8 | 1 | 2 | 11 |
| thcs | 8 | 0 | 2 | 10 |
| thpt | 2 | 1 | 0 | 3 |
| lc | 0 | 0 | 0 | 0 |
| voc | 4 | 0 | 0 | 4 |
| total | 23 | 11 | 6 | 40 |

Recovered IDs: `n2495921972`, `n2496861311`, `n2496861315`, `n2497005986`, `n2497017032`, `n4635088993`, `n6362887562`, `n6950433560`, `n6953632305`, `n6959335300`, `n9685819524`.

## Remaining gate-only schools

Segment endpoints below are world `(x,z)` metres. Building indices are zero-based `BUILDINGS` indices. Distances and all candidate yards are retained in `geometry-audit.json`; distant candidates are documented as a locality refusal, not as a geometric collision.

| ID | Blocking segment | Reason retained |
|---|---|---|
| n2481335127 | (430,1471) → (390,1076), facade 6.55 m | Existing preferred-road gate is 100.713 m from the POI; no building within 25 m. Do not invent a campus on that distant street. |
| n2481335128 | (119,1363) → (116,1288), facade 4.75 m | Nearest building #11 is only 2.918 m from this segment, below the required 5.05 m even before a building buffer. Behind-gate yard candidates hit existing buildings. |
| n2481335129 | (119,1363) → (116,1288), facade 4.75 m; also (116,1326) → (163,1327), facade 1.5 m | Building #15 is 0.200 m from the first segment and crossed by the second. Behind-gate yard candidates hit existing buildings. |
| n2481335132 | (430,1471) → (390,1076), facade 6.55 m | Existing preferred-road gate is 175.764 m from the POI; no nearby building. Locality refusal. |
| n2495948281 | (-1014.8,-188.6) → (-1112.5,-160.5), facade 4.3 m | Existing preferred-road gate is 128.543 m from the POI; no nearby building. Locality refusal. |
| n2496907434 | (-1067,1048) → (-1049,1156), facade 11.55 m | Road envelope plus the inward gate offset puts all candidate gates beyond 12 m (first 12.355 m). This would add a third far gate; retain the existing gate-only row. |

## Validation

- Precondition: `export const SCHOOLS = ` matches `js/schools/data.js:3` on the pinned base.
- Final new regressions on a clean checkout of the pinned base: **0/3 pass**, with assertion failures `SC01FU gate-only 17 > 8`, `a reduced building buffer recovers a campus` and `point schools can receive a courtyard` (`base-red-final.tap`). The original base test was restored after this control.
- Own data tests cover the ≤8 limit, reduced buffer, finite road endpoint clipping, serialized clearance, occupied land, schema, CCW/simple 0.1 m rings, ≤1% landmark overlap, gate/flag placement, bilingual names, anchors and deterministic regeneration.
- Final plain Node and preload modes each pass **14/14**, zero skips. Related SC02/SC04/SC05 tests pass **42/42**, zero skips. The selector also ran the final 14 data tests successfully.
- `node tools/gen_schools.mjs --check` exits **0**. Two independent generated outputs match the committed bytes; stale-output and input-overwrite controls pass. Names were regenerated and remain byte-identical.
- Scope checks find four changed files, all inside WRITE_SET; twelve input/name SHA-256 comparisons match the pinned base (`scope-check.json`). No incidental edits.
- Required selector: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 77c12e390596f1facc813cfc05c4aa290bcac6fa --run --concurrency 2 --test-timeout 360000`, outer timeout 7200 s. Selected **371/1616**, `full=no`; final cohort verification selects the same files.
- `TEST_SELECT pass=3496 fail=33 files=371 ms=2523691 skip=18` (exit 1). All **33 failures across 19 files reproduce on the pinned base**, with zero unresolved/introduced failures (`regression-comparison.json`, raw base replay logs). Multiline assertion payloads are compared; checkout roots, PID-specific `/proc` paths and the gateway's per-run evidence directory are treated explicitly. The Unicode scanner has the same seven offending line hashes on both trees and zero added offenders.
- Selected existing browser fixtures, including `tests/v2/fixtures/nxjc/rendered.test.mjs`, ran headless as selected. Own gates and new tests are Node-only; no GPU/performance acceptance is claimed.
- Linux `/proc` watchdog/smoke fixtures retained handles on both trees. Only their owned children/workers were stopped, after verifying ancestry to this session's shell and cwd inside the worktree or evidence checkout. Their failures remain in the totals. Ownership evidence is retained in `owned-*.json*` and `base-owned-watchdog-stop.json`.

## Compiler notes

Rerun `gen_schools.mjs` in the same commit as generator/input changes, even when names remain byte-identical. Check road and building clearances after serialization. Synthetic yards may have no building blocks; their flag still requires an interior courtyard position. Keep landmark overlap and gate/road contracts unchanged when recovering point schools.

STATUS: GO
