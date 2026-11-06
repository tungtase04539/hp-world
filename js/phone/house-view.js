// Original furniture geometry from Phone-House-Day; HTML owns every label.
const NS='http://www.w3.org/2000/svg';
const parts={
  home_chair:'<rect x="11" y="9" width="26" height="18" rx="3" fill="var(--teal)"/><rect x="8" y="25" width="32" height="9" rx="3" fill="var(--teal)"/><path d="M13 34v7M35 34v7"/>',
  home_sofa:'<rect x="7" y="14" width="34" height="11" rx="3" fill="var(--teal)"/><rect x="5" y="24" width="38" height="9" rx="3" fill="var(--teal)"/><path d="M10 33v6M38 33v6"/>',
  home_table:'<ellipse cx="24" cy="20" rx="17" ry="5" fill="var(--sun-soft)"/><path d="M13 23v14M35 23v14M24 25v14"/><ellipse cx="24" cy="15" rx="5" ry="2" fill="var(--card)"/>',
  home_plant:'<g fill="var(--green)"><ellipse cx="17" cy="20" rx="5" ry="11" transform="rotate(-26 17 20)"/><ellipse cx="31" cy="20" rx="5" ry="11" transform="rotate(26 31 20)"/><ellipse cx="24" cy="16" rx="5" ry="12"/></g><path d="M14 29h20l-3 12H17z" fill="var(--accent)"/>',
  home_rug:'<path d="m24 12 19 12-19 12L5 24z" fill="var(--sun)"/><path d="m24 17 11 7-11 7-11-7z" fill="var(--bg)"/><circle cx="24" cy="24" r="3" fill="var(--accent)"/>',
  home_shelf:'<rect x="11" y="7" width="26" height="34" rx="2" fill="var(--sun-soft)"/><path d="M11 18.5h26M11 30h26"/><g stroke="none"><path d="M14 10h4v8h-4z" fill="var(--accent)"/><path d="M19 11h4v7h-4z" fill="var(--sun)"/><path d="M15 21h4v9h-4z" fill="var(--teal)"/><path d="M28 22h5v8h-5z" fill="var(--green)"/></g>',
};
export function furnitureArt(item){
  const svg=document.createElementNS(NS,'svg');
  for(const [key,value]of Object.entries({viewBox:'0 0 48 48',width:56,height:56,fill:'none',stroke:'var(--ink)','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,String(value));
  svg.innerHTML=parts[item]||'<rect x="10" y="10" width="28" height="28" rx="3" fill="var(--card)"/>';return svg;
}
export function roomArt(layout){
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 358 168');svg.setAttribute('aria-hidden','true');svg.classList.add('a4-house-room-art');
  svg.innerHTML='<g stroke="var(--ink)" stroke-width="1.75" stroke-linejoin="round"><path d="m71 128 108-50V10L71 60Z" fill="var(--bg)"/><path d="m179 78 108 50V60L179 10Z" fill="var(--accent-soft)"/><path d="m179 78 108 50-108 50-108-50Z" fill="var(--sun-soft)"/><path d="m98 140.5 108-50m-81 62.5 108-50m-81 62.5 108-50" fill="none" stroke="var(--line)"/><path d="m211 93 33 15V78l-33-15Z" fill="var(--teal-soft)"/><path d="M227.5 100.5v-30M211 78l33 15" fill="none"/></g>';
  for(const placed of [...layout].sort((a,b)=>a.z+a.x-b.z-b.x)){
    const art=furnitureArt(placed.item),x=179+(placed.x-placed.z)*8,y=70+(placed.x+placed.z)*3.5;
    art.setAttribute('x',String(x-23));art.setAttribute('y',String(y-22));art.setAttribute('width','46');art.setAttribute('height','46');svg.append(art);
  }
  return svg;
}
