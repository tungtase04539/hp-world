# NX299 content audit containment

Date: 2026-11-12. BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213`.
Branch: `mac/NX299`. Native arm64 macOS. Evidence: native `jobs-out/NX299/`.

The content auditor now canonicalizes the caller's root and rejects symlinks in
every descendant component used for content discovery, selected JSON files and
the allow policy. Previously an explicit selection or policy could follow a
link outside the root and report success. JSON reads now use a no-follow final
open when supported, verify the descriptor is a regular file, read that
descriptor and close it in a finally block. Optional strict-mode policy absence
is distinguished from a dangling or looping policy link.

Audits with filesystem errors retain structured diagnostics and `ok:false`.
CI comparison remains null when errors prevent a complete comparison, so a
rejected link cannot claim recorded findings as repaired. Ordinary normalization,
sorting, counters, exclusions, finding multisets, Unicode, placeholders and
strict/CI selection behavior retain their existing tests and interfaces.

## Evidence and acceptance

- A0: input tar hash/type validation and manifest verification passed. HEAD equals
  BASE; clean initial worktree. Source REQUIRES passed against BASE. The staged
  selector matches the authorized host primer byte for byte.
- A1: the new test was written before the production edit. The exact command
  exited 1: 8 tests, 1 pass, 7 behavioral failures, 0 skips/TODO. The named first
  assertion fails because the selected symlink returns `ok:true` on BASE.
  `base-source.diff` is empty and `base-regression.sha256` pins the test source.
  `base-red.tap` retains the command output; `base-red-reporter.tap` is an explicit
  TAP reporter replay of the same source and failures.
- A2: the identical new regression passes 8/8, 0 skips/TODO; the two existing
  i18n semantic files pass 25/25. Classified regressions exit 1: 222 tests,
  219 pass, 2 fail, 1 skip. Both failure counts belong to one unchanged NX20
  g5b geometry case and its parent; an exact-file BASE control reproduces the
  same floating-point differences (`base/env`). Reference syntax/source checks
  pass for all 19 classified read-only files.
- A3: the final selector plan includes all three changed files and is
  `full:false`, 44/1524 files. The run exits 1 with 573 pass, 15 fail, 12 skip,
  0 TODO. All 15 selected failures reproduce in 7 exact-file BASE controls,
  including matching complete error messages after normalizing root paths and
  whitespace: `base/env`, zero introduced failures. Browser executable/module
  variables are removed for this CPU-only task to honor the prohibition on
  browser captures. Existing environment skips are recorded without claiming
  coverage.
- A4: scope/Provides, whitespace, unchanged regression hash and brand checks
  pass. All three changed files have zero brand hits using the 60-entry
  validated repository allowlist. The new test has zero E10 census patterns;
  the real E10 and script hygiene regressions pass. Final self-review is retained
  in `self_review.md` under OUT.

Literal selector footer:

```text
TEST_SELECT pass=573 fail=15 files=44 ms=981813 skip=12
```

Commands use `BASE` above, `OUT` as the native output directory, and
`INPUT=$OUT/input`. Each listed timeout wraps the command with
`node "$INPUT/deadline.mjs" <seconds>`. All run from the implementation checkout
except explicitly identified BASE controls.

| Gate | Command after deadline wrapper | Seconds | Exit | Evidence |
| --- | --- | ---: | ---: | --- |
| A0 inputs | `node "$INPUT/audit.mjs" inputs` | 60 | 0 | `inputs.log` |
| A0 REQUIRES | `node "$INPUT/audit.mjs" contracts "$BASE"` | 120 | 0 | `contracts.log` |
| A1 red | `node --test --test-concurrency=1 tests/i18n/nx299_content_containment.test.mjs` | 300 | 1 | `base-red.tap`, `base-red.exit`, `base-source.diff` |
| A2 final | same command as A1 | 300 | 0 | `final.tap`, `final.exit` |
| TAP replay | same test with `--test-reporter=tap` on each source | 300 | BASE 1 / final 0 | `base-red-reporter.tap`, `final-reporter.tap` |
| A2 classified | `node "$INPUT/audit.mjs" regressions` | 2400 | 1, base/env only | `regressions.tap`, `base-nx20.tap` |
| A2 references | `node "$INPUT/audit.mjs" references` | 300 | 0 | `references.log` |
| A2 SPECCHK | `node --test --test-concurrency=1 tests/i18n/nx129_so_facts.test.mjs tests/i18n/nx127_content.test.mjs` | 600 | 0 | `extra-regressions.tap` |
| A3 plan | `node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache` | 180 | 0 | `test-select-plan.json`, `test-select-plan.stderr` |
| A3 run | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000` | 1800 | 1, base/env only | `test-select.log`, `failure-classification.json` |
| A4 scope/Provides | `node "$INPUT/audit.mjs" final "$BASE"` | 120 | 0 | `final-gate.log` |
| A4 diff | `git diff --stat "$BASE"` | 30 | 0 | `diff-stat.log` |
| Additional caller syntax | `node --check tools/qa/a11y_focus.mjs` | 30 | 0 | `additional-source-check.log` |
| Brands/hash/census/whitespace | `node "$OUT/verify-deliverable.mjs" "$PWD" "$OUT" "$BASE"` | 120 | 0 | `deliverable-checks.json`, `brands.json` |
| Exact failure attribution | `node "$OUT/classify-failures.mjs" "$OUT" "$PWD"` | 60 | 0 | `failure-classification.json` |
| Owned control cleanup | `node "$OUT/cleanup-control.mjs" "$PWD" "$OUT" "$BASE"` | 120 | 0 | `cleanup.json`, `cleanup.log` |

