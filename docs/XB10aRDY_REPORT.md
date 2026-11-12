# XB10aRDY / GBRc — street-ready waits and baked plans in QA tools

BASE_SHA: af4a3f1fd73c693e81b0b4277290446dc6f9218c
CODE_COMMIT: bbf3e5f8d323ef891019a60c2cc1cbafa1f0c9b4
BRANCH: mac/GBRc
RUN_DATE: 2026-11-12
EVIDENCE_ROOT: /Users/macstudio/hp-world-work/jobs-out/GBRc
STREET_PLANS_DIR: /Users/macstudio/hp-world-work/jobs-out/GBRb/mac/plans
STREET_PLANS_MANIFEST_SHA256: ea06b42f1c1a117c776e54522e8e0e9b7c7c852e39f8b20c892f5679d63d3d9d

Acceptance is PARTIAL: the required matching GBRb plans are unavailable. The supplied manifest checksum and all 116 gzip payload hashes are correct, but two declared sources differ from this pinned checkout. Probe, golden and perf reject this input before starting a browser and retain FAILED cells. No source validation, street readiness, shader or budget gate was relaxed. No re-bake or live fallback was attempted.

The QA implementation and its new regression are committed. The final focused run passes 39 tests with zero failures, skips, cancellations or TODOs. The same final regression on the pinned base gives 16 pass / 23 fail / 0 skip: existing golden checks stay green and the new street cases fail for unsupported flags, missing queue/metadata/APIs and the old journal window. `base-red-initial.spec.log` preserves the first red run, written before implementation; `base-red.tap` is the final matching-file TAP control, and `final.tap` is green. No import/setup error is used as the regression witness.

## Implemented behavior

All three tools accept `--street-ready-ms <n>` and `--street-plans <dir>`. Decimal finite nonnegative safe integers are required; missing, duplicate, fractional, negative, infinite and malformed values are rejected. Probe/perf default to 0. Baked mode requires an explicit bound in 1..300000 ms. Probe accepts injection only in COUNTS mode and rejects combined/parity injection, preserving live P3'/combined operation. Flag-off pages receive N/A metadata and no injected query or readiness call.

Probe and perf wait after boot/configuration and after every fact-changing cell, including repeated cells. Standard-view and combined facts also pass through the wait. A completed game render lets update observe new facts before `whenSettled({timeoutMs:n})`. Boot settlement precedes the first injected fact change, preserving the captured cold origin. Session and cell `streetReady` records contain real elapsed ms, native navigation-relative ms, frame stats, source and failures. Injected success requires `source === stats.planSource === 'injected'`.

After combined settlement, the journal index is captured before returning from the wait, so transport between browser evaluations cannot discard activation events. At least three more rendered frames are observed; creates in that interval remain in `streetActivationCreates` and become a GBFXa/XB5b finding if nonempty. Activation timeouts retain the partial create window and leave ready unmarked. Only then is `ready` marked once, before the 60-second drive. Drive frame/time accounting starts after that barrier. With flag 0, the single ready mark remains immediately before the drive, without the added frame wait. Missing journal/mark or post-mark events fail the existing single programsFlat check. Raw creates, releases and warm-done events remain available; there is no sliding window. The other required combined checks remain mandatory.

Perf keeps its 1.8-second settle, 60 completed-frame windows, pins, dynamics, real clocks, ABBA ordering, cleanup and CSV schema 5. Waits occur before those measurement windows. New metadata and FAILED-cell explanations live in sidecars; failed CSV rows remain invalid with blank measurements. `perf_gate.mjs`, its schema library and `treeIdentity(root)` are unchanged. No image hook or image clock is installed for perf.

Golden adds the street queue while preserving scene → condition → camera order and all prior queues. A positive CLI bound reaches boot, warmup, shots, retries, clips and both sides of ablations. Without a positive bound, the first hook settlement uses 900000 ms for street and later settlements use 600000 ms. The other queues retain their own original 90000 ms cap; pending street cannot postpone a failed landmark, asset or sign queue. If those queues cleared at their deadline while street alone remained pending, final rendered-frame stability is bounded again after street readiness. The hook remains fetch-free and imports only shipped `../` modules. Warmup, shot, retry, clip and ablation failures are retained rather than omitted, and clip viewport cleanup runs on errors too.

