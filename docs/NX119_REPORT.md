# NX119 — Native Safari first-hour route

Job NYDa, branch `mac/NYDa`, dispatch source `ad37da55eb9216e1214e1d3bed643e2f106bee81`.
The tool and its pure controls are implemented. Native acceptance is incomplete:
the bounded capture stopped at the mandatory asset preflight, before acquiring
locks, exporting assets, starting the server or creating a Safari session.

The pinned asset commit `0120be106238e95d8db230ce960061a1defa15ec` exists locally.
Neither `refs/heads/assets-storage` nor
`refs/remotes/origin/assets-storage` exists in this checkout's repository.
Consequently its required ancestry cannot be established. No fetch, alternative
asset source, ref creation or incomplete cache publication was attempted.
This is an input/preflight blocker; no native game defect has been established.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NYDa/evidence/`.
Inputs were verified and unpacked only to
`/Users/macstudio/hp-world-work/jobs-out/NYDa/input/NYDa-in/`.
The tar SHA-256 is
`2b18597690c8533c3347e73eb772e9da92fe4b61b56bb48ecd56c0780a1dd333`;
all seven internal hashes and all 28 distinct dispatch source hashes match.

## Tool verification and route verdict

| Item | Result | Evidence |
| --- | --- | --- |
| Additive regression on unmodified base | Expected red, exit 1: new module absent | `base-red.log` |
| Attached regression on candidate | PASS, 1 test, exit 0 | `regression-final.log` |
| Owned `--self-test` | PASS, 10 groups, exit 0; pure Node, no browser | `self-test.log` |
| Pure fixture analyzer CLI | Clean exit 0; error exit 1; synthetic Node controls only | `pure-fixture-cli/summary.json` |
| Native clean/throw fixtures | UNMEASURED | Asset prerequisite failed before browser launch |
| Real Safari route and nine phone apps | UNMEASURED, `complete=false` | `capture/result.json` |
| Safari/GPU acquisition and release | UNMEASURED; no lease acquired | `capture/run-events.jsonl` |
| Owned cleanup for this run | PASS; zero sessions/servers/drivers were started | `capture/result.json` |

Pure controls cover missing/extra/duplicate/failed rows, malformed DTOs, page
errors, incomplete observers, tier/profile mismatches, immutable input, early
HTML injection and error/rejection/console/Worker observation. Virtual lock
controls cover old live owners, tracked and nested live children, malformed or
missing owners, dead-owner reclamation, replacement-token races, matching release
and retention while a tracked driver is alive. These controls do not certify a
native Safari lifecycle.

The real CLI uses the exported, pure `evaluateFirstHour`. It requires exactly
`origin`, `ch0`, `accept-job`, `eat`, `rest`, all nine unique app IDs, strict
successful rows, `complete=true` and an empty error array. Actual tier/profile,
native fixture exits and resource cleanup provide additional capture gates.

The native path contains one safaridriver session for fixtures and game, an
inline observer injected immediately after `<head>`, separate fixture/game event
streams, native pointer/keyboard actions and frame-hook context capture followed
by enabled `game.v2.whenV2Ready(game)`. It never invokes the extra smoke session or
global Safari quit. The shared lock protocol is
`<HPW_MAC_LOCK_ROOT>/safari.lock/owner.json`, with atomic mkdir, PID/token/tracked
PID ownership, a maximum 20-minute wait, dead-owner/child confirmation and token
rechecks. Matching release runs after owned cleanup, including an exit handler.
An unconfirmed DELETE-session retains the lock. No takeover uses age.

The cache path uses only the validated local asset commit, serializes
publication, streams `git archive` into a unique sibling directory, writes the
SHA `.complete` marker, then renames atomically. The loopback overlay serves the
worktree first and falls back to the cache only for `assets/` and `assets_lite/`;
it enforces containment, explicit MIME types and no-store responses. The access
log preserves HTTP status codes, including 404s. None of these native setup
operations ran after the failed prerequisite.

## Capture and unfinished acceptance

The required bounded command ran once from the checkout, with exit 1:

```sh
node "$IN/timeout.mjs" 5400 node tools/qa/mac/nx119_safari_first_hour.mjs --out "$OUT/evidence/capture"
```

Here `IN=/Users/macstudio/hp-world-work/jobs-out/NYDa/input/NYDa-in` and
`OUT=/Users/macstudio/hp-world-work/jobs-out/NYDa`.
Raw evidence is `capture-cli.log`, `capture-exit.txt`,
`capture/preflight.json`, `capture/result.json` and `capture/run-events.jsonl`.
The capture recorded `sessions=0 steps=0/5 apps=0/9 pageErrors=0`.
An empty error list without a browser is not evidence of an error-free game.

The exact route remains:

```text
http://127.0.0.1:<port>/index.html?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear
```

No port was allocated. Actual `__hp.tier`, `__hp.gpu`, browser version, effective
profile, viewport/DPR and config ID are all null because the browser was not
launched. Machine metadata is recorded in `capture/result.json` (native arm64
macOS); there are no phone measurements or performance claims. The URL has no
seed override; the game owns its RNG. No `aq=0` was appended.

| Required actions | Before/after state | Screenshots | Result |
| --- | --- | --- | --- |
| origin → visible ch0 → accept-job → eat → rest | null for all five rows | None | UNMEASURED |

| Required app surfaces | State/screenshots | Result |
| --- | --- | --- |
| jobs4, shop4, fleet, house, so, album, origin, npc-contacts | None | UNMEASURED |
| rep | None | UNMEASURED; its expected solo lock is not an online-functionality test |

The tool reads current phone lifecycle, passive and transit APIs. It selects a
real origin card/footer, observes visible ch0 before closing it through its own
control, accepts a real jobs offer, and uses native walking/gameplay for food
and bench rest. A legacy food minigame success without observed hunger recovery
fails. Missing mounts, remaining skeletons, UI error components and missing rep
lock surfaces fail. The tool preserves a broken UI and marks subsequent work
blocked; it does not inject wallet/needs/origin changes or success receipts.
These paths remain unverified on native Safari in this job.

## Selected tests and scope

The preview exited 0 with `full=false`, selecting 23 of 1,313 files. The host
primer and attached selector have identical SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
The required host invocation used the byte-identical primer path, with the
attached 1,800-second deadline and 120,000 ms test timeout:

```sh
node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run --test-timeout 120000
```

It exited 1. Its literal result is:

```text
TEST_SELECT pass=286 fail=3 files=23 ms=613820 skip=1
```

The full suite was never run. Raw logs are `selector-preview.json`,
`selector-preview.log`, `selector-run.log` and `selector-exit.txt`.

All three selected failures reproduce on the exact, clean dispatch base. The
two owned additions were temporarily moved outside the checkout and unstaged;
`git status --porcelain` was empty before each base execution. Both files were
restored and staged in `finally`. The source REQUIRES files were never edited.

| Classification | Selected failure | Base evidence |
| --- | --- | --- |
| base/env | I1e detached-grandchild cleanup | Same `ENOENT` scanning `/proc`, same owner `tools/qa/i1_boot_smoke.mjs:285:13`; base exit 1 |
| base/env | HEAD Pages build plan | Same assertion and ordered 2,033-item source-guard diagnostic list; base exit 1 |
| base/env | Stubbed deploy guard | Same assertion message, actual exit 1 versus expected 2; base exit 1 |

The Pages test uses `--dry-run` and its self-contained `stub_wrangler`; no real
account, deployment or network service was used. The grouped and name-filtered
Pages executions have different Node internal test-runner stack frames; their
assertion messages, owner locations and diagnostic values match exactly.
See `base-i1e.log`, `base-i1e-result.json`, `base-i1e-comparison.json`,
`base-pages.log`, `base-pages-result.json` and `base-pages-comparison.json`.
The bounded reproduction helper and its literal child commands are preserved in
`base_reproduce.mjs` and the result JSON files.

The inherited I1e test left its detached Node fixture and grandchild alive after
its Linux-only cleanup failed. Only those owned processes were closed after PID
ancestry/identity checks; `selector-env-cleanup.json` and the base result retain
that evidence. No browser was involved. These three base/env failures are not
assigned to NYDa and are not the reason for its NO-GO.

Final staged regression and self-test both exit 0 under their separate 60-second
wrappers. The final attached audit exits 0: 13 source contracts plus two Provides,
two allowed changed files, no outside files and zero changed-file brand hits.
See `self-audit.json`, `audit-final.log` and `diff-stat.txt`.
`tool-provenance.json` records the capture tool hash and the final hash; the only
post-capture code adjustment removed two trailing spaces outside string
literals. There was no semantic change or measured game-input change.

The 13 source REQUIRES and both Provides are checked by the attached audit.
The dispatcher's literal `NOIBO_MERGED I1eFUF` receipt was not supplied as an
accessible input; Git history confirms ancestor merge `40cca14f`, which is
supporting history and not a fabricated receipt. See `dependency-history.txt`.
No live queues/dependencies/logs or other job worktrees were searched or changed.

Only the two allowed new files are owned: this report and
`tools/qa/mac/nx119_safari_first_hour.mjs`. All measured game sources remain at
the dispatch base. No game, design, art, asset pin, generated source, Activities,
chess or fishing/kite owner decision was edited. No packages were installed,
network assets fetched, push/deploy/release performed or child agent started.

Lessons are recorded here because `KNOWLEDGE.md` is read-only for this task:
commit availability alone is insufficient asset provenance; native fixture
controls and native route acceptance must remain distinct from pure analyzer
controls; an unlaunched browser cannot establish zero page errors or GPU facts;
Safari lock ownership includes tracked driver lifetimes and token rechecks.

Final acceptance review: A1 FAIL (native fixture exits unmeasured), A2 FAIL
(five actions and nine surfaces unmeasured), A3 FAIL (native lock/session/GPU
evidence unmeasured; source and two-file scope are verifiable).
`self_review.md` records final commands, exits and evidence for every item.

STATUS: NO-GO: ASSET_PREFLIGHT — missing permitted assets-storage ancestry reference; native acceptance unmeasured
