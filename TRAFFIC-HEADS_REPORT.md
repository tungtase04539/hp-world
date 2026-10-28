# TRAFFIC-HEADS report

Date: 2026-10-29

Implemented the traffic signal head correction in `js/traffic_signals.js`, wired by `js/world.js`, with inbound-arm filtering in `js/roadnet.js`.

- Both vehicle heads on each pole read one `signalPhase()` result and are written together. The lower vehicle head no longer shows pedestrian state.
- Pedestrian signal is a separate two-cell geometric figure box at 1.85 m, rotated across the approach toward the crossing. Its late-phase blink follows the available pedestrian transition state.
- Countdown uses a shared 0–9 seven-segment atlas and forecasts the next vehicle transition by querying the existing phase function at 0.5 s steps, with binary refinement, 150 s bound, per-junction cache and monotone smoothing.
- One-way outbound-only arms are excluded before signal candidates are emitted. Inbound arms remain eligible.
- The existing `traffic_signal_poles` and `traffic_signal_lamps` InstancedMesh names are retained. LITE hides the pedestrian figure beyond 120 m; vehicle lamps and countdown remain active at night.

Validation:

- `node --import ./tests/net/register.mjs --test tests/net/traffic_heads.test.mjs`: 4/4. The real network produced 67 poles; 200 seeded times checked 13,400 pole states. Tests cover equal vehicle colors, crossing orientation, inbound filtering, countdown accuracy, cache rate, smoothing, custom phase lengths, LITE visibility and shader/material invariants.
- `node --import ./tests/net/register.mjs --test tests/net/traffic16_sim.test.mjs tests/traffic16.test.mjs tests/net/traffic_heads.test.mjs`: 23/23, including the ten-minute real network simulation (0 stalled over 150 s, 0 wrong side, 0 wrong way, 0 overlap).
- Chrome real GPU through `node tools/qa/gpulock.mjs run -- node tools/qa/shoot.mjs` on port 17040, AMD Radeon 890M/TIER1: WebGL2 booted in 10.7 s, 4 views captured, no signal-module JS exceptions. Source-only HTTP still reports existing missing asset/404 noise for `flowerbed_a.glb` and `lechan.glb`; this is unrelated to signal heads. Captures: `C:/Users/Admin/AppData/Local/Temp/traffic-heads-shots/` (`j1_day.png`, `j1_night.png`, `j2_day.png`, `j3_night.png`).

Known limitation: the source-only Chrome run cannot certify final asset-complete visual framing because this worktree does not contain the ignored GLB files. The signal unit and network tests are asset-independent.

Performance smoke (Chrome real GPU via gpulock, Radeon 890M/TIER2, auto quality, port 17040): five standard views measured 60.1–60.4 FPS, frame p95 18.4–19.4 ms, traffic update 0.84–1.51 ms. This is a single smoke run, not an A/B certification; host CPU was 19.9–30.7% before launch. The run also had the same source-only 404 asset noise and therefore exited with the existing diagnostic error policy.

STATUS: GO
