# GBG2FU — capture audit, planner follow-up and isolated test baselines

GBG2 remains **NO-GO**. Preconditions pass: `docs/GBG2_REPORT.md` ends with `STATUS: NO-GO`; `tools/qa/gfx/gbg2_aa.mjs` exports `evaluateAA`. No push/deploy or native GPU capture. No gate, pixel comparator, tolerance, source pin, quality flag or production 300 ms admission limit is changed.

## Baseline and evidence

The supplied Linux box has one Git snapshot, `7ef5f518362d205dc511253cb0d943c9a6140db5`, containing the merged GBG2. It has no `noibo` ref or original Windows/host ancestors. The pristine detached worktree is `/work/gbg2fu-base`; selection uses `--base noibo --base-dir /work/gbg2fu-base`, the selector's supported fallback for an unavailable ref. This compares the supplied post-merge base with this branch; it does not reconstruct historical host commits.

Evidence is saved incrementally in `/work/evidence/gbg2fu/`: exact commands/exits and logs, `baseline-results.json`, envelope oracle bytes, full-world oracle gzip/metadata, fixture replay tests and selector output. Node v24.21.0, Linux; no dependency installation. Windows CIM behavior is replayed, not measured on a live Windows machine.

## Capture-audit classifier

The production audit now owns a separate identity/type cache for each launch. It binds exactly one Chrome root to the launching Node PID and the launch creation-time window, with an available browser command line. The launch window uses Node's millisecond precision; complete identities and ancestry ordering retain CIM's sub-millisecond precision. Descendants require the parent PID, complete creation identity and nondecreasing creation times along the observed ancestry. A previously unseen child whose command line is unavailable becomes `owned-child` only through that ancestry; renderer/GPU/utility command types remain recorded. Cached ownership survives command loss and parent exit only for the already proven child identity.

Every foreign Chrome process, including a typed renderer/GPU/utility, produces a persistent audit failure. Reused root PIDs cannot inherit ownership or evade failure by keeping the same numeric process count. A surviving owned child keeps the launch open after the root exits. The single-launch guard and final closure requirement remain enforced. Future process logs also include CIM command lines and ownership evidence.

`tests/gfx_gbg2fu_audit.test.mjs` replays all six original `jobs-out/GBG2/aa-native-t{1,3}/base-r{1,2,3}/chrome-processes.jsonl` fixtures. The original log stored command availability and parsed `--type`, not complete commands: the test reconstructs only those parser inputs and preserves each recorded null command, PID, parent and creation timestamp. This is an explicit limitation of the historical evidence. All six replays PASS, including the four originally failing audits; injected foreign renderer/GPU/utility/UNKNOWN PIDs remain FAIL after disappearance. Additional cases cover multiple generations, command loss, surviving children, missing/invalid/earlier creation times, orphan processes and PID reuse.

These are classifier replay results. Original GBG2 artifacts/verdicts are preserved. They do not clear T3's 134/89/195 differing pixels, final-state drift, candidate progression or any real-GPU Gate B row.

## Planner design and minimal reproduction

The old predicate concatenates all three pole arrays and scans every pole/offset for each 0.2 m envelope sample: approximately O(samples × poles), even when every pole is far away. The narrow repair adds a conservative per-envelope broad phase, then executes the original distance predicate over the filtered list in original order. It changes only `js/gfx/street/stalls.js`: 10 added / 1 removed lines, 11 total, below the 40-line allowance.

The broad phase bounds the **actual sampled world points**, rather than the smaller original body AABB on rotated streets. For every original pole offset it evaluates both extrema using exactly `x - P.x - d*T.ux` and the corresponding Z arithmetic. IEEE subtraction is monotone for the finite coordinate inputs: a sample satisfying the strict original distance predicate cannot lie outside either inclusive interval. All three transformer offsets, `P.S || S`, body/canopy ordering, sample order, early rejection precedence, and the original `Math.hypot(...) < .22 + EPS` remain unchanged. No re-associated center arithmetic or added acceptance margin is used. The filter is recomputed for each envelope, avoiding a persistent index invalidation contract.

`tests/gfx_gbg2fu_stalls.test.mjs` exposes only the existing private predicate in a test module instance. Its 110 original metre-scale cases cover rotated/translated bodies and canopies, transformer offsets, all three pole arrays, obstacle/tree precedence and points just inside/on/outside the distance boundary. Exact JSON reason bytes were recorded once on the pristine base; SHA-256 is `49d30f0b24ae96e6408e54d4f12b4c7c54ddefeb7e6762921d1a55cb87dc9038`, identical on this branch. The minimal complexity reproduction adds 2,048 far poles to a late-hit envelope and requires at most four distant-coordinate reads per pole, independently of sample count. Base reads 3,440,640 coordinates; branch reads 4,096, returning the same `pole` rejection (`operation-count.json`). It uses operation counts, not a relaxed time gate.

Full-world synchronous oracle: **115,465,003 / 115,465,003 bytes identical**, checked by streaming comparison of the decompressed outputs, SHA-256 `22db884559a34611472fb2097ff3655e99413168225b1ba1a85b5dc5ee096820`. All eight passes complete on both trees; input facts and all pass counts match (`world-comparison.json`). The helper exposes the original generator for read-only observation, executes all original producers/finalization without altering the production async gate, and saves the exact final JSON as gzip. The narrow repair is retained because both this complete oracle and the boundary oracle preserve bytes within the 11-line allowance.

Uninterrupted work still exceeds 300 ms in both offline runs. These are CPU planner diagnostics, not renderer/GPU measurements or new native admission evidence; the original 300 ms production rejection is intact. The native GBG2 admission verdict therefore remains NO-GO.

