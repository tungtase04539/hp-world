// NQMISC2: legacy NQ toast producers use a local adapter with deferred localisation.
import keepsakeCopy from '../../../content/nq/keepsake.json' with {type:'json'};
import drumCopy from '../../../content/nq/drum.json' with {type:'json'};
import {createDrumUI} from '../world/drum_ui.js';
import photoCopy from '../../../content/nq/classphoto.json' with {type:'json'};
import yardCopy from '../../../content/nq/yard_acts.json' with {type:'json'};
import {contentTable} from '../../shared/ui_text.js';
import * as DefaultThree from 'three';
import {makeHumanoid} from '../../character.js';
import {qaAllowed} from '../../qagate.js';
import {on, addInteraction} from '../../gamehooks.js';
import {contentText, uiPlain, uiFormat, userText} from '../../shared/ui_text.js';
import {checkBoardText} from '../board/rules.js';
import {CELL_IDS, L, NQ_EVENT} from '../contract.js';
import {SITE, inSite} from '../site.js';
import {nqSyncEnabled} from '../flag.js';
import {createCeremonyClock, parseCeremonyOverrides, parseCeremonyTable} from '../shared/ceremony.js';
import {createNqInterior} from '../interior/controller.js';
import {installNqWorld} from '../world/interactions.js';
import {anchorsFrom} from '../world/entrances.js';
import {createDoorSigns} from '../world/door_signs.js';
import {createNqCrowd} from '../world/crowd.js';
import {createYardProps} from '../yard/props.js';
import {createYardActs} from '../yard/acts.js';
import {yardLayout} from '../yard/decor.js';
import {createBlackboard} from '../tex/blackboard.js';
import {createFlowers} from '../teachers/flowers.js';
import {createFlowerVase} from '../vase/vase.js';
import {createTeacherRoster} from '../teachers/roster.js';
import {createTeacherTalk} from '../teachers/talk.js';
import {createNqTimeline} from '../timeline/ui.js';
import {createBoardStore} from '../board/store.js';
import {createBoardUI} from '../board/ui.js';
import {createWallStore} from '../wall/wall.js';
import {createWallUI} from '../wall/ui.js';
import {createVisitTracker} from '../visit/tracker.js';
import {createPhotoSpot} from '../visit/photo_spot.js';
import {createKeepsake} from '../visit/keepsake.js';
import {createClassPhoto} from '../classphoto/ui.js';
import {createIdentity} from '../role/identity.js';
import {createRolePicker, shouldPromptOnEnter, ROLES} from '../role/picker.js';
import {createRoleTasks} from '../role/tasks.js';
import {createNqNametag} from '../role/nametag.js';
import {outfitControl} from '../role/outfit.js';
import {createNqUniform} from '../role/uniform.js';
import '../extras/regalia.js';
import {createNqSfx, NQ_PHASE_CUES} from '../audio/sfx.js';
import * as tables from './content.js';
import {createNqDrum} from '../world/drum.js';
import {createNqEmitter} from './events.js';
import {feedBoardLines, feedWallPanels} from './feeds.js';
import {createNqView} from './view.js';
import {ceremonyNotice, ceremonyNoticeText} from './clock.js';
import {createRoomLoader} from './rooms.js';
import {colliderCircles, pushOut} from './collision.js';
import {acquireNqStyle} from './style.js';
import {createCampusGestures} from '../shared/gesture_runtime.js'; // GESTURE1
import {installCalmHud} from '../ui/install-calm.js'; // NQHUD1
import {createNoticeQueue} from '../ui/calm-state.js'; // NQHUD1
import {installNoticeBridge,renderCampusNotice} from '../ui/notices.js'; // NQHUD1
import {noticesBlocked} from '../../ui/notice-center.js'; // SPAWN1: respect existing entry dialogs and active text input.


