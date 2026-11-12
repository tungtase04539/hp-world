# NX202 — Tri kỷ: danh hiệu theo NPC và huy hiệu liên hệ

Code commit: `c20101379a5da1997bdc8546e73270d5294a498c` on `mac/NX202`.
Pinned base/initial HEAD: `35ca758dcab417e8af3a80221f213e3ce65fa12c`.
Native `darwin arm64`, Node `v24.22.2`; evidence directory:
`/Users/macstudio/hp-world-work/jobs-out/NX202` (`OUT` below).

The feature is implemented and all **22 new tests pass**. Delivery is NO-GO
because the new read route causes **nine new census failures** until two
read-only metadata files receive their required rows. The prepared two-row
patch is in `OUT/route-census-proposal.patch`. A scope-extension question was
submitted with that exact patch and its passing probe evidence; approval has
not arrived. Neither repository fixture was edited.

The shared module exports `TRI_KY_VERSION='tri-ky/1'`, canonical title-ID rules,
strict shared-level eligibility, vi/en plain-string title templates and sorted,
unique awards. It accepts `npc.<slug>` only, rejects malformed IDs with a rule
error, ignores malformed/ineligible relationship rows, and never mutates inputs.
The boundary comes from existing `relLevel`/`REL_LEVELS`; production logic has
no copied literal 260.

NX172 names used: server `grantTitle(q, accountId, titleId)` and
`listTitles(q, accountId)` from `server/src/game/v2/titles.js`; solo
`createSoloTitles({store})` with `.grant()`/`.list()` from
`js/v2/solo/titles.js`. Those files and their stores are unchanged. No second
title store, economy-title table or migration was added.

`GET /v1/npc/tri-ky` follows the existing reputation account/active-actor,
age and playtime checks and the existing `platformRead` account bucket.
Registration performs no DB work and disabled registration is inert. Each
admitted read uses one account transaction: lock the active account, read
relationship rows, list held titles and grant missing ones through NX172.
The entitlement primary key also arbitrates concurrent grants. The response is
`{titles:[{npcId,titleId}]}`, sorted and unique. Reads never update relationship
points, flags, counters, timestamps or receipts. Held titles are never revoked.
The stop hook rejects subsequent reads; no timer or subscription was added.

Solo reads use the existing NPC adapter's `store` and `accountId`, reading
`state.npcs` from `npc80:<accountId>`. One outer store transaction contains the title
helper's nested transactions and commits all grants in one durable write.
Non-persistent stores return no awards and perform no set or transaction.
Current-session guards, rollback, replay and storage reopen are tested.

The contact detail displays a small vi/en text badge at Tri kỷ, using an existing
CSS class. Opening the detail, reopening it, or reaching Tri kỷ while it is open
triggers a non-blocking lazy read through `phoneRequest` or the borrowed solo
adapter. Unchanged notifications do not repeat it. Hẹn gặp, navigation, profile
IDs, relationship meters and the existing layout remain available, including
when the title request fails. No new solo feature was registered; `rep.js`,
boot/integration, NPC authorities, relationship gains and schedules are unchanged.

All commands used preinstalled dependencies. Long commands were bounded by
`OUT/run_command.py` or the restoring base supervisor; command, cwd, deadline,
exit and elapsed time are recorded in their JSON receipts. Node on this host
emits spec output by default; `.tap` artifacts preserve that exact output.

```sh
cd server
node --test --test-concurrency=1 --test-timeout=600000 test/nx202_tri_ky.test.js
cd ..
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx202_tri_ky.test.mjs
```

| Check | Exit and result | Evidence in OUT |
| --- | --- | --- |
| A1 contracts | 0; all 8 source REQUIRES matched using git grep at the pinned base | `contracts.txt`, `source.json` |
| A2 tests FIRST | Both exit 1 on unchanged production: server 2 failing top-level tests; client 12 fail / 1 existing-layout guard pass; no skip/cancel | `base-red-server.tap`, `base-red-client.tap`, command JSON/exit files; empty `pre-red-production.diff` |
| Final tests repeated on pristine base | Both exit 1 with the same missing modules/absent badge and lazy read; final test sources unchanged | `base-red-final-server.tap`, `base-red-final-client.tap`, `base-comparison-commands.json` |
| A3 final candidate after restoration | Both exit 0: server 9/9; client 13/13; zero skips/cancellations | `final-server.tap`, `final-client.tap`, command JSON/exit files |
| Related client compatibility | 0; 104/104 across NX45, NX116, NX175, NX172 and NX202 | `contacts-compatibility.tap`, command JSON/exit file |
| A4 JSON selection | 0; full=false, 345/1440 files, exactly 8 changed paths; final selection identical | `selection.json`, `selection.exit`, `selection-final-equality.json` |
| A4 selected run | 1; 3139 pass, 107 fail, 16 skip; all 22 NX202 tests pass | `selector.tap`, `selector.command.json`, `TEST_SELECT.txt` |
| Pinned-base failed-file comparison | Test process 1; restoring supervisor 0; 116 pass / 95 fail across only the 20 failed files | `base-selected-failures.tap`, `base-comparison.command.json` |
| Native origin replay | 0; both previously resource-blocked cases pass on restored candidate and base | `native-candidate-replay.tap`, command JSON/exit file; base log |
| Catalog scratch replay | 0; the previously transient catalog case passes on restored candidate and base | `catalog-candidate-replay.tap`, command JSON/exit file; base log |
| Localization | Global CI exit 1 identically on base/candidate for unchanged landmark copy; zero added findings in changed owners | `i18n-final.tap`, `base-i18n.tap`, `i18n-base-equality.json`, `i18n-pinned-comparison.json` |
| A5 scope/Provides/brands | 0; 8 allowed paths, all 6 Provides regexes, zero changed-file brand hits, clean whitespace | `final-audit.json`, `brands.json`, `diff-check.exit`, `diff-stat.txt` |

