// Player input instructions for the real tea UI. This produces no canonical
// event log, proof, task, score or completion DTO. G4 owns every emitted event.
export function teaInputs(task){
 if(task.jobId!=='tra_da'||task.mode!=='lesson')throw Error('tea_lesson_required');
 const inputs=[],key=(atMs,type,code)=>inputs.push({atMs,type,code});
 const tap=(atMs,code)=>{key(atMs,'keydown',code);key(atMs+1,'keyup',code);};
 for(const step of task.params.plan){
  if(['brew','pour'].includes(step.op)){
   key(step.startAtMs,'keydown','Space');key(step.targetAtMs,'keyup','Space');
  }else if(step.op==='ice'){
   for(let i=0;i<step.count;i++)tap(step.targetAtMs-(step.count-i)*task.params.leadMs/2,'Space');
   tap(step.targetAtMs,'KeyE');
  }else if(step.op==='reply')tap(step.targetAtMs,'Digit'+(step.replies.findIndex(r=>r.fit==='fitting')+1));
  else tap(step.targetAtMs,step.op==='serve'?'KeyE':'Space');
 }
 return inputs.sort((a,b)=>a.atMs-b.atMs);
}
export function dispatchKey(root,{type,code}){
 const win=root.ownerDocument.defaultView,init={bubbles:true,cancelable:true,code,key:code==='Space'?' ':code,repeat:false};
 const event=typeof win.KeyboardEvent==='function'?new win.KeyboardEvent(type,init):Object.assign(new Event(type,{bubbles:true,cancelable:true}),{code,key:init.key,repeat:false});
 root.dispatchEvent(event);
}
