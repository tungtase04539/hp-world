# GROUP production E2E

Run from the repository root after `npm ci --prefix server` and `npm ci --prefix tools/qa`:

```sh
bash tools/qa/group_e2e/run.sh
```

G5-INT owns loopback ports **12000** (game), **12002** (static browser fixture), and **12004** (disposable PostgreSQL17). Default evidence is outside Git at `C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence`; set `GROUP_E2E_OUT` to a fresh attempt directory to preserve previous runs.

Set `GROUP_E2E_PORT_BASE` to move all three listeners together (base, base+2, base+4). OV6 uses 10925/10927/10929. `GROUP_E2E_VOICE_MOUNT=1` enables production voice configuration and mounts the host's existing Realtime credential file read-only; it does not test Internet audio.

Compose uses the production image, `NODE_ENV=production`, restricted game DB role and `CAPACITY=100`. A local JWT/JWKS/Auth fixture creates four distinct linked adult identities. Returning-account talent nodes, guild tenure, inventory/cart and initial saved spawn are explicit fixtures. No mission completion, accepted position, clock, XP or award is injected.

Four isolated Chrome contexts (two desktop/two mobile) issue real authenticated HTTP commands while four protocol clients send ordinary validated WebSocket STATE. The parent awaits Chrome asynchronously to keep those heartbeats alive. QA navigation checks every metre against the shared land surface, goes around the lake, completes the four dinner stages using server timing tickets, and waits the real twelve-minute mission minimum. Browser screenshots show the API harness and actual completed response; this does not certify the rendered game UI or manual driving.

Acceptance requires group_create200, four roles/ready, all four dinner steps, completed settlement, identical receipt replay, zero movement corrections, positive reconciled XP plus base/bonus sources for each account, exactly12 merit/6 guild points per account, consumed inventory, and four completed reads after restart with identical settlement data. A second finish request must be rejected without changing balances. Compose/browser failure returns nonzero. Owned browser, static server, containers and volumes close at the end.

`GROUP_E2E_SKIP_BUILD=1` reuses the current `GROUP_E2E_IMAGE` (default `hp-g5-e2e:local`). Normally Chrome acquires gpulock. `GROUP_E2E_SKIP_GPU=1` launches with GPU disabled for functional API evidence when GPU slots are occupied; JSON records `gpuLock:false`. It provides no graphics/performance evidence.
