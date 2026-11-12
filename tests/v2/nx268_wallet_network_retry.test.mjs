import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {createWalletApp,registerWallet} from '../../js/phone/wallet.js';
import {Element,installDOM,flush,deferred,walletState,accepted,pendingKey,buttons,button,requiredButton,buy,notice,createPort,CLOTHES,VEHICLES} from './fixtures/nx268/wallet-harness.mjs';
import {rooms} from './fixtures/nx268/preview-port.mjs';

register('./fixtures/nx268/preview-loader.mjs',import.meta.url);

async function mount(t,{port=createPort(),lang='en',page='shop',game={},storage}={}) {
  const dom=installDOM(t);
  if(storage)for(const [key,value] of storage)dom.storage.set(key,value);
  const app=createWalletApp(),host=new Element('div');
  t.after(()=>app.unmount());
  app.mount(host,{lang,net:port.net,game},{page});await flush();
  return {...dom,app,host,port,game};
}

test('NX268 rejected Buy exposes an enabled retry and resends the original persisted intent',async t=>{
  const port=createPort(),post=deferred();port.postQueue.push(post.promise);
  const h=await mount(t,{port}),control=buy(h.host);assert.ok(control,'real catalogue Buy is rendered');
  let caught;
  const request=Promise.resolve(control.invoke()).catch(error=>{caught=error;});
  const persisted=h.storage.get(pendingKey('wallet-A'));
  assert.ok(persisted,'intent is stored before the uncertain request settles');
  post.reject(new Error('connection lost'));await request;await flush();
  const retry=button(h.host,'Retry pending transaction');
  assert.ok(retry,'rejected POST must repaint the pending retry control');
  assert.equal(retry.disabled,false,'retry is enabled after settlement');
  assert.match(notice(h.host),/Transaction incomplete.*Press again to retry the same request/);
  assert.equal(port.posts.length,1,'no mutation is automatically retried');
  assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);assert.equal(h.writes.length,1);
  port.postQueue.push({ok:false,error:'network_unavailable'});
  await retry.invoke();
  assert.deepEqual(port.posts[1],port.posts[0]);
  assert.equal(port.posts[1].body.item,CLOTHES[0].id);assert.equal(port.posts[1].accountId,'wallet-A');
  assert.equal(h.writes.length,1,'retry does not rewrite or replace the pending key');
  assert.equal(caught,undefined,'wallet handles the network rejection');
});

for(const mode of ['throw','reject','server'])test(`NX268 ${mode} uncertainty keeps one intent and blocks a different buy`,async t=>{
  const port=createPort();
  port.postQueue.push(()=>{if(mode==='throw')throw new Error('offline');if(mode==='reject')return Promise.reject(new Error('offline'));return {ok:false,status:503,error:'unavailable'};});
  const h=await mount(t,{port}),other=buy(h.host,CLOTHES[1]);
  await Promise.resolve(buy(h.host).invoke()).catch(()=>{});
  const persisted=h.storage.get(pendingKey('wallet-A'));
  assert.equal(requiredButton(h.host,'Retry pending transaction').disabled,false);
  await other.invoke();
  assert.equal(port.posts.length,1,'a stale different-intent control cannot replace the pending request');
  assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);assert.equal(h.writes.length,1);
  assert.ok(buy(h.host,CLOTHES[1]).disabled,'different intent stays disabled until recovery');
});

test('NX268 double clicks share one in-flight POST and a success retires the pending key once',async t=>{
  const port=createPort(),first=deferred(),refresh=deferred(),transactions=[];
  port.postQueue.push(first.promise);port.readQueue.push(accepted(),refresh.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}}),control=buy(h.host);
  const request=Promise.resolve(control.invoke()).catch(()=>{});await control.invoke();
  assert.equal(port.posts.length,1);assert.equal(h.writes.length,1);
  first.resolve({ok:true,data:{}});await flush();
  await control.invoke();assert.equal(port.posts.length,1,'acknowledged purchase is locked while its read refresh runs');
  assert.equal(h.removes.length,1);assert.equal(transactions.length,1);
  refresh.resolve(accepted({items:[CLOTHES[0].id]}));await request;
  assert.equal(button(h.host,'Retry pending transaction'),undefined);assert.equal(h.storage.has(pendingKey('wallet-A')),false);
  assert.equal(transactions[0][0].requestId,port.posts[0].body.requestId);
  assert.equal(requiredButton(h.host,'Wear').disabled,false,'busy is released after the read');
});

