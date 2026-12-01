# NX275 — Food HUD and cooking captions in VI/EN

Pinned BASE: `5751c086cb89c3bd1cdaa054c7762c0a18439341`; initial HEAD matched BASE.
Branch: `mac/NX275`. Native macOS arm64, CPU functional checks, installed dependencies.
Implementation commit: d99186d2d5950d2beb9627aeefc37c689858e30b. Final reporting commit is recorded in `OUT/commit.txt`.
`OUT=/Users/macstudio/hp-world-work/jobs-out/NX275`; repository and OUT reports are byte-identical.

The HUD resolves `root.lang`, then its owner document language, then Vietnamese,
using the existing pair bridge rule. It translates its own ARIA/chrome, built-in
station and four filter tabs, generic job/drink captions, feedback display, and
all five rieu/six phin stage words. Traditional dish names and unknown supplied
labels remain authored. All 30 dish labels are covered. Control labels, arbitrary
gauge words, normalized state/task data, and observer payload bytes remain owned
by their callers. The optional `lang` helper input defaults to VI; stage and ramp
decisions are reused, with no new public export, content key or stored schema.

## Validation and commands

All acceptance commands use the supplied `OUT/deadline.mjs` wrapper. The helper
was created before acceptance; BASE was recorded before production edits.

```sh
deadline(){ node "$OUT/deadline.mjs" "$@"; }
BASE=5751c086cb89c3bd1cdaa054c7762c0a18439341
SELECTOR=/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs
```

| Gate | Exact command after `deadline` | Exit and result | Evidence in OUT |
| --- | --- | --- | --- |
| A1 behavioral red | `900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx275_food_hud_language.test.mjs` | 1; 11 pass / 10 fail / 0 skip or TODO | `base-red.tap`, `base-red.exit`, `source-before.json`, `base-overlay.json` |
| A2 same final regression | Same command as A1 | 0; 21 pass / 0 fail / 0 skip or TODO | `final.tap`, `final.exit` |
| A3 required regressions | `1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g4b_hud.test.mjs tests/v2/g4b_geometry.test.mjs tests/v2/g5aK_callers.test.mjs tests/v2/nx66_food_host_resize.test.mjs tests/v2/i1e_proof.test.mjs` | 0; 40 pass / 0 fail / 0 skip | `regressions.tap`, `regressions.exit` |
| A3 selection JSON | `180 node "$SELECTOR" --base "$BASE" --json --no-cache` | 0; valid JSON, full=false, 512/1507 files | `selection.json`, `selection-summary.json`, `selection-validation.exit` |
| A3 selection refusal guard | `30 node --input-type=module -e 'import fs from "node:fs";const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));if(x.full!==false)throw Error("selection_refused");' "$OUT/selection.json"` | 0; unique nonempty selected paths and reasons also checked | `selection-validation.exit` |
| A3 selected run | `1800 node "$SELECTOR" --base "$BASE" --run --no-cache` | 124 on both attempts; aggregate unavailable, required gate incomplete | `selector.tap`, `selector.exit`, `selector-command.json` |
| Exact-file base comparison | `2400 python3 "$OUT/compare-failures.py" "$OUT/partial-failed-files.json"`; then `60 python3 "$OUT/adjudicate_failures.py"` | 1 raw comparison; 0 adjudication after isolated retry; 12 files / 30 shared assertion failures | `failure-comparison.json`, `failure-comparison-commands.json`, `exact-base-status.txt`, `failure-base-restore.json` |
| Helper preservation | `60 node --import ./tests/net/register.mjs "$OUT/helper-probe.mjs" final` | 0; 117 default results exactly equal pinned base, plus 234 non-language comparisons | `helper-base.json`, `helper-final.log` |
| A4/A4b localization | `180 node tools/check_i18n_js.mjs --ci --json` | 1 on BASE and final; same 14 inherited findings/growth, no WRITE_SET findings | `i18n-base.json`, `i18n-final.json`, `i18n-comparison.json` |
| A4 whitespace | `60 git diff --check "$BASE"` | 0 | `diff-check.log`, `diff-check.exit` |
| A4 scope/stat | `60 git diff --stat "$BASE"`; `60 git diff --name-only "$BASE"`; `60 git ls-files --others --exclude-standard` | All 0; five allowed files, no incidental files | `diff-stat.txt`, `diff-names.txt`, `untracked.txt` |
| Contracts | `60 node "$OUT/contracts.mjs"` | 0; 7 Requires, 3 promised exports and preserved state getter; 2 admission regexes | `contracts.json`, `contracts.log` |
| Scope/brand/source audit | `90 node "$OUT/source-audit.mjs"` | 0; 8 preserved source regions, 31 read-only files unchanged, zero unallowed brand hits | `source-audit.json`, `source-audit.log` |
| Post-commit release identities | Exact supplied planBuild/i1RefusalIdentity command in `release-check.sh` | 0; new refusal identities exactly `[]` (rechecked after report commit) | `new_refusals.json`, `new_refusals.exit` |

