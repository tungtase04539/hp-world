# NX138 — Cold bytes to first playable frame (NYDeccF)

NYDeccF passes F1–F4 and capture acceptance A1–A3. The final collector completed three independent cold validations against the unchanged measured baseline. T1/T2M/T3 are +0.2131% / +0.1175% / +0.4941%, all within the +5% engineering margin. Capture-origin HTTP cached/SW/404/failed counts are zero in every sample.

Pinned base and validation source: `58ad35e25933aaa0a07ae35e5ba5813775c85fd2`. The reviewed commit `08a3d0fc4` was brought in by authorized cherry-pick (`b122ef3d`); its branch ref was unavailable. Only the four allowed paths differ from pinned base. All game inputs, asset pins, JS/CSS/server code and read-only documents remain byte-identical to that base.

Transfer is exactly **uncompressed loopback bytes, not production brotli**. The +5% margin is the plan engineering margin, not an owner byte budget. CPU deadlines bound the tool. These measurements do not establish GPU/FPS, production delivery or physical-phone behavior.

| Acceptance / finding | Result | Evidence |
| --- | --- | --- |
| A1 / F1: pure controls and base-red regression | PASS | 26/26 owned tests, import-safe 26/26, attached regression 2/2. Both focused F1 controls fail against exact pinned-base tool bytes and pass final. Existing HTTP cache/SW/404, partial/post-cutoff accounting and unexpected generated transfer controls remain enforced. |
| A2 / F2 / F3: three baselines plus three independent final-code validations | PASS | Three retained baselines replay exactly through final accounting; three new validation IDs and fresh BrowserContexts in one sequential CPU Chromium lifetime. Full raw replay matches each frozen event count and complete accounting object. Capture command and fatal cleanup path exit 0. |
| A3 / F4: immutable baseline and +5% verdict | PASS | All three profiles pass `checkLoadBytes` and CLI `--check`; metadata matches. Baseline SHA-256 before/after remains `3cf7761e1db77bb9a83cff7d7c453994d0421256eedcbb30b79ed39771e99e59`. |

| Profile | Tier | Baseline bytes | Validation bytes | Delta | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| T1 | 1 | 45,454,053 | 45,550,910 | +0.2131% | PASS |
| T2M | 2 | 53,108,870 | 53,171,293 | +0.1175% | PASS |
| T3 | 3 | 54,333,951 | 54,602,412 | +0.4941% | PASS |

Baseline IDs (retained, no recapture):

- T1: `baseline-T1-65fe8eac-08a1-468e-bfbc-f152ae38bf7d`
- T2M: `baseline-T2M-215bff01-2eff-4b24-83c4-f5df2e566864`
- T3: `baseline-T3-744d2e4c-eb9b-45db-a405-39f7c49f7018`

Final validation IDs:

- T1: `validation-T1-48dedb52-7f91-496c-9154-3bd5285bff02`
- T2M: `validation-T2M-951d568e-28c8-4414-9865-b54146d0f281`
- T3: `validation-T3-a3e24e03-8805-4e29-a532-9e49aae51201`

All six IDs are distinct. The final page targets are also distinct. Each validation calls `browser.newContext()` with fresh storage and closes that context before the next sample. The observer freezes before reconciliation; final gzip event counts equal `accountedEventCount` (T1 5,890; T2M 6,176; T3 5,783). Full inventories, auxiliary response/completion totals, post-cutoff bytes and predicate traces replay exactly. Evidence flush, context/browser close, socket close and server/access-log cleanup completed without error.

The baseline remains byte-for-byte unchanged. Replaying its three original raw archives through final accounting exactly reproduces 45,454,053 / 53,108,870 / 54,333,951 bytes and all eight type totals. No accounting change required recapture. The retained baseline source is the prior dispatch `f8f57a3fd72f6f6444739b6606583e02c6fc4ed3`; validations use the new pinned base above. Source provenance is deliberately excluded by the existing metadata contract. Assets/browser/configuration/transfer still compare equal. Historical T2M/T3 raw archives contain later completion events than their original JSON snapshots; final replay retains those auxiliary totals without changing cutoff bytes or the baseline.

The cache/SW failure gate now applies only to HTTP(S) rows whose origin equals the cutoff marker's origin. Generated data/blob rows retain their actual flags in inventory and have a separate `generatedRows` summary. Their cache/SW flags do not reject a capture. Nonzero generated encoded bytes still reject before or after cutoff. Cached HTTP rows still reject even after cutoff; post-cutoff network bytes remain excluded from cutoff/type totals. Pure controls cover both URL schemes, both sides of cutoff, same-origin HTTP and HTTPS, a different-port origin, cache notifications, disk/prefetch/SW flags and unexpected generated transfer bytes.

