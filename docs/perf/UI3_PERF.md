# UI3-PERF — idle-machine evidence pending

Baseline: `c99e43901a804087fc96945680fae785e3615d30`; UI3 product: `08531dd763f813e7e29cd736ea144fc9850d38f0`.

This u3-perf attempt did not launch Chrome. The C2 preflight rejected five host windows: CPU exceeded 10%, and three repeated process audits found a separate oa_codex.mjs job for UI3-PERF.md (PID30688). No frame/FPS/CI95 result or product optimization is certified. No product code, visuals, thresholds or existing tests changed.

External report: [UI3-PERF_REPORT.md](C:/Users/Admin/hp-world-work/phaseD/ui3/UI3-PERF_REPORT.md). Raw: `C:/Users/Admin/hp-world-work/phaseD/ui3/u3-perf/` (`host.jsonl`, rejected smoke/preflight JSON, source-inventory.json, summary.json). The source-size inventory is not actual downloaded payload.

QA additions: `tools/qa/ui3_perf{,_host,_stats,_inventory,_summarize}.mjs`, `tests/ui3_perf.test.mjs`. Host ownership, complete-quartet bootstrap, nearest-rank p95, CDP normalization and full-matrix acceptance tests:5/5. Synthetic acceptance fixtures verify that absent data, an imposed regression and scene drift cannot pass. Browser execution remains unvalidated because preflight blocked it. Complete acceptance needs three OFF/ON/OFF/ON quartets on each GPU/TIER/viewport, clean network and matched scenes, HUD-specific DOM attribution, real day/night screenshots and any required optimization/retest.

STATUS: NO-GO: no eligible idle-machine GPU measurements; concurrent automation and CPU load.
