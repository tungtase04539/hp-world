await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {createPlaceCard}=await import('../js/ui/place_card.js');
const {setLang}=await import('../js/i18n.js');
const raw=JSON.parse(fs.readFileSync(new URL('../content/places/info.json',import.meta.url)));

test('the card uses category art and real fact rows, keeps the blocking modal and updates existing copy in both languages',()=>{
  const events=[];let modal;
  globalThis.document.documentElement={};globalThis.document.querySelectorAll=()=>[];
  const doc={activeElement:{tagName:'BUTTON',focus(){events.push('restore');}},createElement(tag){return {tagName:tag.toUpperCase(),children:[],attrs:{},open:false,append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;},focus(){events.push('focus');},remove(){}};}};doc.body=doc.createElement('body');
  const all=n=>[n,...n.children.flatMap(all)];
  const card=createPlaceCard({releaseKeys(){},ui:{registerModal(m){modal=m;return()=>{};}}},doc);
  try{
    for(const language of ['vi','en']){
      setLang(language);card.open('opera');const nodes=all(card.dialog),text=nodes.map(n=>n.textContent).filter(Boolean);
      assert.ok(nodes.some(n=>n.className==='place-card-badge'&&n.tagName==='CANVAS'));
      assert.equal(nodes.filter(n=>n.className==='place-card-fact-icon').length,raw.places.opera.facts.length);
      assert.ok(nodes.some(n=>n.className==='place-card-game'));
      for(const entry of [raw.places.opera.name,raw.places.opera.kind,raw.places.opera.what,...raw.places.opera.facts,raw.places.opera.game])assert.equal(text.filter(t=>t===entry[language]).length,1);
      assert.equal(card.dialog.lang,language);assert.equal(modal.blocking,true);assert.equal(modal.isOpen(),true);
    }
    card.close();assert.equal(modal.isOpen(),false);assert.equal(events.at(-1),'restore');
  }finally{card.dispose();setLang('vi');}
});

test('reader tokens override the inherited legacy dialog skin and provide a phone bottom sheet',()=>{
  const css=fs.readFileSync(new URL('../css/place_card.css',import.meta.url),'utf8');
  assert.match(css,/#placeCard\.place-card\{[^}]*background:var\(--card[^;]*!important/);
  assert.match(css,/border-radius:24px/);assert.match(css,/width:min\(440px/);
  assert.match(css,/800 28px\/32px "Baloo 2"/);assert.match(css,/width:48px;height:48px/);
  assert.match(css,/white-space:nowrap/);assert.match(css,/border-radius:28px 28px 0 0/);
  assert.match(css,/max-height:78dvh/);assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
