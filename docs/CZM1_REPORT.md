# CZM1 — NX131 i18n ratchet

BASE: `68a64a1c6281361cc10f8b5d96b53d89cf637d4e` (dispatch HEAD, pinned noibo base). Branch: `mac/CZM1`. Native Apple Silicon macOS, Node 24.22.2. Evidence (`E`): `/Users/macstudio/hp-world-work/jobs-out/CZM1`. No GPU measurement was needed.

The runtime fixes remove all 20 newly admitted fingerprints without changing the scanner, reviewed baseline, tests, Vietnamese UI copy, or landmark title. Strict findings fall from 9,149 to 9,071 across 921 JS owners; `ratchet.newFindings=[]`, `growth=[]`, `pass=true`.

## Cause and change

All dispatch findings matched the task context; none was outside WRITE_SET. `base-new.json` retains all fingerprints, literals, occurrences, locations, and the three growth rows. Source contracts were checked against BASE in `base-contracts.json`; the external log contract remains the Mac gate's responsibility.

| Owner / introducing merge | BASE location and cause | Runtime change |
| --- | --- | --- |
| `js/lm/index.js`, NYAf/NYAfFU (`ff350ca6d`, `3de516553`) | :85, the long UBND title was not an exact reviewed proper name | Frozen `ubndTitle.vi/en`, reusing the English wording of `js/lm/ubnd.js:203` in normal case; `TARGETS.ubnd.title` takes `.vi` and retains identical UTF-8 bytes. All registry values/callbacks stay identical. |
| `js/phone/house.js`, NX214 (`216ea3d45`) | :73, :171, :178 (2), :190, :197 (4), :201, :205 (2), :214; proven pairs appeared inside binding initializers whose bindings or members were later assigned | Separate the loading status declaration/assignment; bind translated labels before constructing mutable controls. Preserve DOM order, roles, attributes, handlers and layout operations. |
| `js/phone/wallet.js`, NX268 (`e68c0d6d9`) | :20, :101, :102; loading/retry copy was inside initializers for subsequently mutated DOM nodes | Bind loading and retry labels before constructing the same nodes/buttons. |
| `js/phone/quan.js`, NX277 (`f26fda818`) | :80 helper closed over boolean `en`, so :163 contributed two new `unresolved-translator` fingerprints | Capture `const lang=ctx.lang`, prove `tr` with `lang==='en'`, and retain `en` for all other uses. This also exposes 13 existing calls under mutated initializers as new `unresolved-pair` fingerprints; lift the main-dish/serve labels and separate cook-button declaration/assignment to remove those substitutions too. |
| `js/v2/solo/player_rep.js`, NX198 (`9839b5af9`) | :16–19, the inline callback of the `.tx` member call exposed the technical literal `string` to the fail-closed translator rule | Pass `recordReceipt` to `store.tx`; the callback body remains byte-identical, synchronous, and retains receipt/replay/error/rollback behavior. |

| Owner | Reviewed baseline count | Dispatch count | Final count | New fingerprints before → after |
| --- | ---: | ---: | ---: | ---: |
| `js/lm/index.js` | 3 | 4 | 3 | 1 → 0 |
| `js/phone/house.js` | 79 | 22 | 9 | 13 → 0 |
| `js/phone/wallet.js` | 64 | 5 | 2 | 3 → 0 |
| `js/phone/quan.js` | 89 | 91 | 31 | 2 → 0 |
| `js/v2/solo/player_rep.js` | 0 | 1 | 0 | 1 → 0 |

The dispatch growth rows were `js/lm/index.js 3→4`, `js/phone/quan.js 89→91`, and `js/v2/solo/player_rep.js 0→1`. The first implementation-only scan (`iteration-1-ratchet.json`, exit 1) caught Quán's 13 replacement fingerprints despite no count growth; the final scan removes them. No baseline or scanner accommodation was made.

## A1 — census and preserved readers

Before edits, `git grep -n -F` at the pinned BASE searched `tests/` and `tools/` for every runtime path, `i18n_js_baseline`, `i1_offgraph`, `check_i18n`, and `ci_brand_grep` (exit 0, `census.txt`; expanded rerun `census-complete.txt`). Read `CLAUDE.md` and the relevant CIFIX27/CIFIX40 and graph-pin guidance in `KNOWLEDGE.md`.

