// NQV3M M3: the ceremony caption ([data-nq-caption], z-index 910) is hidden while the drum
// panel is open, so it no longer covers the lanes and drum buttons on a phone held sideways.
// Node only: the CSS rule, plus the drum UI's real DOM lifecycle the rule is keyed on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDrumUI} from '../../js/nq/world/drum_ui.js';
const css=readFileSync(new URL('../../css/nq.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>({selector:m[1].trim(),body:m[2]}));
const KEY='.nqDrum[role="dialog"]';

test('NQV3M the caption is hidden while the drum dialog is open',()=>{
  const rule=rules.find(r=>/^body:has\(/.test(r.selector)&&r.selector.includes(KEY)&&r.selector.includes('[data-nq-caption]')&&/display\s*:\s*none\s*!important/.test(r.body));
  assert.ok(rule,'body:has(drum dialog) hides [data-nq-caption]');
  // The earlier dialog rule (line 25) stays as it was.
  assert.ok(rules.some(r=>r.selector.includes('.nqBoardOverlay')&&r.selector.includes('[data-nq-caption]')&&/display\s*:\s*none/.test(r.body)),'board/role dialog rule kept');
});

function stubDoc(){
  class El{
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.style={};this.dataset={};this.className='';this.textContent='';this.parentNode=null;}
    setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
    appendChild(n){n.parentNode=this;this.children.push(n);return n;}append(...n){for(const c of n)this.appendChild(c);}
    replaceChildren(...n){this.children=[];this.append(...n);}remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
    addEventListener(){}focus(){}contains(n){return n===this||this.children.some(c=>c.contains(n));}
  }
  const body=new El('body'),head=new El('head');
  const all=n=>[n,...n.children.flatMap(all)];
  return {body,head,activeElement:null,createElement:t=>new El(t),find:()=>all(body).filter(n=>n.className==='nqDrum')};
}

test('NQV3M the rule keys on the drum panel only while it is open; the toast is not the dialog',()=>{
  const doc=stubDoc();
  const ui=createDrumUI({doc,lang:()=>'vi'});
  try{
    assert.equal(doc.find().length,0,'closed: no .nqDrum in the DOM');
    ui.menu();
    const open=doc.find();
    assert.equal(open.length,1);assert.equal(open[0].getAttribute('role'),'dialog','open panel matches '+KEY);
    ui.close();assert.equal(doc.find().length,0,'closed again: removed, the caption comes back');
    ui.toast('locked');
    const toast=doc.find();
    assert.equal(toast.length,1);assert.notEqual(toast[0].getAttribute('role'),'dialog','the short toast does not hide the caption');
  }finally{ui.dispose();}
});
