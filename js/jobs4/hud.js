import { freezeData } from '../shared/v2/econ.js';
import { TEXT } from './board.js';

export function hudModel(task, nowMs) {
  const start = task?.acceptedAt ?? task?.startedAt ?? nowMs;
  const elapsedS = Number.isFinite(nowMs) && Number.isFinite(start) ? Math.max(0, Math.floor((nowMs - start) / 1000)) : 0;
  return freezeData({elapsedS, remainingS: Math.max(0, (task?.minDurationS ?? 0) - elapsedS),
    rank: task?.rank ?? 'hoc_viec', modifiers: (task?.modifiers ?? []).map(m => Math.round(m * 100)),
    qualityHint: {vi: 'Chất lượng được chấm khi hoàn thành ca.', en: 'Quality is scored when the shift finishes.'}});
}
export function renderHud(root, model, lang = 'vi') {
  root.replaceChildren();
  const timer = document.createElement('span'); timer.className = 'hud-timer'; timer.textContent = `${Math.floor(model.elapsedS / 60)}:${String(model.elapsedS % 60).padStart(2, '0')}`;
  const rank = document.createElement('span'); rank.textContent = TEXT[model.rank]?.[lang] ?? model.rank;
  const hint = document.createElement('p'); hint.textContent = model.qualityHint[lang];
  root.append(timer, rank);
  for (const value of model.modifiers) { const chip = document.createElement('span'); chip.className = 'hud-chip'; chip.textContent = `+${value}%`; root.append(chip); }
  root.append(hint);
}
