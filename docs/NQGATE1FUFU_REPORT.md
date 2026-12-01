# NQGATE1FUFU — gate sign and review follow-up

Pinned base: `a07a38606cf8965c86898fe4f8d15e739c48517a`. Branch: `mac/NQGATE1FUFU`. Implementation commits: `983333bd3`, `92fb5ea0c`, `24e331244`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQGATE1FUFU`.

## Changes

- The main name uses the already-bundled Be Vietnam Pro 700, whose Vietnamese subset is loaded before worker atlas painting. The name baseline moves from 0.54H to 0.58H to clear the upper line. Ink-bound placement of the final N and the 0px tracking reset remain, with a 1.5 px raster floor to separate E/N at 512 while retaining the existing final-gap limit. The content table, precomposed U+1EC0, three approved lines, maroon/teal colours and address are preserved; there is no phone number.
- `sign_pixels.mjs` separates letter bodies and accent components. Each mark above the final E/N pair must overlap the E body's x-range, and the final gap retains the existing `ceil(W*0.002)` limit. It loads all three Be Vietnam Pro 700 subsets before drawing, logs their loaded state, and compares the full raster hashes for inherited 0px/2px tracking. Missing Playwright or a missing Chrome executable prints a visible SKIP and exits 0 inside this script. Page/render/assertion errors still fail. `tests/nq/nqgate1.test.mjs` is unchanged.
- `owner.mjs` accepts `--allow-software` or `NQGATE_ALLOW_SOFTWARE=1` for laptop review. It records the option and whether the observed renderer meets its native Metal criteria. Default Mac launch arguments and renderer assertions remain active. The Metal launch switch is limited to macOS so Windows can use its own backend. Software/laptop review is not GPU performance evidence.
- T0/1 bronze body/highlight/recess now use `#b09a72` / `#d2bd92` / `#7d6a4f`. Thick strokes, grey rims, `#101419` backing and the black emission mask remain. T2/3 colours are unchanged.
- Both small gates' lower wall-side ends are inset 1 mm; aperture ends remain flush. Their fronts now meet the wall plane at T2/3, with only a 1 mm paint-card offset at T0/1 to avoid z-fighting. Their vertical stucco UV repeat remains 4 metres. This preserves mesh-finisher junctions and all measured triangle counts.
- Optional item 6 was left unchanged: T1 retains the opaque backing and existing grey bar rims.

## Required gates and new regression

The exact requested command passed **9/9, 0 skipped**:

`node --import ./tests/net/register.mjs --test tests/nq/nqgate1.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/nx142_lm_budget.test.mjs`

Log: `E/logs/required_exact.log`.

`tests/nq/nqgate1fufu.test.mjs` passes **6/6 parent tests**, with the four tier children each passing their five checks, in both plain Node and register-preloaded modes. It self-loads register as its first statement. Coverage includes displaced Windows-style accents with a small final gap, excessive final gap, missing Playwright/Chrome, the font used by the actual painter, low-tier ornament luma below day stucco, actual inset/flush vertices, absence of protruding lower ledges, stucco UV scale and unchanged per-tier triangle/call counts. Logs: `followup_plain.log`, `followup_preload.log`.

The same final test bytes against the pinned source snapshot fail **4/6 parents** in both modes. Failures are the old system-serif font, old ornament luma at T0/1, and the uninset small-pier returns. No module/import failure is used as the witness. Logs: `followup_base_plain.log`, `followup_base_preload.log`; immutable-source checks and native source SHA-256 receipts: `E/source_witness.json` and `E/source_hashes.json`.

Text-rule checks return `errors: []` for all three production files. Brand scan: **0 hits, 77 allowed, 0 stale**. Six changed JS/MJS files pass ESM syntax checks; `git diff --check` passes. The actual owner renderer-check block also passes six policy cases in an isolated VM (`E/owner_policy.json`); these synthetic renderer strings are policy checks only.

## Native pixels and images

[Final sign atlas, 1024×256](/Users/macstudio/hp-world-work/jobs-out/NQGATE1FUFU/sign_1024.png). Native Canvas2D results for both inherited tracking values:

| Atlas width | E body x-range | Accent x-ranges | N x-range | Final gap |
| --- | --- | --- | --- | --- |
| 512 | 359–386 | 375–386, 363–382 | 389–422 | 2 px |
| 1024 | 718–774 | 751–774, 726–766 | 777–844 | 2 px |

