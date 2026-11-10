# OPS3 — noibo CI on VPS2

2026-11-10. Prepared for the orchestrator; the live daemon was not edited, stopped, restarted or swapped. No production push/deploy, real queue/state/final_gate writes, API/LLM calls or child agents. Worktree base: `e4c879d0ad228b06f1457d9b1ac87cbc9ef6a9b0`; `noibo` advanced during this job.

## Deliverables and behavior

- Primary staged files: `C:/Users/Admin/hp-world-work/phaseD/noibo_ci.next.mjs` and `noibo_ci.next.test.mjs`. This directory contains byte-identical review copies, a review patch, test evidence and HOST test helper. Operational notes are in `OPS3_NOTES.md`; the host report directory also has `KNOWLEDGE.md`.
- `CI_HOST=vps2` runs checkout/dependency preparation/test containers on VPS2 using `hp-box:2`, UID 10001, isolated network, the same mounts/security flags and the existing 5 GiB memory cap. Default concurrency is 16, capped at 16 by `CI_CONCURRENCY`; local default remains 8. The separate server pool remains at most 4, browser concurrency remains 2/configured, and serial tests remain last and sequential. File timeout 900 s and container timeout 240 min retain their existing environment overrides.
- The laptop resolves and plans the exact SHA. If VPS2 already has it, create a unique `refs/heads/hp-ci/hp-ci-<sha7>-<random>` pin. Otherwise create a delta Git bundle against the mirror's noibo in a temporary bare repo with read-only object alternates, transfer it over vpssync2's SSH endpoint/key/port, and fetch into that pin. No laptop `git push` and no bypass of `HPW_NO_PUSH`. Only the isolated CI work volume's noibo is pinned; the mirror's noibo stays owned by vpssync2. Checkout verifies HEAD equals the requested SHA. Pins/control directories are cleaned after each attempt.
- Upload only trusted runner/dependency helper files and the plan. Reuse verified dependency caches/build isolation on VPS2. Download only allowlisted `results.ndjson`, `DONE`, `container.log`, `f/<n>.log` and `j/<n>.xml`, with SHA/completion checks, regular-file checks, an output cap and finite transport timeouts. No source tree, dependency tar or node_modules returns to the laptop.
- One common finish/parser path handles local and remote results. `cycle`, classification, bisection, CI_OK/CI_FAIL/CI_SKIP/CI_FIXJOB, the two-open-CIFIX cap, job/spec formatting and CI_COVERED remain on the laptop. Main runs, reruns, previous commits and every bisect invocation use the same host selection.
- Retry remote infrastructure twice; then emit `CI_HOST_FALLBACK vps2 -> laptop failures=2 stage=<safe stage>` and latch laptop mode until restart. Per-test assertion failures/timeouts remain test results, not host failures. SSH stderr/argv/env/payloads are never included in daemon error logs. Cleanup targets only this attempt's random resources; remote cancellation, flock, stale-container handling and an outer worker deadline limit orphan work.
- Remote mode skips the laptop's 6000 MB free-RAM floor and keeps 1 GiB disk reserve for results. The remote worker and laptop fallback retain the existing RAM/15 GiB disk floors. Fallback waits safely when the laptop lacks RAM; it does not start a local container anyway.

## Verification

| Check | Result |
| --- | --- |
| `node --test phaseD/noibo_ci.next.test.mjs` | 22 pass, 0 fail/skip, 4.251 s; `UNIT_TESTS.log` |
| Original 16 `noibo_ci.test.mjs` cases, only import redirected to `.next` in a report-directory copy | 16 pass, 0 fail/skip, 2.371 s; includes parser/plans/bisect, job output and CIFIX write/cap/recovery fixtures |
| New `remote host contract` case against original daemon snapshot | Expected exit 1: `createRemoteRunner` is undefined; `FAILS_ON_BASE.log` |
| Primer selector in a HOST-only sparse checkout of the actual base SHA | `TEST_SELECT pass=22 fail=0 files=1 ms=3397`; `TEST_SELECT_HOST.log` |
| Real VPS2 smoke, two existing files | 2 files pass, 3 assertions pass, 0 skip/fail/fallback; 20.294 s; `VPS2_SMOKE.json` |
| Live daemon checksum | Still matches original `905311ebfec7d238d3a3fd5750a80b3212f48a1bf8b93f724e591fe91e08307d` |

New tests cover local/remote parser and raw-log byte equivalence, pass/fail/skip/missing/timeout/TAP fallback, exact pins and cold bundle fetch without source-ref writes, SSH/Docker retries and fallback latching, corrupted/truncated/wrong-SHA/unsafe-path responses, no secret leakage, runtime/output limits, memory guards, concurrency capping, remote bisect calls, identical CI_FAIL/CI_SKIP/CI_OK and CIFIX protocol text, and CI_COVERED with an open sent follow-up. All use temporary directories and injected SSH; they never run real queue jobs.

The HOST selector helper (`node jobs-out/OPS3/HOST_TEST_SELECT.mjs`) initializes the sparse base index, verifies no tracked diff, and adds only the actual staged runner/test pair under `tests/`. The selector reports `full=1/1` because this sparse checkout contains one HOST test file; no game-suite files are present or executed. This is HOST test selection, not a claim that the full game suite passed.

