# XB4a sky and time of day

These modules are an optional graphics package. No game module imports them.
XB4H owns activation, the Vietnamese calendar, removal of HPSky, the existing
environment bake, lights, fog, exposure and bloom. Importing the package does
not register a warm target, allocate a texture, read browser globals or send a
request. Construction owns its allocations; an injected texture system retains
ownership of the arrays it loads.

```js
import { installSky2 } from './sky/index.js';
const sky = installSky2({
  renderer, scene, profile, textures, texManifest, registerWarm, seed,
});
await sky.ready;
sky.update(frame);
sky.info();
sky.dispose();
```

The installer adds its dome and, when diagnostics already exist, sets only
`window.__hp.gfx.sky = { info }`. It does not create that parent object. Disposal
removes only its own diagnostic entry. The returned object contains `sky2`,
`clouds`, `cloudShadow`, `patches: [cloudShadow.patch]`, `ready`, `update`, `info`
and `dispose`. Await `ready` before warm-up when loading authored arrays: the
sky's env material reads their selected top mip once to initialise the CPU
mirror and shadow pair. This readback uses the env program already owned by the
package. Ordinary updates perform no readback or texture upload.

```js
const frame = {
  dt,          // real seconds, for a forced weather transition without a window
  gameDt,      // game seconds, integrated cloud movement; zero freezes movement
  hours, doy,  // local Vietnamese clock and day of year
  sunDir,      // unit array, typed array or Vector3; optional, computed if absent
  sunEl, night,// optional; derived from sunDir when absent
  weather,     // ENV5 rendered sample; see the clock note below
  camera,
};
```

`timefreeze: true` is also accepted as an explicit movement stop. Automation
stops movement by default, as legacy daynight does; the probe deliberately uses
`clouds.setMotionForQA(true)` only for its displacement check. T0 remains static.
Quality comes from the profile ID, never touch input. Construct a new package
for a different profile; shader defines and cache keys stay fixed in a session.

```js
import {
  declinationDeg, sunDirectionAt, keyBlend, lightAt,
  weatherLight, fogDensityMul,
} from './sky/tod.js';

declinationDeg(doy);
sunDirectionAt(hours, doy, out = [0, 0, 0]);
const blend = keyBlend({ hours, doy, sunEl, sunElMax, rising });
// {a: 'K06', b: 'K07', t, mode: 'elev' | 'clock'}
const keyLight = lightAt(blend);
const wxLight = weatherLight(weather);
const multiplier = fogDensityMul(keyLight, wxLight);
```

`tod.js` has no Three dependency. Declination is the Spencer Fourier series
with a 365-day phase. The sun keeps the legacy axes, latitude and solar noon:
east +X, south +Z, height +Y. K05 follows the day's maximum. K03/K04 clamp below
that maximum; day interpolation follows the morning/afternoon elevation branch,
the evening bridge starts at the calculated −8.6-degree crossing, night city
activity follows the clock, and pre-dawn spans −12 to −2 degrees. IDs refer to
the keys in the generated, deeply frozen `sky_data.js`.

The binding calendar-sun gate against XD6's 42 design observations is elevation
error ≤ 0.3° and **rounding-aware azimuth error ≤ 0.6°**. XD6 stores integer
azimuths: even the builder's own fixed-declination formula can differ by
0.498119° from a stored value. The 0.6° gate accounts for this rounding and the
calendar declination approximation. It applies to every observation, with the
original `tod.js` maths. `docs/XB4aFU_REPORT.md` records the measured maxima.

`lightAt` returns shadow softness, bloom strength/threshold, fog multiplier, EV
bias, an exposure multiplier and city lamp/window/shop weights. X0d `bakeLut`
already applies `2^evBias`, so **`exposureMul` is one**. Keep the legacy auto-gain
outside the LUT; do not multiply by the key EV again. Weather light returns
`sunMul`, `skyMul`, `skyDesat`, `ambMul`, `fogMul`/`densityMul`, `shadowDensity`,
`maskBreaks` and a continuous `shadowMode` weight: zero is mask, one is uniform.

X0d's report explicitly marks its seasonal/bridge selection provisional. The
permitted optional hook lets XB4H supply this picker without changing defaults:

