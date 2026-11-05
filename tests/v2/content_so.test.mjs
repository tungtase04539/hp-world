import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brandHits } from '../../tools/ci_brand_grep.mjs';

// [npc_id, khu, giữ, voiceRole, giọng, giờ làm GDD §9.5] — bảng chung G13a/b/c/d, chép nguyên văn
export const NPC_TABLE = [
  ['n01_linh', 'K1', 1, 'f_young', 'hp', '07–21'], ['n02_chi_thao', 'K1', 1, 'f_adult', 'hp', '06–20'], ['n03_bac_truc', 'K1', 1, 'm_elder', 'hp', '08–20'],
  ['n04_chi_mai', 'K1', 1, 'f_adult', 'hp', '17–23'], ['n05_co_ba', 'K1', 1, 'f_middle', 'hp', '05–14'], ['n06_anh_phuc', 'K1', 1, 'm_adult', 'hp', '08–22'],
  ['n07_bac_toan', 'K1', 1, 'm_elder', 'hp', '06–22'], ['n08_minh', 'K1', 1, 'm_young', 'neutral', '07–22'], ['n09_co_nu', 'K1', 1, 'f_middle', 'hp', '05–13'],
  ['n10_bac_tu', 'K1', 1, 'm_elder', 'hp', '06–20'], ['n11_bac_nghiem', 'K2', 1, 'm_middle', 'hp', '07–17'], ['n12_chi_hong', 'K2', 1, 'f_adult', 'hp', '06–22'],
  ['n13_anh_quang', 'K2', 0, 'm_adult', 'hp', '07–18'], ['n14_co_dieu', 'K2', 0, 'f_middle', 'hp', '08–17'], ['n15_ong_son', 'K2', 0, 'm_elder', 'hp', '08–19'],
  ['n16_hieu', 'K2', 0, 'm_young', 'hp', '07–22'], ['n17_chi_lan', 'K2', 0, 'f_adult', 'hp', '08–20'], ['n18_chu_tam', 'K2', 0, 'm_middle', 'hp', '05–22'],
  ['n19_vy', 'K2', 0, 'f_young', 'hp', '07–19'], ['n20_ba_quynh', 'K2', 0, 'f_elder', 'hp', '08–20'], ['n21_chi_yen', 'K3', 1, 'f_adult', 'hp', '06–23'],
  ['n22_chu_loc', 'K3', 1, 'm_middle', 'hp', '04–10, 16–21'], ['n23_co_thoa', 'K3', 1, 'f_middle', 'hp', '05–17'], ['n24_co_ngan', 'K3', 0, 'f_middle', 'hp', '04–14'],
  ['n25_bao', 'K3', 0, 'm_young', 'hp', '04–12'], ['n26_di_hanh', 'K3', 0, 'f_middle', 'hp', '05–18'], ['n27_chu_dung', 'K3', 0, 'm_middle', 'hp', '06–20'],
  ['n28_chi_nga', 'K3', 0, 'f_adult', 'hp', '15–23'], ['n29_ong_mui', 'K3', 0, 'm_elder', 'hp', '07–11, 15–19'], ['n30_thu', 'K3', 0, 'f_teen', 'hp', '15–20'],
  ['n31_bac_hai', 'K4', 0, 'm_elder', 'hp', '05–20'], ['n32_anh_cuong', 'K4', 0, 'm_adult', 'hp', '06–18'], ['n33_co_hoa', 'K4', 0, 'f_middle', 'hp', '06–16'],
  ['n34_tien', 'K4', 0, 'm_young', 'hp', '18–04'], ['n35_ba_lieu', 'K4', 0, 'f_elder', 'hp', '05–14'], ['n36_chu_phong', 'K4', 0, 'm_middle', 'hp', '07–17'],
  ['n37_ong_khai', 'K4', 1, 'm_elder', 'hp', '06–18'], ['n38_ngoc', 'K4', 0, 'f_young', 'hp', '15–20'], ['n39_chu_tho', 'K4', 0, 'm_middle', 'hp', '05–14'],
  ['n40_ba_nam', 'K4', 1, 'f_elder', 'hp', '06–17'], ['n41_co_man', 'K5', 1, 'f_middle', 'hp', '05–14'], ['n42_anh_hien', 'K5', 1, 'm_adult', 'hp', '06–22'],
  ['n43_chi_binh', 'K5', 1, 'f_adult', 'hp', '06–22'], ['n44_chu_lam', 'K5', 1, 'm_middle', 'hp', '05–22'], ['n45_anh_dat', 'K5', 0, 'm_adult', 'hp', '18–06'],
  ['n46_chi_hue', 'K5', 0, 'f_adult', 'hp', '0–24'], ['n47_kien', 'K5', 0, 'm_young', 'hp', '16–22'], ['n48_co_oanh', 'K5', 0, 'f_middle', 'hp', '05–11'],
  ['n49_ong_luan', 'K5', 0, 'm_elder', 'hp', '07–18'], ['n50_xuan', 'K5', 0, 'f_young', 'neutral', '06–10, 16–20'], ['n51_chu_thang', 'K6', 1, 'm_middle', 'hp', '06–14, 14–22'],
  ['n52_bac_bay', 'K6', 1, 'm_elder', 'hp', '0–24 theo ca'], ['n53_anh_manh', 'K6', 0, 'm_adult', 'hp', '06–22'], ['n54_chi_trang', 'K6', 0, 'f_adult', 'hp', 'theo ca'],
  ['n55_anh_vinh', 'K6', 0, 'm_adult', 'hp', '07–17'], ['n56_chi_duyen', 'K6', 0, 'f_adult', 'hp', '05–21'], ['n57_tung', 'K6', 0, 'm_young', 'hp', '06–22'],
  ['n58_co_bich', 'K6', 0, 'f_middle', 'hp', '06–22'], ['n59_ong_long', 'K6', 0, 'm_elder', 'hp', '05–09, 16–19'], ['n60_sang', 'K6', 0, 'm_young', 'hp', '22–06'],
  ['n61_co_kim', 'K7', 0, 'f_middle', 'hp', '09–21'], ['n62_ong_nam_dinh', 'K7', 0, 'm_elder', 'hp', '06–18'], ['n63_ha', 'K7', 0, 'f_young', 'hp', '08–18'],
  ['n64_bac_bang', 'K7', 0, 'm_elder', 'hp', '06–22'], ['n65_my', 'K7', 0, 'f_young', 'hp', '05–08, 16–19'], ['n66_anh_quoc', 'K7', 0, 'm_adult', 'hp', '07–19'],
  ['n67_chi_tra', 'K7', 0, 'f_adult', 'hp', '06–07, 17–21'], ['n68_hung', 'K7', 0, 'm_adult', 'hp', '15–22'], ['n69_ba_sen', 'K7', 0, 'f_elder', 'hp', '04–09'],
  ['n70_cu_thinh', 'K7', 0, 'm_elder', 'hp', '05–07, 16–18'], ['n71_chi_phuong', 'K8', 0, 'f_adult', 'hp', '10–14, 17–21'], ['n72_hoang', 'K8', 0, 'm_young', 'hp', '18–06'],
  ['n73_ong_trung', 'K8', 0, 'm_elder', 'hp', '07–20'], ['n74_hau', 'K8', 0, 'm_adult', 'hp', '07–19'], ['n75_co_dao', 'K8', 0, 'f_middle', 'hp', '04–09'],
  ['n76_khang', 'K8', 0, 'm_young', 'hp', '05–08, 17–20'], ['n77_chi_loan', 'K8', 0, 'f_adult', 'hp', '09–21'], ['n78_tri', 'K8', 0, 'm_young', 'hp', '07–20'],
  ['n79_ong_bon', 'K8', 0, 'm_elder', 'hp', '06–10, 15–18'], ['n80_khoa', 'K8', 0, 'm_young', 'neutral', '07–23'],
];

