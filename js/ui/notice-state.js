// NQHUD2: one lossless priority FIFO. Only time actually on screen is charged.
export const NOTICE_PRIORITY=Object.freeze({critical:100,activity:50,info:20});
export function createNoticeScheduler({now=Date.now,mergeMs=400}={}){
  const pending=[];let active=null,at=now(),serial=0,accepted=0,delivered=0,merged=0,cancelled=0;
  const order=(a,b)=>b.priority-a.priority||a.sequence-b.sequence;
  function account(){const time=now();if(active&&!active.held)active.remaining=Math.max(0,active.remaining-Math.max(0,time-at));at=time;}
  function complete(){if(active){delivered+=active.units;active=null;}}
  function push(item){
    account();if(active?.remaining===0)complete();
    const priority=item.critical?100:(NOTICE_PRIORITY[item.priority]??Number(item.priority))||(item.reward?50:20);
    const reward=item.reward,valid=reward&&['coins','xp'].every(k=>Number.isSafeInteger(reward[k]??0)&&(reward[k]??0)>=0&&(reward[k]??0)<=1e9);
    if(reward&&!valid)return null;
    accepted++;
    const previous=valid&&pending.findLast(r=>r.reward&&r.priority===priority&&now()-r.created<=mergeMs);
    if(previous){for(const k of ['coins','xp'])previous.reward[k]+=reward[k]??0;previous.units++;merged++;return previous.id;}
    const row={...item,id:++serial,sequence:serial,priority,units:1,created:now(),remaining:item.ms===Infinity?Infinity:Math.max(1,Number(item.ms)||3400),reward:valid?{coins:reward.coins??0,xp:reward.xp??0}:null};
    pending.push(row);return row.id;
  }
  function tick({blocked=false,hidden=false}={}){
    account();if(active?.remaining===0)complete();
    if(active&&(hidden||blocked&&active.priority<100&&!active.interrupt||active.available?.()===false||pending.some(r=>r.priority>active.priority))){pending.push(active);active=null;}
    pending.sort(order);
    if(!active){
      const first=pending.find(r=>!hidden&&(!blocked||r.priority===100||r.interrupt)&&r.available?.()!==false); // HUDFIX3: a ringing call remains actionable.
      if(first&&(!first.reward||now()-first.created>=mergeMs)){pending.splice(pending.indexOf(first),1);active=first;}
    }
    at=now();return active;
  }
  function finish(id,{withdraw=false}={}){
    account();const row=active?.id===id?active:pending.find(r=>r.id===id);if(!row)return;
    if(withdraw)cancelled+=row.units;else delivered+=row.units;
    if(row===active)active=null;else pending.splice(pending.indexOf(row),1);
  }
  return {push,tick,finish,hold(id,value){account();const row=active?.id===id?active:pending.find(r=>r.id===id);if(row)row.held=value;},
    delay(){const waits=pending.filter(r=>r.reward&&now()-r.created<mergeMs).map(r=>mergeMs-(now()-r.created));return active?(active.held?Infinity:active.remaining):waits.length?Math.min(...waits):Infinity;},
    snapshot(){return {accepted,delivered,merged,cancelled,active:active?{id:active.id,priority:active.priority,units:active.units,source:active.source}:null,pending:pending.map(r=>({id:r.id,priority:r.priority,units:r.units,source:r.source})),outstanding:pending.reduce((n,r)=>n+r.units,active?.units??0)};}
  };
}
