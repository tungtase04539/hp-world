# V2FIX1FU — i18n, origin requests and phone evidence

Base: `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6`. Branch: `mac/V2FIX1FU`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/V2FIX1FU/`.

GO for this follow-up. All owned new/changed tests and the requested phone evidence pass. Remaining selected failures match the pinned base; the stale NX43 assertion in the initial selector run is corrected and green on rerun.

The paired unavailable copy is already fixed in the pinned base by `0636021dc`; it matches the supplied V2FIX1 unapplied patch. The inventory test `tests/i18n/nx131_js_scan.test.mjs` passes all 13 cases. No scanner, baseline or inventory allowance was changed. The task's broad `grep -c "export function v2Binding"` returns 2 because it also matches `v2BindingEnabled`; there is exactly one `export function v2Binding(` definition.

## Changes

`onlineOrigin` now settles unavailable without an HTTP probe when the existing Quest3 capability accessor returns false. This corresponds to the server's explicit 404 `unsupported` condition at `server/src/game/origin.js:283`. Device binding also retains its existing no-probe behavior. True capability and older hosts without the accessor retain the ordinary origin client.

First-hour entry and the origin phone app skip reads after origin has settled `available:false`. The phone renders the shared EmptyState instead of the misleading “already chosen” card. Unknown state still reads; first-hour transient errors still retry. The origin API's reply ordering and explicit choice behavior are unchanged.

The new Node regression self-loads `tests/net/register.mjs` first and dynamically imports repository modules afterward. It covers capability gating, first and repeated unavailable reads, both bindings and languages, the shared EmptyState, transient retry, and scanner recognition. On the exact pinned base it has 2 pass / 8 fail; the final candidate has 10 pass / 0 fail in plain and preload modes.

The existing NX43 unavailable assertion expected the old origin-specific sentence. Its saved-choice/Continue branch and all no-choice assertions are retained; the unavailable branch now requires the shared copy and EmptyState and rejects LockedNote. All 34 cases pass in plain and preload modes. The raw selector records the earlier stale assertion failure; `nx43-candidate.tap`, `nx43-base.tap`, and both `nx43-final-*.tap` preserve the diagnosis and final resolution.

## Historical matrix attribution

The task's `jobs-out/V2FIX1/mac/evidence/` files are present locally under `/Users/macstudio/hp-world-work/jobs-out/V2FIX1/`. Both the original `matrix` and later `matrix-conclusive` captures were compared. Original server mode has no separate `-v2off` directory, so it uses the shared `online_v2on_device-v2off` control. The conclusive server mode has its own control. `prior-matrix-errors.json` and `error-attribution.json` preserve path/count deltas.

| Capture | Mode | HTTP candidate / control | Console candidate / control | Non-asset HTTP errors |
|---|---|---:|---:|---|
| matrix | online_v2on_device | 26 / 26 | 21 / 21 | none |
| matrix | online_v2on_server | 28 / 26 | 23 / 21 | `/v1/origin` twice, 404 |
| matrix-conclusive | online_v2on_device | 30 / 26 | 25 / 21 | none |
| matrix-conclusive | online_v2on_server | 32 / 26 | 27 / 21 | none |

The two `/v1/origin` failures are v2 requests. The original server fixture did not enable Quest3; later V2FIX1 evidence explicitly enabled it. This follow-up gates that unsupported route using the already available capability and prevents repeated reads of an unavailable origin. A disabled capability now produces zero HTTP calls in the new regression.

Residual historical extra 404 paths are missing local assets, already named in the repository's NPC/audio catalogs:

```text
/assets_lite/npc4_P3_l1_f0.glb
/assets_lite/audio/ambience/ambience-street.ogg
/assets_lite/audio/ambience/ambience-station.ogg
/assets_lite/audio/ambience/ambience-bicycle-bell.ogg
/assets_lite/audio/sfx/sfx-foot-tile-01.ogg
/assets_lite/audio/sfx/sfx-foot-tile-03.ogg
/assets_lite/audio/voice/hp_voice_069.ogg
/assets_lite/audio/voice/hp_voice_070.ogg
```

Catalog sources: `content/npc4/expand.json`, `content/audio/manifest.json`, `content/audio/ambience_layers.json`, `content/audio/street_calls.json`, `js/audio_catalog.js`, and `js/audio_files.js`. Common missing assets such as `assets/lechan.glb`, N1/NPC models and `horizon/land.png` remain. No asset was downloaded or replaced. Old generic 404 console strings omit request locations, so individual console-to-request matches cannot be reconstructed. Their only non-generic console error, after normalizing loopback ports, is the same Le Chan asset-load failure in both controls and candidates.

## Phone captures

`browser-evidence.mjs` opens native arm64 headless Chrome at **390×844 CSS pixels, DPR 3, touch enabled**, with CPU SwiftShader explicitly recorded. No GPU or performance claim is made. It verifies the app ID, visible phone, Full detent, completed loading, foreground hit target, and absence of ErrorChip and emoji before each screenshot. Original failed attempts are retained separately; the final run passes.

| App | Real game, current device binding | Settled unavailable, Vietnamese | Settled unavailable, English |
|---|---|---|---|
| shop4 | `app-shop4.png` | `unavailable-shop4-vi.png` | `unavailable-shop4-en.png` |
| fleet | `app-fleet.png` | `unavailable-fleet-vi.png` | `unavailable-fleet-en.png` |
| house | `app-house.png` | `unavailable-house-vi.png` | `unavailable-house-en.png` |
| jobs4 | `app-jobs4.png` | `unavailable-jobs4-vi.png` | `unavailable-jobs4-en.png` |
| origin | `app-origin.png` | `unavailable-origin-vi.png` | `unavailable-origin-en.png` |

The five app captures use the actual game after Online guest entry, an isolated V2/Quest3-enabled backend, shared device adapters and the phone registry. Final readiness is `{current:true,binding:'device',online:true}`; the complete capture makes **zero v2 API requests**, has zero page errors and zero v2 HTTP errors. Its residual 14 missing-asset HTTP responses and nine asset console messages are retained in `browser-evidence.json`. Earlier successful Solo views remain as `solo-app-*.png` and `browser-evidence-solo.json`.

Current Online residuals, all HTTP 404 (`current-residuals.json`):

| Path | Count |
|---|---:|
| `/assets/lechan.glb` | 3 |
| `/assets_lite/N1_Nam.glb` | 2 |
| `/assets_lite/audio/ambience/ambience-street.ogg` | 2 |
| `/assets_lite/horizon/land.png` | 3 |
| `/assets_lite/lechan.glb` | 1 |
| `/assets_lite/npc4_P1_l0_f0.glb` | 1 |
| `/assets_lite/npc4_P2_l0_f0.glb` | 1 |
| `/assets_lite/npc4_P2_l1_f0.glb` | 1 |

The ten unavailable captures use a separate fixture with the production phone shell and production app modules, online/device binding, and intentionally missing adapters; origin has a settled unavailable state. Their text contrast is **at least 6.55:1**, above 4.5:1, and they have no retry, skeleton, ErrorChip or emoji. Both fixture runs have zero console, page and HTTP errors. All 15 requested PNGs have different hashes and exact 1170×2532 pixel dimensions, recorded in `evidence-manifest.json`.

The real-game capture script closes the portrait orientation prompt through “Vẫn chơi màn hình dọc” and closes the legacy menu through its existing controls. The temporary test account declines detailed feedback collection, then uses Close; Decline alone intentionally leaves that settings dialog open. `elementFromPoint` prevents any overlay from being accepted as app evidence. Rejected attempts remain as `browser-evidence-attempt*.{json,log}` and `browser-evidence-online-attempt*.{json,log}`. The final Online result is also retained separately as `browser-evidence-online-final.json`.

The output-only server fixture uses the existing V2FIX1 helper with imports and ownership guards redirected into this job. Its unused generated-account step was removed, so ready IPC contains public loopback endpoints and feature metadata only. Browser registration uses the normal controls; the runner neither inspects recovery codes nor reads session storage. Server source files are unchanged. Reproduce the complete capture with `node /Users/macstudio/hp-world-work/jobs-out/V2FIX1FU/browser-evidence.mjs --online` after `prepare-online-fixture.mjs`.

## Verification

| Gate | Result |
|---|---|
| Required V2FIX1 binding regression | 14/14 pass |
| Paired-text i18n inventory | 13/13 pass |
| Final required group plus origin flow and reply ordering | 83/83 pass |
| New follow-up, plain / preload | 10/10 pass each |
| New follow-up on pinned base | 2 pass / 8 fail, expected red |
| Existing NX43 state transitions, plain / preload | 34/34 pass each |
| Five real-game phone views and ten unavailable views | pass |
| Regression selector | completed; base/env failures and the resolved NX43 records are detailed below |

Selector command, with a 90-minute outer timeout:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6 --run
```

It selected 561/1715 files, `full=no`, and executed existing browser-driven tests headless as selected. The full suite was not requested or run. `TEST_SELECT_DARWIN_SKIP` entries are base/env; the selector skipped the known Linux `/proc` watchdog test. Selected failures were compared against the exact pinned base in an isolated owned checkout.

The final six-file change selects 564/1715 files, still `full=no`. The three additional files selected by the knowledge/report edits (`e9_xq_labels`, `gfx_gbrhffu_handoff`, `solo_public`) pass 24/24 in `selector-docs-delta.tap`. The NX43 file selected in the original run was rerun after its contract update and passes 34/34 in each loader mode. `final-selector-plan.json` and `final-audit.json` check the coverage union.

Final raw selector footer:

```text
TEST_SELECT pass=6639 fail=85 files=560 ms=4325440 skip=16
```

The raw run retains 81 unique failing names reproduced on base and 2 NX43 records resolved by the final contract update. No unexplained failing name remains. The required group passes 83/83, the new regression 10/10 in both modes, NX43 34/34 in both modes, and the documentation-selection delta 24/24.

Base/env evidence groups (the comparison matches failure names; these overlapping logs must not be summed):

| Existing failures | Pinned-base evidence |
|---|---|
| Root boot/hash/inventory pins, NX79/NX86 lifetime fixtures, ring snapshots | `base-root-failures.tap`, `base-e10.tap` |
| Existing opaque landmark edges in G3/G4/I1/NX21 off-graph gates | `base-v2-static-preload.tap`, `base-i1e-proof.tap`, `base-v2-late.tap` |
| Existing headless NXJ origin probe | `base-v2-failures.tap` |
| I1e `/proc`, NX07/NX75/NX76 Linux supervisor requirements | `base-v2-failures.tap`, `base-nx07.tap`, `base-v2-late.tap` |
| Pages source-text/public-build refusals and NX83 Linux fixture behavior | `base-pages.tap`, `base-glb-oversize.tap`, `base-nx83.tap` |
| M2L2/NQ13 inert-import/opaque-graph assertions | `base-other.tap` |
| I1a `/work` path, I1e `/proc` path, NX140 swallowed-handler assertion | `base-server-i1.tap`, `base-nx140.tap` |

`baseline-comparison.json` lists every observed failing name, its matching baseline log, and the two NX43 records resolved by the final assertion update. These pre-existing failures are classified base/env under the Mac task rules and do not constitute a new regression in this deliverable.

Incidental: none. Server sources, feature defaults, content, text scanners and their baselines are unchanged. `KNOWLEDGE.md` records the origin capability and capture findings as required by `CLAUDE.md`. All new browser fixtures and evidence scripts live outside the repository in this job's output directory.

No push, deployment, release, install, network download, fetch, sudo, credential inspection or child agents were used. All new listeners use ephemeral loopback ports; browser contexts and servers close through their owned APIs.

The existing I1e smoke fixture failed on both candidate and base because its process census reads Linux `/proc`. It left two timer processes running per invocation. Before stopping them, this job verified the exact PID's current ancestry to the recorded launch shell, its start time, and cwd inside this worktree or the owned output directory. `owned-fixture-retirement.jsonl` records all four checks and SIGTERM deliveries. The selector then continued. No process belonging to another job was signalled.

STATUS: GO
