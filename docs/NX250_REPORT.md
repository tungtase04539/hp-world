# NX250 — grass camera-cell coverage

Branch: mac/NX250. Pinned base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Native arm64 macOS. Started 2026-11-12 11:48:30 UTC; feature deadline 13:43:30 UTC; hard deadline 14:58:30 UTC. No attachments, downloads, installs, push, deployment, release or child agents.

## Change and proof

The baseline compacts every matrix from the unchanged candidate-cell set, including roots that the existing shader cannot show anywhere in the active 8 m camera cell. Compaction now uses the cell centre `(floor(x/8)*8+4, floor(z/8)*8+4)` and the stored Float32 root coordinates. It omits a root only when its centre distance is strictly greater than `radius + Math.SQRT2*4 + 0.05`.

Every continuous camera position in the cell is at most `Math.SQRT2*4` from the centre. Each omitted root therefore has camera distance greater than `radius+0.05` throughout the cell. The guard covers shader float32 rounding. A cull against only the rebuild position would fail the far-edge witnesses.

Retained matrices keep their original 16-float bytes and order; the existing cap applies to that retained sequence. T3's full dense candidate set is 89 cells × 289 = 25,721, below cap 27,000. T2 is 57 × 169 = 9,633, below cap 12,000. No tested pose hits the baseline cap, and these dense maxima prove cap truncation is absent for the current profiles; no cap-hit exception or extra visible matrices were needed.

## Exact engineering evidence

| Pose | Base → final instances | Removed | Reduction | Base → final triangles | Active matrix bytes saved | Cached cells |
|---|---:|---:|---:|---:|---:|---:|
| T3-dense-origin | 25721 → 18078 | 7643 | 29.7150% | 102884 → 72312 | 489152 | 89 |
| T3-real-existing-lawn | 4171 → 2067 | 2104 | 50.4435% | 16684 → 8268 | 134656 | 89 |
| T2-dense-origin | 9633 → 6367 | 3266 | 33.9043% | 38532 → 25468 | 209024 | 57 |
| T2-real-existing-lawn | 961 → 228 | 733 | 76.2747% | 3844 → 912 | 46912 | 57 |

Triangles are exactly 4 × instances. Matrix-byte figures are virtual active payload at 64 bytes per matrix. The existing cap-sized instance allocation and attribute upload policy remain unchanged. There is no timing, FPS, GPU-memory, colour or photometric approval claim and no budget relaxation. The unchanged real-map T3 lawn minimum of 2,000 passes at 2,067.

The 0.05 m guard retains 49 additional dense-origin T3 roots and 21 T2 roots beyond the unguarded envelope. Cache sizes match the original at every captured teleport: T3 89–132 cells, T2 57–82. Candidate-cell selection, grid/hash generation, sampling and eviction remain unchanged. Grass remains one non-shadow-casting InstancedMesh with the original noCull/noMerge tags, sphere, geometry, materials, texture, shader, uniforms, passes, draws, caps, defaults, fade and update cadence.

## Original fixture and red-first evidence

Before production edits, the real original module produced a 61817-byte committed JSON fixture (limit 65,536), SHA-256 `e2793e9e22435d5b9ffa5f28b2909f52ea5a111640874c4ae99351b2540ed7cd`. It contains recipes, per-pose visible counts and an aggregate sorted-matrix SHA-256 per tier/sampler/teleport. There are 34 cases × 81 offsets = 2754 poses: T3/T2, dense/sparse deterministic samplers, positive/negative cells, exact boundaries, just-before-negative boundaries, ±1,000,000 coordinates, plus the existing real-lawn pose (-234,166) in both tiers. The sole visibility oracle is stored-root distance `d < radius` from the existing shader. It never copies the matrix generator or re-baselines final output.

The original active matrices (22321984 bytes) are retained only under OUT/original-matrices with a hash manifest. One-time acceptance checks 240770 retained matrices for original membership and ordered byte equality and proves the continuous envelope for every one of 108011 removed roots. CI reads only the committed fixture and recipes, with no host path or Git object dependency.

