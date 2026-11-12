# NX226 - shared fleet account limits

Fleet GET/HEAD and POST now use the same named account buckets as economy. An IP refusal stops before JWT work; a verified UUID subject is required before the account check; account refusals stop before eligibility and fleet work. All owned functional checks pass. Final static verification and self-review pass.

Base captured before edits: a807a291feef7ab7ad8fcaeb5617678f0f9531a1. Branch: mac/NX226. Host: native darwin arm64, Node v24.22.2. Guidance read: CLAUDE.md and relevant KNOWLEDGE.md guidance on real authentication, burst admission, ephemeral ports, and census cleanup. KNOWLEDGE.md remains unchanged; the append-ready lesson is below.

The production edit is confined to server/src/api/fleet.js. The disabled guard remains the first statement at line 7. The service lookup is inside each request at line 14, platformIp is checked at line 15, and the shared verified-account check is at line 22. The GET policy is platformRead at line 38; the POST policy is platformWrite at line 43. Both final adapter source anchors are server/src/api/fleet.js:22. JWT verification remains capped at 4096 bytes and runs once per fleet request. GET retains private, no-store, POST retains bodyLimit 1024, and existing 401/403/503 behavior is covered. A missing ratelimit service is supported by the existing unit mocks.

The 429 response is sent directly through res.json with status 429, body {error:'rate_limited',retryAfterS}, and retry-after equal to String(retryAfterS). It does not become a safe-wrapper 503. No quota names, rates, middleware, router options, economy/platform code, or reviewed fixtures changed.

Validation commands and exits (all long commands were bounded with perl alarm; OUT is the authorized job output directory):

| Gate | Exact command or command group | Exit / evidence |
| --- | --- | --- |
| A1 | perl -e 'alarm shift; exec @ARGV' 60 node "$OUT/requires_check.mjs" | 0; all 10 base REQUIRES/REQUIRES_NOT checks PASS in requires.txt. Each source is read with git show BASE:path. |
| A2 | From server: perl -e 'alarm shift; exec @ARGV' 900 node --test --test-concurrency=1 test/nx226_fleet_limits.test.js | 1 expected; base-red.tap, base-red-summary.json, base-production.diff. |
| A3 | Same owned-test command on final production | 0; final.tap: 12 pass, 0 fail, 0 cancelled, 0 skip, 0 todo. |
| A4 | From server: perl -e 'alarm shift; exec @ARGV' 600 node scripts/route_census.mjs --out "$OUT/base-census.json"; repeat with final-census.json | 0 / 0; both modes, zero coverageErrors and newGaps. |
| A5 | Root: perl -e 'alarm shift; exec @ARGV' 180 node --test tests/v2/g9_fleet.test.mjs | Base 0, final 0; 7 pass on both, base-g9.tap and final-g9.tap. |
| A5 | From server: perl -e 'alarm shift; exec @ARGV' 600 node --test --test-concurrency=1 test/i1a_coordinator.test.js test/nx110_ownership.test.js test/nx102_route_census.test.js | Base 0, final 0; 22 pass on both, base-regressions.tap and final-regressions.tap. |
| A6 | perl -e 'alarm shift; exec @ARGV' 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run | 1; literal summary below. 294/1461 files, full=no. All 21 failures accounted for below; owned NX226 also passes in this run. |
| A6 diagnosis | perl -e 'alarm shift; exec @ARGV' 1260 node "$OUT/compare_base.mjs" | 0; clean detached pinned-base comparisons, then automatic restoration to mac/NX226 with identical final file hashes. |
| A6 clean reruns | perl -e 'alarm shift; exec @ARGV' 210 node "$OUT/run_exact.mjs" finalclean server/test/nx112_u18_cohort.test.js 180; repeat for server/test/integ.test.js | 0 / 0; 6/6 and 4/4 respectively. Exact underlying Node argv, exit, timing and child cleanup are in the matching finalclean-*.json. |
| A7 | perl -e 'alarm shift; exec @ARGV' 60 node "$OUT/verify.mjs" | 0; scope, whitespace, protected hashes, brands, Provides and report-copy equality PASS in validation.json. |

TAP reporting was added through NODE_OPTIONS for the owned and required regression commands while preserving the host preload. The selector uses its own reporters. An initial selector attempt with the added TAP reporter exited 1 before executing tests because reporter/destination counts disagreed; the option was removed for the actual run. That setup evidence is retained as test-select-reporter-setup.log and .exit. Base-red initial/expanded taps are also retained; the final failing-first test bytes are the same bytes used for final validation (SHA256 69e279d123ed7fe4e94581272ef1630cd83d18d6421125d7b22c786c6aaec54e).

