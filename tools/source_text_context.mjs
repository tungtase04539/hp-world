// Offline source evidence only. The parser is shared with the graphics audit;
// source modules are never imported or executed. Unknown flow cannot earn relief.
import {parse} from './gfx/patch_audit.mjs';

export const normalizePlace = value => String(value).normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleUpperCase('vi');
const keyOf = node => node?.computed ? (node.property?.type === 'Literal' ? String(node.property.value) : null) : node?.property?.name;
const propertyKey = node => !node?.computed && node?.key?.type === 'Identifier' ? node.key.name : node?.key?.type === 'Literal' ? String(node.key.value) : null;
const isFunction = node => /^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(node?.type);
const signName = name => /(?:Sign|Board|Band|Banner)$/.test(name || '') || /^(?:sign|board|band|banner|plate|plaque)$/.test(name || '');
const merged = values => new Set(values.flatMap(v => [...(v?.origins || [])]));
const value = (kind, fields = {}, origins = []) => ({kind, ...fields, origins: new Set(origins)});
const containsSink = v => !!v && (['sign-function', 'canvas-function'].includes(v.kind) || v.maybeSign || v.kind === 'array' && v.items.some(containsSink) || v.kind === 'object' && [...v.props.values()].some(containsSink));
const unknown = (reason, values = []) => value('unknown', {reason, maybeSign: values.some(containsSink)}, merged(values));
const uiIds = new Set(['hud', 'fps-hud', 'controls', 'control-hints']);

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

/** Offsets are UTF-16 offsets in the supplied source (including inline HTML).
 * nonSign and nonCommercial are separate: visible UI still undergoes branding.
 * signs includes unresolved sinks with their location/reason; errors never exempt.
 */
