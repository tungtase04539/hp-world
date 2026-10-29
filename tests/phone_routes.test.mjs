import test from 'node:test';
import assert from 'node:assert/strict';
import {PHONE_APPS,PHONE_REDIRECTS,resolvePhoneRoute,phoneRouteController} from '../js/phone/routes.js';

test('launcher has thirteen apps including Wardrobe and two system apps, without duplicate legacy tiles',()=>{
  assert.equal(PHONE_APPS.filter(x=>!x.system).length,13);
  assert.equal(PHONE_APPS.filter(x=>x.system).length,2);
  assert.equal(new Set(PHONE_APPS.map(x=>x.id)).size,15);
  assert.equal(PHONE_APPS.filter(x=>x.id==='wardrobe').length,1);
});
const expected={maps:['maps'],quests:['quests'],messages:['messages'],contacts:['friends','contacts'],community:['friends','together'],calls:['messages','calls'],'resident-guide':['quests','resident'],'resident-social':['friends','classmates'],groups:['friends','groups'],'story-messages':['messages','story'],wallet:['wallet'],'tour-stamps':['tour-stamps'],talents:['talents'],club:['club'],home:['home'],quan:['quan'],activities:['activities'],photo:['photo'],settings:['settings'],guide:['guide'],wardrobe:['wardrobe']};
for(const [legacy,[id,tab]] of Object.entries(expected))test(`legacy deep link ${legacy} retains destination and payload`,()=>{
  const destination={x:12,z:30},route=resolvePhoneRoute(legacy,{destination,who:{id:'friend'}});
  assert.equal(route.id,id);assert.equal(route.params.tab,tab);
  assert.equal(route.sourceId,legacy);assert.equal(route.params.destination,destination);
  assert.deepEqual(route.params.who,{id:'friend'});
  assert.ok(PHONE_REDIRECTS[legacy]);
});
test('merged groups keep online authority and never fall through a forbidden deep link',()=>{
  const controllers=new Map([['contacts',{id:'contacts',solo:true}],['groups',{id:'groups',solo:false}],['story-messages',{id:'story-messages',solo:true}],['messages',{id:'messages',solo:false}]]);
  assert.equal(phoneRouteController(resolvePhoneRoute('groups'),controllers,true),null);
  assert.equal(phoneRouteController(resolvePhoneRoute('messages',{tab:'mail'}),controllers,true),null);
  assert.equal(phoneRouteController(resolvePhoneRoute('friends'),controllers,true).app.id,'contacts');
  assert.equal(phoneRouteController(resolvePhoneRoute('messages'),controllers,true).app.id,'story-messages');
  assert.equal(phoneRouteController(resolvePhoneRoute('groups'),controllers,false).app.id,'groups');
});
test('a unified controller receives canonical routes and custom apps still mount',()=>{
  const unified={id:'friends',solo:true,unified:true},custom={id:'plugin',solo:true};
  const controllers=new Map([['friends',unified],['plugin',custom]]);
  assert.equal(phoneRouteController(resolvePhoneRoute('contacts'),controllers,true).app,unified);
  assert.equal(phoneRouteController(resolvePhoneRoute('plugin'),controllers,true).app,custom);
});
test('legacy mail remains the default online and payloads select their controller',()=>{
  const story={id:'story-messages',solo:true},mail={id:'messages',solo:false};
  const controllers=new Map([[story.id,story],[mail.id,mail]]);
  assert.equal(phoneRouteController(resolvePhoneRoute('messages'),controllers,false).app,mail);
  assert.equal(phoneRouteController(resolvePhoneRoute('messages'),controllers,true).app,story);
  assert.equal(phoneRouteController(resolvePhoneRoute('story-messages'),controllers,false).app,story);
});
test('unified apps cannot turn legacy online-only tabs into solo routes',()=>{
  const controllers=new Map([['friends',{id:'friends',solo:true,unified:true}],['messages',{id:'messages',solo:true,unified:true}]]);
  for(const id of ['community','resident-social','groups','calls'])assert.equal(phoneRouteController(resolvePhoneRoute(id),controllers,true),null,id);
  for(const tab of ['mail','calls'])assert.equal(phoneRouteController(resolvePhoneRoute('messages',{tab}),controllers,true),null,tab);
  assert.ok(phoneRouteController(resolvePhoneRoute('contacts'),controllers,true));
});
