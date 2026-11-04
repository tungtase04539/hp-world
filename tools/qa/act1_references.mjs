import fs from 'node:fs';
import path from 'node:path';
import {game,OUT,save,health} from './act1_common.mjs';
const design='C:/Users/Admin/hp-world-work/design';
const references=[
  ['chess','activities3d/_canvas/P2-CoVua.dc.html'],
  ['kite','activities3d/_canvas/P6b-HudThaDieu.dc.html'],
  ['coach-day','ui3-canvas/project/HUD-Lean-Portrait-Day.dc.html'],
  ['coach-night','ui3-canvas/project/HUD-Lean-Portrait-Night.dc.html'],
];
let g;const rows=[];
try{
  g=await game('pc',10);
  for(const [name,relative]of references){
    await g.pg.setViewportSize(name.startsWith('coach')?{width:390,height:844}:{width:1400,height:1000});
    const source=path.join(design,relative),html=fs.readFileSync(source,'utf8')
      .replace(/<script src="\.\/support\.js"><\/script>/,'')
      .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]+>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">')
      .replace(/\bsrc=/g,'data-reference-src=').replace(/\bd="\{\{routeD\}\}"/g,'data-reference-d="{{routeD}}"');
    await g.pg.route('**/__act1_reference/'+name,route=>route.fulfill({status:200,contentType:'text/html',body:html}));
    await g.pg.goto('http://127.0.0.1:18280/__act1_reference/'+name,{waitUntil:'networkidle'});
    const rendered=await g.pg.evaluate(()=>{
      const script=document.querySelector('[data-dc-script]'),Logic=Function('DCLogic',script.textContent+';return Component;')(class {}),logic=new Logic();
      logic.props=Object.fromEntries(Object.entries(JSON.parse(script.dataset.props||'{}')).filter(([k])=>k!=='$preview').map(([k,v])=>[k,v.default]));logic.state={};
      const values=logic.renderVals(),value=(s,scope)=>{try{return Function(...Object.keys(scope),'return ('+s+');')(...Object.values(scope));}catch{return '';}};
      const fill=(s,scope)=>s.replace(/\{\{(.*?)\}\}/g,(_,e)=>String(value(e,scope)??''));
      function render(node,scope){
        for(const child of [...node.childNodes]){
          if(child.nodeType===3){child.textContent=fill(child.textContent,scope);continue;}if(child.nodeType!==1)continue;
          if(child.tagName==='SC-FOR'){
            const list=value(child.getAttribute('list').replace(/^\{\{|\}\}$/g,''),scope)||[],alias=child.getAttribute('as');
            for(const entry of list){const fragment=document.createElement('span');fragment.style.display='contents';fragment.innerHTML=child.innerHTML;render(fragment,{...scope,[alias]:entry});child.before(fragment);}child.remove();continue;
          }
          if(child.tagName==='SC-IF'){if(!value(child.getAttribute('value').replace(/^\{\{|\}\}$/g,''),scope)){child.remove();continue;}child.style.display='contents';}
          for(const attr of [...child.attributes])if(attr.value.includes('{{'))child.setAttribute(attr.name,fill(attr.value,scope));render(child,scope);
        }
      }
      render(document.querySelector('x-dc'),values);
      // Canvas blob backgrounds are absent from the exported reference bundle.
      // Keep the authored HUD geometry and hide unavailable bitmap placeholders.
      const missing=[...document.querySelectorAll('img')].map(n=>n.dataset.referenceSrc);for(const n of document.querySelectorAll('img'))n.style.visibility='hidden';
      return {missing};
    });
    if(name==='chess'||name==='kite'){
      const file=path.join(design,'activities3d/_check',name==='chess'?'chess.png':'kites.png'),bytes=fs.readFileSync(file).toString('base64');
      await g.pg.evaluate(bytes=>{document.body.innerHTML='<img alt="Authored design assets" src="data:image/png;base64,'+bytes+'" style="display:block;max-width:100%">';},bytes);
    }
    await g.pg.evaluate(()=>document.fonts.ready);
    const file=path.join(OUT,'raw','reference-'+name+'.png');await g.pg.screenshot({path:file,fullPage:true});
    rows.push({name,source,file,...rendered,note:name==='chess'||name==='kite'?'Authored reference asset sheet, rendered in the same locked RTX Chrome.':'Authored canvas HUD evaluated with default props; missing exported bitmap background hidden; bundled project fonts. Compare HUD geometry only.'});
  }
  save(path.join(OUT,'evidence/references.json'),{...health(g),rows});
}finally{if(g)await g.close();}
