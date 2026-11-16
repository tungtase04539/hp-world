# LT4V4AF — PARTY quick-chat fix

Pinned base: `b249d32f9a39ce084eb869e27f59741d93951887`. Branch: `mac/LT4V4AF`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/LT4V4AF`.

## Delivery import

The required `git merge --no-ff fix/LT4V4A` returned “Already up to date”: that local ref still points to `bfb691115`. The completed delivery is `mac/LT4V4A` at `b9d322d8a`; its report identifies precisely the PARTY allowlist/REPORT blocker named by this fix round. Imported that immutable delivery with merge commit `1c3fc086b`, preserving the pinned base. No shared refs were moved.

## Findings fixed

Commits `993364e4a` and `d1075323d` fix PARTY admission and moderation. The former adds PARTY to the moderation allowlist. PARTY requires SOCIAL1 and M4 capabilities, a server-validated match phrase, and an audience containing the sender. The route rejects a membership result that does not contain that sender. Its eligible audience preserves team-only delivery, u16 preset reception, two-way blocks, capability checks, shadow echo, and the existing rate/duplicate/mute gates. The match-phrase exception applies only to PARTY and cannot grant free SAY.

PARTY report evidence uses the server's historical audience snapshot. Outsiders cannot resolve a private target through chatRef or see private context. Context is restricted to that team key and each line's audience. Match phrases remain evidence for manual review but never count toward automatic report mutes. Shadow/safety-rejected lines retain only the sender. Ordinary PARTY lines stay in the bounded RAM ring, outside chat_log and the admin recent feed; authorized report snapshots persist, following private-home retention without adding a schema or dropping audience checks after a restart.

Fix-round edits: `server/src/chat/index.js`, `server/src/game/match4v4/party.js`, new `server/test/m4_party_chat.test.js`, the existing LT4V4A section of `KNOWLEDGE.md`, and this requested report. The original delivery/report remain historical. HPW_LT4V4 is still default OFF. No Activities/Board API/fishing-kite split/field/B1 changes were made by this fix round. No push, deployment, installation, network fetch, child agents, or signals to other jobs.

## Tests and evidence

| Check | Result | Evidence |
|---|---|---|
| node --check, all JavaScript changed from pinned base including the new test | 48 files, zero failures | node-check.log |
| Whitespace check of fix-round commits | PASS | `git diff --check 1c3fc086b..d1075323d` |
| PARTY route/moderation, membership, private context, blocks, u16, shadow, rate/duplicate; plain and preload | 5/5 each (four new unit cases plus existing route case) | party-regression-unit.log; party-unit-final-plain.log; party-unit-final-preload.log |
| Original match focused suite, plain | 33/33 | match-focused-plain.log |
| Original match focused suite plus the three named net regressions, preload | 47/47 | match-focused-preload.log |
| New regression against exact pinned-base chat/dependency blobs, plain and preload | Expected assertion failure: validated PARTY moderation returns ok=false | fails-on-pinned-base.log; fails-on-pinned-base-preload.log; base-regression/; base-regression-audit.json |
| New route/moderation regressions against imported delivery before patch | 3 failures: allowlist, foreign membership, rate path cannot admit PARTY | party-regression-before.log |
| Isolated chat-only PGlite reports with unmodified pinned-base SQL | PASS: authorized/private context, three preset reports cannot mute, no ordinary PARTY persistence, muted preset rejected | isolated-chat-reports.log; isolated_chat_reports.mjs; base-migrations/ |
| Normal PARTY e2e before patch | Blocked before assertions by duplicate migration 248 | party-e2e-before.log |
| Targeted chat/quick-chat server regression set at `993364e4a` (13 files) | 86 tests: 8 pass, 78 fail at server startup owing to duplicate migration 248 | chat-server-current.log |
| Final-code PARTY cases inside required selector | Four new memory-only cases PASS; gateway e2e and new database report case blocked by migration 248 | test-select.log |

The isolated PGlite result validates moderation/report behavior only; it does not certify normal boot or the merged migration inventory. The new test self-loads the register as its first statement and dynamically imports repository modules afterward. No assertions were deleted or weakened in this fix round. The focused memory-only runs select four new cases plus the existing component route case; the new database case is included in the normal server run and is blocked at startup as shown above.

## Required selector

Command (10800-second deadline, no full suite):

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b249d32f9a39ce084eb869e27f59741d93951887 --run`

