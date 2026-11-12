# NPCM6 — impostor pages, tints and tier planners

Source/base: `161bf26824338790321c0e50015a001f9dea07d4`. Branch: `mac/NPCM6`. Native arm64 macOS; Node 24.22.2, Blender 5.2.3 LTS, gltfpack 1.3. GPU=0: all page renders use Cycles CPU, four samples and seed 606. No browser/GPU evidence or in-game approval is claimed.

`OUT=/Users/macstudio/hp-world-work/jobs-out/NPCM6`, `INPUT=$OUT/NPCM6-in`, `G=$OUT/NPCM0-in/glb`. Both reports are identical. No push, deploy, release, network/spend or child agents.

## Inputs and pinned facts

| Input | SHA-256 |
|---|---|
| NPCM6-in.tar | `b4a28c3ccd10ecd5cf63d80b87199cb9ec2cbdbc66af3c8c0a02fe526df63633` |
| NPCM0-in.tar | `a5aa25bafe67c54b5dd3f03f7a91a7673ff7b0af14e3448c976a2e4fdaf397b7` |

Every tar entry is a regular file, with no absolute/traversal paths, links or duplicate names; extracted bytes match the verified archives. Both packet MANIFEST checks pass. All 13 attached source-fact hashes match the dispatch tree. The initial host Python rejected `extractall(filter=...)` before extraction; explicit checked file extraction succeeded. Evidence: `A0-final.json`, `A1-facts-recheck.json`, `bootstrap-attempt.log`.

## TASK 1–5

- TASK 1: pure payload/page/resident planners import NPC5_LIMITS, npc4Budget and npc5TextureBytes. Initial transfer includes only K1/explicit starting ids, at most ten. T0 has no hero; T0/T1 near uses L1. Allocations are deduplicated by body/LOD; defaults select the most expensive bodies at the caps, using distinct near/mid L1 bodies on T0/T1 until the available roster is exhausted. Explicit lists may share an allocation. Older manifests lack decoded geometry metrics, so the planner uses an explicit upper bound: unshared triangle corners with float attributes, skin data, u32 indices and bind/bone matrices. These are allocation estimates, not measured VRAM.
- TASK 2: strict five-LOD/two-tile validation precedes rendering. The packer writes texture-only JPEG-q90 GLBs and sorted LF npcm-assets/1 JSON with relative paths, source manifest SHA pins, linear impostorTint, normalized inset rects, measured payload/resident tables and empty packs. LOD files remain in the source manifests. Only C candidates reducing both first transfer and resident are emitted. K1 ids are resolved from explicit fixture zones or the pinned catalogue; unresolved production identities are rejected instead of taking a sorted prefix. The unaugmented 12-body CLI check resolves exactly n01/n02/n05/n08/n09 (A3-catalog-zone-proof.json).
- TASK 3: orthographic hero_lite masks have eight yaw directions and two poses; dominant Spine joints exclude arms, leg/foot joints form bottom and skin is the remainder. Skin medians use front Head vertices below the 65th height percentile, luminance above both the regional 40th percentile and 0.05 linear. More than sixteen bodies use twelve deterministic sex/build/trousers-or-skirt proxy bins based on measured bbox ratios. Head cells contain transparent none and one procedural ellipsoid helmet.
- TASK 4: the dormant three helpers provide symmetric eight-direction selection, two animation frames, two quads / four triangles / one group, and independent UV/tint uniforms. Natural page descriptors infer the half-size T0 layout from width512 and the common T1–T3 layout from width1024. No scene writes or game wiring were added.
- TASK 5: fifteen focused tests cover the 12-real-size and 80-synthetic cases, all Provides regexes and behavior, power-of-two pages, rect inset/overlap, byte determinism, geometry/frame mapping, allocation sharing, and all requested negative controls. Additional controls reject weakened declared limits and partial strict body inputs.

The phase-1 size fixture uses 7 female and 5 male trial-sized rows (six f_y, one m_y, four m_e, one f_me); K1 is n01/n02/n05/n08/n09. The 80-row fixture alternates the two real trial export sizes. These are allocation/shape fixtures, not twelve or eighty new named NPC artworks. Repeated binary files are confined to OUT; NPCM8 ingests the real roster.

## Page measurements

