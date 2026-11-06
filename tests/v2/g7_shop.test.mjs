import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mount} from '../../js/phone/house.js';
import {furnitureArt} from '../../js/phone/house-view.js';
import {init} from '../../js/v2/registry.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createMemorySoloStore,loadTables} from './harness.mjs';
const tables={...loadTables(),furniture:JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'))};
class Element{
  constructor(tag,doc){Object.assign(this,{tagName:tag,ownerDocument:doc,children:[],dataset:{},attributes:{},style:{},textContent:'',value:'',open:false});}
  append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
  replaceChildren(...children){this.children=[];this.append(...children);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
  set innerHTML(value){this.markup=value;}
}
const all=root=>[root,...root.children.flatMap(all)];
const classes=(root,cls)=>all(root).filter(e=>e.className?.split(' ').includes(cls));
function documentStub(){const doc={createElement:tag=>new Element(tag,doc),createElementNS:(_,tag)=>new Element(tag,doc)};return doc;}

test('G7FFU shop: 166 pictograms, all categories covered, legacy SVG strings preserved',()=>{
  const doc=documentStub(),icons=new Set();
  for(const item of tables.furniture.rows){
    const svg=furnitureArt(item,doc);assert.equal(svg.tagName,'svg');assert.equal(svg.attributes['aria-hidden'],'true');
    assert.doesNotMatch(svg.markup,/<(?:text|script|image|foreignObject)\b|\bhref\s*=/i);
    if(item.legacy)assert.equal(svg.markup,furnitureArt(item.id,doc).markup);
    else{assert.match(svg.markup,/<path\b/);icons.add(svg.markup);}
  }
  assert.ok(icons.size>tables.furniture.categories.length,'common items have their own silhouettes');
  const fallbacks=tables.furniture.categories.map(c=>furnitureArt({id:'future_item',category:c.id},doc).markup);
  assert.equal(new Set(fallbacks).size,tables.furniture.categories.length,'each category keeps its fallback');
  assert.notEqual(furnitureArt({id:'future_item',category:'unknown'},doc).markup,fallbacks[0]);
});

test('G7FFUFU shop: common chairs, beds, tables and lamps have recognisable item silhouettes',()=>{
  const doc=documentStub(),rows=new Map(tables.furniture.rows.map(item=>[item.id,item]));
  for(const category of ['ghe','giuong','ban','den']){
    const fallback=furnitureArt({id:'future_item',category},doc).markup;
    for(const item of tables.furniture.rows.filter(item=>item.category===category&&!item.legacy)){
      assert.notEqual(furnitureArt(item,doc).markup,fallback,item.id+' must show its item shape');
    }
  }
  for(const ids of [
    ['ghe_dau_do','ghe_dau_thap','ghe_nhua_tua_trang','ghe_go_tua_sang','sofa_2_kem','sofa_3_cham','ghe_banh','ghe_bang_go','ghe_luoi'],
    ['chieu_dem','giuong_sat_don','giuong_go_don','giuong_doi_go','giuong_tang','vong_xep'],
    ['ban_tra_kinh','ban_an_4_go','ban_an_6','ban_gap_inox','ban_thap_quan','ban_hoc','ban_trang_diem','ban_bar_cao'],
    ['den_ban','den_cay','den_tha_den','den_soi_dot','den_long_do','den_tuyp','den_ngu','den_day_nhay'],
  ]){
    const shapes=ids.map(id=>{assert.ok(rows.has(id),id);return furnitureArt(rows.get(id),doc).markup;});
    assert.equal(new Set(shapes).size,ids.length,ids.join(', '));
  }
  // Colour variants keep a shared silhouette; their separate swatches identify the finish.
  for(const [a,b] of [['ghe_dau_do','ghe_dau_xanh'],['sofa_2_kem','sofa_2_phuong'],['den_long_do','den_long_vang']]){
    assert.equal(furnitureArt(rows.get(a),doc).markup,furnitureArt(rows.get(b),doc).markup);
  }
});

test('G7FFU shop: one category expanded, toggle/filter/purchase rerender preserve selection and active-home badge',async t=>{
  const doc=documentStub();globalThis.document=doc;init({v2:{search:'?v2=1'}});
  const host=new Element('main',doc),store=createMemorySoloStore(),wallet=createSoloWallet({store,tables,now:()=>0});
  const dispose=mount(host,{store,wallet,tables,solo:true,now:()=>0},{page:'furniture'});t.after(dispose);await dispose.ready;
  let groups=classes(host,'g7-shop-category');assert.equal(groups.length,15);assert.equal(groups.filter(g=>g.open).length,1);
  assert.equal(all(host).filter(e=>e.tagName==='article').length,166);
  assert.equal(classes(host,'g7-active-home')[0].textContent,'Đang ở');
  assert.ok(!all(host).some(e=>e.tagName==='button'&&e.textContent==='Dọn vào'));
  assert.equal(classes(host,'g7-hold')[0].tagName,'p');assert.equal(classes(host,'g7-wallet')[0].tagName,'p');
  const second=groups[1];second.open=true;second.ontoggle();assert.equal(groups.filter(g=>g.open).length,1);assert.equal(groups[0].open,false);
  // A home action rebuilds the page, retaining the currently expanded shop group.
  await all(host).find(e=>e.tagName==='button'&&e.textContent.startsWith('Thuê · ')).onclick();
  groups=classes(host,'g7-shop-category');assert.equal(groups[1].open,true);
  const filter=all(host).find(e=>e.attributes['aria-label']==='Nhóm đồ');filter.value='giuong';filter.onchange();
  groups=classes(host,'g7-shop-category');assert.equal(groups.length,1);assert.equal(groups[0].open,true);
  const items=all(host).filter(e=>e.tagName==='article');assert.equal(items.length,tables.furniture.rows.filter(i=>i.category==='giuong').length);
  for(const item of items){
    assert.equal(all(item).filter(e=>e.tagName==='svg').length,1);assert.equal(classes(item,'g7-swatch').length,1);
    const row=tables.furniture.rows.find(row=>row.id===item.dataset.item);
    assert.equal(classes(item,'g7-swatch')[0].style.backgroundColor,tables.furniture.materials.colours[row.flags.colour??row.parts[0]?.c]??tables.furniture.materials.colours.paper);
    assert.ok(all(item).some(e=>e.tagName==='label'&&e.textContent==='Số lượng'&&e.children.some(c=>c.tagName==='input')));
  }
  const css=fs.readFileSync(new URL('../../css/home.css',import.meta.url),'utf8'),swatch=css.match(/\.g7-swatch\s*\{([^}]+)\}/)?.[1];
  assert.match(swatch,/(?:^|;)width:12px[;}]/);assert.match(swatch,/(?:^|;)height:12px[;}]/);
});

test('G7FFU disabled text palette exceeds WCAG 4.5:1 without opacity',()=>{
  const css=fs.readFileSync(new URL('../../css/home.css',import.meta.url),'utf8');
  const rule=css.match(/#phone \.g7-house button:disabled[^}]+\}/)?.[0];assert.ok(rule);
  const text=rule.match(/(?:^|[;{])color:(#[a-f0-9]{6})/i)?.[1],background=rule.match(/background:(#[a-f0-9]{6})/i)?.[1];assert.ok(text&&background);
  const luma=hex=>{const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
  const a=luma(text),b=luma(background),contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(contrast>=4.5,`contrast ${contrast}`);assert.match(rule,/opacity:1[;}]/);
});
