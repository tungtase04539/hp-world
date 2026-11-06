import { freezeData } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';
import { serviceRandom, gradeBeat } from './common.js';

// The seeded spacing is authored task content, never jitter added to input logs.
export const makeBeatMap = Object.freeze((seed, options) => {
  const { count, startAtMs, endAtMs, cueLeadMs, lanes, guardMs = cueLeadMs, spacingRange = SERVICE_DESIGN.musician.spacingRange } = options || {};
  if (!Number.isSafeInteger(count) || count < 2 || count > 1024 || !Number.isSafeInteger(lanes) || lanes < 1 || lanes > 8 || ![startAtMs, endAtMs, cueLeadMs, guardMs].every(Number.isFinite) || startAtMs < cueLeadMs || cueLeadMs <= 0 || guardMs < 0 || endAtMs <= startAtMs || !Array.isArray(spacingRange) || spacingRange.length !== 2 || !spacingRange.every(Number.isFinite) || spacingRange[0] <= 0 || spacingRange[1] < spacingRange[0]) throw new TypeError('invalid_beat_map');
  const random = serviceRandom(seed);
  const spacing = Array.from({ length: count - 1 }, () => spacingRange[0] + random() * (spacingRange[1] - spacingRange[0]));
  const total = spacing.reduce((a, b) => a + b, 0);
  let progress = 0;
  const beats = Array.from({ length: count }, (_, i) => {
    if (i) progress += spacing[i - 1];
    const targetAtMs = Math.round(startAtMs + (endAtMs - startAtMs) * progress / total);
    return { id: `beat_${i + 1}`, scheduledMs: targetAtMs - cueLeadMs, targetAtMs, lane: Math.floor(random() * lanes) };
  });
  if (beats.some((b, i) => i && b.targetAtMs - beats[i - 1].targetAtMs <= guardMs)) throw new RangeError('beat_map_too_dense');
  return freezeData(beats);
});

export const gradeTap = Object.freeze((timingErrorMs, tolerances) => gradeBeat({ timingErrorMs }, tolerances));
