await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
import {gitHas} from './helpers/env_gate.mjs';
const {execFileSync}=await import('node:child_process');
const {default:vm}=await import('node:vm');
const THREE=await import('../lib/three.module.js');
const actions=await import('../js/discover_actions.js');
const uiText=await import('../js/shared/ui_text.js');
const dom=await import('../js/ui/hud-dom.js');
const {cleanStamps,SOLO_KEY}=await import('../js/tour/progress.js');
const {withTestDOM,turn,deferred}=await import('../tools/qa/i1d_test_support.mjs');
const {LIFE_POINTS}=await import('../js/shared/life.js');
const {FISHING_SPOTS,CHECKINS}=await import('../js/shared/life2.js');
const {KITE_SPOTS}=await import('../js/shared/kite_spots.js');
const {interiorPlaces,GOODS,MALL_ZONES,ARCADE}=await import('../js/shared/interior.js');
const {checkBoardText}=await import('../js/shared/board_text.js');
const {focusText}=await import('../js/ui/soft_focus.js');
const questModel=await import('../js/phone/quest-model.js');
const read=p=>process.env.PUBFIX1_BASE&&p.startsWith('js/')?(assert.ok(gitHas(process.env.PUBFIX1_BASE+':'+p)),execFileSync('git',['show',process.env.PUBFIX1_BASE+':'+p],{encoding:'utf8',timeout:30000})):fs.readFileSync(p,'utf8');
const evaluate=(src,deps,result)=>new Function('deps','let {'+Object.keys(deps).join(',')+'}=deps;\n'+src.replace(/^import [^\n]*\n/gm,'').replace(/\bexport /g,'').replaceAll('import.meta.url',JSON.stringify(new URL('../js/interior/index.js',import.meta.url).href))+'\nreturn '+result+';')(deps);

// Reuse established DOM boundaries; the runtime source alone is replayed from the pinned base.
function discoverFixture(){
  const s=fs.readFileSync('tests/phoneact.test.mjs','utf8');
  return evaluate(s.slice(s.indexOf('const spots='),s.indexOf("test('PHONEACT"))
    .replace('await init(game);','game.world={npcSpots:{guide:[26,120]}};await init(game);'),
    {read,readFileSync:fs.readFileSync,THREE,actions,uiText,...dom,LIFE_POINTS,FISHING_SPOTS,CHECKINS,KITE_SPOTS,interiorPlaces,assert},'harness');
}
test('PUBFIX1 H01 photo NPC and sign open the photographer contract, not a free camera',async()=>{
  const h=await discoverFixture()({online:true,canPhoto:true}),spot=h.game.experience.spots.find(s=>s.id==='photo-job-opera');
  h.game.pState.pos={x:spot.x,z:spot.z};
  h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game)).find(e=>e.experienceSource===spot.source).run(h.game);
  assert.deepEqual(h.calls.job,['photographer']);assert.equal(h.calls.photo,0);
  h.document.getElementById('experienceSigns').children.find(n=>n.textContent?.includes('chụp ảnh')).onclick();assert.deepEqual(h.calls.job,['photographer','photographer']);
  // The harness indexes its source catalog by identity; use the rendered node for the cloned anchor only.
  assert.equal(h.calls.photo,0);
});
test('PUBFIX1 M01 guide route and E interaction share the live Linh anchor',async()=>{
  const h=await discoverFixture()({online:true}),spot=h.game.experience.spots.find(s=>s.id==='guide-opera');
  assert.deepEqual([spot.x,spot.z],[26,120]);
  h.game.pState.pos={x:26,z:120};assert.ok(h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game)).some(e=>e.experienceSource===spot.source));
});

