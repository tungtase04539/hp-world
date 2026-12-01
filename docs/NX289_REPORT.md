**NX289 — Complete decoded cloud buffers before shared-state publication**

Decoded cloud updates now validate the complete batch and stage all CPU/texture mirrors before publication. All required new tests and focused sky regressions pass.

Base/dispatch HEAD: `1a577891ce34d4a40343cc5f864b4ae3137e0533`; branch: `mac/NX289`. Native `darwin/arm64`, Node `v24.22.2`. The captured base is `BASE` in the job evidence directory. Every comparison uses that pin. Optional `APPROACH_NX289.md`, nested guidance and `final_gate.log` were absent in this checkout. Dependency-log admission belongs to the trusted dispatch gate; no merge marker was created here.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX289/`. Helpers and logs stay there. Long commands use the supplied `deadline.mjs`. The final selector used a 3600-second outer wrapper followed by a bounded 1500-second exit-status watcher, within the 170-minute job budget. No installs, child agents, credential reads, push, deploy or release were performed.

| Input/output | SHA-256 |
| --- | --- |
| Base `js/gfx/sky/clouds.js` | `24d025f851b65a08da5fa22170ffe39ec962be644ae876a84f8dc23e17fb09b5` |
| Final `js/gfx/sky/clouds.js` | `64452eb6722f7c3f13be641d6a3db829d42e4e6116abf57526eb60980d4548f7` |
| New test, red and green | `7be0d751e2a32999515d9c485acb025f4816c58899f96f52dea24005927835c6` |
| Unchanged `js/gfx/sky/sky2.js` | `3ff94e8d806b6d27b522332a7f2e90ce3d1a0f8678e34dc6dcea358b7e00f420` |
| Unchanged API snapshot | `d15f6718affa0f74427d7a2ac65c056b38fc521fd9428bf264169ac9eb2384cc` |

The original setter accepted nine one-byte layers for a 2×2 readback and replaced live raw planes before rebuilding the other mirrors. A malformed later plane or a later derivation error could leave raw layers, style metadata, array bytes and pair data from different updates.

The setter now preflights dimensions, count and every byte view, then stages resized layers, style matches, raw mip chains, pair image/mips and merged array bytes. It publishes after all derivation succeeds. Fallback texture and backing-array identity remain stable; authored source textures remain owned by the texture system. Private pair derivation/publication helpers also retain the existing pair cache behavior. Source initialization, imports, asynchronous loading, shader text and the decoder caller are unchanged.

| TASK item | Verdict and numerical evidence |
| --- | --- |
| 1 — complete preflight | PASS: positive integer dimensions, safe `w*h`, exact byte count, full nine-state or published-subset count/order; unsigned/clamped byte subarrays supported; missing, sparse, detached, short, oversized and nonbyte layers refused. |
| 2 — atomic staging | PASS: invalid later layers and injected style/pair derivation failures preserve CPU samples, mip/pair buffers, images, dimensions, versions, readiness, metadata, state and shared uniform identities. A forced pair change after refusal agrees with an untouched control. |
| 3 — parity/ownership | PASS: valid 1×1, 2×2, 2×3, 4×4 and 256×256 updates; exact full/subset array hashes and all nine pair mip hashes; raw/mip sample tolerance `1e-12`; seeded gaps and existing style-reference choices retained. |
| 4 — coverage | PASS: 14 private tests cover all requested cases, immutable caller buffers and disposed-handle refusal. No browser is required for these tests. |

Full-update array hash: `cdd392da05a5a8701c7f801ad51cce539c553d5ccce4e15f334138c8671d6292`. Published-two-state array hash: `4b9cd3729332c070e3c27657fc580d64e776f9d09fde2116e79daf47c8ec513b`. These inline fixtures came from self-made valid inputs on unchanged production. Tests do not read a host path or Git history.

| Gate | Verdict | Command/exit and evidence |
| --- | --- | --- |
| A0 | PASS | Read `CLAUDE.md` and relevant `KNOWLEDGE.md` cloud, ownership, testing and import-safety sections. `contracts.mjs BASE base/final`, exits 0: REQUIRES 5/5, Provides 7/7 and snapshot signatures 25/25. `input-sha256.txt`, `contracts-base.json`, `contracts-final.json`. |
| A1 | PASS | Prescribed pinned-base grep, exit 0: 50 hits. Expanded search/classification and 456 read-only file fingerprints pass. `census-base.txt`, `additional-symbols-*.txt`, `scope-audit.json`. |
| A2 red | PASS | Exact private-test command below, exit 1 on unchanged production: 14 tests, 5 pass, 9 behavioral failures, 0 cancelled/skipped/TODO. `base-red.tap`, `base-red.exit`, `base-red-sha256.txt`. |
| A2 green | PASS | Identical command and test source, exit 0: 14/14, 0 cancelled/skipped/TODO. `final.tap`, `final.exit`, `implementation-sha256.txt`. |
| A3 | PASS | Exact eight-file regression command below, exit 0: 28/28, 0 cancelled/skipped/TODO. Additional existing static/snapshot test exits 0: 3/3. `regressions.tap`, `api-static.tap`. |
| A4 | COMPLETE; base/env failures | JSON inspected before running/committing: `full=false`, 366/1508 files. Completed run and inherited comparisons: `selector-run.log`, `selection.json`, `failure-parity.json`, detached-base logs. |
| A5 | ADVISORY | `diag.mjs --software --quality lite --port 54644`, exit 1: game booted at tier 1, traffic invariants zero, 7 HTTP 404 console errors. One software browser; job-owned loopback server/browser closed. `waterbfs.mjs`, exit 0: 5/5 reachable; generated `water_debug.png` moved to evidence. `diag.log`, `waterbfs.log`. |
| A6 | PASS | Final contract/scope/brand/i18n/census commands below. `scope-audit.json`, `changed-brands.json`, `brands.json`, `i18n-parity-sha256.txt`, `census.tap`, `self_review.md`. |

Commands used for the required new test and focused consumers:

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx289_cloud_decode_atomic.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4a_clouds.test.mjs tests/gfx_xb4a_flash.test.mjs tests/gfx_xb4a_grain.test.mjs tests/gfx_xb4a_horizon.test.mjs tests/gfx_xb4a_install.test.mjs tests/gfx_xb4a_partial.test.mjs tests/gfx_xb4a_style.test.mjs tests/v2/nx55_outdoor_composition.test.mjs
dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb4a_static.test.mjs
```

