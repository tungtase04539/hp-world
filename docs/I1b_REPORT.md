# I1b — jobs, trusted context, providers and collection

BASE: `3471de6addd8e68c6a89ffacba01b6a20d13e10a` (root box snapshot). Inspected
host: `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Work began 2026-11-07
13:32 UTC; checkpoint 15:17 UTC. Evidence: `/work/evidence/i1b/`.
Implementation checkpoint: `e6c107d`; final runtime/tests: `6574960`.

Review result: PARTIAL. The exact B5 server command has two new G6 failures,
isolation has two new failures, and the catalog query budget is exceeded.
Producer availability/quality, attachment checksum and full server coverage
also remain open. Passing focused proofs below do not waive these gates.

The implementation composes the real four job families in one G2 registration,
links the real G11 eat/ride and G16 collection ports before listen, and binds
trusted G1/G15 context. The appended `## I1b` in `docs/v2/I1_SERVER.md` records
the exact lifecycle and producer ownership. All runtime changes stay in the
I1b allowlist; both main files, registry/world and producer hooks stay unchanged.
No assets, migrations, dependencies, browser session, release or push were added.

## Contract and scope gates

Requires passed against BASE and candidate (`requires-pre.txt`,
`requires-final.txt`). Inputs fail only the `PREFLIGHT_GAPS.md` checksum: the
attachment includes the appended binding Opus resolution but SHA256SUMS retains
the previous hash (`inputs-pre.txt`). Attachments were not edited or re-signed.
R1/R2/R3 in the task win the superseded text. Provides/scope pass at the final
runtime/test commit. The brand scan has zero changed-file findings; its one
unchanged comment hit is retained in `brand-final.json`. The incoming assertion change is restricted
to `tests/v2/g4a_isolation.test.mjs`. Its import-side-effect assertion is preserved.

## Implemented and exercised

- Catalog: 20 ordinary producer IDs, no ca_tau/tour_photo/closed sea plugins.
  Forward, reverse and seeded discovery installs every real service/provider
  before the first HTTP request; unknown adapters work and missing required
  services reject `whenI1Ready` with `i1_incomplete`.
- Real HTTP hoa_tieu, banh_mi_que, taxi and nghe_si shifts pay via the real
  ledger; eight-way accept and finish replay do not pay twice. Taxi apprentice
  lease debits once on accept/group start. Work-slot refusal precedes the fee
  on both paths; real G19 learned params reach the original makeTask. Far taxi
  finish pays zero. Evidence: `http-street-fixed.tap` (10/10, including three
  imported producer fixtures) and the mandatory B5 server log.
- One W from G1 reaches the authority, G5 injected weather port and both
  string/object consumers. Actual Sổ/life2 callback captures match client/G1
  at 56 sampled instants, including the required boundaries. Concurrent scopes retain W across awaits. A real
  rainy G15 occurrence pushes additive modifiers above .35, but actual HTTP
  pay equals unchanged shiftPay with its cap. Fallback is dry and recorded.
  Evidence: `weather-real-samplers.tap`, `b5-client.tap`, `http-street-fixed.tap`.
- G4 authority to real G16: all three stamps, lesson, eight-way replay and
  forced rollback; G4 provisional emits discarded and no push before commit.
  G2 fishing to G6 catches to G16 uses the same q; rollback leaves no catch or
  stamp; eight repairs/replay do not duplicate. Real boards count one G2 task
  and the fishing source reads committed catches. Evidence: `collection-second.tap`.
- Real G8/G4/G16 eat delivery in G11 q proves +20% once at quality1.25 and
  rolls back wallet/needs on forced delivery failure. Real legacy ride ask,
  cars and leave observer prove +10% once at quality1.0 and handler restoration.
  Evidence: `providers-third.tap`. No mocked ledger/settlement/confirm is used.

The G5 handoff is `WEATHER_SAME_VALUE`: authority ctx and injected weatherOf
share the same I1 source. Current producer pay-rain/dry-physics behavior is
retained as specified in `docs/v2/G5_INTEGRATION.md`. G4 receives a kind string,
while rank and G5 retain the W object. No visual or wind wage threshold exists.

