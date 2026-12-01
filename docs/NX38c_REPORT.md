# NX38c — private kite generator output

The isolated-output deliverable passes its complete regression. Production generated modules remain byte-for-byte and mtime-for-mtime unchanged. The canonical J12b obstacle gate remains **red with identical pinned-base drift**; this report does not declare all J12b gates green. E3c2 owns the production-output decision.

Base: `d3dba111c0e439c9604e94d81b1c25e3db48df93`. Branch: `mac/NX38c`. Host: darwin/arm64, Node v24.22.2. `EVIDENCE_DIR=/Users/macstudio/hp-world-work/jobs-out/NX38c/evidence`; `SELECTOR=/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. Implementation completed well before the T+120 freeze. No push, deployment, release, production server restart, download, credential access or child-agent work.

## V1 output contract

NX38_OUTPUT_ROOT: `KITE_GENERATOR_OUTPUT_VERSION = 1`; `generate({write=true,candidatesPath=null,outDir=null}={})`. `outDir` is a filesystem output root. Absolute roots are used directly; relative directories resolve once against the caller's cwd. The generated files are `<outDir>/js/shared/kite_spots.js` and `<outDir>/js/hobby/kite_obst.js`. Both parents are created when needed. All imports and survey-input URLs remain anchored to the original source ROOT. The function changes neither cwd nor module-global ROOT.

Null/omitted roots retain the legacy source locations. `write:false` writes neither generated module and retains existing `candidatesPath` behavior: an explicit relative candidates path is relative to the caller's cwd, independently of `outDir`. Import alone generates nothing. Generated headers, relative imports, formatting and source strings are unchanged.

CLI: `node /absolute/source/tools/gen_kite_spots.mjs --out-dir <directory> [--candidates <path>]`. The entire argument list is validated before generation or candidate writes. Empty, whitespace-only, missing, duplicate, option-valued and unknown options fail. Non-string/non-null API roots and empty strings fail. An explicit private-root failure propagates without falling back to ROOT. A mid-write failure may leave a partial tree only in the caller's output root; tests remove their owned trees safely.

NX38_RESULT_SHAPE: API and CLI retain `{spots,counts,candidates,exclusions}`: the selected spot records, counts by area, total candidate count and exclusion count. No version field is added to the returned JSON. Base and candidate return identical 65 spots, 5,888 candidates and 695 exclusions. The owner's collectible count remains 14.

## Regression and isolation proof

The first code change created `tests/nx38_generator_output.test.mjs` and its own helper. Before implementing `outDir`, that regression ran in a disposable source tree built from immutable `git show <base>:<path>` blobs: the generator's tracked dependency closure, committed exclusion survey and both canonical modules, with only the new test/helper added. Generation exited 0; the test failed because both requested private modules were absent and the disposable source hashes/mtimes changed. No missing survey input was involved. Exact setup/SHA and failing TAP are in `base-setup.json`, `base-negative-status.json`, and `base-negative.tap`.

The final named regression covers real API and CLI generation from another cwd, relative paths containing spaces/#/%, independent concurrent roots, two simultaneous API calls in the same process, unchanged cwd, full candidate-file equality, `write:false`, import-only behavior, legacy defaults in scratch, malformed CLI/API options, a regular-file root, mid-write EISDIR and an injected survey-read exception. Invalid survey decoys in cwd and every private output root prove input URLs are not relocated. A scoped loader resolves only private spots' `./life2.js` to the committed dependency; private modules are never installed into the repo.

Every case hashes the full 28-file read-only input closure before/after and keeps a live 5 ms reader over both canonical modules. Hashes, byte sizes and nanosecond mtimes remain unchanged during successful, concurrent and failing generation. Each test uses mkdtemp descendants; recursive cleanup requires the exact owned absolute root, verifies realpath containment and refuses links. All owned test trees are removed, including partial failures. Child processes have 180 s deadlines; individual new tests have 240 s limits. J12b child calls also have 180 s deadlines.

Mutation controls pass by rejecting deliberately bad behavior: private writes redirected into an isolated source fixture fail the same routing/observer gate; one appended private byte fails A=B; one appended byte in a private copy of the real committed reference fails the same CRLF-only canonical hash comparison. No live source restoration occurs.

J12b changes are limited to roundtrip/import setup: two independent mkdtemp output roots, two real generator executions, A=B and A=each checked-in canonical module, CRLF→LF normalization only, and safe cleanup. All original semantic test bodies, thresholds and legacy radii are exactly unchanged, verified against the pinned base. The generator algorithm and both source-string builders are also exactly unchanged.

## Checks

Commands below ran from the worktree with `TMPDIR=$EVIDENCE_DIR/tmp`. `run_check.mjs` records command, finite deadline, exit status, input snapshots and live canonical observation; its JSON/log evidence accompanies each command.

| Command | Deadline | Result / evidence |
| --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 tests/nx38_generator_output.test.mjs` | 600 s | 8 pass, 0 fail/skip/TODO; `final-nx38.tap`, `final-nx38.json` |
| `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/j12b_spots.test.mjs` | 600 s | 3 semantic passes, 1 identical inherited canonical failure; `candidate-j12b.tap`, `base-j12b.tap` |
| `node "$SELECTOR" --base d3dba111c0e439c9604e94d81b1c25e3db48df93 --json` | 180 s | `full=false`, 31/1,249 files; inspected before both selected runs; `final-selector-plan.log` |
| `node "$SELECTOR" --base d3dba111c0e439c9604e94d81b1c25e3db48df93 --run` | 1,800 s | 280 pass, 19 inherited failures, 10 existing skips; `final-selected.log`, `final-selected.json` |
| `node tools/ci_brand_grep.mjs` | 180 s | 0 hits, 77 allowed, 0 stale; `brand.log` |
| Per-file brand scan of all eight changed files | 180 s | 0 hits; `changed-file-brand.json` |
| `node --check` for changed JS/MJS; `git diff --check`; `git diff --cached --check` | finite wrapper/short checks | Pass; `scope.json` / `self_review.md` |
| `git diff --exit-code "$BASE_SHA" -- js/shared/kite_spots.js js/hobby/kite_obst.js` plus raw SHA256/mtime snapshots | 15 s | Pass; `production-before.json`, `production-after.json` |

