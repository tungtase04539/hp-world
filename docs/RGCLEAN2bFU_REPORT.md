# RGCLEAN2bFU — final facade oracle follow-up

Pinned base: `ed56da6c83a24bdb9f14743a0f46629393840da7`. Branch: `mac/RGCLEAN2bFU`. Native Mac lane; GPU=0. Tested implementation commit: `1c8974fc02295fcf222387e8b892c0426a6a135f`.

**NO-GO for the requested all-green gate:** the pre-existing CDE asset ledger mismatch, RGCLEAN3b protection inventory and RGCLEAN3hF paint harness remain red. Task 4 directs cause-only reporting for b/h because neither failure is a facade/residency pin.

The facade census follow-up is complete: every affected acceptance fixture removes the four historical facade occurrences, including both `1207:26` occurrences. The iconic Vietnamese school name is registered through the existing landmark-name authority. The new regression passes all six cases in OFF plain, OFF explicit-preload, and rehearsal ON plain runs; its exact final bytes fail on the pinned base in both states.

## Implementation and scope

- dFU now exposes a frozen, nonempty 29-row `scope.expected` fixture. It proves acceptance before changing, moving, or adding an excess duplicate for every row (87 per-row negative cases). FUFU accepts later sibling shrinkage down to empty, requires zero facade rows, and rejects each facade restoration and the full former four-row multiset on both current and frozen inputs.
- The b/c/d/e/g/i/j/l/n acceptance fixtures exclude facade findings. All twelve audited historical ledger declarations retain their original bytes, reasons, coordinates, expressions and multiplicities (47,237 bytes checked directly). The c/CIFIX98 exact residual is empty; restoration checks now cover all 37 historical occurrences. CIFIX99 retains a nonempty frozen mutation fixture after its real census becomes empty.
- RGCLEAN3b additionally lacked the already-reviewed sibling closures recorded in RGCLEAN3c/CIFIX98. Its original 33-row nonowned mutation fixture remains intact. A per-file/count ledger subtracts exactly 29 approved nonfacade occurrences plus four facade occurrences for the current exact census; every restoration is rejected. The 29 counts are cellsink=6, chosat=1, interior kit=1, nhahat=5, route_sheet=1, life2=1, buudien=2, bvviettiep=1, general_compound=1, rap78=3, school_kit=2, ubnd=1, tour-postcard=2, street_events=2. This is an explicit sibling closure, not a new blanket tolerance.
- Task 3 uses the owner-level fix: add only `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN` to `LANDMARK_SIGNS` in `tools/pano_loop/sign_generic.mjs`. CLAUDE.md requires preserving iconic landmark names. Commercial-name and name-plus-SHOP negative controls remain rejected; no extra diagnostic is added to a frozen multiset.
- The existing `content/lm/thcsnq_signs.json` is already registered through UiText by `js/lm/thcsnq_materials.js`, but was missing from the Pages include list. Add that exact path. The b/d manifest guards remove only this exact, unique include block before comparing every original byte. Positive and negative controls reject a missing, duplicate or changed include, an unrelated manifest byte change, and original baseline drift.
- RGCLEAN3j's two stale school source pins now match the reviewed RGCLEAN3hF/THCSNQ2 bytes, consistent with CIFIX103 `f6aa429e2`. The old literal values were asserted before refresh and the replacements computed with Node crypto SHA-256. Its school checker expectation changes from the two cleared historical rows to `[]`.
- The Pages release-text oracle now honors the existing, exact, bounded `authenticationAllowed` tokens as well as `provenanceAcknowledged`. Owner approval is recorded in `tools/pages_manifest.json:_authenticationAllowedDoc` (2026-10-26); the unchanged planner already enforces those bounds. This fixes the stale `js/net/session.js` assertion without changing release policy.

