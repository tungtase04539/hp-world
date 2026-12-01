# NX159 — isolate generator test child lifetimes

NX159_LIFETIME_PROOF: The eight original generator cases and both new lifetime regressions pass on native macOS. Cancellation, assertion failure, orphaning and synchronous exit controls verify exact owned PID death and EOF before owned-root removal. J12b retains its identical pinned-base canonical obstacle mismatch; this is a PARTIAL delivery, with no new selected failure titles.

Pinned base: `77cdb59e00a3552c144a5d836c38abb27dd05b00`; branch: `mac/NYGc`; host: darwin/arm64, Node v24.22.2. Source anchors in the packet refer to `650d82970c16fa174c973dec3b5bd1255a3d68ce`; all actual diffs and checks use the pinned base. INPUT is `/Users/macstudio/hp-world-work/jobs-out/NYGc/NYGc-in`; EVIDENCE is `/Users/macstudio/hp-world-work/jobs-out/NYGc`. The committed code SHA is recorded in EVIDENCE/commit.json after committing this report.

## Inputs and contracts

The transport archive SHA-256 is `293023f3869532fc2e8a3369d8c3cd9adfa31490c690dad0915ab2cd716ba311`. Its adjacent checksum matched before extraction. Every listed member was a regular file/directory below NYGc-in; absolute paths, traversal and links were refused. Only that TAR was extracted, outside the repository under a 60-second setup deadline. No evidence archive was unpacked. Internal SHA256SUMS, base REQUIRES, selection guards and final Provides/brands/scope checks are retained in inputs.json, requires.json, selection.json and contracts-scope-brands.json.

The supplied dependency log line is `NOIBO_MERGED NX38c 7c83c89f27 21:25`; Git ancestry verifies that commit is in the pinned base. No merge was performed. CLAUDE.md, relevant KNOWLEDGE.md lessons and all six named packet references were read. Lessons are appended below because KNOWLEDGE.md is read-only for this job.

## Lifetime implementation

All eight original 240,000 ms test guards remain. One monotonic 900,000 ms aggregate deadline is shared by the original sections, with 10,000 ms reserved for cleanup. Test signals cancel scopes and queued work. The helper retains its 180,000 ms default and result shape. A shared queue caps helper child launches at two. Immutable dependency discovery/source bytes may be reused; each writable fixture/output tree remains independent. No generated-output or survey cache replaces any API, CLI, concurrency or mutation exercise.

POSIX children start with detached:true and an exact owned process group. Teardown sends that group SIGTERM, escalates to SIGKILL after 100 ms and bounds EOF/PID verification to 3,000 ms within the aggregate deadline. Registration precedes every await/readiness check. after/finally reaps asynchronously; process exit sends immediate best-effort SIGKILL and stops observers synchronously. Failed reap retains the root and exit-registry ownership. Errors retain the original failure and cleanup failures together.

The orphan watchdog polls from a separate worker thread every 250 ms while synchronous generation runs. The deliberately hung descendant polls at 1,000 ms after its ready handshake. Wrappers register/reap their own detached groups. Only recorded owned PIDs are inspected: ESRCH is required on macOS; Linux additionally permits an exact /proc/<owned-pid>/stat Z result. There are no /proc directory scans, ps, pgrep or process-name kills in the implementation.

Windows uses taskkill /pid <pid> /T /F with windowsHide:true, a 1,000 ms taskkill deadline and bounded exit/EOF/PID verification. The branch is implemented; native Mac acceptance does not certify Windows.

Cleanup orders child reap, idempotent observer stop, raw source-byte/nanosecond-mtime verification, then verified owned-root removal. Stopped sample counts remain frozen. All original wrong-cwd, invalid-decoy, candidatesPath, spaces/#/% paths, import-only, dry-run, legacy, error, consumer-import, emitted-export and mutation checks remain.

## Behavioral proof

focused.tap contains 10 passes, 0 failures, 0 skips/TODO. The original eight sections finish through cleanup at 82.641 s; the full focused command takes 84.898 s. The live canonical observer records 13,351 samples across those sections, with all 29 discovered source inputs unchanged. The 780-second value remains a prose headroom target and the prescribed command envelope, with no new 780-second timing assertion.

