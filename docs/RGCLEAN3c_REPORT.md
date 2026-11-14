# RGCLEAN3c — transport route-sheet ordinals

## Change and scope

The one-based stop ordinal now uses the existing registered nametags `disc` UiText: `uiFormat(contentText(TEXT, 'disc'), {d: i + 1})`, drawn with `drawUiText`. There is no new copy, table, public API, route catalogue, task sequencing, traffic or performance change.

Pinned dispatch BASE: `c189e81ceb28a6e4f6498526b72524ed6d7530d2`. Historical anchor: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. Code/test commit: `38f59ecb8c6bd866fd9dc10661a3ada93a2e67d3`, branch `mac/RGCLEAN3c`, Vietnamese subject. RGCLEAN3a merge `a5ae80c2c46e0183054456b7cfeb8980614c297b` is an ancestor of BASE; the exact `NOIBO_MERGED RGCLEAN3a ...` proof is in `admission.log`.

Only WRITE_SET paths change: `js/jobs4/transport/route_sheet.js`, `tests/pages/rgclean3c_slice.test.mjs`, this report. No test-oracle or incidental edits outside WRITE_SET. No install, fetch, child agent, push, deployment, restart or shared-process cleanup was used. KNOWLEDGE remains unchanged; lessons are recorded below.

Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3c`.

## A1 — exact release census and assets

All five attached RGCLEAN-assets SHA256SUMS entries pass, including the 1,406,094,552-byte pack. The isolated pin is `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`, exactly 2,798 tree entries. Every plan uses its Git alternate object directory. Audio is intentionally unattached; existing local Git audio objects suffice for unchanged immutable audio pin `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. No asset/audio pin changes or fetches. Evidence: `assets-sha256.log`, `assets-tree.txt`, `admission.json`.

`planBuild` is unchanged and reads committed source. For **both phocang and haiphong3d**, candidate and E-only RELEASE each equal the full raw dispatch error multiset minus the one owned occurrence: source-context **B → B−1 (37 → 36)** and all errors **dispatch total → total−1 (37 → 36)**. Zero other removals and zero additions. No coordinate filtering, deduplication or absolute-count oracle is used. Every retained per-row expression/reason/occurrence/source SHA and raw location equals BASE. All four facade rows remain, including `1207:26` twice. Previously cleared rows remain clear, and siblings retain their dispatch state.

Removed occurrence: `js/jobs4/transport/route_sheet.js:42:247`, expression `String(i + 1)`, reason `Unresolved scalar conversion`, occurrence 1. Its dispatch source SHA-256 is `9d36a2fbf0e8b06fbe0f4b6ceeb4e9df662bda5991a55c7c9de0d8528c19de37`. Four inserted lines map the replacement draw to **46:234** and its UiText expression to **46:250**; all remaining source bytes are identical after reversing only the imports/registration and this expression replacement. The historical anchor has the same target expression at 42:247.

Raw per-row evidence: `{base,candidate,release}-plan-{phocang,haiphong3d}.json`; exact independent comparison: `release-plan-comparison.json`, `compare-plans-final.log`. Each plan retains every error and occurrence, plus selected path/OID/size/kind records. These are plans, not full builds.

E-only RELEASE commit `8fa210572d649471d1e89b13f0deed721dabc27b` switches only NQ/SCHOOLS/v2 defaults ON; NQ sync remains OFF. The production branch exports all defaults OFF. The unchanged `tests/v2/v2def_flag.test.mjs` pin is identical in BASE, candidate and rehearsal, and candidate passes 5/5. Rehearsal is not an ancestor of the branch. Evidence: `release-snapshot.json`, `contracts.json`.

## A2 — real UiText, parity and mutation controls

The new regression self-loads `tests/net/register.mjs` as its first statement, then dynamically imports repository modules. It uses unchanged `checkContent`/`releaseText`, the complete shipped source-module provider, real public-place inputs and the complete raw dispatch source multiset. Its whole-file family gate passes with zero owned errors. Controls reject added, removed, changed and duplicate rows; restoring the single original scalar expression restores its precise diagnostic. Added raw sinks, an unregistered inline table and a one-language pair are rejected. The existing registered table is selected for shipping and strict-scanned.