The decisive EN assertion mounts actual `createFoodHud` with authored look data
and a valid rieu state. On BASE it observes `Trạng thái nấu` and `Nổi tảng`; final
observes `Cooking status` and `Floating curds`. No missing export, setup failure,
timeout, skip or TODO is counted as the required red. The final 21-case test and
fixture were rerun unchanged on the pinned base, then restored with hash checks.
Tests cover VI/unset/EN, root/document precedence, six jobs, every station,
30 dish labels, four tabs, eight feedback beats, all stage rows, ramp keys and
boundaries, caller text, event IDs/bytes, focus, input, resize, stable updates,
held cancellation, CSS sharing and cleanup. Controlled DOM/kit ports are copied
from the NX66 fixture; no test module, sibling control job or audio job is imported.

The selector and mandatory commands name **513 distinct files**, counting every
file once (`test-file-counts.json`). Actual selector identification line; no final
aggregate TEST_SELECT line was emitted:

```text
TEST_SELECT_INFO base=5751c086cb89c3bd1cdaa054c7762c0a18439341 changed=5 selected=512/1507 full=no graph_ms=2242 parsed=4588 reparsed=4588
```

## Inherited results and retained attempts

The 12 reported failed files were replayed on candidate and exact pinned BASE.
After the isolated migration retry, 30 failing assertion records have the same
locations, codes, expected/actual values and stable diagnostic details on both.
Per the MAC rule they are listed as **base/env**:

