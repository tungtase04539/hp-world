// Small HUD affordance. The host supplies actions; no tank or wallet authority.
export function mountFuelChip(host,ports={}){
 const doc=host?.ownerDocument;if(!doc?.createElement)throw new TypeError('fuel_chip_host_required');
 const root=doc.createElement('section'),label=doc.createElement('span'),status=doc.createElement('span');
 const refill=doc.createElement('button'),repair=doc.createElement('button');
 root.className='u3-chip-row';root.setAttribute('aria-label','Nhiên liệu và tình trạng xe');
 root.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;border-radius:var(--radius-card,16px);background:var(--glass-solid);color:var(--ink);border:1px solid var(--line);max-width:100%;box-sizing:border-box';
 label.className='u3-chip';label.style.cssText='white-space:normal;height:auto;min-height:32px;max-width:100%;line-height:1.5;padding:6px 0;background:none;border:0;box-shadow:none;padding-left:0';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 status.style.cssText='flex-basis:100%;font-size:14px;color:var(--ink-2);padding-left:0';const setStatus=(text,bad)=>{status.textContent=text;status.style.color=bad?'var(--alert)':'var(--ink-2)';status.style.fontWeight=bad?'600':'400';};
 for(const button of [refill,repair]){button.type='button';button.className='u3-button u3-button-secondary';button.style.cssText='min-width:48px;min-height:48px;padding-left:0';}
 root.append(label,status,refill,repair);host.append(root);
 let state={},disposed=false,busy=false;
 const en=()=>state.lang==='en'||ports.lang==='en';
 function render(){
  const eng=en(),v=state.vehicle??state,range=v.range??state.effects??state;
  const fuel=Number.isFinite(v.fuel)?Math.max(0,v.fuel).toFixed(1):'—',condition=Number.isFinite(v.condition)?Math.max(0,v.condition):'—';
  const word=range.stalled?(eng?'Stalled':'Chết máy'):range.weak?(eng?'Weak':'Yếu'):(eng?'Normal':'Bình thường');
  const bad=Boolean(range.stalled||range.weak),empty=v.fuel===0?' · '+(eng?'Empty':'Hết nhiên liệu'):'';
  label.textContent=`${eng?'Fuel':'Nhiên liệu'} ${fuel} km · ${eng?'Condition':'Tình trạng'} ${condition}/100 · ${word}${empty}`;
  label.style.color=bad?'var(--alert)':'var(--ink)';label.style.fontWeight=bad?'700':'600';
  refill.textContent=eng?'Refill':'Đổ xăng';repair.textContent=eng?'Repair':'Sửa xe';
  refill.setAttribute('aria-label',eng?'Refill vehicle fuel':'Đổ xăng cho xe');repair.setAttribute('aria-label',eng?'Repair vehicle':'Sửa chữa xe');
  root.setAttribute('aria-label',eng?'Vehicle fuel and condition':'Nhiên liệu và tình trạng xe');
  refill.disabled=busy||typeof ports.onRefill!=='function';repair.disabled=busy||typeof ports.onRepair!=='function';
  root.setAttribute('aria-busy',String(busy));
 }
 const action=callback=>async()=>{
  if(disposed||busy||typeof callback!=='function')return;
  busy=true;setStatus(en()?'Working…':'Đang xử lý…');render();
  try{
   const result=await callback();if(disposed)return;
   if(result?.ok===false)setStatus(result.code==='insufficient_funds'?(en()?'Insufficient funds':'Không đủ tiền'):(en()?'Unable to complete. Retry.':'Chưa thực hiện được. Thử lại.'),true);else setStatus(en()?'Done':'Đã xong');
  }catch{if(!disposed)setStatus(en()?'Connection failed. Retry.':'Mất kết nối. Thử lại.',true);}
  finally{busy=false;if(!disposed)render();}
 };
 const fuelClick=action(ports.onRefill),repairClick=action(ports.onRepair);
 refill.addEventListener('click',fuelClick);repair.addEventListener('click',repairClick);
 const update=(next={})=>{
  if(disposed)return;
  state={...state,...next};
  if(!busy)setStatus('');
  render();
 };
 const dispose=()=>{if(disposed)return;disposed=true;refill.removeEventListener('click',fuelClick);repair.removeEventListener('click',repairClick);root.remove();};
 update(ports.state);return Object.freeze({update,dispose});
}
