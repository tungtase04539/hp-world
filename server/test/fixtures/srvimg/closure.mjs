// Offline, finite source walk. Never imports application code, invokes Git/Docker,
// or evaluates source with vm. Acorn only parses; vm loads Node's bundled parser.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const require = createRequire(import.meta.url);
let acorn;
try { acorn = require('acorn'); }
catch {
  const exports = {};
  vm.runInNewContext(process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'], {exports, module: {exports}});
  acorn = exports;
}
const unknown = Symbol('unknown');
const codeFile = file => /\.[cm]?js$/.test(file);
const key = node => node?.computed ? node.property?.value : node?.property?.name;
const functionNode = node => /^(?:ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(node?.type);
function children(node) {
  return Object.entries(node).filter(([k]) => k !== 'loc').flatMap(([, v]) =>
    Array.isArray(v) ? v.filter(x => x?.type) : v?.type ? [v] : []);
}

export function imageCoverage(file, dockerfile, ignore) {
  // Docker COPY without --from is the only way repository files enter /app.
  const copies = dockerfile.replace(/\\\r?\n/g, ' ').split(/\r?\n/).flatMap(line => {
    if (!/^COPY\s/.test(line) || /^COPY\s+--from=/.test(line)) return [];
    const words = line.trim().split(/\s+/).slice(1), dest = words.pop();
    if (words.some(word => word.startsWith('--'))) throw Error('SRVIMG unsupported COPY: ' + line);
    return words.map(src => ({src, dest}));
  });
  const escaped = s => s.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  let whitelisted = false;
  for (const raw of ignore.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const allow = line.startsWith('!'), rule = (allow ? line.slice(1) : line).replace(/^\//, '');
    // A directory rule includes its descendants. Last matching rule wins.
    const pattern = escaped(rule.replace(/\/$/, '')).replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*').replace(/\?/g, '[^/]');
    if (rule === '*' || new RegExp('^(?:' + pattern + ')(?:/.*)?$').test(file)) whitelisted = allow;
  }
  const copy = copies.find(({src, dest}) => {
    if (!(file === src || src.endsWith('/') && file.startsWith(src))) return false;
    const target = dest.startsWith('/') ? dest : '/app/server/' + dest;
    const actual = src.endsWith('/') ? path.posix.join(target, file.slice(src.length)) :
      target.endsWith('/') || target.endsWith('/.') ? path.posix.join(target, path.posix.basename(file)) : target;
    return path.posix.normalize(actual) === '/app/' + file;
  });
  return {whitelisted, copied: !!copy, included: whitelisted && !!copy};
}

export function walkClosure(root) {
  root = path.resolve(root);
  const files = new Map(), queue = [], visited = new Set(), unresolved = new Set(), optionalImports = [];
  const relative = absolute => {
    const rel = path.relative(root, absolute).split(path.sep).join('/');
    return rel && !rel.startsWith('../') && !path.isAbsolute(rel) && !rel.split('/').some(x => x.startsWith('.')) ? rel : null;
  };
  const note = (absolute, reader, line, kind) => {
    const file = relative(absolute);
    if (!file) return;
    if (!fs.existsSync(absolute)) {
      if (/\.(?:json|[cm]?js|svg)$/.test(file)) unresolved.add(`${reader}:${line}: missing ${file}`);
      return;
    }
    if (!fs.statSync(absolute).isFile()) return;
    if (!files.has(file)) {
      files.set(file, {path: file, reader, line, kind});
      if (codeFile(file)) queue.push(file);
      // These immutable runtime indexes contain the filenames consumed by
      // read(row.interimFile) and manifest[name].map(json), respectively.
      if (file === 'content/v2/npc_index.json' || file === 'content/v2/origin/story_files.json') {
        const source = fs.readFileSync(absolute, 'utf8');
        for (const m of source.matchAll(/"((?:content\/)[^"\n]+\.json)"/g))
          note(path.join(root, m[1]), file, source.slice(0, m.index).split('\n').length, 'runtime-index');
      }
    }
  };
  for (const file of ['server/src/main.js', 'server/ops/container-main.mjs']) note(path.join(root, file), '<entry>', 1, 'entry');
  for (let index = 0; index < queue.length; index++) {
    const file = queue[index];
    if (visited.has(file)) continue;
    visited.add(file);
    const absolute = path.join(root, file), source = fs.readFileSync(absolute, 'utf8');
    const ast = acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true});
    const parents = new Map(), declarations = new Map(), nodes = [];
    const scopeOf = node => {
      for (let n = parents.get(node); n; n = parents.get(n))
        if (n.type === 'Program' || n.type === 'BlockStatement' || functionNode(n)) return n;
      return ast;
    };
    const collect = (node, parent) => {
      parents.set(node, parent); nodes.push(node);
      if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' || node.type === 'FunctionDeclaration' && node.id) {
        const scope = scopeOf(node), name = node.id.name;
        if (!declarations.has(scope)) declarations.set(scope, new Map());
        declarations.get(scope).set(name, node.type === 'VariableDeclarator' ? node.init : node);
      }
      for (const child of children(node)) collect(child, node);
    };
    collect(ast, null);
    const binding = node => {
      for (let n = node; n; n = parents.get(n)) {
        const value = declarations.get(n)?.get(node.name);
        if (value) return value;
      }
      return null;
    };
    const record = (value, node, kind = 'url') => {
      if (value instanceof URL && value.protocol === 'file:') note(fileURLToPath(value), file, node.loc.start.line, kind);
    };
    let steps = 0;
    const active = new Set();
    function value(node, env = new Map(), depth = 0) {
      if (!node || depth > 40 || ++steps > 300000) return unknown;
      const get = n => value(n, env, depth + 1);
      if (node.type === 'Literal') return node.value;
      if (node.type === 'AwaitExpression' || node.type === 'ChainExpression') return get(node.argument ?? node.expression);
      if (node.type === 'Identifier') {
        if (env.has(node.name)) return env.get(node.name);
        const bound = binding(node);
        if (!bound || active.has(bound)) return unknown;
        active.add(bound); const result = get(bound); active.delete(bound); return result;
      }
      if (functionNode(node)) return {fn: node, env};
      if (node.type === 'ArrayExpression') {
        const result = node.elements.map(get);
        return result.includes(unknown) ? unknown : result;
      }
      if (node.type === 'ObjectExpression') {
        const result = {};
        for (const p of node.properties) {
          if (p.type !== 'Property') return unknown;
          result[p.computed ? get(p.key) : p.key.name ?? p.key.value] = get(p.value);
        }
        return result;
      }
      if (node.type === 'TemplateLiteral') {
        const parts = node.expressions.map(get);
        return parts.includes(unknown) ? unknown : node.quasis.map((q, i) => q.value.cooked + (i < parts.length ? parts[i] : '')).join('');
      }
      if (node.type === 'BinaryExpression' && node.operator === '+') {
        const a = get(node.left), b = get(node.right); return a === unknown || b === unknown ? unknown : a + b;
      }
      if (node.type === 'MemberExpression') {
        if (node.object.type === 'MetaProperty' && key(node) === 'url') return pathToFileURL(absolute).href;
        const object = get(node.object), prop = node.computed ? get(node.property) : key(node);
        return object === unknown || object == null || prop === unknown ? unknown : object[prop] ?? unknown;
      }
      if (node.type === 'NewExpression' && node.callee.name === 'URL') {
        const args = node.arguments.map(get);
        if (args.includes(unknown)) return unknown;
        try { const result = new URL(...args); record(result, node); return result; } catch { return unknown; }
      }
      if (node.type !== 'CallExpression') return unknown;
      const calleeName = node.callee.name ?? key(node.callee), args = node.arguments.map(get);
      if (['readFileSync', 'readFile', 'readdirSync', 'readdir'].includes(calleeName)) {
        const location = args[0] instanceof URL ? fileURLToPath(args[0]) : typeof args[0] === 'string' && path.isAbsolute(args[0]) ? args[0] : null;
        if (!location || !relative(location) || !fs.existsSync(location)) return unknown;
        if (calleeName.startsWith('readdir')) {
          const entries = fs.readdirSync(location, {withFileTypes: true});
          return node.arguments[1] ? unknown : entries.map(entry => entry.name);
        }
        note(location, file, node.loc.start.line, 'read');
        if (fs.statSync(location).isFile()) return fs.readFileSync(location, 'utf8');
        return unknown;
      }
      if (node.callee.type === 'MemberExpression') {
        const objectName = node.callee.object.name;
        if (objectName === 'JSON' && calleeName === 'parse' && typeof args[0] === 'string') {
          try { return JSON.parse(args[0]); } catch { return unknown; }
        }
        if (objectName === 'path' && ['join', 'resolve'].includes(calleeName) && !args.includes(unknown)) return path[calleeName](...args);
        if (objectName === 'Object' && calleeName === 'fromEntries' && Array.isArray(args[0]) && args[0].every(x => Array.isArray(x) && x.length === 2)) return Object.fromEntries(args[0]);
        if (objectName === 'Array' && calleeName === 'from' && Number.isInteger(args[0]?.length) && args[0].length <= 1000) {
          return Array.from({length: args[0].length}, (_, i) => invoke(args[1], [undefined, i], depth + 1));
        }
        const base = get(node.callee.object);
        // Node's bundled Acorn lives in a VM realm; its regex literals have a
        // different RegExp constructor. Match the intrinsic tag across realms.
        if (Object.prototype.toString.call(base) === '[object RegExp]' && calleeName === 'test' && typeof args[0] === 'string') return base.test(args[0]);
        if (Array.isArray(base) && calleeName === 'filter' && base.length <= 1000) {
          const accepted = base.map((item, i) => invoke(args[0], [item, i], depth + 1));
          return accepted.includes(unknown) ? unknown : base.filter((_, i) => accepted[i]);
        }
        if (Array.isArray(base) && ['map', 'flatMap', 'forEach'].includes(calleeName) && base.length <= 1000) {
          const result = base.map((item, i) => invoke(args[0], [item, i], depth + 1));
          return calleeName === 'flatMap' ? result.flat() : result;
        }
      }
      if (calleeName === 'fileURLToPath' && args[0] !== unknown) {
        try { return fileURLToPath(args[0]); } catch { return unknown; }
      }
      if (/^(?:read\w*|json)$/.test(calleeName ?? '')) return invoke(get(node.callee), args, depth + 1);
      return unknown;
    }
    function invoke(target, args, depth) {
      if (!target?.fn || active.has(target.fn) || depth > 40) return unknown;
      const env = new Map(target.env);
      target.fn.params.forEach((p, i) => { if (p.type === 'Identifier') env.set(p.name, args[i] ?? unknown); });
      active.add(target.fn);
      let result = unknown;
      if (target.fn.body.type !== 'BlockStatement') result = value(target.fn.body, env, depth + 1);
      else for (const statement of target.fn.body.body) {
        if (statement.type === 'VariableDeclaration') for (const d of statement.declarations) if (d.id.type === 'Identifier') env.set(d.id.name, value(d.init, env, depth + 1));
        if (statement.type === 'ReturnStatement') { result = value(statement.argument, env, depth + 1); break; }
      }
      active.delete(target.fn);
      return result;
    }
    for (const node of nodes) {
      if ((node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source || node.type === 'ImportExpression') {
        const specifier = value(node.source);
        if (typeof specifier !== 'string') continue;
        let target;
        if (specifier.startsWith('.')) target = path.resolve(path.dirname(absolute), specifier);
        else if ((file === 'js/bridges.js' || file === 'lib/jsm/utils/BufferGeometryUtils.js') && specifier === 'three') target = path.join(root, 'lib/three.module.js');
        else if (file === 'js/bridges.js' && specifier === 'three/addons/utils/BufferGeometryUtils.js') target = path.join(root, 'lib/jsm/utils/BufferGeometryUtils.js');
        if (target && !fs.existsSync(target) && node.type === 'ImportExpression') {
          let guarded = false;
          for (let parent = parents.get(node); parent; parent = parents.get(parent)) {
            if (parent.type === 'TryStatement' && parent.handler?.body.body.some(statement => statement.type === 'ReturnStatement' && statement.argument?.type === 'Literal' && statement.argument.value === null)) { guarded = true; break; }
          }
          if (guarded) {
            optionalImports.push({path: relative(target), reader: file, line: node.loc.start.line, reason: 'absent in source; dynamic import catch explicitly returns null'});
            continue;
          }
        }
        if (target) note(target, file, node.loc.start.line, node.type === 'ImportExpression' ? 'dynamic-import' : 'static-import');
      }
      if (node.type === 'NewExpression' && node.callee.name === 'URL' || node.type === 'CallExpression' && /^(?:read\w*|json|map|flatMap|forEach)$/.test(node.callee.name ?? key(node.callee) ?? '')) value(node);
      if (node.type === 'ForOfStatement') {
        const entries = value(node.right), id = node.left.declarations?.[0]?.id;
        if (Array.isArray(entries) && entries.length <= 1000) for (const entry of entries) {
          const env = new Map();
          if (id?.type === 'Identifier') env.set(id.name, entry);
          if (id?.type === 'ArrayPattern' && Array.isArray(entry)) id.elements.forEach((p, i) => { if (p?.type === 'Identifier') env.set(p.name, entry[i]); });
          const visit = n => { if (n.type === 'CallExpression' || n.type === 'NewExpression') value(n, env); for (const c of children(n)) visit(c); };
          visit(node.body);
        }
      }
    }
    // G0c's runtime feature loader uses app.paths.serverRoot, not a literal
    // import. Include every admissible feature, including future flag-only ones.
    if (file === 'server/src/game/v2/registry.js') {
      const dir = path.join(root, 'server/src/game/v2/features');
      const line = source.slice(0, source.indexOf('await import(module)')).split('\n').length;
      for (const entry of fs.readdirSync(dir).sort()) if (/^[a-z][a-z0-9_]{0,40}\.js$/.test(entry)) note(path.join(dir, entry), file, line, 'runtime-feature');
    }
    if (file === 'server/src/game/v2/npc_completions.js') {
      const dir = path.join(root, 'server/src/game/v2/npc_facts');
      const line = source.slice(0, source.indexOf('await import(new URL(file, dir).href)')).split('\n').length;
      for (const entry of fs.readdirSync(dir).sort()) if (entry.endsWith('.js')) note(path.join(dir, entry), file, line, 'runtime-plugin');
    }
    if (steps > 300000) unresolved.add(file + ': evaluation budget');
  }
  const dockerfile = fs.readFileSync(path.join(root, 'server/Dockerfile'), 'utf8');
  const ignore = fs.readFileSync(path.join(root, 'server/Dockerfile.dockerignore'), 'utf8');
  const external = [...files.values()].filter(row => !row.path.startsWith('server/')).sort((a, b) => a.path.localeCompare(b.path)).map(row => ({...row, ...imageCoverage(row.path, dockerfile, ignore)}));
  return {entries: ['server/src/main.js', 'server/ops/container-main.mjs'], modules: [...visited].sort(), files: external, optionalImports, unresolved: [...unresolved], ok: !unresolved.size && external.every(row => row.included)};
}
