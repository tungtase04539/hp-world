# NX300 release metadata readers

BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213`, captured from dispatch HEAD. Branch: `mac/NX300`. Host: native arm64 macOS, Node 24.22.2. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX300`.

The parser changes meet the static-reader requirements, and the new regression passes 34/34 with zero skips or TODOs. Acceptance is NO-GO because the required 7–40-character ASSETS_SHA limit conflicts with an existing required caller: `tests/v2/nx48_asset_manifest.test.mjs:233` builds a SHA-256 Git repository and expects its 64-character pin to work. The full file passes 54/54 on BASE and fails exactly that case with `i1_manifest_pin_invalid` on the candidate. Preserving that caller requires a pin-width contract change or permission to change the read-only caller/test paths, including `tools/v2/i1_asset_manifest.mjs:120`. No exception or caller edit was added.

The original readers matched raw source, allowing comment/string/regex examples to supply metadata or override a later real declaration. The final implementation tokenizes source without importing or executing the client module. It masks comments and literal bodies, checks a single root const binding directly after const, rejects duplicate bindings/writes and nonstatic initializers, and validates the complete literal or integer product. ASSETS_SHA keeps the old single quotes and exact spacing, with optional export and lowercase ASCII hex pins of length 7–40. GLB_PART_BYTES keeps export, decimal positive safe-integer factors, multiplication and a terminating semicolon; token separators may contain comments. Double quotes, compact SHA assignment and exponent spellings remain rejected. Client values stay `0120be106238e95d8db230ce960061a1defa15ec` and `25165824`.

The write set contains only `tools/asset_urls.mjs`, `tests/pages/nx300_static_pin.test.mjs` and this report. Twelve other public exports are byte-identical, including collectGlbUrls, parseIpRemoved, parseOversize, parseLmReplaces, release bans and splitPlan. Eight explicit protected-file hashes and the full changed-path check preserve the client modules, builders/checkers, shipping manifests and release policy. No runtime route, event, content key, entitlement or generated asset changed. The append-ready lesson is below; KNOWLEDGE.md is read-only.

