# NXWa / NX91

The opt-in online eating flow is implemented. The final dedicated regression
passes 31/31 with no failures, skips or TODOs. The unchanged legacy test passes
2/2, including its paid-counter refusal. Overall acceptance remains PARTIAL:
the admitted one-commit snapshot contains none of the four required merge-log
markers, and the selected test run exceeded its required 1800-second bound.
Supplemental selected validation is complete; existing failures and BASE
attribution are recorded below.

Admitted facts/source SHA: `be619be7265ce107524cb4ee895279c330269e7e`.
Actual root BASE, saved before edits:
`a20b85eef8441a22b0e58b73f14c352c67247905`.
Verified implementation commits: `d31d8b9`, `aa48d3c`; later report-only commits
do not change those tested implementation bytes. All external evidence is
under `/work/evidence/nxwa/`.

The primer was the first file read. The 9 input checksums and all 13 Requires
symbols passed before production edits. All 15 source-file hashes from the
admitted manifest matched the root snapshot, including both production files
and the entire I1b provider test. See `sha256-inputs.txt`,
`contracts-inputs.txt`, `contracts-requires.txt`, `source-hash-check.json` and
`BASE`. All 3 Provides expressions pass in `contracts-provides.txt`.

The root commit message is only `base`. These exact required traces are absent
from `git log --format=%B`, recorded in `base-history.txt` and
`requires-log.json`:

- `^NOIBO_MERGED G8c(?:c|F|B)*\s`
- `^NOIBO_MERGED G11FUFU(?:c|F|B)*\s`
- `^NOIBO_MERGED I1bB(?:c|F|B)*\s`
- `^NOIBO_MERGED NXKa(?:c|F|B)*\s`

The source-hash match does not replace this missing history gate. That
provenance path is left unresolved; no history was fabricated or rewritten.

The first new regression was written before either production edit and ran
against unchanged production. It reached `409 invalid_food_target` at the
five-key target in the real G4/G8/G11 flow, rather than failing on an import.
`regression-base.txt` preserves that failure. The unchanged four-key legacy
fixture passed 2/2 before work in `legacy-paid-base.txt`, verifying the existing
`food_shift_already_paid` refusal. Final logs are `regression.txt` and
`legacy-paid.txt`.

At submit, G8 selects only OPEN, unexpired eat orders owned by this seller and
bound to the exact lot, shift, task order and dish, with `seam=g8u1`. Creation
must precede the earliest visible cue strictly. Quote details bind the claim,
task/start/job and menu using stable hashes. The current learned menu and the
real G4 `serveCustomer` verifier remain authoritative. Ambiguous or reused
bindings create no real-order proof. Invalid or unserved logs roll back submit;
cancelled, expired and late orders remain NPC work.

Each proof keeps its own quality and event hash over that task order, and its
window runs from the earliest visible cue to its last event. Windows sort by
start, end and order ID; earlier windows own overlaps. NPC seconds are the
original duration minus the union length. `counterShift` still receives the
exact original task and event log, with NPC orders only for customer and
reputation inputs. The matched `counterShiftPay` formula and counters remain
unchanged. Zero NPC customers still receives time pay for uncovered seconds.

Strict numeric self-review found that `115.15 * 3 + 134.55` represented as a
Number exceeded 480 by one rounding unit. A new strict budget assertion
failed in `conservation-strict-before.txt`. The final apportionment removes
only a floating point overrun from a fractional allocation, preserving its
whole seconds and thus the existing G11 integer payment duration. The final
regression asserts the strict upper bound as well as window bounds and union
equality. No economic ratio or task duration was changed.

The private row is atomic with counter settlement:
`request_id=g8u:<shiftId>`, `intent={kind:g8u_seam,shiftId}` and the required
versioned result containing `realOrders` and `npcSeconds`. Its intent is never
`counter_submit`; the legacy query still sees exactly one submit receipt.
Client request IDs cannot contain its colon. Submit response keys are unchanged.
The reader only reads this proof plus authoritative ownership, task, service
order and buyer bindings. It neither pays nor treats zero wage as proof.

The opt-in branch runs before the unchanged four-key proof body. Quote checks
current eligibility without requiring a future submit receipt. Verify and
deliver require the immutable bound receipt, recheck current menu/claim and
verify the original G4 log again. They return this order allocation and quality.
The namespace lock 223001 follows the sorted account locks already taken by
G11. Delivery uses that same transaction and `i1:eat:<order UUID>` for
`needs.consumeTx`.

