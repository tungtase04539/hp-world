# BEAUTY2 capture

Local-only photographs of the packaged game, using the production remote-avatar
renderer and full N1 models. No shipped game files are changed. Run on Apple
Metal through `gpulock`; the HTTP server chooses an ephemeral loopback port.

```sh
timeout 6600 env HPW_NO_DEPLOY=1 node tools/qa/gpulock.mjs run --timeout-sec 6300 -- \
  node tools/qa/beauty2/capture.mjs --build E/dist --queue E/beauty2-queue --minutes 95
```

The default build SHA is `e849a3a4ed684bb41fc392241e58077d89226055`; use `--sha`
for a deliberately different packaged build. JPGs and `capture.json` go to
`E/beauty2-candidates` (override with `--out`). Runtime errors are recorded, and
each photo requires loaded full models with no fallback or compatibility rig.

Submit numbered JSON files to the queue, each containing a `steps` array. Steps
can contain `evaluate` (a JavaScript expression, or an invoked async function),
`camera: {eye, target, fov}`, `hour`, `viewport: {width, height}`, `wait` in ms,
`key`, `click` (selector), `file` (JPG basename), or `stop: true`. Put `stop` last
to close the browser, server and GPU lease. Use 1920x1080 or 1080x1350 only.

`window.__beauty.place(rows, focus)` stages cast members by `id`, `x`, `z`,
optional `y`, `yaw`, `speed` and existing network `state`. The cast contains two
actors for each of `hs`, `hs_bow`, `hsw`, `cn`, `le` and everyday `none`.
School looks go through `remote.nqLooks`; gender and everyday outfits go through
the existing appearance codecs. `emote(id, 1)` waves; `emote(id, 3)` cheers.
Use at most four school look/gender template combinations at once, including
the local player. Disable the local uniform when staging the cn/le quartet.
The phone state is not a full-model photo-taking pose; do not label it as one.

The capture receipt stores the GPU, tier, time, camera, dimensions, mesh details
and actual `n1Status()` for every staged remote actor. Camera world Y near 3.6
is eye height above this campus's yard, whose surface is near Y=2.

Select 12-16 rows in a JSON array with `source` (candidate filename), `file`
(delivery filename) and `caption` (Vietnamese). Audit the completed session:

```sh
node tools/qa/beauty2/verify.mjs E/beauty2-candidates/capture.json E/selection.json
```

BEAUTY2 evidence retains the numbered placement/camera queues and the selection
mapping under `E/`; photos, captions and the contact sheet are delivered outside
the repository. Neither evidence nor build output belongs in a commit.
