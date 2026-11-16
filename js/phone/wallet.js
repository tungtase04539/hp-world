import {openActivity} from './activities.js';
import {createSoloShop} from '../interior/solo-shop.js';
import { toast } from '../ui/port-kit.js';
import { icon } from '../ui3/icon.js';
import { CLOTHES, VEHICLES, TIERS, THEMES, SPIN_PRICE, PITY } from '../shared/economy.js';
import { FURNITURE } from '../shared/home.js';
const css = new URL('../../css/economy.css',import.meta.url).href;
const pendingByNet = new WeakMap();
const el = (tag, cls, text) => {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function createWalletApp() {
  let dispose = null, mounted = null;
  return { id:'wallet',title:{vi:'Ví & cửa hàng',en:'Wallet & shop'},icon:'wallet',order:40,solo:true,
    mount(container,ctx,params) {
      dispose?.();
      mounted={container,ctx};
      if(!document.querySelector('link[data-pc-economy]')) {const link=el('link');link.rel='stylesheet';link.href=css;link.dataset.pcEconomy='1';document.head.append(link);}
      const lang=ctx.lang, en=lang==='en', tr=(vi,enText)=>lang==='en'?enText:vi, money=n=>new Intl.NumberFormat(en?'en-US':'vi-VN').format(n)+' đ';
      const root=el('section','pc-kit pc-wallet u3-apps3');container.append(root);
      for(const type of ['keydown','keyup','pointerdown','wheel']) root.addEventListener(type,e=>e.stopPropagation());
      const heading=el('h2','',tr('Ví & cửa hàng','Wallet & shop'));
      const loadingLabel=tr('Đang tải…','Loading…');
      const balance=el('section','pc-wallet-balance',loadingLabel), notice=el('p'), retryBox=el('div');notice.setAttribute('role','status');
      const tabs=el('nav','pc-wallet-spending');tabs.setAttribute('aria-label',tr('Chọn màn','Choose screen'));
      const content=el('div','pc-wallet-content'), previewBox=el('div','pc-wallet-preview');previewBox.hidden=true;
      const tools=el('nav','u3-app-tools');tools.setAttribute('aria-label',tr('Đồ của bạn','Your belongings'));
      if(!ctx.shell)root.append(heading);
      const shopHeader=el('div','pc-wallet-shop-header'), shopTitle=el('h3','',tr('Cửa hàng đồ · tuần này','Shop · this week'));
      root.append(balance,el('h3','',tr('4 cách tiêu tiền','4 ways to spend')),tabs,notice,retryBox,previewBox,shopHeader,content,tools);
      const net=ctx.solo?createSoloShop():ctx.net ?? ctx.game?.net;
      const accountId=net?.economyAccountId?.() ?? null;
      const pendingKey='hp3d.economy.pending.'+accountId;
      if(net && !pendingByNet.has(net))pendingByNet.set(net,new Map());
      const accountPending=pendingByNet.get(net);
      let stop=null;
      function current(){if(!alive)return false;if(!accountId || net?.economyAccountId?.()!==accountId){stop?.();return false;}return true;}
      let saved=null;try{saved=JSON.parse(sessionStorage.getItem(pendingKey));}catch{}
      let state=null, page=['shop','furniture','owned','garage','wheel','log'].includes(params?.page)&&(!ctx.solo||['shop','furniture','owned'].includes(params.page))?params.page:'shop', expandedShop=false, busy=false, syncError=false, alive=true, fitting=null, selected=null, pending=accountPending?.get(accountId)??saved;
      if(pending?.accountId!==accountId)pending=null;
      if(pending)accountPending?.set(accountId,pending);
      function remember(){if(accountPending){if(pending)accountPending.set(accountId,pending);else accountPending.delete(accountId);}try{if(pending)sessionStorage.setItem(pendingKey,JSON.stringify(pending));else sessionStorage.removeItem(pendingKey);}catch{}}
      function button(parent,label,fn,name='shop') {const b=el('button','pc-btn',label);b.type='button';b.prepend(icon(name));b.addEventListener('click',event=>{if(current())return fn(event);});parent.append(b);return b;}
      const allLabel=tr('Xem tất cả','See all');
      const all=button(shopHeader,allLabel,()=>{expandedShop=!expandedShop;render();},'chevron-right');all.dataset.coach='wallet.all';shopHeader.prepend(shopTitle);
      ctx.shell?.setHeader({action:{label:ctx.solo?tr('Tủ đồ','Wardrobe'):tr('Nhật ký quay','Spin history'),icon:ctx.solo?'wardrobe':'receipt',onClick:()=>{if(!current())return;page=ctx.solo?'owned':'log';render();}}});
      const pages=[['shop',tr('Cửa hàng đồ','Shop'),'shop'],['wheel',tr('Vòng quay chủ đề','Theme wheel'),'wheel'],['furniture',tr('Trang trí nhà','Decorate'),'sofa'],['food',tr('Ăn uống','Food & drink'),'bowl']];
      for(const [id,label,glyph] of pages){const b=button(tabs,label,()=>{if(id==='food'){ctx.openApp?.('quan');return;}page=id;render();ctx.game?.resident?.signal('wallet:'+id);},glyph);b.dataset.page=id;b.dataset.coach='wallet.'+id;if(ctx.solo&&id==='wheel'){b.disabled=true;b.title=tr('Vào máy chủ để quay chủ đề','Join a server to use the theme wheel');}}
      for(const [id,label,glyph] of [['owned',tr('Tủ đồ','Wardrobe'),'wardrobe'],...(!ctx.solo?[['garage',tr('Gara','Garage'),'motorcycle'],['log',tr('Nhật ký','History'),'receipt']]:[])]){const b=button(tools,label,()=>{page=id;render();ctx.game?.resident?.signal('wallet:'+id);},glyph);b.dataset.page=id;b.dataset.coach='wallet.'+id;}
      if(ctx.solo){const hintLabel=tr('Vòng quay chủ đề mở khi vào máy chủ.','Theme wheels are available on a server.');const hint=el('p','u3-app-muted',hintLabel);hint.id='wallet-wheel-hint';root.insertBefore(hint,tools);tabs.querySelectorAll('button')[1]?.setAttribute('aria-describedby',hint.id);}
      function syncFailed(){syncError=true;notice.textContent=tr('Chưa tải được ví. Bấm Thử lại.','Wallet unavailable. Press Retry.');if(!state)balance.textContent=tr('Chưa tải được ví','Wallet unavailable');}
      async function sync(keepNotice=false) {
        if(!current()||busy)return;
        busy=true;render();
        try {
          if(!net?.economy) {syncError=true;notice.textContent=tr('Cần kết nối máy chủ để dùng ví.','Connect to the server to use your wallet.');return;}
          const r=await net.economy('GET',undefined,accountId);if(!current())return;
          if(r.ok){state=r.data;syncError=false;if(!keepNotice)notice.textContent='';if(ctx.solo)ctx.game?.player?.setOutfit?.(state.equipped);if(!current())return;ctx.game?.syncEconomyVehicles?.(state.vehicles);}
          else syncFailed();
        } catch {if(current())syncFailed();}
        finally {busy=false;if(current())render();}
      }
      function transactionFailed(error){notice.textContent=tr('Giao dịch chưa xong','Transaction incomplete')+(error?`: ${error}. `:'. ')+tr('Bấm lại để thử cùng yêu cầu.','Press again to retry the same request.');}
      async function transact(action,item) {
        if(!current()||busy||(syncError&&!pending))return;
        // Keep the same key after network uncertainty; never accidentally buy another spin.
        if(!pending){pending={accountId,action,item,requestId:crypto.randomUUID()};remember();}
        if(pending.action!==action || pending.item!==item) {notice.textContent=tr('Hãy thử lại giao dịch đang chờ trước.','Retry the pending transaction first.');render();return;}
        const intent=pending,wasFree=action==='spin'&&state?.free===true;
        let acknowledged=false;
        busy=true;render();
        try {
          let r;
          try {r=await net.economy('POST',{action:intent.action,item:intent.item,requestId:intent.requestId},accountId);}
          catch {if(current())transactionFailed();return;}
          if(!current())return;
          if(r.ok){
            // An acknowledged mutation is retired even if its subsequent read fails.
            pending=null;remember();acknowledged=true;syncError=true;
            notice.textContent=r.data.prize ? `${CLOTHES.find(i=>i.id===r.data.prize)?.[en?'en':'vi']} · ${r.data.duplicate?tr('Đổi tiền','Converted')+' '+money(r.data.refund):tr('Đã sở hữu','Owned')}` : tr('Đã lưu giao dịch.','Transaction saved.');
            if(action==='spin'&&(r.data.free??wasFree))ctx.game?.resident?.signal('wallet:free-spin');
            if(!current())return;ctx.game?.economyVehicleTransaction?.(intent,r.data);
          } else {if(r.status && r.status<500){pending=null;remember();}transactionFailed(r.error);}
        } finally {busy=false;if(current())render();}
        if(acknowledged&&current())await sync(true);
      }
      async function preview(item) {
        if(!current())return;
        selected=item;previewBox.hidden=false;previewBox.replaceChildren();fitting?.dispose();fitting=null;
        const canvas=el('div');previewBox.append(el('p','',item[en?'en':'vi']),canvas);
        button(previewBox,tr('Đóng phòng thử','Close fitting room'),()=>{selected=null;fitting?.dispose();fitting=null;previewBox.hidden=true;},'close');
        const rotate=el('label','pc-field',tr('Xoay 360°','Rotate 360°')), range=el('input','pc-slider');range.type='range';range.min=0;range.max=360;range.value=180;rotate.append(range);previewBox.append(rotate);
        try {const {createFittingRoom}=await import('../ui/economy-preview.js');if(!current()||selected!==item)return;fitting=createFittingRoom(canvas,ctx.game?.pState?.gender);fitting.show(item.look);fitting.rotate(180);ctx.game?.resident?.signal('wallet:preview');range.oninput=()=>{if(current())fitting?.rotate(Number(range.value));};button(previewBox,tr('Vẫy tay','Wave'),()=>{if(current())fitting?.wave();});button(previewBox,tr('Đi / đứng','Walk / stand'),()=>{if(current())fitting?.walk();});}
        catch{if(current()&&selected===item)canvas.textContent=tr('Không tải được phòng thử 3D.','3D fitting room unavailable.');}
      }
      function card(item,art) {const row=el('article','pc-card');const fitting=art==='club-shirt',well=el(fitting?'button':'div','pc-wallet-art');well.append(icon(art==='coin-stack'?'motorcycle':page==='furniture'?'sofa':'wardrobe',{size:44}));if(fitting){well.type='button';well.setAttribute('aria-label',tr('Mặc thử 360°','Try on 360°')+' · '+item[en?'en':'vi']);well.dataset.coach='wallet.try';well.onclick=()=>preview(item);}row.append(well);row.append(el('strong','',item[en?'en':'vi']));content.append(row);return row;}
      function action(parent,label,type,id,disabled=false){const b=button(parent,label,()=>transact(type,id));b.disabled=busy||syncError||!!pending||disabled;if(id){const item=[...CLOTHES,...FURNITURE,...VEHICLES].find(i=>i.id===id);if(item)b.setAttribute('aria-label',label+' · '+item[en?'en':'vi']);}b.classList.toggle('primary',['buy','spin'].includes(type));b.dataset.coach=type==='spin'&&state?.free?'wallet.free-spin':'wallet.action.'+type+'.'+id;return b;}
      function render(){
        if(!current())return;content.replaceChildren();
        shopHeader.hidden=page!=='shop';all.textContent=expandedShop?tr('Thu gọn','Show fewer'):tr('Xem tất cả','See all');all.setAttribute('aria-expanded',String(expandedShop));
        previewBox.hidden=!selected || !['shop','owned'].includes(page);
        for(const b of root.querySelectorAll('button[data-page]')){b.setAttribute('aria-pressed',String(b.dataset.page===page));if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
        content.dataset.page=page;
        retryBox.replaceChildren();
        if(pending){const retryPendingLabel=tr('Thử lại giao dịch đang chờ','Retry pending transaction');const intent=pending,b=button(retryBox,retryPendingLabel,()=>{if(pending===intent)return transact(intent.action,intent.item);},'clock');b.classList.add('primary');b.disabled=busy;}
        if(syncError){const retryLabel=tr('Thử lại','Retry');const b=button(retryBox,retryLabel,()=>sync(),'clock');b.classList.add('primary');b.disabled=busy;}
        if(!state)return;
        balance.replaceChildren();const label=el('span','pc-wallet-balance-label',tr('Tiền trong game','In-game money'));label.prepend(icon('wallet',{size:18}));const amount=el('strong','pc-wallet-amount',new Intl.NumberFormat(en?'en-US':'vi-VN').format(state.balance)+' ');amount.append(el('span','pc-wallet-unit','đ'));balance.append(label,amount,el('span','pc-wallet-balance-note',tr('Không đổi ra tiền thật','No real-money exchange')));
        if(page==='shop'){const gear=el('div','pc-card');gear.append(el('strong','',tr('Đồ câu & diều','Fishing & kites')));button(gear,tr('Túi đồ','Bag'),()=>openActivity('thu-vui',{leisure:'bag'}),'bag');content.append(gear);}
        if(page==='shop'||page==='owned') {
          if(page==='owned')action(content,tr('Tháo trang phục','Remove outfit'),'equip','none');
          for(const item of CLOTHES.filter(i=>page==='shop'||state.items.includes(i.id)).filter((_,index)=>page!=='shop'||expandedShop||index<4)) {
            const row=card(item,'club-shirt');row.append(el('p','pc-wallet-price',money(item.price)));
            if(state.items.includes(item.id))action(row,state.equipped===item.look?tr('Đang mặc','Wearing'):tr('Mặc','Wear'),'equip',item.id,state.equipped===item.look);
            else action(row,tr('Mua','Buy'),'buy',item.id,state.balance<item.price);
          }
        } else if(page==='furniture') {
          for(const item of FURNITURE){const row=card(item);row.append(el('p','pc-wallet-price',money(item.price)));action(row,state.items.includes(item.id)?tr('Đã sở hữu','Owned'):tr('Mua','Buy'),'buy',item.id,state.items.includes(item.id)||state.balance<item.price);}
        } else if(page==='garage') {
          if(ctx.game?.v2?.getV2Enabled?.()===true)button(content,tr('Đội xe','Fleet'),()=>ctx.openApp?.('fleet'),'map');
          content.append(el('p','',tr('Các tầng chỉ đổi sơn, ánh kim và đèn; tốc độ theo loại xe.','Tiers change paint, metal and lights; speed follows vehicle type.')));
          for(const item of VEHICLES){const v=state.vehicles.find(v=>v.vehicle_id===item.id), row=card(item,'coin-stack');row.append(el('p','',`${money(item.price)} · ${tr('Thuê 24 giờ','24-hour rental')} ${money(item.rent)}`));
            if(!v?.owned){action(row,tr('Mua','Buy'),'buy',item.id,state.balance<item.price);action(row,tr('Thuê','Rent'),'rent',item.id,state.balance<item.rent||new Date(v?.rent_until??0)>new Date());}
            else {const tier=TIERS[v.tier];row.append(el('p','',tier[en?'en':'vi']));if(TIERS[v.tier+1])action(row,`${tr('Nâng tầng','Upgrade')} ${money(TIERS[v.tier+1].price)}`,'upgrade',item.id,state.balance<TIERS[v.tier+1].price);}
            if(v?.owned||new Date(v?.rent_until??0)>new Date())button(row,tr('Lấy xe','Get vehicle'),async()=>{if(!current())return;const r=await net.economyVehicle(item.id,accountId);if(!current())return;if(r.ok)ctx.game?.economyVehicle?.(item,r.data);else toast(root,tr('Chưa lấy được xe.','Vehicle unavailable.'),{error:true});},'motorcycle');
          }
        } else if(page==='wheel') {
          content.append(el('p','',tr('Mỗi ngày 1 lượt miễn phí chung. 98% thường, 2% hiếm; bảo hiểm ở lượt 50 liên tiếp chưa hiếm. Tỉ lệ thực có bảo hiểm cao hơn.','One free spin per day across all themes. 98% common, 2% rare; guaranteed rare on the 50th consecutive miss. Pity increases the effective rare rate.')));
          for(const theme of THEMES){const row=el('article','pc-card');row.append(el('strong','',theme[en?'en':'vi']));const misses=state.wheels.find(w=>w.theme===theme.id)?.misses??0;
            row.append(el('p','',`${tr('Đếm bảo hiểm','Pity counter')}: ${misses}/${PITY} · ${tr('Còn tối đa','At most')} ${PITY-misses}`));
            const progress=el('progress','pc-progress');progress.max=PITY;progress.value=misses;progress.setAttribute('aria-label',tr('Tiến độ bảo hiểm','Pity progress'));row.append(progress);
            for(const i of CLOTHES.filter(i=>i.theme===theme.id))row.append(el('p','',`${i[en?'en':'vi']} · ${i.weight}% · ${tr('trùng đổi','duplicate refund')} ${money(i.duplicate)}`));
            action(row,state.free?tr('Quay miễn phí','Free spin'):tr('Quay ','Spin ')+money(SPIN_PRICE),'spin',theme.id,!state.free&&state.balance<SPIN_PRICE);content.append(row);
          }
        } else {const list=el('ol','pc-wallet-history');if(!state.history.length)content.append(el('p','u3-app-muted',tr('Chưa có lượt quay nào. Nhật ký lượt quay sẽ hiện ở đây.','No spins yet. Your spin history will appear here.')));for(const h of state.history)list.append(el('li','',`${new Date(h.created_at).toLocaleString(en?'en-US':'vi-VN')} · ${CLOTHES.find(i=>i.id===h.item_id)?.[en?'en':'vi']} · ${h.free?tr('Miễn phí','Free'):money(SPIN_PRICE)}${h.duplicate?' · +'+money(h.refund):''}${h.guaranteed?' · '+tr('Bảo hiểm','Pity'):''}`));content.append(list);}
        if(state.titles.includes('demo_pioneer'))content.append(el('p','pc-badge',tr('Người khai phá Phố Cảng · vĩnh viễn','Port City Pioneer · permanent')));
      }
      const accountWatch=setInterval(()=>current(),500);
      dispose=stop=()=>{clearInterval(accountWatch);alive=false;selected=null;fitting?.dispose();fitting=null;root.remove();};sync();
    },onParams(params){if(mounted)this.mount(mounted.container,mounted.ctx,params);},unmount(){dispose?.();dispose=null;mounted=null;},onBack(){return false;}
  };
}
export function registerWallet(registerPhoneApp) {const app=createWalletApp();registerPhoneApp(app);return app;}