The selector uses `--concurrency 1`, a 900-second per-file timeout, one-thread
native-library settings, and an owned scratch root under OUT. No selected test
is removed. The exact host primer path and full command are retained in the
selector process audit. Its SHA-256 and the staged copy both equal
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

The supplied dependency merge evidence in verified `facts.json` satisfies the
required anchored NYBa marker regex. It is input evidence, not a marker generated
by this job; trusted admission remains owned by depsd/precheck.

## BASE controls and existing skips

The detached control checkout was created with
`git worktree add --detach "$OUT/base-control" "$BASE"`; no local noibo ref is
used. `run-base-controls.mjs` calls the staged primer's `planRuns` for each exact
file, concurrency 1, its proper loader/cwd, a bounded child timeout and the same
CPU-only environment. Every primary control below exits 1 and matches the
candidate failure names and full diagnostic messages. TAP and exact command
metadata are saved as `base-<path with slashes replaced by underscores>.tap`
and `.json`. The verified owned checkout and selector scratch root were removed
after their evidence was retained; the dependency symlink target was untouched.

| Selected file | BASE pass/fail/skip | Matching failure cause | Classification |
| --- | --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | native supervisor cannot resolve Linux `prctl` | base/env |
| tests/pages/build_pages.test.mjs | 32/2/0 | unchanged committed release-plan refusals and their dry-run assertion | base/env |
| tests/v2/g16a_ingestion.test.mjs | 2/1/0 | generated `content/v2/so16/art.json` differs from committed output | base/env |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | `ENOENT` listing `/proc` after spawning interval fixtures | base/env |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | supervisor explicitly requires Linux | base/env |
| tests/v2/nx46_so_release_metadata.test.mjs | 6/1/0 | same committed generation mismatch | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | startup milestone absent; Linux supervisor unsupported | base/env |

All 15 selected failure names (each classified base/env):

- NX86 actual original consumer passes inside a three-slot outer environment
- NX86 supervisor reaps detached descendants and removes owned fixtures on failure
- NX86 supervisor reaps detached descendants and removes owned fixtures on abort
- NX86 supervisor reaps detached descendants and removes owned fixtures on deadline
- kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD
- deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản
- G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps
- I1e smoke timeout cleans a real detached grandchild before returning
- NX07 migration scope: migration 220 target accepts current catch-up
- NX07 migration scope: G9r migration 240 target accepts current catch-up
- NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs
- NX75 lifetime: actual NX07 target cancellation drains startup before the next target
- NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts
- NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection
- NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal

The additional mandatory classified NX20 control uses
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs`
from BASE, with a 600-second deadline: 24 pass, 2 fail including the g5b parent,
0 skip. The same geometry assertion and exact floating-point differences occur
on both sources (`base-nx20.tap`); the actual E10 census assertions pass.

Initial NX07/NX75 control checkout runs lacked the existing server dependency
link. That link was recreated from the implementation checkout's preinstalled
dependency directory, without installing anything, and both exact controls were
rerun. Initial logs remain as `.initial.tap`/`.initial.json`.

The first I1e BASE control hit its 300-second bound after the same `/proc`
failure. A complete unmodified exact-file replay subsequently finished 10/1/0:
`run-i1e-base-control.mjs`, 120-second outer deadline, harness exit 0, actual test
exit 1. Only its already-failed interval fixtures were stopped, after verifying
their launching-shell ancestry, identities and cwd. The candidate selector's
equivalent stuck fixtures were also cleaned without removing the failure.
`owned-fixture-cleanup.jsonl` and the process audits retain the evidence. The
initial BASE pair was reparented when the bounded runner exited; its recorded
owned lineage, unchanged start identities and owned cwd were reverified before
cleanup. No other job's process was signaled.

The selector's 12 existing skips are two optional attachment cases, two native
browser cases disabled by this job's no-capture constraint, and eight cases
whose existing guards report missing Python/Pillow. The classified regression's
one skip is the existing NPC5 host-evidence guard (`NPC5_HOST` unset). None is
used as evidence for containment; all eight new cases run natively and unskipped.

## Regression coverage

The eight new native tests cover direct, intermediate, content-root, dangling,
looping and in-root descendant symlinks; policy file and directory links;
selected directories and non-directory ancestors; no-follow descriptor reads,
regular descriptor validation and closure; root aliases; ordinary inventory and
normalization; strict/CI scoped comparison; and real CLI success, link rejection,
capture refusal and malformed options. A test-local ESM loader wraps only the
auditor's filesystem import and observes attempted outside opens and reads. All
rejected targets remain unopened in the final tests. Fixtures use owned
mkdtemp directories, verified by device/inode before cleanup.

## Reference classification

All original exact path:line/source classifications are in the verified input
`references.md`; the 7 listed test files run through the staged `audit.mjs`, and
19 read-only source files receive syntax/source checks. SPECCHK additionally
runs `tests/i18n/nx129_so_facts.test.mjs` with the unchanged NX127 semantic tests.

Additional BASE searches use `git grep -n -F` across `tests/**`, `server/test/**`
and `tools/**`, saved in `additional-references.txt`:

| Classification | BASE path:line | Exact source |
| --- | --- | --- |
| WRITE_SET | tools/check_i18n_content.mjs:195 | `else if (entry.isSymbolicLink()) errors.push(diagnostic(rel, 'SYMLINK', 'ContentFileError', 'Content symlinks are not scanned'));` |
| WRITE_SET | tools/check_i18n_content.mjs:255 | `function runCLI(args) {` |
| WRITE_SET | tools/check_i18n_content.mjs:282 | `if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runCLI(process.argv.slice(2));` |
| Read-only syntax/source check; unrelated same-name function | tools/qa/a11y_focus.mjs:1332 | `async function runCLI(argv) {` |
| Read-only syntax/source check; unrelated same-name function | tools/qa/a11y_focus.mjs:1486 | `process.exitCode = await runCLI(process.argv.slice(2));` |

The new helper and new test/report filenames have no BASE hits. The unrelated
accessibility CLI passes `node --check`; it is unchanged and is never executed.
Every new production diagnostic string was also searched independently of the
original symbol list, with no BASE hits (`additional-new-strings.txt`, grep
exit 1 means no matches).

## Scope and limits

Only the three authorized files are changed. No policy, baseline, translation,
legacy i18n auditor, census allowlist or runtime data is edited. No route, wire,
event, content key or entitlement is introduced. Existing test names, cases and
fixture enumerations are unchanged. World/render diagnostics and GPU evidence
are N/A; no performance or historical CI root-cause claim is made.

Component lstat checks and a no-follow final open enforce the requested static
symlink boundary. Node's path-based directory traversal does not provide an
atomic directory-descriptor walk against concurrent ancestor replacement.

## NX299 (2026-11-12)

Canonicalize the selected root once, then validate each descendant component
with lstat before traversal or reading. Share this boundary with explicit
selections and optional policy reads: existsSync alone hides dangling links as
absence. Read from a no-follow, regular-file descriptor and close it in finally.
Do not report baseline repairs when filesystem errors made comparison incomplete.
Use a test-local filesystem loader to observe target opens independently of
permissions. KNOWLEDGE.md remains read-only; this lesson is append-ready.

STATUS: GO
