import {Group,HemisphereLight,DirectionalLight} from 'three';
import {createSoloFoodProofs} from '../solo/food_proofs.js';
import {createSoloFood} from '../solo/food.js';
import {canonicalFoodId} from '../../shared/v2/jobs/food/catalog.js';
import {canSellFood} from '../../shared/v2/jobs/food/recipes.js';
import {checkFoodEvents,FOOD_EVENT_LIMITS} from '../../shared/v2/jobs/food/common.js';
import {freezeData} from '../../shared/v2/econ.js';
import {gameTime,gameHourFloat} from '../../shared/v2/clock.js';
import {npcStateAt} from '../../shared/v2/npc_schedule.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../weather.js';
import {on} from '../../gamehooks.js';
import {mountFoodJob} from '../../jobs4/food/index.js';
import {createFoodPresentation} from '../../jobs4/food/presentation.js';
import {createTraDaPresentation} from '../../jobs4/food/tra_da.js';
import {createV2Kit} from '../../ui/v2kit.js';
import {intent} from '../so_http.js';
import {node,action} from '../../phone/apps4-ui.js';

export const FOOD_LEARNING_VERSION = 1;
const KEY='v2.i1.food.learning.v1',FOOD_KEY='v2.food.solo';
const clone=value=>structuredClone(value),bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const failure=code=>Object.freeze({ok:false,code});
const reject=code=>{throw Object.assign(Error(code),{code});};
const sync=value=>{if(typeof value?.then==='function'){Promise.resolve(value).catch(()=>{});reject('unavailable');}return value;};
const required=value=>{sync(value);if(value?.ok===false)reject(value.code??value.error??'unavailable');return value;};
const opaque=value=>typeof value==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(value);
const time=value=>Number.isSafeInteger(value)&&value>=0;
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const empty=()=>({version:1,nextSerial:1,foods:{},lesson:null});
const flag=game=>game?.v2?.getV2Enabled?.()===true;
const disabled=code=>Object.freeze({enabled:false,code,ready:Promise.resolve(failure(code)),busy:()=>false,dispose(){}});
const words=(lang,vi,en)=>lang==='en'?en:vi;
const feedback=(code,lang)=>words(lang,{
 npc_absent:'Hãy đến gần người bán trong giờ làm việc.',teacher_absent:'Hãy đến gần người hướng dẫn trong giờ làm việc.',
 recipe_stage_required:'Hãy tìm và nếm món trước.',lesson_busy:'Bạn đang học một món khác.',work_slot_conflict:'Hãy kết thúc việc đang làm trước.',
 incomplete_recipe:'Hãy làm đủ các bước và ra món rồi hoàn tất.',invalid_lesson_log:'Bài học chưa đủ điều kiện. Làm tiếp hoặc bắt đầu lại.',
 lesson_abandoned:'Lượt học trước đã dừng. Hãy bắt đầu một lượt mới.',submission_pending:'Đã giữ bài gửi. Hãy thử hoàn tất lại.',
 }[code]??'Chưa lưu được. Hãy thử lại; tiến độ đã lưu sẽ được giữ.',{
 npc_absent:'Approach the seller during working hours.',teacher_absent:'Approach the teacher during working hours.',
 recipe_stage_required:'Find and taste the food first.',lesson_busy:'Another lesson is in progress.',work_slot_conflict:'Finish your current activity first.',
 incomplete_recipe:'Complete the recipe and serve, then finish.',invalid_lesson_log:'The lesson is not complete. Continue or start again.',
 lesson_abandoned:'The previous lesson ended. Start a new attempt.',submission_pending:'Your submission is saved. Retry finishing.',
 }[code]??'Could not save. Retry to continue your saved progress.');

/** ID-only player actions. The host owns now/npc/solo/so and the mount root;
 * neither action callers nor DOM intents provide proof, task or event times. */
