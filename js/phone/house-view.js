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
// Original category pictograms for D3's catalog (the attached data has no SVG files).
// Keep string IDs on the legacy artwork path; v2 passes the complete catalog row.
const categories={
  ghe:parts.home_chair,
  ban:parts.home_table,
  giuong:'<path d="M7 37V16m34 21V23M7 31h34M7 23h34v8H7z"/><rect x="10" y="18" width="10" height="5" rx="2" fill="var(--sun-soft)"/>',
  tu_ke:parts.home_shelf,
  bep:'<rect x="8" y="13" width="32" height="27" rx="3" fill="var(--sun-soft)"/><path d="M8 24h32M24 24v16M13 29h4m14 0h4"/><circle cx="17" cy="18" r="3"/><circle cx="31" cy="18" r="3"/>',
  tien_ich:'<rect x="9" y="10" width="30" height="24" rx="3" fill="var(--teal-soft)"/><path d="M17 41h14m-7-7v7m-4-22 6-5-2 8h5l-7 7 2-7h-4z"/>',
  den:'<path d="m15 9-6 19h30L33 9z" fill="var(--sun-soft)"/><path d="M24 28v12m-9 1h18m1-13v6"/>',
  cay:parts.home_plant,
  trang_tri:'<path d="M18 8h12v8l5 10c5 12-2 15-11 15S8 38 13 26l5-10z" fill="var(--teal-soft)"/><path d="M16 23h16m-18 9h20"/>',
  tuong:'<rect x="6" y="10" width="36" height="29" rx="2" fill="var(--sun-soft)"/><path d="M6 20h36M6 30h36M18 10v10m12 0v10M18 30v9"/>',
  san:'<path d="m24 8 19 15-19 16L5 23z" fill="var(--sun-soft)"/><path d="m14 16 19 15M14 31l19-15M5 30l19 15 19-15"/>',
  cua_so:'<rect x="9" y="7" width="30" height="33" rx="2" fill="var(--teal-soft)"/><path d="M24 7v33M9 24h30M6 41h36m-22-29-6 6m20 11-6 6"/>',
  khung_anh:'<rect x="7" y="9" width="34" height="30" rx="2" fill="var(--sun-soft)"/><path d="M12 14h24v20H12zM12 31l8-8 6 5 5-4 5 7"/><circle cx="29" cy="19" r="2"/>',
  tu_trung:'<rect x="9" y="6" width="30" height="35" rx="2" fill="var(--teal-soft)"/><path d="M9 18h30M9 30h30M24 6v35m-11 0v3m22-3v3"/><path d="m16 10 3 4-3 2-3-2zm16 12 3 4-3 2-3-2z" fill="var(--sun)"/>',
  san_thuong:'<path d="M6 23a18 18 0 0 1 36 0Z" fill="var(--sun-soft)"/><path d="M24 5v36m-9 0h18M12 23c0-9 5-18 12-18s12 9 12 18M7 32h10v9H7z"/>',
};
export function furnitureArt(item,doc=document){
  const svg=doc.createElementNS(NS,'svg');
  for(const [key,value]of Object.entries({viewBox:'0 0 48 48',width:56,height:56,fill:'none',stroke:'var(--ink)','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,String(value));
  svg.innerHTML=(typeof item==='object'?parts[item.id]??categories[item.category]:parts[item])||'<rect x="10" y="10" width="28" height="28" rx="3" fill="var(--card)"/>';return svg;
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