Facade/residency, UiText authority, checker sources and NQ/SCHOOLS/v2 flag files remain byte-identical to the pinned base; see [source-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/source-audit.json). The final [protected-byte-recheck.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/protected-byte-recheck.json) also confirms every tested source snapshot hash and all twelve raw ledger declarations. Historical isolated-base controls such as RGCLEAN3m retain their original facade evidence. No rehearsal flags are exported. No runtime lettering, artwork, asset ledger, deployment or GPU change is included.

## Test oracles updated

The task makes this follow-up the final owner of these Pages oracles. RGCLEAN2b's merged decision is documented in `docs/RGCLEAN2b_REPORT.md` (four facade occurrences cleared); sibling closures are documented in `docs/CIFIX98_REPORT.md`, `docs/RGCLEAN3c_REPORT.md` and the individual slice reports. All locations below refer to the final source. The full before/after patch is [ORACLE_CHANGES.patch](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/ORACLE_CHANGES.patch), with hunk coordinates in [oracle-line-index.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/oracle-line-index.json).

| File:line | Before | After and cited decision |
| --- | --- | --- |
| `tests/pages/rgclean3dfu_oracles.test.mjs:31`, `:45`, `:66` | Mutation base was current output; duplicate count=2; FUFU retained facade occurrences. | Frozen accepted 29-row fixture; duplicate count=0; per-row changed/moved/excess-duplicate controls retained; every restored facade row rejected. Tasks 1–2 / RGCLEAN2b. |
| `tests/pages/rgclean3dfu_oracles.test.mjs:94` | No exact school-include guard controls. | Add positive acceptance and missing/duplicate/changed/unrelated-byte refusal controls. Task 3 registration and task 5 build coverage. |
| `tests/pages/rgclean3b_slice.test.mjs:103`, `:136`, `:146` | Current census required the old 33 nonowned rows, including four facade rows / two duplicate occurrences. | Exact current residual excludes four facade rows and the explicit 29 reviewed sibling removals; original mutation fixture unchanged; every restoration fails. RGCLEAN2b + CIFIX98 / merged sibling slice decisions. |
| `tests/pages/rgclean3b_slice.test.mjs:332` | Entire original manifest hash required. | Permit only one exact new school include, then compare every original byte; all other pins unchanged. Tasks 3/5. |
| `tests/pages/rgclean3c_slice.test.mjs:243`, `:255`, `:259` | Residual required four facade rows / two duplicates; mutations depended on that residual. | Residual requires zero facade rows / duplicates; every original row, changed reason, moved coordinate, duplicate and new row remains rejected. Task 2 / RGCLEAN2b. |
| `tests/pages/rgclean3d_slice.test.mjs:75`, `:199`, `:218` | Acceptance retained facade rows / two duplicates; original manifest hash required. | Remove only facade rows from acceptance; require zero duplicates; allow only exact school include before original-byte comparison. Tasks 1–3/5. Binary protected fixtures retain Buffer hashing. |
| `tests/pages/rgclean3e_slice.test.mjs:361`, `:392` | Historical error/occurrence acceptance pools included facade rows. | Remove facade rows only from derived pools; keep every other reason/occurrence. Task 2 / RGCLEAN2b. |
| `tests/pages/rgclean3g_slice.test.mjs:117`, `:124` | Historical acceptance pool included facade rows. | Remove facade rows only; retain existing sibling-shrinkage and occurrence bounds. Task 2 / RGCLEAN2b. |
| `tests/pages/rgclean3i_slice.test.mjs:97`, `:111` | Historical acceptance pool included four facade rows. | Exclude facade rows; keep every other frozen occurrence. Task 2 / RGCLEAN2b. |
| `tests/pages/rgclean3j_slice.test.mjs:82`, `:117`, `:260` | Old school source pins; two school checker rows; facade acceptance pool. | Refresh two reviewed school pins; school checker `[]`; exclude facade from acceptance. RGCLEAN3hF / THCSNQ2 / CIFIX103 and task 2. |
| `tests/pages/rgclean3l_slice.test.mjs:120`, `:141` | Both project pools included four facade rows. | Exclude facade rows only; retain all other occurrence bounds. Task 2 / RGCLEAN2b. |
| `tests/pages/rgclean3n_slice.test.mjs:212`, `:245` | Facade count<=4 / duplicate count<=2. | Both counts=0; other frozen rows/reasons unchanged. Task 2 / RGCLEAN2b. |
| `tests/pages/cifix98_rgclean3c_oracle.test.mjs:48`, `:55`, `:63` | Four-row facade residual; 33 cleanup restoration controls. | Empty exact residual; all 37 restorations refused; changed/moved/duplicate controls stay nonvacuous. Task 2 / RGCLEAN2b and CIFIX98. |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs:45`, `:48`, `:67` | Real census required surviving facade diagnostics; mutation loop used actual output. | Real census empty; exclude facade from frozen acceptance, prove frozen fixture acceptance, then retain per-row mutations and facade-restoration refusals. Task 2 / RGCLEAN2b and CIFIX99. |
| `tests/pages/build_pages.test.mjs:206` | Final text scan masked provenance tokens only. | Mask both existing bounded token maps; unchanged planner enforces exact file scope and hit limits. Existing owner approval, manifest `_authenticationAllowedDoc`; task 5. |
| `tests/pages/rgclean2bfu_oracles.test.mjs:1` | No follow-up regression. | New self-registering regression exercises the real census callback, facade restoration, frozen mutations, exact landmark registration, exact Pages include, and both query states. Tasks 1–3/5. |

Source pins refreshed (old literal -> SHA-256 of actual unchanged source):

| Source | Old | New |
| --- | --- | --- |
| `js/lm/school_kit.js` | `929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d` | `794826a93d3c594accd74447854a6d26f0597a2a1ce2c579d0efe02478ae3ace` |
| `js/lm/thcsnq.js` | `e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a` | `2386e42d55cc6d31cdf29f9e8483e6969df263927001dc9338245349f9442d08` |

[pin-refresh.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/pin-refresh.json) records the owning changes. No facade/residency pin required refreshing in either task-4 test.

## Validation

Required selector invocation (5400-second timeout, including the Mac-wide slot wait):

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ed56da6c83a24bdb9f14743a0f46629393840da7 --run --concurrency 2 --test-timeout 360000
```

