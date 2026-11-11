# NX154 / NYFc — content catalog wired; saved-state admission blocked

NO-GO: existing solo saves do not admit the 120 core fronts. The allowed content change works for fresh solo state, but the unchanged G8 adapter reuses saved `shop4.state` without reconciling the supplied catalog. A real save made with the pinned pre-overlay loader reopens with a 270-row content/catalog, 151 stored rows (150 canonical stalls plus its generated cart), **zero available core fronts**, and a front claim rejected as `unavailable`. Its owned stall/cart, wallet, old receipts and replay results survive. This is a platform-independent product gap, not a Mac/environment test failure.

The exact unowned boundary is [createSoloShop4.read](/Users/macstudio/hp-world-work/macq/wt/NYFc/js/v2/solo/shop4.js:18): `read()` only calls `createOwnershipState(tables, ...)` when no saved state exists. The G8 adapter owner must admit validated catalog additions while preserving saved ownership, runtime rows, wallet and receipts. That provider is read-only here. No loader-side account reset, replacement store or authority workaround was added.

Base and initial HEAD: `8db5bb98801a6ac7d067bc9efbf7c885d53b531c`; branch `mac/NYFc`. This pinned SHA is the only base/diff target. Work began 2026-11-12 02:43 ICT. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYFc`. No push, deployment, release, restart, install, public flag change, auth-home access or child agent was used. Existing selected browser checks do not provide visual/GPU/performance approval for this job.

## Allowed implementation and TASK results

TASK 1 passes. `createI1Content.preflight()` reads `content/v2/shop_world.json` through the existing single-promise JSON cache, calls NYFa's `composeShopWorldTables(tables,shopWorld)`, and uses the returned collection for subsequent validation/freezing. It exports `I1_SHOP_WORLD_VERSION = 'shop-world/1'`. Ordinary rule validation remains active; no `shop_world` entry was added to `RULE_TABLE_SCHEMAS`. The production diff is six added lines and one replaced declaration.

TASK 2 is incomplete. Fresh normal `createI1Content` -> `createI1Solo` -> `registry.solo('shop4')` exposes 120 core fronts and the original 150 stalls, with every core field compared against `loadLiveShopWorld()` and D7. All canonical stall rows/IDs are retained. A separate admitted-ring case preserves an unrelated row and avoids duplicating an already admitted core front. Existing saved sessions fail the required admission behavior described above.

TASK 3 passes for fresh-state transactions and identifies the saved-session blocker. Actual JSON, real registries/adapters, the production local-save implementation and `fixtures/nx27/real_roads.mjs` prove a cart purchase/placement at x=-6,z=57.5 and a real core-front purchase. Immediate replay, conflicting request reuse and fresh content/store reload verify stable wallet, shop state and receipts. The new existing-save regression uses the actual pinned Git loader through a narrowly scoped module-load hook, then real adapters to create an owned cart/stall save; current content reopens the same saved bytes. It uses no invented or injected catalog. Its final required assertion fails `0 !== 120`; the actual front rent claim returns `unavailable`.

Solo queues retain `solo_no_queue`, with no failed-command receipt or wallet/state mutation. The companion real authority test uses the enabled server registry, real PGlite/migrations, `createShop4` and `createShop4Queue.run()` to generate a `lot.k1.f01` offer from `queue_join`. `offer_accept`, two immediate replays and a reconstructed-service replay retain one front debit and one command receipt. No holder, queue, offer or command receipt is fixture-inserted. This proves the queue API; it does not claim a timed scheduler or HTTP/browser run for the new regression.

Bounded prerequisites are separate in JSON evidence: fresh solo wallet target 30,400,000 through normal credits <=1,500,000; default `hoc_viec` rank. The authority fixture uses 30,100,000 through real ledger credits <=1,500,000, synthetic device/adult account and `quancoc` level 7. The saved-session fixture uses one ordinary 500,000 credit and unchanged default rank, then real cart/stall commands. Prices and limits come from production tables. The test epoch is `1794452400000`. No real account or authentication material is accessed.

TASK 4 passes: one overlay fetch across repeated preflight/JSON/response calls; deeply immutable inputs and composed tables; missing overlay, malformed JSON/schema/source identity, rejected front row/stall mapping; active ordinary shops validation; identical cached rejection and fresh-session recovery; deadline/cancellation during overlay fetch; already-aborted zero-fetch preflight; disabled/online solo gates; signal/identity disposal and geometry release. These assertions are not skipped or marked TODO. `preserved-authority.json` proves the account/HTTP half of `ports.js` is byte-identical to base, along with nine relevant adapter/data files, including NXVb identity injection and G8 authority.

## Regression sequence and A0–A5

The initial 17-check test file was written and run on unchanged production before the implementation. Its first assertion recorded zero core fronts and 150 stalls, then failed the intended 0-vs-120 behavior assertion. The first candidate authority attempt exposed a fixture omission: the real enabled registry must bind the v2 ledger policy before a front purchase. The fixture was corrected through that actual registry; no provider, policy limit or assertion was weakened. The fresh-state version then passed 17/17 and also passed within the completed selector run. These versions remain under `*-fresh-only.*`, `base-red-initial.*`, and `final-first-attempt.*`.

After the saved-state probe, the permanent 18-check version was replayed on the pinned production file and on the candidate. Base: **2 pass / 16 fail**, exit 1, with the first intended assertion still `0 !== 120`. Candidate: **17 pass / 1 fail**, exit 1; only saved-state admission fails. Both have 0 skip, 0 TODO and 0 cancelled. `base-red.exit` records the same final test SHA and identical candidate/restored source hashes. A2 final-version evidence is `base-red.tap`, `base-red-evidence.json`, `final.tap`, and bounded `final-evidence.json` (<256 KiB).

All commands run in the native worktree, with `OUT=/Users/macstudio/hp-world-work/jobs-out/NYFc`, `INPUT=$OUT/NYFc-in`, `BASE=8db5bb98801a6ac7d067bc9efbf7c885d53b531c`, and pipefail. Every long command is bounded. No full suite was run.

| Gate | Command / operation | Exit and evidence |
| --- | --- | --- |
| Inputs | 60-second signal deadline; verify adjacent tar checksum; reject absolute/traversal/link/nonregular members before extraction | 0, `input-extraction-final.log`; initial Python `extractall(filter=...)` API failure retained in `input-extraction.log`, corrected before gates; no evidence archive unpacked |
| A0 | `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | 0, `a0.log`, `a0.json` |
| A1 inputs | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | 0, `a1-inputs.log` |
| A1 requires | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | 0, `a1-requires.log`; all 16 source contracts pass; log admission is trusted upstream, no markers synthesized |
| A2 base/final | `node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 tests/v2/nx154_front_catalog.test.mjs` | Base 1 (intended red); final 1 (saved-state defect). Counts above; full outputs and exits retained |
| A3 | Same A2 command; actual catalog/solo/road/authority APIs | Fresh flow/negative/replay cases pass; saved-session admission fails. `final-evidence.json`, `existing-save-probe.json` |
| A4 JSON | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8db5bb98801a6ac7d067bc9efbf7c885d53b531c --json --no-cache` | 0; `full=false`, 435/1401. Initial `selector.json`; final-version `selector-final.json` has the same selection |
| A4 requested run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8db5bb98801a6ac7d067bc9efbf7c885d53b531c --run --no-cache` | 124 after retaining an I1e post-assertion child leak and terminating only owned processes; `selector-run-unbounded.log/.exit`, blocker ownership/cleanup journals |
| A4 30-minute retry | Same command plus `--test-timeout 120000` | 124 at the outer deadline in the server group; `selector-run-30m.log/.exit`; prior groups and fresh NX154 checks completed |
| A4 completion | `node "$INPUT/deadline.mjs" 3000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8db5bb98801a6ac7d067bc9efbf7c885d53b531c --run --no-cache --test-timeout 120000` | 1; all 435 selected files executed, `selector-run.log/.exit`, `TEST_SELECT.txt` |
| A4 diagnosis | `node "$INPUT/deadline.mjs" 1800 node "$OUT/compare-failures.mjs"` | 1; 32/32 exact-file runs complete; clean base and byte-identical restoration proved; signature variations retained; exact 16 failed files only, 180-second command bound and 120-second Node test bound per run; candidate and clean pinned-base logs in `compare-*-{candidate,base}.tap`, summary `base-comparisons.json` |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | 0; all source contracts, Provides, scope and changed-file brands pass; `a5-final.log`, `git-diff-stat.txt` |