| Validation | HTTP rows | Cached / SW / 404 / failed | Generated data / blob | Generated encoded bytes |
| --- | ---: | --- | --- | ---: |
| T1 | 1,095 | 0 / 0 / 0 / 0 | 0 / 81 | 0 |
| T2M | 1,139 | 0 / 0 / 0 / 0 | 0 / 82 | 0 |
| T3 | 1,070 | 0 / 0 / 0 / 0 | 0 / 79 | 0 |

Generated cache/SW observations are also zero in these three captures. The synthetic controls cover the previously observed cached data URL. The original rejected T1 raw archive also replays successfully through the corrected gate: one cached data row at cutoff +7.719358 s, zero encoded bytes, and unchanged cutoff/type totals (historical-f1-replay.json). It remains historical evidence under NYDecc and was not reused as a new validation.

Configuration stays `NYD_CPU_COLD_V4`: headless Chromium 157.0.8103.51, 1280×720, DPR 1, en-US, seed 138, fresh contexts, serviceWorkers blocked, CDP cache disabled before navigation, native origin-only URL policy, clear weather, frozen 10:00 and male appearance. Exact route: `/index.html?qa=1&gfx2=core&qaTier=<1|2|3>&qaProfile=<T1|T2M|T3>&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`. Tier/profile pairings are verified as 1/T1, 2/T2M, 3/T3. Software GPU verbatim:

`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`

The world observer precedes real appearance/Start controls. Every predicate records world-started, hidden title, valid frame game context, enabled successful whenV2Ready and the first subsequent frame. The excluded uncached HTTP 204 marker's CDP request timestamp defines the cutoff. All three screenshots were reviewed: world and normal v2 origin chooser visible, title absent. This is CPU predicate evidence.

Host preflight verified an unlocked session and CoreGraphics active/online/awake. Capture used `caffeinate -du`. Assets pin `0120be106238e95d8db230ce960061a1defa15ec` is an ancestor of both existing storage refs. The matching complete external cache was reused. No fetch, dependency install, full-to-lite substitution or asset-pin change occurred.

`--validate` requires an existing measured baseline, captures only three new validation contexts, checks the original file before captures and verifies its hash afterwards. It never writes the tracked baseline. `--capture` retains its refusal to overwrite a measured baseline. The final collector SHA-256 is `9fdace4d2260122370f4e968a5c4a8a18f9ad5c0156071741205db07657e9a0a`; capture-source-integrity.json and validation-audit.json prove that those exact bytes ran and replayed.

IN=`/Users/macstudio/hp-world-work/jobs-out/NYDeccF/NYDe-in`; OUT=`/Users/macstudio/hp-world-work/jobs-out/NYDeccF`. The supplied attachment SHA-256 is `656a4f89c36398caac06cd87624a0a3b85aa554a390f3cb983a8e667c3b2f637`; all seven extracted file hashes match. Only that tar was extracted. The original NYDecc task was read from its saved macq job task.md; relevant CLAUDE/KNOWLEDGE sections and current source contracts were reread. The standalone APPROACH_NYD.md is absent on this host; the original task includes its binding capture/assets/IN/OUT rules and these were preserved.

Commands from this worktree, with finite deadlines:

- `timeout 60s node --test tests/qa/nx138_load_bytes.test.mjs`: exit 0, 26/26.
- `env PW_PATH=/nonexistent/nydf-import-safe.mjs CHROME_PATH=/nonexistent/nydf-import-safe timeout 60s node --test tests/qa/nx138_load_bytes.test.mjs`: exit 0, 26/26; no browser/attachment dependency on import.
- `timeout 60s node --test --test-name-pattern 'cached data/blob|cache/SW gate' "$OUT/evidence/base-controls.test.mjs"`: exit 1, both F1 controls fail. Only the import target changes to exact pinned-base tool bytes; full base control run is 19 pass/7 fail. The focused final run exits 0, 2/2.
- `timeout 60s node "$IN/timeout.mjs" 50 node --test "$IN/regression.test.mjs"`: exit 0, 2/2.
- `timeout 120s node "$OUT/evidence/replay-baseline.mjs"`: exit 0, all three cutoff bytes/type maps exact.
- `env TMPDIR="$OUT/tmp" caffeinate -du -- node "$IN/timeout.mjs" 5400 node tools/qa/load_bytes.mjs --validate --source-sha 58ad35e25933aaa0a07ae35e5ba5813775c85fd2 --baseline tools/qa/load_bytes_baseline.json --asset-cache /Users/macstudio/hp-world-work/macq/asset-cache --out "$OUT/evidence/validation-final"`: exit 0, three captures and cleanup complete.
- `timeout 120s node "$OUT/evidence/audit-validation.mjs"`: exit 0, full replay/predicate/pairing/HTTP/ID/hash checks.
- `timeout 60s node tools/qa/load_bytes.mjs --check --measurement "$OUT/evidence/validation-final/validation.json" --baseline tools/qa/load_bytes_baseline.json`: exit 0, `{ok:true,reasons:[]}`.

