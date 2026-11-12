# NX274 — Kitchen assistant and iced-tea controls use VI or EN

Result: NO-GO: selected validation incomplete: both exact 1800-second selector attempts timed out; final TEST_SELECT summary unavailable. The implementation and its new regression tests are complete. Raw selector failures and interruptions are retained; incomplete selection has not been reported as a pass.

Base recorded before edits: 5751c086cb89c3bd1cdaa054c7762c0a18439341. Implementation commit: 2ab1268f5a8206a2081b6fcc09baf2ecab41b7a8, branch mac/NX274. Evidence directory: /Users/macstudio/hp-world-work/jobs-out/NX274. Native arm64 macOS; installed dependencies only. Code source SHA-256: 41ab3bd55e5e49d61a341ad5820a69d9ef7a114414029a24d6e75bdc2d111fd4.

## TASK and behavior

The shared bridge resolves 63 finite literal vi/en leaves through its existing per-mount word() language selection. This covers secondary work actions, helper/station labels, all heat/doneness/leaf/slot/ice/spill/cut cues, retries, ticket ARIA, hob text and finished states for both real mounts. VI and unset output retain the original copy. Root and document EN variants are tested. Numbers, units, key legends and authored place/dish names remain in their original data.

Authored tea questions/replies and ingredient names still pass through word(). Action, station/order/cue, food/dialogue/reply IDs, enum/detail state and sound IDs retain their meanings. Tests compare every canonical event, timestamp, payload, final score, feedback ID and non-text presentation field across VI/unset/EN, including shipped perfect/average/sloppy, helper assignments, cooking/burn restart and tea spill/retry. The 40-character visible hint slice and full translated ARIA remain separate. An authored longer tea question exercises truncation and preserves Bến Bính.

The handler/language-selection/event-math section and hint/update/disposal/exports section are textually identical to BASE (unchanged-contract.json). Native secondary-button Enter/Space, focused reply controls, repeat suppression, mirrored gestures, tap/hold, blur/cancel, focus return, old tabindex, CSS leases and double disposal are exercised. Existing presentation APIs and sibling files are used directly. No public API, event, entitlement, route, content registry or storage schema was added.

## A1 and A2 — real red, final green

Tests and the copied minimal EventTarget DOM/kit/clock fixture were written before production changes. No .test module is imported for fixture helpers.

```sh
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx274_food_pair_language.test.mjs
```

Initial unchanged-production red: base-red.tap, exit 1, 13 tests: 9 pass / 4 fail / 0 skip / 0 TODO. Real enabled kitchen R1 is Rửa instead of Wash; real tea Pour is Rót instead of Pour. These are actual secondary controls, with no setup/import/ENOENT/timeout witness.

The final test file was also copied from the implementation commit into the actual detached pinned-base checkout: base-red-final.tap, exit 1, 19 tests: 10 pass / 9 localization failures / 0 skip / 0 TODO. final-test-on-base-setup.json proves production remained exact BASE and records the final test/fixture hashes. The original files were restored on mac/NX274 afterward (restored.json).

Final command after restoration: final.tap, exit 0, 19/19 pass, 0 skip, 0 TODO. Both actual mountPhuBep and mountTraDa use the real shared bridge and presentation with copied controlled DOM/ports. Source inventory, text/full ARIA, all leaf colours, all heat/doneness words, helper controls, slots/ingredients, cut retries, spill/timed touch retry, authored replies, keyboard/touch and cleanup pass.

## A3 — regressions and selector

```sh
deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g4c_mounts.test.mjs tests/v2/g4c_rules.test.mjs tests/v2/g4c_stage.test.mjs tests/v2/nx66_food_host_resize.test.mjs tests/v2/i1e_proof.test.mjs
```

regressions.tap: exit 0, 64/64 pass, 0 skip, 0 TODO. Counts are per command; overlapping files are not added to a combined total.

```sh
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache
# selection.json: valid JSON; full must be strictly false
deadline 30 node --input-type=module -e 'import fs from "node:fs";const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));if(x.full!==false)throw Error("selection_refused");' "$OUT/selection.json"
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache
```

