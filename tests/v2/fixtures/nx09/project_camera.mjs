// Equivalent injected camera.project path; the stage still owns the real Three
// camera, setView, aspect and authored cab/outside poses. No projection fallback.
import {Vector3} from '/lib/three.module.js';
import {mountCrane as mount} from '/js/jobs4/port/crane.js?nx09-provider-source';
export {formatCraneNumber} from '/js/jobs4/port/crane.js?nx09-provider-source';
export const mountCrane=(options={})=>{
  const original=options.camera;
  if(!original?.camera?.isCamera)return mount(options);
  return mount({...options,camera:{...original,project(position){
    const v=new Vector3(...position).project(original.camera);
    return {x:(v.x+1)/2,y:(1-v.y)/2,visible:v.z>=-1&&v.z<=1};
  }}});
};
