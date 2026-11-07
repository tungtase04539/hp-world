# QA2 — NPC/crowd and night lighting, report only

2026-11-07; archive base/local `noibo` = `779948f46e41989d865c7c758e0ccc590408f87d`. Host task base `14c5a5b5` and primer base `65db57b3` are references, not available Git ancestors. Chromium package `156.0.8078.73-1~deb12u1`, browser `156.0.8078.73`, `/usr/bin/chromium`. **Boots: 6** including smoke and retained partial runs; wall time 104.7 min, 2026-11-07T08:04:49.612426+00:00–2026-11-07T09:49:32.841980+00:00. First report commit `9cb3555` at T+53 min; second checkpoint `1955e9d`. No game changes.

Evidence root **E = `/work/evidence/qa2/`**; paths below are relative to E. Seed **314159**, 640×360, DPR1, quality lite; recorded renderer PR is in raw samples. GPU on every measured boot: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. T1 by default, `qaTier=0` only for T0. One browser and one server at a time, closed in finally. Launcher: repository `tools/qa/launch.mjs::openGame` with `software:true, blockServiceWorkers:true, start:false`, normal male appearance choice, Start, real title-hidden readiness, then `pinQuality(true)`. Smoke uses `/opt/box/game-shot.mjs` and has no supplied seed.

Read primer §2/§5, box AGENTS, CLAUDE, KNOWLEDGE §8/NIGHTFIX/WORLD1/NPC4 and available NPC4/ASSET1F reports. All five REQUIRES anchors exist. NIGHTFIX*_REPORT.md and WORLD1_REPORT.md are absent in this archive; no older history was reconstructed. The known-report scan was under ten minutes: `known-scan.txt`, `commands-preflight.md`. No package installation, assets, source fixes, push or follow-up file.

## Repro protocol and coverage

Base URL `U1 = http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear&qaTier=1`; U0 changes only `qaTier=0`. Each pose sets `time`, `weather`, `timefreeze` in the URL with history.replaceState and calls `setTime(h/24)`, `weather.force(state,true)` and `teleport(x,z,yaw,pitch,dist)`. Exact effective URLs/poses are in `*/poses.jsonl`, `*/shots.jsonl`; boot URLs are in `*/boot.json`. For bench walk poses, teleport dist .1 is followed by the repository bench camera hook: eye `(x,groundHeight+1.6,z)`, look along `(sin(yaw),0,cos(yaw))`. This avoids confusing teleport yaw with bench yaw. NPCs remain enabled; traffic is not disabled. Occlusion off; player hidden only for walk cameras. NPC settle ≥20 s plus two completed renders; night settle 5 s plus two completed renders.

| §3 item | Status / result | Evidence |
|---|---|---|
| 1 NPC invariants | Done: five scenes ×10/21h, two samples and two screenshots each; invalid=[], overCap=false, no active bad height/footprint/water/overlap. Door/crossing inspection is limited to the visible camera areas; none observed blocked. diag once per measured boot; smoke tool has no diag hook. | primary/invariants{,-second}.jsonl, C*-*.png; */diag.json; combined-overlaps.json |
| 2 Crowd | Partial, excluded from full-group completion: 60 rendered-frame samples each at C1/C3, three photos each; no <40m in-view LOD pop or unchanged-position walking candidate. Only 5.95/6.40 simulated seconds elapsed; >30 simulated-second wall-stuck test skipped because dt is capped at .05 and CPU renders slowly. Sparse/distant actors and foreground crane at C3 limit clothing/name-tag assessment; no visible T-pose/clothing/tag defect identified. | primary/crowd-C{1,3}.jsonl.gz, *-summary.json, crowd-*.png |
| 3 LOD | Done: fixed actor/group C1, dist 5/25/50/80/120 m, T1 and T0; scene graph and five photos each. Tree occludes target at 5m; no wrong scale or missing-model defect established. | primary/lod.jsonl, tier0/lod.jsonl, lod-group.json, lod-*.png |
| 4 Lighting | Incomplete: five T1 park poses ×10/21/05:45, C5 20:30 showers; three T0 poses ×same three times. Per-image sharp metrics below; material/lamp mesh states and pre/post-shot checks in raw JSON. | night/, night-tier0/, lighting.jsonl, shots.jsonl |
| 5 Time transitions | Done: C1, timefreeze=0, forced 17.5→18.5→19.5→21→5.5→6.5, 20 completed renders per step. Canvas luminance and lamp/window/sign/park states logged each frame. | transition2/transitions.jsonl, transition-*.png, transitions-summary.json |
| 6 Optional gfx2 | Skipped: prioritized required CPU matrix and tool recovery before T+115. Default gfx2/cityx flags off. | boot URLs |
| 7 Console hygiene | Done for every boot from navigation through final probe: pageerror, console.error, failed request/HTTP response and asset log, first URL/pose attached. No game error/failure observed; harness failures below retained separately. | smoke summary, */boot.json, */assets.json, */events.jsonl when nonempty, server.log |

