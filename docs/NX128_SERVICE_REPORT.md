# NX128 — English service work-loop data

The G6 generator now supplies English for the 57 missing service data pairs: 31 loop labels, 23 prop labels, and three group-task labels. This includes the two provisional musician loops. Each insertion is guarded by its JSON pointer and expected Vietnamese source; duplicate, unused, changed, or already translated sources fail generation. Existing service names continue through the real board in unset, Vietnamese, and English modes. These new labels are authoring data, not newly rendered UI.

## Dispatch and input

- Dispatch base: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd` on `mac/NYBd`; initial worktree clean. Execution used native Darwin arm64 and Node v24.22.2, CPU only. Implementation commit: `c77bdf3495f90a2ba839ac80c8a05d753ca75177`. All comparisons below use the dispatch commit, not the local `noibo` ref or the historical attachment base. Host log markers remain the precheck/dependency service's responsibility.
- Attachment archive SHA-256 `77aab7519a06ba1d7f671b7559cbcf6a76a6c43cbc64bcd1c650f83d856aa374` matched its supplied checksum. `tar -tf` and member-type validation found the sole `NYBd-in/` prefix, no traversal or links, and 104 regular-file/directory entries. All 77 `MANIFEST.json` size/hash records matched before use. The extracted pack was not modified; no dependencies were installed.
- SHA-256: original generator `b256327d02840fe2ce8182a6e33985b73fab57249ccc8b4b9498d7afb798a24b`; candidate generator `ae1f13e3f0d941d5e4847c08a780867a4eca8ebce1e64c6b36f0cc26e2c6ca8d`; `SOURCE_INDEX.json` `8c4828f1c54d8531ff6c3820970f0672a75a4a354da0cf67f8a7331a134d7edb`; `SHA256SUMS` `6f3f0dc710386d77f3cb5d39cfb0c98352b1bda49c86051a4fe8f223a5c5366e`; missing-pairs `48cfad2837cd390cc19d4bb2c9332052de9e7df4cd4f7a4888f452265577f6d7`; proper-names `2b3dccdd707f3c59d37e50356107b08b792efd1bf564654a41ea4858afd9fd8c`. Additional input SHA-256 values: `MANIFEST.json` `5a2a332f3d782875f6960c1489dcb902c93cf192f46245c344a5424fa6a8511d`, `D5/data/minigames.json` `7321cc06b2dcc2deea39f207d38e931eea6e0f72a463f911934b91600d673f7c`, and `D5/data/job_props.json` `72dcdd07914f528eb8a851e7de164af6432d8fd0aee81364327bb4af5c15440f`. The generator verifies every supplied SHA256SUMS row, including unused pack files.

## Preservation and provenance

Dispatch outputs were captured with `git show "$BASE:<path>"`; the separate scratch tree was populated from dispatch and generated first with the original generator. That run changed only the three provenance-bearing outputs; all 29 art copies matched dispatch. In the candidate, `node "$ATT/run_with_timeout.mjs" 120 node tools/v2/gen_g6_design.mjs --input "$ATT/generator"` ran twice; the same command with `--check` also ran. All three exited 0 and produced identical hashes for all 32 outputs. Every actual output byte was checked against the reported hash. Evidence: `$E/scratch-generator.log`, `$E/generator-run{1,2}.json`, `$E/generator-check.json`, `$E/output-verification.json`.

The new regression removes exactly the 57 mapped `en` properties and masks only `sources[*].sha256`; the entire resulting service object equals the dispatch object, including old English, Vietnamese, ordering-sensitive rows, tuning, other source fields, and string-array forms. The equivalent fish JSON comparison passes. The scratch and candidate JavaScript outputs were imported: `SERVICE_DESIGN` equals dispatch with only its source hashes masked, and `RIVER_FISH` and `TOUR_ENTRIES` are unchanged. Twenty-nine copied art files are byte-identical to dispatch. No new schema, top-level, source, runtime-projection, or asset keys were added.

All 70 declared source hashes were independently recomputed from the current declared repository/input bytes; metadata and keys stayed fixed. The only three changed hashes in each generated `sources` object are:

| Source | Dispatch hash | Current hash |
| --- | --- | --- |
| `repo:content/v2/so/cong_trinh.json` | `507b7005155e2552a320be5f0c6caaa58c7a3cda5183415a194a65c9bc300e76` | `d3a94bee5271f0b269fd9f3341028e22c691f3a733063422541c337de631db40` |
| `repo:content/v2/so/chuyen_cu.json` | `4de1af7c4f2714c13b96a196623930864118b0a686f7c8c3903e5998ab6445ce` | `ae1bc2ce0143a3b64d6eaa15f9b50b2131824361e1540c52012f8473a14eed82` |
| `repo:js/shared/life2.js` | `1099c983fbb41be8b23b7fcd9c61a8e008697c9b651e0a9bfcbd0dce7659c3bd` | `e2f05bfdfd7b0aa0ea595c8584eccb2c65dc7db77edf779afb2b21a6f374fab4` |

The third drift predates this job. No existing pin literal was changed or required in this service write set. `$E/provenance.json` contains the complete check; `$E/dispatch-inventory.json` and the generator logs contain all output hashes. Candidate `jobs_service.json`, `fish_river.json`, and `design.js` SHA-256 values are respectively `90ddc982419f2e9a40da0db6c89c4eed494975d02997f13688ae43ba8b41b0a2`, `be11fe85d92f7afb85334c06083f0e93ad319f3e0501697d202bd943a9d39f26`, and `78c01911a247a6052e9f7afa0e2d008d535991a53c857f9f975e55b23e918af5`.

## Tests

- The same regression file, SHA-256 `d930c7f970a28acb8ae319357bbf3b61619d43f950baa698a030249796874d22`, ran before implementation and after. Both plain Node and the registered mode returned exit 1 on dispatch: 6 pass, 58 fail, comprising all 57 named missing-pair assertions and the scanner assertion. Neither failed through an import or missing fixture. Candidate runs in both modes returned exit 0: 64 pass, 0 fail, 0 skip. The original commands and explicit TAP-reporter reruns are retained as `$E/base-{plain,register}-tap.log` and `$E/final-{plain,register}.tap`.
- The regression verifies all expected VI/EN values, immediate key order, number and placeholder multisets, exact proper names, and no ordinary accented Vietnamese outside exact names. The 57 source labels contain no listed proper name. Independent controls accept an exact place name, reject a near-name, and reject ordinary Vietnamese both alone and beside the place name (`$E/language-controls.log`). The real `renderBoard` exercises all six existing service names with unset, `vi`, and `en`, comparing the actual title strings to dispatch.
- The required six-file command, with `--import ./tests/net/register.mjs --test --test-concurrency=1`, exited 0: 133 pass, 0 fail, 0 skip (`$E/six-tests.log`). This includes real service mount/cancellation, catch, rare-fish, and photo-host paths. The scoped `check_i18n_content.mjs --root . --files content/v2/jobs_service.json --json` exited 0 with zero findings (`$E/i18n-final.json`); dispatch had 57 missing-EN findings.
- The old NX129 report records a historical schema failure; dispatch now includes the subsequent claim-schema fix `15eeb2d8a`. The current unrelated `tests/v2/content_so.test.mjs` exits 0, 10/10 (`$E/content-so-check.log`). The separate so16 provenance refresh remains with its owner, as noted in that report.

NYBdFU reran the owned regression and scoped content check on the supplied noibo snapshot `758ac72d5f8415b481004572fc9c7f131c500abe` on 2026-11-12, using Linux x64 and Node v24.21.0. Both file-content preconditions passed: the generator contains two `SERVICE_EN` lines, and the initial report ended in `STATUS: NO-GO: ...`. The four production-file SHA-256 values match the candidate values recorded above. Fresh evidence is under `/work/evidence/NYBdFU/` (`precheck.json` and the logs below); `$E` elsewhere refers to the original NYBd evidence.

| Command from repository root | Exit | Fresh result | Evidence under `/work/evidence/NYBdFU/` |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/i18n/nx128_jobs_service_en.test.mjs` | 0 | 64 tests, 64 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `i18n-plain.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx128_jobs_service_en.test.mjs` | 0 | 64 tests, 64 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo | `i18n-register.log` |
| `node tools/check_i18n_content.mjs --root . --files content/v2/jobs_service.json --json` | 0 | `mode: strict`, `ok: true`, 1 scanned file, 90 pairs, `findings: []`, `errors: []` | `i18n-content.json` |

