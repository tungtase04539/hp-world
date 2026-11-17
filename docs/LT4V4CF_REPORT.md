# LT4V4CF — one fix round for the Lạch Tray 4v4 client

Pinned base: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Worktree/branch: `mac/LT4V4CF`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/LT4V4CF` (E). Implementation commit: `0a6df29f0`; tutorial test naming audit: `20bbcb1d1`. Flags remain OFF. No push, deploy, release, asset/pin change, external network fetch, installation or child agents.

## Merge precondition

The first requested command was `git merge --no-ff fix/LT4V4C`; it returned “Already up to date”. That local ref points to `f88fc05fb`, the server integration, and contains no `js/match4v4` client. The reviewed client is present on local `mac/LT4V4C` at `628842ab6`. It was merged with `--no-ff` into this job's branch as `edee9a642`; no shared branch ref was moved. The review report and its existing A-fix were retained.

## Fixes

- **F1:** authoritative COUNTDOWN entry starts the common A introduction followed by the newcomer mode's B/C table. A merely seated lobby shows no tutorial. Five-second advancement, correct actions, Bỏ qua and Đã hiểu remain local; heartbeat packets do not restart practice. Countdown cancellation, unseating and START clear the overlay. Completing A records its hint separately; a server newcomer bit still overrides the mode hint. `c_tutorial_countdown` proves A-T1…3 then B-T1…3 while COUNTDOWN remains active, cancellation/Skip/heartbeat behavior and no practice transport.
- **F2:** the registry's `install(env)` may return a `participant(start,seat,instance)` accessor. It supplies each mode's participant freeze and Neighbour-label anchors; tug owns its former field placement. All gameplay keys, including Space/Shift, reach the mode instance's `key`. Non-tug HUD descriptors supply content-key status/time and their own input controls; tug retains its ring/stamina/caller behavior. The fake participant mode in `c_modes` verifies its own keys, HUD, touch action, placement, released freeze, labels, no tug rope, rebuild and teardown. The contract is documented in `modes/index.js`.
- **F3(a):** confirmed remote-human LOBBY seats hide only their stage-owned cushion and captain rim. Local/free cushions remain, and vacating or rebuilding restores the appropriate state. This is the explicitly permitted cushion-hiding fallback. Remote humans remain upright and can still intersect the pre-existing black chair pan; that furniture and their rigs are owned outside this job.
- **F3(b):** compatibility Neighbour instances retain deterministic seed+seat look. `npc4.js` exports a crowd controller, not a standalone seeded character factory. Its actor creation/material/LOD/disposal machinery is private to that controller; makeN1Player only accepts its existing N1/NQ appearance keys, with no arbitrary npc4 base parameter. The existing character API therefore does not support substituting independent npc4 bases inside this WRITE_SET. This is the fallback expressly allowed by F3(b).
- **F4:** retained the single authorised census row and checked ESM syntax/uniqueness after the merge. `js/dot1.js` has one ONLINE row, the census has one c_flags row, and KNOWLEDGE has one LT4V4C section. No duplicate export or merge marker was found. E/syntax-scan.log records the scan.

The existing LT4V4C section in KNOWLEDGE.md contains these fix notes and the updated mode/capture recipe in this commit.

Six cards each waiting the full five seconds take 30 seconds. The server's 15-second COUNTDOWN is unchanged: actions/Đã hiểu can complete A then B inside it, and START always ends practice. The fix does not extend the countdown or claim an idle player sees all six full-duration cards.

## Native owner evidence

`HPW_NO_DEPLOY=1 timeout 5400s node tools/match4v4/owner_c.mjs --fix-shots --out E/owner --tier 1` ran under `tools/qa/gpulock.mjs`. Native arm64, TIER 1, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

Exactly three GPU owner JPEGs were captured and individually opened at full resolution:

| Image | Visual self-check |
|---|---|
| owner/fix_lobby_red.jpg | Local captain seated on red cushion; one upright remote bot with cushion hidden; free cushions visible. Original chair intersection remains. |
| owner/fix_lobby_blue.jpg | Two upright remote bots with their cushions/rim absent; both free blue cushions visible. Original chair intersection remains. |
| owner/fix_match.jpg | Real 4-human/4-NPC match, three socket bots, rope/marker/rings and active tug HUD. Upright remote humans and compatibility NPC fidelity remain visible limitations. |

There were zero page errors; 13 real TICK packets were received. Stage measurement in the match: 7 calls, 4,070 triangles, 0.10 ms sampled stage pose/update CPU. These are stage-only measurements, not a new whole-city performance certification. Existing local GLB/audio/horizon 404s remain in capture-receipt.json.

E/owner/visual-self-check.json contains per-image observations and SHA-256 hashes. All three JPEGs were also copied into the existing `/Users/macstudio/hp-world-work/jobs-out/LT4V4C/owner/`, together with task-prefixed receipt/review JSONs; its earlier review files were preserved.

## Validation

| Gate | Result / evidence in E |
|---|---|
| All tests/match4v4/c_*.test.mjs, plain | 31/31, zero skip/cancel; c-final-plain.log, 279.210 s |
| All c_*, --import ./tests/net/register.mjs | 31/31, zero skip/cancel; c-final-register.log, 257.344 s |
| New behavior regressions before/after | Three failures on the reviewed pre-fix client in plain and preload modes; three pass after, zero skips. pre-fix-regressions*.log and fix-regressions*.log |
| Pinned-base new regressions | Both files fail in both launch modes because the pinned base has no client module. base-new-regressions*.log. The behavioral red/green proof above uses the actual reviewed C code, rather than treating module absence as the behavior reproducer. |
| Tutorial naming audit | Three cases pass plain/preload after naming the tutorial fixture practice; tutorial-final-*.log. The acceptance scanner had mistaken its former t.skip() UI method for Node test skipping; no assertion or test execution was removed. accept-skip-scan-before/after.json |
| Existing A client/tug/wire | 11/11, zero skip/cancel; a-regression.log |
| TEXT RULE | Every js/match4v4/** source passes real releaseText/checkContent with errors=[]; c_guide, text-rule.log |
| i18n content, i18n JS, brand | All three required CI commands exit 0; i18n-content.log, i18n-js.log, brand.log. Global existing inventories remain 167 content / 9,035 JS findings; new content brand hits=0. |
| Default + phocang planBuild | Both errors=[], included in both complete focused runs; LT4V4CF_PLAN lines in c-final-*.log |
| ESM/duplicate scan | PASS, syntax-scan.log |
| Water flood regression | Exit 0, all named destinations reachable; waterbfs.log. water/water_debug.png opened and recorded as auxiliary evidence in visual-self-check.json. |
| Diff / denied paths | diff --check clean; no changes to denied net/server/renderer/input/touch/stadium/assets/pin paths; final-static-check.log also verifies OFF defaults and all three owner image hashes/copies |

The selected run completed with the following failures reproduced on the pinned base; none is attributed to this deliverable. E/base-classifications.json and test-select-base-comparison.json record the machine-readable classifications. All twelve TEST_SELECT_FAILED paths are covered, with no unclassified failures. Current server diagnostics match their base replays, including both missing Linux paths and the NX140 resource-baseline failure.

| Selected file | Pinned-base comparison / evidence in E |
|---|---|
| tests/j11_phone_fit.test.mjs | Same existing J11 desktop guard at css/ui3/act-hobby.css:286; base-root-early.log |
| tests/nx20_hermetic_inputs.test.mjs | base/env: same arm64 G5b float mismatch, −0.7253087079993067 versus −0.7253087079993069; base-root-early.log |
| tests/nx22_j11_scope.test.mjs | Same 17 scope assertions through the existing J11 CSS guard; base-root-next.log |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: same four supervisor failures, macOS libc lacks prctl; base-root-next.log |
| tests/v2/i1e_activation.test.mjs | base/env: same detached-grandchild smoke /proc ENOENT; base-v2-early.log |
| tests/v2/nx07_migration_scope.test.mjs | base/env: same two Linux /proc/prctl supervisor rejections; base-v2-early.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: same four lifetime failures, including 35-second startup timeout and unsupported Darwin supervisor; base-v2-lifetime.log |
| tests/pages/rgclean3g_slice.test.mjs | base/env: same two pending-promise cancellations at lines 193/243; base-pages-rgclean3g.log |
| tests/pages/build_pages.test.mjs | Same art-ledger byte-size mismatch at line 263: assets/art/cde/D_portrait_man_ga.webp is 10,650 versus 42,648 bytes; base-pages-plan.log and current-pages-plan.log. The plan itself has errors=[]. |
| server/test/i1a_economy.test.js | base/env: same durable-reopen failure, ENOENT mkdtemp /work/i1a-restart-XXXXXX; base-server-i1a.log |
| server/test/i1e_internal.test.js | base/env: same fixture-cleanup failure, ENOENT /proc/self/task/\<pid\>/children; base-server-i1e.log |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env: same three failures: minimization verified=false at lines 18/33 and child-rss-ceiling at resource-baseline on native arm64 Node 24.22.2; base-server-nx140.log |

The merged c_build test initially compared with C's old `f88fc05fb` dispatch and rejected the improved current `errors=[]` versus its three old vase findings. It now uses this task's required pinned base. That base already includes CIFIX123 (`77cd25f49`), which removed those findings; the required default/phocang plans must introduce no errors. No vase/checker/build implementation was edited.

## TEST_SELECT

Command: `HPW_NO_DEPLOY=1 timeout 7200s node --import E/select-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run --test-timeout 180000`.

The E-local preload adds only `--test-force-exit` to selector child test runners, the existing documented fixture workaround. It leaves test selection and assertions intact. The timeout includes the allowed Mac-wide slot wait. No full suite is run. `full=no`; SELECTOR_FULL_SKIPPED is not applicable. Existing browser-driven selections run headless as selected, including UI3 integration. Darwin quarantine lines are base/env and retain Linux CI coverage.

The final post-report/build-pin selection is 34 changed paths, 579/2000 tests, full=no. Its selected file set exactly equals the executed selection (which was computed before the report existed). The selector waited 585,886 ms for Mac-wide slot 1/6, then completed all five groups. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` excludes the existing Linux /proc watchdog on macOS; it is base/env and Linux CI reruns it. The executed unique-file count is therefore 578.

