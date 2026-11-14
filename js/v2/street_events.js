import numberCopy from '../../content/v2/ui/nametags.json' with { type: 'json' };
import { on } from '../gamehooks.js';
import { lang } from '../i18n.js';
import { streetEventsAt, streetScheduleForDay } from '../shared/v2/world/street.js';
import { zoneOf } from '../shared/v2/world/objects.js';
import { gameTime, gameHourFloat } from '../shared/v2/clock.js';
import worldCopy from '../../content/v2/world_copy.json' with { type: 'json' };
import eventCopy from '../../content/v2/events.json' with { type: 'json' };
import objectCopy from '../../content/v2/objects.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain, uiFormat } from '../shared/ui_text.js';

const NUMBER_COPY = contentTable(numberCopy, 'content/v2/ui/nametags.json');
const COPY = contentTable(worldCopy, 'content/v2/world_copy.json');
const EVENTS = contentTable(eventCopy, 'content/v2/events.json');
const OBJECTS = contentTable(objectCopy, 'content/v2/objects.json');

export const localText = value => typeof value === 'string' ? value : value?.[lang] ?? value?.vi ?? '';
export function copyText(tables, group, key, vars = {}) {
  const text = localText(tables?.world_copy?.ui?.[group]?.[key]);
  return text ? text.replace(/\{(\w+)\}/g, (token, k) => Object.hasOwn(vars, k) ? String(vars[k]) : token) : (lang === 'en' ? 'Content unavailable' : 'Nội dung tạm chưa có');
}
export const eventIcon = type => ({ mua_rao: 'evt-mua-rao', tau_vao: 'evt-tau-vao-cang', xe_chet_may: 'evt-xe-chet-may', khach_lac: 'evt-khach-lac', dam_cuoi: 'evt-dam-cuoi', cho_phien: 'evt-cho-phien', ca_ve_ben: 'evt-ca-ve-ben', ket_xe: 'evt-ket-xe', mat_dien: 'evt-mat-dien', le_den_dinh: 'evt-le-den-dinh', chim_song_long: 'evt-chim-meo', dem_nhac: 'evt-dem-nhac' }[type] || 'tr-lich-gio');
const hash = text => { let n = 2166136261; for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return n; };
export function eventPresentation(tables, event, nowMs) {
  const variants = tables.world_copy?.variants?.length ? tables.world_copy.variants : tables.events?.variants || [];
  const options = variants.filter(v => v.typeId === event.type);
  const variant = options[hash(event.id) % options.length];
  const zone = tables.transit_geo.zones.find(z => z.id === event.zone);
  const vars = { zone: localText(zone?.name) || event.zone, hours: Math.max(0, Math.ceil(event.endHour - gameHourFloat(nowMs))) };
  const fill = v => localText(v).replace(/\{(\w+)\}/g, (s, k) => vars[k] ?? s);
  const lead = fill(variant?.lead) || localText(tables.events.rows.find(r => r.id === event.type)?.title);
  const position = tables.events.positions?.find(p => p.typeId === event.type && p.zone === event.zone);
  return { ...event, label: lead, lead, tail: fill(variant?.tail), benefit: fill(variant?.benefit), position: position ? { x: position.x, z: position.z, id: position.id, label: lead, kind: 'event' } : null, icon: eventIcon(event.type) };
}

// Keep marker state serializable; the painter mints from these canonical keys.
export function eventLabelRef(tables, event) {
  const copy = !!tables.world_copy?.variants?.length;
  const variants = copy ? tables.world_copy.variants : tables.events?.variants || [];
  const options = variants.filter(v => v.typeId === event.type);
  const variant = options[hash(event.id) % options.length];
  if (localText(variant?.lead)) {
    const index = (copy ? COPY : EVENTS).variants.findIndex(v => v.id === variant.id);
    return { table: copy ? 'copy' : 'events', key: ['variants', index, 'lead'] };
  }
  return { table: 'events', key: ['rows', EVENTS.rows.findIndex(r => r.id === event.type), 'title'] };
}

/** Exact adjacency of the shared seed Voronoi cells inside the playable disc.
 * Intersect each seed-pair bisector with all closer-seed half planes. This is
 * topology only: player classification always calls G15a zoneOf. */
