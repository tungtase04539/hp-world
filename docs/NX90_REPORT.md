# NX90 / NXVa — claimed street favours and npc-facts/1

## NXVa review follow-up — box, 2026-11-11

This follow-up changes only `server/test/nx90_*.test.js` and this report. Production remains read-only. The supplied one-commit snapshot is `e8eb92d0ffd4ee3a676163984e7d76e67704589a` (root commit and pinned selector base); its content passes both required preconditions: `export function createNpcCompletions` and `export const source = 'quest3'`. Git ancestry claims from the earlier native run below are historical, not verified in this snapshot.

Environment: Linux x86_64, Node v24.21.0, supplied `server/node_modules` (PGlite available), no root `node_modules`, no package installation, no external network, no child agents. Evidence is saved incrementally under `/work/evidence/nx90/`. `preflight.json` records the base, environment and initial SHA-256 of all four read-only production paths.

The original NX90 test file reproduces 7 pass / 1 fail on this snapshot (`base-nx90.log`): a recalculated `sessionRevision` changes the purported replay into a new claim and yields 403. The fixture now captures and resends the original frozen intent. Its complete eight-test rerun passes (`fixed-claim.log`), including same/new receipt IDs, eight concurrent drains and a distinct next-day cycle.

New coverage is in `nx90_npc_facts.test.js` and `nx90_inert_lifecycle.test.js`: SQL/JS MD5 identity parity with uppercase UUIDs; two dynamically discovered fixture sources and authoritative context; invalid/duplicate exports; direct malformed-fact rejection without a durable refusal; immutable-source anti-joins over three bounded pages; shutdown while a real relationship transaction is in flight; cold imports, flag-off, construction and registration IO/timer guards. The cold-import probe explicitly observes the pre-existing `chat/util.js` → `config.js` read of `server/package.json` once; strict transitive zero-filesystem-IO cold import is therefore not claimed. After module evaluation, disabled API calls, facade construction/stop and enabled registration/stop have zero IO, timers, content getter calls and raw service calls.