The complete ordinary catalog is:

| Family | IDs |
| --- | --- |
| Port | boc_xep, lai_cau, hoa_tieu, tho_han |
| Food | phu_bep, banh_da_cua, nem_cua_be, banh_mi_que, tra_da, ca_phe |
| Transport | xe_om, giao_hang, taxi, xe_tai |
| Service | chup_anh, huong_dan, sua_xe, ban_hang_cho, ngu_dan_song, nghe_si |

## Red/green and full-suite limits

Only new test files were copied to untouched `/work/base-I1b`; no implementation
overlay. `red-server-all.tap` and `red-client-all.tap` fail for missing
implementation exports/modules or coordinator behavior, not missing test paths.
Candidate focused logs above pass. The exact B5 server command ran after the
final test addition. The final run is 172 pass /2 fail /
0 skip /0 TODO across174 tests (`b5-server-latest.tap`): both failures
are newly introduced by integrated discovery into the unchanged G6 fixture.
`jobs4_service_flag.test.js:73` appends the raw G6 registrar after FEATURES
already registered `jobs4Service`; startup throws `service jobs4Service already
provided`. Its incomplete startup cleanup then leaves the next test with
`v2bus_already_bound`. BASE's unchanged producer file is8/8 (`service-flag-base.tap`);
these are not inherited failures. The file and raw producer registrar are outside
the allowlist. The host/G6 fixture must use the one discovery owner.

The mandatory commands, run from the repository root, are:

```sh
timeout 1200 bash -c 'cd server && node --test --test-concurrency=1 test/i1b_*.test.js test/jobs4_*.test.js'
timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1b_*.test.mjs
```

The exact client B5 command passes5/5 (`b5-client-final.tap`,3.248s), including
stale fallback and actual sampler capture. All17 tests whose names start I1b
in the server B5 run pass; imported producer fixture tests also pass.
Latest new tests copied alone to BASE fail with missing implementation or
coordinator assertions under the same B5 commands (`b5-server-base-red.tap`,
`b5-client-base-red.tap`). The real missing-port discovery case also fails on
BASE with a missing expected rejection (`boot-missing-base-red.tap`); it passes
on candidate and observes actual server shutdown and zero timers. No
implementation overlays or skipped new tests.
Full-suite comparison retains each bounded attempt separately.

The broader producer/I1a/rep/cups run is82/84 (`producer-broad-final.tap`).
Its G11 amount0 fixture and parent also fail on BASE21/23
(`g11-base.tap`, `wallet_ledger_amount_check`). Those matching failures are
separate from the two new G6 required-suite failures above.

The exact COMMON runner was attempted sequentially on BASE then candidate:
`timeout 2700 node /work/attach/I1b-in/suites.mjs <root> <out>`. Both abort before
executing tests at the tracked `tests/fixtures/gfx_xb3/design/XD1/data` depth>4
check (`base-run.log`, `final-run.log`). The supplemental evidence-only
`suites-depthfix.mjs` removes that depth guard, retains the complete recursive
inventory and serial processes, and adds a 60s file bound. No-browser environment
paths are recorded. All four original BASE/final phases reached their 1200s
runner bounds. Their completed TAP record counts, including nested suite
parents and directives, are:

| Tree/phase | Pass | Fail | Skip | TODO | Interrupted file |
| --- | ---: | ---: | ---: | ---: | --- |
| BASE client | 4120 | 39 | 201 | 8 | tests/v2/g20_wallet.test.mjs |
| Final client | 3767 | 24 | 187 | 8 | tests/v2/g12_schedule.test.mjs |
| BASE server | 418 | 1 | 3 | 0 | test/g18_origin.test.js |
| Final server | 425 | 1 | 3 | 0 | test/g18_story.test.js |

All 422 common server names have identical status counts. The shared red name
is the unchanged G9r migration240 fixture. In the client prefix, 3963 common
names have 3933 identical status counts and no new skip. Two apparent red
deltas are the chess timing assertion and XB2a static isolation; their focused
BASE reruns reproduce the failure. The E10 environment-contract failure is
also reproduced on BASE after installing its Git metadata. No chess or
graphics source was changed or tuned.

