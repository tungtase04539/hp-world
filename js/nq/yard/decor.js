import * as THREE from 'three';
import { toWorld } from '../site.js';
// NQTRIBUTE1: the existing day/night clock repaints the supplied cloth faces.
import { NQ_TRIBUTE_GEOMETRY } from '../tex/tribute_faces.js';
import { mergeParts, canvasTexture, createTracker, checkTier } from '../kit.js';
import { ATLAS_SIZE, YARD_SLOTS, YARD_CELLS, paintYardAtlas, YARD, createTributeFace } from '../tex/banner.js';
import { BOUQUET_DESIGNS, createBouquetDisplay } from '../world/bouquet.js'; // FLOWER1

const DEG = Math.PI / 180;
const PALETTE = ['#e66f79', '#f2cc65', '#6cbca6', '#7eafe0', '#eee0bd'];

export function yardLayout(site) {
  const rect = site.yard, yaw = site.photo?.yaw ?? 0;
  const fallback = (u, v, w, d) => ({ ...toWorld(rect.u0 + (rect.u1 - rect.u0) * u, rect.v0 + (rect.v1 - rect.v0) * v), w, d, yaw });
  const c = site.yard.centre;
  // Lettered faces must look into the yard: flip 180 deg when the front points out.
  // `keep` re-centres a flipped spot so a footprint offset along the front (stage steps) stays put.
  const inward = (spot, keep = 0) => {
    const sin = Math.sin(spot.yaw * DEG), cos = Math.cos(spot.yaw * DEG);
    if (!c || sin * (c.x - spot.x) + cos * (c.z - spot.z) >= 0) return spot;
    return { ...spot, x: spot.x + sin * 2 * keep, z: spot.z + cos * 2 * keep, yaw: spot.yaw + 180 };
  };
  const stage = inward(site.stage ?? fallback(.28, .92, 6, 3), .41);
  return {
    photo: inward(site.photo ?? fallback(.08, .08, 2, 2)),
    stage,
    display: inward(site.board ?? fallback(.94, .08, 2.4, .5)),
    // The captured anchors already reserve the view of the stage front.
    stalls: (site.stalls ?? [fallback(.30, .80, 2.5, 2), fallback(.92, .92, 2.5, 2)]).map(spot => inward(spot))
  };
}

function footprint(kind, spot, w, d, h, offsetZ = 0) {
  const a = spot.yaw * DEG, c = Math.cos(a), s = Math.sin(a);
  return { kind, h, ring: [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z]) =>
    [spot.x + x*c + (z+offsetZ)*s, spot.z - x*s + (z+offsetZ)*c]) };
}

