import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mount} from '../../../../js/phone/fleet.js';
import {createLocalSoloStore} from '../../../../js/v2/solo/store.js';
import {createSoloWallet,applyInternal} from '../../../../js/v2/solo/wallet.js';
import {createSoloFleet} from '../../../../js/v2/solo/fleet.js';
import {withTestDOM,deferred,turn} from '../../../../tools/qa/i1d_test_support.mjs';

const tables=Object.fromEntries(await Promise.all(['economy','fleet','shops','jobs','fleet_running'].map(async name=>[
  name==='fleet_running'?'running':name,
  JSON.parse(await readFile(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8')),
])));
let serial=0;

export const settle=turn;
export async function click(button){
  assert.ok(button,'the mounted action exists');
  assert.equal(button.disabled,false,'the mounted action is enabled');
  button.click();await turn();
}

// Only the external ports and account identity are controlled. The mounted
// view, G14 kit, fleet authority, SoloStore and wallet are the shipped modules.
export function withFleet(fn,{integrated=false,licensed=true,lang='en'}={}){
  return withTestDOM(async({host,doc,storage})=>{
    let at=Date.UTC(2026,10,12),account=`nx267_${++serial}`,seed=0;
    const store=createLocalSoloStore({storage}),wallet=createSoloWallet({store,tables,now:()=>at});
    assert.equal(applyInternal(wallet,{kind:'solo_merge',key:'nx267_seed',balance:50000000,pendingCredit:0,inputs:[]}).ok,true);
    const fleet=createSoloFleet({store,wallet,tables,now:()=>at,transportLevel:()=>10});
    const step=(action,extra={})=>{
      const result=fleet.transact({action,...extra,requestId:`nx267_seed_${++seed}`});assert.equal(result.ok,true);return result;
    };
    if(licensed){
      step('licence');step('buy',{kind:'motorbike'});step('assign',{vehicleId:'vehicle.1',slot:1});
      step('driver_hire',{vehicleId:'vehicle.1'});at+=43200000;step('driver_release',{vehicleId:'vehicle.1'});
    }
    const calls={state:[],transact:[]},events=[],stops=[],removals=[];
    const originalRemove=storage.removeItem;
    storage.removeItem=key=>{removals.push(key);originalRemove(key);};
    const game={tier:0,net:{online:integrated,cfg:{v2:true},economyAccountId:()=>account},v2:{getV2Enabled:()=>true}};
    if(integrated)game.v2.whenV2Ready=async()=>({enabled:true});
    const api={account,current:()=>api.account===account,
      state(){const call=deferred();calls.state.push(call);events.push({type:'state'});return call.promise;},
      transact(body){const call={...deferred(),body:structuredClone(body),original:body};calls.transact.push(call);events.push({type:'transact',body:call.body});return call.promise;},
    };
    const key=()=>`hp3d.fleet.pending.${api.account}`;
    const action=key=>host.querySelector(`[data-i1-key="${key}"]`);
    const retry=()=>host.querySelector('.v2k-error-chip [data-action="retry"]');
    const open=async()=>{
      const count=calls.state.length,stop=mount(host,{game,solo:!integrated,lang},{api});stops.push(stop);
      assert.equal(typeof stop,'function');await turn();assert.equal(calls.state.length,count+1);
      calls.state.at(-1).resolve({ok:true,data:fleet.state()});await stop.ready;
      assert.ok(host.querySelector('.v2k-vehicle-card')||!licensed);
      return stop;
    };
    const acknowledge=(call,{withState=false}={})=>{
      const receipt=fleet.transact(call.body);assert.equal(receipt.ok,true);
      call.resolve({ok:true,data:withState?receipt:{}});return receipt;
    };
    try{return await fn({host,doc,storage,game,api,fleet,wallet,calls,events,removals,key,action,retry,open,acknowledge,
      swap:next=>{account=next;},pending:()=>JSON.parse(storage.getItem(key())),
    });}finally{for(const stop of stops)stop();}
  });
}
