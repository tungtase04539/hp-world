# NXOb / NX60: retry a rejected job reservation

Dispatch: `01fd161dfe8a5a272bcb9d5a369b71ca93060f0c`, branch `mac/NXOb`.
Reference facts were inspected at `4f22ee02d0958ba811df963efac24cf5301adaed`;
the dispatch source still has the recorded phone, runner and lifecycle hashes.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXOb` (OUT).
INPUT is `OUT/input/NXOb-in`; command arguments are expanded in
`OUT/commands.json`. Runtime: Node v24.22.2, darwin/arm64 (`OUT/runtime.json`).

## Change and result contract

The phone installed its runner before awaiting the reservation. A refused or
failed reservation left `result === null`, so the existing guard swallowed every
later acceptance, including the ErrorChip retry.

`accept()` now retains the selected offer and a local attempt across `await`.
When start fails with `startedAt === null`, it disposes that provisional attempt
and clears runner/offer/reply/HUD/minigame only while that attempt still owns the
phone state. It rethrows the original error for the real lifecycle ErrorChip.
No interval starts on failure. A late successful start disposes only its local
attempt when the view is stale or ownership changed.

The in-flight/active/submitted guard stays in place. An accepted reservation
whose plugin mount throws retains its active runner, including a start time of
zero. The existing limitation in that branch remains: no running HUD or interval
is installed after the plugin throws. This change adds no cancellation command,
authority, wallet, service, producer API or release gate.

## Dependency gate

Dependency proposal: require the real Jobs4 client/runner from G2d and the phone
lifecycle, G14 kit and shared test DOM from I1d. There is no sibling NXO dependency.
All nine dispatch source contracts pass (`OUT/a1-requires.log`).

The task assigns merge-log markers and DEPS_OK validation to trusted
precheck/depsd; this authorized dispatch relies on that upstream gate. The local
obligation is the independent source-contract recheck above. No trusted gate log
was included in the bundle or available in this checkout, so this report does
not claim to have independently read its bytes. `OUT/dependency-assessment.md`
records this boundary. The initial Git commit-body probe was not authoritative;
Git ancestry is not used as a replacement for contracts or merge-log evidence.
No marker was fabricated and no dependency/control file was changed.

## Regression and acceptance evidence

The new test uses real phone mount, createJobs4Client/createRunner, G14 and
withTestDOM. The primary path supplies transport/tables/a valid plugin through
params, with `game={}` and no game.jobs4/game.v2. The plugin supplies id, mount,
group, roles, makeTask, score and minDurationS. Registry enablement uses an
explicit empty search/build flag on a context without scene/camera/renderer and
restores the previous flag in finally. Timers and the shared DOM are also
restored in finally. Button actions await the returned view.run promises;
the void ErrorChip retry awaits its deferred transport and the real aria-busy
transition, without sleeps.

| TASK coverage | Evidence |
| --- | --- |
| accepted:false, rejected promise, synchronous throw; different offer and same-offer retry | NX60 tests 1–6 |
| duplicate pending clicks, active guard, zero refusal mounts/timers, exactly one successful mount/interval and clean teardown | tests 1–6 |
| close before success/refusal/rejection; old settlement after close and remount | tests 7–8, 10–11, 13–14 |
| account identity observed by the lifecycle before old settlement, followed by remount | tests 9, 12, 15 |
| accepted plugin mount throws; preserve active start time zero and original error; no HUD | test 16 |
| supplied real client and its callback, submitted guard, fractional event envelopes, exact request/receipt replay, input disposal | test 17 |

The regression was written and run before production edits. `OUT/base-red.tap`
has 11 pass / 6 fail / 0 skip / 0 TODO (exit 1): all six failures are the intended
`transport.accept` count, actual 1 versus expected 2. Production SHA-256 was
`261f530ffaaeaed647dda9f2f8820bcfcc32576981218e01caac1afe226ede09`.
`OUT/base-red-source.json` proves the production source was unchanged.

The same test command on the fix (`OUT/final.tap`, exit 0) has 17 pass / 0 fail /
0 skip / 0 TODO. `OUT/regression-identity.json` records the identical test SHA-256
`caa22917f5712f4db7c17f5675253849aa1405c22182b092091b921819b59f7f`.

```sh
node "$INPUT/deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx60_jobs_accept_retry.test.mjs
```

| Gate | Result / evidence |
| --- | --- |
| A1 input SHA, archive entry safety, six manifest hashes | PASS: bootstrap.log, a1-inputs.log; exit 0 |
| A1 nine required source contracts at captured dispatch | PASS: a1-requires.log; exit 0 |
| A2 behavioral base red and unchanged regression green | PASS: base-red.tap, final.tap, regression-identity.json |
| A3 bounded selector and required compatibility paths | PASS for this change: both bounded runs complete; all six failures reproduced on base; required compatibility green |
| A4 world/render/GPU | PASS: no world/render edits; no browser, GPU reservation or rendering claim |
| A5 contracts/Provides/scope/brands/diff | PASS: a5-final.log, scope.json, diff-stat.txt, diff.patch; no brand hit or outside path |

## Selected tests and inherited failures

The bounded plan is full=false. The staged selector and requested native primer
selector have identical SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`
(`OUT/selector-identity.json`). `OUT/selection.json` and
`OUT/selection-with-report.json` both select 80/1291 files with full=false; adding
this report changes no selected path. `OUT/selected-files.txt` retains the list.
No full suite is used. Each selector runs one test file at a time.

