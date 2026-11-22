await import('../net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { createHash } = await import('node:crypto');
const { fileURLToPath } = await import('node:url');
const { parse, walk } = await import('../../tools/gfx/patch_audit.mjs');
const api = await import('../../js/npc_idle_variant.js');
const { SHUTTLE_PLAY_CLIP, withShuttlePlayClip } = await import('./cifix124_character_pin.mjs');
const { beforeNpcMeshy7 } = await import('../../tools/qa/npcmeshy7/provenance.mjs');
const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const hash = source => createHash('sha256').update(source).digest('hex');
const history = new Map();
function historical(commit, file) {
  const key = commit + ':' + file;
  if (!history.has(key)) history.set(key, execFileSync('git', ['--work-tree=' + fileURLToPath(root), 'show', key], {
    cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 8 << 20,
  }));
  return history.get(key);
}

for (const [file, prefix, commit] of [
  ['tests/npcidle3.test.mjs', 'NPCIDLE3 female runtime', '092284a6c6af4398bc184d6badb45cd9c0640985'],
  ['tests/npcidle4.test.mjs', 'NPCIDLE4 female, legacy', '811ae2d423b0199280664dc7951da234d2abab72'],
]) test('CIFIX124 ' + prefix + ' accepts only the reviewed additive playClip', () => {
  // Execute the complete production oracle, including its shader-chain and
  // female/legacy checks; do not substitute a second approximation of it.
  const source = read(file), callbacks = [];
  walk(parse(source), node => {
    if (node.type === 'CallExpression' && node.callee.name === 'test' &&
        node.arguments[0]?.value?.startsWith(prefix)) callbacks.push(node.arguments[1]);
  });
  assert.equal(callbacks.length, 1, file);
  const callback = callbacks[0];
  const run = Function('assert', 'read', 'source', 'base', 'hash', 'api', 'withShuttlePlayClip', 'beforeNpcMeshy7',
    'return (' + source.slice(callback.start, callback.end) + ')();');
  const replay = (changed = new Map()) => {
    const input = path => changed.has(path) ? changed.get(path) : read(path);
    return run(assert, input, input, path => historical(commit, path), hash, api, withShuttlePlayClip, beforeNpcMeshy7);
  };
  replay();

  const character = read('js/character.js');
  assert.equal(character.split(SHUTTLE_PLAY_CLIP).length, 2, 'one exact reviewed method');
  const mutations = [
    ['remove playClip', 'js/character.js', character.replace(SHUTTLE_PLAY_CLIP, '')],
    ['duplicate playClip', 'js/character.js', character.replace(SHUTTLE_PLAY_CLIP, SHUTTLE_PLAY_CLIP.repeat(2))],
    ['change clip validation', 'js/character.js', character.replace('!Number.isFinite(k.t)', '!Number.isInteger(k.t)')],
    ['change clip identity', 'js/character.js', character.replace('id: -1, clip', 'id: -2, clip')],
    ['change legacy emote', 'js/character.js', character.replace('EMOTE_ANIM[id] : null', 'EMOTE_ANIM[id + 1] : null')],
    ['change fade policy', 'js/character.js', character.replace('em.fade -= dt / FADE', 'em.fade -= dt / (FADE * 2)')],
    ...['js/character.js', 'js/n1_character.js', 'js/n1_assets.js', 'content/npc4/idle_n1.json', 'js/npc4.js']
      .map(path => ['unreviewed bytes in ' + path, path, read(path) + '\n']),
  ];
  for (const [label, path, changed] of mutations) {
    assert.notEqual(changed, read(path), label + ' must change the input');
    assert.throws(() => replay(new Map([[path, changed]])), { code: 'ERR_ASSERTION' }, label);
  }
});