Readers reviewed include NX131, NX142's exact long title (`tests/lm/nx142_wave3_register.test.mjs:14`), FIX2FUFU (:52), XB9 (:58), NX125 (:138/:323), XB5b8 (:381), I1a/NX21/I1c off-graph tests, D5 brand, UI3 fonts, and script hygiene. `behavior.mjs` proves the suppress/installPlan/idle-release/XB9 source spans and `export const TARGETS = {` anchor remain byte-identical.

Only the `'js/lm/index.js'` value in `tools/qa/i1_offgraph.mjs::pins` changes: `adae848b33e58ab9851f89907a5ee4e2fa80056c09bee6418e5de713da5af51a` → `b1c597020f1cb8ddb9cf19d61096c4a7ff28d374a7d5573e8f2c02dfdeb5ba89`. The computed expression `'./' + file`, its 21 targets, dependencies, guards and all other pin values are unchanged.

`docs/gfx/landmark_faces.json` still records the old index hash and is now stale. It is left untouched as required. A BASE search of `tests/`, `tools/`, and `js/` found only the generator's CLI output-path comment (`landmark-faces-readers.txt`), with no runtime/test consumer. No new repository test file was added; E10/NX225 and hermetic-census/fixture rows remain untouched (`readonly-census.diff`, empty).

## Failing-first and A2–A3

Long commands use `dl() { node "$E/deadline.mjs" "$@"; }`. The helper verifies child ancestry and worktree/evidence cwd before a timeout signal. Evidence stores command exit codes separately.

| Check / command | Exit and result | Evidence |
| --- | --- | --- |
| Before edits: `dl 300 node tools/check_i18n_js.mjs --ci --json` | 1; 20 new fingerprints, 3 growth rows | `base-ratchet.json`, `base-new.json` |
| Before edits: `dl 600 node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` | 1; 12 pass / 1 fail / 0 skip / 0 todo; ONLY “actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline” fails at :238 with `Expected values to be strictly equal: false !== true` | `base-red.tap`, `base-red.err` |
| New throwaway regression: `dl 300 node --test "$E/regression.mjs"` | BASE 1: 0 pass / 5 fail; final 0: 5 pass / 0 fail / 0 skip / 0 todo. Checks removal of dispatch fingerprints plus no replacement debt or owner growth in each of the five owners. | `regression-base.tap`, `regression-final.tap` |
| A2, run 1: `dl 600 /usr/bin/time -l node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` | 0; 13 pass / 0 fail / 0 skip / 0 todo | `final-1.tap`, `final-1.time` |
| A2, runs 2 and 3: `dl 600 node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` | Each 0; 13 pass / 0 fail / 0 skip / 0 todo | `final-2.tap`, `final-3.tap` |
| A3: `dl 300 node tools/check_i18n_js.mjs --ci --json` | 0; 9,071 findings, `newFindings=[]`, `growth=[]` | `final-ratchet.json`, `finding-summary.json` |
| A3: `dl 300 node tools/check_i18n_content.mjs --ci` | 0; 322 files, 167 accepted existing findings, OK | `content.log` |
| A3: `dl 300 node tools/ci_brand_grep.mjs` | 0; 0 hits, 77 allowed, 0 stale | `brand.log` |

Run 1 took 26.07 seconds wall time; `/usr/bin/time -l` reports maximum RSS **791,052,288 bytes (754.41 MiB)**. This is local memory evidence for the CI-infrastructure investigation; the local assertion failure does not reproduce or diagnose the historical CI SIGKILL.

Every decrease relative to the unchanged reviewed baseline is listed below (including decreases already inherited at dispatch):

| Owner | Baseline → final |
| --- | ---: |
| `js/gfx/bench.js` | 19 → 18 |
| `js/jobs4/food/hud.js` | 7 → 0 |
| `js/jobs4/food/phu_bep.js` | 66 → 0 |
| `js/jobs4/food/stages.js` | 3 → 0 |
| `js/jobs4/service/fishing.js` | 53 → 0 |
| `js/jobs4/service/frame.js` | 7 → 0 |
| `js/jobs4/service/guide.js` | 31 → 0 |
| `js/jobs4/service/market.js` | 58 → 0 |
| `js/jobs4/service/mechanic.js` | 50 → 0 |
| `js/jobs4/service/musician.js` | 18 → 0 |
| `js/jobs4/service/photo.js` | 25 → 0 |
| `js/phone/house.js` | 79 → 9 |
| `js/phone/jobs4.js` | 4 → 3 |
| `js/phone/quan.js` | 89 → 31 |
| `js/phone/shop4_queue.js` | 2 → 0 |
| `js/phone/wallet.js` | 64 → 2 |
| `js/shared/v2/jobs/port/design.js` | 282 → 210 |
| `js/v2/so_overlay.js` | 11 → 10 |
| `js/v2/solo/npc.js` | 1 → 0 |
| `js/weather.js` | 10 → 0 |

