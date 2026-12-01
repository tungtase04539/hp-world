import {createV2Kit,fmtMoney,fmtSignedMoney,fmtDecimal,fmtTimer} from '../../ui/v2kit.js';

// Launcher glyphs belong to UI3; these D1 glyphs are used inside enabled views.
export const I1_PHONE_KIT_APPS=Object.freeze([
  ['jobs4','d1-app-viec-lam'],['shop4','d1-app-cua-hang'],['fleet','d1-app-doi-xe'],
  ['house','d1-home-pin'],['so','d1-app-so-hai-phong'],['album','d1-app-album'],
  ['rep','d1-app-danh-tieng'],['origin','d1-app-xuat-than'],['npc-contacts','d1-app-nguoi-quen'],
].map(([id,glyph])=>Object.freeze({id,glyph})));

const styles=new WeakMap();
const phoneCss=new URL('../../../css/v2/i1_phone.css',import.meta.url).href;

export const phoneMoneyText=value=>String(value).replace(/(\d) (?=đ(?:\s|[.,/]|$))/g,'$1\u00a0');
function moneyText(root){
  for(const node of root.childNodes){
    if(node.nodeType===3)node.textContent=phoneMoneyText(node.textContent);
    else moneyText(node);
  }
  return root;
}

/** A lease over the actual G14 kit. Neither rules nor formatting are copied. */
export function createI1PhoneKit({enabled=false,doc=globalThis.document,tables={},lang='vi',tier=2}={}){
  if(!enabled)return Object.freeze({enabled:false,dispose(){}});
  const kit=createV2Kit({doc,tables,lang,tier});
  let style=styles.get(doc),disposed=false;
  if(!style){
    const inherited=doc.querySelector('link[data-v2kit]'),base=kit.ensureCss();
    const previous=doc.querySelector('link[data-i1-phone]');
    const link=previous??doc.createElement('link');
    if(!previous){link.rel='stylesheet';link.href=phoneCss;link.dataset.i1Phone='';doc.head.append(link);}
    style={count:0,base:inherited?null:base,link:previous?null:link};styles.set(doc,style);
  }
  style.count++;
  return Object.freeze({enabled:true,kit,
    render:(name,props={})=>moneyText(kit.render[name](props)),
    update:(root,props)=>{kit.update(root,props);return moneyText(root);},glyph:kit.glyph,
    money:value=>phoneMoneyText(fmtMoney(value,lang)),signed:value=>{const result=fmtSignedMoney(value,lang);return Object.freeze({...result,text:phoneMoneyText(result.text)});},
    decimal:(value,digits=2)=>fmtDecimal(value,digits,lang),timer:value=>fmtTimer(value,lang),
    dispose(){if(disposed)return;disposed=true;if(--style.count===0){style.base?.remove();style.link?.remove();styles.delete(doc);}},
  });
}