// TEACHER1: the literature teacher receives flowers beside the tribute stall; the guard stands to its gate side.
export const STALL_TEACHER_ID='nq_t03', STALL_GUARD_SIDE=2.1;
export async function createInstallation(game, opts={}) {
  if (!game?.scene?.add || !game?.interior?.adopt || !game?.pState?.pos) throw new TypeError('nq_invalid_host');
  const win=opts.win ?? globalThis.window, doc=opts.doc ?? globalThis.document, THREE=opts.THREE ?? DefaultThree;
  const now=opts.now ?? Date.now, search=opts.search ?? win.location?.search ?? '', tier=opts.tier ?? game.tier ?? 0;
  let prompted=false, qaFrame=null, calm=null, calmStamp=-Infinity; // NQHUD1
  let storage=opts.storage;
  if (storage===undefined) { try {storage=win.localStorage;} catch {storage=null;} }
  const lang=()=>doc.documentElement?.lang==='en'?'en':'vi', localise=pair=>L(pair,lang());
  const canFreeSay=()=>{try{return game.net?.social?.trust?.()?.caps?.freeSay===true;}catch{return false;}};
  const canReadFree=()=>{try{return game.net?.social?.trust?.()?.caps?.readFree===true;}catch{return false;}};
  // NQMISC2: only NQ clients receive this UI adapter; the street UI is untouched.
  const noticePairs=[contentTable(photoCopy,'content/nq/classphoto.json').labels.moment,contentTable(yardCopy,'content/nq/yard_acts.json').salute.done,tables.interior.unavailable,contentTable(keepsakeCopy,'content/nq/keepsake.json').labels.failed];
  const drumNotices=contentTable(drumCopy,'content/nq/drum.json');
  const nqGame=Object.create(game,{ui:{value:Object.create(game.ui??null)},
    // INT-NIGHT: class photo writes photoMode; it must reach the host (render camera, input block, nametag).
    photoMode:{get:()=>game.photoMode,set:value=>{game.photoMode=value;}}});
  Object.defineProperty(nqGame.ui,'toast',{value:text=>{const pair=noticePairs.find(p=>p&&(text===p.vi||text===p.en));notice(()=>pair?uiPlain(contentText(pair,lang())):text);}});
  const bus=createNqEmitter(win), emit=bus.emit, hooks=game.hooks ?? {on,addInteraction}, removers=[];
  const ceremony=parseCeremonyTable(tables.ceremony), overrides=parseCeremonyOverrides(search,{flagOn:true});
  let stamp=now(), previous=null, phaseKey=null, cueKey=null, dead=false, disposal=null, holding=null, crowd=null, crowdKey=null, syncResource=null;
  const clock=createCeremonyClock({now:()=>stamp,table:ceremony,overrides});
  let ceremonyState=clock.state();
  const effectiveNow=()=>clock.nowMs(), identity=createIdentity({storage,now:effectiveNow,emit});
  // GESTURE1: all campus post-animation ownership is disposed with this installer.
  const gestures=createCampusGestures({THREE,game,tier,now:effectiveNow,inCampus:inSite,getPhase:()=>ceremonyState.phase,makeHumanoid,canvas:()=>doc.createElement('canvas')});removers.push(()=>gestures.dispose());
  const boardStore=createBoardStore({storage,now:effectiveNow}), wallStore=createWallStore({storage,now:effectiveNow});
  let boardEntries=[],wallEntries=[], schoolEntered=false;
  let mergeEntries=(local,remote)=>[...local,...remote];
  const pendingPosts=new Map();
  const sync={
    post(entry){
      if(dead)return Promise.resolve({ok:false});
      if(!syncResource?.push){pendingPosts.set(entry.id??`${entry.surface??'wall'}:${pendingPosts.size}`,entry);return Promise.resolve({ok:false});}
      return Promise.resolve(syncResource.push(entry.surface??'wall',entry)).then(result=>{refresh();return result;}).catch(()=>({ok:false}));
    },
    pull(surface){
      if(dead||!syncResource?.pull)return Promise.resolve({ok:false});
      return Promise.resolve(syncResource.pull(surface)).then(result=>{refresh();return result;}).catch(()=>({ok:false}));
    }
  };
  const merged=surface=>mergeEntries((surface==='wall'?wallStore:boardStore).list(),syncResource?.remote?.(surface)??(surface==='wall'?wallEntries:boardEntries)).filter(row=>row.kind!=='free'||canReadFree());
  const boardView={...boardStore,list:()=>merged('board')}, wallView={...wallStore,list:()=>merged('wall')};
  boardView.syncStatus=wallView.syncStatus=()=>syncResource?.status?.()??'local'; // NQBOARD3
  const messages=()=>feedBoardLines({entries:merged('board'),seed:tables.board_seed,templates:tables.board_templates,lang:lang(),canFreeSay:canReadFree()});
  const panels=()=>feedWallPanels({entries:merged('wall'),seed:tables.wall_seed});
  const flowers=createFlowers({storage,now:effectiveNow,events:win,teacherIds:tables.teachers.teachers.map(t=>t.id)});
  const vase=createFlowerVase({win,doc,storage,now:effectiveNow,lang,tier,search,net:game.net,identity,getCell:()=>controller.cell,inSchool:()=>controller.active||inSite(game.pState.pos.x,game.pState.pos.z),onChange:()=>refresh(),qa:qaAllowed(win.location),ready:()=>ready});removers.push(()=>vase.dispose());
  const tracker=createVisitTracker({content:tables.visit,events:win,storage,now:effectiveNow,titles:null,v2Enabled:()=>game.v2?.getV2Enabled?.()===true,isInside:()=>controller.active||inSite(game.pState.pos.x,game.pState.pos.z)});
  const photo=createPhotoSpot({...SITE.photo,events:win,emit});
  const tasks=createRoleTasks({identity,storage,now:effectiveNow,emit,events:win,lang,seats:tables.classroom.seats,
    anchors:{duty_board:tables.classroom.pointsOut.find(p=>p.id==='duty_board')},getPos:()=>controller?.active?{...controller.snapshot.player,cell:controller.cell}:game.pState.pos});
  // FB-NQID: set by the identity sync while the server holds the player's own name for review.
  let namePending=false;const nameHeld=()=>{if(!namePending)return false;try{const r=identity.get();return !!r?.name&&(r.role==='student'||r.role==='alumni'&&r.share!==false);}catch{return false;}};
  const picker=createRolePicker({doc,L:localise,identity,now:effectiveNow,onDone:()=>refresh(),pending:()=>namePending});
  const timeline=createNqTimeline({doc,win,lang,emit,now:effectiveNow,storage,history:tables.history,plaques:tables.plaques,getPhase:()=>ceremonyState.phase,getCell:()=>controller.cell,cellData:()=>rooms.live.get(CELL_IDS.TRUYEN_THONG)?.cell,openPanel:id=>controller.cell===CELL_IDS.TRUYEN_THONG&&walkTo(id)?controller.act(id):false,teacherRig:()=>rooms.live.get(CELL_IDS.TRUYEN_THONG)?.roster?.teachers?.[0]?.rig});removers.push(()=>timeline.dispose());
  const talk=createTeacherTalk({document:doc,L:localise,content:tables.teachers,flowers,extraActions:timeline.actionsFor,onGive:giveToTeacher}); // GESTURE1
  const sfx=createNqSfx({doc,AudioContext:opts.AudioContext ?? (Object.hasOwn(opts,'AudioContext')?null:win.AudioContext ?? win.webkitAudioContext)});
  const view=createNqView({doc,win,content:tables.integration,interior:tables.interior,captions:tables.captions,lang,onRole:()=>picker.open('panel'),visit:tables.visit,onTasks:()=>{view.activities(ROLES,tasks.available(),tasks.progress(),tables.classroom,tracker.progress(),nameHeld());if(tracker.progress().badge)keepsake.offer(doc.querySelector?.('[data-nq-reader]'))?.addEventListener?.('click',()=>view.close());},onUniform:()=>uniform?.setPreference(!uniform.preference())});
  // NQA34: keepsake card of the earned visit badge (drawn and saved on this device only).
  const badgeYear=()=>new Date(effectiveNow()+7*3600000).getUTCFullYear();
  const keepsake=createKeepsake({doc,win,lang,getYear:badgeYear,allowed:()=>tracker.progress().badge,toast:nqGame.ui.toast,
    getPerson(){const r=identity.get(),name=r?.name?userText(checkBoardText(r.name,{freeSay:true})):null;return name&&r.khoa?{name,khoa:r.khoa}:null;}});removers.push(()=>keepsake.dispose());
  const rooms=createRoomLoader({THREE,tier,tables,now:effectiveNow,emit,makeHumanoid,messages,panels,welcome:()=>tasks.classroomWelcome(),lang});
  const drum=createNqDrum({game,THREE,hooks,doc,win,parent:()=>worldRoot,sfx,tasks,getCeremony:()=>ceremonyState,lang,storage,
    uiFactory:options=>({...createDrumUI(options),toast:key=>notice(()=>uiPlain(contentText(drumNotices,key,lang())))})}); // NQMISC2
  function talkTo(point, ctx) {
    const teacherId=point.o?.teacherId ?? rooms.teacherId(ctx.cell);
    talk.show({teacherId,role:identity.get()?.role,highlightGift:ceremonyState.phase==='flowers'});tasks.metTeacher(teacherId);
  }
  // GESTURE1: the existing flower state/event (including 2D feedback) commits at contact.
  function giveToTeacher(id,commit,cancel) {
    const row=controller.active?rooms.live.get(controller.cell):null,scene=row?.built.group.parent??game.scene;
    const roster=row?.roster??gateRoster,hit=roster.teachers.find(t=>t.id===id),receiver=hit?.rig??yardActs.teacherRig();
    if(!receiver)return false;const panel=talk.root;
    // TEACHER1R: the ao dai model receives with its own clip; while it is still loading the standard receiver poses the old figure.
    const actor=hit?roster.actor?.(id):yardActs.teacherActor?.();
    return gestures.give({receiver,scene,receiverGesture:()=>actor?.flowerReceiver?.()??null,onCancel:cancel,commit:()=>{const result=commit();if(result.ok)sfx.play('bell');return result;},
      alive:()=>talk.root===panel&&(controller.active?rooms.live.get(controller.cell)===row:!row),
      place:spot=>controller.active?controller.setPosition({...spot,yaw:spot.yaw*180/Math.PI}):(game.place?.(spot.x,spot.z,spot.yaw),true)});
  }
  const classroomActs=['class_step','class_switch','class_window','class_door','class_tv','class_clock','class_mic','class_drink','class_shelf'];
  const furnitureHandlers=Object.fromEntries(classroomActs.map(act=>[act,(point,ctx)=>{
    const built=rooms.live.get(ctx.cell)?.built;
    if(!built?.handleAction)throw new TypeError('nq_classroom_missing_handler');
    if(act==='class_step')controller.setPosition({x:point.x,z:point.z,yaw:0});
    const result=built.handleAction(point);
    if(result?.bell)sfx.play('bell');
  }]));
  const host={...game,ui:nqGame.ui,tier,place:(...args)=>game.place?.(...args),interior:{
    get active(){return game.interior.active;},transition:fn=>game.interior.transition(fn),
    adopt(adapter){
      if (!adapter) {holding=null;view.dutyProgress(null);talk.close();view.close();boardUI.close();wallUI.close();sfx.stopAll();cueKey=null;return game.interior.adopt(null);}
      return game.interior.adopt({render(renderer){
        tick(now());const render=renderer.render; // GESTURE1: indoor actor updates happen inside the adapter.
        renderer.render=function(scene,camera){gestures.beforeRender(scene);return render.call(this,scene,camera);};
        try{adapter.render(renderer);}finally{renderer.render=render;}
      },leave:()=>adapter.leave()});
    }
  }};
  // NQENTER1: only pressing a campus door loads the parametrised interior kit.
  const loadEntry=(id,entry)=>entry?import('../rooms/campus.js').then(m=>m.loadCampusRoom(entry,{rooms,tier,lang,night:()=>game.dayNight?.night??0,now:effectiveNow})):rooms.loadRoom(id);
  const controller=createNqInterior(host,{doc,win,now:effectiveNow,emit,strings:tables.interior,loadRoom:loadEntry,outfitControl:()=>outfitControl(),
    ...(!game.player?.n1Status?{makeActor:()=>gestures.makeIndoorBody()}:{}), // GESTURE1: same fallback body, registered for post-animation gestures.
    preferredSeat:()=>controller?.cell===CELL_IDS.LOP_HOC?tasks.progress().assignedSeat:null,
    handlers:{
      ...furnitureHandlers,
      view_exhibit(point,ctx){const entries=rooms.live.get(ctx.cell)?.built.entriesFor(point.id) ?? [];view.reader(entries);for(const entry of entries)emit('exhibit_view',{id:entry.id,cell:ctx.cell});},
      view_names(point,ctx){view.reader(rooms.live.get(ctx.cell)?.built.entriesFor(point.id) ?? []);},view_sources(point,ctx){view.reader(rooms.live.get(ctx.cell)?.built.entriesFor(point.id) ?? []);},
      teacher:talkTo,talk:talkTo,
      write_board(point,ctx){void sync.pull('board');boardUI.open();ctx.gesture?.('write',()=>boardUI.isOpen());},wall(){void sync.pull('wall');wallUI.open();},
      watch_show(point,ctx){const row=rooms.live.get(ctx.cell);if(row){row.manualShow=true;row.built.startShow?.(effectiveNow());sfx.startMelody();}},
      duty(point,ctx){rooms.live.get(ctx.cell)?.built.beginWipe?.();holding={stepId:point.o?.task ?? point.id,cell:ctx.cell,seconds:0};}
    }
  });
  const boardUI=createBoardUI({doc,L:localise,templates:tables.board_templates,seed:tables.board_seed,store:boardView,canFreeSay,emit,now:effectiveNow,getRole:identity.get});
  const wallUI=createWallUI({doc,L:localise,content:tables.wall_seed,templates:tables.board_templates,store:wallView,getRole:identity.get,canFreeSay,emit,now:effectiveNow,sync});
  const chalk=createBlackboard({tier,lang:lang()});
  // NQMISC2: rebuild seasonal lettering through its owner when the locale changes.
  const makeYard=()=>createYardProps({tier,site:SITE,now:effectiveNow,ceremony,getState:()=>ceremonyState,canvas:()=>doc.createElement('canvas'),boardTexture:chalk.texture,lang:lang()});
  let yard=makeYard();
  const worldRoot=new THREE.Group();worldRoot.name='nq_runtime';worldRoot.userData.dyn=true;worldRoot.add(yard.group);game.scene.add(worldRoot);
  const crowdRoot=new THREE.Group();crowdRoot.name='nq_crowd';crowdRoot.position.y=game.surfaceY?.(SITE.yard.centre.x,SITE.yard.centre.z) ?? SITE.groundY ?? 2;worldRoot.add(crowdRoot);
  const layout=yardLayout(SITE), anchors=anchorsFrom(SITE,{stalls:layout.stalls});
  const gateSpot={x:layout.stalls[0].x+Math.sin(layout.stalls[0].yaw*Math.PI/180)*1.65,y:2,z:layout.stalls[0].z+Math.cos(layout.stalls[0].yaw*Math.PI/180)*1.65,yaw:layout.stalls[0].yaw*Math.PI/180};
  // TEACHER1: cô giáo áo dài (nq_t03) đứng trước quầy hoa tri ân nhận hoa; bác bảo vệ lùi sang đầu quầy phía cổng.
  const guardSpot={...gateSpot,x:gateSpot.x+Math.cos(gateSpot.yaw)*STALL_GUARD_SIDE,z:gateSpot.z-Math.sin(gateSpot.yaw)*STALL_GUARD_SIDE};
  const gateRoster=createTeacherRoster({makeHumanoid,tier,teachers:tables.teachers.teachers.filter(t=>t.id==='nq_t04'||t.id===STALL_TEACHER_ID),spots:{nq_t04:guardSpot,[STALL_TEACHER_ID]:gateSpot},parent:worldRoot,focus:()=>game.pState.pos});
  const stallTeacher=gateRoster.teachers.find(row=>row.id===STALL_TEACHER_ID)??null;
  const uniform=game.player?.group ? createNqUniform({rig:game.player,getRole:()=>identity.get()?.role,getPlayer:()=>({...game.pState.pos,mounted:game.pState.mounted||game.pState.ride}),inSchool:(x,z)=>controller.active||inSite(x,z),storage,makeCanvas:()=>doc.createElement('canvas')}) : null;
  const nametag=game.player?.group ? createNqNametag({THREE,parent:game.player.group,lang,night:()=>game.dayNight?.night??0,now:effectiveNow,hidden:()=>!!game.photoMode,makeCanvas:()=>doc.createElement('canvas')}) : null;
  // One line for the chip and chalkboard: invalidate on minute, phase or locale only.
  let clockLine=null, clockPlain='', clockMinute=null, clockPhase=null, clockLang=null;
  const paintChalk=()=>chalk.update(messages(),{header:contentText(tables.classroom,'header',lang()),...vase.yardHeader(),...(clockLine?{clock:clockLine}:{})}); // NQMISC2: localise the fallback header too.
  function syncClock(force=false) {
    const line=ceremonyNoticeText(tables.integration,tables.ceremony,ceremonyNotice(effectiveNow(),ceremony,ceremonyState),lang()), plain=line?uiPlain(line):'';
    if(plain===clockPlain&&!force)return;
    clockPlain=plain;clockLine=line;view.setClock(line);paintChalk();
  }
  const refresh=()=>{if(dead)return;rooms.refresh();paintChalk();boardUI.refresh();wallUI.refresh();};
  // NQQA1: the role picker, the reader/activities card, the teacher dialogue and (NQA34) the keepsake
  // card are modal for the host too: Esc closes them (not the street menu) and WASD waits.
  const overlayOpen=()=>!dead&&(picker.isOpen()||view.isOpen()||talk.root!==null||keepsake.isOpen());
  const offModal=game.ui?.registerModal?.({blocking:true,isOpen:overlayOpen,close(){if(keepsake.isOpen())keepsake.close();else if(picker.isOpen())picker.close();else if(talk.root!==null)talk.close();else view.close();}});
  if(typeof offModal==='function')removers.push(offModal);
  removers.push(acquireNqStyle(doc));tasks.start();refresh();
  // NQA12 visit passport: progress chip, plus a toast and the bell for each finished step or role task.
  const visitDone=new Set(), SHOW_WATCH_S=20;
  let lastCell=null, showSeen=0, showKey=null;
  // NQMISC2: one FIFO for every NQ host toast, translated when displayed.
  const pendingNotices=createNoticeQueue({now}); // NQHUD1: bounded FIFO shared with typed extension notices.
  let badgePending=false;
  // NQHUD2: live host owns the sole FIFO. Older embedded hosts retain their adapter.
  const sharedNotices=typeof game.ui?.enqueueNotice==='function';
  removers.push(installNoticeBridge({win,queue:sharedNotices?{push:item=>game.ui.enqueueNotice('toast',item.render,4000,item.critical?100:50,{reward:item.reward,source:'campus'})}:pendingNotices,inside:()=>sharedNotices||controller.active||inSite(game.pState.pos.x,game.pState.pos.z),flush:flushNotices}));
  const stepToastBlocked=()=>calm?.isOpen()||calm?.activity?.()||badgePending||overlayOpen()||boardUI.isOpen()||wallUI.isOpen()|| // NQHUD1
    [...doc.querySelectorAll?.('[data-nq-timeline], [data-nq-classphoto], .nq-classphoto-preview, [data-nq-reader], [data-nq-keepsake], [data-nq-teacher-id], [aria-labelledby="nq-role-title"]')??[]].some(node=>{
      for(let el=node;el;el=el.parentElement??el.parentNode)if(el.hidden||el.style?.display==='none')return false;
      return (!node.getClientRects||node.getClientRects().length>0)&&win.getComputedStyle?.(node)?.visibility!=='hidden';
    });
  function notice(render) {
    if(dead)return;
    if(sharedNotices){game.ui.enqueueNotice('toast',render,5200,50,{source:'campus'});return;} // NQHUD2
    pendingNotices.push({render,ms:5200});flushNotices(); // NQHUD1
  }
  function flushNotices() {
    if(dead)return; // NQHUD1
    if(sharedNotices)return; // NQHUD2
    const item=pendingNotices.take({blocked:stepToastBlocked()});if(!item)return;
    game.ui?.toast?.(renderCampusNotice(item,lang()),item.ms??4000,item.critical?{priority:'safety'}:undefined); // NQHUD1
  }
  function syncVisit(announce) {
    // NQMISC2: restore is silent; fresh arrival is noticed on the first live frame.
    if(announce)tracker.enter(controller.active||inSite(game.pState.pos.x,game.pState.pos.z));
    const progress=tracker.progress(), fresh=progress.steps.filter(step=>step.done&&!visitDone.has(step.id));
    for(const step of fresh)visitDone.add(step.id);
    if(announce&&fresh.length) {
      // The seventh step is announced by the keepsake badge itself.
      for(const step of progress.badge?[]:fresh){
        const index=tables.visit.steps.findIndex(row=>row.id===step.id),n=progress.total-progress.count;
        if(index>=0)notice(()=>uiPlain(uiFormat(contentText(tables.integration,'stepToast',lang()),{label:contentText(tables.visit,['steps',index,'label'],lang()),n})));
      }
      sfx.play('bell');
    }
    if(!announce||fresh.length)view.setVisit(progress.count,progress.total);
  }
  syncVisit(false);
  // NQQA1: the flower stall used to answer nothing; each outcome now tells the player what happened.
  const say=key=>notice(()=>localise(tables.integration[key])); // NQMISC2
  const stallFlowers={claim(){const result=flowers.claim();say(result.ok?'flowerClaimed':result.code==='holding'?'flowerHolding':result.code==='claimed_today'?'flowerToday':'flowerLater');return result;}};
  const worldDispose=installNqWorld({...game,hooks},{enabled:true,allRooms:true,anchors,strings:tables.world,L:localise,controller,flowers:stallFlowers,decorOn:()=>ceremonyState.decorOn,isIndoor:()=>game.interior.active,emit:(type,detail)=>emit(type,type==='flag_visit'?{...detail,phase:ceremonyState.phase}:detail),now:effectiveNow}); // NQENTER1
  const doorSigns=createDoorSigns({anchors,allRooms:true,lang,surfaceY:game.surfaceY,seasonal:()=>ceremonyState.decorOn});worldRoot.add(doorSigns.group);removers.push(()=>doorSigns.dispose()); // NQENTER1
  const classPhoto=createClassPhoto({game:nqGame,hooks,win,doc,lang,tier,search,now:effectiveNow,emit,identity,anchors,site:SITE,colliders:()=>yard.colliders(),getPhase:()=>ceremonyState.phase,makeHumanoid:gestures.makeBody});removers.push(()=>classPhoto.dispose()); // GESTURE1
  const yardActs=createYardActs({doc,win,THREE,game:nqGame,hooks,site:SITE,table:ceremony,getState:()=>ceremonyState,now:effectiveNow,emit,sfx,lang,makeHumanoid,teachers:tables.teachers.teachers,talk,tasks,getRole:()=>identity.get()?.role,parent:worldRoot,prefix:localise(tables.world.prefix),surfaceY:game.surfaceY});removers.push(()=>yardActs.dispose());
  removers.push(worldDispose,hooks.addInteraction(pos=>{
    if(dead||game.interior.active||game.pState.mounted||game.pState.ride)return [];
    const actions=[];
    // GESTURE1: the yard's visible tribute board opens the existing bilingual form.
    const bd=Math.hypot(pos.x-layout.display.x,pos.z-layout.display.z);
    if(ceremonyState.decorOn&&bd<=2.5)actions.push({kind:'nq:board',label:uiPlain(contentText(tables.board_templates,'ui.title',lang())),d:bd,run:()=>{
      if(dead||gestures.busy())return;const yaw=layout.display.yaw*Math.PI/180;
      if(gestures.startWriting({origin:[layout.display.x+.071*Math.sin(yaw),(SITE.groundY??2)+.04,layout.display.z+.071*Math.cos(yaw)],yaw,isOpen:()=>boardUI.isOpen(),place:s=>game.place?.(s.x,s.z,s.yaw)})){void sync.pull('board');boardUI.open();}
    }});
    const teacherDistance=Math.hypot(pos.x-guardSpot.x,pos.z-guardSpot.z);
    if(ceremonyState.decorOn&&teacherDistance<=3)actions.push({kind:'nq:teacher',label:localise(tables.world.prefix)+localise(tables.integration.guard),d:teacherDistance,run:()=>{if(dead)return;talk.show({teacherId:'nq_t04',role:identity.get()?.role});tasks.metTeacher('nq_t04');}});
    const stallDistance=Math.hypot(pos.x-gateSpot.x,pos.z-gateSpot.z);
    if(stallTeacher&&ceremonyState.decorOn&&stallDistance<=3)actions.push({kind:'nq:teacher',label:localise(tables.world.prefix)+localise(tables.integration.stallTeacher),d:stallDistance,run:()=>{if(dead)return;talk.show({teacherId:STALL_TEACHER_ID,role:identity.get()?.role,highlightGift:true});tasks.metTeacher(STALL_TEACHER_ID);}});
    const d=Math.hypot(pos.x-SITE.plant.x,pos.z-SITE.plant.z);
    if(identity.get()?.role==='student'&&d<=2)actions.push({kind:'nq:duty-water',label:localise(tables.world.prefix)+localise(tables.integration.water),short:localise(tables.integration.water),d,run:()=>{if(!dead)holding={stepId:'duty_water',cell:null,seconds:0};}});
    return actions;
  }));
  // NQHUD1: all school UI owners keep their existing action/state entry points.
  calm=installCalmHud({doc,win,game,hooks,storage,lang,controller,view,picker,talk,boardUI,wallUI,drum,timeline,classPhoto,yardActs,uniform,keepsake,tables,layout,identity,clockLine:()=>clockLine,ceremonyState:()=>ceremonyState});removers.push(()=>calm.dispose());
  function onEvent(event) {
    const detail=event.detail;
    if(detail?.type==='seat'&&detail.cell===CELL_IDS.LOP_HOC&&detail.seatId===tasks.progress().assignedSeat){
      const record=identity.get(),verdict=record?.name?checkBoardText(record.name,{freeSay:true}):null;
      if(verdict?.ok)rooms.live.get(detail.cell)?.built.showText?.(uiFormat(contentText(tables.classroom,'strings.rollcall',lang()),{name:userText(checkBoardText(record.name,{freeSay:true})),khoa:record.khoa}));
    }
    if(detail?.type==='gate_enter'&&!prompted){prompted=true;if(shouldPromptOnEnter(identity))picker.open();} // GATEID1 (chủ dự án 20/11): lần đầu qua cổng vẫn tự hiện bảng vai/tên/niên khoá/trang phục; NQHUD1 đã tắt nhầm. Đổi lại sau đó ở nút Trường.
    if(detail?.type==='gate_enter'){schoolEntered=true;void sync.pull('board');void sync.pull('wall');}
    if(detail?.type==='board_post'){
      const surface=detail.surface==='wall'?'wall':'board', newest=(surface==='wall'?wallStore:boardStore).list()[0];
      if(newest)void sync.post({...newest,surface});
    }
    if(detail?.type==='board_post'||detail?.type==='role_set')refresh();
    if(detail?.type==='show_watched'){for(const row of rooms.live.values())row.manualShow=false;if(ceremonyState.phase!=='show')sfx.stopMelody();}
    if(detail?.type==='badge_earned') {
      badgePending=true;notice(()=>localise(tables.integration.badge)); // NQMISC2
      // The card dialog carries the medal; the plain medal dialog remains the fallback.
      void keepsake.open({quiet:true}).then(ok=>{if(!ok&&!dead)view.badge(badgeYear());}).finally(()=>{badgePending=false;});
    }
    if(detail?.type==='role_task'&&Object.hasOwn(ROLES.activities,detail.task)) {
      notice(()=>uiPlain(uiFormat(contentText(tables.integration,'taskDone',lang()),{task:contentText(ROLES,['activities',detail.task,'title'],lang())}))); // NQMISC2
      sfx.play('bell');
    }
    syncVisit(true);
  }
  win.addEventListener(NQ_EVENT,onEvent);removers.push(()=>win.removeEventListener(NQ_EVENT,onEvent));
  // NQQA1: the drum card and the class-photo panel do not lock movement, so the PC
  // street menu used to take their Esc. Window capture runs before that handler.
  function escapePanels(event) {
    if(dead||event.key!=='Escape'||event.repeat)return;
    let handled=false;
    try{if(drum.snapshot().state!=='idle'){drum.stop();handled=true;}else handled=classPhoto.closeTop?.()===true;}catch{handled=false;}
    if(handled){event.preventDefault?.();event.stopImmediatePropagation?.();}
  }
  win.addEventListener('keydown',escapePanels,true);removers.push(()=>win.removeEventListener('keydown',escapePanels,true));
  // NQMISC2: setLang updates <html lang>; each surface reuses its own renderer.
  let surfaceLang=lang();
  function tick(nowMs=now()) {
    if(dead||!Number.isFinite(nowMs))return;
    void syncResource?.resync?.();boardUI.refresh();wallUI.refresh(); // NQBOARD3: reconnect and live role/language changes.
    stamp=nowMs;const dt=previous===null?0:Math.max(0,(nowMs-previous)/1000);previous=nowMs;
    ceremonyState=clock.state();
    if(surfaceLang!==lang()){ // NQMISC2
      surfaceLang=lang();view.refreshLocale();talk.refreshLocale();void keepsake.refreshLocale();doorSigns.sync();
      yard.group.removeFromParent();yard.dispose();yard=makeYard();worldRoot.add(yard.group);
      doc.querySelector?.('[data-nq-classphoto="panel"]')?.setAttribute?.('aria-label',uiPlain(contentText(contentTable(photoCopy,'content/nq/classphoto.json'),'labels.start',lang())));
    }
    const nextKey=JSON.stringify([ceremonyState.phase,ceremonyState.session,ceremonyState.day]);
    if(nextKey!==phaseKey) {phaseKey=nextKey;if(ceremonyState.phase)emit('ceremony_phase',{phase:ceremonyState.phase,session:ceremonyState.session,day:ceremonyState.day});}
    const pos=game.pState.pos, distance=Math.hypot(pos.x-SITE.yard.centre.x,pos.z-SITE.yard.centre.z), near=distance<=150;
    // SPAWN1: wait for Play to reveal the world before prompting an arrival already inside the gate.
    const entry=doc.getElementById?.('titleScreen'),entryReady=!entry||entry.classList?.contains('hidden');
    if(!prompted&&entryReady&&!game.interior.active&&inSite(pos.x,pos.z)&&!noticesBlocked(doc)){prompted=true;if(shouldPromptOnEnter(identity))picker.open();}
    const hall=controller.cell===CELL_IDS.HOI_TRUONG, audible=hall||near&&!game.interior.active;
    const nextCue=audible?nextKey:null;
    if(nextCue!==cueKey) {
      sfx.stopAll();cueKey=nextCue;
      if(nextCue)for(const cue of [].concat(NQ_PHASE_CUES[ceremonyState.phase] ?? []))sfx.play(cue);
    }
    const minute=Math.floor(effectiveNow()/60000);
    if((near||controller.active)&&(minute!==clockMinute||clockPhase!==nextKey||clockLang!==lang())) {const localeChanged=clockLang!==lang();clockMinute=minute;clockPhase=nextKey;clockLang=lang();syncClock(localeChanged);}
    if(lastCell!==(controller.cell??null)) {lastCell=controller.cell??null;if(lastCell)tasks.roomEntered();}
    // Watching the real ceremony performance (yard or hall) counts for the passport, as the hall show does.
    if(ceremonyState.phase!=='show'||showKey===nextKey)showSeen=0;
    else if(hall||!game.interior.active&&inSite(pos.x,pos.z)) {showSeen+=Math.min(1,dt);if(showSeen>=SHOW_WATCH_S){showKey=nextKey;emit('show_watched',{showId:'ceremony'});}}
    view.update(ceremonyState,audible&&(!hall||ceremonyState.phase==='show'));view.showControls(inSite(pos.x,pos.z),controller.active);
    if(tracker.enter(controller.active||inSite(pos.x,pos.z)))syncVisit(true);flushNotices(); // NQMISC2
    for(const [cell,row] of rooms.live) {
      if(!row.manualShow&&cell===CELL_IDS.HOI_TRUONG&&ceremonyState.phase==='show'&&row.built.info?.showState!=='show') {controller.setShowState('show');sfx.startMelody();}
      if(!row.manualShow&&cell===CELL_IDS.HOI_TRUONG&&ceremonyState.phase!=='show'&&row.ceremonyShow)controller.setShowState('idle');
      row.ceremonyShow=cell===CELL_IDS.HOI_TRUONG&&ceremonyState.phase==='show';
      row.built.update?.(effectiveNow());row.roster?.update(Math.min(.1,dt),effectiveNow()/1000);
    }
    worldRoot.visible=near&&!game.interior.active;
    yard.update(pos,effectiveNow());
    if(!game.interior.active&&!game.pState.mounted&&!game.pState.ride)pushOut(pos,yard.colliders().filter(c=>c.kind!=='board'||!gestures.writing())); // GESTURE1: the writing spot clears the real board; its padded footprint otherwise pushes the hand out of reach.
    if(stallTeacher)stallTeacher.rig.group.visible=!!ceremonyState.decorOn;gateRoster.update(Math.min(.1,dt),effectiveNow()/1000);yardActs.update(dt);
    const key=near&&!game.interior.active&&ceremonyState.session?JSON.stringify([ceremonyState.day,ceremonyState.session,yard.visibleKinds()]):null;
    if(key!==crowdKey) {crowd?.dispose();crowd=null;crowdKey=key;if(key)crowd=createNqCrowd({tier,anchors,parent:crowdRoot,makeBody:gestures.makeBody,avoid:colliderCircles(yard.colliders())});} // GESTURE1
    if(key)crowd.update(Math.min(.1,dt),pos,ceremonyState);
    const inSchool=controller.active||inSite(pos.x,pos.z);nametag?.update(identity.get(),inSchool,game.camera?.position&&game.player?.group?.position?game.camera.position.distanceTo(game.player.group.position):undefined);uniform?.tick(dt);
    if(holding) {
      const position=controller.active?{...controller.snapshot.player,cell:controller.cell}:pos;
      const point=holding.stepId==='duty_board'?tables.classroom.pointsOut.find(p=>p.id==='duty_board'):SITE.plant;
      if((holding.cell??null)!==(controller.cell??null)||Math.hypot(position.x-point.x,position.z-point.z)>2){tasks.dutyHold(holding.stepId,0,{x:Infinity,z:Infinity});rooms.live.get(holding.cell)?.built.stopWipe?.();holding=null;}
      else {holding.seconds+=Math.min(.1,dt);tasks.dutyHold(holding.stepId,Math.min(.1,dt),position);if(holding.seconds>=3)holding=null;}
    }
    view.dutyProgress(holding?.seconds??null);worldRoot.updateMatrixWorld(true);
    gestures.tick(); // GESTURE1: after crowd/teacher updates and before rendering.
    if(entryReady&&nowMs-calmStamp>=100){calm?.tick();calmStamp=nowMs;} // SPAWN1: keep campus controls behind Play; NQHUD1 samples at 10 Hz.
    if(qaAllowed(win.location)&&win.__hp)win.__hp.nq=api;
  }
  function walkTo(target) {
    if(dead||!controller.active)return false;
    const action=typeof target==='string'?controller.actions().find(row=>row.id===target):null;
    const point=action?.point ?? (typeof target==='object'?target:null);if(!point)return false;
    if(controller.setPosition(point))return true;
    for(let radius=.25;radius<=1;radius+=.25)for(const [dx,dz] of [[radius,0],[-radius,0],[0,radius],[0,-radius]])if(controller.setPosition({x:point.x+dx,z:point.z+dz,yaw:point.yaw}))return true;
    return false;
  }
  function dispose() {
    if(disposal)return disposal;dead=true;pendingPosts.clear();pendingNotices.clear(); // NQHUD1
    for(const off of removers.splice(0))off?.();
    for(const resource of [drum,tracker,photo,picker,talk,boardUI,wallUI,view,sfx,crowd,uniform,nametag,gateRoster,yard,chalk,rooms,bus])resource?.dispose?.();
    tasks.stop();worldRoot.removeFromParent();worldRoot.clear();
    if(win.__hp?.nq===api)delete win.__hp.nq;
    syncResource?.dispose?.();
    disposal=Promise.resolve(controller.dispose());return disposal;
  }
  const ready=Promise.resolve().then(async()=>{
    tick(now());await chalk.ready;
    const loadSync=opts.loadSync;
    if(!dead&&nqSyncEnabled(search)&&typeof game.net?.nqBoardApi==='function'&&typeof loadSync==='function') {
      try {
        const loaded=await loadSync({game,feedBoardLines(entries){if(!dead){boardEntries=entries;refresh();}},feedWallPanels(entries){if(!dead){wallEntries=entries;refresh();}}});
        if(dead){loaded?.dispose?.();return true;}
        if(typeof loaded?.mergeEntries==='function')mergeEntries=loaded.mergeEntries;
        syncResource=typeof loaded?.createNqSync==='function'?loaded.createNqSync({
          request:game.net.nqBoardApi,
          isOnline:()=>typeof game.net?.nqBoardApi==='function'&&game.net.online!==false&&(game.net.conn===undefined||game.net.conn==='live'),
          storage,now,templates:tables.board_templates,
          localEntries:surface=>(surface==='wall'?wallStore:boardStore).list(),onChange:()=>refresh(), // NQBOARD3
          readFree:canReadFree
        }):loaded;
        for(const entry of pendingPosts.values())void sync.post(entry);pendingPosts.clear();
        if(schoolEntered||controller.active||inSite(game.pState.pos.x,game.pState.pos.z)){void sync.pull('board');void sync.pull('wall');}
      } catch { /* Offline surfaces remain available. */ }
    }
    return true;
  });
  const safeRole=()=>{const r=identity.get();return r?{role:r.role,khoa:r.khoa??null,share:r.share??null,hasName:!!r.name}:null;};
  const api=Object.freeze({ready,tick,progress:tracker.progress,dispose,state:()=>Object.freeze({disposed:dead,...ceremonyState,indoor:controller.active,cell:controller.cell,room:controller.snapshot,actions:controller.actions(),rooms:[...rooms.live].map(([cell,row])=>({cell,...row.built.stats()})),yard:yard.visibleKinds(),crowd:crowd?{...crowd.stats(),positions:crowd.positions()}:null,colliders:yard.colliders(),role:safeRole(),tasks:tasks.progress(),uniform:uniform?.isWorn()??false,yardActs:yardActs.state()}),
    namePending(value){value=value===true;if(dead||value===namePending)return;namePending=value;view.refreshLocale();},
    qa:Object.freeze({enter:id=>controller.enter(id),leave:()=>controller.leave(),act:id=>controller.act(id),walkTo,drum,yardAct:()=>yardActs.trigger(),gestures:()=>gestures.state()})}); // GESTURE1
  function exposeQa() {
    qaFrame=null;if(dead||!qaAllowed(win.location))return;
    if(win.__hp){win.__hp.nq=api;return;}
    if(typeof win.requestAnimationFrame==='function')qaFrame=win.requestAnimationFrame(exposeQa);
  }
  removers.push(hooks.on('frame',()=>{if(!game.interior.active)tick(now());}),()=>{if(qaFrame!==null)win.cancelAnimationFrame?.(qaFrame);qaFrame=null;});
  exposeQa();
  return api;
}
