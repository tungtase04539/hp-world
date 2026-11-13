import {v2Online,v2Account} from '../v2/net_binding.js';
import {createSoloFleet} from '../v2/solo/fleet.js';
import {validateFleetIntent} from '../shared/v2/fleet.js';
import {mountI1Phone,phoneRequest,unwrapPhoneResult} from '../v2/phone/lifecycle.js';

export const TEXT = Object.freeze({
  title: {vi: 'Đội xe', en: 'Fleet'}, loading: {vi: 'Đang tải đội xe…', en: 'Loading fleet…'},
  unavailable: {vi: 'Chưa tải được đội xe. Bạn thử lại nhé.', en: 'Could not load your fleet. Please retry.'},
  refresh: {vi: 'Tải lại', en: 'Refresh'}, balance: {vi: 'Tiền trong ví', en: 'Wallet'},
  licence: {vi: 'Mua giấy phép', en: 'Buy licence'}, licensed: {vi: 'Đã có giấy phép đội xe', en: 'Fleet licensed'},
  rank: {vi: 'Cần đạt cấp 10 ở một nghề Vận tải để mua giấy phép.', en: 'Reach level 10 in a Transport job to buy a licence.'},
  slots: {vi: 'Ô đội xe', en: 'Fleet slots'}, expand: {vi: 'Mở 4 ô', en: 'Open 4 slots'},
  buy: {vi: 'Mua xe', en: 'Buy vehicle'}, vehicles: {vi: 'Xe của bạn', en: 'Your vehicles'},
  empty: {vi: 'Chưa có xe. Chọn xe ở bên dưới để bắt đầu.', en: 'No vehicles yet. Choose a vehicle below to begin.'},
  stored: {vi: 'Trong kho', en: 'Stored'}, assign: {vi: 'Xếp vào ô', en: 'Assign to slot'},
  unassign: {vi: 'Cất xe', en: 'Store vehicle'}, tier: {vi: 'Nâng tầng', en: 'Upgrade tier'},
  hire: {vi: 'Thuê lái 24 giờ', en: 'Hire driver for 24 hours'}, release: {vi: 'Cho lái nghỉ', en: 'Release driver'},
  driver: {vi: 'Lái xe đến', en: 'Driver until'}, till: {vi: 'Tiền trong két', en: 'Till'},
  collect: {vi: 'Thu tiền', en: 'Collect'}, cap: {vi: 'Trần thụ động mỗi ngày', en: 'Daily passive cap'},
  earned: {vi: 'Đã vào két hôm nay', en: 'Accrued today'}, saved: {vi: 'Đã lưu.', en: 'Saved.'},
  failed: {vi: 'Giao dịch chưa xong. Bạn thử lại nhé.', en: 'Transaction incomplete. Please retry.'},
  retry: {vi: 'Thử lại giao dịch đang chờ', en: 'Retry pending transaction'},
  waiting: {vi: 'Hãy hoàn tất giao dịch đang chờ trước.', en: 'Complete the pending transaction first.'},
  insufficient_funds: {vi: 'Ví chưa đủ tiền hoặc đã đầy. Tiền chưa thu vẫn ở trong két.', en: 'Wallet funds or capacity are insufficient. Uncollected money stays in the till.'},
  not_available: {vi: 'Tính năng này chưa mở.', en: 'This feature is not available yet.'},
  lease: {vi: 'Thuê lái trả trước 24 giờ. Hết hạn có thể thuê tiếp.', en: 'Drivers are prepaid for 24 hours. Hire again after expiry.'},
});
const soloByGame = new WeakMap(), pendingByAccount = new Map();
const node = (parent, tag, value, cls) => {
  const el = document.createElement(tag); if (value != null) el.textContent = value;
  if (cls) el.className = cls; parent?.append(el); return el;
};

