# NX146 / NXXb — Solo gifts and committed NPC facts

Native Mac arm64, branch `mac/NXXb`, 12 November 2026. Immutable BASE is
`c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5`. Initial HEAD equalled BASE and the
worktree was clean. The stale local noibo ref was never used as a diff target.
Code and owned-test commit: `0eecd4dac976c0b7fa9132074405a84d4ab770fa`.
Feature work stopped at approximately T+37 minutes, before T+175.

Evidence root `E=/Users/macstudio/hp-world-work/jobs-out/NXXb`.
Verified input `INPUT=$E/inputs/NXXb-in`. The input archive SHA-256 is
`1cfac9dd98cf42437c2916fe6c1dfdda9e2ee7994af0f1c6183860a61c7c3504`.
All 18 outer TAR entries were listed and checked for traversal, links and unsafe
entry types before extraction outside the repo. No nested evidence archive was
unpacked. Manifest passes 15/15 (`manifest-final.log`, exit 0). Native and bundled
primers are byte-identical, SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
`source-provenance.json`, `readonly-final-code.json` and `archive-verification.json`
retain the hashes and source identity. CLAUDE.md, relevant KNOWLEDGE sections
including 8e, source-facts, owner excerpts and all upstream contracts were read.

## Result and release gates

The branch implements gifts through the original NPC constructor and consumes
committed world purchases and completed street help in the existing G20 store.
Owned validation is 37/37, zero failure, skip, cancellation or TODO. The 78
targeted, unmodified G12/NX98/NYEb/NYEd assertions also pass. The initial standalone
state regression found by NX98 was fixed without editing its helper or tests.

The dispatcher gates remain unverified. No dispatch log or actual
`NX146_HELP_SOURCE_APPROVED <merged SHA> <contract reference>` row was provided in
the attachment or worktree. The audit emits `DISPATCH_LOG_GATE` for these gates;
it does not certify them. No approval line was synthesized, and ancestry evidence
is not presented as a dispatcher log. The existing queue hold, proposals, queues,
dependency files and live logs were not changed. The handoff remains NO-GO until
the required dispatcher evidence is supplied.

| Producer | Merge present beneath pinned BASE |
| --- | --- |
| NXVb | `947ac8312d00078ffc6c7ccd9f93fcd8e7e50c7b` |
| NXVc | `786ed481ea842c8ca14ea1290909c1f0adc53393` |
| NXXa | `0f029cf30862c5603902593374413035d1bbe35b` |
| NXVe | `ba0573438c4c5da0a8463d11d4caa64e4757b42d` |
| NYEb | `03c1c54dec22281f652048354394887f457a2a1b` |
| NYEd | `c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5` |

All 26 source REQUIRES, the favour-only REQUIRES_NOT and five Provides pass
(`contracts-final-code.log`, exit 0). All seven REQUIRES_LOG gates are retained:
the six producer merge lines and the help-source approval. `producer-ancestry.json`
records the distinction between ancestry and absent dispatcher evidence.

| Provides | File | Result |
| --- | --- | --- |
| `SOLO_NPC_GIFT_VERSION='solo-npc-gift/1'` | `js/v2/solo/npc_gift.js` | PASS |
| `createSoloNpcGift` | `js/v2/solo/npc_gift.js` | PASS |
| `soloWorldBuyFacts` | `js/v2/solo/npc_facts_world.js` | PASS |
| `soloStreetHelpFacts` | `js/v2/solo/npc_facts_events.js` | PASS |
| `createNpcSolo` | `js/v2/solo/npc.js` | PASS |

## Behavior

Only four production files changed. `npc_gift.js` prepares the catalog, shop types
and economy lazily; imports and construction do no content or storage IO. It
borrows the current NPC account/store lease and the matching registry wallet/shop
facades. One gamehooks frame listener binds an offline game only when its account
and `npc80Options.store` agree. It reads current `pState` and `interior.snapshot`,
with no debug-global dependency. Idempotent NPC disposal releases that listener.
Leases are checked before preparation, after awaits and inside the transaction,
including after writes; an observed loss cannot revive the instance.