Native capability: Node v24.22.2, ABI137, darwin/arm64. Worktree `loadUws()` succeeds. `server/node_modules` resolves to `/Users/macstudio/hp-world/server/node_modules`; worktree and linked lock SHA-256 both equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`.

The completion run retained the same 435-file selection throughout. Node's test timer did not close post-assertion leaked handles, so an external 180-second bound terminated only owned test-file processes, preserving their failures. Final bounds affected `i1e_activation`, `build_pages` and `nx83_release_fixture_lifetime` at 181/182/182 seconds; the earlier 30-minute retry first observed I1e at 245 seconds. Ownership/start-time checks, signals and cleanup are retained in `selector-file-timeouts*.json`, `selector-file-watchdog*.log`, and cleanup journals. No assertion or selected file was removed. Completed-run cleanup reported zero remaining owned processes.

The completed selector used the 17-check version; the existing-save assertion was then added and the full final 18-check A2 file rerun separately, before both final selector JSON and source gates. Final selection stayed 435/1401 with `full=false`.

Literal selector line:

```text
TEST_SELECT pass=4580 fail=39 files=435 ms=2204634 skip=16
```

Exact-file diagnostics completed for all 16 selected failure files on both candidate and a clean pinned base. The strict comparison command exits 1 because not every signature matches. Raw exits, assertion sets and error bodies are preserved. Only proven equivalent failures are labelled `base/env` below; they are not the NO-GO reason. Error-body comparison normalizes only numeric `/proc/<pid>/` components and local loopback ports; manual notes account for the explicitly identified task PID/scratch suffix differences. No test assertion, identity check or timing threshold was changed.

| Selected file | Candidate | Base | Classification / evidence |
| --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 6 pass / 1 fail | 6 pass / 1 fail | base/env: Same assertion set, totals and error body. `compare-00-candidate.tap`, `compare-00-base.tap` |
| `server/test/i1e_internal.test.js` | 6 pass / 1 fail | 6 pass / 1 fail | base/env: Same ENOENT for /proc/self/task/<pid>/children; only runtime task PID differs. `compare-01-candidate.tap`, `compare-01-base.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 pass / 1 fail | 2 pass / 1 fail | variable; not identical: Both 2 pass / 1 fail, but candidate fails async rejection and base fails seeded sequence; no identical attribution. `compare-02-candidate.tap`, `compare-02-base.tap` |
| `server/test/nx91_lifecycle.test.js` | 1 pass / 1 fail | 1 pass / 1 fail | base/env: Same assertion set, totals and error body. `compare-03-candidate.tap`, `compare-03-base.tap` |
| `tests/e10_hermetic_census.test.mjs` | 2 pass / 1 fail | 2 pass / 1 fail | base/env: Same assertion set, totals and error body. `compare-04-candidate.tap`, `compare-04-base.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 12 pass / 1 fail | 12 pass / 1 fail | base/env: Same assertion set, totals and error body. `compare-05-candidate.tap`, `compare-05-base.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 pass / 4 fail | 2 pass / 4 fail | base/env: Same assertion set, totals and error body. `compare-06-candidate.tap`, `compare-06-base.tap` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 2 pass / 5 fail | 2 pass / 5 fail | base/env: Same assertion set, totals and error body. `compare-07-candidate.tap`, `compare-07-base.tap` |
| `tests/pages/build_pages.test.mjs` | timeout 124 | timeout 124 | base/env: Same bounded failure/stall on candidate and base; no final TAP totals, not a pass. `compare-08-candidate.tap`, `compare-08-base.tap` |
| `tests/pages/glb_parts.test.mjs` | 9 pass / 1 fail | 9 pass / 1 fail | base/env: Same assertion set, totals and error body. `compare-09-candidate.tap`, `compare-09-base.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | timeout 124 | timeout 124 | paired timeout; not identical: Both 180-second timeouts with the same failed case names; PID, scratch and duration diagnostics vary. `compare-10-candidate.tap`, `compare-10-base.tap` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 92 pass / 4 fail | 93 pass / 3 fail | variable; not identical: Candidate 92/4, base 93/3; bounded base repeat also 93/3. Extra candidate 1280 px day failure not reproduced on base. `compare-11-candidate.tap`, `compare-11-base.tap` |
| `tests/v2/i1e_activation.test.mjs` | timeout 124 | timeout 124 | base/env: Same bounded failure/stall on candidate and base; no final TAP totals, not a pass. `compare-12-candidate.tap`, `compare-12-base.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 pass / 2 fail | 1 pass / 2 fail | base/env: Same assertion set, totals and error body. `compare-13-candidate.tap`, `compare-13-base.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 pass / 4 fail | 2 pass / 4 fail | base/env: Same assertion set, totals and error body. `compare-14-candidate.tap`, `compare-14-base.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0 pass / 8 fail | 0 pass / 8 fail | base/env: Same startup code 1, null signal and eight failed cases; only scratch-directory suffix differs. `compare-15-candidate.tap`, `compare-15-base.tap` |

