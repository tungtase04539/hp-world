# N1 male everyday walk, 24 October 2026

Selected **Text-to-Motion prime**, retargeted onto the existing male rig
`01a16bd8-61b1-76e8-8534-992f573f716e`. No new rigging.

Compared nine rendered poses per candidate against nine poses of Walking Woman
#1. Prime has a slight forward body inclination, longer alternating strides and
small bent-arm swings near the waist. Casual Walk #30 keeps the arms straighter
and relatively still, with a less fluid-looking step. Prime is the more natural
everyday performance here. Compared with the female reference, its shoulder and
body inclination, stride length and arm timing are visibly different; the female
performance stays more upright with narrower stepping and a different hip rhythm.
Evidence outside Git: `meshy/walk_v3_comparison.jpg` and
`meshy/out/walk_review_{casual,prime,female}/`.

Exact supplied prompt (prime, 4 seconds):

> young man walking relaxed at a steady pace, shoulders loose, arms swinging naturally and close to the body, slight easy bounce

| Trial | Task | Actual credits |
|---|---|---:|
| Catalog #30 Casual Walk | `01a16c69-f7e9-7778-b26c-27f5be4b74c9` | 3 |
| Prime motion | `01a16c6b-1aa8-7635-90c9-97d5d163d2b7` | 10 |
| Prime retarget | `01a16c6b-b24e-76bc-a6c8-f261ad02a74b` | 3 |

**16 / 40 credits**, balance **2698 → 2682**. Cumulative experiment ledger
**402 → 418**; this script enforces cumulative ceiling **442 = 402 + 40**.
Receipts, handles and all downloaded assets stay under external `meshy/out/`.

`Walk` is the selected 4-second prime clip. The previous #40 performance is
retained as `WalkHappy`, labelled **Đi vui vẻ**. Full/lite each have ten clips,
24 joints, 29900/14900 triangles and 2048/1024 PNGs. Both pass Khronos validator
with **0 errors / 0 warnings**. All nine previous animation tracks, including
old Walk → WalkHappy, retain exactly identical keyframe times and values after
export (maximum sample difference **0**). Existing Walk/Run root normalization
keeps the new walk in place while retaining vertical motion and joint rotations.

Previous files preserved as `web/{full,lite}/N1_Nam_v2.glb` and
`video/N1_Nam_dong_tac_v2.mp4`; selection preserved as `selection_v2.json`.
Female full/lite/video SHA-256 values match the pre-change records.

## Reproduce

From the char-n1 worktree:

```powershell
node tools/char/meshy/walk.mjs
# Review both candidates before selecting:
node tools/char/meshy/walk.mjs prime
node tools/char/meshy/export.mjs male
node tools/char/meshy/validate.mjs male
node --test tools/ai/meshy.test.mjs tools/char/meshy/merge.test.mjs
```

Copy checked-in `make_videos.sh` and `render_anim.py` to external `meshy/video/`.
From `C:/Users/Admin/hp-world`:

```text
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gpulock.mjs run --gpu igpu -- bash C:/Users/Admin/hp-world-work/meshy/video/make_videos.sh Nam
```

Without character arguments, video generation still processes both Nam and Nu.
Invalid character arguments fail before deleting frame directories. Blender
Python errors propagate via `--python-exit-code 1`. CPU comparison frames used
`render_anim.py --cpu --clips Walk --samples 9 --res 360x540`; sample directories
must be empty and summaries record actual sampled frames. Six additional poses
each of exported Walk/WalkHappy were inspected in `out/walk_review_export/`.

Twenty existing offline tests pass. Independent Blind Hunter and Edge Case
Hunter reviews prompted atomic JSON saves, preservation of recorded selection
on reruns, explicit sample metadata and rejection of stale sample directories.

Final Nam-only nested-lock video command exited **0**. Output:
`C:/Users/Admin/hp-world-work/meshy/video/N1_Nam_dong_tac.mp4`, **69.7 seconds**,
**7323610 bytes**, H.264 **720x1080 / 30 fps**. All ten rendered PNG counts and
loop-adjusted segment durations agree. Six decoded MP4 samples (Idle, Walk,
Run, Wave, Pocket, WalkHappy) were inspected; Vietnamese labels render correctly,
including “Đi vui vẻ”. Female GLBs and MP4 remain byte-identical. Evidence:
`meshy/video/qa_walk/{sheet.jpg,summary.json}`, `walk_preservation_qa.json` and
`walk_video_run.json`, outside Git. The run receipt records a local queue-only
polling preload used after other GPU tasks repeatedly acquired the lock first;
both original GPU exclusion/ownership checks and heartbeats remained active.
