# RS2 wire decoder

`js/gfx/cityx/wire.js` is an unimported, opt-in ES module for a future RS6a
worker hook. Ring settings and existing game/worker entry points stay at the
pinned base. It has no imports, host APIs, network access or evaluation effects.

```js
const result = decodeCityxWire(main, {full, impl: 'auto', bounds: true});
// result: {packed, main, full, transfer, bounds, stats}
postMessage(result, result.transfer);
```

The version is `hp.gfx.cityx.wire/1`. `hasNativeBase64()` reports whether
`Uint8Array.fromBase64` exists. `base64Bytes(text, {impl})` accepts `auto`,
`native`, or `lut`. Auto selects native when available; native explicitly
throws when unavailable. The LUT has 256 entries. Both reject whitespace,
URL-safe characters, partial quartets and misplaced padding; loose tail bits
such as `AB==` are accepted, matching the reference. `unshuffle(bytes, type,
size)` returns a fresh typed array at byte offset zero and preserves every bit.
The seven reference types are Float32, signed/unsigned 8-, 16- and 32-bit arrays.

Every buffer dictionary row, including unused rows, is validated and decoded
once. A descriptor becomes `{...otherKeys, type, size, array}` with `data` and
`codec` removed. Tuple divisibility and finite-number constraints are deliberately
left to the schema validator, as in `decodeCityxDocument`. Packing failures keep
the reference's `packing:` messages. Entry references are re-visited and active
cycles rejected; face references return the original shared face table.

Main and FULL reuse the same decoded base descriptors, arrays and face tables.
All shared objects are read-only by contract, without a freeze or copy. An edit
through one alias affects the others. Each distinct buffer dictionary row has
one transfer buffer, including decoded but unused rows. Transfer detaches the
sender's arrays; `structuredClone(result, {transfer: result.transfer})` preserves
bytes and aliases at the receiver. Do not transfer a result a second time.

Non-packed input returns exactly `{packed: false, main: input}`. No traversal,
conversion, FULL evaluation or transfer list is added for that case.

Bounds keys are JSON pointers into the returned trees, starting at `/main` or
`/full`, and point to the object owning `position` or `positions`. A size-three
Float32 descriptor produces `{min,max,center,radius}`. The box center and maximum
squared vertex distance follow three r186 exactly, including empty arrays and
signed zero. The legacy worker uses the AABB half diagonal, which can be larger.
Objects with other position formats appear in `stats.boundsSkipped`. Bounds can
be disabled. If both names occur, `positions` is visited last and supplies the
owner's bound. Stats count dictionary buffers, actual decodes, entries, faces and
allocated bytes; `stats.ms` separates base64, unshuffle, tree expansion and bounds.

The future RS6a integration should check `packed`, adopt both returned trees,
consume bounds, transfer the listed buffers, and retain shared base data until
FULL consumers finish. RS6a still owns cancellation, schema selection, face and
surface tables, runtime adoption and ownership/lifetime policies. This change
contains only the design hook.

The CPU bench is import-safe and exports `compareWire(referenceTree, wireTree)`.
It checks metadata, every descriptor byte and shared reference identity, returning
the first JSON pointer and differing byte offset. Run its CLI at the repo root:

```sh
node tools/gfx/rs2_wire_bench.mjs --census --out "$OUT/run"
node tools/gfx/rs2_wire_bench.mjs --verify --corpus "$OUT/run/corpus.json" --out "$OUT/run"
node tools/gfx/rs2_wire_bench.mjs --time --corpus "$OUT/run/corpus.json" --out "$OUT/run" --runs 5
node tools/gfx/rs2_wire_bench.mjs --chrome --corpus "$OUT/run/corpus.json" --out "$OUT/run"
node tools/gfx/rs2_wire_bench.mjs --render --out "$OUT/run"
```

Census checks raw compressed hashes against the pinned ring indexes and RB1
input list, excludes mismatches and keeps legacy RB1 samples as passthrough.
Some empty ring A cells have no FULL sidecar; absence is indexed and valid.
Ring B candidates are limited to the authorized jobs-out pattern and included
only after matching their index. All benchmark invocations recheck payload hashes.
Full corpus paths and samples remain in the external evidence directory.

