import fs from 'node:fs';
import {nodesA} from '../../../../js/shared/talent/branches-a.js';
import {nodesB} from '../../../../js/shared/talent/branches-b.js';
import {branchDefinitions} from '../../../../js/shared/talent/text.js';
import {loadV2Story} from '../../../../js/v2/story_content.js';
import {chapterClaims} from '../../../../js/shared/v2/story/side_arcs.js';
import {createTutorialSolo,SOLO_SAVE_KEY} from '../../../../js/quest3_solo_tutorial.js';
import {newSolo,SOLO_KEY} from '../../../../js/talent/ui/model.js';

export const root=new URL('../../../../',import.meta.url);
export const read=path=>JSON.parse(fs.readFileSync(new URL(path.replace(/^\.\//,''),root),'utf8'));
export const fetchJson=async path=>read(path);
export const catalog={apiVersion:1,catalogVersion:'talent-1',nodes:[...nodesA,...nodesB],branches:branchDefinitions};
export const content={};
export const prepared=await loadV2Story({content,fetchJson});
export const chapters=prepared.chapters;
export const claims=chapterClaims(chapters);
export const enabled={enabled:true,content,fetchJson};
export function memory(entries=[]) {
 const data=new Map(entries),reads=[],writes=[];
 return {data,reads,writes,getItem(key){reads.push(key);return data.get(key)??null;},setItem(key,value){writes.push([key,value]);data.set(key,value);}};
}
export function talent(overrides={}) {
 return {...newSolo(),level:20,earnedPoints:20,xp:17200,xpTotal:17200,nextXp:null,...overrides};
}
export function progress(questId,status='claimed') {
 const q=['main','side','daily'].flatMap(k=>content[k].quests).find(q=>q.id===questId)
  ??read('content/dot3q/main.json').quests.find(q=>q.id===questId);
 return {questId,version:q?.version??1,cycle:'once',status,stepId:null,counts:{},eventIds:[],
  choices:q?{definition:q}:{},startedAt:1000,updatedAt:2000,...(status==='claimed'?{claimedAt:2000}:{})};
}
// Use the production quest envelope writer, never an alternate checksum helper.
export function questSave(storage,rows=[]) {
 const solo=createTutorialSolo({storage,now:()=>2000});
 const result=solo.save({...solo.state,quests:Object.fromEntries(rows.map((p,i)=>['receipt.'+i,p]))});
 if(!result.ok)throw Error('fixture_save_failed');
 return storage.data.get(SOLO_SAVE_KEY);
}
export function seeded(rows=[],allocation=talent()) {
 const storage=memory([[SOLO_KEY,JSON.stringify(allocation)]]);
 questSave(storage,rows);storage.reads.length=0;storage.writes.length=0;
 return storage;
}
