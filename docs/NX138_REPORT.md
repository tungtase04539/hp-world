# NX138 — Cold bytes to first playable frame

NYDe is NO-GO because the mandatory asset ancestry prerequisite prevents all six game captures. The import-safe analyzer and its 18 pure Node controls pass. Capture orchestration is implemented and remains unverified in a browser. The baseline is explicitly UNMEASURED and fails the byte gate.

Dispatch source: `ad37da55eb9216e1214e1d3bed643e2f106bee81`. Asset pin: `0120be106238e95d8db230ce960061a1defa15ec`. Host: Darwin 27.2.0, arm64, Node v24.22.2, CPU model Apple M5 Ultra (diagnostic hardware label). Attachment SHA-256: `656a4f89c36398caac06cd87624a0a3b85aa554a390f3cb983a8e667c3b2f637`. All seven attached file hashes and 18 unique dispatch source hashes match. The game-input diff against dispatch is empty.

The asset commit exists locally, but both `refs/heads/assets-storage` and `refs/remotes/origin/assets-storage` are absent. The required existing-ref ancestry proof therefore fails. The bounded capture command exits 1 before export, server startup or Chromium launch. No asset ref was created or fetched. Both initial and final setup failures are retained outside the checkout.

Transfer is exactly **uncompressed loopback bytes, not production brotli**. The +5% gate is the plan engineering margin, not an owner byte budget. CPU deadlines constrain the tool and do not measure game performance. GPU/FPS acceptance, production delivery and physical phone measurements are N/A for this CPU byte task.

| Acceptance | Verdict | Evidence and limitation |
| --- | --- | --- |
| A1: base-red to green and analyzer controls | PASS | Attached regression fails on untouched dispatch, exit 1. Owned regression also fails with the new tool absent. Final attached tests: 2/2; owned tests: 18/18; exits 0. CLI boundary/excess/10%-lower controls give expected exits 0/1/1. |
| A2: three cold baselines and three independent validations | FAIL / UNMEASURED | Missing asset refs stop setup. There are 0 game samples, 0 verified capture IDs and 0 screenshots. Actual pairing/GPU, cached/SW/404 counts, cutoff timestamps, raw CDP logs, inventories and predicate traces are null because no browser launched. |
| A3: measured immutable baseline and +5% validation pass | FAIL / UNMEASURED | Baseline has null bytes and capture IDs. Checking it against itself exits 1. No measured validation verdict exists. |

| Profile | Required tier | Baseline bytes / ID | Validation bytes / ID | Actual tier / profile / GPU |
| --- | --- | --- | --- | --- |
| T1 | 1 | null / null | null / null | null / null / null |
| T2M | 2 | null / null | null / null | null / null / null |
| T3 | 3 | null / null | null / null | null / null / null |

These null values mean setup was blocked, not zero-byte samples. The UNMEASURED baseline SHA-256 remains `185fd52e0911c2d06b28da9ac0eae63a213cd01dcfcc30b1aca3f1eb4af1b8b3` before and after the final rejected attempt. This integrity check does not fulfill measured validation acceptance.

`checkLoadBytes(measurement, baseline, margin=0.05)` accepts tables and snapshot profiles, rejects invalid bytes on both sides, includes the exact +5% boundary and compares metadata only when both inputs supply it. Configuration/browser/assets/transfer differences remain significant; sourceSha/captureId/timestamp changes are ignored. The CLI uses this pure exported verdict.

The capture implementation defines one CPU Chromium lifetime, six sequential fresh contexts, blocked service workers, CDP cache disabling before navigation, seed 138, viewport 1280x720, DPR 1, locale en-US, the exact specified route and explicit SwiftShader flags. The pre-Start observer, successful enabled-v2 readiness through frame game context and first subsequent frame feed the same predicate reducer used by Node controls. The excluded 204 marker supplies the CDP cutoff timestamp. Pairing and verbatim software GPU logging require a real sample and remain unmeasured.

The shared accounting function sums timestamp-qualified dataReceived encoded bytes, including partial requests, into eight groups. Redirect hops and worker sessions have distinct identities. Exact repeated events are deduplicated while timestamp differences are preserved. Response/loadingFinished counters reconcile separately per hop. Missing accounting, cache/SW flags, failed requests and HTTP errors reject captures. The bounded raw accounting log omits headers and bodies. Server status and request reconciliation are independent checks. Deterministic self-made fixtures cover the same accounting path; their byte values are synthetic controls.