async function client(ctx, params, view) {
  const game = ctx.game ?? ctx, adapter=view?.adapter('fleet');
  if(adapter)return {adapter,account:'solo',current:view.current,
    state:async()=>({ok:true,data:unwrapPhoneResult(await adapter.state())}),
    transact:async body=>{const result=await adapter.transact(body);return result.ok?{ok:true,data:result}:{...result,error:result.code};}};
  if(params.api)return params.api;
  if(view?.integrated){
    if(!v2Online(game))throw Error('fleet_adapter_unavailable');
    return {account:v2Account(game),current:view.current,
      state:async()=>({ok:true,data:await phoneRequest(view,'/v1/fleet')}),
      transact:async body=>({ok:true,data:await phoneRequest(view,'/v1/fleet',body)})};
  }
  if (v2Online(game)) {
    const net = ctx.net ?? game.net, account = v2Account(game);
    if (!account || typeof net.fleet !== 'function') throw Error('unavailable');
    return {account, current: () => v2Account(game) === account && v2Online(game),
      state: () => net.fleet(undefined, account), transact: body => net.fleet(body, account)};
  }
  if (!soloByGame.has(game)) soloByGame.set(game, (async () => {
    const names = ['economy', 'fleet', 'shops', 'jobs', 'fleet_running'];
    const entries = await Promise.all(names.map(async name => {
      const response = await fetch(new URL(`../../content/v2/${name}.json`, import.meta.url));
      if (!response.ok) throw Error('unavailable');
      return [name === 'fleet_running' ? 'running' : name, await response.json()];
    }));
    const tables = Object.fromEntries(entries);
    const {initSolo} = await import('../v2/solo/index.js');
    const shared = await initSolo({tables});
    if (!shared.ok) throw Error('unavailable');
    await game.prepareV2Story?.();
    const transportLevel = () => {
      const ranks = game.v2Origin?.facts?.().ranks ?? {};
      return tables.jobs.rows.some(row => row.group === 'transport' && ranks[row.id] === 'chu') ? 10 : 0;
    };
    const adapter = createSoloFleet({store: shared.store, wallet: shared.wallet, tables, transportLevel});
    return {account: 'solo', current: () => !v2Online(game),
      state: () => ({ok: true, data: adapter.state()}),
      transact: body => { const result = adapter.transact(body); return result.ok ? {ok: true, data: result} : {...result, error: result.code}; }};
  })().catch(error => {soloByGame.delete(game); throw error;}));
  return soloByGame.get(game);
}