```js
const driver = createLutDriver({ data: LUT_DATA, taps, pickKeys: keyBlend });
driver.update({ hours, doy, sunEl, sunElMax, rising, weather: weather.state });
```

The hook resolves returned key IDs against the LUT's complete grades, clamps
the blend and rejects invalid selections. It removes only the replaced seasonal
gap. The blackbody observer and held weather-base-grade gaps remain visible.

ENV5 windows are real/server milliseconds. For exact interpolation, pass
`weather.now` from the **same clock** as `transitionStart`/`transitionEnd`.
`transitionT` can supply an already eased progress instead. The current rendered
ENV5 sample omits its clock; without either field, the pure helper recovers
ordinary transition progress from its rendered `cloud` scalar. That inversion
cannot reconstruct every bridged transition. XB4H should supply the clock for
bridges and late joins. A state-only forced change in `clouds.update` receives a
local 60-second smoothstep window. A first state-only sample is a snapshot.

Fog wiring is `LIGHT.fogDensity * keyLight.fogMul * wxLight.densityMul`.
This factor applies on top of the base density. XB4H must decide how to retire
the legacy additive weather fog/precipitation terms; adding both recipes would
count weather twice. Cloud-shadow uniform mode includes its own `sunMul`;
XB4H must likewise avoid applying that uniform attenuation twice when wiring
the directional light. Mask mode applies the specified spatial shadow factor;
the separately exposed weather light remains available to that integration.

```js
import { createClouds, xd6TextureBudget } from './sky/clouds.js';
const clouds = createClouds({ profile, textures, texManifest, seed });
await clouds.ready;
clouds.update(frame);
clouds.sample(u, v, lod);     // remapped, cross-faded mask
clouds.raw(u, v, layer, lod); // decoded numeric source, for QA
clouds.info();
clouds.dispose();
```

Partial publication manifests are supported. `loadArray(rows, 'mask')` receives
only published `XD6/cloud_<state>` rows, ordered clear, cloudy, overcast, drizzle,
showers, thunderstorm, fog, cold, humid. Missing states retain deterministic
periodic fbm layers. Before warm-up, `install.ready` reads the compact authored
array once and merges it with the gaps into a nine-layer numeric array shared
by the sky and CPU shadow mirror. A complete authored manifest retains its
compressed GPU array. The injected texture system owns the decoded source;
clouds own the merged array and shadow pair.
The render sampler always keeps all nine fallback layers bound while a partial
source is awaiting `prepare()`, including when `prepare()` is never called.
Readback uses a separate `gfx4a_decodeArray` sampler, so compact layer indices
never reach a normal sky/shadow draw.

`info().fallback` is `false` for all authored states, `{ states: [...] }` for
partial publication, and `true` for all procedural states or an array load
error. Every gap therefore remains truthy. One informational message per
instance describes gaps; `loadError` retains decoder failures. The fallback
uses the supplied seed and does not confer publication approval on source art.
Partial readback also matches each missing layer's numeric mean/contrast to a
published reference chosen by coverage distance (+.15 across cloud classes).
Moments integrate the periodic bilinear footprint, including neighbouring texel
correlations, so linear filtering does not undo the contrast match. Only a
mismatch above 10% triggers an affine adjustment; authored layers and
standalone fallback stay intact. Flat references cannot define contrast and are
left out. `info().styleMatches` records the reference, moments before/after and
scale. Both the merged sky array and CPU/shadow pair use these calibrated layers.
Its band-limited periodic fbm starts with a low 64-cell octave (weight .25)
and a 128-cell octave (weight 1), rejecting frequencies above grid/2 on the
min(256, resolution) grid. It centres raw values at .45 with gain 1.15 and
omits histogram stretching. Coverage edges retain the XD6 smoothstep. The fallback C8 gate uses the same 512-square, 600 m top-down frame
as the probe: at least five four-connected patches of at least four pixels on
T3/T2, at least two eye-level shadow edges, and mean cross-fade step at most
0.05 per second. `--fallback-only` forces just the cloud sources procedural;
the probe still checks published puddle decoding in step 7.

Use a **dedicated XD6 X0e texture system** with
`xd6TextureBudget({profiles: BUDGET, rules})`. The helper clones the supplied
budget, sets this package's mask divisor to one and caps T1 at its authored
resolution. Generic material-mask policy halves those sizes and would reject
the required FULL/LITE files. It must remain unchanged for other packages.
The resulting cloud sizes are T3/T2 1024, T2M 512, T1/T0 256. The ordinary X0e
loader still chooses formats, mip levels, worker limits and storage accounting.

