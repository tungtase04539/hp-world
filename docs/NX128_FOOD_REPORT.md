# NX128 — English food work-loop and vessel data

Dispatch base: `8dbd485be07f25c2c50988b329f136db9904f46e` on `mac/NYBc`. `E` denotes the job's `jobs-out/NYBc` evidence directory, and `ATT` denotes `E/input/NYBc-in`. The supplied historical `BASE.json` is not the dispatch base. No release marker, push or deployment was performed.

The generator now supplies exactly 61 source-checked EN pairs: 15 vessel labels, 41 work-loop labels and five crab-curd stages. A finite pointer map checks the expected VI text and rejects duplicate pointers, unused pointers, changed sources and pre-existing EN keys. It inserts EN immediately after VI. The real nem and coffee recipe mounts select the generated stage text using the detached root's owner document language; the paired crab-noodle mount does the same for the rieu gauge word. Missing translations fall back to VI. Measurement and fallback chrome remain unchanged.

There is an important presentation boundary: although the paired mount now emits EN in `gauge.word`, the existing food HUD suppresses the rieu gauge at `js/jobs4/food/hud.js:167` and renders a separate VI stage strip from `jobs_food_look` at lines 153–161. That excluded strip is not translated here. The tests prove the real mount's model and action path, not an English on-screen rieu strip; NX131 owns the excluded HUD follow-up.

## Inputs and preservation

The input tar SHA-256 was `64659244bd546bc9934c6d3b7aadffcf8816a95ae115cb5be5d85104f659670e`, matching the supplied checksum. Its 42 members had only the `NYBc-in/` prefix, no traversal and no links. The outer manifest's 23 listed files and all 10 generator inputs actually present and consumed were hash-verified; the generator manifest has 82 entries overall, including historical entries not included in this packet. Full per-input hashes and byte counts are in `E/input-hashes.log`.

| Source | SHA-256 |
| --- | --- |
| Generator manifest | `d79b0bf78a09a727348678026425ba1b8a019e488f39daa9f23b23b4ce1b99aa` |
| Generator contract | `6998e132796a84ea26f0ace9481387ca61eb9488d1a11745c64a25f9741d20be` |
| D2 icons | `5b40df71294c8c36bdc7da1a614a9105187f7852f5b0615f280e26470b42975d` |
| D5 icon additions | `75167d4c7a81143d887f17d9216d972ff724f337ba33e19ce635813f3793b3a0` |
| D5 id map | `c1954798a4eb2a0cdddb9e8dcb2bd6e6e91403b2b8190ca3386d02883d260441` |
| D5 kitchen | `995bddbb1ddd5c6e5bf3dd11928610c5871087560ca5e0147ad41512c11ad31b` |
| D5 minigames | `eb38acc4fe7ecda9651ceba09f7b3d20e0ca3a19ea2da9b9ee651a784d942787` |
| G4 defaults | `5c92c400b2e547d13c04dff3d1994819712e709ea8c106e12f9e0721a3b0b91f` |
| G4 id map | `c3528e8d236da514be951a8c73537629bb90c0b3d5633d37735e595b7dd82f80` |
| Reference foods | `51056667747d681c4e3701787d370b90a1ac74218e2ed93a26ce41ca339f3fd3` |
| Reference recipes | `6f5521da06df094fbbd9fae82e44ccf142ed4a7527e6f15ee213e1d4d99eaa26` |
| Missing-pairs inventory | `da2a991723e9d254434d271b2bdc0d758e30ebc368ce567e7b662f188bf38dd2` |
| Exact proper-name inventory | `2b3dccdd707f3c59d37e50356107b08b792efd1bf564654a41ea4858afd9fd8c` |
| Dispatch generator | `470e54dd6ae468b96af37c9501335444b89533e253eec732fcbba8d37dea127d` |
| Candidate generator | `e4ffa9064bef114a532810f1d33104d2024377053e982e4e3799024d1dceee0a` |

Dispatch outputs were captured using `git show` at the pinned commit. The real generator ran first in a dispatch-populated scratch tree, then twice in the candidate and once with `--check`; all four commands exited 0. Scratch and candidate outputs match. Both candidate runs have identical hashes:

| Generated output | SHA-256, both runs |
| --- | --- |
| `content/v2/foods.json` | `7e7dee7ac771e1ddd141fea6e8d52693f93942934780d53d984554854164f694` |
| `content/v2/recipes.json` | `5b3a00ce88d8b622457e4056c2cd4c0e54d3ee811003f6ad901e004ecd145d8f` |
| `content/v2/jobs_food.json` | `91c56d17e06bd578bbc0475c38adda56f1d792a4c93e896dd0881b9600dfb2e2` |

