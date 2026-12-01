# NX276 — Approved needs glyphs

Base: `5751c086cb89c3bd1cdaa054c7762c0a18439341` (recorded before edits).
Branch: `mac/NX276`. Source validation commit: `e9e2c331a2e4d211aefdb1dbe3333114c33b562f`. The final amendment updates this report only; all six code/test/manifest inputs retain their verified hashes (`code-commit.json`).
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX276/`.

The existing Fullness and Energy groups now use the approved D2 symbols inline beside their existing HTML labels. Each decorative SVG has an 18×18 viewport on the approved 24 grid, `aria-hidden="true"` and `focusable="false"`. Numeric progressbars, translated labels and low-state words remain the accessible source. The injected document creates all nodes; minimal documents without namespace creation retain HTML-only output. The sprite URL is a literal resolved against `import.meta.url`.

The owner token, STATS masks, solo refresh, effect deduplication/events, per-viewer hide preference and cleanup are unchanged. There is no new group, layout frame, polling, registry, route, content key, schema or asset. Sprite, catalogue and needs CSS bytes match the pinned base. Evidence covers CPU DOM structure and geometry only.

## Contracts and scope

All seven source REQUIRES passed against the pinned base (`contracts-base.json`). Dispatch supplied both required merge-log lines, and both commits are verified ancestors of the base:

```text
NOIBO_MERGED G10F ab0db9eb 03:30 (log:1626)
NOIBO_MERGED NXPa 5bbe28d58 23:58 (gộp lại box/NXPa) (log:11525)
```

All three final Provides checks pass with multiline regular expressions, and the existing exports remain compatible. The write-set audit passes for exactly seven files, the changed-file brand scan has zero unallowed hits, and all 179 reference hits across 71 files are classified (`audit.json`, `brands.json`, `reference-census.json`). The literal stat loop and ring creation remain for the read-only NX163 parser.

The incidental G10 test edits are restricted to its Element/document namespace fixture and replacement of the obsolete no-SVG assertion. Existing numeric and lifetime assertions remain intact. The sole manifest census change adds the approved reference identity to `baseRefusals`, re-sorts its rows and updates only count and digest. No other pins or baselines are refreshed.

## Commands and results

All validation commands use `node "$OUT/deadline.mjs" SECONDS ...`, abbreviated below as `deadline SECONDS ...`. `$OUT` is the evidence directory above. Each captured command has an adjacent `.command.json` and `.exit` file.

| Gate | Exact command after the deadline duration | Result / evidence |
| --- | --- | --- |
| A1 | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx276_needs_d2_glyphs.test.mjs` | Exit 1, actual use count 0 versus 2; `base-red.tap`. Test and fixtures were written before production edits. The final fixture revision also reproduces this failure in `base-red-final-fixtures.tap`. |
| A2 | Same A1 command | Exit 0, 7 passed, no skips/TODO; `final.tap`. Covers exact symbols, namespace, decorative a11y, VI/EN HTML, fitting geometry, disabled zero work, STATS, real solo refresh, hidden storage, independent owners and disposal. |
| A3 regressions | `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g10_hud.test.mjs tests/v2/nx64_needs_hud_owner.test.mjs tests/qa/nx163_icon_closure.test.mjs tests/v2/g10_owner10.test.mjs tests/v2/i1e_proof.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx47_layout_provenance.test.mjs` | Exit 1: 53 passed, one inherited NX46 output mismatch. I1e passes. `regressions.tap`. |
| NX46 exact-file base comparison | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx46_so_release_metadata.test.mjs` | Exit 1: same assertion at line 168, `content/v2/so16/art.json`; 6 passed, 1 failed. `base-nx46.tap`. Classified base/env, outside this deliverable. |
| A3 selection | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache` | Exit 0; `selection.json` is valid and `full` is exactly false. |
| A3 selection guard | `deadline 30 node --input-type=module -e 'import fs from "node:fs";const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));if(x.full!==false)throw Error("selection_refused");' "$OUT/selection.json"` | Exit 0; `selection-guard.log`. |
| A3 selected run | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache` | Exit 124 on both attempts. First stopped during pages checks; retry reached the server group. 510 unique files were selected, with no selection entries removed and no full override. The full selection did not complete. `selected-attempt1-timeout.tap`, `selected-run.tap`. |
| A4/A4b i18n | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | Exit 1 on final and exact base, with identical ratchets: 14 existing newFindings (1 in `js/lm/index.js`, 13 in `js/phone/house.js`) and existing growth in `js/lm/index.js`. Zero findings/growth name a write-set path. `i18n-comparison.json` proves the base-failure exception; the baseline is unchanged. |
| A4 scope | `deadline 60 git diff --check "$BASE"`; `deadline 60 git diff --stat "$BASE"`; `deadline 60 git diff --name-only "$BASE"`; `deadline 60 git ls-files --others --exclude-standard` | All exit 0; exactly seven authorized files, no untracked paths. `diff-check.log`, `diff-stat.log`, `diff-paths.log`, `untracked.log`. |
| Release refusals | Required `planBuild` / `i1RefusalIdentity` multiset comparison at HEAD versus `$BASE` (literal argv in `new_refusals.json.command.json`) | Extraction exits 0, but the required one-row gate FAILS: two identities, only one authorized. `new_refusals.json`, `refusal-validation.json`, `refusal-messages.json`. |

The first green attempt exposed two test-fixture assumptions: the solo context needed running mode to consume energy, and effect objects must be compared by value. That failed run is retained in `final-initial.tap`. Production behavior was not changed for either correction.

The first selector capture mixed stderr diagnostics into its JSON file; validation rejected it. A shell sequence mistakenly began a partial run, which was interrupted (exit 124, `selected-initial-interrupted.tap`). The corrected capture separates stderr, validates JSON and refuses `full !== false` before the bounded selected attempts.

Literal retry information line (no completion `TEST_SELECT pass=...` line was emitted, so no completion total is invented):

```text
TEST_SELECT_INFO base=5751c086cb89c3bd1cdaa054c7762c0a18439341 changed=7 selected=510/1507 full=no graph_ms=2538 parsed=4588 reparsed=4588
```

All 13 reported failing files were rerun by exact filename at BASE in root/v2/pages/other groups, serially with the corresponding register mode. The full argv and exits are in `base-selected-*.tap.command.json`; group exits are 1/1/1/1. No unfinished server work is claimed verified. The seven task files and original index were restored byte-for-byte (`selected-base-comparison.json`). Focused files are counted once within the 510-file selection.

`selected-failure-classification.json` records 28 matching base/env failures, one introduced pin failure, and one unresolved G17b viewport. Base/env covers Linux `prctl`/`/proc`/resource fixtures, existing generator and asset-planner failures, and the existing localization ratchet. NX83 has the same assertion with unavailable resource counters and zero tree RSS on both trees; its temporary paths/timings vary. G17b's CSS identity failure varies by viewport across BASE runs; the final 1280-night case remains unmatched and is not promoted to base/env. Base/env failures are not used alone as the NO-GO reason.

The first BASE preflight rejected a full-index reset that cleared this Mac's omitted-file flags before any tests ran. Its `finally` restored files and index. The corrected run changed only the task's index entries and preserved unrelated flags (`base-harness-incident.json`, `base-worktree-check.json`). A second exact-file G17b BASE run investigated viewport variance (`base-g17b-repeat.tap`, exit 1), with restoration verified.

The first complete selected-run attempt reached its 1,800-second deadline before all groups finished (exit 124, `selected-attempt1-timeout.tap`). The exact selector command is retried with automated fixture cleanup after the final I1e case; the selected file set is unchanged.

The selected I1e smoke fixture failed on this host and left two idle descendants after the file's final test case had completed. Those task-owned processes were identified through the selector's process tree and terminated with SIGTERM, preserving every test result and the failure (`selector-idle-cleanup.json`). No test was removed or changed. The fixture also emitted asynchronous lifecycle-log errors after its cleanup; these remain in the selected log.

## Internal planner blocker

The mandated census row changes `baseRefusals.sha256` from `5d1f3528a01db2d002afb631084657a720d46242a64dc5c9317ea41240ca2451` to `8cdd5f6b38d31f410dab60b7fdc1f9c5ef43ec10da37d541265003d2db597f8e` (count 2,836 → 2,837). The only added identity is `{class:"reference",path:"js/v2/needs_hud.js",messageSha256:"e36d157b802456ef33b02bb6338b00b5714efbe449f02bd098d28781aab8cd6a"}`.

`tools/v2/internal_build.mjs:13,93` independently pins the old digest. Calling the real `planI1InternalBuild` with its default overlay throws `i1_dispatch_refusals_pin_mismatch` before planning on final (`internal-pin-final.log`, exit 1), while BASE accepts the digest (`base-internal-pin.log`, exit 0, `pinAccepted:true`). The probe certifies only the digest guard, not its other existing plan errors. NX48's unchanged producer/no-implicit-effect case fails with this mismatch on final and passes on BASE. The executable pin is outside the write set, and refreshing another pin is explicitly prohibited; it remains untouched. This introduced failure is a deliverable blocker, separate from base/env. `internal-pin-census.json` classifies its read-only callers. A coordinated owner-authorized pin update is required before GO.

## Post-commit refusal gate

The required public `planBuild` identity multiset comparison at committed HEAD versus BASE exits 0 but returns **two** new identities, so its exact-one acceptance gate fails (`refusal-validation.json`, gate exit 1). Both concern the same existing sprite:

```text
js/v2/needs_hud.js → assets/v2/d2-icons.svg không có trong bản dựng
  messageSha256: 48356eb056db286512c943e0897d384b78b02fe3f9136f179f6e6e4434de3814