G11 alone owns `svc_buy`, service payment/logging and the shared shop till
credit. Its existing owner-bonus function applies 20% after the quality cap.
No second wallet credit is introduced for eat income. Completion replay reads
the stored service receipt. Eight scheduled concurrent complete calls yield
one first completion and seven replays, with one needs receipt, service log
and passive credit. PGlite serializes these transactions; this is no claim
about multi-connection PostgreSQL row locking.

The following measured traces come from `finance-traces.json`, extracted from
the final regression log. All cases have a 480-second task and verified
quality 1.25. Amounts are integer game money, using existing tables. G11
continues to floor each service allocation to whole seconds.

| Case | NPC seconds | Attributed real seconds | NPC customers | Counter wage | G11 paid seconds total | G11 till credit total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Food delivery | 28.054 | 451.946 | 7 | 3701 | 451 | 36643 |
| Mixed tea orders | 380.35 | 99.65 | 3 | 50185 | 99 | 8043 |
| All real, uncovered time | 81.456 | 398.544 | 0 | 10747 | 396 | 32172 |
| All real, full coverage | 0 | 480 | 0 | 0 | 479 | 38915 |
| All real, overlapping windows | 34.9 | 445.1 | 0 | 4604 | 444 | 36072 |
| NPC control | 480 | 0 | 4 | 63333 | 0 | 0 |

The edible-dish case uses learned `banh_mi_que`. Buyer hunger increases from
10 to 40 and receives the tasty buff. Buyer payment is 15000 under the existing
G11 table. Same-quality NPC service pay is 30536; the service credit is
`floor(30536 * 1.2) = 36643`, demonstrating the premium above quality 1.25.
The full shared-till fixture derives its 60000 cap from `passive.capOf`, fills
the fleet bucket, then delivers the food with zero further seller credit.
Earned and total till stay at that shared cap. No new price, rate, bonus,
capacity or owner number was invented.

Boundary full coverage uses a trusted fixture factory with widened cue
visibility, an end event at the unchanged duration, and a one-millisecond
reserved start so creation can precede a cue at zero. Overlap uses widened
visibility as well. Both still pass the real unchanged G4 validators. These
fixtures cover the boundary contract; they do not claim the shipped task
factory ordinarily produces full coverage.

The dedicated tests cover late opt-in at and after the first cue; one
millisecond before it; cancelled/expired orders; wrong buyer/dish; unknown
target keys; ambiguous bindings; forged proof fields, changed task/event bytes
and duplicate submit receipts; stale holder/claim/menu/closure; done-order
reuse; two paid eats then the third pair cap; a full passive till; insufficient
funds; and forced failure after delivery, wallet writes and passive credit.
Rollback compares all rows from 15 affected tables byte-for-byte, including
proof/submit rows, orders/logs, needs/receipts, wallet, passive day and tills.
A forced error inserting the private seam also rolls back counter settlement.
Retry then commits one effect and payment. Historical failed attempts remain
in the intermediate logs; the final regression is not a filtered run.

The solo tests import the existing `js/v2/solo/shop4.js` and `passive.js`.
They verify a real G4 counter log, the same wage/reputation formula, one wage
receipt on replay, shared shop/fleet room, rollback, collection retaining
earned usage and absence of solo service actions. Applicable attached semantic
cases are inlined in the owned tests. Solo, shared rules and content are unedited.

Normal V2 directory discovery boots the real shipped feature modules and
installs eat, ride and fleet-rental providers before serving requests. The new
test observes readiness only after boot; no feature registration adds a wait
on `whenI1Ready`. Disabled registration performs zero app calls beyond reading
configuration, hence zero new provider, route, timer or DB calls. Stop clears
the enabled boot timers.

`boundaries.json` confirms byte identity of the entire I1b test, legacy eat
proof body, food-port prefix and ride/alight suffix. Within the shop factory,
the code before and after the allowed counter settlement block is unchanged.
`diff-name-status.txt` contains exactly these six allowed files:

| File | Change |
| --- | --- |
| server/src/game/shop4.js | Private unpaid proof reader, work attribution and atomic submit seam |
| server/src/game/v2/integration/providers.js | Shop import and opt-in eat branch |
| server/test/nx91_eat.test.js | Real flow, finance, authority, race and rollback tests |
| server/test/nx91_lifecycle.test.js | Enabled discovery and disabled zero-call coverage |
| server/test/nx91_solo.test.js | Existing solo counter/passive fixture parity |
| docs/NX91_REPORT.md | This report and append-ready lessons |

