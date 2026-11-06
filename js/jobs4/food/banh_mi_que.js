import {replayBanhMiQue} from '../../shared/v2/jobs/food/banh_mi_que.js';
import {mountFoodPair} from './banh_da_cua.js';

// Keep the G4b work/hint rectangles: the long two-side label gets the first
// row, with ember zones and coverage together below it in the existing band.
const cssLeases=new WeakMap();
function portraitGauges(root){
  const doc=root?.ownerDocument;
  if(!doc?.createElement||!doc.head||!root?.dataset)return ()=>{};
  const previous=root.dataset.g4dMiGauges;
  root.dataset.g4dMiGauges='true';
  let entry=cssLeases.get(doc);
  if(!entry){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/food_banh_mi_que.css',import.meta.url).href;doc.head.append(link);entry={link,refs:0};cssLeases.set(doc,entry);}
  entry.refs++;let released=false;
  return ()=>{if(released)return;released=true;if(--entry.refs===0){entry.link.remove();cssLeases.delete(doc);}if(previous===undefined)delete root.dataset.g4dMiGauges;else root.dataset.g4dMiGauges=previous;};
}

export const mountBanhMiQue=Object.freeze(ports=>{
  const mounted=mountFoodPair(ports,'banh_mi_que',replayBanhMiQue);
  if(mounted.ok===false)return mounted;
  const releaseGauges=portraitGauges(ports.root);let disposed=false;
  return Object.freeze({update:mounted.update,dispose(){if(disposed)return;disposed=true;mounted.dispose();releaseGauges();}});
});