export function mount(host, ctx = {}, params = {}) {
  const lang=ctx.lang==='en'?'en':'vi',t=key=>TEXT[key]?.[lang]??TEXT.failed[lang];
  return mountI1Phone(host,ctx,params,{app:'fleet',title:t('title'),error:t('unavailable'),async initialize(view){
    const {content,node,card,current,game}=view,money=view.kit.money;
    const api=await client(ctx,params,view);if(!current())return;
    let state,busy=false,pending=null,awaitingRead=false;
    const valid=()=>current()&&api.current?.()!==false;
    const pendingKey=()=>'hp3d.fleet.pending.'+api.account;
    const remember=()=>{
      if(pending)pendingByAccount.set(api.account,pending);else pendingByAccount.delete(api.account);
      try{if(pending)localStorage.setItem(pendingKey(),JSON.stringify(pending));else localStorage.removeItem(pendingKey());}catch{}
    };
    const button=(parent,label,fn,disabled=false,key=label)=>view.button(parent,label,()=>{if(valid()&&!awaitingRead)return fn();},{disabled:busy||awaitingRead||disabled,key});
    const on=(root,action,fn,disabled=false)=>{const b=root.querySelector(`[data-action="${action}"]`);if(b){b.disabled||=busy||awaitingRead||disabled;b.onclick=()=>{if(!b.disabled&&valid()&&!awaitingRead)return view.run(fn);};}return b;};
    async function refresh(){
      if(!valid()||busy)return;busy=true;render();
      try{await reloadAfter();if(valid())view.message('');}
      catch(e){if(valid())view.error(e,refresh);}finally{busy=false;if(valid()&&state)render();}
    }
    async function transact(action,extra={}){
      if(!valid()||busy||awaitingRead)return;const intent={action,...extra};
      if(pending&&JSON.stringify({...pending,requestId:undefined})!==JSON.stringify(intent)){view.message(t('waiting'));return;}
      pending??={...intent,requestId:crypto.randomUUID()};remember();busy=true;render();
      try{
        const response=await api.transact(pending);if(!valid())return;
        if(response.ok===false)throw Object.assign(Error(response.error??response.code),{status:response.status});
        const result=unwrapPhoneResult(response);pending=null;remember();
        // Acknowledged work is complete. Only its authoritative read may retry.
        awaitingRead=!result.state;if(result.state)state=result.state;view.message(t('saved'));
        if(awaitingRead)await reloadAfter();
      }catch(e){if(valid()){
        if(awaitingRead)view.error(e,refresh);
        else{if(e.status&&(e.status<500||e.status===501)){pending=null;remember();}view.error(e,()=>transact(action,extra));}
      }}
      finally{busy=false;if(valid())render();}
    }
    async function reloadAfter(){const result=await api.state();if(valid()){state=unwrapPhoneResult(result);awaitingRead=false;}}
    function render(){
      if(!valid())return;view.paint(content,()=>{
        const actions=node(content,'div',undefined,'i1-phone-actions');view.button(actions,t('refresh'),refresh,{disabled:busy,key:'refresh'});
        if(pending)button(actions,t('retry'),()=>{const {action,requestId,...extra}=pending;return transact(action,extra);},false,'retry-pending');
        if(!state){card('SkeletonRows',{elapsedMs:3000});return;}
        node(content,'p',`${t('balance')}: ${money(state.balance)}`);
        if(!state.licensed){
          card('LockedNote',{reason:t('rank')});button(content,`${t('licence')} · ${money(state.licencePrice)}`,()=>transact('licence'),!state.licenceEligible||state.balance<state.licencePrice,'licence');return;
        }
        node(content,'p',`${t('licensed')} · ${t('slots')}: ${state.vehicles.filter(v=>v.slot!==null).length} / ${state.slots}`);
        if(state.nextSlots)button(content,t('expand'),()=>transact('level_up'),false,'level-up');
        const till=card('TillWidget',{value:state.till,cap:state.passiveCap,total:state.earnedPassive,totalCap:state.passiveCap,level:state.level});
        on(till,'collect',()=>transact('collect'));
        node(content,'h3',t('vehicles'));node(content,'p',t('lease'));
        if(!state.vehicles.length)card('EmptyState',{title:t('empty'),body:t('buy'),action:false});
        for(const v of state.vehicles){
          const kind=state.catalog.find(row=>row.id===v.kind),vehicle=view.readyClient?.world?.vehicle??params.vehicle;
          const selected=vehicle?.snapshot?.()?.authoritative?.id===v.id;
          const row=card('VehicleCard',{title:`${kind?.name[lang]??v.kind} · ${state.tiers[v.tier][lang]}`,
            state:v.driverUntil!==null?'npc':v.slot===null?'idle':'self',condition:v.condition,driverLine:v.driverUntil!==null
              ?`${t('driver')}: ${new Date(v.driverUntil).toLocaleString(lang==='en'?'en-GB':'vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'})}`:undefined});
          row.dataset.vehicleId=v.id;
          // G9's fuel is kilometres, not litres. G14's litre-only bar has no
          // matching field: show the authoritative range without conversion.
          row.querySelectorAll('.v2k-condition')[1]?.remove();
          row.querySelectorAll('.v2k-bar')[1]?.remove();
          node(row,'p',`${lang==='en'?'Range left':'Quãng đường còn lại'}: ${view.kit.decimal(v.fuel,1)} km`);
          for(const action of ['self','npc','idle','driver','fuel','directions','repair','call'])row.querySelector(`[data-action="${action}"]`)?.remove();
          const controls=node(row,'div',undefined,'i1-phone-actions');
          if(v.driverUntil!==null)button(controls,t('release'),()=>transact('driver_release',{vehicleId:v.id}),false,'release:'+v.id);
          else if(v.slot!==null){
            button(controls,`${t('hire')} · ${money(state.driverWage)}`,()=>transact('driver_hire',{vehicleId:v.id}),state.balance<state.driverWage,'hire:'+v.id);
            button(controls,t('unassign'),()=>transact('unassign',{vehicleId:v.id}),false,'unassign:'+v.id);
          }else{
            const label=node(controls,'label',t('assign')),select=node(label,'select');select.setAttribute('aria-label',t('assign'));
            for(let slot=1;slot<=state.slots;slot++)if(!state.vehicles.some(other=>other.slot===slot)){const o=node(select,'option',String(slot));o.value=String(slot);}
            select.value=select.options[0]?.value??'';select.disabled=busy||awaitingRead||!select.options.length;
            button(controls,t('assign'),()=>transact('assign',{vehicleId:v.id,slot:Number(select.value)}),select.disabled,'assign:'+v.id);
          }
          if(selected){
            button(controls,lang==='en'?'Refill at fuel station':'Đổ đầy tại cây xăng',async()=>{
              unwrapPhoneResult(await vehicle.fuelTank.refill(vehicle.fuelTank.missingKm()));if(valid()){await reloadAfter();render();}
            },false,'fuel:'+v.id);
            button(controls,lang==='en'?'Repair':'Sửa xe',async()=>{unwrapPhoneResult(await vehicle.repair());if(valid()){await reloadAfter();render();}},false,'repair:'+v.id);
          }
          const next=state.tiers[v.tier+1];if(next)button(row,`${t('tier')} · ${next[lang]} · ${money(next.price)}`,()=>transact('tier_up',{vehicleId:v.id}),state.balance<next.price,'tier:'+v.id);
        }
        node(content,'h3',t('buy'));
        for(const row of state.catalog){const panel=node(content,'section',undefined,'i1-phone-panel');node(panel,'h4',row.name[lang]);button(panel,`${t('buy')} · ${money(row.price)}`,()=>transact('buy',{kind:row.id}),state.balance<row.price,'buy:'+row.id);}
      });
    }
    let saved;try{saved=JSON.parse(localStorage.getItem(pendingKey()));}catch{}
    const candidate=pendingByAccount.get(api.account)??saved;if(candidate&&validateFleetIntent(candidate).ok!==false)pending=candidate;
    await refresh();
  }});
}
