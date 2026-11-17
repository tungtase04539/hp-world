import {shuttleBagState} from '../../../js/shared/shuttle_skins.js';
export function extend(svc,app){
 svc.registerAction('bag',async(q,id)=>{
  const progress=await app.get('shuttle').progress(q,id);
  const items=Object.fromEntries((await q.query('SELECT item_id,quantity FROM life2_items WHERE account_id=$1',[id])).rows.map(row=>[row.item_id,Number(row.quantity)]));
  return {ok:true,progress,items,shuttles:shuttleBagState({progress,items})};
 });
}
