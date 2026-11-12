#!/usr/bin/env node
/** Static GDD witnesses, not a proof of gameplay completeness.
 * scanTree returns {files: {[relativePath]: {source, blob, bytes}}, skipped,
 * sourceSha, gdd}. The two analysis exports only inspect this in-memory tree.
 * Row patterns are JavaScript regular expressions without flags; symbols are
 * literal strings. Blob IDs describe the bytes scanned, including dirty files.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

const MAX_FILE_BYTES = 1024 * 1024;
const MAX_TOTAL_BYTES = 128 * MAX_FILE_BYTES;
const MAX_FILES = 12000;
const MAX_ENTRIES = 40000;
const GENERATED = new Set(['js/mapdata.js', 'js/buildings_real.js', 'js/herokit_data.js']);
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', 'fixtures', '__fixtures__', 'generated']);
const CODE = /\.(?:js|mjs|cjs)$/;
const TEXT = /\.(?:js|mjs|cjs|json|sql)$/;
const NPC = 'js/shared/v2/npc.js';
const REL = 'js/shared/v2/npc80/rel.js';
const GDD = 'tests/fixtures/nx20/g5a/GDD.md.gz';
export const GDD_TRACE_STATS_VERSION = 'gdd-trace-stats/1';
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const hashBlob = source => createHash('sha1').update(`blob ${Buffer.byteLength(source)}\0`).update(source).digest('hex');
const escapeRE = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const unwrap = node => node?.type === 'ChainExpression' ? unwrap(node.expression) : node;
const keyOf = node => node?.type === 'Identifier' ? node.name : node?.type === 'Literal' ? String(node.value) : null;
const memberKey = node => node?.type === 'MemberExpression' && (!node.computed || node.property.type === 'Literal') ? keyOf(node.property) : null;
const sourceFile = file => /^(?:js\/|server\/src\/)/.test(file) && CODE.test(file) && !GENERATED.has(file) &&
  !file.split('/').some(part => EXCLUDED_DIRS.has(part) || ['test', 'tests', '__tests__'].includes(part)) && !/\.(?:test|spec)\./.test(file);

function relativeFile(file) {
  if (typeof file !== 'string' || !file || file.includes('\\') || file.includes('\0') || path.posix.isAbsolute(file) ||
      /^[A-Za-z]:/.test(file) || file.split('/').some(part => !part || part === '.' || part === '..')) throw Error(`Invalid relative path: ${file}`);
  return file;
}

function filesOf(tree) {
  if (!tree || !tree.files || typeof tree.files !== 'object' || Array.isArray(tree.files)) throw Error('tree.files must be a source map');
  return Object.entries(tree.files).sort(([a], [b]) => compare(a, b));
}

function evidence(file, entry, at = 0) {
  return {file, blob: entry.blob ?? hashBlob(entry.source), line: entry.source.slice(0, at).split('\n').length};
}

function references(refs) {
  const unique = new Map(refs.map(ref => [`${ref.file}:${ref.line}`, ref]));
  return [...unique.values()].sort((a, b) => compare(a.file, b.file) || a.line - b.line);
}

function fileReferences(refs) {
  const byFile = new Map();
  for (const ref of references(refs)) if (!byFile.has(ref.file)) byFile.set(ref.file, ref);
  return [...byFile.values()];
}

function rowReference(ref, tree, consumer = false) {
  if (ref === null) return null;
  if (!ref || typeof ref !== 'object') throw Error('Row reference must be an object or null');
  const file = relativeFile(ref.file), pattern = consumer ? ref.symbol : ref.pattern;
  if (typeof pattern !== 'string' || !pattern || pattern.length > 2048) throw Error(`Invalid pattern for ${file}`);
  let regex;
  try { regex = new RegExp(consumer ? escapeRE(pattern) : pattern); }
  catch { throw Error(`Invalid pattern for ${file}: ${pattern}`); }
  const entry = tree.files[file], match = entry ? regex.exec(entry.source) : null;
  return {file, [consumer ? 'symbol' : 'pattern']: pattern, matched: !!match,
    blob: match ? evidence(file, entry, match.index).blob : null,
    line: match ? evidence(file, entry, match.index).line : null};
}

/** Producer absence takes precedence; a present producer needs a test witness. */
export function traceRows(rows, tree) {
  filesOf(tree);
  if (!Array.isArray(rows) || rows.length > 1000) throw Error('rows must be an array of at most 1000 entries');
  const ids = new Set();
  return rows.map(row => {
    if (!row || typeof row.id !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(row.id) ||
        typeof row.gdd !== 'string' || typeof row.promise !== 'string' || !row.promise || row.promise.split(/\s+/).length > 15) throw Error('Invalid row id, GDD section or short promise');
    if (ids.has(row.id)) throw Error(`Duplicate row id: ${row.id}`);
    ids.add(row.id);
    const consumer = rowReference(row.consumer, tree, true);
    if (!consumer) throw Error(`Row ${row.id} needs a consumer`);
    const producer = rowReference(row.producer, tree), test = rowReference(row.test, tree);
    const status = !producer?.matched ? 'MISSING_PRODUCER' : !test?.matched ? 'NO_TEST' : 'OK';
    return {id: row.id, gdd: row.gdd, promise: row.promise, status, consumer, producer, test};
  }).sort((a, b) => compare(a.id, b.id));
}