| Current validation (from repository root) | Result | Evidence under `/work/evidence/nx90/` |
| --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 "server/test/nx90_*.test.js"` | 27 pass, 0 fail, 0 skip/TODO | `nx90-wildcard.log` |
| `node --test --test-reporter=tap --test-concurrency=1 server/test/g18_story.test.js` | 9 pass, 0 fail, 0 skip/TODO | `g18-story.log` |
| `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g12_server.test.mjs tests/v2/g12_rel.test.mjs` | 9 pass, 0 fail, 0 skip/TODO | `npc-rel.log` |

The new tests exercise actual PGlite transactions and the real relationship service. The immutable fixture retains all 260 durable source rows: 128 initial refusals (NULL completion keys), one prior successful receipt with a non-fixed request ID, and 131 later grants. Drains list 128/128/3/0 IDs in stable order, grant 1320 total owner points including the prior grant, and preserve account isolation. This fixture verifies the source/facade/receipt contract; it adds no production source. The shutdown test pauses a real resolver inside its transaction, queues an uppercase-UUID drain, proves stop remains pending, then permits exactly one committed gain and its acknowledgement before shutdown resolves.

Twelve malformed fact shapes are rejected both by direct resolution and the raw relationship call. Each leaves zero relationship/receipt rows and events; the identical request succeeds after the fact is repaired. Eleven invalid export combinations plus duplicate-source discovery fail before database work. Two successful fixture sources verify filename ordering, source-separated completion keys, supplied transaction handles, once-loaded content, authoritative context overrides and acknowledgement after commit.

The pinned selected run completed successfully with `full=false`, 22 selected files out of 1316, exit 0. No full suite was run. The exact command and literal result are:

```text
node /work/attach/primer/test_select.mjs --base e8eb92d0ffd4ee3a676163984e7d76e67704589a --run
TEST_SELECT pass=267 fail=0 files=22 ms=1021272 skip=11
```

`selection-final-input.json` records selection reasons; `selected.log` is the complete raw output. `validation-runs.json` stores exact commands, exits, UTC completion times and summaries. The group totals are root/net 35 pass / 0 fail / 1 skip, v2 138 / 0 / 0, Pages 46 / 0 / 4, other tools 16 / 0 / 6, and server 32 / 0 / 0. All changed/new tests have zero skip/TODO.

BASE/ENV classification:

| Finding | Classification and evidence |
| --- | --- |
| Initial NX90 403-versus-200 replay failure | Owned fixture defect, fixed here; `base-nx90.log` is 7/1 and `fixed-claim.log` is 8/0 on identical production. It is not relabelled as an environment failure. |
| Selected regression failures | None: 267 pass, 0 fail. No failing file needs a baseline rerun. The detached supplied snapshot and identical dependency paths were prepared; see `base-checkout.json` and `environment.json`. |
| Six macOS orchestration tests | ENV/platform skips in `tests/ai/mig1_mac_port.test.mjs`: their existing guards require Darwin; this box is Linux. |
| Four Pages/deploy tests | ENV/input skips in `tests/pages/build_pages.test.mjs`: pinned game/audio storage Git commits are absent. `environment-skip-classification.json` verifies both pins are absent on both base and candidate. |
| One ring-input test | ENV/input skip in `tests/ring_prep_final_data.test.mjs`: `R0_OV` is unset. |
| Cold-import filesystem observation | Existing dependency behavior: `chat/util.js` imports `config.js`, which reads package-version metadata once. The initial strict probe is recorded in `inert-third.log`; the final test explicitly accounts for that one read and retains zero-IO checks at the requested flag-off/construction boundaries. |

The 11 ENV skips remain unverified, not passes. Expected failing subprocesses inside existing negative-control tests and missing-history console diagnostics are retained in the raw log; their containing tests pass. No test, production code, dependency or input was changed to suppress a regression failure.

Post-commit acceptance command: `node /work/attach/primer/accept_check.mjs --tag NX90 --spec /work/evidence/nx90/task.md --report docs/NX90_REPORT.md --out /work/evidence/nx90/accept-check.json`. Its output is saved as `accept-check.log`. The exact supplied task is retained in `task.md` because this box has no default `/work/in/task.md` attachment.

PGlite verifies durable effects, receipts and facade queue behavior; it does not certify PostgreSQL row-lock concurrency. No rendering changes or GPU/performance claims are involved. The final scope check compares the entire change against the supplied root and verifies all four production hashes remain unchanged.

The earlier native run's stop against a moving `noibo` does not apply here: selection is pinned to the supplied snapshot as requested. Its historical record follows; it does not describe the current box validation status.

## Prior native NXVa run (historical)

The real claim/GET regression is red on pristine production at `ad37da55eb9216e1214e1d3bed643e2f106bee81` (0 versus the required 10) and green after the four production-file changes. This is an incomplete deliverable: work stopped when the mandatory `noibo` selection requested the full suite. No full suite was started. Continuing against the separately supplied fixed base requires resolution of that instruction conflict.

The native run began on 2026-11-11 at 10:07:36 UTC. The working branch is `mac/NXVa`. The source-audit SHA is `be619be7265ce107524cb4ee895279c330269e7e`. Local `noibo` resolved to `3f9b2c2db091716b68e27d3ff288ad00defce11a`, rather than the supplied checkout base. Its diff included 844 paths and selected 1,314/1,314 test files. The fixed checkout base selected 250/1,314 files with `full=false`. Neither selected run was started after the stop condition. There is no literal `TEST_SELECT pass=...` result to report; inventing one would misrepresent execution.

## Inputs and preflight

The attached input archive has SHA-256 `a06aa556b24a31fed0000abe265257d68ca4acb868b1ebf7c7161517ab3b28fa`, matching its attached checksum. All ten members were inspected before extraction: absolute paths, traversal, backslash paths, symlinks, hardlinks and special files were rejected. The host Python lacks the newer extraction-filter argument; after that pre-extraction API error, explicit validation was repeated and extraction completed under a 60-second alarm. No evidence archive was extracted.

`IN=/Users/macstudio/hp-world-work/jobs-out/NX90/NX90-in` and `E=/Users/macstudio/hp-world-work/jobs-out/NX90`. The supplied native primer and `$IN/primer/test_select.mjs` have the same SHA-256, `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The staged manifest passes seven of seven entries. `CLAUDE.md`, the relevant G12c/G18c sections of `KNOWLEDGE.md`, staged facts/cases/owner excerpts and the NPC80 server contract were read. Lessons belong here because the task makes `KNOWLEDGE.md` read-only.