test('NX268 duplicate retry clicks cannot acknowledge the same purchase twice',async t=>{
  const port=createPort(),retryPost=deferred(),transactions=[];
  port.postQueue.push({ok:false,error:'timeout'},retryPost.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}});
  await buy(h.host).invoke();const retry=requiredButton(h.host,'Retry pending transaction');
  const request=Promise.resolve(retry.invoke()).catch(()=>{});await retry.invoke();
  assert.equal(port.posts.length,2);assert.deepEqual(port.posts[1],port.posts[0]);
  retryPost.resolve({ok:true,data:{}});await request;
  await retry.invoke();
  assert.equal(port.posts.length,2,'retired retry control stays inert');assert.equal(transactions.length,1);assert.equal(h.removes.length,1);
});

for(const status of [400,401,403,409,422])test(`NX268 definitive HTTP ${status} refusal clears the old intent`,async t=>{
  const port=createPort();port.postQueue.push({ok:false,status,error:'refused'});
  const h=await mount(t,{port});await buy(h.host).invoke();
  assert.equal(h.storage.has(pendingKey('wallet-A')),false);assert.equal(h.removes.length,1);
  assert.equal(button(h.host,'Retry pending transaction'),undefined);assert.match(notice(h.host),/refused/);
  assert.equal(buy(h.host,CLOTHES[1]).disabled,false);
  port.postQueue.push({ok:false,error:'offline'});await buy(h.host,CLOTHES[1]).invoke();
  assert.equal(port.posts[1].body.item,CLOTHES[1].id);assert.notEqual(port.posts[1].body.requestId,port.posts[0].body.requestId);
});

for(const mode of ['throw','reject','http'])test(`NX268 initial GET ${mode} has a visible read-only retry`,async t=>{
  const port=createPort();port.readQueue.push(()=>{if(mode==='throw')throw new Error('offline');if(mode==='reject')return Promise.reject(new Error('offline'));return {ok:false,status:503,error:'unavailable'};});
  const h=await mount(t,{port});
  assert.match(notice(h.host),/Wallet unavailable|Connect to the server/);
  const retry=requiredButton(h.host,'Retry');assert.equal(retry.disabled,false);assert.ok(retry.classList.contains('pc-btn'));
  await retry.invoke();
  assert.ok(buy(h.host));assert.equal(button(h.host,'Retry'),undefined);assert.equal(notice(h.host),'');
  assert.equal(port.posts.length,0);assert.equal(h.writes.length,0);assert.equal(h.removes.length,0);
});

test('NX268 repeated explicit sync failures release busy and the next read recovers',async t=>{
  const port=createPort(),read=deferred();port.readQueue.push({ok:false,error:'offline'},read.promise,{ok:false,error:'offline'},accepted());
  const h=await mount(t,{port}),retry=requiredButton(h.host,'Retry');
  const request=Promise.resolve(retry.invoke()).catch(()=>{});await retry.invoke();
  assert.equal(port.reads.length,2,'double click does not duplicate reads');
  read.reject(new Error('offline'));await request;
  assert.equal(requiredButton(h.host,'Retry').disabled,false);await requiredButton(h.host,'Retry').invoke();
  assert.equal(requiredButton(h.host,'Retry').disabled,false);await requiredButton(h.host,'Retry').invoke();
  assert.ok(buy(h.host));assert.equal(port.posts.length,0);
});

for(const mode of ['throw','reject','http'])test(`NX268 successful POST followed by GET ${mode} retries only the read`,async t=>{
  const port=createPort(),transactions=[];
  port.readQueue.push(accepted(),()=>{if(mode==='throw')throw new Error('lost read');return mode==='reject'?Promise.reject(new Error('lost read')):{ok:false,status:503,error:'unavailable'};},accepted({items:[CLOTHES[0].id]}));
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}}),oldBuy=buy(h.host);
  await Promise.resolve(oldBuy.invoke()).catch(()=>{});
  assert.equal(h.removes.length,1);assert.equal(h.storage.has(pendingKey('wallet-A')),false);assert.equal(transactions.length,1);
  assert.equal(button(h.host,'Retry pending transaction'),undefined);
  assert.match(notice(h.host),/Wallet unavailable/);const retry=requiredButton(h.host,'Retry');assert.equal(retry.disabled,false);
  await oldBuy.invoke();assert.equal(port.posts.length,1,'stale balance cannot start another intent before refresh');
  await retry.invoke();assert.equal(port.posts.length,1);assert.equal(port.reads.length,3);
  assert.ok(port.reads.every(call=>call.accountId==='wallet-A'),'read retries retain the captured account');
  assert.equal(h.writes.length,1);assert.equal(h.removes.length,1);assert.equal(transactions.length,1);
  assert.equal(requiredButton(h.host,'Wear').disabled,false);
  h.app.mount(h.host,{lang:'en',net:port.net});await flush();
  assert.equal(button(h.host,'Retry pending transaction'),undefined);assert.equal(port.posts.length,1);
});

