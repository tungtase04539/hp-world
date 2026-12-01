# NX207R — Ring budget options study

Base: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`. Branch: `mac/NX207R`. Date: 2026-11-12. Study generation uses pure Node on native arm64 Mac and saved upstream measurements; admission markers checked upstream (DEPS_OK).

All 22 source/profile/factor decisions are **no fit in range** across 330 grid rows. Every provisional capacity and gated resident count is zero. This is the expected valid study result; R1 and Gate C remain closed. Nothing in production changed. No Gate B/C certification or owner approval is claimed.

## Inputs and measured factors

| Input | SHA-256 |
|---|---|
| docs/NX174_REPORT.md | f85f894758c5eac49a47c78d5887a0e1fb28105908bd41eec629dd03ed3079a9 |
| docs/gfx/ring_env_mac.json | 1f0d872d8f9b1c2ab6e385d919a63db89815b0174854f4cfe77c5ac9a6e286f6 |
| docs/gfx/xb8c1_ledger.json | bc4289cd2347fd2e53e32a5ed75ff8e0bec58bbb5e752eb15fa49c6463e29c6c |
| js/gfx/budget.js | 7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461 |
| js/horizon_policy.js | 80101e2e06d2d070b5026fd0f8ec350bd47abf977332c5883e838c69e9ba2eba |
| tools/gfx/ring_budget.mjs | 69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea |
| tools/gfx/ring_regions.mjs | a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1 |

| Factor | Exact ratio | Value | NX174 source lines | Scope |
|---|---|---:|---|---|
| c_T0 | 42,324 / 94,579 | 0.44749892 | 94–97 | T0 ring 0, default ON; exclude empty C8 0 → 0 |
| c_T0max | 1,356 / 2,816 | 0.48153409 | 96 (four views checked) | T0 worst view sensitivity |
| c_T1 | 213,557 / 316,917 | 0.67385782 | 103–107 | PRIMARY for T1/T2M; flag hz=lite2, not default; whole drawn HLOD including unchanged ring 0 |
| c_T1geom | 1,022,780 / 1,894,378 | 0.53990281 | 81 | Optimistic bound: ignores unchanged ring 0; built rings 1–2 only |
| callsFactor | 1 | 1 | 93–97, 103–107 | Before/after calls checked equal; no calls scaling |

The parser locates table labels and the geometry sentence, validates every contributing before/after pair and call count, and records original text with actual 1-based lines. Missing, duplicate, nonnumeric, nonpositive or increasing-factor evidence throws. Ratios retain full precision during the sweep; the decision tables display factors to four decimal places. T2/T3 use c=1 only: NX174 not applicable (T2/T3 unchanged).

## Decisions and remaining budgets

Radii run from ceil(0.5 × current) through current in 10 m steps, adding the exact current value. A candidate decision requires capacityCells ≥ needCells and memoryPass; the largest qualifying radius wins. Stream status and all open evidence errors remain visible. Capacity is labelled **ungated capacity, provisional**; with open errors every decision is labelled **ungated: not a fit**.

Only synchronized frame hlod.tris is multiplied by c in a clone before deriveRows runs. Water, sky, calls, allocation and stream inputs are unchanged. The Mac source replaces only environment and stream via toLedgerProfiles. The saved Mac source is **Apple M5, not phone, not laptop**; no phone/laptop measurements or extrapolated numbers appear here.

### CPU ledger (SwiftShader, provisional)

| Profile / factor | c | Swept m | Need current → minimum | Remaining calls / tris / MiB | Capacity / gated | Decision |
|---|---:|---|---|---|---|---|
| T3 / baseline (primary) | 1 | 225–450 | 12 → 6 | 43 / -793637 / 17.5505 | 0 / 0 | no fit in range |
| T2 / baseline (primary) | 1 | 200–400 | 9 → 4 | 28 / -993637 / -33.6098 | 0 / 0 | no fit in range |
| T2M / baseline | 1 | 150–300 | 7 → 4 | 11 / -269971 / -12.9289 | 0 / 0 | no fit in range |
| T2M / c_T1 (primary) | 0.6739 | 150–300 | 7 → 4 | 11 / -126149.8016 / -12.9289 | 0 / 0 | no fit in range |
| T2M / c_T1geom | 0.5399 | 150–300 | 7 → 4 | 11 / -67078.7202 / -12.9289 | 0 / 0 | no fit in range |
| T1 / baseline | 1 | 125–250 | 6 → 4 | 3 / -349971 / -21.4289 | 0 / 0 | no fit in range |
| T1 / c_T1 (primary) | 0.6739 | 125–250 | 6 → 4 | 3 / -206149.8016 / -21.4289 | 0 / 0 | no fit in range |
| T1 / c_T1geom | 0.5399 | 125–250 | 6 → 4 | 3 / -147078.7202 / -21.4289 | 0 / 0 | no fit in range |
| T0 / baseline | 1 | 90–180 | 4 → 4 | 4 / -247662 / -17.8817 | 0 / 0 | no fit in range |
| T0 / c_T0 (primary) | 0.4475 | 90–180 | 4 → 4 | 4 / -93697.6280 / -17.8817 | 0 / 0 | no fit in range |
| T0 / c_T0max | 0.4815 | 90–180 | 4 → 4 | 4 / -103182.1420 / -17.8817 | 0 / 0 | no fit in range |

Shortfalls below show current radius → minimum swept radius. Bytes include planned shared cards once plus required-cell geometry, minus remaining MiB; displayed values are rounded upward to whole bytes/triangles so a positive shortfall stays visible. Exact numbers are in the JSON.

| Profile / factor | Calls shortfall | Triangle shortfall | Byte shortfall | Binding at current → minimum |
|---|---:|---:|---:|---|
| T3 / baseline (primary) | 17 → 0 | 890297 → 841967 | 1171163719 → 1153233499 | calls, memory, stream, tris → memory, stream, tris |
| T2 / baseline (primary) | 17 → 0 | 1066132 → 1025857 | 1215844100 → 1200902250 | calls, memory, stream, tris → memory, stream, tris |
| T2M / baseline | 17 → 5 | 325537 → 301723 | 323607643 → 314821447 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T2M / c_T1 (primary) | 17 → 5 | 181716 → 157902 | 323607643 → 314821447 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T2M / c_T1geom | 17 → 5 | 122645 → 98831 | 323607643 → 314821447 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T1 / baseline | 21 → 13 | 397599 → 381723 | 113552643 → 107695179 | calls, memory, stream, tris → calls, memory, stream, tris |
| T1 / c_T1 (primary) | 21 → 13 | 253778 → 237902 | 113552643 → 107695179 | calls, memory, stream, tris → calls, memory, stream, tris |
| T1 / c_T1geom | 21 → 13 | 194707 → 178831 | 113552643 → 107695179 | calls, memory, stream, tris → calls, memory, stream, tris |
| T0 / baseline | 0 → 0 | 279194 → 279194 | 103729298 → 103729298 | memory, stream, tris → memory, stream, tris |
| T0 / c_T0 (primary) | 0 → 0 | 125230 → 125230 | 103729298 → 103729298 | memory, stream, tris → memory, stream, tris |
| T0 / c_T0max | 0 → 0 | 134715 → 134715 | 103729298 → 103729298 | memory, stream, tris → memory, stream, tris |

### Mac — Apple M5, not phone, not laptop

| Profile / factor | c | Swept m | Need current → minimum | Remaining calls / tris / MiB | Capacity / gated | Decision |
|---|---:|---|---|---|---|---|
| T3 / baseline (primary) | 1 | 225–450 | 12 → 6 | 43 / -1173459 / -241.3484 | 0 / 0 | no fit in range |
| T2 / baseline (primary) | 1 | 200–400 | 9 → 4 | 28 / -1373459 / -187.4782 | 0 / 0 | no fit in range |
| T2M / baseline | 1 | 150–300 | 7 → 4 | 11 / -269971 / -33.9682 | 0 / 0 | no fit in range |
| T2M / c_T1 (primary) | 0.6739 | 150–300 | 7 → 4 | 11 / -126149.8016 / -33.9682 | 0 / 0 | no fit in range |
| T2M / c_T1geom | 0.5399 | 150–300 | 7 → 4 | 11 / -67078.7202 / -33.9682 | 0 / 0 | no fit in range |
| T1 / baseline | 1 | 125–250 | 6 → 4 | 3 / -349971 / -33.2182 | 0 / 0 | no fit in range |
| T1 / c_T1 (primary) | 0.6739 | 125–250 | 6 → 4 | 3 / -206149.8016 / -33.2182 | 0 / 0 | no fit in range |
| T1 / c_T1geom | 0.5399 | 125–250 | 6 → 4 | 3 / -147078.7202 / -33.2182 | 0 / 0 | no fit in range |
| T0 / baseline | 1 | 90–180 | 4 → 4 | 4 / -247662 / -28.6710 | 0 / 0 | no fit in range |
| T0 / c_T0 (primary) | 0.4475 | 90–180 | 4 → 4 | 4 / -93697.6280 / -28.6710 | 0 / 0 | no fit in range |
| T0 / c_T0max | 0.4815 | 90–180 | 4 → 4 | 4 / -103182.1420 / -28.6710 | 0 / 0 | no fit in range |

Shortfalls below show current radius → minimum swept radius. Bytes include planned shared cards once plus required-cell geometry, minus remaining MiB; displayed values are rounded upward to whole bytes/triangles so a positive shortfall stays visible. Exact numbers are in the JSON.

| Profile / factor | Calls shortfall | Triangle shortfall | Byte shortfall | Binding at current → minimum |
|---|---:|---:|---:|---|
| T3 / baseline (primary) | 17 → 0 | 1270119 → 1221789 | 1442638869 → 1424708649 | calls, memory, stream, tris → memory, stream, tris |
| T2 / baseline (primary) | 17 → 0 | 1445954 → 1405679 | 1377186770 → 1362244920 | calls, memory, stream, tris → memory, stream, tris |
| T2M / baseline | 17 → 5 | 325537 → 301723 | 345668954 → 336882758 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T2M / c_T1 (primary) | 17 → 5 | 181716 → 157902 | 345668954 → 336882758 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T2M / c_T1geom | 17 → 5 | 122645 → 98831 | 345668954 → 336882758 | calls, cityxCap, memory, stream, tris → calls, memory, stream, tris |
| T1 / baseline | 21 → 13 | 397599 → 381723 | 125914626 → 120057162 | calls, memory, stream, tris → calls, memory, stream, tris |
| T1 / c_T1 (primary) | 21 → 13 | 253778 → 237902 | 125914626 → 120057162 | calls, memory, stream, tris → calls, memory, stream, tris |
| T1 / c_T1geom | 21 → 13 | 194707 → 178831 | 125914626 → 120057162 | calls, memory, stream, tris → calls, memory, stream, tris |
| T0 / baseline | 0 → 0 | 279194 → 279194 | 115042705 → 115042705 | memory, stream, tris → memory, stream, tris |
| T0 / c_T0 (primary) | 0 → 0 | 125230 → 125230 | 115042705 → 115042705 | memory, stream, tris → memory, stream, tris |
| T0 / c_T0max | 0 → 0 | 134715 → 134715 | 115042705 → 115042705 | memory, stream, tris → memory, stream, tris |

MemoryPass uses capacityCells × perCell.geometryBytes + sharedCardBytes and requires positive remaining MiB. The byte shortfall independently uses needCells. A memory binding records either failed capacity memoryPass or a positive required-cell byte shortfall. CITYX limits remain 20/12/6/6/4 for T3/T2/T2M/T1/T0; T2M also binds cityxCap at its current 300 m radius. StreamPass comes directly from deriveRows and fails for every recorded configuration; these timings were not remeasured for a changed radius or factor.

CPU T2M at 300 m and c=1 retains −269,971 triangles: shortfall = 7 × 7,938 + 269,971 = **325,537**. Its primary c_T1 still leaves negative triangle allowance. CPU T0 at c_T0 also remains negative. CPU T3 is the only positive remaining memory case (17.5505 MiB), while its shared cards alone require 1,153,706,304 bytes. Radius reductions do not change these recorded environment costs.

## Open evidence, quoted verbatim

| Source / profile | Open errors on every factor and radius | Decision qualification |
|---|---|---|
| cpu / T3 | “environment allocation is a lower bound or unverified”; “incomplete whole-ring evidence” | ungated: not a fit |
| cpu / T2 | “environment allocation is a lower bound or unverified”; “incomplete whole-ring evidence” | ungated: not a fit |
| cpu / T2M | “environment allocation is a lower bound or unverified”; “incomplete whole-ring evidence” | ungated: not a fit |
| cpu / T1 | “incomplete environment probe”; “environment allocation is a lower bound or unverified”; “incomplete whole-ring evidence” | ungated: not a fit |
| cpu / T0 | “environment allocation is a lower bound or unverified”; “incomplete whole-ring evidence” | ungated: not a fit |
| mac / T3 | “incomplete whole-ring evidence” | ungated: not a fit |
| mac / T2 | “incomplete whole-ring evidence” | ungated: not a fit |
| mac / T2M | “incomplete whole-ring evidence” | ungated: not a fit |
| mac / T1 | “incomplete whole-ring evidence” | ungated: not a fit |
| mac / T0 | “incomplete whole-ring evidence” | ungated: not a fit |

## What Gate C still needs

- Phone/laptop XH3 rows from the required devices, with actual profile/tier/GPU tags. Apple measurements cannot supply those rows.
- Complete whole-ring and shared-card evidence, current source coverage and verified environment allocations; CPU T1 also needs a complete environment probe.
- Ten paired stream timing samples for any changed configuration, including its decode/build/publish behavior and the required legacy comparison.
- Owner budget/share recalibration, if pursued: **not evaluated** in this study. BUDGET, SHARES, radii, LOD policy, assets and the production ledger are byte-identical to the base.

## Validation

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX207R`. Every long command has a bounded parent timeout. The full suite was never run. No assertions, existing tests, production files or fixture inventories were changed.

