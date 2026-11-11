# NX148 / NYEb — One current solo NPC account

Base SHA: `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5` (HEAD at entry). The stale local base ref was never used. Branch: `mac/NYEb`. Native arm64 macOS, Node v24.22.2; Node-only work.

Implementation commit: `fa1488cba2a394ad8037f6a57dac4aebb6e836aa`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NYEb`; `NYEb_REPORT.md` there is an identical copy of this report. The eight code/test file hashes are recorded in `tested-code-manifest.json`. Their last edit was 2026-11-11 18:05:16 UTC, under 16 minutes after entry and before the T+125 feature cutoff.

## Input and source gates

The uploaded archive SHA-256 is `d0e15946ecb61f957c3c6e28d3ae60ffa8be7d7a5200396f70386bd9d1cef50a`. Its companion checksum matches. The archive listing contains only regular files/directories beneath `NYEb-in/`, with no links or traversal; extraction was outside the repository under the evidence directory with a 60-second deadline. No nested evidence archive was extracted. All SHA256SUMS entries pass (`manifest.log`).

Read CLAUDE.md, KNOWLEDGE.md section 8e, facts.md, identity-excerpts.md, approach-facts.md and contract-H.md. The task's explicit write set overrides CLAUDE.md's general knowledge-file update rule. No knowledge file was changed.

The source REQUIRES/Provides audit passes (`contracts.log`). Local Git ancestry confirms merged NXVb `947ac8312d00078ffc6c7ccd9f93fcd8e7e50c7b`, NXXa `0f029cf30862c5603902593374413035d1bbe35b` and I1cF `6fe0892a8b3cdd9e6eb4231fc7f2152071f04c17` beneath the pinned base. `dependencies.log` explicitly identifies its NOIBO_MERGED lines as reconstructed ancestry checks, rather than original dispatcher logs.

## Change and ownership

`npc_identity.js` captures NPC80's exact offline nullish identity expression and exposes frozen `{accountId,current}`. Invalid IDs fail closed. An observed account or online-mode mismatch terminally invalidates the lease. Online construction returns null without storage access.

I1 captures that lease before its first await, checks it with flag/abort/disposal/outer ownership, and publishes `{store,accountId,current,state,subscribe,refresh}` through the existing frozen registry facade. Async startup and cached startup cannot publish a dead lease. Stale callbacks stop; observed lease loss skips the needs close write while releasing owned geometry and listeners. Normal valid disposal retains the existing needs close behavior.

Origin resolves the current adapter and its own account property on every drain; adapters without it retain the legacy solo default. Explicit facts, story context, store and adapter leases must agree and are checked again immediately before synchronous drain. Snapshot ownership, durable save ordering, microtask scheduling, re-entry and rollback remain intact.

The narrow helper extension exports frozen `['favour','buy','event']`, passes the original kind to the existing reducer, and accepts GAINED or DAILY_CAP. Capped success is persisted in both completion maps. Receipt replay still precedes record/time validation. The quest3 resolver/drain remains favour-only.

Only NX98's two buy/event refusal tuples become gift/talk: buy/event are now supported trusted facts with positive coverage, while gift/talk remain invalid. Every other existing assertion is preserved. The runtime NPC80/NK1 files, solo/npc.js, reducers, economy, clock, boot and ports are unchanged. The world vendor account expression remains byte-identical to the base, preserving NXVb's live account lookup and receipt semantics. No second store, account migration, key enumeration, network authority or wallet partition was added.

## Red and green evidence

Before production edits, `red-base.log` records two real assertion failures: cached A has 0 instead of +10, and buy returns COMPLETION_UNAVAILABLE. The final two regressions also fail the same assertions in the isolated pinned-base checkout (`red-final-base.log`). An auxiliary copy command initially used the wrong working directory; that setup error is retained separately and is not counted as regression evidence.

`green-nx148.log`: 34/34 new tests pass. `green-nx98.log`: 38/38 existing NX98 tests pass, including unchanged claim-relationship fixtures.

| Account/lifecycle case | Verified result |
| --- | --- |
| Fresh offline, absent/nullish player ID | Captured solo, +10 once under npc80:solo |
| Cached A, real durable street favour | +10 once under npc80:A; npc80:solo untouched |
| Same-account restart on same game/store | Replacement facade; original receipt, wallet and XP retained |
| A to B while claim microtask waits | A lease dies without storage writes; B replacement rejects A-bound facts and drains its own |
| Online/account/flag/abort/outer-owner loss during cached startup | Rejection before adapter/storage publication; replacement succeeds |
| Online/flag/abort/dispose/outer-owner loss after claim | Pending drain and stale NPC callbacks perform no storage IO |
| Previously subscribed NPC callback after account loss | No notification, refresh or account mutation; lease cannot revive |
| Legacy NPC adapter without own accountId | Existing solo behavior retained |
| Default origin registry, frozen facade copies | Exact shared store and current captured account borrowed |
| Explicit account, context or store lease conflict | No grant/write; consistent live leases can retry |
| Snapshot callback invalidates store/context/facts lease | Final synchronous drain check refuses the stale host |
| Four same-game-day buys | Gains 1,1,1,0; fourth persists an ok:true terminal zero receipt |
| Next-day capped replay, kind/NPC collision | Original receipt unchanged; no extra gain/write |
| Event / favour / rollback / A-B isolation | Event +8 once; NX98 favour receipt bytes match; outer rollback is atomic |
| Atomic helper against real trustedCompletion | Same results, reducer state and completion receipts for all supported kinds |

## Commands and selected validation

All long commands use the verified packet's run-deadline.mjs. Targeted commands:

```sh
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" manifest
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx148_*.test.mjs
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx98_npc_completions.test.mjs tests/v2/nx98_claim_relationship.test.mjs
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" selection "$E/selection.json"
node "$INPUT/run-deadline.mjs" 1800 env -u CHROME_PATH PW_PATH="file://$E/browser-disabled.mjs" HP_TEST_STRICT=0 NYEB_NODE_TEST_DEADLINE_MS=90000 TMPDIR="$E/tmp" NODE_OPTIONS="${NODE_OPTIONS:-} --import=file://$E/node-only-guard.mjs" node "$INPUT/primer/test_select.mjs" --base "$BASE" --run --no-cache --test-timeout 90000 --serial "$E/selected-serial.json"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" contracts "$BASE"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" scope "$BASE"
```

Here INPUT is `$E/inputs/NYEb-in`, E is the evidence directory above, and BASE is the immutable pinned SHA. The packet and host primer selectors have the same SHA-256, `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

