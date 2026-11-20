import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
export const ROADCLEAR4_HUNKS=JSON.parse(readFileSync(new URL('./roadclear4_hunks.json',import.meta.url),'utf8'));
// Exact source undo for sibling jobs. Geometry/record pins keep 1e-5 precision.
export function beforeROADCLEAR4(source,file){
 const row=ROADCLEAR4_HUNKS.find(r=>r.file===file);if(!row)return source;
 source=source.replace(/\r\n?/g,'\n');
 for(const {before,after}of row.hunks){assert.equal(source.split(after).length,2,'one ROADCLEAR4 hunk in '+file);source=source.replace(after,before);}
 return source;
}
