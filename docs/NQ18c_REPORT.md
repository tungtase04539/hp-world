# NQ18c — self-declared school roles

BASE: `6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a`. Branch: `mac/NQ18c`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ18c`.

Completed the isolated NQ18 APIs and bilingual content. The 20 focused tests pass both plain and preloaded; the prescribed 91 regressions pass. The selector completed all 409 selected files. Its existing environment/historical failures are reproduced and classified below.

Feature and test source writes finished at `2026-11-12T23:07:33.095Z` (13/11 06:07:33 VN), before T+120. Their hashes stayed fixed through final validation; subsequent repository edits were the exact registry entry and report.

## APIs and integration

- `parseKhoa(input, nowMs, role)` returns `{ok:true,khoa?}` or `{ok:false,code}`. It uses UTC+7 year/month, ASCII digits, the specified 1920/start-year and 2–4-year limits, and the June school-year boundary. Successful years use U+2013.
- `createIdentity({storage,now,emit})` returns `get/set/clear`. Its only persisted record is `{role,khoa?,at}` at `hp3d.nq.role.v1`. Invalid JSON/schema returns null. Unavailable storage falls back to memory. Equal selections retain `at` and emit nothing. A changed selection emits `{type:'role_set',role}`; clearing an existing record emits that shape with `role:null` once.
- `createRolePicker({doc,L,strings,identity,onDone})` returns `open('first'|'panel')/close/dispose`. `shouldPromptOnEnter(identity)` tests absence of a valid record. The three role buttons, optional numeric-mode years input, code-specific inline errors, Escape/close, focus containment/return and 375px layout use inline styles. `L` selects the DOM language from the supplied roles pairs, and registered canonical content reaches DOM through `contentText/setUiText`.
- `createNqNametag({THREE,parent,lang,makeCanvas})` returns `update(record,inSchool)/dispose/stats`. Caller supplies the local player parent. At most one Sprite, SpriteMaterial and 512×128 CanvasTexture exist, at local y=2.15. Guest/outside/null removes and disposes live resources. Only a changed `uiPlain` label redraws. Stats expose live sprites/textures/materials, redraws and exact disposed texture/material totals. `lang` accepts a language string or getter.
- `createRoleTasks({identity,now,emit,storage,getPos,anchors,seats,events,lang})` returns `start/stop/available/progress/dutyHold/metTeacher/classroomWelcome/alumniLinesFor`. `available()` returns role-specific ids; titles/hints live in roles.json. `progress()` returns `{day,done,assignedSeat,duty:{duty_board,duty_water}}`; only `{day,done}` persists at `hp3d.nq.roletasks.v1`. `dt` is seconds, positions use x/z metres and a classroom-local `cell`. An unfinished hold resets outside 2m; a completed step survives the walk to its companion step. Role changes, stop and a new VN day clear partial holds. Completed task ids remain once per day across reload/role changes. Sorted unique seat ids use FNV-1a of `day + at`.
- NQ00 authoritative fields are `ceremony_phase {phase}`, `seat {cell,seatId}`, `badge_earned {badgeId}`. Events use `hp3d:nq`. Its closed `EVENT_TYPES` remains unchanged; `identity.js` exports frozen `NQ18_EVENT_TYPES` with `role_set` and `role_task`, plus `dispatchRoleEvent(detail,target)` for these extension payloads. Injected emit receives one detail object. Tasks own one listener only while started and create no timers.
- Defaults are `SITE.flagpole = {x:-241.235,z:246.688}` and the documented yard `SITE.plant = {x:-229.131,z:273.754}`. `DEFAULT_ROLE_ANCHORS` additionally documents the provisional classroom-local `duty_board={x:4,z:0.75,cell:'nq_lop_hoc'}`; NQ13/NQ02 must pass the final classroom point. All anchors are overridable.
- `classroomWelcome()` returns UiText for alumni (with normalized years or the no-years variant), false otherwise. NQ13 will pass this to NQ02's typed header receiver. `alumniLinesFor(nq_t01..nq_t04)` returns two DOM strings via NQ00 `L`, false for other roles/ids. There are no person names, identity/name fields, logos or brands.

## TASK and acceptance

| Gate | Result | Evidence |
| --- | --- | --- |
| TASK 1–5 | PASS | roles.json, four injectable modules, 20 focused tests |
| TASK 6 / A2 | PASS | base-red.tap, production-unchanged-at-red.exit=0, final.tap and final-preload.tap: 20 pass / 0 fail/skip/todo |
| A0 | PASS | CLAUDE.md, relevant KNOWLEDGE.md, attached DESIGN §2/§6 and TXP1 TEXT_RULE read; requires.json: 11/11 source/log checks on pinned BASE |
| A1 | PASS | census.txt: 859 base grep rows, one decision per row; no denied edit needed |
| A3 | PASS | role_matrix.json: 19 parse rows, four tag records, per-role activity/welcome matrix, exactly three student duty events across three VN days, zero guest events, zero listeners after stop |
| A4 named regression | PASS | regression.tap: 91/91, zero skip/todo; existing assertions unchanged |
| A4 i18n/brand | PASS with inherited content failure | brand.exit=0, i18n-js.exit=0; content strict exits 1 on candidate and detached BASE with identical 167 findings; roles.json has 45 non-excluded bilingual pairs and zero findings |
| A5 text/scope | PASS | text_gate.json: zero release-text, brand, JS-literal or roles.json i18n errors; 7 WRITE_SET files plus the authorized 4-line registry entry |
| Required selector | PASS with recorded base/env and inherited exceptions | `TEST_SELECT pass=4080 fail=33 files=409 ms=3073156 skip=16`; all 409 selected files completed; full=false |

The first focused assertion on unchanged production fails as `AssertionError: NQ18: years length 7 must be rejected`. The second fails as `AssertionError: NQ18: stored keys`. The final test version also fails on those two named assertions in the detached pinned BASE; there is no missing-import, syntax, timeout or skip reason for those regressions. New tests first import `../net/register.mjs` and dynamically load repository modules through a narrowly scoped `loadOrStub`.

`content-baseline-comparison.json` compares all 167 content diagnostics exactly. Only the summary inventory changes from 331 to 332 files because the new clean JSON exists; no baseline or census fixture was changed.

## Commands

All long commands use the NX242 deadline helper copied into E and strengthened to verify descendant PID ancestry and job-owned cwd before signaling. Evidence is outside the checkout.

```sh
dl 60 node "$E/preflight.mjs"
dl 60 git grep -n -E 'js/nq|content/nq|tests/nq|walk[A-Za-z]*\(.{0,65}(js|content|tests)|readdir[A-Za-z]*\(.{0,65}(js|content|tests)|CENSUS_ALLOW|sensitive_sites|ci_brand_grep|nx131|asset1|nx218|a14|rel1' "$BASE" -- tests tools
dl 600 node --test --test-concurrency=1 --test-timeout=540000 tests/nq/nq18_*.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/nq/nq18_*.test.mjs
dl 900 node --test --test-concurrency=1 tests/nq/nq00_*.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/sensitive_sites.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/check_i18n_content.mjs
dl 300 node tools/ci_brand_grep.mjs
dl 300 node tools/check_i18n_js.mjs --ci
dl 60 node "$E/matrix.mjs"
dl 90 node "$E/text-gate.mjs"
TMPDIR="$E/test-tmp" dl 4500 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --test-timeout 180000
```

## Selector and inherited failures

Exact result from the final official selector run (exit 1 because the preserved failures below remain):

`TEST_SELECT pass=4080 fail=33 files=409 ms=3073156 skip=16`

The final plan is 409/1631 files, full=false (selection-final.json). The exact new-file registry row adds 29 selected tests to the earlier 380-file plan. No full suite or SELECTOR_FULL fallback was run. The official runner retains its original grouping/concurrency; the explicit per-test timeout is 180000 ms and the overall deadline is 4500 seconds. Job-owned TMPDIR isolates fixed-name existing fixtures. All selected source files ran; no selected file was dropped.

| Selected failed file | Candidate / BASE failures | Classification |
| --- | ---: | --- |
| `server/test/i1a_economy.test.js` | 1 / 1 | base/env |
| `server/test/i1e_internal.test.js` | 1 / 1 | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 / 3 | base/env |
| `server/test/nx170_actor_gate.test.js` | 1 / 1 | base/env |
| `server/test/nx196_platform_gate.test.js` | 1 / 1 | base/env |
| `server/test/nx197_social_gate.test.js` | 1 / 1 | base/env |
| `server/test/nx203_safety_routes.test.js` | 1 / 1 | base/env |
| `tests/cityx_traffic_data.test.mjs` | 1 / 1 | base/env |
| `tests/fix2fu_watchdog.test.mjs` | 3 / 3 | base/env |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 2 / 2 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 | base/env |
| `tests/pages/build_pages.test.mjs` | 2 / 2 | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 / 1 | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 / 3 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 | base/env |
| `tests/v2/sevb_shelter.test.mjs` | 1 / 1 | base/inherited |

Every row has unmodified candidate/BASE test commands, exits, raw logs and structured errors under comparisons/. Counts are the candidate/BASE per-file replays. base-comparison-summary.json records the comparison. Source-root paths, the dynamic PID in /proc/self/task/<PID>/children and the generated NX140 evidence directory suffix are normalized only for comparison. The three NX83 failures retain identical actual=false, expected=true, operator, issues and all semantic diagnostic fields; only PID, duration, TAP hash and named mkdtemp suffixes vary (nx83-inherited-proof.json). SEVb fails at the same historical js/lm/index.js:29 translated literal: excluding only the four new ASCII role modules makes its entire guarded diff input byte-identical to BASE (sevb-inherited-proof.json). Its raw diagnostic growth is retained, not called byte-identical. The strict content tool exits 1 on both trees with the same 167 findings; the sole inventory difference is the additional clean roles.json.

Earlier attempts were interrupted for job-owned TMPDIR isolation, then to commit content before HEAD/working-tree snapshot tests, then to register the new JSON. They are excluded from final acceptance. NX111/NX112 pre-commit failures disappear on the committed tree; both candidate and BASE replays pass. FIX2FU and I1e leave their already-failed infinite fixtures alive on this Mac because their cleanup reads /proc. Only this job's verified PIDs were cleaned; current ancestor/cwd records are in owned-signals.jsonl, and the initial run's inherited process group/private log descriptor provenance is in initial-owned-run-cleanup.json. No other job's process or temporary files were signaled or removed. The detached pinned BASE was removed after every comparison completed.

Selected tests used their existing Node/default branches, including conditional headless browser paths where the selector invokes them. selector-browser-audit.json records those source branches; no extra GPU flag was added. Own tests and gates use Node only. No GPU, visual or performance claim is made.

## Recorded exits

| Gate | Command | Exit | Evidence stem |
| --- | --- | ---: | --- |
| A0 source contracts | `dl 60 node "$E/preflight.mjs"` | 0 | preflight |
| A2 first red | `focused plain command above` | 1 | base-red |
| A2 production unchanged at red | `git diff --exit-code "$BASE" -- js content` | 0 | production-unchanged-at-red |
| A2 final plain | `focused plain command above` | 0 | final |
| A2 final preloaded | `focused --import command above` | 0 | final-preload |
| Final regression on BASE | `same plain command in detached BASE` | 1 | final-test-on-base |
| A3 matrix | `dl 60 node "$E/matrix.mjs"` | 0 | matrix |
| A4 prescribed regression | `exact prescribed command above` | 0 | regression |
| A4 strict content | `dl 300 node tools/check_i18n_content.mjs` | 1 | i18n-content |
| A4 BASE strict content | `same command with detached BASE cwd` | 1 | base-i18n-content |
| Content diagnostic comparison | `dl 30 node "$E/compare-content.mjs"` | 0 | content-baseline-comparison |
| A4 brand | `dl 300 node tools/ci_brand_grep.mjs` | 0 | brand |
| A4 JS i18n | `dl 300 node tools/check_i18n_js.mjs --ci` | 0 | i18n-js |
| A5 typed text and scope | `dl 90 node "$E/text-gate.mjs"` | 0 | text-gate |
| Syntax | `dl 60 node "$E/syntax.mjs"` | 0 | syntax |
| Selective run | `official --base BASE --run command above` | 1 | selector-run |
| BASE error comparison | `dl 30 node "$E/summarize-comparisons.mjs"` | 0 | comparison-summary |
| BASE removal | `dl 60 git worktree remove --force "$E/base-worktree"` | 0 | base-worktree-remove |

Deadline wrappers and per-file comparison metadata retain exact argv/cwd. Logs named .tap use the configured Node reporter; their explicit pass/fail/skip/todo summaries are authoritative. Focused tests: 20/20 both modes; prescribed regression: 91/91; no focused or prescribed skips/todos. `diffstat.txt`, `text_gate.json`, `feature-frozen.json` and `self_review.md` complete A5 and the final audit.

## Incidental

`tools/pages_manifest.json`: one exact registry entry for the new `content/nq/roles.json`, 4 added lines and no removals, under MAC CENSUS INCIDENTAL (13/11). Removing only this entry makes the parsed manifest identical to pinned BASE; no glob, scanner, text exception or assertion logic changed. It resolves six duplicate missing-asset diagnostics from the three role modules. The new row has zero brand hits; two existing metadata hits in the full registry are identical to BASE. See registry_incidental.json. All feature/test/report files remain in WRITE_SET.

## Gaps and lesson

The tag is local only; remote players do not see it. NQ13 owns flag-gated wiring, local-player parenting/inSchool, role panel entry, final classroom anchor/seats and typed header delivery. The new JSON has its exact authorized incidental registry entry; remaining application wiring stays with NQ13. This package does not change network nametags, global boot, uniforms, interiors or feature defaults. Browser raster quality is not claimed by the recording canvas tests.

## NQ18 (2026-11-13)

Use the VN school-year boundary to distinguish current students from alumni. Keep identity storage limited to role, optional validated school years and timestamp. Persist only daily task completion; keep interaction holds and resource ownership local to each disposable instance. Mint formatted labels from registered bilingual content before drawing. KNOWLEDGE.md remains read-only as requested.

STATUS: GO