Each state uses XD6's coverage smoothstep, softness, base darkness, silver rim,
high veil, altitude and speed range. Both masks are remapped **before** mixing.
Every dome ray, self-shadow tap and veil tap uses a grazing mip footprint:
`clamp(log2(1/max(sin(el),.05))*1.25, 0, log2(resolution))` (veil at least mip 1).
Density fades with smoothstep from ray Y .025 to .20. The CPU mirror uses
`cloudViewAt(sinEl, resolution)`; sampler helpers retain their explicit `lod`.
Ground shadows retain their physical penumbra mip, independent of the view ray.
The shadow pair stores their raw values in R/G, rebuilt only when a state pair
or source changes. Updating the blend is a uniform change. A continuous
interpolation of altitude/tile shares one sampling frame during transitions.
Wind uses meteorological bearings: summer from southeast, winter/cold from
northeast, otherwise east. Its offset integrates game time in metres.

```js
import { createCloudShadow } from './sky/cloud_shadow.js';
const shadow = createCloudShadow({ clouds, profile });
shadow.update(frame);
shadow.sample(x, z, sunDir); // {mask, direct, ambient}
shadow.uniforms;
shadow.patch;
```

Projection is `(worldXZ + sunXZ/sunY * altitude + sampleOffsetM) / tileM`.
Cumulus uses 6000 m; stratus 9000 m; cirrus 14000 m. Cb cells/anvil use the
cumulus low layer, cold stratocumulus uses stratus, and humid's dominant high
veil uses cirrus. Blur chooses a mip from the authored penumbra range and sun
cone; there is no blur pass. A single RG fetch returns both states. Below the
specified sun-height cutoff, a uniform branch returns direct/ambient factors
of one and performs no fetch. Mask mode scales direct by `1-density*mask` and
ambient by `1-.10*mask`. Uniform mode applies its sun multiplier and any
authored moving breaks. `gfx4a_shadowDebug` exposes the raw ground mask for QA.

```js
const patch = {
  id, appliesTo(material), transform(shader, renderer),
  cacheKey, uniforms, xb3Chunks,
};
// Run inside the existing owner's onBeforeCompile chain:
previousOnBeforeCompile.call(material, shader, renderer);
if (patch.appliesTo(material)) patch.transform(shader, renderer);
// Include patch.cacheKey in the owner's stable customProgramCacheKey.

// XB3 composition:
for (const entry of patch.xb3Chunks) library.registerChunk(entry.slot, entry);
```

The patch accepts only built-in lit Lambert/Phong/Standard/Physical materials.
It inserts code after whole `common` and `lights_fragment_end` include lines,
each required exactly once. Missing or duplicate targets throw
`xb4a: missing <chunk>`. A marker makes transformation idempotent, including
when XB3 already registered the chunks. Vertex shaders remain unchanged; world
position comes from `vViewPosition` and `viewMatrix`. Every added symbol starts
with `gfx4a_`. Uniform objects are shared by reference. `frag_pars` holds
declarations/helpers; `light_end` holds only statements inside `main`.
XB4H's order is cloud shadow, city light grid, then puddles.

```js
import { createSky2, skyColorJS, lowSunDesat } from './sky/sky2.js';
const dome = createSky2({ profile, clouds, registerWarm });
dome.mesh;
dome.envMaterial;
dome.uniforms;
dome.setFlash(intensity, azimuthRad);
dome.update(frame);
dome.dispose();
skyColorJS(direction, {
  uniforms: dome.uniforms, clouds, cameraPosition: camera.position.toArray(),
}); // scene-linear
skyColorJS(direction, { sunDir, chip: true }); // XD6 builder observer
```

The dome writes far-plane depth, draws at legacy render order, uses BackSide
and does not write depth. Scattering imports `skyGLSL()` read-only. It retains
the sun disc/glow, moon, stars, night/ground fill, display gain, saturation,
haze and altitude grade. The env variant omits the sun disc and stars, and
retains ground fill. Sky/flash changes are uniform-only. Lightning adds the
authored scene-linear contribution inside the bolt's azimuth cone.

