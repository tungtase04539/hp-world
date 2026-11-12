# NX241 — English controls and cues

The existing tap minigame now selects English for exact `options.lang === 'en'`; every other or missing value retains Vietnamese. The 13 new checks pass. Full acceptance is **NO-GO**: the pinned musician task has no hold lanes, solo/group gesture cues or leaf streak counter, and the 484-file selector did not complete within its required time limit.

Base/initial HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`; branch: `mac/NX241`. Initial worktree was clean. Final implementation Git blob: `d205573630d3acf03708a1f47c6c810619b98808`; SHA-256: `798d9b6eafb5e4feb58421fa8b81429e1860a0e9b49a3f6f13f4712de3855097`. Native host details are in `host.json`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX241`. Final commit is recorded separately in `commit.txt`.

The only production edit is `js/jobs4/service/musician.js`. Its 19 local VI/EN pairs cover lane labels, native accessible button names, timing-quality words, cues, countdown/progress and early/ready/completed instructions. Display numbers use `vi-VN` / `en-US`; unknown lane indices get a numbered label without an invented side or shortcut. The current musician task contains no leaf prose/name `.en` fields to select. Place/NPC/dish/species data and encoded IDs are untouched.

The shared frame continues to own its title, feedback and settings copy. The leaf uses the existing frame API and never overwrites frame DOM. `service/index.js`, I1, capture host, scorers, generated data and audio remain unchanged. The unchanged supplied-kit service caller reaches this mount with `lang=en`; I1's common ports still contain `lang`. Controller fields, synchronous methods, `qaPlan`, selectors and mount alias remain compatible.

Eight deterministic base/final × VI/EN × keyboard/touch traces produce identical 33-event JSON, grades, audio calls and mode-specific QA plans. Event-log SHA-256: `1005639dd19e53870bdcf6d5c3d16fd78dc33df67983783edfda8e691e5a5a5f`; quality: `1.0265625000000003`. Performer SVG source bytes are unchanged (SHA-256 `8bda42dc8e7b863bb8598077a8c86c32defbea24361e74fca6cb5a85ed130ed8`). Input/record code and controller/QA source spans are byte-identical; see `parity.json` and `final-contracts.json`. These are functional DOM/input checks; no GPU, raster or performance claim is made.

Before production edits, the final 13-case regression failed behaviorally: 4 pass / 9 fail / 0 skip / 0 TODO. Separate required assertions observed `Cất đàn · Enter`, `Gõ trái · F` and `Trái · F` for `lang=en`. Imports/setup succeeded, and `base-production-unchanged.exit` is 0. The earlier 11-case draft also failed (4 pass / 7 fail); its evidence is retained as `base-red-initial.tap`. The gap was open on the pinned base.

All commands below ran from the worktree root and used `node "$OUT/deadline.mjs" <seconds> …`; `OUT=/Users/macstudio/hp-world-work/jobs-out/NX241`. Every exit, including timeouts and inherited failures, is retained.

| Check / bounded command | Exit / result | Evidence |
| --- | --- | --- |
| `900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx241_musician_lang.test.mjs` before edits | 1; 4 pass / 9 fail | `base-red.tap`, `base-red.exit` |
| Same new-test command on final source | 0; 13 pass, no skip/TODO/cancel | `final.tap`, `final.exit` |
| `900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx61_service_hold_cancel.test.mjs` | 0; 47 pass | `nx61.tap` |
| `180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | 0; full=false, 484/1474 selected | `test-select.json`, `test-select-retry.json` |
| `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1` | 124; incomplete in Pages | `test-select-serial.log`, `test-select-serial.exit` |
| Same selector with `--concurrency 4` | 124; incomplete in Pages | `test-select-parallel.log`, `test-select-parallel.exit` |
| `1800 node "$OUT/run-remaining.mjs"` via published `runTests` API, concurrency 4 | 1; remaining 248 files completed | `remaining-selection.json`, `test-select-remaining.log` |
| `180 node tools/check_i18n_js.mjs --ci --json` | 1 on candidate AND base; identical unrelated finding; leaf 18 → 0 | `i18n.json`, `base-i18n.tap`, `i18n-comparison.json` |
| `60 git diff --check "$BASE"` and `60 git diff --stat "$BASE"` | 0 / 0 | `diff-check.txt`, `diff-stat.txt` |
| `300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | 1; 27 pass / 2 fail, same G5b child + parent failure on base | `hermetic.tap`, focused base NX20 replay |
| `180 node "$OUT/brand-check.mjs"` | 0; validateAllowlist + scanBrandText/brandHits on changed text only; zero hits | `brands.json` |
| `60 node "$OUT/contracts.mjs"`, `60 node "$OUT/scope-check.mjs"` | 0 / 0 | `final-contracts.json`, `scope.json` |

The selector included `g6a_client.test.mjs` and `g6a_musician.test.mjs`; their five tests each passed. NX61 was not selected and was run separately. The already-passing files were not needlessly rerun as the bundled A3 command. Both full selector attempts passed all 13 NX241 checks. The retry changed only worker concurrency (at most four); assertions, selection and standard test limits stayed unchanged.

The exact produced line below is for the **248-file continuation**, not a completed 484-file run:

```text
TEST_SELECT pass=2258 fail=7 files=248 ms=1618096 skip=12
```

The 76 root + 154 V2 + 6 Pages + 28 tooling + 220 server files account for all 484 selected files; none was removed from selection. The full CLI attempts emitted no final summary. Pages completion remains unverified:

