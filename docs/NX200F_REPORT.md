# NX200F — Story reputation and personal card fix round

Pinned dispatch base: `1aa0c2629f1b0c727f3f810a8ad5045aa57296ac`.
Original NX200 delivery: `3a5589f6b862975a029853538f6a34218b183b4d`.
Merge/source SHA for this fix round: `09c5516a28f1de2bd92f8dc9b5f874155f23ac45`.
Working branch: `mac/NX200F`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX200F`.

Runtime: Node v24.22.2, darwin/arm64. Preinstalled dependencies only. Validation date: 2026-11-13 local time.

## Source and merge

The requested first command, `git merge --no-ff fix/NX200`, returned `Already up to date`. The supplied local `fix/NX200` ref pointed to NX200's pre-implementation base `3e82eabb4c6211fa8cb64bb29053dd51db4bf2fa`, rather than the delivered job. The actual local delivery was `mac/NX200` at `3a5589f6b862975a029853538f6a34218b183b4d`: implementation `89f9f81d5abcb2b0f18114944f8b18196addeb8d`, request-order correction `19f6ca4758b99f9a8275ac23a7fad6e27dfecbf8`, and the original report. Merging that exact delivery with `--no-ff` into `mac/NX200F` was clean and produced the source SHA above. No shared branch ref was changed. All base comparisons and regression selection use the pinned dispatch SHA, never the local noibo ref.

## Findings

| Finding | Result | Evidence |
| --- | --- | --- |
| F1: 7 legacy failures | PASS | Both uploaded patches applied directly with `git apply`, without drift or extra edits. Their reverse `--check` passes. The initial acceptance runs reproduce 4 server failures (including the NX40 parent) and 3 client failures. Final runs have 33/33 server and 70/70 client passes. |
| F2: raw zone labels | PASS | Panel-only case-insensitive lookup in the places zone table; content labels use `contentTable`, `contentText`, `setUiText`. The existing Chợ Sắt special place supplies the queue-compatible fallback; unknown system IDs use uppercase. View-model keys remain verbatim. New tests cover VI/EN, supplied/default tables, zero-zone hiding and uppercase fallback. |
| F3: player card styles/total | PASS | Reset margins, grid list without bullets, flex rows with 28 px minimum height, shared card styling, and a bold 28 px data total with small Tổng/Total label. Text uses ink/ink-2 tokens. Computed contrast: day 13.61:1/5.38:1; night 17.35:1/8.75:1; fallbacks 14.47:1/6.37:1. |
| F4: hierarchy/request order | PASS | Roadmap precedes the player card. Existing request order is catalog, board, goals, player. Tests also retain independent card/board retry and disposal behavior. |
| F5: bounded no-cache selector | PASS | Uploaded selector completed in 3691.177 s with `--no-cache --test-timeout 600000`, inside its 5400 s outer bound. Selection is 533/1636 files, full=false. Exit 1 retains the inherited failures and SVG fixture records detailed below. |

`validation.json` checks the exact patch updates, WRITE_SET, unchanged protected files, all changed-file brands, token contrast and byte-identical player/board/roadmap view models, board rendering/controls and roadmap refresh blocks. No legacy assertion was removed or weakened.

## Commands and evidence

Every test command below is run through `E/run_bounded.py`; its `.json` sidecar records exact argv, cwd, exit, duration and any timeout signals. Tests also have Node timeouts. Server cwd is `server`; client cwd is the worktree root.

| Command | Exit/result | Evidence in E |
| --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 test/nx200_story_facts_rep.test.js test/g18_story.test.js test/nx40_story_facts.test.js` | Before 1: 29 pass/4 fail; after 0: 33 pass/0 fail/0 skip | `legacy-base-server.tap`, `final-server.tap` |
| `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 tests/v2/nx200_rep_panel.test.mjs tests/v2/nx200_solo_rep.test.mjs tests/v2/nx41_solo_story_facts.test.mjs tests/v2/nx172_goals.test.mjs` | Before 1: 64 pass/3 fail (new file not yet added); after 0: 70 pass/0 fail/0 skip | `legacy-base-client.tap`, `final-client.tap` |
| `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=60000 tests/v2/nx200_rep_panel.test.mjs` | 1: 0 pass/3 fail on unchanged merged NX200 panel; also 1: 0 pass/3 fail on verified pinned panel bytes | `panel-merged-red.tap`, `panel-pinned-red.tap`, `panel-base-compare.json` |
| All three NX200 regression files copied into an isolated worktree at the exact pinned base; same Node commands and preload policy | Both exit 1: server 0 pass/5 fail; client 1 pass/15 fail. Production tracked diff stays empty. | `pinned-red-server.tap`, `pinned-red-client.tap`, `base-regression-source.json` |
| `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=60000 tests/v2/nx200_rep_panel.test.mjs tests/v2/nx200_solo_rep.test.mjs` | 0: 16 pass/0 fail/0 skip | `final-nx200-plain.tap` |
| `node E/validate.mjs`; `git diff --check` | 0 | `validation-complete-final.log`, `validation.json` |
| `node tools/ci_brand_grep.mjs` | 0: 0 hits, 77 allowed, 0 stale | `brand-repo.log` |
| Original file REQUIRES and `git grep -n -F` checks | 0: 9/9 | `contracts.json`, `contracts.txt` |

