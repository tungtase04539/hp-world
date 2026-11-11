# NX151 / NYFa

The live server discovers `a_shop_world` before the existing shop feature. It publishes validated ordinary shop tables containing the original 150 stalls and the 120 D7 fronts, plus an owned geometry facade. The facade delegates sidewalk, exclusions, hotspots and inspection to the existing geometry engine. Road trimming, deck gaps and every road-net dependency/option mirror the world construction. Both road-net and delegate construction remain deferred; stall/front door lookup needs neither.

Implementation commit: `37788f9ac6bc1eff92c324645640fa2badd5fad3` (Vietnamese message and required coauthor).

Base and initial HEAD: `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5` on `mac/NYFa`. All base comparisons use this pin. No push, deployment, release marker, final-gate write, renderer edit or dependency install was performed. The 14 supplied fact hashes match the initial source bytes.

| Identity | SHA-256 |
| --- | --- |
| Input tar | `40c560c2502455a8da462c9f5a0205b6860ab9232fa3b24b6985409cfd3ecdec` |
| Native dependency lock (worktree and linked modules) | `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34` |
| Catalog | `0564a93316aa9cbc1b76714d2f846f8a5eff51f34f5c0d593eb15e2a5728a95d` |
| Tested source set | `2b1d710f51bd1d50e1b472f72db13a6594782b7721d699f626bad79036756780` |
| Identical red/green test | `8df6440f68a5dcff405a53512597f60c6c7309d577447d4d677eefa353cd3836` |
| World construction oracle | `37089c86a6b39e1be5b75ea477a08105f2d109a7bc0da183434d0177bf998647` |

`SHOP_GEOMETRY_DATA.provenance.sources` supplies fronts `d5ac03ca8f5b6981283e3633aa313c25d228217272465fbcb424b520320ffcb7` and cart hotspots `881a379fffb2a6a4168d61bf76c0944e03cc23c57b851f686196a9b308a7bacd`. G23 supplies layouts `1e0a00fa015ce957f0a31a695fb7a5eb668def9ea028d06f23d6acdb523f9406`. Composition checks equality with these actual producer identities, exact core zones/counts, ordinary shops schema, conflicts and the canonical stall/slot bijection. Existing admitted ring rows retain their objects and do not affect claimed core counts. D3 owner/customer points remain cell-local; exterior stall entry uses the existing hall door and retains slot/cell identity.

A0 passed with v24.22.2 / ABI 137 / darwin/arm64, native uWS and matching dependency locks. A1 passed all 7 input checks and all 21 source contracts. Adjacent tar checksum, member traversal/link rejection and extraction completed within the 60-second deadline; the old Python extractor lacked the optional filter argument on the first attempt, so the already-validated regular-file/directory extraction was retried. There was no nested evidence archive to unpack.

A2 was written before production changes. The final test bytes fail against unchanged production at the pin: real normal discovery reaches I1 readiness, real WS movement is accepted, cart purchase succeeds, and measured-sidewalk placement returns HTTP 409 `place_invalid` with geometry absent. Final dedicated command passes 6/6, no skips/TODO/cancellations, in about 67 seconds. Setup/fixture attempts are retained separately; `base-red.tap` and `final.tap` are the final identical-test comparison.

A3 evidence contains 36 HTTP responses and 9 successful command replay checks, including cart buy/place/open, stall acquire/menu/open, holder and customer interior entry, counter start, the actual registered 60-second queue scheduler, a real D7 front offer and HTTP acceptance. Two replays per successful command preserve semantic responses, wallet rows and command receipt counts. Wrong-actor offer acceptance, unknown doors, conflicting receipt intent and disposed-provider placement fail closed; failed replays create no debit/command receipt. The geometry audit compares 793 samples and every road construction statement/option with `realRoads()`. It covers asphalt, rounded intersections, gaps, water/decks, elevated ways, outside core, all 586 door exclusions and nonfinite/malformed queries. Zero builds at registration/stall lookup and unbuilt stop; exactly one stable net/delegate construction after a valid spatial query; stop leaves zero timers.

Prerequisites are explicit and complete before capture: three real guest accounts with distinct devices, bounded funds through the existing ledger in at most 1,500,000 credits, legacy job rank level 7 for two actors, saved land spawns followed by real WS STATE/Validator acceptance, and one tea recipe's three stamps through the existing G16 confirmation authority. No holder, queue, offer, task, geometry or provider result is fabricated. The test labels its Date-only clock and 1,000 ms steps between HTTP requests. Date is fixed within each transaction because the existing interior callback timestamps after database awaits; WS validation and the real scheduler interval retain their real clocks. This is an integration fixture, not a claim that the pre-existing timestamp boundary has been repaired. Fixture clocks/funds are absent from production. The narrow synchronous bridge import aliases use shipped library bytes and are deregistered immediately; no renderer/world module is evaluated in production. Existing explicit feature-list callers retain the legacy table fallback; normal discovery always provides the live catalog first.

