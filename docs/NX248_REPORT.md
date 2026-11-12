# NX248 — monotonic puddle timestamp adapters

STATUS: NO-GO: A5 required selector and continuation timed out before completing selected tests. The new/focused adapter tests pass. Selected base/env modes and the resolved telemetry flake are detailed below.

Base and initial HEAD: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`; branch: `mac/NX248`; initial working tree clean. Native validation: darwin/arm64, Node v24.22.2. Start 2026-11-12 11:47:50 UTC; feature stop 13:22:50 UTC; hard stop 14:37:50 UTC. Runtime changes finished before the feature deadline. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX248`.

## Root cause and change

Both adapters clamped a negative delta to zero but still replaced their last timestamp with the backwards value. Full puddles followed by dry samples at 1000, 1010, 1005, 1010 therefore lost the same five seconds twice: saved fill 0.9933333333333333 became 0.99 on BASE in both real factories.

Each adapter now rejects non-finite timestamps with RangeError before reading a sample or changing its baseline, state or uniforms. The first finite timestamp supplies a zero-second baseline. Later backwards/equal times integrate zero; only a timestamp at least as large as the accepted mark can replace it. Normal positive elapsed time and every fill/drain curve remain unchanged.

The legacy finite clamp now matches the existing XB4 convention: non-finite rain/wetness becomes zero. Direct update(dt) still maps non-finite/negative dt to zero elapsed while applying samples. Bound legacy calls return XB4 state without calling its update; finite delegated timestamps maintain the local baseline so unbinding cannot replay delegated elapsed time. State fields, global falsy setter behavior, uniform identities, boot fill, drizzle cap and humid sheen are preserved. No new production import or shared clock module was added.

## Source identity and exact counts

Final validated source (the containing commit identifies the final Git snapshot; its ID is recorded in self_review.md):

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `js/gfx/weather/wetness.js` | 2421 | `c97f7d0cdcf578e751c124039d74f9c762cd943d996527533121cf3fe423e7b1` |
| `js/gfx/surfaces/wet_input.js` | 2003 | `d0bc8463b7628da6e74bbf609f9b279918b84751e45aa16cb23784c712958601` |
| `tests/gfx_nx248_wet_clock.test.mjs` | 14866 | `c3e7167d34c70e44a46a3388e7421751b035b938af4cfef2b443e85d319460d6` |

Pinned BASE production sources:

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `js/gfx/weather/wetness.js` | 2202 | `25b92c2c55d65a222166ca1cf55c498a5d413f924a12b6c529f6adfaf9431a65` |
| `js/gfx/surfaces/wet_input.js` | 1773 | `4e2554ce4c75bf7eb2ec583e31046d7e1581f275a2176ab7fb808fe41dc84c10` |

Production totals: 3,975 -> 4,424 bytes (+449); 16 added and three removed runtime lines. Two production files changed. New test: 324 lines, 24 real-factory tests. The report is the fourth and final WRITE_SET path; exact final four-file hashes, bytes and diff stat are in scope-brands.json. Every protected census, neighbour test, guidance file and i18n baseline checked against BASE remains byte-identical.

The deterministic evidence uses both actual factories, not a substitute integrator. It checks the same rollback/recovery, first/equal/backwards, rejection, long-pause, rain/dry/drizzle and mixed-update tables at 1e-12 analytical tolerance. There are 20 explicit non-finite timestamp rejection assertions, exact invalid-state/uniform snapshots, zero sample reads during rejection, all four XB4 uniform identities, 11 finite weather values per factory and both precipitation alias rules. Binding spies observe exactly one owner integration across direct delegated reads and bind/unbind, and exactly two owner integrations across two material hooks at two rendered timestamps. Two materials at the same timestamp add zero integrations. The material clock is controlled inside the test and restored in finally; global inputs and binding are restored in finally.

## TASK and A0–A6

