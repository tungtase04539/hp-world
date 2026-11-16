// Small eager bridge. The renderer, obstacle table and HUD stylesheet load only after a valid first launch.
import {KITE_SPOTS,kiteSpotById} from '../shared/kite_spots.js';
import {kiteSkyOk} from '../shared/kite.js';
import {addInteraction} from '../gamehooks.js';
import {KITES,ownsGear,KITE_FIELDS} from '../shared/life2.js';
// Legacy fields whose id now names a generated spot elsewhere (square: (60,80) -> opera spot 67 m away). Discover pins
// still point at the legacy coordinate; once LIFE2 hands over (useKite) its 85 m prompt is gone, so route from there.
const LEGACY=KITE_FIELDS.map(f=>({f,s:KITE_SPOTS.find(s=>s.id===f.id&&Math.hypot(s.x-f.x,s.z-f.z)>s.r-2)})).filter(x=>x.s);
const IDS=KITES.map(k=>k.id);
const en=()=>globalThis.document?.documentElement?.lang==='en';
const tr=(vi,eng)=>en()?eng:vi;
export function init(game,options={}){
  const memory={best:0,flights:0,lastKite:null},labels=KITE_SPOTS.map(s=>['<b>E</b> — Thả diều: '+s.vi,'<b>E</b> — Fly a kite: '+s.en]);
  const cityx=new URLSearchParams(globalThis.location?.search||'').get('cityx')==='1';
  let world=null,loading=null,pending=false,disposed=false,epoch=0,remote=[],items=[];
  let feats=null,featLoading=null,practice=null,featEpoch=0,flightStarted=null,featFlight=false;
  const featEnabled=()=>game.v2?.getV2Enabled?.()===true;
  // The flag is resolved before the dynamic feature import or its port I/O.
  async function feature(){
    if(disposed||!featEnabled())return null;
    if(feats?.current())return feats;
    if(featLoading)return featLoading;
    featLoading=(async()=>{
      const module=await import('../v2/kite_feats.js');if(disposed||!featEnabled())return null;
      feats=module.startKiteFeats(game,{...game.kiteFeatPorts,partner(row){practice=row;composeRemote();game.kiteFeatPorts?.partner?.(row);}});
      return feats;
    })();
    try{return await featLoading;}catch{return null;}finally{featLoading=null;}
  }
  const featObserver={
    // begin owns the ready wait; a late import cannot start an ended flight.
    begin(spotId,kiteId){
      flightStarted=performance.now();featFlight=kiteId!=='life2_kite_giay';
      const token=++featEpoch;if(!featFlight)return;
      void feature().then(f=>{if(!disposed&&token===featEpoch&&f?.current())void f.begin(spotId,kiteId);});
    },
    update(dt,steer,lineInput){feats?.update(dt,steer,lineInput);},
    // Removing practice restores live peers before discarding this flight's rows.
    end(reason){featEpoch++;if(featFlight)void feats?.end(reason);featFlight=false;if(flightStarted!==null){const seconds=(performance.now()-flightStarted)/1000;flightStarted=null;game.life2?.kitePause?.({seconds,reason});}remote=[];},
    cleanup(){featEpoch++;world=null;practice=null;return feats?.dispose();},
    get setRemote(){return feats?.current()||practice?setRemote:null;},
  };
  function composeRemote(){
    if(disposed)return;
    if(!practice){world?.setRemote(remote);return;}
    const p=game.pState.pos,cap=[2,4,6,8][Math.max(0,Math.min(3,game.tier??0))];
    const visible=remote.filter(r=>Number.isFinite(Number(r.x))&&Number.isFinite(Number(r.z))&&Number.isFinite(Number(r.line)))
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,cap-1);
    world?.setRemote([...visible,practice]);
  }
  const message=text=>game.ui?.toast?.(text);
  const load=options.load||(()=>import('./kite_world.js'));
  const entry={kind:'kite',experienceSource:'',experienceKind:'kite',label:'',d:0,run:()=>open({spotId:nearest(game.pState.pos)?.id})},entries=[entry];
  const way={kind:'kite',experienceSource:'',experienceKind:'kite',label:'',d:0,spot:'',run:()=>open({spotId:way.spot})},ways=[way];
  const wayLabels=LEGACY.map(x=>['<b>E</b> — Đường tới bãi thả diều: '+x.s.vi,'<b>E</b> — Way to the kite field: '+x.s.en]);
  // @frame
  function nearest(pos){
    let best=null,d=Infinity;
    for(let i=0;i<KITE_SPOTS.length;i++){
      const s=KITE_SPOTS[i];if(s.zone==='cityx'&&!cityx)continue;
      const q=Math.hypot(pos.x-s.x,pos.z-s.z);
      if(q<=s.r-2&&q<d){best=s;d=q;}
    }
    return best;
  }
  // @endframe
  async function owned(){
    if(game.life2?.count)return IDS.filter(id=>ownsGear(id,game.life2.count(id)));
    if(game.net?.online){
      const r=await game.net.life2();if(!r?.ok)return IDS.filter(id=>ownsGear(id,0));
      items=r.data?.items||[];setRemote(r.data?.nearbyKites||[]);
      return IDS.filter(id=>ownsGear(id,items.find(x=>x.item_id===id)?.quantity));
    }
    try{const save=JSON.parse(globalThis.localStorage?.getItem('hp3d.life2.solo.v1')||'null');return IDS.filter(id=>ownsGear(id,save?.items?.[id]));}catch{return IDS.filter(id=>ownsGear(id,0));}
  }
  async function route(s){
    if(options.route)return options.route(s);
    const m=await import('../map2/index.js');m.setDestination({id:'kite_'+s.id,label:en()?s.en:s.vi,x:s.x,z:s.z});
  }
  async function open(params={}){
    if(disposed||pending||world?.active())return false;
    const id=typeof params==='string'?params:params.spotId??params.source??params.field??params.id;
    const spot=(id&&kiteSpotById(id))||nearest(game.pState.pos);
    if(!spot||spot.zone==='cityx'&&!cityx)return false;
    if(Math.hypot(game.pState.pos.x-spot.x,game.pState.pos.z-spot.z)>spot.r-2){await route(spot);return false;}
    if(!kiteSkyOk(game.weather?.current)){message(tr('Trời mưa, để hôm khác','Rain today. Fly another day.'));return false;}
    if(world&&!world.canLaunch()){message(tr('Đợi 5 giây rồi thả lại','Wait 5 seconds before relaunching'));return false;}
    const token=epoch;pending=true;
    try{
      const list=await owned();if(disposed||token!==epoch)return false;
      if(!list.length){
        message(tr('Chưa có diều · mua ở Chợ Sắt','No kite yet · buy one at Chợ Sắt'));
        if(options.market)await options.market();else{const {MARKET}=await import('../shared/life2.js');await route(MARKET);}
        return false;
      }
      const last=game.life2?.progress?.('kite')?.lastKite??memory.lastKite;
      const equipped=game.life2?.equip?.kite;
      const kiteId=list.includes(params.kiteId)?params.kiteId:list.includes(equipped)?equipped:list.includes(last)?last:'life2_kite_giay';
      loading??=load().catch(e=>{loading=null;throw e;});const module=await loading;
      if(disposed||token!==epoch)return false;
      if(featEnabled())void feature();
      if(disposed||token!==epoch)return false;
      world??=await module.createKiteWorld(game,{linked,memory,featObserver});
      if(disposed||token!==epoch){world.destroy();world=null;return false;}
      composeRemote();
      const started=await world.start(spot,kiteId);
      if(!started)featObserver.end('abort');
      return started;
    }catch{message(tr('Chưa mở được diều. Thử lại nhé.','Could not open the kite. Please retry.'));return false;}
    finally{pending=false;}
  }
  function setRemote(list){remote=Array.isArray(list)?list:[];composeRemote();}
  function stop(reason){epoch++;return world?.endFlight(reason);}
  function directory(host,ctx){
    const heading=document.createElement('h3');heading.textContent=tr('Thả diều ngoài trời','Fly a kite outdoors');heading.style.fontFamily='var(--font-display)';host.append(heading);
    const list=document.createElement('section');list.className='a4-life-list';host.append(list);
    const glyph=(path)=>{
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS('http://www.w3.org/2000/svg','path');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',path);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.75');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');svg.append(p);return svg;
    };
    const ordered=KITE_SPOTS.filter(s=>s.zone==='core'||cityx).sort((a,b)=>Math.hypot(a.x-game.pState.pos.x,a.z-game.pState.pos.z)-Math.hypot(b.x-game.pState.pos.x,b.z-game.pState.pos.z));
    for(const s of ordered.slice(0,8)){
      const row=document.createElement('article');row.className='a4-life-row';
      // The same self-drawn 24 px path as Claude Design ic-tha-dieu, coloured by the phone tokens.
      row.append(glyph('M14 3l6 6-6 6-6-6zM14 3v12M8 9h12M8 9c-2 4-1 8-4 12M6 15l-2 1M5 18.5l-2-.5'));
      const words=document.createElement('div'),button=document.createElement('button');button.type='button';button.className='pc-btn a4-life-name';
      const here=Math.hypot(game.pState.pos.x-s.x,game.pState.pos.z-s.z)<=s.r-2;
      button.textContent=en()?s.en:s.vi;button.title=button.textContent;if(here)button.dataset.coach='life.kite.fly';
      const distance=document.createElement('small');distance.textContent=here?tr('Đang ở bãi · thả diều','At the field · fly a kite'):Math.round(Math.hypot(s.x-game.pState.pos.x,s.z-game.pState.pos.z))+' m';
      button.addEventListener('click',()=>{if(here){ctx?.close?.();void open({spotId:s.id});}else{void route(s);ctx?.openApp?.('maps');}});
      words.append(button,distance);row.append(words);
      const go=document.createElement('button');go.type='button';go.className='pc-btn a4-life-route';go.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+button.textContent);
      go.append(glyph('M3 11l18-8-8 18-2-8-8-2z'));go.addEventListener('click',()=>{void route(s);ctx?.openApp?.('maps');});row.append(go);list.append(row);
    }
    return ()=>{};
  }
  const provider={directory,nearest,open,setRemote,active:()=>!!world?.active(),stop};
  const linked=typeof game.life2?.useKite==='function';game.life2?.useKite?.(provider);
  // @frame
  function interaction(pos){
    if(disposed||pending||world?.active()||game.pState.mounted||game.pState.phoneOpen||game.photoMode||game.interior?.active)return null;
    const s=nearest(pos);
    if(!s){
      for(let i=0;i<LEGACY.length;i++){
        const q=Math.hypot(pos.x-LEGACY[i].f.x,pos.z-LEGACY[i].f.z);
        if(q<=85){way.experienceSource=LEGACY[i].f.id;way.spot=LEGACY[i].s.id;way.label=wayLabels[i][en()?1:0];way.d=q;return ways;}
      }
      return null;
    }
    entry.experienceSource=s.id;entry.label=labels[KITE_SPOTS.indexOf(s)][en()?1:0];entry.d=Math.hypot(pos.x-s.x,pos.z-s.z);
    return entries;
  }
  // @endframe
  const off=addInteraction(interaction);
  provider.destroy=()=>{disposed=true;stop('destroy');off();world?.destroy();world=null;return featObserver.cleanup();};
  game.kite=provider;
  return provider;
}