The final failing-first run had no skips, TODOs or timeouts. It failed on missing POST/GET 429 behavior, missing shared-bucket protection, absent IP checks, and both named census policies reporting limiter_source_mismatch. Server boot, real active-account creation, canPlay eligibility and valid licence handling all executed. Production fleet.js was unchanged during that run, as recorded by base-red-summary.json and the empty base-production.diff.

The owned real HTTP test builds 18 active adult accounts with real canPlay authority and trusted transport level/funds. Each write carries a distinct valid licence requestId. All bursts use Promise.all and measure elapsed time. Accepted means non-429; later licence attempts can return the existing already-licensed business response.

| Concurrent burst | E seconds | Non-429 | 429 | Allowed non-429 range |
| --- | --- | --- | --- | --- |
| writes | 0.083962 | 12 | 4 | 12..13 |
| shared | 0.037864 | 12 | 4 | 12..13 |
| reads | 0.170896 | 41 | 5 | 40..42 |

Every refused A write has zero v2_fleet_receipts rows for its requestId. Every shared-batch refusal records a rejected platformWrite check keyed to C. B can GET, HEAD and commit a valid licence after A is throttled. Route-selected unit checks also cover IP rejection before auth, account rejection before DB/authority/fleet operations, misleading/missing req.method, the 4096-byte boundary, and preserved eligibility/service errors.

Recorded 3a refusal trace (key kinds only; no token values):

~~~json
[{"name":"platformIp","bucket":"ip","rejected":false},{"name":"platformWrite","bucket":"account","rejected":true}]
~~~

Recorded 3e trace for missing, malformed and badly signed JWTs, on both GET and POST:

~~~json
[{"name":"platformIp","bucket":"ip","rejected":false}]
~~~

All six return exactly {error:'unauthorized'} with 401. Verification count is zero for no bearer and one for malformed/bad-signature bearers. Full traces and response/header evidence are in final-writes.json, final-shared.json, final-reads.json and final-unauthorized.json. The selector rerun independently accepted 12/16 writes, 12/16 shared writes and 41/46 reads; both named census probes passed again (selected-*.json).

| Census fleet row | Ordinary base | Ordinary final | On-mode named override | Final source |
| --- | --- | --- | --- | --- |
| GET /v1/fleet burst | missing_limiter | missing_limiter | protected / named_rate_rejection; platformRead(account) rejected, 42 concurrent probes | server/src/api/fleet.js:22 |
| POST /v1/fleet burst | missing_limiter | missing_limiter | protected / named_rate_rejection; platformWrite(account) rejected, 13 sequential probes | server/src/api/fleet.js:22 |

Ordinary base/final census totals are identical: 309 routes, 173 currentGaps, 0 newGaps, 0 coverageErrors, and 37 pre-existing resolved-gap warnings. The exact currentGaps key sets match. The two fleet rows remain missing_limiter there because adapters.json is unchanged. census-comparison.json contains the comparison.

The owned override changes only the two fleet limiter objects, uses modes:['on'], an on-only reviewed baseline, and a tmpRoot under OUT. Both fleet keys are in resolvedGaps; the fleet-filtered resolved keys are exactly those two; currentGaps has no fleet row; newGaps and coverageErrors are empty. The override has 98 current gaps and 25 resolved gaps in total, including stale resolutions unrelated to fleet; there is no assertion that total resolvedGaps equals two. Its timeout is 450000 ms. The unchanged sequential POST probe is genuinely limited; its timings are retained in final-census-timings.json (whole census 23.015 seconds), and the full result is final-override-census.json.

~~~text
TEST_SELECT pass=2586 fail=21 files=294 ms=4240949 skip=6
~~~

The selector's 21 failures are retained transparently. Eighteen cases reproduce on the clean pinned base and are classified base/env under the host rule. Two source-hash guard failures pass after committing the unchanged tested implementation. One native V8 abort did not reproduce in three base runs (each 4/4) or the clean final exact rerun (4/4); it is recorded as a transient native-run limitation, not as a reproduced base/env failure. No owned test failed. selected-disposition.json records the accounting and commands.