The unexecuted setup code streams only pinned assets/assets_lite into a unique temporary cache sibling, serializes publication, writes a matching completion SHA and renames atomically within its deadline. The loopback server enforces containment, explicit MIME and no-store responses, with worktree-first and same-path pinned-cache lookup. Orchestration would initialize a baseline after three valid captures and check three further samples while verifying hash stability. These paths still require real browser evidence after runner provisioning restores the required existing ref.

`IN=/Users/macstudio/hp-world-work/jobs-out/NYDe/input/NYDe-in`; `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDe`. Tests ran from the repository root with portable deadlines. All selector previews show full=false, 36/1314 files; the full suite was not run. The attachment and required host selector are byte-identical: SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

- `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"`: base exit 1, final exit 0 (2/2).
- `env PW_PATH=/nonexistent/nyd-import-safe.mjs CHROME_PATH=/nonexistent/nyd-import-safe node "$IN/timeout.mjs" 60 node --test tests/qa/nx138_load_bytes.test.mjs`: exit 0, 18/18, no skips/TODOs; imports require no browser or attachments.
- `node "$IN/timeout.mjs" 5400 node tools/qa/load_bytes.mjs --capture --baseline tools/qa/load_bytes_baseline.json --out "$OUT/evidence/capture"`: exit 1, required asset ancestry failure. Final probe uses capture-final, also exit 1.
- `env TMPDIR="$OUT/evidence/tmp" node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run --test-timeout 120000 --concurrency 2`: exit 1.

```text
TEST_SELECT pass=364 fail=15 files=36 ms=418862 skip=10
```

Exact-base reproduction temporarily removed only the four additive files and reset their index entries. HEAD/status were pristine at dispatch before and after the failed-file run; finally restored the owned bytes. The reproduction harness exits 0 for completing this procedure; its test subprocess exits 1:

```text
TEST_SELECT pass=47 fail=15 files=6 ms=292586
```

All 15 named assertions, actual/expected values and detailed diagnostics match base. Comparison ignores durations, scratch names and an optional Node internal queue stack frame; it preserves source stack frames and Python traceback. Classification is **base/env** under the Mac rule:

| Selected file | Failures | Reproduced diagnostic |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing ungated host-path input in tests/npc5/nk1b.test.mjs. |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Native Python cannot resolve Linux prctl. |
| tests/pages/build_pages.test.mjs | 2 | Identical existing source-context errors in build-plan and dry-run fixtures. The latter uses stub_wrangler; no deployment/account was used. |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scanning Linux /proc. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux supervisor contract rejects darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same Linux host rejection and held-startup assertion. |

The I1e test leaves detached Node fixtures after its /proc cleanup fails. Only descendants identified through this job-specific temporary path were reaped, with PID/start/command-name identities rechecked and recorded for candidate/base/host runs. These existing test defects remain with their owners. The NO-GO reason is the unfulfilled game-capture acceptance.

The mandatory host command was `env TMPDIR="$OUT/evidence/tmp" node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run --test-timeout 120000 --concurrency 2`, exit 1:

```text
TEST_SELECT pass=364 fail=15 files=36 ms=475960 skip=10
```

All 15 host-run failures also match the clean base under the same diagnostic comparison. `node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" ad37da55eb9216e1214e1d3bed643e2f106bee81 "$OUT/evidence/self-audit.json"` exits 0: 13/13 contracts, exactly four allowed files, no outside writes in the diff and zero changed-file scanBrandText hits. The hardware label above is diagnostic text. Both staged and working-tree diff whitespace checks pass. The final scope/stat and acceptance receipts are retained with self_review.md.

External evidence under `$OUT/evidence` includes setup.json and capture{,-final}/setup.json; base-red.log and base-owned-red.log; final-owned-tests.log, final-regression.log and cli-checks.json; selector previews/runs, pristine-base provenance and comparison JSON. self-audit.json and self_review.md carry final contract/brand/allowlist checks and acceptance review. All missing game evidence is explicitly listed in A2/A3 above.

Lessons belong here because KNOWLEDGE.md is read-only for this task. An existing asset object alone cannot prove storage ancestry. Metadata volatility must not become a CDP deduplication rule: timestamps distinguish equal-size chunks. Redirect response observations need per-hop reconciliation. World-started, title hiding and successful v2 readiness require a subsequent real frame; a debug global or DOM readiness alone is insufficient. Loopback transfer and CPU scheduling do not establish production or phone behavior.

STATUS: NO-GO: required asset-storage refs are absent; three cold baselines and three independent validations could not be captured.