The additional bounded base cups run is `compare-g17b-base-repeat.tap` (93 pass / 3 fail, exit 1). The extra candidate viewport failure and differing NX140 case remain unclassified; no equivalence is asserted. `comparison-adjudication.json` records these limits. All candidate files were restored byte-for-byte; no unrelated source was edited.

The NO-GO reason is the final new saved-session regression. It is not based on unrelated Mac/base-env selected failures.

## Identities, Provides and scope

| Input/source | SHA-256 |
| --- | --- |
| Attachment tar | `87f749cfd6cefb801d774784ea27cf139ac6002e09f9db84e472ea40e0344a7c` |
| Adjacent checksum file | `0acaa5125c4786b55a6eb41e0a0317255ae192933ae61684660e2f30c82cbc5a` |
| `facts.json` | `cd04863ee7b5ae63c8d41dc48bdb4d7170bf36c63a21dc21d9226361cc5cc6ac` |
| `owner-excerpts.md` | `6600a885fbe719786d4732e810a8c52d956f2fc5e552926d2ae02de2ff542383` |
| Base ports | `3f38cb72539caf468c83b9e8423742299d9677c3d224bb495f16dc4f553c69cc` |
| Candidate ports | `3a584992706bd0c2fa14957617b38bdab68075e9eb7466c96ea46e33fce23a04` |
| Final 18-check regression | `03345903baa05400778f8ed998e1709a26351d0b1f36d21069e90c2a2690d84d` |
| Selector's prior 17-check regression | `8523e89b459e883147f7483ceeb8c1fc002103df42dbd7e2cfb0bc3485146d25` |
| Unchanged raw shops | `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6` |
| Unchanged overlay | `0564a93316aa9cbc1b76714d2f846f8a5eff51f34f5c0d593eb15e2a5728a95d` |
| NYFa composer | `cd80e2cf15217e9c43f9663ac6abc96d2a8edfbaac50370c726aa6e4e38a8120` |
| NYFa server world | `0ec2816b2b80a5610531e08b5ead307951419928a683af9c79d698c83d7fa84a` |
| Unchanged solo integration | `e3354d89933b39d00632573c4ed68d85331a7a0f374336f5b1878b55717a77ee` |
| Real-road fixture | `fb2f96eaa47f4dce6715d73c13c2994bc48cab0942b9a466c1516c4fa5287a85` |
| Authored D7 fronts | `d5ac03ca8f5b6981283e3633aa313c25d228217272465fbcb424b520320ffcb7` |
| Authored D7 cart hotspots | `881a379fffb2a6a4168d61bf76c0944e03cc23c57b851f686196a9b308a7bacd` |