The selection is partial (`full=false`, 440/1390 files); the full suite was never run. Browser environment variables are disabled and a results-only preload blocks browser modules/executables, honoring the Node-only job scope. The mandatory native selector was invoked with the pinned base; its default-concurrency run reached the 1800-second deadline in the server group and has no final footer (`selected-run.log`). The completed packet-selector run used results-only `selected-serial.json`, containing only `{"concurrency":{"server":2}}`; every other group kept its default. No repository CI setting or supplied selector was edited. Both selectors have identical bytes.

Literal completed output (`selected-packet-run.log`, `TEST_SELECT.txt`):

```text
TEST_SELECT pass=4432 fail=47 files=440 ms=1570404 skip=21
```

All 47 failures reproduce on the pinned base, with zero unmatched signatures (`packet-base-comparison.json`, `packet-base-comparison.log`, per-file/per-case listing in `base_failures.md`). Comparison normalizes only source-root paths, elapsed test durations, stack locations, generated fixture-directory suffixes and process IDs in `/proc` paths. Raw logs are retained. All 34 new tests also pass within this selected run. Per the Mac test rule, the 47 matching failures are **base/env**, with no task-owned failures.

| Base/env category | Failures | Evidence/examples |
| --- | ---: | --- |
| Browser-dependent cases excluded by this job | 10 | club form, G9 phone, NX76 fixture startup; no browser was launched |
| Linux-only filesystem/supervisor requirements | 18 | `/work`, `/proc`, prctl; NX86/NX87, NX07/NX75, I1a/I1e |
| Existing long files hit the validation process deadline | 3 | I1e proof, build-pages, NX83; same on base |
| Existing source/census/release-image checks | 4 | E10, i18n baseline, GLB release plan, image import allowlist |
| Native child-result compatibility | 1 | NX42 undefined stdout/trim result |
| Existing route/provider expectations | 9 | NX102 census, NX91 providers, NXWG route ordering |
| Native child-memory controls | 2 | NX140 constrained child processes |

The slow I1e planning file additionally passes all 3 assertions with a 240-second deadline (`green-i1e-proof-followup.log`). Each changed production file has 0 added i18n findings (`changed-i18n.json`). The manifest, source contracts, NXXb negative regex, exact NX98 tuple comparison, changed-file brand scan and write-set audit pass. Final scope is nine files: four production files, three new test files, the two-tuple NX98 edit and this report. `self_review.md` contains the A1–A5/Provides command and evidence map, final Git statistics and commit verification.

## Limitations

No render changes; diag is N/A. No browser/GPU acceptance, installation, download, push, deploy or release was performed. Account transitions without any observation are outside the lease's terminal invalidation promise. A disposed session's replacement uses a fresh registry facade under the unchanged G0 registration contract and can retain the same G20 store/wallet. Legacy durable quest rows with no account metadata retain their existing meaning; no data migration or account attribution rewrite was introduced.

STATUS: GO
