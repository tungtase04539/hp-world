# NQ03 — Phòng truyền thống and exhibit atlas

Base: `dca2e681ced61daac69584470e6bcc69097ea852`. Branch: `mac/NQ03`. Tested feature tree (before the report): `21ed92b09514d08949f9423500f7f59cb1eb7e36`. Final commit is recorded separately in the output directory after committing, to avoid a self-referential report hash.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ03`. Native arm64 macOS; preinstalled dependencies only. No push, deployment, release, installation, child agents, credential access, or manual process termination. The deadline wrapper checks descent from its own child and task-owned cwd before signals. `KNOWLEDGE.md` remains read-only; the lesson is below.

The cell is 12 × 7.5 × 4.2 m with cream `#edd9a1`, wood and brass, twelve panel slots, two procedural glass cases (drum, bell, grade book, ink pen and pith helmet), names and source reading stands, and a decor dedication slot beside the corridor door. The NQ00 kit merges geometry by material. Fifteen text surfaces share one material and one 4×4 atlas; unused tiles remain wood. No shadow maps; cube environments only at tiers 2–3. No portraits, logos, photos, anthem, or hard-coded history or real names. Default feature wiring is unchanged; NQ13 imports this feature.

## Visibility and text provenance

`visibleMilestones(history)` accepts an array or `{milestones}`, sorts by year then id, and keeps only strict `approved === true` with a valid HTTP(S) source. H/M qualify; L additionally needs `ownerOk` matching YYYY-MM-DD and nonempty `ownerQ`. The fixture's unsigned L and sourceless H traps are excluded. The signed L is retained. Pending is exactly `conf !== 'H' && !ownerOk`.

Tables must arrive registered with `contentTable` at their importer. JSON references are passed through; no fetching occurs here. Text is minted with `contentText`, source and year templates use `uiFormat`, URL hosts use `uiSlice` with indices from `uiPlain`, and lossless wrapping draws only through `drawUiText`. VI/EN fallback labels live in the room JSON. No text is truncated. Names include only strict approved figures. Dedication text/signature are parameters; showing an input does not certify its facts or claim any new owner approval.

The self-written fixtures have sixteen fictional milestones: nine sourced approved H, two approved M (one signed), one unapproved M, unsigned and signed approved L, unapproved H and an approved H without sources. Exactly twelve are visible and one is pending. Figures are fictional: two approved and one excluded. The live base history is also validated by a test that never skips; its content is not copied into this feature.

## API for NQ13 / NQ09