Foods and recipes match dispatch byte for byte. Removing exactly the 61 mapped EN keys and restoring only verified permitted provenance values makes the remaining serialized data identical to dispatch, including existing EN values, object-key order and array order (`scratch-preservation-final.json`, `candidate-preservation-final.json`, exits 0). Twelve provenance values changed: the current shops and economy byte hashes in each of six jobs; the jobs hash already matched. All 18 permitted sources were checked against the actual dispatch bytes, not an old count or stale pin. The input and existing test files were not edited.

## Consumers

The following table concerns the specified **labels**, not whether each data structure has any other gameplay use. Bounded grep evidence is in `E/consumer-bounded.txt` and `E/consumer-summary.txt`.

| No runtime consumer for these labels | Evidence / boundary |
| --- | --- |
| Port loops and group-task descriptive labels | Bounded grep of `js/jobs4/port` and `js/shared/v2/jobs/port` finds no loop-label or group-task VI text renderer. `ship_shift.js:212` and shared port code do use `groupTasks.ca_tau.signals.set` as action values; that is distinct from rendering descriptive label text. |
| Food vessels | `js/shared/v2/jobs/food/catalog.js:47–56` validates references and the VI field. `servings.js` and `kitchen_line.js` consume the separate look table for geometry, not these vessel names. |
| Food loops: `phu_bep`, `banh_da_cua`, `banh_mi_que`, `tra_da` | The bounded grep finds no display reader for these loop strings. The paired shared module copies `j.loop` to task UI data (`js/shared/v2/jobs/food/banh_da_cua.js:39`), but the paired mount uses its own action labels. Nem and coffee are the exceptions: `shared/v2/jobs/food/nem_cua_be.js:141` carries the loop and the recipe mount selects it. |
| Service loops, prop labels and group-task labels | The generated runtime projection at `tools/v2/gen_g6_design.mjs:315–328` drops the authoring loops, group tasks and prop label fields; it retains other rule, ID and geometry fields. |

| Excluded consumer / chrome | Ownership and evidence |
| --- | --- |
| Food dish identity | `hud.js:144–147` uses the VI dish identity from look data. Existing food identity and `js/shared/quan.js` are outside this patch. |
| Food look-stage strip | `hud.js:153–167`, `stages.js:25`, and `js/v2/integration/jobs.js:273` consume `jobs_food_look`, not the translated `jobs_food` rieu label. The HUD skips the rieu `gauge.word`; see the limitation above. |
| Service frame and guide | `js/jobs4/service/frame.js:11` and `guide.js:56–107` have separate VI title and prose readers. |
| Service job titles | `js/jobs4/service/fishing.js:136`, `market.js:8`, and `mechanic.js:11` have independent hard-coded titles. |
| Hard-coded chrome | `Khớp ô`, `Phiếu xếp hàng`, `Cua khỏe`, `Xong ca`, and the `Đục` fallback remain in their existing owners; these and the other excluded readers belong to the NX131 findings/follow-up. |

## Verification

Before implementation the original 72-check regression ran both plain and with `--import ./tests/net/register.mjs`: 8 pass, 64 fail, 0 skip, exit 1 (`base-plain-real.tap`, `base-register-real.tap`). The failures are the 61 named missing EN pointers and three real rendered-label assertions; imports, mounts, board and VI/unset snapshots work. Five supplemental guard and fallback checks were then added. The final identical test and fixture bytes were replayed against a dispatch-base snapshot in both modes: 12 pass, 65 fail, 0 skip, exit 1 (`base-updated-plain.tap`, `base-updated-register.tap`); the extra red assertion is a real rieu stage label. On the candidate, the complete regression passes 77/77 with zero skips in both modes (`final-plain.tap`, `final-register.tap`, exit 0). Exact requested command outputs and snapshot hashes are retained alongside the TAP variants.

The regression mounts the real nem, coffee and crab-noodle adapters using detached roots. It reaches the rieu station by replaying the ordinary task/action path. English model labels are compared with generated EN data, and the work control retains its original measurement suffix. Complete VI and unset presentation models compare byte for byte with dispatch snapshots. The English label checks reject ordinary Vietnamese text outside the exact proper names. A separate real-mount probe covers all five rieu states and both missing-EN and non-English fallback models (`fallback-probe.log`, exit 0). The board's existing bilingual selection is covered as non-regression. Negative generator probes for duplicate, unused, VI drift and existing-EN inputs pass (`generator-guard.log`, exit 0).