function hudFixture(){
  const s=fs.readFileSync('tests/hud_pc.test.mjs','utf8');
  const code=s.slice(s.indexOf('function perimeter('),s.indexOf('const tick=')).replace('return {state,body,ready:', 'return {events:windowEvents,state,body,ready:');
  const deps={fs:{readFileSync:read},vm,...dom,cleanStamps,SOLO_KEY};return new Function('deps','const {'+Object.keys(deps).join(',')+'}=deps;'+code+';return perimeter;')(deps)();
}
test('PUBFIX1 M02 balance event refreshes before 60 seconds and rejects stale/other-owner reads',async()=>{
  const h=hudFixture(),update=()=>h.update({playerId:'a'}),balance=()=>h.find('u3-pc-money').lastElementChild.textContent;
  update();await turn();h.state.reads[0]({ok:true,data:{balance:150000}});await turn();assert.equal(balance(),'150.000 đ');
  h.events.get('hp3d:balance-changed')?.({detail:{account:'b'}});update();await turn();assert.equal(h.state.reads.length,1);
  h.events.get('hp3d:balance-changed')?.({detail:{account:'a'}});update();await turn();assert.equal(h.state.reads.length,2);
  h.events.get('hp3d:balance-changed')?.({detail:{account:'a'}});h.state.reads[1]({ok:true,data:{balance:149000}});await turn();assert.equal(balance(),'150.000 đ');
  update();await turn();h.state.reads[2]({ok:true,data:{balance:148000}});await turn();assert.equal(balance(),'148.000 đ');
});
test('PUBFIX1 M03 a stamp refreshes the mounted trip card and unmount releases the listener',()=>withTestDOM(async({host,doc})=>{
  const oldFetch=globalThis.fetch;let owned=[],reads=0,mounts=0;
  const catalog={stamps:[{id:'one',landmarkId:'one',displayOrder:1,name:{vi:'Một',en:'One'},caption:{vi:'Điểm một',en:'First stop'}}]};
  globalThis.fetch=async()=>({ok:true,json:async()=>catalog});
  const mount=evaluate(read('js/phone/quests.js'),{...questModel,icon:()=>doc.createElement('i'),quests:{},discoveredCount:()=>0,PLAY_LANDMARKS:[],LANDMARKS:[],NPC_DATA:[],setDestination(){},experienceSpots:()=>[],experienceTried:()=>new Set()},'mountQuests');
  let release;
  try{
    release=mount(host,{lang:'en',game:{readTourStamps:async()=>{reads++;return owned;},mountStory(){mounts++;}},openApp(){}},{tab:'tour'});
    await turn();assert.match(host.textContent,/0\/1 stamps/);
    owned=['one'];window.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail:{total:1}}));await turn();
    assert.match(host.textContent,/1\/1 stamps/);assert.equal(mounts,1,'a stamp must not remount the story');
    release();release=null;const before=reads;window.dispatchEvent(new CustomEvent('hp3d:stamp-added'));await turn();assert.equal(reads,before);
  }finally{release?.();globalThis.fetch=oldFetch;}
}));