```text
TEST_SELECT_INFO base=ed56da6c83a24bdb9f14743a0f46629393840da7 changed=18 selected=153/1878 full=no graph_ms=1689 parsed=5360 reparsed=5360
TEST_SELECT pass=1881 fail=33 files=152 ms=1631365 skip=19
```

All 20 required files were selected and received the rehearsal query. The facade/new-regression controls are green in both states. Combining the unchanged OFF matrix cases with the corrected affected rerun gives 193 pass / three existing failures across 196 cases. Rehearsal has the same three required-file failures. [required-coverage.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/required-coverage.json) records file coverage, all 20 query markers, and six passing new-regression cases in each final mode. [selector-on.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/selector-on.log) contains the full selected run.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's existing `/proc` safety exclusion, classified base/env. The outer slot wait was `TEST_SELECT_WAIT 2 slot=3/6 crit`; additional short WAIT/OVERFLOW lines came from selected selector-fixture tests. Slot waiting is not a failure reason. `SELECTOR_FULL_SKIPPED` is not applicable: selection was `full=no`.

Existing selected browser checks ran headlessly, including the passing E9 real-font atlas and NXJC rendered VI/EN layouts. The new gates are Node-only. No GPU/performance claim is made.

Three bounded top-level validation batches were used: the pre-edit baseline run, the OFF matrix, and the final driver (affected OFF rerun, required selector, scoped selected-failure base comparisons, and the exact final regression replay on the base). No full suite was run. The new test self-loads `../net/register.mjs` as its first statement and dynamically imports repo modules afterwards; final plain and explicit-preload runs pass all six cases.

