# NXJd — rendered NX44 talent acceptance on Mac

The verification deliverable is complete. Candidate rendered acceptance is **PARTIAL**: the final run has 58/60 concrete rows and 28/30 required category cells passing. English free-change consent is covered by Apply at 390x844 and in the 390 px desktop phone at 1280x800. Production remains unchanged; the owner follow-up below is required before visual GO.

## Admission and immutable inputs

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NXJd`, `mac/NXJd`.
- BASE was set once, before probe files, to dispatch HEAD `1c4458ed797bb926db87f4fcb833798b4f94ec80` (`dispatch.json`). This is the actual NXJb merge, with producer parent `24250d9ebfdc027d8a85091db735b4b7f4abb5ee` and first parent `a71c292b2a80b12985941c7d85238b96bdd683da`.
- Archive: own job incoming `box-attach/NXJd-in.tar`, 81,920 bytes, SHA-256 `22ebfb8a839b2aad8422de3283304d5beffd59b58ad9a7b9ad6fcf7b946cef12`. Checksum and complete tar listing were saved before private extraction. No supplied evidence archive was extracted. `archive-checksum.json`, `archive-list.txt`.
- INPUT: `/Users/macstudio/hp-world-work/jobs-out/NXJd/private/NXJd-in`. `INPUTS_OK NXJd files=6`; archive checksum also covers the checksum manifest itself. `REQUIRES_OK NXJd file_contracts=8 (log gates checked by host precheck)`.
- The staged checker delegates `^NOIBO_MERGED NXJb(?:c|F|B)*\s` admission to host precheck. The raw host event line was not attached; actual merged Git history and both parents were independently verified, rather than admitting source presence alone.
- Read `CLAUDE.md`, relevant G19/G19FU/phone/GPU notes in `KNOWLEDGE.md`, then `docs/NX44_REPORT.md` after admission. The producer report’s PARTIAL status is not used as a visual gate.
- All 18 older source pins were compared. Sixteen still match; only the UI index and strings differ, as expected from NXJb. Dispatch sources take precedence. `source-pin-comparison.json` records full hashes; the matrix records 53 source hashes and 166 served-resource hashes, including actual fonts and sprites.

## Real rendered fixture and evidence

`tools/qa/nxj_talent_viewports.mjs --out DIR` mounts the production `mountTalentApp` through `registerTalentPhone` and the real phone registry/chrome/tray. It loads index.html’s complete ordered stylesheet list with game styles enabled, plus production CSS imports and dynamically added phone styles. There are no inline layout rules, alternate catalogs, fake DOM, baseline runtime overrides, real accounts or wallet access. The frozen forty-node talent-1 fixture and all snapshots go through the real validators. Snapshot shape and memory storage follow NXJb/NX24 conventions; adapter state and command replies are controlled fixtures.

The final D2 run uses one native Chrome/157.0.8103.51 process, three viewport contexts, DPR 1 and visualViewport scale 1. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; vendor: `Google Inc. (Apple)`; actual production tier: 3. It runs under gpulock and rejects software renderers. There is no Safari, physical-phone memory, world, performance, laptop/box image or owner-approval claim.

The 192 full viewport PNGs are native evidence. Thirty-four native-scale contact sheets are review derivatives. Every final image was inspected: 188 match already inspected PNGs byte-for-byte, and the four changed images were reviewed again. Uncertain impressions from large sheets were checked against individual original PNGs and a full 390x844 pixel comparison (0 differing pixels); header/caption clipping was not confirmed. All 756 recorded header checks pass. `image-review.json` maps every image to its SHA-256 and review method.

Final logs contain 0 console errors, 0 warnings, 0 page errors, 0 failed requests and 0 font errors. Local Be Vietnam Pro, Baloo 2 and Saira Condensed load, as do referenced sprite symbols. Complete logs: `console.json`, `request-log.json`, `request-errors.json`, `font-errors.json`. Full measurements, per-image control rectangles/enabled states, clipping ancestors, native hit tests, keyboard paths and assertions are in `matrix.json`; commands and replies are retained in `command-trace.json`.

During probe development, transparent rounded corners were initially sampled as targets, and shell entrance animation was initially sampled before settling. The final sampler uses five cardinal interior points while retaining strict clipping bounds, and waits for real finite animations without disabling or restyling them. Prior runs are preserved in `attempt-1.tar.gz` through `attempt-3.tar.gz` and indexed by `capture-attempts.json`. Each used one Chromium process sequentially under the same lease policy. No production code or historical source was substituted to turn a failure green.

## Every matrix row

All table cells are automated results, including real text-range readability; no row is missing. The 10 cases at each of six viewport/language combinations provide 60 concrete rows and all 30 required free/paid/unavailable/solo/legacy cells. Both solo modes are separate cases.

| Case | 640x360 VI | 640x360 EN | 390x844 VI | 390x844 EN | 1280x800 VI | 1280x800 EN |
| --- | --- | --- | --- | --- | --- | --- |
| free | PASS | PASS | PASS | FAIL: consent text | PASS | FAIL: consent text |
| paid | PASS | PASS | PASS | PASS | PASS | PASS |
| paid-zero | PASS | PASS | PASS | PASS | PASS | PASS |
| unavailable-flag | PASS | PASS | PASS | PASS | PASS | PASS |
| unavailable-fee | PASS | PASS | PASS | PASS | PASS | PASS |
| unavailable-missing | PASS | PASS | PASS | PASS | PASS | PASS |
| soloV2 | PASS | PASS | PASS | PASS | PASS | PASS |
| soloLegacy | PASS | PASS | PASS | PASS | PASS | PASS |
| legacy | PASS | PASS | PASS | PASS | PASS | PASS |
| legacy-unavailable | PASS | PASS | PASS | PASS | PASS | PASS |

Case inputs: free = boolean true with advertised 30,000 fee; paid = boolean false with 46,250 fee; paid-zero = false with fee 0; unavailable-flag = present string availability; unavailable-fee = false with string fee; unavailable-missing = false with missing fee; soloV2/soloLegacy = production local adapters in their respective modes; legacy = absent availability with 54,321 fee; legacy-unavailable = absent availability with invalid negative fee.

Free copy says one free change and consent contains no amount. Paid and legacy amounts match the exact snapshot fee, locale grouping and NBSP. Unavailable consent/apply remain disabled with useful tree/preview. Both solo modes display local copy and cannot send respec_apply or write/publish changed progress while previewing. Enabled states match these modes.

All forty v2 node IDs are selected in VI and EN at all three sizes (240 selections), in addition to each case’s selected-detail check. Each v2 panel has the real name/tier, exactly one effect paragraph equal to v2EffectText, a gate paragraph and learn/preview button, without legacy description/effect paragraphs. Every non-whitespace character is measured and revealed through actual scroll owners; all effect/name/tier/gate readability checks pass, including the longest effect and system/apex rows. Legacy description and describeEffect callback/fallback remain intact. This does not certify downstream talent-effect consumers.

Keyboard Tab/Enter/Space performs preview, allocates trade.t1 + trade.t2, consents and applies. Available online rows produce one command with apiVersion, reqId, expectedRevision 7, kind respec_apply, those nodes and primaryRole null, exactly matching commandBody. Repeated keyboard activation while pending produces no duplicate. Preview and missing consent send no command.

| Additional rendered transition | VI | EN |
| --- | --- | --- |
| Revision/kind/fee changes clear consent; conflict reads fresh state; uncertain retry keeps identical body/object, UUID, revision and allocation | PASS | PASS |
| Phone close/dispose/reopen discards the old pending success | PASS | PASS |
| Real registry account-owner change remounts and discards old success | PASS | PASS |

The final run evaluates 3786 assertions; 2 fail, both on consent text. Each measurement uses getBoundingClientRect, visualViewport, clipping ancestors and elementFromPoint, with actual keyboard focus. The label and checkbox are measured separately; a passing label box cannot conceal overflowing text from the character-range check.

| Viewport | Native phone x,y / width,height | Apply width,height after intended scrolling | Consent checkbox |
| --- | --- | --- | --- |
| 640x360 | 179.203125,0 / 460.796875,360 | 382.796875,44 | 24,24 |
| 390x844 | 0,0 / 390,844 | 356,44 | 24,24 |
| 1280x800 | 870,16 / 390,768 | 356,44 | 24,24 |

All dimensions are real CSS pixels at 100%, day theme and the existing solid-glass setting. Per-image enabled states and full clipping/hit measurements remain in JSON. The 72 additional distinct PNGs from earlier development runs were also inspected through 12 CPU-only lossless review sheets; previous-image-review.json and capture-attempts.json account for every retained prior screenshot, including duplicates by hash.

## Candidate defect and exact owner follow-up

Reproduce on the merged candidate, EN, 390x844 or 1280x800: open Talents with the validated free snapshot (revision 7, boolean freeRespecAvailable=true), open Change talents, preview, add trade.t1 and trade.t2, then reach consent/Apply with the real shell scroll and keyboard. Run D2 below to reproduce without an account.

At 390x844 the consent label is 356x44 px with scrollHeight 72 px, display:flex, flex-shrink:1, min-height:44px and line-height:20px. The measured final-line glyphs at y=421..439 hit BUTTON, not the label. At desktop the same shell content width has the same 44/72 px mismatch; glyphs at y=435..453 hit BUTTON. Ten non-whitespace characters (the end of “allocation.”) remain covered despite intended scrolling. The consent checkbox itself is 24x24, its label box and the 356x44 Apply control remain hit-testable, and Apply is correctly enabled after consent; that does not make the obscured consent text acceptable.

Primary images: `images/390x844-en-free-consent.png`, `images/390x844-en-free-apply.png`, `images/1280x800-en-free-consent.png`, `images/1280x800-en-free-apply.png`. Exact per-character failures and all scroll positions are in those rows’ readability/geometry arrays.

NXJb / shared UI-CSS owner follow-up: preserve the full intrinsic height of the wrapped consent content in the production talent flex layout (relevant sources: js/talent/ui/index.js respec label and css/ui3/apps3.css label rule, within css/talent.css’s height:100% flex root). This diagnosis is an inference from the measured 44/72 px mismatch and inspected rules; no CSS fix was attempted here. Rerun D2 and the 178-test producer contract after the owner fix. Closure requires every consent character readable without hitting Apply, all 60 rows green, and unchanged fee/consent/command behavior.

## Regression and base/env comparison

Producer behavioral red is referenced explicitly from `docs/NX44_REPORT.md`: the first real-mount assertion was “server free respec is presented as free”; producer base `4aa46c5a9cc91cb94ecb480fb61606c7a7484176` reports `base_red.tap` and a full-base run of 8 pass / 170 fail, followed by 178/178 green. Those producer evidence files are referenced, not claimed as independently rerun or supplied here. This job needs no additional historical product red or source overrides.

Mandatory current producer regression: **178 pass, 0 fail, 0 skip**, `d3-producer.tap`. New verifier regression: **5 pass, 0 fail, 0 skip**, `reachability.tap`, covering occlusion, nested clipping, disabled controls, visual-viewport offsets, invalid measurements, missing solo modes and duplicate rows.

Selected plan: full=false, 28/1273 files. No full suite was run. Staged and primer selectors are byte-identical (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`).