test('PUBFIX1 M04 musician renders server beats, reset, completion, and blocks premature submit',()=>withTestDOM(async({host,doc})=>{
  const src=read('js/dot3q.js'),start=src.indexOf('  function renderMenu()'),end=src.indexOf('  function bookData(',start);
  let response={ok:true,data:{beats:7,complete:false}},finished=0;
  const offer={jobId:'musician',available:true,offerId:'music-fixture',status:'accepted',level:1,route:[{work:['beat']}]};
  const musicProgress=new Map([[offer.offerId,{beats:0,complete:false}]]);
  const deps={...dom,actions:host,notice:doc.createElement('p'),choice:false,online:true,qnet:{enabled:()=>true,workJob:async()=>response,finishJob:async()=>{finished++;return {ok:true};},sync:async()=>{},jobs:async()=>({ok:true,data:{jobs:[{...offer,status:'done'}]}})},
    ctx:{story30:true,signs:[],cam:{yaw:0},ui:{toast(){}},net:{economyAccountId:()=> 'a'}},copy:(vi,en)=>en,button:(host,text,run)=>{const b=doc.createElement('button');b.textContent=text;b.onclick=run;host.append(b);return b;},
    offers:[offer],JOB_IDS:['musician'],jobNames:{musician:['Nhạc công','Musician']},musicProgress,icon:()=>doc.createElement('i'),openBook(){},openStory(){},openPhoto(){},prefs(){},closeMenu(){},backup:false,busy:false,destroyed:false,emit(){},unavailable(){}};
  const render=evaluate(src.slice(start,end),deps,'renderMenu');render();
  const beat=()=>host.querySelectorAll('button').find(b=>/Play beat/.test(b.textContent));
  const submit=()=>host.querySelectorAll('button').find(b=>/Submit work/.test(b.textContent));
  assert.match(host.textContent,/0\/31/);assert.match(host.textContent,/2–3 seconds/);assert.equal(submit().disabled,true);
  await beat().onclick();assert.match(host.textContent,/7\/31/);assert.equal(submit().disabled,true);
  response={ok:false,error:'not_eligible'};await beat().onclick();assert.match(host.textContent,/0\/31/);assert.match(host.textContent,/reset the sequence/);
  response={ok:true,data:{complete:true}};await beat().onclick();assert.match(host.textContent,/31\/31/);assert.equal(beat().disabled,true);assert.equal(!!submit().disabled,false);assert.equal(finished,0);
}));
test('PUBFIX1 M05 both invalid fields and nickname collision retain coarse-pointer focus',()=>{
  const src=read('js/entry.js'),failure=src.match(/if\(!nameValid\)\{[^\n]+/)[0];
  const prior=globalThis.matchMedia;let focused=0;const input={tagName:'INPUT',focus:()=>focused++,scrollIntoView(){}};
  try{globalThis.matchMedia=()=>({matches:true});for(const [nameValid,ageValid]of [[false,true],[true,false]])new Function('nameValid','ageValid','nameInput','yearInput','focusText',failure)(nameValid,ageValid,input,input,focusText);assert.equal(focused,0);
    globalThis.matchMedia=()=>({matches:false});new Function('nameValid','ageValid','nameInput','yearInput','focusText',failure)(true,false,input,input,focusText);assert.equal(focused,1);
  }finally{globalThis.matchMedia=prior;}
});
test('PUBFIX1 M06 shop controls, goods and roster use English and moderated names',()=>withTestDOM(async({doc})=>{
  doc.documentElement.lang='en';
  const src=read('js/interior/index.js');
  const globals=src.slice(src.includes('const LABELS=')?src.indexOf('const LABELS='):src.indexOf('const e='),src.indexOf('export function initInteriors'));
  const body=(src.match(/ const labelButton=[^\n]+/)?.[0]||'')+src.slice(src.indexOf(' function refresh(){'),src.indexOf(' async function purchase'))+src.slice(src.indexOf(' function mount(){'),src.indexOf(' function render(renderer)'));
  const labels=JSON.parse(fs.readFileSync('content/dot3q/interior_labels.json','utf8'));
  const deps={...uiText,checkBoardText,LABELS_JSON:labels,GOODS,MALL_ZONES,ARCADE,getV2Enabled:()=>false,room:{place:{kind:'shop',type:'TẠP HOÁ',label:'TẠP HOÁ'},people:[{display_name:'Khách Phố',cell:0}],cell:0,shard:0,messages:[],items:[]},
    online:true,account:'a',pending:null,itemSignature:'',panel:null,roster:null,chat:null,game:{ui:{toast(){}}},tr:(vi,en)=>en,leave(){},move(){},openPhone(){},purchase(){},mountClubRoom(){}};
  evaluate(globals+body+'const button=(h,t,f)=>e("button",t,h);mount();',deps,'panel');
  assert.match(doc.body.textContent,/Home furniture/);assert.match(doc.body.textContent,/Stall ingredients/);assert.match(doc.body.textContent,/First aid kit/);assert.match(doc.body.textContent,/Players: Khách Phố · Room 1/);
  assert.doesNotMatch(doc.body.textContent,/Nội thất cho nhà|Nguyên liệu quán|Người chơi/);
  const {checkContent,releaseText}=await import('../tools/build_pages.mjs');
  const {stageRules}=await import('./pages/rgclean3_shared.mjs');
  const rules=stageRules(p=>fs.readFileSync(p,'utf8'),new URL('../',import.meta.url));
  assert.deepEqual(checkContent('js/interior/index.js',releaseText('js/interior/index.js',src).check,rules,src).errors,[],'translated runtime text also passes the real release provenance gate');
}));
test('PUBFIX1 M07 no fixed-day promise; server reason/time and linked-account condition are displayed',()=>{
  const src=read('js/i18n.js');assert.doesNotMatch(src,/Tài khoản mới dùng câu soạn sẵn trong ngày đầu|New accounts use preset phrases on their first day/);
  const mod=evaluate(src,{talentStringsA:{},talentStringsB:{},talentUiStrings:{},talentRoleStrings:{},talentGroupStrings:{},VI_VOICE:{},EN_VOICE:{},VI_DOT1:{chatMode_9:'Giới hạn'},EN_DOT1:{chatMode_9:'Limited'},VI_DOT2:{},EN_DOT2:{}},'{chatTrustHint,setLang}');
  const prior=globalThis.document;globalThis.document={documentElement:{},querySelectorAll:()=>[]};
  try{for(const locale of ['vi','en']){mod.setLang(locale);const hint=mod.chatTrustHint({reason:2,waitS:259200,caps:{freeSay:false}},{mode:'preset',reason:2,waitMin:4320});assert.match(hint,/4320/);assert.match(hint,locale==='en'?/linked account/:/liên kết tài khoản/);assert.equal(mod.chatTrustHint({caps:{freeSay:true}},{mode:'free'}),'');}
    const callbacks={},note={textContent:'',classList:{toggle(){}}};let released=0;
    globalThis.document.getElementById=id=>id==='chatModeNote'?note:null;
    const dot=read('js/dot3q.js'),region=dot.slice(dot.indexOf('  let chatMode;'),dot.indexOf('  function prefs('));
    evaluate(region,{off:[],chatTrustHint:mod.chatTrustHint,ctx:{net:{social:{trust:()=>({reason:2,waitS:0,caps:{freeSay:false}}),on:()=>()=>{}},chat:()=>({modeState:()=>({mode:'preset',reason:2,waitMin:4320})})}},on:(key,fn)=>{callbacks[key]=fn;return ()=>released++;}},'null');
    callbacks.frame();assert.match(note.textContent,/4320/);assert.equal(released,1,'initial CHAT_MODE is read even when it predates quest installation');
  }
  finally{globalThis.document=prior;}
});
test('PUBFIX1 L01 landing announces open beta in Vietnamese and English',()=>{
  const src=read('js/brand.js'),strings=evaluate(src.slice(src.includes('const releaseStatus=')?src.indexOf('const releaseStatus='):src.indexOf('export const strings ='),src.indexOf('if (PUBLIC_SOLO)')) ,{},'strings');
  assert.match(strings.vi.status,/Bản thử nghiệm mở/);assert.match(strings.en.status,/Open beta/);assert.doesNotMatch(strings.en.status,/Closed test/);
});
test('PUBFIX1 L02 map place card uses localized experience kind',()=>{
  const src=read('js/map2/index.js'),kinds=src.match(/const EXPERIENCE_KINDS=.+;/)[0],line=src.split('\n').find(s=>s.includes("const kind=$('map2PlaceKind')"));
  for(const [lang,expected]of [['vi','Hướng dẫn'],['en','Guide']]){const node={};evaluate(kinds+'\n'+line,{lang,state:{destination:{kind:'guide'}},stamp:null,$:()=>node,domHidden(){},domText:(n,t)=>n.text=t,local:(vi,en)=>lang==='en'?en:vi},'null');assert.equal(node.text,expected);}
});
