# C2-P4: final performance and readiness handoff

**NOT READY.** Owner report, decision table, prerequisites and the 115-minute
PC/physical-phone playtest:
`C:/Users/Admin/hp-world-work/phaseC/DEMO_READY.md`.
Raw measurements, scripts and retained failed attempts:
`C:/Users/Admin/hp-world-work/phaseC/c2p4/` (`summary.json`, `validation.json`,
`EVIDENCE_INDEX.json`, `cleanup.json`). This supersedes the older P2 handoff.

Product measured: `06c48c80ec6ffc0d396bac80c18b0bfe6265c6f2`; runtime hashes
unchanged. All 180 baseline files match archive `92332dc5` and current dot3 code.
The certified Pages artifact at `3da70bec` has equivalent product source:
3,078 files / 1,381,000,865 bytes. Observed GLB audit 29/29 matches pinned Git
blobs; reconstructed Le Chan chunks are byte identical. Whole-site inventory
does not represent initial download.

Actual side.opera engine: 270 durable progressions after 15 warmup accounts,
PGlite memory, p50=0.991 ms/p95=1.225 ms, exit 0. Passes engine p95<2 ms;
this is not Supabase/HTTP latency or the old F5 story-adapter workload.

CPU lite: 24 serial runs, three OFF/ON/OFF/ON quartets per GPU, five views,
600 samples/view/run; actual quest initialization and module presence checked.
QA response-only OFF restores the dormant QUEST3_ON guard; ON bytes unchanged.

| Actual GPU / TIER | Mean ON-minus-OFF p95 | Hierarchical CI95 | Gate |
|---|---:|---:|---|
| Radeon 890M / 1 | +0.610 ms | [0.450,0.760]ms | Not certified |
| RTX 4060 Laptop / 1 | +0.770 ms | [0.573,0.997]ms | Not certified |

Upper bounds exceed the inherited +0.5 ms proxy gate. There are also 363
ERR_ABORTED records and one mismatched quartet/view per GPU. Intervals describe
observations, not an isolated causal quest regression. rAF-to-macrotask includes
scheduling delay. Bootstrap uses 2,000 replicates; only three independent
quartets and sorted frames limit inference.

GPU: one Chrome per GPU concurrently, A/B/A/B dot3/tonghop, five views,
lite/TIER 1 and full/TIER 3, fixed seed/time/clear weather. All 16 final runs exit 0
with zero JS/HTTP errors; eight tonghop runs retain ERR_ABORTED. Strict-network
validity is 8/16; no whole quartet is accepted without qualification. All 20
view comparisons remain descriptive: tonghop 56.75-60.15 FPS, frame p95
18.65-24.90 ms. Near 60 FPS does not establish spare GPU capacity; these shared-host
GPU runs cannot certify CPU costs. QA host failures and corrections are retained.
No product optimization or visual/population reduction was made; ON-only
profiles do not establish a causal hotspot.

Other evidence: 54 tour PNGs (zero JS/HTTP errors), 24 extra captures, VP8
1280x720 video 11.949s; contact sheets reviewed. Some automatic views have
foreground/tree obstruction, so no clean whole-map visual certification.
All four extras record the real keyboard walking lesson and three outdoor/two
indoor observations, but retain request cancellations. Disconnected moto-ride/
keys and catalog 58/planned 60 minutes do not certify a continuous course.
Independent lite/full diagnostics and cold landing exit 0. Landing body
1,057,857 bytes, 32 JS modules/120,269 bytes local gzip; no world/TIER yet.
Loopback figures do not certify phone/4G loading.

Read-only Supabase preflight 2026-10-28T00:58:35Z:13 pending migrations 196-204,
206-209; runtime rejects 196_erasure_audit.sql. Anonymous/Google enabled,
manual linking unconfirmed. No cloud migration, Auth batch or 1,200-bot workload:
usersCreated=0, botRuns=0, no accepted CCU. D14b requires genuine staging Auth
tokens, loadTest=true and nonproduction mode; production must reject load bots.
Role 26/PostgreSQL 60 are connection limits, not measured capacity. Check managed
Supavisor sizing before raising the pool.

DEMO_READY incorporates C2-A/B/C and later FINAL-REG1/OV10-A2/OV9-C results,
including completed local gates/GROUP/journeys. It distinguishes those from
missing performance/opening evidence and includes owner actions for Auth,
pool/S3/voice/operations, legal/asset rights, chapters 4-6 and V13/V14 audition.

Owned browsers/workers/servers closed; both GPU locks released;
ports 10260-10279 clear; previous slot override 1 preserved. No push, release,
deployment or secrets in this commit. Final raw/script/image hashes are indexed.

STATUS: not-ready (Supabase load blocked; CPU/GPU not certified; onboarding, rights/legal and live operations remain open)
