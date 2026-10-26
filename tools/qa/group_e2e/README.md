# GROUP production E2E

`run.sh` serves the existing client root on `11982`, starts disposable PostgreSQL 17 and a production `NODE_ENV=production` game Compose on `11980` with `CAPACITY=100`, keeps four authenticated sessions alive, and drives four real Chrome contexts through friendship, party, GROUP roles, steps, finish, reload and restart checks. Chrome is launched under `gpulock`; JSON and screenshots go to `phaseD/c2/g5-e2e-evidence/`.

The default run builds `hp-g5-e2e:local`. `GROUP_E2E_IMAGE=<prebuilt>` and `GROUP_E2E_SKIP_BUILD=1` can reuse an existing image. `GROUP_E2E_SKIP_GPU=1` is a diagnostic CPU-only escape hatch for the Compose/API path and is never set by `run.sh`; its result records `gpuLock:false`.

The runner keeps production guards intact and never injects completion evidence. Incomplete production dependencies are recorded as a blocker so later role, step, reward and restart checks remain visibly unclaimed.
