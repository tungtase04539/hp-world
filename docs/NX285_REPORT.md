# NX285: transactional shadow installation

Base: `1a577891ce34d4a40343cc5f864b4ae3137e0533`; branch: `mac/NX285`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX285/`.
Host: native arm64 macOS; CPU ownership checks only.

## Cause and change

The installer created and attached the contact mesh before calling `registerWarm`.
If registration threw, no installer handle reached the caller and the acquired
contact/cache owners remained live. Its returned disposer also invoked the warm
unregister callback on every call and stopped cleanup at the first exception.

`installShadows` now shares one terminal disposer between rollback and successful
teardown. It marks disposal before callbacks, releases warm/contact/cache owners
in that order with nested `finally` blocks, and preserves the original installation
error when rollback throws. Contact removal uses the acquired handle's mesh
identity. Updates retain the existing cache/contact behavior after disposal.
Cache-constructor failures before a handle returns remain outside this wrapper's
ownership; this change does not repair internal constructor/teardown failures.

No caller arguments, imports, runtime literals, shader code, fit/caster policy,
diagnostic API, contact API, warm-registry implementation, defaults or authored
appearance changed. All shadow dependencies and the caller remain read-only.

## Contracts and scope

- A0: read `CLAUDE.md` and relevant `KNOWLEDGE.md` sections for testing, brand
  scanning, warm ownership, XB4b and XB4bFU. No `APPROACH_NX285.md` or `AGENTS.md`
  was present in the checkout. Captured HEAD before edits in `base.sha`.
- All five REQUIRES regexes and the Provides regex passed against `git show
  "$BASE":path`; results and SHA-256 fingerprints are in `contracts-base.json`.
- Base installer SHA-256:
  `075dcd79708b38c45c3db7a480ade6bb713d80d0e2c0988a27cff3b2b307bc6c`.
- Final installer SHA-256:
  `8e032bb040b9f0764065e8d09174b3b8b1bf1847413246cf55df5d08483cbf0c`.
- Identical red/green private-test SHA-256:
  `c82ff0a623704ca2b9e9e227bafbb4c49ffd1f87f40f8464d28cbedb0187503d`.
- Trusted depsd owns the admission log gate. No local `final_gate.log` was
  available. Dispatch supplied log:3071, XB4bFUF / d5b68566 / 04:45; this report
  does not regenerate or independently certify that marker.
- A1: the exact pinned-base caller census found the supplied six lines in four
  read-only files (`caller-census.txt`). Additional symbol matches are classified
  individually in `symbol-classification.tsv`; no off-allowlist edits are needed.
- WRITE_SET is limited to `js/gfx/shadow/index.js`, the new private regression,
  and this report. All helpers and evidence remain outside Git.
- `contracts-final.json` passes all six regex checks. All 16 read-only source,
  consumer and historical-evidence fingerprints remain byte-identical. Runtime
  import lines and literal tokens are unchanged; `git diff --check` passes.
  The expanded caller/local-identifier census classifies all 1377 hits, including
  1360 unrelated local identifiers, 15 read-only consumers/docs and two owned
  installer anchors. No new public symbol or registry/census row was added.
  The additional `dispose`/`error` search classifies 10905 matches in
  `local-cleanup-symbol-classification.tsv`: one existing owned cleanup anchor,
  10903 read-only spellings in other scopes and one read-only binary match.

## Behavioral evidence

The new test uses real scene/light/camera, real contact/cache source and the real
warm registry. Its renderer fixture only records CPU calls. A borrowed mesh uses
the same `gfx4b_contact` name to verify removal by identity. Borrowed geometry,
material, render target, sun properties and unrelated warm entries are checked.

The primary T1 witness captures contact geometry/material disposal listeners in
the `scene.add` wrapper. Registration throws the same `nx285-warm` Error object.

| Gate | Base | Final |
| --- | --- | --- |
| Primary scene children | 5 instead of initial 4 | original 4 identities |
| Primary owned geometry/material disposals | 0 / 0 | 1 / 1 |
| A2 private regression | 0 pass / 13 fail | 13 pass / 0 fail |
| A2 skips / TODO / cancellations | 0 / 0 / 0 | 0 / 0 / 0 |
| A3 unchanged XB4b cache regression | not required | 8 pass / 0 fail / 0 skip |
| Hermetic census, including new tracked test | not required | 3 pass / 0 fail |
| Brand CLI | unchanged runtime | 0 hits / 77 allowed / 0 stale |
| Water connectivity | comparison unnecessary: final passed | 5 reachable / 5 |
| A5 software diagnostic | 7 console HTTP 404 errors | identical 7 errors; gameplay counters all zero |

The 13 tests cover T1 registration rollback, success/double-disposal, T0, contact
constructor/collection failure after cache acquisition, attachment failure both
before and after adding the mesh, rollback with a throwing material disposal
listener, duplicate warm IDs, throwing cleanup from each owner, and a normal T3
update/teardown. They assert exact scene membership and owner/disposal counts,
sun restoration and terminal updates. T3 checks all four owned render-target
disposal events through existing public patch/uniform references, without
replacing cache methods. The final test refinement was copied to the detached
base and rerun red, then rerun green with identical bytes; the base installer
was compared byte-for-byte against the pinned Git source before that red run.

## Commands and validation

All long commands use the supplied `deadline.mjs` helper through `dl`; logs and
exit sidecars live in the evidence directory. No full suite was run.

| Item | Command | Exit / evidence |
| --- | --- | --- |
| A0 | `dl 60 node "$OUT/contracts.mjs" base` | 0; `contracts-base.json` |
| A1 | exact caller census command below | 0; `caller-census.txt` |
| A2 red and green | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx285_shadow_install_rollback.test.mjs` | red 1 / final 0; `base-red.tap`, `final.tap`; identical test bytes |
| A3 | `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4b_cache.test.mjs` | 0; `xb4b-regression.tap` |
| A4 preview | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache` | 0; `full=false`, 359 / 1508 files; `selection.json` |
| A4 run | `dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache` | 124 at aggregate deadline in the server group; `selected-run.log` |
| A4 server segment | `TMPDIR="$OUT/tmp/" dl 2700 node "$OUT/run-selected-server.mjs"` | 124; 219 ordered server files completed before the exact interrupted current file; `selected-server-run.log`, `server-selection.json` |
| A4 final suffix | `TMPDIR="$OUT/tmp/" dl 900 node "$OUT/run-selected-tail.mjs"` | 0; interrupted file plus remaining 6 files, 31 pass / 0 fail / 0 skip; `selected-server-tail-run.log` |
| A5 | `dl 900 node tools/diag.mjs --software --quality lite --port "$PORT"` | 1 on final and detached base; SKIP-advisory, identical HTTP 404 errors; `diag-final.log`, `diag-base.log`, `diag-comparison.json` |
| A5 | `HPW_DEBUG_DIR="$OUT" dl 180 node tools/waterbfs.mjs` | 0; `waterbfs.log`, output image outside Git |
| A6 | `dl 180 node tools/ci_brand_grep.mjs --json` | 0; `brands-cli.json` |
| A6 | `dl 300 node tools/check_i18n_js.mjs --ci` | 1 on final and detached base; byte-identical output, 9600 inherited findings / 918 files; `i18n-comparison.txt` |
| A6 | `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` | 0; `hermetic.tap` |

Exact A1 command (using the captured pinned BASE):

```bash
dl 60 git grep -n -E 'shadow/index\.js|installShadows|xb4b\.contact' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'
```

The first selector preview used a mistyped SHA, requested a full selection, and
was never executed. It is retained as `selection-typo-not-run.json`. The corrected
pinned-base preview above was inspected before starting the selected run.
The preview including this report still selects exactly the same 359 files
(`selection-with-report.json`, changed=3, full=false, no additional selections).
The `.tap` filenames retain the exact requested commands' native spec reporter.

Literal TEST_SELECT result from the final bounded suffix:

```text
TEST_SELECT pass=31 fail=0 files=7 ms=69454
```

The aggregate selector's first four groups completed 133 selected files with
1480 assertions: 1447 pass, 20 fail, 13 existing skips. Its 30-minute deadline
interrupted the server group. The completion helper imports the unchanged
selector's exported `runTests` and supplies exactly its original 226 server
paths from the inspected JSON. At its deadline, Node identified the current
interrupted file as `server/test/v2_g0d_furniture_kind.test.js`, index 219 in the
ordered selection. With concurrency=1, all 219 preceding files had completed.
The final helper validated and ran the exact original suffix, including that
interrupted file. Coverage is 133 + 219 + 7 = 359 unique selected files, checked
against the original JSON in `selection-coverage.json`. Both native-crash files
were additionally replayed completely on base and final, as described below.
Partial server assertion totals are unavailable after the watchdog interruption
and are not invented. No assertions, fixtures, flags or selection rules are
weakened, and no full suite is run.

## Selected inherited failures

The selected checks produced 25 failing assertions: 20 non-server and 5 server.
Every test name, error signature and assertion value/operator matches the
detached pinned base (`failure-comparison.json`). Volatile task PIDs and resource
diagnostic JSON are normalized explicitly; raw messages are retained. Per
the Mac test rule these are **base/env**, not NX285 regressions.

| Read-only test file | Failures | Matching base reason | Base evidence |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python cannot resolve Linux `prctl` on macOS | `base-nx86.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | expected `content/v2/so16/art.json` output is absent | `base-v2-failures.tap`, `base-g16a.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT`, scanning Linux `/proc` | `base-v2-failures.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor rejects platform `darwin` | `base-nx07.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | the same expected art output is absent | `base-v2-more-failures.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Linux supervisor unavailable; first startup barrier cannot be reached | `base-v2-more-failures.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | inherited source-context plan refusals; authentication-guard test exits 1 instead of 2 before its expected stage | `base-pages-failures.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | same source-context plan refusals | `base-pages-failures.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | same original-consumer success and interruption-barrier assertions fail | `base-pages-failures.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | same existing version-1 inventory coverage assertion | `base-other-failures.tap` |
| `server/test/i1a_economy.test.js` | 1 | missing `/work/i1a-restart-XXXXXX` fixture path | `base-server-failures.tap` |
| `server/test/i1e_internal.test.js` | 1 | Linux `/proc/self/task/<pid>/children` is unavailable | `base-server-failures.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | resource-baseline child RSS ceiling prevents the expected canary/fuzz path | `base-server-nx140.tap` |

