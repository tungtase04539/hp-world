# NPCM4 registry and renderer

NPCM4 supplies the dormant body registry, renderer, flag, deterministic phase-1 inventory, pin/check CLI and headless smoke. All 12 named rows and both extras ship pending-export. No game module imports the new registry, renderer or flag.

- Pinned base / initial HEAD: `161bf26824338790321c0e50015a001f9dea07d4`.
- Implementation commit: `6ae6343fb37cb5335786f43badb1ddec456cd901` on `mac/NPCM4`. The final report commit is recorded in `delivery.json` outside Git.
- Host: native darwin arm64, Node 24.22.2; no installs, external services, art generation, GPU/browser session, push, deployment or release.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NPCM4`. `self_review.md` maps every task and acceptance item. All runtime measurements below are headless CPU checks and declared texture accounting.

## Inputs and admission

Archive SHA-256: `33dfc207308e7e1c18260b451df59b47465ea27e4e3be9bb1c3b18a8c0688992` (matches the supplied sidecar). Extraction rejected absolute paths, parent traversal, symlinks, hardlinks and non-file/directory members under a 110-second alarm. All 23 manifest entries pass verification. `packet-verification.json`, `input-hashes.json` and `NPCM4-in/MANIFEST.json` retain the complete hashes. All 14 unique fact-source hashes match the pinned base (`facts-recheck.json`).

| Input | Bytes | SHA-256 |
|---|---:|---|
| choices.json | 254 | 02ef4dfb58e81d536b07abd87574da3c8d3f66c76be6062f37e05797c6c1c37a |
| packs/f_me.glb | 872504 | 1f662cad244f4a7139562a52fb93720d12269a0f32854e8fffc33a3a85d09ef0 |
| packs/f_me.json | 20770 | a01221298b7186c65d226d0a932c9edc764ae99b2d9e5bd15f8ac75a13ec6d78 |
| packs/f_y.glb | 857136 | 6200320846c436e00f1df0971d5ad3580b5479972b6b8acefb395c0d9aa7248c |
| packs/f_y.json | 21069 | 8f6c97e1b077d0bd87580ed2149e5958456a525cc49ede5b83f4414060b068e4 |
| packs/m_e.glb | 866396 | 6e9314f609a630429d71e0097a99c6ea8c0822e9d52b6d089dc578467a860759 |
| packs/m_e.json | 20707 | 04531cd0aa7db2ca3ff3a44ba26065f10c04a0d70bfb2d93371e125059717a4a |
| packs/m_y.glb | 874104 | af02df4f4f247b0445f372066bf9bff066aa2df1bd8672f5804a5498b2dea5bb |
| packs/m_y.json | 20858 | 6fd4f049e080407f43386ac80045eba41808d5a15a088f05054784ae0ffd9440 |
| rigged_sha256.json | 3589 | 429f78b3c081e4396c0d505bf64292dd54292855c75065c6faca4d656711855a |

The supplied depsd admission owns the NPCM2/NPCM3 merge-log requirements. No merge marker was generated or changed by this job. Source admission independently passes all 16 REQUIRES/REQUIRES_NOT checks against the pinned SHA. CLAUDE.md and relevant KNOWLEDGE.md NPC5 notes were read; KNOWLEDGE.md stays read-only, with the lesson below.

## Task and acceptance results

| Item | Result | Command / evidence |
|---|---|---|
| TASK 1: pure opt-in flag | PASS | New regression flag table and inert-import child; final.tap |
| TASK 2: build/check/pin inventory | PASS | Deterministic row join, 12 named + 2 extras, all file byte/hash controls, source override and CLI tests; bodies-check.log |
| TASK 3: injectable sockets | PASS | Default/explicit NPC5_SOCKETS matrices equal exactly; joint-local manifest positions exact; existing NPC5 suite |
| TASK 4: verified registry | PASS | Canonical/D4 lookup, tier variants, shared/cancelled leases, pending reservations, budgets, private clip copies and once-per-body compensation; final.tap |
| TASK 5: persistent actor renderer | PASS | 0/1/2/4 heroes, dialogue priority, T0/T1 L1, actual mixer/action time continuity ≤1e-6 s, compatibility refusal, tile/hero materials, extension lifecycle and release |
| TASK 6: real headless smoke | PASS | All four tiers, actual trial_f geometry and P4 pack, Walk/Idle/Talk at 30 Hz, finite bones and zero tracked object leaks; smoke_t0.json … smoke_t3.json |
| A0: base capture and archive safety | PASS | base.txt; packet-verification.json |
| A1: tools / inputs / requires | PASS | a0-tools.log, a1-inputs.log, a1-requires.log; exits 0/0/0 |
| A2: failing-first and focused suites | PASS | Original unchanged-code base-red.tap; final identical-file replay base-red-final.tap fails on missing feature/joint-local behavior; final.tap 26/0, nk1l-final.tap 33/0 |
| A3: body/packs and inventory check | PASS | Four deadline-600 smoke commands exit 0; deadline-120 bodies check exit 0; smoke-exits.log |
| A4: selected tests only | PASS with base/env; split completion | selector.json: full=false, 346/1451 selected; both exact whole-selection attempts exit 124; 258 completed files plus the remaining 88 complete under the same runner; detailed comparison below |
| A5: Provides / scope / caps / brands | PASS | deadline-120 check.mjs final pinned-base; a5-final.log |

Command forms executed from the worktree (`INPUT=/Users/macstudio/hp-world-work/jobs-out/NPCM4/NPCM4-in`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NPCM4`):