A4 selected `full=false`, 562 of 1,388 files. The required JSON selection exited 0. The required 1,800-second run exited 124 after completing the first four groups (347 files) and starting the server group. The unchanged official selector `runTests` export then completed exactly the original 215 server files: no selected path was dropped, and the full suite was never run. A rejected CLI continuation would have expanded the server selection from 215 to 241; it was stopped and replaced with the exact-list continuation. Its logs, validation rejection and owned-process cleanup are retained. The original run needed cleanup of its own detached I1e fixture helpers after their Linux `/proc` assertion failed. Process identity/ancestry/start-time checks and every cleanup action are recorded.

The literal completed continuation line is:

```text
TEST_SELECT pass=1606 fail=16 files=215 ms=1527049 skip=5
```

This line describes the 215-file continuation, not a fabricated aggregate. Across the five completed original groups the raw counts were 5,987 pass, 37 fail and 11 pre-existing skips, including parent subtest failures. The six NX151 tests also passed in that server group. Fifteen failing files reproduce on the pinned base on this Mac (`base/env` below). The remaining two failures in NX112 required tracked Git source bytes; both pass after the implementation commit (exit 0, about 81 seconds). No unrelated test or production code was changed to silence inherited failures. The initial deadline and rejected expansion remain visible operational limitations; all 562 originally selected files nevertheless completed.

Exact failing cases were compared with bounded per-file commands on both candidate and pristine pinned production. `exact-comparison-candidate-runs.json` and `exact-comparison-base-runs.json` retain argument arrays, CWD, exits, deadlines, logs and supervision actions. The temporary base comparison removed only this job's new paths and restored the original shop feature; `comparison-base-restored.json` and `final-source-identity.json` verify all tested source bytes were restored. Raw logs/reporter JSON are retained. Comparison ignores only identified ephemeral process IDs, local HTTP ports and temporary fixture paths. NX83 additionally compares the same assertion context, issues, child exit and child test inventory while retaining differing timing/resource/path telemetry. G17b is intermittent: bounded full-file base repeats reproduce the originally failing night cases with identical errors except the local HTTP port, including the same three zero-size SVG `use` rectangles; parent failure counts vary. These details are in `g17b-exact-base-proof.json` and `base-comparison-summary.json`.

| Selected failing file | Classification and pinned-base cause |
| --- | --- |
| `server/test/i1a_economy.test.js` | base/env: unavailable `/work/i1a-restart` fixture path |
| `server/test/i1e_internal.test.js` | base/env: Linux `/proc/self/task/<pid>/children` absent |
| `server/test/nx102_route_census.test.js` | base/env: same six unclassified photo/tour service work route assertions |
| `server/test/nx112_u18_cohort.test.js` | Resolved: both exact cases pass after committing the required source inventory |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: same two handler observability assertions and `child-rss-ceiling` |
| `server/test/nx91_lifecycle.test.js` | base/env: same pre-existing photo/tour provider inventory difference |
| `server/test/nxwg_work.test.js` | base/env: same repair route inventory difference |
| `server/test/ops_static.test.js` | base/env: existing `js/i18n_weather.js` image allowlist omission |
| `tests/i18n/nx131_js_scan.test.mjs` | base/env: same actual JS inventory ratchet assertion |
| `tests/pages/build_pages.test.mjs` | base/env: same unresolved act3d source-context diagnostics and dry-run refusal expectation |
| `tests/pages/glb_parts.test.mjs` | base/env: same existing HEAD plan/source-context diagnostics |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env: same event append/lifetime barrier assertions; child inventories/exits match |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | base/env: intermittent unchanged SVG sprite bounding rectangles in flag-off parity |
| `tests/v2/i1e_activation.test.mjs` | base/env: same Linux-only process supervision assertion and cleanup failure |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: same two unsupported Darwin/Linux supervisor results |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: same NX08 session startup before-hook failure for eight cases |

The selected Pages test invokes a local `stub_wrangler.mjs` with `--dry-run`; this is test fixture execution, with no real deployment or release. The report preserves the original failures rather than claiming the selected suite is green.

