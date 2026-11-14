# TXP2bFUFU report

Base: `6243080a40a1af9eca0794075b1a1525cc97cb9c`. Branch: `mac/TXP2bFUFU`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/TXP2bFUFU`.

All three file-content preconditions passed before edits. Read `CLAUDE.md` and relevant `KNOWLEDGE.md` guidance. No MAC_ATTACH inputs were supplied.

The two texture census/release assertions now defer only the three existing RG4c `Unresolved binding word` diagnostics: the `drawEffectWord` fill, `wordTexture` banner fill, and forwarding from `wordTexture` into `drawEffectWord`. AST function boundaries and exact call patterns locate their current argument positions; there are no fixed line numbers. Each exception is consumed once. Changed reasons, duplicate findings and every other site remain failures, including new sinks inside either deferred function. Release checks retain all other content errors. The comment `RG4c removes this allow-list` identifies its removal condition.

The added regression replays both actual assertion callbacks with isolated inputs. It accepts the three current classifier findings and an empty result, survives line/column shifts, and rejects duplicates, changed reasons/columns, and real new classifier findings inside both deferred functions and outside them. The register remains the first statement; repository imports remain dynamic.

Before implementing the exception, the pinned base plus only the new regression failed on the three RG4c findings: 0 pass / 1 fail / 0 skipped. Command: `timeout 180 node --test --test-name-pattern='TXP2bFUFU both texture assertions' tests/pages/txp2b_rewrites.test.mjs`. Evidence: `E/evidence/base-regression.log` and `regression-only.patch`. The untouched pinned-base target separately produced 11 pass / 2 fail / 0 skipped (`base-plain.log`).

Both required complete target-file runs passed, with task-owned TMPDIR and a 1800-second timeout per command:

| Command | Pass | Fail | Skipped | Evidence under E/evidence |
| --- | ---: | ---: | ---: | --- |
| `node --test tests/pages/txp2b_rewrites.test.mjs` | 14 | 0 | 0 | `target-plain.log` |
| `node --import ./tests/net/register.mjs --test tests/pages/txp2b_rewrites.test.mjs` | 14 | 0 | 0 | `target-preload.log` |

The new regression also passed alone after the implementation (`regression-plain.log`).

Required selector command: `TMPDIR=/Users/macstudio/hp-world-work/jobs-out/TXP2bFUFU/tmp timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6243080a40a1af9eca0794075b1a1525cc97cb9c --run`.

The selector chose 54/1764 files, `full=no`; 53 executed after its existing Darwin watchdog quarantine. The Mac-wide slot wait completed in 6 ms. Exit 1, with this exact summary (`E/evidence/test-select-run.log`):

```text
TEST_SELECT pass=804 fail=14 files=53 ms=437017 skip=11
```

All 14 target-file tests passed within the selector. All 14 failures elsewhere reproduce on an isolated checkout of the pinned base with matching test names and diagnostics:

| Classification | File | Failures | Matching base condition |
| --- | --- | ---: | --- |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Darwin lacks the Python `prctl` symbol |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor explicitly requires Linux `/proc` and `prctl` |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor refusal and real-startup hold assertion |
| base/env | `tests/pages/build_pages.test.mjs` | 2 | Same pre-existing HEAD release refusals; stub dry-run exits 1 instead of 2 |
| base/env | `tests/tools/tsport_test_select.test.mjs` | 2 | Same inherited Mac job identity / slot-fixture assumptions |

Evidence: `E/evidence/base-core.log`, `base-pages.log`, `base-tsport.log`, and `base-env-comparison.json`. The comparison normalizes only repository prefixes, timestamps, fixture PIDs and lease timing values; all 14 diagnostic comparisons match, with zero new failures. Base tests used existing preinstalled dependency links and the selector's inherited `HPW_TEST_SEM_HELD=1` context.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env; laptop CI reruns it on Linux. No full suite ran. The selected NX125/NX142 files ran their default Node tests; their explicit GPU driver modes are separate entry points. The existing deploy-policy check used `stub_wrangler` and `--dry-run`; no real Wrangler or deployment was invoked.

LOW (not blocking): hud.test.mjs/nq tests pass already (box evidence), as recorded in `docs/TXP2bFU_REPORT.md`.

Write set used: `tests/pages/txp2b_rewrites.test.mjs`, `docs/TXP2bFUFU_REPORT.md`. Incidental: none. `git diff --check` passed. Runtime textures, the label JSON and protected gate tools are byte-identical to the pinned base (`E/evidence/scope-checks.json`). No installs, network fetches, pushes, deployments, server restarts, manual process signals or child agents were used.

RG4c owns both effect-word functions. Remove the temporary allow-list and its temporary regression expectations when RG4c merges; retain `contentText(T, [opts.piece, 'han'])` and the `TypeError('xiangqi_piece')` guard on any future textures conflict. RGBUILD requires `^NOIBO_MERGED RG4c`.

STATUS: GO