Selection and validation exit 0: full=false, 489 of 1507 files selected. The initial mixed stderr/JSON capture was refused and retained as selection-initial-invalid.txt; the corrected JSON was validated before --run. No full suite or reduced test list was run.

Literal selector output and exits:

```text
test-select.log: TEST_SELECT_INFO base=5751c086cb89c3bd1cdaa054c7762c0a18439341 changed=3 selected=489/1507 full=no graph_ms=1935 parsed=4588 reparsed=4588
exit=124
test-select-retry.log: TEST_SELECT_INFO base=5751c086cb89c3bd1cdaa054c7762c0a18439341 changed=3 selected=489/1507 full=no graph_ms=2591 parsed=4588 reparsed=4588
exit=124
Final TEST_SELECT pass/fail summary was not emitted: both runs reached their deadline.
```

First run exit 124 after 1800 seconds; retry exit 124 after 1800 seconds in the final server group. The retry completed root, V2, publication and other groups. Raw .command.json files retain exact interpreter paths, arguments, times and exits. A longer cap was requested because A3 specifies 1800 seconds; no longer-cap run was performed without an owner amendment.

The existing I1e Linux /proc cleanup failed after its assertions and left two owned interval-fixture descendants alive. Only those verified descendants were stopped after the final assertion, preserving the failure (selector-env-cleanup.json and selector-retry-env-cleanup.json). Exact-file base/head runs use the same narrowly bounded cleanup. No test was skipped or changed to bypass this failure.

Every observed failing file was run at actual BASE, then at the implementation commit, one file at a time with the same ports/preloader/cwd. Each per-file command has a 900-second deadline, test concurrency 1 and timeout 600000; base/head *.command.json and *.log and *.jsonl retain exact commands and errors. base-head-comparison.json preserves assertion identities, normalizing the repository prefix, random scratch-directory suffix and loopback port. NX83 diagnostic JSON additionally normalizes process IDs, durations and the timing-bearing child TAP log hash; nx83-diagnostic-differences.json and the original comparison retain the raw differences.

| File | BASE exit (pass/fail/skip) | Code exit (pass/fail/skip) | Classification |
| --- | --- | --- | --- |
| tests/i18n/nx131_js_scan.test.mjs | 1 (12/1/0) | 1 (12/1/0) | base/env exact assertion match |
| tests/nx86_mackit_negative_fixture.test.mjs | 1 (2/4/0) | 1 (2/4/0) | base/env exact assertion match |
| tests/pages/build_pages.test.mjs | 1 (32/2/0) | 1 (32/2/0) | base/env exact assertion match |
| tests/pages/glb_parts.test.mjs | 1 (9/1/0) | 1 (9/1/0) | base/env exact assertion match |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 1 (1/3/0) | 1 (1/3/0) | base/env exact assertion match |
| tests/v2/g16a_ingestion.test.mjs | 1 (2/1/0) | 1 (2/1/0) | base/env exact assertion match |
| tests/v2/g17b_cups_tab_dom.test.mjs | 0 (96/0/0) | 1 (92/4/0) | base/env intermittent: initial base/code 0/1; further base exits 1/1/1, code exits 1/1/0; same flag-off CSS assertion |
| tests/v2/i1e_activation.test.mjs | 1 (10/1/0) | 1 (10/1/0) | base/env exact assertion match |
| tests/v2/nx07_migration_scope.test.mjs | 1 (1/2/0) | 1 (1/2/0) | base/env exact assertion match |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 (6/1/0) | 1 (6/1/0) | base/env exact assertion match |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 1 (2/4/0) | 1 (2/4/0) | base/env exact assertion match |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 1 (0/8/0) | 1 (0/8/0) | base/env exact assertion match |

The NX106 catalog scratch-list assertion failed once during the parallel selector with an additional global hp-pages-catalog directory; it passes in standalone base/head runs if shown above. G17b passes on the first base run but fails intermittently on both commits: further base exits 1/1/1, code exits 1/1/0, with the same flag-off CSS snapshot assertion. cups-intermittent-analysis.json and all six additional bounded commands retain these results. The catalog scratch observation is not presented as a reproduced base failure. Matched inherited failures are classified base/env under the Mac rule and do not alone determine NO-GO. The unresolved selector completion gate determines the status here.

