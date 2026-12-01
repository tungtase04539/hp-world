# NX110 ownership and passive-income scenarios

NXZaR implements the prepared ownership cohort in `server/bots/v2_scen_ownership.mjs`. The controller is import safe and composes the exported I1g capture, strict parser and schema with a disposable loopback PGlite server. It prepends only the capture lifetime owner to normal `FEATURES`, awaits `whenI1Ready`, and checks every `I1_FEATURES.provides` service. No production, shared, content, migration, dependency or live queue files change.

Dispatch base and diff target: `55a651dd976651d10faa26830c73d6620817e082`; branch: `mac/NXZaR`. The local moving branch reference was not used. Native host: darwin/arm64, Node v24.22.2, ABI 137. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXZaR` (`OUT` below). This rerun uses the host-mandated NXZaR output directory; the implementation report remains `docs/NX110_REPORT.md`.

## Admission and native capability

Both supplied tar files were checked against their adjacent SHA-256 files, rejected if any member was absolute, traversed a parent, or was a link/special file, and extracted under a 60-second deadline. All 8 input-manifest entries and all 4 admission-manifest entries match; evidence was taken only from the supplied packet, not from another host's paths.

| Input | SHA-256 |
| --- | --- |
| NXZa-in.tar | ad512757fdf2e0536cae87f55c51fc0656a6583ae44872d2dab9c3e220c80b25 |
| NXZ-evidence.tar | e2be1adc183ddf54c726d50561cf88f52917f48330dc3c38a33f36c23c3b35a9 |
| Binding redline | b64ab7e954abf4c0c94b7b7aba7b79c4ac95f660d8dd1251d1ade4e4fe88f6de |
| Trusted log excerpt | bac1cb12985b07ae96f2f0577431556705986161d427f93e8e603d7e67210523 |
| REVIEW.json | f2b6bc9b0704f28687707b3eac2de179da14503c92106f7081441e62730b917d |
| VERIFY.json | c1a48c2106a22958a2acad94233f3a850bd28d6fdd23f8997b8446f274af07fe |

`admission.json` retains the eight passing log contracts, `DEPS_OK NXZa`, and both trusted GO reviews for source `00580041bbacba185a3bf1830b3ad470170370d6`. The trusted marker and reviews release the admission hold. All 15 compared normal-FEATURES, catalog, geometry, shared ownership and solo shop source files are byte-identical between that approved source and the pinned dispatch base (`approved-source-comparison.json`). `facts-refreshed.json` records current source hashes and refreshed excerpts without modifying the input packet. A1 passes all 35 current source contracts.

A0 passes native `loadUws()` and lock equality. `server/node_modules` resolves to `/Users/macstudio/hp-world/server/node_modules`; worktree and linked lock SHA-256 are both `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34` (`a0.json`, `a0.log`). Dependencies are preinstalled. GPU and render acceptance do not apply to this change.

## Scenario and fixture accounting

The five CLI flags are `--actors`, `--game-minutes`, `--seed`, `--run-id`, and `--out`. The exported `runOwnershipScenario(options)` also has explicit in-memory observer, clock, cancellation and writer seams for its regression controls; these do not replace gameplay providers or ownership results. The executable uses real time and the real registered 60-second offer scheduler.

Before capture, each adult guest receives existing-table job, age, playtime and trust prerequisites and a saved legal sidewalk spawn. A real WS participant admits and sends accepted STATE at that spawn. Cart positions are selected through the live geometry and shared placement rule, quantized to protocol precision and spaced at least 15 metres apart. Stalls and fronts come from the composed catalog and real free DB rows. No ownership, offer, queue result or gameplay receipt is seeded.

Per-actor target wallet: 43,878,000, below the unchanged 2,000,000,000 cap. Existing `ledger()` grants use chunks no larger than 1,500,000 and complete before capture. The target comes from current prices: home 12,000,000; cart 300,000; front 30,000,000; fleet licence 1,000,000; car 400,000; driver 30,000; three stocks 63,000; three opening-day costs 60,000; home rent/utilities reserve 25,000. Current prerequisite inputs are taxi level 10, quancoc level 7, account/trust age 1,209,601 seconds, lifetime playtime 7,200 seconds, idle 0, trust cap 2, age band 18+. Fixture grants are opening balances, never earned income. Every input and selected position is retained in the sanitized summary.

Each actor rents a room, proves the durable home receipt and active rental state without a wallet debit, buys an apartment, buys/places/opens a cart, takes and opens a distinct stall, joins the front queue, accepts its real scheduled offer, opens the front, obtains the real fleet licence, buys and assigns a vehicle, hires its driver, accrues and collects through real routes. Purchases and collection replay the same keys, comparing response semantics and independent receipt/debit counts; the collect response's documented `replay` boolean changes to true. Holding counts must remain one cart, one stall and one front, within the unchanged caps.

Capture uses `nxz_source_v1`: sorted tracked paths in server/src, js/shared and content, then path + NUL + decimal byte length + NUL + file bytes. It uses `nxz_config_v1`: recursively sorted public config, excluding secret and port fields and normalizing ephemeral paths while retaining memory/disk identity. The I1g harness digest is unchanged; the owned controller digest is separate. Base is a 40-hex HEAD; source, config and controller digests are 64-hex. The capture owner registers first, producers stop and queued DB work drains before capture closes, and the database closes afterwards. A retained capture failure overrides swallowed stop-hook errors.

Every JSONL line is parsed without editing or resuming the file. Independent SQL aggregates exclude the exact opening receipt sets, reconcile each opening balance plus captured wallet deltas to final balance, and compare passive counts/sums. `v2_till` wallet receipts are transfers of previously recorded passive earnings; their passive audit rows apply zero and do not add income. Raw captures and any test stimuli remain outside Git; account IDs, request IDs and credentials stay in RAM, and capture pseudonyms use I1g's RAM-only HMAC salt.

## Verification

Commands run from the native worktree, with `INPUT="$OUT/NXZa-in"` and the pinned `BASE`. Each long command has its explicit deadline. Command output and exit metadata are retained beside the named evidence.

| Gate | Command/evidence | Result |
| --- | --- | --- |
| A0 | `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | PASS |
| A1 inputs | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | PASS, 8/8 |
| A1 source | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | PASS, 35/35 |
| A2 base red | Exact new regression before implementation on untouched HEAD; `base-red.tap`; final test replay in isolated pinned scratch, `base-red-final.tap` | PASS: only the missing owned module, never dependency/fixture/timeout |
| A2 final | `node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 server/test/nx110_ownership.test.js` | PASS, 7/7, 0 skip/TODO, exit 0, 212.54 s (`a2-final.tap`, `a2-final.json`) |
| A3 | `node "$INPUT/deadline.mjs" 1200 node server/bots/v2_scen_ownership.mjs --actors 20 --game-minutes 30 --seed 110 --run-id nx110_smoke --out "$OUT/ownership.jsonl"` | PASS, one CLI smoke, exit 0; independent `verify-smoke.mjs` PASS |
| A4 selection | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 55a651dd976651d10faa26830c73d6620817e082 --json --no-cache` | PASS, final selection 31/1415, full=false (`selection-final.json`) |
| A4 run | Same selector with `--run --no-cache`, deadline 1800 | COMPLETE, exit 1, 431 pass / 3 base/env / 1 existing opt-in skip; all 31 files ran, 0 new failures (`a4-selected.log`, `a4-selected.json`) |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` plus diff/scope/whitespace review | PASS: 35 Requires, 2 Provides, 3 scoped files, 0 brand findings (`a5-final.log/.json`); final code hashes equal the tested bytes |

