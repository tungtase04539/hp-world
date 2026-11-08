// window document fetch localStorage node: Date.now Math.random
export const text = 'window document fetch localStorage node: Date.now Math.random';
export const data = { window: 1, document: 2, fetch: 3, Date: { now: 4 }, Math: { random: 5 } };
export function labels() { window: for (let n = 0; n < 1; n++) { break window; } return data.Date.now; }
export function deterministic(value) {
  const DateAlias = Date, MathAlias = Math;
  const { UTC: utc, parse: parseDate } = Date;
  return [Date.UTC(2026, 0, 1), Date.parse(value), new Date(value).getTime(),
    utc(2026, 0, 1), parseDate(value), new DateAlias(value), MathAlias.floor(2.5)];
}
export function ordinary({ document, window }) { return `${document}:${window}`; }
export function computedKeys() {
  const key = 'fl' + 'oor', local = {};
  local[key] = 1;
  return Math[key](2.5) + local[key];
}