## A4 — unchanged neighbours

```sh
dl 1200 node --test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs tests/lm/nx122_ubnd.test.mjs tests/lm/nx125_schools.test.mjs tests/ds/quan.test.mjs
dl 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fufu_startup.test.mjs tests/gfx_xb9_worker.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/d5_brand.test.mjs tests/a14_phone_icons.test.mjs tests/econ_bal.test.mjs tests/ui3_fonts.test.mjs tests/v2/i1a_offgraph.test.mjs tests/v2/nx21_port_isolation.test.mjs tests/v2/g7_phone.test.mjs tests/v2/g7_shop.test.mjs tests/v2/i1d_apps.test.mjs tests/v2/i1d_swap.test.mjs tests/v2/nx214_home_photos.test.mjs tests/v2/nx277_quan_account_lifetime.test.mjs tests/v2/g20_legacy.test.mjs tests/v2/nx268_wallet_network_retry.test.mjs tests/v2/g20_wallet.test.mjs tests/v2/g9_phone.test.mjs tests/net/economy_review.test.mjs tests/v2/nx198_solo_rep.test.mjs tests/v2/nx169_player_rep.test.mjs tests/v2/i1c_qa.test.mjs tests/net/interior_fixes.test.mjs
```

Both exit 0. Plain batch: **51 pass, 0 fail, 1 skip, 0 todo** (`neighbours-plain.tap`); the skip is the existing owner-decision case “cleanQuanName: homoglyph brands and profanity bypass the filter”, not a GPU or landmark skip. Register batch: **307 pass, 0 fail, 0 skip, 0 todo** (`neighbours-register.tap`). Every test/assertion remains unchanged.

## A5 — behavior and graph proof

`dl 300 node "$E/behavior.mjs"` exits 0 (`behavior.log`, `behavior.json`). The throwaway script compares BASE source from `git show` with final source:

- House and wallet retain the complete decoded literal multiset (426 and 403 literals). Quán retains every literal plus exactly one technical `en` language tag in the proven translator guard (389→390); no UI literal changes. Executing each translator for both languages yields identical selected-text multisets: house 86 pairs, wallet 64, Quán 56, with hashes recorded for every language/owner.
- The complete TARGETS registry, callback source, and UTF-8 bytes of the long Vietnamese UBND title are identical; the bilingual title object is frozen. All source-anchor spans used by NX125, FIX2FUFU and XB9 are byte-identical.
- Player reputation retains all literal values and the exact transaction callback body (`98ec6047ed898d13dc9f63c22ed44b1443f1028850d81658bcd63cccdb1a877e`). Twelve synchronous scenarios compare results, receipts, reads, replay, invalid types/deltas, prototype-like zone keys, overflow, write errors and rollback with BASE.
- Every changed JS module retains identical parsed import specifiers/expressions. `offGraph()` yields the same **662 files, 2,024 edges, 15 verified guards, 4 frozen exceptions, 0 unknown edges and 0 missing files**. Full semantic graph comparison is exact after removing source byte offsets (`at/end`) and normalizing only the independently verified index source pin. Raw graphs are retained in `base-offgraph.json` and `final-offgraph.json`; the approved pin is the only tool-source edit.

