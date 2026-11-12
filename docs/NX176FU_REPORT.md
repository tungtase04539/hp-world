# NX176FU follow-up

Baseline: `6d815808ed07be731a696d5303279c03531d62d3` (one-commit snapshot).
Test change: `d5386580b0b45b1c0e7258032bf019e49bc66117`.

The baseline already imports `fileURLToPath` from `node:url` and uses
`fileURLToPath(new URL('tmp-nx176-', root))` for the fallback temporary-directory
prefix. There was no `.pathname` conversion left to replace. The test change adds
one comment explaining the Windows drive-letter requirement when `OUT` is unset.
No server source, fixtures, or `route_census.mjs` changed.

Validation recorded in `/work/evidence/NX176FU/`:

- `env -u OUT node --test --test-concurrency=1 server/test/nx176_jobs_limits.test.js`
  exited 1 before test registration: `ERR_MODULE_NOT_FOUND` for `ws` imported by
  `server/test/helpers/client.mjs`. The required 53/53 result remains unverified.
  No packages were installed.
- `node --check server/test/nx176_jobs_limits.test.js` and `git diff --check`
  passed.
- A Linux API check with `fileURLToPath(..., { windows: true })` passed for a
  Windows drive path and URL-encoded spaces. This is not Windows execution.
- `env -u OUT node /work/attach/primer/test_select.mjs --base
  6d815808ed07be731a696d5303279c03531d62d3 --run` exited 1:
  `TEST_SELECT pass=454 fail=35 files=34 ms=856883 skip=17`.
  Failures span six server test files and `tests/qa/nx153_telemetry.test.mjs`.
  The log records missing `ws` and `@electric-sql/pglite`, unavailable pinned Git
  revision `63f855fcbf65622f42e717c4e9eb816a7bc91f84`, and worker assertions
  receiving `i1g_internal_boot`. No baseline reruns were performed; the selector
  is not green.

The initial report existed only in evidence, and an explicit `--report` checker
call accepted its `PARTIAL` status. The box's default checker subsequently failed
with `report_missing` because `docs/NX176FU_REPORT.md` was absent. The follow-up
instruction requires this report at the default path in addition to the original
test-file change. It does not resolve the unavailable dependencies or establish
the required 53/53 result.

Raw evidence: `baseline-path.txt`, `test.tap`, `test-exit.json`,
`path-conversion.txt`, `selector.log`, and `selector-summary.json` under
`/work/evidence/NX176FU/`. The box's rejection is preserved at
`/work/evidence/accept/round1.txt`.

STATUS: PARTIAL — requested conversion was already present; 53/53 with OUT unset remains unverified because ws is unavailable, and the selected tests are not green.
