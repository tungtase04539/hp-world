import {v2Online,v2Account} from '../v2/net_binding.js';
import {HOME_ACCESS,homeCell,validLayoutV2,furnitureQtyLimit,removeHomePlacement,isHomePhotoItem,hungPhotoIds} from '../shared/home.js';
import {houseDailyCost,housePrice} from '../shared/v2/own.js';
import {mountI1Phone} from '../v2/phone/lifecycle.js';
import {createSoloHome} from '../v2/solo/home.js';
import {furnitureArt} from './house-view.js';

let contentPromise;
export async function loadHomeTables(fetcher=globalThis.fetch){
  if(!contentPromise)contentPromise=Promise.all(['houses','economy','furniture'].map(async name=>{
    const response=await fetcher(new URL('../../content/v2/'+name+'.json',import.meta.url));
    if(!response.ok)throw Error('home_content_unavailable');return [name,await response.json()];
  })).then(Object.fromEntries).catch(error=>{contentPromise=null;throw error;});
  return contentPromise;
}
/** Explicit host adapter. Online responses remain bound to the account that opened the app. */
export async function createHomeClient({game,solo=!v2Online(game),tables,store,wallet,storage,now=Date.now}={}){
  const ready=typeof game?.v2?.whenV2Ready==='function'?await game.v2.whenV2Ready(game):null;
  tables??=ready?.content?.tables??await loadHomeTables();
  let adapter;
  if(solo){
    const registry=typeof game?.v2?.solo==='function'?game.v2:game?.v2?.init?.(game);
    const funds=registry?.solo('wallet');store??=funds?.store;wallet??=funds?.wallet;
    if(!store&&ready)throw Error('home_adapter_unavailable');
    if(!store){
      const {initSolo}=await import('../v2/solo/index.js');
      const boot=await initSolo({tables,storage,now,registry});
      if(!boot.store||!boot.wallet)throw Error(boot.code??'solo_init_failed');
      store=boot.store;wallet=boot.wallet;
    }
    adapter=registry?.solo('home');
    if(!adapter&&ready)throw Error('home_adapter_unavailable');
    if(!adapter){adapter=createSoloHome({store,wallet,tables,storage,now});registry?.registerSolo('home',adapter);}
  }
  const account=solo?null:v2Account(game);
  if(!solo&&!account)throw Error('session_required');
  let pending=null;
  function check(){if(!solo&&(!v2Online(game)||v2Account(game)!==account))throw Error('account_changed');if(solo&&v2Online(game))throw Error('account_changed');}
  async function request(path,body){check();const response=await game.net.home(path,body,account);check();if(!response?.ok)throw Error(response?.error??'network');return response.data;}
  return Object.freeze({tables,solo,adapter,account,
    async state(){check();return solo?adapter.state():request('/v2');},
    async act(intent){
      check();const signature=JSON.stringify(intent);
      if(pending&&pending.signature!==signature)throw Error('pending_action');
      pending??={signature,body:{...intent,requestId:globalThis.crypto.randomUUID()}};
      try{
        const out=solo?adapter.act(pending.body):await request('/v2/act',pending.body);
        if(out?.ok===false)throw Error(out.code);pending=null;return out;
      }catch(error){if(error.message!=='network')pending=null;throw error;}
    },
    legacy:()=>solo?Promise.resolve(null):request(''),
    settings:body=>request('/edit',{...body,requestId:globalThis.crypto.randomUUID()}),
  });
}

