# NX90 / NXVa — claimed street favours and npc-facts/1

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

STATUS: NO-GO: full-selection stop against moved noibo; base decision, owned test fix and remaining mandatory validation pending.