export function createFoodLearning(game,options={}){
 if(!flag(game))return disabled('disabled');
 if(game.net?.online===true)return disabled('online_unavailable');
 const {solo,so,tables,catalog,plugins,npc,signal}=options,store=solo?.store,needs=solo?.adapters?.needs;
 if(!store||needs?.store!==store||so?.enabled!==true)return disabled('unavailable');
 const now=options.now;
 let disposed=false,initialized=false,proofs,authority,adapter,mounted=null,lastError=null,weatherMode,weatherSchedule;
 const listeners=new Set(),inflight=new Map(),releases=[];
 const alive=()=>!disposed&&!signal?.aborted&&!so.signal?.aborted&&flag(game)&&game.net?.online!==true&&
  solo.current?.()!==false&&so.current()&&options.isCurrent?.()!==false;
 const check=()=>{if(!alive())reject('session_unavailable');};
 const durable=()=>{check();if(sync(store.status())?.persistent!==true)reject('unavailable');};
 const clock=()=>{check();const at=sync(now());if(!time(at))reject('unavailable');return at;};
 function wet(){
  const mode=game.dayNight?.mode;if(!['pho','fast','vietnam'].includes(mode))reject('unavailable');
  if(weatherMode!==mode){weatherSchedule=createWeatherSchedule(weatherScheduleOptions(false,mode));weatherMode=mode;}
  // The schedule's state is canonical. Visual interpolation/forced rain and
  // display hours never enter NX01's presence/proof policy.
  return ['drizzle','showers','thunderstorm'].includes(weatherSchedule.sample(clock()).state);
 }
 function foodFor(id){
  if(typeof id!=='string')reject('invalid_request');
  const canonical=canonicalFoodId(id,catalog?.idMap),food=canonical&&catalog.byFood[canonical];
  if(!food)reject('unknown_food');return food;
 }
 function validateJournal(data){
  if(!plain(data)||data.version!==1||!Number.isSafeInteger(data.nextSerial)||data.nextSerial<1||!plain(data.foods)||
   Object.keys(data.foods).length>catalog.foods.length||bytes(data)>FOOD_EVENT_LIMITS.bodyLimit+65536)reject('invalid_journal');
  for(const [id,row]of Object.entries(data.foods)){
   if(!Object.hasOwn(catalog.byFood,id)||!plain(row)||Object.keys(row).some(k=>!['find','taste'].includes(k)))reject('invalid_journal');
   for(const [stage,op]of Object.entries(row))if(!plain(op)||!opaque(op.captureId)||!opaque(op.confirmId)||
    stage==='taste'&&(!opaque(op.consumptionId)||op.consumptionId!==op.consumptionId.toLowerCase())||
    op.evidenceId!==null&&!opaque(op.evidenceId)||typeof op.done!=='boolean'||stage==='taste'&&typeof op.consumed!=='boolean')reject('invalid_journal');
  }
  const l=data.lesson;
  if(l!==null&&(!plain(l)||!Object.hasOwn(catalog.byFood,l.foodId)||!opaque(l.startId)||
   l.lessonId!==null&&!opaque(l.lessonId)||!['prepared','active','submitting','finished','abandoned'].includes(l.status)||
   l.submission!==null&&(!plain(l.submission)||!opaque(l.submission.requestId)||!Array.isArray(l.submission.events)||
    bytes(l.submission)>FOOD_EVENT_LIMITS.bodyLimit)))reject('invalid_journal');
  return data;
 }
 const readJournal=()=>validateJournal(required(store.get(KEY))??empty());
 function save(change){
  durable();
  const result=sync(store.tx(q=>{
   if(q!==store)reject('unavailable');durable();
   const journal=readJournal(),result=change(journal);
   validateJournal(journal);sync(q.set(KEY,journal));check();return result;
  }));
  durable();return result;
 }
 function nextId(journal,purpose){
  if(journal.nextSerial>=Number.MAX_SAFE_INTEGER)reject('unavailable');
  return 'nx28:'+(journal.nextSerial++)+':'+purpose;
 }
 function operation(food,stage){
  return save(journal=>{
   const row=journal.foods[food.id]??={};
   row[stage]??={captureId:nextId(journal,stage+':capture'),confirmId:nextId(journal,stage+':confirm'),evidenceId:null,done:false,
    ...(stage==='taste'?{consumptionId:nextId(journal,'consume'),consumed:false}:{})};
   return clone(row[stage]);
  });
 }
 const publish=()=>{if(alive())for(const fn of [...listeners])try{fn();}catch{}};
 async function refresh(){
  check();const result=await so.refresh();check();if(result?.ok!==true)reject(result?.error??'unavailable');publish();
 }
 const learningState=()=>required(adapter.read(store));
 const checkWork=()=>{
  try{return required(sync(options.checkWork?.()));}
  catch(error){reject(['work_slot_conflict','hobby_active'].includes(error.code??error.message)?'work_slot_conflict':'unavailable');}
 };
 const stamped=(food,stage)=>time(learningState().entries[food.soId]?.stamps?.[stage]);
 const summary=(food,stage,replayed=false)=>freezeData({ok:true,foodId:food.id,stage,replayed,learned:canSellFood(catalog,learningState(),food.id)});
 function exclusive(key,work){
  if(inflight.has(key))return inflight.get(key);
  const pending=(async()=>{
   try{
    required(await service.ready);check();durable();lastError=null;return await work();
   }catch(error){
    const code=typeof error?.code==='string'?error.code:'unavailable';lastError=code;
    if(key.startsWith('finish:')&&mounted){
     // Freeze the submitted attempt by removing its input owner. Retrying in
     // Sổ reuses the saved log; no ignored UI input can diverge from it.
     try{if(readJournal().lesson?.status==='submitting')closeMount('submission_pending');}
     catch{closeMount('unavailable');}
    }
    if(!alive())service.dispose();return failure(code);
   }finally{inflight.delete(key);publish();}
  })();
  inflight.set(key,pending);return pending;
 }
 function idAction(args,kind,work){
  if(args.length!==1||typeof args[0]!=='string')return Promise.resolve(failure('invalid_request'));
  return exclusive(kind+':'+args[0],()=>work(args[0]));
 }
 function committedLesson(lessonId){
  durable();const journal=readJournal(),owned=journal.lesson;
  if(!owned||owned.lessonId!==lessonId)reject('invalid_lesson');
  const food=foodFor(owned.foodId),data=required(store.get(FOOD_KEY)),receipts=data?.version===1&&data.receipts;
  const record=receipts?.['food:lesson:'+JSON.stringify(['solo',lessonId])],request=receipts?.['food:request:'+JSON.stringify(['solo',owned.startId])];
  if(record?.kind!=='lesson'||record.accountId!=='solo'||record.lessonId!==lessonId||record.foodId!==food.id||
   record.teacherId!==food.teacher||!time(record.startedAtMs)||record.startedAtMs>clock()||typeof record.finished!=='boolean'||
   record.task?.v!==1||record.task.jobId!==food.jobId||record.task.mode!=='lesson'||record.task.role!==null||
   record.task.foodIds?.length!==1||record.task.foodIds[0]!==food.id||record.task.orders?.length!==1||record.task.orders[0].foodId!==food.id||
   checkFoodEvents([],record.task).ok!==true||request?.kind!=='request'||request.accountId!=='solo'||
   request.fingerprint!==intent({action:'startLesson',input:{requestId:owned.startId,foodId:food.id}})||
   request.verdict?.lessonId!==lessonId||intent(request.verdict?.task)!==intent(record.task))reject('invalid_lesson');
  return freezeData(clone(record));
 }
 function lessonResult(record,replayed=false){
  return freezeData({ok:true,foodId:record.foodId,lessonId:record.lessonId,task:clone(record.task),
   startedAtMs:record.startedAtMs,finished:record.finished,replayed});
 }
 function closeMount(reason){
  const handle=mounted;if(!handle)return;
  // G4 disposal emits real hold cancellation before releasing its controls.
  handle.ui?.dispose();handle.offInput?.();handle.stage?.dispose();mounted=null;handle.offFrame?.();handle.offModal?.();handle.bar?.remove();
  handle.root.replaceChildren();try{handle.onClose?.(reason);}catch{}
 }
 function createStage(){
  // G4 budgets a close-up work room, not the city's previous rendered frame.
  // The real main renderer sees only this owned layer during the lesson; its
  // empty host has zero geometry/actors before G4 adds its actual meshes.
  const scene=game.scene,camera=game.camera;
  if(!scene?.add||!scene.traverse||!camera?.isPerspectiveCamera||!camera.layers)reject('food_presentation_ports_required');
  let used=0;scene.traverse(object=>{used|=object.layers.mask;});
  let layer=31;while(layer>0&&(used&(1<<layer)))layer--;if(!layer)reject('unavailable');
  const object=new Group();object.name='food-learning-stage';
  object.userData.foodRoomBudget={base:{calls:0,triangles:0},actors:{calls:0,triangles:0}};
  const sky=new HemisphereLight(0xffffff,0x77736a,2),sun=new DirectionalLight(0xffffff,1.5);sun.position.set(2,5,3);
  object.add(sky,sun);scene.add(object);const mask=camera.layers.mask;
  return {object,update(){object.traverse(part=>part.layers.set(layer));camera.layers.set(layer);},
   dispose(){camera.layers.mask=mask;object.removeFromParent();object.clear();sky.dispose();sun.dispose();}};
 }
 const service={enabled:true,catalog,
  get error(){return lastError;},
  busy(){
   if(!alive()||!initialized)return false;
   try{return !!mounted||inflight.has('start')||['active','submitting'].includes(readJournal().lesson?.status);}catch{return true;}
  },
  find(...args){return idAction(args,'find',async id=>{
   const food=foodFor(id);if(stamped(food,'tim')){await refresh();return summary(food,'find',true);}
   const op=operation(food,'find');
   const captured=required(proofs.captureFind({requestId:op.captureId,foodId:food.id}));
   save(j=>{j.foods[food.id].find.evidenceId=captured.evidenceId;});
   const result=required(authority.confirm({requestId:op.confirmId,foodId:food.id,stage:'find',evidenceId:captured.evidenceId}));
   save(j=>{j.foods[food.id].find.done=true;});await refresh();return summary(food,'find',result.replayed);
  });},
  taste(...args){return idAction(args,'taste',async id=>{
   const food=foodFor(id);if(stamped(food,'nem')){await refresh();return summary(food,'taste',true);}
   if(!stamped(food,'tim'))reject('recipe_stage_required');
   const op=operation(food,'taste'),receipt=sync(store.get('v2needs:solo:receipt:'+op.consumptionId));
   if(!receipt){
    if(op.consumed)reject('invalid_consumption');
    if(!proofs.teacherNear(store,'solo',food.seller??food.teacher))reject('npc_absent');
    durable();required(needs.consume({kind:['tra_da','ca_phe'].includes(food.jobId)?'drink':'food',id:food.id,key:op.consumptionId}));durable();
   }
   save(j=>{j.foods[food.id].taste.consumed=true;});
   const captured=required(proofs.captureTaste({requestId:op.captureId,foodId:food.id,consumptionId:op.consumptionId}));
   save(j=>{j.foods[food.id].taste.evidenceId=captured.evidenceId;});
   const result=required(authority.confirm({requestId:op.confirmId,foodId:food.id,stage:'taste',evidenceId:captured.evidenceId}));
   save(j=>{j.foods[food.id].taste.done=true;});await refresh();return summary(food,'taste',result.replayed);
  });},
  startLesson(...args){
   if(args.length!==1||typeof args[0]!=='string')return Promise.resolve(failure('invalid_request'));
   // All foods share the existing input owner; concurrent starts cannot each
   // create a lesson while waiting on Sổ readiness.
   if(inflight.has('start'))return inflight.get('startFood')===args[0]?inflight.get('start'):Promise.resolve(failure('lesson_busy'));
   inflight.set('startFood',args[0]);
   return exclusive('start',async()=>{
    const food=foodFor(args[0]),prior=readJournal().lesson;
    if(prior&&['active','submitting','finished'].includes(prior.status)&&prior.foodId===food.id)return lessonResult(committedLesson(prior.lessonId),true);
    if(prior&&['active','submitting'].includes(prior.status)){
     if(prior.foodId!==food.id)reject('lesson_busy');return lessonResult(committedLesson(prior.lessonId),true);
    }
    checkWork();
    if(game.photoMode||game.pState?.mounted||game.home?.active||game.interior?.active)reject('work_slot_conflict');
    if(!stamped(food,'tim')||!stamped(food,'nem'))reject('recipe_stage_required');
    if(canSellFood(catalog,learningState(),food.id))reject('already_learned');
    const startId=save(j=>{
     if(!j.lesson||j.lesson.foodId!==food.id||j.lesson.status!=='prepared')
      j.lesson={foodId:food.id,startId:nextId(j,'lesson:start'),lessonId:null,status:'prepared',submission:null};
     return j.lesson.startId;
    });
    const result=required(authority.startLesson({requestId:startId,foodId:food.id}));
    save(j=>{j.lesson.lessonId=result.lessonId;j.lesson.status='active';});
    const record=committedLesson(result.lessonId);if(intent(record.task)!==intent(result.task))reject('invalid_lesson');
    lastError=null;publish();return lessonResult(record,result.replayed);
   });
  },
  finishLesson(...args){return idAction(args,'finish',async lessonId=>{
   const record=committedLesson(lessonId),owned=readJournal().lesson;
   if(owned.status==='abandoned')reject('lesson_abandoned');
   if(!owned.submission){
    if(!mounted||mounted.lessonId!==lessonId)reject('lesson_mount_required');
    const events=clone(mounted.events);required(checkFoodEvents(events,record.task));
    save(j=>{j.lesson.submission={requestId:nextId(j,'lesson:finish'),events};j.lesson.status='submitting';});
   }
   const submission=readJournal().lesson.submission;
   const result=authority.finishLesson({requestId:submission.requestId,lessonId,events:clone(submission.events)});
   sync(result);check();
   if(result?.ok!==true){
    // An unavailable/lost reply keeps exact submission bytes for replay. Only
    // a definitive recipe rejection permits more actual input and a NEW ID.
    if(['invalid_lesson_log','incomplete_recipe','teacher_absent'].includes(result?.code)&&mounted)
     save(j=>{j.lesson.submission=null;j.lesson.status='active';});
    required(result);reject('unavailable');
   }
   save(j=>{j.lesson.status='finished';});
   await refresh();closeMount('finished');lastError=null;return lessonResult(committedLesson(lessonId),result.replayed);
  });},
  abortLesson(...args){return idAction(args,'abort',id=>{
   const owned=readJournal().lesson;if(owned?.lessonId!==id)reject('invalid_lesson');
   closeMount('aborted');
   if(owned.status==='submitting'){lastError='submission_pending';return failure('submission_pending');}
   if(owned.status!=='finished')save(j=>{j.lesson.status='abandoned';});
   lastError='lesson_abandoned';return freezeData({ok:true,lessonId:id,abandoned:owned.status!=='finished'});
  });},
  lesson(...args){
   try{if(args.length!==1||!opaque(args[0])||!initialized)reject('invalid_request');check();
    const record=committedLesson(args[0]),owned=readJournal().lesson;
    return freezeData({...lessonResult(record),status:owned.status,events:clone(owned.submission?.events??(mounted?.lessonId===args[0]?mounted.events:[]))});
   }catch(error){return failure(error.code??'unavailable');}
  },
  describe(foodId){
   try{
    check();if(!initialized)return failure(lastError??'loading');
    const food=foodFor(foodId),state=learningState(),entry=state.entries[food.soId],stamps=['tim','nem','hoc'].map(k=>time(entry?.stamps?.[k]));
    const guidance=id=>{
     const record=npc.records.find(r=>r.id==='npc.'+id),at=clock();
     const sample=npcStateAt(record,npc.anchors,npc.paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining:wet()});
     return {id,name:record?.name??id,...(sample.ok===false?{}:{x:sample.x,z:sample.z,atWork:sample.atWork,offHours:sample.offHours,moving:sample.moving}),
      hours:(record?.schedule??[]).filter(b=>b.activity==='work').map(b=>[b.from,b.to])};
    };
    const owned=readJournal().lesson;
    return freezeData({ok:true,foodId:food.id,stamps,learned:canSellFood(catalog,state,food.id),
     seller:guidance(food.seller??food.teacher),teacher:guidance(food.teacher),
     nearSeller:proofs.teacherNear(store,'solo',food.seller??food.teacher),nearTeacher:proofs.teacherNear(store,'solo',food.teacher),
     lesson:owned?.foodId===food.id?{lessonId:owned.lessonId,status:owned.status}:null,error:lastError});
   }catch(error){return failure(error.code??'unavailable');}
  },
  /** Trusted UI host seam. Only the stored task and the real mount's emits
   * enter the lesson. The returned disposer means abort, never completion. */
  mountLesson(root,lessonId,{onClose}={}){
   let presentation,ui,offFrame,offModal,bar,stage,offInput;
   try{
    check();if(!initialized||!root?.ownerDocument||mounted)reject('lesson_busy');
    const record=committedLesson(lessonId),owned=readJournal().lesson;
    if(owned.status!=='active'||record.finished)reject('lesson_abandoned');
    checkWork();
    const doc=root.ownerDocument,lang=doc.documentElement?.lang==='en'?'en':'vi',events=[];
    let lastElapsed=Math.max(0,clock()-record.startedAtMs);
    // Disposal still lets G4 release an active hold after account/session loss.
    // Its emit is rejected by check(); no stale event reaches the new session.
    const elapsed=()=>alive()?(lastElapsed=Math.max(0,clock()-record.startedAtMs)):lastElapsed;
    const clockPort={now:elapsed,nowMs:elapsed};
    const kit=createV2Kit({doc,tables,lang,tier:game.tier});
    const common={enabled:true,root,task:record.task,catalog,kit,tables,lang,profile:['T0','T1','T2','T3'][game.tier],clock:clockPort};
    stage=createStage();
    presentation=(record.task.jobId==='tra_da'?createTraDaPresentation:createFoodPresentation)({...common,
     scene:stage.object,camera:game.camera,renderer:game.renderer,look:tables.jobs_food_look,
     onAction:detail=>root.dispatchEvent(new doc.defaultView.CustomEvent('food-action',{detail}))});
    required(presentation);
    const anchor={x:game.pState.pos.x,y:game.pState.pos.y??0,z:game.pState.pos.z,yaw:game.pState.yaw??0};
    const anchored=Object.create(presentation,{setStation:{value:(id,point=anchor)=>presentation.setStation(id,point)}});
    ui=mountFoodJob(record.task.jobId,{...common,presentation:anchored,
     emit:event=>{
      check();if(readJournal().lesson?.status!=='active')return;
      const next=[...events,clone(event)];required(checkFoodEvents(next,record.task));
      if(next.length>(tables.jobs.validation?.maxEvents??FOOD_EVENT_LIMITS.maxEvents)||event.atMs>elapsed())reject('invalid_lesson_log');
      events.push(freezeData(clone(event)));
     },onExit:()=>{void service.abortLesson(lessonId);}});
    required(ui);
    // G4 receives keys first. The legacy window input ignores defaultPrevented,
    // so keep those keys inside this root before they can set world E/jump/exit.
    const contain=event=>event.stopPropagation();
    for(const name of ['keydown','keyup'])root.addEventListener(name,contain);
    offInput=()=>{for(const name of ['keydown','keyup'])root.removeEventListener(name,contain);};
    // Existing D1 buttons, outside G4's gesture listener. Completion is an
    // explicit action; onExit/escape/dispose retain their abort meaning.
    bar=node(root,'div',null,'u3-apps4');bar.dataset.foodLearningBar='';
    Object.assign(bar.style,{position:'absolute',left:'50%',bottom:'8px',transform:'translateX(-50%)',zIndex:'4',pointerEvents:'auto',maxWidth:'calc(100% - 24px)',display:'flex',flexDirection:'column',alignItems:'center',gap:'4px'});
    const status=node(bar,'p');status.setAttribute('role','status');status.hidden=true;status.style.margin='0';
    const finish=action(bar,words(lang,'Hoàn tất bài học','Finish lesson'),async()=>{
     if(finish.disabled)return;finish.disabled=true;
     const result=await service.finishLesson(lessonId);if(!alive()||mounted?.root!==root)return;
     if(!result.ok){status.hidden=false;status.textContent=feedback(result.code,lang);}finish.disabled=false;
    },'check',true);finish.dataset.foodLearning='finish';finish.style.minHeight='44px';finish.style.minWidth='44px';
    const update=()=>{
     if(!alive()){service.dispose();return;}
     if(game.photoMode){void service.abortLesson(lessonId);return;}
     ui.update(elapsed());stage.update();
     const scored=plugins.find(p=>p.id===record.task.jobId).score(events,record.task);
     finish.disabled=readJournal().lesson?.status==='submitting'?inflight.has('finish:'+lessonId):
      !(scored.valid&&scored.orders.some(o=>o.served&&o.completeRecipe)&&elapsed()>=plugins.find(p=>p.id===record.task.jobId).minDurationS(record.task)*1000);
     finish.hidden=finish.disabled&&readJournal().lesson?.status!=='submitting';
     finish.style.display=finish.hidden?'none':'';
    };
    mounted={root,lessonId,events,ui,bar,stage,offInput,onClose};
    offFrame=on('frame',update);offModal=game.ui?.registerModal?.({blocking:true,isOpen:()=>mounted?.root===root,close:()=>{void service.abortLesson(lessonId);}});
    Object.assign(mounted,{offFrame,offModal});game.releaseKeys?.();update();root.focus?.();publish();
    return Object.freeze({ok:true,dispose(){if(mounted?.root===root)void service.abortLesson(lessonId);}});
   }catch(error){
    ui?.dispose?.();presentation?.dispose?.();offInput?.();stage?.dispose();offFrame?.();offModal?.();bar?.remove();
    if(mounted?.root===root)mounted=null;
    try{if(alive()&&readJournal().lesson?.lessonId===lessonId&&readJournal().lesson.status==='active')
     save(j=>{j.lesson.status='abandoned';});}catch{}
    lastError=error.code??'unavailable';publish();
    return failure(error.code??'unavailable');
   }
  },
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  async whenIdle(){
   await service.ready;
   for(;;){const pending=[...inflight.values()].filter(value=>typeof value?.then==='function');if(!pending.length)return;await Promise.allSettled(pending);}
  },
  sample(){if(!alive()){service.dispose();return;}publish();},
  dispose(){
   if(disposed)return;disposed=true;closeMount('disposed');proofs?.dispose();
   for(const release of releases.splice(0).reverse())release();listeners.clear();
  },
 };
 service.ready=(async()=>{
  try{
   await so.ready;check();
   if(so.status!=='ready'||so.importResult?.ok===false||so.api?.store!==store||typeof now!=='function'||!npc?.records||!npc.anchors||!npc.paths)reject('unavailable');
   durable();
   proofs=required(createSoloFoodProofs({store,catalog,npcs:npc.records,anchors:npc.anchors,paths:npc.paths,now:clock,
    position:()=>game.pState?.pos,raining:wet,signal,isCurrent:alive}));
   adapter=required(so.api.foodAdapter({proofs}));
   authority=required(createSoloFood({store,tables,catalog,plugins,now:clock,rng:options.rng,so:adapter}));
   const prior=readJournal().lesson;
   // Active reload explicitly abandons the old timing/log. A persisted
   // submission is different: preserve it byte-for-byte until its reply.
   if(prior&&['active','prepared'].includes(prior.status)){
    save(j=>{j.lesson.status='abandoned';});lastError='lesson_abandoned';
   }
   initialized=true;publish();return Object.freeze({ok:true});
  }catch(error){lastError=error.code??'unavailable';proofs?.dispose();return failure(lastError);}
 })();
 for(const source of [signal,so.signal]){
  const abort=()=>service.dispose();source?.addEventListener('abort',abort,{once:true});
  releases.push(()=>source?.removeEventListener('abort',abort));
 }
 if(!alive())service.dispose();return Object.freeze(service);
}