test('NX268 pending key survives unmount, session restore with a new net and a failed initial read',async t=>{
  const port=createPort();port.postQueue.push({ok:false,error:'offline'});
  const h=await mount(t,{port});await buy(h.host).invoke();
  const persisted=h.storage.get(pendingKey('wallet-A'));h.app.unmount();
  const restoredPort=createPort();restoredPort.readQueue.push({ok:false,error:'offline'});restoredPort.postQueue.push({ok:false,error:'offline'});
  h.app.mount(h.host,{lang:'en',net:restoredPort.net});await flush();
  assert.equal(restoredPort.posts.length,0,'remount never automatically sends pending mutations');
  const retry=requiredButton(h.host,'Retry pending transaction');assert.equal(retry.disabled,false);
  await retry.invoke();assert.deepEqual(restoredPort.posts[0],port.posts[0]);
  assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);assert.equal(h.writes.length,1);
});

test('NX268 in-memory pending intent survives storage errors and remount with the stable net',async t=>{
  const port=createPort();port.postQueue.push({ok:false,error:'offline'},{ok:false,error:'offline'});
  const h=await mount(t,{port});
  const original=globalThis.sessionStorage;globalThis.sessionStorage={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
  t.after(()=>{globalThis.sessionStorage=original;});
  await buy(h.host).invoke();h.app.unmount();h.app.mount(h.host,{lang:'en',net:port.net});await flush();
  await requiredButton(h.host,'Retry pending transaction').invoke();assert.deepEqual(port.posts[1],port.posts[0]);
});

for(const settlement of ['success','refusal','rejection'])test(`NX268 account swap discards a late POST ${settlement} and isolates both pending intents`,async t=>{
  const port=createPort(),post=deferred(),transactions=[],signals=[],vehicleSync=[];port.postQueue.push(post.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args),resident:{signal:value=>signals.push(value)},syncEconomyVehicles:value=>vehicleSync.push(value)}});
  const oldRoot=h.host.children[0],oldBuy=buy(h.host),request=Promise.resolve(oldBuy.invoke()).catch(()=>{});
  const persisted=h.storage.get(pendingKey('wallet-A'));port.setAccount('wallet-B');
  h.app.mount(h.host,{lang:'en',net:port.net,game:h.game});await flush();
  const activeRoot=h.host.children[0],activeText=activeRoot.textContent,syncs=vehicleSync.length;
  if(settlement==='rejection')post.reject(new Error('late'));else post.resolve(settlement==='success'?{ok:true,data:{}}:{ok:false,status:400,error:'refused'});
  await request;await oldBuy.invoke();
  assert.equal(oldRoot.parentNode,null);assert.equal(activeRoot.parentNode,h.host);assert.equal(activeRoot.textContent,activeText);
  assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);assert.equal(h.removes.length,0);assert.deepEqual(transactions,[]);assert.deepEqual(signals,[]);assert.equal(vehicleSync.length,syncs);
  port.postQueue.push({ok:false,error:'offline'});await buy(h.host).invoke();
  assert.equal(port.posts.length,2);assert.equal(port.posts[1].accountId,'wallet-B');assert.notEqual(port.posts[1].body.requestId,port.posts[0].body.requestId);
  port.setAccount('wallet-A');h.app.mount(h.host,{lang:'en',net:port.net,game:h.game});await flush();
  port.postQueue.push({ok:false,error:'offline'});await requiredButton(h.host,'Retry pending transaction').invoke();
  assert.deepEqual(port.posts[2],port.posts[0]);assert.ok(h.storage.has(pendingKey('wallet-B')));
});

