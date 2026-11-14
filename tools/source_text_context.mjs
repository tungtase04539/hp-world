// Offline source evidence only. The parser is shared with the graphics audit;
// source modules are never imported or executed. Unknown flow cannot earn relief.
import {parse} from './gfx/patch_audit.mjs';
import {posix} from 'node:path';
import {brandWatchHit} from '../js/brands.js';

export const UI_TEXT_MODULE = 'js/shared/ui_text.js';
export const UI_TEXT_MODERATORS = Object.freeze(['js/nq/board/rules.js#checkBoardText', 'js/shared/board_text.js#checkBoardText']);
const UI_CONTENT_PATH = /^content\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.json$/;
const uiMints = new Set(['contentTable', 'loadContentTable', 'userText']);
const uiValues = new Set(['contentText', 'userText', 'uiFormat', 'uiUpper', 'uiSlice', 'uiJoin']);
const uiSinks = new Set(['drawUiText', 'setUiText']);

export const normalizePlace = value => String(value).normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleUpperCase('vi');
const keyOf = node => node?.computed ? (node.property?.type === 'Literal' ? String(node.property.value) : null) : node?.property?.name;
const propertyKey = node => !node?.computed && node?.key?.type === 'Identifier' ? node.key.name : node?.key?.type === 'Literal' ? String(node.key.value) : null;
const isFunction = node => node?.type === 'FunctionDeclaration' || node?.type === 'FunctionExpression' || node?.type === 'ArrowFunctionExpression';
const signName = name => /(?:Sign|Board|Band|Banner)$/.test(name || '') || /^(?:sign|board|band|banner|plate|plaque)$/.test(name || '');
const textKeys = new Set(['sub', 'title', 'text', 'label', 'name', 'caption']);
const styleProperties = new Set(['fillStyle', 'strokeStyle', 'shadowColor', 'font', 'lineWidth', 'globalAlpha', 'textAlign']);
const styleKey = /^(?:bg|fg|ink|border|font|color|align|serif)$/;
const styleLiteral = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%]+\)|[a-z]{1,3}\.[a-z_]+)$/i;
const identifierStyleKey = /^(?:ink|font|serif)$/;
const fontFamilies = new Set(['Baloo 2', 'Saira Condensed', 'Be Vietnam Pro', 'sans-serif', 'system-ui']);
const identifierStyleLiteral = (key, text) => identifierStyleKey.test(key)
  && (/^[a-z_]+$/.test(text) || fontFamilies.has(text)) && !brandWatchHit(text) && !brandWatchHit(text.replaceAll('_', ' '));
const styleMath = new Set(['abs', 'acos', 'acosh', 'asin', 'asinh', 'atan', 'atan2', 'atanh', 'cbrt', 'ceil', 'clz32', 'cos', 'cosh', 'exp', 'expm1', 'floor', 'fround', 'hypot', 'imul', 'log', 'log10', 'log1p', 'log2', 'max', 'min', 'pow', 'random', 'round', 'sign', 'sin', 'sinh', 'sqrt', 'tan', 'tanh', 'trunc']);

// R1 is a use proof, never a parameter-name guess. A single escape withdraws
// STYLE, including escapes through const aliases and nested drawing callbacks.
function parameterSlots(fn, lookup) {
  const slots = [];
  const visit = (p, index, keys = [], fallback = null) => {
    if (!p) return;
    if (p.type === 'AssignmentPattern') return visit(p.left, index, keys, p.right);
    if (p.type === 'Identifier') slots.push({index, keys, fallback, binding: lookup(p.name, p), name: p.name});
    else if (p.type === 'ObjectPattern') for (const item of p.properties) {
      if (item.type === 'Property' && propertyKey(item) !== null) visit(item.value, index, [...keys, propertyKey(item)], fallback);
    }
    else if (p.type === 'ArrayPattern') p.elements.forEach((item, i) => visit(item, index, [...keys, String(i)], fallback));
  };
  fn.params.forEach((p, i) => visit(p, i));
  return slots;
}
function patternKeys(pattern, id) {
  if (!pattern) return null;
  if (pattern === id) return [];
  if (pattern.type === 'AssignmentPattern') return patternKeys(pattern.left, id);
  const entries = pattern.type === 'ArrayPattern' ? pattern.elements.map((p, i) => [String(i), p])
    : pattern.type === 'ObjectPattern' ? pattern.properties.filter(p => p.type === 'Property' && propertyKey(p) !== null).map(p => [propertyKey(p), p.value]) : [];
  for (const [key, child] of entries) { const tail = patternKeys(child, id); if (tail) return [key, ...tail]; }
  return null;
}
function argumentRoles(fn, view, resolve, active = new Set()) {
  if (active.has(fn) || active.size >= 8) return null;
  active = new Set(active).add(fn);
  const slots = parameterSlots(fn, view.lookup), {parents, lookup} = view;
  let steps = 0;
  const stable = b => b && !b.mutated && !b.duplicate && !(b.writes?.length);
  const refs = b => view.references(b);
  const bindingSafe = (b, fontOnly, seen) => stable(b) && refs(b).every(ref => use(ref, fontOnly, seen));
  const color = (n, seen = new Set()) => {
    if (!n || seen.has(n) || seen.size >= 8) return false;
    seen = new Set(seen).add(n);
    if (n.type === 'NewExpression') return n.callee.type === 'MemberExpression' && n.callee.object.name === 'THREE' && keyOf(n.callee) === 'Color';
    if (n.type === 'Identifier') { const b = lookup(n.name, n); return stable(b) && color(b.init, seen); }
    return false;
  };
  function use(n, fontOnly = false, seen = new Set()) {
    if (++steps > 65536 || seen.has(n) || seen.size > 64) return false;
    seen = new Set(seen).add(n);
    const p = parents.get(n);
    if (!p) return false;
    // A static parameter member inherits only the proof of its consumers.
    // Computed keys, text-named fields, writes and escapes still retain TEXT.
    if (p.type === 'MemberExpression' && p.object === n && keyOf(p) !== null && !textKeys.has(keyOf(p))) return use(p, fontOnly, seen);
    if (p.type === 'VariableDeclarator' && p.init === n && p.id.type === 'Identifier' && parents.get(p)?.kind === 'const') return bindingSafe(lookup(p.id.name, p.id), fontOnly, seen);
    if (p.type === 'AssignmentExpression' && p.right === n && p.operator === '=' && p.left.type === 'MemberExpression') return fontOnly ? keyOf(p.left) === 'font' : styleProperties.has(keyOf(p.left));
    if (p.type === 'TemplateLiteral' || p.type === 'BinaryExpression' && p.operator === '+') return use(p, true, seen);
    if (fontOnly) return false;
    if (p.type === 'BinaryExpression' && ['-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>', '<', '<=', '>', '>=', '===', '!==', '==', '!='].includes(p.operator) || p.type === 'UnaryExpression' && ['+', '-', '~', '!'].includes(p.operator)) return true;
    if (p.type === 'LogicalExpression' && ['||', '??'].includes(p.operator) && p.left === n && p.right.type === 'Literal') return use(p, false, seen);
    if (p.type === 'IfStatement' && p.test === n || p.type === 'ConditionalExpression' && p.test === n) return true;
    if (p.type === 'CallExpression' || p.type === 'NewExpression') {
      const index = p.arguments.indexOf(n);
      if (index < 0) return false;
      if (p.callee.type === 'MemberExpression') {
        if (p.callee.object.name === 'Math' && styleMath.has(keyOf(p.callee)) && view.mathStyle?.(p)) return true;
        if (p.type === 'NewExpression' && p.callee.object.name === 'THREE' && keyOf(p.callee) === 'Color') return true;
        if (/^set(?:Hex|Style|RGB|HSL|Scalar)?$/.test(keyOf(p.callee) || '') && color(p.callee.object)) return true;
      }
      const target = resolve(p.callee), roles = target?.roles || target?.node && argumentRoles(target.node, view, resolve, active);
      return !!roles && roles.filter(s => s.index === index).length > 0 && roles.filter(s => s.index === index).every(s => s.role === 'STYLE');
    }
    return false;
  }
  return slots.map(slot => ({...slot, role: slot.keys.some(k => textKeys.has(k)) || !bindingSafe(slot.binding, false, new Set()) ? 'TEXT' : 'STYLE'}));
}
const emptyOrigins = new Set(); // Internal provenance sets are read-only after construction.
const merged = values => {
  let origins;
  for (const v of values) for (const origin of v?.origins || []) (origins ||= new Set()).add(origin);
  return origins || emptyOrigins;
};
const value = (kind, fields = {}, origins = []) => {
  // Flow values never mutate an origin set; unions always build a new one.
  const result = {kind, ...fields, origins: origins instanceof Set ? origins : origins.length ? new Set(origins) : emptyOrigins};
  if (['object', 'array', 'dom', 'canvas-context'].includes(kind)) {
    const first = result.origins.values().next();
    result.identity = first.done ? emptyOrigins : new Set([first.value]);
  }
  return result;
};
const containsSink = v => {
  if (!v) return false;
  if (['sign-function', 'canvas-function'].includes(v.kind) || v.maybeSign || v.kind === 'array' && v.items.some(containsSink)) return true;
  if (v.kind === 'object') for (const item of v.props.values()) if (containsSink(item)) return true;
  return false;
};
const unknown = (reason, values = []) => {
  let identity;
  for (const v of values) for (const origin of v?.identity || []) (identity ||= new Set()).add(origin);
  return {kind: 'unknown', reason, maybeSign: values.some(containsSink), identity: identity || emptyOrigins, origins: merged(values)};
};
const uiIds = new Set(['hud', 'fps-hud', 'controls', 'control-hints']);

// Each frame snapshots the caller's immutable binding stack. Defaults may add
// bindings to their own frame without copying or changing a captured caller.
class ArgumentFrame {
  constructor(outer) { this.head = outer?.head; this.size = outer?.size || 0; }
  get(binding) {
    for (let entry = this.head; entry; entry = entry.parent) if (entry.binding === binding) return entry.input;
  }
  set(binding, input) {
    if (this.get(binding) === undefined) this.size++;
    this.head = {binding, input, parent: this.head};
  }
}

// Only the named fields of these catalogues confer public-place authority.
// Missing catalogues contribute nothing; malformed selectors are caller errors.
export function publicPlacesFromSources({landmarkSigns, landmarks, soIndex} = {}) {
  const places = new Set();
  const add = node => { if (node?.type === 'Literal' && typeof node.value === 'string') places.add(normalizePlace(node.value)); };
  const exported = (source, name) => {
    const ast = parse(source);
    return ast.body.filter(n => n.type === 'ExportNamedDeclaration').flatMap(n => n.declaration?.declarations || []).find(n => n.id?.name === name)?.init;
  };
  if (landmarkSigns !== undefined) {
    const init = exported(landmarkSigns, 'LANDMARK_SIGNS');
    if (init?.type !== 'NewExpression' || init.callee.name !== 'Set' || init.arguments[0]?.type !== 'ArrayExpression') throw Error('Public-place selector: LANDMARK_SIGNS must be a literal Set');
    for (const node of init.arguments[0].elements) { if (node?.type !== 'Literal' || typeof node.value !== 'string') throw Error('Public-place selector: nonliteral LANDMARK_SIGNS'); add(node); }
  }
  if (landmarks !== undefined) {
    const init = exported(landmarks, 'LANDMARKS');
    if (init?.type !== 'ArrayExpression') throw Error('Public-place selector: LANDMARKS must be an array');
    for (const row of init.elements) {
      if (row?.type !== 'ObjectExpression') throw Error('Public-place selector: invalid landmark row');
      const names = row.properties.find(p => p.type === 'Property' && propertyKey(p) === 'name')?.value;
      if (names?.type === 'Literal') add(names);
      else if (names?.type === 'ObjectExpression') for (const p of names.properties) {
        if (p.type !== 'Property' || p.computed || p.value?.type !== 'Literal' || typeof p.value.value !== 'string') throw Error('Public-place selector: nonliteral landmark name');
        add(p.value);
      }
      else throw Error('Public-place selector: missing landmark name');
    }
  }
  if (soIndex !== undefined) {
    const data = JSON.parse(soIndex);
    if (!Array.isArray(data.rows)) throw Error('Public-place selector: so_index.rows missing');
    for (const row of data.rows) if (row.page === 'cong_trinh' && row.unlockKind === 'place') {
      const titles = typeof row.title === 'string' ? [row.title] : Object.values(row.title || {});
      if (!titles.length || titles.some(t => typeof t !== 'string')) throw Error('Public-place selector: invalid place title');
      for (const text of titles) places.add(normalizePlace(text));
    }
  }
  return places;
}

