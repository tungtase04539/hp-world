# NX164 / NYHd — image budget validation

Execution date: 2026-11-12 (Asia/Ho_Chi_Minh), native arm64 macOS. Pinned base and pre-edit HEAD: `a9ab7297f66d8a42524d3f74d249f181d4e039a6`; branch: `mac/NYHd`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYHd`. The deployment prohibition was asserted before inspection. No spend, cap increase, image API request, caller CLI execution, deployment, push, installation or credential access was performed.

Input archive SHA-256: `900df345aa1ad124737ac117c0c4a35a0d3283a2519169bd5ef5067b578ba72b`; adjacent checksum file SHA-256: `cc787993f595e6af0d9b8d7a49917c46d9c5bce47edddc972a8869a6560a175b`. All archive entries were listed and checked for absolute/traversing paths and links before extraction to `input/NYHd-in` under the evidence directory. No nested evidence archive was unpacked. `context.json` records the initial revision, paths and hashes; the packet verifier checks all 13 manifested files. An unsupported Python extraction option caused an initial setup error; safe manual extraction resolved it before the deployment guard test ran. The guard passes 1/1 with no forbidden sentinel body (`deployment-skip.tap`). The runner's compatibility preload and required deployment skip pattern remain active for every test command.

`createImageBudget({work})` binds six ledger operations to an explicitly supplied root. Construction and import perform no budget filesystem operations; pure `cost` and `ceiling` require no filesystem access. All previous named exports, signatures, prices, arithmetic order, default paths and the cumulative $40 limit remain. Batch, bulk and standard callers and external cap handling are unchanged.

Every row is validated before reservation cancellation and summation. Explicit amounts and token-derived amounts must be finite nonnegative numbers; reserves must be positive. Present invalid usage cannot be hidden by explicit usd or n=0. Diagnostics identify the physical line or API row and field, without including payload values. Invalid JSON, nonobjects, unpriced records, duplicate reserves, orphan/duplicate settlements and nonfinite arithmetic fail closed. Append validates the input and resulting complete ledger before writing. Reserve reads, validates and checks the cap while holding the existing exclusive lock. Matching reserve/settle retries validate the complete ledger and return without another write; conflicting reserve metadata is refused. Multiple result rows remain billable, and a reservation may settle after failure with no image.

The 14 invented census fixture classes reproduce 13 key sets (classes 7/8 share keys). Synthetic per-class contributions are:

| Class | Shape | USD |
|---|---|---:|
| 1 | Legacy usage with timing | 0.031 |
| 2 | Standard reserve | 0.75 outstanding |
| 3 | Legacy reservation result, explicit usd | 0.062 |
| 4 | Matching settled | 0 |
| 5 | Batch reserve | 0.5 outstanding |
| 6 | Batch image | 0.0155 |
| 7 | Legacy finite usage | 0.031 |
| 8 | Legacy usage:null without price | refused |
| 9 | costUsd metadata with valid usage | 0.031 |
| 10 | Batch image with background | 0.0155 |
| 11 | Bulk reserve | 0.25 outstanding |
| 12 | Bulk legacy result | 0.031 |
| 13 | Reference metadata with usage | 0.031 |
| 14 | Summary metadata with usage:null | refused |

The mixed valid ledger, including all matching settlements, totals exactly **0.248 USD**, identical to the original arithmetic on the same synthetic rows. Standard/batch token prices remain 0.031/0.0155 USD for 200 input and 1,000 output tokens. Explicit usd remains authoritative over valid usage; costUsd/actualBilledUsd/reservedUsd do not replace usd or usage. Zero and fractional amounts retain their meaning. Both unpriced classes stay refused.

The regression suite checks negative/string/null/nonfinite amounts, invalid usage even on zero-result or settled rows, multiplication/addition overflow, invalid IDs, duplicate reservation conflicts, settlement ambiguity, serialization changes and reservation-extra overrides. Refusal cases compare complete ledger bytes; malformed ledgers refuse entries, spent, append, reserve and settle without changing those bytes. Invalid API inputs are also checked against a nonexistent owned directory. A 39.5 + 0.5 reservation reaches exactly $40; another 0.000001 is refused unchanged.

Concurrency uses exactly two child processes with IPC barriers: owner confirms the acquired lock; contender acknowledges its ready listener, then confirms refusal; the parent compares unchanged ledger bytes; owner releases; contender retries and replays successfully with one reserve row. Each child has a 12-second kill deadline and is reaped through its close event in finally; the test has a 15-second bound and uses no race sleeps. Callback rejection preserves the original error, releases the lock and permits a subsequent reservation. No stale-lock stealing or owner-process killing was added.

The new test against the untouched pinned module fails 14/14 (`base.tap`, `base.exit`, `base-module-unchanged.diff`). Its first assertion exercises the existing pure `cost({output_tokens:1e308,input_tokens:0})` seam and fails because base returns Infinity; it never invokes a default ledger wrapper. The current focused command, bounded to 180 seconds, passes **16/16, 0 fail, 0 skip** (`final.tap`):

```sh
node "$INPUT/run-deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/ai/nx164_*.test.mjs tests/ai/oa_image_batch.test.mjs
```

Independent pure comparisons against the pinned module pass **72 cost cases and 90 ceiling cases**, including zero, fractional tokens, both rates, five valid dimensions, all three qualities and UTF-8 prompt lengths. Default paths and all three caller files are byte-identical to base (`pricing-and-callers.json`). `host.json` confirms darwin/arm64 and Node v24.22.2. `input-hashes.json` retains hashes for all 14 extracted files; the packet verifies the 13 manifested files.

The requires-phase packet check passes 7/7 contracts (`contracts-requires.log`). The staged review passes all 13 requires/provides checks, scope, append-only knowledge and changed-file brand scan (`contracts-staged-review.log`, `BRAND []`). The selector preview is **full=false, 39/1,390 files**, with no full-suite execution (`selection.json`). The attachment selector completed with exit 1:

```text
TEST_SELECT pass=354 fail=18 files=39 ms=1016197 skip=10
```

Command: `node "$INPUT/run-deadline.mjs" 2400 node "$INPUT/primer/test_select.mjs" --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --run --no-cache --concurrency 1` (`selected-tests.log`). All new budget tests and the existing batch tests pass within that run. The native selector path has the same SHA-256 as the packet copy. Its first required run also completed with `TEST_SELECT pass=354 fail=18 files=39 ms=586426 skip=10` (`native-selected-tests.log`).

The final targeted run, after strengthening the child startup acknowledgment and reaping through close, completed with the same 18 baseline failure names and 7 files (`final-validation.json`, `final-selected-tests.log`):

```text
TEST_SELECT pass=354 fail=18 files=39 ms=517072 skip=10
```

Final command: `python3 "$EVIDENCE/bounded_tests.py" 2450 "$EVIDENCE/final-selected-tests.log" node "$INPUT/run-deadline.mjs" 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --run --no-cache --concurrency 1 --test-timeout 600000`. The final preview again proves full=false. The 600-second file bound does not exclude any test; ordinary deployment exclusions remain the required pattern. Production bytes match the paired baseline recheck's candidate hash, and the final test hash matches the refreshed base-red proof. Focused final TAP remains 16/16 with no skips.

Direct paired rechecks on the candidate and a **pristine pinned base** each produce 49 pass / 18 fail / 0 skip across the 7 failing files. Failure names, source locations and full diagnostic messages match exactly (`base-env-comparison.json`). The base tree and index were verified clean before its run (`base-env-pristine-status.txt`); all four owned files were restored and staged in finally, with exact byte comparisons (`base-env-restored-status.txt`). Under the binding Mac test rule these are **base/env**, with no new deliverable failures:

| File | Failures | Matching baseline cause |
|---|---:|---|
| tests/e10_hermetic_census.test.mjs | 1 | Existing environment-contract omissions in two unrelated tests |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl symbol absent on macOS |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Linux prctl symbol absent on macOS |
| tests/v2/i1e_activation.test.mjs | 1 | Linux /proc unavailable |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor explicitly requires Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux supervisor unavailable, including the held-startup assertion |
| tests/pages/build_pages.test.mjs | 1 | Existing unresolved text-flow diagnostics in the HEAD release plan |

Exact paired commands, exit codes, all 18 failure signatures and the before/after file hashes are retained in `base-env-comparison.json`; TAP is `candidate-env-{register,plain}.tap` and `base-env-{register,plain}.tap`. This verifies baseline ownership without modifying any existing test or widening the allowlist. Final packet/scope/brand evidence is `contracts-final.log`; final diff, clean status, commit metadata and acceptance review are `diff-stat.txt`, `final-status.txt`, `final-commit.json` and `self_review.md`. Only the budget module, the new regression test, this report and the permitted knowledge tail are delivered.

The existing Linux-only smoke test fails on `/proc` and leaves its own timer fixtures alive. Only those two proven descendants of this selector were stopped, allowing the unchanged test run to finish; ownership and cleanup are recorded in `selector-owned-descendants.json` and `selector-fixture-cleanup.json`. Subsequent verification uses a bounded external harness that performs the same cleanup only after the original smoke failure has been recorded. No budget lock owner is inspected or killed, and no test source outside the allowlist is changed.

The required skip pattern `^(?:deploy_pages:|stub.*wrangler.*deploy:)` excludes these three existing tests: `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`; `deploy_pages: cấu hình wrangler cạnh dist + địa chỉ THẬT trong đầu ra wrangler deploy (workers.dev / tên miền riêng)`; `stub wrangler deploy: đọc cấu hình, in địa chỉ workers.dev mà deploy_pages đọc được`. The deployment guard confirms the forbidden bodies do not run. Publication recovery tests remain enabled.

The 10 ordinary environment skips, with exact names retained in `exclusions.json`, are the two attach gates (`attached inputs and recorded CSV hash, when explicitly enabled`, R0_OV unset; `attach-gated full CITYX parity and every input checksum`, R0_ATTACH unset) and eight Python/Pillow cases: `make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force`; `splitTriptych: 3 khung, sai cỡ → lỗi "triptych size"`; `runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy`; `runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed`; `runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json`; `runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub`; `ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối`; `fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped`.

No task-specific browser/GPU or world/render validation is applicable; existing UI checks ran as selected tests. No rendering or performance claim is made, and diag is inapplicable. The reported live unpriced rows remain untouched; this work does not reconcile them or certify any live total.

STATUS: GO
