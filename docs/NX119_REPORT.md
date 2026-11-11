# NX119 — Native Safari first-hour route

NYDac rerun, branch `mac/NYDac`, pinned source
`184485a6785ab14bccdf12b9ca5f164cd81ef5ca`. Evidence root:
`/Users/macstudio/hp-world-work/jobs-out/NYDac/evidence/`.

The asset prerequisite is fixed: both permitted assets-storage refs resolve to
`0120be106238e95d8db230ce960061a1defa15ec`, and ancestry succeeds. The native
capture reused its matching complete cache. Native route acceptance remains
incomplete because the host desktop is locked. No game defect has been established.

## Tool verification and route verdict

The pinned dispatch already includes the NYDa tool and report. The unchanged
attached additive regression therefore passes on this base (exit 0, one test),
instead of failing on a missing module. `base-red.log` preserves that result.
The new rerun regression detects a real inherited tooling gap: successful rows
with an obsolete source SHA or inconsistent context provenance were accepted.
It has two failures on the untouched pinned base (exit 1) and three passes on
the candidate (exit 0). See `rerun-base-red.log`, `rerun-final-green.log` and
`rerun-regression.test.mjs`. The same controls are self-contained in the owned
tool under `--self-test`; no attachment is required for that command.

The tool now uses the fixed dispatch SHA, rejects a substituted `--base`, and
validates supplied source/context provenance in the pure `evaluateFirstHour`.
The published minimal DTO remains supported. All five exact step IDs, all nine
unique app IDs, strict successful rows, `complete=true`, and zero page errors
remain mandatory. Actual tier 1/profile T1 are additional capture gates.

The first native attempt established the following:

| Check | Result | Evidence |
| --- | --- | --- |
| Pure attached staged regression | PASS, 1 test, exit 0 | `attached-staged.log` |
| Pure rerun staged regression | Base red → candidate green, 3 tests, exit 0 | `rerun-base-red.log`, `rerun-staged.log` |
| Owned staged self-test | PASS, 12 groups, exit 0, no browser | `self-test-staged.log` |
| Native clean fixture → real CLI | Exit 0, zero events | `capture/fixture-clean.json`, `capture/fixture-clean-cli/fixture-verdict.json` |
| Native throw fixture → real CLI | Exit 1, five raw events | `capture/fixture-throw.json`, `capture/fixture-throw-cli/fixture-verdict.json` |
| Error/rejection/console/Worker observers | All four observed before game navigation | `capture/page-events.jsonl` |
| Fixture/game separation | PASS; fixture events excluded from game errors | `capture/result.json` |
| Native screenshot usability | FAIL; retained screenshots are black | `capture/fixture-*.png`, `capture/appearance-before.png` |
| Five route actions / nine app surfaces | UNMEASURED | `capture/result.json` |
| Actual game tier/GPU/profile/config | null, route stopped before ready context | `capture/result.json` |

Observer behavior and CLI error rejection are verified. A black image and an
empty game error list before Start do not establish a rendered, error-free route.
The expected Reputation solo lock and its screenshot remain unmeasured; they would
not certify online functionality even if captured successfully.

| Required step ID | Before / after | Action screenshot | Result |
| --- | --- | --- | --- |
| origin | null / null | None | UNMEASURED |
| ch0 | null / null | None | UNMEASURED |
| accept-job | null / null | None | UNMEASURED |
| eat | null / null | None | UNMEASURED |
| rest | null / null | None | UNMEASURED |

All nine required app IDs are present as failed/unattempted rows: `jobs4`,
`shop4`, `fleet`, `house`, `so`, `album`, `rep`, `origin`, `npc-contacts`.
Every app before/after state is null and every app screenshot is missing.

## Native attempt and host blocker

The bounded command exited 1:

```sh
node "$IN/timeout.mjs" 5400 node tools/qa/mac/nx119_safari_first_hour.mjs --out "$OUT/evidence/capture"
```

`IN=/Users/macstudio/hp-world-work/jobs-out/NYDac/input/NYDa-in`;
`OUT=/Users/macstudio/hp-world-work/jobs-out/NYDac`.
`commands.jsonl` preserves literal commands, UTC timestamps and exits;
`capture.log` preserves CLI output. The attempt used one native Safari 27.2
session, one loopback static server, fresh owned storage and this exact URL:

