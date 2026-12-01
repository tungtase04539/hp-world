# NX253 CPU landmark face census

Pinned BASE: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Branch: `mac/NX253`. Native macOS arm64; preinstalled Node v24.22.2. No MAC_ATTACH inputs.

A11 checked index bounds, finite attributes and authored-normal length, but did not compare each triangle’s geometric winding with its authored normals or measure face area. The new inert ESM tool provides pure `auditFaces(packet)` and `summarizeFaces(rows)`, plus a bounded CPU CLI. It reads the existing builder buffers without changing geometry, registry entries, budgets or live caches.

## Census result

| Tier | Modules/attempts | Builders | Material/band buckets | Raw triangles | Aligned | Opposed | Degenerate |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 19 | 24 | 108 | 125141 | 125081 | 60 | 0 |
| 3 | 19 | 24 | 106 | 281874 | 281872 | 2 | 0 |

All 38 attempts are `OK` with exactly one build invocation each. All current 19 registry modules, including opt-ins `bvviettiep`, `rap78`, `thcsnq`, `thcstp`, `ubnd`, were audited at tiers 1 and 3. Every pending builder buffer was inspected. Ambiguous, zero authored normal, invalid normal, invalid index, invalid position and numeric-overflow face counts are all zero. Validation found no malformed cardinalities or nonfinite attributes.

`docs/gfx/landmark_faces.json` is compact generated JSON: **124453 bytes** (limit 262144), 214 buckets, 28 source fingerprints. Both full runs produced SHA-256 `f76ed7ec495e5ef2c4ae96c349dfc37a1305bc5ac8999228408d164810f8c4b7`. The JSON has no timestamps, host paths, texture payloads or manually edited census rows. All 38 module/tier raw-triangle totals match the unchanged A11 output; A11 budgets pass at both tiers. Its HVT reference is outside the landmark total.

The observed full CLI run (same artifact SHA) emitted 95,182 bytes including stderr from the tier-1 child and 93,581 bytes from tier 3. Both calls used timeout 180000 ms, maxBuffer 536870912 and SIGKILL; see `child-output-bytes.jsonl` and `census-resource-proof.log`.

## Ranked geometry findings for independent follow-up

| Rank | Tier / module / material / band | Opposed faces | Builder / example triangle ordinals | Independent example dot range |
|---:|---|---:|---|---|
| 1 | 1 / `quanhoa` / `tileVN` / `core` | 60 | 0 / 32, 35, 38, 39, 41, 42, 44, 47, 50, 51 | -0.9486832981 to -0.5144957554 |
| 2 | 3 / `dinhhk` / `stucco` / `core` | 2 | 0 / 1271, 1987 | -0.08773197160 to -0.08773197160 |

Triangle ordinals are zero-based within the named material/band buffer and builder. Independent cross-product/mean-normal calculations confirm the two full opposed counts and every retained example; buffer hashes before and after the pure audit are identical. See `findings-oracle-t1.json` and `findings-oracle-t3.json`. No geometry was repaired or discarded.

Degenerate means `crossLengthSquared <= max(1e-24, bboxDiagonal^4 * 1e-24)`. Opposed means normalized mean-normal dot `< -0.05`, aligned means `> 0.05`, otherwise ambiguous; zero and nonfinite authored normals have separate categories. Structural validation also records unused nonfinite values and trailing scalars. These are engineering diagnostics, not owner look or geometry gates. An opposed decorative card is a finding, not automatically a model defect.

The raw route exposes custom-material properties directly: 72 custom-material buckets, 26 `DOUBLE_SIDED` buckets, 22 buckets with nonzero alphaTest, and 12 near-band buckets. Shared kit materials are not instantiated or flushed to obtain side/alpha; unavailable fields remain null. Near radius and authored vertex-coverage ranges are retained when available. Real output uses at most ten examples per non-aligned category, with truncation recorded; the oversized synthetic CLI regression verifies the three-example fallback without dropping any row or count.

## A0–A6 and TASK acceptance

