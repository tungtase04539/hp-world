# B1 N1 integration verification — 24/10/2026

Code baseline: `8a772a0479345bbdc25a7a4a048709ddd6bfbf43`, branch `n1int`.
Asset commit (local only): `d9ff84d30fbb142d4557a07ae5f148bcb1156f61` on `assets-storage`.
No push, deployment or production flag changes. No paid generation calls.

## Behavior and review

The local player uses the polished N1 male/female model. The first entry asks for a choice; the ⚙ character dialog changes it later. The browser stores `hp3d.appearance.v1`; the server stores constrained `characters.n1_gender`. Real WebSocket/DB tests cover self LOOK, an observing client, persistence, reconnect and invalid/spoofed inputs.

Movement uses actual displacement after collision resolution. Idle/Walk/Run hysteresis respects the existing 3/7 m/s speeds, including releasing Shift while continuing to walk. Clip fades last 220 ms. SitDown/Sit/Stand and Wave are connected; Phone has a state hook but there is no phone application in the current game. Collider and physics constants stay unchanged.

Existing procedural roleplay outfits, held props and gestures without Meshy clips retain their original representation while active. Distant players and the existing network vehicle/rider representation remain procedural. This preserves those features without claiming new retargeted clips or N1 costume assets.

Self-review found and fixed hidden roleplay geometry, overwritten clothing bits, expired remote gestures replaying on approach, a duplicate loading fallback, unwanted landmark preloads in Node network tests, the Run→Walk hysteresis boundary, repeated same-gender requests resolving `ready` too early, and inaccurate LOD status after a failed load. Unit tests cover independent cloned skeletons/shared resources, stale asynchronous results, seat transitions, compatibility states and failed LOD retention.

## GPU evidence

Evidence is outside Git: `C:/Users/Admin/hp-world-work/char/n1int_shots/`.

Accepted core records are `dgpu_full_n1int.json` and `igpu_lite_n1int.json`. Both have `errors: []`, diagnostic exit code 0, browser disconnected and HTTP server stopped. Earlier `*_followup.json` records are superseded: their Sit assertion ran during the valid SitDown transition; the final runner waits for Sit before asserting.

- Full: `__hp.tier=3`, NVIDIA GeForce RTX 4060 Laptop, ANGLE D3D11.
- Lite: `__hp.tier=1`, AMD Radeon 890M, ANGLE D3D11.
- State screenshots: `*_Idle/Walk/Run/Wave/Phone/Sit.png`; both male/female have verified clip names, valid textures, grounded feet and recognizable limb motion. Close full Walk/Run, lite Walk/Wave and both crowded remote scenes were inspected visually.
- Real remote rendering: 20/50 actors enter the actual remote-avatar module with mixed gender. Full draws 20/50 N1 (22/52 avatar draw calls); lite retains the existing cap40 and draws 20/40 N1 (22/42 calls). Ring and shadow batches account for the other two calls.
- UI records `*_ui.json` and screenshots `*_first_choice`, `*_settings_female`, `*_local_idle/walk/run` exercise the real player and keyboard rather than only a preview actor. The iGPU record also verifies Run→Walk and reload restoration. `igpu_ui.json` separately records the first-entry gate and reload selection test.
- `igpu_lite_player_motion.mp4`: actual keyboard-driven player, 119 captured frames over4.06s, encoded with CPU libx264. Screencast frames90 and the matching Run screenshot were inspected, as were the settings and close state images. The video runner has no JS errors and confirms browser/server teardown. Supplemental dGPU UI/remote A/B queues were stopped before acquiring the occupied GPU; mandatory full state/crowd diagnostics and the alternating individual-rig benchmark were already complete.

## Alternating crowd measurements

Each cell averages two observations in legacy→N1→legacy→N1 order, in the real city with identical tier/camera/count. This comparison replaces individual procedural rigs with N1; it is distinct from the instanced network baseline measured separately by `--remote-only`.

| GPU/tier | Actors | Frame p50 old→N1 (ms) | Animation CPU mean old→N1 (ms) | N1 animation CPU p95 (ms) |
|---|---:|---:|---:|---:|
| RTX4060 / 3 | 20 | 16.60→16.70 | 0.135→0.287 | 0.95 |
| RTX4060 / 3 | 50 | 16.60→16.45 | 0.295→0.486 | 1.50 |
| Radeon890M / 1 | 20 | 16.65→16.70 | 0.158→0.189 | 0.65 |
| Radeon890M / 1 | 50 | 16.60→16.80 | 0.302→0.320 | 1.30 |

Animation CPU includes `animate` and mixer ticking; it excludes skeleton matrix propagation and GPU upload/render work. Frame results are refresh-limited around60Hz, not maximum throughput or evidence of a speedup. N1 uses exactly two active skinned geometries and two base-color texture objects across20/50 mixed-sex actors; skeletons and bone textures are independent. Full scene triangle/call counters include changing background traffic and shadow passes, so they are recorded in JSON without attributing all variation to N1.

An additional true network-renderer A/B on Radeon890M/tier1 serves the exact baseline remote module from Git (no runtime production flag) and alternates baseline→N1→baseline→N1. At20 actors, p50 is16.60→16.75ms, avatar calls3→22, remote CPU EMA about0.042→0.485ms. At50 actors, the existing cap40 applies: p50 is16.70→16.60ms, calls3→42, CPU about0.066→0.867ms. N1 deliberately adds one near-body draw call per visible actor; geometry/texture sharing reduces storage rather than making skinning instanced. Far actors retain the original instanced route. Full-tier remote after-state is measured above; no full-tier instanced A/B result is claimed. Accepted supplemental record: `igpu_lite_n1int_remote_ab.json`, errors[], diag0 and closed browser/server.

## CPU checks

- Changed JavaScript syntax checks pass; asset inventory has all20 original/lite pairs.
- `tests/pages` + `wave7_*`: 69 pass, 1 skip, 0 fail both before and after committing the implementation (final run39.6s).
- Full network suite: 394/394 pass; the subsequently added async-rig test also passes.
- New server N1 tests: 3 unit + 1 real WebSocket/DB integration pass.
- Full server run: 577 tests, 573 pass, 3 fail, 1 skip. Two failures were stale assertions for the deliberately extended appearance/protocol contract; after updating those assertions, all35 tests in the affected files pass. The remaining SO-9 failure is in unchanged `server/ops/sua-docker.ps1` (owner-window handling), outside this package.
- `check_herokit`: 718/718; `waterbfs`: all destinations reachable. The sparse worktree initially omitted the committed `audit/herokit_keep_v1.json`; restoring that input fixed diagnostic preflight without changing generated city data.

## Reproduction

Run shell commands from this worktree: `bash tools/char/n1int_qa.sh igpu` / `dgpu`, `igpu-remote` / `dgpu-remote`, and `bash tools/char/n1int_ui.sh igpu` / `dgpu`. Each path holds the corresponding `gpulock` lease, uses an ephemeral loopback HTTP port (rejects9100/9101) and closes owned Chrome/server in `finally`. Existing GPU users are never interrupted or bypassed. Keep disk free space above45GB.