export function createYardDecor({ tier, site, canvas, boardTexture, lang }) {
  checkTier(tier);
  const tracker = createTracker(), group = new THREE.Group(), parts = [], cards = [];
  const tribute = [], stallBouquets = [];
  const layout = yardLayout(site), baseY = (site.groundY ?? 2) + .04;
  const add = (spot, p, size, colour, shape = 'box', extra = {}) => {
    const a = spot.yaw * DEG, c = Math.cos(a), s = Math.sin(a);
    const part = { t: shape, p: [spot.x + p[0]*c + p[2]*s, baseY+p[1], spot.z - p[0]*s + p[2]*c],
      s: size, m: 'matte', c: colour, ry: spot.yaw, ...extra };
    parts.push(part); return part;
  };
  const card = (key, spot, x, y, z, w, h, cell) => cards.push({ key, spot, x, y, z, w, h, cell });
  try {
    const p = layout.photo;
    for (const x of [-.92, .92]) {
      add(p, [x,1.32,0], [.16,2.64,.16], '#ead4a0');
      add(p, [x,.06,0], [.26,.12,1.4], '#335454');
    }
    add(p, [0,2.62,0], [2,.18,.2], '#ead4a0');
    for (const x of [-.36,.36]) add(p, [x,.025,.66], [.14,.03,.32], '#f1d280');
    add(p, [0,.025,1], [.94,.03,.04], '#f1d280');
    const permanentVertices = parts.length * 36;
    card('photo_title', p, 0, 2.62, .115, 1.8, .28);

    const st = layout.stage;
    if(!st.existingPodium){
    add(st,[0,.3,0],[6,.6,3],'#8c4c42');
    add(st,[0,.625,0],[6,.05,3],'#d0b78d');
    add(st,[0,.1,1.96],[2,.2,.7],'#a67d58');
    add(st,[0,.3,1.68],[2,.2,.35],'#bc9972');
    }
    const stageBase=(st.y??0)-(st.existingPodium?.65:0);
    const backdrop={...st,x:st.x-Math.sin(st.yaw*DEG)*2.3,z:st.z-Math.cos(st.yaw*DEG)*2.3};
    add(backdrop,[0,2.12+stageBase,-1.42],[6,3,.1],'#1C2557');
    for (const x of [-3.06,3.06]) add(backdrop,[x,2.13+stageBase,-1.38],[.12,3.05,.16],'#e2c58d');
    add(backdrop,[0,3.69+stageBase,-1.38],[6.24,.14,.16],'#e2c58d');
    // NQTRIBUTE1: full 6 x 3 m artwork, with the gold frame outside its edges.
    tribute.push(createTributeFace({name:'nq_tribute_stage',tier,lang,createCanvas:canvas,
      panels:[{spot:{...backdrop,y:baseY},centre:[0,2.12+stageBase,-1.36],size:[6,3]}]}));
    if(!st.existingPodium)card('stage_title',st,0,.34,1.515,2.5,.32);

    // NQTRIBUTE1: the captured anchors face inward; cloth faces the street.
    const street = { ...site.gate, y:site.groundY??2, yaw: site.gate.yaw + 180 };
    const gatePanels = ['main-left','main-right','main-top'].map(variant => ({variant,spot:street,
      centre:NQ_TRIBUTE_GEOMETRY.pieces[variant].centre,size:NQ_TRIBUTE_GEOMETRY.pieces[variant].size}));
    if(site.sideGate)for(const centre of NQ_TRIBUTE_GEOMETRY.pieces.side.centre)gatePanels.push({variant:'side',
      // NQTRIBUTE1: portal face is 0.50 m out; the 0.45 m collision bound is narrower.
      spot:{...site.sideGate,y:site.groundY??2,yaw:site.sideGate.yaw+180},centre:[centre[0],centre[1],.53],size:NQ_TRIBUTE_GEOMETRY.pieces.side.size});
    tribute.push(createTributeFace({name:'nq_tribute_gates',atlasKey:'thpt_gates',panels:gatePanels,tier,lang,createCanvas:canvas}));
    for(const face of tribute)group.add(face.mesh);

    for (let k = 0; k < layout.stalls.length; k++) {
      const spot = layout.stalls[k];
      add(spot,[0,.78,0],[2.4,.13,1.25],'#b07a54');
      add(spot,[0,.4,.58],[2.4,.68,.08],k?'#245e58':'#913943');
      for (const x of [-1.05,1.05]) {
        add(spot,[x,.4,-.45],[.12,.8,.12],'#765943');
        add(spot,[x,1.6,.5],[.065,2.4,.065],'#e5d5ad');
      }
      add(spot,[0,2.64,0],[2.5,.1,1.8],k?'#508a78':'#c26468');
      card('flower_title',spot,0,2.39,.94,2.25,.5);
      // FLOWER1: on TIER >= 2 the counter shows the six gift bouquets, each standing in a bucket of its paper colour.
      // TIER <= 1 keeps the cheap pots: no extra draw call or texture on phones.
      if (tier >= 2) for (let b = 0; b < 6; b++) {
        const design = (b + k * 3) % 6, bx = (b - 2.5) * .37, bz = b % 2 ? -.14 : .1, a = spot.yaw * DEG;
        add(spot,[bx,.95,bz],[.17,.2,.17],BOUQUET_DESIGNS[design].paper,'cyl');
        stallBouquets.push({design, scale: 1.15, yaw: a + (b % 2 ? .25 : -.2),
          position: [spot.x + bx*Math.cos(a) + bz*Math.sin(a), baseY + 1, spot.z - bx*Math.sin(a) + bz*Math.cos(a)]});
      }
      const bouquets = tier < 2 ? 2 : 0, flowers = 3;
      for (let b = 0; b < bouquets; b++) {
        const bx = (b - (bouquets-1)/2) * .5;
        add(spot,[bx,.98,0],[.25,.28,.25],'#ddc9a1','cyl');
        for (let f = 0; f < flowers; f++) {
          const angle = f * Math.PI * 2 / flowers, dx = Math.cos(angle)*.105, dz = Math.sin(angle)*.105;
          const h = 1.34 + (f%2)*.08;
          add(spot,[bx+dx,1.16,dz],[.024,.42,.024],'#4a8560','cyl');
          add(spot,[bx+dx,h,dz],[.17,.1,.17],PALETTE[(b+f+k)%PALETTE.length],'cyl');
          if (tier >= 2) for (let petal = 0; petal < 5; petal++) {
            const a=petal*Math.PI*2/5;
            add(spot,[bx+dx+Math.cos(a)*.09,h+.02,dz+Math.sin(a)*.09],[.12,.045,.075],PALETTE[(b+f+k)%PALETTE.length]);
          }
        }
      }
    }

    const display = layout.display;
    for (const x of [-1.05,1.05]) add(display,[x,1.2,0],[.1,2.4,.12],'#b18c61');
    add(display,[0,1.7,0],[2.4,1.32,.1],'#c7a06d');
    if (!boardTexture) card('board_title',display,0,1.7,.065,2.22,1.13);

    // Two sagging strings over the yard, placed by fractions of NQ00's rect.
    const y = site.yard, count = tier < 2 ? 8 : 18;
    for (const fraction of [.40,.73]) {
      const a = toWorld(y.u0+1,y.v0+(y.v1-y.v0)*fraction);
      const b = toWorld(y.u1-1,y.v0+(y.v1-y.v0)*fraction);
      const length=Math.hypot(b.x-a.x,b.z-a.z), tx=(b.x-a.x)/length,tz=(b.z-a.z)/length;
      const yaw=Math.atan2(-tz,tx)/DEG;
      for (let i=0;i<8;i++) {
        const f=(i+.5)/8, spot={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw};
        add(spot,[0,4.3-.5*Math.sin(f*Math.PI),0],[length/8+.02,.025,.025],'#dacaa3');
      }
      for (let i=0;i<count;i++) {
        const f=(i+.5)/count, spot={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw};
        const part=add(spot,[0,4.1-.5*Math.sin(f*Math.PI),0],[.38,.4,.025],PALETTE[i%PALETTE.length]);
        part.tip=true;
      }
    }
    const solids = mergeParts(parts, {}, { tier, tracker }).children[0];
    solids.name='nq_yard_solids';
    const positions=solids.geometry.attributes.position;
    let offset=0;
    for (const part of parts) {
      const n=part.t==='box'?36:12*[6,8,10,12][tier];
      if(part.tip){const a=part.ry*DEG,tx=Math.cos(a),tz=-Math.sin(a);
        for(let i=offset;i<offset+n;i++)if(positions.getY(i)<part.p[1]){
          const distance=(positions.getX(i)-part.p[0])*tx+(positions.getZ(i)-part.p[2])*tz;
          positions.setX(i,positions.getX(i)-distance*tx);positions.setZ(i,positions.getZ(i)-distance*tz);
        }
      }
      offset+=n;
    }
    positions.needsUpdate=true;solids.geometry.computeBoundingBox();solids.geometry.computeBoundingSphere();group.add(solids);

    const atlas=canvasTexture({width:ATLAS_SIZE.width,height:ATLAS_SIZE.height,createCanvas:canvas,capHero:true,
      draw:ctx=>paintYardAtlas(ctx,YARD,lang),tracker});
    const cardParts=cards.map(c=>{
      const a=c.spot.yaw*DEG,cos=Math.cos(a),sin=Math.sin(a);
      return {t:'box',p:[c.spot.x+c.x*cos+c.z*sin,baseY+c.y,c.spot.z-c.x*sin+c.z*cos],s:[c.w,c.h,.012],m:'matte',c:'#ffffff',ry:c.spot.yaw};
    });
    const lettering=mergeParts(cardParts,{}, {tier,tracker}).children[0];
    lettering.name='nq_yard_atlas';lettering.material.map=atlas;
    // Self-lit lettering: the lit scene dimmed the cards to ~4.0:1; emissive keeps the atlas contrast.
    lettering.material.emissive.set('#ffffff');lettering.material.emissiveMap=atlas;lettering.material.emissiveIntensity=.55;
    lettering.material.needsUpdate=true;
    const uv=lettering.geometry.attributes.uv;
    cards.forEach((c,i)=>{
      const cell=c.cell??YARD_CELLS[YARD_SLOTS.indexOf(c.key)];
      for(let j=i*36;j<(i+1)*36;j++)uv.setXY(j,(cell.x+uv.getX(j)*cell.width)/ATLAS_SIZE.width,
        1-(cell.y+(1-uv.getY(j))*cell.height)/ATLAS_SIZE.height);
    });
    uv.needsUpdate=true;group.add(lettering);
    let stallFlowers;
    if(stallBouquets.length){
      stallFlowers=tracker.own(createBouquetDisplay({THREE,canvas,tier,items:stallBouquets}));
      stallFlowers.mesh.name='nq_yard_bouquets';group.add(stallFlowers.mesh);
    }
    let injected;
    if(boardTexture){
      const a=display.yaw*DEG;
      injected=mergeParts([{t:'box',p:[display.x+.065*Math.sin(a),baseY+1.7,display.z+.065*Math.cos(a)],
        s:[2.22,1.13,.012],m:'matte',c:'#ffffff',ry:display.yaw}],{}, {tier,tracker}).children[0];
      // Use the shared display-referred emissive path (post.js compensates night exposure).
      // Mips retain thin stroke coverage; the colour curve keeps the paper dark green.
      boardTexture.colorSpace=THREE.SRGBColorSpace;
      boardTexture.minFilter=THREE.LinearMipmapLinearFilter;boardTexture.magFilter=THREE.LinearFilter;
      boardTexture.generateMipmaps=true;boardTexture.anisotropy=tier<2?2:4;boardTexture.needsUpdate=true;
      injected.name='nq_yard_messages';injected.material.map=boardTexture;
      injected.material.color.set('#000000');injected.material.emissive.set('#ffffff');
      injected.material.emissiveMap=boardTexture;injected.material.emissiveIntensity=.43;
      // Normalized ink is capped at .43 * 1.18 / exposure, below bloom (1.06 / exposure).
      injected.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          #ifdef USE_EMISSIVEMAP
            vec3 nqChalkTexel=texture2D(emissiveMap,vEmissiveMapUv).rgb;
            float nqChalkValue=max(nqChalkTexel.r,max(nqChalkTexel.g,nqChalkTexel.b));
            totalEmissiveRadiance*=mix(vec3(.08,.75,.45),vec3(1./max(nqChalkValue,.001)),smoothstep(.075,.22,nqChalkValue));
          #endif
        `);
      };
      injected.material.customProgramCacheKey=()=> 'nq_yard_chalk_v2';
      injected.material.needsUpdate=true;group.add(injected);
    }
    const footprints=[footprint('photo_frame',p,2.1,2.1,2.72),...(st.existingPodium?[]:[footprint('stage',st,6,3.82,3.7,.41)]),
      ...layout.stalls.map((s,i)=>footprint(i?'stall_b':'stall_a',s,2.5,2,2.81)),footprint('board',display,2.4,.5,2.4)];
    let seasonal=false;
    return {group,update(decorOn){seasonal=decorOn;
      for(const face of tribute){face.mesh.visible=decorOn;face.setState(lang);}solids.geometry.setDrawRange(0,decorOn?Infinity:permanentVertices);
      lettering.geometry.setDrawRange(0,decorOn?Infinity:36);if(injected)injected.visible=decorOn;if(stallFlowers)stallFlowers.mesh.visible=decorOn;},
      colliders:()=>footprints.filter(p=>seasonal||p.kind==='photo_frame').map(p=>({...p,ring:p.ring.map(v=>v.slice())})),
      dispose(){for(const face of tribute)face.dispose();group.clear();tracker.dispose();}};
  }catch(error){for(const face of tribute)face.dispose();group.clear();tracker.dispose();throw error;}
}
