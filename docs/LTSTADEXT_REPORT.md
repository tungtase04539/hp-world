# LTSTADEXT — Lạch Tray stadium and street

Pinned BASE: `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. Branch: `mac/LTSTADEXT`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXT` (private, uncommitted).

This implementation adds a shallow gate/truss and official name, plaza paving and furniture, red/white facade supports and visual recesses, portico/lobby/tunnel details, practice enclosure, pink seating and opposite lettering, track lines, and translucent dugouts. The existing stadium Builder publishes all geometry in five buckets; no GLB, vegetation, light, frame callback, registry, road, camera, or claim edits were added.

| Measurement | BASE T1 | Final T1 | BASE T3 | Final T3 |
|---|---:|---:|---:|---:|
| Raw triangles | 3577 | 3577 | 14899 | 14899 |
| Builder calls | 4 | 5 | 5 | 5 |
| Actual isolated WebGL calls | — | 5 | — | 5 |
| Hard triangle cap | 3647 | 3647 | 15535 | 15535 |

Real Metal canvas/worker/cache gates pass. The pixel test finds all eight official letters, red/pink coverage above 99%, no green/blue painted seats, net holes above 87%, and dugout alpha 0.349. Cold/warm IndexedDB builds retain identical atlas pixels. Terraces, seats, zones and camera slabs retain the 1e-6 BASE descriptor hash. NX142 remains unedited and passes. The stadium checker margin alone changes to 81 m: independent maximum 79.3463485 m, rounded upward plus one metre.

## Validation record

The final evidence review and timing run are in progress. A1, A2 and the targeted A3 checks have passed; the required affected selector is running. Its FULL decision is skipped under the host override, with per-file selections retained in `per-file-test-selection.json`. Existing Mac/environment failures are being compared against the pinned base.

The frozen camera poses expose material photo mismatches, especially gate scale, lobby framing, practice-side layout and dugout scale. The implementation does not yet satisfy A5's per-view score/tie-point requirements. Full-world captures also encounter inherited missing local assets. No camera was tuned after modelling.

The dispatcher ownership record and `NOIBO_MERGED REL1` marker were not supplied; `ownership.json` records this honestly and does not assert DEPS_OK.

## Test oracles updated

The owner’s 2026-11-14 “TEST ORACLES OUTSIDE WRITE_SET” rule permits minimal assertions that pin behaviour this task must replace. K1/A3 mandate gate removal, ten exact legacy collider matches and gate-only new collision.

- `tests/fixtures/ltstadbfu/hook_probe.mjs:63`: unconditional legacy gate retention becomes retention only for `off`/`absent`.
- `tests/fixtures/ltstadbfu/hook_probe.mjs:74`: removed objects 2 → 4 and colliders 6 → 10. This older fixture seeds the gate twice; its setup is preserved. The owned LTSTADa fixture independently seeds each legacy object once and verifies 3/10.
- `tests/fixtures/ltstadbfu/hook_probe.mjs:78`: solids 8 → 12, preserving eight roof columns and adding two piers/two parked leaves. Other camera assertions remain unchanged; all nine camera tests pass.

The owned artifact test retains the original `210745fd…` descriptor hash using the frozen old suppression recipe, and checks the exact new suppression separately. No old hash was repinned.

## Incidental

No census or registry fixtures outside the write set were changed. The only outside-write-set edit is the explicitly permitted test oracle above.

## LTSTADEXT (2026-11-14)

A merged material bucket is not necessarily one WebGL call: transparent double-sided materials need `forceSinglePass`, including after material hydration. Count real draws. Reuse the existing authoritative landmark title instead of duplicating unreviewed UI literals. Retaining every OSM track corner prevents an estimated oval from putting running lanes on the grass. Freeze and verify camera/photo ties before modelling; a working geometry gate cannot certify a photo match.

STATUS: NO-GO: A5 photo/tie-point acceptance is not met; final timing and selector review remain pending.
