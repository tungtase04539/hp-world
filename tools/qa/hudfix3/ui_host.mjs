import vm from 'node:vm';
import {source} from './source.mjs';
import {makeDocument} from '../../../tests/net/dom_stub.mjs';
import * as uiText from '../../../js/shared/ui_text.js';
import copy from '../../../content/nq/calm_hud2.json' with {type:'json'};
export function evaluate(file,names,context={}){
  const scope=vm.createContext({queueMicrotask,performance,console,...context});
  vm.runInContext(source(file).replace(/^import .*;[^\n]*\n/gm,'').replace(/export /g,'')+';globalThis.api={'+names.join(',')+'};',scope);
  return scope.api;
}
export function host(){
  const doc=makeDocument(),create=doc.createElement;
  doc.createElement=tag=>{
    const node=create(tag),matches=node.matches.bind(node);
    node.matches=selector=>selector.split(',').some(s=>{
      if(s==='dialog[open]')return node.tagName==='DIALOG'&&node.open;
      if(s==='#phone:not([hidden])')return node.id==='phone'&&!node.hidden;
      if(s==='.voicePanel:not([hidden])')return node.classList.contains('voicePanel')&&!node.hidden;
      if(s==='#chatBox.open')return node.id==='chatBox'&&node.classList.contains('open');
      return matches(s);
    });
    node.cloneNode=deep=>{const next=doc.createElement(tag);next.className=node.className;next.textContent=node._text;next.hidden=node.hidden;if(deep)next.append(...node.children.map(c=>c.cloneNode(true)));return next;};
    node.click=()=>node.onclick?.();return node;
  };
  doc.querySelectorAll=selector=>doc.body.querySelectorAll(selector);
  let time=0,serial=0;const timers=new Map();
  const later=(fn,ms)=>{timers.set(++serial,{fn,at:time+ms});return serial;},cancel=id=>timers.delete(id);
  const advance=ms=>{const end=time+ms;for(let i=0;i<10000;i++){const first=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!first||first[1].at>end)break;time=first[1].at;timers.delete(first[0]);first[1].fn();}time=end;};
  const scheduler=evaluate('js/ui/notice-state.js',['createNoticeScheduler']);
  const centerModule=evaluate('js/ui/notice-center.js',['createNoticeCenter','noticesBlocked'],{...scheduler,...uiText,copy,lang:'vi',icon:()=>doc.createElement('svg'),setTimeout:later,clearTimeout:cancel});
  const shown=[],center=centerModule.createNoticeCenter({doc,win:{},now:()=>time,later,cancel,onShow:(row,node)=>shown.push({source:row.source,node})});
  const kit=evaluate('js/ui/port-kit.js',['toast'],{document:doc,ui3Icon:()=>doc.createElement('svg'),noticeCenter:()=>center,setTimeout:later,clearTimeout:cancel,performance:{now:()=>time}});
  const root=doc.createElement('section');doc.body.append(root);
  return {doc,root,center,kit,advance,shown,timers,noticesBlocked:centerModule.noticesBlocked,evaluate:(file,names,extra)=>evaluate(file,names,{document:doc,window:new EventTarget(),CustomEvent,t:key=>key,onLangChange(){},noticeCenter:()=>center,...extra})};
}
