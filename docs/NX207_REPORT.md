# NX207 — RNG-3 ring budget options study

The requested study is blocked by a missing required input: NX174 has no measured T0 triangle factor for HLOD ring >= 1. Its T0 measurements apply to ring 0. No option grid or production change was made. This report records the input error so R1 cannot mistake an alternate-scope measurement for the requested evidence.

Pinned base captured before edits: `89dced0250c99877b27c2a7ffe0ed96f4baf15fb`; branch `mac/NX207`. All comparisons use that SHA. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX207`. Native arm64 Mac, pure Node checks only; no browser, GPU, installs, child agents, push, deployment or release.

## Required input and contract results

All ten REQUIRES file expressions match `git show "$BASE":<path>`. Both committed dependency reports end exactly `STATUS: GO`. Their GO statuses describe their own deliverables and do not supply the missing ring-specific factor. Evidence: `requires.txt`, `dependency-provides.json`, `factor-source-evidence.txt`, `input-error.json`.

The mismatch is explicit in the committed inputs:

- `docs/NX174_REPORT.md:5` says T0 simplifies ring 0 by default; T1/T2M simplify rings 1–2 only with QA-authorized `hz=lite2`.
- `js/horizon_policy.js:15` gives T0 one resident ring. Lines 16–17 return `[0]` for T0 and `[1,2]` for flagged T1.
- The T0 before/after observations in `docs/NX174_REPORT.md:94` through line 97 therefore measure ring 0. The C8 row at line 93 is 0 → 0 and cannot define an after/before factor.
- The report does supply a T1 outer-ring measurement at line 81 and flagged view observations at lines 103–107. Those are not T0 measurements. `horizon_simplify.js` exports a version and simplifier, with no exported measured T0 outer-ring factor.

TASK step 2(c) requires a measured after/before factor for ring >= 1 for T0 as well as T1, and says missing/invalid input is an error, never a default. A ring-0 ratio, a guessed ratio, or a factor of 1 would not satisfy that input. The user was asked about the scope discrepancy; no scope correction was received before this report. No substitution was made.

The two REQUIRES_LOG markers are also unverified. A bounded search of the pinned Git history found neither `^NOIBO_MERGED NX186[cFUB0-9]*\s` nor `^NOIBO_MERGED NX174[cFUB0-9]*\s`. Git history is not an authoritative substitute for the host admission log. No `final_gate*.log` exists in this worktree, including ignored files under `phaseD`. NX174 references `/Users/macstudio/hp-world-work/phaseD/final_gate.log`, outside the permitted worktree and named paths; it was not opened. This is an evidence-access gap, not a claim that the host markers do not exist. No marker was synthesized.

`tools/qa/mac/ring_env_probe.mjs:103` exports `toLedgerProfiles`. Calling it on the committed `docs/gfx/ring_env_mac.json` succeeds for T3/T2/T2M/T1/T0. Each converted profile contains 24 synchronized frames and ten complete paired stream samples. The diagnostic copy replaces only environment and stream fields in memory. It is saved under OUT, not as a replacement ledger. Every Apple-derived result is labeled **Apple M5, not phone, not laptop** in `input-validation.json`.

## R1 and Gate C decision record

The complete radius × factor study was not admitted. The following table records the disposition of each requested decision; it makes no claim of a fit or of no fit across an uncomputed range.

| Profile | Current LOD1 radius (m) | Current needCells | Smallest change at c=1 | Smallest change with NX174 | NX186 stream evidence |
|---|---:|---:|---|---|---|
| T3 | 450 | 12 | Not evaluated: required input gate open | NX174 not applicable (T2/T3 unchanged) | Present; Apple M5, not phone, not laptop |
| T2 | 400 | 9 | Not evaluated: required input gate open | NX174 not applicable (T2/T3 unchanged) | Present; Apple M5, not phone, not laptop |
| T2M | 300 | 7 | Not evaluated: required input gate open | T1 flag `hz=lite2`, not default; complete study blocked | Present; Apple M5, not phone, not laptop |
| T1 | 250 | 6 | Not evaluated: required input gate open | Flag `hz=lite2`, not default; complete study blocked | Present; Apple M5, not phone, not laptop |
| T0 | 180 | 4 | Not evaluated: required input gate open | Required ring >= 1 factor missing | Present; Apple M5, not phone, not laptop |

Read-only `deriveRows` diagnostics retain residentCells=0 and fits=false for all five profiles in both the CPU baseline and the Mac environment copy. The CPU ledger retains `environment allocation is a lower bound or unverified` and `incomplete whole-ring evidence`; T1 also retains `incomplete environment probe`. The Mac copy retains `incomplete whole-ring evidence` for every profile. Those errors are quoted in full per row in `input-validation.json`; no ungated capacity was used to open admission. No radius/LOD/share/BUDGET/SHARES, ledger, allocation or geometry evidence was changed.

Gate C still needs phone/laptop XH3 rows, complete current whole-ring/card evidence, and stream timing for any proposed changed configuration. The current NX186 stream samples exist, but measure local CPU transport/decode/build/publish and exclude GPU upload/material compilation (`docs/NX186_REPORT.md:41`). Share recalibration is **not evaluated** and remains a separate reviewed option. No Gate B, Gate C or owner approval is claimed.

## Input SHA-256 pins

Hashes are computed from the pinned base blobs and rechecked against the final working files; all ten remain byte-identical (`input_hashes.json`, `readonly-comparison.json`).

| Input | SHA-256 |
|---|---|
| `docs/NX174_REPORT.md` | `f85f894758c5eac49a47c78d5887a0e1fb28105908bd41eec629dd03ed3079a9` |
| `docs/NX186_REPORT.md` | `fd5f646f9ae791dfd8e7ad7f2e6b8527acc3b4959eaa9ebe853d477e4008dcb8` |
| `docs/gfx/ring_env_mac.json` | `1f0d872d8f9b1c2ab6e385d919a63db89815b0174854f4cfe77c5ac9a6e286f6` |
| `docs/gfx/xb8c1_ledger.json` | `bc4289cd2347fd2e53e32a5ed75ff8e0bec58bbb5e752eb15fa49c6463e29c6c` |
| `js/cityx_policy.js` | `d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd` |
| `js/gfx/budget.js` | `7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461` |
| `js/horizon_policy.js` | `80101e2e06d2d070b5026fd0f8ec350bd47abf977332c5883e838c69e9ba2eba` |
| `tools/gfx/ring_budget.mjs` | `69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea` |
| `tools/gfx/ring_regions.mjs` | `a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1` |
| `tools/qa/mac/ring_env_probe.mjs` | `437956ddc6b81edf63bcb4f749349ed4c212e6a4051108f20971e3e49a39e78c` |

## Validation and commands

Every potentially long command has an outer timeout. No full suite was run. `set -o pipefail` is used for TAP/selector pipelines. The baseline budget check was captured before any edits.

| Acceptance item / command | Result | Evidence under OUT |
|---|---|---|
| A1: `git show "$BASE":<path>` against every REQUIRES expression | 10/10 file expressions pass; both dependency GO endings pass; 2 log requirements unverified | `requires.txt` |
| `toLedgerProfiles` conversion + unchanged `deriveRows` diagnostics | Exit 0; all five profiles and paired stream rows accepted | `input-validation.json` |
| Required NX174 factor validation | Error: no measured T0 ring >= 1 factor | `input-error.json`, `factor-source-evidence.txt` |
| A2: new failing-first regression and final test | Not run: input/contract stop before writing a module or regression; no green/skip claim | `self_review.md` |
| A3: options CLI twice + deterministic output comparison | Not run: required factor missing; no substitute JSON emitted | `self_review.md` |
| A3: `node tools/gfx/ring_budget.mjs --check`, pinned base / final | Exit 1 / 1; stdout and stderr byte-identical | `ring-budget-base.json`, `ring-budget-final.json`, `readonly-comparison.json` |
| A4: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 89dced0250c99877b27c2a7ffe0ed96f4baf15fb --run` | Exit 1; full=false, 22/1443 files, 404 pass, 2 base/env fail, 1 inherited skip | `selection.json`, `test-select.log`, `test-select.exit` |
| A5: diff scope, byte hashes, `scanBrandText`, Provides regexes | Exact one-file WRITE_SET; read-only bytes unchanged; brand scan 0 hits; 0/3 Provides regexes (required FAIL) | `scope.json`, `brand-scan.json`, `provides.json` |

