import * as THREE from 'three';
import FALLBACK from '../../../content/nq/rooms/truyen_thong.json' with {type:'json'};
import {contentTable, contentText, drawUiText, isUiText, uiFormat, uiJoin, uiPlain, uiSlice, uiWrap} from '../../shared/ui_text.js';
import {checkTier} from '../kit.js';

const DEFAULTS = contentTable(FALLBACK, 'content/nq/rooms/truyen_thong.json').strings;
const PANEL_COUNT = 12;
const KEYS = Object.freeze([...Array.from({length:PANEL_COUNT}, (_,i) => 'panel_' + (i+1).toString().padStart(2,'0')), 'names', 'sources', 'dedication', 'spare']);
const ALTERNATES = Object.freeze({title:'roomTitle', names:'figuresTitle', sources:'sourcesBoard'});
// Paper frame aspect (width/height) per atlas tile, equal to its quad in rooms/truyen_thong.js:
// north panels 1.23x1.38 m, west panels .77x1.38 m, reading stands 1.23x1.43 m.
const ASPECTS = Object.freeze(KEYS.map((_,i) => i < 6 ? 1.23/1.38 : i < PANEL_COUNT ? .77/1.38 : i < PANEL_COUNT+3 ? 1.23/1.43 : 1));
const ownerDate = /^\d{4}-\d{2}-\d{2}$/;