| Gate | Result | Evidence |
| --- | --- | --- |
| TASK 1 | PASS: zero first interval, monotonic accepted mark, atomic RangeError, positive real seconds unchanged | final.tap; new test timestamp tables |
| TASK 2 | PASS: read-only global XB4 binding; delegated baseline retained; two materials; state/uniform/caller contracts | final.tap; neighbours.tap |
| TASK 3 | PASS: finite clamp, no non-finite factory state/uniforms; direct dt policy, finite curves, boot and sheen | final.tap; gfx_xb4d_state and gfx_surfaces in neighbours.tap |
| TASK 4 | PASS: same real-factory tables, exact snapshots/delegation counts, 1e-12 arithmetic | 24/24 new tests, zero failure/cancellation/skip/TODO |
| A0 | PASS: CLAUDE.md and relevant KNOWLEDGE.md E10/XB4d/XB4H/XB4HFU/XB4HFUFU guidance read; APPROACH_NX248.md absent; six source contracts checked with JS RegExp m on pinned BASE | job-start.json; requires.json; a0-source-gate.log |
| A1 | PASS: four pre-edit BASE/current path/export/caller and census/enumeration searches; no denied enumeration edit needed | census.txt; a1-census.log |
| A2 | PASS: test written first; unchanged production red then final green | base-red.tap: 10 pass/14 fail; final.tap: 24 pass/0 fail, both 0 skip/TODO |
| A3 | PASS: unchanged assertions in all five required neighbour files | neighbours.tap: 38/38, 0 skip/TODO; nx225-census.tap: 5/5 |
| A4 | PASS with base/env advisory diag: identical bounded command fails the zero-JS-error invariant on existing resource 404s; water BFS required and green | diag.log; diag-base.log; diag-comparison.json; waterbfs-evidence.log; water_debug.png |
| A5 | FAIL: full=false inspected; required run hit its bound; continuation covers 376/477 unique selected files | selection.json; selected.log; selected-continuation.log; coverage.json; comparisons/; classification.json |
| A6 | PASS: all six contracts/three Provides, syntax, allowed changed/untracked paths, protected hashes, diff, validated allowlist scan, zero Vietnamese JS findings | provides-final.json; scope-brands.json; a6-scope-brands-final.log; self_review.md |

The two dependency admission log gates were checked upstream as specified. The Mac rechecked source contracts; it did not read or synthesize final_gate.log. Provides behavior is covered by both factory tables plus global binding replacement/falsy unbinding tests. The xb4d js-only weather-import census remains green without a new import path outside its authorised files. The new test has zero E10 rule hits and needs no CENSUS_ALLOW entry. No census, fixture row, snapshot, allowlist, design number, flag, asset or generated map file was edited.

## Commands and results

`dl` denotes the supplied local Node deadline helper. Every bounded acceptance command and exit is retained in commands.jsonl; helper sources remain under the evidence root. No full suite was run.

`dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx248_wet_clock.test.mjs`: unchanged production exit 1 (10 pass/14 behavioral failures); implementation exit 0 (24 pass). Both first red cases report saved fill 0.9933333333333333 versus actual 0.99, not an environment/timeout/skip failure.

`dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/e10_hermetic_census.test.mjs tests/gfx_xb4d_state.test.mjs tests/gfx_xb4h_patches.test.mjs tests/gfx_surfaces.test.mjs tests/gfx_xb4d_contract.test.mjs`: exit 0, 38 pass. Additional read-only NX225 census run: exit 0, 5 pass.

`dl 180 node --import ./tests/net/register.mjs tools/waterbfs.mjs`: exit 0, five destinations reachable. The evidence run sets HPW_DEBUG_DIR to the output directory. PNG evidence is exactly 1,373 x 790, 30,390 bytes; it is a Node BFS debug artifact, not a render-quality measurement.

