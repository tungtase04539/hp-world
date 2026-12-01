// Independent fake authored from Board host API v1 in the task, not from host code.
import * as THREE from 'three';
export function fakeHost({manual=false,choice='q',store=new Map(),tier=0,lang='vi'}={}){
  const calls=[];let clock=1000;
  const now=()=>manual?clock:performance.now();
  function log(method,...args){calls.push({method,args:structuredClone(args),at:now()});}
  const host={THREE,tier,lang,isTouch:()=>false,reducedMotion:()=>false,now,
    store:{get(key){log('store.get',key);return structuredClone(store.get(key));},set(key,value){log('store.set',key,value);store.set(key,structuredClone(value));}},
    record(value){log('record',value);},sound:{play(id,options){log('sound.play',id,options);}},
    setPieces(pieces,options){log('setPieces',pieces,options);},
    async animateMove(move){log('animateMove',move);},async result(result){log('result',result);},
    async pickPromotion(cell,values){log('pickPromotion',cell,values);return choice;},
    status(text){log('status',text);},announce(text){log('announce',text);},thinking(on){log('thinking',on);},error(code){log('error',code);}
  };
  return {host,calls,store,advance(ms){clock+=ms;return clock;},events(method){return calls.filter(c=>c.method===method);}};
}
export async function until(predicate,ms=3000){const end=performance.now()+ms;while(!predicate()){if(performance.now()>end)throw new Error('Timed out waiting for fake host');await new Promise(r=>setTimeout(r,10));}}
