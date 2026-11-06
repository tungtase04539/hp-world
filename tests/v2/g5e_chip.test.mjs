import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {mountFuelChip} from '../../js/jobs4/transport/fuel_chip.js';
class El{
 constructor(doc,tag='div'){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.attrs={};this.listeners={};this.style={};this.textContent='';this.hidden=false;}
 append(...els){for(const el of els){el.parentNode=this;this.children.push(el);}}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
 addEventListener(k,f){this.listeners[k]=f;}removeEventListener(k,f){if(this.listeners[k]===f)delete this.listeners[k];}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}
}
test('G5e mountFuelChip Provides: state words, accessible callbacks, errors and pending disposal',async()=>{
 const doc={createElement:tag=>new El(doc,tag)},host=new El(doc);let fuel=0,repair=0,release;
 const chip=mountFuelChip(host,{onRefill:()=>{fuel++;return new Promise(r=>release=r);},onRepair:()=>{repair++;return {ok:true};}});
 const root=host.children[0],buttons=root.children.filter(x=>x.tagName==='button');assert.equal(buttons.length,2);
 chip.update({fuel:0,condition:9,weak:true,stalled:true});assert.match(root.children[0].textContent,/Hết nhiên liệu|Empty/);assert.match(root.children[0].textContent,/Chết máy|Stalled/);
 const click=buttons[0].listeners.click;const pending=click();await Promise.resolve();assert.equal(fuel,1);assert.equal(buttons[0].disabled,true);
 click();assert.equal(fuel,1);release({ok:false,code:'insufficient_funds'});await pending;assert.match(root.children[1].textContent,/Không đủ tiền|Insufficient funds/);
 assert.equal(buttons[0].disabled,false);await buttons[1].listeners.click();assert.equal(repair,1);
 chip.update({fuel:20,condition:29,weak:true,stalled:false,lang:'en'});assert.match(root.children[0].textContent,/Weak/);
 assert.equal(root.children[1].textContent,'','new language clears the previous action status');
 assert.equal(root.getAttribute('aria-label'),'Vehicle fuel and condition');
 assert.ok(buttons.every(x=>x.getAttribute('aria-label')));assert.equal(root.children[1].getAttribute('role'),'status');
 chip.dispose();chip.dispose();assert.equal(host.children.length,0);assert.equal(Object.keys(buttons[0].listeners).length,0);
});
test('G5e no default boot imports and no existing runtime bytes changed (flag-off identity)',()=>{
 const root=new URL('../../',import.meta.url), paths=['js/main.js','js/vehicles.js','js/ride.js','js/shared/constants.js'];
 for(const path of paths){
  const source=fs.readFileSync(new URL(path,root),'utf8');
  assert.doesNotMatch(source,/(?:from\s*|import\s*\()['"][^'"]*(?:vehicle_state|fuel_chip|transport\/running)/);
  const base=execFileSync('git',['show',`${execFileSync('git',['rev-list','--max-parents=0','HEAD'],{encoding:'utf8'}).trim()}:${path}`],{encoding:'utf8'});
  assert.equal(source.replaceAll('\r\n','\n'),base.replaceAll('\r\n','\n'),path+' equals archive base bytes');
 }
 const source=fs.readFileSync(new URL('js/jobs4/transport/fuel_chip.js',root),'utf8');
 assert.doesNotMatch(source,/innerHTML|fetch\(|localStorage|setInterval/);
});