| Check / command | Exit and result | Evidence |
|---|---|---|
| A1: git show BASE:path for all REQUIRES; dependency report endings | 0; 13/13 contracts; NX174 and NX186 both STATUS: GO; admission markers checked upstream (DEPS_OK) | requires.txt |
| A2: node --test --test-concurrency=1 --test-timeout=300000 tests/nx207r_ring_options.test.mjs before module creation | 1; sole failure is ERR_MODULE_NOT_FOUND for ring_options.mjs | base-red.tap; base-red.command.json |
| A2: same command on final code | 0; 12 pass, 0 fail, 0 skip | final.tap; final.command.json |
| A3: node tools/gfx/ring_options.mjs --out docs/gfx/ring_options.json twice | 0; byte-identical; 153,367 bytes, SHA-256 083e8a55994266b00332085308bff40a3f2d8db579b0e4eab7ab18b61125f0a2 | determinism.json; generate.command.json |
| A3: node tools/gfx/ring_budget.mjs --check on base and final | 1 / 1; stdout byte-identical; all seven input hashes unchanged | ring-budget-base.json; ring-budget-final.json; readonly-check.json |
| A4: selector --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache | 0; full=false; 42/1461 files selected | selection.json; selection.command.json |
| A4: selector --run --no-cache with the same pinned base | 1; 553 pass, 14 base/env failures, 12 declared skips, 42 files; full=false | selected-node.log; selected-summary.json; TEST_SELECT.txt |
| A5: changed-file scanBrandText; Provides regexes and exported behavior; diff --check and WRITE_SET audit | 0; four files with zero brand hits; 4/4 Provides; exported behavior covered by all 12 regressions | brands.json; provides.json; final.tap; diff-stat.txt |

