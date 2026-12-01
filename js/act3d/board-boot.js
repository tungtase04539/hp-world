import { LIFE_POINTS } from '../shared/life.js';
import { addInteraction,on } from '../gamehooks.js';
import { registerActivityApp } from '../phone/activities.js';
import { setDestination } from '../map2/index.js';
import { qaAllowed } from '../qagate.js';
export function initBoardBoot(ctx,{models,now,directory}) {
 const doc=document,life=ctx.life,tables=LIFE_POINTS.filter(p=>p.kind==='chess').map(point=>({apiVersion:1,id:point.id,point,vi:point.id==='chess-opera'?'Bàn đá vườn hoa Nhà hát':'Bàn đá hồ Tam Bạc',en:point.id==='chess-opera'?'Stone table · Opera House garden':'Stone table · Tam Bạc Lake',x:point.x,z:point.z,yaw:0,topY:.76,seats:[{z:1,yaw:Math.PI},{z:-1,yaw:0}]}));
 let cur=null,view=null,load=null,ticket=0,css=null,pollAt=0,pending=false,posed=false,why=null;
 const released=new Set(),empty=[],near=[],pv={x:0,y:0,z:0,yaw:0,sit:true},lang=()=>doc.documentElement.lang==='en'?'en':'vi';
 const name=t=>t[lang()],dist=t=>Math.hypot(ctx.pState.pos.x-t.x,ctx.pState.pos.z-t.z);
 function choice(state){const seats=Array.isArray(state?.seats)?state.seats:Array.isArray(state?.seat)?state.seat:null,account=ctx.net?.economyAccountId?.(),own=state?.you>=0&&Number.isInteger(state.seat)?state.seat:seats?.indexOf(account)??-1,human=p=>p&&p!=='npc'&&p!==account;return {seat:own>=0?own:seats?human(seats[0])?1:0:state?.players>0?1:0,spectate:own<0&&(seats?seats.filter(human).length>=2:state?.players>=2&&!state?.npc)};}
 function ambient(t,show,seat=0){const m=models.get(t.id);if(m?.ambient)m.ambient.visible=show;if(m?.elder)m.elder.visible=show||seat!==1;}
 function ended(reason){if(!cur)return;const t=cur.table;why=reason;released.add(t.id);ambient(t,true);cur=null;view=null;ticket++;load?.remove();load=null;doc.body.classList.remove('board3d-seated','board3d-muted');ctx.pState.sit=false;ctx.player.sit(false);if(life.active?.id===t.id)life.focus(null);ctx.releaseKeys?.();}
 function end(reason='leave'){if(view)view.end(reason);else ended(reason);}
 async function sit(id,options={}) {
 const table=tables.find(t=>t.id===id);if(!table||pending)return false;if(cur){if(cur.table.id===id)return view;end('other-activity');}
 pending=true;
 try{
 const r=await life.command(table.point,'poll'),state=r?.ok?r:life.states.get(id),pick=ctx.net?.online?choice(state):{seat:0,spectate:false};
 if(pick.spectate){life.open(id);return false;}
 if(ctx.pState.mounted||ctx.photoMode||ctx.interior?.active||ctx.home?.active)return false;
 ctx.releaseKeys?.();doc.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:id}}));life.focus(id);
 cur={table,seat:options.seat??pick.seat};view=null;posed=false;released.delete(id);const tok=++ticket;
 ambient(table,false,cur.seat);doc.body.classList.add('board3d-seated');
 if(!css){css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('../../css/ui3/board3d.css',import.meta.url).href;doc.head.append(css);}
 load=doc.createElement('div');load.dataset.hud='';load.setAttribute('role','status');load.textContent=lang()==='en'?'Setting the table…':'Đang bày bàn…';load.className='b3-status b3-loading';doc.body.append(load);
 const module=await import('./seat.js');if(tok!==ticket)return false;
 const ready=await module.createSession(ctx,{table,seat:cur.seat,game:options.game||life.boards.get('lastGame')||'xiangqi',activityNow:now,onEnd:ended,qa:options.qa===true,loading:load});
 if(tok!==ticket){ready.end('destroy');return false;}view=ready;load=null;return ready;
 }catch(error){end('destroy');ctx.ui?.toast?.(error.message);return false;}finally{pending=false;}
 }
 const items=tables.map(t=>({kind:'board3d',experienceSource:t.id,experienceKind:'chess',d:0,label:'',run:()=>sit(t.id),table:t,key:''}));
 const offPrompt=addInteraction(pos=>{if(cur||ctx.pState.mounted)return empty;near.length=0;for(const p of items){p.d=Math.hypot(pos.x-p.table.x,pos.z-p.table.z);if(p.d>3.5)continue;const watch=ctx.net?.online&&choice(life.states.get(p.table.id)).spectate,key=lang()+watch;if(p.key!==key){p.key=key;p.label='<b>E</b> — '+(lang()==='en'?(watch?'Watch game: ':'Sit at the board: '):(watch?'Xem ván: ':'Ngồi bàn cờ: '))+name(p.table);}near.push(p);if(ctx.net?.online&&now()-pollAt>2000){pollAt=now();void life.command(p.table.point,'poll');}}return near;});
 function pose(){if(!cur)return null;const seat=view?.poseSeat()??cur.seat,t=cur.table,z=t.z+(seat===1?-1:1);if(seat!==cur.seat){cur.seat=seat;posed=false;}if(posed&&Math.hypot(ctx.pState.pos.x-t.x,ctx.pState.pos.z-z)>1.5){end('relocate');return null;}if(ctx.photoMode||ctx.pState.mounted||ctx.interior?.active||ctx.home?.active){end(ctx.photoMode?'photo':ctx.pState.mounted?'mount':'interior');return null;}posed=true;pv.x=t.x;pv.z=z;pv.y=(ctx.world.footSurfaceY?.(t.x,z,ctx.pState.pos.y)??ctx.surfaceY(t.x,z,ctx.pState.pos.y))-.44;pv.yaw=seat===1?0:Math.PI;ambient(t,false,seat);return pv;}
 function routeOrSit(id,phone){const t=tables.find(t=>t.id===id);if(!t)return;if(dist(t)<=3.5){phone?.close?.();return sit(id);}setDestination({x:t.x,z:t.z,label:name(t)});phone?.openApp?.('maps');}
 const app={id:'ban-co',tab:{vi:'Bàn cờ',en:'Board games'},directory:(host,phone)=>directory(host,phone,{tables,dist,routeOrSit})};registerActivityApp(app,ctx);
 const activity=e=>{if(!cur&&e.detail?.id==='activities')released.delete(e.detail.point);};doc.addEventListener('hp3d:activity-open',activity);
 const handle={apiVersion:1,get active(){return !!cur;},pose,suppresses:id=>released.has(id),sit,routeOrSit,end,state:()=>view?.state()||{apiVersion:1,state:cur?'loading':'idle',tableId:cur?.table.id,reason:why},destroy(){end('destroy');offPrompt();doc.removeEventListener('hp3d:activity-open',activity);}};
 if(qaAllowed()){const hook={apiVersion:1,tables:()=>tables,sit:async(id,opts={})=>{const t=tables.find(t=>t.id===id);if(t&&dist(t)>3.5)window.__hp.teleport(t.x,t.z+2);await sit(id,{...opts,qa:true});return handle.state();},stand:()=>end('leave'),state:handle.state,loadPosition:data=>view?.loadPosition(data),play:(from,to)=>view?.play(from,to),fx:(kind,opts)=>view?.fx(kind,opts),freezeFx:ms=>view?.freezeFx(ms),stats:()=>view?.stats(),project:cell=>view?.project(cell)};queueMicrotask(()=>{if(window.__hp)window.__hp.board3d=hook;});const off=on('frame',()=>{if(window.__hp){window.__hp.board3d=hook;off();}});}
 return handle;
}
