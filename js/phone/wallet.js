import {createSoloShop} from '../interior/solo-shop.js';
import { icon, toast } from '../ui/port-kit.js';
import { CLOTHES, VEHICLES, TIERS, THEMES, SPIN_PRICE, PITY } from '../shared/economy.js';
import { FURNITURE } from '../shared/home.js';
const css = new URL('../../css/economy.css',import.meta.url).href;
const pendingByNet = new WeakMap();
const el = (tag, cls, text) => {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function createWalletApp() {
  let dispose = null;
  return { id:'wallet',title:{vi:'Ví & cửa hàng',en:'Wallet & shop'},icon:new URL('../../assets/uikit/icons/coin.svg',import.meta.url).href,order:40,solo:true,
    mount(container,ctx,params) {
      dispose?.();
      if(!document.querySelector('link[data-pc-economy]')) {const link=el('link');link.rel='stylesheet';link.href=css;link.dataset.pcEconomy='1';document.head.append(link);}
      const en=ctx.lang==='en', tr=(vi,enText)=>en?enText:vi, money=n=>new Intl.NumberFormat(en?'en-US':'vi-VN').format(n)+' đ';
      const root=el('section','pc-kit pc-wallet');container.append(root);
      for(const type of ['keydown','keyup','pointerdown','wheel']) root.addEventListener(type,e=>e.stopPropagation());
      const heading=el('h2','',tr('Ví & cửa hàng','Wallet & shop'));
      const balance=el('p','pc-panel',tr('Đang tải…','Loading…')), notice=el('p');notice.setAttribute('role','status');
      const tabs=el('div','pc-tabs');tabs.setAttribute('aria-label',tr('Chọn màn','Choose screen'));
      const content=el('div'), previewBox=el('div','pc-wallet-preview');previewBox.hidden=true;
      root.append(heading,balance,tabs,notice,previewBox,content);
      const net=ctx.solo?createSoloShop():ctx.net ?? ctx.game?.net;
      const accountId=net?.economyAccountId?.() ?? null;
      const pendingKey='hp3d.economy.pending.'+accountId;
      if(net && !pendingByNet.has(net))pendingByNet.set(net,new Map());
      const accountPending=pendingByNet.get(net);
      function current(){if(!alive)return false;if(!accountId || net?.economyAccountId?.()!==accountId){dispose?.();return false;}return true;}
      let saved=null;try{saved=JSON.parse(sessionStorage.getItem(pendingKey));}catch{}
      let state=null, page=params?.page==='furniture'?'furniture':'shop', busy=false, alive=true, fitting=null, selected=null, pending=accountPending?.get(accountId)??saved;
      if(pending?.accountId!==accountId)pending=null;
      function remember(){if(accountPending){if(pending)accountPending.set(accountId,pending);else accountPending.delete(accountId);}try{if(pending)sessionStorage.setItem(pendingKey,JSON.stringify(pending));else sessionStorage.removeItem(pendingKey);}catch{}}
      function button(parent,label,fn,name='bag') {const b=el('button','pc-btn',label);b.type='button';b.prepend(icon(name));b.addEventListener('click',fn);parent.append(b);return b;}
      const pages=[['shop',tr('Cửa hàng','Shop')],['furniture',tr('Nội thất','Furniture')],['owned',tr('Tủ đồ','Wardrobe')],['garage',tr('Gara','Garage')],['wheel',tr('Vòng quay','Wheel')],['log',tr('Nhật ký','History')]];
      for(const [id,label] of pages.filter(([id])=>!ctx.solo||['shop','furniture','owned'].includes(id))) button(tabs,label,()=>{page=id;render();ctx.game?.resident?.signal('wallet:'+id);},id==='garage'?'car':'bag').dataset.coach='wallet.'+id;
      async function sync() {
        if(!current())return;
        if(!net?.economy) {notice.textContent=tr('Cần kết nối máy chủ để dùng ví.','Connect to the server to use your wallet.');return;}
        const r=await net.economy();if(!current())return;
        if(r.ok){state=r.data;if(ctx.solo)ctx.game?.player?.setOutfit?.(state.equipped);ctx.game?.syncEconomyVehicles?.(state.vehicles);render();}else notice.textContent=tr('Chưa tải được ví. Mở lại để thử.','Wallet unavailable. Reopen to retry.');
      }
      async function transact(action,item) {
        if(!current()||busy)return;busy=true;render();
        // Keep the same key after network uncertainty; never accidentally buy another spin.
        if(!pending){pending={accountId,action,item,requestId:crypto.randomUUID()};remember();}
        if(pending.action!==action || pending.item!==item) {busy=false;notice.textContent=tr('Hãy thử lại giao dịch đang chờ trước.','Retry the pending transaction first.');render();return;}
        const wasFree=action==='spin'&&state?.free===true;
        const r=await net.economy('POST',{action:pending.action,item:pending.item,requestId:pending.requestId},accountId);
        if(!current())return;busy=false;
        if(r.ok){if(wasFree)ctx.game?.resident?.signal('wallet:free-spin');ctx.game?.economyVehicleTransaction?.(pending,r.data);pending=null;remember();notice.textContent=r.data.prize ? `${CLOTHES.find(i=>i.id===r.data.prize)?.[en?'en':'vi']} · ${r.data.duplicate?tr('Đổi tiền','Converted')+' '+money(r.data.refund):tr('Đã sở hữu','Owned')}` : tr('Đã lưu giao dịch.','Transaction saved.');await sync();}
        else {if(r.status && r.status<500){pending=null;remember();}notice.textContent=tr('Giao dịch chưa xong','Transaction incomplete')+`: ${r.error}. `+tr('Bấm lại để thử cùng yêu cầu.','Press again to retry the same request.');render();}
      }
      async function preview(item) {
        selected=item;previewBox.hidden=false;previewBox.replaceChildren();fitting?.dispose();fitting=null;
        const canvas=el('div');previewBox.append(el('p','',item[en?'en':'vi']),canvas);
        button(previewBox,tr('Đóng phòng thử','Close fitting room'),()=>{selected=null;fitting?.dispose();fitting=null;previewBox.hidden=true;},'close');
        const rotate=el('label','pc-field',tr('Xoay 360°','Rotate 360°')), range=el('input','pc-slider');range.type='range';range.min=0;range.max=360;range.value=180;rotate.append(range);previewBox.append(rotate);
        try {const {createFittingRoom}=await import('../ui/economy-preview.js');if(!current()||selected!==item)return;fitting=createFittingRoom(canvas,ctx.game?.pState?.gender);fitting.show(item.look);fitting.rotate(180);ctx.game?.resident?.signal('wallet:preview');range.oninput=()=>fitting?.rotate(Number(range.value));button(previewBox,tr('Vẫy tay','Wave'),()=>fitting?.wave());button(previewBox,tr('Đi / đứng','Walk / stand'),()=>fitting?.walk());}
        catch{canvas.textContent=tr('Không tải được phòng thử 3D.','3D fitting room unavailable.');}
      }
      function card(item,art) {const row=el('article','pc-card');if(art){const img=el('img','pc-wallet-art');img.src=new URL(`../../assets/uikit/art/${art}-64.webp`,import.meta.url).href;img.alt='';row.append(img);}row.append(el('strong','',item[en?'en':'vi']));content.append(row);return row;}
      function action(parent,label,type,id,disabled=false){const b=button(parent,label,()=>transact(type,id));b.disabled=busy||disabled;b.dataset.coach=type==='spin'&&state?.free?'wallet.free-spin':'wallet.action.'+type+'.'+id;return b;}
      function render(){
        if(!current())return;content.replaceChildren();
        previewBox.hidden=!selected || !['shop','owned'].includes(page);
        tabs.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(pages[i][0]===page)));
        if(!state)return;
        if(pending){const retry=button(content,tr('Thử lại giao dịch đang chờ','Retry pending transaction'),()=>transact(pending.action,pending.item));retry.disabled=busy;}
        balance.textContent=tr('Tiền trong game: ','In-game money: ')+money(state.balance);
        if(state.titles.includes('demo_pioneer'))content.append(el('p','pc-badge',tr('Người khai phá Phố Cảng · vĩnh viễn','Port City Pioneer · permanent')));
        if(page==='shop'||page==='owned') {
          if(page==='owned')action(content,tr('Tháo trang phục','Remove outfit'),'equip','none');
          for(const item of CLOTHES.filter(i=>page==='shop'||state.items.includes(i.id))) {
            const row=card(item,'club-shirt');row.append(el('p','',money(item.price)));
            button(row,tr('Mặc thử 360°','Try on 360°'),()=>preview(item),'wardrobe').dataset.coach='wallet.try';
            if(state.items.includes(item.id))action(row,state.equipped===item.look?tr('Đang mặc','Wearing'):tr('Mặc','Wear'),'equip',item.id,state.equipped===item.look);
            else action(row,tr('Mua','Buy'),'buy',item.id,state.balance<item.price);
          }
        } else if(page==='furniture') {
          for(const item of FURNITURE){const row=card(item);row.append(el('p','',money(item.price)));action(row,state.items.includes(item.id)?tr('Đã sở hữu','Owned'):tr('Mua','Buy'),'buy',item.id,state.items.includes(item.id)||state.balance<item.price);}
        } else if(page==='garage') {
          content.append(el('p','',tr('Các tầng chỉ đổi sơn, ánh kim và đèn; tốc độ theo loại xe.','Tiers change paint, metal and lights; speed follows vehicle type.')));
          for(const item of VEHICLES){const v=state.vehicles.find(v=>v.vehicle_id===item.id), row=card(item,'coin-stack');row.append(el('p','',`${money(item.price)} · ${tr('Thuê 24 giờ','24-hour rental')} ${money(item.rent)}`));
            if(!v?.owned){action(row,tr('Mua','Buy'),'buy',item.id,state.balance<item.price);action(row,tr('Thuê','Rent'),'rent',item.id,state.balance<item.rent||new Date(v?.rent_until??0)>new Date());}
            else {const tier=TIERS[v.tier];row.append(el('p','',tier[en?'en':'vi']));if(TIERS[v.tier+1])action(row,`${tr('Nâng tầng','Upgrade')} ${money(TIERS[v.tier+1].price)}`,'upgrade',item.id,state.balance<TIERS[v.tier+1].price);}
            if(v?.owned||new Date(v?.rent_until??0)>new Date())button(row,tr('Lấy xe','Get vehicle'),async()=>{if(!current())return;const r=await net.economyVehicle(item.id,accountId);if(!current())return;if(r.ok)ctx.game?.economyVehicle?.(item,r.data);else toast(root,tr('Chưa lấy được xe.','Vehicle unavailable.'),{error:true});},'car');
          }
        } else if(page==='wheel') {
          content.append(el('p','',tr('Mỗi ngày 1 lượt miễn phí chung. 98% thường, 2% hiếm; bảo hiểm ở lượt 50 liên tiếp chưa hiếm. Tỉ lệ thực có bảo hiểm cao hơn.','One free spin per day across all themes. 98% common, 2% rare; guaranteed rare on the 50th consecutive miss. Pity increases the effective rare rate.')));
          for(const theme of THEMES){const row=el('article','pc-card');row.append(el('strong','',theme[en?'en':'vi']));const misses=state.wheels.find(w=>w.theme===theme.id)?.misses??0;
            row.append(el('p','',`${tr('Đếm bảo hiểm','Pity counter')}: ${misses}/${PITY} · ${tr('Còn tối đa','At most')} ${PITY-misses}`));
            const progress=el('progress','pc-progress');progress.max=PITY;progress.value=misses;progress.setAttribute('aria-label',tr('Tiến độ bảo hiểm','Pity progress'));row.append(progress);
            for(const i of CLOTHES.filter(i=>i.theme===theme.id))row.append(el('p','',`${i[en?'en':'vi']} · ${i.weight}% · ${tr('trùng đổi','duplicate refund')} ${money(i.duplicate)}`));
            action(row,state.free?tr('Quay miễn phí','Free spin'):tr('Quay ','Spin ')+money(SPIN_PRICE),'spin',theme.id,!state.free&&state.balance<SPIN_PRICE);content.append(row);
          }
        } else {const list=el('ol');for(const h of state.history)list.append(el('li','',`${new Date(h.created_at).toLocaleString(en?'en-US':'vi-VN')} · ${CLOTHES.find(i=>i.id===h.item_id)?.[en?'en':'vi']} · ${h.free?tr('Miễn phí','Free'):money(SPIN_PRICE)}${h.duplicate?' · +'+money(h.refund):''}${h.guaranteed?' · '+tr('Bảo hiểm','Pity'):''}`));content.append(list);}
      }
      const accountWatch=setInterval(()=>current(),500);
      dispose=()=>{clearInterval(accountWatch);alive=false;selected=null;fitting?.dispose();root.remove();};sync();
    },unmount(){dispose?.();dispose=null;},onBack(){return false;}
  };
}
export function registerWallet(registerPhoneApp) {const app=createWalletApp();registerPhoneApp(app);return app;}