The initial pre-edit baseline ran 194 tests: 173 passed, 21 failed. The five initial follow-up cases produced three expected failures: old facade fixture acceptance, missing facade-restoration refusal, and the unregistered iconic name. The final regression adds the exact-include case. Evidence: [base-tests.tap](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/base-tests.tap).

The exact final regression file was then copied unchanged into the detached pinned-base checkout after all selected-failure comparisons completed. All tracked base files remained unchanged. SHA-256=`ef2bd48411fb3eeb08b14d21716055ef23994fefbeab057b5a36ab5fd2cc6c5c`. Both plain base runs produce 2 pass / 4 expected fail: old facade acceptance, facade restoration being admitted, missing iconic-name registration, and missing exact JSON include. These are assertion failures in the requested behavior, with no import/register failure. Evidence: [final-regression-base.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/final-regression-base.json), [base OFF](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/retry-off-12.log), [base ON](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/retry-on-13.log).

| Final regression execution | Pass | Fail |
| --- | ---: | ---: |
| Current OFF, explicit register preload | 6 | 0 |
| Current OFF, plain | 6 | 0 |
| Current rehearsal ON, plain | 6 | 0 |
| Pinned base OFF, exact final file, plain | 2 | 4 expected |
| Pinned base rehearsal ON, exact final file, plain | 2 | 4 expected |

The complete OFF matrix ran 196 tests: 190 passed, six failed. Three failures came from an interim binary-fixture UTF-8 conversion in the d guard; that implementation mistake was corrected before the final snapshot. The old authentication-text assertion was also corrected. The final affected OFF rerun ran 57 tests: 56 passed, one failed at the independent CDE ledger mismatch. All d/dFU/new-regression tests are green. Evidence: [matrix.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/matrix.json), [final-off-affected.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/final-off-affected.log), [final-runs.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/final-runs.json).

OFF uses unchanged false exports. Rehearsal uses only an evidence-local query preloader: `?nq2011=1&schools2011=1&v2=1&nq2011sync=0`; it imports no repo code and does not edit flags. Runtime flag assertions verify the query state. [validation-snapshot.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/validation-snapshot.json) identifies every tested source hash; final report-only additions do not change those code/test bytes.

## Task-4 causes and remaining blockers

1. `tests/pages/rgclean3b_slice.test.mjs:329` protection test: current `*baseline*` inventory includes `tests/lm/cifix93_baseline.mjs`, but its older dispatch commit `c189e81ceb28a6e4f6498526b72524ed6d7530d2` has no such path. The same failure occurs before this change. Its protected inventory/SENS1 pins do not hash facade_atlas.js or material_residency.json. Report cause only, as task 4 directs; do not fabricate a pin or delete the protection assertion. Classification: base/code.
2. `tests/pages/rgclean3h_slice.test.mjs:267` T1/T3 x VI/EN paint parity: the harness extracts the current THCSNQ2 build into a VM that supplies the legacy buildSchool binding, but not module binding `G1`; it throws `ReferenceError: G1 is not defined`. Same failure on pinned base. It has no facade/residency pin. Test and production code remain unchanged; cause-only per task 4. Classification: base/code.
3. `tests/pages/build_pages.test.mjs:263` now reaches its unchanged asset provenance assertion and finds `assets/art/cde/D_portrait_man_ga.webp` =10,650 bytes versus the 42,648-byte CDE record (`docs/art/CDE_runtime.json:136`). Both image and ledger exactly match pinned base. Actual SHA-256=`588b1b86d92d5487e9589cd31a346a3df14f713d42bc194de10720fcb9e2874e`; ledger expects `a908ad792bcfc21c80e9bbfd617c1979d5a7a70ffe905e2e37d930780e2fd913`. A13 documents the 42,648->10,650 recompression at `docs/A13_REPORT.md:37` and the unresolved Pages ledger contract at `:139`. The baseline Pages test fails earlier on the school JSON reference; the direct byte audit proves this independent mismatch already exists. No asset/ledger edits or relaxed hash assertion were introduced. Classification: base/code; evidence [asset-base-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/asset-base-audit.json).