Full-raster SHA-256 is identical for 0px and 2px inherited tracking at each size. `E/logs/sign_final.log` proves all three 700 subsets are loaded, including the Vietnamese U+1EA0–1EF9 range. The initial standalone font request loaded only Latin; the complete subset audit exposed an E/N raster join at 512, corrected by the 1.5 px minimum measured gap. The final atlas and required gates were regenerated after that correction. The Mac baseline also has attached marks; `E/sign_base_mac_1024.png` records it. The known Windows fallback defect cannot be reproduced on this Mac. The bundled face removes dependence on that fallback; the laptop reviewer still needs to inspect actual Windows Chrome.

`E/native.json`: **22 frames**, before/after × T1/T3, Apple M5 Ultra / ANGLE Metal, six campus meshes per run; all page, shader and HTTP error lists are empty. `native.ok=true`. Source hashes match the pinned base and committed candidate. Inspected the final atlas, PC sign view, small-gate daytime view and both T1 night phone views. Owner sheets are under `E/owner/`; uploaded owner photographs are reference panels only.

Capture completed before its first reference-sheet pass reported a missing `MAC_ATTACH_DIR`. Re-running the sheet-only step with the explicitly supplied attachment directory succeeded. The manifest preserves all four captured runs. Test servers used ephemeral ports and all owned browsers/servers closed.

## Night contrast

`E/night_contrast.json` and `E/night_contrast.mjs` measure projected procedural atlas samples in the unchanged 390×844 T1 night views, taking median Rec.709-weighted sRGB code values. Pixels with mixed projected classes are excluded. The earlier evidence-only script is absent from the checkout and attachments; this script implements the method described in `docs/NQGATE1FU_REPORT.md` and applies identical sampling to both revisions.

| Leaf | Base cream ratio | New bronze ratio |
| --- | ---: | ---: |
| Big north | 3.51:1 | 2.16:1 |
| Big south | 2.58:1 | 1.64:1 |
| Small north | 2.56:1 | 1.60:1 |

The new bronze is visibly darker and avoids the ivory appearance. Its measured ratio is below the earlier approximate 3:1 figure; these are the actual measurements for the requested palette. The dedicated test keeps ornament luma below day stucco. No emission or lighting change was used. This is a viewport/JPEG measurement, not WCAG, physical-phone or FPS evidence.

## Budgets

| Campus tier | Triangles | Calls |
| --- | ---: | ---: |
| T0 | 8,797 | 6 |
| T1 | 8,851 | 6 |
| T2 | 20,133 | 6 |
| T3 | 23,621 | 6 |

Required LM ledger: T3 **324,276 / 340,000**, including 323,220 module triangles + 1,056 flame triangles; T1 **141,662 / 142,000**, including 141,100 + 562. HVT remains separate at 58,326. Caps and their test assertions are unchanged. Leaf geometry, openings, collisions, routes, atlas allocation and leaf UVs are unchanged; only the explicitly requested small-pier lower return endpoints/fronts move.

## Regression selector

`HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQGATE1FUFU timeout 14400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a07a38606cf8965c86898fe4f8d15e739c48517a --run`

`TEST_SELECT_INFO base=a07a38606cf8965c86898fe4f8d15e739c48517a changed=8 selected=679/2034 full=no graph_ms=687 parsed=5742 reparsed=1`

`TEST_SELECT pass=7649 fail=27 files=678 ms=4226219 skip=24`

The selector completed with exit 1: **7,649 pass, 27 fail, 24 declared skips across 678 executed files**. All 27 failures across its 11 failed files reproduce on the pinned base, as documented below; no deliverable regression remains. `E/selector_outcome.json` records the exact failed-file list. One additional selected file was quarantined on Darwin before execution. The selector waited 258,789 ms for its Mac-wide slot. Full suite was not requested or run. Selected existing browser tests run headless as selected. The final font-subset correction landed during the server group; the exact required command, both new-test modes, native pixels/captures and both graphics-failure comparisons were rerun on final source. Dependency paths are unchanged. Darwin skip `tests/fix2fu_watchdog.test.mjs` is base/env per the supplied selector policy.

The following observed failures reproduce on the pinned source and are excluded from the deliverable verdict:

| Selected file | Failure | Pinned-base witness |
| --- | --- | --- |
| `tests/gfx_xb5bsl_slices.test.mjs` | Existing gradual-callback state digest mismatch; actual `c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf`, expected `8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d` | `selector_candidate_gfx.log`, `selector_base_gfx.log`: same digest/bytes |
| `tests/gfx_xb9_mapping.test.mjs` | Existing missing `gear_kiosk:gear_kiosk:gear_gate_body` mapping | Same paired gfx logs: identical assertion |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four Linux-supervisor cases fail because Darwin libc has no `prctl` | `selector_base_nx86.log`: the same four cases; selector's two pool cases pass |
| `tests/v2/i1e_activation.test.mjs` | Smoke cleanup reads Linux `/proc` on macOS, raises ENOENT and leaks its fixture | `selector_base_i1e.log`: identical test and ENOENT; `selector_base_i1e_sources.json` verifies exact pinned source |
| `tests/v2/nx07_migration_scope.test.mjs` | Two migration-target cases require Linux `/proc` and `PR_SET_CHILD_SUBREAPER`; explicitly reject Darwin | `selector_candidate_nx07.log`, `selector_base_nx07.log`: identical error |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Four lifetime cases depend on the same Linux supervisor; one waits 35 s for a startup event that cannot occur | NX75 sections of `selector_base_nx75_nx76.log`: the same four assertions, with its other two cases passing |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Eight cases share a browser-owner startup hook requiring unavailable `/opt/box/game-shot.mjs` | `selector_base_nx76.log`: the same eight startup failures; attempted headless, no browser launched |
| `tests/pages/build_pages.test.mjs:263` | Existing portrait ledger says 42,648 bytes; Git blob `assets/art/cde/D_portrait_man_ga.webp` is 10,650 bytes | `selector_base_public_plan.log`: exact same assertion under isolated Git HEAD pinned to base; blob/ledger receipt `selector_base_public_asset.json` |
| `server/test/i1a_economy.test.js:51` | Durable-reopen fixture hardcodes missing Linux `/work/i1a-restart-` | `selector_candidate_server_i1.log`, `selector_base_server_i1.log`: same mkdtemp ENOENT |
| `server/test/i1e_internal.test.js:31` | Startup-cleanup census reads Linux `/proc/self/task/<pid>/children` | Same paired server logs: same ENOENT, with only the owning PID differing |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Three Mac resource-sensitive cases: injected throw/rejection minimizer verification fails at lines 18/33; clean run exceeds the existing 1 GiB OS peak-RSS ceiling | `selector_base_nx140.log`: both verification failures; `selector_base_nx140_rss.log`: identical `child-rss-ceiling` at line 44; paired candidate replay and sanitized `selector_nx140_results.json` |

The public-plan base replay uses its unchanged test and builder, with a temporary bare Git view of the pinned commit and read-only access to existing local objects; it creates no release output. Its first replay lacked source metadata and is excluded; after restoring the pinned metadata, it reaches the same portrait-byte assertion.

The first NX76 snapshot replay lacked its pinned icon JSON; that bootstrap result is excluded. After restoring the exact pinned file, the complete replay produced the eight matching owner-helper failures above.

The NX140 base replay uses 305 exact pinned source-closure files, all byte-identical to the candidate, plus the checkout’s existing server dependencies. The first snapshot attempt lacked the `jose` dependency link and is excluded (`selector_base_nx140_initial.log`). After restoring that dependency view, both injected-fault verification assertions reproduce. The clean-run RSS case passes once on base and fails on the focused repeat with the exact selector error; the asynchronous candidate replay also passes once. No cap or test assertion was changed. Source receipt: `selector_base_nx140_sources.json`; sanitized failure, RSS and cleanup receipts: `selector_nx140_results.json`.

I1e cleanup required terminating only the two verified owned fixture PIDs from the selector, then the equivalent two owned PIDs from its base replay. Each PID's creation time, cwd and complete ancestry back to this job's launch were checked immediately before its individual SIGTERM. No process-group signal was used. Receipts: `selector_fixture_cleanup.json`, `selector_base_i1e_cleanup.json`. The selector resumed after cleanup.

## Test oracles updated

None. Required budget pins and `tests/nq/nqgate1.test.mjs` are unchanged.

## Incidental

None.

## Host hygiene

No push, deployment, release, server restart, network fetch, install, sudo, credential/auth-home access or child agents. Only the four verified owned I1e fixture processes described above received manual SIGTERM. Long commands have timeouts, including four hours for the selector. GPU work ran through gpulock; local test servers used port 0. After the selector and base comparisons exited, the job’s temporary root `/Users/macstudio/hp-world-work/tmp/NQGATE1FUFU`, its own worktree `E/base` symlink/empty `E` directory, and the owned evidence-only I1e source snapshot were removed. Saved images, logs and source/failure receipts remain in E. Cleanup sent no further signals; receipt: `E/cleanup.json`.

STATUS: GO