Completion is conservatively **5/6 required groups = 83.3%** when rows 1/3/4/5/7 are done; crowd is excluded, optional §6 excluded. This is sweep completion, not an acceptance certificate for all visuals. No check starts after T+115; queue records deadline skips. No real-GPU/performance claim.

| Scene / walk x,z,yaw (height=1.6,pitch=0,teleport dist=.1) | T1 active actors day/night | Controller active incl walkers day/night |
|---|---|---|
| C1: 0,57,3.141593 | 2/2 | 4/5 |
| C3: -1146,270,3.141593 | 4/0 | 13/5 |
| C4: -974,284,-1.570796 | 14/1 | 16/5 |
| C6: 1123,-1020,1.570796 | 1/1 | 8/9 |
| C7: -234,191,3.141593 | 1/0 | 9/8 |

1,618 registered NPC actors; inactive registry positions are retained in raw data, not asserted to be drawn. Per-active-NPC y uses gh=NoDeck plus world.surfaceY/footSurfaceY for decks/paving; thresholds +.3/−.2 m, water uses terrain.isWater and waterLevelAt. Paving .25/.27 m above bare terrain is legitimate. Both snapshots at every pose, plus 200 walker snapshots, have no height/footprint failure. Combined ambient/named/walker <.4m overlaps: zero. Mesh allocation probe: mesh-presence.json. No bridge scene is in this matrix, so bridge traversal itself is not certified.

Fixed LOD target `ambient:29:7`: T1 near/near/far/far/hidden; T0 near/mid/far/hidden/hidden. Complete skin stays on near/mid, far atlas releases model, at 120m both hidden. Budget/frustum selection also applies, so T0 hidden at ~79.9m is not alone evidence of a cutoff bug. Source: `js/npc4_policy.js:14`, `js/npc4.js:749`. T1 five steps do not isolate a mid interval; no continuous reversal/crossfade timing acceptance inferred.

## Luminance

Native 640×360 PNGs decoded by supplied sharp. `Y′255=.2126 R+.7152 G+.0722 B` on sRGB bytes; near-black Y′<2, blown Y′>250, percentages. `Ylin` also decodes sRGB to linear light before Rec.709 weighting. Ground = bottom 108 rows (30%), a geometric crop rather than a semantic ground mask. UI hidden for final night captures; moving trees/traffic/NPCs remain. Every native screenshot has its own raw metrics; no resized contact sheet used for numbers.

| Tier / pose / hour | All Ylin / Y′255 | All black% / blown% | Bottom30 Ylin / Y′255 | Bottom30 black% / blown% |
|---|---|---|---|---|
| T1 opera_garden-10 | 0.33559 / 147.668 | 0.0000 / 0.0000 | 0.28704 / 143.598 | 0.0000 / 0.0000 |
| T1 lechan_garden-10 | 0.28569 / 129.760 | 0.0000 / 0.0000 | 0.28425 / 136.121 | 0.0000 / 0.0000 |

| Tier / same pose | 21h:10h Ylin all | 21h:10h Ylin bottom30 |
|---|---|---|