Existing QA servers expose the validated bake directory at `/__street_plans__`, for confined GET/HEAD requests only. Only enabled gfx2 URLs receive `streetplans`. Before use, the existing manifest validator receives root/tree identity plus the complete declared source hashes, without changing any existing treeIdentity field. Complete manifests, required profiles, confined entry files, gzip sizes and SHA-256 hashes are mandatory. The runtime retains its decoded-plan/fact-key validation and no-fallback behavior.

## A1 and behavior evidence

`a1-exact.log` / `a1-exact.exit` record the exact requested focused command, exit 0. `final.tap` / `a1-tap.exit` record the equivalent TAP-reporter run, 39/39, exit 0. The new test file uses OUT when specified and otherwise a portable system temporary directory; all owned fixtures for this job ran under OUT and runs actual CLI callbacks, with no real GPU or timing claim. It exercises all three CLI-to-runtime paths, boot and every cell, injection URLs and boot origin, source equality, missing fact entries, raw gzip corruption, confined serving, retained failures, the ready/drive/journal order, flag-off compatibility and controlled 90/900/600/300-second deadlines. Late creates fail; activation creates remain evidence; missing marks fail. Legacy golden/parity/CSV/pin/dynamics behavior remains checked.

The earlier broader focused run is `legacy-focused.tap`: 84 pass / 0 fail / 0 skip before the additional final cases. The selector exercised those existing neighbors as well. The final A1 replay covers the later timer refinement and the additional owned cases after the selected process had loaded its first test batch.

## A2 — required plans and retained smoke failures

The manifest is complete, has 116 entries across T3/T2/T2M/T1, and its SHA matches the report exactly. All compressed hashes and sizes verify. `plans-verified.json` records every entry; `a2-inputs.log` and `a2.json` contain the summary. Matching gzip bytes do not establish matching sources:

| Source | Bake SHA-256 | Checkout SHA-256 |
| --- | --- | --- |
| `js/gfx/street/yield.js` | `7901610eaba6f83fac0eb646aec0664b2c39bdfa1ded388cb3da8357c0e8e7b0` | `34165ea1055be80c40a241439c83e20711de281fec312b979c5df480a8c6ad0f` |
| `js/lm/index.js` | `876e922aa9977c8ae5aca708867f544bce822f04e67a6b15b569cccfdcc7173c` | `adae848b33e58ab9851f89907a5ee4e2fa80056c09bee6418e5de713da5af51a` |

Both checkout sources are byte-identical to the pinned base and outside this job's write set. The plan mismatch therefore precedes this deliverable. The dependency report's STATUS: GO does not override the required exact source check.

| Required command | Exit | Retained row | Evidence |
| --- | ---: | --- | --- |
| Probe COUNTS, T1, one cell, smoke, injected, 300000 ms | 1 | C1_main_walk FAILED | probe/counts/comparison.json; probe.log |
| Golden box/phone/new, C1/main/walk, injected, 300000 ms | 1 | C1_main_walk.png FAILED | golden/new-phone/manifest.json; golden.log |
| Golden perf software, one pair, A off/B on, T1, one cell, injected, 300000 ms | 1 | B C1_main_walk FAILED, CSV schema 5 invalid row | perf/windows.json; perf/perf.csv; perf.log |
| Corrupt copied bake, probe COUNTS, same bound | 1 | C1_main_walk FAILED | corrupt-probe/counts/comparison.json; corruption.json |

Every error names the two source mismatches. The real corrupt copy also has an independently verified, same-length gzip mutation; source validation rejects it first. The owned regression separately proves the gzip-hash error with a source-matching fixture. `a2_assert.mjs` exits 0 and verifies all four retained FAILED cells, all command exits, the untouched original gzip and probe browserProcesses=0/closed=true. The real injected source, settled street/passCounts, wait success and golden per-shot street ms remain UNMEASURED. No functional success, performance, real-GPU, image-quality, budget or Gate B verdict is claimed.

## Commands and bounds

