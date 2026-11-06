import {replayBanhMiQue} from '../../shared/v2/jobs/food/banh_mi_que.js';
import {mountFoodPair} from './banh_da_cua.js';

// Keep the G4b work/hint rectangles: the long two-side label gets the first
// row, with ember zones and coverage together below it in the existing band.
function portraitGauges(root){
  const doc=root?.ownerDocument;
  if(!doc?.createElement||!root?.append)return ()=>{};
  const previous=root.dataset.g4dMiGauges,style=doc.createElement('style');
  root.dataset.g4dMiGauges='true';
  const scope='[data-g4d-mi-gauges="true"] .food-frame[data-layout="port"]';
  style.textContent=`
${scope} .food-gauges { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:repeat(2,minmax(0,1fr)); gap:2px 8px; }
${scope} .food-gauge { grid-template-rows:14px 5px; row-gap:2px; align-content:center; }
${scope} .food-gauge[data-gauge-id="pips"] { grid-column:1 / -1; }
${scope} .food-gauge-word { line-height:14px; }
${scope} .food-gauge-track { height:5px; }
${scope} .food-gauge-track::after { height:9px; top:-3px; }
`;
  root.append(style);
  return ()=>{style.remove();if(previous===undefined)delete root.dataset.g4dMiGauges;else root.dataset.g4dMiGauges=previous;};
}

export const mountBanhMiQue=Object.freeze(ports=>{
  const mounted=mountFoodPair(ports,'banh_mi_que',replayBanhMiQue);
  if(mounted.ok===false)return mounted;
  const releaseGauges=portraitGauges(ports.root);let disposed=false;
  return Object.freeze({update:mounted.update,dispose(){if(disposed)return;disposed=true;mounted.dispose();releaseGauges();}});
});
