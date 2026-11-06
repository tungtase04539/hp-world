# G12c — NPC80 implementation report

BASE: `9aa5d613fb30ca989436ace0428b9b1885ba419d`, recorded before edits on 2026-11-06 at 08:20 UTC. This run uses tag G12c; prior G12 report-only work supplies no implementation or dependency. No G12 marker, queue entry or box/G12 branch was reused.

## Inputs, dependency gate and scope

`sha256sum -c SHA256SUMS` in `/work/attach/G12c-in` passed every input. The binding G12c approach/G0c §3, primer, owner bindings, G0cT and prior reports, requested GDD/BUILD_PLAN/owner sections, graphics allocation, local CLAUDE/KNOWLEDGE and actual required APIs were read before implementation. The actual source/spec won over historical primer notes. D4 remained reference only.

`node /work/attach/G12c-in/check_contracts.mjs requires BASE` passed all 38 expressions; `preflight BASE` passed G0cT's exact documentation sentence, all 80 author/index joins and absent migration227. Both jobs4/shop4 adapters ship on this BASE. Initial unchanged server registration gate passed. Evidence: `inputs_sha256.txt`, `requires_base.txt`, `preflight.txt`, `registration_base.txt` (with corresponding exit files). Every comparison uses the recorded BASE, not the historical host SHA or a missing noibo ref.

Only `/work/base` was created with `git worktree add --detach /work/base BASE`. Its missing root/server node_modules are symlinks to supplied `/work/repo/node_modules` and `/work/repo/server/node_modules`, read-only in use. There was no installation/download. Immutable flag-off sources/manifest were captured before edits under `tests/v2/fixtures/g12_base_*`. Baseline test commands and exits are in `baseline_commands.sh` and evidence logs. Browser assets are shared only through evidence-only loopback static routing; no final JS/content is shared with BASE.

The BUILD_PLAN extension explicitly covers the two new pure npc80 files (`convert.js`, `rel.js`) and the G0c `features/npc80.js` drop-in. The sole production adapter is five lines, owned G12c, imported inertly and discovered by real default FEATURES. Main/registry/README/sibling adapters, author/index/root content, old tests/migrations and quest3 remain untouched. Initial scope validation: 36 files, zero allowlist violations; KNOWLEDGE keeps its original prefix plus exactly one `## G12c (2026-11-06)` section. Final diff/contracts checks will refresh after documentation.

## Converter and schedule geometry

**80/80 clean**, zero author exceptions, zero gap fills, zero hidden converter failures. Exact row 1–80 AND canonical `npc.nNN_slug` join, G0 conversion and `validateNpc(record) === true` are enforced. Index entity aliases override prose hints; voice_role aliases remain distinct. Runtime text is only author file/stable line IDs; source lines/relLines/giftLines are not copied. No author profile/schema/index/voice export was changed. The complete field/job mapping is in `docs/v2/NPC80.md`; the only nonidentity job mappings are `huong_dan_vien → huong_dan`, `xe_tai_cang → xe_tai`. An initial implementation omission of ageBand middle was caught and fixed, not labelled author data.

n34/n45/n46/n52/n54/n60/n72 keep their authored night/alternate windows. No upstream shift rotation is defined, so no arbitrary day rotation is implemented. Pure modules never sample ambient time/randomness; both adapters construct `{...gameTime(ms),hourFloat:gameHourFloat(ms)}` from one injected instant. Continuous interpolation never uses gameTime.phase as a fraction.

Generator `node tools/npc80_paths.mjs` owns only versioned owner-G12 anchors/paths JSON. Two actual CLI runs and hashes match byte for byte (`paths_hash.txt`): anchors 136181 bytes, paths **153776 bytes**, below600KB. 341 points =221 main+120 rain shelters, 546 routes. Rule1/2/3 counts: **0/121/100**. No usable G0 place position was supplied. All raw geometry/shelter/spacing/route predicates pass; zero unresolved safe routes or shelters, zero routes needing >2× walk speed.

| Zone | Main points | Shelters | Rule1 | Rule2 | Rule3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| K1 | 31 | 11 | 0 | 20 | 11 |
| K2 | 30 | 10 | 0 | 14 | 16 |
| K3 | 24 | 24 | 0 | 13 | 11 |
| K4 | 22 | 22 | 0 | 0 | 22 |
| K5 | 30 | 9 | 0 | 24 | 6 |
| K6 | 30 | 10 | 0 | 30 | 0 |
| K7 | 26 | 16 | 0 | 20 | 6 |
| K8 | 28 | 18 | 0 | 0 | 28 |

