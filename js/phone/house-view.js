// Original furniture geometry from Phone-House-Day; HTML owns every label.
const NS='http://www.w3.org/2000/svg';
const parts={
  home_chair:'<rect x="11" y="9" width="26" height="18" rx="3" fill="var(--teal)"/><rect x="8" y="25" width="32" height="9" rx="3" fill="var(--teal)"/><path d="M13 34v7M35 34v7"/>',
  home_sofa:'<rect x="7" y="14" width="34" height="11" rx="3" fill="var(--teal)"/><rect x="5" y="24" width="38" height="9" rx="3" fill="var(--teal)"/><path d="M10 33v6M38 33v6"/>',
  home_table:'<ellipse cx="24" cy="20" rx="17" ry="5" fill="var(--sun-soft)"/><path d="M13 23v14M35 23v14M24 25v14"/><ellipse cx="24" cy="15" rx="5" ry="2" fill="var(--card)"/>',
  home_plant:'<g fill="var(--green)"><ellipse cx="17" cy="20" rx="5" ry="11" transform="rotate(-26 17 20)"/><ellipse cx="31" cy="20" rx="5" ry="11" transform="rotate(26 31 20)"/><ellipse cx="24" cy="16" rx="5" ry="12"/></g><path d="M14 29h20l-3 12H17z" fill="var(--accent)"/>',
  home_rug:'<path d="m24 12 19 12-19 12L5 24z" fill="var(--sun)"/><path d="m24 17 11 7-11 7-11-7z" fill="var(--bg)"/><circle cx="24" cy="24" r="3" fill="var(--accent)"/>',
  home_shelf:'<rect x="11" y="7" width="26" height="34" rx="2" fill="var(--sun-soft)"/><path d="M11 18.5h26M11 30h26"/><g stroke="none"><path d="M14 10h4v8h-4z" fill="var(--accent)"/><path d="M19 11h4v7h-4z" fill="var(--sun)"/><path d="M15 21h4v9h-4z" fill="var(--teal)"/><path d="M28 22h5v8h-5z" fill="var(--green)"/></g>',
  // Original item silhouettes; colour-only variants share geometry and keep the chip.
  ghe_dau_do:'<rect x="10" y="21" width="28" height="7" rx="3" fill="var(--teal)"/><path d="m14 28-3 13m23-13 3 13M14 34h20"/>',
  ghe_dau_thap:'<rect x="10" y="28" width="28" height="6" rx="2" fill="var(--teal)"/><path d="m14 34-2 7m22-7 2 7M15 38h18"/>',
  ghe_nhua_tua_trang:'<path d="M12 26V11q0-5 5-5h14q5 0 5 5v15" fill="var(--teal-soft)"/><path d="M19 12v9m5-9v9m5-9v9"/><rect x="9" y="26" width="30" height="6" rx="3" fill="var(--teal)"/><path d="m14 32-3 10m23-10 3 10"/>',
  ghe_go_tua_sang:'<path d="M13 41V8h22v33M13 12h22M19 12v13m10-13v13"/><rect x="10" y="25" width="28" height="7" rx="2" fill="var(--sun-soft)"/>',
  ghe_go_dem_do:'<path d="M13 41V9h22v32M13 14h22M13 33h22"/><rect x="10" y="24" width="28" height="8" rx="3" fill="var(--accent)"/>',
  ghe_may:'<path d="M10 27C1 3 47 3 38 27L34 33H14Z" fill="var(--sun-soft)"/><path d="m15 16 18 13m-17-7 14-8m-6-3v18M15 33l-3 9m21-9 3 9M13 28h22"/>',
  sofa_2_kem:'<rect x="8" y="12" width="32" height="20" rx="5" fill="var(--teal-soft)"/><rect x="4" y="23" width="40" height="13" rx="4" fill="var(--teal)"/><path d="M11 24v7h26v-7M24 16v15M10 36v5m28-5v5"/>',
  sofa_3_cham:'<rect x="6" y="12" width="36" height="20" rx="4" fill="var(--teal-soft)"/><rect x="3" y="23" width="42" height="13" rx="3" fill="var(--teal)"/><path d="M9 24v7h30v-7M18 16v15m12-15v15M9 36v5m30-5v5"/>',
  ghe_bang_go:'<rect x="5" y="23" width="38" height="7" rx="2" fill="var(--sun-soft)"/><path d="M6 26h36M11 30v11m26-11v11M11 36h26"/>',
  ghe_bang_tua:'<rect x="6" y="10" width="36" height="14" rx="2" fill="var(--sun-soft)"/><path d="M6 17h36M11 24v17m26-17v17"/><rect x="4" y="25" width="40" height="6" rx="2" fill="var(--sun-soft)"/>',
  ghe_banh:'<rect x="12" y="9" width="24" height="26" rx="7" fill="var(--teal-soft)"/><path d="M8 22q4-4 8 0v9h16v-9q4-4 8 0v15H8Z" fill="var(--teal)"/><path d="M13 37v5m22-5v5"/>',
  don_go:'<ellipse cx="24" cy="23" rx="14" ry="6" fill="var(--sun-soft)"/><path d="m15 28-4 13m22-13 4 13M24 29v12"/>',
  ghe_luoi:'<path d="M8 36C1 25 17 22 21 11c4-11 13-1 13 8 0 8 13 9 8 18-4 8-29 8-34-1Z" fill="var(--sun)"/><path d="M14 32q10 8 23 0M22 13q-3 13 6 19"/>',
  ban_tra_kinh:'<ellipse cx="24" cy="19" rx="18" ry="6" fill="var(--teal-soft)"/><path d="m13 23-2 14m24-14 2 14M24 25v14M15 18l6-3m5 7 8-4"/>',
  ban_an_4_go:'<path d="m7 16 29-4 6 10-29 4Z" fill="var(--sun-soft)"/><path d="M7 16v6l6 4v14m29-18v16M36 12v6M21 25v14"/>',
  ban_an_6:'<path d="m4 16 34-5 7 11-34 5Z" fill="var(--sun-soft)"/><path d="M4 16v6l7 5v13m34-18v16M38 11v6M22 26v13M16 15l7 10m5-12 7 10"/>',
  ban_gap_inox:'<rect x="6" y="14" width="36" height="7" rx="2" fill="var(--teal-soft)"/><path d="m11 21 26 20m0-20L11 41M18 26h12"/>',
  ban_nhua_vuong:'<path d="m12 14 25 2 4 9-29-2Z" fill="var(--teal)"/><path d="M12 23 9 40m32-15-3 16M18 24v13m19-21v6"/>',
  ban_thap_quan:'<rect x="6" y="25" width="36" height="6" rx="2" fill="var(--sun-soft)"/><path d="m11 31-2 10m28-10 2 10M16 31v7m16-7v7"/>',
  ban_hoc:'<rect x="6" y="14" width="36" height="6" rx="2" fill="var(--sun-soft)"/><path d="M10 20v21m28-21v21M26 20v17h12M26 28h12m-8-4h4m-4 8h4"/>',
  ban_lam_viec:'<rect x="4" y="14" width="40" height="6" rx="2" fill="var(--sun-soft)"/><path d="M8 20v21m32-21v21M8 24h32v10H8M18 14v-4h12v4"/>',
  ban_trang_diem:'<ellipse cx="24" cy="14" rx="10" ry="11" fill="var(--teal-soft)"/><path d="m20 13 6-6M24 25v3M11 34v9m26-9v9"/><rect x="7" y="28" width="34" height="6" rx="2" fill="var(--sun-soft)"/>',
  ban_tron_go:'<ellipse cx="24" cy="16" rx="17" ry="7" fill="var(--sun-soft)"/><path d="M21 23v16m6-16v16m-12 3 9-3 9 3"/>',
  ban_bar_cao:'<ellipse cx="24" cy="10" rx="14" ry="5" fill="var(--sun-soft)"/><path d="M24 15v25m-12 3 12-3 12 3M17 31h14"/>',
  ban_da_san:'<ellipse cx="24" cy="19" rx="18" ry="7" fill="var(--teal-soft)"/><path d="M6 19v4c0 9 36 9 36 0v-4M21 29l-3 11h12l-3-11"/>',
  chieu_dem:'<path d="m5 30 24-17 14 13-24 17Z" fill="var(--sun-soft)"/><path d="m8 34 11 9 24-17M14 28l14 12"/><path d="m25 20 5-4 7 6-5 4Z" fill="var(--card)"/>',
  giuong_sat_don:'<path d="M8 41V13m32 28V23M8 17h32M13 17v8m22-8v8M8 32h32v5H8"/><rect x="8" y="25" width="32" height="7" rx="2" fill="var(--teal-soft)"/><rect x="11" y="20" width="10" height="5" rx="2" fill="var(--card)"/>',
  giuong_go_don:'<path d="M8 41V14h32v27"/><path d="M8 17h32v10H8Z" fill="var(--sun-soft)"/><rect x="8" y="27" width="32" height="9" rx="2" fill="var(--teal)"/><rect x="11" y="22" width="10" height="5" rx="2" fill="var(--card)"/>',
  giuong_doi_go:'<rect x="5" y="12" width="38" height="22" rx="3" fill="var(--sun-soft)"/><rect x="5" y="26" width="38" height="12" rx="2" fill="var(--teal)"/><path d="M8 38v4m32-4v4M5 30h38"/><rect x="8" y="19" width="13" height="7" rx="2" fill="var(--card)"/><rect x="27" y="19" width="13" height="7" rx="2" fill="var(--card)"/>',
  giuong_doi_son:'<path d="M5 31V15q19-14 38 0v16" fill="var(--accent)"/><rect x="5" y="27" width="38" height="11" rx="2" fill="var(--sun-soft)"/><path d="M8 38v4m32-4v4M9 33h30"/><rect x="8" y="20" width="13" height="7" rx="2" fill="var(--card)"/><rect x="27" y="20" width="13" height="7" rx="2" fill="var(--card)"/>',
  giuong_tang:'<path d="M7 43V6m34 37V6M7 20h34M7 37h34M7 10h34M32 20v23m7-23v23m-7-17h7m-7 6h7m-7 6h7"/><path d="M8 15h32v5H8Zm0 17h23v5H8Z" fill="var(--teal-soft)"/><path d="M11 12h9v3h-9Zm0 17h9v3h-9Z" fill="var(--sun-soft)"/>',
  vong_xep:'<path d="m5 14 8 28m30-28-8 28M8 42h32"/><path d="M6 18q18 30 36 0c-5 28-31 28-36 0Z" fill="var(--teal)"/>',
  den_ban:'<path d="m17 14-6 15h26l-6-15Z" fill="var(--sun-soft)"/><path d="M24 29v11m-10 2h20M31 29v6"/>',
  den_ban_tre:'<path d="M17 13h14l7 17H10Z" fill="var(--sun-soft)"/><path d="m20 13-3 17m11-17 3 17M24 13v28m-10 1h20"/>',
  den_cay:'<path d="m17 6-7 13h28L31 6Z" fill="var(--sun-soft)"/><path d="M24 19v22m-10 2h20M32 19v7"/>',
  den_tha_den:'<path d="M24 4v14"/><path d="M21 18h6l14 16H7Z" fill="var(--teal)"/><path d="M19 35q5 7 10 0"/>',
  den_tha_may:'<path d="M24 3v12"/><path d="M10 34c-7-25 35-25 28 0Z" fill="var(--sun-soft)"/><path d="M24 15v19m-5-18-3 18m13-18 3 18M18 35q6 7 12 0"/>',
  den_soi_dot:'<path d="M24 3v10m-4 0h8v6h-8Z"/><path d="M20 19c-13 9-5 24 4 24s17-15 4-24Z" fill="var(--sun-soft)"/><path d="m21 22 3 11 3-11m-3 11v5M20 16h8"/>',
  den_long_do:'<path d="M24 3v6m-5 0h10m-10 30h10m-5 0v6m-4-3v3m8-3v3"/><ellipse cx="24" cy="24" rx="15" ry="15" fill="var(--accent-soft)"/><path d="M24 9v30m-6-29c-5 9-5 19 0 28m12-28c5 9 5 19 0 28M9 24h30"/>',
  den_tuyp:'<path d="M9 14v6m30-6v6M9 28v6m30-6v6"/><rect x="4" y="20" width="40" height="8" rx="4" fill="var(--sun-soft)"/><path d="M10 20v8m28-8v8M14 24h20"/>',
  den_ngu:'<path d="M7 28a17 17 0 0 1 34 0Z" fill="var(--accent-soft)"/><path d="M20 28v12h8V28m-13 14h18"/>',
  den_day_nhay:'<path d="M4 12q20 17 40 0M10 16v9m9-6v12m10-12v12m9-15v9"/><g fill="var(--sun)"><circle cx="10" cy="28" r="3"/><circle cx="19" cy="34" r="3"/><circle cx="29" cy="34" r="3"/><circle cx="38" cy="28" r="3"/></g>',
};
// These variants differ in colour, which the 12 px swatch already communicates.
for(const [id,shape] of Object.entries({
  ghe_dau_xanh:'ghe_dau_do',ghe_dau_luc:'ghe_dau_do',ghe_nhua_tua_do:'ghe_nhua_tua_trang',
  sofa_2_phuong:'sofa_2_kem',sofa_3_nhung:'sofa_3_cham',ban_an_4_sang:'ban_an_4_go',
  giuong_doi_phuong:'giuong_doi_go',den_long_vang:'den_long_do',den_long_xanh:'den_long_do',
}))parts[id]=parts[shape];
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
