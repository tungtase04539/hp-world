# G0bF — one fix round

STATUS: PARTIAL / NO-GO for the complete G0bF task. Part 1 implements the four explicitly listed contract gaps and its tests pass. G0b items 1–9 remain unimplemented because the required original G0b.md and G0b-REPORT-input.md were not supplied. Regression comparison and functional checks are complete; diag still fails its inherited missing-fixture gate.

Base snapshot: `068d8fa` (the container labels it `base`; G0a2 contracts are present). Branch: `g0bf`. The only mounted task text is `/in/task.md`, matching the fix-round request. Searches of the repo, `/work`, `/in`, `/tmp`, `/opt` and the agent home found neither original input. The Windows host path is not mounted. An asynchronous request for the missing text was sent while proceeding with Part 1. No original spec was claimed as read.

Part 1 delivers a stable server singleton with a disabled no-op lifecycle, preserves bus/push factories and the seven existing registry tests, defines the `v2push` envelope and all seventeen EVENT/int32 mappings with CAPS.V2, adds client init/resolved accessors, and documents photo detail and durable refund reference schemas in CONTRACTS. It does not wire gateway, live legacy hooks, phone, photo or ledger.

Targeted command: `node --test tests/v2/g0c_bindings.test.mjs tests/v2/client_registry.test.mjs tests/v2/server_registry.test.mjs`. Result: 15 pass (8 new + 7 unchanged), 0 fail. The exact new test file was run against the base implementation: 0 pass / 8 fail, then removed from the baseline snapshot. The tests exercise actual codec round-trips, deadlines through MAX_SAFE_INTEGER, integer overflow rejection, singleton lifecycle/restart/failure, provided-instance identity, callback compatibility and resolved client flags.

Flag-off capture compares all 20 existing EVENT types with four argument fixtures each, legacy ACTION/EVENT/CAPS enumeration and zero disabled app calls. JSON output is byte-identical, SHA-256 `84f3e08e95a33ebba32a2d63dc30e5f7058a7481baf0d5c6bb85c2494450bc62`. Static import search outside the v2 directories has no live v2 imports. This proves the contract changes preserve those legacy bytes; it is not proof of G0b hooks that are absent.

Evidence is written incrementally under `/work/evidence/g0bf/`; game-shot output is under `/work/evidence/shots/g0bf-off/`. Full-suite commands and JSONL/TAP results are preserved there for comparison by file and test name. No network installs, dependency edits, asset additions, multi-agent work or push.

Functional checks completed:

- `game-shot.mjs --name g0bf-off --path '/index.html?quality=lite&v2=0' --w 640 --h 360 --shots 1`: entered the game, PASS; 0 pageerrors, 0 console errors, 0 failed same-origin JS/GLB, nonblank screenshot. This checks the existing disabled boot; Part 2 boot/init wiring is absent.
- `tools/waterbfs.mjs`: 5/5 destinations reachable on both trees; stdout is byte-identical.
- `tools/diag.mjs`: first direct attempts on each tree failed before world load because port 8177 had no static server. A functional retry on the branch used the unchanged diagnostic assertions via an evidence-only loader wrapper: SwiftShader, 640×360, serviceWorkers blocked, no-sandbox, and completed UI3 solo entry. Entity/vehicle/traffic checks and JS passed; the command exited 1 solely because `audit/herokit_keep_v1.json` is absent from HEAD. `checkHerokit()` on base confirms the same missing fixture. This is a failed gate, not reported as PASS. Two actual world loads total (smoke + diagnostic), plus the two refused navigation attempts; no performance claim from CPU rendering.
- The 74 files under `js/phone`, `js/act3d`, `js/ui3`, `js/hobby` plus `js/player_hold.js` are byte-identical to base. Activities keeps exactly “Đời sống phố / Câu cá & diều / Bàn cờ”; Board host API v1 and the fishing/kite hold split are preserved. Evidence: `preserved-ui-hold.json`.

Full regression comparison uses `(relative file, nesting, test name)` and every reported status, including duplicate names, skips and TODOs. `suite-comparison.json` contains all names, not just failing-file totals. All Node test files under `server/test` and `tests` were covered; the Windows GPU PowerShell test is outside these Node suites and was not run in the Linux CPU box.

| Suite | Files base → branch | Tests base → branch | Base pass / fail / skip / TODO | Branch pass / fail / skip / TODO | Name comparison |
|---|---:|---:|---|---|---|
| Server | 196 → 196 | 1,444 → 1,444 | 1,427 / 1 / 16 / 0 | 1,426 / 2 / 16 / 0 | One timing difference below |
| Client root + net | 402 → 402 | 2,453 → 2,453 | 2,331 / 90 / 25 / 7 | 2,331 / 90 / 25 / 7 | Identical for every name |
| v2 | 15 → 16 | 76 → 84 | 76 / 0 / 0 / 0 | 84 / 0 / 0 / 0 | Eight new passing names; all 76 existing unchanged |
| Other Node test directories | 41 → 41 | 500 → 500 | 448 / 37 / 15 / 0 | 448 / 37 / 15 / 0 | Identical for every name |

Commands are recorded exactly in `*-{server,client,v2,extra}.command.json`. Each uses `node --test --test-concurrency=1 --test-timeout=120000`, explicit sorted file lists, TAP output and a JSONL event reporter. Client/extra use `--import ./tests/net/register.mjs`. The other directories are ai, char, ds, pages and talent; AI-tool tests use their offline fake fixtures. No deployment, login or package installation was performed.

Both server trees fail `/probe answers PING, closes on anything else, enforces the per-socket limits` with `1 !== 0` at `server/test/ops_netprobe.test.js:62`. Branch alone fails `speed: < 1 ms per message (p99), deterministic` at p99 1.002 ms against a 1 ms bound. One isolated sequential rerun per tree passes; filter and test SHA-256 are identical. The raw differing result remains in the comparison, not overwritten by the rerun (`timing-recheck.json`, `timing-{base,branch}.tap`). No timing-based production adjustment was made.

The 90 matching client failures comprise A12 missing inputs (15), A13 original/history/provenance fixtures (59), A3 required design inputs (4), and twelve other failures across chess-look, identity DOM stub, J5 fixtures, invite Git history, queue/PGlite, economy/helmet asset history or assertions, preship/PGlite and the Windows-only browser path. The 37 matching extra failures are 35 legacy N2 catalog/asset checks, one Pages CLI fixture and one release-header assertion. Full error details are retained in the TAP/JSONL logs; failures were not reclassified as passes.

The two known queue tests fail during PGlite setup and leave their children alive despite the Node test timeout. An external watchdog terminates only those already-failed queue children after at least 180 seconds on both trees: base frontage/server at 225.3/180.0 seconds, branch at 180.8/180.0 seconds. Exact names and signals are in `queue-watchdog.jsonl`. This is not a clean uninterrupted suite pass. Client browsers were serialized across trees by holding only the branch Python parent while its server Node child completed, then resuming the parent after base client/v2 finished.

The four requested Part 1 gaps are implemented/documented. The missing original inputs prevent verification of the rest of Step 0.3 and the exact Part 2 items; they are not replaced by inferred requirements. In particular the live `hp-photo-shot` producer and extended `quest3_store.ledger` remain pending implementations of the newly written contracts. The pre-existing G0a service-premium and Sổ correspondence limitations remain documented in CONTRACTS. This branch supplies the contract prerequisite; G0b integration remains incomplete.