| Item | Result and evidence |
|---|---|
| TASK 1–2 | PASS: pure array/typed-array audit, validation, geometric area/normal agreement, distinct categories, immutable inputs and deterministic aggregation. `final.tap`; `census-validation.json`; independent oracle JSON. |
| TASK 3 | PASS: exactly two isolated child processes, HP_TIER 1/3, each timeout 180000 ms and serialized-output bound 536870912 bytes. Existing tests/net preload and makeCtx/terrain setup; worker marker suppresses eager builds. No scene flush, WebGL, browser, network, asset loading or live world boot in the census. Capability-denial and spawn-bound regressions pass. |
| TASK 4 | PASS: schema, current module coverage, complete attempt status, fingerprints, counts/examples, deterministic compact bytes and ranked findings. Fault tests prove honest BUILD_ERROR/null totals, partial geometry, sanitized messages, invalid/missing framing, timeouts and output-limit exit 2; complete legacy findings exit 0. |
| TASK 5 | PASS: independent geometry oracle and real explicit-subset CLI smoke, followed by two complete real-builder censuses and unchanged A11 comparison. |
| A0 | PASS: CLAUDE.md and relevant KNOWLEDGE.md sections read. No APPROACH_NX253.md or AGENTS.md in this worktree. BASE captured before edits; all 9 source REQUIRES checked on BASE with JS RegExp flag m. Admission log markers were attested upstream; final_gate.log was neither read nor synthesized. `BASE.txt`, `requires.json`, `source-base.json`. |
| A1 | PASS: product paths/exports and census/snapshot/allowlist/fixture/caller searches on pinned BASE and current pre-edit tests. No exact-list census requires a denied edit; dynamic E10/script-hygiene readers cover the additions. `census.txt`. |
| A2 | PASS: test written first, production unchanged; base-red fails only with `NX253: missing new module`. Final exact test file also red on detached BASE solely for the absent tool; final candidate 17 pass, 0 fail/skip/TODO. `base-red.tap`, `base-red-final.tap`, `final.tap`. |
| A3 | PASS: syntax; 90/90 focused neighbours; two full censuses with identical SHA; every module × tier represented; A11 exit 0 and all raw totals match. `syntax-final-tool.log`, `syntax-final-test.log`, `neighbours.tap`, `census-1.log`, `census-2.log`, `a11.log`. |
| A4 | PASS for the deliverable: pure/virtual contracts proven; no production geometry/shader/world change needing visual review. No visual, GPU, performance or owner approval is asserted. See the inherited-selector environment note below. |
| A5 | PASS: full=false, 44/1479 files retained. Exact bounded BASE comparisons and transient replays are listed below. No full suite or selected-file removal. `selection.json`, `selected-cpu.tap`, `baseline-summary.json`. |
| A6 | PASS: all source REQUIRES and all 4 Provides rechecked; namespace/math/CLI/schema behavior passes. Four allowed changed paths, zero outside-scope/untracked additions, zero brand hits with validated existing allowlist, ASCII-only new JS; i18n baseline and all runtime sources unchanged. `scope-check.json` and final self-review. |

## Commands and exits

All evidence is under `/Users/macstudio/hp-world-work/jobs-out/NX253`. `dl` invokes the supplied local `deadline.mjs`; no GNU timeout, installs or downloads were used. Exact commands, replay filters and exits are retained in `commands.log`. Required native paths were already resolved as given in the job.

