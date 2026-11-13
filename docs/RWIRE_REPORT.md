# RWIRE — RS2 cityx wire decoder

Delivered an unimported CPU decoder, hermetic fails-on-base tests, whole-corpus verifier and worker benchmark. Ring stays off. All 594 verified corpus rows pass exact byte/metadata comparison in Node LUT and native/LUT per-array SHA comparison in Chrome.

Base: `194f5a7b33163f27693f21fbf68795b3a9a66194`. Branch: `mac/RWIRE`. Implementation/source checkpoint at report generation: `7a2bad3a8fc43d91304166d646367186766e26ed` (the report is finalized in a subsequent commit on this branch). The attached RING_OPT_PLAN §2.2 RS2 and §2.4 K1/K2 were read; CLAUDE.md and relevant KNOWLEDGE.md sections were read. KNOWLEDGE.md remains read-only; the lesson is included below.

| Source file | SHA-256 |
|---|---|
| js/gfx/cityx/wire.js | 6682b3cf6756a96073bfb69c8d5f12f78422535ccfeb9338b06e4347c0544e3b |
| tests/gfx_rs2_wire.test.mjs | 3e386cd0011ea451827b67cf203046efc6f8b2c40e85a536f4b92965d44bcd4e |
| tools/gfx/rs2_wire_bench.mjs | 9727096a09f7b79c1e2d8886bec20f7177570922ac871460ce6a3091ff2ebefa |
| tools/gfx/rs2_wire_worker.mjs | ff88d5f8acac0ef743dccb49e6211f12888e59613c16120ca13cac8add03842b |

## Corpus and K2

| Source | Verified cells |
|---|---:|
| ring_a/nw | 146 |
| ring_a/ne | 146 |
| ring_a/sw | 146 |
| ring_a/se | 146 |
| Ring B extras | 0 |
| RB1 ring named | 10 |
| Total ring rows | 594 |
| RB1 legacy passthrough, separate | 10 |

All raw compressed hashes match the pinned indexes/RB1 list; 0 mismatches. Census includes every indexed cell, including empty cells without FULL. Ring B discovery found no indexed candidates in the authorized pattern. RB1 samples retain their independent named identities even where a key overlaps ring A. Docs expose keys and hashes; full paths and complete JSON remain in the external evidence directory. Corpus artifact SHA-256: `04e5482ed7b104d29b6d0fd623f309c8a078f791200b2a983e65f4b2a1ec754f`.

RS2_K2: PASS 594/594

Node LUT comparison: 594/594, zero failures. Native Node API/flag unavailable; Chrome native/LUT matches Node's verified array fingerprints for 594/594, zero failures. Chrome checks each array SHA, then a sorted pointer/type/size/byte-length/SHA fingerprint; comparator failures would identify a pointer and byte. No corpus fallback or omitted mismatch was used.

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


## Validation and fences

- A0: pinned-base symbols pass; 146 hash-verified cells in each of four quadrants (584 total). Evidence: requires.json, a0.log.
- A1: pre-edit BASE grep and gfx walker census recorded in census.txt; no out-of-scope edit needed.
- A2: initial base-red and final detached-BASE red both fail first with `RS2 decodeCityxWire missing`; final tests pass 10/10, zero failures/skips in preload and plain Node modes. Byte patterns include negative zero and distinct NaN payloads, all seven types, FULL/base/nested entries, reference errors, decode-once, native availability diagnostics, three r186 bounds, and clone aliasing.
- A3: full 594-row verification, no T+90 sampling fallback; 10 legacy passthrough checks pass.
- A4: all-cell Node timing and 28-row Chrome timing complete with one warm-up and five samples each. Native Chrome SHA covers all 594 cells. Rendering twice from the same run files is byte-identical; docs JSON is 43038 bytes, SHA-256 `62393f45fd03c24fb1db12e85bc39222b55db8a77d8f47b798b5287ba650c732`.
- A5: fixed 13-file regression list: 86 pass, 0 fail, 1 inherited skip, identical on BASE. The skip is XB3RFU roof capacity outside its --check path. i18n and brand CLIs both exit 0. Brand logs are byte-identical to BASE; i18n findings remain 9,071 with only owner-file census 1002→1003 from the new decoder.
- Selector: pinned base, full=false, selected 390/1691; no full suite run. Initial bounded run reached 2400 seconds (exit 124) during server tests. Its four other groups completed 153 files (1815 pass, 22 fail, 13 skip). The selected 237-file server group is rerun through the same attached selector API, preserving concurrency=1. Raw resumed line: `TEST_SELECT pass=2002 fail=5 files=237 ms=2543654 skip=4`. Aggregate of completed groups: `TEST_SELECT_AGGREGATE pass=3817 fail=27 files=390 skip=17 full=false`.