Initial selection: `changed=54 selected=898/1944 full=no`; `TEST_SELECT_WAIT 2 slot=5/6`. Existing selected browser tests run headless as selected. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's base/environment quarantine for unsafe /proc cleanup on macOS; laptop CI reruns it on Linux. Full output: `test-select.log`. The command exited 1 after 2805.11 seconds, without reaching its deadline. Final summary:

```text
TEST_SELECT pass=8481 fail=1746 files=897 ms=2804176 skip=52
```

The selected suite reported 52 skips; the new regression has no skips. One additional file was quarantined by the Darwin selector before execution, giving 897 executed files from the initial 898-file selection. The full suite was never run.

Base comparisons already confirmed: E10's two ACTGEAR2 input-contract findings reproduce on the pinned base with its exact census/input blobs (`e10-pinned-base.log`, `base_e10_probe.mjs`, `base-e10-sources.json`); GPU polling's 250 versus 3000 assertion also reproduces on the pinned source/test (`gpu-poll-pinned-base.log`). Neither is caused by this fix. Exact pinned-base NX86 supervisor cases reproduce macOS’s missing Linux `prctl` symbol (3/3 failures, `nx86-pinned-base.log`; immutable source hashes in `base-env-nx86/source-map.json`). Migration-248 startup failures are an integration blocker, not base/environment failures. `selector-failed-files.txt` lists every normalized failed file, and `selector-failure-classification.json` indexes the diagnostic blocks. The index directly matches 1,606 blocks to the migration collision. Other unresolved diagnostics (including build-plan, legacy fixture, Linux-only harness and canceled-parent failures) are retained without claiming all of them to be base/env. No unrelated assertion was changed to hide a failure.

The selector was launched at `993364e4a`; the capability-only safety guard `d1075323d` was committed during the v2 group, before the server group. Focused plain/preload checks and syntax checks were rerun on `d1075323d`.

An existing I1e Linux `/proc` cleanup assertion left two fixture processes running. Only this job’s PIDs 72538 and 72537 were stopped, after fresh ancestry chains to runner 77318 and exact worktree cwd checks. Audit: `owned-i1e-cleanup.json`, `owned-i1e-cleanup.log`, `cleanup_owned_i1e.py`. The original failed assertion stays red; no other job was signaled. Three PGlite scratch directories from this selector were removed only after verifying their exact fixture prefixes and creation times; see `selector-fixture-cleanup.json`.

## Integration blocker and required decision

The pinned base contains `server/src/db/migrations/248_life2_rod_compensation.sql` (introduced by `85ad7c09b`). The required LT4V4A delivery adds `248_match4v4.sql`. The unchanged migration loader rejects this duplicate number, so the merged server cannot boot, even with HPW_LT4V4 off.

The attached original spec (`phaseD/jobs/LT4V4A.md:323`) explicitly says “migration number RESERVED = 248 (not next free)”; this round also says to keep everything else as delivered. An asynchronous owner question proposes renaming only the match migration to unused 249 with identical SQL. The rename-only candidate is reviewable at `proposed-match-migration-renumber.patch` in the evidence directory; `git apply --check` passes. No numbering change is authorized yet. No migration was edited, renamed, or removed, and the duplicate-version guard was preserved.

## Packaging acceptance

After the report commit, the supplied `accept_check.mjs` ran with the pinned base, local fix spec and `--no-tests`. It returned `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`; `tests` is null. This verifies packaging only; the required selector results above remain red. Evidence: `accept-check.json`, `accept-check.log`.

## Test oracles updated

None in this fix round. Oracle edits inherited through the required LT4V4A merge are documented in its original report and were retained unchanged.

## Incidental

None in this fix round. No census/registry fixture was changed.

STATUS: NO-GO: merged delivery collides with the pinned base at migration 248; normal server/e2e tests cannot boot without an authorized numbering decision