`generated_findings.json`, `anchor_zone_counts.json` and `mapping_queue.md` list every rule3 location for D7/G15 replacement. Homes are safe zone building-edge proxies; actual residential parcels and awning interiors are not authored/certified here. Conservative raw RB footprints can force fallbacks hundreds of metres from a named centre; these distances are retained as findings, not claimed as measured authored placements. Semantic home/work anchors and server quest targets are unchanged.

Routes use the real buildRoadGraph walking subgraph/kerbs, Dijkstra shortest paths, Douglas–Peucker1m with every shortcut rechecked, cumulative lengths, waterbfs's depth threshold plus waterSD margin, raw building/landmark and carriageway exclusion, inside BUILD_RADIUS−12. No straight line through unsafe geometry is substituted. 89 missing authored commute transitions use documented deterministic destination-window access legs; every case is listed. Authored work/sleep window boundaries are unchanged; sleep remains untalkable during access. Fixed-weather continuity covers every boundary/midnight; rain uses separately certified routes/shelters ≤12m. Weather selects directly; there is no per-client weather animation memory.

## Relationships, persistence and authority

| Rule | Implemented result / verification |
| --- | --- |
| Thresholds | G0 Lạ0 / Biết mặt20 / Quen60 / Thân140 / Tri kỷ260, all tested |
| Talk | +2 once/game day/NPC; 3.9m accepted,4.1m rejected, sleep refused |
| Purchase | +1 max3/game day/NPC, only via trusted durable NPC attribution |
| Favour / street help | +10/+8 once per durable completion; no client completion claims |
| Gift | Pure liked+6 VN-day cap; neutral+1 proposal/disliked0 both consume slot; production unavailable without consumption contract |
| Unlocks | Name/last job,5% discount, news/favours, story/meetings/phone, title/item/helper flags; no G8 hiring or G18 playback |
| Resets / retries | Full historical game/VN day keys and request/completion receipts; ancient retries after both resets and adapter recreation never add points |
| Online / solo | Same pure reducer/scheduler; identical scripts and caps through PGlite and createMemorySoloStore |
| Invalid / absent | Malformed data preserves state; no negative points/decreasing points/absence decay |

Migration `227_npc_rel.sql` adds only v2_npc_rel and v2_npc_rel_receipts, accounts CASCADE FKs, nonnegative points, buy_count0–3, immutable unique request/completion receipts and JSON/RLS guards. Fresh DB, pre227 upgrade after later231, migrate twice, public/game isolation, FK/CASCADE and game FORCE RLS/server-only policy tests pass. Every transactional query uses supplied q under account FOR UPDATE; two service instances and concurrent completion replay are tested. PGlite demonstrates receipt/adapter behavior, not PostgreSQL multi-process row locking.

Server validates authoritative active eligible quest3Authority session/position and NPC states at now/now−2s. Shelters count only under the corresponding active rain policy. No client time/position/points/level/gift classification is accepted. Receipt intents conflict on reuse with changed content. Failed missing completion facts retain their request result, but a new UUID after the durable fact becomes available can succeed. Rollback emits nothing; positive gain emits exact v2.relationship.gain payload only after commit. Data/receipts persist indefinitely for replay protection and cascade on account deletion; solo uses existing account-keyed SoloStore and its get/set/tx contract.

HTTP routes are GET /v1/npc and POST /v1/npc/talk,/gift only, lazy content/service resolution and direct-API self gating. Auth/limiting pattern copied from `server/src/api/needs.js`: Bearer auth.verifyAccess, UUID/active account, keyed rate4/s burst12, router httpError;1024-byte strict POST schema. Exact requests/responses/errors and trusted internal `completions.resolve(q,accountId,{source,completionId})` contract are documented in NPC80.md. No HTTP grant endpoint, invented bus event or cross-feature jobs4/shop4 import exists.

## Registration and legacy compatibility