No regression-test defect was found.

## No runtime consumer

The following rows describe the bilingual labels, not whether their containing gameplay models are used. Evidence is the bounded `js/` search in `$E/js-consumer-grep.txt`, `$E/service-projection-readers.txt`, and `$E/port-food-consumers.txt`.

| Data | Evidence and boundary |
| --- | --- |
| Port loop and group-task labels | No renderer reads those translated labels in the port runtime. `js/jobs4/port/ship_shift.js:212` and shared port code use `groupTasks.ca_tau.signals.set` for gameplay signals; that existing string-array data is distinct from the untranslated task labels. |
| Food vessel labels | `js/shared/v2/jobs/food/catalog.js:48` validates the food catalog vessels; the vessel usages in `kitchen_line.js` and `servings.js` use the separate `jobs_food_look` geometry, not these labels. |
| Food loops for `phu_bep`, `banh_da_cua`, `banh_mi_que`, `tra_da` | The bounded search found no renderer for their loop labels; `banh_da_cua` shared task construction copies a loop into UI data, while the mount's rieu stage words come from a different field. The `nem_cua_be` loop reader, shared by `ca_phe`, is a separate existing consumer outside this service job. |
| Service loops, prop labels, group-task labels | `tools/v2/gen_g6_design.mjs:410`–`:425` projects service rows without loops or group tasks and filters prop fields without `vi` or `en`. The bounded service search found prop IDs used for asset acquisition (`photo.js:40`, `guide.js:22`), not label reads. Imported-runtime assertions independently verify this projection. |

