import { CHAT_APP } from './site/names.js';
import {mountGpuGuide} from './ui3/gpu_help_guide.js'; // GPUHELP1
import {mountGpuGuideLink} from './ui3/gpu_help_block.js'; // GPUHELP2
import {lang,en,t,el,icon,fold,mountChrome,withLang} from './site/chrome.js';
import {UI,START,TOPICS,TROUBLE,FAQ,eventVisible} from './site/guide_data.js';
// SITE1 (21/11/2026): cẩm nang viết lại theo bản đang chạy (trực tuyến, từ 16 tuổi); nội dung ở js/site/guide_data.js.
const $ = id => document.getElementById(id);
const L = pair => pair[en?1:0];
mountChrome('guide');
document.title=L(UI.title)+' · Phố Cảng';
for(const [id,key] of [['eyebrow','eyebrow'],['title','title'],['intro','intro'],['edition','edition'],['searchLabel','search'],['empty','empty']])$(id).textContent=L(UI[key]);
$('play').textContent=L(UI.play)+' ↗';$('play').href=withLang('../');
$('news').textContent=L(UI.news);$('news').href=withLang('../nhat-ky/');
$('search').placeholder=L(UI.placeholder);
$('toc').setAttribute('aria-label',L(UI.toc));
const toc=$('toc'),root=$('sections');
// ?nq2011date=YYYY-MM-DD dời đồng hồ trang để kiểm thẻ sự kiện (cùng tham số với trang đầu mùa tri ân).
const clock=(()=>{try{const d=new URLSearchParams(location.search).get('nq2011date');const ms=d?Date.parse(d+'T12:00:00+07:00'):NaN;return Number.isFinite(ms)?ms:Date.now();}catch{return Date.now();}})();

// Bắt đầu trong 3 bước
{const box=$('start3');box.append(el('h2',{id:'start3Title',text:L(UI.start)}));const ol=el('ol',{class:'start-steps'});
START.forEach(([pair],i)=>ol.append(el('li',null,el('span',{class:'start-n','aria-hidden':'true',text:String(i+1)}),el('span',{text:L(pair)}))));
box.append(ol,el('p',{class:'start-more'},el('a',{href:withLang('../download.html'),text:t('Cài lên màn hình chính','Add to home screen')}),' · ',el('a',{href:withLang('../nhat-ky/'),text:t('Có gì mới','What is new')}),' · ',el('a',{href:withLang('../gop-y/'),text:t('Góp ý tưởng','Send an idea')})));}

