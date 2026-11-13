# GBDCc — procedural street decal catalogue and live manifest

Base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`; branch: `mac/GBDCc`.
Native macOS arm64; Node 24.22.2. Evidence directory (E):
`/Users/macstudio/hp-world-work/jobs-out/GBDCc`. The resulting commit SHA is recorded in `E/commit.txt`.
Candidate SHA-256 values are in `E/candidate-hashes.json`; catalogue/provenance
change proofs are in `E/catalogue-diff.json`.

The six procedural metadata rows and default live-manifest wiring are implemented.
The original GBDCc run ended NO-GO because its required changes failed read-only
generated-input checks (AO kitGeometry, look source registry, cards catalogue SHA)
and the whole-renderer source pin at `tests/gfx_xb5b8_contract.test.mjs:66`.
The same named test passed on that run's pinned base. These are historical findings;
GBDCcF refreshed the generated contracts and pin, as verified again below.

## Both original gaps

The base catalogue has no XD3D street decal rows. `js/gfx/materials/tokens.js:35`
therefore throws during resolution, and `js/gfx/street/decal_render.js:108`
reports `unknown-material-row`. The catalogue now has all six exact contract
rows (130→136 decals), plus matching procedural provenance. Each UID resolves by
bare id and `XD3D/<id>`.

The base `js/gfx/street/render.js:440` forwards only `options.texManifest`;
`js/gfx/street/index.js:340` spreads an option object that no JS producer sets.
The shared loader already reads the committed manifest at
`js/gfx/materials/shared.js:13`. The new exported helper at
`js/gfx/street/render.js:41`, used at line 445, gives explicit manifest values
(including null) precedence, preserves undefined for an injected library, and
otherwise loads the existing shared inputs with a null fallback. An automated
byte comparison confirms these are the only renderer changes.

The T2M producer fixture passes with a synthetic manifest containing all six
contract paths: missingArt=0, invalid=0, poolSplits=0. With unchanged committed
textures.json, missingArt equals retained and every diagnostic is unpublished-art;
none is unknown-material-row. GBDCpin publication remains required. This job does
not supply art, publication, visual approval, or GPU evidence.

## Catalogue and builder

`content/gfx/proc_decals.json` has schema `hp.gfx.proc-decals/1`, the supplied
owner-decision string, and six exact material/provenance pairs sorted by UID.
`applyProcDecals` validates the requested schema/row/token/provenance fields,
rejects malformed data with INVALID_PROC_DECALS or INVALID_PROC_DECAL_ROW,
replaces rows by UID, and records the source hash in both outputs. It does not
mutate its inputs. The existing order is retained: localeCompare by UID for
catalogue/provenance rows, localeCompare by file for sources, and stable sorted
object keys through the module's exported serial().

`buildMaterials({procDecals})` and `--proc-decals <file>` opt in after repairs.
The committed files were overlaid directly because the real design packages are
absent. Stripping XD3D plus its source entry and reapplying reproduces committed
bytes; a second application is identical. Default fixture output is byte-identical
to a build on the pinned base (`E/default-unchanged.json`). Catalogue and
provenance differ only by six rows and one source entry each. Their SHA-256 values
are respectively `1c1e6b5511159dcab2073ba7e08f653159d965c847dea56c03026898a400c9f3` and
`b18b6f0ed323f42f336874874b1f166c2e2367a0ddb39b973387cc6067a9c165`.

## Residency

RESIDENCY_REGEN fits=10/10

Core typing covers 44,056 buildings; actual kit inventory covers 43,919 kitted
buildings. Selection remains used and residency remains reduced. Budget.js,
texture manifest, asset pin, pool formats, dimensions, limits, and headroom are
unchanged. One square RGBA decal pool gains six rows in each non-T0 configuration;
all other pools and the complete T0 profile remain byte/structure identical.
Regeneration refreshes the catalogue and regenerated typing source hashes.

| Profile/caps | Decal pool key | Rows | Capacity | Allocated bytes (old→new) | Delta B | Limit B | Fits |
|---|---|---:|---:|---:|---:|---:|---|
| T3/desktop | decal:albedoA:512x512 | 47→53 | 60→68 | 178091136→180889088 | 2797952 | 402653184 | true |
| T3/phone | decal:albedoA:512x512 | 47→53 | 60→68 | 142424832→145222784 | 2797952 | 402653184 | true |
| T2/desktop | decal:albedoA:512x512 | 47→53 | 60→68 | 110279296→113077248 | 2797952 | 268435456 | true |
| T2/phone | decal:albedoA:512x512 | 47→53 | 60→68 | 91565312→94363264 | 2797952 | 268435456 | true |
| T2M/desktop | decal:albedoA:256x256 | 47→53 | 60→68 | 44577920→45278720 | 700800 | 100663296 | true |
| T2M/phone | decal:albedoA:256x256 | 47→53 | 60→68 | 35658496→36359296 | 700800 | 100663296 | true |
| T1/desktop | decal:albedoA:128x128 | 47→53 | 60→68 | 16859200→17035712 | 176512 | 50331648 | true |
| T1/phone | decal:albedoA:128x128 | 47→53 | 60→68 | 13181600→13358112 | 176512 | 50331648 | true |
| T0/desktop | none (decal policy) | 0→0 | 0→0 | 5943424→5943424 | 0 | 16777216 | true |
| T0/phone | none (decal policy) | 0→0 | 0→0 | 3328640→3328640 | 0 | 16777216 | true |

The packet's literal +6 allocated-slot expectation differs from the unchanged
allocator: 47→53 resident rows, but 60→68 slots. Existing 25% headroom and round4
produce `4*ceil(53*1.25/4)=68`; 66 is not a valid rounded capacity. The new test
checks six additional rows and the actual rounded capacity, without changing
allocator or budget policy.

The prescribed --jobs 4 command exits 1 on both base and branch, with identical
`kit_use.mjs:58` diagnostics: this version supports only --jobs 1. The supported
full core regeneration exits 0; independent --check
exits 0. No measured maxima were fabricated or reused as
an independent rebuild. See `E/residency-supported.log`, `E/residency-check.log`,
`E/jobs4-comparison.json`, `E/residency-diff.json`, and `E/xb3/`.

## Acceptance A0–A5

| Gate | Result / exit | Evidence |
|---|---|---|
| A0 | 0; all 9 BASE requirements pass; guidance read | requires.json, preflight.json |
| A1 | 0; 33 census matches; source-pin conflict identified | census.txt, live-manifest-gap.txt |
| A2 base red | 1 expected; first error is GBDCc missing catalogue row xd3_d_food_grease | base-red.tap (detached-base TAP replay), base-red-first-run-spec.log (first run before edits) |
| A2 final | 0; 8/8 pass, 0 fail, 0 skip | final.tap |
| A2 plain | 0; 8/8 pass, 0 fail, 0 skip | final-plain.tap |
| A3 overlay / typing | 0 / 0 | overlay.log, typing.log, catalogue-diff.json |
| A3 requested jobs4 | 1 base and branch; identical unsupported configuration | base-jobs4.log, residency.log |
| A3 supported regeneration / check | 0 / 0; 10/10 fits | capacity-table.json, residency-diff.json |
| A4 named regressions | base 154 pass/0 fail/1 skip; branch 153 pass/1 fail/1 skip | regression-base-final.log, regression-final.log, regression-comparison.json |
| A4 brand / i18n / assets | branch 0 / 0 / 0; base 0 / 0 / 0 | corresponding *-base.log and *-final.log |
| A4 selector | original exit 124; server resume 1; full=false; 655/1657 selected |  selection.json, selector-final.log, selected-comparison.json |
| A5 | write set and Provides checked; base worktree removed | scope.json, provides.json, base-remove.exit, self_review.md |

`TEST_SELECT pass=1952 fail=9 files=236 ms=2060420 skip=4`

SELECTOR_AGGREGATE pass=7062 fail=56 files=655 skip=26 full=false original_exit=124 resumed_exit=1

The original 40-minute selector stopped in its server group. Its 419 non-server
files completed; all 236 selected server files were rerun to completion through
the provided selector runTests API. The aggregate adds the four completed Node
group summaries and the resumed server TEST_SELECT line; the interrupted partial
server results are preserved and excluded from the aggregate.

Full suite was never invoked. Existing browser-driven selector cases ran in their
headless configuration; own gates and new tests are Node-only. Selected failing
files are compared on the detached pinned base in `E/nonserver-base-*.log`, `E/server-base-*.log` and
`E/selected-comparison.json`. Mac-only/base failures are recorded as base/env,
not attributed to this deliverable. The initial detached-base sharp resolution
failure was corrected by sharing the worktree's existing dependency directory;
the final named base regression is the dependency-complete 154/0/1 run.

On Mac the existing FIX2FU watchdog and I1e cleanup cases read Linux /proc, fail, and leave their
fixture/worker alive. Only this job's verified descendants were terminated, after
recording current ancestry, process identity and cwd under the worktree/E.
SIGTERM-intercepting workers needed a separately verified SIGKILL. The original
failures and cleanup-induced file exits are retained, with equivalent base replay;
see owned-cleanup/escalation JSON records. No process was selected by name, port,
command line, or base SHA.

## Gaps and incidental changes

The read-only renderer pin expects
`54e9270a23cadd3e5ac475ecb72b28fbe860e55e8b1b3c1f3131d2d1b9109020` after its
existing import normalization; the required helper/call produces
`e253e05495abfee7e5f8689898d9c162dd73f9b2e4506ac5421b76b7adf99b2e`.
The failing test name is exactly
`dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile`.
Updating that assertion is outside this job's allowed edit.

The out-of-scope refreshes include js/gfx/kits/ao_sample_data.js,
content/gfx/look.json and its generated consumers, js/gfx/kits/cards_data.js,
and the renderer assertion.
The catalogue update also leaves cards_data.js pinning the previous materials
SHA. The guard at js/gfx/kits/runtime.js:35 therefore turns the session off; the
ON-session assertion fails at tests/gfx_xb2c_runtime.test.mjs:70. AO validation
fails with Stale AO kitGeometry at tests/gfx_ao1a_bake.test.mjs:190, and the look
registry still expects the old catalogue hash at tests/gfx_xb10b_look.test.mjs:48.
These are observed candidate-only failures, not base/env. Their generated inputs
and additional test assertions are outside WRITE_SET; no validator or pin was
weakened. E/stale-generated-inputs.json records the exact SHA mismatch. The literal +6-slot
expectation also needs interpretation as six rows to agree with unchanged round4.
Published decal art remains deliberately unavailable until the separate pin job.
Other selector failures and their base classifications remain in the comparison
artifacts. Exact file/name matches reproduced on base: 43.
New or not reproduced in the recorded baseline runs:

- tests/gfx_ao1a_bake.test.mjs:190 — AO1a: generated default data imports inertly and validates against current real inputs
- tests/gfx_xb10b_look.test.mjs:48 — XB10b round-one source registry has no copied look values or overrides
- tests/gfx_xb10b_look.test.mjs:54 — XB10b two independent generations preserve every upstream byte and frozen runtime
- tests/gfx_xb10b_look.test.mjs:88 — XB10b numeric fixtures exercise every source section and shared overlay closure
- tests/gfx_xb10b_look.test.mjs:110 — XB10b rejects unsafe pointers, duplicate physical edits, provenance and undeclared outputs before writes
- tests/gfx_xb10b_look.test.mjs:120 — XB10b --check drift is exit one, old mismatch exit two, and neither writes
- tests/gfx_xb10b_look.test.mjs:164 — XB10b nested runtime branch reaches a real material uniform without dropping siblings
- tests/gfx_xb2c_runtime.test.mjs:70 — an ON session remains ON and excludes a phase-1 dead building
- tests/gfx_xb5b8_contract.test.mjs:66 — dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile
- server/test/nx111_ride_cadence.test.js:23 — NX111 delayed movement does not bank travel time across stationary WS heartbeats
- server/test/nx111_social.test.js:55 — NX111 real rental, unpaid eat and seated rides, replay, VN reset and immutable captures
- server/test/nx112_u18_cohort.test.js:242 — NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight
- server/test/nx112_u18_cohort.test.js:292 — NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows

Unresolved findings are also listed in the final self-review.

Incidental: the specifically authorized sourceKind assertion at
`tests/gfx_xb3_catalog.test.mjs:16` now uses
`r.pkg==='XD3D'?'procedural':'ai'`. Every other byte of that test is identical
to base. No additional census/registry incidental edits were required.

## GBDCc (2026-11-13)

Catalogue resolution, published-art admission, and memory residency are separate
gates. Wire the shared live manifest while preserving explicit injection, retain
unpublished-art refusal, regenerate residency after row additions, and distinguish
resident rows from rounded capacity. A whole-source pin can block an otherwise
required narrow change; record that conflict without rewriting a read-only test.
KNOWLEDGE.md remains read-only.

## GBDCcF — refreshed generated source contracts

Native macOS arm64, Node 24.22.2. Evidence directory (E):
`/Users/macstudio/hp-world-work/jobs-out/GBDCcF`.
Every base comparison for this fix uses `b8577a4fd7a1874b0a563c09aeeef56cfe347047`.
The required catalogue UID and runtime guard are present; materials.json is
`1c1e6b5511159dcab2073ba7e08f653159d965c847dea56c03026898a400c9f3`.
These results supersede the stale-generated-input findings above.

The spec's "+6 capacity" expectation means six new residency rows. The existing
25% headroom and round4 formula remain unchanged: 47→53 rows require 60→68 slots.
GBDCpin must repin only `content/gfx/textures.json`; its REQUIRES on
`content/gfx/materials.json` is unchanged. This fix supplies no publication,
owner/visual approval, or real-GPU evidence.

### Regeneration and source closure

The registry input and documentation source digest were computed from actual
bytes by `E/refresh-look-inputs.mjs`; its `--check` exits 0. All generated JS was
written by its original producer. No generator logic changed.

| Producer / command | Generation exit | Verification exit |
|---|---:|---|
| `node tools/gfx/kit_plan.mjs --core` | 0 | Independent fresh output comparison 0; literal `--core --check --out E/plan-literal-check.js` exits 0 but ignores the flag |
| `node tools/gfx/bake_kit_cards.mjs --plan` | 2, existing DESIGN gate | Independent fresh output comparison 0; literal `--plan --check --out E/cards-literal-check.js` exits 2 and ignores the flag |
| `node tools/gfx/xb10_look.mjs` | 0 | Native `--check` 0 |
| `node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js` | 0 | Same command with `--workers 4 --check`: 0 |
| `node tools/gfx/type_buildings.mjs --core --out E/residency-typing` | 0 | Full core typing used by residency generator |
| `node tools/gfx/material_budget.mjs --selection used --residency reduced --types E/residency-typing/types_core.json.gz --jobs 1 --out content/gfx --evidence E/residency-evidence --index-cache E/residency-index` | 0 | Native `--check --types E/residency-typing/types_core.json.gz --jobs 1 --index-cache E/residency-index`: 0 |

The selector exposed one further stale pin in `material_residency.json`, which
consumes `cards_data.js`. A fresh, single-worker full core inventory rebuilt all
43,919 kitted buildings in each of T3/T2/T2M/T1/T0; no prior maxima were substituted.
Generation took 1959.39 seconds. Its native check
uses the newly generated, source-validated cache. The sole residency delta is the
cards source SHA; every other field and all allocation values remain identical,
and 10/10 profile/capability configurations fit. AO was rebaked after this refresh.

The plan remains byte-identical after verifying 44,056/44,056 records. Expanded
cards change only `/sources/materials`. AO changes source identity, three lookup
keys and payload hash while preserving numerical module payload, receiver
geometry, atlas bytes and configuration. The look registry changes only its
materials source digest; all eight upstream look outputs remain byte-identical to
base, and only the registry hash changes in `look_data.js`.

The renderer pin was recomputed using exactly the test's two existing import
normalizations:
`e253e05495abfee7e5f8689898d9c162dd73f9b2e4506ac5421b76b7adf99b2e`.
Only that pin and the requested comment changed in `gfx_xb5b8_contract.test.mjs`;
poles/wires/context pins and pass1/2 byte assertions remain untouched.
Proofs: `artifact-diff.json`, `residency-refresh-diff.json`, `render-pin.json`,
`scope.json`, `candidate-hashes.json` and the corresponding producer logs in E.

### Failing first and final gates

The four required files pass 60/60 on pinned base. Their unrefreshed run exits 1
with 51 pass/9 fail, reproducing kits OFF, stale AO identity, look-source mismatch
and renderer pin mismatch. After the complete refresh, they exit 0 with
60 pass/0 fail/0 skip. The final named catalogue/XB3/GBRh/XB5b6/XB5b8 group plus the
XB3R source gate exits 0 with 116 pass/0 fail/0 skip.

The new regression `E/gbdccf_generated_chain.test.mjs` fails on pinned base at the
missing procedural row; it also caught the unrefreshed cards SHA and later the
transitive residency pin. Its final source SHA is
`2527647522845b42956b0192e0afc497dec519a1a4e4ef98d6890831cf9a7bc4`.
The final test passes plain Node and with the register preload (1/0/0 each).
It checks every local residency source, cards/plan identity, actual AO validation,
look compiler freshness and renderer provenance. It lives in E because the repo
WRITE_SET allows only the renderer pin/comment as test edits. Its first statement
self-loads the register, and all repository modules load dynamically.

| Gate | Fix-round exit / result | Evidence in E |
|---|---|---|
| A0 | 0; guidance, native arm64 and both content preconditions | native-preflight.json, preconditions.json |
| A1 | 0; source closure, narrow pin and unchanged numerical payload verified | artifact-diff.json, residency-refresh-diff.json, render-pin.json |
| A2 | base 0, merged red 1, final 0; new regression base 1 / plain 0 / preload 0 | base-four.log, red-four.log, green-four-final.log, regression-final-*.log |
| A3 | look 0/0, AO 0/0, residency 0/0, typing 0, plan generation 0, cards generation/check 2; independent plan/cards byte checks 0 | *-generate.log, *-check.log, independent-byte-checks.json |
| A4 | named final 0; brand 0; i18n `--ci` 0; assets 0; selector 1 with zero remaining new named failures after source correction | named-final.log, brand-final.log, i18n-ci-final.log, assets-final.log, selector-run.log, selected-comparison.json |
| A5 | 0; eight allowed files, only authorized test bytes, unchanged generators, whitespace and final source review | scope.json, final-review.json |

The raw i18n inventory exits 1 on both trees with byte-identical output; the actual
CI ratchet exits 0 on both. No scanner, assertion policy, capacity or budget was
relaxed. The generated-input checks for AO, look and cards consumption are green.

### Selected regression comparison

The provided selector ran against the pinned base, with a 7,200-second command
bound and `--test-timeout 900000`. It selected 673/1672
files, full=false. Existing browser-driven selections ran headless as configured;
own gates and the new test are Node-only. The full suite was never invoked.

`TEST_SELECT pass=7249 fail=48 files=673 ms=4132519 skip=30`

Exact file/name comparison records 44 named base/env matches and
1 OWN-FIXED result. The latter is exactly
`XB3R residency pins every local source even when CITYX is absent`: it was caught
during the selector run, regenerated with the full core producer, and passes in
the final 116/0/0 run. The final source-chain test also checks this pin. No new
named failure remains after the correction. Raw selector counts are retained;
focused final replays do not rewrite its footer.

Additionally, 2 NX112 assertions rejected the uncommitted content domain
rather than a runtime behavior. Their source guard explicitly requires
`server/src`, `js/shared` and `content` to match tracked bytes. After committing the
verified artifacts, both pass unchanged in `candidate-server-final-replay.log`;
`source-clean-before-replay.json` records the prerequisite. The same final replay
passes both injected gateway-handler checks; its remaining seeded gateway failure
reproduces on base. These source-state corrections are recorded as RESOLVED,
separately from base/env and the residency correction.

| File with reproduced named base/env failures | Count |
|---|---:|
| `server/test/i1a_economy.test.js` | 1 |
| `server/test/i1e_internal.test.js` | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 |
| `tests/a10_lm_night.test.mjs` | 1 |
| `tests/cityx_traffic_data.test.mjs` | 2 |
| `tests/fix2fu_watchdog.test.mjs` | 3 |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 |
| `tests/pages/build_pages.test.mjs` | 2 |
| `tests/pages/glb_parts.test.mjs` | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 1 |
| `tests/v2/i1e_activation.test.mjs` | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 |
| `tests/world1_ridge_dragons.test.mjs` | 1 |

Exact test names and supporting baseline logs are in `selected-comparison.json`.
They include missing Linux `/proc`, `prlimit` and `prctl`, shared GPU-lease timeout,
existing source-context build refusals, retained dispatch/geometry assertions,
the gateway child RSS ceiling and minimizer checks, and the reproduced DOM race. The I1e `/proc` case also emits asynchronous errors
and an additional process-level failure, so raw event totals and named-summary
counts are recorded separately. Base replays preserve that diagnostic rather than
changing runtime or fixtures.

Only this job's verified descendants were signalled for stalled Linux fixtures.
Ancestry, process birth identity, worktree/E cwd and each signal are recorded in
`*-owned-cleanup.json`, `selector-*-cleanup.json`, `selector-*-escalation.json` and
`base-i1e-*-cleanup.json`. The reparented base watchdog fixture uses the ancestry
observed before the bounded runner exited plus matching birth identity and cwd.
No process was selected by name, command line, port or base SHA; no GPU lease was
recovered manually.

### CLI check behavior accepted by GBDCcFFU

The existing cards CLI has no working `--check`. It writes output despite the
flag and returns 2 for the existing density-budget DESIGN gate; pinned base does
the same. The plan CLI also ignores `--check` and writes output while exiting 0.
Both behaviors predate this follow-up. On the clean pinned base
`1fe5db9191cf9b2ee2a5d2f7301227cceb4d3813`, cards generation exits 2 with
`DESIGN: minimum card density exceeds resident budget; no lower resolution published`;
see GBDCcFFU E/base-cards-generate.log and base-cards-generate.exit.
The accepted check is an independent byte comparison of freshly generated
cards/plan output against the committed modules. All four comparisons pass;
these CLI flags are not described as read-only check modes. No generator logic
changed. Implementing real read-only CLI checks remains separate backlog work.

The remaining old materials digest in `docs/gfx/rb1_cpu.json` describes the inputs
to its recorded CPU measurement; it is not a live generated-input pin. That
measurement record was not rewritten as evidence for different inputs.

## GBDCcFFU — report status and residual source digests

Pinned base for this follow-up: `1fe5db9191cf9b2ee2a5d2f7301227cceb4d3813`.
Native macOS arm64, Node 24.22.2. Evidence directory (E):
`/Users/macstudio/hp-world-work/jobs-out/GBDCcFFU`.
The three file-content preconditions pass. The residency result above is retained.
The pinned report already has no intermediate `STATUS:` line; its original
generated-input failures are explicitly historical. Only the final status is live.

### Re-verification

All repository commands below run from the checkout; the Node commands use
`--import ./tests/net/register.mjs`. Scratch files are confined to E.

| Gate | Result | Evidence in GBDCcFFU E |
|---|---|---|
| `gfx_xb2c_runtime`, `gfx_ao1a_bake`, `gfx_xb5b8_contract`, `gfx_xb10b_look`, `gfx_gbdcc_catalog`, `gfx_xb3_catalog` via `node --test --test-concurrency=1` | 70 pass / 0 fail / 0 skip; exit 0 | required-six.tap |
| `node tools/gfx/bake_kit_ao.mjs --sample-three --workers 4 --out js/gfx/kits/ao_sample_data.js --check` | exit 0, current bytes | ao-check.log |
| `node tools/gfx/xb10_look.mjs --check` | exit 0 | look-check.log |
| `node tools/gfx/bake_kit_cards.mjs --plan --out E/base-cards.js` on clean pinned base | exit 2, pre-existing DESIGN gate; output equals committed cards | base-tree-head.txt, base-tree-status.txt, base-cards-generate.log |
| `node tools/gfx/bake_kit_cards.mjs --plan --check --out E/cards-literal-check.js` | exit 2, flag ignored; fresh bytes equal committed cards | cards-literal-check.log, independent-byte-checks.json |
| `node tools/gfx/kit_plan.mjs --core --out E/plan-generate.js` and `--core --check --out E/plan-literal-check.js` | both exit 0; flag ignored; both fresh outputs equal committed plan | plan-*.log, independent-byte-checks.json |

The cards module is 49,403 bytes with SHA-256
`24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa`;
the plan is 1,101,193 bytes with SHA-256
`a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243`.
Both generators and their committed outputs match pinned-base bytes.

### Residual old materials digest

The full old digest is
`2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564`;
the current materials digest remains
`1c1e6b5511159dcab2073ba7e08f653159d965c847dea56c03026898a400c9f3`.
Searches cover readers in `js/`, `tools/` and `tests/`, including fixtures.

| Location with old digest | Classification and reader evidence | Action |
|---|---|---|
| `content/cityx/ring_a/nw/sector.json:314` (one occurrence) | Historical measured inventory provenance at `sources.toolShas["content/gfx/materials.json"]`. `tools/data/ring_a_nw.mjs:422` captures the source closure when building the index, whose status is `measured`. `tests/ring_a_nw.test.mjs:42` reads the index and verifies committed inventories/cell metadata; it never compares `sources.toolShas` to current sources. The producer's `checkedOutput()` at line 465 checks cell/inventory bytes, likewise without current-source admission. No runtime reader was found. The digest itself is not a live pin. | Preserve the recorded build; no regeneration. |
| `docs/RB1a_REPORT.md:409` (one occurrence) | Historical CPU measurement input in the provenance table; no reader in `js/`, `tools/` or `tests/`. | Unchanged. |
| `docs/gfx/rb1_cpu.json` (one occurrence) | Historical CPU measurement `sources["content/gfx/materials.json"]`; `tools/gfx/rb1_cpu.mjs:218` writes it as measured output, with no reader admitting runtime/test inputs from this digest. | Unchanged. |
| `jobs-out/GBG1/on-final-t1/result.json:401,3916,6048` (three occurrences) | Historical probe snapshots at `views[0].state.kits.files`, `start.kits.files` and `after.kits.files`. No source reader of this result path was found. | Unchanged. |
| `jobs-out/GBG2/night-t1-on/result.json:401,3916,6048` (three occurrences) | Historical probe snapshots at the same three capture points. No source reader of this result path was found. | Unchanged. |

The old digest is absent from `js/`, `tools/` and `tests/` themselves. NE and SW
tests explicitly compare every entry of their own `sources.toolShas` with current
source bytes; those are LIVE pins, independent of NW's measured provenance.
SE's inventory test does not compare current tool sources; its recorded source
closure is also refreshed by GBDCcFFUFU below. NW retains its measured record.
Evidence: preconditions-and-records.json, reader-searches.json,
record-readers.log, hash-readers.log and old-hash-locations.log. All five records
retain their original bytes; no measurement has been relabelled for new inputs.

The unchanged NW reader tests pass 7/0/0 in both plain Node and register-preload
modes while retaining the old digest. Evidence: nw-readers-plain.tap,
nw-readers-preload.tap and records-unchanged.json.

### Report-gate regression and selected comparison

The new Node-only regression `E/gbdccffu_status_gate.test.mjs` exercises GBDCpin's
two report REQUIRES and rejects duplicate or nonfinal status lines. It self-loads
the register as its first statement. The exact report blob from the pinned base
fails 0 pass/1 fail/0 skip at the missing GO prerequisite; the final report passes
1/0/0 both plain and with `--import ./tests/net/register.mjs`. Test source SHA-256:
`dabb93424ff8288801536c28ab45dd4d4e9318057d38bab2e55f9d89770b01df`.
Evidence: status-regression.json and status-regression-*.tap.

The required selector command used the pinned base, a 1,800-second outer bound,
`--run --no-cache --test-timeout 300000`, and E/tmp for scratch:
`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1fe5db9191cf9b2ee2a5d2f7301227cceb4d3813 --run --no-cache --test-timeout 300000`.
It selected 31/1682 files for the sole changed report, full=false, and completed
all five groups. Its unmodified footer and raw exit 1 are retained:

`TEST_SELECT pass=539 fail=5 files=31 ms=522522 skip=1`

All five failures match the pinned base by exact file/name and diagnostic;
there are zero new failures. Classification: base/env.

| File | Exact failing test name | Reproduced base diagnostic |
|---|---|---|
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | ENOENT scanning Linux `/proc` |
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU idle watchdog also kills owned descendants with separate process groups | ENOENT scanning Linux `/proc` |
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU watchdog preserves the probe exit and summary on normal completion | ENOENT scanning Linux `/proc` |
| `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | Existing source-context release refusals; identical findings |
| `tests/pages/build_pages.test.mjs` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | Same existing source-context refusals in the injected dry-run fixture |