function parser() {
  // Node embeds Acorn. Load it in memory without installing a dependency or
  // executing project source. Importing this module does not even load Acorn.
  const source = process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
  if (!source) throw Error('gdd_trace needs the Acorn parser embedded in Node (validated on Node 24)');
  const module = {exports: {}};
  new Function('exports', 'module', source)(module.exports, module);
  return module.exports;
}

function children(node) {
  const result = [];
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) { for (const child of value) if (child?.type) result.push(child); }
    else if (value?.type) result.push(value);
  }
  return result;
}

function nodesOf(ast) {
  const result = [], stack = [{node: ast, parent: null}];
  while (stack.length) {
    const record = stack.pop(); result.push(record);
    for (const node of children(record.node).reverse()) stack.push({node, parent: record.node});
  }
  return result;
}

// Traversal records are ephemeral; all internal consumers destructure them.
// Reuse the record and raw node stacks to avoid allocations on every visit.
function streamNodes(ast) {
  let length;
  const records = {
    *[Symbol.iterator]() {
      const stack = [ast], parents = [null], record = {node: null, parent: null};
      let count = 0;
      while (stack.length) {
        const node = stack.pop();
        record.node = node; record.parent = parents.pop(); count++;
        yield record;
        const start = stack.length;
        for (const key in node) if (Object.hasOwn(node, key)) {
          const value = node[key];
          if (Array.isArray(value)) {
            for (const child of value) if (child?.type) { stack.push(child); parents.push(node); }
          } else if (value?.type) { stack.push(value); parents.push(node); }
        }
        for (let left = start, right = stack.length - 1; left < right; left++, right--) {
          const swap = stack[left]; stack[left] = stack[right]; stack[right] = swap;
        }
      }
      length = count; record.node = null; record.parent = null;
    },
    get length() {
      if (length === undefined) for (const record of records) { /* count the complete walk */ }
      return length;
    },
  };
  return records;
}

function bindingScopes(ast) {
  const scopes = new WeakMap(), root = {parent: null, bindings: new Map(), isFunction: true};
  function declare(pattern, scope) {
    if (!pattern) return;
    if (pattern.type === 'Identifier') {
      if (!scope.bindings.has(pattern.name)) scope.bindings.set(pattern.name, {});
    } else if (pattern.type === 'RestElement') declare(pattern.argument, scope);
    else if (pattern.type === 'AssignmentPattern') declare(pattern.left, scope);
    else if (pattern.type === 'ObjectPattern') for (const prop of pattern.properties) declare(prop.value ?? prop.argument, scope);
    else if (pattern.type === 'ArrayPattern') for (const item of pattern.elements) declare(item, scope);
  }
  function visit(node, parent, outer) {
    let scope = outer;
    const fn = /^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(node.type);
    if (node.type === 'FunctionDeclaration') declare(node.id, outer);
    if (fn || ['BlockStatement', 'CatchClause', 'ForStatement', 'ForOfStatement', 'ForInStatement'].includes(node.type)) {
      scope = {parent: outer, bindings: new Map(), isFunction: fn};
      if (fn) { declare(node.id, scope); for (const param of node.params) declare(param, scope); }
      if (node.type === 'CatchClause') declare(node.param, scope);
    }
    // resolve only queries Identifier nodes.
    if (node.type === 'Identifier') scopes.set(node, scope);
    if (node.type === 'ImportDeclaration') for (const spec of node.specifiers) declare(spec.local, scope);
    if (node.type === 'VariableDeclarator') {
      let target = scope;
      if (parent.kind === 'var') while (!target.isFunction && target.parent) target = target.parent;
      declare(node.id, target);
    }
    for (const child of children(node)) visit(child, node, scope);
  }
  visit(ast, null, root);
  return node => {
    if (node?.type !== 'Identifier') return null;
    for (let scope = scopes.get(node); scope; scope = scope.parent) if (scope.bindings.has(node.name)) return scope.bindings.get(node.name);
    return null;
  };
}