- `tests/pages/build_pages.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/nx165_publication_recovery.test.mjs`
- `tests/pages/nx17_text_context.test.mjs`
- `tests/pages/nx83_release_fixture_lifetime.test.mjs`
- `tests/pages/rel2_release_blockers.test.mjs`

The Linux `/proc` cleanup failure in I1e left an owned two-process timer fixture alive. Only those identified descendants were stopped after the failure was recorded, allowing later files to run; no assertion/result was changed. `i1e-owned-cleanup.json` and `selector-owned-cleanup.json` retain the identities and actions.

Base replays temporarily used the exact pinned musician source, with every other production file unchanged, and restored the candidate byte-for-byte in `finally`/signal cleanup. Tests themselves match the pinned base. Replays target recorded failing cases in exact files (passing cases may be filtered); original selected runs were unfiltered. Commands, exits and filters are in `base-replay.json`. Passing isolated base files were also replayed on candidate; see `candidate-replay.json`. A passing base replay is not classified as `base/env`.

| Exact file | Base exit | Classification | Base evidence |
| --- | --- | --- | --- |
| `server/test/bench.test.js` | 0 | Base passes; original failure unconfirmed; candidate replay exit 0 | `base-server_test_bench.test.js.tap` |
| `server/test/i1a_economy.test.js` | 1 | base/env: same failing cases and error signatures | `base-server_test_i1a_economy.test.js.tap` |
| `server/test/i1e_internal.test.js` | 1 | Base failure reproduced; inspect signature differences | `base-server_test_i1e_internal.test.js.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | Base failure reproduced; inspect signature differences | `base-server_test_nx140_gateway_seq_fuzz.test.js.tap` |
| `server/test/nxzcap_port_room.test.js` | 1 | base/env: same failing cases and error signatures | `base-server_test_nxzcap_port_room.test.js.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env: same failing cases and error signatures | `base-tests_i18n_nx131_js_scan.test.mjs.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 | base/env: same failing cases and error signatures | `base-tests_nx86_mackit_negative_fixture.test.mjs.tap` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0 | Base passes; original failure unconfirmed; candidate replay exit 0 | `base-tests_v2_fixtures_nxjc_rendered.test.mjs.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: same failing cases and error signatures | `base-tests_v2_i1e_activation.test.mjs.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | Base failure reproduced; inspect signature differences | `base-tests_v2_nx07_migration_scope.test.mjs.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | base/env: same failing cases and error signatures | `base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 | Base failure reproduced; inspect signature differences | `base-tests_v2_nx76_phone_fixture_ownership.test.mjs.tap` |
| `tests/nx80_queue_fixture_isolation.test.mjs` | 0 | Base passes; original failure unconfirmed; candidate replay exit 0 | `base-tests_nx80_queue_fixture_isolation.test.mjs.tap` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 1 | Base failure reproduced; inspect signature differences | `base-tests_nx87_overlap_fixture_contract.test.mjs.tap` |
| `tests/nx20_hermetic_inputs.test.mjs` | 1 | base/env: same failing cases and error signatures | `base-tests_nx20_hermetic_inputs.test.mjs.tap` |
| `tests/pages/build_pages.test.mjs` | 1 | Base failure reproduced; inspect signature differences | `base-tests_pages_build_pages.test.mjs.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | Base failure reproduced; inspect signature differences | `base-tests_pages_glb_parts.test.mjs.tap` |

The repository i18n failure is unchanged `js/lm/index.js:85` (one existing proper-name finding and growth 3 → 4). Candidate and base have identical new-findings/growth arrays; no shared baseline was edited. The hermetic G5b mismatch retains exact differing coordinate values; no rounding/tolerance adjustment was made. Candidate-only or differing failure signatures remain explicitly unconfirmed, not silently exempted.

REQUIRES: 8/8 APIs match captured BASE. Log gates were checked by trusted admission; this job did not read or edit live dependency/queue/CI state. Provides: both `export function mountMusician\(` and `export \{ mountMusician as mount \}` match final source; alias identity and actual caller behavior pass the regression.

Exact changed files (no incidental census/fixture rows):

- `js/jobs4/service/musician.js`
- `tests/v2/nx241_musician_lang.test.mjs`
- `tests/v2/fixtures/nx241/host.mjs`
- `docs/NX241_REPORT.md`

The fixture is 3464 bytes (each ≤64 KiB, total ≤256 KiB). New tests/fixtures contain no pinned SHA or host-path literals and import no `*.test.*` module. Existing fixtures/censuses, package files, world/render/traffic/assets and `KNOWLEDGE.md` remain read-only. No installs, child agents, push, deploy or release were performed. The report in the output directory is byte-identical to this file. Final task-by-task audit: `self_review.md`.

`base-task-shape.json` proves both admitted ranks contain only `action: tap` and a timed completion, with role `nhac_cong`. There is no hold lane, solo/group gesture cue or musician streak-update path to translate/test. The generic shared-frame streak word belongs to NX235. Required A2 coverage for those absent paths is unfulfilled; adding gameplay/scorer/data changes would exceed this job's scope. The full 484-file selector completion is also unverified after its time limits.

## NX241 (2026-11-12)

Check the admitted task schema as well as exported APIs before localizing a leaf. Keep display formatting separate from replay envelopes, map finite IDs to local paired copy, and preserve proper names and unknown-data labels. Use the shared frame's public methods without overwriting its DOM. A local catalogue of literal VI/EN leaves lets the source scanner verify copy without a global exception. Record missing acceptance paths and inherited failures explicitly instead of inventing task fields or weakening assertions.

STATUS: NO-GO: required A2 hold/gesture/streak paths are absent from the pinned base; full selector completion remains unverified
