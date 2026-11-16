await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {mountGearBag}=await import('../js/hobby/gear_bag.js');
const {createGearHints}=await import('../js/hobby/gear_hint.js');
const {ownsGear,MARKET}=await import('../js/shared/life2.js');
class Node {
 constructor(tag,doc){this.tagName=tag;this.doc=doc;this.children=[];this.dataset={};this.attrs={};this.style={};this.className='';this.value='';this.listeners={};this.isConnected=true;this.disabled=false;this.classList={add:word=>{this.className+=' '+word;}};}
 set textContent(value){this.value=String(value);this.children=[];}
 get textContent(){return this.value+this.children.map(row=>row.textContent).join('');}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 prepend(...nodes){this.children.unshift(...nodes);}
 replaceChildren(...nodes){this.value='';this.children=[];this.append(...nodes);}
 setAttribute(key,value){this.attrs[key]=String(value);}
 getAttribute(key){return this.attrs[key]??null;}
 addEventListener(name,fn){this.listeners[name]=fn;}
 focus(){this.doc.activeElement=this;}
 scrollIntoView(){this.scrolled=true;}
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(row=>row!==this);}
 getContext(){return new Proxy({},{get:()=>()=>{}});}
}
const all=node=>[node,...node.children.flatMap(all)];
const find=(node,predicate)=>all(node).find(predicate);
const row=(host,id)=>find(host,node=>node.dataset.item===id);
const button=(host,label)=>find(host,node=>node.tagName==='button'&&node.textContent===label);
const click=async node=>{assert.ok(node,'control exists');assert.equal(node.disabled,false);await node.onclick?.({detail:0});await node.listeners.click?.({});};
function dom(t){
 const doc={activeElement:null,querySelector:()=>null,getElementById:()=>null,dispatchEvent(){},createElement(tag){return new Node(tag,this);}};doc.body=doc.createElement('body');
 for(const [key,value]of Object.entries({document:doc,window:{addEventListener(){},removeEventListener(){}},localStorage:{getItem:()=>null,setItem(){}}})){const before=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key];});}
 return doc;
}
function inventory(doc,{shop=false,pos={...MARKET},selected}={}){
 const host=doc.createElement('main'),items={life2_rod_son:1,life2_bait_tom:7},using={rod:'life2_rod_son',bait:'life2_bait_cam',kite:'life2_kite_giay'},calls=[];
 const params={shop:MARKET.id,item:selected},api={game:{pState:{pos}},mode:shop?'shop':'bag',params,count:id=>items[id]||0,owns:id=>ownsGear(id,items[id]),equip:()=>using,setEquip:id=>{using[id.startsWith('life2_kite')?'kite':id.startsWith('life2_bait')?'bait':'rod']=id;},command:async(action,id)=>{calls.push({action,id});items[id]=1;return {action,item:id};},balance:()=>80000,shopOptions:()=>({stallsLive:false}),directions:id=>calls.push({directions:id}),suggestions:async()=>false,setSuggestions:value=>calls.push({suggestions:value})};
 const view=mountGearBag(host,api);return {host,items,using,calls,view,api};
}
test('ACTGEAR1 Bag keeps implicit defaults first, infinite bran, premium counts and accessible directions',async t=>{
 const doc=dom(t),f=inventory(doc);t.after(()=>f.view.dispose());
 const sections=all(f.host).filter(node=>node.className==='gear-section');
 assert.deepEqual(sections.map(section=>section.children.find(node=>node.dataset.item)?.dataset.item),['life2_rod','life2_bait_cam','life2_kite_giay']);
 assert.match(row(f.host,'life2_bait_cam').textContent,/Mặc định∞/);assert.match(row(f.host,'life2_bait_tom').textContent,/7/);
 assert.equal(row(f.host,'life2_rod_mun').dataset.owned,'false');assert.equal(button(row(f.host,'life2_rod_son'),'Dùng'),undefined);
 const go=find(row(f.host,'life2_rod_mun'),node=>node.attrs['aria-label']?.startsWith('Chỉ đường: '));assert.ok(go);await click(go);assert.deepEqual(f.calls.pop(),{directions:'life2_rod_mun'});
 const toggle=find(f.host,node=>node.tagName==='input');await Promise.resolve();assert.equal(toggle.checked,false);toggle.checked=true;await toggle.listeners.change();assert.deepEqual(f.calls.pop(),{suggestions:true});
});
test('ACTGEAR1 shop disables buying away, focuses preselected item, and offers Use now after a real buy',async t=>{
 const doc=dom(t),f=inventory(doc,{shop:true,pos:{x:0,z:0},selected:'life2_rod_mun'});t.after(()=>f.view.dispose());await Promise.resolve();
 assert.equal(doc.activeElement,row(f.host,'life2_rod_mun'));assert.equal(doc.activeElement.scrolled,true);
 assert.equal(button(row(f.host,'life2_rod_mun'),'Mua · 40.000 đ').disabled,true);assert.match(f.host.textContent,/Lại gần sạp để mua/);
 Object.assign(f.api.game.pState.pos,MARKET);f.view.render();await click(button(row(f.host,'life2_rod_mun'),'Mua · 40.000 đ'));
 assert.deepEqual(f.calls.pop(),{action:'buy',id:'life2_rod_mun'});await click(button(row(f.host,'life2_rod_mun'),'Dùng ngay'));assert.equal(f.using.rod,'life2_rod_mun');assert.match(row(f.host,'life2_rod_mun').textContent,/Đang dùng/);
});
test('ACTGEAR1 route press sends only the shared contract, keeps phone closed and opens arrival exactly once',async t=>{
 dom(t);t.mock.method(globalThis,'setInterval',()=>1);t.mock.method(globalThis,'clearInterval',()=>{});
 let destination=null;const destinations=[],toasts=[],opened=[],game={pState:{pos:{x:0,z:0},phoneOpen:false,mounted:false},net:null,ui:{toast:text=>toasts.push(text)},tier:0,gpu:'fixture'};
 const api={count:()=>0,balance:()=>100000,sessionActive:()=>false,shopOptions:()=>({stallsLive:false}),openShop:(shop,item)=>opened.push({shop:shop.id,item})};
 const map={getMapInfo:()=>({destination,mode:'walk'}),previewRoute:()=>({metres:1230}),setDestination:value=>{destinations.push(value);destination=value;return true;}};
 const hints=createGearHints(game,api,{map});await hints.directions('life2_rod_son');
 assert.deepEqual(destinations,[{x:MARKET.x,z:MARKET.z,id:'gearshop:'+MARKET.id,kind:'gearshop',label:MARKET.vi,guide:true}]);assert.equal(game.pState.phoneOpen,false);assert.match(toasts[0],/Đã chỉ đường/);
 Object.assign(game.pState.pos,MARKET);game.pState.mounted=true;hints.poll();hints.poll();assert.equal(toasts.filter(text=>text==='Xuống xe để xem hàng').length,1);assert.equal(opened.length,0);
 game.pState.mounted=false;game.photoMode=true;hints.poll();assert.equal(opened.length,0);game.photoMode=false;hints.poll();hints.poll();assert.deepEqual(opened,[{shop:MARKET.id,item:'life2_rod_son'}]);
 await hints.directions('life2_rod_mun');game.pState.pos={x:0,z:0};destination=null;hints.poll();Object.assign(game.pState.pos,MARKET);hints.poll();assert.equal(opened.length,1,'cancelled route stays cancelled');hints.dispose();
});
test('ACTGEAR1 hint card rechecks state after delay and caches online balance for sixty seconds',async t=>{
 const doc=dom(t),timers=[];t.mock.method(globalThis,'setTimeout',fn=>{timers.push(fn);return timers.length;});t.mock.method(globalThis,'clearTimeout',()=>{});t.mock.method(globalThis,'setInterval',()=>1);t.mock.method(globalThis,'clearInterval',()=>{});
 let reads=0;const game={pState:{pos:{x:0,z:0},phoneOpen:false},net:{online:true,economyAccountId:()=> 'test-account',economy:async()=>{reads++;return {ok:true,data:{balance:100000}};}}};
 const hints=createGearHints(game,{count:()=>0,bought:()=>({}),shopOptions:()=>({stallsLive:false}),sessionActive:()=>false});
 await hints.pause('fish',{reason:'close',casts:3});game.pState.mounted=true;timers.pop()();assert.equal(find(doc.body,node=>node.className.includes('gear-hint')),undefined);
 game.pState.mounted=false;await hints.pause('fish',{reason:'escape',casts:3});timers.pop()();assert.equal(reads,1);assert.match(doc.body.textContent,/Muốn cần đẹp hơn\?/);assert.equal(doc.activeElement.textContent,'Chỉ đường');
 await click(button(doc.body,'Đừng nhắc nữa'));assert.equal(hints.enabled(),true,'the other hobby remains enabled');hints.enable(false);assert.equal(hints.enabled(),false);hints.enable(true);assert.equal(hints.enabled(),true);hints.dispose();
});

test('ACTGEAR1 kite thumbnail fits the real 512-pixel design outline into its 48-pixel canvas',async t=>{
 const {gearThumbnail,designReady}=await import('../js/hobby/gear_thumbs.js?outline-fit');await designReady;const points=[];const doc=dom(t);doc.createElement=function(tag){const node=new Node(tag,this);node.getContext=()=>new Proxy({moveTo:(x,y)=>points.push([x,y]),lineTo:(x,y)=>points.push([x,y])},{get:(target,key)=>target[key]||(()=>{})});return node;};
 const thumb=gearThumbnail('life2_kite_song',48);assert.equal(thumb.width,48);assert.ok(points.length>100,'the actual swallow outline was used');assert.ok(points.every(([x,y])=>x>=0&&x<=48&&y>=0&&y<=48),'the sail stays inside the thumbnail');
});