Unchanged upstream `(cd server && node --test --test-concurrency=1 test/v2_features.test.js test/v2_g0b_hooks.test.js)` passed **10/10**, exit0 (`registration_final.txt`). G0cT compares actual shipped jobs4/npc80/shop4 discovery with the explicit list; empty/probe/cleanup tests remain. `upstream_unchanged.json` records BASE/final hashes. Real default FEATURES registers /v1/npc: own authorized200, unauthenticated auth response rather than404; off404 and full route/admin-route/timer snapshots equal game/v2 omitted. Stop/partial-failure/rebind releases singleton. G12 owns no subscription or timer; stop is idempotent and occurs before registry bus release.

All six permutations use **real** sibling adapters: jobs4→shop4→npc80, jobs4→npc80→shop4, shop4→jobs4→npc80, shop4→npc80→jobs4, npc80→jobs4→shop4, npc80→shop4→jobs4. Identical route/service sets, no duplicate registration and complete cleanup pass. No absent sibling/double/dummy shipped feature. Original quest engine/review/world **10/10**, exit0 (`quest_final.txt`), including unchanged authoritative hours/distance validation.

Legacy entity map: fisherman→npc.n22_chu_loc (nearest compatible active river-fishing livelihood); catba→npc.n59_ong_long (closest supplied in-disc compatible waterfront resident/retired port angler). n33_co_hoa is a compatible net mender/casting teacher candidate, but farther by actual generated work coordinates; it is not a ferry-worker assertion. `legacy_distance.json` retains candidate/origin distances and reasons. `legacy_scan.json` classifies all74 matches across18 files, zero server/src references. Real catba landmark/place/terrain, voice-role exports and reward metadata remain unchanged. Fixed original quest targets retain notice-board observations; renderer movement never moves quest authority or completed rewards.

## Client, text and contacts

Real buildNPCs startup preserves synchronous shapes/stable npcs references, registers lightweight hooks before worldReady, waits for first rendered frame+enabled decision, then lazily fetches all80 author profiles/index/generated lookup. Late frame context recovers a missed worldReady. Flag-off retains immutable BASE fixtures and performs no NPC80 fetch/hook/timer. Failure reports unavailable while free play survives. Named pool maxima8/24/48/80 share original total/LOD ceilings with NPC4 anonymous actors and traffic walkers, avoiding duplicate named GLBs. Per-frame movement follows the pure scheduler; all80 data update≤4Hz. Disposal/account changes abort requests, clear views/state and remove actors/providers/listeners. Contacts preserve controls/scroll across schedule updates.

Talk uses authored VI/EN text/stable IDs and deterministic contextual period/weather/after/event/relationship selection with last-three repeat avoidance and reported eligible-pool fallback. UI uses text nodes, not authored HTML. Phone named/default mount lists Biết mặt+, supports loading/error/empty/retry/close/reopen, and uses Thân relLines.than.40 personal side IDs exist;40 missing links are listed for G13a/G18. G18 owns scenes; H2 owns audio. No new asset/audio/custom visual pipeline.

Missing integrations, retained explicitly rather than fabricated: I1 must expose a token-private abortable account-checked NPC HTTP port on game context (existing net has only other route-specific methods); absent port marks online relationships unavailable and never falls back to solo. I1/G15 must inject shared authoritative rain (current production worldclock reports clear, client has precipitation). Inventory must provide atomic owned shop-item consumption; until then gift returns GIFT_UNAVAILABLE without item/day mutation and UI hides gifts. G8/G15/G18 must supply trustworthy durable buy/favour/help facts; current purchase/sale lacks npcId, street start/end is not help completion, relationship.gain is output invalidation. Therefore zero bus kinds are consumed. Exact hooks are in `runtime_followups.md` and NPC80.md. Biết mặt can read the existing hudIdentity player name; the last verified job still needs an I1/G2 context binding via npc80Options.lastJob()/game.lastJob, normalized to the authored after-job key. Absent context is omitted, never guessed. These gaps prevent claiming a fully wired online product.

Proposals remain separate from owner numbers: neutral gift+1, disliked0 wording (G0 already consumes slot), period mapping04–06/06–11/11–13/13–18/18–22/22–04, walk1.3m/s, transport6m/s and implicit access legs. No alternate-shift gameDay mod k rule ships.

## Validation and remaining gate

