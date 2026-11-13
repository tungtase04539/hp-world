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
