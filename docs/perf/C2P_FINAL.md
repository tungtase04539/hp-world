# C2-P: final performance handoff

The owner-facing report is outside this checkout:
`C:/Users/Admin/hp-world-work/phaseC/DEMO_READY.md`.
Raw evidence, reproducible scripts and failed attempts are in
`C:/Users/Admin/hp-world-work/phaseC/c2p2/`.

Measured runtime: `d00bf2f4`, equivalent to `f2660759` for runtime files
(the latter changes only KNOWLEDGE.md). Evidence records source hashes and
both revisions. No product settings, visual quality or populations were reduced.

CPU lite uses three serial OFF/ON/OFF/ON quartets per GPU, five views and
600 samples per view. Host prechecks require three consecutive samples <=10%
and reject external tests/Chrome. The rAF-to-macrotask method includes scheduling
delay and is not pure CPU busy time. Hierarchical bootstrap CI95 (2,000 replicates,
seed314159) gives mean ON-minus-OFF p95:

| GPU / TIER | Delta ms | CI95 ms | Proxy gate |
|---|---:|---:|---|
| Radeon 890M / 1 | +0.193 | [-1.383, +1.527] | Not certified |
| RTX 4060 Laptop / 1 | -0.743 | [-2.637, +1.160] | Not certified |

All 24 CPU runs completed without JS errors or external-after blockers.
Intervals are too wide to certify the +0.5ms gate; they do not establish a
quest regression. Sorted samples and only three independent quartets limit
confidence. Do not optimize or reduce quality based on an inferred regression.

GPU comparison uses one Chrome per GPU, iGPU and dGPU concurrently, lite/full,
five views, seed314159, clear weather and A/B/A/B dot3/tonghop order. Render
uses server=off and cannot certify online CCU. All eight lite runs were clean.
New external workloads appeared at15:17:56 UTC during full measurements;
affected runs must be retained and excluded. Consult the final report and
summary.json for full retake availability and validity, rather than accepting
an exit0 alone. FPS capped near60 does not establish spare GPU capacity.

Actual side.opera quest engine observations: 270 durable progressions after
15 warmup accounts, PGlite memory, p50=1.319ms, p95=3.273ms. This is a different
workload from the old F5 story-event runner and is not Supabase/HTTP latency.

The real Supabase runtime preflight still rejects missing196_erasure_audit.sql.
No cloud migration, Auth-user batch or1200-bot OFF/ON load was performed;
there is no accepted Supabase CCU. D14b requires real staging Auth credentials
and loadTest=true, while production must reject load bots. Pool default12 and
maximum24 are configuration bounds, not measured production sizing.

DEMO_READY includes the C2-C decision table updated with later C2/GATE/OV3/G3
evidence, known blockers, owner prerequisites and a90–120minute PC/phone playtest.
Production GROUP503, live SFU, TOUR duration/matrix, full onboarding,
Auth/operations and legal/source rights remain distinct acceptance gates.
No push, release or deployment is authorized by this report.

Final outcome: **NOT READY**. Full retake, new horizon/interior/intro captures,
video and final diagnostics were not completed. External suites overlapped
full from15:17:56 UTC; after nearly58minutes only a live interactive user
Chrome remained. Its parent was alive and it was neither headless nor an
automation/temporary Playwright session. C2-P did not close that user session.
No contaminated full average is accepted. `resume.sh` can finish the missing
work on unchanged source when the owner provides an exclusive window.

Final Supabase recheck16:15:44 UTC still requires196. Source verification checks
180baseline files, matching archive92332dc5 and current dot3b1857c5c runtime.
All measured JS hashes remain unchanged. Own workers/Chrome/servers are closed,
GPU reservation released, ports10260-10279 clear; the pre-existing slot override1
and the outside user browser were preserved. See cleanup.json and the evidence
SHA256 manifest. This handoff reports missing evidence explicitly and does not
claim that the complete measurement request was achieved.
