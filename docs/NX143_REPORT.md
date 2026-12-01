# NX143 — Street-help relationship facts

Pinned base: `502f158f020774a73eef34b23d7f4463919e9687`. Branch: `mac/NXVd`.
Host: native macOS arm64, Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXVd`.

The discovered `npc-facts/1` source consumes help committed for this account and awards the recorded canonical lead +8 through the existing NPC relationship reducer. The only production change is `server/src/game/v2/npc_facts/street_events.js`. Loader, API, quest, producer, registry and migration code remain unchanged.

Attachment SHA-256: `7dc87a67a2cb57d6e06faf8cf23da5856b59511b460c9cd403b9f82b6f07f2ae`. The supplied sidecar check passes (`archive-check.log`). TAR inspection rejected links, special files, absolute paths and traversal before extracting 15 regular-file/directory members outside the repository in 0.002 seconds. All 12 supplied SHA256SUMS entries pass (`manifest.log`). No evidence archive was unpacked.

Read CLAUDE.md, relevant KNOWLEDGE.md and the verified NYE H/I handoff, source facts and relationship cases. Initial HEAD equaled the pinned base; all comparisons use that SHA. Loader merge `5c8a6a010fbb23303f19b54172d42fa51818f2c4`, producer merge `bcbff9ba51ecbe4ea221865b0907eeddcc3ad4fc` and the census follow-up at the pinned base are admitted ancestors. Five dependency file hashes equal the base, and the final NYEc report records GO (`producer-evidence.json`). All 14 source/SQL REQUIRES pass. The supplied audit delegates merge-log gates to dispatch; no live queue log or SPECCHK marker was read or fabricated. No hold or control-plane file was changed.

The consumer selects complete succeeded help IDs for the authenticated account. Its SQL excludes both the completion key and the exact NXVa MD5 request UUID before ascending help-ID order and LIMIT 128. There is no cursor and no filtering of the first archive page after retrieval. Resolve uses real `readStreetHelpSuccess`, accepts only a recorded lead present in canonical NPC content and returns exactly kind, npcId and completionId. It uses retained attribution without consulting current event mappings. Unknown/ineligible records return null for one terminal refusal; storage faults throw and remain retryable. No source write, acknowledgement, timer or bus-based award is added.

The new `server/test/nx143_event_relationship.test.js` was added before implementation. Real normal FEATURES discovery, authenticated start/submit, retained mechanic actions and committed success all work on the base, but GET `/v1/npc` fails the new assertion with `0 !== 8` (`regression-red.log`). The exact final A1 was repeated with only the plugin withheld from pinned production and fails at the same assertion (`regression-red-final.log`, `regression-base-state.json`); restoration is byte-identical.

Focused result: **9 pass, 0 fail, 0 skip** (`focused-final.log`). The event gain/replay/foreign factual row is inlined from shared relationship-cases.v1, preserving separate NX146 NYEb/NYEd gates. No successful-help row or direct point grant is fabricated. Main HTTP evidence:

```text
NX143_HTTP producer=start/submit committed=1 canonical-lead=1 npc-gain=8 replay=0 foreign=0 gain-events=1
NX143_STARVATION real-help=201 refusals=200 pages=128,73,0 restart=1 eventual-gain=8 gain-events=1
```

Coverage includes real production discovery, +8 once, simultaneous drains, new request replay, durable reopen, pending/incomplete work, a real open producer transaction followed by rollback, all four storage-fault phases, foreign ownership, unknown lead, historical attribution, spoofed client inputs, valid occurrence/end bus messages without help and flag off. The starvation fixture produces all 201 successes through real routes before corrupting 200 historical lead IDs to unknown IDs. Refusals persist fixed request IDs with null completion keys; the valid help is reached after restart in the second bounded pass. A separate non-fixed successful request proves completion-key exclusion. Positive gain events have transaction depth zero. An initial expanded-test failure omitted the canonical street seed fixture; the corrected fixture and final full pass are preserved separately from that failure (`focused-initial.log`, `starvation-initial.log`). Production source was unchanged by the fixture correction.

The selector chose **276/1410 files, full=false** (`selection.json`, `selection-audit.log`). Production and test bytes were frozen before selected validation. The required combined native invocation reached its 1800-second bound during the server group and has no completed aggregate footer (`test-select-native.log`, `native-run-result.json`). Its four completed groups are preserved. A fresh serial batch used the unmodified packet primer runTests and the exact 207 selected server files; it completed in 1345321 ms (`selected-server.log`, `selected-server-files.json`). The packet and required host primer hashes are identical: `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

