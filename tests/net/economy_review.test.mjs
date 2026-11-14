import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {gitHas} from '../helpers/env_gate.mjs';
import {parseOversize,collectGlbUrls,splitPlan} from '../../tools/asset_urls.mjs';
import {configureN1Assets,loadN1Asset,n2AssetURL} from '../../js/n1_assets.js';
import {fetchGlbParts} from '../../js/glbparts.js';
class Node {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.classList={add(){},toggle(){}};this.events={};}
  append(...n){this.children.push(...n);} prepend(n){this.children.unshift(n);}
  replaceChildren(...n){this.children=n;} setAttribute(k,v){this.attrs[k]=v;} removeAttribute(k){delete this.attrs[k];} addEventListener(k,fn){this.events[k]=fn;}
  remove(){this.removed=true;} querySelectorAll(tag){return this.children.flatMap(n=>typeof n==='object'?[...(n.tag===tag||tag==='button[data-page]'&&n.tag==='button'&&n.dataset.page?[n]:[]),...n.querySelectorAll(tag)]:[]);}
  close(){this.open=false;this.events.close?.();}
}
globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),createTextNode:t=>t,querySelector:()=>true,getElementById:()=>null,head:new Node('head'),body:new Node('body')};
const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const {createWalletApp}=await import('../../js/phone/wallet.js');
const {initEconomy}=await import('../../js/economy.js');
const flush=()=>new Promise(r=>setImmediate(r));
const state={balance:9999999,titles:[],items:[],vehicles:[],wheels:[],history:[]};
const button=(root,text)=>root.querySelectorAll('button').find(b=>b.textContent===text);
test('pending A stays isolated from B and survives remount, stale mounted callbacks cannot POST',async()=>{
 let account='A';const posts=[];const net={economyAccountId:()=>account,economy:async(method,body)=>{if(method==='POST'){posts.push({account,...body});return {ok:false,error:'timeout'};}return {ok:true,data:state};}};
 const app=createWalletApp(),root=new Node('div');app.mount(root,{lang:'en',net});await flush();await button(root,'Buy').events.click();
 const stale=button(root,'Retry pending transaction');account='B';await stale.events.click();assert.equal(posts.length,1);
 app.mount(root,{lang:'en',net});await flush();const active=root.children.at(-1);assert.equal(button(active,'Retry pending transaction'),undefined);
 await button(active,'Buy').events.click();assert.equal(posts[1].account,'B');assert.notEqual(posts[1].requestId,posts[0].requestId);
 account='A';app.mount(root,{lang:'en',net});await flush();await button(root.children.at(-1),'Retry pending transaction').events.click();assert.equal(posts[2].requestId,posts[0].requestId);app.unmount();
});
test('account change during await discards stale response and preserves pending',async()=>{
 let account='A',resolve;const net={economyAccountId:()=>account,economy:async method=>method==='POST'?new Promise(r=>resolve=r):{ok:true,data:state}};
 const app=createWalletApp(),root=new Node('div');app.mount(root,{lang:'en',net});await flush();const old=root.children.at(-1);const request=button(root,'Buy').events.click();account='B';resolve({ok:true,data:{}});await request;assert.equal(old.removed,true);assert.ok(store.has('hp3d.economy.pending.A'));app.unmount();
});

test('wallet deep links, reordered categories and repeated opens select the actual page without posting',async()=>{
 const posts=[],net={economyAccountId:()=> 'selection',economy:async(method,body)=>{if(method==='POST')posts.push(body);return {ok:true,data:state};}};
 const app=createWalletApp(),root=new Node('div');
 try{
  app.mount(root,{lang:'en',net},{page:'garage'});await flush();
  let active=root.children.at(-1);
  assert.equal(active.querySelectorAll('button').find(b=>b.dataset.page==='garage').attrs['aria-pressed'],'true');
  const wardrobe=active.querySelectorAll('button').find(b=>b.dataset.page==='owned');
  wardrobe.events.click();
  assert.equal(wardrobe.attrs['aria-pressed'],'true');
  assert.equal(active.querySelectorAll('button').find(b=>b.dataset.page==='wheel').attrs['aria-pressed'],'false');
  app.onParams({page:'furniture'});await flush();active=root.children.at(-1);
  assert.equal(active.querySelectorAll('button').find(b=>b.dataset.page==='furniture').attrs['aria-pressed'],'true');
  assert.deepEqual(posts,[]);
 }finally{app.unmount();}
});
test('wallet shell header keeps history reachable and expanding the catalog never sends a transaction',async()=>{
 const posts=[],headers=[];
 const net={economyAccountId:()=> 'shell-history',economy:async(method,body)=>{if(method==='POST')posts.push(body);return {ok:true,data:state};}};
 const app=createWalletApp(),root=new Node('div');
 try{
  app.mount(root,{lang:'en',net,shell:{setHeader:header=>headers.push(header)}});await flush();
  const active=root.children.at(-1),content=active.children.find(n=>n.className==='pc-wallet-content');
  assert.equal(active.children.some(n=>n.tag==='h2'),false,'shell owns the app title');
  assert.equal(content.children.filter(n=>n.tag==='article').length,4);
  const all=active.querySelectorAll('button').find(n=>n.dataset.coach==='wallet.all');
  all.events.click();assert.ok(content.children.filter(n=>n.tag==='article').length>4);
  assert.equal(all.attrs['aria-expanded'],'true');
  all.events.click();assert.equal(content.children.filter(n=>n.tag==='article').length,4);
  headers.at(-1).action.onClick();assert.equal(content.dataset.page,'log');
  assert.ok(active.querySelectorAll('button').some(n=>n.dataset.page==='owned'));
  assert.ok(active.querySelectorAll('button').some(n=>n.dataset.page==='garage'));
  assert.deepEqual(posts,[],'navigation cannot debit the wallet');
 }finally{app.unmount();}
});

