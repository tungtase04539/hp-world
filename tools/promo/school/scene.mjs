// Film-only staging. Positions are metres in the game's campus, not screen coordinates.
import {mulberry32} from '../camera.mjs';
import {OPENING} from './opening.mjs';

export const FPS = 60;
export const SEGMENT = Object.freeze([0, 1200]);
export const SEED = 20261120;
export const LAST_SHOT = 'f06b_san_hoang_hon';
export const LOOKS = Object.freeze(['hs', 'hs_bow', 'hsw', 'none', 'le', 'none', 'cn', 'none']);

export function identityRow(row) {
  return row.kind === 'a' ? {kind: 'a', name: row.name, khoa: row.khoa}
    : {kind: 's', given: row.given, khoa: row.khoa};
}

export function costumeFor(row, index) {
  const slot=index+Math.floor(index/8)*3;
  let look = LOOKS[slot % LOOKS.length];
  if (look === 'hs_bow' && row.gender !== 'f') look = 'hs';
  return {look, outfit: look === 'none' ? [32, 35, 36, 37][Math.floor(slot / 2) % 4] : 0};
}

export function yardPositions(count = 64) {
  const random = mulberry32(SEED), rows = [];
  // Eight loose rows, with a clear centre aisle from the gate to the stage.
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 8), col = i % 8;
    const x = -226 - row * 3.65 + (random() - .5) * .7;
    const z = 267 + col * 3.6 + (col >= 4 ? 2.2 : 0) + (random() - .5) * .65;
    rows.push({x, z, y: 2.04, yaw: Math.atan2(-260.3 - x, 286.85 - z) + (random() - .5) * .55, spd: 0, state: 0});
  }
  // Foreground gathering: staggered pairs near the entrance, with the other rows as depth.
  for(let i=0;i<20&&i<count;i++) {
    const row=Math.floor(i/5),col=i%5,depth=[6.5,8.1,9.8,11.4][row];
    const x=-220-depth+(random()-.5)*.22,z=276.6+depth*.285+(col-2)*1.2+(row%2?.48:0);
    rows[i]={x,z,y:2.04,yaw:Math.atan2(-260.3-x,286.85-z)+(random()-.5)*.7,spd:0,state:0};
  }
  // Additional V2 actors fill the yard, not the building beyond the old eight rows.
  for (let i = 64; i < count; i++) {
    const j=i-64, row=Math.floor(j/8), col=j%8;
    const x=-224.3-row*3.6+(random()-.5)*.35;
    const z=268.8+col*3.6+(col>=4?2.2:0)+(random()-.5)*.3;
    rows[i]={x,z,y:2.04,yaw:Math.atan2(-260.3-x,286.85-z),spd:0,state:0};
    for(let pass=0;pass<4&&rows.slice(0,i).some(p=>Math.hypot(p.x-rows[i].x,p.z-rows[i].z)<.85);pass++) rows[i].x-=.9;
  }
  return rows;
}