- `CELL_ID = 'nq_truyen_thong'`; `cellData()` returns the deeply frozen validated table.
- `buildCell({tier, history, plaques, lang})` returns `{group, cell, setHistory, entriesFor, stats, dispose}`. Tier defaults to 1; anything except integer 0–3 throws TypeError. Language is fixed for this room instance.
- NQ13 must load Be Vietnam Pro 400/600 with Vietnamese glyph coverage before the first build; the synchronous atlas bakes the currently available font. The QA driver awaits U+1EA0–U+1EF9 before construction.
- `setHistory(history, plaques)` refreshes existing tiles and groups without allocating another canvas or changing geometry. Missing, invalid or unregistered external content leaves its surfaces plain. `dispose()` frees geometry, materials, environments, texture and canvas once and is idempotent.
- `entriesFor('view_01' ... 'view_12')` returns that panel's contiguous group; unknown or non-panel points return `[]`. Over twelve entries are balanced across all panels with no dropped row. The fixture yields twelve distinct entry ids; synthetic twenty-row data retains every year.
- Each entry has `{id, year, text, sourceLine, pending, domains}`. Text fields and domains are UiText; `domains` enables the distinct-domain source tile. Explicit row ids are preserved. Missing ids use `y<year>_<n>` with a 1-based index in sorted visible rows. NQ13 passes each row id as `exhibit_view` `detail.id` for NQ09 (and can also fill the older contract's `exhibitId` field). Grouped panels can yield more than one reading event; NQ03 itself does not emit a visit event.
- `to_hanh_lang`: `cell_link`, `o.to = 'nq_hanh_lang'`. `view_01`…`view_12`: `view_exhibit`, `o.panel = panel_01`…`panel_12`, about 0.9 m from the corresponding slot centre. `view_names` / `view_sources` expose the text reading stands. `teacher`: `teacher`, `o.teacherRole = 'history'`. Every point has VI/EN labels; all are BFS reachable with the special 0.25 m / 0.3 m radius semantics copied inside the test.
- `createExhibitAtlas({tier, entries, names, dedication, strings, lang})` returns `{texture, uv, update, dispose}`; `uv(key)` returns `{u0,v0,u1,v1}` inside one of sixteen disjoint tiles. Keys are `panel_01`…`panel_12`, `names`, `sources`, `dedication`, `spare`. Size is 1024² at T0–1, 2048² at T2–3. Raw strings at text inputs throw TypeError.

## A0–A5 validation

`BASE` is the pinned SHA above, `OUT` is the evidence directory, `TS` is the actual MAC_ATTACH selector at `/Users/macstudio/hp-world-work/macq/jobs/NQ03/incoming/inputs/box-attach/primer/test_select.mjs`; `dl` invokes `$OUT/deadline.mjs` with seconds. The stale local noibo ref was not used. `requires.json` checks the sixteen source prerequisites on `git show "$BASE":<path>`; NQ00/TXP1a log-marker absence is the stated Mac pre-merge exception. `final_gate.log` was neither read nor written.

| Gate | Command | Exit | Evidence / result |
| --- | --- | --- | --- |
| A0 | dl 90 node "$OUT/setup_checks.mjs" | 0 | requires.json; conventions.md (16/16 prerequisites; no final_gate.log access) |
| A1 | git grep -n -E "js/nq\|content/nq\|nq_truyen_thong\|history\.json" "$BASE" -- tests/** tools/** | 0 | census.txt |
| A1 | dl 300 node tools/pre_c2c_content.mjs (before edits) | 1, inherited | pre_c2c.base.json; 1,970 errors |
| A2 red | dl 600 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq03_room.test.mjs tests/nq/nq03_exhibit.test.mjs (detached base) | 1, expected | base-red.tap; base-red-check.json: [] versus 12 years; 0 !== 12; no missing-module/SyntaxError/skip witness |
| A2 final | dl 600 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq03_room.test.mjs tests/nq/nq03_exhibit.test.mjs | 0 | final.tap: 14 pass, 0 fail, 0 skip |
| A2 preload | dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nq/nq03_room.test.mjs tests/nq/nq03_exhibit.test.mjs | 0 | final-preload.tap: 14 pass, 0 fail, 0 skip |
| A3 | OUT="$OUT" dl 900 node tools/qa/gpulock.mjs run -- node "$OUT/shots.mjs" | 1 twice | shots.log; shots-retry.log: native lease busy; no renderer started |
| A3 queued | OUT="$OUT" dl 1380 node "$OUT/shots.mjs" (read-only cell_view driver; acquireGpu(..., 20 min)) | 1 | shots-queued.log; shots.json if acquired |
| A4 core | dl 900 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq00_contract.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/i18n/nx131_js_scan.test.mjs | 0 | regression-core.tap: 45 pass, 0 fail, 0 skip |
| A4 runtime | dl 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/net/interior_scene.test.mjs | 0 | regression-runtime.tap: 39 pass, 0 fail, 0 skip |
| A4 staged census | dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs | 0 | staged-census.tap: 16 pass after new files were added to the index |
| A4 content | dl 300 node tools/check_i18n_content.mjs --ci | 0 | check_i18n_content.log: no new findings |
| A4 JS | dl 300 node tools/check_i18n_js.mjs --ci | 0 | check_i18n_js.log: no new findings |
| A4 brand | dl 300 node tools/ci_brand_grep.mjs | 0 | ci_brand_grep.log; release_gate.json: 0 hits on new JSON and fixtures |
| A4 early content | dl 300 node tools/pre_c2c_content.mjs | 1, inherited | pre_c2c.json; pre_c2c.detached-base.json; exact same 1,970 errors, including 2 existing NQ04 errors; 0 errors in NQ03 files |
| A4 release | dl 180 node "$OUT/release_gate.mjs" | 0 | release_gate.json: both new JS files errors=[]; 3 new JSON files hits=[] |
| A4 selection | dl 180 node "$TS" --base dca2e681ced61daac69584470e6bcc69097ea852 --json --no-cache | 0 | selection.json; selection.log: raw full=tests/nq/fixtures/nq03/history.json được 43 test dùng (> 40) |
| A4 execution | dl 2400 node "$TS" --base dca2e681ced61daac69584470e6bcc69097ea852 --run --no-cache | NOT RUN (forbidden full) | test_select.log: raw full=true; no exception granted; no native TEST_SELECT summary |
| A5 | git diff --stat "$BASE"; staged/untracked scope + Provides check | 0 | scope.json; diff-stat.txt; five Provides regexes pass; no outside edit |

### Geometry budget

| Tier | Node calls | Node triangles | Allowed calls (budget − 12) | Allowed triangles (80%) |
| --- | --- | --- | --- | --- |
| 0 | 9 | 1278 | 28 | 9600 |
| 1 | 9 | 1390 | 43 | 16000 |
| 2 | 9 | 1502 | 58 | 28000 |
| 3 | 9 | 1614 | 78 | 40000 |

### Metal captures

Not captured: the two native CLI attempts each timed out acquiring the shared lease, followed by a 20-minute acquireGpu timeout with all three host slots busy. No browser or renderer started. Therefore PNGs, loaded FontFace coverage, frame-1 GPU counters and luma/crop gates remain unverified. shots.json records the attempts and empty capture list. The prepared driver uses an ephemeral server, the read-only cell_view.html and existing font stylesheet, registered fictional fixtures, gpulock, and ANGLE Metal; no tools/nq source was edited.

### Selector and inherited findings

Raw selector output:

```text
TEST_SELECT_INFO base=dca2e681ced61daac69584470e6bcc69097ea852 changed=8 selected=1631/1631 full="tests/nq/fixtures/nq03/history.json được 43 test dùng (> 40)" graph_ms=1685 parsed=4817 reparsed=4817
Unavailable: the unmodified selector requests the forbidden full suite; no full suite was launched.
```

The raw selector counts 43 fixture consumers, including 41 existing broad metadata/census consumers and the two new tests. Its helper threshold is 40, so it expands to all 1,631 files even though the pre-expansion affected set is 367. `selector_trace.txt` and `affected_plan.json` preserve the cause and exact affected plan. A full suite was not launched. Exception: not granted; the required full=false and --run gates remain failed.

The pre-edit, detached-base and final early content audit have identical 1,970 errors. Two name the existing read-only NQ04 `hoi_truong.js`; none name NQ03. These are recorded as inherited findings, not repaired outside the write set. All named regression commands pass without skips. The selected run was not executed, so no selected-test failure is classified as base/env. This does not change the successful named regression results.

## Scope, gaps and self-review

Changed paths are confined to the eight NQ03 write-set files. Incidental: none. `scope.json` and `diff-stat.txt` record the final path check and the five matching Provides exports. No NQ00/NQ05, shared text, interior, tool, existing test, baseline or knowledge source is changed. `self_review.md` maps TASK 1–5 and A0–A5 to commands and artifacts.

Outstanding: shared GPU lease unavailable; Metal captures missing; selector forces forbidden full suite

## NQ03 (2026-11-13)

Registered JSON arrays require an array key path for numeric `contentText` indices (`[index]`). Keep URL-host extraction inside the registered UiText token using `uiSlice`. The Node canvas stub measures every character at 14 px regardless of font size; lossless atlas fitting must adjust leading as well as type. Track kit temporaries as well as retained render resources when proving idempotent disposal. The fixture selector's broad census edges can trigger its helper threshold without shared fixture use; preserve the raw selection and never silently launch a forbidden full suite.

STATUS: NO-GO: shared GPU lease unavailable; Metal captures missing; selector forces forbidden full suite