function returnedObjects(init) {
  const fn = /Function/.test(init.type) ? init : init.type === 'CallExpression' ? init.arguments.find(arg => /Function/.test(arg.type)) : null;
  if (!fn) return [];
  const result = [];
  function expression(node) {
    node = unwrap(node);
    if (node?.type === 'ObjectExpression') result.push(node);
    else if (node?.type === 'CallExpression') for (const arg of node.arguments) expression(arg);
    else if (node?.type === 'ConditionalExpression') { expression(node.consequent); expression(node.alternate); }
  }
  if (fn.body.type !== 'BlockStatement') expression(fn.body);
  else {
    const stack = [fn.body];
    while (stack.length) {
      const node = stack.pop();
      if (node.type === 'ReturnStatement') expression(node.argument);
      else if (!/Function/.test(node.type)) stack.push(...children(node));
    }
  }
  return result;
}

function relationshipDefinitions(parsed, tree) {
  const flags = new Map(), wrappers = new Map();
  const npc = parsed.get(NPC);
  for (const {node} of npc?.nodes ?? []) if (node.type === 'VariableDeclarator' && node.id.name === 'relUnlocks') {
    for (const child of returnedObjects(node.init)) {
      for (const prop of child.properties) if (prop.type === 'Property' && keyOf(prop.key)) flags.set(keyOf(prop.key), evidence(NPC, tree.files[NPC], prop.start));
    }
  }
  wrappers.set('relUnlocks', {map: Object.fromEntries([...flags.keys()].map(flag => [flag, flag]))});
  const rel = parsed.get(REL);
  for (const {node} of rel?.nodes ?? []) if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) {
    const aliases = {}, scalar = new Set();
    for (const {node: child, parent} of nodesOf(node.init)) {
      const key = memberKey(child);
      if (flags.has(key)) {
        scalar.add(key);
        if (parent?.type === 'Property' && parent.value === child) aliases[keyOf(parent.key)] = key;
      }
    }
    if (Object.keys(aliases).length) wrappers.set(node.id.name, {map: aliases});
    else if (scalar.size && node.id.name === 'discountPct') wrappers.set(node.id.name, {flags: [...scalar].sort(compare)});
  }
  return {flags, wrappers};
}

function behaviourConsumers(file, parsed, definitions, entry) {
  const resolve = bindingScopes(parsed.ast), values = new Map(), result = new Map();
  const descriptorKey = value => JSON.stringify(value);
  function assign(id, value) {
    const binding = resolve(id);
    if (!binding || !value || descriptorKey(values.get(binding)) === descriptorKey(value)) return false;
    values.set(binding, value); return true;
  }
  const union = descriptors => {
    const flags = [...new Set(descriptors.flatMap(value => value?.flags ?? []))].sort(compare);
    return flags.length ? {flags} : null;
  };
  function valueOf(input, depth = 0) {
    const node = unwrap(input);
    if (!node || depth > 64) return null;
    if (node.type === 'Identifier') return values.get(resolve(node)) ?? null;
    if (node.type === 'CallExpression') return valueOf(node.callee, depth + 1)?.returns ?? null;
    if (node.type === 'MemberExpression') {
      const object = valueOf(node.object, depth + 1), key = memberKey(node);
      if (object?.namespace) return object.namespace[key] ?? null;
      return object?.map?.[key] ? {flags: [object.map[key]]} : null;
    }
    if (['BinaryExpression', 'LogicalExpression', 'ConditionalExpression', 'UnaryExpression', 'AwaitExpression'].includes(node.type)) {
      return union(children(node).map(child => valueOf(child, depth + 1)));
    }
    return null;
  }
  for (const {node} of parsed.nodes) if (node.type === 'ImportDeclaration' && node.source.value.startsWith('.')) {
    const importedFile = path.posix.normalize(path.posix.join(path.posix.dirname(file), node.source.value));
    if (![NPC, REL].includes(importedFile)) continue;
    for (const spec of node.specifiers) {
      if (spec.type === 'ImportNamespaceSpecifier') {
        const namespace = Object.fromEntries([...definitions.wrappers].map(([name, value]) => [name, {returns: value}]));
        assign(spec.local, {namespace});
      } else if (spec.type === 'ImportSpecifier') {
        const definition = definitions.wrappers.get(keyOf(spec.imported));
        if (definition) assign(spec.local, {returns: definition});
      }
    }
  }
  // Resolve local aliases to a fixed point. Scope bindings prevent shadowed
  // parameters or locals from borrowing an imported function's provenance.
  for (let pass = 0; pass <= parsed.nodes.length; pass++) {
    let changed = false;
    for (const {node} of parsed.nodes) {
      if (node.type === 'VariableDeclarator' && node.init) {
        const value = valueOf(node.init);
        if (node.id.type === 'Identifier') changed = assign(node.id, value) || changed;
        if (node.id.type === 'ObjectPattern') for (const prop of node.id.properties) {
          const flag = value?.map?.[keyOf(prop.key)];
          if (flag) changed = assign(prop.value, {flags: [flag]}) || changed;
        }
      }
    }
    if (!changed) break;
    if (pass === parsed.nodes.length) throw Error(`Unstable relationship aliases: ${file}`);
  }
  function record(expression) {
    const stack = [expression];
    while (stack.length) {
      const node = stack.pop(); if (!node) continue;
      const flags = valueOf(node)?.flags ?? [];
      for (const flag of flags) {
        if (!result.has(flag)) result.set(flag, []);
        result.get(flag).push(evidence(file, entry, node.start));
      }
      if (!/Function/.test(node.type)) stack.push(...children(node));
    }
  }
  for (const {node} of parsed.nodes) {
    if (['IfStatement', 'WhileStatement', 'DoWhileStatement', 'ForStatement', 'ConditionalExpression'].includes(node.type)) record(node.test);
    if (node.type === 'SwitchStatement') record(node.discriminant);
    if (node.type === 'LogicalExpression' && ['&&', '||', '??'].includes(node.operator)) record(node.left);
    if (node.type === 'BinaryExpression' && ['+', '-', '*', '/', '%', '**'].includes(node.operator)) record(node);
  }
  return result;
}

