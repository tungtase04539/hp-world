# NX138 — Cold bytes to first playable frame (NYDecc)

NYDecc is NO-GO. Three cold baseline captures passed. The first independent validation reached the playable cutoff and then recorded one cached generated data URL, 7.719358 seconds after cutoff. The strict task cache-row gate rejected it. T2M and T3 validations were not run after that rejection. The measured baseline was preserved unchanged; no retry or replacement was used to obtain green.

Pinned dispatch/base: `f8f57a3fd72f6f6444739b6606583e02c6fc4ed3`; branch `mac/NYDecc`. Assets pin: `0120be106238e95d8db230ce960061a1defa15ec`. Both existing assets-storage refs resolve to that pin and pass ancestry. All measured game inputs remain at dispatch. The attached FACTS snapshot is older; current `js/gfx/index.js` and relevant KNOWLEDGE sections were reread. No runtime, asset-pin or owner-decision files changed.

Transfer is exactly **uncompressed loopback bytes, not production brotli**. The +5% gate is the plan engineering margin, not an owner byte budget. CPU deadlines constrain QA execution. No absolute byte/time budget, GPU/FPS, production delivery or physical-phone claim is made.

| Acceptance | Result | Evidence |
| --- | --- | --- |
| A1: base-red to green and pure controls | PASS | Four new controls fail against exact pinned-base tool bytes; final owned tests pass. Final attached regression passes. |
| A2: three baseline plus three independent valid cold captures | FAIL | Three valid baselines and one rejected validation. One post-cutoff cached generated URL; two validations remain UNMEASURED. |
| A3: unchanged measured baseline and +5% validation pass | FAIL / INCOMPLETE | Baseline hash is unchanged. An independent three-profile passing verdict is unavailable. |

| Profile | Actual tier | Baseline bytes | Validation bytes | Validation result |
| --- | ---: | ---: | ---: | --- |
| T1 | 1 | 45,454,053 | 45926594 | REJECTED: cached generated URL |
| T2M | 2 | 53,108,870 | null / UNMEASURED | not run after T1 rejection |
| T3 | 3 | 54,333,951 | null / UNMEASURED | not run after T1 rejection |

The T1 byte difference is within +5%, but the sample fails the separate cache requirement. Unsupported measurements are null with a reason in `evidence/capture-native/validation-incomplete.json`. `--check` rejects that incomplete snapshot, exit 1. Baseline SHA-256 before/after validation: `3cf7761e1db77bb9a83cff7d7c453994d0421256eedcbb30b79ed39771e99e59`. `baseline.json`, the tracked baseline and `failed-verdict.json` prove identical bytes. The baseline has schema `NYD_LOAD_BYTES_V1`, measured per-type counts and capture IDs, source/assets pins, browser, configuration and metadata.

The valid baseline capture IDs are `baseline-T1-65fe8eac-08a1-468e-bfbc-f152ae38bf7d`, `baseline-T2M-215bff01-2eff-4b24-83c4-f5df2e566864` and `baseline-T3-744d2e4c-eb9b-45db-a405-39f7c49f7018`. Rejected validation ID: `validation-T1-850ff20f-631e-4b43-949a-494a0a0e016a`. Each capture used a fresh BrowserContext in one sequential CPU Chromium lifetime for this batch. Browser: Chromium 157.0.8103.51; host Darwin arm64, Apple M5 Ultra (diagnostic hardware label). Actual software renderer verbatim:

`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`

Configuration `NYD_CPU_COLD_V4` fixes 1280x720, DPR 1, en-US, seed 138, fresh storage, blocked service workers, disabled CDP cache, explicit SwiftShader flags, clear weather and frozen 10:00. The exact route is `/index.html?qa=1&gfx2=core&qaTier=<1|2|3>&qaProfile=<T1|T2M|T3>&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`. Tier/profile pairings are verified in all four samples. The observer is installed before real appearance/Start controls. Title hiding, world-started, successful enabled whenV2Ready through frame game context and the first subsequent frame are retained in predicate traces. The CDP request timestamp of the excluded HTTP 204 marker is the cutoff.