| Selected file | Original failing cases | Disposition | Evidence / reason | TAP |
| --- | --- | --- | --- | --- |
| tests/v2/i1e_activation.test.mjs | 1 | base/env | Linux /proc process collection | baseenv-i1e_activation.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | Linux subreaper supervisor | baseenv-nx07_migration_scope.tap |
| tests/pages/build_pages.test.mjs | 2 | base/env | unchanged frontend source-context refusals | baseenv-build_pages.tap |
| server/test/i1a_economy.test.js | 1 | base/env | Linux /work temporary root | baseenv-i1a_economy.tap |
| server/test/i1e_internal.test.js | 1 | base/env | Linux /proc child list | baseenv-i1e_internal.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | base/env | existing gateway-fuzz resource/fault probes | baseenv-nx140_gateway_seq_fuzz.tap |
| server/test/nx143_event_relationship.test.js | 7 | base/env | existing relationship help-list 503 assertions | baseenv-nx143_event_relationship.tap |
| server/test/nxzcap_port_room.test.js | 1 | base/env | existing port-room logger count: 2 versus 0 | baseenv-nxzcap_port_room.tap |
| server/test/nx112_u18_cohort.test.js | 2 | exact clean rerun passed | dirty-source guard resolved by committing unchanged tested sources | finalclean-nx112_u18_cohort.tap |
| server/test/integ.test.js | 1 | exact clean rerun passed | transient native V8 abort not reproduced; exact clean final/base runs pass | finalclean-integ.tap |

The I1e cleanup assertion generated ENOENT while scanning /proc and left its worker alive after the test ended. Its owned worker and descendants were terminated after the recorded failure so the selector could continue; selector-i1e-worker-stop.json records the intervention. The bounded exact base run reproduces the same error before cleanup at 45 seconds and leaves no owned child processes. No test assertions or fixtures were changed to accommodate these failures. The native V8 abort remains unreproduced; it is not claimed fixed.

Scope and static checks: the diff against the pinned base contains exactly server/src/api/fleet.js, server/test/nx226_fleet_limits.test.js and docs/NX226_REPORT.md. ratelimit.js, router.js, all census fixtures/scripts, other tests, KNOWLEDGE.md and package/lock files are unchanged. A7 checks both scanBrandText and brandHits on all three changed files, requires zero hits, runs git diff --check, verifies ten protected file hashes, and checks all five Provides expressions. Evidence: diff-stat.txt, brands.json, provides.json and validation.json. Every Provides behavior is exercised by the owned test, including IP-first ordering, both named account limits, direct 429 serialization and the real runRouteCensus override.

The implementation is committed only on mac/NX226 with the Vietnamese message and required Co-Authored-By trailer. Commit commands disable signing and hooks for this local job; required checks are explicit above. Final commit metadata is retained in commit.txt. No push, deployment, installation, browser/GPU work, child agents or credential access was performed. Feature code was finished before T+115; subsequent source restoration was validation-only and final source/test hashes match. Session deadlines and final self-review are in session.json and self_review.md.

Append-ready follow-up after NX211:

After NX211 merges, make one commit that updates both fleet adapter policies and removes both matching open gap rows. Match by method/template/probe keys if line numbers move.

- adapters.json:10, GET /v1/fleet: {"kind":"named","name":"platformRead","bucket":"account","source":"server/src/api/fleet.js:22"}
- adapters.json:80, POST /v1/fleet: {"kind":"named","name":"platformWrite","bucket":"account","source":"server/src/api/fleet.js:22"}
- Remove gaps.json:93: on GET /v1/fleet burst.
- Remove gaps.json:146: on POST /v1/fleet burst.

Validate with the owned NX226 test, the ordinary two-mode route census, and nx102_route_census.test.js. Require zero new gaps and zero coverage errors; preserve NX211's resolved-gap warning expectations. The shared verified-account check is fleet.js:22; the route policy names are at fleet.js:38 and fleet.js:43.

Regression maintenance in that same follow-up: NX226 currently reads the live gaps document and requires the two historical fleet rows in resolvedGaps. Preserve those reviewed historical rows as its comparison baseline when pruning the live rows; retain both protected/named_rate_rejection assertions, the rejected account-key checks, and zero newGaps/coverageErrors. Do not weaken the protection checks.


## NX226 (2026-11-12)

- Fleet HTTP requests reuse platformIp, platformRead and platformWrite through a request-time app.get('ratelimit') lookup. This preserves shared account quotas and allows census wrappers installed after boot to observe real checks.
- Authenticate once, require the verified UUID subject, then spend the account bucket before eligibility and fleet work. Send a named rejection directly as 429 with retryAfterS and retry-after; invalid tokens touch only the IP bucket.
- Concurrent quota regressions need elapsed refill margins and receipt checks for each refused requestId. Reviewed census metadata can remain open while an adapters override proves the protection; update policy rows and gap rows atomically in the owning follow-up.
- Keep new-test failures distinct from inherited Mac failures. Preserve the literal selector summary and exact base comparisons; source-hash guards require a clean committed tree.

STATUS: GO
