# NXRe — deterministic validation of shipped CITYX traffic data (NX78)

Outcome: the shipped-data fixture repair and all 80 required repeat attempts pass. The unfiltered selected test gate remains red, so this handoff is PARTIAL. No production, generated data, dependency, CI policy or world/render file changed.

Source facts: noibo `befe55662fe198a2a87de5d15e347495db5896dc`. Flattened source/root BASE: `0410a83b48cdb4c0a34e2e3636cbfd33575b4eab`. Implementation commits: `fb19ca3155bc0f3a3a97aff06f4e5f4dccfaef39` and corrected contention loader `e75d8edc8264cc8fbfa2cb1a095831305043b796`. Evidence root: `/work/evidence/nxre/` (raw evidence is not committed).

JOB_STARTED: 2026-11-10 19:01:57 UTC (1794337317); absolute deadline: 21:31:57 UTC (1794346317). This timestamp was never reset. Input attachment hashes and exact source anchors match (`input-hashes.json`). No download, installation, push, browser or GPU measurement was performed.

## Diagnosis and demonstrated ordering

The original consumer has no extraction directory, worker or child. Every `read()` reopens and inflates the checked-in 2,120,326-byte gzip (10,010,018 inflated bytes). Its cached oracle promise imports the generator closure (including the independently sourced roads), constructs a complete road net and graph, and retains the net plus unused mesh tiles/query closures until process exit. Each negative already clones its source before mutation. These are source facts; neither a temporary-repository race nor an OOM cause is established.

Archived initial concurrency was 16; the retry used 4 and was not isolated. The archived child SIGKILL and passing retry prove instability, without RSS, kernel memory events or cause. The first measured box cycle passed 11/11 in 26.836 s, with sampled test-process-tree RSS 887.719 MiB and no cgroup OOM events (`initial-cycle.json`, `initial-cycle.tap`). Process-tree RSS is distinct from container memory and from parent RSS.

Before any existing-file edit, the new regression imported the actual old consumer through its original loader and a test-only hook that appends lexical exports. All eleven tests execute; no test body is removed or substituted. After a warm shipped read, a single bounded descriptor lease opens one self-made file under its unique `mkdtemp` root until the kernel returns EMFILE at soft limit 96 (normally 74 owned descriptors). A separate real open of the shipped gzip must receive EMFILE, proving readiness. The unchanged old `read()` then fails at its real `fs.readFileSync(artifact)` boundary. This is a behavioral failure against shipped data, not a source-pattern check, toy graph, missing import, forced signal or memory-exhaustion test.

Base red: 11 pass / 1 fail / 12 tests, exit 1, signal null, 49.284 s (`base-red/complete.tap`, `summary.json`, `fixture-state.json`; alias `base-red.tap`). Source/case/seed and original consumer SHA-256 `024b5a4f8ede95f3ba699ae3a3ddd7fe5ae7c9bce5d656a898a44c416a020429` are in `base-case.json`. Seed 780104 and schedule remain fixed: warm shipped read → acquire descriptors → read → close all → validate again. All attempt directories are preserved.

The regression asserts a partial initialization failure after exactly three acquired descriptors, then proves all three closed and that root removed before the next fixture. It also asserts the injected cleanup error after a real close, continues closing all remaining descriptors, and checks root removal before starting the second fixture. On the red attempt it still passes two real production validator calls after cleanup before raising the actual consumer read error. Cleanup faults are asserted expectations; they never count as a failing target.

## Final repair and retained assertions

Cache only immutable inflated JSON text. Every call still parses a separate mutable validation value, and all 24 corrupt-data negatives retain their existing per-mutation structuredClone. Read/decompression failure cannot cache a partial initialization. The independent oracle still uses roadDeps → deckRoads → buildRoadNet → buildRoadGraph → separateCarriageways, preserves the no-annotation assertion, and never obtains expected geometry from the artifact. It retains only the traffic roads, graph and junctions actually used by the tests; rejected promises are cleared and rethrown; teardown releases both caches. No child was introduced to move the memory peak elsewhere. Descriptor competition occurs in the consumer process; bounded, awaited prlimit control children only set/restore its soft descriptor limit.