## Excluded consumers: NX131 follow-up

| Consumer | Existing boundary |
| --- | --- |
| `js/jobs4/food/hud.js:147` | Vietnamese dish identity. |
| `hud.js:157`, `stages.js:25`, `js/v2/integration/jobs.js:273` | Stage words come from `jobs_food_look`, not these service pairs. |
| `js/jobs4/service/frame.js:11`, `guide.js:56`–`:107` | Frame title and Sổ guide content are still selected in Vietnamese. |
| `js/jobs4/service/fishing.js:136`, `market.js:8`, `mechanic.js:11` | Existing title consumers remain Vietnamese. |
| Hard-coded chrome | Examples include `Khớp ô` and `Phiếu xếp hàng` in port stevedore, `Cua khỏe` in food, and `Xong ca` / `Đục` in service or food UI. These are outside this patch. |

## Selector and audit

The attached selector's `--json --no-cache` and `assert_selection.mjs` both exited 0:

```
TEST_SELECT selection=649 total=1506 full=no
```

The requested serial attached selector was bounded at 1,800 seconds and exited 124 during its server group, before emitting a final `TEST_SELECT` summary (`$E/test-select.log`). The byte-identical named host selector was then run with `--no-cache --concurrency 4` under the same host-rule guard. It completed with exit 1 and this literal result (`$E/test-select-host.log`):

```
TEST_SELECT pass=6882 fail=168 files=649 ms=1633764 skip=17
```

The first four groups' 107 host failures are classified `base/env`: they reproduce on the pinned base with the same diagnostics after normalizing temporary paths, process IDs, and elapsed times; `$E/host-base-env-cases.json` lists them individually. This includes one additional parallel migration timeout reproduced using the same four concurrent files. The two NX83 child TAP pairs also match after normalizing paths and timings (`$E/nx83-*-tap.diff`). Of the 61 server failures, 57 are classified `base/env` because their diagnostics match the pinned-base replay (`$E/base-server-comparison.json`). Two NX112 clean-commit checks passed on the committed candidate (2/2; `$E/nx112-committed.log`). The remaining two were file-level Node/V8 crashes in `server/test/v2_features.test.js` and `server/test/v2_g0b_hooks.test.js`. They did not reproduce on the base in either the 17-file replay or a concurrent four-file replay, and the same four-file retry on the committed candidate also passed: 48/48 in each four-file run (`$E/base-native-neighbors.log`, `$E/candidate-native-neighbors.log`). These historical crashes are retained below with the fresh replay evidence.

