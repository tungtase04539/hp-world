# NPC4 occupational pilot

Owner authorization: 24 October 2026, “Làm toàn diện hết”; P1–P6, at most
600 Meshy credits and USD 8 for images. This is an asset pilot, with no game
integration, push or release. The parent `NPC4_SPEC.md` remains the design source.

Heavy outputs and API receipts stay in `C:/Users/Admin/hp-world-work/npc4/`.
Only the tools, dialogue, candidate presets and sanitized review report belong
in Git. Keys are read exclusively from the owner's existing files.

## Commands

Run from this worktree. Image jobs are in external `concept/prompts.jsonl`.

```powershell
node tools/ai/oa_image_bulk.mjs --in C:/Users/Admin/hp-world-work/npc4/concept/prompts.jsonl --out C:/Users/Admin/hp-world-work/npc4/concept --cap-usd 40 --local-cap-usd 8
node tools/npc4/pipeline.mjs
node tools/npc4/youth.mjs
```

The main pipeline uses exactly three workers, each awaiting its current remote
task before submitting its next task. Youth motion waits for all six character
pipelines to finish. Do not run a second pipeline process concurrently. Existing
handles and ledger tags resume existing tasks rather than creating duplicates.
Unknown POST outcomes require reconciliation; never repeat a timed-out POST.

GPU commands live in shell files and acquire the machine GPU lock:

```powershell
& 'C:/Program Files/Git/bin/bash.exe' tools/npc4/gear.sh
& 'C:/Program Files/Git/bin/bash.exe' tools/npc4/make_videos.sh
node tools/npc4/validate.mjs
python tools/npc4/contact.py
node tools/npc4/presets.mjs
node tools/npc4/report.mjs
```

`watch.mjs` invokes the video shell file when completed character receipts appear.
Rendering is serial under the GPU lock. `export_cpu.sh` performs background
import/export without rendering while the GPU is occupied. The Node wrapper
preserves executable paths with spaces on Windows. No browser or web server is
needed.

When the shared GPUs are busy, set `$env:HPW_NPC4_CPU='1'` before invoking
`make_videos.sh`. This selects Cycles **CPU**, 16 samples with denoising and eight
CPU threads, at 360×540/12 fps. It performs no GPU work. This is the final preview
configuration used for this pilot; it supplies no game GPU performance result.

## Pipeline and limits

- Image: `gpt-image-2.5-sunburst`, medium, 1024×1536, four separate views per
  fictional character. The 24 prompt strings are retained outside Git.
- Meshy: explicit `meshy-7.1`, standard geometry, 2K texture, multi-image,
  PBR, A-pose, no automatic initial reduction. Remesh target 6,500, then rig.
- Each base has two 2K retextures, using original UVs. Export asserts triangle
  corner/UV compatibility before transferring material to the animated skin.
  Rigging may split seam vertices, so raw vertex counts need not match the
  unrigged retexture source.
- Export derives two head geometries for every look; near ≤6,900 triangles,
  LOD ≤1,900 before separate removable accessories. Four normalized skin
  influences per vertex, original 24-bone rig, glTF metres/+Y up.
- Original rig PBR materials replace the reduced material returned by the
  animation service. Near/LOD use lossless PNG color at 1024/512 and normal/ORM
  at 512/256. The full-resolution API sources remain archived.
- Each MP4 renders the exported near GLB, its work clip and one complementary
  action. Pupil preview uses three separate look/head combinations.
- Custom prime motions: serving soup, handing over a parcel, gentle elderly
  exercise, seated guitar, teenage group walk. The catalog supplies heavy carry
  (611) and elderly walk (626); its names are verified from the local snapshot.
- Maximum planned paid work: 482 credits, including all five custom motion
  retargets. Credit use is measured from per-task receipts, not balance deltas.
- The elderly exercise receives a local analytic two-bone leg correction and
  baked foot orientation. Its gentle first half plays forward and backward to
  discard the unwanted final squat. It uses joint heads because imported bone tails are
  unreliable. `audit_cpu.sh` samples all six work clips and fails if a stationary
  clip's foot marker range exceeds 5 cm. This is a screening test, not a full
  stance/contact acceptance result.
- `repack_png.py` compares decoded pixels before lossless PNG repacking. It
  preserves the full-resolution source archive and changes no decoded pixels.

## Review boundaries

The contact sheet contains actual 3D renders; `concept_contact.jpg` separately
contains image inputs. Gear exports are original small procedural assemblies
with socket metadata; exploded source layouts need attachment before gameplay.
The video props follow sampled hand positions and are a preview, not a contact
constraint or a runtime IK implementation.

There are 72 **candidate** look/head/gear presets and 12 head geometries. This
does not establish 72 human-approved identities. Five-person blind recognition,
the 5 cm foot/contact acceptance threshold, final prop intersections, game
district/schedule uniqueness and runtime performance require their own review.
No in-game performance or human acceptance result is inferred from these assets.

Pricing references verified during this run:
[Meshy API pricing](https://docs.meshy.ai/en/api/pricing),
[OpenAI image generation](https://developers.openai.com/api/docs/guides/image-generation).