// Snapshot state stays private: public plans can be compared across calls while
// each provider retains its own source/parse cache and one stable method shape.
class SourceModulesProvider {
  #resolve;
  constructor(resolve) { this.#resolve = resolve; Object.freeze(this); }
  resolve(request) { return this.#resolve(request); }
}
Object.freeze(SourceModulesProvider.prototype);

// A provider owns one immutable source snapshot. Its parser never imports code.
// Import edges and lexical references are indexed once, then each literal root
// is checked against every shipped consumer, including otherwise unused files.
export function createSourceModules({read, list}) {
  if (typeof read !== 'function' || typeof list !== 'function') throw TypeError('Source modules require read and list functions');
  const paths = new Set([...list()].filter(p => typeof p === 'string' && /\.(?:m?js|html)$/i.test(p)));
  const cache = new Map(), incoming = new Map(), proofs = new Map(), unsafeIntrinsics = new Set();
  let indexed = false, indexError = null;
  const resolvePath = (path, specifier) => {
    if (typeof specifier !== 'string' || specifier.includes('\\') || !/^(?:\.?\.?\/)/.test(specifier)) return null;
    const clean = specifier.split(/[?#]/, 1)[0];
    const target = clean.startsWith('/') ? posix.normalize(clean).slice(1) : posix.normalize(posix.join(posix.dirname(path), clean));
    return paths.has(target) ? target : null;
  };
  const nameOf = n => n?.name ?? n?.value;
  function moduleAt(path) {
    if (cache.has(path)) return cache.get(path);
    const m = {path, exports: new Map(), edges: [], nodes: [], parents: new Map(), scopes: new Map(), root: {parent: null, bindings: new Map()}, ids: new Set(), source: null};
    cache.set(path, m);
    try {
      m.source = paths.has(path) ? read(path) : null;
      if (typeof m.source !== 'string') throw Error('Missing shipped module: ' + path);
      m.code = m.source;
      if (/\.html$/i.test(path)) {
        const html = classifyHtml(path, m.source, new Set(), [], undefined, true);
        if (html.errors.length) throw Error('Unparsed shipped HTML: ' + path);
        let end = 0; m.code = '';
        for (const script of html.scripts) { m.code += m.source.slice(end, script.start).replace(/[^\r\n]/g, ' ') + script.text; end = script.end; }
      }
      m.ast = parse(m.code);
      const bind = (scope, id, init, kind, declaration) => {
        if (!id) return;
        if (id.type !== 'Identifier') {
          if (id.type === 'ObjectPattern') id.properties.forEach(p => bind(scope, p.value || p.argument, null, 'pattern', declaration));
          else if (id.type === 'ArrayPattern') id.elements.forEach(p => bind(scope, p, null, 'pattern', declaration));
          else bind(scope, id.left || id.argument, null, 'pattern', declaration);
          return;
        }
        m.ids.add(id);
        if (scope.bindings.has(id.name)) { scope.bindings.get(id.name).duplicate = true; return; }
        scope.bindings.set(id.name, {id, init, kind, declaration, scope, refs: []});
      };
      const walk = (n, scope, parent = null) => {
        if (!n?.type) return;
        if (n.type === 'FunctionDeclaration' && n.id) bind(scope, n.id, n, 'function', n);
        if (isFunction(n)) {
          scope = {parent: scope, bindings: new Map(), function: true};
          if (n.type === 'FunctionExpression' && n.id) bind(scope, n.id, n, 'function', n);
          n.params.forEach(p => bind(scope, p, null, 'parameter', n));
        } else if (['BlockStatement', 'CatchClause', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'SwitchStatement'].includes(n.type)) {
          scope = {parent: scope, bindings: new Map()};
          if (n.type === 'CatchClause') bind(scope, n.param, null, 'parameter', n);
        }
        m.nodes.push(n); m.parents.set(n, parent); m.scopes.set(n, scope);
        if (n.type === 'VariableDeclaration') for (const d of n.declarations) {
          let target = scope;
          if (n.kind === 'var') while (target.parent && !target.function) target = target.parent;
          bind(target, d.id, d.init, n.kind, d);
        }
        if (n.type === 'ClassDeclaration' && n.id) bind(scope, n.id, null, 'class', n);
        if (n.type === 'ImportDeclaration') {
          m.edges.push({node: n, target: resolvePath(path, n.source.value), kind: 'import'});
          n.specifiers.forEach(s => bind(scope, s.local, null, 'import', s));
        }
        if (n.type === 'ImportExpression') m.edges.push({node: n, target: resolvePath(path, n.source?.type === 'Literal' ? n.source.value : null), kind: 'dynamic', unknown: n.source?.type !== 'Literal'});
        for (const [key, child] of Object.entries(n)) {
          if (key === 'loc') continue;
          if (Array.isArray(child)) child.forEach(c => walk(c, scope, n));
          else if (child?.type) walk(child, scope, n);
        }
      };
      walk(m.ast, m.root);
      m.lookup = (name, n) => {
        for (let s = m.scopes.get(n); s; s = s.parent) if (s.bindings.has(name)) return s.bindings.get(name);
        return null;
      };
      for (const n of m.nodes) if (n.type === 'Identifier' && !m.ids.has(n)) {
        const p = m.parents.get(n);
        if (p?.type === 'MemberExpression' && p.property === n && !p.computed
          || p?.type === 'Property' && p.key === n && !p.computed && p.value !== n
          || /^Import.*Specifier$/.test(p?.type || '') || p?.type === 'ExportSpecifier' && p.local !== n
          || ['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(p?.type)) continue;
        m.lookup(n.name, n)?.refs.push(n);
      }
      for (const n of m.ast.body) {
        if (n.type === 'ExportNamedDeclaration') {
          if (n.declaration?.type === 'VariableDeclaration') for (const d of n.declaration.declarations) if (d.id.type === 'Identifier') m.exports.set(d.id.name, {binding: m.root.bindings.get(d.id.name)});
          if (n.declaration?.type === 'FunctionDeclaration' && n.declaration.id) m.exports.set(n.declaration.id.name, {binding: m.root.bindings.get(n.declaration.id.name)});
          for (const s of n.specifiers) {
            const exported = nameOf(s.exported);
            if (n.source) {
              const edge = {kind: 'forward', target: resolvePath(path, n.source.value), imported: nameOf(s.local), exported, node: n};
              m.exports.set(exported, edge); m.edges.push(edge);
            } else m.exports.set(exported, {binding: m.root.bindings.get(nameOf(s.local))});
          }
        } else if (n.type === 'ExportDefaultDeclaration' && n.declaration.type === 'Identifier') m.exports.set('default', {binding: m.root.bindings.get(n.declaration.name)});
        else if (n.type === 'ExportDefaultDeclaration' && n.declaration.type === 'FunctionDeclaration' && n.declaration.id) m.exports.set('default', {binding: m.root.bindings.get(n.declaration.id.name)});
        else if (n.type === 'ExportAllDeclaration') m.edges.push({kind: 'all', target: resolvePath(path, n.source.value), exported: nameOf(n.exported), node: n});
      }
      // A replaced or escaped intrinsic cannot certify freeze/iteration helpers.
      const broken = new Map();
      m.brokenIntrinsic = name => {
        if (broken.has(name)) return broken.get(name);
        const result = m.nodes.some(n => {
        let target = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' || n.type === 'UnaryExpression' && n.operator === 'delete' ? n.argument : null;
        let firstKey = null;
        while (target?.type === 'MemberExpression') { firstKey = keyOf(target); target = target.object; }
        if (target?.type === 'Identifier' && !m.lookup(target.name, target)
          && (target.name === name || target.name === 'globalThis' && (firstKey === null || firstKey === name))) return true;
        if (n.type !== 'Identifier' || m.lookup(n.name, n)) return false;
        if (['globalThis', 'window', 'self', 'global'].includes(n.name)) {
          const p = m.parents.get(n);
          return !(p?.type === 'MemberExpression' && p.object === n && keyOf(p) !== null && keyOf(p) !== name);
        }
        if (n.name !== name) return false;
        let at = n, p = m.parents.get(at);
        if (p?.type === 'Property' && p.key === n && !p.computed || p?.type === 'MemberExpression' && p.property === n && !p.computed) return false;
        while (p?.type === 'MemberExpression' && p.object === at) { at = p; p = m.parents.get(at); }
        return !(p?.type === 'CallExpression' && p.callee === at || at !== n && p?.type === 'ExpressionStatement');
        });
        broken.set(name, result); return result;
      };
      m.intrinsic = (name, at) => !m.lookup(name, at) && !unsafeIntrinsics.has(name) && !m.brokenIntrinsic(name);
    } catch (error) { m.error = error.message; }
    return m;
  }
  function index() {
    if (indexed) return; indexed = true;
    for (const path of paths) {
      const m = moduleAt(path);
      if (m.error) { indexError ||= m.error; return; }
      for (const edge of m.edges) {
        if (edge.unknown) indexError ||= 'Dynamic import target is not a literal: ' + path;
        if (!edge.target) continue;
        if (!incoming.has(edge.target)) incoming.set(edge.target, []);
        incoming.get(edge.target).push({m, ...edge});
      }
      if (indexError) return; // No root can earn authority from an open graph.
      if (m.nodes.some(n => ['CallExpression', 'NewExpression'].includes(n.type) && (
        n.callee.type === 'Identifier' && ['eval', 'Function'].includes(n.callee.name) && !m.lookup(n.callee.name, n.callee)
        || n.callee.type === 'MemberExpression' && ['eval', 'Function'].includes(keyOf(n.callee))
          && ['globalThis', 'window', 'self', 'global'].includes(n.callee.object.name) && !m.lookup(n.callee.object.name, n.callee.object)))) {
        indexError ||= 'Dynamic code cannot prove shipped importers: ' + path;
      }
      if (indexError) return;
      for (const name of ['Object', 'Array']) if (m.brokenIntrinsic(name)) unsafeIntrinsics.add(name);
    }
  }
  function exported(path, name, hops = 0, seen = new Set()) {
    if (!path || hops > 4 || seen.has(path + ':' + name)) return null;
    const m = moduleAt(path), e = m.exports.get(name);
    if (m.error || !e) return null;
    seen = new Set(seen).add(path + ':' + name);
    if (e.kind === 'forward') return exported(e.target, e.imported, hops + 1, seen);
    const b = e.binding;
    if (b?.kind === 'import') {
      const declaration = m.parents.get(b.declaration);
      if (b.declaration.type === 'ImportNamespaceSpecifier') return null;
      return exported(resolvePath(path, declaration.source.value), b.declaration.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(b.declaration.imported), hops + 1, seen);
    }
    return b?.kind === 'const' && !b.duplicate && b.scope === m.root ? {m, b} : null;
  }
  function literal(m, n, state = {steps: 0}, depth = 0) {
    if (!n || depth > 64) return null;
    if (++state.steps > 65536) { state.reason = 'Finite literal set not proved: member evaluations > 65536'; return null; }
    const origin = {path: m.path, start: n.start, end: n.end, line: n.loc.start.line, column: n.loc.start.column + 1};
    if (n.type === 'Literal' && ['string', 'number', 'boolean'].includes(typeof n.value) && (typeof n.value !== 'number' || Number.isFinite(n.value))) {
      return {...n, sourceOrigin: origin, sourceEscaped: typeof n.value === 'string' && /\\/.test(m.code.slice(n.start + 1, n.end - 1))};
    }
    if (n.type === 'UnaryExpression' && ['+', '-'].includes(n.operator) && n.argument.type === 'Literal' && typeof n.argument.value === 'number' && Number.isFinite(n.argument.value)) {
      return {...n, type: 'Literal', value: n.operator === '-' ? -n.argument.value : n.argument.value, sourceOrigin: origin};
    }
    if (n.type === 'TemplateLiteral' && !n.expressions.length) {
      return {...n, type: 'Literal', value: n.quasis[0].value.cooked ?? n.quasis[0].value.raw, sourceOrigin: origin, sourceEscaped: /\\/.test(n.quasis[0].value.raw)};
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Object' && keyOf(n.callee) === 'freeze' && n.arguments.length === 1 && m.intrinsic('Object', n.callee.object)) return literal(m, n.arguments[0], state, depth + 1);
    if (n.type === 'ArrayExpression') {
      const elements = n.elements.map(c => literal(m, c, state, depth + 1));
      return elements.every(Boolean) ? {...n, elements, sourceOrigin: origin} : null;
    }
    if (n.type === 'ObjectExpression') {
      const properties = [];
      for (const p of n.properties) {
        if (p.type !== 'Property' || propertyKey(p) === null || propertyKey(p) === '__proto__' || p.kind !== 'init' || p.method) return null;
        const v = literal(m, p.value, state, depth + 1); if (!v) return null;
        properties.push({...p, value: v});
      }
      return {...n, properties, sourceOrigin: origin};
    }
    return null;
  }
  const opaque = {type: 'opaque-container'};
  const arrayLike = n => n?.type === 'ArrayExpression' || n?.type === 'aggregate';
  const container = n => arrayLike(n) || n?.type === 'ObjectExpression' || n?.type === 'namespace' || n?.type === 'opaque-container';
  const children = n => n.type === 'ArrayExpression' ? n.elements : n.type === 'ObjectExpression' ? n.properties.map(p => p.value)
    : n.type === 'namespace' ? [n.table] : n.type === 'aggregate' ? n.items : n.type === 'opaque-container' ? [opaque] : [];
  function safeUses(m, start, shapes, binding = null) {
    const visited = new Map(); let steps = 0;
    const written = node => {
      let n = node, p = m.parents.get(n);
      while (p && (p.type === 'ChainExpression' || p.type === 'RestElement' && p.argument === n
        || p.type === 'AssignmentPattern' && p.left === n || p.type === 'ArrayPattern' || p.type === 'ObjectPattern'
        || p.type === 'Property' && p.value === n && m.parents.get(p)?.type === 'ObjectPattern')) {
        n = p; p = m.parents.get(n);
      }
      return p?.type === 'AssignmentExpression' && p.left === n || p?.type === 'UpdateExpression'
        || p?.type === 'UnaryExpression' && p.operator === 'delete' || ['ForOfStatement', 'ForInStatement'].includes(p?.type) && p.left === n;
    };
    const useBinding = (b, items) => {
      if (!b || b.duplicate) return false;
      const old = visited.get(b) || new Set(), fresh = items.filter(n => !old.has(n));
      if (!fresh.length) return true;
      fresh.forEach(n => old.add(n)); visited.set(b, old);
      return b.refs.every(n => use(n, fresh));
    };
    const use = (n, items) => {
      if (++steps > 65536) return false;
      const p = m.parents.get(n);
      if (written(n)) return false;
      if (p?.type === 'AwaitExpression' || p?.type === 'ChainExpression') return use(p, items);
      if (!items.some(container)) return true;
      if (p?.type === 'MemberExpression' && p.object === n) {
        const key = keyOf(p), call = m.parents.get(p);
        if (call?.type === 'CallExpression' && call.callee === p) {
          if (key !== 'forEach' || items.some(n => !arrayLike(n)) || !m.intrinsic('Array', p)) return false;
          const fn = call.arguments[0];
          if (call.arguments.length !== 1 || !isFunction(fn) || fn.id || fn.params.some(p => p.type !== 'Identifier') || fn.params.length > 3) return false;
          if (m.nodes.some(n => n.type === 'Identifier' && n.name === 'arguments' && n.start > fn.start && n.end < fn.end)) return false;
          return (!fn.params[0] || useBinding(m.lookup(fn.params[0].name, fn.params[0]), items.flatMap(children)))
            && (!fn.params[2] || useBinding(m.lookup(fn.params[2].name, fn.params[2]), items));
        }
        const projected = items.flatMap(item => {
          if (item.type === 'namespace') return key === null || key === item.name ? [item.table] : [];
          if (item.type === 'ObjectExpression') {
            const props = item.properties.filter(prop => key === null || propertyKey(prop) === key);
            return props.length ? props.map(prop => prop.value) : ['__proto__', 'prototype', 'constructor'].includes(key) ? [opaque] : [];
          }
          if (item.type === 'opaque-container' || ['__proto__', 'prototype', 'constructor'].includes(key)) return [opaque];
          if (item.type === 'aggregate') return key === null || /^\d+$/.test(key) ? item.items : [];
          if (item.type === 'ArrayExpression') return key === null ? item.elements : /^\d+$/.test(key) ? [item.elements[Number(key)]].filter(Boolean) : [];
          return [];
        });
        return use(p, projected);
      }
      if (p?.type === 'ForOfStatement' && p.right === n) {
        const d = p.left?.type === 'VariableDeclaration' && p.left.kind === 'const' && p.left.declarations[0];
        return items.every(arrayLike) && m.intrinsic('Array', p) && d?.id.type === 'Identifier' && useBinding(m.lookup(d.id.name, d.id), items.flatMap(children));
      }
      if (p?.type === 'CallExpression' && p.arguments.length === 1 && p.arguments[0] === n && p.callee.type === 'MemberExpression'
        && p.callee.object.name === 'Object' && ['keys', 'values', 'entries'].includes(keyOf(p.callee)) && m.intrinsic('Object', p.callee.object)) {
        if (keyOf(p.callee) === 'keys') return true;
        const values = items.flatMap(children);
        if (!values.some(container)) return true;
        // Numeric object keys are enumerated in runtime key order, and a
        // namespace may have other exports. Every aggregate index therefore
        // retains every borrowed value instead of guessing one position.
        const result = {type: 'aggregate', items: keyOf(p.callee) === 'entries' ? values.map(v => ({type: 'ArrayExpression', elements: [{type: 'Literal', value: ''}, v]})) : values};
        return use(p, [result]);
      }
      if (p?.type === 'BinaryExpression' && p.operator === 'in' && p.right === n || p?.type === 'ExpressionStatement') return true;
      if (binding && (p?.type === 'ExportSpecifier' && p.local === n || p?.type === 'ExportDefaultDeclaration' && p.declaration === n)) {
        return [...m.exports.values()].some(e => e.binding === binding);
      }
      return false; // aliases, calls, stores, returns, spreads and unknown methods
    };
    return binding ? useBinding(binding, shapes) : use(start, shapes);
  }
  function prove(root) {
    if (proofs.has(root.b)) return proofs.get(root.b);
    index();
    const result = {node: null, reason: indexError || 'Shipped table is mutated or escapes'};
    proofs.set(root.b, result);
    if (indexError) return result;
    const state = {steps: 0}, table = literal(root.m, root.b.init, state);
    if (!table) { result.reason = state.reason || 'Export is not a literal const initializer'; return result; }
    if (!safeUses(root.m, null, [table], root.b)) return result;
    const queue = [], exposed = new Set();
    const expose = (m, name) => { const key = m.path + ':' + name; if (!exposed.has(key)) { exposed.add(key); queue.push({m, name}); } };
    for (const [name, e] of root.m.exports) if (e.binding === root.b) expose(root.m, name);
    for (let i = 0; i < queue.length; i++) {
      const {m, name} = queue[i];
      for (const edge of incoming.get(m.path) || []) {
        const consumer = edge.m;
        if (edge.kind === 'forward' && edge.imported === name) expose(consumer, edge.exported);
        if (edge.kind === 'all') {
          if (edge.exported) return result;
          if (name !== 'default') expose(consumer, name);
        }
        if (edge.kind === 'import') for (const s of edge.node.specifiers) {
          const namespace = s.type === 'ImportNamespaceSpecifier';
          if (!namespace && (s.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(s.imported)) !== name) continue;
          const b = consumer.lookup(s.local.name, s.local);
          if (!safeUses(consumer, null, [namespace ? {type: 'namespace', name, table} : table], b)) return result;
          for (const [out, e] of consumer.exports) if (e.binding === b) {
            if (namespace) return result;
            expose(consumer, out);
          }
        }
        if (edge.kind === 'dynamic') {
          const namespace = {type: 'namespace', name, table}, p = consumer.parents.get(edge.node), call = consumer.parents.get(p);
          if (p?.type === 'AwaitExpression' && call?.type === 'VariableDeclarator' && call.id.type === 'Identifier'
            && consumer.parents.get(call)?.kind === 'const') {
            const b = consumer.lookup(call.id.name, call.id);
            if ([...consumer.exports.values()].some(e => e.binding === b) || !safeUses(consumer, null, [namespace], b)) return result;
            continue;
          }
          if (p?.type === 'MemberExpression' && p.object === edge.node && keyOf(p) === 'then' && call?.type === 'CallExpression' && call.callee === p) {
            const fn = call.arguments[0];
            if (call.arguments.length !== 1 || !isFunction(fn) || fn.id || fn.params.length !== 1 || fn.params[0].type !== 'Identifier'
              || consumer.nodes.some(n => n.type === 'Identifier' && n.name === 'arguments' && n.start > fn.start && n.end < fn.end)
              || !safeUses(consumer, null, [namespace], consumer.lookup(fn.params[0].name, fn.params[0]))) return result;
          } else if (p?.type === 'AwaitExpression') {
            if (!safeUses(consumer, p, [namespace])) return result;
          } else if (p?.type !== 'ExpressionStatement') return result;
        }
      }
    }
    result.node = table; result.reason = 'Read-only shipped literal const';
    return result;
  }
  // Function descriptions borrow the same immutable snapshot as literal tables.
  // Their ASTs are inspected here and are never evaluated in an importer's scope.
  const functionProofs = new Map(), delegationProofs = new Map();
  const bindingOfFunction = (m, fn) => fn.id ? m.lookup(fn.id.name, fn.id) : m.parents.get(fn)?.type === 'VariableDeclarator' ? m.lookup(m.parents.get(fn).id.name, m.parents.get(fn).id) : null;
  const functionExport = (path, name, seen = new Set()) => {
    if (!path || seen.size > 4 || seen.has(path + ':' + name)) return null;
    seen = new Set(seen).add(path + ':' + name);
    const m = moduleAt(path), e = m.exports.get(name);
    if (m.error || !e) return null;
    if (e.kind === 'forward') return functionExport(e.target, e.imported, seen);
    const b = e.binding;
    if (b?.kind === 'import') {
      const d = m.parents.get(b.declaration);
      return functionExport(resolvePath(path, d.source.value), b.declaration.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(b.declaration.imported), seen);
    }
    return b && !b.duplicate && ['const', 'function'].includes(b.kind) && isFunction(b.init) ? {m, b, fn: b.init} : null;
  };
  function directFunction(m, n) {
    if (n?.type !== 'Identifier') return null;
    const b = m.lookup(n.name, n);
    if (b?.kind === 'import') {
      const d = m.parents.get(b.declaration);
      return functionExport(resolvePath(m.path, d.source.value), b.declaration.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(b.declaration.imported));
    }
    return b && !b.duplicate && ['const', 'function'].includes(b.kind) && isFunction(b.init) ? {m, b, fn: b.init} : null;
  }
  function forwardMemo(m, factory) {
    const owned = n => { for (let p = m.parents.get(n); p; p = m.parents.get(p)) if (isFunction(p)) return p === factory; return false; };
    const returned = m.nodes.filter(n => n.type === 'ReturnStatement' && owned(n));
    if (returned.length !== 1) return false;
    const deref = (n, seen = new Set()) => {
      if (n?.type !== 'Identifier') return n;
      const b = m.lookup(n.name, n);
      if (!b || b.duplicate || b.kind !== 'const' || seen.has(b)) return null;
      return deref(b.init, new Set(seen).add(b));
    };
    const object = deref(returned[0].argument);
    if (object?.type !== 'ObjectExpression') return false;
    const prop = object.properties.find(p => p.type === 'Property' && propertyKey(p) === 'memo');
    const memo = deref(prop?.value);
    if (!isFunction(memo) || memo.params.length !== 2 || memo.params[1].type !== 'Identifier') return false;
    const memoReturns = m.nodes.filter(n => {
      if (n.type !== 'ReturnStatement') return false;
      for (let p = m.parents.get(n); p; p = m.parents.get(p)) if (isFunction(p)) return p === memo;
      return false;
    });
    const returnedWrapper = memo.body.type === 'BlockStatement' ? memoReturns.length === 1 && memoReturns[0].argument : memo.body;
    const wrapper = deref(returnedWrapper);
    if (!isFunction(wrapper)) return false;
    if (returnedWrapper?.type === 'Identifier') {
      const binding = m.lookup(returnedWrapper.name, returnedWrapper);
      if (binding.refs.some(ref => ref !== returnedWrapper)) return false;
    }
    const input = m.lookup(memo.params[1].name, memo.params[1]);
    let forwards = 0;
    if (!input?.refs.every(ref => {
      const call = m.parents.get(ref);
      if (call?.type !== 'CallExpression' || call.callee !== ref || call.arguments.length !== 1 || call.arguments[0].type !== 'SpreadElement') return false;
      const arg = call.arguments[0].argument;
      if (arg.type !== 'Identifier') return false;
      const rest = m.lookup(arg.name, arg), restNode = rest?.declaration;
      if (!['parameter', 'pattern'].includes(rest?.kind) || restNode !== wrapper || restNode.params.length !== 1 || restNode.params[0].type !== 'RestElement' || restNode.params[0].argument !== rest.id) return false;
      const safe = rest.refs.every(r => {
        const p = m.parents.get(r);
        if (p?.type === 'AssignmentExpression' && p.left === r || p?.type === 'UpdateExpression') return false;
        if (p?.type === 'MemberExpression' && p.object === r) {
          const use = m.parents.get(p);
          return !(use?.type === 'AssignmentExpression' && use.left === p || use?.type === 'UpdateExpression' || use?.type === 'CallExpression' && use.callee === p);
        }
        if (p?.type === 'CallExpression' && p.arguments.includes(r)) return p.callee.type === 'MemberExpression' && p.callee.object.name === 'JSON' && keyOf(p.callee) === 'stringify' && !m.lookup('JSON', p.callee.object);
        const callee = p?.type === 'SpreadElement' && m.parents.get(p)?.callee;
        return callee?.type === 'Identifier' && m.lookup(callee.name, callee) === input || p?.type === 'ForOfStatement' && p.right === r;
      });
      if (safe) forwards++;
      return safe;
    })) return false;
    const objectBinding = returned[0].argument.type === 'Identifier' && m.lookup(returned[0].argument.name, returned[0].argument);
    if (objectBinding && objectBinding.refs.some(r => { const p = m.parents.get(r), use = m.parents.get(p); return p?.type === 'MemberExpression' && (keyOf(p) === 'memo' || keyOf(p) === null) && (use?.type === 'AssignmentExpression' && use.left === p || use?.type === 'UpdateExpression'); })) return false;
    return forwards > 0;
  }
  function delegated(root) {
    if (delegationProofs.has(root.b)) return delegationProofs.get(root.b);
    const result = {safe: false, calls: [], reason: 'Sign API has an unproved reference'};
    delegationProofs.set(root.b, result);
    index();
    if (indexError) { result.reason = indexError; return result; }
    const pending = [], visited = new Set();
    const reject = (m, node, reason) => {
      result.reason = reason;
      result.blockingReference = {path: m.path, start: node.start, end: node.end, line: node.loc.start.line, column: node.loc.start.column + 1};
      return false;
    };
    const add = (m, b) => {
      if (!b || visited.has(b)) return !!b;
      visited.add(b);
      for (const ref of b.refs) {
        const p = m.parents.get(ref);
        if (p?.type === 'CallExpression' && p.callee === ref) result.calls.push({path: m.path, start: p.start, end: p.end});
        else if (p?.type === 'ExportSpecifier' && p.local === ref && signName(nameOf(p.exported))) continue;
        else return reject(m, ref, 'Sign API reference is aliased, stored, or passed as a value');
      }
      for (const [name, e] of m.exports) if (e.binding === b) pending.push({m, name});
      return true;
    };
    if (!add(root.m, root.b)) return result;
    for (let i = 0; i < pending.length; i++) {
      const {m, name} = pending[i];
      for (const edge of incoming.get(m.path) || []) {
        const consumer = edge.m;
        if (edge.kind === 'dynamic' || edge.kind === 'all') { reject(consumer, edge.node, 'Dynamic import or export-all can escape the sign API'); return result; }
        if (edge.kind === 'forward' && edge.imported === name) {
          if (!signName(edge.exported)) { reject(consumer, edge.node, 'Sign API is re-exported under a non-sign name'); return result; }
          if (!pending.some(p => p.m === consumer && p.name === edge.exported)) pending.push({m: consumer, name: edge.exported});
        }
        if (edge.kind !== 'import') continue;
        for (const s of edge.node.specifiers) {
          const b = consumer.lookup(s.local.name, s.local);
          if (s.type === 'ImportNamespaceSpecifier') {
            for (const ref of b.refs) {
              const member = consumer.parents.get(ref), call = consumer.parents.get(member);
              if (member?.type !== 'MemberExpression' || member.object !== ref || keyOf(member) === null) { reject(consumer, ref, 'Sign API namespace has an unproved reference'); return result; }
              if (keyOf(member) !== name) continue;
              if (call?.type !== 'CallExpression' || call.callee !== member) { reject(consumer, member, 'Sign API namespace member escapes a direct call'); return result; }
              result.calls.push({path: consumer.path, start: call.start, end: call.end});
            }
          } else if ((s.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(s.imported)) === name) {
            if (s.local.name !== name) { reject(consumer, s, 'Sign API named import is aliased'); return result; }
            if (!add(consumer, b)) return result;
          }
        }
      }
    }
    result.safe = true; result.reason = 'Every shipped sign API reference is a direct call';
    return result;
  }
  function describe(root) {
    if (!root) return null;
    if (functionProofs.has(root.b)) return functionProofs.get(root.b);
    const {m, fn} = root, result = {path: m.path, start: fn.start, name: root.b.id.name, memoForward: forwardMemo(m, fn), eligible: signName(root.b.id.name) || [...m.exports.values()].some(e => e.binding === root.b)};
    functionProofs.set(root.b, result);
    const view = {parents: m.parents, lookup: m.lookup, references: b => b?.refs || [], mathStyle: n => m.intrinsic('Math', n.callee.object)};
    result.roles = argumentRoles(fn, view, n => {
      const next = directFunction(m, n);
      return next ? next.m === m ? {node: next.fn} : describe(next) : null;
    })?.map(({binding, fallback, ...slot}) => ({...slot, fallback: fallback ? literal(m, fallback) : null}));
    const slots = parameterSlots(fn, m.lookup), sinks = [];
    for (const n of m.nodes) if (n.type === 'CallExpression' && ['fillText', 'strokeText'].includes(keyOf(n.callee))) {
      let input = n.arguments[0], keys = [];
      if (input?.type === 'ArrayExpression' && input.elements.length === 1 && input.elements[0]?.type === 'SpreadElement') { input = input.elements[0].argument; keys.push('*'); }
      while (input?.type === 'MemberExpression') { keys.unshift(keyOf(input) ?? '*'); input = input.object; }
      const b = input?.type === 'Identifier' && m.lookup(input.name, input);
      const slot = slots.find(s => s.binding === b);
      if (slot) {
        const safe = b.refs.every(ref => {
          let child = ref, parent = m.parents.get(child);
          while (parent?.type === 'MemberExpression' && parent.object === child) { child = parent; parent = m.parents.get(child); }
          if (parent?.type === 'AssignmentExpression' && parent.left === child || parent?.type === 'UpdateExpression' || parent?.type === 'UnaryExpression' && parent.operator === 'delete') return false;
          if (!keys.length) return true;
          if (parent?.type === 'SpreadElement') { child = m.parents.get(parent); parent = m.parents.get(child); }
          return parent?.type === 'CallExpression' && ['fillText', 'strokeText'].includes(keyOf(parent.callee)) && parent.arguments[0] === child
            || parent?.type === 'IfStatement' && parent.test === child;
        });
        sinks.push({index: slot.index, keys: [...slot.keys, ...keys], start: n.start, end: n.end, safe});
      }
    }
    result.sinks = sinks;
    result.delegation = () => delegated(root);
    return result;
  }
  return new SourceModulesProvider(({path, source, specifier, name, mode, definitionStart}) => {
    const caller = moduleAt(path);
    if (caller.error || source !== caller.source && source !== caller.code) return {reason: 'Importer is not the provider snapshot'};
    if (mode === 'function') return describe(functionExport(resolvePath(path, specifier), name));
    if (mode === 'delegation') {
      const fn = caller.nodes.find(n => isFunction(n) && n.start === definitionStart), b = fn && bindingOfFunction(caller, fn);
      return b ? delegated({m: caller, b, fn}) : null;
    }
    if (mode === 'definition') {
      const fn = caller.nodes.find(n => isFunction(n) && n.start === definitionStart), b = fn && bindingOfFunction(caller, fn);
      return b ? describe({m: caller, b, fn}) : null;
    }
    const target = resolvePath(path, specifier), root = exported(target, name);
    return root ? prove(root) : {reason: 'Missing shipped literal export or more than four re-export hops'};
  });
}

/** Offsets are UTF-16 offsets in the supplied source (including inline HTML).
 * nonSign and nonCommercial are separate: visible UI still undergoes branding.
 * signs includes unresolved sinks with their location/reason; errors never exempt.
 */
export function classifySourceText({path = '<source>.js', source, publicPlaces = new Set(), calibrationDevices = [], modules, proofs} = {}) {
  if (typeof source !== 'string') throw TypeError('Source text must be a string');
  const places = new Set([...publicPlaces].map(normalizePlace));
  if (/\.html?$/i.test(path)) return classifyHtml(path, source, places, calibrationDevices, modules);
  const records = [], signs = [], errors = [], starts = [0];
  const uiText = {sinks: [], contentRefs: [], userSites: []};
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  const location = start => {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= start) lo = mid; else hi = mid; }
    return {line: lo + 1, column: start - starts[lo] + 1};
  };
  const span = node => node.sourceOrigin || ({start: node.start, end: node.end, ...location(node.start)});
  let ast;
  try { ast = parse(source); } catch (error) {
    const start = error.pos || 0;
    return {records, signs, uiText, errors: [{start, end: start, ...location(start), reason: 'JavaScript parse error: ' + error.message}], state: 'error'};
  }
  const nodes = [], parents = new Map(), scopes = new Map(), bindings = [], literalRecords = new Map(), owners = new Map(), functionRanges = new Map();
  const nodesByFunction = new Map();
  const root = {parent: null, bindings: new Map(), function: true};
  function bind(scope, id, init, kind, declaration) {
    if (!id) return;
    if (id.type !== 'Identifier') {
      const member = key => init && ({type: 'MemberExpression', object: init, computed: true, property: {type: 'Literal', value: key}, start: id.start, end: id.end});
      if (id.type === 'ArrayPattern') id.elements.forEach((p, i) => bind(scope, p, member(i), kind, declaration));
      else if (id.type === 'ObjectPattern') for (const p of id.properties) {
        if (p.type === 'Property') bind(scope, p.value, propertyKey(p) === null ? null : member(propertyKey(p)), kind, declaration);
        else bind(scope, p.argument, null, 'pattern', declaration);
      }
      else if (id.type === 'AssignmentPattern') bind(scope, id.left, null, 'pattern', declaration);
      else if (id.type === 'RestElement') bind(scope, id.argument, null, 'pattern', declaration);
      return;
    }
    const old = scope.bindings.get(id.name);
    if (old) { old.mutated = true; return; }
    const b = {name: id.name, id, init, kind, declaration, scope, mutated: false, writes: [], members: []};
    scope.bindings.set(id.name, b); bindings.push(b);
  }
  function collect(node, scope, parent = null) {
    if (!node?.type) return;
    if (node.type === 'FunctionDeclaration' && node.id) bind(scope, node.id, node, 'function', node);
    if (isFunction(node)) {
      scope = {parent: scope, bindings: new Map(), function: true};
      if (node.type === 'FunctionExpression' && node.id) bind(scope, node.id, node, 'function', node);
      for (const p of node.params) bind(scope, p.type === 'AssignmentPattern' ? p.left : p, null, 'parameter', node);
    } else if (node.type === 'BlockStatement' || node.type === 'CatchClause' || node.type === 'ForStatement') {
      scope = {parent: scope, bindings: new Map(), function: false};
      if (node.type === 'CatchClause') bind(scope, node.param, null, 'parameter', node);
    }
    const begin = nodes.length;
    scopes.set(node, scope); nodes.push(node); parents.set(node, parent);
    owners.set(node, isFunction(node) ? node : owners.get(parent));
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
      let target = scope;
      if (node.kind === 'var') while (target.parent && !target.function) target = target.parent;
      bind(target, d.id, d.init, node.kind, d);
    }
    if (node.type === 'ImportDeclaration') for (const s of node.specifiers) bind(scope, s.local, null, 'import', s);
    if (node.type === 'ClassDeclaration' && node.id) bind(scope, node.id, null, 'class', node);
    for (const [k, v] of Object.entries(node)) {
      if (k === 'loc') continue;
      if (Array.isArray(v)) v.forEach(n => collect(n, scope, node));
      else if (v?.type) collect(v, scope, node);
    }
    if (isFunction(node)) functionRanges.set(node, {begin, end: nodes.length});
  }
  collect(ast, root);
  for (const n of nodes) {
    const fn = owners.get(n);
    if (fn) { if (!nodesByFunction.has(fn)) nodesByFunction.set(fn, []); nodesByFunction.get(fn).push(n); }
  }
  // Collection is complete: lexical definitions (including misses) cannot
  // change during flow analysis. Keep the requested name in the cache key;
  // intrinsic checks can ask about several names at the same AST node.
  const definitions = new Map();
  const lookup = (name, node) => {
    const cached = definitions.get(node);
    for (let entry = cached; entry; entry = entry.next) if (entry.name === name) return entry.binding;
    let binding = null;
    for (let s = scopes.get(node); s; s = s.parent) if (s.bindings.has(name)) { binding = s.bindings.get(name); break; }
    definitions.set(node, {name, binding, next: cached});
    return binding;
  };
  const parameterPositions = new Map();
  function parameterPosition(b) {
    if (parameterPositions.has(b)) return parameterPositions.get(b);
    const fn = b.declaration;
    const position = {
      index: fn.params.findIndex(p => p.start <= b.id.start && p.end >= b.id.end),
      directIndex: fn.params.findIndex(p => (p.type === 'AssignmentPattern' ? p.left : p) === b.id),
    };
    parameterPositions.set(b, position);
    return position;
  }
  const globalWrites = new Set(), globalAssignments = new Map(), methodWrites = new Set(), methodAssignments = new Map();
  const rootId = n => n?.type === 'MemberExpression' ? rootId(n.object) : n?.type === 'Identifier' ? n : null;
  for (const n of nodes) if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') {
    const lhs = n.left || n.argument, id = rootId(lhs), b = id && lookup(id.name, id);
    if (lhs?.type === 'Identifier') {
      if (b) { b.mutated = true; b.writes.push(n); }
      else { globalWrites.add(lhs.name); if (!globalAssignments.has(lhs.name)) globalAssignments.set(lhs.name, []); globalAssignments.get(lhs.name).push(n); }
    } else if (b) b.members.push(n);
  }
  const bindingReferences = new Map(), declaredIds = new Set(bindings.map(b => b.id));
  for (const n of nodes) if (n.type === 'Identifier' && !declaredIds.has(n)) {
    const p = parents.get(n);
    if (p?.type === 'MemberExpression' && p.property === n && !p.computed
      || p?.type === 'Property' && p.key === n && !p.computed && p.value !== n
      || /^Import/.test(p?.type || '') || p?.type === 'ExportSpecifier' && p.local !== n
      || ['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(p?.type)) continue;
    const b = lookup(n.name, n);
    if (b) { if (!bindingReferences.has(b)) bindingReferences.set(b, []); bindingReferences.get(b).push(n); }
  }
  const roleView = {parents, lookup, references: b => bindingReferences.get(b) || [], mathStyle: n => builtin('Math', n.callee.object) && pristineMethod(keyOf(n.callee), 'Math')};
  const importedFunctions = new Map(), memoFunctions = new Map(), roleCache = new Map();
  const audit = (rule, node, evidence) => { if (proofs) proofs.push({rule, start: node.start, end: node.end, ...location(node.start), ...evidence}); };
  function importedFunction(n) {
    let b, name;
    if (n?.type === 'Identifier') b = lookup(n.name, n);
    else if (n?.type === 'MemberExpression' && n.object.type === 'Identifier' && keyOf(n) !== null) {
      b = lookup(n.object.name, n.object); name = keyOf(n);
      if (b?.declaration?.type !== 'ImportNamespaceSpecifier') return null;
    }
    if (!modules || b?.kind !== 'import' || b.mutated || b.members.length) return null;
    const spec = b.declaration, d = parents.get(spec);
    if (spec.type === 'ImportNamespaceSpecifier' && name === undefined) return null;
    const key = spec.start + ':' + name;
    if (!importedFunctions.has(key)) importedFunctions.set(key, modules.resolve({path, source, specifier: d.source.value,
      name: name ?? (spec.type === 'ImportDefaultSpecifier' ? 'default' : spec.imported.name ?? spec.imported.value), mode: 'function'}));
    return importedFunctions.get(key);
  }
  function memoFunction(n) {
    if (!n || memoFunctions.has(n)) return memoFunctions.get(n) || null;
    memoFunctions.set(n, null);
    if (n.type !== 'CallExpression' || n.callee.type !== 'MemberExpression' || keyOf(n.callee) !== 'memo'
      || n.callee.object.type !== 'Identifier' || n.arguments.length !== 2 || n.arguments[0].type !== 'Literal' || typeof n.arguments[0].value !== 'string' || !isFunction(n.arguments[1])) return null;
    const b = lookup(n.callee.object.name, n.callee.object);
    if (!b || b.kind !== 'const' || b.mutated || b.init?.type !== 'CallExpression') return null;
    const factory = importedFunction(b.init.callee);
    if (!factory?.memoForward || b.members.some(w => keyOf(w.left || w.argument) === 'memo' || keyOf(w.left || w.argument) === null)) return null;
    const fn = n.arguments[1]; memoFunctions.set(n, fn);
    audit('R1w', n, {factory: {path: factory.path, start: factory.start}, forwarding: 'fn(...args) unchanged'});
    return fn;
  }
  function localFunction(n) {
    if (n?.type !== 'Identifier') return null;
    const b = lookup(n.name, n);
    if (!b || b.mutated || !['const', 'function'].includes(b.kind)) return null;
    return isFunction(b.init) ? b.init : memoFunction(b.init);
  }
  function rolesFor(fn) {
    if (!roleCache.has(fn)) {
      roleCache.set(fn, argumentRoles(fn, roleView, n => {
        const local = localFunction(n);
        return local ? {node: local} : importedFunction(n);
      }));
      audit('R1', fn, {roleTable: roleCache.get(fn)?.map(s => ({index: s.index, keys: s.keys, name: s.name, role: s.role, mutated: s.binding?.mutated, uses: (bindingReferences.get(s.binding) || []).map(ref => ({...span(ref), parent: parents.get(ref)?.type}))}))});
    }
    return roleCache.get(fn);
  }
  const builtin = (name, n) => !lookup(name, n) && !globalWrites.has(name) && !methodWrites.has('globalThis:' + name) && !methodWrites.has('globalThis:*');
  const uncertainBuiltinRoots = () => new Set(['document', 'Math', 'Object', 'globalThis', 'Number', 'String', 'Boolean', 'Array']);
  let intrinsicSteps = 0, intrinsicFlow = 0, intrinsicLimit = null;
  const intrinsicBudget = (n, seen) => {
    if (!seen.size) intrinsicFlow = 0;
    if (++intrinsicSteps > 4000000) { intrinsicLimit ||= n; return false; }
    return ++intrinsicFlow <= 4096;
  };
  function builtinRoots(n, seen = new Set()) {
    if (!n) return new Set();
    // A bounded proof which runs out cannot certify an untouched intrinsic.
    if (seen.has(n)) return new Set(); // other branches still contribute roots
    if (seen.size > 64 || !intrinsicBudget(n, seen)) return uncertainBuiltinRoots();
    seen = new Set(seen).add(n);
    const union = items => new Set(items.flatMap(item => [...builtinRoots(item, seen)]));
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      // Mutation discovery deliberately retains every possible intrinsic root.
      // Reassigning an alias must not erase an earlier write through that alias.
      if (b) return union([b.init, ...b.writes.map(w => w.right)]);
      return new Set(['document', 'Math', 'Object', 'globalThis', 'Number', 'String', 'Boolean', 'Array'].includes(n.name) ? [n.name] : []);
    }
    if (n.type === 'MemberExpression') return memberBuiltinRoots(n.object, keyOf(n), seen);
    if (n.type === 'ArrayExpression') return union(n.elements);
    if (n.type === 'ObjectExpression') return union(n.properties.map(p => p.value || p.argument));
    if (n.type === 'ConditionalExpression') return union([n.consequent, n.alternate]);
    if (n.type === 'LogicalExpression') return union([n.left, n.right]);
    if (n.type === 'SequenceExpression') return union(n.expressions);
    if (n.type === 'AssignmentExpression') return builtinRoots(n.right, seen);
    return new Set();
  }
  function memberBuiltinRoots(n, key, seen) {
    if (!n) return new Set();
    if (seen.has(n)) return new Set();
    if (seen.size > 64 || !intrinsicBudget(n, seen)) return uncertainBuiltinRoots();
    seen = new Set(seen).add(n);
    const roots = items => new Set(items.flatMap(item => [...builtinRoots(item, seen)]));
    const members = items => new Set(items.flatMap(item => [...memberBuiltinRoots(item, key, seen)]));
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (b) return members([b.init, ...b.writes.map(w => w.right)]);
      if (['Number', 'String', 'Boolean', 'Array'].includes(n.name) && key === 'prototype') return new Set([n.name]);
      if (n.name === 'globalThis') return new Set(['document', 'Math', 'Object', 'globalThis', 'Number', 'String', 'Boolean', 'Array'].filter(name => key === null || key === name));
    }
    if (n.type === 'ObjectExpression') return roots(n.properties.filter(p => key === null || propertyKey(p) === null || propertyKey(p) === key).map(p => p.value || p.argument));
    if (n.type === 'ArrayExpression') return roots(key === null ? n.elements : [n.elements[Number(key)]]);
    if (n.type === 'ConditionalExpression') return members([n.consequent, n.alternate]);
    if (n.type === 'LogicalExpression') return members([n.left, n.right]);
    if (n.type === 'SequenceExpression') return members(n.expressions);
    if (n.type === 'AssignmentExpression') return memberBuiltinRoots(n.right, key, seen);
    return new Set();
  }
  for (const n of nodes) {
    const lhs = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null;
    if (lhs?.type === 'MemberExpression') {
      for (const target of builtinRoots(lhs.object)) {
        const method = target + ':' + (keyOf(lhs) ?? '*');
        methodWrites.add(method);
        if (!methodAssignments.has(method)) methodAssignments.set(method, []);
        if (n.right) methodAssignments.get(method).push(n.right);
      }
    }
    if (n.type === 'CallExpression') for (const arg of n.arguments) {
      for (const target of builtinRoots(arg)) methodWrites.add(target + ':*'); // escaping a builtin object prevents proof of a pristine method
    }
  }
  const pristineMethod = (name, receiver = 'document') => !methodWrites.has(receiver + ':' + name) && !methodWrites.has(receiver + ':*');
  const sink = n => ({...span(n), expression: source.slice(n.start, Math.min(n.end, n.start + 180))});
  const record = (node, text) => {
    if (node.end <= node.start) return; // empty template quasis carry no source bytes
    const r = {...span(node), text, context: 'unknown', nonSign: false, nonCommercial: false, reason: 'Unclassified source text', sinks: []};
    records.push(r); literalRecords.set(node, r); return r;
  };
  for (const n of nodes) {
    if (n.type === 'Literal' && typeof n.value === 'string') record(n, n.value);
    if (n.type === 'TemplateElement') record(n, n.value.cooked ?? n.value.raw);
  }
  // Operation budgets bound even cyclic or highly shared input. Exhaustion
  // withdraws every proof and reports an error; it never approves a large file.
  // Cache only fully resolved values after mutation discovery is complete.
  const arrayMethods = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'copyWithin', 'fill', 'map', 'filter', 'forEach', 'find', 'findIndex', 'some', 'every', 'reduce', 'reduceRight', 'join', 'includes', 'indexOf', 'slice', 'concat', 'at']);
  const numericMath = new Set(['abs', 'acos', 'acosh', 'asin', 'asinh', 'atan', 'atan2', 'atanh', 'cbrt', 'ceil', 'clz32', 'cos', 'cosh', 'exp', 'expm1', 'floor', 'fround', 'hypot', 'imul', 'log', 'log10', 'log1p', 'log2', 'max', 'min', 'pow', 'round', 'sign', 'sin', 'sinh', 'sqrt', 'tan', 'tanh', 'trunc']);
  const numericBinary = new Map([
    ['-', (a,b) => a-b], ['*', (a,b) => a*b], ['/', (a,b) => a/b], ['%', (a,b) => a%b], ['**', (a,b) => a**b],
    ['<', (a,b) => a<b], ['<=', (a,b) => a<=b], ['>', (a,b) => a>b], ['>=', (a,b) => a>=b],
    ['===', (a,b) => a===b], ['!==', (a,b) => a!==b], ['==', (a,b) => a==b], ['!=', (a,b) => a!=b],
    ['&', (a,b) => a&b], ['|', (a,b) => a|b], ['^', (a,b) => a^b], ['<<', (a,b) => a<<b], ['>>', (a,b) => a>>b], ['>>>', (a,b) => a>>>b],
  ]);
  const emptyArguments = new ArgumentFrame(), functionSummaries = new Map();
  function functionSummary(fn) {
    if (functionSummaries.has(fn)) return functionSummaries.get(fn);
    const statements = fn.body.type === 'BlockStatement' ? fn.body.body : null;
    const returned = statements ? statements.length && statements.at(-1).type === 'ReturnStatement' && statements.at(-1).argument : fn.body;
    let pure = true;
    if (statements) for (let i = 0; i + 1 < statements.length; i++) {
      const s = statements[i];
      if (s.type !== 'FunctionDeclaration' && !(s.type === 'VariableDeclaration' && s.kind === 'const')) { pure = false; break; }
    }
    const summary = {returned, pure};
    functionSummaries.set(fn, summary);
    return summary;
  }
  function callArguments(fn, call, outer = emptyArguments, closure = outer, depth = 0, seen = []) {
    const args = new ArgumentFrame(closure);
    function assign(pattern, input) {
      if (!pattern) return;
      if (pattern.type === 'Identifier') { const b = lookup(pattern.name, pattern); args.set(b, b?.mutated ? unknown('Reassigned binding ' + b.name, [input.kind === 'argument' ? evalText(input.node, depth + 1, seen, input.outer) : input]) : input); }
      else if (pattern.type === 'AssignmentPattern') assign(pattern.left, input.kind === 'missing' ? evalText(pattern.right, depth + 1, seen, args) : input);
      else if (input.kind === 'argument') assign(pattern, evalText(input.node, depth + 1, seen, input.outer));
      else if (pattern.type === 'ObjectPattern') for (const p of pattern.properties) {
        const key = propertyKey(p), item = input.kind === 'object' && !containerWritten(input) ? input.props.get(key) : null;
        assign(p.value || p.argument, item || unknown('Unresolved parameter property ' + key, [input]));
      }
      else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((p,i) => assign(p, input.kind === 'array' && !containerWritten(input) ? input.items[i] || unknown('Missing parameter element') : unknown('Unresolved parameter element', [input])));
      else assign(pattern.argument, unknown('Unsupported parameter pattern', [input]));
    }
    const inputs = [];
    let spread = -1;
    for (const argument of call.arguments) {
      if (argument.type !== 'SpreadElement') { inputs.push(value('argument', {node: argument, outer})); continue; }
      const c = argument.argument.type === 'CallExpression' && evalText(argument.argument.callee, depth + 1, seen, outer);
      const summary = c?.kind === 'function' && functionSummary(c.node);
      if (summary?.pure && summary.returned?.type === 'ArrayExpression' && !summary.returned.elements.some(e => !e || e.type === 'SpreadElement') && !c.node.async && !c.node.generator) {
        const inner = callArguments(c.node, argument.argument, outer, c.closure, depth + 1, seen);
        inputs.push(...summary.returned.elements.map(node => value('argument', {node, outer: inner})));
      } else { spread = inputs.length; inputs.push(unknown('Unresolved spread argument in local call', [evalText(argument.argument, depth + 1, seen, outer)])); break; }
    }
    fn.params.forEach((p,i) => assign(p, spread >= 0 && i >= spread ? inputs[spread] : inputs[i] || value('missing')));
    return args;
  }
  function callParameterIndex(call, physical) {
    let index = 0;
    for (let i = 0; i < physical; i++) {
      const argument = call.arguments[i];
      if (argument.type !== 'SpreadElement') { index++; continue; }
      const c = argument.argument.type === 'CallExpression' && evalText(argument.argument.callee);
      const summary = c?.kind === 'function' && functionSummary(c.node);
      if (!summary?.pure || summary.returned?.type !== 'ArrayExpression' || summary.returned.elements.some(e => !e || e.type === 'SpreadElement') || c.node.async || c.node.generator) return null;
      index += summary.returned.elements.length;
    }
    return index;
  }
  const evaluated = new WeakMap(), evaluatedRoots = new WeakMap(), discoveryRoots = new WeakMap(); let flowSteps = 0, fileSteps = 0, limitNode = null;
  const literalValues = new WeakMap(), memberValues = new WeakMap(), staticShapes = new WeakMap(), staticValues = new WeakMap(), resolvedValues = new WeakMap();
  const resolved = v => {
    if (v.kind === 'unknown') return false;
    if (v.kind !== 'array' && v.kind !== 'object') return true;
    if (resolvedValues.has(v)) return resolvedValues.get(v);
    let result = v.kind !== 'array' || v.items.every(resolved);
    if (result && v.kind === 'object') for (const item of v.props.values()) if (!resolved(item)) { result = false; break; }
    resolvedValues.set(v, result);
    return result;
  };
  // These trees contain no references, calls or functions, so neither argument
  // frames nor mutation discovery can affect them. Depth remains part of the
  // key, and replay charges the exact original evaluation work to both budgets.
  function staticShape(n) {
    if (!n) return false;
    if (staticShapes.has(n)) return staticShapes.get(n);
    let result = n.type === 'Literal';
    if (n.type === 'ArrayExpression') result = n.elements.every(staticShape);
    if (n.type === 'ObjectExpression') result = n.properties.every(p => p.type === 'Property' && propertyKey(p) !== null && p.kind === 'init' && staticShape(p.value));
    if (n.type === 'TemplateLiteral') result = n.expressions.every(staticShape);
    if (n.type === 'UnaryExpression') result = staticShape(n.argument);
    if (n.type === 'BinaryExpression') result = staticShape(n.left) && staticShape(n.right);
    staticShapes.set(n, result);
    return result;
  }
  function evalText(n, depth = 0, seen = [], args = emptyArguments) {
    const rootEvaluation = depth === 0 && !args.size;
    const roots = discoveringWrites ? discoveryRoots : evaluatedRoots;
    if (depth === 0) flowSteps = 0;
    if (rootEvaluation) {
      if (n && roots.has(n)) return roots.get(n);
    }
    if (!discoveringWrites && !args.size && n && evaluated.has(n)) return evaluated.get(n);
    const staticContext = (discoveringWrites || args.size) && (n?.type === 'ArrayExpression' || n?.type === 'ObjectExpression');
    const cached = staticContext && n && staticValues.get(n)?.get(depth);
    if (cached && !seen.includes(n) && fileSteps + cached.steps <= 4000000 && flowSteps + cached.steps <= 4096) {
      fileSteps += cached.steps; flowSteps += cached.steps;
      if (rootEvaluation) roots.set(n, cached.result);
      return cached.result;
    }
    const begin = fileSteps;
    if (++fileSteps > 4000000) { limitNode ||= n; return unknown('Source constant-flow file limit'); }
    if (++flowSteps > 4096) return unknown('Source constant-flow operation limit');
    let result;
    if (!n || depth > 14 || seen.includes(n)) result = unknown('Flow limit or cyclic binding');
    else {
      seen.push(n);
      try { result = evaluate(n, depth, seen, args); }
      finally { seen.pop(); }
    }
    if (!discoveringWrites && !args.size && n && resolved(result)) evaluated.set(n, result);
    if (staticContext && n && n.type !== 'Literal' && resolved(result) && staticShape(n)) {
      if (!staticValues.has(n)) staticValues.set(n, new Map());
      staticValues.get(n).set(depth, {result, steps: fileSteps - begin});
    }
    if (rootEvaluation && n) roots.set(n, result);
    return result;
  }
  function evaluate(n, depth, seen, args) {
    const ev = x => evalText(x, depth + 1, seen, args);
    if (n.type === 'Literal') {
      let result = literalValues.get(n);
      if (!result) {
        result = typeof n.value === 'string'
          ? value('text', {text: n.value, escaped: /\\/.test(source.slice(n.start + 1, n.end - 1))}, [n])
          : value('scalar', {text: n.value}, [n]);
        literalValues.set(n, result);
      }
      return result;
    }
    if (n.type === 'TemplateLiteral') {
      const parts = n.quasis.map(q => value('text', {text: q.value.cooked ?? q.value.raw, escaped: /\\/.test(q.value.raw)}, [q]));
      const expressions = n.expressions.map(ev), all = [...parts, ...expressions];
      if (expressions.some(v => !['text', 'scalar'].includes(v.kind))) return unknown('Dynamic template in text flow', all);
      return value('text', {text: parts.map((p, i) => p.text + (i < expressions.length ? String(expressions[i].text) : '')).join(''), escaped: all.some(v => v.escaped)}, merged(all));
    }
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      const input = args.get(b);
      if (input !== undefined) {
        if (input.kind !== 'argument') return input;
        if (input.cached) return input.cached;
        const result = evalText(input.node, depth + 1, seen, input.outer);
        if (resolved(result)) input.cached = result;
        return result;
      }
      if (b) {
        if (b.mutated) return unknown('Reassigned binding ' + b.name, [b.init ? ev(b.init) : null, ...b.writes.map(w => w.right ? ev(w.right) : null)]);
        if (!b.init) {
          let result = literalValues.get(n);
          if (!result) literalValues.set(n, result = unknown('Unresolved binding ' + b.name));
          return result;
        }
        if (b.id.start > n.start && b.kind !== 'function') return unknown('Binding read before initialization: ' + b.name);
        return ev(b.init);
      }
      if (globalAssignments.has(n.name)) {
        const writes = globalAssignments.get(n.name);
        if (writes.length === 1 && writes[0].operator === '=') return ev(writes[0].right);
        return unknown('Reassigned global binding ' + n.name, writes.map(w => w.right ? ev(w.right) : null));
      }
      let result = literalValues.get(n);
      if (!result) {
        result = builtin(n.name, n) && ['Error', 'TypeError', 'RangeError', 'document', 'globalThis', 'Object', 'console', 'Math', 'Number', 'String', 'Boolean', 'Array'].includes(n.name)
          ? value('builtin', {name: n.name}) : signName(n.name) ? value('sign-function', {name: n.name}) : unknown('Unbound identifier ' + n.name);
        literalValues.set(n, result);
      }
      return result;
    }
    if (isFunction(n)) return value('function', {node: n, closure: args});
    if (n.type === 'ArrayExpression') {
      const items = n.elements.map(ev);
      if (n.elements.some(e => e?.type === 'SpreadElement')) return unknown('Array spread in text flow', items);
      return value('array', {items}, [n, ...merged(items)]);
    }
    if (n.type === 'ObjectExpression') {
      const props = new Map(), all = [];
      for (const p of n.properties) {
        const v = p.type === 'Property' ? ev(p.value) : unknown('Object spread', [ev(p.argument)]); all.push(v);
        const key = propertyKey(p);
        if (key === null || p.kind !== 'init') return unknown('Computed/spread/method object flow', all);
        props.set(key, v);
      }
      return value('object', {props}, [n, ...merged(all)]);
    }
    if (n.type === 'MemberExpression') {
      const obj = ev(n.object), key = keyOf(n);
      if (key === null || n.computed && n.property?.type !== 'Literal') return unknown('Computed member in text flow', [obj]);
      if (!discoveringWrites && obj.kind === 'dom') {
        const writes = containerWrites(obj).filter(w => w.key === key || w.key === null);
        if (writes.length && !['textContent', 'innerText'].includes(key)) return unknown('Reassigned DOM member ' + key, [obj, ...writes.map(w => w.assigned)]);
      }
      if (obj.kind === 'array' && arrayMethods.has(key) && !pristineMethod(key, 'Array')) return unknown('Reassigned array intrinsic', [obj, ...(methodAssignments.get('Array:' + key) || []).map(ev), ...(methodAssignments.get('Array:*') || []).map(ev)]);
      if (obj.kind === 'array' && arrayMethods.has(key) && builtin('Array', n) && pristineMethod(key, 'Array') && !containerWrites(obj).some(w => w.key === key || w.key === null)) return value('array-method', {name: key, receiver: obj});
      // Member writes through aliases invalidate static containers, not just
      // the spelling used to declare them. DOM text writes are read separately.
      if (obj.kind === 'object' || obj.kind === 'array') {
        const writes = discoveringWrites ? [] : containerWrites(obj).filter(w => w.key === null || w.key === key || obj.kind === 'array' && /^\d+$/.test(key) && w.key === undefined);
        if (writes.length === 1 && writes[0].node?.operator === '=' && writes[0].node.start < n.start && !conditionalWrite(writes[0].node) && isFunction(writes[0].node.right)) return ev(writes[0].node.right);
        if (writes.length) return unknown('Mutated array/object text flow', [obj, ...writes.map(w => w.assigned)]);
        const item = obj.kind === 'object' ? obj.props.get(key) : obj.items[/^\d+$/.test(key) ? Number(key) : -1];
        return item || unknown('Unknown property ' + key, [obj]);
      }
      if (obj.kind === 'dom' && ['textContent', 'innerText'].includes(key)) {
        const writes = nodes.filter(x => x.type === 'AssignmentExpression' && keyOf(x.left) === key && x.start < n.start && x.operator === '=' && sameOrigins(ev(x.left.object), obj));
        if (writes.length === 1 && !conditionalWrite(writes[0])) return ev(writes[0].right);
        return unknown('Ambiguous DOM text value', [obj]);
      }
      if (obj.kind === 'builtin' && obj.name === 'globalThis' && key === 'document' && builtin('document', n)) return value('builtin', {name: 'document'});
      if (obj.kind === 'builtin' && obj.name === 'Math' && pristineMethod(key, 'Math')) {
        if (numericMath.has(key)) return value('builtin', {name: 'Math.' + key});
        if (['E', 'PI', 'LN2', 'LN10', 'LOG2E', 'LOG10E', 'SQRT1_2', 'SQRT2'].includes(key)) return value('scalar', {text: Math[key]});
      }
      if (obj.kind === 'scalar' && typeof obj.text === 'number' && key === 'toFixed' && builtin('Number', n) && pristineMethod(key, 'Number')) return value('numeric-format', {receiver: obj});
      if (obj.kind === 'builtin' && obj.name === 'Object' && key === 'freeze' && pristineMethod(key, 'Object')) return value('builtin', {name: 'Object.freeze'});
      if (obj.kind === 'builtin' && obj.name === 'document' && ['createElement', 'createElementNS', 'getElementById', 'querySelector'].includes(key) && pristineMethod(key)) return value('builtin', {name: 'document.' + key});
      if (obj.kind === 'dom' && ['canvas', 'hud'].includes(obj.tag) && key === 'getContext') return value('canvas-factory', {canvas: obj});
      const cached = memberValues.get(n);
      if (cached?.object === obj) return cached.result;
      let result;
      if (['fillText', 'strokeText'].includes(key)) result = value('canvas-function', {receiver: n.object, method: key});
      else if (signName(key) && !n.computed) result = value('sign-function', {name: key});
      // A property of a possibly callable receiver is not that receiver itself.
      // Preserve uncertainty only for invocation adapters of an actual sink.
      else {
        result = unknown('Unresolved member ' + key, [obj]);
        result.maybeSign = ['call', 'apply', 'bind'].includes(key) && containsSink(obj);
      }
      memberValues.set(n, {object: obj, result});
      return result;
    }
    if (n.type === 'BinaryExpression' && n.operator === '+') {
      const left = ev(n.left), right = ev(n.right);
      if ([left, right].every(v => ['text', 'scalar'].includes(v.kind))) return value(typeof left.text === 'string' || typeof right.text === 'string' ? 'text' : 'scalar', {text: left.text + right.text, escaped: left.escaped || right.escaped}, merged([left, right]));
      return unknown('Dynamic concatenation in text flow', [left, right]);
    }
    if (n.type === 'BinaryExpression' && numericBinary.has(n.operator)) {
      const left = ev(n.left), right = ev(n.right);
      if ([left, right].every(v => v.kind === 'scalar' && ['number', 'boolean'].includes(typeof v.text))) {
        const text = numericBinary.get(n.operator)(left.text, right.text);
        if (typeof text === 'boolean' || Number.isFinite(text)) return value('scalar', {text, escaped: left.escaped || right.escaped}, merged([left, right]));
      }
      return unknown('Unresolved numeric operation in text flow', [left, right]);
    }
    if (n.type === 'UnaryExpression' && ['+', '-', '!', '~'].includes(n.operator)) {
      const input = ev(n.argument);
      if (input.kind === 'scalar' && ['number', 'boolean'].includes(typeof input.text)) {
        const text = n.operator === '+' ? +input.text : n.operator === '-' ? -input.text : n.operator === '!' ? !input.text : ~input.text;
        if (typeof text === 'boolean' || Number.isFinite(text)) return value('scalar', {text, escaped: input.escaped}, input.origins);
      }
      return unknown('Unresolved numeric operation in text flow', [input]);
    }
    if (n.type === 'AwaitExpression') {
      const awaited = ev(n.argument);
      return awaited.kind === 'local-promise' ? awaited.result : unknown('Unsupported syntax AwaitExpression', [awaited]);
    }
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression') return unknown('Branch-dependent sign text', [ev(n.consequent || n.left), ev(n.alternate || n.right)]);
    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const memo = memoFunction(n);
      if (memo) return value('function', {node: memo, closure: args, memo: true});
      const callee = ev(n.callee);
      if (callee.kind === 'canvas-factory' && n.type === 'CallExpression' && n.arguments.length === 1 && ev(n.arguments[0]).text === '2d') return value('canvas-context', {canvas: callee.canvas}, [n]);
      if (callee.kind === 'builtin') {
        if (callee.name.startsWith('Math.') && numericMath.has(callee.name.slice(5))) {
          const inputs = n.arguments.map(ev);
          if (inputs.every(v => v.kind === 'scalar' && typeof v.text === 'number' && Number.isFinite(v.text))) {
            const text = Math[callee.name.slice(5)](...inputs.map(v => v.text));
            if (Number.isFinite(text)) return value('scalar', {text, escaped: inputs.some(v => v.escaped)}, merged(inputs));
          }
          return unknown('Unresolved numeric Math input', inputs);
        }
        if (['Number', 'String', 'Boolean'].includes(callee.name) && n.type === 'CallExpression' && n.arguments.length === 1) {
          const input = ev(n.arguments[0]);
          if (['scalar', 'text'].includes(input.kind)) {
            const text = callee.name === 'Number' ? Number(input.text) : callee.name === 'String' ? String(input.text) : Boolean(input.text);
            if (typeof text !== 'number' || Number.isFinite(text)) return value(typeof text === 'string' ? 'text' : 'scalar', {text, escaped: input.escaped}, input.origins);
          }
          return unknown('Unresolved scalar conversion', [input]);
        }
        if (callee.name === 'Object.freeze' && n.arguments.length === 1) return ev(n.arguments[0]);
        if (callee.name === 'document.createElement' && n.callee.type === 'MemberExpression' && n.arguments.length === 1) {
          const tag = ev(n.arguments[0]);
          if (tag.kind === 'text' && /^[a-z]+$/.test(tag.text)) return value('dom', {tag: tag.text}, [n]);
        }
        if (callee.name === 'document.createElementNS' && n.callee.type === 'MemberExpression' && n.arguments.length === 2 && ev(n.arguments[0]).text === 'http://www.w3.org/2000/svg' && ev(n.arguments[1]).text === 'path') return value('dom', {tag: 'svg-path'}, [n]);
        if (['document.getElementById', 'document.querySelector'].includes(callee.name) && n.callee.type === 'MemberExpression' && n.arguments.length === 1) {
          const selector = ev(n.arguments[0]);
          const id = selector.kind === 'text' ? selector.text.replace(/^#/, '') : '';
          if (uiIds.has(id) && (callee.name.endsWith('getElementById') || selector.text === '#' + id)) return value('dom', {tag: 'hud', id}, [n]);
        }
      }
      if (n.type === 'CallExpression' && callee.kind === 'numeric-format' && n.arguments.length <= 1) {
        const digits = n.arguments.length ? ev(n.arguments[0]) : value('scalar', {text: 0});
        if (digits.kind === 'scalar' && Number.isInteger(digits.text) && digits.text >= 0 && digits.text <= 100 && Number.isFinite(callee.receiver.text)) return value('text', {text: callee.receiver.text.toFixed(digits.text), escaped: callee.receiver.escaped || digits.escaped}, merged([callee.receiver, digits]));
        return unknown('Unresolved numeric format', [callee.receiver, digits]);
      }
      if (n.type === 'CallExpression' && callee.kind === 'function') {
        const fn = callee.node, {returned, pure} = functionSummary(fn);
        if (returned && pure && !fn.generator) {
          const inner = callArguments(fn, n, args, callee.closure, depth, seen);
          const result = evalText(returned, depth + 1, seen, inner);
          if (['array', 'object'].includes(result.kind)) return unknown('Unsupported local container return', [result]);
          return fn.async ? value('local-promise', {result}, result.origins) : result;
        }
      }
      if (n.type === 'CallExpression' && (keyOf(n.callee) === 'some' && prefixCallback(n.arguments[0]) || callee.kind === 'function' && purePrefixFunction(callee.node))) return unknown('Classification predicate result is not literal text');
      const result = unknown('Unsupported call in text flow', [callee, ...n.arguments.map(ev)]);
      result.maybeSign = n.arguments.some(a => containsSink(ev(a)));
      return result;
    }
    const children = ['argument', 'expression', 'left', 'right', 'quasi'].map(k => n[k]).filter(Boolean);
    if (n.expressions) children.push(...n.expressions);
    return unknown('Unsupported syntax ' + n.type, children.map(ev));
  }
  const conditionalWrite = node => {
    for (let p = parents.get(node); p && !isFunction(p); p = parents.get(p)) if (/^(?:IfStatement|ConditionalExpression|LogicalExpression|SwitchCase|ForStatement|ForOfStatement|ForInStatement|WhileStatement|DoWhileStatement|TryStatement)$/.test(p.type)) return true;
    return false;
  };
  const sameOrigins = (a, b) => {
    if (!a?.origins?.size || a.origins.size !== b.origins.size) return false;
    for (const origin of a.origins) if (!b.origins.has(origin)) return false;
    return true;
  };
  // Avoid recursive mutation discovery while evaluating a write receiver.
  let discoveringWrites = false;
  const writesToContainers = [], writesByIdentity = new Map(), writeOrder = new Map();
  function addContainerWrite(write) {
    writeOrder.set(write, writesToContainers.length);
    writesToContainers.push(write);
    for (const origin of write.container?.identity || write.container?.origins || []) {
      if (!writesByIdentity.has(origin)) writesByIdentity.set(origin, []);
      writesByIdentity.get(origin).push(write);
    }
  }
  function containerWrites(v) {
    const identities = v?.identity || v?.origins;
    if (!identities?.size) return [];
    if (identities.size === 1) return writesByIdentity.get(identities.values().next().value) || [];
    const writes = new Set();
    for (const identity of identities) for (const write of writesByIdentity.get(identity) || []) writes.add(write);
    return [...writes].sort((a, b) => writeOrder.get(a) - writeOrder.get(b));
  }
  function containerWritten(v) { return !discoveringWrites && containerWrites(v).length > 0; }
  discoveringWrites = true;
  for (const n of nodes) {
    if ((n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') && (n.left || n.argument)?.type === 'MemberExpression') addContainerWrite({node: n, container: evalText((n.left || n.argument).object), key: keyOf(n.left || n.argument), assigned: n.right ? evalText(n.right) : null});
    if (n.type === 'CallExpression' && ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'copyWithin', 'fill'].includes(keyOf(n.callee))) addContainerWrite({container: evalText(n.callee.object), assigned: unknown('Mutating array method', n.arguments.map(a => evalText(a)))});
  }
  // A const container is not an immutable table after an unknown consumer can
  // mutate it. Local consumers must prove that they preserve their inputs.
  const safeContainerFunctions = new WeakMap();
  function preservesContainers(fn, index, shape, seen = new Set()) {
    if (purePrefixFunction(fn)) return true;
    const cache = safeContainerFunctions.get(fn);
    const cacheKey = index + ':' + shape.start + ':' + shape.end;
    if (cache?.has(cacheKey)) return cache.get(cacheKey);
    if (seen.has(fn) || seen.size > 14) return false;
    seen = new Set(seen).add(fn);
    const targets = new Set();
    function parameters(n) {
      if (!n) return;
      if (n.type === 'Identifier') targets.add(lookup(n.name, n));
      else if (n.type === 'AssignmentPattern') parameters(n.left);
      else if (n.type === 'ObjectPattern') n.properties.forEach(p => parameters(p.value || p.argument));
      else if (n.type === 'ArrayPattern') n.elements.forEach(parameters);
      else if (n.type === 'RestElement') parameters(n.argument);
    }
    parameters(fn.params[index]);
    const unionShape = items => {
      const flat = items.flatMap(n => n?.type === 'role-shapes' ? n.items : [n]);
      return flat.length && flat.every(n => n?.type === 'Literal') ? {type: 'Literal', value: 0} : {type: 'role-shapes', items: flat};
    };
    const projectShape = (object, key) => {
      if (object?.type === 'role-shapes') return unionShape(object.items.map(item => projectShape(item, key)));
      if (object?.type === 'ArrayExpression') return key === null ? unionShape(object.elements) : object.elements[Number(key)] || (/^\d+$/.test(key) ? {type: 'Literal', value: undefined} : null);
      if (object?.type === 'ObjectExpression') return key === null ? unionShape(object.properties.map(p => p.value)) : object.properties.find(p => p.type === 'Property' && propertyKey(p) === key)?.value || {type: 'Literal', value: undefined};
      return null;
    };
    const borrowedIteration = b => {
      const declaration = parents.get(b?.declaration), loop = parents.get(declaration);
      if (loop?.type === 'ForOfStatement' && loop.left === declaration) return {node: loop.right, keys: patternKeys(b.declaration.id, b.id) || []};
      const callback = b?.declaration, call = parents.get(callback), method = keyOf(call?.callee), element = ['reduce', 'reduceRight'].includes(method) ? 1 : 0;
      if (isFunction(callback) && call?.type === 'CallExpression' && call.arguments[0] === callback && arrayMethods.has(method) && patternKeys(callback.params[element], b.id) !== null) return {node: call.callee.object, keys: patternKeys(callback.params[element], b.id)};
      return null;
    };
    function inputShape(n, visited = new Set()) {
      if (!n || visited.has(n) || visited.size > 14) return null;
      visited = new Set(visited).add(n);
      if (n.type === 'Identifier') {
        const b = lookup(n.name, n);
        if (targets.has(b)) return shape;
        if (!b || b.mutated) return null;
        const iteration = borrowedIteration(b);
        if (iteration) {
          let item = projectShape(inputShape(iteration.node, visited), null);
          for (const key of iteration.keys) item = projectShape(item, key);
          return item;
        }
        return inputShape(b.init, visited);
      }
      if (n.type === 'LogicalExpression' && ['||', '??'].includes(n.operator) && n.right.type === 'ArrayExpression' && !n.right.elements.length) {
        const items = [inputShape(n.left, visited), inputShape(n.right, visited)];
        return items.every(Boolean) ? unionShape(items) : null;
      }
      if (n.type === 'MemberExpression') {
        const object = inputShape(n.object, visited), key = keyOf(n);
        if (!object) return null;
        if (key === null) return staticShape(shape) && object.type === 'ArrayExpression' ? projectShape(object, key) : null;
        if (object.type === 'role-shapes') return projectShape(object, key);
        if (object.type === 'ArrayExpression' && object.elements.some(e => e?.type === 'SpreadElement')) return null;
        const child = object.type === 'ArrayExpression' ? object.elements[Number(key)] : object.type === 'ObjectExpression' ? object.properties.find(p => p.type === 'Property' && propertyKey(p) === key)?.value : null;
        const plainObject = object.type === 'ObjectExpression' && object.properties.every(p => p.type === 'Property' && !p.computed && p.kind === 'init' && propertyKey(p) !== '__proto__');
        if (!child && plainObject && builtin('Object', n) && pristineMethod(key, 'Object') && !(key in Object.prototype)) return {type: 'Literal', value: undefined};
        if (!child && object.type === 'ArrayExpression' && /^\d+$/.test(key)) return {type: 'Literal', value: undefined};
        return inputShape(child, visited);
      }
      if (['UnaryExpression', 'BinaryExpression', 'TemplateLiteral'].includes(n.type)) return {type: 'Literal', value: 0}; // these operators produce primitives, never container aliases
      return ['Literal', 'ObjectExpression', 'ArrayExpression'].includes(n.type) ? n : null;
    }
    function aliasesInput(n, visited = new Set()) {
      if (!n || visited.has(n) || visited.size > 14) return !!n;
      visited = new Set(visited).add(n);
      if (n.type === 'Identifier') { const b = lookup(n.name, n), iteration = borrowedIteration(b); return targets.has(b) || !!b && (aliasesInput(b.init, visited) || !!iteration && aliasesInput(iteration.node, visited)); }
      if (n.type === 'MemberExpression') {
        const projected = inputShape(n);
        if (projected?.type === 'Literal' && (projected.value === null || ['undefined', 'string', 'number', 'boolean'].includes(typeof projected.value))) return false;
        return aliasesInput(n.object, visited);
      }
      if (n.type === 'ObjectExpression') return n.properties.some(p => aliasesInput(p.value || p.argument, visited));
      if (n.type === 'ArrayExpression') return n.elements.some(p => aliasesInput(p, visited));
      if (n.type === 'CallExpression') return n.arguments.some(a => aliasesInput(a, visited));
      if (n.type === 'ConditionalExpression') return aliasesInput(n.consequent, visited) || aliasesInput(n.alternate, visited);
      if (n.type === 'LogicalExpression') return aliasesInput(n.left, visited) || aliasesInput(n.right, visited);
      return false;
    }
    const summary = functionSummary(fn);
    if (!summary.containerOperations) {
      const range = functionRanges.get(fn), operations = [];
      for (let i = range.begin; i < range.end; i++) {
        const n = nodes[i];
        if (n.type === 'CallExpression' || n.type === 'NewExpression' ||
          (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') && (n.left || n.argument)?.type === 'MemberExpression') operations.push(n);
      }
      summary.containerOperations = operations;
    }
    const operationSafe = n => {
      // Nested callbacks can close over this input as well.
      if ((n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') && (n.left || n.argument)?.type === 'MemberExpression') return !aliasesInput((n.left || n.argument).object);
      const inputs = n.arguments.map((a,i) => aliasesInput(a) ? i : -1).filter(i => i >= 0);
      if (!inputs.length && !aliasesInput(n.callee.object)) return true;
      const c = evalText(n.callee);
      if (['builtin', 'canvas-function', 'numeric-format'].includes(c.kind)) return true;
      const method = keyOf(n.callee), receiver = inputShape(n.callee.object);
      if (['forEach', 'map', 'filter', 'find', 'findIndex', 'some', 'every', 'reduce', 'reduceRight'].includes(method)
        && receiver?.type === 'ArrayExpression' && isFunction(n.arguments[0]) && builtin('Array', n) && pristineMethod(method, 'Array')) {
        const callback = n.arguments[0], element = ['reduce', 'reduceRight'].includes(method) ? 1 : 0, table = element ? 3 : 2;
        return receiver.elements.every(row => preservesContainers(callback, element, row, seen)) && (!callback.params[table] || preservesContainers(callback, table, receiver, seen));
      }
      return c.kind === 'function' && inputs.every(i => callParameterIndex(n, i) !== null && preservesContainers(c.node, callParameterIndex(n, i), inputShape(n.arguments[i]) || shape, seen));
    };
    const rejected = summary.containerOperations.find(n => !operationSafe(n)), safe = !rejected;
    if (rejected) audit('R2-preservation-rejected', rejected, {function: span(fn), parameter: index, container: span(shape), cause: 'Parameter may retain a mutable container'});
    if (!safeContainerFunctions.has(fn)) safeContainerFunctions.set(fn, new Map());
    safeContainerFunctions.get(fn).set(cacheKey, safe);
    return safe;
  }
  function allocation(n, seen = new Set()) {
    if (!n || seen.has(n) || seen.size > 14) return null;
    seen = new Set(seen).add(n);
    if (['ArrayExpression', 'ObjectExpression'].includes(n.type)) return n;
    if (n.type === 'Identifier') { const b = lookup(n.name, n); return b && !b.mutated ? allocation(b.init, seen) : null; }
    if (n.type === 'MemberExpression') {
      const object = allocation(n.object, seen), key = keyOf(n);
      if (key === null || !object) return null;
      const child = object.type === 'ArrayExpression' ? object.elements[Number(key)] : object.properties.find(p => p.type === 'Property' && propertyKey(p) === key)?.value;
      return allocation(child, seen);
    }
    if (n.type === 'CallExpression' && evalText(n.callee).name === 'Object.freeze') return allocation(n.arguments[0], seen);
    return null;
  }
  // Mutation discovery keeps all possible container roots of an alias. A
  // reassignment or a long alias must not hide a write to an earlier table.
  let escapeSteps = 0;
  const allocationEntries = new WeakMap(), allocationQueue = new Set();
  function allocationEntry(node) {
    if (!node) return null;
    if (!allocationEntries.has(node)) {
      const entry = {node, roots: new Set(), parents: new Set()};
      allocationEntries.set(node, entry); allocationQueue.add(entry);
    }
    return allocationEntries.get(node);
  }
  function possibleAllocations(n) {
    const root = allocationEntry(n);
    // A monotone worklist closes cycles and shared subgraphs once. Recursive
    // branch expansion must not spend the file budget exponentially.
    while (allocationQueue.size) {
      const entry = allocationQueue.values().next().value; allocationQueue.delete(entry);
      const node = entry.node;
      if (++escapeSteps > 4000000) { limitNode ||= node; allocationQueue.clear(); break; }
      let children = [], changed = false;
      const depend = child => { const c = allocationEntry(child); if (c) c.parents.add(entry); return c; };
      if (node.type === 'ArrayExpression' || node.type === 'ObjectExpression') {
        if (!entry.roots.has(node)) { entry.roots.add(node); changed = true; }
      } else if (node.type === 'Identifier') { const b = lookup(node.name, node); if (b) children = [b.init, ...b.writes.map(w => w.right)]; }
      else if (node.type === 'ConditionalExpression') children = [node.consequent, node.alternate];
      else if (node.type === 'LogicalExpression') children = [node.left, node.right];
      else if (node.type === 'CallExpression') children = node.arguments;
      else if (node.type === 'MemberExpression') {
        const object = depend(node.object), key = keyOf(node);
        children = [...(object?.roots || [])].flatMap(o => o.type === 'ArrayExpression' ? key === null ? o.elements : [o.elements[Number(key)]] : o.properties.filter(p => p.type === 'Property' && (key === null || propertyKey(p) === key)).map(p => p.value));
      }
      for (const child of children) for (const at of depend(child)?.roots || []) if (!entry.roots.has(at)) { entry.roots.add(at); changed = true; }
      if (changed) for (const parent of entry.parents) allocationQueue.add(parent);
    }
    return [...(root?.roots || [])];
  }
  for (const n of nodes) if (n.type === 'CallExpression' || n.type === 'NewExpression') {
    const containers = n.arguments.flatMap((a,index) => { const at = allocation(a); return (at ? [at] : possibleAllocations(a)).map(at => ({at, index})); });
    if (!containers.length) continue;
    const c = evalText(n.callee);
    if (['builtin', 'canvas-function', 'numeric-format', 'array-method'].includes(c.kind)) continue;
    for (const {at, index} of containers) {
      if (c.kind === 'function' && callParameterIndex(n, index) !== null && preservesContainers(c.node, callParameterIndex(n, index), at)) continue;
      addContainerWrite({node: n, container: value('container', {identity: new Set([at])}, [at]), key: null, assigned: unknown('Container escapes to an unproved consumer')});
    }
  }
  discoveringWrites = false;
  const provenUses = new Set();
  const mark = (v, context, reason, at, nonCommercial = false) => {
    provenUses.add(at.start);
    for (const node of v.origins) {
      const r = literalRecords.get(node); if (!r || r.context === 'sign') continue;
      r.context = context; r.nonSign = true; r.nonCommercial = nonCommercial; r.reason = reason; r.sinks.push(sink(at));
    }
  };
  const signOrigins = new Set();
  function sign(v, expression, at, reason, via = null, finiteSet = null, finiteProof = null) {
    if (v.kind === 'finite-set') {
      v.members.forEach((member, index) => sign(member, expression, at, 'Finite literal set', via, {size: v.members.length, index}, v.proof));
      if (v.proof) audit('R2', expression || at, {...v.proof, members: v.members.map(m => m.text)});
      return;
    }
    for (const origin of v.origins) signOrigins.add(origin);
    if (v.kind === 'scalar' && (typeof v.text === 'boolean' || typeof v.text === 'number' && Number.isFinite(v.text))) v = value('text', {text: String(v.text), escaped: v.escaped}, v.origins);
    const unknownInput = v.kind !== 'text' || v.escaped;
    const r = {...span(expression || at), text: v.kind === 'text' ? v.text : null, context: 'sign', unknown: unknownInput,
      reason: v.escaped ? 'Escaped sign input requires review' : unknownInput ? v.reason || 'Non-string sign input' : reason,
      sink: sink(at), ...(via ? {via: sink(via)} : {}), ...(finiteSet ? {finiteSet} : {}), ...(finiteProof ? {proof: finiteProof} : {}), ...(v.nonLiteral ? {nonLiteral: v.nonLiteral} : {}), origins: [...v.origins].map(span), publicPlace: v.kind === 'text' && places.has(normalizePlace(v.text))};
    if (v.kind === 'text' && !v.escaped && (/^#[\da-f]{3,8}$/i.test(v.text) || (v.text.match(/\p{L}/gu) || []).length < 2)) return;
    const existing = signs.find(s => s.start === r.start && s.end === r.end && s.unknown === r.unknown && s.reason === r.reason && s.text === r.text && s.via?.start === r.via?.start
      && (!finiteSet || s.finiteSet?.size === finiteSet.size && s.finiteSet?.index === finiteSet.index));
    if (existing) for (const origin of r.origins) {
      if (!existing.origins.some(o => o.path === origin.path && o.start === origin.start && o.end === origin.end)) existing.origins.push(origin);
    }
    else signs.push(r);
  }
  const escapedDom = new Set();
  const domEscapes = v => { for (const origin of v?.origins || []) escapedDom.add(origin); };
  for (const n of nodes) if (n.type === 'CallExpression' || n.type === 'NewExpression') {
    const method = keyOf(n.callee), c = evalText(n.callee);
    // Attaching an option to a select is a structural DOM operation. In the
    // reproduced source that select is itself obtained with querySelector.
    let receiver = evalText(n.callee.object);
    if (['append', 'appendChild'].includes(method) && n.callee.type === 'MemberExpression') {
      const b = n.callee.object.type === 'Identifier' && lookup(n.callee.object.name, n.callee.object);
      const init = b && !b.mutated && b.init;
      if (init?.type === 'CallExpression' && evalText(init.callee).name === 'document.querySelector' && evalText(init.arguments[0]).text === 'select[data-graphics="fps"]') receiver = value('dom', {tag: 'select'});
      if (receiver.kind === 'dom' && receiver.tag === 'select' && !containerWrites(receiver).some(w => w.key === method || w.key === null)) continue;
    }
    if (c.kind !== 'builtin') for (const arg of n.arguments) domEscapes(evalText(arg));
  }
  const isUi = (dom, at) => {
    if (dom.kind !== 'dom') return null;
    if ([...dom.origins].some(origin => escapedDom.has(origin))) return null;
    if (dom.tag === 'option') return 'ui-option';
    if (dom.tag === 'kbd') return 'control-hint';
    if (dom.tag === 'hud') return dom.id === 'controls' || dom.id === 'control-hints' ? 'control-hint' : 'ui-hud';
    const idWrites = nodes.filter(n => n.type === 'AssignmentExpression' && keyOf(n.left) === 'id' && sameOrigins(evalText(n.left.object), dom));
    if (idWrites.length === 1 && idWrites[0].start < at.start && idWrites[0].operator === '=' && !conditionalWrite(idWrites[0]) && uiIds.has(evalText(idWrites[0].right).text)) return 'ui-hud';
    return null;
  };
  const directSign = (call, resolved) => resolved.kind !== 'function' && !(resolved.kind === 'builtin' && resolved.name.startsWith('Math.')) && (resolved.kind === 'sign-function' || resolved.maybeSign || call.callee.type === 'Identifier' && signName(call.callee.name) || call.callee.type === 'MemberExpression' && signName(keyOf(call.callee)));
  const incomingCalls = new Map(), contextCache = new Map(), escapingFunctions = new Set();
  for (const n of nodes) if (n.type === 'Identifier') {
    const fn = lookup(n.name, n)?.init, parent = parents.get(n);
    if (isFunction(fn) && n !== fn.id && parent?.type !== 'VariableDeclarator' && !(parent?.type === 'CallExpression' && parent.callee === n)) escapingFunctions.add(fn);
    const memo = lookup(n.name, n)?.init;
    const wrapped = memoFunction(memo);
    if (wrapped && n !== lookup(n.name, n)?.id && !(parent?.type === 'CallExpression' && parent.callee === n)) escapingFunctions.add(wrapped);
  }
  for (const n of nodes) if (n.type === 'CallExpression' || n.type === 'NewExpression') {
    const c = evalText(n.callee);
    if (c.kind === 'function') { if (!incomingCalls.has(c.node)) incomingCalls.set(c.node, []); incomingCalls.get(c.node).push(n); }
  }
  // Exported function values can be called with values absent from local call
  // sites, including methods in exported containers and returned callbacks.
  let exportSteps = 0;
  const exportQueue = [], exportSeen = new Set();
  for (const n of nodes) {
    if (n.type === 'ExportDefaultDeclaration') exportQueue.push(n.declaration);
    if (n.type === 'ExportNamedDeclaration') {
      if (isFunction(n.declaration)) exportQueue.push(n.declaration);
      for (const d of n.declaration?.declarations || []) exportQueue.push(d.init);
      for (const spec of n.specifiers || []) exportQueue.push(spec.local);
    }
  }
  while (exportQueue.length) {
    const n = exportQueue.pop();
    if (!n || exportSeen.has(n)) continue;
    exportSeen.add(n);
    if (++exportSteps > 4000000) { limitNode ||= n; break; }
    if (isFunction(n)) { escapingFunctions.add(n); continue; }
    if (n.type === 'Identifier') { const b = lookup(n.name, n); if (b) { exportQueue.push(b.init); for (const w of b.writes) exportQueue.push(w.right); } }
    else if (n.type === 'ObjectExpression') for (const p of n.properties) exportQueue.push(p.value || p.argument);
    else if (n.type === 'ArrayExpression') for (const child of n.elements) exportQueue.push(child);
    else if (n.type === 'ConditionalExpression') exportQueue.push(n.consequent, n.alternate);
    else if (n.type === 'LogicalExpression') exportQueue.push(n.left, n.right);
    else if (n.type === 'MemberExpression') {
      const object = allocation(n.object), key = keyOf(n);
      if (object && key !== null) exportQueue.push(object.type === 'ArrayExpression' ? object.elements[Number(key)] : object.properties.find(p => p.type === 'Property' && propertyKey(p) === key)?.value);
      else exportQueue.push(n.object);
    } else if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const c = evalText(n.callee);
      if (c.kind === 'function') {
        if (c.node.body.type !== 'BlockStatement') exportQueue.push(c.node.body);
        else for (const r of nodesByFunction.get(c.node) || []) if (r.type === 'ReturnStatement') exportQueue.push(r.argument);
      }
      for (const argument of n.arguments) exportQueue.push(argument);
    } else if (n.type === 'AwaitExpression' || n.type === 'ChainExpression') exportQueue.push(n.argument || n.expression);
    else if (n.type === 'SequenceExpression') exportQueue.push(n.expressions.at(-1));
  }
  const conditionValues = new WeakMap();
  function conditionValue(test, args) {
    if (!conditionValues.has(args)) conditionValues.set(args, new WeakMap());
    const cache = conditionValues.get(args);
    if (!cache.has(test)) cache.set(test, evalText(test, 0, [], args));
    return cache.get(test);
  }
  function unreachableCall(call, args) {
    for (let child = call, p = parents.get(child); p && !isFunction(p); child = p, p = parents.get(p)) {
      if (p.type !== 'IfStatement') continue;
      const testId = p.test.type === 'Identifier' ? p.test : p.test.type === 'UnaryExpression' && p.test.operator === '!' && p.test.argument.type === 'Identifier' ? p.test.argument : null;
      const binding = testId && lookup(testId.name, testId);
      if (!binding || args.get(binding) === undefined) continue;
      const v = conditionValue(p.test, args);
      if (['scalar', 'text'].includes(v.kind) && (p.consequent === child && !v.text || p.alternate === child && !!v.text)) return true;
    }
    return false;
  }
  function contextsFor(fn, seen = new Set()) {
    if (!fn) return [emptyArguments];
    if (contextCache.has(fn)) return contextCache.get(fn);
    if (seen.has(fn) || seen.size > 14) return [emptyArguments];
    seen = new Set(seen).add(fn);
    const contexts = [];
    for (const call of incomingCalls.get(fn) || []) {
      for (const outer of contextsFor(owners.get(parents.get(call)), seen)) {
        if (unreachableCall(call, outer)) continue;
        if (contexts.length >= 128) return [emptyArguments];
        contexts.push(callArguments(fn, call, outer));
      }
    }
    // Public entry points and callbacks retain their unbound execution too.
    const declaration = fn.type === 'FunctionDeclaration' ? fn : parents.get(fn);
    const exported = /^Export(?:Named|Default)Declaration$/.test(parents.get(declaration)?.type) || /^Export(?:Named|Default)Declaration$/.test(parents.get(parents.get(declaration))?.type);
    const escaped = escapingFunctions.has(fn);
    if (!contexts.length && !(incomingCalls.get(fn)?.length) || exported || escaped) contexts.push(...contextsFor(owners.get(parents.get(fn)), seen));
    contextCache.set(fn, contexts);
    return contexts;
  }
  const closedFunctions = new Map();
  function closedFunction(fn) {
    if (closedFunctions.has(fn)) return closedFunctions.get(fn);
    let b = fn.id && lookup(fn.id.name, fn.id);
    if (!b) b = bindings.find(b => isFunction(b.init) ? b.init === fn : memoFunction(b.init) === fn);
    const calls = incomingCalls.get(fn) || [];
    const safe = !!b && !b.mutated && !escapingFunctions.has(fn)
      && (bindingReferences.get(b) || []).every(ref => { const p = parents.get(ref); return p?.type === 'CallExpression' && p.callee === ref && owners.get(p) !== fn; });
    closedFunctions.set(fn, safe);
    return safe;
  }
  function parameterUnion(b, state) {
    const fn = b?.declaration;
    if (!isFunction(fn) || !closedFunction(fn)) return null;
    state.unionStack ||= new Set(); state.unions ||= [];
    if (state.unionStack.has(fn) || state.unionStack.size >= 8) return [finiteBad(b.id, 'Call-site union recursion or depth > 8')];
    const slot = parameterSlots(fn, lookup).find(s => s.binding === b);
    if (!slot) return null;
    state.attempted = true;
    state.unionStack.add(fn);
    const members = [], calls = incomingCalls.get(fn) || [];
    try {
      for (const call of calls) {
        const args = callArguments(fn, call), input = args.get(b);
        const expression = input?.kind === 'argument' ? input.node : slotExpression(call, slot);
        if (!expression) return [finiteBad(call, 'Unproved call site in call-site union')];
        const values = finiteEval(expression, input?.kind === 'argument' ? input.outer : emptyArguments, state);
        if (values.some(v => v.kind === 'non-literal')) return values;
        members.push(...values);
        if (state.bound) return [state.bound];
      }
    } finally { state.unionStack.delete(fn); }
    state.unions.push({function: fn.id?.name || b.name, parameter: slot.index, calls: calls.map(sink)});
    return members;
  }
  // A second, sink-only proof leaves the scalar evaluator (and UiText) intact.
  // Containers stay lazy: a projected field need not evaluate unrelated fields,
  // and large tables use the finite-set budget rather than scalar folding's.
  let finiteSteps = 0, finiteAttemptSteps = 0;
  const finiteBad = (node, reason) => ({kind: 'non-literal', node, reason});
  const finiteContainer = node => ({kind: 'literal-container', node});
  const finiteState = (discovery = false) => ({attempted: false, bound: null, discovery, steps: 0});
  function finiteCharge(state, node) {
    if (state.bound) return false;
    if ((state.discovery ? ++state.steps : ++finiteSteps) <= 65536) return true;
    state.bound = finiteBad(node, 'Finite literal set not proved: member evaluations > 65536');
    return false;
  }
  const elementCallbacks = new Set(['forEach', 'map', 'filter', 'find', 'findIndex', 'some', 'every', 'reduce', 'reduceRight']);
  function iterationInput(b, discovery = false) {
    const declaration = parents.get(b?.declaration), loop = parents.get(declaration);
    if ((b?.kind === 'const' || discovery && ['let', 'var'].includes(b?.kind)) && declaration?.type === 'VariableDeclaration' && loop?.type === 'ForOfStatement'
      && loop.left === declaration && b.id.type === 'Identifier') return {node: loop.right, table: false, keys: patternKeys(b.declaration.id, b.id) || []};
    const fn = b?.declaration, call = parents.get(fn), method = keyOf(call?.callee);
    const reduce = ['reduce', 'reduceRight'].includes(method), element = reduce ? 1 : 0, table = reduce ? 3 : 2;
    if (b?.kind === 'parameter' && isFunction(fn) && (!fn.id || discovery) && (patternKeys(fn.params[element], b.id) !== null || discovery && fn.params[table] === b.id)
      && call?.type === 'CallExpression' && call.arguments[0] === fn && (['forEach', 'map'].includes(method) || discovery && elementCallbacks.has(method))
      && builtin('Array', call) && pristineMethod(method, 'Array')) return {node: call.callee.object, table: fn.params[table] === b.id, keys: patternKeys(fn.params[element], b.id) || []};
    return null;
  }
  const iterationBindings = bindings.filter(b => iterationInput(b, true));
  const importedLiterals = new Map();
  function importedLiteral(b, name = null) {
    if (!modules || b?.kind !== 'import') return null;
    const spec = b.declaration, declaration = parents.get(spec);
    if (spec.type === 'ImportNamespaceSpecifier' && name === null) return null;
    const key = spec.start + ':' + name;
    if (!importedLiterals.has(key)) importedLiterals.set(key, modules.resolve({path, source,
      specifier: declaration.source.value, name: spec.type === 'ImportNamespaceSpecifier' ? name : spec.type === 'ImportDefaultSpecifier' ? 'default' : spec.imported.name ?? spec.imported.value}));
    return importedLiterals.get(key);
  }
  function finiteAttempt(n, args = emptyArguments, iterationsOnly = false, seen = new Set(), probe = null) {
    probe ||= {cache: new WeakMap(), cycles: 0};
    if (!n) return false;
    if (seen.has(n) || seen.size > 64) { probe.cycles++; return false; }
    if (++finiteAttemptSteps > 4000000) {
      if (iterationsOnly) finiteWriteLimit ||= finiteBad(n, 'Flow limit or cyclic binding');
      return false;
    }
    const key = seen.size * 2 + Number(iterationsOnly), cache = !args.size ? probe.cache.get(n) : null;
    if (cache?.has(key)) return cache.get(key);
    const cycles = probe.cycles, result = finiteAttemptValue(n, args, iterationsOnly, seen, probe);
    // Only acyclic answers are independent of the caller's active path. Keep
    // depth in the key, just as scalar folding does for its static subtrees.
    if (!args.size && probe.cycles === cycles) {
      if (!probe.cache.has(n)) probe.cache.set(n, new Map());
      probe.cache.get(n).set(key, result);
    }
    return result;
  }
  function finiteAttemptValue(n, args, iterationsOnly, seen, probe) {
    seen = new Set(seen).add(n);
    const check = child => finiteAttempt(child, args, iterationsOnly, seen, probe);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n), input = args.get(b);
      if (input !== undefined) return input.kind === 'argument' && finiteAttempt(input.node, input.outer, iterationsOnly, seen, probe);
      if (iterationInput(b, iterationsOnly)) return true;
      if (!iterationsOnly && isFunction(b?.declaration) && closedFunction(b.declaration)) return true;
      if (!iterationsOnly && modules && b?.kind === 'import') return !!importedLiteral(b)?.node;
      return b ? [b.init, ...b.writes.map(w => w.right)].some(check) : (globalAssignments.get(n.name) || []).some(w => check(w.right));
    }
    if (!iterationsOnly && modules && n.type === 'MemberExpression' && keyOf(n) !== null && n.object.type === 'Identifier') {
      const b = lookup(n.object.name, n.object);
      if (b?.declaration?.type === 'ImportNamespaceSpecifier') return !!importedLiteral(b, keyOf(n))?.node;
    }
    if (!iterationsOnly && (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression'
      || n.type === 'MemberExpression' && (keyOf(n) === null || n.computed && n.property.type !== 'Literal'))) return true;
    if (isFunction(n)) return false;
    if (n.type === 'CallExpression' || n.type === 'AwaitExpression') {
      const call = n.type === 'AwaitExpression' ? n.argument : n;
      if (iterationsOnly && call?.type === 'CallExpression' && arrayMethods.has(keyOf(call.callee))) return true;
      const c = call?.type === 'CallExpression' && evalText(call.callee, 0, [], args);
      if (c?.kind === 'function') {
        const {returned, pure} = functionSummary(c.node);
        if (returned && pure && !c.node.generator && c.node.async === (n.type === 'AwaitExpression')
          && finiteAttempt(returned, callArguments(c.node, call, args, c.closure), iterationsOnly, seen, probe)) return true;
      }
    }
    return Object.entries(n).some(([key, child]) => {
      if (key === 'loc' || key === 'key' && !n.computed || key === 'property' && !n.computed || key === 'callee' && child.type === 'Identifier') return false;
      return Array.isArray(child) ? child.some(c => c?.type && check(c)) : child?.type && check(child);
    });
  }
  function finiteAliasNodes() {
    // Alias reachability is a monotone graph, not recursive expansion of every
    // argument. Shared containers and cyclic aliases are visited only once.
    const entries = new Map(), pending = [], ready = [];
    const types = new Set(['Identifier', 'ArrayExpression', 'ObjectExpression', 'MemberExpression', 'CallExpression', 'NewExpression',
      'ConditionalExpression', 'LogicalExpression', 'AwaitExpression', 'ChainExpression', 'AssignmentExpression', 'SequenceExpression',
      'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
    const entry = node => {
      if (!node || !types.has(node.type)) return null;
      if (!entries.has(node)) { const e = {node, parents: new Set(), related: false}; entries.set(node, e); pending.push(e); }
      return entries.get(node);
    };
    nodes.forEach(entry);
    for (let i = 0; i < pending.length; i++) {
      const e = pending[i], n = e.node;
      let children = [];
      if (n.type === 'Identifier') {
        const b = lookup(n.name, n);
        if (iterationInput(b, true)) e.related = true;
        children = b ? [b.init, ...b.writes.map(w => w.right)] : (globalAssignments.get(n.name) || []).map(w => w.right);
      } else if (n.type === 'ArrayExpression') children = n.elements;
      else if (n.type === 'ObjectExpression') children = n.properties.map(p => p.value || p.argument);
      else if (n.type === 'MemberExpression') children = [n.object];
      else if (n.type === 'CallExpression' || n.type === 'NewExpression') {
        e.related = arrayMethods.has(keyOf(n.callee));
        const c = evalText(n.callee);
        children = [...n.arguments, n.callee.object, c.kind === 'function' ? c.node : null];
      } else if (isFunction(n)) {
        children = n.body.type === 'BlockStatement' ? (nodesByFunction.get(n) || []).filter(r => r.type === 'ReturnStatement').map(r => r.argument) : [n.body];
      } else if (n.type === 'ConditionalExpression') children = [n.consequent, n.alternate];
      else if (n.type === 'LogicalExpression') children = [n.left, n.right];
      else if (n.type === 'SequenceExpression') children = [n.expressions.at(-1)];
      else children = [n.argument || n.expression || n.right];
      for (const child of children) entry(child)?.parents.add(e);
      if (e.related) ready.push(e);
    }
    for (let i = 0; i < ready.length; i++) for (const parent of ready[i].parents) if (!parent.related) { parent.related = true; ready.push(parent); }
    return new Set(ready.map(e => e.node));
  }
  let finiteWrites = null, finiteWriteLimit = null;
  function discoverFiniteWrites() {
    if (finiteWrites) return;
    finiteWrites = new Set();
    if (!iterationBindings.length && !nodes.some(n => n.type === 'CallExpression' && arrayMethods.has(keyOf(n.callee)) || n.type === 'UnaryExpression' && n.operator === 'delete' || n.type === 'ForOfStatement')) return;
    // The scalar mutation pass cannot resolve element parameters. Resolve only
    // this extra alias flow, retaining its writes/escapes for the new proof.
    const state = finiteState(true);
    const related = finiteAliasNodes();
    const containers = n => related.has(n) ? finiteEval(n, emptyArguments, state).filter(v => v.kind === 'literal-container') : [];
    const invalidate = n => { for (const v of finiteEval(n, emptyArguments, state)) if (v.kind === 'literal-container') finiteWrites.add(v.node); };
    const plainPattern = p => p?.type === 'Identifier' || p?.type === 'AssignmentPattern' && plainPattern(p.left)
      || p?.type === 'ArrayPattern' && p.elements.every(e => !e || plainPattern(e))
      || p?.type === 'ObjectPattern' && p.properties.every(e => e.type === 'Property' && propertyKey(e) !== null && plainPattern(e.value));
    for (const n of nodes) {
      const lhs = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null;
      if (lhs?.type === 'MemberExpression') for (const v of containers(lhs.object)) finiteWrites.add(v.node);
      if (n.type === 'UnaryExpression' && n.operator === 'delete' && n.argument.type === 'MemberExpression') invalidate(n.argument.object);
      if (n.type === 'ForOfStatement' && n.left?.type === 'VariableDeclaration' && n.left.declarations.some(d => !plainPattern(d.id))) invalidate(n.right);
      if (n.type === 'CallExpression' || n.type === 'NewExpression') {
        const method = keyOf(n.callee), callback = n.arguments[0], index = ['reduce', 'reduceRight'].includes(method) ? 1 : 0;
        if (elementCallbacks.has(method) && (!isFunction(callback) || callback.id || !plainPattern(callback.params[index]))) invalidate(n.callee.object);
        if (['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'copyWithin', 'fill'].includes(keyOf(n.callee))) {
          for (const v of containers(n.callee.object)) finiteWrites.add(v.node);
        }
        const c = evalText(n.callee);
        if (!['builtin', 'canvas-function', 'numeric-format', 'array-method'].includes(c.kind)) n.arguments.forEach((arg, i) => {
          for (const v of containers(arg)) if (c.kind !== 'function' || callParameterIndex(n, i) === null || !preservesContainers(c.node, callParameterIndex(n, i), v.node)) {
            finiteWrites.add(v.node);
            audit('R2-rejected', arg, {container: span(v.node), cause: 'Container escapes or is not proved read-only', callee: source.slice(n.callee.start, n.callee.end)});
          }
        });
      }
      if (state.bound || finiteWriteLimit) { finiteWriteLimit ||= state.bound; break; }
    }
    finiteSteps += state.steps;
  }
  function finiteTable(v, state, at) {
    if (v.kind !== 'literal-container') return v;
    if (!state.discovery && !v.node.sourceOrigin) {
      discoverFiniteWrites();
      if (finiteWriteLimit || finiteSteps > 65536) { state.bound = finiteWriteLimit || finiteBad(at, 'Finite literal set not proved: member evaluations > 65536'); return state.bound; }
      if (finiteWrites.has(v.node) || containerWritten(value(v.node.type === 'ArrayExpression' ? 'array' : 'object', {}, [v.node]))) return finiteBad(at, 'Mutated array/object text flow');
    }
    if (v.node.type === 'ArrayExpression' && v.node.elements.some(e => !e || e.type === 'SpreadElement')) return finiteBad(at, 'Array hole/spread in text flow');
    if (v.node.type === 'ObjectExpression' && v.node.properties.some(p => p.type !== 'Property' || propertyKey(p) === null || propertyKey(p) === '__proto__' || p.kind !== 'init' || p.method)) return finiteBad(at, 'Computed/spread/method object flow');
    return v;
  }
  function finiteRead(input, key, node, args, state, seen) {
    const output = [];
    for (let v of input) {
      if (!finiteCharge(state, node)) break;
      v = finiteTable(v, state, node);
      if (v.kind === 'literal-container') {
        const table = v.node;
        const props = table.type === 'ObjectExpression' ? new Map(table.properties.map(p => [propertyKey(p), p.value])) : null;
        if (key === null) {
          for (const item of props ? props.values() : table.elements) {
            const members = finiteEval(item, args, state, seen);
            output.push(...members);
            if (state.bound || members.some(v => v.kind === 'non-literal')) break;
          }
        } else {
          const item = props ? props.get(key) : /^(?:0|[1-9]\d*)$/.test(key) ? table.elements[Number(key)] : null;
          if (item) output.push(...finiteEval(item, args, state, seen));
          else output.push({kind: props || !/^(?:0|[1-9]\d*)$/.test(key) ? 'missing-property' : 'missing-index', node, reason: 'Unknown property ' + key});
        }
      } else if (v.kind === 'text' && (key === null || /^(?:0|[1-9]\d*)$/.test(key))) {
        const chars = key === null ? v.text.split('') : Number(key) < v.text.length ? [v.text[Number(key)]] : [];
        for (const text of chars) {
          if (!finiteCharge(state, node)) break;
          output.push(text.isWellFormed() ? value('text', {text, escaped: v.escaped}, v.origins) : finiteBad(node, 'Lone surrogate in indexed string'));
        }
      } else output.push(v.kind === 'non-literal' ? v : finiteBad(node, 'Unknown property ' + key));
      if (output.some(v => v.kind === 'non-literal')) break;
    }
    return output;
  }
  function truthyGuard(expression, at) {
    const same = (a, b) => a?.type === 'Identifier' && b?.type === 'Identifier' ? lookup(a.name, a) === lookup(b.name, b) && a.name === b.name
      : a?.type === 'MemberExpression' && b?.type === 'MemberExpression' && keyOf(a) !== null && keyOf(a) === keyOf(b) && same(a.object, b.object);
    const implies = n => same(n, expression) || n?.type === 'LogicalExpression' && n.operator === '&&' && (implies(n.left) || implies(n.right));
    for (let child = at, p = parents.get(child); p; child = p, p = parents.get(p)) {
      if (p.type === 'IfStatement' && p.consequent === child && implies(p.test)
        || p.type === 'ConditionalExpression' && p.consequent === child && implies(p.test)
        || p.type === 'LogicalExpression' && p.operator === '&&' && p.right === child && implies(p.left)) return true;
      if (p.type === 'BlockStatement') {
        for (const statement of p.body.slice(0, p.body.indexOf(child))) if (statement.type === 'IfStatement' && !statement.alternate && statement.test.type === 'UnaryExpression' && statement.test.operator === '!' && implies(statement.test.argument)) {
          const body = statement.consequent;
          if (body.type === 'ReturnStatement' || body.type === 'BlockStatement' && body.body.length === 1 && body.body[0].type === 'ReturnStatement') return true;
        }
      }
    }
    return false;
  }
  const absentFiniteMember = v => ['missing-property', 'missing-index'].includes(v.kind) || v.kind === 'scalar' && !v.text || v.kind === 'text' && !v.text
    || v.kind === 'non-literal' && v.node?.type === 'Literal' && v.node.value === null;
  function finiteEval(n, args, state, seen = new Set()) {
    if (!n || seen.has(n) || seen.size > 64) return [finiteBad(n, 'Flow limit or cyclic binding')];
    if (!finiteCharge(state, n)) return [state.bound];
    seen = new Set(seen).add(n);
    const ev = child => finiteEval(child, args, state, seen);
    if (n.type === 'Literal') {
      if (!['string', 'number', 'boolean'].includes(typeof n.value) || typeof n.value === 'number' && !Number.isFinite(n.value)) return [finiteBad(n, 'Non-literal or null member')];
      const v = n.sourceOrigin ? value(typeof n.value === 'string' ? 'text' : 'scalar', {text: n.value, escaped: n.sourceEscaped}, [n]) : evalText(n);
      return [v.escaped ? finiteBad(n, 'Escaped sign input requires review') : v];
    }
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n), input = args.get(b);
      if (input !== undefined) {
        if (input.kind === 'argument') {
          const values = finiteEval(input.node, input.outer, state, seen);
          return !state.discovery && truthyGuard(n, n) ? values.filter(v => !absentFiniteMember(v)) : values;
        }
        if (['text', 'scalar'].includes(input.kind) && input.text !== null && !input.escaped) return [input];
        return [finiteBad(n, input.reason || 'Unresolved parameter member')];
      }
      const iteration = iterationInput(b, state.discovery);
      if (iteration) {
        state.attempted = true;
        const inputs = ev(iteration.node).map(v => v.kind === 'literal-container' && v.node.type === 'ArrayExpression'
          ? v : finiteBad(n, 'Element iteration requires an immutable literal array'));
        let items = iteration.table ? inputs : finiteRead(inputs, null, n, args, state, seen);
        for (const key of iteration.keys || []) items = finiteRead(items, key, n, args, state, seen);
        return state.discovery ? [...items, ...b.writes.flatMap(w => w.right ? ev(w.right) : [])] : b.mutated ? [finiteBad(n, 'Reassigned binding ' + b.name)] : items;
      }
      if (modules && b?.kind === 'import') {
        const imported = importedLiteral(b);
        return imported?.node ? ev(imported.node) : [finiteBad(n, imported?.reason || 'Imported namespace needs a static member')];
      }
      if (b?.init) {
        const items = ev(b.init);
        if (state.discovery) return [...items, ...b.writes.flatMap(w => w.right ? ev(w.right) : [])];
        if (b.mutated) return [finiteBad(n, 'Reassigned binding ' + b.name)];
        if (b.id.start > n.start && b.kind !== 'function') return [finiteBad(n, 'Binding read before initialization: ' + b.name)];
        if (b.kind !== 'const' && items.some(v => v.kind === 'literal-container')) return [finiteBad(n, 'Literal table requires an unmutated const')];
        return items;
      }
      if (!state.discovery && b && isFunction(b.declaration)) {
        const union = parameterUnion(b, state);
        if (union) return union;
      }
      const writes = !b && globalAssignments.get(n.name);
      if (state.discovery && writes) return writes.flatMap(w => w.right ? ev(w.right) : []);
      if (writes?.length === 1 && writes[0].operator === '=') return ev(writes[0].right);
      return [finiteBad(n, b?.kind === 'import' ? 'Imported table needs a provider' : evalText(n, 0, [], args).reason || 'Non-literal member')];
    }
    if (n.type === 'ArrayExpression' || n.type === 'ObjectExpression') return [finiteContainer(n)];
    if (state.discovery && n.type === 'SequenceExpression') return ev(n.expressions.at(-1));
    if (state.discovery && n.type === 'AssignmentExpression') return ev(n.right);
    if (state.discovery && n.type === 'ChainExpression') return ev(n.expression);
    if (state.discovery && isFunction(n)) {
      const {returned} = functionSummary(n);
      return returned ? ev(returned) : [finiteBad(n, 'Unresolved container callback return')];
    }
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression') {
      state.attempted = true;
      let left = ev(n.consequent || n.left);
      if (left.some(v => v.kind === 'non-literal')) return left;
      const right = ev(n.alternate || n.right);
      if (n.type === 'LogicalExpression' && ['??', '||'].includes(n.operator) && right.length === 1 && ['text', 'scalar'].includes(right[0].kind) && !right[0].escaped) left = left.filter(v => v.kind !== 'missing-property' && v.kind !== 'missing-index');
      return [...left, ...right];
    }
    if (n.type === 'MemberExpression') {
      const key = keyOf(n);
      if (key === null || n.computed && n.property.type !== 'Literal') state.attempted = true;
      const b = n.object.type === 'Identifier' && lookup(n.object.name, n.object);
      if (modules && b?.declaration?.type === 'ImportNamespaceSpecifier' && key !== null) {
        const imported = importedLiteral(b, key);
        return imported?.node ? ev(imported.node) : [finiteBad(n, imported?.reason || 'Unproved namespace member')];
      }
      let inputs = ev(n.object);
      if (!state.discovery && truthyGuard(n.object, n)) inputs = inputs.filter(v => !absentFiniteMember(v));
      const output = finiteRead(inputs, key, n, args, state, seen);
      return !state.discovery && truthyGuard(n, n) ? output.filter(v => !absentFiniteMember(v)) : output;
    }
    if (n.type === 'CallExpression' || n.type === 'AwaitExpression') {
      const call = n.type === 'AwaitExpression' ? n.argument : n;
      if (state.discovery && call?.type === 'CallExpression' && arrayMethods.has(keyOf(call.callee))) {
        // Unsupported aggregate returns may alias any input element. They are
        // never text proofs, but writes/escapes through them invalidate tables.
        const inputs = ev(call.callee.object);
        return [...inputs, ...finiteRead(inputs, null, n, args, state, seen), ...call.arguments.flatMap(ev)];
      }
      const c = call?.type === 'CallExpression' && evalText(call.callee, 0, [], args);
      if (n.type === 'CallExpression' && c?.kind === 'builtin' && c.name === 'Object.freeze' && n.arguments.length === 1) return ev(n.arguments[0]);
      if (c?.kind === 'function') {
        const {returned, pure} = functionSummary(c.node);
        if (returned && pure && !c.node.generator && c.node.async === (n.type === 'AwaitExpression')) {
          const inner = callArguments(c.node, call, args, c.closure);
          return finiteEval(returned, inner, state, seen).map(v => !state.discovery && v.kind === 'literal-container' ? finiteBad(n, 'Unsupported local container return') : v);
        }
      }
    }
    // Only the original evaluator can fold a template, concatenation, method,
    // conversion or arithmetic expression. Sets never mint new strings here.
    const base = evalText(n, 0, [], args);
    if (['text', 'scalar'].includes(base.kind) && base.text !== null && !base.escaped) return [base];
    return [finiteBad(n, base.escaped ? 'Escaped sign input requires review' : base.reason || 'Non-literal member')];
  }
  function numericBounds(n, args, seen = new Set()) {
    if (!n || seen.has(n) || seen.size >= 32) return null;
    seen = new Set(seen).add(n);
    const bounds = values => values.length && values.every(Number.isFinite) ? [Math.min(...values), Math.max(...values)] : null;
    const child = x => numericBounds(x, args, seen);
    const scalar = evalText(n, 0, [], args);
    if (scalar.kind === 'scalar' && typeof scalar.text === 'number') return bounds([scalar.text]);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n), input = args.get(b);
      if (input?.kind === 'argument') return numericBounds(input.node, input.outer, seen);
      const declaration = parents.get(b?.declaration), loop = parents.get(declaration);
      if (loop?.type === 'ForStatement') {
        const endpoints = [b.init, loop.test?.right].map(x => x && evalText(x, 0, [], args));
        if (endpoints.every(v => v?.kind === 'scalar' && typeof v.text === 'number')) return bounds(endpoints.map(v => v.text));
      }
      if (b?.kind === 'const' && !b.mutated && !b.writes.length && b.init) return child(b.init);
    }
    if (n.type === 'BinaryExpression') {
      const a = child(n.left), b = child(n.right);
      if (!a || !b) return null;
      if (n.operator === '+') return bounds([a[0] + b[0], a[1] + b[1]]);
      if (n.operator === '-') return bounds([a[0] - b[1], a[1] - b[0]]);
      if (n.operator === '*') return bounds(a.flatMap(x => b.map(y => x * y)));
      if (['/', '%'].includes(n.operator) && b[0] <= 0 && b[1] >= 0) return null;
      if (n.operator === '/') return bounds(a.flatMap(x => b.map(y => x / y)));
      if (n.operator === '%') return bounds([-Math.max(...b.map(Math.abs)), Math.max(...b.map(Math.abs))]);
      if (n.operator === '**' && b[0] === b[1] && Number.isInteger(b[0]) && !(b[0] < 0 && a[0] <= 0 && a[1] >= 0)) return bounds([a[0] ** b[0], a[1] ** b[0], ...(a[0] <= 0 && a[1] >= 0 ? [0] : [])]);
      if (['&', '|', '^', '<<', '>>'].includes(n.operator)) return [-2147483648, 2147483647];
      if (n.operator === '>>>') return [0, 4294967295];
    }
    if (n.type === 'UnaryExpression' && ['+', '-', '~'].includes(n.operator)) {
      const r = child(n.argument);
      if (r) return n.operator === '+' ? r : n.operator === '-' ? [-r[1], -r[0]] : [-2147483648, 2147483647];
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math' && builtin('Math', n.callee.object) && pristineMethod(keyOf(n.callee), 'Math')) {
      const method = keyOf(n.callee), ranges = n.arguments.map(child), r = ranges[0];
      if (method === 'random' && !ranges.length) return [0, 1];
      if (ranges.length && ranges.every(Boolean)) {
        if (['floor', 'ceil', 'round', 'trunc', 'cbrt', 'atan', 'asinh', 'tanh'].includes(method) && ranges.length === 1) return bounds(r.map(x => Math[method](x)));
        if (method === 'abs' && ranges.length === 1) return bounds([Math.abs(r[0]), Math.abs(r[1]), ...(r[0] <= 0 && r[1] >= 0 ? [0] : [])]);
        if (['sin', 'cos', 'sign'].includes(method) && ranges.length === 1) return [-1, 1];
        if (['min', 'max'].includes(method)) return bounds([Math[method](...ranges.map(r => r[0])), Math[method](...ranges.map(r => r[1]))]);
        if (method === 'sqrt' && ranges.length === 1 && r[0] >= 0) return bounds(r.map(Math.sqrt));
        if (['log', 'log2', 'log10'].includes(method) && ranges.length === 1 && r[0] > 0) return bounds(r.map(x => Math[method](x)));
        if (method === 'hypot') return bounds([0, Math.hypot(...ranges.map(r => Math.max(...r.map(Math.abs))))]);
      }
    }
    if (finiteAttempt(n, args)) {
      const values = finiteEval(n, args, finiteState());
      if (values.length && values.every(v => v.kind === 'scalar' && typeof v.text === 'number')) return bounds(values.map(v => v.text));
    }
    return null;
  }
  function numericExpression(n, args = emptyArguments, seen = new Set()) {
    if (!n || seen.has(n) || seen.size > 32) return false;
    seen = new Set(seen).add(n);
    const number = child => numericExpression(child, args, seen);
    if (n.type === 'Literal') return typeof n.value === 'number' && Number.isFinite(n.value);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n), input = args.get(b);
      if (input?.kind === 'argument') return numericExpression(input.node, input.outer, seen);
      if (input?.kind === 'scalar') return typeof input.text === 'number' && Number.isFinite(input.text);
      if (!b?.init) {
        if (!iterationInput(b) && !(isFunction(b?.declaration) && closedFunction(b.declaration))) return false;
        const values = finiteEval(n, args, finiteState());
        return values.length > 0 && values.every(v => v.kind === 'scalar' && typeof v.text === 'number' && Number.isFinite(v.text));
      }
      if (!['const', 'let', 'var'].includes(b.kind) || !number(b.init)) return false;
      if (!b.writes.length) return true;
      const declaration = parents.get(b.declaration), loop = parents.get(declaration), test = loop?.test, update = loop?.update;
      return loop?.type === 'ForStatement' && test?.type === 'BinaryExpression' && ['<', '<=', '>', '>='].includes(test.operator)
        && test.left.type === 'Identifier' && lookup(test.left.name, test.left) === b && number(test.right)
        && update?.type === 'UpdateExpression' && lookup(update.argument.name, update.argument) === b
        && (update.operator === '++' ? ['<', '<='].includes(test.operator) : ['>', '>='].includes(test.operator))
        && b.writes.every(w => w === update);
    }
    if (n.type === 'UnaryExpression' && ['+', '-', '~'].includes(n.operator)) return number(n.argument);
    if (n.type === 'BinaryExpression' && ['+', '-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>'].includes(n.operator)) {
      if (!number(n.left) || !number(n.right)) return false;
      // A numeric type is insufficient: NaN and Infinity contain letters.
      return numericBounds(n, args) !== null;
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math' && builtin('Math', n.callee.object) && pristineMethod(keyOf(n.callee), 'Math')) {
      const method = keyOf(n.callee);
      if (method === 'random' && !n.arguments.length) return true;
      if (!numericMath.has(method) || !n.arguments.every(number)) return false;
      if (['floor', 'ceil', 'round', 'trunc', 'abs', 'sign', 'sin', 'cos', 'atan', 'asinh', 'tanh', 'cbrt', 'clz32', 'imul', 'min', 'max'].includes(method) && n.arguments.length) return true;
      const v = evalText(n, 0, [], args);
      return v.kind === 'scalar' && typeof v.text === 'number' && Number.isFinite(v.text);
    }
    if (n.type === 'MemberExpression' && keyOf(n) === 'length') {
      const v = evalText(n.object, 0, [], args);
      return ['text', 'array'].includes(v.kind) && !containerWritten(v);
    }
    const v = evalText(n, 0, [], args);
    if (v.kind === 'scalar' && typeof v.text === 'number' && Number.isFinite(v.text)) return true;
    if (finiteAttempt(n, args)) {
      const values = finiteEval(n, args, finiteState());
      return values.length > 0 && values.every(v => v.kind === 'scalar' && typeof v.text === 'number' && Number.isFinite(v.text));
    }
    return false;
  }
  function numericText(n, args) {
    const number = child => numericExpression(child, args);
    if (number(n)) return value('text', {text: '0', escaped: false});
    if (n?.type === 'CallExpression' && n.arguments.length === 1 && n.callee.type === 'Identifier' && n.callee.name === 'String' && builtin('String', n.callee) && number(n.arguments[0])) return value('text', {text: '0', escaped: false});
    if (n?.type === 'CallExpression' && n.callee.type === 'MemberExpression' && keyOf(n.callee) === 'toFixed' && number(n.callee.object) && builtin('Number', n) && pristineMethod('toFixed', 'Number') && n.arguments.length <= 1) {
      const digits = n.arguments.length ? evalText(n.arguments[0], 0, [], args) : {kind: 'scalar', text: 0};
      if (digits.kind === 'scalar' && Number.isInteger(digits.text) && digits.text >= 0 && digits.text <= 100) return value('text', {text: '0', escaped: false});
    }
    const skeleton = (node, hole, origins) => {
      if (node?.type === 'Literal' && typeof node.value === 'string') { origins.add(node); return /\\/.test(source.slice(node.start + 1, node.end - 1)) ? null : node.value; }
      if (node?.type === 'TemplateLiteral') {
        if (!node.expressions.every(number) || node.quasis.some(q => /\\/.test(q.value.raw))) return null;
        node.quasis.forEach(q => origins.add(q));
        return node.quasis.map((q, i) => (q.value.cooked ?? q.value.raw) + (i < node.expressions.length ? hole : '')).join('');
      }
      if (node?.type === 'BinaryExpression' && node.operator === '+' && !number(node)) {
        const left = skeleton(node.left, hole, origins), right = skeleton(node.right, hole, origins);
        return left === null || right === null ? null : left + right;
      }
      return number(node) ? hole : null;
    };
    if (n?.type === 'TemplateLiteral' || n?.type === 'BinaryExpression' && n.operator === '+') {
      const origins = new Set(), first = skeleton(n, '0', origins), second = skeleton(n, '0123456789', origins);
      if (first !== null && second !== null) return value('finite-set', {members: [...new Set([first, second])].map(text => value('text', {text, escaped: false}, origins))}, origins);
    }
    return null;
  }
  function signText(n, args = emptyArguments) {
    const base = evalText(n, 0, [], args);
    if (base.kind === 'scalar' && !base.text && truthyGuard(n, n)) return value('finite-set', {members: []});
    if (base.kind !== 'unknown' && !(base.kind === 'sign-function' && finiteAttempt(n, args))) return base;
    const numeric = numericText(n, args);
    if (numeric) { audit('R3', n, {proof: 'numeric expression / two numeric skeletons', members: numeric.kind === 'finite-set' ? numeric.members.map(m => m.text) : []}); return numeric; }
    if (!finiteAttempt(n, args)) return base;
    const state = finiteState(); state.attempted = true;
    const items = finiteEval(n, args, state);
    const members = new Map();
    let bad = state.bound;
    for (const item of items) {
      if (bad) break;
      if (item.kind === 'missing-index') continue; // out-of-range indexing draws no text
      if (!['text', 'scalar'].includes(item.kind) || item.escaped || item.text === null) { bad = finiteBad(item.node || n, item.reason || 'Non-literal member'); break; }
      const text = String(item.text).normalize('NFC'), previous = members.get(text);
      members.set(text, value('text', {text, escaped: false}, previous ? merged([previous, item]) : item.origins));
      if (members.size > 2048) { bad = finiteBad(item.origins.values().next().value || n, 'Finite literal set not proved: members > 2048'); break; }
    }
    if (bad) return {...base, ...(bad.reason.startsWith('Finite literal set not proved:') ? {reason: bad.reason} : {}), nonLiteral: {...(bad.node?.sourceOrigin || location((bad.node || n).start)), reason: bad.reason}};
    if (proofs) audit('R2', n, {via: state.unions?.length ? 'call-site union' : 'finite literal row projection', members: [...members.values()].map(m => ({text: m.text, origins: [...m.origins].map(span)})), unions: state.unions || []});
    return value('finite-set', {members: [...members.values()], ...(state.unions?.length ? {proof: {rule: 'R2', via: 'call-site union', unions: state.unions}} : {})}, merged([...members.values()]));
  }
  function slotExpression(call, slot) {
    let n = call.arguments[slot.index];
    if (!n && slot.keys.length && ['ObjectExpression', 'ArrayExpression'].includes(slot.fallback?.type)) n = slot.fallback;
    for (const key of slot.keys) {
      if (key === '*' && n) n = {type: 'MemberExpression', object: n, computed: true, property: {type: 'Identifier', name: '<numeric-index>'}, start: n.start, end: n.end};
      else if (n?.type === 'ObjectExpression') n = n.properties.find(p => p.type === 'Property' && propertyKey(p) === key)?.value;
      else if (n?.type === 'ArrayExpression' && /^\d+$/.test(key)) n = n.elements[Number(key)];
      else if (n) n = {type: 'MemberExpression', object: n, computed: true, property: {type: 'Literal', value: key}, start: n.start, end: n.end};
    }
    return n || slot.fallback;
  }
  const definitionDescriptions = new Map();
  function definitionDescription(fn) {
    if (!modules) return null;
    const declaration = fn.type === 'FunctionDeclaration' ? fn : parents.get(fn);
    const name = fn.id?.name || (declaration?.type === 'VariableDeclarator' ? declaration.id.name : null);
    if (!signName(name) && !/^Export(?:Named|Default)Declaration$/.test(parents.get(declaration)?.type)
      && !/^Export(?:Named|Default)Declaration$/.test(parents.get(parents.get(declaration))?.type)) return null;
    if (!definitionDescriptions.has(fn)) definitionDescriptions.set(fn, modules.resolve({path, source, mode: 'definition', definitionStart: fn.start}));
    return definitionDescriptions.get(fn);
  }
  function roleCalls(call, c, args) {
    const imported = importedFunction(call.callee), fn = c.kind === 'function' ? c.node : null;
    const named = signName(call.callee.name || keyOf(call.callee));
    const descriptor = imported || fn && definitionDescription(fn);
    const delegatedApi = descriptor?.eligible && descriptor.sinks?.length && descriptor.sinks.every(s => s.safe) && descriptor.delegation?.().safe;
    if (!named && !delegatedApi) return false;
    const roles = fn ? rolesFor(fn) : imported?.roles;
    if (!roles) return false;
    const declaration = fn && parents.get(fn);
    const memo = c.memo || declaration?.type === 'CallExpression' && memoFunction(declaration) === fn;
    const selected = roles.filter(slot => {
      if (delegatedApi && slot.role === 'TEXT') return false;
      if (memo || imported || slot.role === 'STYLE' || slot.keys.some(k => textKeys.has(k))) return true;
      // Existing resolved bodies already check their actual primitive sinks.
      // Also retain a mixed style/escape slot as TEXT at the named API call.
      return (bindingReferences.get(slot.binding) || []).some(ref => {
        const p = parents.get(ref);
        return p?.type === 'AssignmentExpression' && p.right === ref && styleProperties.has(keyOf(p.left));
      });
    });
    if (delegatedApi) for (const sinkSlot of descriptor.sinks) {
      const original = roles.find(s => s.index === sinkSlot.index && s.keys.every((k, i) => k === sinkSlot.keys[i]));
      selected.push({...original, ...sinkSlot, role: 'TEXT'});
    }
    for (const slot of selected) {
      const expression = slotExpression(call, slot);
      if (!expression) continue;
      if (slot.role === 'STYLE') { audit('R1', expression, {callee: call.callee.name || keyOf(call.callee), index: slot.index, keys: slot.keys, role: 'STYLE', uses: slot.binding ? (bindingReferences.get(slot.binding) || []).map(span) : [], body: imported ? {path: imported.path, start: imported.start} : {start: fn.start}}); continue; }
      let input;
      // A caller's array literal is projected before it is passed to the API.
      // The provider separately proves that collection parameters are read-only.
      if (delegatedApi && slot.keys.at(-1) === '*' && expression.object?.type === 'ArrayExpression') {
        const members = expression.object.elements.map(item => signText(item, args));
        input = members.every(v => v.kind === 'text' || v.kind === 'scalar' || v.kind === 'finite-set')
          ? value('finite-set', {members: members.flatMap(v => v.kind === 'finite-set' ? v.members : [v])}, merged(members)) : unknown('Unproved delegated array member', members);
      } else input = signText(expression, args);
      sign(input, expression, call, delegatedApi ? 'Sign API caller text' : 'Text reaches an unresolved named signage sink');
      audit(delegatedApi ? 'R5' : 'R1', expression, {index: slot.index, keys: slot.keys, role: 'TEXT', members: input.kind === 'finite-set' ? input.members.map(m => m.text) : input.kind === 'text' ? [input.text] : null, definition: imported ? {path: imported.path, start: imported.start} : {path, start: fn.start}});
    }
    return !!(memo || imported || delegatedApi);
  }
  function injectedArgument(argument, call, args) {
    if (argument.type === 'ArrayExpression' && argument.elements.every(n => n && numericExpression(n, args))) { audit('R1s', argument, {shape: 'numeric array'}); return; }
    if (argument.type === 'ObjectExpression') {
      let unproved = false;
      for (const p of argument.properties) {
        if (p.type !== 'Property' || propertyKey(p) === null || p.kind !== 'init' || p.method) { sign(signText(argument, args), argument, call, 'Text reaches an unresolved named signage sink'); return; }
        const n = p.value, key = propertyKey(p);
        if (n.type === 'Literal' && typeof n.value === 'boolean' || numericExpression(n, args)) { audit('R1s', n, {key, shape: 'numeric/boolean property'}); continue; }
        if (n.type === 'Literal' && typeof n.value === 'string' && styleKey.test(key) && (styleLiteral.test(n.value) || identifierStyleLiteral(key, n.value))) { audit('R1s', n, {key, shape: 'constrained style literal'}); continue; }
        if (n.type === 'Literal' && typeof n.value === 'string') sign(signText(n, args), n, call, 'Text reaches an unresolved named signage sink');
        else unproved = true;
      }
      // Unsupported property expressions retain the BASE object refusal and
      // location; checking sibling literals must not weaken that refusal.
      if (unproved) sign(evalText(argument, 0, [], args), argument, call, 'Text reaches an unresolved named signage sink');
      if (!argument.properties.length) audit('R1s', argument, {shape: 'empty options'});
      return;
    }
    sign(signText(argument, args), argument, call, 'Text reaches an unresolved named signage sink');
  }
  const delegatedDefinitions = new Map();
  function delegatedSink(expression, at) {
    if (!modules || !expression) return false;
    let input = expression;
    if (input.type === 'ArrayExpression' && input.elements.length === 1 && input.elements[0]?.type === 'SpreadElement') input = input.elements[0].argument;
    while (input?.type === 'MemberExpression') input = input.object;
    const b = input?.type === 'Identifier' && lookup(input.name, input), fn = b?.declaration;
    if (!isFunction(fn) || !parameterSlots(fn, lookup).some(s => s.binding === b)) return false;
    const declaration = fn.type === 'FunctionDeclaration' ? fn : parents.get(fn);
    const exported = /^Export(?:Named|Default)Declaration$/.test(parents.get(declaration)?.type) || /^Export(?:Named|Default)Declaration$/.test(parents.get(parents.get(declaration))?.type);
    if (!namedTextWrapper(fn) && !exported) return false;
    const descriptor = definitionDescription(fn);
    if (!descriptor?.sinks?.length || !descriptor.sinks.every(s => s.safe)) return false;
    if (!delegatedDefinitions.has(fn)) delegatedDefinitions.set(fn, modules.resolve({path, source, mode: 'delegation', definitionStart: fn.start}));
    const proof = delegatedDefinitions.get(fn);
    if (!proof?.safe) { audit('R5-rejected', expression, {definition: {path, start: fn.start}, cause: proof?.reason || 'Missing complete module reference proof', reference: proof?.blockingReference}); return false; }
    audit('R5', expression, {definition: {path, start: fn.start}, references: proof.calls, proof: proof.reason});
    return true;
  }
  const namedTextWrapper = fn => {
    const parent = parents.get(fn);
    const name = fn?.id?.name || (parent?.type === 'VariableDeclarator' ? parent.id.name : null);
    return signName(name);
  };
  const hasNamedTextWrapper = nodes.some(n => isFunction(n) && namedTextWrapper(n));
  function wrapperParameterFlow(n, seen = new Set()) {
    if (!n || seen.has(n)) return false;
    if (seen.size > 14) return true; // an exhausted dependency proof retains the sink
    seen = new Set(seen).add(n);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (!b) return false;
      if (b.kind !== 'parameter') return wrapperParameterFlow(b.init, seen);
      const fn = b.declaration;
      if (!isFunction(fn)) return false;
      if (namedTextWrapper(fn)) return true;
      const index = parameterPosition(b).index;
      return index >= 0 && (incomingCalls.get(fn) || []).some(call => wrapperParameterFlow(call.arguments[index], seen));
    }
    if (n.type === 'MemberExpression' && keyOf(n) !== null) return wrapperPropertyFlow(n.object, [keyOf(n)], seen);
    if (n.type === 'CallExpression' || n.type === 'NewExpression') return n.arguments.some(a => wrapperParameterFlow(a, seen));
    if (isFunction(n)) return false;
    return Object.entries(n).some(([key, item]) => {
      if (key === 'loc' || n.type === 'MemberExpression' && key === 'property' && !n.computed || n.type === 'Property' && key === 'key' && !n.computed) return false;
      return Array.isArray(item) ? item.some(child => child?.type && wrapperParameterFlow(child, seen)) : item?.type ? wrapperParameterFlow(item, seen) : false;
    });
  }
  function wrapperPropertyFlow(n, keys, seen) {
    if (!n || seen.has(n)) return false;
    if (seen.size > 14) return true;
    seen = new Set(seen).add(n);
    if (!keys.length) return wrapperParameterFlow(n, new Set([...seen].filter(x => x !== n)));
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (!b) return false;
      if (b.kind !== 'parameter') return wrapperPropertyFlow(b.init, keys, seen);
      const fn = b.declaration;
      if (!isFunction(fn)) return false;
      if (namedTextWrapper(fn)) return true;
      const index = parameterPosition(b).index;
      return index >= 0 && (incomingCalls.get(fn) || []).some(call => wrapperPropertyFlow(call.arguments[index], keys, seen));
    }
    if (n.type === 'MemberExpression' && keyOf(n) !== null) return wrapperPropertyFlow(n.object, [keyOf(n), ...keys], seen);
    if (n.type === 'ObjectExpression') return n.properties.some(p => p.type === 'Property' && propertyKey(p) === keys[0] && wrapperPropertyFlow(p.value, keys.slice(1), seen));
    if (n.type === 'ArrayExpression') return wrapperPropertyFlow(n.elements[Number(keys[0])], keys.slice(1), seen);
    if (n.type === 'LogicalExpression') return wrapperPropertyFlow(n.left, keys, seen) || wrapperPropertyFlow(n.right, keys, seen);
    if (n.type === 'ConditionalExpression') return wrapperPropertyFlow(n.consequent, keys, seen) || wrapperPropertyFlow(n.alternate, keys, seen);
    return false;
  }
  // UI authority comes only from lexical named imports. No spelling, receiver,
  // helper return, or evaluated string can manufacture a UiText proof.
  const resolveImport = declaration => {
    const resolved = declaration?.type === 'ImportExpression' ? evalText(declaration.source) : null;
    const specifier = resolved ? resolved.kind === 'text' ? resolved.text : null : declaration?.source?.value;
    if (typeof specifier !== 'string' || specifier.includes('\\')) return null;
    return specifier.startsWith('/') ? posix.normalize(specifier).slice(1)
      : posix.normalize(posix.join(posix.dirname(path), specifier));
  };
  const uiImports = new Map(), jsonImports = new Map();
  let importsUiModule = false;
  for (const n of nodes) if (n.type === 'ImportDeclaration') {
    const importedPath = resolveImport(n);
    if (importedPath === UI_TEXT_MODULE) {
      importsUiModule = true;
      for (const spec of n.specifiers) if (spec.type === 'ImportSpecifier') {
        uiImports.set(lookup(spec.local.name, spec.local), spec.imported.name ?? spec.imported.value);
      }
    }
    if (UI_CONTENT_PATH.test(importedPath || '')) for (const spec of n.specifiers) {
      jsonImports.set(lookup(spec.local.name, spec.local), {path: importedPath, spec, declaration: n});
    }
  }
  const importedApi = (n, pristine = true) => {
    if (n?.type !== 'Identifier') return null;
    const b = lookup(n.name, n);
    return b && (!pristine || !b.mutated && !b.members.length) ? uiImports.get(b) : null;
  };
  const uiRefused = (reason, expression, at = expression, via = null) => sign(unknown(reason), expression, at, reason, via);
  const uiProofSinks = new Set();
  function provenanceSink(expression, at) {
    if (path !== UI_TEXT_MODULE || expression?.type !== 'CallExpression' || expression.callee.type !== 'Identifier'
      || expression.callee.name !== 'textOf' || expression.arguments.length !== 1) return false;
    const b = lookup('textOf', expression.callee), parameter = expression.arguments[0];
    const input = parameter?.type === 'Identifier' && lookup(parameter.name, parameter);
    if (b?.scope !== root || b.kind !== 'function' || b.init?.type !== 'FunctionDeclaration' || b.mutated || b.members.length
      || input?.kind !== 'parameter' || !isFunction(input.declaration) || input.mutated || input.members.length
      || parameterPosition(input).directIndex < 0) return false;
    uiProofSinks.add(at); provenUses.add(at.start);
    const api = at.type === 'AssignmentExpression' ? 'setUiText' : keyOf(at.callee);
    records.push({...span(expression), text: '', context: 'ui-provenance-sink', nonSign: true, nonCommercial: false,
      reason: 'Exact private textOf(parameter) sink in the UI text module', sinks: [sink(at)]});
    uiText.sinks.push({...span(at), api, path, context: 'ui-provenance-sink'});
    return true;
  }
  // ArgumentFrame retains the caller's AST node, rather than only its evaluated
  // value. Substitution must preserve branches, methods and literal containers.
  function acceptsUi(n, args = emptyArguments, seen = new Set()) {
    if (!n || seen.has(n) || seen.size > 64) return false;
    seen = new Set(seen).add(n);
    const accept = child => acceptsUi(child, args, seen);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (!b) return !globalWrites.has(n.name);
      if (b.mutated || b.members.length) return false;
      const input = args.get(b);
      if (input !== undefined) return input.kind === 'argument' && acceptsUi(input.node, input.outer, seen);
      if (b.kind === 'parameter' || b.kind === 'import' || !b.init) return true;
      return b.kind === 'const' && accept(b.init);
    }
    if (n.type === 'CallExpression') return uiValues.has(importedApi(n.callee));
    if (n.type === 'MemberExpression') return memberOfUi(n.object, args, seen);
    if (n.type === 'ConditionalExpression') return accept(n.consequent) && accept(n.alternate);
    if (n.type === 'LogicalExpression') return accept(n.left) && accept(n.right);
    return false;
  }
  function memberOfUi(n, args, seen, wrappedConst = false) {
    if (!n || seen.has(n) || seen.size > 64) return false;
    seen = new Set(seen).add(n);
    if (n.type === 'CallExpression') return uiValues.has(importedApi(n.callee)) || wrappedConst && importedApi(n.callee) === 'uiWrap';
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (!b || b.mutated || b.members.length) return false;
      const input = args.get(b);
      if (input !== undefined) return input.kind === 'argument' && memberOfUi(input.node, input.outer, seen, wrappedConst);
      return b.kind === 'const' && memberOfUi(b.init, args, seen, true);
    }
    return false;
  }
  function sourceLetters(n, args = emptyArguments, seen = new Set(), lettersOnly = true) {
    if (!n || seen.has(n)) return false;
    if (seen.size > 64) return true;
    seen = new Set(seen).add(n);
    const letters = child => sourceLetters(child, args, seen, lettersOnly);
    if (n.type === 'Literal') return typeof n.value === 'string' && (!lettersOnly || /\p{L}/u.test(n.value));
    if (n.type === 'TemplateLiteral') return !lettersOnly || n.quasis.some(q => /\p{L}/u.test(q.value.cooked ?? q.value.raw)) || n.expressions.some(letters);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n), input = args.get(b);
      if (input?.kind === 'argument') return sourceLetters(input.node, input.outer, seen, lettersOnly);
      return !!b && b.kind !== 'function' && [b.init, ...b.writes.map(w => w.right)].some(letters);
    }
    if (n.type === 'ArrayExpression') return n.elements.some(letters);
    if (n.type === 'ObjectExpression') return n.properties.some(p => letters(p.value || p.argument));
    if (n.type === 'MemberExpression') {
      const object = allocation(n.object), key = keyOf(n);
      if (!object) return false;
      return (object.type === 'ArrayExpression' ? key === null ? object.elements : [object.elements[Number(key)]]
        : object.properties.filter(p => p.type === 'Property' && (key === null || propertyKey(p) === key)).map(p => p.value)).some(letters);
    }
    if (n.type === 'ConditionalExpression') return letters(n.consequent) || letters(n.alternate);
    if (n.type === 'LogicalExpression' || n.type === 'BinaryExpression') return letters(n.left) || letters(n.right);
    // Calls and function bodies are not literal format variables. In particular,
    // a UiText-producing callback's keys and URL validation are not UI copy.
    return false;
  }
  function moderatorOptions(n) {
    if (n === undefined) return true;
    if (n.type !== 'ObjectExpression') return false;
    const pending = [n];
    while (pending.length) {
      const at = pending.pop();
      if (at.type === 'SpreadElement' || at.type === 'TemplateLiteral' || at.type === 'Literal' && typeof at.value === 'string') return false;
      if (at.type === 'Property' && (at.computed || at.method || at.kind !== 'init' || propertyKey(at) === 'filter')) return false;
      for (const [key, child] of Object.entries(at)) {
        if (key === 'loc' || key === 'key' && !at.computed || key === 'property' && !at.computed) continue;
        if (Array.isArray(child)) pending.push(...child.filter(c => c?.type));
        else if (child?.type) pending.push(child);
      }
    }
    return true;
  }
  const watchedJson = new Map([...jsonImports].filter(([, ref]) => importsUiModule || /^content\/(?:nq|schools)\//.test(ref.path)));
  function jsonRoot(n, args = emptyArguments, seen = new Set()) {
    if (!n || !watchedJson.size || seen.has(n)) return null;
    if (seen.size > 64) return watchedJson.values().next().value; // exhaustion cannot conceal mutation
    seen = new Set(seen).add(n);
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (watchedJson.has(b)) return watchedJson.get(b);
      const input = args.get(b);
      if (input?.kind === 'argument') { const ref = jsonRoot(input.node, input.outer, seen); if (ref) return ref; }
      if (b) for (const child of [b.init, ...b.writes.map(w => w.right)]) { const ref = jsonRoot(child, args, seen); if (ref) return ref; }
    }
    if (n.type === 'MemberExpression') return jsonRoot(n.object, args, seen);
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression') return jsonRoot(n.consequent || n.left, args, seen) || jsonRoot(n.alternate || n.right, args, seen);
    return null;
  }
  for (const n of nodes) {
    if (n.type === 'AssignmentExpression' && keyOf(n.left) === 'textContent' && path === UI_TEXT_MODULE
      && !(n.operator === '=' && provenanceSink(n.right, n))) sign(evalText(n.right), n.right, n, 'Text assigned to an unproven DOM text sink');
    if (n.type === 'CallExpression' && ['fillText', 'strokeText'].includes(keyOf(n.callee))) provenanceSink(n.arguments[0], n);
    if (path !== UI_TEXT_MODULE) {
      if (n.type === 'ImportDeclaration' && resolveImport(n) === UI_TEXT_MODULE && n.specifiers.some(s => s.type === 'ImportNamespaceSpecifier')
        || /^Export(?:Named|All)Declaration$/.test(n.type) && resolveImport(n) === UI_TEXT_MODULE
        || n.type === 'ImportExpression' && resolveImport(n) === UI_TEXT_MODULE) uiRefused('UI text: indirect mint', n);
      if (n.type === 'Identifier') {
        const b = lookup(n.name, n), api = importedApi(n, false), parent = parents.get(n);
        if (uiMints.has(api) && n !== b.id && parent?.type !== 'ImportSpecifier'
          && !(parent?.type === 'CallExpression' && parent.callee === n && !b.mutated && !b.members.length)) uiRefused('UI text: indirect mint', n);
      }
    }
    const lhs = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' || n.type === 'UnaryExpression' && n.operator === 'delete' ? n.argument : null;
    const method = n.type === 'CallExpression' && keyOf(n.callee);
    const mutationTarget = lhs?.type === 'MemberExpression' ? lhs.object
      : ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'copyWithin', 'fill'].includes(method) ? n.callee.object
      : ['assign', 'defineProperty', 'defineProperties'].includes(method) && builtinRoots(n.callee.object).has('Object') ? n.arguments[0] : null;
    if (mutationTarget && watchedJson.size && contextsFor(owners.get(n)).some(args => jsonRoot(mutationTarget, args))) uiRefused('UI text: mutated content table', mutationTarget, n);
    if (n.type !== 'CallExpression') continue;
    const api = importedApi(n.callee);
    if (uiSinks.has(api)) {
      uiText.sinks.push({...span(n), api, path});
      for (const args of contextsFor(owners.get(n))) if (!acceptsUi(n.arguments[1], args)) uiRefused('UI text sink: source text', n.arguments[1] || n, n);
    }
    if (path === UI_TEXT_MODULE) continue;
    if (api === 'contentTable' || api === 'loadContentTable') {
      const literal = n.arguments[api === 'contentTable' ? 1 : 0];
      const contentPath = literal?.type === 'Literal' && typeof literal.value === 'string' && UI_CONTENT_PATH.test(literal.value) ? literal.value : null;
      uiText.contentRefs.push({...span(n), api, path: contentPath});
      let proven = contentPath && n.arguments.length === (api === 'contentTable' ? 2 : 1);
      if (api === 'contentTable') {
        const id = n.arguments[0], b = id?.type === 'Identifier' && lookup(id.name, id), ref = jsonImports.get(b);
        proven &&= b && !b.mutated && ref?.spec.type === 'ImportDefaultSpecifier' && ref.path === contentPath
          && ref.declaration.attributes?.length === 1 && (ref.declaration.attributes[0].key.name ?? ref.declaration.attributes[0].key.value) === 'type' && ref.declaration.attributes[0].value.value === 'json';
      }
      if (!proven) uiRefused('UI text: unproven content table', n);
    }
    if (api === 'userText') {
      const call = n.arguments[0], callee = call?.type === 'CallExpression' && call.callee;
      const b = callee?.type === 'Identifier' && lookup(callee.name, callee), spec = b?.declaration, declaration = parents.get(spec);
      const moderator = spec?.type === 'ImportSpecifier' && resolveImport(declaration) + '#' + (spec.imported.name ?? spec.imported.value);
      uiText.userSites.push({...span(n), api, moderator: moderator || null});
      let proven = n.arguments.length === 1 && b && !b.mutated && !b.members.length && UI_TEXT_MODERATORS.includes(moderator)
        && call.arguments.length >= 1 && call.arguments.length <= 2 && moderatorOptions(call.arguments[1]);
      if (proven) for (const args of contextsFor(owners.get(n))) {
        const input = evalText(call.arguments[0], 0, [], args);
        if (['text', 'scalar'].includes(input.kind) || [...input.origins].some(o => o.type === 'TemplateElement' || o.type === 'Literal' && typeof o.value === 'string')
          || sourceLetters(call.arguments[1], args, new Set(), false)) proven = false;
      }
      if (!proven) uiRefused('UI text: unmoderated user text', n);
    }
    if (api === 'uiFormat') for (const args of contextsFor(owners.get(n))) if (sourceLetters(n.arguments[1], args)) uiRefused('UI text: letters in format variable', n.arguments[1], n);
  }
  // Keep a located witness at each local forwarding call as well as its sink.
  for (const [fn, calls] of incomingCalls) {
    const candidates = (nodesByFunction.get(fn) || []).filter(n => n.type === 'CallExpression' && uiSinks.has(importedApi(n.callee)));
    for (const call of calls) for (const outer of contextsFor(owners.get(call))) {
      const args = callArguments(fn, call, outer);
      for (const n of candidates) if (!acceptsUi(n.arguments[1], args)) {
        const argument = n.arguments[1], b = argument?.type === 'Identifier' && lookup(argument.name, argument);
        const index = b?.declaration === fn ? parameterPosition(b).directIndex : -1;
        uiRefused('UI text sink: source text', call.arguments[index >= 0 ? index : 0] || call, call, n);
      }
    }
  }
  for (const n of nodes) {
    if (uiProofSinks.has(n)) continue;
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') {
      const dom = evalText(n.left.object), prop = keyOf(n.left), context = isUi(dom, n);
      if (context && n.operator === '=' && ['textContent', 'innerText'].includes(prop)) mark(evalText(n.right), context, 'Text assigned to proven DOM ' + dom.tag + ' UI', n);
      else if (['textContent', 'innerText', 'innerHTML'].includes(prop) && (namedTextWrapper(owners.get(n)) || hasNamedTextWrapper && wrapperParameterFlow(n.right))) for (const args of contextsFor(owners.get(n))) sign(signText(n.right, args), n.right, n, 'Text assigned to an unproven DOM text sink');
    }
    if (n.type !== 'CallExpression' && n.type !== 'NewExpression') continue;
    const callee = evalText(n.callee), method = keyOf(n.callee);
    if (callee.kind === 'builtin' && /^(?:Error|TypeError|RangeError)$/.test(callee.name)) for (const a of n.arguments) mark(evalText(a), 'diagnostic', 'Argument of unshadowed intrinsic ' + callee.name, n);
    if (n.callee.type === 'MemberExpression' && method === 'setAttribute' && pristineMethod(method) && !callee.maybeSign && !callee.reason?.startsWith('Reassigned DOM member')) {
      const dom = evalText(n.callee.object), name = evalText(n.arguments[0]), text = evalText(n.arguments[1]);
      if (dom.kind === 'dom' && dom.tag === 'svg-path' && name.text === 'd' && text.kind === 'text' && validSvgPath(text.text)) mark(text, 'svg-path', 'Validated SVG path geometry on a proven SVG path element', n, true);
      const context = isUi(dom, n);
      if (context && ['title', 'aria-label', 'label'].includes(name.text)) mark(text, context, 'Accessible label of proven DOM UI', n);
    }
    const parameterCallee = n.callee.type === 'Identifier' && lookup(n.callee.name, n.callee)?.kind === 'parameter';
    const roleApi = importedFunction(n.callee);
    if (directSign(n, callee) || callee.kind === 'function' && (signName(n.callee.name || method) || definitionDescription(callee.node)?.eligible && definitionDescription(callee.node)?.sinks?.length) || roleApi?.sinks?.length || callee.kind === 'canvas-function' || ['fillText', 'strokeText'].includes(method) || parameterCallee) for (const args of contextsFor(owners.get(n))) {
      if (unreachableCall(n, args)) continue;
      const c = evalText(n.callee, 0, [], args);
      if (roleCalls(n, c, args)) continue;
      if (directSign(n, c)) {
        // Unknown named sinks have no proved parameter positions: every input
        // must resolve independently, including later text arguments.
        for (const argument of n.arguments.length ? n.arguments : [n]) {
          if (argument !== n && !c.maybeSign) { injectedArgument(argument, n, args); continue; }
          const input = argument === n ? unknown('Missing signage input') : signText(argument, args);
          sign(c.maybeSign ? unknown('Unresolved signage callee binding', [input]) : input, argument, n, 'Text reaches an unresolved named signage sink');
        }
      } else if (['fillText', 'strokeText'].includes(method) || c.kind === 'canvas-function') {
        const receiver = c.receiver || n.callee.object;
        const textReceiver = evalText(receiver, 0, [], args);
        const pristineCanvas = textReceiver.kind === 'canvas-context' && !containerWritten(textReceiver)
          && ![...textReceiver.origins].some(origin => escapedDom.has(origin));
        if (pristineCanvas && isUi(textReceiver.canvas, n)) mark(evalText(n.arguments[0], 0, [], args), 'ui-hud', 'Canvas belongs to proven HUD element with unchanged text methods', n);
        else if (!delegatedSink(n.arguments[0], n)) sign(signText(n.arguments[0], args), n.arguments[0], n, 'Canvas fillText/strokeText is an unproven signage sink');
      }
    }
    if (callee.kind === 'function' && purePrefixFunction(callee.node)) {
      const fn = callee.node, body = fn.body.type === 'BlockStatement' ? fn.body.body[0].argument : fn.body;
      const args = callArguments(fn, n);
      classifyPrefixArray(evalText(body.callee.object, 0, [], args), n, body.arguments[0]);
    }
    if (method === 'some') classifyPrefixArray(evalText(n.callee.object), n, n.arguments[0]);
  }
  function prefixCallback(callback) {
    if (!isFunction(callback) || callback.params.length !== 1 || callback.params[0].type !== 'Identifier') return false;
    const body = callback.body;
    if (nodes.some(n => n.type === 'AssignmentExpression' && keyOf(n.left) === 'startsWith')) return false;
    const receiver = body?.callee?.object;
    if (receiver?.type !== 'Identifier') return false;
    const b = lookup(receiver.name, receiver);
    if (!b || b.mutated) return false;
    if (b.kind === 'parameter') {
      const fn = b.declaration, outer = fn.body?.type === 'BlockStatement' && fn.body.body.length === 1 ? fn.body.body[0].argument : fn.body;
      if (fn.params.length !== 2 || outer?.type !== 'CallExpression' || keyOf(outer.callee) !== 'some' || outer.arguments[0] !== callback) return false;
      const index = fn.params.indexOf(b.id);
      for (const call of nodes.filter(n => n.type === 'CallExpression' && evalText(n.callee).node === fn)) {
        const input = evalText(call.arguments[index]);
        if (!['text', 'unknown'].includes(input.kind) || containsSink(input)) return false;
      }
    } else if (evalText(receiver).kind !== 'text') return false;
    return body?.type === 'CallExpression' && keyOf(body.callee) === 'startsWith' && body.arguments.length === 1 && body.arguments[0].type === 'Identifier' && lookup(body.arguments[0].name, body.arguments[0]) === lookup(callback.params[0].name, callback.params[0]);
  }
  function purePrefixFunction(fn) {
    const body = fn.body.type === 'BlockStatement' && fn.body.body.length === 1 && fn.body.body[0].type === 'ReturnStatement' ? fn.body.body[0].argument : fn.body;
    return body?.type === 'CallExpression' && keyOf(body.callee) === 'some' && body.arguments.length === 1 && prefixCallback(body.arguments[0]);
  }
  function classifyPrefixArray(array, at, callback) {
    if (array.kind === 'array' && !containerWritten(array) && array.items.every(x => x.kind === 'text') && prefixCallback(callback)) mark(array, 'classification-data', 'Literal prefix array consumed by some(prefix => word.startsWith(prefix))', at);
  }
  // Keep call-site evidence as well as the primitive location. Each incoming
  // environment is separate; a finite proof never merges distinct callers.
  for (const [fn, calls] of incomingCalls) {
    const candidates = (nodesByFunction.get(fn) || []).filter(n => {
      if (n.type !== 'CallExpression' && n.type !== 'NewExpression') return false;
      const c = evalText(n.callee);
      return directSign(n, c) || c.kind === 'canvas-function' || ['fillText', 'strokeText'].includes(keyOf(n.callee));
    });
    if (!candidates.length) continue;
    for (const call of calls) for (const outer of contextsFor(owners.get(call))) {
      const args = callArguments(fn, call, outer);
      for (const n of candidates) {
        const c = evalText(n.callee, 0, [], args), method = keyOf(n.callee);
        const named = directSign(n, c), canvas = c.kind === 'canvas-function' || ['fillText', 'strokeText'].includes(method);
        if (!named && !canvas) continue;
        // Proven HUD text stays UI at both levels of evidence.
        if (canvas && provenUses.has(n.start)) continue;
        for (let i = 0; i < (named ? n.arguments.length : Math.min(1, n.arguments.length)); i++) {
          const argument = n.arguments[i];
          if (named && !c.maybeSign && argument.type === 'ObjectExpression') { injectedArgument(argument, n, args); continue; }
          const input = signText(argument, args);
          const parameter = argument.type === 'Identifier' && lookup(argument.name, argument);
          const index = parameter?.declaration === fn ? parameterPosition(parameter).directIndex : -1;
          sign(c.maybeSign ? unknown('Unresolved signage callee binding', [input]) : input, call.arguments[index >= 0 ? index : 0], call, 'Local callee forwards text to a signage sink', n);
        }
      }
    }
  }
  // The established tuple schema explicitly renders the fourth field as text.
  for (const b of bindings) if (b.name === 'SHOP_SIGNS' && b.init) {
    // Read only the authored text slot from each literal tuple. Evaluating the
    // complete generated array would spend the bounded flow budget on numeric
    // coordinates and could turn an otherwise valid generic catalogue into an
    // unrelated parse/flow refusal.
    const schema = b.init.type === 'ArrayExpression' ? null : evalText(b.init);
    const mutated = writesToContainers.some(w => [...w.container.origins].some(o => o.start >= b.init.start && o.end <= b.init.end || schema?.origins.has(o)));
    if (b.mutated || mutated) {
      sign(unknown('Mutated SHOP_SIGNS data'), b.init, b.init, 'SHOP_SIGNS tuple text');
    } else if (b.init.type === 'ArrayExpression') for (const row of b.init.elements) {
      const textNode = row?.type === 'ArrayExpression' ? row.elements[3] : null;
      sign(textNode ? evalText(textNode) : unknown('Missing SHOP_SIGNS text'), textNode || row || b.init, b.init, 'SHOP_SIGNS tuple text');
    } else {
      const data = schema;
      if (data.kind === 'array') for (const row of data.items) sign(row.kind === 'array' ? row.items[3] || unknown('Missing SHOP_SIGNS text') : unknown('Unknown SHOP_SIGNS tuple'), b.init, b.init, 'SHOP_SIGNS tuple text');
      else sign(unknown('Unknown SHOP_SIGNS data', [data]), b.init, b.init, 'SHOP_SIGNS tuple text');
    }
  }
  for (const [n, r] of literalRecords) {
    const p = parents.get(n);
    // A measured window-light occupancy formula is rule prose, not a company.
    if (p?.type === 'Property' && propertyKey(p) === 'windowLit' && /^nightOccupancy × \(0\.\d+ at \d{2}:\d{2}–\d{2}h, 0\.\d+ at \d{2}–\d{2}:\d{2}, 0\.\d+ at \d{2}:\d{2}–\d{2}h\); SHELL = 0$/u.test(r.text)) {
      const keys = []; let a = p;
      while (a) { if (a.type === 'Property') keys.push(propertyKey(a)); a = parents.get(a); }
      const owner = bindings.find(b => b.name === 'HLOD_DATA' && b.init && n.start >= b.init.start && n.end <= b.init.end && !b.mutated);
      if (owner && owner.kind === 'const' && evalText(owner.init).props?.get('schema')?.text === 'hp.gfx.hlod/1' && keys.join('.') === 'windowLit.f11_estate.nightRules' && !containerWritten(evalText(owner.init))) mark(value('text', {text: r.text}, [n]), 'technical-rule', 'Non-commercial window-light occupancy rule: shell geometry has zero lit windows', n, true);
    }
  }
  // The only comment relief is tied to a real, numeric calibration threshold
  // and its comparison. Standalone comments retain the raw brand policy.
  for (const b of bindings) if (b.name === 'T2M_SCORE_MIN' && !b.mutated && b.init?.type === 'Literal' && typeof b.init.value === 'number') {
    const declaration = parents.get(b.declaration), exported = parents.get(declaration)?.type === 'ExportNamedDeclaration';
    const end = source.indexOf('\n', declaration?.end ?? 0), lineEnd = end < 0 ? source.length : end;
    const tail = source.slice(declaration?.end, lineEnd);
    const match = /^\s*(\/\/ PROVISIONAL: XH0 calibrates on the owner's ([\p{L}\p{N}]+))\s*$/u.exec(tail);
    const compared = nodes.some(n => n.type === 'BinaryExpression' && n.operator === '>=' && n.right.type === 'Identifier' && lookup(n.right.name, n.right) === b && keyOf(n.left) === 'score');
    const iosGate = bindings.some(x => x.name === 'IOS_T2M_ALLOWED' && !x.mutated && x.init?.value === false);
    if (exported && match && signOrigins.has(b.init)) errors.push({...span(b.init), reason: 'Calibration annotation also reaches a signage sink'});
    if (exported && match && calibrationDevices.some(name => name.toLowerCase() === match[2].toLowerCase()) && compared && iosGate) {
      const start = declaration.end + tail.indexOf('//');
      records.push({start, end: start + match[1].length, ...location(start), text: match[1], context: 'device-calibration', nonSign: true,
        nonCommercial: !signOrigins.has(b.init), reason: 'Non-commercial PROVISIONAL device calibration attached to a numeric score threshold used in a score comparison', sinks: [sink(declaration)]});
    }
  }
  // A benign use cannot vouch for an additional unknown consumer. In
  // particular, passing rule prose to an unsupported renderer loses relief.
  const ambiguousOrigins = new Map();
  const ambiguous = (origin, at) => { if (!ambiguousOrigins.has(origin)) ambiguousOrigins.set(origin, []); ambiguousOrigins.get(origin).push(sink(at)); };
  for (const n of nodes) {
    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const c = evalText(n.callee);
      if (provenUses.has(n.start) || c.kind === 'builtin' || directSign(n, c)) continue;
      const values = n.arguments.map(a => evalText(a));
      if (n.callee.type === 'MemberExpression') values.push(evalText(n.callee.object));
      for (const v of values) for (const o of v.origins) ambiguous(o, n);
    }
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !provenUses.has(n.start)) {
      for (const o of evalText(n.right).origins) ambiguous(o, n);
    }
  }
  for (const [n, consumers] of ambiguousOrigins) {
    const r = literalRecords.get(n);
    if (r?.nonSign) { r.context = 'unknown'; r.nonSign = false; r.nonCommercial = false; r.reason = 'Text has an additional unsupported consumer'; r.sinks.push(...consumers); }
  }
  // Sign flow has final authority, including origins previously used as UI/data.
  for (const n of signOrigins) {
    const r = literalRecords.get(n); if (!r) continue;
    r.context = 'sign'; r.nonSign = false; r.nonCommercial = false; r.reason = 'Source text also reaches a signage sink';
    r.sinks.push(...signs.filter(s => s.origins.some(o => o.start === n.start && o.end === n.end)).map(s => s.sink));
  }
  if (signs.some(s => s.unknown)) for (const r of records) if (r.nonCommercial) {
    r.nonCommercial = false;
    r.reason = 'Unresolved signage flow prevents proof that this span stays non-commercial';
  }
  for (const r of records) {
    r.publicPlace = r.context !== 'device-calibration' && places.has(normalizePlace(r.text));
    if (r.publicPlace) r.reason = 'Exact name from the supplied public-place catalogues';
  }
  if (limitNode || intrinsicLimit) {
    errors.push({...span(limitNode || intrinsicLimit), reason: 'Source constant-flow file limit requires review'});
    for (const r of records) { r.context = 'unknown'; r.nonSign = false; r.nonCommercial = false; r.publicPlace = false; }
  }
  return {records, signs, errors, uiText, state: 'code'};
}

