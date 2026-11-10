import * as HPW from './env.mjs';
// Durable, at-least-once delivery. Printing is NOT acknowledgment.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const alive = pid => {try {process.kill(pid,0); return true;} catch(e) {return e.code === 'EPERM';}};
const write = (file,value) => {const tmp=`${file}.${process.pid}.${crypto.randomUUID()}.tmp`; fs.writeFileSync(tmp,JSON.stringify(value)+'\n',{mode:0o600});fs.renameSync(tmp,file);};
// Preserve waitevent's existing semantic dedupe, but only after ACK (never on print).
const notificationKey=line=>line.replace(/ \d{1,2}:\d{2}( \([^)]*\))?$/,'').replace(/^(STALL [a-z0-9]+ [^:]*):.*/,'$1');
export const REGISTRY = [
  {type:'failure', severity:'error', action:true, pattern:/^(?:BOXQ_DONE|HOSTQ_DONE) \S+ rc=([2-9]|[1-9]\d+)\b|REFUSED|^ADV_DONE \S+ rc=[1-9]|STATUS: NO-GO/},
  {type:'stall', severity:'error', action:true, pattern:/^STALL |^HOSTQ_STALL |^VPS_BASE_|^APINEW_LOW|^REDO_NEEDED |^BOXQ_BAD |^SERVER_(DOWN|UP) |^APINEW_FLOOR |^CI_(FAIL|FIXJOB|SKIP|GIVEUP|STILL) /},
  {type:'review-report', severity:'action', action:true, pattern:/^(RETRO_READY|QA_REPORT)\b/},
  {type:'routing', severity:'action', action:true, pattern:/^(COST_FLIP|X20_BEHIND)\b/},
];
export function classify(line, extra) {
  return REGISTRY.find(r=>r.pattern.test(line)) || (extra?.test(line) ? {type:'extra',severity:'action',action:true} : {type:'info',severity:'info',action:false});
}
export class EventBus {
  constructor({log,dir,legacyOffset,legacySeen,now=Date.now,isAlive=alive}) {Object.assign(this,{log,dir,legacyOffset,legacySeen,now,isAlive});}
  transaction(fn) {
    fs.mkdirSync(this.dir,{recursive:true});
    const lock=path.join(this.dir,'mutex');
    if(fs.existsSync(`${lock}.recovery`))throw Error('EVENTBUS_BUSY: recovery in progress');
    try {fs.mkdirSync(lock);} catch(e) {if(e.code==='EEXIST')throw Error('EVENTBUS_BUSY: retry operation; never delete a live mutex');throw e;}
    if(fs.existsSync(`${lock}.recovery`)){fs.rmdirSync(lock);throw Error('EVENTBUS_BUSY: recovery in progress');}
    fs.writeFileSync(path.join(lock,'owner.json'),JSON.stringify({pid:process.pid,at:this.now()}));
    try {
      const file=path.join(this.dir,'state.json');
      const s=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:1,source:null,backlog:[],delivery:null};
      if(s.version!==1)throw Error('Unsupported eventbus state');
      if(!s.seenKeys)s.seenKeys=this.legacySeen&&fs.existsSync(this.legacySeen)?fs.readFileSync(this.legacySeen,'utf8').split(/\r?\n/).filter(Boolean).slice(-400):[];
      const result=fn(s); write(file,s); return result;
    } finally {fs.unlinkSync(path.join(lock,'owner.json'));fs.rmdirSync(lock);}
  }
  poll({consumer='orchestrator',pid=process.pid,extra}={}) {
    return this.transaction(s=>{
      const now=this.now();
      if(s.delivery && s.delivery.pid!==pid && this.isAlive(s.delivery.pid)) throw Error('EVENTBUS_CONSUMER_BUSY: a live consumer owns the delivery');
      const data=fs.readFileSync(this.log),st=fs.statSync(this.log),identity=`${st.dev}:${st.ino}:${st.birthtimeMs}`;
      if(!s.source) {
        let offset=0;
        if(this.legacyOffset && fs.existsSync(this.legacyOffset)) {
          const raw=fs.readFileSync(this.legacyOffset,'utf8').trim();
          if(/^\d+$/.test(raw)) {let lines=Number(raw);while(lines>0){const n=data.indexOf(10,offset);if(n<0)break;offset=n+1;lines--;}}
        }
        s.source={identity,epoch:0,offset,prefix:data.subarray(0,Math.min(256,offset)).toString('base64')};
      }
      const prefix=Buffer.from(s.source.prefix,'base64');
      if(s.source.identity!==identity || data.length<s.source.offset || !data.subarray(0,prefix.length).equals(prefix)) {
        s.source={identity,epoch:s.source.epoch+1,offset:0,prefix:''};
        s.backlog.push({eventId:hash(`rotation:${identity}:${s.source.epoch}`),utc:new Date(now).toISOString(),sourceUTC:null,runId:null,type:'rotation',severity:'error',action:true,line:'STALL eventbus log rotated/truncated; retained pending deliveries; check producer coverage'});
      }
      let offset=s.source.offset,scanned=0;
      while(offset<data.length && s.backlog.length<1000 && scanned<20000) {
        const end=data.indexOf(10,offset); if(end<0)break; // An incomplete line is never consumed.
        const line=data.subarray(offset,end).toString('utf8').replace(/\r$/,''),r=classify(line,extra);
        if(r.action && !s.seenKeys.includes(notificationKey(line))) {
          const sourceUTC=(line.match(/\butc=(\d{4}-\d\d-\d\dT\S+)/)||[])[1]||null;
          const runId=(line.match(/\brun_id=([^\s]+)/)||[])[1]||null;
          s.backlog.push({eventId:hash(`${identity}:${s.source.epoch}:${offset}:${line}`),key:notificationKey(line),utc:new Date(now).toISOString(),sourceUTC,runId,type:r.type,severity:r.severity,action:true,line});
        }
        offset=end+1;scanned++;
      }
      s.source.offset=offset;s.source.prefix=data.subarray(0,Math.min(256,offset)).toString('base64');
      if(!s.backlog.length) {s.delivery=null;return {events:[],token:null};}
      if(!s.delivery || s.delivery.pid!==pid) s.delivery={token:crypto.randomUUID(),consumer,pid,heartbeat:now,ids:s.backlog.slice(0,50).map(e=>e.eventId)};
      s.delivery.heartbeat=now;
      return {token:s.delivery.token,events:s.backlog.filter(e=>s.delivery.ids.includes(e.eventId))};
    });
  }
  ack(token,ids) {
    return this.transaction(s=>{
      if(!s.delivery || s.delivery.token!==token || !ids.length || ids.some(id=>!s.delivery.ids.includes(id))) throw Error('EVENTBUS_ACK_REFUSED: stale token or unknown event ID');
      const set=new Set(ids);s.seenKeys=[...new Set([...s.seenKeys,...s.backlog.filter(e=>set.has(e.eventId)&&e.key).map(e=>e.key)])].slice(-400);s.backlog=s.backlog.filter(e=>!set.has(e.eventId));s.delivery.ids=s.delivery.ids.filter(id=>!set.has(id));
      s.lastAck={utc:new Date(this.now()).toISOString(),ids};if(!s.delivery.ids.length)s.delivery=null;
      return {ok:true,acked:ids.length,pending:s.backlog.length};
    });
  }
  // Explicit recovery only: never steal a mutex on mtime/lease age alone.
  recoverMutex() {
    const lock=path.join(this.dir,'mutex'),guard=`${lock}.recovery`;fs.mkdirSync(guard);
    try {
      const owner=JSON.parse(fs.readFileSync(path.join(lock,'owner.json'),'utf8'));
      if(!Number.isInteger(owner.pid) || owner.pid<1 || this.isAlive(owner.pid))throw Error('EVENTBUS_RECOVERY_REFUSED: owner alive/unknown');
      const quarantine=`${lock}.dead-${crypto.randomUUID()}`;fs.renameSync(lock,quarantine);
      fs.unlinkSync(path.join(quarantine,'owner.json'));fs.rmdirSync(quarantine);return {ok:true};
    } finally {fs.rmdirSync(guard);}
  }
}
export function eventbusIssues(dir,now=Date.now()) {
  const issues=[];
  const mutex=path.join(dir,'mutex');
  if(fs.existsSync(mutex)) {
    try {if(now-fs.statSync(mutex).mtimeMs>60000)issues.push('eventbus: mutex stuck >60s; check owner/PID (never age-delete)');}catch{}
  }
  const file=path.join(dir,'state.json');if(!fs.existsSync(file))return issues;
  try {const s=JSON.parse(fs.readFileSync(file,'utf8'));if(s.backlog?.length&&now-Date.parse(s.backlog[0].utc)>30*60000)issues.push(`eventbus: ${s.backlog.length} events unacknowledged for >30 min`);}catch{issues.push('eventbus: unreadable state; replay/recovery required');}
  return issues;
}
async function cli() {
  const get=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
  const pd=get('pd',HPW.HPW_PD);
  const bus=new EventBus({log:get('log',path.join(pd,'final_gate.log')),dir:get('state-dir',path.join(pd,'events')),legacyOffset:path.join(pd,'waker.off'),legacySeen:path.join(pd,'waker.seen')});
  const op=process.argv[2];
  if(op==='ack')return console.log(JSON.stringify(bus.ack(get('token'),get('ids','').split(',').filter(Boolean))));
  if(op==='recover-mutex')return console.log(JSON.stringify(bus.recoverMutex()));
  if(op!=='watch')throw Error('Usage: eventbus.mjs watch [--once] | ack --token TOKEN --ids ID,ID | recover-mutex');
  const deadline=Date.now()+Math.min(1680,Math.max(1,Number(get('deadline-sec',1680))))*1000;
  const extra=get('extra')?new RegExp(get('extra')):null;
  let lastToken=null;
  do {
    const r=bus.poll({extra});
    if(r.events.length && r.token!==lastToken) {console.log(JSON.stringify({...r,ack:'After handling, run eventbus.mjs ack --token <token> --ids <eventId,...>'}));lastToken=r.token;if(process.argv.includes('--once'))return;}
    await new Promise(r=>setTimeout(r,Math.min(15000,Math.max(1,deadline-Date.now()))));
  }while(Date.now()<deadline);
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) cli().catch(e=>{console.error(e.message);process.exitCode=1;});
