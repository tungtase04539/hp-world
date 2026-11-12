# NX312 — Capacity sampling shares work and protects its snapshot

Base/source revision: `4143ff6bf421781a48adf270fba642dfca507283`. Implementation branch: `mac/NX312`. Verification ran on native arm64 macOS with Node `v24.22.2`.

The capacity service now keeps one pending promise per registration. Every overlapping caller observes that batch's completed result or rejection. Both SQL queries must succeed before a replacement is published; a failed refresh leaves the last successful snapshot available, and `finally` releases the slot for retry.

Committed snapshots are **deeply frozen immutable values**, including receipt rows, outbox counters and warning arrays. `sample()` and `snapshot()` expose those frozen values; mutation throws in strict mode and cannot change later reads or alerts. `snapshot()` remains null until the first successful sample. The alert timestamp advances after a warning is emitted successfully.

## A0 — Inputs and source contracts

- Verified the adjacent SHA-256 before extraction: `edaf0ac7aeaf30cd4e7b94a7248ebd4009bd60524fb6234f424c5694c2f563dc`.
- Inspected every archive member before creating the staging directory; rejected absolute, traversal, backslash, link and special members. Only regular files/directories were copied under `$OUT/NX312-in`, under a 60-second alarm. No evidence archive was extracted. `staging.json` records the members and deadline; `stage_input.py` preserves the successful stdin script.
- The first extraction attempt exited 1 because the host Python lacks `extractall(filter=...)`; this happened before extraction. The validated manual-copy retry exited 0.
- Read `CLAUDE.md`, relevant testing guidance in `KNOWLEDGE.md`, then `references.json` and `facts.md` before changing production. Input manifest: 5/5 hashes match. REQUIRES: 4/4 on the pinned base and current files.
- The attachment's historical context has the same capacity source bytes as the pinned base: `a7933cda0486422893d86ab5b15e43ee5215635af4e1635886dd49604ca893c2`. The witness was not invalidated. Every base comparison used the pinned revision above.
- Dependencies are empty and the package declares `mergeEvidence: []`. Trusted admission remains upstream; this checkout/input contains no `noibo/final_gate.log`, and this job generated no `DEPS_OK` or other admission marks. No owner, Gate B, voice or coast gate was requested.

| Input file | SHA-256 |
| --- | --- |
| `deadline.mjs` | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| `facts.md` | `b68bdb72ed1c908c96e254a5e5da4c62f474bd4457fbe3f576c54ceef20d9ddf` |
| `package.json` | `69109b4aea69d8b49e6f2226d2944f7427ef32df1f6caa6055bc99245ae36cda` |
| `references.json` | `a43e0202f207d21d1c7ceb65b28c45c67a03ef9160f08d328f5d9e7a56bdfa71` |
| `verify.mjs` | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

Final production SHA-256: `723efde9b3bff6569be2b3d18c73e2bf5bd4d7ac8f55bb66521acc3e2dc81bfa`. New test SHA-256: `82d17ebaf2f9b2e3d9595a32977e99d8190c34217a527b35df651de5755a361b`. Detailed unchanged-file hashes are in `scope-audit.json` and `source-audit.json`.

Production and test edits finished at T+6.7 minutes. `feature-freeze.json` records both unchanged hashes at T+74.1, before the T+75 feature cutoff. Later source replacement/restoration was solely the bounded base replay; final bytes match the frozen candidate.

## A1 — First red, then green

The first written test blocked the first receipts SQL query, started a second sample, and required both callers to remain pending. Production still exactly matched the supplied source hash. The run exited **1**, with **0 pass / 1 fail / 0 skip / 0 TODO**. Its only failure was the behavioral assertion: observed pending states `[false, true]` instead of `[false, false]`. A separate bounded observation of the original module recorded the second caller's premature value as `null` (`base-observation.json`).

