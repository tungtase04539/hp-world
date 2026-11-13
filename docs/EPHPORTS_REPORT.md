# EPHPORTS — fixture ports and Node deadlines

## EPHPORTS (2026-11-14)

BASE: `2d17603bd4b81b83f7f41777b71cb845db30990b` (pinned dispatch base; local noibo was not used).
HEAD (code tested and cloned): `ffdb71227e404af65a1ae19548157c97363443e1` on `mac/EPHPORTS`.
The final report-only commit follows this code commit; its SHA is recorded in
the external report. Host: native arm64 macOS, Node 24.22.2.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/EPHPORTS` (E).

Port 0 removes the fixed-port collisions. Clients receive the actual port by
argv, environment or file. Playwright's own profile stays under an isolated
TMPDIR; `--remote-debugging-port=0` is discovered from DevToolsActivePort rather
than from another job's Chrome. NX150 preserves an explicit NX150_PORT pin and
writes static-server.port. NX25 saves ports.json and reuses those ports in its
resume slice without changing the AsyncFunction parameters.

spawnBounded replaces GNU timeout with a Node deadline: SIGTERM to the owned
group, then SIGKILL after five seconds (Windows: child only). Its promise also
settles when pipe closure follows SIGKILL while a dead group is still being
reaped. An isolated real-child fault regression fails on the earlier helper
and passes after this correction; see deadline-race-red.tap and final.tap.

Diff: 13 code/knowledge files, 461 additions and 63 deletions, plus this report;
all 14 paths are in WRITE_SET. Existing assertions, UI content, tools, server,
production JS and xb5b's mock test are unchanged. KNOWLEDGE.md has 2 additions,
0 deletions immediately after J15. Incidental edits: none.

| Gate | Exit / result | Command and evidence in E |
| --- | --- | --- |
| A0 | 0; 17/17 | `dl 60 node E/a0.mjs`; requires.json, knowledge-context.txt |
| A1 | 0 | Requested pinned-base git grep plus portable boundary supplement; census.txt, census-summary.json |
| A2 BASE | 1, expected red | Final test overlaid alone on a detached pinned BASE; first failure `EPHPORTS helper missing`; base_red.tap, base_red.exit.json |
| A2 HEAD | 0; 7 pass, 0 fail, 0 skip | `dl 300 node --test --test-reporter=tap --test-concurrency=1 tests/v2/ephports.test.mjs`; final.tap |
| A3 | 0; both probes pass | `dl 60 node E/cdp_probe.mjs`; cdp_probe.json |
| A4 BASE | 0; 255 pass, no exclusions | Named 11-file set with register and concurrency 2; base-set.tap |
| A4 HEAD | 0; four runs of 262/262 | `dl 2100 node E/concurrency.mjs`; concurrency.json, conc_a/b.tap and per-round TAP |
| A5 selection | 0; FULL identified, not run | `dl 5400 node <MAC_ATTACH>/test_select.mjs --base 2d17603bd4b81b83f7f41777b71cb845db30990b --json --no-cache`; selection.json |
| A5 scoped run | 1; 54 base/env, 2 recovered transient failures | `dl 5400 python3 E/regression_run.py` invokes the unmodified selector APIs; regression.log, selection-scoped.json, base-env-comparison.json |
| A6 | 0; PASS before report commit | `dl 120 node E/a6.mjs`; a6.json, self_review.md |

`dl` is the job-owned Node deadline wrapper in E/deadline.mjs. Every selector
invocation had a 5400s deadline. No full suite was run. The supplied audit
context for §8e #111 was read; that audit entry is absent from the pinned
KNOWLEDGE.md (its §8e is weather). J15 and all 17 concrete BASE contracts pass.

Census: 197 distinct rows, 27 BIND and 170 MOCK.
On this BSD git grep, `\b` behaves as literal b; the exact requested command
and a POSIX boundary supplement are retained, including three raw-only hash
matches classified MOCK. Every row is labelled in census.txt. xb5b's 9222/8000
rows are MOCK only; its bytes match BASE. BIND rows outside WRITE_SET are
follow-ups and were not edited.

| Round | Clone | Exit | Pass/tests | Fail | EADDRINUSE | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | a | 0 | 262/262 | 0 | 0 | `conc_a_r1.tap` |
| 1 | b | 0 | 262/262 | 0 | 0 | `conc_b_r1.tap` |
| 2 | a | 0 | 262/262 | 0 | 0 | `conc_a_r2.tap` |
| 2 | b | 0 | 262/262 | 0 | 0 | `conc_b_r2.tap` |

Both clones were shared clones of the committed HEAD, with only existing
node_modules symlinked. Each pair ran concurrently with test concurrency 2.
All 12 SET files were included in all four runs. Both clones were removed.

Chrome: Chrome/157.0.8103.51, headless, `--disable-gpu`, about:blank,
one browser per private TMPDIR. port 59278, HTTP 200, closed in 704ms; port 59277, HTTP 200, closed in 692ms. Both connectOverCDP checks pass,
ports are distinct, browsers close within 30s and profiles are removed.
These are CPU/CDP functional probes, with no GPU or performance claim.

SELECTOR_FULL_SKIPPED: `tests/v2/fixtures/eph_ports.mjs được 48 test dùng (> 40)`. The task forbids FULL, so the raw FULL
`--run` was replaced by the union of the selector's per-file reach/name rules
and every named regression. This uses the supplied selector without editing
it and preserves its Mac-wide slot, quarantine, concurrency and exclusive-test
rules. Scope: 76 files; 75 executed, one
Darwin quarantine (`tests/fix2fu_watchdog.test.mjs`, WDMAC, /proc leak).
Final slot wait: 563.441s; it was not treated as a failure.

`TEST_SELECT pass=1028 fail=56 files=75 ms=648864 skip=10`

The 54 persistent failures reproduce on pinned BASE with the
same failed names and error fingerprints. Counts are 11 in
base-regression-failures.tap, 40 in base-regression-extra.tap, 1 in base-i1e.tap,
and 2 in base-build-guards.tap. No failed test or production JS/server/tool file
changed. Causes include the existing txp2c census entry, capture inventory,
Linux prctl and /proc requirements, existing NX21/import-graph findings, and
existing shipped-source text refusals. The build guard's login test uses
stub_wrangler and dry-run; it does not deploy or use a Cloudflare account.

- `tests/e10_hermetic_census.test.mjs` — base/env.
- `tests/net/nx79_road_scope_lifetime.test.mjs` — base/env.
- `tests/nx86_mackit_negative_fixture.test.mjs` — base/env.
- `tests/pages/build_pages.test.mjs` — base/env.
- `tests/v2/g3a_isolation.test.mjs` — base/env.
- `tests/v2/g3c_isolation.test.mjs` — base/env.
- `tests/v2/g4d_isolation.test.mjs` — base/env.
- `tests/v2/i1e_activation.test.mjs` — base/env.
- `tests/v2/nx07_migration_scope.test.mjs` — base/env.
- `tests/v2/nx21_port_isolation.test.mjs` — base/env.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — base/env.

The final run also hit one 20s child-process timeout in the unchanged
NX265 reporter test, counted as its subtest and parent failure. It is a
recovered transient, not an identically failing BASE case: the complete file
passes 64/64 on both final HEAD and pinned BASE in isolated reruns, with no
skips. See head-nx265-rerun.tap, base-nx265.tap and their exit JSON. The earlier
complete selector run also passed this file. No NX265 or reporter source was
changed. No unresolved new failure remains.

The selected browser-named g2_places tests use mock page controls. Selected
tests ran as supplied; existing skips are reported separately from the one
Darwin quarantine. The final EPHPORTS tests and all named fixture regressions
have zero failures and zero skips.

I1e reproduced an existing /proc exception and leaked descendants on both BASE
and HEAD. After its final assertion, only descendants verified under this job's
own process tree and cwd were stopped. PID/ancestry/cwd evidence is in
i1e-cleanup.json and regression-cleanup.json. This allowed the selected run to
finish without changing its assertions. The BASE worktree is removed after
comparison; a6.json records the final owned Node/Python/Chrome process audit.

Discarded-attempt disclosure: the first red capture continued into legacy
integration runners after the helper failure, and nx34b opened its legacy
default evidence path outside E. That attempt was stopped using verified
owned descendant PIDs; those external files were not inspected or cleaned.
The final tests guard integration execution on helper presence. The accepted
red was rerun on the detached pinned BASE with no syntax error, timeout or
skip. Evidence: base-first-attempt.tap, base-first-attempt-cleanup.json and
base-first-attempt-postcheck.json (zero remaining recorded processes).

Residuals: the stock box-only browser runners, nx25 archival base runner and
full-world diagnostics were not run on this Mac. Node HTTP/Python stubs,
static runner contracts and the real CPU Chrome probe provide the requested
Mac coverage. Linux and Windows execution is not claimed.

Follow-ups: continue_session.mjs (9229 and /proc); nx03/probe.mjs and nx05/nx18
serve/probe defaults (8177); nx27 (9222); NX150_REPORT runbook `--port 8177`;
other live BIND rows outside WRITE_SET, including j13aG_game.mjs. No push,
release, actual deployment, installation, download or paid API call was made.

STATUS: GO