```text
TEST_SELECT pass=5460 fail=39 files=578 ms=3788599 skip=21
```

Selector exit 1 is retained in the evidence: its 39 failing/cancelled outcomes are in the twelve existing files listed above, all reproduced on the pinned base. No failure is waived without a base replay. The changed c_* tests have zero skips in both required focused runs. test-select.log and test-select.stderr retain the full run; no full suite was run.

The final acceptance helper is run after the report commit with `--no-tests`, because the required selector run and focused gates have already completed separately. Its receipt is E/accept-check.json; this avoids repeating the selected run.

## Incidental

`tests/e10_hermetic_census.test.mjs:27`: ONE authorised row from the reviewed C merge declares c_flags' immutable original dispatch read for solo import-edge comparison. Kept unchanged in this fix commit. No assertion logic changed. No further census/registry snapshot edit was needed.

The merge includes C's reviewed `js/shared/match4v4/tug.js` NEAR-recipient A-fix and its c_tug regression. This fix round makes no additional shared/server change. All denied paths, both default flags, assets and ASSETS_SHA are unchanged from the applicable reviewed input.

## Test oracles updated

None outside the WRITE_SET. Within tests/match4v4/c_*, the old seated-tutorial expectation now requires no seated overlay and A at COUNTDOWN; c_build now uses the explicitly required pinned base. Existing unrelated assertions remain intact.

## Follow-up (needs hook job)

F3(c): remote pull-lean, brace and cheer/console require a reversible per-actor pose port in the remote renderer. `poseOf`/`debug` return snapshots; `meshes` expose batches without stable actor/bone handles. Mutating renderer batches or private rigs is not a supported additive hook. No denied file, ra.hide or photoStage was used. The hook job should supply per-participant seated/pull/brace/end-round layers and cleanup, followed by owner art review. It can also expose a standalone seeded npc4 factory for F3(b).

The separately specified production PARTY/history transport, R16 spectator cap and B2/B3 owner approval remain outside this fix round. They still block enabling the feature; a GO for this bounded fix does not authorise enabling or deployment.

STATUS: GO
