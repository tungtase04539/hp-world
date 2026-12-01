import { BENCHES } from './shared/benches.js';
import { STORY2_POINTS } from './shared/story2.js';
// Map v2 adapter: only public quest points cross this boundary. The map2 package supplies these APIs after merge.
const point = value => value && Number.isFinite(value.x) && Number.isFinite(value.z)
  ? Object.freeze({ x: value.x, z: value.z }) : null;

export function questMarker(map2, landmarkId) {
  if (typeof landmarkId !== 'string' || !/^[a-z0-9_.]+$/.test(landmarkId) || typeof map2?.publicMarker !== 'function') return null;
  return point(map2.publicMarker(landmarkId));
}

export function questRoute(map2, from, landmarkId) {
  const start = point(from);
  const target = questMarker(map2, landmarkId);
  if (!start || !target || typeof map2?.publicRoute !== 'function') return null;
  const route = map2.publicRoute(start, target);
  if (!Array.isArray(route) || route.length < 2 || route.length > 512) return null;
  const cleaned = route.map(point);
  return cleaned.every(Boolean) ? Object.freeze(cleaned) : null;
}

// Stable public NPC placement shared by server and integration; avoid stacked rigs.
export function questNpcPublicPoints(catalog, landmarks) {
  const counts = new Map(), result = {};
  for (const npc of catalog ?? []) {
    const anchor = landmarks[npc.landmarkId];
    if (!anchor) continue;
    const index = counts.get(npc.landmarkId) ?? 0;
    counts.set(npc.landmarkId, index + 1);
    result[npc.id] = { ...anchor, x: anchor.x + 6 + index * 12, z: anchor.z + 4 };
    if (npc.publicPoint && Number.isFinite(npc.publicPoint.x) && Number.isFinite(npc.publicPoint.z)) result[npc.id] = {...anchor,...npc.publicPoint};
    if (npc.id === 'linh_sang') {
      const table=BENCHES.find(b=>b.id==='opera-tea');
      result[npc.id]={...anchor,x:table.x+2.5,z:table.z};
    }
  }
  const fixed={linh_sang:'tea',thao_hoa:'flowers',truc_so:'shuttle',sau_bien3:'port',phuc_anh:'lechan'};
  for(const [id,key] of Object.entries(fixed))if(result[id])result[id]={...result[id],...STORY2_POINTS[key]};
  return result;
}
