# NX199 — Chủ một góc phố

Captured source SHA and pinned comparison base:
`be5f896f9ee5cf00964420a546dec443cf0b267e`. Branch: `mac/NX199`.
Started 2026-11-12 18:26:48 UTC. Evidence directory (`OUT`):
`/Users/macstudio/hp-world-work/jobs-out/NX199`.

The evaluator, lazy title, public corner projection and bilingual roadmap are
implemented. The default home-zone resolvers return `null`, so production cannot
grant this title or expose a named corner until the owner supplies a placement
rule. No placement rule, migration, sign renderer or reset policy was invented.

Two required integration changes are outside the original WRITE_SET:
`server/test/nx172_goals.test.js` hard-codes exactly one goal, and
`server/test/fixtures/nx102/routes.json` has no classification for the new public
route. Both remain unchanged pending the explicit scope question. A concrete
patch is at `OUT/integration-proposal.patch`. Its stronger two-goal assertions
pass in memory (8/8), and its public route row produces zero census coverage
errors and zero new gaps without modifying the reviewed gap baseline. These
proposal checks do not count as applying the required integration changes.
The selected checks identify 16 named integration failures across NX172 and
the census consumers. All of those files pass on the pinned base. They remain
unresolved because the scope extension has not been approved.

## Rules and data

`evaluateGocPho` extends NX172's shared goals module and returns the same
`{met, criteria:[{id,have,need,met}]}` progress shape plus `lotId`, the best bought
front candidate. Candidates are evaluated independently, ranked by completed
criteria, zone reputation, level, then lot ID for deterministic ties. Facts from
different fronts are never combined. Existing `goal_nguoi_hai_phong` remains the
first goal; `goc_pho` is appended to both existing adapters' goals arrays.

| Criterion | Source and rule | Negative boundary |
| --- | --- | --- |
| `townhouse` | G7 `v2_home_owned` / solo `v2home:solo:state`; `houseId=townhouse`, hold `buy`, `legacy_free` or `free` | Rent and apartments do not count |
| `boughtFront` | Shop4 current holder, `kind=front`, `hold=buy` | Rent, stall, unheld or another account's lot do not count |
| `shopLevel` | Shop4 account-owned upgrade level projected onto each held front; at least 3 | Level 2 fails |
| `zoneRep` | `REP_THRESHOLDS.cornerZone`; NX169 `createPlayerRep({db}).read(q,accountId)` and NX198 `createSoloPlayerRep({store}).read()` | 1999 fails; another zone and lot-local reputation cannot replace account zone reputation |
| `homeZone` | Explicit resolver result compared with the candidate's zone | Different zones fail; null reports `blocked:home_zone_undefined` |

Free home ownership follows G7's existing non-rent-to-buy mapping in
`js/shared/home.js:53` (`homeCostHolding`), `js/v2/solo/home.js:46` and
`server/src/game/homes.js:93` (the home views). This task accepts only the three
known owned holds, not arbitrary strings.
Shop4's level is account-owned (`223_shop4.sql` / `shop4.state.accounts.solo`),
so no per-lot upgrade field was invented. A single case normalizer compares
lower-case lot zones with verbatim NX169/NX198 ledger keys, including upper-case
fixtures. It never aliases `cho_sat` to `k3`.

Both adapters use NX172's title helpers. The existing entitlement primary key
and `ON CONFLICT DO NOTHING` arbitrate concurrent server reads; the solo store
transaction and helper provide the same idempotence and rollback. Held titles
are never revoked here and there is no monthly reset.

`GET /v1/goals/corner/:lotId` is public and uses the existing `platformIp` bucket
with `{ip:true}` before database work. Unknown lots return 404. Its exact success
projection is `{lotId,zone,owner:null|{displayName}}`, with no account identifier,
wallet or other fields. A named owner requires the current bought holder, held
`title_goc_pho` and current evaluator success for this exact lot. Public reads
do not award titles. The ownership read follows Shop4's account-first/global
ownership lock order. `analyzeChat` filters the display name; blocked, masked,
flagged or absent names yield `displayName:null`, preserving the eligible owner
without exposing an unsafe name. No corner table is created.

