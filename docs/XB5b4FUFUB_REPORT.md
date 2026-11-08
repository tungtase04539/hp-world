# XB5b4FUFUB — parked body fit and acceptance report

Scooters and underbones previously changed size at the near/mid LOD switch because each LOD fitted the entire geometry, including mirrors and helmets. The renderer now measures the leaned body before merging accessories and caches one near-derived fit factor per type for every LOD. The body remains inside `PARKED_ENVELOPE`; only mirrors and helmets may protrude by their extent. `fitScale` remains `[fit,fit,fit]`, with no upscaling.

Base: `d0ebfde242291e675eb638c55e9ba38adcb42772`. Implementation: `23c5c439c1072e85deeadf1e8cbad08e09473301`.

The box's first default acceptance run used tag `XB5b4FUFUB` and failed solely because `docs/XB5b4FUFUB_REPORT.md` was missing. The earlier report was outside the repository to honor the original four-file allowlist. The follow-up instruction explicitly requests this missing report; this commit adds it at the default path. The implementation, tests and existing documentation retain their tested bytes.

## Measured behavior

Measurements use actual geometry buffers, unit instance scale, the authored nine-degree lean and both helmets enabled.

| Type | Original fit near / mid | New fit near = mid | Original body-height difference | New body-height difference |
| --- | --- | --- | --- | --- |
| scooter | 0.834314665 / 0.970502969 | 0.917446559 | 16.0309% | 0.25144% |
| underbone | 0.813369298 / 0.970502969 | 0.892182377 | 19.9084% | 0.49412% |

The regressions cover near-first T1, mid/atlas-first T3 and mid-only T0. They check equal factors, no upscaling, actual body heights below the 2% difference limit, body containment and disposal. Existing checks retain uniform proportions, helmet detail limits, source ownership, LOD identity and context restoration. Cache cleanup and geometry accounting distinguish scalar fit entries from owned geometries.

## Validation and evidence

- Baseline contract: 17/17 passed. Both new regressions failed against the original renderer on unequal near/mid factors.
- Candidate command: `node --import ./tests/net/register.mjs --test tests/gfx_xb5b4_contract.test.mjs` — 19/19 passed, zero failures, skips or TODOs.
- Syntax checks for the renderer and contract test, and `git diff --check`, passed.
- The previous selected-test run reported `TEST_SELECT pass=435 fail=3 files=51 ms=583431 skip=17`, with `full=false`. Automatic reruns on the base classified all three failures as preexisting and zero as new. The three files were `tests/e10_hermetic_census.test.mjs`, `tests/gfx_xb2a_provides.test.mjs` and `tests/gfx_xb5b5_contract.test.mjs`; none was changed by this task.
- The previous acceptance check passed with an explicit external report path. That did not satisfy the subsequent default-path check: `/work/evidence/accept/round1.txt` records the `report_missing` failure addressed here.
- Required follow-up command: `node /work/attach/primer/accept_check.mjs --tag XB5b4FUFUB`. Its complete terminal result is retained in `/work/evidence/accept/round2.log`; this invocation uses the default report lookup and includes selected tests and automatic base comparisons.

Implementation evidence is under `/work/evidence/xb5b4fufu/`: `baseline-contract.log`, `regression-before.log`, `contract-first-after.log`, `contract-after.log`, `measurements.json`, `acceptance.json`, `test-select-summary.txt`, `source-hashes.json` and `candidate.patch`. The first candidate test attempt accidentally included T3 atlas-card vertices in body bounds; the corrected test excludes those vertices, and the failed attempt remains in the evidence.

Original scope: `js/gfx/street/parked_render.js`, `tests/gfx_xb5b4_contract.test.mjs`, `docs/gfx/XB5b4_API.md` and the XB5b4FU line in `KNOWLEDGE.md`. The acceptance follow-up adds only this report. Activities tabs, chess Board API v1 and the fishing/kite hold split were not edited.

These are Node geometry and contract checks with the supplied renderer fixture. They do not constitute a new real-GPU art review or a performance measurement. No packages, assets or remote actions were needed.

STATUS: GO — body-fit contract 19/19; zero new failures in the prior selected-test comparison; the requested default-path report is provided, with the follow-up gate recorded in /work/evidence/accept/round2.log.