All eleven original test bodies, names, loops, populations, thresholds and assertions are byte-identical to BASE (`assertion-preservation.json`, `assertion-map.json`). The original case region SHA-256 is recorded there. Retained locations in `tests/cityx_traffic_data.test.mjs`:

| Line | Original substantive TAP name |
| --- | --- |
| 104 | E5a ships the import-safe generator and the real gzip sidecar |
| 122 | generator requires an explicit output and keeps scratch files outside the repository |
| 130 | validator rejects missing schema and required fields before accepting data |
| 137 | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics |
| 184 | every independently enumerated in-band port has continuous <=0.5 m coverage through the first shared breakpoint |
| 275 | tailBeyondSeam accounts for every outer tail and documents OSM 203717132 at 0.607861 m |
| 329 | unresolved arms and unmatched surface probes are explicit, sourced and counted without invented matches |
| 353 | cell ownership splits full arclength at each grid/radius boundary, including negative cells |
| 375 | only OSM signals authorize CITYX plans; crossings keep every evidence row and spatial association |
| 422 | provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar |
| 438 | validator rejects missing ports, displaced geometry, forged evidence, corrupt hashes and midpoint-only residency |

The schema/gzip tests retain real headers (MTIME 0, maximum compression and OS 255), exact Float32 byte comparisons, bridge-deck semantics, independently enumerated required ports and continuous seam/tail coverage, unresolved-arm/surface evidence, full grid/radius/negative-cell arclength ownership, all OSM signal/crossing authority, 104 raw cells, provenance and release exclusion. All 24 geometry/schema/hash/evidence/residency mutation diagnostics must appear in every passing attempt. The case-name/negative catalog is self-made text in `tests/fixtures/nx78/cases.json`.

## Commands, attempts and repeat evidence

`TEST` means `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1`. Standalone children clear NODE_TEST_CONTEXT. Each required repeat starts a fresh Node process, runs one complete entry at a time, and retains command, seed, timestamps, complete TAP, exit/signal, sampled process-tree/cgroup memory, PID/group ownership and cleanup. Per-attempt cap is 180 s; batch cap 1800 s; the single absolute job deadline also applies. Timeout/cancellation sends TERM, then KILL within 5 s, awaits close, checks recorded groups/descendants, and removes scratch only after owners exit.

| Attempt/evidence directory | Command/entry | Seconds | Result |
| --- | --- | ---: | --- |
| initial-cycle | TEST original | 26.836 | 11/11, exit 0, signal null |
| base-red | TEST regression, before existing edits | 49.284 | 11 pass / 1 behavioral fail, exit 1, signal null |
| final-regression | Identical TEST regression, intermediate frozen-object cache | 49.479 | 12/12, exit 0, signal null |
| targets | TEST original, intermediate cache | 40.963 | 11/11, exit 0, signal null |
| final-regression-json-cache | Identical TEST regression, final immutable-text cache | 48.077 | 12/12, exit 0, signal null |
| contended-pilot-original | Original loader plus contended preload, original | 32.408 | 11/11, exit 0, signal null |
| repeat-isolated | repeat.mjs --mode isolated --runs 20 --out /work/evidence/nxre/repeat-isolated | 1737.401 | complete 40/40 processes, batch exit 0 |
| repeat-contended | Initial contended batch | 2 attempts | batch exit 1: original 11/11, regression 12/12 but missing competitor; evidence gate rejected it |
| corrected-contended-regression | Original loader plus contended preload, regression | 48.495 | 12/12; exactly one competitor and all cleanup fixtures |
| repeat-contended-final | repeat.mjs --mode contended --runs 20 --out /work/evidence/nxre/repeat-contended-final | 1371.475 | complete 40/40 processes, batch exit 0 |
| test-select | unfiltered selector --base BASE --run | 868.398 | exit 1; complete literal result below |

The initial contended evidence failure was owned: the second registration of the same loader reset an enabled contention flag. Fixing initialize to preserve an already-enabled flag makes the same actual consumer run under one competitor. The failed batch and its full logs remain in `repeat-contended/`; it is not counted as a passing batch or a behavioral base red. The corrected complete batch starts from a new output root. The correction is inactive in isolated mode: executing both loader versions with the isolated registration sequence emits byte-identical actual consumer code, SHA-256 `704816743aee7e3416496e41e70b274ac48d713b72cbb8eed5c1c64e4de9b53e` (`isolated-loader-equivalence.json`). Thus the isolated 20-per-entry proof still covers the final isolated behavior. No selective per-attempt retry hides a failure.