The existing Lộ trình card renders both goals, all nine criteria and generic
held titles. New copy follows NX172's literal vi/en pairs inside `rep.js`.
Unresolved progress reads “Chưa xác định khu của nhà phố”. No emoji or SVG text
is added. Existing one-goal responses retain their previous roadmap rendering.

## CHU DU AN QUYET: nha pho thuoc khu nao?

No option is recommended or implemented. Existing home rows and the house
catalogue have no zone, and a home is a private unit behind a building door.

| Option | Code and data changes needed after an owner decision |
| --- | --- |
| Choose a zone at townhouse purchase from the player's eligible front zones | Define eligibility and treatment of old homes; persist the chosen zone in server home ownership and solo home state; validate the purchase command; add a choice in the home UI; make both resolvers read that value |
| Use the zone of the bought front | Decide whether the association is fixed at purchase or follows later front ownership; implement that rule in both resolvers; persist an association if fixed and define release/transfer/legacy behavior |
| Use the building door behind which the home sits | Add authoritative building-door/zone metadata and a home-to-door assignment; persist/validate the assignment online and in solo; make both resolvers read the door's zone |

Separate owner decision: should a corner board remain after the original
criteria lapse or the front changes holder? This task follows its explicit read
contract: the title remains held, while the public owner projection requires
the current criteria on this lot. Keeping a board after a lapse would need a
specified durable lot/title binding, transfer/reclaim behavior and public-read
policy. No persistence policy is selected here.

## Contract gate and scope

All 16 file REQUIRES expressions pass on the pinned base
(`OUT/requires-base.json`). The supplied task delegates required merge and
FU_NONBLOCKING log admission to trusted depsd; no final_gate.log or attachment
was supplied in this worktree. No log markers are synthesized or represented as
locally observed. The old NX169/NX172 reports stay unchanged, and NX198's report
ends in GO.

The four Provides are exercised by the new behavior tests:
`js/shared/v2/goals.js :: goc_pho`, `:: home_zone_undefined`,
`server/src/game/v2/features/goals.js :: /corner/`, and
`server/src/game/v2/goals.js :: title_goc_pho`.

## Acceptance evidence

Every test command uses a finite timeout. A1's tests were written before any
production edits. The first server fixture attempt used an invalid appearance
value; it was corrected before production edits and the valid red run replaced
it. That first attempt remains in `OUT/base-red-server-fixture-first.*` and is
not claimed as the failing-first proof.

