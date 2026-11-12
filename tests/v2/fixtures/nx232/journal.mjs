import fs from 'node:fs';
import {buildSoCatalog} from '../../../../js/shared/v2/so16/catalog.js';
import {soProgress} from '../../../../js/shared/v2/so.js';
import {soRewards} from '../../../../js/shared/v2/so16/rewards.js';

const read=path=>JSON.parse(fs.readFileSync(new URL('../../../../'+path,import.meta.url),'utf8'));
const content=name=>read('content/v2/so16/'+name+'.json');
export const catalog=buildSoCatalog({
 index:read('content/v2/so_index.json'),rows16:content('rows'),overlay:content('overlay'),
 missions:content('missions_src'),kites:content('kites_extra'),
 art:{...content('art'),layout:content('layout'),frames:content('frames'),rewards:content('rewards')},
});
export function canonicalState(entries={}){
 const state={entries,evidence:{fishMaxG:{},missions:{}},toldStories:[]};
 state.progress=soProgress(state,catalog);
 state.rewards=soRewards(state.progress,state,catalog);
 return state;
}
export function entry(id,state='confirmed'){
 return {id,page:catalog.byId[id].page,state,seenAt:1,...(state==='confirmed'?{confirmedAt:2}:{})};
}
// A presentation contract snapshot, never input to the canonical reward rules.
export function presentationState(total=317){
 const state=structuredClone(canonicalState());
 state.progress.pages.ca={confirmed:13,total:16+total-281,pct:100*13/(16+total-281)};
 state.progress.overall={confirmed:13,total,pct:100*13/total};
 state.rewards.frames.push('ca_ky_luc');
 return state;
}
