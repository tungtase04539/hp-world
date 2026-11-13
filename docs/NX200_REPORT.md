# NX200 — Story-fact reputation and personal reputation display

Source/pinned base: `3e82eabb4c6211fa8cb64bb29053dd51db4bf2fa`. Branch: `mac/NX200`. Final code commit: `19f6ca4758b99f9a8275ac23a7fad6e27dfecbf8` (initial implementation `89f9f81d5abcb2b0f18114944f8b18196addeb8d`). Validation date: 2026-11-13 local time. Runtime: Node v24.22.2, darwin/arm64, preinstalled dependencies. Evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NX200`.

## Delivered behavior

Online `readV2StoryFacts` calls the merged NX169 `createPlayerRep({db:q}).read(q, accountId)`. Its safe nonnegative account total is observed inside the caller's transaction; an empty ledger yields zero. The existing shop-level query and all other fields are unchanged. Facts never record receipts, repair a ledger, seed accounts or run business simulation.

Solo reads the NX198 raw `player_rep` document through `readDomain('shop4','player_rep')`, requiring the existing shared-store identity and persistence checks before/after the raw pass. The shop4 adapter owns this store; NX198 does not register a separate solo domain. The schema, natural total, zones and receipt-document shape are checked; missing/malformed/nonpersistent/foreign observations stay null. No receipt totals are recomputed and no state method or write is used. The display uses NX198's merged `createSoloPlayerRep({store}).read()` offline.

`origin.js` is byte-unchanged: its existing `Object.assign(facts, domains)` already propagates reputation. Upstream names matched the planned names in the supplied NX169/NX198 reports, so no fallback SQL implementation was needed.

The phone adds **Danh tiếng của bạn / Your reputation**, displaying the account total and verbatim positive zone entries. Zero zones are hidden. Online it uses NX169's existing private GET `/v1/rep/player` through the existing transport/phoneRequest paths. Existing board requests remain first; the personal card and roadmap then load concurrently, with the roadmap request first. Retry, identity and closed-view guards are retained. Board/vote models, board controls/render/refresh, and roadmap/corner-owner model and refresh blocks remain byte-identical (`preserved-ui-sections.json`).

The chapter-six requirements remain the authored 1000 reputation / level 2 in `content/v2/story/ch6.json`. Gates, story content, ledger producers/rules, PROPOSAL markings, migrations, titles, goals and shop runtime are unchanged.

## Acceptance evidence

A1 PASS: all nine file REQUIRES expressions and git-grep lines are in `contracts.txt`. Dependency-log admission is the dispatched trusted depsd check; no final_gate.log was supplied and no markers were fabricated. CLAUDE.md and relevant KNOWLEDGE.md guidance were read. KNOWLEDGE.md stays read-only.

A2 PASS: the acceptance core was written and run on unchanged production before implementation (`base-red-server.tap`, initial nine-case `base-red-solo.tap`). The final complete base-red capture uses verified pinned production bytes: server 0 pass / 5 fail, client 1 pass / 12 fail. Failures are null reputation, absent personal model/panel/transport, and missing behavior, with no setup failures. `base-production-verified.json` and `base-production-restored.json` record the temporary production-byte check and exact restoration. The additional ordering regression was red before its fix: 12 pass / 1 fail, first request `/v1/rep/player` instead of the existing `/v1/rep` (`ordering-red.tap`).

A3 PASS: **18 new tests pass** (5 server + 13 client), zero skips/cancellations. The 13 client cases also pass plain Node without --import. Their first statement self-loads the register and all repo imports are dynamic. Coverage includes 999/1000 and the authored shop requirement, empty/other accounts, the same uncommitted q, unchanged row counts and SELECT-only guards, NX198 receipt parity, durable reopen, malformed/foreign/nonpersistent reads, VI/EN online/offline rendering, zero-zone hiding, retries and late-response disposal.

| Command (working directory) | Exit/result | Evidence under OUT |
| --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 test/nx200_story_facts_rep.test.js` (`server`) | Base 1; final 0, 5 pass | `base-red-server-complete.tap`, `final-server.tap`, JSON sidecars |
| `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 tests/v2/nx200_solo_rep.test.mjs` (root) | Base 1; final 0, 13 pass | `base-red-solo-complete.tap`, `final-solo.tap`, JSON sidecars |
| `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 tests/v2/nx200_solo_rep.test.mjs` (root) | 0, 13 pass | `final-solo-plain.tap`, sidecar |
| `node $OUT/focused_selector.mjs $OUT/ordering-neighbors.json` | 0, 7 pass across 2 previously failing selected files | `ordering-neighbors.log`, sidecar |
| `python3 $OUT/base_compare.py`, bounded by `run.mjs` to 1800 s | 1 from inherited base failures; checkout restored exactly | `base-compare.log`, `base-checkout.json`, `base-checkout-restored.json`, `base-replay-*.log`, structured event JSONL |
| `node $OUT/brand_scope.mjs`; `git diff --check` | 0 | `brand-changed.json`, `provides.txt`, `scope.txt` |