for(const settlement of ['success','rejection'])test(`NX268 unmount guards a late POST ${settlement} and keeps its pending key`,async t=>{
  const port=createPort(),post=deferred(),transactions=[];port.postQueue.push(post.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}});
  const request=Promise.resolve(buy(h.host).invoke()).catch(()=>{}),persisted=h.storage.get(pendingKey('wallet-A'));h.app.unmount();
  if(settlement==='success')post.resolve({ok:true,data:{}});else post.reject(new Error('late'));
  await request;assert.equal(h.host.children.length,0);assert.equal(port.reads.length,1);assert.equal(h.removes.length,0);assert.deepEqual(transactions,[]);assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);
  h.app.mount(h.host,{lang:'en',net:port.net});await flush();assert.equal(requiredButton(h.host,'Retry pending transaction').disabled,false);
});

for(const settlement of ['success','rejection'])test(`NX268 late initial GET ${settlement} cannot affect a newer mount`,async t=>{
  const port=createPort(),read=deferred(),syncs=[];port.readQueue.push(read.promise);
  const h=await mount(t,{port,game:{syncEconomyVehicles:value=>syncs.push(value)}});
  port.setAccount('wallet-B');h.app.mount(h.host,{lang:'en',net:port.net,game:h.game});await flush();
  const active=h.host.children[0],text=active.textContent;
  if(settlement==='success')read.resolve(accepted({balance:1}));else read.reject(new Error('late'));
  await flush();assert.equal(active.parentNode,h.host);assert.equal(active.textContent,text);assert.equal(syncs.length,1);assert.equal(h.writes.length,0);
});

test('NX268 free-spin signal, duplicate refund copy and transaction callback occur once across recovery',async t=>{
  const port=createPort(),signals=[],transactions=[],prize=CLOTHES[0];
  port.readQueue.push(accepted({free:true}),()=>Promise.reject(new Error('refresh lost')),accepted({items:[prize.id],free:false}));
  port.postQueue.push(()=>Promise.reject(new Error('POST lost')),{ok:true,data:{prize:prize.id,duplicate:true,refund:prize.duplicate}});
  const h=await mount(t,{port,page:'wheel',game:{resident:{signal:value=>signals.push(value)},economyVehicleTransaction:(...args)=>transactions.push(args)}});
  const spin=buttons(h.host).find(b=>b.dataset.coach==='wallet.free-spin');assert.ok(spin);
  await Promise.resolve(spin.invoke()).catch(()=>{});await requiredButton(h.host,'Retry pending transaction').invoke();
  assert.deepEqual(port.posts[1],port.posts[0]);assert.deepEqual(signals,['wallet:free-spin']);assert.equal(transactions.length,1);
  await requiredButton(h.host,'Retry').invoke();assert.equal(port.posts.length,2);assert.deepEqual(signals,['wallet:free-spin']);assert.equal(transactions.length,1);
  // A separate acknowledged duplicate with a healthy refresh keeps the policy copy intact.
  port.postQueue.push({ok:true,data:{prize:prize.id,duplicate:true,refund:prize.duplicate}});
  await buttons(h.host).find(b=>b.dataset.coach==='wallet.action.spin.'+prize.theme).invoke();
  assert.match(notice(h.host),new RegExp(prize.en+' · Converted'));
  assert.ok(notice(h.host).includes(new Intl.NumberFormat('en-US').format(prize.duplicate)));
  assert.deepEqual(signals,['wallet:free-spin']);
});

test('NX268 vehicle purchase callback retains the acknowledged item and request exactly once',async t=>{
  const port=createPort(),transactions=[],syncs=[];
  port.postQueue.push(()=>Promise.reject(new Error('POST lost')),{ok:true,data:{owned:true,tier:0}});
  port.readQueue.push(accepted(),accepted({vehicles:[{vehicle_id:VEHICLES[0].id,owned:true,tier:0}]}));
  const h=await mount(t,{port,page:'garage',game:{economyVehicleTransaction:(...args)=>transactions.push(args),syncEconomyVehicles:value=>syncs.push(value)}});
  await Promise.resolve(buy(h.host,VEHICLES[0]).invoke()).catch(()=>{});await requiredButton(h.host,'Retry pending transaction').invoke();
  assert.deepEqual(port.posts[1],port.posts[0]);assert.equal(transactions.length,1);assert.equal(transactions[0][0].item,VEHICLES[0].id);assert.equal(transactions[0][0].requestId,port.posts[0].body.requestId);assert.deepEqual(transactions[0][1],{owned:true,tier:0});assert.equal(syncs.length,2);
});

