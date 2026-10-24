# N1 v3

Opt-in extension of the v2 MakeHuman CC0 pipeline. The owner-approved brief is in
`spec-n1-v3.md`. Generated assets stay outside Git.

Generate the three reference images with the project owner's budgeted CLI:

```powershell
node <oa_image.mjs> --prompt-file tools/char/v3/prompt_male.txt --model gpt-image-2.5-sunburst --size 1024x1024 --quality medium --out <textures> --tag male
node <oa_image.mjs> --prompt-file tools/char/v3/prompt_female.txt --model gpt-image-2.5-sunburst --size 1024x1024 --quality medium --out <textures> --tag female
node <oa_image.mjs> --prompt-file tools/char/v3/prompt_hair.txt --model gpt-image-2.5-sunburst --size 1024x1024 --quality medium --background transparent --out <textures> --tag hair
```

Run `python tools/char/v3/prepare_textures.py <textures>` for this run's retained
outputs. It writes stable names `male.png`, `female.png`, `hair.png` and calibration
JSON without changing originals. Retain original outputs and usage ledger.
Portraits are front/profile sheets. Optional `male.json` and `female.json` beside
them override the calibrated defaults. New generations need their facial landmarks
and hair crop visually checked and recalibrated; prompts alone do not lock pixels.
Hair requires real alpha,
one vertical clump, root at top. Do not flatten alpha onto a background.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python tools/char/v3/build_v3.py -- --id N1_Nam --out <out_v3> --textures <textures> --anim <v1>/N1_Nam.glb --clips all --blend 1
# Repeat for N1_Nu. For lite, use --lite 1 and a separate output directory.
# Rendering uses a GPU: invoke a .ps1 containing the Blender command through:
node tools/qa/gpulock.mjs run --gpu dgpu -- powershell -NoProfile -File <render.ps1>
# render.ps1 command:
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python tools/char/v3/render_saved.py -- <out_v3>/N1_Nam.blend <out_v3>/render
```

Copy full GLBs to `tools/char/out_v3/`, lite GLBs to `tools/char/out_v3_lite/`.
Serve the worktree on a free port in 9520–9539. Use preview `?v=3`:

```powershell
$env:HPW_GPU='dgpu'; node tools/char/shoot_preview.mjs --port 9520 --v 3 --quality full --out <preview>
$env:HPW_GPU='igpu'; node tools/char/shoot_preview.mjs --port 9520 --v 3 --quality lite --out <preview>
python tools/char/v3/sheet.py --root C:/Users/Admin/hp-world-work/char
```

Preview is the character approval scene with the game's lighting/tier materials;
v3 is not yet installed as the live game's player character. Diagnostics exercise
the unchanged game separately. Stats count the visible scene; per-model triangle
and primitive counts are in each build's JSON log. Alpha-masked hair writes depth;
the lite build reduces geometry and uses Lambert shading.
