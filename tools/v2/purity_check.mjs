import { posix as path } from 'node:path';
import { parse, walk } from '../gfx/patch_audit.mjs';

// This is a conservative source gate, not an evaluator. Source access belongs
// to the caller; checked code is never imported or executed.
const SAFE_GLOBALS = new Set([
  'undefined', 'NaN', 'Infinity', 'Object', 'Array', 'Number', 'String', 'Boolean',
  'BigInt', 'Symbol', 'RegExp', 'JSON', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'ArrayBuffer', 'DataView', 'Int8Array', 'Uint8Array', 'Uint8ClampedArray',
  'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array',
  'Float64Array', 'BigInt64Array', 'BigUint64Array', 'Error', 'TypeError',
  'RangeError', 'SyntaxError', 'ReferenceError', 'URIError', 'EvalError',
  'AggregateError', 'Promise', 'Reflect', 'parseInt', 'parseFloat', 'isNaN',
  'isFinite', 'encodeURI', 'encodeURIComponent', 'decodeURI', 'decodeURIComponent',
  'structuredClone', 'atob', 'btoa', 'TextEncoder', 'TextDecoder',
]);
const MATH_KEYS = new Set([
  'E', 'LN10', 'LN2', 'LOG10E', 'LOG2E', 'PI', 'SQRT1_2', 'SQRT2',
  'abs', 'acos', 'acosh', 'asin', 'asinh', 'atan', 'atanh', 'atan2', 'cbrt',
  'ceil', 'clz32', 'cos', 'cosh', 'exp', 'expm1', 'floor', 'fround', 'hypot',
  'imul', 'log', 'log1p', 'log2', 'log10', 'max', 'min', 'pow', 'round',
  'sign', 'sin', 'sinh', 'sqrt', 'tan', 'tanh', 'trunc', 'f16round',
]);
// Export names may themselves be "*". Keep namespace expansion distinct.
const ALL_EXPORTS = Symbol('all exports');
const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear']);
const INERT_WRAPPERS = new Set(['freeze', 'seal', 'preventExtensions']);
const nodeName = n => n?.name ?? n?.value;
const children = n => Object.entries(n).flatMap(([key, value]) => key === 'loc' ? []
  : Array.isArray(value) ? value.filter(v => v?.type) : value?.type ? [value] : []);