function validSvgPath(text) {
  // A complete, bounded path grammar: command letters and finite numeric pairs.
  if (!text.trim() || text.length > 100000 || !/^[\sMmZzLlHhVvCcSsQqTtAa\d.,+eE-]+$/.test(text)) return false;
  if (/,\s*,|,\s*$|[a-z]\s*,|,\s*[a-z]/i.test(text)) return false;
  const tokenRE = /[MmZzLlHhVvCcSsQqTtAa]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g;
  const tokens = []; let cursor = 0;
  for (const match of text.matchAll(tokenRE)) {
    if (!/^[\s,]*$/.test(text.slice(cursor, match.index))) return false;
    tokens.push(match[0]); cursor = match.index + match[0].length;
  }
  if (!/^[\s,]*$/.test(text.slice(cursor))) return false;
  if (!/^[Mm]$/.test(tokens[0] || '')) return false;
  const arity = {m:2,z:0,l:2,h:1,v:1,c:6,s:4,q:4,t:2,a:7}; let i = 0;
  while (i < tokens.length) {
    const command = tokens[i++], count = arity[command.toLowerCase()];
    if (count === undefined) return false;
    let n = 0;
    while (i < tokens.length && !/^[a-z]$/i.test(tokens[i])) {
      const v = Number(tokens[i++]); if (!Number.isFinite(v)) return false;
      if (command.toLowerCase() === 'a' && (n % 7 < 2 && v < 0 || [3, 4].includes(n % 7) && v !== 0 && v !== 1)) return false;
      n++;
    }
    if (count ? n < count || n % count : n !== 0) return false;
  }
  return true;
}