All 27/27 selected failures match detached pinned-BASE test names and failure signatures. Zero unmatched failures. Comparison normalizes worktree/evidence paths and the /proc thread PID; it excludes elapsed time/PIDs but retains error messages, platform faults, assertion values, fixture issue lists and fuzzer failure categories. Full signatures are in base-env.json.

| Selected file | Failures matching BASE | Reason | Evidence |
|---|---:|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 | missing /proc | base-watchdog.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | missing prctl | base-nx86.tap |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | shared GPU lease timeout | base-nxjc.tap |
| tests/v2/i1e_activation.test.mjs | 1 | missing /proc | base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux supervisor on darwin | base-nx07.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | AssertionError [ERR_ASSERTION]: real migration 220 startup must be held; Linux supervisor on darwin | base-nx75.tap |
| tests/pages/build_pages.test.mjs | 2 | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; AssertionError [ERR_ASSERTION]: | base-pages.tap |
| tests/pages/glb_parts.test.mjs | 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: | base-pages.tap |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | "event append barrier did not hold a live incomplete record", "input/helper missing before child completion"; AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: | base-pages.tap |
| server/test/i1a_economy.test.js | 1 | Error: ENOENT: no such file or directory, mkdtemp '/work/i1a-restart-XXXXXX' | base-server-i1a.tap |
| server/test/i1e_internal.test.js | 1 | Error: ENOENT: no such file or directory, open '/proc/self/task/<pid>/children' | base-server-i1e.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; AssertionError [ERR_ASSERTION]: {"failure":"child-rss-ceiling","caseName":"resource-baseline","faults":{"handlerThrows":0,"unhandledRejections":0,"uncaughtExceptions":0,"loggerErrors":0,"markers":[],"records":[]},"child":{"exitCode":1,"signal":null,"timedOut":false,"stdoutBytes":0,"stderrBytes":0,"runtime":{"node":"v24.22.2","arch":"arm64","args":["--expose-gc","--max-old-space-size=128","--max-semi-space-size=4","--v8-pool-size=1","--wasm-num-compilation-tasks=1","--liftoff-only"]}}} | base-nx140.tap, base-nx140-seeded-repeat.tap |

Release-plan failures are inherited policy refusals; BASE and candidate retain exactly the same 837 errors. Native origin tests were attempted headless through gpulock and timed out at the same shared lease. Release guard tests use dry-run and stub_wrangler. The NX140 valid-sequence case passed its first BASE run, then naturally reproduced the candidate's child-rss-ceiling/resource-baseline failure on a BASE repeat; its two negative controls fail replay verification on both trees. No threshold, production code or test assertion was changed. The I1 failures reproduce missing /work and Linux /proc paths. Linux watchdog cleanup was limited to verified owned processes.

Fence status: PASS. Changed and untracked paths are within the seven-file write set; protected source/content/mapdata bytes match the pinned base. Runtime grep finds only the decoder's own definition. Pages plan membership differs only by wire.js. Both plans retain 837 identical existing release refusals, with no added/removed errors. This is a read-only planner comparison; no release build is claimed. Details: fences.json and build-plan-*.json.

