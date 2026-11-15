import {buildRoutes as previousRoutes,groundPlanner} from '../qa/nqcampus/routes.mjs';
export {clearanceAt} from '../qa/nqcampus/routes.mjs';
export function buildRoutes(built){
  const report=previousRoutes(built),L=built.info.layout,E=built.info.campus.elements;
  const [x,z]=L.gate.point,dx=L.clock.point[0]-x,dz=L.clock.point[1]-z,m=Math.hypot(dx,dz),n=[dx/m,dz/m];
  const outside=[x-n[0]*1.5,z-n[1]*1.5],inner=[x+n[0]*3,z+n[1]*3];
  const search=groundPlanner({...built,pend:{...built.pend,solids:[...built.pend.solids,...report.eventRings]}});
  report.routes.G1_central=[outside,[x,z],inner,...search(inner,E.X1.point),...search(E.X1.point,report.yard)];
  return report;
}
