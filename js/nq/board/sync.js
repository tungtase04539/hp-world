import {checkBoardText, composeTemplate} from './rules.js';
import {parseKhoa} from '../wall/wall.js';
import {vnDay} from '../../shared/v2/clock.js';

const KEY='hp3d.nq.sync.v1';
const surfaces=['board','wall'];
const idOK=id=>typeof id==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(id)&&!/[\r\n]/.test(id);
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const copy=row=>({...row,...(row.tpl?{tpl:{...row.tpl}}:{})});
const ordered=rows=>rows.sort((a,b)=>b.at-a.at||String(a.id).localeCompare(String(b.id)));

export function mergeEntries(local=[], remote=[], pushedIds={}) {
  const rows=new Map();
  const pushed=id=>pushedIds instanceof Map?pushedIds.get(id):pushedIds instanceof Set?(pushedIds.has(id)?id:null):pushedIds?.[id];
  const remoteIds=new Set(remote.map(row=>row?.id));
  for(const row of local) {
    if(!plain(row)||!idOK(row.id)||!Number.isFinite(row.at))continue;
    const canonical=pushed(row.id);
    if(canonical&&remoteIds.has(canonical))continue;
    if(!rows.has(row.id))rows.set(row.id,copy(row));
  }
  for(const row of remote)if(plain(row)&&idOK(row.id)&&Number.isFinite(row.at))rows.set(row.id,copy(row));
  const result=ordered([...rows.values()]);
  return result.slice(0,result.some(row=>row.khoa)?240:120);
}

