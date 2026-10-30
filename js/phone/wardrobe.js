import {openWardrobe,closeWardrobe} from '../ui/wardrobe.js';
import {icon} from '../ui3/icon.js';

// Adopt the existing live body: the same handlers, entitlements and server
// authority serve the launcher and B. No copied catalogue or local purchases.
export function registerPhoneWardrobe(register) {
  let dispose=()=>{};
  register({id:'wardrobe',title:{vi:'Tủ đồ',en:'Wardrobe'},icon:'wardrobe',solo:true,
    mount(host,ctx){
      openWardrobe();const panel=document.getElementById('rpPanel');if(!panel)return;
      const marker=document.createComment('wardrobe return');panel.before(marker);host.append(panel);panel.setAttribute('role','group');
      const closeButton=panel.querySelector('#rpClose');if(closeButton){closeButton.replaceChildren(icon('close',{size:20}));closeButton.setAttribute('aria-label',ctx.lang==='en'?'Close':'Đóng');}
      const observer=new MutationObserver(()=>{if(panel.classList.contains('hidden'))ctx.openApp();});
      observer.observe(panel,{attributes:true,attributeFilter:['class']});
      dispose=()=>{observer.disconnect();closeWardrobe();panel.setAttribute('role','dialog');marker.replaceWith(panel);};
    },unmount(){dispose();dispose=()=>{};},
  });
}