| Check | Command / evidence | Observed result |
| --- | --- | --- |
| A1 client base red | `timeout 300 node --test tests/v2/nx199_goc_pho.test.mjs`; `base-red-client.tap/.exit` | Exit 1; 0 pass / 20 fail / 0 skip, missing evaluator/goals/UI behavior |
| A1 server base red | From server: `timeout 900 node --test --test-concurrency=1 test/nx199_goc_pho.test.js`; `base-red-server.tap/.exit` | Exit 1; 0 pass / 11 fail / 0 skip, missing corner route/goal/resolver |
| A1 final client | Same command; `final-client.tap/.exit` | Exit 0; 20 pass / 0 fail / 0 skip |
| A1 final server | Same command; `final-server.tap/.exit` | Exit 0; 11 pass / 0 fail / 0 skip |
| Final test bytes rechecked on pristine base | `timeout 1200 python3 "$OUT/compare_base.py" --files-json "$OUT/base-recheck-files.json" --tag base-recheck --base-only --a1`; `base-recheck-results.json`, `base-recheck-restored.json` and per-file logs/exits | Supervisor exit 0; exact A1 child commands exit 1, client 0/20 and server 0/11; all candidate bytes restored |
| Client with register | `timeout 300 node --import ./tests/net/register.mjs --test tests/v2/nx199_goc_pho.test.mjs`; `final-client-registered.tap/.exit` | Exit 0; 20 pass / 0 fail / 0 skip |
| A2 server dependencies | From server: `timeout 900 node --test --test-concurrency=1 test/nx172_goals.test.js test/nx169_player_rep.test.js`; `base-existing-server.*`, `final-existing-server.*` | Base 17/0; candidate 15 pass / 2 fail including the failed NX172 parent; one underlying new assertion expects one goal |
| A2/A4 client dependencies and direct phone test importers | `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx172_goals.test.mjs tests/v2/nx169_player_rep.test.mjs tests/v2/g17aFU_transport.test.mjs tests/v2/g17a_client.test.mjs tests/v2/i1d_online.test.mjs tests/v2/nx56_standings_badges.test.mjs`; `base-existing-client.*`, `final-existing-client.*` | Both 64 pass / 0 fail / 0 skip |
| Required route integration | From server: `timeout 180 node --test --test-concurrency=1 --test-name-pattern='production discovery in both flag modes' test/nx102_route_census.test.js`; `census-current.*` | Exit 1, `unclassified_route` for the public corner route |
| Concrete NX172 proposal | From server: `timeout 300 node --import "$OUT/proposal-register.mjs" --test --test-concurrency=1 test/nx172_goals.test.js`; `nx172-proposal.*` | Exit 0, 8 pass; proposed stronger assertions loaded in memory only |
| Concrete census proposal | `timeout 300 node "$OUT/probe-census-proposal.mjs"`; `census-proposal.*`, `census-proposal-result.json` | Exit 0; 310 routes, 249 controls, 1494 probes, zero coverage errors and zero new gaps; inventory override in memory only |
| Changed-file brands | `timeout 60 node tools/ci_brand_grep.mjs --root "$OUT/brand-root" --json`; `brands.json/.exit`, `brands-all-changed.json/.exit` | Exit 0; zero hits across the seven changed code/test files |

The new server cases verify both a real 200-request IP burst followed by 429 and
the exact limiter/key/options; two simultaneous authenticated reads produce
exactly one quantity-1 title; public reads never grant it; the default resolver
remains blocking even with a pre-existing title; and every required negative
boundary hides the corner owner. Client cases verify all five pure criteria,
best-candidate isolation, actual NX198 storage, transaction rollback, once-only
solo title writes and bilingual mounted DOM progress.

The localization CLI has existing global debt outside the changed modules
(`OUT/i18n-current.json`). A source-only comparison against the pinned versions
finds zero added findings in all three changed client modules:
`OUT/i18n-changed-owners.json/.exit` (exit 0). No localization baseline or
read-only dependency was changed to silence the inventory test.

The complete `git grep -l "phone/rep" -- tests server/test` inventory is retained
in `OUT/phone-importers.txt`. Its extra `.mjs` viewport fixture is a standalone
browser script, not a test file. The bounded direct invocation
`timeout 120 node tests/v2/fixtures/nx56/viewport.mjs --out "$OUT/viewport-candidate"`
exits 1 before opening any browser because its hard-coded system dependency
`/usr/local/lib/node_modules/playwright-core/index.mjs` is absent; evidence is
`viewport-candidate.log/.exit` and its summary. The pristine-base invocation
fails at the same missing module before opening a browser
(`base-failures-base-tests__v2__fixtures__nx56__viewport.mjs.*`). The optional
full-world `tools/diag.mjs` was not run; no visual or GPU claim is made.

### A3 selector

`timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base be5f896f9ee5cf00964420a546dec443cf0b267e --json --no-cache`
exits 0 (`OUT/selector.json`, `selector-json.exit`), initially selecting 513/1575
files with `full=false`. The final eight-file scope selects the identical 513
files (`OUT/selector-final.json`, `selector-final-set-comparison.json`).

The required `timeout 1800 ... --run --no-cache` invocation uses `TMPDIR` and
`NX153_TEST_TMP` under OUT. It exits **124** during the server group
(`OUT/selector-run.log/.exit`); it has no final TEST_SELECT summary and none is
invented. Its four completed groups are retained:

| Completed original group | Pass | Fail | Skip |
| --- | ---: | ---: | ---: |
| root+net (register), 80 files | 654 | 4 | 6 |
| v2, 162 files | 2538 | 22 | 2 |
| Pages+mapdata, 8 files | 90 | 6 | 1 |
| other, 33 files | 604 | 2 | 8 |

A bounded `timeout 2400 node "$OUT/continue_selector.mjs"` runs the same 231
selected server files using the selector's unchanged `runTests`/group policy and
`--test-timeout=300000`. It also exits **124**, at `test/v2_g0b_hooks.test.js`,
after the preceding 223 files have completed. `OUT/continuation-plan.json` and
`selector-continuation.log/.exit` retain that run. No summary is invented for
either timed-out command.
The selector intentionally runs the mapdata file in both registered and plain
groups: those four groups cover 282 unique files, plus 231 server files = 513.

The final bounded completion is
`timeout 900 node "$OUT/finish_selector.mjs"` (exit 1). It runs only the eight
unfinished selected files plus the eleven failed server files for complete
diagnostics: 19 files, every one already in the original selection. Its literal
result (`OUT/selector-finish.log/.exit`, `TEST_SELECT.txt`) is:

```text
TEST_SELECT pass=119 fail=25 files=19 ms=320425
```

This line describes the 19-file completion/diagnostic run, not a single fresh
513-file run. `OUT/selected-coverage.json` verifies that the completed groups,
223 completed server files and final eight-file tail cover **all 513 selected
files**. No full suite was run. The first completion helper rejected an
incorrect expected list count before starting tests; its unchanged 19-file list
was retained and the count check corrected (`selector-finish-plan-first.*`).

The original Linux-dependent I1e cleanup test failed at `/proc` and left two
synthetic interval processes holding its test worker open. After the failed
assertion and final aggregate case had completed, only those exact fixture PIDs
were stopped, child before parent. Before each signal, live parent ancestry to
the original selector shell and cwd inside this worktree were verified.
`OUT/selector-fixture-cleanup.json` records both chains and signals. The original
timeout later left no live recorded process (`selector-after-bound.json`). No
foreign process, GPU lease or port was touched; no failure was removed.

### Pinned-base classification

`timeout 1800 python3 "$OUT/compare_base.py" --files-json "$OUT/base-failure-files.json" --tag base-failures --base-only`
exits 0. It runs the exact 25 failing files and the standalone viewport fixture,
with finite command/test bounds, while the eight candidate paths are saved
outside the repository. `base-failures-base-status.txt` is empty: the worktree
is pristine at the pinned SHA before tests start. Its `finally` restores every
candidate byte; `base-failures-restored.json` verifies all hashes. Per-file
`.tap`, `.json` and `.exit` evidence is retained under the `base-failures-base-`
prefix. This is an exact failing-file comparison, not a full baseline suite.

`OUT/failure-classification.json` accounts for 56 named failure cases (raw
counts additionally include three failed parents): 35 base/env, 16 required
integration, three not reproduced on final candidate/base reruns, and two
precommit source guards resolved by committed-source validation.

| Cases / files | Base observation and classification |
| --- | --- |
| I1a durable reopen; I1e startup cleanup | Same `/work` and `/proc` ENOENT cases: base/env |
| NX140 synchronous/asynchronous handler observations and seeded resource baseline | Same three cases and assertion values, including `child-rss-ceiling`: base/env |
| NX86, NX07, NX75, NX76 fixture ownership/lifetime | Same named Linux fixture failures: base/env |
| G16a and NX46 generated-output assertions | Same generated-output mismatches: base/env |
| Pages build plan, split-parts plan, release fixture | Same named source-context/fixture failures: base/env; only stubs and dry-run release checks execute |
| NX131 language inventory | Same global ratchet failure; the three changed client owners have zero added findings: base/env |
| G17b `390 px night` and `1280 px day` | Both reproduced on pristine base, same flag-off assertion and zero-sized SVG `<use>` bounds: base/env |
| Two native origin tests and one copy-safety case | Initial failures retained; both base and restored-candidate exact-file reruns pass without skips; not claimed as identical base failures |
| NX112 two source-hash checks | Base passes; precommit candidate rejects dirty production paths (87 output bytes versus 0). Committed-source rerun is recorded below |
| NX102 (7), NX170 (2), NX196 (1), NX197 (1), NX203 (1), NX226 (3) | Fifteen named census failures caused by the unclassified new public route; base passes. The one proposed public inventory row is required |
| NX172 concurrent goals read | One named failure expects exactly one goal; base passes. The proposed stronger two-goal assertion is required |