NYBdFU ran this exact command three times on noibo plus the report-only working tree, with no extra preload, V8 workaround or `NODE_OPTIONS`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/v2_features.test.js server/test/v2_g0b_hooks.test.js
```

| Replay | Exit | Tests | Pass | Fail / cancelled / skipped / todo | Evidence under `/work/evidence/NYBdFU/` |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 10 | 10 | 0 / 0 / 0 / 0 | `selector-replay-1.log` |
| 2 | 0 | 10 | 10 | 0 / 0 / 0 / 0 | `selector-replay-2.log` |
| 3 | 0 | 10 | 10 | 0 / 0 / 0 / 0 | `selector-replay-3.log` |

Neither native crash reproduced. This supports an intermittent environment failure; it does not establish a repeatable NYBd regression. However, the other task-1 condition, that these tests touch none of the four changed production files, does not hold for transitive imports on this noibo tree. The direct grep for `jobs_service`, `fish_river`, `jobs/service/design` and `gen_g6_design` in the two test files has zero matches. Feature discovery in `v2_features.test.js` nevertheless imports `server/src/game/v2/features/service_jobs.js`, which imports `server/src/game/jobs4/service.js:12`, which imports the changed `js/shared/v2/jobs/service/design.js`. The enabled G0b server also discovers these features. A second path is `features/jobs4.js` → `integration/server.js` → `integration/collection.js:2` → the same generated design. The unchanged net loader substitutes only Three/world/device modules; it does not remove these dependencies. Evidence: `import-grep.txt` and `import-check.json` under `/work/evidence/NYBdFU/`.

Consequently the three green replays satisfy the repeatability check, but the stipulated absence of production-file dependencies is false. The original crashes cannot be conclusively classified as `flaky/env (not caused by NYBd)` under that combined rule, so the report gate remains PARTIAL. There is no candidate-only reproducible crash to compare against the base. The metadata-only hooksPath resolution and process-list display are not blockers.

The original selector runs used an explicit sandbox: no browser, deployment or agent execution, no user-auth-home reads, no external network, and no writes outside `$E`. It blocked host-rule violations rather than claiming those tests passed. The first guarded attempt was stopped to correct dependency-path metadata access. The NX87 and I1e fixture processes/descendants that outlived their bounded cases were terminated as recorded in `$E/selector-interventions.log`. The base replay used a read-only pinned tree with dispatch copies of the four changed production files, linked unchanged tracked files, the existing dependency mount and a link to the unchanged audit tree; credential-like files were excluded.

The original `node "$ATT/run_with_timeout.mjs" 120 node "$ATT/audit_job.mjs" --base "$BASE" --out "$E/audit.json"` returned exit 1. All 10 dispatch REQUIRES passed, `outsideAllowlist` was `[]`, and `newBrandHits` was `[]`; its Provides check failed against the then-NO-GO final status. Evidence: `$E/audit.json`, `$E/audit.log`. This is the historical audit result, not a fresh audit of NYBdFU. The follow-up changes only this report; the generator, generated data and tests are unchanged.

The fresh report-change selector, `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`, selected 23/1542 files and completed with exit 1 (`/work/evidence/NYBdFU/test-select.log`):

```text
TEST_SELECT pass=396 fail=7 files=23 ms=566586 skip=11
```

All seven failures reproduce on the supplied noibo snapshot with an empty `git status`: the original report was restored for the baseline runs, then the candidate report restored afterward. G16a and NX46 each fail the same byte comparison against `content/v2/so16/art.json`; five NX153 cases fail with the same diagnostics, including the unavailable pinned Git object `63f855fcbf65622f42e717c4e9eb816a7bc91f84`. Baseline results are 8 pass / 2 fail in the two v2 files and 12 pass / 5 fail in the telemetry file. All seven failure names and first diagnostic lines match the candidate. These are `base/env` failures, with no new selector failure from NYBdFU. Commands, logs and comparison are in `base-replay.json`, `base-v2-failures.log`, `base-telemetry-failures.log` and `selector-failures-comparison.json` under `/work/evidence/NYBdFU/`. The 11 selector skips remain explicit; no test was added, changed or skipped by this follow-up.

## Merge handoff and lesson

If generated provenance conflicts during integration, the orchestrator should rerun the G6 generator with its attached immutable pack against the new base, recompute any affected permitted pin literals, and rerun the owned tests plus affected SENS1/nx21 tests. Do not hand-merge generated JSON. The important lesson is to compare imported runtime objects and the complete generated data independently: source hashes can legitimately drift while runtime authoring labels are deliberately absent. No frame, guide, fishing, market, mechanic, gameplay number, or chrome was changed. This is DOM/data work; no GPU or deployment claim is made. The earlier hooksPath resolution accessed path metadata only; no hook file was read or executed. The process-list display did not signal the unrelated processes or display credentials. These observations were not repository data/code changes and are not report-gate blockers. The commit uses `git -c core.hooksPath=/dev/null -c commit.gpgsign=false commit`, with the required checks recorded above.

STATUS: PARTIAL: three plain replays pass, but the tests transitively import the changed service design, failing task 1's dependency condition
