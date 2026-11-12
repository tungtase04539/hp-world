# NX128 / NYBb — English port work-loop and container data

Dispatch base: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd` on branch `mac/NYBb`. The attached historical base is not used as the diff target. Archive SHA-256: `7d9b16cab8fdee926fd5e0bfe93cfa8a757048dec517965b934398ed2e4e0d89`; 51 members were checked for the single `NYBb-in` prefix, traversal and unsafe entry types before extraction. All 27 input-manifest entries matched their byte lengths and SHA-256s (`$E/input-hashes.json`). `$ATT` means `$E/input/NYBb-in`.

The generator owns an explicit set of 72 pointer / expected Vietnamese / English entries. It rejects duplicates, unused pointers, changed Vietnamese sources, conflicting pre-existing English and empty English; identical pre-existing English is preserved. Independent negative and already-complete-input probes are in `$E/guard-probes.json` and `$E/synthetic-existing-en-proof.json`. It inserts English immediately after Vietnamese. The real stevedore mount selects the manifest prop through the detached root's document language, with Vietnamese fallback, while preserving the existing index and kg formatting. No unrelated chrome was changed.

## Evidence and verification

| Check | Result |
| --- | --- |
| New regression on dispatch base, plain and registered loader | Both exit 1, 4 pass / 73 fail: 72 individually named missing-English assertions and the real manifest label `1. Bao 25 kg` versus `1. 25 kg sack`. No import/ENOENT failure. The same test source and fixture were used on candidate. Raw command outputs and TAP are `$E/base-{plain,registered}{,-tap}.*`. |
| New regression on candidate, plain and registered loader | Both exit 0, 77/77 pass, 0 skip; raw TAP `$E/final-{plain,registered}.tap`. Includes real detached `mountStevedore`, EN/en-US text and title, VI/unset/non-English parity, missing EN fallback and board non-regression. The plain-mode ESM trace contains no world/device stub imports (`$E/loader-trace.log`). |
| G3 / NX18 / NX21 comparison | Explicit G3a/G3b/G3c/NX18/NX21 batch with `G3A_DESIGN_INPUT=$ATT/generator/design`: base and candidate exit 0, 158/158, no skip, same 158 named outcomes; first failure none on both. The G3a retained-source-pointer assertion ran on both. `$E/{base,final}-port-batch.tap`, `$E/port-outcome-comparison.json`. |
| NX47 already-complete source replay | The selected suite exposed `changed_port_en_source` on synthetic input built from the current data. The guard now validates and preserves matching existing English. `tests/v2/nx47_layout_provenance.test.mjs`: 5/6 before correction, 6/6 afterward; no existing test changed. `$E/nx47-{before,after}-fix.tap`. |
| Scoped source assertion | Only its comparison was replaced; a frozen list contains exactly the 72 permitted EN pointers, an independent assertion checks nonempty strings, and all retained source pointers still compare deeply after removing those additions. `$E/g3a-exception-proof.json`. |
| Content scanner | Base target: 72 `MISSING_EN` findings; candidate: 76 pairs total, zero findings and zero errors, exit 0. `$E/{base,final}-i18n.json`. No listed proper-name substring occurred in the 72 Vietnamese rows; numerical tokens and placeholder multisets match after decimal-comma normalization (`$E/language-check.json`). |
| Generation and preservation | Scratch was seeded from dispatch via `git show`, ran the real generator twice and passed `--check`; candidate then did the same, with both outputs byte-identical across runs and to scratch. Importing each generated ESM agrees with its JSON; deleting only the 72 new EN fields makes the whole candidate equal dispatch, including all original strings, provenance, arrays, schema and game values. All 14 actual source-file/layout hashes match current supplied bytes. `$E/{scratch,candidate}-preservation.json` and generator logs. |
| Pins | Exactly three SENS1 literals and one NX21 literal changed; reversing only those four substitutions restores both original files byte-for-byte. LF-normalized candidate hashes match and NYBe's `cong_trinh` pin is unchanged. `tests/sensitive_sites.test.mjs` exit 0, 9/9. `$E/pin-proof.json`, `$E/pin-hashes.json`. |
| Other baseline translation debt | On this dispatch, read-only scanner checks find 0 missing pairs in `jobs_food.json` and 57 in `jobs_service.json`; the historical approach listed 61 food / 57 service before later merges. Those files are outside NYBb's write set. The JS inventory ratchet also reports the same 14 existing fingerprints on base and candidate: one in `js/lm/index.js` and 13 in `js/phone/house.js` (`$E/nx131-{base,candidate}-scan.json`). `$E/baseline-{food,service}-i18n.json`. |
| Selected tests and audit | The selection guard printed the literal line `TEST_SELECT selection=656 total=1506 full=no` (exit 0). The exact attached `--run --no-cache` command timed out at 1,800 seconds (exit 124) before the server group; the separately required host `--run` also timed out at its 3,600-second bound (exit 124) within the server group. Neither run emitted a final `TEST_SELECT pass=...` line. `$E/test-selection-assert.log`, `$E/test-select.log`, `$E/host-test-select.log`. |

The required attached selector reached its 1,800-second deadline (exit 124) during the `other` group, before the server group, and emitted no final `TEST_SELECT pass=...` line. The separately invoked host selector result is recorded below. On the completed groups, 32 failed assertions in 15 files were replayed on candidate and the pinned base using the same test names, loader mode and CPU-only environment. Exit codes, failed names and first diagnostics match; the NX47 control passes on both. Dynamic NX08 temporary-directory suffixes are normalized only for comparison. Raw TAP and results remain in `$E/replay-{candidate,base}/` and `$E/selected-base-comparison.json`.

| base/env category | Reproduced files and first diagnostic |
| --- | --- |
| CPU-only browser unavailable | `tests/club_form.test.mjs`, `tests/v2/g9_phone.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs`, `tests/v2/nxjdf_talent_consent_layout.test.mjs`: disabled browser module or NX08 owner startup. This unavailability was deliberately imposed for the CPU-only job. |
| Linux process facilities absent on macOS | `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: missing `prctl`, `/proc`, or the resulting supervisor/startup assertion. |
| Existing data/inventory debt | `tests/j12b_spots.test.mjs` reports the same kite-output hash mismatch; `tests/v2/g16a_ingestion.test.mjs` and `tests/v2/nx46_so_release_metadata.test.mjs` report `content/v2/so16/art.json`; `tests/i18n/nx131_js_scan.test.mjs` reports the same inventory ratchet failure and 14 fingerprints. |
| Pages fixture/dependency failures | `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs`: matching build-plan or fixture-lifetime assertions; the 2,179 build-plan diff rows match on base and candidate, including missing selected content (`$E/selected-diagnostic-detail.json`). |