## A6 — selector

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache
dl 2700 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --no-cache
```

JSON selection exits 0: `full=false`, 563/1,592 files, exactly the seven WRITE_SET paths. `selection.json` and `selection-retry.json` select the same files in the same order. No full suite is run.

The first `--run --no-cache` attempt reached the server group but hit the prescribed 2,700-second deadline (exit 124), so it has no `TEST_SELECT` summary line. Keep this incomplete attempt in `selector-run.log`; it is not counted as acceptance. Completed groups were root/net 1,042 pass / 8 fail / 4 skip; v2 2,597 / 14 / 2; Pages 90 / 6 / 0; other 601 / 0 / 1. The server group reported two failures before the deadline.

A second identical selector command ran through `run-selector-retry.mjs`, under an outer 2,800-second wrapper deadline and the unchanged inner 2,700-second selector deadline. It also reached the server group and exited **124** at the inner deadline. Its wrapper only promptly cleaned the two known failed Mac `/proc` fixture trees after their assertions and remaining file cases had been reported; it retained every failure and changed no selection, flag, assertion, source, or concurrency. Every signal checked PID birth, ancestry to the owned command tree, and cwd inside this worktree/E. `selector-run-2-owner.json`, `selector-run-2-shell-proof.json`, and `selector-run-2-cleanup.jsonl` retain ownership evidence. The first attempt needed the same cleanup manually (`selector-*-cleanup.json` and `base-*-cleanup.json`).

Completed retry groups were root/net **1,042 pass / 8 fail / 4 skip**; v2 **2,595 / 16 / 2**; Pages **90 / 6 / 0**; other **601 / 0 / 1**. The server group remained incomplete and reported two failing names. Neither attempt emitted a literal `TEST_SELECT pass=...` summary line. Complete selector totals are unknown. **A6: FAIL**, independently of the inherited failures below.

All **32 observed failing cases, including the counted G17b parent**, have matching BASE witnesses (`failure-audit.json`, `pending=[]`). The incomplete server group did not flush its detailed failure footer; a standalone final replay and BASE replay of its two named cases both returned **12 pass / 2 fail**, with identical exception data after normalizing the process ID in `/proc/self/task/<PID>/children`. The unexecuted server remainder remains unverified. All tests/assertions are unchanged. Detached `E/base-worktree` stayed at the pinned BASE with an empty tracked diff, used existing server dependencies without installation, and was removed successfully after the audit (`base-worktree-final.*`, `base-worktree-remove.exit=0`).

The first selector T3 cache run stopped at `post_frames:15000`; a standalone unchanged-final replay completed every phase and matched BASE's full missing-horizon-image verdict. Both cache profiles in the retry completed their phases and matched BASE's resource-error verdicts. The comparison retains that initial timeout and compares exact normalized resource errors, cache/worker readiness verdicts, assertion data, and NX83 child inventories; it excludes only ephemeral roots/origins/PIDs, successful cache counters, and timing metadata.

The retry additionally exposed G17b's intermittent flag-off DOM snapshot failure. The first selector and initial BASE replay passed this file. Three predefined BASE/final replay pairs retained every result: BASE **93/3, 93/3, 94/2** (pass/fail); final **96/0, 96/0, 94/2**, all without skips. Pair 3 BASE reproduces the retry's exact 390 px night failure and zero-size SVG rectangle differences, with only the ephemeral HTTP origin normalized. The failed parent is counted too. Evidence: `g17b-pairs.json`, `g17b-pair-*-{base,final}.tap`.

| Classification | Failing file / location | Cases | BASE/final evidence |
| --- | --- | ---: | --- |
| base/env | `tests/a10_lm_night.test.mjs:50` | 1 | Same geometry hashes differ from the immutable fixture. |
| base/env | `tests/fix2fu_watchdog.test.mjs:8/:17/:27` | 3 | Same `ENOENT` on `/proc`; owned failed-fixture cleanup retained. |
| base/env | `tests/gfx_xb2c_health_world_t1.test.mjs:24` | 1 | Same missing horizon/ambience resources; cache/worker checks themselves pass. |
| base/env | `tests/gfx_xb2c_health_world_t3.test.mjs:24` | 1 | Same missing horizon resource; initial timeout and successful phase replays documented above. |
| base/env | `tests/gfx_xb5bsl_slices.test.mjs:113` | 1 | Same 206,449-byte output with actual `c665cb47…` versus fixture `8344fb6b…`. |
| base/env | `tests/world1_ridge_dragons.test.mjs:56` | 1 | Same Chùa Dư Hàng buffer hash `170ccab5…` versus `c9644952…`. |
| base/env | `tests/v2/g16a_ingestion.test.mjs:9` | 1 | Same current-output mismatch in `content/v2/so16/art.json`. |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs:47/:121` | 2 | Same 390 px night DOM diff plus counted failed parent; all fixed-pair outcomes retained. |
| base/env | `tests/v2/i1e_activation.test.mjs:153` | 1 | Same `/proc` exception; only verified owned child/grandchild cleanup. |
| base/env | `tests/v2/nx07_migration_scope.test.mjs:12/:17` | 2 | NX75 Linux supervision explicitly rejects Darwin. |
| base/env | `tests/v2/nx46_so_release_metadata.test.mjs:139` | 1 | Same `content/v2/so16/art.json` generation mismatch. |
| base/env | `tests/v2/nx48_asset_manifest.test.mjs:233` | 1 | Same SHA-256-repository fixture `i1_manifest_pin_invalid`. |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Same NX08 session startup exit 1 before the case bodies run. |
| base/env | `tests/pages/build_pages.test.mjs:175/:449` | 2 | Same real-plan refusal list and stub-only dry-run assertion. |
| base/env | `tests/pages/glb_parts.test.mjs:156` | 1 | Same real-plan refusal list. |
| base/env | `tests/pages/nx83_release_fixture_lifetime.test.mjs:12/:39/:73` | 3 | Same barrier/input/helper observations and child inventories. |
| base/env | `server/test/i1a_economy.test.js:50` | 1 | Same missing `/work/i1a-restart-XXXXXX` parent directory. |
| base/env | `server/test/i1e_internal.test.js:24` | 1 | Same missing `/proc/self/task/<PID>/children`, normalizing only PID. |

