NX102 / NXYb implements a logged-in HTTP security census and an exact gap ratchet. Source and untouched production base: `ad37da55eb9216e1214e1d3bed643e2f106bee81`. Branch: `mac/NXYb`. Production files are unchanged.

The census runs the production `FEATURES` list and directory-based v2 discovery twice, with `V2_ENABLED=false` and `true`. Both listeners use loopback and ephemeral ports. PGlite is in memory; each boot owns a temporary `DATA_DIR` under the package fixture directory and removes it after stopping the server and database. Boot failures also run registered cleanup hooks. Importing the module starts nothing.

Inventory and observations:

| Item | Flag off | Flag on | Total |
| --- | ---: | ---: | ---: |
| Player routes / adult controls | 91 | 150 | 241 |
| Public rows | 27 | 27 | 54 |
| Admin-only rows | 3 | 3 | 6 |
| All registered inventory rows | 121 | 180 | 301 |

There are 150 explicit adapters shared between modes, including method, concrete parameter substitutions, token placement, body, source citation and limiter binding. Missing, duplicate, orphan or unclassified entries fail coverage. The public game router is the authoritative inventory; the outer admin router is also visible. The admin module's private inner router is outside the player-route probe matrix. GET-to-HEAD aliases and preflight behavior are provided by the router rather than additional registered rows.

The full production census makes 1,446 probes and 241 controls: missing token, misplaced query-only token, hard-deleted account, banned account, exhausted 16–17 account, and burst. Missing/query families have 241 named rejections each. There are 15 cited expiry exceptions for account management and the explicitly permitted origin-state read. All other weak results remain visible as gaps. A business rejection is identified by its route-specific code and never counts as a security rejection. Equal 400/404/409 responses, failed adult controls, setup failures and unrelated 429s are hard coverage errors.

The reviewed baseline has 210 exact `(mode, method, template, probe)` keys: 156 accepted past the account/eligibility boundary, 49 source-backed missing limiters, four intentional banned self-service observations, and one named rejection that commits an NPC receipt. The four intentional rows cite recovery rotation and deletion-request policy in `server/src/api/auth.js:349` and `:423`; they are existing self-service behavior. Gap observations include error codes, committed SQL target names, count changes and image writes. Domain rejections such as `pin_denied`, `no_party` and `forbidden` retain their codes and do not claim business success.

Burst cases derive token-bucket values from `LIMITS`, the actual local limiter bindings, the collection catalog or the quest intent window. Each exercised case uses a distinct `198.51.100.0/24` address through `TRUST_PROXY=cloudflare`; transport observations verify that address. Named limiter observations identify the rejecting account/IP bucket. GET bursts are admitted concurrently with separate request traces, so slow business reads cannot replenish a working bucket between sequential probes. Writes remain sequential, restoring state-changing fixtures between requests. There are 192 exercised limiter protections and 49 missing-limiter rows with zero invented requests. The largest actual burst is 62 requests; every case stays within `burst+2` and 150. The complete production run makes 5,438 HTTP requests, including all controls. The injected refresh-IP policy has burst 200 and yields `burst_over_budget` without sending a large burst. An injected delayed-read case proves concurrent admission and correct attribution of the real account limiter.

Minor fixtures insert the configured `config.safety.minorDailyS` into the current Vietnam day before their first playtime read. Every minor has an unused ID and the `16-17` band; an aged creation timestamp avoids unrelated account-age gates. Fixture sessions use the production session manager and gateway authority without entering simulation accounting. Tokens are issued while accounts are active; deletion/banning SQL is followed by `auth.revoke?.(id)`. Deleted accounts are physically removed after fixture FK cleanup. A second live run uses `PLAYTIME_MINOR_DAILY_S=3721` and verifies that exact initial cached budget. No fixed minute value substitutes for configuration.

