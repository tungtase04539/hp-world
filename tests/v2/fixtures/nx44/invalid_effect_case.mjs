import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import {talentDom,settle} from '../nx24/dom.mjs';
register('./invalid_effect_loader.mjs',import.meta.url);
const {mountTalentApp}=await import('../../../../js/talent/ui/index.js');
const {newSolo}=await import('../../../../js/talent/ui/model.js');
const {text}=await import('../../../../js/talent/ui/strings.js');
const catalog=JSON.parse(fs.readFileSync(new URL('../../../../phaseD/talent/impl/UI/catalog.fixture.json',import.meta.url)));
let cases=0;
await talentDom(async({document})=>{
 for(const lang of ['vi','en'])for(const value of [undefined,null,{},[],7,true,new String('not a primitive string')]){
  globalThis.__nx44EffectResult=value;
  const host=document.createElement('div'),state={...newSolo(),freeRespecAvailable:true};
  const dispose=mountTalentApp(host,{lang,talents:{catalog:async()=>catalog,state:async()=>state,command:()=>assert.fail('no command')},describeEffect:()=>assert.fail('no legacy fallback')});
  try{
   await settle(()=>host.querySelector('.talent-detail')&&host.querySelector('.talent-app').getAttribute('aria-busy')==='false');
   const panel=host.querySelector('.talent-detail'),paragraphs=panel.querySelectorAll('p');
   assert.equal(paragraphs.length,2);assert.equal(paragraphs[0].textContent,text(lang,'effectUnavailable'));
   assert.doesNotMatch(panel.textContent,/\[object Object\]|not a primitive string|undefined|null|NaN/);cases++;
  }finally{dispose();}
 }
});
delete globalThis.__nx44EffectResult;
process.stdout.write(`INVALID_EFFECT_OK cases=${cases}\n`);
