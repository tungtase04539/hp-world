import fs from 'node:fs';
const design='C:/Users/Admin/hp-world-work/design/act-compact-canvas/act';
const sources=Object.fromEntries(['Fishing','PhoneFishing','Kite','Checkin'].map(n=>[n,fs.readFileSync(`${design}/${n}.dc.html`,'utf8')]));

// QA only: evaluate the original design's ordinary JS and bind its static DOM.
// This renderer never ships in, or modifies, the game.
export async function reference(page,{name,base,out,width,height,templates=sources,scenario='idle'}){
  await page.setViewportSize({width,height});
  await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${base}/"><link rel="stylesheet" href="css/ui3/fonts.css"><style>@font-face{font-family:'Noto Serif TC';src:url('assets/fonts/noto-serif-tc-chess-900.woff2');font-weight:900}body{margin:0}</style></head><body></body></html>`);
  await page.evaluate(({sources,name,scenario})=>{
    class Logic{constructor(props){this.props=props;this.state={};}setState(patch){Object.assign(this.state,patch);}}
    function component(name,props={}){
      const source=sources[name],script=source.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
      const Component=new Function('DCLogic',script+';return Component;')(Logic),instance=new Component(props);
      if(name.includes('Fishing'))Object.assign(instance.state,{mode:scenario,now:1000,at:100,biteAt:3000,reel:.45,caught:scenario==='caught'?{name:'Cá trắm',weight:'1,8 kg'}:null});
      const values=instance.renderVals();
      const template=document.createElement('template');template.innerHTML=source.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
      const value=(expr,scope)=>expr==='true'?true:expr==='false'?false:expr.split('.').reduce((o,k)=>o?.[k],scope);
      const interpolate=(text,scope)=>text.replace(/{{([^}]+)}}/g,(_,expr)=>value(expr.trim(),scope)??'');
      function bind(node,scope){
        if(node.nodeType===3){node.textContent=interpolate(node.textContent,scope);return;}
        if(node.nodeType!==1)return;
        if(node.tagName==='HELMET'){
          for(const style of node.querySelectorAll('style'))document.head.append(style.cloneNode(true));node.remove();return;
        }
        if(node.tagName==='SC-IF'){
          const expr=node.getAttribute('value').match(/{{([^}]+)}}/)[1];
          if(value(expr,scope)){const children=[...node.childNodes];for(const child of children)bind(child,scope);node.replaceWith(...children);}else node.remove();return;
        }
        if(node.tagName==='SC-FOR'){
          const list=value(node.getAttribute('list').match(/{{([^}]+)}}/)[1],scope)||[],as=node.getAttribute('as'),items=[];
          for(const item of list)for(const child of [...node.childNodes]){const clone=child.cloneNode(true);bind(clone,{...scope,[as]:item});items.push(clone);}node.replaceWith(...items);return;
        }
        if(node.tagName==='DC-IMPORT'){
          const props={};for(const a of node.attributes)if(a.name!=='name'){const key=a.name.replace(/-([a-z])/g,(_,v)=>v.toUpperCase());const exact=a.value.match(/^{{([^}]+)}}$/);props[key]=exact?value(exact[1],scope):a.value;}
          node.replaceWith(component(node.getAttribute('name'),props));return;
        }
        for(const attr of [...node.attributes]){if(attr.name.startsWith('on'))node.removeAttribute(attr.name);else node.setAttribute(attr.name,interpolate(attr.value,scope));}
        for(const child of [...node.childNodes])bind(child,scope);
      }
      for(const child of [...template.content.childNodes])bind(child,values);return template.content;
    }
    document.body.append(component(name));
  },{sources:templates,name,scenario});
  await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out,scale:'css'});
}