The supplemental original BASE extraction lacked Git metadata;
Git-introspective results in that run are not equivalent. A
separate local shared Git metadata directory was installed in BASE afterward,
with HEAD exactly BASE and only the six new test files untracked; related
names are rerun in `git-sensitive-base.tap`. No candidate metadata is changed.
`chess-timing-base.tap` and `chess-timing-final.tap` retain both red diagnostic
runs. These are CPU timing variations, not a performance certification.
The original server inventories contain270 BASE versus274 final files: the
BASE inventory predates four of the new server test files. All six new test
files were subsequently copied alone for the exact B5 BASE-red commands.
`suite-review.json` retains the explicit inventory difference; no production
implementation was copied into BASE.

The evidence-only `continue_suites.mjs` runs the remaining inventory serially
on BASE, then final, starting at the earliest interrupted file and including
that file. Each phase has a 900s bound. `suite_review.py` retains original and
continuation records separately, compares names including skip/TODO, and lists
unreached files in `suite-review.json`. Counts from overlapping attempts are
never added together as a completed-suite total.

Both client continuations completed all230 selected files: BASE1687pass/8fail/
19skip/0TODO; final1690pass/9fail/19skip/0TODO. Of1655 common names,1653
have identical status counts. The only new paired reds are G4a strict
offGraph and G4f incoming isolation. No new skip or unpaired final red appears.
The new I1b weather file is expected red on BASE and its five tests pass on
final. Across original and continuation attempts, all858 client inventory
files were reached on each tree. These remain separate red attempts, not a
single green full-suite result.

Both server continuations hit900s at `test/jobs4_port_service.test.js`:
BASE286pass/1fail/1skip/0TODO; final284pass/0fail/1skip/0TODO.
The262 common names have identical status counts, with no new red or skip in
that subset. All17 I1b server names pass again in the complete-inventory run.
The required G6 fixture failures remain recorded in the exact B5 command.

`continue_tail.mjs` runs the remaining142 server files from that common
boundary, BASE then final, capped at600s each and an absolute17:23 UTC
deadline. Both reached600s: BASE316pass/1fail/4skip at `test/quan.test.js`;
final300pass/3fail/3skip at `test/playtime.test.js`. Of303 common names,301
have identical status counts. The only newly red names are the same two G6
fixtures as the exact B5 command. No new paired or unpaired skip/TODO occurs.
The `/probe answers PING` red diagnostic is identical on BASE/final.

Across all bounded server attempts,94 BASE and98 final inventory files were
never reached;95 and99 respectively were not completed in any attempt,
including each interrupted file. Exact paths are retained in
`suite-review.json::server.coverage`. The supplemental inventories
contain270/274 files respectively. These incomplete server runs cannot clear
the required B5 failures or substitute for the exact attachment runner.

`failure_review.py` retains each red diagnostic block in
`failure-diagnostics.json.gz` and comparisons/locations in
`failure-comparison.json`. Only root paths and duration lines are normalized
for this diagnostic comparison; all raw logs remain intact. The E10/XB2a
Git diagnostics and chess timing runs are separate focused BASE evidence.
`weather-samples.json` retains all56 actual G1/client/Sổ/life2 samples.
In the original/continuation/tail logs,32 final red names have a BASE red block
with an identical normalized diagnostic. Focused BASE diagnostics separately
reproduce the E10/XB2a and chess-prefix deltas. New G4a/G4f/G6 failures are
explicitly retained. No full-suite or performance GO is claimed.

`timeout 120 node tools/waterbfs.mjs`: all five destinations reachable
(`waterbfs.log`). No Chromium was launched.

Final audit records are `requires-base-final-audit.txt`,
`requires-candidate-final-audit.txt`, `provides-final-audit.txt`,
`inputs-final-audit.txt`, `scope-final-audit.txt` and
`diff-stat-final-audit.txt`. Requires/Provides/scope/diff-check pass; inputs
fail only the attachment hash described above. `repo-audit.json` confirms
no runtime edits after6574960, protected producer bytes, retained I1a docs and
one KNOWLEDGE EOF section. All test processes ended before final reporting.

## Flag-off and isolation