`base-red.tap`: exit 1, 3 pass / 4 feature failures / 0 skip / 0 TODO. Both reduction assertions report original=final (25,721 / 9,633); visible hashes, provenance and mesh/cadence checks pass. `base-red-detached.tap` independently repeats these failures on detached pinned BASE. `final.tap`: exit 0, 7 pass / 0 fail / 0 skip / 0 TODO. Initial helper size/setup attempts are retained and excluded from accepted red proof; details are in OUT/preflight-notes.md.

## Sources and unchanged rendering

- Original grass source SHA-256: `fdc0c4cb3fdd06e9854cd34a3c8a0ff4e1c1beb5e59ce3eadce2bd108491581f`; original Git blob: `55f46f9e10d6d5457030a0deb77e4f7f35f3cf78`.
- Original source before update: `2c7390c0a2d21d4e1e3d88d602bbde90d5492eb07e4e92a170a3bf08534cdbfd`; suffix after compaction: `5dac4d21b8b47cf1000a8457fea6ac6e30ca47087aa20e40cb78029bbdcb27b5`. The prefix matches after undoing only the exact two-line public sampler export adapter; the original sampler body, generation, material, texture and shader source bytes remain exact. The suffix after compaction matches the baseline directly.
- Final grass source SHA-256: `5db873bf6fdcf92b4ce42f94ee6557b6c3e37433827c2125af6cbf46cd0c3443`. Final source hashes and immutable-file checks: OUT/scope-audit.json. Original source hashes: OUT/base-source-hashes.json.
- T3/T2 procedural texture SHA-256: `6d41af05e2ad97a1996920183632489d94a9a838f8538620224c663cfdbb9fc2`.
- T3 vertex / fragment shader SHA-256: `32bc71f0b9bfd79d85fabe2d047c77b6f9b5cf0315404d8ef438d6874eaa88c8` / `d9619c8463f49fb33aa041fafbbdde6816ea14d1856595682a86304460477a5e`.
- T2 vertex / fragment shader SHA-256: `32bc71f0b9bfd79d85fabe2d047c77b6f9b5cf0315404d8ef438d6874eaa88c8` / `c2f1d4a6a440722ce277ea6e533f453ed9ddf809e6f13a2109a89b335b41b645`.

## TASK and A0–A6

| Item | Result | Command/evidence |
|---|---|---|
| TASK 1–2 | PASS | Cell-centre Float32 compaction; strict envelope; original retained sequence; unchanged protected source and cache/sample counters. OUT/raw-acceptance.json, final-runtime.diff. |
| TASK 3–4 | PASS | Original capture before production; 61,817-byte fixture; red-first regression; all 2,754 visible multisets match; raw membership/proof acceptance; both ≥15% count gates pass. |
| TASK 5 | PASS | Existing exclusion assertions unchanged and passing; real-lawn parity/counts captured; triangles/cache recorded. |
| A0 | PASS | Read CLAUDE.md and relevant KNOWLEDGE.md (E10/XB6/XB6F); no applicable APPROACH_NX250.md or AGENTS.md exists in this worktree. Six source REQUIRES checked with JS RegExp m against git show pinned BASE, then final. OUT/requires.json, a0.log. Admission markers were checked upstream; no final_gate.log was read or synthesized. |
| A1 | PASS | OUT/census.txt (497 lines) audits base tests, exports, callers and fixture/census/allowlist/snapshot enumeration. Existing gfx_veg_grass/gfx_xb6f_grass own caps, real exclusions and cadence. install.js already passes camera x/z and sampler scene/recs. The existing street world-source list already contains grass.js; no new enumeration is needed. |
| A2 | PASS | Required exact new-test command: base-red.tap exit 1; final.tap exit 0; detached base repeat exit 1. |
| A3 | PASS | Required neighbour command: neighbours-final.tap exit 0, 8 pass / 0 fail / 0 skip / 0 TODO, including E10 after the new test was staged. Assertions and read-only files match BASE hashes. |
| A4 | PASS, base/env diagnostic | Identical bounded software diag on final/base, same port 59090, HPW_QA_EXTRA=&weather=clear: exit 1 on the same 7 local-resource 404 console errors and same missing payload paths; no gameplay invariant failures. Both report tier 1, software renderer. OUT/diag-comparison.json retains exact renderer strings and source SHAs; both owned servers closed. water-final-source.log exit 0, all five destinations reachable. |
| A5 | PASS, all 466 selected files covered; inherited base/env results | Selection inspected first: full=false, 466/1,479 files. The initial 3,600 s run reached its outer deadline during a legacy voice fixture. The final-source rerun preserves the full selection and original assertions, with an external 600 s watchdog per worker. It completed all 243 non-server files and the first 123 server files before the overall deadline interrupted nx111_social. Recovery uses the unmodified selector runTests export, original serial settings and the exact remaining 100-file suffix, including the interrupted file. OUT/selection-coverage-ledger.json accounts for every selected file; no selected file is omitted. The literal result below is the 100-file recovery result, not a fabricated combined count. The external software-only Playwright guard refuses unauthorized native launches without changing assertions. All inherited failures require exact-file final/base comparisons. |
| A6 | PASS | Source contracts, export behavior, syntax, scope, brands and final diff are recorded under OUT; final checks are complete after selector recovery. |