All long commands used `timeout --signal=TERM --kill-after=5s`; `bound <seconds>` below denotes that exact expansion. OUT and PLANS are the absolute paths above. Commands ran sequentially for required smoke attempts; no browser was launched by A2 because preflight failed.

```sh
bound 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10ardy_street.test.mjs tests/gfx_golden_tools.test.mjs
bound 1200 node tools/qa/gfx/xb10_probe.mjs --mode counts --final . --profiles T1 --flags gfx2=1 --limit 1 --smoke --street-plans "$PLANS" --street-ready-ms 300000 --out "$OUT/probe"
bound 1200 node tools/qa/gfx/golden.mjs --env box --tree . --render phone --label new --flags gfx2=1 --scenes C1 --conds main --cams walk --street-plans "$PLANS" --street-ready-ms 300000 --out "$OUT/golden"
bound 1200 node tools/qa/gfx/perf_gate.mjs --views golden --software --pairs 1 --a-root . --b-root . --flags-a gfx2=0 --flags-b gfx2=1 --profile T1 --tier 1 --limit 1 --street-plans "$PLANS" --street-ready-ms 300000 --out "$OUT/perf"
bound 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base af4a3f1fd73c693e81b0b4277290446dc6f9218c --json --no-cache
bound 3000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base af4a3f1fd73c693e81b0b4277290446dc6f9218c --run --no-cache
```

The corrupt-copy probe uses the same probe command with `$OUT/corrupt-plans` and `$OUT/corrupt-probe`. Base replays, input verification and scope checks have their own 60..1200-second outer bounds and recorded per-file bounds; commands/exits are retained beside their logs. No full suite ran. Final smoke replays use the smaller remaining-time bound when necessary.

## A3 — selected tests and exact-name base controls

`selector.json` has full=false and 369/1470 selected files. The JSON command exits 0. The completed full retry footer is shown when available. If the full retry also times out, the labeled eight-file continuation footer is shown instead; it is not an aggregate for 369 files:

```text
TEST_SELECT pass=38 fail=0 files=8 ms=51467
```

`selector.log` / `selector.exit` retain the first exact command, which reached its 3000-second bound (exit 124) with eight files remaining and no footer. `selector-remaining.json` records that exact tail; `selector-continuation.log` / `.exit` retain its separately bounded completion using the same exported runner and serial configuration. Its footer counts only those eight files: TEST_SELECT pass=38 fail=0 files=8 ms=51467. The exact original command was repeated on final code in `selector-retry.log` / `.exit`, with automatic cleanup only for the two base-proven fixture leaks. The full retry also reached its 3000-second cap (exit 124), so A3 has no completed aggregate footer and remains incomplete despite the separate tail completion. The literal line above comes from that full retry when present; no aggregate footer is manufactured from partial logs. Any failure is classified as inherited only after an exact-name bounded base replay with the same diagnostic. Individual case names, diagnostics and evidence live in `base-comparison.json`; the table below groups that mapping by file. The private base evidence tree uses pinned Git blobs and private metadata at the pinned SHA, with no base branch commit. CLI entry files and source inventory traversal are materialized where needed to avoid symlink main-guard/setup artifacts. An earlier J12 overlay attempt gave an output-path ENOENT; it was corrected by materializing the pinned generator, and that setup error is not the matching base witness.

| File | Failed named cases | Classification | Evidence under OUT |
| --- | ---: | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | FIXED final | `base-tests_e10_hermetic_census.test.mjs.tap` |
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env | `base-tests_fix2fu_watchdog.test.mjs.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env | `base-tests_nx86_mackit_negative_fixture.test.mjs.tap` |
| `tests/j12b_spots.test.mjs` | 1 | base/env | `base-tests_j12b_spots.test.mjs.tap` |
| `tests/v2/i1e_activation.test.mjs` | 3 | UNCONFIRMED | `base-tests_v2_i1e_activation.test.mjs.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env | `base-tests_v2_nx07_migration_scope.test.mjs.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env | `base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | base/env | `base-tests_pages_build_pages.test.mjs.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env | `base-tests_pages_glb_parts.test.mjs.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env | `base-tests_pages_nx83_release_fixture_lifetime.test.mjs.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env | `base-tests_i18n_nx131_js_scan.test.mjs.tap` |
| `server/test/i1a_economy.test.js` | 1 | base/env | `base-server_test_i1a_economy.test.js.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env | `base-server_test_i1e_internal.test.js.tap` |