test('NX268 retry copy is paired in Vietnamese and a network error cannot hide the intent',async t=>{
  const port=createPort();port.postQueue.push(()=>Promise.reject(new Error('offline')),{ok:false,error:'timeout'});
  const h=await mount(t,{port,lang:'vi'});await Promise.resolve(buy(h.host).invoke()).catch(()=>{});
  assert.match(notice(h.host),/Giao dịch chưa xong.*Bấm lại để thử cùng yêu cầu/);
  const retry=requiredButton(h.host,'Thử lại giao dịch đang chờ');assert.equal(retry.disabled,false);await retry.invoke();assert.deepEqual(port.posts[1],port.posts[0]);
});

test('NX268 preview disposal and stale preview clicks respect the mount lifetime',async t=>{
  const h=await mount(t),start=rooms.length;
  const preview=buttons(h.host).find(b=>b.dataset.coach==='wallet.try');await preview.invoke();
  assert.equal(rooms.length,start+1);assert.deepEqual(rooms.at(-1).looks,[CLOTHES[0].look]);
  await requiredButton(h.host,'Close fitting room').invoke();assert.equal(rooms.at(-1).disposals,1);
  await preview.invoke();const currentRoom=rooms.at(-1);h.app.unmount();assert.equal(currentRoom.disposals,1);
  await preview.invoke();assert.equal(rooms.length,start+2,'unmounted preview handler is inert');
  h.app.mount(h.host,{lang:'en',net:h.port.net});await flush();
  const nextPreview=buttons(h.host).find(b=>b.dataset.coach==='wallet.try'),request=nextPreview.invoke();h.app.unmount();await request;
  assert.equal(rooms.length,start+2,'late dynamic preview import cannot create a room');assert.equal(h.host.children.length,0);
});

test('NX268 registerWallet retains the public app contract',()=>{
  const registered=[];const app=registerWallet(value=>registered.push(value));
  assert.equal(registered[0],app);assert.equal(app.id,'wallet');assert.equal(app.solo,true);
  for(const method of ['mount','onParams','unmount','onBack'])assert.equal(typeof app[method],'function');
});

test('NX268 remount during an uncertain POST reuses its key and discards the older acknowledgement',async t=>{
  const port=createPort(),post=deferred(),transactions=[];port.postQueue.push(post.promise,{ok:true,data:{}});
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}});
  const request=Promise.resolve(buy(h.host).invoke()).catch(()=>{}),persisted=h.storage.get(pendingKey('wallet-A'));
  h.app.mount(h.host,{lang:'en',net:port.net,game:h.game});await flush();
  assert.equal(port.posts.length,1);assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);
  await requiredButton(h.host,'Retry pending transaction').invoke();assert.deepEqual(port.posts[1],port.posts[0]);
  const active=h.host.children[0],text=active.textContent;post.resolve({ok:true,data:{}});await request;
  assert.equal(active.parentNode,h.host);assert.equal(active.textContent,text);assert.equal(transactions.length,1);assert.equal(h.removes.length,1);assert.equal(h.writes.length,1);
});

for(const settlement of ['success','rejection'])test(`NX268 account change before POST ${settlement} removes only its captured mount`,async t=>{
  const port=createPort(),post=deferred(),transactions=[];port.postQueue.push(post.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args)}});
  const request=Promise.resolve(buy(h.host).invoke()).catch(()=>{}),persisted=h.storage.get(pendingKey('wallet-A'));port.setAccount('wallet-B');
  if(settlement==='success')post.resolve({ok:true,data:{}});else post.reject(new Error('late'));
  await request;assert.equal(h.host.children.length,0);assert.equal(h.storage.get(pendingKey('wallet-A')),persisted);assert.deepEqual(transactions,[]);assert.equal(h.removes.length,0);
});

for(const settlement of ['success','rejection'])test(`NX268 late refresh ${settlement} cannot affect a newer account after the POST was acknowledged`,async t=>{
  const port=createPort(),refresh=deferred(),transactions=[],syncs=[];port.readQueue.push(accepted(),refresh.promise);
  const h=await mount(t,{port,game:{economyVehicleTransaction:(...args)=>transactions.push(args),syncEconomyVehicles:value=>syncs.push(value)}});
  const request=Promise.resolve(buy(h.host).invoke()).catch(()=>{});await flush();assert.equal(h.removes.length,1);
  port.setAccount('wallet-B');h.app.mount(h.host,{lang:'en',net:port.net,game:h.game});await flush();
  const active=h.host.children[0],text=active.textContent,count=syncs.length;
  if(settlement==='success')refresh.resolve(accepted({balance:1}));else refresh.reject(new Error('late'));
  await request;assert.equal(active.parentNode,h.host);assert.equal(active.textContent,text);assert.equal(syncs.length,count);assert.equal(transactions.length,1);assert.equal(h.removes.length,1);assert.equal(h.writes.length,1);assert.equal(port.posts.length,1);
});

