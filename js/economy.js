import { createWalletApp } from './phone/wallet.js';
import { icon, openDialog } from './ui/port-kit.js';
import { lang } from './i18n.js';
export function initEconomy(game) {
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/economy.css';document.head.append(link);
  const button=document.createElement('button');button.type='button';button.className='pc-btn';button.id='btnWallet';
  button.append(icon('coin'),document.createTextNode('Ví / Wallet'));
  const opener=document.getElementById('btnWardrobe');
  if(opener)opener.after(button);else document.body.append(button);
  const modal=document.createElement('dialog');modal.className='pc-kit pc-dialog pc-wallet-fallback';modal.setAttribute('aria-label','Ví / Wallet');
  const close=document.createElement('button');close.type='button';close.className='pc-btn';close.textContent='Đóng / Close';modal.append(close);
  const container=document.createElement('div');modal.append(container);document.body.append(modal);
  const app=createWalletApp();
  close.onclick=()=>modal.close();modal.addEventListener('close',()=>app.unmount());
  button.onclick=()=>{game.releaseKeys?.();app.mount(container,{lang,net:game.net,game});openDialog(modal,button);};
  game.ui?.registerModal?.({blocking:true,isOpen:()=>modal.open,close:()=>modal.close()});
  const spawned=new Map();
  game.economyVehicle=(item,approved)=>{
    let v=spawned.get(item.id);
    if(!v){v=game.vehicleApi.spawnApproved(item.type);if(!v)return;spawned.set(item.id,v);}
    game.vehicleApi.cosmetic(v,approved.tier);
    // Rental appearance is removed at expiry; public street vehicles remain separate.
    if(v.economyTimer)clearTimeout(v.economyTimer);
    if(!approved.owned){const wait=Math.max(0,new Date(approved.rentUntil).getTime()-Date.now());v.economyTimer=setTimeout(()=>{if(game.pState.mounted===v)game.dismountNow?.();game.vehicleApi.remove(v);spawned.delete(item.id);},Math.min(wait,2147483647));}
  };
  // C2 may call registerWallet(registry.registerPhoneApp); fallback remains usable before D15 merges.
  return app;
}