The new regression was written before the panel fix. On unchanged NX200 it fails with the raw `cho_sat: 399` label; on pinned production it fails because the personal panel is absent. These are behavior assertions, not loader/setup errors. Pinned production bytes were restored exactly afterward; an additional complete pinned-worktree replay confirms null reputation / absent panel behavior with no production edits. Both NX200 client files self-load the register first and dynamically import repository modules; they pass plain Node and with the explicit preload.

The online/solo story readers are inherited from the authorized NX200 merge and are byte-unchanged in this fix round. They still use NX169 `createPlayerRep({db:q}).read(q, account)` and NX198 `createSoloPlayerRep({store}).read()` / guarded raw `player_rep` observation. `origin.js`, ledger producers, gates, authored chapter-six 1000/2 requirements, shop runtime, Activities, chess host API, fishing/kite split and content remain unchanged by this job.

## Regression selection

The uploaded and host-installed selector files are byte-identical, SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The canonical run uses the uploaded path required by F5:

```sh
node /Users/macstudio/hp-world-work/macq/jobs/NX200F/incoming/inputs/box-attach/primer/test_select.mjs --base 1aa0c2629f1b0c727f3f810a8ad5045aa57296ac --run --no-cache --test-timeout 600000
```

Selection evidence: `selection.json`, `selection-json.log`; execution: `selector-run.log`, its sidecar and `selector-progress.json`. Final report-inclusive selection remains exactly 533/1636, full=false (`selection-final.json`, `selection-comparison.json`). No full suite was run. All five groups completed; no group or supervisor timed out. Literal result from that single complete no-cache run:

```text
TEST_SELECT pass=6084 fail=41 files=533 ms=3689388 skip=21
```

| Group | File runs | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| root+net, register | 88 | 787 | 7 | 6 |
| v2, register | 167 | 2633 | 19 | 2 |
| Pages + wave7 + mapdata, plain | 8 | 90 | 6 | 1 |
| other, plain | 34 | 620 | 0 | 8 |
| server | 237 | 1954 | 9 | 4 |

There are 533 unique selected files. The selector additionally runs the existing mapdata test in both loader modes, as prescribed by its grouping policy.

## Baseline accounting

Only selected failures are replayed on the exact pinned base, in an isolated evidence worktree with unchanged tracked production and the preinstalled dependency link. Exact argv/exits are in `base-*.tap.json`, `candidate-*.tap.json`; structured errors and comparisons are retained. Normalization removes worktree/temp paths, ephemeral ports/PIDs and source line offsets, preserving the assertion and relevant values. The 41 records comprise 38 deterministic inherited failures and three records (two viewport failures plus their parent) from the existing intermittent SVG fixture. All 18 failed files are accounted for; NX200F's changed/new tests have no failures or skips.

