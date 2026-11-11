# NPCM1 offline tooling report

Source SHA (BASE captured before edits): `c1d08989dc68556188ede56d7ba1d6ac28c4b01b`. Branch: `mac/NPCM1`. Host: native `darwin arm64`, Node 24.22.2. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NPCM1`. All base/diff comparisons use the pinned SHA.

## Result and scope

Six ESM modules and one focused test file implement the authorized offline tooling. The final focused suite passes **22/22**, with zero skips, TODOs or cancellations. The identical final regression file fails on the base because the new prompt module is absent. All 80 D4 rows pass; all 25 Window-A rows pass; the 12 reference rows retain exact ages, heights and hex sets.

No installs, downloads of dependencies, production endpoint requests, real key reads, image generation, browser/GPU evidence, push, deployment or child agents. Tests use only synthetic image/asset data, the specified dummy key in disposable output-root fixtures, fake fetch and an ephemeral loopback lock port. The selected regression run has an output-local TMPDIR, browser environment disabled for the GPU=0 lane, and HPW_NO_DEPLOY=1. No shared production ledger was accessed; the 565-credit and uncertain-ledger cases are fixtures.

## TASK 1–6

| Item | Implementation and evidence |
|---|---|
| 1: prompt | Ported curated garment, overlay and footwear wording; exact trial POSE/NEG blocks; tied long hair; A/M/E age cues. Headwear/hand props/face accessories become omitted IDs. Canonical signature metadata is never pasted; altered unsafe signatures fail. Imported BANNED, guardText and BRAND_COLORS; exact prompt/description binding and all hex distances checked. Private canonical snapshots prevent shared JSON-cache mutations. Subtests 2–6, 19 and 21; all-rows.json; batch1-parity.json. |
| 2: PNG/crop | Built-in zlib, CRC on every chunk, RGB/RGBA 8-bit non-interlaced only, all five scanline filters. 8 px median border; CIELAB dE76 >28; column runs merged only at gaps <3% width. Exactly 3 ordered square padded panels, flattened background, edge/height/count hard errors and all four review flags. Subtests 7–9 and both crop manifests. |
| 3: plan | Canonical D4 identity/settings revalidated for serialized plans; 35+5+5=45 credits, or 35+5=40 when paid remesh is omitted. Front-first panel paths and SHA-256 only; exact multi-image settings, triangle/30000/glb remesh and row height for rigging. Body ceiling 60; batch cap, duplicates and non-D4 rejected. Subtests 10 and 22. |
| 4: runner | All five CLI options required, batch root resolves separately from shared ledger directory. Approval checked before any client construction or key access. Shared ledger is read-only; uncertainty exits 5. Per-batch client ledger avoids the shared 565-credit total. POST timeout/503 is persisted as uncertain, exits 4, stops and never re-POSTs; repeat run gives list-and-adopt guidance. Stable tags, task dependencies, square panel hashes checked before client creation; every output archived before the next POST. Subtests 11–16 and 20. |
| 5: provenance | npcm-provenance/1 construction/validation binds prompt SHA-256, concept metadata, ordered panel bbox/flags and sanitized Meshy step receipts. Embedded input images become hash/byte attestations. Missing fields, mismatched prompt hashes, key-like strings, query-bearing URLs and absolute key/auth paths fail. Subtests 17–18. |
| 6: isolation | Pure Node ESM/built-ins; inert imports checked in a fresh child with auth reads/fetch forbidden. All clients injected with fake fetch, dummy key and random lock port. No real endpoint or laptop ledger touched. Subtests 11–16 and 20. |

API: planBatch accepts planBody results, or D4 rows carrying panels (also {row, panels, remesh}). Panel files resolve from the runner working directory. runPlan's gateLog argument contains log text; runCli reads the explicit gate-log path. runPlan returns {exitCode, steps, error?}; CLI sets that process exit code. Batches above the underlying client's 600-credit total must be split into separate roots. Local remesh mode omits the paid Meshy remesh; offline geometry processing belongs to the separate export/feasibility jobs.

## Inputs and source gates (A0/A1)

Archive SHA-256: `f307f54274baf5ed899add39d843a5365d5a0b2cfb99b9fc35a6a22995536553`. Adjacent checksum-file SHA-256: `e7c499e6906ac128c0c7aa07abde8fb931a1d5f37d3f14c2a2b475b1a32457fd`. Python signal deadline 60 s verified the checksum, rejected absolute/traversal paths and every link/special entry before extraction to OUT/NPCM1-in; exit 0, evidence input-verification.json. A0 tools and A1 inputs/requires all exit 0. facts-recheck.json confirms every supplied source hash and excerpt still matches.

| Input | SHA-256 |
|---|---|
| MANIFEST.json | `0176ffe74c72aae8baad4478bd3602ea83b70e1c1ecf52ad08fa4957f5c44ee1` |
| check.mjs | `8e3e7e6bf1f4e675cd8857ba7876dd7d4ee0e927671855c0caab0a6983eebf88` |
| deadline.mjs | `99d600b1b29c23b9e1003af6fe54183e403bd57742c339ca038987c2768e14e7` |
| facts.json | `42d19296a30c4c5a32d520bf63dd879cb03cfb4cf389a964a74f81d381d98b46` |
| job.json | `ca54692ab7bff519fb5b98c3ebbb812a066af8fef7d8c0e9e523a28185e35572` |
| owner-excerpts.md | `fef6a85becdfd1c1a8bf36eb0fabf5e4ccc2b5cce804244cc57e3abee7eec400` |
| plan.md | `98c14e15a82224a82bf3d3db46c9bbde25ff337578c6701453a5a5b9efd47eda` |
| ref/build_prompts.mjs | `fc4451d7529b6254a4b970186e2b4eb762e2c4e03a7bd2612b307c17734d83ca` |
| ref/prompts_batch1.json | `4ca8dcb3e9c34d5d1c241c658f20a85dd086da366ff0a8be23da9e614b0d6bd5` |
| ref/sheets/trial_f.png | `50221571697d93d704f9292f9638851c94b7260474fb69406bd0ad13de4680a3` |
| ref/sheets/trial_m.png | `666a7beed5eee5551d8dbbf9c9316e529bfd7d3ea46c9af2b2aa66824047564c` |
| spec.md | `6d78b7fe272fd5595ef7e9dab25791078a977c9c5f77329bc6783e8a95a64a85` |

## Commands and exits (A0–A4)

Each command below was executed with the packet deadline wrapper and retained stdout/stderr plus exit status in the named .log/.exit files. commands.jsonl retains exact arguments, duration and base-fixture working directories. INPUT and OUT in task commands correspond to the absolute paths above.

| Evidence label | Exit | Exact command |
|---|---:|---|
| a0-tools | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/check.mjs tools` |
| a1-inputs | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/check.mjs inputs` |
| a1-requires | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/check.mjs requires c1d08989dc68556188ede56d7ba1d6ac28c4b01b` |
| base-red | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --test --test-concurrency=1 tests/npcm/tooling.test.mjs` |
| base-red-final-canonical | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --test --test-reporter=tap --test-concurrency=1 tests/npcm/tooling.test.mjs` |
| final-focused-canonical | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --test --test-concurrency=1 tests/npcm/tooling.test.mjs` |
| final-tap-canonical | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --test --test-reporter=tap --test-concurrency=1 tests/npcm/tooling.test.mjs` |
| a3-prompts-canonical | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 300 node tools/npcm/prompt.mjs --rows 1,8,12,22,44,51,9,5,14,37,46,2 --out /Users/macstudio/hp-world-work/jobs-out/NPCM1/batch1_prompts.json` |
| a3-trial-m-final | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 300 node tools/npcm/crop.mjs --sheet /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/ref/sheets/trial_m.png --out /Users/macstudio/hp-world-work/jobs-out/NPCM1/crops/trial_m` |
| a3-trial-f-final | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 300 node tools/npcm/crop.mjs --sheet /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/ref/sheets/trial_f.png --out /Users/macstudio/hp-world-work/jobs-out/NPCM1/crops/trial_f` |
| a4-selection | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --json --no-cache` |
| a4-selected-run-final | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --run --no-cache` |
| base-fixture-clone | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 60 git clone --shared --no-checkout --quiet /Users/macstudio/hp-world-work/macq/wt/NPCM1 /Users/macstudio/hp-world-work/jobs-out/NPCM1/base` |
| base-fixture-checkout | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 180 git -C /Users/macstudio/hp-world-work/jobs-out/NPCM1/base checkout --detach --quiet c1d08989dc68556188ede56d7ba1d6ac28c4b01b` |
| base-env-core | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` |
| base-env-core-native | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` |
| base-env-pages | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 600 node --test --test-reporter=tap tests/pages/build_pages.test.mjs` |
| base-i1e | 1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 180 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1e_activation.test.mjs` |
| a4-selection-final | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --json --no-cache` |
| a4-report-selected | 0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` |

## Regression proof (A2)

Tests were written first, then run in the unchanged native checkout. base-red.log and base-red.tap fail with ERR_MODULE_NOT_FOUND for tools/npcm/prompt.mjs, with no setup/timeout/skip/TODO failure. base-red-final-canonical.log repeats this using the exact final test bytes in an isolated checkout at the pinned base; base-red-final-canonical-identity.json records identical test SHA-256. final-focused-canonical.log is the exact requested Node command; final.tap is the additional TAP capture of the same 22/22 passing tests. A transient focused-review failure exposed the deliberately conservative handBlob threshold crossing the synthetic torso/leg join; the control geometry was corrected to keep every clean run below the stated threshold. Both positive and negative controls now pass without relaxing the threshold or assertions. Final self-review added two regressions proving that shared JSON-cache mutations bypassed signature/height validation (canonical-cache-red.log: 20 pass / 2 fail); private source snapshots fix both (final-focused-canonical.log: 22 pass / 0 fail). The selected regression was rerun after that fix.

## Batch-1 prompt parity (A3)

All rows below have passing checks and equal age, height and hex set to the attached laptop output. Full prompt text and omitted IDs: batch1_prompts.json; independent comparison: batch1-parity.json.

| Row | ID | Age | Height (m) | Hex set |
|---:|---|---:|---:|---|
| 1 | guide | 24 | 1.60 | #1B7A80, #6E4E36, #B8261A, #CDB892, #EDE7DA |
| 8 | tour_minh | 22 | 1.72 | #4A6382, #59633F, #C9962B, #EDE7DA |
| 12 | tour_hong | 34 | 1.62 | #1F1E20, #43302A, #6E4E36, #E3D3B4 |
| 22 | loc_ho | 55 | 1.67 | #1F1E20, #59633F, #A3A29E, #B59F7A |
| 44 | tour_lam | 58 | 1.69 | #2E3033, #43302A, #6E4E36, #B59F7A |
| 51 | sau_bien3 | 54 | 1.72 | #1E2A40, #43302A, #D4E81E, #E3D3B4, #FF7A00 |
| 9 | tour_nu | 47 | 1.56 | #2E3033, #43302A, #8E3B2B, #E3D3B4 |
| 5 | coba | 52 | 1.55 | #1F1E20, #9DB8CF, #B8261A, #EDE7DA |
| 14 | dieu_bt | 44 | 1.60 | #2B3A5C, #E9B949, #EDE7DA |
| 37 | captain | 70 | 1.70 | #1E2A40, #1F1E20, #EDE7DA |
| 46 | hue_nhanghi | 42 | 1.59 | #5E9C8C, #6E4E36, #EDE7DA |
| 2 | thao_hoa | 36 | 1.57 | #1F1E20, #43302A, #59633F, #C77A86, #E3D3B4 |

## Trial crop evidence (A3)

Both commands exit 0 with three panels. No visual acceptance is claimed. Flags are review requests: handBlob uses the specified width rule on any run, so garments/torso can trigger it; headTopWide cannot distinguish hair from headwear.

| Sheet | View | Bbox x,y,w,h | Flags |
|---|---|---|---|
| trial_m.png | front | 118,24,340,932 | headTopWide, handBlob |
| trial_m.png | threequarter | 593,23,311,944 | headTopWide, handBlob |
| trial_m.png | back | 1076,24,335,931 | headTopWide, handBlob |
| trial_f.png | front | 60,18,409,957 | handBlob |
| trial_f.png | threequarter | 585,19,392,950 | handBlob |
| trial_f.png | back | 1103,19,381,943 | headTopWide, handBlob |

PNG files and SHA-256 are recorded in crops/trial_m/panels.json and crops/trial_f/panels.json. Input sheets and generated crops remain outside Git.

## Selected regression (A4)

Selection: full=false, 53 files in the final eight-file scope; never the full suite. The main run below covers 52 files. Adding the required report selected one additional file (tests/v2/nx48_asset_manifest.test.mjs), which passed separately with the exact targeted Node command in a4-report-selected.log. selection-coverage.json proves that the union covers the final selection. Selection blocker: Recovered native I1e /proc fixture stall; verified synthetic children only were terminated (selector-final-fixture-cleanup.json and base-i1e-manual-cleanup.json). No remaining selection blocker..

Literal result:

```text
TEST_SELECT pass=422 fail=19 files=52 ms=514780 skip=13
```

The following failures reproduce on the pinned base on this host. The comparison runs the same failing selected files and records test names/counts; these are base/env, with no NPCM1 failure.

| File | Candidate failures | Base failures | Classification |
|---|---:|---:|---|
| tests/e10_hermetic_census.test.mjs | 1 | 1 | base/env: unchanged census input tests/npc5/nk1b.test.mjs: host path |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | base/env: Linux prctl symbol absent on darwin |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | 5 | base/env: same Linux prctl supervisor requirement |
| tests/pages/build_pages.test.mjs | 2 | 2 | base/env: same existing public source-context refusals; deployment path uses only its fixture stub |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | base/env: same ENOENT scandir /proc; owned detached synthetic children cleaned in candidate and base |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 2 | base/env: Linux /proc/prctl supervisor unavailable on this host |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | base/env: same Linux supervisor startup/cleanup failures (including absent startup event) |

See selector-classification.json and its per-file comparison evidence.

The native I1e process census threw ENOENT for /proc and retained its synthetic detached children. Only verified owned test descendants were terminated in both candidate and base; see selector-final-fixture-cleanup.json and base-i1e-manual-cleanup.json. No assertion, test source or production cleanup code was changed.

The first isolated-base core comparison lacked the already installed native PGLite dependency and therefore had one extra setup failure. base-native-dependencies.json records links to the existing working-checkout dependency directories, with no install/download; base-env-core-native.log is the corrected comparison. The original output is retained.

New/unresolved selected failures: 0. Focused NPCM1 tests: 22 pass / 0 fail / 0 skip / 0 TODO.

## Final source/scope/brand gate (A5)

Exact command: `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NPCM1/NPCM1-in/check.mjs final c1d08989dc68556188ede56d7ba1d6ac28c4b01b`; exit 0, evidence a5-report-complete.log / a5-report-complete.exit.

REQUIRES: 14/14 (including REQUIRES_NOT against the pinned base). Provides: all 8 source regexes and exported behaviors covered by subtest 1 plus the behavioral suite. Scope is the eight-path WRITE_SET only; tools/ai, content, js and KNOWLEDGE remain unchanged. Changed-file brand scan has zero hits when the final checker passes. Whitespace check and staged diff are retained in scope-final.log.

```text
docs/NPCM1_REPORT.md        | 166 +++++++++++++++++++++
 tests/npcm/tooling.test.mjs | 342 ++++++++++++++++++++++++++++++++++++++++++++
 tools/npcm/crop.mjs         |  68 +++++++++
 tools/npcm/plan.mjs         |  65 +++++++++
 tools/npcm/png.mjs          |  67 +++++++++
 tools/npcm/prompt.mjs       | 126 ++++++++++++++++
 tools/npcm/provenance.mjs   |  72 ++++++++++
 tools/npcm/run.mjs          | 127 ++++++++++++++++
 8 files changed, 1033 insertions(+)