The final owned G12 suite is **32/32**, exit0 (`g12_final.txt/.exit`) on implementation619cd02. Self-review caught and fixed three owned boundaries: malformed scheduler options, malformed knows references escaping G0 validation, and online/solo transitions retaining a solo backend when account IDs match. The last regression failed before the fix (client_mode_before.txt/.exit,1), passes afterwards (client_mode_after.txt/.exit,0), and checks the real interaction before another frame. Both mode and ID now gate binding and stale responses. All80 author records still convert. Earlier30/31-test results remain under their original evidence names; they are not the final count.

Every new test file meaningfully fails on BASE when only tests/fixtures are copied, from missing implementation modules rather than fixture/dependency setup. `base_latest_manifest.json` records all eight commands, exit1, exact source hashes and causes; latest client/converter tests were recopied and rerun separately after their changes. Immutable off fixtures remain the original pre-edit capture. The full-v2 rerun after619cd02 completed855tests/826pass/22fail/7skip, exit1 (`v2_final.txt/.exit`, identical copy v2_mode_final.txt). By-name comparison still adds only the two migration220 table-list failures below; all20 inherited assertions match after tree-path normalization (`v2_comparison.json`, `v2_assertion_comparison.json`). The required32 G12 tests pass within the full-v2 run. All heavy suites finished before Chromium started; the evidence wrapper gate records this order in browser_tests_ready.json and processes_before_browser_mode.txt. BASE full-v2 is823/796pass/20fail/7skip. Nineteen inherited v2 failures are missing bare Three imports under the required unmodified command (17file-load+G5a/G5c), plus G3c portrait clipping. `*_base_failure_details.json`, `v2_load_failure_details.json` and `baseline_failure_inventory.md` preserve every actual name/location; no old EISDIR purity fix was repeated.

**New blocker:** `tests/v2/migration_220.test.mjs:22` passes on BASE and fails on final solely because its exhaustive list omits required v2_npc_rel and v2_npc_rel_receipts. Contrary to the historical note, this BASE already lists merged So tables; actual results govern. The exact G0 hook is to extend that schema list or scope its foundation-owned expectation while retaining FK/RLS/isolation. G12c cannot edit this denylisted test and does not call this inherited.

The complete quiet root/net run, alone after the server suites, completed **2840 tests/2703pass/12fail/117skip/8TODO**, exit1, versus BASE2840/2698pass/14fail/120skip/8TODO. **Zero new failed names**. All12 failed names are individually proven on BASE;11 assertions match after tree-path normalization, while roadprobe build differs341.9→201.9ms against the unchanged150ms limit. BASE nametag allocation and pothole timing failures pass this final run. The inherited interior_lifecycle child remains incomplete and was terminated after300s, never counted as a pass; BASE's matching hung child was terminated after~20min. Logs: tests_base.txt, tests_final.txt, tests_comparison.json, tests_assertion_comparison.json and suite_watchdog.txt.

The earlier loaded root run is preserved as tests_loaded_final.txt/.exit and tests_loaded_{comparison,assertion_comparison}.json: it had one new J13b slice elapsed failure (max28.16–40.88ms versus16ms), with allocation335.0→336.3B/frame retained separately. The final complete quiet run passes J13b without changing source or thresholds; this earlier failure is not relabelled inherited. The first candidate also exposed A18F source-parser regressions from an empty pool label; the allowed npcs.js fix and all subsequent complete runs pass those checks. Three BASE environment skips (N1 lite hold and H7/H6 male/female pose) become candidate passes because only the candidate working tree contains supplied lite GLBs; tests_loaded_status_differences.json and unchanged fs.existsSync guards retain that environment difference.

The full root/net command predates the final619cd02 client-mode fix and was not repeated after it; final G12/full-v2/browser cover that owned change. The earlier full-root result is not presented as executed on the final tree (`verification_order.md`).

Full server BASE/final each completed **1642 tests/1623pass/3fail/16skip**, exit1, with zero new failed names. The malformed-knows boundary hardening followed server-suite completion; its focused converter regression and the final queued G12 server/default-discovery tests cover that owned change. No server production module changed after the full server run.

BASE server assertions were read individually: F2 OPS1 catalog hash728d… versus pinned a5ec…, /probe per-socket count1 versus0, and safety filter p99 1.185ms versus1ms. They are recorded in server_base_failure_details.json and baseline_failure_inventory.md; Candidate F2 and /probe assertions match exactly after tree-path normalization; safety p99 is4.273ms versus BASE1.185ms, retained as a numeric difference rather than byte-equivalence. server_comparison.json and server_assertion_comparison.json prove the three common failures; no old report is used as baseline proof.

