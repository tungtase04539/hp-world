// Local +X points to the bow (east at zero yaw). Starboard is +Z.
// Length overall, beam and freeboard are in metres. The simulated Cấm bed is at −3 m.
export const SHIP_TYPES = {
  feeder:  { label: 'Tàu container', beam: 23, freeboard: 5.9, draft: 2.55 },
  cargo:   { label: 'Tàu hàng rời', beam: 19, freeboard: 5.0, draft: 2.45 },
  tug:     { label: 'Tàu lai dắt', beam: 9.6, freeboard: 1.8, draft: 1.70 },
  barge:   { label: 'Sà lan có tàu đẩy', beam: 10.6, freeboard: 1.45, draft: 1.65 },
  pilot:   { label: 'Ca nô hoa tiêu', beam: 4.8, freeboard: 1.35, draft: 0.80 },
  ferry:   { label: 'Phà chở khách', beam: 8.1, freeboard: 1.65, draft: 1.25 },
  fishing: { label: 'Thuyền cá gỗ', beam: 3.8, freeboard: 0.95, draft: 0.78 },
};

// Degrees counterclockwise from east. The straight berths follow the surveyed south bank.
const berths = [
  ['feeder', 144, 203, -1021, 192, 0x233f51, true],
  ['cargo',  122, 366, -1054,  12, 0x3e5556, true],
  ['feeder', 132, 536, -1091,  12, 0x304858, true],
  ['cargo',  119, 104, -1174, 171, 0x394c56],
  ['feeder', 152, 380, -1257,  18, 0x384a53],
  ['cargo',  106,-165, -1047, 176, 0x3e494d],
  ['feeder', 136,-432, -1169,  -9, 0x234953],
  ['cargo',  114, 697, -1232, 198, 0x3b4d61],
  ['tug',     30,  70, -1070, 151, 0x273e45],
  ['pilot',   17,  23, -1039,  23, 0x233e52],
  ['fishing', 13,  47, -1138, -14, 0x315f63],
  ['barge',   63, 244, -1196,  20, 0x394a4b],
  ['ferry',   31,  86, -1003, 188, 0x2f5367],
  ['tug',     28, 398, -1115, -18, 0x324b45],
  ['fishing', 12,-347,  -991,  12, 0x674c39],
  ['pilot',   19,-158, -1148,  11, 0x36404e],
  ['barge',   58,-478, -1016, 175, 0x534b43],
  ['fishing', 14, 590, -1126,  26, 0x315657],
  ['ferry',   29, 598, -1335, 199, 0x394e62],
  // Outside the two bends of the Bến Bính fairway, working boats wait in staggered rows.
  ['fishing', 15,  77, -1044, 164, 0x557b72],
  ['pilot',   19, 123, -1054,  14, 0x314d64],
  ['barge',   45, 184, -1055, 170, 0x795b48],
  ['ferry',   29, 145, -1079,   7, 0x447066],
  ['tug',     24, 226, -1097, 157, 0x4f615b],
  ['fishing', 16, 197, -1108,   5, 0x8a5745],
  ['cargo',   86, 297, -1092,  11, 0x47586a],
  ['ferry',   34, 347, -1142,  10, 0x664f46],
  ['tug',     32, 445, -1235, 169, 0x36565b],
  ['barge',   65, 511, -1224,  16, 0x5c5551],
  ['cargo',  110, 500, -1321, 196, 0x534e5b],
  // Along the continuing Hoàng Diệu quay. Fairleads run to bollards on the dry bank.
  ['cargo',  102, 661, -1139,  20, 0x49605c, true],
  ['barge',   56, 770, -1169, 200, 0x705341, true],
  // Downstream roadstead, still inside the navigable play disc.
  ['feeder', 116, 710, -1364, 189, 0x344b61],
  ['cargo',   96, 805, -1304,  15, 0x604843],
  ['tug',     31, 848, -1210, 157, 0x3e626b],
];
export const PORT_FLEET = berths.map(([type,length,x,z,deg,color,atQuay=false], index) => ({
  ...SHIP_TYPES[type], type,length,x,z,deg,color,atQuay,index, yaw:deg*Math.PI/180,
  id:'C'+String(index+1).padStart(2,'0'),
}));