```text
http://127.0.0.1:53215/index.html?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear
```

At `2026-11-11T11:20:29.684Z` the tool issued native pointer actions for the
visible male appearance control. POST `/actions` timed out after 30 seconds;
release-actions, failure-state reads and DELETE-session then also timed out.
No scripted click, gameplay write, origin pre-seeding or success injection was
used to continue. `capture/run-events.jsonl` retains the raw WebDriver failures.

The focused host probe at `2026-11-11T11:23:42.028Z` records both
`IOConsoleLocked=true` and `CGSSessionScreenIsLocked=true` in `desktop-state.json`.
An owned five-second display-wake attempt exited 0 but did not unlock the host.
Unlocking requires the local user; no password, login automation or host
preference change was attempted. A new bounded read-only desktop preflight
detects this condition before any subsequent Safari session is created. Its
controls cover locked, unlocked and unsupported probe output without host IO.
The guarded real CLI exited 1 with `browserSessionsCreated=0` and
`cleanupOK=true`; `capture-preflight/result.json` records the explicit
`NO-GO: HOST_DESKTOP_LOCKED` verdict. No second native session or static server
was started. The delivery probe at `2026-11-11T11:49:41.882Z` still records
both lock flags as true (`desktop-at-delivery.json`).

The Safari lease was acquired at `11:20:10.289Z` under
`<HPW_MAC_LOCK_ROOT>/safari.lock`, using atomic mkdir and PID/token/tracked-driver
ownership. The inherited GPU child lease was acquired at `11:20:10.291Z`; its
adapter arguments are Metal. This is lease evidence, not a GPU-rendering claim.
The native machine is arm64 macOS 27.2.0, Apple M5 Ultra; these are desktop
observations, not physical phone measurements. Fixture tier/GPU/profile are null
with explicit HTML-only reasons and per-fixture config IDs.
The fixture viewport was 1280×848 CSS pixels, DPR 1. The game config ID, effective
profile and actual renderer remain null; requested URL flags are not measurements.

After failed DELETE-session, safaridriver PID 70224 exited, with no tracked
children alive. The owned server closed and the GPU lease released. The Safari
lock was deliberately retained because session cleanup was unconfirmed.
`cleanupOK=false` is preserved. No global Safari quit or another job process/lock
was touched. No lock is stolen by age; dead-owner reclamation rechecks both the
token and tracked/nested children, matching the shared NYD protocol.
The later owned-resource check confirms that the capture process and driver
have exited and its GPU child lease is absent. The shared Safari directory now
has a different owner, which was left untouched. No normal Safari lock release
is credited to this failed attempt. See `owned-resource-check.json`.

All three retained PNGs are byte-identical black images (21,248 bytes each,
SHA-256 `5796ac4b51c945d9fe34512cbf4fcb0c8580f13e569940821f540a3cabd4a973`).
The access log has 1,021 requests: 1,015 status 200, five observer POSTs status
204, and one status 404 for `/favicon.ico`. No asset 404 was observed in this
bounded pre-Start interval. `capture-summary.json` preserves those counts and
the raw fixture/game separation. This does not certify later game requests.

The route tool retains native appearance/Start, hidden-title, frame-hook and
enabled-v2-readiness gates before t=0; real origin/ch0/job/food/rest controls;
and real phone mounting checks. Broken UI is preserved. Missing mounts,
skeletons, errors and absent expected reputation lock fail. All five step rows
and nine app rows are currently false with null before/after state because the
attempt stopped before Start. No route or app success is claimed.

## Tests, provenance and scope

The final-scope preview exited 0 with `full=false`, selecting 23 of 1,316 files.
The attached and host primer selectors have identical SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
The required host equivalent ran under the attached 1,800-second deadline:

```sh
node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 184485a6785ab14bccdf12b9ca5f164cd81ef5ca --run --test-timeout 120000
```

It exited 1 with this literal result:

```text
TEST_SELECT pass=286 fail=3 files=23 ms=592470 skip=1
```

The full suite was never run. See `selector-preview-final-scope.log` and
`selector-run.log`. All three failures reproduce identically on the exact,
clean pinned base and on the restored candidate:

| Classification | Test | Matching diagnostic |
| --- | --- | --- |
| base/env | I1e detached-grandchild cleanup | Same ENOENT scanning `/proc`, owner `tools/qa/i1_boot_smoke.mjs:285:13` |
| base/env | HEAD Pages plan | Same ordered 2,033-item source-guard list; assertion at `tests/pages/build_pages.test.mjs:178:10` |
| base/env | Stubbed deployment guard | Same assertion message and actual exit 1 versus expected 2; assertion at `tests/pages/build_pages.test.mjs:472:10` |

`base-reproduce.mjs` temporarily restores only the two owned files to their base
blobs, verifies an empty `git status --porcelain`, and restores candidate bytes
in `finally`. `base-reproduction-scope.json` records that clean base and branch.
The unchanged targeted commands, failures, stacks, assertion values and cleanup
receipts are in `base-*-reproduce.{log,json}` and
`candidate-*-reproduce.{log,json}`. `base-comparison.json` compares complete
failure values without Node stack frames; both fingerprints match exactly.
Every targeted base/candidate command exits 1; the comparison helper exits 0.

The inherited I1e test leaves a detached fixture and grandchild after its
Linux-only process scan fails. Only those known owned processes were stopped,
after ancestry, start-time and command-identity checks; see
`selector-process-snapshot.json`, `selector-fixture-cleanup.json` and the
reproduction receipts. The Pages guard test uses `--dry-run` and
`stub_wrangler`, without a real account or publication. These base/env failures
are not assigned to NYDac and are not the reason for its NO-GO.

Final staged attached regression, rerun regression and self-test all exit 0
under their separate 60-second wrappers. `commands.jsonl` has every literal
command and exit. `tool-provenance.json` records base, native-capture and final
tool hashes. Post-capture code adds the desktop guard, pure controls and
pre-Start metadata capture; the successful full native route remains unverified.
The first raw result retains an inherited `browser not launched` measurement
reason despite its proven session creation. The final tool records session
capabilities and a pre-Start snapshot with an explicit readiness limitation.
Missing game measurements in the first raw result were not filled in later.

The input tar SHA-256 is
`2b18597690c8533c3347e73eb772e9da92fe4b61b56bb48ecd56c0780a1dd333`;
all seven internal hashes match. `source-check.json` verifies all 28 distinct
FACTS source files against the pinned dispatch. Only KNOWLEDGE.md differs from
the older attachment snapshot; its current relevant Safari/I1/Mac sections were
read. Current lifecycle, passive and transit selectors/guards were reread.
The dispatcher-owned `NOIBO_MERGED I1eFUF` log receipt is not in the read-only
attachments. Git merge `40cca14f` supports dependency history; it is not a
fabricated admission receipt.

Only `tools/qa/mac/nx119_safari_first_hour.mjs` and this report are modified.
All game inputs remain at the pinned source. No game, asset, package, generated
source, Activities/chess/fishing/kite decision or work owned by others is edited.
No network/download/install, child agent, push, deploy or release was used.
The cache serves only assets/ and assets_lite/ after worktree lookup; the server
enforces containment, MIME and no-store. `capture/server-access.jsonl` remains
authoritative for every HTTP status, including 404s.

The unchanged attached audit checks all 13 source REQUIRES plus both Provides,
the two-file allowlist and changed-file `scanBrandText`. Its final evidence is
`self-audit.json`; `self_review.md` records the command exits and each acceptance
item. Diagnostic browser/hardware names are evidence, not added game content.

Lessons are kept here because KNOWLEDGE.md is read-only: an inherited additive
test may already be green on a rerun base; preserve that fact and add a real
base-red regression. Native Safari can execute scripts while a locked desktop
returns black images and stalls native actions. Check desktop availability
before claiming usable native evidence. Observer controls and route acceptance
must have separate verdicts.

Acceptance: A1 PASS (new base-red regression, staged pure controls and native
fixture exits); A2 FAIL (route/apps and usable screenshots unmeasured); A3 FAIL
(acquisition/session and source scope proven; normal Safari release and game
tier/GPU/config unmeasured). The retained native run reports `CAPTURE boot`;
the subsequent focused host diagnosis and guarded CLI establish the explicit
desktop-lock blocker. No game defect or likely game owner is invented.

STATUS: NO-GO: HOST_DESKTOP_LOCKED — native first-hour route and app evidence incomplete