The concrete regression commands were `node "$ATT/run_with_timeout.mjs" 180 node --test tests/i18n/nx128_jobs_port_en.test.mjs` and the same with `--import ./tests/net/register.mjs --test --test-concurrency=1`. Separate `--test-reporter=tap` runs preserve actual TAP for each side and mode. The comparison batch was `node "$ATT/run_with_timeout.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_*.test.mjs tests/v2/g3b_*.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/nx18_port_consumers.test.mjs tests/v2/nx21_port_isolation.test.mjs`, with `G3A_DESIGN_INPUT` set on both sides. The target scanner was `node "$ATT/run_with_timeout.mjs" 120 node tools/check_i18n_content.mjs --root . --files content/v2/jobs_port.json --json`.

Generator SHA-256 at dispatch: `96e169cc748342b1ca2157a70adc036e279cb84df25218b72de45df878fafe48`; candidate: `ffa369487e74d60687ee484d968df35631275eeab1ab2ba1aac9d1fee8742ac7`. Original `SOURCE_MANIFEST.json`: `0dfb0a2281e406d781be53ffebbe075671a7bba6e0bbb2eae8bcb4637964df6f`. Generator outputs and LF pins:

| Output | Bytes | SHA-256 |
| --- | ---: | --- |
| `content/v2/jobs_port.json` | 189219 | `fd9340227e04009969134380543acec928444b7b3b719d380637a623553ccae7` |
| `js/shared/v2/jobs/port/design.js` | 189375 | `b03a51ff0f00a930179315877d5f71ddd08f74328c8fc5e3019f75f2599aa18f` |
| `js/jobs4/port/stevedore.js` (runtime LF pin) | — | `6bfbf3c35c593ebe4b44f847d03758c97e650878df27ba260217d7f7f5374890` |

