import {openingSpec} from './opening.mjs';
// Owner's final film corrections; the approved V2 timeline remains the source.
export function finalSchoolShot(input) {
  const s=structuredClone(input);
  if(s.id==='f01_cong_mo'){s.camera=openingSpec();s.labels=false;}
  if(s.id==='f03_trong') {
    s.camera={...s.camera,center:[-208.2,1.45,306.95],radius:[3.4,3.4],height:[1.9,1.95],startDeg:211,sweepDeg:-4,lens:{mm:30}};
    s.subject={...s.subject,at:[-207.87830471893065,306.2949913395503],yawDeg:-45.213877557};
    s.render={...s.render,exposureScale:1.12};
  }
  if(s.id==='f04_bang_tri_an') {
    s.camera={...s.camera,from:[-211.65,3,264.1],to:[-211.48,3,264.22],look:[-207.762,1.3,263.486],lens:{mm:41}};
  }
  if(s.id==='f06b_san_hoang_hon') {
    s.time=[16.05,16.15];delete s.timeRel;
    s.render={...s.render,exposureScale:1.4,fogDensity:.00004};
  }
  if(s.id==='f05_tang_hoa') {
    s.camera={move:'push',y:'abs',from:[-210.5,3.55,265.3],to:[-210.8,3.55,265.4],look:[-209.5,3.1,269.2],lens:{mm:46},ease:'soft'};
    s.render={...s.render,exposureScale:1.2};s.time=15.8;delete s.timeRel;
  }
  return s;
}