```

Report copies: docs/NPCM1_REPORT.md and OUT/NPCM1_REPORT.md are byte-identical. Commit is confined to WRITE_SET on mac/NPCM1, with a Vietnamese message and the required co-author trailer. Commit identity and final checks are retained outside Git; the final per-requirement review is OUT/self_review.md.

## Remaining gaps and limits

No required offline behavior remains unresolved when STATUS is GO. The 19 base/env failures remain in the shared baseline, including the existing census and public-page source-context refusals; matched base evidence is recorded above. No production concepts, bodies, rigs, paid tasks or actual production provenance records were created. Trial flags require owner visual review; a heuristic flag cannot prove bare heads, empty hands, likeness or downstream 3D quality. Linux CI is responsible for rerunning host-dependent selected tests after merge. No render/performance, GPU or production-asset readiness claim is made.

## NPCM1 (2026-11-12)

Lesson for the integrator (KNOWLEDGE.md intentionally read-only): keep canonical signature/accessory metadata out of concept descriptions, and rephrase kit text rather than copying negated headwear/marking words. Use a separate ledger root per approved batch because makeClient applies its cap to the entire root ledger. Preserve an uncertain POST reservation, list recent tasks after at least 60 seconds and manually adopt the matching task; never resend creation. Crop flags request review and should remain conservative, with labelled synthetic controls fixing their exact thresholds.

STATUS: GO
