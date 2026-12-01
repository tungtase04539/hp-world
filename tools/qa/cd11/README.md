# CD11 merge-review validation

Use the CD10 immutable runner and the attached CD9 observer at
`/work/attach/CD10/observer`. The original seeds, plan, 36 headline cells and
54 harness cells are unchanged. All Node simulations use the CD9 five-slot
lock and a 512 MiB heap. Whole suites run serially on complete independent
Git copies, before/final failure names are compared with `compare_runs`.

The local import is `b7c731d`; advertised host commits are unavailable. Do not
claim that an unavailable commit was checked out. Reconstruct the historical
CD9 runtime from the attached CD8 source and CD9 patch, record mismatches, and
verify deterministic outputs before reusing attached measurements. The merged
input is independently replayed as `base-repro`.

Keep every measured source immutable, every rejected probe, and genuine
`git format-patch -1` exports under `/work/evidence/pieces/`. Do not rewrite
history or reuse measurements after changing JavaScript. Use CD10 `run.py`,
`analyze.py`, `motion.py`, `boot.py`, and `perf.py`; CPU cohorts reserve all five
slots and start only after whole-suite processes have finished.
