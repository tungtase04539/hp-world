TRSIG uses the real R=1600 road network and the unchanged traffic observer. Set `OUT` to the job's evidence directory and create the deadline helper specified by the task there. Keep its detached base checkout at `$OUT/basewt` until all comparisons finish.

```sh
node --test tests/net/trsig_signals.test.mjs
node --import ./tests/net/register.mjs --test tests/net/trsig_signals.test.mjs
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT" --jobs 4
node tools/qa/gpulock.mjs run -- node tools/qa/trsig/gpu_gates.mjs
node tools/qa/trsig/scene_audit.mjs "$OUT"
```

`base_junctions.json` is the pinned dispatch baseline. Plans retain their complete timing, phase and corridor fields; arm references are serialized to stable metadata because the original arm/node objects are cyclic. Only arm direction/origin context is rounded to ten decimal places to avoid ARM/libm one-ulp differences; timing and arm assignment remain exact. The Node tests compare every other junction's signal, zebra and canonical plan against that snapshot.

The GPU runner uses ephemeral loopback ports, one GPU lease, serial browsers, and local pinned Git asset objects with lazy fetch disabled. `shots.mjs` inserts an observation immediately before `freezeStatic`, so merging cannot hide the six baseline decorative lamp spheres. It keeps the production file unchanged and records its hash. Original screenshots, tier/GPU metadata, the four contact sheets, scene inventories and diagnostic logs remain in `OUT`.

The ray audit tests only the pole housing tree. It records visibility for every inbound lane, both driver heights, both figures, all three vehicle aspects and both heads. At every driver pose at least one own vehicle head must remain visible; incidental repeater occlusions are reported separately. Pedestrian visibility must reach 80% at each of the three opposite-kerb poses. It does not certify visibility through city trees, buildings or moving vehicles.

TRSIGFU supports targeted jam matrices without changing the observer:

```sh
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT" --centers '-5,72;0,0' --tiers 1 --seeds 1,2,3 --minutes 15,30 --junctions --jobs 2
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT/far" --centers '260,450' --tiers 3 --seeds 4,5 --minutes 15,30 --jobs 2
```

Each output directory needs its own `deadline.mjs`. Opera (`0,0`) retains the 15-minute D5 comparison. Other centres use the requested durations. Saved cells must match centre, tier, seed, duration and source hashes; `--junctions` additionally requires spatial diagnostics. Observer acceptance failures remain recorded even when the matched base/final comparison passes.

`shots.mjs` keeps the original 56 frames and adds four `driver-near` frames, 12 m upstream of the actual J(357.5,-261.1) stop stripe, in the approaching lane. It disables the pointer coach before boot and explicitly calls `resident.coach.setEnabled(false)` after Start; the separate resident lesson card is paused through its existing Later control. Each boot records the coach state. `shots_regression.mjs` executes the actual runner with Node page/server boundaries and real roadnet/THREE camera calculations. The regression is part of `tests/net/trsig_signals.test.mjs`; it launches no browser.

The TRSIGFU Git baseline is the pinned post-TRSIG dispatch tree, `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. An `OWNER_SIGNALS=[]` diagnostic is a controlled input ablation, not a substitute Git baseline. Do not label its values as BASE.

CITYX's unchanged traffic generator clones array dependencies and drops non-enumerable `OSM_SIGNALS.owner`. Its sidecar therefore retains 26 core signal junctions while direct runtime callers have 29. Future CITYX integration must pass `OWNER_SIGNALS` explicitly through the generator and its independent oracle, and include it in the cell input hash; this follow-up only regenerates the existing sidecar contract.
