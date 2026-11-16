// LT4V4A0 B1 proposal, metres. Pure data: no rendering, side effects or imports.
// yaw is a world bearing toward local +Z (sin(yaw), cos(yaw)); goals face inward.
// The owner must approve B1 before any of this furniture is built in the game.
const freeze = value => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};

// js/lm/lachtray_exterior.js:7-8; +u follows the long pitch edge, +d faces W.
export const FIELD = freeze({x:727.33, z:627.805, th:Math.atan2(-67.03,76.78)});
const C = Math.cos(FIELD.th), S = Math.sin(FIELD.th);
export function toWorld(u, d) {
  return {x:FIELD.x+C*u+S*d, z:FIELD.z-S*u+C*d};
}
export function toField(x, z) {
  const dx=x-FIELD.x, dz=z-FIELD.z;
  return {u:C*dx-S*dz, d:S*dx+C*dz};
}
const point = (u,d,extra={}) => ({u,d,...toWorld(u,d),...extra});
const rectangle = (u0,u1,d0,d1) => ({u0,u1,d0,d1,
  corners:[[u0,d0],[u1,d0],[u1,d1],[u0,d1]].map(([u,d])=>point(u,d))});

// OSM way 242712123: tests/fixtures/ltstada/stadium_osm.json:1, game_xz.
// Measured opposite edges: 101.922467101224 x 66.380108466317 m.
// Drawn ground: tools/gen_landuse.mjs:111-113 (soccer -> TURF), :145-167
// -> js/landuse_data.js -> js/landuse.js:18, world.js:1001-1011.
// The survey quad has 0.432219 m shear; these are mean EDGE lengths, not its AABB
// or the track. Raster resolution is 2 m. Keep the surveyed ring for comparison.
export const PITCH = freeze({halfLength:50.9612335506118, halfWidth:33.19005423315844,
  osmWay:242712123, rasterResolution:2,
  ring:[[666.95,619.15],[743.73,686.18],[787.71,636.46],[710.93,569.43]]});

// Four existing chair positions nearest the tunnel, inside each 10 x 2.2 shelter.
// Index 0 / 4 is captain; team-local index 0 is always nearest u=0.
export const DUGOUTS = freeze([-23,23].map((u,team)=>point(u,44,{
  id:team===0?'red':'blue',team,length:10,depth:2.2,height:2.6,yaw:FIELD.th+Math.PI,
  seats:Array.from({length:4},(_,seat)=>point(u-4.3+.95*(team===0?9-seat:seat),44.25,
    {index:team*4+seat,seat,team,captain:seat===0,yaw:FIELD.th+Math.PI}))
})));

// Right of the 5 m tunnel mouth: board left edge u=5.4 clears its edge by 2.9 m.
// Its face looks toward the pitch-side walkway (negative d); read from d=43.8.
export const NOTICEBOARD = freeze(point(7,45.8,{width:3.2,depth:.25,height:2.2,
  yaw:FIELD.th+Math.PI,approach:point(7,43.8)}));
export const SLOTS = freeze([[-PITCH.halfLength,0],[0,PITCH.halfLength]].map(([u0,u1],slot)=>({
  slot,...rectangle(u0,u1,-PITCH.halfWidth,PITCH.halfWidth),centre:point(slot===0?-26:26,0)
})));
export const TUG = freeze(SLOTS.map(({slot,centre})=>({
  slot,centre,rope:{length:16,a:point(centre.u-8,0),b:point(centre.u+8,0)},
  marker:point(centre.u,0),lines:[-2,2].map(delta=>({a:point(centre.u+delta,-4),b:point(centre.u+delta,4)})),
  teams:[-1,1].map((side,team)=>Array.from({length:4},(_,seat)=>point(centre.u+side*(3+1.3*seat),0,
    {team,seat,index:team*4+seat,yaw:FIELD.th+(side<0?Math.PI/2:-Math.PI/2)}))),
  play:rectangle(centre.u-11,centre.u+11,-4,4)
})));
export const PENALTY = freeze([-1,1].map((side,slot)=>{
  const goalU=side*PITCH.halfLength, inward=-side;
  const area=(depth,width)=>rectangle(Math.min(goalU,goalU+inward*depth),Math.max(goalU,goalU+inward*depth),-width/2,width/2);
  const mark=point(goalU+inward*11,0);
  return {slot,side,goal:point(goalU,0,{width:7.32,height:2.44,netDepth:2,yaw:FIELD.th-side*Math.PI/2,
    posts:[point(goalU,-3.66),point(goalU,3.66)],net:[point(goalU+side*2,-3.66),point(goalU+side*2,3.66)]}),
    area:{depth:16.5,width:40.32,...area(16.5,40.32)},goalArea:{depth:5.5,width:18.32,...area(5.5,18.32)},
    mark,arc:{centre:mark,radius:9.15},kicker:point(mark.u+inward*.8,0),keeper:point(goalU+inward*.2,0),
    waiting:[-1,1].flatMap((d,team)=>Array.from({length:3},(_,i)=>point(goalU+inward*(20+i*3),d*26,{team,seat:i}))),
    play:rectangle(Math.min(goalU+side*3,goalU+inward*19.5),Math.max(goalU+side*3,goalU+inward*19.5),-23.16,23.16)};
}));
export const EXIT = freeze([-29,29].map((u,team)=>point(u,41.5,{team,yaw:FIELD.th+Math.PI})));
export const SPECTATOR_R = 115;
// Front of the W stand, above the walkway, outside its solid-below footprint.
export const CAMERAS = freeze(SLOTS.map(({slot,centre})=>({slot,
  tug:{eye:point(centre.u,47,{y:12,yaw:FIELD.th+Math.PI}),target:point(centre.u,0,{y:2.8})},
  penalty:{behind:{eye:point(PENALTY[slot].mark.u+(slot===0?7:-7),0,{y:4.2,yaw:FIELD.th+(slot===0?-Math.PI/2:Math.PI/2)}),target:point(PENALTY[slot].goal.u,0,{y:3.2})},
    side:{eye:point(PENALTY[slot].mark.u,47,{y:12,yaw:FIELD.th+Math.PI}),target:point(PENALTY[slot].mark.u,0,{y:2.8})}}})));