`dl 600 node tools/diag.mjs --port 58033 --quality lite --software`: exit 1 on candidate and detached BASE. Both reach tier 1 with a CPU SwiftShader renderer and zero traffic invariant violations. Candidate records 7 console 404 errors; BASE records six. These are the same failing zero-JS-error invariant, with exact counts retained rather than asserted equal. Full renderer text, resolved preinstalled Chromium/Playwright paths and source hashes are retained in diag-comparison.json and the owned-server metadata. Port 58033 is owned sequentially by candidate PID 6089 and BASE PID 93097; both servers close in finally. The initial diagnostic attempt was interrupted to add explicit external-network blocking and is retained separately in diag-initial.log; it is not acceptance evidence. No screenshot, photometric, frame-rate or hardware-GPU claim is made.

`dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache`: exit 0, selected 477/1479, full=false. Then `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache` ran before committing. Literal output:

```
TEST_SELECT completion line unavailable: required selector exit 124; continuation exit 124.
```

The first selector attempt timed out after a broad loader hook in the validation guard interfered with plain Node test startup. The hook was scoped to its native viewport process; named BASE probes pass with the corrected guard. That failed harness attempt is retained in selected-initial.log and is not used as baseline acceptance evidence. The corrected exact required selector ran all non-server groups but also reached its 3,600-second bound during server execution. No elapsed-time assertion was weakened. The continuation uses the selector's unchanged exported runTests with only the remaining selected server files, including the last observed file and both earlier server failures: 103 files, full=false. Coverage is the union of 254 completed non-server files, the 122-file server prefix and that continuation, with duplicates removed; coverage.json records the exact result. Neither bounded run emitted a literal TEST_SELECT completion line. This required output is unavailable; no aggregate was synthesized. The continuation also reached its 1,200-second bound during server/test/v2_g0d_furniture_kind.test.js. That file is partial; voice_gateway, workers, world_v2_bench, world_v2_buy, world_v2_http and world_v2_scheduler remain uncompleted. Coverage.json conservatively counts only groups/prefixes proven complete, not the partial continuation. This is an unresolved A5 requirement and forbids GO.

A CPU-only process guard blocks prohibited native-GPU browser/lease requests before allocation; native viewport assertions remain selected and fail explicitly on both trees. Other selected assertions are unchanged. I1e finished every assertion but leaked two detached interval fixture processes after its Linux /proc cleanup failed. Their exact PID/PPID/PGID ownership was verified, only those groups were stopped, and selection continued with its failure intact. The identical procedure is applied to I1e base/candidate comparisons. Evidence: i1e-selected-leak-cleanup.json and comparison *.leak-cleanup.json files. No selection entry or assertion was removed or weakened. Selected execution remains incomplete as recorded above.

## Selected failures classified as base/env

Each row uses the unchanged test file on an actual detached pinned BASE checkout. BASE counts are pass/fail/skip; candidate counts are retained selected failure events, not invented replay totals. Exact commands, events, diagnostics and assertion locations remain in comparisons/. The queue telemetry case is FLAKE, with three focused passes on each tree; it is not claimed to have failed on BASE. NX87 ps-sampling failures share the same supervisor callback, while affected parameter names/counts vary; that variation is explicit in classification.json.

