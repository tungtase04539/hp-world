import {tourStepEvents} from '../shared/tour_steps.js';

// Listeners are installed before dispatch: already-owned stamps/intros may ACK
// synchronously. Re-rendering a step keeps its pending/ready state intact.
export function createTourStepRunner({target = window, complete}) {
  let current = null, off = () => {}, generation = 0;
  function clear() { generation++; off(); off=()=>{}; current=null; }
  function bind(key, step) {
    if(current?.key === key)return current;
    clear();
    const spec=tourStepEvents(step), token=generation;
    if(!spec)return null;
    const state=current={key,ready:false,pending:false};
    const ready=()=>{if(token!==generation||state.ready)return;state.ready=true;off();complete();};
    if(spec.response){
      const listener=e=>{if(state.pending && Object.entries(spec.match).every(([k,v])=>e.detail?.[k]===v))ready();};
      target.addEventListener(spec.response,listener);
      off=()=>target.removeEventListener(spec.response,listener);
    }
    state.start=()=>{
      if(state.ready)return complete();
      state.pending=true;
      if(spec.request)target.dispatchEvent(new CustomEvent(spec.request,{detail:spec.detail}));
      if(!spec.response)ready();
    };
    // Event-only steps listen as soon as they become active.
    if(!spec.request)state.pending=true;
    return state;
  }
  return {bind,clear,destroy:clear};
}