If the narrow repair preserves the full oracle it can remain as a local scan reduction. Closing admission still requires bounded scheduling for the remaining whole producers and finalizer: an identity-keyed spatial index of offset extents could reduce per-envelope broad-phase cost further, but would require lifetime/invalidation proof and stable candidate order. Producer/finalizer iterators then need resumable canonical state, unchanged rejection/occupancy order, byte comparisons against synchronous oracles across hours/profiles/partitions, and the original ≤300 ms native measurements. That larger change is outside this allowance; no admission PASS is inferred here.

## Isolated Pages and I1e comparison

Each complete file ran alone, once per tree, with `node --test --test-concurrency=1 --test-timeout=900000 <file>` (previous host selector limit: 120000 ms). Every run exited naturally with code 0, zero cancellation and zero TODO.

| File | Base PASS / FAIL / SKIP | Branch PASS / FAIL / SKIP | Base / branch duration |
| --- | --- | --- | --- |
| `tests/pages/build_pages.test.mjs` | 28 / 0 / 4 | 28 / 0 / 4 | 20.178 s / 18.977 s |
| `tests/v2/i1e_activation.test.mjs` | 11 / 0 / 0 | 11 / 0 / 0 | 45.911 s / 47.416 s |

`baseline-results.json` compares all 32 Pages names and 11 I1e names, outcomes and skip reasons: identical. It also records identical test, Pages builder, internal builder/server and I1e smoke source hashes. I1e's real detached-grandchild timeout/cleanup assertion completed and passed in both complete modules. Pages skips three pinned-asset-plan cases and one deploy-input case because the game/audio storage Git objects are absent. Skips are not passing assertions. These completed results establish equivalence for this supplied Linux base/branch; the cause of the earlier Windows timeouts remains unproven.

## Validation and remaining work

Focused audit/planner/A-A/GBG1/existing browser-audit checks: **27 PASS, 0 FAIL, 0 SKIP**, including the final clock-precision boundary case (`precision-tests.log`). The seven new tests run against pristine base code produce **1 PASS / 6 FAIL / 0 SKIP**, with all five new ownership checks and the scan-complexity reproduction failing; the original boundary oracle passes (`base-regressions.log`). Temporary test copies were removed. `KNOWLEDGE.md` adds one pointer to this report.

Required command: `node /work/attach/primer/test_select.mjs --base noibo --base-dir /work/gbg2fu-base --run --concurrency 1 --test-timeout 900000`. It selected **133/1253 files, full=false**. The selector started at `a3d4c1e`; the subsequent QA-only clock precision adjustment (`6fde39a`) is covered by the final focused run above. No runtime/oracle change followed its byte verification.

The **1,500 s outer wrapper limit was too short**: it sent SIGTERM after 1,500,138.753 ms while the final server module, `server/test/kf1c_rare.test.js`, was running. The required selector therefore has **no final overall TEST_SELECT summary** and remains an interrupted run. This is retained as a failure/limitation, not a passing selection. Its completed group summaries are:

| Completed group | Files | PASS | FAIL | SKIP |
| --- | ---: | ---: | ---: | ---: |
| root + net | 48 | 571 | 4 | 3 |
| v2 | 71 | 835 | 17 | 1 |
| Pages | 4 | 68 | 0 | 5 |
| other tools | 7 | 72 | 0 | 8 |

The first two server files completed 15 passing assertions before interruption. Only the interrupted final module was then run to completion through the same selector's exported `runTests`; completed modules were not repeated. It exited 0 with **41 PASS / 0 FAIL / 0 SKIP** (`selected-continuation.log`):

```text
TEST_SELECT pass=41 fail=0 files=1 ms=37898
```

That line describes the one-file continuation, not the original 133-file command. The completed results across the original run and continuation cover the selected modules without discarding the original interruption or assertion failures. The selector's Chromium worker/cache checks ran functionally under SwiftShader; they are not native GPU admission/performance evidence.

Every failed file from the completed selection has a completed base rerun. `selected-base-comparison.json` verifies identical test sources and matching exact failure names/multiplicity for all nine files:

| File | Matching failure footer records, branch / base |
| --- | ---: |
| `tests/e10_hermetic_census.test.mjs` | 1 / 1 |
| `tests/gfx_xb2a_provides.test.mjs` | 1 / 1 |
| `tests/gfx_xb5b5_contract.test.mjs` | 1 / 1 |
| `tests/sensitive_sites.test.mjs` | 1 / 1 |
| `tests/v2/g3a_isolation.test.mjs` | 2 / 2 |
| `tests/v2/g3c_isolation.test.mjs` | 2 / 2 |
| `tests/v2/i1d_online.test.mjs` | 1 / 1 |
| `tests/v2/nx21_port_isolation.test.mjs` | 9 / 9 |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | 2 / 2 |

G3a/G3c also execute within NX21; footer records and nested parent failures are not a leaf-test total. These comparisons establish matching named failures on the supplied base; they do not certify whole-suite diagnostic-byte equality or the earlier Windows environment. Actual failures include existing external-input/graph checks, stale wires/crane source pins, the I1d null queue row and unavailable NX34b history. None of their tests or pins was changed. The base server dependency directory reuses the supplied installation through an ignored link in the external worktree (`baseline-dependencies.json`); no package was installed or copied into the patch.

Process snapshots preserve selector PID/creation identities and ancestry; the post-run check finds no active owned process. The final box acceptance command is `node /work/attach/primer/accept_check.mjs --tag GBG2FU --spec /in/task.md --out /work/evidence/gbg2fu/accept-check.json`. GBG2's original strict A/A, native planning and broader Gate B failures remain open.

STATUS: NO-GO: GBG2 strict A/A and native 300 ms admission remain uncleared; the required selector was interrupted, with its last module completed separately