Selector commands and Mac adjustment:

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
dl 3600 node --import "$OUT/selector-force-exit.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
dl 1560 python3 "$OUT/selector-handoff.py" 1500
```

The ordinary run encountered the inherited I1e `/proc` error and retained an interval. The detached base reproduced that failure and hang. Native `--test-force-exit` completes the base file with 11 tests, 10 pass, 1 fail and zero cancellations. The evidence-only preload adds that native post-test exit flag to the selector's child runners. Selection, assertions, fixtures and serial settings remain intact. The intermediate 1800-second bounded run was stopped before repeating with the longer bound. Both incomplete logs are retained. Only job-owned processes, verified by descriptor ownership, descendant relationships/start time or exact task cwd/fixture command, were stopped. The full suite was never run.

The final serial server group approached the 3600-second wrapper limit. A Darwin kqueue observer registered for the owned selector's exit status before stopping only its deadline parent. The same selector PID continued with all accumulated results. The deadline parent exited 143; the observer records the selector's actual exit status and enforces a further 1500-second bound. A separate non-parent probe first verified status capture using an exit-7 child. `selector-handoff.json`, `selector-watch.log`, `selector-deadline-parent.exit` and `kqueue-probe.json` retain this evidence. No test runner was restarted during this handoff.

Literal completed selector result:

```text
TEST_SELECT pass=3254 fail=24 files=366 ms=4220608 skip=17
```

The completed selector exits 1. All 24 reported failures reproduce on the pinned base; 23 match normalized messages and assertion fields. The remaining check reproduces the same global scratch-census assertion with volatile directory contents. Per the job rule these are recorded as base/env. Required NX289 tests have no failures.

| Read-only file | Failing checks | Classification | Cause | Base evidence |
| --- | ---: | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env | Linux `prctl` supervisor unavailable. | `base-nx86.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env | Existing `content/v2/so16/art.json` generation mismatch. | `base-v2-no-deps.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env | Linux `/proc` census unavailable; native post-test exit required. | `base-i1e-force-exit.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env | Supervisor explicitly requires Linux `/proc` and `prctl`. | `base-nx07-targets.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env | Existing portable art-output mismatch. | `base-nx46.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env | Linux supervisor/startup observation requirements. | `base-nx75-targets.tap` |
| `tests/pages/build_pages.test.mjs` | 3 | base/env | Inherited HEAD publication refusals plus the shared temporary-directory census flake. | `base-pages-group-repeat.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env | Same inherited HEAD publication refusal list. | `base-pages-targets.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env | Same append-barrier, artifact-lifetime and interruption assertions. | `base-nx83-targets.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env | Existing baseline-coverage assertion. | `base-nx131.tap` |
| `server/test/i1a_economy.test.js` | 1 | base/env | Missing Linux `/work` scratch root. | `base-i1a-target.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env | Missing Linux `/proc/self/task/<PID>/children`. | `base-i1e-server-target.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | base/env | Same swallowed synchronous handler-observation assertion. | `base-nx140-target.tap` |

NX106 is nondeterministic: the first base pages group passed that check; the repeat failed at the same `build_pages.test.mjs:1013` assertion. Candidate observed an added temporary catalogue; base observed a removed one. The unchanged test compares every catalogue directory in shared `os.tmpdir()`. A candidate single-check rerun and both base/candidate controls with separate job-owned temporary directories pass 1/1. The raw differing directory lists remain in `failure-parity.json`; this is not claimed as byte-identical log output. No assertion or fixture implementation was edited.

17 existing selected skips are retained in the selector log. The i18n command's inherited findings are described below. The software diagnostic's 404 result is advisory.

Detached-base controls use `git worktree add --detach "$OUT/base-checkout" BASE`, read-only links to the same preinstalled dependencies, and the same test imports/flags for each group. Baseline target name filters run the exact failing checks. Test names, error messages and assertion fields are compared after checkout-path normalization; static build-refusal arrays are fingerprinted as well. Temporary fixture identifiers and transient scratch-census results are called out separately. The temporary checkout is removed afterward.

Final audit commands:

```sh
dl 180 node tools/ci_brand_grep.mjs --json
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs
git diff --stat 1a577891ce34d4a40343cc5f864b4ae3137e0533
git diff --check 1a577891ce34d4a40343cc5f864b4ae3137e0533
```

Brands: runtime scan exit 0, 918 files, 0 hits, 77 allowed, 0 stale. Changed runtime/test files use `scanBrandText`; Markdown uses `brandHits`; the existing allowlist is validated first. All 3 changed files have 0 raw/filtered new candidates. The strict i18n command exits 1 on both base and candidate with byte-identical output: 9600 findings in 918 owner files, SHA-256 `d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671`. Localized literals/baselines stay unchanged; new runtime errors are English. Final tracked-test E10 census: exit 0, 3/3, zero failures/skips/TODOs.

Scope: exactly `js/gfx/sky/clouds.js`, `tests/gfx_nx289_cloud_decode_atomic.test.mjs` and `docs/NX289_REPORT.md`. Expanded census: 1930 base hits and 1958 final hits, all classified; 456 read-only fingerprints match. Whitespace check exits 0; initialization, runtime imports, asynchronous ownership and shader guards are byte-identical. No new runtime module, import, API/manifest row, texture object, shader, decoder, catalog/art change, ownership/default flag or world/Activities/chess/fishing/kite change. The report copy in the evidence root is identical to the committed document. Commit and final clause-by-clause review are recorded in `commit.txt` and `self_review.md`.

The checks establish CPU/texture-metadata correctness and byte parity. Software browser diagnostics provide no hardware timing, visual, device-memory or Gate B approval.

## NX289 (2026-11-12)

Preflight the complete decoded batch, then stage mips, style rows, pair data and merged bytes before publishing. Refusal tests should retain texture/buffer identities and versions, inject a late derivation failure, and force a later pair rebuild to expose hidden partial raw-layer writes. Preserve valid-byte fixtures alongside refusal tests. This lesson stays in the job report; `KNOWLEDGE.md` remains unchanged.

STATUS: GO