`solo.gift` accepts `{mode:'buy',shopId,itemId,requestId}` and the original give
shape `{npcId,itemId,requestId}`, with optional `purchaseId` or explicit give mode.
Unknown fields, accessors, symbol fields, client price/tag/points/position/time and
malformed IDs are refused. New fingerprints bind mode, shop, item and purchased
unit. Historical give, talk and trusted fingerprints remain compatible; old
refusals are never reinterpreted.

Buying requires an existing held, open shop of an allowed catalog type and the
existing `counterPositionOk` rule. Fixed shops require their actual interior;
carts use their persisted position and the existing six metre boundary, with no
active interior. The helper checks the unchanged `ledgerLimit` before calling
the borrowed wallet `debit` method with `npc_gift_buy`. All catalog prices fit the
10,000–200,000 band under the existing 1,500,000 debit limit. There is one debit,
no owner payment, stock change, till change or relationship gain on purchase.

The immutable `npc-gift-purchase/1` result and ownership/time metadata live in the
existing account request envelope. Giving selects an explicit owned unit or the
oldest unconsumed item by purchase time then UUID. The permanent purchase receipt
remains debit evidence when G20 prunes generic wallet history. Any retained debit
must agree. Actual NPC schedules and four metre talkability are checked. A used
VN-day slot retains the unit. A first disliked gift consumes its unit and slot
with zero gain and no refund. The shared reducer, consumption completion, normal
state and immutable command result commit together. Unexpected write failures
roll back the wallet and all NPC changes. Business refusals may retain immutable
request receipts. Replays precede mutable time, context, funds and catalog checks.

World facts read only committed NX96 `v2.world.receipts` entries with unchanged
`i/d/r` and valid `npc-vendor/1` metadata. Only positive-price tea/vending successes
with recorded vendor attribution qualify. Legacy, malformed, free, off-shift,
no-vendor, gift, tap, fuel and transit operations do not backfill buy points.
The permanent receipt key is the completion ID. The recorded purchase instant
determines its game day; draining never quotes again or guesses a nearby vendor.

Help facts use only archive keys of this account, exclude consumed IDs before
LIMIT128, and validate each candidate through `readSoloStreetHelpSuccess` inside
the account transaction. They return exactly the recorded producer lead/help
identity. Archive listing is not a consumption cursor. Pending, abandoned,
foreign and incomplete rows grant nothing; storage errors escape and roll back.
The real mechanic `start/submit` producer supplies every accepted integration
receipt. No fabricated success row is used to establish integrated acceptance.

`state()` and valid relationship commands drain through the NYEb
`applySoloNpcFact`, consuming its version and frozen favour/buy/event kinds.
The existing favour drain, receipt maps and unrelated state fields are preserved.
No polling, second store, duplicate wallet, account enumeration or new storage
document was added. Standalone legacy `state()` remains read-only.

## Cases and evidence

| Case | Result | Evidence |
| --- | --- | --- |
| Default constructor + real vendor purchase | BASE 0 instead of 1; final +1 exactly once | `red-default-on-base.log`, `final-regression-on-exact-base.log`, `owned-complete.log` |
| Default constructor + real gift purchase/give | One catalog debit; +6; immutable replay | `owned-complete.log` |
| Liked / neutral / disliked | +6 / +1 / 0; each consumes one unit/slot; no refund | `owned-complete.log` |
| Used slot and two NPCs | Refused unit remains; independent per-NPC VN slots | `owned-complete.log` |
| Game day / UTC midnight / VN midnight | Only VN date opens another gift slot | `owned-complete.log` |
| UUID retries and intent conflicts | One debit/consumption; conflicting mode/shop/item/unit refused | `owned-complete.log` |
| Insufficient funds; closed/type/range | Exact refusal, no debit or owned unit | `owned-complete.log` |
| Fixed shop / cart / wrong interior | Existing counter rule used at the exact boundary | `owned-complete.log` |
| Far, asleep and four metre NPC | Refusals retain unit; actual boundary succeeds | `owned-complete.log` |
| Prepare race, store/account/flag loss | No stale debit/receipt; terminal lease loss | `gifts-races-rollback.log`, `owned-complete.log` |
| Gift and fact write failures | Entire transaction rolls back; retry succeeds | `owned-complete.log` |
| Four buys | Persisted successes gain 1/1/1/0; fourth remains terminal next game day | `owned-complete.log` |
| Delayed purchases | Purchase-day counters, no drain-day counter | `owned-complete.log` |
| Off-shift/no-vendor/legacy/malformed/free | Zero buy gain | `owned-complete.log` |
| Real successful help and replay/new UUID | +8 once; original attribution preserved | `owned-complete.log` |
| 130 real help completions | 128 then 2 consumed; later state adds zero | `owned-complete.log` |
| Durable help reload | Two fresh native processes replay real producer/NPC receipts at +8 | `durable-help.log`, `owned-complete.log` |
| Durable gifts and history pruning | Rehydrated units/replays; old unit survives >1,000 wallet entries | `owned-complete.log` |
| Original talk/favour contracts | 78/78 unchanged assertions | `original-npc-contracts-fixed.log` |

