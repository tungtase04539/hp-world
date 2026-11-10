# NX44 — truthful talent snapshot presentation

Package NXJb / PLAN_NEXT4 NX44 / APPROACH_NXJ. Date: 2026-11-10.
CPU scope only; NXJd owns rendered acceptance on Mac. Independent of NXJa and NX30.

## Sources and scope

- Dispatch base: `4aa46c5a9cc91cb94ecb480fb61606c7a7484176` (root snapshot).
- Inspected noibo source: `0ed513bc29fc3bdec6c5f07badfd125d2079e228`, pinned by `/work/attach/NXJb-in/SOURCES.json`.
- All 20 pinned source byte hashes match the base; evidence: `/work/evidence/nxjb/source_pins.json`.
- Primer read first: `/work/attach/primer/PROJECT_PRIMER.md`; task requirements take precedence.
- Changed production: `js/talent/ui/index.js`, `js/talent/ui/strings.js`.
- New tests: `tests/v2/nx44_talent_ui_contract.test.mjs` and isolated invalid-helper fixtures under `tests/v2/fixtures/nx44/`.
- `effects.js`, NX24 model/snapshot/DOM fixtures, shared rules/catalog, server, integration, CSS, assets, manifests, packages and KNOWLEDGE.md remain read-only.

Relevant SHA-256 values at base:

| Source | SHA-256 |
| --- | --- |
| UI index | `7fe8073cfd7c824ab42d9dcbd384c807701913b65ed5c45407081cfa6fc6fb8e` |
| UI strings | `8e2040ff0a4c1062168e9a81d82893ea0f13d5772984934de45000ae8ab76776` |
| UI effects (must remain identical) | `2f87e425ec83757b45437e13387098f9c6a443ebb1ec5a868f0f2515e24b325a` |
| NX24 model | `26f708a97cc90397ae7d402e20b115aa2fe9d7a643dd4f5e96b3a15a66722cc7` |
| NX24 solo snapshot | `21a57945fc1ee6d7b7719c0b2c72b86187d6c3ee12c0b7a093a1bd26a346ec20` |
| Shared v2 effects | `13ff549cbf9839fdd14e88b3a6a1662395789b563c1b3d9c015789b4e90f3e00` |
| Forty-node UI fixture | `053ae6be2c83817f4bee9bce8da687cd216d29d7bf81e00b015e79785a095c10` |

## Quote and consent contract

The consumer derives its display quote only after the existing `validateSnapshot` succeeds. Online v2 effect presentation requires `typeof snapshot.freeRespecAvailable === 'boolean'`; the client game accessor never overrides that signal. Solo retains the existing `soloV2` decision.

| Context / snapshot | Quote | Fee | Presentation / new apply |
| --- | --- | --- | --- |
| Online, availability `true` | free | 0 | One free change; consent has no amount. No paid fee or respec row is required. |
| Online, availability `false`, valid fee | paid | exact snapshot fee | v2 effects; amount in offer and consent. |
| Online, availability absent, valid fee | paid | exact snapshot fee | Legacy effects; amount in offer and consent. |
| Online, availability present but non-boolean | unavailable | none | Explain missing valid entitlement/fee; apply disabled; preview/tree remain useful. |
| Online paid row with missing/invalid fee or null respec | unavailable | none | Apply disabled; no coercion, fixed fallback or guessed amount. |
| Solo, either mode and any availability | local | none | Explicit local preview copy; apply always disabled. |

A valid paid fee is a nonnegative safe integer, including zero. Strings, NaN, infinities, negative/fractional/unsafe values, undefined/null, booleans, arrays, objects and bigint are not accepted as fees. Display uses local `Intl.NumberFormat` for `vi-VN` / `en-US`, followed by NBSP + `đ`. New copy is self-written in both languages. Fixed `warning`, `confirm`, `insufficient_money` keys contain no numbers; fee-bearing copy uses `{fee}` templates interpolated in the UI.

Checkbox consent binds to `revision|quote.kind|quote.fee`. A different key clears both confirmation and the stored consent key. Conflict refresh also explicitly clears consent, including when a server returns the same key. A new apply requires preview, matching consent, online mode, an available quote, no busy command and no pending request; the handler checks the same predicate as its disabled state. Empty preview allocation remains valid input for server validation.

