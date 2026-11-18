// tests/fixtures/gfxn3/old_paths.mjs — GFX-N3 reference paths.
// The three functions below are VERBATIM copies of js/clearance.js before the GFX-N3 load-time optimisation
// (commit c3e12310b; only the export names carry an `old` prefix), and OLD_REJECT_BLOCK is the verbatim
// pre-change support filter of inst() in js/props.js. tests/gfxn3_props_identity.test.mjs runs the real prop
// placement through them (plus roadnet's surfaceAt.ref) and requires output identical to the shipped paths.
import { onCarriage, propFootprint as shippedFootprint } from '../../../js/clearance.js';

const FOOTPRINTS = new WeakMap();
export function oldOnCarriageDisc(x, z, r = 0) {
  if (onCarriage(x, z)) return true;
  if (r <= 0) return false;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (onCarriage(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true; }
  return false;
}

export function oldPropFootprint(geometry, variant = 0, green = null, supportHeight = 1.6) {
  let cache = FOOTPRINTS.get(geometry);
  if (!cache) FOOTPRINTS.set(geometry, cache = new Map());
  const key = variant + ':' + supportHeight + ':' + (green ? green.join(',') : '');
  if (cache.has(key)) return cache.get(key);
  const { position:p, aVar, aPart } = geometry.attributes;
  const points = [], vertices=[]; let bottom=Infinity;
  for(let i=0;i<p.count;i++) {
    if(aVar && Math.abs(aVar.getX(i)-variant)>.5) continue;
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(green && aPart) {
      const pot=green[1]>=.5?1:0,tr=green[1]>=1.5?1:0;
      if(aPart.getX(i)<1.5) {if(!pot)continue;x*=tr?2.3:1;z*=tr?.8:1;}
      else {y=y*green[2]+.4*pot-.06*(1-pot);x*=green[3]*(tr?2.15:1);z*=green[3]*(tr?.8:1);}
    }
    bottom=Math.min(bottom,y);points.push([x,y,z]);vertices[i]=[x,y,z];
  }
  // Long rails/table feet can straddle an alley with both end vertices outside it.
  // Sample low triangle edges as well, with at most 0.4 m between probes.
  const index=geometry.index, count=index ? index.count : p.count;
  for(let i=0;i<count;i+=3) {
    const tri=[0,1,2].map(k=>vertices[index ? index.getX(i+k) : i+k]);
    if(tri.some(v=>!v)) continue;
    for(let k=0;k<3;k++) {
      const a=tri[k],b=tri[(k+1)%3];
      if(a[1]>bottom+supportHeight || b[1]>bottom+supportHeight) continue;
      const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.4);
      for(let j=1;j<n;j++) {const t=j/n;points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);}
    }
  }
  const seen=new Set(),foot=[];
  for(const [x,y,z] of points) if(y<=bottom+supportHeight) {
    const k=Math.round(x*20)+','+Math.round(z*20);
    if(!seen.has(k)) {seen.add(k);foot.push([x,z]);}
  }
  cache.set(key,foot);return foot;
}

export function oldPropFitsCarriageway(foot, item, hit = oldOnCarriageDisc, margin = .12) {
  const c=Math.cos(item.heading||0),s=Math.sin(item.heading||0),sc=item.sc||[1,1,1];
  return foot.every(([x,z])=>!hit(item.x+x*sc[0]*c+z*sc[2]*s,item.z-x*sc[0]*s+z*sc[2]*c,margin));
}

// Reference footprint that also checks the shipped propFootprint point by point (same points, same order,
// same bits) the first time each cached reference footprint is produced.
export const compared = { footprints: 0, points: 0, mismatches: [] };
const checked = new WeakSet();
export function propFootprint(geometry, variant, green, supportHeight) {
  const old = oldPropFootprint(geometry, variant, green, supportHeight);
  if (!checked.has(old)) {
    checked.add(old);
    const now = shippedFootprint(geometry, variant, green, supportHeight);
    let same = now.length === old.length;
    for (let i = 0; same && i < old.length; i++) same = now[i].length === 2 && Object.is(now[i][0], old[i][0]) && Object.is(now[i][1], old[i][1]);
    compared.footprints++; compared.points += old.length;
    if (!same && compared.mismatches.length < 5) compared.mismatches.push({ variant, green, supportHeight, old: old.length, now: now.length });
  }
  return old;
}
export { oldPropFitsCarriageway as propFitsCarriageway, oldOnCarriageDisc as onCarriageDisc };

// Verbatim pre-change body of the support filter in inst() (js/props.js).
export const OLD_REJECT_BLOCK = "      list = list.filter(it => {\n        const key = supportKey(it);\n        const bad = rejectedSupports.has(key) || (solidGround.test(name) && !propFitsCarriageway(propFootprint(geo,it.v||0,it.g,1.6/(it.sc?.[1]||1)),it));\n        if (!bad) return true;\n        if (!rejectedSupports.has(key)) {\n          rejectedSupports.add(key);placementRejects.push({type:name,x:it.x,z:it.z,variant:it.v||0});\n          // Detach only the collider belonging to this rejected support; the index\n          // may already exist, so follow clearance's established detached sentinel.\n          for (const col of ctx.colliders || []) if(Math.abs(col.x-it.x)<.01 && Math.abs(col.z-it.z)<.01 && col.r<=2.2) col.x=1e7;\n        }\n        return false;\n      });\n";