const messages={
  home_content_unavailable:['Chưa tải được danh mục nhà.','Could not load home details.'],
  insufficient_funds:['Ví chưa đủ tiền.','Not enough money.'],qty_over_limit:['Số lượng vượt giới hạn một lần mua.','Quantity exceeds the purchase limit.'],
  bad_layout:['Vị trí chưa hợp lệ: kiểm tra cửa, chỗ trống và giới hạn của nhà.','Invalid placement: check doors, space and home limits.'],
  home_level_required:['Món này cần cấp nhà cao hơn.','This item needs a higher home level.'],
  revision_conflict:['Bố trí đã đổi. Bấm Tải lại trước khi đặt tiếp.','The layout changed. Reload before placing another item.'],
  account_changed:['Tài khoản đã đổi. Mở lại Nhà để tiếp tục.','The account changed. Reopen House to continue.'],
  network:['Chưa liên lạc được máy chủ. Thử lại đúng thao tác này.','Could not reach the server. Retry this action.'],
  pending_action:['Thử lại thao tác đang chờ trước.','Retry the pending action first.'],
};
export function mount(host,ctx={},params={}){
  const lang=ctx.lang,en=lang==='en',tr=(vi,english)=>lang==='en'?english:vi;
  return mountI1Phone(host,ctx,params,{app:'house',title:tr('Nhà','House'),async initialize(view){
  const doc=view.doc;
  let stopped=false,busy=false,client,state,legacy,category='',selection='',cellId='',expandedCategory='ghe',photoAlbum=null,photoNotes=[],picker=null;
  const root=doc.createElement('section');root.className='homeApp g7-house';view.content.append(root);
  view.own(()=>{stopped=true;closePhotoPicker();root.remove();});
  const add=(parent,tag,text,cls)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;parent.append(node);return node;};
  let status;status=add(root,'p',tr('Đang tải nhà…','Loading home…'));status.setAttribute('role','status');
  const label=row=>row?.name?.[en?'en':'vi']??row?.id??'';
  const cellLabel=c=>c?.houseId==='townhouse'?[tr('Tầng 1','Floor 1'),tr('Tầng 2','Floor 2'),tr('Sân thượng','Roof')][Object.values(client.tables.furniture.cells).filter(x=>x.houseId==='townhouse').findIndex(x=>x.id===c.id)]:label(client.tables.houses.rows.find(h=>h.id===c?.houseId));
  const roomLabel=id=>({main:tr('Phòng chính','Main room'),khach:tr('Phòng khách','Living room'),ngu1:tr('Phòng ngủ 1','Bedroom 1'),ngu2:tr('Phòng ngủ 2','Bedroom 2')})[id]??id;
  const money=view.kit.money;
  const button=(parent,text,fn,disabled=false)=>view.button(parent,text,()=>run(fn),{disabled});
  const photoButton=(parent,text,fn,disabled=false)=>{const b=button(parent,text,fn,disabled);b.style.minHeight='44px';b.style.minWidth='44px';return b;};
  const field=(parent,text,type,value,step=1)=>{const l=add(parent,'label',text),i=add(l,'input',undefined,'pc-input');i.type=type;i.value=String(value);i.step=String(step);i.setAttribute('aria-label',text);return i;};
  const select=(parent,text,rows,value)=>{const l=add(parent,'label',text),s=add(l,'select',undefined,'pc-input');s.setAttribute('aria-label',text);for(const [id,title] of rows){const o=add(s,'option',title);o.value=String(id);}s.value=String(value??rows[0]?.[0]??'');return s;};
  const photoMessages={
    photo_not_owned:tr('Ảnh này không còn trong album của bạn. Chọn ảnh khác hoặc gỡ ảnh.','This photo is no longer in your album. Choose another photo or remove it.'),
    home_album_unavailable:tr('Chưa tải được album. Đóng rồi mở lại để thử.','Could not load the album. Close and reopen to retry.'),
  };
  const photoClose=tr('Đóng','Close'),photoTile=tr('Ảnh ','Photo ');
  const error=e=>photoMessages[e.message]?view.message(photoMessages[e.message]):view.error(e,reload);
  const photoRegistry=()=>typeof view.game?.v2?.solo==='function'?view.game.v2:view.game?.v2?.init?.(view.game);
  const photoNote=id=>photoAlbum&&!photoAlbum.some(row=>row.id===id)?tr('Ảnh đã xoá','Photo deleted'):tr('Đang treo ảnh','Photo hung');
  function updatePhotoNotes(){for(const {node,id} of photoNotes)node.textContent=photoNote(id);}
  async function loadPhotoAlbum(boot=false){
    let facade=photoRegistry()?.solo('so');
    if(!facade&&boot){
      const {startSo}=await import('../v2/so_boot.js');
      if(stopped||!view.current())return null;
      const service=startSo({game:view.game});await service.ready;
      if(stopped||!view.current())return null;facade=photoRegistry()?.solo('so');
    }
    if(!facade){if(boot)throw Error('home_album_unavailable');return null;}
    let result;try{result=await facade.albumList();}catch{if(boot)throw Error('home_album_unavailable');return null;}if(stopped||!view.current())return null;
    if(!result?.ok||!Array.isArray(result.data?.photos)){if(boot)throw Error('home_album_unavailable');return null;}
    photoAlbum=result.data.photos;updatePhotoNotes();return {facade,photos:photoAlbum};
  }
  async function reload(){state=await client.state();if(stopped||!view.current())return;legacy=await client.legacy();if(hungPhotoIds(client.tables.furniture,state.activeHome.layout).length)await loadPhotoAlbum();if(!stopped&&view.current())render();}
  async function run(fn){if(stopped||busy)return;busy=true;root.setAttribute('aria-busy','true');try{await fn();}catch(e){if(!stopped&&view.current())error(e);}finally{busy=false;if(!stopped&&view.current())root.setAttribute('aria-busy','false');}}
  async function act(intent){state=await client.act(intent);if(stopped||!view.current())return;await ctx.game?.home?.refreshV2?.(state);if(!stopped&&view.current())render();}
  function closePhotoPicker(){
    const prior=picker;if(!prior)return;picker=null;
    for(const url of prior.urls)URL.revokeObjectURL(url);prior.urls.clear();
    prior.sheet.close?.();prior.sheet.remove();if(!stopped&&prior.trigger?.isConnected)prior.trigger.focus?.();
  }
  async function setHomePhoto(index,photoId){
    const {houses,furniture}=client.tables,home=state.activeHome,p=home.layout[index];
    if(!p||!isHomePhotoItem(furniture.rows.find(r=>r.id===p.item)))throw Error('bad_layout');
    const next=home.layout.map((old,i)=>{if(i!==index)return {...old};const {photoId:prior,...placement}=old;return photoId===undefined?placement:{...placement,photoId};});
    if(!validLayoutV2(houses,furniture,home.houseId,next,state.ownedQty))throw Error('bad_layout');
    closePhotoPicker();params={...params,page:'layout'};await act({action:'layout',houseId:home.houseId,layout:next,revision:home.revision});
  }
  function openPhotoPicker(index,trigger){
    closePhotoPicker();
    const sheet=add(root,'dialog',undefined,'phoneCard');sheet.setAttribute('data-home-photo-picker','');sheet.setAttribute('aria-label',tr('Chọn ảnh treo','Choose a home photo'));
    sheet.style.width='calc(100% - 32px)';sheet.style.maxWidth='480px';sheet.style.maxHeight='80%';sheet.style.overflowY='auto';
    const current={sheet,urls:new Set(),trigger};picker=current;
    const alive=()=>!stopped&&view.current()&&picker===current;
    add(sheet,'h3',tr('Chọn ảnh treo','Choose a home photo'));
    const close=photoButton(sheet,photoClose,closePhotoPicker);close.onclick=()=>{if(alive())closePhotoPicker();};
    sheet.oncancel=e=>{e.preventDefault();closePhotoPicker();};sheet.onclose=()=>{if(picker===current)closePhotoPicker();};sheet.showModal?.();close.focus?.();
    const loading=add(sheet,'p',tr('Đang tải album…','Loading album…'));
    void (async()=>{
      const album=await loadPhotoAlbum(true);if(!alive()||!album)return;
      loading.remove();
      const used=new Set(hungPhotoIds(client.tables.furniture,state.activeHome.layout.filter((_,i)=>i!==index)));
      const choices=album.photos.filter(row=>!used.has(row.id));
      if(!choices.length){add(sheet,'p',album.photos.length?tr('Các ảnh đã được treo ở khung khác.','All photos are already hung in other frames.'):tr('Chụp ảnh bằng máy ảnh để thêm vào album.','Take a photo with the camera to add it to your album.'));return;}
      const tiles=add(sheet,'div');tiles.style.display='grid';tiles.style.gridTemplateColumns='repeat(2, minmax(0, 1fr))';tiles.style.gap='8px';
      await Promise.all(choices.map(async(row,i)=>{
        const tile=photoButton(tiles,photoTile+(i+1),()=>setHomePhoto(index,row.id),true);tile.dataset.homePhotoId=row.id;
        const result=await album.facade.albumImage(row.id,'tile');if(!alive())return;
        if(!result?.ok||!(result.data instanceof Blob)){
          tile.textContent=tr('Ảnh không còn khả dụng','Photo unavailable');return;
        }
        const url=URL.createObjectURL(result.data);current.urls.add(url);
        const img=add(tile,'img');img.alt=tr('Ảnh trong album','Album photo');img.src=url;img.style.width='100%';img.style.maxHeight='160px';img.style.objectFit='contain';tile.disabled=false;
      }));
    })().catch(()=>{if(alive()){loading.remove();add(sheet,'p',photoMessages.home_album_unavailable);}});
  }
  function render(){
    if(stopped||!view.current())return;closePhotoPicker();photoNotes=[];view.paint(root,()=>{status=add(root,'p','');status.hidden=true;status.setAttribute('role','status');
    const {houses,economy,furniture}=client.tables,home=state.activeHome,level=houses.rows.find(r=>r.id===home.houseId),rank=houses.rows.indexOf(level);
    const holds={rent:tr('Đang thuê','Rented'),buy:tr('Đã mua','Owned'),legacy_free:tr('Căn hộ cũ · đã sở hữu','Legacy apartment · owned'),free:tr('Miễn phí','Free')};
    const hero=add(root,'section',undefined,'phoneCard g7-hero');add(hero,'h2',label(level));add(hero,'p',holds[home.hold],'g7-hold');
    if(home.houseId==='ward_bed')view.card('LockedNote',{reason:tr('Thuê hoặc mua nhà để có thêm chỗ bố trí.','Rent or buy a home for more room.')},hero);
    add(hero,'p',tr('Ví: ','Wallet: ')+money(state.balance),'g7-wallet');
    const quote=houseDailyCost(houses,home.houseId,{hold:home.hold==='rent'?'rent':'buy',playedDays:state.playedDays,minutes:1440});
    add(hero,'p',tr('Phí hôm nay nếu chơi đủ ngày: ','Today’s cost for a qualifying played day: ')+money(quote));
    add(hero,'p',`${tr('Đồ','Items')} ${home.layout.filter(p=>furniture.rows.find(i=>i.id===p.item)?.mount!=='finish').length}/${level.slots} · ${tr('Khách','Guests')} ${level.guests} · ${tr('Ảnh','Photos')} ${level.photos} · ${tr('Trưng bày','Display')} ${level.cabinet}`);
    add(hero,'p',`${tr('Ảnh treo','Photos hung')} ${hungPhotoIds(furniture,home.layout).length}/${level.photos}`);
    button(hero,tr('Về nhà','Enter home'),()=>ctx.game?.home?.enter?.()).dataset.coach='home.enter';
    button(hero,tr('Tải lại','Reload'),reload);
    if(home.hold==='rent')button(hero,tr('Trả phòng thuê','End rental'),()=>act({action:'move_out_rental'}));
    const homes=add(root,'section',undefined,'phoneCard');add(homes,'h3',tr('Nhà của bạn','Your homes'));
    for(const h of state.homes){const row=add(homes,'div',undefined,'homeRow');add(row,'span',label(houses.rows.find(r=>r.id===h.houseId))+' · '+holds[h.hold]);if(h.houseId===state.active)add(row,'span',tr('Đang ở','Current home'),'g7-active-home');else button(row,tr('Dọn vào','Move in'),()=>act({action:'move_in',houseId:h.houseId}));}
    const ladder=add(root,'section',undefined,'phoneCard');add(ladder,'h3',tr('Thuê hoặc mua nhà','Rent or buy a home'));
    for(const h of houses.rows.filter(h=>h.id!=='ward_bed')){const row=add(ladder,'div',undefined,'g7-home-choice');add(row,'strong',label(h));const owned=state.homes.find(o=>o.houseId===h.id);
      if(h.rentPerPlayedDay!==null)button(row,tr('Thuê · ','Rent · ')+money(housePrice(houses,h.id,'rent'))+tr('/ngày chơi','/played day'),()=>act({action:'rent',houseId:h.id}),!!owned);
      if(h.freePlayedDays)add(row,'small',tr('Miễn phí ','Free for ')+h.freePlayedDays+tr(' ngày chơi đầu.',' initial played days.'));
      if(h.buy!==null)button(row,tr('Mua · ','Buy · ')+money(housePrice(houses,h.id)),()=>act({action:'buy',houseId:h.id}),!!owned&&owned.hold!=='rent'||state.balance<h.buy);
    }
    if(!client.solo&&legacy){const access=add(root,'details',undefined,'phoneCard');add(access,'summary',tr('Quyền ghé nhà','Visit access'));
      const options=select(access,tr('Ai được ghé','Who can visit'),HOME_ACCESS.map((id,i)=>[id,[tr('Bạn bè','Friends'),tr('Cùng Hội','Club'),tr('Mọi người','Everyone'),tr('Khoá','Locked')][i]]),legacy.access);
      const guestLimitLabel=tr('Số khách tối đa','Guest limit');
      const limit=field(access,guestLimitLabel,'number',home.guestLimit??(home.houseId==='townhouse'?level.guests:Math.min(level.guests,legacy.guest_limit)));limit.min=0;limit.max=level.guests;
      button(access,tr('Lưu quyền','Save access'),async()=>{await client.settings({action:'settings',access:options.value,guestLimit:Number(limit.value)});await reload();});
      button(access,tr('Mời bạn','Invite friends'),()=>ctx.openApp?.('friends'));
      for(const invite of legacy.invites??[])button(access,tr('Ghé nhà ','Visit ')+invite.display_name,()=>ctx.game?.home?.enter?.({target:invite.owner_id}));
      for(const id of legacy.blocks??[])button(access,tr('Bỏ chặn ','Unblock ')+id.slice(0,8),async()=>{await client.settings({action:'unblock',target:id});await reload();});
    }
    const shop=add(root,'details',undefined,'phoneCard');shop.open=params.page==='furniture';add(shop,'summary',tr('Mua nội thất','Furniture shop'));
    const categoryLabel=tr('Nhóm đồ','Category'),allCategoriesLabel=tr('Tất cả','All');
    const filter=select(shop,categoryLabel,[['',allCategoriesLabel],...furniture.categories.map(r=>[r.id,label(r)])],category);filter.onchange=()=>{category=filter.value;params={...params,page:'furniture'};render();};
    const groups=[];
    for(const group of furniture.categories.filter(c=>!category||c.id===category)){
      const section=add(shop,'details',undefined,'g7-shop-category');section.open=category===group.id||expandedCategory===group.id;groups.push(section);
      const items=furniture.rows.filter(i=>i.category===group.id);add(section,'summary',label(group)+' · '+items.length);
      section.ontoggle=()=>{if(section.open){expandedCategory=group.id;for(const other of groups)if(other!==section)other.open=false;}else if(expandedCategory===group.id)expandedCategory='';};
      const list=add(section,'div',undefined,'g7-shop-list');
      for(const item of items){
        const tile=add(list,'article',undefined,'g7-item');tile.dataset.item=item.id;
        const art=add(tile,'div',undefined,'g7-item-art');add(art,'span',undefined,'g7-pictogram').append(furnitureArt(item,doc));
        const swatch=add(art,'span',undefined,'g7-swatch');swatch.style.backgroundColor=furniture.materials.colours[item.flags.colour??item.parts[0]?.c]??furniture.materials.colours.paper;swatch.setAttribute('aria-hidden','true');
        add(tile,'strong',label(item));add(tile,'span',money(item.price));add(tile,'small',tr('Đã có: ','Owned: ')+(state.ownedQty[item.id]??0));
        const quantityLabel=tr('Số lượng','Quantity');
        const locked=houses.rows.findIndex(h=>h.id===item.minHome)>rank,max=furnitureQtyLimit(economy,item.price),qty=field(tile,quantityLabel,'number',1);qty.min=1;qty.max=max;
        if(locked)add(tile,'small',tr('Cần nhà: ','Requires: ')+label(houses.rows.find(h=>h.id===item.minHome)));
        button(tile,tr('Mua','Buy'),()=>act({action:'buy_furniture',item:item.id,qty:Number(qty.value)}),locked||state.balance<item.price);
      }
    }
    const editor=add(root,'details',undefined,'phoneCard');editor.open=params.page==='layout';add(editor,'summary',tr('Trang trí','Decorate'));
    const cells=Object.values(furniture.cells).filter(c=>c.houseId===home.houseId);if(!cells.some(c=>c.id===cellId))cellId=cells[0].id;
    const cellInputLabel=tr('Tầng / phòng','Floor / cell'),floorLabels=[tr('Tầng 1','Floor 1'),tr('Tầng 2','Floor 2'),tr('Sân thượng','Roof')];
    const cell=homeCell(furniture,home.houseId,cellId),cellInput=select(editor,cellInputLabel,cells.map((c,i)=>[c.id,cells.length===1?label(level):floorLabels[i]]),cellId);
    cellInput.onchange=()=>{cellId=cellInput.value;params={...params,page:'layout'};render();};
    const inventory=furniture.rows.filter(i=>(state.ownedQty[i.id]??0)>0&&houses.rows.findIndex(h=>h.id===i.minHome)<=rank);
    if(!inventory.some(i=>i.id===selection))selection=inventory[0]?.id??'';
    const inventoryLabel=tr('Đồ trong kho','Stored furniture');
    const itemInput=select(editor,inventoryLabel,inventory.map(i=>[i.id,label(i)+' × '+state.ownedQty[i.id]]),selection);itemInput.dataset.coach='home.item';itemInput.onchange=()=>{selection=itemInput.value;params={...params,page:'layout'};render();};
    const item=inventory.find(i=>i.id===selection);
    if(item){let entry;const specific=home.houseId==='townhouse'?{cell:cellId}:{};
      if(item.mount==='floor'){
        const columnLabel=tr('Ô ngang','Column'),rowLabel=tr('Ô dọc','Row');
        const x=field(editor,columnLabel,'number',cell.grid?.x??0),z=field(editor,rowLabel,'number',cell.grid?.z??0),rotation=select(editor,tr('Xoay','Rotate'),[0,1,2,3].map(i=>[i,i*90+'°']),0);
        x.min=cell.grid?.x??0;x.max=(cell.grid?.x??0)+(cell.grid?.w??0)-1;z.min=cell.grid?.z??0;z.max=(cell.grid?.z??0)+(cell.grid?.d??0)-1;
        entry=()=>({item:item.id,x:Number(x.value),z:Number(z.value),rotation:Number(rotation.value),...specific});
      }else if(item.mount==='wall'){
        const bands=cell.walls.filter(w=>w[1]===(item.category==='cua_so'?'slot:cua_so':'slot:wall')),walls=[...new Set(bands.map(w=>w[2]))];
        const wall=select(editor,tr('Tường','Wall'),walls.map(w=>[w,w]),walls[0]),u=field(editor,tr('Ngang tường (m)','Wall position (m)'),'number',Math.ceil((bands[0]?.[3]??0)*2)/2,.5),y=field(editor,tr('Độ cao (m)','Height (m)'),'number',bands[0]?.[5]??0,.1);
        entry=()=>({item:item.id,wall:wall.value,u:Number(u.value),y:Number(y.value),...specific});
      }else if(item.mount==='surface'){
        const hosts=home.layout.flatMap((p,i)=>{const h=furniture.rows.find(r=>r.id===p.item);return homeCell(furniture,home.houseId,p.cell)?.id===cellId&&h?.flags.surface?.length?[[i,label(h)+' #'+(i+1)]]:[];});
        const surfaceSlotLabel=tr('Vị trí mặt bàn / kệ','Surface slot');
        const h=select(editor,tr('Đặt trên','Place on'),hosts,hosts[0]?.[0]),slot=field(editor,surfaceSlotLabel,'number',0);slot.min=0;
        entry=()=>({item:item.id,host:Number(h.value),slot:Number(slot.value),...specific});
      }else if(item.mount==='ceiling'){
        const ceiling=select(editor,tr('Điểm trần','Ceiling point'),cell.ceiling.filter(c=>c[1]==='slot:ceiling').map(c=>[c[0],c[0]]));entry=()=>({item:item.id,ceiling:ceiling.value,...specific});
      }else{
        const rooms=cell.rooms?.map(r=>r.id)??[cell.room??'main'],r=select(editor,tr('Phòng','Room'),rooms.map(id=>[id,roomLabel(id)]));entry=()=>({item:item.id,room:r.value,...specific});
      }
      button(editor,tr('Đặt thêm','Place another'),async()=>{
        const p=entry(),layout=item.mount==='finish'?home.layout.filter(old=>!(old.room===p.room&&homeCell(furniture,home.houseId,old.cell)?.id===cellId&&furniture.rows.find(i=>i.id===old.item)?.flags.finish===item.flags.finish)):home.layout;
        const next=[...layout,p];if(!validLayoutV2(houses,furniture,home.houseId,next,state.ownedQty))throw Error('bad_layout');
        params={...params,page:'layout'};await act({action:'layout',houseId:home.houseId,layout:next,revision:home.revision});
      }).dataset.coach='home.place';
    }else view.card('EmptyState',{title:tr('Chưa có đồ để đặt.','No furniture to place yet.'),body:tr('Mua nội thất để bố trí nhà.','Buy furniture to decorate your home.'),action:false},editor);
    for(const [index,p] of home.layout.entries()){
      const line=add(editor,'div',undefined,'homeRow'),i=furniture.rows.find(i=>i.id===p.item);line.style.flexWrap='wrap';line.style.gap='6px';add(line,'span','#'+(index+1)+' · '+label(i)+' · '+cellLabel(homeCell(furniture,home.houseId,p.cell)));
      if(isHomePhotoItem(i)){
        const hang=photoButton(line,tr('Treo ảnh','Hang photo'),()=>openPhotoPicker(index,hang));
        if(Object.hasOwn(p,'photoId')){
          const node=add(line,'span',photoNote(p.photoId));photoNotes.push({node,id:p.photoId});
          photoButton(line,tr('Gỡ ảnh','Remove photo'),()=>setHomePhoto(index));
        }
      }
      button(line,tr('Cất đồ','Put away'),()=>act({action:'layout',houseId:home.houseId,layout:removeHomePlacement(home.layout,index),revision:home.revision}));
    }
    },{preserveDetails:false});
  }
  client=(!view.adapter('home')&&params.api)||await createHomeClient({game:view.game,solo:!v2Online(view.game),tables:params.tables??ctx.tables??view.readyClient?.content?.tables,store:ctx.store,wallet:ctx.wallet,storage:ctx.storage,now:ctx.now});
  if(!view.current())return;
  await reload();
  }});
}
export default mount;
