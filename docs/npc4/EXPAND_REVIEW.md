# B4 — occupational NPC expansion and QA integration

Eight Meshy bases now feed forty occupational roles and 160 candidate presets.
P7 is an elderly woman; P8 is a teenage girl. Age/gender choices live in presets,
story characters keep fixed identities, and ambient models reserve different head
geometry from story models. Source rigs and retextures remain outside the code branch.

Enable locally with `?qa=1&npc4=1&quest3=1`. No production flag was enabled.
NPC IDs, quest givers, targets and rewards remain unchanged. The server still checks
schedule, presence, feature gates and task completion; ambient speech cannot award anything.

The controller shares total pedestrian slots across named and ambient actors:
24/56/112/176 by TIER. It suppresses the legacy walking traffic and the two static
human batches while enabled. Riders remain in vehicle traffic and are reported separately.
Near uses imported skinning with a kit fallback; medium is one 971-triangle instanced
batch, far is one two-triangle batch with an eight-direction/two-pose atlas. Mixers sample at 30 Hz, medium pose
phase at 12 Hz; AI runs at 5/1/0.2 Hz by range and offscreen mixers do not run.
Safe reservations reject footprints, water, carriageways, railway corridors and quest desks.
Workers have individual loops, local commute/yield patches and staggered animation phases.

`hp:npc4-speech` and `gamehooks` event `npcVoice` carry clip name, bilingual text,
priority, situation and position. See `content/npc4/voice_manifest.json`. B3 core audio from commit `816c2193` is reused behind local `audioPilot=1`: greetings match age/sex profiles and recorded bilingual cues. Ambient toast switches to the actual recorded greeting. Named dialogue gets a separate short recorded introduction; story text remains its own content. The 80 custom occupational lines remain text/future clip IDs. No additional TTS charge.

Meshy spent **156/300 additional credits**, images **USD0.09096/4**, zero unresolved
reservations. Eight concepts used the approved A2 Sunburst medium API pipeline.
96 appearance GLBs validate with zero errors/warnings. All 112 runtime file paths
(base aliases plus appearance variants, full/lite) are in local assets-storage commit
`f61725749d67c352b62bc02e674064be9f69eaac`; it has not been pushed. `js/assets.js`
pins that SHA and the shared Pages/check_assets inventory reads the optional N4 catalog.
Code branches contain no heavy GLB or sound.

Regenerate in order: `expand_prepare.mjs`, the image command from the pilot README
with `--tag-prefix npc4_expand_ --local-cap-usd 4`, `expand_pipeline.mjs`,
`expand_motions.mjs`, `expand_carry.mjs`, `expand_motion_assets.mjs`, `expand_carry_assets.mjs`, `expand_catalog.mjs`, `expand_variants.mjs`. Only call
`expand_store.mjs` to make a new local asset commit when runtime files change.
Paid tasks resume by receipt/tag; never duplicate an uncertain POST.

QA commands are shell files: `expand_qa.sh dgpu full`, `expand_qa.sh igpu lite`,
`expand_diag.sh`, `expand_endurance.sh`. Each owns the GPU lock, uses ports8194–8197,
and closes its Chrome/server in finally. Evidence is under
`C:/Users/Admin/hp-world-work/npc4/expand/`; the final contact sheet is
`C:/Users/Admin/hp-world-work/npc4/expand_contact.jpg`.

Limits: candidate presets still need five-person blind recognition; local commute
stays around a work anchor; medium geometry and far silhouette do not preserve every
Meshy face or prop. The eight-direction/two-pose far atlas is locally drawn, rather than baked from Meshy. These are
explicit QA-stage limitations, not approval to enable production. Read
`EXPAND_REPORT.json` for measured evidence and current acceptance status.

Self-review and fixes: certified complete activity routes against rail/road corridors and all reservations; added P3 Walk, P7 Exercise, P8 StudentWalk and P2 Carry; fixed hand prop placement, hairline variation and sex-balanced role candidates. The GPU queue polling option preserves lock ownership/stale guards. Audio tests run without the browser DOM shim, whose minimal document omits audio event APIs.

Final evidence: full/lite diag 0 JavaScript errors; 17 N4 tests + 10 audio tests pass; server quest subset 21 pass and contract subset 4 pass. Syntax checks cover 47 JS/MJS files. A 602047 ms three-district TIER2 endurance run passed: post-warm heap growth 193523 bytes, texture range 139–143. Final actual audio probe on TIER1 observed decoded PCM and six nonempty subtitle cues (seven cue events), with audible hp_voice_043/P7, hp_voice_035/P8 and hp_voice_042/P3 through the real npcVoice hook, no JavaScript errors. GPU photos use TIER3 RTX4060 and TIER1 Radeon890M; raw OFF/ON/OFF/ON frames retain __hp.tier/__hp.gpu. Machine is shared, so paired deltas and host CPU load are reported rather than attributing every frame difference to N4. Photo review prompted a camera correction at market to avoid a foreground flag.

Pages + wave7: 70 pass, 1 skip (sparse facade audit fixture). Tests run with deployment blocked; no server code changes. P7/P8 paid downloads retain GLBs and receipts; unused duplicate OBJ/FBX/STL/USDZ exports were removed to keep drive C above 45 GiB.

Final contact sheet was viewed on both GPUs. Screenshot runs: eight views each, matching visual source hash, zero JS/model/invariant errors. Frame p95 ranges are 3.5–8.9 ms on TIER3/full and 6.6–12.0 ms on TIER1/lite, uncapped rAF; measured N4 CPU p95 stays at or below 0.8 ms. These are shared-machine QA measurements, not mobile/TIER0 hardware acceptance. All owned QA sessions close their server and Chrome.