Broad selector attempts in the game worktree were bounded and incomplete: the moving `noibo` initially selected 205 files; pinning the original base selected 11. Recorded errors include absent host `esbuild`, the existing `C:\C:\...\basis_node.mjs` path, and NX21/G3a/G3c `ERR_UNSUPPORTED_ESM_URL_SCHEME` for `c:`. Pages did not finish before the outer deadline (120/180/270 s attempts); there is no final game-worktree TEST_SELECT summary. Those attempts are not reported as passed or as fully baseline-reproduced. No game/runtime code was changed to address them. Logs remain in the host report directory. The 47-minute full game suite was not run.

The smoke used exact noibo SHA `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31`, image `sha256:18762ad2691907cd28adbc993dca9328f127725a582a723341dca550949058b3`, server dependency volumes and these unchanged reproduction commands:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_jam_metrics.test.mjs
cd server && node --test --test-concurrency=1 test/g1_worldclock.test.js
```

Initial setup-only attempts caught the laptop pre-push guard and a bundle-fetch umask that made new pack files root-only; they did not execute test files. The final implementation fetches with umask 022 / sharedRepository=all, preserving private upload permissions. The three pack files created by that setup attempt were made readable. Final smoke succeeded; VPS2 afterward had no CI containers, pins or attempt directories and its CI flock was free. The independent vpssync2 daemon advanced the mirror's noibo during this job.

## Swap steps — orchestrator only

Do this in an idle window. These are instructions, not actions performed by OPS3. First run in Git Bash; all lists must be empty and every command must return zero. Check both machines even if starting in VPS2 mode. Labels include unnamed CI checkout/dependency helper containers.

```bash
timeout 20s docker ps --filter label=hp-ci=1 --format '{{.Names}}'
timeout 20s docker ps --filter name=hp-ci- --format '{{.Names}}'
timeout 30s ssh -p 6032 -i C:/Users/Admin/.ssh/hp_vps_ed25519 -o BatchMode=yes -o ConnectTimeout=15 root@160.22.106.84 \
  "set -e; docker ps --filter label=hp-ci=1 --format '{{.Names}}'; docker ps --filter name=hp-ci- --format '{{.Names}}'; flock -n /srv/hp/work/ci/noibo-ci.lock true"
```

Then in PowerShell, while still idle. If `ci/running` exists, wait for that attempt to finish before stopping the daemon. Verify the PID identity; do not stop a recycled PID. Preserve the backups. The new test resolves its sibling correctly after renaming.

```powershell
$taskPd = 'C:/Users/Admin/hp-world-work/phaseD'
$taskCi = 'C:/Users/Admin/hp-world-work/ci'
$taskStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
if (Test-Path -LiteralPath "$taskCi/running") { throw 'CI attempt still active; wait for idle' }
$daemonPid = [int](Get-Content -LiteralPath "$taskCi/noibo_ci.pid" -Raw)
$daemonProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$daemonPid"
if (!$daemonProcess -or $daemonProcess.CommandLine -notmatch '[\\/]noibo_ci\.mjs(?:"|\s|$)') { throw 'PID identity mismatch' }
Stop-Process -Id $daemonPid -ErrorAction Stop
Wait-Process -Id $daemonPid -Timeout 10 -ErrorAction SilentlyContinue
Move-Item -LiteralPath "$taskPd/noibo_ci.mjs" -Destination "$taskPd/noibo_ci.pre-OPS3-$taskStamp.mjs" -ErrorAction Stop
Move-Item -LiteralPath "$taskPd/noibo_ci.test.mjs" -Destination "$taskPd/noibo_ci.pre-OPS3-$taskStamp.test.mjs" -ErrorAction Stop
Move-Item -LiteralPath "$taskPd/noibo_ci.next.mjs" -Destination "$taskPd/noibo_ci.mjs" -ErrorAction Stop
Move-Item -LiteralPath "$taskPd/noibo_ci.next.test.mjs" -Destination "$taskPd/noibo_ci.test.mjs" -ErrorAction Stop
$env:CI_HOST = 'vps2'
$env:CI_CONCURRENCY = '16'
Start-Process -FilePath (Get-Command node).Source -ArgumentList "$taskPd/noibo_ci.mjs" -WorkingDirectory $taskPd -WindowStyle Hidden -RedirectStandardOutput "$taskCi/noibo_ci.out.log" -RedirectStandardError "$taskCi/noibo_ci.err.log"
```

Retain `CI_HOST=vps2` in the launch environment on subsequent restarts. Normal state, baseline and pending CIFIX records stay in place. Watch the next CI_OK/CI_FAIL and any CI_HOST_FALLBACK in existing logs; leave the first real full-suite run to this daemon. For rollback, wait for the same idle checks, stop only the verified daemon PID, restore the timestamped source/test backups, and restart with `CI_HOST=laptop`. Do not remove either machine's CI volumes during the swap.

## Expected laptop resources and limits

Offloading removes the laptop CI test container's **up to 5 GiB** working-memory allocation and up to 8 laptop test CPUs; a cold dependency build also moves its separate **up to 3 GiB** builder allocation to VPS2. These are configured caps, not measured savings from the tiny smoke. Windows/WSL may retain filesystem cache, so Windows available RAM may recover gradually. Exact-SHA bundle preparation and result parsing remain lightweight laptop work; per-test logs still consume laptop space. Existing laptop Docker volumes were retained, so this change claims no immediate reclaimed disk capacity. Future checkout/dependency churn occurs on VPS2.

The HOST implementation and isolated smoke are verified; a full game-suite pass and sustained VPS2 concurrency-16 behavior are left to post-swap noibo CI. The broad Windows game selector remains incomplete as recorded above.

GO is for the staged HOST runner: 22 new and 16 legacy tests plus the two-file VPS2 smoke passed. The swap remains orchestrator-owned.

STATUS: GO