js/v2/needs_hud.js → ../../assets/v2/d2-icons.svg (assets/v2/d2-icons.svg) không có trong bản dựng
  messageSha256: e36d157b802456ef33b02bb6338b00b5714efbe449f02bd098d28781aab8cd6a
```

The second identity is the sole authorized census row. The first remains unallowlisted; no extra census row, pin refresh, URL concatenation or evidence filtering is introduced. Feature code is frozen for the final validation/report window. This additional introduced release-gate failure also forbids GO.

Post-commit I1e proof passes **3/3, no skips/TODO**, exit 0:

```sh
deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/i1e_proof.test.mjs
```

Its deterministic-partition assertions do not certify zero rejected identities. The dedicated new-refusal gate above remains failed. Exact comparison command:

```sh
deadline 900 node --input-type=module -e 'import {planBuild as P} from "./tools/build_pages.mjs";import {i1RefusalIdentity as I} from "./tools/v2/internal_build.mjs";const ids=c=>P({repo:".",commit:c,date:new Date(0)}).errors.map(m=>JSON.stringify(I(m)));const L=new Map(),A=[];for(const k of ids(process.argv[1]))L.set(k,(L.get(k)||0)+1);for(const k of ids("HEAD")){const n=L.get(k)||0;if(n)L.set(k,n-1);else A.push(JSON.parse(k));}console.log(JSON.stringify(A));' "$BASE" > "$OUT/new_refusals.json"
```

## NX276 (2026-11-12)

An external sprite can be installed inside the existing HTML label without adding grid rows or covering numeric values. A separate real injected Document verifies namespace ownership and browser geometry; disabled and minimal-document paths still need explicit coverage. A refusal census and an executable digest pin are independent contracts that need coordinated authorization. Preserve Mac omitted-file flags during BASE comparisons, and keep selector diagnostics separate from JSON before validation.

Follow-up for the NX163 owner: `tools/qa/v2_icon_closure.mjs:425,708` still hardcodes `NEEDS_ICON_NOT_INSTALLED`, and its regression expects that label. This read-only classifier remains stale after these glyphs are installed; it is not refreshed in this job.

STATUS: NO-GO: internal planner pin mismatch and two new public refusals where one is allowed; selected run incomplete and one G17b viewport unresolved