function ctxField(node) {
  node = unwrap(node);
  if (node?.type !== 'MemberExpression') return null;
  const object = unwrap(node.object);
  return object?.type === 'Identifier' && object.name === 'ctx' || memberKey(object) === 'ctx' ? memberKey(node) : null;
}

function containsCtxRead(node, field) {
  // This predicate needs no parent/order evidence. Walk raw nodes rather than
  // materializing a record array for every candidate writer subtree.
  const stack = [node];
  while (stack.length) {
    const current = stack.pop();
    if (ctxField(current) === field) return true;
    for (const key in current) if (Object.hasOwn(current, key)) {
      const value = current[key];
      if (Array.isArray(value)) { for (const child of value) if (child?.type) stack.push(child); }
      else if (value?.type) stack.push(value);
    }
  }
  return false;
}

/** Sorted relationship, chapter-system and context-writer witnesses.
 * Relationships follow direct imports and local aliases to a branch, logical
 * guard or arithmetic effect. Forwarded objects and bare property reads do not
 * establish behaviour. Systems initially require only a source mention.
 * Context writers are syntactic candidates, not a data-flow authority proof.
 * Explicit witnesses can resolve missing checks after the original analysis.
 */
export function genericChecks(tree, {onParse, onRelease, witnesses} = {}) {
  const parse = parser(), parsed = new Map(), parseErrors = new Map(), output = [];
  const files = filesOf(tree), sources = files.filter(([file]) => sourceFile(file));
  function parseSource(file, entry) {
    // Hooks bracket each parse attempt, including failures. A release is called
    // only after all references owned by this call to that AST have been dropped.
    onParse?.(file);
    try {
      let ast;
      try { ast = parse.parse(entry.source, {ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true,
        allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true}); }
      catch (error) { throw Error(`Cannot parse source ${file}: ${error.message}`); }
      return {ast, nodes: streamNodes(ast)};
    } catch (error) { onRelease?.(file); throw error; }
  }
  function addFileReference(refs, ref) {
    // Sources arrive in sorted file order. fileReferences ultimately keeps
    // only the earliest line per file, so discard later witnesses immediately.
    const previous = refs[refs.length - 1];
    if (previous?.file !== ref.file) refs.push(ref);
    else if (ref.line < previous.line) refs[refs.length - 1] = ref;
  }
  try {
    // Only the two definition modules survive between source files. Remember
    // pre-pass failures until their sorted position so an earlier parse wins.
    for (const [file, entry] of sources) if ([NPC, REL].includes(file)) {
      try { parsed.set(file, parseSource(file, entry)); }
      catch (error) { parseErrors.set(file, error); }
    }
    let definitions, definitionError, aliasError, chapterError, contextError;
    try { definitions = relationshipDefinitions(parsed, tree); }
    catch (error) { definitionError = error; }
    const consumers = new Map(), systems = new Map(), reads = new Map(), writers = new Map();
    try {
      for (const [file, entry] of files) if (/^content\/v2\/story\/ch[^/]*\.json$/.test(file)) {
        let chapter;
        try { chapter = JSON.parse(entry.source); } catch { throw Error(`Invalid chapter JSON: ${file}`); }
        for (const id of chapter.unlocks?.systems ?? []) {
          if (typeof id !== 'string' || !id) throw Error(`Invalid unlocks.systems id in ${file}`);
          if (!systems.has(id)) systems.set(id, {reads: [], matches: []});
          systems.get(id).reads.push(evidence(file, entry, Math.max(0, entry.source.indexOf(JSON.stringify(id)))));
        }
      }
    } catch (error) { chapterError = error; }
    if (!chapterError) for (const [id, system] of systems) {
      try { system.pattern = new RegExp(`(?:^|[^a-zA-Z0-9_])${escapeRE(id)}(?:$|[^a-zA-Z0-9_])`); }
      catch (error) { system.error = error; }
    }
    for (const [file, entry] of sources) {
      if (parseErrors.has(file)) throw parseErrors.get(file);
      const canonical = parsed.has(file);
      let current = canonical ? parsed.get(file) : parseSource(file, entry);
      try {
        if (!canonical && !definitionError && !aliasError) {
          try {
            for (const [flag, refs] of behaviourConsumers(file, current, definitions, entry)) {
              consumers.set(flag, [...(consumers.get(flag) ?? []), ...fileReferences(refs)]);
            }
          } catch (error) { aliasError = error; }
        }
        // The old all-AST implementation checked every parse before aliases,
        // then chapters. Keep parsing after a deferred analysis error.
        if (definitionError || aliasError || chapterError) continue;
        const target = file.startsWith('server/src/game/jobs4/') || /^js\/v2\/solo\/(?:jobs4|port|service_tour)\.js$/.test(file);
        for (const {node, parent} of current.nodes) {
          const text = node.type === 'Identifier' ? node.name : node.type === 'Literal' && typeof node.value === 'string' ? node.value :
            node.type === 'TemplateElement' ? node.value.cooked : null;
          if (text !== null) for (const system of systems.values()) if (!system.error) {
            try { if (system.pattern.test(text)) addFileReference(system.matches, evidence(file, entry, node.start)); }
            catch (error) { system.error = error; }
          }
          if (!contextError) {
            try {
              const field = ctxField(node);
              const writeOnly = parent?.type === 'AssignmentExpression' && parent.left === node && parent.operator === '=' ||
                parent?.type === 'UnaryExpression' && parent.operator === 'delete';
              if (target && field && !writeOnly) {
                if (!reads.has(field)) reads.set(field, []);
                reads.get(field).push(evidence(file, entry, node.start));
              }
              let written, value;
              if (node.type === 'Property' && parent?.type === 'ObjectExpression' && !node.method && (!node.computed || node.key.type === 'Literal')) {
                written = keyOf(node.key); value = node.value;
              } else if (node.type === 'AssignmentExpression' && node.operator === '=' && unwrap(node.left)?.type === 'MemberExpression') {
                written = memberKey(unwrap(node.left)); value = node.right;
              }
              if (written && value && !containsCtxRead(value, written)) {
                if (!writers.has(written)) writers.set(written, []);
                addFileReference(writers.get(written), evidence(file, entry, node.start));
              }
            } catch (error) { contextError = error; }
          }
        }
      } finally {
        current = null;
        if (!canonical) onRelease?.(file);
      }
    }
    if (definitionError) throw definitionError;
    if (aliasError) throw aliasError;
    if (chapterError) throw chapterError;
    // System checks used to run in ID insertion order, all before context
    // checks. Lazy regex-engine errors must keep that precedence as well.
    for (const system of systems.values()) if (system.error) throw system.error;
    if (contextError) throw contextError;
    for (const [flag, declaration] of definitions.flags) {
      const matches = fileReferences(consumers.get(flag) ?? []);
      output.push({id: `relUnlocks.${flag}`, kind: 'relationship_consumer', key: flag,
        status: matches.length ? 'OK' : 'MISSING_PRODUCER', reads: [declaration], matches,
        reason: matches.length ? 'Behaviour consumer found' : 'No behaviour consumer outside npc.js/rel.js'});
    }
    for (const [id, {reads, matches}] of systems) {
      output.push({id: `unlocks.systems.${id}`, kind: 'story_system', key: id, status: matches.length ? 'OK' : 'MISSING_PRODUCER',
        reads: references(reads), matches: fileReferences(matches), reason: matches.length ? 'Source mention found' : 'No source mention outside story content'});
    }
    for (const [field, refs] of reads) {
      const matches = fileReferences(writers.get(field) ?? []);
      output.push({id: `ctx.${field}`, kind: 'ctx_writer', key: field, status: matches.length ? 'OK' : 'MISSING_PRODUCER',
        reads: references(refs), matches, reason: matches.length ? 'Object key/shorthand or property assignment found' : 'No non-test writer; read-through keys do not count'});
    }
    // Inspect scanned bytes only: witnesses must not change parser events or
    // the original result when no witness applies to a missing check.
    const byCheck = new Map(witnessEntries(witnesses).map(witness => [witness.check, witness]));
    for (const check of output) {
      const witness = byCheck.get(check.id);
      if (check.status !== 'MISSING_PRODUCER' || !witness) continue;
      const producer = rowReference(witness.producer, tree), test = rowReference(witness.test, tree);
      const absent = !producer?.matched ? witness.producer : !test?.matched ? witness.test : null;
      if (absent) { check.reason = `Witness absent: ${absent.file}`; continue; }
      if (!producer || !test) continue;
      if (check.kind === 'story_system') {
        let copy;
        try { copy = JSON.parse(tree.files['content/v2/story/unlock_copy.json']?.source).systems?.[check.key]; }
        catch { /* Missing or malformed copy cannot support a notice. */ }
        const bilingual = ['vi', 'en'].every(lang => typeof copy?.[lang] === 'string' && copy[lang].trim());
        const reader = sources.some(([, entry]) => /\bunlocks\??\.systems\b/.test(entry.source));
        if (!bilingual || !reader) { check.reason = 'Informational unlock lacks copy or reader'; continue; }
      }
      check.status = 'OK';
      check.matches = [{file: producer.file, blob: producer.blob, line: producer.line}];
      check.witness = {producer, test};
      check.reason = `Witness: ${witness.reason}`;
    }
    return output.sort((a, b) => compare(a.id, b.id));
  } finally {
    for (const file of parsed.keys()) { parsed.delete(file); onRelease?.(file); }
  }
}