A5 passed all 21 source REQUIRES, all nine Provides expressions, the 7-path changed/untracked allowlist, diff statistics, and every changed-file brand check through the repository's `scanBrandText`, `brandHits` and validated allowlist. The behavior test exercises every provided export/port. The brand scan initially matched the spelled-out input/path count in this report; using the numeric count resolved it without changing the allowlist (`a5-report-wording-attempt.log`). Final `git diff --check` passes. All 18 captured source hashes match both the dedicated and selected route evidence, including the byte-identical red/green regression. Protected source/data, package/lock, registry, main, APIs, interiors and generated geometry remain unchanged. Diagnostic/GPU/visual/performance acceptance is N/A for this server-only change.

Commands below use `INPUT=/Users/macstudio/hp-world-work/jobs-out/NYFa/NYFa-in`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NYFa` and `BASE=2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5`, with pipe failure propagation. Full argument arrays for every focused comparison are in the comparison manifests.

| Gate and exact command | Exit and evidence under OUT |
| --- | --- |
| A0: `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | 0; `a0.log`, `a0.json` |
| A1: `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | 0; `a1-inputs.log`, `input-verification.json` |
| A1: `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | 0; `a1-requires.log`, `facts-verification.json` |
| A2 base: `node "$INPUT/deadline.mjs" 1200 node --test --test-concurrency=1 server/test/nx151_shop_world.test.js` | 1 as required; six missing-behavior failures, no skip/TODO; `base-red.tap`, `base-red-exit.json`, `base-red-evidence.json`, `base-test.sha256` |
| A2 final: identical command and test bytes | 0; 6/6 pass, 0 skip/TODO; `final.tap`, `final.exit`, `final-evidence.json`, `final-evidence-summary.json` |
| A4 select: `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5 --json --no-cache` | 0, full=false; `test-select.json`, `selection-summary.json` |
| A4 required run: `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5 --run --no-cache` | 124 deadline; `selector-run.log`, `selector-run.exit`, `completed-selector-groups.json` |
| A4 exact continuation: official selector `runTests` with the asserted original 215 server paths | 1 from recorded inherited failures; `selector-server-exact.log`, `selector-server-exact.exit`, `selected-server-files.txt`, `selector-completion.json`, `resume-source-identity.json` |
| Exact failures: `python3 "$OUT/compare-selected.py" candidate` and `python3 "$OUT/compare-selected.py" base` | supervisors 0; each test's exit retained; `exact-comparison-*-runs.json`, candidate/base reporter JSON and logs |
| Additional bounded G17b full-file comparisons: `node "$INPUT/deadline.mjs" 120 python3 "$OUT/compare-g17b-full.py" both` and retained repeat scripts | supervisors 0; intermittent individual exits 0/1 retained; `g17b-exact-base-proof.json` |
| NX112 committed-source rerun: `node "$INPUT/deadline.mjs" 150 node --test --test-concurrency=1 '--test-name-pattern=^NX112: (?:real minor/adult cohort|the real capture rejects)' --test-reporter=spec --test-reporter-destination=stdout --test-reporter="$OUT/exact_reporter.mjs" --test-reporter-destination="$OUT/postcommit__server__test__nx112_u18_cohort.test.js.json" test/nx112_u18_cohort.test.js` (CWD `server`) | 0; `nx112-postcommit-result.json`, `postcommit__server__test__nx112_u18_cohort.test.js.log/.json` |
| A5: `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | 0; `a5-final.log`, `a5-final.exit` |
| Final whitespace/scope/commit/source checks | 0; `diff-check.log`, `final-audit.json`, `final-source-identity.json` |

The final self-review is `OUT/self_review.md`, mapping each TASK and A0–A5 requirement to its command and evidence. No task requirement remains open. The final report is copied byte-for-byte to `OUT/NYFa_REPORT.md`.

Separate image follow-up: `server/Dockerfile.dockerignore` omits `js/v2/`, `content/v2/`, `js/roadnet.js`, `js/roadmarks.js`, `js/sidewalks.js`, `js/bridges.js`, `js/roadgraph.js` and `js/interior/`. The bridge dependency also requires the shipped library modules. This job does not repair the image or claim image readiness. Only the orchestrator may issue the later readiness marker.

Append-ready lesson for KNOWLEDGE (kept read-only here): a server adapter for the existing shop geometry must build the trimmed core road net before constructing its delegate, since that delegate captures the net and performs eager audits. Defer both constructions together. Resolve stalls with G23's canonical lot/slot map and hall door; local station coordinates are not exterior doors. Pin producer source identities and keep the ordinary catalog schema separate from occupancy areas and geometry details.

STATUS: GO