| Selected file | Failure records | Classification/evidence |
| --- | ---: | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env: missing `/proc`; `base-watchdog.tap`, selector error blocks |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: identical supervisor failure; `comparison-nx86.json` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 3, including parent | Inherited intermittent SVG geometry fixture; `cups-inherited-proof.json`, detailed limitation below |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: identical `/proc` error; `base-v2-early.json`, `candidate-v2-early.json` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: identical fixture startup failures; `comparison-nx07.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: identical fixture failures; `comparison-v2.json` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: identical fixture failures; `comparison-v2.json` |
| `tests/v2/sevb_shelter.test.mjs` | 1 | base/env: historical hard-coded diff rejects the same pre-existing accented title at offset 4019; `sevb-proof.json` |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: same 1036 source-context diagnostics after line normalization; stub dry-run exits 1 instead of 2 in both; `comparison-pages_wave7_mapdata.json` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env: identical normalized 1036 diagnostics; `comparison-pages_wave7_mapdata.json` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env: same barrier/input-lifetime issues, statuses and empty leak/leftover arrays; `nx83-proof.json`, comparison JSON |
| `server/test/i1a_economy.test.js` | 1 | base/env: Linux `/work` scratch path; `comparison-server-early.json` |
| `server/test/i1e_internal.test.js` | 1 | base/env: `/proc/self/task/<PID>/children`; `comparison-server-early.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: all three seeded/handler failure records match exactly after root/temporary normalization; `comparison-nx140.json` |
| `server/test/nx170_actor_gate.test.js` | 1 | base/env: matching actor census failure; `comparison-nx170.json` |
| `server/test/nx196_platform_gate.test.js` | 1 | base/env: matching platform census failure; `comparison-server-census.json` |
| `server/test/nx197_social_gate.test.js` | 1 | base/env: matching social census failure; `comparison-server-census.json` |
| `server/test/nx203_safety_routes.test.js` | 1 | base/env: matching closed-policy census failure; `comparison-server-census.json` |

The existing cups browser fixture runs headless with GPU/WebGL disabled. Its flag-off snapshot sometimes measures unloaded external SVG `use` elements as zero-sized before measuring them at their intrinsic size. The candidate's 390 px day/night failures and all reproduced pinned-base failures have identical DOM and differ only in x/y/width/height of the same three SVG `use` elements; the reputation card is absent. All nine relevant cups/club/icon production files are byte-unchanged from the pinned base. Six bounded base attempts retain both failing and passing outcomes: failures appeared at 390 px day and 1280 px day/night. The exact candidate 390 px night subcase did not fail in those base attempts; exact subcase parity is not claimed. This timing-dependent existing fixture is recorded separately from the deterministic base comparisons, and no fixture assertion or timing was changed.

## Scope and text rules

The fix diff against the merge/source SHA contains only the nine NX200F WRITE_SET paths. The combined pinned-base diff additionally contains the original NX200 reader changes and historical report brought by the explicitly requested merge. `validation.json` distinguishes both path lists and verifies the merged reader bytes, `origin.js`, KNOWLEDGE.md, gates, chapter content and shop queue remain unchanged in this fix round.

New content names follow the UI text helper path. The full-file source checker repeats the same six inherited board-API false-positive findings on pinned `js/phone/rep.js` and candidate, with zero new findings; raw results are retained in `validation.json`. No scanner, release builder, allowlist or assertion was changed to suppress them. The repository brand scanner exits 0.

Initial evidence-helper attempts encountered a buffer limit while reading KNOWLEDGE.md and then the inherited full-file text findings. The helper now compares protected Git blob hashes and reports the baseline findings explicitly; the original nonzero helper logs are retained alongside the final successful validation. Production and test assertions were unchanged by that correction.

Incidental: none.

All manual fixture signals require fresh PID ancestry through the recorded job runner and invoking shell, plus cwd inside this worktree or E; `owned-cleanup.jsonl` retains the proof for every target. Already-failed Linux watchdog fixtures retain handles after `/proc` errors on this Mac; their captured failures are preserved before owned cleanup. No unrelated process is signalled.

No push, deployment, release, dependency install, external download, auth-home/credential access, sudo or child agent was used. Own gates/new tests are Node-only. Selected existing browser regressions run headless as selected; no GPU/performance claim is made. The existing Pages login-gate test uses its supplied stub executable and dry-run mode, without accessing a real service account.

## NX200 (2026-11-12)

- Keep reputation zone IDs unchanged in the ledger and view model; map only visible panel labels through the shared content table and UI text helper.
- Adding a read-only fact domain requires exact fixture count updates and a separate mock for its endpoint, while preserving existing board/roadmap request order.
- Match sibling card spacing, label the account total, and verify both theme token contrasts without claiming browser/GPU layout evidence.
- Retain exact pinned-base failure evidence and fresh ancestry/cwd checks when Linux fixture cleanup cannot run on this host.

STATUS: GO
