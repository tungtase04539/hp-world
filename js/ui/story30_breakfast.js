// Linh's invitation is a scene meal, with no wallet, inventory or job reward.
import * as THREE from 'three';
import {BENCHES,benchSeatWorld} from '../shared/benches.js';
import {sitAt,standUp,teaSeat} from './bench.js';
import {on} from '../gamehooks.js';
import {lang} from '../i18n.js';
export function breakfast(ctx,closed=()=>{},options=null){
  if(document.getElementById('story30-breakfast'))return;
  const i=BENCHES.findIndex(b=>b.id==='opera-tea'),table=BENCHES[i],pos=ctx.pState.pos;
  if(Math.hypot(pos.x-table.x,pos.z-table.z)>4){ctx.ui.toast(lang==='en'?'Come closer to the plastic stools beside Linh.':'Lại gần mấy ghế nhựa cạnh Linh nhé.');return;}
  const panel=document.createElement('section');panel.id='story30-breakfast';panel.className='pc-kit pc-panel dot3q-menu';
  const heading=document.createElement('h3');heading.id='story30-breakfast-title';heading.textContent=lang==='en'?'Breakfast with Linh':'Ăn sáng cùng Linh';panel.setAttribute('aria-labelledby',heading.id);panel.append(heading);
  const status=document.createElement('p');status.textContent=lang==='en'?'Linh is treating you. Pick a seat.':'Linh mời bữa đầu. Chọn ghế rồi gọi món nhé.';panel.append(status);
  const props=new THREE.Group();props.position.set(table.x,ctx.surfaceY(table.x,table.z)+.60,table.z);ctx.scene.add(props);
  const cream=new THREE.MeshStandardMaterial({color:0xf1e2be,roughness:.85}),brown=new THREE.MeshStandardMaterial({color:0x6a381d,roughness:.9});
  const geometries=[];
  const mesh=(geometry,material,x=0,y=0,z=0)=>{geometries.push(geometry);const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);props.add(m);return m;};
  mesh(new THREE.CylinderGeometry(.055,.045,.11,12),brown,.18,.055,.12);
  let busy=false,food=null,remaining=0,done=false;
  function button(text,run){const b=document.createElement('button');b.type='button';b.className='pc-btn';b.textContent=text;b.onclick=run;panel.append(b);return b;}
  const seats=button(lang==='en'?'Sit on a plastic stool':'Ngồi ghế nhựa',async()=>{
    if(busy)return;busy=true;
    try{let seated=false;for(let seat=0;seat<4&&!seated;seat++){const p=benchSeatWorld(i,seat);if(Math.hypot(ctx.pState.pos.x-p.x,ctx.pState.pos.z-p.z)<=2.5){seated=await sitAt(ctx,i,seat);if(seated){const opposite=benchSeatWorld(i,3-seat);ctx.npc4?.seatNamed('linh_sang',teaSeat(i,3-seat,ctx.surfaceY(opposite.x,opposite.z)));}}}if(seated){ctx.resident?.signal('life:cafe-seated');status.textContent=lang==='en'?'What would you like?':'Ăn gì nhỉ?';}else{status.textContent=lang==='en'?'Come a little closer to a free stool.':'Lại gần một chiếc ghế trống nhé.';options?.failed?.();}}finally{busy=false;}
  });seats.dataset.storyMeal='sit';
  function serve(kind){
    if(!ctx.pState.sit||remaining>0)return;
    if(food){props.remove(food);food=null;}
    food=kind==='soup'?mesh(new THREE.CylinderGeometry(.13,.08,.075,16),cream,0,.04,-.06):mesh(new THREE.CapsuleGeometry(.032,.22,3,8),cream,0,.05,-.06);
    if(kind==='bread')food.rotation.z=Math.PI/2;
    remaining=8;done=false;status.textContent=lang==='en'?'Eat slowly. Your coffee is on the table.':'Ăn thong thả thôi. Cà phê để trên bàn đấy.';
  }
  if(!options){
    button(lang==='en'?'Order bánh đa cua':'Gọi bánh đa cua',()=>serve('soup')).dataset.storyMeal='soup';
    button(lang==='en'?'Order spicy breadsticks':'Gọi bánh mì que cay',()=>serve('bread')).dataset.storyMeal='bread';
  }else if(!options.seatOnly){button(lang==='en'?'Eat':'Ăn',()=>serve(options.food==='food_banhmi'?'bread':'soup')).dataset.storyMeal='eat';}
  const stop=on('frame',dt=>{
    if(!ctx.pState.sit)ctx.npc4?.seatNamed('linh_sang',null);
    if(remaining<=0)return;
    if(!ctx.pState.sit||Math.hypot(ctx.pState.pos.x-table.x,ctx.pState.pos.z-table.z)>3){remaining=0;status.textContent=lang==='en'?'Sit down when you’re ready.':'Lúc nào ăn thì ngồi lại nhé.';return;}
    remaining=Math.max(0,remaining-dt);if(food)food.scale.y=Math.max(.1,remaining/8);
    if(!remaining&&!done){done=true;ctx.completeFood?.();ctx.resident?.signal('food:eaten');status.textContent=lang==='en'?'Finished. Stay for a coffee or take a photo.':'Xong bữa rồi. Ngồi uống cà phê hoặc chụp một tấm nhé.';}
  });
  button(lang==='en'?'Stand up':'Đứng dậy',()=>{standUp(ctx);ctx.npc4?.seatNamed('linh_sang',null);});
  const cleanup=()=>{stop();ctx.npc4?.seatNamed('linh_sang',null);document.removeEventListener('keydown',escape);ctx.scene.remove(props);for(const g of geometries)g.dispose();cream.dispose();brown.dispose();panel.remove();closed();};
  const escape=e=>{if(e.key==='Escape')cleanup();};document.addEventListener('keydown',escape);
  button(lang==='en'?'Back to the conversation':'Quay lại chuyện',cleanup);
  document.body.append(panel);
  return cleanup;
}
