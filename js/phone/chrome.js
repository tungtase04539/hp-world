import {icon} from '../ui3/icon.js';

// One owner per mount. Invalidating it makes late async app callbacks harmless.
export function createShellScope({header,tabs,back},isCurrent=()=>true) {
  let live=true;
  const apply=(fn,value)=>{if(live&&isCurrent())fn(value);};
  return {
    api:Object.freeze({
      setHeader:value=>apply(header,value||{}),
      setAction:value=>apply(header,{action:value}),
      setTabs:value=>apply(tabs,value),
      setBackHandler:value=>apply(back,value),
    }),
    dispose(){live=false;},
  };
}

export function renderPhoneTabs(host,config,panel) {
  host.replaceChildren();host.hidden=!config?.tabs?.length;
  panel.removeAttribute('aria-labelledby');
  if(host.hidden){panel.removeAttribute('role');return;}
  host.setAttribute('aria-label',config.label||'Tabs');
  panel.setAttribute('role','tabpanel');
  const buttons=config.tabs.map((tab,index)=>{
    const button=document.createElement('button');button.type='button';
    button.id=`phone-tab-${index}`;button.setAttribute('role','tab');
    button.setAttribute('aria-controls',panel.id);
    const selected=tab.id===(config.active??config.tabs[0].id);
    button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
    button.textContent=tab.label;
    if(tab.count>0){const count=document.createElement('b');count.textContent=String(tab.count);button.append(count);}
    if(selected)panel.setAttribute('aria-labelledby',button.id);
    button.onclick=()=>config.onChange?.(tab.id);
    button.onkeydown=e=>{
      const next=e.key==='ArrowRight'?(index+1)%buttons.length:e.key==='ArrowLeft'?(index+buttons.length-1)%buttons.length:e.key==='Home'?0:e.key==='End'?buttons.length-1:null;
      if(next===null)return;e.preventDefault();e.stopPropagation();
      config.onChange?.(config.tabs[next].id);
      host.querySelectorAll('[role=tab]')[next]?.focus();
    };
    host.append(button);return button;
  });
}

export function renderHeaderAction(button,action) {
  button.replaceChildren();button.hidden=!action;
  button.onclick=action?.onClick||null;
  if(!action)return;
  button.setAttribute('aria-label',action.label);
  if(action.icon)button.append(icon(action.icon,{size:18}));
  const text=document.createElement('span');text.textContent=action.label;button.append(text);
}
