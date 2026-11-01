# CD10 container QA

These tools run only in the isolated Linux container (Python standard library,
Node, no packages or browser). `common.py` defaults CD9_ATTACH to
`/work/attach/CD10`; CD9_EVIDENCE and CD9_SOURCES retain their CD9 overrides.
The existing CD9 runners provide immutable snapshots, streamed gzip, the frozen
observer, original seeds/plan and the shared maximum of five 512 MiB slots.

- `python3 tools/qa/cd10/reproduce.py`: compare the required base replays exactly,
  excluding only source provenance and wall time.
- `python3 tools/qa/cd10/analyze.py baselines`: summarize live/CD8/CD9 raw cells.
- `python3 tools/qa/cd10/run.py LABEL --kind headline --cells '15,1,1'`: sealed probe.
- `python3 tools/qa/cd10/run.py LABEL`: original full 66-job matrix.
- `python3 tools/qa/cd10/analyze.py compare cd9 LABEL`: per-cell stationary and
  safety gates plus **three-seed** D-mean gates; one-seed D probes are informational.
- `python3 tools/qa/cd10/analyze.py tests base-all final-all`: whole-suite gate
  against actual local base failure names, with no historical exception list.

Run whole tests serially through `traffic_cd9_tests.py`, on independent base and
final copies. Keep all failed probes and individual commit patches in evidence.

`isolate.py LABEL COMMIT [--base LABEL]` measures one repair on a sealed runtime.
`exit_audit.mjs ROOT OUT.gz` records directional/physical crossing mismatches.
`run.py --walk-queues` adds a separate read-only per-crossing queue sidecar.
`motion.py LABEL --source ROOT` samples Float32 draw poses, physical poses and
1,200 simulation hashes per seed; `collect.py` derives motion and queue tables.

`classify_targets.py` reads the attached CD9 b7/b9 episodes and CD8 first-cause
chains before target edits. `boot.py --before ROOT --after ROOT --declare`
records the five-pair cold-boot protocol; omit `--declare` to run it after all
simulation slots are free. TIER1 already implies LITE in production: both named
cohorts record the actual tier/lite values rather than invent a second profile.
GC boundary and stage observations provide an observed V8 heap high-water mark;
process RSS is retained separately.