Literal TEST_SELECT line:

```text
TEST_SELECT pass=404 fail=2 files=22 ms=417908 skip=1
```

The selected failures are **base/env**, not NX207 regressions. Only the two failing cases were replayed with `node --test --test-concurrency=1 --test-reporter=spec --test-name-pattern <exact two names> tests/pages/build_pages.test.mjs`. During replay the report was moved into OUT, HEAD remained the pinned base, and `git status --porcelain` was empty. The report was restored in `finally`. The complete failure bodies match, including messages, codes and actual/expected/operator fields; only elapsed time and stack frames were excluded from the comparison. Raw logs are retained.

| Selected case in `tests/pages/build_pages.test.mjs` | Base / selected | Classification |
|---|---|---|
| Line 175: HEAD release plan has no errors | Same assertion and full error payload | base/env |
| Line 449: deploy dry-run reaches the expected refusal exit | Same assertion and full error payload | base/env |

These are inherited release/source-context assertions. The second case runs a local test stub; no real deployment or authentication was performed. Evidence: `base-control-command.json`, `selected-base-control.log`, `selected-base-control.exit`, `selected-failure-blocks.json`, `base-comparison.json`. The sole selected skip is the existing opt-in attachment check in `tests/ring_prep_final_data.test.mjs` (`R0_OV not set`).