The initial owned run had one fixture debit over the unchanged economy limit;
the fixture now empties funds in permitted ledger-sized operations. Its log is
retained in `green-initial.log`. `original-npc-contracts.log` retains the two
standalone state regressions before their production fix. No existing test was
edited, skipped or softened to obtain the final 37/37 and 78/78 results.

## Commands and selected validation

Every long command used the attached native deadline helper. `run-command.mjs`
in E records exact command, cwd, times, exit and process cleanup metadata without
capturing environment values. Temporary files stay under E. The baseline worktree
is detached at exact BASE. Only the final new regression bytes were overlaid for
the red assertion, then removed before environment comparisons.

```sh
# Red before production, exit 1 at 0 !== 1:
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx146_solo_receipts.test.mjs
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" manifest
# Final owned green, exit 0:
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx146_*.test.mjs
node "$INPUT/run-deadline.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5 --json --no-cache
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" selection "$E/selection.json"
NXXB_FILE_DEADLINE=1 node "$E/run-command.mjs" selected-bounded 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5 --run --no-cache --serial "$E/selected-serial.json"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" contracts c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" scope c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5
```

Red before production: exit 1 at the actual points assertion, `0 !== 1`.
Final identical regression on exact BASE: exit 1 at the same assertion, with no
import failure. Owned final: exit 0, 37 pass / 0 fail / 0 skip. Original targeted:
exit 0, 78 pass / 0 fail. Manifest/contracts/changed-file brands/scope: exit 0.

The native selector chose 460/1,409 files with `full=false`; selection audit exits
0. The bounded run completed within 1,800 seconds, exit 1, on the committed source.
All 37 NX146 assertions pass again within this run. Literal footer:

```text
TEST_SELECT pass=4733 fail=45 files=460 ms=1560623 skip=22
```

`selected-bounded.log/.json` retain the raw result and exact command. The
validation-only preload preserves the original I1e `/proc` failure, then bounds
its leaked handles after 45 seconds; that identical failure and leak are already
confirmed on exact BASE. The serial file sets server=2 and other=1, retaining
root/v2 concurrency=1 and the Pages default. It changes no repository CI settings.
Supervisor cleanup checks owned PIDs and birth times; the two remaining I1e
children were collected at command completion. The reported peak aggregate RSS
is 8,069 MiB, a sum over owned processes rather than a physical-memory measurement.

The first base comparison lacked the ignored `server/node_modules`
symlink. Its missing-import failures in `base-selected-failures.log` are retained
but excluded from classification. The corrected comparison uses exactly the same
preinstalled native dependency directory, verified by resolved path/inode
identity (`base-native-dependencies.json`). No dependency was installed,
downloaded or copied. Its final evidence is `base-selected-failures-native.log`.

The 45 failures occupy 23 unchanged test files. The corrected exact BASE rerun
completed with exit 1 and the following literal footer:

```text
TEST_SELECT pass=112 fail=46 files=23 ms=438974
```

All 45 candidate failure names and assertion bodies match BASE. The comparison
preserves actual/expected values and normalizes only checkout/temporary paths,
stack locations, process IDs, timings and volatile TAP hashes. BASE has one
additional NX140 seeded-control failure, which is not a candidate regression.
`base-env-matrix.json` retains both raw errors and exact log lines for every case;
`base-env-matrix.md` groups them by file, and `base-comparison-inputs.json` proves
the original test bytes match.

