# I1e report — attempt B, 07/11/2026

STATUS: NO-GO. The internal build and server tools exist and focused tests pass,
but the required artifact, full smoke, aggregate proof and full-suite gates are
not complete. The smoke action matrix is also unfinished in I1e code; supplying
missing host inputs alone will not make this candidate pass.

BASE: `dc103e510a2c26d5d75177d8edbf6c3941e9bdfa`. Inspected host:
`300f0e0f24be64a01473503cf4f086ef0e3829d7`. Initial implementation commit:
`7b2e285e891512031a82ef9940c74481b713e710`. Evidence, including the final commit
receipt and self-review, is under `/work/evidence/i1e/`.

## Implemented behavior

`tools/v2/internal_build.mjs::planI1InternalBuild` adds the separate inclusion
overlay to the committed public manifest and calls the unchanged `planBuild`.
It retains deny/provenance/sign/brand/QA-strip checks, includes v2 content, kit
CSS and dependencies, workers and wasm, and writes exact planned bytes plus
SHA-256 receipts only to a fresh absolute evidence directory. The local site
configuration keeps the existing explicit server URL option. No public builder,
manifest, index, main, NPC producer, runtime integration, migration or asset was
edited. Nothing was uploaded, deployed or pushed.

`internal_serve` binds only loopback, redirects `/` or `/index.html` only when no
v2 query key exists, and serves unchanged HTML and source bytes for explicit
`v2=0`, `v2=1`, empty and duplicate query values.

`server/scripts/i1_internal.mjs` starts a separate process with ephemeral
loopback ports and memory PGlite. It supplies both flags consistently, including
explicit off, uses generated auth in IPC memory, never reads/writes `.env`, and
awaits the actual `whenI1Ready`. Missing feature/source errors abort startup.
Tests check real auth/online connection, feature inventory, parent environment
identity and disposal. Fixture mode explicitly performs G21 before starting the
server; ordinary startup reports zero G21 migration runs.

Fresh and legacy G21 fixtures use the real migration export and real discovered
features. Dry-run leaves the dump unchanged, apply matches the exact plan,
second dry-run has zero data rows, and repeat apply writes zero rows/receipts.
Fresh has zero rows; legacy has 87 rows and eight receipts. Existing wallet
ledger, legacy XP and Sổ reward rows remain equal. Evidence:
`g21-final/g21-fresh.json`, `g21-final/g21-legacy.json`.

## Commands and focused results

```sh
BASE=dc103e510a2c26d5d75177d8edbf6c3941e9bdfa
timeout 120 node /work/attach/I1e-in/check.mjs requires /work/repo "$BASE"
timeout 120 node /work/attach/I1e-in/check.mjs provides /work/repo
timeout 120 node /work/attach/I1e-in/check.mjs inputs /work/repo
timeout 120 node /work/attach/I1e-in/check.mjs scope /work/repo "$BASE"
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_*.test.mjs
timeout 1200 bash -c 'cd server && node --test --test-concurrency=1 test/i1e_*.test.js'
timeout 600 node tools/v2/internal_build.mjs --out /work/evidence/i1e/internal --json
timeout 3600 node tools/qa/i1_boot_smoke.mjs --base /work/base-I1e --internal /work/evidence/i1e/internal --out /work/evidence/i1e/boot --i1-files /work/attach/I1e-in/I1_FILES.txt
timeout 120 node tools/waterbfs.mjs
```

| Check | Result | Evidence relative to `/work/evidence/i1e/` |
| --- | --- | --- |
| Requires / Provides / scope | PASS | `requires-final-2.log`, `provides-final-2.log`, `scope-current.log` and final gate receipts |
| Inputs | FAIL | `inputs-final-2.log`: stale `PREFLIGHT_GAPS.md` checksum and PENDING cumulative provenance |
| Exact focused client command | PASS 8/8, zero skip | `e1-client-current.tap` |
| Exact focused server command | PASS 7/7, zero skip | `e1-server-final.tap` |
| BASE red, copied tests only | PASS for new implementation boundaries | `base-red-client-reviewed.tap`, `base-red-server-reviewed.tap`: missing implementation modules, not missing test files |
| G21 fresh and legacy | PASS | `g21-final/`, server TAP |
| Water BFS | PASS, five destinations | `waterbfs.log` |
| Real internal build | FAIL, 2,994 diagnostics | `build-final-exact.json`, `.stderr`, `.exit` |
| Smoke preflight | FAIL before launch, zero I1e Chromium launches | `boot/summary.json`, `boot-command.log` |
| Changed-file brand scan | PASS, zero hits | `changed-brand-final.json` |
| Whole-repo brand CLI | FAIL, two unchanged runtime hits | `brand-final.json` |

The real build has no output artifact. The asset Git pin
`7e488f9fb56ce25704c1598d50683d8f0e1cac23` is absent. Existing policy/reference
checks also reject the current source, including the `Street View` text in
`content/v2/so16/titles.json`. No permission/provenance rule was weakened and no
unchecked local asset was substituted. These are concrete failures, not a claim
that build success follows from the unit fixture.

## Full suites and comparisons by name

The required command ran once on final:

```sh
timeout 2700 node /work/attach/I1e-in/suites.mjs /work/repo /work/evidence/i1e/final
```