The regression covers import safety, option/CLI refusal, live route receipts and replays, genuine scheduled offers, strict capture parsing and aggregate parity, a separate labelled clock server, writer failure, cancellation, unexpected WS disconnect, and deliberate balance corruption. The test-clock server uses explicitly labelled synthetic credit stimuli only to fill the real shared authority; positive requested fleet accrual is then clamped to zero at full till. A real services collect empties both buckets without resetting earnedToday; conflicting replay returns 409. Stimuli are reported separately from measured income, and no accelerated result is a real-time measurement.

The final regression's SHA-256 is `ae7d9572da836c5a818aa5c437ac9e908869594bdf47b7384401831095d960d1`; its identical bytes fail on the isolated pinned base only because the owned module is absent (`base-red-final.json`). Development failures are retained, including reserved nickname, incorrect home request ID format, concurrent selection of the same free stall, frozen-clock freshness and collect replay semantics. These were controller/fixture defects corrected within the write set; they are not classified as base/env.

The twenty-actor smoke measured 151.174574 real seconds during capture, equivalent to 30.340263 game minutes, against the requested minimum `30 * 7175 / 1440 = 149.479167` real seconds (149.5 rounded). Total process time including preparation was 157.327496 seconds. All 20 actors completed, all 20 received and accepted genuine offers, and 220 replays passed. The composed catalog contained 120 core fronts and the unchanged 150 stalls, with no ring rows on this base. There were zero unexpected server, HTTP or bot errors; stop recorded `reconciliationOk:true`, and cleanup reported timers=0, sockets=0, clientWaiters=0.

