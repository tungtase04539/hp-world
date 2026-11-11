# NX138 — Cold bytes to first playable frame (NYDec)

**NO-GO.** Complete encoded-byte accounting was not obtained. The six-capture batch reached the required cutoff, but its CDP journals contain missing encoded document bytes, incomplete worker bootstrap response accounting and one orphan worker request. Certified bytes are explicitly null with reasons. The +5% gate therefore fails closed. Two earlier diagnostic browser/server lifetimes also exceeded the literal job-wide one-lifetime limit.

Dispatch/source/base SHA: `786ed481ea842c8ca14ea1290909c1f0adc53393`. Asset SHA: `0120be106238e95d8db230ce960061a1defa15ec`. The stale local noibo ref was never used as a diff target. The attached older snapshot was factual reference only; dispatch source hashes match it except for KNOWLEDGE.md, whose relevant current guidance was read. Lessons are recorded here because KNOWLEDGE.md is read-only for this task.

Inputs: the supplied NYDe-in.tar SHA-256 is `656a4f89c36398caac06cd87624a0a3b85aa554a390f3cb983a8e667c3b2f637`; its sidecar and all seven enclosed file hashes matched. Only this input tar was extracted. Dependencies were preinstalled. No packages, assets or browser binaries were downloaded.

Implementation:

- `tools/qa/load_bytes.mjs` exports pure `checkLoadBytes` and `accountLoadBytes`. Importing it does not inspect capture environment or start Playwright, a server or a lease. Both CLI modes use the exported verdict. --check reads tables or snapshots; --capture refuses an existing baseline.
- Comparisons require finite, nonnegative bytes for T1/T2M/T3. Equality and exactly +5% pass; +5%+1 byte and a 10%-lower baseline fail. Metadata is compared only when both sides carry meta; provenance sourceSha/captureId/timestamp changes are ignored while configuration, assets, browser and transfer changes fail.
- Accounting sums only Network.dataReceived.encodedDataLength with CDP timestamps at or before the cutoff request timestamp. Exact duplicate deliveries are deduplicated; redirect request-ID reuse gets separate hop identities. Partial bodies count, post-cutoff bytes and the marker do not. Response/header and loadingFinished totals remain separate diagnostics. Blob/data resources retain non-wire inventory with null/reason for unavailable transfer fields; their decoded bodies are not counted again.
- The server binds only 127.0.0.1, uses explicit MIME and no-store, and serves worktree files before exact pinned assets/ or assets_lite/ cache files. Real paths must remain within those roots. The local asset commit was verified as an ancestor of assets-storage. Its two asset directories were streamed once into a unique sibling temporary cache, serialized per SHA and atomically published with a matching .complete marker. Later attempts reused that complete cache.
- The final batch uses one CPU Chromium lifetime and six fresh BrowserContexts, blocked service workers, Network.enable and cache-disabled page/worker CDP sessions before navigation/code execution, fixed 1280×720/DPR1/en-US/UTC/seed314159, and explicit software flags. No HTML was substituted. No full-to-lite route override was used; the game made its normal tier-based mixed asset requests.

Exact route, with only port/tier/profile varying:

`http://127.0.0.1:<port>/index.html?qa=1&gfx2=core&qaTier=<1|2|3>&qaProfile=<T1|T2M|T3>&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`

The world-start observer was installed before appearance/Start clicks. Each trace shows real controls, hidden title screen, hp3d:world-started, the actual frame-hook game context, successful enabled whenV2Ready, and the first subsequent frame. That hook fetched /__nyd_cutoff (204); its Network.requestWillBeSent monotonic timestamp is the cutoff. Node wall time and DOMContentLoaded were not used as the cutoff. Screenshots are explicitly after-cutoff images; they retain the real v2 origin-choice overlay. No overlay was hidden to manufacture a street image.

Host: Apple M5 Ultra, arm64, darwin 27.2.0, Node v24.22.2; Chromium 157.0.8103.51. The verbatim renderer in every measurement/log is:

`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`

Explicit CPU flags include `--use-angle=swiftshader` and `--enable-unsafe-swiftshader`. There is no GPU lease or GPU/FPS claim. CPU boot observations and timeouts do not certify production latency, phones or an absolute time/byte budget. Transfer definition is exactly **uncompressed loopback bytes, not production brotli**. The +5% value is the plan engineering margin, not an owner budget.

Six independent final-batch captures:

