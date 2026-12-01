# TXP2FU — finite-set pins (2026-11-13)

Base: `f3e82085b069b901a3d7742479955adc1f848bf2`. Branch: `mac/TXP2FU`.
Host: macOS arm64, Node v24.22.2. Own gates are Node-only; selected regression tests ran unchanged. No full suite, production changes, GPU claims, child agents, Docker, push or deployment.

The pinned base already special-cases branch/computed classifier acceptance. These two rows now use the existing `accepted(...)` helper, which also checks the real Pages gate. Their titles say the old sink accepts a finite set while the UI twin stays refused. Both `drawUiText` twins retain the exact `UI text sink: source text` refusal. Reassigned/template/escaped/method assertions and titles retain their base behavior.

`tests/pages/fixtures/txp1/refusals.mjs` remains byte-identical to the base. All test code outside the first `sourceInputs` loop remains byte-identical, including the later call-site witness/refusal loop. The diff is restricted to the two WRITE_SET files; no checker or production file changed.

Preconditions passed: five source lines contain `Finite literal set`; `tests/pages/txp2_finite_set.test.mjs` exists. Read `CLAUDE.md`, relevant `KNOWLEDGE.md` guidance, both fixture-consuming loops and the supplied residual attachment (764 rows).

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/TXP2FU/` (`E` below). Commands ran from the worktree with bounded timeouts and `TMPDIR=E/tmp`.

Requested verification:

```sh
node --test --test-concurrency=1 tests/pages/txp1_ui_text.test.mjs tests/pages/txp2_finite_set.test.mjs tests/pages/nx17_text_context.test.mjs tests/pages/nx17f_text_context.test.mjs tests/pages/czp1_source_context.test.mjs tests/ui_text/txp1a_*.test.mjs
```

Result: **235 pass, 0 fail, 0 skip**. The wildcard expands to `tests/ui_text/txp1a_api.test.mjs`. Evidence: `E/required-tests.log`. The changed TXP1 file also passed with `--import ./tests/net/register.mjs`: **81 pass, 0 fail, 0 skip**, in `E/txp1-current-preload.log`.

The new fails-on-base regression is retained in `E/finite_set_gate_regression.test.mjs` to honor the WRITE_SET. Its first statement loads the register; subsequent repo imports are dynamic. It executes the actual registered branch/computed callbacks and observes the real `checkContent` results without changing them, requiring Pages acceptance of the old sink and Pages refusal of its UI twin.

| Regression arm | Pass / fail / skip | Evidence |
| --- | --- | --- |
| Pinned-base test source (`TXP2FU_ARM=base`) | 0 / 2 / 0 | `E/regression-base.log` |
| Candidate, plain Node | 2 / 0 / 0 | `E/regression-current-plain.log` |
| Candidate, `--import ./tests/net/register.mjs` | 2 / 0 / 0 | `E/regression-current-preload.log` |

Both base failures say `drawSign must reach the real Pages checker`: the base callbacks omit that check. The unmodified base TXP1 suite itself passes 81/81 (`E/txp1-base.log`). The new regression establishes the added Pages-gate coverage; runtime behavior was already present on the pinned base.

Regression selector:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f3e82085b069b901a3d7742479955adc1f848bf2 --run
```

```text
TEST_SELECT pass=782 fail=15 files=45 ms=824357 skip=10
```

Selection: **45/1669 files, full=no**. All selected files ran; the full suite was never run. Evidence: `E/test-select.json`, `E/test-select-run.log`.

All 15 failures are **base/env**, reproduced after temporarily restoring the changed paths to the pinned base and verifying a clean checkout. The replay produced 2 pass/7 fail for the registered group and 35 pass/8 fail for the plain group. The candidate test and report were then restored byte-for-byte. `E/base-comparison.log` confirms 15/15 identical failure names, locations, diagnostic heads, assertion values/diffs and native error details; full records are in `E/failure-comparison.json`.

| Existing file | Failures | Matching base diagnostic |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | `ENOENT` scanning Linux `/proc` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python `prctl` symbol unavailable on macOS |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor explicitly requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux host guard and startup-held assertion |
| `tests/pages/build_pages.test.mjs` | 2 | Existing release source-context findings (including `js/act3d/textures.js:41`) and stub deploy-guard exit 1 versus expected 2 |

The `/proc` watchdog errors left an owned fixture subtree stalled in both runs. Cleanup signaled only descendants of this session after fresh PID ancestry and cwd checks; evidence is in `E/selector-ownership.json`, `E/selector-cleanup.log` and `E/base-replay-cleanup.jsonl`. The selected deploy checks used their existing fixture stub; no deployment occurred.

Scope and whitespace checks passed (`E/scope-audit.log`, `git diff --check`). Incidental: none.

STATUS: GO