The mandatory host selector preview is full=false, 39/1,382 files; the final preview selects the identical files. No full suite was run. The required host command exits 1:

`env TMPDIR="$OUT/tmp/selector-host" node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 58ad35e25933aaa0a07ae35e5ba5813775c85fd2 --run --test-timeout 120000 --concurrency 2`

```text
TEST_SELECT pass=383 fail=19 files=39 ms=559449 skip=10
```

All 19 failures match exact pinned-base assertions, actual/expected values, Python diagnostics and project source frames. Comparison removes only durations, checkout/job temporary prefixes, mkdtemp suffixes and optional Node internal callback frames. The base is a clean detached local shared clone in OUT/tmp/base, at `58ad35e25933aaa0a07ae35e5ba5813775c85fd2` before and after tests. The source worktree and measured baseline were never swapped for base reproduction.

The initial seven-file base run exits 1:

```text
TEST_SELECT pass=50 fail=20 files=7 ms=418501
```

Its additional NX07 failure was a missing preinstalled pglite package in the temporary clone. Linking the existing source worktree server/node_modules resolves the identical package path; no download or install occurred. Only NX07 was rerun, exit 1:

```text
TEST_SELECT pass=1 fail=2 files=1 ms=6647
```

Replacing that file's initial three failure blocks with its dependency-corrected two failures gives 19 verified base failure blocks, all identical to the candidate. Both original logs and the explicit replacement provenance remain retained. The extra provisioning failure was never attributed to the deliverable. compare-final-failures.mjs exits 0; base-failure-comparison.json records 19/19 matches and no mismatch.

| Selected file | Failures | Classification / identical base diagnostic |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | base/env: existing ungated host-path contract in tests/npc5/nk1b.test.mjs. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: native libc lacks Linux prctl. |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | base/env: same missing Linux prctl. |
| tests/pages/build_pages.test.mjs | 2 | base/env: existing release-source guard in js/gfx/street/index.js; local stub deployment fixture reports the same guard. No deployment/account was used. |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: ENOENT scanning Linux /proc. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: Linux-only supervisor rejects darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: same host rejection and held-startup assertion. |

I1e's /proc failure leaves a detached interval fixture on this Mac. Expired >120 s job-prefix/lineage-verified fixture trees were closed after rechecking PID/start/command identity, preserving the original failing assertions. Resource tracing and cleanup receipts remain external. The selected failures do not determine GO/NO-GO under the binding Mac rule; all deliverable tests and all three captures pass.

The attached audit command `timeout 120s node "$IN/audit.mjs" 58ad35e25933aaa0a07ae35e5ba5813775c85fd2 "$OUT/evidence/self-audit.json"` exits 0: all 13 REQUIRES/Provides pass and the outside-allowlist set is empty. Unchanged scanBrandText reports only the retained baseline.machine.model hardware label Apple M5 Ultra; it is diagnostic provenance in the immutable reviewed baseline. No product/brand allowlist change. Diff whitespace checks pass. Exactly four allowed files differ from pinned base, and only collector/test/report differ from the reviewed work.

Evidence is outside the checkout: baseline-replay.json and three final-replay inventories; validation-final/{setup,baseline,validation,verdict}.json plus raw gzip CDP, screenshots and complete per-capture JSON; validation-audit.json; source/input-integrity receipts; base-red/owned/import-safe/CLI logs; selector/base reproduction receipts; self-audit.json and self_review.md. The evidence budget is at most 400 files / 512 MiB. No full suite, push, deployment, release, credentials/auth-home reads, sudo or child agents.

Lessons stay in this report because KNOWLEDGE.md is read-only: a generated URL cache flag does not describe a cold HTTP transfer; gate against the actual capture origin while retaining generated flags/counts. Freeze observation before both reconciliation and raw archive completion, and make evidence/context/browser/server cleanup failures fail the run. Preserve an existing measured baseline when replay proves cutoff accounting unchanged.

STATUS: GO
