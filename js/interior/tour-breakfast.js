import {readSoloFunds} from './solo-shop.js';
import {openPhone} from '../phone/registry.js';

// One consumed meal receipt, scoped to the account; retry never adds bag food.
export function mountTourBreakfast({host,game,room,getRoom=()=>room,online,account,call,button,update}){
 const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
 const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent('hp3d:'+name,{detail:{place:room.place.id,...detail}}));
 const key='hp3d.tour.breakfast.'+(account||'solo');
 button(host,tr('Cô Nụ · Tiếp tục trò chuyện','Auntie Nụ · Continue talking'),()=>openPhone('quests',{story:true}));
 let saved;try{saved=JSON.parse(localStorage.getItem(key));}catch{}saved??={requestId:crypto.randomUUID(),item:'food_banh_da_cua'};
 const persist=()=>localStorage.setItem(key,JSON.stringify(saved));persist();
 const me=()=>getRoom().people.find(p=>p.account_id===(online?account:'solo'));
 const sit=()=>{if(Math.hypot(me().x-7,me().z-8)>2.5)return game.ui.toast(tr('Đến cạnh ghế bàn bên trái.','Go beside the chair at the left table.'));saved.seated=true;game.tourInteriorSeated=true;me().seated=true;update();persist();emit('interior:sat');};
 game.interior.tourSit=sit;
 if(game.tourInteriorSeated){me().seated=true;update();}
 button(host,tr('Ngồi vào ghế','Sit at a chair'),sit);
 button(host,tr('Đứng dậy','Stand up'),()=>{game.tourInteriorSeated=false;me().seated=false;update();});
 for(const [item,vi,en] of [['food_banh_da_cua','Bánh đa cua','Bánh đa cua'],['food_banh_mi_cay','Bánh mì que','Bánh mì que']])button(host,tr(vi,en),()=>{if(saved.eaten)return;saved.item=item;persist();game.tourMeal=item;game.ui.toast(tr('Đã gọi món.','Order placed.'));});
 const eat=button(host,tr('Ăn tại bàn','Eat at the table'),async()=>{if(!game.tourInteriorSeated)return game.ui.toast(tr('Ngồi vào ghế trước nhé.','Sit down first.'));saved.item=game.tourMeal||saved.item;eat.disabled=true;await new Promise(r=>setTimeout(r,8000));if(!game.interior.active)return;saved.eaten=true;persist();emit('food:eaten');eat.disabled=false;});
 button(host,tr('Trả tiền ở quầy','Pay at the counter'),async()=>{if(!saved.eaten)return game.ui.toast(tr('Ăn xong rồi trả ở quầy nhé.','Finish eating, then pay at the counter.'));if(me().z>4)return game.ui.toast(tr('Đến quầy phía trước.','Go to the counter at the front.'));let result;
  if(online)result=await call({action:'tour_meal',item:saved.item,requestId:saved.requestId});
  else{const funds=readSoloFunds();funds.tourBreakfast??={};result=funds.tourBreakfast.receipt;if(!result){const price=saved.item==='food_banh_da_cua'?4500:2500,invited=funds.balance<price;if(!invited)funds.balance-=price;result={price:invited?0:price,invited};funds.tourBreakfast.receipt=result;localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(funds));}}
  saved.paid=true;persist();if(result.invited)game.ui.toast(tr('Thiếu à? Lần này cô mời, lần sau trả.',"Short? This one's on me. Pay me next time."));emit('wallet:paid',{price:result.price,invited:result.invited});
 });
}
