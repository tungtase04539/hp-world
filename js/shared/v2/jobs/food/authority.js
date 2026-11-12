import {freezeData,ruleError,ruleFunction} from '../../econ.js';
import {scoreLog} from '../../jobs_api.js';
import {createJobHost} from '../host.js';
import {canonicalFoodId} from './catalog.js';
import {checkFoodEvents} from './common.js';
import {advanceRecipeLearning,canSellFood} from './recipes.js';

const thenable=value=>value!==null&&['object','function'].includes(typeof value)&&typeof value.then==='function';
const chain=(value,next)=>thenable(value)?Promise.resolve(value).then(next):next(value);
const reject=code=>{throw Object.assign(new Error(code),{code});};
const required=value=>{if(value?.ok===false)reject(value.code);return value;};
const time=value=>Number.isSafeInteger(value)&&value>=0;
const id=value=>typeof value==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(value);
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
const exact=(value,keys)=>plain(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const errorResult=error=>ruleError(typeof error?.code==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(error.code)?error.code:'unavailable');
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(plain(value))return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function jsonOnly(value,parents=new Set()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return true;
  if(typeof value==='number')return Number.isFinite(value);
  if(!Array.isArray(value)&&!plain(value)||parents.has(value))return false;
  parents.add(value);
  const valid=Reflect.ownKeys(value).every(key=>{
    if(Array.isArray(value)&&key==='length')return true;
    const descriptor=Object.getOwnPropertyDescriptor(value,key);
    return typeof key==='string'&&descriptor.enumerable&&Object.hasOwn(descriptor,'value')&&jsonOnly(descriptor.value,parents);
  })&&(!Array.isArray(value)||Object.keys(value).length===value.length);
  parents.delete(value);return valid;
}

export const createFoodAuthority=ruleFunction(({tables,catalog,plugins,transaction,proofs,rng,now}={})=>{
  if(!catalog?.byFood||typeof transaction!=='function'||typeof rng!=='function'||typeof now!=='function'||
    !['find','taste','teacherNear'].every(key=>typeof proofs?.[key]==='function'))return ruleError('unavailable');
  const host=createJobHost({tables,plugins});
  const clock=()=>{const at=now();if(!time(at))reject('unavailable');return at;};
  const foodFor=foodId=>{
    const canonical=canonicalFoodId(foodId,catalog.idMap),food=canonical&&catalog.byFood[canonical];
    if(!food||host.plugin(food.jobId)?.group!=='food')reject('unknown_food');return food;
  };
  const requestKey=(account,requestId)=>'food:request:'+JSON.stringify([account,requestId]);
  const lessonKey=(account,lessonId)=>'food:lesson:'+JSON.stringify([account,lessonId]);
  const needStages=(state,food)=>{
    const entry=state?.entries?.[food.soId];
    if(entry?.state!=='confirmed'||!time(entry.stamps?.tim)||!time(entry.stamps?.nem))reject('recipe_stage_required');
  };
  const near=(tx,account,teacher)=>chain(proofs.teacherNear(tx,account,teacher),value=>{
    if(value!==true)reject('teacher_absent');return true;
  });
  const lessonValid=(record,account,lessonId)=>{
    const food=foodFor(record?.foodId),task=record?.task;
    if(record?.kind!=='lesson'||record.accountId!==account||record.lessonId!==lessonId||record.teacherId!==food.teacher||
      !time(record.startedAtMs)||task?.v!==1||task.jobId!==food.jobId||task.mode!=='lesson'||task.role!==null||
      !Array.isArray(task.foodIds)||task.foodIds.length!==1||task.foodIds[0]!==food.id||task.orders?.length!==1||
      task.orders[0].foodId!==food.id||!Number.isFinite(task.durationS)||task.durationS<=0)reject('invalid_lesson');
    return food;
  };
  function run(account,body,action,keys,work){
    try{
      if(!id(account)||!exact(body,keys)||!id(body.requestId)||!jsonOnly(body))reject('invalid_request');
      // The immutable snapshot binds receipt identity even while async proofs
      // are pending inside the serialized account transaction.
      const input=freezeData(structuredClone(body)),fingerprint=JSON.stringify(canonical({action,input}));
      const callbacks=[],receiptId=requestKey(account,input.requestId);
      const committed=transaction(account,tx=>{
        if(!['readSo','writeSo','readReceipt','writeReceipt'].every(key=>typeof tx?.[key]==='function'))reject('unavailable');
        return chain(tx.readReceipt(receiptId),receipt=>chain(tx.readSo(),state=>{
          required(state);
          if(receipt!==undefined&&receipt!==null){
            if(receipt.accountId!==account||receipt.fingerprint!==fingerprint||receipt.verdict?.ok!==true)reject('conflict');
            return freezeData({...structuredClone(receipt.verdict),state:structuredClone(state),emits:[],replayed:true});
          }
          const finish=(verdict,nextState=state,emits=[])=>{
            const record={kind:'request',accountId:account,fingerprint,verdict:structuredClone(verdict)};
            return chain(tx.writeReceipt(receiptId,record),saved=>{
              required(saved);return freezeData({...verdict,state:structuredClone(nextState),emits,replayed:verdict.replayed===true});
            });
          };
          const stamp=(food,stage,proof,verdict,afterStamp)=>{
            const learned=required(advanceRecipeLearning(catalog,state,{foodId:food.id,stage,npcId:proof.npcId,atMs:proof.atMs,verified:true}));
            const complete=!canSellFood(catalog,state,food.id)&&canSellFood(catalog,learned.state,food.id);
            const emits=complete?[{kind:'v2.so.confirmed',payload:{accountId:account,entryId:food.soId}}]:[];
            const save=()=>chain(afterStamp?.(),saved=>{required(saved);return finish({...verdict,replayed:learned.replayed},learned.state,emits);});
            if(learned.replayed)return save();
            return chain(tx.writeSo(learned.state),written=>{
              required(written);
              if(typeof written?.afterCommit==='function')callbacks.push(written.afterCommit);
              return save();
            });
          };
          return work({tx,account,input,state,finish,stamp});
        }));
      });
      const success=result=>{
        // transaction() resolves only after its outer commit. I1 must retain
        // that guarantee when binding an existing q; rollback reaches neither
        // these callbacks nor the returned provisional completion emits.
        required(result);
        let pending;
        for(const callback of new Set(callbacks))pending=chain(pending,()=>{
          try{const value=callback();return thenable(value)?Promise.resolve(value).catch(()=>{}):value;}catch{return undefined;}
        });
        return chain(pending,()=>result);
      };
      if(thenable(committed))return Promise.resolve(committed).then(success).catch(errorResult);
      const result=success(committed);return thenable(result)?Promise.resolve(result).catch(errorResult):result;
    }catch(error){return errorResult(error);}
  }
  const confirm=Object.freeze((account,body)=>run(account,body,'confirm',['requestId','foodId','stage','evidenceId'],({tx,account,input,stamp})=>{
    if(!['find','taste'].includes(input.stage)||!id(input.evidenceId))reject('invalid_request');
    const food=foodFor(input.foodId);
    return chain(proofs[input.stage](tx,account,{foodId:food.id,evidenceId:input.evidenceId}),proof=>{
      if(!exact(proof,['npcId','atMs','verified'])||proof.verified!==true||!id(proof.npcId)||!time(proof.atMs)||proof.atMs>clock())reject('invalid_proof');
      return stamp(food,input.stage,proof,{ok:true});
    });
  }));
  const startLesson=Object.freeze((account,body)=>run(account,body,'startLesson',['requestId','foodId'],({tx,account,input,state,finish})=>{
    const food=foodFor(input.foodId);needStages(state,food);
    return chain(near(tx,account,food.teacher),()=>{
      let token='';for(let i=0;i<4;i++){const random=rng();if(!Number.isFinite(random)||random<0||random>=1)reject('unavailable');token+=Math.floor(random*0x100000000).toString(16).padStart(8,'0');}
      const lessonId='foodlesson:'+token,key=lessonKey(account,lessonId);
      return chain(tx.readReceipt(key),existing=>{
        if(existing!==undefined&&existing!==null)reject('conflict');
        const task=required(host.plugin(food.jobId).makeTask(token,'hoc_viec',{mode:'lesson',role:null,foodIds:[food.id]}));
        const lesson={kind:'lesson',accountId:account,lessonId,foodId:food.id,teacherId:food.teacher,task,startedAtMs:clock(),finished:false};
        lessonValid(lesson,account,lessonId);
        if(checkFoodEvents([],task).ok!==true)reject('invalid_lesson');
        return chain(tx.writeReceipt(key,lesson),saved=>{required(saved);return finish({ok:true,lessonId,task:structuredClone(task)});});
      });
    });
  }));
  const finishLesson=Object.freeze((account,body)=>run(account,body,'finishLesson',['requestId','lessonId','events'],({tx,account,input,state,stamp,finish})=>{
    if(!id(input.lessonId)||!Array.isArray(input.events))reject('invalid_request');
    const key=lessonKey(account,input.lessonId);
    return chain(tx.readReceipt(key),lesson=>{
      if(!lesson||lesson.accountId!==account)reject('conflict');
      const food=lessonValid(lesson,account,input.lessonId);needStages(state,food);
      if(lesson.finished===true){
        if(lesson.eventsBytes!==JSON.stringify(input.events))reject('conflict');
        return finish({ok:true,lessonId:input.lessonId,replayed:true});
      }
      return chain(near(tx,account,food.teacher),()=>{
        const at=clock(),elapsedS=(at-lesson.startedAtMs)/1000,task=lesson.task,plugin=host.plugin(food.jobId);
        const raw=checkFoodEvents(input.events,task);
        if(raw.ok!==true)reject('invalid_lesson_log');
        const evaluated=host.evaluate({jobId:food.jobId,task,events:input.events,elapsedS,afkMs:0});
        if(evaluated.valid!==true||scoreLog(tables.jobs,plugin,input.events,task).valid!==true)reject('invalid_lesson_log');
        const scored=plugin.score(input.events,task),order=scored?.orders?.find(o=>o.orderId===task.orders[0].id&&o.foodId===food.id);
        if(scored?.valid!==true||order?.served!==true||order.completeRecipe!==true)reject('incomplete_recipe');
        return stamp(food,'learn',{npcId:food.teacher,atMs:at},{ok:true,lessonId:input.lessonId},()=>tx.writeReceipt(key,
          {...lesson,finished:true,finishedAtMs:at,eventsBytes:JSON.stringify(input.events)}));
      });
    });
  }));
  return Object.freeze({confirm,startLesson,finishLesson});
});