| Unchanged test file | BASE | Candidate diagnostic events retained | Failing invariant / replay result |
| --- | ---: | ---: | --- |
| `server/test/nxzcap_port_room.test.js` | 0/1/0 | selected: 0 failure events | BASE reproduces the same near-cap receipt assertion at line 182: 2 !== 0. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3/0 | selected: 0 failure events | BASE reproduces the asynchronous-handler observation false/true assertion; its separate child-RSS ceiling and differing case counts are retained, not treated as identical extra candidate failures. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 12/1/0 | selected: 1 failure events | BASE reproduces the same 206449-byte dispatch digest mismatch (c665cb47... versus 8344fb6b...). |
| `tests/j12b_spots.test.mjs` | 3/1/0 | selected: 1 failure events | BASE reproduces the same generated checked-in output digest mismatch. |
| `tests/nx80_queue_fixture_isolation.test.mjs` | 8/0/0 | selected: 1 failure events | Transient outer telemetry failure; inner queue TAP passes. Two full BASE runs pass 8/8; exact failing case then passes three BASE and three candidate replays. Classified FLAKE under the read project guidance; not claimed to have failed on BASE. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | selected: 4 failure events | Same four Linux prctl/subreaper failures on darwin. |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 37/2/0 | selected: 26 failure events | Same supervisor callback fails its one-second ps -axo probe on BASE and candidate. Affected permission-contract parameter cases/counts vary with sampling load: BASE witness A1.md, candidate E6.md and later cases; this is not an assertion that every parameter case failed identically. |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0/2/0 | selected: 2 failure events | Same two native GPU lease requests refused by the CPU-only job guard before allocation. |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 93/3/0 | selected: 2 failure events | Same two day viewport flag-off CSS/DOM parity mismatches and parent failure. |
| `tests/v2/g9_phone.test.mjs` | 3/1/0 | selected: 1 failure events | Same real native-browser launch request refused under the CPU-only job constraint. |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | selected: 1 failure events | Same ENOENT scandir /proc in detached-child cleanup; owned leaked interval groups closed only after all assertions completed. |
| `tests/v2/nx07_migration_scope.test.mjs` | 0/3/0 | selected: 3 failure events | Same unsupported-darwin Linux /proc/prctl supervisor contract and forward-mutation timeout/cancellation. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | selected: 4 failure events | Same Linux-only supervisor/startup ownership requirements on darwin. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8/0 | selected: 8 failure events | Same NX08 native-session startup failure under the CPU-only guard; before hook prevents the eight fixture cases. |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | selected: 2 failure events | Same plan/release refusal from existing source-context findings in unchanged activity/text modules; both original assertions remain intact. |
| `tests/pages/glb_parts.test.mjs` | 9/1/0 | selected: 1 failure events | Same source-context refusal list from unchanged activity/text modules. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1/3/0 | selected: 3 failure events | Same incomplete append-barrier/helper-lifetime observations and interruption assertion; inner build TAP passes in both trees. |
| `tests/i18n/nx131_js_scan.test.mjs` | 12/1/0 | selected: 1 failure events | Same repository-wide reviewed-baseline coverage assertion fails on BASE. Both changed JS owners independently retain zero Vietnamese findings. |
| `server/test/i1a_economy.test.js` | 6/1/0 | selected: 0 failure events | Same ENOENT mkdtemp Linux-only /work/i1a-restart path on this Mac. |
| `server/test/i1e_internal.test.js` | 6/1/0 | selected: 0 failure events | Same rejected-options/startup cleanup failure on BASE. |

The temporary detached worktree and its links to existing dependencies are removed after comparisons. No dependency was installed or downloaded. The retained failure modes stay failures for Linux CI/owners to re-run. The interrupted server runner did not emit its end-of-run diagnostic summary, so zero retained diagnostic events in a server row does not mean the file passed. All required new/changed adapter tests pass. Coverage/unresolved status is retained in coverage.json.

## Scope and final review

Exactly four authorised files are committed on mac/NX248. Changed code/test files are scanned with scanBrandText and the validated existing allowlist; report prose uses brandHits. There are zero changed-file brand hits, zero new Vietnamese JS literals, no new production imports and no denied-path changes. KNOWLEDGE.md remains read-only; the append-ready lesson follows. The final checklist maps every TASK and A0–A6 item to its command and evidence in self_review.md, including commit, report parity and temporary-worktree cleanup. No push, deploy or release was performed.

## NX248 (2026-11-12)

Absolute timestamp adapters must retain the highest accepted finite timestamp across rollback; clamping only the delta still replays time on recovery. Validate timestamps before sample reads and boot/state/uniform writes. Keep direct elapsed-time updates on their separate zero-elapsed policy. A read-only delegated adapter must still accept valid timestamps into its own monotonic baseline, so unbinding does not replay elapsed time already owned by the rendered state. Test both real factories with the same timeline and exact rejection snapshots; spy on the state owner to catch double integration across multiple materials.

STATUS: NO-GO: A5 required selector and continuation timed out before completing selected tests
