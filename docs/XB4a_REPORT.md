# XB4a — sky + time of day (2026-11-06)

Gói mô-đun mới đã có calendar sun, key/light/weather interpolation, mây theo profile, cloud-shadow patch/XB3 chunks, sky2/install, adapter KTX2 và probe độc lập. Game chưa import gói này. Kết quả là **PARTIAL**: bảng azimuth làm tròn không thỏa dung sai chặt, một số mask không qua QC X0e, và chip K07 bắt buộc khác vòm HPSky mặc định. Các gate trượt được giữ nguyên; không publish, push hay repin asset.

## Phạm vi, đầu vào và preflight

Base archive/tag `noibo`: `44b80470449b6677bcb8696287d50975e729bd64`; không có lịch sử nhánh upstream trong hộp. Mô hình/thao tác theo job, không dùng tác tử con. Primer, CLAUDE, KNOWLEDGE §8e và tài liệu X0d/X0e/XB3 đã được đọc trước triển khai. Toàn bộ 22 checksum khớp, 0 sai/thiếu; chi tiết tên/bytes/expected/actual SHA-256 ở `/work/evidence/xb4a/sha_check.json`.

| Input directory | Files checked | Matches |
| --- | --- | --- |
| /work/attach/XB4-in | 6 | 6 |
| /work/attach/XB4a-in | 16 | 16 |

| Prerequisite | Fact found / real API used |
| --- | --- |
| X0a | `lib/three.core.js` REVISION = 186 |
| X0d | flags/profile/warmup/lut/lut_data/finalpass/index present; `registerWarm({id,material,targets,profiles})`, `compileAsync` in probe |
| X0e | `createTextureSystem`, `loadArray(rows, 'mask')`; unmodified `encodeKtx2` / `verifyKtx2` and rules; `docs/gfx/X0e_PIPELINE.md` |
| XB3 | `createMaterialLibrary`, `registerChunk(entry.slot, entry)`; `frag_pars` / `light_end` slots after whole `common` / `lights_fragment_end` includes |

X0d report “Provisional LUT gaps for XB4a” lists seasonal eMax, the K10 crossing clock, a provisional blackbody observer and held weather base grade. The permitted optional hook replaces key selection; it leaves observer/weather-grade gaps visible. `bakeLut` already applies EV internally, so `lightAt().exposureMul = 1`. Legacy auto-gain stays outside the LUT. Optional LUT change is additions only; line counts are checked in scope evidence below.

## Tests first — red evidence

