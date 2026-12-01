# Static prop clearance

CPU/CI regression (no browser, network, or assets required):

```sh
node --test tests/fixlamps.test.mjs
```

Full scene audit on the project QA machine:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/fixlamps.sh
node tools/qa/gpulock.mjs run --gpu igpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/fixlamps_lite.sh
python tools/qa/fixlamps_contact.py
```

The shell owns ports 10082 (baseline) and 10083 (working tree), holds one
GPU reservation across the batch, closes each Chrome instance, and closes both
servers on exit. `FIXLAMPS_RESUME=1` reuses the saved baseline views. Do not use
that option after changing the baseline commit or view selection.
The baseline defaults to `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481`, the original
buggy checkout, and can be changed with `FIXLAMPS_BASELINE`. Keep that revision
available locally when reproducing the visual comparison.
The companion lite batch uses ports 10084/10085, performs the strict iGPU audit,
and verifies the specific decorative-string variants in the baseline scene.
The main batch defaults to a lite tour (the six comparison pairs stay full).
Set `FIXLAMPS_TOUR_QUALITY=full` for the more expensive full raycast tour.
`fixlamps_scan.sh` reruns only the strict final scan on 10086; with
`FIXLAMPS_SCAN_PHASE=lite` it uses 10087. `fixlamps_tour.sh` runs only the lite
tour on 10088.

For a CI browser job, serve a complete checkout with `fixlamps_server.py`, then
run `node tools/fixlamps_check.mjs --port 10083 --strict --software --out <dir>`.
Install `tools/qa` dependencies first. The existing launcher supports
`CHROME_PATH` and `PW_PATH`. Software rendering is for assertions, not GPU
performance measurements. The QA machine's sparse checkout uses existing local
release assets; a portable browser CI job must provide its own complete assets.

The server captures source origins and scans the original scene before static
batching and instance culling. This instrumentation does not ship in the game.
JSON/CSV include all inspected supports/LOD instances and all tree records.
The scanner distinguishes explicit designed medians from carriageway violations,
uses shader-selected variants and green-plant deformation, and checks low solid
geometry rather than road paint or overhead canopies/arms. Grounding deviations
over 12 cm are reported for ground props. Geometry probing is sampled, so it is
a regression gate rather than an exact mesh-volume collision solver.

`fixlamps_toggle.mjs` selectively disables furniture variant 4 and glow variant 3
in `__hp.scene` to confirm the decorative-string source while retaining other
street lights. `fixlamps_contact.py` makes the six-view before/after review sheet.
All generated screenshots, CSV, JSON and logs stay outside the repository.