function witnessEntries(witnesses) {
  const entries = Array.isArray(witnesses) ? witnesses : witnesses?.witnesses;
  return Array.isArray(entries) ? entries.filter(witness => witness && typeof witness.check === 'string') : [];
}

/** Missing checks and checks independently satisfied by the original pass need review. */
export function staleWitnesses(checks, witnesses) {
  try {
    const byId = new Map((Array.isArray(checks) ? checks : []).filter(check => check && typeof check.id === 'string')
      .map(check => [check.id, check]));
    return witnessEntries(witnesses).filter(witness => {
      const check = byId.get(witness.check);
      return !check || check.status === 'OK' && !check.witness;
    }).sort((a, b) => compare(a.check, b.check));
  } catch { return []; }
}

function readBounded(file) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) throw Error('NOT_REGULAR_FILE');
    if (stat.size > MAX_FILE_BYTES) throw Error('FILE_TOO_LARGE');
    const buffer = Buffer.alloc(stat.size + 1);
    let bytes = 0, n;
    while ((n = fs.readSync(fd, buffer, bytes, buffer.length - bytes, null)) > 0) bytes += n;
    if (bytes > stat.size) throw Error('FILE_CHANGED_DURING_SCAN');
    return buffer.subarray(0, bytes);
  } finally { fs.closeSync(fd); }
}