// [position along ship / length, half breadth / half beam]. Deck and collision share stations.
const seagoing = [[-.5,.62],[-.46,.86],[-.33,.99],[-.17,1],[.06,1],[.24,.94],[.35,.77],[.43,.51],[.48,.24],[.5,.012]];
const launch = [[-.5,.71],[-.43,.91],[-.30,1],[-.12,1],[.08,.98],[.24,.88],[.36,.69],[.45,.38],[.5,.015]];
const lighter = [[-.5,.83],[-.44,1],[-.15,1],[.15,1],[.36,1],[.46,.91],[.5,.68]];
const tugboat = [[-.5,.59],[-.45,.87],[-.31,.99],[-.11,1],[.09,1],[.24,.96],[.36,.85],[.45,.62],[.49,.31],[.5,.04]];
const fishingBoat = [[-.5,.31],[-.43,.69],[-.29,.93],[-.12,1],[.08,.99],[.24,.85],[.35,.64],[.44,.37],[.5,.012]];
const sectionsByType = { feeder:seagoing, cargo:seagoing, pilot:launch, ferry:launch, barge:lighter, tug:tugboat, fishing:fishingBoat };
export function hullStations(type) { return sectionsByType[type]; }

export function shipPoint(ship, x, z) {
  const c=Math.cos(ship.yaw), s=Math.sin(ship.yaw);
  return [ship.x+x*c+z*s, ship.z-x*s+z*c];
}

// The lighter is pushed in a stern notch. Two footprints leave the pusher's shoulders open.
export function hullParts(ship) {
  if(ship.type!=='barge')return [{type:ship.type, x:0, length:ship.length, beam:ship.beam, freeboard:ship.freeboard, draft:ship.draft}];
  const p=15;
  return [
    {type:'barge', x:p/2, length:ship.length-p, beam:ship.beam, freeboard:ship.freeboard, draft:ship.draft},
    {type:'tug', x:-(ship.length-p)/2, length:p, beam:6.1, freeboard:1.25, draft:1.35},
  ];
}

export function hullRing(ship, part, margin=0) {
  const stations=hullStations(part.type);
  const side=(t,w,sign)=>shipPoint(ship,part.x+t*(part.length+2*margin),sign*(w*part.beam/2+margin));
  return [...stations.map(([t,w])=>side(t,w,1)),...stations.slice().reverse().map(([t,w])=>side(t,w,-1))];
}

// Check transverse sections as well as the centreline. Even the red keel must clear the bed.
export function berthDepth(ship, ground, level) {
  let clearance=Infinity;
  for(const part of hullParts(ship)){
    const stations=hullStations(part.type);
    for(let i=1;i<stations.length;i++){
      const [a,aw]=stations[i-1],[b,bw]=stations[i];
      const n=Math.ceil((b-a)*part.length/3);
      for(let j=0;j<=n;j++){
        const t=j/n, width=(aw+(bw-aw)*t)*part.beam;
        for(const v of [-.5,-.25,0,.25,.5]){
          const [x,z]=shipPoint(ship,part.x+(a+(b-a)*t)*part.length,width*v);
          clearance=Math.min(clearance,level(x,z)-ground(x,z)-part.draft);
        }
      }
    }
  }
  return clearance;
}

export const QUAY_CRANES = [[221,-993],[375,-1026],[527,-1062],[654,-1102],[757,-1139]];

// Open passage from the playable Bến Bính berth to the anchorage east of Hoàng Diệu.
export const BEN_BINH_PASSAGE = [
  [-24,-1019], [-24,-1100], [75,-1108], [175,-1127], [345,-1169], [550,-1201], [740,-1280],
];

// Per-sector hulls are merged. Distance LOD uses the city's existing half-second farHide tick.
export const FLEET_SECTORS = [
  {x:-384,z:-1090, end:-240}, {x:-55,z:-1080,end:54},
  {x:185,z:-1100,end:310}, {x:465,z:-1190,end:610}, {x:745,z:-1245,end:Infinity},
];