Command construction still uses `commandBody`; no fee/quote/consent fields were added to the wire body. Uncertain retry reuses the original pending object, request id, expected revision and allocation, even if a later read changes the display quote. The fee consented for that original request survives until `insufficient_money` is formatted, then pending state is cleared. Account change invalidates the mount epoch and old state; dispose/reopen prevents late publication. Solo adapters and allocation/role authority are unchanged.

## Effect and legacy contract

The UI statically imports `v2EffectText` from the existing shared module. Its prior off-graph reachability already comes through NX24; there is no computed import, conditional loading or graph-pin edit. Production graph evidence: `offgraph.json` / `offgraph_base.json`; candidate has 630 files / 1928 edges with no unknown edges, missing modules or unverified guards. The sole added effect edge is static; shared v2 is reachable in base. The real i18n scanner and all 55 NX08 catalogue cases pass (`catalogue_cases.json`); the changed index has zero scanner errors.

In v2, a selected node contains name, tier, exactly one effect paragraph returned verbatim by `v2EffectText(node.id, lang)`, gate line and learn/preview action. Non-string helper output renders neutral `effectUnavailable` copy. The UI omits talent-1 catalog description and legacy effect paragraphs in v2. Tests visit all 40 real IDs in VI/EN with both boolean server signals, including retained system/apex rows.

Legacy keeps catalog description, gate and legacy effect paragraphs in their existing order, with `deps.describeEffect` override and `describeEffect` fallback; `effectI18n` and complete `effectCopy` remain compatible. Describing shared effects does not certify that effect consumers or active roles are implemented. NX24 trial visibility and public profile/role rendering remain covered.

## Validation and evidence

Evidence root: `/work/evidence/nxjb/`. Logs are preserved outside the patch.

The first code change was the real-mount regression test. Before production edits, the exact B1 command failed `server free respec is presented as free` because the mounted free snapshot displayed the fixed paid warning/consent. It did not fail on a missing symbol. Initial red TAP: `base_red.tap`; initial green: `first_green.tap`. The complete final test file was also replayed on pristine base: `full_base_red.tap` (8 pass / 170 fail, named free assertion first), then on candidate: `final_green.tap` (178 pass / 0 fail). Both complete runs finish without skips/TODO.

B1 command (same command for red and green):

```sh
timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx44_talent_ui_contract.test.mjs
```

Current focused result: 178 pass, 0 fail, 0 skipped, 0 TODO. Covers all quote rows in VI/EN, free without a paid fee, invalid optional fields without losing the tree, independent server/client signals, both solo modes, preview/empty and nonempty allocation, current/stale consent, duplicates, revision/quote changes, conflict refresh, unchanged request replay, consented-fee money errors, account change, dispose/reopen and retained public exports. Invalid helper injection runs in an isolated Node process, replacing only the helper result while mounting the real production consumer; 14 non-string/language cases. The existing NX24 DOM helpers are used read-only. These are behavior/text checks without layout or rasterization claims.

Input and base checks:

```sh
timeout 120s node /work/attach/NXJb-in/check.mjs inputs
timeout 120s node /work/attach/NXJb-in/check.mjs requires "$BASE"
```

Results: `INPUTS_OK NXJb files=4`; `REQUIRES_OK NXJb file_contracts=16`. Historical G19/NX24/I1d log gates belong to host precheck; the isolated root snapshot does not reconstruct host history. Evidence: `inputs.log`, `requires.log`.

Mandatory rerun: exit 124 at 300 seconds on both candidate and pristine base (`mandatory.tap`, `mandatory_base.tap`). The same command reaches I1e after 13 passing model/I1c tests and times out before that file completes; no mandatory green is claimed. Independently, model + NX24 pass 26/26 (`nx24_model.tap`), and the two I1e off-graph and scene-parity tests pass (`i1e_offgraph.tap`, `i1e_geometry.tap`).

```sh
timeout 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/talent/ui/model.test.mjs tests/v2/nx24_solo_talent_snapshot.test.mjs tests/v2/i1e_proof.test.mjs tests/v2/i1c_qa.test.mjs
```

