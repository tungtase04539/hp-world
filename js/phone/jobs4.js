import {v2Online} from '../v2/net_binding.js';
import {mountI1Phone,unwrapPhoneResult} from '../v2/phone/lifecycle.js';
import {v2EffectText} from '../shared/talent/v2.js';
import { createJobs4Client, createSoloTransport, createHttpTransport } from '../jobs4/index.js';
import { boardModel, TEXT as BOARD_TEXT } from '../jobs4/board.js';
import { hudModel } from '../jobs4/hud.js';
import { freezeData } from '../shared/v2/econ.js';

export const TEXT = freezeData({title: {vi: 'Việc làm', en: 'Jobs'}, refresh: {vi: 'Tải lại', en: 'Refresh'},
  unavailable: {vi: 'Việc làm chưa mở trong phiên này.', en: 'Jobs are not available in this session.'},
  failed: {vi: 'Chưa hoàn tất. Bạn thử lại nhé.', en: 'Not completed. Please retry.'},
  finish: {vi: 'Hoàn thành ca', en: 'Finish shift'},
  pending: {vi: 'Đang chờ các vai còn lại.', en: 'Waiting for the other roles.'},
  create: {vi: 'Tạo ca nhóm', en: 'Create group shift'}, join: {vi: 'Vào ca nhóm', en: 'Join group shift'},
  start: {vi: 'Bắt đầu nhóm', en: 'Start group'}, leave: {vi: 'Rời nhóm', en: 'Leave group'},
  groupId: {vi: 'Mã ca nhóm', en: 'Group shift ID'}, role: {vi: 'Vai', en: 'Role'},
  earned: {vi: 'Thu nhập hôm nay / mốc giảm tiền', en: 'Today’s earnings / soft cap'},
  filter: {vi: 'Lọc việc làm', en: 'Filter jobs'},
  all: {vi: 'Tất cả', en: 'All'}, port: {vi: 'Cảng', en: 'Port'},
  food: {vi: 'Ẩm thực', en: 'Food'}, transport: {vi: 'Vận tải', en: 'Transport'},
  service: {vi: 'Dịch vụ', en: 'Service'}, group: {vi: 'Việc nhóm', en: 'Group'},
  emptyFilter: {vi: 'Chưa có việc phù hợp với bộ lọc này', en: 'No offers match this filter'},
  emptyFilterBody: {vi: 'Chọn Tất cả để xem các việc hiện có.', en: 'Choose All to see the current offers.'},
  showAll: {vi: 'Xem tất cả', en: 'Show all'},
  locked: {vi: 'Nghề này chưa khả dụng', en: 'This job is unavailable'},
});