/** Read only known source/content/test roots. Never follow directory symlinks.
 * Single files <=1 MiB; <=128 MiB total, 12k files, 40k directory entries.
 * Skipped files are reported, so a bounded scan cannot silently claim coverage.
 */
export function scanTree(root) {
  root = path.resolve(root);
  if (!fs.lstatSync(root).isDirectory()) throw Error('root must be a directory, not a symlink');
  const files = {}, skipped = [];
  let totalBytes = 0, entries = 0, count = 0;
  const scan = relative => {
    // Multi-component starting roots (server/src, content/v2) must not follow
    // an intermediate symlink before the final component is inspected.
    const components = relative.split('/');
    for (let i = 1; i < components.length; i++) {
      const ancestor = path.join(root, ...components.slice(0, i));
      if (!fs.existsSync(ancestor)) return;
      if (fs.lstatSync(ancestor).isSymbolicLink()) {
        skipped.push({file: relative, reason: 'SYMLINK_ANCESTOR'}); return;
      }
    }
    const absolute = path.join(root, relative);
    if (!fs.existsSync(absolute)) return;
    const stat = fs.lstatSync(absolute);
    if (stat.isSymbolicLink()) { skipped.push({file: relative, reason: 'SYMLINK'}); return; }
    if (stat.isDirectory()) {
      for (const dirent of fs.readdirSync(absolute, {withFileTypes: true}).sort((a, b) => compare(a.name, b.name))) {
        if (++entries > MAX_ENTRIES) throw Error('Tree directory-entry limit exceeded');
        const file = `${relative}/${dirent.name}`;
        if (dirent.isDirectory() && EXCLUDED_DIRS.has(dirent.name)) continue;
        scan(file);
      }
    } else if (stat.isFile() && TEXT.test(relative)) {
      if (GENERATED.has(relative)) { skipped.push({file: relative, reason: 'GENERATED'}); return; }
      if (++count > MAX_FILES) throw Error('Tree file-count limit exceeded');
      let buffer;
      try { buffer = readBounded(absolute); }
      catch (error) {
        if (['FILE_TOO_LARGE', 'FILE_CHANGED_DURING_SCAN', 'NOT_REGULAR_FILE'].includes(error.message)) {
          skipped.push({file: relative, reason: error.message}); return;
        }
        throw error;
      }
      if ((totalBytes += buffer.length) > MAX_TOTAL_BYTES) throw Error('Tree total-byte limit exceeded');
      files[relative] = {source: buffer.toString('utf8'), blob: hashBlob(buffer), bytes: buffer.length};
    }
  };
  for (const directory of ['js', 'server/src', 'content/v2', 'tests', 'server/test']) scan(directory);
  const git = spawnSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding: 'utf8', timeout: 5000, maxBuffer: 65536});
  const sourceSha = git.status === 0 && /^[a-f0-9]{40,64}$/.test(git.stdout.trim()) ? git.stdout.trim() : null;
  let gdd = null;
  const gddPath = path.join(root, GDD);
  // GDD is the single explicit fixture input, and is never added to generic sources.
  if (fs.existsSync(gddPath)) {
    const components = GDD.split('/');
    for (let i = 1; i <= components.length; i++) if (fs.lstatSync(path.join(root, ...components.slice(0, i))).isSymbolicLink()) throw Error('GDD symlink refused');
    const compressed = readBounded(gddPath), buffer = gunzipSync(compressed, {maxOutputLength: MAX_FILE_BYTES});
    gdd = {file: GDD, bytes: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex'), blob: hashBlob(compressed)};
  }
  return {files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => compare(a, b))),
    skipped: skipped.sort((a, b) => compare(a.file, b.file)), sourceSha, gdd};
}