GPU column = logical complete RGBA8 mip allocation in MiB. All transfer sizes include the full GLB envelope and lossless coverage when present. Rejected atlas candidates are retained only in the work evidence, not shipped.

| Fixture | T | Impostor w×h | Body tile | Impostor bytes | GPU MiB | C candidate w×h / tile | C bytes | C GPU MiB | C shipped |
|---|---:|---|---|---:|---:|---|---:|---:|---|
| 2 trial | 0 | 512×512 | 32×64 | 68700 | 1.333 | 128×128 / 64² | 5896 | 0.083 | yes |
| 2 trial | 1 | 1024×1024 | 64×128 | 152092 | 5.333 | 256×256 / 128² | 17100 | 0.333 | no |
| 2 trial | 2 | 1024×1024 | 64×128 | 152092 | 5.333 | 128×128 / 64² | 5896 | 0.083 | yes |
| 2 trial | 3 | 1024×1024 | 64×128 | 152092 | 5.333 | 256×256 / 128² | 17100 | 0.333 | no |
| 12 real-size | 0 | 512×512 | 24×48 | 225440 | 1.333 | 256×256 / 64² | 29308 | 0.333 | yes |
| 12 real-size | 1 | 1024×1024 | 48×96 | 647968 | 5.333 | 512×512 / 128² | 95176 | 1.333 | no |
| 12 real-size | 2 | 1024×1024 | 48×96 | 647968 | 5.333 | 256×256 / 64² | 29308 | 0.333 | yes |
| 12 real-size | 3 | 1024×1024 | 48×96 | 647968 | 5.333 | 512×512 / 128² | 95176 | 1.333 | no |
| 80 synthetic | 0 | 512×512 | 24×48 | 226396 | 1.333 | 1024×1024 / 64² | 195064 | 5.333 | no |
| 80 synthetic | 1 | 1024×1024 | 48×96 | 649312 | 5.333 | 2048×2048 / 128² | 661776 | 21.333 | no |
| 80 synthetic | 2 | 1024×1024 | 48×96 | 649312 | 5.333 | 1024×1024 / 64² | 195064 | 5.333 | no |
| 80 synthetic | 3 | 1024×1024 | 48×96 | 649312 | 5.333 | 2048×2048 / 128² | 661776 | 21.333 | no |

Each body owns sixteen body rects (frame×8+direction). The sixteen head cells are shared. All rects inset by half a texel; bounds and overlap are validated. Twelve proxies fit 48×96 on T1–T3 and 24×48 on T0; two trial proxies use 64×128 / 32×64. C uses the smallest power-of-two square within the contract width.

## First payload and resident at caps

First transfer is encoded bytes. Resident is MiB, including conservative decoded geometry and all texture mips. Near/mid caps are 2/6, 6/18, 12/36, 20/60; hero caps 0/1/2/4 with texture subcaps 0/4/8/24 MiB. A fixture with fewer distinct bodies loads all available bodies up to each cap; the 80-row fixture fills every cap.

| Rows | T | First tiles | First atlas | First shipped / limit | Resident tiles | Resident atlas | Resident shipped / limit | C shipped |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 12 real-size | 0 | 385492 | 372136 | 372136 / 2097152 | 4.010 | 3.677 | 3.677 / 16 | yes |
| 12 real-size | 1 | 808020 | 860532 | 808020 / 2097152 | 11.661 | 11.995 | 11.661 / 32 | no |
| 12 real-size | 2 | 808020 | 794664 | 794664 / 4194304 | 34.987 | 34.320 | 34.320 / 64 | yes |
| 12 real-size | 3 | 808020 | 860532 | 808020 / 4194304 | 56.444 | 56.777 | 56.444 / 96 | no |
| 80 synthetic | 0 | 384140 | 537116 | 384140 / 2097152 | 4.074 | 8.740 | 4.074 / 16 | no |
| 80 synthetic | 1 | 807056 | 1426744 | 807056 / 2097152 | 15.920 | 35.253 | 15.920 / 32 | no |
| 80 synthetic | 2 | 807056 | 960032 | 807056 / 4194304 | 43.503 | 45.836 | 43.503 / 64 | no |
| 80 synthetic | 3 | 807056 | 1426744 | 807056 / 4194304 | 83.679 | 100.012 | 83.679 / 96 | no |

