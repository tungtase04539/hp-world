import assert from 'node:assert/strict';
import {mountServicePrompt,mountTill} from '../../../../js/v2/services_ui.js';
import {createI1ClientPorts} from '../../../../js/v2/integration/ports.js';
import {deferred} from '../../../../tools/qa/i1d_test_support.mjs';

export const snapshot=total=>({till:{shop:total,fleet:0,total},cap:120000,earned:60000,passiveTotal:350000});
export const quote=satiety=>({price:38000,pairLeft:1,details:{dish:{vi:'Món nóng',en:'Warm meal'},satiety}});
export const amount=host=>host.querySelector('.v2k-money-line .v2k-data')?.textContent;
export const control=(host,action)=>host.querySelector(`[data-action="${action}"]`);

// Only the asynchronous transport is scripted. Controllers, I1 lifetime and
// G14 components are the production implementations, not a model of the fix.
export function scriptedAPI(){
  let serial=0;
  const calls=[],waiting=new Map(),values={state:snapshot(60000),quote:quote(45),start:{id:'order-a'},complete:{orderId:'order-a',buyerEffect:true},collect:{amount:60000}};
  const api={requestId:()=>`10000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`};
  for(const method of Object.keys(values))api[method]=body=>{
    calls.push({method,body,sent:structuredClone(body)});
    const gate=waiting.get(method)?.shift();
    if(gate){gate.entered.resolve();return gate.promise;}
    return values[method];
  };
  return {api,calls,values,
    hold(method){const gate={...deferred(),entered:deferred()};if(!waiting.has(method))waiting.set(method,[]);waiting.get(method).push(gate);return gate;},
    sent:method=>calls.filter(call=>call.method===method),
    count:method=>calls.filter(call=>call.method===method).length,
  };
}

export function mounted(host,method,{mode='direct',script=scriptedAPI(),seller={id:'seller-a',name:'An',target:{route:{stops:['stop-a']}}},readyGate}={}){
  let account='owner-a';
  const controller=new AbortController(),game={net:{online:true,cfg:{v2:true},economyAccountId:()=>account},i1Client:{signal:controller.signal},v2:{getV2Enabled:()=>true}};
  const ports=mode==='integrated'?createI1ClientPorts(game,{
    signal:controller.signal,config:{http:'http://fixture.invalid'},
    session:{account:{id:account},accessToken:async()=>({ok:true,token:'fixture-access'})},
    fetch:async(url,init)=>{
      assert.equal(new URL(url).pathname,'/v1/services');
      const body=init.body===undefined?undefined:JSON.parse(init.body),action=body?.action??'state';
      if(body)delete body.action;
      const result=await script.api[action](body);
      return new Response(JSON.stringify(result),{status:result?.ok===false?result.status:200});
    },
  }):undefined;
  game.v2.whenV2Ready=()=>readyGate?.promise??Promise.resolve({enabled:true,signal:controller.signal,...(ports?{ports}:{})});
  const options={game,...(mode==='direct'?{api:script.api}:{}),kind:'eat',seller};
  const view=method==='collect'?mountTill(host,options):mountServicePrompt(host,options);
  return {view,game,ports,script,seller,read:method==='collect'?'state':'quote',
    swapAccount:()=>{account='owner-b';},
    invoke:()=>method==='complete'?view.complete('order-a'):control(host,method==='collect'?'collect':'confirm').onclick(),
    retire:async reason=>{
      if(reason==='destroy')view.destroy();
      else if(reason==='abort')controller.abort();
      else {account='owner-b';await view.refresh();}
    },
    destroy(){view.destroy();ports?.dispose();},
  };
}

export const success=(method)=>method==='collect'?{amount:60000}:method==='start'?{id:'order-a'}:{orderId:'order-a',buyerEffect:true};
export function assertDisplay(host,method,value){
  if(method==='collect')assert.equal(amount(host),`${value.toLocaleString('vi-VN')}\u00a0đ`);
  else assert.match(host.querySelector('.v2k-service-prompt').textContent,new RegExp(`Bụng no \\+${value}(?:\\D|$)`));
}