XB4aFUFU softens that 40° cone with a squared smoothstep and a vertical Gaussian
centred at elevation 30°. The peak remains six scene-linear units; the same
contribution illuminates the cloud base and high veil. `setFlash` still sets an
immediate clamped intensity, with no implicit timer or decay. An optional driver
uses the pure, seeded real-millisecond envelope:

```js
import { flashEnvelope, createFlashDriver } from './sky/flash.js';
const flash = createFlashDriver({ sky2: dome, seed });
flash.trigger(nowMs, azimuthRad);
flash.update(nowMs); // call each frame with the same real/server clock
flashEnvelope(elapsedMs, seed); // 40 ms attack, 160 ms release, smaller second pulse
```

T3 takes the authored eight ray steps through two layers. T2 uses two layers
with an offset self-shadow sample, T2M two layers, T1/T0 one layer. Neither
profile nor weather rebuilds a material. Warm registrations use `scene` for
the lit-scene dome and `post` for the env material's empty lighting scene.
Pass a linear `postRT` when calling X0d `warmAll`, and warm the actual env bake
configuration before Start. Standalone QA uses `compileAsync` on its actual
scene/target combinations. An extra canvas observer would otherwise introduce
a tone-mapping variant absent from the game's linear scene pipeline.

The low-sun correction is generated from the approved K07 JSON chips by
inverting the builder's display transform. It adjusts scattering K by view
height and sunward angle, with compact elevation support ending before the
other reference keys. The away horizon stays unchanged. Uniform
`gfx4a_lowSunEnabled=0` remains an explicit legacy compatibility observer.
Probe identity uses the default `gfx4a_lowSunEnabled=1` at K05, C8, overcast,
thunderstorm and K12, all outside the compact low-sun support. Each paired
HPSky comparison must have mean ΔE ≤ 0.5 and p95 ≤ 1. Clouds and flash are
disabled for this bare-sky observer and both domes share live legacy uniforms.
K07 is reported separately as **intended design delta**, with ΔE mean/p95 for
both with-fix and without-fix renders against HPSky. It is a design-chip
comparison and does not enter the identity gate. C4_variant retains its
composition and JS/GPU mirror observations.

`skyColorJS` returns before tone mapping/encoding. With `chip:true` it evaluates
the exact bare-model observer used by XD6, without disc, clouds, moon, stars,
haze or display grade. The caller applies the builder's display gain, exposure,
ACES and sRGB encoding. It is not a LUT and does not apply EV itself.

For XB4H, take `doy` from the authoritative Vietnamese calendar/tree date hook.
The package does not choose or seek that source. Keep XD6's June date pins for
the summer sunset variants. Remove/hide HPSky outside this installer, use
`envMaterial` in the existing cube/PMREM bake, and preserve the **same environment
texture object and fixed PMREM target** across updates. Wire the exposed key
light, weather light and LUT selection before enabling the feature flag.

```sh
node tools/gfx/xb4a_data.mjs --design /path/to/XD6
node --import ./tests/net/register.mjs --test tests/gfx_xb4a_*.test.mjs
node tools/gfx/xd6_tex.mjs --design /path/to/XD6 --img /path/to/XD6/img --out /external/xd6 --jobs 2
node tools/qa/gfx/xb4a_probe.mjs --smoke
node tools/qa/gfx/xb4a_probe.mjs --ktx2 /external/xd6 --out /external/probe
```

