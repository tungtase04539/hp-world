import {nqSyncEnabled} from '../flag.js';

export function createClassPhotoSession({net,search='',now=Date.now,getPosition,site,locked=()=>false,onChange=()=>{},onCapture=()=>{}}) {
  let dead=false,busy=false,pollTask=null,next=0,offset=0,state='idle',session=null,nearby=[],enabled=true,solo=false,finished=null,generation=0,lastStart=null,refusal=null;
  const handled=new Map(),shotKey=s=>s?JSON.stringify([s.id,s.shootAt]):null;
  const isSolo=()=>!nqSyncEnabled(search)||typeof net?.nqClassPhotoApi!=='function'||net.online===false||net.conn!==undefined&&net.conn!=='live';
  const handledId=id=>typeof id==='string'&&[...handled].some(([key,expires])=>now()+offset<expires&&JSON.parse(key)[0]===id);
  async function leaveShot(id){try{await net.nqClassPhotoApi('POST',{op:'leave',id});}catch{}}
  const snapshot=()=>({state,session,nearby,enabled,solo,busy,refusal,now:now()+offset,seconds:!session||session.shootAt===null?null:Math.max(1,Math.ceil((session.shootAt-now()-offset)/1000))});
  const publish=()=>{if(!dead)onChange(snapshot());};
  function adopt(data) {
    if(data?.enabled===false){enabled=false;next=now()+600000;session=null;nearby=[];state='idle';generation++;publish();return;}
    enabled=true;
    if(Number.isFinite(data?.now))offset=data.now-now();
    for(const [key,expires]of handled)if(now()+offset>=expires)handled.delete(key);
    const incoming=data?.session??null;
    // The server retains a shot for 60s. Its next GET must not re-arm it,
    // including after a local Leave or a new Start has cleared finished.
    session=handled.has(shotKey(incoming))?null:incoming;nearby=data?.nearby??[];
    if(!session){if(state!=='done')state='idle';}
    else if(shotKey(session)!==finished?.key)state=session.shootAt!==null?'countdown':session.self.slot===0?'hosting':'joined';
    publish();
  }
  async function poll(force=false) {
    if(pollTask)return pollTask;
    if(dead||busy||solo||isSolo()||!force&&now()<next)return false;
    const pos=getPosition(),distance=Math.hypot(pos.x-site.photo.x,pos.z-site.photo.z);
    if(!session&&distance>30)return false;
    next=now()+(session||distance<=12?1000:3000);
    const epoch=generation;
    pollTask=(async()=>{
      try {const r=await net.nqClassPhotoApi('GET');if(!dead&&epoch===generation&&r.ok){adopt(r.data);return r.data?.enabled===true;}return false;}
      catch{return false;}finally{pollTask=null;}
    })();
    return pollTask;
  }
  function startSolo(pose) {
    solo=true;enabled=true;offset=0;finished=null;generation++;
    session={id:'solo',hostNetId:net?.social?.myNetId?.()??0,joinUntil:now(),shootAt:now()+5000,
      participants:[{netId:net?.social?.myNetId?.()??0,pose,slot:0}],self:{pose,slot:0}};
    state='countdown';publish();return true;
  }
  async function act(op,{id,pose='wave',netId}={}) {
    if(dead||busy)return false;
    refusal=null;
    if(op==='leave'&&(state==='done'||solo)){
      const leaveId=state==='done'&&!solo&&!isSolo()&&handled.has(finished?.key)?finished.id:null;
      session=null;finished=null;state='idle';solo=false;generation++;
      if(leaveId)void leaveShot(leaveId);
      publish();return true;
    }
    if(op!=='leave'&&locked())return false;
    if(op==='start'&&Math.hypot(getPosition().x-site.photo.x,getPosition().z-site.photo.z)>6)return false;
    if(op==='start'&&(isSolo()||!enabled))return startSolo(pose);
    if(solo)return false;
    busy=true;generation++;const epoch=generation;publish();
    try{
      const body={op,...(op==='start'?{}:{id:id??session?.id??finished?.id}),...(['start','join'].includes(op)?{pose}:{}),...(op==='kick'?{netId}:{})};
      let r=await net.nqClassPhotoApi('POST',body);
      if(!dead&&epoch===generation&&['start','join'].includes(op)&&r.status===409&&r.error==='session_exists'&&handledId(r.id)){
        // Recover a lost Leave (or Start/Join directly from done) once only.
        await leaveShot(r.id);
        if(dead||epoch!==generation)return false;
        r=await net.nqClassPhotoApi('POST',body);
      }
      if(dead||epoch!==generation)return false;
      if(op==='start'&&(r.data?.enabled===false||r.status===404||r.error==='offline'||r.status===503&&r.error==='nq_classphoto_off'))return startSolo(pose);
      if(r.ok){finished=null;if(op==='start')lastStart=now();if(op==='leave')state='idle';adopt(r.data);return true;}
      // The server admits one Start per account and minute. Say how long is left instead of a bare refusal;
      // one spare second covers the limiter's own rounding at the boundary.
      const left=lastStart===null?60:Math.ceil((lastStart+61000-now())/1000);
      refusal={op,status:r.status??null,error:r.error??null,wait:op==='start'&&r.status===429?Math.min(60,Math.max(1,Number.isFinite(left)?left:60)):null};
      if(r.status===503&&r.error==='nq_classphoto_off')adopt({enabled:false});
      if(r.error==='session_exists')next=0;
      return false;
    }catch{if(!dead&&epoch===generation&&op==='start')return startSolo(pose);return false;}finally{busy=false;publish();if(next===0)void poll();}
  }
  function tick() {
    if(dead)return;
    if(session&&!solo&&isSolo()){session=null;nearby=[];state='idle';generation++;publish();return;}
    if(session&&locked()) {void act('leave');return;}
    void poll();
    if(state==='countdown'&&session){
      publish();
      if(now()+offset>=session.shootAt&&shotKey(session)!==finished?.key){
        finished={id:session.id,key:shotKey(session)};state='capture';publish();const epoch=generation,id=session.id,key=finished.key,expires=session.shootAt+60000;
        // A final authoritative read can remove a kicked/blocked participant
        // after the preceding poll; never capture from a stale consent list.
        Promise.resolve().then(async()=>{
          if(!solo&&!await poll(true))return false;
          if(dead||epoch!==generation||!session||session.id!==id||locked())return false;
          return onCapture(snapshot());
        }).then(ok=>{if(!dead&&epoch===generation){if(!solo)handled.set(key,expires);state=ok===false?'idle':'done';session=null;solo=false;next=now()+1000;publish();}},()=>{if(!dead&&epoch===generation){if(!solo)handled.set(key,expires);state='idle';session=null;solo=false;publish();}});
      }
    }
  }
  return {snapshot,act,poll,tick,dispose(){if(dead)return;if(session&&!solo)void net?.nqClassPhotoApi?.('POST',{op:'leave',id:session.id});dead=true;generation++;session=null;nearby=[];}};
}