export function zoneAdjacency(tables) {
  const zones = tables.transit_geo.zones, radius = tables.transit_geo.playRadiusM;
  const points = zones.flatMap(z => z.seeds.map(p => ({ zone: z.id, x: p[0], z: p[1] })));
  const out = Object.fromEntries(zones.map(z => [z.id, new Set()]));
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const a = points[i], b = points[j];
    if (a.zone === b.zone) continue;
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    if (length < 1e-8) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, ux = -dz / length, uz = dx / length;
    const dot = mx * ux + mz * uz, c = mx * mx + mz * mz - radius * radius, disc = dot * dot - c;
    if (disc <= 0) continue;
    let lo = -dot - Math.sqrt(disc), hi = -dot + Math.sqrt(disc);
    for (const q of points) {
      const nx = q.x - a.x, nz = q.z - a.z;
      const lhs = 2 * (ux * nx + uz * nz), rhs = q.x * q.x + q.z * q.z - a.x * a.x - a.z * a.z - 2 * (mx * nx + mz * nz);
      if (Math.abs(lhs) < 1e-10) { if (rhs < -1e-7) { hi = lo; break; } }
      else if (lhs > 0) hi = Math.min(hi, rhs / lhs);
      else lo = Math.max(lo, rhs / lhs);
    }
    if (hi - lo > 1e-6) { out[a.zone].add(b.zone); out[b.zone].add(a.zone); }
  }
  return Object.fromEntries(zones.map(z => [z.id, Object.freeze([...out[z.id]].sort())]));
}
export function activeStreetEvents(tables, now) {
  return tables.transit_geo.zones.flatMap(z => { const a = streetEventsAt(tables, z.id, Math.floor(now)); return Array.isArray(a) ? a : []; });
}
export function markerQuota(tables, activeCount, tier) {
  const remaining = tier <= 1 ? Math.max(0, 60 - tables.transit.positions.length) : Infinity;
  const events = Math.min(remaining, activeCount);
  return { events, objects: remaining === Infinity ? Infinity : remaining - events, transit: tables.transit.positions.length };
}

/** map2 draw is rendering only. Actions are provided by the G15 HTML cards. */
export function clusterMarkers(rows, draw, limit = Infinity) {
  const visible = rows.map(row => { const [sx, sy] = draw.project(row.x, row.z); return { ...row, sx, sy, count: 1 }; })
    .filter(p => p.sx >= 0 && p.sy >= 0 && p.sx <= draw.width && p.sy <= draw.height)
    .sort((a, b) => String(a.id).localeCompare(String(b.id), 'en'));
  const grouped = [];
  while (visible.length) {
    const first = visible.shift(), near = [first];
    for (let i = visible.length - 1; i >= 0; i--) if (Math.hypot(visible[i].sx - first.sx, visible[i].sy - first.sy) <= 48) near.push(...visible.splice(i, 1));
    if (near.length > 6) grouped.push({ ...first, sx: near.reduce((s, p) => s + p.sx, 0) / near.length, sy: near.reduce((s, p) => s + p.sy, 0) / near.length, count: near.length });
    else grouped.push(...near);
  }
  if (limit <= 0) return [];
  // Preserve representation of every visible point when the quota requires more
  // clustering. Merge the nearest deterministic pair, never hide transit routes.
  while (grouped.length > limit) {
    let ai = 0, bi = 1, best = Infinity;
    for (let i = 0; i < grouped.length; i++) for (let j = i + 1; j < grouped.length; j++) {
      const d = Math.hypot(grouped[i].sx - grouped[j].sx, grouped[i].sy - grouped[j].sy);
      if (d < best) { best = d; ai = i; bi = j; }
    }
    const a = grouped[ai], b = grouped[bi], count = a.count + b.count;
    grouped[ai] = { ...a, sx: (a.sx * a.count + b.sx * b.count) / count, sy: (a.sy * a.count + b.sy * b.count) / count, count };
    grouped.splice(bi, 1);
  }
  return grouped;
}
export function drawWorldMarkers(rows, draw, { shape = 'circle', limit = Infinity, pulse = false, realNow = 0, icons = null } = {}) {
  const markers = clusterMarkers(rows, draw, limit), o = draw.ctx;
  o.save(); o.font = '600 12px "Be Vietnam Pro", sans-serif'; o.textAlign = 'center'; o.textBaseline = 'middle';
  for (const p of markers) {
    const r = p.count > 1 ? 16 : shape === 'diamond' ? 14 : 10;
    o.beginPath();
    if (p.count === 1 && shape === 'diamond') { o.moveTo(p.sx, p.sy - r); o.lineTo(p.sx + r, p.sy); o.lineTo(p.sx, p.sy + r); o.lineTo(p.sx - r, p.sy); o.closePath(); }
    else o.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    o.fillStyle = shape === 'diamond' ? '#F6B93B' : '#5C6166'; o.strokeStyle = '#FFF6E6'; o.lineWidth = 2; o.fill(); o.stroke();
    if (p.count > 1) { o.fillStyle = '#FFF6E6'; if(Number.isSafeInteger(p.count)&&p.count>=0&&p.count<=rows.length)drawUiText(o,uiFormat(contentText(NUMBER_COPY,'disc'),{d:p.count}),p.sx,p.sy); }
    else {
      const glyph=icons?.image?.(p.icon,shape==='diamond'?'#243233':'#FFF6E6');
      if(glyph)o.drawImage(glyph,p.sx-9,p.sy-9,18,18);
      if (draw.large) {
        const ref = p.labelRef;
        const label = ref.table === 'copy' ? contentText(COPY, ref.key, lang)
          : ref.table === 'events' ? contentText(EVENTS, ref.key, lang) : contentText(OBJECTS, ref.key, lang);
        const maxWidth=Math.max(1,draw.width-12), width=Math.min(maxWidth,o.measureText?.(uiPlain(label))?.width??uiPlain(label).length*7);
        const x=Math.max(6+width/2,Math.min(draw.width-6-width/2,p.sx));
        o.fillStyle = '#243233'; drawUiText(o,label,x,Math.min(draw.height-8,p.sy+26),maxWidth);
      }
    }
    if (pulse && p.count === 1) { o.beginPath(); o.arc(p.sx, p.sy, 20 + (realNow % 1000) / 1000 * 5, 0, Math.PI * 2); o.strokeStyle = '#F6B93B'; o.stroke(); }
  }
  o.restore(); return markers;
}