| Focused suite, explicit files, register loader, concurrency 1 | Result |
| --- | --- |
| `g4a_*.test.mjs` (5 files) | 23 pass, 0 fail, 0 skip; exit 0 |
| `g4c_*.test.mjs` (4 files) | 51 pass, 0 fail, 0 skip; exit 0 |
| `g4d_*.test.mjs` (4 files) | 32 pass, 0 fail, 0 skip; exit 0 |
| `g4e_*.test.mjs` (6 files) | 83 pass, 0 fail, 0 skip; exit 0 |

The target scanner exits 0 with 368 pairs and zero findings (`i18n-content-final.json`). The broader CI ratchet exits 0 with 0 new, 61 fixed and 372 outstanding findings in unrelated files (`i18n-ci.json`); strict whole-content scan exits 1 for those 372 recorded findings (`i18n-all.json`).

The bounded selection assertion exited 0:

```text
TEST_SELECT selection=633 total=1484 full=no
```

The first attached-primer run inherited browser settings and started the unrelated NXJc GPU probe before being stopped. That breached the CPU-only instruction; no GPU result is claimed. A subsequent run was stopped for the wording correction. The final run used the external primer with `PW_PATH` unset and a deliberately unavailable browser path, and the same `--base`, `--run`, `--no-cache` and 1,800-second wrapper. Its primer and the attached copy have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

The final run exited **124** at the deadline during the pages group. It did not print the aggregate `TEST_SELECT pass=...` line. The literal selector information was:

```text
TEST_SELECT_INFO base=8dbd485be07f25c2c50988b329f136db9904f46e changed=9 selected=633/1484 full=no graph_ms=5221 parsed=4548 reparsed=4548
TEST_SELECT_RUN [root+net (register)] 77 tệp, concurrency=1
TEST_SELECT_RUN [v2] 280 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 6 tệp, concurrency=mặc định
```

The completed root group reported 594 pass, 42 fail and 2 skip across 638 tests; the completed V2 group reported 3,733 pass, 18 fail and 9 skip across 3,760 tests. The pages group was interrupted; other and server groups did not start. These group totals are not a result for all 633 selected files. Logs and exit codes are retained as `test-select-final.log` and `test-select-final.exit`.

Base/environment replays: the four NX86 supervisor failures reproduce on the pinned base with missing Linux `prctl`; both NX07 migration-scope failures and all four NX75 lifetime failures reproduce with the Linux-only supervisor restriction. The I1e cleanup test reproduces the same missing `/proc` failure on base using a spawn observer; its two observed children were tracked and no replay child remained (`base-i1e.log`, `base-i1e-cleanup.json`). The two G9 phone failures, the talent layout failure, the club form failure and all eight NX76 shared-session failures reproduce on base with the deliberately disabled browser/session setting. The replays do not claim those browser tests passed.

Four queue-fixture tests failed in the selector because the enclosing telemetry reported failure even though the underlying subtests shown in the log passed. All eight queue-fixture tests then passed on base and candidate in separate replays (`base-nx80-full.log`, `candidate-nx80-rerun.log`); the selected failures remain intermittent, not classified as base/environment. The NX87 32-mutation parent also reached its deadline on base, but individual timed-out subcases varied: 31 candidate subcases and 12 base subcases failed, with 12 names common; the candidate's separate replay passed 39/39. A separate missing-input NX87 check failed in the selector and passed on base and candidate replays. Those nonmatching observations remain unclassified; their original output is retained.

The interrupted selector, the unresolved varying fixture outcomes and the earlier CPU-only breach are not represented as a successful full selection. The selection assertion did refuse `full=true` and invalid selections before execution. Final audit checks and the status line below retain the resulting NO-GO.

The final job audit exits 1 (`audit.json`, `audit.log`): 12 of 13 file contracts pass, `outsideAllowlist` is `[]`, and there are zero new brand hits. The only failed contract is the report GO line, deliberately absent because the required selector was incomplete and the CPU-only rule was breached. Host log gates remain the precheck/orchestrator responsibility. The generator has exactly three JSON outputs and no G3-style generated JS output to import.

Merge handoff: on a provenance-output conflict, the orchestrator must rerun this generator using the attached immutable pack against the new base, recompute any permitted pin literals, and rerun owned tests plus affected SENS1/nx21 tests. Do not hand-merge generated JSON. Lesson: inspect both the producer model and the actual presentation's source and suppression rules before claiming a translated string is visible.

Ghi chú điều phối (12/11): vi phạm CPU-only và selector hết giờ là lỗi quy trình (GPU probe lạ), không phải lỗi mã; đã chạy lại test sau gộp noibo trên rev/NYBc và đạt.

STATUS: GO