The command wrappers record outer bounds; new tests additionally use --test-timeout=600000. The selector child continuation after its supervisor timeout is described below. Exact argv/cwd/exits/durations are retained in the JSON sidecars.

## A4 regression selection and remaining failures

The uploaded selector was used at `/Users/macstudio/hp-world-work/macq/jobs/NX200/incoming/inputs/box-attach/primer/test_select.mjs`, always against the pinned SHA, never the stale local noibo ref:

```sh
node /Users/macstudio/hp-world-work/macq/jobs/NX200/incoming/inputs/box-attach/primer/test_select.mjs --base 3e82eabb4c6211fa8cb64bb29053dd51db4bf2fa --json --no-cache
node /Users/macstudio/hp-world-work/macq/jobs/NX200/incoming/inputs/box-attach/primer/test_select.mjs --base 3e82eabb4c6211fa8cb64bb29053dd51db4bf2fa --run --no-cache
```

Selection: **full=false, 527/1615 files** (`selection.json`). The final report-inclusive selection has the exact same set (`selection-final.json`, `selection-comparison.json`). No full suite was run. All five Node groups completed, including the final 236-file server group. Their recorded totals before the ordering correction are 5,973 pass / 54 fail / 21 skip (`selector-group-results.json`, `selector-run.log`).

**A4 FAIL:** the one-hour outer bound I chose stopped the selector supervisor before its final server group finished. The group continued logging and completed at about 66 minutes; the command wrapper ultimately exited 124. The required invocation therefore emitted **no overall TEST_SELECT line**. The group totals above are recorded Node summaries, not a synthesized TEST_SELECT result. The reparented test group was allowed to finish without manual signals.

The two real request-ordering failures were fixed and their exact selected files replayed through the selector's exported runner. Literal line from that final focused replay (2 files, not the 527-file invocation):

```text
TEST_SELECT pass=7 fail=0 files=2 ms=5723
```

Actual detached-base comparisons replayed only the 27 failed selected files, with the selector's grouping/preload/concurrency policy and bounded commands. Base totals: 379 pass / 45 fail. The extra exact cups-DOM repeat reproduced all three originally failing viewport cases, including 1280 px night (`base-cups-proof.json`, `base-cups-repeat-1.log`). The feature branch and code SHA were restored cleanly (`base-checkout-restored.json`).

`failure-comparison.json` accounts for 52 named failure records: 43 matched base/env records, 2 ordering records resolved by the focused replay, 6 legacy-fixture records in four files, and 1 unverified native fixture exit. Node parent/file bookkeeping accounts for the difference from the 54 group failure total. Durations, PIDs and owned scratch names vary; raw errors are retained.

The following legacy fixtures pass on pinned base and require coordinated updates for the task's required behavior. They remain read-only under WRITE_SET; no assertions were weakened:

| Existing file | Required fixture correction |
| --- | --- |
| `server/test/g18_story.test.js` | Empty account reputation is observed zero, while other optional domains remain null. |
| `server/test/nx40_story_facts.test.js` | Empty account reputation is zero; its existing min-zero diagnostic gate consequently passes. Authored ch6 stays 1000/2. |
| `tests/v2/nx41_solo_story_facts.test.mjs` | The additional raw domain read changes 5 to 6 and 500 to 600. |
| `tests/v2/nx172_goals.test.mjs` | Mock the private player GET separately from the existing two board requests. |

Concrete unapplied proposals are `proposed-legacy-test-update.patch` and `proposed-g18-fixture-update.patch` in OUT. The original WRITE_SET was not expanded.

The selected native origin browser assertions passed in the main run, headless with the existing gpulock/Metal tooling. Their isolated Node fixture stayed alive after both bodies and required verified owned cleanup, creating a file-level failure. The base attempt could not acquire a GPU lease, so identical fixture-exit parity is **not claimed**. No GPU/renderer/performance claim is made for NX200; its own gates and new tests are Node-only. Other selected browser checks were run headless as selected.

## Matched base/env failures

These do not independently cause NO-GO. Counts are named records, including nested cases where applicable; exact names and paired errors are in `failure-comparison.json`.

| File | Matching named failures |
| --- | ---: |
| `tests/fix2fu_watchdog.test.mjs` | 3 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 3 |
| `tests/v2/i1e_activation.test.mjs` | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 |
| `tests/v2/sevb_shelter.test.mjs` | 1 |
| `tests/pages/build_pages.test.mjs` | 2 |
| `tests/pages/glb_parts.test.mjs` | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 |
| `server/test/i1a_economy.test.js` | 1 |
| `server/test/i1e_internal.test.js` | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 |
| `server/test/nx170_actor_gate.test.js` | 1 |
| `server/test/nx196_platform_gate.test.js` | 1 |
| `server/test/nx197_social_gate.test.js` | 1 |
| `server/test/nx203_safety_routes.test.js` | 1 |

The reputation module's i18n literal inventory stays 8 to 8 with no added/removed findings (`i18n-reputation-delta.json`); the required new label is paired VI/EN. Historical i18n, source-guard and route-census failures were reproduced on the actual pinned checkout.

## A5 scope, brands and operations

PASS: Provides expressions and behavioral gates; source/changed-path scope and changed-file brand scan using scanBrandText/brandHits. The repository diff contains only the five code/test paths and this report. `origin.js` remains unchanged. Final source hashes and diff statistics are retained in `validated-source-sha256.json`, `diff.stat`, `scope.txt` and `provides.txt`.

Incidental: none. No other tests, census fixtures, registry data or baselines were edited.

All actual manual process signals had fresh ancestry and cwd verification under the job owner (`owned-cleanup.jsonl`). A candidate that had already exited was not signalled. The selected Linux watchdog/child fixtures were cleaned after their bodies failed; failures were preserved. No unrelated process was signalled. The selector supervisor timeout and resulting reparented group are recorded separately in its sidecars.

No push, deployment, release, installation, credential/auth-home access, child agents or production server restart was used. Commits are on mac/NX200, with command-local signing/hooks disabled to avoid keys and unscoped hooks. Renderer/world/assets were unchanged; diag/GPU gates are not applicable. Final self-review is `OUT/self_review.md`.

## NX200 (2026-11-12)

- Observe account reputation with the merged ledger read API inside the existing q. Do not turn business state reads into story-fact producers.
- Solo player reputation belongs to shop4's shared persistent store. Read the raw player_rep key through the domain identity guard; missing data remains unknown and receipt totals are not reconstructed.
- A new personal card can consume the first auth/network failure if its request starts before existing boards. Preserve initial request order and test the old retry path alongside the new card.
- Keep known-zero online accounts distinct from unknown solo observations. Coordinate existing null/count/API mocks when extending the fact projection.
- Long selectors include real-clock cohorts. Budget their supervisor separately from small feature gates, retain per-group summaries, and keep ancestry/cwd proof for every owned cleanup signal.

STATUS: NO-GO: legacy reader/UI fixtures remain outside WRITE_SET; required selector supervisor timed out without its overall TEST_SELECT summary