const insideJS = p => typeof p === 'string' && p.startsWith('js/') && !p.includes('\\') &&
  !p.includes('\0') && !/[%?#]/.test(p) && /\.(?:js|mjs)$/.test(p);

function model(file, source, ast) {
  const mod = { file, source, ast, scopes: new WeakMap(), parents: new WeakMap(), bindings: [], imports: [], exports: new Map(), stars: [], deps: [] };
  walk(ast, (n, parent) => mod.parents.set(n, parent));
  const scope = (parent, kind) => ({ parent, kind, bindings: new Map() });
  const root = scope(null, 'module');
  mod.root = root;
  function bind(s, name, kind, node, def) {
    let b = s.bindings.get(name);
    if (!b) {
      b = { mod, name, kind, node, defs: [], writes: new Set(), effects: new Set(), foreignEffects: [], aliases: new Set() };
      s.bindings.set(name, b); mod.bindings.push(b);
    }
    if (def?.expr) b.defs.push(def);
    return b;
  }
  function pattern(n, s, kind, def, steps = []) {
    if (!n) return;
    if (n.type === 'Identifier') bind(s, n.name, kind, n, def && { ...def, steps });
    else if (n.type === 'AssignmentPattern') {
      pattern(n.left, s, kind, def, steps);
      pattern(n.left, s, kind, { expr: n.right }, []);
    } else if (n.type === 'RestElement') pattern(n.argument, s, kind, def, [...steps, { rest: true }]);
    else if (n.type === 'ArrayPattern') n.elements.forEach((e, i) => pattern(e, s, kind, def, [...steps, { key: String(i) }]));
    else if (n.type === 'ObjectPattern') for (const p of n.properties) {
      if (p.type === 'RestElement') pattern(p, s, kind, def, steps);
      else pattern(p.value, s, kind, def, [...steps, p.computed ? { computed: p.key } : { key: String(nodeName(p.key)) }]);
    }
  }
  function build(n, s) {
    if (!n) return;
    mod.scopes.set(n, s);
    if (n.type === 'Program') { n.body.forEach(c => build(c, s)); return; }
    if (FUNCTION_TYPES.has(n.type)) {
      if (n.type === 'FunctionDeclaration' && n.id) bind(s, n.id.name, 'function', n.id, { expr: n, steps: [] });
      const names = scope(s, 'function-name');
      if (n.type === 'FunctionExpression' && n.id) bind(names, n.id.name, 'function', n.id, { expr: n, steps: [] });
      const params = scope(names, 'parameters');
      if (n.type !== 'ArrowFunctionExpression') bind(params, 'arguments', 'parameter', n);
      n.params.forEach(p => pattern(p, params, 'parameter'));
      if (n.id) mod.scopes.set(n.id, names);
      n.params.forEach(p => build(p, params));
      const body = scope(params, 'function');
      if (n.body.type === 'BlockStatement') {
        mod.scopes.set(n.body, body); n.body.body.forEach(c => build(c, body));
      } else build(n.body, body);
      return;
    }
    if (n.type === 'BlockStatement' || n.type === 'StaticBlock') {
      const inner = scope(s, n.type === 'StaticBlock' ? 'static' : 'block');
      mod.scopes.set(n, inner); n.body.forEach(c => build(c, inner)); return;
    }
    if (['ForStatement', 'ForInStatement', 'ForOfStatement', 'SwitchStatement', 'CatchClause'].includes(n.type)) {
      // Switch discriminants are outside the switch's lexical case scope.
      if (n.type === 'SwitchStatement') build(n.discriminant, s);
      const inner = scope(s, 'block'); mod.scopes.set(n, inner);
      if (n.type === 'CatchClause') pattern(n.param, inner, 'catch');
      children(n).filter(c => c !== n.discriminant).forEach(c => build(c, inner)); return;
    }
    if (n.type === 'ClassDeclaration' || n.type === 'ClassExpression') {
      const outer = n.type === 'ClassDeclaration' && n.id ? bind(s, n.id.name, 'class', n.id, { expr: n, steps: [] }) : null;
      const inner = scope(s, 'class');
      if (n.id) {
        if (outer) inner.bindings.set(n.id.name, outer);
        else bind(inner, n.id.name, 'class', n.id, { expr: n, steps: [] });
        mod.scopes.set(n.id, inner);
      }
      build(n.superClass, inner); build(n.body, inner); return;
    }
    if (n.type === 'VariableDeclaration') {
      let target = s;
      if (n.kind === 'var') while (!['function', 'module', 'static'].includes(target.kind)) target = target.parent;
      for (const d of n.declarations) {
        pattern(d.id, target, n.kind, { expr: d.init });
        mod.scopes.set(d, s); build(d.id, s); build(d.init, s);
      }
      return;
    }
    if (n.type === 'ImportDeclaration') {
      const dep = { node: n, spec: n.source.value, target: null }; mod.deps.push(dep);
      for (const p of n.specifiers) {
        const b = bind(s, p.local.name, 'import', p.local);
        b.import = { dep, name: p.type === 'ImportNamespaceSpecifier' ? ALL_EXPORTS : p.type === 'ImportDefaultSpecifier' ? 'default' : nodeName(p.imported) };
        mod.imports.push(b);
      }
    }
    if (n.type === 'ExportNamedDeclaration') {
      const dep = n.source ? { node: n, spec: n.source.value, target: null } : null;
      if (dep) mod.deps.push(dep);
      for (const p of n.specifiers) mod.exports.set(nodeName(p.exported), dep
        ? { kind: 'reexport', dep, name: nodeName(p.local), node: p }
        : { kind: 'local', name: p.local.name, node: p });
    }
    if (n.type === 'ExportAllDeclaration') {
      const dep = { node: n, spec: n.source.value, target: null }; mod.deps.push(dep);
      if (n.exported) mod.exports.set(nodeName(n.exported), { kind: 'namespace', dep, node: n });
      else mod.stars.push(dep);
    }
    if (n.type === 'ExportDefaultDeclaration') {
      mod.exports.set('default', n.declaration.id
        ? { kind: 'local', name: n.declaration.id.name, node: n }
        : { kind: 'expr', expr: n.declaration, node: n });
    }
    children(n).forEach(c => build(c, s));
    if (n.type === 'ExportNamedDeclaration' && n.declaration) {
      // Declaration bindings now exist, including names inside patterns.
      for (const [name, b] of s.bindings) {
        if (b.node.start >= n.declaration.start && b.node.end <= n.declaration.end) mod.exports.set(name, { kind: 'local', name, node: n });
      }
    }
  }
  build(ast, root);
  mod.lookup = n => {
    for (let s = mod.scopes.get(n); s; s = s.parent) if (s.bindings.has(n.name)) return s.bindings.get(n.name);
    return null;
  };
  const rootBinding = n => {
    while (n?.type === 'MemberExpression' || n?.type === 'ChainExpression') n = n.object ?? n.expression;
    return n?.type === 'Identifier' ? mod.lookup(n) : null;
  };
  function assigned(n, use) {
    if (!n) return;
    if (n.type === 'Identifier' || n.type === 'MemberExpression') { const b = rootBinding(n); if (b) use(b); return; }
    if (n.type === 'Property') assigned(n.value, use);
    else if (n.type === 'AssignmentPattern') assigned(n.left, use);
    else for (const c of children(n)) assigned(c, use);
  }
  walk(ast, n => {
    if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression' || n.type === 'UnaryExpression' && n.operator === 'delete' ||
        ['ForInStatement', 'ForOfStatement'].includes(n.type) && n.left.type !== 'VariableDeclaration') {
      const left = n.left ?? n.argument;
      assigned(left, b => { b.writes.add(n); b.effects.add(n); });
      if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') {
        const b = mod.lookup(n.left); if (b) b.defs.push({ expr: n.right, steps: [] });
      }
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') {
      const key = n.callee.computed ? n.callee.property.value : n.callee.property.name;
      const receiver = rootBinding(n.callee.object);
      if (receiver) receiver.effects.add(n);
      if (MUTATORS.has(key)) { const b = rootBinding(n.callee.object); if (b) { b.writes.add(n); b.effects.add(n); } }
      if (n.callee.object.type === 'Identifier' && !mod.lookup(n.callee.object) &&
          ['Object', 'Reflect'].includes(n.callee.object.name) && ['assign', 'defineProperty', 'defineProperties', 'set', 'deleteProperty'].includes(key)) {
        const b = rootBinding(n.arguments[0]); if (b) { b.writes.add(n); b.effects.add(n); }
      }
    }
    // A value passed to an unknown callee may be mutated there, even when the
    // enclosing legacy helper is otherwise unused. Retain that escape as a
    // dependency of a consumed binding; never infer purity from call spelling.
    if (n.type === 'CallExpression' || n.type === 'NewExpression') for (const argument of n.arguments) {
      walk(argument, (x, parent) => {
        if (x.type !== 'Identifier' || parent?.type === 'MemberExpression' && parent.property === x && !parent.computed ||
            parent?.type === 'Property' && parent.key === x && !parent.computed) return;
        const b = mod.lookup(x); if (b) b.effects.add(n);
      });
    }
  });
  function aliasInputs(n, visit) {
    if (!n || FUNCTION_TYPES.has(n.type) || ['ClassDeclaration', 'ClassExpression'].includes(n.type)) return;
    if (n.type === 'Identifier') { visit(n); return; }
    if (n.type === 'MemberExpression') { aliasInputs(n.object, visit); return; }
    if (n.type === 'Property') { aliasInputs(n.value, visit); return; }
    children(n).forEach(c => aliasInputs(c, visit));
  }
  for (const b of mod.bindings) for (const d of b.defs) aliasInputs(d.expr, n => {
    const other = mod.lookup(n);
    if (other && other !== b) { b.aliases.add(other); other.aliases.add(b); }
  });
  return mod;
}

