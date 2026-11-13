# NQ03 — Phòng truyền thống and exhibit atlas

Follow-up NQ03FU on pinned base `1aa0c2629f1b0c727f3f810a8ad5045aa57296ac`, branch `mac/NQ03FU`. The NQ03 implementation and review commit `882800ba0` are already merged in this base. The historical report is retained as `original-NQ03_REPORT.md` in the evidence directory.

Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/NQ03FU`. Native arm64 macOS, Node 24.22.2, preinstalled dependencies, local assets only. No push, deployment, installation, child agents, credential access, or termination of any other job’s process. `deadline.mjs` bounds long commands and verifies descendant PID and task-owned cwd before any timeout signal. `KNOWLEDGE.md` stays read-only; the lesson remains below.

The cell is 12 × 7.5 × 4.2 m, with twelve panels, two procedural glass cases and three reading stands. Fifteen text surfaces share one material and a 4×4 atlas. This follow-up changes documentation and adds one test; room and atlas APIs, fixtures, UVs, NQ00/NQ05 and shared text code stay unchanged. Fixture content is fictional test data; these captures do not establish historical facts, owner approval or confirmed milestones.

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

## Geometry budget

| Tier | Node calls | Node triangles | Allowed calls (budget − 12) | Allowed triangles (80%) |
| --- | --- | --- | --- | --- |
| 0 | 9 | 1278 | 28 | 9600 |
| 1 | 9 | 1390 | 43 | 16000 |
| 2 | 9 | 1502 | 58 | 28000 |
| 3 | 9 | 1614 | 78 | 40000 |


## A3 — native Metal evidence

Command, from the worktree:

`node E/deadline.mjs 1800 node tools/qa/gpulock.mjs run -- node E/metal-captures.mjs`

Exit 0. The temporary driver serves `tools/nq/cell_view.html` from an ephemeral loopback port and supplies an adapter in E. It registers the unchanged fixture tables with `contentTable`, waits for Be Vietnam Pro **400 and 600**, including every glyph U+1EA0–U+1EF9, then calls the real `buildCell`. Loaded FontFace metadata and readiness/build timestamps are in `metal-captures.json`. One headless Chrome 157.0.8103.51 holds the shared Apple GPU lease; browser and server close normally.

| Tier | Live `__hp.gpu` | First room frame calls / tris | `measure()` | Luma stddev | Console/page errors |
| --- | --- | --- | --- | --- | --- |
| 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 9 / 1390 | 9 / 1390 | 70.51806 | 0 |
| 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 9 / 1614 | 9 / 1614 | 69.82149 | 0 |

These counters belong to **room frame 1, at the full-room camera, before any close-up**. The viewer's counter bookkeeping preserves the parent `renderer.info.render` values over nested environment renders; it adds no GPU draw or warm-up. T3 performs ten nested environment renders, so Three's internal `renderer.info.render.frame` is 11 while the room frame is 1. `served-cell-view.html` and `capture-adapter.mjs` retain the exact served instrumentation; no repository tool was edited. `capture-manifest.json` hashes all 54 PNGs; `capture-validation.json` passes 60 metadata, font, luma, atlas-text, crop-dimension and cleanup checks. `visual-review.md` records the image inspection.

For each T1/T3, E contains:

- `metal-t{1,3}-frame1-room.png`: original 1440×1000 full-room frame.
- `metal-t{1,3}-panel_01.png`, `metal-t{1,3}-panel_11.png` and matching `-2x.png`: native close-ups and nearest-neighbour 2× crops of the projected text quad. Panel 11 is the fixture's 2020 item and visibly retains “chờ xác nhận”.
- `metal-t{1,3}-stands-minus-z.png`: names, sources and dedication together, viewed from −z. Individual `names_slot`, `sources_slot`, `dedication_slot` PNGs and 2× crops show the complete text. The names A/B, example.org/example.net and Vietnamese dedication/signature are drawn and legible. The corridor-door camera sees their plain +z wooden backs by design.
- `metal-t{1,3}-phone-panel_01.png` and `phone-panel_07`…`12.png`: 390×844 native frames, plus 2× crops; `phone-west-sheet.png` gathers each tier's six west panels. Review confirms consistent paper proportions, even west-panel typesetting, readable Vietnamese diacritics and no stretched or clipped text. T1 is softer than T3 at its 1024² atlas resolution but remains legible.

The new Node raycast regression confirms that `view_names` and `view_sources` encounter the −z text quad before the wood; it also checks the dedication front. No surfaceGeometry change is needed.

### Host AMD 890M / D3D11 review

The task supplies the host review observation: T3 was reported as 3 calls / 162 triangles after the environment-cube pass, whereas `measure()` gives 9 / 1,614. The Metal first-room-frame measurement agrees with the latter. The host review also identified the deliberately blank +z stand backs and requested the −z view now captured above. Review commit `882800ba0` keeps each paper quad's aspect and starts body type at tile × .075; both changes are present in these Metal frames.

No host review PNGs were attached (MAC_ATTACH: none), and the existing report contains no host frame paths. Their original binaries have not been inspected or recreated; the host observations above are attributed to the supplied task. `host-review.json` records this provenance and limitation. Original host PNGs remain unavailable in the job inputs.

## A4 — explicit regression list

Each listed test runs separately and sequentially with `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=180000 <file>`, bounded by `deadline.mjs 600`. “register” adds `--import ./tests/net/register.mjs` before `--test`. The last row runs `node tools/check_i18n_content.mjs --ci`. `explicit-gates.mjs`, `explicit-regression.json` and per-file logs preserve commands, exits and durations. The 23 existing test files passed **324 / 0 / 0**. Including the new follow-up file, the full explicit list is **24 test files, 327 / 0 / 0** (pass / fail / skip); its additional preload run is 3 / 0 / 0. The content audit exited 0.

| Explicit file / gate | Mode | Exit | Pass / fail / skip | Evidence in E |
| --- | --- | --- | --- | --- |
| `tests/nq/nq00_contract.test.mjs` | plain | 0 | 18 / 0 / 0 | `explicit-01-nq00_contract.test.mjs.log` |
| `tests/nq/nq01_controller.test.mjs` | plain | 0 | 22 / 0 / 0 | `explicit-02-nq01_controller.test.mjs.log` |
| `tests/nq/nq01_layout.test.mjs` | plain | 0 | 8 / 0 / 0 | `explicit-03-nq01_layout.test.mjs.log` |
| `tests/nq/nq01_panel.test.mjs` | plain | 0 | 16 / 0 / 0 | `explicit-04-nq01_panel.test.mjs.log` |
| `tests/nq/nq03_exhibit.test.mjs` | plain | 0 | 8 / 0 / 0 | `explicit-05-nq03_exhibit.test.mjs.log` |
| `tests/nq/nq03_followup.test.mjs` | plain; also register | 0 / 0 | 3 / 0 / 0 each | `followup-plain.tap`, `followup-preload.tap` |
| `tests/nq/nq03_room.test.mjs` | plain | 0 | 7 / 0 / 0 | `explicit-06-nq03_room.test.mjs.log` |
| `tests/nq/nq04_hall.test.mjs` | plain | 0 | 12 / 0 / 0 | `explicit-07-nq04_hall.test.mjs.log` |
| `tests/nq/nq05_content.test.mjs` | plain | 0 | 12 / 0 / 0 | `explicit-08-nq05_content.test.mjs.log` |
| `tests/nq/nq06_ceremony.test.mjs` | plain | 0 | 18 / 0 / 0 | `explicit-09-nq06_ceremony.test.mjs.log` |
| `tests/nq/nq07_board.test.mjs` | plain | 0 | 38 / 0 / 0 | `explicit-10-nq07_board.test.mjs.log` |
| `tests/nq/nq08_teachers.test.mjs` | plain | 0 | 17 / 0 / 0 | `explicit-11-nq08_teachers.test.mjs.log` |
| `tests/nq/nq10_sfx.test.mjs` | plain | 0 | 19 / 0 / 0 | `explicit-12-nq10_sfx.test.mjs.log` |
| `tests/nq/nq12_world.test.mjs` | plain | 0 | 13 / 0 / 0 | `explicit-13-nq12_world.test.mjs.log` |
| `tests/v2/g23_client.test.mjs` | plain | 0 | 6 / 0 / 0 | `explicit-14-g23_client.test.mjs.log` |
| `tests/v2/g23_places.test.mjs` | plain | 0 | 8 / 0 / 0 | `explicit-15-g23_places.test.mjs.log` |
| `tests/i18n/nx131_js_scan.test.mjs` | plain | 0 | 13 / 0 / 0 | `explicit-16-nx131_js_scan.test.mjs.log` |
| `tests/pages/czp1_source_context.test.mjs` | plain | 0 | 50 / 0 / 0 | `explicit-17-czp1_source_context.test.mjs.log` |
| `tests/rel1_worker_imports.test.mjs` | register | 0 | 5 / 0 / 0 | `explicit-18-rel1_worker_imports.test.mjs.log` |
| `tests/a11_lm_budget.test.mjs` | register | 0 | 16 / 0 / 0 | `explicit-19-a11_lm_budget.test.mjs.log` |
| `tests/e10_hermetic_census.test.mjs` | register | 0 | 3 / 0 / 0 | `explicit-20-e10_hermetic_census.test.mjs.log` |
| `tests/nx225_hermetic_census.test.mjs` | register | 0 | 5 / 0 / 0 | `explicit-21-nx225_hermetic_census.test.mjs.log` |
| `tests/asset1_brand_grep.test.mjs` | register | 0 | 8 / 0 / 0 | `explicit-22-asset1_brand_grep.test.mjs.log` |
| `tests/net/interior_scene.test.mjs` | register | 0 | 2 / 0 / 0 | `explicit-23-interior_scene.test.mjs.log` |
| `tools/check_i18n_content.mjs --ci` | plain | 0 | content audit | `explicit-24-check_i18n_content.mjs.log` |

### New fails-on-base regression

`tests/nq/nq03_followup.test.mjs` self-loads register as its first statement and dynamically imports repository modules. It checks native first-room-frame counters against the real builder, font admission and capture references, the reading-face ray hits, and the documented explicit gate exits. It needs no browser, external evidence directory or installed package.

Detached base at `E/base` is pinned to the exact SHA above. With only the new test copied in, `node --test --test-reporter=tap tests/nq/nq03_followup.test.mjs` exits 1: **1 pass / 2 fail / 0 skip**, both failures are the missing Metal/regression evidence in the old report; the reading-face test already passes. Evidence: `base-red.tap`, `base-checkout.log`. Candidate plain/preload runs each exit 0: **3 pass / 0 fail / 0 skip**; see `followup-plain.tap` and `followup-preload.tap`. `base-red-preload.tap` repeats the same two base failures with register preloaded; `base-red-check.json` records matching test hashes.

### Selector

Command (from the worktree, with E/selector-tmp as TMPDIR):

`node E/deadline.mjs 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1aa0c2629f1b0c727f3f810a8ad5045aa57296ac --run --no-cache --concurrency 1 --test-timeout 180000`

Exit **1**, with the unmodified selector's actual lines:

```text
TEST_SELECT_INFO base=1aa0c2629f1b0c727f3f810a8ad5045aa57296ac changed=2 selected=43/1634 full=no graph_ms=1445 parsed=4822 reparsed=4822
TEST_SELECT pass=664 fail=15 files=43 ms=810120 skip=10
```

Only **43 of 1,634 files** ran: root/net 13, v2 11, Pages 2, other 17. `selector-plan.json` preserves those groups and preloads. No full suite ran; the original fixture-consumer expansion does not apply because fixtures are untouched. The supplied selector's ordinary test modes were preserved; the NQ03 browser captures ran headless on native Metal separately. None of the selected default cases required a browser launch. Ten existing skips are two R0 attachment opt-ins and eight missing Python/Pillow gates; no new or explicit-list test skipped.

All **15 selected failures** reproduce on the detached pinned base; test names, stable error fingerprints and unchanged test source hashes match in `base-comparison.json`. The new test passes all three selected cases. The base commands use the same plain/register mode as the selector; only the two failing Pages cases use `--test-name-pattern` to avoid repeating its successful, expensive build checks. Each base command is bounded by `deadline.mjs`.

| Selected failing file | Candidate / base failures | Classification | Matching reason | Base evidence / exit |
| --- | --- | --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 / 3 | base/env | `ENOENT: scandir '/proc'` on macOS | `base-fix2fu-watchdog.tap` / 1 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 | base/env | Python supervisor requires Linux `prctl` symbol | `base-nx86.tap` / 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 | base/env | NX75 supervisor explicitly rejects darwin | `base-nx07.tap` / 1 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 | base/env | Same Linux guard; startup-held assertion cannot reach its child | `base-nx75.tap` / 1 |
| `tests/pages/build_pages.test.mjs` (two named cases) | 2 / 2 | inherited | Existing source-context content findings, beginning `js/act3d/textures.js:41:20`; dry-run exits 1 before its expected stub-login exit 2 | `base-build-pages.tap` / 1 |

The Pages checks use `stub_wrangler.mjs`, dry-run outputs under E and synthetic account responses; no real Wrangler call or deployment occurred. No release/content checker was changed to suppress findings.

The Linux-only FIX2FU fixture leaves a busy-loop child and a blocked test worker after throwing on `/proc`. After the three errors were captured, only this session's two fixture children and their two blocked workers (candidate/base) were terminated. `owned-cleanup.jsonl` records each exact PID, ancestry to the deadline process that owns the task log, task-owned cwd and signal. No other job's process was signalled. Those four cleanup actions did not replace or hide the recorded failures.


```nq03fu-evidence
{
  "base": "1aa0c2629f1b0c727f3f810a8ad5045aa57296ac",
  "metal": [
    {
      "tier": 1,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "roomFrame": 1,
      "rendererFrame": 1,
      "calls": 9,
      "triangles": 1390,
      "lumaStddev": 70.51806296193863,
      "consoleErrors": 0,
      "fontWeights": [
        400,
        600
      ],
      "glyphCoverage": "U+1EA0-1EF9",
      "fontLoadedBeforeBuild": true,
      "roomPng": "metal-t1-frame1-room.png",
      "panel01Crop2x": "metal-t1-panel_01-2x.png",
      "pendingPanel11Crop2x": "metal-t1-panel_11-2x.png",
      "standsMinusZPng": "metal-t1-stands-minus-z.png"
    },
    {
      "tier": 3,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "roomFrame": 1,
      "rendererFrame": 11,
      "calls": 9,
      "triangles": 1614,
      "lumaStddev": 69.82149357064137,
      "consoleErrors": 0,
      "fontWeights": [
        400,
        600
      ],
      "glyphCoverage": "U+1EA0-1EF9",
      "fontLoadedBeforeBuild": true,
      "roomPng": "metal-t3-frame1-room.png",
      "panel01Crop2x": "metal-t3-panel_01-2x.png",
      "pendingPanel11Crop2x": "metal-t3-panel_11-2x.png",
      "standsMinusZPng": "metal-t3-stands-minus-z.png"
    }
  ],
  "westPanelsReviewed": [
    "panel_07",
    "panel_08",
    "panel_09",
    "panel_10",
    "panel_11",
    "panel_12"
  ],
  "phoneWidth": 390,
  "standTextReviewed": true,
  "regressions": [
    {
      "file": "tests/nq/nq00_contract.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq01_controller.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq01_layout.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq01_panel.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq03_exhibit.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq03_room.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq04_hall.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq05_content.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq06_ceremony.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq07_board.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq08_teachers.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq10_sfx.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nq/nq12_world.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/v2/g23_client.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/v2/g23_places.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/i18n/nx131_js_scan.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/pages/czp1_source_context.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/rel1_worker_imports.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/a11_lm_budget.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/e10_hermetic_census.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/nx225_hermetic_census.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/asset1_brand_grep.test.mjs",
      "exit": 0
    },
    {
      "file": "tests/net/interior_scene.test.mjs",
      "exit": 0
    },
    {
      "file": "tools/check_i18n_content.mjs --ci",
      "exit": 0
    },
    {
      "file": "tests/nq/nq03_followup.test.mjs",
      "exit": 0
    }
  ],
  "selectorPreflight": "TEST_SELECT_INFO base=1aa0c2629f1b0c727f3f810a8ad5045aa57296ac changed=2 selected=43/1634 full=no graph_ms=1415 parsed=4822 reparsed=4822",
  "selectorFailures": [
    {
      "file": "tests/fix2fu_watchdog.test.mjs",
      "classification": "base/env",
      "fail": 3,
      "baseLog": "base-fix2fu-watchdog.tap"
    },
    {
      "file": "tests/nx86_mackit_negative_fixture.test.mjs",
      "classification": "base/env",
      "fail": 4,
      "baseLog": "base-nx86.tap"
    },
    {
      "file": "tests/v2/nx07_migration_scope.test.mjs",
      "classification": "base/env",
      "fail": 2,
      "baseLog": "base-nx07.tap"
    },
    {
      "file": "tests/v2/nx75_migration_fixture_lifetime.test.mjs",
      "classification": "base/env",
      "fail": 4,
      "baseLog": "base-nx75.tap"
    },
    {
      "file": "tests/pages/build_pages.test.mjs",
      "classification": "inherited",
      "fail": 2,
      "baseLog": "base-build-pages.tap"
    }
  ],
  "fullSuiteRun": false,
  "selector": "TEST_SELECT pass=664 fail=15 files=43 ms=810120 skip=10",
  "selectorExit": 1
}
```

## Scope and limitations

Write set: `docs/NQ03_REPORT.md` and the new `tests/nq/nq03_followup.test.mjs`. Incidental: none. No runtime/API/fixture changes. GPU evidence covers this native Apple Metal browser and the unchanged fictional fixture; it is not a physical phone or AMD/D3D11 rerun. Raw host PNGs are unavailable in the supplied inputs; the supplied host review observations are recorded explicitly above. Native Metal A3 and the explicit regression list pass. The selector completed with only the 15 proven inherited/base-env failures. The allowed-write-set and unchanged-runtime checks are in `source-proof.json` and `scope.json`.

## NQ03 (2026-11-13)

Registered JSON arrays require an array key path for numeric `contentText` indices (`[index]`). Keep URL-host extraction inside the registered UiText token using `uiSlice`. The Node canvas stub measures every character at 14 px regardless of font size; lossless atlas fitting must adjust leading as well as type. Track kit temporaries as well as retained render resources when proving idempotent disposal. The fixture selector's broad census edges can trigger its helper threshold without shared fixture use; preserve the raw selection and never silently launch a forbidden full suite.

For first-frame GPU accounting, distinguish room frames from nested environment sub-renders; preserve parent counters before comparing with geometry budgets. Plain wooden stand backs require a separate −z view before judging whether atlas text is missing. A documentation follow-up can retain auditable capture metrics in a Node-tested evidence block without adding a runtime API or fixture consumer.

STATUS: GO
