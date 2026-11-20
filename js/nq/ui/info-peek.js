// NQHUD2: passive, bounded information; borrowing no live nodes and taking no focus.
import {setUiText,uiJoin} from '../../shared/ui_text.js';
export function createInfoPeekState({now=Date.now,duration=4000}={}){
  let signature=null,until=0,pending=false,hover=false;
  return {
    hover(value){hover=value;},
    close(){until=0;hover=false;},
    tick(value,{enabled=true,blocked=false}={}){
      const next=JSON.stringify(value);
      if(signature!==null&&signature!==next)pending=true;signature=next;
      if(!enabled){pending=false;until=0;return false;}
      if(blocked){until=0;hover=false;return false;}
      if(pending){pending=false;until=now()+duration;}
      return hover||now()<until;
    }
  };
}
export function createInfoPeek({doc,win,button,enabled,blocked,phase=()=>'',phaseText=()=>null,now=Date.now}){
  const state=createInfoPeekState({now}),root=doc.createElement('aside');root.dataset.nqInfoPeek='';root.hidden=true;root.setAttribute('role','status');root.setAttribute('aria-live','polite');doc.body.append(root);
  const sources=()=>['.u3-pc-money > span','#hud-objective .hud-objective-open > strong','#hud-objective .hud-objective-open > span:not(.lean-guide)'].map(s=>doc.querySelector(s)).filter(Boolean);
  let painted=null;
  const enter=e=>{if(e.pointerType!=='touch'&&win.matchMedia?.('(hover:hover) and (pointer:fine)').matches){state.hover(true);tick();}},leave=()=>{state.hover(false);tick();};
  button.addEventListener('pointerenter',enter);button.addEventListener('pointerleave',leave);
  function close(){state.close();root.hidden=true;button.setAttribute('aria-expanded','false');}
  function tick(){
    const nodes=sources(),values=[...nodes.map(n=>n.textContent),phase()],show=state.tick(values,{enabled:enabled(),blocked:blocked()});
    root.hidden=!show;button.setAttribute('aria-expanded',String(show));
    const signature=JSON.stringify(values);
    if(show&&signature!==painted){
      // Clone only already-rendered owner text, preserving its existing UiText provenance.
      root.replaceChildren(...nodes.map(n=>n.cloneNode?.(true)).filter(Boolean));
      const text=phaseText();if(text){const line=doc.createElement('span');setUiText(line,uiJoin([text]));root.append(line);}painted=signature;
    }
  }
  return {tick,close,dispose(){button.removeEventListener('pointerenter',enter);button.removeEventListener('pointerleave',leave);root.remove();}};
}