export function shotPositions(id, count = 64, t = 0) {
  const rows = yardPositions(count);
  if (id === 'f02_chao_co') {
    for (const p of rows) {p.yaw = Math.atan2(-255.3 - p.x, 291.47 - p.z); p.state = 64;}
  } else {
    for(const [a,b] of [[1,6],[12,13]])if(rows[b]) {
      rows[a].yaw=Math.atan2(rows[b].x-rows[a].x,rows[b].z-rows[a].z);
      rows[b].yaw=rows[a].yaw+Math.PI;
    }
    // Four real bot actors walk along unobstructed aisles, at walking pace.
    for (const [j, index] of [7, 23, 39, 55].entries()) {
      if (!rows[index]) continue;
      rows[index] = {...rows[index], x: -229 - j * 5.5 - t * .75, z: 281.3 + j * .2, yaw: -Math.PI / 2, spd: .75};
    }
    for (let j=0;j<6;j++) {
      const index=80+j*8;if(!rows[index])continue;
      const direction=j%2?1:-1;
      rows[index]={...rows[index],x:-230-j*3.1+direction*t*.7,z:j%2?297.4:264.8,yaw:direction*Math.PI/2,spd:.7};
    }
  }
  if (id === 'f03_trong') {
    for (let i = 0; i < 10; i++) rows[i] = {x: -217.5 - Math.floor(i / 5) * 2, z: 300.2 + (i % 5) * 1.6, y: 2.08, yaw: 1.45, spd: 0, state: 0};
  }
  if (id === 'f01_cong_mo') {
    const u=Math.max(0,Math.min(1,t/1.4)),aside=u*u*u*(10+u*(-15+6*u));
    const stepSpeed=30*u*u*(1-u)*(1-u)/1.4;
    // Welcome pairs flank the clear gate rail, before the distant ceremony rows.
    for (let i = 40; i < 56 && i < count; i++) {
      if (i === 55) continue;
      const j = i - 40, row = Math.floor(j / 4), col = j % 4;
      const x = -212.2 - row * 2.45, old=275.9+row*.25;
      const axis=OPENING.gateZ+(x-OPENING.gateX)*OPENING.slope;
      const z=old+(axis-old)*aside+[-3.7,-2.3,2.4,3.8][col];
      const facing=Math.atan2(-203-x,275-z),turn=Math.min(1,u*7,(1-u)*7);
      rows[i] = {x,z,y:2.04,yaw:facing*(1-turn),spd:Math.abs(axis-old)*stepSpeed,state:0};
    }
    for (let i=64;i<80&&i<count;i++) {
      const j=i-64,row=Math.floor(j/4),col=j%4;
      const x=-208.4-row*2.55,old=275.6+row*.28;
      const axis=OPENING.gateZ+(x-OPENING.gateX)*OPENING.slope;
      const z=old+(axis-old)*aside+[-5,-3.8,3.9,5.1][col];
      const facing=Math.atan2(-203-x,275-z),turn=Math.min(1,u*7,(1-u)*7);
      rows[i]={x,z,y:2.04,yaw:facing*(1-turn),spd:Math.abs(axis-old)*stepSpeed,state:0};
    }
  }
  if (id === 'f04_bang_tri_an') {
    for (let i = 0; i < 8; i++) rows[i] = {x: -212.8 - Math.floor(i / 4) * 2.2, z: 259.5 + (i % 4) * 2.2, y: 2.04, yaw: 1.76, spd: 0, state: 0};
    rows[2]={x:-209.7,z:262.75,y:2.04,yaw:1.5,spd:0,state:0};
  }
  if (id === 'f05_tang_hoa') {
    for (let i = 0; i < 8; i++) rows[i] = {x: -213.2 - Math.floor(i / 4) * 1.8, z: 269.8 + (i % 4) * 1.5, y: 2.04, yaw: 1.65, spd: 0, state: 0};
    for(const [i,[x,z]] of [[-208.6,272.4],[-211.4,271.5],[-210.5,272],[-209.5,271.7]].entries())rows[i]={x,z,y:2.04,yaw:Math.atan2(-209.6-x,269.2-z),spd:0,state:0};
    if(count>64)for(let j=0;j<4;j++) rows[64+j]={x:-205.5-j*.85,z:273.6+j*1.1+t*.6,y:2.04,yaw:0,spd:.6,state:0};
  }
  if (id === 'f06_anh_lop') {
    // The real stage faces east. Two rows stay below the tribute headline.
    for (let i = 0; i < 12; i++) {
      const slot=i===3?9:i===9?3:i;
      const col = slot % 6, row = Math.floor(slot / 6), u = (col - 2.5) * .63 + row*.315;
      rows[i] = {x: -259.7 - .1934 * u - row * .8, z: 286.85 - .9811 * u + row * .158,
        y: 2.8, yaw: 101.147 * Math.PI / 180, spd: 0, state: 0};
    }
  }
  return rows;
}

export function schoolShots(doc) {
  const shots = doc.shots.filter(s => s.frames[0] < SEGMENT[1]);
  let at = 0;
  for (const shot of shots) {
    if (shot.frames[0] !== at || shot.frames[1] > SEGMENT[1] || shot.duration * FPS !== shot.frames[1] - at)
      throw new Error('School timeline has a gap, overlap or fractional frame: ' + shot.id);
    at = shot.frames[1];
  }
  if (at !== SEGMENT[1]) throw new Error('School segment must end at exclusive frame 1200');
  return shots;
}