All 7 input payload hashes passed `MANIFEST.json`; the full manifest and input logs are retained. `facts-recheck.json` compares the older attachment snapshot with this worktree; solo integration and the server shop feature had already evolved at dispatch, so actual source contracts were rechecked. `final-evidence.json` retains complete core fields, canonical stall IDs, source/data identities, road construction digest/measurement, declared prerequisites, generated offer/event and replay digests, plus the existing-save observations. No evidence archive was unpacked.

All four Provides have source-expression and behavior checks: marker equals server world version; ordinary content creation loads; the exact composer call yields 120 fresh-state core fronts; the literal overlay URI is fetched once. The unresolved provider failure prevents claiming complete normal saved-account behavior.

Final scope is exactly the three allowed files; source REQUIRES and all four Provides pass. Changed-file scanning uses repository `scanBrandText`/`brandHits` with `validateAllowlist`; all three files have zero hits. The initial common-word brand hit in a provisional report was corrected to numeral 7; the allowlist and scanner are unchanged. Full staged diff statistics are retained in `git-diff-stat.txt`.

Only `js/v2/integration/ports.js`, `tests/v2/nx154_front_catalog.test.mjs` and `docs/NX154_REPORT.md` are committed. The required output report is byte-identical to the docs report. Original CRLF in ports is preserved; whitespace is checked with `git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check`. No renderer/world bootstrap, geometry/data, shared economy, account authority, other tests, package/lock or asset file changed. No visual or performance approval is claimed. The checkout configures external commit hooks outside the allowed task paths. The authorized local commit uses a task-owned empty hook directory and `commit.gpgsign=false`, after the explicit manual gates, to avoid external hooks or key access. No persistent Git configuration changes. Commit identity is retained in `commit.log`; the final acceptance mapping is `self_review.md`.

## NYFc (2026-11-12)

Append-ready lesson for the read-only KNOWLEDGE.md: I1 must read the separate `shop-world/1` overlay through its existing JSON promise cache and retain NYFa's composed collection before validation/freezing. Raw shops remain the canonical 150 stalls. Fresh-state parity is insufficient for account-preserving delivery: G8's saved `shop4.state` currently bypasses creation from new tables, so catalog 270 can coexist with zero actual core fronts. Its owner must reconcile newly admitted lots while retaining owned/runtime rows, wallet and receipts. Reproduce upgrades through an actual pinned loader and real adapters, with no account reset or invented catalog. Solo retains no-queue policy; verify generated offers through the real server queue API. The real enabled server registry binds the existing front-purchase ledger policy. Preserve viewer identity, one store/wallet, cached failures, abort/deadline and geometry leases.

STATUS: NO-GO: existing saved solo state does not admit the 120 core fronts; G8 adapter reconciliation is outside the write set