The following source hashes were checked against the actual attached bytes (`$E/candidate-preservation.json`). Paths are relative to `$ATT/generator/design`.

| Source input | SHA-256 |
| --- | --- |
| `D5/data/minigames.json` | `deae56ac6b557d9494cf93772627805071c85726baa060cfb52368d865b07989` |
| `D5/data/port_props.json` | `a09390f899254dd7c988faf63e2ef418c8ebb628083bbd59838c54d7c3a22557` |
| `D5/data/budgets.json` | `849641a2de5acc474c2102ff522e7fc9f187896f6f276248f2cf34babe016682` |
| `D7/data/vehicles.json` | `de29929b1c91a5ae56ac071225a7194c6d7002e8f87f1c47c9df4e09afda4a0b` |
| `XD1/data/materials_tk.json` | `825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613` |
| `XD1/data/lamps.json` | `3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0` |
| `XD1/data/palettes.json` | `5bd2c034824f11d3538197bad4a1293d8d61a8a2fa7b0bfd4d6ad188a161ef19` |
| `OWNER_DEFAULTS.json` | `b6483ddb3fe260bf17eeee4194c31dc20be27c43ac92ce2cf8d373ef8fcf6f78` |
| `TUNING.json` | `cce635551e3289b8ee3d805ae9f026994bfe657470c6dec4a224d6234c338496` |
| `D5/assets/layouts/boc_xep.svg` | `bd7436ca95ce4201a2794e7c7565e6ad4c5465ca88c64dcddfc32ee1679465dc` |
| `D5/assets/layouts/lai_cau.svg` | `5ad237f39e65410872847b5f9036007e4ba2ee6354259e3242567429ab439d13` |
| `D5/assets/layouts/hoa_tieu.svg` | `8672fb934ea1bb036ecb87c05195fd31a78e4f47d396aafd6e81862bf1e83a81` |
| `D5/assets/layouts/tho_han.svg` | `afde6dfb281a5b3def5eb9f9c3543e68aecd0ddf6c0d5765268b629c5f6cd4f7` |
| `D5/assets/layouts/xe_tai.svg` | `d310408181ed10946bea28e2f094a811b2f2b04ff1ad10f5099ab87e8d185e2b` |

## No runtime consumer

This table concerns the translated data fields, not similarly named hard-coded text or geometry. Bounded searches and matches are in `$E/{port,food,service}-consumers.log`.

| Data field | Evidence / scope |
| --- | --- |
| Port `jobs.*.loop` labels and `groupTasks` labels | Bounded `js/jobs4/port` and `js/shared/v2/jobs/port` searches find no loop-label reader. Group task reads at `ship_shift.js:212`, shared `ship_shift.js:166,346`, and shared `stevedore.js:423` use signal IDs, not the task names. Some port screens have separate hard-coded phase labels. |
| Food job vessels | `js/shared/v2/jobs/food/catalog.js:47-48,56` validates vessels and references. `kitchen_line.js` and `servings.js` use the separate food-look geometry table, not these food-job labels. |
| Food loops for `phu_bep`, `banh_da_cua`, `banh_mi_que`, `tra_da` | No runtime label reader found in the bounded food search. `banh_da_cua` validates/copies `j.loop` into task UI (`js/shared/v2/jobs/food/banh_da_cua.js:21,39`), but its mount reads other UI fields. The nem recipe's loop reader is separate (`js/jobs4/food/nem_cua_be.js:241`). |
| Service loops, prop labels and groupTasks labels | `tools/v2/gen_g6_design.mjs:315-324` projects runtime rule/UI data while dropping source loop and group-task labels and prop prose; bounded service reads consume prop geometry/IDs. |