Command before implementation: `node --import ./tests/net/register.mjs --test tests/gfx_xb4a_*.test.mjs`. Exact representative lines from `tests_red.txt` (the implementation modules were absent on base):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/sky/clouds.js' imported from /work/repo/tests/gfx_xb4a_clouds.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_xb4a_clouds.test.mjs (350.768037ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/xb4a_data.mjs' imported from /work/repo/tests/gfx_xb4a_data.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_xb4a_data.test.mjs (259.048093ms)
✖ XB4a all six sky modules import with browser globals guarded; import is inert (236.266513ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/xd6_tex.mjs' imported from /work/repo/tests/gfx_xb4a_tex.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
✖ tests/gfx_xb4a_tex.test.mjs (297.015412ms)
```

Final focused command: same glob. `25 pass / 0 fail`, 5.446 s; below the task limit. Synthetic fixtures and committed JSON only, no attachment read in tests. Existing LUT + picker tests: 7 pass, 1 existing missing-input ENV skip; X0dFU slice test: 1 pass. Logs: `tests_unit_final.txt`, `tests_static_final.txt`, `tests_lut_final.txt`, `tests_lut_x0dfu_final.txt`.

## Calendar, sun and key blending

Spencer (1971): `g=2π(doy−1)/365`, declination in radians = `.006918 − .399912cos(g) + .070257sin(g) − .006758cos(2g) + .000907sin(2g) − .002697cos(3g) + .001480sin(3g)`. Legacy latitude, solar noon and axes remain intact. `doy` belongs to the Vietnamese calendar source chosen by XB4H. No machine clock is read by the pure helper.

| Date | doy | XD6 declination ° | Measured ° | Absolute error ° |
| --- | --- | --- | --- | --- |
| oct05 | 278 | -4.5 | -4.415599 | 0.084401 |
| jun20 | 171 | 23.4 | 23.441611 | 0.041611 |
| dec15 | 349 | -23.3 | -23.219424 | 0.080576 |

Sun observations are in `measured_data.json`: elevation max error 0.076908°; azimuth max error 0.582016°. **19/42 fail the requested azimuth ±0.3°**. XD6 builder writes integer azimuths; its own fixed-declination formula differs from those rounded values by up to 0.498119°. The unit test explicitly checks rounding-aware azimuth consistency and does not claim the strict acceptance gate passes. No angle correction was invented to fit rounded data.

| Date | Key | Clock | el actual / XD6 ° | az actual / XD6 ° | |Δaz| ° | Strict ±0.3° |
| --- | --- | --- | --- | --- | --- | --- |
| oct05 | K00 | 02:00 | -53.329 / -53.4 | 68.049 / 68 | 0.049 | PASS |
| oct05 | K01 | 05:45 | -1.571 / -1.6 | 94.127 / 94 | 0.127 | PASS |
| oct05 | K02 | 07:00 | 15.787 / 15.8 | 101.149 / 101 | 0.149 | PASS |
| oct05 | K03 | 08:30 | 35.936 / 35.9 | 112.208 / 112 | 0.208 | PASS |
| oct05 | K04 | 10:00 | 53.919 / 53.9 | 131.516 / 132 | 0.484 | FAIL |
| oct05 | K05 | 12:00 | 64.458 / 64.4 | 188.699 / 189 | 0.301 | FAIL |
| oct05 | K06 | 15:30 | 29.354 / 29.3 | 252.011 / 252 | 0.011 | PASS |
| oct05 | K07 | 17:20 | 4.245 / 4.2 | 263.633 / 264 | 0.367 | FAIL |
| oct05 | K08 | 17:40 | -0.406 / -0.4 | 265.429 / 265 | 0.429 | FAIL |
| oct05 | K09 | 18:00 | -5.069 / -5.1 | 267.196 / 267 | 0.196 | PASS |
| oct05 | K10 | 18:15 | -8.570 / -8.6 | 268.516 / 268 | 0.516 | FAIL |
| oct05 | K11 | 19:30 | -26.071 / -26.1 | 275.435 / 275 | 0.435 | FAIL |
| oct05 | K12 | 21:00 | -46.710 / -46.7 | 286.520 / 286 | 0.520 | FAIL |
| oct05 | K13 | 22:00 | -59.657 / -59.7 | 299.202 / 299 | 0.202 | PASS |
| jun20 | K00 | 02:00 | -34.833 / -34.9 | 38.388 / 38 | 0.388 | FAIL |
| jun20 | K01 | 05:45 | 8.144 / 8.1 | 67.943 / 68 | 0.057 | PASS |
| jun20 | K02 | 07:00 | 24.660 / 24.7 | 72.933 / 73 | 0.067 | PASS |
| jun20 | K03 | 08:30 | 44.986 / 45 | 77.230 / 77 | 0.230 | PASS |
| jun20 | K04 | 10:00 | 65.584 / 65.6 | 79.019 / 79 | 0.019 | PASS |
| jun20 | K05 | 12:00 | 85.673 / 85.7 | 307.318 / 307 | 0.318 | FAIL |
| jun20 | K06 | 15:30 | 38.167 / 38.2 | 284.003 / 284 | 0.003 | PASS |
| jun20 | K07 | 17:20 | 13.591 / 13.6 | 290.234 / 290 | 0.234 | PASS |
| jun20 | K08 | 17:40 | 9.228 / 9.2 | 291.678 / 292 | 0.322 | FAIL |
| jun20 | K09 | 18:00 | 4.910 / 4.9 | 293.238 / 293 | 0.238 | PASS |
| jun20 | K10 | 18:15 | 1.705 / 1.7 | 294.492 / 294 | 0.492 | FAIL |
| jun20 | K11 | 19:30 | -13.741 / -13.8 | 302.103 / 302 | 0.103 | PASS |
| jun20 | K12 | 21:00 | -30.193 / -30.2 | 315.583 / 316 | 0.417 | FAIL |
| jun20 | K13 | 22:00 | -38.848 / -38.9 | 328.599 / 329 | 0.401 | FAIL |
| dec15 | K00 | 02:00 | -58.696 / -58.7 | 100.683 / 101 | 0.317 | FAIL |
| dec15 | K01 | 05:45 | -8.070 / -8.1 | 111.845 / 112 | 0.155 | PASS |
| dec15 | K02 | 07:00 | 7.796 / 7.8 | 118.556 / 119 | 0.444 | FAIL |
| dec15 | K03 | 08:30 | 25.203 / 25.2 | 130.214 / 130 | 0.214 | PASS |
| dec15 | K04 | 10:00 | 39.036 / 39 | 148.447 / 149 | 0.553 | FAIL |
| dec15 | K05 | 12:00 | 45.769 / 45.7 | 184.943 / 185 | 0.057 | PASS |
| dec15 | K06 | 15:30 | 19.677 / 19.6 | 234.244 / 234 | 0.244 | PASS |
| dec15 | K07 | 17:20 | -2.688 / -2.7 | 246.141 / 246 | 0.141 | PASS |
| dec15 | K08 | 17:40 | -6.988 / -7 | 247.768 / 248 | 0.232 | PASS |
| dec15 | K09 | 18:00 | -11.336 / -11.4 | 249.273 / 249 | 0.273 | PASS |
| dec15 | K10 | 18:15 | -14.624 / -14.6 | 250.330 / 250 | 0.330 | FAIL |
| dec15 | K11 | 19:30 | -31.346 / -31.4 | 254.817 / 255 | 0.183 | PASS |
| dec15 | K12 | 21:00 | -51.817 / -51.8 | 258.582 / 258 | 0.582 | FAIL |
| dec15 | K13 | 22:00 | -65.587 / -65.6 | 259.557 / 259 | 0.557 | FAIL |

K01–K10 follow elevation and branch; K05 follows the day maximum. Winter K03/K04 use XD6 §2.2 clamps. Pre-dawn uses the authored elevation interval; K10→K11 starts at the calculated evening crossing, then night keys follow clock. Monotonicity is checked across all three pinned dates, including wrapped midnight.

| Date | Golden condition | Hours | Sun el ° | a → b | t | Mode |
| --- | --- | --- | --- | --- | --- | --- |
| oct05 | K05 | 12.0000 | 64.4580 | K05 → K06 | 0.007456 | elev |
| oct05 | C8 | 15.5000 | 29.3536 | K05 → K06 | 0.990102 | elev |
| oct05 | K07 | 17.3333 | 4.2446 | K06 → K07 | 0.990218 | elev |
| oct05 | K10 crossing | 18.2521 | -8.6000 | K10 → K11 | 0.000000 | clock |
| oct05 | K11 | 19.5000 | -26.0711 | K11 → K12 | 0.000000 | clock |
| oct05 | K12 | 21.0000 | -46.7097 | K12 → K13 | 0.000000 | clock |
| oct05 | C4 | 18.2500 | -8.5704 | K09 → K10 | 0.991766 | elev |
| jun20 | K05 | 12.0000 | 85.6728 | K05 → K06 | 0.029880 | elev |
| jun20 | C8 | 15.5000 | 38.1675 | K05 → K06 | 0.843072 | elev |
| jun20 | K07 | 17.3333 | 13.5911 | K06 → K07 | 0.616357 | elev |
| jun20 | K10 crossing | 19.0737 | -8.6000 | K09 → K10 | 1.000000 | elev |
| jun20 | K11 | 19.5000 | -13.7409 | K11 → K12 | 0.000000 | clock |
| jun20 | K12 | 21.0000 | -30.1933 | K12 → K13 | 0.000000 | clock |
| jun20 | C4 | 18.2500 | 1.7049 | K07 → K08 | 0.510018 | elev |
| dec15 | K05 | 12.0000 | 45.7693 | K05 → K06 | 0.008938 | elev |
| dec15 | C8 | 15.5000 | 19.6769 | K06 → K07 | 0.372924 | elev |
| dec15 | K07 | 17.3333 | -2.6880 | K08 → K09 | 0.486220 | elev |
| dec15 | K10 crossing | 17.7907 | -8.6000 | K10 → K11 | 0.000000 | clock |
| dec15 | K11 | 19.5000 | -31.3463 | K11 → K12 | 0.000000 | clock |
| dec15 | K12 | 21.0000 | -51.8171 | K12 → K13 | 0.000000 | clock |
| dec15 | C4 | 18.2500 | -14.6243 | K10 → K11 | 0.268712 | clock |

## Generated data and sky chips

`tools/gfx/xb4a_data.mjs` regenerates the deep-frozen runtime subset byte-equal: 12394 bytes, SHA-256 `f1e87bc44fbe3aa477c42a8c8823cf12ce4e420ec7feea706700b6298b534d4a`. Fresh attachment run and fixture run both match. Only numeric/enum fields consumed by runtime are emitted; no raster colours or free-text design prose enter the module.

Builder observer applies its exact display gain, auto-gain, EV, r160 ACES matrices and sRGB encoding to bare scattering. Maximum chip channel error across all keys = 0; using calendar sun = 1. All meet the requested chip tolerance. Cells below are measured hex / authored hex, in zenith / horizonSun / horizonAway order.

| Key | Clock | Zenith measured / target | Horizon sun measured / target | Horizon away measured / target | Calendar max channel error |
| --- | --- | --- | --- | --- | --- |
| K00 | 02:00 | #080E1F / #080E1F | #242129 / #242129 | #242129 / #242129 | 0 |
| K01 | 05:45 | #5768A1 / #5768A1 | #F0BBA4 / #F0BBA4 | #AF8FA7 / #AF8FA7 | 1 |
| K02 | 07:00 | #9EC1D8 / #9EC1D8 | #F8F5F2 / #F8F5F2 | #E6EAEC / #E6EAEC | 0 |
| K03 | 08:30 | #95BCDE / #95BCDE | #E6EAEF / #E6EAEF | #DDE5ED / #DDE5ED | 1 |
| K04 | 10:00 | #96BBDF / #96BBDF | #D8E1EC / #D8E1EC | #D2DEEA / #D2DEEA | 1 |
| K05 | 12:00 | #94B8DD / #94B8DD | #C8D7E7 / #C8D7E7 | #C2D4E5 / #C2D4E5 | 0 |
| K06 | 15:30 | #97BDDE / #97BDDE | #ECEEF0 / #ECEEF0 | #E0E7EE / #E0E7EE | 0 |
| K07 | 17:20 | #8EA6C8 / #8EA6C8 | #FFD7A0 / #FFD7A0 | #EEE6C9 / #EEE6C9 | 1 |
| K08 | 17:40 | #535E96 / #535E96 | #F4B39B / #F4B39B | #AF839C / #AF839C | 1 |
| K09 | 18:00 | #2C4A87 / #2C4A87 | #AB8383 / #AB8383 | #64638C / #64638C | 1 |
| K10 | 18:15 | #13244A / #13244A | #664A4E / #664A4E | #3E3B53 / #3E3B53 | 1 |
| K11 | 19:30 | #080E1F / #080E1F | #29252B / #29252B | #29252B / #29252B | 0 |
| K12 | 21:00 | #080E1F / #080E1F | #26222A / #26222A | #26222A / #26222A | 0 |
| K13 | 22:00 | #080E1F / #080E1F | #221F28 / #221F28 | #221F28 / #221F28 | 0 |

| K07 direction | Without fix | chipsModel | With fix | Design override / target |
| --- | --- | --- | --- | --- |
| zenith | #A6B497 | #A6B497 | #8EA6C8 | #8EA6C8 |
| horizonSun | #FEF8E5 | #FEF8E5 | #FFD7A0 | #FFD7A0 |
| horizonAway | #EEE6C9 | #EEE6C9 | #EEE6C9 | #EEE6C9 |

K07 ratios are derived by inverse display transform from approved JSON chips. The compact elevation support is (1.888739, 9.983877)°, centered at 4.213848°; the other reference keys receive zero correction. Zenith desaturation alone cannot reach the authored sunward horizon, so a derived sunward scattering attenuation accompanies it. The away horizon stays unchanged. Default corrected K07 and strict legacy identity conflict; this is visible in the paired probe below.

## Cloud/weather mapping and patch

| State | Layer class | Altitude m | Tile m | Coverage / soft | Speed m/s | Shadow mode / density | sun / sky / ambient | Fog × |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| clear | cumulus | 1400 | 6000 | 0.15 / 0.18 | [3, 6] | mask / 0.55 | 1 / 1 / 1 | 1 |
| cloudy | cumulus | 1600 | 6000 | 0.55 / 0.14 | [4, 9] | mask / 0.78 | 1 / 1.05 / 1 | 1 |
| overcast | stratus | 700 | 9000 | 0.92 / 0.3 | [3, 7] | uniform / 0.85 | 0.12 / 1.25 / 1.1 | 1.6 |
| drizzle | stratus | 450 | 9000 | 1 / 0.35 | [2, 5] | uniform / 0.95 | 0.04 / 1.05 / 1 | 2.6 |
| showers | cumulus | 900 | 6000 | 0.85 / 0.16 | [6, 12] | mask / 0.92 | 0.35 / 0.8 / 0.85 | 3.2 |
| thunderstorm | cumulus | 1100 | 6000 | 0.97 / 0.1 | [8, 15] | uniform / 0.97 | 0.05 / 0.45 / 0.7 | 3.8 |
| fog | stratus | 250 | 9000 | 0.7 / 0.45 | [0.5, 2] | uniform / 0.7 | 0.3 / 1.15 / 1.15 | 9 |
| cold | stratus | 800 | 9000 | 0.88 / 0.2 | [8, 14] | mask / 0.85 | 0.45 / 1.1 / 1 | 1.4 |
| humid | cirrus | 6000 | 14000 | 0.6 / 0.4 | [2, 4] | uniform / 0.35 | 0.7 / 1.15 / 1.05 | 2.2 |

Compound layers choose their low-layer class; thunderstorm anvil uses cumulus, cold stratocumulus uses stratus, and humid’s dominant veil uses cirrus. This mapping is shared by generator and texture adapter. Coverage remaps both states before blending. Pair raw density lives in R/G and is rebuilt only when source/pair changes; a single fragment texture fetch reads both channels. No per-frame CPU texture rebuild occurs. The fallback is periodic seeded fbm and is explicitly unapproved substitute art.

Wind integrates game seconds, with meteorological “from” bearings from XD6 §3. T0, timefreeze and automation stop motion. Exact ENV5 interpolation accepts `weather.now` in the window’s clock or eased `transitionT`; cloud-scalar inversion is only a fallback for ordinary windows. Forced state-only changes use a local window; XB4H must supply a clock for bridges/late joins. `shadowMode` is a continuous numeric weight so mask↔uniform transitions do not pop.

Shadow projection uses world xz, sun xz/y, authored altitude/tile and integrated offset. Penumbra is a mip choice, never a blur pass. Uniform night cutoff returns neutral factors without fetching. Mask mode attenuates direct diffuse/specular and indirect diffuse; uniform mode includes the authored sun factor and breaks. CPU `sample()` mirrors the same pair/mips. Patch inserts only after asserted whole includes, adds no varying, preserves shared uniform objects, and has a fixed profile/session cache key. XB3 declarations/helpers live in `frag_pars`, lighting statements in `light_end`; patch order for XB4H is cloud → grid → puddles.

Fog proposal: `LIGHT.fogDensity * lightAt(blend).fogMul * weatherLight(sample).densityMul`. XB4H decides how to remove the old additive weather fog; retaining both counts weather twice. In uniform cloud-shadow mode, avoid multiplying its `sunMul` into directional lighting again.

## SwiftShader composition probe

One Chromium session per run, WebGL2, CPU SwiftShader, MSAA off. No game assets required. The local import-map shim neutralizes only `assets.js` preload hints while the actual legacy daynight/skymodel source provides the reference. Paired readbacks establish composition consistency; they do not establish display colour accuracy or GPU timing. `?cost=1` was loaded, with timings null, and exposes isolated baseline/sky/shadow/combined draws for host XH1.

Before sky/install commit, `node tools/qa/gfx/xb4a_probe.mjs --smoke` passed 5 profiles with 0 shader errors / 0 page errors / 0 failed requests (`smoke.json`, `smoke_run.txt`). Final compile smoke: `smoke_final/smoke.json`. Final full invocation: `node tools/qa/gfx/xb4a_probe.mjs --ktx2 /work/evidence/xb4a/ktx2 --include-quarantine`; exit nonzero is intentional for preserved acceptance failures, not a waived gate.

| Profile | Dome+env programs | Lit families base / patched | Delta families | After warm | New programs across conditions |
| --- | --- | --- | --- | --- | --- |
| T3 | 2 | 12 / 12 | 0 | 14 | 0 |
| T2 | 2 | 12 / 12 | 0 | 14 | 0 |
| T2M | 2 | 12 / 12 | 0 | 14 | 0 |
| T1 | 2 | 9 / 9 | 0 | 11 | 0 |
| T0 | 2 | 8 / 8 | 0 | 10 | 0 |

Lit-family comparison compiles equivalent unpatched/patched Lambert, Standard and XB3 token-fallback scenes, including geometry/target variants, and disposes each before the next. Counts above measure program cardinality with new source, not identical binaries. The seven golden conditions change only uniforms; profile defines stay fixed.

| Profile | Compatibility ΔE mean / p95 max | Default K07 ΔE mean / p95 | Mirror max byte error | Ground mirror mean byte error | Eye row max edges | 600 m patches | 10 s displacement m | Dome / ground crossfade max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 0.0000 / 0.0000 | 9.4021 / 27.6361 | 1 | 0.07795 | 4 | 9 | 50.3906 | 0.026765 / 0.027355 |
| T2 | 0.0000 / 0.0000 | 9.4021 / 27.6361 | 1 | 0.07795 | 4 | 9 | 50.3906 | 0.026765 / 0.027355 |
| T2M | 0.0000 / 0.0000 | 9.4021 / 27.6361 | 1 | 0.07923 | 4 | 9 | 50.3906 | 0.026875 / 0.027376 |
| T1 | 0.0000 / 0.0000 | 9.4021 / 27.6361 | 1 | 0.08037 | 4 | 6 | 50.3906 | 0.027044 / 0.027361 |
| T0 | 0.0000 / 0.0000 | 9.4021 / 27.6361 | 1 | 0.08037 | 4 | 6 | 0.0000 | 0.027017 / 0.027297 |

| Profile | Clouds off: observations / max byte error | Clouds on: observations / max byte error |
| --- | --- | --- |
| T3 | 21 / 1 | 21 / 1 |
| T2 | 21 / 1 | 21 / 1 |
| T2M | 21 / 1 | 21 / 1 |
| T1 | 21 / 1 | 21 / 0 |
| T0 | 21 / 1 | 21 / 0 |

T0 displacement is intentionally static. Ground readback uses the debug uniform and CPU sample on the requested grid. Displacement is a spatial measurement from two masks, not a timing/performance result. Eye scans retain all nonzero row counts from fixed north/east/south/west pedestrian views and exclude transparent background; a single near-horizon row was insufficient in the earlier retained run. Initial and failed evidence is retained, including `probe_before_eye_scan.json`. Default identity fails at K07; explicit `gfx4a_lowSunEnabled=0` compatibility is byte-identical under copied live legacy uniforms. No implicit observer switch hides that difference.

Full run: 0 shader errors, 0 GL errors, 0 page errors, 0 failed requests. Program, mirror, shadow, crossfade and candidate-array gates pass on each profile. Overall `probe.pass` remains `false` because default K07 identity and encode quality are not approved. Fallback-only T3 evidence in `mirror_debug/probe.json` has correct mirrors/motion/crossfade but insufficient connected patches; it must not be advertised as the authored cloudy look.

| Profile | Cloud array w / levels / layers | Puddle array w / levels / layers | Predicted / actual format | Contacts |
| --- | --- | --- | --- | --- |
| T3 | 1024 / 11 / 9 | 1024 / 11 / 3 | BC7, BC7 | `composition_T3_contact.png`; `arrays_T3_contact.png` |
| T2 | 1024 / 11 / 9 | 1024 / 11 / 3 | BC7, BC7 | `composition_T2_contact.png`; `arrays_T2_contact.png` |
| T2M | 512 / 10 / 9 | 512 / 10 / 3 | BC7, BC7 | `composition_T2M_contact.png`; `arrays_T2M_contact.png` |
| T1 | 256 / 9 / 9 | 256 / 9 / 3 | BC7, BC7 | `composition_T1_contact.png`; `arrays_T1_contact.png` |
| T0 | 256 / 9 / 9 | 256 / 9 / 3 | BC7, BC7 | `composition_T0_contact.png`; `arrays_T0_contact.png` |

Contacts are under `/work/evidence/xb4a/`; JSON legends contain the panel order, no text is drawn into images. Every decoded cloud and puddle layer is included. Images were inspected for composition, layer order and nonempty readback, without a hardware/display aesthetic claim. Quality-unapproved candidates are labelled in `probe_inputs.json` and never enter the verified publication manifest.

## XD6 → KTX2

Both encode runs processed 16 sources and 32 single-layer variants. All files were run through the unchanged X0e verifier: 23 pass, 9 fail. 11 pairs qualify for publication; failed pairs are quarantined, including a passing twin when its sibling fails. The adapter exits nonzero. The verified manifest has 11 rows / 22 files; path/twin/UID/metadata/hash checks pass in `schema_publication.json`. Immutable-pin `check_assets` belongs to host publication and was not faked in the box.

| Source | FULL bytes | LITE bytes | FULL PSNR L0 / L2 dB | LITE PSNR L0 / L2 dB | Encode FULL / LITE s | Pair QC |
| --- | --- | --- | --- | --- | --- | --- |
| cloud_clear | 124491 | 45570 | 40.941 / 36.110 | 38.825 / 34.363 | 3.428 / 0.490 | PASS |
| cloud_cloudy | 226256 | 87826 | 35.711 / 31.137 | 34.572 / 30.083 | 4.691 / 1.062 | FAIL |
| cloud_overcast | 191269 | 75590 | 43.184 / 38.345 | 41.342 / 36.030 | 2.805 / 0.886 | PASS |
| cloud_drizzle | 165052 | 65025 | 45.621 / 41.853 | 44.280 / 39.535 | 3.296 / 0.827 | PASS |
| cloud_showers | 239976 | 91179 | 35.077 / 31.188 | 34.720 / 31.637 | 4.033 / 1.406 | FAIL |
| cloud_thunderstorm | 235686 | 90394 | 35.046 / 31.301 | 34.779 / 31.339 | 3.955 / 1.326 | FAIL |
| cloud_fog | 158348 | 57255 | 45.821 / 40.374 | 43.734 / 36.719 | 2.233 / 0.484 | PASS |
| cloud_cold | 233782 | 89129 | 35.866 / 31.091 | 34.422 / 30.210 | 4.007 / 1.065 | FAIL |
| cloud_humid | 197042 | 78728 | 43.418 / 39.388 | 42.332 / 37.874 | 3.356 / 0.925 | PASS |
| puddle_mask_road | 123573 | 47059 | 43.817 / 38.128 | 41.479 / 35.186 | 2.576 / 0.438 | PASS |
| puddle_mask_paver | 117904 | 36663 | 40.795 / 36.245 | 38.936 / 34.356 | 2.694 / 0.449 | PASS |
| puddle_mask_scatter | 184911 | 71363 | 41.193 / 36.624 | 39.801 / 34.798 | 4.835 / 0.866 | PASS |
| fx_splash_sheet | 78770 | 25257 | 38.691 / 34.895 | 37.501 / 34.412 | 2.626 / 0.398 | PASS |
| fx_rainstreak_sheet | 15109 | 6010 | 46.122 / 39.951 | 42.767 / 38.783 | 1.443 / 0.188 | PASS |
| fx_lightning_bolts | 102305 | 34542 | 39.727 / 34.961 | 38.068 / 33.484 | 2.737 / 0.509 | FAIL |
| fx_lightning_intracloud | 79320 | 26797 | 41.083 / 37.291 | 40.021 / 36.760 | 2.149 / 0.330 | PASS |

Determinism: all 32 KTX2 byte comparisons pass, publication manifests byte-equal = `true` (`encode_determinism.json`). Durations are raw CPU encoder wall time and are not game frame/GPU performance. Source hashes, encoder/rule hashes, header/layers/levels and all QC metrics live in `ktx2/encode_results.json` and `ktx2/qc/xd6/`; repeat evidence is in `ktx2_repeat/`.

Compression-effort and filter research did not clear the unchanged mask gate. `mip_real.json` records real-image numeric filter trials; `mip_alignment.json` records aligned/interior comparisons and standalone encoding of a rejected mip. This is not just a border or pixel-shift artefact: the standalone numeric cloud mip also fails. No thresholds, X0e source, image content, or alpha semantics were changed to manufacture a pass. Dense ETC1S numeric masks need an owner-reviewed pipeline solution before publishing all cloud rows.

A histogram-normalized fbm experiment was evaluated without changing runtime; connected-component counts were T3=1, T2=1, T2M=1, T1=4, T0=4. It did not meet the target, so it was not adopted. Raw experiment: `fallback_cdf.json`; the committed fallback remains the verified implementation.

## Suite regression and water graph

Base and final command: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Base worktree uses the same supplied dependencies. Initial pre-dependency baseline is retained separately; the authoritative comparison is `tests_base.txt` versus `tests_final.txt`, matched by exact test name. The whole suite ran after runtime and LUT hook completion; a later QA-only mirror expansion was validated by the final full browser probe. No runtime module changed afterward. No diag run: there is no game-module integration in this package.

| Tree | Tests | Pass | Fail | Skip | Todo | Duration s | Complete |
| --- | --- | --- | --- | --- | --- | --- | --- |
| noibo | 2234 | 2119 | 9 | 105 | 1 | 549.578 | True |
| final | 2259 | 2144 | 9 | 105 | 1 | 601.320 | True |

New failing names = 0; resolved failing names = 0. Raw comparison: `suite_comparison.json`.

| Baseline failing name | Final status |
| --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | same failure |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | same failure |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | same failure |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | same failure |
| X0a all static shader targets exist | same failure |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | same failure |
| all shipped VI/EN keys and text are complete and intact | same failure |
| every J11 CSS rule excludes the desktop HUD | same failure |
| two generator runs produce byte-identical checked-in outputs | same failure |

`node tools/waterbfs.mjs`: base 5/5, final 5/5, exit 0. Logs `waterbfs_base.txt`, `waterbfs_final.txt`; final raster copied to evidence only.

## Static contracts, diff and evidence

All 11 PROVIDES expressions match, evaluated with `new RegExp(re, 'm')` by `check_provides.mjs`; exact spec lines are in `spec_provides.txt`, results in `provides.txt/json`. Runtime imports are inert and allowed; static import check includes dynamic imports and finds no existing game importer. No network API or obsolete WebGL API in the new runtime. Vendored ShaderLib targets are checked by the patch unit test. Existing global patch audit still has 7 missing targets from base; our file targets have no missing entries (`patch_audit.json`).

KNOWLEDGE original prefix: 2479734 bytes unchanged; only the final dated section is appended. Protected files/assets/dependencies are excluded. Optional `lut.js` is an additions-only exception. Exact allowlist, file types, LUT line count and evidence byte count are recorded in `scope_final.json`. Evidence stays below the job cap; KTX2/raster outputs remain outside code Git.

`git diff --stat noibo`:

```text
 KNOWLEDGE.md                       |  15 +
 docs/XB4a_REPORT.md                | 333 +++++++++++++++++++
 docs/gfx/XB4a_SKY.md               | 281 ++++++++++++++++
 js/gfx/lut.js                      |   7 +
 js/gfx/sky/cloud_shadow.js         |  60 ++++
 js/gfx/sky/clouds.js               | 114 +++++++
 js/gfx/sky/index.js                |  21 ++
 js/gfx/sky/sky2.js                 | 184 +++++++++++
 js/gfx/sky/sky_data.js             | 651 +++++++++++++++++++++++++++++++++++++
 js/gfx/sky/tod.js                  |  75 +++++
 tests/fixtures/gfx_xb4a/index.json |   1 +
 tests/fixtures/gfx_xb4a/xd6.json   |   1 +
 tests/gfx_xb4a_clouds.test.mjs     |  43 +++
 tests/gfx_xb4a_data.test.mjs       |  22 ++
 tests/gfx_xb4a_install.test.mjs    |  26 ++
 tests/gfx_xb4a_lut.test.mjs        |  13 +
 tests/gfx_xb4a_static.test.mjs     |  16 +
 tests/gfx_xb4a_tex.test.mjs        |  22 ++
 tests/gfx_xb4a_tod.test.mjs        |  49 +++
 tools/gfx/xb4a_data.mjs            |  67 ++++
 tools/gfx/xd6_tex.mjs              |  87 +++++
 tools/qa/gfx/xb4a_probe.html       | 163 ++++++++++
 tools/qa/gfx/xb4a_probe.mjs        |  65 ++++
 23 files changed, 2316 insertions(+)
```

## Decisions taken

The implementation uses the simplest explicit choices where XD6 is silent: meteorological wind signs in east/south axes; compound cloud class mapping shown above; continuous altitude/tile projection during transitions; one shared RG shadow pair for the one-fetch contract; numeric shadow-mode weight; non-tiling FX tileM placeholder; and a dedicated cloned XD6 texture budget rather than changing X0e material policy. K07 calibration derives from JSON chips and the builder transform, not AI raster sampling. The committed generated subset is deep-frozen. Extra GPU-to-CPU array readback happens once before warm, exposed by `install.ready`; ordinary updates are uniform-only except a changed source/state pair upload.

No cut was needed in the T3 raymarch-lite path or array probe. Rejected assets are retained only as diagnostic candidates. The optional LUT hook is allowed by the explicit provisional-gap section and keeps default X0d behaviour. No game integration, deployment, asset commit or push was performed.

## Self-critique

Procedural fallback clouds can differ substantially in morphology and connected-shadow count from the approved textures. ETC1S quantisation may band masks even where the aggregate gate passes. T1/T0’s single layer loses the two-layer depth impression. The authored horizon cutoff is a hard branch and can reveal a small pop near sunrise/sunset. Compact K07 correction may be perceptible while entering/leaving its narrow elevation support; strict legacy identity cannot also hold there. CPU pair creation/upload at a weather-pair change and startup decoded readback need real-device review; the box does not prove frame-time targets. A small synthetic scene cannot establish how city fog, sky grade, environment reflections and legacy exposure interact across the real game.

## For XB4H

Use authoritative Vietnamese `doy`/tree date and the existing weather clock, not a local seasonal guess. Install behind the assigned flag only after gameplay hooks merge. Remove/hide HPSky externally; reuse its fixed cube/PMREM target and preserve the scene environment texture object. Warm the actual dome scene target and env bake target before Start. Pass the live date/elevation picker to `createLutDriver` if using the hook; do not apply EV twice. Wire key softness/bloom/threshold/fog and per-weather light explicitly, reviewing uniform-shadow sun attenuation to avoid double multiplication. Register cloud-shadow chunks before grid and puddles. Await authored array preparation; create a dedicated XD6 X0e texture system with the cloned budget. See API blocks and host publish runbook in `docs/gfx/XB4a_SKY.md`.

Host publish runbook: rerun the hash-checked adapter; resolve all failed mask QC before treating the complete cloud set as approved; add only verified FULL/LITE files in one assets-storage commit; merge verified rows/files into `content/gfx/textures.json`; serialize ASSETS_SHA repin; run `node tools/check_assets.mjs` against the real immutable pin. Never publish quarantine/processed sources or use the QA candidate manifest as release content.

## Still open

In commit order: data/tod needs owner clarification of strict azimuth tolerance versus integer-rounded design data; the texture tool needs an owner-approved way to satisfy the existing numeric-mask gate for rejected variants; fallback morphology does not meet the authored aerial patch target; sky/probe needs an owner decision on mandatory K07 chip correction versus default legacy identity. Full-game/hardware aesthetics, performance and weather-clock integration remain for XB4H/XH1. These issues are not silently waived by passing composition tests.

STATUS: PARTIAL: đã xong tests, data/tod/chips, tool + encodes, clouds/shadow, sky/install/probe, optional LUT hook và docs; còn theo thứ tự commit: (2) strict azimuth với dữ liệu làm tròn, (3) QC KTX2 bị loại, (4) hình thái fallback, (5–6) identity K07 mặc định.