Node timings use one warm-up and five measured runs per cell. REF includes the
reference decoder and a base64-to-typed conversion for each distinct descriptor.
WIRE includes bounds. Clone is a transfer-based receiver proxy. Browser timing
uses a real module worker, loopback port zero, fetch, DecompressionStream and
JSON.parse. The independent reference-atob port includes dictionary unshuffle,
reference base64 re-encoding and the legacy atob/charCodeAt conversion; FULL
decodes its base again. The main thread times transfer-cloning WIRE and ordinary
cloning the original reference descriptor trees (`refShape`, with base64 strings),
so the latter measures the no-fix JSON shape. It does not include three.js setup,
geometry packing, upload or rendering. Fetch is reported separately from
`worker_total_*`, which sums gunzip, parse and decode. Per-array SHA checks are
outside timed regions and cover the entire corpus in Chrome, including cells
outside its timing subset. Timing uses the 20 largest inflated main+FULL payloads
plus the ten named RB1 ring samples; duplicates are measured once.

All numbers describe **Apple M5 Ultra CPU, not phone, not laptop**. The detailed
tables, native availability and the ≤25 ms verdict are generated from the run
JSON below and duplicated in `docs/RWIRE_REPORT.md`.

Transfer MiB counts unique decoded dictionary buffers (1 MiB = 1,048,576 bytes).
Residual JSON KiB measures main+FULL JSON with typed views replaced by byte-length
markers; it includes descriptors, plans and faces, and excludes typed payload bytes,
transfer lists, stats and bounds. One KiB is 1,024 bytes.

<!-- RS2_MEASUREMENTS -->
## Local CPU measurements

Label: **Apple M5 Ultra CPU, not phone, not laptop**. One warm-up plus five measured runs. Node covers all 594 rows; Chrome times the 20 largest inflated main+FULL rows plus ten named RB1 ring rows (28 unique rows). SHA verification covers all 594 rows in both LUT and Chrome native. Node v24.22.2 has no native base64 API; `node --js-base64` is unsupported. Native Node columns are explicitly unavailable.

`RS2_K2: PASS 594/594` — no byte or metadata differences, and no first differing pointer/byte. All ten RB1 legacy samples are passthrough PASS. The 15 empty ring A cells without FULL are included. No sampling fallback was used.

