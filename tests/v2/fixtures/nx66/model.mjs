export function cookingModel(look, overrides = {}) {
  const jobId=overrides.jobId??'banh_da_cua',job=look.jobs[jobId];
  return {
    jobId,stationId:jobId==='banh_da_cua'?'noi_rieu':job.stations[0],orderId:'o1',cueId:'c1',stageId:'noi_tang',quality:1.12,remainingMs:61000,
    gauges:[],controls:Object.entries(job.controls.touch.elements).map(([id,c])=>({id,kind:c.kind,label:id==='work'?'Giữ để nấu':id,enabled:true})),
    accessibility:{leftHanded:false,tapToHold:false,reducedMotion:false},feedback:null,...overrides
  };
}
