// The photographs have incomplete flights and uncertain perspective: preserve error bars.
import fs from 'node:fs';
import path from 'node:path';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
import {s9Layout} from '../../../js/lm/thptnq_r1_pose.js';
const E=path.resolve(process.argv[2]),s=s9Layout(NQ_PLAN.elements.D8,NQ_PLAN.elements.S9);
const rows=[
 ['riser',.20,.025,s.riser,'N081 tile scale and nosing sequence; N087 shows near-square rise/tread perspective'],
 ['tread',.28,.025,s.tread,'N081 floor-grid survey cross-check; N087 repeated nosings'],
 ['first_riser',.30,.05,s.riser,'The 0.30 m survey value describes the first vertical rise, not the horizontal tread. Partly occluded by newel.'],
 ['flight_width',1.78,.15,s.westFlight?Math.max(...s.lower.map(p=>(p[0]-s.frame.origin[0])*s.frame.u[0]+(p[1]-s.frame.origin[1])*s.frame.u[1]))-s.westFlight:null,'N081 between wall-side and open-edge nosing ends, N086 cross-check'],
 ['newel_section',.14,.025,null,'N081 and N086: square section compared with 8 cm stand legs'],
 ['newel_above_first_tread',1.00,.10,null,'N081 and N086 top versus first nosing; rough, chipped ochre concrete'],
 ['handrail_width',.13,.025,null,'N087 section and N081 newel comparison'],
 ['handrail_depth',.15,.03,null,'N087 rounded upper face'],
 ['baluster_pitch',.28,.025,s.tread,'One dark green vertical with elongated rectangular frame on each visible tread in N087'],
 ['grey_strip_width',.22,.04,null,'N087 open edge: roughly one eighth of flight width'],
 ['ground_storey',5.0,.4,NQ_PLAN.elements.D8.upperFloor,'N073 floor-to-upper-floor / 1.02 m drum-head ratio, corrected for the small depth difference; N079/N080 perspective cross-check'],
 ];
const result={method:'Architectural tile calibration plus independent owner-photo survey, with conservative uncertainty. No photo pixels enter shipped materials.',rows:rows.map(([item,photo,error,base,method])=>({item,photo,error,base,method})),
 visibleCount:{photo:'N087',unambiguousTreads:10,flightIncomplete:true,estimatedFullFlight:[12,13],note:'The upper end is cropped/occluded; ten visible treads are not a claim of ten total risers.'},
 decision:'R7: ground-storey estimate 5.0 ±0.4 m exceeds 4.30 m. Retain BASE flight pitch (12 risers), 1.4 m landing and unchanged storey; apply finishes only. Re-pitch belongs after the plan-owned D8 storey correction and NQDANHNHAN1.',layout:s};
fs.writeFileSync(path.join(E,'s9_check.json'),JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(path.join(E,'S9_FOLLOWUP.md'),'# D8 storey and S9 after NQDANHNHAN1\n\nOwner review: the photos indicate a ground storey of 5.0 ±0.4 m; the current plan is 4.05 m. R7 defers the height and pitch together.\n\nAfter NQDANHNHAN1 lands, the plan owner should fit fixed facade corners in N073/N079/N080, confirm the finished floor and slab heights, update D8 upperFloor/eave and affected rooms/doors.L2, then fit both S9 flights to approximately 0.20 m rises and 0.28 m treads. Count all risers on a complete flight before changing the layout; retain a 1.2–2.0 m landing, first riser on the veranda back line, and the existing S9 outline. Rebuild routes/soffits/rails and re-run both jobs’ prompt competition tests plus the B3 veranda view.\n');
console.log(JSON.stringify({riser:s.riser,tread:s.tread,landing:s.landingDepth,decision:result.decision}));
