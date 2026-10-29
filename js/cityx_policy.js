// CITYX phase 1: pure policy; disabled unless explicitly selected in the URL.
export const CITYX_TILE = 450;
export const CITYX_CORE = 1600;
export const CITYX_BOUNDS = Object.freeze({minX:-2250,maxX:4050,minZ:-900,maxZ:3150});
export function cityxEnabled(search = '') {
  return new URLSearchParams(search).get('cityx') === '1';
}
const LIMITS = [
  [4,80000,32,16,1,420], [6,140000,48,24,1,520],
  [12,300000,96,48,2,700], [20,500000,160,80,3,900],
];
export function cityxBudget(tier) {
  const [cells,triangles,calls,mib,sliceMs,radius] = LIMITS[Math.max(0,Math.min(3,tier|0))];
  return {cells,triangles,calls,bytes:mib*1048576,sliceMs,radius};
}
export function cityxKey(x,z) { return `${Math.floor(x/CITYX_TILE)},${Math.floor(z/CITYX_TILE)}`; }
export function cityxInBounds(x,z) {
  const b=CITYX_BOUNDS;
  return x>=b.minX && x<=b.maxX && z>=b.minZ && z<=b.maxZ;
}
export function cityxDistance(tile,p) {
  return Math.hypot(Math.max(tile.x*CITYX_TILE-p.x,0,p.x-(tile.x+1)*CITYX_TILE),
    Math.max(tile.z*CITYX_TILE-p.z,0,p.z-(tile.z+1)*CITYX_TILE));
}
export function cityxSelect(tiles,player,camera,tier,resident=new Set()) {
  if(camera.y>1000)return [];
  const budget=cityxBudget(tier),used={cells:0,triangles:0,calls:0,bytes:0};
  return tiles.map(t=>{
    const pd=cityxDistance(t,player),cd=cityxDistance(t,camera);
    return {...t,d:Math.min(pd,cd),priority:Math.min(pd,cd+CITYX_TILE*.75)};
  }).filter(t=>t.d<budget.radius+(resident.has(t.key)?CITYX_TILE*.35:0))
    .sort((a,b)=>a.priority-b.priority||a.x-b.x||a.z-b.z)
    .filter(t=>{
      if(used.cells>=budget.cells||['triangles','calls','bytes'].some(k=>used[k]+t[k]>budget[k]))return false;
      used.cells++;for(const k of ['triangles','calls','bytes'])used[k]+=t[k];return true;
    });
}
// The same stochastic test is used in both shaders. Every pixel has one owner.
export function cityxOwnsDetail(fade,noise) { return noise < fade; }