| Command | Exit / outcome | Evidence |
|---|---|---|
| `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/lm/nx253_face_census.test.mjs` | BASE 1 (missing new module); final 0, 17/17 | base-red.tap, base-red-final.tap, final.tap |
| `dl 60 node --check tools/qa/mac/lm_face_census.mjs` | 0 | syntax-final-tool.log |
| `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs` | 0; 90 pass, 0 fail/skip | neighbours.tap |
| `dl 480 node tools/qa/mac/lm_face_census.mjs --out docs/gfx/landmark_faces.json` (twice) | 0 / 0; identical SHA-256 | census-1.log, census-2.log, census-1.sha256, census-2.sha256 |
| `dl 480 node tools/lm_check.mjs --json "$OUT/a11.json"` | 0; both tiers pass | a11.json, a11.log |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache` | 0; full=false | selection.json |
| `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache` | 1; inherited comparisons below | selected-cpu.tap |
| `dl 120 node "$OUT/validate-report.mjs"` | 0; 38 A11 matches, 26 BASE source hashes unchanged | census-validation.json |
| `dl 120 node "$OUT/scope-check.mjs"` | 0; 9 REQUIRES, 4 Provides, 4 paths, no brand hits | scope-check.json |

Literal final selector summary:

`TEST_SELECT pass=561 fail=50 files=44 ms=2710930 skip=12`

## Selected inherited results and remaining limits

The initial host environment enabled two inherited native-browser fixtures despite this CPU-only job. That entry was unintended; its evidence is retained in `selected.tap` (`TEST_SELECT pass=586 fail=27 files=44 ms=3050569 skip=10`). The final rerun unsets CHROME_PATH/PW_PATH so their existing environment gates apply; every selected file remains in the run. The census itself never launches a browser. No successful render/visual/GPU result is claimed.

| Selected file | Classification / exact comparison | Evidence |
|---|---|---|
| `tests/ai/ds_fanout.test.mjs` | Transient timing, PASS/PASS replay: Concurrent batch exceeded the unchanged 3100 ms wall limit; exact isolated BASE and candidate replays both pass. The earlier complete candidate selector also passed this case. Offline fake ds_cc; no service/API calls or assertion changes. | `ai-timing-base.tap`, `ai-timing-candidate.tap`, `selected.tap`, `legacy-source-identity.json` |
| `tests/ai/ds_panel.test.mjs` | Transient timing, PASS/PASS replay: Concurrent batch exceeded the unchanged 3500 ms wall limit; exact isolated BASE and candidate replays both pass. Earlier complete selector passed. Offline fake runner and injected salvage callback. | `ai-timing-base.tap`, `ai-timing-candidate.tap`, `selected.tap`, `legacy-source-identity.json` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: Four exact names fail identically on BASE/candidate: macOS libc has no Linux prctl symbol. Normalized error payloads are identical. | `nx86-base.tap`, `nx86-candidate.tap`, `nx86-comparison.json` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | base/env, intermittent supervisor: The exact mutation parent reproduces the same ps census timeout on BASE and candidate. Selected child/cancelled cases depend on that shared supervisor; the failure locations vary with batch load. Complete unchanged file replays then pass 39/39 on both BASE and candidate, including all mutation children and missing-input cases. | `nx87-base.tap`, `nx87-targeted-base.tap`, `nx87-targeted-candidate.tap`, `nx87-comparison.json`, `nx87-full-base.tap`, `nx87-full-candidate.tap` |
| `tests/pages/build_pages.test.mjs` | base/legacy: Both HEAD planning and the stub-only dry-run/refusal case fail on BASE with the same 1544 unique source-context findings as candidate. The first-run shared-scratch catalog check passes in both the final selector and the private BASE replay; no catalog assertion was changed. | `pages-base.tap`, `pages-comparison.json`, `selected-cpu.tap` |
| `tests/v2/i1e_activation.test.mjs` | base/env: Exact BASE/candidate case fails identically with ENOENT scanning Linux /proc. An inherited cleanup probe, not the census CLI. Known owned fixture children were stopped after the failure was recorded. | `i1e-base.tap`, `i1e-candidate.tap`, `i1e-comparison.json`, `owned-i1e-cleanup.jsonl` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: Two exact targets reject darwin because NX75 requires Linux /proc/prctl/Python. The third DDL mutation case exceeds the unchanged 115000 ms test limit on both BASE and candidate; BASE retains all nine diagnostic outcomes and one cancelled test. No timeout or assertion was loosened. | `nx07-base.tap`, `nx07-candidate.tap`, `nx07-comparison.json`, `nx07-negative-base.tap`, `selected-cpu.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: All four exact failures reproduce with identical normalized BASE/candidate errors: unsupported Linux supervisor or its consequent missing startup marker. Two remaining cases pass on each side. | `nx75-base.tap`, `nx75-candidate.tap`, `nx75-comparison.json` |

The first-run-only daemon PID-identity and catalog scratch observations also resolve with unchanged assertions: exact daemon BASE/candidate replays pass, and the final catalog check plus BASE replay pass. See `mig1-base.tap`, `mig1-candidate.tap` and `pages-comparison.json`. The initial timing and source-load harness failures are preserved; no assertion was weakened.