Every shipped alternative passes the original caps. The 80-row T1/T3 C candidates exceed resident caps and are rejected; their larger totals are shown without weakening limits. CPU pack outputs and the pure planner match exactly for both fixture sizes. Evidence: `pack-phase1/assets.json`, `pack-synthetic80/assets.json`, committed `fixtures/pack/measurements.json`, `final.tap`.

## Tints, JPEG/coverage and pose evidence

| Body | Group | Original manifest tint | Impostor linear RGB median | Skin samples / threshold |
|---|---|---|---|---|
| trial_f | top | `#f9ebd8` | [0.9473069, 0.8307701, 0.6866854] | — |
| trial_f | bottom | `#0f0e0b` | [0.0057075, 0.0045462, 0.0036414] | — |
| trial_f | skin | `#0f0906` | [0.4579761, 0.2825629, 0.1988746] | 441 / 0.050 |
| trial_m | top | `#424f51` | [0.0544946, 0.0768912, 0.0782272] | — |
| trial_m | bottom | `#595654` | [0.0965319, 0.0881475, 0.0817652] | — |
| trial_m | skin | `#050605` | [0.4329935, 0.2254632, 0.1342980] | 162 / 0.050 |

Original manifests are untouched. Both ordinary hero_lite exports lack animations, so normal assets explicitly flag stand twice. An additional CPU request maps each trial’s own attached free Walk channels to that same trial (66 channels), producing distinct stride/stand coverage at t=0.29166665 s with fallback=false. This tests the available-Walk path; it is not a motion-quality or runtime certificate. Evidence: `A3-own-walk-proof.json`, `own-walk-contact.png`.

`contact_impostor.png` shows both trial proxies, eight directions × two frames, tinted from the final JPEG round-trip plus coverage. Labels are numeric only (body, direction, frame). JPEG cannot encode alpha: each impostor GLB contains exactly one JPEG plus a separate lossless RLE-u8 coverage buffer view, one sampler and one texture, with no meshes. After JPEG row inversion, combine coverage into a single RGBA8 sRGB page; RGB samples decode to linear masks/luma and alpha stays linear. The sRGB transfer preserves dark luma through JPEG quantization. C pages contain base colour and mark uvFlipV for glTF UV orientation.

## A0–A5 commands and exits

The two body builds ran in parallel. All long commands used explicit deadlines. Exit 1 is expected for base-red; selected failures are compared below.