The exact final test bytes run on BASE with unchanged production source: A4 list **24 tests, 22 pass, 2 fail, 0 skip**; plain new regression **6 tests, 4 pass, 2 fail, 0 skip**. Both failures are the expected source assertions exposing the old scalar sink. Candidate A4 list **24/24**, and plain regression **6/6**, zero failures/skips. Evidence: `base-red-final-a4.tap`, `base-red-plain.tap`, `candidate-a4-expanded.tap`, `candidate-plain-expanded.tap`. BASE RED is a required successful negative control, exit 1.

Thirty-six frozen BASE captures cover vi/en, all three production ranks, no stops with and without canvas, one stop, reordering, and each rank's production minimum/maximum counts (3/4/5/6 stops). Real imports and an import-stripping VM use actual UiText functions and shipped JSON, without fake minting. Independent BASE-repeat/candidate-import/candidate-VM comparison is **108 exact complete captures**. It compares numbers, access-point rather than door projection, font/fill/alignment, operation order, route polylines, DOM trees, suggested routes, keyboard/drag actions, locks, defensive order copies, optional callbacks, listener removal and double disposal. Legacy rack exports and absent-canvas slots remain valid. BASE's existing empty-assignment canvas TypeError is preserved. No source stop catalogue or task object changes.

All first 24 frozen captures remained byte-identical when the 12 production-boundary cases were added. Full captures and hashes: `base-paint-{raw,sha256}.json`, `paint-parity{,-raw}.json`, `parity.log`. RNG calls are zero on both versions. Route/rack create no typed geometry buffers or cache, so buffer/cache payload parity is N/A; their complete mutable route/listener state is captured. The planner and every other production byte remain unchanged. An initial cross-realm VM fixture failure was corrected in the test; no runtime workaround or fake UiText was introduced.

Registration inventory (existing neutral template; zero new leaves/copy):

| Owner / registration / draw | Table / key | vi / en | Occurrence / authority |
| --- | --- | --- | --- |
| `js/jobs4/transport/route_sheet.js:5:14` / `46:234` | `content/v2/ui/nametags.json` / `disc` | `{d}` / `{d}` | 1; numeric `d: i + 1` via `uiFormat` |

Registration fingerprint: `f83ff1ca4883f7e87d63b75aeee88ea1827a50f59b99eb996aeb4e69b9e2570f`; full inventory: `i18n-owner-fingerprint-deltas.json`. Both language settings render identical ordinal values using the existing language-neutral leaf.

## A3 — brand, i18n and immutable baselines

BASE and candidate each exit 0 for these unchanged CLI gates:

```sh
timeout -k 5s 300s node tools/ci_brand_grep.mjs --json
timeout -k 5s 300s node tools/check_i18n_js.mjs --ci --json
timeout -k 5s 300s node tools/check_i18n_content.mjs --ci --json
```

JS findings **9050 → 9050**, route-sheet owner **21 → 21**, zero new fingerprints, zero owner-count growth, zero removals/allowance. Content findings **167 → 167**, exact equal vectors. `scanBrandText` on the changed JS and `scanContentJson` on every changed/new/registered table (the existing nametags table only) have zero hits. The real new regression records these source/table scans. No JS/content baseline, proper-name rule, checker or shared helper changes.

All **38** protected checker/ui_text/build/brand/i18n/flag/asset/registered-table/baseline paths match BASE SHA-256 byte-for-byte, including binary gzip baselines. A first evidence helper decoded gzip as UTF-8; it was corrected to hash original Git bytes before the final comparison. No protected file was edited. Evidence: `{base,candidate}-{brand,i18n-js,i18n-content}.json`, `i18n-owner-fingerprint-deltas.json`, `protected-{base,final}-hashes.json`, `verify-deltas-final.log`.

## A4 — selector and BASE replays

Preview: `full=false`, 594/1822 files, all three original WRITE_SET changes included. Required `rg4a_classifier` is additionally covered by the separate A4 run. No FULL fallback was needed and the full suite was never run. `selection-coverage.json`, `selector-preview-final-scope.json` retain the complete reach/selection evidence.

Existing selected browser-driven cases in `tests/club_form.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs` and `tests/v2/nx276_needs_d2_glyphs.test.mjs` ran headless as selected and passed. Their DOM checks disable GPU/WebGL and make no GPU claim. NX125/NX142 selected Node cases passed; their separate standalone GPU acceptance modes were not invoked. `selector-browser-references.json` and raw selector success lines document the distinction. The new slice regression is Node-only.

Actual command (110-minute cap includes the Mac-wide slot wait; every selector command has at least a 90-minute timeout):