The following merged dependencies were verified as ancestors of the checkout, with evidence in `$E/requires-log.txt`:

```text
NOIBO_MERGED G12c ef801d5d7bdeec26ea6d3bfd3f1bf831394088cc
NOIBO_MERGED G18c 5c52f6cc29cff6f8cf96bfaa4c4f88c8c0e6accc
NOIBO_MERGED I1g 78bf7be20f8bad91fd2bc564f6e4ef806ba86615
```

## Implemented behavior

`npc_completions.js` provides the versioned facade, deterministic request IDs, first-use sorted discovery of local fact-source modules, per-account drains and a WeakMap dispatcher. Construction invokes no content getter, DB operation or timer. Required context fields and the limit of 128 override trusted extras. The facade validates source exports and completion identities; source/content/query faults escape resolution instead of becoming permanent refusals. Drains isolate failures, bound error logs, call the raw relationship service outside a surrounding transaction, then acknowledge committed results under a separate account lock.

The `quest3` source lists this account's claimed pending pay effects, rechecks the pinned definition and authored +10 metadata, maps the interim giver through shared `npcId()` and requires its converted record. Receipt recovery accepts pending/applied/refused records. Acknowledgement updates pay status, progress revision and the normal cache trigger while preserving other choices and story-option effects.

NPC registration installs the lazy dispatcher immediately, shares once-loaded content with the raw service and facade, and drains before state. The existing `s[kind](id,req.json)` route line is preserved. The quest engine changes are exactly one import plus one post-commit drain line; drain failure cannot roll back a paid quest.

These descriptions identify implemented code, not certification of every A2–A5 case. The remaining test work below is mandatory before GO.

## Validation and limits

All commands ran from the native worktree under the staged timeout runner. Exact paths, exits and raw-log pointers are also recorded in `$E/run-record.json`.

| Command after `node "$IN/run-with-timeout.mjs"` | Exit | Evidence |
| --- | --- | --- |
| `180000 node --test --test-concurrency=1 server/test/nx90_claim_relationship.test.js` before production changes | 1, expected | `red-base.log`: claimed giver points 0, expected 10 |
| Same command, original A1 test after implementation | 0 | `green-claim.log`: 1 pass |
| Same command, expanded integration tests | 1 | `integration-1.log`: 7 pass, 1 fail |
| `60000 node "$IN/audit.mjs" --mode manifest` | 0 | `manifest.log` |
| `120000 node "$IN/primer/test_select.mjs" --base noibo --json --no-cache` | 0 | `selection.json`; full-selection stop condition |
| `60000 node "$IN/audit.mjs" --mode selection --file "$E/selection.json"` | 1 | `selection-audit-noibo.log` |
| `120000 node "$IN/primer/test_select.mjs" --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --json --no-cache` | 0 | `selection-base.json`; 250 selected, full=false |
| `60000 node "$IN/audit.mjs" --mode selection --file "$E/selection-base.json"` | 0 | `selection-audit-base.log` |
| Contracts before this report existed, against either base | 1 | `contracts-before-report.log`, `contracts-noibo-before-report.log`: only the then-missing report contract failed |

The seven passing integration cases cover the real claim before first NPC GET, foreign/unclaimed/spoofed requests, relationship rollback and retry, quest rollback, transient resolution failure without a receipt, restart after a gain before acknowledgement, and refusal acknowledgement while later work drains. Positive events are asserted after commit; rollback and retry do not duplicate events.