## Excluded consumer: NX131 follow-up

| Consumer | Existing source / exclusion |
| --- | --- |
| Food dish identity | `js/jobs4/food/hud.js:145` uses Vietnamese dish identity from its look table. |
| Food gauge/stage words | `js/jobs4/food/hud.js:155`, `js/jobs4/food/stages.js:25`, and `js/v2/integration/jobs.js:273` use `jobs_food_look`; this is not the port generator's data. |
| Service frame and guide | `js/jobs4/service/frame.js:11`; `js/jobs4/service/guide.js:56-107` consume Vietnamese names/prose. |
| Service titles | `js/jobs4/service/fishing.js:136`, `market.js:8`, `mechanic.js:11` are hard-coded. |
| Hard-coded chrome | Examples include `Khớp ô`, `Phiếu xếp hàng`, `Cua khỏe`, `Xong ca`, `Đục`; these are outside this patch. `$E/excluded-consumer-grep-fixed.log`. |

## Audit and handoff

The first broad selector attempt was interrupted to confine temporary files to `$E/tmp`. Its next attempt automatically entered the optional `tests/v2/fixtures/nxjc/rendered.test.mjs`, which briefly launched a Metal-backed browser under `acquireGpu` before it was stopped. That launch breached this job's CPU-only limit and did not use the requested game-shot route. It exited; the subsequent selector runs explicitly make browser paths unavailable. The partial log is `$E/test-select-browser-interrupted.log`; no browser or GPU acceptance claim is made. During the subsequent selector, an I1e Linux-oriented cleanup test had already failed and left its two synthetic timer descendants running; only those identified test-owned processes were terminated so the suite could continue (`$E/i1e-owned-process-cleanup.log` and `$E/host-i1e-owned-process-cleanup.log`).

The required audit uses the immutable attached `CONTRACTS.json` (SHA-256 `59c1381defe4fcea33310fedd969caea2bdab93e1fe592226a60716b7650676e`). Its write set omits `tests/v2/g3a_design.test.mjs`, even though the job explicitly authorizes precisely the source-comparison exception in that file. The unmodified audit therefore reports that file in `outsideAllowlist`; the independent comparison against the actual job write set reports no outside files (`$E/audit-contract-discrepancy.json`, `$E/spec-write-set.json`). The input contract was not edited. The audit also checks for a GO report, which deliberately cannot pass while this job is NO-GO. Its changed-file brand scan found no new hits. The orchestrator must supply a corrected immutable contract and rerun the audit; the original failed audit is retained rather than replaced by a modified one.

Final unmodified audit: `node "$ATT/run_with_timeout.mjs" 120 node "$ATT/audit_job.mjs" --base "$BASE" --out "$E/audit.json"` exits 1. The dispatch REQUIRES and two runtime/data Provides pass; the GO-report Provide fails because the report is NO-GO, and the outdated audit allowlist flags the one explicitly permitted test. `newBrandHits` is empty. `$E/audit.json`, `$E/audit.log`.
The host run additionally reported three cases that were not replayed on the pinned base before the edit cutoff: the NX07 unrelated-forward-DDL mutation case exceeded its 115-second test timeout; `server/test/i1a_economy.test.js` failed its durable-reopen case; and `server/test/i1e_internal.test.js` failed its rejected-options/startup-timeout case. Their test names and raw output are in `$E/host-new-failures.json` and `$E/host-test-select.log`. These are **unclassified**, not counted as base/env. The host timeout also leaves the rest of its server group unverified.


For provenance conflicts at merge, the orchestrator should rerun the real G3 generator against this original attached pack on the new base, recompute only the permitted LF pin literals, and rerun the owned regression plus SENS1/NX21 tests. Do not hand-merge generated JSON or freeze stale provenance. This is a DOM-text/data patch; no GPU, visual, performance, deployment, or release claim is made. No scope-resolution marker was emitted. KNOWLEDGE.md remained read-only.

STATUS: NO-GO: audit allowlist omits the authorized G3a exception; both selector runs timed out; CPU-only limit was breached by an automatically launched browser; three host failures remain unclassified.
