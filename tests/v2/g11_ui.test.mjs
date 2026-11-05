import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promptModel,tillModel,sellerToast,buyerToast,mountServicePrompt,mountTill} from '../../js/v2/services_ui.js';
import {ICON_NAMES} from '../../js/ui3/icon.js';
import {loadTables} from './harness.mjs';
const tables=loadTables();
const fine='Bạn trả cho hệ thống; người bán được hệ thống trả lương ca. Không chuyển tiền giữa người chơi.';
const samples=[
 ['eat','Tùng',38000,1,{dish:'Bánh đa cua',satiety:45},'Ăn ở quán của Tùng',['Bánh đa cua · 38.000 đ','Bụng no +45','Sảng khoái nếu món ngon'],'Hôm nay còn 1 / 2 lần với quán này','Gọi món · 38.000 đ','Đã ăn · Bụng no +45'],
 ['ride','Hà',18000,2,{destination:'Chợ Sắt',distanceKm:1.2},'Đi xe ôm của Hà',['Đến: Chợ Sắt · 1,2 km','Cước 18.000 đ'],'Hôm nay còn 2 / 3 chuyến với Hà','Lên xe · 18.000 đ','Đã tới Chợ Sắt'],
 ['repair','Long',24000,3,{vehicle:'Xe máy',wear:42},'Sửa xe ở chỗ Long',['Xe máy · hao mòn 42 → 100','24.000 đ'],'Còn 3 / 3 lần hôm nay','Sửa · 24.000 đ','Xe đã sửa xong'],
 ['photo','Vy',40000,2,{},'Chụp ảnh với Vy',['Ảnh đặt riêng · 40.000 đ'],'Còn 2 / 2 lần hôm nay','Đặt chụp · 40.000 đ','Ảnh đã vào album'],
 ['tour','Minh',0,2,{tourPoints:5},'Đi tour cùng Minh',['Tour 5 điểm · Miễn phí'],'Còn 2 / 2 tour hôm nay','Đi cùng','Tour bắt đầu'],
 ['fleet_rental','Bảo',25000,1,{vehicle:'Xe tải nhỏ',rentalHours:24},'Thuê xe của Bảo',['Xe tải nhỏ · 25.000 đ / 24 giờ thật'],'Mỗi người thuê 1 xe','Thuê · 25.000 đ','Đã thuê · còn 24 giờ thật'],
];
for(const [kind,name,price,pairLeft,details,title,facts,limit,text,effect] of samples)test(`G11 UI: D1 ${kind}, VI/EN, blocked states and buyer effect`,()=>{
 const quote={price,pairLeft,details,blocked:null},seller={id:'seller',name};
 const m=promptModel(kind,{quote,seller,lang:'vi',solo:false});assert.equal(m.title,title);assert.deepEqual(m.facts,facts);assert.equal(m.limitLine,limit);assert.equal(m.primary.text,text);assert.equal(m.primary.enabled,true);assert.equal(m.sellerLine,`${name} · Người chơi`);assert.equal(m.finePrint,fine);assert.ok(ICON_NAMES.includes(m.icon));assert.equal(buyerToast(kind,{quote,lang:'vi'}),effect);
 for(const [blocked,copy] of [['pair_cap','Hết lượt hôm nay với người này'],['funds',`Chưa đủ ${price.toLocaleString('vi-VN')} đ`],['seller_busy','Người bán đang bận'],['online_only','Chỉ có khi chơi trực tuyến']]){
  const b=promptModel(kind,{quote:{...quote,blocked},seller,lang:'vi'});assert.equal(b.blocked,copy);assert.equal(b.primary.enabled,false);
 }
 const solo=promptModel(kind,{quote,seller,lang:'vi',solo:true});assert.equal(solo.blocked,'Chỉ có khi chơi trực tuyến');assert.equal(solo.primary.enabled,false);
 const en=promptModel(kind,{quote,seller,lang:'en'});assert.notEqual(en.title,title);assert.ok(en.finePrint.includes('system'));
 for(const lang of ['vi','en'])assert.doesNotMatch(JSON.stringify(promptModel(kind,{quote,seller,lang})),/device|thiết bị/i);
});
test('G11 UI: till 0/50/100 percent, source total from table, money and seller toast',()=>{
 for(const [amount,pct] of [[0,0],[60000,50],[120000,100]]){
  const m=tillModel({till:{shop:amount,fleet:0,total:amount},cap:120000,earned:amount,shopLevel:2,passiveTotal:tables.shops.passiveTotal},'vi');
  assert.equal(m.title,'Két');assert.equal(m.value,amount.toLocaleString('vi-VN')+' đ');assert.equal(m.capacity,'/ 120.000 đ');assert.equal(m.percent,pct);assert.equal(m.primary.enabled,amount>0);assert.equal(m.primary.text,amount?'Thu két':'Két trống');assert.equal(m.fullLine,pct===100?'Két đầy · ngừng tích':'');assert.ok(m.subLine.includes('/ 350.000 đ'));assert.equal(m.note,'Két tích cả khi bạn vắng mặt, đầy thì ngừng.');
 }
 assert.ok(tillModel({till:{total:128500},cap:257000,passiveTotal:tables.shops.passiveTotal},'vi').value.includes('128.500'));
 assert.equal(sellerToast({counted:true,intoTill:38000},'vi'),'Khách thật · +38.000 đ vào két');assert.equal(sellerToast({counted:false,intoTill:38000},'vi'),'');
});
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attributes={};this.listeners={};this.classList={add:()=>{}};this.textContent='';}
 append(...xs){this.children.push(...xs);}appendChild(x){this.append(x);}replaceChildren(...xs){this.children=xs;}
 setAttribute(k,v){this.attributes[k]=String(v);}addEventListener(k,fn){this.listeners[k]=fn;}removeEventListener(k){delete this.listeners[k];}remove(){this.children=[];}
}
test('G11 UI: thin renderers use injected API, text nodes, collect, busy and disposal',async()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Element(t),createElementNS:(_n,t)=>new Element(t)};
 try{
  const host=new Element('host'),calls=[],quote={price:38000,pairLeft:1,blocked:null,details:{dish:'<b>món</b>',satiety:45}};
  const api={quote:async b=>{calls.push(['quote',b]);return quote;},start:async b=>{calls.push(['start',b]);return {id:'order'};},state:async()=>({till:{shop:60000,fleet:0,total:60000},cap:120000,passiveTotal:tables.shops.passiveTotal}),collect:async b=>{calls.push(['collect',b]);return {amount:60000};},requestId:()=> 'request_0001'};
  const view=mountServicePrompt(host,{kind:'eat',seller:{id:'seller',name:'<b>Tùng</b>'},api,lang:'vi',solo:false});await view.refresh();
  const walk=e=>[e,...e.children.flatMap(walk)],button=walk(host).find(e=>e.tagName==='button'&&!e.disabled);assert.ok(button);await button.listeners.click();assert.equal(calls.filter(x=>x[0]==='start').length,1);assert.ok(walk(host).some(e=>String(e.textContent).includes('<b>')));view.destroy();assert.equal(host.children.length,0);
  const till=mountTill(host,{api,lang:'vi'});await till.refresh();const collect=walk(host).find(e=>e.tagName==='button');await collect.listeners.click();assert.equal(calls.filter(x=>x[0]==='collect').length,1);till.destroy();
  let n=0;const solo=mountServicePrompt(host,{kind:'eat',seller:{name:'Tùng'},api:{quote:()=>n++},solo:true});await solo.refresh();assert.equal(n,0);solo.destroy();
 }finally{globalThis.document=old;}
});
test('G11 UI: no default importer, no authored vector markup or emoji, 44px targets',()=>{
 const root=new URL('../../',import.meta.url),ui=fs.readFileSync(new URL('js/v2/services_ui.js',root),'utf8');
 assert.doesNotMatch(ui,/<svg|<text|\p{Extended_Pictographic}/u);
 function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory()){if(e.name!=='v2')scan(p);}else if(/\.js$/.test(e.name))assert.doesNotMatch(fs.readFileSync(p,'utf8'),/import[^\n]*services_ui\.js/);}}
 scan(fileURLToPath(new URL('js',root)));assert.match(fs.readFileSync(new URL('css/v2/services.css',root),'utf8'),/min-height:\s*(44|48|56)px/);
});