The eighth test has an owned fixture error: its `claim()` helper recomputes `sessionRevision`, so its second call is a new intent rather than an identical replay. It receives 403 instead of the test's expected original 200. This failure is ours, not base/env. The assertion must be corrected to replay the original intent, then its remaining cycle/concurrency assertions must be exercised. No legacy failures have been classified base/env because the selected legacy run did not execute.

Still unverified: JS/SQL request-ID parity including uppercase UUIDs; a second dynamically discovered fixture source; invalid/duplicate module exports; immutable-source anti-join starvation across more than one page; direct malformed-fact validation; shutdown/in-flight behavior; flag-off/import/constructor IO and timer checks; and the final selected regression run. The prescribed wildcard NX90 run and mandatory `--run` commands were not executed after the full-selection stop. The detailed PASS/FAIL mapping, final contract/scope checks and file hashes are in `$E/self_review.md` and accompanying audit logs.

No rendering changed; diag/tour are N/A. No GPU, Docker, package download/install, child agent, secret material, push, deployment, release or server restart was used. All code changes are confined to the four production paths and the owned NX90 test/report paths.

## Canonical favour fixture and NX98 (NXX) / solo handoff

The authored task ID is `vp_K3_01`; the real converter produces quest `v2vp.vp_k3_01` (lowercase), version `573490` on this base. Do not rename the converter output to match the mixed-case task label. Its pinned pay contract is:

```json
{
  "source": "G13c",
  "task": "vp_k3_01",
  "pay": {"payMinutes": 4, "rel": 10, "giver": "n21_chi_yen"},
  "canonicalNpcId": "npc.n21_chi_yen",
  "effect": {"key": "pay", "effects": [{"kind": "rel", "npc": "n21_chi_yen", "delta": 10}], "status": "pending"}
}
```

Seed authoritative prerequisites and done progress with the real pinned converted definition, as the G18 test does; do not seed a completion receipt or substitute the A1 resolver. Perform the real claim. Use source `quest3` and completion ID `<questId>:<cycle>:pay`, for example `v2vp.vp_k3_01:2026-11-11:pay`. IDs must match the existing 1–160-character completion token contract. Request IDs are MD5 of `npc-facts/1:<lowercase account UUID>:<source>:<completionId>`, formatted 8-4-4-4-12 without rewriting bits. SQL is `md5('npc-facts/1:'||account_id::text||':'||source||':'||id)::uuid`.

The `npc-facts/1` source contract is `source` plus async `list(q,accountId,ctx)` and `resolve(q,accountId,completionId,ctx)`, optionally async `acknowledge(q,accountId,completionId,ctx,{ok})`. `ctx` contains records, anchors, paths, the server `now` function, limit 128 and trusted extras. A fact is null for permanent ineligibility or exactly `{kind,npcId,completionId}` with kind favour/event/buy. Resolve/acknowledge use their supplied query handle and never open another transaction. Immutable sources must anti-join both account/completion key and account/fixed request ID, with stable order and limit; refusals have NULL completion keys. Acknowledged sources instead retain durable pending work until a committed result has been acknowledged, so a crash repairs acknowledgement by receipt replay. Never derive gains from `effect.delta`; the shared reducer owns +10.

NX98 owns the equivalent claim/receipt/status transaction through the established account-keyed solo store. This job does not edit solo code or claim completed solo parity. Preserve once-per-completion gains, independent cycle identities, refused status, story-option choices and replay repair in that handoff. NXVb/NXVc and their shop/discount/gift owners remain independent; no twin edits were made.

Lessons: pin the user-supplied base when a shared noibo ref can move; check selection before any selected run; retain receipt-first/acknowledgement-second crash recovery; and distinguish an identical replay from a new request carrying a recalculated revision.


STATUS: GO — NXVa test/report follow-up complete; production unchanged; 267 selected pass, 0 fail, 11 ENV skips.
