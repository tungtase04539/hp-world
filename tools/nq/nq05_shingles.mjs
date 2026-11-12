#!/usr/bin/env node
// Hash factual reference pages in memory. No article text, cookies or dependencies are persisted.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const N = 9;
export const HASH_HEX = 12;
const MAX_BODY = 2_000_000;
const MAX_FIXTURE = 256 * 1024;
const ROOT = new URL('../../', import.meta.url);
const SUPPORTING_URLS = [
  'https://doanhnhan.baophapluat.vn/moc-ha-ngay-tro-ve-lang-nghe-nhip-dap-tuoi-18-sau-20-nam-tri-an-thay-co-duoi-mai-truong-ngo-quyen-tp-hai-phong.md',
  'https://thptngoquyen.haiphong.edu.vn/gioi-thieu/c/576',
  'https://baodauthau.vn/hai-phong-123-ty-dong-dau-tu-nang-cap-xay-moi-truong-thpt-ngo-quyen-post195005.html',
  'https://en.haiphong.gov.vn/news/hai-phong-heroic-memories-of-popular-places-780134',
];
export const normalizeWords = text => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
export function hashesForWords(words) {
  const hashes = [];
  for (let i = 0; i + N <= words.length; i++) hashes.push(createHash('sha256').update(words.slice(i, i + N).join(' ')).digest('hex').slice(0, HASH_HEX));
  return hashes;
}
export function stripTags(html) {
  const entities = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
    agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', aelig: 'æ',
    egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë', igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï',
    ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', oslash: 'ø',
    ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü', yacute: 'ý', yuml: 'ÿ', ccedil: 'ç', ntilde: 'ñ',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
  };
  return html.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? ' ';
      const code = entity[1].toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
      return code >= 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' ';
    });
}
export function fetchURL(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new TypeError('HTTPS reference URL required');
  if (parsed.hostname === 'vi.wikipedia.org' && parsed.pathname.startsWith('/wiki/')) {
    const title = decodeURIComponent(parsed.pathname.slice('/wiki/'.length));
    return 'https://vi.wikipedia.org/api/rest_v1/page/html/' + encodeURIComponent(title);
  }
  return parsed.href;
}
function contentURLs() {
  const urls = new Set(SUPPORTING_URLS);
  function walk(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value.sources)) for (const source of value.sources) urls.add(source.url);
    for (const child of Object.values(value)) if (child && typeof child === 'object') walk(child);
  }
  for (const file of ['content/nq/history.json', 'content/nq/plaques.json']) walk(JSON.parse(readFileSync(new URL(file, ROOT), 'utf8')));
  return [...urls].sort();
}
async function getSource(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let status = 0, reader;
  try {
    const response = await fetch(fetchURL(url), { method: 'GET', headers: { 'User-Agent': 'content-check/1' }, credentials: 'omit', signal: controller.signal });
    status = response.status;
    if (!response.ok) { await response.body?.cancel(); throw new Error('HTTP ' + status); }
    if (Number(response.headers.get('content-length')) > MAX_BODY) { await response.body?.cancel(); throw new Error('body over 2 MB'); }
    reader = response.body?.getReader();
    if (!reader) throw new Error('empty body');
    const chunks = []; let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY) { await reader.cancel(); throw new Error('body over 2 MB'); }
      chunks.push(value);
    }
    const html = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    const words = normalizeWords(stripTags(html));
    if (words.length < N) throw new Error('fewer than nine words');
    const hashes = hashesForWords(words);
    return { metadata: { url, ok: true, status, words: words.length, count: hashes.length }, hashes };
  } catch (error) {
    // Only metadata is emitted; never log a response or a source-text excerpt.
    console.error(JSON.stringify({ url, status, error: error.name === 'AbortError' ? '20 s deadline' : error.message }));
    return { metadata: { url, ok: false, status, words: 0, count: 0 }, hashes: [] };
  } finally { clearTimeout(timer); reader?.releaseLock(); }
}
export async function main() {
  const sources = [], hashes = new Set();
  for (const url of contentURLs()) {
    const result = await getSource(url); sources.push(result.metadata);
    for (const hash of result.hashes) hashes.add(hash);
    console.log(JSON.stringify({ ...result.metadata, hashDigest: createHash('sha256').update([...new Set(result.hashes)].sort().join('\n')).digest('hex') }));
  }
  const fixture = { schema: 'nq.shingles/1', n: N, hashHex: HASH_HEX, fetchedAt: new Date().toISOString(), sources, hashes: [...hashes].sort() };
  const bytes = JSON.stringify(fixture) + '\n';
  const ok = sources.filter(source => source.ok).length;
  const school = sources.some(source => source.ok && new URL(source.url).hostname === 'vi.wikipedia.org' && decodeURIComponent(source.url).includes('Ngô_Quyền'));
  if (ok < 6 || !school) throw new Error(`Source coverage incomplete: ${ok} ok; school=${school}`);
  if (Buffer.byteLength(bytes) > MAX_FIXTURE) throw new Error(`Fixture exceeds 256 KiB: ${Buffer.byteLength(bytes)} bytes; no hashes omitted`);
  const target = new URL('tests/nq/nq05_source_shingles.json', ROOT);
  let previous;
  try { previous = JSON.parse(readFileSync(target, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  writeFileSync(target, bytes);
  if (previous) {
    const before = new Set(previous.hashes);
    console.log(JSON.stringify({ drift: { sameHashes: JSON.stringify(previous.hashes) === JSON.stringify(fixture.hashes), added: fixture.hashes.filter(hash => !before.has(hash)).length, removed: previous.hashes.filter(hash => !hashes.has(hash)).length, sources: sources.map(source => ({ url: source.url, beforeWords: previous.sources.find(old => old.url === source.url)?.words ?? null, afterWords: source.words })) } }));
  }
  console.log(JSON.stringify({ written: 'tests/nq/nq05_source_shingles.json', sourcesOk: ok, hashes: hashes.size, bytes: Buffer.byteLength(bytes) }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