Literal staged result:

```text
TEST_SELECT pass=263 fail=18 files=28 ms=861770 skip=10
```

Literal final primer result:

```text
TEST_SELECT pass=263 fail=18 files=28 ms=397911 skip=10
```

All 18 selected failures reproduce by exact name on a pristine archive of the same BASE on this Mac: focused base run 49 pass / 16 fail; base Pages run 30 pass / 2 fail. There are 16 distinct names. `failure-comparison.json` maps each to base TAP. The archive had no candidate files, source patches or historical runtime overlays; detached metadata references original objects read only. Base scratch and its 2.2 GB source archive were removed after comparison; logs, pristine-before/after status and the archive SHA-256 remain in `base-source.json`.

I1e’s Linux /proc census throws on this Mac and leaves two detached Node timers. They were stopped by verified PID/parent/group identity after the test had already failed, on candidate and base, so the unchanged test supervisors could finish. The test failures remain recorded; no assertion was weakened or skipped. `selected-stall-processes.json`, `base-cleanup.json` and complete TAP/spec logs retain this lifecycle evidence. The Pages guard tests use the repository’s stub transport and dry-run path; no deployment or real authentication occurred.

| Exact failing name | Classification | Base evidence |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | base/env | `base-failures.tap` |
| G3a current port integration boundary: default graph, flag, inert imports and contracts | base/env | `base-failures.tap` |
| G3c current port integration boundary: default graph, flag, inert imports and contracts | base/env | `base-failures.tap` |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env | `base-failures.tap` |
| NX21 ordinary G3a/G3c consumers need no historical revision | base/env | `base-failures.tap` |
| guarded-enabled-only-import / G3a | base/env | `base-failures.tap` |
| guarded-enabled-only-import / G3c | base/env | `base-failures.tap` |
| innocuous-props-implementation / G3a | base/env | `base-failures.tap` |
| innocuous-props-implementation / G3c | base/env | `base-failures.tap` |
| CRLF-text / G3a | base/env | `base-failures.tap` |
| CRLF-text / G3c | base/env | `base-failures.tap` |
| NX21 mutations and positive controls execute through BOTH old consumers | base/env | `base-failures.tap` |
| NX21 source export has no Git, tags, ancestors or git executable | base/env | `base-failures.tap` |
| NX21 writes its complete executable proof matrix | base/env | `base-failures.tap` |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | `base-pages.tap` |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | `base-pages.tap` |