export function createNqSync({request, isOnline=()=>true, storage, now=Date.now, templates, readFree=()=>false, localEntries=()=>[], onChange=()=>{}}={}) {
  let backing, disposed=false, enabled=null, disabledUntil=0;
  const state=Object.fromEntries(surfaces.map(surface=>[surface,{rows:[],next:0,pull:null,writeUntil:0,netFail:false}]));
  const pushed={board:Object.create(null),wall:Object.create(null)}, inflight=new Map();
  // NQBOARD3: only device stores feed the outbox; remote/seed rows never enter it.
  let draining=null, wasOnline=false, retryOnReconnect=false, nextUpload=0, halted=null;
  const time=()=>{try{const at=now();return Number.isFinite(at)&&at>=0?at:null;}catch{return null;}};
  const online=()=>{try{return !disposed&&typeof request==='function'&&isOnline()===true;}catch{return false;}};
  const canRead=()=>{try{return readFree()===true;}catch{return false;}};
  const outcome=reason=>({ok:false,error:reason});
  function persist() {
    try {backing?.setItem(KEY,JSON.stringify({version:1,pushed,halted}));}catch{}
  }
  try {
    backing=storage===undefined?globalThis.localStorage:storage;
    const saved=JSON.parse(backing?.getItem(KEY)??'null');
    if(saved?.version===1&&['daily_limit','rate_limited','invalid'].includes(saved.halted?.error)&&typeof saved.halted.day==='string')halted=saved.halted;
    if(saved?.version===1)for(const surface of surfaces) {
      if(!plain(saved.pushed?.[surface]))continue;
      for(const [id,remoteId]of Object.entries(saved.pushed[surface]).slice(-512)) {
        if(idOK(id)&&typeof remoteId==='string'&&/^remote-(board|wall)-[1-9][0-9]{0,18}$/.test(remoteId))pushed[surface][id]=remoteId;
      }
    }
  } catch {}
  function entry(surface,input,remote=false) {
    const at=time();
    if(at===null||!surfaces.includes(surface)||!plain(input)||!['tpl','free'].includes(input.kind))return null;
    if(remote) {
      if(!exact(input,['id','surface','kind','tpl','text','sig','khoa','day','at'])||input.surface!==surface||typeof input.id!=='string'||!/^[1-9][0-9]{0,18}$/.test(input.id))return null;
      if(input.kind==='tpl'?input.text!==null:input.tpl!==null)return null;
      if(surface==='board'?input.khoa!==null:input.sig!==null)return null;
    } else if(Object.keys(input).some(key=>!['id','surface','kind','tpl','text','sig','khoa','day','at'].includes(key))||!idOK(input.id)||input.surface!==undefined&&input.surface!==surface)return null;
    if(!Number.isFinite(input.at)||input.at<0||typeof input.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.day)||vnDay(input.at)!==input.day)return null;
    const result={id:remote?'remote-'+surface+'-'+input.id:input.id,kind:input.kind,day:input.day,at:input.at};
    if(surface==='board') {
      if(!['student','alumni','parent'].includes(input.sig)||!Object.hasOwn(templates?.signatures??{},input.sig))return null;
      if(!remote&&Object.hasOwn(input,'khoa'))return null;
      result.sig=input.sig;
    } else {
      const cohort=parseKhoa(input.khoa,{nowMs:at});
      if(!cohort||!remote&&Object.hasOwn(input,'sig'))return null;
      result.khoa=cohort.label;
    }
    if(input.kind==='tpl') {
      if(!exact(input.tpl,['o','t','w'])||Object.values(input.tpl).some(value=>typeof value!=='string')||composeTemplate(templates,input.tpl,'vi')===null||!remote&&Object.hasOwn(input,'text'))return null;
      result.tpl={...input.tpl};
    } else {
      if(!canRead()||typeof input.text!=='string'||!remote&&Object.hasOwn(input,'tpl'))return null;
      const verdict=checkBoardText(input.text,{freeSay:true,schoolNames:templates?.schoolNames});
      if(!verdict.ok||!verdict.text.trim())return null;
      result.text=verdict.text;
    }
    return result;
  }
  function remote(surface) {
    try {
      if(disposed||!surfaces.includes(surface))return [];
      const aliases=new Map(Object.entries(pushed[surface]).map(([local,id])=>[id,local]));
      return state[surface].rows.filter(row=>row.kind!=='free'||canRead()).map(row=>({...copy(row),id:aliases.get(row.id)??row.id}));
    }catch{return [];}
  }
  function disabled(at) {
    enabled=false;disabledUntil=at+600000;
    for(const surface of surfaces){state[surface].rows=[];state[surface].next=disabledUntil;}
  }
  async function pull(surface) {
    try {
      if(!surfaces.includes(surface)||!online())return outcome('offline');
      const target=state[surface], at=time();
      if(at===null)return outcome('clock');
      if(target.pull)return target.pull;
      if(enabled===false&&at<disabledUntil)return outcome('disabled');
      if(at<target.next)return {ok:true,entries:remote(surface)};
      target.next=at+60000;
      target.pull=Promise.resolve().then(async()=>{
        try {
          let result;
          // NQV3M: remember a GET lost to the network (not a server answer) for reconnect.
          try{result=await request('GET',undefined,'?surface='+surface);}catch(error){target.netFail=true;throw error;}
          target.netFail=result?.ok!==true&&['offline','network'].includes(result?.error);
          if(disposed)return outcome('disposed');
          const data=result?.ok===true?result.data:null;
          if(data?.enabled===false){disabled(time()??at);return outcome('disabled');}
          if(data?.enabled!==true||!Array.isArray(data.entries))throw Error('response');
          enabled=true;disabledUntil=0;
          target.rows=ordered(data.entries.slice(0,1000).map(row=>entry(surface,row,true)).filter(Boolean)).slice(0,surface==='board'?120:240);
          return {ok:true,entries:remote(surface)};
        }catch{target.next=(time()??at)+300000;return outcome('network');}
        finally{target.pull=null;}
      });
      return await target.pull;
    }catch{return outcome('network');}
  }
  async function push(surface,input) {
    try {
      if(!surfaces.includes(surface)||!online())return outcome('offline');
      const at=time(), target=state[surface];
      if(at===null)return outcome('clock');
      if(enabled===false)return outcome('disabled');
      if(at<target.writeUntil)return outcome('backoff');
      if(at<(target.deferUntil??0))return outcome('alumni_only');
      const local=entry(surface,input);
      if(!local)return outcome('invalid');
      if(pushed[surface][local.id])return {ok:true,id:pushed[surface][local.id]};
      const key=surface+':'+local.id;
      if(inflight.has(key))return inflight.get(key);
      const pending=Promise.resolve().then(async()=>{
        try {
          if(enabled===null)await pull(surface);
          if(disposed||!online()||enabled!==true)return outcome('disabled');
          const body={surface,clientId:local.id,kind:local.kind,
            ...(local.kind==='tpl'?{tpl:local.tpl}:{text:local.text}),
            ...(surface==='board'?{sig:local.sig}:{khoa:local.khoa})};
          nextUpload=(time()??at)+1000; // NQBOARD3: also space catch-up after a fresh user POST.
          const result=await request('POST',body);
          if(disposed)return outcome('disposed');
          if(result?.error==='nq_board_off'||result?.data?.enabled===false){disabled(time()??at);return outcome('disabled');}
          // FB-NQID: the server holds a non-alumnus identity for this account (normally the
          // role sync has not landed yet). The note stays on the device; the wall alone
          // waits a minute, and the outbox is never halted for it.
          // Round 2: 1, 4 and 16 minutes, then the wall stops asking until the page reloads.
          if(result?.error==='alumni_only'){
            target.refusals=(target.refusals??0)+1;
            target.deferUntil=target.refusals>3?Infinity:(time()??at)+60000*4**(target.refusals-1);
            return outcome('alumni_only');
          }
          // Preserve refusals so the outbox stops, rather than retrying a rejected note.
          if(result?.ok!==true&&['daily_limit','rate_limited','invalid','bad_request','text_refused','free_text_not_allowed'].includes(result?.error)) {
            const error=['daily_limit','rate_limited'].includes(result.error)?result.error:'invalid';
            halted={error,day:vnDay(time()??at)};persist();return outcome(error);
          }
          const row=result?.ok===true&&result.data?.enabled===true?entry(surface,result.data.entry,true):null;
          if(!row){target.writeUntil=(time()??at)+300000;return outcome('network');}
          pushed[surface][local.id]=row.id;target.refusals=0;
          const ids=Object.keys(pushed[surface]);for(const id of ids.slice(0,Math.max(0,ids.length-512)))delete pushed[surface][id];
          persist();
          target.rows=ordered([row,...target.rows.filter(item=>item.id!==row.id)]).slice(0,surface==='board'?120:240);
          return {ok:true,id:row.id};
        }catch{target.writeUntil=(time()??at)+300000;return outcome('network');}
        finally{inflight.delete(key);}
      });
      inflight.set(key,pending);
      return await pending;
    }catch{return outcome('network');}
  }
  function status() { return online()&&enabled===true?'online':'local'; }
  function resync() {
    const live=online(), at=time();
    if(!live){wasOnline=false;return Promise.resolve(outcome('offline'));}
    // NQV3M: a read schedule set by a network failure is retried at once on reconnect;
    // server answers (disabled, quota, malformed) keep their back-off.
    if(!wasOnline){wasOnline=true;retryOnReconnect=false;for(const surface of surfaces){const s=state[surface];s.writeUntil=0;if(s.netFail){s.netFail=false;s.next=0;}}}
    if(draining)return draining;
    if(at===null||at<nextUpload||retryOnReconnect)return Promise.resolve(outcome('backoff'));
    if(halted&&halted.error!=='invalid'&&halted.day!==vnDay(at)){halted=null;persist();}
    if(halted)return Promise.resolve(outcome(halted.error));
    nextUpload=at+1000;
    let changed=false;
    draining=Promise.resolve().then(async()=>{
      const pending=surfaces.flatMap(surface=>{
        const rows=localEntries(surface);
        if(at<(state[surface].deferUntil??0))return []; // FB-NQID: a deferred wall never blocks board notes.
        return (Array.isArray(rows)?rows:[]).filter(row=>idOK(row?.id)&&!row.id.startsWith('remote-')&&!pushed[surface][row.id]).map(row=>({surface,row}));
      }).sort((a,b)=>a.row.at-b.row.at||a.row.id.localeCompare(b.row.id));
      if(!pending.length)return {ok:true};
      const {surface,row}=pending[0];
      if(!entry(surface,row)){halted={error:'invalid',day:vnDay(at)};persist();return outcome('invalid');}
      const ready=await pull(surface);
      changed=ready.ok||ready.error==='disabled';
      if(!ready.ok||!online()||enabled!==true)return ready;
      if(halted)return outcome(halted.error);
      const result=await push(surface,row);
      // Measure spacing after completion too; a slow POST cannot cause a burst.
      nextUpload=(time()??at)+1000;
      if(!result.ok&&['network','offline'].includes(result.error))retryOnReconnect=true;
      return result;
    }).catch(()=>{retryOnReconnect=true;return outcome('network');}).finally(()=>{draining=null;if(changed&&!disposed)try{onChange();}catch{}});
    return draining;
  }
  function dispose() {disposed=true;for(const surface of surfaces)state[surface].rows=[];inflight.clear();}
  return {pull,push,remote,dispose,resync,status};
}
