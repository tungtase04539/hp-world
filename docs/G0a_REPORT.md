# G0a session 1 checkpoint

Base supplied by the box: `42a4db6` (snapshot named `base`), not the historical `1d47e512` object. Local `noibo` points to that untouched snapshot; `/work/base` is the comparison worktree. No existing source file changed.

Clock and live legacy-ID coverage: 4 tests pass. Core pure modules and seven content tables committed. Full client/server suites restarted in a retained command session after the detached launcher exited without executing its children. Simulation, expanded contract/economy tests and final documentation are in progress. Evidence: `/work/evidence/g0a/`.

Initial new-file failures (before modules existed):

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/shared/v2/clock.js' imported from /work/repo/tests/v2/clock_math.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/shared/v2/index.js' imported from /work/repo/tests/v2/contracts.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/shared/v2/econ.js' imported from /work/repo/tests/v2/econ_targets.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/shared/v2/ids.js' imported from /work/repo/tests/v2/ids.test.mjs
```

N1 overrides the earlier 7200-second wording: 7175 seconds, exactly equal daylight/night, hour = 298.958333 real seconds. N3 defaults true. No session 2 work has begun.

STATUS: PARTIAL: checkpoint / left: simulation, full contract/economy validation, regression comparison, final contracts and report, all session 2 files
