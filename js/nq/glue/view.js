import {contentText, setUiText, uiFormat} from '../../shared/ui_text.js';
import {badgeCanvas} from '../visit/badge.js';

export function createNqView({doc, content, captions, lang, onRole, onUniform, onTasks}) {
  const bindings = [];
  let overlay = null, subtitle = null, controls = null, duty = null;
  const listen = (node,type,fn) => { node.addEventListener(type,fn); bindings.push(()=>node.removeEventListener(type,fn)); };
  function node(tag, parent) { const result=doc.createElement(tag); parent?.append(result); return result; }
  function label(tag, parent, text) { const result=node(tag,parent); setUiText(result,text); return result; }
  function close() { overlay?.remove(); overlay=null; }
  function dialog(title) {
    close(); overlay=node('section',doc.body); overlay.className='u3-card'; overlay.dataset.nqReader='1';
    overlay.setAttribute('role','dialog'); overlay.setAttribute('aria-modal','true');
    Object.assign(overlay.style,{position:'fixed',zIndex:'1450',left:'50%',top:'15%',transform:'translateX(-50%)',width:'min(600px, calc(100vw - 32px))',maxHeight:'70vh',overflow:'auto',padding:'20px',background:'var(--glass-solid, #17242d)',color:'var(--ink, #f4f0e8)',borderRadius:'16px'});
    label('h2',overlay,title);
    const button=label('button',overlay,contentText(content,'close',lang())); button.type='button'; button.className='u3-button';
    button.onclick=close;
    return overlay;
  }
  function reader(entries) {
    const root=dialog(contentText(content,'visit',lang()));
    for (const text of entries.flatMap(entry=>[entry.text,entry.sourceLine])) { const item=node('p',root);setUiText(item,text); }
  }
  function badge(year) {
    const root=dialog(contentText(content,'badge',lang()));
    root.append(badgeCanvas({document:doc,year,lang:lang()}));
  }
  function update(state, audible) {
    const rows=captions.ceremony[state.phase];
    if (!audible || !rows?.length) { subtitle?.remove();subtitle=null;return; }
    if (!subtitle) {
      subtitle=node('p',doc.body);subtitle.dataset.nqCaption='1';subtitle.setAttribute('aria-live','polite');
      Object.assign(subtitle.style,{position:'fixed',zIndex:'1300',bottom:'100px',left:'max(10%,168px)',right:'10%',textAlign:'center',padding:'12px',background:'#17242de8',color:'#fffdf5',borderRadius:'12px',pointerEvents:'none'});
    }
    const index=Math.min(rows.length-1,Math.floor(state.tPhase*rows.length));
    setUiText(subtitle,contentText(captions,['ceremony',state.phase,index],lang()));
  }
  function showControls(on) {
    if (!on) { controls?.remove();controls=null;return; }
    if (controls) return;
    controls=node('div',doc.body);controls.dataset.nqControls='1';
    Object.assign(controls.style,{position:'fixed',top:'80px',right:'12px',display:'flex',gap:'8px',zIndex:'900'});
    for (const [key,fn] of [['role',onRole],['tasks',onTasks],['uniform',onUniform]]) {
      const button=label('button',controls,contentText(content,key,lang()));button.type='button';button.className='nq-chip';button.onclick=fn;
    }
  }
  function activities(roles, ids, progress, classroom) {
    const root=dialog(contentText(content,'tasks',lang()));
    for (const id of ids) {
      label('h3',root,contentText(roles,['activities',id,'title'],lang()));
      label('p',root,contentText(roles,['activities',id,'hint'],lang()));
      if (progress.done.includes(id)) label('small',root,contentText(content,'done',lang()));
    }
    const index=classroom.seats.findIndex(seat=>seat.id===progress.assignedSeat);
    if(index>=0) label('p',root,uiFormat(contentText(content,'seat',lang()),{seat:contentText(classroom,['seats',index,'id'],lang())}));
  }
  function dutyProgress(seconds) {
    if (seconds === null) { duty?.remove();duty=null;return; }
    if (!duty) { duty=node('p',doc.body);duty.dataset.nqDuty='1';Object.assign(duty.style,{position:'fixed',zIndex:'1300',bottom:'160px',left:'10%',background:'#17242d',color:'#fffdf5',padding:'12px'}); }
    setUiText(duty,uiFormat(contentText(content,'duty',lang()),{seconds:Math.min(3,Math.floor(seconds))}));
  }
  listen(doc,'keydown',event=>{if(event.key==='Escape')close();});
  return {reader,badge,activities,update,showControls,dutyProgress,close,dispose(){close();subtitle?.remove();controls?.remove();duty?.remove();for(const off of bindings.splice(0))off();}};
}