The first pristine-base G17b run passed. Three further bounded exact-file base
comparisons (`base-dom-2.*` through `base-dom-4.*`) reproduce day/night geometry
failures; round 2 includes both originally failing night/day cases. Every round
saves/restores and hash-verifies the eight paths. Candidate reruns are retained
in `rerun-dom.*`; no DOM assertion, stylesheet or snapshot was altered.

The native rerun passes 2/2 and copy-safety rerun 9/9 on the restored candidate
(`rerun-native.*`, `rerun-copy.*`), matching their passing base reruns. These are
existing test outcomes, not a visual/performance claim for this feature.
The base I1e fixture's two synthetic interval descendants were reaped only after
its failed assertion and final case, with the same live ancestor/cwd proof
(`base-fixture-cleanup.json`).

### Committed-source validation and final scope

NX112 passes on committed candidate source
`a7d67b7b372b182dbf544df3fabf94b39db082a4`: **6 pass / 0 fail / 0 skip**, exit 0.
From `server`, the bounded command is
`TMPDIR="$OUT/tmp" NX112_EVIDENCE_DIR="$OUT/nx112-committed-evidence" timeout 300 node --test --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter="$OUT/failure_reporter.mjs" --test-reporter-destination="$OUT/nx112-committed.json" test/nx112_u18_cohort.test.js`.
`OUT/nx112-committed.tap/.json/.exit` and `committed-test-source.json` retain
the result and clean-source proof. Its source-digest guard is not classified as
base/env and was not weakened. The final report amendment changes only this
document; all seven tested code/test file hashes remain identical. The final
local commit is recorded in `OUT/commit.json`.

The final audits use `timeout 30 python3 "$OUT/final_audit.py"`,
`git diff --check be5f896f9ee5cf00964420a546dec443cf0b267e` and
`git diff --stat be5f896f9ee5cf00964420a546dec443cf0b267e`.
`OUT/final-audit.json` verifies all 16 file contracts, four Provides, unchanged
read-only dependency hashes, frozen validated code/test hashes, the eight-path
write set, identical report copies, owner desk, lesson and plain-text checks.
`OUT/diff-stat.txt` and `diff-check.*` retain the final staged scope/whitespace
evidence. Changed-code brand scans have zero hits and no stale entries.
The mandatory `OUT/self_review.md` maps every TASK and A1–A4 item to the exact
commands/evidence and PASS/FAIL after the local commit.

No package, migration, title helper, story reader, shop producer, graphics,
localization file or KNOWLEDGE.md was edited. No download, install, child agent,
push, deploy, release, credential inspection or foreign-process signal occurred.
All feature work stopped before T+145; remaining work is validation/reporting.

## NX199 (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE.md: account titles carry no lot
binding. A public corner projection must re-evaluate the requested current
bought front, not infer a board from any held account title. Keep default
home-zone resolvers null until placement data has an owner-approved meaning;
expose the blocked criterion instead of inventing a zone. Read account zone
reputation through the existing online/solo ledger readers, normalize case once
and never reinterpret a named market zone. Extending a goals array also requires
updating exact-cardinality integration assertions and classifying its new public
route in the existing census; prepare these changes for explicit scope review
when those integration files are outside WRITE_SET.

STATUS: NO-GO: 16 required integration failures need two files outside WRITE_SET; scope approval not received