| File | Matching inherited cause |
| --- | --- |
| `tests/i18n/nx131_js_scan.test.mjs` | Existing localization ratchet findings outside WRITE_SET |
| `tests/pages/build_pages.test.mjs` | Existing planner source-context refusals and platform authentication-fixture exit |
| `tests/pages/glb_parts.test.mjs` | Same existing planner source-context refusals |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | Same child barrier/input-lifetime assertions |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Native supervisor requires Linux facilities |
| `tests/v2/g16a_ingestion.test.mjs` | Existing generated `content/v2/so16/art.json` mismatch |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | Same existing 390 px day flag-off style-parity assertion |
| `tests/v2/i1e_activation.test.mjs` | Missing Linux `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | Two Linux-only migration fixture failures |
| `tests/v2/nx46_so_release_metadata.test.mjs` | Same existing generated art output mismatch |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Supervisor requires Linux `/proc` and process subreaping |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Same unsupported-platform fixture startup rejection |

The first structured comparison exited 1 and remains unaltered. Two NX83 JSON
messages differ only in PID, duration and the hash of timing-bearing TAP output;
all assertion values and issue arrays match. The initial candidate-only NX07
115000 ms mutation timeout passed on isolated retry, as it did on BASE. That
retry still exits 1 for the two unchanged Linux-only fixture failures. Exact
retry argv is the same registered Node test command, restricted to
`tests/v2/nx07_migration_scope.test.mjs`, with TAP and the failure reporter added;
`nx07-candidate-retry.tap`/`.jsonl`/`.exit` retain it. `adjudicate_failures.py` exits
0 and requires all remaining stable details to match; raw comparisons, scoped
telemetry differences and the resolved timeout remain in `failure-comparison.json`,
`nx83-diagnostic-comparison.json` and `failure-adjudication.json`.

**A3 remains incomplete.** Both exact 1800-second selected runs exited 124:
first in Pages and second in the server group. Neither emitted an aggregate
`TEST_SELECT pass=...` line. The first is `selector-attempt1.tap`/`.exit`; the
second is `selector.tap`/`.exit`. Full=false and the unchanged 512-file selection
were validated, and the new 21-case regression passed in both attempts. The
selector and required commands name 513 distinct files; completion of all 513
is not asserted. The task calls the A3 deadline exact, so a longer deadline was
requested asynchronously. No amendment had been received when this report was
finalized. The missing required aggregate is the NO-GO reason.


The initial selected run reached its 1800-second deadline in Pages checks, exit
124. It is retained in `selector-attempt1.tap`/`.exit`. A Linux `/proc` cleanup
assertion had already failed and left two detached interval fixtures alive.
Only descendants proven to belong to this selector and that exact fixture were
terminated after the failure was recorded. Ownership, process groups and signals
are retained in `owned-process-inspect.json` and `owned-process-cleanup-selector.json`.
The second attempt uses the identical selector argv and promptly reaps only those failed
fixture descendants (`owned-process-cleanup-selector-retry.json`). No test,
assertion or selection is removed, and no exit is ignored. Any exact-file base
cleanup is recorded in `base-comparison-cleanup.json`.

The localization command has identical inherited newFindings in `js/lm/index.js`
and `js/phone/house.js`, with identical growth in `js/lm/index.js`. The task allows
this BASE exception: neither changed runtime file has a finding. Total findings
decrease from 9600 to 9590; HUD 7 to 0 and stages 3 to 0. Literal VI/EN leaves and
finite ID maps provide the captions; English map values are ASCII. No localization
baseline or generated content is edited.

Earlier development attempts are retained: the initial test fixture queried its
frame as a descendant; this was corrected before production edits. A supplemental
probe had a newline syntax error; the source audit initially exceeded its Git
buffer. Both were corrected and rerun, with failed logs preserved. They are not
used as behavioral red or successful gate evidence.

## Contracts, scope and limits

Requires are checked against BASE with JavaScript `RegExp(...,'m')`; final
Provides are checked the same way and exercised by the actual functions.
Admission logs remain runner-owned. Supplied merged evidence matches both gates:

```text
NOIBO_MERGED G4bFU 27b6ecc3 13:53 (log:2221)
NOIBO_MERGED NXPc dd99270c2 16:31 (log:9905)
```

Only `js/jobs4/food/hud.js`, `js/jobs4/food/stages.js`,
`tests/v2/nx275_food_hud_language.test.mjs`, `tests/v2/fixtures/nx275/environment.mjs`
and this report change. Incidental edits: none. The source audit proves that state
normalization, foodLayout, pointer/resize handlers, NXPc stable-update/disposal,
frame append structure, geometry/steam and existing URL lines are byte-identical.
The original feedback payload construction is retained. Generated look data,
presentation/control owners, existing tests/fixtures, localization baselines,
release manifest and KNOWLEDGE remain unchanged. No new census row is added.

The final `git grep -n --untracked` audit covers changed exports/files, selectors
and caption literals across tests, server tests and tools: 155 hits in 56 files.
Every hit is classified in `consumer-classification.json`; exact grep argv and
exit 0 are in `consumer-hits-command.json`. All existing hits are read-only;
new test/fixture hits are in WRITE_SET. Brand checks use `scanBrandText` with
`validateAllowlist` on the unchanged current allowlist; unallowed hits: zero.

Functional DOM/module evidence applies here; world diagnostics, water BFS,
visual geometry and GPU/performance certificates are inapplicable. Selected CPU
browser consumers run in separate sequential groups and close in finally; no
real-GPU claim is made. No installs, shared baseline/pin changes, secret access,
child agents, push, deployment, release or service restart occurred. Commits stay
on `mac/NX275`. The mandatory final item audit is `OUT/self_review.md`.

## NX275 (2026-11-12)

Translate the feedback display independently from its observer bytes, and obtain
stage words through stageModel so translation reuses the original decisions.
Keep host layout/update code intact and prove both visible language and non-text
outputs against the pinned base.

STATUS: NO-GO: A3 selector timed out twice at the exact 1800-second limit; required aggregate unavailable.
