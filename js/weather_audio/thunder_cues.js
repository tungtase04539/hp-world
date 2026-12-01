import { WEATHER_DATA } from '../gfx/weather/weather_data.js';

const finitePoint = point => point !== null && typeof point === 'object'
  && Number.isFinite(point.x) && Number.isFinite(point.z);

/**
 * Pure batch plan: timeS and atS are real seconds from the SAME revision's
 * transitionStart. Coordinates are world metres; heightM and pulses are visual.
 *
 * The rendered bolt follows the viewer every frame. Default anchor=listener
 * therefore uses distanceM exactly. An explicit fixed anchor places the source
 * at (anchor.x + sin(azimuth)*distanceM, anchor.z - cos(azimuth)*distanceM).
 * Capturing an anchor at a strike and converting clocks belong to the consumer.
 *
 * Only one delay may be pending at each strike; equality releases that slot.
 * This is a plan: the consumer owns playback lifetime, cancellation and revisions.
 */
export function planThunderCues(input = {}) {
  if (input === null || typeof input !== 'object') return [];
  const { schedule, listener, anchor = listener, state, precipitation } = input;
  const { minIntensity, soundSpeedMs, bolt } = WEATHER_DATA.lightning;
  if (state !== 'thunderstorm' || !Number.isFinite(precipitation)
    || precipitation < minIntensity || !finitePoint(listener) || !finitePoint(anchor)
    || !Array.isArray(schedule)) return [];

  const strikes = schedule.map((row, index) => ({ row, index }))
    .filter(({ row }) => row !== null && typeof row === 'object'
      && Number.isFinite(row.timeS) && row.timeS >= 0
      && Number.isFinite(row.distanceM) && row.distanceM >= 0
      && Number.isFinite(row.azimuth))
    .sort((a, b) => a.row.timeS - b.row.timeS || a.index - b.index);

  const referenceM = bolt.distanceM[0];
  const cues = [];
  let pendingUntilS = -Infinity;
  for (const { row } of strikes) {
    if (row.timeS < pendingUntilS) continue;
    const distance = anchor === listener ? row.distanceM : Math.hypot(
      anchor.x + Math.sin(row.azimuth) * row.distanceM - listener.x,
      anchor.z - Math.cos(row.azimuth) * row.distanceM - listener.z,
    );
    const atS = row.timeS + distance / soundSpeedMs;
    if (!Number.isFinite(distance) || !Number.isFinite(atS)) continue;
    // -20*log10(max(distance, referenceM)/referenceM): relative attenuation only.
    // The explicit zero also avoids a negative-zero result at/inside referenceM.
    const gainDb = distance <= referenceM ? 0 : -20 * Math.log10(distance / referenceM);
    cues.push({ atS, gainDb, id: 'ambience-thunder' });
    pendingUntilS = atS;
  }
  return cues;
}
