// Generated: node tools/lm/m2l5_site.mjs > js/lm/ds_ben_nghieng_site.js
// D9 sha256 89e90d4ec1512001148f4b5af83e3d2be9e6150d67266ae66371762828bf3d9a  docs/v2/design/D9/SPEC.md
// D9 sha256 223eb3aaffc2a22166348af7a6de7948b0bf2ae0cefa7d89e38ed26f590f65a0  docs/v2/design/D9/data/landmarks.json
// D9 sha256 23dbd2df71d7bc00d552d1cb19204ffe93f78a151a874a57d6e8eedce8a10ced  docs/v2/design/D9/data/coast.json
// Coordinates are metres; +X east, +Z south, sea datum y=0.
function freeze(value) {
  if (value && typeof value === 'object') { for (const v of Object.values(value)) freeze(v); Object.freeze(value); }
  return value;
}
export const SITE = freeze({
  "anchor": [
    11845,
    18964
  ],
  "axis": [
    0.9734040465363727,
    -0.22909509420023574
  ],
  "backLine": [
    11806.063838138545,
    18973.16380376801
  ],
  "side": -1,
  "widthM": 40,
  "seaY": 0,
  "clearanceM": 30,
  "groyneClearanceM": [
    231.137282717163,
    39.225281871166125,
    160.91617238299085
  ],
  "profileCoastS": 52,
  "profileScale": 0.7692307692307693,
  "profilePts": [
    [
      -10,
      4
    ],
    [
      0,
      4
    ],
    [
      0.4,
      4.9
    ],
    [
      0.8,
      4
    ],
    [
      2.8,
      2
    ],
    [
      40,
      1.4
    ],
    [
      70,
      0.4
    ],
    [
      90,
      -0.2
    ],
    [
      180,
      -2
    ],
    [
      500,
      -5.5
    ]
  ]
});
export const SOURCES = freeze({
  "anchor": {
    "kind": "osm_geometry",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "beaches.ds_beach_khu2.coastline[12][0:2]"
  },
  "axis": {
    "kind": "osm_geometry",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "beaches.ds_beach_khu2.coastline[12][2:4], normalized"
  },
  "backLine": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "anchor - widthM * axis"
  },
  "side": {
    "kind": "design",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "lateral sign away from nearest groyne centreline"
  },
  "widthM": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "beaches.ds_beach_khu2.widthM"
  },
  "seaY": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "seaLevelY"
  },
  "clearanceM": {
    "kind": "design",
    "path": "M2L5 task 1",
    "field": "minimum perpendicular clearance 30 m"
  },
  "groyneClearanceM": {
    "kind": "osm_geometry",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "distance to groynesProposal root/dir centrelines"
  },
  "profileCoastS": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "bp_wide_groynes interpolated y=+1"
  },
  "profileScale": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "profileFit: widthM / profileCoastS; seaward slopes unchanged"
  },
  "profilePts": {
    "kind": "d9",
    "path": "docs/v2/design/D9/data/coast.json",
    "field": "profiles.bp_wide_groynes.pts"
  },
  "dimensions": {
    "ramp": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "look.massing: width 6, length 40, slope 1/8"
    },
    "jetty": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "look.massing: length 25, width 4"
    },
    "stele": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "look.massing: width 1.2, depth 0.3, height 2.0"
    },
    "plinth": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "look.massing: width 3, depth 3"
    },
    "budget": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "budget: T3 8000, T1 3000, calls 3"
    },
    "algaeY": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "look.surface: world y below +0.6"
    },
    "concreteColour": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/materials_coast.json",
      "field": "prop.tetrapod_concrete: #A39C8C"
    },
    "algaeColour": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/materials_coast.json",
      "field": "ground.rock_wet: #4E4A3E"
    },
    "rampDetail": {
      "kind": "design",
      "path": "M2L5 task 2a",
      "field": "slab .25; kerb .25 x .30; clearance .15; ribs every .6; filled side webs follow profileY"
    },
    "jettyDetail": {
      "kind": "design",
      "path": "M2L5 task 2b",
      "field": "deck +1.6; slab .35; beam .30; three .15 steps; piles to -1.5 every 5 x two rows; four bollards"
    },
    "plinthDetail": {
      "kind": "design",
      "path": "M2L5 task 2c",
      "field": "height .45 in two .225 treads, upper width 2.6; centre s -6, l side*5.5; granite #4A4A48; .04 chamfer/cap"
    },
    "lamps": {
      "kind": "design",
      "path": "M2L5 task 2d",
      "field": "two lamps s -1.5, l +/-4, 6 m poles; emissive heads and plinth uplight"
    },
    "collision": {
      "kind": "design",
      "path": "M2L5 task 2f",
      "field": "solid 2.45; lamp radius .15; bollard radius .2; no ramp/jetty solid"
    },
    "integration": {
      "kind": "design",
      "path": "M2L5 task 2g",
      "field": "sign 3 m landward; boat 6 m beyond jetty head; parapet gap 6 m"
    },
    "title": {
      "kind": "d9",
      "path": "docs/v2/design/D9/data/landmarks.json",
      "field": "name and facts date 13/5/1955; OQ7 permits only the game-drawn place title/date"
    },
    "presentation": {
      "kind": "design",
      "path": "M2L5 presentation",
      "field": "atlas inset .012, span .476; title face .005 forward; plinth night wash .001 above tread; fixed grain, trim and lamp diffuser styling"
    },
    "atlas": {
      "kind": "design",
      "path": "M2L5 task 2e",
      "field": "1024 high / 512 low, four equal regions; deterministic grain and .6 m rib texture"
    },
    "details": {
      "kind": "design",
      "path": "M2L5 procedural detail",
      "field": "pile .34 square with .05 chamfers; ladder .35 wide at s 62, rails .035; bollard .16 radius, .55 high; ribs .018 high, .04 long; lamp cap .5 x .08 x .9; diffuser .44 x .12 x .82; same atlas on night title wash"
    }
  }
});

// s is metres seaward of the back line, l is kit-local +X.
export function toWorld(s, l = 0) {
  const [nx,nz] = SITE.axis;
  return [SITE.backLine[0]+s*nx+l*nz, SITE.backLine[1]+s*nz-l*nx];
}
export function toLocal(x, z) {
  const dx=x-SITE.backLine[0], dz=z-SITE.backLine[1], [nx,nz]=SITE.axis;
  return [dx*nx+dz*nz, dx*nz-dz*nx];
}
export function profileY(s) {
  // Scale only the landward band. Beyond OSM +1, preserve the D9 slopes.
  const t=s<=SITE.widthM?s/SITE.profileScale:SITE.profileCoastS+s-SITE.widthM;
  const p=SITE.profilePts;
  if(t<=p[0][0])return p[0][1];
  for(let i=1;i<p.length;i++)if(t<=p[i][0]) {
    const a=p[i-1],b=p[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
  }
  return p.at(-1)[1];
}