All additional selected-failure comparisons completed on a detached checkout of the exact pinned base inside E. No local noibo ref was used. All 33 selected failures are accounted for: 13 host/Linux environment failures and 20 existing code/oracle failures. The Pages asset mismatch is latent on base behind its earlier planning refusal, proven separately by identical image and ledger bytes.

| Selected file | Current failure and classification | Pinned-base evidence |
| --- | --- | --- |
| `tests/lm/m2l5_ben_nghieng.test.mjs:197` | Existing registry hash `ec15ffa...` versus old `6c06fc...`; base/code. | Identical hash mismatch; 5 pass / 1 fail. |
| `tests/lm/nx142_wave3_register.test.mjs:236` | 15 activation fixtures omit already-present `hoanbien`; base/code. | Same 15 failures; 9 pass / 15 fail. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four Linux `prctl` supervisor failures; base/env. | Same four failures; 2 pass / 4 fail. |
| `tests/rel1_worker_imports.test.mjs` | Existing `thcsnq_materials.js:27` top-level await cannot be bundled as IIFE; base/code. | Identical IIFE error; 4 pass / 1 fail. |
| `tests/tools/tsport_test_select.test.mjs:154`, `:171` | Fixture expects `job=-`, but the host supplies `job=RGCLEAN2bFU`; its log parser then returns null. Base/env. | Same two failures; 14 pass / 2 fail. |
| `tests/v2/i1e_activation.test.mjs` | Linux `/proc` census throws ENOENT and leaves owned fixture handles alive; base/env. | Identical ENOENT; 10 pass / 1 fail. |
| `tests/v2/nx07_migration_scope.test.mjs` | Two supervisor cases explicitly require Linux `/proc` and `prctl`; base/env. | Same two Linux rejections; base has one additional mutation-case failure (0 pass / 3 fail total). |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Four cases fail because the Linux supervisor cannot start on Darwin (including its startup wait). Base/env. | Same four failures; 2 pass / 4 fail. |

The fresh base Pages rerun has 32 pass / 2 fail: its earlier planning refusal and one base-only authentication-stub case; the latter passes on the final branch. Raw per-file base logs and commands are recorded beside [final-runs.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/final-runs.json). Darwin/host-environment failures are excluded from the NO-GO reason.

Both current and pinned-base I1e runs left two idle descendants alive after the `/proc` exception and timeout. Cleanup targeted four individual numeric PIDs whose live ancestry reached this session's validation entry and whose cwd was this worktree or E/base; the leaf was stopped first for each pair. Start identity, ancestry, cwd and individual signals are recorded in [owned-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2bFU/owned-fixture-cleanup.json). No foreign process was signalled.

## Incidental

None. No census/registry/count-only fixture edit outside the listed oracle changes was needed.

## Handoff

The requested all-green build_pages/rgclean3 gate is not achieved: the independent CDE asset ledger mismatch and the two task-4 cause-only failures remain. This follow-up therefore continues to block RGBUILD2. Facade closure, iconic-name registration, immutable-ledger audit and new mutation controls are complete; no test is skipped or relaxed to manufacture green.

Identical reports are written to `docs/RGCLEAN2bFU_REPORT.md`, the requested worktree-relative `jobs-out/RGCLEAN2bFU/RGCLEAN2bFU_REPORT.md`, and E/RGCLEAN2bFU_REPORT.md. The report-only commit ID is recorded in E/REPORT_COMMIT to avoid a self-referential hash. The tested implementation commit remains its parent, and all code/test bytes match the validation snapshot.

No push, deployment, release, install or network fetch was performed. No child agents were used. The bounded validation driver exited cleanly after review.

STATUS: NO-GO: required Pages/rgclean3 gate still has pre-existing CDE ledger, RGCLEAN3b protection and RGCLEAN3hF harness failures