export function mount(host, ctx = {}, params = {}) {
  const lang=ctx.lang==='en'?'en':'vi';
  let selectedFilter='all';
  return mountI1Phone(host,ctx,params,{app:'jobs4',title:TEXT.title[lang],error:TEXT.failed[lang],async initialize(view){
    const {game,content,node,card,button,own,current}=view;
    const dependencies=game.jobs4??params.client;
    let transport=dependencies?.transport??params.transport;
    const registered=view.adapter('jobs4');
    if(registered)transport=createSoloTransport(registered,params.soloOptions);
    if(!transport&&params.solo&&!view.integrated)transport=createSoloTransport(params.solo,params.soloOptions);
    if(!transport&&params.authHeaders&&params.baseUrl)transport=createHttpTransport({...params,current});
    const tables=dependencies?.tables??params.tables??view.tables,plugins=dependencies?.plugins??params.plugins??[];
    if(!transport||!tables.jobs)throw Error('jobs4_controller_unavailable');
    let runner=null,timer=null,sequence=0,offer=null,reply=null,refreshing=false;
    const next=()=>sequence++&65535;
    const actions=node(content,'div',undefined,'i1-phone-actions'),daily=node(content,'div');
    const filters=node(content,'div',undefined,'i1-phone-actions v2k-chips'),board=node(content,'div',undefined,'i1-phone-stack');
    filters.setAttribute('role','group');filters.setAttribute('aria-label',TEXT.filter[lang]);
    const families=new Map(tables.jobs.rows.map(row=>[row.id,row.group]));
    const hud=node(content,'div'),minigame=node(content,'div'),resultHost=node(content,'div');
    minigame.className='i1-phone-minigame';
    function stopTimer(){if(timer!==null)clearInterval(timer);timer=null;}
    own(()=>{stopTimer();runner?.dispose();});
    function result(result){
      if(!current())return;reply=result;
      view.message(result.pending?TEXT.pending[lang]:result.finished?'':TEXT.failed[lang]);
      if(result.finished){stopTimer();hud.replaceChildren();view.paint(resultHost,()=>{
        card('PayBreakdown',{rank:offer?.rank,pay:result.money,xp:result.jobXp,talentXp:result.talentXp,
          quality:result.quality,minutes:result.verifiedMinutes,...(result.capLoss!==undefined?{capLoss:result.capLoss}:{})},resultHost);
        const talent=params.talent??dependencies?.talent;
        if(talent){
          for(const id of talent.nodes??[]){const text=v2EffectText(id,lang);if(typeof text==='string')node(resultHost,'p',text);}
          if(typeof talent.freeRespecAvailable==='boolean')node(resultHost,'p',talent.freeRespecAvailable
            ?(lang==='en'?'One free talent reset is available.':'Bạn còn một lần đặt lại tài năng miễn phí.')
            :(lang==='en'?'Talent reset: ':'Đặt lại tài năng: ')+view.kit.money(talent.respec?.fee));
        }
      });}
    }
    // A supplied real client is reused. The legacy transport-only caller still
    // gets G2's view runner, never a solo authority/store/jobs engine.
    const supplied=dependencies?.client??dependencies;
    const client=supplied?.runner?supplied:createJobs4Client({tables,plugins,transport,
      clock:params.clock??{nowMs:()=>performance.now()},onResult:result});
    const draw=()=>{
      if(!current()||!runner||!offer)return;
      const model=hudModel({...offer,acceptedAt:runner.snapshot().startedAt},(params.clock?.nowMs?.()??performance.now()));
      view.paint(hud,()=>{
        const running=card('RunningTaskCard',{title:offer.name?.[lang]??offer.jobId,remainingMs:model.remainingS*1000,nextPlace:offer.nextPlace??offer.place?.[lang]??offer.place},hud);
        // G2 has no abandon command. Keep directions only when the host owns it.
        for(const b of running.querySelectorAll('[data-action]')){
          if(b.dataset.action==='directions'&&params.onDirections)b.onclick=()=>view.run(()=>params.onDirections(offer));else b.remove();
        }
        button(hud,TEXT.finish[lang],async()=>{const value=await runner.finish(next());if(current())result(value);},{key:'finish'});
      });
    };
    async function accept(selected){
      if(runner&&!runner.snapshot().result)return;
      if(!offerRows.includes(selected)||selected.available!==true)return;
      runner?.dispose();const attempt=client.runner(selected.jobId);runner=attempt;offer=selected;reply=null;
      try{
        await attempt.start(selected,{root:minigame,ctx,reqId:next()});
      }catch(error){
        // A rejected reservation owns no active work. A plugin mount failure
        // after acceptance must retain the server-accepted runner instead.
        if(attempt.snapshot().startedAt===null){
          attempt.dispose();
          if(runner===attempt){runner=null;offer=null;reply=null;hud.replaceChildren();minigame.replaceChildren();}
        }
        throw error;
      }
      if(!current()||runner!==attempt){attempt.dispose();return;}
      stopTimer();draw();timer=setInterval(draw,1000);
    }
    let offerRows=[],ranks={};
    function selectFilter(id){
      selectedFilter=id;
      for(const b of filters.querySelectorAll('[data-job-filter]'))b.setAttribute('aria-pressed',String(b.dataset.jobFilter===id));
      paintBoard();
    }
    function paintBoard(){
      view.paint(board,()=>{
        if(!offerRows.length){card('EmptyState',{title:lang==='en'?'No work nearby':'Chưa có việc quanh đây',action:false},board);return;}
        // Keep the producer row beside its model through filtering and sorting:
        // presentation must never change which task or snapshot gets accepted.
        const rows=boardModel(offerRows,ranks).map((row,index)=>({row,original:offerRows[index],index}))
          .filter(({row,original})=>selectedFilter==='all'||(selectedFilter==='group'
            ?typeof original.groupId==='string'&&original.groupId.trim()!==''
            :families.get(row.jobId)===selectedFilter));
        const distance=({original})=>Number.isFinite(original.distance)?original.distance:Infinity;
        rows.sort((a,b)=>distance(a)-distance(b)||a.index-b.index);
        if(!rows.length){
          const empty=card('EmptyState',{title:TEXT.emptyFilter[lang],body:TEXT.emptyFilterBody[lang],action:false},board);
          button(empty,TEXT.showAll[lang],()=>selectFilter('all'),{key:'filter:all'});return;
        }
        for(const {row,original}of rows){
          const item=card('OfferCard',{title:row.name[lang]??row.name.vi,rank:row.rank,jobGroup:families.get(row.jobId),
            state:!row.available?'locked':'default',minutes:Number.isFinite(original.minDurationS)?original.minDurationS/60:undefined,
            payMin:original.payMin,payMax:original.payMax,xp:original.jobXp??original.xp,
            place:typeof original.place==='object'?original.place?.[lang]:original.place,distance:original.distance,expires:original.expires,
            mods:original.mods},board);
          item.dataset.taskId=row.taskId??'';item.dataset.jobId=row.jobId;
          if(!row.available){
            // Locked producers often have no offer/clock/pay snapshot. Keep
            // the name and G14's single tier chip, without invented facts.
            for(const el of item.querySelectorAll('.v2k-expiry,.v2k-place,.v2k-facts,.v2k-chips,.v2k-state,.v2k-actions,[data-action="accept"]'))el.remove();
            node(item,'p',BOARD_TEXT[row.reason]?.[lang]??TEXT.locked[lang],'v2k-state');
            continue;
          }
          const badge=card('RankBadge',{rank:row.rank,state:'small'},item);badge.dataset.level=String(row.level);
          node(item,'p',`${row.level} · ${row.xp} XP`);
          const b=item.querySelector('[data-action="accept"]');if(b){b.dataset.i1Key=row.taskId;b.onclick=()=>view.run(()=>accept(original));}
        }
      });
    }
    async function refresh(){
      if(!current()||refreshing)return;refreshing=true;
      try{
        const response=unwrapPhoneResult(await transport.offers());if(!current())return;offerRows=response.jobs??[];ranks=response.ranks;
        view.paint(daily,()=>card('DailyCapStrip',{earned:response.earnedToday,cap:response.dailyCap,u18:response.u18,
          minutesLeft:response.minutesLeft,boostActive:response.boostActive,boostMinutesLeft:response.boostMinutesLeft},daily));
        paintBoard();
      }catch(e){view.error(e,refresh);}finally{refreshing=false;}
    }
    button(actions,TEXT.refresh[lang],refresh,{key:'refresh'});
    for(const id of ['all','port','food','transport','service','group']){
      const b=button(filters,TEXT[id][lang],()=>selectFilter(id),{key:'filter:'+id});
      b.classList.add('u3-button-quiet');b.dataset.jobFilter=id;
      b.setAttribute('aria-pressed',String(selectedFilter===id));
    }
    if(v2Online(view.game)&&transport.group){
      const controls=node(content,'div',undefined,'i1-phone-panel'),job=node(controls,'select'),role=node(controls,'select');
      job.setAttribute('aria-label',TEXT.title[lang]);role.setAttribute('aria-label',TEXT.role[lang]);
      for(const row of tables.jobs.rows){const o=node(job,'option',row.name[lang]);o.value=row.id;}job.value=tables.jobs.rows[0]?.id;
      const updateRoles=()=>{role.replaceChildren();for(const id of client.host.plugin(job.value)?.roles??[]){const o=node(role,'option',id);o.value=id;}role.value=role.options[0]?.value??'';};job.onchange=updateRoles;updateRoles();
      const label=node(controls,'label',TEXT.groupId[lang]),group=node(label,'input');group.type='text';group.setAttribute('aria-label',TEXT.groupId[lang]);
      button(controls,TEXT.create[lang],async()=>{const r=await transport.group.create({jobId:job.value,role:role.value,reqId:next()});if(current())group.value=r.groupId;});
      button(controls,TEXT.join[lang],()=>transport.group.join({groupId:group.value,role:role.value,reqId:next()}));
      button(controls,TEXT.start[lang],async()=>{await transport.group.start({groupId:group.value,reqId:next()});if(current())await refresh();});
      button(controls,TEXT.leave[lang],()=>transport.group.leave({groupId:group.value,reqId:next()}));
    }
    await refresh();
  }});
}