Browser-regression scope: the selected origin fixture ran its native browser lane headless through gpulock, and both tests timed out waiting 180 seconds for the shared lease, identically on BASE. The lease was untouched. The selected school files contain optional native-browser lanes; their plain Node invocations did not enable --gpu. This job's own browser gate is CPU-only (--disable-gpu); no game, gpulock or WebGL was booted by the RS2 benchmark. Selected release guard tests use dry-run and stub_wrangler, with no live account. Linux-only watchdog hang cleanup was limited to PIDs proven to descend from this session's selector and have cwd inside this worktree; proof is recorded in owned-cleanup.json. The detached-base reproduction has its own equivalent cleanup proof.

Incidental: no repository edits outside WRITE_SET. The i18n log's owner-file count changes only because wire.js now exists; no census fixture or assertion changed.

## Gaps and limits

Largest inflated main+FULL is **14,-15 (RB1/ring_9)**, 7,692,289 bytes. Chrome native decode including bounds is **18.400 ms median** (p95/max 23.200), meeting the ≤25 ms decode target. LUT is 21.200 ms median, with one 22.000 ms sample. Node LUT median 27.169 ms misses the target. Chrome native gunzip + parse + decode totals 27.400 ms median, above 25 ms. This is a decode result and a CPU proxy, not an integrated-game, GPU, phone or laptop result.

Measurements run on a shared host alongside selected regressions. A prior complete capture recorded 10.6 ms for the largest REF-shape clone median; the final artifact gives 9.000 ms. This variability limits the branch-b inference. One shared Mac CPU run cannot establish game frame pacing, phone/laptop performance, GPU programs, geometry upload, memory residency, tris or ring admission. REF-shape clone median is 9.000 ms for the largest cell, but p95/max is 11.000 ms. This is evidence for a proxy only. K1 a/c/d are n/a; V0a/V0b decide integration policy. No runtime importer was added and RS6a integration remains design-only.

## RWIRE (2026-11-13)

The wire reference validates unused dictionary buffers, revisits entry trees and preserves descriptor/face reference identity. Decode each dictionary row once, share decoded base rows with FULL, keep tail-bit acceptance loose, and compare raw bytes rather than floating-point values to retain -0 and NaN payloads. Three's sphere uses the box center and farthest vertex, which can be smaller than the legacy half diagonal. Fuse LUT validation with decoding to avoid scanning every byte twice. On this Mac Node lacks fromBase64 and --js-base64; a real CPU-only Chrome worker supplies whole-corpus native parity without a GPU claim.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/RWIRE`; full run JSON under run/. Commands are bounded by deadline.mjs. self_review.md records A0–A6 evidence and unresolved gates. No push, deploy, installation, download, paid API, unrelated process signal or shared-source edit was performed.

K1 first REF/LUT worker fields use Node timings; the native field is the Chrome worker timing because native Node is unavailable. Slash triples are p50/p95/max. Other Chrome K1 fields are medians of five.

K1_INPUT RWIRE largest=14,-15 worker_ref_ms=69.952/82.628/82.628 worker_wire_native_ms=18.400/23.200/23.200(Chrome) worker_wire_lut_ms=27.169/29.359/29.359 chrome_ref_atob_ms_largest=162.300 chrome_worker_total_ms_largest=27.400 recv_clone_ms_largest=5.400 recv_clone_ref_ms_largest=9.000 transfer_mib_largest=4.365 residual_json_kib_largest=1679.416 K2=PASS cells=594/594
K1_BRANCH_SUPPORT: b — consistent with b, not decisive (V0a decides); REF-shape clone median 9.000 ms ≤10, p95/max 11.000 ms. a/c/d=n/a: no three.js, upload, memory or tris measured.
STATUS: GO