The exact first witness remains a byte-identical prefix of the final test file (`first-witness.js`, `first-witness.sha256`, `scope-audit.json`). With the implementation, the same witness passed. The completed test file exits **0**, with **9 pass / 0 fail / 0 skip / 0 TODO**, including a real PGlite smoke with current migrations. Evidence: `base-red.tap`, `base-red.exit`, `witness-green.tap`, `final.tap`, `final.exit`.

## A2 — TASK controls

| Requirement | Result and evidence |
| --- | --- |
| Coalesced success; no premature null or stale success | PASS: receipts and outbox barriers; all waiters receive the fresh completed batch. |
| Coalesced failure and retry | PASS: three waiters receive the same receipts-query error; retry starts a new complete batch. |
| Successful sample followed by partial failure | PASS: a later outbox failure rejects both waiters, preserves the old snapshot during/after failure, emits no partial warning, then retries both queries. |
| Separate registrations and background preference | PASS: one service completes while another is blocked; each has independent work/alerts; foreground methods fail if called when background DB is available. |
| No overlapping batch | PASS: controlled DB enforces receipts/outbox ordering and maximum one active batch, with exact query counts. |
| Snapshot mutation protection | PASS: sample and snapshot values are frozen at every nested object/array; attempted receipt, outbox, warning and root mutations throw and leave later reads/alerts intact. |
| Hourly alert suppression and emitted-warning semantics | PASS: concurrent warnings emit once; suppression holds until the exact hour; idle/failed batches do not consume the hour; an emitter failure is retryable. |
| Idle, thresholds and counters | PASS: empty receipts; nonzero pending counts without retries; bytes below/at/above `256*1024**2`; numeric-string counters; retry warnings above zero. Real migrated SQL verifies attempts 4 versus 5. |
| Existing behavior and cadence | PASS: `capacitySnapshot` is byte-identical; JSON keys, receipt selection, quota thresholds and outbox SQL are unchanged. The existing `60000` ms `durable_capacity` registration and background DB preference remain. |
| Real database smoke and resource ownership | PASS: current migrations, expected durable receipt relations, exact outbox counts and warnings, durable counts unchanged after sampling; DB closes in `finally`. New tests open no children, streams or servers; all held barriers release in `finally`. |

This is functional sampling verification with local data and in-memory PGlite. It makes no capacity, benchmark, GPU, provider or production claim. No receipt deletion or TTL mechanism was added.

## A3 — Read-only regressions and references

`verify.mjs regressions` exited **0**: `fix_server_capacity.test.js` **2/2**, unchanged; `script_hygiene.test.mjs` **87/87**, unchanged. Both have zero failures, skips and TODOs. Syntax-only consumers: **0**, as enumerated by the package. Evidence: `regressions.log`, `regressions.exit`.

Every hit for the supplied reference patterns was classified individually:

| Hit | Classification | Validation |
| --- | --- | --- |
| `server/test/fix_server_capacity.test.js:5` | Read-only regression | A3 unchanged regression |
| `server/test/fix_server_capacity.test.js:9` | Read-only regression | A3 unchanged regression |
| `server/test/fix_server_capacity.test.js:17` | Read-only regression | A3 unchanged regression |
| `server/test/nx312_capacity_sample.test.js:4` | Owned new regression | A1/A2 final.tap |
| `server/test/nx312_capacity_sample.test.js:269` | Owned new regression | A1/A2 final.tap |
| `server/test/nx312_capacity_sample.test.js:276` | Owned new regression | A1/A2 final.tap |

Re-grep of the new private symbols `freezeSnapshot` and `pendingSample` across `tests/`, `server/test/` and `tools/` found **0 hits**. Incidental references/fixture edits: **none**. New fixtures are inline, self-made, and contain no host paths or historical Git commands. Existing source-parser anchors and assertions remain unchanged. Evidence: `references-final.json`, `audit_references.mjs`.

## A4 — Selected tests and base/env comparisons