`node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" tools`

`node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs`

`node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires 161bf26824338790321c0e50015a001f9dea07d4`

`node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 tests/npcm/registry.test.mjs`

`node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 tests/npc5/nk1l.test.mjs`

`node "$INPUT/deadline.mjs" 600 node tools/npcm/registry_smoke.mjs --body "$OUT/body" --packs "$INPUT/packs" --tier N --json` for N=0,1,2,3.

`node "$INPUT/deadline.mjs" 120 node tools/npcm/bodies.mjs check content/v2/npcm/bodies.json`

`node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --json --no-cache`

`node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --run --no-cache`

`node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final 161bf26824338790321c0e50015a001f9dea07d4`

The build command uses `tools/npcm/bodies.mjs build --choices tests/npcm/fixtures/registry/choices.json --rigged-sha tests/npcm/fixtures/registry/rigged_sha256.json --out content/v2/npcm/bodies.json`. The pin CLI accepts `pin --bodies <file> --id <id> --body <dir> --base <prefix> --out <file> [--source-sha <sha>]`; every export file is verified before writing, and a source mismatch requires an exact recorded sourceOverride.

## Phase-1 bodies

Hash prefixes below are abbreviations; complete rig SHA-256 values are in bodies.json and match the packet. Named rows follow numeric D4 row order; extras have no canonical identity. Every files/crown/sockets/restWorld/tint field remains null until pinning.

| Row | D4 id | Canonical id | Sex/band | Height m | Class | Concept | Rig SHA prefix | Status |
|---:|---|---|---|---:|---|---|---|---|
| 1 | guide | npc.n01_linh | F/Y | 1.60 | f_y | 1 | be66f40900e7 | pending-export |
| 2 | thao_hoa | npc.n02_chi_thao | F/A | 1.57 | f_y | 2 (regenerated) | 08419ef042fa | pending-export |
| 5 | coba | npc.n05_co_ba | F/M | 1.55 | f_me | 1 | c613e7269d5c | pending-export |
| 8 | tour_minh | npc.n08_minh | M/Y | 1.72 | m_y | 1 | 1e55a72ed186 | pending-export |
| 9 | tour_nu | npc.n09_co_nu | F/A | 1.56 | f_y | 1 | 801cea1e6c48 | pending-export |
| 12 | tour_hong | npc.n12_chi_hong | F/A | 1.62 | f_y | 1 | 20a614e1cec5 | pending-export |
| 14 | dieu_bt | npc.n14_co_dieu | F/A | 1.60 | f_y | 2 | 71a555b09356 | pending-export |
| 22 | loc_ho | npc.n22_chu_loc | M/M | 1.67 | m_e | 2 | a26b126a7303 | pending-export |
| 37 | captain | npc.n37_ong_khai | M/E | 1.70 | m_e | 2 | d6be63fb06ef | pending-export |
| 44 | tour_lam | npc.n44_chu_lam | M/M | 1.69 | m_e | 3 | 9ba9b341a6a7 | pending-export |
| 46 | hue_nhanghi | npc.n46_chi_hue | F/A | 1.59 | f_y | 1 | ebb9a31190d2 | pending-export |
| 51 | sau_bien3 | npc.n51_chu_thang | M/M | 1.72 | m_e | 1 | 818a9a0336fa | pending-export |
| extra | x_trial_m | null | M/Y | 1.72 | m_y | — | 83b2953e400d | pending-export |
| extra | x_trial_f | null | F/Y | 1.60 | f_y | — | e9b49ce2fe7d | pending-export |

