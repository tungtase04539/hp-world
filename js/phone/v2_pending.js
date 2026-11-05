import {V2_APPS} from './v2_apps.js';

// G0b registers local placeholders. Feature owners replace the same IDs when
// their modules land; opening a pending app never requests a missing module.
export function registerV2PhoneApps(register){
  const off=V2_APPS.map((row,index)=>register({
    id:row.id,title:row.title,icon:row.icon,tint:row.accent,solo:row.soloOk,order:30+index,
    mount(host,ctx){
      const message=host.ownerDocument.createElement('p');
      message.className='phoneMuted';
      message.textContent=ctx.lang==='en'?'This activity is being prepared. Come back soon.':'Hoạt động đang được chuẩn bị. Bạn ghé lại sau nhé.';
      host.replaceChildren(message);
    },
  }));
  return ()=>{for(const remove of off)remove();};
}
