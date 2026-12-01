# Mac orchestration migration

MIG1 prepares an offline Mac port. The live laptop and final Mac orchestration
have not been stopped, started, copied over, pushed, deployed, or released.
`~/hp-port` is the read-only source; `~/hp-port-mac` is the working copy.
The Git payload contains the runtime scripts, tests and configuration examples,
not the archived game worktrees, historical evidence or account material.

## Configuration

`phaseD/env.mjs` owns the defaults. `source phaseD/env.sh` exports the same values
and puts Homebrew Bash and the six GNU gnubin directories ahead of system tools.
Set overrides **before** sourcing it. Do not change HOME or CODEX_HOME to select
paths; use these settings:

| Setting | Default |
| --- | --- |
| HPW_WORK | ~/hp-world-work |
| HPW_REPO | ~/hp-world |
| HPW_PD | $HPW_WORK/phaseD (state) |
| HPW_SCRIPT_PD | directory of env.mjs (code) |
| HPW_KIT | sibling mac-kit directory |
| HPW_SSH_KEY | ~/.ssh/hp_vps_ed25519 (path only) |
| HPW_CODEX_HOME | ~/.codex-mac |
| HPW_CODEX_X20 / HPW_CODEX_CX | ~/.codex-x20 / ~/.codex-hp |
| HPW_CLAUDE_REVIEW | ~/.claude-mac-review |
| HPW_CLAUDE_KEY_FILE | ~/.anthropic/console_key (owner provisioned) |
| HPW_TMP | $HPW_WORK/tmp |
| HPW_BREW_PREFIX / HPW_BASH | /opt/homebrew / its bin/bash |
| HPW_CODEX_BIN / HPW_CLAUDE_BIN | codex / claude on PATH |
| HPW_MAC_LOCK_ROOT | $HPW_WORK/.locks |
| HPW_MAC_GPU_SLOTS | 3 (range 1–3) |
| HPW_LOCAL_MAC | 1 on Darwin |

Homebrew packages: `coreutils gnu-sed findutils grep gawk gnu-tar bash`.
Bash is necessary: the queue uses associative arrays and lowercase expansion,
which Apple's Bash 3.2 does not support. No shell startup files are changed.
The packages were installed without privilege elevation during MIG1.

`CODEX=mac`, default jobs and Mac capability jobs all use local `jobs/hostq.sh`.
It invokes the repository's `tools/ai/oa_codex_retry.mjs` and `oa_codex.mjs` with
CODEX_HOME set to HPW_CODEX_HOME. `x20` and `cx` keep their configured homes when
present; an absent home emits `CODEX_ACCOUNT_FALLBACK` and selects the Mac account.
A fallback removes the cx model prefix/suffix. The Mac never needs macq SSH to
send work to itself. Set HPW_LOCAL_MAC=0 only to exercise the retained legacy
remote-lane compatibility code.

`sys.mjs` / `sys.sh` replace the orchestration's PowerShell observations:
ps PID/parent/start/command records, vm_stat free+inactive+speculative+purgeable
pages using its reported page size, df available KiB, and PID operations. PID
identity is rechecked before stopping an observed process. Mac session health
uses the local wrapper output directory, without traversing account homes.

GPU subprocesses inherit mac_compat.mjs. Repository gpulock imports resolve to
mac_gpulock.mjs and ANGLE uses Metal. Three independent jobs can hold pool slots;
a nested tool remains under its parent's Apple lease. Always use gpulock for a
real browser/Blender GPU tool. Lease tests in MIG1 used CPU fixtures only and do
not establish rendering performance. No D3D11 or SwiftShader GPU claims are made.

## Copy inventory and owner prerequisites

The supplied export has 10,250 files, including archived game worktrees. The
staging copy omits four credential-related evidence JSON files; it contains no copied
account homes. It lacks the actual pending queues, final_gate.log and advreview
state. A cutover cannot reconstruct running work or completed gates from this
export alone. Copy the missing non-secret state from a stopped, consistent
laptop snapshot before proceeding:

- phaseD/deps.json, gate/event logs, cursor offsets, daemon state and every queue
  (including .job/.sent/.running/.done/.rc and the logs used by review);
- phaseD/jobs specs/drafts, approach decisions, backlog and referenced inputs;
- advreview/args, twins.json and state (held/running/done decisions);
- box-attach and its complete primer, design/, gfx/design, claude-api ledgers
  and recent jobs-out reports/evidence;
- repository Git refs/objects required by the jobs. Reuse the existing Mac repo
  and integrate this branch's two Codex wrapper changes through owner review.