## A4 — localization, scope and release boundaries

```sh
deadline 180 node tools/check_i18n_js.mjs --ci --json
deadline 60 git diff --check 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git diff --stat 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git diff --name-only 5751c086cb89c3bd1cdaa054c7762c0a18439341
deadline 60 git ls-files --others --exclude-standard
```

Raw i18n CI exits 1 on both BASE and code: the same 14 inherited newFindings in js/lm/index.js and js/phone/house.js, with growth only js/lm/index.js (3 to 4). None names a WRITE_SET path. The explicit SPECCHK base exception applies. Bridge findings decrease from 66 to 0; all three new/changed code files have 0 unpaired findings. tools/i18n_js_baseline.json is unchanged. code-audit.json records exact equality of the inherited findings/growth and zero bridge findings.

Changed-file scans call scanBrandText with validateAllowlist on the current allowlist: zero unallowed hits. Final scope/report audit is retained in final-audit.json. The complete committed-snapshot git grep audit covers all changed symbols and all 124 distinct literal strings from 63 bilingual leaves: 9520 hits, each retained and classified in references-complete-classified.json, with exact commands and raw text in references-symbols-complete.* and references-strings-complete.*. The earlier 719-hit audit is also retained. All consumers/pins outside WRITE_SET are read-only; no census row, baseline or source pin was refreshed. NX104 food pins refer to shared rules, which are unchanged.

Only these four repository paths are changed; incidentals: none:

- js/jobs4/food/phu_bep.js
- tests/v2/nx274_food_pair_language.test.mjs
- tests/v2/fixtures/nx274/environment.mjs
- docs/NX274_REPORT.md

tra_da.js, presentation.js, hud.js/stages.js, generated food data, both recipe files and shared rules/CSS/scene data retain their original bytes. There is no world/render geometry change. Functional DOM/modules and existing serial CPU browser regression are used; diag/waterbfs/GPU evidence is inapplicable, with no GPU/performance claim. Only installed dependencies and repository inputs were used. No push, deploy, release or child agents; no auth homes or host credentials were accessed.

Post-commit refusal identity comparison (new_refusals.json and exact command sidecar):

```sh
deadline 900 node --input-type=module -e 'import {planBuild as P} from "./tools/build_pages.mjs";import {i1RefusalIdentity as I} from "./tools/v2/internal_build.mjs";const ids=c=>P({repo:".",commit:c,date:new Date(0)}).errors.map(m=>JSON.stringify(I(m)));const L=new Map(),A=[];for(const k of ids(process.argv[1]))L.set(k,(L.get(k)||0)+1);for(const k of ids("HEAD")){const n=L.get(k)||0;if(n)L.set(k,n-1);else A.push(JSON.parse(k));}console.log(JSON.stringify(A));' 5751c086cb89c3bd1cdaa054c7762c0a18439341
```

Result must be [] at final HEAD; retained base public refusal identities remain outside NX274. Whitespace, final changed/untracked path checks, source hashes, report equality and commit trailer are recorded in final-audit.json and self_review.md.

## Requires, Provides and admission

admission.txt / contracts.json: all seven REQUIRES pass on the pinned base using JavaScript RegExp with m. They cover mountFoodControls, mountPhuBep, the tra_da shared import, both perfect fixtures, scanBrandText and validateAllowlist. Both promised exports remain present in final source and their behavior is exercised by the 19 real-mount tests (code-audit.json).

The dispatch-owned log evidence is NOIBO_MERGED G4cF dd0d52b1 19:42 (log:2606). The base contains G4cF dd0d52b1 and has no unmerged G4c refs. Admission log gates remain admission-owned; no marker or dependency log was synthesized. The stale local noibo ref was never used as a diff/base target.

## NX274 (2026-11-12)

Keep bridge-owned copy as finite literal vi/en leaves and select it with the existing per-mount word(). Verify actual secondary controls, keep visible hint truncation separate from full ARIA, and compare canonical replay to detect accidental translation of IDs or changes to events and timing. Preserve inherited host failures and distinguish a reproduced base failure from a transient scratch or DOM observation.

STATUS: NO-GO: selected validation incomplete: both exact 1800-second selector attempts timed out; final TEST_SELECT summary unavailable
