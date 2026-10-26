# G5-E2E — 2026-10-26

Implemented `tools/qa/group_e2e/` only. The runner uses ports `11980–11999`: static client `11982`, game `11980`, disposable PostgreSQL `11984`. Compose sets `NODE_ENV=production`, `CAPACITY=100`, a production image, and a local fixture Supabase verifier. Four authenticated WebSocket sessions keep accepted server positions alive while four real Chrome contexts (two desktop, two mobile) run under `gpulock`.

The browser flow is parameterized per account and records login, friend-code redemption, party invite/accept, `group_create`, owner role assignment, three joins, ready/full, all four dinner steps, finish, reload, and post-restart group reads. It captures one login and reload screenshot per client and writes `browser.json`, `browser-summary.json`, `compose-result.json`, and logs to `C:/Users/Admin/hp-world-work/phaseD/c2/g5-e2e-evidence/`. Production guards and authority contracts are not bypassed; if a server capability is absent, later stages are recorded as blocked.

Validation actually run:

- `npm ci --prefix server` — passed; 43 packages, 0 vulnerabilities.
- `npm ci --prefix tools/qa` — passed; 3 packages, 0 vulnerabilities.
- `node --test --test-concurrency=1 tests/talent/group/*.test.mjs` — **53/53 passed**.
- `node --test --test-concurrency=1 server/test/g2_group_clubs.test.js server/test/g3_group_policy.test.js` — **3/3 passed**.
- `node --check tools/qa/group_e2e/{compose,browser}.mjs` and `bash -n tools/qa/group_e2e/run.sh` — passed.
- `node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Program Files/Git/bin/bash.exe tools/qa/group_e2e/run.sh` — waited behind live owner `C2-P` dGPU lock; stopped without taking another job's lock.
- Same command on `igpu` — waited behind the live iGPU lock; stopped for the same reason.
- Diagnostic `GROUP_E2E_SKIP_GPU=1 GROUP_E2E_SKIP_BUILD=1 node tools/qa/group_e2e/compose.mjs` — Docker CLI timed out while creating the disposable Compose database on this busy host. The first run wrote `compose-result.json` with `status: ERROR`, and the later interrupted disposable DB was removed with `docker compose -p hp-g5-e2e-80472 down --volumes --remove-orphans`.

Therefore this turn proves the harness code and unit contract, but has no four-browser production PASS. The first red/unreached acceptance stage is host Compose startup; GROUP role/action/reward/restart evidence remains pending until Docker and a GPU slot are available.