```sh
timeout -k 5s 6600s env GIT_ALTERNATE_OBJECT_DIRECTORIES=/Users/macstudio/hp-world-work/macq/jobs/RGCLEAN3c/incoming/inputs/box-attach/RGCLEAN-assets/objects node /Users/macstudio/hp-world-work/macq/jobs/RGCLEAN3c/incoming/inputs/box-attach/primer/test_select.mjs --base c189e81ceb28a6e4f6498526b72524ed6d7530d2 --run --no-cache --concurrency 2 --test-timeout 180000
```

The selector completed with actual exit **1**. It waited 20 minutes for the Mac-wide test slot, then followed the selector's documented overflow policy. All **593** runnable selected files executed; the preview's additional watchdog file received the declared Darwin quarantine. No FULL fallback or full suite was used.

Literal result:

```text
TEST_SELECT pass=7003 fail=71 files=593 ms=3827218 skip=24
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

The final case-by-case audit covers **71 failure records**: **68** have identical BASE/candidate structured errors (including assertion actual/expected), and **3** are the explicitly verified owned-row-only build-vector improvement described below. All **70 detailed original selector error blocks** match a raw BASE or candidate replay after only the documented normalization; the remaining NX21 aggregate parent has the same subtest-failure error on both versions. All **24 skip/todo records** match BASE (23 skips and one existing todo), with the Darwin quarantine recorded separately. There are zero new failure, skip, timeout, signal or cache differences. `selector-replay-coverage.json`, `selector-vs-replay-details.json`, `selector-details-final.json`, `selector-run-result.json` and `finalize-selector.log` retain the complete accounting.


Completed failure replays use the selector's original loaders, modes, concurrency 2, asset alternates and installed resources. Each child has `timeout -k 5s 1200s`; each file keeps the original `--test-timeout=180000`. The pinned BASE checkout has only the exact new regression copied untracked; its production source remains BASE. BASE and candidate share the same existing server/QA dependencies through E-only symlinks. No installation occurred.

| Replay | Cases | Failure records | Result / evidence |
| --- | ---: | ---: | --- |
| Root E10 + NX86 | 9 | 5 | Exact equality; `root-replay-comparison.json` |
| V2 isolation | 27 | 7 | Exact equality; `isolation-replay-comparison.json` |
| V2 Linux/fixture and nested NX21 | 75 | 51 | Exact equality with aligned resources; `v2env-aligned-replay-comparison.json` |
| Build-pages | 34 | 2 | Precisely the owned diagnostic removal; `pagesbuild-replay-comparison.json` |
| GLB-parts | 10 | 1 | Precisely the owned diagnostic removal; `pagesglb-replay-comparison.json` |
| Server I1a/I1e | 14 | 2 | Exact equality; `serveri1-replay-comparison.json` |
| Server NX140 + PostgreSQL skip | 4 | 3 | Exact equality in repeated full-file runs; `servernx140-repeated-replay-comparison.json` |
| Initial skips/todo | 18 | 0 | 4 skips + 1 todo identical; `skips-replay-comparison.json` |
| Other optional-tool skips | 79 | 0 | 15 skips identical; `otherskips-replay-comparison.json` |
| Server Windows/PG skips | 11 | 0 | 3 skips identical; `serverskips-replay-comparison.json` |

The root E10 environment-contract registry omissions and v2 offGraph findings exist identically on BASE. Server I1a requires `/work` and server I1e requires `/proc/self/task/<PID>/children`; both assertions reproduce exactly on BASE. NX86 needs Linux `prctl`; I1e uses `/proc`; NX07/NX21/NX75/NX76 have Linux fixture/tool paths, including absent `/opt/box/game-shot.mjs`. These Mac/environment failures are distinguished from upstream source failures in the raw per-case records. Every failed case is compared, including NX21 nested children and its aggregate parent. Assertion names, codes, actual/expected values, reasons and duplicate occurrences are retained. Only worktree roots, explicit TAP/ISO timing, the NX08/NX140 mkdtemp suffixes, diagnostic Node PID and `/proc/self/task/<PID>/children` PID are normalized; numeric assertions are unchanged.

The three build refusals are **not claimed to be identical base/env diagnostics**: each full vector changes from dispatch to dispatch minus exactly the owned ordinal row. The comparison checks the complete actual/expected/error objects and allows only that exact removed row and its two textual presentations. The dry-run stubbed deployment-guard case retains actual 1 / expected 2; no real Cloudflare command/account or deployment was used. No shared test was weakened or edited, and no early-assertion or filename waiver is used.

NX140 initially passed its two fault-injection cases on both BASE and candidate while the valid-sequence case failed the existing `child-rss-ceiling` resource baseline on both. Repeating the identical full-file commands reproduced all three original failed assertions on both versions, with complete errors/actual/expected equal after only the documented temp-path normalization. The authoritative original-failure replay is `base/candidate-servernx140-repeat2-*`; first-run results are retained as `base/candidate-servernx140-*`. No memory number, limit, counter or request identity is normalized. The optional disposable PostgreSQL row-lock probe is identically skipped on both.

An initial BASE replay lacked two installed-resource symlinks and produced an extra NX07 fixture failure. That evidence remains as `base-v2env-*`; the authoritative matched-resource run is `base-v2aligned-*` versus `candidate-v2env-*`. All raw logs, JSONL assertions, run argv/cwd/exit/resource records, comparisons and the final selector-to-replay index are retained in E.

The selector's existing I1e `/proc` failure left two fixture descendants alive. Only PIDs 55695 and 55694, created in this session, were terminated after separate live ancestry/start-identity/cwd verification under the owned selector timeout. The failure was retained. Replays use the same narrowly scoped containment after the recorded `/proc` failure, with validation before each signal. `selector-i1e-cleanup.json`, `owned-process-creation.jsonl` and each `*-cleanup.json` document this. No process was selected by name, port or base SHA.

## A5 — diagnostic, pins, scope and cleanup

`timeout -k 5s 300s env HPW_DEBUG_DIR=E node tools/waterbfs.mjs`: exit 0, all five destinations reachable; image retained in E. `timeout -k 5s 900s node tools/diag.mjs --port 53919 --software --quality lite`: exit 0, tier 1, SwiftShader software renderer, hpReady 92,933 ms, start 97,107 ms, all entities OK and **zero JS errors**. This is functional software-boot evidence only, with no GPU/performance claim. The ephemeral 127.0.0.1 server serves the committed worktree and immutable Git assets and is closed normally; `diag-{server,result,server-closed,requests}.json`, `diag.log`, `diag.stderr` retain proof. No shared port or process was signalled.

Source syntax and `git diff --check` pass. There are zero new stale executable source pins; historical dispatch vectors and the unchanged i18n baseline remain historical evidence. All 16 required code contracts and upstream merge proof pass in `contracts.json`. Exported signatures, Activities/Board v1/fishing/kite boundaries and every unrelated tracked path remain identical to BASE. Rehearsal flags are excluded. Final scope/name/stat/status and report equality are recorded in the closing audit.

## Closing audit and committed snapshot

`closing-audit.json` records the final branch/HEAD, exact diff name/stat/status, syntax exits, all protected hashes, code/test byte equality to the tested code commit, report SHA-256 and equality of the two report copies. The report is excluded from shipped selection. The local report-only commit is recorded in `final-commit.json`; it changes only this document. Final-HEAD plans for both projects are retained as `final-plan-{phocang,haiphong3d}.json` and independently checked in `final-plan-comparison.json`: full source rows, errors and every planned file remain identical to the tested code commit, and errors remain exactly BASE minus the owned row. The completed item-by-item acceptance audit is `self_review.md`.

## Test oracles updated

None. All shared tests and helpers remain byte-identical to dispatch BASE.

## Incidental

None. No census, registry or snapshot fixture was rebaselined outside WRITE_SET.

## Lessons

Use the existing neutral `disc` authority for numerical ordinal displays; no new text or allowance is needed. A VM test using imported real UiText must preserve the object realm expected by `uiFormat`, or load the full UiText implementation in that realm. Keep complete dispatch multisets, duplicate occurrences and independent BASE paint captures; a single numeric-sink cleanup must not rebaseline siblings.

## MERGE_ADVICE

GO for the owned route-sheet ordinal slice. Merge the local source/test and report commits based on pinned BASE `c189e81ceb28a6e4f6498526b72524ed6d7530d2`; final commit metadata is in `final-commit.json`. Keep the E-only RELEASE rehearsal out of production history. Preserve all 36 remaining dispatch findings and let their owners clear them independently. Linux CI should rerun the recorded base/env cases; this report grants no blanket waiver to shared tests. The source/test bytes tested here are fixed at `38f59ecb8c6bd866fd9dc10661a3ada93a2e67d3`.

STATUS: GO