| Completed group | Files | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| root/net | 11 | 45 | 0 | 1 |
| v2 | 43 | 395 | 4 | 1 |
| pages | 2 | 50 | 2 | 0 |
| other | 13 | 195 | 0 | 0 |
| server | 207 | 1638 | 4 | 4 |
| Total completed coverage | 276 | 2323 | 10 | 6 |

`selection-coverage.json` verifies the exact selected-file union and frozen source hashes. `selected-complete.log` assembles only completed group logs. All nine NX143 and all 22 NYEc checks pass in both server attempts. Completed server-batch literal footer:

```text
TEST_SELECT pass=1638 fail=4 files=207 ms=1345321 skip=4
```

All **ten completed failures are base/env**, with identical normalized assertion/error bodies on the actual pinned production tree. The eight failed files were rerun with identical test bytes and resource limits, and only the new plugin withheld. The baseline returns `TEST_SELECT pass=73 fail=12 files=8 ms=362130`. `failure-comparison.json` matches all ten completed failures with zero differences after normalizing only PID and temporary paths. Its two additional base failures reproduce the synchronous-throw and seeded-memory NX140 cases seen in the timed-out attempt; those two cases pass in the completed candidate batch. No failure from either attempt is hidden. The original attempt has testcase failure names for these two cases; its aggregate assertion appendix is unavailable because it timed out.

| Failed file | Completed failures | Attribution |
|---|---:|---|
| tests/v2/i1e_activation.test.mjs | 1 | base/env: same missing Linux `/proc` process census |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: same Linux supervisor requirement on darwin |
| tests/v2/nx154_front_catalog.test.mjs | 1 | base/env: same pre-existing saved-state core-front assertion, 0 versus 120 |
| tests/pages/build_pages.test.mjs | 2 | base/env: same public-plan and CLI assertions |
| server/test/i1a_economy.test.js | 1 | base/env: same unavailable absolute `/work` fixture path |
| server/test/i1e_internal.test.js | 1 | base/env: same `/proc/self/task/PID/children` access |
| server/test/nx140_gateway_seq_fuzz.test.js | 1 | base/env: identical async fault-minimization assertion; base also reproduces both intermittent first-attempt cases |
| server/test/nx91_lifecycle.test.js | 1 | base/env: same stale provider-list expectation |

`failed-base-state.json` records pinned test hashes and byte-identical plugin restoration; both frozen source hashes still match. Both sides retain the native lifecycle failure; only verified synthetic launcher/timer processes tied to this job were terminated after recording the failure (`selected-native-cleanup.json`, `base-native-cleanup.json`). No result, resource limit or timeout was changed. Under the binding Mac rule these pre-existing failures do not make this deliverable NO-GO.

Exact command forms, with `INPUT=/Users/macstudio/hp-world-work/jobs-out/NXVd/inputs/NX143-in`, `E=/Users/macstudio/hp-world-work/jobs-out/NXVd` and the immutable pinned BASE above:

```sh
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" manifest
node "$INPUT/run-deadline.mjs" 900 node --test --test-concurrency=1 --test-name-pattern='NX143 A1' server/test/nx143_event_relationship.test.js
node "$INPUT/run-deadline.mjs" 900 node --test --test-concurrency=1 server/test/nx143_*.test.js
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" selection "$E/selection.json"
TMPDIR="$E/tmp" node "$INPUT/run-deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
TMPDIR="$E/tmp" node "$INPUT/run-deadline.mjs" 1800 node "$E/selected-server-driver.mjs"
node "$E/run-failed-base.mjs"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" contracts "$BASE"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" scope "$BASE"
```

The baseline wrapper applies an 1800-second child deadline and a 1810000-ms outer exec timeout, restores the plugin in finally and records pinned test hashes. The owned TMPDIR stays inside results. Long work uses the supplied deadline helper; the full suite never runs.

Frozen SHA-256 values (`tested-source-sha256.json`): production `7e90333bca29e8d4c6ee7e95d4e3fe465a3fe1086524e611247aeb2338e12271`; regression `a858c3fead999034250c7e12eaf1bd754858302590d568c13c0672cdc3d4321d`. Source contracts and final changed-file scope/brands pass (`contracts-final.log`, `scope-final.log`). The per-item A1-A3/Provides review, evidence hashes and final commit state are in `self_review.md`, `evidence-sha256.json` and `final-state.json`. This report is copied identically to results as `NXVd_REPORT.md`.

The write set is exactly the one production plugin, the owned test and this report. No migration, producer/event/NPC data, look, loader/API/quest, integration registry, shared rule/economy, asset/generated file, world/render/UI/boot, KNOWLEDGE or control-plane change. Render diagnostics N/A. No browser/GPU work, installs/downloads, credentials/auth-home reads, sudo, child agents, push, deploy or release.

STATUS: GO
