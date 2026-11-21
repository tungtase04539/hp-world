# School film capture

This tool captures frames 0–1199 of the tribute film from a packaged build. It
starts a temporary production-mode PGlite memory server on ephemeral loopback
ports, joins 128 real WebSocket actors, and creates their approved identities,
wardrobe, board messages, flower contributions and class photo through the real
HTTP APIs. Generated session material stays in memory. Nothing is deployed.

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs --out E/owner/v3-shots --version v3
timeout 900 node tools/promo/school/finish_school.mjs --input E/owner/v3-shots --version v3
```

The dry-run packager may finish writing the package and then fail its deliberately
disabled Wrangler auth check; inspect `E/dist/version.json` and the build log.
Capture refuses a missing package. FFmpeg defaults to `E/ffmpeg`; use `--ffmpeg`
or `FFMPEG_PATH` for a native local installation.

For the master, use `--size 2160x2880 --crf 12`. `--samples --measure` acquires the
GPU lease and captures at least 30 frames per shot for timing, saving six PNGs
spread over each shot. `--probe` saves three PNGs. Ordinary offline capture uses
the job's explicit no-lock waiver; run at most two instances. `--only` accepts a
comma-separated list of complete shot IDs. Independent gate captures differ in
walking-rig phase, so split work only at authored cuts, never within a shot.

The loopback static server serves one QA response substitution in packaged
`js/main.js`: world animation phase reads `window.__schoolSimTime` when supplied.
These response overrides do not edit the package. Native startup timing is required
for online spawn correction; the offline-city HTML bootstrap is not used here.
Once all replicated actors and assets are ready, the capture holds network pose
updates and replays their real rigs at fixed 60 Hz. Labels are canvas UiText from
authenticated identity rows, with game fonts and moderation. The release name
tag cap and declutter policy are untouched.

`--continue-rise <PROMOB camera JSON>` optionally records a two- or three-second crane in the
same browser immediately after frame 1199 (currently frames 1200–1379). It preserves the actors, their mixer
instances and clock, and emits `f07_vuon_len.mp4` separately. The school finisher
always takes exactly the seven school clips and excludes this continuation.

The owner's 13:12 revision keeps this school segment at 20 seconds and changes
its final shot to golden hour. A daylight handover keeps the crane at the same
clock and exposure; PROMOB owns the full film timeline, extended to 50 seconds by
the owner's 13:24 revision. The end-card and city requests also belong to PROMOB. City rows in this branch's original
film JSON remain untouched for that merge.

The director's foreground check uses a conservative 1.65 m projected silhouette:
17 people exceed 12% of frame height at the reveal. Twelve near plates are
non-overlapping and avoid the backdrop headline. The class photo fades in six
front-row plates below faces after one second. Drum entries in the JSON
are impact beats; capture starts the game's 90 ms stick swing five frames early
so its sampled maximum lands on frames 0/30/60/90/120.

Every shot sidecar records build SHA, GPU, TIER, canvas, MSAA, exact frame interval,
lighting checks, authenticated actor counts, activity receipts, clearance,
settling and errors. The finisher checks 1200 frames, 20 seconds and 60 fps with
ffprobe, decodes the whole file and makes a 12-frame contact sheet. It publishes
the corresponding segment into the task's shared handover directory.

## PROMOA2 targeted reshoot

The three revised shots are `f01_cong_mo`, `f04_bang_tri_an`, and
`f06_anh_lop`. The class group uses two tight staggered rows, morning golden
light facing the stage, 1.3 exposure, a chest-height push, and a flash followed
by collective applause on local frame 90. A capture-only frame raises the
existing canvas backdrop artwork; no product geometry or text changes. The
board holds six API-accepted messages in a two-column canvas layout, using the
game's UiText/moderation path, with an IK reaching gesture and stationary feet.
Fifteen welcoming actors flank the unchanged gate opening.

Save the previous shared master as `E/base-schoolA_master.mp4`, then render
only those three IDs with `--only`, `--size 2160x2880 --crf 12`. Use separate
output folders for parallel processes. Put their three MP4/JSON pairs together
in `E/master-reshoot`, then run:

```sh
timeout 1800 node tools/promo/school/replace_school.mjs \
  --source E/base-schoolA_master.mp4 --input E/master-reshoot --publish
```

The replacement tool verifies every clip, remuxes the approved shots without
encoding them again, checks all 1,200 frames and compares decoded hashes for
the 600 unchanged frames. Publication preserves `schoolA_master.prev.mp4` and
refuses to overwrite a shared master that has changed since the source copy.
The last yard shot, handover and C1 are unchanged.

## PROMOD school V2

`crowd.mjs` keeps the first 64 approved identities and adds 64 policy-valid,
invented identities. The isolated server loader raises only its AOI cap to 140;
the static capture response raises the avatar cap to 140 and the full-rig radius
to 400 m. Greeting recovery also retains the real rig. Release multiplayer
limits remain unchanged. Ten actors walk through the yard; four background
passers appear behind the flower stall. Tags remain capped at twelve.

Publish `--gatesign-stills --only f01_cong_mo` first, followed by native
`--samples` for f01/f02/f05/f06b and `--continue-rise` using the shared
`cityB_rise_provisional.json`. The gate board values are day 0.42/night 0.30.
School and continuation sidecars record full-rig counts; final captures fail
if a visible actor loses its rig. Continue C1 in the same browser as f06b.

```sh
timeout 1800 node --import ./tests/net/register.mjs tools/promo/school/capture_school.mjs \
  --build E/dist --size 2160x2880 --crf 12 --version v2-final \
  --only f01_cong_mo,f02_chao_co,f05_tang_hoa,f06b_san_hoang_hon \
  --continue-rise /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/cityB_rise_provisional.json \
  --out E/master-final --ffmpeg /Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/bin/ffmpeg
timeout 1800 node tools/promo/school/replace_school.mjs \
  --source E/base-schoolA_master.mp4 --input E/master-final \
  --only f01_cong_mo,f02_chao_co,f05_tang_hoa,f06b_san_hoang_hon \
  --version PROMOD-v2 --out E/owner/schoolA_master_v2.mp4
```

The remux checks both decoded pixels and original compressed packet hashes for
all retained shots. Do not use the older `--publish` option for V2; it targets
the V1 shared master. Publish under the separate V2 names after verification.