The watchdog replay uses the exact pinned test/tool blobs, whose complete local
import closure otherwise contains only Node built-ins. The two page assertions
were replayed with HEAD at the pin, every tracked byte equal to base, and a clean
status; the candidate report was then restored. Evidence: base-watchdog-source-proof.json,
base-watchdog-replay.log, base-pages-source-proof.json, base-pages-replay.log,
selection-final.json, selector-run.log and selected-comparison.json.

The selector ran every selected file in its existing mode. Browser-facing CLI
cases used their shipped injected launchers; optional GPU entrypoints were not
selected. Own gates and the new regression are Node-only; GPU=0. The full suite
was never invoked. Stalled watchdog fixtures and their signal-intercepting test
processes required cleanup in both runs. Every manual signal followed a fresh
birth-identity, current ancestry to this job's shell, and worktree/E cwd check;
the checks and signals are preserved in *-owned-tree*.json and *-term.json,
*-kill.json / selector-owned-cleanup.json. No foreign process was selected.

Only `docs/GBDCc_REPORT.md` changes in the commit. Generator logic, numerical
outputs and all five historical records retain pinned-base bytes. The report is
also copied unchanged to E/GBDCc_REPORT.md and E/GBDCcFFU_REPORT.md; the resulting
commit is recorded in E/commit.txt.

