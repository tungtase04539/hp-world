   dark). For the Knight, keep the design path (`js/act3d/chess-set-data.js` stays byte-identical) and change only the
   ```
   ```
   `C:/Users/Admin/hp-world-work/jobs-out/J10/test-host-preload.mjs` with two changes. First, the `server/src/main.js`
6. `git diff --stat b5304f07` lists only the allowed files:
   - `js/hobby/kite_world.js`, `js/hobby/kite_camera.js` (camera framing/restore and the launch fade only);
   - `js/act3d/**` except `js/act3d/chess-set-data.js` (design data, byte-identical); `css/ui3/board3d.css` and
     `js/ui3/board-directory.js` only if a chess HUD regression forces it (say why);
   - `css/ui3/touch-fit.css`;
   - new `tests/act1_*.test.mjs`, `tests/act1_*.mjs`, `tests/helpers/act1_*.mjs`, `tests/fixtures/act1_*`;
   - existing `tests/j12bI_camera.test.mjs`, `tests/j12bH_camera.test.mjs`, `tests/j12bG_camera.test.mjs`,
     `tests/j12bF_camera.test.mjs`, `tests/j12b_kite_camera.test.mjs`, `tests/j13b_pieces.test.mjs`,
     `tests/j13c_materials.test.mjs`, `tests/j13c_framing.test.mjs`, `tests/j13cF_game.mjs`, `tests/j13cF_acceptance.mjs`,
     `tests/fixtures/j13cF_*.mjs`, `tests/j12bI_camera_browser.mjs`, `tests/helpers/j12bH_browser.mjs`,
     `tests/j11_phone_fit.test.mjs`. Edit these only for one of three reasons:
   - new `tools/qa/act1_*.mjs` (probes, `act1_serve.mjs`);
   - `KNOWLEDGE.md`, `docs/J12b_REPORT.md`, `docs/J13a_REPORT.md`, `docs/J11_REPORT.md`.