## Real trial smoke

All tiers retain nine canonical compensated names, compensate once per body, and remain finite for one-second Walk, Idle and Talk sequences at every phase. Source L1 crown is 1.5773325526575264; persistent rig scale is 1.0143707471859902. Height is measured from real rest-pose skinned vertices after scaling and passes 1.60 ±0.01 m. Texture objects are explicitly labelled placeholders in Node; byte totals use verified descriptors, including transition overlap. First payload includes L1, tile128 and the required verified class pack.

| Tier | Hero file | Actual LOD phases | Peak declared texture bytes | First payload bytes | Max tris | Height m | Compensate ms | refs/undisposed/double |
|---:|---|---|---:|---:|---:|---:|---:|---|
| 0 | none | l1 → l1 → l1 → l1 | 87380 | 889608 | 1370 | 1.600000234 | 43.507 | 0/0/0 |
| 1 | hero_lite.glb | l1 → l1 → hero → l1 | 1485480 | 889608 | 5871 | 1.600000234 | 42.554 | 0/0/0 |
| 2 | hero_t2.glb | l1 → l0 → hero → l1 | 3145724 | 889608 | 11872 | 1.600000234 | 40.834 | 0/0/0 |
| 3 | hero_t3.glb | l1 → l0 → hero → l1 | 6291452 | 889608 | 11872 | 1.600000234 | 43.096 | 0/0/0 |

Tier 0 has no hero; T0/T1 never select L0. Proxy requests render L1 until NPCM6. The one-mesh call count is a logical scene count, not a GPU draw/performance measurement.

## Regression and selected-test evidence

The test file was written before product edits. Its first run on unchanged code failed 11/11 top-level checks, including a real joint-local socket position mismatch, without setup errors, skips or timeouts. The final test file was replayed on the pinned base (base-red-final.tap) and failed normally; all candidate bytes were restored with matching hashes. The clean base status and replay records are in base-clean-status.txt and base-compare.json.

Final focused result: 26 passed, zero failed/skipped/TODO. Existing NPC5: 33 passed, zero failed/skipped/TODO. The tests observe the actual AnimationMixer and Walk AnimationAction across L1 → hero → L1, rather than relying only on reported clocks. Labelled controls reject body byte/hash corruption, tile corruption, class-pack corruption, pending aggregate hero/resident/payload overruns, incompatible rest/binds and unsafe pin paths. Extension attach/detach order and idempotent disposal are checked; real smoke tracks every created geometry, material and texture through cleanup.

Actual primer output for completion of the remaining 88 selected files (exit 0):

```text
TEST_SELECT pass=935 fail=0 files=88 ms=1155688 skip=3
```

Both exact 1,800-second whole-selection runs reached their deadline in the server group (exit 124; selector-run.log and selector-retry.log). I1e's already-failed Linux /proc census left two owned fixture processes holding the first worker open; their identities were verified and only those process groups were cleaned. The retry used an external watcher that performs the same targeted cleanup after the failure is recorded. It completed 258 selected files, stopping inside server/test/nx144_gift.test.js. The remaining 88 files were then run by the same primer.runTests API with the same default grouping and concurrency, under a fresh 1,800-second command deadline. selection-coverage.json lists every selected path and the exact interruption boundary. All 346 selected files have complete file-level results across the retained runs. The line above is the actual 88-file completion line, not a synthesized 346-file total. No assertion, selected file, per-file timeout, concurrency, functional threshold or test source was changed. This is split coverage; neither whole-selection command completed inside its 1,800-second parent budget.

All 31 observed failures in 13 unchanged selected files reproduce on the clean pinned base. All names, assertion fields, public error lists and JSON issue lists match; 30 first-line messages match after normalization, and the NX140 resource JSON differs only in its temporary evidence-directory name. There are zero extra base failures. Full comparisons are in failure-comparison.json, failure-payload-comparison.json and nx140-baseline-difference.json.