export function traceMarkdown(report) {
  const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
  const refs = values => values.length ? values.map(ref => `${ref.file}:${ref.line} (blob ${ref.blob})`).join('<br>') : 'none';
  const rowRef = ref => ref?.matched ? refs([ref]) : ref ? `${ref.file}: pattern absent` : 'none';
  const lines = ['# GDD conformance trace', '', `Source SHA: ${report.sourceSha ?? 'unavailable'}`, '',
    `GDD SHA-256: ${report.gdd?.sha256 ?? 'unavailable'}; decompressed bytes: ${report.gdd?.bytes ?? 'unavailable'}.`, '',
    'Static witnesses only. OK records matching source and test patterns; it does not certify gameplay.',
    'Row patterns are regular expressions; consumer symbols are literal strings. Blob IDs hash the scanned working bytes.', '',
    '## Authored rows', '', '| ID | GDD | Promise | Status | Consumer | Producer | Test |', '|---|---|---|---|---|---|---|'];
  for (const row of report.rows) lines.push(`| ${[row.id, row.gdd, row.promise, row.status, rowRef(row.consumer), rowRef(row.producer), rowRef(row.test)].map(cell).join(' | ')} |`);
  lines.push('', '## Generic checks', '',
    'Relationship matches follow direct npc.js/rel.js imports and local aliases into control flow or arithmetic; metadata forwarding is excluded.',
    'Chapter systems require a code identifier/string mention. Missing checks can use explicit producer and test witnesses from scanned files.',
    'Informational system witnesses also require bilingual unlock copy and a non-test chapter-system reader. Chapter notices describe available content (NX181, GDD §2.3).',
    'Context writers require object keys/shorthand or property assignments; echoing ctx reads is excluded. Explicit witnesses can identify equivalent authoritative gates.',
    'These syntactic checks do not prove writer authority or cross-module data flow. Missing relationship behaviour uses MISSING_PRODUCER as an audit gap.', '',
    '| Check | Kind | Status | Declaration/read | Match | Reason |', '|---|---|---|---|---|---|');
  for (const row of report.genericChecks) lines.push(`| ${[row.id, row.kind, row.status, refs(row.reads), refs(row.witness ? [row.witness.producer] : row.matches), row.reason].map(cell).join(' | ')} |`);
  const gaps = new Map((report.gaps ?? []).map(gap => [gap.id, gap]));
  const missing = [...report.rows, ...report.genericChecks].filter(row => ['MISSING_PRODUCER', 'NO_TEST'].includes(row.status))
    .sort((a, b) => compare(a.id, b.id));
  lines.push('', '## Gap owners', '', '| ID | Status | Owner | Note |', '|---|---|---|---|');
  for (const row of missing) lines.push(`| ${[row.id, row.status, gaps.get(row.id)?.owner ?? 'UNOWNED', gaps.get(row.id)?.note ?? ''].map(cell).join(' | ')} |`);
  if (!missing.length) lines.push('| none | none | none | none |');
  lines.push('', '## Stale witnesses', '');
  const stale = report.staleWitnesses ?? [];
  if (!stale.length) lines.push('none');
  else {
    lines.push('| Check | Reason |', '|---|---|');
    for (const witness of stale) lines.push(`| ${cell(witness.check)} | Check absent or independently satisfied |`);
  }
  lines.push('', '## Scan bounds', '',
    `Scanned ${report.scan.files} files (${report.scan.bytes} bytes). Limits: 1 MiB/file, 128 MiB total, 12000 files, 40000 directory entries.`,
    'Generic sources: js/ and server/src/. Tests, fixtures, dependencies and the three named generated JS files are excluded; symlinks are never followed.', '',
    '| Skipped file | Reason |', '|---|---|');
  for (const row of report.scan.skipped) lines.push(`| ${cell(row.file)} | ${row.reason} |`);
  if (!report.scan.skipped.length) lines.push('| none | none |');
  return `${lines.join('\n')}\n`;
}