The four REQUIRES_LOG checks rely on trusted depsd admission stated in dispatch.
No `final_gate.log` was supplied within the permitted inputs. No independent log
match is claimed and no merge marker was synthesized.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35ca758dcab417e8af3a80221f213e3ce65fa12c --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35ca758dcab417e8af3a80221f213e3ce65fa12c --run --no-cache --test-timeout 600000
```

Literal selected-run line:

```text
TEST_SELECT pass=3139 fail=107 files=345 ms=2748526 skip=16
```

`OUT/base_compare.py` temporarily substitutes only the eight authorized files,
asserts an entirely clean working tree at the pinned base, runs only selected
failed files, repeats the new regressions, then restores every candidate byte.
`base-working-tree.txt` is empty; `candidate-restored.json` verifies all eight
hashes. All 7 implementation/test hashes still match the selected run
(`validated-source.json`, `source-during-selector.json`, `code-commit.json`).

`failure-classification.json` accounts for every selected failure: **95 base/env,
9 new/required, 3 transient/closed**. The 95 base/env cases have the same failing
test, source assertion and diagnostic on this Mac's pinned base. Comparison
normalizes only fixture paths/PIDs, elapsed times and NX83's hash of timed child
TAP, retaining its complete issues and passing child inventory. Raw paired logs
are preserved. The existing gateway resource failure is `child-rss-ceiling` on
both versions. Existing NPC/tour/gift/claim failures return the same 503. The
95 cases are not a reason for this deliverable's NO-GO.

| Base/env group | Cases | Existing cause/signature |
| --- | ---: | --- |
| NX86, I1e activation, NX07, NX75, server I1a/I1e | 13 | Linux supervisor, `/proc`, or `/work` fixture assumptions |
| E10 and NX131 i18n | 2 | Existing source-input contract and unchanged landmark localization finding |
| Build/glb-parts/NX83 fixtures | 6 | Existing source-context/refusal and fixture-lifetime assertions |
| NX140 gateway | 3 | Existing error-observation and resource-baseline failures |
| Tour/NX90/NX143/NX144/NX145 | 71 | Existing request/relationship fixture failures, identical 503 diagnostics |

The Linux I1e fixture left two detached interval processes after its assertion
failed. Only those exact fixture commands, verified as descendants with unchanged
PID birth times, were terminated. Original failures remain intact. Both candidate
and base cleanup receipts are saved (`selector-fixture-cleanup.json`,
`base-fixture-cleanup.json`). No unrelated process or GPU lease was recovered.

The three closed transients are two native origin GPU-lease timeouts and one
parallel catalog-scratch assertion. They passed on base and in candidate replays
with unchanged source. No world/render change was made: diag/GPU evidence for
NX202 is not applicable, and no rendering/performance claim follows from these
legacy fixture replays. Selected release fixtures use local stubs/dry-run.
Build-from-HEAD checks ran at pinned HEAD before the local commits; they do not
certify a release of the new files.

The nine required failures are 7 in `server/test/nx102_route_census.test.js`
and two in `server/test/nx170_actor_gate.test.js`. All pass on the pinned base.
Their candidate cause is the unclassified `GET /v1/npc/tri-ky` route, which also
prevents the dependent on-mode actor probes. Required metadata paths:

- `server/test/fixtures/nx102/routes.json`
- `server/test/fixtures/nx102/adapters.json`

Both are outside WRITE_SET and remain byte-identical to base
(`census-fixtures-unchanged.json`). The two-row proposal adds authenticated route
classification and an account probe using `platformRead`; it adds no allowance
and changes no assertion. The real census with those exact rows supplied through
its in-memory hooks passes all six Tri kỷ probes, both flag modes, zero coverage
errors and zero new gaps. Command/exit: `node /Users/macstudio/hp-world-work/jobs-out/NX202/probe-census-proposal.mjs`, 0;
evidence: `census-proposal-probe.tap`, `census-proposal-probe.json` and
`route-census-proposal.patch`. This does not replace applying and testing the
metadata after an explicit scope extension. That remains the required gap.

Only WRITE_SET files are committed, with Vietnamese messages and the requested
co-author trailer. `commit.json` records the code and report commits;
`self_review.md` maps TASK 1–5 and A1–A5 to commands and evidence and preserves
the required A4 FAIL. Report copies are byte-identical in `docs` and OUT.
Feature edits stopped before 03:58:07 UTC (under T+10, before T+115). No push,
real deploy/release, install/download, host credential inspection, sudo or child
agent was performed. Read-only knowledge, content, migrations, assets, generated
world files and all existing tests are unchanged.

## NX202 (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE.md: derive Tri kỷ eligibility from
shared `relLevel`, and derive one stable title ID from each canonical NPC slug.
Use NX172's entitlement/title helpers; serialize server grants under the account
lock and compose solo grants under one outer store transaction. Check solo
persistence before entering the award transaction. Keep contact reconciliation
independent of navigation and meeting controls. A newly discovered authenticated
route also needs its reviewed census classification and probe row. Prepare and
validate the minimal metadata proposal before requesting a WRITE_SET extension;
passing helper tests cannot close an unresolved census regression.

STATUS: NO-GO: nine new census failures require two metadata rows outside WRITE_SET; scope approval pending
