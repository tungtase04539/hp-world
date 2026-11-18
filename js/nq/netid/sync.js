import {createIdentity} from '../role/identity.js';
import {givenName} from '../../shared/person_name.js';
import {NQ_EVENT} from '../contract.js';
import {nqSyncEnabled} from '../flag.js';
import {inSite} from '../site.js';

const key=row=>JSON.stringify(row);
const equal=(a,b)=>key(a)===key(b);
function accepted(self,wanted){
  if(equal(self,wanted))return true;
  return wanted?.kind==='a'&&typeof wanted.name==='string'&&self?.kind==='a'&&self.name===undefined&&self.given===givenName(wanted.name)&&self.khoa===wanted.khoa;
}

export function createNqIdSync({game,installation,storage,now=Date.now,events=globalThis.window,setTimer=setTimeout,clearTimer=clearTimeout,
  search=globalThis.location?.search??'',site=inSite}={}){
  const identity=createIdentity({storage,now,emit:()=>{}});
  let dead=false,busy=false,timer=null,wasOnline=false,epoch=0,mode='probe',posted=false;
  let wanted=null,wantedKey='null',changedAt=-Infinity,needWrite=false,rejected=null;
  let nextGet=-Infinity,lastGet=-Infinity,lastPost=-Infinity,blockedUntil=0,failures=0;
  // FB-NQID 19/11 (owner): another player's name and cohort are drawn only while that player
  // AND this viewer stand inside the campus. The server applies the same rule; this gate makes
  // the tag follow a step through the school gate within a second, between two polls.
  let campus=false,pending=false;
  const inside=(x,z)=>{try{return site(x,z)===true;}catch{return false;}};
  const gate=(x,z)=>campus&&inside(x,z);
  function regate(){
    let p=null;try{p=game?.pState?.pos;}catch{}
    const next=inside(p?.x,p?.z),entered=next&&!campus;
    if(!next&&campus){campus=false;clearRows();}
    campus=next;try{game?.net?.ra?.()?.nqIdGate?.(gate);}catch{}
    return entered;
  }
  // One calm line for the player's own picker: the server holds this name for review.
  function setPending(value){value=value===true;if(value===pending)return;pending=value;try{installation?.namePending?.(value);}catch{}}
  const enabled=nqSyncEnabled(search);
  const clearRows=()=>{try{game?.net?.ra?.()?.nqIds?.([]);}catch{}};
  const online=()=>enabled&&typeof game?.net?.nqId==='function'&&game.net.online!==false&&(game.net.conn===undefined||game.net.conn==='live');
  function source(){
    try{
      const value=identity.get();if(value?.role==='student')return {kind:'s',given:givenName(value.name),khoa:value.khoa};
      if(value?.role==='alumni')return {kind:'a',...(value.share===false?{}:{name:value.name}),khoa:value.khoa};
    }catch{}return null;
  }
  function recompute(){
    const value=source(),fingerprint=key(value);
    if(fingerprint!==wantedKey){wanted=value;wantedKey=fingerprint;changedAt=now();rejected=null;needWrite=!!value||posted;setPending(false);}
  }
  const event=event=>{try{if((event?.detail??event)?.type==='role_set')recompute();}catch{}};
  let unsubscribe;
  if(enabled){
    if(typeof events?.addEventListener==='function'){events.addEventListener(NQ_EVENT,event);unsubscribe=()=>events.removeEventListener(NQ_EVENT,event);}
    else if(typeof events?.on==='function')unsubscribe=events.on('role_set',()=>recompute());
  }
  function dispose(){if(dead)return;dead=true;epoch++;if(timer!==null){try{clearTimer(timer);}catch{}timer=null;}try{unsubscribe?.();}catch{}clearRows();setPending(false);try{game?.net?.ra?.()?.nqIdGate?.(null);}catch{}}
  async function request(method,body,path=''){try{return await game.net.nqId(method,body,path);}catch{return {ok:false,error:'network'};}}
  function response(result,at){
    if(result?.status===503||result?.data?.enabled===false){mode='disabled';blockedUntil=at+600000;needWrite=false;clearRows();setPending(false);return false;}
    if(result?.status===404||result?.error==='non_json'||(result?.ok&&typeof result.data?.enabled!=='boolean')){mode='old';needWrite=false;clearRows();setPending(false);return false;}
    if(!result?.ok){blockedUntil=at+(result?.status===429?30000:Math.min(300000,15000*2**Math.min(failures++,5)));clearRows();return false;}
    mode='enabled';failures=0;blockedUntil=0;return true;
  }
  function validRows(rows){
    if(!Array.isArray(rows))return [];const clean=[],seen=new Set();
    for(const r of rows){
      if(!Number.isInteger(r?.netId)||r.netId<=0||seen.has(r.netId)||!['s','a'].includes(r.kind)||typeof r.khoa!=='string'||!/^\d{4}–\d{4}$/.test(r.khoa)||Object.keys(r).some(k=>!['netId','kind','khoa','name','given'].includes(k)))continue;
      if(r.name!==undefined&&(r.kind!=='a'||typeof r.name!=='string'||r.name.length>80))continue;
      if(r.given!==undefined&&(typeof r.given!=='string'||r.given.length>80)||r.name!==undefined&&r.given!==undefined)continue;
      clean.push({netId:r.netId,kind:r.kind,...(r.name===undefined?{}:{name:r.name}),...(r.given===undefined?{}:{given:r.given}),khoa:r.khoa});seen.add(r.netId);if(clean.length===128)break;
    }return clean;
  }
  async function tick(){
    if(dead||!enabled)return;let owns=false;
    try{
      if(installation?.state?.()?.disposed){dispose();return;}
      recompute();const at=now(),entered=regate();
      if(!online()){if(wasOnline)epoch++;wasOnline=false;clearRows();return;}
      if(!wasOnline){wasOnline=true;epoch++;mode='probe';nextGet=at;lastGet=-Infinity;blockedUntil=0;failures=0;needWrite=!!wanted||posted;}
      if(busy)return;busy=true;owns=true;const requestEpoch=epoch;
      if(mode==='old'||at<blockedUntil)return;
      const ra=game.net.ra?.(),unknown=(ra?.nqIdUnknown?.()??0)>0;
      if(entered)nextGet=at;
      // Outside the campus there is nobody to list: after the first probe no poll is sent.
      if(mode!=='enabled'||campus&&(at>=nextGet||(unknown&&at-lastGet>=3000))){
        lastGet=at;const result=await request('GET');
        if(dead||!online()||requestEpoch!==epoch||!response(result,now()))return;
        try{ra?.nqIdGate?.(gate);}catch{}
        ra?.nqIds?.(campus?validRows(result.data.ids):[]);
        if(!accepted(result.data.self??null,wanted))needWrite=true;
        else setPending(result.data.pending===true&&!!wanted);
        // Reserve one timer quantum so observed GET spacing remains 10–14 s.
        nextGet=at+10000+Math.random()*3000;
      }
      const stamp=now();
      if(mode==='enabled'&&needWrite&&rejected!==wantedKey&&stamp-changedAt>=1000&&stamp-lastPost>=2100){
        const value=wanted,fingerprint=wantedKey;lastPost=stamp;
        const result=await request(value?'POST':'DELETE',value??undefined);
        if(dead||!online()||requestEpoch!==epoch)return;
        if(result?.status===400){rejected=fingerprint;needWrite=false;setPending(false);return;}
        if(!response(result,now()))return;
        posted=!!value;needWrite=wantedKey!==fingerprint||!accepted(result.data.self??null,value);
        if(wantedKey===fingerprint)setPending(!needWrite&&!!value&&result.data.pending===true);
      }
    }catch{}finally{if(owns)busy=false;}
  }
  async function report(netId){
    try {
      if(dead||!enabled||!Number.isInteger(netId)||netId<=0)return false;
      try{game.net.ra?.()?.nqIdHide?.(netId);}catch{}
      if(!online()||mode!=='enabled')return false;
      const requestEpoch=epoch,result=await request('POST',{netId},'/report');
      if(dead||!online()||requestEpoch!==epoch)return false;
      if(!result?.ok){if(result?.status!==404&&result?.status!==400)response(result,now());return false;}
      return result.data?.ok===true;
    }catch{return false;}
  }
  function schedule(){if(dead||!enabled)return;timer=setTimer(()=>{timer=null;void tick();schedule();},1000);timer?.unref?.();}
  if(enabled){recompute();schedule();void tick();}else mode='off';
  return Object.freeze({tick,report,dispose,state:()=>({mode,kind:wanted?.kind??null,posted,campus,pending})});
}
