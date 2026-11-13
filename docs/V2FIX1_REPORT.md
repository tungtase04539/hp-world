# V2FIX1 — v2 network binding and lifecycle

NO-GO. All six browser cases pass the core lifecycle checks, but strict browser parity fails on extra missing-asset HTTP/console errors. The selector also finds two new i18n findings in the unavailable-message literals. Those findings do not occur on the pinned base. No GO is claimed.

BASE: bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99. Branch: mac/V2FIX1.
Code commit: eff8e5fa1ab8deb40803b0227a2b8aadd892fa47. The implementation series is f31580610, b400a1756, ad9e8662f, 0b9950af6, eff8e5fa1. The last code/test commit was 2026-11-13 14:35:16 UTC, T+96m52s from the 12:58:24 UTC start. This report is committed separately.
Evidence directory: /Users/macstudio/hp-world-work/jobs-out/V2FIX1.

The user rule “Code commit <= T+100” froze code before the selector exposed the i18n failure. The committed runtime has both languages, but the scanner does not recognize the new inline conditional copy as paired text. Evidence i18n-compare.json identifies lifecycle.js:82 and :83: “Tính năng chưa mở” and “Tính năng này chưa mở trong phiên chơi này.” The pinned-base i18n test passes 13/13; the candidate fails that inventory test. An unapplied, reviewable correction is in i18n-followup-unapplied.patch. Its scanner proof removes both new findings without changing the other finding count (i18n-followup-proof.json). It is not part of the committed deliverable.

The client now resolves one frozen transport binding, without an HTTP capability probe. Resolved net.cfg.v2:true declares server support. The QA override also requires qa=1, v2server=1 and the existing qaAllowed gate. V2_DEFAULT remains false in the commit; the supplied flip patch was applied only in the removed scratch tree.

| V2 enabled | Network/account | Server declaration | Binding / helpers |
|---|---|---|---|
| yes | net absent, idle, solo, or online without an account | any | device / solo |
| yes | online with account | absent | device / solo |
| yes | online with account | resolved config v2:true | server / account |
| yes | online with account | permitted qa=1 and v2server=1 | server / account |
| no | any | any | v2Online/v2Account retain the legacy online bit and identity |

Device binding is stable through title idle, Online, guest sign-in, account HUD changes and Solo/disconnect. A changed server binding cancels old producers once and starts a fresh generation. Readiness follows the current generation, including a superseded preflight and a transient startup retry. Social enabled, lazy readiness/current checks, storage events and the existing frame hook detect changes. The frame observer stops after the first settled network mode; no new rAF was introduced.

NPC80 retains its first-render pool and rebinds its backend rather than destroying the pool during a generation change. Pagehide/hp-game-teardown own NPC destruction. The existing local NPC receipt namespace is preserved from the device character, independently of later guest HUD identity, so local gift/help progress is retained. Phone initialization and callbacks capture a generation, signal and client so late work cannot act under the next account.

Census: 136 base hits, classified as 76 transport/identity, 2 clock, 58 legacy (census.txt, census.json). All relevant transport/identity reads in the write set were converted or scoped to Shop4. Residual reads in census-final.txt are the binding resolver itself, boot hook settlement detection, the unchanged world weather clock, legacy dot3q/interior paths, and solo values derived from the binding. Standalone services test/API callers without game retain their existing solo fallback. js/main.js changes only the v2 block, advertising CAPS.V2 only for v2Online(gameCtx).

Device origin uses the existing dot3q createSoloOrigin authority through the I1 solo facade, without creating a second origin record. If it is not ready, origin settles available:false with reason device_origin_not_ready and first-hour step none. Server binding retains onlineOrigin. Every final mode offered and selected origin; every device mode made zero requests to the complete v2 route prefix census in v2_routes.json.

Missing adapters and HTTP 404/405/501 are rendered as a settled kit EmptyState. Transient failures retain ErrorChip/Retry. The missing-adapter regression passes, including no ErrorChip; the new copy still has the i18n gate failure described above.

Browser runs used the flipped commit, no v2 query parameter in candidate modes, native arm64 headless Chrome with SwiftShader CPU, qaTier=1 plus the T0 repeat, and isolated ephemeral loopback servers. No GPU claim is made. The server-on fixtures explicitly enable V2_ENABLED and QUEST3_ENABLED; the server-off fixture leaves V2_ENABLED unset. The two server-on modes share one v2=0 control. The browser budget was at most three.

| Mode | Binding/current | Origin | Apps without ErrorChip | Visible NPCs | Walk m | Page errors | V2 API requests | Failed in observed minute | Extra HTTP / console | Mode gate |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| solo | device / true | selected | 5/5 | 6 | 5.70 | 0 | 0 | 2 | 5 / 0 | FAIL |
| online_v2off | device / true | selected | 5/5 | 6 | 5.10 | 0 | 0 | 4 | 11 / 6 | FAIL |
| unreachable | device / true | selected | 5/5 | 6 | 5.64 | 0 | 0 | 6 | 5 / 0 | FAIL |
| online_v2on_device | device / true | selected | 5/5 | 6 | 5.10 | 0 | 0 | 8 | 7 / 4 | FAIL |
| online_v2on_server | server / true | selected | 5/5 | 6 | 3.15 | 0 | 148 | 8 | 9 / 6 | FAIL |
| online_v2off_T0 | device / true | selected | 5/5 | 6 | 6.60 | 0 | 0 | 4 | 7 / 0 | FAIL |