Two actual BASE server runs and candidate at V2 unset/0 retain identical route,
admin-route, timer and subscription inventories, HTTP response bytes and seeded
legacy action WS bytes. Only PONG f64 serverTime bytes [5,13) differ between the
two BASE controls; those exact bytes alone are normalized (`off-proof.json`,
`off-base-a/`, `off-base-b/`, `off-final/`). All other frame bytes remain exact.

G4a incoming imports now admit only the producer's existing exceptions and the
three exact integration prefixes. Canonical offGraph, verified gates and an
eager-import negative assertion are added. Its strict exclusion currently FAILS:
BASE and candidate canonical graph both treat two unlisted computed landmark
imports as all-JS reachability because their frozen dependency hashes are stale.
The eager synthetic edge is detected, but this cannot substitute for exclusion.
`offgraph-base.json`, `offgraph-current.json` retain the proof. The canonical
tool is outside this task's allowlist and was not weakened.

G4f adds another incoming-import scan, not listed by the dispatched allowlist;
that assertion newly fails on the integration import. It is unchanged and
requires explicit host serialization/authorization for its owner. G4b–G4e
remain unchanged. These are actual new isolation failures, not inherited passes.
The focused run is16/18 (`isolation-final.tap`) versus BASE18/18
(`isolation-base.tap`); the failing incoming G4f assertion and the newly
strict G4a offGraph assertion remain visible.

## Remaining items / downstream handoff

1. G5 owns the missing physical `potholeRadiusM`, `loadingDurationS` inputs to
   `server/src/game/jobs4/transport.js::createTransportServer`, sourced from
   actual geometry/crane state (`docs/v2/G5_INTEGRATION.md:71`).
   Production transport offers needing them stay closed. HTTP proof
   uses the producer's explicit geometry fixture, not production geometry.
2. G3h owns boc_xep/tho_han canonical JSON task ordering after JSONB persistence
   (`docs/G3h_REPORT.md`). The observed boc_xep error is `task_substitution`
   (`http-first.tap`); no scorer/normalization replacement was invented.
3. G12 has no published food find/taste/teacher evidence port. The integration
   requires trusted `foodProofs.find/taste/teacherNear` producers;
   `integration/jobs.js` forwards them without manufacturing proofs. G4 tests
   inject trusted NPC witnesses; production absent `foodProofs` refuses confirmation.
4. G5 `server/src/game/jobs4/transport.js::createRideProvider.verify` returns
   quality1.0. The integrated ride premium at1.25
   remains unproved; I1 does not alter provider quality or G11 rules.
5. G6f/G6g publish no G11 repair/photo/tour provider factories: named B1 gap.
   Their `server/src/game/jobs4/service.js::createServiceJobs4` and
   `service_tour.js::createTourPhoto` exports are the existing job controllers.
6. `tests/v2/g4f_isolation.test.mjs` needs explicit host authorization for its
   incoming assertion. `tools/qa/i1_offgraph.mjs` needs its owner's frozen-pin
   review for computed imports in `js/lm/index.js` and `js/lm/idle_build.js`.
   No broad exception is added here. Full-suite/inputs
   gaps above also prevent GO.
7. The added-query budget fails on a fresh catalog request: direct producer
   flow137 queries, integrated297, delta+160; taxi accept11→12, delta+1.
   Instrumentation counts q.one/query/exec plus HTTP identity and producer work,
   excludes setup and BEGIN/COMMIT, and uses the same four-family plugin catalog.
   Each actual `server/src/api/talents.js::talentV2.params` call performs eight snapshot reads for20 eligible
   offers. No query-cache/SQL proxy or copied talent reducer was added. Owner
   G19 needs a published batch/snapshot seam to meet≤2 queries/request while
   retaining per-job params in the same q. Evidence: `measure_queries.mjs`,
   `query_budget.json`, `query_budget.log`.
8. Internal-only activation persists. V2GATE remains a separate pre-release
   prerequisite. I1_PRE, refresh_dispatch before I1e and I1soak release after
   I1g remain orchestrator duties, not actions performed in this box.

STATUS: PARTIAL: required G6 fixture, isolation, query budget, producer ports/quality, inputs and full-suite gates remain open.