`QUEST3_ENABLED=true` enables the gameplay guards. A self-made identity verifier replaces only the external signature step; production audience/issuer/expiry checks remain. No external service is contacted. Public push-key handlers are inventoried without invoking credential-file loading. The only bitmap is a procedural one-pixel PNG, generated in memory with the installed image decoder. The gift and port-action adapters explicitly select owned committed-receipt replay; they do not simulate a complete gift or shift. Business validation for other guarded routes remains bounded.

Red/green and negative-control evidence lives in the runner evidence root, `/Users/macstudio/hp-world-work/jobs-out/NXYb`:

- `red-base.log` and `red-base-v2.log`, exit 1: the regression was written before the implementation. On untouched production, the adult, hard-deleted and banned tokens each returned 200 and wrote one valid PNG. The assertion names `POST /v1/feedback/image deleted+banned`; this is the intended red.
- `strict-empty-final.log` / `.json`, exit 1: `--strict-empty` names feedback-image deleted and banned variants in both modes, with zero coverage errors. NX101 was not present. Injected new-route gaps remain covered independently, and simulated resolutions only warn.
- `baseline-review.json`, `candidate-review.txt`, `gaps-reviewed-candidate.json`: candidate data was generated only by explicit `--write-baseline`, reviewed, then copied into the fixture. A draft false burst finding on quest intent was removed after using a valid intent that reaches its real limiter.
- `normal-cli.log` / `.json` and `concurrent-census.log` / `.json`, exit 0: reviewed normal CLI runs, zero new gaps, zero coverage errors, baseline unchanged.
- `targeted-concurrent-final.log`, exit 0: 10 tests pass, zero skipped/TODO, 47.859 seconds including production census and all injected controls. The final selected server group also passes all NX102 cases.
- Negative evidence files name injected unclassified route, removed adapter, duplicate adapter, failed adult control, boot failure, duplicate/wildcard/status-only baseline keys, anonymous route, query-token route, over-budget policy, committed rejection write and rolled-back write. Coverage failures never enter the gap baseline.

Commands used (native deadline wrapper, no dependency installation). `BASE_SHA=ad37da55eb9216e1214e1d3bed643e2f106bee81`, `EVIDENCE=/Users/macstudio/hp-world-work/jobs-out/NXYb`, `ATTACH=$EVIDENCE/attach/NXYb-in`, `PRIMER=$ATTACH/primer`, and `SHARED_PRIMER=/Users/macstudio/hp-world-work/box-attach/primer`:

```text
node "$ATTACH/deadline.mjs" 60 node "$ATTACH/audit.mjs" base "$BASE_SHA"
node "$ATTACH/deadline.mjs" 300 node --test --test-concurrency=1 server/test/nx102_route_census.test.js
node "$ATTACH/deadline.mjs" 300 node server/scripts/route_census.mjs --strict-empty --seed 102 --out "$EVIDENCE/strict-empty-final.json"
node "$ATTACH/deadline.mjs" 300 node server/scripts/route_census.mjs --write-baseline --gaps "$EVIDENCE/gaps-reviewed-candidate.json" --out "$EVIDENCE/reviewed-candidate-census.json"
node "$ATTACH/deadline.mjs" 300 node server/scripts/route_census.mjs --gaps server/test/fixtures/nx102/gaps.json --seed 102 --out "$EVIDENCE/normal-cli.json"
node "$ATTACH/deadline.mjs" 1800 node "$PRIMER/test_select.mjs" --base noibo --json
node "$ATTACH/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --json
node "$ATTACH/deadline.mjs" 1800 node "$EVIDENCE/run-selected.mjs" "$SHARED_PRIMER/test_select.mjs" ad37da55eb9216e1214e1d3bed643e2f106bee81
# Effective child command: node "$SHARED_PRIMER/test_select.mjs" --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run --test-timeout 120000
node "$ATTACH/deadline.mjs" 300 node server/scripts/route_census.mjs --gaps server/test/fixtures/nx102/gaps.json --seed 0 --out "$EVIDENCE/seed-zero.json"
node "$ATTACH/deadline.mjs" 120 node "$ATTACH/audit.mjs" final "$BASE_SHA"
```

