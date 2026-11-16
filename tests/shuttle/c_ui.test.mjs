await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {mountShuttleBag,shuttleStates,suggestionMemory,suggestionFor,copyC}=await import('../../js/ui3/shuttle-bag.js');
const {mountGearBag}=await import('../../js/hobby/gear_bag.js');
const {createGearHints}=await import('../../js/hobby/gear_hint.js');
const life=await import('../../js/shared/life2.js');
const {SHUTTLES,shuttleUnlock,shuttleOffer,bindShuttleGear}=await import('../../js/shared/shuttle_skins.js');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const id=s=>'life2_cau_'+s;
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const find=(root,item)=>root.querySelector('[data-item="'+item+'"]');
const click=node=>node.onclick({detail:0});
function inventory(){
 const items={[id('phuong')]:1},equipped={rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay',shuttle:id('do_pho')},calls=[];
 const progress={totalStars:2,levels:[{level:1,bits:1},{level:2,bits:1}]};
 return {items,equipped,calls,progress,ports:{count:item=>items[item]||0,equip:()=>equipped,setEquip:item=>{equipped.shuttle=item;},progress:()=>progress,directions:item=>calls.push(item)}};
}
test('C bag presents exactly one approved state per cell and equips through ACTGEAR',async()=>withTestDOM(async({host})=>{
 const f=inventory(),view=mountShuttleBag(host,f.ports);assert.equal(host.querySelectorAll('.shuttle-c-cell').length,8);
 assert.deepEqual(shuttleStates(f.ports).map(row=>row.state),['equipped','use','buy','locked','locked','locked','locked','gift']);
 assert.match(find(host,id('do_pho')).textContent,/Đang dùng/);assert.match(find(host,id('song')).textContent,/3\.000 đChỉ đường/);assert.match(find(host,id('den_long')).textContent,/Cần 20 sao/);assert.match(find(host,id('anh_sao')).textContent,/Tặng khi đủ 30 sao/);
 await click(find(host,id('phuong')).querySelector('button'));assert.equal(f.equipped.shuttle,id('phuong'));assert.equal(find(host,id('phuong')).dataset.state,'equipped');assert.equal(find(host,id('do_pho')).dataset.state,'use');
 await click(find(host,id('song')).querySelector('button'));assert.deepEqual(f.calls,[id('song')]);view.destroy();
}));
test('C suggestions cross only this result threshold, skip owned/locked items and persist once per id',()=>{
 const f=inventory(),disk=new Map(),storage={getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)},memory=suggestionMemory(storage);
 const result={starsBefore:1,starsAfter:2,stagesCleared:[1]},states=shuttleStates(f.ports);
 const next=suggestionFor(result,f.progress,states,memory);assert.equal(next.id,id('song'),'already-owned phượng is skipped');memory.mark(next.id);
 assert.equal(suggestionFor(result,f.progress,states,suggestionMemory(storage)),null);
 assert.equal(suggestionFor({starsBefore:2,starsAfter:3,stagesCleared:[]},f.progress,states,suggestionMemory()),null);
 assert.equal(suggestionFor({starsBefore:11,starsAfter:12},f.progress,states,suggestionMemory()),null,'a claimed threshold never bypasses the actual bag unlock');
 f.progress.totalStars=12;assert.equal(suggestionFor({starsBefore:11,starsAfter:12},f.progress,shuttleStates(f.ports),suggestionMemory()).id,id('ke_soc'));
 f.progress.totalStars=20;assert.equal(suggestionFor({starsBefore:19,starsAfter:20},f.progress,shuttleStates(f.ports),suggestionMemory()).id,id('den_long'));
 const blocked=suggestionMemory({getItem(){throw Error();},setItem(){throw Error();}});blocked.mark(id('song'));assert.equal(blocked.has(id('song')),true);
});
test('C result slot marks a suggestion only after it is mounted, so closing during progress loading loses no offer',async()=>withTestDOM(async({host,storage})=>{
 const {install}=await import('../../js/shuttle/ext_c.js'),f=inventory(),toasts=[];let resultSlot,resolve;
 const progress=new Promise(done=>{resolve=done;}),unbind=bindShuttleGear({...f.ports,getProgress:()=>progress,refresh:async()=>{}});
 try{
  const registry={events:new EventTarget(),registerHeaderAction(){},registerSkinProvider(){},registerResultSlot(fn){resultSlot=fn;},toast:value=>toasts.push(value)};
  install({registry,getProgress:async()=>f.progress,settings:{},controller:{leave:async()=>{}}});
  const result={starsBefore:1,starsAfter:2,stagesCleared:[1]},closed=resultSlot(result);host.append(closed);closed.remove();resolve(f.progress);await new Promise(done=>setImmediate(done));
  assert.equal(suggestionMemory(storage).has(id('song')),false);assert.equal(toasts.length,0);
  const visible=resultSlot(result);host.append(visible);await new Promise(done=>setImmediate(done));assert.equal(visible.querySelector('.shuttle-c-suggestion').dataset.item,id('song'));assert.equal(suggestionMemory(storage).has(id('song')),true);assert.equal(toasts.length,1);
  const repeated=resultSlot(result);host.append(repeated);await new Promise(done=>setImmediate(done));assert.equal(repeated.querySelector('.shuttle-c-suggestion'),null);
 }finally{unbind();}
}));
test('C ACTGEAR directions always target the market door, remember the item and open its Cầu tab on foot',async t=>withTestDOM(async({doc,host})=>{
 t.mock.method(globalThis,'setInterval',()=>1);t.mock.method(globalThis,'clearInterval',()=>{});
 let destination=null;const destinations=[],opened=[],toasts=[],f=inventory(),game={pState:{pos:{x:30,z:95},mounted:false,phoneOpen:false},ui:{toast:value=>toasts.push(value)}};
 const map={getMapInfo:()=>({destination,mode:'walk'}),previewRoute:()=>({metres:1100}),setDestination:value=>{destinations.push(value);destination=value;return true;}};
 const hints=createGearHints(game,{shopOptions:()=>({stallsLive:true}),sessionActive:()=>false,openShop:(shop,item)=>{opened.push({shop:shop.id,item});mountGearBag(host,{...f.ports,game,mode:'shop',params:{shop:shop.id,item},owns:()=>false,balance:()=>50000,shopOptions:()=>({stallsLive:true}),command:async()=>({}),shuttleProgress:()=>f.progress});}},{map});
 await hints.directions(id('song'));assert.deepEqual(destinations,[{x:life.MARKET.x,z:life.MARKET.z,id:'gearshop:'+life.MARKET.id,kind:'gearshop',label:'Sạp đồ chơi · Chợ Sắt',guide:true}]);assert.equal(game.pState.phoneOpen,false);
 Object.assign(game.pState.pos,life.MARKET);game.pState.mounted=true;hints.poll();hints.poll();assert.equal(opened.length,0);assert.equal(toasts.filter(value=>value==='Xuống xe để xem hàng').length,1);
 game.pState.mounted=false;hints.poll();hints.poll();await Promise.resolve();assert.deepEqual(opened,[{shop:life.MARKET.id,item:id('song')}]);assert.equal(find(host,id('song')).dataset.selected,'true');assert.match(host.textContent,/Cầu/);assert.equal(doc.activeElement,find(host,id('song')));hints.dispose();
}));
test('C Túi đồ adds its fourth row; other stalls have no Cầu tab and keep a market directions link',async()=>withTestDOM(async({host})=>{
 const f=inventory(),game={pState:{pos:{...life.MARKET}}},ports={...f.ports,game,params:{},mode:'bag',owns:item=>life.ownsGear(item,f.items[item],f.progress),balance:()=>10000,shopOptions:()=>({stallsLive:true}),shuttleProgress:()=>f.progress,command:async()=>({})};
 let view=mountGearBag(host,ports);assert.equal(host.querySelectorAll('.gear-section').length,4);assert.equal(host.querySelector('[data-category="shuttle"]').querySelectorAll('.shuttle-c-cell').length,8);view.dispose();host.replaceChildren();
 const shop=life.gearShops({stallsLive:true}).find(row=>!row.market);Object.assign(game.pState.pos,shop);view=mountGearBag(host,{...ports,mode:'shop',params:{shop:shop.id}});
 assert.equal(host.querySelector('.gear-tabs').querySelectorAll('button').length,3);assert.match(host.querySelector('.shuttle-c-market-only').textContent,/Cầu bán ở sạp đồ chơi, Chợ Sắt/);await click(host.querySelector('.shuttle-c-market-only button'));assert.equal(f.calls.at(-1),id('phuong'));view.dispose();
}));
test('C actual solo buy adapter applies the same market, progress, price and receipt rules',async()=>{
 const source=read('js/life2.js'),start=source.indexOf(' async function command('),end=source.indexOf(' const kiteGroup=',start),messages=[],moves=[],state={items:{},coinsMerged:true,daily:{day:'',earned:0}},pos={...life.MARKET},progress={levels:[],totalStars:0};let balance=10000;
 const ports={...life,shuttleOffer,shuttleUnlock,state,count:item=>state.items[item]||0,owns:item=>life.ownsGear(item,state.items[item],progress),game:{shuttle:{soloStore:{getProgress:()=>progress}}},current:()=>false,mergeCoins:()=>({debit(key,n){if(balance<n)return {ok:false};balance-=n;moves.push([key,n]);return {ok:true};}}),p:()=>pos,shopOptions:()=>({stallsLive:true}),vnDay:()=> '2026-11-17',tr:vi=>vi,issue:text=>messages.push(text),hobbySound:{play(){}},saveLocal(){},render(){}};
 const command=new Function(...Object.keys(ports),'let cast=null,pending=null,rttEstimate=0,commandError=null;'+source.slice(start,end)+';return command;')(...Object.values(ports));
 assert.equal(await command('buy',id('do_pho')),null);assert.equal(await command('buy',id('anh_sao')),null);assert.equal(await command('buy',id('song')),null);assert.equal(messages.at(-1),'Cần thêm sao đá cầu');assert.equal(moves.length,0);
 progress.levels=[{level:1,bits:1},{level:2,bits:1}];pos.x=life.MARKET.x+70;assert.equal(await command('buy',id('song')),null);Object.assign(pos,life.gearShops({stallsLive:true}).find(row=>!row.market));assert.equal(await command('buy',id('song')),null);
 Object.assign(pos,life.MARKET);const requestId=crypto.randomUUID(),result=await command('buy',id('song'),{requestId,price:1});assert.deepEqual(result,{action:'buy',item:id('song')});assert.equal(balance,7000);assert.equal(state.items[id('song')],1);
 assert.deepEqual(await command('buy',id('song'),{requestId}),result);assert.equal(moves.length,1);assert.equal(await command('buy',id('song')),null);
});
test('C real ACTGEAR equipped storage persists solo and isolates accounts, including the implicit gift',()=>{
 const source=read('js/life2.js'),start=source.indexOf(' const defaults='),end=source.indexOf(' function loadGearHint()',start),disk=new Map(),state={items:{[id('phuong')]:1}},progress={totalStars:2};let account=null,saved=null;
 const owns=item=>life.ownsGear(item,account?item===id('song')?1:0:state.items[item],progress);
 const ports={gearKind:life.gearKind,owns,current:()=>!!account,state,localStorage:{getItem:key=>disk.get(key),setItem:(key,value)=>disk.set(key,value)},saveLocal(){saved=JSON.parse(JSON.stringify(state));},render(){},getAccount:()=>account,progress};
 const equip=new Function(...Object.keys(ports),'let equipAccount=null,onlineEquip=null,renderedHobby="",shuttleProgress=progress;const shuttleProgressForAccount=()=>shuttleProgress;const game={net:{economyAccountId:getAccount}};'+source.slice(start,end)+';return {equipment,setEquip,validateEquip};')(...Object.values(ports));
 assert.equal(equip.equipment().shuttle,id('do_pho'));assert.equal(equip.setEquip(id('phuong')),true);assert.equal(saved.equip.shuttle,id('phuong'));assert.equal(saved.equip.rod,'life2_rod');assert.equal(equip.setEquip(id('song')),false);
 account='account-a';assert.equal(equip.setEquip(id('song')),true);assert.equal(JSON.parse(disk.get('hp3d.life2.equip.v1.account-a')).shuttle,id('song'));
 account='account-b';assert.equal(equip.equipment().shuttle,id('do_pho'));assert.equal(equip.setEquip(id('anh_sao')),false);progress.totalStars=30;assert.equal(equip.setEquip(id('anh_sao')),true);assert.equal(equip.validateEquip().shuttle,id('anh_sao'));
 account='account-a';assert.equal(equip.equipment().shuttle,id('song'));account=null;assert.equal(equip.equipment().shuttle,id('phuong'));
});
test('C progress arriving before the current account bag never resets saved ACTGEAR equipment',async()=>{
 const source=read('js/life2.js'),bridge=source.indexOf(' const unbindShuttleGear='),start=source.lastIndexOf('\n };',bridge)+4,end=source.indexOf(' const issue=',bridge),progress={totalStars:30};let validations=0,renders=0;
 assert.ok(start>0&&bridge>=start&&end>bridge);
 const fixture=new Function('env',`let serverState=null,hydratedEquipAccount=null,shuttleProgress=null,shuttleProgressAccount=null,installed;
  const {game,current,validateEquip,gearView}=env;
  const shuttleAccount=()=>current()?game.net.economyAccountId?.()||'':null,shuttleProgressForAccount=()=>shuttleProgress;
  const count=()=>0,owns=()=>false,equipment=()=>({}),setEquip=()=>{},command=()=>{},refresh=()=>{},balance=()=>0,shopOptions=()=>({}),directions=()=>{};
  const bindShuttleGear=ports=>{installed=ports;return ()=>{};};
  ${source.slice(start,end)}
  return {ports:installed,hydrate(account){serverState={items:[]};hydratedEquipAccount=account;}};`)({
   game:{net:{economyAccountId:()=> 'account-a'},shuttle:{getProgress:async()=>progress}},current:()=>true,validateEquip(){validations++;},gearView:{render(){renders++;}},
  });
 fixture.ports.setProgress(progress);assert.equal(validations,0);assert.equal(renders,1);assert.equal(await fixture.ports.getProgress(),progress);assert.equal(validations,0);
 fixture.hydrate('previous-account');fixture.ports.setProgress(progress);assert.equal(validations,0,'a previous account bag is not ready');
 fixture.hydrate('account-a');fixture.ports.setProgress(progress);assert.equal(validations,1);await fixture.ports.getProgress();assert.equal(validations,2);
});
test('C progress cache follows the current account and preserves a saved gift while canonical stars load',async()=>{
 const source=read('js/life2.js'),start=source.indexOf(' let shuttleProgress='),end=source.indexOf(' function loadGearHint()',start),bridge=source.indexOf(' const unbindShuttleGear='),bridgeStart=source.lastIndexOf('\n };',bridge)+4,bridgeEnd=source.indexOf(' const issue=',bridge);
 let account=null;const solo={levels:[],totalStars:0},canonical={levels:[],totalStars:30},disk=new Map([['hp3d.life2.equip.v1.account-a',JSON.stringify({shuttle:id('anh_sao')})]]);
 const fixture=new Function('env',`const {game,current,count,ownsGear,gearKind,state,localStorage}=env;
  let equipAccount=null,onlineEquip=null,renderedHobby='',serverState={items:[]},hydratedEquipAccount='account-a',gearView=null,installed;
  const saveLocal=()=>{},render=()=>{},command=()=>{},refresh=()=>{},balance=()=>0,shopOptions=()=>({}),directions=()=>{};
  const bindShuttleGear=ports=>{installed=ports;return ()=>{};};
  ${source.slice(start,end)}
  ${source.slice(bridgeStart,bridgeEnd)}
  return {ports:installed,equipment,validateEquip,setEquip,owns,hydrate(value){hydratedEquipAccount=value;}};`)({
   game:{net:{economyAccountId:()=>account},shuttle:{soloStore:{getProgress:()=>solo},getProgress:async()=>canonical}},current:()=>account!==null,count:()=>0,ownsGear:life.ownsGear,gearKind:life.gearKind,state:{},localStorage:{getItem:key=>disk.get(key),setItem:(key,value)=>disk.set(key,value)},
  });
 account='account-a';assert.equal(fixture.owns(id('anh_sao')),false);assert.equal(fixture.validateEquip().shuttle,id('anh_sao'),'solo zero stars cannot erase the online saved gift before canonical progress');
 await fixture.ports.getProgress();assert.equal(fixture.owns(id('anh_sao')),true);
 await withTestDOM(async({host})=>{
  const view=mountGearBag(host,{...fixture.ports,game:{pState:{pos:{...life.MARKET}}},mode:'bag',params:{},balance:()=>10000,shopOptions:()=>({stallsLive:true}),shuttleProgress:fixture.ports.progress});
  assert.equal(find(host,id('anh_sao')).dataset.state,'equipped');account='account-b';fixture.hydrate(account);view.render();
  assert.equal(find(host,id('anh_sao')).dataset.state,'gift','an open bag cannot fall back to the previous account stars');view.dispose();
 });
 assert.equal(fixture.ports.progress(),null);assert.equal(fixture.owns(id('anh_sao')),false);assert.equal(fixture.setEquip(id('anh_sao')),false,'the previous account stars grant no entitlement');
 canonical.totalStars=0;await fixture.ports.getProgress();assert.equal(fixture.owns(id('anh_sao')),false);
 account='account-a';fixture.hydrate(account);assert.equal(fixture.validateEquip().shuttle,id('anh_sao'));canonical.totalStars=30;await fixture.ports.getProgress();assert.equal(fixture.owns(id('anh_sao')),true);
 let resolve;fixture.ports.game.shuttle.getProgress=()=>new Promise(done=>{resolve=done;});const pending=fixture.ports.getProgress();account='account-b';resolve(canonical);assert.equal(await pending,null,'a response begun for another account is ignored');
 account=null;assert.equal(fixture.owns(id('anh_sao')),false,'online stars never leak back into solo');solo.totalStars=30;assert.equal(fixture.owns(id('anh_sao')),true);
});
test('C approved names have a two-line name class and all bilingual copy obeys its class limits',()=>{
 const copy=JSON.parse(read('content/shuttle/copy_c.json')),limits={notice:[30,37],label:[16,20],chip:[24,30],name:[22,28]};
 for(const [key,row]of Object.entries(copy))for(const [i,language]of ['vi','en'].entries()){assert.ok(row[language]);assert.equal(row[language],row[language].normalize('NFC'));assert.ok([...row[language]].length<=limits[row.kind][i],key+' '+language+' '+row[language]);}
 for(const item of SHUTTLES)assert.equal(uiPlain(copyC(item.id,undefined,'vi')),item.vi);
 const css=read('css/ui3/shuttle-bag.css');assert.match(css,/min-height:44px/);assert.match(css,/:focus-visible/);assert.match(css,/-webkit-line-clamp:2/);assert.match(css,/repeat\(2,minmax\(0,171px\)\)/);assert.doesNotMatch(read('js/ui3/shuttle-bag.js'),/\.textContent\s*=|fillText\(|strokeText\(|<(?:text|tspan)\b/);
});
