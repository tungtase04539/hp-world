# FLOWERGAME - coordinated flower release

Date: 2026-11-19. Branch: `mac/FLOWERGAME`.
Pinned base: `0e29e30c22e5b8a7ae46668c8583d76c5edd4c20` (live hotfix line).
Runtime commit: `d2d3c3648e45f6d60e4e83cd4b259d6615e147ab`.

## Cause and correction

The giver held the offering target until 2.3 seconds, then returned to cached idle palm positions in 0.3 seconds. N1's existing `poseHold()` still forced the wrist into a fixed world-space +90-degree X orientation while the upper arm and forearm moved back. The resulting local wrist twist reached 156.43 degrees on the male skeleton and 165.84 degrees on the female skeleton. The standard N1 receiver reached 179.48 degrees. The base also crossed the hip plane and changed quaternion hemispheres. This was an inconsistent arm/wrist constraint, not just a quaternion interpolation sign problem.

`gesture_flowers.js` now holds the open supporting hands from 0.80 to 0.95 seconds, withdraws both arms together with smoothstep easing until 1.50 seconds, and keeps the relaxed fingers down with the palms toward the thighs. The withdrawal stays in front of the abdomen and hips. A 12-degree torso bow follows: 0.4 seconds down, 0.3 seconds held, 0.4 seconds up; the head follows the torso.

`gesture_rig.js` adds a flower-specific driver around the existing two-bone solver. It interpolates explicit mirrored support and neutral palm frames by shortest-arc slerp, chooses a stable outward elbow plane, distributes axial rotation through the forearm with an 80-degree bound, and preserves consecutive quaternion hemispheres. Starting from a stable chain pose prevents repeated renders from accumulating roll. Clap/wave behavior and the pinned N1 solver are preserved.

`gesture_runtime.js` retains a separate 0.7-second arm-release tail after cancellation. The bouquet disappears and the UI reservation is released immediately, while the arms withdraw without committing or spending a flower. New gestures and disposal clean up the tail. The standard receiver uses the corrected wrist fit; the custom ao dai receiver implementation and its timing contract are unchanged.

## Motion measurements

The Node regression checks every 60 Hz frame on the shipped full/lite male/female skeletons, plus actual playing male/female Idle clips, two early cancellation times, and standard receivers. Bone transforms come from the current `ASSETS_SHA`, `76247b71f3fe1efbebd1c60a36cace698ab9333a`; no renderer or texture decoder is needed.

| Measurement | Final worst case |
| --- | ---: |
| Local wrist axial twist | 0.000572 degrees |
| Forearm pronation/supination | 74.3891 degrees |
| Minimum wrist distance in front of hip plane | 0.102853 m |
| Backward/up palm score `max(min(normal.y, -normal.z))` | 0.000000436 (floating point noise) |
| Minimum consecutive quaternion dot | 0.994620 |
| Largest rotation step at 60 Hz | 11.8915 degrees |
| Bow | 12 degrees |
| Transfer-to-rest duration | 0.70 s |

These are aggregate bounds including the standard receiver and cancellation tests. The rest-palm direction oracle additionally requires more than 0.99 alignment toward the corresponding thigh. The base's giver alignment is -1 (opposite direction). Full measurements: `E/motion-metrics.json`.

## Packaged GPU proof

Both packages were built locally with `HPW_NO_DEPLOY=1` and `HPW_WRANGLER=/usr/bin/false`:

```sh
timeout 900s env HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit 0e29e30c22e5b8a7ae46668c8583d76c5edd4c20 --dry-run --out E/dist-base
timeout 900s env HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

HEAD for the after package was runtime commit `d2d3c3648`. Both packages contain 4,641 files / 1,374.2 MiB. The wrapper exits 2 because the deliberately disabled Wrangler cannot authenticate; packaging succeeds and the dry-run does not publish. No real Wrangler login or deployment was attempted. `E/package-provenance.json` verifies that the packaged gesture files equal the release transformation of the final runtime sources. Later edits are tests, capture tooling, the incidental census registration and documentation.

All captures run through `node tools/qa/gpulock.mjs run -- ...` with native Chromium/ANGLE Metal, reported GPU `Apple M5 Ultra`. The HTTP server uses an ephemeral localhost port. Non-local browser requests are blocked. Each isolated browser gets one flower in local saved state; the exchange starts with the actual teacher Gift button. Cancellation uses the actual Escape key.

| Matrix, before and after | Receiver locations | Runs |
| --- | --- | ---: |
| PC tier 3, full, male/female, school/casual | Stall ao dai `nq_t03`; indoor standard `nq_t02` | 16 |
| Phone `qaTier=1`, lite, male/female, school | Both locations | 8 |
| Early Escape at 0.35 s, full male and lite female | Stall | 4 |

Result: **28/28 successful runs, zero page errors**, including browser close. The final capture clock advances Date, performance and rAF timestamps together at 1/60-second steps. An earlier partial capture was resumed after a browser/lease interruption; the final JSON contains only complete, synchronized runs. The initial strip and shared note were written at 12:54:54 UTC, within the first 20 minutes. Final synchronized captures supersede those previews.

Every main strip has 15 crops at 0.70-1.40 seconds, one per three 60 Hz frames. Fifteen samples cover 0.70 seconds, so the separate nine-frame strip includes complete rest at 1.50 seconds, the bow, the original late flip at 2.30-2.59 seconds, and return to idle at 2.70 seconds. Cancellation strips cover 0.25-0.95 seconds and include rest at 1.05 seconds. Original uncropped images and strips are retained, with identical aspect-preserving crops for before/after.

Visual inspection confirms the full and lite hands lower in front and remain relaxed through the old flip interval. The supplemental uncropped views show the bow. Across final sampled GPU frames, minimum wrist Z is +0.101674 m and minimum quaternion dot is +0.656392; these samples have gaps up to 0.3 seconds and are separate from the every-frame Node bounds.

Evidence index: `/Users/macstudio/hp-world-work/jobs-out/FLOWER_SHARED/index.html` (14 comparison pairs). Raw states: `flowergame-capture.json`, `flowergame-cancel.json`; aggregate checks: `flowergame-summary.json`. Early handoff note: `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/FLOWERGAME_NOTE.txt`.

All 24 successful gifts emit `flower_given` exactly once at 0.800 seconds and end with held=0. All four cancellations emit no gift event and retain held=1. Bouquet fade remains 2.30-2.60 seconds. The commit callback that updates flower/vase state and plays the bell is unchanged, including `js/nq/glue/install.js:138`; the custom receiver clock and once-only commit/fade contract also have Node assertions.

## Tests

Each named or directly referencing test runs one file at a time, both plain `node --test FILE` and `node --import ./tests/net/register.mjs --test FILE`.

- New `tests/nq/flowerfix1_release.test.mjs`: **11/11 pass in both modes**. With `FLOWERGAME_BASE=0e29e30c22e5b8a7ae46668c8583d76c5edd4c20`, the same final test runs **10 fail / 1 pass in both modes**. The one passing base test preserves the custom receiver/commit/fade contract. Only the three gesture modules are substituted for the base replay.
- Existing `gesture1_grip`, `gesture1_handover`, `gesture1_modules`, `gesture1_repin`, `gesture1_runtime`, `flower1_bouquets`, `flower1_runtime`, and `teacher1_aodai`: pass in both modes.
- Direct reference and additional selector dependency checks are recorded in `E/direct-tests.json` and `E/extra-tests.json`. Pre-existing failures are classified against the pinned base below.
- All seven changed/new JS/MJS files pass `node --input-type=module --check < FILE`. `git diff --check` and repository evidence hygiene pass. `js/main.js` remains exactly 1,798 lines.
- Existing browser regression `tests/v2/fixtures/nxjc/rendered.test.mjs` was run headlessly through gpulock. Its initial selector boot timeout clears on standalone reruns: 2/2 pass plain and preloaded; base also passes. Classified as a transient, not a flower regression.

Mandatory selector invocation (90-minute outer timeout):

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0e29e30c22e5b8a7ae46668c8583d76c5edd4c20 --run
```

Initial selection: `selected=489/2204 full=no`. The final dependency selection after the incidental row/tooling is 504/2204; the additional dependencies are exercised separately in both modes. No full suite is run.

```text
TEST_SELECT pass=4859 fail=37 files=488 ms=3784156 skip=24
```

Exit 1 after 63.1 minutes. The 22 failing files comprise 21 with reproduced base/env failures and the NXJc browser fixture whose standalone reruns pass in both modes. Of the 37 failed assertions, 35 reproduce on base and two are the cleared NXJc timeout. E10 initially also reported the new flower test's input registration; that finding is fixed, and its final reruns retain only the pre-existing DRUM2 finding. The raw selector is not globally green. No flower regression remains. Exact output and classifications: `E/test-select.log`, `E/test-select-result.json`.

## Base/env classification

Every completed selector failure below is reproduced against the pinned base, using the same installed dependencies. No unrelated assertion or production file is changed to make these checks pass. Base replays are plain and preloaded, except the Linux-only `tests/v2/i1e_activation.test.mjs` replay (plain, same `/proc` failure and fixture hang). Server I1e and SRVIMG replays select the failing subtest in both modes.