| Phase | Profile/tier | Capture ID | Reported encoded chunks (diagnostic B) | Certified bytes | Armed frame → cutoff frame |
| --- | --- | --- | ---: | --- | --- |
| baseline | T1/1 | `baseline-T1-09fd9350-597f-4f42-b4bd-26eb54ae3958` | 45,628,169 | null | 2 → 3 |
| baseline | T2M/2 | `baseline-T2M-409564f1-92ab-4f11-b27c-837e25fa6533` | 53,282,986 | null | 2 → 3 |
| baseline | T3/3 | `baseline-T3-b43826a6-c69f-4124-ae82-f172fe381ab2` | 54,257,181 | null | 5 → 6 |
| validation | T1/1 | `validation-T1-653aa5b6-f2a2-4a3a-afd7-d45262226522` | 45,757,540 | null | 4 → 5 |
| validation | T2M/2 | `validation-T2M-e3a3a24d-3690-48a6-a664-61f7949f5e95` | 53,077,738 | null | 4 → 5 |
| validation | T3/3 | `validation-T3-ae5af0a7-4c3c-42d6-b255-800935a2c103` | 52,813,140 | null | 2 → 3 |

These diagnostic sums are incomplete observations, not accepted load-byte totals. Every certified total is null with a concrete reason. All six IDs are distinct. All six predicate/pairing checks and raw-journal replays match; all worker sessions report Network/cache setup complete. Cached/SW/prefetch rows: 0; HTTP failures: 0; failed requests: 0; authoritative server 404s: 0; page/console/protocol-command errors: 0. Accounting errors remain blocking despite those successful controls.

Every /index.html document has positive Content-Length/decoded body and a completed transfer but zero encoded bytes in its dataReceived event. Some /js/lm/idle_build.js, facade_atlas_worker.js, shopsign_atlas_worker.js and horizon_worker.js bootstrap requests lack response accounting, and some also have zero encoded body data. Validation T1 additionally has response/data/finish events without a request-start event for worker request 67390.768 (/js/shopsign_atlas.js). These are observed journal gaps on this host/harness; their precise protocol/attachment root cause is unresolved. They were not repaired by substituting decoded or completion totals. NX138/CDP-157 is retained as an owner-tagged TODO with passing analyzer controls that detect these failures.

The baseline snapshot has schema NYD_LOAD_BYTES_V1, source/assets pin, transfer, profiles, per-type diagnostic counts, capture IDs, browser, machine, config and meta. Its accountingOK=false and bytes=null entries explicitly prevent certification. It was written once after the three baseline captures and never rewritten to obtain green. Validation used the unchanged file:

- Baseline SHA-256: `b661adfa04ab974ca5b7bdb8cc6521d5c8e3d520611f38053a84476a62e7427a` (before validation, between captures, after validation and after --check).
- Tool SHA-256 at capture/replay: `20f076cb5f2a5975e67f12043b84e67b1ef6648d260ae6eaac4de7cbade3b641`.
- Configuration ID: `34811d6d45431828c8eff86d4f8a11f6e626f274721d568fb1e969bf0456b33c`.
- Capture exit: 1. Standalone --check exit: 1. +5% acceptance: **UNMEASURED/FAIL**, because complete totals are unavailable.

Two earlier three-profile diagnostic attempts are retained under evidence/instrumentation-attempt1 and instrumentation-attempt2 with their exact tool snapshots and logs. Neither wrote a baseline. Attempt 1 identified blob/non-wire handling and encoded gaps; attempt 2 removed request interception and retained the HTTP gaps. The final batch enabled durable CDP reporting and preserved all six captures without retrying or replacing its saved baseline. Total owned capture lifetimes/asset servers across the job: 3, sequential and closed; final batch: 1 lifetime/1 server. The literal job-wide lifecycle requirement is **FAIL**, not waived by the diagnostic labels.

Validation commands (from the worktree root; IN=/Users/macstudio/hp-world-work/jobs-out/NYDec/inputs/NYDe-in, OUT=/Users/macstudio/hp-world-work/jobs-out/NYDec):

