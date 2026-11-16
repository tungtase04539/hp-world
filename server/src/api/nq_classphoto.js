import {randomUUID} from 'node:crypto';
import {httpError} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {SITE,POLY} from '../../../js/nq/site.js';

const active=s=>!!s?.conn&&s.state==='active'&&Number.isInteger(s.netId)&&s.netId>0&&Number.isFinite(s.entity?.x)&&Number.isFinite(s.entity?.z);
const channel=s=>Number.isInteger(Number(s?.channel))&&Number(s.channel)>=1?Number(s.channel):1;
const near=(a,b,r)=>!!a&&!!b&&(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
function inside({x,z}) {
  let yes=false;
  for(let i=0,j=POLY.length-1;i<POLY.length;j=i++){
    const a=POLY[i],b=POLY[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
const poseOk=p=>p==='wave'||p==='clap';
function valid(b) {
  if(!b||typeof b!=='object'||Array.isArray(b))return false;
  const keys=b.op==='start'?['op','pose']:b.op==='join'?['op','id','pose']:b.op==='kick'?['op','id','netId']:['leave','shoot'].includes(b.op)?['op','id']:null;
  return !!keys&&Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k))&&
    (b.op==='start'||isUuid(b.id))&&(!keys.includes('pose')||poseOk(b.pose))&&(!keys.includes('netId')||Number.isInteger(b.netId)&&b.netId>0);
}

export function register(app,opts={}) {
  const now=()=>opts.now?.()??app.nowMs?.()??Date.now();
  const sessions=new Map(),own=new Map();
  const readLimiter=createKeyedLimiter({rate:1,burst:5,max:20000});
  const postLimiter=createKeyedLimiter({rate:.5,burst:6,max:20000});
  const startLimiter=createKeyedLimiter({rate:1/60,burst:1,max:20000});
  // All mutations, including lazy reads, serialize across asynchronous block checks.
  let queue=Promise.resolve();
  const serial=fn=>{const result=queue.then(fn);queue=result.catch(()=>{});return result;};
  const live=id=>app.get('sessions').byAccount.get(id);
  function drop(s){sessions.delete(s.id);for(const id of s.participants.keys())if(own.get(id)===s.id)own.delete(id);}
  function remove(s,id){s.participants.delete(id);if(own.get(id)===s.id)own.delete(id);let slot=s.participants.has(s.hostAccount)?0:1;for(const p of s.participants.values())p.slot=slot++;}
  const blocked=(a,b)=>app.db.one("SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1))",[a,b]);
  async function recheck(s) {
    const accepted=[];
    for(const id of s.participants.keys()){
      let refused=false;
      for(const earlier of accepted)if(await blocked(id,earlier)){refused=true;break;}
      if(refused)remove(s,id);else accepted.push(id);
    }
  }
  async function sweep(at) {
    for(const s of sessions.values()){
      const host=live(s.hostAccount);
      if(at>=s.createdAt+120000||s.shootAt!==null&&at>=s.shootAt+60000||!active(host)||channel(host)!==s.channel||host.netId!==s.hostNetId){drop(s);continue;}
      for(const [id,p]of s.participants){const ss=live(id);if(!active(ss)||channel(ss)!==s.channel||ss.netId!==p.netId)remove(s,id);}
      if(s.shootAt===null&&at>s.joinUntil){await recheck(s);s.shootAt=s.joinUntil+5000;}
    }
  }
  const open=(s,at)=>s.shootAt===null&&at<=s.joinUntil;
  function view(s,id){return s?{id:s.id,hostNetId:s.hostNetId,joinUntil:s.joinUntil,shootAt:s.shootAt,
    participants:[...s.participants.values()].map(({netId,pose,slot})=>({netId,pose,slot})),
    self:{slot:s.participants.get(id).slot,pose:s.participants.get(id).pose}}:null;}
  function response(id,at) {
    const ss=live(id),nearby=[];
    if(active(ss))for(const s of sessions.values()){
      if(open(s,at)&&s.channel===channel(ss)&&near(ss.entity,live(s.hostAccount)?.entity,8))nearby.push({id:s.id,hostNetId:s.hostNetId,count:s.participants.size,joinUntil:s.joinUntil});
      if(nearby.length===3)break;
    }
    return {enabled:true,now:at,session:view(sessions.get(own.get(id)),id),nearby};
  }
  app.http.use(async(req,res)=>{
    if(!['/v1/nq/classphoto','/v1/nq/classphoto/'].includes(req.path)||!['GET','HEAD','POST'].includes(req.method))return;
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&app.has('auth')&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!(req.method==='POST'?postLimiter:readLimiter).take(claims.sub,now()))throw httpError(429,'rate_limited');
    req.nqClassPhotoActor=await gateActor(app,claims.sub);
    if(app.config.nqClassPhoto?.enabled===true)return;
    if(req.method==='POST')throw httpError(503,'nq_classphoto_off');
    res.json({enabled:false});return true;
  });
  app.http.get('/v1/nq/classphoto',req=>serial(async()=>{
    if(Object.keys(req.queryObj).length)throw httpError(400,'bad_request');
    const at=now();await sweep(at);return response(req.nqClassPhotoActor.accountId,at);
  }));
  app.http.post('/v1/nq/classphoto',req=>serial(async()=>{
    const b=req.json;if(!valid(b))throw httpError(400,'bad_request');
    const at=now(),id=req.nqClassPhotoActor.accountId;await sweep(at);
    const ss=live(id);
    if(!active(ss))throw httpError(403,'not_at_spot');
    if(b.op==='start'){
      if(!inside(ss.entity)||!near(ss.entity,SITE.photo,6))throw httpError(403,'not_at_spot');
      const mine=sessions.get(own.get(id));
      if(mine)throw httpError(409,'session_exists',{id:mine.id});
      for(const s of sessions.values())if(open(s,at)&&s.channel===channel(ss)&&near(ss.entity,live(s.hostAccount)?.entity,8))throw httpError(409,'session_exists',{id:s.id});
      if(!startLimiter.take(id,at))throw httpError(429,'rate_limited');
      if(sessions.size>=500)throw httpError(503,'nq_classphoto_full');
      const s={id:randomUUID(),hostAccount:id,hostNetId:ss.netId,channel:channel(ss),createdAt:at,joinUntil:at+20000,shootAt:null,
        participants:new Map([[id,{netId:ss.netId,pose:b.pose,slot:0}]]),kicked:new Set()};
      sessions.set(s.id,s);own.set(id,s.id);
    }else{
      const s=sessions.get(b.id);if(!s)throw httpError(404,'not_found');
      if(b.op==='join'){
        if(!open(s,at))throw httpError(409,'closed');
        if(channel(ss)!==s.channel||!near(ss.entity,live(s.hostAccount)?.entity,8)||s.kicked.has(id))throw httpError(403,'cannot_join');
        if(own.has(id)&&own.get(id)!==s.id)throw httpError(409,'session_exists',{id:own.get(id)});
        if(!s.participants.has(id)&&s.participants.size>=12)throw httpError(409,'full');
        for(const other of s.participants.keys())if(other!==id&&await blocked(id,other))throw httpError(403,'cannot_join');
        const slot=s.participants.get(id)?.slot??s.participants.size;
        s.participants.set(id,{netId:ss.netId,pose:b.pose,slot});own.set(id,s.id);
      }else if(b.op==='leave'){
        if(id===s.hostAccount&&(s.shootAt===null||at<s.shootAt))drop(s);else remove(s,id);
      }else{
        if(id!==s.hostAccount)throw httpError(403,'cannot_join');
        if(b.op==='kick'){
          const target=[...s.participants].find(([other,p])=>other!==id&&p.netId===b.netId)?.[0];
          if(target){remove(s,target);s.kicked.add(target);}
        }else if(s.shootAt===null){await recheck(s);s.shootAt=at+5000;}
      }
    }
    return response(id,at);
  }),{bodyLimit:256});
}
