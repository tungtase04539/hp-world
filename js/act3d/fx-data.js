// from design/activities3d/effects/effects.json, 31/10
// Claude Design, Phố Cảng, self-made. Owner runtime overrides live in fx-timeline.
export const FX_DATA = {
  "schema": 1,
  "units": { "time": "ms from the effect trigger", "length": "metres on the table (board pitch 0.08 xiangqi / 0.075 chess)", "colors": "Phố Cảng token names; 3D-only colours are listed under materials" },
  "tiers": {
    "3": "full: particles, CanvasTexture word sprites, colour grade via tone-map uniforms",
    "2": "full minus 40% particles",
    "1": "particles x0.35, no colour grade pass (piece + table material lerp only)",
    "0": "no 3D particles; words and confetti become DOM overlay (z-hud), grade = DOM vignette"
  },
  "materials": { "woodDust": "#D9C29A", "woodDustDark": "#8A6A44", "paperRed": "#C8321F", "paperGold": "#F2B53A", "paperCream": "#FFF1DC", "goldInlay": "#C9A23A" },
  "easing": {
    "lift": "cubic-bezier(.2,.8,.2,1)",
    "slide": "cubic-bezier(.45,0,.2,1)",
    "pop": "ballistic: vy0 1.15 m/s, g 9.8, spin 1.5 turns",
    "stamp": "cubic-bezier(.2,1.4,.4,1)",
    "unfurl": "cubic-bezier(.3,1.25,.5,1)",
    "topple": "cubic-bezier(.55,0,.9,.4) then 2 damped bounces 60/25 mm-rad",
    "fade": "linear"
  },
  "effects": {
    "capture": {
      "durationMs": 900,
      "frames": [
        { "t": 0, "dur": 120, "what": "attacker lifts 18 mm", "ease": "lift" },
        { "t": 120, "dur": 180, "what": "attacker slides to the target square", "ease": "slide", "sound": "sfx-chess-slide" },
        { "t": 300, "dur": 0, "what": "impact: crisp wood clack; attacker settles 18 mm -> 0 in 90 ms", "sound": "sfx-chess-clack" },
        { "t": 300, "dur": 420, "what": "captured piece pops up 60 mm, spins 1.5 turns, lands on the captured row at the player's table edge", "ease": "pop" },
        { "t": 300, "dur": 520, "what": "wood-dust puff: soft round sprites drift up 40 mm and fade", "particles": "woodDust" },
        { "t": 300, "dur": 240, "what": "impact ring decal scales 0.6 -> 1.4 and fades", "color": "accent-soft" }
      ],
      "particles": { "woodDust": { "count": { "3": 16, "2": 10, "1": 5, "0": 0 }, "sizeM": [0.006, 0.014], "lifeMs": [380, 560], "colors": ["woodDust", "woodDustDark"], "alpha": [0.6, 0], "spreadM": 0.03, "riseM": 0.04, "texture": "64 px radial soft disc, shared" } },
      "variants": { "xiangqi": "flat disc piece; dust spawns around the disc rim", "chess": "captured piece tips over first (90 ms) then pops; knight keeps its facing" },
      "reducedMotion": [{ "t": 0, "dur": 150, "what": "attacker cross-fades to the target square (no lift, no slide)" }, { "t": 0, "dur": 150, "what": "captured piece fades out; appears on the captured row", "sound": "sfx-chess-clack" }, { "t": 0, "dur": 150, "what": "impact ring shows and fades, no scaling" }],
      "tier0": "slide 180 ms + instant swap; no dust; 2D ring flash via decal opacity only"
    },
    "check": {
      "durationMs": 1100,
      "frames": [
        { "t": 0, "dur": 0, "what": "checking move lands (normal capture/move effect first)" },
        { "t": 60, "dur": 800, "what": "threatened General/King gets the check ring; pulses twice 1.0 -> 1.12", "color": "alert", "ease": "fade" },
        { "t": 60, "dur": 600, "what": "attack line from the checking piece to the General, dashed, alert at 70%", "color": "alert" },
        { "t": 80, "dur": 240, "what": "word sprite 'Chiếu!' stamps in above the General: scale 1.3 -> 1.0, brush wipe left -> right", "ease": "stamp", "sound": "sfx-drum-chieu", "word": { "text": "Chiếu!", "style": "check" } },
        { "t": 920, "dur": 180, "what": "word fades; ring stays steady until the check is answered", "ease": "fade" }
      ],
      "word": { "paper": "bg", "ink": "alert", "edge": "accent", "contrast": "alert #B3261E on bg #FFF6E6 = 6.2:1 day; night uses the same paper slip so the ratio holds", "heightM": 0.11, "billboard": "faces the seated camera, never rotates with the board" },
      "variants": { "xiangqi": "word 'Chiếu!'", "chess": "word 'Chiếu!' (Vietnamese players say chiếu for check too)" },
      "reducedMotion": [{ "t": 60, "dur": 150, "what": "ring + word fade in, no pulse, no stamp scale; attack line static", "sound": "sfx-drum-chieu" }],
      "tier0": "ring decal + DOM word chip at bottom-centre ('Chiếu!' in an alert chip with icon) — never colour alone"
    },
    "win": {
      "durationMs": 2600,
      "frames": [
        { "t": 0, "dur": 300, "what": "mating move lands; word 'Chiếu bí!' (xiangqi) or 'Chiếu hết!' (chess) stamps in", "ease": "stamp", "sound": "sfx-drum-chieu", "word": { "text": "Chiếu bí! | Chiếu hết!", "style": "check" } },
        { "t": 400, "dur": 600, "what": "opponent General/King topples (same as lose topple, seen from the winner's side)", "ease": "topple", "sound": "sfx-chess-topple" },
        { "t": 700, "dur": 0, "what": "two paper confetti tubes at the table corners puff (soft paper pop, no flash, no smoke, no fire)", "sound": "sfx-confetti-paper" },
        { "t": 700, "dur": 1800, "what": "red + gold paper confetti flutters down over the table, lands and stays 4 s, then fades", "particles": "confetti" },
        { "t": 800, "dur": 500, "what": "gold banner 'Thắng!' unrolls downward from above the board like a hanging scroll", "ease": "unfurl", "sound": "sfx-gong-win", "word": { "text": "Thắng!", "style": "win" } },
        { "t": 2600, "dur": 260, "what": "result sheet slides up (bottom, never full screen): reason, moves, Ván nữa / Rời bàn", "ease": "spring 260 ms per the design system" }
      ],
      "particles": { "confetti": { "count": { "3": 120, "2": 72, "1": 30, "0": 0 }, "sizeM": [[0.008, 0.014], [0.012, 0.022]], "colors": ["paperRed", "paperGold", "paperCream"], "weights": [0.5, 0.35, 0.15], "flutter": { "spinHz": [1.5, 3.5], "swayM": 0.03, "drag": 2.2, "gravity": 2.4 }, "spawn": "2 cones at table corners, 35 deg spread, 1.6 m/s", "rest": "lands on the table/ground, 4000 ms, then alpha -> 0 in 600 ms", "geometry": "InstancedMesh of a 1x1 plane, double-sided" } },
      "banner": { "fill": "sun", "ink": "on-sun", "edge": "accent", "rods": "#7A4A2A wood rods top and bottom", "sizeM": [0.42, 0.16], "contrast": "on-sun #2A1B17 on sun #F6B93B = 8.9:1" },
      "reducedMotion": [{ "t": 0, "dur": 150, "what": "word fades in", "sound": "sfx-drum-chieu" }, { "t": 300, "dur": 150, "what": "opponent piece shown lying down (fade, no fall)" }, { "t": 450, "dur": 150, "what": "banner fades in fully unrolled; 14 confetti pieces already resting on the table fade in", "sound": "sfx-gong-win" }],
      "tier0": "DOM banner 'Thắng!' at top-centre (sun pill) + 12 DOM paper pieces with a 900 ms CSS fall; no 3D particles",
      "variants": { "xiangqi": "falling piece is the black/red General disc: it tips onto its edge and rolls 20 mm", "chess": "King tips over towards the winner's side" }
    },
    "lose": {
      "durationMs": 2400,
      "frames": [
        { "t": 0, "dur": 300, "what": "opponent's mating move lands with the normal clack; word 'Chiếu bí!' / 'Chiếu hết!' in the lose style (muted slip)", "sound": "sfx-chess-clack", "word": { "text": "Chiếu bí! | Chiếu hết!", "style": "lose" } },
        { "t": 300, "dur": 300, "what": "your General/King wobbles twice (±6°)", "ease": "fade" },
        { "t": 600, "dur": 500, "what": "it topples onto the board with two small bounces", "ease": "topple", "sound": "sfx-chess-topple" },
        { "t": 600, "dur": 900, "what": "colours go muted: saturation 1 -> 0.35, exposure x0.9 (scene) — the HUD/UI keeps full colour for legibility" },
        { "t": 900, "dur": 0, "what": "soft music sting starts (6 s, quiet, then returns to the area music)", "sound": "music-lose-soft" },
        { "t": 1600, "dur": 260, "what": "result sheet: 'Thua ván này' + reason + Ván nữa (primary) / Rời bàn; the elder NPC line if the opponent is the NPC", "ease": "spring" }
      ],
      "grade": { "saturation": 0.35, "exposure": 0.9, "restoreMs": 600, "restoreOn": "Ván nữa or leaving the seat" },
      "reducedMotion": [{ "t": 0, "dur": 150, "what": "piece shown lying down (fade), no wobble", "sound": "sfx-chess-topple" }, { "t": 0, "dur": 600, "what": "muted grade fades in (colour change, not motion)" }],
      "tier0": "piece swaps to its lying pose; DOM vignette (bg-deep at 35%) instead of the grade pass",
      "variants": { "xiangqi": "General disc tips onto its edge, rolls 20 mm and settles glyph-up, tilted 12° against a neighbour, so the loss stays readable", "chess": "King falls along the file towards you" }
    },
    "draw": {
      "durationMs": 900,
      "frames": [{ "t": 0, "dur": 300, "what": "both Generals/Kings get a calm ring (teal); word 'Hoà' in the lose style but with teal edge", "sound": "sfx-tea" }, { "t": 900, "dur": 260, "what": "result sheet", "ease": "spring" }]
    }
  },
  "camera": {
    "seated": { "phonePortrait": { "fovDeg": 50, "pitchDeg": -62, "distanceM": 0.95, "boardFill": "board width = 92% of screen width" }, "phoneLandscape": { "fovDeg": 42, "pitchDeg": -55, "distanceM": 1.05, "boardFill": "board height = 86% of screen height, board left of centre, side rail right" }, "pc": { "fovDeg": 40, "pitchDeg": -52, "distanceM": 1.1, "boardFill": "board height = 80% of viewport" } },
    "enter": "800 ms ease from the third-person camera to the seat; the player avatar sits first (existing seat animation)",
    "effectsNeverMoveCamera": true
  },
  "audioCues": "see audio/sound-cues.json"
};
export default FX_DATA;