Final selector line, verbatim:

```text
TEST_SELECT pass=280 fail=19 files=31 ms=423662 skip=10
```

The earlier selected run is retained too: `TEST_SELECT pass=280 fail=19 files=31 ms=707777 skip=10`. No full suite ran. No new skip/TODO, retry or weakened hash gate was introduced.

## Pinned-base classification

All selected failures are accounted for on the immutable base; the output-routing regression is green on the candidate. The census was also rerun after staging the new files to check its actual tracked inventory.

| Selected files | Identical base failure/content | Evidence / classification |
| --- | --- | --- |
| `tests/j12b_spots.test.mjs` | Same two canonical/generated SHA values in the same named roundtrip test | `base-j12b.tap`, `candidate-j12b.tap`; inherited drift handed to E3c2, gate retained red |
| `tests/e10_hermetic_census.test.mjs` | `tests/npc5/nk1b.test.mjs: host path` | `base-inherited-selected.tap`, `staged-census.log`; base/env |
| `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs` | `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`, including propagated positive-control/export/matrix failures | `base-inherited-selected.tap`; base/env; E10 plus this group total 15 failures |
| `tests/v2/i1e_activation.test.mjs` | Same named grandchild-cleanup test, `ENOENT: no such file or directory, scandir '/proc'` | `base-env-i1e.tap` (10 pass/1 fail); base/env |
| `tests/pages/build_pages.test.mjs` | Same HEAD plan source-context/reference refusals and stub deployment preflight `1 !== 2` | `base-pages.tap`; base/env, 30 pass / 2 identical failures after completing the scratch source export |

The base environment tree is a local shared-object clone with explicit pinned committed source/data paths, no network. `base-env-setup.json` records the SHA, directory and paths; `inherited-source-identity.json` verifies the unchanged tests/tools. The existing I1e cleanup code fails before stopping its own fixture sleepers on this Mac. Only those verified owned sleeper groups were killed after their configured deadlines, allowing the failing test and selector to finish; no test was skipped or repaired. Candidate/base cleanup records are saved separately.

