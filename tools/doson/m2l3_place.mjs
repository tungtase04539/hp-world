// CPU-only placement evidence; the builder itself never performs this search.
await import('../../tests/net/register.mjs');
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { derivePlacement, placementCandidates, PLACE } = await import('../../js/lm/ds_tuonglong.js');
const { groundHeightNoDeck } = await import('../../js/terrain.js');
export function placementReport() {
  const candidates = placementCandidates(groundHeightNoDeck);
  const round = o => Object.fromEntries(Object.entries(o).map(([k,v]) => [k, Number(v.toFixed(3))]));
  return { place: round(derivePlacement(groundHeightNoDeck)), candidateCount: candidates.length, top5: candidates.slice(0,5).map(round), committed: PLACE };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--print')) throw Error('Use --print');
  const r = placementReport();
  console.log('export const PLACE = Object.freeze(' + JSON.stringify(r.place) + ');');
  console.log(JSON.stringify({candidateCount:r.candidateCount,top5:r.top5},null,2));
}