/** Check repository-relative JS entry modules and their static dependency graph.
 * Diagnostics use one-based line/column and an entry/module/binding chain.
 * Every entry body is a root; other modules contribute eager effects and the
 * conservative dependency closure of consumed exports, including mutations.
 */
export function checkPurity({ entries, readSource } = {}) {
  const violations = [], emitted = new Set(), sources = new Map(), modules = new Map();
  const bindingSeen = new Map(), functionSeen = new Set(), eagerSeen = new Set(), consumedExports = new Map();
  function issue(mod, n, rule, message, chain) {
    const file = typeof mod === 'string' ? mod : mod.file;
    const line = n?.loc?.start?.line ?? 1, column = (n?.loc?.start?.column ?? 0) + 1;
    const key = `${file}:${line}:${column}:${rule}:${message}`;
    if (!emitted.has(key)) { emitted.add(key); violations.push({ file, line, column, rule, message, chain: [...chain] }); }
  }
  function read(file) {
    if (sources.has(file)) return sources.get(file);
    let value;
    try {
      const source = readSource(file);
      value = typeof source === 'string' ? { source } : { error: 'readSource must return a string', missing: source == null };
    } catch (e) { value = { error: String(e?.message ?? e), missing: ['ENOENT', 'ENOTDIR'].includes(e?.code) }; }
    sources.set(file, value); return value;
  }
  function load(file, chain) {
    if (modules.has(file)) return modules.get(file);
    const r = read(file);
    if (r.error) { issue(file, null, 'read', r.error, chain); modules.set(file, null); return null; }
    let ast;
    try { ast = parse(r.source); }
    catch (e) {
      issue(file, { loc: { start: e.loc } }, 'parse', String(e.message), chain); modules.set(file, null); return null;
    }
    const mod = model(file, r.source, ast); modules.set(file, mod); mod.chain = chain;
    for (const dep of mod.deps) {
      const spec = dep.spec;
      if (typeof spec !== 'string' || !/^\.{1,2}\//.test(spec) || /[\\%?#\0]/.test(spec)) {
        issue(mod, dep.node, 'unsupported-dependency', `Only static relative JS imports are supported: ${spec}`, chain); continue;
      }
      const target = path.normalize(path.join(path.dirname(file), spec));
      if (!target.startsWith('js/')) { issue(mod, dep.node, 'dependency-boundary', `Dependency leaves repository js/: ${spec}`, chain); continue; }
      const candidates = /\.[^/]+$/.test(target) ? [target] : [target + '.js', target + '.mjs', target + '/index.js', target + '/index.mjs'];
      if (candidates.some(c => !insideJS(c))) { issue(mod, dep.node, 'unsupported-dependency', `Not a JS dependency: ${spec}`, chain); continue; }
      const found = [];
      for (const c of candidates) {
        const value = read(c);
        if (!value.error) found.push(c);
        else if (!value.missing) issue(c, null, 'read', value.error, [...chain, c]);
      }
      if (found.length !== 1) {
        issue(mod, dep.node, found.length ? 'ambiguous-dependency' : 'missing-dependency', `${spec}: ${found.length ? found.join(', ') : 'no target'}`, chain); continue;
      }
      dep.target = load(found[0], [...chain, found[0]]);
    }
    return mod;
  }
  function exportNames(mod, seen = new Set()) {
    if (!mod || seen.has(mod)) return new Set();
    seen.add(mod); const out = new Set(mod.exports.keys());
    for (const dep of mod.stars) for (const name of exportNames(dep.target, seen)) if (name !== 'default') out.add(name);
    return out;
  }
  function exported(mod, name, chain, seen = new Set()) {
    if (!mod) return [];
    const key = mod.file + ':' + name;
    if (seen.has(key)) return [];
    seen = new Set(seen).add(key);
    const next = [...chain, `${mod.file}::export ${name}`], desc = mod.exports.get(name);
    if (desc?.kind === 'local') {
      const b = mod.root.bindings.get(desc.name);
      if (!b) { issue(mod, desc.node, 'missing-export', `Missing local export ${desc.name}`, next); return []; }
      if (b.import?.name !== ALL_EXPORTS && b.import) return exported(b.import.dep.target, b.import.name, next, seen);
      return [{ mod, b, node: desc.node, chain: next }];
    }
    if (desc?.kind === 'expr') return [{ mod, expr: desc.expr, node: desc.node, chain: next }];
    if (desc?.kind === 'namespace') return [{ mod, namespace: desc.dep.target, node: desc.node, chain: next }];
    if (desc?.kind === 'reexport') return exported(desc.dep.target, desc.name, next, seen);
    const all = [];
    if (name !== 'default') for (const dep of mod.stars) all.push(...exported(dep.target, name, next, seen));
    return [...new Map(all.map(x => [x.b ?? x.expr ?? x.namespace, x])).values()];
  }
  function consume(mod, name, node, chain) {
    if (!mod) return;
    let names = consumedExports.get(mod);
    if (!names) consumedExports.set(mod, names = new Set());
    if (names.has(name)) return;
    names.add(name);
    if (name === ALL_EXPORTS) { for (const key of exportNames(mod)) consume(mod, key, node, chain); return; }
    const targets = exported(mod, name, chain);
    if (targets.length !== 1) {
      issue(mod, mod.scopes.has(node) ? node : mod.ast, targets.length ? 'ambiguous-export' : 'missing-export', `Cannot resolve export ${name}`, [...chain, `${mod.file}::export ${name}`]); return;
    }
    const t = targets[0];
    if (t.b) {
      touch(t.b, 'deep', t.chain);
      enforce(originsBinding(t.b), t.mod, t.b.node, 'escape', t.chain);
    } else if (t.expr) expr(t.mod, t.expr, 'deep', 'escape', t.chain);
    else consume(t.namespace, ALL_EXPORTS, t.node, t.chain);
  }
  // Constant property keys are folded without eval, including const aliases.
  function constant(mod, n, seen = new Set()) {
    if (!n) return undefined;
    if (n.type === 'Literal' && ['string', 'number', 'boolean'].includes(typeof n.value)) return n.value;
    if (n.type === 'Identifier') {
      const b = mod.lookup(n);
      if (!b || seen.has(b) || b.writes.size) return undefined;
      seen = new Set(seen).add(b);
      if (b.import && b.import.name !== ALL_EXPORTS) {
        const ts = exported(b.import.dep.target, b.import.name, []);
        if (ts.length === 1 && ts[0].b) return constantDef(ts[0].b, seen);
      }
      return constantDef(b, seen);
    }
    if (n.type === 'TemplateLiteral') {
      let out = n.quasis[0].value.cooked;
      for (let i = 0; i < n.expressions.length; i++) {
        const v = constant(mod, n.expressions[i], seen); if (v === undefined) return undefined;
        out += String(v) + n.quasis[i + 1].value.cooked;
      }
      return out;
    }
    if (n.type === 'BinaryExpression' && n.operator === '+') {
      const a = constant(mod, n.left, seen), b = constant(mod, n.right, seen);
      if (a !== undefined && b !== undefined) return a + b;
    }
    if (n.type === 'UnaryExpression') {
      const v = constant(mod, n.argument, seen); if (v === undefined) return undefined;
      if (n.operator === '-') return -v;
      if (n.operator === '+') return +v;
      if (n.operator === '!') return !v;
      if (n.operator === '~') return ~v;
    }
    return undefined;
  }
  function constantDef(b, seen) {
    if (b.kind !== 'const' || b.defs.length !== 1 || b.defs[0].steps.length) return undefined;
    return constant(b.mod, b.defs[0].expr, seen);
  }
  const property = (mod, n) => n.computed ? constant(mod, n.property) : n.property.name;
  function select(values, key, seen = new Set()) {
    return values.flatMap(v => v.ambient ? [{ ambient: v.ambient + '.' + (key === undefined ? '?' : String(key)) }]
      : v.namespace ? key === undefined ? [{ namespace: v.namespace }] : exported(v.namespace, String(key), []).flatMap(t =>
        t.b ? originsBinding(t.b, seen) : t.expr ? origins(t.mod, t.expr, seen) : [{ namespace: t.namespace }]) : []);
  }
  function projection(b, d, chain) {
    let values = origins(b.mod, d.expr);
    for (const step of d.steps) {
      const key = step.rest ? undefined : step.computed ? constant(b.mod, step.computed) : step.key;
      for (const v of values) if (v.namespace) consume(v.namespace, key === undefined ? ALL_EXPORTS : String(key), b.node, chain);
      values = select(values, key);
    }
    return values;
  }
  function originsBinding(b, seen = new Set()) {
    if (seen.has(b)) return [];
    seen = new Set(seen).add(b);
    if (b.import) {
      if (b.import.name === ALL_EXPORTS) return b.import.dep.target ? [{ namespace: b.import.dep.target }] : [];
      return exported(b.import.dep.target, b.import.name, []).flatMap(t => t.b ? originsBinding(t.b, seen)
        : t.expr ? origins(t.mod, t.expr, seen) : [{ namespace: t.namespace }]);
    }
    return b.defs.flatMap(d => {
      let out = origins(b.mod, d.expr, seen);
      for (const step of d.steps) out = select(out, step.rest ? undefined : step.computed ? constant(b.mod, step.computed) : step.key, seen);
      return out;
    });
  }
  function inert(mod, n) {
    return n?.type === 'CallExpression' && n.callee.type === 'MemberExpression' &&
      n.callee.object.type === 'Identifier' && n.callee.object.name === 'Object' && !mod.lookup(n.callee.object) && INERT_WRAPPERS.has(property(mod, n.callee));
  }
  function origins(mod, n, seen = new Set()) {
    if (!n || seen.has(n)) return [];
    seen = new Set(seen).add(n);
    if (n.type === 'Identifier') {
      const b = mod.lookup(n); return b ? originsBinding(b, seen) : SAFE_GLOBALS.has(n.name) ? [] : [{ ambient: n.name }];
    }
    if (n.type === 'ChainExpression') return origins(mod, n.expression, seen);
    if (n.type === 'MemberExpression') return select(origins(mod, n.object, seen), property(mod, n), seen);
    if (n.type === 'ConditionalExpression') return [...origins(mod, n.consequent, seen), ...origins(mod, n.alternate, seen)];
    if (n.type === 'LogicalExpression') return [...origins(mod, n.left, seen), ...origins(mod, n.right, seen)];
    if (n.type === 'SequenceExpression') return origins(mod, n.expressions.at(-1), seen);
    if (n.type === 'AssignmentExpression') return origins(mod, n.right, seen);
    if (inert(mod, n)) return origins(mod, n.arguments[0], seen);
    return [];
  }
  function enforce(values, mod, n, use, chain, args = []) {
    for (const value of values) {
      if (value.namespace) { if (!['receiver', 'alias'].includes(use)) consume(value.namespace, ALL_EXPORTS, n, chain); continue; }
      if (use === 'write') issue(mod, n, 'ambient-mutation', `Write to ambient ${value.ambient}`, chain);
      const [root, key, ...tail] = value.ambient.split('.');
      if (value.ambient.includes('.?')) { issue(mod, n, 'ambient-computed', `Unknown computed ambient access: ${value.ambient}`, chain); continue; }
      if (root === 'Date' && key === 'now' || root === 'performance' && key === 'now') {
        issue(mod, n, 'ambient-clock', value.ambient, chain); continue;
      }
      if (root === 'Math' && key === 'random') { issue(mod, n, 'ambient-random', value.ambient, chain); continue; }
      if (root === 'Date' && !key) {
        if (use === 'call') issue(mod, n, 'ambient-date-call', 'Date(...) samples the clock even with arguments', chain);
        else if (use === 'construct' && (!args.length || args[0].type === 'SpreadElement')) issue(mod, n, 'ambient-clock', 'new Date() needs an explicit value', chain);
        else if (!['receiver', 'alias', 'construct'].includes(use)) issue(mod, n, 'ambient-alias-escape', 'Date alias escapes static checking', chain);
        continue;
      }
      if (root === 'Math' && !key) {
        if (!['receiver', 'alias'].includes(use)) issue(mod, n, 'ambient-alias-escape', 'Math alias escapes static checking', chain);
        continue;
      }
      if ((root === 'Math' && MATH_KEYS.has(key) || root === 'Date' && ['UTC', 'parse'].includes(key)) &&
          (!tail.length || tail.every(k => ['call', 'apply', 'bind', 'name', 'length'].includes(k)))) continue;
      issue(mod, n, root === 'Date' || root === 'Math' ? 'ambient-access' : 'ambient-reference', value.ambient, chain);
    }
  }
  function checkAlias(b, chain) {
    if (b.writes.size && originsBinding(b).some(v => v.ambient)) {
      issue(b.mod, [...b.writes][0], 'ambient-alias-reassigned', `Ambient alias ${b.name} is reassigned or mutated`, chain);
    }
  }
  function touch(b, mode, chain) {
    const key = b.mod.file + '::binding ' + b.name;
    const next = chain.at(-1) === key ? chain : [...chain, key];
    let seen = bindingSeen.get(b); if (!seen) bindingSeen.set(b, seen = new Set());
    if (seen.has(mode)) return; seen.add(mode);
    if (b.import) consume(b.import.dep.target, b.import.name, b.node, next);
    for (const d of b.defs) {
      expr(b.mod, d.expr, mode, 'alias', next);
      enforce(projection(b, d, next), b.mod, b.node, 'alias', next);
    }
    checkAlias(b, next);
    if (mode === 'deep') {
      for (const effect of [...b.effects].map(node => ({ mod: b.mod, node })).concat(b.foreignEffects)) {
        let owner = effect.mod.parents.get(effect.node);
        while (owner && !FUNCTION_TYPES.has(owner.type)) owner = effect.mod.parents.get(owner);
        if (owner) fn(effect.mod, owner, 'deep', next);
        else visit(effect.mod, effect.node, 'deep', next);
      }
      for (const alias of b.aliases) if (!originsBinding(alias).some(v => v.namespace)) touch(alias, 'deep', next);
    }
  }
  function patternExpressions(mod, n, mode, chain, write = false) {
    if (!n) return;
    if (n.type === 'Identifier') { if (write) expr(mod, n, mode, 'write', chain); return; }
    if (n.type === 'MemberExpression') { expr(mod, n, mode, write ? 'write' : 'escape', chain); return; }
    if (n.type === 'AssignmentPattern') { patternExpressions(mod, n.left, mode, chain, write); expr(mod, n.right, mode, 'escape', chain); return; }
    if (n.type === 'Property') {
      if (n.computed) expr(mod, n.key, mode, 'escape', chain);
      patternExpressions(mod, n.value, mode, chain, write); return;
    }
    for (const c of children(n)) patternExpressions(mod, c, mode, chain, write);
  }
  function fn(mod, n, mode, chain) {
    if (mode !== 'deep' || functionSeen.has(n)) return;
    functionSeen.add(n);
    let label = n.id?.name;
    for (let p = mod.parents.get(n); !label && p && !FUNCTION_TYPES.has(p.type); p = mod.parents.get(p)) {
      if (p.type === 'VariableDeclarator') label = p.id.name;
      else if (p.type === 'Property' || p.type === 'MethodDefinition') label = nodeName(p.key);
    }
    const frame = `${mod.file}::binding ${label ?? `<function@${n.loc.start.line}:${n.loc.start.column + 1}>`}`;
    const next = chain.at(-1) === frame ? chain : [...chain, frame];
    for (const p of n.params) patternExpressions(mod, p, 'deep', next);
    visit(mod, n.body, 'deep', next);
  }
  function expr(mod, n, mode, use, chain, args = []) {
    if (!n) return;
    if (FUNCTION_TYPES.has(n.type)) { fn(mod, n, mode === 'deep' || ['call', 'construct'].includes(use) ? 'deep' : 'eager', chain); return; }
    switch (n.type) {
      case 'Identifier': {
        const b = mod.lookup(n);
        if (b) {
          // A namespace receiver selects its exports below. All other imported
          // values are consumed on read, even when their use is not a call.
          if (b.import?.name !== ALL_EXPORTS || !['receiver', 'alias'].includes(use)) touch(b, ['call', 'construct', 'call-receiver'].includes(use) ? 'deep' : mode, chain);
          checkAlias(b, chain);
        }
        enforce(origins(mod, n), mod, n, use === 'call-receiver' ? 'receiver' : use, chain, args); return;
      }
      case 'Literal': case 'PrivateIdentifier': case 'ThisExpression': case 'Super': return;
      case 'ChainExpression': expr(mod, n.expression, mode, use, chain, args); return;
      case 'MemberExpression': {
        // Reading a property can run a getter. Deepen local receivers as well
        // as explicit calls; namespace receivers select exports separately.
        expr(mod, n.object, 'deep', ['call', 'construct'].includes(use) ? 'call-receiver' : 'receiver', chain);
        if (n.computed) expr(mod, n.property, mode, 'escape', chain);
        const key = property(mod, n);
        for (const value of origins(mod, n.object)) if (value.namespace) consume(value.namespace, key === undefined ? ALL_EXPORTS : String(key), n, chain);
        enforce(origins(mod, n), mod, n, use, chain, args); return;
      }
      case 'CallExpression': case 'NewExpression': {
        const construct = n.type === 'NewExpression';
        expr(mod, n.callee, mode, construct ? 'construct' : 'call', chain, n.arguments);
        const wrapper = !construct && inert(mod, n);
        for (const a of n.arguments) expr(mod, a, wrapper ? mode : 'deep', 'escape', chain);
        enforce(origins(mod, n), mod, n, use, chain); return;
      }
      case 'ImportExpression': issue(mod, n, 'dynamic-import', 'Dynamic import is not a static purity dependency', chain); expr(mod, n.source, mode, 'escape', chain); return;
      case 'MetaProperty': issue(mod, n, 'ambient-reference', `${n.meta.name}.${n.property.name}`, chain); return;
      case 'AssignmentExpression':
        patternExpressions(mod, n.left, mode, chain, true);
        expr(mod, n.right, mode, n.left.type === 'Identifier' ? 'alias' : 'escape', chain); return;
      case 'UpdateExpression': patternExpressions(mod, n.argument, mode, chain, true); return;
      case 'ObjectExpression':
        for (const p of n.properties) {
          if (p.type === 'SpreadElement') expr(mod, p.argument, 'deep', 'escape', chain);
          else { if (p.computed) expr(mod, p.key, mode, 'escape', chain); expr(mod, p.value, mode, 'escape', chain); }
        }
        return;
      case 'ClassExpression': case 'ClassDeclaration':
        expr(mod, n.superClass, 'deep', 'escape', chain);
        for (const p of n.body.body) {
          if (p.computed) expr(mod, p.key, mode, 'escape', chain);
          if (p.type === 'StaticBlock') visit(mod, p, mode, chain);
          else if (mode === 'deep' || use === 'construct' || p.static) expr(mod, p.value, use === 'construct' ? 'deep' : mode, 'escape', chain);
        }
        return;
      case 'TemplateLiteral': for (const e of n.expressions) expr(mod, e, mode, 'escape', chain); return;
      case 'TaggedTemplateExpression': expr(mod, n.tag, mode, 'call', chain); expr(mod, n.quasi, 'deep', 'escape', chain); return;
      case 'SequenceExpression':
        n.expressions.forEach((e, i) => expr(mod, e, mode, i === n.expressions.length - 1 ? use : 'escape', chain, args)); return;
      case 'ConditionalExpression':
        expr(mod, n.test, mode, 'escape', chain); expr(mod, n.consequent, mode, use, chain, args); expr(mod, n.alternate, mode, use, chain, args); return;
      case 'LogicalExpression': expr(mod, n.left, mode, use, chain, args); expr(mod, n.right, mode, use, chain, args); return;
      case 'SpreadElement': expr(mod, n.argument, 'deep', 'escape', chain); return;
      case 'UnaryExpression':
        if (n.operator === 'delete') patternExpressions(mod, n.argument, mode, chain, true);
        else expr(mod, n.argument, mode, 'escape', chain);
        return;
      case 'BinaryExpression': case 'ArrayExpression': case 'AwaitExpression': case 'YieldExpression':
        for (const c of children(n)) expr(mod, c, mode, 'escape', chain); return;
      default: issue(mod, n, 'unsupported-syntax', `Unsupported expression ${n.type}`, chain);
    }
  }
  function visit(mod, n, mode, chain) {
    if (!n) return;
    if (FUNCTION_TYPES.has(n.type)) { fn(mod, n, mode, chain); return; }
    switch (n.type) {
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'EmptyStatement': case 'DebuggerStatement': case 'BreakStatement': case 'ContinueStatement': return;
      case 'ExportNamedDeclaration': visit(mod, n.declaration, mode, chain); return;
      case 'ExportDefaultDeclaration': visit(mod, n.declaration, mode, chain); return;
      case 'VariableDeclaration':
        for (const d of n.declarations) {
          const next = d.id.type === 'Identifier' ? [...chain, `${mod.file}::binding ${d.id.name}`] : chain;
          patternExpressions(mod, d.id, mode, next);
          expr(mod, d.init, mode, d.id.type === 'Identifier' ? 'alias' : 'receiver', next);
          walk(d.id, x => { if (x.type === 'Identifier') { const b = mod.lookup(x); if (b && b.node === x) { for (const def of b.defs) enforce(projection(b, def, next), mod, x, 'alias', next); checkAlias(b, next); } } });
        }
        return;
      case 'ExpressionStatement': expr(mod, n.expression, mode, 'escape', chain); return;
      case 'ReturnStatement': case 'ThrowStatement': expr(mod, n.argument, mode, 'escape', chain); return;
      case 'LabeledStatement': visit(mod, n.body, mode, chain); return;
      case 'CatchClause': patternExpressions(mod, n.param, mode, chain); visit(mod, n.body, mode, chain); return;
      case 'ForInStatement': case 'ForOfStatement':
        if (n.left.type === 'VariableDeclaration') visit(mod, n.left, mode, chain);
        else patternExpressions(mod, n.left, mode, chain, true);
        expr(mod, n.right, mode, 'escape', chain); visit(mod, n.body, mode, chain); return;
      case 'Program': case 'BlockStatement': case 'StaticBlock': case 'IfStatement': case 'ForStatement':
      case 'WhileStatement': case 'DoWhileStatement': case 'SwitchStatement': case 'SwitchCase': case 'TryStatement':
        for (const c of children(n)) visit(mod, c, mode, chain); return;
      default: expr(mod, n, mode, 'escape', chain);
    }
  }
  function eager(mod) {
    if (!mod || eagerSeen.has(mod)) return;
    eagerSeen.add(mod); for (const dep of mod.deps) eager(dep.target);
    visit(mod, mod.ast, 'eager', mod.chain);
  }
  if (!Array.isArray(entries) || typeof readSource !== 'function') {
    issue('<entries>', null, 'input', 'entries must be an array and readSource a synchronous function', []);
    return { ok: false, violations };
  }
  const roots = [];
  for (const entry of entries) {
    const file = typeof entry === 'string' ? path.normalize(entry) : entry;
    if (!insideJS(file)) { issue(String(entry), null, 'dependency-boundary', 'Entry must be inside repository js/', [String(entry)]); continue; }
    const mod = load(file, [file]); if (mod && !roots.includes(mod)) roots.push(mod);
  }
  // ESM links named imports/re-exports even when their values are unused.
  // Connecting imported identities also retains writes through local aliases
  // and re-export bridges when an exported object is consumed elsewhere.
  for (const mod of modules.values()) if (mod) {
    for (const b of mod.imports) if (b.import.name !== ALL_EXPORTS && b.import.dep.target) {
      const targets = exported(b.import.dep.target, b.import.name, mod.chain);
      if (targets.length !== 1) issue(mod, b.node, targets.length ? 'ambiguous-export' : 'missing-export', `Cannot link import ${b.import.name}`, mod.chain);
      else if (targets[0].b) { b.aliases.add(targets[0].b); targets[0].b.aliases.add(b); }
    }
    for (const [name, desc] of mod.exports) if (desc.kind === 'reexport' && desc.dep.target) {
      const targets = exported(mod, name, mod.chain);
      if (targets.length !== 1) issue(mod, desc.node, targets.length ? 'ambiguous-export' : 'missing-export', `Cannot link re-export ${name}`, mod.chain);
    }
  }
  function namespaceTargets(mod, n, use, escapes = false, parent = null) {
    if (!n || FUNCTION_TYPES.has(n.type)) return;
    if (escapes && n.type === 'Identifier' && !(parent?.type === 'MemberExpression' && parent.object === n) &&
        !(parent?.type === 'Property' && parent.key === n && !parent.computed)) {
      for (const value of origins(mod, n)) if (value.namespace) for (const name of exportNames(value.namespace)) {
        for (const target of exported(value.namespace, name, mod.chain)) if (target.b) use(target.b);
      }
    }
    if (n.type === 'MemberExpression') for (const value of origins(mod, n.object)) if (value.namespace) {
      const key = property(mod, n);
      for (const name of key === undefined ? exportNames(value.namespace) : [String(key)]) {
        for (const target of exported(value.namespace, name, mod.chain)) if (target.b) use(target.b);
      }
    }
    for (const c of children(n)) namespaceTargets(mod, c, use, escapes, n);
  }
  for (const mod of modules.values()) if (mod) for (const b of mod.bindings) {
    for (const d of b.defs) {
      const connect = target => { if (target !== b) { b.aliases.add(target); target.aliases.add(b); } };
      namespaceTargets(mod, d.expr, connect);
      let values = origins(mod, d.expr);
      for (const step of d.steps) {
        const key = step.rest ? undefined : step.computed ? constant(mod, step.computed) : step.key;
        for (const value of values) if (value.namespace) for (const name of key === undefined ? exportNames(value.namespace) : [String(key)]) {
          for (const target of exported(value.namespace, name, mod.chain)) if (target.b) connect(target.b);
        }
        values = select(values, key);
      }
    }
    for (const effect of b.effects) namespaceTargets(mod, effect, target => {
      if (!target.foreignEffects.some(e => e.mod === mod && e.node === effect)) target.foreignEffects.push({ mod, node: effect });
    }, true);
  }
  for (const mod of roots) eager(mod);
  for (const mod of roots) {
    const chain = [mod.file];
    visit(mod, mod.ast, 'deep', chain);
    for (const b of mod.imports) if (b.import.name !== ALL_EXPORTS) consume(b.import.dep.target, b.import.name, b.node, chain);
    for (const name of exportNames(mod)) consume(mod, name, mod.ast, chain);
  }
  return { ok: violations.length === 0, violations };
}