function sourceUrl(source) {
  const values = typeof source === 'string' ? [source] : [source?.url, source?.href];
  for (const value of values) {
    if (typeof value !== 'string') continue;
    try {
      const url = new URL(value);
      if (['http:','https:'].includes(url.protocol) && url.hostname) return url;
    } catch { /* Try the alternate URL field, if present. */ }
  }
  return null;
}
function caption(strings, key, lang) {
  for (const candidate of [key, ALTERNATES[key]].filter(Boolean)) {
    try { return contentText(strings, candidate, lang); }
    catch (error) { if (!(error instanceof TypeError)) throw error; }
  }
  return contentText(DEFAULTS, key, lang);
}
function domainText(sources, index, lang) {
  const source = sources[index];
  if (typeof source?.domain === 'string' && source.domain.trim()) return contentText(source, 'domain', lang);
  const text = typeof source === 'string' ? contentText(sources, [index], lang) : contentText(source, sourceUrl(source.url) ? 'url' : 'href', lang);
  const plain = uiPlain(text);
  // Slice the original registered URL token; URL parsing supplies validation only.
  const authority = /^\s*https?:\/*(?:[^/@?#]*@)?(?:www\.)?(\[[^\]]+\]|[^/:?#]+)/i.exec(plain);
  if (!authority) throw new TypeError('nq_source_host');
  const start = authority[0].length - authority[1].length;
  return uiSlice(text, start, start + authority[1].length);
}

export function visibleMilestones(history) {
  const rows = Array.isArray(history) ? history : history?.milestones;
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => row && Number.isFinite(row.year) && row.approved === true
    && Array.isArray(row.sources) && row.sources.some(source => sourceUrl(source))
    && (row.conf === 'H' || row.conf === 'M' || (row.conf === 'L' && ownerDate.test(row.ownerOk) && typeof row.ownerQ === 'string' && !!row.ownerQ.trim())))
    .slice().sort((a,b) => a.year - b.year || (a.id ?? '').localeCompare(b.id ?? ''));
}

export function exhibitEntries(history, strings, lang = 'vi') {
  return visibleMilestones(history).map((row, index) => {
    const domains = row.sources.flatMap((source, i) => sourceUrl(source) ? [domainText(row.sources, i, lang)] : []);
    return Object.freeze({
      id:typeof row.id === 'string' && row.id ? row.id : 'y' + row.year + '_' + (index+1),
      year:row.year,
      text:contentText(row, 'text', lang),
      sourceLine:uiFormat(caption(strings, 'source', lang), {domain:domains[0]}),
      domains:Object.freeze(domains),
      pending:row.conf !== 'H' && !row.ownerOk
    });
  });
}

export function panelGroups(entries, count = PANEL_COUNT) {
  if (!Array.isArray(entries) || !Number.isInteger(count) || count < 1) throw new TypeError('nq_panel_groups');
  const size = Math.floor(entries.length / count), remainder = entries.length % count;
  let cursor = 0;
  return Array.from({length:count}, (_,i) => {
    const next = cursor + size + (i < remainder ? 1 : 0), group = entries.slice(cursor, next);
    cursor = next;
    return group;
  });
}

export function visibleNames(plaques, lang = 'vi') {
  const figures = Array.isArray(plaques) ? plaques : plaques?.figures;
  if (!Array.isArray(figures)) return [];
  return figures.filter(figure => figure?.approved === true).map(figure => contentText(figure, 'name', lang));
}

function checkedContent({entries, names, dedication, strings, lang}) {
  if (!Array.isArray(entries) || !Array.isArray(names) || (lang !== 'vi' && lang !== 'en')
    || (strings != null && typeof strings !== 'object')) throw new TypeError('nq_atlas_content');
  for (const entry of entries) {
    if (!entry || !Number.isFinite(entry.year) || !isUiText(entry.text) || !isUiText(entry.sourceLine)
      || (entry.domains !== undefined && (!Array.isArray(entry.domains) || !entry.domains.every(isUiText)))) throw new TypeError('nq_atlas_text');
  }
  if (!names.every(isUiText)) throw new TypeError('nq_atlas_names');
  const thanks = [];
  if (dedication != null) {
    if (typeof dedication !== 'object') throw new TypeError('nq_atlas_dedication');
    // The table arrives registered at its importer. Never re-register injected data.
    if (dedication.text != null) thanks.push(contentText(dedication, 'text', lang));
    if (dedication.signature != null) thanks.push(contentText(dedication, 'signature', lang));
  }
  return thanks;
}

export function createExhibitAtlas({tier = 1, entries = [], names = [], dedication = null, strings = DEFAULTS, lang = 'vi'} = {}) {
  checkTier(tier);
  let state = {entries, names, dedication, strings, lang};
  checkedContent(state);
  const canvas = document.createElement('canvas'), size = tier < 2 ? 1024 : 2048, tile = size / 4;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('nq_atlas_context');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  let disposed = false;
  const uv = key => {
    const index = KEYS.indexOf(key);
    if (index < 0) throw new TypeError('nq_atlas_key');
    const x = index % 4, y = Math.floor(index / 4), inset = 2 / size;
    // The paper frame is left-aligned in its tile and keeps the quad's aspect, so type is not stretched.
    return Object.freeze({u0:x/4+inset, v0:1-(y+1)/4+inset, u1:x/4+ASPECTS[index]/4-inset, v1:1-y/4-inset});
  };
  function paintTile(index, blocks) {
    const x = index % 4 * tile, y = Math.floor(index / 4) * tile;
    ctx.fillStyle = '#76503a';ctx.fillRect(x,y,tile,tile);
    ctx.strokeStyle = '#69442f';ctx.lineWidth = tile/180;
    for (let k=0;k<18;k++) {
      const at = y + (k+.5) * tile/18;
      ctx.beginPath();ctx.moveTo(x,at);ctx.bezierCurveTo(x+tile*.3,at+tile*.012,x+tile*.7,at-tile*.013,x+tile,at);ctx.stroke();
    }
    if (!blocks.length) return;
    const paper = tile*ASPECTS[index], margin = tile*.065, width = paper-2*margin, height = tile-2*margin;
    ctx.fillStyle = '#eee4ca';ctx.fillRect(x+margin*.6,y+margin*.6,paper-margin*1.2,tile-margin*1.2);
    // Lossless wrapping: fit all lines by reducing the type and leading together.
    // There is no line cap, slice, ellipsis, maxWidth squeeze or dropped record.
    let fontSize = tile*.075, layout, total;
    for (let attempt=0;attempt<100;attempt++) {
      layout = blocks.map(block => {
        const font = fontSize*(block.kind === 'year' ? 1.34 : block.kind === 'source' ? (block.compact ? .65 : .85) : 1);
        ctx.font = (block.kind === 'year' ? '600 ' : '400 ') + font + 'px "Be Vietnam Pro", sans-serif';
        return {...block, font, lines:uiWrap(block.text, width, text => ctx.measureText(text).width)};
      });
      total = layout.reduce((n,block) => n + block.lines.length*block.font*1.24 + fontSize*.38, 0);
      if (total <= height) break;
      fontSize *= Math.min(.94, height/total*.98);
    }
    let baseline = y+margin;
    ctx.textAlign = 'left';ctx.textBaseline = 'top';
    for (const block of layout) {
      ctx.font = (block.kind === 'year' ? '600 ' : '400 ') + block.font + 'px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = block.kind === 'source' ? '#425956' : '#293b3d';
      for (const line of block.lines) {drawUiText(ctx,line,x+margin,baseline);baseline+=block.font*1.24;}
      baseline += fontSize*.38;
    }
  }
  function repaint(thanks) {
    const {entries:current, names:people, strings:labels, lang:language} = state;
    const groups = panelGroups(current);
    for (let i=0;i<PANEL_COUNT;i++) {
      const blocks = groups[i].flatMap(entry => [
        {text:uiFormat(caption(labels,'year',language), {year:entry.year}), kind:'year'},
        {text:entry.text, kind:'body'},
        // The pending marker shares the smaller source footer so it does not
        // force the entire panel's body type to shrink. Keep both tokens intact.
        {text:entry.pending ? uiJoin([entry.sourceLine,caption(labels,'pending',language)], ' · ') : entry.sourceLine, kind:'source', compact:entry.pending}
      ]);
      if (i===0 && blocks.length) blocks.unshift({text:caption(labels,'title',language),kind:'source'});
      paintTile(i,blocks);
    }
    paintTile(12,people.length ? [{text:caption(labels,'names',language),kind:'year'}, ...people.map(text=>({text,kind:'body'}))] : []);
    const domains = new Map();
    for (const entry of current) for (const domain of entry.domains ?? []) {
      const key = uiPlain(domain).toLowerCase();
      if (!domains.has(key)) domains.set(key,domain);
    }
    paintTile(13,domains.size ? [{text:caption(labels,'sources',language),kind:'year'}, ...[...domains.values()].map(text=>({text,kind:'body'}))] : []);
    paintTile(14,thanks.map(text=>({text,kind:'body'})));
    paintTile(15,[]);
    texture.needsUpdate = true;
  }
  try {repaint(checkedContent(state));}
  catch (error) {texture.dispose();canvas.width=canvas.height=0;throw error;}
  return {
    texture, uv,
    update(next = {}) {
      if (disposed) return;
      const candidate = {...state,...next}, thanks = checkedContent(candidate);
      state = candidate;repaint(thanks);
    },
    dispose() {
      if (disposed) return;
      disposed = true;texture.dispose();canvas.width=canvas.height=0;
      state = null;
    }
  };
}