Each base rerun used `TMPDIR="$OUT/tmp/"`, `node --import
./tests/net/register.mjs --test --test-concurrency=1` and exactly the indicated
files, through `dl 120`, `dl 180`, `dl 300` or `dl 600` as recorded in exit sidecars.
The exact Pages group of 7 files ran with `dl 1200 node --test` and its original
default concurrency; the i18n consumer ran with `dl 300 node --test` without the
net loader, matching the selector's group behavior.
Server comparisons used `dl 300`/`dl 600 node --test --test-concurrency=1` from the
detached base's `server/` directory. The same three failing server files were
also replayed on final to retain complete error bodies after the aggregate
deadline (`final-server-failures-isolated.tap`: 12 pass / 5 matching fail).
The detached worktree uses the preinstalled dependency directories by symlink.

The I1e failure left its own detached interval child/grandchild alive after its
assertions finished, keeping both selected and base Node processes open. After
recording the identical failure, only those four verified job-owned fixture
process groups were terminated. Assertions and inputs stayed intact; both
runners then continued with the failures still reported. Ownership snapshots,
verified PID/parent/group checks and signals are in `i1e-fixture-cleanup.json`.

The server selection encountered native engine fatals in
`server/test/nx110_ownership.test.js` and `server/test/operations.test.js`:
`Check failed: end > addr.`. Isolated base and final reruns passed all 7 and all
11 tests respectively, exit 0 (`base-server-nx110.tap`,
`final-server-nx110-isolated.tap`, `base-server-operations.tap`,
`final-server-operations-isolated.tap`). These are recorded as unreproduced
native-process events, separately from confirmed base/env assertion failures;
neither is claimed to have failed identically on base. Linux CI remains the
follow-up environment for these existing native/runtime limits.

