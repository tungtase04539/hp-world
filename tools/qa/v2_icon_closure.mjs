import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import http from 'node:http';

export const V2_ICON_CLOSURE_VERSION = 'v2-icon-closure/1';

const D1 = 'assets/v2/D1/icons.svg';
const D2 = 'assets/v2/d2-icons.svg';
const UI3 = 'assets/ui3/icons.svg';
const MAX_BYTES = 16 * 1024 * 1024;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const slash = value => value.split(path.sep).join('/');
const issue = (code, message, extra = {}) => ({code, message, ...extra});
const inside = (root, file) => file === root || file.startsWith(root + path.sep);
const lineOf = (source, needle) => {
  const offset = source.indexOf(needle);
  return offset < 0 ? null : source.slice(0, offset).split('\n').length;
};

function decode(value) {
  let current = value;
  for (let i = 0; i < 6; i++) {
    let next;
    try { next = decodeURIComponent(current); } catch { throw issue('MALFORMED_URL', 'Malformed URL encoding'); }
    if (next === current) return current;
    current = next;
  }
  throw issue('MALFORMED_URL', 'URL encoding exceeds the decoding bound');
}

function localName(reference, from = '') {
  if (typeof reference !== 'string' || !reference.trim() || reference !== reference.trim()) throw issue('INVALID_REFERENCE', 'Expected a nonempty local reference');
  const value = decode(reference);
  if (/^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith('//')) throw issue('UNSAFE_URL', 'Authored URLs must be local', {reference});
  if (/[\x00-\x20\x7f\\]/.test(value)) throw issue('UNSAFE_PATH', 'Whitespace, controls and backslashes are forbidden in local references', {reference});
  if (value.split('#').length > 2) throw issue('MALFORMED_URL', 'Multiple fragments are unsupported', {reference});
  const [resource, fragment = null] = value.split('#');
  const [pathname, query, extraQuery] = resource.split('?');
  if (extraQuery !== undefined || query !== undefined && !/^[\w.=&-]*$/.test(query)) throw issue('MALFORMED_URL', 'Only inert local version queries are accepted', {reference});
  if (pathname.split('/').includes('..')) throw issue('TRAVERSAL', 'Parent traversal is forbidden, including encoded forms', {reference});
  if (fragment !== null && (!fragment || !/^[\w:.-]+$/.test(fragment))) throw issue('INVALID_FRAGMENT', 'Invalid SVG fragment', {reference});
  let file;
  if (!pathname) {
    if (!from) throw issue('INVALID_REFERENCE', 'A fragment-only reference requires its containing file');
    file = from;
  } else if (pathname.startsWith('/')) file = pathname.slice(1);
  else file = path.posix.join(from ? path.posix.dirname(from) : '', pathname);
  if (!file || file === '.' || path.posix.isAbsolute(file) || file.split('/').includes('..') || /^[a-z][a-z\d+.-]*:/i.test(file)) throw issue('TRAVERSAL', 'Reference escapes the explicit root');
  return {file, fragment};
}

function safeFile(root, relative, maxBytes = MAX_BYTES) {
  const base = path.resolve(root), target = path.resolve(base, relative);
  if (!inside(base, target)) throw issue('TRAVERSAL', 'Path escapes the explicit root', {file: relative});
  let current = base;
  for (const part of ['', ...path.relative(base, target).split(path.sep).filter(Boolean)]) {
    if (part) current = path.join(current, part);
    let stat;
    try { stat = fs.lstatSync(current); } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') throw issue('MISSING_FILE', 'Local file does not exist', {file: relative});
      throw error;
    }
    if (stat.isSymbolicLink()) throw issue('SYMLINK_PATH', 'Symbolic links are not accepted', {file: relative});
  }
  const stat = fs.statSync(target);
  if (!stat.isFile()) throw issue('NOT_A_FILE', 'Reference must identify a file', {file: relative});
  if (!inside(fs.realpathSync(base), fs.realpathSync(target))) throw issue('ESCAPED_PATH', 'Real path escapes the explicit root', {file: relative});
  if (stat.size > maxBytes) throw issue('FILE_LIMIT', 'File exceeds the per-file audit bound', {file: relative});
  return target;
}

function xmlText(text) {
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#(?:x[\da-fA-F]+|\d+);)/.test(text)) throw issue('UNSAFE_XML_ENTITY', 'Bare or unsupported XML entity');
  return text.replace(/&([^;]+);/g, (_, entity) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    if (/^#(?:x[\da-f]+|\d+)$/i.test(entity)) {
      const number = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      if (number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff)) return String.fromCodePoint(number);
    }
    throw issue('UNSAFE_XML_ENTITY', 'Unsupported XML entity');
  });
}

// A bounded XML reader, deliberately rejecting DTDs, entities and malformed markup.
// It keeps element scopes so internal gradients do not create false file cycles.
function parseSvg(source) {
  const document = {tag: '#document', attrs: {}, children: [], start: 0, end: source.length};
  const stack = [document], ids = new Map(), elements = [];
  const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<\/?(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g;
  let consumed = 0;
  for (const match of source.matchAll(tokens)) {
    if (match.index !== consumed) throw issue('MALFORMED_SVG', 'Unparsed XML markup');
    consumed += match[0].length;
    const token = match[0], parent = stack.at(-1);
    if (token.startsWith('<!--')) continue;
    if (token.startsWith('<?')) {
      if (!/^<\?xml\s/.test(token)) throw issue('UNSAFE_XML_DECLARATION', 'SVG processing instructions are forbidden');
      continue;
    }
    if (token.startsWith('<![CDATA[')) { parent.children.push({text: token.slice(9, -3)}); continue; }
    if (token.startsWith('<!')) throw issue('UNSAFE_XML_DECLARATION', 'DTD and entity declarations are forbidden');
    if (!token.startsWith('<')) { parent.children.push({text: xmlText(token)}); continue; }
    if (token.startsWith('</')) {
      const name = token.slice(2, -1).trim();
      if (stack.length < 2 || stack.at(-1).name !== name) throw issue('MALFORMED_SVG', 'Unbalanced XML closing tag');
      stack.pop().end = consumed; continue;
    }
    const opening = /^<([\w:.-]+)([\s\S]*?)(\/?)>$/.exec(token);
    if (!opening) throw issue('MALFORMED_SVG', 'Invalid XML opening tag');
    const [, name, rawAttrs, selfClosing] = opening, attrs = {};
    let remaining = rawAttrs;
    while (remaining.trim()) {
      const attr = /^\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(remaining);
      if (!attr || Object.hasOwn(attrs, attr[1])) throw issue('MALFORMED_SVG', 'Unquoted or duplicate XML attribute');
      if ((attr[2] ?? attr[3]).includes('<')) throw issue('MALFORMED_SVG', 'Attribute contains an unescaped opening bracket');
      attrs[attr[1]] = xmlText(attr[2] ?? attr[3]); remaining = remaining.slice(attr[0].length);
    }
    const node = {name, tag: name.split(':').at(-1).toLowerCase(), attrs, children: [], start: match.index, end: consumed};
    parent.children.push(node); elements.push(node);
    if (attrs.id) { const group = ids.get(attrs.id) || []; group.push(node); ids.set(attrs.id, group); }
    if (!selfClosing) stack.push(node);
    if (stack.length > 128 || elements.length > 100000) throw issue('SVG_PARSE_LIMIT', 'SVG nesting or element bound exceeded');
  }
  if (consumed !== source.length || stack.length !== 1 || document.children.filter(node => node.tag).length !== 1 || document.children.find(node => node.tag)?.tag !== 'svg') throw issue('MALFORMED_SVG', 'Expected one balanced SVG root');
  return {document, ids, elements};
}

const allText = node => node.text ?? node.children.map(allText).join('');
const descendants = node => node.tag ? [node, ...node.children.flatMap(descendants)] : [];
const urls = value => [...value.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)].map(match => match[1] ?? match[2] ?? match[3]);