Required command forms (`dl` is the supplied OUT/deadline.mjs helper; all command records include deadline, exit, elapsed time and cwd in OUT/commands.jsonl):

`dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx250_grass_coverage.test.mjs`

`dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_veg_grass.test.mjs tests/gfx_xb6f_grass.test.mjs tests/e10_hermetic_census.test.mjs`

`dl 600 node tools/diag.mjs --port 59090 --quality lite --software`

`dl 180 node --import ./tests/net/register.mjs tools/waterbfs.mjs`

`dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache`

`dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache`

Literal selector result: `TEST_SELECT pass=1025 fail=4 files=100 ms=1206458 skip=3`.

## Provides, scope and remaining checks

All three requested Provides patterns match the final source literally with JS RegExp m, and their behaviors pass. To satisfy the literal `export function createLawnSampler(` pattern, a one-line public export delegates to the original async implementation, renamed buildLawnSampler. The sampling body is byte-identical. Optional arguments and Promise rejection behavior remain compatible; a separate red-first contract run (export-contract-red.tap: 6 pass / 1 fail before the adapter) covers this requirement. The final test on detached BASE (base-red-final-test.tap) has 2 pass / 5 required-feature failures, including original=final count gates and the missing literal export. The 7 final tests pass with zero skip/TODO. Existing real roads/water/footprints/paving assertions are unchanged.

Only the four WRITE_SET paths are staged/changed. No new runtime content key, brand, profile, density setting or external API is added. tools/i18n_js_baseline.json and the named neighbour tests/install.js match their original hashes. Changed-file scans use scanBrandText/brandHits and the validated tools/data/brand_grep_allow.json; final scans have zero hits. The detached base worktree was removed after comparisons (OUT/base-worktree-cleanup.json). OUT/self_review.md maps every TASK and A0–A6 item to command and evidence.

## Selected inherited results and harness evidence

The following exact-file comparisons use detached pinned BASE and unchanged assertions. Values are passed/failed test cases. Each row has both command/exit records, raw output and serialized assertion evidence under OUT/selected-comparisons. Linux-only /proc and prctl fixtures, native-browser cases outside this CPU-only task, existing byte baselines and source-context/build invariants reproduce on BASE. They are base/env outcomes and do not fail this deliverable.

