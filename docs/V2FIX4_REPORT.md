# V2FIX4 — device identity generations and horizon residency

STATUS: GO

BASE: `c2d31cf8834ab5a4968418cea567ad20e76c239b` (the dispatch pin; no stale local noibo diff). Branch: `mac/V2FIX4`. Implementation commit: `1a2f605f3d33428897e7a11059f768e58ec1745c`; fixture compatibility commit: `fc1bf4b71f80797a1c4c448eabc7df802babdf3b`. Code was committed at T+7.3 minutes; fixture pins at T+12.2 minutes. Both commits use Vietnamese messages and the required co-author trailer. The final report commit changes documentation only.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/V2FIX4`. CLAUDE.md and the relevant KNOWLEDGE.md v2/I1 and §8e notes were read. KNOWLEDGE.md remains unchanged; the lesson appears below. `requires.json` retains every BASE source contract, the ten input hashes, successful patch check, and ancestor checks. `merged.log` records NOIBO_MERGED for V2FIX1FU c92e86fd7eeab5e9b87a1288ab6ae17398008309 and V2FIX2F 0d5cc9565161c0d9f3466eb5f6c970e4f1dd5025.

Before registration, js/net/net.js:736–741 publishes the guest HUD identity before recovery confirmation calls goOnline. js/v2/net_binding.js:42 follows it before join; js/v2/solo/npc_identity.js:12–17 terminally retires the old lease, js/v2/integration/solo.js:66–71 disposes its child, and js/v2/integration/jobs.js:70–71 rejects reads. The old boot comparison saw only device/solo and retained the parent. The new private generation key in js/v2/integration/boot.js:27–31 includes v2NpcAccount for device bindings. Ensure, lifetime current, producer checks and asynchronous settlement all use that key (boot.js:49–60,80–83). A mismatch uses the existing v2_rebind abort and one registry reset. NPC80 rebinds its existing pool; page teardown still owns npc80.dispose. Existing phone lifecycle abort handling re-resolves adapters without Retry. The public frozen {kind,account} binding and server semantics are unchanged.

setupView now drains horizon residency after the existing 1.8-second teleport settle and before the paused step (tools/qa/gfx/diet_lib.mjs:76–106): measured camera, one night sample, dt=.5, 20 ms awaits, ready plus pending=0, or disabled/error termination. The default cap is 90 seconds; a cap warns and returns settled:false, and an absent horizon returns state=absent. openBox, measure, view definitions, budgets and thresholds are unchanged.

| Gate | Result | Evidence |
| --- | --- | --- |
| A0 | PASS | Pinned BASE, source contracts, attached patch and merged ancestors: requires.json / merged.log. |
| A1 | PASS | Two substantive BASE registration failures in base-red.tap; seven syntax checks pass in scope_audit.json; code committed before 90 minutes. |
| A2 | PASS | 153/153 focused tests on each tree; 14/14 plain new tests on each tree; zero new full-v2 failure names; selected regression comparisons documented below. |
| A3 | PASS | Five final native-entry modes pass; fresh BASE+patch online-off control reproduces actions/apps failure. modes.json, base-server-red.json, PNG directories. |
| A4 | PASS | Both T3 branches and both views settle at 64 resident / 0 pending. Repeated metric deltas have per-draw causes in residency.json. |
| A5 | PASS | WRITE_SET plus five fixture-line pins; protected bytes unchanged; three owned detached worktrees removed. scope_audit.json / worktree_cleanup.json / post_commit_audit.json. |

Node validation used the exact named acceptance list with --import ./tests/net/register.mjs, --test and --test-concurrency=4 on the code and flipped trees. New tests self-load register as their first statement and pass plain Node as well. final-commit.tap, final-flip.tap, new-plain.tap and new-plain-flip.tap contain the results. The BASE red control overlays only the new test/fixture harness; base-red-provenance.json pins the unchanged production modules. The immediate-Online variant publishes the NPC identity before joining, then advances no frame before Online. The separate V2FIX1 tests retain zero device disposals after join, and asynchronous preflight supersession remains covered.

| Full v2 tree | Tests | Pass | Fail | Skip | New failing names |
| --- | ---: | ---: | ---: | ---: | ---: |
| base | 5374 | 5343 | 20 | 11 | baseline |
| commit | 5388 | 5357 | 20 | 11 | 0 |
| base_flip | 5374 | 5313 | 50 | 11 | baseline |
| flip | 5388 | 5332 | 45 | 11 | 0 |

These runs cover every top-level tests/v2/*.test.mjs file, not the full repository suite. Exact file/name comparisons are in v2-comparison.json; complete raw TAP and JSONL events are full-v2-*.tap/jsonl. The default-flip baseline includes the unchanged release patch and its true expectation. The fixture-only pins remove the five obsolete legacy-default failures described under Incidental.

SELECTOR_FULL_SKIPPED: the unchanged selector requested FULL because the new fixture reaches 53 tests (>40). The task forbids the full suite. The fallback uses the selector’s exported reach/modes/stem rules for each changed file plus every named regression, then runs that explicit selection through the unchanged CLI. final_per_file_selection.json and final_scoped_plan.json include the final fixture pins and the report path; additional_selected_tests.txt is empty.

```text
timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c2d31cf8834ab5a4968418cea567ad20e76c239b --files-from /Users/macstudio/hp-world-work/jobs-out/V2FIX4/selected_tests.txt --run --no-cache --concurrency 1 --test-timeout 600000
TEST_SELECT pass=6991 fail=42 files=615 ms=5601775 skip=19
```

The Mac slot wait was honored. TEST_SELECT_DARWIN_SKIP for the existing /proc watchdog test is base/env. Existing selected browser tests were invoked headless as selected; they were not rejected by the Node-only rule for this job’s new tests. NXJc/NXJcc encountered the same 180-second GPU-lock timeout on current and BASE, so no browser was acquired for those cases. This is base/env evidence, not a successful browser-layout check. selector.log and selector-base-0.tap / selector-current-0.tap retain those attempts; other selected headless browser cases executed normally. selector-comparison.json and selector-baseline-runs.json retain every failed file/name and its pinned BASE or successful fresh-current comparison. selector-diagnostic-review.json also compares fresh-current and BASE messages. A supplemental gateway asynchronous-rejection assertion was intermittent: the isolated BASE case fails and current passes (nx140-async-base.tap / nx140-async-current.tap). A child-RSS ceiling occurred only on a BASE rerun. Server bytes are unchanged. The raw selector exit remains recorded, including inherited failures; this report claims zero new deliverable failures, not a globally green repository suite.

| Regression classification | Files |
| --- | --- |
| base/env | `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js`, `server/test/nx140_gateway_seq_fuzz.test.js`, `tests/gfx_ao1a_bake.test.mjs`, `tests/gfx_xb9_boot.test.mjs`, `tests/lm/m2l2_baodai.test.mjs`, `tests/net/nx79_road_scope_lifetime.test.mjs`, `tests/nx20_hermetic_inputs.test.mjs`, `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/rg4d_ui_text.test.mjs`, `tests/pages/rg4e_ui_text.test.mjs`, `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs`, `tests/v2/fixtures/nxjc/rendered.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx08_phone_contract.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` |

The Linux-only I1e cleanup case failed with missing /proc and could leave its own idle fixtures holding a completed test worker open. Only exact descendants of this job’s recorded spawn roots were retired, with fresh shell ancestry and cwd checks before each signal. owned-fixture-cleanup.json and owned-test-worker-cleanup.jsonl retain the proof; the original failed assertions remain in the TAP. No process was selected by a name, port or base SHA.

GPU alias **SW** below is the exact observed __hp.gpu: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. All rows report observed __hp.tier and SwiftShader CPU observations. Local assets came from a local git archive of ASSETS_SHA 0120be106238e95d8db230ce960061a1defa15ec; external browser requests were blocked. Every server was an isolated i1_internal PGlite/ws process on ephemeral loopback ports. No real-server, deployment, native-GPU performance or owner-approval claim is made.

| Final mode | Tier / GPU | Published generations | NPC disposals while playing | Origin / apps / errors | Evidence directory |
| --- | --- | ---: | ---: | --- | --- |
| solo | T0 / SW | 1 | 0 | Chosen; seven apps settled; page 0; console 0 | `/Users/macstudio/hp-world-work/jobs-out/V2FIX4/modes/solo` |
| online-v2 | T0 / SW | 2 | 0 | Chosen; seven apps settled; page 0; console 0 | `/Users/macstudio/hp-world-work/jobs-out/V2FIX4/modes/online-v2` |
| online-off | T0 / SW | 2 | 0 | Chosen; seven apps settled; page 0; console 0 | `/Users/macstudio/hp-world-work/jobs-out/V2FIX4/modes-retry/online-off` |
| unreachable | T0 / SW | 1 | 0 | Chosen; seven apps settled; page 0; console 4 (port 9 only) | `/Users/macstudio/hp-world-work/jobs-out/V2FIX4/modes-retry/unreachable` |
| online-off_T3 | T3 / SW | 1 | 0 | Chosen; seven apps settled; page 0; console 0 | `/Users/macstudio/hp-world-work/jobs-out/V2FIX4/modes-t3-original-walk/online-off_T3` |

Generations are distinct ready I1 client generation Symbols published on game.i1Client; pending preflight attempts are not counted. Unit tests separately assert exactly two world starts, one old-world stop, one registry reset and zero NPC stops for a settled device identity change. Every final mode also satisfies the original >=2 m net-displacement and >0 visible NPCs within 150 m of the player checks, and has an assigned story pool, visible story NPCs at its measured camera, no observed ErrorChips, jobs offers, shop content, a chosen origin, and settled services/cups unavailability where appropriate. The browser uses no v2 query parameter. online-v2 uses explicit V2_ENABLED=1 / QUEST3_ENABLED=true; online-off uses v2.enabled=false. Explicit server authority transitions are covered by the V2FIX1/V2FIX4 Node tests.

Initial attempts are preserved in modes-initial.json and their original PNG directories. Two original online-off NPC probes found no awake NPC within 150 m of a random player spawn. The original unreachable runner left a native age question unresolved over healthy apps; the repeat answers 18+ before Solo fallback. A T3 repeat also encountered collisions in its two attempted walking directions. The final fresh probe retains the >=2 m native-movement requirement and tries all four directions, summing observed movement segments while retaining net displacement separately. A multi-direction path can return near its starting point, so final displacement is not its distance travelled. Earlier raw failures remain unchanged. Its NPC camera targets the nearest awake scheduled NPC and measures visibility around that camera, as production NPC80 selects by camera at js/npc80/index.js:108–113. Player coordinates, clocks and NPC visibility are not overridden. All intermediate failures, including modes-t3-retry.json, modes-t3-final.json, modes-t3-walk.json and modes-t3-certified.json, remain available. The clipped 640×360 feedback footer is closed through verified focus plus native keyboard Enter; visible hit-tested buttons use native mouse input. All required app checks remain enforced; no failed app content is accepted.

BASE+patch online-off reproduces the original chain: the picker remains after Start attempts, jobs shows session_unavailable and shop content fails, while parent current=true and soloCurrent=false. The fresh control has no page/console errors. See base-online-off.json, base-server-red.json and base-modes/online-off/*.png, alongside the supplied V2DEFbR2 report and registration_identity_analysis.json.

| Residency branch / view | Tier / GPU | Initial state | Resident / pending | Wait ms | Repeat Δ main calls / tris / programs | Cause |
| --- | --- | --- | --- | ---: | --- | --- |
| default / cam_spawn | T3 / SW | settled=true, ready | 64 / 0 | 756.4 | +1 / +1849 / +0 | traffic|char1 |
| default / pano_001_h270 | T3 / SW | settled=true, ready | 64 / 0 | 127.8 | +5 / +5418 / +0 | npc|char1, street|real_shop_signs_streamed, traffic|traffic-helmet |
| &v2=1 / cam_spawn | T3 / SW | settled=true, ready | 64 / 0 | 78.2 | +2 / +2281 / +0 | actors|v2transit-bus-far, npc|char1, traffic|traffic-helmet |
| &v2=1 / pano_001_h270 | T3 / SW | settled=true, ready | 64 / 0 | 102.4 | +0 / +4 / +0 | street|real_shop_signs_streamed |

Both repeated samples retain 64 resident / 0 pending and the same camera. Character/transit updates after the paused step and asynchronous shop-sign streaming explain the non-horizon deltas; full-pipeline deltas and per-draw attribution are retained in residency.json and residency-*-r*.json. The two independent boots use the committed openBox/setupView/measure and 900-second deadlines. No measurement function or threshold changed.

| V2 on − off, repeat 2 (information only) | Tier / GPU | Calls | Triangles | Programs |
| --- | --- | ---: | ---: | ---: |
| cam_spawn | T3 / SW | +20 | +12105 | +15 |
| pano_001_h270 | T3 / SW | +23 | +14579 | +14 |

These v2 deltas are not a new cost admission; V2DEFbR3 owns that remeasurement. The residency check removes the earlier off=0/on=64 horizon timing mismatch.

Incidental: tests/v2/nx148_npc_identity.test.mjs has two fixture-line edits; nx148_current_npc_account.test.mjs has three. They explicitly select ?v2=0 only in the legacy online-cancellation/no-IO cases whose assertions already require legacy behavior. Five additions/five deletions total ten diff lines; no assertion changes. The original five failures reproduce on BASE+patch (base-flip-nx148.tap); both corrected files pass on both trees. Enabled A→B and lease-retirement cases retain their original coverage. No V2FIX1 fixture was edited.

Protected bytes match BASE for flag.js, server/**, js/net/**, js/gfx/**, horizon_city.js, main.js, content/**, KNOWLEDGE.md, net_binding.js and solo/npc_identity.js. All production edits are boot.js and setupView in diet_lib.mjs. The three owned detached worktrees were removed, the branch is committed, and the final porcelain/hash checks are recorded in post_commit_audit.json. No push, deploy, install, fetch or credential inspection was performed.

## V2FIX4 (2026-11-14)

A stable public device binding does not imply a stable NPC receipt lease. Keep the NPC account in the private generation identity and route every readiness/current/settlement comparison through it; reuse the existing abort/reinitialize lifecycle and keep the render pool under page ownership. A paused render harness needs an explicit streaming residency barrier. A visual timefreeze does not freeze the canonical NPC schedule, and NPC render visibility belongs to the measured camera.

Gaps: no unmet required device/horizon gate. The inherited Mac/base and release-flip failures are itemized in the comparison artifacts; Linux CI remains the authority for those environment-specific cases. See self_review.md for the TASK 1–4 / A0–A5 reread and commands.

V2FIX4_MODES: solo PASS online_v2 PASS online_off PASS unreachable PASS online_off_T3 PASS

STATUS: GO
