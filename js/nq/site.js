// Capture 8870591ecdaf0713b3014f2e1ea01595e4980a78 + NQCLOCK courtyard; tier 3, metres to 0.001 m.
// Regenerate: node tools/nq/dump_site.mjs --live --tier 3 --out live.json
// Then: node tools/nq/dump_site.mjs --derive live.json
function deepFreeze(value) {
  if(value && typeof value === 'object') {for(const child of Object.values(value))deepFreeze(child);Object.freeze(value);}
  return value;
}
export const POLY = deepFreeze([
  [
    -204.2,
    216.3
  ],
  [
    -223.3,
    220.7
  ],
  [
    -270.4,
    230.4
  ],
  [
    -290.7,
    234.1
  ],
  [
    -271.8,
    334.9
  ],
  [
    -192.1,
    324
  ]
]);
export const SITE = deepFreeze({
  "gate": {
    "x": -198.254,
    "z": 274.601,
    "yaw": -83.59
  },
  "gateWalkways": [
    {
      "id": "gate_n",
      "x": -198.762,
      "z": 270.079,
      "inner": {
        "x": -211.189,
        "z": 266.947
      }
    },
    {
      "id": "gate_s",
      "x": -197.746,
      "z": 279.122,
      "inner": {
        "x": -209.671,
        "z": 280.462
      }
    }
  ],
  "sideGate": {
    "x": -221.659,
    "z": 220.761,
    "yaw": 11.628
  },
  "flagpole": {
    "x": -262.821,
    "z": 285.114,
    "r": 0.4,
    "h": 11
  },
  "mainWing": {
    "side": "W",
    "u0": 17,
    "u1": 87.557,
    "v0": 1,
    "v1": 12,
    "h": 9.4,
    "ring": [
      [
        -286.584,
        250.625
      ],
      [
        -273.581,
        319.973
      ],
      [
        -262.77,
        317.945
      ],
      [
        -275.773,
        248.597
      ]
    ]
  },
  "wingFaces": {
    "main": {
      "a": {
        "x": -275.773,
        "z": 248.597
      },
      "b": {
        "x": -262.77,
        "z": 317.945
      },
      "centre": {
        "x": -269.271,
        "z": 283.271
      },
      "yaw": 100.62
    },
    "north": {
      "a": {
        "x": -221.892,
        "z": 233.519
      },
      "b": {
        "x": -264.206,
        "z": 242.227
      },
      "centre": {
        "x": -243.049,
        "z": 237.873
      },
      "yaw": 11.628
    },
    "corner": {
      "a": {
        "x": -202.538,
        "z": 231.323
      },
      "b": {
        "x": -215.859,
        "z": 234.064
      },
      "centre": {
        "x": -209.198,
        "z": 232.694
      },
      "yaw": 11.628
    },
    "eastN": {
      "a": {
        "x": -216.613,
        "z": 233.896
      },
      "b": {
        "x": -213.074,
        "z": 265.398
      },
      "centre": {
        "x": -214.843,
        "z": 249.647
      },
      "yaw": -83.59
    },
    "eastS": {
      "a": {
        "x": -214.935,
        "z": 287.343
      },
      "b": {
        "x": -210.972,
        "z": 322.621
      },
      "centre": {
        "x": -212.954,
        "z": 304.982
      },
      "yaw": -83.59
    },
    "south": {
      "a": {
        "x": -211.065,
        "z": 314.482
      },
      "b": {
        "x": -259.555,
        "z": 321.114
      },
      "centre": {
        "x": -235.31,
        "z": 317.798
      },
      "yaw": -172.212
    }
  },
  "d1": {
    "x": -268.485,
    "z": 283.124,
    "yaw": 100.62
  },
  "yard": {
    "side": "N",
    "u0": 60,
    "u1": 75,
    "v0": 39.25,
    "v1": 90.25,
    "corners": [
      {
        "x": -255.057,
        "z": 266.838
      },
      {
        "x": -269.75,
        "z": 269.861
      },
      {
        "x": -259.47,
        "z": 319.815
      },
      {
        "x": -244.778,
        "z": 316.791
      }
    ],
    "centre": {
      "x": -257.264,
      "z": 293.326
    }
  },
  "photo": {
    "id": "photo",
    "x": -257.002,
    "z": 269.79,
    "w": 2,
    "d": 2,
    "yaw": 11.628
  },
  "board": {
    "id": "board",
    "x": -267.092,
    "z": 271.612,
    "w": 2.4,
    "d": 0.5,
    "yaw": 11.628
  },
  "stage": {
    "id": "stage",
    "x": -250.093,
    "z": 313.291,
    "w": 6,
    "d": 3,
    "yaw": 11.628
  },
  "stalls": [
    {
      "id": "stall_a",
      "x": -254.637,
      "z": 316.012,
      "w": 2.5,
      "d": 2,
      "yaw": 11.628
    },
    {
      "id": "stall_b",
      "x": -258.893,
      "z": 308.976,
      "w": 2.5,
      "d": 2,
      "yaw": 11.628
    }
  ],
  "plant": {
    "id": "plant",
    "x": -256.885,
    "z": 317.496,
    "w": 1,
    "d": 1,
    "yaw": 11.628
  }
});

// Frames follow the raw boundary, with their v axis pointing into the campus.
const arg = f => POLY.reduce((best,p,i)=>f(p)>f(POLY[best])?i:best,0);
const A=arg(([x,z])=>x-z),F=arg(([x,z])=>x+z),D=arg(([x,z])=>-x-z),E=arg(([x,z])=>-x+z);
const centre=POLY.reduce((s,p)=>[s[0]+p[0]/POLY.length,s[1]+p[1]/POLY.length],[0,0]);
export const SIDES = deepFreeze(Object.fromEntries(Object.entries({N:[A,D],E:[A,F],S:[F,E],W:[D,E]}).map(([key,[i,j]])=>{
  const a=POLY[i],b=POLY[j],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  let n=[-t[1],t[0]];if((centre[0]-a[0])*n[0]+(centre[1]-a[1])*n[1]<0)n=n.map(v=>-v);
  return [key,{a,t,n,L}];
})));
function frame(side) {if(!Object.hasOwn(SIDES,side))throw new TypeError('nq_invalid_side');return SIDES[side];}
export function toWorld(u,v,side='N') {
  if(!Number.isFinite(u)||!Number.isFinite(v))throw new TypeError('nq_invalid_coordinate');
  const S=frame(side);return {x:S.a[0]+S.t[0]*u+S.n[0]*v,z:S.a[1]+S.t[1]*u+S.n[1]*v};
}
export function toSide(x,z,side='N') {
  if(!Number.isFinite(x)||!Number.isFinite(z))throw new TypeError('nq_invalid_coordinate');
  const S=frame(side),dx=x-S.a[0],dz=z-S.a[1];return {u:dx*S.t[0]+dz*S.t[1],v:dx*S.n[0]+dz*S.n[1]};
}
export function inSite(x,z) {
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  let yes=false;
  for(let i=0,j=POLY.length-1;i<POLY.length;j=i++){
    const a=POLY[i],b=POLY[j],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<1e-8)return true;
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;
}
export function inYard(x,z,margin=0) {
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(margin)||margin<0)return false;
  const p=toSide(x,z),y=SITE.yard;
  return p.u>=y.u0+margin-1e-8&&p.u<=y.u1-margin+1e-8&&p.v>=y.v0+margin-1e-8&&p.v<=y.v1-margin+1e-8;
}
