import VASE_IMPORT from '../../../content/nq/vase.json' with {type:'json'};
import {contentTable,contentText,uiFormat,uiPlain,userText} from '../../shared/ui_text.js';
import {vnDay} from '../../shared/v2/clock.js';
import {qaAllowed} from '../../qagate.js';
import {nqSyncEnabled} from '../flag.js';
import {checkBoardText} from '../board/rules.js';
import {createVaseOverlay} from './overlay.js';

const T=contentTable(VASE_IMPORT,'content/nq/vase.json');
const KEY='hp3d.nq.vase.v1',CELEBRATED=KEY+'.celebrated';
const TEACHERS=new Set(['nq_t01','nq_t02','nq_t03','nq_t04']);
const validDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'));
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function createFlowerVase({win=globalThis.window,doc=globalThis.document,storage,now=Date.now,lang=()=> 'vi',tier=0,search='',net,identity,getCell=()=>null,inSchool=()=>false,onChange=()=>{},qa=false,ready=()=>undefined}={}) {
  const inert=Object.freeze({yardHeader:()=>undefined,dispose(){}});
  if(!nqSyncEnabled(search)||typeof net?.nqFlowersApi!=='function')return inert;
  const overlay=createVaseOverlay({win,doc,tier});
  let savedDay=null,dead=false,started=false,timer=null,queue=[],celebrated=[],snapshot=null,lastText='',nextPull=0,disabledUntil=0,busyPull=false,busyPost=false,lastContext='',qaApi;
  const language=()=>typeof lang==='function'?lang():lang;
  const online=()=>net.online!==false&&(net.conn===undefined||net.conn==='live');
  // Local VN time expires offline work only. The server alone supplies the accepted gift day/totals.
  const localDay=()=>vnDay(now());
  const cohort=()=>identity?.get?.()?.khoa??null;
  const present=()=>!!inSchool()||typeof getCell()==='string'&&getCell().startsWith('nq_');
  const read=key=>{try{return JSON.parse(storage?.getItem(key)??'null');}catch{return null;}};
  const save=()=>{try{storage?.setItem(KEY,JSON.stringify({v:1,queue}));storage?.setItem(CELEBRATED,JSON.stringify(celebrated));}catch{/* RAM remains usable. */}};
  function restore(){
    const saved=read(KEY),done=read(CELEBRATED),day=localDay();
    if(saved?.v===1&&Array.isArray(saved.queue))for(const item of saved.queue){
      if(item&&validDay(item.day)&&item.day===day&&TEACHERS.has(item.teacherId)&&(item.khoa===null||typeof item.khoa==='string')&&!queue.some(q=>q.day===item.day&&q.teacherId===item.teacherId))queue.push({day:item.day,teacherId:item.teacherId,khoa:item.khoa,retryAt:0});
      if(queue.length===8)break;
    }
    if(Array.isArray(done))celebrated=done.filter(x=>x&&validDay(x.day)&&T.milestones.some(m=>m.at===x.at)).slice(-12);
  }
  function prune(){const day=localDay();if(day===savedDay)return;savedDay=day;queue=queue.filter(q=>q.day===day);celebrated=celebrated.filter(x=>x.day===day);save();}
  function current(){return snapshot?.day===localDay()?snapshot:null;}
  function text(hall=false){
    const s=current();if(!s)return;
    const k=cohort(),has=k!==null&&s.khoa?.label===k;
    return uiFormat(contentText(T,hall?(has?'hallChip.cohort':'hallChip.school'):(has?'yardLine':'yardLineSchool'),language()),has?{n:s.total,m:s.khoa.total}:{n:s.total});
  }
  function render(){
    const line=text(),plain=line?uiPlain(line):'';
    if(plain!==lastText){lastText=plain;onChange();}
    if(!getCell()&&inSchool()&&line){const raw=uiPlain(line);overlay.yard(userText(checkBoardText(raw,{freeSay:true})));}
    else overlay.yard(null);
    overlay.hall(getCell()==='nq_hoi_truong'?text(true):null);
  }
  function celebrate(){
    const s=current();if(!s||!present())return;
    const crossed=T.milestones.map((m,i)=>i).filter(i=>s.total>=T.milestones[i].at&&!celebrated.some(c=>c.day===s.day&&c.at===T.milestones[i].at));
    if(!crossed.length)return;
    for(const i of crossed)celebrated.push({day:s.day,at:T.milestones[i].at});save();
    const index=crossed.at(-1),m=T.milestones[index],rotation=Math.floor(Date.parse(s.day+'T00:00:00Z')/86400000)%m.thanks.length;
    overlay.celebrate({toast:uiFormat(contentText(T,['milestones',index,'toast'],language()),{n:m.at}),caption:contentText(T,['milestones',index,'thanks',rotation],language())});
  }
  function accept(data){
    if(!data||data.enabled!==true||!validDay(data.day)||!count(data.total)||!(data.khoa===null||data.khoa&&typeof data.khoa.label==='string'&&count(data.khoa.total)))return false;
    snapshot={day:data.day,total:data.total,khoa:data.khoa?{label:data.khoa.label,total:data.khoa.total}:null};
    render();celebrate();return true;
  }
  function disabled(){disabledUntil=now()+600000;nextPull=disabledUntil;snapshot=null;overlay.clear();render();}
  async function request(method,body,query=''){try{return await net.nqFlowersApi(method,body,query);}catch{return {ok:false,error:'network'};}}
  async function flush(force=false){
    if(dead||busyPost||!online()||now()<disabledUntil||!present())return;
    busyPost=true;prune();
    try{for(const item of [...queue]){
      if(dead||!present()||now()<disabledUntil)break;
      if(!force&&item.retryAt>now())continue;
      const result=await request('POST',{teacherId:item.teacherId,khoa:item.khoa});if(dead)return;
      if(result.data?.enabled===false||result.error==='nq_flowers_off'){disabled();item.retryAt=disabledUntil;break;}
      if(result.ok&&accept(result.data)){queue=queue.filter(q=>q!==item);save();nextPull=0;await pull(false);}
      else if(result.status===400||result.status===403){queue=queue.filter(q=>q!==item);save();}
      else{item.retryAt=now()+300000;save();}
    }}finally{busyPost=false;}
  }
  async function pull(retry=true){
    if(dead||busyPull||!present()||now()<disabledUntil)return;
    if(!online()){nextPull=now()+60000;return;}
    busyPull=true;nextPull=now()+60000;
    try{
      const k=cohort(),result=await request('GET',undefined,k===null?'':'?khoa='+encodeURIComponent(k));if(dead)return;
      if(result.data?.enabled===false){disabled();return;}
      if(result.ok)accept(result.data);
    }finally{busyPull=false;}
    if(retry)await flush(true);
  }
  function enqueue(teacherId,day){
    if(!TEACHERS.has(teacherId))return;
    prune();if(!queue.some(q=>q.day===day&&q.teacherId===teacherId)){
      if(queue.length>=8)queue.shift();queue.push({teacherId,day,khoa:cohort(),retryAt:0});save();
    }
  }
  function event(e){
    if(dead||!started)return;
    const d=e.detail;
    if(d?.type==='flower_given'&&TEACHERS.has(d.teacherId)){
      enqueue(d.teacherId,localDay());
      if(online()&&now()>=disabledUntil&&current())overlay.fly(contentText(T,'flying',language()),d.teacherId);
      void flush();
    }
    if(d?.type==='gate_enter'){nextPull=0;void pull();}
    if(d?.type==='role_set'){snapshot=null;nextPull=0;render();void pull();}
  }
  function tick(){
    if(dead)return;
    prune();
    if(snapshot&&snapshot.day!==localDay()){snapshot=null;nextPull=0;render();}
    if(!online()){if(snapshot){snapshot=null;overlay.clear();}render();}
    else{
      const context=JSON.stringify([getCell(),present(),cohort(),language(),localDay()]);
      if(context!==lastContext){lastContext=context;render();celebrate();}
      if(present()){
        if(now()>=nextPull&&now()>=disabledUntil)void pull();
        else void flush();
      }
    }
    overlay.layout();timer=win.setTimeout(tick,1000);
  }
  // Factories never call injected callbacks while glue's controller/refresh are in their TDZ.
  timer=win.setTimeout(async()=>{
    if(dead)return;
    try{await ready();}catch{return;}
    if(dead)return;restore();started=true;win.addEventListener('hp3d:nq',event);
    if(qa&&qaAllowed(win.location)){
      win.__hp??={};qaApi=Object.freeze({inject({total,khoa=null}){if(!dead)accept({enabled:true,day:localDay(),total,khoa});},state:()=>({enabled:now()>=disabledUntil,day:current()?.day??null,total:current()?.total??null,khoa:current()?.khoa??null,queue:queue.map(q=>({...q})),celebrated:celebrated.map(c=>({...c}))})});win.__hp.nqVase=qaApi;
    }
    tick();
  },0);
  return Object.freeze({yardHeader(){const header=online()?text():undefined;return header?{header}:undefined;},dispose(){if(dead)return;dead=true;win.clearTimeout(timer);win.removeEventListener('hp3d:nq',event);overlay.dispose();if(win.__hp?.nqVase===qaApi)delete win.__hp.nqVase;}});
}
