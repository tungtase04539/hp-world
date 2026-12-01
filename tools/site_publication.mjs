// SENS1 publication filter, deliberately outside shipped js/content.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const units=[/(?:^|[^a-z0-9])x(?:46|81)(?:[^a-z0-9]|$)/, /quan chung/, /bo tu lenh/, /quan khu\s*3/,
  /ban (?:chi huy quan su|chqs)/, /cong an (?:thanh pho|tp\b)/,
  /\bhai quan\b/, /\bhai thanh\b/,
  /(?:khu tap the|ktt|doanh trai).{0,15}quan doi/];
export const WITHHELD_CANDIDATES=Object.freeze([
  'bus_stop:b4df969711b6','bus_stop:2e2a2f1930f5','bus_stop:c08d2fadfa29',
]);
export function publicSiteLabel(text) {
  return typeof text==='string' && units.some(r=>r.test(fold(text.replace(/\bhai quán\b/giu,'two-food-stalls')))) ? '' : text;
}
export function publicStopName(id,text) {
  return WITHHELD_CANDIDATES.includes(id) ? null : publicSiteLabel(text)||null;
}
// Keep every unrelated byte (including numeric spelling and key order) unchanged.
export function publicMapText(source) {
  return source.replace(/"(?:[^"\\]|\\.)*"/g, literal=>{
    const value=JSON.parse(literal), clean=publicSiteLabel(value);
    return clean===value ? literal : JSON.stringify(clean);
  });
}
export function redactProposal(source) {
  const data=JSON.parse(source);
  for(const stop of data.stops || []) if(WITHHELD_CANDIDATES.includes(stop.candidateId)) {
    stop.name=null;stop.row.name=null;
  }
  return JSON.stringify(data)+'\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const i=process.argv.indexOf('--redact-proposal');
  if(i<0||!process.argv[i+1]) throw new Error('Use --redact-proposal <placement.json>');
  const file=process.argv[i+1],before=fs.readFileSync(file,'utf8'),after=redactProposal(before);
  fs.writeFileSync(file,after);console.log(`SENS1 proposal: ${before.length} -> ${after.length} characters; only withheld names removed`);
}