export function createStreetEventController(ctx, { realNow = () => performance.now(), show = () => {}, hide = () => {} } = {}) {
  const adjacent = zoneAdjacency(ctx.tables), notified = new Set(), queued = new Map();
  let shown = null, shownAt = -Infinity, lastToast = -Infinity, disposed = false, current = [];
  function tick() {
    if (disposed) return;
    const real = realNow(), now = Math.floor(ctx.nowMs());
    current = activeStreetEvents(ctx.tables, now);
    const ids = new Set(current.map(e => e.id)), pos = ctx.player.pos(), zone = zoneOf(ctx.tables, pos.x, pos.z), state = ctx.uiState?.() || { unavailable: true };
    const job = typeof state.currentJob === 'string' ? state.currentJob : state.currentJob?.jobId;
    const relevant = event => event.zone === zone || adjacent[zone]?.includes(event.zone) || !!ctx.tables.events.rows.find(r => r.id === event.type)?.jobModifiers.some(m => m.jobId === job);
    for (const [id] of queued) if (!ids.has(id)) queued.delete(id);
    for (const event of current) {
      if (notified.has(event.id)) continue;
      notified.add(event.id);
      if (relevant(event)) queued.set(event.id, event);
      else if (typeof ctx.notify === 'function') {
        const p = eventPresentation(ctx.tables, event, now);
        ctx.notify({ app: 'maps', title: p.lead, body: [p.tail, p.benefit].filter(Boolean).join(' · '), action: p.position ? () => ctx.map.setDestination(p.position) : undefined });
      }
    }
    const muted = state.unavailable || state.minigame || state.dialogue;
    if (shown && (muted || real - shownAt >= 6000 || !ids.has(shown.id))) {
      if (muted && ids.has(shown.id)) queued.set(shown.id, shown);
      shown = null; hide();
    }
    if (muted || shown || real - lastToast < 120000) return;
    for (const [id, event] of queued) {
      if (!relevant(event)) continue;
      queued.delete(id); shown = event; shownAt = lastToast = real;
      show(eventPresentation(ctx.tables, event, now)); break;
    }
  }
  return { tick, active: () => current.map(e => eventPresentation(ctx.tables, e, Math.floor(ctx.nowMs()))), today(zone) { const rows = streetScheduleForDay(ctx.tables, zone, gameTime(ctx.nowMs()).day); return Array.isArray(rows) ? rows.map(e => eventPresentation(ctx.tables, e, ctx.nowMs())) : []; }, dispose() { disposed = true; queued.clear(); shown = null; hide(); }, status: () => ({ shown: shown?.id ?? null, queued: [...queued.keys()], lastToast, adjacent }) };
}

export function startStreetEvents(ctx, { hooks = { on }, document: doc = globalThis.document, realNow = () => performance.now(), unregisterLayer = () => {} } = {}) {
  let toast = null, destination = null;
  const hide = () => { toast?.remove(); toast = null; destination = null; };
  const show = p => {
    hide(); if (!doc?.body) return;
    toast = doc.createElement('div'); toast.className = 'v2-event-toast'; toast.setAttribute('role', 'status');
    const glyph = ctx.icons?.element?.(p.icon); if (glyph) toast.append(glyph);
    const text = doc.createElement('div'), lead = doc.createElement('strong'), tail = doc.createElement('span');
    lead.textContent = p.lead; tail.textContent = p.tail; text.append(lead, tail); toast.append(text);
    if (p.position) { destination = p.position; const button = doc.createElement('button'); button.textContent = lang === 'en' ? 'Directions' : 'Chỉ đường'; button.onclick = () => ctx.map.setDestination(p.position); toast.append(button); }
    doc.body.append(toast);
  };
  const controller = createStreetEventController(ctx, { realNow, show, hide });
  const key = e => { if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && e.key?.toLowerCase() === 'g' && destination && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && !e.target?.isContentEditable) { e.preventDefault(); ctx.map.setDestination(destination); } };
  doc?.addEventListener?.('keydown', key);
  const reduced = () => ctx.tier <= 1 || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  ctx.map.registerLayer('v2events', { label: copyText(ctx.tables, 'layers', 'events'), enabled: true, draw(draw) {
    const active = controller.active(), quota = markerQuota(ctx.tables, active.length, ctx.tier);
    return drawWorldMarkers(active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) })), draw, { shape: 'diamond', limit: quota.events, pulse: !reduced(), realNow: realNow(), icons:ctx.icons });
  } });
  const off = hooks.on('frame', () => controller.tick());
  controller.tick();
  return { ...controller, dispose() { off(); controller.dispose(); unregisterLayer('v2events'); doc?.removeEventListener?.('keydown', key); } };
}
