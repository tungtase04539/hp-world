# NX255 — streamed CITYX placement audit

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`; branch: `mac/NX255`.
Native host: macOS arm64, Node v24.22.2. Evidence directory:
`/Users/macstudio/hp-world-work/jobs-out/NX255`.

The placement audit now reads each manifest row sequentially in two complete
passes. The first retains independent road triangle coordinates in 16 m bins;
the second checks props and horizontal curb caps one tile at a time. Each local
payload reference is cleared before the next read. The result retains totals,
coverage counts, and at most eight copied coordinate diagnostics. Decoding and
manifest loading occur inside the first existing test. The detailContext test
body is preserved.

No CITYX content, generator, traffic hash, public runtime API, renderer, route,
wire, event, entitlement, census or provenance data changes.

## Regression and focused validation

All commands run from the assigned worktree with `set -o pipefail` and the
owned `deadline.cjs` wrapper. No installs, downloads, full suite, push,
deployment, release, shared service restart, shared cleanup or child agents
were used.
Dependencies resolve from the checkout's preinstalled QA packages; admission
and all four base REQUIRES are recorded in `admission.json`.

Regression command, identical for red and green:

```sh
deadline 360 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/qa/nx255_placement_stream.test.mjs
```

- Before the audit change: exit 1, 0 pass / 1 fail / 0 skip. Named assertion:
  `no eager tile .json.gz reads when no placement test runs`, actual 104 versus
  expected 0. The child exited normally. Evidence: `base-red.tap`,
  `base-red.exit`, `base.sha`, `base_placement_original.mjs`.
- An initial harness attempt did not capture its preload report because the
  child inherited Node's test-worker context. That setup failure is preserved
  separately as `base-red-setup.tap`; it is not the failing-first proof.
- After implementation: exit 0, 10 pass / 0 fail / 0 skip / 0 TODO. The
  unmatched-name child reads zero tile gzip files; a separate full existing-file
  child reads all 104 tiles twice (208 reads). Evidence: `final.tap`.
- The final regression/probe bytes were also copied temporarily into the owned
  detached base checkout, with no audit module added, and run with name pattern
  `^eager tile reads stay zero when the existing placement file has no matching test$`.
  It again fails only the named zero-read assertion, 104 versus 0, exit 1,
  0 skip. Evidence: `final-regression-base.tap`,
  `final-regression-base-files.json`. The copies were removed afterward.
- Focused legacy command:
  `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_placement.test.mjs`.
  Exit 0, both original tests pass, no skips or name filter. Evidence:
  `related.tap`. The unchanged original file also passed both tests before edits
  (`base-related.tap`), with an observational preload and process RSS capture.

The matching before/after RSS command was:

```sh
deadline 600 /usr/bin/time -l node --import ./tests/net/register.mjs --import ./tests/qa/fixtures/nx255/import_probe.mjs --test --test-concurrency=1 tests/cityx_placement.test.mjs
```

Both runs exit 0 with 2 pass / 0 fail / 0 skip. Observations from
`base-related.tap` and `related-rss.tap`:

| Observation | Base | Final |
| --- | ---: | ---: |
| Tile reads during the full file | 104 | 208 |
| Process `memoryUsage().rss` at exit, bytes | 911,505,624 | 406,607,408 |
| Native time maximum resident set size, bytes | 898,662,400 | 435,011,584 |

These are single-process observations without a percentage gate.

The original-source observational run (`base_placement_observe.mjs`,
`base-inventory.tap`) adds only coverage output and relocates its two relative
URLs to the same checkout. It reports the same shipped inventory as the final
audit: **104 tiles, 30,991 props, 128,329 horizontal curb caps**, zero prop or
curb violations and empty diagnostic samples. Synthetic fixtures supplement
this full shipped run.

Controls compare complete results against a frozen independent copy of the
original small-fixture oracle, with literal expected counts and diagnostics.
The reader verifies row identity, exactly two manifest-order passes, and no
prop access during the road pass. Deep revocable tile proxies invalidate each
prior payload before the next read and before examining returned samples.

Covered boundaries: a prop and corner across tiles and spatial bins; each of
the three curb corners separately; a centroid-only intersection; collinear
and near-degenerate road triangles; roadsBand interior and exact-seam ownership;
roads exterior ownership; the .95 normal filter; non-curb ground; negative bins;
elevated foreign road footprints and safe off-road props/caps; all violation
totals after eight diagnostics; and isolation between independent audit calls.
The original footprint semantics use barycentric height as an inside test and
do not introduce vertical separation for elevated caps. Real legacy-file
children prove the safe-curb boundary: 100 caps fails `retain safe kerbs`, while
101 passes; both read their one synthetic tile twice. All scratch and owned
children are cleaned in finally blocks.

## Selection, contracts and scope

The native selector uses the pinned base above. Its inspected JSON plan has
`full: false`, selecting 45 of 1,474 test files, including the new regression,
legacy placement, E10 and script hygiene. Exact commands:

```sh
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache
```

Plan command exit 0; selected run exit 1. Literal result:

```text
TEST_SELECT pass=573 fail=13 files=45 ms=1427998 skip=10
```

Evidence: `test-select-plan.json`, `test-select.log`, `test-select-line.txt`.
The new regression and both placement tests pass within the selection; all
required new/changed cases have zero skips. The ten selector skips belong to
unchanged optional cases. E10 passes all three census tests. Script hygiene
scans 1,764 scripts in 11.43 seconds, with zero findings, allowances or stale
allowance rows. No assertion, threshold, skip or CI allowance was weakened.

All 13 failures are **base/env**, as required by the Mac test rule. The five
failed files are outside the change and were replayed on a detached worktree
at the pinned base. No new failure is attributed to this deliverable:

| File/control | Matching failures | Base / final child exit | Evidence and unchanged cause |
| --- | ---: | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 1 / 1 | `base-nx86.tap`, `final-nx86.tap`, `nx86-comparison.json`: native supervisor calls missing Linux `prctl` |
| `tests/v2/i1e_activation.test.mjs` focused case | 1 | 1 / 1 | `base-i1e-controlled.tap`, `final-i1e-controlled.tap`, `environment-comparisons.json`: `ENOENT` scanning `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` focused cases | 2 | 1 / 1 | `base-nx07.tap`, `final-nx07.tap`: supervisor explicitly refuses `darwin` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 1 / 1 | `base-nx75.tap`, `final-nx75.tap`, `nx75-comparison.json`: same startup-held assertion plus Linux supervisor refusals |
| `tests/pages/build_pages.test.mjs` focused cases | 2 | 1 / 1 | `base-pages.tap`, selected Pages output, `pages-comparison.json`: same source-context and unshipped-reference refusals |

The Pages comparison preserves 1,762 identical unique diagnostic strings on
both trees, SHA-256
`5b26697e4079722cbce563a387e68d8dd7cd8db96f91a1693a5a033fd831c847`.
The deploy-guard test uses its existing fake executable and owned dry-run
output; no real deployment, authentication setup or account read was performed.

Exact baseline replay commands use `deadline 180 node --import
./tests/net/register.mjs --test --test-concurrency=1 <file>` for the complete
NX86 and NX75 files. The focused replays add these patterns before filenames:

- I1e: `^I1e smoke timeout cleans a real detached grandchild before returning$`;
  this selects the single identically named test.
- NX07: `^NX07 migration scope: (migration 220|G9r migration 240) target accepts current catch-up$`;
  selected names are `NX07 migration scope: migration 220 target accepts current catch-up`
  and `NX07 migration scope: G9r migration 240 target accepts current catch-up`.
- Pages (no register preload): `deadline 600 node --test --test-concurrency=1
  --test-name-pattern '^(kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành;)'
  tests/pages/build_pages.test.mjs`. Selected names are
  `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`
  and `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`.

I1e's Linux census failure leaves its detached fixture children open on this
Mac. Initial exact-pattern controls hit their 180-second outer deadline; both
failed traces are retained as `base-i1e.tap` / `final-i1e.tap`. Only fixture
groups identified by their helper command, owned checkout cwd and descendant
metadata were reaped, including the selector's matching fixture. The controlled
replays use `deadline 90 node "$OUT/i1e-control.mjs" <base|final> <owned-checkout>`;
the same Node command/pattern fails normally with child exit 1 and no timeout
on both sides, while the wrapper exits 0 after verifying that failure and
reaping descendants in finally. Cleanup evidence is in
`i1e-owned-cleanup.log`, `i1e-owned-cleanups.jsonl` and the controlled JSON/logs.
Final audit finds no matching owned fixture groups. No shared process or port
was killed. The detached base worktree and its dependency symlinks are removed
after the controls (`base-worktree-remove.log`, exit 0).

`deadline 120 node "$OUT/check-a4.mjs"` verifies all four REQUIRES on the
immutable base and both Provides on final source. It also verifies the
detailContext test body is byte-identical, the manifest SHA-256 remains
`a97ceb4361b9a891293a3aab9e68b6ebc0d0bd1063454e3e099c10bed003ca05`,
all 104 counted gzip hashes equal admission, and the entire content/cityx tree
and tools/cityx_detail.mjs have no diff. The current changed-file brand API,
`scanBrandText`, finds zero hits across all four changed JavaScript modules.
The actual E10 census rules also find zero hits in the legacy test, new test
and child preload, including an explicit scan of the preload's source.
Evidence: `a4-check.json`, `brand-check.json`, `admission.json`.

The changed-file list is exactly the five allowed paths:

- `tests/cityx_placement.test.mjs`
- `tools/qa/cityx_placement_audit.mjs`
- `tests/qa/nx255_placement_stream.test.mjs`
- `tests/qa/fixtures/nx255/import_probe.mjs`
- `docs/NX255_REPORT.md`

No outside caller, census, route, generator, traffic pin or content edit is
needed. `changed-files.txt` and `diff-stat.txt` retain scope evidence.

## Limits and risks

RSS observations are diagnostic snapshots/high-water marks, not an acceptance
percentage or a claim about historical CI causation or production capacity.
The required road index remains resident for each audit. A two-pass audit
deliberately decompresses each shipped tile twice; inventory and oracle
equality, zero eager reads and bounded retained state are the gates.
No renderer/world edits were made and no separate diag/GPU acceptance run is
applicable. The required selector runs its existing selected checks unchanged;
their results do not constitute a GPU or performance claim for this audit.

## NX255 (2026-11-12)

Keep heavy payload decoding inside the test callback so test-name filtering
does not load unselected data. For a global spatial oracle, retain copied road
coordinates first, then revisit one tile at a time to check local props and
curb caps. Preserve corners, centroid, seam ownership, degeneracy tolerances
and the safe-curb lower bound; prove inventory equality independently of RSS.
This lesson is append-ready here because KNOWLEDGE.md is read-only for NX255.

STATUS: GO
