# NX188: traffic fixture diagnostics, ownership and footprint

Source/base: `fcda5958a0339f545bb479ca005f992996956adc`; branch `mac/NX188`.
Host: native arm64 macOS, Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX188`.

## Changes and invariants

Child failures include classification, failing TAP subtest names (or the last traced active consumer when the runner is killed), the last 60 TAP lines, the fixed runtime seed, complete expected case order, exit/signal, sampled process-tree peak RSS and cgroup memory-events deltas. Timeout takes precedence; SIGKILL or a positive `oom_kill` delta classifies as `resource_kill`; other failures classify as `assertion`. A resource event fails the success gate even when the runner exits zero.

Darwin uses bounded `execFile('/bin/ps', ['-axo', 'pid,ppid,pgid,rss,stat,lstart'])` snapshots (2 seconds, 8 MiB output bound), with start identity and state checks. Linux retains its original `/proc` stat/status parsing, byte units and cgroup reads. On Darwin all three cgroup fields and the events delta/container peak are explicitly null; `memoryEvidence` is `unavailable-on-darwin`, asserted without a platform skip.

The owner awaits its direct child's exit and close, continues observing the entire private process group and known descendants, sends TERM then bounded KILL if needed, and awaits no live survivors before returning. Only current matching start identities establish lineage; retired PIDs cannot claim another owner's descendants or reacquire a group. Independent current parentage can admit a new owned identity. A deterministic snapshot regression covers all three cases. The kill regression stops the orphaned test worker after killing its runner, proving cleanup must outlive runner close. All scenario children have separate scratch, allocations, fixed injected clocks and the unchanged runtime seed `0x5eed1234`.

The road source is built once per child and its unused renderer buffers are released before fleet creation. Its one-use prepared traffic context is transferred once; later factories create separate graphs/controllers. Fresh fixture module instances retain independent PRNG state. The intentional live competitor remains present for every isolation assertion. No production/CI/serial-list file changed; no original case, assertion, threshold, skip or timeout was relaxed. `cases.json` is byte-identical; its original counts remain 2/12/4, with two additional NX188 cases kept in `case-names.mjs`.

`physical-equivalence.json` compares all 52 original instrumented consumers: matrices, populations, clocks, geometry/shadow disposal and scene cleanup match base exactly. Both full ten-minute simulations retain identical physical diagnostics; only measured wall-time field `stats.ms` is excluded from the physical comparison. `linux-evidence-equivalence.json` verifies byte-identical Linux parser, liveness and raw-cgroup-read bodies.

## Failing first and final checks

The native base run fails four times on missing `/proc`: `base-native.tap` (`base/env`). For meaningful base execution on this Mac, the evidence-only `proc-compat.mjs` supplies `/proc` records from bounded `ps`; it changes no repository code or assertion, and leaves cgroup unavailable. It is used only for base NX77 runs. Final runs use native fixture support and never load this adapter.

`base-red.tap`: the four original cases pass; the two new cases fail specifically on absent `classification: resource_kill` and absent Darwin `memoryEvidence`, without setup failures. The test-only fault hook and new regression cases are preserved in `base-red-test.patch`; the base process helper is preserved in `base-process.mjs`. The injected child actually exits by SIGKILL. `final.tap`: six pass, zero fail/skip. The native process probe observes three owned processes, positive RSS and a drained group; assertion and timeout child probes also classify correctly, preserve TAP evidence and leave no survivors. A pure cgroup-delta check proves a positive OOM event cannot pass with exit zero.

Commands use the supplied `dl` alarm wrapper:

```sh
dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx77_traffic_fixture_isolation.test.mjs
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic16_sim.test.mjs tests/net/traffic_cd.test.mjs
```

The exact commands finish with exit zero: 6/6 and 14/14, zero failures/cancellations/skips/TODOs (`final-ci-nx77.log`, `final-ci-traffic.log`). Base-red/final TAP captures add `--test-reporter=tap` to the same fixture command. `NX77_RETAIN` points into the evidence directory. The base-red command additionally appends only the evidence adapter to the inherited preload configuration. The final focused SIGKILL check also parses the thrown assertion's JSON and verifies every required diagnostic field (`diagnostic-message.tap`, copied to `final.tap`).

## Peak RSS

Every file is measured sequentially with `/usr/bin/time -l -o <time.txt> node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 <file>`. Raw output and TAP are under `rss_base/1-<entry>/` and `rss_final/1-<entry>/`; rows are in `rss_base.jsonl` and `rss_final.jsonl`. Values below are bytes; Darwin time reports the maximum resident set size across the measured command/children, while process-tree sums are recorded separately.

| File | Base peak RSS | Final peak RSS | Change |
| --- | ---: | ---: | ---: |
| nx77_traffic_fixture_isolation | 843055104 | 460062720 | -45.43% |
| traffic16_sim | 781467648 | 708493312 | -9.34% |
| traffic_cd | 802013184 | 432930816 | -46.02% |

All three peaks decrease. NX77 base uses the disclosed adapter to execute the same original workload; final also includes both new regressions. Batch sampled process-tree peaks: base 1037484032 bytes, final 760791040 bytes. Neither is a Linux cgroup measurement.

## Concurrent load evidence

`dl 620 node "$OUT/measure.mjs" load base` and the corresponding `load final` run launch each file six times concurrently (18 test processes), next to `os.availableParallelism()` = 30 busy-loop siblings. Each batch has a 570-second internal deadline and kills owned siblings/groups in `finally`; both report zero survivors. Raw per-file RSS/TAP/time data remain under `load_base/` and `load_final/`; requested rows are `load_base.jsonl` and `load_final.jsonl`.

| Batch | Passing/failed processes | Top-level passing cases | Wall time | Sampled aggregate peak RSS |
| --- | --- | ---: | ---: | ---: |
| Base | 18/0 | 108 | 52.462 s | 14808809472 bytes |
| Final | 18/0 | 120 | 35.265 s | 10105241600 bytes |

Aggregate RSS includes busy siblings. Final has twelve additional passing regression cases. Contended wall time is reported without a CPU-performance claim; this shared Mac has other work and no 5 GiB cgroup. These runs provide load/cleanup evidence, not Linux OOM confirmation.

| File (six runs each) | Base/final passing processes | Base maximum RSS | Final maximum RSS | Base wall range | Final wall range |
| --- | --- | ---: | ---: | --- | --- |
| nx77_traffic_fixture_isolation | 6/6 | 867860480 | 482803712 | 47.931–50.154 s | 25.318–26.833 s |
| traffic16_sim | 6/6 | 813268992 | 709263360 | 50.083–51.888 s | 33.617–34.179 s |
| traffic_cd | 6/6 | 757153792 | 452182016 | 12.500–13.684 s | 3.606–4.822 s |

The initial long selector run exposed a historical-PID lineage bug in the inherited sampling algorithm. Its ownership evidence was discarded, the first base replay was stopped with source restoration, and the monitor was repaired and covered by the deterministic identity regression. Measurements and selector validation were then repeated because code changed. Earlier artifacts remain under `rss_final_initial/`, `load_final_initial/`, `selector-initial/`, `selected-initial.log` and `base-env-guard-interrupted/`; the requested final paths contain the repaired-code runs. No test deadline was raised and no failed child was converted to a pass.

## Selected tests and scope

The final selector chooses 35/1413 files, `full=false` (`selection.json`), with no full-suite run:

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache
dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache
```

