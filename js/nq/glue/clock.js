import {contentText, uiFormat, uiJoin} from '../../shared/ui_text.js';

const MINUTE_MS = 60000, DAY_MS = 86400000, OFFSET_MS = 7 * 3600000;

// NQA12 ceremony clock. Picks the notice for a ceremony-clock state (js/nq/shared/ceremony.js);
// `table` is the parsed table, `state` its ceremonyStateAt/clock.state() result for `nowMs`.
// Returns null outside the decor window and after the ceremony day.
export function ceremonyNotice(nowMs, table, state) {
  if (!state?.decorOn || typeof state.day !== 'string' || !Number.isFinite(nowMs)) return null;
  if (state.phase === 'gather') return Object.freeze({key: 'gather'});
  if (state.phase) {
    const phase = table.phases.findIndex(row => row.id === state.phase);
    return phase < 0 ? null : Object.freeze({key: 'live', phase});
  }
  if (state.ceremonyDay) {
    const midnight = Math.floor((nowMs + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;
    const next = table.sessions.find(row => midnight + row.startMs > nowMs);
    if (!next) return Object.freeze({key: 'closed'});
    const minutes = Math.max(1, Math.ceil((midnight + next.startMs - nowMs) / MINUTE_MS));
    return Object.freeze(minutes < 60 ? {key: 'next', time: next.start, m: minutes}
      : {key: 'nextHours', time: next.start, h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0')});
  }
  const today = Number(state.day.slice(-5, -3)) * 100 + Number(state.day.slice(-2));
  if (!(today < table.ceremonyMonthDay)) return null;
  return Object.freeze({key: 'upcoming', day: table.ceremonyDay.slice(3) + '/' + table.ceremonyDay.slice(0, 2),
    times: Object.freeze(table.sessions.map(row => row.start))});
}

// `strings` holds the registered `clock` copy, `ceremony` the registered ceremony table (phase labels).
export function ceremonyNoticeText(strings, ceremony, notice, lang) {
  if (!notice) return null;
  const copy = key => contentText(strings, ['clock', key], lang);
  switch (notice.key) {
    case 'gather': case 'closed': return copy(notice.key);
    case 'live': return uiFormat(copy('live'), {phase: contentText(ceremony, ['phases', notice.phase, 'label'], lang)});
    case 'next': return uiFormat(copy('next'), {time: notice.time, m: notice.m});
    case 'nextHours': return uiFormat(copy('nextHours'), {time: notice.time, h: notice.h, m: notice.m});
    case 'upcoming': return uiFormat(copy('upcoming'), {day: notice.day,
      times: uiJoin(notice.times.map(time => uiFormat(copy('time'), {time})), ' · ')});
    default: return null;
  }
}
