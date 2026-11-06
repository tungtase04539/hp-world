// Photo-mode owner mounts this control and calls unmount when closing the mode.
import { dayOfYear,monthDay } from './season.js';
export function mountSeasonChips(container,season) {
  const doc=container.ownerDocument,root=doc.createElement('div');root.setAttribute('role','group');root.setAttribute('aria-label','Xem trước mùa cây');
  root.style.cssText='display:flex;flex-wrap:wrap;gap:6px;max-width:100%;padding:8px;box-sizing:border-box;background:#20271f;color:#f1eee4;border-radius:16px;font:14px system-ui';
  const buttons=[];
  for(const [value,label] of [['today','Hôm nay'],['xuan','Xuân'],['ha','Hạ – phượng'],['thu','Thu'],['dong','Đông – bàng đỏ'],['tet','Tết']]) {
    const b=doc.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:36px;padding:6px 10px;border:1px solid #8f9b7a;border-radius:18px;background:#35412b;color:#f1eee4;font:inherit';b.onclick=()=>{season.setPreview(value);sync();};root.appendChild(b);buttons.push([value,b]);
  }
  const label=doc.createElement('label');label.style.cssText='display:flex;align-items:center;gap:8px;width:100%';
  const output=doc.createElement('span'),range=doc.createElement('input');range.type='range';range.min='1';range.max='365';range.step='1';range.setAttribute('aria-label','Ngày xem trước');range.style.cssText='flex:1;min-width:100px;min-height:36px';
  label.append(output,range);root.appendChild(label);container.appendChild(root);
  function sync(){range.value=String(dayOfYear(season.dateKey().slice(5)));output.textContent=season.dateKey().slice(5).split('-').reverse().join('/');for(const [v,b] of buttons)b.setAttribute('aria-pressed',String((season.preview||'today')===v));}
  range.oninput=()=>{season.setPreview(monthDay(+range.value));sync();};const off=season.onChange(sync);sync();
  return {element:root,unmount(){off();root.remove();season.setPreview(null);}};
}
