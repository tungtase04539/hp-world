// Capture c414b9d7c6d39c197c7f5bb4cb8213d551c26f86, tier 3; metres, rounded to 0.001 m.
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
        "x": -210.687,
        "z": 271.419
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
    "x": -241.235,
    "z": 246.688,
    "r": 0.4,
    "h": 11
  },
  "mainWing": {
    "side": "N",
    "u0": 20.8,
    "u1": 64,
    "v0": 0.8,
    "v1": 13.3,
    "h": 15,
    "ring": [
      [
        -224.412,
        221.276
      ],
      [
        -266.725,
        229.983
      ],
      [
        -264.206,
        242.227
      ],
      [
        -221.892,
        233.519
      ]
    ]
  },
  "wingFaces": {
    "main": {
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
    "wing_10": {
      "a": {
        "x": -265.096,
        "z": 240.878
      },
      "b": {
        "x": -267.313,
        "z": 230.104
      },
      "centre": {
        "x": -266.204,
        "z": 235.491
      },
      "yaw": 65.847
    },
    "wing_12": {
      "a": {
        "x": -276.458,
        "z": 243.216
      },
      "b": {
        "x": -278.675,
        "z": 232.442
      },
      "centre": {
        "x": -277.566,
        "z": 237.829
      },
      "yaw": 76.296
    },
    "wing_13": {
      "a": {
        "x": -282.973,
        "z": 244.302
      },
      "b": {
        "x": -285.19,
        "z": 233.528
      },
      "centre": {
        "x": -284.081,
        "z": 238.915
      },
      "yaw": 79.717
    },
    "wing_14": {
      "a": {
        "x": -217.874,
        "z": 224.27
      },
      "b": {
        "x": -215.859,
        "z": 234.064
      },
      "centre": {
        "x": -216.867,
        "z": 229.167
      },
      "yaw": -54.283
    },
    "wing_15": {
      "a": {
        "x": -213.074,
        "z": 265.398
      },
      "b": {
        "x": -216.619,
        "z": 233.846
      },
      "centre": {
        "x": -214.846,
        "z": 249.622
      },
      "yaw": -96.343
    },
    "wing_16": {
      "a": {
        "x": -214.935,
        "z": 287.343
      },
      "b": {
        "x": -204.501,
        "z": 286.17
      },
      "centre": {
        "x": -209.718,
        "z": 286.757
      },
      "yaw": -141.812
    },
    "wing_17": {
      "a": {
        "x": -259.555,
        "z": 321.114
      },
      "b": {
        "x": -211.065,
        "z": 314.482
      },
      "centre": {
        "x": -235.31,
        "z": 317.798
      },
      "yaw": -175.237
    },
    "wing_18": {
      "a": {
        "x": -275.773,
        "z": 248.597
      },
      "b": {
        "x": -286.584,
        "z": 250.625
      },
      "centre": {
        "x": -281.178,
        "z": 249.611
      },
      "yaw": 94.185
    }
  },
  "d1": {
    "x": -242.888,
    "z": 238.657,
    "yaw": 11.628
  },
  "yard": {
    "side": "N",
    "u0": 19.75,
    "u1": 52.25,
    "v0": 14.5,
    "v1": 53,
    "corners": [
      {
        "x": -220.622,
        "z": 234.483
      },
      {
        "x": -252.455,
        "z": 241.034
      },
      {
        "x": -244.695,
        "z": 278.744
      },
      {
        "x": -212.862,
        "z": 272.193
      }
    ],
    "centre": {
      "x": -232.659,
      "z": 256.613
    }
  },
  "photo": {
    "id": "photo",
    "x": -222.567,
    "z": 237.436,
    "w": 2,
    "d": 2,
    "yaw": 11.628
  },
  "board": {
    "id": "board",
    "x": -249.798,
    "z": 242.784,
    "w": 2.4,
    "d": 0.5,
    "yaw": 11.628
  },
  "stage": {
    "id": "stage",
    "x": -226.013,
    "z": 270.305,
    "w": 6,
    "d": 3,
    "yaw": 11.628
  },
  "stalls": [
    {
      "id": "stall_a",
      "x": -228.05,
      "z": 265.364,
      "w": 2.5,
      "d": 2,
      "yaw": 11.628
    },
    {
      "id": "stall_b",
      "x": -242.556,
      "z": 275.496,
      "w": 2.5,
      "d": 2,
      "yaw": 11.628
    }
  ],
  "plant": {
    "id": "plant",
    "x": -229.131,
    "z": 273.754,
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