Two scratch setup gaps were corrected before accepting the baseline proofs: the initial J12b tree lacked its dynamic device dependency, and the first Pages export lacked `privacy.html`. Initial setup-failure TAPs are retained. Neither is counted as an inherited product failure. The initial fails-on-base output-routing proof had complete survey inputs and needed no such correction.

## E3c2 canonical drift handoff

Raw-byte SHA256 (all current files are LF, so the comparison hashes agree with these raw hashes):

| File | Checked-in canonical | Base generated = candidate generated |
| --- | --- | --- |
| `js/shared/kite_spots.js` (18,744 B) | `bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389` | `bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389` |
| `js/hobby/kite_obst.js` (27,964 B) | `cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e` | `e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb` |

The first differing raw byte is zero-based offset **25,753**, line 65, ASCII `e` (101) → `k` (107). Spot records have no differing field/byte. Exactly two decoded obstacle cells differ, both for `vuon_hoa_kim_dong_1`:

| Cell index | Azimuth bin | Ring index / outer radius | Canonical encoded / height | Generated encoded / height |
| --- | --- | --- | --- | --- |
| 23 | 1 | 11 / 60 m | 30 / 15 m | 36 / 18 m |
| 47 | 3 | 11 / 60 m | 30 / 15 m | 23 / 11.5 m |

Base and candidate generated bytes and returned JSON are identical. The full per-file hashes, all semantic differences, source-input SHA list, generated private-tree paths and exact commands are in [drift-handoff.json](/Users/macstudio/hp-world-work/jobs-out/NX38c/evidence/drift-handoff.json). E3c2 must review the production geometry/output relationship; identical drift is not treated as evidence that it is harmless. This job does not replace canonical outputs or copy generated drift into fixtures.

Original production mtimes are preserved exactly: spots `1794313351544172259` ns; obstacles `1794313351523832767` ns. `final-nx38.json` records 12,786 live observer samples; the first selected run records 115,502; the final selected run records 69,754 samples. No successful, failed or concurrent run required restoration.

## Contracts and source inputs

The named new regression contains a path/regex table and reads the real files for every Provides/REQUIRES regex verbatim. It also reads both produced modules and checks their actual exports. All match; the same TAP includes functional API/CLI, consumer and mutation cases. Report documentation markers `NX38_OUTPUT_ROOT`, `NX38_RESULT_SHAPE` and `## NX38 (2026-11-10)` are included in that contract table. `contracts-final.json` records the final report/source matches.

The complete 28-file read-only source-input hashes are saved before/after in `source-inputs-28-before.json` and `source-inputs-28-after.json`, including imported data, terrain/clearance code, fish/legacy dependencies and the committed exclusion JSON. They match each other and the pinned base:

| Read-only source input | SHA256 |
| --- | --- |
| `js/boot_session.js` | `a0ac4297b633a4538593b599c22ca40b99406318455a6677c91b1532ecbdbb33` |
| `js/buildings_data.js` | `04f9676033b151270446e80ac33e11848ef40f8e72f66be62ad8f53acce3b117` |
| `js/buildings_real.js` | `6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec` |
| `js/cityx_policy.js` | `d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd` |
| `js/claims.js` | `0f3a521b6572b9bcab7f0e7cb80810a955006a5826a10af65aa7fba646798884` |
| `js/device.js` | `485581036db0983aaf82287e060b5fa997b1e8900b688e4e36cbc70c6a1d745a` |
| `js/game_time.js` | `ffce89da84cecf54b9bb07c4d45365dae6660cfb9559052b515293c910b31aa0` |
| `js/gfx/surfaces/classes.js` | `a6fb79a6ca28285eb62a0c5f9e0152c34415ebf22e33f1f995535a36ce2929c8` |
| `js/gfx/surfaces/ground.js` | `56da95068d9994295e39cdbc70175bbeeec0e785f6dc609e05406914cd24d85b` |
| `js/gfx/surfaces/surface_data.js` | `a2f82d56aa1b98a645647e49dd96e0dd1cc588bf0c7e28f7e0973a86c3d467d8` |
| `js/gfx/surfaces/wet_input.js` | `4e2554ce4c75bf7eb2ec583e31046d7e1581f275a2176ab7fb808fe41dc84c10` |
| `js/gfx/veg/gfx2.js` | `333948c6e0996598cdf92eae021b8754bf0907641fd78065faada41d344fe4b5` |
| `js/graphics_settings.js` | `320a4e4be4c176735eee32b9338af43ffaa4842ddb04b6d6cce17b7a71880565` |
| `js/landmark_polys.js` | `1a8b98450d17f42e202605efd997670275fa637acbbfd59504926f9740534d75` |
| `js/landuse.js` | `dc88661294e179a5e4589a0155c0b13c65aa981f09c950c6e32d763d5f539896` |
| `js/landuse_data.js` | `ec28f46f90285602de52f6c6ff98154bdda8c580185125f2cbd42214b51edb8d` |
| `js/mapdata.js` | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` |
| `js/qagate.js` | `c2d5338d4ce527431b0d25d5454db7cd64ca6fa1a89042dac77a3df551dab3cb` |
| `js/reloadloop.js` | `c60735822cad164da6cf195034488afa8260adc3f11b4ff40e0ba8e570bb56b1` |
| `js/shared/clock.js` | `8b58337f977724044e12b0bdd513aaa2745480c2bff4273770fecc3af7869351` |
| `js/shared/constants.js` | `e566965e6d01a318d309c475aa3d4742ca0af09459863cda73b8264373f098cd` |
| `js/shared/fish_spots.js` | `6eeae5b92d9bc91f43f2ea190663a2b9baea6624a15a1ec70ef73182958f7e4b` |
| `js/shared/life2.js` | `1099c983fbb41be8b23b7fcd9c61a8e008697c9b651e0a9bfcbd0dce7659c3bd` |
| `js/shared/v2/clock.js` | `9929d87c1ef8567bb59307760a92cbad0b18d2e8c6a6dca4890ae8268d46a29c` |
| `js/terrain.js` | `407b30bcb8e10db07556e126d966dcad260d7108292ace617e830c2dacfc5cc1` |
| `js/weather.js` | `0cc93e282e073de3ccfdce3dbb8d38e8febbe4065ba1d29ccf39d1613996c808` |
| `js/xsection.js` | `b720b65994a2ff392bb9d8bb7aa79f8d6f45ef21182924fd14cf80c2d70d6587` |
| `tools/data/kite_spots_exclude.json` | `adf8d3a8ad6bd6780562d9da4d3c5631f7eb76b80ba8f47ec18248a4c879e5a3` |

## Scope and delivery

Exactly eight changed files remain within WRITE_SET: the one implementation file, the J12b roundtrip/import setup, the named regression, four own fixtures and this report. `scope.json` and `self_review.md` contain the diff stat, staged/unstaged and untracked inventory checks. No geometry, survey, production output, gameplay/physics/hold, map/building/hero/transit, package/lockfile or CI/control-plane source changed. No world/render change; diag is inapplicable, and no GPU performance claim is made.

## NX38 (2026-11-10)

Append-ready knowledge notes (KNOWLEDGE.md remains read-only):

- Generator output ABI v1 accepts `outDir` / `--out-dir`; relative output roots and candidates paths use caller cwd independently, while all read-only inputs stay anchored to source ROOT. Legacy null/omitted defaults retain content and locations; import alone and `write:false` do not generate modules.
- J12b determinism checks use two independent mkdtemp roots, compare A=B and A=canonical with CRLF-only normalization, and never restore live generated files. Canonical hashes and mtimes can be watched continuously while concurrent/failing generations run.
- Retain the canonical obstacle drift gate until E3c2 resolves its inherited two-cell discrepancy. Site IDs, geometry, survey/clearance/sky/spacing thresholds, polar cells, Activities/Board v1/fish-kite split and the owner's 14 collectibles are unchanged.

STATUS: GO
