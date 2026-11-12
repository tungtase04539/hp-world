# NX280: material-pool RGBA copy cleanup

Date: 2026-11-12. Branch: `mac/NX280`. Pre-edit HEAD / pinned base: `1a577891ce34d4a40343cc5f864b4ae3137e0533`.

Each per-mip RGBA DataTexture now has a try/finally lifetime around copyTextureToTexture. The existing source !== src guard disposes only the temporary wrapper. Renderer errors propagate. Queue removal, original-source disposal, CPU release and the successful-upload count remain after complete upload success.

Only two existing runtime statements changed. All other runtime bytes, literals, imports, arguments, r186 array/sRGB guard, texture/table formats, budgets, leases and existing error strings are unchanged. No new runtime module or caller dependency was added.

## Evidence and timing

Worktree: `/Users/macstudio/hp-world-work/macq/wt/NX280`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX280` (OUT below). Native darwin/arm64, Node v24.22.2, preinstalled dependencies only, no attachments. First clock probe 14:20:44 UTC; metadata capture 14:21:15.050 UTC; feature work frozen by 14:27:58 UTC, before T+90. Long commands used OUT/deadline.mjs. No full suite was run.

## TASK and A0-A6 verdicts

| Item | Verdict | Command / exit / evidence |
| --- | --- | --- |
| TASK 1: temporary disposed exactly once, source never disposed at copy boundary | PASS | final.tap, 24/24; RGBA disposal counts and BC7 no-wrapper controls |
| TASK 2: failed queue/source retained, normal retry and CPU release unchanged | PASS | Exact pending counts, original array identities/bytes, later tick counts and source disposal assertions |
| TASK 3: first/middle/last mip, repeat failures, compressed/CPU/token/discard controls | PASS | 24 deterministic cases, both releaseCpuAfterUpload settings; error identity checked, no same-tick retry |
| TASK 4: guard/formats/budgets/leases/errors | PASS | runtime-audit.json proves the candidate equals base with only the two copy/cleanup statements replaced |
| A0: instructions, contracts and fingerprints | PASS local checks; log admission delegated | CLAUDE.md and relevant KNOWLEDGE.md read; APPROACH_NX280.md / AGENTS.md absent. 5 REQUIRES + 2 Provides regexes pass on base/final with JS RegExp(m). a0-contracts.json |
| A1: caller/census search | PASS | dl 60 git grep at pinned BASE, exit 0: 11 supplied hits exact; 16 unrelated tick homonyms classified read-only. caller-census.txt, caller-classification.json |
| A2: failing-first / identical green command | PASS | dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx280_pool_copy_cleanup.test.mjs; base-red.tap exit 1, final.tap exit 0 |
| A3: unchanged mandatory regressions | PASS | dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_x0epubf_fallback.test.mjs tests/gfx_xb3_pool.test.mjs; exit 0, 15/15 |
| A4: selected plan, before commit | PASS coverage; inherited failures retained | Two exact dl 1800 selector --run --no-cache attempts exited 124. Completed groups were retained; unchanged runner exports resumed every remaining file. All 555 selected files covered; full=false. See coverage details below |
| A5: software diagnostic / water traversal | PASS required traversal; diagnostic base/env advisory | dl 930 node OUT/serve-diag.mjs ROOT EVIDENCE invokes unchanged diag --software --quality lite with 900-second child deadline, loopback port 0, finally cleanup. Candidate/base exit 1: identical 7 404 errors and zero traffic violations. dl 180 node tools/waterbfs.mjs exit 0, 5/5 reachable |
| A6: contracts, scope, brands, i18n and census | PASS deliverable checks; inherited i18n retained | Brand CLI exit 0: 0 hits / 77 allowed / 0 stale / 918 runtime files; allowlist 60 entries validates. i18n candidate/base exit 1, byte-identical 9600 findings. Staged E10 census exit 0, 3/3. final-audit-precommit.json / final-audit-committed.json |

Trusted depsd owns the external merge-log admission. No final_gate.log exists in this checkout, and no marker was generated or independently claimed verified. Dispatcher planning evidence: line 3485, XB3RFU, 7feb2437, 18:19. Local base refs were not used for diffs.

## Red / green and numeric gates

| Gate | Result |
| --- | --- |
| Required 4x4 RGBA32 / 64-byte probe | On copy error: temporary disposals 1, original disposals 0, pending 1, pending bytes 64. Retry succeeds and only then disposes/releases source |
| Unchanged production red | 24 tests: 13 pass / 11 behavioural failures, all 0 !== 1 temporary-disposal assertions; 0 cancelled/skips/TODO |
| Detached pinned-base red | Identical 13/11 result; test file unchanged |
| Final new test | 24 pass / 0 fail / 0 cancelled / 0 skipped / 0 TODO |
| Mandatory graphics regressions | 15 pass / 0 fail / 0 skipped / 0 TODO; retry and both vendor guards unchanged |
| Staged hermetic census | 3 pass / 0 fail |
| Requires / Provides | 7/7 regex checks; createPool and all eight writeLayerTable rows tested by behaviour |

The 24 cases include 12 format/mip/release combinations, 2 repeated-failure cases, 4 useTokens/dispose controls, 4 CPU layer-update controls, the required minimal probe and the table behaviour case. Destination layer bytes, copy arguments, queue order, slot identities and retained source buffers use exact assertions; no timing tolerance.

## Selected coverage and raw result lines

Both original exact commands used `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache` under dl 1800. JSON was inspected first: full=false, 555/1508. Adding the report kept the same 555 files. Both exact attempts timed out; their raw output remains in selector-run.log and selector-retry.log.

The completed root/v2 groups cover 286 files. The unchanged runner runTests/planRuns/loadSerial exports resumed Pages/other and serial server batches. Server work was partitioned into disjoint batches, each retaining its original loader, cwd and per-process test-concurrency=1. Interrupted serial batches use the Node active-file marker and unchanged explicit sorted file order as a completed-prefix checkpoint; every active/later file was rerun. No assertion, threshold, skip or runtime source was changed. Every original file is covered exactly once in the final coverage accounting; repeated/interrupted attempts are not counted as completed batches.

selection-coverage.json, server-chunk-*.json, server-tail-*.json, server-last.json and selector-final-summary.json retain the file lists, settings and checkpoints. Missing aggregate counts for serial prefixes are not invented. Raw completed-run TEST_SELECT lines:

```text
TEST_SELECT pass=383 fail=1 files=76 ms=598790
TEST_SELECT pass=699 fail=0 files=76 ms=547271 skip=3
TEST_SELECT pass=93 fail=0 files=6 ms=66864
TEST_SELECT pass=104 fail=0 files=6 ms=100390
TEST_SELECT pass=68 fail=0 files=5 ms=42973
TEST_SELECT pass=16 fail=0 files=2 ms=37918
```

Selected failures occur in 22 read-only files; all are in unchanged code. Base/environment reproductions and the resource-sensitive NX140 limit are recorded below; inherited-final.json maps each file to its pinned-base reproduction. The interruption status of superseded batches is recorded separately. Linux CI can rerun the original serial plan after merge.

## Inherited findings and limits

- Exact error bodies match for the deterministic Node failures after normalizing checkout prefixes and disposable fixture identifiers (combined-base-comparisons.json). Linux /proc, prctl and /work assumptions fail on this host. Provenance/generation and geometry/yield assertions also fail on unchanged base.
- G17b snapshot race reproduces on base in day/night variants: SVG use bounds alternate between 0 and 18. The failed snapshot invariant matches; full vector/timing payloads are not byte-identical.
- World-cache cases observe missing horizon 404s on both checkouts; all candidate missing asset paths are absent from both trees. Base T3 also misses its first post_frames 15000 ms deadline. browser-failure-compare.json retains that extra failure; no phase-equivalence claim is made.
- Explicit A5 software diag is separate: both checkouts have the same 7 console 404s, 74 vehicles, 36 walkers and zero traffic violations. Both OS-assigned loopback servers and browsers closed (diag-*.cleanup.json). Only one software browser ran at a time. No GPU/performance/look/phone/Gate B certificate is claimed.
- i18n logs are byte-identical: 9600 findings / 918 owner files, SHA-256 d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671. No localized literal or baseline changed.
- Known failed watchdog/I1e fixtures left live handles; only job-owned failed processes were reaped after their assertions completed, with failures retained. Cleanup logs are under OUT. Detached base dependencies were linked to the same preinstalled packages; no installation occurred.
- Prefix-only failure progress has no final candidate stack summary. Source-specific base checks reproduce the same named Linux-path/diagnostic failures; the limitation is explicit in inherited-final.json.

Base reproduction files:
- `server/test/i1a_economy.test.js` → `server-i1-base.tap`
- `server/test/i1e_internal.test.js` → `server-i1-base.tap`
- `server/test/nx140_gateway_seq_fuzz.test.js` → `nx140-base.tap`
- `tests/a10_lm_night.test.mjs` → `a10-base.tap`
- `tests/fix2fu_watchdog.test.mjs` → `watchdog-base.tap`
- `tests/gfx_xb2c_health_world_t1.test.mjs` → `selected-browser-base.tap`
- `tests/gfx_xb2c_health_world_t3.test.mjs` → `selected-browser-base.tap`
- `tests/gfx_xb5b5_contract.test.mjs` → `xb5b5-base.tap`
- `tests/gfx_xb5bsl_slices.test.mjs` → `selected-node-base.tap`
- `tests/i18n/nx131_js_scan.test.mjs` → `nx131-base.tap`
- `tests/nx86_mackit_negative_fixture.test.mjs` → `selected-node-base.tap`
- `tests/pages/build_pages.test.mjs` → `pages-selected-base.tap`
- `tests/pages/glb_parts.test.mjs` → `glb-parts-base.tap`
- `tests/pages/nx83_release_fixture_lifetime.test.mjs` → `pages-selected-base.tap`
- `tests/v2/g16a_ingestion.test.mjs` → `g16a-base.tap`
- `tests/v2/g17b_cups_tab_dom.test.mjs` → `g17b-base-repeat-2.tap`
- `tests/v2/i1e_activation.test.mjs` → `i1e-base.tap`
- `tests/v2/nx07_migration_scope.test.mjs` → `nx07-base-matched-deps.tap`
- `tests/v2/nx46_so_release_metadata.test.mjs` → `v2-selected-base.tap`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` → `v2-selected-base.tap`
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` → `v2-selected-base.tap`
- `tests/world1_ridge_dragons.test.mjs` → `world1-base.tap`

- NX140 injection-detection failures reproduce on base. Its seeded sequence case passed on isolated base but fails on isolated candidate with child-rss-ceiling (the unchanged backend benchmark 1 GiB resource limit). This unmatched resource result is retained in nx140-candidate-isolated.tap; it is not claimed reproduced or passed. The only changed runtime module is the browser material pool; no server runtime source changed. GO applies to the requested pool deliverable and its 24 new / 15 mandatory passing graphics tests, not to a green overall selected run.

## Scope, hashes and self-review

Only js/gfx/materials/pool.js, tests/gfx_nx280_pool_copy_cleanup.test.mjs and this report are committed. The OUT report is identical. Knowledge, read-only callers/fixtures, texture system, library, statistics, packages/locks/pins, assets, world/server/UI and other systems remain unchanged. Activities, Board API v1 and fishing/kite holds are preserved. No new runtime routes, wires, events, catalogue/entitlement/content rows, arguments/imports or sibling dependencies. All 918 runtime files remain. New fixtures are self-made and contain no authored labels/assets.

| File | SHA-256 |
| --- | --- |
| pool.js base | dda4d63ff6238f0ce91981d6a58cd9f7bfcccf859e1c4037c449902d004b4217 |
| pool.js final | 7a4acfdb93d90f05e1f3e35d4773b6563cbb5caee4415953685318b9a820399a |
| New test, red/green unchanged | 401e440e4d2fe30b7b5fd2ff9c0f04bf662c33facd1a2d9b072162fffa638889 |
| gfx_x0epubf_fallback unchanged | 7cffe8b609df529b289efc672e066d0ef9a5a8e6b7594fec4827f6a7c6686fa3 |
| gfx_xb3_pool unchanged | 810aed1466a74aa18da54511bd376c5cc73e980785f537bdfedacaa2d3b9474d |
| KNOWLEDGE.md unchanged | 69b60e27983ac57bba65679eb4020f387e31df647e45d6784d09f7be0bb8fab7 |

Complete hashes and protected-file fingerprints: initial-state.json, runtime-audit.json and final-audit-*.json. Command/exit sidecars retain exact invocations. Detached base checkout is removed after validation. Final item-by-item TASK/A0-A6 review: OUT/self_review.md. Commit details: OUT/commit.json. No push, deployment, release, installs, secrets, auth-home access, sudo or child agents.

## NX280 (2026-11-12)

An upload adapter borrows the original mip buffer but owns its temporary texture wrapper. Give that wrapper a finally cleanup guarded by identity; keep queued-source disposal and CPU release after the complete upload succeeds. Failure probes should count both wrapper and source disposals and verify the exact retained queue head/buffers before retry.

STATUS: GO
