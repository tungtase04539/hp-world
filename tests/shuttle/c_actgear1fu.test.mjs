await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {mountGearBag}=await import('../../js/hobby/gear_bag.js');
const {MARKET,gearShops,ownsGear}=await import('../../js/shared/life2.js');
const {setLang}=await import('../../js/i18n.js');

const id=s=>'life2_cau_'+s;
const click=button=>button.onclick({detail:0});
function fixture(host,{mode='shop',shop=MARKET}={}){
 const progress={totalStars:2,levels:[{level:1,bits:1},{level:2,bits:1}]};
 const items={[id('phuong')]:1},equipped={rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay',shuttle:id('do_pho')},directions=[],purchases=[];
 const view=mountGearBag(host,{
  game:{pState:{pos:{...shop.door||shop}}},mode,params:{shop:shop.id,item:mode==='shop'?id('song'):undefined},
  count:item=>items[item]||0,owns:item=>ownsGear(item,items[item],progress),equip:()=>equipped,
  setEquip:item=>{equipped.shuttle=item;},shuttleProgress:()=>progress,balance:()=>10000,
  shopOptions:()=>({stallsLive:true}),directions:item=>directions.push(item),
  command:async(action,item)=>{purchases.push({action,item});items[item]=1;return {action,item};},
 });
 return {view,items,equipped,directions,purchases};
}
test('COR market combines the compact shop header with four tabs and a separate shuttle price',async()=>withTestDOM(async({host})=>{
 const f=fixture(host);
 try{
  assert.equal(host.querySelectorAll('.gear-tabs button').length,4,'market must include the Cầu tab');
  assert.equal(host.querySelectorAll('h3').length,1,'shop name is the only heading');
  assert.equal(host.querySelectorAll('.gear-shop-meta').length,1);
  assert.equal(host.querySelector('h3').textContent,'Sạp đồ chơi');
  assert.equal(host.querySelector('.gear-shop-meta').textContent,'Chợ Sắt · 0 m');
  const cells=host.querySelectorAll('.shuttle-c-cell');assert.equal(cells.length,8);
  for(const cell of cells)assert.equal(cell.querySelector('.shuttle-c-state').children.length,1,'one state/action per shuttle');
  const song=host.querySelector('[data-item="life2_cau_song"]');assert.equal(song.dataset.selected,'true');
  const buy=song.querySelector('button'),price=song.querySelector('.shuttle-c-price');
  assert.equal(buy.textContent,'Mua');assert.equal(price.textContent,'3.000 đ');assert.equal(buy.contains(price),false);assert.equal(buy.disabled,false);
  await click(buy);assert.deepEqual(f.purchases,[{action:'buy',item:id('song')}]);
  const use=host.querySelector('[data-item="life2_cau_song"] button');assert.equal(use.textContent,'Dùng ngay');
  await click(use);assert.equal(f.equipped.shuttle,id('song'));
  assert.equal(host.querySelector('[data-item="life2_cau_song"] .shuttle-c-state').textContent,'Đang dùng');
 }finally{f.view.dispose();}
}));
test('COR inventory retains compact gear rows and one shuttle state with a stall tooltip',async()=>withTestDOM(async({host})=>{
 const f=fixture(host,{mode:'bag'});
 try{
  assert.equal(host.querySelectorAll('.gear-section').length,4);
  assert.equal(host.querySelectorAll('.gear-equipped').length,0,'no repeated bag equipment summary');
  for(const row of host.querySelectorAll('.gear-row'))assert.ok(row.querySelectorAll('.gear-chip').length<=1);
  const song=host.querySelector('[data-item="life2_cau_song"]'),button=song.querySelector('button');
  assert.equal(song.querySelector('.shuttle-c-state').children.length,1);assert.equal(button.textContent,'Chỉ đường');
  assert.match(button.getAttribute('title'),/Mua ở sạp/);await click(button);assert.deepEqual(f.directions,[id('song')]);
 }finally{f.view.dispose();}
}));
test('COR other stalls suppress Cầu even when a shuttle is preselected and offer market directions',async()=>withTestDOM(async({host})=>{
 const f=fixture(host,{shop:gearShops({stallsLive:true}).find(row=>!row.market)});
 try{
  assert.equal(host.querySelectorAll('.gear-tabs button').length,3);
  assert.equal(host.querySelector('.shuttle-c-cell'),null);
  const line=host.querySelector('.shuttle-c-market-only');assert.ok(line,'other stalls explain the market-only rule');
  assert.match(line.textContent,/Chợ Sắt/);await click(line.querySelector('button'));assert.deepEqual(f.directions,[id('phuong')]);
 }finally{f.view.dispose();}
}));
test('COR English shop also keeps price out of the buy label',async()=>withTestDOM(async({host})=>{
 setLang('en');let f;
 try{
  f=fixture(host);const song=host.querySelector('[data-item="life2_cau_song"]');assert.ok(song,'shuttle cell exists in English');
  assert.equal(song.querySelector('button').textContent,'Buy');assert.equal(song.querySelector('.shuttle-c-price').textContent,'3,000 ₫');
 }finally{f?.view.dispose();setLang('vi');}
}));
test('COR merged solo wallet keeps exactly one working public getter',async()=>{
 const {attachSoloLifeWallet,soloLifeWalletRef}=await import('../../js/life_solo.js'),wallet={balance:()=>1234};
 attachSoloLifeWallet(wallet);try{assert.equal(soloLifeWalletRef(),wallet);}finally{attachSoloLifeWallet(null);}
});