// ---- JSON Schema tập con (type, const, enum, pattern, min/maxLength, minimum/maximum, required, properties,
// additionalProperties:false, items, min/maxItems, $ref '#/$defs/x'). Không cần gói npm.
export function validate(s, v, at = '$', rootS = s, out = []) {
  if (s.$ref) return validate(rootS.$defs[s.$ref.replace('#/$defs/', '')], v, at, rootS, out);
  const t = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  if (s.type && !(s.type === t || (s.type === 'number' && t === 'integer'))) { out.push(`${at}: type ${t} ≠ ${s.type}`); return out; }
  if ('const' in s && v !== s.const) out.push(`${at}: ≠ const ${s.const}`);
  if (s.enum && !s.enum.includes(v)) out.push(`${at}: '${v}' ngoài enum`);
  if (typeof v === 'string') {
    const n = [...v].length;
    if (s.minLength != null && n < s.minLength) out.push(`${at}: ngắn hơn ${s.minLength}`);
    if (s.maxLength != null && n > s.maxLength) out.push(`${at}: dài hơn ${s.maxLength} (${n})`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) out.push(`${at}: không khớp ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum != null && v < s.minimum) out.push(`${at}: < ${s.minimum}`);
    if (s.maximum != null && v > s.maximum) out.push(`${at}: > ${s.maximum}`);
  }
  if (t === 'array') {
    if (s.minItems != null && v.length < s.minItems) out.push(`${at}: ít hơn ${s.minItems} mục (${v.length})`);
    if (s.maxItems != null && v.length > s.maxItems) out.push(`${at}: nhiều hơn ${s.maxItems} mục (${v.length})`);
    if (s.items) v.forEach((x, i) => validate(s.items, x, `${at}[${i}]`, rootS, out));
  }
  if (t === 'object') {
    for (const k of s.required || []) if (!(k in v)) out.push(`${at}: thiếu '${k}'`);
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) validate(s.properties[k], x, `${at}.${k}`, rootS, out);
      else if (s.additionalProperties === false) out.push(`${at}: thừa '${k}'`);
    }
  }
  return out;
}

export const estSec = vi => Math.max(1, Math.round([...vi].length / 15 * 10) / 10); // ~15 ký tự/giây
const VI_MARK = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/giu;

const pages = ['chuyen_cu','cong_trinh','am_thuc','ca','dieu','do_hiem'];
const pathFor = page => `content/v2/so/${page}.json`;
const read = path => JSON.parse(readFileSync(new URL(`../../${path}`,import.meta.url),'utf8'));
const schema = read('content/v2/so/_schema.json');
const data = Object.fromEntries(pages.map(page=>[page,read(pathFor(page))]));
const all = pages.flatMap(page=>data[page].entries.map(entry=>({page,entry})));
const npc = new Map(NPC_TABLE.map(row=>[row[0],row]));
const jobIds = new Set(['boc_xep','lai_cau','hoa_tieu','tho_han','phu_bep','banh_da_cua','nem_cua_be','banh_mi_que','tra_da','ca_phe','xe_om','giao_hang','taxi','xe_tai_cang','chup_anh','huong_dan_vien','sua_xe','ban_hang_cho','ngu_dan_song','nghe_si']);
const eventIds = new Set(['mua_rao','tau_vao','xe_chet_may','khach_lac','dam_cuoi','cho_phien','ca_ve_ben','ket_xe','mat_dien','le_den_dinh','chim_song_long','dem_nhac']);
const storyNpcs = 'n02_chi_thao n07_bac_toan n04_chi_mai n05_co_ba n10_bac_tu n20_ba_quynh n11_bac_nghiem n15_ong_son n16_hieu n19_vy n29_ong_mui n23_co_thoa n25_bao n30_thu n21_chi_yen n37_ong_khai n31_bac_hai n33_co_hoa n36_chu_phong n38_ngoc n46_chi_hue n47_kien n45_anh_dat n49_ong_luan n50_xuan n52_bac_bay n59_ong_long n54_chi_trang n56_chi_duyen n60_sang n62_ong_nam_dinh n61_co_kim n63_ha n69_ba_sen n70_cu_thinh n71_chi_phuong n79_ong_bon n73_ong_trung n74_hau n80_khoa'.split(' ');
const storyIds = new Set([...storyNpcs.map(id=>`s_${id}`),'s_tuan_dau_linh']);
const countVi = value => Array.isArray(value) ? value.reduce((sum,item)=>sum+countVi(item),0) : value && typeof value === 'object' ? Object.entries(value).reduce((sum,[key,item])=>sum+(key==='vi' && typeof item==='string' ? [...item].length : countVi(item)),0) : 0;
const idRange = (prefix,count) => Array.from({length:count},(_,index)=>`${prefix}${String(index+1).padStart(2,'0')}`);

const rareTable = [
  ['r01_thu_cu_that_lac','Thư cũ thất lạc','n11_bac_nghiem',{how:'side_story',id:'s_n11_bac_nghiem'}],
  ['r02_tem_buu_dien_cu','Tem bưu điện cũ','n11_bac_nghiem',{how:'job',job:'giao_hang'}],
  ['r03_dong_ho_qua_quyt','Đồng hồ quả quýt','n15_ong_son',{how:'side_story',id:'s_n15_ong_son'}],
  ['r04_hai_do_cu','Hải đồ cũ','n37_ong_khai',{how:'side_story',id:'s_n37_ong_khai'}],
  ['r05_chia_khoa_co','Chìa khoá cổ','n49_ong_luan',{how:'side_story',id:'s_n49_ong_luan'}],
  ['r06_ve_tau_cu','Vé tàu cũ','n50_xuan',{how:'side_story',id:'s_n50_xuan'}],
  ['r07_quan_co_sut','Quân cờ tướng sứt góc','n29_ong_mui',{how:'side_story',id:'s_n29_ong_mui'}],
  ['r08_anh_cuoi_den_trang','Ảnh cưới đen trắng','n19_vy',{how:'side_story',id:'s_n19_vy'}],
  ['r09_canh_hoa_ep','Cánh hoa ép trong sổ','n02_chi_thao',{how:'side_story',id:'s_n02_chi_thao'}],
  ['r10_mo_neo_nho','Mỏ neo nhỏ kỷ niệm','n32_anh_cuong',{how:'job',job:'hoa_tieu'}],
  ['r11_phao_luoi_go','Phao lưới gỗ','n33_co_hoa',{how:'side_story',id:'s_n33_co_hoa'}],
  ['r12_bua_dong_thuyen','Búa đóng thuyền cũ','n36_chu_phong',{how:'side_story',id:'s_n36_chu_phong'}],
  ['r13_the_cong_cang_cu','Thẻ ra vào cổng cảng cũ','n52_bac_bay',{how:'side_story',id:'s_n52_bac_bay'}],
  ['r14_moc_cau_mo_hinh','Móc cẩu mô hình','n53_anh_manh',{how:'job',job:'lai_cau'}],
  ['r15_kinh_han_cu','Kính hàn cũ','n55_anh_vinh',{how:'job',job:'tho_han'}],
  ['r16_cap_long_com_ca','Cặp lồng cơm ca','n56_chi_duyen',{how:'side_story',id:'s_n56_chi_duyen'}],
  ['r17_den_bao_cau_cang','Đèn bão cầu cảng','n59_ong_long',{how:'side_story',id:'s_n59_ong_long'}],
  ['r18_khung_dieu_tre','Khung diều tre đầu tiên','n63_ha',{how:'side_story',id:'s_n63_ha'}],
  ['r19_dui_trong_le','Dùi trống ngày lễ','n62_ong_nam_dinh',{how:'side_story',id:'s_n62_ong_nam_dinh'}],
  ['r20_qua_cau_long_ga','Quả cầu lông gà','n65_my',{how:'event',event:'cho_phien'}],
  ['r21_so_chep_tay_bep','Sổ chép tay nhà bếp','n61_co_kim',{how:'side_story',id:'s_n61_co_kim'}],
  ['r22_mam_go_ban_xoi','Mâm gỗ bán xôi','n69_ba_sen',{how:'side_story',id:'s_n69_ba_sen'}],
  ['r23_long_chim_tre','Lồng chim tre','n79_ong_bon',{how:'side_story',id:'s_n79_ong_bon'}],
  ['r24_dia_than_cu','Đĩa than cũ','n47_kien',{how:'side_story',id:'s_n47_kien'}],
  ['r25_chuong_xich_lo','Chuông xích lô','n10_bac_tu',{how:'side_story',id:'s_n10_bac_tu'}],
  ['r26_ve_xem_hat_cu','Vé xem hát cũ','n07_bac_toan',{how:'side_story',id:'s_n07_bac_toan'}],
  ['r27_ban_do_ve_tay','Bản đồ phố vẽ tay','n03_bac_truc',{how:'so'}],
  ['r28_bien_go_quan_cu','Biển gỗ quán cũ','n30_thu',{how:'side_story',id:'s_n30_thu'}],
  ['r29_noi_dat_bep_phuong','Nồi đất của bếp phường','n71_chi_phuong',{how:'side_story',id:'s_n71_chi_phuong'}],
  ['r30_ngoi_mai_cu','Viên ngói mái cũ','n20_ba_quynh',{how:'side_story',id:'s_n20_ba_quynh'}],
];

test('JSON UTF-8 NFC, schema, counts, exact IDs, metadata',()=>{
  assert.equal(all.length,194);
  assert.equal(new Set(all.map(({entry})=>entry.id)).size,194);
  const expected = {chuyen_cu:idRange('cc',60),cong_trinh:idRange('ct',40),am_thuc:idRange('mon',30),ca:idRange('ca',16),dieu:[...idRange('dk',8),...idRange('dt',10)],do_hiem:rareTable.map(row=>row[0])};
  for (const page of pages) {
    const bytes=readFileSync(new URL(`../../${pathFor(page)}`,import.meta.url));
    const text=bytes.toString('utf8');
    assert.deepEqual(Buffer.from(text,'utf8'),bytes,`${page}: valid UTF-8`);
    assert(!text.startsWith('\uFEFF') && !text.includes('\r'),`${page}: LF, no BOM`);
    assert.equal(text,text.normalize('NFC'),`${page}: NFC`);
    assert.equal(text,`${JSON.stringify(data[page],null,2)}\n`,`${page}: two-space JSON`);
    assert.deepEqual(validate(schema.$defs[page],data[page],'$',schema),[],`${page}: schema`);
    assert.deepEqual(data[page].entries.map(entry=>entry.id),expected[page]);
    assert.equal(data[page].meta.viChars,countVi(data[page].entries),`${page}: VI chars`);
  }
  for (const file of ['content/v2/so/_schema.json','content/v2/so/_voice_G13d.json']) {
    const bytes=readFileSync(new URL(`../../${file}`,import.meta.url));
    const text=bytes.toString('utf8');
    assert.deepEqual(Buffer.from(text,'utf8'),bytes);
    assert(!text.startsWith('\uFEFF') && !text.includes('\r'));
    assert.equal(text,text.normalize('NFC'));
    assert.equal(text,`${JSON.stringify(JSON.parse(text),null,2)}\n`);
  }
});

test('stories, buildings, factual claims and landmark coverage',()=>{
  const stories=data.chuyen_cu.entries;
  assert(stories.filter(entry=>entry.kind==='su').length<=24);
  assert(stories.filter(entry=>entry.kind==='ke').length>=36);
  assert(new Set(stories.filter(entry=>entry.teller).map(entry=>entry.teller)).size>=20);
  const landmark = {
    K1:['Nhà hát lớn','Quán hoa','tượng đài Lê Chân','Đền Nghè','Rạp Tháng Tám','trường Ngô Quyền'],
    K2:['Nhà thờ chính tòa','Bảo tàng','Ngân hàng Nhà nước','Bưu điện','UBND','cầu Hoàng Văn Thụ'],
    K3:['Chợ Sắt','hồ Tam Bạc','sông Tam Bạc','Đền Tam Kỳ','trường Trần Phú'],
    K4:['bến Bính','cầu Bính','bến đò','sông Cấm'],
    K5:['Ga Hải Phòng','phố Lương Khánh Thiện','Nhà Kèn'],
    K6:['Cảng Hoàng Diệu','cầu cảng','kho bãi','cổng cảng'],
    K7:['Đình Hàng Kênh','Chùa Dư Hàng'],K8:['bệnh viện Việt Tiệp'],
  };
  for (const [zone,names] of Object.entries(landmark)) {
    assert(stories.filter(entry=>entry.zone===zone).length>=6,zone);
    const buildings=data.cong_trinh.entries.filter(entry=>entry.zone===zone);
    assert(buildings.length>=3,zone);
    for (const name of names) assert(buildings.some(entry=>entry.title.vi.includes(name)),`${zone}: ${name}`);
  }
  for (const entry of stories) {
    if (entry.kind==='su') { assert(entry.facts.length>0,entry.id); assert(!('fiction' in entry),entry.id); }
    else { assert.deepEqual(entry.facts,[]); assert.equal(entry.fiction,true); assert(entry.teller && entry.tellLine,entry.id); assert.equal(entry.unlock.how,'npc_than'); assert.equal(entry.unlock.npc,entry.teller); }
    for (const claim of entry.facts) assert(entry.body.vi.includes(claim.vi),`${entry.id}: claim not in body`);
    if (entry.teller) { assert(entry.tellLine); assert.equal(entry.tellLine.speaker,entry.teller); }
    else assert(!entry.tellLine,entry.id);
  }
  for (const entry of data.cong_trinh.entries) {
    assert.equal(entry.unlock.how,'place'); assert.equal(entry.unlock.near,entry.near); assert(entry.facts.length>0);
    for (const claim of entry.facts) assert(entry.body.vi.includes(claim.vi),`${entry.id}: claim not in body`);
  }
});

test('food, legacy fish, qualitative kite feats and ordered rare items',()=>{
  const foods = data.am_thuc.entries;
  const names = new Set(foods.map(entry=>entry.name.vi.toLowerCase()));
  assert.equal(names.size,30);
  for (const name of ['bánh đa cua','nem cua bể','bánh mì que','bún cá cay','trà đá','cà phê phin','bạc xỉu','cà phê muối','xôi sáng','cơm bến sông','cơm ca cảng','cơm bình dân']) assert(names.has(name),name);
  const specific = {'xôi sáng':'n69_ba_sen','cơm bến sông':'n35_ba_lieu','cơm ca cảng':'n56_chi_duyen','cơm bình dân':'n71_chi_phuong'};
  for (const [name,id] of Object.entries(specific)) { const item=foods.find(entry=>entry.name.vi.toLowerCase()===name); assert.equal(item.seller,id); assert.equal(item.teacher,id); }
  const fish=data.ca.entries;
  assert.equal(new Set(fish.map(entry=>entry.name.vi)).size,16);
  assert.equal(fish.filter(entry=>entry.rare).length,4);
  assert.deepEqual(fish.map(entry=>entry.legacy).filter(Boolean).sort(),['fish_ca_bong','fish_ca_chep','fish_ca_doi','fish_ca_ro_phi'].sort());
  const oldFish=readFileSync(new URL('../../js/shared/life2.js',import.meta.url),'utf8');
  for (const entry of fish.filter(item=>item.legacy)) assert(oldFish.includes(`id:'${entry.legacy}'`),entry.legacy);
  const models=data.dieu.entries.filter(entry=>entry.kind==='model');
  const feats=data.dieu.entries.filter(entry=>entry.kind==='feat');
  assert.equal(models.length,8); assert.equal(feats.length,10);
  assert.equal(new Set(models.map(entry=>entry.name.vi)).size,8);
  assert.deepEqual(models.map(entry=>entry.legacy).filter(Boolean).sort(),['life2_kite_song','life2_kite_phuong','life2_kite_sao'].sort());
  const oldKites=readFileSync(new URL('../../js/hobby/kite_design.js',import.meta.url),'utf8');
  for (const entry of models.filter(item=>item.legacy)) assert(oldKites.includes(entry.legacy),entry.legacy);
  for (const entry of models) { assert('legacy' in entry && 'name' in entry); assert(!('condition' in entry)); assert(['make','buy'].includes(entry.unlock.how)); }
  for (const entry of feats) { assert(entry.condition && !('legacy' in entry) && !('name' in entry)); assert(!/\d/u.test(entry.condition.vi+entry.condition.en)); assert.equal(entry.unlock.how,'fly'); }
  assert.deepEqual(data.do_hiem.entries.map(entry=>[entry.id,entry.name.vi,entry.npc,entry.unlock]),rareTable);
});

test('references, unlock shapes, speaker roles and line metadata',()=>{
  const keys={place:['how','near'],npc_than:['how','npc'],job:['how','job'],board:['how'],side_story:['how','id'],event:['how','event'],buy:['how'],make:['how'],fish:['how'],fly:['how'],so:['how']};
  const places={
    K1:['Nhà hát lớn','Quán hoa','tượng đài Lê Chân','Đền Nghè','Rạp Tháng Tám','trường Ngô Quyền'],
    K2:['Nhà thờ chính tòa','Bảo tàng','Ngân hàng Nhà nước','Bưu điện','UBND','cầu Hoàng Văn Thụ'],
    K3:['Chợ Sắt','hồ Tam Bạc','sông Tam Bạc','Đền Tam Kỳ','trường Trần Phú','cầu Tam Bạc'],
    K4:['bến Bính','cầu Bính','bến đò','sông Cấm'],K5:['Ga Hải Phòng','phố Lương Khánh Thiện','Nhà Kèn'],
    K6:['Cảng Hoàng Diệu','cầu cảng','kho bãi','cổng cảng'],K7:['Đình Hàng Kênh','Chùa Dư Hàng'],K8:['bệnh viện Việt Tiệp'],
  };
  for (const {page,entry} of all) {
    assert.deepEqual(Object.keys(entry.unlock).sort(),keys[entry.unlock.how].slice().sort(),`${entry.id}: unlock fields`);
    if (entry.unlock.npc) assert(npc.has(entry.unlock.npc),entry.id);
    if (entry.unlock.job) assert(jobIds.has(entry.unlock.job),entry.id);
    if (entry.unlock.event) assert(eventIds.has(entry.unlock.event),entry.id);
    if (entry.unlock.how==='side_story') assert(storyIds.has(entry.unlock.id),entry.id);
    if (entry.unlock.how==='place') assert(places[entry.zone]?.includes(entry.unlock.near),`${entry.id}: landmark and zone`);
    for (const role of ['seller','teacher','npc','teller']) if (entry[role] != null) assert(npc.has(entry[role]),`${entry.id}: ${role}`);
    if (entry.seller) assert.equal(npc.get(entry.seller)[1],entry.zone,`${entry.id}: seller zone`);
    if (entry.jobLink) assert(jobIds.has(entry.jobLink),entry.id);
    if (entry.tellLine) {
      assert.equal(page,'chuyen_cu');
      const line=entry.tellLine;
      assert(npc.has(line.speaker)); assert.equal(line.voiceRole,npc.get(line.speaker)[3]);
      assert.equal(npc.get(line.speaker)[1],entry.zone,`${entry.id}: teller zone`);
      assert.equal(line.estSec,estSec(line.vi));
      assert(!/[{}<>\[\]#@*_]/u.test(line.vi+line.en));
      for (const word of line.nl_intentional) assert(line.vi.split(/[^\p{L}]+/u).includes(word));
      if (npc.get(line.speaker)[4]==='neutral' || line.voiceRole.endsWith('_elder')) assert.deepEqual(line.nl_intentional,[]);
    }
  }
});

test('Vietnamese originals, English completeness, no markup or brands',()=>{
  const bodies=new Set(),lines=new Set();
  function walk(value,path) {
    if (Array.isArray(value)) return value.forEach((item,index)=>walk(item,`${path}[${index}]`));
    if (!value || typeof value!=='object') return;
    if (typeof value.vi==='string' && typeof value.en==='string') {
      const letters=value.en.match(/\p{L}/gu)||[];
      const marks=value.en.match(VI_MARK)||[];
      assert(letters.length>=2,`${path}: English requires letters`);
      assert(marks.length/letters.length<=0.15,`${path}: English untranslated: ${value.en}`);
      assert.notEqual(value.en,value.vi,`${path}: English equals Vietnamese`);
    }
    for (const [key,item] of Object.entries(value)) {
      if (['vi','en','near','note','title','body'].includes(key) && typeof item==='string') assert.deepEqual(brandHits(item),[],`${path}.${key}: brand`);
      walk(item,`${path}.${key}`);
    }
  }
  for (const {page,entry} of all) {
    walk(entry,`${page}.${entry.id}`);
    assert(!bodies.has(entry.body.vi),`${entry.id}: duplicate body`); bodies.add(entry.body.vi);
    if (entry.tellLine) { assert(!lines.has(entry.tellLine.vi),`${entry.id}: duplicate line`); lines.add(entry.tellLine.vi); }
  }
});

test('voice export exactly covers each voiced line',()=>{
  const voice=read('content/v2/so/_voice_G13d.json');
  assert.deepEqual(Object.keys(voice).sort(),['files','format','job','lines']);
  assert.equal(voice.format,'hp.v2.interim.voice/1'); assert.equal(voice.job,'G13d');
  assert.deepEqual(voice.files,pages.map(pathFor));
  const expected=all.filter(({entry})=>entry.tellLine).map(({page,entry:{tellLine:line}})=>({lineId:line.id,file:pathFor(page),speaker:line.speaker,voiceRole:line.voiceRole,emotion:line.emotion,vi:line.vi,en:line.en,estSec:line.estSec,nl_intentional:line.nl_intentional}));
  assert.equal(new Set(expected.map(line=>line.lineId)).size,expected.length);
  assert.deepEqual(voice.lines,expected);
});

test('content counts and voice pacing',()=>{
  let chars=0,seconds=0;
  for (const page of pages) {
    const entries=data[page].entries;
    const lines=entries.filter(entry=>entry.tellLine);
    const pageSeconds=lines.reduce((sum,entry)=>sum+entry.tellLine.estSec,0);
    chars+=data[page].meta.viChars; seconds+=pageSeconds;
    console.log(`${page}: entries=${entries.length} viChars=${data[page].meta.viChars} lines=${lines.length} estSec=${pageSeconds.toFixed(1)}`);
  }
  console.log(`TOTAL: entries=${all.length} viChars=${chars} estSec=${seconds.toFixed(1)} minutes=${(seconds/60).toFixed(2)}`);
  for (const page of ['chuyen_cu','cong_trinh']) console.log(`${page} zones: ${Array.from({length:8},(_,index)=>`K${index+1}=${data[page].entries.filter(entry=>entry.zone===`K${index+1}`).length}`).join(' ')}`);
  const stories=data.chuyen_cu.entries;
  console.log(`stories: su=${stories.filter(entry=>entry.kind==='su').length} ke=${stories.filter(entry=>entry.kind==='ke').length} tellers=${new Set(stories.filter(entry=>entry.teller).map(entry=>entry.teller)).size}`);
});