export function classifySourceText({path = '<source>.js', source, publicPlaces = new Set(), calibrationDevices = []} = {}) {
  if (typeof source !== 'string') throw TypeError('Source text must be a string');
  const places = new Set([...publicPlaces].map(normalizePlace));
  if (/\.html?$/i.test(path)) return classifyHtml(path, source, places, calibrationDevices);
  const records = [], signs = [], errors = [], starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  const location = start => {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= start) lo = mid; else hi = mid; }
    return {line: lo + 1, column: start - starts[lo] + 1};
  };
  const span = node => ({start: node.start, end: node.end, ...location(node.start)});
  let ast;
  try { ast = parse(source); } catch (error) {
    const start = error.pos || 0;
    return {records, signs, errors: [{start, end: start, ...location(start), reason: 'JavaScript parse error: ' + error.message}], state: 'error'};
  }
  const nodes = [], parents = new Map(), scopes = new Map(), bindings = [], literalRecords = new Map();
  const callsByFunction = new Map();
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
    } else if (node.type === 'BlockStatement' || node.type === 'CatchClause') {
      scope = {parent: scope, bindings: new Map(), function: false};
      if (node.type === 'CatchClause') bind(scope, node.param, null, 'parameter', node);
    }
    scopes.set(node, scope); nodes.push(node); parents.set(node, parent);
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
  }
  collect(ast, root);
  for (const n of nodes) if (n.type === 'CallExpression') {
    let fn = parents.get(n); while (fn && !isFunction(fn)) fn = parents.get(fn);
    if (fn) { if (!callsByFunction.has(fn)) callsByFunction.set(fn, []); callsByFunction.get(fn).push(n); }
  }
  const lookup = (name, node) => { for (let s = scopes.get(node); s; s = s.parent) if (s.bindings.has(name)) return s.bindings.get(name); return null; };
  const globalWrites = new Set(), globalAssignments = new Map(), methodWrites = new Set();
  const rootId = n => n?.type === 'MemberExpression' ? rootId(n.object) : n?.type === 'Identifier' ? n : null;
  for (const n of nodes) if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') {
    const lhs = n.left || n.argument, id = rootId(lhs), b = id && lookup(id.name, id);
    if (lhs?.type === 'Identifier') {
      if (b) { b.mutated = true; b.writes.push(n); }
      else { globalWrites.add(lhs.name); if (!globalAssignments.has(lhs.name)) globalAssignments.set(lhs.name, []); globalAssignments.get(lhs.name).push(n); }
    } else if (b) b.members.push(n);
  }
  const builtin = (name, n) => !lookup(name, n) && !globalWrites.has(name) && !methodWrites.has('globalThis:' + name) && !methodWrites.has('globalThis:*');
  const uncertainBuiltinRoots = () => new Set(['document', 'Math', 'Object', 'globalThis']);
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
      return new Set(['document', 'Math', 'Object', 'globalThis'].includes(n.name) ? [n.name] : []);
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
      if (n.name === 'globalThis') return new Set(['document', 'Math', 'Object', 'globalThis'].filter(name => key === null || key === name));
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
      for (const target of builtinRoots(lhs.object)) methodWrites.add(target + ':' + (keyOf(lhs) ?? '*'));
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
  const evaluated = new WeakMap(), evaluatedRoots = new WeakMap(), discoveryRoots = new WeakMap(); let flowSteps = 0, fileSteps = 0, limitNode = null;
  const resolved = v => v.kind !== 'unknown' && (v.kind !== 'array' || v.items.every(resolved)) && (v.kind !== 'object' || [...v.props.values()].every(resolved));
  function evalText(n, depth = 0, seen = new Set(), args = new Map()) {
    const rootEvaluation = depth === 0 && !args.size;
    const roots = discoveringWrites ? discoveryRoots : evaluatedRoots;
    if (depth === 0) flowSteps = 0;
    if (rootEvaluation) {
      if (n && roots.has(n)) return roots.get(n);
    }
    if (!discoveringWrites && !args.size && n && evaluated.has(n)) return evaluated.get(n);
    if (++fileSteps > 4000000) { limitNode ||= n; return unknown('Source constant-flow file limit'); }
    if (++flowSteps > 4096) return unknown('Source constant-flow operation limit');
    const result = evaluate(n, depth, seen, args);
    if (!discoveringWrites && !args.size && n && resolved(result)) evaluated.set(n, result);
    if (rootEvaluation && n) roots.set(n, result);
    return result;
  }
  function evaluate(n, depth, seen, args) {
    if (!n || depth > 14 || seen.has(n)) return unknown('Flow limit or cyclic binding');
    seen = new Set(seen).add(n);
    const ev = x => evalText(x, depth + 1, seen, args);
    if (n.type === 'Literal') {
      if (typeof n.value === 'string') return value('text', {text: n.value, escaped: /\\/.test(source.slice(n.start + 1, n.end - 1))}, [n]);
      return value('scalar', {text: n.value}, [n]);
    }
    if (n.type === 'TemplateLiteral') {
      const parts = n.quasis.map(q => value('text', {text: q.value.cooked ?? q.value.raw, escaped: /\\/.test(q.value.raw)}, [q]));
      const expressions = n.expressions.map(ev), all = [...parts, ...expressions];
      if (expressions.some(v => !['text', 'scalar'].includes(v.kind))) return unknown('Dynamic template in text flow', all);
      return value('text', {text: parts.map((p, i) => p.text + (i < expressions.length ? String(expressions[i].text) : '')).join(''), escaped: all.some(v => v.escaped)}, merged(all));
    }
    if (n.type === 'Identifier') {
      const b = lookup(n.name, n);
      if (args.has(b)) return args.get(b);
      if (b) {
        if (b.mutated) return unknown('Reassigned binding ' + b.name, [b.init ? ev(b.init) : null, ...b.writes.map(w => w.right ? ev(w.right) : null)]);
        if (!b.init) return unknown('Unresolved binding ' + b.name);
        if (b.id.start > n.start && b.kind !== 'function') return unknown('Binding read before initialization: ' + b.name);
        return ev(b.init);
      }
      if (globalAssignments.has(n.name)) {
        const writes = globalAssignments.get(n.name);
        if (writes.length === 1 && writes[0].operator === '=') return ev(writes[0].right);
        return unknown('Reassigned global binding ' + n.name, writes.map(w => w.right ? ev(w.right) : null));
      }
      if (builtin(n.name, n) && ['Error', 'TypeError', 'RangeError', 'document', 'globalThis', 'Object', 'console', 'Math'].includes(n.name)) return value('builtin', {name: n.name});
      if (signName(n.name)) return value('sign-function', {name: n.name});
      return unknown('Unbound identifier ' + n.name);
    }
    if (isFunction(n)) return value('function', {node: n});
    if (n.type === 'ArrayExpression') {
      const items = n.elements.map(ev);
      return value('array', {items}, [n, ...merged(items)]);
    }
    if (n.type === 'ObjectExpression') {
      const props = new Map(), all = [];
      for (const p of n.properties) {
        const v = p.type === 'Property' ? ev(p.value) : unknown('Object spread', [ev(p.argument)]); all.push(v);
        const key = propertyKey(p);
        if (key === null || p.kind !== 'init' || p.method) return unknown('Computed/spread/method object flow', all);
        props.set(key, v);
      }
      return value('object', {props}, [n, ...merged(all)]);
    }
    if (n.type === 'MemberExpression') {
      const obj = ev(n.object), key = keyOf(n);
      if (key === null || n.computed && n.property?.type !== 'Literal') return unknown('Computed member in text flow', [obj]);
      if (!discoveringWrites && obj.kind === 'dom') {
        const writes = writesToContainers.filter(w => intersects(w.container, obj) && (w.key === key || w.key === null));
        if (writes.length && !['textContent', 'innerText'].includes(key)) return unknown('Reassigned DOM member ' + key, [obj, ...writes.map(w => w.assigned)]);
      }
      // Member writes through aliases invalidate static containers, not just
      // the spelling used to declare them. DOM text writes are read separately.
      if (obj.kind === 'object' || obj.kind === 'array') {
        if (containerWritten(obj)) return unknown('Mutated array/object text flow', [obj, ...writesToContainers.filter(w => intersects(w.container, obj)).map(w => w.assigned)]);
        const item = obj.kind === 'object' ? obj.props.get(key) : obj.items[/^\d+$/.test(key) ? Number(key) : -1];
        return item || unknown('Unknown property ' + key, [obj]);
      }
      if (obj.kind === 'dom' && ['textContent', 'innerText'].includes(key)) {
        const writes = nodes.filter(x => x.type === 'AssignmentExpression' && keyOf(x.left) === key && x.start < n.start && x.operator === '=' && sameOrigins(ev(x.left.object), obj));
        if (writes.length === 1 && !conditionalWrite(writes[0])) return ev(writes[0].right);
        return unknown('Ambiguous DOM text value', [obj]);
      }
      if (obj.kind === 'builtin' && obj.name === 'globalThis' && key === 'document' && builtin('document', n)) return value('builtin', {name: 'document'});
      if (obj.kind === 'builtin' && obj.name === 'Math' && key === 'sign' && pristineMethod(key, 'Math')) return value('builtin', {name: 'Math.sign'});
      if (obj.kind === 'builtin' && obj.name === 'Object' && key === 'freeze' && pristineMethod(key, 'Object')) return value('builtin', {name: 'Object.freeze'});
      if (obj.kind === 'builtin' && obj.name === 'document' && ['createElement', 'createElementNS', 'getElementById', 'querySelector'].includes(key) && pristineMethod(key)) return value('builtin', {name: 'document.' + key});
      if (obj.kind === 'dom' && ['canvas', 'hud'].includes(obj.tag) && key === 'getContext') return value('canvas-factory', {canvas: obj});
      if (['fillText', 'strokeText'].includes(key)) return value('canvas-function', {receiver: n.object, method: key});
      if (signName(key) && !n.computed) return value('sign-function', {name: key});
      return unknown('Unresolved member ' + key, [obj]);
    }
    if (n.type === 'BinaryExpression' && n.operator === '+') {
      const left = ev(n.left), right = ev(n.right);
      if ([left, right].every(v => ['text', 'scalar'].includes(v.kind))) return value(typeof left.text === 'string' || typeof right.text === 'string' ? 'text' : 'scalar', {text: left.text + right.text, escaped: left.escaped || right.escaped}, merged([left, right]));
      return unknown('Dynamic concatenation in text flow', [left, right]);
    }
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression') return unknown('Branch-dependent sign text', [ev(n.consequent || n.left), ev(n.alternate || n.right)]);
    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const callee = ev(n.callee);
      if (callee.kind === 'canvas-factory' && n.type === 'CallExpression' && n.arguments.length === 1 && ev(n.arguments[0]).text === '2d') return value('canvas-context', {canvas: callee.canvas}, [n]);
      if (callee.kind === 'builtin') {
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
      if (n.type === 'CallExpression' && (keyOf(n.callee) === 'some' && prefixCallback(n.arguments[0]) || callee.kind === 'function' && purePrefixFunction(callee.node))) return unknown('Classification predicate result is not literal text');
      return unknown('Unsupported call in text flow', [callee, ...n.arguments.map(ev)]);
    }
    const children = ['argument', 'expression', 'left', 'right', 'quasi'].map(k => n[k]).filter(Boolean);
    if (n.expressions) children.push(...n.expressions);
    return unknown('Unsupported syntax ' + n.type, children.map(ev));
  }
  const conditionalWrite = node => {
    for (let p = parents.get(node); p && !isFunction(p); p = parents.get(p)) if (/^(?:IfStatement|ConditionalExpression|LogicalExpression|SwitchCase|ForStatement|ForOfStatement|ForInStatement|WhileStatement|DoWhileStatement|TryStatement)$/.test(p.type)) return true;
    return false;
  };
  const sameOrigins = (a, b) => a?.origins?.size && a.origins.size === b.origins.size && [...a.origins].every(x => b.origins.has(x));
  // Avoid recursive mutation discovery while evaluating a write receiver.
  let discoveringWrites = false;
  const writesToContainers = [];
  const intersects = (a, b) => [...(a?.origins || [])].some(x => b.origins.has(x));
  function containerWritten(v) { return !discoveringWrites && writesToContainers.some(w => intersects(w.container, v)); }
  discoveringWrites = true;
  for (const n of nodes) {
    if ((n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') && (n.left || n.argument)?.type === 'MemberExpression') writesToContainers.push({container: evalText((n.left || n.argument).object), key: keyOf(n.left || n.argument), assigned: n.right ? evalText(n.right) : null});
    if (n.type === 'CallExpression' && ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'copyWithin', 'fill'].includes(keyOf(n.callee))) writesToContainers.push({container: evalText(n.callee.object), assigned: unknown('Mutating array method', n.arguments.map(a => evalText(a)))});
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
  function sign(v, expression, at, reason) {
    for (const origin of v.origins) signOrigins.add(origin);
    const unknownInput = v.kind !== 'text' || v.escaped;
    const r = {...span(expression || at), text: v.kind === 'text' ? v.text : null, context: 'sign', unknown: unknownInput,
      reason: v.escaped ? 'Escaped sign input requires review' : unknownInput ? v.reason || 'Non-string sign input' : reason,
      sink: sink(at), origins: [...v.origins].map(span), publicPlace: v.kind === 'text' && places.has(normalizePlace(v.text))};
    if (v.kind === 'text' && !v.escaped && (/^#[\da-f]{3,8}$/i.test(v.text) || (v.text.match(/\p{L}/gu) || []).length < 2)) return;
    signs.push(r);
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
      if (receiver.kind === 'dom' && receiver.tag === 'select' && !writesToContainers.some(w => intersects(w.container, receiver) && (w.key === method || w.key === null))) continue;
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
  const directSign = (call, resolved) => resolved.name !== 'Math.sign' && (resolved.kind === 'sign-function' || resolved.maybeSign || call.callee.type === 'Identifier' && signName(call.callee.name) || call.callee.type === 'MemberExpression' && signName(keyOf(call.callee)));
  const functionCalls = [];
  for (const n of nodes) {
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') {
      const dom = evalText(n.left.object), prop = keyOf(n.left), context = isUi(dom, n);
      if (context && n.operator === '=' && ['textContent', 'innerText'].includes(prop)) mark(evalText(n.right), context, 'Text assigned to proven DOM ' + dom.tag + ' UI', n);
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
    if (directSign(n, callee)) {
      let argument = n.arguments[0];
      if (argument?.type === 'Identifier' && evalText(argument).kind === 'unknown' && n.arguments[1] && evalText(n.arguments[1]).kind === 'text' && !evalText(n.arguments[1]).text.startsWith('#')) {
        sign(evalText(argument), argument, n, 'Unresolved leading signage argument');
        argument = n.arguments[1];
      }
      const input = evalText(argument);
      sign(callee.maybeSign ? unknown('Unresolved signage callee binding', [input]) : input, argument, n, 'Text reaches a Sign/Board/Band/Banner or plate sink');
    } else if (['fillText', 'strokeText'].includes(method) || callee.kind === 'canvas-function') {
      const receiver = callee.receiver || n.callee.object;
      // Canvas text is signage unless its canvas is explicitly the HUD.
      const textReceiver = evalText(receiver);
      const pristineCanvas = textReceiver.kind === 'canvas-context' && !containerWritten(textReceiver)
        && ![...textReceiver.origins].some(origin => escapedDom.has(origin));
      if (pristineCanvas && isUi(textReceiver.canvas, n)) mark(evalText(n.arguments[0]), 'ui-hud', 'Canvas belongs to proven HUD element with unchanged text methods', n);
      else sign(evalText(n.arguments[0]), n.arguments[0], n, 'Canvas fillText/strokeText is an unproven signage sink');
    }
    if (callee.kind === 'function') functionCalls.push({call: n, fn: callee.node});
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
  // Local calls: a bounded parameter substitution, never interprocedural guessing.
  for (const {call, fn} of functionCalls) {
    const args = new Map();
    fn.params.forEach((p, i) => { if (p.type === 'Identifier') args.set(lookup(p.name, p), evalText(call.arguments[i])); });
    for (const n of callsByFunction.get(fn) || []) {
      const c = evalText(n.callee, 0, new Set(), args);
      if (directSign(n, c) || c.kind === 'canvas-function' || ['fillText', 'strokeText'].includes(keyOf(n.callee))) sign(evalText(n.arguments[0], 0, new Set(), args), call.arguments[0], call, 'Local callee forwards text to a signage sink');
      if (keyOf(n.callee) === 'some') classifyPrefixArray(evalText(n.callee.object, 0, new Set(), args), call, n.arguments[0]);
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
  return {records, signs, errors, state: 'code'};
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

function classifyHtml(path, source, places, calibrationDevices) {
  const records = [], signs = [], errors = [], scripts = [], stack = [], voids = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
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
  if (scripts.length) {
    // Preserve original offsets while sharing bindings across inline chunks.
    // Separate script/module scopes which cannot share this proof fail closed
    // on duplicate declarations; no chunk may assume an intrinsic which an
    // earlier chunk has shadowed or replaced.
    let code = '', end = 0;
    for (const script of scripts) { code += source.slice(end, script.start).replace(/[^\n\r]/g, ' ') + script.text; end = script.end; }
    const result = classifySourceText({path: path + '.js', source: code, publicPlaces: places, calibrationDevices});
    records.push(...result.records); signs.push(...result.signs); errors.push(...result.errors);
  }
  // Partial HTML parsing must never retain exemptions established before failure.
  if (errors.length) for (const r of records) { r.nonSign = false; r.nonCommercial = false; r.context = 'unknown'; }
  return {records, signs, errors, scripts, state: errors.length ? 'error' : 'html'};
}
