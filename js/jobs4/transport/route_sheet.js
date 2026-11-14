import numberCopy from '../../../content/v2/ui/nametags.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, drawUiText } from '../../../js/shared/ui_text.js';
const NUMBER_COPY = contentTable(numberCopy, 'content/v2/ui/nametags.json');
import { planRoute } from '../../shared/v2/jobs/transport/route.js';

export const createRouteSheet = Object.freeze((host, { task, table, lang = 'vi', onChange, onStart, onClose } = {}) => {
  const doc = host.ownerDocument, en = lang === 'en', root = doc.createElement('section'), cleanups = [];
  root.className = 'g5d-sheet g5d-route'; root.setAttribute('aria-label', en ? 'Delivery route' : 'Lộ trình giao hàng');
  let order = task.stops.map(s => s.id), locked = false, disposed = false, dragged = null;
  const add = (tag, text, parent = root) => { const e = doc.createElement(tag); e.textContent = text; parent.appendChild(e); return e; };
  add('h2', en ? 'A route through the neighbourhood' : 'Một vòng qua phố');
  const canvas = add('canvas', ''); canvas.width = 640; canvas.height = 260; canvas.setAttribute('aria-label', en ? 'Numbered delivery pins' : 'Các điểm giao đánh số');
  const list = add('ol', ''); list.className = 'g5d-stops'; const total = add('p', '');
  const footer = add('div', ''); footer.className = 'g5d-sheet-footer';
  const listen = (el, name, fn) => { el.addEventListener(name, fn); cleanups.push(() => el.removeEventListener(name, fn)); };
  const move = (id, delta) => { const next = [...order], at = next.indexOf(id), to = at + delta; if (at < 0 || to < 0 || to >= next.length) return false; [next[at], next[to]] = [next[to], next[at]]; return reorder(next); };
  function reorder(next) {
    if (disposed || locked) return false;
    const route = planRoute(table, { start: task.start, stops: task.stops, order: next, vehicleKind: task.vehicleKind }); if (!route.ok) return false;
    order = [...next]; onChange?.([...order]); render(); return true;
  }
  function suggest() { if (task.rank !== 'hoc_viec' || locked) return false; const r = planRoute(table, { start: task.start, stops: task.stops, suggest: true, vehicleKind: task.vehicleKind }); return r.ok && reorder(r.order); }
  function render() {
    list.replaceChildren();
    const route = planRoute(table, { start: task.start, stops: task.stops, order, vehicleKind: task.vehicleKind });
    for (const [i, id] of order.entries()) {
      const stop = task.stops.find(s => s.id === id), li = add('li', '', list); li.draggable = !locked; li.dataset.stopId = id;
      const number = add('strong', String(i + 1), li); number.className = 'g5d-pin';
      const words = add('div', '', li); add('strong', stop.address.label[lang] ?? stop.address.label.vi, words);
      add('small', `${stop.windowS.map(n => Math.round(n) + 's').join(' – ')} · ${{ fragile: en ? 'Fragile' : 'Dễ vỡ', hot: en ? 'Hot' : 'Đồ nóng', heavy: en ? 'Heavy' : 'Hàng nặng' }[stop.parcel.kind]}`, words);
      for (const [delta, label] of [[-1, en ? 'Up' : 'Lên'], [1, en ? 'Down' : 'Xuống']]) {
        const b = add('button', label, li); b.type = 'button'; b.disabled = locked || i + delta < 0 || i + delta >= order.length;
        listen(b, 'click', () => move(id, delta));
        listen(b, 'keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); move(id, e.key === 'ArrowUp' ? -1 : 1); } });
      }
      listen(li, 'dragstart', e => { dragged = id; e.dataTransfer?.setData('text/plain', id); }); listen(li, 'dragover', e => e.preventDefault());
      listen(li, 'drop', e => { e.preventDefault(); const from = order.indexOf(dragged), to = order.indexOf(id); if (from < 0) return; const next = [...order], [item] = next.splice(from, 1); next.splice(to, 0, item); reorder(next); dragged = null; });
    }
    total.textContent = `${(route.distanceM / 1000).toFixed(2)} km · ≈ ${Math.ceil(task.etaS / 60)} ${en ? 'min' : 'phút'}`;
    const ctx = canvas.getContext?.('2d'); if (!ctx) return;
    const pts = route.points, xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), minX = Math.min(...xs), minZ = Math.min(...zs), maxX = Math.max(...xs), maxZ = Math.max(...zs);
    const xy = p => [28 + (p[0] - minX) / (maxX - minX || 1) * 584, 24 + (p[1] - minZ) / (maxZ - minZ || 1) * 212];
    ctx.clearRect(0, 0, 640, 260); ctx.fillStyle = '#EAE4D8'; ctx.fillRect(0, 0, 640, 260); ctx.strokeStyle = '#1B7A80'; ctx.lineWidth = 4; ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = xy(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
    ctx.font = '700 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    order.forEach((id, i) => { const s = task.stops.find(s => s.id === id), [x, y] = xy([s.access.x, s.access.z]); ctx.fillStyle = '#1B7A80'; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FFFFFF'; if(Number.isSafeInteger(i)&&i>=0&&i<order.length)drawUiText(ctx,uiFormat(contentText(NUMBER_COPY,'disc'),{d:i+1}),x,y); });
  }
  if (task.rank === 'hoc_viec') { const b = add('button', en ? 'Suggested order' : 'Gợi ý thứ tự', footer); listen(b, 'click', suggest); }
  const start = add('button', en ? 'Start route' : 'Bắt đầu', footer); start.className = 'g5d-primary'; listen(start, 'click', () => onStart?.([...order]));
  if (onClose) { const close = add('button', en ? 'Close' : 'Đóng', footer); listen(close, 'click', () => onClose()); }
  host.appendChild(root); render();
  return Object.freeze({ root, reorder, suggest, get order() { return [...order]; }, lock() { locked = true; render(); }, dispose() { if (disposed) return; disposed = true; cleanups.splice(0).forEach(f => f()); root.remove(); } });
});

export const createRackPuzzle = Object.freeze((host, { task, validate, onLoad, onClose, lang = 'vi' } = {}) => {
  const doc = host.ownerDocument, root = doc.createElement('section'), en = lang === 'en', cleanups = [], layout = new Map();
  root.className = 'g5d-sheet g5d-rack';
  const add = (tag, text, parent = root) => { const el = doc.createElement(tag); el.textContent = text; parent.appendChild(el); return el; };
  add('h2', en ? 'Load the 3 × 3 rack' : 'Xếp giá hàng 3 × 3');
  add('p', en ? 'Choose a parcel, then a free cell. Rotate if needed.' : 'Chọn kiện, rồi chọn ô trống. Có thể xoay kiện.');
  const choices = add('div', ''); choices.className = 'g5d-rack-choices'; let selected = task.rack.pieces[0]?.id, rotated = false;
  const listen = (el, name, fn) => { el.addEventListener(name, fn); cleanups.push(() => el.removeEventListener(name, fn)); };
  for (const [i, p] of task.rack.pieces.entries()) { const b = add('button', `${i + 1} · ${p.cols}×${p.rows}`, choices); listen(b, 'click', () => { selected = p.id; render(); }); }
  const rotate = add('button', en ? 'Rotate parcel' : 'Xoay kiện'); listen(rotate, 'click', () => { rotated = !rotated; render(); });
  const grid = add('div', ''); grid.className = 'g5d-rack-grid'; const cells = [];
  const feedback = add('p', ''); feedback.setAttribute('role', 'status');
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const b = add('button', '', grid); cells.push(b);
    listen(b, 'click', () => { layout.set(selected, { id: selected, row, col, rotated }); render(); });
  }
  const footer = add('div', ''); footer.className = 'g5d-sheet-footer';
  const load = add('button', en ? 'Tie the load' : 'Buộc hàng', footer); load.className = 'g5d-primary';
  listen(load, 'click', () => { const ordered = task.rack.pieces.map(p => layout.get(p.id)).filter(Boolean), result = validate(task.rack, ordered); if (result.ok) onLoad?.(result.strapId); else feedback.textContent = en ? 'Parcels overlap or extend past the rack' : 'Kiện chồng nhau hoặc tràn khỏi giá'; });
  if (onClose) { const close = add('button', en ? 'Close' : 'Đóng', footer); listen(close, 'click', onClose); }
  function render() {
    cells.forEach((c, i) => { c.textContent = String(i + 1); });
    for (const [id, item] of layout) {
      const p = task.rack.pieces.find(p => p.id === id), rows = item.rotated ? p.cols : p.rows, cols = item.rotated ? p.rows : p.cols;
      for (let r = item.row; r < item.row + rows; r++) for (let c = item.col; c < item.col + cols; c++) if (r < 3 && c < 3) cells[r * 3 + c].textContent = String(task.rack.pieces.indexOf(p) + 1);
    }
    feedback.textContent = `${en ? 'Parcel' : 'Kiện'} ${task.rack.pieces.findIndex(p => p.id === selected) + 1} · ${rotated ? en ? 'rotated' : 'đã xoay' : en ? 'straight' : 'thẳng'}`;
  }
  host.appendChild(root); render();
  return Object.freeze({ root, dispose() { cleanups.splice(0).forEach(f => f()); root.remove(); } });
});