| Step | Exact command (environment abbreviations above) | Exit / evidence |
|---|---|---|
| A0 | `node "$INPUT/deadline.mjs" 120 python3 "$OUT/verify_inputs.py"` | 0; `A0-final` |
| A1 tools | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" tools` | 0; `A1-tools` |
| A1 inputs | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | 0; `A1-inputs` |
| A1 NPCM0 | `node "$INPUT/deadline.mjs" 300 node "$OUT/NPCM0-in/check.mjs" inputs` | 0; `A1-npcm0-inputs` |
| A1 requires | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires 161bf26824338790321c0e50015a001f9dea07d4` | 0; `A1-requires` |
| A2 base red | `node "$INPUT/deadline.mjs" 600 node --test --test-reporter=tap --test-concurrency=1 tests/npcm/pack.test.mjs` | 1; `base-red-final` |
| A2 final | `node "$INPUT/deadline.mjs" 600 node --test --test-concurrency=1 tests/npcm/pack.test.mjs` | 0; `A2-exact-final-latest` |
| A3 F (parallel) | `node "$INPUT/deadline.mjs" 3000 node tools/npcm/build.mjs build --rigged "$G/npcF_rigged.glb" --id trial_f --sex F --height 1.60 --out "$OUT/build"` | 0; `A3-build-f` |
| A3 M (parallel) | `node "$INPUT/deadline.mjs" 3000 node tools/npcm/build.mjs build --rigged "$G/npcM_rigged.glb" --id trial_m --sex M --height 1.72 --out "$OUT/build"` | 0; `A3-build-m` |
| A3 strict | `node "$INPUT/deadline.mjs" 300 node tools/npcm/validate.mjs --build "$OUT/build" --strict` | 0; `A3-validate` |
| A3 pack | `node "$INPUT/deadline.mjs" 2400 node tools/npcm/pack.mjs pack --builds "$OUT/build" --out "$OUT/pack" --atlas` | 0; `A3-pack-latest` |
| A3 pack2 | `node "$INPUT/deadline.mjs" 2400 node tools/npcm/pack.mjs pack --builds "$OUT/build" --out "$OUT/pack2" --atlas` | 0; `A3-pack2-latest` |
| A4 select | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --json --no-cache` | 0; `A4-selection-canonical` |
| A4 run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --run --no-cache` | 124; `A4-run` |
| A4 complete replay | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --run --no-cache --concurrency 2` | 124; `A4-run-retry` |
| A4 final selection | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 161bf26824338790321c0e50015a001f9dea07d4 --run --no-cache --concurrency 4` | 124; `A4-run-final` |
| A4 selected server completion | `node "$INPUT/deadline.mjs" 1800 node "$OUT/run_selected_server.mjs"` | 1; `A4-server-selected` |
| A4 base/env | `node "$INPUT/deadline.mjs" 1850 python3 "$OUT/base_env_check.py"` | 1; `A4-base-env` |
| A4 paired host cases | `node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 --test-reporter=tap --test-reporter-destination="$OUT/A4-branch-paired.tap" --test-reporter=file://"$OUT/base_env_reporter.mjs" --test-reporter-destination="$OUT/A4-branch-paired-events.json" server/test/nx176_jobs_limits.test.js tests/v2/fixtures/nxjc/rendered.test.mjs` | 0; `A4-branch-paired` |
| A4 paired resource case | `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 --test-reporter=tap --test-reporter-destination="$OUT/A4-branch-resource-paired.tap" --test-reporter=file://"$OUT/base_env_reporter.mjs" --test-reporter-destination="$OUT/A4-branch-resource-paired-events.json" server/test/nx140_gateway_seq_fuzz.test.js` | 1; `A4-branch-resource-paired` |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final 161bf26824338790321c0e50015a001f9dea07d4` | pending; `A5-final` |

Feature edits ended at 10:06:52 UTC and the test/measurement refresh at 10:10:18 UTC, before the 10:21:43 UTC feature cutoff (feature-frozen.txt). The true-TAP run is `final.tap` (15/15, no skips/TODOs); the exact prescribed A2 invocation is also captured in `A2-exact-final-latest.log`. Initial `base-red.tap` and final-test-on-base `base-red-final.tap` both fail specifically on FEATURE NPCM6 / ERR_MODULE_NOT_FOUND for payload.js. In the final base-red probe, all original tracked source bytes were unchanged at the pinned BASE.

Both L1 SHA values equal the committed export fixtures:

- trial_f: `0351bad80bbd745e41b1f9e5fffb115046a65dece0a3040009705c943600a999`.
- trial_m: `b27023cb100dc3210108f9e796d153cd99d7df5da3812b37f073d7df5574e1e0`.

All 7 files in pack and pack2 are byte-identical, including assets.json and both selected C pages. The committed trial assets.json is identical to pack/assets.json. Evidence: `A3-l1-hashes.json`, `A3-determinism-final.json`.

## Selector and base/env comparison

`TEST_SELECT_INFO base=161bf26824338790321c0e50015a001f9dea07d4 changed=9 selected=336/1451 full=no graph_ms=1807 parsed=4488 reparsed=4488`

`TEST_SELECT pass=1715 fail=17 files=214 ms=404836 skip=4`

The prescribed serial run and concurrency=2/4 whole-selection attempts reached their 1,800-second deadlines in existing server checks (all exit 124, retained). The four non-server groups completed 122 selected files. The remaining 214 selected server files were then completed through the primer’s exported runTests function, with concurrency=8 and its original serial-only exclusions. A4-completed-coverage.json records all 336 selected files; the final canonical selection has exactly the same file set, full=false and nine authorized changed paths (A4-final-selection-proof.json); no full suite or assertion/cap changes were used. The literal line above is the genuine server-completion line, not a synthesized 336-file total.

The clean pinned-base replay reproduces 33 selected failures by case, assertion and normalized cause: base/env. Four other cases (two existing native origin/focus checks and two job-rate burst checks) pass both the base replay and the isolated branch replay (55/55), so they are recorded as intermittent host/timing failures. The initial seeded resource case stopped at a different child check; its paired branch replay matches the base child-rss-ceiling error exactly after owned scratch-path normalization. One extra catalogue-scratch cleanup case fails only in the base replay. Raw results and all 37 branch case classifications remain in A4-base-env.json and A4-failure-classification.json; no NPCM6 regression fails.

| Base/env file | Failing cases |
|---|---|
| `server/test/i1a_economy.test.js` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay |
| `server/test/i1e_internal.test.js` | I1e rejected options and startup timeout leave no generated fixture or child |
| `server/test/nx102_route_census.test.js` | production discovery in both flag modes passes the reviewed ratchet without writing it; setup failure closes discovered feature resources and removes owned data |
| `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes a swallowed synchronous handler throw; NX140 observes an asynchronous handler rejection; NX140 seeded valid sequences preserve policies, canary and cleaned memory |
| `server/test/nx143_event_relationship.test.js` | NX143 simultaneous drains, new request replay and durable restart keep one completion and gain; NX143 incomplete and uncommitted producer work rolls back without a relationship receipt; NX143 list, reader, relationship write and receipt faults remain retryable and atomic; NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal; NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points; NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help; NX143 two bounded passes survive 200 permanent refusals and restart before real valid help |
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract |
| `tests/i18n/nx131_js_scan.test.mjs` | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment; NX86 supervisor reaps detached descendants and removes owned fixtures on failure; NX86 supervisor reaps detached descendants and removes owned fixtures on abort; NX86 supervisor reaps detached descendants and removes owned fixtures on deadline |
| `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD; deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản; NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals |
| `tests/pages/glb_parts.test.mjs` | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings; NX83 independent real build outputs clean success, refusal and error siblings; NX83 interruption fails the owned child and reaps descendants before scratch deletion |
| `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up; NX07 migration scope: G9r migration 240 target accepts current catch-up |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target; NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts; NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection; NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal |

Linux prctl/process-tree assumptions, native child memory ceilings, and existing census/migration/fixture-lifetime checks account for the stable failures; exact base error details are retained in `A4-base-env.tap` and `A4-base-env.json`. The failed I1e mock interval descendants were reaped only after failure, allowing the prescribed selector to continue; the failure remains counted. Owned cleanup evidence is `A4-owned-fixture-cleanup.json`; the base replay records its own cleanup. Only selected files and focused A2 tests ran; full=false.

## Scope, Provides and brands

All sixteen REQUIRES/REQUIRES_NOT patterns are checked against the pinned BASE, and all ten Provides patterns plus behavior pass. The dependency merge marker is owned by trusted admission; no marker was created. The final helper verifies all nine authorized paths, fixture caps, diff stat and text brands. All 28 generated texture envelopes across the two trials, size fixtures and catalogue-zone check pass descriptor byte/SHA, texture-only structure, coverage and GLB-JSON brand checks.

Fixtures are JSON only: assets.json 47,086 bytes; measurements.json 14,098 bytes; rosters.json 1,091 bytes; total 62,275 bytes (each ≤65,536; total ≤262,144). No binary entered the repository. Existing NPCM2/npc5/content/renderer/registry/retarget/KNOWLEDGE/CI files are unchanged. Evidence: `A5-final.log`, `A5-glb-brands.json`, `self_review.md`.

## Remaining integration boundaries

NPCM7 must add impostor rendering and consume rects/tints/coverage. JPEG decode belongs to the NPCM4/NPCM7 adapter; the unmodified npc5 decoder accepts PNG/KTX2 only. Other headwear silhouettes remain with NK1h. Real-roster ingestion/pins belong to NPCM8. In-game recognition, flag-off comparisons, GPU residency/performance and visual approval remain NPCM9.

## NPCM6 (2026-11-12)

Use npc5TextureBytes with complete mip descriptors and keep encoded transfer separate from decoded allocations. A full-roster atlas can increase resident memory and initial transfer; measure both before shipping it. Shared SHA values do not imply shared allocations across distinct bodies. Sample exposed front Head vertices in linear colour above a luminance threshold to avoid selecting baked hair as skin. Texture-only JPEG envelopes need an explicit lossless coverage transport and colour/origin contract.

STATUS: GO