The base budget exit 1 is inherited and does not itself cause the NX207 NO-GO. The missing input and unfinished required deliverables cause the NO-GO. No new-module import failure is represented as a successful regression.

## Scope and handoff

Only this report is committed from WRITE_SET. `tools/gfx/ring_options.mjs`, `tests/nx207_ring_options.test.mjs` and `docs/gfx/ring_options.json` remain absent. Their required Provides expressions and behavior cannot pass; this is recorded as a required FAIL. No existing code, dependency, budget, ledger, source report or KNOWLEDGE.md was edited.

To resume the exact contract, supply a committed measured T0 ring >= 1 factor and an admission-log input accessible within the allowed paths. An explicit owner correction permitting the measured T0 ring-0 factor would instead change the requested scope; it must not be inferred from the NX174 GO status.

## NX207 (2026-11-12)

- Kiểm phạm vi ring của số đo trước khi lấy tỷ lệ after/before. NX174 bật T0 ở ring 0; số T1 `hz=lite2` ở ring 1–2 không thể thay số T0 ring >= 1 còn thiếu.
- Báo cáo phụ thuộc kết thúc GO không tự khép hợp đồng đầu vào của việc sau. Khi thiếu số đo bắt buộc, giữ lỗi rõ ràng và không tạo bảng lựa chọn bằng tỷ lệ mặc định.
- Dùng `toLedgerProfiles` do NX186 xuất để chuyển số Metal; giữ nhãn Apple M5, không gọi là điện thoại/laptop. Giữ nguyên lỗi coverage và phân biệt stream hiện có với stream cho cấu hình chưa đo.
- Chỉ đọc log trong phạm vi host cho phép; không lấy Git-history probe làm chứng cứ thay admission log và không tự tạo marker.

STATUS: NO-GO: missing required NX174 T0 ring >= 1 factor; admission-log requirements unverified; study deliverables not produced