Selection JSON has **full=false**, selecting **200/1528** files and including the new regression. The first required 1800-second run exited **124** before completion. Its log is retained as `selected.log`; the Linux `/proc` cleanup failure initially left its own fixture running, and the remaining selected files exceeded that command deadline.

The same complete selection was retried with the same selector flags under a 3000-second bound and the global job deadline. No selected test was removed and no full suite was run. Temporary output was scoped to this job's output directory. The initial retry watcher waited for error details buffered by the reporter; it was stopped and the fixture was released manually after the visible failure. The replay monitor was corrected to recognize that visible failure event. Every signal followed immediate PID ancestry and cwd verification; proofs are in `owned-fixture-cleanup.json` and `retry-owned-cleanup.json`. The stopped auxiliary watcher's nonzero exit is recorded separately from the selected test exit.

Completed run, literal output (`selected-retry.log`, exit 1):

```text
TEST_SELECT pass=1665 fail=11 files=200 ms=2625641 skip=6
```

Every failed file was replayed with all tracked code at the pinned base, then the candidate source was restored byte-for-byte. The following failures reproduce on base with the same assertions and are **base/env**:

| Exact file | Base result and matching failure |
| --- | --- |
| `server/test/i1e_internal.test.js` | exit 1; 6 pass / 1 fail / 0 skip. Same missing /proc/self/task/.../children error at the unchanged assertion. Matching failures: `I1e rejected options and startup timeout leave no generated fixture or child`. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | exit 1; 0 pass / 3 fail / 0 skip. Same minimized-replay verified=false assertions and child-rss-ceiling resource-baseline failure. Matching failures: `NX140 observes a swallowed synchronous handler throw`; `NX140 observes an asynchronous handler rejection`; `NX140 seeded valid sequences preserve policies, canary and cleaned memory`. |
| `tests/pages/build_pages.test.mjs` | exit 1; 32 pass / 2 fail / 0 skip. Same source-context resolution failures and dry-run auth-stub assertion. Matching failures: `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`. |
| `tests/v2/g16a_ingestion.test.mjs` | exit 1; 2 pass / 1 fail / 0 skip. Same committed content/v2/so16/art.json byte mismatch. Matching failures: `G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps`. |
| `tests/v2/i1e_activation.test.mjs` | exit 1; 10 pass / 1 fail / 0 skip. Same missing /proc directory in the lifecycle census. Matching failures: `I1e smoke timeout cleans a real detached grandchild before returning`. |
| `tests/v2/nx46_so_release_metadata.test.mjs` | exit 1; 6 pass / 1 fail / 0 skip. Same committed content/v2/so16/art.json output mismatch. Matching failures: `NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs`. |

NX112's two failures were its explicit clean-source provenance guard: before committing, `git diff --name-only HEAD -- server/src js/shared content` returned the capacity source path. They pass on base and are **not classified base/env**. The completed source/test were committed, then the exact unchanged NX112 file was replayed successfully. The final report was added by amending that own-branch commit; source bytes stayed identical.

| Resolved exact file | Evidence |
| --- | --- |
| `server/test/nx112_u18_cohort.test.js` | Clean-source provenance guard before commit; committing the completed source supplies its required tracked-source provenance. Post-commit exact-file replay: exit 0, 6 pass / 0 fail / 0 skip. Cases: `NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight`; `NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows`. |

Evidence for the resolved guard: `postcommit-nx112.tap`, `postcommit-nx112.json`, `code-commit.log`. All original assertions are unchanged. The initial selected failures remain in the raw log; no required failure remains unresolved.

Evidence: `base-env.log`, `base-env-summary.json` and individual TAP files under `base-env/`. The runner's own completion exit is separate from each test's recorded nonzero base exit. Any inherited extra base failure is recorded in those TAP files. Candidate restoration is checked against the final production SHA-256.

Inherited selected skips:

- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) # ENV: supply G5G_BASE dispatch checkout for source parity
- J2F [pg]: a ban committed while the final account lock waits must be observed # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- D3 ACL script restricts only a disposable synthetic file to its current owner # SKIP
- ops scripts parse in Windows PowerShell 5.1 # SKIP
- [pg] boot with DB_URL: migrations, /healthz, PING/PONG # TEST_DB_URL not set (run npm run test:pg)

The new test file has no skips or TODOs.

## A5 — Scope, contracts and final audit

REQUIRES **4/4** and Provides **2/2** pass on current source. Named behavior is covered by the barrier/retry tests and migrated smoke, including actual `finally` recovery. `capacitySnapshot` and `app.provide('capacity',service)` remain available. The current `scanBrandText` and `validateAllowlist` exports were used with the validated current allowlist: **zero new brand findings versus the pinned base** in every changed file.

The changed/untracked allowlist contains exactly `server/src/api/capacity.js`, `server/test/nx312_capacity_sample.test.js`, and `docs/NX312_REPORT.md`. Route surface is **0 → 0** in capacity; export, service, start listener and timer registrations match the base. The route census test, its routes/adapters/gaps fixtures, census script, shared codec test and I1 inventory helper remain byte-identical. No route, metric/alert kind, receipt/table, timer or setting was added.

Syntax checks and `git diff --check` pass. `git diff --stat` is retained in `final-audit.log` and `diff-stat.log`. Detailed current contracts, read-only hashes, surface and brand checks are in `contracts-current.json`, `scope-audit.json` and `final-audit.log`. Only WRITE_SET files are committed on the assigned branch, with the required Vietnamese subject and co-author trailer. Final item-by-item review: `$OUT/self_review.md`.

## Commands and exits

All commands ran at the worktree root in native bash after sourcing `$OUT/env.sh`; `dl` uses the verified input deadline helper and the remaining global budget.

| Command | Exit / result | Evidence |
| --- | --- | --- |
| `dl 60 node "$INPUT/verify.mjs" inputs` | 0; 5 hashes | `inputs.log` |
| `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` | 0; 4 contracts | `requires-initial.log`, `requires-final.log` |
| `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx312_capacity_sample.test.js` | First red 1; final 0, 9/9 | `base-red.tap`, `final.tap` |
| `dl 1800 node "$INPUT/verify.mjs" regressions` | 0; 89/89, syntax 0 | `regressions.log` |
| `dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --json --no-cache` | 0; full=false | `selection.json` |
| `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --run --no-cache` | 124; retained incomplete attempt | `selected.log` |
| `dl 3000 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --run --no-cache` | 1; complete, base/env failures above | `selected-retry.log` |
| `NX312_REPLAY_SHELL_PID=$$ dl 1800 node "$OUT/replay_base.mjs"` | 0 completion; per-file exits above | `base-env.log`, `base-env-summary.json` |
| From `server/`: `dl 900 node --test --test-concurrency=1 --test-reporter=tap --test-timeout=600000 test/nx112_u18_cohort.test.js` | 0 after source commit; unchanged test | `postcommit-nx112.tap`, `postcommit-nx112.json` |
| `dl 30 node --check server/src/api/capacity.js` and corresponding new-test check | 0 / 0 | `syntax.log` |
| `dl 120 node "$OUT/audit_scope.mjs"` | 0 | `scope-audit.json` |
| `dl 60 node "$OUT/audit_references.mjs"` | 0 | `references-final.json` |
| `dl 180 node "$INPUT/verify.mjs" final "$BASE"` | 0; 3 files, 2 Provides, 0 new brand hits | `final-audit.log` |
| `dl 60 git diff --check "$BASE"` | 0; entire deliverable diff | `diff-check.log` |

## NX312 (2026-11-12)

Share the pending operation, not the previous value. Publish only after every required query succeeds, freeze the entire committed object graph, and release the pending slot in `finally` so failures remain retryable. Keep the last successful snapshot separate from in-flight work, and advance warning suppression only when a warning is emitted.

STATUS: GO
