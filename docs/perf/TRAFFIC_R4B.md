# TRAFFIC-R4B — 2026-10-29

Verdict: **NO-GO**. This branch does not satisfy R3_SPEC §5. No push or deployment was performed.

Traffic logic was frozen at `97897a01`, followed by the display-only countdown correction at `9cee60a2`. The candidate keeps density 0.5, unchanged server/generated mapdata, original stall fixtures and the 60 s progress threshold.

Implemented and regression-checked: committed compound-box continuations with final-lane storage; actual `grantAt` ordering and replan completion checks; swept U-turn follower guarding; continuous safety observation; conflict-table D3 beside the earlier proxy; cached lane geometry/idle-pose optimization; legible driver-facing countdown glyphs. Individual commits contain their relevant regression results in KNOWLEDGE.md.

Acceptance uses fresh measurements for live@0.5 with the same changed observer, never the older R3A metric JSON. The 15-minute matrix covers all three clusters × T3/T1 × three seeds × two trees. D7 covers central T3/T1 × three seeds × two trees for 30 minutes. Hash checks certify the 24 final JSON files against current logic/observer source and the unchanged baseline copy.

| Gate | Result |
|---|---|
| Congestion vs live, per mean and seed | Fail: Cầu Đất, central held-green, some waits/recoveries/throughput |
| D7 central T1 | Fail: seed 2 retention falls 109.0% → 12.2% |
| D9 continuous | Pass in measured scope: 540,000 candidate steps, zero overlap/wrong-way/red/uncontrolled entries |
| Heads/countdown/pedestrian display | Pass in day/night captures and two complete 4 Hz cycle observations |
| Full traffic suite | 67 pass / 2 fail; both unchanged cumulative progress >60 s stall cases |
| CPU mean central / ĐBP / Cầu Đất | 1.322× / 1.224× / 1.432× live; all fail ≤1.2× |
| Sim median wall, three interleaved pairs | 20.890 → 36.584 s = 1.751×; fail |
| Chrome TIER 2 FPS/p95 | Within the measured two-pair noise against ea3e845a |
| D3 exact actual realized live chain | Not fully certified; table observer reconstructs future internal continuations |

Chrome ran through `tools/qa/gpulock.mjs` on the RTX 4060, with tier/GPU logged. Eighteen final traffic images and all 27 tour images were opened for review. Water BFS reaches all five destinations. The final Python HTTP diagnostic on an external source copy with pinned assets exits 0 with zero JS errors. Earlier sparse-checkout/missing-asset failures remain in separate logs; source and pinned asset hashes are recorded in `hydrated-http-manifest.json`.

Full report: `C:/Users/Admin/hp-world-work/phaseD/traffic/TRAFFIC-R4B_REPORT.md`.

Evidence: `C:/Users/Admin/hp-world-work/traffic-r4b-out/`, especially `comparison.json`, `evidence-audit.json`, `validation-manifest.json`, `cpu-manifest.json`, `all-tests-post-digits.log`, `browser-digits/`, `digits-checks/` and `visual-review.md`.

Remaining work: resolve Cầu Đất chain heads and central held-green regressions; pass the two original stall cases; meet every metric/seed and CPU gate; certify exact realized-chain D3 on live. Zero observed D9 violations does not waive those shipping requirements.