Exact park poses `(x,z,yaw,pitch,dist)`: opera_garden `(-127,142,1.85,.06,28)`; lechan_garden `(-234,166,1.90,.05,28)`; tambac_bank `(-950,315,3.14,.55,55)`; central_garden `(312,-25,1.7,.06,28)`; high_strip `(280,0,1.4,.55,520)`. T0 subset = opera_garden/tambac_bank/high_strip. C5 walk pose is resolved from bench_route and recorded in night/poses.jsonl; showers URL changes weather=showers,time=20.5. Material states provide evidence for lit meshes; a low global mean alone is not a lighting defect. Any lighting finding would require real-GPU confirmation.

| Transition h | Frames | Lamp intensity min..max | Mean canvas Y′255 | Max abs consecutive ΔY′ | Lamp/window in-step on/off changes |
|---|---|---|---|---|---|
| 17.5 | 20 | 0.2247..0.2996 | 67.547 | 0.377 | [['lamp', 0], ['window', 0]] |
| 18.5 | 20 | 1.6000..1.6000 | 53.107 | 0.118 | [['lamp', 0], ['window', 0]] |
| 19.5 | 20 | 1.6000..1.6000 | 56.455 | 0.066 | [['lamp', 0], ['window', 0]] |
| 21 | 20 | 1.6000..1.6000 | 60.106 | 0.080 | [['lamp', 0], ['window', 0]] |
| 5.5 | 20 | 1.5962..1.6000 | 62.139 | 0.131 | [['lamp', 0], ['window', 0]] |
| 6.5 | 20 | 0.0000..0.0000 | 133.424 | 0.334 | [['lamp', 0], ['window', 0]] |

Transition luminance is synchronous GL readPixels after the rendered hook, excluding DOM; screenshots from transition2 retain a coachmark because that boot loaded the earlier cleanup style. Night table uses the corrected cleanup. With timefreeze=0, actual hour drifts slightly within each 20-frame step; hourRange is retained. Image deltas include moving content and are not attributed solely to lamp flicker. Per-step mean deltas, sign/facade/park changes are in transitions-summary.json: [(17.5, None, 0, 0, 0), (18.5, -14.43967265682614, 0, 0, 0), (19.5, 3.3483656249123115, 0, 0, 0), (21, 3.6502490238717087, 0, 0, 0), (5.5, 2.0332037249428936, 0, 0, 0), (6.5, 71.28502642823874, 0, 0, 0)].

## Findings

No new defect promoted from the completed measurements. No CONFIRMED finding is claimed without a second fresh browser at the same URL/seed/pose. Known issues below remain known and are not counted as new; untested conditions are explicit. No speculative fix was applied.

| ID | Sev | Status | Title | Repro (URL + seed + viewport + pose/steps) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
|---|---|---|---|---|---|---|---|---|---|

Zero finding rows, therefore no per-finding fix or owner assignment. Suggested changes are unnecessary without a supported defect.

## Known items and limits

| Known item | Result / evidence limit |
|---|---|
| XB6FFUFU wet asphalt T3 | Not tested at T3; C5 T1 showers is context only, not a non-reproduction claim. |
| XB2aFUFU black openings / night balconies | No new candidate established in sampled T1/T0 park/street images; does not clear the specific shop/bay/window-column cases or prove correct balcony toning. See night images/luminance. |
| XB7FUFU N1 received shadow with gfx2=actors | Not tested: flag off, no real GPU. |
| E3bFFUFUFU sign fade/getShadow/vColor | No shader pageerror/console.error on default boots. Specific 90–110m sign fade and optional gfx2 leaf/street shaders not tested; no claim they are fixed. |
| FIX2FUFU ATM/hospital daytime contrast | Not tested: no dedicated sign ID/contrast ROI in this matrix. |
| G8cFUFU shop lamp shade | Not tested at its dedicated shop pose. |
| X0dFUFU late shader programs | No visible soft-lock observed after Start; program-arrival trace not collected, so known issue not cleared. |
| NIGHTFIX/WORLD1 open items | Reports absent; KNOWLEDGE entries read. Default cityx off does not test flag-on streaming, mall/HLOD or moving-rain/GPU gates. |
| ASSET1F C3/C4 flowers, ASSET1-A1 skin | Existing flower/LOD backlog and studio skin guard not retested quantitatively. No obvious bare-skin/clothing failure identified in available world photos; distant/occluded actors do not certify UV masks. |
| NPC4 pilot/expand limits | Human identity recognition, close hands/props, full far likeness and mobile/GPU acceptance remain untested; reports describe these as open/limited, never new QA2 defects. |