Contended mode overlaps exactly one descriptor lease with the first read-after-warm boundary; it records monotonic started/ready/closed times and role=competitor. The regression separately asserts its three sequential fault/cleanup fixtures; no two owners overlap. Original entry TAP count is 11; regression entry TAP count is 12 because importing the shipped consumer executes all eleven originals before the focused case. The regression never starts a repeat batch or browser.

| Mode | Entry | Runs passed | TAP / negatives per run | Total seconds | Aggregate RSS peak MiB | Cleanup |
| --- | --- | --- | --- | ---: | ---: | --- |
| isolated | original | 20/20 | 11 / 24 | 725.682 | 976.840 | all clean |
| isolated | regression | 20/20 | 12 / 24 | 1011.536 | 993.113 | all clean |
| contended | original | 20/20 | 11 / 24 | 590.165 | 986.918 | all clean |
| contended | regression | 20/20 | 12 / 24 | 781.192 | 1002.734 | all clean |

Full per-attempt commands and summary rows: `repeat-isolated/summary.jsonl`, `repeat-contended-final/summary.jsonl`; nested `01-original/…` through `20-regression/…` retain all logs and memory samples. `node /work/evidence/nxre/audit-final.mjs --complete` independently checks all 80 attempts, complete ordered TAP names/counts, 1920 negative diagnostics, exits, fixture faults, exactly one competitor, memory-event deltas and absence of owned roots/processes. `final-evidence-audit.json` requires both complete 40-attempt batches. Incomplete batches fail. No original/regression attempt has skip/todo/cancelled or a masked nested failure. Final review tightened indented nested not-ok/bailout/directive detection; all 80 stored logs were rechecked with the stricter gate, and seven evidence-check controls passed (`evidence-checks.json`). This changes only the checker; target code, cases, seeds, schedule and captured attempts remain identical.

## Budget, memory and cleanup

`budget.json` keeps the initial measured cycle (26.836 s), measured regression (49.479 s), forty cycles per entry, competitor allowance, both selected-run reserves, implementation allowance and a 1800 s review/report reserve. It also retains every later projection: an optional duplicate isolated batch would not fit after the helper correction, so it was not started; the already-complete isolated proof was checked for emitted-code equivalence. Required counts were never reduced. Final batch durations are measured box results, independent of archived timing estimates. Review/report began while the second selected run executes, with more than 30 minutes before the absolute deadline.

RSS sampling is every 100 ms, summing the complete observed owned process tree and the repeat runner, with PID start-time records and separate groups/descendants. These are sampled aggregate peaks, not parent-only RSS and not exact instantaneous maxima; short-lived control children may fall between samples. Cgroup memory.current is sampled independently; memory.peak is the container lifetime high-water mark and was never reset. Repeat container-current maxima range 2014–2081 MiB. The first selected run aggregate sampled process-tree peak was 2297.109 MiB; its cgroup lifetime peak reached 3271.641 MiB. No max/oom/oom_kill/oom_group_kill delta occurred. Measurements do not establish a lower job peak or explain the historical CI signal. Host CI peak/admission information remains unavailable.

Every new scratch root uses mkdtemp; no repository extraction is invented. Shipped gzip/source/raw cells remain in place and immutable. Fixture descriptors close synchronously before root removal; control children are awaited. The repeat runner records owned process groups and observed detached descendants, reaps them before removing scratch, retains cleanup errors, and refuses to mark an incomplete or failed attempt successful. All 80 required attempts finished normally with zero remaining owners and no scratch content left. No CI policy change is proposed; ci/serial.json remains read-only.

## Selection, contracts and scope

Preview JSON was inspected before running selection: `full=false`, 27 entries (`selection-before-run.json`, `selection-corrected.json`, `selection-before-accept.json`). The full suite was never run and no selected entry was filtered. First complete literal result:

```text
TEST_SELECT pass=240 fail=16 files=27 ms=861349 skip=20
```

