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
- `python3 tools/qa/cd10/analyze.py tests base-git-all final-all`: whole-suite gate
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

Continuation import: this checkout may contain only one flattened root commit.
`CD10_GIT_BASE` overrides the local protected-file baseline; default is that root.
Runtime A/B still uses the separately reconstructed CD9 source, verified against
`cd9/src-own/source-manifest.json`, followed by the prescribed exact replays.
Keep the test copy complete (CSS, server, docs, content and other ancillary
tracked directories), and never overwrite the runtime's own source manifest
with the web app's root `manifest.json`.

`geometry_hash.mjs` preserves cyclic/repeated references in signal plans.
Cold-boot heap sampling stops before the independent geometry hash is built.
`run.py` serializes source creation when headline and harness probes share a label.

`pose_equivalence.mjs BEFORE AFTER OUT.json` checks exact presentation fields
for the sine/cosine cache over captures and varied trajectories, without timing.
`collect.py --motion-label LABEL --queue-label LABEL` summarizes the selected
motion replay and a separately measured walker-queue probe.

The final whole-suite baseline is `base-git-all`: the complete reconstructed CD9
copy with an independent local Git commit, as required by the metric CLI's
revision lookup. Earlier copies/runs remain in evidence for provenance.
`CD10_BASE_TESTS` overrides this explicit comparison label.

`exit_geometry.mjs ROOT AUDIT.gz OUT.gz` checks audited physical and old crossing
segments against the actual oriented body sweep and records both contacts.

`focused.py` requires complete TAP counts and pairs every baseline failure with
the same passing candidate assertion. `audit.py LABEL` also checks final CPU
state hashes and the selected motion source, and fingerprints its inputs so
`report.py` cannot present an old acceptance result as current.

`provenance.py` records the interrupted run's repair identifiers separately from
fresh measurements. After final validation, run `export_sources.py`, `audit.py
LABEL`, then `report.py LABEL`; keep a compressed `git format-patch --stdout`
continuation series in evidence as well as the individual repair exports.

`conclude.py LABEL` performs that final sequence after the declared full matrix,
CPU, motion and tests finish. It updates the retained-piece ledger and open
targets from measured data, then refuses any unexpected failed acceptance check.

After committing the final report, `package.py` exports the complete chronological
continuation series, verifies kept repair format-patches and inventories evidence
hashes, path limits and total bytes. It requires a clean tracked/untracked tree.