SwiftShader shading/precision may differ from hardware; lite assets only, gfx2/cityx off, no multiplayer/service authority, no GPU performance measurement. Name tags were inspected where visible; few close named NPCs and persistent onboarding in raw crowd shots constrain that check. Door/crossing review covers visible samples only. >30 simulated-second wall-stuck criterion was not met and is explicitly skipped. Five-step LOD sweep can miss short pops. No scene/physics/update function was replaced to force a pass. Only QA camera/UI/time hooks were used.

## Commands and exits

`commands.jsonl`, `commands-preflight.md`, server.log and per-mode logs retain command/result evidence. Preflight source/known-report reads and all five REQUIRES matches: exit 0; intentionally absent-file reads: exit 1/2. Initial inline Python wrapper/log/probe attempts had literal-backslash-n SyntaxError, exit 1 before browser/probe execution; corrected file-based helpers retained. `node --check /work/qa/qa2-sweep.mjs`: 0. Supplied sharp package resolution/API probe: 0 after correction. No dependency install.

| Command | Exit / result |
|---|---|
| `git tag noibo "$(git rev-list --max-parents=0 HEAD)"` | 0, local only |
| `node /opt/box/game-shot.mjs --name qa2-smoke-1 --path "/index.html?quality=lite&timefreeze=1&time=21&weather=clear" --shots 1 --out /work/evidence/qa2/smoke` | 0; smoke/boot-1.log and summary |
| `python3 -m http.server 8177 --bind 127.0.0.1` | long-running single static server; stopped after QA; request log retained |
| `node /work/qa/run.mjs primary node /work/qa/qa2-sweep.mjs primary` | 1 before browser: old sharp/lib/index.js missing; primary.log |
| `node /work/qa/run.mjs primary-run node /work/qa/qa2-sweep.mjs primary` | helper failed at first sharp metrics after NPC/crowd/LOD; TypeError native binding not callable; wrapper later returned 143, raw game data/closed-browser boot record retained |
| `node /work/qa/run.mjs night node /work/qa/qa2-sweep.mjs night` | running; night.log |
| `node /work/qa/run.mjs tier0 node /work/qa/qa2-sweep.mjs tier0` | 1 (helper metrics TypeError, game errors zero); tier0.log |
| `node /work/qa/run.mjs transition node /work/qa/qa2-sweep.mjs transition` | 1 (helper metrics TypeError, game errors zero); transition.log |
| `node /work/qa/run.mjs transition2 node /work/qa/qa2-sweep.mjs transition2` | 0; transition2.log |
| `node /work/qa/queue.mjs`; `node /work/qa/night-queue.mjs` | sequential orchestration; child exits in queue logs; no simultaneous browsers |
| `python3 /work/qa/analyse.py`; `python3 /work/qa/transition-summary.py`; `python3 /work/qa/build-report.py` | 0 on final generation; derived JSON/report only |
| Combined overlap / mesh-presence probes; gzip completed crowd JSON; copy final helpers into E/scripts | 0; combined-overlaps.json, mesh-presence.json, scripts/ |
| `git status --porcelain`; `git diff --name-only noibo HEAD`; report audit; `git add docs/qa/QA2_REPORT.md`; `git commit` | final validation logged in final-validation.txt; only report in diff, commits 0 |

Final script versions: `scripts/qa2-sweep.mjs`, run.mjs, queue.mjs, night-queue.mjs, analyse.py, transition-summary.py, build-report.py. Native evidence retained below the 250MB limit; raw large crowd JSON compressed. Log absence for */events.jsonl means zero events, not a lost file; boot eventCount confirms it. Report alone is committed.

STATUS: NO-GO: required lighting/transition matrix not yet complete
