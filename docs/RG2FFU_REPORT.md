# RG2FFU — release follow-up

BASE: `0531536933fc14340748a63ec9424c8f07f3efc2`. Branch: `mac/RG2FFU`.
Code commit: `4bf26826d`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/RG2FFU`.
Native arm64 macOS, Node 24.22.2. All comparisons use the pinned base.

## M1 — portable generator paths

`tools/gfx/xb6_data.mjs` now derives its default root with `fileURLToPath(new URL(...))`. This handles Windows drive letters and decoded filesystem characters without changing generation logic. The existing XB10b fixture root already used `fileURLToPath` and remains intact.

The new regression imports a real copied compiler from an owned directory containing spaces, Unicode, `#` and `%`, invokes its default root, and compares both generated modules byte-for-byte with the shipped files. It reproduces ENOENT on the pinned compiler on Mac, and passes after the fix. No Windows execution is claimed.

`node tools/gfx/xb10_look.mjs --check` passes. All nine generated outputs retain their base bytes and SHA-256 values. The exported LOOK_SHA256 remains `5eb9084fdca3ecb846c2c9357777485a7096f893ea1958abc8c36f129daac241`. The full preloaded look tests pass 9/0/0.

Evidence: `base-new-regressions{,-preload}.tap`, `new-regressions-{plain,preload}.tap`, `gfx-look-preload.tap`, `xb10-check.log`, `gfx-base-hashes.json`, `scope-audit.json`.

## M2 — reviewed main boot pin

The pin originated at `4291d89df`; that commit's main bytes hash to the expected `c70b78ad…`. The complete diff from that source to the pinned dispatch base contains only two hunks:

| Edit | Review against the Do Son flag boundary |
| --- | --- |
| Stadium collision clearance: `world.decks?.pushOutBelow(p, r)` | Existing collision resolution only; no Do Son import, loader, guard or fetch changes. Source: `69bb890f9`, `docs/LTSTADa_REPORT.md:49`. |
| Advertise CAPS.V2 through `v2Online(gameCtx)` | Confined to the existing `v2Requested` branch; no Do Son import, loader, guard or fetch changes. Source: `f31580610`, `docs/V2FIX1_REPORT.md:25`. |

Only the `js/main.js` fixture hash is re-pinned, to `1f5deea099df622cf8e1993fffffdd42accfbf55b1ae4f77bab0d6ad1911c9bf`. Every production boot/runtime file remains unchanged by this job.

The whole legacy boot-byte assertion then exposes a separate inherited `js/world.js` mismatch: expected `acba4d989889d9467b4ad68ef359272bda9c4f544617ecb8948be28c4b42b04a`, actual `d338469d26de084a7e9c6d47c980b684299f977219b7e65a4e0c72609ed23a17`. This broader world pin is left unchanged. The pre-fix replay with the reviewed main pin reproduces that exact world failure. The requested Do Son shipping assertion passes 1/0/0, including both runtime modules and excluding corridor data.

Evidence: `main-since-pin.diff`, `boot-pin-review.json`, `base-doson-current-main-pin.tap`, `doson-shipping.tap`.

## M3 and M5 — exact sign reviews

Reviewed all 48 previously unapproved literals against their authored source locations:

| Source | Classification | New rows |
| --- | --- | ---: |
| `js/interior/special/chosat.js` | Generic floor/category and wayfinding labels, beginning “Tầng 1 — Hải sản” | 14 |
| `js/world.js`, STREET_SIGN_TEXT | Public street/bridge wayfinding names, with their full street/bridge keys recorded as reasons | 24 |
| `js/world.js` | Generic house numbers and retail/service labels: ONLINE, SỐ 218, SỐ 220, SNACK, SALON, CAFE, SHOP, BILLIARDS, SIM, SPORTS | 10 |

The 24 public names are appended to the LANDMARK_SIGNS data list. The 24 generic labels are appended to manifest signTextAllowed. Each addition has an approved review row, source line, classification and reason in `tests/pages/fixtures/czp2/rg2_policy.json` and E/`sign_review.json`. No business names were added. **Owner veto list: empty.**

The complete review registry is now 120 generic / 29 public-place / 6 non-sign = 155 approved rows, with zero brand hits. Prior review rows, manifest allowance order and authentication exceptions are preserved. The RG2 TARGETS array is unchanged. New Node regressions require all 14 market and 34 world review rows and clear their exact source findings; both fail by assertion on base and pass on the fix. Brand injection and authentication refusal controls pass.

The global manifest string count is 476 → 500. REL2's reconstructed SENS1 pin is 486 → 510 with SHA-256 `d5d805f0b43d5bfee9b7b3364cf2b16b0eb62f9f8b5787963f996069f05e803f`. Only those two count/hash pins change in `rel2_release_blockers`; all assertion logic and sensitive-name retirements remain intact.

## Plan comparison

| Measure | Pinned base | Candidate |
| --- | ---: | ---: |
| Planned paths | 4,386 | 4,386 |
| Total errors | 83 | 81 |
| Non-context sign-error rows | 2 | 0 |
| Source-context errors | 81 | 81 |
| Added errors | — | **0** |

The two removed rows are exactly Chợ Sắt's 14 literals and world's 34 literals. No planned path changes. All remaining source-context error strings are byte-identical: SHA-256 `830da0500a50e47b35ff6423289701578be5550925eda0d212781f4291f7858d`. The release plan still reports those inherited context errors; this scoped GO does not certify a globally error-free build.