Commands run from the repo root use `INPUT=/work/attach/NXWa-in`,
`EVIDENCE=/work/evidence/nxwa` and the saved BASE above. `commands.log` records
commands and exits. Key results:

| Command after `node "$INPUT/run-deadline.mjs"` | Result | Evidence |
| --- | --- | --- |
| `60 node "$INPUT/verify-contracts.mjs" inputs` | exit 0, before edits | contracts-inputs.txt |
| `60 node "$INPUT/verify-contracts.mjs" requires` | exit 0, before edits | contracts-requires.txt |
| `600 node --test --test-concurrency=1 server/test/nx91_*.test.js` on base | exit 1, expected 409 target rejection | regression-base.txt |
| Same regression on final | exit 0, 31/31, zero skip/TODO | regression.txt |
| `600 node --test --test-concurrency=1 server/test/i1b_providers.test.js` | exit 0, 2/2 on base and final | legacy-paid-base.txt, legacy-paid.txt |
| `120 node /work/attach/primer/test_select.mjs --base "$BASE" --json` | exit 0, full=false, 244/1317 files | selection.json |
| `1800 node /work/attach/primer/test_select.mjs --base "$BASE" --run` | exit 124 at 1800 seconds, no final TEST_SELECT summary | test_select.txt |
| `60 node "$INPUT/verify-contracts.mjs" provides` | exit 0, 3/3 | contracts-provides.txt |
| `60 node "$INPUT/brand-changed.mjs" "$BASE"` | exit 0, 6 files, 0 hits on final report bytes | brand-changed.txt |
| `60 git diff --name-status "$BASE"` and `60 git diff --stat "$BASE"` | exit 0, allowlist only | diff-name-status.txt, diff-stat.txt |

The required selector header is preserved literally:

```text
TEST_SELECT_INFO base=a20b85eef8441a22b0e58b73f14c352c67247905 changed=6 selected=244/1317 full=no graph_ms=1729 parsed=4148 reparsed=2
```

The deadline helper killed the process group at 1800 seconds with exit 124 and
`child signal SIGKILL`. There is no final `TEST_SELECT pass=...` line in that
required run; no aggregate summary is invented. Its completed root/net group
has 45 pass, 0 fail, 1 skip. The completed V2 group has 637 pass, 8 fail, 1 skip.
All eight failures are in the existing
`tests/v2/nx76_phone_fixture_ownership.test.mjs`, with the same setup error:
`NX08 session startup failed: {"code":1,"signal":null}`. A dedicated candidate
rerun passed 8/8; the unchanged primer BASE rerun also returned pass for this same unchanged file. The original setup error
was not reproduced in either tree. See `existing-failures.txt`,
`existing-failure-comparison.json` and `existing-failure-classified.json`.
The comparison wrapper originally expected a persistent failure and exited 1
when both trees passed; the read-only classification records that limit and
leaves all raw results intact. No preexisting-failure or repair claim is made.
The pages group was interrupted; the server group had not started.

Supplemental server coverage uses the unchanged selector `runTests` export,
concurrency 1, and only its 179 selected server files not already verified in
`regression.txt` and `legacy-paid.txt`. Its exact command is
`node /work/attach/NXWa-in/run-deadline.mjs 1800 node /work/evidence/nxwa/run-selected-server.mjs`.
`server-supplement-selection.json` records that finite subset, while
`server-supplement.txt` records the separate result. That initial supplement
also hit its 1800-second deadline (exit 124) while `g18_story.test.js` was
active, with no observed failure and no final summary. Work then resumed
inclusively from that file, using the unchanged selector `runTests` per file
with concurrency 1 and a deadline of at most 600 seconds. Each completed file
has its own literal TEST_SELECT line in `server-tail/*.txt`. Commands and
results persist after every file in `commands.log` and
`server-tail-results.json`; outer groups remain bounded at 1800 seconds.
The first resumed group completed 45 files with zero failures and stopped
cleanly with 77 pending. The second stopped cleanly at 96/122 completed, with
26 pending. The unchanged selected `server/test/nx90_claim_relationship.test.js`
returned 7 pass / 1 fail: its second test at line 114 received
`403 {error:not_eligible}` for replayed claim instead of the original 200.
The unchanged primer `baseRerun` also returned fail for this same file on BASE.
`nx90-base.txt` and `nx90-base-comparison.json` preserve that existing-file
classification. The helper reports the BASE file outcome without its assertion
trace; assertion identity is not claimed. This out-of-scope existing test was
left unchanged. The third group finished all 26 attempts: 25 files completed
and the selected `v2_migrate.test.js` reached its 600-second deadline (exit 124) without a
summary, during the second-schema crash/resume case. Across the 122 resumed
files, the first attempts had 120 passing files, the existing NX90 failure and
this one timeout. A separate run of only that unresolved selected file used
`node /work/attach/NXWa-in/run-deadline.mjs 1800 node /work/evidence/nxwa/run-server-file.mjs server/test/v2_migrate.test.js`.
It completed with 34/34 passing, zero skips/TODOs. No test or production bytes
changed between those attempts. `migration-long.txt` and
`migration-long-result.json` preserve the result and link the original
600-second timeout without overwriting it. Its literal line is:

```text
TEST_SELECT pass=34 fail=0 files=1 ms=782699
```

The completed resumed coverage is therefore 121 passing files and the one
NX90 file that fails on both trees. Existing environment skips remain in
individual logs. Literal selector lines are collected in
`test-select-lines.txt`; the machine summary is `validation-summary.json`.
The interrupted pages and unreached other groups were run separately with
`node /work/attach/NXWa-in/run-deadline.mjs 1800 node /work/evidence/nxwa/run-selected-remainder.mjs`.
Exactly the original 2 pages and 7 other selected files were included, with
concurrency 1. `remainder.txt` ends literally:

```text
TEST_SELECT pass=121 fail=0 files=9 ms=346457 skip=10
```

The pages tests printed missing Git revision diagnostics, then completed with
zero failures. Ten existing environment/input skips remain explicit; they are
not counted as passes. All supplemental files were finite subsets of the
original selection and ran serially. No green test was repeated without a
new change, timeout or original failure requiring resolution.
These additional runs do not replace the missing original summary or pass
the original timeout gate.

The initial brand helper could not lex a plain-prose apostrophe in this
Markdown report. The report wording was fixed within scope; the helper and
`scanBrandText` were not edited. `brand-prose-original.txt` reproduces the
original failure from the first report commit; `brand-changed.txt` records the
successful unchanged helper after that prose correction.

The final post-commit primer command is
`node /work/attach/primer/accept_check.mjs --tag NXWa --spec /work/evidence/nxwa/task-spec.md --report docs/NX91_REPORT.md --out /work/evidence/nxwa/accept-check.json`.
Its emitted result is preserved in `accept-check.txt` and `accept-check.json`.
With this honest PARTIAL status, the unchanged helper does not run its GO-only
test, Provides, evidence or clean-tree gates. It is a handoff/form check rather
than functional acceptance. Standalone checks above and the final
`self_review.md` retain those results and unresolved gates explicitly.

Owner questions: no additional economic decision is needed. The binding
APPROACH_NXW supplies work attribution and the admitted owner decision supplies
the premium. The outstanding handoff is the four missing merge-history traces,
which require provenance outside this isolated snapshot. No out-of-scope fix
or substituted upstream contract is claimed.

No full suite, dependency installation, sub-agent, public flag, asset/repin,
API/validator, migration, ledger kind, shared-rule, content or solo edit was
made. No world/render change: diag, waterbfs and screenshots are N/A.
No manual browser or GPU QA, push or deploy was performed. The existing NX76
selected test attempted its NX08 browser-owner fixture and failed at startup;
the isolated candidate and BASE NX76 reruns subsequently opened their real
browser-owner fixtures and passed. This automated dependency of an existing
selected test is recorded explicitly; no manual browser/world review or
performance result is claimed. Diagnostic requests, owner logs and cleanup
are preserved under `existing-candidate/` and `existing-base/`. Deadline work
remains within the
300-minute limit and before the T+270 feature cutoff.

Append-ready lessons: a zero counter wage is never proof of unpaid work.
Zero NPC customers still receives time pay for uncovered seconds. Preserve
the original task/log and apportion the union once, retaining order quality.
Use an internal receipt intent distinct from `counter_submit`. Put the G8
namespace lock after sorted G11 account locks and pass the same q to needs
and passive services. Check strict floating point conservation as well as
millisecond arithmetic, preserving the whole seconds paid by G11. Keep
ordinary Markdown prose compatible with the unchanged changed-file scanner.

STATUS: PARTIAL: implementation, dedicated and supplemental checks completed; required 1800-second selected run timed out and four required merge-history markers are absent from the admitted snapshot. NX90 also fails on BASE; the original NX76 setup failure was not reproduced in either tree.
