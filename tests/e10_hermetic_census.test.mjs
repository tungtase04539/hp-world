import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SELF = 'tests/e10_hermetic_census.test.mjs';
const CENSUS_RULES = [
  { id: 'pinned Git input', pattern: /\b(?:show|cat-file|ls-tree|rev-parse)\b[^\n]*(?:['"`][0-9a-f]{7,40}(?=[:'"`])|\$\{[^}\n]+\}:|\+\s*['"]:)/i },
  { id: 'host path', pattern: /(?<![A-Za-z0-9])[A-Za-z]:[\\/]|Program Files/ },
  { id: 'box default path', pattern: /\/work\/(?:attach|evidence)\// },
];
const CENSUS_ALLOW = {
  'tests/nqrooms3_provenance.test.mjs': 'NQROOMS3 requires owner-pinned live base 3ccafb054ab0d186c07e144c8a522bf6812123b1; bounded 30 s offline Git reads authenticate interior-only exact-hunk undo, failing if absent.',
  'tests/year1_birth_year.test.mjs': 'YEAR1_SOURCE_REF is an opt-in dispatch-source control; bounded 10 s offline Git reads fail if absent. Normal tests use current sources.',
  'tests/camkeys2_provenance.test.mjs': 'CAMKEYS2 requires owner-pinned live base 6b22fe9dba8e2d3771ddfea13ca3a5809c5bc233; bounded 30 s offline Git reads prove exact-block undo and fail if absent.',
  'tests/camkeys1_movement.test.mjs': 'CAMKEYS1 requires owner-pinned hotfix 64498e7c743af6537978c7196cd4a4b5567064bb for exact two-line main.js undo; bounded 30 s offline Git reads fail if absent.',
  'tests/d6core1_provenance.test.mjs': 'D6CORE1 uses owner-pinned live base 64498e7c743af6537978c7196cd4a4b5567064bb; bounded 30 s offline Git reads prove exact-hunk undo and unchanged runtime, failing if absent.',
  'tests/nqrooms2_provenance.test.mjs': 'NQROOMS2 uses owner-pinned live base c56fea63b2c73df179fdf26025cb42eb161b53e4; bounded 30 s offline Git reads prove exact-hunk undo and unchanged main.js, and fail if absent.',
  'tests/nq/nqend1_provenance.test.mjs': 'NQEND1 uses owner-pinned live base ff5fc93b148387af7e0b5af52a9be27516d7a7b7 for exact-hunk undo and unchanged main.js; bounded 30 s offline Git reads fail if absent.',
  'tests/roadclear3_trees.test.mjs': 'ROADCLEAR3_BASE replays the same immutable hotfix producers for the full-tree/refuge preservation control; bounded 30 s offline reads fail if absent. Retained records are checked at 1e-5 precision.',
  'tests/roadclear3_seams.test.mjs': 'ROADCLEAR3_BASE opts into the owner-pinned hotfix ff5fc93b148387af7e0b5af52a9be27516d7a7b7 through roadclear3_base_register; bounded 30 s Git reads fail if absent. Normal tests use current producers.',
  'tests/roadclear3_surfaces.test.mjs': 'ROADCLEAR3_BASE uses the same immutable hotfix producer replay for the fails-on-base control; bounded 30 s offline reads, never skipped and no historical input in normal mode.',
  'tests/nq/drum2_motion.test.mjs': 'NQFINAL merges DRUM3GAME: DRUM2_BASE_REF is an opt-in source control; bounded 10 s offline Git reads fail if absent. Normal runs use current modules.',
  'tests/nq/flowerfix1_release.test.mjs': 'FLOWERGAME uses the current ASSETS_SHA full/lite GLB bones and optional FLOWERGAME_BASE source control; bounded offline Git reads fail if absent, never skip.',
  'tests/helmet1_npc_assets.test.mjs': 'HELMET1 requires the published ASSETS_SHA P1 full/lite GLBs; bounded 30 s offline Git reads fail if absent, never skip.',
  'tests/net/helmet_relb_fixture.mjs': 'HELMET1 adds a direct NPC-builder importer of this existing published ASSETS_SHA N1 geometry fixture; offline Git reads fail if absent, never skip.',
  'tests/roadclear1_surfaces.test.mjs': 'ROADCLEAR1 replays js/night_parks.js from the owner-pinned hotfix 32ef7417e4f04e4e05337fb98557b674cb937056 to prove the defect is red on base; bounded 10 s offline Git read fails if absent, never skips.',
  'tests/hvtturn2_geometry.test.mjs': 'HVTTURN2 requires owner-pinned hotfix 32ef7417e4f04e4e05337fb98557b674cb937056 to prove unchanged bridge, NPC and movement sources; bounded 30 s offline Git reads fail if absent, never skip.',
  'tests/hvt1_bridge_provenance.test.mjs': 'HVT1 requires owner-pinned hotfix 2ad7c1c94708a2f899273c500fe476edf90c0589 for exact NPC payload preservation; bounded 30 s offline Git reads fail if absent, never skip.',
  'tests/net/nqsync1_old_client.test.mjs': 'NQSYNC1 requires release-2 client 9e86c4f06 as the owner-named compatibility fixture; 30 s bounded Git reads fail if absent, never skip.',
  'tests/net/fbsalute_old_client.test.mjs': 'FBSALUTE requires release-2 client 9e86c4f06 as the compatibility fixture for the salute state bit; 30 s bounded Git reads fail if absent, never skip.',
  'tests/nqcam3_camera.test.mjs': 'NQCAM3 requires owner-pinned hotfix cebe77f81901141eff417876f2d059bac93a0ebd; bounded Git reads of camera/footprints/volumes supply a same-engine Float64 fixture and fail if absent.',
  'tests/a2_npc4_textures.test.mjs': 'Own hasOutputs guard skips asset integration when outputDir is absent.',
  'tests/a7_audio.test.mjs': 'Committed F5 fixture first; Git is an optional provenance cross-check.',
  'tests/a8_lechan.test.mjs': 'Own fixture guard: missing A8 input has a stated skip reason.',
  'tests/act_compact.test.mjs': 'Committed F5 key fixture first; Git is an optional provenance cross-check.',
  'tests/club_form.test.mjs': 'Browser executable uses CHROME_PATH, supplied by the box.',
  'tests/char/nqtagplain.test.mjs': 'NQTAGPLAIN requires immutable asset pin 9073cf7f; bounded Git reads verify source hashes and fail if absent, never skip.',
  'tests/char/nqtagbar.test.mjs': 'NQTAGPLAINB requires immutable asset pin 9073cf7f for shipped and predecessor negative controls; bounded Git reads fail if absent, never skip.',
  'tests/j13a_fx_timeline.test.mjs': 'Committed reference fallback when optional attached design is absent.',
  'tests/j13b_pieces.test.mjs': 'Committed chess design fallback when optional attach is absent.',
  'tests/j13c_framing.test.mjs': 'Git baseline is opt-in through J13CF_FRAMING_BASE.',
  'tests/j13c_materials.test.mjs': 'Git baseline is opt-in through J13CF_PIECES_BASE.',
  'tests/match4v4/c_flags.test.mjs': 'LT4V4C requires its immutable dispatch base f88fc05fb for the solo import-edge comparison; bounded Git reads fail if absent, never skip.',
  'tests/gearfix1_wallet.test.mjs': 'GEARFIX1_SOURCE_REF is an opt-in immutable baseline control; bounded offline Git reads fail if absent. Normal tests use current sources without historical Git.',
  'tests/walletfix1_returning.test.mjs': 'WALLETFIX1_SOURCE_REF is an opt-in immutable baseline control; bounded offline Git reads fail if absent. Normal tests use current sources without historical Git.',
  'tests/rel2fix1_regression.test.mjs': 'REL2FIX1_SOURCE_REF is an opt-in immutable source control; bounded offline Git reads fail if absent. Normal tests use current sources and the declared ENTRY1OR dispatch input.',
  'tests/net/fixride.test.mjs': 'Existing own asset presence guard on the real actor test.',
  'tests/nq/nqclass1.test.mjs': 'NQCLASS1_BASE is an opt-in immutable dispatch-layout negative control; bounded Git reads fail if the pin is absent. Normal tests read current committed JSON and never require historical Git.',
  'tests/nq/nqboard3_flows.test.mjs': 'NQBOARD3_BASE is an opt-in immutable source control; bounded offline Git reads fail if absent. Normal tests use current sources and an isolated memory database.',
  'tests/nq/nqfix1ffu_preview_layout.test.mjs': 'NQFIX1FFU_SOURCE_REF is an opt-in immutable baseline control; bounded offline Git reads fail if absent. Normal layout tests use current sources and host-supplied CHROME_PATH.',
  'tests/nq/nqoe3f_lite.test.mjs': 'CIFIX118 bounded offline Git reads distinguish an exact published-pin overlay from the current source rebake; all hash/schema assertions still run, wrong/missing source fails, only the existing donor comparison may envSkip.',
  'tests/npc4_catalog.test.mjs': 'Host path is test data for parsing; never read as an input.',
  'tests/npcidle1.test.mjs': 'NPCIDLE1 requires immutable asset pin 9073cf7f and dispatch ac3306670 for the fails-on-base control; bounded offline Git reads and source hashes fail if absent, never skip.',
  'tests/npcidle2.test.mjs': 'NPCIDLE2 requires asset pin 9073cf7f and dispatch 2d971731 for real FK and female-output parity; bounded offline Git reads fail if absent, never skip.',
  'tests/npcidle3.test.mjs': 'NPCIDLE3 requires immutable asset pin 9073cf7f and dispatch 092284a6 for full/lite FK and byte parity; bounded offline Git reads fail if absent, never skip.',
  'tests/npcidle3f.test.mjs': 'NPCIDLE3F requires immutable asset pin 9073cf7f and pinned dispatch 00baed9b for independent carrier arm-angle regression and exact rest-delta negative control; bounded offline Git reads fail if absent, never skip.',
  'tests/npcidle4.test.mjs': 'NPCIDLE4 requires immutable asset pin 9073cf7f and dispatch 811ae2d4; bounded offline Git reads verify full/lite joint FK, unchanged paths and an exact base negative control, failing if absent.',
  'tests/shuttle/b_remerge.test.mjs': 'DACAU2BFOR_SOURCE_REF is an opt-in immutable dispatch-source control; bounded offline Git reads fail if absent. Normal tests use current sources without historical Git.',
  'tests/shuttle/b_court_labels.test.mjs': 'DACAU2BFORFU_BASE is an opt-in pinned-source negative control for court labels; bounded offline Git reads fail if absent. Normal tests use current sources.',
  'tests/shuttle/afu_hud.test.mjs': 'DACAU2AFU_BASE is an opt-in immutable dispatch-source negative control; bounded offline Git reads fail if the pin is absent. Normal tests use only current repository sources.',
  'tests/pages/build_pages.test.mjs': 'haveAssets guards storage reads; temp Git fixture and host path test data.',
  'tests/pages/rgclean2b_facade.test.mjs': 'RGCLEAN2b requires pinned dispatch 3ad3d62c2538ee458ea8c27da36eab16e9995805 as an immutable source/pixel oracle; bounded Git reads fail if absent, never skip.',
  'tests/pages/rel1_headers.test.mjs': 'Host paths are header-rule test data; real HEAD input is gated separately.',
  'tests/pages/rgclean3a_slice.test.mjs': 'RGCLEAN3a requires dispatch ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3m_slice.test.mjs': 'RGCLEAN3m requires pinned dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3k_slice.test.mjs': 'RGCLEAN3k requires immutable dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d; bounded Git reads verify all three source hashes and fail if absent, never skip.',
  'tests/pages/rgclean3l_slice.test.mjs': 'RGCLEAN3l requires dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3b_slice.test.mjs': 'RGCLEAN3b requires dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2 as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/v2/g6a_design.test.mjs': 'RGCLEAN3b exact projection control requires dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3f_slice.test.mjs': 'RGCLEAN3f requires dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2 as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3d_slice.test.mjs': 'RGCLEAN3d requires dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2 as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/pages/rgclean3g_slice.test.mjs': 'RGCLEAN3g requires dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2 as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
  'tests/tools/publish_bundle.test.mjs': 'Host paths are Git-for-Windows bash/timeout executables chosen by platform (PATH bash elsewhere); every script input is a disposable fixture.',
  'tests/ui3_icons.test.mjs': 'Own optional UI3_DESIGN_DIR guard silently returns; committed geometry hashes always run.',
  'tests/ui3_integration.test.mjs': 'CHROME_PATH fallback plus existing executable presence guard.',
  'tests/ai/fixtures/tmp.mjs': 'Temp-repo fixtures: git init in each disposable test directory.',
  'tests/ai/ai33.test.mjs': 'Temp-repo fixture replaces host paths with disposable local paths before execution.',
  'tests/ai/ds_vision.test.mjs': 'Test-data literal checks rejection of a forbidden input; never reads that host file.',
  'tests/ld_feedback.test.mjs': 'Test-data regex contains a colon and escaped newline; no host file is read.',
  'tests/net/delete_request.test.mjs': 'Test-data regex for a formatted timestamp; no host file is read.',
  'tests/net/regression_css.test.mjs': 'Test-data CSS regex; no host file is read.',
  'tests/nq/nqa12_clock.test.mjs': 'Test-data HH:MM regex asserts no hard-coded clock in the source; no host file is read.',
  'tests/nq/nqpolish1_feedback.test.mjs': 'NQPOLISH1_BASE is an opt-in base control; bounded 30 s Git read, otherwise the checked-out source is read.',
  'tests/nq/nqpolish1_pose.test.mjs': 'NQPOLISH1_BASE is an opt-in base control; bounded 30 s Git read, otherwise the checked-out source is read.',
  'tests/nq/nqpolish1_shuttle.test.mjs': 'NQPOLISH1_BASE is an opt-in base control; bounded 30 s Git read, otherwise the checked-out source is read.',
};
const tracked = execFileSync('git', ['ls-files', '-z', '--', 'tests'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0').filter(f => f.endsWith('.mjs') && !f.startsWith('tests/fixtures/') && f !== SELF);
const sources = new Map(tracked.map(file => [file, readFileSync(path.join(ROOT, file), 'utf8')]));
function imports(file) {
  const source = sources.get(file) || '';
  const specs = [...source.matchAll(/\bimport\s+(?:[^;'"]*?\s+from\s*)?['"](\.[^'"]+)['"]|\b(?:await\s+)?import\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g)]
    .map(m => m[1] || m[2]);
  return specs.map(s => path.posix.normalize(path.posix.join(path.posix.dirname(file), s))).filter(f => sources.has(f));
}
const importers = new Map();
const scope = new Set();
for (const file of tracked.filter(f => f.endsWith('.test.mjs'))) {
  const seen = new Set();
  function visit(module) {
    if (seen.has(module)) return;
    seen.add(module); scope.add(module);
    if (!importers.has(module)) importers.set(module, new Set());
    importers.get(module).add(file);
    for (const dependency of imports(module)) visit(dependency);
  }
  visit(file);
}
const hits = file => CENSUS_RULES.filter(rule => rule.pattern.test(sources.get(file) || '')).map(rule => rule.id);
const gated = file => /\bimport\s+[^;\n]*from\s*['"][^'"]*helpers\/env_gate\.mjs['"]/.test(sources.get(file) || '');
const allowed = file => Object.keys(CENSUS_ALLOW).some(key => key.endsWith('/**') ? file.startsWith(key.slice(0, -2)) : file === key);
test('E10 census rules detect external inputs without mistaking URLs for host paths', () => {
  const samples = ["execFileSync('git', ['show', 'abcdef12:old.js'])", "'C:/host/input'", "'/work/attach/job/input'"];
  for (const [i, rule] of CENSUS_RULES.entries()) assert.ok(rule.pattern.test(samples[i]), rule.id);
  for (const sample of ["'https://x.test/a'", "'file:///x'"]) assert.equal(CENSUS_RULES[1].pattern.test(sample), false, sample);
  for (const sample of ["git('show', `${BASE}:file`)", "git('show', BASE+':file')"]) assert.ok(CENSUS_RULES[0].pattern.test(sample), sample);
});

test('E10 census allow entries still name a flagged in-scope file', () => {
  for (const [entry, reason] of Object.entries(CENSUS_ALLOW)) {
    assert.ok(reason.length, entry);
    assert.ok([...scope].some(file => (entry.endsWith('/**') ? file.startsWith(entry.slice(0, -2)) : file === entry) && hits(file).length), `stale allow: ${entry}`);
  }
});

test('E10 every pinned Git, host or box input declares its environment contract', () => {
  const missing = [...scope].sort().filter(file => hits(file).length && !allowed(file) && !gated(file)
    && (file.endsWith('.test.mjs') || ![...importers.get(file)].every(gated)))
    .map(file => `${file}: ${hits(file).join(', ')}`);
  assert.deepEqual(missing, [], `Ungated external inputs:\n${missing.join('\n')}`);
});
