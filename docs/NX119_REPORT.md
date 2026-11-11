# NX119 — Native Safari first-hour route (NYDacc)

Pinned dispatch: `6156f82476de218774a3a04bb98bed17aa4e4237`; branch `mac/NYDacc`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYDacc/evidence/`.
Primary native run: `capture-route-controls/`, 2026-11-11 14:40:01–14:41:54 UTC.

The earliest demonstrated game defect is **eat**: actual cooking, packing and
consumption remove one serving without recovering solo fullness. The complete
route fails. Rest remains unmeasured after a failed physical approach, and the
expected Reputation solo lock panel is not exposed by the current phone routes.

## Tool verification and route verdict

The import-safe, pure `evaluateFirstHour` is used by the CLI. It requires
`complete=true`, exactly five unique successful step IDs, exactly nine unique
successful app IDs and zero page errors. Supplied source, tier and profile
provenance must match the dispatch. Missing, extra, duplicate, failed, malformed
or truthy-only rows fail closed. Capture/cleanup failures also force exit 1.

The attached additive regression already passes on this inherited base because
both owned files exist. Its original exit 0 is preserved in `base-red.log`.
The new self-contained `rerun-regression.test.mjs` fails all three tests on the
untouched pinned base, exit 1 (`rerun-base-red.log`), and passes on the candidate.
It catches the obsolete dispatch pin, omission of unlocked-console lock keys,
and unverified display state. These controls are included in `--self-test`.
The tool also tests early observer installation, strict verdicts, boot readiness,
read-only walking plans, asset ancestry and PID/child/token-safe Safari leases.
G10/I1 food recovery and NX119/QA bench capture remain explicit TODOs; analyzer
controls reject the failed route. No active red defect test is merged.

Native fixtures use the same Safari session as the game. Clean control exits 0
with zero events; throw control exits 1 with five raw events covering error,
unhandled rejection, console.error and Worker error. The real CLI replays each
captured fixture for its exit verdict without launching another browser.
Fixture events are separate from game events. The primary game has zero page
errors; the food failure below is a measured state assertion, not a JS exception.

## Native route and earliest defect

Exact retained URL:

```text
http://127.0.0.1:57410/index.html?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear
```

Actual context: native arm64 macOS 27.2.0, Safari 27.2 (no simulator), Apple M5
Ultra host; `__hp.tier=1`, `__hp.gpu='Apple GPU'`, WebGL2 renderer `Apple GPU`,
`__hp.gfx.pipeline.describe().profile='T1'`. Viewport 1280×848 CSS pixels, DPR 1;
clear weather, frozen 10:00, solo, fresh owned loopback-origin storage.
Config ID: `e562b84cd2fb38ebcf594b90838f8f066535e596e4bb131e452b4cc327d28b32`.
Seed is null with the reason that the exact task URL leaves RNG ownership to the
game. These are desktop Mac observations, not phone measurements or GPU timing.

| Step ID | Observed before → after | Verdict / screenshots |
| --- | --- | --- |
| origin | origin null → sinh_vien; mentor n08_minh | PASS; step-origin-before/after.png |
| ch0 | visible v2story.ch0_sinh_vien.s01 → closed through its own Close button | PASS; ch0-visible.png, step-ch0-before/after.png |
| accept-job | no active task → accepted phu_bep, j4:b6c599dd-0000-4000-8000-000000000001 | PASS; step-accept-job-before/after.png |
| eat | food bag 1 → 0; fullness 99.37145644599308 → 99.35279907084791 | FAIL / GAME_DEFECT; eat-consume-before/after.png and step-eat.json |
| rest | standing → physical approach blocked; no seated pose | FAIL / CAPTURE; step-rest-before/after.png and step-rest.json |

Every primary step has timestamped before/after snapshots and attempt screenshots.
Only the first three steps pass. `complete=false`; exactly five step rows and
nine app rows remain in `capture-route-controls/result.json`.

Reproduce eating from fresh storage: choose male appearance and the enabled
Start/Solo control, wait for hidden title and enabled v2 frame-hook readiness,
choose sinh_vien, view ch0, accept the real phu_bep offer, and walk around the
measured building geometry to frontage rb-3835. At approximately
`(48.31299, 2, 31.41212)`, open Quán through the phone, enter a generic local
stall name through native Send Keys, rent and enter the indoor stall, use its
actual menu/cook button, buy ingredients, select the five correct ingredients
in the real minigame, cook, pack a serving and activate Eat one.

At 14:41:21.435 UTC the bag contains one banh_da_cua serving and fullness is
99.37145644599308. At 14:41:23.736 UTC the bag contains zero and fullness is
99.35279907084791. The owned interior is `quan:solo`. Raw assertion:

```text
G10/I1: food bag consumed but fullness did not recover
```

`step-eat.json` retains the full numeric error, stack, accepted task, input
receipts, IDs and state. `eat-gameplay.png`, `eat-cooked.png` and the consume
screenshots prove the actual gameplay. No wallet/needs setter, pre-seeded
origin, fabricated receipt or injected success was used.

Likely owner: **G10/I1 solo needs bridge**, `js/phone/quan.js:107` and
`js/v2/integration/solo.js:130–131`. The phone eat handler calls legacy
`completeFood`; the solo needs sink currently forwards drink events only.
`js/v2/solo/needs.js:103` exposes consumption, but this food UI does not call it.
All these files remain byte-identical to the dispatch.

Rest was independently attempted after preserving the failed food row and
leaving the healthy interior through its real Back to street control. The
read-only planner chose opera-tea seat 2 at `(18.04764, 67.81607)`; physical
movement stopped with 45.68 m to the active waypoint. No seated pose or energy
recovery is credited. This is a harness navigation limitation; no game movement
defect or game owner is inferred from it.

## Nine phone surfaces

All app attempts have timestamped before/after snapshots and screenshots under
`capture-route-controls/app-<id>-before/after.png` and corresponding JSON.

| App ID | Result |
| --- | --- |
| jobs4 | PASS, real job board |
| shop4 | PASS, real empty state |
| fleet | PASS, real initial locked state |
| house | PASS, real initial housing state |
| so | PASS, real journal mount |
| album | PASS, real empty album |
| rep | FAIL to expose the requested locked panel; expected solo policy observed as an absent launcher entry |
| origin | PASS, committed read-only origin |
| npc-contacts | PASS, real contacts mount |

`V2_APPS` sets `rep.soloOk=false`; `js/phone/registry.js:27–32` and
`js/phone/routes.js:43–45` exclude it from the solo launcher. Its retained Home
screenshot documents that exclusion. No Reputation mount or online functionality
is claimed. This expected policy is kept separate from the demonstrated food
bug. No missing mount, error chip or stuck skeleton is counted as successful.

## Host, assets, lifecycle and execution limits

Preflight confirms an unlocked console and powerd's awake-display assertion.
The capture uses `caffeinate -du --`; missing/locked desktop or unconfirmed
awake-display state stops with HOST_ENV before browser launch.
`desktop-state.json`, `host-preflight.json` and `host-display.json` preserve the
observations. No login, global Safari quit or host preference change is used.

The pinned asset commit is `0120be106238e95d8db230ce960061a1defa15ec`.
Both permitted local assets-storage refs prove ancestry. The existing matching
complete cache was reused. One loopback Node static server per CLI serves
worktree files first and cache files only under assets/ or assets_lite/, with
containment, explicit MIME, no compression and no-store. The primary access log
has 1,233 requests and one 404, `/favicon.ico`; no asset 404. It is authoritative.

The primary CLI creates exactly one Safari session for both fixtures and the
game. Its shared `safari.lock` acquisition, tracked driver PID, DELETE-session,
driver exit, server close, matching-token lock release and inherited GPU child
lease release are recorded in `run-events.jsonl`; cleanupOK=true. Acquisition
wait is bounded at 20 minutes; a live/unknown owner or child is never stolen by
age. Reclamation rechecks the token and child liveness. The unchanged NYDc tool
uses the same owner wire fields (pid/token/pids). Tokens are represented in this
tool's evidence by hashes. GPU adapter arguments are Metal; native Safari has
no Chromium flags. No D3D11 or software rendering is used for the GPU claim.

**Execution deviation:** this job made nine sequential corrective capture
attempts, each with one server and one Safari session. All were closed and all
failures remain preserved. The literal one-server/one-session-per-job condition
is therefore not met; A3 is FAIL for the overall job. No successful rerun hides
that violation. Six earlier attempt directories are preserved byte-for-byte in
`capture-history.tar.gz`, with every member hash verified against
`capture-history-manifest.json`; capture-final and capture-keyboard remain
separate. Their failures include premature Start, legacy-vendor assumptions,
physical navigation and Safari native input delivery. The primary run finally
reaches real food consumption. No further native capture is needed to report
that game defect; rest remains explicitly incomplete.

The bounded primary command (exit 1) is in `commands.jsonl`:

```sh
node "$IN/timeout.mjs" 5400 caffeinate -du -- node tools/qa/mac/nx119_safari_first_hour.mjs --out "$OUT/evidence/capture-route-controls"
```

`IN=/Users/macstudio/hp-world-work/jobs-out/NYDacc/inputs/NYDa-in`;
`OUT=/Users/macstudio/hp-world-work/jobs-out/NYDacc`.

## Tests, contracts and scope

The final-scope preview exits 0 with `full=false`, selecting 26 of 1,356 files.
The required host-primer command, under its 1,800-second wrapper, exits 1:

```sh
node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6156f82476de218774a3a04bb98bed17aa4e4237 --run --test-timeout 120000
```

```text
TEST_SELECT pass=322 fail=3 files=26 ms=534821 skip=1
```

The first selected run also exits 1:
`TEST_SELECT pass=322 fail=3 files=26 ms=767238 skip=1`.
`selector-run-final.log`, `selector-run.log` and `commands.jsonl` preserve both
runs and literal commands. The repeat follows the final shared asset-publication
lock filename correction. The full suite was never run. The single inherited
skip is the explicitly disabled R0_OV attachment test; no owned control is skipped.
Native capture is closed before selected tests run. The attached and host-primer
selectors have identical SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

All three selected failures reproduce identically on the exact clean pinned
base and restored candidate, so they are classified **base/env**:

| Test | Matching diagnostic |
| --- | --- |
| I1e detached-grandchild cleanup | ENOENT scandir /proc, tools/qa/i1_boot_smoke.mjs:285 |
| HEAD Pages plan | Identical ordered 2,054-item source-context/guard error array; tests/pages/build_pages.test.mjs:178 |
| Stubbed deployment guard | Identical strict assertion: actual exit 1, expected 2; tests/pages/build_pages.test.mjs:472 |

`base-reproduction-scope.json` proves HEAD=6156f82476de218774a3a04bb98bed17aa4e4237
and an empty `git status --porcelain` during base reproduction. Only the two
owned files are temporarily restored to base blobs; candidate bytes and staging
are restored in finally. The exact failing cases use the same register mode and
Node test timeout as the selector. Each base/candidate command exits 1.
`base-comparison.json` retains complete assertion values and error properties
and confirms exact matching for all three failures, excluding stack frames.
See `base-env-*.log`, `candidate-env-*.log`, `base-cases.json` and the immutable
reporter. No new selected-test failure is waived.

The inherited /proc helper leaves a detached interval fixture alive. Its known
owned parent and child are stopped only after ancestry, command identity and
start-time checks, preserving the failed assertion and allowing the unmodified
selector to finish. Receipts are in `selector-fixture-cleanup.json` and the
per-run resources JSON files. All remaining-process lists are empty. Pages
guard tests use dry-run and stub_wrangler; no real deployment or account action
is performed. These base/env failures are not the reason for this job's NO-GO.

Final staged attached regression (1 test), rerun regression (3 tests), and
self-test (15 groups plus two owner TODOs) exit 0 under separate 60-second
wrappers. The new regression is base red → final green; native fixture exits
are clean 0 / throw 1. The final audit checks all 13 source requirements, both
Provides and the exact two-file allowlist. One changed-report brand diagnostic
is the required measured Apple GPU hardware label; it is reviewed and retained.
No new game brand content is added. See self-audit.json and self_review.md.

Post-capture code changes are confined to pure controls/TODOs and the cold-cache
publication lock name, which now agrees with NYDc's `<sha>.lock`. The existing
complete cache was reused during native captures; cold export/publication is
N/A for these measurements. Capture/final tool hashes are in
`tool-provenance-final.json`; no later edit is claimed as newly captured native
behavior.

The input tar SHA-256 is
`2b18597690c8533c3347e73eb772e9da92fe4b61b56bb48ecd56c0780a1dd333`;
all seven internal hashes match. `source-check.json` verifies all 28 distinct
FACTS sources against the pinned dispatch. KNOWLEDGE.md, js/phone/origin.js,
js/gfx/index.js and mac-kit/mac_gpulock.mjs differ from the old attachment and
were reread, together with current lifecycle, solo/passive and transit UI code.
The dispatcher-owned `NOIBO_MERGED I1eFUF` log receipt is absent from these inputs.
Git merge 40cca14f supports dependency history; it is not an admission receipt.

Only tools/qa/mac/nx119_safari_first_hour.mjs and this report are changed.
The rerun base already contains both files; they are maintained rather than
falsely reported as new. Game/assets/packages/generated data and all owner
choices remain unchanged. No push, deployment, release, download, install,
sudo, credential access or child agent is used. KNOWLEDGE.md remains read-only.

Lessons for the integrator: omitted lock booleans can mean an active unlocked
console; verify the display independently. Wait for loading and aria-disabled
Start gates. Retain native click receipts: Safari pointer/element acknowledgments
after text entry did not always deliver clicks, whereas native Enter did.
Use actual interior menu controls when the launcher is hidden. Successful food
inventory consumption does not establish needs recovery. Separate capture
limitations, expected solo policy and measured game defects.

Acceptance at delivery: A1 PASS (new base-red regression, staged pure controls
and native fixture exits); A2 FAIL (food defect, rest unmeasured, locked
Reputation panel absent); A3 FAIL (repeated per-job capture startups). Final
command/audit and item-by-item receipts are recorded in evidence/self_review.md.

STATUS: NO-GO: GAME_DEFECT eat