It aborts while enumerating `tests/fixtures/gfx_xb3/design/XD1/data`, before any
test. The same attached runner aborts at the same path on BASE
(`final-suites.log`, `base-runner-confirmation.log`). The attachment was not
changed. Supplemental runs retained inventories and TAP but were incomplete:
initial client run reached 2,684 top-level records then hung in
`tests/net/interior_lifecycle.test.mjs`; later continuations were interrupted,
last at `tests/v2/g4c_rules.test.mjs`. No complete server inventory ran. The
inventory is 884 client files and 279 server files; the earlier 883-client
inventory preceded addition of the smoke test. Do not add partial TAP totals:
`supplemental-summary.json` records overlaps, skips, TODOs and interruptions.

There are 23 distinct observed not-ok rows across those partial runs, including
two TODO failures (`all-observed-failures.json`). The first comparison set has
20 rows; `base-targeted/comparison.json` preserves each test name and command.
Initial 18 matches included the two TODO failures. Two mismatches came from the
archive lacking Git metadata: E10 could not enumerate tracked files, and XB2a
silently omitted its consumer scan. Re-running against the original object DB
with an external BASE index resolved those two (`base-targeted/git-metadata.tap`
and `final-targeted-git.tap`). E10 initially found two I1e test environment
contracts missing; they were fixed in this session. Current E10 reports the
same 11 pre-existing files as BASE (`e10-current.tap`), with no I1e additions.

The three later rows are retained separately. G15d's import-only test was
rejected by the supplemental no-browser guard because its child source mentions
the box screenshot helper; its exact named rerun passes on BASE and final
without launching a browser. This is an I1e diagnostic error, not an inherited
product failure. G3a fails on the missing `g3-base` reference on both sides. G3c
fails its pinned `props.js` bytes on final but skips on the archive because its
own test checks for a literal `.git` path; this remains unmatched and is not
called inherited. See `base-targeted/tail-failures.tap`, `final-tail-failures.tap`.

The old migration pin is impossible on the delivered schema: both named
`migration 220` tests expect current 232 but actual current is 242 on BASE and
final (`base-targeted/migration-pin.tap`, `migration-pin-final.tap`). Their guards
and all migration files remain unchanged.

The initial supplemental suite launched at least three Chromium sessions via
A9 raster, club form and E9 raster tests. This violates the one-browser limit.
`browser-audit.json` retains the observations. No I1e game browser was launched
and no browser was launched after discovery. The later browser guard does not
repair that process violation. All diagnostic child processes were stopped.

## Off/public proof and binding resolutions

Local `offGraph` contains 578 files, zero unknown/missing/unverified edges, and
has an empty intersection with I1e changes. Every graph file equals this job's
BASE bytes (`source-proof.json`). This is I1e-local evidence, not a substitute
for cumulative I1a/b/c/d/f history.

R1 allows both registry.js and shop_sim.js. Both are unchanged by I1e, but the
required historical behavioral composition is not available. R2's world factory
and producer file were untouched. R3 requires zero *additional* producer effects
versus pre-I1; it does not require the baseline hooks to be inert. Existing
`npcs.js` hides legacy rigs/sprites/boards and starts NPC80 on first rendered
frame; `main.js` installs phone/CAPS hooks and starts quest3/dot3q. Source bytes
are equal to dispatch BASE, but pre-I1 behavioral parity has not been proven.
The attached `I1_FILES.json` is still PENDING and supplies no real `I1_PRE`.
V2GATE remains the separate public content-gate release blocker; host BACKLOG and
release checklist work is outside this allowlist.

Public planning with the same commit/date is byte-identical: 1,273 entries,
2,836 identical error messages (`public-proof.json`). Comparing BASE and the
implementation commit at the same date changes only generated `version.json`
SHA; both still fail to build (`public-output-parity/summary.json`). The raw
version difference was retained, not normalized. No successful public output,
protocol/projection parity or public missing-content behavior is certified.

## I1e incompleteness and downstream handoff

The smoke code has preflight, an I1c CDP attachment, sequential contexts,
readiness calls, app refresh/detail probes, retained storage and diag/tour child
command wiring. It does **not** implement or verify four real family shifts,
service/cups transactions, rental/fuel, shared till, needs/home costs, NPC
relationship, fish/food completion in Sổ, board/talent actions, online reconnect,
public missing-content behavior, or tier/viewpoint comparison. Its `pass` stays
false even if all current probes succeed. There are no I1e game screenshots,
protocol/projection measurements, diag/tour results or inspected tour images.
These are I1e implementation/evidence gaps; they are not all attributed to host
inputs or inherited producers.

Producer handoffs additionally identify missing transport scene/control/camera/
geometry/observation ports, full food learning proofs, solo talent active roles,
repair/photo provider seams and solo fishing cup authority. Follow-up I1fBFU/
I1fBFUFU reports show some food/catch and ship work already merged; this report
does not reclassify those as absent. None of the remaining ports was fabricated.

No GPU performance claim is made. Per-tier bus/NPC counts, singleton runtime
census, added-query counts and renderer budgets are unmeasured here. Raw heap
statistics are informational and were not used as a deterministic proof.

Owner #18 remains internal-only. `docs/v2/I1_INTEGRATION.md` documents launch,
rollback, inventory, fixtures and hashes; B1 capture uses the separate
`docs/v2/I1_BOTS.md` handoff without claiming its sample. I1g remains independent,
H1 begins with HOST smoke after I1h, and I1soak is separate. No owner approval
question was reopened. Mandatory per-item review: `/work/evidence/i1e/self_review.md`.

STATUS: NO-GO: host provenance/checksum, asset/policy build failures, unfinished
smoke actions and aggregate proof, incomplete suites and one-browser violation.