Core behavior passes in every row: current generation, local/server origin, all five apps, NPC80 visibility, walking, phone, quest panel, zero page errors, zero v2 API errors, and no more than ten failures in the sampled minute. Mode gate also requires zero extra HTTP/console errors versus v2=0, which is not met. The extra paths are missing local NPC model and audio assets, including npc4_P3_l1_f0.glb and voice/ambience files. They were neither replaced nor downloaded. Raw counts and complete captures are retained in modes.json and the matrix directories; no attribution exemption was used to turn these rows into PASS.

V2FIX1_MODES: solo FAIL online_v2off FAIL unreachable FAIL online_v2on_device FAIL online_v2on_server FAIL

PNGs are listed per mode in modes.json. Representative inspected capture: matrix-conclusive/online_v2on_server/story-npcs.png. The final NPC captures use the existing QA drone camera near the guide and keep the accepted player position, avoiding the server correction that invalidated earlier teleport-based observations. Every final row has six assigned/visible NPC80 slots.

The unreachable A/B reproduced the old walk failure in both v2 and v2=0: 0.00 m versus 0.00 m while the legacy menu was open. Closing the existing menu restores 5.64 m versus 5.70 m. Classification: legacy/harness, not a v2 physics regression. walk_ab.json and both legacy-menu-before-walk.png captures record the evidence. No physics change was made.

The supplied V2DEFb files were copied read-only with only their old wt_flip root rewritten. The exact changes are quoted in harness-roots.patch, for example:

    -import {startI1InternalServe} from '/Users/macstudio/hp-world-work/jobs-out/V2DEFb/wt_flip/tools/v2/internal_serve.mjs';
    +import {startI1InternalServe} from '/Users/macstudio/hp-world-work/jobs-out/V2FIX1/wt_flip/tools/v2/internal_serve.mjs';

The separate acceptance harness and isolated server copy are evidence files. internal-harness.patch records explicit QUEST3 test configuration, unset V2_ENABLED for the off server, absolute module paths, and ownership checks before child signal escalation. Earlier attempts incorrectly awaited a game frame at the title screen, left the legacy menu/feedback dialog open, or used a server fixture with QUEST3 off. Those attempts are preserved and superseded by the final captures; they are not counted as successful acceptance.

| Verification | Result | Evidence |
|---|---|---|
| BASE source contracts and attachment patch | PASS, 16 preconditions | requires.json |
| Failing-first regression on BASE | PASS: first test fails because current() becomes false after Online | base-red.tap; base-red-current.tap |
| New regression, preload and plain node | PASS, 14/14, no skip/todo | npc-inflight-final.tap; final-plain.tap; v2-final/v2fix1_binding.test.mjs.tap |
| Required ten-file static group, default false | PASS, 224/224, no skips | required-frozen-final.tap |
| Required group, flipped default true | PASS, 224/224, no skips | required-flip-frozen-final.tap |
| Full v2 regression comparison | PASS for no new failing names after final DOM fixture follow-up | v2-comparison.json |
| Selector coverage | FAIL: new i18n inventory failure; all 750 selected files were executed | selector-coverage.json; i18n-compare.json |
| Browser core behavior | PASS, six cases | modes.json and PNGs |
| Browser zero-extra-error parity | FAIL, missing-asset differences | modes.json |
| Unreachable walk A/B | PASS, legacy/harness reproduced in both arms | walk_ab.json |
| Write scope, protected source, scratch removal | PASS | scope-audit.json; worktree-cleanup.jsonl |

The full v2 run visited 400 files. Its observed TAP aggregates are 5330 tests, 5299 pass, 20 fail, 11 skips; i1e_activation timed out before a complete file aggregate. Every remaining failing name occurs on BASE. The run began at 0b9950af6; the final eff8e5fa1 commit changes only the existing SVG snapshot wait. That fixture was rerun on the final revision with 96/96 passing and unchanged exact parity assertions (g17-use-settled.tap). Its earlier timing failures are retained and superseded. v2-comparison.json records this explicitly rather than claiming the earlier run was clean.

SELECTOR_FULL_SKIPPED: shared test fixtures requested FULL, while this job forbids the full suite. The fallback unions each changed file’s dependency/name set before FULL expansion plus the required regressions. The actual selector expanded that union to 750/1704 files. The 2400-second selector invocation exited 124 before a final footer. Its completed root/net group and bounded continuations cover all 750 selected files, with no uncovered files; the full repository suite was not run. Counts below overlap and must not be summed:

    TEST_SELECT pass=2073 fail=5 files=249 ms=1472771 skip=5
    TEST_SELECT pass=1817 fail=7 files=90 ms=1028624 skip=12
    TEST_SELECT pass=7 fail=0 files=2 ms=125885