Chrome: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/157.0.0.0 Safari/537.36`; `hasNativeBase64=true`; `--headless=new --disable-gpu`. Native/LUT base64 edge checks: 8 valid, 11 invalid vectors, zero failures. Reference-atob includes the reference base64 round trip and legacy charCodeAt typed conversion. REF-shape cloning keeps the no-fix base64 descriptor trees. The receive proxy includes message overhead and is not a game-adoption measurement.

Largest inflated main+FULL is **14,-15 (RB1/ring_9)**, 7,692,289 bytes. Chrome native decode including bounds is **18.400 ms median** (p95/max 23.200), meeting the ≤25 ms decode target. LUT is 21.200 ms median, with one 22.000 ms sample. Node LUT median 27.169 ms misses the target. Chrome native gunzip + parse + decode totals 27.400 ms median, above 25 ms. This is a decode result and a CPU proxy, not an integrated-game, GPU, phone or laptop result.

### Node: complete corpus

Across per-cell medians; milliseconds.

| Stage | p50 | p95 | max |
|---|---:|---:|---:|
| WIRE LUT (bounds included) | 5.897 | 22.290 | 37.133 |
| bounds LUT (inside decode) | 2.391 | 9.602 | 25.089 |
| gunzip | 0.797 | 2.762 | 4.351 |
| JSON.parse | 1.096 | 4.221 | 10.245 |
| REF + typed | 12.661 | 50.173 | 85.011 |
| receiver clone, transfer | 1.251 | 5.071 | 13.449 |
| worker total LUT (gunzip + parse + decode) | 8.073 | 29.403 | 47.800 |


### Chrome worker and receiver: timing subset

Across per-cell medians; milliseconds.

| Stage | p50 | p95 | max |
|---|---:|---:|---:|
| fetch | 2.400 | 3.000 | 3.000 |
| gunzip | 5.800 | 6.200 | 6.700 |
| JSON.parse | 2.000 | 3.300 | 3.300 |
| REF-atob + typed | 131.200 | 143.200 | 162.300 |
| WIRE LUT (bounds included) | 15.600 | 21.100 | 21.200 |
| bounds LUT (inside decode) | 4.100 | 10.800 | 12.300 |
| WIRE native (bounds included) | 17.100 | 23.400 | 25.300 |
| bounds native (inside decode) | 4.000 | 10.700 | 10.800 |
| worker total LUT (gunzip + parse + decode) | 23.600 | 30.100 | 30.300 |
| worker total native (gunzip + parse + decode) | 25.400 | 32.500 | 33.900 |
| receiver clone, transfer | 4.700 | 14.100 | 16.500 |
| receiver clone, REF JSON shape | 7.600 | 16.300 | 16.800 |
| postMessage receive proxy | 8.600 | 12.400 | 12.500 |


### Node top 20

All timing cells below are p50 / p95 / max milliseconds from five runs.

| Key (sample) | REF | WIRE native | WIRE LUT | receiver clone | transfer MiB | residual JSON KiB |
|---|---:|---:|---:|---:|---:|---:|
| 14,-15 (RB1/ring_9) | 69.952 / 82.628 / 82.628 | unavailable | 27.169 / 29.359 / 29.359 | 5.580 / 6.228 / 6.228 | 4.365 | 1679.416 |
| -1,4 (ring_a/sw/-1,4) | 55.261 / 58.265 / 58.265 | unavailable | 25.153 / 30.897 / 30.897 | 4.581 / 5.124 / 5.124 | 3.814 | 1696.463 |
| -4,2 (ring_a/sw/-4,2) | 60.280 / 63.359 / 63.359 | unavailable | 25.594 / 28.055 / 28.055 | 6.181 / 7.169 / 7.169 | 3.602 | 1854.081 |
| -7,-3 (ring_a/nw/-7,-3) | 51.492 / 55.756 / 55.756 | unavailable | 23.223 / 24.457 / 24.457 | 4.539 / 4.661 / 4.661 | 3.750 | 1670.282 |
| 0,4 (ring_a/se/0,4) | 53.160 / 65.518 / 65.518 | unavailable | 25.560 / 29.388 / 29.388 | 4.256 / 4.539 / 4.539 | 3.809 | 1559.339 |
| -7,-3 (RB1/ring_8) | 56.571 / 60.780 / 60.780 | unavailable | 23.004 / 23.823 / 23.823 | 5.021 / 6.540 / 6.540 | 3.718 | 1588.707 |
| -2,5 (ring_a/sw/-2,5) | 78.010 / 84.432 / 84.432 | unavailable | 37.133 / 40.439 / 40.439 | 10.868 / 11.988 / 11.988 | 2.840 | 2657.175 |
| 7,6 (ring_a/se/7,6) | 55.034 / 58.182 / 58.182 | unavailable | 23.763 / 24.376 / 24.376 | 4.797 / 5.261 / 5.261 | 3.658 | 1540.651 |
| 3,-2 (ring_a/ne/3,-2) | 85.011 / 92.057 / 92.057 | unavailable | 32.040 / 40.463 / 40.463 | 10.500 / 17.420 / 17.420 | 2.950 | 2449.486 |
| 5,-4 (ring_a/ne/5,-4) | 76.318 / 86.707 / 86.707 | unavailable | 32.040 / 34.919 / 34.919 | 10.541 / 15.347 / 15.347 | 2.815 | 2657.788 |
| 2,12 (ring_a/se/2,12) | 35.555 / 36.910 / 36.910 | unavailable | 20.054 / 22.533 / 22.533 | 3.187 / 3.278 / 3.278 | 4.263 | 584.759 |
| -6,1 (ring_a/sw/-6,1) | 57.037 / 61.677 / 61.677 | unavailable | 25.098 / 26.317 / 26.317 | 5.563 / 6.172 / 6.172 | 3.478 | 1733.585 |
| 4,2 (ring_a/se/4,2) | 54.813 / 55.956 / 55.956 | unavailable | 21.838 / 22.547 / 22.547 | 4.558 / 5.039 / 5.039 | 3.595 | 1559.184 |
| 4,-1 (ring_a/ne/4,-1) | 60.758 / 65.964 / 65.964 | unavailable | 24.979 / 28.210 / 28.210 | 7.018 / 9.377 / 9.377 | 3.263 | 1955.146 |
| -3,4 (ring_a/sw/-3,4) | 49.886 / 54.646 / 54.646 | unavailable | 22.846 / 27.225 / 27.225 | 4.149 / 5.537 / 5.537 | 3.597 | 1423.209 |
| -4,3 (ring_a/sw/-4,3) | 46.908 / 52.645 / 52.645 | unavailable | 21.856 / 22.656 / 22.656 | 4.389 / 4.611 / 4.611 | 3.485 | 1520.353 |
| 8,1 (ring_a/se/8,1) | 48.895 / 54.424 / 54.424 | unavailable | 22.290 / 23.573 / 23.573 | 4.731 / 4.861 / 4.861 | 3.374 | 1593.978 |
| -3,3 (ring_a/sw/-3,3) | 47.520 / 50.771 / 50.771 | unavailable | 21.437 / 24.999 / 24.999 | 5.822 / 6.274 / 6.274 | 3.522 | 1381.566 |
| -8,9 (ring_a/sw/-8,9) | 53.769 / 58.178 / 58.178 | unavailable | 25.117 / 28.322 / 28.322 | 6.002 / 6.060 / 6.060 | 3.175 | 1717.447 |
| 8,3 (ring_a/se/8,3) | 52.380 / 57.052 / 57.052 | unavailable | 25.410 / 29.763 / 29.763 | 5.450 / 5.687 / 5.687 | 3.169 | 1702.723 |


### Node RB1 named ten

All timing cells below are p50 / p95 / max milliseconds from five runs.

| Key (sample) | REF | WIRE native | WIRE LUT | receiver clone | transfer MiB | residual JSON KiB |
|---|---:|---:|---:|---:|---:|---:|
| -1,-23 (RB1/ring_0) | 0.619 / 1.083 / 1.083 | unavailable | 0.241 / 0.666 / 0.666 | 0.140 / 0.185 / 0.185 | 0.006 | 19.843 |
| 10,-5 (RB1/ring_1) | 0.770 / 1.703 / 1.703 | unavailable | 0.405 / 0.791 / 0.791 | 0.234 / 0.647 / 0.647 | 0.007 | 31.526 |
| -16,12 (RB1/ring_2) | 2.689 / 3.283 / 3.283 | unavailable | 0.968 / 2.484 / 2.484 | 0.239 / 0.320 / 0.320 | 0.139 | 64.130 |
| 8,9 (RB1/ring_3) | 5.152 / 5.976 / 5.976 | unavailable | 3.259 / 3.339 / 3.339 | 0.732 / 0.792 / 0.792 | 0.230 | 190.396 |
| -6,-16 (RB1/ring_4) | 7.018 / 7.317 / 7.317 | unavailable | 3.149 / 4.142 / 4.142 | 0.669 / 0.894 / 0.894 | 0.470 | 181.003 |
| -10,5 (RB1/ring_5) | 11.866 / 14.503 / 14.503 | unavailable | 4.872 / 6.647 / 6.647 | 1.011 / 1.769 / 1.769 | 0.827 | 358.134 |
| -19,3 (RB1/ring_6) | 18.599 / 24.885 / 24.885 | unavailable | 8.153 / 8.889 / 8.889 | 1.766 / 2.118 / 2.118 | 1.149 | 534.445 |
| 9,-1 (RB1/ring_7) | 27.223 / 31.586 / 31.586 | unavailable | 11.247 / 11.715 / 11.715 | 2.314 / 2.586 / 2.586 | 1.826 | 787.021 |
| -7,-3 (RB1/ring_8) | 56.571 / 60.780 / 60.780 | unavailable | 23.004 / 23.823 / 23.823 | 5.021 / 6.540 / 6.540 | 3.718 | 1588.707 |
| 14,-15 (RB1/ring_9) | 69.952 / 82.628 / 82.628 | unavailable | 27.169 / 29.359 / 29.359 | 5.580 / 6.228 / 6.228 | 4.365 | 1679.416 |


### Chrome top 20

All timing cells below are p50 / p95 / max milliseconds from five runs.

| Key (sample) | REF | WIRE native | WIRE LUT | receiver clone | transfer MiB | residual JSON KiB |
|---|---:|---:|---:|---:|---:|---:|
| 14,-15 (RB1/ring_9) | 162.300 / 163.700 / 163.700 | 18.400 / 23.200 / 23.200 | 21.200 / 22.000 / 22.000 | 5.400 / 5.800 / 5.800 | 4.365 | 1679.416 |
| -1,4 (ring_a/sw/-1,4) | 143.200 / 143.800 / 143.800 | 20.500 / 20.800 / 20.800 | 16.000 / 16.900 / 16.900 | 5.200 / 5.300 / 5.300 | 3.814 | 1696.463 |
| -4,2 (ring_a/sw/-4,2) | 140.600 / 142.000 / 142.000 | 20.800 / 21.500 / 21.500 | 16.300 / 16.600 / 16.600 | 6.800 / 7.000 / 7.000 | 3.602 | 1854.081 |
| -7,-3 (ring_a/nw/-7,-3) | 141.800 / 142.500 / 142.500 | 20.600 / 21.100 / 21.100 | 15.900 / 16.200 / 16.200 | 5.100 / 5.200 / 5.200 | 3.750 | 1670.282 |
| 0,4 (ring_a/se/0,4) | 141.400 / 142.200 / 142.200 | 19.300 / 20.200 / 20.200 | 15.700 / 15.800 / 15.800 | 4.600 / 4.600 / 4.600 | 3.809 | 1559.339 |
| -7,-3 (RB1/ring_8) | 139.700 / 140.200 / 140.200 | 19.100 / 20.200 / 20.200 | 15.600 / 15.800 / 15.800 | 4.600 / 5.000 / 5.000 | 3.718 | 1588.707 |
| -2,5 (ring_a/sw/-2,5) | 130.400 / 134.100 / 134.100 | 19.700 / 23.400 / 23.400 | 21.100 / 21.400 / 21.400 | 16.500 / 18.300 / 18.300 | 2.840 | 2657.175 |
| 7,6 (ring_a/se/7,6) | 138.400 / 139.500 / 139.500 | 19.300 / 19.500 / 19.500 | 15.300 / 15.800 / 15.800 | 4.800 / 4.900 / 4.900 | 3.658 | 1540.651 |
| 3,-2 (ring_a/ne/3,-2) | 134.300 / 135.400 / 135.400 | 25.300 / 25.700 / 25.700 | 20.500 / 21.300 / 21.300 | 14.100 / 16.000 / 16.000 | 2.950 | 2449.486 |
| 5,-4 (ring_a/ne/5,-4) | 131.900 / 133.500 / 133.500 | 23.400 / 24.600 / 24.600 | 20.200 / 21.500 / 21.500 | 13.900 / 15.700 / 15.700 | 2.815 | 2657.788 |
| 2,12 (ring_a/se/2,12) | 85.300 / 85.600 / 85.600 | 14.000 / 14.600 / 14.600 | 16.000 / 16.100 / 16.100 | 3.900 / 4.200 / 4.200 | 4.263 | 584.759 |
| -6,1 (ring_a/sw/-6,1) | 137.200 / 138.600 / 138.600 | 16.400 / 20.500 / 20.500 | 17.600 / 20.800 / 20.800 | 6.800 / 6.900 / 6.900 | 3.478 | 1733.585 |
| 4,2 (ring_a/se/4,2) | 135.900 / 137.300 / 137.300 | 18.400 / 19.800 / 19.800 | 16.200 / 16.600 / 16.600 | 4.800 / 4.900 / 4.900 | 3.595 | 1559.184 |
| 4,-1 (ring_a/ne/4,-1) | 132.100 / 133.300 / 133.300 | 17.100 / 18.400 / 18.400 | 17.200 / 21.700 / 21.700 | 8.100 / 8.300 / 8.300 | 3.263 | 1955.146 |
| -3,4 (ring_a/sw/-3,4) | 134.000 / 134.500 / 134.500 | 18.300 / 19.300 / 19.300 | 14.600 / 15.300 / 15.300 | 4.200 / 4.300 / 4.300 | 3.597 | 1423.209 |
| -4,3 (ring_a/sw/-4,3) | 131.200 / 132.000 / 132.000 | 18.700 / 19.400 / 19.400 | 15.100 / 16.200 / 16.200 | 4.700 / 4.800 / 4.800 | 3.485 | 1520.353 |
| 8,1 (ring_a/se/8,1) | 129.700 / 130.400 / 130.400 | 15.700 / 18.800 / 18.800 | 15.600 / 15.900 / 15.900 | 5.700 / 6.900 / 6.900 | 3.374 | 1593.978 |
| -3,3 (ring_a/sw/-3,3) | 131.300 / 131.900 / 131.900 | 18.000 / 18.600 / 18.600 | 14.400 / 15.100 / 15.100 | 4.300 / 4.400 / 4.400 | 3.522 | 1381.566 |
| -8,9 (ring_a/sw/-8,9) | 126.100 / 128.000 / 128.000 | 15.800 / 20.300 / 20.300 | 16.800 / 17.200 / 17.200 | 7.200 / 7.300 / 7.300 | 3.175 | 1717.447 |
| 8,3 (ring_a/se/8,3) | 125.400 / 126.900 / 126.900 | 15.400 / 18.700 / 18.700 | 16.400 / 16.500 / 16.500 | 6.700 / 6.800 / 6.800 | 3.169 | 1702.723 |


### Chrome RB1 named ten

All timing cells below are p50 / p95 / max milliseconds from five runs.

| Key (sample) | REF | WIRE native | WIRE LUT | receiver clone | transfer MiB | residual JSON KiB |
|---|---:|---:|---:|---:|---:|---:|
| 14,-15 (RB1/ring_9) | 162.300 / 163.700 / 163.700 | 18.400 / 23.200 / 23.200 | 21.200 / 22.000 / 22.000 | 5.400 / 5.800 / 5.800 | 4.365 | 1679.416 |
| -7,-3 (RB1/ring_8) | 139.700 / 140.200 / 140.200 | 19.100 / 20.200 / 20.200 | 15.600 / 15.800 / 15.800 | 4.600 / 5.000 / 5.000 | 3.718 | 1588.707 |
| -1,-23 (RB1/ring_0) | 0.600 / 0.700 / 0.700 | 0.100 / 0.200 / 0.200 | 0.200 / 0.200 / 0.200 | 0.100 / 0.100 / 0.100 | 0.006 | 19.843 |
| 10,-5 (RB1/ring_1) | 0.800 / 0.800 / 0.800 | 0.200 / 0.300 / 0.300 | 0.200 / 0.300 / 0.300 | 0.200 / 0.300 / 0.300 | 0.007 | 31.526 |
| -16,12 (RB1/ring_2) | 5.300 / 5.500 / 5.500 | 0.700 / 1.200 / 1.200 | 0.600 / 0.700 / 0.700 | 0.200 / 0.400 / 0.400 | 0.139 | 64.130 |
| 8,9 (RB1/ring_3) | 10.100 / 11.000 / 11.000 | 1.300 / 1.400 / 1.400 | 1.400 / 1.600 / 1.600 | 0.900 / 0.900 / 0.900 | 0.230 | 190.396 |
| -6,-16 (RB1/ring_4) | 19.200 / 19.600 / 19.600 | 1.800 / 2.100 / 2.100 | 2.000 / 2.200 / 2.200 | 0.600 / 0.600 / 0.600 | 0.470 | 181.003 |
| -10,5 (RB1/ring_5) | 32.400 / 32.900 / 32.900 | 3.400 / 3.700 / 3.700 | 3.700 / 4.000 / 4.000 | 1.100 / 1.400 / 1.400 | 0.827 | 358.134 |
| -19,3 (RB1/ring_6) | 45.600 / 46.500 / 46.500 | 5.200 / 5.200 / 5.200 | 5.800 / 5.900 / 5.900 | 1.900 / 1.900 / 1.900 | 1.149 | 534.445 |
| 9,-1 (RB1/ring_7) | 70.000 / 70.400 / 70.400 | 7.800 / 8.100 / 8.100 | 9.000 / 9.200 / 9.200 | 2.300 / 2.400 / 2.400 | 1.826 | 787.021 |

<!-- /RS2_MEASUREMENTS -->
