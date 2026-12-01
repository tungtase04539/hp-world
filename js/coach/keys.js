// Explicit semantic keys win; IDs provide stable coverage for legacy controls.
export const CONTROL_KEYS={phoneLauncher:'hud.phone',phoneBack:'phone.back',phoneClose:'phone.close',map2Search:'map.search',map2Locate:'map.locate',map2LayerButton:'map.layers',map2Zoom:'map.zoom',map2Expand:'map.expand',hudRestore:'hud.restore','hud-restore':'hud.restore',demoFeedbackButton:'hud.feedback',btnQuest3:'quest.menu',btnChat:'social.chat',minimap:'hud.minimap',touchRun:'touch.sprint',touchInteract:'touch.interact'};
export function installCoachKeys(doc=document) {
  function scan(root){
    const nodes=[...(root.matches?.('button,input,select,summary,[role="button"]')?[root]:[]),...(root.querySelectorAll?.('button,input,select,summary,[role="button"]')||[])];
    for(const el of nodes){if(el.dataset.coach)continue;if(el.id)el.dataset.coach=CONTROL_KEYS[el.id]||'control.'+el.id;else if(el.dataset.mode)el.dataset.coach='map.mode.'+el.dataset.mode;else {const scope=el.closest('[id]')||doc.body,path=[];let node=el;while(node&&node!==scope){const peers=[...(node.parentElement?.children||[])].filter(n=>n.tagName===node.tagName);path.unshift(node.tagName.toLowerCase()+'.'+peers.indexOf(node));node=node.parentElement;}el.dataset.coach='control.'+(scope.id||'page')+'.'+path.join('.');}}
  }
  scan(doc);const observer=new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)if(node.nodeType===1)scan(node);});observer.observe(doc.body,{subtree:true,childList:true});return ()=>observer.disconnect();
}
