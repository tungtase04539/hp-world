# NX121 — NYDcc native WebKit profile and memory matrix

STATUS: NO-GO: capture controller exited during the origin-readiness repair; nine accepted runs and 44 drive samples are missing

Job NYDcc, 11 November 2026. Dispatch/base/game source: `a240d000a5c1c6a82e3d403c1ed4917a7cdb2189`. Branch: `mac/NYDcc`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYDcc/evidence`. This verdict concerns the incomplete deliverable and the harness failure. The 19 inherited selected-test failures are base/env and do not determine this verdict.

## Delivered code and scope

Only `tools/qa/mac/webkit_matrix.mjs`, `tests/qa/nx121_webkit.test.mjs` and this report changed. Game sources, assets/pins, dependencies, other tools/tests, KNOWLEDGE.md and owner decisions remain read-only. Lessons are recorded here under the task's explicit allowlist. No push, deployment, release, production server restart, download, account access or child agent was performed. Selected Pages checks use the unchanged local stub and dry-run guard.

The import-safe CLI and pure error collector retain distinct events and deduplicate identical explicit event IDs across observers. The rerun pins the current dispatch, checks unlocked/awake host state before Safari and on samples, preserves unknown sibling GPU state, records full-width WebContent executable paths, and confirms owned nested-GPU release. Safari lock release now retains the lock until owned DELETE-session confirmation. A measurement waits for its page-side completion flag. Failed cases retain a screenshot/probe.

The first screenshots exposed a harness readiness omission: title-hidden/frame-context/enabled-v2 readiness could pass while the origin picker covered the scene. The final code selects the existing `sinh_vien` card and Start control, waits for saved origin, observes ch0 and closes it through its existing close control before t=0. It seeds no origin/progress and completes no chapter. A self-contained Node fixture exercises pending-save behavior and the actual serialized page runtime. The analyzer rejects blocked entry UI. This correction has pure-test coverage; its complete native replay is UNMEASURED.

## Host, inputs and native lifetime

Input archive SHA-256: `c902e4d076531b818ff92ffbba0caea6fd0eaa37f23c3850bf879842217c9496`. Only the named input tar was unpacked into `OUT/inputs/NYDc-in`; all supplied hashes matched. No evidence archive was extracted. `source-manifest-check.json` compares attachment facts with dispatch; changed fact sources were reread: KNOWLEDGE.md and mac-kit/mac_gpulock.mjs.

Native arm64 macOS/Darwin 27.2, Apple GPU, Safari 27.2, viewport 1280×720, native DPR 1, seed 1210314159. IORegistry had no `CGSSessionScreenIsLocked` key and `IOConsoleLocked=false`; CoreGraphics confirmed an active, online, awake display. The capture repeated this preflight at `2026-11-11T13:40:17.244Z`. It ran under `caffeinate -du --` and owned an additional bounded awake assertion. These Mac observations do not measure a phone.

Pinned assets: `0120be106238e95d8db230ce960061a1defa15ec`, present locally and an ancestor of the existing assets-storage ref. The matching `.complete` cache under `macq/asset-cache/<sha>` was reused. No fetch, asset substitution or pin change occurred.

One native Safari session, one owned safaridriver, one loopback Node static server on port 50651, and the inherited Apple GPU slot 3 were used. The nested lease was `apple-gpu.lock-3/child`; other leases were observed read-only. Native NYDa completion was established before admission by `/Users/macstudio/hp-world-work/macq/jobs/NYDa/result.json`, rc=1, at `2026-11-11T11:05:56.753Z`. The literal dispatcher `HOSTQ_DONE NYDa` marker is not mirrored in the local log and remains UNVERIFIED locally.

## Actual capture and failure

Command (exit 1; `capture-command.json`, `capture.log`):

```sh
caffeinate -du -- node "$IN/timeout.mjs" 9000 node tools/qa/mac/webkit_matrix.mjs --out "$OUT/evidence/capture"
```

Capture: `2026-11-11T13:40:17Z` to `2026-11-11T13:53:08Z`. The native throw fixture produced exactly **one** `NX121_WEBKIT_ONLY` row; the clean fixture produced **zero**, with no overflow. Fixture source, raw events, native user agent and screenshots are preserved under `capture/fixture-*`.

T0 and T1 trials used the exact task URLs and verified actual tier/profile pairs. Their screenshots retained the open origin picker, so all four trial attempts were invalidated and preserved with `INVALID-entry-` filenames and `invalid-origin-trials.json`. All observed sibling-GPU traces were contended. No uncontended performance claim is made.

A bounded live repair attempted to reuse the same session/server and replay T0/T1 before the authoritative nine cases. Its debugger-close expression used dynamic import in an inspector evaluation context without a dynamic-import callback. Node raised `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING` and exited before replay. This was an agent/harness error, not HOST_ENV or a game defect. The exact repair source, command output, hashes and same-session receipt are preserved in `repair_entry.mjs`, `entry-repair.log`, `entry-repair-receipt.json` and `capture-collector-at-start.mjs`. No second browser/session/static server was launched.

The initial collector SHA-256 was `399dd6c9eefa44452a6caef4edaf470680d14dc0ac90215510bfdc156a35b6a2`; the repair receipt records the changed runtime/verdict hashes. The final code's newly gated full native matrix has not been measured. Raw capture JSON has no fabricated completion/finally record; `capture-assessment.json` separately applies the final pure analyzer and returns FAIL.

| Required case | Actual tier / profile | Accepted route or drive evidence |
| --- | --- | --- |
| T0 | trial: 0 / T0 | UNMEASURED: both trials invalidated for blocking origin UI |
| T1 | trial: 1 / T1 | UNMEASURED: both trials invalidated for blocking origin UI |
| T2M | UNMEASURED / T2M | No boot or 180 s route |
| T2 | UNMEASURED / T2 | No boot or 180 s route |
| T3 | UNMEASURED / T3 | No boot or 180 s route |
| LITE, v2=0 | UNMEASURED / null | No 600 s drive or scheduled samples |
| LITE, v2=1 | UNMEASURED / null | No 600 s drive or scheduled samples |
| T1, v2=0 | UNMEASURED / T1 | No 600 s drive or scheduled samples |
| T1, v2=1 | UNMEASURED / T1 | No 600 s drive or scheduled samples |

Canonical accepted runs: **0/9**. Drive samples: **0/44**. Native fixtures: **2/2**. No accepted frame p50/p95 or drive memory result is available.

For audit only, invalid T0 attempts recorded 180013 ms each, 10571/10795 frame-hook timestamps, p50/p95 19/21 ms. Invalid T1 primary recorded 180017 ms, 10548 timestamps, 19/22 ms; its rerun was interrupted. These are excluded from performance conclusions. Resolved C1–C7 coordinates, 180/7 s dwell schedules, actual timestamps, renderer.info render/memory/programs, existing stats cross-checks and sibling PID/lease observations remain in the invalid traces. The first T0 sample recorded render calls=1, geometries=569, textures=205, programs=144; these are raw renderer.info counters, not total-scene draw budgets.

Trial `heapBytes` values are null with an explicit unavailable-performance.memory reason. Separate WebContent RSS rows use `ps -o rss= -p <pid>`, KiB/RSS, full executable name and provenance; page-to-PID attribution is unavailable, and candidates can include unrelated WebContent. These trial observations do not substitute for the missing drive samples.

The authoritative HTTP log has 4549 requests: 4548 status 200 and one `/favicon.ico` 404 from the self-made fixture's automatic browser icon request. This is retained in `http-analysis.json`; no game asset 404 was observed in the attempted boots. No game JS/worker/shader error was observed in these limited trials. The required five-profile/four-drive error census is UNMEASURED. No product defect or failing product TODO reproduction was invented from the harness failure.

## Cleanup

The abnormal exit attempted bounded DELETE-session through its exit handler; its response was not logged, so session deletion is **UNCONFIRMED**. The owned collector, driver, awake child and outer caffeinate PIDs were gone, and ports 50651, 50652 and the temporary owned inspector port were closed. Normal finally cleanup did not complete. Dead owner/driver lock directories were subsequently reclaimed under serialized reapers only after confirmed-dead PID/child checks and a matching token reread. The parent runner GPU lease remained untouched. `post-crash-resource-check.json` and `post-crash-cleanup.json` are the evidence. No global Safari quit or unowned process/session cleanup occurred.

A3's all-exits normal cleanup guarantee is not certified by this run. A new authorized job must first establish native Safari admission, then run the corrected CLI for the complete matrix. The current job stops at its specified single Safari/static-server lifetime.

## Tests and exact-base comparison

`IN=/Users/macstudio/hp-world-work/jobs-out/NYDcc/inputs/NYDc-in`; `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDcc`.

The pinned base already contains NX121 tooling, so the attached regression passes 2/2 on unmodified base; expected additive absence no longer applies. The new pinned-dispatch regression was run against the byte-identical base collector and exited 1, then passed after the source-pin correction. `rerun-regression-base.log` and its command/hash receipt establish red→green. No dummy tool/report was used.

| Check | Exit / evidence |
| --- | --- |
| Attached regression on unmodified pinned base, 60 s wrapper | 0, 2/2; `regression-base.log` |
| New pinned-dispatch regression on base collector, 60 s wrapper | 1; `rerun-regression-base.log`, `rerun-regression-base-command.json` |
| Owned pure controls after final fixes, 60 s wrapper | 0, 27/27; `owned-final.log`, `final-pure-commands.json` |
| Attached regression after implementation, 60 s wrapper | 0, 2/2; `regression-final.log`, `final-pure-commands.json` |
| Host selector preview and required run, 1800 s wrapper | full=false, 38 selected; exit 1, `host-test-select-preview.json`, `host-test-select-run.log` |
| Exact-base reproduction | 19/19 identical normalized diagnostics; `base-error-signatures.json`, `base-comparison.json` |
| Unchanged audit | 15/15 source/output patterns, no outside files; final audit/self-review records final exits |

Literal host selector line:

```text
TEST_SELECT pass=351 fail=19 files=38 ms=722745 skip=10
```

The attachment and host selectors have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The final attachment preview has full=false and selects 39 files; the report adds the passing NX48 asset-manifest fixture. Its bounded command was:

```sh
node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base a240d000a5c1c6a82e3d403c1ed4917a7cdb2189 --run --test-timeout 120000
```

Exit 1, `test-select-final-command.json` and `test-select-final-run.log`:

```text
TEST_SELECT pass=406 fail=19 files=39 ms=547873 skip=10
```

All 19 final failure diagnostics match exact-base reproductions, with no additional failures (`final-base-error-signatures.json`). Owned tests pass 27/27 (`owned-final.log`); attached controls pass 2/2 (`regression-final.log`), both under their required 60 s wrappers. No full suite was run.

| Unchanged selected file | Failures | Exact-base signature |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing ungated host-path findings in npc5/nk1b and v2/nx117 |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Missing macOS `prctl` symbol in the Linux supervisor |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Same Linux supervisor/descendant assertion failures |
| tests/pages/build_pages.test.mjs | 2 | Identical source-context refusals and stub dry-run guard status |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scanning Linux `/proc` |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux-only NX75 supervisor rejects darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same startup-held assertion and unsupported supervisor errors |

Base reproduction temporarily restored only the three owned files to the exact dispatch while HEAD stayed pinned; clean git status was verified, and all working bytes were restored in finally. Only the 19 failed names were selected for reproduction. Full non-stack diagnostic bytes matched after normalizing owned scratch directory names. The first I1e reproduction hit its wrapper while its Linux-only fixture left handles open; that failed attempt is retained separately. A controlled rerun returned exit 1 with the identical `/proc` failure and no cancelled case. Its own detached fixture PIDs were identified by ancestry/start time and stopped. No new selected failure is waived.

Final audit exited 0: 13 REQUIRES and both Provides patterns pass, exactly the three owned files changed, and the unchanged `scanBrandText` scanner found five hardware labels in diagnostic GPU test data. Those hardware labels were reviewed; they introduce no game content. Diff whitespace checks pass. Evidence count/size stays below 400 files/512 MiB; image and final file inventories are retained separately.

## Acceptance and handoff

| Item | Result |
| --- | --- |
| A1 pure regression / distinct events | PASS: base-red new regression, green controls |
| A1 native throw=1 / clean=0 | PASS: native Safari source/raw events/screenshots |
| A2 five verified 180 s routes, four drives, 44 rows | FAIL: 0 accepted runs, 0/44 drive samples |
| A2 heap/RSS and contention | Limited invalid trial observations only; complete matrix UNMEASURED |
| A3 NYDa ordering | Native completion receipt PASS; literal dispatcher marker UNVERIFIED locally |
| A3 all-exits cleanup | FAIL: abnormal collector exit, DELETE confirmation missing; owned dead leases recovered afterward |

Lessons: title/frame/v2 readiness does not prove the first-hour UI has cleared; exercise the existing origin and chapter-close controls before t=0. Preserve the imported inherited GPU slot, missing sibling state as unknown, and RSS provenance separately from unsupported JS heap. Inspector evaluation does not supply a module dynamic-import callback automatically; an unhandled repair expression can bypass an async CLI finally. Preserve invalid trials and source hashes, then issue an honest NO-GO when the required capture is incomplete.

STATUS: NO-GO: capture controller exited during the origin-readiness repair; nine accepted runs and 44 drive samples are missing
