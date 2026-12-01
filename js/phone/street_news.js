import {gameHourFloat,gameTime} from '../shared/v2/clock.js';
import {icon} from '../ui3/icon.js';
import {loadContentTable,contentText,setUiText} from '../shared/ui_text.js';

export const PHONE_STREET_NEWS_VERSION=1;

/** Presentations already own event copy. Keep only occurrences live now. */
export function streetNewsRows(presentations,options={}){
  try{
    const {playerZone,zoneName,nowMs,limit=3}=options;
    if(!Array.isArray(presentations)||!Number.isFinite(nowMs)||nowMs<0||nowMs>=8e15||!Number.isSafeInteger(limit)||limit<0)return [];
    const hour=gameHourFloat(nowMs),day=gameTime(nowMs).day;
    const rows=[];
    for(const event of presentations){
      if(!event||typeof event.id!=='string'||!event.id||typeof event.type!=='string'||!event.type||typeof event.zone!=='string'||!event.zone||
        typeof event.lead!=='string'||!event.lead||typeof event.benefit!=='string'||event.gameDay!==day||
        !Number.isFinite(event.startHour)||!Number.isFinite(event.endHour)||event.startHour<0||event.endHour>24||
        event.startHour>hour||hour>=event.endHour)continue;
      const label=typeof zoneName==='function'?zoneName(event.zone):event.zone;
      const position=event.position&&Number.isFinite(event.position.x)&&Number.isFinite(event.position.z)?Object.freeze({...event.position}):null;
      rows.push(Object.freeze({id:event.id,type:event.type,zone:event.zone,zoneLabel:typeof label==='string'&&label?label:event.zone,
        lead:event.lead,benefit:event.benefit,hoursLeft:Math.max(0,Math.ceil(event.endHour-hour)),position,icon:event.icon,here:event.zone===playerZone}));
    }
    rows.sort((a,b)=>Number(b.here)-Number(a.here)||a.hoursLeft-b.hoursLeft||(a.id<b.id?-1:a.id>b.id?1:0));
    return Object.freeze(rows.slice(0,limit));
  }catch{return [];}
}

const EVENT_GLYPH=Object.freeze({'evt-ca-ve-ben':'fishing-boat','evt-chim-meo':'spark','evt-cho-phien':'market','evt-dam-cuoi':'gift','evt-dem-nhac':'speaker','evt-ket-xe':'warning','evt-khach-lac':'compass','evt-le-den-dinh':'temple','evt-mat-dien':'flash-off','evt-mua-rao':'rain','evt-tau-vao-cang':'port','evt-xe-chet-may':'repair'});
const eventIcon=name=>{for(const n of [name,EVENT_GLYPH[name],'bell']){try{return icon(n,{size:18});}catch{}}};
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};

// The world selects the live occurrence and variant. Recover the canonical
// JSON fields for its localized lead, benefit and zone before painting the tab.
export async function touchNewsRows(rows,lang){
  const [copy,events,geo]=await Promise.all([loadContentTable('content/v2/world_copy.json'),loadContentTable('content/v2/events.json'),loadContentTable('content/v2/transit_geo.json')]);
  return rows.flatMap(row=>{
    const zone=geo.zones.find(z=>z.id===row.zone);
    const variant=(copy.variants.length?copy:events).variants.find(v=>v.typeId===row.type&&v.lead?.[lang]===row.lead&&v.benefit?.[lang]===row.benefit);
    const fallback=variant?null:events.rows.find(e=>e.id===row.type&&e.title?.[lang]===row.lead);
    if(!zone||(!variant&&!fallback))return [];
    return [{...row,paint(lead,benefit,place){
      if(variant){
        setUiText(lead,contentText(variant,'lead',lang));
        setUiText(benefit,contentText(variant,'benefit',lang));
      }else setUiText(lead,contentText(fallback,'title',lang));
      setUiText(place,contentText(zone,'name',lang));
    }}];
  });
}

export function renderStreetNews(host,rows,{lang,onDirections}={}){
  if(!Array.isArray(rows)||!rows.length)return;
  const tr=(vi,en)=>lang==='en'?en:vi;
  const section=el('section','phoneStreetNews phoneGlass'),heading=tr('Tin phố','Street news');
  section.setAttribute('aria-label',heading);
  Object.assign(section.style,{display:'flex',flexDirection:'column',gap:'var(--space-2)',padding:'var(--space-3)',borderRadius:'var(--radius-card)'});
  const title=el('h2','',heading);Object.assign(title.style,{margin:'0',fontSize:'var(--body-m-size,16px)',fontWeight:'700'});section.append(title);
  for(const row of rows){
    const item=el('article','phoneStreetNewsRow phoneNotice');item.dataset.here=String(row.here);item.style.flexWrap='wrap';
    const well=el('span','phoneWell phoneTint-teal');
    well.append(eventIcon(row.icon));
    const text=el('div','phoneNoticeText');text.style.flex='1 1 160px';
    const lead=el('strong','',row.paint?undefined:row.lead);lead.style.whiteSpace='normal';
    const benefit=el('p','',row.paint?undefined:row.benefit);benefit.style.margin='4px 0';
    const meta=el('div','phoneNoticeMeta');meta.style.flexWrap='wrap';
    const place=el('span','',row.paint?undefined:row.zoneLabel);
    row.paint?.(lead,benefit,place);
    meta.append(place,el('span','',tr(`còn ${row.hoursLeft} giờ`,`${row.hoursLeft} h left`)));
    text.append(lead,benefit,meta);item.append(well,text);
    if(row.position){
      const button=el('button','phoneDirections');button.type='button';
      Object.assign(button.style,{height:'44px',minWidth:'44px',marginLeft:'50px'});
      button.setAttribute('aria-label',tr('Chỉ đường','Directions')+' · '+lead.textContent);
      button.append(icon('navigate',{size:18}),el('span','',tr('Chỉ đường','Directions')));
      button.onclick=()=>onDirections?.(row.position);item.append(button);
    }
    section.append(item);
  }
  host.append(section);
}
