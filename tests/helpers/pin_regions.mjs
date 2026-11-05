import { createHash } from 'node:crypto';

export function checkPinnedRegions(src, regions, { file }) {
  const failures = [];
  const lineAt = offset => src.slice(0, offset).split('\n').length;
  for (const [index, [from, to, expected]] of regions.entries()) {
    const a = from === null ? 0 : src.indexOf(from);
    const b = to === null ? src.length : a < 0 ? src.indexOf(to) : src.indexOf(to, a);
    const markers = `${from === null ? 'file start' : JSON.stringify(from)} → ${to === null ? 'file end' : JSON.stringify(to)}`;
    const repin = `intentional change → set \`BASE.protected[${index}][2]\` to the actual hash in \`tests/a17_vehicles.test.mjs\` in the SAME commit as the \`js/models_kit.js\` edit and say so in the report; split the region if only part of it changed; otherwise revert the edit`;
    if (a < 0 || b < 0 || b <= a) {
      const vanished = [a < 0 ? from : null, b < 0 ? to : null].filter(marker => marker !== null);
      failures.push({ index, from, to, lines: [a < 0 ? null : lineAt(a), b < 0 ? null : lineAt(Math.max(a, b - 1))], expected, actual: null,
        message: `${file} region ${index} (${markers}): ${vanished.length ? `vanished marker ${vanished.map(marker => JSON.stringify(marker)).join(', ')}` : 'empty or reversed region'}; expected sha256 ${expected}; actual hash unavailable; ${repin}` });
      continue;
    }
    const actual = createHash('sha256').update(src.slice(a, b)).digest('hex');
    if (actual !== expected) {
      const lines = [lineAt(a), lineAt(b - 1)];
      failures.push({ index, from, to, lines, expected, actual,
        message: `${file} region ${index} (${markers}), lines ${lines[0]}–${lines[1]}: expected sha256 ${expected}; actual sha256 ${actual}; ${repin}` });
    }
  }
  return failures;
}
