// NQCOLLIDE3: independent geometric witnesses for the owner's allowed removals.
// A zone name or a runtime barrier's label is never an exemption.
import {pointIn,zoneOf} from './cam_audit.mjs';
import {ringDist} from './layout_probe.mjs';
await import('../../../tests/net/register.mjs');
const {basis,centre,uv,clip}=await import('../../../js/lm/thptnq_geometry.js');

export function removalWitness(ctx,p,radius=.44) {
  const contact=ring=>ringDist([p.x,p.z],ring)<radius-1e-7;
  if(!pointIn(ctx.POLY,p.x,p.z))return null;
  const shells=['D1','D3','D6','D7','D8','J1','J2'];
  // Existing visible wall bodies at the foot height, including their player-disc
  // clearance. The source is the BASE builder's ordinary solids, not new data.
  for(const [i,s] of ctx.b.pend.solids.entries())if(p.y<2+s.h-1e-7&&contact(s.ring)&&shells.some(id=>ringDist([p.x,p.z],ctx.E[id].poly)<radius+.2))
    return {kind:'shell_wall_contact',source:'base.solids['+i+']',ring:s.ring,top:2+s.h};
  for(const t of ctx.b.pend.terraces){
    if(!/^(S[289]_(lower|upper|landing)|D9)$/.test(t.id)||!contact(t.ring))continue;
    const f=t.frame,d=(p.x-f.ox)*Math.sin(f.th)+(p.z-f.oz)*Math.cos(f.th),first=t.rows[0],last=t.rows.at(-1);
    const rise=t.rows.length>1?(last.y-first.y)/(t.rows.length-1):0;
    const underside=t.rows.length>1?first.y-rise+(last.y-first.y+rise)*(d-first.d0)/(last.d1-first.d0)-.16:first.y-.16;
    const clearance=underside-p.y;
    if(clearance>=0&&clearance<1.9+1e-7)return {kind:/landing/.test(t.id)?'landing_pocket':'under_stair_low_clearance',source:t.id,clearance,ring:t.ring};
  }
  // Empty shells exclude the veranda itself. Contact means the player's body
  // intersects the shell, not that every point bearing its zone name is solid.
  for(const id of shells){
    // NQCOLLIDE7: D7/D8 stairwell room footprints exclude bodies at every tread height.
    const q=ctx.E[id];if(p.y>=2+(q.upperFloor&&!['D7','D8'].includes(id)?q.upperFloor-1.25:q.eave))continue;
    let ring=q.poly;
    if(['D7','D8','J1','J2'].includes(id)){
      let f=basis(...(q.yard_face??q.poly.slice(0,2)));if(uv(f,centre(q.poly))[1]>0)f=basis(q.yard_face[1],q.yard_face[0]);
      ring=clip(ring,q=>uv(f,q)[1]+2.2,false);
    }
    const roomFloors=['D7','D8'].includes(id)?ctx.b.pend.terraces.filter(t=>t.id?.startsWith(id+'_room_')).map(t=>t.ring):[ring];
    // The BASE floor polygons already subtract the surveyed stair wells; an
    // entire building footprint must never waive a legitimate stair approach.
    for(const R of roomFloors)if(contact(R))return {kind:'shell_interior_contact',source:id,ring:R};
  }
  return null;
}

// Enumerate ALL stable walking surfaces, including nodes absent from the base
// gate graph. Sampling a floor at its actual height avoids inventing roof tops.
export function standableCensus(ctx,nav) {
  const candidates=new Map();
  function add(i,j,ref){
    const [x,z]=nav.at(i,j);if(!nav.allowed(x,z))return;
    const y=ctx.surfaceY(x,z,ref);if(Math.abs(ctx.surfaceY(x,z,y)-y)>1e-6)return;
    const k=nav.key(i,j,y);if(candidates.has(k)||!nav.standable(i,j,y))return;
    candidates.set(k,{k,i,j,x,y,z,zone:zoneOf(ctx,x,z,y)});
  }
  for(let i=0;i<nav.nx;i++)for(let j=0;j<nav.nz;j++)add(i,j,2.08);
  for(const t of ctx.b.pend.terraces){
    const xs=t.ring.map(p=>p[0]),zs=t.ring.map(p=>p[1]),heights=[...new Set(t.rows.map(r=>r.y))];
    for(let i=Math.max(0,Math.ceil((Math.min(...xs)-nav.x0)/nav.step));i<=Math.min(nav.nx-1,Math.floor((Math.max(...xs)-nav.x0)/nav.step));i++)
      for(let j=Math.max(0,Math.ceil((Math.min(...zs)-nav.z0)/nav.step));j<=Math.min(nav.nz-1,Math.floor((Math.max(...zs)-nav.z0)/nav.step));j++){
        const [x,z]=nav.at(i,j);if(!pointIn(t.ring,x,z))continue;
        for(const y of heights)add(i,j,y);
      }
  }
  const disconnected=[...candidates.values()].filter(p=>!nav.nodes.has(p.k));
  return {nodes:candidates.size,disconnected,byZone:disconnected.reduce((o,p)=>(o[p.zone]=(o[p.zone]??0)+1,o),{})};
}
