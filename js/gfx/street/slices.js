// Cooperative checkpoints use their own clock; admission owns options.now.
// Most checks finish immediately. Reuse their completed delegate instead of
// allocating a generator for every operation in the full-world scans.
const checkpointDone=Object.freeze({done:true});
const checkpointEmpty=Object.freeze({[Symbol.iterator](){return this;},next(){return checkpointDone;}});
export function createCheckpoint({now=()=>performance.now(),budgetMs=8,maxOps=128}={}){
 let start=now(),ops=0;
 function* pause(){yield;start=now();ops=0;}
 function checkpoint(){
  ops++;
  return ops>=maxOps||now()-start>=budgetMs?pause():checkpointEmpty;
 }
 checkpoint.pause=pause;
 return checkpoint;
}
export function drain(iterator){let step;do{step=iterator.next();}while(!step.done);return step.value;}

// Stable bottom-up merges, including native sort's undefined/hole tail policy.
export function* stableSortSteps(array,compare=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0,cp=createCheckpoint()){
 let source=[],undefineds=0;
 for(let i=0;i<array.length;i++){
  if(i in array){if(array[i]===undefined)undefineds++;else source.push(array[i]);}
  yield* cp();
 }
 let target=new Array(source.length);
 for(let width=1;width<source.length;width*=2){
  for(let lo=0;lo<source.length;lo+=width*2){
   const mid=Math.min(lo+width,source.length),hi=Math.min(lo+width*2,source.length);let a=lo,b=mid;
   for(let i=lo;i<hi;i++){
    let left=b>=hi;
    if(!left&&a<mid){left=!(compare(source[a],source[b])>0);yield* cp();}
    target[i]=left?source[a++]:source[b++];yield* cp();
   }
  }
  [source,target]=[target,source];
 }
 let i=0;for(const value of source){array[i++]=value;yield* cp();}
 for(let n=0;n<undefineds;n++){array[i++]=undefined;yield* cp();}
 while(i<array.length){delete array[i++];yield* cp();}
 return array;
}

// Copy repeated references independently. Only a reference on this DFS path
// is cyclic. Object entries retain insertion order and omit undefined values.
export function* copySteps(value,cp=createCheckpoint(),ancestors=new Set()){
 yield* cp();
 if(value===null||['string','boolean'].includes(typeof value))return value;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nonfinite dressing output');return Object.is(value,-0)?0:value;}
 if(value===undefined)return undefined;
 if(typeof value!=='object'||value instanceof Map||value instanceof Set)throw Error('Nonserializable dressing output');
 if(ancestors.has(value))throw Error('Cyclic dressing output');
 ancestors.add(value);
 const list=Array.isArray(value)||ArrayBuffer.isView(value),out=list?[]:{};
 if(list){
  // Array.from also accepts non-iterable views (DataView -> an empty array).
  const method=value[Symbol.iterator],rows=typeof method!=='function'?Array.from(value):{[Symbol.iterator]:()=>method.call(value)};
  for(const v of rows)out.push(yield* copySteps(v,cp,ancestors));
 }else for(const k of Object.keys(value)){
  // Read each value between checkpoints; Object.entries eagerly reads a whole
  // wide record before the first recursive copy can yield.
  const v=value[k];
  if(v!==undefined)Object.defineProperty(out,k,{value:yield* copySteps(v,cp,ancestors),writable:true,enumerable:true,configurable:true});
  yield* cp();
 }
 ancestors.delete(value);return out;
}
export function* freezeSteps(value,cp=createCheckpoint()){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const v of Object.values(value)){yield* freezeSteps(v,cp);yield* cp();}
  Object.freeze(value);yield* cp();
 }
 return value;
}
export function* mapSteps(rows,fn,cp){const out=[];let i=0;for(const row of rows){out.push(fn(row,i++));yield* cp();}return out;}
export function* filterSteps(rows,fn,cp){const out=[];let i=0;for(const row of rows){if(fn(row,i++))out.push(row);yield* cp();}return out;}
export function* arraySteps(rows,cp){const out=[];for(const row of rows){out.push(row);yield* cp();}return out;}
export function* findSteps(rows,fn,cp){let i=0;for(const row of rows){const found=fn(row,i++);yield* cp();if(found)return row;}return undefined;}
export function* someSteps(rows,fn,cp){let i=0;for(const row of rows){const found=fn(row,i++);yield* cp();if(found)return true;}return false;}