Case 2 records two actual output-producing PIDs 89022/89021, each writing both modules, with 4.315 s of overlapping real survey-to-output work. PID 89056 starts two surveys before output completion and writes four modules into the two same-process roots. Peak helper fan-out is two. See NX159_OVERLAP in focused.tap.

regression.tap passes both new regressions. The ready messages report the worker and stdout-holding descendant PIDs. Setup/generation abort, an injected assertion, a following successful scope, parent death and synchronous exit all complete. The unrelated sentinel survives each tested scope. Exact PID death, stream EOF, frozen observers, removal after reap and an empty post-cleanup-write journal are asserted before independent rescue. Queue cancellation rejects three operations with only two actual launches; cleanup retains both an original assertion and its injected cleanup failure.

| Control | Recorded owned PIDs | EOF/dead verified | Root removed |
| --- | --- | --- | --- |
| setup | 83096, 83126 | yes | yes |
| generation | 83401, 83440 | yes | yes |
| assertion | 83736, 83769 | yes | yes |
| orphan | 84213, 84243, 84271 | yes | yes |
| exit | 84517, 84549, 84569 | yes | yes |

The same lifetimeProof function is transplanted with the exact original helper from Git (SHA-256 `ce2dd4429b66f5d4440c127100642b02ccf264be11c777f688d60162866c8a23`). base-red.tap exits 1 in 1.035 s: after the direct worker dies, its descendant is still alive, the child promise is pending and EOF is false at the 650 ms bound. Independent rescue then verifies both PIDs dead, EOF true and the retained root removed. The checker rejects missing-module false reds. The failure is reproduced without waiting 900 seconds.

Both original mutation controls pass: routing into disposable source is detected by the live observer, and one appended private byte breaks the unchanged CRLF-normalized A=B and A=canonical comparators. No hash was refreshed or comparison loosened.

## Native per-case profile

Each row ran the exact original title separately with the unchanged net loader and /usr/bin/time -lp. CPU includes waited children; elapsed includes process/loader startup. These are native observations, with possible host load, rather than a CI speed claim. The final candidate source hashes are in final-code-hashes.json. All 16 case runs exit 0.

| Original case | Base elapsed s | Base CPU s | Final elapsed s | Final CPU s |
| --- | ---: | ---: | ---: | ---: |
| 1. Private output/source isolation | 4.449 | 4.810 | 5.182 | 5.670 |
| 2. API/CLI and same-process roots | 8.908 | 19.080 | 14.974 | 21.550 |
| 3. Import and write:false | 12.870 | 13.780 | 15.561 | 16.760 |
| 4. Legacy defaults in scratch | 17.297 | 18.530 | 20.328 | 21.850 |
| 5. Invalid API/CLI roots | 1.100 | 1.400 | 2.619 | 1.860 |
| 6. Blocked/partial/survey errors | 17.777 | 19.170 | 19.606 | 21.000 |
| 7. Routing and byte mutations | 8.818 | 14.130 | 10.125 | 16.160 |
| 8. Contracts and emitted exports | 4.409 | 4.730 | 5.134 | 5.570 |

Eight individual profile commands total 75.630 s on base and 93.529 s on final candidate. The cap increases case 2 elapsed time while preserving real overlap. Full-file aggregate evidence is reported separately above. Raw commands, CPU/resource data and per-case TAP are in base-profile.json, final-candidate-profile.json and their case files.

## Selected tests and baseline classification

Both selectors are byte-identical (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). Guards admitted full=false, 44/1,387 files, including J12b and the focused file, before either run. No full suite, --full or npm test ran. Both selected commands exit 1 with the same 22 failing titles; failure-classification.json records their pinned-base evidence and zero new titles.

Attached selector, verbatim:

```text
TEST_SELECT pass=508 fail=22 files=44 ms=1365893 skip=10
```

Required host-primer selector, verbatim:

```text
TEST_SELECT pass=508 fail=22 files=44 ms=892205 skip=10
```