function main(argv) {
  const options = {root: process.cwd(), rows: 'docs/v2/gdd_trace_rows.json', strict: false,
    witnesses: 'docs/v2/gdd_trace_witnesses.json'};
  for (let i = 0; i < argv.length; i++) {
    const option = argv[i];
    if (option === '--strict') options.strict = true;
    else if (option === '--help') {
      process.stdout.write('Usage: node tools/qa/gdd_trace.mjs [--root dir] [--rows json] [--witnesses json] [--json out] [--md out] [--strict]\n'); return 0;
    } else if (['--root', '--rows', '--witnesses', '--json', '--md'].includes(option)) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw Error(`Missing value for ${option}`);
      options[option.slice(2)] = argv[++i];
    } else throw Error(`Unknown option: ${option}`);
  }
  const root = path.resolve(options.root), rowsFile = path.resolve(root, options.rows);
  const rows = JSON.parse(readBounded(rowsFile).toString('utf8')), tree = scanTree(root);
  const witnessFile = path.resolve(root, options.witnesses);
  const witnesses = fs.existsSync(witnessFile) ? JSON.parse(readBounded(witnessFile).toString('utf8')) : undefined;
  if (witnesses && (witnesses.format !== 1 || !Array.isArray(witnesses.witnesses) || !Array.isArray(witnesses.gaps))) throw Error('Invalid witness manifest');
  const tracedRows = traceRows(rows, tree), checks = genericChecks(tree, {witnesses});
  const report = {schema: 'gdd-trace/1', sourceSha: tree.sourceSha, gdd: tree.gdd,
    rows: tracedRows, genericChecks: checks,
    gaps: witnesses?.gaps ?? [], staleWitnesses: staleWitnesses(checks, witnesses),
    scan: {files: Object.keys(tree.files).length, bytes: Object.values(tree.files).reduce((n, file) => n + file.bytes, 0), skipped: tree.skipped}};
  const json = `${JSON.stringify(report, null, 2)}\n`;
  if (options.json) fs.writeFileSync(path.resolve(options.json), json);
  if (options.md) fs.writeFileSync(path.resolve(options.md), traceMarkdown(report));
  if (!options.json && !options.md) process.stdout.write(json);
  return options.strict && [...report.rows, ...report.genericChecks].some(row => ['MISSING_PRODUCER', 'NO_TEST'].includes(row.status)) ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(`gdd_trace: ${error.message}\n`); process.exitCode = 2; }
}