Selected-test plan: `test_select_plan.json` / `test_select_plan_final.json`, full=false, 235 of 1261 files. The primary run completed in 1776.009 seconds (exit 1). It includes unrelated browser tests, while dispatch explicitly prohibits browser runs. `/work/evidence/nxjb/no_browser.mjs` therefore blocks real Playwright launches with an explicit failure; it does not replace assertions or report success/skips. Test-owned mock browsers remain usable. The same preload was used for pristine-base failure comparisons.

```sh
timeout 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache
NODE_OPTIONS='--import=/work/evidence/nxjb/no_browser.mjs' timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache
```

Literal primary result:

```text
TEST_SELECT pass=2238 fail=33 files=235 ms=1776009 skip=27
```

The 33 failure events comprise 31 unique names: 30 reproduce by exact name on pristine base with the same browser restriction, plus the I1e HEAD-race case cleared by the stable 3/3 rerun. The repeated G3a/G3c entries account for the event/name difference. `failure_comparison.json` maps exact names to base logs. Base logs: `selected_root_base.tap`, `selected_cups_base.tap`, `selected_v2_base.tap`, `nx08_base.tap`, `nx21_base.tap`, `nx34b_base.tap`.

E10 initially also caught a regex ternary in the new test as a host path; spacing the expression preserved the assertion and removed that owned scanner hit. `e10_and_nx44.tap` now shows only base’s `tests/npc5/nk1b.test.mjs` census failure plus 178 passing NX44 cases. No selected assertions were weakened; unrelated base failures were not changed. A supplemental run adding `--test-timeout 300000` was stopped as redundant (exit 143, `test_select_bounded.log`); it is incomplete and not an acceptance result.

The primary run produced an owned verification race in I1e: commits changed HEAD between its two `planBuild` calls, so generated `version.json` differed. This is documented in `i1e_head_race.md`; a fresh complete I1e rerun held HEAD fixed and passed 3/3 in 435.117 seconds (`i1e_stable.tap`, exit 0). No production/test assertion is changed to hide that race. Pristine-base I1e public planner independently passes with a fixed HEAD in 513.753 seconds (`i1e_planner_base.tap`), substantiating why the required 300s command cannot finish in this box. No whole-suite run.

The 16 REQUIRES and 9 Provides checks pass; final contract/scope/brand check returns `FINAL_OK NXJb`. All 18 pinned read-only source hashes remain identical (`readonly_hashes.json`), including byte-identical `effects.js`. No new brand hits; all changed JS passes syntax checking. Final self-review: `/work/evidence/nxjb/self_review.md` records PASS/FAIL per B1–B6. B4 remains incomplete at its exact required deadline; the longer stable rerun is supplemental evidence, not a claimed 300s green. No further production changes followed focused green.

## NXJd handoff

Viewport/visual acceptance: PENDING NXJd (Mac)

After merge, inspect the actual mounted talent app for free, paid (including zero), unavailable, solo in both modes, and legacy snapshots in VI/EN. Cover short landscape, portrait and desktop widths; inspect long effect prose and retained apex/system rows, gate/learn controls, fee NBSP, consent wrapping, scrolling, focus and contrast. Use keyboard navigation, checkbox toggling, refresh after a revision/fee change, uncertain retry, conflict, account switch and phone close/reopen. Verify free copy and consent show no amount, paid copy matches the snapshot, unavailable preserves preview, and solo cannot apply. DOM evidence here does not establish clipping, contrast, viewport fit, GPU performance or downstream effect/role implementation.

## NX44 (2026-11-10)

Append-ready knowledge note: Talent UI now presents G19 availability and safe-integer snapshot fees, with consent scoped to revision/kind/fee and original-request fee on uncertain money failures. V2 node copy comes verbatim from the sole shared effect helper; legacy helper overrides remain supported. NX24 adapters, snapshot version, authority and allocation gates remain unchanged. Evidence and limits are in this report; KNOWLEDGE.md is intentionally read-only for this package.

STATUS: PARTIAL: mandatory 300s rerun exceeds its deadline on base and candidate; stable I1e passes 3/3 in 435s