The cached row is a generated `data:image/svg+xml` microphone icon with zero encoded bytes, observed after cutoff. HTTP cached/SW/404 counts are zero. Its actual cached flag and rejection are retained in `validation-cache-detail.json`; it was not reclassified as a passing sample. A new deterministic control preserves this strict rejection. No runtime defect is inferred from normal generated-data caching.

The collector sums only timestamp-qualified Network.dataReceived encodedDataLength, including partial requests. All eight type groups, per-hop inventory, response/loadingFinished reconciliation and raw projected CDP events are retained. HTTP headers and request/response body fields are omitted. Redirect hops remain distinct; unambiguous page-to-worker handoffs share one request. Generated Blob auxiliary HTTP totals reported as -1 are null with a reason; their raw values remain in CDP evidence. Empty HTTP bodies require no data event when response and completion totals prove zero body bytes. Partial body data without response accounting fails.

Earlier diagnostic captures remain under `capture/`, `capture-v2/` and `capture-flat/`. They exposed page-level worker attachment timing, generated Blob totals, empty-body handling and interception-related audio aborts. A self-made worker fixture verified browser-level flat autoAttachRelated before navigation. Native Network.setBlockedURLs permits the capture origin and generated URLs while rejecting other hierarchical URLs on every port. Its controlled blocked request is retained under `cdp-native-block-control-final.json`. Allowed traffic uses the normal loader path. Failed probes were not baselines; the UNMEASURED sentinel stayed byte-identical until all three valid native-policy baselines completed.

Host preflights show no screen-lock property and CoreGraphics active/online/awake. The powerstate query in pmset was unsupported, so CoreGraphics supplied direct display evidence. Browser commands were wrapped in caffeinate -du and portable deadlines. Local pinned assets use the SHA-complete external cache, streamed publication and containment-checked no-store loopback serving; no full-to-lite substitution or network provisioning occurred.

IN=`/Users/macstudio/hp-world-work/jobs-out/NYDecc/NYDe-in`; OUT=`/Users/macstudio/hp-world-work/jobs-out/NYDecc`. Attachment SHA-256: `656a4f89c36398caac06cd87624a0a3b85aa554a390f3cb983a8e667c3b2f637`; seven extracted file hashes match. All evidence is outside the checkout. The attachment and required host selectors are byte-identical.

The pinned base already contains all four NYDe files, so the required initial attached regression passed 2/2, exit 0; an additive-tool-missing red would be false evidence. The new regression instead exercises actual base defects. Its exact-base tool copy differs only in the test import location; assertions are unchanged and provenance is retained. Final owned tests, import-safe tests with nonexistent browser/module paths, and the attached regression pass. CLI equality/+5% controls exit 0; +5%+1, 10%-lower and invalid controls exit 1.

The new owned suite is 23/23 PASS, with no skips/TODOs; import-safe execution is also 23/23, exits 0. Exact-base execution is 19/23 PASS and four genuine failures, exit 1. The four new failing controls cover worker-session handoff, generated Blob auxiliary totals, empty HTTP bodies and incomplete partial-response accounting. The post-cutoff generated-cache control passes by detecting and rejecting the observed condition.

All selector previews are full=false, 39/1357 files. The initial attachment run exited 1:

```text
TEST_SELECT pass=380 fail=19 files=39 ms=1087377 skip=10
```

The mandatory host selector exited 1:

```text
TEST_SELECT pass=380 fail=19 files=39 ms=567310 skip=10
```

The final guarded selector rerun follows the recorder-boundary and cleanup-failure changes:

```text
TEST_SELECT pass=380 fail=19 files=39 ms=520128 skip=10
```

Exact-base reproduction of the seven failing files exited 1:

```text
TEST_SELECT pass=51 fail=19 files=7 ms=682083
```

All three completed candidate runs match all 19 base failures in assertions, values, Python diagnostics and project source frames. Comparison removes durations, temporary prefixes/mkdtemp suffixes and optional Node task-queue/child-exit/socket-closure callbacks. Raw logs and normalized details are preserved. These failures are classified **base/env** under the Mac task rule; the capture rejection determines NO-GO.