test('NX268 stale sync and navigation controls cannot act after unmount',async t=>{
  const port=createPort(),signals=[],opens=[],headers=[];port.readQueue.push({ok:false,error:'offline'});
  const h=await mount(t,{port,game:{resident:{signal:value=>signals.push(value)}}});
  const retry=requiredButton(h.host,'Retry'),food=buttons(h.host).find(b=>b.dataset.page==='food');h.app.unmount();
  await retry.invoke();await food.invoke();assert.equal(port.reads.length,1);assert.deepEqual(signals,[]);
  h.app.mount(h.host,{lang:'en',net:port.net,openApp:id=>opens.push(id),shell:{setHeader:value=>headers.push(value)}});await flush();
  const oldFood=buttons(h.host).find(b=>b.dataset.page==='food'),oldAll=requiredButton(h.host,'See all');h.app.unmount();
  await oldFood.invoke();await oldAll.invoke();headers.at(-1).action.onClick();
  assert.deepEqual(opens,[]);assert.equal(h.host.children.length,0);assert.equal(port.posts.length,0);
});

test('NX268 a missing economy port has connection copy and recovers through the existing button',async t=>{
  const port=createPort(),economy=port.net.economy;delete port.net.economy;
  const h=await mount(t,{port});assert.match(notice(h.host),/Connect to the server/);
  const retry=requiredButton(h.host,'Retry');assert.equal(retry.disabled,false);
  port.net.economy=economy;await retry.invoke();assert.ok(buy(h.host));assert.equal(port.posts.length,0);assert.equal(h.writes.length,0);
});

test('NX268 a session record from another account cannot be sent under the active identity',async t=>{
  const foreign={accountId:'wallet-B',action:'buy',item:CLOTHES[1].id,requestId:'foreign-request'};
  const h=await mount(t,{storage:new Map([[pendingKey('wallet-A'),JSON.stringify(foreign)]])});
  assert.equal(button(h.host,'Retry pending transaction'),undefined);
  await buy(h.host).invoke();assert.equal(h.port.posts[0].body.item,CLOTHES[0].id);assert.notEqual(h.port.posts[0].body.requestId,foreign.requestId);assert.equal(h.port.posts[0].accountId,'wallet-A');
});

test('NX268 a restored session intent is retained in memory when storage later becomes unavailable',async t=>{
  const intent={accountId:'wallet-A',action:'buy',item:CLOTHES[0].id,requestId:'restored-request'},persisted=JSON.stringify(intent);
  const port=createPort();port.postQueue.push(()=>Promise.reject(new Error('offline')),{ok:false,error:'offline'});
  const h=await mount(t,{port,storage:new Map([[pendingKey('wallet-A'),persisted]])});
  await requiredButton(h.host,'Retry pending transaction').invoke();
  globalThis.sessionStorage={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
  h.app.mount(h.host,{lang:'en',net:port.net});await flush();
  await requiredButton(h.host,'Retry pending transaction').invoke();assert.deepEqual(port.posts[1],port.posts[0]);assert.deepEqual(port.posts[0].body,{action:intent.action,item:intent.item,requestId:intent.requestId});assert.equal(h.writes.length,0);
});

test('NX268 a recovered spin uses the acknowledged free flag even after remount refreshes eligibility',async t=>{
  const port=createPort(),signals=[],prize=CLOTHES[0];port.readQueue.push(accepted({free:true}),accepted({free:false}),accepted({free:false}));
  port.postQueue.push(()=>Promise.reject(new Error('lost response')),{ok:true,data:{prize:prize.id,free:true,duplicate:false}});
  const game={resident:{signal:value=>signals.push(value)}},h=await mount(t,{port,page:'wheel',game});
  await buttons(h.host).find(b=>b.dataset.coach==='wallet.free-spin').invoke();
  h.app.mount(h.host,{lang:'en',net:port.net,game},{page:'wheel'});await flush();
  await requiredButton(h.host,'Retry pending transaction').invoke();assert.deepEqual(port.posts[1],port.posts[0]);assert.deepEqual(signals,['wallet:free-spin']);assert.equal(h.removes.length,1);
});