| Command | Exit | Evidence |
| --- | ---: | --- |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs" on untouched dispatch base | 1 expected | evidence/base-red.log |
| Same attached regression after implementation | 0 | evidence/regression-green.log |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx138_load_bytes.test.mjs | 0 | evidence/owned-tests.log: 11 pass, 0 fail, 1 TODO |
| Exact owned regression copied externally and run with NYD_REPO_ROOT against the clean pinned base | 1 expected | evidence/owned-base-red.log; missing additive tool |
| Selector preview --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --json | 0 | evidence/selector-preview.json: full=false, 36/1316 |
| node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --run --test-timeout 120000 | 1 | evidence/selector-run.log; evidence/selector-result.json |
| node "$IN/timeout.mjs" 5400 node tools/qa/load_bytes.mjs --capture --baseline tools/qa/load_bytes_baseline.json --out "$OUT/evidence/capture" | 1 | evidence/capture.log; evidence/capture/summary.json |
| node "$IN/timeout.mjs" 60 node tools/qa/load_bytes.mjs --check --measurement "$OUT/evidence/capture/validation.json" --baseline tools/qa/load_bytes_baseline.json | 1 | evidence/cli-check.log |
| node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" 786ed481ea842c8ca14ea1290909c1f0adc53393 "$OUT/evidence/self-audit.json" | 0 | evidence/self-audit.json; evidence/self-audit.log |

Literal selector line:

`TEST_SELECT pass=357 fail=15 files=36 ms=700192 skip=11`

The attached selector and required host primer are byte-identical (SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43). No full suite was run. All 15 selected failures were reproduced with the four new files held outside the checkout, HEAD still pinned and git status/diff empty. Classification: **base/env**. Details and exact commands are in evidence/base-result.json and the following logs:

| File | Base exit | Failed assertions | Evidence |
| --- | ---: | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | 1 | `base-tests_e10_hermetic_census.test.mjs.log` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 1 | 5 | `base-tests_nx87_overlap_fixture_contract.test.mjs.log` |
| `tests/pages/build_pages.test.mjs` | 1 | 2 | `base-tests_pages_build_pages.test.mjs.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | 1 | `base-tests_v2_i1e_activation.test.mjs.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | 2 | `base-tests_v2_nx07_migration_scope.test.mjs.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | 4 | `base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log` |

E10 has the inherited nk1b host-path census finding. The Pages checks retain existing source-context refusals; their login/deploy test uses the committed local stub, not a real account or deployment. NX87, I1e, NX07 and NX75 fail Linux-only prctl and /proc supervisor assumptions. I1e's synthetic detached timer processes were closed by exact owned PID after its /proc failure, on both candidate and base; the original failure remains recorded. These base/env failures alone do not determine this job's NO-GO.

Acceptance:

- A1 **PASS**: base-red → green additive regressions; boundary/invalid/metadata cases; deterministic partial/post-cutoff/duplicate/redirect/cache/SW/marker accounting; import safety; CLI verdict and immutable-baseline controls. Owner TODO is explicit, not an active red test.
- A2 **FAIL**: six independent cold captures and all required cutoff/pairing evidence exist, but complete encoded-byte accounting is missing. Literal job-wide lifecycle count was also exceeded.
- A3 **FAIL / UNMEASURED**: the snapshot stayed byte-identical, but null certified totals prevent a +5% verdict. There is no accepted numerical cold-byte baseline.
- REQUIRES/Provides and exact four-file allowlist: checked by the attached audit; final changed-file scanBrandText and diff stat are retained in self-audit.json. Diagnostic browser/hardware labels must be read as evidence, not new game content.

The unchanged scanBrandText found two diagnostic hits: baseline JSON line 165, CPU model "Apple M5 Ultra", and the corresponding quoted hardware label in this report. Both were reviewed as required machine evidence and retained verbatim. The tool and test have zero hits; no scanner, allowlist or game text was changed to suppress either match.

Lessons: a positive decoded body or loadingFinished total cannot repair this transfer definition; a cold-byte tool must fail closed on encoded accounting gaps. Blob URLs describe already-fetched local data, not a second wire transfer. Worker bootstrap attachment needs protocol-level verification as well as enabled Network domains. Instrumentation recovery should stay inside the permitted lifetime instead of launching additional diagnostic lifetimes.

All logs, raw accounting CDP journals (request headers/cookies/bodies omitted), per-request reconciliation/inventory, predicate traces, timestamps, screenshots, source hashes, base reproductions, scope audit and self_review.md are under /Users/macstudio/hp-world-work/jobs-out/NYDec/evidence. Assets are cached separately under /Users/macstudio/hp-world-work/macq/asset-cache/0120be106238e95d8db230ce960061a1defa15ec/. The four owned additions are committed on mac/NYDec; the commit and final clean-status receipt is evidence/final-state.json. No runtime/gameplay/art/asset pin files were changed.

STATUS: NO-GO: incomplete native CDP byte accounting leaves the baseline and +5% gate unmeasured; the job-wide capture lifetime limit was exceeded.