Literal selector result (`selected.log`, `test-select-lines.txt`):

```text
TEST_SELECT pass=369 fail=18 files=35 ms=661103 skip=10
```

All 18 failures in six unowned files reproduce on a verified clean pinned-base tree. `dl 1850 node "$OUT/with-base.mjs"` runs the selector's unchanged grouped runner on those six files with an 1800-second inner alarm, then restores all thirteen final files byte for byte. The replay reports `TEST_SELECT pass=41 fail=18 files=6 ms=446457`. `base-env-setup.json` proves clean base and exact restoration; `base-env.log` retains the complete replay. `base-env-comparison.json` checks all failure names, source locations and error/assertion bodies. Only temporary paths/random suffixes and an optional Node internal `processTicksAndRejections` stack frame are normalized; the first stricter comparison is also retained.

| base/env file | Cases | Identical cause |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing unowned host-path contract in tests/npc5/nk1b.test.mjs |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux `prctl` unavailable on Darwin |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Linux `prctl` unavailable on Darwin |
| tests/pages/build_pages.test.mjs | 2 | Existing source-context refusals in unchanged HEAD runtime sources; offline fixture checks only |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux-only NX75 supervisor |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux-only supervisor and its missing startup barrier |

Per the MAC TEST RULE these are `base/env`, with no new failing test names. All owned cases have zero skips; the selector's ten skips are in unowned tests. Selector and base replay both close their owned groups with zero survivors. The final self-review is `/Users/macstudio/hp-world-work/jobs-out/NX188/self_review.md`.

The six source contract regexes match; the original case manifest is byte-identical. `scope-check.json` records the write-set check and zero brand hits via `scanBrandText`/`brandHits`. Dependency merge `01fd161dfe8a5a272bcb9d5a369b71ca93060f0c` (NXRd) is an ancestor of the pinned base. The dispatch assigns admission-log checking to trusted depsd; this job creates no admission marker. No renderer/world change: diag/GPU is not applicable.

## CI evidence and open check

The dispatch's verified laptop CI census (37 runs at noibo `7716a928c`, 5 GiB container, 16 files concurrently) is the historical evidence used: NX77 failed 16/16 selected runs, its child names/TAP were missing, observed cgroup `oom_kill` rose during children, and traffic16_sim/traffic_cd were SIGKILLed together in 26/37 runs. The referenced example is `c1d08989d`, with summaries/raw logs described as `hp-world-work/ci/runs/<sha>/summary.json` and `raw.log.gz`. Those laptop logs were not independently available/read on this Mac; no new Linux result is claimed.

Open after merge: laptop noibo CI must confirm `/proc` ownership/reaping, real cgroup deltas, RSS and the original three traffic files under the 5 GiB/16-file workload. CI memory classification/planning remains NX167's responsibility and was not changed here.

## NX188 (2026-11-12)

Append-ready KNOWLEDGE lesson: keep a traffic isolation parent free of map/scene imports; retain only one immutable road source per child, transfer its prepared mutable context once, and release unused renderer buffers. A child exit code alone hides TAP assertions and OOM kills: retain failing names, a 60-line tail, seed/order, exit/signal, process-tree RSS and cgroup deltas. On macOS use bounded ps snapshots with start identity; explicitly assert unavailable cgroup fields. Filter historical PID identities before following parentage: checking identity only when storing/sending signals is too late to prevent claiming another owner's descendants after PID reuse. Await the complete owned group after a killed runner before starting the deterministic successor. A Mac pass is not a Linux cgroup confirmation.

STATUS: GO
