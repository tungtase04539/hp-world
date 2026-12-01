// tools/asset_urls.mjs — MỘT chỗ đọc "game cần những GLB nào" từ mã nguồn (dùng chung cho tools/check_assets.mjs và
// tools/build_pages.mjs, để hai công cụ không bao giờ lệch nhau).
//   read(path) → nội dung tệp (từ cây làm việc hoặc từ một commit qua `git show`).
// Không import gì của game, không chạm mạng.

// Các tệp mã có URL GLB (registerModel / loader.load / HERO_FILES …) — giữ đúng danh sách check_assets dùng từ trước.
export const GLB_SOURCE_FILES = ['js/world.js', 'js/vehicles.js', 'js/assets.js'];

// Mọi URL 'assets/x.glb' mà code dùng (bản gốc; bản lite là cùng tên trong assets_lite/).
export function collectGlbUrls(read) {
  const urls = new Set();
  for (const f of GLB_SOURCE_FILES) {
    const src = read(f);
    for (const m of src.matchAll(/['"`](assets\/[A-Za-z0-9_/\-.]+\.glb)['"`]/g)) urls.add(m[1]);
    for (const m of src.matchAll(/HERO_FILES\s*=\s*\[([^\]]+)\]/g)) for (const x of m[1].matchAll(/['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + x[1]);
    for (const m of src.matchAll(/HERO_BED_FILE\s*=\s*['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + m[1]);
  }
  // Optional in historical commits and minimal build fixtures; required by the N4 catalog test when present.
  let npc4 = ''; try { npc4 = read('content/npc4/expand.json'); } catch (_) { /* pre-N4 tree */ }
  for (const m of (npc4 || '').matchAll(/['"`](assets\/[A-Za-z0-9_/\-.]+\.glb)['"`]/g)) urls.add(m[1]);
  return [...urls].sort();
}

// ASSETS_SHA ghim trong js/assets.js (commit của nhánh assets-storage).
export function parseAssetsSha(assetsJs) {
  const declaration = staticMetadataDeclaration(assetsJs, 'ASSETS_SHA');
  if (!declaration) return null;
  const { tokens, at } = declaration, literal = tokens[at + 2], end = tokens[at + 3];
  // Keep the historical single quotes and exact `ASSETS_SHA = '…'` spelling.
  // Preserve historical SHA-1 pins and full SHA-256 Git object IDs.
  if (!literal || literal.type !== 'string' || !/^'(?:[0-9a-f]{7,40}|[0-9a-f]{64})'$/.test(literal.value) ||
      assetsJs.slice(tokens[at].end, literal.start) !== ' = ') return null;
  if (end && end.value !== ';') {
    const continues = end.type === 'template' || /^(in|instanceof)$/.test(end.value) ||
      end.type === 'punctuation' && end.value !== '{' && end.value !== '++' && end.value !== '--';
    if (continues || !/[\r\n\u2028\u2029]/.test(assetsJs.slice(literal.end, end.start))) return null;
  }
  return literal.value.slice(1, -1);
}

// A lexical reader, never an evaluator. Literal bodies are opaque; offsets keep
// the pin's historical spelling check independent of comments and examples.
function metadataTokens(source) {
  const identifierStart = /[$_\p{ID_Start}]/u, identifierPart = /[$\u200c\u200d\p{ID_Continue}]/u;
  const expressionKeywords = new Set(['return', 'throw', 'case', 'delete', 'void', 'typeof', 'new', 'in', 'instanceof', 'yield', 'await', 'else', 'do', 'of', 'extends', 'default']);
  const statementKeywords = new Set(['export', 'const', 'let', 'var', 'function', 'class', 'if', 'for', 'while', 'switch', 'try', 'throw', 'return', 'import', 'debugger']);
  const operators = /^(?:>>>=|===|!==|\*\*=|&&=|\|\|=|\?\?=|>>>|<<=|>>=|=>|==|!=|<=|>=|\+\+|--|&&|\|\||\?\?|\?\.|\*\*|<<|>>|[+*%&|^!<>=/-]=)/;
  let failed = false;
  const lineEnd = c => c === '\r' || c === '\n' || c === '\u2028' || c === '\u2029';
  const quoted = (start, quote) => {
    let i = start + 1;
    while (i < source.length) {
      if (source[i] === '\\') { i += source[i + 1] === '\r' && source[i + 2] === '\n' ? 3 : 2; continue; }
      if (source[i] === quote) return i + 1;
      if (lineEnd(source[i])) break;
      i++;
    }
    failed = true; return source.length;
  };
  const template = start => {
    let i = start + 1;
    while (i < source.length && !failed) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === '`') return i + 1;
      if (source[i] === '$' && source[i + 1] === '{') i = code(i + 2, true).end;
      else i++;
    }
    failed = true; return source.length;
  };
  const regexp = start => {
    let i = start + 1, inClass = false;
    while (i < source.length && !lineEnd(source[i])) {
      if (source[i] === '\\') {
        if (i + 1 >= source.length || lineEnd(source[i + 1])) break;
        i += 2; continue;
      }
      if (source[i] === '[') inClass = true;
      if (source[i] === ']') inClass = false;
      if (source[i++] === '/' && !inClass) {
        while (i < source.length && identifierPart.test(source[i])) i++;
        return i;
      }
    }
    failed = true; return source.length;
  };
  const code = (start, interpolation = false) => {
    const tokens = [], stack = [], classes = [];
    let i = start, expression = true, statementStart = !interpolation;
    while (i < source.length && !failed) {
      const c = source[i], next = source[i + 1], previous = tokens.at(-1);
      if (/\s/u.test(c)) { i++; continue; }
      if (c === '/' && next === '/') { while (i < source.length && !lineEnd(source[i])) i++; continue; }
      if (c === '/' && next === '*') {
        const end = source.indexOf('*/', i + 2);
        if (end < 0) { failed = true; break; }
        i = end + 2; continue;
      }
      if (c === '}' && !stack.length && interpolation) return { tokens, end: i + 1 };
      if (/[\r\n\u2028\u2029]/.test(source.slice(previous?.end ?? start, i)) &&
          (previous?.value === 'break' || previous?.value === 'continue' || previous?.value === 'debugger' || previous?.breakLabel)) expression = true;
      const token = { start: i, depth: stack.length, type: 'punctuation', statementStart };
      statementStart = false;
      if (c === "'" || c === '"') { i = quoted(i, c); token.type = 'string'; expression = false; }
      else if (c === '`') { i = template(i); token.type = 'template'; expression = false; }
      else if (c === '/' && expression) { i = regexp(i); token.type = 'regex'; expression = false; }
      else if (identifierStart.test(c)) {
        while (++i < source.length && identifierPart.test(source[i])) { /* identifier */ }
        token.type = 'identifier';
        const word = source.slice(token.start, i);
        token.statement = statementKeywords.has(word) && previous?.value !== '.' && previous?.value !== '?.';
        expression = previous?.value !== '.' && previous?.value !== '?.' && expressionKeywords.has(word);
        token.breakLabel = previous?.value === 'break' || previous?.value === 'continue';
        if (word === 'class' && previous?.value !== '.' && previous?.value !== '?.') classes.push({ depth: stack.length,
          declaration: token.statementStart || /^(export|default)$/.test(previous?.value || '') });
        statementStart = /^(else|do|try|finally)$/.test(word);
      } else if (/[0-9]/.test(c) || c === '.' && /[0-9]/.test(next || '')) {
        while (++i < source.length && /[\w.$\u0080-\uffff]/u.test(source[i])) { /* entire numeric spelling */ }
        token.type = 'number'; expression = false;
      } else if ('([{'.includes(c)) {
        const control = c === '(' && (/^(if|for|while|with|switch|catch)$/.test(previous?.value || '') ||
          previous?.value === 'await' && tokens.at(-2)?.value === 'for');
        // A function body closes an expression after `= function`, but a
        // declaration/control block permits a following regex statement.
        let functionDeclaration;
        if (c === '(') {
          const from = Math.max(0, tokens.length - 4);
          for (let k = tokens.length - 1; k >= from; k--) {
            if (tokens[k].value === 'function') {
              functionDeclaration = tokens[k].statementStart || /^(export|default)$/.test(tokens[k - 1]?.value || '') ||
                tokens[k - 1]?.value === 'async' && tokens[k - 1].statementStart;
              break;
            }
            if (!/^(\*|[$\w]+)$/.test(tokens[k].value)) break;
          }
        }
        const classBody = c === '{' && classes.at(-1)?.depth === stack.length ? classes.pop() : null;
        const block = c === '{' && (token.statementStart || classBody || !expression || previous?.control || /^(;|}|else|do|try|finally|=>)$/.test(previous?.value || ''));
        const closesExpression = c === '{' && (!block || previous?.value === '=>' || previous?.functionDeclaration === false || classBody?.declaration === false);
        stack.push({ value: c, index: tokens.length, control, functionDeclaration, closesExpression });
        i++; expression = true; statementStart = !!block;
      } else if (')]}'.includes(c)) {
        const open = stack.pop();
        if (!open || '([{'.indexOf(open.value) !== ')]}'.indexOf(c)) { failed = true; break; }
        token.depth = stack.length; token.control = open.control; token.functionDeclaration = open.functionDeclaration;
        token.block = c === '}' && !open.closesExpression;
        token.pair = open.index; tokens[open.index].pair = tokens.length;
        i++; expression = c === ')' ? open.control : c === '}' && !open.closesExpression;
        statementStart = !!expression;
      } else {
        // Escaped identifiers and unknown lexical forms are not static metadata.
        if (!';,:.?~!+-*/%&|^<=>'.includes(c)) { failed = true; break; }
        const operator = operators.exec(source.slice(i));
        i += operator ? operator[0].length : 1;
        if (!operator || !['++', '--'].includes(operator[0])) expression = c !== '.';
        statementStart = c === ';' || c === ':' && previous?.statementStart && previous.type === 'identifier';
      }
      token.end = i; token.value = source.slice(token.start, i); tokens.push(token);
    }
    if (stack.length || interpolation) failed = true;
    return { tokens, end: i };
  };
  const result = code(0);
  return failed ? null : result.tokens;
}

function staticMetadataDeclaration(source, name, exported = false) {
  const tokens = metadataTokens(source);
  if (!tokens) return null;
  const bindingNames = (at, depth = 0) => {
    const token = tokens[at];
    if (!token || depth > 64) return null;
    if (token.type === 'identifier') return { names: [token.value], end: at + 1 };
    if (token.value !== '[' && token.value !== '{') return null;
    const names = [], stop = token.pair, object = token.value === '{';
    let j = at + 1;
    while (j < stop) {
      if (tokens[j].value === ',') { j++; continue; }
      const rest = tokens.slice(j, j + 3).every(t => t.value === '.') && tokens[j + 2]?.value === '.';
      if (rest) j += 3;
      else if (object) {
        const key = tokens[j], end = (key.pair ?? j) + 1;
        if (tokens[end]?.value === ':') j = end + 1;
        else if (key.type !== 'identifier') return null;
      }
      const binding = bindingNames(j, depth + 1);
      if (!binding) return null;
      names.push(...binding.names); j = binding.end;
      // Default expressions are references, not additional bindings.
      if (tokens[j]?.value === '=') {
        j++;
        while (j < stop && !(tokens[j].depth === token.depth + 1 && tokens[j].value === ',')) j++;
      }
      if (j < stop && tokens[j].value !== ',') return null;
    }
    return { names, end: stop + 1 };
  };
  const declarations = [];
  for (let i = 0; i < tokens.length; i++) {
    const keyword = tokens[i];
    if (keyword.type === 'identifier' && keyword.value === name &&
        (/^(function|class)$/.test(tokens[i - 1]?.value || '') || tokens[i - 1]?.value === '*' && tokens[i - 2]?.value === 'function')) return null;
    if (keyword.type !== 'identifier' || !/^(const|let|var)$/.test(keyword.value) || /^(\.|\?\.)$/.test(tokens[i - 1]?.value || '')) continue;
    let j = i + 1;
    while (j < tokens.length) {
      const binding = bindingNames(j);
      if (!binding) break;
      if (binding.names.includes(name)) declarations.push({ keyword: i, at: j, simple: binding.end === j + 1 });
      j = binding.end;
      while (j < tokens.length) {
        const token = tokens[j];
        if (token.depth < keyword.depth || token.depth === keyword.depth &&
            (token.value === ',' || token.value === ';' || token.statement)) break;
        j++;
      }
      if (tokens[j]?.value !== ',') break;
      j++;
    }
  }
  if (declarations.length !== 1) return null;
  const { keyword, at, simple } = declarations[0];
  if (!simple || at !== keyword + 1 || tokens[keyword].value !== 'const' || tokens[keyword].depth !== 0 || tokens[at + 1]?.value !== '=') return null;
  if (tokens.some((token, i) => token.type === 'identifier' && token.value === name && i !== at &&
      tokens[i - 1]?.value !== '.' && tokens[i - 1]?.value !== '?.' &&
      (/^(=|\+=|-=|\*=|\/=|%=|\*\*=|&&=|\|\|=|\?\?=|&=|\|=|\^=|<<=|>>=|>>>=|\+\+|--)$/.test(tokens[i + 1]?.value || '') ||
        /^(\+\+|--)$/.test(tokens[i - 1]?.value || '')))) return null;
  const hasExport = tokens[keyword - 1]?.value === 'export', start = hasExport ? keyword - 1 : keyword;
  const previous = tokens[start - 1];
  const canEndStatement = previous && (['string', 'number', 'template', 'regex'].includes(previous.type) ||
    previous.type === 'identifier' && !/^(export|default|const|let|var|if|for|while|else|do|try|finally|function|class|new|throw|return|yield|await|case|delete|void|typeof|in|instanceof)$/.test(previous.value) ||
    /^(\)|\]|}|\+\+|--)$/.test(previous.value) && !previous.control && previous.functionDeclaration === undefined);
  if (exported && !hasExport || previous && previous.value !== ';' && !previous.block &&
      !(canEndStatement && /[\r\n\u2028\u2029]/.test(source.slice(previous.end, tokens[start].start)))) return null;
  return { tokens, at };
}

// IP_REMOVED trong js/assets.js: GLB gỡ vì bản quyền (21/10/2026) — game không nạp, bản dựng phát hành KHÔNG được chứa.
// Dạng trong code: new Set(['baotang', 'dennghe', …].map((n) => 'assets/' + n + '.glb')).
export function parseIpRemoved(assetsJs) {
  const m = assetsJs.match(/IP_REMOVED\s*=\s*new Set\(\[([\s\S]*?)\]\.map\(\(n\)\s*=>\s*'assets\/'\s*\+\s*n\s*\+\s*'\.glb'\)\)/);
  if (!m) return null;
  return new Set([...m[1].matchAll(/'([A-Za-z0-9_\-]+)'/g)].map((x) => 'assets/' + x[1] + '.glb'));
}

// Đọc dữ liệu registry, KHÔNG import module game (location/QA không thuộc công cụ build).
export function parseLmReplaces(registryJs) {
  const src = registryJs.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  const m = src.match(/\bLM_REPLACES\s*=\s*\{([^{}]*)\}\s*;/);
  if (!m) return null;
  const urls = new Set();
  const rest = m[1].replace(/(?:[A-Za-z0-9_]+|['"][A-Za-z0-9_-]+['"])\s*:\s*(['"])(assets\/[A-Za-z0-9_/-]+\.glb)\1\s*(?:,|$)/g,
    (_, quote, url) => { urls.add(url); return ''; });
  return rest.trim() ? null : urls;
}

// IDs are independent of code references: a removed loader cannot erase a ban.
export function releaseBanReasons(read) {
  const policy = JSON.parse(read('tools/release_ban.json'));
  if (!policy || !Array.isArray(policy.ids) || policy.ids.some(id => typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) ||
      typeof policy.fromIpRemoved !== 'boolean' || typeof policy.fromLmReplaces !== 'boolean' ||
      !policy.pending || typeof policy.pending !== 'object' || Array.isArray(policy.pending)) {
    throw new Error('Không đọc được tools/release_ban.json: ids, fromIpRemoved, fromLmReplaces, pending không hợp lệ');
  }
  const reasons = new Map();
  const add = (id, why) => {
    id = id.toLowerCase();
    reasons.set(id, reasons.has(id) ? reasons.get(id) + '; ' + why : why);
  };
  for (const id of policy.ids) add(id, 'tools/release_ban.json ids');
  for (const [enabled, urls, why] of [
    [policy.fromIpRemoved, () => parseIpRemoved(read('js/assets.js')), 'IP_REMOVED: gỡ vì bản quyền'],
    [policy.fromLmReplaces, () => parseLmReplaces(read('js/lm/registry.js')), 'LM_REPLACES: đã thay bằng thủ tục'],
  ]) {
    if (!enabled) continue;
    const parsed = urls();
    if (!parsed) throw new Error(`Không đọc được ${why.split(':')[0]} (cập nhật tools/asset_urls.mjs)`);
    for (const url of parsed) add(url.slice(url.lastIndexOf('/') + 1, -4), why);
  }
  // pending chỉ ghi tiến độ; tuyệt đối không dùng nó để trừ URL hoặc miễn ids đã cấm.
  return reasons;
}

export function releaseBanReason(url, reasons) {
  const m = String(url).replace(/\\/g, '/').match(/(?:^|\/)([A-Za-z0-9_-]+)\.glb(?:\.part\d+)?(?:[?#].*)?$/i);
  return m ? reasons.get(m[1].toLowerCase()) || null : null;
}

// Chạy trên TOÀN BỘ danh sách đầu ra, gồm cả tệp manifest và phần GLB chia nhỏ.
export function releaseBanErrors(paths, reasons) {
  return [...paths].flatMap(url => {
    const why = releaseBanReason(url, reasons);
    return why ? [`TỪ CHỐI: ${url} bị cấm phát hành (${why})`] : [];
  });
}

export function releaseGlbUrls(read) {
  const reasons = releaseBanReasons(read);
  return collectGlbUrls(read).filter(url => !releaseBanReason(url, reasons));
}

// OVERSIZE trong js/assets.js: bản gốc quá khổ — bản dựng Cloudflare phát hành dưới dạng <tệp>.part<i> (js/glbparts.js).
// Dạng trong code: const OVERSIZE = new Set(['assets/baotang.glb', …]);
export function parseOversize(assetsJs) {
  const m = assetsJs.match(/const OVERSIZE\s*=\s*new Set\(\[([^\]]*)\]\)/);
  if (!m) return null;
  return new Set([...m[1].matchAll(/'(assets\/[A-Za-z0-9_/\-.]+\.glb)'/g)].map((x) => x[1]));
}

// GLB_PART_BYTES trong js/glbparts.js (dạng `a * b * …`, số nguyên dương) — cỡ mỗi phần; client và bản dựng dùng CÙNG giá trị.
export const GLB_PARTS_FILE = 'js/glbparts.js';
export function parseGlbPartBytes(glbPartsJs) {
  const declaration = staticMetadataDeclaration(glbPartsJs, 'GLB_PART_BYTES', true);
  if (!declaration) return null;
  const { tokens, at } = declaration;
  let value = 1, i = at + 2;
  while (i < tokens.length) {
    const factor = tokens[i++];
    if (factor.type !== 'number' || !/^[1-9][0-9]*$/.test(factor.value)) return null;
    value *= Number(factor.value);
    if (!Number.isSafeInteger(value) || value <= 0) return null;
    if (tokens[i]?.value === ';') return value;
    if (tokens[i++]?.value !== '*') return null;
  }
  return null;
}

// Cắt một tệp `size` byte thành các phần `part` byte (phần cuối là phần còn lại): [{ i, path, start, end, size }] (end loại trừ).
export function splitPlan(p, size, part) {
  if (!(part > 0) || !(size > 0)) throw new Error(`splitPlan ${p}: cỡ ${size} / phần ${part} không hợp lệ`);
  const n = Math.ceil(size / part), r = [];
  for (let i = 0; i < n; i++) {
    const start = i * part, end = Math.min(size, start + part);
    r.push({ i, path: `${p}.part${i}`, start, end, size: end - start });
  }
  return r;
}

export const liteOf =(u) => u.replace(/^assets\//, 'assets_lite/');