| Files | Failures | Classification and exact baseline evidence |
| --- | ---: | --- |
| E10 census | 1 | base/env: same two ungated host-path rows; base-failures.log |
| FIX2FU watchdog | 3 | base/env: missing /proc before legacy cleanup; base-fix2.log |
| NX86 / NX87 fixtures | 4 / 5 | base/env: Linux prctl unavailable; complete source closure in base-nx86-complete.log |
| NX07 / NX75 lifetime | 2 / 4 | base/env: Linux supervisor unavailable / unchanged startup deadline; base-nx07-positives.log and base-failures.log |
| Pages build gates | 2 | base/env: same source-context refusal rows and existing 1 !== 2 preflight result; base-failures.log. All 2,100 quoted refusal diff rows match exactly. |
| J12b canonical gate | 1 | base/drift: same obstacle hashes on base and candidate; base-failures.log and both selected logs |

The unrelated Linux-only FIX2FU test left a blocked loop, detached sleeper and timers after reporting its failures. Finite external rescue identified only this job's exact log-handle ancestry; an already reparented sleeper additionally required assigned cwd, post-log birth, PPID 1 and the exact synthetic fixture script. Exact PID SIGKILL/ESRCH evidence is in selected-env-rescue*.json, host-selected-env-rescue.json and base-fix2-env-rescue.json. No affected test was skipped or changed; their failures remain counted. The first selector includes the longer manual rescue delay. This rescue is separate from the NX159 lifetime proof, whose required assertions precede its own independent rescue.

Initial sparse-baseline gaps are retained and excluded from classification: missing phaseD consumer files and workflow were copied from the pinned local Git objects, then NX86/NX87 and the mirror test were rerun. The external NX07 tree lacked the existing PGlite package for an unrelated passing negative-control test; only its two candidate-failing positives were compared in base-nx07-positives.log. No missing module is accepted as proof of an inherited failure.

## Canonical identity and limits

The production generator, J12b and canonical modules remain byte-identical to base and retain their captured native nanosecond mtimes. The complete 33-file raw identity check is in source-before.json, source-after.json and source-identity-and-scope.json.

| File | Unchanged SHA-256 |
| --- | --- |
| tools/gen_kite_spots.mjs | 75b0ed4dd36a5794f24c77d2feb5ef5f91524e02bb10ae33e5be32c9f577538e |
| tests/j12b_spots.test.mjs | 62122c21842c66a630b78d4f6a65e57958df2194e23940e11fa6d14c585df1ca |
| js/shared/kite_spots.js | bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389 |
| js/hobby/kite_obst.js | cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e |

J12b still generates obstacle hash `e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb`, identically on the pinned base and candidate, while canonical remains `cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e`. Its A=B assertion passes; A=canonical remains red for the existing E3c2 handoff in docs/NX38c_REPORT.md. This job does not certify the required green canonical consumer gate.

The packet's history correlates the runner change with both concurrency and imageId changing together; later drift exists within concurrency 16, and NX38 has no concurrency-8 sample. Post-merge Linux CI is required before claiming the CI issue fixed. CI_CONCURRENCY, serialOnly and execution-host changes remain orchestrator proposals. Native Windows, Linux-zombie behavior and CI contention are not certified here.

## Delivery checks and lessons

Exactly 12 changed files remain within WRITE_SET: this report, the generator test, its existing helper and nine NX159 fixtures. contracts-scope-brands.json verifies all base REQUIRES, candidate Provides, eight original titles, complete scope and zero changed-file brand hits. diff-stat.txt, source-identity-and-scope.json, commands.ndjson and self_review.md retain commands/exits and acceptance mappings. Syntax and whitespace checks pass. Repository and native status copies are byte-identical. Production/world/render, owner interface decisions, generated data and CI settings are unchanged; diag is not applicable. No push, deployment, release, install, download or child-agent work was performed.

Append-ready lessons, with KNOWLEDGE.md unchanged:

- Direct-child death does not imply stream EOF: inherited stdout can keep close pending. Register owned groups before awaits, terminate the group, then verify both EOF and exact PID death.
- Detached test groups need an orphan watchdog independent of a CPU-bound main thread. Exit cleanup can send immediate signals; asynchronous reap and verified-root removal belong in after/finally.
- Observers need one final sample and an idempotent stop. Keep original and cleanup errors together, and retain scratch ownership when reap fails.
- Cap real producer fan-out while preserving separate writable roots and actual API/CLI/concurrency/mutation work. Cache immutable source preparation only. Treat native timing as observations and leave CI proof to post-merge runs.

STATUS: PARTIAL: inherited J12b canonical obstacle drift remains; selected base/env gates remain red.