test('solo fallback hides, online transition enables; purchase cancels rental expiry even queued callback',()=>{
 const interval=globalThis.setInterval,timeout=globalThis.setTimeout,clear=globalThis.clearTimeout;let update,expire;const cancelled=[];
 globalThis.setInterval=fn=>{update=fn;return 1;};globalThis.setTimeout=fn=>{expire=fn;return 42;};globalThis.clearTimeout=id=>cancelled.push(id);
 try {const v={},removed=[];const game={net:null,pState:{},vehicleApi:{spawnApproved:()=>v,cosmetic(){},remove:v=>removed.push(v)}};initEconomy(game);
 const b=document.body.children.find(n=>n.id==='btnWallet');assert.equal(b.hidden,true);game.net={online:true};update();assert.equal(b.hidden,false);
 game.economyVehicle({id:'bike',type:'motorbike'},{owned:false,tier:0,rentUntil:new Date(Date.now()+1000).toISOString()});
 game.economyVehicleTransaction({action:'buy',item:'bike'},{});assert.deepEqual(cancelled,[42]);expire();assert.equal(removed.length,0);
 game.syncEconomyVehicles([{vehicle_id:'bike',owned:true,tier:1}]);assert.equal(v.economyRights.tier,1);
 game.net.online=false;update();assert.equal(b.hidden,true);
 } finally {globalThis.setInterval=interval;globalThis.setTimeout=timeout;globalThis.clearTimeout=clear;}
});
test('all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole',async()=>{
 const read=p=>fs.readFileSync(p,'utf8'),src=read('js/assets.js'),oversize=parseOversize(src),urls=collectGlbUrls(read).filter(u=>u.startsWith('assets/n2/')&&!u.startsWith('assets/n2/nq_'));assert.equal(urls.length,16);
 const nqDeclaration=src.match(/^export const NQ_FILES = (\[[^;]+\]);$/m);assert.ok(nqDeclaration,'NQ_FILES must remain separate from N2_FILES');
 const nqFiles=[...nqDeclaration[1].matchAll(/'([^']+)'/g)].map(match=>match[1]);
 assert.equal(nqFiles.length,8);assert.equal(new Set(nqFiles).size,8);assert.ok(nqFiles.every(url=>url.startsWith('assets/n2/nq_')));
 const bytesTree=gunzipSync(fs.readFileSync(new URL('../fixtures/e10/f6172574_ls-tree-rl_assets_n2.txt.gz',import.meta.url)));
 assert.equal(createHash('sha256').update(bytesTree).digest('hex'),'e71cfa2cd1a690c575929814a07f5b3ff3e1806c74a916df40bcbf2f7cf1fafd');
 const tree=bytesTree.toString('utf8');
 if(gitHas('f61725749d67c352b62bc02e674064be9f69eaac'))assert.equal(tree,execFileSync('git',['ls-tree','-rl','f61725749d67c352b62bc02e674064be9f69eaac','--','assets/n2'],{encoding:'utf8'}));
 for(const url of urls){assert.ok(oversize.has(url));const line=tree.split('\n').find(l=>l.endsWith('\t'+url));const size=Number(line.trim().split(/\s+/)[3]);assert.ok(size>25*1024*1024);assert.ok(splitPlan(url,size,24*1024*1024).every(p=>p.size<=25*1024*1024));}
 const bytes=new Uint8Array(40);new DataView(bytes.buffer).setUint32(0,0x46546c67,true);new DataView(bytes.buffer).setUint32(8,40,true);bytes[39]=77;
 const requests=[];configureN1Assets({},u=>u+'?v=test',u=>u.replace('assets/','assets_lite/')+'?v=test',async url=>{if(url.startsWith('assets_lite/')){requests.push(url);return bytes.buffer;}return fetchGlbParts(url,async u=>{requests.push(u);const i=Number(u.match(/part(\d+)/)[1]);return bytes.slice(i*24,(i+1)*24).buffer;},24);});
 const loader={parseAsync:async buffer=>new Uint8Array(buffer)};
 assert.deepEqual(await loadN1Asset(loader,n2AssetURL('phuong_do','male',false)),bytes);assert.equal(requests.length,2);assert.ok(requests.every(u=>u.includes('.part')));
 requests.length=0;await loadN1Asset(loader,n2AssetURL('phuong_do','male',true));assert.equal(requests.length,1);assert.ok(requests[0].startsWith('assets_lite/'));
});

test('HTTP adapters refuse identity changes while awaiting a token',async()=>{
 const source=fs.readFileSync('js/net/net.js','utf8');
 for(const name of ['economy','economyVehicle']){
  let release;const session={account:{id:'A'},accessToken:()=>new Promise(r=>release=r)};
  const start=source.indexOf('    async '+name+'('),end=source.indexOf('\n    },',start);
  const method=source.slice(start,end+7).trim().replace(/,$/,'');let requests=0;
  const api=Function('session','mode','conn','fetch','cfg',`return ({${method}})`)(session,'online','live',()=>{requests++;},{http:''});
  const pending=name==='economy'?api[name]('POST',{},'A'):api[name]('bike','A');session.account={id:'B'};release('tokenB');
  assert.equal((await pending).error,'account_changed');assert.equal(requests,0);
 }
});
