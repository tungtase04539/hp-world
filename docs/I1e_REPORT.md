# I1e — internal activation, full smoke, G21 fixtures and aggregate proof

This run completed the local launcher, internal serving/build policy, disposable G21 cutover, dispatch off-graph proof, and fail-closed smoke orchestration within the assigned allowlist. It did not certify the aggregate or full browser gate because the host provenance input is still pending and the internal planner refuses the current tree before an artifact can exist.

`BASE` is `3b93d186230a208e6e687a089c1861860167f1cd`. The separately inspected noibo source is `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Evidence is under `/work/evidence/i1e/`; the implementation does not add assets, dependencies, public manifest rows, runtime producer edits, migration files, or deployment behavior.

## Implementation

`tools/v2/internal_build.mjs` exports `planI1InternalBuild`, validates the private overlay, delegates the unchanged public planner, verifies required files and split GLB hashes, writes an atomic fresh evidence tree, and records an internal-only receipt. `tools/v2/internal_serve.mjs` serves exact source bytes from loopback and only redirects a missing-v2 root query. `tools/v2/i1_internal_manifest.json` contains the internal content/kit/module/worker/wasm overlay.

`server/scripts/i1_internal.mjs` runs the real server in an isolated child with in-memory generated credentials and ephemeral PGlite/data paths. It awaits actual `whenI1Ready`, checks all 21 discovered feature rows, supports literal `--v2=0`, and owns cleanup. Its G21 fixture path performs dry-run, plan inspection, apply, second dry-run, repeat apply, snapshot equality, and a real post-cutover feature boot. All 7 launcher tests pass.

`tools/qa/i1_boot_smoke.mjs` has an unexecuted browser branch using the installed `/opt/box/game-shot.mjs` as the sole Chromium owner and the I1c CDP `openGame` adapter. That branch captures hashed wire evidence, projection, resource errors, and per-app screens, but it does not yet implement the complete real-action matrix: required completion coverage remains false. Its child runner tracks descendant process groups and escalates timeout/signal cleanup; the corresponding detached-grandchild test passes. No Chromium was launched because the artifact/provenance gates stopped first. This is a partial smoke runner, not a delivered full E2 implementation.

`tests/v2/i1e_activation.test.mjs` covers overlay policy, fresh output, exact serve behavior, artifact integrity, provenance refusal, and child cleanup. `tests/v2/i1e_proof.test.mjs` covers unchanged producer/public planner sources, 192 shop lifecycle fixtures, and dispatch off-graph checks. `server/test/i1e_internal.test.js` covers config isolation, explicit off, actual startup, and G21 fresh/legacy behavior.

## Evidence and results

The exact focused client command completed 10/10 tests with zero skips or failures (`/work/evidence/i1e/E1-client-exact.tap`; Node's default spec reporter despite the suffix). The initial 9-test run has TAP in `accept-client.tap`; the new cleanup assertion has TAP in `qa-fix.tap`. The exact server command completed 7/7 launcher tests (`launcher-latest.tap`, default spec reporter). The upstream server regression selection for I1a/I1b/G21 completed 79/79 with zero skips/failures in `upstream-server.tap`; targeted upstream client coverage is 101/101 in `upstream-client.tap`. Water BFS is 5/5 (`waterbfs.log`).

G21 fresh evidence is `/work/evidence/i1e/g21/fresh.json`: dry/apply/second/repeat data rows are 0/0/0/0. Legacy evidence is `legacy.json`: 87/87/0/0, with the documented partial ingredient metadata retained. `legacy-boot.json` records `ready:true`, all 21 feature rows, and zero missing provides.

The dispatch off graph is `offgraph.json`: 578 reachable files, 15 verified gated edges, zero unknown/missing/unverified edges. `proof/dispatch-off-source.json` contains a byte comparison and SHA256 for all 578 reachable files and the producer/public diagnostic anchors. The shop behavior comparison covers 192 fixture combinations and complete create/update/render/dispose lifecycles. Public planner parity is `proof/public-plan-parity.json` for the same commit/date: 1,273 files, the same 2,836 refusals, plan hash `c7402eaf60408b53f5ebab4e94111e531665a85d5eee9c386ffc22e84a418a0d`. This proves dispatch planner equality; neither tree produced a releasable public output.

Server off evidence is `server-off/comparison.json`: two independent dispatch BASE runs and the final tree each ran sequentially with V2 unset and `0`. All six inventories match at 116 routes, 5 admin routes, 51 timers, 19 subscription events/65 callbacks, 8 unauthenticated HTTP replies, 6 real authenticated legacy HTTP replies, and 3 legacy action frames. Only `/frames/0` and `/frames/1` PONG `serverTime` (f64 bytes 5–12) were normalized after proving that field differs between both BASE runs; every other byte/field is retained. The normalized inventory hash is `38a9ca9c54f0e2dc6c1edd3c2e1ca425aca8a594aeb57ca483846147310010dc`. Raw JSON, hashes, observed differing offsets, source anchors, runner, and comparison command are retained in `server-off/`. This is dispatch-only evidence and does not replace cumulative `I1_PRE` or browser proof.

Final new-test BASE comparison is 3 pass/7 fail for the client and 0 pass/7 fail for the server (`base-red-client-final-source.tap`, `base-red-server-latest.tap`). Every new launcher/build/smoke assertion fails because the implementation module is absent. Runtime-only graph/shop/public planner assertions already pass on dispatch BASE. The old schema pin was checked unchanged by exact test name in both trees (`migration-pin-final.tap`, `migration-pin-base.tap`): both public/game tests fail `242 !== 232`; no expectation or migration guard was edited.

Execution caveat: several supplemental client/BASE checks overlapped the supplemental server selection, and the last short activation TAP rerun overlapped the server TAP rerun. This violates the requested serial-suite procedure; it is retained as a procedural FAIL and these supplemental runs do not certify that requirement. No browser ran alongside any test, and every Node test process itself used concurrency 1. The mandatory full runner failed before inventory and cannot be replaced by these selections.

The latest required internal build command was:

```text
timeout 600 node tools/v2/internal_build.mjs --out /work/evidence/i1e/internal --json > /work/evidence/i1e/build.json
```

It exited 1 with `i1_internal_build_refused`: 1,734 planned files, 3,001 errors, and zero `i1_internal_required_missing` errors. The primary blocking classes are the absent pinned `ASSETS_SHA` object, the existing `Street View`/brand/sign policy findings, missing D2 source icon references, missing job layout SVG references, existing content/audio/horizon provenance findings, and the unchanged Basis `fs`/`path` import scan. The raw errors and refusal summary are retained in `build.json` and `build-refusal-summary.json`; no output tree was created.

The mandatory exact E2 smoke command therefore exited 1 before Chromium. `boot/summary.json` records `chromiumLaunches:0`, `internal build unavailable`, pending cumulative provenance, and the attachment checksum result. No diagnostic or tour process was started. The required action matrix is deliberately false until real committed actions exist.

## Gate review

| Gate | Result | Evidence |
|---|---|---|
| Requires | PASS, all 13 | `requires-final.log` |
| Provides | PASS after adding the required report heading | `provides-final.log` |
| Inputs | FAIL | `inputs-final.log`: appended `PREFLIGHT_GAPS.md` checksum mismatch; `I1_FILES.json`/`.txt` remain PENDING |
| Scope | PASS for the current allowlist | `scope-final.log` and final changed-file scan |
| E1 client | PASS for the focused I1e files | `E1-client-exact.tap` 10/10 |
| E1 server | PASS for launcher/G21 tests | `launcher-latest.tap` 7/7 |
| E2 internal build | FAIL, correctly refused | `build.json`, `build-refusal-summary.json` |
| E2 browser/diag/tour | FAIL/NOT RUN | `boot/summary.json`, zero Chromium launches |
| E3 mandatory full runner / serial procedure | FAIL before inventory; supplemental overlap recorded | `final-suite-runner.log`, fixture directory depth > 4; execution caveat above |
| G21 idempotence | PASS | `g21/fresh.json`, `g21/legacy.json` |
| Water BFS | PASS 5/5 | `waterbfs.log` |
| Dispatch server off | PASS after documented PONG time normalization | `server-off/comparison.json`, six sequential inventories |
| Aggregate off/public inertness | FAIL pending host history | `inputs-final.log`, `producer-source-baseline.json`, `proof/public-plan-parity.json` |

The host must run `jobs-out/SPECCHK_I1/refresh_dispatch.py` with an outer timeout before any aggregate claim. That refresh must supply actual I1a/b/c/d/f merge paths, `I1_PRE`, and matching checksums. The current dispatch-only producer hashes prove source immutability in this session but cannot prove R3 parity against a missing pre-I1 baseline. The binding R1/R2/R3 resolution is followed: only registry/shop_sim are allowed in the default graph, world.js remains untouched and is entered through the injectable factory, and producer hooks remain unchanged while V2GATE stays a release prerequisite.

The complete real browser action set, retained online reconnect, diagnostics/tour image review, and performance inventories remain unimplemented/unverified; fixing the build and cumulative inputs alone will not complete those actions. Existing upstream handoffs also leave transport geometry/observation, food learning proofs, and fishing cup authority open. I1g/B1 samples and I1soak are not claimed here; H1 begins with HOST smoke after I1h.

STATUS: PARTIAL: launcher and disposable fixture gates pass; host cumulative provenance, internal build policy/assets, mandatory full-suite runner, and the full smoke/diag/tour acceptance remain unmet. Overall activation is NO-GO.