The five failed entry paths are `tests/e10_hermetic_census.test.mjs`, `tests/j12b_spots.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, and `tests/v2/nx21_port_isolation.test.mjs`. Observed details: E10 flags tests/npc5/nk1b.test.mjs host-path contract; J12b regeneration differs for a checked-in output hash; G3a/G3c/NX21 fail NX21_CRANE_LAYOUT at 390x844 host rectangles. All lie outside this task allowlist. They remain unresolved and are not waived as inherited: no base rerun or CI policy edit is claimed. Existing selector skips belong to unrelated environment/platform tests; the eleven originals and focused regression have none.

The attached acceptance CLI only runs selected tests when report status is GO. Keeping an honest PARTIAL report would skip that second run. Therefore `accept-selected.mjs` invokes its exported bounded runProc with the exact same unfiltered selector command, preserving full stdout/stderr in `accept-selected.stdout.log` and `.stderr.log`, plus `accept-selected.json` and aggregate process-tree/cgroup measurements under `acceptance-selected/`. The final mandatory CLI still runs with --no-base-rerun and a PARTIAL report; a structural CLI success must not be mistaken for a green selected gate.

REQUIRES/Provides are checked with JavaScript multiline regexes in `contracts.json`. `scanBrandText(file,text)` from tools/ci_brand_grep.mjs is called on every changed text file, without exemptions, within 60 seconds of each text change; final output is `brand.json`. `scope.json` checks both diff and untracked paths, file types and whether any existing file outside the one authorized test was changed. `git diff --check BASE`, `changed-files.txt`, `diff-stat.txt` and `unchanged-hashes.json` cover final scope and 180 unchanged production/data files. `source-data-hashes.json` additionally compares 132 actual provenance/source/raw files against BASE, including all 104 raw cells, manifest/license and the real gzip. No asset/dependency copy, symlink or forbidden configuration edit is present. Activities tabs, Board host API v1 and fishing/kite ownership are untouched. Diag is inapplicable because world/render are untouched.

## Lessons and handoff

Cache immutable production text separately from mutable validation objects; retain only independently-built oracle state that assertions use. Exercise the actual consumer under real bounded resource contention, and test partial initialization/cleanup before another fixture. Record whole-process-tree RSS and kernel memory events; a lone SIGKILL cannot prove OOM. Require readiness evidence from competitors: this gate caught the owned loader bug even though the target TAP was green. Keep every failed attempt and never let retries replace it. Host follow-up must resolve the unfiltered selected failures and then run trusted acceptance; this box does not claim a CI resource root cause.

The second unfiltered selected run completed through the acceptance module runner: exit 1, signal null, no timeout, 855.430 s including its wrapper; identical five failed files. Complete literal result:

```text
TEST_SELECT pass=240 fail=16 files=27 ms=851027 skip=20
```

Its full stdout/stderr are retained, with an empty active-owner set, no remaining processes, no cleanup errors and removed scratch. Aggregate sampled process-tree RSS peaked at 2386.793 MiB; cgroup lifetime memory.peak reached 3336.574 MiB, with no memory-event delta. The second run confirms the selected gate is unresolved; it is not classified as inherited. The mandatory CLI ran after another inspected full=false preview, with the committed PARTIAL verdict and --no-base-rerun: exit 0, signal null, no timeout, no uncommitted paths (`accept.json`, `accept-cli/`). Its result has status=PARTIAL and tests=null, as expected from its implementation. This is a structural/report result, not a green selected gate. Both independent complete selected runs remain exit 1 with all five failed paths visible. Final cleanup and source checks are recorded in cleanup.json, contracts.json, brand.json, scope.json and unchanged-hashes.json.

Important immutable byte digests:

| File | SHA-256 |
| --- | --- |
| content/cityx/traffic.json.gz | 0bb168cc48b290932db68af98e9298d774ad57d51e679f01d40d4b4dea3d63c3 |
| content/cityx/manifest.json | a97ceb4361b9a891293a3aab9e68b6ebc0d0bd1063454e3e099c10bed003ca05 |
| tools/gen_cityx_traffic.mjs | 278dc8354b103cdbc0e3e630a299406139ce0aa46776a592ed282571f8100647 |

The final stricter evidence checker was committed as ca4513a; it only strengthens failure detection and all 80 stored attempts pass it. Self-review evidence: /work/evidence/nxre/self_review.md.

STATUS: PARTIAL: selected gate has 16 failures in five out-of-scope entries; all 80 required CITYX repeat attempts pass