Replay commands are the unchanged test commands: `node --import ./tests/net/register.mjs --test --test-concurrency=1 <files>` for root/v2 failures; plain `node --test <files>` for the three Pages files; and `node --test --test-concurrency=1 test/i1a_economy.test.js test/i1e_internal.test.js` from each server cwd. Each ran under its recorded deadline. `base-selector-{initial,world,slices,ridge,g16a,i1e-activation,v2-env,pages,server-initial}.{tap,exit}`, `final-selector-server-replay.*`, and `failure-audit.json` retain commands' outputs, per-case names, diagnostics, counts, and exits. The additional BASE I1e proof file passed 3/3. BASE Pages replay: 42 pass / 6 fail; BASE v2 environment replay: 60 / 12; BASE I1e activation: 10 / 1; BASE G16a: 2 / 1; BASE slices: 12 / 1; BASE ridge: 0 / 1; BASE cache profiles: 0 / 2; BASE initial geometry/watchdog batch: 5 / 4. All these replays had zero skips.

The **NO-GO reason is the incomplete required selector**, not these BASE-identical failures. Both 2,700-second attempts and their missing summary lines are retained; no complete aggregate is synthesized.

## A7 — scope and review

`git diff --stat "$BASE"`, `git diff --check`, the changed/untracked WRITE_SET audit, and the staged-path audit are recorded in `a7-*`. Exactly the six approved runtime/tool files and this report are committed on `mac/CZM1`, with the required Vietnamese message and co-author trailer. Read-only scanner/baseline/tests/i18n/landmark sources and census rows remain byte-identical (`readonly-hashes.json`, empty `read-only-tests-ci.diff`). The six runtime/tool source hashes stayed frozen through both selector attempts (`frozen-runtime-hashes.json`).

Final `E/self_review.md` checks TASK 1–6 and A1–A7 against the committed tree, includes each command and its evidence, and records **A6 FAIL**. All functional/source/scope requirements pass. Required selector acceptance remains incomplete, so GO is forbidden.

## Ratchet rule for every other package

Per owner file, `node tools/check_i18n_js.mjs --ci` must exit 0 after rebase on noibo: no new fingerprint (path+rule+literal+occurrence) and no count growth; fixing one file never buys debt in another; a same-total substitution fails. New js files (js/nq/**, js/schools/** …) start at 0 findings. Vietnamese UI text only via imported `t/tf` keys present in both dictionaries, a const-bound `tr=(vi,en)=>lang==='en'?en:vi` with `const lang`, `{vi,en}` literal leaves, or content JSON; never inside a later-reassigned binding's initializer; never as a literal inside callbacks passed to `.tr/.tx/.t(`-named members; proper names only exact baseline rows. Never edit `tools/i18n_js_baseline.json`.

## CZM1 (2026-11-13)

Ratchet acceptance requires the assertion to finish, not merely survive an early CI process failure. A lower total is insufficient: making a translator provable can change an existing rule fingerprint inside a mutated initializer. Check both new fingerprints and per-owner growth after each real runtime fix, retain the Vietnamese landmark value, and prove computed imports unchanged before refreshing a source pin. This lesson is recorded here because `KNOWLEDGE.md` is read-only for CZM1.

STATUS: NO-GO: A6 selector timed out twice at 2700s; no TEST_SELECT summary line