Independent verification parsed all 1,623 JSONL lines: 260 wallet rows and 600 passive rows. Every actor had exactly one house, cart and front purchase, three fleet debits (licence/vehicle/driver), a positive shop credit, a positive fleet credit and one positive wallet collect. Purchase totals were house_buy -240,000,000; cart_buy -6,000,000; front_buy -600,000,000; fleet_buy -28,600,000. Shop ingredients cost -1,260,000 and opening days -1,200,000. Passive applied totals were shop4_passive 1,104 and fleet_accrual 540; 20 wallet v2_till transfers collected 1,644, while 20 passive v2_till audit rows applied zero. The opening sum 877,560,000 plus captured wallet delta -877,058,356 equals final DB sum 501,644, with every balance nonnegative. No fixture grant appears as captured income.

| Run identity/evidence | SHA-256 |
| --- | --- |
| Current source (`nxz_source_v1`, 904 tracked files) | 22280151bf6615a83f55a8770003548a4edd9b30eae41bcb7796f5bf3509ad29 |
| Public config (`nxz_config_v1`) | 56fbeef7192d5a5109d801a5908ba7f6e1cec519398a0b903ae9f9e89ff263f1 |
| Owned controller | 4616bc2e3b7e608fa5d1d571348364a7038446e2c6a60bbfbf1cdaa2540b9c94 |
| ownership.jsonl | 220d471c3027346eed36f01c01d0f0b29c1bf3dcd925bb823527494ff0fe6000 |
| ownership.jsonl.summary.json | fe9e807a897a046f61364bee3ccee2e5c878ce71250938a13a7b7fa65d41ec16 |

`a3-verification.json` and `a3-verification.log` retain the independent per-actor receipt, balance, schema, duplicate and sanitization checks. Captures were neither rewritten nor resumed.

TEST_SELECT pass=431 fail=3 files=31 ms=1119416 skip=1

All three selected failures were reproduced on the pinned base in an isolated detached scratch, without resetting the working checkout. Per the binding Mac test rule these are `base/env`; they do not block this deliverable. No selected tests were dropped and no full suite was run. The selected server group passed 40/40, including all 7 NX110 cases; NX110 has no skip/TODO.

| Selected failure | Exact pinned-base comparison |
| --- | --- |
| `tests/v2/i1e_activation.test.mjs:153`, detached-child timeout case | Same ENOENT/scandir `/proc`, exit 1 (`base-env-i1e-timeout.tap/.json`). After the test had failed, only its exact fixture commands and verified descendants in this worktree and the base scratch were terminated; cleanup verified none remained. This let the original selector continue all remaining files. |
| `tests/pages/build_pages.test.mjs:175`, HEAD build plan | Same full list of 2,126 diagnostics versus an empty expected list. Diagnostic-literal SHA-256: `86033ea9df95e7a8ba7c4cd21e548fdedfbab33a559387142f04d2860ebbb63b`. |
| `tests/pages/build_pages.test.mjs:449`, publication guard with a local stub | Same actual exit 1 versus expected 2 and the same complete 2,126 refusal lines. Refusal SHA-256: `f086b417f6080bf8b4dacce261d6d591f73d900eef534edae526466bfc16e4c0`. The test uses a local stub; no publication occurred. |

The Pages comparison used the bounded name pattern `^(kế hoạch dựng từ HEAD:|deploy_pages: giữ cổng cấm phát hành;)`, which also ran one adjacent passing HEAD font/binary test: 1 pass / 2 fail, exit 1, 268.24 s, deadline 360 (`base-env-pages.tap/.json`). The exact I1e name used deadline 180. `base-env-comparisons.json` retains equality checks for all diagnostic entries and both assertion signatures. Existing Pages source-context, provenance and reference refusals remain unchanged; no production repair or brand allowance was added. Owned-code and report brand checks are separate A5 requirements.

## Scope, limits and lessons

Only `server/bots/v2_scen_ownership.mjs`, `server/test/nx110_ownership.test.js`, and this report may change. The controller adds no production repair, fabricated offers, provider substitution, economy changes or new content. No push, deployment, release, installation, download or child agent work occurs. Real places, Activities, Board API v1, fishing/kite holds and unrelated catalog rows remain intact. No GPU performance claim is made.

DTOs differ between authorities: home request IDs are UUIDs, shop keys are lowercase bounded labels, and services collect changes only its replay flag. Parallel prepared actors must select distinct actual free stalls. Live placement must use a recent accepted WS state with enough clock margin; a frozen test epoch is not the real-time scenario. Durable rental receipts/state, passive credit rows and independent wallet accounting are distinct evidence and must all be retained.

The final task/A0–A5 mapping and committed SHA are retained in `OUT/self_review.md`. Required deliverable checks pass; all selected failures are classified by identical pinned-base evidence as instructed. External reports are `OUT/NXZaR_REPORT.md` and `OUT/NXZa_REPORT.md`.

STATUS: GO