| Selected file | Failures | Reproduced base diagnostic |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing ungated host-path input in tests/npc5/nk1b.test.mjs. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Native libc has no Linux prctl. |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Same missing Linux prctl in supervisor fixtures. |
| tests/pages/build_pages.test.mjs | 2 | Existing release-source text guard in js/gfx/street/index.js; stub deployment fixture returns the same guarded failure. No deployment/account was used. |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scanning Linux /proc. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Existing supervisor rejects darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same Linux-host rejection and held-startup assertion. |

The base harness backed up only the four owned files, wrote their exact pinned-base contents, proved HEAD/status pristine, ran the failed files and restored every original byte. The measured baseline hash also matches after restoration. I1e leaves detached interval fixtures on this Mac; only job-prefix/lineage/start-identity-verified expired fixture trees were closed, preserving their failed results. Provenance is in base-reproduction.json, base-failure-comparison.json, fixture-process-trace.jsonl and fixture-cleanup.jsonl.

Reproducible commands, run from the repository root with the recorded TMPDIR under OUT/tmp:

- `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"`: initial pinned base exit 0 (2/2), final exit 0 (2/2).
- `node "$IN/timeout.mjs" 60 node --test "$OUT/evidence/base-final-tests.test.mjs"`: exit 1, 19 pass/4 fail against exact-base tool bytes.
- `node "$IN/timeout.mjs" 60 node --test tests/qa/nx138_load_bytes.test.mjs`: exit 0, 23/23; final-import-safe.log records the equivalent nonexistent PW_PATH/CHROME_PATH run, exit 0.
- `caffeinate -du -- node "$IN/timeout.mjs" 5400 node tools/qa/load_bytes.mjs --capture --baseline tools/qa/load_bytes_baseline.json --out "$OUT/evidence/capture-native"`: exit 1, strict cached-row rejection.
- `node "$IN/timeout.mjs" 60 node tools/qa/load_bytes.mjs --check --measurement "$OUT/evidence/capture-native/validation-incomplete.json" --baseline tools/qa/load_bytes_baseline.json`: exit 1, missing T2M/T3 values.
- `node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base f8f57a3fd72f6f6444739b6606583e02c6fc4ed3 --json`: exit 0, full=false. The required host preview has the same result.
- `node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base f8f57a3fd72f6f6444739b6606583e02c6fc4ed3 --run --test-timeout 120000 --concurrency 2`: exits 1; initial and final receipts above.
- `node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f8f57a3fd72f6f6444739b6606583e02c6fc4ed3 --run --test-timeout 120000 --concurrency 2`: exit 1, mandatory host receipt above.
- `node "$IN/timeout.mjs" 1800 node "$OUT/evidence/reproduce_base.mjs"`: exit 1, pristine-base failed-file proof and restored hashes.

Raw replay reproduces all four cutoff byte/type totals exactly. T2M/T3 archives also contain post-snapshot completion events; their full auxiliary totals and inventories are retained in separate replayed-accounting JSON files. Final code freezes observation before reconciliation, records its event count, and makes owned-resource cleanup failures fatal. These final controller changes passed static/pure checks and were not recaptured after the measured baseline was initialized. Screenshots were reviewed at 1280x720: rendered world and normal v2 origin chooser, title screen absent. This is predicate evidence, not a GPU/colour certificate.

`node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" f8f57a3fd72f6f6444739b6606583e02c6fc4ed3 "$OUT/evidence/self-audit.json"` exits 0: 13/13 REQUIRES/Provides contracts, exactly the four allowed paths and no outside diff. The unchanged scanBrandText reports one hit: Apple in baseline.machine.model = Apple M5 Ultra. This is the observed diagnostic hardware label required for reproducibility, reviewed under the task exception; no allowlist or product content changed. Diff whitespace checks pass. Final scope/stat, resource cleanup, evidence limits and A-item PASS/FAIL receipts are in self_review.md and the adjacent JSON receipts. The full suite was never run.


Lessons are recorded here because KNOWLEDGE.md is read-only: browser-level target attachment must precede worker startup to preserve its response; URLPattern catch-all rules need a wildcard port; request interception can alter CPU startup traffic; generated data-URL cache observations can fail an all-row cold-cache rule after first playability. These observations do not authorize weakening the required gate.

STATUS: NO-GO: strict validation cache gate rejected a generated data URL; T2M/T3 validations are unmeasured.