There are 41 reproduced **base/env** failures in 19 files: existing Linux
`prctl`/`/proc` fixture assumptions, native GPU-lease polling expectations,
pre-existing census/content/i18n/public-build checks, and existing server
lifecycle/fuzz assertions. Four further **policy/env** file failures are the
explicit browser refusals; these are not characterized as source bugs. No
candidate failure remains unclassified and no NX146 test fails. These inherited
failures alone are not a reason for NO-GO under the MAC TEST RULE. Full-suite
execution was not used.

The corrected BASE comparison command was:

```sh
NXXB_FILE_DEADLINE=1 node "$E/run-command.mjs" base-selected-failures-native 1800 node "$E/run-base-comparison.mjs" selected-bounded.log
```

Final owned validation with the prescribed `nx146_*.test.mjs` glob is retained in
`owned-final.log/.json/.exit`. The final manifest, source contracts, changed-file
brands and write-set checks are in `final-manifest.log`, `final-contracts.log`,
`final-brands.log` and `final-scope.log`. `self_review.md` maps A1–A5 and every gate
to commands/evidence and records the unresolved dispatcher/no-browser gates.

## Fixture parity, scope and limits

NX144 parity uses the same first canonical NPC and the same catalog selection
expressions for liked/neutral/disliked items, purchase schema, intent shapes,
catalog prices, slot semantics and shared reducer values. These tests retain real
authored NPC schedules. Solo account-scoped ledger keys use a deterministic
digest so the 128-character key bound of the existing wallet also supports long account
IDs. No online route, API, helper or NX144 test changed.

NX145 parity preserves `world_buy` plus the original permanent `w15` completion
key, recorded vendor attribution, eligibility exclusions and terminal cap receipt.
There is an explicit upstream mismatch: NX145 documents drain-day online caps;
this task explicitly requires recorded purchase-day solo caps. Historical-day
behavior follows the NX146 instruction and is not claimed identical to NX145.
NX143 fixtures/report are absent from this pinned base. Help acceptance instead
uses the merged NYEd producer, NYEa mechanic/policy, exact provided-contract row
shape and shared +8 reducer; no unmeasured NX143 online parity is claimed.

NX96 world receipts carry no historical accountId; their authority is the existing
shared store and current NPC account lease specified by that producer contract.
This job does not invent or migrate source-account metadata. Help and gift
ownership are explicitly account scoped. The established G20 quota fallback keeps
session memory with `persistent=false`; it is not browser-restart evidence.
Durability claims here use persistent filesystem-backed G20 documents and fresh
native processes, without claiming a browser was restarted or tested.

The source write set is exactly four production files, two new `nx146_*.test.mjs`
files and this report. The helper, NX98/NX144/NX145/NX143 tests, shared reducers,
economy/caps, registry/integration, content/assets and KNOWLEDGE are read-only.
Activities, Board API v1 and the fishing/kite hold split are untouched. Rendering
code, assets and public flags are unchanged. No install/download, push,
deployment or release work was performed; diag is N/A. No child agent was used.

The first selected run invoked inherited browser fixtures before this was noticed:
the club form and native origin viewport fixtures are browser tests when the
native Chromium environment is present. This violated the no-browser
constraint and is retained as an execution limitation, not an acceptance result.
The command was stopped (`selected-final.log/.json`, exit 124,
`selected-inherited-browser-stop.json`). Its raw browser output is not used for
any browser/GPU claim. Subsequent validation blocks four inherited browser-only
files before startup and denies native browser/GPU executable launches through a
validation-only preload in E. These files remain visibly failed in selection;
none of the 37 new tests is blocked or skipped. Identical policy refusals on BASE
are retained in `base-browser-policy.log`, separately from genuine base/env bugs.

## Append-ready lessons

- Inspect the original gift-day map before invoking the reducer: its first
  disliked gift has the same reason label as an already-used slot.
- Consume capped buy facts permanently with their zero-gain success receipt.
  Retrying them on a later day must never produce another gain.
- Anti-join permanent help receipts before limiting archive IDs; the archive
  first 128 successes are not a cursor.
- Preserve standalone read-only state behavior when adding transaction-based
  draining for an integrated host.
- A real producer success retained across fresh native processes is stronger
  persistence evidence than a memory-only adapter reset. Always report the G20
  persistent flag and the limits of the tested storage.

STATUS: NO-GO: required dispatcher approval/log evidence is unavailable; the initial inherited browser run violated the no-browser execution rule.
