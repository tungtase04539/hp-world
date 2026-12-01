# NX64 / NXPa — Needs HUD ownership

Immutable archive base: `d24f67b35f74ec86c93046c7ce06889d62ef0bd3`.
Initial HEAD equals that root; initial working tree was clean. Input source SHA:
`a4e24dac265285d2ceb3507b4b8fc94fd50a1465`; binding approach/source SHA:
`644e388b3f4bf1904f9191feb35c60cfccfa2ab4`. Current cited source was re-read;
all three facts.json source hashes match. Input manifest validation passes.
Evidence is retained in `/work/evidence/nxpa/`.

The old module-wide values slot was assigned by every update. After mounting B,
a delayed update from A could replace B's effects and publish a stale event;
disposing A could then clear the slot. Each mount now has a `{values}` token.
The newest mount claims ownership immediately before its initial update, after
DOM setup. Every live mount maintains its own DOM and masked values, while only
the owner writes its token values and emits deduplicated `hp-v2-needs` events.
Disposal clears only its own ownership token and emits no event. No older mount
is revived. Frozen neutral effects and public signatures are preserved.

The new regression was written and run before production edits. The definitive
base run has 4 pass / 3 behavioral failures, exit 1 (`base_fail.txt`), including
`NX64 late A update must preserve B effects`. The same test and fixture pass
7/7 after the fix, exit 0 (`green.txt`, hashes in `red-source-hashes.txt` and
`green-source-hashes.txt`). Earlier fixture-development attempts are retained
separately and are not the accepted behavioral red evidence.

The regression covers stale update/STATS/solo refresh, both disposal orders,
repeated disposal, detached late calls, disabled/throwing DOM setup, independent
needs masks, unrelated masks, invalid values, threshold boundaries/clamping,
hidden viewer preferences, real solo adapter refresh, exact event sequences
and deduplication. Every successful mount unsubscribes once; DOM nodes, CSS
links and listeners return to the fixture baseline in test cleanup.

## Verification

The exact focused command passed 10/10 (`focused.txt`, exit 0):

```text
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g10_hud.test.mjs tests/v2/g10_needs_math.test.mjs
```

The selector JSON was inspected before execution: `full=false`, no truthy
top-level reason, 171 of 1294 tests selected. The literal selected line is:

```text
TEST_SELECT pass=2396 fail=13 files=171 ms=990284 skip=23
```

The regression deadline was 180 seconds; selector JSON and run deadlines were
120 and 1800 seconds respectively. Both selector invocations used
`--base d24f67b35f74ec86c93046c7ce06889d62ef0bd3`. JSON exited 0, the selected
run exited 1, and all raw output/true exits were retained with `pipefail` and
`tee`. No full suite or full fallback was run.

The selected command exited 1, but every one of the 13 failing test names was
reproduced with the same immutable base in detached worktree logs. They are
inherited and unrelated to this patch: E10 external-input census and XB2a
kit isolation (`inherited-base-root.txt`), SENS1 preservation hash
(`inherited-base-sensitive.txt`), NX34b's unavailable pinned history
(`inherited-base-nx34b.txt`), and the eight NX76 tests' unavailable default
NX08 session (`inherited-base-nx76-default.txt`). The machine classification
is recorded in `failure-classification.json` with `new=[]`; no selected failure
is unexplained. A separate NX76 run with an explicit output directory passed
8/8, confirming the default-session failure is environmental, but it is not
used to hide the same-base default failure.

Attached `check.mjs` passed all 6 Requires, all 3 Provides, allowlist scope and
changed-file brand checks. The whole-tree brand scan passed with `0 hits, 77
allowed, 0 stale`; the changed report had zero prose brand candidates. Scope
audit records exactly four allowed paths, one existing production file, regular
files only, fixture size under 128 KiB and no added todo/skip. The host merge
log gates `^NOIBO_MERGED G10F\s` and `^NOIBO_MERGED I1cF\s` remain admission
checks delegated to the host; the flattened box root contains no host log, so
no marker is fabricated here.

Final diff/status and whitespace checks cover all four allowed paths; existing
focused tests, shared effects and CSS retain their exact base bytes. Every
successful HUD mount releases its subscription, click listener, element and CSS
link. Baseline reruns had explicit 180-second deadlines; their external detached
worktree was removed with a 120-second cleanup deadline, exit 0. No owned
browser or fixture child remains. `/work/evidence/nxpa/self_review.md` maps
A1–A5, Provides, exact commands/exits, inherited failures and final handoff.

Browser/GPU/diag is not applicable: production changes are confined to the HUD
ownership lifecycle. Node DOM doubles certify lifecycle behavior only. No
world/render/CSS/shared-rule/solo-authority change was made.

Append-ready lesson: module-level UI effects need an explicit mount token, and
ownership must be claimed only after setup succeeds. The owner token must guard
both effect publication and disposal; per-mount DOM/value updates can continue
for stale mounts without affecting the current owner.

Post-commit acceptance ran the same selected checks again and independently
classified all five failing files as preexisting, with no new, unknown or
unattributed failures. Its literal second-run line is
`TEST_SELECT pass=2396 fail=13 files=171 ms=985792 skip=23`.
It nevertheless exited 1 solely for `evidence_empty`: the primer parser captures
the sentence-final period in task line 3's `OUT=/work/evidence/nxpa.` as a second
directory named `nxpa.`. The actual assigned `nxpa/` directory contains all
evidence. `accept-path-probe.json` reproduces this parser error; original raw
acceptance output and classification are in `accept-check.txt` and
`accept-check.json`. The parser and task attachment are outside the write set.
No dummy evidence directory or altered task was used to conceal the failure.
The implementation is complete; acceptance of the original task awaits the
external parser correction. This report therefore records PARTIAL honestly.

STATUS: PARTIAL: external acceptance parser mistakes OUT sentence punctuation for directory nxpa.