The original invocation was node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99 --files-from E/selected-tests.txt --run --no-cache --concurrency 1 --test-timeout 120000 under dl 2400. Selection plans, raw output, continuation scripts and footers are retained. Existing browser-driven selected tests ran headless as requested.

Inherited failures are listed as base/env, with exact names in baseline-comparison.json and base-failures.json. They are not the reason for this NO-GO:

| base/env group | Files / evidence |
|---|---|
| v2 geometry/fixture and Linux-only tests | g5b_integration, i1e_activation, nx07_migration_scope, nx08_phone_contract, nx75_migration_fixture_lifetime, nx76_phone_fixture_ownership, nx81_authority_fixture_lifetime; v2-base.tap |
| Root geometry/hash/static pins | cityx_traffic_data, doson_flagoff, gfx_xb5bsl_slices, gfx_xb9_boot, nx20_hermetic_inputs, world1_ridge_dragons; root-base-targets.tap and root-base-more.tap |
| Linux process fixtures | fix2fu_watchdog, nx78_cityx_fixture_isolation, nx86_mackit_negative_fixture; fix2fu-base.tap and root-base-more.tap |
| Existing browser world-cache gates | gfx_xb2c_health_world_t1 and t3; gfx-base-targets.tap |
| Server | i1a_economy, i1e_internal, nx140_gateway_seq_fuzz: same five failing names on BASE; server-base-targets.tap |
| Pages | build_pages, glb_parts, nx83_release_fixture_lifetime: same six failing names on BASE; pages-base-targets.tap |

Incidental edits are all existing tests or test helpers. Each file changes at most ten added/deleted lines in total; no scanner implementation or baseline was changed. The import-count update is a census consequence of the new helper. The full per-file inventory follows (incidentals.json):

| Incidental file | Added / deleted | Reason |
|---|---:|---|
| tests/net/fixtures/nx34a/pending_provider.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/net/nx34a_session_lifecycle.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx117/context.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx230/phone.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx26/node.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx267/fleet.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx34b/host.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx56/data.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/fixtures/nx57/support.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/g0b_client_hooks.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/g12_client.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/g15c_runtime.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/g17b_cups_tab_dom.test.mjs | 3 / 3 | Two fake online contexts declare server-v2. Snapshot awaits external SVG geometry before unchanged exact DOM/style parity assertions. |
| tests/v2/i1c_boot.test.mjs | 4 / 4 | Replaced old device-mode disposal expectation: retain composition across Online; explicitly tear down test session. |
| tests/v2/i1h_materials.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/kf1b_lifecycle.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/kf1b_solo.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx116_contact_cards.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx117_street_news.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx146_solo_gifts.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx150_help_ui.test.mjs | 5 / 5 | Old mode/account fixtures explicitly declare server-v2. Null accounts now select device (covered by new regression); server invalid non-null identity checks retained. |
| tests/v2/nx175_meet.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx202_tri_ky.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx214_home_photos.test.mjs | 2 / 2 | Fake online context declares server-v2; import census includes the new pure binding helper. |
| tests/v2/nx267_fleet_ack_read.test.mjs | 2 / 1 | Fake online context declares server-v2; replaced HTTP 501 retry pin with settled unavailable, while 409 retry assertion remains. |
| tests/v2/nx27_shop_geometry.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx34b_vehicle_templates.test.mjs | 1 / 1 | A declared server fixture installs both existing world and street-help frame hooks; updated count. |
| tests/v2/nx43_origin_viewports.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx45_contact_detail.test.mjs | 2 / 2 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx68_kite_abort_drain.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tests/v2/nx71_phone_listener_lifetime.test.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |
| tools/qa/i1d_server.mjs | 1 / 1 | Existing fake online test or test helper explicitly declares its server-v2 authority for the replaced binding contract. |

Protected paths are byte-identical to BASE: server/**, js/net/**, js/v2/flag.js, js/npcs.js, js/v2/integration/materials.js, content/**, js/gfx/** and KNOWLEDGE.md. Both owned scratch worktrees were removed after lsof showed no holders. The code worktree was clean before this report-only edit and is rechecked after the report commit. No push, deployment, install, download, git fetch, sudo, credential inspection, or child agents were used. Process retirements were limited to verified descendants with cwd inside this job and are recorded in ownership evidence.

## V2FIX1 (2026-11-14)

A network Online bit does not declare a feature transport. Resolve transport from explicit support and an account, retain device producers through sign-in, and version asynchronous composition and UI callbacks by that binding. Keep the shared NPC render pool independent of generation teardown. Exercise native Start, dialogs and server correction in browser evidence. Run localization checks before the code freeze: bilingual runtime copy can still fail the repository’s paired-text proof.

STATUS: NO-GO: two new i18n findings in js/v2/phone/lifecycle.js; browser modes retain extra missing-asset HTTP/console errors versus v2=0