| Test/file family | Base result / classification |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | Existing `tests/nq/drum2_motion.test.mjs: pinned Git input` is undeclared. The new flower test's separate finding is removed by its one-line registration. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four failures: Linux `prctl` is unavailable on Darwin. |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | Both pin an older `js/bridges.js` hash. Identical actual/expected hashes on base. |
| `tests/v2/i1e_activation.test.mjs` | `/proc` is absent; its detached-fixture cleanup hangs identically on base. Only this job's fixtures are cleaned up. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 explicitly requires Linux `/proc`, `prctl` and Python; identical failures on Darwin. |
| `tests/pages/build_pages.test.mjs` | Existing portrait-size oracle expects 42,648 bytes; current `D_portrait_man_ga.webp` is 10,650 bytes on both commits. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/cifix116_cultural_sign_manifest.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs` | Existing reviewed-sign-include oracle gets 0 instead of 1 on base and branch. |
| `tests/i18n/nx131_js_scan.test.mjs` | Existing i18n baseline mismatch. Full scanner comparison is identical: 9,039 findings on each commit; `sameFindings=true`. |
| `tests/lm/m2l2_baodai.test.mjs` | The existing isolated overlay omits required content JSON files on both commits. |
| `tests/nq/nqoe_cert.test.mjs` | Existing female school asset hash mismatch, identical base/branch. |
| `tests/nqo/nqoc_build.test.mjs` | Existing extracted runtime helper lacks `remoteSoleMatrices`, identical base/branch. |
| `server/test/i1a_economy.test.js` | Existing durable-reopen test requires `/work/i1a-restart-*`; ENOENT on Darwin. |
| `server/test/i1e_internal.test.js` | Existing rejected-options test reads `/proc/self/task/<pid>/children`; ENOENT on Darwin. |
| `server/test/m4_settle.test.js` | Existing reward oracle expects 10,000, receives 12,000 on the pinned base in both modes. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Plain base reproduces both selector failures: async-rejection replay verification and `child-rss-ceiling` at `resource-baseline`. Preloaded base also fails async replay verification; its seeded run passes but synchronous-probe replay verification fails. |
| `server/test/srvimg_image.test.js` | Base fails in both modes: three existing HVT turnaround files are missing from image coverage (`content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js`, `js/lm/cau_hoang_van_thu_turnaround.js`). This check reads source files and does not invoke Docker. |

Additional direct-reference checks `cifix73`, `cifix84`, `cifix94`, `cifix122`, `nx20`, and `nx225` inherit the same existing DRUM2 census failure. NX20 also reproduces the same last-bit ARM floating-point difference in its G5b exact snapshot. `e9_xq_labels` requires the register preload: plain fails identically on base with missing `three`; preloaded passes on both. The other additional checks pass.

The selector's explicit `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as base/env per the host rule. The NXJc browser timeout is recorded separately as **rerun PASS** in both modes, not mislabeled as a persistent base failure. Logs/indexes: `E/base-env.json`, `E/base-direct.json`, `E/base-migrations.json`, `E/base-pages.json`, `E/base-other.json`, `E/base-server.json`, and `E/i18n-base-comparison.json`.

## Incidental

`tests/e10_hermetic_census.test.mjs:16`: one added `CENSUS_ALLOW` registry row for the new test's pinned GLB reads and optional base-source substitution. This is the owner-authorized census incidental edit (1 line, no assertion changes). Its remaining DRUM2 finding is already present on the pinned base.

## Test oracles updated

None. Existing behavioral assertions and protected-file pins are unchanged.

## Scope and handoff

Runtime changes are confined to the three permitted gesture files. `KNOWLEDGE.md` is append-only. The pinned N1 character, custom ao dai teacher, main loop, content, CSS, LM, drum, protocol and server files are unchanged. No new product text is introduced. No push, deployment, release, rebase, production access or child agents.

The selector's Linux-only I1e cleanup test leaves detached fixtures on this Mac. Only the four fixtures started by this job were terminated after verifying their ancestry, birth identity and worktree cwd; evidence is in `E/fixture-cleanup.json`. No shared process was signaled.

The temporary pinned-base checkout has been removed after all replays. Its dependency source remains intact; cleanup receipt: `E/base-cleanup.json`.

The `E/` paths refer to ignored evidence in the job worktree. Final logs and JSON indexes are also retained by basename under `/Users/macstudio/hp-world-work/jobs-out/FLOWERGAME/evidence/`. Screenshots remain in the separately requested `FLOWER_SHARED` directory; no evidence directory is committed.

Local commits on `mac/FLOWERGAME`:

- `d2d3c3648e45f6d60e4e83cd4b259d6615e147ab` - runtime correction, initial regression and capture tool.
- `674a4f28207094cfbbdb1b733bb5f42e53bbc4b6` - final Idle/cancellation regression, synchronized capture sheets and incidental census row.

This report is committed separately. `E/delivery-audit.json` records the final report commit and report equality. Report copies: `docs/FLOWERGAME_REPORT.md`, `E/FLOWERGAME_REPORT.md`, and `/Users/macstudio/hp-world-work/jobs-out/FLOWERGAME/FLOWERGAME_REPORT.md`.

STATUS: GO
