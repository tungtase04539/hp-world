import test from 'node:test';
import assert from 'node:assert/strict';
import {loadI1dPrepared,createI1dFixture} from '../../tools/qa/i1d_fixtures.mjs';
import {withTestDOM,turn} from '../../tools/qa/i1d_test_support.mjs';
import {createI1dServer} from '../../tools/qa/i1d_server.mjs';
import {resourceScope} from './fixtures/nx76/nx76_resources.mjs';
const prepared=await loadI1dPrepared();

// This file deliberately imports no new production module. On BASE these
// assertions reach the actual old views and fail on the missing G14 component.
for(const [app,component]of [['jobs4','offer-card'],['shop4','till-widget'],['fleet','vehicle-card'],['house','locked-note'],['so','collection-tile'],['album','collection-tile'],['rep','solo-only-card'],['origin','locked-note'],['npc_contacts','relation-meter']]){
 test(`I1d BASE-red component swap: ${app} renders the actual G14 ${component}`,()=>withTestDOM(async env=>{
  const scope=resourceScope();let f,stop;scope.own(()=>f?.dispose());scope.own(()=>stop?.());
  await scope.run(async()=>{
   f=await createI1dFixture({prepared,storage:env.storage});
   const {mount}=await import('../../js/phone/'+app+'.js');let params={};
   if(app==='album')await f.addPhoto();
   if(app==='so')params={page:'ca'};
   if(app==='origin'){await f.game.v2Origin.choose(prepared.story.tables.economy.origins[0].id);params={preloaded:true};}
   if(app==='jobs4'){params={client:f.game.jobs4};delete f.game.jobs4;}
   if(app==='shop4')params={api:{tables:prepared.tables,account:'solo',state:()=>f.registry.solo('shop4').state(),command:body=>f.registry.solo('shop4').command(body)}};
   if(app==='fleet')params={api:{account:'solo',state:async()=>({ok:true,data:f.registry.solo('fleet').state()}),transact:body=>({ok:true,data:f.registry.solo('fleet').transact(body)})}};
   if(app==='house'){const {createHomeClient}=await import('../../js/phone/house.js');params={api:await createHomeClient({game:f.game,tables:prepared.tables,store:f.solo.store,wallet:f.solo.wallet})};}
   const output=mount(env.host,{game:f.game,solo:true,lang:'vi'},params);stop=typeof output==='function'?output:await output;await stop.ready;
   for(let i=0;i<5;i++)await turn();assert.ok(env.host.querySelector('.v2k-'+component),`${app} must replace its old card with G14 ${component}`);
  });
 }));
}
for(const [app,component]of [['service','service-prompt'],['till','till-widget'],['cups','week-strip']]){
 test(`I1d BASE-red component swap: ${app} renders the actual G14 ${component}`,async()=>{
  const scope=resourceScope();
  await scope.run(async()=>{
   const f=await createI1dServer(prepared.tables,{after:fn=>scope.own(fn)});
   await withTestDOM(async({host})=>{
    const views=resourceScope();let dispose;views.own(()=>dispose?.());
    await views.run(async()=>{
   const game=f.game(),api={quote:body=>f.services.quote(f.buyer,body),start:body=>f.services.start(f.buyer,body),complete:body=>f.services.complete(f.buyer,body),state:()=>f.services.state(f.buyer),collect:body=>f.services.collect(f.buyer,body)};
   if(app==='cups'){
    const {createCupsTab}=await import('../../js/v2/cups_tab.js'),cups=createCupsTab({game,net:{cups:(path='',body)=>f.request({path:'/v1/cups'+path,body})}});dispose=()=>cups.dispose();cups.show(host,'cups');await cups.refresh();
   }else{
    const {mountServicePrompt,mountTill}=await import('../../js/v2/services_ui.js');
    const view=app==='service'?mountServicePrompt(host,{game,api,kind:'eat',seller:{id:f.seller,name:'Bình'}}):mountTill(host,{game,api});dispose=()=>view.destroy();await (view.ready??view.refresh());
   }
   assert.ok(host.querySelector('.v2k-'+component),`${app} must replace its old card with G14 ${component}`);
    });
   });
  });
 });
}