The local `noibo` ref resolves to `3f9b2c2db091716b68e27d3ff288ad00defce11a`, rather than the dispatch SHA. Its JSON selection requests the full suite: 824/1,314 selected before expansion. The binding full-suite prohibition prevents running that selection. The shared ref is unchanged. Dispatch-SHA selection is `full=false`, 25 files. The shared and attached selectors have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. This uses the explicit dispatch-SHA command required by the Mac host rules. `test-select-verified.log` preserves the final run, exit 1, and its literal line:

```text
TEST_SELECT pass=277 fail=2 files=25 ms=318876 skip=1
```

The two failures are **base/env**: `tests/v2/i1e_activation.test.mjs` fails its existing detached-process cleanup with `ENOENT` scanning `/proc`; `tests/pages/build_pages.test.mjs` exceeds the 120-second module budget and is stopped with owned SIGTERM. Each was reproduced on a clean checkout at the dispatch SHA by temporarily moving only this job's six new files outside Git and restoring them in finally. Clean-state proofs and exact failures are in `base-env-clean-state.json`, `base-env.stdout.log`, `base-env-result.json`, `base-pages-clean-state.json`, `base-pages.stdout.log`, and `base-pages-result.json`. The watchdog only signals verified descendants of its own selected-test child; its events are in `selected-final-watch.json`. No off-scope source fix was made.

Earlier selector attempts exposed the cwd smoke-test bug and the false sequential-read burst finding; both were corrected and are absent from the final run. The baseline was not expanded. The first and second outputs remain in `test-select-run.log` and `test-select-final.log`. A seed-0 normal run also exits 0 with the same 210 gaps and no coverage errors.

All five Requires and three Provides pass the supplied audit. `audit-staged.log` exits 0 with `NXY_AUDIT {"tag":"NXYb","mode":"final","fails":0}`; the final report text is checked again in `audit-final.log`. Only the six allowlisted files are staged; `git diff --cached --check` passes. Source brand hits and text BRAND_REVIEW candidates are both zero, with nothing unresolved. `final-contract-review.json` verifies 753 source anchors, zero temporary fixture directories, 166,885 bytes of self-made JSON fixtures (limit 256 KiB), and 21,845,027 bytes retained evidence at measurement (limit 32 MiB). Raw evidence remains outside Git. No migrations, dependencies, shared helpers, production code, assets, world/render files or operational state are changed. Browser, GPU, water/visual diagnostics, deployment and publishing are N/A.

Engineering lessons: v2 discovery reads `V2_ENABLED` directly, so an unused configuration override silently misses routes; the census sets and restores the real flag. Warm playtime only after seeding the minor's daily row, including when transactional APIs reuse authority. A valid PNG is necessary to expose image authorization failures. Committed-update observation complements table counts; rollback observations are discarded. Error-only controls must be classified by their named route policy. The selector runs server tests from `server/`; import smoke tests must resolve their module URL from the test file. Sequential expensive reads can legitimately refill a real bucket; concurrent GET admission and separate traces removed that false gap without expanding the baseline. Malformed baseline errors are sanitized, and `--out` cannot overwrite the baseline through a symlink.

Owner questions: confirm whether read-only social/platform endpoints and committed receipt replays should remain available after a minor exhausts the budget. The exact baseline retains these observations pending that decision. Missing-limiter follow-ups belong to `server-security` / `NX102-follow-up`; feedback-image status checks belong to NX101 / SEC-M1. The ratchet permits independent resolutions without baseline regeneration.

STATUS: GO

NQ15 (2026-11-14): thêm GET/POST /v1/nq/board (bearer, limiter tài khoản, gateActor) và hai route admin; cả hai chế độ census bật cờ NQ riêng trong fixture. Không đổi gaps.json.