The first selected run’s watchdog and I1e failures left owned loop/interval fixtures alive after their assertions had reported. Only verified descendants were stopped; the failed assertions remain counted. The watchdog's own SIGTERM handler also required /proc, so the completed watchdog test process needed a recorded SIGKILL escalation. The base replay reproduces the same /proc errors and cleanup behavior. Cleanup evidence is in `selector-fixture-cleanup.json`, `selector-watchdog-test-cleanup.json`, `watchdog-cleanup-escalation.json`, `selector-i1e-cleanup.json`, `selector-retry-cleanup.json` and the base replay records. The E10 census found a historical-Git dependency in the new regression. That own test dependency was removed in favor of the public delegation contract; A4 retains the pinned byte check. `hermetic-focused.tap` passes 42/42 including E10. Two I1 cases in the retry reported a missing external fixture path in another job; both passed the pinned-base replay, so they remain UNCONFIRMED rather than base/env. The path was not accessed or repaired. No existing test, timeout, baseline or assertion was relaxed.

## A4, scope and handoff

`a4.json` / `a4.log` verify 29 content gates and 11 Provides regexes, the write set including untracked files, source hashes and the unchanged treeIdentity span. `SPEC_RESOLVED GBRc LIVEGATE` records the supplied amendment: merged readiness/injection APIs are required; live readiness remains GBRe and is not a prerequisite here. Trusted depsd owns the NOIBO_MERGED log gates; no merge or DEPS_OK marker was invented or self-certified.

CLAUDE.md and relevant KNOWLEDGE.md entries were read. APPROACH_GBR.md and P3_STREET.md are absent from the checkout and no attachment was supplied, so this job uses the supplied binding task/amendment and existing code contracts; their unavailable sections are not claimed as independently inspected. KNOWLEDGE.md remains read-only; the append-ready lesson is below.

Only the six permitted code/test paths plus this report change. `diff-stat.txt` records `git diff --stat` against the pinned base. `a4.json` checks runtime/planner/baker/warmup/schema libraries and the existing GBFXa test byte-for-byte. Activities, chess Board v1, fishing/kite behavior, owner numbers, generated data, assets, packages/locks and budgets are untouched. No XB10_HOST.ps1, XB10h1.md or XB10bK edit occurred. Changed source uses scanBrandText with the validated existing allowlist; Markdown uses brandHits. New hits and allowlist additions are zero. No readable business name, SVG text or emoji was added. Production world/render code is unchanged, so tools/diag.mjs is N/A; A2 is the required QA-hook smoke and remains blocked.

No push, deployment, release, installation, download, credential access, privileged command or child agent was used. Temporary QA servers/contexts close in their existing ownership paths. The report in docs and `$OUT/GBRc_REPORT.md` is byte-identical. `self_review.md` maps every task and A1–A4 item to PASS/FAIL and evidence; unresolved A2 acceptance forbids GO.

Live perf handoff: `--street-ready-ms 900000`.
Injected handoff: `--street-plans <dir> --street-ready-ms 300000`.

The next input needed is a matching GBRb bake for the declared source identity. This job has not changed or rebuilt that input. Live P3'/combined still measures actual readiness and fails on its timeout; no injected result substitutes for it.

## GBRc (2026-11-12)

Capture native timing before image-clock replacement, and let a completed rendered frame expose fact changes before whenSettled. Preserve the injected boot origin before the first apply. Keep the other golden queues' 90-second deadline independent from the street deadline, including the failure path. Capture the activation journal index at settlement, retain creates during the following rendered frames, including an activation timeout, mark ready once and read events('ready') after the drive. A matching manifest checksum and all matching gzip payloads can still be stale: exact source identity is a separate mandatory gate, and a mismatch must retain FAILED cells without live fallback.

STATUS: NO-GO: GBRb plans missing
