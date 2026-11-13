// Static runtime asset literals complement the ESM/HTML import graph. Inputs are
// released text (comments removed), so examples in source comments are ignored.
import { parse, walk } from './gfx/patch_audit.mjs';

export const DESIGN_PROSE = Object.freeze([
  Object.freeze({ from: 'content/gfx/design_src/XD6/data/xd6_look.json', pointer: '/puddles/shapes', to: 'assets/puddle_stencils.svg' }),
  Object.freeze({ from: 'content/gfx/design_src/XD6/data/xd6_look.json', pointer: '/lut/referenceFrames', to: 'assets/keyframe_sheet.svg' }),
]);
// The runtime ships for QA, while its corridor data remains deliberately absent.
// These exact pairs defer only behind the parsed, default-off ?doson=1 policy.
export const DOSON_FLAG_OFF = Object.freeze([
  Object.freeze({ from: 'js/doson.js', to: 'content/doson/manifest.json' }),
  Object.freeze({ from: 'js/doson.js', to: 'content/doson/budget.json' }),
]);
const DOSON_LOADER = 'js/doson_loader.js';
const syntax = node => JSON.stringify(node, (key, value) => ['start', 'end', 'loc', 'raw'].includes(key) ? undefined : value);
const dosonPolicy = parse("export const DOSON_FLAG='doson';export function dosonEnabled(search=''){return new URLSearchParams(search).get(DOSON_FLAG)==='1';}").body.map(syntax);
const dosonGuard = syntax(parse('async function boot(){if(!dosonEnabled(search))return null;}').body[0].body.body[0]);
const dosonSearch = syntax(parse('async function boot({search=globalThis.location?.search??""}){}').body[0].params[0].properties[0]);
const identifierCount = (ast, name) => {
  let count = 0;
  walk(ast, node => { if (node.type === 'Identifier' && node.name === name) count++; });
  return count;
};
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
function dosonDeferred(text, paths) {
  const from = DOSON_FLAG_OFF[0].from;
  if (!paths.has(from) || !paths.has(DOSON_LOADER) || !text.has(DOSON_LOADER) || !text.has(from)) return [];
  try {
    const loaderAst = parse(text.get(DOSON_LOADER)), loader = loaderAst.body;
    const flag = loader.find(n => n.type === 'ExportNamedDeclaration' && n.declaration?.declarations?.some(d => d.id.name === 'DOSON_FLAG'));
    const enabled = loader.find(n => n.type === 'ExportNamedDeclaration' && n.declaration?.id?.name === 'dosonEnabled');
    if (syntax(flag) !== dosonPolicy[0] || syntax(enabled) !== dosonPolicy[1]) return [];
    // Reject rebinding/shadowing of the opt-in policy and its global parser.
    if (identifierCount(loaderAst, 'dosonEnabled') !== 1 || identifierCount(loaderAst, 'DOSON_FLAG') !== 2 ||
        identifierCount(loaderAst, 'URLSearchParams') !== 1) return [];
    const source = text.get(from), body = parse(source).body;
    const imported = body.some(n => n.type === 'ImportDeclaration' && literal(n.source, './doson_loader.js') &&
      n.specifiers.some(s => s.type === 'ImportSpecifier' && s.imported.name === 'dosonEnabled' && s.local.name === 'dosonEnabled'));
    const boot = body.find(n => n.type === 'ExportNamedDeclaration' && n.declaration?.id?.name === 'createDoson')?.declaration;
    if (!imported || boot?.type !== 'FunctionDeclaration' || !boot.async || boot.generator || syntax(boot.body.body[0]) !== dosonGuard) return [];
    const search = boot.params.length === 1 && boot.params[0].type === 'ObjectPattern' &&
      boot.params[0].properties.filter(p => p.type === 'Property' && !p.computed && p.key.name === 'search');
    if (!search || search.length !== 1 || syntax(search[0]) !== dosonSearch) return [];
    if (identifierCount(boot, 'dosonEnabled') !== 1) return [];
    // Both literal fetches must be in the guarded function's own top-level body.
    const reads = boot.body.body.slice(1).flatMap(n => n.type === 'VariableDeclaration' ? n.declarations : [])
      .map(n => n.init?.type === 'AwaitExpression' ? n.init.argument : null)
      .filter(n => n?.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'fetchImpl' && n.arguments.length === 1);
    return DOSON_FLAG_OFF.filter(row => source.indexOf(row.to) === source.lastIndexOf(row.to) &&
      reads.some(n => literal(n.arguments[0], row.to)) && !anotherReference(text, from, row.to));
  } catch { return []; }
}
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
    // Design prose may end at the token; a whole path value is still a reference.
    return at >= 0 && value !== to && source.indexOf(to) === source.lastIndexOf(to) &&
      (/\S/.test(value.slice(0, at)) || /^\s+\S/.test(value.slice(at + to.length)));
  } catch { return false; }
}

export function checkReleaseAssetRefs(text, paths, { ipRemoved = new Set(), internalAudio = false } = {}) {
  const checked = new Set(), deferred = new Set(), missing = [];
  const pendingNpcm = npcmDeferred(text, paths);
  const deferredRows = [...DESIGN_PROSE.filter(row => designProseDeferred(text, paths, row)), ...dosonDeferred(text, paths)];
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
          deferredRows.some(row => row.from === file && row.to === asset))) {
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