Literal final selector line:

```text
TEST_SELECT pass=553 fail=14 files=42 ms=1641372 skip=12
```

Completed selector command (browser settings removed for the declared pure Node scope):

```sh
unset CHROME_PATH
unset PW_PATH
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache
```

The unchanged ring-budget check reports five pre-existing stale fingerprints (sources, geometry, upstream, environment and lod) plus incomplete/unverified evidence. Both exits are 1 and the stdout files match byte-for-byte.

The new regression covers current-radius equality with deriveRows and RING_BUDGET, both monotonic invariants, positive ungated capacity under open evidence, clean synthetic residency and fitting decisions, strict factor parsing and source lines, missing Mac input, read-only SHA-256 preservation, exact stale-output comparison and shortfall/binding arithmetic. Its E10 source scan has zero hits (`test-hygiene.json`).

The first selector attempt inherited CHROME_PATH/PW_PATH and entered an unrelated rendered origin fixture. That attempt was stopped and retained as `selected.log` / `selected-aborted.json`. The completed selection uses the declared pure Node scope by unsetting those two browser settings; the native browser fixture uses its existing environment skip. No browser measurements from validation are used for this study, and no GPU claim is made.

Bounded runs on source files archived from the pinned base reproduce the following failures. The base source snapshot and index tree match the pinned commit; only required source dependencies and existing preinstalled packages are supplied. These are **base/env**, not deliverable failures:

| File | Same failures on base | Cause | Evidence |
|---|---:|---|---|
| tests/e10_hermetic_census.test.mjs | 1 | Existing host-path census hit in tests/npc5/nk1b.test.mjs; the new test has zero hits | base-env.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl symbol unavailable on macOS | base-env.tap |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT while scanning /proc; owned fixture descendants reaped on both arms so Node can finish reporting; assertions and workers preserved | base-i1e-bounded.tap; i1e-cleanup.json |
| tests/v2/nx07_migration_scope.test.mjs | 2 | NX75 supervisor explicitly requires Linux /proc and prctl; unsupported platform darwin | base-nx07.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same startup-held assertion and Linux supervisor requirements | base-nx75.tap |
| tests/pages/build_pages.test.mjs | 2 | Identical production source-context failures; the stub-only dry-run guard receives the same build refusal; 1,544 distinct error strings match | base-pages.tap; base-pages-comparison.json |

All 14 failure names are matched across these six unchanged files; none belongs to the deliverable. Failure names, causes and the bounded replay commands are retained in `base-env-comparison.json` and the corresponding `*.command.json` files. The laptop CI reruns the selection on Linux after merge. R1/Gate C evidence remains open independently of this deliverable status.

## NX207R (2026-11-12)

- Apply a measured factor at the same scope as the ledger: T0 is drawn ring 0; T1/T2M primary evidence is whole drawn HLOD with unchanged ring 0 included. Built outer-ring geometry is only an optimistic sensitivity bound.
- Preserve deriveRows evidence gating and display ungated capacity separately. A valid no-fit study exposes remaining calls, triangles, memory and streaming shortfalls without opening R1 or Gate C.
- Parse evidence by row label and retain source lines; canonical JSON plus input byte hashes makes stale study output detectable.

STATUS: GO
