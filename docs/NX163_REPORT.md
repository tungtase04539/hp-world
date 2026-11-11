# NX163 / NYHc — v2 icon consumer closure audit

Executed 2026-11-12 on native arm64 macOS. Audit implementation and negative controls are delivered; consumer closure is **NO-GO**. The needs HUD has no installed icon, gift delivery is unavailable, and the sole browser measurement failed. Existing base/environment test failures and the absent optional build are not the reason for this verdict.

Worktree: `/Users/macstudio/hp-world-work/macq/wt/NYHc`, branch `mac/NYHc`.
Native evidence: `/Users/macstudio/hp-world-work/jobs-out/NYHc` (`$EVIDENCE`).
Extracted input: `$EVIDENCE/inputs/NYHc-in` (`$INPUT`).
Dispatch base captured before edits: `b6898dc34bd81752173bd666558bba234a42ca7b`; its Git tree is `03ba39be6dc69bf1f7c2ffad9c83dcc3e74bb333`. Every base/diff command uses this pinned commit. The local noibo ref was never a diff target.

**Input and identity evidence**

| Input or measured scope | SHA-256 / identity |
| --- | --- |
| Attached archive, 17817600 bytes | `3832f76a2f1bc3db33cd5fbc070005d89e2f9fa1cf4f92a2ace643091f15ea4b` |
| Adjacent checksum file, 78 bytes | `77acdf9c3d108228936f796e3ee72dc2252117f10f7d48f41a35ee21b71c1323` |
| SOURCE_MANIFEST.json | `afb6917f3fd52a41c51f43693a00e17c3da035f4e4325de077ce1cae99d37e5e` |
| Packet historical source commit | `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5` |
| Packet measured source tree | `5a51d153965a3a24a873d5c9d7ae36cc6be7d68290f701267068039c111d4446` |
| Dispatch measured static closure tree | `004056362f3da1fd95e851c994d2cceae59969bf91f467810819a18de78fe5d2` |
| Final checker | `82f87b047abfa67d6c9eb63742d470a8e6e8e99bc1370f975444b9380ba9cf52` |
| Executed browser fixture module | `68156815b0e04f960412c2cde330ece1f987843c25293b13c622e86eb83e7cc5` |

`input-verification.json` and `input-tar-list.txt` retain the checksum, all 685 archive members, and extraction identity. Absolute/traversing paths, backslashes, symlinks, hardlinks and non-regular payloads were rejected before extraction outside the repository. No evidence archive was unpacked. The supplied byte manifest validates 625/625 packet files; source contracts validate 12/12. `log-gates.json` retains the two SHA-verified historical merge-log excerpts for ICN1F and REL2; the original host log itself was not supplied.

`source-drift.json` compares each of the 613 SOURCE_MANIFEST entries with both roots. All 612 supplied production/dependency files match the dispatch checkout byte-for-byte. The listed `tests/v2/icn1_rare_icons.test.mjs` is missing from the packet, though present in dispatch. The packet also omits `js/v2/street_events.js`; its 12 event consumers are explicitly UNMEASURED in the packet audit. Historical source commits and art provenance hashes are metadata, not a substitute for current byte identities. Closure tree hashes have different measured scopes; the packet hashes its complete supplied manifest, while dispatch hashes the audited source/dependency closure.

**Implementation and inventory**

`tools/qa/v2_icon_closure.mjs` is import-safe and exports `V2_ICON_CLOSURE_VERSION='v2-icon-closure/1'`, `auditV2IconClosure` and `checkV2IconReference`. Static operation is offline. Only `--browser` imports `PW_URL` and then Playwright. The CLI writes an owned output directory, never builds or deploys, never edits its source or supplied artifact, and returns 0 for completed applicable checks without gaps, 1 for detected gaps/references, or 2 for tool/argument failure.

The final dispatch inventory contains **2011 records**. Every file-backed record has producer path, actual data pointer, consumer path/line, measured producer bytes/SHA, requested key, resolved file/fragment and symbol identity. Composed mission/kite records retain the real composition module and input pointers. Status distinguishes AVAILABLE_ART, VERIFIED_CONSUMER and GAP; representative DOM verification does not upgrade every consumer sharing a symbol.

| Source-derived inventory | Count |
| --- | ---: |
| Real D1 glyph keys | 47 |
| UI3 canonical names / aliases | 192 / 82 |
| D2 catalog rows / actual SVG symbols | 198 / 196 |
| Job rows / event types | 21 / 12 |
| Needs stat controls / gift rows | 2 / 144 |
| Real buildSoCatalog rows / reward print SVGs | 362 / 40 |
| Scanned v2 SVG files | 260 |

All 198 D2 rows resolve into 196 symbols. `SHARED_SYMBOL` records retain `job-sua-xe + svc-sua-xe -> d2-job-sua-xe` and `need-nghi + obj-ghe-da -> d2-need-nghi`. Their sharing is not missing artwork. Rare/kite compositions, mission overlays, layout files, frames, reward print assets, CSS styles and HTML title rewards are classified by their actual representation. Jobs use the real generic OfferCard glyph; no distinct per-job control is fabricated.