## Advisory, final gates and delivery

A5 used the unchanged diagnostic tool, one CPU SwiftShader browser at a time,
and job-owned HTTP helpers bound to OS-assigned loopback ports. Both runs booted
at T1. All nine gameplay failure counters were zero; the only problems were the
same 7 instances of `JS: console: Failed to load resource: the server responded
with a status of 404 (Not Found)`. Both tools exited 1, so the Mac verdict is
**SKIP-advisory** with an exact base comparison. Browser closure completed and
both HTTP cleanup records show `serverAlive:false`. Water connectivity passed
all 5 destinations. These checks provide no GPU performance, authored-look,
physical phone or Gate B approval.

| Requirement | Verdict |
| --- | --- |
| TASK 1 rollback, identity and original error | PASS: real-source red/green witnesses and cleanup-failure paths |
| TASK 2 exactly-once teardown and terminal updates | PASS: all owners attempted once; borrowed state intact |
| TASK 3 required fixtures and read-only higher-profile observations | PASS: 13/13, no skips/TODO/cancellations |
| TASK 4 and WRITE_SET restrictions | PASS: one runtime module plus private test/report; readonly hashes preserved |
| A0 / A1 | PASS: required anchors, hashes, guidance and classified caller census |
| A2 / A3 | PASS: 13/13 new and 8/8 unchanged regression tests |
| A4 | PASS: non-full selection covered completely across bounded segments; actual TEST_SELECT above |
| A5 | SKIP-advisory: identical base/final HTTP 404 problems; water PASS |
| A6 | PASS: contracts/scope/brands/hermetic checks; localization output identical to base |

The final source/scope/brand audit is in `audit.json`; all changed files have
zero commercial brand hits, the allowlist validates unchanged, and no localized
literal/baseline was added. The final self-review is `self_review.md` outside
Git. Final file hashes and the own-branch commit identity are retained in
`final-hashes.sha256` and `commit.txt`. Both report copies are identical. The
detached base worktree and job-owned server/browser resources are removed or
closed after verification. Runtime and test feature work finished before T+80;
the remaining work was validation, reporting and commit. No required deliverable
failure remains; the recorded inherited and native-process limits do not change
the NX285 ownership result.

## NX285 (2026-11-12)

Treat a composite installer as an owner once its first child handle returns.
Share one idempotent cleanup path with rollback, mark termination before invoking
callbacks, and use `finally` so one owner cannot prevent the next owner releasing.
Preserve the initiating installation error even when cleanup fails. A real
registration failure plus resource disposal listeners exposes a leak that a
successful install/update test misses. Constructor failures before ownership
transfer require a separate fix in the constructor, not a claim by its wrapper.

STATUS: GO
