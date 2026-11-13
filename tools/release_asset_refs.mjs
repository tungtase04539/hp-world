// Static runtime asset literals complement the ESM/HTML import graph. Inputs are
// released text (comments removed), so examples in source comments are ignored.
import { parse, walk } from './gfx/patch_audit.mjs';

export const DESIGN_PROSE = Object.freeze([
  Object.freeze({ from: 'content/gfx/design_src/XD6/data/xd6_look.json', pointer: '/puddles/shapes', to: 'assets/puddle_stencils.svg' }),
  Object.freeze({ from: 'content/gfx/design_src/XD6/data/xd6_look.json', pointer: '/lut/referenceFrames', to: 'assets/keyframe_sheet.svg' }),
]);
const NPCM_BRIDGE = 'js/npc80/npcm_bridge.js';
const NPCM_BODIES = 'content/v2/npcm/bodies.json';
const NPCM_ASSETS = 'content/v2/npcm/assets.json';
const literal = (node, value) => node?.type === 'Literal' && node.value === value;
const member = (node, name) => node?.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier' && node.property.name === name;

// Recognise the executable guard and its following read in the same block.
// Parsing avoids treating a quoted example, comment or unrelated function as proof.
function guardedNpcmRead(source) {
  try {
    let guarded = false;
    walk(parse(source), node => {
      if (node.type !== 'BlockStatement') return;
      for (let i = 0; i < node.body.length - 1; i++) {
        const guard = node.body[i], test = guard.test, some = test?.argument;
        if (guard.type !== 'IfStatement' || guard.alternate || test?.type !== 'UnaryExpression' || test.operator !== '!' ||
            some?.type !== 'CallExpression' || !member(some.callee, 'some') || !member(some.callee.object, 'bodies') ||
            some.callee.object.object?.name !== 'bodies' || some.arguments.length !== 1) continue;
        const predicate = some.arguments[0], compare = predicate.body;
        if (predicate.type !== 'ArrowFunctionExpression' || predicate.async || predicate.params.length !== 1 || predicate.params[0].type !== 'Identifier' ||
            compare?.type !== 'BinaryExpression' || compare.operator !== '===' || !member(compare.left, 'status') ||
            compare.left.object?.name !== predicate.params[0].name || !literal(compare.right, 'ready')) continue;
        const body = guard.consequent?.body, assignment = body?.[0]?.expression;
        if (guard.consequent.type !== 'BlockStatement' || body.length !== 2 || body[0].type !== 'ExpressionStatement' ||
            assignment?.type !== 'AssignmentExpression' || assignment.operator !== '=' || assignment.left?.name !== 'status' ||
            !literal(assignment.right, 'no-assets') || body[1].type !== 'ReturnStatement' || body[1].argument !== null) continue;
        const next = node.body[i + 1], read = next.declarations?.[0]?.init;
        const call = read?.argument;
        if (next.type === 'VariableDeclaration' && next.declarations.length === 1 && read?.type === 'AwaitExpression' &&
            call?.type === 'CallExpression' && call.callee?.name === 'rawRead' && call.arguments.length === 1 &&
            literal(call.arguments[0], NPCM_ASSETS) && guard.end < source.indexOf(NPCM_ASSETS)) guarded = true;
      }
    });
    return guarded;
  } catch { return false; }
}

const anotherReference = (text, from, to) => [...text].some(([file, source]) => file !== from && source.includes(to));
function npcmDeferred(text, paths) {
  if (!paths.has(NPCM_BODIES) || !text.has(NPCM_BODIES) || !text.has(NPCM_BRIDGE) || anotherReference(text, NPCM_BRIDGE, NPCM_ASSETS)) return false;
  try {
    const bodies = JSON.parse(text.get(NPCM_BODIES));
    return bodies.schema === 'npcm-bodies/1' && Array.isArray(bodies.bodies) &&
      !bodies.bodies.some(row => row?.status === 'ready') && guardedNpcmRead(text.get(NPCM_BRIDGE));
  } catch { return false; }
}
function designProseDeferred(text, paths, {from, pointer, to}) {
  if (paths.has(to) || !text.has(from) || anotherReference(text, from, to)) return false;
  try {
    const value = pointer.slice(1).split('/').reduce((v, key) => v?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], JSON.parse(text.get(from)));
    if (typeof value !== 'string') return false;
    const at = value.indexOf(to), source = text.get(from);
    // A whole path value (or a token at the end) never earns a prose exemption.
    return at >= 0 && source.indexOf(to) === source.lastIndexOf(to) && /^\s+\S/.test(value.slice(at + to.length));
  } catch { return false; }
}

export function checkReleaseAssetRefs(text, paths, { ipRemoved = new Set(), internalAudio = false } = {}) {
  const checked = new Set(), deferred = new Set(), missing = [];
  const pendingNpcm = npcmDeferred(text, paths);
  const proseRows = DESIGN_PROSE.filter(row => designProseDeferred(text, paths, row));
  for (const [file, source] of text) {
    if (!/\.(?:js|json|html|css)$/.test(file)) continue;
    for (const match of source.matchAll(/(?:^|["'`(\s=])(?:\.{1,2}\/)*\/?((?:assets(?:_lite)?|content)\/[A-Za-z0-9_./-]+\.(?:glb|png|jpe?g|webp|svg|json|ogg|mp3|wav|woff2?|bin\.gz))(?=["'`)\s?#]|$)/g)) {
      const asset = match[1];
      // These models are explicitly blocked by the runtime and release builder.
      if (ipRemoved.has(asset.replace(/^assets_lite\//, 'assets/'))) continue;
      if (internalAudio && ['js/audio_catalog.js', 'content/audio/manifest.json'].includes(file) && /^(?:assets|assets_lite)\/audio\//.test(asset)) {
        deferred.add(asset); continue;
      }
      if (!paths.has(asset) && ((pendingNpcm && file === NPCM_BRIDGE && asset === NPCM_ASSETS) ||
          proseRows.some(row => row.from === file && row.to === asset))) {
        deferred.add(asset); continue;
      }
      checked.add(asset);
      // Full oversized GLBs are served as byte-preserving parts by fetchBuffer.
      if (!paths.has(asset) && !(asset.endsWith('.glb') && paths.has(asset + '.part0'))) {
        missing.push(`${file} → ${asset} không có trong bản dựng`);
      }
    }
  }
  return { checked: [...checked].sort(), deferred: [...deferred].sort(), missing };
}
