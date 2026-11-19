# NQFINAL - working stage report

Pinned base: `0e29e30c22e5b8a7ae46668c8583d76c5edd4c20`. Local branch `mac/NQFINAL`. No push or deployment.

## Stage 1 - first independent increment

- D6, D4, D2 and J2: replace pyramid envelopes with long hips. Measured ridge lengths: 26.451, 16.225, 6.338 and 1.200 m. Caps use that same envelope; no unsupported cap sample. Eaves, ridge height, roof footprints and camera bounds remain consistent. Gate shapes untouched.
- Missing room ceilings: 3,918 of 4,742 upper-floor probes on the base escaped through back-facing roof tiles; rule-generated ceilings cover them while preserving light wells and terraces. After: 0 misses per tier.
- Open veranda doorways: render the inner side of the existing campus masonry shell, so the view terminates at the actual back wall. 72 doorway probes per tier; material serialization and culling negative control pass.
- Geometry: T3 23,585 -> 23,654 (+69); T1 8,847 -> 8,904 (+57); 6 calls unchanged. Finite normals, no duplicate/degenerate/outside triangles. Count pins updated with provenance in the three task-authorized budget tests.
- New roof/ceiling tests plus 4C detail, NX142 budget and NHAKEN2G ledger pass plain and preload (10 runs). Further campus/collision gates pending.
- Baseline evidence: 164 fixed-camera packaged city captures on Apple M5 Ultra / Metal, T3/T1, day/night, zero page/HTTP errors. Game renders only in `jobs-out/NQFINAL_SHARED`. After captures pending this commit.

## Remaining

Stage 1 is NOT yet complete: WALLGAME GO/merge, exhaustive directional envelope and attachment/intersection audit, complete collision regression, packaged after sheets and diag remain.
Stage 2 is NOT DONE: openings, room backing, night states, instancing and budget/performance proof pending.
Stage 3 is NOT DONE: per-photo fidelity review and detailed finishes pending. No drum move.
The selector preview chooses 717/2205 tests (full=no); required run pending. No full suite run.

STATUS: NO-GO: stages 1 and 2 are not yet complete and proven