const card=(id,title,iconName)=>{const c=el('section',{class:'section',id});c.append(el('h2',null,icon(iconName),el('span',{text:title})));root.append(c);toc.append(el('a',{href:'#'+id,text:title}));return c;};
const tipBox=(pair,parent)=>parent.append(el('p',{class:'site-tip'},icon('u3-lightbulb'),el('span',null,el('strong',{text:L(UI.tip)+': '}),L(pair))));
for(const item of TOPICS){
 if(item.event&&!eventVisible(clock))continue; // tự ẩn sau 30/11 23:59 giờ Việt Nam
 const c=card(item.id,L(item.title),item.icon);
 if(item.badge)c.insertBefore(el('span',{class:'badge',text:L(UI[item.badge])}),c.firstChild);
 if(item.keys){const ul=el('ul',{class:'keys'});for(const [k,pair] of item.keys){const keys=el('span',{class:'k'});k.keys.forEach((key,i)=>{if(i)keys.append(' ');keys.append(el('kbd',{text:key}));});ul.append(el('li',null,keys,el('span',{text:L(pair)})));}c.append(el('h3',{text:t('Bàn phím & chuột','Keyboard and mouse')}),ul);}
 if(item.steps){if(item.keys)c.append(el('h3',{text:t('Chuột, hội thoại & cảm ứng','Mouse, conversations and touch')}));const ol=el('ol',{class:'steps'});for(const pair of item.steps)ol.append(el('li',{text:L(pair)}));c.append(ol);}
 if(item.list){const ul=el('ul',{class:'places'});for(const [name,vi,english] of item.list)ul.append(el('li',null,el('strong',{text:name+' — '}),en?english:vi));c.append(ul);}
 if(item.tip)tipBox(item.tip,c);
 if(item.image)c.append(el('figure',null,el('img',{src:'../assets/brand/'+item.image,loading:'lazy',decoding:'async',width:480,height:360,alt:L(UI.photo)}),el('figcaption',{text:L(UI.photo)})));
}
// Gỡ rối: hai câu về màn đen và tải chậm dẫn tới mục Tăng tốc đồ hoạ (GPUHELP2).
{const c=card('go-roi',t('Gỡ rối thường gặp','Troubleshooting'),'u3-lifebuoy');
for(const item of TROUBLE){const details=el('details');details.append(el('summary',{text:L(item.q)}));const ol=el('ol',{class:'steps'});for(const pair of item.a)ol.append(el('li',{text:L(pair)}));details.append(ol);
 if(item.gpu==='black'){const p=el('p');details.append(p);mountGpuGuideLink(p,lang);} // màn hình đen
 if(item.gpu==='slow'){const p=el('p');details.append(p);mountGpuGuideLink(p,lang);} // tải chậm
 c.append(details);}
c.append(el('p',{class:'site-note'},t('Vẫn chưa được? Gửi mô tả ở ','Still stuck? Describe it on the '),el('a',{href:withLang('../gop-y/'),text:t('trang Góp ý','Ideas page')}),t(` (mục Sửa lỗi) hoặc hỏi trong nhóm ${CHAT_APP}.`,` (Bug fix) or ask in the ${CHAT_APP} group.`)));}
mountGpuGuide(root,toc,lang); // GPUHELP1: shared copy, searchable and directly linkable.
{const c=card('hoi-dap',t('Hỏi đáp','FAQ'),'u3-info');for(const pair of FAQ){const [q,a]=L(pair);const d=el('details');d.append(el('summary',{text:q}),el('p',{text:a}));c.append(d);}
c.append(el('p',{class:'site-note'},el('a',{href:withLang('../gop-y/'),text:L(UI.ideas)})));}
// Ghi công âm thanh (CC0): cùng khung thẻ, mục lục và tìm kiếm với các mục khác; chỉ hiện đúng một ngôn ngữ.
{const O='https://opengameart.org/';const cc0=[['AntumDeluge','Bicycle sounds',O+'content/bicycle-sounds'],['FacadeGaikan','Camera shudder',O+'content/camerashudder'],['IgnasD','High traffic road sounds',O+'content/high-traffic-road-sounds'],['SketchMan3','Wind whoosh loop',O+'content/wind-whoosh-loop'],['JaggedStone','Loopable dungeon ambience (upstream of Wind whoosh loop)',O+'content/loopable-dungeon-ambience'],['Yaroslav_Novikov','Car 1',O+'content/car-1-1'],['Yaroslav_Novikov','Car signal',O+'content/car-signal'],['kindland','Sound pack #22231',O+'node/22231'],['looneybits','Car engine start up 02',O+'content/car-engine-start-up-02'],['pauliuw','Dog sounds',O+'content/dog-sounds'],['rubberduck','100 CC0 SFX',O+'content/100-cc0-sfx'],['rubberduck','100 CC0 SFX #2',O+'content/100-cc0-sfx-2']];
const kenney=[['Impact sounds','impact-sounds'],['Interface sounds','interface-sounds'],['Music jingles','music-jingles'],['RPG audio','rpg-audio']];
const c=card('audio-credits',t('Ghi công âm thanh','Audio credits'),'u3-speaker');
const p1=el('p',null,t('Hiệu ứng và âm môi trường dùng các nguồn ','Sound effects and ambience use these '),el('a',{href:'https://creativecommons.org/publicdomain/zero/1.0/',text:'CC0 1.0'}),t(' sau. Một số bản được cắt, ghép, đổi cao độ và cân âm để dùng trong phố.',' sources, edited, mixed, pitched and levelled for the city.'));c.append(p1);
const ul=el('ul',{class:'credits'});c.append(ul);
const row=(who,links)=>{const li=el('li',null,el('strong',{text:who+' — '}));links.forEach(([label,href],i)=>{if(i)li.append(' · ');li.append(el('a',{href,text:label}));});ul.append(li);};
row('Kenney',kenney.map(([label,slug])=>[label,'https://kenney.nl/assets/'+slug]));
for(const [who,label,href] of cc0)row(who,[[label,href]]);
c.append(el('p',{text:t('Còi xe được tổng hợp bằng WebAudio. Giọng người trong phố là giọng AI đã được nghe và duyệt từng câu. Nhạc nền hiện tắt.','Vehicle horns are synthesized with WebAudio. City voices are AI voices reviewed line by line. Background music is currently off.')}));}
function search(){const term=fold($('search').value.trim());let shown=0;for(const section of root.children){const hit=!term||fold(section.textContent).includes(term);section.hidden=!hit;const a=toc.querySelector(`a[href="#${section.id}"]`);if(a)a.hidden=!hit;if(hit)shown++;}$('empty').hidden=shown>0;}
$('search').addEventListener('input',search);
if(location.hash){try{document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();}catch{/* Ignore malformed external fragment; the guide is still readable. */}}
document.documentElement.classList.add('guide-ready');