Do not copy ~/.codex*, ~/.claude*, ~/.ssh or any provider key store. The owner
signs into the Mac Codex account and Claude Code in their configured homes, and
provisions API/SSH credentials separately. The port never performs those logins.
The owner installs/opens Docker Desktop or OrbStack, signs in as needed and
provides the reviewed hp-box images before enabling the local container queue.
Existing laptop images may be linux/amd64; confirm architecture/compatibility
and keep CPU-rendered evidence distinct from real Apple GPU evidence.

Install advreview's locked dependencies in the final advreview directory. Review
its API spend cap and subscription fallback before allowing it to call a provider.
No provider request, SSH connection, Docker start, login or real job dispatch was
performed by MIG1.

## Cutover order (owner operation)

1. Review MIG1_REPORT.md and resolve its NO-GO items. Keep the new Mac queues
   paused. Take the consistent laptop snapshot after stopping its orchestration;
   reconcile every running job before any Mac runner can claim a matching stem.
2. Back up the snapshot with its logs/cursors byte-identical. Copy into a separate
   staging tree on the Mac. Never replay or rename a .running job automatically.
3. Source the intended final configuration. On that **isolated copy**, run
   `timeout 120 node phaseD/migrate_paths.mjs --copy-root <staged-tree> --dry`,
   inspect the count, then run the same command without --dry. It materializes
   configured paths in pending .job files, specs/drafts and review args. Running
   and done records, encoded overlap metadata, logs and offsets are preserved.
   Reconcile translated paths in any inherited running/held job explicitly.
4. Install only paths in phaseD/runtime-files.list into HPW_WORK (rsync with
   --files-from is suitable), then copy the reconciled non-secret state. Do not
   overwrite the repo's current checkout, archived worktrees or account homes.
   The final layout is HPW_WORK/{phaseD,advreview,mac-kit,...}; HPW_REPO stays
   separate. Preserve the real GPU lock root across all launch contexts.
5. Finish owner logins, dependencies and container/image checks. Run a fresh
   isolated verification copy; inspect selfcheck's actual missing state and
   daemon reports. Start the Mac while queues remain paused; check logs and PID
   ownership, then release a single reviewed CPU canary. GPU and provider/VPS
   canaries follow only after that succeeds. The laptop orchestration stays off.
6. Unpause remaining queues in the agreed order. If a canary fails, stop Mac
   daemons, preserve its state, reconcile completed/running stems and logs, and
   restore the owner's consistent checkpoint before restarting any old runner.
   Never run laptop and Mac consumers of the same queues concurrently.

## Start, stop and verification

Use `bash phaseD/start_all_mac.sh --dry` to print the plan, then
`bash phaseD/start_all_mac.sh` when the owner is ready. Each daemon runs under
nohup and GNU timeout for at most 24 hours; rerun start_all daily to renew exited
workers. A running owned worker is kept. Logs go to phaseD/logs/<name>.log and
PID/start/command identities to phaseD/run/*.pid.json. Unmanaged duplicates or a
reused PID cause a refusal. Concurrent controllers use an exclusive lock.
A stale controller lock requires inspection; it is never deleted based on age.

`bash phaseD/stop_all_mac.sh` stops only the recorded, matching process groups.
Its dry mode prints the action plan. It never kills by process name. No launchd
agents were installed. caffeinate runs with the daemon plan to prevent sleep.
The optional x20/cx quota monitors are omitted when their homes are absent.

Windows-only daemons **blackidle.ps1, gpuguard.ps1 and stayawake.ps1 are not
ported or started**. keywatch.sh is retired: the owner provisions credentials
outside orchestration. ship_server.sh and ship_ui3.sh refuse execution because
the Windows production release wrappers need a separate release migration.
The other historical release scripts remain data/code for review; MIG1 does not
execute a release or server restart.

Reproduce the isolated six-daemon pass (choose a fresh output directory):

```sh
timeout 180 node phaseD/verify_mac_port.mjs --source "$HOME/hp-port-mac" --out <fresh-evidence-dir>
```

It copies supplied state JSON, adds labeled fixture queue records and gates,
then runs depsd, stallwatch, selfcheck, specq, overflow and hostq once. Its preload
blocks remote/provider commands and real account IO. selfcheck's nonzero status
is kept as a diagnostic when daemons/history are absent; it is not a healthy
cutover certificate. hostq --dry parses assignments without evaluating job shell
code. The job stays pending. Full game suites in archived worktrees must not run.

Validation evidence and limitations are in MIG1_REPORT.md. Existing OPS2 tests
need their original jobs-out/OPS2/base bundle and draft inputs; do not invent a
replacement baseline to turn them green.