function svgSafety(parsed, file) {
  const issues = [], reviews = [];
  for (const [id, nodes] of parsed.ids) if (nodes.length > 1) issues.push(issue('DUPLICATE_ID', 'Duplicate SVG ID', {file, fragment: id}));
  for (const node of parsed.elements) {
    if (['script', 'foreignobject'].includes(node.tag)) issues.push(issue('UNSAFE_SVG_ELEMENT', 'Executable SVG content is forbidden', {file, element: node.name}));
    for (const [name, value] of Object.entries(node.attrs)) {
      if (/^on/i.test(name) || name === 'xml:base') issues.push(issue('UNSAFE_SVG_ATTRIBUTE', 'Event handlers and XML base overrides are forbidden', {file, attribute: name}));
      if (['style', 'fill', 'stroke', 'filter', 'mask', 'clip-path', 'marker-start', 'marker-mid', 'marker-end', 'cursor'].includes(name) && /\\|@import|expression\s*\(|-moz-binding/i.test(value)) issues.push(issue('UNSAFE_SVG_STYLE', 'Escaped or executable SVG style values are forbidden', {file, attribute: name}));
      const refs = ['href', 'src'].includes(name.split(':').at(-1)) ? [value] : urls(value);
      for (const ref of refs) try { localName(ref, file); } catch (error) { issues.push({...error, file, attribute: name}); }
    }
    if (node.tag === 'style') {
      const text = allText(node);
      if (/@import|expression\s*\(|-moz-binding|\\/i.test(text)) issues.push(issue('UNSAFE_SVG_STYLE', 'SVG stylesheet imports, escapes and executable expressions are forbidden', {file}));
      for (const ref of urls(text)) try { localName(ref, file); } catch (error) { issues.push({...error, file}); }
    }
    if (['text', 'tspan', 'textpath'].includes(node.tag)) {
      const text = allText(node).trim();
      const vietnamese = [...text].some(char => /\p{M}/u.test(char) || char.codePointAt(0) > 127 && /\p{Script=Latin}/u.test(char));
      if (vietnamese) issues.push(issue('VIETNAMESE_SVG_TEXT', 'Non-ASCII Latin letters or combining marks occur in SVG text', {file, text}));
      else if (/[a-z]/i.test(text)) reviews.push(issue('ASCII_SVG_TEXT_REVIEW', 'ASCII SVG words require owner review', {file, text, status: 'REVIEW'}));
    }
  }
  return {issues, reviews};
}

function fileInfo(root, file, cache = new Map()) {
  if (cache.has(file)) return cache.get(file);
  const target = safeFile(root, file), bytes = fs.readFileSync(target);
  const info = {file, bytes: bytes.length, sha256: digest(bytes), source: null, parsed: null, issues: [], reviews: []};
  if (path.extname(file).toLowerCase() === '.svg') {
    info.source = bytes.toString('utf8'); info.parsed = parseSvg(info.source);
    Object.assign(info, svgSafety(info.parsed, file));
  }
  cache.set(file, info); return info;
}

/** Synchronous, offline local-reference check. Requested keys precede any href.
 * context: root, from, expectedFile/expectedSymbol, d1Glyphs, iconNames, aliases,
 * d2Icons. No data-URL trust flag exists; world image provenance is measured below.
 */
export function checkV2IconReference(reference, context = {}) {
  const input = typeof reference === 'string' ? {href: reference} : {...reference};
  const result = {ok: false, status: 'GAP', requestedKey: input.key ?? null, reference: input.href ?? null, resolved: null, dependencies: [], issues: [], reviews: []};
  try {
    if (!context.root) throw issue('MISSING_ROOT', 'An explicit source or artifact root is required');
    const root = path.resolve(context.root), cache = context.cache || new Map();
    let href = input.href, expectedFile = context.expectedFile, expectedSymbol = context.expectedSymbol;
    if (input.route === 'kit' || input.route === 'ui3') {
      const ui3 = input.route === 'ui3' || typeof input.key === 'string' && input.key.startsWith('u3:');
      if (ui3) {
        const key = typeof input.key === 'string' ? input.key.replace(/^u3:/, '') : null, name = Object.hasOwn(context.aliases || {}, key) ? context.aliases[key] : key;
        if (typeof key !== 'string' || !/^[a-z][a-z-]*$/.test(key) || !context.iconNames?.includes(name)) {
          result.fallbackRejected = input.route === 'kit' ? 'd1-app-viec-lam' : null;
          throw issue('INVALID_KIT_KEY', 'Requested UI3 key is not in the real alias/name catalog', {key: input.key});
        }
        expectedFile = UI3; expectedSymbol = 'u3-' + name;
      } else {
        if (!context.d1Glyphs?.includes(input.key)) { result.fallbackRejected = 'd1-app-viec-lam'; throw issue('INVALID_KIT_KEY', 'Requested D1 key would be hidden by safeGlyph', {key: input.key}); }
        expectedFile = D1; expectedSymbol = input.key;
      }
      href ??= `${expectedFile}#${expectedSymbol}`;
    } else if (input.route === 'world') {
      const row = context.d2Icons?.find(row => row.id === input.key);
      if (!row) { result.fallbackRejected = 'tr-lich-gio'; throw issue('INVALID_WORLD_KEY', 'Requested world key would be hidden by element() fallback', {key: input.key}); }
      expectedFile = D2; expectedSymbol = row.symbol; href ??= `${D2}#${row.symbol}`;
    } else if (input.route === 'so') {
      expectedFile = D2; expectedSymbol = 'd2-' + input.key; href ??= `${D2}#${expectedSymbol}`;
    }
    result.reference = href;
    const resolved = localName(href, context.from);
    if (expectedFile && resolved.file !== localName(expectedFile).file) throw issue('WRONG_SPRITE', 'Fragment points to a different sprite than its consumer uses', {file: resolved.file, expectedFile});
    if (expectedSymbol && resolved.fragment !== expectedSymbol) throw issue('WRONG_SYMBOL', 'Fragment differs from the producer symbol identity', {fragment: resolved.fragment, expectedSymbol});
    let traversed = 0;
    const maxDepth = Math.min(context.maxDepth ?? 16, 32), maxReferences = Math.min(context.maxReferences ?? 256, 4096);
    function visit(ref, ancestry, requireSymbol) {
      if (ancestry.length > maxDepth || ++traversed > maxReferences) throw issue('SVG_REFERENCE_LIMIT', 'Nested SVG reference bound exceeded', ref);
      const key = ref.file + '#' + (ref.fragment || '');
      if (ancestry.includes(key)) throw issue('SVG_REFERENCE_CYCLE', 'Cyclic local SVG reference', {...ref, chain: [...ancestry, key]});
      const info = fileInfo(root, ref.file, cache);
      result.issues.push(...info.issues); result.reviews.push(...info.reviews);
      const identity = {file: ref.file, fragment: ref.fragment, bytes: info.bytes, sha256: info.sha256, symbol: null};
      let scope = info.parsed?.document.children.find(node => node.tag);
      if (ref.fragment) {
        const matches = info.parsed?.ids.get(ref.fragment) || [];
        if (matches.length === 0) throw issue('MISSING_SYMBOL', 'Fragment ID is absent in the referenced file', ref);
        if (matches.length !== 1) throw issue('DUPLICATE_ID', 'Fragment ID is ambiguous', ref);
        scope = matches[0];
        if (requireSymbol && scope.tag !== 'symbol') throw issue('NOT_A_SYMBOL', 'Icon fragment must identify a symbol element', ref);
        const markup = info.source.slice(scope.start, scope.end);
        identity.symbol = {id: ref.fragment, element: scope.tag, bytes: Buffer.byteLength(markup), sha256: digest(markup)};
      }
      if (ancestry.length === 0) result.resolved = identity;
      else result.dependencies.push(identity);
      if (scope) for (const node of descendants(scope)) {
        const refs = Object.entries(node.attrs).flatMap(([name, value]) => ['href', 'src'].includes(name.split(':').at(-1)) ? [value] : urls(value));
        if (node.tag === 'style') refs.push(...urls(allText(node)));
        for (const href of refs) {
          const next = localName(href, ref.file);
          visit(next, [...ancestry, key], false);
        }
      }
      return identity;
    }
    visit(resolved, [], context.requireSymbol ?? !!resolved.fragment);
    result.issues = uniqueIssues(result.issues); result.reviews = uniqueIssues(result.reviews);
    result.ok = result.issues.length === 0; result.status = result.ok ? 'AVAILABLE_ART' : 'GAP';
  } catch (error) {
    if (!error.code || error instanceof Error) {
      if (error.code && ['ENOENT', 'ENOTDIR'].includes(error.code)) result.issues.push(issue('MISSING_FILE', 'Local file does not exist'));
      else if (error instanceof Error) throw error;
      else result.issues.push(issue('REFERENCE_ERROR', String(error)));
    } else result.issues.push(error);
  }
  result.issues = uniqueIssues(result.issues);
  return result;
}

const uniqueIssues = rows => [...new Map(rows.map(row => [JSON.stringify(row), row])).values()];

function walkFiles(root, relative = '', limit = 25000) {
  const files = [];
  function walk(folder) {
    const absolute = path.join(root, folder);
    if (!fs.existsSync(absolute)) return;
    if (fs.lstatSync(absolute).isSymbolicLink()) throw issue('SYMLINK_PATH', 'Directory traversal encountered a symlink', {file: folder});
    for (const entry of fs.readdirSync(absolute, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const name = folder ? folder + '/' + entry.name : entry.name;
      if (entry.isSymbolicLink()) throw issue('SYMLINK_PATH', 'Directory traversal encountered a symlink', {file: name});
      if (entry.isDirectory()) walk(name);
      else if (entry.isFile()) files.push(name);
      else throw issue('UNSAFE_FILE_TYPE', 'Only regular files and directories are accepted', {file: name});
      if (files.length > limit) throw issue('TREE_LIMIT', 'File tree exceeds the audit bound');
    }
  }
  walk(relative); return files;
}

function ownedOutput(out, source, artifact) {
  if (!out) throw Error('An owned --out directory is required');
  const target = path.resolve(out);
  if (inside(source, target) || artifact && (inside(artifact, target) || inside(target, artifact)) || inside(target, source)) throw Error('Output must be separate from source and artifact');
  let ancestor = target;
  while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
  const realTarget = path.join(fs.realpathSync(ancestor), path.relative(ancestor, target));
  const realSource = fs.realpathSync(source), realArtifact = artifact && fs.existsSync(artifact) ? fs.realpathSync(artifact) : artifact;
  if (inside(realSource, realTarget) || inside(realTarget, realSource) || realArtifact && (inside(realArtifact, realTarget) || inside(realTarget, realArtifact))) throw Error('Output resolves into source or artifact');
  fs.mkdirSync(target, {recursive: true});
  if (fs.lstatSync(target).isSymbolicLink()) throw Error('Output directory cannot be a symlink');
  const marker = path.join(target, '.v2-icon-closure-owned');
  for (const entry of fs.readdirSync(target, {withFileTypes: true})) if (entry.isSymbolicLink()) throw Error('Owned output contains a symlink');
  if (fs.existsSync(marker) && fs.lstatSync(marker).isSymbolicLink()) throw Error('Output marker cannot be a symlink');
  if (fs.readdirSync(target).length && (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== V2_ICON_CLOSURE_VERSION + '\n')) throw Error('Refusing a nonempty output directory without the audit ownership marker');
  fs.writeFileSync(marker, V2_ICON_CLOSURE_VERSION + '\n'); return target;
}

function outputWrite(out, name, value) {
  const file = path.join(out, name);
  if (!inside(out, file) || fs.existsSync(file) && fs.lstatSync(file).isSymbolicLink()) throw Error('Unsafe output file');
  fs.writeFileSync(file, value);
}
const jsonWrite = (out, name, value) => outputWrite(out, name, JSON.stringify(value, null, 2) + '\n');
const globRegex = glob => new RegExp('^' + glob.split('**/').map(part => part.split('*').map(text => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('(?:.*/)?') + '$');

/** Audits source bytes and their real pure kit/catalog producers. No build runs.
 * Missing inputs are explicit gaps; unexpected IO/import failures remain failures.
 */
export async function auditV2IconClosure(options = {}) {
  if (!options.source) throw Error('--source is required');
  const source = path.resolve(options.source), artifactRoot = options.artifact ? path.resolve(options.artifact) : null;
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory() || fs.lstatSync(source).isSymbolicLink()) throw Error('Source must be an existing regular directory');
  const out = ownedOutput(options.out, source, artifactRoot), cache = new Map(), identities = new Map();
  const report = {
    schema: V2_ICON_CLOSURE_VERSION, status: 'RUNNING', generatedAt: new Date().toISOString(),
    identities: {tool: {file: 'tools/qa/v2_icon_closure.mjs', sha256: digest(fs.readFileSync(fileURLToPath(import.meta.url)))}, source: {root: source, kind: 'EXPORT', sourceSha: null}, files: [], packet: {status: 'UNMEASURED', sourceSha: null, mismatches: null}},
    counts: {}, inventory: [], consumerCoverage: [], sharedSymbols: [], gaps: [], reviews: [],
    browser: {status: 'UNMEASURED', launches: null, contexts: null, pageErrors: null, httpFailures: null, requestFailures: null, dom: null, reason: '--browser was not requested'},
    artifact: {status: 'UNMEASURED', root: artifactRoot, errors: null, checks: null, treeSha256: null, receipt: null, receiptStatus: 'UNMEASURED', gaps: null, reason: artifactRoot ? 'Supplied artifact has not been inspected' : 'No optional internal artifact supplied'},
    limitations: ['Consumer DOM evidence covers representative fixture states, not a full game boot.', 'No GPU, performance, visual parity or Gate B approval is claimed.', 'Historical catalog provenance is retained as metadata; current proof uses measured file hashes.'],
  };
  const addGap = (code, message, extra = {}) => report.gaps.push({status: 'GAP', code, message, ...extra});
  function read(file, optional = false) {
    try {
      const target = safeFile(source, file), bytes = fs.readFileSync(target);
      identities.set(file, {file, bytes: bytes.length, sha256: digest(bytes)});
      return bytes.toString('utf8');
    } catch (error) {
      if (!optional) addGap(error.code || 'SOURCE_READ_FAILED', error.message || 'Source input unavailable', {owner: 'source-packet', producer: {path: file}});
      return null;
    }
  }
  function data(file, optional = false) {
    const text = read(file, optional);
    if (text === null) return null;
    try { return JSON.parse(text); } catch { addGap('INVALID_JSON', 'Producer JSON cannot be parsed', {owner: 'source-packet', producer: {path: file}}); return null; }
  }
  function anchor(file, needle, pointer = null) {
    const text = read(file, true);
    return {path: file, line: text === null ? null : lineOf(text, needle), pointer, sha256: identities.get(file)?.sha256 ?? null, bytes: identities.get(file)?.bytes ?? null};
  }
  async function moduleAt(file) {
    const visited = new Set();
    function validate(name) {
      if (visited.has(name)) return; visited.add(name);
      const text = read(name);
      if (text === null) throw Error('Missing module ' + name);
      const imports = [...text.matchAll(/^\s*(?:import|export)\s+(?:(?:[^'";\n]+)\s+from\s*)?['"]([^'"]+)['"]/gm)];
      for (const match of imports) {
        if (!match[1].startsWith('.') || /[%\\?#]/.test(match[1])) throw Error('Nonlocal or encoded module dependency: ' + name);
        // Static module imports may use parent components, but must stay in root.
        const target = slash(path.relative(source, path.resolve(source, path.posix.dirname(name), match[1])));
        if (target.startsWith('../') || path.isAbsolute(target)) throw Error('Module dependency escapes source: ' + name);
        safeFile(source, target); validate(target);
      }
    }
    try { validate(file); return await import(pathToFileURL(safeFile(source, file)).href); }
    catch (error) { addGap('SOURCE_MODULE_FAILED', error.message, {owner: 'source-packet', consumer: {path: file, line: 1}}); return null; }
  }
  const kitModule = await moduleAt('js/ui/v2kit.js');
  const uiCatalog = await moduleAt('js/ui3/icon-catalog.js');
  const uiModule = await moduleAt('js/ui3/icon.js');
  const d2 = data('assets/v2/d2-icons.json') || {icons: []};
  const routeContext = {root: source, cache, d1Glyphs: kitModule?.D1_GLYPHS ?? [], iconNames: uiCatalog?.ICON_NAMES ?? [], aliases: uiCatalog?.ICON_ALIASES ?? {}, d2Icons: d2.icons ?? []};
  function record({subsystem, key, producer, consumer, route, href, classification = 'ICON', owner = subsystem, expectedFile, expectedSymbol, gap, note, composedFrom = []}) {
    const check = href || route ? checkV2IconReference({key, route, href}, {...routeContext, expectedFile, expectedSymbol}) : null;
    const row = {id: 'ref-' + report.inventory.length, subsystem, owner, requestedKey: String(key), producer, consumer, classification, status: gap || check && !check.ok ? 'GAP' : 'AVAILABLE_ART', check, ...(note ? {note} : {}), ...(composedFrom.length ? {composedFrom} : {})};
    if (check) {
      for (const error of check.issues) addGap(error.code, error.message, {owner, inventoryId: row.id, requestedKey: key, producer, consumer, reference: check.reference, detail: error});
      report.reviews.push(...check.reviews);
    }
    if (gap) addGap(gap.code, gap.message, {owner, inventoryId: row.id, requestedKey: key, producer, consumer});
    report.inventory.push(row); return row;
  }
  const kitText = read('js/ui/v2kit.js', true) || '';
  const kitConsumer = anchor('js/ui/v2kit.js', 'const glyph=');
  for (const key of routeContext.d1Glyphs) record({subsystem: 'd1', key, route: 'kit', producer: anchor('js/ui/v2kit.js', 'export const D1_GLYPHS', '/D1_GLYPHS/' + routeContext.d1Glyphs.indexOf(key)), consumer: kitConsumer});
  for (const key of routeContext.iconNames) record({subsystem: 'ui3', key, route: 'ui3', producer: anchor('js/ui3/icon-catalog.js', 'ICON_NAMES', '/ICON_NAMES/' + routeContext.iconNames.indexOf(key)), consumer: anchor('js/ui3/icon.js', 'use.setAttribute')});
  for (const [key, name] of Object.entries(routeContext.aliases)) {
    let actual;
    try { actual = uiModule?.resolveIconName(key); } catch (error) { addGap('UI3_ALIAS_FAILED', error.message, {owner: 'UI3', requestedKey: key}); }
    record({subsystem: 'ui3-alias', key, route: 'ui3', producer: anchor('js/ui3/icon-catalog.js', 'ICON_ALIASES', '/ICON_ALIASES/' + key), consumer: anchor('js/ui3/icon.js', 'export function resolveIconName'), note: `Alias resolves to ${actual ?? name}`});
  }
  // Literal requests and evaluated models are audited before safeGlyph catches.
  for (const match of kitText.matchAll(/['"]((?:d1-|u3:)[a-z][a-z0-9:-]*[a-z0-9])['"]/g)) {
    record({subsystem: 'kit-request', key: match[1], route: 'kit', producer: anchor('js/ui/v2kit.js', match[0]), consumer: anchor('js/ui/v2kit.js', 'const safeGlyph=')});
  }
  const tables = {};
  for (const name of ['jobs', 'needs', 'events', 'gifts', 'ranks', 'economy']) tables[name] = data(`content/v2/${name}.json`);
  function modelGlyphs(value, pointer, name, state) {
    if (!value || typeof value !== 'object') return;
    for (const [field, child] of Object.entries(value)) {
      if (/(?:^glyph$|Glyph$)/.test(field) && typeof child === 'string') record({subsystem: 'kit-model', key: child, route: 'kit', producer: anchor('js/ui/v2kit.js', `export const ${name}Model`, `${name}Model/${state}${pointer}/${field}`), consumer: anchor('js/ui/v2kit.js', 'const safeGlyph=')});
      else if (child && typeof child === 'object') modelGlyphs(child, pointer + '/' + field, name, state);
    }
  }
  for (const component of kitModule?.KIT_COMPONENTS ?? []) for (const state of component.states) {
    try { modelGlyphs(kitModule[component.name + 'Model']?.({state}, {tables, lang: 'en', tier: 0}), '', component.name, state); }
    catch (error) { addGap('KIT_MODEL_FAILED', error.message, {owner: 'G14', requestedKey: component.name + '/' + state}); }
  }
  if (read('js/v2/phone/kit.js', true) !== null) {
    const phone = await moduleAt('js/v2/phone/kit.js');
    for (const row of phone?.I1_PHONE_KIT_APPS ?? []) record({subsystem: 'phone', key: row.glyph, route: 'kit', producer: anchor('js/v2/phone/kit.js', row.id, '/I1_PHONE_KIT_APPS/' + row.id), consumer: anchor('js/v2/phone/lifecycle.js', 'header.prepend(phone.glyph'), owner: 'I1'});
  }
  if (d2.sprite) record({subsystem: 'd2-sprite', key: d2.sprite, href: d2.sprite, expectedFile: D2, producer: anchor('assets/v2/d2-icons.json', '"sprite"', '/sprite'), consumer: anchor('js/v2/world.js', "const sprite = new URL('../../assets/v2/d2-icons.svg'"), owner: 'D2'});
  const d2Ids = new Set();
  for (const [i, row] of (d2.icons ?? []).entries()) {
    if (d2Ids.has(row.id)) addGap('DUPLICATE_D2_KEY', 'World Map would overwrite a duplicate requested key', {owner: 'D2', requestedKey: row.id, producer: anchor('assets/v2/d2-icons.json', '"' + row.id + '"', `/icons/${i}`)});
    d2Ids.add(row.id);
    record({subsystem: 'd2', key: row.id, href: row.file, route: 'world', expectedFile: D2, expectedSymbol: row.symbol, producer: anchor('assets/v2/d2-icons.json', '"' + row.id + '"', `/icons/${i}/file`), consumer: anchor('js/v2/world.js', 'function resolve(id)'), owner: row.usedBy?.join('/') || 'D2', gap: typeof row.file === 'string' && row.file ? null : {code: 'MISSING_D2_FILE', message: 'D2 catalog row omits its authored file reference'}});
  }
  const shared = new Map();
  for (const row of d2.icons ?? []) { const keys = shared.get(row.symbol) || []; keys.push(row.id); shared.set(row.symbol, keys); }
  report.sharedSymbols = [...shared].filter(([, keys]) => keys.length > 1).map(([symbol, keys]) => ({status: 'SHARED_SYMBOL', file: D2, symbol, keys}));
  for (const [i, row] of (tables.jobs?.rows ?? []).entries()) {
    const glyph = kitModule?.OfferCardModel?.({title: row.name?.en}, {tables, lang: 'en'})?.glyph;
    record({subsystem: 'jobs', key: glyph ?? 'unmeasured', route: glyph ? 'kit' : null, producer: anchor('content/v2/jobs.json', '"' + row.id + '"', `/rows/${i}`), consumer: anchor('js/phone/jobs4.js', "card('OfferCard'"), owner: 'G2/G14', note: `Job ${row.id} uses the actual generic OfferCard model; no per-job glyph is invented.`, gap: glyph ? null : {code: 'JOB_CONSUMER_UNMEASURED', message: 'Real OfferCard model could not be evaluated'}});
  }
  const eventText = read('js/v2/street_events.js', true) || '';
  const eventObject = /eventIcon\s*=\s*type\s*=>\s*\(\{([^}]+)\}/.exec(eventText)?.[1] || '';
  const eventMap = Object.fromEntries([...eventObject.matchAll(/([\w]+)\s*:\s*['"]([^'"]+)['"]/g)].map(match => [match[1], match[2]]));
  for (const [i, row] of (tables.events?.rows ?? []).entries()) {
    const key = eventMap[row.id];
    record({subsystem: 'events', key: key ?? row.id, route: key ? 'world' : null, producer: anchor('content/v2/events.json', '"' + row.id + '"', `/rows/${i}`), consumer: anchor('js/v2/street_events.js', 'ctx.icons?.element?.(p.icon)'), owner: eventText ? 'G15' : 'source-packet/G15', gap: key ? null : {code: eventText ? 'EVENT_ICON_FALLBACK' : 'EVENT_CONSUMER_UNMEASURED', message: eventText ? 'Event type has no explicit consumer mapping; tr-lich-gio is not closure' : 'The source export omits street_events.js; the event consumer cannot be measured from this packet'}});
  }
  const needText = read('js/v2/needs_hud.js', true) || '';
  const stats = /for\s*\(const stat of \[([^\]]+)\]/.exec(needText)?.[1].match(/['"]([^'"]+)['"]/g)?.map(value => value.slice(1, -1)) || [];
  for (const stat of stats) record({subsystem: 'needs', key: stat, producer: anchor('content/v2/needs.json', '"max"', '/max'), consumer: anchor('js/v2/needs_hud.js', "const ring = doc.createElement('div')"), owner: 'G14/I1/needs', classification: 'CSS_CONTROL_WITHOUT_ICON', gap: {code: 'NEEDS_ICON_NOT_INSTALLED', message: 'Needs consumer renders a CSS progress ring without an installed SVG icon; catalog art alone does not close it'}});
  if (tables.needs && !stats.length) addGap('NEEDS_CONSUMER_UNMEASURED', 'Needs consumer stat loop could not be derived', {owner: 'G14/I1/needs'});
  const contactText = read('js/phone/npc_contacts.js', true) || '';
  const giftUnavailable = /Gifts are not available yet|Tặng quà chưa khả dụng/.test(contactText);
  for (const [i, gift] of (tables.gifts?.items ?? []).entries()) record({subsystem: 'gifts', key: gift.glyph, route: 'ui3', producer: anchor('content/v2/gifts.json', '"' + gift.id + '"', `/items/${i}/glyph`), consumer: anchor('js/phone/npc_contacts.js', "const giftRow=row('gift'"), owner: 'NPC80/I1', gap: {code: giftUnavailable ? 'GIFT_ACTION_UNAVAILABLE' : 'GIFT_CONSUMER_UNMEASURED', message: giftUnavailable ? 'Gift catalog glyph exists; the real contacts consumer says gift delivery is unavailable' : 'No installed gift action was proven'}, note: gift.id});

  const soInputs = {};
  for (const [key, file] of Object.entries({index: 'so_index', rows16: 'so16/rows', overlay: 'so16/overlay', missions: 'so16/missions_src', kites: 'so16/kites_extra', art: 'so16/art', layout: 'so16/layout', frames: 'so16/frames', rewards: 'so16/rewards'})) soInputs[key] = data('content/v2/' + file + '.json');
  let catalog = null;
  if (Object.values(soInputs).every(Boolean)) {
    const producer = await moduleAt('js/shared/v2/so16/catalog.js');
    try {
      catalog = producer?.buildSoCatalog({...soInputs, art: {...soInputs.art, layout: soInputs.layout, frames: soInputs.frames, rewards: soInputs.rewards}});
      if (!Array.isArray(catalog?.rows)) throw Error(catalog?.code || 'Real Sổ catalog returned no rows');
    } catch (error) { addGap('SO_CATALOG_FAILED', error.message, {owner: 'G16', consumer: anchor('js/shared/v2/so16/catalog.js', 'export const buildSoCatalog')}); }
  }
  for (const row of catalog?.rows ?? []) {
    const artIndex = soInputs.art.rows.findIndex(item => item.soId === row.id), missionIndex = soInputs.missions.missions.findIndex(item => item.id === row.id), kiteIndex = soInputs.kites.rows.findIndex(item => item.id === row.id);
    let subjectIndex = -1;
    if (missionIndex >= 0) {
      const subject = soInputs.missions.missions[missionIndex].subject;
      const subjectId = subject.kind === 'cong_trinh' ? 'so.cong_trinh.' + subject.ref : subject.kind === 'checkin' ? 'so.photos.checkin_' + subject.ref : Object.keys(soInputs.rows16.places).find(id => soInputs.rows16.places[id].kind === 'landmark' && soInputs.rows16.places[id].ref === subject.ref);
      subjectIndex = soInputs.art.rows.findIndex(item => item.soId === subjectId);
    }
    const composedFrom = [anchor('js/shared/v2/so16/catalog.js', 'export const buildSoCatalog')];
    if (missionIndex >= 0) composedFrom.push(anchor('content/v2/so16/missions_src.json', '"' + row.id + '"', `/missions/${missionIndex}/subject`));
    if (kiteIndex >= 0) composedFrom.push(anchor('content/v2/so16/kites_extra.json', '"' + row.id + '"', `/rows/${kiteIndex}/id`));
    const producerFor = field => {
      if (artIndex >= 0) return anchor('content/v2/so16/art.json', '"' + row.id + '"', `/rows/${artIndex}/art/${field}`);
      if (missionIndex >= 0 && field === 'overlay') return anchor('content/v2/so16/art.json', '"mission"', '/derived/mission/overlay');
      if (missionIndex >= 0 && subjectIndex >= 0) return anchor('content/v2/so16/art.json', '"' + soInputs.art.rows[subjectIndex].soId + '"', `/rows/${subjectIndex}/art/${field}`);
      if (kiteIndex >= 0 && field === 'icon') return anchor('content/v2/so16/kites_extra.json', '"' + row.id + '"', `/rows/${kiteIndex}/id`);
      return anchor('content/v2/so16/art.json', '"kite"', '/derived/kite/' + field);
    };
    for (const field of ['tile', 'plate', 'plateFile', 'overlay', 'overlayTile']) if (row.art?.[field]) record({subsystem: 'so', key: row.id + '/' + field, href: row.art[field], producer: producerFor(field), composedFrom, consumer: anchor('js/v2/so_view.js', field.startsWith('overlay') ? 'const over=detail?' : 'const file=detail?'), owner: 'G16/D6', classification: 'NON_ICON_ASSET'});
    if (row.art?.icon) record({subsystem: 'so', key: row.art.icon, route: 'so', producer: producerFor('icon'), composedFrom, consumer: anchor('js/v2/so_view.js', "d2Use(document,'d2-'+name)"), owner: 'G16/D2', note: row.id + ': so_view constructs the fragment without its own existence check; extra kite names are composed by the real catalog from the recorded ID'});
    if (row.fallbackIcon) addGap('SO_ART_FALLBACK', 'Composed Sổ row retains an artwork fallback', {owner: 'G16/D2', requestedKey: row.id, producer: producerFor('icon')});
    if (row.art?.filter) record({subsystem: 'so', key: row.id + '/filter', producer: producerFor('filter'), composedFrom, consumer: anchor('js/v2/so_view.js', "a.filter==='sepia'"), classification: 'CSS_STYLE', note: row.art.filter});
  }
  function layoutFiles(value, pointer = '') {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      const next = pointer + '/' + key;
      const fileField = key === 'file' || pointer.split('/').includes('files');
      const assetPath = typeof child === 'string' && /^(?:\/?assets\/|[a-z]+:|\/\/|\.{1,2}\/|%)/i.test(child);
      if (typeof child === 'string' && (fileField || assetPath && /\.(?:svg|png|jpe?g|webp)(?:[?#].*)?$/i.test(child))) record({subsystem: 'so-layout', key: next, href: child, producer: anchor('content/v2/so16/layout.json', '"' + key + '"', next), consumer: anchor('js/v2/so_view.js', 'catalog.pages.layout.layouts.header.files'), owner: 'G16/D6', classification: 'NON_ICON_ASSET'});
      else if (child && typeof child === 'object') layoutFiles(child, next);
    }
  }
  layoutFiles(soInputs.layout);
  for (const [key, frame] of Object.entries(soInputs.frames?.frames ?? {})) record({subsystem: 'so-frames', key, href: frame.file, producer: anchor('content/v2/so16/frames.json', '"' + key + '"', '/frames/' + key + '/file'), consumer: anchor('js/v2/so_view.js', 'export function frameStyle'), owner: 'G16/D6', classification: 'CSS_BORDER_IMAGE'});
  for (const [i, reward] of (soInputs.rewards?.rules ?? []).entries()) {
    const frame = reward.type === 'frame' ? soInputs.frames?.frames?.[reward.id] : null;
    record({subsystem: 'so-rewards', key: reward.id, href: frame?.file, producer: anchor('content/v2/so16/rewards.json', '"' + reward.id + '"', `/rules/${i}`), consumer: anchor('js/v2/so_view.js', reward.type === 'title' ? 'for(const id of earned.titles)' : 'export function frameStyle'), owner: 'G16', classification: reward.type === 'title' ? 'HTML_TEXT_REWARD' : 'CSS_BORDER_IMAGE', gap: reward.type === 'frame' && !frame ? {code: 'MISSING_REWARD_FRAME', message: 'Reward names a nonexistent frame'} : null});
  }
  for (const [i, print] of (soInputs.rewards?.prints ?? []).entries()) record({subsystem: 'so-reward-prints', key: print.id, href: print.art, producer: anchor('content/v2/so16/rewards.json', '"' + print.id + '"', `/prints/${i}/art`), consumer: anchor('js/v2/so_view.js', 'if(print)node'), owner: 'G16/G7/G8', classification: 'NON_ICON_ASSET', note: 'Print art is available; the journal presents a textual reward receipt, not an installed wall-frame action.'});

  // Inspect every v2 SVG selected by the internal includes, including D4 digits.
  const internal = data('tools/v2/i1_internal_manifest.json');
  let sourceAssets = [];
  try { sourceAssets = walkFiles(source, 'assets/v2'); } catch (error) { addGap(error.code || 'SOURCE_TREE_FAILED', error.message, {owner: 'source-packet'}); }
  for (const file of sourceAssets.filter(file => file.endsWith('.svg'))) {
    const check = checkV2IconReference(file, {root: source, cache});
    for (const error of check.issues) addGap(error.code, error.message, {owner: file.includes('/d6/') ? 'D6' : 'v2-art', producer: {path: file}, detail: error});
    report.reviews.push(...check.reviews);
  }
  const spriteSymbols = cache.get(D2)?.parsed?.elements.filter(node => node.tag === 'symbol');
  report.counts = {d1Glyphs: routeContext.d1Glyphs.length, ui3Names: routeContext.iconNames.length, ui3Aliases: Object.keys(routeContext.aliases).length, d2Rows: (d2.icons ?? []).length, d2Symbols: spriteSymbols?.length ?? null, distinctCatalogSymbols: shared.size, jobs: tables.jobs?.rows?.length ?? null, needs: stats.length || null, events: tables.events?.rows?.length ?? null, gifts: tables.gifts?.items?.length ?? null, soRows: catalog?.rows?.length ?? null, rewardPrints: soInputs.rewards?.prints?.length ?? null, sourceSvgFiles: sourceAssets.filter(file => file.endsWith('.svg')).length};
  report.consumerCoverage = [...new Set(report.inventory.map(row => row.subsystem))].map(subsystem => ({subsystem, staticRecords: report.inventory.filter(row => row.subsystem === subsystem).length, availableArt: report.inventory.filter(row => row.subsystem === subsystem && row.check?.ok).length, gaps: report.inventory.filter(row => row.subsystem === subsystem && row.status === 'GAP').length, browserRecords: null, status: 'STATIC_ONLY'}));

  if (artifactRoot && fs.existsSync(artifactRoot)) report.artifact = auditArtifact(artifactRoot, source, report.inventory, internal);
  else if (artifactRoot) report.artifact.reason = 'Optional artifact path does not exist';
  if (report.artifact.status === 'FAIL') for (const gap of report.artifact.gaps) addGap(gap.code, gap.message, {owner: 'internal-artifact', ...gap});
  if (options.browser) {
    report.browser = await auditBrowser({source, out, routeContext, catalog, tables, identities, read});
    for (const row of report.browser.dom ?? []) {
      const candidates = report.inventory.filter(item => item.subsystem === row.subsystem && item.requestedKey === row.requestedKey && (!row.producerPointer || item.producer.pointer === row.producerPointer) && item.check?.resolved?.file === row.check?.resolved?.file && item.check?.resolved?.fragment === row.check?.resolved?.fragment);
      if (row.status === 'VERIFIED_CONSUMER') for (const item of candidates) if (item.status !== 'GAP') { item.status = 'VERIFIED_CONSUMER'; item.verification = {view: row.view, domRecord: row.id, scope: 'Representative fixture state through the real consumer'}; }
    }
    for (const coverage of report.consumerCoverage) {
      coverage.browserRecords = report.inventory.filter(item => item.subsystem === coverage.subsystem && item.status === 'VERIFIED_CONSUMER').length;
      coverage.status = coverage.browserRecords ? 'REPRESENTATIVE_CONSUMER' : 'UNMEASURED';
    }
    if (report.browser.status !== 'PASS') addGap('BROWSER_MEASUREMENT_FAILED', 'Required real consumer browser measurement failed or is incomplete', {owner: 'NX163', detail: report.browser.failure ?? report.browser.requiredViews});
  }
  for (const [file, info] of cache) identities.set(file, {file, bytes: info.bytes, sha256: info.sha256});
  const inRootManifest = path.join(source, 'SOURCE_MANIFEST.json');
  const packetManifest = options.sourceManifest ?? (fs.existsSync(inRootManifest) ? inRootManifest : path.basename(source) === 'source' ? path.join(path.dirname(source), 'SOURCE_MANIFEST.json') : inRootManifest);
  if (fs.existsSync(packetManifest)) {
    if (fs.lstatSync(packetManifest).isSymbolicLink()) throw Error('Source manifest cannot be a symlink');
    const bytes = fs.readFileSync(packetManifest), manifest = JSON.parse(bytes), mismatches = [];
    for (const expected of manifest.files ?? []) {
      try {
        const name = localName(expected.path).file, current = fs.readFileSync(safeFile(source, name)), actual = {bytes: current.length, sha256: digest(current)};
        identities.set(name, {file: name, ...actual});
        if (actual.sha256 !== expected.sha256 || actual.bytes !== expected.bytes) mismatches.push({file: name, expected: {bytes: expected.bytes, sha256: expected.sha256}, actual});
      } catch (error) { mismatches.push({file: expected.path, error: error.code || error.message}); }
    }
    const declared = new Set((manifest.files ?? []).map(row => row.path));
    for (const file of walkFiles(source)) if (path.resolve(source, file) !== path.resolve(packetManifest) && !declared.has(file)) mismatches.push({file, error: 'UNLISTED_SOURCE_FILE'});
    report.identities.packet = {status: mismatches.length ? 'FAIL' : 'PASS', manifest: packetManifest, sha256: digest(bytes), sourceSha: manifest.sourceSha ?? null, files: manifest.files?.length ?? null, mismatches};
    report.identities.source.sourceSha = manifest.sourceSha ?? null;
    for (const mismatch of mismatches) addGap('PACKET_BYTE_DRIFT', 'Packet bytes differ from SOURCE_MANIFEST', {owner: 'source-packet', detail: mismatch});
  }
  if (fs.existsSync(path.join(source, '.git'))) {
    try {
      const git = (...args) => execFileSync('git', ['-C', source, ...args], {encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024}).trim();
      report.identities.source = {root: source, kind: 'GIT', sourceSha: git('rev-parse', 'HEAD'), gitTree: git('rev-parse', 'HEAD^{tree}')};
    } catch (error) { addGap('GIT_IDENTITY_FAILED', error.message, {owner: 'NX163'}); }
  }
  report.identities.files = [...identities.values()].sort((a, b) => a.file.localeCompare(b.file));
  report.identities.source.measuredTreeSha256 = digest(report.identities.files.map(row => `${row.file}\0${row.bytes}\0${row.sha256}\n`).join(''));
  report.identities.historicalProvenance = {artSourceHashes: soInputs.art?.provenance?.sourceHashes ?? null, d2SourceHashes: d2.ingestion?.sourceHashes ?? null, proof: 'Historical metadata only; identities.files contains current measured bytes.'};
  report.gaps = uniqueIssues(report.gaps); report.reviews = uniqueIssues(report.reviews);
  report.counts.inventory = report.inventory.length; report.counts.gaps = report.gaps.length;
  report.status = report.gaps.length ? 'FAIL' : 'PASS'; report.exitCode = report.gaps.length ? 1 : 0;
  jsonWrite(out, 'closure.json', report); return report;
}

function auditArtifact(root, source, inventory, manifest) {
  const gaps = [], checks = [], cache = new Map(); let files = [];
  if (!manifest) gaps.push(issue('INTERNAL_MANIFEST_MISSING', 'Source internal include rules are unavailable'));
  try { files = walkFiles(root); } catch (error) { gaps.push(issue(error.code || 'ARTIFACT_TREE_FAILED', error.message)); }
  const identities = [];
  for (const file of files) try {
    const target = safeFile(root, file, Infinity), stat = fs.statSync(target), hash = createHash('sha256'), buffer = Buffer.allocUnsafe(1024 * 1024), descriptor = fs.openSync(target, 'r');
    try { let bytes; while ((bytes = fs.readSync(descriptor, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, bytes)); }
    finally { fs.closeSync(descriptor); }
    identities.push({file, bytes: stat.size, sha256: hash.digest('hex')});
  } catch (error) { gaps.push(issue(error.code || 'ARTIFACT_FILE_FAILED', error.message, {file})); }
  const expected = new Set(manifest?.required ?? []);
  for (const include of manifest?.include ?? []) {
    const top = include.glob.split('/')[0];
    if (!['assets', 'content', 'css', 'js', 'lib'].includes(top)) { gaps.push(issue('UNSAFE_INTERNAL_GLOB', 'Unsupported internal include root', {glob: include.glob})); continue; }
    try { for (const file of walkFiles(source, top).filter(file => globRegex(include.glob).test(file))) expected.add(file); }
    catch (error) { gaps.push(issue(error.code || 'INTERNAL_INCLUDE_FAILED', error.message, {glob: include.glob})); }
  }
  for (const file of expected) try { safeFile(root, localName(file).file); } catch (error) { gaps.push(issue('MISSING_INTERNAL_ASSET', 'Internal manifest includes a file absent from the supplied artifact', {file, detail: error.code})); }
  for (const row of inventory.filter(row => row.check?.reference)) {
    const result = checkV2IconReference(row.check.reference, {root, cache, expectedFile: row.check.resolved?.file, expectedSymbol: row.check.resolved?.fragment});
    checks.push({inventoryId: row.id, ...result});
    for (const error of result.issues) gaps.push({...error, inventoryId: row.id});
  }
  // An unreferenced included SVG can still contain unsafe authored content.
  for (const file of files.filter(file => file.endsWith('.svg'))) for (const error of checkV2IconReference(file, {root, cache}).issues) gaps.push(error);
  const receipt = identities.filter(row => /(?:receipt|manifest)[^/]*\.json$/i.test(row.file));
  // The existing internal builder puts its receipt beside the output directory.
  // This is explicit metadata, never an asset-reference escape from the root.
  const adjacentReceipt = root + '.build.json';
  if (fs.existsSync(adjacentReceipt)) try {
    const bytes = fs.readFileSync(safeFile(path.dirname(root), path.basename(adjacentReceipt)));
    JSON.parse(bytes.toString('utf8'));
    receipt.push({file: adjacentReceipt, scope: 'ADJACENT_BUILD_RECEIPT', bytes: bytes.length, sha256: digest(bytes)});
  } catch (error) { gaps.push(issue(error.code || 'INVALID_ARTIFACT_RECEIPT', error.message, {file: adjacentReceipt})); }
  const unique = uniqueIssues(gaps);
  return {status: unique.length ? 'FAIL' : 'PASS', root, errors: unique.length, checks, gaps: unique, files: identities, receipt, receiptStatus: receipt.length ? 'MEASURED' : 'UNMEASURED', treeSha256: digest(identities.map(row => `${row.file}\0${row.bytes}\0${row.sha256}\n`).join('')), includedFiles: expected.size, reason: null};
}

// This function is serialized into an owned loopback fixture. It imports the
// production views unchanged; fixture snapshots are read-only and confer no
// gameplay, account, storage or reward authority.
async function renderBrowserFixture() {
  const result = {views: [], dom: [], derived: null, needs: null, gifts: null, fixtureState: 'Read-only catalog and service snapshots; no gameplay mutations or authority claims'};
  const cleanups = [];
  let derivedElement = null;
  window.__nx163 = {done: false, result, dispose: () => { for (const cleanup of cleanups.reverse()) cleanup(); }};
  const require = (condition, message) => { if (!condition) throw Error(message); };
  const load = async file => {
    const response = await fetch('/' + file);
    if (!response.ok) throw Error(`HTTP ${response.status}: ${file}`);
    return response.json();
  };
  const panel = (id, title) => {
    const section = document.createElement('section'); section.dataset.nx163View = id; section.className = 'nx163-panel';
    const heading = document.createElement('h2'); heading.textContent = title; section.append(heading);
    const host = document.createElement('div'); host.className = 'nx163-host'; section.append(host); document.querySelector('main').append(section);
    return host;
  };
  const mark = (element, key, route, subsystem, producerPointer) => {
    element.dataset.nx163Key = key; element.dataset.nx163Route = route; element.dataset.nx163Subsystem = subsystem;
    if (producerPointer) element.dataset.nx163Pointer = producerPointer;
    return element;
  };
  const view = async (id, title, run) => {
    const host = panel(id, title);
    try { const measurement = await run(host); result.views.push({id, status: 'PASS', measurement}); }
    catch (error) { result.views.push({id, status: 'FAIL', error: error.stack || error.message}); const failure = document.createElement('p'); failure.textContent = error.message; failure.className = 'nx163-failure'; host.append(failure); }
  };
  const tables = Object.fromEntries(await Promise.all(['jobs', 'needs', 'events', 'ranks', 'economy', 'transit', 'transit_geo', 'world_v2', 'world_copy'].map(async name => [name, await load(`content/v2/${name}.json`)])));
  const [{createV2Kit, D1_GLYPHS, OfferCardModel}, {createI1PhoneKit, I1_PHONE_KIT_APPS}, {createWorldIcons}, ui, clock] = await Promise.all([
    import('/js/ui/v2kit.js'), import('/js/v2/phone/kit.js'), import('/js/v2/world.js'), import('/js/ui3/icon.js'), import('/js/shared/v2/clock.js'),
  ]);
  const d2 = await load('assets/v2/d2-icons.json'), kit = createV2Kit({doc: document, tables, lang: 'en', tier: 0}); kit.ensureCss();
  const phone = createI1PhoneKit({enabled: true, doc: document, tables, lang: 'en', tier: 0}), world = createWorldIcons(d2, document);
  cleanups.push(() => phone.dispose(), () => world.dispose());
  await view('routes', 'Real D1, UI3 and D2 routes', async host => {
    const key = D1_GLYPHS.find(key => key === 'd1-app-viec-lam') ?? D1_GLYPHS[0];
    host.append(mark(kit.glyph(key), key, 'kit', 'd1'));
    const app = I1_PHONE_KIT_APPS.find(row => row.id === 'so') ?? I1_PHONE_KIT_APPS[0];
    host.append(mark(phone.glyph(app.glyph), app.glyph, 'kit', 'phone'));
    host.append(mark(kit.glyph('u3:bag'), 'u3:bag', 'kit', 'kit-request'));
    host.append(mark(ui.icon('bag'), 'bag', 'ui3', 'ui3-alias'));
    const key2 = d2.icons.find(row => row.group === 'job')?.id ?? d2.icons[0].id;
    host.append(mark(world.element(key2), key2, 'world', 'd2'));
    return {d1: key, phoneApp: app.id, alias: 'bag', worldKey: key2, note: 'Standalone route samples establish helper resolution; the job view below establishes its installed control.'};
  });
  await view('job', 'Job OfferCard through the real phone consumer', async host => {
    const {mount} = await import('/js/phone/jobs4.js'), job = tables.jobs.rows[0], rank = tables.ranks.rows[0].id;
    const offer = {jobId: job.id, name: job.name, taskId: 'nx163-read-only', rank, available: true, minDurationS: job.shiftMinutes[0] * 60};
    const transport = {offers: async () => ({jobs: [offer], ranks: {[job.id]: {rank, level: 1, xp: 0}}})};
    const dispose = mount(host, {lang: 'en', solo: true, tier: 0, tables, v2: {getV2Enabled: () => true}}, {tables, transport, plugins: []});
    cleanups.push(dispose); await dispose.ready;
    const card = host.querySelector('.v2k-offer-card'); require(card, 'Real jobs4 consumer produced no OfferCard');
    require(!host.querySelector('[data-error]'), 'Real jobs4 consumer reported an error');
    const key = OfferCardModel({title: job.name.en}, {tables, lang: 'en'}).glyph;
    const glyph = card.querySelector('.v2k-well svg'); require(glyph, 'OfferCard has no glyph'); mark(glyph, key, 'kit', 'jobs', '/rows/0');
    require(card.querySelector('[data-action="accept"]'), 'OfferCard action is absent');
    return {jobId: job.id, requestedKey: key, action: 'present, uninvoked', fixture: 'Authored job row; offer availability is a read-only fixture state, pay and authority are unmeasured'};
  });
  await view('event', 'Event toast through the real street consumer and kit', async host => {
    const events = await import('/js/v2/street_events.js');
    let at, chosen;
    for (let hour = 0; hour < 72 && !chosen; hour++) {
      at = clock.V2_CLOCK_EPOCH_MS + Math.floor(hour * clock.GAME_DAY_S * 1000 / 24);
      chosen = events.activeStreetEvents(tables, at)[0];
    }
    require(chosen, 'Real event catalog produced no bounded scheduled event');
    const zone = tables.transit_geo.zones.find(zone => zone.id === chosen.zone), [x, z] = zone.seeds[0];
    const ctx = {tables, icons: world, tier: 0, nowMs: () => at, player: {pos: () => ({x, z})}, uiState: () => ({}), map: {registerLayer() {}, setDestination() { throw Error('Navigation is outside this read-only fixture'); }}};
    const controller = events.startStreetEvents(ctx, {document, realNow: () => 1000000, hooks: {on: () => () => {}}}); cleanups.push(() => controller.dispose());
    const toast = document.querySelector('.v2-event-toast'); require(toast, 'Real street event toast is absent'); host.append(toast);
    const shown = controller.active().find(row => row.id === controller.status().shown); require(shown, 'Shown toast has no real scheduled producer');
    const svg = toast.querySelector('svg'); require(svg, 'Real event consumer has no SVG glyph'); mark(svg, shown.icon, 'world', 'events', '/rows/' + tables.events.rows.findIndex(row => row.id === shown.type));
    const kitToast = phone.render('EventToast', {lead: shown.lead, zone: shown.zone, hoursLeft: 1, glyphElement: world.element(shown.icon)}); host.append(kitToast);
    const kitSvg = kitToast.querySelector('svg'); if (kitSvg) mark(kitSvg, shown.icon, 'world', 'events');
    return {eventId: shown.id, type: shown.type, requestedKey: shown.icon, source: 'Real deterministic street schedule and production startStreetEvents'};
  });
  const so = {};
  for (const [name, file] of Object.entries({index: 'so_index', rows16: 'so16/rows', overlay: 'so16/overlay', missions: 'so16/missions_src', kites: 'so16/kites_extra', art: 'so16/art', layout: 'so16/layout', frames: 'so16/frames', rewards: 'so16/rewards'})) so[name] = await load('content/v2/' + file + '.json');
  const [{buildSoCatalog}, soView, {soProgress}, {soRewards}] = await Promise.all([import('/js/shared/v2/so16/catalog.js'), import('/js/v2/so_view.js'), import('/js/shared/v2/so.js'), import('/js/shared/v2/so16/rewards.js')]);
  const catalog = buildSoCatalog({...so, art: {...so.art, layout: so.layout, frames: so.frames, rewards: so.rewards}});
  require(Array.isArray(catalog.rows), 'Real buildSoCatalog failed: ' + catalog.code);
  const print = so.rewards.prints[0], confirmedRows = catalog.rows.filter(row => row.page === 'rare' || row.id === print.entryId);
  const fixtureTime = clock.V2_CLOCK_EPOCH_MS;
  const bundle = {entries: Object.fromEntries(confirmedRows.map(row => [row.id, {id: row.id, page: row.page, state: 'confirmed', seenAt: fixtureTime, confirmedAt: fixtureTime}])), evidence: {fishMaxG: {}, missions: {}}};
  const progress = soProgress(bundle, catalog), rewards = soRewards(progress, bundle, catalog);
  require(Number.isFinite(progress.overall?.pct) && Array.isArray(rewards.prints), 'Real reward/progress rules rejected the fixture snapshot');
  const state = {...bundle, progress, rewards};
  const service = {enabled: true, online: false, status: 'ready', state, ready: Promise.resolve(), current: () => true, subscribe: () => () => {}, api: {persistence: () => ({persistent: null})}, content: {catalog, labels: {}, titles: {}, authored: async row => {
    if (!row.contentRef) return row;
    const file = await load(row.contentRef.file); return file.entries?.find(entry => entry.id === row.contentRef.entryId) ?? null;
  }}};
  await view('rare', 'Rare collection through real buildSoCatalog and mountJournal', async host => {
    cleanups.push(soView.mountJournal(host, {lang: 'en'}, {page: 'rare'}, service));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rareRows = catalog.rows.filter(row => row.page === 'rare'), firstIcon = rareRows.findIndex(row => row.art?.icon);
    require(firstIcon >= 0, 'Real rare catalog contains no icon-bearing entry');
    const scroll = host.querySelector('.so16-scroll'); require(scroll, 'Real rare collection has no scrollport');
    const {rowHeight} = soView.tileRange({count: rareRows.length, width: scroll.clientWidth || 358, height: scroll.clientHeight || 360, scrollTop: 0});
    scroll.scrollTop = Math.floor(firstIcon / 3) * rowHeight;
    scroll.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const tiles = host.querySelectorAll('[data-entry-id]'); require(tiles.length > 0, 'Real rare collection retained no tiles');
    for (const tile of tiles) {
      const row = catalog.byId[tile.dataset.entryId];
      for (const svg of tile.querySelectorAll('.so16-d2')) mark(svg, row.art.icon, 'so', 'so');
    }
    require(host.querySelector('.so16-d2 use'), 'Real rare collection produced no D2 reference');
    return {catalogRows: catalog.rows.length, retainedTiles: tiles.length, rareRows: rareRows.length, firstIcon, scrollTop: scroll.scrollTop, fixture: 'Confirmed-entry snapshot for presentation only'};
  });
  await view('reward', 'Sổ reward receipt through the real journal', async host => {
    cleanups.push(soView.mountJournal(host, {lang: 'en'}, {page: 'cong_trinh', entryId: print.entryId}, service));
    require(host.querySelector('.so16-reward'), 'Real journal has no reward presentation');
    require(host.querySelector('.so16-detail img'), 'Real reward entry has no art image');
    const frame = document.createElement('div'); frame.className = 'nx163-frame';
    Object.assign(frame.style, soView.frameStyle(catalog.pages.frames.frames[print.frameId]));
    frame.textContent = 'Frame style from the real consumer helper'; host.append(frame);
    return {entryId: print.entryId, printId: print.id, presentation: 'HTML_TEXT_REWARD', art: print.art, frameId: print.frameId, hangingAction: 'UNMEASURED: journal only presents a receipt'};
  });
  await view('needs', 'Installed needs HUD', async host => {
    const {mountNeedsHud} = await import('/js/v2/needs_hud.js');
    const hud = mountNeedsHud({host, tables, enabled: true, tier: 0, lite: true, language: 'en', storage: {getItem: () => null, setItem() {}}}); cleanups.push(() => hud.dispose());
    const groups = [...host.querySelectorAll('.v2-need')]; require(groups.length > 0, 'Real needs HUD is absent');
    result.needs = {status: 'GAP', code: 'NEEDS_ICON_NOT_INSTALLED', controls: groups.length, iconElements: host.querySelectorAll('use,img').length, labels: groups.map(group => group.textContent), owner: 'G14/I1/needs'};
    return result.needs;
  });
  await view('gifts', 'Installed NPC contact gift presentation', async host => {
    const [{mount}, {npcContacts}] = await Promise.all([import('/js/phone/npc_contacts.js'), import('/js/npc80/contacts.js')]);
    const record = (await load('content/v2/npc_index.json')).rows[0];
    const relationship = {npcs: {[record.id]: {points: 200, talkDays: {}, purchaseDays: {}, giftDays: {}}}, completions: {}};
    const contacts = npcContacts([record], relationship); require(contacts.length === 1, 'Real NPC contact projection is unavailable');
    const snapshot = {status: 'ready', relationshipStatus: 'ready', records: [record], contacts, relationship};
    const contactService = {state: () => snapshot, subscribe: () => () => {}};
    const dispose = mount(host, {lang: 'en', tier: 0, tables, v2: {getV2Enabled: () => true}}, {tables, service: contactService}); cleanups.push(dispose); await dispose.ready;
    require(!host.querySelector('[data-error]'), 'Real NPC contact view reported an error');
    const button = host.querySelector('[data-i1-key="contact:' + record.id + '"]'); require(button, 'Real NPC contact action is absent'); button.click();
    const note = host.querySelector('.nx116-gift-rule'); require(note, 'Real contacts consumer omitted the gift rule');
    result.gifts = {status: 'GAP', code: 'GIFT_ACTION_UNAVAILABLE', text: note.textContent, giftActions: [...host.querySelectorAll('button')].filter(button => /gift/i.test(button.dataset.i1Key ?? '')).length, owner: 'NPC80/I1', fixture: 'Read-only relationship snapshot; no gift endpoint or fabricated control'};
    require(/Gifts are not available yet/.test(note.textContent), 'Gift availability changed and needs a new consumer audit');
    return result.gifts;
  });
  await view('derived', 'World image derived from a real local symbol', async host => {
    const row = d2.icons.find(row => row.group === 'event') ?? d2.icons[0]; let image;
    for (let attempt = 0; attempt < 150 && !image; attempt++) { image = world.image(row.id); if (!image) await new Promise(resolve => setTimeout(resolve, 20)); }
    require(image?.naturalWidth > 0, 'Real world image() did not decode its local-symbol image');
    derivedElement = image;
    mark(image, row.id, 'world', 'd2'); host.append(image);
    result.derived = {key: row.id, href: world.resolve(row.id).href, image: image.src, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight};
    return {key: row.id, localReference: world.resolve(row.id).href, representation: 'Runtime data URL pending independent local-symbol verification'};
  });
  await document.fonts.ready;
  await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const spriteDocs = new Map();
  for (const [index, element] of [...document.querySelectorAll('use,img')].entries()) {
    const tag = element.tagName.toLowerCase(), href = element.getAttribute(tag === 'use' ? 'href' : 'src');
    if (!href) continue;
    const metadata = element.closest('[data-nx163-key]'), url = new URL(href, location.href), view = element.closest('[data-nx163-view]')?.dataset.nx163View ?? 'unknown';
    let symbolDom = null;
    if (tag === 'use' && url.origin === location.origin) {
      if (!href.startsWith('#') && !spriteDocs.has(url.pathname)) spriteDocs.set(url.pathname, fetch(url.pathname).then(async response => { if (!response.ok) throw Error('Sprite HTTP ' + response.status); return new DOMParser().parseFromString(await response.text(), 'image/svg+xml'); }));
      const owner = href.startsWith('#') ? element.ownerDocument : await spriteDocs.get(url.pathname), matches = [...owner.querySelectorAll('[id]')].filter(node => node.id === url.hash.slice(1));
      let bounds;
      try { const box = element.getBBox(); bounds = {x: box.x, y: box.y, width: box.width, height: box.height}; } catch (error) { bounds = {error: error.message}; }
      const visible = element.getClientRects().length > 0 && element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0;
      symbolDom = {source: matches[0]?.closest('svg[data-d2-source]')?.getAttribute('data-d2-source') ?? null, count: matches.length, element: matches[0]?.localName ?? null, bounds, visible, geometryStatus: visible ? 'MEASURED' : 'UNMEASURED_HIDDEN'};
    }
    const fragment = url.hash.slice(1);
    const entry = element.closest('[data-entry-id],[data-detail-id]'), soRow = catalog.byId[entry?.dataset.entryId ?? entry?.dataset.detailId];
    const artField = tag === 'img' && soRow ? ['tile', 'plate', 'plateFile', 'overlay', 'overlayTile'].find(field => soRow.art[field] === url.pathname.slice(1)) : null;
    const route = metadata?.dataset.nx163Route ?? (fragment.startsWith('d1-') ? 'kit' : fragment.startsWith('u3-') ? 'ui3' : fragment.startsWith('d2-') ? 'so' : null);
    const key = metadata?.dataset.nx163Key ?? (artField ? soRow.id + '/' + artField : route === 'kit' ? fragment : fragment.replace(/^(?:d2-|u3-)/, ''));
    const rect = element.getBoundingClientRect();
    result.dom.push({id: 'dom-' + index, view, tag, href, runtimeWorldImage: element === derivedElement, route: tag === 'use' ? route : null, requestedKey: key, subsystem: metadata?.dataset.nx163Subsystem ?? (route === 'so' || artField ? 'so' : 'unmapped-dom'), producerPointer: metadata?.dataset.nx163Pointer ?? null, symbolDom, naturalWidth: tag === 'img' ? element.naturalWidth : null, naturalHeight: tag === 'img' ? element.naturalHeight : null, rect: {width: rect.width, height: rect.height}});
  }
  for (const element of document.querySelectorAll('.nx163-frame')) result.dom.push({id: 'dom-css-frame', view: 'reward', tag: 'css', href: getComputedStyle(element).borderImageSource.match(/url\(["']?(.*?)["']?\)/)?.[1], route: null, requestedKey: print.frameId, subsystem: 'so-frames', symbolDom: null});
  window.__nx163.done = true;
}

function canonicalSvg(node) {
  if (node.text !== undefined) return node.text.trim() ? ['text', node.text.trim()] : null;
  return [node.tag, Object.entries(node.attrs).filter(([key]) => !key.startsWith('xmlns')).sort(([a], [b]) => a.localeCompare(b)), node.children.map(canonicalSvg).filter(Boolean)];
}

function derivedImageCheck(derived, source, routeContext) {
  if (!derived) return {ok: false, status: 'UNMEASURED', issues: [issue('DERIVED_IMAGE_UNMEASURED', 'No runtime world image was returned')]};
  const local = checkV2IconReference({route: 'world', key: derived.key}, {...routeContext, root: source});
  const result = {ok: false, status: 'GAP', local, imageSha256: digest(derived.image), issues: []};
  try {
    if (!local.ok || !derived.image.startsWith('data:image/svg+xml,')) throw issue('UNPROVEN_DATA_URL', 'Runtime data image has no verified local-symbol provenance');
    const imageText = decodeURIComponent(derived.image.slice('data:image/svg+xml,'.length)), parsed = parseSvg(imageText), safety = svgSafety(parsed, 'runtime-derived-image');
    if (safety.issues.length) { result.issues.push(...safety.issues); return result; }
    const original = fileInfo(source, local.resolved.file, routeContext.cache).parsed.ids.get(local.resolved.fragment)[0];
    const imageRoot = parsed.document.children.find(node => node.tag), group = imageRoot.children.filter(node => node.tag);
    if (group.length !== 1 || group[0].tag !== 'g' || JSON.stringify(original.children.map(canonicalSvg).filter(Boolean)) !== JSON.stringify(group[0].children.map(canonicalSvg).filter(Boolean))) throw issue('DERIVED_GEOMETRY_MISMATCH', 'Runtime image geometry differs from the verified local symbol');
    const attributes = Object.fromEntries(Object.entries(original.attrs).filter(([key]) => !['id', 'viewBox'].includes(key) && !key.startsWith('xmlns')));
    for (const [key, value] of Object.entries(attributes)) if (group[0].attrs[key] !== value) throw issue('DERIVED_ATTRIBUTES_MISMATCH', 'Runtime image dropped source symbol presentation attributes');
    result.ok = true; result.status = 'DERIVED_FROM_LOCAL_SYMBOL'; result.decodedBytes = Buffer.byteLength(imageText); result.decodedSha256 = digest(imageText);
  } catch (error) { result.issues.push(error.code ? error : issue('DERIVED_IMAGE_FAILED', error.message)); }
  return result;
}

async function auditBrowser({source, out, routeContext, identities}) {
  const result = {status: 'UNMEASURED', launchAttempts: 0, launches: 0, contexts: 0, pageErrors: null, httpFailures: null, requestFailures: null, dom: null, requiredViews: null, cleanup: {browser: false, context: false, server: false}, sourceRequests: []};
  let browser, context, server;
  const requests = new Map(), pageErrors = [], httpFailures = [], requestFailures = [];
  try {
    // These imports are reachable only for an explicitly requested browser audit.
    const {PW_URL} = await import('./pw.mjs');
    const {chromium} = await import(PW_URL);
    const candidates = [process.env.CHROME_PATH];
    try { candidates.push(chromium.executablePath()); } catch {}
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    candidates.push('C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe');
    const executablePath = candidates.find(file => typeof file === 'string' && fs.existsSync(file));
    if (!executablePath) throw Error('No existing Chromium executable was found');
    const html = '<!doctype html><html lang="en" data-theme="day" data-glass="solid"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V2 icon closure fixture</title><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css"><style>body{margin:0;padding:20px;background:#f6efdf;color:#243233;font:14px sans-serif}h1{font-size:22px}main{display:grid;grid-template-columns:1fr 1fr;gap:16px}.nx163-panel{padding:14px;background:#fff8eb;border:1px solid #b8ada0;border-radius:12px;min-width:0}.nx163-panel>h2{margin:0 0 12px;font-size:16px}.nx163-host{max-height:480px;overflow:auto}.nx163-failure{color:#9f2323}.nx163-panel[data-nx163-view="routes"] svg{margin:10px}.nx163-panel .v2-event-toast{position:static;transform:none;display:flex;gap:12px;margin:10px 0}.nx163-panel .v2-needs{position:static}.nx163-panel .so16-spread{display:block}.nx163-panel .so16-index{display:none}.nx163-panel .so16-scroll{height:360px;max-height:360px}.nx163-panel .so16-detail{max-height:none}.nx163-frame{width:200px;height:60px;box-sizing:content-box;margin:10px}.nx163-panel[data-nx163-view="gifts"] .nx163-host{max-height:370px}</style><h1>V2 icon closure · CPU consumer fixture</h1><p>Real views with read-only fixture snapshots. Storage, gameplay authority, wall hanging and performance are unmeasured.</p><main></main><script type="module" src="/__nx163/fixture.mjs"></script></html>';
    const script = `(${renderBrowserFixture.toString()})().catch(error=>{window.__nx163??={};window.__nx163.failure=error.stack||error.message;window.__nx163.done=true;setTimeout(()=>{throw error},0)});\n`;
    outputWrite(out, 'browser-fixture.html', html); outputWrite(out, 'browser-fixture.mjs', script);
    const types = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.wasm': 'application/wasm'};
    server = http.createServer((request, response) => {
      try {
        if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405); response.end(); return; }
        const name = localName(request.url).file;
        if (name === 'favicon.ico') { response.writeHead(204, {'cache-control': 'no-store'}); response.end(); return; }
        if (name === '__nx163/index.html') { response.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}); response.end(html); return; }
        if (name === '__nx163/fixture.mjs') { response.writeHead(200, {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store'}); response.end(script); return; }
        if (!/^(?:assets|content|css|js|lib)\//.test(name) || !types[path.extname(name)]) throw issue('UNSERVED_PATH', 'Path is outside the fixture serving roots');
        const bytes = fs.readFileSync(safeFile(source, name)); requests.set(name, {file: name, bytes: bytes.length, sha256: digest(bytes)});
        response.writeHead(200, {'content-type': types[path.extname(name)], 'cache-control': 'no-store'}); response.end(request.method === 'HEAD' ? undefined : bytes);
      } catch (error) { response.writeHead(error.code === 'MISSING_FILE' ? 404 : 400, {'content-type': 'text/plain'}); response.end(error.code || 'request_failed'); }
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const origin = `http://127.0.0.1:${server.address().port}`;
    result.executable = executablePath; result.args = ['--disable-gpu', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-first-run'];
    result.launchAttempts++;
    browser = await chromium.launch({executablePath, headless: true, args: result.args, env: {...process.env, TMPDIR: out}, downloadsPath: path.join(out, 'downloads'), timeout: 45000}); result.launches++;
    result.browserVersion = browser.version();
    context = await browser.newContext({viewport: {width: 1280, height: 1600}, deviceScaleFactor: 1, serviceWorkers: 'block'}); result.contexts++;
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin || url.protocol === 'data:') return route.continue();
      requestFailures.push({url: route.request().url(), error: 'Non-loopback request rejected'}); return route.abort('blockedbyclient');
    });
    const page = await context.newPage(); page.setDefaultTimeout(30000);
    page.on('pageerror', error => pageErrors.push(error.stack || error.message));
    page.on('response', response => { if (response.status() >= 400) httpFailures.push({url: response.url(), status: response.status()}); });
    page.on('requestfailed', request => requestFailures.push({url: request.url(), error: request.failure()?.errorText ?? 'request_failed'}));
    await page.goto(origin + '/__nx163/index.html', {waitUntil: 'load', timeout: 60000});
    await page.waitForFunction(() => window.__nx163?.done === true, null, {timeout: 90000});
    const measured = await page.evaluate(() => ({result: window.__nx163.result, failure: window.__nx163.failure ?? null}));
    if (measured.failure) throw Error(measured.failure);
    result.fixtureState = measured.result.fixtureState; result.views = measured.result.views; result.needs = measured.result.needs; result.gifts = measured.result.gifts;
    result.derived = derivedImageCheck(measured.result.derived, source, routeContext);
    result.dom = measured.result.dom.map(row => {
      if (row.href.startsWith('data:')) {
        const proven = row.runtimeWorldImage === true && row.view === 'derived' && row.requestedKey === measured.result.derived?.key && row.href === measured.result.derived?.image && result.derived.ok;
        return {...row, href: (proven ? 'runtime-data-image:' : 'rejected-authored-data-image:') + digest(row.href), check: proven ? result.derived.local : checkV2IconReference(row.href, routeContext), status: proven ? result.derived.status : 'GAP', ok: proven};
      }
      const url = new URL(row.href, row.href.startsWith('#') && row.symbolDom?.source || origin), reference = url.origin === origin ? url.pathname.slice(1) + url.hash : row.href;
      const check = checkV2IconReference({key: row.requestedKey, route: row.route, href: reference}, routeContext);
      const exists = row.tag === 'use' ? row.symbolDom?.count === 1 && row.symbolDom.element === 'symbol' : row.tag === 'img' ? row.naturalWidth > 0 && row.naturalHeight > 0 : true;
      const geometry = row.tag !== 'use' || !row.symbolDom?.visible || row.symbolDom.bounds.width > 0 && row.symbolDom.bounds.height > 0;
      const ok = check.ok && exists && geometry;
      return {...row, check, ok, status: ok ? row.tag === 'use' && !row.symbolDom.visible ? 'AVAILABLE_ART' : 'VERIFIED_CONSUMER' : 'GAP'};
    });
    result.requiredViews = ['routes', 'job', 'event', 'rare', 'reward', 'needs', 'gifts', 'derived'].map(id => ({id, status: result.views.find(view => view.id === id)?.status ?? 'UNMEASURED'}));
    await page.screenshot({path: path.join(out, 'contact-sheet.png'), fullPage: false, timeout: 15000});
    result.screenshots = [{file: 'contact-sheet.png', width: 1280, height: 1600}];
    for (const id of ['rare', 'reward', 'gifts']) {
      const panel = page.locator(`[data-nx163-view="${id}"]`); await panel.screenshot({path: path.join(out, `${id}.png`), timeout: 15000}); result.screenshots.push({file: `${id}.png`});
    }
    result.screenshots = result.screenshots.map(row => { const bytes = fs.readFileSync(path.join(out, row.file)); return {...row, bytes: bytes.length, sha256: digest(bytes)}; });
    await page.evaluate(() => window.__nx163.dispose());
    result.pageErrors = pageErrors; result.httpFailures = httpFailures; result.requestFailures = requestFailures;
    result.status = result.requiredViews.every(view => view.status === 'PASS') && result.dom.length > 0 && result.dom.every(row => row.ok) && result.derived.ok && !pageErrors.length && !httpFailures.length && !requestFailures.length ? 'PASS' : 'FAIL';
  } catch (error) {
    result.status = 'FAIL'; result.failure = error.stack || error.message;
    if (result.launches) { result.pageErrors = pageErrors; result.httpFailures = httpFailures; result.requestFailures = requestFailures; }
  } finally {
    if (context) try { await context.close(); result.cleanup.context = true; } catch (error) { result.status = 'FAIL'; result.cleanup.contextError = error.message; }
    if (browser) try { await browser.close(); result.cleanup.browser = true; } catch (error) { result.status = 'FAIL'; result.cleanup.browserError = error.message; }
    if (server) try { server.closeAllConnections(); await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); result.cleanup.server = true; } catch (error) { result.status = 'FAIL'; result.cleanup.serverError = error.message; }
    result.sourceRequests = [...requests.values()].sort((a, b) => a.file.localeCompare(b.file));
    for (const row of result.sourceRequests) identities.set(row.file, row);
    jsonWrite(out, 'browser.json', result);
  }
  return result;
}

async function main(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (['--source', '--out', '--artifact'].includes(arg)) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw Error('Missing value for ' + arg);
      options[arg.slice(2)] = argv[++i];
    } else if (arg === '--browser') options.browser = true;
    else throw Error('Unknown option: ' + arg);
  }
  const report = await auditV2IconClosure(options);
  console.log(`V2_ICON_CLOSURE status=${report.status} inventory=${report.inventory.length} gaps=${report.gaps.length} browser=${report.browser.status} artifact=${report.artifact.status}`);
  return report.exitCode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => {
    console.error('V2_ICON_CLOSURE_TOOL_FAILURE ' + (error.message || String(error))); process.exitCode = 2;
  });
}