Requested kit/world keys are checked before `safeGlyph -> d1-app-viec-lam` and `element -> tr-lich-gio` can hide them. Sổ `#d2-<name>` fragments are checked against the actual D2 file. Layout file fields reject unsafe schemes regardless of filename suffix, and the runtime data-image exception is bound to the exact image returned by the world consumer. The checker rejects missing files/IDs, duplicate IDs, wrong sprite identity, unsafe authored schemes, encoded traversal, symlinks, executable SVG, unsafe nested references and bounded cycles. Vietnamese non-ASCII Latin/combining text in text/tspan/textPath fails; ASCII words receive REVIEW; digits pass. Accessible labels remain attributes. D4 socket labels 1–12 pass. Versioned local font URLs remain local. Runtime world data images require measured local-symbol geometry provenance; an authored data URL cannot opt into that exception.

**Retained gaps and ownership**

| Scope | Result | Owner / follow-up |
| --- | --- | --- |
| Needs | 2 GAP records: real CSS stat rings contain no installed icon | G14 / I1 / needs; integrate an actual icon consumer |
| Gifts | 144 GAP records, one underlying unavailable delivery action; glyph art exists | NPC80 / I1; implement the real delivery consumer |
| Packet events | 12 UNMEASURED consumer records because street_events.js is absent | Source packet / G15; export the actual consumer closure |
| Packet byte manifest | 1 listed test file absent | Source packet owner; reconcile manifest and export |
| Sole browser probe | FAIL; one aggregate browser gap in runtime closure | NX163; a fresh authorized one-browser run is needed for the corrected fixture |

The final dispatch static command exits 1 with exactly 146 needs/gift GAP records and no invalid art references. The packet command exits 1 with 159 gaps (146 + 12 missing consumer measurements + one manifest mismatch). These are reported rather than repaired; no art, kit, consumer, data, manifest, pin, generator, runtime, activity split or Board host API was changed.

**Browser evidence and limits**

Exactly **one launch and one context** were used, headless with `--disable-gpu`, serving unchanged dispatch files and an owned fixture over loopback. No gpulock, GPU timing, full game boot, parity certificate or Gate B approval is claimed. The context, browser and HTTP server all closed in `finally` (`runtime/browser.json`).

7 of 8 view-instantiation checks passed: real kit/phone routes, the real jobs4 OfferCard consumer, real street event toast plus kit toast, real Sổ reward receipt, installed needs HUD, installed NPC contact gift view, and world image derivation. The needs/gift checks pass only as measurements of explicit GAPs. The rare collection mounted, but the initial virtualized flower tiles did not reach an icon-bearing rare row; that required icon measurement failed.

The session recorded 98 distinct served source files, 46 DOM URL records (33 use, 12 img, one CSS frame), zero page errors, **12 HTTP failures and 12 request failures**. The fixture server rejected real font `?v=2` requests. Its original DOM check also incorrectly rejected 18 intentionally hidden, zero-size navigation/retry glyphs. The original runtime evidence is preserved: browser FAIL, 28/46 DOM records accepted, six inventory records marked VERIFIED_CONSUMER, and 147 total runtime gaps. The runtime inventory has 2010 records because the later explicit D2 sprite metadata record was added after that measurement.

The final code accepts inert local version queries, distinguishes hidden art from verified rendering, and scrolls via the real tileRange helper to reach rare icon rows. Node regressions cover the font and rare-range fixes. The final fixture also handles its automatic favicon request locally without an authored data URL. **Those browser fixture corrections have not been rendered again.** `runtime-reference-recheck.json` uses the final checker offline on all 46 captured URLs: zero invalid references, 18 hidden render measurements still UNMEASURED, original browser status still FAIL. This does not upgrade the browser result.

Bounded original screenshots are `runtime/contact-sheet.png` (1280×1600), `rare.png` and `reward.png` (612×541 each), and `gifts.png` (612×431). Their bytes/SHA-256 are in browser.json; no screenshot was edited or substituted.

**Artifact**

No existing real internal build was staged. Its status is **UNMEASURED**, with null checks/error measurements; absence alone does not block tool GO. No public manifest was broadened. Supplied artifacts are checked against actual files/symbols and the internal include/required rules, without source fallbacks. Tree bytes and receipt hashes, including an adjacent internal-builder receipt, are retained read-only.

Node tests exercise complete small internal asset fixtures, deleted assets, and receipt identity. The retained synthetic artifact check is PASS with four required include files, zero measured artifact errors, tree SHA `8aabb93fab3b391a5e4502e5aa2ed7a8562a28735b94951f00d7b20712312f08` and original receipt SHA `3c9cdd566e521c5970b417bf20107064ae9c55188fd28468feac4d5f306815de` (`artifact-synthetic/closure.json`). The synthetic source intentionally lacks full production catalog inputs, so its whole CLI exits 1; this is not evidence of a complete real internal build.

**Validation**

All test invocations retain the runner's mac_compat import and append:

```sh
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--test-skip-pattern=^(?:deploy_pages:|stub.*wrangler.*deploy:)"
```

The first test command was the required 30-second deployment-skip sentinel. It reported pass=1/fail=0 with neither forbidden sentinel body executed. `deployment-skip-first.log` preserves that first transcript; `deployment-skip.tap` is the explicit TAP rerun. Named deployment exclusions are `deploy_pages:` and `stub.*wrangler.*deploy:`. Other selected skips retain their original reasons in `selected-skips.txt`.

The same final new test overlaid on the pinned base source projection exits 1 because the closure tool is absent (`base-regression.tap`, `regression-identity.json`). Final behavioral validation passes **23/23, zero skipped/TODO**, including copied producer mutants for deleted file/symbol, wrong sprite containing the same valid ID, external/traversal/double-encoded URL, Vietnamese SVG text, and each concealed fallback. Tests do not import Playwright or launch a browser; an import guard verifies the static entry point.

The original selector preflight is `full=false`, 42/1390 files. The final preflight after adding the report and knowledge note is also `full=false`, 45/1390 files. The required selector run used the native primer (byte-identical to the attached primer), the pinned base, `--no-cache --concurrency 1` and a 2400-second outer deadline:

```text
TEST_SELECT pass=345 fail=20 files=42 ms=871236 skip=10
```

All 18 non-browser failures reproduce on the pinned Git source projection: **16 base/env** (NX86/NX87 Linux prctl supervisors, I1e /proc census, NX07 and NX75 Linux lifecycle fixtures), plus **two base failures** (E10 existing ungated inputs and the Pages source-context assertion). E10's two-row assertion payload and the Pages 2097-row payload match exactly. The per-test names, matching diagnostics and source logs are in `selected-failure-comparison.json`. The first incomplete NX86/NX87 projection lacked phaseD dependencies; it was repaired and its final comparison is `base-nx86-nx87-final.tap`.

The two original NXJ native browser tests are **budget/unmet**, not base/env and not silently skipped. An evidence-only loader rejects Playwright imports before another launch; `browser-budget-denials.jsonl` and `selector-browser-stage.json` record that unmet stage. The final three-file delta (tests/e9_xq_labels.test.mjs, tests/solo_public.test.mjs, tests/v2/nx48_asset_manifest.test.mjs) was run through the same primer runTests function with concurrency 1 and a 300-second outer deadline. Its exact result is `TEST_SELECT pass=76 fail=1 files=3 ms=23004`. All 76 non-browser cases passed; the added E9 raster test was explicitly blocked by the same browser budget guard. Across the original run and this disjoint delta, all 45 final selected files were attempted, with three required browser test measurements unmet. The I1e /proc failure left two interval fixtures alive; only ancestry-verified owned PIDs were stopped to let the selector finish. The equivalent base cleanup is retained as well. No full suite ran.

Principal commands (all deadlines remain below the job's remaining wall time minus report reserve):

```sh
node "$INPUT/run-deadline.mjs" 30 node --test "$INPUT/deployment-skip.test.mjs"
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base b6898dc34bd81752173bd666558bba234a42ca7b --phase requires
node "$INPUT/run-deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/qa/nx163_*.test.mjs
node "$INPUT/run-deadline.mjs" 120 node tools/qa/v2_icon_closure.mjs --source "$INPUT/source" --out "$EVIDENCE/packet"
node "$INPUT/run-deadline.mjs" 120 node tools/qa/v2_icon_closure.mjs --source "$PWD" --out "$EVIDENCE/dispatch-static"
node "$INPUT/run-deadline.mjs" 600 node tools/qa/v2_icon_closure.mjs --source "$PWD" --out "$EVIDENCE/runtime" --browser
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base b6898dc34bd81752173bd666558bba234a42ca7b --json --no-cache
node "$INPUT/run-deadline.mjs" 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b6898dc34bd81752173bd666558bba234a42ca7b --run --no-cache --concurrency 1
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base b6898dc34bd81752173bd666558bba234a42ca7b --phase final
```

The selector also inherited the evidence-only browser budget guard; TMPDIR and NX163_TMPDIR point into native evidence. `HPW_NO_DEPLOY=1` was asserted before work. Final scope/brand/provides/diff evidence is `packet-final.log`, immutable-source evidence is `protected-source-check.json`, and acceptance-by-acceptance review is `$EVIDENCE/self_review.md`. Changes are committed on the original branch; no push, deploy, release, package install, external fetch, API spend or child agent was used. The native NYHc_REPORT.md is identical to this file.

STATUS: NO-GO: needs/gift consumer gaps remain; the sole browser probe failed and its corrections are not rendered again.

## Ghi chú rà soát (NYHc, 12/11)

Một lần chạy `--browser` trên mã cuối (1 launch, 1 context, CPU) cho browser=PASS: 54 bản ghi DOM, 0 lỗi trang, 0 lỗi HTTP/request. Các dòng STATUS/“chưa render lại” phía trên là bản của hộp, đã cũ. 146 khoảng trống needs/gift thật vẫn mở, NO-GO khép kín consumer giữ nguyên.