Incidental: none.

GBDCcFFUFU follow-up (base `b4597dd7a10ca7b16e7b9091bb93e578a94bf5aa`):
NE/SE/SW source hashes are regenerated with each quadrant driver's unchanged
private `toolShas()` producer. The evidence helper exposes that function through
an in-memory export; no generator file is edited. Reproduce from the checkout
with `E=/Users/macstudio/hp-world-work/jobs-out/GBDCcFFUFU` and
`python3 "$E/run.py" 120 regeneration.log node "$E/regen-live-pins.mjs"`.
Materials, residency and cards hashes change in all three indexes; NE/SW also
refresh `docs/gfx/ring_options.json`. Only those eleven hash lines change.
All other index bytes, including cell descriptors, budgets and determinism,
and all twelve committed inventory files retain pinned-base bytes. NW and the
historical CPU/probe records remain unchanged.

The full generation commands in `docs/ring/R1_NE.md`, `R1_SE.md` and `R1_SW.md`
require the frozen Overture attachment bundles, absent from this job's empty
MAC_ATTACH. This follow-up regenerates the source-hash blocks only; it makes no
new whole-cell rebuild, deep-validation or measurement claim. The new regression
in E checks all three source closures and non-pin byte preservation, including
SE, where the existing test does not check current tool hashes. Evidence and
final test comparison: `E/GBDCcFFUFU_REPORT.md`.

STATUS: GO
