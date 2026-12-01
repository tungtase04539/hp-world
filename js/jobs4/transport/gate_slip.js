const labels = { container: ['Mã container', 'Container code'], seal: ['Số chì', 'Seal'], plate: ['Mã xe trong game', 'Game vehicle id'], size: ['Loại', 'Size'], bay: ['Ô bãi', 'Bay'] };

export const createGateSlip = Object.freeze((host, { task, lang = 'vi', onAnswer, onStamp, onClose } = {}) => {
  const doc = host.ownerDocument, en = lang === 'en', root = doc.createElement('section'), answers = new Map(), buttons = new Map(), cleanups = [];
  root.className = 'g5d-sheet g5d-slip'; root.setAttribute('aria-label', en ? 'Gate slip' : 'Phiếu cổng');
  const add = (tag, text, parent = root) => { const e = doc.createElement(tag); e.textContent = text; parent.appendChild(e); return e; };
  add('h2', en ? 'Compare, then stamp' : 'Đối chiếu rồi đóng dấu');
  add('p', en ? 'Compare the slip with the freight record.' : 'Đối chiếu phiếu với thông tin lô hàng.');
  const table = add('div', ''); table.className = 'g5d-slip-fields';
  for (const field of Object.keys(labels)) {
    const row = add('div', '', table); row.className = 'g5d-slip-field';
    const text = add('div', '', row); add('strong', labels[field][en ? 1 : 0], text);
    add('span', `${en ? 'Record' : 'Lô hàng'}: ${task.slip.truth[field]}`, text);
    add('span', `${en ? 'Slip' : 'Phiếu'}: ${task.slip.shown[field]}`, text);
    const pair = add('div', '', row); pair.className = 'g5d-pair';
    for (const match of [true, false]) {
      const b = add('button', match ? en ? 'Match' : 'Khớp' : en ? 'Wrong' : 'Sai', pair); b.type = 'button'; b.dataset.field = field; b.dataset.match = String(match);
      const fn = () => answer(field, match); b.addEventListener('click', fn); cleanups.push(() => b.removeEventListener('click', fn));
      buttons.set(field + match, b);
    }
  }
  const footer = add('div', ''); footer.className = 'g5d-sheet-footer';
  const stampButton = add('button', en ? 'Stamp' : 'Cho qua', footer); stampButton.type = 'button'; stampButton.className = 'g5d-primary'; stampButton.disabled = true;
  const note = add('span', en ? 'Check all five fields' : 'Chọn đủ năm trường', footer); note.setAttribute('role', 'status');
  const stamp = () => { if (answers.size !== 5) return false; return onStamp?.() !== false; };
  const click = () => stamp(); stampButton.addEventListener('click', click); cleanups.push(() => stampButton.removeEventListener('click', click));
  if (onClose) { const b = add('button', en ? 'Close' : 'Đóng', footer); const f = () => onClose(); b.addEventListener('click', f); cleanups.push(() => b.removeEventListener('click', f)); }
  let disposed = false;
  function answer(field, match) {
    if (disposed || !Object.hasOwn(labels, field) || typeof match !== 'boolean' || onAnswer?.(field, match) === false) return false;
    answers.set(field, match); for (const v of [true, false]) buttons.get(field + v).setAttribute('aria-pressed', String(v === match));
    stampButton.disabled = answers.size !== 5; note.textContent = answers.size === 5 ? en ? 'Ready to stamp' : 'Có thể đóng dấu' : `${answers.size}/5`; return true;
  }
  host.appendChild(root);
  return Object.freeze({ root, answer, stamp, dispose() { if (disposed) return; disposed = true; cleanups.splice(0).forEach(f => f()); root.remove(); } });
});