| File | Final pass/fail | BASE pass/fail | Classification |
|---|---:|---:|---|
| server/test/i1a_economy.test.js | 0/1 | 0/1 | base/env |
| server/test/i1e_internal.test.js | 0/1 | 0/1 | base/env |
| server/test/nx140_gateway_seq_fuzz.test.js | 0/3 | 0/3 | base/env |
| server/test/nxzcap_port_room.test.js | 0/1 | 0/1 | base/env |
| server/test/ops_static.test.js | 0/0 (2 skip) | 0/0 (2 skip) | base/env |
| server/test/pg_boot.test.js | 0/0 (1 skip) | 0/0 (1 skip) | base/env |
| tests/gfx_xb5bsl_slices.test.mjs | 12/1 | 12/1 | base/env |
| tests/i18n/nx131_js_scan.test.mjs | 12/1 | 12/1 | base/env |
| tests/j12b_spots.test.mjs | 3/1 | 3/1 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4 | 2/4 | base/env |
| tests/nx87_overlap_fixture_contract.test.mjs | 39/0 | 39/0 | passed on focused rerun |
| tests/pages/build_pages.test.mjs | 0/3 | 0/3 | base/env |
| tests/pages/glb_parts.test.mjs | 9/1 | 9/1 | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 0/3 | 0/3 | base/env |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 0/2 | 0/2 | base/env |
| tests/v2/g9_phone.test.mjs | 2/2 | 2/2 | base/env |
| tests/v2/i1e_activation.test.mjs | 10/1 | 10/1 | base/env |
| tests/v2/nx07_migration_scope.test.mjs | 0/3 | 0/3 | base/env |
| tests/v2/nx41_solo_story_facts.test.mjs | 26/1 | 26/1 | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4 | 2/4 | base/env |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 0/8 | 0/8 | base/env |

Only generated scratch basenames or process IDs are normalized where necessary. The page lifetime comparison preserves every verdict, issue, barrier state, exit and actual/expected assertion while retaining raw timing diagnostics. Original unnormalized comparisons are retained. No assertion, memory ceiling, shared budget, test source or selected file was changed or dropped. OUT/selected-failure-review.json maps all selected failure names to these pairs. The full build test repeat is recorded separately in OUT/build-pages-full-comparison.json.

That full build repeat completed within its 630 s bound on both trees: final 32 pass/2 fail and BASE 32 pass/2 fail, with zero skips. Both failed assertions have identical normalized SHA-256 hashes. Actual elapsed time was 443659 ms final / 419912 ms BASE. This resolves the earlier full-worker resource timeout; the focused catalog cleanup failure in the table occurred identically on both trees, while the full-file catalog cases passed on both.

The recovery's 3 skips are unchanged existing gates: 2 Windows-only PowerShell/ACL cases and 1 PostgreSQL case requiring TEST_DB_URL. Exact named final/BASE comparisons preserve all 3 skip names and reasons (OUT/selected-skips-comparison.json). The new grass test and required neighbours have zero skip/TODO.

NX87 had resource-sensitive failures during the first attempt. The final selector run passed all 39 cases. Three unchanged solo current repeats and a BASE run also passed 39/0/0 each (OUT/nx87-reruns/summary.json); no blanket inheritance waiver is used.

The external software-only browser guard first imported the browser client eagerly; final validation changed the OUT-only guard to a lazy module hook, avoiding that memory footprint in ordinary model workers. Both hardware entry points are checked to reject before allocation (software-guard-lazy-check.log). The NX140 comparison was repeated under that lazy guard and still has the identical BASE memory-ceiling invariant and runtime flags. The generated nx140 scratch directory is the sole normalized difference. No memory limit was raised. The selected native-browser cases were exercised and failed the same authorization guard on final and BASE before a hardware context could start. Software diagnostic evidence is only CPU rendering; it makes no real-GPU claim.

The release-related selected tests use their existing local stub executables and scratch fixtures. No push, deployment, real wrangler invocation, credentials, auth home, paid API, remote payload or asset publication was used. Every owned diagnostic server is closed, and the detached comparison worktree is removed after the last comparison. Source/test feature code was frozen before the feature deadline; subsequent work was validation, OUT harness/evidence and reports.


## NX250 (2026-11-12)

For a cell-cached radial effect, remove a root only beyond the shader radius plus the cell half-diagonal and the specified rounding guard, measured from stored Float32 coordinates. Keep candidate generation/cache policy and the original retained order. Capture real pre-change matrices before editing; compact visible hashes make CI portable while one-time raw membership and triangle-inequality checks cover the continuous cell. Instance/triangle reduction is an engineering count result, without a GPU timing or density decision. KNOWLEDGE.md stays read-only; this lesson is append-ready.

STATUS: GO