The texture adapter accepts only indexed `_tile` cloud/puddle files. It converts
all masks/FX to numeric Rec.709 luminance, uses X0e's single-layer mask packer,
and verifies the unchanged mask gate. It writes FULL and LITE files, quality
records, per-file encode durations and `xd6_rows.json`. Each variant tries the
default first, then higher ETC1S efforts 3/4/5, effort 5 with box/tent/mitchell/
kaiser/lanczos4 mip filters, then quality 240 at effort 5 with lanczos3. It stops
at the first unchanged-verifier pass. The packer's numeric input is RGBA8 and
default quality 255 is already maximal; no alternate bit-depth path is exposed.
Only encoder settings vary; references, mask thresholds and X0e stay unchanged.
`encodingChoices` records each file's selected settings, hash and publication
status, including quarantine; `*.attempts.json` retains every trial. If none
passes, the candidate with the highest worst-mip PSNR is retained as evidence.
It continues through both variants to preserve failure evidence. Any failed row is excluded from
the manifest and its pair stays in `quarantine/`; the command exits nonzero.
Never publish that directory. Two complete runs compare KTX2 and manifest
bytes; duration logs are deliberately separate from deterministic outputs.
XB4aFUFU extends the fallback search to effort 0/1 and the already exposed
catmullrom/lanczos6/lanczos12/blackman/gaussian/bell/b-spline mip filters (effort 5,
quality 255). A rejected variant therefore retains up to 19 attempts. The
verifier and both L0/L2 34 dB gates stay unchanged. A passing sibling of a
rejected variant remains quarantined with its row. `--only` writes a subset
manifest; retain/audit the complete approved manifest when combining retries.
The XB4aFUFU audit retained 194 distinct attempts across 32 variants (113 prior
settings plus 81 additional settings). None of the nine failing variants was
rescued: the verified manifest still has 11 rows/22 files and five quarantined
pairs. `docs/XB4aFUFU_REPORT.md` records the unchanged gates and evidence paths.

The probe serves only the repository and its fixed local evidence prefix. Its
import map supplies a no-op asset-lighting shim solely to avoid `assets.js`'s
module-scope GLB preload hints while comparing the actual legacy dome. It does
not replace HPSky source or its sky model. Images contain no drawn text; legends
are JSON. For diagnostic testing of rejected encodes, `--include-quarantine`
builds a visibly unapproved QA manifest. Its quality failures still make the
probe exit nonzero; the normal loader uses only verified publication rows.
Eye-level shadow checks inspect all ground rows in four fixed cardinal views,
ignore transparent background, and retain row counts in JSON.
The JS/GPU observer checks both cloud settings under normal weather and flash
uniforms at zenith and the two horizon directions.
Probe step 7 verifies the published cloud subset's predicted format, selected
dimensions, mip count and authored layer count, then verifies the merged array
at the profile resolution with all nine runtime states. Missing states stay
explicit in `fallbackStates`; a gap is never counted as an authored layer.
Puddles still require all three verified rows. The follow-up report records
both the verified-manifest run across five profiles and separate fallback-only
T3/T2 runs.
The additional `styleFade` step renders authored/fallback raw masks, their .5
mix and a real scene transition at 0/30/60 seconds. Numeric full-tile luminance
mean/stddev must agree within 10%; the raw midpoint mean must equal the two
endpoints' average within 1/255. Its program count must stay unchanged. Scene
lighting/coverage continue their weather interpolation; source-style metrics
do not conflate those intended weather changes with a texture mismatch.
The final XB4aFUFU run passed this step on T3/T2/T2M/T1/T0: source mean differed
by at most 0.032686% and contrast by at most 1.775793%, with zero extra programs.
Its fallback C8 mean absolute four-neighbour Laplacian fell from 1.092190011 to
0.655542895 at seed 1480733761 and from 1.087049108 to 0.659252846 at seed 19
(the same deterministic source grid on T3/T2). These are numeric mask checks;
the report retains the earlier failed candidates and full software-probe limits.
`?cost=1` exposes `window.xb4aCost.draw(variant)` for XH1, with `baseline`,
`sky-clear`, `sky-cloudy`, `cloud-shadow` and `combined` variants; software evidence
contains no timing result. SwiftShader proves shader composition and paired
readback consistency, not display colour accuracy or GPU performance.

Host publication:

1. Rerun the adapter on the original, hash-checked design directories. Inspect
   failures and contact sheets; every published row needs both quality gates.
2. In one `assets-storage` commit, add only the FULL/LITE paths listed in the
   verified `xd6_rows.json.files`. Do not copy processed PNGs, quarantine, QC,
   source art or probe images.
3. Merge those verified `rows` and `files` into `content/gfx/textures.json`,
   retaining the existing manifest's rows, uniqueness and encoder/rules data.
4. Use the serialized `ASSETS_SHA` repin queue. Update manifest and pin together
   after the reviewed storage commit is locally available; only one repin may
   be in flight.
5. Run `node tools/check_assets.mjs` against the real pin and both variants.
   Release tooling owners also ship X0e's decoder/content rows. This package
   publishes nothing and changes neither asset pins nor service-worker policy.