The base/env failures are not the reason rendered acceptance is blocked. The two measured candidate consent failures are the reason. Linux CI reruns remain outside this Mac verification claim.

## Exact commands and final scope

All long commands use the staged deadline wrapper. OUT is external evidence, INPUT is private verified staging, and BASE remains the dispatch SHA above.

```sh
INPUT=/Users/macstudio/hp-world-work/jobs-out/NXJd/private/NXJd-in
OUT=/Users/macstudio/hp-world-work/jobs-out/NXJd
BASE=1c4458ed797bb926db87f4fcb833798b4f94ec80
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 1800 node tools/qa/gpulock.mjs run -- node tools/qa/nxj_talent_viewports.mjs --out "$OUT"
node "$INPUT/deadline.mjs" 240 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx44_talent_ui_contract.test.mjs
node "$INPUT/deadline.mjs" 120 node --test --test-reporter=tap tests/v2/fixtures/nxjd/reachability.test.mjs
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

Base comparison commands (cwd = OUT/private/base-source, pristine BASE):

```sh
node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx21_port_isolation.test.mjs
node "$INPUT/deadline.mjs" 300 node --test --test-reporter=tap --test-concurrency=1 tests/pages/build_pages.test.mjs
```

Only tools/qa/nxj_talent_viewports.mjs, tests/v2/fixtures/nxjd/browser.mjs, tests/v2/fixtures/nxjd/reachability.test.mjs and this report are changed. The final check verifies Provides evaluateReachability, allowlist, JS syntax and zero new brand hits. Production, existing tests/reports, catalog/model/server/shared talent, CSS/origin/phone kit, assets, manifests, flags, dependencies, queues and KNOWLEDGE.md remain unchanged. No push, deployment, restart, history rewrite, credentials or child agents were used. The mandatory final self-review is OUT/self_review.md.

## Append-ready handbook notes (KNOWLEDGE.md remains read only)

- Rendered talent verification must mount the real phone registry/chrome and preserve index stylesheet order plus dynamic styles. Fake DOM producer tests establish behavior, not viewport fit.
- Hit-test cardinal interior points for rounded controls, retain clipping bounds and real keyboard focus, and wait for finite entrance animations rather than suppressing them.
- Measure every text range after intended scrolling. A consent label can have a valid 44 px rectangle while its 72 px wrapped content is covered by the following Apply button.
- The final NXJd matrix has 58/60 passing rows, all six transition scenarios pass, and 178 producer + five verifier regressions pass. The two English free-consent rows need an owner CSS/layout fix before visual GO. Existing Mac base/env failures are recorded separately.

STATUS: PARTIAL: EN free consent text is covered at 390x844 and 1280x800; owner layout fix and D2 rerun required