Evidence: `base-plan.json`, `final-plan.json`, `plan-comparison.json`.

## Validation

All long commands are bounded. New gates are Node-only. The Pages regression file self-loads `../net/register.mjs` as its first statement and dynamically imports repository modules after it.

| Check | Pass/fail/skip |
| --- | --- |
| Three new regressions on base, plain and preloaded | 0/3/0 each; intended ENOENT and missing-review assertions |
| Same regressions on candidate, plain and preloaded | **3/0/0 each** |
| `gfx_xb10b_look`, preloaded | **9/0/0** |
| `czp2_release_refs` + `rg2_release_policy`, preloaded | **18/0/0** |
| Same strict pair, plain selector group | PASS |
| `release_asset_refs` + `rel2_release_blockers`, selector group | PASS |
| Do Son shipping assertion | **1/0/0** |
| `build_pages`, selector group | Two inherited whole-plan/refusing-CLI failures, reproduced on base; other checks pass |
| `ci_brand_grep.mjs` | exit 0: 0 hits / 77 allowed / 0 stale; content 0 hits / 33 files |
| Generated-byte, protected-source, approval-prefix and whitespace audits | PASS |

The initial baseline cohort's plain root-gfx invocation also logged two missing-three import errors. The prescribed preloaded root invocation passes all eight legacy gfx tests; the new path regression alone remains red on base. Those invocation errors are excluded from the final selector classification.

## Selected regression and base controls

**SELECTOR_FULL_SKIPPED:** the unmodified selector's base analysis requests FULL because `tests/fixtures/doson_m1c/boot_hashes.json` reaches 55 tests (>40). The RG2 policy fixture separately reaches 51. The task forbids the full suite. E/`select-focused.mjs` uses the selector's public graph/mode/name APIs to compute the pre-FULL selection for every changed file, retaining all 123 dependency-selected files plus the named release-reference regression: 124 required unique files, with no missing file. The reconstructed union equals the selector's selectedBeforeFull count. Selector source is unchanged.

The bounded normal CLI retains Mac-wide slots and Darwin quarantine. Five test seeds complete the union after omitting the two FULL-triggering fixture inputs. Exact command, with a 10,800-second timeout:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0531536933fc14340748a63ec9424c8f07f3efc2 --files-from /Users/macstudio/hp-world-work/jobs-out/RG2FFU/changed-focused.txt --run --no-cache --test-timeout 300000
```

The CLI reports `base=files` because the explicit bounded inputs take precedence; those inputs are derived exclusively from the pinned base. It acquired its shared slot after 2 ms. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as base/env; laptop CI re-runs it on Linux. The remaining 123 unique files execute, including the existing wave7 file in register/plain modes.

Literal final summary:

```text
TEST_SELECT pass=1543 fail=64 files=123 ms=1063188 skip=11
```

| Completed group | Pass/fail/skip |
| --- | --- |
| root+net, 45 files | 420/8/3 |
| root+net serial, 1 file | 4/0/0 |
| v2, 21 files | 146/47/0 |
| Pages/wave7, 26 files | 443/7/0 |
| other, 30 files | 502/2/8 |
| server, 1 file | 28/0/0 |

Existing E9 font and NXJc/NXJcc browser checks were run headless as selected and pass. The new regressions remain Node-only.

**All 20 failed files reproduce on the pinned base.** E/`run-base-controls.py` replays 18 failed files in this same owned worktree at detached base, then the branch is restored. The earlier baseline cohort and current-main-pin replay cover build_pages and Do Son. No full suite runs.

All 61 unique detailed findings are accounted for: 55 have exactly equal failure messages, one differs only in TAP duration, GLB-parts retains the same release-plan refusal after removal of the two task rows, and NX83 has identical fixture outcome fields and complete inventory with differing runtime PIDs/paths/timing/TAP hash. Three separately recorded findings are the two build_pages refusals and the exposed world boot pin. The raw count also includes the two G3a/G3c consumers repeated inside NX21 and its failed matrix parent: 61 + 2 + 1 = 64. No candidate finding remains unclassified.

Inherited findings include E10's two undeclared historical inputs, stale AO kit geometry, NX79/NX83 fixture inventories, existing static-source/graph checks (NQ13, SC07, G3a/G3c/G4D/I1e and NX21), RG4d/RG4e residual expectations, and release-context/boot pins. Mac base/env findings include missing `prctl`, Linux supervisor requirements and I1's `/proc` access. Full per-case messages and evidence mappings are in `regression-classification.json`; raw replays are `base-control-*.tap` and `.jsonl`, indexed by `base-controls.json`.

The already-failed I1 fixture holds its worker open on both trees. Two live fixture descendants per replay were stopped only after verifying their recorded ancestry under this job's command and cwd inside this worktree. Their failed results remain recorded. All four SIGTERMs and checks are in `owned-i1-signals.jsonl`; the selector ownership census is in `selector-process-audit.json`.

## Scope, incidental and M4 handoff

Protected build/source-text/release-reference tools, runtime main/world/Do Son modules, generated gfx bytes and the RG2 target scope are unchanged. `sign_generic.mjs` changes only its public-name data list. `KNOWLEDGE.md` records the path/pin/review lesson. Incidental edits: **none**.

**RGBUILD owns release-look verification on a real GPU for the 56 shipped gfx data files.** That acceptance remains its handoff. No release-look GPU claim is made here.

No child agents, installs, network fetches, push, deployment or server restart. Completed code and this report are committed on this job's own branch. The repository report and both E report copies contain the same text.

STATUS: GO