Waterbfs and index --check exit0. Full brand scan exit1 matches BASE bytes (pre-existing js/gfx/profile.js iPhone); changed-file brand scan exit0, no new hits. REQUIRES38/Provides15 and diff--check pass so far. Final commit checks will refresh.

Browser evidence used the exact command `node /work/evidence/g12c/shots.mjs --diag`, exit1. The wrapper reused ONE Chromium process (PID60947) with sequential single pages/contexts; it has exited and closed the browser. Sources, hashes, launcher/close/exit/keep-input adaptation diffs and logs are retained in evidence. Original diag assertions/checkHerokit hash checks passed on BASE-off, final-off and tier1, all three diagnostic exits0; supplied keep precheck721/721 passed. No audit file was restored, no assertions were loosened, and no native Windows or real-GPU result is claimed.

| Required capture | Actual evidence / result |
| --- | --- |
| Matched BASE/final flag-off K1 | Both native exits0 and images inspected; no NPC80 service/fetch,24 legacy bodies and1411 Three meshes in each. Transient onboarding HUD differs; pixel identity is not claimed. |
| Tier3 K1 opera08/21 | Two qualified recovery images in `shots/world_t3-retry3/*_unobscured.png`, inspected. |
| Tier3 K3 market08/21 |21 qualifies;08 remains covered by the G18 first-story modal and is rejected. |
| Tier1 K1/K3 ×08/21 | All four `shots/world_t1` images qualify and were inspected. |
|390×844 DPR3 talk+contacts at10/21 | Incomplete. Real E interaction requested npc.n01_linh but opened npc.n08_minh; no complete talk/contacts pair qualifies. Cause remains unresolved; setup collision and product behavior have not been distinguished. |
|1280×720 talk+contacts at10/21 | Not reached; neither required pair verified. |

Thus only **7/8 world frames** and the two off captures qualify; all four required UI viewport/hour pairs remain unverified. `visual_inspection.json` identifies qualified/rejected images, while `browser_matrix.json` retains native results, including attempts obscured by origin/story UI. The two recovered opera images used the existing page and actual Close control, transiently held QA-promise RAF callbacks while the main game RAF continued, then restored RAF/time/position; exact actions and raw snapshots are retained in `manual_world.mjs/.json/.exit`, exit0. This adaptation does not qualify the still-obscured market08 image. Portrait failure evidence is `shots/ui_portrait/error.png`, `browser_probe_ui.txt` and wrapper logs; no usable UI screenshot is claimed.

Tier3 initially requested absent full N1/lechan split models. Evidence-only loopback routing served supplied lite bytes, including actual part slicing; canonical N1 lite is explicitly a substitute for its absent split namespace. Mappings and coverage are in `asset_mapping_notes.md` and `lite_mapping_inputs.json`. Identical static routing was available for BASE/final, no assets were committed/downloaded, and full-asset fidelity is not claimed. Wrapper/source hashes and adaptation diffs are in `qa_wrapper_hashes.json`, `qa_source_hashes.txt` and `qa_wrapper_stages.json`.

Profile-pinned actor counts separate NPC80 bodies from Three mesh counts. Draw calls/triangles and scheduler/update CPU measurements, including failed attempts, are retained in `gfx_handoff.md/.json` and `manual_world.json`. The combined traffic/NPC/actors15% graphics share is not allocated wholly to NPC80; ceilings remain unchanged and measured excesses are handed to H1. SwiftShader measurements demonstrate function/layout limits only; H1 must measure real GPU/phone performance.

The mandatory seven-item review was written to `/work/evidence/g12c/self_review.md` before this STATUS: items1,4,6 FAIL; items2,3,5,7 PASS. Item1 is blocked by the two new owner-boundary migration-list failures. Item4 lacks a complete root/net rerun after619cd02. Item6 lacks one world frame and four UI pairs. Final contract/scope evidence is refreshed after the documentation commit. No missing evidence is presented as PASS.

STATUS: PARTIAL: six engine groups implemented,80/80 converted,32/32 owned tests and unchanged discovery/quest gates pass / two new migration-list failures, final-tree full-root rerun, one world frame and four talk/contacts UI pairs unresolved; online transport/weather and documented integration hooks remain
