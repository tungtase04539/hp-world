# GBDCc — procedural street decal catalogue and live manifest

Base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`; branch: `mac/GBDCc`.
Native macOS arm64; Node 24.22.2. Evidence directory (E):
`/Users/macstudio/hp-world-work/jobs-out/GBDCc`. The resulting commit SHA is recorded in `E/commit.txt`.
Candidate SHA-256 values are in `E/candidate-hashes.json`; catalogue/provenance
change proofs are in `E/catalogue-diff.json`.

The six procedural metadata rows and default live-manifest wiring are implemented.
The task cannot receive GO: its required changes fail read-only generated-input
checks (AO kitGeometry, look source registry, cards catalogue SHA) and the
whole-renderer source pin at `tests/gfx_xb5b8_contract.test.mjs:66`.
The exact same named test passes on the pinned base. The pin remains unchanged.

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

STATUS: NO-GO: new read-only failures at tests/gfx_ao1a_bake.test.mjs:190, tests/gfx_xb10b_look.test.mjs:48, tests/gfx_xb2c_runtime.test.mjs:70, tests/gfx_xb5b8_contract.test.mjs:66