Inherited Linux supervisor failures were retained, not patched or skipped in the test sources. Known detached fixture children from the already-failed I1 test were stopped only after verifying ownership, exact fixture source and process-group identity; the census never creates such descendants. `owned-i1e-cleanup.jsonl` records this cleanup. Source identity and all raw logs are preserved. Private replay scratch paths avoid cross-job catalog-directory observations. Temporary detached BASE worktrees are removed before delivery; no box/* or fix/* branch is checked out.

No unresolved CPU census or new/changed-test failure remains. Existing source-context refusals, Linux-only supervisors and batch-sensitive timing checks remain outside this package; Linux CI must re-run its normal checks after merge. Standard shared kit material side/alpha remains explicitly unknown without materialization. No visual/performance/owner acceptance is claimed.

## Source fingerprints

All requested registry/index/kit and actual builder fingerprints, plus CPU plumbing and the new tool:

| Repo-relative source | SHA-256 |
|---|---|
| `js/lm/baotang.js` | `2dc7f4711b6003b19e1a09c1d7c688667dcd82b9b0e3440e4400598178c9b56a` |
| `js/lm/buudien.js` | `8d05b6f1b06dbb368d41a9649a13232dc7435e893b12ac652a3d9cd24efbf9da` |
| `js/lm/bvviettiep.js` | `814ffd433655352c237a677b4c6e1433d231d071bdb35707c87a7fea8e7b5207` |
| `js/lm/chuahang.js` | `71276b058d7a433a564aeb025f4390718ac2f389e265c16ddc370625a021a18a` |
| `js/lm/dennghe.js` | `9da5dc4029684f084b9d41f7f3a703262045f847df74360102637241083e0ae3` |
| `js/lm/dentamky.js` | `9829d597a47598e97070c6e950b9607802492b93abe0ed78b9d5af18b2521464` |
| `js/lm/dinhhk.js` | `9c90381d8b7a30d59d1da5e5434bc727ea075e55f957b629837eaa065acd7985` |
| `js/lm/ga.js` | `7ebea8901100913cf0a0842b5663d2d80423bf77359a430836a0e0c3735b1fe6` |
| `js/lm/index.js` | `adae848b33e58ab9851f89907a5ee4e2fa80056c09bee6418e5de713da5af51a` |
| `js/lm/kit.js` | `bb8a71a867e2b119b5c86a48ff225c856a98450fade92b337e98bd6ff7eb5e3c` |
| `js/lm/lechan.js` | `dff70df20104d23693bf91292030706a77cc4c662445a7956584dd32fbd8dc8c` |
| `js/lm/nhahat.js` | `0e5888e60335e1b26d5903530366087b069fba3092ee9a427588b1870be706ed` |
| `js/lm/nhatho.js` | `ed21078642f75d03f9fe8c21caf4c1d25640bc6545eb44a0bd55eef687b828ec` |
| `js/lm/nhnn.js` | `bdba7d339a03b9708d3ac41c1ada3109452a0d9b39a9b9a26886bdf4388f5ea6` |
| `js/lm/quanhoa.js` | `3eebf8704c292a92cca48f51496ff7f78fcf63e68bdbb44dc809e7b0eab6353c` |
| `js/lm/rap78.js` | `3f697bd8b9bb809a98023bac30ceab66ff9423d738d11967c7f28f94410b230e` |
| `js/lm/registry.js` | `f228ace48a8ae600ba807ef77ede604640b9b83db5f369b9b54d5adf50ef4f85` |
| `js/lm/thcsnq.js` | `e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a` |
| `js/lm/thcstp.js` | `9a8c7483aadee95509f2204f2dc98d804fd3d0e200e15ebf2774308dff7764d8` |
| `js/lm/thptnq.js` | `eccc58077714cff58b9f31fb4522deaebdc47486790f6afeee2a2dbc59d16617` |
| `js/lm/trienlam.js` | `d1886a49ba178c121bafbc678a2620134ed408e0282941f8e00e56f928c4a2fa` |
| `js/lm/ubnd.js` | `61c60fb4fe56ce47205c2585149efa6a7892b64e9e9670cd4793dba78a617760` |
| `js/terrain.js` | `407b30bcb8e10db07556e126d966dcad260d7108292ace617e830c2dacfc5cc1` |
| `tests/net/loader.mjs` | `97c232fed07e1c564dd51938dc366a7c40a7737ab0873df6babf904bfdfdee8f` |
| `tests/net/register.mjs` | `a42141d3aab1a58f4adf89c85cc574e48c5a1ed29364a9a2789fd9e53781bd04` |
| `tests/net/stubs/device.js` | `840392b7790066c641a1f5ba67fb371cd20ebf3d9a9f0c3de507aa239518c9fa` |
| `tools/lm_check.mjs` | `f7bf366528f522bcfd037f10a6e6f9b347ec364fb6400d52927ddd5f8f2aace4` |
| `tools/qa/mac/lm_face_census.mjs` | `7080538b2ff8e908299fecf7b9bc76cb77c6460464ad9120423f951539a9ed98` |

## Scope and delivery

Only `tools/qa/mac/lm_face_census.mjs`, `tests/lm/nx253_face_census.test.mjs`, `docs/gfx/landmark_faces.json`, `docs/NX253_REPORT.md` are committed, on `mac/NX253`. The output-directory report is byte-identical. Runtime geometry, registry/default flags, kit code, generated data, assets, budgets, unrelated tests, KNOWLEDGE.md and APPROACH files stay unchanged. No push, deployment, release, real credential access, paid API or asset publication is performed. Deployment-named selected unit tests use the existing stub and dry-run/refusal paths.

## NX253 (2026-11-12)

Face orientation needs a geometric cross product compared with the normalized mean authored normal; unit-length normals and valid indices alone cannot establish agreement. Keep face diagnostics per material/band with builder-local triangle ordinals, preserve raw input buffers, and separate zero/nonfinite normals from area and index findings. Derive computational coverage directly from the live registry, including opt-ins, without enabling them in the world. Capture source fingerprints and complete attempt status so a failed build cannot masquerade as zero geometry. Test import inertness after supplying the module source through a loader hook, so the loader’s own source read is not mistaken for tool I/O.

STATUS: GO