| File | Cases | Matching cause | Classification |
|---|---:|---|---|
| server/test/i1a_economy.test.js | 1 | Hard-coded /work fixture path absent | base/env |
| server/test/i1e_internal.test.js | 1 | Linux /proc/self/task children path absent | base/env |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | Same child-rss-ceiling resource-baseline failure | base/env |
| server/test/nx143_event_relationship.test.js | 7 | Same service_unavailable responses and assertion fields | base/env |
| tests/e10_hermetic_census.test.mjs | 1 | Same two existing uncategorized host-path inputs | base/env |
| tests/i18n/nx131_js_scan.test.mjs | 1 | Same existing inventory/baseline ratchet failure | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl unavailable on darwin | base/env |
| tests/pages/build_pages.test.mjs | 2 | Same pre-existing public source-context error lists | base/env |
| tests/pages/glb_parts.test.mjs | 1 | Same pre-existing public source-context error lists | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | Same delayed-Git and scratch-lifetime issue lists | base/env |
| tests/v2/i1e_activation.test.mjs | 1 | Linux /proc census absent | base/env |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux /proc + subreaper supervisor admission | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same Linux-only startup/supervisor refusal | base/env |

The four failed server files were replayed separately for complete candidate details: `TEST_SELECT pass=14 fail=12 files=4 ms=129942`. Their clean-base replay reports `TEST_SELECT pass=14 fail=12 files=4 ms=114628`. The first 20-minute base replay completed all 19 nonserver failures but reached its cap during the server group; the remaining four files were replayed separately without increasing any deadline. Both overlays restored every candidate hash. The interrupted NX143 fixture was removed only after verifying its untracked path and creation timestamp (base-temp-cleanup.json). Base comparison and server continuation logs/exit records are retained.

The base replay materialized only the pinned tracked tree in this worktree, hid candidate additions, checked a clean Git status, replayed the failed selected files with the same primer grouping, then restored every candidate byte in finally. No full suite was run. Per the Mac test rule, matched base/env failures do not establish a defect in this deliverable; Linux CI remains responsible for those inherited lanes.

## Provides, scope and ownership

All nine Provides regular expressions are asserted by the new test and by the packet checker: npcmEnabled; NPCM_BODIES_SCHEMA; createNpcmRegistry; createNpcmRenderer; extensions; sockets = NPC5_SOCKETS; bodies schema; npc.n37_ong_khai; and pin. Their behavior is covered by the flag, lookup, tier, lifecycle, sockets, deterministic build/check and pin controls described above.

Only the 11 permitted files are changed. The two text fixtures total 1,783 bytes, with the largest 1,529 bytes (limits 65,536 each / 262,144 total). No input GLB/JPG, asset, game/world file, dependency/queue/log/CI file, retarget implementation or KNOWLEDGE.md is changed. The changed-file brand scan reports zero hits; whitespace checks pass. The four changed runtime JS files also report zero source-context errors and zero sign sinks (changed-source-context.json), so the pre-commit Pages scan is not used to exempt unchecked new runtime text. Commits use Vietnamese messages and the required co-author trailer. No push/deployment/release or credential/auth-home access was performed.

Registry callers own the injected IO and registry lifetime. Class packs accept clip objects with donor.rest or an npcm-clips/1 descriptor with path and verified bytes/sha256. parse receives kind body/pack/texture; the browser default retains embedded textures. Renderer ready resolves actor info or a fallback object, so the bridge can retain its humanoid on async failure. Renderer dispose releases its actors; dispose the shared registry separately. Extensions attach/update/detach receive the actor context, and dispose runs once for the extension's global cleanup.

## NPCM4 (2026-11-12)

gltfpack's quantization is encoded in each LOD's inverse bind matrices. Equal bone names/rest transforms do not make those raw matrices interchangeable. Compute boneWorld × inverseBind × bindMatrix for every joint, require a common transform (1e-8 for linear terms, 1e-5 m for translations), bake it into FLOAT positions/normals, and use the true rest inverses. Writing metre values back into integer/interleaved position storage would lose the mesh. The strict, unchanged NPC5 compatible() check then succeeds across the supplied LODs; joint-specific bind corruption still fails. Keep one actor rig/mixer/action, use the first LOD's npc5Crown, and pass measured socket offsets with the explicit joint-local tag.

Shared decodes need consumer refcounts and independent cancellation. A released actor must release its body lease even while a shared class pack is still loading. Late decoder results must also be disposed after cancellation. Cache compensated copies per body, call the retarget API as supplied, and leave its twist/quality work to NPCMRT.

## Remaining integration work

Proxy=L1 is intentional until NPCM6. Helmet/headwear/prop/state variations are NPCM5 extension work; this renderer passes no acquireHelmet. Production pins and publication are NPCM8; all shipped rows correctly remain pending-export. NPCM7 supplies the opt-in game bridge, and NPCM9 owns browser/GPU/recognition/performance approval. These headless checks provide no in-game or GPU approval.

STATUS: GO
