# NX297F report

BASE: `cbacff2939b9d905f01d282035a923207eb60f0d`, captured before any merge.
Branch: `mac/NX297F`. Merge commit: none.

The mandatory `fix/NX297` ref is absent. `git show-ref --verify refs/heads/fix/NX297` and `git rev-parse --verify fix/NX297` both exit 128. The referenced `c4d908953` commit object exists, but the task explicitly requires NO-GO when the named ref is absent. No merge, fetch or ref reconstruction was attempted. Evidence: `precondition.log`.

The named NX297 original spec, input archive and MAC_ATTACH input directory are also absent. Input regular-file admission exits 1; no supplied audit/deadline helpers can be staged or hash-checked. Official A0 inputs/contracts, A2 regressions and reference audits are NOT RUN. A separate read-only check matches all five source requirements against BASE; it does not replace the supplied audit or its log gate. Evidence: `input-status.json`, `a0.log`, `base-source-contracts.json`, `regressions.tap`, `references.log`.

The fixture conflict has two specified resolutions: marker data timestamp `10` to `10.15`, and insertion of the distinct body chunk at `9.5` before later chunks and finish. Neither edit was applied because the required merge must happen first. `nx138.diff` is empty, so the required two-line diff and base-neutral proof are not delivered. Production code, CLI consumers and inherited fixtures remain unchanged.

Failing-first NX297 and edited NX138 BASE control: NOT RUN, counts unavailable. Final NX297/NX138 acceptance: NOT RUN, counts unavailable. The inherited NX297 test was not merged, so the requested regression cannot be re-proved in this round. The corresponding evidence logs explicitly say NOT RUN; they contain no passing test claims.

The supplied primer selector ran once with the pinned BASE, `--run --no-cache --concurrency 1 --test-timeout 900000` and a 2700-second deadline. Plan: 24/1570 files, `full=false`. Run: exit 1, no timeout.

```text
TEST_SELECT pass=434 fail=4 files=24 ms=499217 skip=1
```

All four selected failures are **base/env**, with the same test names and complete normalized assertion messages in bounded exact-file BASE controls. Normalization replaces candidate/control worktree roots and collapses whitespace; the full assertion diff is preserved. There are zero unmatched failures. This report-only selection supplies no NX297 feature coverage.

| Selected failing test | BASE exact-file control | Evidence |
| --- | --- | --- |
| `G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps` | `tests/v2/g16a_ingestion.test.mjs`: 2 pass, 1 fail; exit 1 | `base-controls/g16a.tap` |
| `NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs` | `tests/v2/nx46_so_release_metadata.test.mjs`: 6 pass, 1 fail; exit 1 | `base-controls/nx46.tap` |
| `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD` | `tests/pages/build_pages.test.mjs`: 32 pass, 2 fail; exit 1 | `base-controls/build_pages.tap` |
| `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | Same Pages control; second matching failure | `base-controls/build_pages.tap` |

G16a/NX46 both reject the current `content/v2/so16/art.json` output. The two Pages assertions reject existing source-context findings. All controls finish within their bounds. `base-controls/results.json` and `selected-failure-attribution.json` retain names, counts and complete message comparisons. Production/NX138 and all 24 selected test sources are byte-identical to BASE (`source-identity.json`). The detached BASE worktree was removed after controls.

`tests/v2/fixtures/nxjc/rendered.test.mjs` was not selected; its native skip gate is not applicable (`rendered-skip.txt`). No browser or GPU capture was performed. Every test command unsets CHROME_PATH, PW_PATH, PW_REAL_PATH and NODE_OPTIONS, and uses the job-local TMPDIR. No preload, reaper or refusal hook was added. Before/after selector snapshots and a final control-completion snapshot are recorded; all new after-snapshot PIDs exited normally, with no manual cleanup signals (`env.txt`, `procs-before.txt`, `procs-after.txt`, `procs-final.txt`, `leftover-processes.txt`).

A4 scope/Provides passes for the single changed file, `docs/NX297F_REPORT.md`; brand validation and diff statistics are recorded in `brands.json` and `diff-stat.log`. The evidence copy of this report is identical. `self_review.md` maps the precondition, TASK 1-3, failing-first and A0-A4 to their commands, exits and evidence. Missing precondition, fixture edits, regression proof and audits require NO-GO independently of the matched base/env failures.

Risk: strict per-hop ordering is intended to be proven by synthetic CDP evidence. There is no real capture in this round and no fresh NX297 lifecycle proof in this checkout.

## NX297F (2026-11-13)

Verify the required integration ref and admitted audit inputs before editing dependent fixtures. A commit object alone does not satisfy an explicit branch-merge precondition. Correct impossible fixture chronology without relaxing lifecycle rules, and prove neutrality against the pinned base when the required inputs are available. KNOWLEDGE.md remains read-only.

STATUS: NO-GO: required fix/NX297 ref and NX297 audit inputs are missing