Verification uses the trusted staged deadline/audit tools. `INPUT=$OUT/input`, `SELECTOR=$INPUT/test_select.mjs`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NX300`, and BASE is the immutable SHA above. A0 captured HEAD before any commit; its exact bootstrap command is recorded in `A0-command.txt`. The tar hash, six regular-file entries and input MANIFEST passed. The staged selector and canonical primer have the identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Provided planning evidence records REL2 merge 259fa45d; dependency admission belongs to the trusted precheck, and no merge marker was generated.

| Gate and exact command | Exit | Result / evidence |
|---|---:|---|
| A0 trusted bootstrap, recorded in A0-command.txt | 0 | tar hash and 6 regular entries; A0-bootstrap.json |
| A0: node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs | 0 | INPUTS_OK NX300; inputs.log |
| A0: node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE" | 0 | REQUIRES 4/4 against BASE; contracts.log |
| A1, detached BASE: node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 --test-reporter=tap tests/pages/nx300_static_pin.test.mjs | 1 | 4/30/0 (34 tests; TODO 0); base-red.tap |
| A2: node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 --test-reporter=tap tests/pages/nx300_static_pin.test.mjs | 0 | 34/0/0 (34 tests; TODO 0); final.tap |
| A2: node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions | 1 | 227/6/0 (233 tests; TODO 0); regressions.tap |
| A2: node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references | 0 | REFERENCES_OK NX300 files=26; references.log |
| A2 extra callers: exact command below | 1 | 134/2/0 (136 tests; TODO 0); extra-regressions.tap |
| A3: node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache | 0 | full=false, 77/1524 selected; test-select-plan.json |
| A3 canonical run: exact command below | 1 | all selected failures retained; test-select.log |
| A4: node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE" | 0 | scope and Provides 2/2; scope-provides.log |
| A4: node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE" | 0 | diff-stat.log |
| A4: node "$INPUT/deadline.mjs" 120 node "$OUT/final_checks.mjs" "$BASE" | 0 | final-checks.json |

Counts are pass/fail/skip. The initial new test was written before production edits. Both mandated behavioral assertions fail on untouched BASE: the comment pin wins over the actual export, and comment-only GLB_PART_BYTES returns 24 instead of null. The final test is byte-identical between BASE and candidate, SHA-256 `5ee3ca948e3f6b769e7bb7852dfd5f17fcf5b744c8bc7a8f66ecf2d0e587113d`; `base-untouched-source.diff` is empty. Failures are assertions, with no setup/import/timeout/skip/TODO substitution. `base-red.initial.tap` retains the first test-first run, and `review-boundary-red.tap` records the additional comma-declarator boundary before its fix. Final source validation is recorded in `final_validation.sh` and `final-validation.exit`.

The extra-caller command, executed under the job guard and owned-fixture supervisor, is:

```sh
node "$INPUT/deadline.mjs" 2400 node "$OUT/run_with_reap.mjs" "$OUT/extra-regressions.tap" node --test --test-concurrency=1 --test-reporter=tap tests/a1_release_guard.test.mjs tests/pages/rel1_headers.test.mjs tests/pages/nx224_git_batch.test.mjs tests/pages/audio_production.test.mjs tests/pages/nx165_publication_recovery.test.mjs tests/pages/nx17_text_context.test.mjs tests/pages/rel2_brand_gate.test.mjs tests/pages/rel2_release_blockers.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx48_asset_manifest.test.mjs
```

The canonical selector command, after inspecting full=false, is:

```sh
node "$INPUT/deadline.mjs" 1800 node "$OUT/run_with_reap.mjs" "$OUT/test-select.log" node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fc37caa1416af6a7da853d462802d1da7e5f7213 --run --no-cache --concurrency 1 --test-timeout 900000
```

```text
TEST_SELECT pass=850 fail=26 files=77 ms=1105075 skip=10
```

All 14 failed selected files have bounded exact-file BASE controls. BASE rows below show whole-file pass/fail counts. The CityX assertion is also imported by NX78, so it appears twice in the selected case list. Same-name failures and their diagnostics are retained in `selected-failure-attribution.json`, `base-controls.json` and the corresponding BASE TAP files. The core Pages failures share 1553 extracted unique source-context diagnostics with BASE, with zero candidate-only or BASE-only entries. NX20 also reproduces its two strict float failures on BASE (24 pass/2 fail); its census check still reports zero misses.

| Failed selected file | BASE pass/fail | BASE exit | Attribution |
|---|---:|---:|---|
| tests/cityx_traffic_data.test.mjs | 10/1 | 1 | identical strict floating-point comparison on this Mac |
| tests/e9_xq_labels.test.mjs | 12/1 | 1 | browser execution prohibited by this job; same explicit policy failure on BASE |
| tests/nx78_cityx_fixture_isolation.test.mjs | 10/2 | 1 | Linux prlimit unavailable, plus the imported road float assertion |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4 | 1 | Linux fixture/supervisor requirements unavailable |
| tests/pages/build_pages.test.mjs | 32/2 | 1 | same existing source-context refusals in plan and publication guard |
| tests/pages/glb_parts.test.mjs | 9/1 | 1 | same existing source-context refusals in the HEAD plan |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 1/3 | 1 | same append-barrier/input lifetime checks and interruption result |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 0/2 | 1 | required native browser observations absent under the job execution restriction |
| tests/v2/g16a_ingestion.test.mjs | 2/1 | 1 | same generated art.json output pin mismatch |
| tests/v2/i1e_activation.test.mjs | 10/1 | 1 | Linux /proc census is absent; assertion failure preserved during owned-child cleanup |
| tests/v2/nx07_migration_scope.test.mjs | 1/2 | 1 | Linux NX75 supervisor explicitly rejects darwin |
| tests/v2/nx46_so_release_metadata.test.mjs | 6/1 | 1 | same generated output pin mismatch |
| tests/v2/nx48_asset_manifest.test.mjs | 54/0 | 0 | introduced: the required 40-character limit rejects the caller fixture with a 64-character pin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4 | 1 | Linux supervisor requirements unavailable |

Every selected failing assertion is listed below; multiplicity preserves repeated imported assertions. The single introduced case is the pin-width conflict. The other cases are classified base/env because the same file and assertion reproduce on this Mac. This classification does not claim a historical CI root cause or that every inherited failure is specific to this OS.

| File | Failed assertion | Occurrences | Classification |
|---|---|---:|---|
| tests/cityx_traffic_data.test.mjs | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | 2 | base/env |
| tests/e9_xq_labels.test.mjs | E9 real-font atlas keeps full-height ink inside .93R with contrast >=7.46 | 1 | base/env |
| tests/nx78_cityx_fixture_isolation.test.mjs | NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation | 1 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 actual original consumer passes inside a three-slot outer environment | 1 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | 1 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | 1 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | 1 | base/env |
| tests/v2/fixtures/nxjc/rendered.test.mjs | NXJc native origin Start remains reachable with the production stylesheet cascade | 1 | base/env |
| tests/v2/fixtures/nxjc/rendered.test.mjs | NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions | 1 | base/env |
| tests/v2/g16a_ingestion.test.mjs | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | 1 | base/env |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | 1 | base/env |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: migration 220 target accepts current catch-up | 1 | base/env |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: G9r migration 240 target accepts current catch-up | 1 | base/env |
| tests/v2/nx46_so_release_metadata.test.mjs | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | 1 | base/env |
| tests/v2/nx48_asset_manifest.test.mjs | NX48 SHA-256 object-format repositories use their Git blob algorithm | 1 | introduced |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | 1 | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | 1 | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | 1 | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | 1 | base/env |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | 1 | base/env |
| tests/pages/build_pages.test.mjs | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | 1 | base/env |
| tests/pages/glb_parts.test.mjs | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | 1 | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | 1 | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 independent real build outputs clean success, refusal and error siblings | 1 | base/env |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 interruption fails the owned child and reaps descendants before scratch deletion | 1 | base/env |

There are 10 inherited selected skips: the two optional R0 input gates and eight existing image-processing cases without Python/Pillow. Their exact reasons are retained in `selection-skips.json`. Fixed classified/extra batches and the new parser file have zero skips; no assertion, threshold, census row or skip condition was weakened.

The BASE checkout reuses existing preinstalled dependency directories by local symlink (`baseline-dependencies.json`); no packages were installed. The first NX07 control exposed a missing baseline dependency, which was corrected before its final control. `execution_policy.mjs` rejects prohibited browser, external-network and authentication-home actions as failures, without skipping cases. Its browser guard stops execution before a browser process starts. I1e fails on absent Linux /proc and leaves two owned fixture children; `run_with_reap.mjs` records the fixture PID, verifies start time, full ancestry to this session shell and cwd inside this job, then sends positive-PID SIGTERM after the fixture after-hook removes its PID directory. The assertion remains failed. Ownership ledgers and `owned-fixture-cleanup.jsonl` retain the first manual and later automatic cleanup evidence. No foreign process was signalled.

The historical compatibility command is `node "$INPUT/deadline.mjs" 120 node "$OUT/historical_check.mjs" "$BASE"` (exit 0). It checked 44 qualifying source snapshots with 10 distinct pins, including the historical 7-character pins, with zero value changes. Six pre-pin/out-of-contract snapshots are listed separately; these are not skipped unit cases.

A4 validates the existing 60-entry repository allowlist and runs both scanBrandText and brandHits on every changed file. Findings are zero. Twelve untouched public exports and eight protected files match BASE bytes; E10 rules find no host/pinned-Git/attachment input in the new test. The original E10 tests pass 3/3, script hygiene passes 87/87 with no unallowed or stale rows, and NX20 reports zero census misses despite its inherited float failures. New private helper names have no BASE callers (bounded git grep exit 1 for no matches). Scope, Provides, source hashes, changed/untracked paths and final diff statistics are retained in the A4 artifacts. All existing tests, fixtures, callers, runtime files, manifests and policy files stay read-only.

Validation covers source parsers, fixtures and the named caller gates. The readers deliberately accept only their supported static source shapes; they are not a general JavaScript evaluator. No asset-storage fetch, installation or release deployment was required. World/render changes and diag/GPU evidence are N/A. No scene speedup, production browser result or historical CI diagnosis is claimed; selector time is descriptive.

## NX300 (2026-11-12)

Source metadata gates must identify real declarations before interpreting values. Mask comment, string, template and regex contents; preserve offsets where a legacy spelling is part of the caller contract. Require the intended single const declarator and a complete static initializer, then reject ambiguity and unsafe arithmetic without executing the module.

Keep a same-file behavioral red test on the immutable base, static positive fixtures, and exact caller controls. Grammar tightening can reveal a contract conflict: a 40-character pin limit cannot preserve an existing SHA-256 caller that needs 64 characters. Resolve that policy or caller scope before merging; do not hide it with a special case, skip or caller edit outside the allowed write set.

STATUS: NO-GO: required 7..40 pin limit conflicts with the 64-character NX48 caller (tests/v2/nx48_asset_manifest.test.mjs:233)