function classifyHtml(path, source, places, calibrationDevices, modules, scriptsOnly = false) {
  const records = [], signs = [], errors = [], scripts = [], stack = [], voids = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  const uiText = {sinks: [], contentRefs: [], userSites: []};
  // Native document semantics prove prose without trusting a path, id or class.
  // Foreign/embedded/custom elements and attributes do not inherit this proof.
  const proseTags = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  const phrasingTags = new Set(['a', 'span', 'em', 'strong', 'b', 'i', 'small', 'mark', 'abbr', 'time']);
  const proseContainers = new Set(['html', 'body', 'main', 'article', 'section', 'div', 'header', 'footer', 'blockquote', ...phrasingTags, ...proseTags]);
  const position = start => ({start, line: source.slice(0, start).split('\n').length, column: start - source.lastIndexOf('\n', start - 1)});
  const decode = text => text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (raw, entity) => {
    if (entity[0] !== '#') return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[entity.toLowerCase()];
    const n = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    if (n <= 0 || n > 0x10ffff) throw Error('Invalid HTML character reference'); return String.fromCodePoint(n);
  });
  const add = (start, end, text, context, reason, nonCommercial = false, sinks = null) => {
    const decoded = decode(text);
    records.push({...position(start), end, text: decoded, syntax: 'html', context, reason, nonSign: context !== 'unknown', nonCommercial, publicPlace: context !== 'html-comment' && places.has(normalizePlace(decoded)), sinks: sinks || [{...position(start), end, expression: context}]});
  };
  let i = 0;
  try {
    while (i < source.length) {
      if (source.startsWith('<!--', i)) { const end = source.indexOf('-->', i + 4); if (end < 0) throw Error('Unclosed HTML comment'); add(i + 4, end, source.slice(i + 4, end), 'html-comment', 'Non-rendered HTML comment; brand checks still apply'); i = end + 3; continue; }
      if (/^<!doctype\b/i.test(source.slice(i, i + 12))) { const end = source.indexOf('>', i); if (end < 0) throw Error('Unclosed doctype'); i = end + 1; continue; }
      if (source[i] !== '<') {
        const next = source.indexOf('<', i), end = next < 0 ? source.length : next;
        const ui = stack.some(t => t.ui);
        const region = stack.findLast(t => t.tag === 'main' || t.tag === 'article');
        const paragraph = stack.findLast(t => proseTags.has(t.tag));
        const prose = region && paragraph && paragraph.start > region.start && stack.every(t => t.native && proseContainers.has(t.tag))
          && stack.filter(t => proseTags.has(t.tag)).length === 1 && stack.slice(stack.indexOf(paragraph) + 1).every(t => phrasingTags.has(t.tag));
        const context = ui ? 'html-ui' : prose ? 'html-document' : 'unknown';
        const sinks = prose && !ui ? [region, paragraph].map(t => ({...position(t.start), end: t.end, expression: source.slice(t.start, t.end)})) : null;
        add(i, end, source.slice(i, end), context, ui ? 'Text within an explicit option/HUD/control element' : prose ? 'Text in a native paragraph/heading within a main/article document region' : 'Unclassified HTML text', false, sinks); i = end; continue;
      }
      const tagStart = i;
      const name = /^<\/?([a-z][\w:-]*)/i.exec(source.slice(i));
      if (!name) throw Error('Unsupported or malformed HTML tag');
      const closing = source[i + 1] === '/', tag = name[1].toLowerCase(); i += name[0].length;
      const attrs = []; let selfClosing = false;
      while (i < source.length && source[i] !== '>') {
        if (/\s/.test(source[i])) { i++; continue; }
        if (source[i] === '/' && source[i + 1] === '>') { selfClosing = true; i++; break; }
        if (closing) throw Error('Attributes on closing tag');
        const match = /^[^\s=<>/'"]+/.exec(source.slice(i)); if (!match) throw Error('Malformed HTML attribute');
        const key = match[0].toLowerCase(); i += match[0].length;
        while (/\s/.test(source[i] || '') && i < source.length) i++;
        let text = '', start = i, end = i;
        if (source[i] === '=') {
          i++; while (/\s/.test(source[i] || '') && i < source.length) i++;
          const quote = source[i];
          if (quote === '"' || quote === "'") { start = ++i; end = source.indexOf(quote, i); if (end < 0) throw Error('Unclosed HTML attribute'); text = source.slice(start, end); i = end + 1; }
          else { const m = /^[^\s<>`"'=]+/.exec(source.slice(i)); if (!m) throw Error('Malformed unquoted attribute'); start = i; text = m[0]; i += text.length; end = i; }
        }
        if (attrs.some(a => a.key === key)) throw Error('Duplicate HTML attribute');
        attrs.push({key, text, start, end});
      }
      if (source[i] !== '>') throw Error('Unclosed HTML tag'); i++;
      if (closing) { if (stack.pop()?.tag !== tag) throw Error('Mismatched HTML closing tag'); continue; }
      const id = attrs.find(a => a.key === 'id')?.text;
      const ui = tag === 'option' || tag === 'kbd' || uiIds.has(id);
      for (const a of attrs) {
        if (a.key.startsWith('on')) {
          // Entities in inline code change offsets: keep them unclassified.
          if (decode(a.text) !== a.text) throw Error('Entity-encoded inline JavaScript requires review');
          scripts.push({start:a.start, end:a.end, text:a.text});
        } else if (tag === 'path' && a.key === 'd' && stack.some(t => t.tag === 'svg') && validSvgPath(decode(a.text))) add(a.start, a.end, a.text, 'svg-path', 'Validated inline SVG path geometry', true);
        else add(a.start, a.end, a.text, ui && ['label','title','aria-label'].includes(a.key) ? 'html-ui' : 'unknown', 'HTML attribute ' + a.key);
      }
      if (tag === 'script' || tag === 'style') {
        const close = new RegExp('</' + tag + '\\s*>', 'ig'); close.lastIndex = i; const m = close.exec(source); if (!m) throw Error('Unclosed inline ' + tag);
        const text = source.slice(i, m.index), type = attrs.find(a => a.key === 'type')?.text || '';
        if (tag === 'script' && (!type || /^(?:module|text\/javascript|application\/javascript)$/.test(type))) scripts.push({start:i,end:m.index,text});
        else if (tag === 'script' && /^(?:importmap|application\/(?:ld\+)?json)$/.test(type)) JSON.parse(text);
        else if (tag === 'script') throw Error('Unsupported inline script type');
        i = m.index + m[0].length; continue;
      }
      if (!voids.has(tag) && !selfClosing) stack.push({tag, ui, native: !attrs.some(a => a.key === 'is'), start: tagStart, end: i});
    }
    if (stack.length) throw Error('Unclosed HTML element ' + stack.at(-1).tag);
  } catch (error) { errors.push({...position(i), end: i, reason: 'HTML parse error: ' + error.message}); }
  if (scriptsOnly) return {scripts, errors};
  if (scripts.length) {
    // Preserve original offsets while sharing bindings across inline chunks.
    // Separate script/module scopes which cannot share this proof fail closed
    // on duplicate declarations; no chunk may assume an intrinsic which an
    // earlier chunk has shadowed or replaced.
    let code = '', end = 0;
    for (const script of scripts) { code += source.slice(end, script.start).replace(/[^\n\r]/g, ' ') + script.text; end = script.end; }
    const scriptModules = modules && {resolve: request => modules.resolve({...request, path, source})};
    const result = classifySourceText({path: path + '.js', source: code, publicPlaces: places, calibrationDevices, modules: scriptModules});
    records.push(...result.records); signs.push(...result.signs); errors.push(...result.errors);
    for (const key of Object.keys(uiText)) uiText[key].push(...result.uiText[key]);
  }
  // Partial HTML parsing must never retain exemptions established before failure.
  if (errors.length) for (const r of records) { r.nonSign = false; r.nonCommercial = false; r.context = 'unknown'; }
  return {records, signs, errors, scripts, uiText, state: errors.length ? 'error' : 'html'};
}
