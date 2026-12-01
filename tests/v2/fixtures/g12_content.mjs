import fs from 'node:fs';
import {fromInterim} from '../../../js/shared/v2/npc80/convert.js';
export const read=f=>JSON.parse(fs.readFileSync(new URL('../../../'+f,import.meta.url),'utf8'));
export const rows=read('content/v2/npc_index.json').rows;
export const profiles=rows.map(r=>read(r.interimFile));
export const records=profiles.map((p,i)=>fromInterim(p,rows[i]));
export const content=()=>({records,anchors:read('content/v2/npc80/anchors.json'),paths:read('content/v2/npc80/paths.json')});