```sh
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
```

Literal staged result (`OUT/selected.log`, exit 1):

```text
TEST_SELECT pass=923 fail=6 files=80 ms=1011733 skip=11
```

The separately requested native primer invocation also ran over the same
80-file selection (`OUT/primer-selected.log`, exit 1):

```sh
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
```

```text
TEST_SELECT pass=923 fail=6 files=80 ms=726065 skip=11
```

`OUT/native-selection-comparison.json` verifies the same failure names and
ordered build diagnostics, with zero new failures. `OUT/primer-command.json`
records the exact native child arguments. An external supervisor stopped only
the already-failed I1e worker with lingering handles after 30 seconds; all its
assertions had completed and both runs retain the same 404 v2 outcomes. Its
process ownership record is `OUT/primer-interventions.json`. No affected file was
removed from either run.

The selected list includes i1d_apps, i1d_lifecycle and i1d_followup. The only
missing required paths were i1d_online, i1d_swap, g2d_host and g2d_solo; they ran
once as the exact four-file supplement (`OUT/compatibility.tap`, exit 0):
29 pass / 0 fail / 0 skip / 0 TODO. All seven required compatibility files pass.
The selected server group also passes 166/166. The 11 selected skips are
pre-existing environment guards, retained with their reasons in the selector
log; the owned NX60 test has no skip or TODO.

| Existing failure | Classification / base evidence |
| --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | base: identical ungated tests/npc5/nk1b.test.mjs host-path entry; base-inherited.tap |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base: identical crane.js preservation hash mismatch; base-inherited.tap |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env: identical ENOENT scandir /proc and lingering handles; base-i1e-probe.tap |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base: all 2033 build diagnostics match in order; base-pages.tap, build-failure-comparison.json |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base: all 2033 build refusals match in order, exit 1 versus expected 2; existing stub and dry-run only |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base: all 2033 build diagnostics match in order; base-pages.tap, build-failure-comparison.json |

The I1e worker was stopped only after its assertions had finished and its
existing /proc error kept handles alive; the selector retains that failure.
`OUT/selected-hang-intervention.json` records its owned process tree. The base
probe hit its 30-second deadline with the same named error; its detached fixture
processes were identified by exact fixture command and scratch working directory
and cleaned (`OUT/base-probe-cleanup.json`). No assertion or serial policy was
changed. External scratch contains captured base source and shared, preinstalled
dependencies; this checkout was never reset and no other worktree was modified.
`OUT/base-pages.tap` has exactly the three named build failures (exit 1, no
skip/TODO). `OUT/build-failure-comparison.json` compares their complete ordered
diagnostic lists by SHA-256; it is not a comparison of failure totals alone.
`OUT/inherited-failures.json` retains all six exact failure names and unchanged
test-source hashes; `OUT/selected-skips.txt` retains all 11 skip reasons.

## Scope, limitations and handbook lessons

Only `js/phone/jobs4.js`, the named NX60 test and this owned report are changed.
Runner, lifecycle, shared fixtures/rules, policy, feature flags, owner numbers,
Activities tabs, chess host API, fishing/kite behavior, assets and generated
world files are unchanged. No installs, downloads, push, deploy or child agents.
Final whitespace, scope and changed-file brand checks pass with the existing
validated allowlist. The final diff contains exactly these three allowed files;
the complete stat and patch are retained in OUT. The complete report is copied
to `OUT/NXOb_REPORT.md`; mandatory item-by-item review is `OUT/self_review.md`.

Append-ready lessons:

- A null result on a provisional runner is not proof of an active reservation;
  distinguish pre-accept failure using its published startedAt snapshot.
- Keep the local attempt across await and check ownership before clearing state.
- Await view.run for the failed button before testing a second click, so busy
  cannot conceal a stale-runner defect. Observe void retries through transport
  settlement and aria-busy, rather than arbitrary delays.
- A server-accepted task remains active if local plugin mounting fails; recovery
  of the missing task HUD requires a separate change within the owner scope.

STATUS: GO
