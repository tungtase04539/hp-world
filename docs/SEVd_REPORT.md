# SEVd — street event shop demand

Pinned base: `5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99`. Implementation commit: `211b051e32bac334c40dc548e0ebc9595a63c0d1` on `mac/SEVd`. Native `arm64` / `darwin`, Node `v24.22.2`. Evidence: `$E`, the assigned SEVd jobs-out directory. Final delivery commit is recorded in `$E/commit.json`.

Active street events with `shopDemand: true` multiply NPC customer flow by 1.2, once per zone, before the existing capacity clamp. Invalid demand is rejected before changing state. Till speed changes through the existing accrual rule; shop and account passive caps remain authoritative. Missing content or rule errors return demand 1, with each error code reported once. Direct host callers default to demand 1.

| Lot | Event zone |
| --- | --- |
| Front | `k1`–`k8` becomes `K1`–`K8` |
| Stall | Zone of the unique special place prefixed by the configured stall zone: `cho_sat_hall` → `K3` |
| Placed cart | Existing `zoneOf` at its actual position |
| Unplaced/outside cart, HQ, other | None |

Shared rules: `js/shared/v2/shop_sim.js:10`, `:41`, `:51`, `:268`. Zone/provider rules: `js/shared/v2/world/shop_demand.js:6`, `:21`, `:29`. Server hooks: `server/src/game/shop4.js:111`, `:225`, `:314`; composition: `server/src/game/v2/features/shop4.js:14`. Solo hooks: `js/v2/solo/shop4.js:16`, `:47`, `:71`; composition: `js/v2/integration/solo.js:110`. Each accrual interval samples the current lot at its starting cursor; existing hour boundaries split event transitions.

| Check | Result / exit | Evidence in $E |
| --- | --- | --- |
| A0 pinned contracts and guidance | 17/17; exit 0 | `requires.json`, `setup.json` |
| A1 baseline path/symbol census | PASS; only the permitted export pin needs an existing test edit | `census.txt`, `census-supplement.txt`, `census-review.json` |
| A2 failing first | V2 exit 1, `12 <= 12`; server exit 1, `1573 <= 1573`; assertion failures, no skips/todos | `base-red-v2.tap`, `base-red-server.tap` |
| A2 final new tests | V2 11/11 both plain and preloaded; server 6/6; exits 0, zero skip/todo | `final-v2.tap`, `final-v2-plain.tap`, `final-server.tap`; committed rerun: `committed-v2.tap`, `committed-server.tap` |
| A3 parity | 5,760 hourly zone samples across 30 days; 296 boosted; zero errors | `parity.json` |
| A4 bounds and default bytes | 200 seeded states; capacity/till/day caps held; default income bytes match pinned base | `bounds.json`, `daily-bounds.json`, `default-byte-parity.json` |
| A5 CPU | 10,000 calls in 95.86 ms, below 1,500 ms | `performance.json` |
| A6 named regression | V2 173/173, exit 0; server 85/86, exit 1; remaining failure identical on base | `regression-v2.tap`, `regression-server.tap`, `base-i1a-economy.tap` |
| A6 content / brand / trace | exits 0 / 0 / 0; demand trace row `NO_TEST` | `i18n-content.tap`, `brand.tap`, `trace.json`, `trace-demand.json` |
| A6 JS i18n | exit 1 on both trees; same 9,149 inherited findings; zero added findings | `i18n-delta.json`, `i18n-js.tap`, `base-i18n-js.tap` |
| A6 selector | 539/1,589 files, `full=false`; exit 124 at 2,700 seconds; permitted named-file fallback completed | `selection.json`, `selected.tap`, `base-env.json` |
| A7 scope / provides / scan | ten allowed files; ten provides; zero brand hits; SHA-only CRLF pin update | `a7.json`, `provides.json` |

`TEST_SELECT_INFO base=5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 changed=10 selected=539/1589 full=no graph_ms=1555 parsed=4725 reparsed=4725`

The selector timed out before its totals footer. Its INFO line is quoted verbatim; no aggregate pass/fail totals are invented. The task-authorized fallback reran all 20 named client/shared files (173/173) and all 11 named server files (85/86, with only the identical base /work fixture failure). See narrow-v2.tap, narrow-server.tap and selection-fallback.json. The remaining server files were not completed; no aggregate server total is claimed.

The 07–09 scenario using real content credits 1,894 versus 1,573 without demand, with identical server and solo till, stock, reputation and customer remainder. Error handling, non-stacking, ordinary-event controls, event boundaries, all shop types, cart/stall mapping and counter sampling are covered by the new tests.

Failures with complete selector diagnostics are classified individually as `base/env` in `$E/base-env.json`, with the corresponding detached-base logs. The two failures observed before server interruption were independently replayed with the same errors; see partial-server-failures.json. These include Linux process fixtures, required browser execution, inherited asset/build metadata and the existing i18n baseline. Browser paths were deliberately unavailable under this job constraint; no browser or GPU result is claimed. The existing I1e smoke fixture needed cleanup on both trees after the same missing-`/proc` failure; only recorded descendant PIDs inside the task roots were signalled, as documented in `owned-cleanup-summary.json`.

The demand trace producer is present at `shop_sim.js:47`; `NO_TEST` is the expected trace-catalog status because trace references remain owned by a later package. Runtime tests exist. No scheduler, route, migration, table, wire event, UI, content or read-only API file was changed. The off-graph import boundary and all unchanged exports outside the requested rules retain their bytes. The sole existing test edit is `tests/v2/i1a_offgraph.test.mjs:22`, hash `54c840ebe039798937f26b6f7689a7b80664bac0147d75bc100769eb3d911af6`, with CRLF preserved.

Owner-tunable proposals remain the 1.2 multiplier, scope across each zone and application to every shop type. B1 owns balancing. Browser, GPU and deployment acceptance are outside this job; Linux CI remains responsible for its environment-specific coverage.

## SEVd (2026-11-13)

Use `streetEventsAt` as the common authority for server and solo demand. The `k1` identifier namespace of a cart does not identify its current zone. Sample the evolving lot at each existing hourly interval. Keep the demand multiplier before capacity, and retain the existing till/day-budget path so busier traffic cannot create a second money allowance. A zero-finding new module can be checked without editing inherited i18n baselines.

STATUS: GO
