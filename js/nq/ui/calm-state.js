// NQHUD1: presentation rules shared by the live campus UI and Node gates.
export const FIRST_VISIT_KEY='hp3d.nq.hub.seen.v1';
export const ROOM_HINT_KEY='hp3d.nq.exit.seen.v1'; // EXITBTN1
export function roomHintSeen(storage){try{return storage?.getItem(ROOM_HINT_KEY)==='1';}catch{return false;}}
export function markRoomHintSeen(storage){try{storage?.setItem(ROOM_HINT_KEY,'1');}catch{}}
export const HUB_KEY='KeyU';
export const ACTIONS=Object.freeze([
  ['schedule','hub'],['drum','both'],['flowers','both'],['teacher','both'],
  ['board','both'],['wall','both'],['timeline','both'],['photo','both'],
  ['salute','both'],['clap','both'],['uniform','hub'],['identity','hub'],
  ['passport','hub'],['rooms','hub'],['help','hub'],['info','hub'],
  ['phone','hub'],['map','hub'],['quests','hub'],['wallet','hub'],
  ['chat','hub'],['voice','hub'],['emotes','hub'],['vehicle','hub'],['jump','hub'],['leave','hub']
].map(([id,place])=>Object.freeze({id,place})));
export function firstVisit(storage){try{return storage?.getItem(FIRST_VISIT_KEY)!=='1';}catch{return true;}}
export function markVisited(storage){try{storage?.setItem(FIRST_VISIT_KEY,'1');}catch{}}
export function chooseContext(rows,{blocked=false}={}){
  if(blocked)return null;
  return rows.filter(r=>r&&r.available!==false&&Number.isFinite(r.d)&&typeof r.run==='function')
    .sort((a,b)=>(b.priority??0)-(a.priority??0)||a.d-b.d||String(a.id??a.kind).localeCompare(String(b.id??b.kind)))[0]??null;
}
// Each id corresponds to one real DOM surface; movement/look are excluded.
export function walkingSurfaces({phone=true,context=false,notice=false,first=false,blocked=false,indoor=false}={}){ // EXITBTN1
  if(blocked)return {targets:[],groups:[],text:[]};
  const coach=first&&(phone||!notice);
  return {targets:[...(phone?['phone']:[]),'map','hub','info',...(context?['context']:[]),...(indoor?['exit-room']:[]),...(coach?['coach-dismiss']:[])],
    groups:[...(phone?['phone']:[]),'map','hub','info',...(context?['context']:[]),...(indoor?['exit-room']:[]),...(notice?['notice']:[]),...(coach?['coach']:[])],text:[...(notice?['notice']:[]),...(coach?['coach']:[])]};
}
export function createNoticeQueue({now=Date.now,limit=16}={}){
  const items=[];let next=0;
  return {
    push(item){
      if(!item||typeof item.render!=='function'&&!item.reward)return false;
      const last=items.at(-1),at=now();
      if(item.reward&&last?.reward&&at-last.at<=400){for(const k of ['coins','xp'])last.reward[k]=(last.reward[k]??0)+(item.reward[k]??0);return true;}
      if(item.id&&items.some(r=>r.id===item.id))return false;
      if(items.length>=limit)items.splice(items[0]?.critical?1:0,1);
      const row={...item,reward:item.reward?{...item.reward}:null,at};
      if(item.critical)items.unshift(row);else items.push(row);return true;
    },
    take({blocked=false}={}){const row=items[0];if(!row||blocked&&!row.critical||now()<next&&!row.critical||row.reward&&now()-row.at<400)return null;items.shift();next=now()+(row.ms??4000);return row;},
    clear(){items.length=0;next=0;},size:()=>items.length
  };
}
